// 卡片在別處改過（工作台、玩家、別的插件）：看過的每一局，畫面都要更新（架構 §5.2、§5.6）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../../lib/app/index.js'
import { createStore } from '../../src/client/store.js'
import { createFakeHost } from '../fakes/host.js'

const RULES = { format: 'dsh-prejudge', version: 1, stages: [], frontstage: { normal: [], fallback: [] } }
const tick = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
const game = () => ({ cardId: 'c', card: { name: '卡', extensions: {} }, cardRaw: { data: { name: '卡', extensions: {} } }, cardRevision: 1, turnState: { turn: 1 }, data: null, timeline: { 1: { textVersion: 'v1', input: '', text: '開場' } } })

/** 假宿主＋真的 app＋真的前端 store；push 收宿主推給畫面的狀態。 */
async function setup() {
  const host = createFakeHost({ games: { old: game(), other: game() } })
  const app = createApp(host, { cardDelayMs: 0 })
  assert.equal((await app.start()).ok, true)
  const watchers = []
  const publish = host.publishState
  host.publishState = async args => { await publish.call(host, args); for (const item of watchers) if (item.gameId === args.gameId && item.name === args.name) item.handler(structuredClone(args.data)) }
  const calls = []
  const ui = {
    callHost: async (name, args) => { calls.push(name.split('/').slice(1).join('/')); return structuredClone(await host.state.handlers.get(name)(args)) },
    watchState(gameId, name, handler) { watchers.push({ gameId, name, handler }) },
  }
  // 卡片在工作台改好：只動卡庫，不經過本插件
  const editCard = async notify => {
    for (const id of ['old', 'other']) { host.state.games[id].cardRaw.data.extensions['dsh.prejudge'] = structuredClone(RULES); host.state.games[id].cardRevision += 1 }
    if (notify) for (const handler of host.state.cardHandlers) await handler({ card: 'c', revision: 2 })
    await tick()
  }
  return { host, app, store: createStore(ui), calls, editCard }
}
const RULE = { gameId: 'old', scope: 'card' }

test('卡片頁開著：收到通知就更新', async () => {
  const { store, editCard } = await setup()
  store.subscribe('status', { gameId: 'old' }, () => {})
  store.subscribe('rule', RULE, () => {})
  store.subscribe('settings', { gameId: 'old' }, () => {})
  await tick()
  assert.equal(store.peek('rule', RULE).data.declared, false)
  assert.equal(store.peek('status', { gameId: 'old' }).data.mode, 'passthrough')
  await editCard(true)
  assert.equal(store.peek('rule', RULE).data.declared, true)
  assert.equal(store.peek('status', { gameId: 'old' }).data.mode, 'active')
})

test('看過、切到別處、卡片改了再切回來：馬上重查，不用等 2 秒', async () => {
  const { store, editCard } = await setup()
  const offs = [store.subscribe('status', { gameId: 'old' }, () => {}), store.subscribe('rule', RULE, () => {})]
  await tick()
  offs.forEach(off => off())
  await editCard(true)
  store.subscribe('rule', RULE, () => {})
  await tick()
  assert.equal(store.peek('rule', RULE).data.declared, true)
})

test('漏接通知（或宿主沒有這個接口）：重新打開卡片頁時重查；視窗回到前景不重查，2 秒內不重複查', async () => {
  const { store, calls, editCard } = await setup()
  const off = store.subscribe('rule', RULE, () => {})
  await tick(); off()
  await editCard(false)
  store.subscribe('rule', RULE, () => {})
  await tick()
  assert.equal(calls.filter(name => name === 'rule').length, 1)
  store.peek('rule', RULE).fetchedAt -= 3000
  store.subscribe('rule', RULE, () => {})
  await tick()
  assert.equal(store.peek('rule', RULE).data.declared, true)
})

test('刪掉的局不再推送；沒看過的局不推送', async () => {
  const { host, store, editCard } = await setup()
  store.subscribe('status', { gameId: 'old' }, () => {})
  await tick()
  host.state.published.length = 0
  await editCard(true)
  for (const handler of host.state.cardHandlers) { handler({ card: 'c' }); handler({ card: 'c' }) }
  await tick()
  assert.equal(host.state.published.filter(item => item.name === 'pj-rev').length, 2, '連續改兩次只推一次')
  assert.deepEqual([...new Set(host.state.published.filter(item => item.name === 'pj-rev').map(item => item.gameId))], ['old'])
  for (const handler of host.state.removedHandlers) await handler({ gameId: 'old' })
  host.state.published.length = 0
  await editCard(true)
  assert.deepEqual(host.state.published, [])
})
