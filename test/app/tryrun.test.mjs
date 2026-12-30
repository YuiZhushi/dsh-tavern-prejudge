// M8b：試跑與模板預覽（設計.md §10.2、介面.md §8.4.2、§8.4.3、§9.5，架構.md §5.5）。
// 架構.md §7.6 M8b 清單「不在 DSH 測、由自動測試涵蓋」的項目（試跑閒置 10 分鐘丟掉）也在這裡。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../../lib/app/index.js'
import { createTryrun } from '../../lib/app/tryrun.js'
import { starterText } from '../../lib/core/starters.js'
import { diceSteps, placeholderText } from '../../lib/core/tryrun.js'
import { starterDeclaration } from '../../lib/core/starters.js'
import { createFakeHost } from '../fakes/host.js'

const MARKET = starterText('simple')
const STAT = { 主角: { 金幣: 120 }, 老周: { 好感: 40 } }
const CARD = { name: '老周', description: '', first_mes: '', extensions: { 'dsh.prejudge': starterDeclaration('simple') } }

function makeHost({ llm = [] } = {}) {
  return createFakeHost({
    games: { g: {
      cardId: 'c', card: structuredClone(CARD), cardRaw: { data: structuredClone(CARD) }, cardRevision: 1,
      turnState: {}, data: null, backgroundModel: { provider: 'cheap', model: 'flash' },
      playMaterial: { worldbookEntries: [{ title: '[裁定]老周·性格', keys: [], enabled: false, constant: false, content: '老周嘴硬心軟。' }] },
      timeline: {
        1: { textVersion: 'v1', input: '老闆，這把刀多少？', text: '老周說八十枚銅板。', variables: { stat_data: structuredClone(STAT) } },
      },
    } },
    llm,
  })
}

async function boot(host) {
  const app = createApp(host, { nowMs: () => 1000 })
  await app.start()
  return { app, call: (name, args) => host.state.handlers.get('dsh-tavern-prejudge/' + name)(args) }
}

async function until(fn, label) {
  for (let i = 0; i < 200; i++) {
    const value = await fn()
    if (value) return value
    await new Promise(resolve => setTimeout(resolve, 2))
  }
  throw new Error('等不到：' + label)
}

const stateOf = (call, id) => call('tryrun', { gameId: 'g', id })

test('擲骰步驟：找出路徑，迴圈裡的標 loop', () => {
  const steps = diceSteps(starterDeclaration('simple'))
  assert.deepEqual(steps.map(step => [step.key, step.loop]), [['settle:stages[2].steps[0].cases.yes[0]', false]])
  const looped = diceSteps({ stages: [{ id: 'p', type: 'program', steps: [{ repeat: 3, do: [{ roll: 'x', dice: 'd20' }] }] }] })
  assert.deepEqual(looped.map(step => [step.key, step.loop, step.dice]), [['p:stages[0].steps[0].do[0]', true, 'd20']])
})

