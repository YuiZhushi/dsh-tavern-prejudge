// @ 模板（聲明規格.md §3.1、§3.2）。
//   @{公式}  @[\d]  @[材料:名字]  @if(…) @elif(…) @else @end  @each(公式 as 名字[, sep '文字']) … @end  @@
// 換行規則：一整行只有流程控制標籤時，那一行不輸出、也不留空行。
// 型別規則：沒有 @ 是字面值；整欄只有一個 @{…} 保留算出來的型別；其他情況一律是文字。

import { PjError } from './errors.js'
import { parseFormula, evaluate, evaluateItems, walkFormula, trackerOf, trackedText, bindTracker } from './formula.js'

function loadError(message, source) {
  return new PjError('PJ_RULE_LOAD_FAILED', '模板寫法錯誤：' + message + (source !== undefined ? '（' + String(source).slice(0, 60) + '）' : ''))
}
function renderError(message) {
  return new PjError('PJ_RULE_TEMPLATE', message)
}

const LOCAL_NAME = /^[\p{L}_][\p{L}\p{N}_]*$/u

// 從 start 開始找到對應的結尾字元，跳過 '…' 文字（含 \' 跳脫）與巢狀括號。
export function scanClose(source, start, open, close) {
  let depth = 1
  for (let i = start; i < source.length; i++) {
    const ch = source[i]
    if (ch === "'") {
      i++
      while (i < source.length && source[i] !== "'") { if (source[i] === '\\') i++; i++ }
      if (i >= source.length) return -1
      continue
    }
    if (ch === open) depth++
    else if (ch === close && --depth === 0) return i
  }
  return -1
}

function parseSep(text, source) {
  const body = text.slice(1, -1)
  let out = ''
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '\\') {
      const next = body[++i]
      if (next === undefined) throw loadError('sep 的文字寫法錯誤', source)
      out += next === 'n' ? '\n' : next === 't' ? '\t' : next
    } else out += body[i]
  }
  return out
}

