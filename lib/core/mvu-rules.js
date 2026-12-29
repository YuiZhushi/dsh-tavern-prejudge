// change 對齊 MVU 規則（聲明規格.md §5.4）：書記不能做的，插件也不能做。
// 規則從卡片初值（<initvar>）讀：可擴展標記、$meta.limits。開局後變量裡的標記會被移除，所以不讀工作副本的。
// 寫法比照宿主 mvu-limits.js（只讀，不 import）：limits 的鍵相對該層物件，多層用 /，* 表示每一項，名稱裡的 / 寫 ~1。

import { PjError } from './errors.js'
import { META_KEY, META_EXTENSIBLE } from './formula.js'

const METER = /^\s*(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)\s*$/

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function decode(segment) {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~')
}
function changeError(message, path) {
  return new PjError('PJ_RULE_CHANGE_INVALID', message, { detail: { path: path || '' } })
}

/** "62/100" → { cur, cap }；不是這種文字回傳 null。 */
export function parseMeterText(value) {
  const match = typeof value === 'string' ? METER.exec(value) : null
  return match ? { cur: Number(match[1]), cap: Number(match[2]) } : null
}

/** 清單位置一律當成 *（可擴展和範圍對整個清單的每一項都一樣）。 */
function pattern(segments) {
  return segments.map(segment => typeof segment === 'number' ? '*' : String(segment))
}
function matches(rule, segments) {
  if (rule.length !== segments.length) return false
  return rule.every((segment, index) => segment === '*' || segment === String(segments[index]) || (typeof segments[index] === 'number' && segment === '*'))
}

function normalizeLimit(rule) {
  if (!isObject(rule)) return null
  const out = {}
  for (const key of ['min', 'max', 'cap', 'maxStep']) if (typeof rule[key] === 'number' && Number.isFinite(rule[key])) out[key] = rule[key]
  for (const key of ['integer', 'meter', 'clamp']) if (rule[key] === true) out[key] = true
  if (Array.isArray(rule.values) && rule.values.length) out.values = rule.values.filter(value => value === null || typeof value !== 'object')
  return Object.keys(out).length ? out : null
}

/**
 * 從初值建立規則表。initvar 是 readInitvar 的結果：{ kind: 'json', value } | { kind: 'unparsed', value } | null。
 * 回傳 { known, extensible: [片段樣式], limits: [{ segments, rule }] }；known = false 時表示讀不到全部初值（不檢查可擴展）；
 * 讀得懂的那部分仍然取出範圍（limits），因為宿主寫回時也會照它檢查。
 */
export function buildMvuRules(initvar) {
  const rules = { known: false, extensible: [], limits: [] }
  if (!initvar || !isObject(initvar.value)) return rules
  rules.known = initvar.kind === 'json'
  const root = isObject(initvar.value.stat_data) ? initvar.value.stat_data : initvar.value
  const walk = (node, segments) => {
    if (Array.isArray(node)) {
      if (node.includes(META_EXTENSIBLE)) rules.extensible.push(pattern(segments))
      node.forEach((item, index) => { if (item !== META_EXTENSIBLE) walk(item, [...segments, index]) })
      return
    }
    if (!isObject(node)) return
    const meta = isObject(node[META_KEY]) ? node[META_KEY] : null
    if (meta && meta.extensible === true) rules.extensible.push(pattern(segments))
    if (meta && isObject(meta.limits)) {
      for (const [key, raw] of Object.entries(meta.limits)) {
        const rule = normalizeLimit(raw)
        if (!rule) continue
        const relative = key.split('/').map(decode)
        if (relative.some(segment => !segment || segment === META_KEY)) continue
        rules.limits.push({ segments: [...pattern(segments), ...relative], rule })
      }
    }
    for (const [key, child] of Object.entries(node)) if (key !== META_KEY) walk(child, [...segments, key])
  }
  walk(root, [])
  return rules
}

/** 這一層可不可以新增或刪除（初值有標可擴展，或工作副本本身還帶著標記）。 */
export function isExtensible(rules, segments, container) {
  if (Array.isArray(container) && container.includes(META_EXTENSIBLE)) return true
  if (isObject(container) && isObject(container[META_KEY]) && container[META_KEY].extensible === true) return true
  if (!rules || !rules.known) return true
  return rules.extensible.some(rule => matches(rule, segments))
}

/** 這個位置的取值範圍；有多條符合時取最後寫的那條（較內層的覆蓋較外層的）。 */
export function limitFor(rules, segments) {
  if (!rules) return null
  let found = null
  for (const item of rules.limits) if (matches(item.segments, segments)) found = item.rule
  return found
}