test('手動作答：跑到每個模糊階段就暫停；作答、用預設答案；指定骰子；結果有紀錄、寫作材料、提示詞', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  const revBefore = host.state.published.filter(item => item.name === 'pj-rev').length
  const { id } = await call('tryrun/start', { gameId: 'g', scope: 'card', text: MARKET, input: '八十太貴了，六十賣不賣？', mode: 'manual', dice: { 'settle:stages[2].steps[0].cases.yes[0]': '6' } })

  const first = await until(async () => { const s = await stateOf(call, id); return s && s.state === 'paused' ? s : null }, '第一次暫停')
  assert.equal(first.pending.stage, 'route')
  assert.equal(first.pending.questions[0].qid, 'kind')
  assert.equal(first.pending.questions[0].default, 'other')
  assert.deepEqual(Object.keys(first.pending.questions[0].options), ['haggle', 'other'])
  await call('tryrun/answer', { gameId: 'g', id, answers: { kind: 'haggle' } })

  const second = await until(async () => { const s = await stateOf(call, id); return s && s.state === 'paused' && s.pending.stage === 'haggle' ? s : null }, '第二次暫停')
  assert.deepEqual(second.pending.questions.map(q => q.qid), ['offer', 'mood'])
  // 只答 mood，offer 用預設
  await call('tryrun/answer', { gameId: 'g', id, answers: { mood: 'yes' } })

  const done = await until(async () => { const s = await stateOf(call, id); return s && s.state === 'done' ? s : null }, '完成')
  const record = done.result.record
  assert.equal(record.kind, 'normal')
  assert.equal(record.stages.route.results.kind, 'haggle')
  assert.equal(record.stages.haggle.meta.offer.usedDefault, true)
  const roll = record.rolls.find(item => item.name === '手氣')
  assert.equal(roll.total, 6)
  assert.equal(roll.forced, true)
  assert.ok(record.events.some(event => /便宜/.test(event.text)))
  assert.ok(record.settle.changes.some(change => change.path === '老周.好感' && change.to === '42'))
  assert.match(done.result.normal, /老周對主角的好感：42/)
  assert.match(done.result.fallback, /老周對主角的好感：40/)
  assert.equal(done.result.calls, 0)
  assert.ok(done.result.requests.list.some(item => item.id === 'writer'))
  // 不呼叫模型、不改變量、不存紀錄、不動版本表、不推 A2 進度
  assert.equal(host.state.modelCalls.length, 0)
  assert.deepEqual(host.state.games.g.timeline[1].variables.stat_data, STAT)
  assert.equal(host.state.games.g.timeline[1].data, undefined)
  assert.equal(host.state.published.filter(item => item.name === 'pj-rev').length, revBefore)
  assert.equal(host.state.published.filter(item => item.name === 'pj-progress').length, 0)
  assert.ok(host.state.published.some(item => item.name === 'pj-tryrun' && item.data.id === id && item.data.state === 'done'))
})

test('呼叫模型：照判定流程呼叫，也跑潤飾', async () => {
  const llm = call => call.purpose === 'polish'
    ? { text: '老周心軟了。' }
    : { tool: /討價還價/.test(call.messages[0].text) && /殺價的態度/.test(call.messages[0].text) ? { offer: '六十', mood: 'no' } : { kind: 'haggle' } }
  const host = makeHost({ llm })
  const { call } = await boot(host)
  const { id } = await call('tryrun/start', { gameId: 'g', scope: 'card', text: MARKET, input: '六十賣不賣？', mode: 'model', polish: true })
  const done = await until(async () => { const s = await stateOf(call, id); return s && (s.state === 'done' || s.state === 'error') ? s : null }, '完成')
  assert.equal(done.state, 'done', JSON.stringify(done.error))
  assert.ok(done.result.calls >= 2)
  assert.ok(host.state.modelCalls.some(item => item.purpose === 'polish'))
  assert.equal(done.result.record.suggestion, '老周心軟了。')
})

test('原文有錯誤不能試跑；停止後查不到；同一局開新的試跑會丟掉舊的', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  await assert.rejects(call('tryrun/start', { gameId: 'g', scope: 'card', text: '{ "format": "dsh-prejudge" }' }), error => error.code === 'PJ_RULE_LOAD_FAILED')
  const { id } = await call('tryrun/start', { gameId: 'g', scope: 'card', text: MARKET, input: 'x' })
  await until(async () => { const s = await stateOf(call, id); return s && s.state === 'paused' }, '暫停')
  const next = await call('tryrun/start', { gameId: 'g', scope: 'card', text: MARKET, input: 'y' })
  assert.equal(await stateOf(call, id), null)
  await call('tryrun/stop', { gameId: 'g', id: next.id })
  assert.equal(await stateOf(call, next.id), null)
  await assert.rejects(call('tryrun/answer', { gameId: 'g', id: next.id, answers: {} }), error => error.code === 'PJ_STALE')
})