/** 斷詞：文字、換行、運算式、控制標籤。 */
function lex(source) {
  const tokens = []
  let text = ''
  const flush = () => { if (text) { tokens.push({ type: 'text', value: text }); text = '' } }
  let i = 0
  while (i < source.length) {
    const ch = source[i]
    if (ch === '\n') { flush(); tokens.push({ type: 'nl' }); i++; continue }
    if (ch !== '@') { text += ch; i++; continue }
    const rest = source.slice(i + 1)
    if (rest[0] === '@') { text += '@'; i += 2; continue }
    if (rest[0] === '{') {
      const end = scanClose(source, i + 2, '{', '}')
      if (end < 0) throw loadError('@{ 少了結尾的 }', source)
      flush()
      const formulaText = source.slice(i + 2, end)
      if (formulaText.includes('@{')) throw loadError('@{ } 裡不能再寫 @{ }，名字直接寫', source)
      tokens.push({ type: 'expr', formula: parseFormula(formulaText), text: formulaText })
      i = end + 1
      continue
    }
    if (rest.startsWith('[\\d]')) { flush(); tokens.push({ type: 'index' }); i += 5; continue }
    if (rest.startsWith('[材料:')) {
      const end = source.indexOf(']', i + 5)
      if (end < 0) throw loadError('@[材料: 少了結尾的 ]', source)
      const name = source.slice(i + 5, end).trim()
      if (!name) throw loadError('@[材料:] 少了材料名字', source)
      flush()
      tokens.push({ type: 'material', name })
      i = end + 1
      continue
    }
    const control = rest.match(/^(each|elif|if)\(/)
    if (control) {
      const open = i + 1 + control[1].length
      const end = scanClose(source, open + 1, '(', ')')
      if (end < 0) throw loadError('@' + control[1] + '( 少了結尾的 )', source)
      const inner = source.slice(open + 1, end)
      flush()
      if (control[1] === 'each') {
        const match = inner.match(/^([\s\S]*\S)\s+as\s+([\p{L}_][\p{L}\p{N}_]*)\s*(?:,\s*sep\s+('(?:\\.|[^'\\])*'))?\s*$/u)
        if (!match) throw loadError('@each 要寫成 @each(清單 as 名字) 或 @each(清單 as 名字, sep \'文字\')', source)
        tokens.push({ type: 'each', formula: parseFormula(match[1]), name: match[2], sep: match[3] ? parseSep(match[3], source) : '' })
      } else {
        tokens.push({ type: control[1], formula: parseFormula(inner) })
      }
      i = end + 1
      continue
    }
    if (rest.startsWith('else')) { flush(); tokens.push({ type: 'else' }); i += 5; continue }
    if (rest.startsWith('end')) { flush(); tokens.push({ type: 'end' }); i += 4; continue }
    throw loadError('看不懂的「@' + rest.slice(0, 6) + '」；要寫 @ 字元請用 @@', source)
  }
  flush()
  return tokens
}

const CONTROL = new Set(['if', 'elif', 'else', 'end', 'each'])

/** 換行規則：只有控制標籤（和空白）的行整行拿掉，連同它的換行。 */
function dropControlLines(tokens) {
  const lines = [[]]
  for (const token of tokens) {
    lines[lines.length - 1].push(token)
    if (token.type === 'nl') lines.push([])
  }
  const out = []
  for (const line of lines) {
    const body = line.filter(token => token.type !== 'nl')
    const controlOnly = body.some(token => CONTROL.has(token.type)) &&
      body.every(token => CONTROL.has(token.type) || (token.type === 'text' && !token.value.trim()))
    if (controlOnly) out.push(...body.filter(token => CONTROL.has(token.type)))
    else out.push(...line)
  }
  return out
}

function buildTree(tokens, source) {
  let at = 0
  function block(stopAt) {
    const nodes = []
    while (at < tokens.length) {
      const token = tokens[at]
      if (stopAt.includes(token.type)) return nodes
      at++
      if (token.type === 'if') {
        const branches = [{ test: token.formula, body: block(['elif', 'else', 'end']) }]
        let otherwise = null
        while (at < tokens.length && tokens[at].type === 'elif') {
          const test = tokens[at++].formula
          branches.push({ test, body: block(['elif', 'else', 'end']) })
        }
        if (at < tokens.length && tokens[at].type === 'else') { at++; otherwise = block(['end', 'elif', 'else']) }
        if (at >= tokens.length || tokens[at].type !== 'end') throw loadError('@if 少了 @end', source)
        at++
        nodes.push({ type: 'if', branches, otherwise })
      } else if (token.type === 'each') {
        const body = block(['end', 'elif', 'else'])
        if (at >= tokens.length || tokens[at].type !== 'end') throw loadError('@each 少了 @end', source)
        at++
        nodes.push({ type: 'each', formula: token.formula, name: token.name, sep: token.sep, body })
      } else if (token.type === 'elif' || token.type === 'else' || token.type === 'end') {
        throw loadError('多出來的 @' + token.type, source)
      } else nodes.push(token)
    }
    return nodes
  }
  const nodes = block([])
  if (at < tokens.length) throw loadError('多出來的 @' + tokens[at].type, source)
  return nodes
}

/**
 * 編譯一個欄位。回傳：
 *   { kind: 'literal', value }                       沒有 @
 *   { kind: 'single', formula, text }                整欄只有一個 @{…}
 *   { kind: 'template', nodes }                      其他（結果一律是文字）
 */
export function compileTemplate(source) {
  if (typeof source !== 'string') return { kind: 'literal', value: source }
  if (!source.includes('@')) return { kind: 'literal', value: source }
  const tokens = lex(source)
  if (tokens.length === 1 && tokens[0].type === 'expr') return { kind: 'single', formula: tokens[0].formula, text: tokens[0].text }
  const nodes = buildTree(dropControlLines(tokens), source)
  const onlyText = nodes.every(node => node.type === 'text' || node.type === 'nl')
  if (onlyText) return { kind: 'literal', value: nodes.map(node => node.type === 'nl' ? '\n' : node.value).join('') }
  return { kind: 'template', nodes }
}

/** 走過編譯結果的每個部分（載入檢查用）：公式、材料嵌入、@[\d]、@each 的局部名字。 */
export function templateParts(compiled) {
  // formulaLocals 和 formulas 一一對應：那條公式所在範圍的 @each 名字
  const parts = { formulas: [], formulaLocals: [], materials: [], usesIndex: false, locals: [] }
  const add = (formula, scope) => { parts.formulas.push(formula); parts.formulaLocals.push(scope) }
  if (compiled.kind === 'single') add(compiled.formula, [])
  const visit = (nodes, scope) => {
    for (const node of nodes) {
      if (node.type === 'expr') add(node.formula, scope)
      else if (node.type === 'material') parts.materials.push(node.name)
      else if (node.type === 'index') parts.usesIndex = true
      else if (node.type === 'if') {
        for (const branch of node.branches) { add(branch.test, scope); visit(branch.body, scope) }
        if (node.otherwise) visit(node.otherwise, scope)
      } else if (node.type === 'each') {
        add(node.formula, scope)
        parts.locals.push(node.name)
        visit(node.body, [...scope, node.name])
      }
    }
  }
  if (compiled.kind === 'template') visit(compiled.nodes, [])
  return parts
}

/** 值放進文字時的寫法。 */
export function toText(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value) && value.every(item => item === null || typeof item !== 'object')) return value.map(toText).join('、')
  return JSON.stringify(value)
}