function describe(rule) {
  const parts = []
  if (rule.values) parts.push('只能是 ' + rule.values.map(value => JSON.stringify(value)).join('、'))
  if (rule.integer) parts.push('要是整數')
  if (rule.min !== undefined) parts.push('不小於 ' + rule.min)
  if (rule.max !== undefined) parts.push('不大於 ' + rule.max)
  if (rule.cap !== undefined) parts.push('上限固定 ' + rule.cap)
  return parts.join('，')
}

/**
 * 依範圍檢查一個新值（每次 change 當下，§5.4 第 2 條）。回傳 { value, note }：
 * 有 clamp 就夾回並附說明；沒有 clamp、或違反 values／integer（不夾），丟 PJ_RULE_CHANGE_INVALID。
 */
export function enforceLimit(rule, value, pathText) {
  if (!rule) return { value, note: null }
  if (rule.meter) {
    const meter = parseMeterText(value)
    if (!meter) throw changeError(pathText + ' 要寫成「目前/上限」，例如 "62/100"，算出來是 ' + JSON.stringify(value), pathText)
    let { cur, cap } = meter
    if (!Number.isInteger(cur) || !Number.isInteger(cap)) throw changeError(pathText + ' 的目前值和上限要是整數', pathText)
    const notes = []
    const low = rule.min !== undefined ? rule.min : 0
    if (rule.cap !== undefined && cap !== rule.cap) {
      if (!rule.clamp) throw changeError(pathText + ' 的上限固定是 ' + rule.cap, pathText)
      notes.push('上限 ' + cap + ' → ' + rule.cap); cap = rule.cap
    }
    if (rule.max !== undefined && cap > rule.max) {
      if (!rule.clamp) throw changeError(pathText + ' 的上限不能超過 ' + rule.max, pathText)
      notes.push('上限 ' + cap + ' → ' + rule.max); cap = rule.max
    }
    if (cur > cap || cur < low) {
      if (!rule.clamp) throw changeError(pathText + ' 的目前值要在 ' + low + '～' + cap + ' 之間，算出來是 ' + cur, pathText)
      const next = Math.min(cap, Math.max(low, cur))
      notes.push(cur + ' → 夾到 ' + next); cur = next
    }
    return { value: cur + '/' + cap, note: notes.length ? pathText + '：' + notes.join('，') : null }
  }
  if (rule.values && !rule.values.some(item => item === value)) throw changeError(pathText + ' ' + describe({ values: rule.values }) + '，算出來是 ' + JSON.stringify(value), pathText)
  if (typeof value === 'number') {
    if (rule.integer && !Number.isInteger(value)) throw changeError(pathText + ' 要是整數，算出來是 ' + value, pathText)
    const low = rule.min, high = rule.max
    if ((low !== undefined && value < low) || (high !== undefined && value > high)) {
      if (!rule.clamp) throw changeError(pathText + ' 超出範圍（' + describe(rule) + '），算出來是 ' + value, pathText)
      const next = Math.min(high !== undefined ? high : Infinity, Math.max(low !== undefined ? low : -Infinity, value))
      return { value: next, note: pathText + '：' + value + ' → 夾到 ' + next }
    }
  } else if ((rule.min !== undefined || rule.max !== undefined || rule.integer) && value !== null) {
    throw changeError(pathText + ' 要是數字（' + describe(rule) + '），算出來是 ' + JSON.stringify(value), pathText)
  }
  return { value, note: null }
}

/**
 * 裁定跑完時的 maxStep 檢查（§5.4 第 2 條）：拿最後的值和 mvuStart 比。
 * touched 是本輪改過的值 [{ start, end }]：同一個值在本輪開始時、裁定跑完時的路徑（清單刪過項目時兩個不一樣）。
 * read(root, segments)／write(root, segments, value) 由呼叫端提供。
 * 回傳夾回的說明清單；沒有 clamp 而超過時丟錯。
 */
export function enforceMaxStep(rules, { working, start, touched, read, write }) {
  const notes = []
  if (!rules) return notes
  for (const { start: from, end: segments } of touched) {
    const rule = limitFor(rules, segments)
    if (!rule || rule.maxStep === undefined || rule.meter) continue
    const after = read(working, segments)
    const before = read(start, from)
    if (typeof after !== 'number' || typeof before !== 'number') continue
    const delta = after - before
    if (Math.abs(delta) <= rule.maxStep) continue
    const pathText = 'mvu.' + segments.join('.')
    if (!rule.clamp) throw changeError(pathText + ' 本輪淨變化 ' + delta + ' 超過上限 ' + rule.maxStep, pathText)
    const next = before + Math.sign(delta) * rule.maxStep
    write(working, segments, next)
    notes.push(pathText + '：本輪淨變化 ' + delta + ' → 夾到 ' + (next - before))
  }
  return notes
}
