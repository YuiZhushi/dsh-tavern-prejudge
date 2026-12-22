// 公式語言（聲明規格.md §3.3～§3.5）：解析成樹，再在作用域裡求值。公式是資料，不執行任意程式。
// 語法相容宿主 dsh.rules（check-expr.js），但自己寫：多了 ??、[a, b] 清單、文字裡的 \' 跳脫、路徑片段 [*] $n $* **。
//
// 求值時路徑保留「出處」（Ref：值、原始路徑、所在容器與鍵），pathOf／keyOf／find 用得到；
// 物件型的值另外記在 scope.provenance（WeakMap），所以經過 union 等函數後仍找得回原始路徑。

import { PjError } from './errors.js'
import { FIXED_LIMITS } from './limits.js'

export const RESERVED_ROOTS = ['mvu', 'mvuStart', 'prev', 'sys', 'const']
export const META_KEY = '$meta'
export const META_EXTENSIBLE = '$__META_EXTENSIBLE__$'

const IDENT_START = /[\p{L}_]/u
const IDENT_PART = /[\p{L}\p{N}_]/u
const SAFE_KEY = /^[\p{L}\p{N}_]+$/u

function syntaxError(message, source) {
  return new PjError('PJ_RULE_LOAD_FAILED', '公式寫法錯誤：' + message + (source !== undefined ? '（「' + String(source).slice(0, 80) + '」）' : ''))
}
function typeError(message) {
  return new PjError('PJ_RULE_TYPE', message)
}

// ---------- 斷詞 ----------

export function tokenize(source) {
  const tokens = []
  let i = 0
  const n = source.length
  while (i < n) {
    const ch = source[i]
    if (/\s/.test(ch)) { i++; continue }
    const at = i
    // 「.」後面的數字是鍵名，不是數值：mvu.背包.3號鑰匙、mvu.表.2（規格 §3.5）
    const before = tokens[tokens.length - 1]
    if (/\p{N}/u.test(ch) && before && before.kind === 'op' && before.value === '.') {
      let j = i + 1
      while (j < n && IDENT_PART.test(source[j])) j++
      tokens.push({ kind: 'id', value: source.slice(i, j), at })
      i = j
      continue
    }
    if (/[0-9]/.test(ch)) {
      let j = i
      while (j < n && /[0-9]/.test(source[j])) j++
      if (source[j] === '.' && /[0-9]/.test(source[j + 1] || '')) { j++; while (j < n && /[0-9]/.test(source[j])) j++ }
      tokens.push({ kind: 'num', value: Number(source.slice(i, j)), at })
      i = j
      continue
    }
    if (ch === "'") {
      let j = i + 1, text = ''
      for (;;) {
        if (j >= n) throw syntaxError('文字少了結尾的 \'', source)
        const c = source[j]
        if (c === '\\') {
          const next = source[j + 1]
          if (next === undefined) throw syntaxError('文字少了結尾的 \'', source)
          text += next === 'n' ? '\n' : next === 't' ? '\t' : next
          j += 2
          continue
        }
        if (c === "'") break
        text += c
        j++
      }
      tokens.push({ kind: 'str', value: text, at })
      i = j + 1
      continue
    }
    if (ch === '$') {
      const rest = source.slice(i + 1)
      let match = rest.match(/^[0-9]+/)
      if (match) { tokens.push({ kind: 'keyAt', value: Number(match[0]), at }); i += 1 + match[0].length; continue }
      if (rest[0] === '*') { tokens.push({ kind: 'keys', at }); i += 2; continue }
      match = rest.match(/^[\p{L}\p{N}_$]+/u)
      if (match) { tokens.push({ kind: 'id', value: '$' + match[0], at }); i += 1 + match[0].length; continue }
      throw syntaxError('$ 後面要接數字、* 或名字', source)
    }
    if (IDENT_START.test(ch)) {
      let j = i + 1
      while (j < n && IDENT_PART.test(source[j])) j++
      const word = source.slice(i, j)
      if (word === 'and') tokens.push({ kind: 'op', value: '&&', at })
      else if (word === 'or') tokens.push({ kind: 'op', value: '||', at })
      else if (word === 'not') tokens.push({ kind: 'op', value: '!', at })
      else if (word === 'true' || word === 'false') tokens.push({ kind: 'lit', value: word === 'true', at })
      else if (word === 'null') tokens.push({ kind: 'lit', value: null, at })
      else tokens.push({ kind: 'id', value: word, at })
      i = j
      continue
    }
    const two = source.slice(i, i + 2)
    if (['==', '!=', '<=', '>=', '&&', '||', '??'].includes(two)) { tokens.push({ kind: 'op', value: two, at }); i += 2; continue }
    if ('+-*/%<>!?:(),[].'.includes(ch)) { tokens.push({ kind: 'op', value: ch, at }); i++; continue }
    throw syntaxError('看不懂的字元「' + ch + '」', source)
  }
  return tokens
}

