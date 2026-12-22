// 寫作請求相關的 core：宏、預設切段、組裝、快照比對、預設參考資料。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderMacros, classifyMacros, hasEjs } from '../../lib/core/macros.js'
import { splitPreset } from '../../lib/core/preset.js'
import { buildWriterRequest, groupContext } from '../../lib/core/writer-request.js'
import { snapshotOf, compareSnapshots, describeComparison } from '../../lib/core/snapshot.js'
import { renderVariableSnapshot, defaultFallbackReference, mvuRoot } from '../../lib/core/reference.js'
import { DEFAULT_TEXTS } from '../../lib/core/texts.js'

const NOW = new Date(2026, 11, 18, 9, 5)

test('宏：穩定與會變的分類', () => {
  assert.deepEqual(classifyMacros('{{char}} 和 {{user}}'), { volatile: false, volatileNames: [], count: 2 })
  assert.equal(classifyMacros('今天 {{date}} {{random::a::b}}').volatile, true)
  assert.equal(classifyMacros('{{getvar::x}}').volatile, true)
  assert.equal(hasEjs('<% if (x) { %>a<% } %>'), true)
})

test('宏：替換、保留、種子固定', () => {
  const env = { char: '阿青', user: '小藥師', seed: 's1', now: NOW }
  assert.equal(renderMacros('{{char}}對{{user}}說{{newline}}好', env), '阿青對小藥師說\n好')
  assert.equal(renderMacros('{{// 註解}}正文', env), '正文')
  assert.equal(renderMacros('{{setvar::a::1}}x{{getvar::a}}y', env), 'xy')
  assert.equal(renderMacros('{{time}}', env), '09:05')
  assert.equal(renderMacros('{{date}} {{time}}', { ...env, keepVolatile: true }), '{{date}} {{time}}')
  const a = renderMacros('{{random::甲::乙::丙}}{{roll:1d100}}', env)
  assert.equal(a, renderMacros('{{random::甲::乙::丙}}{{roll:1d100}}', env), '同一個種子結果相同')
  assert.equal(renderMacros('{{unknownmacro}}', env), '{{unknownmacro}}')
  assert.equal(renderMacros('a  {{trim}}  b', env), 'ab')
})

function presetJson({ order, prompts, extra = {} }) {
  return JSON.stringify({ prompts, prompt_order: [{ character_id: 100001, order }], temperature: 0.8, openai_max_tokens: 1200, ...extra })
}

const PROMPTS = [
  { identifier: 'main', name: '主提示', role: 'system', content: '你是{{char}}的作者。' },
  { identifier: 'charDescription', name: '人物描述', marker: true },
  { identifier: 'worldInfoBefore', name: '世界書前', marker: true },
  { identifier: 'enhanceDefinitions', name: '未知佔位', marker: true },
  { identifier: 'chatHistory', name: '聊天紀錄', marker: true },
  { identifier: 'depth', name: '深度注入', role: 'system', content: '注意文筆 {{random::a::b}}', injection_position: 1, injection_depth: 2 },
  { identifier: 'ejs', name: 'EJS 條目', role: 'system', content: '<% if (a) { %>x<% } %>' },
  { identifier: 'off', name: '關閉的', role: 'system', content: '不該出現' },
  { identifier: 'jb', name: '結尾規則', role: 'system', content: '請用繁體中文。' },
  { identifier: 'think', name: '預填', role: 'assistant', content: '<thinking>' },
]
const ORDER = ['main', 'charDescription', 'worldInfoBefore', 'enhanceDefinitions', 'chatHistory', 'depth', 'ejs', 'off', 'jb', 'think']
  .map(identifier => ({ identifier, enabled: identifier !== 'off' }))

