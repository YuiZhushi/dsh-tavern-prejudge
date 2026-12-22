// M5：畫面的查詢（架構.md §5.3）與變量變化清單、遮蔽、事後偵測。
// 架構.md §7.6 M5 清單「不在 DSH 測、由自動測試涵蓋」的項目都在這裡或 test/core/view.test.mjs。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { readInitvar } from '../../lib/core/declaration.js'
import { createFakeHost } from '../fakes/host.js'

const card = name => JSON.parse(readFileSync(new URL('../cards/' + name + '.card.json', import.meta.url), 'utf8')).data
const forest = card('forest-herbs')
const plain = card('forest-herbs-plain')
const INIT = readInitvar(forest).value
const STAT = INIT.stat_data || INIT
const MODEL = { provider: 'p', model: 'm' }
const GREETING = { role: 'assistant', text: '清晨的霧還沒散。', turn: 1, greeting: true }

const ANSWERS = { action: 'talk', tools: [], newPlaces: [], mood: '小心點', worth: 'yes', talkReact: 'warm' }

function answerer(answers, writer = turn => '第 ' + turn + ' 輪正文。') {
  let writes = 0
  return call => {
    if (call.purpose === 'writer') { writes += 1; return { text: typeof writer === 'function' ? writer(writes) : writer } }
    if (call.purpose === 'polish') return { text: '' }
    const qids = Object.keys(call.tools[0].parameters.properties)
    const out = {}
    for (const qid of qids) {
      const base = qid.replace(/#\d+$/, '')
      const value = typeof answers[base] === 'function' ? answers[base](call) : answers[base]
      if (value !== undefined) out[qid] = { answer: value }
    }
    return { tool: out }
  }
}

function makeHost(cardData, llm, extra = {}) {
  return createFakeHost({ games: { g: { cardId: 'c', card: cardData, turnState: { turn: 1 }, foregroundModel: MODEL, preset: null, playMaterial: { worldbookEntries: [] }, data: null, timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(STAT) } } }, ...extra } }, llm })
}

async function boot(host) {
  const app = createApp(host)
  await app.start()
  return { app, generate: args => host.state.generators.get('writer').generate(args) }
}

/** materials：history 是本輪之前的劇情（不含本輪輸入），variables 是本輪開始前的 stat_data。 */
/** 宿主公開的 materials 沒有存檔輪號（body-generation-materials.js），插件從歷史、observeTurns、日誌推算。 */
function materials(input, { reason = 'normal', history = [GREETING], stat = STAT } = {}) {
  return {
    schemaVersion: 1, gameId: 'g', operationId: 'op', reason,
    input: { raw: input, text: input },
    history: reason === 'normal' ? [...history, { role: 'user', text: input }, { role: 'assistant', text: '', turn: 99 }] : history,
    context: [], state: { messageVariables: { stat_data: structuredClone(stat) } }, identities: {},
  }
}

/** 模擬宿主落盤 + 書記：在 timeline 加這一輪，書記改了 書記動 的路徑。 */
function commit(host, turn, text, { scribe = stat => { stat.時間 = '中午' }, base = STAT, version = 'v' + turn } = {}) {
  const stat = structuredClone(base)
  scribe(stat)
  host.state.games.g.timeline[turn] = { textVersion: version, variables: { stat_data: stat }, data: null }
  return { gameId: 'g', turn, textVersion: version, text, rawText: text, variables: { stat_data: structuredClone(stat) }, phase: 'after' }
}

const after = (host, args) => host.state.settlementTasks.at(-1).run(args)
const ask = (host, name, args = {}) => host.state.handlers.get('dsh-tavern-prejudge/' + name)({ gameId: 'g', ...args })

/** 玩一輪：生成、落盤、結算。 */
async function play(host, generate, input, turn, options) {
  const history = Object.keys(host.state.games.g.timeline).map(Number).sort((a, b) => a - b).map(item => item === 1 ? GREETING : { role: 'assistant', text: '第 ' + item + ' 輪正文。', turn: item })
  const { text } = await generate({ materials: materials(input, { history }) })
  await after(host, commit(host, turn, text, options))
  return text
}

test('status：生成前就知道規則狀態；沒有聲明、聲明有錯是直通', async () => {
  let host = makeHost(forest, answerer(ANSWERS))
  await boot(host)
  let status = await ask(host, 'status')
  assert.equal(status.mode, 'active')
  assert.equal(status.source, 'card')
  assert.equal(status.isDefault, false, '假 host 預設是宿主原生')
  assert.equal(status.last, null)
  assert.equal(status.generating, null)
  assert.equal(status.display.turnSummary, true)

  host = makeHost(plain, answerer(ANSWERS))
  await boot(host)
  status = await ask(host, 'status')
  assert.deepEqual([status.mode, status.reason], ['passthrough', 'none'])

  const broken = structuredClone(forest)
  broken.extensions['dsh.prejudge'].stages[0].type = 'oops'
  host = makeHost(broken, answerer(ANSWERS))
  await boot(host)
  status = await ask(host, 'status')
  assert.deepEqual([status.mode, status.reason], ['passthrough', 'error'])
})