// ---------- 解析 ----------

const BINARY = [['||'], ['&&'], ['==', '!='], ['<', '<=', '>', '>='], ['+', '-'], ['*', '/', '%']]

/** 解析公式，回傳樹。數字、是非直接當字面值。 */
export function parseFormula(source) {
  if (typeof source === 'number' || typeof source === 'boolean' || source === null) return { t: 'lit', v: source }
  if (typeof source !== 'string' || !source.trim()) throw syntaxError('公式不能是空的', source)
  if (source.length > FIXED_LIMITS.formulaLength) throw syntaxError('公式最長 ' + FIXED_LIMITS.formulaLength + ' 個字元', source)
  const tokens = tokenize(source)
  let at = 0, depth = 0
  const peek = (offset = 0) => tokens[at + offset]
  const isOp = (value, offset = 0) => peek(offset) && peek(offset).kind === 'op' && peek(offset).value === value
  const expect = value => {
    if (!isOp(value)) throw syntaxError('這裡應該是「' + value + '」', source)
    at++
  }

  function enter() { if (++depth > FIXED_LIMITS.formulaDepth) throw syntaxError('公式最多巢狀 ' + FIXED_LIMITS.formulaDepth + ' 層', source) }

  function conditional() {
    enter()
    const test = nullish()
    if (!isOp('?')) { depth--; return test }
    at++
    const yes = conditional()
    expect(':')
    const no = conditional()
    depth--
    return { t: 'cond', c: test, a: yes, b: no }
  }
  function nullish() {
    let left = binary(0)
    while (isOp('??')) { at++; left = { t: 'bin', op: '??', a: left, b: binary(0) } }
    return left
  }
  function binary(level) {
    if (level === BINARY.length) return unary()
    let left = binary(level + 1)
    while (peek() && peek().kind === 'op' && BINARY[level].includes(peek().value)) {
      const op = tokens[at++].value
      left = { t: 'bin', op, a: left, b: binary(level + 1) }
    }
    return left
  }
  function unary() {
    if (isOp('!') || isOp('-')) {
      const op = tokens[at++].value
      enter()
      const node = { t: 'un', op, a: unary() }
      depth--
      return node
    }
    return postfix(primary())
  }
  function postfix(node) {
    const segs = []
    for (;;) {
      if (isOp('[')) {
        if (isOp('*', 1) && isOp(']', 2)) { at += 3; segs.push({ k: 'all' }); continue }
        at++
        const expr = conditional()
        expect(']')
        segs.push({ k: 'index', expr })
        continue
      }
      if (isOp('.')) {
        at++
        const token = peek()
        if (!token) throw syntaxError('「.」後面少了名字', source)
        if (token.kind === 'id') { at++; segs.push({ k: 'key', name: token.value }); continue }
        if (token.kind === 'keyAt') { at++; segs.push({ k: 'keyAt', n: token.value }); continue }
        if (token.kind === 'keys') { at++; segs.push({ k: 'keys' }); continue }
        if (isOp('*') && isOp('*', 1)) {
          at += 2
          if (!isOp('.') || !peek(1) || peek(1).kind !== 'id') throw syntaxError('「**」後面要接「.名字」', source)
          at++
          segs.push({ k: 'deep', name: tokens[at++].value })
          continue
        }
        throw syntaxError('「.」後面要接名字', source)
      }
      break
    }
    return segs.length ? { t: 'path', base: node, segs } : node
  }
  function primary() {
    const token = tokens[at++]
    if (!token) throw syntaxError('公式提早結束', source)
    if (token.kind === 'num' || token.kind === 'str' || token.kind === 'lit') return { t: 'lit', v: token.value }
    if (token.kind === 'keyAt' || token.kind === 'keys') throw syntaxError('$n、$* 只能接在路徑後面', source)
    if (token.kind === 'id') {
      if (!isOp('(')) return { t: 'name', name: token.value }
      at++
      if (!Object.prototype.hasOwnProperty.call(FUNCTIONS, token.value)) {
        throw syntaxError('沒有 ' + token.value + '() 這個函數；能用的有 ' + FUNCTION_NAMES.join('、'), source)
      }
      const args = []
      if (!isOp(')')) {
        args.push(conditional())
        while (isOp(',')) { at++; args.push(conditional()) }
      }
      expect(')')
      const spec = FUNCTIONS[token.value]
      if (args.length < spec.min || args.length > spec.max) {
        throw syntaxError(token.value + '() 要 ' + (spec.min === spec.max ? spec.min : spec.min + '～' + (spec.max === Infinity ? '多' : spec.max)) + ' 個參數', source)
      }
      if (token.value === 'find' || token.value === 'findAll') {
        if (args[1].t !== 'lit' || typeof args[1].v !== 'string') throw syntaxError(token.value + '() 的第二個參數要直接寫路徑文字，例如 \'**.效果\'', source)
        args[1] = { t: 'lit', v: args[1].v, segs: parseFragments(args[1].v) }
      }
      if (token.value === 'why' || token.value === 'usedDefault') checkJudgmentRef(token.value, args[0], source)
      return { t: 'call', fn: token.value, args }
    }
    if (token.kind === 'op' && token.value === '(') {
      const inner = conditional()
      expect(')')
      return inner
    }
    if (token.kind === 'op' && token.value === '[') {
      const items = []
      if (!isOp(']')) {
        items.push(conditional())
        while (isOp(',')) { at++; items.push(conditional()) }
      }
      expect(']')
      return { t: 'list', items }
    }
    throw syntaxError('這裡不該出現「' + token.value + '」', source)
  }

  const tree = conditional()
  if (at < tokens.length) throw syntaxError('多出來的「' + (tokens[at].value ?? '') + '」', source)
  return tree
}

