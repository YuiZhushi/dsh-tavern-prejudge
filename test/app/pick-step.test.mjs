// 抽選 pick（聲明規格 §5.2）：抽法、載入檢查、整輪裁定、位置、沿用、試跑、遮蔽、紀錄大小。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkCard } from '../../lib/core/check-card.js'
import { candidateName, drawIndexes, tableKind } from '../../lib/core/pick.js'
import { cleanDice, diceSteps } from '../../lib/core/tryrun.js'
import { maskRecord } from '../../lib/core/view.js'
import { buildRecord, fitRecord, slimRecord } from '../../lib/core/record.js'
import { renderReused, runRuling } from '../../lib/app/ruling.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { createScope } from '../../lib/core/scope.js'
import { evaluate, parseFormula, restoreOrigins } from '../../lib/core/formula.js'
import { compileTemplate } from '../../lib/core/template.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { weightText } from '../../src/client/records.js'
import { createFakeHost } from '../fakes/host.js'

const STAT = {
  森林: [{ 名稱: '狼', 血: 5, 出現率: 3 }, { 名稱: '熊', 血: 0, 出現率: 1 }, { 名稱: '蛇', 血: 2, 出現率: 0 }, '$__META_EXTENSIBLE__$'],
  同伴: { 阿青: { 血: 9 }, 小白: { 血: 3 } },
  個數: 2, 空: [], 稱號: ['勇者', '旅人'],
}
const CONST = {
  天氣表: { 晴: 5, 雨: 3, 暴風: 0 }, 地點: ['溪邊', '山洞', '空地'],
  季: { 春: { 晴: 5, 雨: 3 } }, 怪物表: { 狼: { 血: 5, 權重: 3 }, 熊: { 血: 20, 權重: 0 } }, 混用: { 甲: 1, 乙: '二' }, 負: { 甲: -1, 乙: 2 }, 空表: {}, 數字: 5,
}
const program = (id, ...steps) => ({ id, type: 'program', steps })
const cardOf = stages => ({ name: '測試', first_mes: '<initvar>' + JSON.stringify(STAT) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, const: CONST, stages, frontstage: { normal: [], fallback: [] }, settle: { program: ['森林', '同伴'] } } } })
const load = stages => { const card = cardOf(stages); return loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card) }) }
const problems = step => { const { errors, warnings } = load([program('s', step)]); return { errors: errors.map(item => item.path + '：' + item.message).join('\n'), warnings: warnings.map(item => item.message).join('\n') } }

function setup(stages, { forced, limits, turn = 2, stat = STAT } = {}) {
  const card = cardOf(stages)
  const loaded = load(stages)
  assert.deepEqual(loaded.errors, [])
  const model = { provider: 'p', model: 'm' }
  const host = createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn }, foregroundModel: model, backgroundModel: model, preset: null, playMaterial: { worldbookEntries: [] }, data: null } } })
  return {
    host, gameId: 'g', turn, rawInput: '走', inputText: '走', loaded, settings: mergeSettings(limits ? { user: { limits } } : {}).value,
    working: structuredClone(stat), start: structuredClone(stat), rules: buildMvuRules(readInitvar(card)),
    sources: { input: '走', history: [], worldbook: [], card, recalled: '', sections: [], sectionAllowed: () => true },
    ...(forced ? { forcedRoll: key => forced[key.split('.').pop()] ?? null } : {}),
  }
}
const run = (stages, options) => runRuling(setup(stages, options))
const one = async (step, options) => { const out = await run([program('s', step)], options); assert.equal(out.kind, 'normal', out.error && out.error.message); return { value: out.stages.s.results[step.pick], roll: out.rolls[0], out } }

