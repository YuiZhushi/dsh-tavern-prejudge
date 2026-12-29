// 直通寫作的整條流程（app 層，用假 host）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { estimateTurn, readSections, historyWithoutInput } from '../../lib/app/passthrough.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { PjError } from '../../lib/core/errors.js'
import { createFakeHost } from '../fakes/host.js'

const forest = JSON.parse(readFileSync(new URL('../cards/forest-herbs.card.json', import.meta.url), 'utf8')).data
const plainCard = { ...forest, extensions: {} }
const brokenCard = { ...forest, extensions: { 'dsh.prejudge': { ...forest.extensions['dsh.prejudge'], stages: [{ id: 'x', type: 'program', steps: [{ bogus: 1 }] }] } } }
const MODEL = { provider: 'p', model: 'm' }
const PRESET_TEXT = JSON.stringify({
  prompts: [
    { identifier: 'main', role: 'system', content: '你是{{char}}的作者。' },
    { identifier: 'charDescription', marker: true },
    { identifier: 'chatHistory', marker: true },
    { identifier: 'jb', role: 'system', content: '請用繁體中文。' },
  ],
  temperature: 0.9,
})

function game(card, extra = {}) {
  return {
    cardId: 'c', card, turnState: { turn: 3 }, foregroundModel: MODEL,
    preset: { id: 'p', name: '測試預設', revision: '1', text: PRESET_TEXT },
    requestContexts: { 3: { turn: 3, input: '我去溪邊採藥。', sections: [
      { slot: 'writingRules', origin: 'plugin', plugin: 'dsh-tavern', name: 'foreground-candidates', text: '寫完附上 <story_choices>{"choices":[]}</story_choices>' },
      { slot: 'currentStateProjection', origin: 'plugin', plugin: 'dsh-tavern-growth', name: 'state', text: '阿青信任你。' },
      { slot: 'currentStateProjection', origin: 'plugin', plugin: 'dsh-tavern', name: 'narrative-damper', text: '阻尼器判定' },
    ] } },
    ...extra,
  }
}

function materials(overrides = {}) {
  return {
    schemaVersion: 1, gameId: 'g', operationId: 'op1', reason: 'normal',
    input: { raw: '我去溪邊採藥。', text: '我去溪邊採藥。' },
    history: [{ role: 'assistant', text: '清晨的霧還沒散。', turn: 1, greeting: true }, { role: 'user', text: '走吧。', turn: 2 }, { role: 'assistant', text: '阿青點頭。', turn: 2 }, { role: 'user', text: '我去溪邊採藥。', turn: 3 }],
    context: [
      { id: 'tavern:character-card', kind: 'character', text: '阿青是嚮導。' },
      { id: 'worldbook', kind: 'worldbook', text: '溪邊長滿青苔。' },
      { id: 'requirement:0', kind: 'script', text: '劇本：第一幕。' },
    ],
    identities: { characterName: '阿青', playerName: '小藥師' },
    state: { variables: { stat_data: { 地點: '森林入口', 阿青: { 信任: 40 } } }, messageVariables: null, status: '' },
    guidance: '',
    ...overrides,
  }
}

async function started(card, { llm = [{ text: '她帶你走向溪邊。' }], gameExtra, pluginData } = {}) {
  const host = createFakeHost({ games: { g: game(card, gameExtra) }, llm, pluginData })
  const app = createApp(host, { now: () => new Date(2026, 11, 18, 9, 0) })
  await app.start()
  return { host, app, generate: host.state.generators.get('writer').generate }
}

test('啟動：註冊正文生成器、啟用入口和畫面查詢的處理函式', async () => {
  const { host } = await started(plainCard)
  assert.ok(host.state.generators.has('writer'))
  for (const name of ['defaults/get', 'defaults/set', 'rejudge', 'status', 'turns', 'record', 'last-request', 'volumes', 'volumes/edit', 'volumes/regenerate', 'volumes/retry', 'settings', 'settings/set', 'rules/copy', 'rules/restore', 'rules/json', 'passthrough/set', 'template', 'rule', 'draft', 'editor-context', 'rule/save-draft', 'rule/discard-draft', 'rule/apply', 'rule/delete-card', 'tryrun', 'tryrun/preview', 'tryrun/context', 'tryrun/start', 'tryrun/answer', 'tryrun/stop']) {
    assert.ok(host.state.handlers.has('dsh-tavern-prejudge/' + name), name)
  }
  assert.equal(host.state.settledHandlers.length, 1)
  assert.ok(host.logs.some(log => /^已載入 v\d+\.\d+\.\d+$/.test(log.message)))
})

