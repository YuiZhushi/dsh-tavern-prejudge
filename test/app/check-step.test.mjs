// 優勢骰、劣勢骰與檢定 check（聲明規格 §5.2）：骰式、分檔、大成功、載入檢查、整輪裁定、試跑、遮蔽。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDice, rollDice } from '../../lib/core/dice.js'
import { bandProblems, gradeCheck, naturalOfTemplate, parseCrit, toneOf } from '../../lib/core/check.js'
import { diceSteps, placeholderStage } from '../../lib/core/tryrun.js'
import { maskRecord } from '../../lib/core/view.js'
import { fitRecord } from '../../lib/core/record.js'
import { runRuling } from '../../lib/app/ruling.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { createFakeHost } from '../fakes/host.js'

const STAT = { 主角: { 攻擊: 5 }, 哥布林: { 閃避: 12 } }
const program = (id, ...steps) => ({ id, type: 'program', steps })
const cardOf = (stages, more = {}) => ({ name: '測試', first_mes: '<initvar>' + JSON.stringify(STAT) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages, frontstage: { normal: [], fallback: [] }, ...more } } })
const load = (stages, more) => { const card = cardOf(stages, more); return loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card) }) }
const errorsOf = (stages, more) => load(stages, more).errors.map(item => item.path + '：' + item.message).join('\n')

async function run(stages, { more, forced } = {}) {
  const card = cardOf(stages, more)
  const loaded = loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card) })
  assert.deepEqual(loaded.errors, [])
  const model = { provider: 'p', model: 'm' }
  const host = createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn: 2 }, foregroundModel: model, backgroundModel: model, preset: null, playMaterial: { worldbookEntries: [] }, data: null } } })
  return runRuling({
    host, gameId: 'g', turn: 2, rawInput: '砍', inputText: '砍', loaded, settings: mergeSettings({}).value,
    working: structuredClone(STAT), start: structuredClone(STAT), rules: buildMvuRules(readInitvar(card)),
    sources: { input: '砍', history: [], worldbook: [], card, recalled: '', sections: [], sectionAllowed: () => true },
    ...(forced ? { forcedRoll: key => forced[key.split('.').pop()] ?? null } : {}),
  })
}
/** 依序給點數的假亂數：rolls('d20', [17, 5])。 */
const rolls = (faces, list) => () => (list.shift() - 0.5) / faces

test('kh、kl：取最高、最低，沒採用的標出來；點數相同留先擲的；顆數不寫是 1', () => {
  assert.deepEqual(rollDice('2d20kh1 + 5', rolls(20, [5, 17])), { total: 22, faces: [5, 17], natural: 17, dropped: [0] })
  assert.deepEqual(rollDice('2d20KL', rolls(20, [5, 17])), { total: 5, faces: [5, 17], natural: 5, dropped: [1] })
  assert.deepEqual(rollDice('4d6kh3', rolls(6, [3, 1, 6, 1])), { total: 10, faces: [3, 1, 6, 1], natural: null, dropped: [3] })
  assert.deepEqual(rollDice('2d6kh2', rolls(6, [3, 1])), { total: 4, faces: [3, 1], natural: null })
  // 比骰面點數，和負號無關
  assert.deepEqual(rollDice('25 - 2d20kh1', rolls(20, [5, 17])), { total: 8, faces: [-5, -17], natural: 17, dropped: [0] })
  for (const bad of ['2d20kh0', '2d20kh3', 'kh1', '2d20kx1', '2d20kh1kl1']) assert.throws(() => parseDice(bad), /骰式寫法錯誤/, bad)
})

test('天然骰點：看第一組骰子；加骰不影響；純數字和多顆沒有', () => {
  assert.equal(rollDice('1d20 + 1d4', () => 0.99).natural, 20)
  assert.equal(rollDice('3 + 1d20', () => 0).natural, 1)
  assert.equal(rollDice('2d6 + 1d20', () => 0).natural, null)
  assert.equal(rollDice('7', () => 0).natural, null)
  assert.deepEqual(rollDice('2d20kh1 + 1d4', () => 0, 20), { total: 21, faces: [20, 1], natural: 20 })
  assert.deepEqual(naturalOfTemplate('1d20 + @{mvu.主角.攻擊}'), { natural: 'yes', faces: 20 })
  assert.equal(naturalOfTemplate('2d6 + @{x}').natural, 'no')
  for (const dice of ['@{x}', '3 + @{x}', '1d2@{x}', '@{x} + 1d20', '1d20 @if(a)kh1@end']) assert.equal(naturalOfTemplate(dice).natural, 'unknown', dice)
  assert.equal(naturalOfTemplate(5).natural, 'no')
})

