// 1.x 相容（聲明規格 §7「1.x 相容」）：1.4.0 起能玩的寫法，在 2.0 之前都要能載入、照樣跑。
// 1.4.0 以前算測試版，不再為它加新的相容讀法；這裡已經有的案例保留到 2.0。
// 這裡的案例都用發布過的 1.0.1、1.0.2、1.2.0、1.3.0、1.4.0 實際跑過。只能加，不能因為新功能改成期待報錯。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { runRuling } from '../../lib/app/ruling.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { applyRounds, variableChanges } from '../../lib/core/settle.js'
import { maskRecord } from '../../lib/core/view.js'
import { validateAnswer } from '../../lib/core/judge.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { createFakeHost } from '../fakes/host.js'

const STAT = { 地點: '市集', 老周: { 好感: 62 }, 敵人: { 哥布林: { 體力: 20 }, 狼: { 體力: 9 } }, 隊: [{ 名稱: '阿青', 血: 3 }] }
const program = (id, ...steps) => ({ id, type: 'program', steps })
const cardOf = (stages, more = {}) => ({ name: '舊卡', first_mes: '<initvar>' + JSON.stringify(STAT) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages, frontstage: { normal: [], fallback: [] }, ...more } } })
const load = card => loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card) })

async function run(stages, more, { worldbook = [], texts, llm = [] } = {}) {
  const card = cardOf(stages, more)
  const loaded = load(card)
  assert.deepEqual(loaded.errors, [], JSON.stringify(loaded.errors))
  const model = { provider: 'p', model: 'm' }
  const host = createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn: 2 }, foregroundModel: model, backgroundModel: model, preset: null, playMaterial: { worldbookEntries: [] }, data: null } }, llm })
  const working = structuredClone(STAT)
  const settings = mergeSettings({}).value
  if (texts) settings.texts = { ...settings.texts, judge: { ...settings.texts.judge, ...texts } }
  const result = await runRuling({
    host, gameId: 'g', turn: 2, rawInput: '砍', inputText: '砍', loaded, settings, working, start: structuredClone(STAT), rules: buildMvuRules(readInitvar(card)),
    sources: { input: '砍', history: [], worldbook, card, recalled: '', sections: [], sectionAllowed: () => true },
  })
  return { ...result, working, host, warnings: loaded.warnings.map(item => item.message).join('\n') }
}
const good = program('a', { change: 'mvu.老周.好感', add: 3 })

test('材料路徑的方括號寫錯：沒用到那份材料的輪照常裁定，只警告', async () => {
  for (const path of ['mvu.隊[阿青].血', 'mvu.隊[false ? 阿青 : 0].血', "mvu.隊[阿青].@{'血'}", 'mvu.隊[@{0}][沒有(1)]']) {
    const materials = { m: { from: 'mvu', paths: [path] } }
    const boss = { id: 'boss', type: 'fuzzy', when: "@{mvu.地點 == '塔'}", judgments: [{ id: 'k', ask: '?', type: 'fill', default: '', context: ['m'] }] }
    for (const [stages, more] of [[[boss, good], { materials }], [[good], { materials, frontstage: { normal: [], fallback: ['m'] } }], [[good], { materials, polish: { enabled: false, context: ['m'] } }]]) {
      const result = await run(stages, more)
      assert.equal(result.kind, 'normal', path)
      assert.equal(result.working.老周.好感, 65)
      assert.match(result.warnings, /方括號/, path)
    }
  }
})

test('動態 change 目標的固定部分寫錯：沒執行到就照常裁定', async () => {
  for (const change of ["mvu.敵人.OP-1.@{'體力'}", "mvu.舊 鑰匙.@{'體力'}", "mv.敵人.@{'體力'}", "mvu.隊[沒有(1)].@{'血'}"]) {
    const result = await run([program('b', { if: "@{mvu.地點 == '塔'}", then: [{ change, add: -1 }] }), good])
    assert.equal(result.kind, 'normal', change)
    assert.equal(result.working.老周.好感, 65)
    assert.match(result.warnings, /改到這裡的那一輪/, change)
  }
})

