// 模糊判定（聲明規格.md §4、設計.md §4）：展開題目 → 分批 → 組提示詞 → 讀回答 → 驗證，失敗的題用 default。
// 這裡只有純邏輯；呼叫模型、時限、並行由 app/ruling.js 負責。

import { PjError } from './errors.js'
import { evaluateItems, savedPath, restoredRef } from './formula.js'
import { renderTemplate, renderValue, toText, checkType, hasWildcard } from './template.js'

export const TYPE_LABEL = { single: '單選', multi: '多選', fill: '填空', number: '數字', list: '列舉' }
const DEFAULT_REASON = 60
const DEFAULT_FILL_MAX = 200
const DEFAULT_LIST_MAX = 5
export const SUBMIT_TOOL_NAME = 'submit_answers'

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key)
}
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function join(path, key) {
  if (typeof key === 'number') return path + '[' + key + ']'
  return path ? path + '.' + key : key
}
function clone(value) {
  return value === null || typeof value !== 'object' ? value : JSON.parse(JSON.stringify(value))
}

/** 數字題、列舉數字欄位的範圍說明：「整數，0～99」。 */
function numberRange(spec) {
  return (spec.integer ? '整數，' : '可以有小數，') + spec.min + '～' + spec.max
}
/** 單選題的「都不選」：null、空白，或寫成文字的 "null"（答題工具的型別是文字，模型只能這樣寫）；真的有叫 null 的選項時算選項。 */
function isNone(answer, options) {
  return answer === null || answer === '' || (answer === 'null' && !validOption(answer, options))
}
/** 讀數字題的答案：數字，或寫成文字的數字（"30"）。allowNone 時 null、空白是「沒提到」。回傳 { value } 或 { problem }。 */
function readNumber(raw, spec, allowNone) {
  const text = typeof raw === 'string' ? raw.normalize('NFKC').trim() : null // 全形數字當半形
  if (raw === null || raw === undefined || text === '' || text === 'null') return allowNone ? { value: null } : { problem: '沒有回答數字' }
  const value = text !== null && /^[+-]?\d+(\.\d+)?$/.test(text) ? Number(text) : raw
  if (typeof value !== 'number' || !Number.isFinite(value)) return { problem: '不是數字 ' + JSON.stringify(raw) }
  if (spec.integer && !Number.isInteger(value)) return { problem: value + ' 不是整數' }
  if (value < spec.min || value > spec.max) return { problem: value + ' 不在 ' + spec.min + '～' + spec.max }
  return { value: value + 0 } // -0 變成 0
}

function reasonLimit(judgment) {
  if (judgment.reason === true) return DEFAULT_REASON
  if (Number.isInteger(judgment.reason) && judgment.reason > 0) return judgment.reason
  return 0
}

/**
 * 依作用域把一個模糊階段的判斷展開成題目（設計 §4.2 ①）。
 * 回傳 { questions, judgments: [{ id, type, each, skipped, duplicate, keys, default }], notes }
 *   題目：{ qid, judgmentId, key, judgment, ask, options, optionPaths, fields, min, max, integer, reason, context, batch, default, scope }
 */