test('宿主沒有正文生成器接口：不註冊、只警告', async () => {
  const host = createFakeHost({ games: { g: game(plainCard) }, capabilities: { bodyGeneration: false, bodyGenerationDefaults: false } })
  await createApp(host).start()
  assert.equal(host.state.generators.size, 0)
  assert.ok(host.logs.some(log => log.level === 'warn' && /沒有正文生成器接口/.test(log.message)))
  const status = await host.state.handlers.get('dsh-tavern-prejudge/defaults/get')({})
  assert.equal(status.available, false)
})

test('最小啟用入口：設為預設（開宿主正則）、切回原生', async () => {
  const { host } = await started(plainCard)
  const get = host.state.handlers.get('dsh-tavern-prejudge/defaults/get')
  const set = host.state.handlers.get('dsh-tavern-prejudge/defaults/set')
  assert.deepEqual(await get({}), { available: true, active: false, mode: 'host', hostRegex: false })
  assert.deepEqual(await set({ active: true }), { available: true, active: true, mode: 'plugin-direct', hostRegex: true })
  assert.equal((await set({ active: false })).active, false)
})

test('無聲明的卡：直通寫作，請求內容正確，回傳正文', async () => {
  const { host, generate } = await started(plainCard)
  const result = await generate({ materials: materials(), config: null, signal: new AbortController().signal })
  assert.deepEqual(result, { text: '她帶你走向溪邊。' })
  const call = host.state.modelCalls[0]
  assert.deepEqual(call.model, MODEL)
  assert.equal(call.purpose, 'writer')
  assert.equal(call.temperature, undefined, '預設裡有 temperature 也不帶，交給 DSH 的模型設定')
  assert.equal(call.maxTokens, undefined, '預設的最大輸出也不帶')
  assert.ok(call.system.includes('你是阿青的作者。'))
  const tail = call.messages[call.messages.length - 1].text
  assert.ok(tail.includes('【劇本與指引】\n劇本：第一幕。'), '無聲明保留劇本')
  assert.ok(tail.includes('【玩家本輪輸入】\n我去溪邊採藥。'))
  assert.equal(call.messages.map(message => message.text).join('\n').split('我去溪邊採藥。').length - 1, 1, '本輪輸入只出現一次')
  assert.ok(tail.includes('溪邊長滿青苔。'))
  assert.ok(tail.includes('目前狀態：\n地點：森林入口\n阿青.信任：40'))
  assert.ok(!tail.includes('story_choices'), '不支援前台行動選項，宿主的選項說明不收')
  assert.ok(!tail.includes('阿青信任你'), '外部插件段落預設屏蔽')
  assert.ok(!tail.includes('阻尼器判定'))
  assert.ok(host.logs.some(log => log.level === 'info' && /第 3 輪直通寫作完成/.test(log.message) && /第一次送出/.test(log.message)))
  assert.ok(host.logs.some(log => /沒有對得上本輪輸入的宿主輪號/.test(log.message)), '沒有觀察到宿主輪號時不讀請求上下文')
})

test('第二輪：快照比對斷在本輪末段', async () => {
  const { host, generate } = await started(plainCard)
  await generate({ materials: materials() })
  const next = materials({
    input: { raw: '洗手', text: '洗手' },
    history: [...materials().history, { role: 'assistant', text: '她帶你走向溪邊。', turn: 3 }, { role: 'user', text: '洗手', turn: 4 }],
  })
  host.state.games.g.turnState = { turn: 4 }
  await generate({ materials: next })
  const line = host.logs.filter(log => /直通寫作完成/.test(log.message)).pop().message
  assert.match(line, /第 4 輪/)
  assert.match(line, /快取斷在「歷史 玩家（第 3 輪）」/)
  assert.match(line, /快取斷在「歷史/)
  assert.doesNotMatch(line, /請檢查/)
})

