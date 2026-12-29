// M3 的核心模組：擲骰、MVU 規則、判定（分批、提示詞、讀答案、驗證）、大綱、材料。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDice, rollDice } from '../../lib/core/dice.js'
import { createRng } from '../../lib/core/hash.js'
import { buildMvuRules, enforceLimit, limitFor, isExtensible, enforceMaxStep } from '../../lib/core/mvu-rules.js'
import { readAt, writeAt, lookupTable } from '../../lib/core/program.js'
import { planBatches, trimBatchMaterials, estimateOutput, extractAnswers, validateAnswer, buildJudgeRequest, submitTool } from '../../lib/core/judge.js'
import { normalizeEvents, renderDefaultOutline, buildPolishRequest, cleanPolish, joinOutline } from '../../lib/core/outline.js'
import { renderStory, cleanStoryText } from '../../lib/core/materials.js'
import { DEFAULT_TEXTS } from '../../lib/core/texts.js'

// ---------- 擲骰 ----------

test('骰式：NdM 與常數相加減，範圍正確、同一個種子結果相同', () => {
  assert.deepEqual(parseDice('2d6 + 3 - 1d4').length, 3)
  for (let i = 0; i < 50; i++) {
    const { total, faces } = rollDice('2d6+3', createRng('s' + i))
    assert.ok(total >= 5 && total <= 15)
    assert.equal(faces.length, 2)
  }
  assert.equal(rollDice('1d20', createRng('x')).total, rollDice('1d20', createRng('x')).total)
  assert.equal(rollDice('3', createRng('x')).total, 3)
})

test('骰式錯誤：空的、看不懂、骰子太多', () => {
  assert.throws(() => parseDice(''), /空的/)
  assert.throws(() => parseDice('2d6 * 2'), /要用 \+ 或 -/)
  assert.throws(() => parseDice('2d6 + @'), /看不懂/)
  assert.throws(() => parseDice('101d6'), /最多擲 100 顆/)
  assert.throws(() => parseDice('1d6 +'), /運算子/)
  assert.throws(() => parseDice('1d6 + -'), /運算子/)
  assert.throws(() => parseDice('1d6 + --1'), /看不懂/)
  // 代入負的加值：+ -1 等於 - 1，- -1 等於 + 1
  assert.deepEqual(parseDice('1d20 + -1'), parseDice('1d20 - 1'))
  assert.deepEqual(parseDice('1d20 - -1'), parseDice('1d20 + 1'))
})

// ---------- MVU 規則 ----------

const INIT = { kind: 'json', value: { stat_data: {
  阿青: { 信任: 40, $meta: { limits: { 信任: { min: 0, max: 100, integer: true, clamp: true, maxStep: 10 } } } },
  主角: { 體力: '80/100', 階級: '新手', $meta: { limits: { 體力: { meter: true, cap: 100, clamp: true }, 階級: { values: ['新手', '熟手'] } } } },
  背包: { $meta: { extensible: true }, 小刀: { 數量: 1 } },
  隊伍: [{ 名: '阿青' }, '$__META_EXTENSIBLE__$'],
} } }

test('規則表：limits 的相對路徑、可擴展標記（物件和陣列）', () => {
  const rules = buildMvuRules(INIT)
  assert.equal(rules.known, true)
  assert.equal(limitFor(rules, ['阿青', '信任']).max, 100)
  assert.ok(isExtensible(rules, ['背包'], {}))
  assert.ok(isExtensible(rules, ['隊伍'], []))
  assert.ok(!isExtensible(rules, ['阿青'], {}))
  assert.equal(buildMvuRules({ kind: 'unparsed' }).known, false)
})

test('範圍：有 clamp 夾回並說明；values 不夾直接錯；meter 夾目前值', () => {
  const rules = buildMvuRules(INIT)
  assert.deepEqual(enforceLimit(limitFor(rules, ['阿青', '信任']), 130, 'mvu.阿青.信任'), { value: 100, note: 'mvu.阿青.信任：130 → 夾到 100' })
  assert.throws(() => enforceLimit(limitFor(rules, ['阿青', '信任']), 4.5, 'mvu.阿青.信任'), /整數/)
  assert.throws(() => enforceLimit(limitFor(rules, ['主角', '階級']), '高手', 'mvu.主角.階級'), error => error.code === 'PJ_RULE_CHANGE_INVALID')
  assert.equal(enforceLimit(limitFor(rules, ['主角', '體力']), '120/100', 'mvu.主角.體力').value, '100/100')
})

test('maxStep：拿最後的值和 mvuStart 比，有 clamp 就夾', () => {
  const rules = buildMvuRules(INIT)
  const start = { 阿青: { 信任: 40 } }
  const working = { 阿青: { 信任: 65 } }
  const notes = enforceMaxStep(rules, { working, start, touched: [{ start: ['阿青', '信任'], end: ['阿青', '信任'] }], read: readAt, write: writeAt })
  assert.equal(working.阿青.信任, 50)
  assert.match(notes[0], /淨變化 25 → 夾到 10/)
})