export function expandJudgments({ stage, stagePath, compiled, scope, limits, material }) {
  const questions = []
  const judgments = []
  const notes = []
  const field = path => {
    const value = compiled.get(path)
    if (!value) throw new PjError('PJ_INTERNAL', '找不到編譯好的欄位：' + path)
    return value
  }
  const render = (path, localScope, expect, ctx = {}) => {
    const value = renderValue(field(path), localScope, { material: name => material(name, localScope), ...ctx })
    return expect ? checkType(value, expect, path) : value
  }

  stage.judgments.forEach((judgment, index) => {
    const path = join(join(stagePath, 'judgments'), index)
    const info = { id: judgment.id, type: judgment.type, each: has(judgment, 'each'), skipped: false, duplicate: null, keys: [] }
    judgments.push(info)
    const defaultOf = localScope => clone(has(judgment, 'default') ? render(join(path, 'default'), localScope) : null)

    const build = (localScope, key, ordinal) => {
      if (has(judgment, 'when') && !render(join(path, 'when'), localScope, 'bool')) return null
      const question = {
        qid: ordinal ? judgment.id + '#' + ordinal : judgment.id,
        judgmentId: judgment.id,
        key,
        judgment,
        ask: toText(render(join(path, 'ask'), localScope)),
        type: judgment.type,
        options: null,
        optionPaths: null,
        fields: null,
        min: null,
        max: null,
        integer: null,
        reason: reasonLimit(judgment),
        context: Array.isArray(judgment.context) ? judgment.context : [],
        batch: Number.isInteger(judgment.batch) ? judgment.batch : 0,
        default: defaultOf(localScope),
        scope: localScope,
      }
      if (judgment.type === 'single' || judgment.type === 'multi') {
        const built = buildOptions(join(path, 'options'), judgment.options, localScope)
        if (built.duplicate) {
          notes.push('判斷 ' + stage.id + '.' + question.qid + '：選項 ID「' + built.duplicate + '」出現不只一次，不送出，用 default')
          return { ...question, invalid: true }
        }
        question.options = built.options
        question.optionPaths = built.paths
        if (judgment.type === 'multi') {
          question.min = Number.isInteger(judgment.min) ? judgment.min : 1
          question.max = Number.isInteger(judgment.max) ? judgment.max : Object.keys(built.options).length
        }
        if (!Object.keys(built.options).length) {
          notes.push('判斷 ' + stage.id + '.' + question.qid + '：沒有任何選項，不送出，用 default')
          return { ...question, invalid: true }
        }
      } else if (judgment.type === 'fill') {
        question.max = Number.isInteger(judgment.max) ? judgment.max : DEFAULT_FILL_MAX
      } else if (judgment.type === 'number') {
        question.min = judgment.min
        question.max = judgment.max
        question.integer = judgment.integer !== false
      } else if (judgment.type === 'list') {
        question.min = Number.isInteger(judgment.min) ? judgment.min : 0
        question.max = Number.isInteger(judgment.max) ? judgment.max : DEFAULT_LIST_MAX
        if (isObject(judgment.fields)) {
          question.fields = {}
          for (const [name, spec] of Object.entries(judgment.fields)) {
            const out = { type: spec.type }
            if (spec.type === 'fill') out.max = Number.isInteger(spec.max) ? spec.max : DEFAULT_FILL_MAX
            else if (spec.type === 'number') Object.assign(out, { min: spec.min, max: spec.max, integer: spec.integer !== false, allowNone: spec.allowNone === true })
            else {
              const built = buildOptions(join(join(join(path, 'fields'), name), 'options'), spec.options, localScope)
              out.options = built.options
              if (built.paths) out.optionPaths = built.paths
              if (spec.type === 'single') out.allowNone = spec.allowNone === true
              else { out.min = Number.isInteger(spec.min) ? spec.min : 1; out.max = Number.isInteger(spec.max) ? spec.max : Object.keys(built.options).length }
            }
            question.fields[name] = out
          }
        }
      }
      return question
    }

    if (!info.each) {
      const question = build(scope, null, 0)
      if (!question) { info.skipped = true; return }
      info.default = question.default
      questions.push(question)
      return
    }
    // each：清單有幾項就問幾次（§4.2）
    const eachPath = join(path, 'each')
    const items = evaluateItems(singleFormula(field(join(eachPath, 'from')), join(eachPath, 'from')), scope)
    let list = items
    if (items.length > limits.each) {
      notes.push('判斷 ' + stage.id + '.' + judgment.id + '：each 展開 ' + items.length + ' 題，超過上限 ' + limits.each + '，只問前 ' + limits.each + ' 題')
      list = items.slice(0, limits.each)
    }
    const built = []
    const seen = new Set()
    list.forEach((ref, at) => {
      const localScope = scope.child({ [judgment.each.as]: ref })
      const key = toText(render(join(eachPath, 'key'), localScope, null, { index: at }))
      if (seen.has(key) && !info.duplicate) info.duplicate = key
      seen.add(key)
      built.push({ localScope, key })
    })
    if (info.duplicate) {
      notes.push('判斷 ' + stage.id + '.' + judgment.id + '：each 的 key「' + info.duplicate + '」重複，整個判斷不送出，結果是空表')
      return
    }
    let ordinal = 0
    for (const { localScope, key } of built) {
      const question = build(localScope, key, ordinal + 1)
      if (!question) continue
      ordinal += 1
      info.keys.push(key)
      questions.push(question)
    }
  })

  function singleFormula(compiledField, path) {
    const inner = compiledField.kind === 'field' ? compiledField.compiled : compiledField
    if (inner.kind === 'single') return inner.formula
    throw new PjError('PJ_RULE_TYPE', path + '：要寫單獨一個 @{…}')
  }

  function buildOptions(path, options, localScope) {
    const keys = Object.keys(options || {})
    const generated = keys.length === 2 && has(options, 'key') && has(options, 'value') && typeof options.key === 'string' && options.key.includes('@')
    const out = {}
    const paths = {}
    if (!generated) {
      for (const id of keys) out[id] = toText(render(join(path, id), localScope))
      return { options: out, paths: null, duplicate: null }
    }
    // 生成選項：key、value 裡的 [*]／$* 指同一項（§4.3）
    const keyField = field(join(path, 'key'))
    // key 沒有萬用字元（例如 @[\d]）時，照 value 的清單決定有幾項
    const itemField = wildcardFormulas(keyField).length ? keyField : field(join(path, 'value'))
    const count = wildcardCount(itemField, localScope)
    let duplicate = null
    for (let item = 0; item < count; item++) {
      const id = toText(render(join(path, 'key'), localScope, null, { item, index: item }))
      if (!id) continue
      if (has(out, id) && !duplicate) duplicate = id
      out[id] = toText(render(join(path, 'value'), localScope, null, { item, index: item }))
      const origin = wildcardRef(itemField, localScope, item)
      if (origin) paths[id] = origin
    }
    return { options: out, paths, duplicate }
  }

  // 欄位裡有 [*]、$*、** 的公式；沒有萬用字元的（例如 @{mvu.主角.名}）每個選項都一樣，不拿來算項數
  function wildcardFormulas(compiledField) {
    const inner = compiledField.kind === 'field' ? compiledField.compiled : compiledField
    if (inner.kind === 'single') return [inner.formula].filter(hasWildcard)
    const out = []
    const visit = nodes => {
      for (const node of nodes || []) {
        if (node.type === 'expr') out.push(node.formula)
        else if (node.type === 'if') { for (const branch of node.branches) visit(branch.body); visit(node.otherwise) }
        else if (node.type === 'each') visit(node.body)
      }
    }
    if (inner.kind === 'template') visit(inner.nodes)
    return out.filter(hasWildcard)
  }
  function wildcardCount(compiledField, localScope) {
    let count = 0
    for (const formula of wildcardFormulas(compiledField)) {
      const items = evaluateItems(formula, localScope)
      if (items.length > count) count = items.length
    }
    return count
  }
  // 選項 ID 對應的那一項（Ref）。取最後一個萬用字元走到的那一項（規格 §4.3，item1 → mvu.背包[0]），不是後面接的欄位
  function wildcardRef(compiledField, localScope, item) {
    for (const formula of wildcardFormulas(compiledField)) {
      const count = evaluateItems(formula, localScope).length
      const base = itemPath(formula)
      const refs = base ? evaluateItems(base, localScope) : []
      const ref = refs.length === count ? refs[item] : null
      if (ref && ref.path) return ref
    }
    return null
  }
  // 公式裡的 清單[*].欄位 → 清單[*]；外面可以包 keyOf()、pathOf()、text()、num()
  function itemPath(formula) {
    let tree = formula
    while (tree.t === 'call' && ['keyOf', 'pathOf', 'text', 'num'].includes(tree.fn)) tree = tree.args[0]
    if (tree.t !== 'path') return null
    let last = tree.segs.length - 1
    while (last >= 0 && !['all', 'keys', 'deep'].includes(tree.segs[last].k)) last -= 1
    return last < 0 ? null : { ...tree, segs: tree.segs.slice(0, last + 1) }
  }

  return { questions, judgments, notes }
}

