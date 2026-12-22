// 酒館預設（SillyTavern 原始 JSON）照宿主的規則切三段（設計.md §6.1）。
// 對照宿主 preset-conversion-preview.js：選 prompt_order 的哪一組、chatHistory 之前是 front、之後是 back、
// 設了深度注入（injection_position === 1）的是 middle、dsh_tavern.promptLayout 可以改段落歸屬。
// 和宿主不同的地方：關閉的條目直接不收（宿主是保留但關閉）；含 EJS 的條目略過並記下來；
// 佔位條目（人物描述、人設、世界書）記下位置，由組裝時換成宿主給的已渲染內容。

import { classifyMacros, hasEjs } from './macros.js'

// 佔位條目 → 要換成哪一種宿主材料（宿主的 MATERIAL_MARKERS 對照）
export const MARKER_MATERIALS = {
  charDescription: 'character',
  charPersonality: 'character',
  scenario: 'character',
  dialogueExamples: 'character',
  personaDescription: 'persona',
  worldInfoBefore: 'worldbook',
  worldInfoAfter: 'worldbook',
}

function str(value) {
  return typeof value === 'string' ? value : value === undefined || value === null ? '' : String(value)
}

function roleOf(value) {
  const role = str(value).trim().toLowerCase()
  return role === 'user' || role === 'assistant' || role === 'system' ? role : 'system'
}

function finiteOrNull(value) {
  return value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
}

/**
 * 解析預設原文。回傳：
 * { ok, error?, front, middle, back, prefill, skipped: [{ name, reason }] }
 * 只取條目文字：溫度、最大輸出等取樣參數一律不讀，和酒館原生前台一樣交給 DSH 的模型設定（設計.md §6.1）。
 * 每個條目：{ key, identifier, name, role, content, marker: null|'character'|'persona'|'worldbook', volatile }
 * entries：middle／back 每個條目（含關閉的、略過的）的清單，給設定頁的「預設條目」區：
 *   { key, name, phase, enabled（預設裡原本開不開）, ejs, volatile }；佔位條目不列（它們是宿主材料，不是文字）。
 * options.entryOverrides：{ 條目 key（identifier#第幾個）: true|false }，覆蓋 middle／back 條目在預設裡的開關（設定 presetEntries，設計.md §6.1）。
 *   front 條目不能覆蓋（改它會打斷整段快取，要改請改預設本身）。
 */
export function splitPreset(text, options = {}) {
  let document
  try { document = JSON.parse(str(text)) } catch {
    return { ok: false, error: '預設不是有效的 JSON', front: [], middle: [], back: [], prefill: [], skipped: [], entries: [] }
  }
  if (!document || typeof document !== 'object' || Array.isArray(document) || !Array.isArray(document.prompts)) {
    return { ok: false, error: '預設裡沒有 SillyTavern 的 prompts 結構', front: [], middle: [], back: [], prefill: [], skipped: [], entries: [] }
  }

  const overrides = options.entryOverrides && typeof options.entryOverrides === 'object' ? options.entryOverrides : null
  const records = []
  const seen = new Map()
  document.prompts.forEach((prompt, sourceIndex) => {
    if (!prompt || typeof prompt !== 'object' || Array.isArray(prompt)) return
    const identifier = str(prompt.identifier).trim() || 'prompt-' + (sourceIndex + 1)
    const occurrence = (seen.get(identifier) || 0) + 1
    seen.set(identifier, occurrence)
    records.push({
      identifier, sourceIndex, key: identifier + '#' + occurrence,
      name: str(prompt.name).trim() || identifier,
      role: roleOf(prompt.role),
      content: str(prompt.content),
      marker: prompt.marker === true,
      injectionPosition: finiteOrNull(prompt.injection_position),
      enabledByDefault: prompt.enabled !== false,
    })
  })

  const groups = (Array.isArray(document.prompt_order) ? document.prompt_order : [])
    .map((group, index) => group && typeof group === 'object' && Array.isArray(group.order) ? { index, characterId: group.character_id, order: group.order } : null)
    .filter(Boolean)
  let group = Number.isInteger(options.orderGroupIndex) ? groups.find(item => item.index === options.orderGroupIndex) : undefined
  if (!group) group = groups.find(item => Number(item.characterId) === 100001) || groups[0]
  const items = group ? group.order : records.map(record => ({ identifier: record.identifier, enabled: record.enabledByDefault }))

  const used = new Set()
  const phases = { front: [], middle: [], back: [] }
  const skipped = []
  const entries = []
  let afterHistory = false
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const identifier = str(item.identifier).trim()
    if (!identifier) continue
    const record = records.find(candidate => candidate.identifier === identifier && !used.has(candidate))
    if (!record) continue
    used.add(record)
    if (identifier === 'chatHistory') { afterHistory = true; continue }
    const phase = record.injectionPosition === 1 ? 'middle' : afterHistory ? 'back' : 'front'
    if (phase !== 'front' && !record.marker) {
      entries.push({ key: record.key, name: record.name, phase, enabled: item.enabled !== false, ejs: hasEjs(record.content), volatile: classifyMacros(record.content).volatile })
    }
    const override = phase !== 'front' && overrides && typeof overrides[record.key] === 'boolean' ? overrides[record.key] : undefined
    if (override === undefined ? item.enabled === false : !override) continue
    if (record.marker) {
      const material = MARKER_MATERIALS[identifier]
      if (!material) continue // 不認得的佔位（例如舊版的 enhanceDefinitions 佔位）不帶
      phases[phase].push({ key: record.key, sourceIndex: record.sourceIndex, identifier, name: record.name, role: record.role, content: '', marker: material, volatile: false })
      continue
    }
    if (hasEjs(record.content)) { skipped.push({ name: record.name, reason: 'ejs' }); continue }
    if (!record.content.trim()) continue
    phases[phase].push({
      key: record.key, sourceIndex: record.sourceIndex, identifier, name: record.name, role: record.role,
      content: record.content, marker: null, volatile: classifyMacros(record.content).volatile,
    })
  }

  // 宿主的 dsh_tavern.promptLayout：只改條目屬於哪一段和順序
  const layout = document.dsh_tavern && document.dsh_tavern.promptLayout
  if (layout && typeof layout === 'object') {
    const all = [...phases.front, ...phases.middle, ...phases.back]
    const moved = new Set()
    const arranged = { front: [], middle: [], back: [] }
    for (const phase of ['front', 'middle', 'back']) {
      for (const want of Array.isArray(layout[phase]) ? layout[phase] : []) {
        const entry = all.find(row => row.sourceIndex === (want && want.sourceIndex) && row.identifier === (want && want.identifier))
        if (!entry || moved.has(entry)) continue
        moved.add(entry); arranged[phase].push(entry)
      }
    }
    for (const phase of ['front', 'middle', 'back']) {
      arranged[phase].push(...phases[phase].filter(entry => !moved.has(entry)))
      phases[phase] = arranged[phase]
    }
  }

  // back 結尾連續的 assistant 條目獨立成預填
  const prefill = []
  while (phases.back.length) {
    const last = phases.back[phases.back.length - 1]
    if (last.marker || last.role !== 'assistant') break
    prefill.unshift(phases.back.pop())
  }

  return { ok: true, front: phases.front, middle: phases.middle, back: phases.back, prefill, skipped, entries }
}
