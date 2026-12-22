// 分卷的背景工作（設計.md §8.3～§8.5）：用假 host 跑 app/volumes.js。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFakeHost } from '../fakes/host.js'
import { createVolumes } from '../../lib/app/volumes.js'
import { createLive } from '../../lib/app/live.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { PjError } from '../../lib/core/errors.js'

const HISTORY = { keep: 1000, low: 2000, high: 3000, summaryTotal: 1500, maxVolumes: 3 }
const MODEL = { provider: 'p', model: 'cheap' }

/** count 輪，每輪正文 size 個中文字；最新一輪是 count。 */
function game(count, size = 400) {
  const timeline = {}
  for (let turn = 1; turn <= count; turn++) timeline[turn] = { textVersion: 'v' + turn, input: turn > 1 ? '前進' : '', text: '字'.repeat(size) }
  return { card: { extensions: {} }, timeline, turnState: { busy: false }, backgroundModel: MODEL }
}

function setup({ turns = 8, llm = [{ text: '第一卷摘要' }], history = HISTORY, breakWhen = true } = {}) {
  const host = createFakeHost({ games: { g: game(turns) }, llm })
  const live = createLive(host)
  const settled = new Map()
  const settler = { settledInfo: gameId => settled.get(gameId) || null }
  const settings = mergeSettings({ user: { history } }).value
  const volumes = createVolumes(host, { live, settler, settingsOf: () => settings })
  const finish = async turn => {
    settled.set('g', { turn, breakWhen })
    await volumes.settled({ gameId: 'g', turn, textVersion: 'v' + turn })
  }
  return { host, volumes, finish, timeline: host.state.games.g.timeline }
}

test('切卷：超過下限且有斷點就切；卷綁在涵蓋的最後一輪＋1', async () => {
  const { host, finish, timeline } = setup()
  await finish(8)
  // 8 輪約 3,214 tokens ≥ 上限 3,000 → 強制切；留下最近 ≥1,000 的 3 輪，壓第 1～5 輪
  const call = host.state.modelCalls[0]
  assert.equal(call.purpose, 'summary:volume')
  assert.equal(call.maxTokens, undefined, '摘要不設回覆上限')
  assert.equal(call.model.model, 'cheap')
  assert.match(call.messages[0].text, /【第 1 輪（開場白）】/)
  assert.match(call.messages[0].text, /【第 5 輪】/)
  assert.doesNotMatch(call.messages[0].text, /【第 6 輪】/)
  const saved = timeline[6].outputs['story-volumes']
  assert.equal(saved.coveredTo, 5)
  assert.deepEqual(saved.volumes.map(item => [item.no, item.from, item.to, item.cutTurn, item.text]), [[1, 1, 5, 8, '第一卷摘要']])
  assert.ok(host.logs.some(log => /切出第 1 卷.*第 1～5 輪.*達到上限強制切.*存在第 6 輪/.test(log.message)))
})

test('切卷：存檔輪號跳號（第 6 輪不存在）時，卷存在第 7 輪', async () => {
  const { host, finish, timeline } = setup({ turns: 9 })
  delete timeline[6]
  await finish(9)
  assert.equal(timeline[7].outputs['story-volumes'].coveredTo, 5)
  assert.ok(host.logs.some(log => /存在第 7 輪/.test(log.message)))
  assert.ok(!host.logs.some(log => /切卷中止|切卷失敗/.test(log.message)))
})

test('切卷：下限～上限之間沒有斷點就不切；不是本插件寫的輪不處理', async () => {
  const { host, finish, volumes } = setup({ turns: 6, breakWhen: false })
  await finish(6)
  assert.equal(host.state.modelCalls.length, 0)
  await volumes.settled({ gameId: 'g', turn: 5, textVersion: 'v5' })
  assert.equal(host.state.modelCalls.length, 0)
})