/** 公式裡有沒有 [*]、$*、**（會算出多個值）。 */
export function hasWildcard(tree) {
  let found = false
  walkFormula(tree, node => {
    if (node.t === 'path' && node.segs.some(seg => seg.k === 'all' || seg.k === 'keys' || seg.k === 'deep')) found = true
  })
  return found
}

// 生成選項逐項渲染（聲明規格 §4.3「key 和 value 裡的 [*]／$* 指同一項」）：有萬用字元的公式取第 ctx.item 個值。
function evaluateField(formula, scope, ctx) {
  const value = evaluate(formula, scope)
  if (typeof ctx.item === 'number' && Array.isArray(value) && hasWildcard(formula)) return ctx.item < value.length ? value[ctx.item] : null
  return value
}

/**
 * 渲染。ctx：{ index?: number, item?: number, material?: (name) => string }。
 * 回傳值的型別照 §3.2。
 */
export function renderTemplate(compiled, scope, ctx = {}) {
  if (compiled.kind === 'literal') return compiled.value
  if (compiled.kind === 'single') return evaluateField(compiled.formula, scope, ctx)
  return renderNodes(compiled.nodes, scope, ctx)
}

function renderNodes(nodes, scope, ctx) {
  let out = ''
  for (const node of nodes) {
    switch (node.type) {
      case 'text': out += node.value; break
      case 'nl': out += '\n'; break
      case 'expr': {
        const value = evaluateField(node.formula, scope, ctx)
        out += typeof ctx.expr === 'function' ? ctx.expr(value, node.formula, scope) : toText(value)
        break
      }
      case 'index':
        if (typeof ctx.index !== 'number') throw renderError('@[\\d] 只能用在逐項展開的地方（options 的 key／value、each.key）')
        out += String(ctx.index)
        break
      case 'material':
        if (typeof ctx.material !== 'function') throw renderError('這裡不能用 @[材料:' + node.name + ']')
        out += ctx.material(node.name)
        break
      case 'if': {
        const branch = node.branches.find(item => evaluate(item.test, scope))
        if (branch) out += renderNodes(branch.body, scope, ctx)
        else if (node.otherwise) out += renderNodes(node.otherwise, scope, ctx)
        break
      }
      case 'each': {
        const items = evaluateItems(node.formula, scope)
        out += items.map(ref => renderNodes(node.body, scope.child({ [node.name]: ref }), ctx)).join(node.sep)
        break
      }
    }
  }
  return out
}

// ---------- 路徑欄位（§3.5「路徑裡的 @{…}」） ----------

const MARK = '\u0000' // 代入值的記號：\0編號\0，等路徑切好段才換成值，值裡的 . [ ] ' 就不會被當成路徑語法
const MARKS = /\u0000(\d+)\u0000/g

