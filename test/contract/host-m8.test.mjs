// M8 新增的 host 方法：同一套行為測試對假 host 和「真 host＋假 ctx.tavern」各跑一遍（架構.md §7.2）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHost } from '../../lib/host/index.js'
import { createFakeTavern } from '../fakes/tavern.js'
import { createFakeHost } from '../fakes/host.js'

const LIBRARY = { data: { extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages: [] }, other: { keep: true } } } }

function games() {
  return {
    g: { cardId: 'card-a', card: { extensions: {} }, cardRaw: structuredClone(LIBRARY), cardRevision: 3, timeline: { 1: { textVersion: 'v1', input: '', text: '開場' } } },
    h: { cardId: 'card-a', card: { extensions: {} }, cardRaw: structuredClone(LIBRARY), cardRevision: 3, timeline: { 1: { textVersion: 'v1', input: '', text: '開場' } } },
    bare: { cardId: 'card-b', card: { extensions: {} }, cardRaw: { data: { name: '沒有擴充' } }, cardRevision: 0, timeline: { 1: { textVersion: 'v1', input: '', text: '開場' } } },
    plain: { card: { extensions: {} }, timeline: { 1: { textVersion: 'v1', input: '', text: '開場' } } },
  }
}

function variants() {
  return [
    ['假 host', () => { const host = createFakeHost({ games: games() }); return { host, removed: () => host.state.removedHandlers, cardChanged: () => host.state.cardHandlers } }],
    ['真 host＋假 ctx.tavern', () => {
      const tavern = createFakeTavern({ games: games() })
      return { host: createHost(tavern, { logger: { info() {}, warn() {}, error() {} } }), removed: () => tavern.state.removedHandlers, cardChanged: () => tavern.state.cardHandlers }
    }],
  ]
}

for (const [label, make] of variants()) {
  test(label + '：writeCardDeclaration 整份換掉聲明，其他擴充不動；同卡的其他局也看到', async () => {
    const { host } = make()
    const next = { format: 'dsh-prejudge', version: 1, stages: [{ id: 'a', type: 'program', steps: [] }] }
    const { revision } = await host.writeCardDeclaration({ gameId: 'g', declaration: next, expectedRevision: 3 })
    assert.equal(revision, 4)
    const read = await host.readCardDeclaration({ gameId: 'h' })
    assert.deepEqual(read.declaration, next)
    assert.equal(read.revision, 4)
  })

  test(label + '：writeCardDeclaration 刪掉聲明；卡片沒有 extensions 時建起來', async () => {
    const { host } = make()
    await host.writeCardDeclaration({ gameId: 'g', declaration: null, expectedRevision: 3 })
    assert.equal((await host.readCardDeclaration({ gameId: 'g' })).declaration, null)
    const decl = { format: 'dsh-prejudge', version: 1, stages: [] }
    await host.writeCardDeclaration({ gameId: 'bare', declaration: decl, expectedRevision: 0 })
    assert.deepEqual((await host.readCardDeclaration({ gameId: 'bare' })).declaration, decl)
  })

  test(label + '：writeCardDeclaration 版本不對丟 PJ_STALE（hostCode 標衝突）；不在卡庫丟 PJ_STALE', async () => {
    const { host } = make()
    await assert.rejects(host.writeCardDeclaration({ gameId: 'g', declaration: { stages: [] }, expectedRevision: 1 }),
      error => error.code === 'PJ_STALE' && error.detail && error.detail.hostCode === 'TAVERN_PLUGIN_REVISION_CONFLICT')
    await assert.rejects(host.writeCardDeclaration({ gameId: 'plain', declaration: { stages: [] } }), error => error.code === 'PJ_STALE')
  })

  test(label + '：onCardChanged 收到卡片和版本；handler 出錯不往外丟', async () => {
    const { host, cardChanged } = make()
    const seen = []
    assert.equal(host.onCardChanged(async event => { seen.push(event); throw new Error('壞了') }), true)
    for (const handler of cardChanged()) { await handler({ card: 'cards/a.json', revision: 3 }); await handler(undefined) }
    assert.deepEqual(seen, [{ cardId: 'cards/a.json', revision: 3 }, { cardId: null, revision: null }])
  })

  test(label + '：onGameRemoved 收到 gameId；handler 出錯不往外丟', async () => {
    const { host, removed } = make()
    const seen = []
    assert.equal(host.onGameRemoved(async ({ gameId }) => { seen.push(gameId); throw new Error('壞了') }), true)
    for (const handler of removed()) await handler({ gameId: 'g' })
    assert.deepEqual(seen, ['g'])
  })
}

test('真 host：宿主沒有 onCardChanged 時回 false', () => {
  const tavern = createFakeTavern({ games: games() })
  delete tavern.onCardChanged
  assert.equal(createHost(tavern, { logger: { info() {}, warn() {}, error() {} } }).onCardChanged(() => {}), false)
})
