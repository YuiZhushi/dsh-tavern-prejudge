// M2 新增的 host 方法：同一套行為測試對假 host 和「真 host＋假 ctx.tavern＋假 llm」各跑一遍（架構.md §7.2）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHost, toHostFailure, mapModelError } from '../../lib/host/index.js'
import { PjError } from '../../lib/core/errors.js'
import { createFakeTavern, createFakeLlm } from '../fakes/tavern.js'
import { createFakeHost } from '../fakes/host.js'

const silent = { info() {}, warn() {}, error() {} }
const MODEL = { provider: 'p', model: 'm' }

const games = {
  g1: {
    cardId: 'c1',
    card: { name: '測試', extensions: { dsh_tavern: { mvuVisibility: { '/阿青/好感': { mode: 'masked' } } } } },
    turnState: { turn: 5, textVersion: 'v5' },
    requestContexts: { 6: { turn: 6, input: '你好', sections: [{ slot: 'writingRules', origin: 'plugin', plugin: 'x', name: 'y', text: '段落' }] } },
    preset: { id: 'p1', name: '預設', revision: 'r1', text: '{"prompts":[]}' },
    foregroundModel: MODEL,
  },
  g2: { cardId: 'c2', card: { name: '沒綁預設', extensions: {} }, preset: null, foregroundModel: null },
}

function variants(llm) {
  return [
    ['假 host', () => createFakeHost({ games, llm })],
    ['真 host＋假 ctx.tavern', () => {
      const tavern = createFakeTavern({ games })
      return createHost(tavern, { logger: silent, llm: createFakeLlm(llm.map(item => item.error ? item : { text: item.text })) })
    }],
  ]
}

async function collect(iterable) {
  const out = []
  for await (const chunk of iterable) out.push(chunk)
  return out
}

for (const [label, make] of variants([{ text: '她推開門。' }, { error: new PjError('PJ_MODEL_RATE_LIMIT', '限流') }])) {
  test(label + '：隱藏屬性規則和能力', async () => {
    const host = make()
    const read = await host.readCardDeclaration({ gameId: 'g1' })
    assert.deepEqual(read.mvuVisibility, { '/阿青/好感': { mode: 'masked' } })
    const caps = host.capabilities()
    assert.equal(caps.bodyGeneration, true)
    assert.equal(caps.bodyGenerationDefaults, true)
    // 診斷資訊用（M9a）：接口版本和能力標記
    assert.equal(caps.apiVersion, 8)
    assert.ok(caps.flags.includes('bodyGeneration') && caps.flags.includes('regenerateTurn'))
    // 宿主沒有阻尼器設定接口：available 是 false
    assert.deepEqual(await host.damperEnabled(), { available: false, enabled: false })
  })

  test(label + '：輪狀態、外部段落、預設、前台模型', async () => {
    const host = make()
    assert.equal((await host.getTurnState({ gameId: 'g1' })).turn, 5)
    assert.equal((await host.getRequestContext({ gameId: 'g1', turn: 6 })).sections.length, 1)
    assert.equal(await host.getRequestContext({ gameId: 'g1', turn: 7 }), null)
    assert.equal(await host.getRequestContext({ gameId: 'g1', turn: null }), null)
    assert.equal((await host.readGenerationPreset({ gameId: 'g1' })).name, '預設')
    assert.equal(await host.readGenerationPreset({ gameId: 'g2' }), null, '沒綁預設是 null，不是錯誤')
    assert.deepEqual(await host.foregroundModel({ gameId: 'g1' }), MODEL)
    assert.equal(await host.foregroundModel({ gameId: 'g2' }), null)
  })

  test(label + '：預設正文生成器設定', async () => {
    const host = make()
    host.registerBodyGenerator({ name: 'writer', title: 't', generate: async () => ({ text: 'x' }) })
    assert.equal((await host.getBodyGenerationDefaults({ name: 'writer' })).mode, 'host')
    const on = await host.setBodyGenerationDefaults({ name: 'writer', mode: 'plugin-direct', hostRegex: true })
    assert.deepEqual(on, { mode: 'plugin-direct', hostRegex: true })
    const off = await host.setBodyGenerationDefaults({ name: 'writer', mode: 'host', hostRegex: true })
    assert.equal(off.mode, 'host', '切回宿主時 hostRegex 不送出，不會被宿主拒絕')
  })

  test(label + '：串流模型與錯誤', async () => {
    const host = make()
    const chunks = await collect(host.streamModel({ gameId: 'g1', model: MODEL, system: 's', messages: [{ role: 'user', text: 'hi' }], purpose: 'writer' }))
    assert.equal(chunks.filter(chunk => chunk.type === 'text').map(chunk => chunk.text).join(''), '她推開門。')
    assert.equal(chunks[chunks.length - 1].type, 'finish')
    await assert.rejects(collect(host.streamModel({ gameId: 'g1', model: MODEL, system: 's', messages: [{ role: 'user', text: 'hi' }], purpose: 'writer' })), error => error.code === 'PJ_MODEL_RATE_LIMIT')
    await assert.rejects(collect(host.streamModel({ gameId: 'g1', model: null, system: '', messages: [], purpose: 'writer' })), error => error.code === 'PJ_MODEL_NOT_CONFIGURED')
  })
}