test('照權重抽：邊界、不重複、可重複、指定第一個、不夠抽', () => {
  const draw = (weights, points, more = {}) => drawIndexes({ weights, count: 1, rng: () => points.shift(), ...more })
  assert.deepEqual(draw([5, 3], [0]), [0])
  assert.deepEqual(draw([5, 3], [0.624]), [0])
  assert.deepEqual(draw([5, 3], [0.625]), [1])
  assert.deepEqual(draw([5, 3], [0.99999]), [1])
  assert.deepEqual(draw([1, 1, 1], [0, 0, 0], { count: 5 }), [0, 1, 2])
  assert.deepEqual(draw([1, 1], [0, 0, 0], { count: 3, allowRepeat: true }), [0, 0, 0])
  assert.deepEqual(draw([1, 1, 1], [0], { count: 2, first: 2 }), [2, 0])
  assert.deepEqual(draw([], [], { count: 3, allowRepeat: true }), [])
  assert.deepEqual([0, 0.5, 0.99].map(point => draw([1e308, 1e308, 1e308], [point])[0]), [0, 1, 2])
  assert.deepEqual([0, 0.5, 0.99].map(point => draw([1e308, 1e-20, 1e-20, 1e-20], [0, point], { count: 2 })[1]), [1, 2, 3])
  const seen = [0, 0]
  for (let i = 0; i < 8000; i++) seen[drawIndexes({ weights: [0.3, 0.1], count: 1, rng: () => (i + 0.5) / 8000 })[0]] += 1
  assert.deepEqual(seen, [6000, 2000])
  assert.deepEqual([{ a: 1, b: 0.5 }, { a: {}, b: '' }, { a: 1, b: '1' }, {}].map(tableKind), ['weights', 'keys', 'mixed', 'keys'])
  assert.equal(candidateName({ 血: 1 }, '阿青'), '阿青')
  assert.equal(candidateName({ 名稱: '狼' }, 0), '狼')
  assert.equal(candidateName('字'.repeat(50)), '字'.repeat(30) + '…')
})

test('來源：權重表、資料表、const 清單、MVU 清單和物件、鍵名', async () => {
  const weather = await one({ pick: 'x', from: '天氣表' })
  assert.ok(['晴', '雨'].includes(weather.value))
  assert.deepEqual(weather.roll.candidates, [{ name: '晴', weight: 5 }, { name: '雨', weight: 3 }])
  assert.equal(weather.roll.pool, 2)
  assert.ok(CONST.地點.includes((await one({ pick: 'x', from: '地點' })).value))
  assert.equal((await one({ pick: 'x', from: '怪物表', as: 'k', weight: '@{const.怪物表[k].權重}' })).value, '狼')
  const wolf = await one({ pick: 'x', from: '@{mvu.森林}', as: 'e', where: '@{e.血 > 0}', weight: '@{e.出現率}' })
  assert.deepEqual(wolf.value, STAT.森林[0])
  assert.deepEqual(wolf.roll.candidates, [{ name: '狼', weight: 3 }])
  assert.ok([9, 3].includes((await one({ pick: 'x', from: '@{mvu.同伴}' })).value.血))
  assert.ok(['阿青', '小白'].includes((await one({ pick: 'x', from: '@{keys(mvu.同伴)}' })).value))
  assert.ok(['勇者', '旅人'].includes((await one({ pick: 'x', from: '@{mvu.稱號}' })).value))
})

test('個數：清單、公式、0、不夠抽、沒東西抽；沒寫 count 是一項或空值', async () => {
  const two = await one({ pick: 'x', from: '地點', count: '@{mvu.個數}' })
  assert.equal(new Set(two.value).size, 2)
  assert.deepEqual(two.roll.picked.map(item => item.name), two.value)
  const all = await one({ pick: 'x', from: '地點', count: 9 })
  assert.equal(all.value.length, 3)
  assert.match(all.out.notes.join(), /能抽的不夠，要 9 個，只有 3 個/)
  assert.equal((await one({ pick: 'x', from: '地點', count: 9, allowRepeat: true })).value.length, 9)
  const none = await one({ pick: 'x', from: '地點', count: 0 })
  assert.deepEqual([none.value, none.out.notes], [[], []])
  assert.deepEqual((await one({ pick: 'x', from: '@{mvu.空}', count: 2 })).value, [])
  assert.equal((await one({ pick: 'x', from: '@{mvu.空}' })).value, null)
  const capped = await one({ pick: 'x', from: '地點', count: 60, allowRepeat: true }, { limits: { collect: 50 } })
  assert.equal(capped.value.length, 50)
  assert.match(capped.out.notes.join(), /最多抽 50 個/)
})