test('查表：範圍鍵、開放上界、找不到回 undefined', () => {
  const table = { '1-2': 1, '3-5': 2, '6+': 3 }
  assert.equal(lookupTable(table, 1), 1)
  assert.equal(lookupTable(table, 4), 2)
  assert.equal(lookupTable(table, 99), 3)
  assert.equal(lookupTable({ a: 1 }, 'b'), undefined)
})

// ---------- 判定 ----------

function question(qid, overrides = {}) {
  return { qid, judgmentId: qid, key: null, judgment: {}, ask: '問題 ' + qid, type: 'single', options: { a: '甲', b: '乙' }, reason: 0, context: [], batch: 0, default: 'a', ...overrides }
}

test('分批：依序放、放不下才開新批（題數上限），編號組排在自動組後面', () => {
  const sizes = { 長材料: 6000, 短材料: 100 }
  const limits = { maxOutput: 1500, maxInput: 10000, maxQuestions: 2 }
  const batches = planBatches([
    question('q1', { context: ['長材料'] }), question('q2', { context: ['短材料'] }), question('q3', { context: ['長材料'] }),
    question('q4', { batch: 1 }), question('q5', { invalid: true }),
  ], { materialSize: name => sizes[name] || 0, limits })
  assert.deepEqual(batches.map(batch => batch.questions.map(item => item.qid)), [['q1', 'q2'], ['q3'], ['q4']])
  assert.deepEqual(batches.map(batch => batch.no), [1, 2, 3])
  assert.ok(estimateOutput(question('f', { type: 'fill', max: 200, reason: 60 })) === 260)
})

test('分批：有好幾批放得下時，放進材料重疊最多的那批', () => {
  const limits = { maxOutput: 400, maxInput: 10000, maxQuestions: 20 }
  const batches = planBatches([
    question('q1', { context: ['甲'], type: 'fill', max: 250 }), question('q2', { context: ['乙'], type: 'fill', max: 250 }), question('q3', { context: ['乙'] }),
  ], { materialSize: () => 100, limits })
  assert.deepEqual(batches.map(batch => batch.questions.map(item => item.qid)), [['q1'], ['q2', 'q3']])
})

test('一次呼叫的材料超過輸入上限：priority 低的先拿掉，同樣時從後面引用的拿（規格 §2.7）', () => {
  const rendered = { 甲: { text: 'x'.repeat(400), label: '甲', priority: 0 }, 乙: { text: 'x'.repeat(400), label: '乙', priority: -1 }, 丙: { text: 'x'.repeat(400), label: '丙', priority: 0 } }
  const batch = { questions: [question('q', { context: ['甲', '乙', '丙'] })], materials: ['甲', '乙', '丙'] }
  assert.deepEqual(trimBatchMaterials(batch, rendered, 1000), ['乙'])
  assert.deepEqual(batch.materials, ['甲', '丙'])
  assert.deepEqual(trimBatchMaterials(batch, rendered, 600), ['丙'])
  assert.deepEqual(batch.materials, ['甲'])
})

test('提示詞：共用材料在前、動態材料在後，題目列出依據的代號；工具參數以題號為鍵', () => {
  const batch = { questions: [question('mood', { type: 'fill', max: 30, options: null, context: ['劇情', '狀態'], key: '阿青' })], materials: ['劇情', '狀態'] }
  const rendered = { 劇情: { label: '最近劇情', text: '清晨。', dynamic: false }, 狀態: { label: '狀態', text: '信任 40', dynamic: true } }
  const request = buildJudgeRequest({ batch, rendered, order: ['劇情', '狀態'], texts: DEFAULT_TEXTS, input: '你好', renderHeader: (text, n) => '請回答以下 ' + n + ' 題：' })
  assert.match(request.user, /【資料 A：最近劇情】\n清晨。\n\n【資料 B：狀態】\n信任 40\n\n本輪玩家輸入：\n你好\n\n請回答以下 1 題：/)
  assert.match(request.user, /【題 1】id: mood｜填空｜30 字內｜依據：資料 A、資料 B\n針對：阿青/)
  assert.deepEqual(request.tool.parameters.required, ['mood'])
  assert.equal(submitTool([question('x', { reason: 40 })]).parameters.properties.x.properties.reason.type, 'string')
})

test('讀答案：先工具參數，再文字裡的 JSON；多包一層也認得；容忍尾逗號', () => {
  assert.deepEqual(extractAnswers({ toolArgs: '{"a":{"answer":"x"}}', text: '' }, ['a']), { a: { answer: 'x' } })
  assert.deepEqual(extractAnswers({ toolArgs: '', text: '<think>{"a":1}</think>結果：{"a":{"answer":"y"},}' }, ['a']), { a: { answer: 'y' } })
  assert.deepEqual(extractAnswers({ toolArgs: '{"answers":{"a":{"answer":"z"}}}' }, ['a']), { a: { answer: 'z' } })
  assert.equal(extractAnswers({ text: '沒有答案' }, ['a']), null)
})