test('分檔：邊界、小數、自訂、沒寫的檔不出現', () => {
  assert.deepEqual([10, 9.5, 5, 4.9, 0, -0.5, -9, -9.5, -10].map(margin => toneOf(margin)), ['great', 'good', 'good', 'mixed', 'mixed', 'bad', 'bad', 'terrible', 'terrible'])
  assert.deepEqual([3, 0, -1].map(margin => toneOf(margin, { good: 0 })), ['good', 'good', 'terrible'])
  assert.match(bandProblems({ great: 5, good: 5 }).errors[0], /由大到小/)
  assert.match(bandProblems({ terrible: -9 }).errors[0], /不用寫/)
  assert.match(bandProblems({ good: '5' }).errors[0], /要寫數字/)
  assert.equal(bandProblems({}).errors.length, 1)
  for (const odd of [{ good: -2 }, { good: 5, bad: -5 }, { bad: -5 }]) assert.equal(bandProblems(odd).warnings.length, 1, JSON.stringify(odd))
  assert.deepEqual(bandProblems({ bad: -5, good: 0 }), { errors: [], warnings: [] })
})

test('大成功、大失敗：命中時改檔位和 ok，差值不變；under 反過來算', () => {
  const crit = { great: 20, terrible: '1' }
  assert.deepEqual(gradeCheck({ total: 22, dc: 30, natural: 20, crit }), { total: 22, dc: 30, margin: -8, tone: 'great', ok: true, natural: 20, crit: 'great' })
  const fumble = gradeCheck({ total: 30, dc: 10, natural: 1, crit })
  assert.deepEqual([fumble.tone, fumble.ok, fumble.margin], ['terrible', false, 20])
  assert.equal(gradeCheck({ total: 20, dc: 10, natural: null, crit }).crit, null)
  const under = gradeCheck({ total: 30, dc: 45, natural: 30, under: true, crit: { great: '1-5', terrible: '96+' } })
  assert.deepEqual([under.margin, under.tone, under.ok, under.crit], [15, 'great', true, null])
  assert.equal(gradeCheck({ total: 3, dc: 1, natural: 3, crit: { terrible: '-3' } }).crit, 'terrible')
  for (const bad of [{ good: 20 }, { great: 0 }, { great: '20 以上' }, { great: '5-1' }, { great: 1.5 }, { great: '1.5+' }, {}, 20]) assert.ok(parseCrit(bad).errors.length, JSON.stringify(bad))
  assert.match(parseCrit({ great: '1-10', terrible: '5-20' }).errors[0], /重疊/)
})

test('載入檢查：讀不存在的欄位、整個拿去用、名字重複都擋下', () => {
  const hit = { check: 'hit', dice: '1d20', dc: 10 }
  assert.equal(errorsOf([program('a', hit, { event: '砍', tone: '@{hit.tone}' }, { if: '@{hit.ok and hit.margin > 3}', then: [] }, { let: '存', value: '@{hit}' }), program('b', { let: 'x', value: '@{a.hit.total + 1}' }, { let: 'y', value: '@{prev.a.hit.ok}' })]), '')
  const bad = (step, pattern) => assert.match(errorsOf([program('a', hit, step)]), pattern, JSON.stringify(step))
  bad({ let: 'x', value: '@{hit.okk}' }, /沒有「okk」/)
  bad({ if: '@{hit}', then: [] }, /不能整個/)
  bad({ let: 'x', value: '@{hit >= 12}' }, /不能整個/)
  bad({ let: 'x', value: '擲出 @{hit}' }, /不能整個/)
  bad({ event: '@{hit}' }, /不能整個/)
  bad({ let: 'x', value: { a: '擲出 @{hit}' } }, /不能整個/)
  bad({ let: 'hit', value: 1 }, /和同一階段的 let 步驟重複/)
  assert.equal(errorsOf([program('a', hit, { let: 'x', value: { a: '@{hit}' } })]), '')
  assert.match(errorsOf([program('a', hit), program('b', { let: 'x', value: '@{a.hit > 1}' })]), /「a\.hit」是檢定結果/)
  assert.match(errorsOf([program('a', hit), program('b', { let: 'x', value: '@{prev.a.hit.okk}' })]), /沒有「okk」/)
  assert.match(errorsOf([program('a', hit)], { outline: { template: '@{sys.input}@{a.hit}' } }), /不能整個/)
  // 兩個分支各做一次同名檢定可以；迴圈的 as 蓋過同名檢定時不當成檢定
  assert.equal(errorsOf([program('a', { if: '@{true}', then: [hit], else: [{ ...hit, dc: 15 }] }, { let: 'x', value: '@{hit.total}' })]), '')
  assert.equal(errorsOf([program('a', hit, { for: '@{[1, 2]}', as: 'hit', do: [{ let: 'x', value: '@{hit + 1}' }] })]), '')
})