/** 解析一段路徑片段（find 的第二個參數），例如 '**.效果'、'[0].name'。 */
export function parseFragments(text) {
  const body = text.startsWith('[') || text.startsWith('.') ? text : '.' + text
  const tree = parseFormula('__x' + body)
  if (tree.t !== 'path' || tree.base.t !== 'name' || tree.base.name !== '__x') throw syntaxError('不是路徑片段', text)
  return tree.segs
}

// why()／usedDefault() 的參數必須直接寫判斷的引用：階段id.判斷id，each 判斷再加 [鍵]；可加 prev. 前綴。
function checkJudgmentRef(fn, arg, source) {
  const ok = arg && arg.t === 'path' && arg.base.t === 'name' && arg.segs.every(seg => seg.k === 'key' || seg.k === 'index')
  if (!ok) throw syntaxError(fn + '() 的參數要直接寫判斷，例如 ' + fn + '(route.kind)', source)
  const isPrev = arg.base.name === 'prev'
  const keys = arg.segs.filter(seg => seg.k === 'key')
  if (isPrev ? keys.length < 2 : keys.length < 1) throw syntaxError(fn + '() 的參數要寫成 階段id.判斷id', source)
  if (fn === 'why' && isPrev) throw syntaxError('why() 不能讀上一輪（上一輪的紀錄可能只剩精簡版，沒有理由）', source)
  if (!isPrev && RESERVED_ROOTS.includes(arg.base.name)) throw syntaxError(fn + '() 的參數要寫判斷，不能是 ' + arg.base.name, source)
}

