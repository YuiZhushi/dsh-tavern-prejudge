// 參考資料區的預設內容（聲明規格 §6.7）：召回的世界書＋完整變量快照。
// 完整變量快照：全部 MVU 目前值排成「路徑：值」，跳過 $ 開頭的鍵，隱藏屬性照給數字但加註（規格 §2.9），超過上限截斷並註明。

export const HIDDEN_NOTE = '隱藏數值：只能透過言行表現，正文不可寫出數字或等級名'
export const SNAPSHOT_MAX_CHARS = 8000

/** materials.state.variables 可能整包、也可能已經是 stat_data；統一取 MVU 的根。 */
/**
 * 從宿主的 state 取出 MVU 變量（設計 §3.2）：先看訊息層 messageVariables（最新一則訊息的變量快照），
 * 有 stat_data 就用它；沒有再看聊天層 variables。MVU 平常存在訊息層，聊天層只在沒有訊息的開場用。
 */
export function pickMvuVariables(state) {
  if (!state || typeof state !== 'object') return null
  const hasStat = value => value && typeof value === 'object' && !Array.isArray(value)
    && value.stat_data && typeof value.stat_data === 'object' && !Array.isArray(value.stat_data)
  if (hasStat(state.messageVariables)) return state.messageVariables
  if (hasStat(state.variables)) return state.variables
  return state.variables || state.messageVariables || null
}

export function mvuRoot(variables) {
  if (!variables || typeof variables !== 'object' || Array.isArray(variables)) return null
  const stat = variables.stat_data
  if (stat && typeof stat === 'object' && !Array.isArray(stat)) return stat
  return variables
}

function decodeSegment(segment) {
  return String(segment).replace(/~1/g, '/').replace(/~0/g, '~')
}

/** 宿主 mvuVisibility 的鍵是 JSON pointer（可含 *、可帶 /stat_data 前綴），轉成片段清單。 */
export function hiddenPatterns(mvuVisibility) {
  if (!mvuVisibility || typeof mvuVisibility !== 'object' || Array.isArray(mvuVisibility)) return []
  const patterns = []
  for (const [key, rule] of Object.entries(mvuVisibility)) {
    if (rule === null || rule === false) continue
    let segments = String(key).replace(/^\//, '').split('/').filter(Boolean).map(decodeSegment)
    if (segments[0] === 'stat_data') segments = segments.slice(1)
    if (segments.length) patterns.push(segments)
  }
  return patterns
}

function isHidden(path, patterns) {
  return patterns.some(pattern => pattern.length === path.length && pattern.every((segment, index) => segment === '*' || segment === path[index]))
}

function formatValue(value) {
  if (typeof value === 'string') return value
  if (value === null || value === undefined) return '（空）'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

/** 回傳 { text, truncated, chars } */
export function renderVariableSnapshot(variables, { mvuVisibility = null, maxChars = SNAPSHOT_MAX_CHARS } = {}) {
  const root = mvuRoot(variables)
  if (!root) return { text: '', truncated: false, chars: 0 }
  const patterns = hiddenPatterns(mvuVisibility)
  const lines = []
  const walk = (node, path) => {
    if (Array.isArray(node)) {
      const items = node.filter(item => item !== '$__META_EXTENSIBLE__$')
      if (items.every(item => item === null || typeof item !== 'object')) {
        lines.push({ path, value: items })
        return
      }
      items.forEach((item, index) => walk(item, [...path, String(index)]))
      return
    }
    if (node && typeof node === 'object') {
      const keys = Object.keys(node).filter(key => !key.startsWith('$'))
      if (!keys.length && path.length) { lines.push({ path, value: {} }); return }
      for (const key of keys) walk(node[key], [...path, key])
      return
    }
    lines.push({ path, value: node })
  }
  walk(root, [])
  const out = []
  let chars = 0
  let truncated = false
  for (const line of lines) {
    const text = line.path.join('.') + '：' + (Array.isArray(line.value) ? line.value.map(formatValue).join('、') || '（無）' : formatValue(line.value))
      + (isHidden(line.path, patterns) ? '（' + HIDDEN_NOTE + '）' : '')
    if (chars + text.length + 1 > maxChars) { truncated = true; break }
    out.push(text)
    chars += text.length + 1
  }
  if (truncated) out.push('（變量太多，已截斷；其餘 ' + (lines.length - out.length) + ' 項未列出）')
  return { text: out.join('\n'), truncated, chars }
}

/** 沒有聲明或聲明有錯時的預設參考資料：召回的世界書＋完整變量快照（沒有 MVU 時只有召回世界書）。 */
export function defaultFallbackReference({ recalled = '', variables = null, mvuVisibility = null } = {}) {
  const blocks = []
  if (recalled && recalled.trim()) blocks.push(recalled.trim())
  const snapshot = renderVariableSnapshot(variables, { mvuVisibility })
  if (snapshot.text) blocks.push('目前狀態：\n' + snapshot.text)
  return { text: blocks.join('\n\n'), snapshotTruncated: snapshot.truncated }
}