function quoteBody(text) {
  return text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

/**
 * 渲染路徑欄位（change 的目標、mvu 材料的 paths），回傳路徑文字。
 * - 「.」後面、「[ ]」裡的 @{…} 是鍵名的一部分：整段算出來是一個鍵，含 -、空格、. 都可以。
 * - 開頭的 @{…} 是 pathOf 的結果時，換成那一項現在的位置（中間刪過清單前面的項目也不會指錯）。
 * - 開頭的 @{…}（例如 @{pathOf(w)}）、直接接在 ] 或別的 @{…} 後面的，照原樣當成路徑。
 * 代入的鍵名是空的，或是物件、清單，丟 PjError。
 */
export function renderPath(compiledValue, scope, ctx = {}) {
  const compiled = compiledValue.kind === 'field' ? compiledValue.compiled : compiledValue
  const lead = (value, formula, localScope, rest = '') => {
    if (toText(value) === '' && /^(?:$|[.[])/.test(rest)) throw new PjError('PJ_RULE_PATH_MISSING', '路徑開頭的 @{…} 算出來是空的：前面沒有選到，或那一項已經被刪掉了', { detail: { noTarget: true } })
    const tracker = typeof value === 'string' ? trackerOf(formula, localScope) : null
    if (!tracker) return toText(value)
    const now = trackedText(tracker)
    if (!now) throw new PjError('PJ_RULE_PATH_MISSING', '「' + value + '」那一項已經被刪掉了', { detail: { noTarget: true } })
    return now
  }
  if (compiled.kind === 'single') return lead(evaluateField(compiled.formula, scope, ctx), compiled.formula, scope)
  if (compiled.kind !== 'template') return toText(renderTemplate(compiled, scope, ctx))
  const values = []
  const sources = [] // 每個值的公式和作用域
  const source = renderTemplate(compiled, scope, { ...ctx, expr: (value, formula, localScope) => { sources.push([formula, localScope]); return MARK + (values.push(value) - 1) + MARK } }).trimStart()
  const shown = () => source.replace(MARKS, '@{…}')
  // 只有一項的清單當成那一項：多選題只選一個時，1.2.0 以前就能直接當鍵名用
  const one = value => (Array.isArray(value) && value.length === 1 ? value[0] : value)
  const keyText = raw => {
    const value = Array.isArray(raw) && !raw.length ? '' : one(raw)
    if (value !== null && typeof value === 'object') throw new PjError('PJ_RULE_TYPE', '路徑「' + shown() + '」代入的鍵名要是文字或數字，算出來是' + (Array.isArray(value) ? '有 ' + value.length + ' 項的清單' : '物件'), { detail: { noTarget: true } })
    return toText(value)
  }
  const emptyName = () => new PjError('PJ_RULE_PATH_MISSING', '路徑「' + shown() + '」代入的鍵名是空的', { detail: { noTarget: true } })
  const segment = run => {
    const only = /^\s*\u0000(\d+)\u0000\s*$/.exec(run)
    if (only) {
      const value = one(values[Number(only[1])])
      if (Number.isSafeInteger(value) && value >= 0) return '[' + value + ']'
    }
    // $@{n}：第 n 個鍵
    const nth = /^\s*\$\u0000(\d+)\u0000\s*$/.exec(run)
    let nthValue = nth && one(values[Number(nth[1])])
    if (typeof nthValue === 'string' && /^\d+$/.test(nthValue)) nthValue = Number(nthValue) // 選項 id 是文字的 "0"
    if (nth && Number.isSafeInteger(nthValue) && nthValue >= 0) return '.$' + nthValue
    const text = run.trim().replace(MARKS, (_, index) => keyText(values[Number(index)]))
    if (!text) throw emptyName()
    return "['" + quoteBody(text) + "']"
  }
  let out = ''
  let i = 0
  while (i < source.length) {
    const rest = source.slice(i)
    let match
    if ((match = /^'(?:\\[\s\S]|[^'\\])*'/.exec(rest))) {
      const quoted = match[0].replace(MARKS, (_, index) => quoteBody(keyText(values[Number(index)])))
      if (quoted === "''" && match[0] !== quoted) throw emptyName()
      out += quoted
    }
    else if ((match = /^\.([^.[\]]*)/.exec(rest))) out += match[1].includes(MARK) ? segment(match[1]) : match[0]
    else if ((match = /^\[([^\]'[]*\u0000\d+\u0000[^\]'[]*)\]/.exec(rest))) out += segment(match[1])
    else if ((match = /^\u0000(\d+)\u0000/.exec(rest))) out += i === 0 ? lead(values[Number(match[1])], ...sources[Number(match[1])], source.slice(match[0].length)) : toText(values[Number(match[1])])
    else { out += source[i]; i += 1; continue }
    i += match[0].length
  }
  return out
}

// ---------- 欄位型別（§3.6） ----------

const EXPECT_LABEL = { text: '文字', bool: '是非', number: '數字', list: '清單', textList: '文字清單', any: '任意值', textOrNumber: '文字或數字' }

/** 檢查渲染結果符不符合欄位要求的型別；不符就丟 PJ_RULE_TYPE。 */
export function checkType(value, expect, where) {
  const ok = {
    any: () => true,
    text: () => typeof value === 'string',
    bool: () => typeof value === 'boolean',
    number: () => typeof value === 'number' && Number.isFinite(value),
    list: () => Array.isArray(value),
    textList: () => Array.isArray(value) && value.every(item => typeof item === 'string'),
    textOrNumber: () => typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)),
  }[expect]
  if (!ok) throw new PjError('PJ_INTERNAL', '未知的欄位型別：' + expect)
  if (!ok()) throw new PjError('PJ_RULE_TYPE', (where ? where + '：' : '') + '要' + EXPECT_LABEL[expect] + '，算出來是 ' + JSON.stringify(value), { detail: { path: where || '' } })
  return value
}