test('record：結算後讀得到紀錄、變量變化有改之前的值、最新一輪附模型原始回覆；turns 列出各輪', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await play(host, generate, '和阿青聊天。', 2)
  const read = await ask(host, 'record', { turn: 2 })
  assert.equal(read.state, 'ok')
  assert.equal(read.record.kind, 'normal')
  const changes = read.record.settle.changes
  const trust = changes.find(item => item.path === '阿青.信任')
  assert.deepEqual([trust.kind, trust.from, trust.to], ['set', '40', '43'])
  assert.equal(read.summary.changes, changes.length)
  assert.ok(read.raw && read.raw.stages.route, '最新一輪有模型原始回覆')
  assert.ok(Array.isArray(read.record.order) && read.record.order.length, '階段順序')

  const status = await ask(host, 'status')
  assert.equal(status.latestTurn, 2)
  assert.equal(status.last.turn, 2)
  assert.equal(status.last.kind, 'normal')

  await play(host, generate, '我去採藥草。', 3)
  const older = await ask(host, 'record', { turn: 2 })
  assert.equal(older.raw, null, '較舊的輪沒有模型原始回覆')
  const list = await ask(host, 'turns')
  assert.deepEqual(list.items.map(item => item.turn), [3, 2, 1])
  assert.equal(list.items[2].summary, null, '開場白沒有紀錄')
  assert.equal(list.latest, 3)
})

test('record：沒有紀錄時說明原因（直通、已回退）', async () => {
  const host = makeHost(plain, answerer(ANSWERS))
  const { generate } = await boot(host)
  await play(host, generate, '和阿青聊天。', 2)
  assert.deepEqual(await ask(host, 'record', { turn: 2 }).then(item => [item.state, item.reason]), ['none', 'passthrough'])
  assert.deepEqual(await ask(host, 'record', { turn: 7 }).then(item => [item.state, item.reason]), ['none', 'gone'])
  assert.deepEqual(await ask(host, 'record', { running: true }).then(item => [item.state, item.reason]), ['none', 'idle'])
})

test('last-request：寫作請求的結構樹；直通輪只有寫作', async () => {
  let host = makeHost(forest, answerer(ANSWERS))
  let ctx = await boot(host)
  assert.equal((await ask(host, 'last-request')).state, 'none', '重啟後還沒送出過')
  await play(host, ctx.generate, '和阿青聊天。', 2)
  let request = await ask(host, 'last-request')
  assert.equal(request.state, 'ok')
  assert.equal(request.list[0].id, 'writer')
  assert.ok(request.list.some(item => item.id.startsWith('judge:')))
  assert.equal(request.presetBound, false)
  assert.ok(request.list[0].tree.find(node => node.id === 'tail').children.some(node => node.id === 'tail:outline'))

  host = makeHost(plain, answerer(ANSWERS))
  ctx = await boot(host)
  await play(host, ctx.generate, '和阿青聊天。', 2)
  request = await ask(host, 'last-request')
  assert.equal(request.passthrough, true)
  assert.deepEqual(request.list.map(item => item.id), ['writer'])
})

test('事後偵測：本插件寫過這局之後，結算到不是本插件寫的正文就標「上一輪沒經過本插件」，再正常寫一輪就消失', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await play(host, generate, '和阿青聊天。', 2)
  assert.equal((await ask(host, 'status')).missed, null)
  await after(host, commit(host, 3, '別的生成器寫的正文。'))
  assert.equal((await ask(host, 'status')).missed, 3)
  assert.ok(host.state.published.some(item => item.name === 'pj-rev' && item.data.alerts >= 1))
  await play(host, generate, '我去採藥草。', 4)
  assert.equal((await ask(host, 'status')).missed, null)
})

test('結算、時間線變動時推送版本表（records）', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await play(host, generate, '和阿青聊天。', 2)
  const revs = host.state.published.filter(item => item.name === 'pj-rev').map(item => item.data)
  assert.ok(revs.at(-1).records >= 1)
  const before = revs.at(-1).records
  for (const handler of host.state.timelineHandlers) await handler({ gameId: 'g', kind: 'rollback', turn: 1 })
  assert.equal(host.state.published.filter(item => item.name === 'pj-rev').at(-1).data.records, before + 1)
})