// ---------- 分批（設計 §4.3） ----------

/** 估算一題的輸出份量（字）。 */
export function estimateOutput(question) {
  const reason = question.reason || 0
  switch (question.type) {
    case 'single':
    case 'number': return reason + 80
    case 'multi': return reason + 80 + 10 * (question.max || 1)
    case 'fill': return reason + (question.max || DEFAULT_FILL_MAX)
    case 'list': {
      const fields = question.fields ? Object.values(question.fields) : [{ type: 'fill', max: 20 }]
      const perItem = fields.reduce((sum, spec) => sum + (spec.type === 'fill' ? spec.max || 20 : spec.type === 'multi' ? 10 * (spec.max || 1) : 10), 0)
      return reason + 40 + (question.max || DEFAULT_LIST_MAX) * Math.max(20, perItem)
    }
  }
  return reason + 80
}

/** 題目區的字數（不含材料）。 */
function questionChars(question) {
  return question.ask.length + 60 + (question.options ? Object.entries(question.options).reduce((sum, [id, text]) => sum + id.length + text.length + 4, 0) : 0)
}

/**
 * 分批。materialSize(name) → 那份材料的字數。limits：{ maxOutput, maxInput, maxQuestions }。
 * 回傳 [{ no, group, questions, materials: [名字] }]；no 從 1 開始，自動組排最前面。
 */
