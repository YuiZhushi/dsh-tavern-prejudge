// 結算與變量寫回的純邏輯（設計.md §7.1、§7.3）：本輪 change 整理成寫回清單、套到書記更新後的變量、
// 宿主拒絕時還原被拒的路徑。告知書記跳過的路徑在 owner.js。

import { hashText } from './hash.js'
import { formatPath } from './formula.js'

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
 * 本輪 change 清單 → 寫回清單（設計 §7.1 第 2 點）：照 change 的先後一步一步重做，每一步都是當時的路徑和當時的值。
 * - set、add：記改完的值（不重放加減）。同一個路徑改好幾次只留一項；中間那個清單刪過項目、或它的上層整個換掉時分開記，
 *   因為同一個路徑前後可能不是同一項。
 * - push：加在哪個清單的第幾個、加了什麼；put：哪個物件的哪個鍵、值；remove：刪哪一項，附上刪之前的值。
 */
export function buildOps(changes) {
  const ops = []
  const latest = new Map() // 路徑 → 可以直接更新的那一項
  const forget = parent => { for (const [path, op] of latest) if (below(op.segments, parent) || same(op.segments, parent)) latest.delete(path) }
  for (const change of Array.isArray(changes) ? changes : []) {
    if (!change || !Array.isArray(change.segments)) continue
    const segments = change.segments.slice()
    if (change.op === 'set' || change.op === 'add') {
      const plain = !isContainer(change.before) && !isContainer(change.after)
      const last = ops[ops.length - 1]
      const again = plain ? latest.get(change.path) : last && last.op === 'set' && last.path === change.path ? last : null
      if (again) { again.value = clone(change.after); continue }
      const op = { op: 'set', path: change.path, segments, value: clone(change.after) }
      ops.push(op)
      if (plain) latest.set(change.path, op)
      else forget(segments)
      continue
    }
    if (change.op === 'push') ops.push({ op: 'push', path: change.path, segments: segments.slice(0, -1), at: segments[segments.length - 1], value: clone(change.after) })
    else if (change.op === 'put') ops.push({ op: 'put', path: change.path, segments, value: clone(change.after) })
    else if (change.op === 'remove') ops.push({ op: 'remove', path: change.path, segments, before: clone(change.before) })
    // push 只加在最後，不影響別的位置
    const removal = change.op === 'remove' && listRemoval(ops[ops.length - 1])
    if (change.op !== 'push') forget(removal ? removal.list : segments)
  }
  return ops
}

// ---- 清單刪過項目時，同一項前後的位置不一樣 ----

const below = (path, parent) => path.length > parent.length && parent.every((key, index) => key === path[index])
/** 刪的是清單的第幾項：{ list, at }；不是刪清單項目就 null。 */
function listRemoval(op) {
  const at = op.op === 'remove' ? op.segments[op.segments.length - 1] : null
  return typeof at === 'number' ? { list: op.segments.slice(0, -1), at } : null
}
/** op 有沒有把 path 的上層整個換掉，而且中間隔著清單（換掉後同一個位置不一定是同一項）。 */
const replaces = (op, path) => (op.op === 'set' || op.op === 'put') && below(path, op.segments) && path.slice(op.segments.length).some(key => typeof key === 'number')
const moved = (path, depth, step) => path.map((key, index) => index === depth ? key + step : key)

/**
 * 寫回清單第 index 項指的東西，在本輪開始時的路徑：{ path, replaced }。本輪才加進清單的是 null。
 * replaced：它在本輪整個換掉的內容裡，而且隔著清單，和開始時的那一項不一定是同一個。
 */
export function startOf(ops, index) {
  let path = ops[index].segments
  let replaced = false
  for (let i = index - 1; i >= 0; i--) {
    const op = ops[i]
    const removal = listRemoval(op)
    if (removal) {
      if (below(path, removal.list) && path[removal.list.length] >= removal.at) path = moved(path, removal.list.length, 1)
    } else if (op.op === 'push') {
      if (Number.isInteger(op.at) && below(path, op.segments) && path[op.segments.length] === op.at) return null
    } else if (replaces(op, path)) replaced = true
  }
  return { path, replaced }
}