test('程序錯誤：權重是負數、空值、文字，count 不是 0 以上的整數；暗抽的訊息不說是誰', async () => {
  const fail = async step => { const out = await run([program('s', step)]); assert.equal(out.kind, 'fallback'); return out.error.message }
  const from = { pick: 'x', from: '@{mvu.森林}', as: 'e' }
  assert.match(await fail({ ...from, weight: '@{e.出現率 - 2}' }), /第 2 項「熊」算出來是 -1/)
  assert.match(await fail({ ...from, weight: '@{e.沒有}' }), /pick|權重|數字/)
  assert.match(await fail({ ...from, weight: '@{e.名稱}' }), /權重|數字/)
  assert.doesNotMatch(await fail({ ...from, weight: '@{e.出現率 - 2}', secret: true }), /熊|-1/)
  for (const more of [{ where: '@{e.名稱}' }, { where: '@{e.名稱 > 1}' }, { weight: '@{num(e.名稱)}' }, { from: '@{mvu.森林[0].名稱}' }, { count: '@{mvu.森林[0].名稱}' }]) {
    const message = await fail({ ...from, ...more, secret: true })
    assert.match(message, /暗抽的 (where|weight|from|count) 算不出來/)
    assert.doesNotMatch(message, /狼/)
  }
  assert.match(await fail({ pick: 'x', from: '地點', count: '@{mvu.個數 - 3}' }), /count 要是 0 以上的整數/)
  assert.match(await fail({ pick: 'x', from: '地點', count: '@{mvu.個數 / 4}' }), /count 要是 0 以上的整數/)
})

test('抽到 MVU 的項目記得位置：同階段、後面階段、之後清單有刪除、沿用紀錄都找得到', async () => {
  const stages = [
    program('a', { pick: '敵', from: '@{mvu.森林}', as: 'e', where: '@{e.名稱 == \'蛇\'}' }, { pick: '群', from: '@{mvu.同伴}', count: 2 }, { let: '同段', value: '@{pathOf(敵)}' }),
    program('b', { change: 'mvu.森林[0]', remove: true }, { if: '@{a.敵 != null}', then: [{ change: '@{pathOf(a.敵)}.血', add: -1 }] }, { let: '路徑', value: '@{pathOf(a.敵)}' }, { let: '名', value: '@{keyOf(a.群[0])}' }),
  ]
  const input = setup(stages)
  const out = await runRuling(input)
  assert.equal(out.kind, 'normal', out.error && out.error.message)
  assert.equal(out.stages.a.results.同段, 'mvu.森林[2]')
  assert.equal(input.working.森林[1].血, 1)
  assert.equal(out.stages.b.results.路徑, 'mvu.森林[1]')
  assert.ok(['阿青', '小白'].includes(out.stages.b.results.名))
  assert.deepEqual(out.stages.a.origins.敵, { item: ['mvu', '森林', 1] })
  // 重新生成沿用：位置從紀錄還原
  const loaded = load([...stages])
  loaded.declaration = { ...loaded.declaration, outline: { template: '@{pathOf(a.敵)}|@{keyOf(a.群[1])}' } }
  loaded.compiled.set('outline.template', compileTemplate(loaded.declaration.outline.template))
  const saved = JSON.parse(JSON.stringify({ stages: out.stages, events: out.events }))
  const again = renderReused({ ...input, loaded, saved, prev: null })
  assert.ok(['mvu.森林[1]|阿青', 'mvu.森林[1]|小白'].includes(again.outline.trim()), again.outline)
})

