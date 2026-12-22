// 裁定（app/ruling.js）與接進 generate() 之後的整輪流程，用假模型。
// 架構.md §7.6 M3 清單「不在 DSH 測、由自動測試涵蓋」的失敗情況都在這裡。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { runRuling } from '../../lib/app/ruling.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { PjError } from '../../lib/core/errors.js'
import { pickMvuVariables } from '../../lib/core/reference.js'
import { createFakeHost } from '../fakes/host.js'

const card = name => JSON.parse(readFileSync(new URL('../cards/' + name + '.card.json', import.meta.url), 'utf8')).data
const forest = card('forest-herbs')
const INITVAR = readInitvar(forest)
const VARIABLES = INITVAR.value
const MODEL = { provider: 'p', model: 'm' }

// 依題目 id 作答的假判定模型；writer、polish 回固定文字
function answerer(answers, { polish = '- 先寫溪水聲，再寫採藥。', writer = '正文。' } = {}) {
  return call => {
    if (call.purpose === 'writer') return { text: writer }
    if (call.purpose === 'polish') return typeof polish === 'object' ? polish : { text: polish }
    const qids = Object.keys(call.tools[0].parameters.properties)
    const out = {}
    for (const qid of qids) {
      const base = qid.replace(/#\d+$/, '')
      const value = typeof answers[qid] === 'function' ? answers[qid](call) : answers[qid] !== undefined ? answers[qid] : answers[base]
      if (value !== undefined) out[qid] = typeof value === 'object' && value !== null && !Array.isArray(value) && 'answer' in value ? value : { answer: value }
    }
    return { tool: out }
  }
}

const NEW_PLACES = [{ 名稱: '幽暗洞穴', 描述: '很深的洞', 危險度: 'deadly' }, { 名稱: '花海', 描述: '開滿花', 危險度: 'risky' }]
const ANSWERS = { action: 'gather', tools: [], newPlaces: NEW_PLACES, mood: '小心點', worth: 'yes', talkReact: 'warm' }

function hostFor(cardData, llm, extra = {}) {
  const entries = (cardData.character_book ? cardData.character_book.entries : []).map(entry => ({ title: entry.comment || entry.name, keys: entry.keys, enabled: entry.enabled, content: entry.content }))
  return createFakeHost({ games: { g: { cardId: 'c', card: cardData, turnState: { turn: 2 }, foregroundModel: MODEL, preset: null, playMaterial: { worldbookEntries: entries }, data: null, ...extra } }, llm })
}

async function started(cardData, llm, extra) {
  const host = hostFor(cardData, llm, extra)
  const app = createApp(host)
  await app.start()
  const generator = host.state.generators.get('writer')
  return { host, generate: args => generator.generate(args) }
}

function materials(input, overrides = {}) {
  return {
    schemaVersion: 1, gameId: 'g', operationId: 'op1', reason: 'normal',
    input: { raw: input, text: input },
    history: [{ role: 'assistant', text: '清晨的霧還沒散。', turn: 1, greeting: true }, { role: 'user', text: input, turn: 2 }],
    context: [{ id: 'worldbook:recalled', kind: 'worldbook', text: '溪邊長滿青苔。' }, { id: 'requirement:0', kind: 'script', text: '劇本：第一幕。' }],
    state: { variables: structuredClone(VARIABLES) },
    identities: {},
    ...overrides,
  }
}

const judgeCalls = host => host.state.modelCalls.filter(call => call.purpose === 'judge')
const writerTail = host => host.state.modelCalls.filter(call => call.purpose === 'writer').pop().messages.slice(-1)[0].text

// ---------- 整輪 ----------

test('採藥：判定 1 次，大綱在寫作請求末段，參考資料照 frontstage.normal，不放劇本', async () => {
  const { host, generate } = await started(forest, answerer(ANSWERS))
  const result = await generate({ materials: materials('我去採藥草。') })
  assert.equal(result.text, '正文。')
  assert.equal(judgeCalls(host).length, 1)
  const judge = judgeCalls(host)[0]
  assert.deepEqual(judge.tools.map(tool => tool.name), ['submit_answers'])
  assert.match(judge.system, /你是這個故事的裁判/)
  assert.match(judge.messages[0].text, /【題 1】id: action｜單選/)
  const tail = writerTail(host)
  assert.match(tail, /【本輪大綱】/)
  assert.match(tail, /採到 \d 株藥草/)
  assert.match(tail, /〈描寫資料〉\n時間 清晨/)
  assert.match(tail, /〈召回世界書〉\n溪邊長滿青苔/)
  assert.ok(!tail.includes('劇本：第一幕'))
  assert.ok(tail.indexOf('【參考資料】') < tail.indexOf('【本輪大綱】'))
  const line = host.logs.find(log => /裁定寫作完成/.test(log.message)).message
  assert.match(line, /判定呼叫 1 次、事件 1 件、骰子 1 次/)
})

test('MVU 在訊息層（宿主實際的存法）：聊天層 variables 沒有 stat_data 時讀 messageVariables，正常裁定', async () => {
  const { host, generate } = await started(forest, answerer(ANSWERS))
  const result = await generate({ materials: materials('我去採藥草。', { state: { variables: { 無關: 1 }, messageVariables: { stat_data: structuredClone(VARIABLES), schema: {} }, status: '' } }) })
  assert.equal(result.text, '正文。')
  assert.equal(judgeCalls(host).length, 1)
  assert.match(writerTail(host), /【本輪大綱】/)
})

test('pickMvuVariables：訊息層有 stat_data 優先；都沒有時回傳聊天層', () => {
  const msg = { stat_data: { a: 1 } }
  assert.equal(pickMvuVariables({ variables: { stat_data: { b: 2 } }, messageVariables: msg }), msg)
  assert.deepEqual(pickMvuVariables({ variables: { stat_data: { b: 2 } }, messageVariables: null }), { stat_data: { b: 2 } })
  assert.deepEqual(pickMvuVariables({ variables: { x: 1 }, messageVariables: undefined }), { x: 1 })
  assert.equal(pickMvuVariables(null), null)
})

test('探索：each 逐個新地點問、生成的題號是 worth#1、worth#2，程序照答案換地點並停在那裡', async () => {
  const { host, generate } = await started(forest, answerer({ ...ANSWERS, action: 'explore' }))
  await generate({ materials: materials('往深處走。') })
  const calls = judgeCalls(host)
  assert.equal(calls.length, 3)
  assert.match(calls[2].messages[0].text, /id: worth#1[\s\S]*針對：幽暗洞穴[\s\S]*id: worth#2[\s\S]*針對：花海/)
  const tail = writerTail(host)
  assert.match(tail, /阿青攔住主角，不讓靠近 幽暗洞穴/)
  assert.match(tail, /本輪寫到這裡為止：\n\d+\. 兩人決定深入 花海/)
  assert.match(tail, /地點 花海/) // 參考資料用裁定後的工作副本
})

test('聊天：禁止事件縮排不編號；理由題帶理由', async () => {
  const { host, generate } = await started(forest, answerer({ ...ANSWERS, action: 'talk', talkReact: { reason: '她今天心情好', answer: 'warm' } }))
  await generate({ materials: materials('和阿青聊天。') })
  const tail = writerTail(host)
  assert.match(tail, /1\. 阿青難得多說了幾句（必須，成功）\n   ［禁止：阿青突然離開隊伍（不能寫成發生）］/)
})

test('重生成、重試沿用本輪裁定：不再呼叫判定，大綱相同', async () => {
  const { host, generate } = await started(forest, answerer({ ...ANSWERS, action: 'fight' }))
  await generate({ materials: materials('打史萊姆。') })
  const first = writerTail(host)
  await generate({ materials: materials('打史萊姆。', { reason: 'regenerate', operationId: 'op2', guidance: '寫緊張一點' }) })
  await generate({ materials: materials('打史萊姆。', { reason: 'retry', operationId: 'op3' }) })
  assert.equal(judgeCalls(host).length, 1)
  const outline = text => text.slice(text.indexOf('【本輪大綱】'), text.indexOf('除了上述結果'))
  const second = writerTail(host)
  assert.equal(outline(second), outline(first))
  assert.ok(host.logs.some(log => /沿用本輪裁定/.test(log.message)))
})

test('宿主實際的歷史形狀：一般生成帶本輪空白正文，重生成不帶，仍算同一輪並沿用裁定', async () => {
  const { host, generate } = await started(forest, answerer({ ...ANSWERS, action: 'fight' }))
  const base = [{ role: 'assistant', text: '清晨的霧還沒散。', turn: 1, greeting: true }]
  await generate({ materials: materials('打史萊姆。', { history: [...base, { role: 'user', text: '打史萊姆。', turn: 4 }, { role: 'assistant', text: '', turn: 4 }] }) })
  await generate({ materials: materials('打史萊姆。', { reason: 'regenerate', operationId: 'op2', history: base }) })
  assert.equal(judgeCalls(host).length, 1)
  const turns = host.logs.map(log => (/第 (\d+) 輪裁定寫作完成/.exec(log.message) || [])[1]).filter(Boolean)
  assert.deepEqual(turns, ['2', '2'])
  const writer = host.state.modelCalls.filter(call => call.purpose === 'writer')[0]
  assert.equal(writer.messages.filter(m => m.role === 'user' && m.text.trim() === '打史萊姆。').length, 0, '本輪輸入不再重複出現在歷史裡')
})

test('裁定中被停止：日誌寫輪號和「裁定中」', async () => {
  const { host, generate } = await started(forest, () => ({ text: '{}', delay: 200 }))
  const controller = new AbortController()
  setTimeout(() => controller.abort(), 20)
  await assert.rejects(generate({ materials: materials('我去採藥草。'), signal: controller.signal }), error => error.code === 'PJ_ABORTED')
  assert.ok(host.logs.some(log => log.level === 'info' && /^第 2 輪被停止（裁定中；/.test(log.message)), JSON.stringify(host.logs.map(l => l.message)))
})

test('開場白的 <initvar> 區塊不進寫作請求的歷史，也不進判定的最近劇情', async () => {
  const { host, generate } = await started(forest, answerer(ANSWERS))
  const greeting = '清晨的霧還沒散。\n<initvar>{"時間":"清晨","阿青":{"信任":40}}</initvar>'
  await generate({ materials: materials('我去採藥草。', { history: [{ role: 'assistant', text: greeting, turn: 1, greeting: true }, { role: 'user', text: '我去採藥草。', turn: 2 }, { role: 'assistant', text: '', turn: 2 }] }) })
  const all = host.state.modelCalls.flatMap(call => [call.system || '', ...call.messages.map(m => m.text)]).join('\n')
  assert.ok(!/initvar|"信任":40/.test(all), '沒有任何請求帶著 initvar')
  const writer = host.state.modelCalls.find(call => call.purpose === 'writer')
  assert.ok(writer.messages.some(m => m.text === '清晨的霧還沒散。'), '開場白的正文還在')
})

test('記憶體清空後重新裁定：同一輪同一個輸入，骰子相同（設計 §3.3 第 4 條）', async () => {
  const run = async () => {
    const { host, generate } = await started(forest, answerer({ ...ANSWERS, action: 'fight' }))
    await generate({ materials: materials('打史萊姆。', { reason: 'regenerate' }) })
    return writerTail(host)
  }
  const outline = text => text.slice(text.indexOf('【本輪大綱】'))
  assert.equal(outline(await run()), outline(await run()))
})

test('同一輪重新送出（一般生成）會重新裁定', async () => {
  const { host, generate } = await started(forest, answerer(ANSWERS))
  await generate({ materials: materials('我去採藥草。') })
  await generate({ materials: materials('我去採藥草。', { operationId: 'op2' }) })
  assert.equal(judgeCalls(host).length, 2)
})

test('程序出錯：整輪回滾成自然續寫，參考資料照 frontstage.fallback（用 mvuStart），日誌指出步驟', async () => {
  const { host, generate } = await started(card('forest-herbs-runtime-error'), answerer({ ...ANSWERS, action: 'rest' }))
  const result = await generate({ materials: materials('休息一下。') })
  assert.equal(result.text, '正文。')
  const tail = writerTail(host)
  assert.ok(!tail.includes('【本輪大綱】'))
  assert.match(tail, /本輪無預設事件裁定/)
  assert.match(tail, /〈完整狀態〉[\s\S]*地點：森林入口/)
  assert.match(tail, /【玩家本輪輸入】\n休息一下。/)
  const warn = host.logs.find(log => log.level === 'warn' && /裁定出錯/.test(log.message)).message
  assert.match(warn, /階段 settle〈休息時清點藥水〉（stages\[4\]\.steps\[0\]\.cases\.rest\[0\]）/)
  assert.ok(host.logs.some(log => /自然續寫（裁定出錯）完成/.test(log.message)))
})

test('潤飾版：大綱後面接寫作建議；潤飾請求帶作者指引和程式大綱', async () => {
  const { host, generate } = await started(card('forest-herbs-polish'), answerer(ANSWERS))
  await generate({ materials: materials('我去採藥草。') })
  const polish = host.state.modelCalls.find(call => call.purpose === 'polish')
  assert.match(polish.system, /多描寫森林的聲音和氣味/)
  assert.match(polish.system, /不超過 300 字/)
  assert.match(polish.messages[0].text, /【本輪大綱】/)
  assert.match(writerTail(host), /【寫作建議】[^\n]*\n- 先寫溪水聲/)
})

test('潤飾失敗只交程式大綱', async () => {
  const { host, generate } = await started(card('forest-herbs-polish'), answerer(ANSWERS, { polish: { error: new PjError('PJ_MODEL_NETWORK', '斷線') } }))
  await generate({ materials: materials('我去採藥草。') })
  const tail = writerTail(host)
  assert.match(tail, /【本輪大綱】/)
  assert.ok(!tail.includes('【寫作建議】'))
  assert.ok(host.logs.some(log => /潤飾失敗（PJ_MODEL_NETWORK）/.test(log.message)))
})

test('進度推送：pj-progress 依序是準備、裁定（階段 N/M）、寫作，結束時推 null；已完成階段數會增加', async () => {
  const { host, generate } = await started(forest, answerer(ANSWERS))
  await generate({ materials: materials('我去採藥草。') })
  const progress = host.state.published.filter(item => item.name === 'pj-progress').map(item => item.data)
  assert.equal(progress[0].phase, 'preparing')
  const ruling = progress.find(item => item && item.phase === 'ruling')
  assert.equal(ruling.stage.id, 'route')
  assert.equal(ruling.stage.count, ruling.count)
  assert.ok(progress.some(item => item && item.done >= 1), '已完成階段數')
  const writing = progress.filter(item => item && item.phase === 'writing')
  assert.ok(writing.length >= 1)
  assert.equal(typeof writing[writing.length - 1].text, 'string', '串流預覽預設開')
  assert.equal(progress[progress.length - 1], null, '結束時推 null')
  assert.ok(host.state.published.some(item => item.name === 'pj-rev' && item.data.request >= 1), '送出請求時 request 版本加一')
})

test('最新一輪的詳情只在記憶體：紀錄和模型原始回覆、最近一次的請求；不寫進本局資料', async () => {
  const host = hostFor(forest, answerer(ANSWERS), { data: { devRulings: [{ turn: 1 }], devLastRuling: { turn: 0 }, 其他: 1 } })
  const app = createApp(host)
  await app.start()
  await host.state.generators.get('writer').generate({ materials: materials('我去採藥草。') })
  const latest = app.live.latestOf('g')
  assert.equal(latest.record.kind, 'normal')
  assert.ok(latest.raw.stages.route[0].attempts.length >= 1, '模型原始回覆')
  assert.ok(Array.isArray(latest.record.order) && latest.record.order[0].id === 'route', '階段順序與耗時')
  const requests = app.live.requestsOf('g')
  assert.equal(requests.list[0].id, 'writer')
  assert.ok(requests.list.some(item => item.id.startsWith('judge:route:')), '判定各批')
  assert.ok(requests.list[0].tree.some(node => node.id === 'tail'), '寫作請求有本輪末段')
  const data = host.state.games.g.data
  assert.equal(data.devRulings, undefined, '舊的開發紀錄欄位存檔時刪掉')
  assert.equal(data.devLastRuling, undefined)
  assert.equal(data.其他, 1)
})

// ---------- 失敗情況（直接跑 runRuling） ----------

function settingsWith(patch = {}) {
  const { value } = mergeSettings({})
  return { ...value, ...patch, timeouts: { ...value.timeouts, ...(patch.timeouts || {}) }, calls: { ...value.calls, ...(patch.calls || {}) } }
}

async function rule(llm, { settings = settingsWith(), input = '往深處走。', cardData = forest, rejudge = 0 } = {}) {
  const host = hostFor(cardData, llm, { backgroundModel: { provider: 'bg', model: 'cheap' } })
  const loaded = loadDeclaration(cardData.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(cardData) })
  const working = structuredClone(VARIABLES.stat_data || VARIABLES)
  const result = await runRuling({
    host, gameId: 'g', turn: 2, rawInput: input, inputText: input, loaded, settings, rejudge,
    working, start: structuredClone(working), rules: buildMvuRules(readInitvar(cardData)),
    sources: { input, history: [{ role: 'assistant', text: '清晨。', turn: 1 }], worldbook: [], card: cardData, recalled: '', sections: [], sectionAllowed: () => true },
  })
  return { host, result }
}

test('判定用本局後台模型', async () => {
  const { host } = await rule(answerer({ ...ANSWERS, action: 'gather' }))
  assert.deepEqual(judgeCalls(host)[0].model, { provider: 'bg', model: 'cheap' })
})

test('429 重試一次成功', async () => {
  let count = 0
  const ok = answerer({ ...ANSWERS, action: 'gather' })
  const { host, result } = await rule(call => (count++ === 0 ? { error: new PjError('PJ_MODEL_RATE_LIMIT', '太多請求') } : ok(call)))
  assert.equal(judgeCalls(host).length, 2)
  assert.equal(result.stages.route.results.action, 'gather')
  assert.equal(result.stages.route.meta.action.usedDefault, false)
})

test('網路錯誤兩次：那一批用 default，程序照跑', async () => {
  const { host, result } = await rule(() => ({ error: new PjError('PJ_MODEL_NETWORK', '斷線') }))
  assert.equal(judgeCalls(host).length, 2)
  assert.equal(result.kind, 'normal')
  assert.equal(result.stages.route.results.action, 'other')
  assert.equal(result.stages.route.meta.action.usedDefault, true)
  assert.ok(result.notes.some(note => /第 1 批失敗（PJ_MODEL_NETWORK）/.test(note)))
})

test('單次判定逾時：重試一次後用 default', async () => {
  const settings = settingsWith({ timeouts: { judgeCall: 0.05, judgeTotal: 5 } })
  const { host, result } = await rule(() => ({ delay: 200, tool: {} }), { settings })
  assert.equal(judgeCalls(host).length, 2)
  assert.equal(result.stages.route.meta.action.usedDefault, true)
  assert.ok(result.dev.stages[0].batches[0].attempts.every(attempt => /PJ_TIMEOUT_JUDGE/.test(attempt.error)))
})

test('整段裁定時限到了：後面的模糊階段直接用 default，程序階段照跑', async () => {
  // 單次呼叫的時限是 min(judgeCall, 剩下的整段時間)：route 在時限內回來，scan 跑到一半時限就到了
  const settings = settingsWith({ timeouts: { judgeCall: 5, judgeTotal: 0.15 } })
  const ok = answerer({ ...ANSWERS, action: 'explore' })
  const { host, result } = await rule(call => ({ ...ok(call), delay: 100 }), { settings })
  assert.equal(judgeCalls(host).length, 2)
  assert.equal(result.stages.route.results.action, 'explore')
  assert.deepEqual(result.stages.scan.results.newPlaces, [])
  assert.equal(result.stages.scan.meta.newPlaces.usedDefault, true)
  assert.ok(result.notes.some(note => /PJ_TIMEOUT_JUDGE|整段裁定時限到了/.test(note)))
  assert.ok(result.events.length >= 1) // settle 照跑：沒發現新地方
})

test('每輪呼叫上限：用完後剩下的題目用 default', async () => {
  const settings = settingsWith({ calls: { perTurn: 1 } })
  const { host, result } = await rule(answerer({ ...ANSWERS, action: 'explore' }), { settings })
  assert.equal(judgeCalls(host).length, 1)
  assert.equal(result.stages.scan.meta.newPlaces.usedDefault, true)
  assert.ok(result.notes.some(note => /PJ_LIMIT_CALLS/.test(note)))
})

test('答案不合法用 default；列舉題只丟不合格的那一項', async () => {
  const { result } = await rule(answerer({ ...ANSWERS, action: 'teleport', newPlaces: [NEW_PLACES[0], { 名稱: '沒有危險度' }] }))
  assert.equal(result.stages.route.results.action, 'other')
  assert.match(result.stages.route.meta.action.problem, /不存在的 id/)
  assert.ok(result.notes.some(note => /判斷 route\.action 答案不合法/.test(note)))
})

test('模型沒用工具、改用文字回 JSON 也讀得到', async () => {
  const { result } = await rule(call => (call.purpose === 'judge' ? { text: '好的。\n```json\n{"action":{"reason":"在採藥","answer":"gather"},"tools":{"answer":[]}}\n```' } : { text: '' }))
  assert.equal(result.stages.route.results.action, 'gather')
  assert.equal(result.stages.route.meta.action.reason, '在採藥')
  assert.equal(result.dev.stages[0].batches[0].via, 'text')
})

test('讀不到 JSON 重試一次，還是不行就用 default', async () => {
  const { host, result } = await rule(() => ({ text: '我不知道。' }))
  assert.equal(judgeCalls(host).length, 2)
  assert.equal(result.stages.route.meta.action.usedDefault, true)
})

test('取消會往外丟，不改成 default', async () => {
  const controller = new AbortController()
  const host = hostFor(forest, () => ({ delay: 50, tool: {} }))
  const loaded = loadDeclaration(forest.extensions['dsh.prejudge'], { hasMvu: true, initvar: INITVAR })
  const working = structuredClone(VARIABLES.stat_data || VARIABLES)
  setTimeout(() => controller.abort(), 10)
  await assert.rejects(runRuling({
    host, gameId: 'g', turn: 2, rawInput: 'x', inputText: 'x', loaded, settings: settingsWith(), signal: controller.signal,
    working, start: structuredClone(working), rules: buildMvuRules(INITVAR),
    sources: { input: 'x', history: [], worldbook: [], card: forest, recalled: '', sections: [], sectionAllowed: () => true },
  }), error => error.code === 'PJ_ABORTED')
})

test('rejudge 不同，骰子就不同的種子', async () => {
  const ok = answerer({ ...ANSWERS, action: 'fight' })
  const rolls = async rejudge => (await rule(ok, { rejudge })).result.rolls.map(roll => roll.total).join(',')
  assert.equal(await rolls(0), await rolls(0))
  const variants = new Set([await rolls(0), await rolls(1), await rolls(2), await rolls(3)])
  assert.ok(variants.size > 1)
})

test('寫作時限：整輪預算扣掉裁定用掉的時間和 10 秒緩衝，到了丟 PJ_TIMEOUT_WRITE', async () => {
  const { createPassthroughWriter, WRITE_MARGIN_MS } = await import('../../lib/app/passthrough.js')
  const ok = answerer(ANSWERS)
  const host = hostFor(forest, call => (call.purpose === 'writer' ? { delay: 300, text: '太慢了' } : ok(call)))
  const writer = createPassthroughWriter(host, { budgetMs: WRITE_MARGIN_MS + 100 })
  await assert.rejects(writer.generate({ materials: materials('我去採藥草。') }), error => error.code === 'PJ_TIMEOUT_WRITE')
})

test('上次是 fallback 輪：重生成不沿用，重新裁定', async () => {
  const { host, generate } = await started(card('forest-herbs-runtime-error'), answerer({ ...ANSWERS, action: 'rest' }))
  await generate({ materials: materials('休息一下。') })
  await generate({ materials: materials('休息一下。', { reason: 'regenerate', operationId: 'op2' }) })
  assert.equal(judgeCalls(host).length, 2)
})

test('規則改了：重生成不沿用，重新裁定', async () => {
  const { host, generate } = await started(forest, answerer(ANSWERS))
  await generate({ materials: materials('我去採藥草。') })
  const changed = structuredClone(forest)
  changed.extensions['dsh.prejudge'].const.信任門檻 = 50
  host.state.games.g.card = changed
  await generate({ materials: materials('我去採藥草。', { reason: 'regenerate', operationId: 'op2' }) })
  assert.equal(judgeCalls(host).length, 2)
})

// ---------- M9a：指引、診斷資訊、阻尼器提醒 ----------
const guideMaterials = input => materials(input, { context: [{ id: 'worldbook:recalled', kind: 'worldbook', text: '溪邊長滿青苔。' }, { id: 'requirement:0', kind: 'script', text: '劇本：第一幕。' }, { id: 'guide:0', kind: 'guide', text: '讓阿青多說一點過去。' }] })

test('指引（宿主 Guide）：有聲明時預設給判定、不給寫作；放行給寫作就放 ④ 外部段落區', async () => {
  const { host, generate } = await started(forest, answerer(ANSWERS))
  await generate({ materials: guideMaterials('我去採藥草。') })
  assert.match(judgeCalls(host)[0].messages[0].text, /【指引】[^\n]*\n讓阿青多說一點過去。/)
  assert.ok(judgeCalls(host)[0].messages[0].text.indexOf('讓阿青多說') < judgeCalls(host)[0].messages[0].text.indexOf('本輪玩家輸入'))
  assert.ok(!writerTail(host).includes('讓阿青多說一點過去'), '寫作預設不放指引')
  // 放行給寫作、屏蔽判定
  const set = host.state.handlers.get('dsh-tavern-prejudge/settings/set')
  await set({ layer: 'user', path: 'allowSections.writer.tavern:guide', value: 'allow' })
  await set({ layer: 'user', path: 'allowSections.judge.tavern:guide', value: 'block' })
  host.state.modelCalls.length = 0
  await generate({ materials: guideMaterials('我去採藥草。') })
  assert.ok(!judgeCalls(host)[0].messages[0].text.includes('讓阿青多說'))
  assert.match(writerTail(host), /【指引】[^\n]*\n讓阿青多說一點過去。/)
  // ① 後面的固定規則區：目前沒有內容，不放進訊息
  const lead = host.state.modelCalls.filter(call => call.purpose === 'writer').pop().messages[0].text
  assert.ok(!lead.includes('其他插件的固定規則'))
})

test('診斷資訊：每輪開始、階段、模型、結束都記下；不含輸入、正文、提示詞', async () => {
  const { host, generate } = await started(forest, answerer(ANSWERS))
  await generate({ materials: materials('我去採藥草。') })
  const diag = await host.state.handlers.get('dsh-tavern-prejudge/diagnostics')({ gameId: 'g' })
  const value = JSON.parse(diag.text)
  assert.equal(value.plugin.id, 'dsh-tavern-prejudge')
  assert.equal(value.host.apiVersion, 8)
  const kinds = value.game.events.map(event => event.kind)
  assert.equal(kinds[0], 'begin')
  assert.equal(kinds[kinds.length - 1], 'end')
  assert.ok(value.game.events.some(event => event.kind === 'model' && event.purpose === 'judge' && event.model === 'p/m' && event.result === 'ok'))
  assert.ok(value.game.events.some(event => event.kind === 'model' && event.purpose === 'writer'))
  assert.ok(value.game.events.some(event => event.kind === 'stage'))
  assert.ok(!diag.text.includes('採藥草') && !diag.text.includes('正文。') && !diag.text.includes('裁判'), '不含輸入、正文、提示詞')
})

test('診斷資訊：每局最多 200 筆，舊的丟掉；錯誤只記代碼', async () => {
  const { createDiag } = await import('../../lib/app/diag.js')
  const diag = createDiag()
  for (let index = 0; index < 250; index++) diag.note('g', { kind: 'stage', id: 's' + index })
  const events = diag.eventsOf('g')
  assert.equal(events.length, 200)
  assert.equal(events[0].id, 's50')
  const { host, generate } = await started(forest, () => ({ error: new PjError('PJ_MODEL_RATE_LIMIT', '限流：秘密內容') }))
  await assert.rejects(generate({ materials: materials('我去採藥草。') }))
  const text = (await host.state.handlers.get('dsh-tavern-prejudge/diagnostics')({ gameId: 'g' })).text
  assert.ok(text.includes('PJ_MODEL_RATE_LIMIT'))
  assert.ok(!text.includes('秘密內容'))
})

test('阻尼器提醒：有聲明的卡而阻尼器開著時 status.damper 是真；關著、直通的卡不提醒', async () => {
  const { host } = await started(forest, answerer(ANSWERS))
  const status = host.state.handlers.get('dsh-tavern-prejudge/status')
  assert.equal((await status({ gameId: 'g' })).damper, false, '宿主沒有阻尼器設定接口')
  host.state.damper = { enabled: true }
  assert.equal((await status({ gameId: 'g' })).damper, true)
  host.state.damper = { enabled: false }
  assert.equal((await status({ gameId: 'g' })).damper, false)
  const plain = await started({ ...forest, extensions: {} }, answerer(ANSWERS))
  plain.host.state.damper = { enabled: true }
  assert.equal((await plain.host.state.handlers.get('dsh-tavern-prejudge/status')({ gameId: 'g' })).damper, false)
})