export function planBatches(questions, { materialSize, limits }) {
  const groups = new Map()
  for (const question of questions) {
    if (question.invalid) continue
    const group = question.batch || 0
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group).push(question)
  }
  const ordered = [...groups.keys()].sort((a, b) => a - b)
  const batches = []
  for (const group of ordered) {
    const local = []
    for (const question of groups.get(group)) {
      const needs = question.context
      const fits = batch => {
        const names = new Set([...batch.materials, ...needs])
        const input = [...names].reduce((sum, name) => sum + materialSize(name), 0) + batch.questions.reduce((sum, item) => sum + questionChars(item), 0) + questionChars(question)
        const output = batch.questions.reduce((sum, item) => sum + estimateOutput(item), 0) + estimateOutput(question)
        return batch.questions.length + 1 <= limits.maxQuestions && output <= limits.maxOutput && input <= limits.maxInput
      }
      let best = null
      let bestOverlap = -1
      for (const batch of local) {
        if (!fits(batch)) continue
        const overlap = needs.filter(name => batch.materials.includes(name)).length
        if (overlap > bestOverlap) { best = batch; bestOverlap = overlap }
      }
      if (!best) { best = { group, questions: [], materials: [] }; local.push(best) }
      best.questions.push(question)
      for (const name of needs) if (!best.materials.includes(name)) best.materials.push(name)
    }
    batches.push(...local)
  }
  batches.forEach((batch, index) => { batch.no = index + 1 })
  return batches
}

/**
 * 一次呼叫的材料超過輸入上限時拿掉一些（規格 §2.7）：priority 低的先拿；一樣時照引用順序從後面拿。
 * 至少留一份。直接改 batch.materials，回傳拿掉的名字。
 */
export function trimBatchMaterials(batch, rendered, maxInput) {
  const size = name => (rendered[name] ? rendered[name].text.length + rendered[name].label.length + 12 : 0)
  const questionSize = batch.questions.reduce((sum, item) => sum + questionChars(item), 0)
  const dropped = []
  let total = questionSize + batch.materials.reduce((sum, name) => sum + size(name), 0)
  while (total > maxInput && batch.materials.length > 1) {
    let pick = batch.materials.length - 1
    for (let index = batch.materials.length - 1; index >= 0; index--) {
      const priority = rendered[batch.materials[index]] ? rendered[batch.materials[index]].priority || 0 : 0
      const current = rendered[batch.materials[pick]] ? rendered[batch.materials[pick]].priority || 0 : 0
      if (priority < current) pick = index
    }
    const [name] = batch.materials.splice(pick, 1)
    dropped.push(name)
    total -= size(name)
  }
  return dropped
}

