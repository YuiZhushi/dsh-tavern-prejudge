// 舊卡遷移（check-card.mjs --migrate；docs/卡片作者指南.md §7）：把 1.2.0 以前的路徑寫法改成現在的寫法。
// 只動 change 的目標和 mvu 材料的 paths，其他內容不碰。
// 原則：確定結果和 1.2.0 一樣才自動改；其他只列位置和建議寫法。每改一處都重新檢查整張卡，多出錯誤就還原。
//
//   mvu.隊[@{i}+1]          → mvu.隊[@{i + 1}]     初始變量裡隊是清單、i 一定是數字才改
//   mvu.@{'老周.好感'}       → mvu.老周.好感        初始變量裡真的有這條路徑、沒有同名的鍵才改
//   選項的 key 在 [*] 後面還有欄位，又用 pathOf    → 只列位置
//
// 1.2.0 是把值拼成文字再算，所以 "2"、是非、空值、只有一項的清單都能算；現在不行，這些都不自動改。
// 1.2.0 的 change 目標本來就不能在方括號裡計算（只能多寫括號），改了會讓原本出錯的步驟開始改變量，也不自動改。

import { compileTemplate, scanClose, templateParts } from './template.js'
import { parseFormula, staticPath, walkFormula, RESERVED_ROOTS } from './formula.js'
import { readInitvar } from './declaration.js'
import { checkCard, DECLARATION_KEY, entriesOf, unwrapCard } from './check-card.js'
import { locateJson } from './json-locate.js'

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const listOf = value => (Array.isArray(value) ? value : [])
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key)
const NUMERIC_CALLS = new Set(['count', 'sum', 'len', 'abs', 'floor', 'ceil', 'round', 'num', 'max', 'min', 'clamp'])
const HOLE = /\u0000(\d+)\u0000/g

/** 把每個 @{…} 換成記號，記下裡面的公式；@@ 和其他 @ 標籤原樣留著。 */
function mask(source) {
  const formulas = []
  let text = ''
  for (let i = 0; i < source.length; i++) {
    if (source.startsWith('@@', i)) { text += '@@'; i++; continue }
    const end = source.startsWith('@{', i) ? scanClose(source, i + 2, '{', '}') : -1
    if (end < 0) { text += source[i]; continue }
    text += '\u0000' + (formulas.push(source.slice(i + 2, end).trim()) - 1) + '\u0000'
    i = end
  }
  return { text, formulas }
}
const unmask = (text, formulas) => text.replace(HOLE, (_, index) => '@{' + formulas[Number(index)] + '}')

function tryParse(text) {
  try { return parseFormula(text) } catch (ignored) { return null }
}

/** 逐一走過程序階段的步驟（分支、迴圈裡面也算）；visit(步驟, 鍵的清單)。 */
function eachStep(steps, keys, visit) {
  listOf(steps).forEach((step, index) => {
    if (!isObject(step)) return
    const at = [...keys, index]
    visit(step, at)
    for (const key of ['then', 'else', 'do']) eachStep(step[key], [...at, key], visit)
    if (has(step, 'switch')) {
      if (isObject(step.cases)) for (const [key, branch] of Object.entries(step.cases)) eachStep(branch, [...at, 'cases', key], visit)
      eachStep(step.default, [...at, 'default'], visit)
    }
  })
}

/** 名字是在哪裡定義的：{ 名字: [{ tree?, number?, texts? }] }，用來判斷是不是數字、可能是哪些文字。
 * 另外算好 numeric：每一處定義都一定是數字的名字。先當成都是，再把不成立的拿掉，直到不變（i = i + 1 這種也認得）。 */
