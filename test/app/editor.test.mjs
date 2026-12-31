// M8a：規則區與規則編輯器的查詢、動作（介面.md §8.3、§8.4，架構.md §5.3、§5.4）。
// 架構.md §7.6 M8a 清單「不在 DSH 測、由自動測試涵蓋」的項目也在這裡。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { readInitvar } from '../../lib/core/declaration.js'
import { starterText } from '../../lib/core/starters.js'
import { rulesOf } from '../../lib/core/rules.js'
import { createFakeHost } from '../fakes/host.js'

const card = name => JSON.parse(readFileSync(new URL('../cards/' + name + '.card.json', import.meta.url), 'utf8')).data
const forest = card('forest-herbs')
const plain = card('forest-herbs-plain')
const STAT = readInitvar(forest).value.stat_data || readInitvar(forest).value

function makeHost({ library = forest, inLibrary = true, data = null, pluginData = null } = {}) {
  return createFakeHost({
    games: { g: {
      cardId: inLibrary ? 'c' : null, card: structuredClone(library), ...(inLibrary ? { cardRaw: { data: structuredClone(library) }, cardRevision: 5 } : {}),
      turnState: {}, data, playMaterial: { worldbookEntries: [] },
      timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(STAT) } } },
    } },
    pluginData,
  })
}

async function boot(host) {
  const app = createApp(host, { nowMs: () => 1000 })
  await app.start()
  return { app, call: (name, args) => host.state.handlers.get('dsh-tavern-prejudge/' + name)(args) }
}

test('rule（卡片）：原文、檢查、摘要、能不能寫、版本', async () => {
  const { call } = await boot(makeHost())
  const rule = await call('rule', { gameId: 'g', scope: 'card' })
  assert.equal(rule.declared, true)
  assert.equal(rule.writable, true)
  assert.equal(rule.revision, 5)
  assert.equal(rule.check.ok, true)
  assert.equal(rule.summary.status, 'ok')
  assert.ok(rule.summary.stages.length > 0)
  // 原文只放規則：測試卡的 polish.enabled 是設定，不在原文裡
  assert.deepEqual(JSON.parse(rule.text), rulesOf(forest.extensions['dsh.prejudge']))
  assert.equal(JSON.parse(rule.text).polish.enabled, undefined)
  assert.equal(rule.draft, null)
  assert.equal(rule.usesCopy, false)
})

test('rule（卡片）：沒有聲明、不在卡庫', async () => {
  const none = await boot(makeHost({ library: plain }))
  const rule = await none.call('rule', { gameId: 'g', scope: 'card' })
  assert.equal(rule.declared, false)
  assert.equal(rule.text, null)
  assert.equal(rule.summary, null)
  const snapshot = await boot(makeHost({ inLibrary: false }))
  assert.equal((await snapshot.call('rule', { gameId: 'g', scope: 'card' })).writable, false)
  await assert.rejects(snapshot.call('rule/apply', { gameId: 'g', scope: 'card', text: starterText('blank') }), error => error.code === 'PJ_STALE')
  await assert.rejects(snapshot.call('rule/save-draft', { gameId: 'g', scope: 'card', text: '{' }), error => error.code === 'PJ_STALE')
})

test('草稿：有錯誤也能存；rule 帶草稿資訊；draft 讀回原文；丟掉', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  const saved = await call('rule/save-draft', { gameId: 'g', scope: 'card', text: '{ "format": ' })
  assert.equal(saved.at, 1000)
  const rule = await call('rule', { gameId: 'g', scope: 'card' })
  assert.deepEqual(rule.draft, { at: 1000, errors: 1, warnings: 0, syntax: true, stale: false })
  assert.deepEqual(await call('draft', { gameId: 'g', scope: 'card' }), { text: '{ "format": ', at: 1000 })
  // 草稿存在插件資料，以卡片 ID 區分，用戶層設定不受影響
  assert.deepEqual(Object.keys(host.state.pluginData.drafts.card), ['c'])
  await call('settings/set', { layer: 'user', path: 'polish.enabled', value: true })
  assert.ok(host.state.pluginData.drafts.card.c)
  assert.equal(host.state.pluginData.settings.polish.enabled, true)
  await call('rule/discard-draft', { gameId: 'g', scope: 'card' })
  assert.equal(await call('draft', { gameId: 'g', scope: 'card' }), null)
  assert.equal(host.state.pluginData.drafts, undefined)
})