// ---------- 提示詞（設計 §4.4） ----------

function letter(index) {
  let out = ''
  let n = index
  do { out = String.fromCharCode(65 + (n % 26)) + out; n = Math.floor(n / 26) - 1 } while (n >= 0)
  return out
}

function optionsLines(options) {
  return Object.entries(options).map(([id, text]) => '- ' + id + '：' + text)
}

function questionHead(question, number, codes) {
  const parts = ['【題 ' + number + '】id: ' + question.qid, TYPE_LABEL[question.type]]
  if (question.reason) parts.push('需要理由（' + question.reason + ' 字內）')
  if (question.type === 'multi') parts.push('最少 ' + question.min + ' 項、最多 ' + question.max + ' 項')
  if (question.type === 'fill') parts.push(question.max + ' 字內')
  if (question.type === 'number') {
    parts.push(numberRange(question))
    if (question.judgment.allowNone) parts.push('沒提到寫 null')
  }
  if (question.type === 'list') parts.push((question.min ? '最少 ' + question.min + ' 項、' : '') + '最多 ' + question.max + ' 項')
  if (question.type === 'single' && question.judgment.allowNone) parts.push('可以都不選')
  if (codes.length) parts.push('依據：' + codes.map(code => '資料 ' + code).join('、'))
  return parts.join('｜')
}

function fieldLine(name, spec) {
  if (spec.type === 'fill') return '- ' + name + '（文字，' + spec.max + ' 字內）'
  if (spec.type === 'number') return '- ' + name + '（數字，' + numberRange(spec) + (spec.allowNone ? '；沒提到寫 null' : '') + '）'
  const ids = Object.entries(spec.options || {}).map(([id, text]) => id + '＝' + text).join(' / ')
  if (spec.type === 'single') return '- ' + name + '（單選：' + ids + (spec.allowNone ? '；可以是 null' : '') + '）'
  return '- ' + name + '（多選，最少 ' + spec.min + '、最多 ' + spec.max + ' 項：' + ids + '）'
}

/**
 * 組一批的請求。rendered：{ 材料名字: { label, text, from, dynamic, priority } }（已在本批的作用域渲染好）；
 * order：材料表的順序。texts：完整 texts。input：玩家輸入。
 * guide：指引（宿主 Guide）放行給判定時的文字，放在玩家輸入前面（M9a）；沒有就是空字串。
 * 回傳 { system, user, materials: [{ code, name }], tool }
 */
export function buildJudgeRequest({ batch, rendered, order, texts, input, renderHeader, guide = '' }) {
  const judge = texts.judge
  const system = [judge.role, judge.rules, judge.format].filter(Boolean).join('\n\n')
  const used = order.filter(name => batch.materials.includes(name) && rendered[name])
  const shared = used.filter(name => !rendered[name].dynamic)
  const dynamic = used.filter(name => rendered[name].dynamic)
  const codes = new Map()
  ;[...shared, ...dynamic].forEach((name, index) => codes.set(name, letter(index)))
  const block = name => '【資料 ' + codes.get(name) + '：' + rendered[name].label + '】\n' + (rendered[name].text.trim() || '（無）')
  const sections = []
  if (used.length) sections.push([judge.materialsHeader, ...shared.map(block)].filter(Boolean).join('\n\n'))
  if (dynamic.length) sections.push(dynamic.map(block).join('\n\n'))
  if (guide && String(guide).trim()) sections.push([judge.guideHeader, String(guide).trim()].filter(Boolean).join('\n'))
  sections.push(judge.inputHeader + '\n' + (input && input.trim() ? input.trim() : '（無）'))
  const questionBlocks = batch.questions.map((question, index) => {
    const lines = [questionHead(question, index + 1, question.context.filter(name => codes.has(name)).map(name => codes.get(name)))]
    if (question.key !== null && question.key !== undefined) lines.push('針對：' + question.key)
    lines.push(question.ask)
    if (question.options) lines.push('選項：', ...optionsLines(question.options))
    if (question.type === 'list') {
      if (question.fields) lines.push('每項欄位：', ...Object.entries(question.fields).map(([name, spec]) => fieldLine(name, spec)))
      else lines.push('每項是一個名字（文字）')
    }
    return lines.join('\n')
  })
  sections.push(renderHeader(judge.questionsHeader, batch.questions.length) + '\n\n' + questionBlocks.join('\n\n'))
  return { system, user: sections.join('\n\n'), materials: [...codes].map(([name, code]) => ({ code, name })), tool: submitTool(batch.questions) }
}

