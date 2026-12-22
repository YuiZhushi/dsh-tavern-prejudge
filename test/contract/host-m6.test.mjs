// M6 新增的 host 方法：同一套行為測試對假 host 和「真 host＋假 ctx.tavern」各跑一遍（架構.md §7.2）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHost } from '../../lib/host/index.js'
import { createFakeTavern } from '../fakes/tavern.js'
import { createFakeHost } from '../fakes/host.js'

const games = {
  g: { card: { extensions: {} }, timeline: {
    1: { textVersion: 'v1', input: '', text: '開場' },
    2: { textVersion: 'v2', input: '走', text: '第二輪' },
    3: { textVersion: 'v3', input: '跑', text: '第三輪', pending: true },
  } },
}

function variants() {
  return [
    ['假 host', () => ({ host: createFakeHost({ games }), settled: host => host.state.settledHandlers, signals: host => host.state.versionSignals, logs: host => host.logs })],
    ['真 host＋假 ctx.tavern', () => {
      const tavern = createFakeTavern({ games })
      const logs = []
      const logger = { info() {}, warn: (...a) => logs.push({ level: 'warn', message: a.slice(1).join(' ') }), error() {} }
      return { host: createHost(tavern, { logger }), settled: () => tavern.state.settledHandlers, signals: () => tavern.state.versionSignals, logs: () => logs }
    }],
  ]
}

for (const [label, make] of variants()) {
  test(label + '：readHistory 帶正文；還沒寫完的最新一輪不在裡面', async () => {
    const { host } = make()
    assert.deepEqual(await host.readHistory({ gameId: 'g', from: 1, to: 50 }), [
      { turn: 1, input: '', text: '開場' },
      { turn: 2, input: '走', text: '第二輪' },
    ])
  })

  test(label + '：publishOutput／readOutput 讀「這一輪及之前最新的一筆」；這一輪不存在丟 PJ_STALE；太大丟 PJ_LIMIT_SIZE', async () => {
    const { host } = make()
    assert.equal(await host.readOutput({ gameId: 'g', turn: 2, name: 'story-volumes' }), null)
    assert.deepEqual(await host.publishOutput({ gameId: 'g', turn: 1, name: 'story-volumes', value: { a: 1 } }), { turn: 1, textVersion: 'v1' })
    assert.deepEqual(await host.readOutput({ gameId: 'g', turn: 2, name: 'story-volumes' }), { turn: 1, textVersion: 'v1', value: { a: 1 } })
    assert.equal(await host.readOutput({ gameId: 'g', turn: 2, name: 'other' }), null)
    await assert.rejects(host.publishOutput({ gameId: 'g', turn: 9, name: 'story-volumes', value: {} }), error => error.code === 'PJ_STALE')
    await assert.rejects(host.publishOutput({ gameId: 'g', turn: 2, name: 'story-volumes', value: { pad: 'a'.repeat(70000) } }), error => error.code === 'PJ_LIMIT_SIZE')
  })

  test(label + '：onTurnSettled 的錯誤只記日誌；versionSignal 回傳信號', async () => {
    const { host, settled, signals, logs } = make()
    const seen = []
    const raws = []
    assert.equal(host.onTurnSettled(async event => { seen.push(event.turn); raws.push(event.rawText); if (event.turn === 3) throw new Error('壞了') }), true)
    const handler = settled(host).at(-1)
    await handler({ gameId: 'g', turn: 2, textVersion: 'v2', text: '第二輪', rawText: '<p>第二輪</p>' })
    await handler({ gameId: 'g', turn: 3, textVersion: 'v3', text: '' })
    assert.deepEqual(seen, [2, 3])
    assert.equal(raws[0], '<p>第二輪</p>', 'rawText 要傳給 handler（分卷認直通的輪）')
    assert.ok(logs(host).some(item => item.level === 'warn' && item.message.includes('壞了')))
    const signal = await host.versionSignal({ gameId: 'g', turn: 2, textVersion: 'v2' })
    assert.equal(signal.aborted, false)
    signals(host).at(-1).controller.abort()
    assert.equal(signal.aborted, true)
  })
}

test('真 host：宿主沒有這幾個接口時，onTurnSettled 回 false、versionSignal 永不中止、readOutput 回 null、publishOutput 丟 PJ_INTERNAL', async () => {
  const host = createHost({ apiVersion: 3, capabilities: {} }, { logger: { info() {}, warn() {}, error() {} } })
  assert.equal(host.onTurnSettled(() => {}), false)
  assert.equal((await host.versionSignal({ gameId: 'g', turn: 1, textVersion: 'v' })).aborted, false)
  assert.equal(await host.readOutput({ gameId: 'g', turn: 1, name: 'story-volumes' }), null)
  await assert.rejects(host.publishOutput({ gameId: 'g', turn: 1, name: 'story-volumes', value: {} }), error => error.code === 'PJ_INTERNAL')
})