test('只有一項的清單可以當鍵名；材料裡代入多項清單時只略過那一條', async () => {
  const one = await run([program('a', { let: 'who', value: ['哥布林'] }, { change: 'mvu.敵人.@{who}.體力', add: -1 }, { change: "mvu.隊[@{[0]}].血", add: 1 })])
  assert.deepEqual([one.kind, one.working.敵人.哥布林.體力, one.working.隊[0].血], ['normal', 19, 4])
  // 清單是空的當成空文字；$ 後面可以是文字的數字
  const odd = await run([program('a', { change: 'mvu.敵人.哥@{[]}布林.體力', add: -1 })], { materials: { m: { from: 'mvu', paths: ["mvu.敵人.$@{'1'}"] } }, frontstage: { normal: ['m'], fallback: [] } })
  assert.deepEqual([odd.kind, odd.working.敵人.哥布林.體力], ['normal', 19])
  assert.match(odd.reference, /狼/)
  const many = await run([program('a', { let: 'who', value: ['哥布林', '狼'] })], { materials: { m: { from: 'mvu', paths: ["mvu.敵人['@{a.who}'].體力", 'mvu.地點'] } }, frontstage: { normal: ['m'], fallback: [] } })
  assert.equal(many.kind, 'normal')
  assert.match(many.reference, /市集/)
  assert.match(many.notes.join(), /略過這一條/)
})

test('題目區標題寫錯：用內建的，照樣判定', async () => {
  const stages = [{ id: 'q', type: 'fuzzy', judgments: [{ id: 'a', ask: '?', type: 'single', options: { x: '甲' }, default: 'x' }] }]
  for (const questionsHeader of ['共 @{sys.count 題', '@全部題目', '共 @{算(1)} 題', '共 @{const.k} 題', '@[材料:x]']) {
    const result = await run(stages, { texts: { judge: { questionsHeader } } }, { texts: { questionsHeader } })
    assert.equal(result.kind, 'normal')
    assert.match(result.notes.join(), /題目區標題寫錯了/)
    assert.match(result.warnings, /內建的標題/)
  }
})

test('潤飾的材料或指引寫錯：只跳過潤飾', async () => {
  const note = { materials: { m: { from: 'note', text: '@{mvu.老周.沒有 + 1}' } } }
  for (const more of [{ polish: { enabled: true, guide: '@{mvu.老周.沒有 + 1}' } }, { ...note, polish: { enabled: true, context: ['m'] } }]) {
    const card = cardOf([program('a', { event: '下雨' })], more)
    const settings = mergeSettings({}).value
    settings.polish = { ...settings.polish, enabled: true }
    const model = { provider: 'p', model: 'm' }
    const host = createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn: 2 }, foregroundModel: model, backgroundModel: model, preset: null, playMaterial: { worldbookEntries: [] }, data: null } } })
    const result = await runRuling({ host, gameId: 'g', turn: 2, rawInput: '砍', inputText: '砍', loaded: load(card), settings, working: structuredClone(STAT), start: structuredClone(STAT), rules: buildMvuRules(readInitvar(card)), sources: { input: '砍', history: [], worldbook: [], card, recalled: '', sections: [], sectionAllowed: () => true } })
    assert.equal(result.kind, 'normal')
    assert.match(result.notes.join(), /潤飾的材料或指引出錯/)
    assert.match(result.outline, /下雨/)
  }
})

test('標題相同的兩條 [裁定] 條目各自顯示自己的內容', async () => {
  const worldbook = ['鐵匠', '酒館'].map(word => ({ title: '[裁定]人物', keys: [], enabled: false, content: word + '內容' }))
  const result = await run([good], { materials: { w: { from: 'worldbook', titles: ['[裁定]人物'] }, n: { from: 'note', text: '@[材料:w]' } }, frontstage: { normal: ['n'], fallback: [] } }, { worldbook })
  assert.match(result.reference, /鐵匠內容[\s\S]*酒館內容/)
})