test('預設切段：front／middle／back、預填、佔位、EJS、關閉、取樣', () => {
  const preset = splitPreset(presetJson({ order: ORDER, prompts: PROMPTS }))
  assert.equal(preset.ok, true)
  assert.deepEqual(preset.front.map(entry => entry.identifier), ['main', 'charDescription', 'worldInfoBefore'])
  assert.deepEqual(preset.front.map(entry => entry.marker), [null, 'character', 'worldbook'])
  assert.deepEqual(preset.middle.map(entry => entry.identifier), ['depth'])
  assert.equal(preset.middle[0].volatile, true)
  assert.deepEqual(preset.back.map(entry => entry.identifier), ['jb'])
  assert.deepEqual(preset.prefill.map(entry => entry.identifier), ['think'])
  assert.deepEqual(preset.skipped, [{ name: 'EJS 條目', reason: 'ejs' }])
  assert.equal(preset.sampling, undefined, '只取條目文字，不讀取樣參數')
})

test('預設切段：沒有 prompt_order 用 prompts 原順序；promptLayout 改歸屬；壞掉的 JSON', () => {
  const plain = splitPreset(JSON.stringify({ prompts: [{ identifier: 'a', content: 'A' }, { identifier: 'chatHistory', marker: true }, { identifier: 'b', content: 'B', enabled: false }, { identifier: 'c', content: 'C' }] }))
  assert.deepEqual(plain.front.map(entry => entry.identifier), ['a'])
  assert.deepEqual(plain.back.map(entry => entry.identifier), ['c'])
  const layout = splitPreset(presetJson({ order: ORDER, prompts: PROMPTS, extra: { dsh_tavern: { promptLayout: { middle: [{ sourceIndex: 0, identifier: 'main' }] } } } }))
  assert.deepEqual(layout.middle.map(entry => entry.identifier), ['main', 'depth'])
  assert.equal(splitPreset('{壞掉').ok, false)
  assert.equal(splitPreset('{"a":1}').ok, false)
})

const CONTEXT = [
  { id: 'tavern:character-card', kind: 'character', text: '【人物卡】阿青是嚮導。' },
  { id: 'tavern:player-persona', kind: 'character', text: '玩家是見習藥師。' },
  { id: 'tavern:constant-worldbook', kind: 'worldbook', text: '【常駐】森林很小。' },
  { id: 'worldbook', kind: 'worldbook', text: '溪邊長滿青苔。' },
  { id: 'requirement:0', kind: 'writing-rules', text: '宿主寫作要求（應丟棄）' },
  { id: 'requirement:1', kind: 'script', text: '劇本：第一幕。' },
  { id: 'requirement:2', kind: 'guide', text: '指引：慢慢來。' },
  { id: 'requirement:3', kind: 'other', text: '其他（應丟棄）' },
]
const HISTORY = [
  { role: 'user', text: '（開場前的雜訊）' },
  { role: 'assistant', text: '清晨的霧還沒散。', turn: 1, greeting: true },
  { role: 'user', text: '我跟上阿青。', turn: 2 },
  { role: 'assistant', text: '阿青點點頭。', turn: 2 },
]

function build(overrides = {}) {
  return buildWriterRequest({
    texts: DEFAULT_TEXTS, preset: splitPreset(presetJson({ order: ORDER, prompts: PROMPTS })), context: CONTEXT, history: HISTORY,
    input: '我去溪邊採藥。', identities: { characterName: '阿青', playerName: '小藥師' }, declared: false,
    reference: '溪邊長滿青苔。\n\n目前狀態：\n地點：森林入口', outline: null, guidance: '', outputRequirement: '',
    seed: 'g:3', now: NOW, ...overrides,
  })
}

test('材料分組：writing-rules、other 丟棄', () => {
  const groups = groupContext(CONTEXT)
  assert.equal(groups.character.length, 1)
  assert.equal(groups.persona.length, 1)
  assert.equal(groups.recalled.length, 1)
  assert.equal(groups.dropped.length, 2)
})