// ---------- 走訪（給載入檢查用） ----------

/** 依序走過樹的每個節點。 */
export function walkFormula(tree, visit) {
  if (!tree || typeof tree !== 'object') return
  visit(tree)
  if (tree.t === 'path') {
    walkFormula(tree.base, visit)
    for (const seg of tree.segs) if (seg.k === 'index') walkFormula(seg.expr, visit)
  } else if (tree.t === 'call') for (const arg of tree.args) walkFormula(arg, visit)
  else if (tree.t === 'list') for (const item of tree.items) walkFormula(item, visit)
  else if (tree.t === 'un') walkFormula(tree.a, visit)
  else if (tree.t === 'bin') { walkFormula(tree.a, visit); walkFormula(tree.b, visit) }
  else if (tree.t === 'cond') { walkFormula(tree.c, visit); walkFormula(tree.a, visit); walkFormula(tree.b, visit) }
}

/** 公式讀到的根名字（不含函數名）。 */
export function formulaRoots(tree) {
  const names = new Set()
  walkFormula(tree, node => { if (node.t === 'name') names.add(node.name) })
  return names
}

/** 路徑節點的靜態描述：根名＋前面連續的 .鍵（遇到非 .鍵 就停），給載入檢查找「階段.判斷」用。 */
export function staticPath(node) {
  if (node.t === 'name') return [node.name]
  if (node.t !== 'path' || node.base.t !== 'name') return null
  const out = [node.base.name]
  for (const seg of node.segs) {
    if (seg.k !== 'key') break
    out.push(seg.name)
  }
  return out
}

// ---------- 求值 ----------

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function makeRef(value, path, holder = null, key = null) {
  return { value: value === undefined ? null : value, path, holder, key }
}

/**
 * 路徑裡的數字是鍵還是清單位置，看那一層實際是什麼（規格 §3.5），不看寫法：
 * 物件一律當鍵（[2]、.2、['2'] 都是鍵 "2"），清單一律當位置。
 */
export function keyFor(holder, key) {
  if (Array.isArray(holder)) return typeof key === 'string' && /^\d+$/.test(key) ? Number(key) : key
  return isObject(holder) && typeof key === 'number' ? String(key) : key
}

/** 路徑陣列 → 文字，例如 ['mvu','背包',0,'item1'] → mvu.背包[0].item1。 */
export function formatPath(path) {
  if (!path || !path.length) return null
  let out = String(path[0])
  for (const seg of path.slice(1)) {
    if (typeof seg === 'number') out += '[' + seg + ']'
    else if (SAFE_KEY.test(seg) || /^\$[\p{L}\p{N}_$]+$/u.test(seg)) out += '.' + seg
    else out += "['" + String(seg).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "']"
  }
  return out
}

function remember(scope, ref) {
  if (scope.provenance && ref.value !== null && typeof ref.value === 'object' && ref.path) {
    if (!scope.provenance.has(ref.value)) scope.provenance.set(ref.value, ref)
  }
  return ref
}

function child(scope, parent, name) {
  const holder = parent.value
  const key = keyFor(holder, name)
  let value = null
  if (Array.isArray(holder)) value = typeof key === 'number' && key >= 0 && key < holder.length ? holder[key] : null
  else if (isObject(holder)) value = Object.prototype.hasOwnProperty.call(holder, key) ? holder[key] : null
  return remember(scope, makeRef(value, parent.path ? [...parent.path, key] : null, holder, key))
}

function visibleKeys(value) {
  return Object.keys(value).filter(key => key !== META_KEY)
}