test('單選都不選：文字 "null" 也算；真的有叫 null 的選項時算選項', () => {
  const question = options => ({ qid: 'q.a', type: 'single', options, judgment: { allowNone: true } })
  assert.deepEqual(validateAnswer(question({ x: '甲' }), { answer: 'null' }).value, null)
  assert.equal(validateAnswer(question({ null: '空' }), { answer: 'null' }).value, 'null')
  assert.equal(validateAnswer({ ...question({ x: '甲' }), judgment: {} }, { answer: 'null' }).ok, false)
})

test('1.2.0 以前的日誌（push 沒記位置）順延後，下一輪仍改到同一項', () => {
  const root = { 隊: [{ 名: 'a' }, { 名: '書' }] }
  const rounds = [
    { turn: 2, ops: [{ op: 'push', path: 'mvu.隊', segments: ['隊'], value: { 名: 'e', 血: 15 } }] },
    { turn: 3, landed: [[2, 0, ['隊', 1]]], ops: [{ op: 'set', path: 'mvu.隊[1].血', segments: ['隊', 1, '血'], value: 25 }] },
  ]
  applyRounds(root, rounds)
  assert.deepEqual(root.隊, [{ 名: 'a' }, { 名: '書' }, { 名: 'e', 血: 25 }])
})

test('變量變化：鍵名含「.」的「已改回」有數值', () => {
  const [item] = variableChanges({ ops: [], end: { 'Lv.1': { 好: 2 } }, scribe: { 'Lv.1': { 好: 9 } }, reverted: [['Lv.1', '好']] })
  assert.deepEqual([item.path, String(item.to), String(item.scribe)], ["['Lv.1'].好", '2', '9'])
  // 隱藏的數值照樣遮住
  const hidden = maskRecord({ settle: { changes: [item] } }, { hidden: [['Lv.1', '好']] })
  assert.doesNotMatch(JSON.stringify(hidden), /"[29]"/)
})

test('用了共用公式的卡：編輯器原文、套用、預覽、本局副本、改版提醒都認得 formulas', async () => {
  const library = JSON.parse(readFileSync(new URL('../cards/tea-shed.card.json', import.meta.url), 'utf8')).data
  const stat = readInitvar(library).value
  const host = createFakeHost({ games: { g: { cardId: 'c', card: structuredClone(library), cardRaw: { data: structuredClone(library) }, cardRevision: 5, turnState: {}, data: null, playMaterial: { worldbookEntries: [] }, timeline: { 1: { textVersion: 'v1', variables: { stat_data: stat.stat_data || stat } } } } } })
  const app = createApp(host, { nowMs: () => 1000 })
  await app.start()
  const call = (name, args) => host.state.handlers.get('dsh-tavern-prejudge/' + name)({ gameId: 'g', ...args })
  const { text, check } = await call('rule', { scope: 'card' })
  assert.deepEqual([Object.keys(JSON.parse(text).formulas).length, check.ok], [3, true])
  assert.equal((await call('rule/apply', { scope: 'card', text, revision: 5 })).revision, 6)
  assert.equal((await call('tryrun/preview', { scope: 'card', text, target: { kind: 'outline' } })).ok, true)
  assert.ok((await call('tryrun/start', { scope: 'card', text, input: '買茶' })).id)
  await call('rules/copy', {})
  const status = async () => { const { mode, source, copy } = await call('status', {}); return [mode, source, copy.stale] }
  assert.deepEqual(await status(), ['active', 'copy', false])
  host.state.games.g.cardRaw.data.extensions['dsh.prejudge'].formulas['熟客()'] = '@{true}'
  assert.deepEqual(await status(), ['active', 'copy', true])
})
