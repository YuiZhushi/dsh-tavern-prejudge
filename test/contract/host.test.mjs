// 架構.md §7.2：方法清單三方一致；同一套行為測試對假 host 和「真 host＋假 ctx.tavern」各跑一遍。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HOST_METHODS } from '../../lib/host/contract.js'
import { createHost } from '../../lib/host/index.js'
import { createFakeTavern } from '../fakes/tavern.js'
import { createFakeHost } from '../fakes/host.js'

const silent = { info() {}, warn() {}, error() {} }
const FAKE_ONLY = ['state', 'logs']

function methodsOf(host, extra = []) {
  return Object.keys(host).filter(key => typeof host[key] === 'function' && !extra.includes(key)).sort()
}

const fixture = {
  games: {
    g1: { cardId: 'card-1', card: { name: '測試', extensions: { 'dsh.prejudge': { format: 'dsh.prejudge', version: 1, stages: [] } } } },
    g2: { cardId: 'card-2', card: { name: '沒有聲明', extensions: {} } },
  },
  pluginData: null,
}

const variants = [
  ['假 host', () => createFakeHost(fixture)],
  ['真 host＋假 ctx.tavern', () => createHost(createFakeTavern(fixture), silent)],
]

test('方法清單：contract、真 host、假 host 完全一致', () => {
  const real = methodsOf(createHost(createFakeTavern(), silent))
  const fake = methodsOf(createFakeHost(), FAKE_ONLY)
  assert.deepEqual(real, HOST_METHODS, '真 host 和 contract.js 不一致')
  assert.deepEqual(fake, HOST_METHODS, '假 host 和 contract.js 不一致')
})

for (const [label, make] of variants) {
  test(label + '：讀卡片聲明', async () => {
    const host = make()
    const withDecl = await host.readCardDeclaration({ gameId: 'g1' })
    assert.equal(withDecl.cardId, 'card-1')
    assert.equal(withDecl.declaration.format, 'dsh.prejudge')
    const without = await host.readCardDeclaration({ gameId: 'g2' })
    assert.equal(without.cardId, 'card-2')
    assert.equal(without.declaration, null)
    assert.equal(without.mvuVisibility, null)
    assert.equal(without.card.name, '沒有聲明')
  })

  test(label + '：不存在的局讀卡片丟 PjError', async () => {
    const host = make()
    await assert.rejects(host.readCardDeclaration({ gameId: 'nope' }), error => error.name === 'PjError' && error.code === 'PJ_INTERNAL' && error.stage === 'host:card')
  })

  test(label + '：插件資料讀寫', async () => {
    const host = make()
    assert.equal(await host.readUserData(), null)
    await host.saveUserData({ v: 1, settings: { polish: { enabled: true } } })
    assert.deepEqual(await host.readUserData(), { v: 1, settings: { polish: { enabled: true } } })
    await host.saveUserData(null)
    assert.equal(await host.readUserData(), null)
  })

  test(label + '：本局資料讀寫與 256 KB 上限', async () => {
    const host = make()
    assert.equal(await host.readGameData({ gameId: 'g1' }), null)
    assert.equal(await host.readGameData({ gameId: 'nope' }), null)
    await host.saveGameData({ gameId: 'g1', data: { v: 1, passthrough: false } })
    assert.deepEqual(await host.readGameData({ gameId: 'g1' }), { v: 1, passthrough: false })
    const big = { v: 1, blob: '字'.repeat(90 * 1024) } // 中文一字 3 位元組，約 270 KB
    await assert.rejects(host.saveGameData({ gameId: 'g1', data: big }), error => error.code === 'PJ_LIMIT_GAME_DATA')
    assert.deepEqual(await host.readGameData({ gameId: 'g1' }), { v: 1, passthrough: false }, '超過上限時不能寫進去')
  })

  test(label + '：讀到的是副本，改它不影響存檔', async () => {
    const host = make()
    await host.saveGameData({ gameId: 'g1', data: { list: [1] } })
    const read = await host.readGameData({ gameId: 'g1' })
    read.list.push(2)
    assert.deepEqual(await host.readGameData({ gameId: 'g1' }), { list: [1] })
  })
}

test('真 host：宿主錯誤碼轉成 PjError', async () => {
  const tavern = createFakeTavern(fixture)
  const host = createHost(tavern, silent)
  tavern.failNextCall('readGameData', Object.assign(new Error('这一轮不存在'), { code: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' }))
  await assert.rejects(host.readGameData({ gameId: 'g1' }), error => error.code === 'PJ_STALE' && error.kind === 'stale' && error.detail.hostCode === 'TAVERN_PLUGIN_TURN_UNAVAILABLE')
  tavern.failNextCall('readPluginData', new Error('不明錯誤'))
  await assert.rejects(host.readUserData(), error => error.code === 'PJ_INTERNAL' && error.kind === 'bug')
})

test('真 host：呼叫宿主時帶的參數', async () => {
  const tavern = createFakeTavern(fixture)
  const host = createHost(tavern, silent)
  await host.saveGameData({ gameId: 'g1', data: { a: 1 } })
  const call = tavern.calls.find(item => item.method === 'saveGameData')
  assert.deepEqual(call.args, { gameId: 'g1', data: { a: 1 } })
})