test('一樣的輪抽到一樣的；重新裁定、換輪會重抽', async () => {
  const stages = [program('s', { pick: 'x', from: '地點', count: 3 })]
  const order = async more => (await runRuling({ ...setup(stages), ...more })).stages.s.results.x.join()
  assert.equal(await order(), await order())
  const seen = new Set()
  for (let rejudge = 0; rejudge < 20; rejudge++) seen.add(await order({ rejudge }))
  assert.ok(seen.size > 2)
})

test('試跑：指定第一個抽到第幾個候選（照來源順序），超出就隨機並提醒', async () => {
  const step = { pick: 'x', from: '@{mvu.森林}', as: 'e', where: '@{e.名稱 != \'熊\'}', count: 2 }
  const stages = [program('s', step)]
  const [item] = diceSteps({ stages })
  assert.deepEqual([item.type, item.target, item.dice, item.name], ['pick', 'pick', '@{mvu.森林}', 'x'])
  assert.deepEqual(cleanDice({ a: '2' }), { a: 2 })
  const second = await one(step, { forced: { 'steps[0]': 2 } })
  assert.deepEqual(second.value.map(entry => entry.名稱), ['蛇', '狼'])
  assert.deepEqual([second.roll.forced, second.roll.picked[0].no], [true, 2])
  const over = await one(step, { forced: { 'steps[0]': 3 } })
  assert.equal(over.value.length, 2)
  assert.match(over.out.notes.join(), /指定的第 3 個不在候選裡（共 2 個）/)
})

test('暗抽：抽到什麼、候選、個數、位置都遮；看完整紀錄時不遮', async () => {
  const out = await run([program('s', { pick: '敵', from: '@{mvu.森林}', secret: true, count: 9 }, { pick: '單', from: '@{mvu.同伴}', secret: true }, { pick: '明', from: '地點' })])
  const record = buildRecord({ turn: 2, ruling: out, outline: '' })
  const masked = maskRecord(record)
  const text = JSON.stringify({ stages: masked.stages, rolls: masked.rolls.slice(0, 2), notes: masked.notes })
  for (const word of ['狼', '熊', '蛇', '阿青', '小白', '只有 3']) assert.ok(!text.includes(word), word)
  assert.deepEqual([masked.rolls[0].pool, masked.rolls[0].count, masked.rolls[0].picked, masked.masked], [null, null, null, true])
  assert.equal(masked.rolls[2].picked.length, 1)
  assert.equal(maskRecord(record, { full: true }).rolls[0].pool, 3)
})

test('候選最多列 30 個、整輪 300 個；紀錄太大先丟候選', async () => {
  const names = Array.from({ length: 40 }, (_, index) => '第' + index)
  const steps = Array.from({ length: 12 }, (_, index) => ({ pick: 'x' + index, from: '@{range(40)}', count: 40 }))
  const out = await run([program('s', ...steps)])
  assert.equal(out.kind, 'normal', out.error && out.error.message)
  assert.equal(out.rolls[0].candidates.length, 30)
  assert.equal(out.rolls[0].picked.length, 30)
  assert.equal(out.rolls[0].count, 40)
  assert.equal(out.rolls.reduce((sum, roll) => sum + roll.candidates.length, 0), 300)
  const record = buildRecord({ turn: 2, ruling: out, outline: names.join() })
  const size = JSON.stringify(record).length
  const fitted = fitRecord(record, size - 100)
  assert.equal(fitted.rolls[0].candidates, undefined)
  assert.equal(fitted.rolls[0].picked.length, 30)
  assert.equal(fitted.outline, record.outline)
  assert.equal(slimRecord(record).rolls[0].candidates, undefined)
  assert.equal(slimRecord(record).rolls[0].pool, 40)
})

