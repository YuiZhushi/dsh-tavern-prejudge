// M7：三層設定、本局副本、直通開關（設計.md §9.1、§9.3，介面.md §8.2、§8.3.3）。
// 架構.md §7.6 M7 清單「不在 DSH 測、由自動測試涵蓋」的項目也在這裡。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { readInitvar } from '../../lib/core/declaration.js'
import { setAt, clearAt, historyProblem, pluginMaterials } from '../../lib/app/config.js'
import { rulesOf, rulesHash, makeCopy } from '../../lib/core/rules.js'
import { createFakeHost } from '../fakes/host.js'

const card = name => JSON.parse(readFileSync(new URL('../cards/' + name + '.card.json', import.meta.url), 'utf8')).data
const forest = card('forest-herbs')
const plain = card('forest-herbs-plain')
const STAT = readInitvar(forest).value.stat_data || readInitvar(forest).value
const MODEL = { provider: 'p', model: 'm' }
const GREETING = { role: 'assistant', text: '清晨的霧還沒散。', turn: 1, greeting: true }
const CATALOG = [{ provider: 'p', providerName: '供應商', models: [{ id: 'm', name: '模型' }, { id: 'cheap', name: '便宜' }] }]

function makeHost({ snapshot = forest, library = forest, data = null, preset = null } = {}) {
  return createFakeHost({
    games: { g: {
      cardId: 'c', card: structuredClone(snapshot), ...(library ? { cardRaw: { data: structuredClone(library) }, cardRevision: 5 } : {}),
      turnState: { turn: 1 }, foregroundModel: MODEL, backgroundModel: MODEL, modelCatalog: CATALOG, preset, playMaterial: { worldbookEntries: [] }, data,
      timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(STAT) } } },
    } },
    llm: [],
  })
}

async function boot(host) {
  const app = createApp(host)
  await app.start()
  const call = (name, args) => host.state.handlers.get('dsh-tavern-prejudge/' + name)(args)
  return { app, call, generate: args => host.state.generators.get('writer').generate(args) }
}

function materials(input) {
  return {
    schemaVersion: 1, gameId: 'g', operationId: 'op', reason: 'normal',
    input: { raw: input, text: input },
    history: [GREETING, { role: 'user', text: input }, { role: 'assistant', text: '', turn: 99 }],
    context: [], state: { messageVariables: { stat_data: structuredClone(STAT) } }, identities: {},
  }
}

test('路徑工具：setAt 建中間層；clearAt 刪掉變空的上層', () => {
  const value = setAt({}, ['texts', 'writer', 'lead'], '新')
  assert.deepEqual(value, { texts: { writer: { lead: '新' } } })
  assert.deepEqual(clearAt(value, ['texts', 'writer', 'lead']), {})
  assert.deepEqual(clearAt({ a: { b: 1, c: 2 } }, ['a', 'b']), { a: { c: 2 } })
})

test('歷史壓縮：保留 < 下限 < 上限', () => {
  assert.equal(historyProblem({ keep: 1000, low: 2000, high: 3000 }), null)
  assert.match(historyProblem({ keep: 2000, low: 2000, high: 3000 }), /保留原文要小於防抖下限/)
  assert.match(historyProblem({ keep: 1000, low: 3000, high: 3000 }), /防抖下限要小於強制上限/)
})

test('本局副本只複製規則：texts、allowSections、sectionPlacement、polish.enabled 不複製', () => {
  const declaration = { version: 1, stages: [], texts: { writer: { lead: 'x' } }, allowSections: { writer: {} }, sectionPlacement: {}, polish: { enabled: true, guide: '潤' } }
  assert.deepEqual(rulesOf(declaration), { version: 1, stages: [], polish: { guide: '潤' } })
  // 只改卡片層設定不算規則改過
  assert.equal(rulesHash(declaration), rulesHash({ ...declaration, texts: { writer: { lead: 'y' } } }))
  assert.notEqual(rulesHash(declaration), rulesHash({ ...declaration, stages: [{ id: 'a' }] }))
  assert.equal(makeCopy(declaration, { turn: 3, now: 7 }).turn, 3)
})

test('聲明讀卡庫最新版：快照沒有聲明、卡庫有，照樣裁定', async () => {
  const host = makeHost({ snapshot: plain, library: forest })
  const { call } = await boot(host)
  const status = await call('status', { gameId: 'g' })
  assert.equal(status.mode, 'active')
  assert.equal(status.source, 'card')
})