test('套用卡片規則：有錯誤不套用；成功就寫回卡片、刪掉草稿', async () => {
  const host = makeHost({ library: plain })
  const { call } = await boot(host)
  await assert.rejects(call('rule/apply', { gameId: 'g', scope: 'card', text: '{ "format": "dsh-prejudge" }' }), error => error.code === 'PJ_RULE_LOAD_FAILED')
  await call('rule/save-draft', { gameId: 'g', scope: 'card', text: starterText('simple') })
  const result = await call('rule/apply', { gameId: 'g', scope: 'card', text: starterText('simple'), revision: 5 })
  assert.equal(result.revision, 6)
  const rule = await call('rule', { gameId: 'g', scope: 'card' })
  assert.equal(rule.declared, true)
  assert.equal(rule.draft, null)
  assert.deepEqual(rule.summary.stages.map(stage => stage.id), ['route', 'haggle', 'settle'])
  const status = await call('status', { gameId: 'g' })
  assert.equal(status.source, 'card')
})

test('套用卡片規則：原文只換規則，卡片原本的設定照留；原文寫了設定就不套用', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  const before = forest.extensions['dsh.prejudge']
  await assert.rejects(call('rule/apply', { gameId: 'g', scope: 'card', text: JSON.stringify({ ...JSON.parse(starterText('simple')), texts: {} }), revision: 5 }),
    error => error.code === 'PJ_RULE_LOAD_FAILED')
  await call('rule/apply', { gameId: 'g', scope: 'card', text: starterText('simple'), revision: 5 })
  const written = host.state.games.g.cardRaw.data.extensions['dsh.prejudge']
  assert.deepEqual(written.stages.map(stage => stage.id), ['route', 'haggle', 'settle'])
  assert.equal(written.polish.enabled, before.polish.enabled)
  for (const key of Object.keys(before)) {
    if (!['format', 'version', 'const', 'materials', 'stages', 'outline', 'frontstage', 'volumes', 'settle', 'polish'].includes(key)) assert.deepEqual(written[key], before[key], key)
  }
})

test('套用卡片規則：期間卡片被改過就不套用（PJ_CARD_CHANGED）', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  const rule = await call('rule', { gameId: 'g', scope: 'card' })
  host.state.games.g.cardRevision = 9
  await assert.rejects(call('rule/apply', { gameId: 'g', scope: 'card', text: starterText('blank'), revision: rule.revision }), error => error.code === 'PJ_CARD_CHANGED')
  await assert.rejects(call('rule/delete-card', { gameId: 'g', revision: rule.revision }), error => error.code === 'PJ_CARD_CHANGED')
})

test('刪除卡片規則：之後改走直通', async () => {
  const { call } = await boot(makeHost())
  await call('rule/delete-card', { gameId: 'g', revision: 5 })
  const status = await call('status', { gameId: 'g' })
  assert.equal(status.mode, 'passthrough')
  assert.equal(status.reason, 'none')
})

test('本局規則：從空白建立、編輯副本只改這局；建立輪號和卡片雜湊照舊', async () => {
  const host = makeHost({ library: plain })
  const { call } = await boot(host)
  const before = await call('rule', { gameId: 'g', scope: 'game' })
  assert.equal(before.declared, false)
  assert.equal(before.cardDeclared, false)
  await call('rule/apply', { gameId: 'g', scope: 'game', text: starterText('simple') })
  let rule = await call('rule', { gameId: 'g', scope: 'game' })
  assert.equal(rule.declared, true)
  assert.deepEqual(rule.copy, { turn: 1, floor: 1, createdAt: 1000, stale: false })
  // 卡片沒動
  assert.equal((await call('rule', { gameId: 'g', scope: 'card' })).declared, false)
  assert.equal((await call('status', { gameId: 'g' })).source, 'copy')
  host.state.games.g.timeline[2] = { textVersion: 'v2', variables: { stat_data: structuredClone(STAT) } }
  await call('rule/apply', { gameId: 'g', scope: 'game', text: starterText('blank') })
  rule = await call('rule', { gameId: 'g', scope: 'game' })
  assert.equal(rule.copy.turn, 1)
  assert.equal(rule.summary.stages.length, 0)
})