/** 本輪改過、最後還在的值：[{ start, end }]（maxStep 用）。本輪才加進清單的沒有開始時的值、整個清單被換掉的認不出是哪一項，不列。 */
export function changedValues(changes) {
  const ops = buildOps(changes)
  const out = new Map()
  ops.forEach((op, index) => {
    if (op.op !== 'set' && op.op !== 'put') return
    const start = startOf(ops, index)
    const end = endOf(ops, index)
    if (start && end && !start.replaced && !end.replaced) out.set(JSON.stringify(end.path), { start: start.path, end: end.path })
  })
  return [...out.values()]
}

/** 寫回清單第 index 項指的東西，全部做完（含 later）之後的路徑：{ path, replaced }；已經從清單刪掉就是 null。 */
export function endOf(ops, index, later = []) {
  if (listRemoval(ops[index])) return null
  let path = ops[index].segments
  let replaced = false
  for (const op of [...ops.slice(index + 1), ...later]) {
    if (op.skipped) continue // 實際沒套上的（只有換算過位置的清單才有）
    if (replaces(op, path)) replaced = true
    const removal = listRemoval(op)
    if (!removal || !below(path, removal.list)) continue
    const at = path[removal.list.length]
    if (at === removal.at) return null
    if (at > removal.at) path = moved(path, removal.list.length, -1)
  }
  return { path, replaced }
}

/** push 進去的那一項最後的樣子：{ value }；後來又刪掉就是 null。只照寫回清單算，不讀存檔。ops、later 要是同一套位置（換算過的）。 */
function pushedItem(ops, index, later) {
  const own = ops[index]
  const box = { value: clone(own.value) }
  if (!Number.isInteger(own.at)) return box // 1.2.0 以前的寫回清單沒記位置
  let path = [...own.segments, own.at]
  for (const op of [...ops.slice(index + 1), ...later]) {
    if (op.skipped) continue
    if (replaces(op, path)) return box
    if (below(op.segments, path) || same(op.segments, path)) {
      if (listRemoval(op) && same(op.segments, path)) return null
      applyOps(box, [{ ...op, segments: ['value', ...op.segments.slice(path.length)] }])
      continue
    }
    const removal = listRemoval(op)
    if (removal && below(path, removal.list) && path[removal.list.length] >= removal.at) {
      if (path[removal.list.length] === removal.at) return null
      path = moved(path, removal.list.length, -1)
    }
  }
  return box
}

// ---- 程序加進清單的項目：裁定時的位置和存檔裡實際的位置（設計 §7.1） ----
//
// 書記可能也往同一個清單加了、刪了東西，所以程序 push 的那一項在存檔裡不一定是裁定時算的第幾個。
// 每一項記一筆 { id, path, actual }：path 是裁定時的路徑，actual 是存檔裡實際的路徑。
// - actual 是 null：那一項沒加進去，或已經不在了，之後指到它的修改都略過；
// - path 是 null：這一輪的寫回清單指不到它（舊版日誌沒記位置），只留著給後面的輪認。
// 「還在」的對照裡，兩份路徑各自跟著清單刪項目往前補。

const startsWith = (path, head) => path.length >= head.length && head.every((key, index) => key === path[index])

/** 裁定時的路徑 → 實際路徑：{ path }；指到沒加進去的項目、或會落在別的程序項目上時是 { problem }。 */
function resolvePath(items, segments) {
  let owner = null
  for (const item of items) if (item.path && startsWith(segments, item.path) && (!owner || item.path.length > owner.path.length)) owner = item
  if (owner && !owner.actual) return { problem: '那一項沒加進清單' }
  const path = owner ? [...owner.actual, ...segments.slice(owner.path.length)] : segments
  const depth = owner ? owner.actual.length : 0
  // 指的不是程序加的項目，實際位置上卻是程序加的那一項：書記刪過東西，位置對不上了
  if (items.some(item => item !== owner && item.path && item.actual && item.actual.length > depth && startsWith(path, item.actual))) return { problem: '清單被書記改過，找不到原本那一項' }
  return { path }
}

/** field（path 或 actual）這一份路徑跟著清單刪掉第 at 項：後面的往前補；剛好是那一項或在它底下的交給 gone。 */
function shiftRemoved(items, field, list, at, gone) {
  for (const item of items.slice()) {
    const path = item[field]
    if (!path || !below(path, list)) continue
    if (path[list.length] === at) gone(item)
    else if (path[list.length] > at) item[field] = moved(path, list.length, -1)
  }
}