test('本局層：改 ① 前置引導詞，下一輪寫作請求用本局的；清除後回到下一層', async () => {
  const host = makeHost({ library: plain, snapshot: plain })
  const { call, generate } = await boot(host)
  await call('settings/set', { layer: 'game', gameId: 'g', path: 'texts.writer.lead', value: '本局的引導詞' })
  assert.equal(host.state.games.g.data.settings.texts.writer.lead, '本局的引導詞')
  const query = await call('settings', { gameId: 'g' })
  assert.equal(query.sources['texts.writer.lead'], 'game')
  host.state.modelCalls.length = 0
  host.state.llmScript = null
  await generate({ materials: materials('前進') }).catch(() => {})
  const writer = host.state.modelCalls.find(item => item.purpose === 'writer')
  assert.ok(writer, '有寫作請求')
  assert.equal(writer.messages[0].text, '本局的引導詞')
  await call('settings/set', { layer: 'game', gameId: 'g', path: 'texts.writer.lead', clear: true })
  assert.equal(host.state.games.g.data.settings, undefined, '這一層沒有東西時拿掉 settings')
  assert.equal((await call('settings', { gameId: 'g' })).sources['texts.writer.lead'], 'builtin')
})

test('驗證：不合法的值、不能在這一層設的鍵、歷史壓縮順序不對都不存', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  await assert.rejects(call('settings/set', { layer: 'game', gameId: 'g', path: 'timeouts.polish', value: 9999 }), error => error.code === 'PJ_SETTING_INVALID')
  await assert.rejects(call('settings/set', { layer: 'card', gameId: 'g', path: 'models.judge', value: MODEL }), error => error.code === 'PJ_SETTING_INVALID')
  await assert.rejects(call('settings/set', { layer: 'card', gameId: 'g', path: 'texts.writer.system', value: '不行' }), error => error.code === 'PJ_SETTING_INVALID')
  await assert.rejects(call('settings/set', { layer: 'game', gameId: 'g', path: 'history.keep', value: 30000 }), error => error.code === 'PJ_SETTING_INVALID' && /保留原文/.test(error.message))
  assert.equal(host.state.games.g.data, null, '都沒有存')
  // 合法的三個數字照順序設得進去
  for (const [key, value] of [['keep', 1000], ['low', 2000], ['high', 3000]]) await call('settings/set', { layer: 'game', gameId: 'g', path: 'history.' + key, value })
  assert.deepEqual(host.state.games.g.data.settings.history, { keep: 1000, low: 2000, high: 3000 })
})

test('用戶層：存進插件資料，重新啟動後還在', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  await call('settings/set', { layer: 'user', path: 'display.turnSummary', value: false })
  assert.equal(host.state.pluginData.settings.display.turnSummary, false)
  const again = createApp(host)
  await again.start()
  const query = await host.state.handlers.get('dsh-tavern-prejudge/settings')({ gameId: 'g' })
  assert.equal(query.value.display.turnSummary, false)
  assert.equal(query.sources['display.turnSummary'], 'user')
})

test('卡片層：寫回卡庫工作版；版本不對丟 PJ_CARD_CHANGED；沒有聲明時丟 PJ_STALE', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  const before = await call('settings', { gameId: 'g' })
  assert.equal(before.layers.card.writable, true)
  assert.equal(before.layers.card.revision, 5)
  await call('settings/set', { layer: 'card', gameId: 'g', path: 'polish.enabled', value: true, revision: 5 })
  const library = host.state.games.g.cardRaw.data.extensions['dsh.prejudge']
  assert.equal(library.polish.enabled, true)
  assert.equal(host.state.games.g.cardRevision, 6)
  await assert.rejects(call('settings/set', { layer: 'card', gameId: 'g', path: 'polish.enabled', value: false, revision: 5 }), error => error.code === 'PJ_CARD_CHANGED')
  const noDeclaration = makeHost({ library: plain, snapshot: plain })
  const other = await boot(noDeclaration)
  await assert.rejects(other.call('settings/set', { layer: 'card', gameId: 'g', path: 'polish.enabled', value: true }), error => error.code === 'PJ_STALE')
})

