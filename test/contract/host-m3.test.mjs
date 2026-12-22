// M3 新增的 host 方法：同一套行為測試對假 host 和「真 host＋假 ctx.tavern＋假 llm」各跑一遍（架構.md §7.2）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHost } from '../../lib/host/index.js'
import { createFakeTavern, createFakeLlm } from '../fakes/tavern.js'
import { createFakeHost } from '../fakes/host.js'

const silent = { info() {}, warn() {}, error() {} }
const MODEL = { provider: 'p', model: 'm' }
const ENTRIES = [
  { title: '[裁定]地點·溪邊', keys: ['溪邊'], enabled: false, constant: false, content: '溪水冰涼。' },
  { title: '森林', keys: [], enabled: true, constant: true, content: '森林不大。' },
]

const games = {
  g1: {
    cardId: 'c1',
    card: { name: '本局快照', description: '舊的描述', extensions: {} },
    cardRaw: { spec: 'chara_card_v3', data: { name: '卡庫', description: '新的描述', personality: '冷淡', scenario: '森林' } },
    backgroundModel: { provider: 'bg', model: 'cheap' },
    foregroundModel: MODEL,
    playMaterial: { worldbookEntries: ENTRIES },
  },
  g2: { cardId: 'c2', card: { name: '只有快照', description: '快照描述', extensions: {} }, foregroundModel: null },
}

const ARGS = '{"action":{"answer":"gather"}}'

function variants() {
  return [
    ['假 host', () => createFakeHost({ games, llm: [{ tool: JSON.parse(ARGS) }] })],
    ['真 host＋假 ctx.tavern', () => {
      const tavern = createFakeTavern({ games })
      // 真的 DSH llm：工具參數分段送（tool-call-delta），block-end 再給一次完整的
      const llm = createFakeLlm([{ chunks: [
        { type: 'text-delta', index: 0, text: '好的' },
        { type: 'tool-call-delta', index: 1, name: 'submit_answers', argumentsDelta: ARGS.slice(0, 10) },
        { type: 'tool-call-delta', index: 1, argumentsDelta: ARGS.slice(10) },
        { type: 'block-end', index: 1, block: { type: 'tool-call', name: 'submit_answers', arguments: JSON.parse(ARGS) } },
        { type: 'finish', reason: { kind: 'stop' } },
      ] }])
      return { host: createHost(tavern, { logger: silent, llm }), llm }
    }],
  ]
}

async function collect(iterable) {
  const out = []
  for await (const chunk of iterable) out.push(chunk)
  return out
}

for (const [label, make] of variants()) {
  const build = () => { const made = make(); return made.host ? made : { host: made, llm: null } }

  test(label + '：後台模型、世界書條目（含停用的）', async () => {
    const { host } = build()
    assert.deepEqual(await host.backgroundModel({ gameId: 'g1' }), { provider: 'bg', model: 'cheap' })
    assert.equal(await host.backgroundModel({ gameId: 'g2' }), null)
    const play = await host.readPlayMaterial({ gameId: 'g1' })
    assert.deepEqual(play.worldbookEntries.map(entry => [entry.title, entry.enabled]), [['[裁定]地點·溪邊', false], ['森林', true]])
    assert.equal(await host.readPlayMaterial({ gameId: 'g2' }), null)
  })

  test(label + '：card 材料讀卡庫最新版，讀不到退回本局快照', async () => {
    const { host } = build()
    assert.deepEqual(await host.readCardProfile({ gameId: 'g1' }), { description: '新的描述', personality: '冷淡', scenario: '森林' })
    assert.equal((await host.readCardProfile({ gameId: 'g2' })).description, '快照描述')
  })

  test(label + '：帶工具呼叫模型，工具參數整份回來一次', async () => {
    const { host, llm } = build()
    const tool = { name: 'submit_answers', description: 'd', parameters: { type: 'object', properties: {} } }
    const chunks = await collect(host.streamModel({ gameId: 'g1', model: MODEL, system: 's', messages: [{ role: 'user', text: 'q' }], tools: [tool], purpose: 'judge' }))
    const calls = chunks.filter(chunk => chunk.type === 'tool-call')
    assert.equal(calls.length, 1)
    assert.deepEqual(JSON.parse(calls[0].arguments), JSON.parse(ARGS))
    assert.equal(calls[0].name, 'submit_answers')
    if (llm) {
      assert.deepEqual(llm.calls[0].tools, [tool])
      assert.equal(llm.calls[0].purpose, 'dsh-tavern-prejudge:judge')
    }
  })
}

test('真 host：只有 tool-call-delta、沒有 block-end 時，finish 前把累積的參數交出', async () => {
  const tavern = createFakeTavern({ games })
  const llm = createFakeLlm([{ chunks: [
    { type: 'tool-call-delta', index: 0, name: 'submit_answers', argumentsDelta: '{"a":' },
    { type: 'tool-call-delta', index: 0, argumentsDelta: '1}' },
    { type: 'finish', reason: { kind: 'stop' } },
  ] }])
  const host = createHost(tavern, { logger: silent, llm })
  const chunks = await collect(host.streamModel({ gameId: 'g1', model: MODEL, system: 's', messages: [{ role: 'user', text: 'q' }], tools: [], purpose: 'judge' }))
  assert.deepEqual(chunks.filter(chunk => chunk.type === 'tool-call').map(chunk => chunk.arguments), ['{"a":1}'])
  assert.equal(chunks[chunks.length - 1].type, 'finish')
})