test('聲明有錯的卡：仍然寫出正文，日誌指出錯的欄位', async () => {
  const { host, generate } = await started(brokenCard)
  const result = await generate({ materials: materials() })
  assert.equal(result.text, '她帶你走向溪邊。')
  const warn = host.logs.find(log => log.level === 'warn' && /聲明載入失敗/.test(log.message))
  assert.ok(warn)
  assert.match(warn.message, /stages\[0\]\.steps\[0\]/)
  assert.ok(host.state.modelCalls[0].messages.slice(-1)[0].text.includes('目前狀態：'), '用預設參考資料')
})

test('重生成：輪號用 getTurnState 的 turn，修改意見放進末段', async () => {
  const { host, generate } = await started(plainCard, { gameExtra: { turnState: { turn: 3 } } })
  await generate({ materials: materials({ reason: 'regenerate', guidance: '更緊張一點', history: materials().history.slice(0, 3) }) })
  assert.ok(host.state.modelCalls[0].messages.slice(-1)[0].text.includes('【修改意見】（請照這些意見重寫本輪）\n更緊張一點'))
  assert.ok(host.logs.some(log => /第 3 輪直通寫作完成.*regenerate/.test(log.message)))
})

test('預覽：寫作中推送、結束清空、選項之後不顯示', async () => {
  const { host, generate } = await started(plainCard, { llm: [{ chunks: [{ type: 'text', text: '正文。' }, { type: 'text', text: '<story_choices>{}</story_choices>' }, { type: 'finish', finishReason: 'stop' }] }] })
  const result = await generate({ materials: materials() })
  assert.equal(result.text, '正文。<story_choices>{}</story_choices>', '回傳完整原文，由宿主抽選項')
  const previews = host.state.published.filter(item => item.name === 'pj-progress')
  assert.equal(previews[0].data.phase, 'preparing')
  const writing = previews.filter(item => item.data && item.data.phase === 'writing')
  assert.ok(writing.length >= 1)
  assert.equal(previews[previews.length - 1].data, null, '結束時清空')
  assert.ok(writing.every(item => !item.data.text.includes('story_choices')))
})

test('預覽關閉：照樣推進度和字數，但不帶原文', async () => {
  const { host, generate } = await started(plainCard, { pluginData: { v: 1, settings: { display: { streamPreview: false } } } })
  await generate({ materials: materials() })
  const writing = host.state.published.filter(item => item.name === 'pj-progress' && item.data && item.data.phase === 'writing')
  assert.ok(writing.length >= 1)
  assert.ok(writing.every(item => item.data.text === null))
})

test('介面語言不影響送給模型的提示詞（M10b D4）', async () => {
  const prompts = []
  for (const language of ['hant', 'hans']) {
    const { host, generate } = await started(plainCard, { pluginData: { v: 1, settings: { display: { language } } } })
    await generate({ materials: materials() })
    assert.ok(host.state.modelCalls.length >= 1)
    prompts.push(JSON.stringify(host.state.modelCalls.map(call => [call.system, call.messages])))
  }
  assert.equal(prompts[0], prompts[1])
})

test('沒有前台模型、空回覆、模型錯誤、取消：丟給宿主', async () => {
  let ctx = await started(plainCard, { gameExtra: { foregroundModel: null } })
  await assert.rejects(ctx.generate({ materials: materials() }), error => error.code === 'PJ_MODEL_NOT_CONFIGURED')
  ctx = await started(plainCard, { llm: [{ text: '   ' }] })
  await assert.rejects(ctx.generate({ materials: materials() }), error => error.code === 'PJ_MODEL_EMPTY')
  ctx = await started(plainCard, { llm: [{ error: new PjError('PJ_MODEL_RATE_LIMIT', '限流') }] })
  await assert.rejects(ctx.generate({ materials: materials() }), error => error.code === 'PJ_MODEL_RATE_LIMIT')
  assert.ok(ctx.host.logs.some(log => log.level === 'warn' && /寫作失敗：PJ_MODEL_RATE_LIMIT/.test(log.message)))
  ctx = await started(plainCard)
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(ctx.generate({ materials: materials(), signal: controller.signal }), error => error.code === 'PJ_ABORTED')
  assert.ok(!ctx.host.logs.some(log => /寫作失敗：PJ_ABORTED/.test(log.message)), '取消不記警告')
  assert.ok(ctx.host.logs.some(log => log.level === 'info' && /輪被停止（/.test(log.message)), '停止記一行 info')
})