/** 數字的型別。範圍寫在題目裡，不寫 minimum／maximum：有些服務不支援。 */
// 可以「沒提到」時型別用文字：整數型別填不出 null，模型會改填 0；聯合型別有些服務不支援。
function numberSchema(spec, allowNone) {
  if (allowNone) return { type: 'string', description: '只寫數字，例如 "30"（' + numberRange(spec) + '）；沒提到時寫 null' }
  return { type: spec.integer ? 'integer' : 'number', description: numberRange(spec) }
}

function answerSchema(question) {
  switch (question.type) {
    case 'single': return { type: 'string', description: '選項 id' + (question.judgment.allowNone ? '；都不選時寫 null' : '') }
    case 'multi': return { type: 'array', items: { type: 'string' } }
    case 'fill': return { type: 'string' }
    case 'number': return numberSchema(question, question.judgment.allowNone)
    case 'list': {
      if (!question.fields) return { type: 'array', items: { type: 'string' } }
      const properties = {}
      for (const [name, spec] of Object.entries(question.fields)) properties[name] = spec.type === 'multi' ? { type: 'array', items: { type: 'string' } } : spec.type === 'number' ? numberSchema(spec, spec.allowNone) : { type: 'string' }
      return { type: 'array', items: { type: 'object', properties, required: Object.keys(properties) } }
    }
  }
  return { type: 'string' }
}

/** 「提交答案」工具：參數就是那份以題目 id 為鍵的 JSON（設計 §4.1）。 */
export function submitTool(questions) {
  const properties = {}
  for (const question of questions) {
    const inner = { answer: answerSchema(question) }
    if (question.reason) inner.reason = { type: 'string' }
    properties[question.qid] = { type: 'object', properties: question.reason ? { reason: inner.reason, answer: inner.answer } : inner, required: ['answer'] }
  }
  return {
    name: SUBMIT_TOOL_NAME,
    description: '提交本批判定題的答案：以題目 id 為鍵，每題是 { "reason"?, "answer" }。',
    parameters: { type: 'object', properties, required: questions.map(question => question.qid) },
  }
}

// ---------- 讀回答（容錯） ----------

function tryParse(text) {
  try { return JSON.parse(text) } catch (ignored) {}
  const trimmed = text.replace(/,\s*([}\]])/g, '$1')
  try { return JSON.parse(trimmed) } catch (ignored) {}
  // 沒加引號的壞數字（30 銅板、1,000、+30、.5、３０）：加上引號，留給 validateAnswer 只判那一題，不要整批作廢
  try { return JSON.parse(trimmed.replace(/("[^"\n]*"\s*:\s*)([+-]?(?:[\d０-９]|\.\d)[^"{}[\]\n]*?)(?=\s*(?:[}\n]|,\s*["\n]))/g, (whole, key, value) => (/^-?\d+(\.\d+)?$/.test(value) ? whole : key + JSON.stringify(value)))) } catch (ignored) {}
  return null
}

function jsonCandidates(text) {
  const source = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '')
  const out = []
  for (const match of source.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)) out.push(match[1])
  const start = source.indexOf('{')
  const end = source.lastIndexOf('}')
  if (start >= 0 && end > start) out.push(source.slice(start, end + 1))
  return out
}

