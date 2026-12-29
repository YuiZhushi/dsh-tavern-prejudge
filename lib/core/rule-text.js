// 規則編輯器的原文檢查（介面.md §8.4.1、§8.4.2）：宿主端（套用、草稿資訊）和瀏覽器端（打字時）用同一份。
// - 先照 JSON 語法解析；解析不了時只有一條語法錯誤，標出行、欄。
// - 解析得了就跑載入檢查（聲明規格 §7），每條錯誤、警告依路徑找到原文的行號（找不到就落在上一層）。
// - 編輯器只放規則（卡片、本局都一樣）：設定（texts、polish.enabled、allowSections、sectionPlacement 等）
//   放進來算錯誤，請到卡片頁或本局頁下面的設定改（設計 §9.3、§10.2）。

import { loadDeclaration } from './declaration.js'
import { locateJson, nodeOfPath } from './json-locate.js'
import { RULE_KEYS, POLISH_RULE_KEYS } from './rules.js'

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** 規則原文裡不該有的鍵（設定）：回傳錯誤清單 [{ path, message }]。scope 決定提示去哪一頁改。 */
export function settingKeyErrors(value, scope = 'card') {
  if (!isPlainObject(value)) return []
  const page = scope === 'game' ? '本局頁' : '卡片頁'
  const out = []
  for (const key of Object.keys(value)) {
    if (RULE_KEYS.includes(key)) continue
    if (key === 'polish' && isPlainObject(value.polish)) {
      for (const inner of Object.keys(value.polish)) {
        if (!POLISH_RULE_KEYS.includes(inner)) out.push({ path: 'polish.' + inner, message: '規則原文只放規則；polish.' + inner + ' 是設定，請到' + page + '下面的設定改' })
      }
      continue
    }
    out.push({ path: key, message: '規則原文只放規則；「' + key + '」不是規則，請到' + page + '下面的設定改' })
  }
  return out
}

/**
 * text：原文；env：載入檢查的環境（hasMvu、limits、initvar）；scope：card 或 game（決定提示去哪一頁改設定）；null 時不檢查設定鍵。
 * 回傳 { syntax, value, ok, errors, warnings, notices, nodes, root }：
 * - syntax：語法錯誤 { message, line, col } 或 null
 * - errors、warnings、notices：每條 { path, message, line }（line 可能是 null）
 */
export function checkRuleText(text, env = {}, scope = 'card') {
  const parsed = locateJson(text)
  if (!parsed.ok) {
    const { message, line, col } = parsed.error
    return {
      syntax: { message, line, col },
      value: undefined,
      ok: false,
      errors: [{ path: '', message: 'JSON 語法錯誤：' + message + '（第 ' + line + ' 行第 ' + col + ' 欄）', line }],
      warnings: [],
      notices: [],
      nodes: null,
      root: null,
    }
  }
  const result = loadDeclaration(parsed.value, { hasMvu: env.hasMvu !== false, initvar: env.initvar || undefined, limits: env.limits, entries: env.entries, entriesPartial: env.entriesPartial })
  const extra = scope ? settingKeyErrors(parsed.value, scope) : []
  const withLine = item => {
    const node = nodeOfPath(parsed.nodes, item.path)
    return { path: item.path || '', message: item.message, line: node ? node.line : null }
  }
  const errors = [...extra, ...result.errors].map(withLine)
  return {
    syntax: null,
    value: parsed.value,
    ok: errors.length === 0,
    errors,
    warnings: result.warnings.map(withLine),
    notices: (result.notices || []).map(withLine),
    nodes: parsed.nodes,
    root: parsed.root,
  }
}

/** 排好縮排的原文（格式化、打開編輯器時用）。 */
export function formatRuleText(value) {
  return JSON.stringify(value, null, 2)
}
