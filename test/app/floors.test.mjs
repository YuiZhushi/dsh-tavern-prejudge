// 樓層索引與輪次清單的分頁（lib/app/floors.js、queries.js 的 turns，設計.md §3.1、架構.md §5.3）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { createFloors } from '../../lib/app/floors.js'
import { createFakeHost } from '../fakes/host.js'

const card = JSON.parse(readFileSync(new URL('../cards/forest-herbs.card.json', import.meta.url), 'utf8')).data

/** turns：目前劇情裡寫完的輪號。 */
function makeHost(turns, { latest = turns.at(-1) } = {}) {
  const timeline = Object.fromEntries(turns.map(turn => [turn, { textVersion: 'v' + turn, input: turn === 1 ? '' : '輸入 ' + turn, text: '正文 ' + turn, variables: null, data: null }]))
  const host = createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn: latest, textVersion: 'v' + latest }, foregroundModel: { provider: 'p', model: 'm' }, preset: null, playMaterial: { worldbookEntries: [] }, data: null, timeline } } })
  const read = host.readHistory
  host.reads = []
  host.readHistory = args => { host.reads.push([args.from, args.to]); return read(args) }
  return host
}
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => from + index)
const ask = (host, name, args = {}) => host.state.handlers.get('dsh-tavern-prejudge/' + name)({ gameId: 'g', ...args })
const boot = async host => { await createApp(host).start(); host.reads.length = 0 }

test('清單照樓數取：玩到 60 樓、回退 35 樓、再寫 1 樓，26 樓全都在', async () => {
  const host = makeHost([...range(1, 25), 61])
  await boot(host)
  const list = await ask(host, 'turns')
  assert.equal(list.items.length, 26)
  assert.equal(list.more, false)
  assert.deepEqual([list.items[0].turn, list.items[0].floor], [61, 26])
  assert.deepEqual([list.items.at(-1).turn, list.items.at(-1).floor], [1, 1])
})

test('載入更早：一頁 30 樓；pages 超過就到底；reach 一路載到那一輪', async () => {
  const host = makeHost(range(1, 130).filter(turn => turn % 10 !== 5)) // 117 樓
  await boot(host)
  let list = await ask(host, 'turns')
  assert.deepEqual([list.items.length, list.more, list.pages, list.items[0].floor, list.items.at(-1).floor], [30, true, 1, 117, 88])
  list = await ask(host, 'turns', { pages: 2 })
  assert.deepEqual([list.items.length, list.more, list.items.at(-1).floor], [60, true, 58])
  list = await ask(host, 'turns', { pages: 99 })
  assert.deepEqual([list.items.length, list.more, list.pages], [117, false, 4])
  list = await ask(host, 'turns', { reach: 2 })
  assert.ok(list.items.some(item => item.turn === 2 && item.floor === 2 && item.input === '輸入 2'))
  list = await ask(host, 'turns', { reach: 65 })
  assert.deepEqual([list.pages, list.items.some(item => item.turn === 65)], [1, false], '不在劇情裡的輪不多載')
  list = await ask(host, 'turns', { reach: 64 })
  assert.deepEqual([list.pages, list.items.some(item => item.turn === 64)], [2, true])
})

test('數過的段落不重讀，最新那一段每次重讀；劇情一變全部重數', async () => {
  const host = makeHost(range(1, 120))
  await boot(host)
  await ask(host, 'turns')
  assert.deepEqual(host.reads, [[1, 50], [51, 100], [101, 120]])
  host.reads.length = 0
  await ask(host, 'turns')
  assert.deepEqual(host.reads, [[101, 120]])
  // 回退到第 10 輪再寫一輪（用掉新的輪號）
  const game = host.state.games.g
  for (const turn of range(11, 120)) delete game.timeline[turn]
  game.timeline[121] = { textVersion: 'v121', input: '新的', text: '新正文' }
  game.turnState = { turn: 121, textVersion: 'v121' }
  for (const handler of host.state.timelineHandlers) await handler({ gameId: 'g', kind: 'rollback', turn: 10 })
  const list = await ask(host, 'turns')
  assert.deepEqual([list.items.length, list.items[0].turn, list.items[0].floor], [11, 121, 11])
})

test('還在結算的最新一輪：不在清單裡，但樓層數算得出來；讀不到歷史時不丟錯，floorOf 是 null', async () => {
  const host = makeHost([1, 2, 8, 9])
  host.state.games.g.timeline[9].pending = true
  const floors = createFloors(host)
  const index = await floors.index('g')
  assert.deepEqual([index.rows.length, index.floorOf(9), index.has(9), index.has(5)], [3, 4, true, false])
  host.readHistory = async () => { throw new Error('壞了') }
  await assert.rejects(floors.index('g'))
  const none = await floors.indexOrNone('g')
  assert.deepEqual([none.floorOf(8), none.has(8)], [null, false])
})

test('前情：窗口附樓層數，存取用的輪號照舊；本局副本建立的那一輪回退後 floor 是 null', async () => {
  const host = makeHost([1, 2, 8, 9])
  await boot(host)
  const volumes = await ask(host, 'volumes')
  assert.deepEqual([volumes.window.from, volumes.window.to, volumes.window.floors], [1, 9, { from: 1, to: 4 }])
  await ask(host, 'rules/copy')
  assert.deepEqual(await ask(host, 'rule', { scope: 'game' }).then(rule => [rule.copy.turn, rule.copy.floor]), [9, 4])
  const game = host.state.games.g
  delete game.timeline[9]
  game.turnState = { turn: 8, textVersion: 'v8' }
  assert.deepEqual(await ask(host, 'rule', { scope: 'game' }).then(rule => [rule.copy.turn, rule.copy.floor]), [9, null])
})

test('紀錄：順延到哪一輪、從哪一輪補來、提醒裡的輪號附樓層數；存檔的紀錄不變', async () => {
  const host = makeHost([1, 2, 8, 9])
  const record = { turn: 3, kind: 'normal', detail: true, rejudge: 0, stages: {}, events: [], order: [], rolls: [], calls: 0, ms: 1, savedAt: 1,
    notes: ['第 8 輪的變量變化沒寫進去，本輪補上'], settle: { deferredTo: 9, changes: [{ path: '時間', kind: 'set', from: '早', to: '晚', deferredFrom: 8 }] } }
  await boot(host)
  await host.saveTurnData({ gameId: 'g', turn: 8, data: { ...record, schemaVersion: 1 } })
  const read = await ask(host, 'record', { turn: 8 })
  assert.equal(read.state, 'ok')
  assert.deepEqual(read.record.notes, ['第 3 輪的變量變化沒寫進去，本輪補上'])
  assert.deepEqual([read.record.settle.deferredTo, read.record.settle.deferredToFloor], [9, 4])
  assert.deepEqual([read.record.settle.changes[0].deferredFrom, read.record.settle.changes[0].deferredFromFloor], [8, 3])
  const stored = await host.readTurnData({ gameId: 'g', turn: 8 })
  assert.deepEqual(stored.data.notes, record.notes)
})

test('卡片腳本刪掉中間一樓（宿主不通知）：最多 5 秒後重數', async () => {
  const host = makeHost(range(1, 120))
  let clock = 0
  const floors = createFloors(host, { now: () => clock })
  floors.setCaching(true)
  assert.equal((await floors.index('g')).floorOf(100), 100)
  delete host.state.games.g.timeline[40]
  clock = 5000
  const index = await floors.index('g')
  assert.deepEqual([index.rows.length, index.has(40), index.floorOf(100)], [119, false, 99])
})