test('真 host：llm 請求帶插件前綴的 sessionId、purpose、DSH 訊息格式', async () => {
  const llm = createFakeLlm([{ text: 'ok' }])
  const host = createHost(createFakeTavern({ games }), { logger: silent, llm })
  await collect(host.streamModel({ gameId: 'g1', model: { ...MODEL, reasoningEffort: 'low' }, system: 'S', messages: [{ role: 'user', text: 'U' }, { role: 'assistant', text: 'A' }], maxTokens: 500, temperature: 0.7, purpose: 'writer' }))
  const call = llm.calls[0]
  assert.equal(call.sessionId, 'dsh-tavern-prejudge:g1')
  assert.equal(call.purpose, 'dsh-tavern-prejudge:writer')
  assert.equal(call.reasoningEffort, 'low')
  assert.equal(call.maxTokens, 500)
  assert.equal(call.temperature, 0.7)
  assert.deepEqual(call.messages.map(message => [message.role, message.content[0].text]), [['user', 'U'], ['assistant', 'A']])
})

test('真 host：沒有正常結束、安全攔截、取消', async () => {
  const truncated = createFakeLlm([{ chunks: [{ type: 'text-delta', text: '半段' }] }])
  let host = createHost(createFakeTavern({ games }), { logger: silent, llm: truncated })
  await assert.rejects(collect(host.streamModel({ gameId: 'g1', model: MODEL, messages: [{ role: 'user', text: 'x' }], purpose: 'writer' })), error => error.code === 'PJ_MODEL_NETWORK' && error.detail.finishReason === 'interrupted')
  const blocked = createFakeLlm([{ chunks: [{ type: 'finish', reason: { kind: 'content-filter', failure: { code: 'SAFETY' } } }] }])
  host = createHost(createFakeTavern({ games }), { logger: silent, llm: blocked })
  await assert.rejects(collect(host.streamModel({ gameId: 'g1', model: MODEL, messages: [{ role: 'user', text: 'x' }], purpose: 'writer' })), error => error.code === 'PJ_MODEL_SAFETY')
  const controller = new AbortController()
  controller.abort()
  host = createHost(createFakeTavern({ games }), { logger: silent, llm: createFakeLlm([{ text: '很長的正文' }]) })
  await assert.rejects(collect(host.streamModel({ gameId: 'g1', model: MODEL, messages: [{ role: 'user', text: 'x' }], purpose: 'writer', signal: controller.signal })), error => error.code === 'PJ_ABORTED')
})

test('真 host：max-tokens 當截斷，回 finish length、保留文字', async () => {
  const llm = createFakeLlm([{ chunks: [{ type: 'text-delta', text: '半段' }, { type: 'finish', reason: { kind: 'max-tokens' } }] }])
  const host = createHost(createFakeTavern({ games }), { logger: silent, llm })
  const chunks = await collect(host.streamModel({ gameId: 'g1', model: MODEL, messages: [{ role: 'user', text: 'x' }], purpose: 'writer' }))
  assert.deepEqual(chunks.map(chunk => chunk.type + ':' + (chunk.text || chunk.finishReason)), ['text:半段', 'finish:length'])
})

test('模型錯誤分類', () => {
  assert.equal(mapModelError(Object.assign(new Error('x'), { status: 429 })).code, 'PJ_MODEL_RATE_LIMIT')
  assert.equal(mapModelError(Object.assign(new Error('Invalid API key'), {})).code, 'PJ_MODEL_AUTH')
  assert.equal(mapModelError(new Error('ECONNRESET')).code, 'PJ_MODEL_NETWORK')
})