test('直通的輪：結算任務沒記，但正文是本插件寫的，照樣切卷（breakWhen 當作否）', async () => {
  const host = createFakeHost({ games: { g: game(8) }, llm: [{ text: '直通的卷' }] })
  const live = createLive(host)
  live.noteOutput('g', '第八輪原文')
  const volumes = createVolumes(host, { live, settler: { settledInfo: () => null }, settingsOf: () => mergeSettings({ user: { history: HISTORY } }).value })
  await volumes.settled({ gameId: 'g', turn: 8, textVersion: 'v8', rawText: '別人寫的' })
  assert.equal(host.state.modelCalls.length, 0)
  await volumes.settled({ gameId: 'g', turn: 8, textVersion: 'v8', rawText: '第八輪原文' })
  assert.equal(host.state.games.g.timeline[6].outputs['story-volumes'].volumes[0].text, '直通的卷')
})

test('歸併：卷數超過上限就把最舊的一半壓成前情總覽', async () => {
  const llm = call => ({ text: call.purpose === 'summary:overview' ? '【里程碑與伏筆】\n- 甲\n【劇情脈絡】\n乙' : '卷' + call.messages[0].text.length })
  const { host, finish, timeline } = setup({ turns: 8, llm, history: { ...HISTORY, maxVolumes: 2, summaryTotal: 60000 } })
  // 預先放三卷，涵蓋到第 3 輪
  timeline[4].outputs = { 'story-volumes': { v: 1, coveredTo: 3, nextNo: 4, overview: null, volumes: [1, 2, 3].map(no => ({ no, from: no, to: no, layers: 1, text: '舊' + no })) } }
  await finish(8)
  const purposes = host.state.modelCalls.map(call => call.purpose)
  assert.deepEqual(purposes, ['summary:volume', 'summary:overview'])
  const anchor = Object.keys(timeline).map(Number).find(turn => turn > 4 && timeline[turn].outputs)
  const saved = timeline[anchor].outputs['story-volumes']
  assert.deepEqual([saved.overview.from, saved.overview.to], [1, 2])
  assert.deepEqual(saved.volumes.map(item => item.no), [3, 4])
  assert.match(host.state.modelCalls[1].messages[0].text, /【第 1 卷（第 1～1 輪）】\n舊1/)
})

test('劇情變了（信號中止）：不寫半成品', async () => {
  const { host, timeline, volumes } = setup({ llm: [{ text: '摘要', delay: 20 }] })
  const settledInfo = { turn: 8, breakWhen: true }
  const running = createVolumes(host, { settler: { settledInfo: () => settledInfo }, settingsOf: () => mergeSettings({ user: { history: HISTORY } }).value })
  const job = running.settled({ gameId: 'g', turn: 8, textVersion: 'v8' })
  await new Promise(resolve => setTimeout(resolve, 5))
  host.state.versionSignals.at(-1).controller.abort()
  await job
  assert.equal(Object.values(timeline).some(entry => entry.outputs), false)
  assert.ok(host.logs.some(log => /切卷中止/.test(log.message)))
  assert.ok(volumes)
})

test('連續失敗 3 次停止自動重試；重試清掉次數', async () => {
  const error = new PjError('PJ_MODEL_NETWORK', '連不上')
  const { host, finish, volumes } = setup({ llm: [{ error }, { error }, { error }, { text: '好了' }] })
  await finish(8)
  await finish(8)
  await finish(8)
  assert.equal(volumes.jobFor('g').stopped, true)
  assert.ok(host.logs.some(log => /連續第 3 次.*已停止自動重試/.test(log.message)))
  await finish(8)
  assert.equal(host.state.modelCalls.length, 3)
  const read = await volumes.query({ gameId: 'g' })
  assert.equal(read.job.stopped, true)
  assert.equal(read.job.lastError.code, 'PJ_MODEL_NETWORK')
  await volumes.retry({ gameId: 'g' })
  await volumes.jobFor('g').running
  assert.equal(volumes.jobFor('g').failures, 0)
  assert.equal(host.state.modelCalls.length, 4)
})