test('沒綁預設：只用插件寫作規範', async () => {
  const { host, generate } = await started(plainCard, { gameExtra: { preset: null } })
  await generate({ materials: materials() })
  assert.ok(host.logs.some(log => /沒有綁定酒館預設/.test(log.message)))
  assert.equal(host.state.modelCalls[0].temperature, undefined)
})

test('輪號估算與外部段落放行', () => {
  const history = [{ role: 'assistant', text: '開場', turn: 1, greeting: true }, { role: 'user', text: '走', turn: 2 }, { role: 'assistant', text: '正文', turn: 2 }]
  assert.equal(estimateTurn('normal', { turn: 3 }, history), 3, '以歷史為準，不看 turnState')
  assert.equal(estimateTurn('regenerate', { turn: 3 }, history), 3)
  assert.equal(estimateTurn('normal', { turn: 4 }, []), 4)
  assert.equal(estimateTurn('normal', null, []), null)
  assert.equal(historyWithoutInput([...history, { role: 'user', text: 'x' }]).length, 3)
  assert.equal(historyWithoutInput(history).length, 3)
  // 一般生成：宿主歷史最後是本輪輸入＋還沒寫的空白正文（帶本輪的宿主輪號）；重生成：兩者都不在
  const normal = [...history, { role: 'user', text: '打史萊姆', turn: 7 }, { role: 'assistant', text: '', turn: 7 }]
  assert.equal(historyWithoutInput(normal).length, 3, '空白正文和本輪輸入都拿掉')
  assert.equal(estimateTurn('normal', { turn: 7 }, historyWithoutInput(normal)), estimateTurn('regenerate', { turn: 7 }, historyWithoutInput(history)), '一般生成和重生成同一輪號')
  const { value } = mergeSettings({ user: { allowSections: { writer: { 'dsh-tavern-growth': 'allow' } }, sectionPlacement: { 'dsh-tavern-growth': 'preset' } } })
  const sections = readSections({ sections: game(plainCard).requestContexts[3].sections }, value)
  assert.equal(sections.outputRequirement, undefined)
  assert.deepEqual(sections.presetSections, [{ title: '【成長記錄】', text: '阿青信任你。' }])
  assert.deepEqual(sections.externalSections, [])
})

function observe(host, gameId, turn, input) {
  for (const listener of host.state.turnObservers) listener({ gameId, turn, input })
}

test('請求上下文比照 STcontext：用觀察到的宿主輪號，輸入要對得上，只用一次', async () => {
  const contexts = game(plainCard).requestContexts
  const { host, generate } = await started(plainCard, { gameExtra: { requestContexts: { 15: { ...contexts[3], turn: 15 } } } })
  assert.equal(host.state.turnObservers.length, 1, '啟動時註冊觀察')
  observe(host, 'g', 15, '我去溪邊採藥。')
  await generate({ materials: materials() })
  let line = host.logs.filter(log => /直通寫作完成/.test(log.message)).pop().message
  assert.match(line, /請求上下文用宿主第 15 輪/)
  await generate({ materials: materials() })
  line = host.logs.filter(log => /直通寫作完成/.test(log.message)).pop().message
  assert.match(line, /沒有對得上本輪輸入的宿主輪號/, '同一張票只用一次')
  observe(host, 'g', 15, '別的輸入')
  await generate({ materials: materials() })
  line = host.logs.filter(log => /直通寫作完成/.test(log.message)).pop().message
  assert.match(line, /沒有對得上本輪輸入的宿主輪號/)
})

test('請求上下文：放行的外部段落進末段；宿主自己的段落不收', async () => {
  const contexts = game(plainCard).requestContexts
  const { host, generate } = await started(plainCard, {
    gameExtra: { requestContexts: { 15: { ...contexts[3], turn: 15 } } },
    pluginData: { v: 1, settings: { allowSections: { writer: { 'dsh-tavern-growth': 'allow' } } } },
  })
  observe(host, 'g', 15, '我去溪邊採藥。')
  await generate({ materials: materials() })
  const tail = host.state.modelCalls[0].messages.slice(-1)[0].text
  assert.ok(tail.includes('【成長記錄】\n阿青信任你。'))
  assert.ok(!tail.includes('story_choices'))
  assert.ok(!tail.includes('阻尼器判定'))
})