/** 先找工具呼叫，沒有再從文字裡找 JSON；都讀不到回傳 null（設計 §4.1）。 */
export function extractAnswers({ toolArgs = '', text = '' }, qids) {
  for (const candidate of [toolArgs, ...jsonCandidates(text)]) {
    if (!candidate) continue
    let parsed = typeof candidate === 'object' ? candidate : tryParse(candidate)
    if (!isObject(parsed)) continue
    // 有些模型會再包一層
    if (!qids.some(qid => has(parsed, qid))) {
      const inner = [parsed[SUBMIT_TOOL_NAME], parsed.answers, parsed.arguments, parsed.parameters].find(isObject)
      if (inner) parsed = inner
    }
    if (qids.some(qid => has(parsed, qid))) return parsed
  }
  return null
}

function chars(text) {
  return Array.from(String(text)).length
}

function validOption(value, options) {
  return typeof value === 'string' && has(options, value)
}

/**
 * 驗證一題的答案（設計 §4.5）。回傳 { ok, value, reason, problem }。
 */
export function validateAnswer(question, raw, notes = []) {
  let answer = raw
  let reason = null
  if (isObject(raw) && has(raw, 'answer')) {
    answer = raw.answer
    if (typeof raw.reason === 'string') reason = raw.reason.trim()
  }
  if (reason && question.reason && chars(reason) > question.reason * 2) reason = Array.from(reason).slice(0, question.reason * 2).join('') + '…'
  const fail = problem => ({ ok: false, value: null, reason, problem })
  switch (question.type) {
    case 'single':
      if (isNone(answer, question.options)) return question.judgment.allowNone ? { ok: true, value: null, reason } : fail('沒有選')
      if (!validOption(answer, question.options)) return fail('選了不存在的 id ' + JSON.stringify(answer))
      return { ok: true, value: answer, reason }
    case 'multi': {
      if (!Array.isArray(answer)) return fail('多選題要回答清單')
      const ids = [...new Set(answer)]
      if (!ids.every(id => validOption(id, question.options))) return fail('選了不存在的 id')
      if (ids.length < question.min || ids.length > question.max) return fail('選了 ' + ids.length + ' 項，要 ' + question.min + '～' + question.max + ' 項')
      return { ok: true, value: ids, reason }
    }
    case 'fill': {
      if (typeof answer !== 'string') return fail('填空題要回答文字')
      const text = answer.trim()
      if (chars(text) > question.max) return fail('超過 ' + question.max + ' 字')
      return { ok: true, value: text, reason }
    }
    case 'number': {
      const read = readNumber(answer, question, question.judgment.allowNone === true)
      return read.problem ? fail(read.problem) : { ok: true, value: read.value, reason }
    }
    case 'list': {
      if (!Array.isArray(answer)) return fail('列舉題要回答清單')
      const items = []
      answer.forEach((item, index) => {
        const problem = question.fields ? listItemProblem(item, question.fields) : (typeof item === 'string' && item.trim() ? null : '不是名字')
        if (problem) { notes.push('判斷 ' + question.qid + ' 第 ' + (index + 1) + ' 項丟掉：' + problem); return }
        items.push(question.fields ? pickFields(item, question.fields) : item.trim())
      })
      if (items.length < question.min) return fail('合格的只有 ' + items.length + ' 項，少於 ' + question.min + ' 項')
      if (items.length > question.max) { notes.push('判斷 ' + question.qid + ' 列了 ' + items.length + ' 項，只取前 ' + question.max + ' 項'); items.length = question.max }
      return { ok: true, value: items, reason }
    }
  }
  return fail('不認得的題型')
}

function listItemProblem(item, fields) {
  if (!isObject(item)) return '不是物件'
  for (const [name, spec] of Object.entries(fields)) {
    if (!has(item, name)) return '缺欄位「' + name + '」'
    const value = item[name]
    if (spec.type === 'fill') {
      if (typeof value !== 'string' || !value.trim()) return '「' + name + '」要是文字'
      if (chars(value.trim()) > spec.max) return '「' + name + '」超過 ' + spec.max + ' 字'
    } else if (spec.type === 'number') {
      const { problem } = readNumber(value, spec, spec.allowNone)
      if (problem) return '「' + name + '」' + problem
    } else if (spec.type === 'single') {
      if (spec.allowNone && isNone(value, spec.options)) continue
      if (!validOption(value, spec.options)) return '「' + name + '」選了不存在的 id ' + JSON.stringify(value)
    } else {
      if (!Array.isArray(value) || !value.every(id => validOption(id, spec.options))) return '「' + name + '」選了不存在的 id'
      if (value.length < spec.min || value.length > spec.max) return '「' + name + '」選的項數不對'
    }
  }
  return null
}