test('載入檢查：dc、bands、crit、under 寫錯', () => {
  const bad = (more, pattern, extra) => assert.match(errorsOf([program('a', { check: 'hit', dice: '1d20', dc: 10, ...more })], extra), pattern, JSON.stringify(more))
  bad({ dc: '難度 @{1}' }, /要.*數字/)
  bad({ under: 'yes' }, /under 要寫 true 或 false/)
  bad({ bands: '沒有這張' }, /const 裡沒有/)
  bad({ bands: '亂' }, /要寫數字/, { const: { 亂: { good: '高' } } })
  bad({ crit: { great: 'x' } }, /骰面點數/)
  assert.match(errorsOf([program('a', { check: 'hit', dice: '1d20' })]), /必須寫 dc/)
  assert.deepEqual(load([program('a', { check: 'hit', dice: '1d20', dc: 1, bands: '共用' }, { event: '砍', tone: '@{hit.tone}' })], { const: { 共用: { good: 0 } } }).warnings.filter(item => /沒有任何地方用到/.test(item.message)), [])
  const loaded = load([program('a', { check: 'hit', dice: '2d6 + 1', dc: 7, crit: { great: 12 }, bands: { good: 3 } })])
  assert.deepEqual(loaded.errors, [])
  assert.ok(loaded.warnings.some(item => /crit 不會有作用/.test(item.message)))
  assert.ok(loaded.warnings.some(item => /對不上/.test(item.message)))
})

test('整輪裁定：檔位進大綱，後面階段讀得到；共用分檔', async () => {
  const result = await run([
    program('打', { check: 'hit', dice: '1d20 + @{mvu.主角.攻擊}', dc: '@{mvu.哥布林.閃避}', bands: '寬鬆' }, { event: '揮劍', tone: '@{hit.tone}' }),
    program('後', { let: '傷害', value: '@{max(打.hit.margin, 0)}' }),
  ], { more: { const: { 寬鬆: { great: 3, mixed: 0 } } }, forced: { 'steps[0]': 10 } })
  assert.equal(result.kind, 'normal', result.error && result.error.message)
  assert.deepEqual(result.stages.打.results.hit, { total: 15, dc: 12, margin: 3, tone: 'great', ok: true, natural: 10, crit: null })
  assert.equal(result.stages.後.results.傷害, 3)
  assert.match(result.outline, /揮劍（必須，大成功）/)
  assert.deepEqual(result.rolls[0], { name: 'hit', step: 'stages[0].steps[0]', stage: '打', label: null, dice: '1d20 + 5', faces: [10], total: 15, secret: false, check: { dc: 12, margin: 3, tone: 'great', ok: true, natural: 10, crit: null }, forced: true })
})

test('試跑指定：有天然骰點填骰面、加值照算；沒有就填總和；超出面數改成隨機並提醒', async () => {
  const crit = { great: 20 }
  const natural = await run([program('打', { check: 'hit', dice: '2d20kh1 + 5', dc: 40, crit })], { forced: { 'steps[0]': 20 } })
  assert.deepEqual([natural.rolls[0].total, natural.rolls[0].faces, natural.rolls[0].check.tone], [25, [20], 'great'])
  const sum = await run([program('打', { check: 'hit', dice: '2d6 + 5', dc: 10, crit })], { forced: { 'steps[0]': 12 } })
  assert.deepEqual([sum.rolls[0].total, sum.rolls[0].check.natural], [12, null])
  assert.ok(sum.notes.some(note => /crit 不判定/.test(note)))
  const over = await run([program('打', { check: 'hit', dice: '1d20', dc: 10 })], { forced: { 'steps[0]': 25 } })
  assert.equal(over.rolls[0].forced, undefined)
  assert.ok(over.rolls[0].total <= 20 && over.notes.some(note => /改成隨機擲/.test(note)))
})

test('試跑的骰子清單標明要填哪一種', () => {
  const list = diceSteps({ stages: [program('打', { check: 'a', dice: '1d20 + @{x}', dc: 1 }, { check: 'b', dice: '2d6', dc: 1 }, { check: 'c', dice: '@{x}', dc: 1 }, { roll: 'd', dice: '1d6' })] })
  assert.deepEqual(list.map(({ name, type, target, faces }) => [name, type, target, faces]), [['a', 'check', 'natural', 20], ['b', 'check', 'total', null], ['c', 'check', 'auto', null], ['d', 'roll', 'total', null]])
})