test('請求上下文：輸入對不上就不用', async () => {
  const contexts = game(plainCard).requestContexts
  let ctx = await started(plainCard, { gameExtra: { requestContexts: { 15: { ...contexts[3], turn: 15, input: '舊的輸入' } } } })
  observe(ctx.host, 'g', 15, '我去溪邊採藥。')
  await ctx.generate({ materials: materials() })
  assert.match(ctx.host.logs.filter(log => /直通寫作完成/.test(log.message)).pop().message, /宿主第 15 輪的請求對不上本輪輸入/)
})

const ALLOW_GROWTH = { v: 1, settings: { allowSections: { writer: { 'dsh-tavern-growth': 'allow' } } } }
const REGEN = { reason: 'regenerate', history: materials().history.slice(0, 3) }
const lastTail = host => host.state.modelCalls.at(-1).messages.at(-1).text
const lastLog = host => host.logs.filter(log => /(直通寫作|裁定寫作|自然續寫.*)完成/.test(log.message)).pop().message

test('重新生成：沒有聲明的卡，先寫一輪再放行，重新生成就帶入外部段落', async () => {
  const { host, generate } = await started(plainCard, { pluginData: { v: 1, settings: { allowSections: { writer: { 'dsh-tavern-growth': 'block' } } } } })
  observe(host, 'g', 3, '我去溪邊採藥。')
  await generate({ materials: materials() })
  assert.ok(!lastTail(host).includes('阿青信任你。'), '還沒放行')
  await host.state.handlers.get('dsh-tavern-prejudge/settings/set')({ layer: 'user', gameId: 'g', path: 'allowSections.writer.dsh-tavern-growth', value: 'allow' })
  await generate({ materials: materials(REGEN) })
  assert.ok(lastTail(host).includes('阿青信任你。'))
  assert.match(lastLog(host), /外部段落沿用本輪第一次生成時讀到的/)
})

test('重新生成：重啟後向宿主找回本輪的請求，兩套輪號差幾號也行', async () => {
  const base = game(plainCard).requestContexts[3]
  for (const at of [2, 3, 6]) {
    const { host, generate } = await started(plainCard, { pluginData: ALLOW_GROWTH, gameExtra: { requestContexts: { [at]: { ...base, turn: at } } } })
    await generate({ materials: materials(REGEN) })
    assert.ok(lastTail(host).includes('阿青信任你。'), '宿主第 ' + at + ' 輪')
    assert.match(lastLog(host), new RegExp('重新讀取宿主第 ' + at + ' 輪'))
  }
})

test('重新生成：最新的請求輸入不同，就不拿更早一輪的來用', async () => {
  const base = game(plainCard).requestContexts[3]
  const { host, generate } = await started(plainCard, { pluginData: ALLOW_GROWTH, gameExtra: { requestContexts: { 3: { ...base, turn: 3 }, 4: { ...base, turn: 4, input: '別的輸入' } } } })
  await generate({ materials: materials(REGEN) })
  assert.ok(!lastTail(host).includes('阿青信任你。'))
  assert.match(lastLog(host), /宿主第 4 輪的請求對不上本輪輸入/)
})

test('重新生成：輸入改過、或換了一輪，不沿用記憶體裡的段落', async () => {
  const { host, generate } = await started(plainCard, { pluginData: ALLOW_GROWTH })
  observe(host, 'g', 3, '我去溪邊採藥。')
  await generate({ materials: materials() })
  await generate({ materials: materials({ ...REGEN, input: { raw: '我回家。', text: '我回家。' } }) })
  assert.ok(!lastTail(host).includes('阿青信任你。'))
})

test('重新生成：有聲明的卡重新裁定時（上次裁定失敗）也帶入外部段落', async () => {
  const { host, generate } = await started(forest, { pluginData: ALLOW_GROWTH, llm: [{ text: '不是答案' }] })
  observe(host, 'g', 3, '我去溪邊採藥。')
  await generate({ materials: materials() }).catch(() => {})
  await generate({ materials: materials(REGEN) }).catch(() => {})
  assert.doesNotMatch(lastLog(host), /沿用本輪裁定（/)
  assert.ok(lastTail(host).includes('阿青信任你。'))
})

