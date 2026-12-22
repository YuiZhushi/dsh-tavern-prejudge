// 結算與變量寫回的純邏輯（設計.md §7.1、§7.3）：本輪 change 整理成寫回清單、套到書記更新後的變量、
// 宿主拒絕時還原被拒的路徑。告知書記跳過的路徑在 owner.js。

import { hashText } from './hash.js'

function clone(value) {
  return value === null || typeof value !== 'object' ? value : JSON.parse(JSON.stringify(value))
}
function isContainer(value) {
  return value !== null && typeof value === 'object'
}
function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** 讀一個路徑；中途不存在就回傳 undefined。 */
export function valueAt(root, segments) {
  let node = root
  for (const segment of segments) {
    if (!isContainer(node) || !Object.prototype.hasOwnProperty.call(node, segment)) return undefined
    node = node[segment]
  }
  return node
}

/** 正文雜湊（設計 §7.3）：先拿掉所有空白再算，宿主存檔時調整換行、空白也認得出來。 */
export function bodyHash(text) {
  return hashText(String(text || '').replace(/\s+/g, ''))
}

/** 路徑文字去掉開頭的 mvu.，給書記看的寫法。 */
export function plainPath(path) {
  return String(path || '').replace(/^mvu\.?/, '')
}

/**
 * 本輪 change 清單 → 寫回清單（設計 §7.1 第 2 點），working 是裁定跑完的工作副本根。
 * - set、add：同一個路徑只留一項，值用工作副本裡的最終結果（不重放加減；maxStep 夾過的也算在內）。
 * - push：加在哪個清單、加了什麼；put：哪個物件的哪個鍵、值；remove：刪哪一項，附上刪之前的值（找清單裡的那一項用）。
 * 順序照 change 的先後。
 */
export function buildOps(changes, working) {
  const ops = []
  const setAt = new Map()
  for (const change of Array.isArray(changes) ? changes : []) {
    if (!change || !Array.isArray(change.segments)) continue
    if (change.op === 'set' || change.op === 'add') {
      if (setAt.has(change.path)) continue
      setAt.set(change.path, ops.length)
      ops.push({ op: 'set', path: change.path, segments: change.segments.slice() })
    } else if (change.op === 'push') {
      ops.push({ op: 'push', path: change.path, segments: change.segments.slice(0, -1), value: clone(change.after) })
    } else if (change.op === 'put') {
      ops.push({ op: 'put', path: change.path, segments: change.segments.slice(), value: clone(change.after) })
    } else if (change.op === 'remove') {
      ops.push({ op: 'remove', path: change.path, segments: change.segments.slice(), before: clone(change.before) })
    }
  }
  for (const op of ops) if (op.op === 'set') op.value = clone(valueAt(working, op.segments))
  return ops
}

/**
 * 寫回清單套到 root（stat_data）上，直接改 root。回傳沒套上的項目說明。
 * - set：父層還在就覆蓋；最終值不存在（本輪之後又刪掉）就略過。
 * - push：清單還在就加在最後；put：物件還在就設那個鍵。
 * - remove：物件刪那個鍵；清單先找和刪之前一樣的那一項（書記可能動過清單），找不到才照位置。
 */
export function applyOps(root, ops) {
  const skipped = []
  for (const op of Array.isArray(ops) ? ops : []) {
    const segments = op.segments || []
    if (op.op === 'push') {
      const list = valueAt(root, segments)
      if (Array.isArray(list)) list.push(clone(op.value))
      else skipped.push(plainPath(op.path) + '：清單不在了，沒加上')
      continue
    }
    if (!segments.length) { skipped.push(plainPath(op.path) + '：不能整個換掉'); continue }
    const parent = valueAt(root, segments.slice(0, -1))
    const key = segments[segments.length - 1]
    if (!isContainer(parent)) { skipped.push(plainPath(op.path) + '：上一層不在了'); continue }
    if (op.op === 'set' || op.op === 'put') {
      if (op.value === undefined) continue
      parent[key] = clone(op.value)
    } else if (op.op === 'remove') {
      if (Array.isArray(parent)) {
        let index = parent.findIndex(item => same(item, op.before))
        if (index < 0 && typeof key === 'number' && key < parent.length) index = key
        if (index >= 0) parent.splice(index, 1)
        else skipped.push(plainPath(op.path) + '：要刪的那一項已經不在')
      } else if (Object.prototype.hasOwnProperty.call(parent, key)) delete parent[key]
    }
  }
  return skipped
}