/** 一輪的寫回清單照順序套到 root 上。items 是對照表（直接改）；skipped 收沒套上的說明。回傳每一項實際改在哪裡。 */
function applyRound(root, { turn = null, ops }, items, skipped) {
  const drop = item => { const index = items.indexOf(item); if (index >= 0) items.splice(index, 1) }
  const lose = item => { item.actual = null }
  const placed = []
  const list = Array.isArray(ops) ? ops : []
  list.forEach((op, index) => {
    const segments = op.segments || []
    const skip = (why, extra) => { skipped.push(plainPath(op.path) + '：' + why); placed.push({ ...op, skipped: true, why, ...extra }) }
    const found = resolvePath(items, segments)
    if (op.op === 'push') {
      const target = found.path ? valueAt(root, found.path) : undefined
      const item = { id: [turn, index], path: Number.isInteger(op.at) ? [...segments, op.at] : null, actual: null }
      if (Array.isArray(target)) {
        item.actual = [...found.path, target.length]
        target.push(clone(op.value))
        placed.push({ ...op, segments: found.path, ...(item.path ? { at: target.length - 1 } : {}) })
      } else skip(found.problem || '清單不在了，沒加上', { lost: !found.path })
      items.push(item) // 沒有位置（1.2.0 以前的日誌）也要登記，後面的輪才認得它
      return
    }
    const removal = listRemoval(op)
    // 裁定時的位置：不管實際有沒有套上都要跟著變，後面的路徑是照裁定時的樣子寫的
    const settleRuled = () => {
      if (removal) shiftRemoved(items, 'path', removal.list, removal.at, drop)
      else for (const item of items.slice()) if (item.path && (op.op === 'remove' ? startsWith(item.path, segments) : below(item.path, segments))) drop(item)
    }
    if (!segments.length) { skip('不能整個換掉'); return }
    const own = removal ? items.find(item => item.path && item.path.length === segments.length && startsWith(item.path, segments)) : null
    // 刪清單項目：先找上層，位置另外找；其他：整條路徑換算
    const at = removal && !own ? resolvePath(items, removal.list) : found
    if (!at.path) { settleRuled(); skip(at.problem, { lost: true }); return }
    const where = removal && !own ? [...at.path, removal.at] : at.path
    const parent = valueAt(root, where.slice(0, -1))
    let key = where[where.length - 1]
    if (!isContainer(parent)) { settleRuled(); skip('上一層不在了', { segments: where }); return }
    if (op.op === 'set' || op.op === 'put') {
      if (op.value === undefined) { placed.push({ ...op, segments: where, skipped: true }); return }
      settleRuled()
      if (Array.isArray(parent) && !(key < parent.length)) { skip('清單沒有這個位置了', { segments: where }); return }
      for (const item of items) if (item.actual && below(item.actual, where)) lose(item)
      parent[key] = clone(op.value)
      placed.push({ ...op, segments: where })
      return
    }
    if (op.op !== 'remove') { placed.push(op); return }
    if (Array.isArray(parent)) {
      const base = where.slice(0, -1)
      if (!own) {
        // 刪的不是程序加的項目：程序加的那幾項不算在內，免得內容剛好一樣時刪錯
        const taken = new Set(items.filter(item => item.path && item.actual && item.actual.length === base.length + 1 && startsWith(item.actual, base)).map(item => item.actual[base.length]))
        const matches = position => !taken.has(position) && same(parent[position], op.before)
        const wanted = key
        key = matches(wanted) ? wanted : parent.findIndex((value, position) => matches(position))
        if (key < 0 && typeof wanted === 'number' && wanted < parent.length && !taken.has(wanted)) key = wanted
      }
      settleRuled()
      if (!(key >= 0 && key < parent.length)) { skip('要刪的那一項已經不在', { segments: where }); return }
      parent.splice(key, 1)
      shiftRemoved(items, 'actual', base, key, lose)
      placed.push({ ...op, segments: [...base, key] })
      return
    }
    settleRuled()
    for (const item of items) if (item.actual && startsWith(item.actual, where)) lose(item)
    if (Object.prototype.hasOwnProperty.call(parent, key)) delete parent[key]
    placed.push({ ...op, segments: where })
  })
  return placed
}

/**
 * 一輪或好幾輪（順延的在前）的寫回清單依序套到 root（stat_data）上，直接改 root。
 * rounds：[{ turn, ops, landed }]。landed 是前面幾輪加進清單的項目在「那一輪開始時」的位置 [[輪號, 第幾項, 路徑]]；
 * 每一輪的寫回清單都照自己那一輪的位置寫，所以換一輪就換一份對照（設計 §7.3）。沒有 landed（1.3.0 以前的日誌）就照原本的位置。
 * 回傳 { skipped: 沒套上的說明, placed: 每一輪實際改在哪裡（和 ops 一一對應）, landed: 還在的項目現在的位置，給下一輪用 }。
 */
