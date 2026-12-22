// 寫作請求組裝（設計.md §6.2、§0.3 ③）。純函式：輸入整理好的材料，輸出 system、messages 和各段明細（快照比對用）。
//
// system     ⓪ 插件寫作規範 ＋ 預設 front（佔位換成人物卡、人設、常駐世界書）＋ 沒放進佔位的那幾份
// user       ① 前置引導詞（後面接其他插件的固定規則，有才放）
// assistant  ② 確認回覆
// user       ③ 前情
// assistant… 歷史窗口（從 assistant 開始，角色交替）
// user       ④ 本輪末段
// assistant  ⑤ 預填（有才放）

import { renderMacros } from './macros.js'
import { FIXED_RULES_EMPTY } from './known-plugins.js'

const CHARACTER_IDS = new Set(['tavern:character-card', 'tavern:card-system-prompt', 'tavern:session-context'])
const PERSONA_ID = 'tavern:player-persona'
const CONSTANT_WORLDBOOK_ID = 'tavern:constant-worldbook'

/** 宿主 materials.context 依用途分組（設計.md §6.1）。writing-rules、other 一律丟棄。 */
export function groupContext(context = []) {
  const groups = { character: [], persona: [], constantWorldbook: [], recalled: [], script: [], guide: [], dropped: [] }
  for (const item of Array.isArray(context) ? context : []) {
    if (!item || typeof item.text !== 'string' || !item.text.trim()) continue
    if (item.id === PERSONA_ID) groups.persona.push(item)
    else if (item.id === CONSTANT_WORLDBOOK_ID) groups.constantWorldbook.push(item)
    else if (item.kind === 'character' || CHARACTER_IDS.has(item.id)) groups.character.push(item)
    else if (item.kind === 'worldbook') groups.recalled.push(item)
    else if (item.kind === 'script') groups.script.push(item)
    else if (item.kind === 'guide') groups.guide.push(item)
    else groups.dropped.push(item)
  }
  return groups
}

function joinTexts(items) {
  return items.map(item => item.text.trim()).filter(Boolean).join('\n\n')
}

/** 預設條目依原角色分組加標題（middle、back 合併進 user 後原角色不保留）。 */
function presetBlocks(entries, headers, env) {
  const blocks = []
  let current = null
  for (const entry of entries) {
    const text = renderMacros(entry.content, env).trim()
    if (!text) continue
    const header = entry.role === 'assistant' ? headers.presetAssistant : headers.preset
    if (!current || current.header !== header) {
      current = { header, lines: [] }
      blocks.push(current)
    }
    current.lines.push(text)
  }
  return blocks.map(block => block.header + '\n' + block.lines.join('\n\n'))
}

/**
 * input:
 *   texts         完整 texts（取 writer、fallback）
 *   preset        splitPreset 的結果；null＝本局沒綁預設
 *   context       materials.context
 *   history       materials.history
 *   input         本輪玩家輸入文字（有大綱時不放）
 *   identities    { characterName, playerName }
 *   declared      卡片有沒有聲明（沒有聲明的直通才保留劇本與指引）
 *   reference     frontstage 渲染好的參考資料文字
 *   outline       大綱文字；null＝沒有大綱（fallback 輪、直通）
 *   guidance      修改意見
 *   outputRequirement 宿主前台行動選項說明原文
 *   presetSections、externalSections  放行的外部段落 [{ title, text }]
 *   fixedRules    放行的外部插件固定規則 [{ id, title, text }]（known-plugins.js 的 fixedRulesFor），放在 ① 後面
 *   prologue      ③ 前情的文字（分卷摘要，設計 §8）；沒給就用 texts.writer.prologue
 *   seed、now     本輪宏用的種子和時間
 * 回傳 { system, messages: [{ role, text }], parts: [{ id, label, role, text }], notes: [] }
 */