test('驗證：單選、多選項數、填空字數、列舉丟掉不合格的項目', () => {
  assert.equal(validateAnswer(question('s'), { answer: 'b' }).value, 'b')
  assert.equal(validateAnswer(question('s'), { answer: 'c' }).ok, false)
  assert.equal(validateAnswer(question('s', { judgment: { allowNone: true } }), { answer: null }).ok, true)
  const multi = question('m', { type: 'multi', min: 1, max: 1 })
  assert.equal(validateAnswer(multi, { answer: ['a', 'b'] }).ok, false)
  assert.deepEqual(validateAnswer(multi, { answer: ['a', 'a'] }).value, ['a'])
  assert.equal(validateAnswer(question('f', { type: 'fill', max: 3, options: null }), { answer: '太長了喔' }).ok, false)
  const notes = []
  const list = question('l', { type: 'list', min: 0, max: 5, options: null, fields: { 名稱: { type: 'fill', max: 5 }, 危險度: { type: 'single', options: { safe: '安全' }, allowNone: false } } })
  const checked = validateAnswer(list, { answer: [{ 名稱: '洞穴', 危險度: 'safe' }, { 名稱: '花海', 危險度: 'lava' }] }, notes)
  assert.deepEqual(checked.value, [{ 名稱: '洞穴', 危險度: 'safe' }])
  assert.match(notes[0], /第 2 項丟掉：「危險度」選了不存在的 id/)
})

// ---------- 大綱與潤飾 ----------

const ev = (no, text, need = 'must', extra = {}) => ({ no, text, need, tone: null, group: null, ...extra })

test('停止點只認最後一項；前面的 end 改成 must 並提醒', () => {
  const notes = []
  const events = normalizeEvents([ev(1, '甲', 'end'), ev(2, '乙')], notes)
  assert.equal(events[0].need, 'must')
  assert.match(notes[0], /事件 1「甲」標了停止點/)
})

test('預設大綱：分組標題、禁止事件不編號、停止點放最後', () => {
  const outline = renderDefaultOutline({
    input: '打怪',
    texts: DEFAULT_TEXTS,
    events: [ev(1, '砍中', 'must', { tone: 'good', group: '第 1 回合' }), ev(2, '不能逃', 'never', { group: '第 1 回合' }), ev(3, '怪倒下', 'end', { tone: 'great' })],
  })
  assert.match(outline, /玩家本輪的行動：\n打怪/)
  assert.match(outline, /［第 1 回合］\n1\. 砍中（必須，成功）\n   ［禁止：不能逃（不能寫成發生）］/)
  assert.match(outline, /本輪寫到這裡為止：\n2\. 怪倒下（大成功）\n寫完這件事就結束本輪/)
})

test('沒有事件：大綱只有玩家行動和一句自然續寫', () => {
  const outline = renderDefaultOutline({ input: '發呆', texts: DEFAULT_TEXTS, events: [] })
  assert.match(outline, /本輪沒有需要裁定的事件/)
  assert.ok(!outline.includes('依序發生'))
})

test('潤飾：不含 @ 的指引放 system，含 @ 的放 user；回覆去掉思考段落並截到上限；建議接在大綱後', () => {
  const fixed = buildPolishRequest({ texts: DEFAULT_TEXTS, guide: '多寫氣味', guideDynamic: false, materials: [{ label: '劇情', text: '清晨' }], sections: [], outline: '【本輪大綱】', max: 300 })
  assert.match(fixed.system, /作者的潤飾指引：\n多寫氣味/)
  assert.match(fixed.user, /【劇情】\n清晨\n\n【本輪大綱】/)
  const dynamic = buildPolishRequest({ texts: DEFAULT_TEXTS, guide: '信任 40', guideDynamic: true, materials: [], sections: [], outline: '大綱', max: 300 })
  assert.match(dynamic.user, /【作者的潤飾指引】\n信任 40\n\n大綱/)
  assert.equal(cleanPolish('<think>想</think>建議一二三', 4), '建議一二…')
  assert.match(joinOutline('大綱', '- 建議', DEFAULT_TEXTS), /^大綱\n\n【寫作建議】[^\n]*\n- 建議$/)
  assert.equal(joinOutline('大綱', null, DEFAULT_TEXTS), '大綱')
})

// ---------- 材料 ----------

test('最近劇情：每輪附玩家輸入，去掉 HTML 與程式碼塊，超過上限從最舊的輪拿掉', () => {
  const history = [
    { role: 'assistant', text: '開場', turn: 1 },
    { role: 'user', text: '走', turn: 2 }, { role: 'assistant', text: '<div>森林</div>```js\nx\n```很暗', turn: 2 },
    { role: 'user', text: '跑', turn: 3 }, { role: 'assistant', text: '溪邊', turn: 3 },
  ]
  assert.equal(renderStory(history, { turns: 2 }), '（第 2 輪）\n玩家：走\n森林很暗\n\n（第 3 輪）\n玩家：跑\n溪邊')
  assert.equal(renderStory(history, { turns: 2, max: 15 }), '（第 3 輪）\n玩家：跑\n溪邊')
  assert.equal(cleanStoryText('<b>粗</b>體'), '粗體')
  assert.equal(cleanStoryText('她笑了。@bubble:aqing|阿青|smile|[走吧]'), '她笑了。阿青：「走吧」')
})