function pickFields(item, fields) {
  const out = {}
  for (const [name, spec] of Object.entries(fields)) out[name] = spec.type === 'fill' ? item[name].trim() : spec.type === 'number' ? readNumber(item[name], spec, spec.allowNone).value : spec.type === 'multi' ? [...new Set(item[name])] : isNone(item[name], spec.options) ? null : item[name]
  return out
}

/**
 * 把各題的結果合回判斷（設計 §4.2 ⑤）。answers：qid → { value, reason, usedDefault, batch }。
 * 回傳 { results: { 判斷id: 值 }, meta: { 判斷id: { reason, usedDefault, batch } | { [key]: … } } }
 */
export function assembleResults(expanded, answers) {
  const results = {}
  const meta = {}
  for (const info of expanded.judgments) {
    if (info.duplicate) { results[info.id] = {}; meta[info.id] = {}; continue }
    if (!info.each) {
      if (info.skipped) { results[info.id] = null; meta[info.id] = null; continue }
      const question = expanded.questions.find(item => item.judgmentId === info.id)
      const answer = answers[question.qid]
      results[info.id] = answer ? answer.value : question.default
      meta[info.id] = answer ? { reason: answer.reason || null, usedDefault: !!answer.usedDefault, batch: answer.batch || null, problem: answer.problem || null } : { reason: null, usedDefault: true, batch: null }
      continue
    }
    const table = {}
    const tableMeta = {}
    for (const question of expanded.questions.filter(item => item.judgmentId === info.id)) {
      const answer = answers[question.qid]
      table[question.key] = answer ? answer.value : question.default
      tableMeta[question.key] = answer ? { reason: answer.reason || null, usedDefault: !!answer.usedDefault, batch: answer.batch || null, problem: answer.problem || null } : { reason: null, usedDefault: true, batch: null }
    }
    results[info.id] = table
    meta[info.id] = tableMeta
  }
  return { results, meta }
}

/** 判斷答案是生成選項的 ID 時，pathOf 回傳選項原本的路徑（規格 §4.3）。每筆是那個選項的 Ref。 */
export function optionPathLookup(expanded) {
  const map = new Map()
  for (const question of expanded.questions) {
    const key = question.judgmentId + (question.key !== null && question.key !== undefined ? '\u0000' + question.key : '')
    if (question.optionPaths) map.set(key, question.optionPaths)
    // 列舉題的欄位：鍵後面加「兩個 \0 ＋欄位名」
    for (const [name, spec] of Object.entries(question.fields || {})) if (spec.optionPaths) map.set(key + '\u0000\u0000' + name, spec.optionPaths)
  }
  return map
}

/** 存進紀錄用：階段結果裡真的出現過的選項 ID 的路徑 { 判斷鍵: { ID: 路徑陣列 } }；沒有就是 null。 */
export function pickOptionPaths(lookup, results) {
  const out = {}
  for (const [key, table] of lookup || []) {
    const used = new Set()
    const visit = value => {
      if (typeof value === 'string') used.add(value)
      else if (value !== null && typeof value === 'object') Object.values(value).forEach(visit)
    }
    visit(results && results[key.split('\u0000')[0]])
    const picked = Object.entries(table).filter(([id]) => used.has(id)).map(([id, ref]) => [id, savedPath(ref)])
    if (picked.length) out[key] = Object.fromEntries(picked)
  }
  return Object.keys(out).length ? out : null
}

/** pickOptionPaths 存下的 → optionPathLookup 的格式。 */
export function restoreOptionPaths(saved) {
  return new Map(Object.entries(saved || {}).map(([key, table]) => [key,
    Object.fromEntries(Object.entries(table || {}).filter(([, path]) => path).map(([id, path]) => [id, restoredRef(null, path)]))]))
}