test('真 host：生成器丟出的錯誤轉成宿主的失敗格式', async () => {
  const tavern = createFakeTavern({ games })
  const host = createHost(tavern, { logger: silent })
  host.registerBodyGenerator({ name: 'writer', title: 't', generate: async () => { throw new PjError('PJ_MODEL_SAFETY', '被擋', { stage: 'model:writer', detail: { finishReason: 'content-filter', blockReason: '有 空 白', httpStatus: 400, secret: 'x' } }) } })
  const spec = tavern.state.generators.get('writer')
  await assert.rejects(spec.generate({ materials: {} }), error => {
    assert.equal(error.code, 'PJ_MODEL_SAFETY')
    assert.equal(error.stage, 'model:writer')
    assert.deepEqual(error.details, { httpStatus: 400, finishReason: 'content-filter' }, '不合格式的 blockReason 和其他欄位都不帶')
    return true
  })
  const plain = toHostFailure(new Error('boom'))
  assert.equal(plain.code, 'PJ_INTERNAL')
  assert.equal(plain.message, '插件內部錯誤')
})

test('真 host：handle 自動加插件前綴，錯誤帶錯誤碼', async () => {
  const tavern = createFakeTavern({ games })
  const host = createHost(tavern, { logger: silent })
  host.handle('defaults/get', async () => { throw new PjError('PJ_STALE', '舊了') })
  const handler = tavern.state.handlers.get('dsh-tavern-prejudge/defaults/get')
  await assert.rejects(handler({}), error => error.code === 'PJ_STALE' && error.message === '舊了')
})

test('真 host：publishState 失敗只記日誌', async () => {
  const warnings = []
  const host = createHost(createFakeTavern({ games }), { logger: { info() {}, warn: (...args) => warnings.push(args.join(' ')), error() {} } })
  await host.publishState({ gameId: 'nope', name: 'preview', data: { a: 1 } })
  assert.ok(warnings.some(line => /publishState 失敗/.test(line)))
})

test('真 host：observeTurns 註冊一段永遠回空字串的 turnSection', () => {
  const tavern = createFakeTavern({ games })
  const host = createHost(tavern, { logger: silent })
  const seen = []
  assert.equal(host.observeTurns(args => seen.push(args)), true)
  const spec = tavern.state.turnSections[0]
  assert.equal(spec.name, 'turn-observer')
  assert.equal(spec.text({ gameId: 'g1', turn: 7, input: '嗨', signal: null }), '')
  assert.deepEqual(seen, [{ gameId: 'g1', turn: 7, input: '嗨' }])
  const throwing = createHost(createFakeTavern({ games }), { logger: silent })
  throwing.observeTurns(() => { throw new Error('x') })
  assert.doesNotThrow(() => throwing.observeTurns)
  const bare = createHost({ apiVersion: 8 }, { logger: silent })
  assert.equal(bare.observeTurns(() => {}), false)
})

test('真 host：推理強度清單（resolveModelInfo），沒有這個方法時 available false', async () => {
  const llm = { ...createFakeLlm([]), resolveModelInfo: async (provider, model) => ({ reasoning: { efforts: [{ id: 'high', name: '高' }, { id: '' }, null] }, provider, model }) }
  let host = createHost(createFakeTavern({ games }), { logger: silent, llm })
  assert.deepEqual(await host.modelReasoning({ provider: 'p', model: 'm' }), { available: true, efforts: [{ id: 'high', name: '高' }] })
  host = createHost(createFakeTavern({ games }), { logger: silent, llm: createFakeLlm([]) })
  assert.deepEqual(await host.modelReasoning({ provider: 'p', model: 'm' }), { available: false, efforts: [] })
  host = createHost(createFakeTavern({ games }), { logger: silent, llm: { ...createFakeLlm([]), resolveModelInfo: async () => { throw new Error('壞了') } } })
  await assert.rejects(host.modelReasoning({ provider: 'p', model: 'm' }), error => error.code === 'PJ_INTERNAL' && /壞了/.test(error.message))
})

// M9a：敘事阻尼器開關（只讀 config.enabled）
for (const [label, make] of [
  ['假 host', damper => createFakeHost({ games, damper })],
  ['真 host＋假 ctx.tavern', damper => createHost(createFakeTavern({ games, damper, capabilities: { bodyGeneration: 1, bodyGenerationDefaults: 1, damperSettings: 1 } }), { logger: silent })],
]) {
  test(label + '：阻尼器開關', async () => {
    assert.deepEqual(await make({ enabled: true, mode: 'strict' }).damperEnabled(), { available: true, enabled: true })
    assert.deepEqual(await make({ enabled: false }).damperEnabled(), { available: true, enabled: false })
  })
}