test('本局副本：建立後用副本；卡片規則改過時標 stale；複製 JSON；還原後跟著卡片', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  await call('rules/copy', { gameId: 'g' })
  let status = await call('status', { gameId: 'g' })
  assert.equal(status.source, 'copy')
  assert.equal(status.mode, 'active')
  assert.equal(status.copy.stale, false)
  assert.equal(status.copy.turn, 1)
  // 只改卡片層設定：副本不算過期
  await call('settings/set', { layer: 'card', gameId: 'g', path: 'texts.writer.lead', value: '卡片新引導詞', revision: 5 })
  assert.equal((await call('status', { gameId: 'g' })).copy.stale, false)
  // 改了卡片規則：過期
  host.state.games.g.cardRaw.data.extensions['dsh.prejudge'].const = { ...(host.state.games.g.cardRaw.data.extensions['dsh.prejudge'].const || {}), 新常數: 1 }
  status = await call('status', { gameId: 'g' })
  assert.equal(status.copy.stale, true)
  const { json } = await call('rules/json', { gameId: 'g' })
  assert.equal(JSON.parse(json).texts, undefined, '副本沒有卡片層設定')
  assert.ok(JSON.parse(json).stages)
  const rebuilt = await call('rules/copy', { gameId: 'g' })
  assert.equal(rebuilt.rebuilt, true)
  assert.equal((await call('status', { gameId: 'g' })).copy.stale, false)
  await call('rules/restore', { gameId: 'g' })
  status = await call('status', { gameId: 'g' })
  assert.equal(status.source, 'card')
  assert.equal(status.copy, null)
})

test('本局副本有錯：這局改走直通（reason error），卡片規則不受影響', async () => {
  const copy = { rules: { version: 1, stages: '壞掉' }, cardHash: 'x', turn: 1, createdAt: 0 }
  const host = makeHost({ data: { rules: copy } })
  const { call } = await boot(host)
  const status = await call('status', { gameId: 'g' })
  assert.equal(status.source, 'copy')
  assert.equal(status.mode, 'passthrough')
  assert.equal(status.reason, 'error')
})

test('直通開關：打開後狀態是「本局手動」，生成只呼叫寫作；關掉後恢復裁定', async () => {
  const host = makeHost()
  const { call, generate } = await boot(host)
  await call('passthrough/set', { gameId: 'g', on: true })
  const status = await call('status', { gameId: 'g' })
  assert.equal(status.mode, 'passthrough')
  assert.equal(status.reason, 'manual')
  assert.equal(status.manual, true)
  await generate({ materials: materials('前進') }).catch(() => {})
  assert.deepEqual(host.state.modelCalls.map(item => item.purpose), ['writer'])
  await call('passthrough/set', { gameId: 'g', on: false })
  assert.equal(host.state.games.g.data.passthrough, undefined)
  assert.equal((await call('status', { gameId: 'g' })).mode, 'active')
})

test('設定查詢：模型清單、預設條目（含關閉與 EJS）、作者用到的插件材料', async () => {
  const preset = {
    id: 'p1', name: '測試預設', revision: 1,
    text: JSON.stringify({
      prompts: [
        { identifier: 'main', name: '主要', content: '主要規則' },
        { identifier: 'chatHistory', name: 'Chat History', marker: true },
        { identifier: 'tail', name: '結尾提醒', content: '記得', role: 'system' },
        { identifier: 'off', name: '關掉的', content: '不用' },
        { identifier: 'ejs', name: '狀態欄', content: '<%= x %>' },
      ],
      prompt_order: [{ character_id: 100001, order: [
        { identifier: 'main', enabled: true }, { identifier: 'chatHistory', enabled: true },
        { identifier: 'tail', enabled: true }, { identifier: 'off', enabled: false }, { identifier: 'ejs', enabled: true },
      ] }],
    }),
  }
  const host = makeHost({ preset })
  const { call } = await boot(host)
  const query = await call('settings', { gameId: 'g' })
  assert.deepEqual(query.models.catalog, CATALOG)
  assert.equal(query.preset.name, '測試預設')
  assert.deepEqual(query.preset.entries.map(item => [item.key, item.phase, item.enabled, item.ejs]), [
    ['tail#1', 'back', true, false], ['off#1', 'back', false, false], ['ejs#1', 'back', true, true],
  ])
  assert.deepEqual(pluginMaterials({ materials: { 成長: { from: 'plugin', plugin: 'dsh-tavern-growth' }, 別的: { from: 'mvu' } } }), [{ name: '成長', plugin: 'dsh-tavern-growth' }])
  // 不在遊戲中：只有用戶層，沒有模型清單
  const outside = await call('settings', {})
  assert.equal(outside.inGame, false)
  assert.deepEqual(outside.models.catalog, [])
})