function collectNames(declaration) {
  const names = new Map()
  const add = (name, info) => {
    if (typeof name !== 'string') return
    if (!names.has(name)) names.set(name, [])
    names.get(name).push(info)
  }
  const valueInfo = value => {
    if (typeof value === 'number') return { number: true }
    if (typeof value !== 'string') return {}
    if (!value.includes('@')) return { texts: [value] }
    let compiled
    try { compiled = compileTemplate(value) } catch (ignored) { return {} }
    return compiled.kind === 'single' ? { tree: compiled.formula } : {}
  }
  listOf(declaration.stages).forEach(stage => {
    if (!isObject(stage)) return
    eachStep(stage.steps, [], step => {
      if (has(step, 'let')) add(step.let, valueInfo(step.value))
      if (has(step, 'flag')) add(step.flag, valueInfo(step.value))
      if (has(step, 'roll')) add(step.roll, { number: true })
      for (const key of ['check', 'table', 'collect', 'pick']) if (has(step, key)) add(step[key], {})
      if (has(step, 'repeat')) add(step.as, { number: true })
      if (has(step, 'for')) {
        const { tree } = valueInfo(step.for)
        add(step.as, tree && tree.t === 'call' && tree.fn === 'range' ? { number: true } : { item: tree })
        add(step.index, { number: true })
      }
      if (has(step, 'collect') || has(step, 'pick')) add(step.as, { item: valueInfo(step.from).tree })
    })
  })
  const numeric = new Set([...names].filter(([, infos]) => infos.every(info => info.number || info.tree)).map(([name]) => name))
  for (let changed = true; changed;) {
    changed = false
    for (const name of numeric) {
      if (names.get(name).every(info => info.number || isNumeric(info.tree, { declaration, numeric }))) continue
      numeric.delete(name)
      changed = true
    }
  }
  return { names, numeric }
}

/** 看公式就知道一定是數字。材料裡單獨的名字是 each 的局部名字，不是程序階段算的，一律不算。 */
function isNumeric(tree, ctx) {
  const next = node => isNumeric(node, ctx)
  if (!tree) return false
  if (tree.t === 'lit') return typeof tree.v === 'number'
  if (tree.t === 'un') return tree.op === '-'
  if (tree.t === 'bin') return tree.op === '??' ? next(tree.a) && next(tree.b) : ['-', '*', '/', '%'].includes(tree.op) || (tree.op === '+' && next(tree.a) && next(tree.b))
  if (tree.t === 'cond') return next(tree.a) && next(tree.b)
  if (tree.t === 'call') return NUMERIC_CALLS.has(tree.fn)
  if (tree.t === 'name') return !ctx.material && ctx.numeric.has(tree.name)
  if (tree.t !== 'path') return false
  const parts = staticPath(tree)
  if (!parts) return false
  if (parts[0] === 'const') return typeof constAt(ctx.declaration, parts) === 'number'
  const stage = stageOf(ctx.declaration, parts[0])
  return !!stage && stage.type === 'program' && parts.length === 2 && ctx.numeric.has(parts[1])
}
const stageOf = (declaration, id) => listOf(declaration.stages).find(item => isObject(item) && item.id === id)
const constAt = (declaration, parts) => parts.slice(1).reduce((at, key) => (at !== null && typeof at === 'object' && has(at, key) ? at[key] : undefined), declaration.const)

/** 公式可能算出來的文字（直接寫在公式、const、let、選項 ID 裡的），找不全沒關係，只用來提示。 */
function textsOf(tree, ctx, seen = new Set()) {
  if (!tree) return []
  const next = node => textsOf(node, ctx, seen)
  if (tree.t === 'lit') return typeof tree.v === 'string' ? [tree.v] : []
  if (tree.t === 'cond') return [...next(tree.a), ...next(tree.b)]
  if (tree.t === 'bin' && tree.op === '??') return [...next(tree.a), ...next(tree.b)]
  if (tree.t === 'name') {
    if (seen.has(tree.name)) return []
    seen.add(tree.name)
    return (ctx.names.get(tree.name) || []).flatMap(info => [...(info.texts || []), ...(info.tree ? next(info.tree) : [])])
  }
  if (tree.t !== 'path') return []
  const parts = staticPath(tree)
  if (!parts) return []
  if (parts[0] === 'const') {
    const value = constAt(ctx.declaration, parts)
    return typeof value === 'string' ? [value] : []
  }
  const stage = stageOf(ctx.declaration, parts[0])
  const judgment = stage && listOf(stage.judgments).find(item => isObject(item) && item.id === parts[1])
  if (judgment) return isObject(judgment.options) ? Object.keys(judgment.options) : []
  return ctx.names.has(parts[1]) ? next({ t: 'name', name: parts[1] }) : []
}

