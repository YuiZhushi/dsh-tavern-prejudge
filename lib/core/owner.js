// 變量歸屬（設計.md §7.1「路徑歸屬」、聲明規格.md §1.6）：哪些 MVU 路徑歸程序管、哪些程序和書記共同管。
// - 程序（program）：書記每輪都跳過；結算時書記若還是改了，改回程序的值（沒變化的輪就是本輪開始時的值）。
// - 共同（shared）：只在本輪程序改了它時書記跳過，其他輪書記照正文更新。
// - 沒列到的歸書記。
// 路徑一律用 stat_data 底下的鍵陣列表示（不含開頭的 mvu）。

import { valueAt } from './settle.js'

function clone(value) {
  return value === null || typeof value !== 'object' ? value : JSON.parse(JSON.stringify(value))
}
function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}
function isContainer(value) {
  return value !== null && typeof value === 'object'
}
function key(segments) {
  return segments.join('\u0000')
}
/** a 是不是 b 本身或 b 的上層。 */
export function covers(a, b) {
  return a.length <= b.length && a.every((part, index) => part === b[index])
}
export function joinPath(segments) {
  return segments.join('.')
}

/**
 * 把三個來源合成歸屬表（規格 §1.6）：
 * - auto：從 change 步驟推出來的路徑，預設歸程序；
 * - program、shared：作者在 settle 裡列的。
 * 作者列的比自動推出的優先：自動推出的路徑本身或上層被作者列了，就照作者的；
 * 作者自己列的兩份之間，判斷一個路徑歸誰看最接近它的那一條（寫得比較細的為準）。
 * 回傳 { program: 程序管的路徑（最上層，不含被共同蓋住的）, except: 程序路徑底下例外歸共同的, shared: 所有共同路徑 }，都照深度排好。
 */
export function resolveOwnership({ auto = [], program = [], shared = [] } = {}) {
  const table = new Map()
  const explicit = [...program, ...shared]
  for (const segments of auto) if (segments.length && !explicit.some(item => covers(item, segments))) table.set(key(segments), { segments, owner: 'program' })
  for (const segments of program) if (segments.length) table.set(key(segments), { segments, owner: 'program' })
  for (const segments of shared) if (segments.length) table.set(key(segments), { segments, owner: 'shared' })
  const entries = [...table.values()].sort((a, b) => a.segments.length - b.segments.length)
  const parentOwner = entry => {
    let best = null
    for (const other of entries) {
      if (other === entry || other.segments.length >= entry.segments.length || !covers(other.segments, entry.segments)) continue
      if (!best || other.segments.length > best.segments.length) best = other
    }
    return best ? best.owner : null
  }
  const out = { program: [], except: [], shared: [] }
  for (const entry of entries) {
    const above = parentOwner(entry)
    if (entry.owner === 'program' && above !== 'program') out.program.push(entry.segments)
    if (entry.owner === 'shared') {
      out.shared.push(entry.segments)
      if (above === 'program') out.except.push(entry.segments)
    }
  }
  return out
}

/** 一個路徑歸誰：看最接近它的那一條，'program'、'shared' 或 null（書記）。 */
export function ownerOf(ownership, segments) {
  let best = null
  const consider = (list, owner) => {
    for (const item of list || []) if (covers(item, segments) && (!best || item.length > best.length)) best = { owner, length: item.length }
  }
  consider(ownership && ownership.program, 'program')
  consider(ownership && ownership.shared, 'shared')
  return best ? best.owner : null
}

/**
 * 告知書記的兩份清單（設計 §7.1 第 1 點）：
 * - skip：程序管的路徑，加上本輪（含順延補寫）change 動到、但沒被程序路徑蓋住的路徑；
 * - except：程序路徑底下照常更新的例外（本輪 change 剛好動到的不列，它已在 skip 裡）。
 * changed 是寫回清單動到的路徑（鍵陣列）。回傳路徑文字。
 */
export function skipLists(ownership, changed) {
  const skip = []
  const add = segments => { const text = joinPath(segments); if (text && !skip.includes(text)) skip.push(text) }
  for (const segments of ownership ? ownership.program : []) add(segments)
  for (const segments of changed || []) {
    if (ownership && ownerOf(ownership, segments) === 'program') continue
    add(segments)
  }
  const except = []
  for (const segments of ownership ? ownership.except : []) {
    if ((changed || []).some(item => same(item, segments))) continue
    const text = joinPath(segments)
    if (!except.includes(text)) except.push(text)
  }
  return { skip, except }
}

/** 跳過段落文字；兩份清單都空時回傳空字串（不注入）。 */
export function skipText(lists, texts) {
  if (!lists || !lists.skip.length) return ''
  let out = String(texts.skip || '') + '\n' + lists.skip.map(path => '- ' + path).join('\n')
  if (lists.except.length) out += '\n' + String(texts.except || '') + '\n' + lists.except.map(path => '- ' + path).join('\n')
  return out
}

/**
 * 結算時要守住的值：程序管的路徑、程序路徑底下的例外，照深度排好。
 * end 是本輪開始的變量套上本輪寫回清單之後的 stat_data（也就是程序認定的結果）。
 */
export function buildGuard(ownership, end) {
  if (!ownership || !ownership.program.length) return []
  const items = [
    ...ownership.program.map(segments => ({ segments, owner: 'program' })),
    ...ownership.except.map(segments => ({ segments, owner: 'shared' })),
  ].sort((a, b) => a.segments.length - b.segments.length)
  return items.map(item => {
    if (item.owner !== 'program') return { segments: item.segments, owner: 'shared' }
    const value = valueAt(end, item.segments)
    return value === undefined ? { segments: item.segments, owner: 'program', missing: true } : { segments: item.segments, owner: 'program', value: clone(value) }
  })
}

function putAt(root, segments, value, missing) {
  const parent = valueAt(root, segments.slice(0, -1))
  if (!isContainer(parent)) return false
  const last = segments[segments.length - 1]
  if (missing) {
    if (Array.isArray(parent) || !Object.prototype.hasOwnProperty.call(parent, last)) return false
    delete parent[last]
    return true
  }
  parent[last] = clone(value)
  return true
}

/**
 * 把程序管的路徑改回 guard 的值（設計 §7.1 第 2 點），直接改 root；例外的路徑保留 root 原本（書記加寫回清單後）的值。
 * 回傳被書記改過、已改回的程序路徑文字。
 */
export function enforceGuard(root, guard) {
  if (!Array.isArray(guard) || !guard.length || !isContainer(root)) return []
  const before = clone(root)
  for (const item of guard) {
    if (!item.segments || !item.segments.length) continue
    if (item.owner === 'program') putAt(root, item.segments, item.value, item.missing)
    else {
      const kept = valueAt(before, item.segments)
      if (kept === undefined) putAt(root, item.segments, null, true)
      else putAt(root, item.segments, kept, false)
    }
  }
  const changed = []
  for (const item of guard) {
    if (item.owner !== 'program') continue
    if (!same(valueAt(before, item.segments), valueAt(root, item.segments))) changed.push(joinPath(item.segments))
  }
  return changed
}
