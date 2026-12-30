// 給畫面用的資料整理（介面.md §8.1.1、§8.5.3）：遮蔽、摘要、提示詞結構樹。宿主端和瀏覽器端共用。
// 遮蔽一律在宿主端做完才送到瀏覽器（看不到的值不離開宿主端）。

export const MASK = '●●'

/** 路徑片段符合宿主 mvuVisibility 的隱藏規則（hiddenPatterns 的結果；* 配任何一段），或在被隱藏的路徑底下。 */
export function pathHidden(segments, patterns) {
  if (!Array.isArray(patterns) || !patterns.length) return false
  return patterns.some(pattern => pattern.length <= segments.length && pattern.every((segment, index) => segment === '*' || segment === String(segments[index])))
}

/** 路徑文字拆成片段：a.b、a[2]、a['有-符號']。 */
function splitPath(path) {
  return [...String(path || '').replace(/^mvu(?=\.|\[|$)\.?/, '').matchAll(/\['((?:\\.|[^'\\])*)'\]|\[(\d+)\]|([^.[\]]+)/g)]
    .map(match => match[1] !== undefined ? match[1].replace(/\\(.)/g, '$1') : match[2] !== undefined ? match[2] : match[3])
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

/**
 * 遮蔽一筆裁定紀錄（「查看完整裁定紀錄」關閉時）：
 * - 暗骰（secret）的點數和總和換成 ●●，檢定的難度、差值、檔位等也一起拿掉；同一個階段裡 roll、check 存下的同名結果也換掉；
 * - 暗抽（pick 的 secret）的抽到什麼、候選、個數一起拿掉，同名結果和它在 MVU 的位置也遮住；
 * - 隱藏路徑（mvuVisibility）的變量變化，前後值換成 ●●；整個物件、整項的內容裡有隱藏路徑的也一樣。
 * 回傳新物件，masked 記有沒有遮掉東西（畫面在第一次出現處附說明）。
 */
export function maskRecord(record, { full = false, hidden = [] } = {}) {
  if (!record || typeof record !== 'object') return record
  const out = clone(record)
  out.masked = false
  if (full) return out
  const secretNames = new Map() // 階段 → Set(結果名)
  for (const roll of Array.isArray(out.rolls) ? out.rolls : []) {
    if (!roll.secret) continue
    if (roll.type === 'pick') for (const key of ['pool', 'candidates', 'picked', 'count']) roll[key] = null
    else {
      roll.faces = null
      roll.total = MASK
      delete roll.dropped
      if (roll.check) roll.check = null
    }
    roll.masked = true
    out.masked = true
    if (!secretNames.has(roll.stage)) secretNames.set(roll.stage, new Set())
    secretNames.get(roll.stage).add(roll.name)
  }
  // 紀錄太大、擲骰明細已經拿掉時（core/record.js 的 fitRecord），照另外留下的名字遮
  for (const { stage, name } of Array.isArray(out.secretNames) ? out.secretNames : []) {
    out.masked = true
    if (!secretNames.has(stage)) secretNames.set(stage, new Set())
    secretNames.get(stage).add(name)
  }
  for (const [stageId, names] of secretNames) {
    const stage = out.stages && out.stages[stageId]
    if (stage && stage.results && typeof stage.results === 'object') {
      for (const name of names) if (Object.prototype.hasOwnProperty.call(stage.results, name)) stage.results[name] = MASK
      // 位置會說出抽到誰
      if (stage.origins) for (const name of names) delete stage.origins[name]
      if (Array.isArray(stage.trackers)) stage.trackers = stage.trackers.filter(item => !names.has(item.at[0]))
    }
  }
  const maskChange = change => {
    const segments = splitPath(change.path)
    // 整個物件、整項的內容裡有隱藏的路徑：整行遮住
    const holds = hidden.some(pattern => pattern.length > segments.length && segments.every((segment, index) => pattern[index] === '*' || pattern[index] === segment))
    if (!holds && !pathHidden(segments, hidden)) return change
    out.masked = true
    const masked = { ...change, masked: true }
    for (const key of ['from', 'to', 'value', 'scribe', 'before', 'after']) if (masked[key] !== undefined && masked[key] !== null) masked[key] = MASK
    return masked
  }
  if (Array.isArray(out.changes)) out.changes = out.changes.map(maskChange)
  if (out.settle && Array.isArray(out.settle.changes)) out.settle.changes = out.settle.changes.map(maskChange)
  return out
}

/**
 * 一輪的摘要（A1 第二行、A3 收合行、B1 輪次清單）：
 * { kind: normal|fallback, reused, rejudge, events, changes（null＝還沒結算）, stages, calls, seconds }
 */
export function recordSummary(record, { reused = false } = {}) {
  if (!record || typeof record !== 'object') return null
  const order = Array.isArray(record.order) ? record.order : []
  const stageCount = order.length || (record.stages ? Object.keys(record.stages).length : 0)
  const changes = record.settle && Array.isArray(record.settle.changes) ? record.settle.changes.length : null
  return {
    kind: record.kind === 'fallback' ? 'fallback' : 'normal',
    reused: !!(reused || record.reused),
    rejudge: Number.isInteger(record.rejudge) ? record.rejudge : 0,
    events: Array.isArray(record.events) ? record.events.length : 0,
    changes,
    stages: stageCount,
    calls: record.calls || 0,
    seconds: Number.isFinite(record.ms) ? Math.round(record.ms / 100) / 10 : null,
  }
}

/** fallback 的原因寫成一句（A3 展開、B1 摘要下一行）。 */
export function fallbackReason(record) {
  if (!record || record.kind !== 'fallback') return null
  const error = record.error || {}
  const failed = (record.order || []).find(item => item.failed)
  const where = failed ? '階段 ' + (failed.label || failed.id) : error.stage ? error.stage : null
  return { where, code: error.code || null, message: error.message || '' }
}

/**
 * 提示詞結構樹（介面 §8.1.3）：寫作請求的 parts 依區分組。
 * comparison 是 compareSnapshots 的結果，用來標出哪幾區命中快取（斷點之前的都命中）。
 * 回傳 [{ id, label, chars, cached: true|false|null, volatile, text?, children? }]
 */
export function promptTree(parts, comparison) {
  const list = Array.isArray(parts) ? parts : []
  const snapshotIds = list.filter(part => part.id !== 'tail').map(part => part.id)
  const breakIndex = !comparison || comparison.first ? -1 : comparison.breakAt ? comparison.breakAt.index : snapshotIds.length
  const cachedOf = id => {
    if (breakIndex < 0) return null
    const index = snapshotIds.indexOf(id)
    return index >= 0 && index < breakIndex
  }
  // empty：這一區目前沒有內容時的說明（例如 ① 後面的其他插件固定規則，M9a）
  const leaf = part => ({ id: part.id, label: part.label || part.id, chars: (part.text || '').length, cached: cachedOf(part.id), volatile: !!part.volatile, text: part.text || '', ...(part.empty ? { empty: part.empty } : {}) })
  const group = (id, label, children, cached) => ({ id, label, chars: children.reduce((total, item) => total + item.chars, 0), cached, volatile: children.some(item => item.volatile), children })
  const allCached = items => {
    if (!items.length || items.some(item => item.cached === null)) return null
    return items.every(item => item.cached)
  }
  const out = []
  const system = list.filter(part => part.role === 'system').map(leaf)
  if (system.length) out.push(group('system', 'system', system, allCached(system)))
  const tail = list.filter(part => part.inTail).map(leaf)
  let history = []
  const flushHistory = () => {
    if (!history.length) return
    out.push(group('history', '歷史窗口（' + history.length + ' 則）', history, allCached(history)))
    history = []
  }
  for (const part of list) {
    if (part.role === 'system' || part.inTail) continue
    if (part.id.startsWith('history:')) { history.push(leaf(part)); continue }
    flushHistory()
    if (part.id === 'tail') out.push(group('tail', part.label || '④ 本輪末段', tail.length ? tail : [leaf(part)], breakIndex < 0 ? null : allCached(tail)))
    else out.push(leaf(part))
  }
  flushHistory()
  return out
}

/** 判定、潤飾請求的結構樹：system 和 user 兩區。 */
export function plainTree(system, user) {
  const out = []
  if (system) out.push({ id: 'system', label: 'system', chars: system.length, cached: null, volatile: false, text: system })
  if (user) out.push({ id: 'user', label: 'user', chars: user.length, cached: null, volatile: false, text: user })
  return out
}