test('模板（B5）：寫作照 ⓪①②③④ 排、材料都是佔位、標來源；有聲明時有判定；直通照直通的樣子組', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  await call('settings/set', { layer: 'game', gameId: 'g', path: 'texts.writer.lead', value: '本局的引導詞' })
  const result = await call('template', { gameId: 'g' })
  assert.equal(result.mode, 'active')
  const ids = result.list.map(entry => entry.id)
  assert.ok(ids.includes('writer') && ids.includes('summary-volume') && ids.includes('summary-overview'))
  const writer = result.list.find(entry => entry.id === 'writer')
  assert.deepEqual(writer.tree.map(node => node.id).slice(0, 5), ['system', 'lead', 'lead:plugins', 'ack', 'prologue'])
  // ① 後面的其他插件固定規則：目前沒有內容，結構樹照樣列出並說明（M9a）
  assert.ok(writer.tree.find(node => node.id === 'lead:plugins').empty)
  const lead = writer.tree.find(node => node.id === 'lead')
  assert.equal(lead.text, '本局的引導詞')
  // 判定的指引照放行表（M9a）：預設放行就有；屏蔽後沒有，來源也不列
  const judgeUser = () => result.list.find(entry => entry.id === 'judge')
  assert.ok(judgeUser().messages.some(message => message.text.includes('〔指引（宿主 Guide）〕')))
  await call('settings/set', { layer: 'user', path: 'allowSections.judge.tavern:guide', value: 'block' })
  const blocked = (await call('template', { gameId: 'g' })).list.find(entry => entry.id === 'judge')
  assert.ok(!blocked.messages.some(message => message.text.includes('指引')))
  assert.ok(!JSON.stringify(blocked.tree).includes('judge.guideHeader'))
  assert.deepEqual(lead.sources, [{ path: 'texts.writer.lead', layer: 'game' }])
  const tail = writer.tree.find(node => node.id === 'tail')
  const outline = tail.children.find(node => node.id === 'tail:outline')
  assert.match(outline.text, /〔事件〕/)
  assert.ok(!tail.children.some(node => node.id === 'tail:input'), '有大綱時不放玩家輸入')
  assert.ok(!JSON.stringify(writer.tree).includes('清晨的霧'), '不填實時資料')
  // 森林採集有模糊階段：有判定，題數是佔位
  const judge = result.list.find(entry => entry.id === 'judge')
  assert.ok(judge)
  assert.match(judge.tree.find(node => node.id === 'user').text, /〔題數〕/)

  await call('passthrough/set', { gameId: 'g', on: true })
  const passthrough = await call('template', { gameId: 'g' })
  assert.equal(passthrough.mode, 'passthrough')
  assert.ok(!passthrough.list.some(entry => entry.id === 'judge' || entry.id === 'polish'))
  const tail2 = passthrough.list.find(entry => entry.id === 'writer').tree.find(node => node.id === 'tail')
  assert.ok(tail2.children.some(node => node.id === 'tail:input'))
  assert.ok(tail2.children.some(node => node.id === 'tail:script'))
  assert.ok(tail2.children.some(node => node.id === 'tail:fallback'))
})

test('模板（B5）的完整檢視：messages 照送出順序，和結構樹的文字對得上', async () => {
  const host = makeHost()
  const { call } = await boot(host)
  const result = await call('template', { gameId: 'g' })
  const writer = result.list.find(entry => entry.id === 'writer')
  assert.deepEqual(writer.messages.slice(0, 3).map(message => message.role), ['system', 'user', 'assistant'])
  const lead = writer.tree.find(node => node.id === 'lead')
  assert.ok(writer.messages[1].text.startsWith(lead.text), '① 在第一則 user')
  assert.equal(writer.messages[writer.messages.length - 1].role, 'user', '最後是 ④ 本輪末段')
  for (const entry of result.list) assert.ok(Array.isArray(entry.messages) && entry.messages.length, entry.id + ' 有完整訊息')
})

test('模板來源只列真的出現的文字：沒有原為 AI 回覆的條目就沒有那個標題；{no}、@{sys.count} 換掉後照樣認得', async () => {
  const { textAppears } = await import('../../lib/core/prompt-template.js')
  assert.equal(textAppears('【預設規則（原為 AI 回覆）】', '【預設規則】\n文風'), false)
  assert.equal(textAppears('【預設規則】', '【預設規則】\n文風'), true)
  assert.equal(textAppears('【第 {no} 卷（第 {from}～{to} 輪）】', '【第 〔卷號〕 卷（第 〔起〕～〔迄〕 輪）】'), true)
  assert.equal(textAppears('請回答以下 @{sys.count} 題：', '請回答以下 〔題數〕 題：'), true)
  assert.equal(textAppears('', '任何'), false)
  const host = makeHost()
  const { call } = await boot(host)
  const result = await call('template', { gameId: 'g' })
  const paths = result.list.flatMap(entry => JSON.stringify(entry.tree).match(/"path":"[^"]+"/g) || [])
  assert.ok(!paths.some(path => path.includes('presetAssistant')), '沒有綁定預設，沒有原為 AI 回覆的標題')
  assert.ok(paths.some(path => path.includes('texts.writer.lead')))
})