function visibleEntries(value) {
  if (Array.isArray(value)) {
    const out = []
    value.forEach((item, index) => { if (item !== META_EXTENSIBLE) out.push(index) })
    return out
  }
  if (isObject(value)) return visibleKeys(value)
  return []
}

function deepFind(scope, start, name, found) {
  const walk = (ref, level) => {
    if (level > FIXED_LIMITS.deepLevels) return
    const value = ref.value
    if (isObject(value) && Object.prototype.hasOwnProperty.call(value, name) && level > 0) {
      found.push(child(scope, ref, name))
      if (found.length > FIXED_LIMITS.deepMatches) throw new PjError('PJ_RULE_LOOP_LIMIT', '「**」找到超過 ' + FIXED_LIMITS.deepMatches + ' 筆')
      return
    }
    for (const key of visibleEntries(value)) walk(child(scope, ref, key), level + 1)
  }
  // 從 start 自己這一層開始找：x.**.效果 包含 x.效果
  const value = start.value
  if (isObject(value) && Object.prototype.hasOwnProperty.call(value, name)) {
    found.push(child(scope, start, name))
    return
  }
  for (const key of visibleEntries(value)) walk(child(scope, start, key), 1)
}

function applySegments(scope, refs, multi, segs) {
  let current = refs
  let isMulti = multi
  segs.forEach((seg, index) => {
    const last = index === segs.length - 1
    const next = []
    for (const ref of current) {
      const value = ref.value
      switch (seg.k) {
        case 'key':
          next.push(child(scope, ref, seg.name))
          break
        case 'index': {
          const key = keyFor(value, evaluate(seg.expr, scope))
          if (Array.isArray(value)) {
            if (typeof key !== 'number' || !Number.isInteger(key)) throw typeError('清單的位置要是整數，拿到 ' + JSON.stringify(key))
            next.push(child(scope, ref, key))
          } else if (isObject(value)) {
            if (typeof key !== 'string' && typeof key !== 'number') throw typeError('物件的鍵要是文字，拿到 ' + JSON.stringify(key))
            next.push(child(scope, ref, String(key)))
          } else next.push(makeRef(null, null))
          break
        }
        case 'all':
          for (const key of visibleEntries(value)) next.push(child(scope, ref, key))
          break
        case 'keyAt': {
          const keys = isObject(value) ? visibleKeys(value) : []
          const key = keys[seg.n]
          if (key === undefined) next.push(makeRef(null, null))
          else if (last) next.push(makeRef(key, ref.path ? [...ref.path, key] : null, value, key))
          else next.push(child(scope, ref, key))
          break
        }
        case 'keys':
          if (isObject(value)) {
            for (const key of visibleKeys(value)) {
              next.push(last ? makeRef(key, ref.path ? [...ref.path, key] : null, value, key) : child(scope, ref, key))
            }
          }
          break
        case 'deep':
          deepFind(scope, ref, seg.name, next)
          break
      }
    }
    if (seg.k === 'all' || seg.k === 'keys' || seg.k === 'deep') isMulti = true
    current = next
  })
  return { refs: current, multi: isMulti }
}

/** 求值並保留出處：回傳 { refs, multi }。 */
export function evaluateRefs(tree, scope) {
  if (tree.t === 'name') {
    const ref = scope.resolve(tree.name)
    if (!ref) throw new PjError('PJ_RULE_PATH_MISSING', '沒有「' + tree.name + '」這個名字', { detail: { name: tree.name } })
    if (!ref.path && ref.value !== null && typeof ref.value === 'object' && scope.provenance && scope.provenance.has(ref.value)) {
      return { refs: [scope.provenance.get(ref.value)], multi: false }
    }
    return { refs: [ref], multi: false }
  }
  if (tree.t === 'path') {
    const base = evaluateRefs(tree.base, scope)
    return applySegments(scope, base.refs, base.multi, tree.segs)
  }
  if (tree.t === 'call' && (tree.fn === 'find' || tree.fn === 'findAll')) {
    const base = evaluateRefs(tree.args[0], scope)
    const found = applySegments(scope, base.refs, base.multi, tree.args[1].segs)
    if (tree.fn === 'find') return { refs: [found.refs.find(ref => ref.value !== null) || makeRef(null, null)], multi: false }
    return { refs: found.refs.filter(ref => ref.value !== null), multi: true }
  }
  const value = evaluate(tree, scope)
  const known = value !== null && typeof value === 'object' && scope.provenance ? scope.provenance.get(value) : null
  return { refs: [known || makeRef(value, null)], multi: false }
}