/**
 * 已經換成記號的路徑前段，在初始變量裡會走到哪些值；動態的部分走進每一個子項。
 * 走不下去（開頭是 pathOf、變量不存在、寫法看不懂）回傳 null。
 */
function valuesAt(prefix, stat) {
  if (stat === undefined) return null
  const root = /^\s*mvu(?=$|[.[])/.exec(prefix)
  if (!root) return null
  const children = value => (Array.isArray(value) ? value.filter(item => item !== '$__META_EXTENSIBLE__$') : isObject(value) ? Object.keys(value).filter(key => key !== '$meta').map(key => value[key]) : [])
  let values = [stat]
  let rest = prefix.slice(root[0].length)
  while (rest) {
    const match = /^\.\s*([^.[\]'\s]+)\s*/.exec(rest) || /^\[\s*'((?:\\[\s\S]|[^'\\])*)'\s*\]\s*/.exec(rest) || /^\[([^\]'[]*)\]\s*/.exec(rest)
    if (!match) return null
    const key = match[1].trim().replace(/\\(.)/g, '$1')
    const dynamic = key.includes('\u0000') || key === '*' || /^\$(\d+|\*)$/.test(key)
    values = values.flatMap(value => (dynamic ? children(value) : value !== null && typeof value === 'object' && has(value, key) ? [value[key]] : []))
    if (!values.length) return null
    rest = rest.slice(match[0].length)
  }
  return values
}

const CALC_NOTE = '方括號裡、@{…} 外面的計算，現在當成鍵名的文字'
const CALC_SIGNS = /[()+\-*/%<>=!?&|]/
const CONTROL_TAG = /@(?:if|elif|else|each|end)/

/** 「[@{i}+1]」→ { text: '[@{i + 1}]', sure }；sure 是 false 時只提示。看不懂回傳 null。 */
function calcBracket(run, formulas, ctx) {
  const pieces = run.split(HOLE) // 偶數是外面的文字，奇數是公式編號
  const outside = pieces.filter((_, index) => index % 2 === 0)
  if (!outside.some(text => CALC_SIGNS.test(text)) || outside.some(text => text.includes('@'))) return null
  // 外面出現的名字要是真的讀得到的：[OP-@{n}] 是鍵名，不是減法
  const shape = tryParse(run.replace(HOLE, ' 0 '))
  if (!shape) return null
  let known = true
  walkFormula(shape, node => {
    if (node.t === 'name' && !RESERVED_ROOTS.includes(node.name) && !ctx.names.has(node.name) && !ctx.stageIds.has(node.name)) known = false
    if (node.t === 'call' && node.shared) known = false
  })
  if (!known) return null
  let sure = true
  const operand = (index, alone) => {
    const inner = formulas[Number(index)]
    const tree = tryParse(inner)
    if (!isNumeric(tree, ctx)) sure = false
    return alone || (tree && ['lit', 'name', 'call', 'path'].includes(tree.t)) ? inner : '(' + inner + ')'
  }
  const only = /^[\s(]*\u0000(\d+)\u0000[\s)]*$/.exec(run)
  if (only) return { text: '[@{' + operand(only[1], true) + '}]', sure }
  const join = space => pieces.map((piece, index) => (index % 2 ? operand(piece) : space(piece))).join('').trim()
  // 運算符號前後補空格只是好看；$*、** 不能拆開，補了讀不懂就照原樣
  const spaced = join(piece => piece.replace(/\s*([+\-*/%])\s*/g, ' $1 ')).replace(/ {2,}/g, ' ')
  const text = tryParse(spaced) ? spaced : join(piece => piece)
  const tree = tryParse(text)
  if (!tree) return null
  return { text: '[@{' + text + '}]', sure: sure && isNumeric(tree, ctx) && !ctx.isChange }
}

/** 從「[」開始找對應的「]」，回傳裡面的文字（引號裡的不算）；沒有關起來回傳 null。 */
function bracketInside(text) {
  const end = scanClose(text, 1, '[', ']')
  return end < 0 ? null : text.slice(1, end)
}

const FIXED_PATH = /^[\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_]+|\[\d+\])*$/u

/** 一條路徑：{ text（改好的）, notes: [看不準的說明] }。 */
function migratePath(source, ctx) {
  const notes = []
  const { text, formulas } = mask(source)
  if (!formulas.length) return { text: source, notes }
  const control = CONTROL_TAG.test(text) // 路徑裡有 @if、@each：接起來才知道是什麼，一律只提示
  let out = ''
  let i = 0
  while (i < text.length) {
    const rest = text.slice(i)
    let match
    if ((match = /^'(?:\\[\s\S]|[^'\\])*'/.exec(rest))) out += match[0]
    else if (rest[0] === '[' && rest[1] !== "'") {
      const inside = bracketInside(rest)
      const holders = inside !== null && /\u0000/.test(inside) ? valuesAt(out, ctx.stat) : null
      const isList = !!holders && holders.every(Array.isArray)
      const simple = inside !== null && /\u0000/.test(inside) && !/[[\]']/.test(inside)
      const next = simple ? calcBracket(inside, formulas, ctx) : null
      if (next && next.sure && isList && !control) { out += next.text.replace(/@\{([\s\S]*)\}/, (_, formula) => '\u0000' + (formulas.push(formula) - 1) + '\u0000'); i += inside.length + 2; continue }
      if (next) {
        notes.push(CALC_NOTE + '。要計算請改成 ' + next.text + (next.sure || ctx.isChange ? '' : '，值可能是文字時再包 num(…)') +
          (ctx.isChange && !/^[\s(]*\u0000\d+\u0000[\s)]*$/.test(inside) ? '。這一步在 1.2.0 就會出錯，改好後才會真的改到變量' : '') + (isList ? '' : '；本來就是鍵名的不用改'))
      } else if (isList && (CONTROL_TAG.test(inside) || CALC_SIGNS.test(inside.replace(/'(?:\\[\s\S]|[^'\\])*'/g, '')))) notes.push(CALC_NOTE + '。要計算請把整段寫進一個 @{…}')
      if (simple) { out += '[' + inside + ']'; i += inside.length + 2 } else { out += '['; i++ }
      continue
    } else if ((match = /^\.\s*\u0000(\d+)\u0000\s*(?=$|[.[])/.exec(rest))) {
      const tree = tryParse(formulas[Number(match[1])])
      const holders = valuesAt(out, ctx.stat)
      const isKey = key => !!holders && holders.some(value => value !== null && typeof value === 'object' && has(value, key))
      const deep = textsOf(tree, ctx).filter(value => /[.[]/.test(value) && !isKey(value) && (!holders || valuesAt(out + '.' + value, ctx.stat)))
      // 可以新增鍵的物件，遊玩時可能真的多出名字含「.」的鍵
      const open = holders && holders.some(value => isObject(value) && isObject(value.$meta) && value.$meta.extensible === true)
      if (deep.length && tree.t === 'lit' && holders && !open && !control && FIXED_PATH.test(deep[0])) out += '.' + deep[0]
      else {
        if (deep.length) notes.push('「' + deep[0] + '」裡的「.」現在是鍵名的一部分，不會分成兩層。要代入整條路徑，值從 mvu 開始寫，並把 @{…} 放在最前面')
        out += match[0]
      }
    } else { out += text[i]; i++; continue }
    i += match[0].length
  }
  return { text: unmask(out, formulas), notes }
}

/** 選項的 key 在最後一個 [*]／$* 後面還有欄位：pathOf 現在指到那一項，不含後面的欄位。回傳還沒補上欄位的 pathOf 在哪裡。 */
function pathOfUses(declaration, names) {
  const refs = new Set()
  const tails = new Set() // key 裡 [*] 後面的欄位，例如 .$0、.血
  const addTail = segs => tails.add(segs.map(seg => (seg.k === 'key' ? '.' + seg.name : seg.k === 'keyAt' ? '.$' + seg.n : seg.k === 'index' && seg.expr.t === 'lit' ? '[' + (typeof seg.expr.v === 'string' ? "'" + seg.expr.v + "'" : seg.expr.v) + ']' : '…')).join(''))
  const longKey = options => {
    if (!isObject(options) || typeof options.key !== 'string' || !options.key.includes('@')) return false
    let found = false
    try {
      for (const tree of templateParts(compileTemplate(options.key)).formulas) walkFormula(tree, node => {
        if (node.t !== 'path') return
        const last = node.segs.findLastIndex(seg => seg.k === 'all' || seg.k === 'keys')
        if (last >= 0 && last < node.segs.length - 1) { found = true; addTail(node.segs.slice(last + 1)) }
      })
    } catch (ignored) {}
    return found
  }
  for (const stage of listOf(declaration.stages)) {
    if (!isObject(stage)) continue
    for (const judgment of listOf(stage.judgments)) {
      if (!isObject(judgment)) continue
      const fields = isObject(judgment.fields) ? Object.values(judgment.fields) : []
      if ([judgment, ...fields].filter(item => isObject(item) && longKey(item.options)).length) refs.add(stage.id + '.' + judgment.id)
    }
  }
  if (!refs.size) return []
  // 經過 let、for、collect 換了名字的也算：一直加到不變
  const aliases = new Set()
  const reads = tree => {
    let found = false
    if (tree) walkFormula(tree, node => {
      if (node.t === 'path' && node.base.t === 'name' && node.segs[0].k === 'key' && refs.has(node.base.name + '.' + node.segs[0].name)) found = true
      if (node.t === 'name' && aliases.has(node.name)) found = true
    })
    return found
  }
  for (let size = -1; size !== aliases.size;) {
    size = aliases.size
    for (const [name, infos] of names) if (infos.some(info => reads(info.tree || info.item))) aliases.add(name)
  }
  const whole = JSON.stringify(declaration)
  const done = text => [...tails].some(tail => text.includes('}' + tail))
  const out = []
  const visit = (value, path, holder, key) => {
    if (Array.isArray(value)) return value.forEach((item, index) => visit(item, path + '[' + index + ']', holder, key))
    if (isObject(value)) return Object.entries(value).forEach(([name, item]) => visit(item, path ? path + '.' + name : name, value, name))
    // 只給人看的文字不影響變量，不列
    if (typeof value !== 'string' || !value.includes('pathOf') || ['event', 'ask', 'label', 'text'].includes(key) || done(value)) return
    const name = holder && (holder.let || holder.flag)
    if (typeof name === 'string' && [...tails].some(tail => whole.includes(name + '}' + tail))) return
    let parts
    try { parts = templateParts(compileTemplate(value)) } catch (ignored) { return }
    let used = false
    for (const tree of parts.formulas) walkFormula(tree, node => { if (node.t === 'call' && node.fn === 'pathOf' && reads(node.args[0])) used = true })
    if (used) out.push({ path, text: value, tail: [...tails][0] })
  }
  visit(declaration, '', null, '')
  return out
}

/**
 * 遷移一張卡。不改傳入的物件。
 * 回傳 { card, changes: [{ path, keys, before, after }], notes: [{ path, text, message }] }；keys 是從整個檔案的最上層算起的鍵。
 * 認不出卡片或沒有規則時 card 是 null。
 */
export function migrateCard(json, { books = [] } = {}) {
  const card = structuredClone(json)
  const found = unwrapCard(card)
  const declaration = found && isObject(found.data.extensions) ? found.data.extensions[DECLARATION_KEY] : null
  if (!isObject(declaration)) return { card: null, changes: [], notes: [] }
  const root = []
  for (let at = card; at !== found.data;) { const key = isObject(at.raw) ? 'raw' : 'data'; root.push(key); at = at[key] }
  root.push('extensions', DECLARATION_KEY)
  const initvar = readInitvar({ ...found.data, character_book: { entries: entriesOf(found.data, books).map(entry => ({ comment: entry.title, content: entry.content })) } })
  const value = initvar && initvar.kind !== 'unparsed' ? initvar.value : undefined
  const { names, numeric } = collectNames(declaration)
  const ctx = {
    declaration, names, numeric,
    stat: isObject(value) && isObject(value.stat_data) ? value.stat_data : value,
    stageIds: new Set(listOf(declaration.stages).filter(isObject).map(stage => stage.id)),
  }
  const changes = []
  const notes = []
  const countErrors = () => checkCard(card, { books }).errors.length
  let errors = null
  const edit = (holder, key, path, keys, kind) => {
    const before = holder[key]
    if (typeof before !== 'string' || !before.includes('@{')) return
    const result = migratePath(before, { ...ctx, ...kind })
    if (result.text !== before) {
      if (errors === null) errors = countErrors()
      holder[key] = result.text
      if (countErrors() > errors) {
        holder[key] = before
        result.notes.push('舊寫法，改成 ' + result.text + ' 會多出錯誤，沒有改，請自己看')
      } else changes.push({ path, keys: [...root, ...keys, key], before, after: result.text })
    }
    for (const message of result.notes) notes.push({ path, text: holder[key], message })
  }
  listOf(declaration.stages).forEach((stage, index) => {
    if (isObject(stage)) eachStep(stage.steps, ['stages', index, 'steps'], (step, keys) => { if (has(step, 'change')) edit(step, 'change', showKeys([...keys, 'change']), keys, { isChange: true }) })
  })
  if (isObject(declaration.materials)) {
    for (const [name, material] of Object.entries(declaration.materials)) {
      if (isObject(material) && material.from === 'mvu' && Array.isArray(material.paths)) material.paths.forEach((_, index) => edit(material.paths, index, showKeys(['materials', name, 'paths', index]), ['materials', name, 'paths'], { material: true }))
    }
  }
  for (const use of pathOfUses(declaration, names)) {
    notes.push({ path: use.path, text: use.text, message: 'pathOf 現在指到那一項，不含選項 key 裡 [*] 後面的「' + use.tail + '」。要改那個欄位，在 @{pathOf(…)} 後面補上 ' + use.tail + '；要的是整項、或已經補過的，不用改' })
  }
  return { card, changes, notes }
}
const showKeys = keys => keys.reduce((path, key) => (typeof key === 'number' ? path + '[' + key + ']' : path ? path + '.' + key : key), '')

/** 只替換改到的那幾段文字，排版、數字寫法等其他內容照原樣。原文讀不出位置時才整份重寫。 */
export function migratedText(source, { card, changes }) {
  const located = locateJson(source)
  const edits = located.ok ? changes.map(({ keys, after }) => {
    let node = located.root
    for (const key of keys) node = node && node.children && (typeof key === 'number' ? node.children[key] : node.children.findLast(child => child.key === key))
    return node && node.kind === 'string' ? { node, after } : null
  }) : [null]
  let text = source
  if (!edits.includes(null)) {
    for (const { node, after } of edits.sort((a, b) => b.node.start - a.node.start)) text = text.slice(0, node.start) + JSON.stringify(after) + text.slice(node.end)
    if (JSON.stringify(JSON.parse(text)) === JSON.stringify(card)) return text
  }
  return JSON.stringify(card, null, 2) + '\n'
}

/** 遷移結果寫成給人看的文字。 */
export function describeMigration({ card, changes, notes }) {
  if (!card) return '這張卡沒有正文前裁定的規則，不用遷移。'
  const lines = ['自動改好 ' + changes.length + ' 處，要自己看的 ' + notes.length + ' 處。']
  if (changes.length) lines.push('', '自動改好的', ...changes.flatMap(item => ['- ' + item.path, '    改前：' + item.before, '    改後：' + item.after]))
  if (notes.length) lines.push('', '看不準、沒有改的（請逐條確認）', ...notes.flatMap(item => ['- ' + item.path + '：' + item.text, '    ' + item.message]))
  return lines.join('\n')
}