export function buildWriterRequest(input) {
  const texts = input.texts
  const writer = texts.writer
  const headers = writer.headers
  const groups = groupContext(input.context)
  const preset = input.preset && input.preset.ok ? input.preset : null
  const identities = input.identities || {}
  const lastAssistant = [...(input.history || [])].reverse().find(item => item && item.role === 'assistant')
  const lastUser = [...(input.history || [])].reverse().find(item => item && item.role === 'user')
  const baseEnv = {
    char: identities.characterName || '', user: identities.playerName || '',
    seed: input.seed || 'writer', now: input.now,
    lastMessage: lastAssistant ? lastAssistant.text : '', lastCharMessage: lastAssistant ? lastAssistant.text : '',
    lastUserMessage: lastUser ? lastUser.text : '', input: input.input || '',
  }
  const notes = []
  const parts = []

  // ── system ──
  const systemPieces = [{ id: 'system:writer', label: '⓪ 插件寫作規範', text: writer.system }]
  const placed = { character: false, persona: false, worldbook: false }
  const materialText = {
    character: joinTexts(groups.character),
    persona: joinTexts(groups.persona),
    worldbook: joinTexts(groups.constantWorldbook),
  }
  const materialLabel = { character: '人物卡', persona: '玩家人設', worldbook: '常駐世界書' }
  for (const entry of preset ? preset.front : []) {
    if (entry.marker) {
      if (placed[entry.marker] || !materialText[entry.marker]) continue
      placed[entry.marker] = true
      systemPieces.push({ id: 'system:' + entry.marker, label: materialLabel[entry.marker] + '（預設佔位「' + entry.name + '」）', text: materialText[entry.marker] })
      continue
    }
    let text = renderMacros(entry.content, { ...baseEnv, keepVolatile: true }).trim()
    if (!text) continue
    if (entry.role === 'assistant') text = headers.frontAssistant + '\n' + text
    else if (entry.role === 'user') text = headers.frontUser + '\n' + text
    systemPieces.push({ id: 'system:front:' + entry.key, label: '預設 front「' + entry.name + '」', text, volatile: entry.volatile })
  }
  for (const kind of ['character', 'persona', 'worldbook']) {
    if (!placed[kind] && materialText[kind]) systemPieces.push({ id: 'system:' + kind, label: materialLabel[kind], text: materialText[kind] })
  }
  for (const piece of systemPieces) parts.push({ id: piece.id, label: piece.label, role: 'system', text: piece.text, volatile: !!piece.volatile })
  const system = systemPieces.map(piece => piece.text).join('\n\n')

  // ── ①②③ ──
  const messages = []
  const push = (role, text, id, label) => {
    parts.push({ id, label, role, text })
    const last = messages[messages.length - 1]
    if (last && last.role === role) last.text += '\n\n' + text
    else messages.push({ role, text })
  }
  push('user', writer.lead, 'lead', '① 前置引導詞')
  // ① 後面：其他插件的固定規則（M9a，known-plugins.js）。有內容才放進訊息；沒內容時結構樹照樣列出這一區並說明原因
  const fixedRules = (Array.isArray(input.fixedRules) ? input.fixedRules : []).filter(item => item && item.text && item.text.trim())
  if (fixedRules.length) {
    push('user', [headers.pluginRules, ...fixedRules.map(item => item.title + '\n' + item.text.trim())].filter(Boolean).join('\n\n'), 'lead:plugins', '① 其他插件的固定規則')
  } else {
    parts.push({ id: 'lead:plugins', label: '① 其他插件的固定規則', role: 'user', text: '', empty: FIXED_RULES_EMPTY })
  }
  push('assistant', writer.ack, 'ack', '② 確認回覆')
  push('user', typeof input.prologue === 'string' && input.prologue.trim() ? input.prologue : writer.prologue, 'prologue', '③ 前情')

  // ── 歷史窗口：從 assistant 開始 ──
  const history = (Array.isArray(input.history) ? input.history : [])
    .filter(item => item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string' && item.text.trim())
  const start = history.findIndex(item => item.role === 'assistant')
  const windowItems = start < 0 ? [] : history.slice(start)
  windowItems.forEach((item, index) => {
    push(item.role, item.text, 'history:' + index + ':' + (item.turn ?? ''), '歷史 ' + (item.role === 'assistant' ? '正文' : '玩家') + (item.turn !== undefined ? '（第 ' + item.turn + ' 輪）' : ''))
  })

  // ── ④ 本輪末段 ──
  const tail = []
  if (headers.tail && headers.tail.trim()) tail.push({ id: 'tail:lead', label: '開頭', text: headers.tail.trim() })
  const middleEnv = { ...baseEnv }
  const presetArea = [
    ...presetBlocks(preset ? preset.middle : [], headers, middleEnv),
    ...(input.presetSections || []).map(section => section.title + '\n' + section.text.trim()),
  ]
  if (presetArea.length) tail.push({ id: 'tail:preset', label: '預設區', text: presetArea.join('\n\n') })
  if (!input.declared) {
    const scriptText = [joinTexts(groups.script), joinTexts(groups.guide)].filter(Boolean).join('\n\n')
    if (scriptText) tail.push({ id: 'tail:script', label: '劇本與指引', text: headers.script + '\n' + scriptText })
  }
  const outline = typeof input.outline === 'string' && input.outline.trim() ? input.outline.trim() : null
  if (!outline && input.input && String(input.input).trim()) {
    tail.push({ id: 'tail:input', label: '玩家輸入', text: headers.input + '\n' + String(input.input).trim() })
  }
  for (const section of input.externalSections || []) {
    if (section && section.text && section.text.trim()) tail.push({ id: 'tail:external:' + section.title, label: '外部段落：' + section.title, text: section.title + '\n' + section.text.trim() })
  }
  if (input.reference && input.reference.trim()) tail.push({ id: 'tail:reference', label: '參考資料', text: headers.reference + '\n' + input.reference.trim() })
  tail.push(outline
    ? { id: 'tail:outline', label: '大綱', text: outline }
    : { id: 'tail:fallback', label: '自然續寫說明', text: texts.fallback.note })
  if (input.guidance && String(input.guidance).trim()) tail.push({ id: 'tail:guidance', label: '修改意見', text: headers.guidance + '\n' + String(input.guidance).trim() })
  if (input.outputRequirement && input.outputRequirement.trim()) tail.push({ id: 'tail:output', label: '輸出要求', text: input.outputRequirement.trim() })
  const backBlocks = presetBlocks(preset ? preset.back : [], headers, middleEnv)
  if (backBlocks.length) tail.push({ id: 'tail:back', label: '預設 back', text: backBlocks.join('\n\n') })
  if ((preset ? [...preset.middle, ...preset.back] : []).some(entry => entry.role === 'assistant')) {
    notes.push('預設 middle／back 裡有 AI 回覆角色的條目，合併進本輪末段後會變成使用者訊息，語意可能改變')
  }
  const tailText = tail.map(block => block.text).join('\n\n')
  push('user', tailText, 'tail', '④ 本輪末段')
  for (const block of tail) parts.push({ id: block.id, label: '④ ' + block.label, role: 'user', text: block.text, inTail: true })

  // ── ⑤ 預填 ──
  const prefill = (preset ? preset.prefill : []).map(entry => renderMacros(entry.content, middleEnv)).filter(text => text.trim()).join('\n\n')
  if (prefill) push('assistant', prefill, 'prefill', '⑤ 預填')

  if (!preset) notes.push('本局沒有綁定酒館預設，只用插件寫作規範')
  if (preset && preset.skipped.length) notes.push('預設條目含 EJS，本插件不支援，已略過：' + preset.skipped.map(item => '「' + item.name + '」').join('、'))
  if (groups.dropped.length) notes.push('宿主材料裡 ' + groups.dropped.length + ' 段沒有插件名的寫作要求已丟棄')
  return { system, messages, parts, notes }
}