test('預設條目開關套用到寫作請求', async () => {
  const { host, generate } = await started(plainCard, { pluginData: { v: 1, settings: { presetEntries: { 'jb#1': false } } } })
  await generate({ materials: materials() })
  assert.ok(!host.state.modelCalls[0].messages.slice(-1)[0].text.includes('請用繁體中文。'))
})

test('分卷：③ 前情放上一輪以前存下的卷；歷史窗口從卷之後的正文開始', async () => {
  const timeline = { 1: { textVersion: 'v1' }, 2: { textVersion: 'v2', outputs: { 'story-volumes': { v: 1, coveredTo: 1, nextNo: 2, overview: null, volumes: [{ no: 1, from: 1, to: 1, layers: 1, text: '霧中出發。' }] } } } }
  const { host, generate } = await started(plainCard, { gameExtra: { timeline } })
  await generate({ materials: materials(), config: {} })
  const call = host.state.modelCalls.at(-1)
  const texts = call.messages.map(message => message.text)
  assert.match(texts[2], /【前情】以下是較早劇情的摘要/)
  assert.match(texts[2], /【第 1 卷（第 1～1 輪）】\n霧中出發。/)
  // 第 1 輪（開場白）和它後面的玩家輸入已壓進卷，窗口從第 2 輪的正文開始
  assert.equal(call.messages[3].role, 'assistant')
  assert.match(texts[3], /阿青點頭。/)
  assert.ok(!texts.some(text => text.includes('清晨的霧還沒散。')))
})

test('分卷：還沒有卷時 ③ 前情用固定文字，窗口是完整歷史', async () => {
  const { host, generate } = await started(plainCard)
  await generate({ materials: materials(), config: {} })
  const call = host.state.modelCalls.at(-1)
  assert.equal(call.messages[2].text, mergeSettings({}).value.texts.writer.prologue)
  assert.match(call.messages[3].text, /清晨的霧還沒散。/)
  // ④ 本輪末段固定以【本輪寫作】開頭（設計 §6.2）
  assert.match(call.messages.at(-1).text, /^【本輪寫作】以上是到目前為止的劇情。/)
})

test('推理模型：先思考時進度標 thinking；輸出到上限保留已寫的字；上限用完還沒寫出字給清楚的錯誤', async () => {
  let ctx = await started(plainCard, { llm: [{ chunks: [{ type: 'reasoning', text: '想一下' }, { type: 'text', text: '半段正文' }, { type: 'finish', finishReason: 'length' }] }] })
  const result = await ctx.generate({ materials: materials() })
  assert.equal(result.text, '半段正文')
  const writing = ctx.host.state.published.filter(item => item.name === 'pj-progress' && item.data && item.data.phase === 'writing')
  assert.ok(writing.some(item => item.data.thinking === true && item.data.chars === 0), '思考中、還沒有字')
  assert.ok(writing.some(item => item.data.thinking === false && item.data.chars > 0), '開始寫字後不再標思考中')
  assert.ok(ctx.host.logs.some(log => /輸出到達上限被截斷/.test(log.message)))
  ctx = await started(plainCard, { llm: [{ chunks: [{ type: 'reasoning', text: '想很久' }, { type: 'finish', finishReason: 'length' }] }] })
  await assert.rejects(ctx.generate({ materials: materials() }), error => error.code === 'PJ_MODEL_EMPTY' && /輸出上限用完了還沒寫出正文/.test(error.message))
})