test('前情頁查詢：卷、窗口範圍與 token 數、存在哪一輪', async () => {
  const { finish, volumes } = setup()
  await finish(8)
  const read = await volumes.query({ gameId: 'g' })
  assert.deepEqual(read.base, { turn: 6, textVersion: 'v6' })
  assert.equal(read.volumes.length, 1)
  assert.deepEqual([read.window.from, read.window.to], [6, 8])
  assert.equal(read.window.tokens, 400 * 3 + 2 * 2)
  assert.equal(read.job.running, false)
})

test('編輯：版本對得上才存，標「已手動修改」；對不上丟 PJ_STALE', async () => {
  const { finish, volumes, timeline } = setup()
  await finish(8)
  const { base } = await volumes.query({ gameId: 'g' })
  await assert.rejects(volumes.edit({ gameId: 'g', base: { ...base, textVersion: 'old' }, target: 1, text: '改' }), error => error.code === 'PJ_STALE')
  await volumes.edit({ gameId: 'g', base, target: 1, text: '改過的摘要' })
  const saved = timeline[6].outputs['story-volumes'].volumes[0]
  assert.equal(saved.text, '改過的摘要')
  assert.equal(saved.edited, true)
  await assert.rejects(volumes.edit({ gameId: 'g', base, target: 9, text: '改' }), error => error.code === 'PJ_STALE')
  await assert.rejects(volumes.edit({ gameId: 'g', base, target: 1, text: '字'.repeat(21000) }), error => error.code === 'PJ_LIMIT_SIZE')
  assert.equal(timeline[6].outputs['story-volumes'].volumes[0].text, '改過的摘要')
})

test('重新生成最新一卷：背景重壓，蓋掉手動修改', async () => {
  const { host, finish, volumes, timeline } = setup({ llm: [{ text: '第一次' }, { text: '重新生成的' }] })
  await finish(8)
  let { base } = await volumes.query({ gameId: 'g' })
  await volumes.edit({ gameId: 'g', base, target: 1, text: '改過' })
  ;({ base } = await volumes.query({ gameId: 'g' }))
  assert.deepEqual(await volumes.regenerate({ gameId: 'g', base }), { started: true })
  await volumes.jobFor('g').running
  const saved = timeline[6].outputs['story-volumes'].volumes[0]
  assert.equal(saved.text, '重新生成的')
  assert.equal(saved.edited, false)
  assert.match(host.state.modelCalls[1].messages[0].text, /【第 5 輪】/)
  assert.doesNotMatch(host.state.modelCalls[1].messages[0].text, /【第 6 輪】/)
})

test('摘要跑到一半正文被編輯：等前一次中止後，照新版本再切一次', async () => {
  const { host, timeline, volumes } = setup({ llm: [{ text: '半成品', delay: 20 }, { text: '新版本的卷' }] })
  const running = createVolumes(host, { settler: { settledInfo: () => ({ turn: 8, breakWhen: true }) }, settingsOf: () => mergeSettings({ user: { history: HISTORY } }).value })
  const first = running.settled({ gameId: 'g', turn: 8, textVersion: 'v8' })
  await new Promise(resolve => setTimeout(resolve, 5))
  timeline[8].textVersion = 'v8-a'
  const second = running.settled({ gameId: 'g', turn: 8, textVersion: 'v8-a' })
  host.state.versionSignals.at(-1).controller.abort()
  await Promise.all([first, second])
  assert.equal(timeline[6].outputs['story-volumes'].volumes[0].text, '新版本的卷')
  assert.ok(volumes)
})

test('存卷的那一輪正文被編輯：卷搬到新版本；重新生成那一輪就不搬', async () => {
  const { finish, volumes, timeline } = setup()
  await finish(8)
  const value = timeline[6].outputs['story-volumes']
  Object.assign(timeline[6], { textVersion: 'v6-a', outputs: null })
  await volumes.timeline({ gameId: 'g', kind: 'edit' })
  assert.deepEqual(timeline[6].outputs['story-volumes'], value)
  await volumes.timeline({ gameId: 'g', kind: 'regenerate', turn: 6 })
  Object.assign(timeline[6], { textVersion: 'v6-b', outputs: null })
  await volumes.timeline({ gameId: 'g', kind: 'edit' })
  assert.equal(timeline[6].outputs, null)
})