/** 編譯時就能確定的型別問題：非文字欄位只能寫字面值或單獨一個 @{…}。 */
export function checkFieldShape(compiled, expect) {
  if (expect === 'text' || expect === 'any') return null
  if (compiled.kind === 'template') return '這個欄位要' + EXPECT_LABEL[expect] + '，只能寫字面值或單獨一個 @{…}'
  if (compiled.kind === 'literal') {
    try { checkType(compiled.value, expect) } catch (error) { return error.message }
  }
  return null
}

export function isLocalName(name) {
  return LOCAL_NAME.test(name)
}

// ---------- 物件、清單裡的值逐層代入（§3.2） ----------

/** 編譯「任意」型別欄位的值：字串照 compileTemplate，物件、清單逐層往下；鍵名不代入。 */
export function compileValue(value) {
  if (typeof value === 'string') return { kind: 'field', compiled: compileTemplate(value) }
  if (Array.isArray(value)) return { kind: 'array', items: value.map(compileValue) }
  if (value !== null && typeof value === 'object') {
    return { kind: 'object', entries: Object.entries(value).map(([key, item]) => [key, compileValue(item)]) }
  }
  return { kind: 'field', compiled: { kind: 'literal', value } }
}

/** 欄位算出來的文字 text 指的是哪一項：單獨一個 @{…}，或 @{…} 開頭、後面接 . 或 [ 的（@{pathOf(w)}.血）。不是就 null。 */
export function trackerOfField(compiledValue, scope, text) {
  const compiled = compiledValue.kind === 'field' ? compiledValue.compiled : compiledValue
  if (typeof text !== 'string') return null
  if (compiled.kind === 'single') return trackerOf(compiled.formula, scope)
  if (compiled.kind !== 'template' || compiled.nodes[0].type !== 'expr') return null
  const { formula } = compiled.nodes[0]
  const tracker = trackerOf(formula, scope)
  const suffix = tracker ? text.slice(toText(evaluate(formula, scope)).length) : ''
  return tracker && /^(?:$|[.[])/.test(suffix) ? { ref: tracker.ref, suffix: tracker.suffix + suffix } : null
}

export function renderValue(compiledValue, scope, ctx = {}) {
  // 清單、物件裡的 pathOf 結果，記下它指的是哪一項（規格 §3.5）
  const put = (out, key, item) => {
    out[key] = renderValue(item, scope, ctx)
    if (typeof out[key] === 'string') bindTracker(out, key, trackerOfField(item, scope, out[key]))
  }
  if (compiledValue.kind === 'array') {
    const out = []
    compiledValue.items.forEach((item, index) => put(out, index, item))
    return out
  }
  if (compiledValue.kind === 'object') {
    const out = {}
    for (const [key, item] of compiledValue.entries) put(out, key, item)
    return out
  }
  if (compiledValue.kind === 'field') return renderTemplate(compiledValue.compiled, scope, ctx)
  return renderTemplate(compiledValue, scope, ctx) // 一般欄位的編譯結果（literal／single／template）也接受
}