function refsValue({ refs, multi }) {
  return multi ? refs.map(ref => ref.value) : refs[0].value
}

function asNumber(value, what) {
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    if (value === null) throw typeError(what + ' 拿到空值；沒有值時請用 ?? 給預設，例如 x ?? 0')
    throw typeError(what + ' 需要數字，拿到 ' + JSON.stringify(value) + (typeof value === 'string' ? '（文字請先用 num() 轉）' : ''))
  }
  return value
}

function asList(value, name) {
  if (Array.isArray(value)) return value.filter(item => item !== META_EXTENSIBLE)
  if (isObject(value)) return visibleKeys(value).map(key => value[key])
  throw typeError(name + '() 需要清單，拿到 ' + JSON.stringify(value))
}

function asListOrText(value, name) {
  if (typeof value === 'string') return value
  return asList(value, name)
}

function equals(a, b) {
  return a === b
}

function parseMeter(value, name) {
  if (typeof value === 'number') return { cur: value, cap: null }
  if (typeof value === 'string') {
    const match = value.trim().match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/)
    if (match) return { cur: Number(match[1]), cap: Number(match[2]) }
  }
  throw typeError(name + '() 需要「目前/上限」格式的文字，例如 "62/100"，拿到 ' + JSON.stringify(value))
}

function compareForSort(a, b) {
  if (a === b) return 0
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a) < String(b) ? -1 : 1
}