export function applyRounds(root, rounds) {
  const skipped = []
  const placed = []
  const items = []
  for (const round of rounds) {
    for (const item of items) item.path = null
    for (const [turn, index, path] of Array.isArray(round.landed) ? round.landed : []) {
      const known = items.find(item => item.id[0] === turn && item.id[1] === index)
      if (known) known.path = path.slice()
      else items.push({ id: [turn, index], path: path.slice(), actual: null }) // 那一輪作廢了：指到它的修改略過
    }
    placed.push(applyRound(root, round, items, skipped))
  }
  return { skipped, placed, landed: items.filter(item => item.actual).map(item => [...item.id, item.actual.slice()]) }
}

/** landed 只留這一輪的寫回清單會用到的：改到那一項，或改到同一個清單的其他項。順延很多輪時日誌才不會一直變大。 */
export function neededLanded(landed, ops) {
  const list = Array.isArray(ops) ? ops : []
  return (Array.isArray(landed) ? landed : []).filter(([, , path]) => list.some(op => below(op.segments || [], path.slice(0, -1))))
}

/**
 * 一份寫回清單套到 root 上。回傳沒套上的項目說明。
 * - set：父層還在就覆蓋；清單已經沒有那個位置就略過並提醒。
 * - push：清單還在就加在最後，記下實際是第幾個，後面指到它的修改跟著換位置；put：物件還在就設那個鍵。
 * - remove：物件刪那個鍵；清單先看原位置是不是刪之前的那一項，不是就在清單裡找（書記可能動過清單），都沒有才照位置。
 */
