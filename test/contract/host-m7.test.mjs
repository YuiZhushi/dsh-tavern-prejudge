// M7 新增、改過的 host 方法：同一套行為測試對假 host 和「真 host＋假 ctx.tavern」各跑一遍（架構.md §7.2）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHost } from '../../lib/host/index.js'
import { createFakeTavern } from '../fakes/tavern.js'
import { createFakeHost } from '../fakes/host.js'

const SNAPSHOT = { extensions: { 'dsh.prejudge': { version: 'old' } } }
const LIBRARY = { data: { extensions: { 'dsh.prejudge': { version: 'new', texts: { writer: { lead: '卡片' } } } } } }
const CATALOG = [{ provider: 'p', providerName: '供應商', models: [{ id: 'm1', name: '模型一' }] }]

function games() {
  return {
    g: { cardId: 'card-a', card: structuredClone(SNAPSHOT), cardRaw: structuredClone(LIBRARY), cardRevision: 3, modelCatalog: CATALOG, timeline: { 1: { textVersion: 'v1', input: '', text: '開場' } } },
    h: { cardId: 'card-a', card: structuredClone(SNAPSHOT), cardRaw: structuredClone(LIBRARY), cardRevision: 3, timeline: { 1: { textVersion: 'v1', input: '', text: '開場' } } },
    plain: { card: structuredClone(SNAPSHOT), timeline: { 1: { textVersion: 'v1', input: '', text: '開場' } } },
  }
}

function variants() {
  return [
    ['假 host', () => createFakeHost({ games: games() })],
    ['真 host＋假 ctx.tavern', () => createHost(createFakeTavern({ games: games() }), { logger: { info() {}, warn() {}, error() {} } })],
  ]
}

for (const [label, make] of variants()) {
  test(label + '：readCardDeclaration 優先讀卡庫最新版，帶版本；不在卡庫時用快照', async () => {
    const host = make()
    const library = await host.readCardDeclaration({ gameId: 'g' })
    assert.equal(library.declaration.version, 'new')
    assert.equal(library.source, 'library')
    assert.equal(library.revision, 3)
    const snapshot = await host.readCardDeclaration({ gameId: 'plain' })
    assert.equal(snapshot.declaration.version, 'old')
    assert.equal(snapshot.source, 'snapshot')
    assert.equal(snapshot.revision, null)
  })

  test(label + '：updateCardDeclaration 換掉最上層鍵、刪鍵；同一張卡的其他局也看到新版', async () => {
    const host = make()
    const { revision } = await host.updateCardDeclaration({ gameId: 'g', set: { polish: { enabled: true } }, remove: ['texts'], expectedRevision: 3 })
    assert.equal(revision, 4)
    const other = await host.readCardDeclaration({ gameId: 'h' })
    assert.deepEqual(other.declaration, { version: 'new', polish: { enabled: true } })
    assert.equal(other.revision, 4)
  })

  test(label + '：updateCardDeclaration 版本不對丟 PJ_STALE（hostCode 標衝突）；不在卡庫丟 PJ_STALE', async () => {
    const host = make()
    await assert.rejects(host.updateCardDeclaration({ gameId: 'g', set: { polish: { enabled: true } }, expectedRevision: 1 }),
      error => error.code === 'PJ_STALE' && error.detail && error.detail.hostCode === 'TAVERN_PLUGIN_REVISION_CONFLICT')
    await assert.rejects(host.updateCardDeclaration({ gameId: 'plain', set: { polish: { enabled: true } } }), error => error.code === 'PJ_STALE')
  })

  test(label + '：listModels 回傳模型目錄；沒有時回 []', async () => {
    const host = make()
    assert.deepEqual(await host.listModels({ gameId: 'g' }), CATALOG)
    assert.deepEqual(await host.listModels({ gameId: 'plain' }), [])
  })
}