test('卡片工作台：登記 Skill 目錄和「檢查聲明」工具（只給工作台）', async () => {
  const host = createFakeHost({ games: { g: game(plainCard) } })
  await createApp(host, { skillDir: '/plugins/p/skills' }).start()
  assert.deepEqual(host.state.skillSources, [{ dir: '/plugins/p/skills', role: 'card' }])
  const tool = host.state.tools.get('prejudge_check_declaration')
  assert.deepEqual(tool.modes, ['card'])
  assert.deepEqual(tool.parameters.required, ['text'])
  assert.match(await tool.execute({ text: JSON.stringify({ format: 'dsh-prejudge', version: 1, stages: [] }) }), /^檢查通過/)
  assert.match(await tool.execute({ text: '{' }), /檢查沒通過/)
  assert.match(await tool.execute({}), /text 參數/)
  assert.ok(!host.logs.some(log => log.level === 'warn' && /卡片工作台/.test(log.message)))
  // 宿主沒有這些接口：只提醒
  const old = createFakeHost({ games: { g: game(plainCard) }, capabilities: { bodyGeneration: true, bodyGenerationDefaults: true, tools: false } })
  const result = await createApp(old, { skillDir: '/x' }).start()
  assert.equal(result.ok, true)
  assert.ok(old.logs.some(log => log.level === 'warn' && /卡片工作台的Skill和「檢查聲明」工具沒有登記成功/.test(log.message)))
})

test('放行表一直列出已知插件（舞台、成長記錄、指引）；偵測到的其他插件排在後面', async () => {
  const { host } = await started(plainCard)
  const read = await host.state.handlers.get('dsh-tavern-prejudge/settings')({ gameId: 'g' })
  assert.deepEqual(read.plugins.slice(0, 3), ['dsh-tavern:stage', 'dsh-tavern-growth', 'tavern:guide'])
})

// ---- 其他插件的內容：每個插件有沒有帶入、為什麼（待修清單 5） ----

const lastRequest = host => host.state.handlers.get('dsh-tavern-prejudge/last-request')({ gameId: 'g' })
const rowOf = async (host, id = 'dsh-tavern-growth', target = 'writer') => (await lastRequest(host)).external[target].find(row => row.id === id)

test('其他插件的內容：預設帶入成長記錄；屏蔽後標出哪一層，並標還沒套用', async () => {
  const { host, generate } = await started(plainCard)
  observe(host, 'g', 3, '我去溪邊採藥。')
  await generate({ materials: materials() })
  assert.ok(lastTail(host).includes('【成長記錄】\n阿青信任你。'))
  assert.deepEqual(await rowOf(host), { id: 'dsh-tavern-growth', name: '成長記錄', state: 'included', chars: 6, preset: false })
  await host.state.handlers.get('dsh-tavern-prejudge/settings/set')({ layer: 'game', gameId: 'g', path: 'allowSections.writer.dsh-tavern-growth', value: 'block' })
  assert.equal((await rowOf(host)).state, 'included', '頁面仍是上一次送出的')
  assert.equal((await rowOf(host)).pending, 'block')
  await generate({ materials: materials(REGEN) })
  assert.deepEqual(await rowOf(host), { id: 'dsh-tavern-growth', name: '成長記錄', state: 'blocked', layer: 'game' })
})

test('其他插件的內容：沒送、讀不到、對不上各有不同的說明', async () => {
  let ctx = await started(plainCard, { gameExtra: { requestContexts: { 3: { turn: 3, input: '我去溪邊採藥。', sections: [] } } } })
  observe(ctx.host, 'g', 3, '我去溪邊採藥。')
  await ctx.generate({ materials: materials() })
  assert.equal((await rowOf(ctx.host)).state, 'none')
  ctx = await started(plainCard)
  await ctx.generate({ materials: materials() })
  assert.deepEqual([(await rowOf(ctx.host)).state, (await rowOf(ctx.host)).reason], ['unread', 'normal'])
  ctx = await started(plainCard, { gameExtra: { requestContexts: {} } })
  await ctx.generate({ materials: materials(REGEN) })
  assert.equal((await rowOf(ctx.host)).reason, 'missing')
  ctx = await started(plainCard)
  await ctx.generate({ materials: materials({ ...REGEN, input: { raw: '我回家。', text: '我回家。' } }) })
  assert.equal((await rowOf(ctx.host)).reason, 'input')
  ctx = await started(plainCard)
  ctx.host.getRequestContext = async () => { throw new PjError('PJ_INTERNAL', '壞了') }
  await ctx.generate({ materials: materials(REGEN) })
  assert.equal((await rowOf(ctx.host)).reason, 'error')
  observe(ctx.host, 'g', 3, '我去溪邊採藥。')
  await ctx.generate({ materials: materials() })
  assert.equal((await rowOf(ctx.host)).reason, 'error')
})