test('暗骰檢定：關閉完整紀錄時數字和檔位都遮住', async () => {
  const result = await run([program('打', { check: 'hit', dice: '2d20kh1 + 5', dc: 12, secret: true })])
  const record = { kind: 'normal', rolls: result.rolls, stages: result.stages, changes: [], events: [] }
  const masked = maskRecord(record)
  assert.equal(masked.stages.打.results.hit, '●●')
  assert.deepEqual([masked.rolls[0].total, masked.rolls[0].faces, masked.rolls[0].check, masked.rolls[0].dropped], ['●●', null, null, undefined])
  assert.equal(maskRecord(record, { full: true }).rolls[0].check.dc, 12)
})

const HIT = { check: 'hit', dice: '1d20', dc: 10 }

test('整個檢定只能存起來：add、switch、for、collect.from 都擋下', () => {
  for (const step of [
    { change: 'mvu.主角.攻擊', add: '@{hit}' }, { switch: '@{hit}', cases: { great: [] } },
    { for: '@{hit}', as: 'x', do: [] }, { collect: 'c', from: '@{hit}' },
  ]) assert.match(errorsOf([program('a', HIT, step)]), /不能整個拿來算/, JSON.stringify(step))
  for (const step of [{ let: 'x', value: '@{hit}' }, { flag: 'x', value: { 內容: '@{hit}' } }, { change: 'mvu.主角.攻擊', set: '@{hit}' }]) assert.equal(errorsOf([program('a', HIT, step)]), '', JSON.stringify(step))
})

test("hit['欄位'] 的寫法一樣核對", () => {
  assert.match(errorsOf([program('a', HIT, { let: 'x', value: "@{hit['okk']}" })]), /沒有「okk」這個欄位/)
  assert.equal(errorsOf([program('a', HIT, { let: 'x', value: "@{hit['ok']}" })]), '')
  assert.match(errorsOf([program('a', HIT), program('b', { let: 'x', value: "@{a['hit'].okk}" })]), /沒有「okk」這個欄位/)
})

test('同名的 @each 只在自己的範圍內蓋過檢定', () => {
  assert.equal(errorsOf([program('a', HIT, { event: '@each([1] as hit)@{hit}@end' })]), '')
  assert.match(errorsOf([program('a', HIT, { event: '@{hit.okk}@each([1] as hit)@{hit}@end' })]), /沒有「okk」這個欄位/)
  assert.match(errorsOf([program('a', HIT, { let: 'x', value: { 甲: '@{hit > 1}', 乙: '@each([1] as hit)@{hit}@end' } })]), /不能整個拿來算/)
})

test('材料：錯誤有位置；note 可以用 @each', () => {
  assert.match(errorsOf([program('a', HIT)], { materials: { n: { from: 'note', text: '@{a.hit}' } } }), /^materials\.n\.text：/m)
  assert.equal(errorsOf([program('a', HIT)], { materials: { n: { from: 'note', text: '@each([1,2] as w)@{w}@end' } }, polish: { context: ['n'] } }), '')
})

test('紀錄太大、擲骰明細被拿掉，暗骰檢定仍然遮住', () => {
  const hit = { total: 15, dc: 12, margin: 3, tone: 'mixed', ok: true, natural: 15, crit: null }
  const record = { stages: { 打: { type: 'program', results: { hit, 長文: '字'.repeat(21000) } } }, events: [], questions: [], changes: [], order: [],
    rolls: [1, 2].map(() => ({ stage: '打', name: 'hit', dice: '1d20', faces: [15], total: 15, secret: true, check: { dc: 12 } })) }
  const fitted = fitRecord(fitRecord(record))
  assert.equal(fitted.truncated, true)
  assert.deepEqual(fitted.secretNames, [{ stage: '打', name: 'hit' }])
  const masked = maskRecord(fitted)
  assert.equal(masked.stages.打.results.hit, '●●')
  assert.equal(masked.masked, true)
  assert.deepEqual(maskRecord(fitted, { full: true }).stages.打.results.hit, hit)
})

test('還沒試跑的佔位：檢定往下讀一層也有佔位', () => {
  const stage = placeholderStage('打', ['hit'])
  assert.equal(stage.r, '‹打.r：試跑後才有›')
  assert.equal(stage.hit.tone, '‹打.hit.tone：試跑後才有›')
  assert.equal(Object.getOwnPropertyDescriptor(stage, 'hit').value.margin, '‹打.hit.margin：試跑後才有›')
})