test('載入檢查：from 的寫法、權重表、必填、和別的欄位搭配', () => {
  const expect = (step, pattern) => assert.match(problems({ pick: 'x', ...step }).errors, pattern, JSON.stringify(step))
  expect({ from: '沒有' }, /const 裡沒有「沒有」；變量和前面的結果要寫 @\{…\}/)
  expect({ from: ['a'] }, /放進 const/)
  expect({ from: { a: 1 } }, /放進 const/)
  expect({ from: '數字' }, /不是清單或表/)
  expect({ from: '混用' }, /每個值都要是數字/)
  expect({ from: '負' }, /不能是負數：甲/)
  expect({ from: '@{const.天氣表}' }, /"from": "天氣表"/)
  expect({ from: "@{const['天氣表']}" }, /"from": "天氣表"/)
  assert.match(problems({ pick: 'x', from: '@{const.季.春}' }).warnings, /from 寫 @\{keys/)
  assert.match(problems({ pick: 'x', from: "@{const.季[mvu.稱號[0]]}" }).warnings, /from 寫 @\{keys/)
  expect({ from: '在@{mvu.森林}' }, /單獨一個/)
  expect({ from: '地點', where: true }, /要寫 as/)
  expect({ from: '地點', weight: 1 }, /要寫 as/)
  expect({ from: '天氣表', as: 'k', weight: 1 }, /不能再寫 weight/)
  expect({ from: '地點', allowRepeat: true }, /要和 count 一起用/)
  expect({ from: '地點', count: -1 }, /0 以上的整數/)
  expect({ from: '地點', secret: 'yes' }, /true 或 false/)
  expect({ from: '地點', max: 1 }, /沒有「max」/)
  expect({}, /必須寫 from/)
  assert.match(problems({ pick: 'x', from: '空表' }).warnings, /永遠抽不到/)
  assert.match(problems({ pick: 'x', from: '地點', count: 501 }).warnings, /執行時取 500/)
  for (const good of [{ from: '天氣表', as: 'k', where: '@{k != \'雨\'}' }, { from: '@{const.怪物表}' }, { from: '@{const.地點}' }]) assert.equal(problems({ pick: 'x', ...good }).errors, '', JSON.stringify(good))
  // 用到的 const 不算沒用到
  assert.doesNotMatch(problems({ pick: 'x', from: '天氣表' }).warnings, /天氣表/)
  assert.match(problems({ pick: 'x', from: '地點' }).warnings, /天氣表/)
})

test('測試卡 lake-fishing：沒有錯誤和提醒', () => {
  const { errors, warnings } = checkCard(JSON.parse(readFileSync(new URL('../cards/lake-fishing.card.json', import.meta.url), 'utf8')))
  assert.deepEqual([errors, warnings], [[], []])
})

test('用 [*] 接欄位抽：候選的鍵名都一樣時改看內容', async () => {
  const { roll } = await one({ pick: 'x', from: '@{mvu.隊伍[*].裝備}' }, { stat: { 隊伍: { 甲: { 裝備: { 名稱: '劍' } }, 乙: { 裝備: { 名稱: '盾' } } } } })
  assert.deepEqual(roll.candidates.map(item => item.name), ['劍', '盾'])
  const mixed = await one({ pick: 'x', from: '@{mvu.隊[*].包[*]}' }, { stat: { 隊: { 甲: { 包: { 劍: { 攻: 3 }, 藥: { 量: 1 } } }, 乙: { 包: { 藥: { 量: 2 } } } } } })
  assert.deepEqual(mixed.roll.candidates.map(item => item.name), ['劍', '藥', '藥'])
})

test('抽到的那一項後來刪掉：裡面欄位的 pathOf 是空的，沿用紀錄也一樣', () => {
  const provenance = new WeakMap()
  const results = { 敵: { 包: [{ n: 1 }] } }
  restoreOrigins(results, { 敵: { item: { key: null } } }, provenance)
  const scope = createScope({ a: results }, { provenance })
  assert.deepEqual(['pathOf(a.敵)', 'pathOf(a.敵.包)', 'pathOf(a.敵.包[0])', 'pathOf(a.敵.$0)'].map(text => evaluate(parseFormula(text), scope)), [null, null, null, null])
})

test('權重的顯示：整數照寫，小數看得出差別', () => {
  assert.deepEqual([5, 123456, 0.001, 12345.678, 1 / 3, 0].map(weightText), ['5', '123456', '0.001', '12345.68', '0.3333', '0'])
})
