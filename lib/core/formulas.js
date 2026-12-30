// 共用公式 formulas（聲明規格.md §1.7）：把 { "傷害(攻, 防)": "@{…}" } 編成公式表，載入檢查和執行共用。
// 表是 Map：名字 → { name, params, tree, key }；key 是聲明裡的原文（錯誤位置用）。執行在 formula.js 的 evaluateTracked。

import { walkFormula, staticPath, RESERVED_ROOTS, RESERVED_FUNCTIONS } from './formula.js'
import { FIXED_LIMITS } from './limits.js'

const NAME = /^[\p{L}_][\p{L}\p{N}_]*$/u
const KEYWORDS = ['and', 'or', 'not', 'true', 'false', 'null']

/** 拆左邊的寫法：'傷害(攻, 防)' → { name, params }；不對回傳 { problem }。 */
export function parseSignature(key) {
  if (/[（），、]/.test(key)) return { problem: '括號和逗號要用半形，例如 "傷害(攻, 防)"' }
  const match = /^\s*([^()]*?)\s*\(([^()]*)\)\s*$/.exec(key)
  if (!match) return { problem: '左邊要寫成 名字(參數, 參數)，沒有參數也要寫 ()，例如 "傷害(攻, 防)"、"熟客()"' }
  const name = match[1]
  const params = match[2].trim() ? match[2].split(',').map(item => item.trim()) : []
  for (const [what, word] of [['公式名', name], ...params.map(item => ['參數名', item])]) {
    if (!NAME.test(word)) return { problem: what + '「' + word + '」只能用中文、英文、數字和底線，不能用數字開頭' }
    if (KEYWORDS.includes(word)) return { problem: what + '不能用「' + word + '」，那是公式的保留字' }
  }
  if (RESERVED_FUNCTIONS.includes(name)) return { problem: '「' + name + '」是內建函數，請換一個名字' }
  for (const param of params) if (RESERVED_ROOTS.includes(param)) return { problem: '參數名「' + param + '」和保留根名重複' }
  const twice = params.find((param, index) => params.indexOf(param) !== index)
  if (twice) return { problem: '參數名「' + twice + '」重複了' }
  return { name, params }
}

/** 公式裡叫到的共用公式：[呼叫節點]。 */
export function sharedCalls(tree) {
  const out = []
  walkFormula(tree, node => { if (node.t === 'call' && node.shared) out.push(node) })
  return out
}

/** 一個呼叫寫得對不對：公式存在、參數個數。沒問題回傳 null。 */
export function callProblem(node, table) {
  const spec = table && table.get(node.fn)
  if (!spec) {
    const names = table ? [...table.keys()] : []
    return '沒有 ' + node.fn + '() 這個函數或共用公式；' + (names.length ? '這張卡的共用公式有 ' + names.join('、') + '；' : '') + '內建函數有 ' + RESERVED_FUNCTIONS.join('、')
  }
  if (node.args.length !== spec.params.length) return node.fn + '() 要 ' + spec.params.length + ' 個參數（' + spec.key.trim() + '），這裡寫了 ' + node.args.length + ' 個'
  return null
}

/** 這些公式連同它們叫到的共用公式（公式再叫的也算），每個公式本體只列一次。 */
export function withCalled(formulas, table) {
  const out = [...formulas]
  const seen = new Set()
  for (let index = 0; index < out.length; index++) {
    for (const { fn } of sharedCalls(out[index])) {
      if (seen.has(fn) || !table.has(fn)) continue
      seen.add(fn)
      out.push(table.get(fn).tree)
    }
  }
  return { formulas: out, names: seen }
}

/**
 * 公式讀到的固定路徑（staticPath），連叫到的共用公式一起看，參數換成傳進去的路徑：
 * h(x) 是 x.好感、寫 h(mvu.老周) 時，會走到 ['mvu','老周','好感']。公式表有錯（繞回自己、算太多次）時不能用。
 */
export function readPaths(tree, table, visit, bound = new Map()) {
  const resolve = node => {
    const parts = staticPath(node)
    if (!parts || !bound.has(parts[0])) return parts
    const base = bound.get(parts[0])
    return base && [...base, ...parts.slice(1)]
  }
  walkFormula(tree, node => {
    const parts = resolve(node)
    if (parts) visit(parts)
    if (node.t !== 'call' || !node.shared || !table.has(node.fn)) return
    const { params, tree: body } = table.get(node.fn)
    const whole = arg => arg && (arg.t === 'name' || (arg.t === 'path' && arg.segs.every(seg => seg.k === 'key')))
    readPaths(body, table, visit, new Map(params.map((param, index) => [param, whole(node.args[index]) ? resolve(node.args[index]) : null])))
  })
}

/**
 * 繞回自己、算太多次：[{ name, message }]。次數照寫法數：1 加上裡面每個呼叫的次數，每個公式只算一次，不展開。
 * 沒有這個上限的話，公式互相叫幾層就會爆量，而求值中途停不下來。
 */
export function costProblems(table) {
  const problems = []
  const cost = new Map() // 名字 → 次數；'doing' 是正在算
  const visit = (name, trail) => {
    if (cost.get(name) === 'doing') {
      problems.push({ name, message: '共用公式繞回自己：' + [...trail.slice(trail.indexOf(name)), name].join(' → ') })
      return 0
    }
    if (cost.has(name)) return cost.get(name)
    if (trail.length > FIXED_LIMITS.formulaCalls) return 1 // 最上面那個一定超過了，不再往下（幾千層會爆掉呼叫堆疊）
    cost.set(name, 'doing')
    let total = 1
    for (const { fn } of sharedCalls(table.get(name).tree)) if (table.has(fn)) total += visit(fn, [...trail, name])
    if (total > FIXED_LIMITS.formulaCalls) {
      problems.push({ name, message: '「' + name + '()」連同它叫到的公式，一次要算超過 ' + FIXED_LIMITS.formulaCalls + ' 次，請拆小' })
      total = 0 // 只在超過的那個公式報，不讓叫它的公式也跟著報
    }
    cost.set(name, total)
    return total
  }
  for (const name of table.keys()) visit(name, [])
  return problems
}