/** 寫回清單動到的路徑（不重複，照順序），給書記跳過用。 */
export function opPaths(ops) {
  const out = []
  for (const op of Array.isArray(ops) ? ops : []) {
    const path = plainPath(op.path)
    if (path && !out.includes(path)) out.push(path)
  }
  return out
}

/** 宿主寫入閘門的 JSON Pointer（/stat_data/a/b）→ stat_data 底下的路徑片段。 */
export function pointerSegments(pointer) {
  const parts = String(pointer || '').split('/').slice(1).map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'))
  return parts[0] === 'stat_data' ? parts.slice(1) : parts
}

/** 被拒絕的路徑還原成 source（書記更新後）的值；source 沒有這個路徑就刪掉。 */
export function restorePaths(target, source, segmentsList) {
  for (const segments of segmentsList) {
    if (!segments.length) continue
    const parent = valueAt(target, segments.slice(0, -1))
    if (!isContainer(parent)) continue
    const key = segments[segments.length - 1]
    const original = valueAt(source, segments)
    if (original === undefined) {
      if (Array.isArray(parent)) continue
      delete parent[key]
    } else parent[key] = clone(original)
  }
}

// ---------- 變量變化清單（介面 §8.5.3，設計 §7.2） ----------

export const PREVIEW_MAX = 120

/** 值的簡短文字：字串照原樣，其他寫成 JSON；太長截斷。沒有值（不存在）是 null。 */
export function previewValue(value, max = PREVIEW_MAX) {
  if (value === undefined) return null
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.length > max ? text.slice(0, max) + '…' : text
}

/** 寫回清單每一項附上「改之前」的值（本輪開始、補完順延之後的工作副本），結算時拿來列變量變化。push 不用。 */
export function withFrom(ops, start) {
  return (Array.isArray(ops) ? ops : []).map(op => op.op === 'push' ? op : { ...op, from: previewValue(valueAt(start, op.segments || [])) })
}

/**
 * 這一輪實際寫回的變量變化（一路徑一行）：
 * { path, kind: set|new|delete|transient|push|reverted, from, to, value?, scribe?, reverted?, rejected?, deferredFrom? }
 * transient：本輪新增又刪除（改之前沒有、改之後也沒有）。
 * end 是寫回後的值，scribe 是書記結算後、插件寫回前的值；reverted 是 enforceGuard 回傳的路徑，rejected 是宿主拒絕的片段。
 */
export function variableChanges({ ops, end, scribe, reverted = [], rejected = [], deferredFrom = null }) {
  const list = []
  const byPath = new Map()
  for (const op of Array.isArray(ops) ? ops : []) {
    const path = plainPath(op.path)
    if (!path) continue
    if (op.op === 'push') { list.push({ path, kind: 'push', value: previewValue(op.value), ...(deferredFrom ? { deferredFrom } : {}) }); continue }
    const to = valueAt(end, op.segments || [])
    const from = op.op === 'remove' && op.from === undefined ? previewValue(op.before) : (op.from === undefined ? null : op.from)
    const kindOf = (before, after) => after === undefined ? (before === null ? 'transient' : 'delete') : before === null ? 'new' : 'set'
    const item = byPath.get(path)
    if (item) { item.to = previewValue(to); item.kind = kindOf(item.from, to); continue }
    const kind = kindOf(from, to)
    const entry = { path, kind, from, to: previewValue(to), ...(deferredFrom ? { deferredFrom } : {}) }
    byPath.set(path, entry)
    list.push(entry)
  }
  for (const failure of Array.isArray(rejected) ? rejected : []) {
    const path = (failure.segments || []).join('.')
    const entry = byPath.get(path)
    if (entry) entry.rejected = true
  }
  for (const path of Array.isArray(reverted) ? reverted : []) {
    const segments = path.split('.')
    const scribeText = previewValue(valueAt(scribe, segments))
    const entry = byPath.get(path)
    if (entry) { entry.reverted = true; entry.scribe = scribeText; continue }
    const kept = previewValue(valueAt(end, segments))
    list.push({ path, kind: 'reverted', from: kept, to: kept, reverted: true, scribe: scribeText })
  }
  return list
}