// 函數表：min／max 是參數個數。call(args, scope, tree) 收到已算好的值。
export const FUNCTIONS = {
  count: { min: 1, max: 2, call: ([list, face], args) => asList(list, 'count').filter(item => args.length < 2 ? Boolean(item) : equals(item, face)).length },
  sum: { min: 1, max: 1, call: ([list]) => asList(list, 'sum').reduce((total, item) => total + asNumber(item, 'sum()'), 0) },
  len: { min: 1, max: 1, call: ([value]) => typeof value === 'string' ? Array.from(value).length : asList(value, 'len').length },
  max: { min: 1, max: Infinity, call: values => Math.max(...values.map(value => asNumber(value, 'max()'))) },
  min: { min: 1, max: Infinity, call: values => Math.min(...values.map(value => asNumber(value, 'min()'))) },
  abs: { min: 1, max: 1, call: ([x]) => Math.abs(asNumber(x, 'abs()')) },
  floor: { min: 1, max: 1, call: ([x]) => Math.floor(asNumber(x, 'floor()')) },
  ceil: { min: 1, max: 1, call: ([x]) => Math.ceil(asNumber(x, 'ceil()')) },
  round: { min: 1, max: 1, call: ([x]) => Math.round(asNumber(x, 'round()')) },
  clamp: { min: 3, max: 3, call: ([x, low, high]) => Math.min(asNumber(high, 'clamp()'), Math.max(asNumber(low, 'clamp()'), asNumber(x, 'clamp()'))) },
  has: { min: 2, max: 2, call: ([container, value]) => {
    const list = asListOrText(container, 'has')
    if (typeof list === 'string') return typeof value === 'string' && list.includes(value)
    return list.some(item => equals(item, value))
  } },
  hasAny: { min: 2, max: 2, call: ([container, wanted]) => {
    const list = asListOrText(container, 'hasAny')
    return asList(wanted, 'hasAny').some(value => typeof list === 'string' ? typeof value === 'string' && list.includes(value) : list.some(item => equals(item, value)))
  } },
  hasAll: { min: 2, max: 2, call: ([container, wanted]) => {
    const list = asListOrText(container, 'hasAll')
    return asList(wanted, 'hasAll').every(value => typeof list === 'string' ? typeof value === 'string' && list.includes(value) : list.some(item => equals(item, value)))
  } },
  get: { min: 3, max: 3, call: ([map, key, fallback]) => isObject(map) && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : fallback },
  join: { min: 1, max: Infinity, call: values => values.map(value => value === null ? '' : String(value)).join('') },
  union: { min: 1, max: Infinity, call: lists => {
    const out = []
    for (const list of lists) for (const item of asList(list, 'union')) if (!out.includes(item)) out.push(item)
    return out
  } },
  keys: { min: 1, max: 1, call: ([map]) => {
    if (!isObject(map)) throw typeError('keys() 需要物件，拿到 ' + JSON.stringify(map))
    return visibleKeys(map)
  } },
  range: { min: 1, max: 1, call: ([n]) => {
    const count = asNumber(n, 'range()')
    if (!Number.isInteger(count) || count < 0 || count > 1000) throw typeError('range() 需要 0～1000 的整數')
    return Array.from({ length: count }, (_, index) => index)
  } },
  slice: { min: 2, max: 3, call: ([value, start, end]) => {
    const from = asNumber(start, 'slice()')
    const to = end === undefined || end === null ? undefined : asNumber(end, 'slice()')
    if (typeof value === 'string') return Array.from(value).slice(from, to).join('')
    return asList(value, 'slice').slice(from, to)
  } },
  sortBy: { min: 2, max: 3, call: ([list, field, direction]) => {
    if (direction !== undefined && direction !== 'asc' && direction !== 'desc') throw typeError('sortBy() 的第三個參數只能是 \'asc\' 或 \'desc\'')
    const items = asList(list, 'sortBy').slice()
    const pick = item => isObject(item) && Object.prototype.hasOwnProperty.call(item, field) ? item[field] : null
    items.sort((a, b) => compareForSort(pick(a), pick(b)))
    if (direction === 'desc') {
      const withValue = items.filter(item => pick(item) !== null).reverse()
      return [...withValue, ...items.filter(item => pick(item) === null)]
    }
    return items
  } },
  num: { min: 1, max: 1, call: ([value]) => {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value.trim()))) return Number(value.trim())
    throw typeError('num() 轉不成數字：' + JSON.stringify(value))
  } },
  text: { min: 1, max: 1, call: ([value]) => value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value) },
  cur: { min: 1, max: 1, call: ([value]) => parseMeter(value, 'cur').cur },
  cap: { min: 1, max: 1, call: ([value]) => {
    const meter = parseMeter(value, 'cap')
    if (meter.cap === null) throw typeError('cap() 需要「目前/上限」格式的文字')
    return meter.cap
  } },
  // 下面幾個由 evaluate 特別處理（需要出處或靜態參數）
  find: { min: 2, max: 2, special: true },
  findAll: { min: 2, max: 2, special: true },
  pathOf: { min: 1, max: 1, special: true },
  keyOf: { min: 1, max: 1, special: true },
  why: { min: 1, max: 1, special: true },
  usedDefault: { min: 1, max: 1, special: true },
}
export const FUNCTION_NAMES = Object.keys(FUNCTIONS)

function judgmentMeta(tree, scope) {
  const arg = tree.args[0]
  const segs = arg.segs.map(seg => seg.k === 'key' ? { k: 'key', name: seg.name } : { k: 'index', value: evaluate(seg.expr, scope) })
  return scope.judgment ? scope.judgment(arg.base.name, segs) : null
}