test('寫作請求：system 由規範、front、佔位材料組成', () => {
  const request = build()
  assert.ok(request.system.startsWith(DEFAULT_TEXTS.writer.system))
  assert.ok(request.system.includes('你是阿青的作者。'))
  const order = ['你是阿青的作者。', '【人物卡】阿青是嚮導。', '【常駐】森林很小。', '玩家是見習藥師。'].map(text => request.system.indexOf(text))
  assert.deepEqual([...order].sort((a, b) => a - b), order, '佔位放在原位，沒有佔位的人設放最後')
  assert.ok(!request.system.includes('宿主寫作要求'))
  assert.ok(!request.system.includes('溪邊長滿青苔'), '召回世界書不放 system')
})

test('寫作請求：訊息角色交替、歷史從 assistant 開始、④ 的順序', () => {
  const request = build({ guidance: '寫短一點', outputRequirement: '寫完附上 <story_choices>' })
  assert.deepEqual(request.messages.map(message => message.role), ['user', 'assistant', 'user', 'assistant', 'user', 'assistant', 'user', 'assistant'])
  assert.equal(request.messages[3].text, '清晨的霧還沒散。')
  assert.ok(!request.messages.some(message => message.text.includes('開場前的雜訊')))
  const tail = request.messages[6].text
  const marks = ['【預設規則】\n注意文筆', '【劇本與指引】', '【玩家本輪輸入】\n我去溪邊採藥。', '【參考資料】', DEFAULT_TEXTS.fallback.note, '【修改意見】', '寫完附上 <story_choices>', '請用繁體中文。']
  const positions = marks.map(mark => tail.indexOf(mark))
  assert.ok(positions.every(position => position >= 0), '每一區都在：' + positions)
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, '④ 照設計的順序')
  assert.ok(!/\{\{random/.test(tail), 'middle 的宏用本輪種子算掉')
  assert.equal(request.messages[7].text, '<thinking>', '預填獨立成最後一則 assistant')
})

test('寫作請求：有聲明不放劇本與指引；有大綱不放玩家輸入；沒綁預設', () => {
  const declared = build({ declared: true, outline: '【本輪大綱】\n1. 採到藥草' })
  const tail = declared.messages[declared.messages.length - 2].text
  assert.ok(!tail.includes('劇本：第一幕'))
  assert.ok(!tail.includes('【玩家本輪輸入】'))
  assert.ok(tail.includes('【本輪大綱】'))
  const bare = build({ preset: null })
  assert.ok(bare.system.includes('【人物卡】阿青是嚮導。'))
  assert.ok(bare.notes.some(note => /沒有綁定酒館預設/.test(note)))
  assert.equal(bare.messages[bare.messages.length - 1].role, 'user', '沒有預填')
  assert.ok(build().notes.some(note => /EJS/.test(note)))
})

test('寫作請求：front 裡會變的宏保留原樣（保護快取）', () => {
  const prompts = [{ identifier: 'main', role: 'system', content: '現在是 {{time}}，{{char}}' }, { identifier: 'chatHistory', marker: true }]
  const preset = splitPreset(JSON.stringify({ prompts }))
  const request = build({ preset })
  assert.ok(request.system.includes('現在是 {{time}}，阿青'))
})

test('快照比對：第一次、歷史往後加時斷在本輪末段、front 變了要警告', () => {
  const first = snapshotOf(build())
  assert.equal(compareSnapshots(null, first).first, true)
  const nextHistory = [...HISTORY, { role: 'user', text: '我去溪邊採藥。', turn: 3 }, { role: 'assistant', text: '溪水很冰。', turn: 3 }]
  const second = snapshotOf(build({ history: nextHistory, input: '我洗手。' }))
  const normal = compareSnapshots(first, second)
  assert.equal(normal.expected, true)
  assert.ok(normal.breakAt.id.startsWith('history:'))
  assert.ok(normal.reusedBytes > 0)
  assert.match(describeComparison(normal), /可重用/)
  const changed = snapshotOf(build({ context: [{ ...CONTEXT[0], text: '【人物卡】阿青改了。' }, ...CONTEXT.slice(1)] }))
  const broken = compareSnapshots(first, changed)
  assert.equal(broken.expected, false)
  assert.equal(broken.breakAt.id, 'system:character')
  assert.match(describeComparison(broken), /請檢查/)
  assert.equal(compareSnapshots(first, first).breakAt, null)
})

test('完整變量快照：路徑、跳過 $ 鍵、隱藏加註、陣列、截斷', () => {
  const variables = { stat_data: { $meta: { strictSet: true }, 阿青: { 信任: 40, 心情: '平靜', $meta: {} }, 背包: ['小刀', '$__META_EXTENSIBLE__$', '藥水'], 隊伍: [{ 名: 'a' }] } }
  assert.equal(mvuRoot(variables), variables.stat_data)
  const snapshot = renderVariableSnapshot(variables, { mvuVisibility: { '/stat_data/阿青/信任': { mode: 'masked' } } })
  assert.equal(snapshot.text, ['阿青.信任：40（隱藏數值：只能透過言行表現，正文不可寫出數字或等級名）', '阿青.心情：平靜', '背包：小刀、藥水', '隊伍.0.名：a'].join('\n'))
  const wild = renderVariableSnapshot({ 甲: { 好感: 1 }, 乙: { 好感: 2 } }, { mvuVisibility: { '/*/好感': { mode: 'trend' } } })
  assert.equal(wild.text.split('\n').filter(line => line.includes('隱藏數值')).length, 2)
  const big = renderVariableSnapshot({ a: 'x'.repeat(50), b: 'y'.repeat(50) }, { maxChars: 60 })
  assert.equal(big.truncated, true)
  assert.match(big.text, /已截斷；其餘 1 項/)
  assert.equal(renderVariableSnapshot(null).text, '')
})

test('預設參考資料：召回世界書＋目前狀態；沒有 MVU 只有召回', () => {
  assert.equal(defaultFallbackReference({ recalled: '溪邊。', variables: { 地點: '森林' } }).text, '溪邊。\n\n目前狀態：\n地點：森林')
  assert.equal(defaultFallbackReference({ recalled: '溪邊。', variables: null }).text, '溪邊。')
})

test('預設條目逐條開關：覆蓋 middle／back，front 不受影響', () => {
  const overrides = { 'depth#1': false, 'off#1': true, 'jb#1': false, 'main#1': false, 'think#1': false }
  const preset = splitPreset(presetJson({ order: ORDER, prompts: PROMPTS }), { entryOverrides: overrides })
  assert.deepEqual(preset.middle.map(entry => entry.identifier), [])
  assert.deepEqual(preset.back.map(entry => entry.identifier), ['off'], '預設關閉的條目可以打開')
  assert.deepEqual(preset.prefill, [])
  assert.ok(preset.front.some(entry => entry.identifier === 'main'), 'front 條目不能覆蓋')
})

test('① 後面的其他插件固定規則（M9a）：有內容才放進同一則 user 訊息之後；沒內容時結構上留一區並說明', () => {
  const empty = build()
  const part = empty.parts.find(item => item.id === 'lead:plugins')
  assert.ok(part && part.text === '' && part.empty)
  assert.ok(!empty.messages.some(message => message.text.includes('其他插件的固定規則')))
  const filled = build({ fixedRules: [{ id: 'x', title: '【舞台（宿主內建）】', text: '對白寫成 角色：「台詞」。' }] })
  const ids = filled.parts.map(item => item.id)
  assert.equal(ids.indexOf('lead:plugins'), ids.indexOf('lead') + 1)
  const text = filled.parts.find(item => item.id === 'lead:plugins').text
  assert.ok(text.startsWith(DEFAULT_TEXTS.writer.headers.pluginRules))
  assert.match(text, /【舞台（宿主內建）】\n對白寫成/)
  // 固定規則在歷史之前，每輪不變，不影響快取
  assert.ok(filled.messages.findIndex(message => message.text.includes('對白寫成')) < filled.messages.findIndex(message => message.text.includes('阿青點點頭')))
})