test('本局規則只放規則：放卡片層設定不套用', async () => {
  const { call } = await boot(makeHost())
  const text = JSON.stringify({ format: 'dsh-prejudge', version: 1, stages: [], texts: { writer: { lead: 'x' } } })
  await assert.rejects(call('rule/apply', { gameId: 'g', scope: 'game', text }), error => error.code === 'PJ_RULE_LOAD_FAILED')
})

test('從卡片建立的副本：之後在編輯器改卡片規則，本局頁顯示卡片改過了', async () => {
  const { call } = await boot(makeHost())
  await call('rules/copy', { gameId: 'g' })
  assert.equal((await call('rule', { gameId: 'g', scope: 'game' })).copy.stale, false)
  await call('rule/apply', { gameId: 'g', scope: 'card', text: starterText('simple'), revision: 5 })
  assert.equal((await call('rule', { gameId: 'g', scope: 'game' })).copy.stale, true)
  const card = await call('rule', { gameId: 'g', scope: 'card' })
  assert.equal(card.usesCopy, true)
})

test('撤銷回退用的日誌不佔本局副本的空間：放不下時先丟掉它', async () => {
  const host = makeHost({ library: plain })
  const { call } = await boot(host)
  host.state.games.g.data = { v: 1, journal: { entries: [] }, journalUndone: { entries: [{ turn: 2, state: 'written', ops: [], pad: 'x'.repeat(205 * 1024) }] } }
  const result = await call('rule/apply', { gameId: 'g', scope: 'game', text: starterText('blank') })
  assert.equal(result.ok, true)
  assert.equal(host.state.games.g.data.journalUndone, undefined)
})

test('本局資料會超過 200 KB：拒絕套用並說明', async () => {
  const { call } = await boot(makeHost({ library: plain }))
  const big = { format: 'dsh-prejudge', version: 1, const: { 長文: 'x'.repeat(210 * 1024) }, stages: [] }
  await assert.rejects(call('rule/apply', { gameId: 'g', scope: 'game', text: JSON.stringify(big) }),
    error => error.code === 'PJ_LIMIT_GAME_DATA' && /200 KB/.test(error.message))
  assert.equal((await call('rule', { gameId: 'g', scope: 'game' })).declared, false)
})

test('刪局時一起清掉本局草稿；卡片草稿留著', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  await call('rule/save-draft', { gameId: 'g', scope: 'game', text: '{}' })
  await call('rule/save-draft', { gameId: 'g', scope: 'card', text: '{}' })
  assert.ok(host.state.pluginData.drafts.game.g)
  for (const handler of host.state.removedHandlers) await handler({ gameId: 'g' })
  assert.equal(host.state.pluginData.drafts.game, undefined)
  assert.ok(host.state.pluginData.drafts.card.c)
})

test('editor-context：給瀏覽器端的載入檢查環境', async () => {
  const { call } = await boot(makeHost())
  const { env } = await call('editor-context', { gameId: 'g' })
  assert.equal(env.hasMvu, true)
  assert.ok(env.limits)
  assert.equal(env.initvar.kind, 'json')
})

test('草稿記著從哪一版規則改來的：規則又改過就標 stale；舊草稿沒有記就不標（待修 18）', async () => {
  const host = makeHost({ library: plain })
  const { call } = await boot(host)
  const read = async () => (await call('rule', { gameId: 'g', scope: 'card' }))
  const before = await read()
  assert.equal(before.hash, '')
  await call('rule/save-draft', { gameId: 'g', scope: 'card', text: '{}', base: before.hash })
  assert.equal((await read()).draft.stale, false)
  assert.equal((await call('draft', { gameId: 'g', scope: 'card' })).base, '')
  // 套用別的內容（草稿會刪掉），再放回舊草稿
  const applied = await call('rule/apply', { gameId: 'g', scope: 'card', text: starterText('simple') })
  assert.equal(applied.hash, (await read()).hash)
  await call('rule/save-draft', { gameId: 'g', scope: 'card', text: '{}', base: before.hash })
  assert.equal((await read()).draft.stale, true)
  await call('rule/save-draft', { gameId: 'g', scope: 'card', text: '{}', base: applied.hash })
  assert.equal((await read()).draft.stale, false)
  await call('rule/save-draft', { gameId: 'g', scope: 'card', text: '{}' })
  assert.equal((await read()).draft.stale, false)
})