test('試跑閒置 10 分鐘就丟掉', async () => {
  const host = makeHost()
  const pending = []
  const timers = { setTimeout: fn => { pending.push(fn); return pending.length }, clearTimeout: () => {} }
  const app = createApp(host, { nowMs: () => 1000 })
  const tryrun = createTryrun({ host, rules: app.rules, timers })
  const { id } = await tryrun.start({ gameId: 'g', scope: 'card', text: MARKET, input: 'x' })
  assert.ok(tryrun.runs.has(id))
  for (const fn of pending.splice(0)) fn()
  assert.equal(tryrun.runs.has(id), false)
  assert.ok(host.state.published.some(item => item.name === 'pj-tryrun' && item.data.state === 'gone'))
})

test('模板預覽：變量用目前的值，階段結果沒試跑過時是佔位；試跑後換成結果', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  const note = await call('tryrun/preview', { gameId: 'g', scope: 'card', text: MARKET, target: { kind: 'material', name: '目前狀態' } })
  assert.equal(note.ok, true)
  assert.match(note.text, /主角的錢包：120 枚銅板/)
  assert.equal(note.usedTrial, false)
  // 階段結果的佔位：另加一份讀階段結果的 note（只給寫作用）
  const declaration = JSON.parse(MARKET)
  declaration.materials.出價 = { from: 'note', text: '出價：@{haggle.offer}；錢包：@{mvu.主角.金幣}' }
  declaration.frontstage.normal.push('出價')
  const withStage = JSON.stringify(declaration, null, 2)
  const placeholder = await call('tryrun/preview', { gameId: 'g', scope: 'card', text: withStage, target: { kind: 'material', name: '出價' } })
  assert.match(placeholder.text, new RegExp(placeholderText('haggle.offer').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  const fallback = await call('tryrun/preview', { gameId: 'g', scope: 'card', text: MARKET, target: { kind: 'frontstage', name: 'fallback' } })
  assert.match(fallback.text, /老周對主角的好感：40/)

  const { id } = await call('tryrun/start', { gameId: 'g', scope: 'card', text: withStage, input: '六十？', dice: {} })
  await until(async () => { const s = await stateOf(call, id); return s && s.state === 'paused' }, '暫停 1')
  await call('tryrun/answer', { gameId: 'g', id, answers: { kind: 'haggle' } })
  await until(async () => { const s = await stateOf(call, id); return s && s.state === 'paused' && s.pending.stage === 'haggle' }, '暫停 2')
  await call('tryrun/answer', { gameId: 'g', id, answers: { offer: '六十', mood: 'no' } })
  await until(async () => { const s = await stateOf(call, id); return s && s.state === 'done' }, '完成')
  const after = await call('tryrun/preview', { gameId: 'g', scope: 'card', text: withStage, target: { kind: 'material', name: '出價' }, id })
  assert.equal(after.usedTrial, true)
  assert.match(after.text, /出價：六十/)
  const broken = await call('tryrun/preview', { gameId: 'g', scope: 'card', text: withStage, target: { kind: 'material', name: '沒有這份' } })
  assert.equal(broken.ok, false)
  await assert.rejects(call('tryrun/preview', { gameId: 'g', scope: 'card', text: '{', target: { kind: 'outline' } }), error => error.code === 'PJ_RULE_LOAD_FAILED')
})

test('模板預覽：有試跑結果時變量用試跑裁定後的值；大綱用預設模板；stage 材料沒試跑時是佔位', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  const declaration = JSON.parse(MARKET)
  declaration.materials.議價結果 = { from: 'stage', stage: 'haggle' }
  declaration.frontstage.normal.push('議價結果')
  const text = JSON.stringify(declaration, null, 2)
  const before = await call('tryrun/preview', { gameId: 'g', scope: 'card', text, target: { kind: 'material', name: '議價結果' } })
  assert.equal(before.text, placeholderText('haggle'))
  assert.equal(before.variablesFrom, 'game')
  const outlineBefore = await call('tryrun/preview', { gameId: 'g', scope: 'card', text, target: { kind: 'outline', name: 'outline' } })
  assert.match(outlineBefore.text, /本輪大綱/)

  const { id } = await call('tryrun/start', { gameId: 'g', scope: 'card', text, input: '六十？', dice: { 'settle:stages[2].steps[0].cases.yes[0]': '6' } })
  await until(async () => { const s = await stateOf(call, id); return s && s.state === 'paused' }, '暫停 1')
  await call('tryrun/answer', { gameId: 'g', id, answers: { kind: 'haggle' } })
  await until(async () => { const s = await stateOf(call, id); return s && s.state === 'paused' && s.pending.stage === 'haggle' }, '暫停 2')
  await call('tryrun/answer', { gameId: 'g', id, answers: { offer: '六十', mood: 'yes' } })
  await until(async () => { const s = await stateOf(call, id); return s && s.state === 'done' }, '完成')
  const state = await stateOf(call, id)
  assert.equal(state.endWorking, undefined)
  assert.equal(state.result.working, undefined)

  const note = await call('tryrun/preview', { gameId: 'g', scope: 'card', text, target: { kind: 'material', name: '目前狀態' }, id })
  assert.equal(note.variablesFrom, 'trial')
  assert.match(note.text, /老周對主角的好感：42/)
  // fallback 是裁定沒跑成時用的：照正式流程用裁定前的變量
  const fallback = await call('tryrun/preview', { gameId: 'g', scope: 'card', text, target: { kind: 'frontstage', name: 'fallback' }, id })
  assert.equal(fallback.variablesFrom, 'game')
  assert.match(fallback.text, /老周對主角的好感：40/)
  const stage = await call('tryrun/preview', { gameId: 'g', scope: 'card', text, target: { kind: 'material', name: '議價結果' }, id })
  assert.match(stage.text, /offer：六十/)
  const outline = await call('tryrun/preview', { gameId: 'g', scope: 'card', text, target: { kind: 'outline', name: 'outline' }, id })
  assert.match(outline.text, /老周嘆口氣/)
  // 試跑後才在編輯器裡加的階段：還是佔位，不是空的
  const added = { ...declaration, stages: [...declaration.stages, { id: '新', type: 'program', steps: [{ let: 'x', value: 1 }] }], materials: { ...declaration.materials, 新: { from: 'stage', stage: '新' } } }
  const later = await call('tryrun/preview', { gameId: 'g', scope: 'card', text: JSON.stringify(added), target: { kind: 'material', name: '新' }, id })
  assert.equal(later.text, placeholderText('新'))
  // 本局的變量沒被動到
  const game = await call('tryrun/preview', { gameId: 'g', scope: 'card', text, target: { kind: 'material', name: '目前狀態' } })
  assert.match(game.text, /老周對主角的好感：40/)
})

test('試跑的提示詞結構：歷史段落名稱用樓層數（輪號跳過時）', async () => {
  const host = makeHost()
  const timeline = host.state.games.g.timeline
  timeline[8] = { ...structuredClone(timeline[1]), textVersion: 'v8', input: '太貴了。', text: '老周搖頭。' }
  host.state.games.g.turnState = { turn: 8, textVersion: 'v8' }
  const { call } = await boot(host)
  const { id } = await call('tryrun/start', { gameId: 'g', scope: 'card', text: MARKET, input: '六十？', mode: 'manual' })
  for (let i = 0; i < 2; i++) {
    const seen = await until(async () => { const s = await stateOf(call, id); return s && s.state !== 'running' ? s : null }, '暫停')
    if (seen.state === 'done') break
    await call('tryrun/answer', { gameId: 'g', id, answers: {} })
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  const done = await until(async () => { const s = await stateOf(call, id); return s && s.state === 'done' ? s : null }, '完成')
  const labels = JSON.stringify(done.result.requests.list[0].tree.map(node => [node.label, (node.children || []).map(child => child.label)]))
  assert.match(labels, /歷史 正文（第 2 輪）/)
  assert.doesNotMatch(labels, /第 8 輪/)
})