/** 求值，回傳一般的值；有 [*]、$*、** 的路徑回傳清單。 */
export function evaluate(tree, scope) {
  switch (tree.t) {
    case 'lit': return tree.v
    case 'list': return tree.items.map(item => evaluate(item, scope))
    case 'name':
    case 'path':
      return refsValue(evaluateRefs(tree, scope))
    case 'un': {
      const value = evaluate(tree.a, scope)
      return tree.op === '!' ? !value : -asNumber(value, '負號')
    }
    case 'cond': return evaluate(tree.c, scope) ? evaluate(tree.a, scope) : evaluate(tree.b, scope)
    case 'bin': {
      if (tree.op === '&&') return evaluate(tree.a, scope) ? evaluate(tree.b, scope) : false
      if (tree.op === '||') { const left = evaluate(tree.a, scope); return left ? left : evaluate(tree.b, scope) }
      if (tree.op === '??') { const left = evaluate(tree.a, scope); return left === null || left === undefined ? evaluate(tree.b, scope) : left }
      const a = evaluate(tree.a, scope), b = evaluate(tree.b, scope)
      if (tree.op === '==') return equals(a, b)
      if (tree.op === '!=') return !equals(a, b)
      const x = asNumber(a, '「' + tree.op + '」'), y = asNumber(b, '「' + tree.op + '」')
      switch (tree.op) {
        case '<': return x < y
        case '<=': return x <= y
        case '>': return x > y
        case '>=': return x >= y
        case '+': return x + y
        case '-': return x - y
        case '*': return x * y
        case '/': if (y === 0) throw new PjError('PJ_RULE_DIV_ZERO', '除以零'); return x / y
        case '%': if (y === 0) throw new PjError('PJ_RULE_DIV_ZERO', '除以零'); return x % y
      }
      break
    }
    case 'call': {
      const spec = FUNCTIONS[tree.fn]
      if (!spec.special) {
        const args = tree.args.map(arg => evaluate(arg, scope))
        return spec.call(args, args)
      }
      switch (tree.fn) {
        case 'find':
        case 'findAll':
          return refsValue(evaluateRefs(tree, scope))
        case 'pathOf': {
          const result = evaluateRefs(tree.args[0], scope)
          const paths = result.refs.map(ref => {
            // 判斷的答案是生成選項的 ID 時，換成那個選項原本的路徑（聲明規格 §4.3「找回原始資料」）
            const mapped = scope.optionPath && ref.path ? scope.optionPath(ref.path, ref.value) : null
            if (mapped) return mapped
            const text = formatPath(ref.path)
            if (text && scope.paths && ref.value !== null && typeof ref.value === 'object') scope.paths.set(text, ref.value)
            return text
          })
          return result.multi ? paths : paths[0]
        }
        case 'keyOf': {
          const result = evaluateRefs(tree.args[0], scope)
          const keys = result.refs.map(ref => typeof ref.key === 'string' ? ref.key : null)
          return result.multi ? keys : keys[0]
        }
        case 'why': {
          const meta = judgmentMeta(tree, scope)
          return meta && typeof meta.reason === 'string' ? meta.reason : null
        }
        case 'usedDefault': {
          const meta = judgmentMeta(tree, scope)
          return Boolean(meta && meta.usedDefault)
        }
      }
    }
  }
  throw new PjError('PJ_INTERNAL', '公式樹有不認得的節點')
}

/** 求值並保留出處的單一結果（給 each／for／collect 綁定局部名字）。 */
export function evaluateItems(tree, scope) {
  const result = evaluateRefs(tree, scope)
  if (result.multi) return result.refs
  const value = result.refs[0].value
  if (Array.isArray(value)) {
    return visibleEntries(value).map(index => {
      const item = value[index]
      const known = item !== null && typeof item === 'object' && scope.provenance ? scope.provenance.get(item) : null
      return known || (result.refs[0].path ? child(scope, result.refs[0], index) : makeRef(item, null, value, index))
    })
  }
  if (isObject(value)) return visibleKeys(value).map(key => result.refs[0].path ? child(scope, result.refs[0], key) : makeRef(value[key], null, value, key))
  if (value === null) return []
  throw typeError('需要清單或物件，拿到 ' + JSON.stringify(value))
}