export function applyOps(root, ops) {
  return applyRounds(root, [{ ops }]).skipped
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

/**
 * 被拒絕的路徑還原成 source（書記更新後）的值；source 沒有這個路徑就刪掉。
 * 路徑在本輪刪過項目的清單裡時，位置已經對不上，整個清單還原。回傳實際還原的路徑片段。
 */
export function restorePaths(target, source, segmentsList, ops = []) {
  const shape = segments => JSON.stringify(segments.map(key => (typeof key === 'number' || /^\d+$/.test(key) ? '*' : key)))
  const shrunk = new Set((Array.isArray(ops) ? ops : []).map(op => listRemoval(op)).filter(Boolean).map(removal => shape(removal.list)))
  const restored = []
  for (const full of segmentsList) {
    if (!full.length) continue
    const depth = full.findIndex((key, index) => shrunk.has(shape(full.slice(0, index))) && Array.isArray(valueAt(source, full.slice(0, index))))
    const segments = depth > 0 ? full.slice(0, depth) : full
    if (restored.some(done => same(done, segments))) continue
    restored.push(segments)
    const parent = valueAt(target, segments.slice(0, -1))
    if (!isContainer(parent)) continue
    const key = segments[segments.length - 1]
    const original = valueAt(source, segments)
    if (original === undefined) {
      if (Array.isArray(parent)) continue
      delete parent[key]
    } else parent[key] = clone(original)
  }
  return restored
}

// ---------- 變量變化清單（介面 §8.5.3，設計 §7.2） ----------

export const PREVIEW_MAX = 120

/** 值的簡短文字：字串照原樣，其他寫成 JSON；太長截斷。沒有值（不存在）是 null。 */
export function previewValue(value, max = PREVIEW_MAX) {
  if (value === undefined) return null
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.length > max ? text.slice(0, max) + '…' : text
}

/** 寫回清單每一項附上「改之前」的值（start：本輪開始、補完順延之後的變量），結算時拿來列變量變化。push 不用。 */
export function withFrom(ops, start) {
  const list = Array.isArray(ops) ? ops : []
  return list.map((op, index) => {
    if (op.op === 'push') return op
    const origin = startOf(list, index)
    return { ...op, from: origin ? previewValue(valueAt(start, origin.path)) : null }
  })
}

/**
 * 這一輪實際寫回的變量變化（一路徑一行）：
 * { path, kind: set|new|delete|transient|push|reverted, from, to, value?, scribe?, reverted?, rejected?, deferredFrom? }
 * transient：本輪新增又刪除（改之前沒有、改之後也沒有）。
 * 清單項目的 path 是本輪開始時的位置，刪掉的列成 delete；只是往前補位的不列。本輪加進清單的只列一行 push，值是最後的樣子。
 * placed 是 applyRounds 換算過位置的 ops（位置和裁定時一樣就不用給），later 是同一次寫回裡排在後面的，也要換算過；
 * end 是寫回後的值，applied 是套完寫回清單、還沒守住程序路徑時的值，沒給就看 end；
 * ruled：程序守住的路徑最後就是裁定時的樣子，所以照裁定時的位置看 end：{ covers(路徑), placed, later }；
 * scribe 是書記結算後、插件寫回前的值；
 * reverted 是 enforceGuard 改回的路徑，給一段一段的（鍵名可能含「.」），rejected 是宿主拒絕的片段。
 */
export function variableChanges({ ops, placed = ops, end, applied = end, ruled = null, later = [], scribe, reverted = [], rejected = [], deferredFrom = null }) {
  const list = []
  const byPath = new Map()
  const byEnd = new Map() // 寫回後的路徑 → 那一行（reverted 用寫回後的路徑）
  const all = Array.isArray(ops) ? ops : []
  const extra = deferredFrom ? { deferredFrom } : {}
  // 宿主拒絕、已還原的路徑（restorePaths 的回傳，數字鍵可能是文字）
  const refused = (Array.isArray(rejected) ? rejected : []).map(failure => (failure.segments || []).map(String))
  const isRefused = path => refused.some(item => item.length && item.length <= path.length && item.every((key, index) => key === String(path[index])))
  all.forEach((op, index) => {
    const path = plainPath(op.path)
    if (!path) return
    const origin = startOf(all, index)
    const kept = !!ruled && ruled.covers(op.segments)
    const real = (kept ? ruled.placed : placed) || all
    const next = kept ? ruled.later : later
    if (real[index].lost) return // 沒套上，原因在提醒裡
    if (!origin) return // 本輪才加進清單的：push 那一行已經是最後的樣子
    const label = origin.path === op.segments ? path : plainPath(formatPath(['mvu', ...origin.path]))
    if (op.op === 'push') {
      const item = pushedItem(real, index, next)
      list.push({ path: label, ...(item ? { kind: 'push', value: previewValue(item.value) } : { kind: 'transient', from: null, to: null }), ...extra, ...(isRefused(origin.path) ? { rejected: true } : {}) })
      return
    }
    let last = endOf(real, index, next)
    // 所在的清單整個被換掉：同一個位置不一定是同一項，看換掉的那一行
    if (origin.replaced || (last && last.replaced)) return
    // 所在的清單因為宿主拒絕整個還原了：項目回到開始時的位置
    const restored = refused.some(item => item.length < origin.path.length && item.every((key, at) => key === String(origin.path[at])))
    if (restored) last = origin
    if (!last && !listRemoval(op)) return // 後來整項從清單刪掉了，看刪除那一行
    const to = last ? valueAt(kept || restored || isRefused(last.path) ? end : applied, last.path) : undefined
    const from = op.op === 'remove' && op.from === undefined ? previewValue(op.before) : (op.from === undefined ? null : op.from)
    const kindOf = (before, after) => after === undefined ? (before === null ? 'transient' : 'delete') : before === null ? 'new' : 'set'
    let item = byPath.get(label)
    if (item) { item.to = previewValue(to); item.kind = kindOf(item.from, to) }
    else {
      item = { path: label, kind: kindOf(from, to), from, to: previewValue(to), ...extra }
      byPath.set(label, item)
      list.push(item)
    }
    if (last && isRefused(last.path)) item.rejected = true
    if (last) byEnd.set(last.path.join('.'), item)
  })
  for (const entryPath of Array.isArray(reverted) ? reverted : []) {
    const path = Array.isArray(entryPath) ? entryPath.join('.') : entryPath
    const segments = Array.isArray(entryPath) ? entryPath : path.split('.')
    const scribeText = previewValue(valueAt(scribe, segments))
    const entry = byEnd.get(path)
    if (entry) { entry.reverted = true; entry.scribe = scribeText; continue }
    const kept = previewValue(valueAt(end, segments))
    // 路徑和其他行同一種寫法（['Lv.1'].好），隱藏數值才認得出來
    list.push({ path: Array.isArray(entryPath) ? plainPath(formatPath(['mvu', ...entryPath])) : path, kind: 'reverted', from: kept, to: kept, reverted: true, scribe: scribeText })
  }
  return list
}