test('其他插件的內容：沒有聲明時指引照原生帶入，不看放行；舞台不列', async () => {
  const guide = { id: 'guide', kind: 'guide', text: '讓雨下大。' }
  const { host, generate } = await started(plainCard)
  await generate({ materials: materials({ context: [...materials().context, guide] }) })
  assert.equal((await rowOf(host, 'tavern:guide')).state, 'included')
  assert.equal(await rowOf(host, 'dsh-tavern:stage'), undefined)
  const ruled = await started(forest)
  await ruled.generate({ materials: materials({ context: [...materials().context, guide] }) })
  assert.deepEqual(await rowOf(ruled.host, 'tavern:guide'), { id: 'tavern:guide', name: '指引（宿主 Guide）', state: 'blocked', layer: 'builtin' })
})

/** forest-herbs 改成引用成長記錄：大綱、潤飾材料各一種，寫作和潤飾都擋下。 */
const quoting = change => {
  const card = structuredClone(forest)
  const declaration = card.extensions['dsh.prejudge']
  declaration.materials = { 成長: { from: 'plugin', plugin: 'dsh-tavern-growth' } }
  declaration.allowSections = { writer: { 'dsh-tavern-growth': 'block' }, polish: { 'dsh-tavern-growth': 'block' } }
  change(declaration)
  return card
}
const run = async (card, extra = {}) => {
  const ctx = await started(card)
  observe(ctx.host, 'g', 3, '我去溪邊採藥。')
  await ctx.generate({ materials: materials({ state: { messageVariables: { stat_data: { 地點: {} } } }, ...extra }) })
  return ctx.host
}

test('其他插件的內容：擋下寫作，但卡片的大綱引用了它，要註明', async () => {
  const host = await run(quoting(d => { d.stages = [{ id: 'p', type: 'program', steps: [{ event: '走' }] }]; delete d.frontstage; delete d.polish; d.outline = { template: '大綱 @[材料:成長]' } }))
  assert.ok(lastTail(host).includes('大綱 阿青信任你。'), lastTail(host))
  assert.deepEqual(await rowOf(host), { id: 'dsh-tavern-growth', name: '成長記錄', state: 'blocked', layer: 'card', inOutline: true })
})

test('放行：潤飾材料和指引引用插件時看「潤飾」那一欄，不看判定', async () => {
  const make = allow => quoting(d => { d.stages = [{ id: 'p', type: 'program', steps: [{ event: '走' }] }]; delete d.frontstage; delete d.outline; d.allowSections.polish['dsh-tavern-growth'] = allow; d.polish = { enabled: true, context: ['成長'], guide: '照著寫' } })
  const polishText = host => JSON.stringify(host.state.modelCalls.filter(call => call.purpose === 'polish').map(call => call.messages))
  const blocked = await run(make('block'))
  assert.ok(!polishText(blocked).includes('阿青信任你。'))
  assert.equal((await rowOf(blocked, 'dsh-tavern-growth', 'polish')).state, 'blocked')
  const allowed = await run(make('allow'))
  assert.ok(polishText(allowed).includes('阿青信任你。'))
  assert.equal((await rowOf(allowed, 'dsh-tavern-growth', 'polish')).state, 'included')
})

test('其他插件的內容：規則要 MVU、這局沒有時，沒改過設定就不標「還沒套用」', async () => {
  const card = structuredClone(forest)
  card.extensions['dsh.prejudge'].allowSections = { writer: { 'dsh-tavern-growth': 'block' } }
  const host = await run(card, { state: { variables: null, messageVariables: null } })
  const row = await rowOf(host)
  assert.equal(row.state, 'included')
  assert.equal(row.pending, undefined)
})

test('其他插件的內容：本輪讀取出錯、只讀到前一輪時，原因是出錯不是輸入對不上', async () => {
  const { host, generate } = await started(plainCard)
  host.getRequestContext = async ({ turn }) => {
    if (turn === 3) throw new PjError('PJ_INTERNAL', '壞了')
    return turn === 2 ? { turn: 2, input: '走吧。', sections: [] } : null
  }
  await generate({ materials: materials(REGEN) })
  assert.equal((await rowOf(host)).reason, 'error')
})
