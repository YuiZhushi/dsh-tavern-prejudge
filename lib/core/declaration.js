// 聲明解析與載入檢查（聲明規格.md §7）。
// 回傳 { ok, errors, warnings, notices, compiled }：有任何錯誤就 ok = false，整張卡改走直通。
// 每一條都用 JSON 路徑標明位置，例如 stages[1].steps[3].change。
//
// M1 先做「只看聲明本身就能確定」的檢查；需要宿主資料的檢查由 env 提供資料時才做：
//   env.limits         目前生效的五項上限（沒給用預設）
//   env.hasMvu         false 時引用 mvu／mvuStart、用 change 算錯誤
//   env.initvar        { kind: 'json', value } | { kind: 'unparsed', value } | null（readInitvar）：試算固定的 mvu 路徑
//   env.worldbook      [{ title, enabled }]：固定標題存不存在、啟用中的 [裁定] 條目
//   env.entriesPartial true 表示 entries 只有卡內世界書，可能還有外掛的
//   env.entries        [{ title, content, enabled }]（cardEntries）：查 [mvu_update] 和 change 有沒有管到同一個變量、const 有沒有用到
//   env.hasDshRules    同時聲明 dsh.rules 時警告
//   env.hiddenPaths    隱藏屬性路徑（相對 stat_data，例如 '阿青.好感'）：note 引用時提醒
// 留到 M3（要等 change 執行器、MVU 規則讀取、分批規劃）：change 目標的可擴展與 $meta.limits 檢查、
// dsh.rules 管的路徑、動態選項試算、每輪呼叫次數估算、骰式語法。

import { PjError } from './errors.js'
import { parseFormula, walkFormula, staticPath, formulaRoots, RESERVED_ROOTS, evaluate, formatPath, keyFor } from './formula.js'
import { compileTemplate, templateParts, checkFieldShape, isLocalName } from './template.js'
import { effectiveLimits, FIXED_LIMITS } from './limits.js'
import { cardSettingsOf, sanitizeLayer } from './settings.js'
import { createScope } from './scope.js'
import { resolveOwnership, covers, ownerOf } from './owner.js'
import { parseYaml } from './yaml.js'
import { buildMvuRules, isExtensible } from './mvu-rules.js'
import { parseRangeKey } from './ranges.js'
import { parseSignature, sharedCalls, callProblem, withCalled, readPaths, costProblems } from './formulas.js'
import { tableKind } from './pick.js'
import { CHECK_FIELDS, bandProblems, parseCrit, naturalOfTemplate } from './check.js'

export const FORMAT = 'dsh-prejudge'
export const SUPPORTED_VERSION = 1

const ID_PATTERN = /^[\p{L}\p{N}_]+$/u
export const TOP_KEYS = ['format', 'version', 'const', 'formulas', 'materials', 'stages', 'outline', 'polish', 'frontstage', 'allowSections', 'sectionPlacement', 'texts', 'volumes', 'settle']
export const SOURCES = {
  input: { params: {} },
  story: { params: { turns: 'number' } },
  worldbook: { params: { match: 'textList', titles: 'textList' } },
  mvu: { params: { paths: 'paths' }, required: ['paths'] },
  card: { params: { fields: 'literal' } },
  note: { params: { text: 'text' }, required: ['text'] },
  stage: { params: { stage: 'literal', pick: 'literal', events: 'literal' }, required: ['stage'] },
  plugin: { params: { plugin: 'literal', name: 'literal' }, required: ['plugin'] },
  growth: { params: { match: 'textList', ids: 'textList', kinds: 'textList', fields: 'textList', relations: 'literal' } },
  recalled: { params: {} },
}
export const COMMON_MATERIAL_KEYS = ['from', 'label', 'max', 'priority']
const CARD_FIELDS = ['description', 'personality', 'scenario', 'persona']
const FRONTSTAGE_SOURCES = ['mvu', 'note', 'worldbook', 'stage', 'growth', 'recalled']
export const JUDGMENT_TYPES = ['single', 'multi', 'fill', 'number', 'list']
export const JUDGMENT_KEYS = {
  common: ['id', 'ask', 'type', 'default', 'context', 'when', 'reason', 'batch', 'each'],
  single: ['options', 'allowNone'],
  multi: ['options', 'min', 'max'],
  fill: ['max'],
  number: ['min', 'max', 'integer', 'allowNone'],
  list: ['fields', 'min', 'max'],
}
const LIST_FIELD_KEYS = { fill: ['type', 'max'], number: ['type', 'min', 'max', 'integer', 'allowNone'], single: ['type', 'options', 'allowNone'], multi: ['type', 'options', 'min', 'max'] }
export const NEEDS = ['must', 'may', 'never', 'end']
export const TONES = ['great', 'good', 'mixed', 'bad', 'terrible']

// 程序步驟：必填與選填欄位（聲明規格.md §5.2）；每個步驟都可以加 label。
export const STEP_TYPES = {
  let: { req: ['let', 'value'], opt: [] },
  flag: { req: ['flag', 'value'], opt: [] },
  roll: { req: ['roll', 'dice'], opt: ['secret'] },
  check: { req: ['check', 'dice', 'dc'], opt: ['under', 'bands', 'crit', 'secret'] },
  table: { req: ['table', 'from', 'key'], opt: ['default'] },
  collect: { req: ['collect', 'from', 'as'], opt: ['where', 'max'] },
  pick: { req: ['pick', 'from'], opt: ['count', 'as', 'where', 'weight', 'allowRepeat', 'secret'] },
  if: { req: ['if', 'then'], opt: ['else'] },
  switch: { req: ['switch', 'cases'], opt: ['default'] },
  repeat: { req: ['repeat', 'do'], opt: ['as'] },
  for: { req: ['for', 'as', 'do'], opt: ['index'] },
  while: { req: ['while', 'max', 'do'], opt: [] },
  break: { req: ['break'], opt: [] },
  continue: { req: ['continue'], opt: [] },
  stop: { req: ['stop'], opt: [] },
  event: { req: ['event'], opt: ['need', 'tone', 'group'] },
  change: { req: ['change'], opt: ['set', 'add', 'push', 'put', 'value', 'remove', 'clamp'] },
}
const RESULT_STEPS = ['let', 'flag', 'roll', 'check', 'table', 'collect', 'pick']
const CHANGE_OPS = ['set', 'add', 'push', 'put', 'remove']

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key)
}
function join(path, key) {
  if (typeof key === 'number') return path + '[' + key + ']'
  return path ? path + '.' + key : key
}

export function loadDeclaration(raw, env = {}) {
  const errors = []
  const warnings = []
  const notices = []
  const compiled = new Map()
  const limits = effectiveLimits(env.limits)
  const error = (path, message) => errors.push({ path, message })
  const warn = (path, message) => warnings.push({ path, message })

  const autoOwned = []
  const changeTargets = [] // 固定的 change 目標（含動態目標的固定開頭），試算時核對存不存在
  let ownership = { program: [], except: [], shared: [] }
  const formulaTable = new Map() // 共用公式（formulas.js）
  const result = () => ({ ok: errors.length === 0, errors, warnings, notices, compiled, formulas: formulaTable, declaration: raw, ownership })

  if (!isObject(raw)) { error('', '聲明必須是物件'); return result() }

  // ---- 頂層 ----
  if (raw.format !== FORMAT) error('format', 'format 要寫 "' + FORMAT + '"')
  if (!Number.isInteger(raw.version) || raw.version < 1) error('version', 'version 要寫正整數，目前是 ' + SUPPORTED_VERSION)
  else if (raw.version > SUPPORTED_VERSION) error('version', '聲明版本 ' + raw.version + ' 比插件認得的新（' + SUPPORTED_VERSION + '），請更新插件')
  for (const key of Object.keys(raw)) {
    if (TOP_KEYS.includes(key)) continue
    if (['models', 'timeouts', 'calls', 'history', 'limits', 'presetEntries', 'display'].includes(key)) continue // 交給設定檢查提醒
    error(key, '不認得的欄位「' + key + '」')
  }
  const { warnings: settingWarnings } = sanitizeLayer(cardSettingsOf(raw), 'card')
  for (const item of settingWarnings) warn(item.path, item.message)
  if (env.hasDshRules) warn('', '本卡的 dsh.rules 在本插件下不會執行，請把它的動作改寫成程序判定')
  for (const entry of activeJudgeEntries(env.worldbook)) warn('', '世界書條目「' + entry.title + '」是啟用的：[裁定] 條目必須停用，否則寫作模型會看到原始模板')

  // ---- const ----
  const constants = has(raw, 'const') ? raw.const : {}
  if (!isObject(constants)) error('const', 'const 必須是物件')
  else checkConstTables(constants, warn)

  // ---- 編譯欄位的共用工具 ----
  // 每個編譯過的欄位記下它讀到的根名，之後統一核對名字。
  const fieldRecords = []
  const wholeFields = new Set() // 可以把整個檢定結果存起來的欄位（let、flag、table 的 default、change 的 set／push／value）
  function field(path, value, expect, ctx = {}) {
    // 任意型別的物件、清單：裡面每個字串各自編譯，名字合併起來核對（§3.2 逐層代入）
    if (expect === 'any' && value !== null && typeof value === 'object') {
      const merged = { formulas: [], formulaPaths: [], formulaLocals: [], materials: [], usesIndex: false, locals: [] }
      const entries = Array.isArray(value) ? value.map((item, index) => [index, item]) : Object.entries(value)
      const children = []
      for (const [key, item] of entries) {
        const record = field(join(path, key), item, 'any', ctx)
        // 沿用子欄位已編譯的結果，不再重新編譯（寫錯的子欄位已經報過錯）
        const childCompiled = !record ? { kind: 'field', compiled: { kind: 'literal', value: item } }
          : record.compiled.kind === 'object' || record.compiled.kind === 'array' ? record.compiled : { kind: 'field', compiled: record.compiled }
        children.push([key, childCompiled])
        if (!record) continue
        merged.formulas.push(...record.parts.formulas)
        merged.formulaLocals.push(...record.parts.formulaLocals)
        record.parts.formulas.forEach((_, index) => merged.formulaPaths.push(record.parts.formulaPaths ? record.parts.formulaPaths[index] : join(path, key)))
        merged.materials.push(...record.parts.materials)
        merged.usesIndex = merged.usesIndex || record.parts.usesIndex
        merged.locals.push(...record.parts.locals)
      }
      const compiledValue = Array.isArray(value) ? { kind: 'array', items: children.map(([, item]) => item) } : { kind: 'object', entries: children }
      compiled.set(path, compiledValue)
      return { path, compiled: compiledValue, parts: merged }
    }
    if (ctx.whole) wholeFields.add(path)
    let compiledField
    try {
      compiledField = compileTemplate(value)
    } catch (caught) {
      error(path, caught.message)
      return null
    }
    const shape = checkFieldShape(compiledField, expect)
    if (shape) error(path, shape)
    const parts = templateParts(compiledField)
    if (parts.usesIndex && !ctx.allowIndex) error(path, '@[\\d] 只能用在 options 的 key／value 和 each.key')
    if (parts.materials.length && !ctx.allowMaterial) error(path, '這個欄位不能嵌入材料（@[材料:…] 只能用在 note、[裁定] 世界書條目、大綱模板、潤飾指引）')
    for (const name of parts.locals) {
      if (!isLocalName(name)) error(path, '@each 的名字「' + name + '」只能用中文、英文、數字和底線')
      if (RESERVED_ROOTS.includes(name)) error(path, '@each 的名字「' + name + '」和保留根名重複')
    }
    compiled.set(path, compiledField)
    fieldRecords.push({ path, parts, ctx })
    return { path, compiled: compiledField, parts }
  }

  // ---- 共用公式：先編成表；裡面讀到的名字要等階段都認得了才核對 ----
  const formulaRecords = []
  let formulasSound = true // 沒有繞回自己、沒有算太多次，才能照呼叫一層層走進去
  if (has(raw, 'formulas')) {
    if (!isObject(raw.formulas)) error('formulas', 'formulas 必須是物件，例如 { "傷害(攻, 防)": "@{max(攻 - 防, 1)}" }')
    else {
      for (const [key, value] of Object.entries(raw.formulas)) {
        const path = join('formulas', key)
        const { name, params, problem } = parseSignature(key)
        if (problem) { error(path, problem); continue }
        if (formulaTable.has(name)) { error(path, '共用公式「' + name + '」定義了兩次；參數個數不同也不能同名'); continue }
        const record = field(path, value, 'any')
        if (record && record.compiled.kind === 'single') {
          formulaRecords.push({ path, params, record })
          formulaTable.set(name, { name, params, tree: record.compiled.formula, key })
          continue
        }
        if (record) error(path, '共用公式的右邊只能是單獨一個 @{…}')
        formulaTable.set(name, { name, params, tree: { t: 'lit', v: null }, key }) // 叫它的地方不用再報一次
      }
      const problems = costProblems(formulaTable)
      formulasSound = !problems.length
      for (const { name, message } of problems) error(join('formulas', formulaTable.get(name).key), message)
    }
  }

  // ---- 材料 ----
  const materials = has(raw, 'materials') ? raw.materials : {}
  const materialInfo = new Map() // 名字 → { from, deps: Set(材料), freeRoots: Set, stageRefs: Set }
  if (!isObject(materials)) error('materials', 'materials 必須是物件')
  else {
    for (const [name, material] of Object.entries(materials)) {
      const path = 'materials.' + name
      if (!name.trim() || name.includes(']')) { error(path, '材料名字不能是空的，也不能含「]」'); continue }
      if (!isObject(material)) { error(path, '材料必須是物件'); continue }
      const source = SOURCES[material.from]
      if (!source) { error(join(path, 'from'), '不認得的來源「' + material.from + '」；能用的有 ' + Object.keys(SOURCES).join('、')); continue }
      const info = { from: material.from, embeds: [], records: [] }
      materialInfo.set(name, info)
      for (const key of Object.keys(material)) {
        if (!COMMON_MATERIAL_KEYS.includes(key) && !has(source.params, key)) error(join(path, key), material.from + ' 材料沒有「' + key + '」這個參數')
      }
      for (const key of source.required || []) if (!has(material, key)) error(path, material.from + ' 材料必須寫 ' + key)
      if (has(material, 'label') && typeof material.label !== 'string') error(join(path, 'label'), 'label 要是文字')
      if (has(material, 'priority') && typeof material.priority !== 'number') error(join(path, 'priority'), 'priority 要是數字')
      const mark = record => { if (record) info.records.push(record) }
      // 不加 @ 的方括號裡的公式：舊寫法仍會計算，只核對名字存不存在和 const 用量，其他檢查不做（舊卡原本能跑）
      const markPlain = (at, trees) => {
        const record = { path: at, plain: true, parts: { formulas: trees, formulaLocals: trees.map(() => []), materials: [], usesIndex: false, locals: [] } }
        fieldRecords.push(record)
        info.records.push(record)
      }
      if (has(material, 'max')) mark(field(join(path, 'max'), material.max, 'number', { material: name }))
      switch (material.from) {
        case 'story':
          if (has(material, 'turns')) {
            mark(field(join(path, 'turns'), material.turns, 'number', { material: name }))
            if (typeof material.turns === 'number' && (!Number.isInteger(material.turns) || material.turns < 1 || material.turns > 20)) error(join(path, 'turns'), 'turns 要是 1～20 的整數')
          }
          break
        case 'worldbook':
          if (!has(material, 'match') && !has(material, 'titles')) error(path, 'worldbook 材料至少要寫 match 或 titles（都不寫會把所有 [裁定] 條目都塞進去）')
          if (has(material, 'match')) mark(field(join(path, 'match'), material.match, 'textList', { material: name }))
          if (has(material, 'titles')) {
            mark(field(join(path, 'titles'), material.titles, 'textList', { material: name }))
            if (Array.isArray(material.titles)) checkTitles(join(path, 'titles'), material.titles, env, warn)
          }
          break
        case 'mvu':
          if (has(material, 'paths')) checkMvuPaths(join(path, 'paths'), material.paths, { error, warn, field, mark, markPlain, name, formulas: formulaTable })
          break
        case 'card':
          if (has(material, 'fields') && (!Array.isArray(material.fields) || !material.fields.every(item => CARD_FIELDS.includes(item)))) {
            error(join(path, 'fields'), 'fields 只能用 ' + CARD_FIELDS.join('、'))
          }
          break
        case 'note': {
          const record = field(join(path, 'text'), material.text, 'text', { material: name, allowMaterial: true })
          mark(record)
          if (record) info.embeds.push(...record.parts.materials)
          if (typeof material.text !== 'string') error(join(path, 'text'), 'text 要是文字')
          break
        }
        case 'stage':
          if (typeof material.stage !== 'string') error(join(path, 'stage'), 'stage 要寫階段 ID')
          if (has(material, 'pick') && (!Array.isArray(material.pick) || !material.pick.every(item => typeof item === 'string'))) error(join(path, 'pick'), 'pick 要是名字清單')
          if (has(material, 'events') && typeof material.events !== 'boolean') error(join(path, 'events'), 'events 要寫 true 或 false')
          break
        case 'plugin':
          if (typeof material.plugin !== 'string' || !material.plugin) error(join(path, 'plugin'), 'plugin 要寫插件 ID')
          if (has(material, 'name') && typeof material.name !== 'string') error(join(path, 'name'), 'name 要寫段落名')
          break
        case 'growth':
          for (const key of ['match', 'ids', 'fields']) if (has(material, key)) mark(field(join(path, key), material[key], 'textList', { material: name }))
          if (has(material, 'kinds') && (!Array.isArray(material.kinds) || !material.kinds.every(item => ['character', 'group'].includes(item)))) {
            error(join(path, 'kinds'), 'kinds 只能用 character、group')
          }
          if (has(material, 'relations') && !['between', 'touching', 'none'].includes(material.relations)) error(join(path, 'relations'), 'relations 只能是 between、touching、none')
          break
      }
    }
  }
  if (!materialInfo.has('input')) materialInfo.set('input', { from: 'input', embeds: [], records: [] })
  // 材料嵌入：存在、不能循環
  for (const [name, info] of materialInfo) {
    for (const target of info.embeds) if (!materialInfo.has(target)) error('materials.' + name + '.text', '嵌入了不存在的材料「' + target + '」')
  }
  for (const cycle of findCycles(materialInfo)) error('materials.' + cycle[0], '材料循環嵌入：' + cycle.map(name => '「' + name + '」').join(' → '))

  // ---- 階段 ----
  const stages = Array.isArray(raw.stages) ? raw.stages : []
  if (!Array.isArray(raw.stages)) error('stages', 'stages 必須是陣列（可以是空陣列）')
  const stageIndex = new Map()   // id → index
  const stageResults = new Map() // id → { type, names: Map(name → info) }
  stages.forEach((stage, index) => {
    const path = join('stages', index)
    if (!isObject(stage)) { error(path, '階段必須是物件'); return }
    if (typeof stage.id !== 'string' || !ID_PATTERN.test(stage.id)) error(join(path, 'id'), '階段 ID 必填，只能用中文、英文、數字和底線')
    else if (RESERVED_ROOTS.includes(stage.id) || stage.id === 'events') error(join(path, 'id'), '階段 ID「' + stage.id + '」和保留名字重複')
    else if (stageIndex.has(stage.id)) error(join(path, 'id'), '階段 ID「' + stage.id + '」重複')
    else stageIndex.set(stage.id, index)
    if (stage.type !== 'fuzzy' && stage.type !== 'program') error(join(path, 'type'), 'type 只能是 fuzzy 或 program')
    const allowed = ['id', 'type', 'when', stage.type === 'program' ? 'steps' : 'judgments']
    for (const key of Object.keys(stage)) if (!allowed.includes(key)) error(join(path, key), '階段沒有「' + key + '」這個欄位')
    const names = new Map()
    if (stage.type === 'fuzzy') {
      if (!Array.isArray(stage.judgments)) error(join(path, 'judgments'), '模糊階段必須有 judgments 陣列')
      else stage.judgments.forEach(judgment => {
        if (isObject(judgment) && typeof judgment.id === 'string') names.set(judgment.id, { type: judgment.type, each: has(judgment, 'each') })
      })
    } else if (stage.type === 'program') {
      if (!Array.isArray(stage.steps)) error(join(path, 'steps'), '程序階段必須有 steps 陣列')
      else collectResultNames(stage.steps, names)
    }
    if (typeof stage.id === 'string') stageResults.set(stage.id, { type: stage.type, names, index })
  })

  // 名字核對：根名 → 允許的範圍。visible(stageIdx) 是 stageIdx 之前的階段。
  function checkRoots(path, parts, allowed) {
    parts.formulas.forEach((formula, index) => {
      checkFormulaNames(parts.formulaPaths ? parts.formulaPaths[index] : path, formula, allowed, parts.formulaLocals[index])
    })
  }
  // 檢定結果是物件：只能讀固定欄位；整個拿去計算、當條件、放進文字都不行，只有存值的欄位（wholeFields）可以整個存起來。scoped 是這條公式所在範圍的 @each 名字
  function checkCheckRefs(path, formula, allowed, locals, scoped) {
    const field = compiled.get(path)
    const wholeOk = !!field && field.kind === 'single' && field.formula === formula && wholeFields.has(path)
    const bases = new Set()
    walkFormula(formula, node => { if (node.t === 'path') bases.add(node.base) })
    walkFormula(formula, node => {
      if ((node.t !== 'path' && node.t !== 'name') || bases.has(node)) return
      const root = staticPath(node)
      if (!root) return
      const parts = [root[0], ...fixedSegments(node).map(String)] // hit.tone 和 hit['tone'] 都要核對
      let at // 檢定名字是 parts 的第幾個
      if (scoped.includes(parts[0])) return
      if (allowed.checks && allowed.checks.has(parts[0])) at = 0
      else if (locals.has(parts[0])) return
      else {
        const offset = parts[0] === 'prev' ? 1 : 0
        const target = stageResults.get(parts[offset])
        const info = target && parts.length > offset + 1 ? target.names.get(parts[offset + 1]) : null
        if (!info || info.type !== 'check') return
        at = offset + 1
      }
      const name = parts.slice(0, at + 1).join('.')
      const rest = parts[at + 1]
      if (rest !== undefined) {
        if (!CHECK_FIELDS.includes(rest)) error(path, '檢定「' + name + '」沒有「' + rest + '」這個欄位；能讀的是 ' + CHECK_FIELDS.join('、'))
        return
      }
      if (node.t === 'path' && node.segs.length > at) return // 後面接 [..] 這類動態片段，執行時才知道
      if (!wholeOk || node !== formula) error(path, '「' + name + '」是檢定結果，不能整個拿來算、當條件或放進文字；總和寫 ' + name + '.total，有沒有過寫 ' + name + '.ok')
    })
  }
  // 名字其實是共用公式：忘了寫 ()
  const forgotCall = name => (formulaTable.has(name) ? '「' + name + '」是共用公式，要寫成 ' + formulaTable.get(name).key.trim() : null)
  function checkFormulaNames(path, formula, allowed, scoped = []) {
    const locals = new Set(allowed.locals || [])
    for (const name of formulaRoots(formula)) {
      if (locals.has(name)) continue
      if (RESERVED_ROOTS.includes(name)) {
        if ((name === 'mvu' || name === 'mvuStart') && env.hasMvu === false) error(path, '這張卡沒有 MVU，不能引用 ' + name)
        continue
      }
      if (name === 'events' && allowed.events) continue
      if (allowed.shared) {
        error(path, stageResults.has(name) ? '共用公式裡讀不到階段結果「' + name + '」，要用就當參數傳進來' : forgotCall(name) || '共用公式裡沒有「' + name + '」這個名字；步驟算出的名字、迴圈的名字、events 要當參數傳進來')
        continue
      }
      if (stageResults.has(name)) {
        const target = stageResults.get(name)
        if (target.index >= allowed.beforeStage) error(path, '「' + name + '」是後面（或同一個）階段，這裡還讀不到')
        continue
      }
      if (forgotCall(name)) { error(path, forgotCall(name)); continue }
      if (allowed.freeLocals) { allowed.freeLocals.add(name); continue }
      error(path, '沒有「' + name + '」這個名字（不是保留根名、前面的階段或局部名字）')
    }
    checkCheckRefs(path, formula, allowed, locals, scoped)
    walkFormula(formula, node => {
      if (node.t === 'path' || node.t === 'name') {
        const parts = staticPath(node)
        if (!parts) return
        let [root, first] = parts
        let offset = 1
        if (root === 'prev') {
          if (parts.length < 2) return
          root = parts[1]; first = parts[2]; offset = 2
          if (!stageResults.has(root)) { error(path, 'prev.' + root + '：沒有這個階段'); return }
        } else if (!stageResults.has(root) || locals.has(root)) return
        const target = stageResults.get(root)
        if (first === undefined) return
        if (!target.names.has(first)) error(path, '「' + parts.slice(0, offset + 1).join('.') + '」：階段 ' + root + ' 沒有結果「' + first + '」')
      }
      if (node.t === 'call' && (node.fn === 'why' || node.fn === 'usedDefault')) {
        const parts = staticPath(node.args[0])
        if (allowed.shared && parts[0] !== 'prev') { error(path, '共用公式裡不能用本輪的 ' + node.fn + '()，把它的結果當參數傳進來'); return }
        const [root, judgment] = parts[0] === 'prev' ? parts.slice(1) : parts
        const target = stageResults.get(root)
        if (!target || target.type !== 'fuzzy') error(path, node.fn + '() 的參數要是模糊階段的判斷')
        else if (!target.names.has(judgment)) error(path, node.fn + '()：階段 ' + root + ' 沒有判斷「' + judgment + '」')
      }
      if (node.t === 'bin' && (node.op === '==' || node.op === '!=')) {
        for (const side of [node.a, node.b]) {
          const parts = side.t === 'path' || side.t === 'name' ? staticPath(side) : null
          if (!parts) continue
          const [root, judgment] = parts[0] === 'prev' ? parts.slice(1) : parts
          const target = stageResults.get(root)
          if (target && target.type === 'fuzzy' && target.names.has(judgment) && target.names.get(judgment).type === 'fill') {
            error(path, '填空題「' + root + '.' + judgment + '」的結果不能用 ' + node.op + ' 比對（模型每次措辭不同）；改用 len()、has()、hasAny()、hasAll()')
          }
        }
      }
    })
  }

  for (const { path, params, record } of formulaRecords) {
    for (const param of params) if (stageResults.has(param)) error(path, '參數名「' + param + '」和階段 ID 重複')
    checkRoots(path, record.parts, { shared: true, locals: params, beforeStage: Infinity })
  }

  // 材料的名字核對：先找出材料公式裡的自由名字（只能由 each 的局部名字提供）。
  for (const [name, info] of materialInfo) {
    info.freeRoots = new Set()
    info.plainRoots = new Set() // 出現在不加 @ 的方括號裡的：只警告（1.x 的舊卡可能根本不會算到那裡）
    info.stageDeps = new Set()
    for (const record of info.records) {
      if (record.plain) {
        for (const root of record.parts.formulas.flatMap(formula => [...formulaRoots(formula)])) if (!RESERVED_ROOTS.includes(root) && !stageResults.has(root)) info.plainRoots.add(root)
        continue // 讀到還沒跑的階段不擋：1.4.0 沒檢查過，舊卡可能根本不會算到那裡
      }
      checkRoots(record.path, record.parts, { beforeStage: Infinity, freeLocals: info.freeRoots, locals: record.parts.locals })
      for (const formula of record.parts.formulas) for (const root of formulaRoots(formula)) if (stageResults.has(root)) info.stageDeps.add(root)
    }
    if (info.from === 'stage' && typeof materials[name].stage === 'string') {
      const target = stageResults.get(materials[name].stage)
      if (!target) error('materials.' + name + '.stage', '沒有「' + materials[name].stage + '」這個階段')
      else {
        info.stageDeps.add(materials[name].stage)
        for (const pick of Array.isArray(materials[name].pick) ? materials[name].pick : []) {
          if (!target.names.has(pick)) error('materials.' + name + '.pick', '階段 ' + materials[name].stage + ' 沒有結果「' + pick + '」')
        }
        if (materials[name].events && target.type !== 'program') warn('materials.' + name + '.events', '只有程序階段會產生事件')
      }
    }
  }
  // 材料的相依（含嵌入的）：用在第 k 個階段時，依賴的階段必須在 k 之前；自由名字必須由 each 提供。
  function materialDeps(name, seen = new Set()) {
    const info = materialInfo.get(name)
    const out = { stages: new Set(), free: new Set(), plain: new Set() }
    if (!info || seen.has(name)) return out
    seen.add(name)
    for (const stage of info.stageDeps || []) out.stages.add(stage)
    for (const free of info.freeRoots || []) out.free.add(free)
    for (const name of info.plainRoots || []) out.plain.add(name)
    for (const embedded of info.embeds) {
      const child = materialDeps(embedded, seen)
      for (const stage of child.stages) out.stages.add(stage)
      for (const free of child.free) out.free.add(free)
      for (const plain of child.plain) out.plain.add(plain)
    }
    return out
  }
  // 名字出現在不加 @ 的方括號裡（mvu.隊[阿青]）：多半是想寫固定的鍵。算到時那一輪會出錯；2.0 再改成載入錯誤
  function warnPlain(at, name, deps, known) {
    for (const free of deps.plain) {
      if (known.includes(free) || deps.free.has(free)) continue
      warn(at, '材料「' + name + "」的路徑方括號裡有「" + free + "」，這裡沒有這個名字，讀到這條路徑的那一輪會改成自然續寫；是固定的鍵就寫 ['" + free + "'] 或 ." + free)
    }
  }
  function checkMaterialUse(path, names, { beforeStage = Infinity, locals = [], forFrontstage = false } = {}) {
    if (!Array.isArray(names) || !names.every(item => typeof item === 'string')) { error(path, '要寫材料名字清單'); return }
    const seen = new Set()
    names.forEach((name, index) => {
      const at = join(path, index)
      if (seen.has(name)) error(at, '材料「' + name + '」在同一個清單裡出現兩次')
      seen.add(name)
      if (!materialInfo.has(name)) { error(at, '沒有「' + name + '」這份材料'); return }
      const deps = materialDeps(name)
      for (const stage of deps.stages) {
        if (stageResults.get(stage).index >= beforeStage) error(at, '材料「' + name + '」讀到階段 ' + stage + '，這裡還沒跑到')
      }
      for (const free of deps.free) {
        if (!locals.includes(free)) error(at, '材料「' + name + '」用到「' + free + '」，這裡沒有這個名字（只有 each 的局部名字能這樣用）')
      }
      warnPlain(at, name, deps, locals)
      if (forFrontstage && !FRONTSTAGE_SOURCES.includes(materialInfo.get(name).from)) {
        error(at, '參考資料不能放 ' + materialInfo.get(name).from + ' 材料（能放：' + FRONTSTAGE_SOURCES.join('、') + '）')
      }
    })
  }

  stages.forEach((stage, index) => {
    if (!isObject(stage)) return
    const path = join('stages', index)
    const allowedHere = { beforeStage: index }
    if (has(stage, 'when')) {
      const record = field(join(path, 'when'), stage.when, 'bool')
      if (record) checkRoots(join(path, 'when'), record.parts, allowedHere)
    }
    if (stage.type === 'fuzzy' && Array.isArray(stage.judgments)) checkJudgments(path, stage.judgments, index)
    if (stage.type === 'program' && Array.isArray(stage.steps)) checkProgram(path, stage, index)
  })

  function checkJudgments(stagePath, judgments, stageIdx) {
    const ids = new Set()
    let expanded = 0
    judgments.forEach((judgment, index) => {
      const path = join(join(stagePath, 'judgments'), index)
      if (!isObject(judgment)) { error(path, '判斷必須是物件'); return }
      if (typeof judgment.id !== 'string' || !ID_PATTERN.test(judgment.id)) error(join(path, 'id'), '判斷 ID 必填，只能用中文、英文、數字和底線')
      else if (ids.has(judgment.id)) error(join(path, 'id'), '判斷 ID「' + judgment.id + '」在同一階段重複')
      else ids.add(judgment.id)
      if (!JUDGMENT_TYPES.includes(judgment.type)) { error(join(path, 'type'), 'type 只能是 single、multi、fill、number、list（只接受英文）'); return }
      const allowedKeys = [...JUDGMENT_KEYS.common, ...JUDGMENT_KEYS[judgment.type]]
      for (const key of Object.keys(judgment)) if (!allowedKeys.includes(key)) error(join(path, key), judgment.type + ' 題沒有「' + key + '」這個欄位')
      if (!has(judgment, 'ask')) error(path, '必須寫 ask')
      if (!has(judgment, 'default')) error(path, '必須寫 default（模型失敗時用的值）')

      const locals = []
      if (has(judgment, 'each')) {
        const each = judgment.each
        const eachPath = join(path, 'each')
        if (!isObject(each)) error(eachPath, 'each 必須是物件')
        else {
          for (const key of Object.keys(each)) if (!['from', 'as', 'key'].includes(key)) error(join(eachPath, key), 'each 沒有「' + key + '」這個欄位')
          for (const key of ['from', 'as', 'key']) if (!has(each, key)) error(eachPath, 'each 必須寫 ' + key)
          if (has(each, 'from')) {
            const record = field(join(eachPath, 'from'), each.from, 'list')
            if (record) checkRoots(join(eachPath, 'from'), record.parts, { beforeStage: stageIdx })
          }
          if (has(each, 'as')) {
            if (!checkLocalName(join(eachPath, 'as'), each.as)) return
            locals.push(each.as)
          }
          if (has(each, 'key')) {
            const record = field(join(eachPath, 'key'), each.key, 'text', { allowIndex: true })
            if (record) checkRoots(join(eachPath, 'key'), record.parts, { beforeStage: stageIdx, locals })
          }
        }
        expanded += limits.each
      } else expanded += 1
      const here = { beforeStage: stageIdx, locals }
      const textField = (key, expect, ctx = {}) => {
        if (!has(judgment, key)) return null
        const record = field(join(path, key), judgment[key], expect, ctx)
        if (record) checkRoots(join(path, key), record.parts, { ...here, locals: [...locals, ...(record.parts.locals || [])] })
        return record
      }
      textField('ask', 'text')
      textField('when', 'bool')
      textField('default', 'any')
      if (has(judgment, 'context')) checkMaterialUse(join(path, 'context'), judgment.context, { beforeStage: stageIdx, locals })
      if (has(judgment, 'reason') && judgment.reason !== true && !(Number.isInteger(judgment.reason) && judgment.reason > 0)) error(join(path, 'reason'), 'reason 要寫 true 或正整數（字數上限）')
      if (has(judgment, 'batch') && !(Number.isInteger(judgment.batch) && judgment.batch > 0)) error(join(path, 'batch'), 'batch 要寫正整數')
      if (has(judgment, 'allowNone') && typeof judgment.allowNone !== 'boolean') error(join(path, 'allowNone'), 'allowNone 要寫 true 或 false')
      if (judgment.type === 'number') checkNumberSpec(path, judgment)
      else for (const key of ['min', 'max']) {
        if (has(judgment, key) && !(Number.isInteger(judgment[key]) && judgment[key] >= 0)) error(join(path, key), key + ' 要寫 0 以上的整數')
      }
      if (Number.isInteger(judgment.min) && Number.isInteger(judgment.max) && judgment.min > judgment.max && judgment.type !== 'number') error(path, 'min 不能大於 max')

      let fixedIds = null
      let generated = false
      if (judgment.type === 'single' || judgment.type === 'multi') {
        if (!has(judgment, 'options')) error(path, judgment.type + ' 題必須寫 options')
        else {
          const result = checkOptions(join(path, 'options'), judgment.options, here)
          fixedIds = result.fixedIds
          generated = result.generated
        }
      }
      if (judgment.type === 'list' && has(judgment, 'fields')) checkListFields(join(path, 'fields'), judgment.fields, here)
      if (has(judgment, 'default')) checkDefault(join(path, 'default'), judgment, fixedIds, generated)
    })
    if (expanded > limits.judgments) warn(stagePath, '這個階段最多可能展開 ' + expanded + ' 題，超過每輪模糊題總數上限 ' + limits.judgments)
  }

  function checkOptions(path, options, here) {
    if (!isObject(options) || !Object.keys(options).length) { error(path, 'options 必須是物件，至少一個選項'); return { fixedIds: null, generated: false } }
    const keys = Object.keys(options)
    const generated = keys.length === 2 && has(options, 'key') && has(options, 'value') && typeof options.key === 'string' && options.key.includes('@')
    if (generated) {
      for (const key of ['key', 'value']) {
        const record = field(join(path, key), options[key], 'text', { allowIndex: true })
        if (record) checkRoots(join(path, key), record.parts, here)
      }
      return { fixedIds: null, generated: true }
    }
    for (const id of keys) {
      if (!id.trim()) error(path, '選項 ID 不能是空的')
      const record = field(join(path, id), options[id], 'text')
      if (record) checkRoots(join(path, id), record.parts, here)
    }
    return { fixedIds: keys, generated: false }
  }

  function checkListFields(path, fields, here) {
    if (!isObject(fields) || !Object.keys(fields).length) { error(path, 'fields 必須是物件，至少一個欄位'); return }
    for (const [name, spec] of Object.entries(fields)) {
      const at = join(path, name)
      if (!isObject(spec)) { error(at, '欄位定義必須是物件'); continue }
      if (!has(LIST_FIELD_KEYS, spec.type)) { error(join(at, 'type'), '列舉的欄位只能是 fill、number、single、multi（不能再放 list）'); continue }
      for (const key of Object.keys(spec)) if (!LIST_FIELD_KEYS[spec.type].includes(key)) error(join(at, key), spec.type + ' 欄位沒有「' + key + '」')
      if (spec.type === 'number') {
        checkNumberSpec(at, spec)
        if (has(spec, 'allowNone') && typeof spec.allowNone !== 'boolean') error(join(at, 'allowNone'), 'allowNone 要寫 true 或 false')
      } else if (spec.type !== 'fill') {
        if (!has(spec, 'options')) error(at, spec.type + ' 欄位必須寫 options')
        else checkOptions(join(at, 'options'), spec.options, here)
      }
    }
  }

  // 數字題、列舉的數字欄位：min、max 必填，只收固定數字
  function checkNumberSpec(path, spec) {
    if (has(spec, 'integer') && typeof spec.integer !== 'boolean') error(join(path, 'integer'), 'integer 要寫 true 或 false')
    const whole = spec.integer !== false
    const good = value => typeof value === 'number' && Number.isFinite(value) && (!whole || Number.isInteger(value))
    for (const key of ['min', 'max']) {
      if (!has(spec, key)) error(path, 'number 必須寫 ' + key)
      else if (!good(spec[key])) error(join(path, key), key + (whole ? ' 要寫固定的整數（要收小數就寫 "integer": false）' : ' 要寫固定的數字'))
    }
    if (good(spec.min) && good(spec.max) && spec.min > spec.max) error(path, 'min 不能大於 max')
  }

  function checkDefault(path, judgment, fixedIds, generated) {
    const value = judgment.default
    if (judgment.type === 'number') {
      if (value === null) {
        if (judgment.allowNone !== true) error(path, '數字題的 default 要寫 null，得先打開 allowNone')
      } else if (typeof value !== 'number' || !Number.isFinite(value)) error(path, '數字題的 default 要寫固定的數字' + (judgment.allowNone === true ? '或 null' : ''))
      else if (judgment.integer !== false && !Number.isInteger(value)) error(path, 'default 要是整數')
      else if (value < judgment.min || value > judgment.max) error(path, 'default ' + value + ' 不在 ' + judgment.min + '～' + judgment.max)
      return
    }
    if (typeof value === 'string' && value.includes('@')) return // 模板：執行時才知道
    switch (judgment.type) {
      case 'single':
        if (value === null) {
          if (!judgment.allowNone && !generated) error(path, '固定選項的單選題，default 要寫一個選項 ID（或打開 allowNone）')
        } else if (typeof value !== 'string') error(path, '單選題的 default 要寫一個選項 ID')
        else if (fixedIds && !fixedIds.includes(value)) error(path, 'default「' + value + '」不是選項 ID（' + fixedIds.join('、') + '）')
        break
      case 'multi':
        if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) error(path, '多選題的 default 要寫 ID 清單或 []')
        else if (fixedIds) for (const item of value) if (!fixedIds.includes(item)) error(path, 'default 裡的「' + item + '」不是選項 ID')
        break
      case 'fill':
        if (typeof value !== 'string') error(path, '填空題的 default 要寫文字（可以是 ""）')
        break
      case 'list':
        if (!Array.isArray(value)) error(path, '列舉題的 default 要寫清單，通常是 []')
        break
    }
  }

  function checkLocalName(path, name) {
    if (typeof name !== 'string' || !ID_PATTERN.test(name)) { error(path, '名字只能用中文、英文、數字和底線'); return false }
    if (RESERVED_ROOTS.includes(name)) { error(path, '名字「' + name + '」和保留根名重複'); return false }
    if (stageResults.has(name)) { error(path, '名字「' + name + '」和階段 ID 重複'); return false }
    return true
  }

  function checkProgram(stagePath, stage, stageIdx) {
    const defined = new Set() // 本階段前面步驟算出的名字（照文件順序）
    const checks = new Set() // 其中是檢定的
    const otherNames = new Map() // 檢定以外的步驟用的名字
    collectResultNames(stage.steps, otherNames, RESULT_STEPS.filter(item => item !== 'check'))
    function walk(steps, path, ctx) {
      if (!Array.isArray(steps)) { error(path, '必須是步驟陣列'); return }
      if (ctx.depth > FIXED_LIMITS.nesting) { error(path, '步驟巢狀超過 ' + FIXED_LIMITS.nesting + ' 層'); return }
      steps.forEach((step, index) => checkStep(step, join(path, index), ctx))
    }
    function use(path, value, expect, ctx, extra = {}) {
      const record = field(path, value, expect, extra)
      if (record) {
        // as、index 的名字蓋過同名的檢定；@each 的名字只在它的範圍內蓋過（checkCheckRefs 逐條公式看）
        checkRoots(path, record.parts, { beforeStage: stageIdx, locals: [...defined, ...ctx.locals, ...record.parts.locals], checks: new Set([...checks].filter(item => !ctx.locals.includes(item))) })
      }
      return record
    }
    function checkStep(step, path, ctx) {
      if (!isObject(step)) { error(path, '步驟必須是物件'); return }
      const types = Object.keys(step).filter(key => has(STEP_TYPES, key))
      if (types.length !== 1) { error(path, types.length ? '一個步驟只能有一個類型鍵，這裡有 ' + types.join('、') : '步驟沒有類型鍵（let、if、event…）'); return }
      const type = types[0]
      const spec = STEP_TYPES[type]
      for (const key of Object.keys(step)) {
        if (key !== 'label' && !spec.req.includes(key) && !spec.opt.includes(key)) error(join(path, key), type + ' 步驟沒有「' + key + '」這個欄位')
      }
      for (const key of spec.req) if (!has(step, key)) error(path, type + ' 步驟必須寫 ' + key)
      if (has(step, 'label') && typeof step.label !== 'string') error(join(path, 'label'), 'label 要是文字')
      const name = (key, at) => {
        if (!checkLocalName(join(path, at), key)) return false
        return true
      }
      switch (type) {
        case 'let':
        case 'flag':
          if (has(step, 'value')) use(join(path, 'value'), step.value, 'any', ctx, { whole: true })
          if (name(step[type], type)) defined.add(step[type])
          break
        case 'roll':
          if (has(step, 'dice')) use(join(path, 'dice'), step.dice, 'text', ctx)
          if (has(step, 'secret') && typeof step.secret !== 'boolean') error(join(path, 'secret'), 'secret 要寫 true 或 false')
          if (name(step.roll, 'roll')) defined.add(step.roll)
          break
        case 'check': {
          if (has(step, 'dice')) use(join(path, 'dice'), step.dice, 'text', ctx)
          if (has(step, 'dc')) use(join(path, 'dc'), step.dc, 'number', ctx)
          for (const key of ['under', 'secret']) if (has(step, key) && typeof step[key] !== 'boolean') error(join(path, key), key + ' 要寫 true 或 false')
          if (has(step, 'bands')) {
            const shared = typeof step.bands === 'string'
            if (shared && (!isObject(constants) || !isObject(constants[step.bands]))) error(join(path, 'bands'), 'const 裡沒有「' + step.bands + '」這張表')
            else {
              const { errors: wrong, warnings: odd } = bandProblems(shared ? constants[step.bands] : step.bands)
              for (const message of wrong) error(join(path, 'bands'), message)
              for (const message of odd) warn(join(path, 'bands'), message)
            }
          }
          if (has(step, 'crit')) {
            for (const message of parseCrit(step.crit).errors) error(join(path, 'crit'), message)
            if (naturalOfTemplate(step.dice).natural === 'no') warn(join(path, 'crit'), '這個骰式沒有天然骰點（第一組骰子要剛好採用一顆），crit 不會有作用')
          }
          if (name(step.check, 'check')) {
            if (otherNames.has(step.check)) error(join(path, 'check'), '檢定的名字「' + step.check + '」和同一階段的 ' + otherNames.get(step.check).type + ' 步驟重複')
            defined.add(step.check)
            checks.add(step.check)
          }
          break
        }
        case 'table':
          if (typeof step.from !== 'string' || !isObject(constants) || !isObject(constants[step.from])) error(join(path, 'from'), 'const 裡沒有「' + step.from + '」這張表')
          if (has(step, 'key')) use(join(path, 'key'), step.key, typeof step.key === 'number' ? 'any' : 'textOrNumber', ctx)
          if (has(step, 'default')) use(join(path, 'default'), step.default, 'any', ctx, { whole: true })
          if (name(step.table, 'table')) defined.add(step.table)
          break
        case 'collect': {
          if (has(step, 'from')) use(join(path, 'from'), step.from, 'any', ctx)
          const local = has(step, 'as') && name(step.as, 'as') ? [step.as] : []
          if (has(step, 'where')) use(join(path, 'where'), step.where, 'bool', { ...ctx, locals: [...ctx.locals, ...local] })
          if (has(step, 'max')) {
            use(join(path, 'max'), step.max, 'number', ctx)
            if (typeof step.max === 'number' && step.max > limits.collect) warn(join(path, 'max'), 'max ' + step.max + ' 超過目前的 collect 上限 ' + limits.collect + '，執行時取 ' + limits.collect)
          }
          if (name(step.collect, 'collect')) defined.add(step.collect)
          break
        }
        case 'pick': {
          const source = has(step, 'from') ? checkPickFrom(join(path, 'from'), step, ctx) : null
          const local = has(step, 'as') && name(step.as, 'as') ? [step.as] : []
          for (const key of ['where', 'weight']) {
            if (!has(step, key)) continue
            if (!has(step, 'as')) error(path, 'pick 寫了 ' + key + ' 就要寫 as，才讀得到每一項')
            use(join(path, key), step[key], key === 'where' ? 'bool' : 'number', { ...ctx, locals: [...ctx.locals, ...local] })
          }
          if (source === 'weights' && has(step, 'weight')) error(join(path, 'weight'), '「' + step.from + '」的值已經是權重，不能再寫 weight')
          if (has(step, 'count')) {
            use(join(path, 'count'), step.count, 'number', ctx)
            if (typeof step.count === 'number' && !(Number.isInteger(step.count) && step.count >= 0)) error(join(path, 'count'), 'count 要是 0 以上的整數')
            else if (typeof step.count === 'number' && step.count > limits.collect) warn(join(path, 'count'), 'count ' + step.count + ' 超過目前的上限 ' + limits.collect + '，執行時取 ' + limits.collect)
          }
          for (const key of ['allowRepeat', 'secret']) if (has(step, key) && typeof step[key] !== 'boolean') error(join(path, key), key + ' 要寫 true 或 false')
          if (step.allowRepeat === true && !has(step, 'count')) error(join(path, 'allowRepeat'), 'allowRepeat 要和 count 一起用')
          if (name(step.pick, 'pick')) defined.add(step.pick)
          break
        }
        case 'if':
          use(join(path, 'if'), step.if, 'bool', ctx)
          walk(step.then, join(path, 'then'), { ...ctx, depth: ctx.depth + 1 })
          if (has(step, 'else')) walk(step.else, join(path, 'else'), { ...ctx, depth: ctx.depth + 1 })
          break
        case 'switch':
          use(join(path, 'switch'), step.switch, 'any', ctx)
          if (!isObject(step.cases)) error(join(path, 'cases'), 'cases 必須是物件')
          else for (const [key, branch] of Object.entries(step.cases)) walk(branch, join(join(path, 'cases'), key), { ...ctx, depth: ctx.depth + 1 })
          if (has(step, 'default')) walk(step.default, join(path, 'default'), { ...ctx, depth: ctx.depth + 1 })
          break
        case 'repeat': {
          use(join(path, 'repeat'), step.repeat, 'number', ctx)
          const local = has(step, 'as') && name(step.as, 'as') ? [step.as] : []
          walk(step.do, join(path, 'do'), { ...ctx, loop: true, depth: ctx.depth + 1, locals: [...ctx.locals, ...local] })
          break
        }
        case 'for': {
          use(join(path, 'for'), step.for, 'any', ctx)
          const local = []
          if (has(step, 'as') && name(step.as, 'as')) local.push(step.as)
          if (has(step, 'index') && name(step.index, 'index')) local.push(step.index)
          walk(step.do, join(path, 'do'), { ...ctx, loop: true, depth: ctx.depth + 1, locals: [...ctx.locals, ...local] })
          break
        }
        case 'while':
          use(join(path, 'while'), step.while, 'bool', ctx)
          if (!(Number.isInteger(step.max) && step.max > 0)) error(join(path, 'max'), 'while 必須寫上限 max（正整數，只能寫字面值）')
          else if (step.max > limits.loop) warn(join(path, 'max'), 'max ' + step.max + ' 超過目前的迴圈上限 ' + limits.loop + '，執行時取 ' + limits.loop)
          walk(step.do, join(path, 'do'), { ...ctx, loop: true, depth: ctx.depth + 1 })
          break
        case 'break':
        case 'continue':
          if (step[type] !== true) error(join(path, type), type + ' 要寫成 { "' + type + '": true }')
          if (!ctx.loop) error(path, type + ' 只能出現在迴圈（repeat、for、while）裡')
          break
        case 'stop':
          if (step.stop !== true && typeof step.stop !== 'string') error(join(path, 'stop'), 'stop 要寫 true 或原因文字')
          break
        case 'event':
          use(join(path, 'event'), step.event, 'text', ctx)
          if (has(step, 'need')) checkEnumField(join(path, 'need'), step.need, NEEDS, ctx)
          if (has(step, 'tone')) checkEnumField(join(path, 'tone'), step.tone, TONES, ctx)
          if (has(step, 'group')) use(join(path, 'group'), step.group, 'text', ctx)
          break
        case 'change': {
          if (env.hasMvu === false) error(path, '這張卡沒有 MVU，不能用 change')
          const ops = CHANGE_OPS.filter(op => has(step, op))
          if (ops.length !== 1) error(path, ops.length ? '一個 change 只能有一種操作，這裡有 ' + ops.join('、') : 'change 要寫 set、add、push、put、remove 其中一個')
          const op = ops[0]
          checkChangeTarget(join(path, 'change'), step.change, ctx, { op, step })
          if (op === 'put' && !has(step, 'value')) error(path, 'put 必須寫 value')
          if (op !== 'put' && has(step, 'value')) error(join(path, 'value'), 'value 只用在 put')
          if (has(step, 'clamp')) {
            if (op !== 'set' && op !== 'add') error(join(path, 'clamp'), 'clamp 只能用在 set、add')
            if (!Array.isArray(step.clamp) || step.clamp.length !== 2 || !step.clamp.every(item => typeof item === 'number') || step.clamp[0] > step.clamp[1]) {
              error(join(path, 'clamp'), 'clamp 要寫成 [最小, 最大]')
            }
          }
          if (op === 'remove' && step.remove !== true) error(join(path, 'remove'), 'remove 要寫 true')
          for (const key of ['set', 'add', 'push', 'value']) if (has(step, key)) use(join(path, key), step[key], 'any', ctx, { whole: key !== 'add' })
          if (op === 'add' && typeof step.add !== 'number' && !(typeof step.add === 'string' && compiled.get(join(path, 'add')) && compiled.get(join(path, 'add')).kind === 'single')) {
            error(join(path, 'add'), 'add 要寫數字或單獨一個 @{…}')
          }
          if (op === 'put') use(join(path, 'put'), step.put, 'text', ctx)
          break
        }
      }
    }
    /** pick 的 from：const 的名字，或單獨一個 @{…}。回傳 const 的表怎麼抽（weights／keys），其他是 null。 */
    function checkPickFrom(path, step, ctx) {
      const { from } = step
      if (typeof from !== 'string') { error(path, 'from 要寫 const 裡的名字，或單獨一個 @{…}；直接寫的清單、物件請放進 const'); return null }
      const known = value => value !== null && typeof value === 'object'
      if (!from.includes('@')) {
        const source = isObject(constants) && has(constants, from) ? constants[from] : undefined
        if (!known(source)) { error(path, source === undefined ? 'const 裡沒有「' + from + '」；變量和前面的結果要寫 @{…}' : 'const 的「' + from + '」不是清單或表，不能抽'); return null }
        if (!Object.keys(source).length) warn(path, '「' + from + '」是空的，永遠抽不到')
        if (Array.isArray(source)) return null
        const kind = tableKind(source)
        if (kind === 'mixed') error(path, '「' + from + '」有的值是數字、有的不是；當權重表用時每個值都要是數字')
        if (kind === 'weights') {
          const wrong = Object.keys(source).filter(key => !(source[key] >= 0))
          if (wrong.length) error(path, '「' + from + '」的權重不能是負數：' + wrong.join('、'))
          else if (!Object.values(source).some(value => value > 0)) warn(path, '「' + from + '」的權重都是 0，永遠抽不到')
        }
        return kind
      }
      const record = use(path, from, 'any', ctx)
      if (!record) return null
      if (record.compiled.kind !== 'single') { error(path, 'from 要寫 const 裡的名字，或單獨一個 @{…}'); return null }
      // 寫死的 const 路徑指到權重表：最上層的算錯；更裡面的沒有名字可寫，只警告
      const node = record.compiled.formula
      const segments = node.t === 'path' && node.base.t === 'name' && node.base.name === 'const' ? fixedSegments(node) : []
      if (!segments.length) return null
      const table = segments.reduce((value, key) => (value !== null && typeof value === 'object' && has(value, key) ? value[key] : null), constants)
      const weights = value => isObject(value) && Object.keys(value).length > 0 && tableKind(value) === 'weights'
      // 最後一段是變量（const.季節[mvu.季]）：裡面每一張都是權重表才警告
      const inner = segments.length === node.segs.length - 1 && node.segs[segments.length].k === 'index' && isObject(table) && Object.keys(table).length > 0 && Object.values(table).every(weights)
      if (!inner && (segments.length !== node.segs.length || !weights(table))) return null
      if (!inner && segments.length === 1) error(path, '這樣會抽到數字，不是名字；權重表請直接寫 "from": "' + segments[0] + '"')
      else warn(path, '這樣會抽到數字，不是名字；要照權重抽，from 寫 @{keys(這張表)}，再用 weight 讀每個名字的數字')
      return null
    }
    function checkEnumField(path, value, allowed, ctx) {
      if (typeof value === 'string' && !value.includes('@')) {
        if (!allowed.includes(value)) error(path, '只能是 ' + allowed.join('、'))
        return
      }
      const record = use(path, value, 'text', ctx)
      if (record && record.compiled.kind !== 'single') error(path, '只能寫字面值或單獨一個 @{…}')
    }
    function checkChangeTarget(path, target, ctx, how) {
      // whole：整條路徑都寫死；fixed 是開頭寫死的片段
      const note = (tree, plain) => {
        const fixed = fixedSegments(tree)
        changeTargets.push({ path, tree, fixed, whole: plain && fixed.length === (tree && tree.t === 'path' ? tree.segs.length : 0), ...how })
      }
      if (typeof target !== 'string' || !target.trim()) { error(path, 'change 要寫 MVU 路徑'); return }
      if (!target.includes('@')) {
        let tree
        try { tree = parseFormula(target) } catch (caught) { error(path, caught.message); return }
        const parts = staticPath(tree)
        if (!parts || (tree.t !== 'name' && tree.t !== 'path')) { error(path, 'change 的目標要是路徑；鍵名有空格或符號時寫成 mvu.背包[\'舊 鑰匙\'].數量'); return }
        if (sharedCalls(tree).length) error(path, '不加 @ 的路徑照字面，不能叫共用公式；要計算請寫 [@{…}]')
        if (parts[0] !== 'mvu') error(path, parts[0] === 'mvuStart' ? 'mvuStart 是唯讀的，change 不能寫' : 'change 的目標一律從 mvu 開始')
        if (tree.t === 'path' && tree.segs.some(seg => seg.k === 'all' || seg.k === 'keys' || seg.k === 'deep')) error(path, 'change 的目標不能有 [*]、$*、**（一次只改一個位置）')
        else if (parts[0] === 'mvu') { ownTarget(path, ownedSegments(tree)); note(tree, true) }
        return
      }
      if (/^\s*mvuStart\b/.test(target)) error(path, 'mvuStart 是唯讀的，change 不能寫')
      use(path, target, 'text', ctx)
      // 動態目標：歸屬取到動態部分之前（設計 §7.1「路徑歸屬」）
      // 只留 @ 前面寫完整的片段：「mvu.第@{n}章」的「第」不是完整的鍵
      // 「mvu.幹員@if(…).甲@end」的「幹員」是完整的：@if、@each 的內容從 . 或 [ 開始
      const before = target.slice(0, target.indexOf('@'))
      const prefix = dynamicStartsNewKey(target) ? before : before.replace(/(\[\s*'(?:[^'\\]|\\.)*|[.\[][^.[\]]*)$/, '')
      let parts = null
      let tree = null
      try { tree = parseFormula(prefix); parts = staticPath(tree) } catch (ignored) {}
      // 固定部分寫錯只警告：1.2.0 以前收下過，改到那一步的那一輪才會出錯（2.0 再改成載入錯誤）
      const wrong = message => { warn(path, message + '；改到這裡的那一輪會改成自然續寫'); ownTarget(path, []) }
      if (!parts || parts[0] !== 'mvu') note(null, false)
      if (tree && sharedCalls(tree).some(node => formulaTable.has(node.fn))) error(path, '不加 @ 的路徑照字面，不能叫共用公式；要計算請寫 [@{…}]')
      else if (tree && sharedCalls(tree).length) wrong('change 的目標裡沒有 ' + sharedCalls(tree)[0].fn + '() 這個函數')
      else if (parts && parts[0] === 'mvu') { ownTarget(path, ownedSegments(tree)); note(tree, false) }
      else if (!prefix.trim()) ownTarget(path, [])
      else if (!parts || parts[0] !== 'mvuStart') wrong(parts && tree.t !== 'bin' && (tree.t === 'name' || tree.t === 'path') ? 'change 的目標一律從 mvu 開始' : 'change 的目標「' + prefix.trim() + '」不是路徑；鍵名有空格或符號時寫成 mvu.背包[\'舊 鑰匙\'].數量')
    }
    // 歸屬取到清單那一層為止。[2] 是鍵還是清單位置要看初始變量；看不到時當成清單位置，停在上一層
    function ownedSegments(tree) {
      let node = env.initvar && env.initvar.kind === 'json' ? env.initvar.value : undefined
      const out = []
      for (const segment of fixedSegments(tree)) {
        if (Array.isArray(node) || (typeof segment === 'number' && !isObject(node))) break
        out.push(String(segment))
        node = isObject(node) ? node[segment] : undefined
      }
      return out
    }
    function ownTarget(path, segments) {
      if (!segments.length) { notices.push({ path, message: 'change 的目標從最上層就是動態的，推算不出歸屬，這個 change 改的路徑不會自動列入程序管的路徑（需要的話在 settle.program 補列）' }); return }
      if (!autoOwned.some(item => item.join('.') === segments.join('.'))) autoOwned.push(segments)
    }
    walk(stage.steps, join(stagePath, 'steps'), { loop: false, depth: 1, locals: [] })
  }

  // ---- 大綱、潤飾、參考資料、分卷 ----
  // 這些公式讀到的固定路徑，連叫到的共用公式一起看
  const pathsIn = formulas => {
    const out = []
    if (formulasSound) for (const formula of formulas) readPaths(formula, formulaTable, parts => out.push(parts))
    return out
  }
  const afterAll = { beforeStage: Infinity }
  if (has(raw, 'outline')) {
    if (!isObject(raw.outline)) error('outline', 'outline 必須是物件')
    else {
      for (const key of Object.keys(raw.outline)) if (key !== 'template') error(join('outline', key), 'outline 沒有「' + key + '」這個欄位')
      if (has(raw.outline, 'template')) {
        const record = field('outline.template', raw.outline.template, 'text', { allowMaterial: true })
        if (record) {
          checkRoots('outline.template', record.parts, { ...afterAll, events: true, locals: record.parts.locals })
          checkEmbeds('outline.template', record.parts.materials, ['events'])
          const mentionsInput = !formulasSound || pathsIn(record.parts.formulas).some(parts => parts[0] === 'sys' && parts[1] === 'input')
          if (!mentionsInput) warn('outline.template', '自訂大綱模板沒有引用 sys.input：有大綱時寫作請求不另放玩家輸入，寫作模型會不知道玩家做了什麼')
        }
      }
    }
  }
  if (has(raw, 'polish')) {
    if (!isObject(raw.polish)) error('polish', 'polish 必須是物件')
    else {
      for (const key of Object.keys(raw.polish)) if (!['enabled', 'context', 'guide', 'max', 'runWhenEmpty'].includes(key)) error(join('polish', key), 'polish 沒有「' + key + '」這個欄位')
      if (has(raw.polish, 'context')) checkMaterialUse('polish.context', raw.polish.context, afterAll)
      if (has(raw.polish, 'guide')) {
        const record = field('polish.guide', raw.polish.guide, 'text', { allowMaterial: true })
        if (record) { checkRoots('polish.guide', record.parts, { ...afterAll, locals: record.parts.locals }); checkEmbeds('polish.guide', record.parts.materials) }
      }
      if (has(raw.polish, 'max') && !(Number.isInteger(raw.polish.max) && raw.polish.max > 0)) error('polish.max', 'max 要寫正整數')
      if (has(raw.polish, 'runWhenEmpty') && typeof raw.polish.runWhenEmpty !== 'boolean') error('polish.runWhenEmpty', 'runWhenEmpty 要寫 true 或 false')
    }
  }
  if (has(raw, 'frontstage')) {
    if (!isObject(raw.frontstage)) error('frontstage', 'frontstage 要寫成物件 { "normal": [...], "fallback": [...] }，不能直接寫陣列')
    else {
      for (const key of Object.keys(raw.frontstage)) if (key !== 'normal' && key !== 'fallback') error(join('frontstage', key), 'frontstage 只有 normal 和 fallback')
      for (const key of ['normal', 'fallback']) if (has(raw.frontstage, key)) checkMaterialUse(join('frontstage', key), raw.frontstage[key], { ...afterAll, forFrontstage: true })
      if (Array.isArray(raw.frontstage.fallback)) {
        for (const name of raw.frontstage.fallback) {
          if (materialInfo.has(name) && materialInfo.get(name).from === 'stage') warn('frontstage.fallback', '「' + name + '」是 stage 材料：沒有大綱的輪次階段結果是空的，這份材料永遠空白')
        }
      }
      if (!has(raw.frontstage, 'fallback')) warn('frontstage', 'frontstage 沒有寫 fallback，fallback 輪會附完整變量快照' + snapshotSize(env) + '，建議自己挑選')
    }
  } else if (stages.length) warn('frontstage', '沒有寫 frontstage：正常輪只給召回的世界書，fallback 輪會附完整變量快照' + snapshotSize(env))
  if (has(raw, 'volumes')) {
    if (!isObject(raw.volumes)) error('volumes', 'volumes 必須是物件')
    else {
      for (const key of Object.keys(raw.volumes)) if (key !== 'breakWhen') error(join('volumes', key), 'volumes 沒有「' + key + '」這個欄位')
      if (has(raw.volumes, 'breakWhen')) {
        const record = field('volumes.breakWhen', raw.volumes.breakWhen, 'bool')
        if (record) checkRoots('volumes.breakWhen', record.parts, afterAll)
      }
    }
  }

  // provided：這個位置本來就有的名字（大綱模板的 events）
  function checkEmbeds(path, names, provided = []) {
    for (const name of names) {
      if (!materialInfo.has(name)) { error(path, '嵌入了不存在的材料「' + name + '」'); continue }
      const deps = materialDeps(name)
      for (const free of deps.free) if (!provided.includes(free)) error(path, '材料「' + name + '」用到「' + free + '」，這裡沒有這個名字')
      warnPlain(path, name, deps, provided)
    }
  }

  // ---- 隱藏屬性：note 引用了隱藏數值 ----
  if (Array.isArray(env.hiddenPaths) && env.hiddenPaths.length) {
    for (const [name, info] of materialInfo) {
      if (info.from !== 'note') continue
      for (const record of info.records) {
        const read = pathsIn(record.parts.formulas).filter(parts => parts[0] === 'mvu').map(parts => parts.slice(1).join('.'))
        for (const joined of new Set(read)) {
          const hit = env.hiddenPaths.find(hidden => joined === hidden || joined.startsWith(hidden + '.'))
          if (hit) warn(record.path, 'note「' + name + '」引用了隱藏數值 ' + hit + '，若它會交給寫作模型，請自己避免寫出數字')
        }
      }
    }
  }

  // ---- 叫共用公式的地方：公式存在、參數個數、沒有整個階段當參數 ----
  for (const { path, parts, plain } of fieldRecords) {
    if (plain) continue // checkMvuPaths 看過了
    parts.formulas.forEach((formula, index) => {
      const eachNames = parts.formulaLocals[index] || [] // @each 的名字可以和階段同名，指的是那一項
      const wholeStage = arg => {
        if (arg.t === 'cond') return wholeStage(arg.a) || wholeStage(arg.b)
        if (arg.t === 'bin' && ['??', '||', '&&'].includes(arg.op)) return (arg.op !== '&&' && wholeStage(arg.a)) || wholeStage(arg.b)
        const keys = arg.t === 'name' || (arg.t === 'path' && arg.segs.every(seg => seg.k === 'key')) ? staticPath(arg) : null
        if (!keys || eachNames.includes(keys[0])) return null
        return stageResults.has(keys[0] === 'prev' ? keys[1] : keys[0]) && keys.length === (keys[0] === 'prev' ? 2 : 1) ? keys.join('.') : null
      }
      for (const node of sharedCalls(formula)) {
        const problem = callProblem(node, formulaTable)
        if (problem) error(path, problem)
        for (const stage of node.args.map(wholeStage)) if (stage) error(path, '整個階段「' + stage + '」不能當參數，請傳裡面的結果，例如 ' + node.fn + '(' + stage + '.名字)')
      }
    })
  }
  // 這段文字是設定（玩家也能改），不屬於這張卡，讀不到共用公式
  const header = isObject(raw.texts) && isObject(raw.texts.judge) ? raw.texts.judge.questionsHeader : null
  if (typeof header === 'string') {
    const at = 'texts.judge.questionsHeader'
    try {
      const parts = templateParts(compileTemplate(header))
      const calls = parts.formulas.flatMap(sharedCalls)
      const unreadable = parts.formulas.some((formula, index) => [...formulaRoots(formula)].some(name => name !== 'sys' && !parts.formulaLocals[index].includes(name)))
      if (calls.some(node => formulaTable.has(node.fn))) error(at, 'texts 的文字不能叫共用公式')
      else if (calls.length) warn(at, '沒有 ' + calls[0].fn + '() 這個函數，會改用內建的標題')
      else if (unreadable || parts.materials.length) warn(at, '題目區標題只讀得到 sys（例如 @{sys.count}），會改用內建的標題')
    } catch (caught) { warn(at, caught.message + '；會改用內建的標題') }
  }

  // ---- settle：路徑歸屬（規格 §1.6）----
  const owned = { program: [], shared: [] }
  if (has(raw, 'settle')) {
    if (!isObject(raw.settle)) error('settle', 'settle 必須是物件 { "shared": [...], "program": [...] }')
    else {
      for (const key of Object.keys(raw.settle)) if (key !== 'shared' && key !== 'program') error(join('settle', key), 'settle 只有 shared 和 program')
      const seen = new Map()
      for (const owner of ['program', 'shared']) {
        if (!has(raw.settle, owner)) continue
        if (!Array.isArray(raw.settle[owner])) { error(join('settle', owner), owner + ' 要寫成路徑清單'); continue }
        raw.settle[owner].forEach((text, index) => {
          const at = join(join('settle', owner), index)
          if (env.hasMvu === false) { error(at, '這張卡沒有 MVU，不能寫 settle'); return }
          if (typeof text !== 'string' || !text.trim()) { error(at, '要寫 MVU 路徑文字，例如 "阿青.心情"'); return }
          if (/^\s*mvu(Start)?\b/.test(text)) { error(at, 'settle 的路徑不用寫 mvu. 開頭，直接寫 "' + text.replace(/^\s*mvu(Start)?\.?/, '') + '"'); return }
          if (text.includes('@')) { error(at, 'settle 的路徑只能寫固定的路徑，不能用 @'); return }
          let tree = null
          try { tree = parseFormula('mvu.' + text.trim()) } catch (caught) { error(at, '「' + text + '」不是合法的路徑'); return }
          const parts = staticPath(tree)
          if (!parts || tree.t !== 'path' || tree.segs.some(seg => seg.k !== 'key')) { error(at, '「' + text + '」只能用 . 接物件的鍵，不能有 [ ]、[*]、$*、**'); return }
          const segments = parts.slice(1)
          const id = segments.join('.')
          if (seen.has(id)) {
            if (seen.get(id) !== owner) error(at, '「' + id + '」同時列在 program 和 shared')
            else warn(at, '「' + id + '」重複列了兩次')
            return
          }
          seen.set(id, owner)
          owned[owner].push(segments)
          if (env.initvar && env.initvar.kind === 'json' && probePath(env.initvar.value, segments) === 'missing') warn(at, '初始變量裡找不到「' + id + '」')
        })
      }
    }
  }
  ownership = resolveOwnership({ auto: autoOwned, program: owned.program, shared: owned.shared })
  owned.shared.forEach(segments => {
    const touched = autoOwned.some(item => covers(item, segments) || covers(segments, item))
    if (!touched) warn('settle.shared', '「' + segments.join('.') + '」沒有 change 會改到，列成 shared 和交給書記一樣')
  })

  // ---- 試算：卡片初始變量 ----
  if (env.initvar && env.initvar.kind === 'unparsed') {
    notices.push({ path: '', message: '卡片的初始變量（<initvar>）有一部分讀不懂：不是 JSON，也不是支援的 YAML 寫法，或含有 EJS。路徑和「能不能新增」這次不檢查' })
  } else if (env.initvar && env.initvar.kind === 'json') {
    for (const [name, material] of Object.entries(isObject(materials) ? materials : {})) {
      if (!isObject(material) || material.from !== 'mvu' || !Array.isArray(material.paths)) continue
      material.paths.forEach((text, index) => {
        if (typeof text !== 'string' || text.includes('@') || text === 'mvu') return
        try {
          const tree = parseFormula(text)
          if (probePath(env.initvar.value, fixedSegments(tree)) === 'open') return
          const value = evaluate(tree, createScope({ mvu: env.initvar.value }))
          if (value === null || (Array.isArray(value) && !value.length)) warn(join(join('materials.' + name, 'paths'), index), '初始變量裡找不到「' + text + '」')
        } catch (ignored) {}
      })
    }
    // change 的目標和所有公式、@{…} 裡寫死的 mvu 路徑（規格 §7「試算」）
    const reported = new Set()
    const probe = (path, node) => {
      const parts = staticPath(node)
      if (!parts || (parts[0] !== 'mvu' && parts[0] !== 'mvuStart')) return
      const segments = fixedSegments(node)
      if (!segments.length || probePath(env.initvar.value, segments) !== 'missing') return
      let holder = env.initvar.value
      const text = formatPath([parts[0], ...segments.map(segment => {
        const key = keyFor(holder, segment)
        holder = holder !== null && typeof holder === 'object' ? holder[key] : undefined
        return key
      })])
      if (reported.has(path + '\n' + text)) return
      reported.add(path + '\n' + text)
      warn(path, '初始變量裡找不到「' + text + '」')
    }
    for (const item of changeTargets) if (item.tree) probe(item.path, item.tree)
    // push、put、remove 只能用在標了可擴展的地方（規格 §5.4）；不標的話玩到那一步才出錯。只查寫死、初始變量裡已經有的位置，看不準的不提醒
    const mvuRules = buildMvuRules(env.initvar)
    const literalKey = step => (typeof step.put === 'number' || typeof step.put === 'boolean' ? String(step.put) : typeof step.put === 'string' && !step.put.includes('@') ? step.put : null)
    const own = (node, key) => node !== null && typeof node === 'object' && Object.prototype.hasOwnProperty.call(node, key)
    const starts = (long, short) => short.length <= long.length && short.every((key, index) => String(key) === String(long[index]))
    // set、put 會把整個位置換掉，連同可擴展標記：可能換掉這個容器的，就看不準
    const replaces = changeTargets.filter(item => item.op === 'set' || item.op === 'put').map(({ fixed, whole, op, step }) => {
      const key = whole && op === 'put' ? literalKey(step) : null
      // @if、@each 開頭的動態部分可能是空的，目標就剛好是寫死的那一段
      return { at: key === null ? fixed : [...fixed, key], exact: op === 'set' ? whole || /@(if|each)\b/.test(String(step.change)) : key !== null }
    })
    for (const { path, fixed, whole, op, step } of changeTargets) {
      if (!whole || !['push', 'put', 'remove'].includes(op) || (op === 'remove' && !fixed.length)) continue
      const at = op === 'remove' ? fixed.slice(0, -1) : fixed
      let container = env.initvar.value
      let sure = true
      at.forEach((key, index) => {
        // 可擴展清單的位置會變（標記開局時拿掉、項目會增減）
        if (Array.isArray(container) && isExtensible(mvuRules, at.slice(0, index), container)) sure = false
        container = own(container, key) ? container[key] : undefined
      })
      if (!sure || replaces.some(item => (item.exact ? item.at.length <= at.length : item.at.length < at.length) && starts(at, item.at))) continue
      if (op === 'push' ? !Array.isArray(container) : op === 'put' ? !isObject(container) : !Array.isArray(container) && !isObject(container)) continue
      if (op === 'put' && (literalKey(step) === null || own(container, literalKey(step)))) continue
      if (isExtensible(mvuRules, at, container)) continue
      warn(path, '「' + formatPath(['mvu', ...at]) + '」在初始變量裡沒有標可擴展，玩到這一步會出錯，那一輪改成自然續寫。'
        + (Array.isArray(container) ? '請在這個清單裡加一項 "$__META_EXTENSIBLE__$"' : '請在這個物件裡加 "$meta": { "extensible": true }'))
    }
    for (const { path, parts } of fieldRecords) for (const formula of parts.formulas) walkFormula(formula, node => { if (node.t === 'path') probe(path, node) })
  }

  // ---- 程序和書記同時管同一個變量（要有卡片的世界書才查得到）----
  const entries = Array.isArray(env.entries) ? env.entries.filter(entry => entry && typeof entry.title === 'string' && typeof entry.content === 'string') : null
  for (const entry of entries || []) {
    if (entry.enabled === false || !/^\s*\[mvu_update\]/i.test(entry.title)) continue
    const hits = programPathsIn(entry.content, ownership, env.initvar && env.initvar.kind === 'json' ? env.initvar.value : null).map(segments => '「' + segments.join('.') + '」')
    if (hits.length) warn('', '世界書「' + entry.title + '」寫了 ' + hits.join('、') + ' 的更新規則，但這些變量由程序的 change 管，書記改了也會被改回：請刪掉那幾條（要兩邊都能改就列進 settle.shared；只是寫明不要更新的可以不管）')
  }

  // ---- 沒用到的 const、共用公式（有錯誤時公式可能沒讀完，不查）----
  const bookFormulas = errors.length ? null : judgeEntryFormulas({ materials, entries, partial: env.entriesPartial === true })
  if (bookFormulas && formulaTable.size) {
    const own = new Set(formulaRecords.map(item => item.record.parts))
    const { names } = withCalled([...fieldRecords.filter(record => !own.has(record.parts)).flatMap(record => record.parts.formulas), ...bookFormulas], formulaTable)
    for (const { name, key } of formulaTable.values()) if (!names.has(name)) warn(join('formulas', key), '沒有任何地方用到「' + name + '()」')
  }
  if (bookFormulas && isObject(constants)) {
    const used = usedConstants({ formulas: [...fieldRecords.flatMap(record => record.parts.formulas), ...bookFormulas], stages })
    if (used) for (const name of Object.keys(constants)) if (!used.has(name)) warn('const.' + name, '沒有任何地方用到「' + name + '」')
  }

  return result()
}

/** 第一個 @ 部分是 @if／@each，而且不管走哪一支，接下去都是 . 或 [（前面的鍵名已經寫完）。 */
function dynamicStartsNewKey(target) {
  let nodes
  try { nodes = compileTemplate(target).nodes } catch (ignored) { return false }
  const at = (nodes || []).findIndex(node => node.type !== 'text')
  if (at < 0 || !['if', 'each'].includes(nodes[at].type)) return false
  const starts = list => {
    const [first, ...rest] = list
    if (!first) return true
    if (first.type === 'text') return first.value ? /^[.[]/.test(first.value) : starts(rest)
    if (first.type === 'if') return [...first.branches.map(branch => branch.body), first.otherwise || []].every(body => starts([...body, ...rest]))
    if (first.type === 'each') return starts([...first.body, ...rest]) && starts(rest)
    return false
  }
  return starts(nodes.slice(at))
}

/** 卡內世界書 → [{ title, content, enabled }]，給 loadDeclaration 的 env.entries。 */
export function cardEntries(card) {
  const list = card && card.character_book && card.character_book.entries
  return (Array.isArray(list) ? list : isObject(list) ? Object.values(list) : []).filter(isObject).map(entry => ({
    title: String(entry.comment || entry.name || '').trim(),
    content: typeof entry.content === 'string' ? entry.content : '',
    enabled: entry.enabled !== false && entry.disable !== true,
  }))
}

/**
 * 更新規則的文字裡寫到了哪些程序管的路徑。root 是初始變量（沒有就是 null），用來分辨外層的鍵是變量還是「變量更新規則:」這種標題。
 * - 寫成一串：阿青.信任、/阿青/信任、阿青['信任']，前面可以加 stat_data.、mvu.；要從最上層寫起，敵人.阿青.信任 不算 阿青.信任。
 *   只有一層的路徑（體力）要寫成 /體力、stat_data.體力、體力.目前、('體力' 其中一種，或下面的鍵；單獨提到不算。
 * - 寫成縮排的鍵：「阿青:」底下縮排的「信任: …」；鍵名前後的 - * 編號、粗體、引號和後面的括號說明會去掉。只看最裡層的鍵。
 *   沒有冒號的「- 阿青」「## 阿青」，在初始變量裡找得到這個名字時也當成上層。
 * - settle.shared 列的路徑不算。
 */
export function programPathsIn(text, ownership, root = null) {
  const hits = new Set()
  for (const segments of ownership.program) if (stringMention(text, segments, (ownership.except || []).filter(item => covers(segments, item)))) hits.add(segments)

  const check = path => {
    let from = path[0] === 'stat_data' || path[0] === 'mvu' ? 1 : 0
    const known = name => isObject(root) && has(root, name)
    // 有初始變量：略過外層不是變量的標題；沒有就每一層都試
    const starts = isObject(root) ? [path.findIndex((name, index) => index >= from && known(name))].filter(index => index >= 0) : path.map((_, index) => index).slice(from)
    for (const start of starts) {
      const mentioned = path.slice(start)
      if (ownerOf(ownership, mentioned) === 'program') for (const segments of ownership.program) if (covers(segments, mentioned)) hits.add(segments)
    }
  }
  // 初始變量裡有沒有這條路徑（外層可以有不是變量的標題）
  const isVariable = path => isObject(root) && path.some((_, from) => {
    let node = root
    return path.slice(from).every(name => {
      if (!isObject(node) || !has(node, name)) return false
      node = node[name]
      return true
    })
  })
  const stack = [] // 目前這一行和上層的鍵：{ indent, names }
  let open = false // 最後一個鍵還沒檢查（要先知道它底下有沒有更裡層的鍵）
  const leaf = () => { if (open) check(stack.flatMap(item => item.names)); open = false }
  for (const line of text.split(/\r?\n/)) {
    const colon = line.search(/[:：]/)
    let rest = colon < 0 ? line.trimEnd() : line.slice(0, colon)
    const heading = /^\s*(#{1,6})\s+/.exec(rest)
    if (heading) rest = rest.slice(heading[0].length)
    const width = rest.length
    rest = rest.trimStart()
    for (let marker; (marker = /^(?:[-+]|\*(?!\*)|\d+[.)、])\s*/.exec(rest));) rest = rest.slice(marker[0].length)
    // 標題比所有內文都外層，# 越少越外層
    const indent = heading ? heading[1].length - 10 : width - rest.length
    const names = rest.replace(/^[\s*_`'"「/]+/, '').replace(/(.)[（(].*$/, '$1').replace(/[\s*_`'"」]+$/, '').split(/[./[\]'"]+/).map(name => name.trim()).filter(Boolean)
    if (!names.length) continue
    const upper = stack.filter(item => item.indent < indent).flatMap(item => item.names)
    if (colon < 0 && !(names.length === 1 && isVariable([...upper, ...names]))) continue
    if (stack.length && stack[stack.length - 1].indent >= indent) leaf()
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop()
    stack.push({ indent, names })
    open = colon >= 0 || !!heading // 「- 阿青」後面沒有更裡層的鍵時只是提到名字，不算寫了規則
  }
  leaf()
  return ownership.program.filter(segments => hits.has(segments))
}

const WORD = '\\p{L}\\p{N}_'
const SEP = '[\'"\\]]*[./\\[][\'"]*'
function stringMention(text, segments, excepts) {
  const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const names = list => list.map(escape).join(SEP)
  const end = '(?![' + WORD + '])'
  const skip = excepts.map(item => '(?!' + SEP + names(item.slice(segments.length)) + end + ')').join('')
  const start = '(?<![' + WORD + './\\[\\]\'"])'
  const root = '(?:stat_data|mvu)' + SEP
  const forms = segments.length > 1
    ? [start + '\\[?[\'"]?/?(?:' + root + ')?' + names(segments) + end + skip]
    : [
        start + '\\[?[\'"]?/?' + root + names(segments) + end + skip,
        start + '[\'"]?/' + names(segments) + end + skip,
        start + '\\[?[\'"]?' + names(segments) + '(?=[\'"\\]]*[.\\[][\'"]*[' + WORD + '])' + skip,
        '\\(\\s*[\'"]' + names(segments) + '[\'"]',
      ]
  return new RegExp(forms.join('|'), 'u').test(text)
}

/** 用到的 const 名字；有地方看不出用了哪個（const[…]）就回傳 null，不查。 */
function usedConstants({ formulas, stages }) {
  const used = new Set()
  let unknown = false
  const read = formula => walkFormula(formula, node => {
    if (node.t === 'path' && node.base.t === 'name' && node.base.name === 'const') {
      const seg = node.segs[0]
      if (seg.k === 'key') used.add(seg.name)
      else if (seg.k === 'index' && seg.expr.t === 'lit') used.add(String(seg.expr.v))
      else unknown = true
    }
  })
  // 整個 const 拿去用（例如 find(const, …)）：名字節點比路徑節點多
  const whole = formula => {
    let names = 0, paths = 0
    walkFormula(formula, node => {
      if (node.t === 'name' && node.name === 'const') names += 1
      if (node.t === 'path' && node.base.t === 'name' && node.base.name === 'const') paths += 1
    })
    return names > paths
  }
  const scan = formula => { read(formula); if (whole(formula)) unknown = true }
  formulas.forEach(scan)
  const walk = steps => {
    for (const step of Array.isArray(steps) ? steps : []) {
      if (!isObject(step)) continue
      if ((has(step, 'table') || has(step, 'pick')) && typeof step.from === 'string') used.add(step.from)
      if (has(step, 'check') && typeof step.bands === 'string') used.add(step.bands)
      for (const key of ['then', 'else', 'do', 'default']) walk(step[key])
      if (isObject(step.cases)) Object.values(step.cases).forEach(walk)
    }
  }
  for (const stage of stages) if (isObject(stage)) walk(stage.steps)
  return unknown ? null : used
}

/** [裁定] 世界書條目裡的公式（也能寫 @{const.…}、叫共用公式）；有條目看不到或寫錯就回傳 null。 */
function judgeEntryFormulas({ materials, entries, partial }) {
  const out = []
  const books = Object.values(isObject(materials) ? materials : {}).filter(item => isObject(item) && item.from === 'worldbook')
  if (books.length && !entries) return null
  // 遊戲中只看得到卡內世界書：照關鍵詞或動態標題找的材料，可能用到外掛世界書的條目
  if (partial && books.some(item => !Array.isArray(item.titles) || item.titles.some(title => typeof title !== 'string' || title.includes('@')))) return null
  if (entries) {
    const titles = new Set(entries.map(entry => entry.title))
    if (books.some(item => Array.isArray(item.titles) && item.titles.some(title => typeof title === 'string' && !title.includes('@') && !titles.has(title)))) return null
    for (const entry of entries) {
      if (!entry.title.startsWith('[裁定]')) continue
      try { out.push(...templateParts(compileTemplate(entry.content)).formulas) } catch (ignored) { return null }
    }
  }
  return out
}

/** 路徑節點根名之後寫死的片段：.鍵、['鍵']、[0]；遇到要計算的部分就停。 */
function fixedSegments(node) {
  const out = []
  for (const seg of (node && node.t === 'path' && node.segs) || []) {
    if (seg.k === 'key') out.push(seg.name)
    else if (seg.k === 'index' && seg.expr.t === 'lit' && (typeof seg.expr.v === 'string' || Number.isInteger(seg.expr.v))) out.push(seg.expr.v)
    else break
  }
  return out
}

/**
 * 初始變量裡有沒有這條路徑：ok、missing、open。
 * open＝經過可新增項目的容器（$meta.extensible、$__META_EXTENSIBLE__$）、清單的位置，或原本是空值：之後才會有，不算找不到。
 */
function probePath(root, segments) {
  let node = root
  for (const segment of segments) {
    if (node === null || node === undefined) return 'open'
    if (Array.isArray(node)) return node.includes('$__META_EXTENSIBLE__$') || /^\d+$/.test(String(segment)) ? 'open' : 'missing'
    if (typeof node !== 'object') return 'missing'
    if (isObject(node.$meta) && node.$meta.extensible === true) return 'open'
    if (!Object.prototype.hasOwnProperty.call(node, segment)) return 'missing'
    node = node[segment]
  }
  return 'ok'
}

function snapshotSize(env) {
  if (env.initvar && env.initvar.kind === 'json') {
    const size = JSON.stringify(env.initvar.value).length
    return '（約 ' + size.toLocaleString('en-US') + ' 字）'
  }
  return ''
}

function checkTitles(path, titles, env, warn) {
  titles.forEach((title, index) => {
    if (typeof title !== 'string' || title.includes('@')) return
    if (!title.startsWith('[裁定]')) warn(join(path, index), '「' + title + '」沒有 [裁定] 開頭，不會被當成候選條目')
    if (Array.isArray(env.worldbook) && !env.worldbook.some(entry => entry.title === title)) warn(join(path, index), '世界書裡找不到「' + title + '」')
  })
}

/**
 * 不加 @ 的方括號裡要計算的公式（規格 §3.5「不加 @ 就照字面」）：mvu.隊[阿青]、mvu.a[const.k]。
 * 固定寫法 [0]、['名字']、[*] 不算；沒有 @ 的路徑直接看解析好的樹。
 */
function plainIndexes(tree) {
  return tree.t === 'path' ? tree.segs.filter(seg => seg.k === 'index' && seg.expr.t !== 'lit').map(seg => seg.expr) : []
}

/** 有 @ 的路徑：自己掃方括號。引號裡的 [ ] 是鍵名；引號外夾了 @ 的括號（[@{n}]、[第@{n}章]）不算。
 * 括號開到一半遇到 @if、@each 的分界就不再往下看：各分支接起來不是真的文字，寧可少提醒也不誤報。 */
function plainBrackets(nodes) {
  const HOLE = '\u0000'
  const EDGE = '\u0001'
  const flat = list => (list || []).map(node => {
    if (node.type === 'text') return node.value
    if (node.type === 'nl') return '\n'
    if (node.type === 'if') return EDGE + [...node.branches.map(branch => flat(branch.body)), flat(node.otherwise)].join(EDGE) + EDGE
    if (node.type === 'each') return EDGE + flat(node.body) + EDGE
    return HOLE
  }).join('')
  const text = flat(nodes)
  const out = []
  let depth = 0
  let start = 0
  let quoted = false
  let mixed = false
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (char === EDGE) {
      if (depth) return out
    } else if (quoted) {
      if (char === '\\') index++
      else if (char === "'") quoted = false
    } else if (char === '[') {
      if (!depth++) { start = index + 1; mixed = false }
    } else if (!depth) continue
    else if (char === "'") quoted = true
    else if (char === HOLE) mixed = true
    else if (char === ']' && !--depth && !mixed) {
      const inner = text.slice(start, index)
      if (inner.trim() === '*') continue
      try {
        const tree = parseFormula(inner)
        if (tree.t !== 'lit') out.push(tree)
      } catch (ignored) {}
    }
  }
  return out
}

function checkMvuPaths(path, paths, { error, warn, field, mark, markPlain, name, formulas }) {
  if (typeof paths === 'string') {
    mark(field(path, paths, 'list', { material: name }))
    return
  }
  if (!Array.isArray(paths) || !paths.length) { error(path, 'paths 要寫路徑清單'); return }
  paths.forEach((text, index) => {
    const at = join(path, index)
    if (typeof text !== 'string') { error(at, '路徑要是文字'); return }
    const plain = trees => {
      if (!trees.length) return
      // 這張卡自己的共用公式才報錯；其他沒有的函數名，舊版收下過（有 @ 的路徑），只警告
      const calls = trees.flatMap(sharedCalls)
      if (calls.some(node => formulas.has(node.fn)) || (calls.length && !text.includes('@'))) { error(at, '不加 @ 的方括號照字面，不能叫共用公式；要計算請寫 [@{…}]'); return }
      for (const node of calls) warn(at, '沒有 ' + node.fn + '() 這個函數，讀到這條路徑的那一輪會改成自然續寫')
      warn(at, '方括號裡沒有加 @：固定的鍵請寫 [\'名字\'] 或 .名字，要計算請寫 [@{…}]')
      markPlain(at, trees)
    }
    if (text.includes('@')) {
      const record = field(at, text, 'text', { material: name })
      mark(record)
      if (record) plain(plainBrackets(record.compiled.nodes))
      return
    }
    try {
      const tree = parseFormula(text)
      const parts = staticPath(tree)
      if (!parts || (tree.t !== 'name' && tree.t !== 'path')) error(at, '要寫路徑，例如 mvu.阿青.好感')
      else if (parts[0] !== 'mvu') error(at, 'mvu 材料的路徑一律從 mvu 開始')
      else plain(plainIndexes(tree))
    } catch (caught) {
      error(at, caught.message)
    }
  })
}

function checkConstTables(constants, warn) {
  for (const [name, table] of Object.entries(constants)) {
    if (!isObject(table)) continue
    const ranges = []
    for (const key of Object.keys(table)) {
      const range = parseRangeKey(key)
      if (range) ranges.push({ key, ...range })
    }
    for (let i = 0; i < ranges.length; i++) {
      for (let j = i + 1; j < ranges.length; j++) {
        if (ranges[i].low <= ranges[j].high && ranges[j].low <= ranges[i].high) {
          warn('const.' + name, '範圍鍵「' + ranges[i].key + '」和「' + ranges[j].key + '」重疊，查表時取前面那個')
        }
      }
    }
  }
}

/** 步驟（含分支、迴圈裡的）存下的結果名字 → { type }。 */
export function collectResultNames(steps, names, types = RESULT_STEPS) {
  if (!Array.isArray(steps)) return
  for (const step of steps) {
    if (!isObject(step)) continue
    for (const type of types) if (has(step, type) && typeof step[type] === 'string') names.set(step[type], { type })
    for (const key of ['then', 'else', 'do', 'default']) if (Array.isArray(step[key])) collectResultNames(step[key], names, types)
    if (isObject(step.cases)) for (const branch of Object.values(step.cases)) collectResultNames(branch, names, types)
  }
}

function findCycles(materialInfo) {
  const cycles = []
  const state = new Map()
  const visit = (name, chain) => {
    if (state.get(name) === 'done') return
    if (state.get(name) === 'visiting') {
      cycles.push([...chain.slice(chain.indexOf(name)), name])
      return
    }
    state.set(name, 'visiting')
    const info = materialInfo.get(name)
    for (const target of info ? info.embeds : []) if (materialInfo.has(target)) visit(target, [...chain, name])
    state.set(name, 'done')
  }
  for (const name of materialInfo.keys()) visit(name, [])
  return cycles
}

/** 啟用中的 [裁定] 條目（規格 §2.3 第 2 條）。 */
export function activeJudgeEntries(worldbook) {
  return (Array.isArray(worldbook) ? worldbook : []).filter(entry => entry && typeof entry.title === 'string' && entry.title.startsWith('[裁定]') && entry.enabled)
}

const FENCE = /^\s*```[^\n]*\r?\n([\s\S]*?)\r?\n```\s*$/

/** 一個來源的文字 → 物件；讀不懂、不是物件、含 EJS 都回傳 null。比照宿主先去掉程式碼框和多包的一層 <initvar>。 */
function parseInitvar(source) {
  let text = String(source).trim().replace(FENCE, '$1').trim()
  const tagged = /^\s*<initvar\b[^>]*>([\s\S]*?)<\/initvar>\s*$/i.exec(text)
  if (tagged) text = tagged[1].trim()
  text = text.replace(FENCE, '$1').trim()
  if (!text) return {}
  if (text.includes('<%')) return null
  let value
  try { value = JSON.parse(text) } catch (ignored) {
    try { value = parseYaml(text) } catch (error) { return null }
  }
  return isObject(value) ? value : null
}

/**
 * 卡片的初始變量（規格 §7「試算」），讀法和宿主 mvu-limits.js 的 initialValues 一致：
 * 第一個開場白有 <initvar> 就只用它；沒有才讀標題以 [initvar] 開頭的每一條世界書，最上層的鍵後面的蓋前面的。內容是 JSON 或 YAML。
 * 回傳 { kind: 'json', value }（已解析好的物件，不管原本是哪一種寫法）；
 * 有來源讀不懂時回傳 { kind: 'unparsed', value }，value 是讀得懂的那幾條（宿主也會照用），可能是空物件；完全沒有來源回傳 null。
 */
export function readInitvar(card) {
  const block = /<initvar>([\s\S]*?)<\/initvar>/i.exec(card && typeof card.first_mes === 'string' ? card.first_mes : '')
  const sources = block ? [block[1]] : []
  const entries = card && card.character_book && Array.isArray(card.character_book.entries) ? card.character_book.entries : []
  if (!block) {
    for (const entry of entries) {
      if (entry && /^\s*\[initvar\]/i.test(String(entry.comment || entry.name || '')) && typeof entry.content === 'string') sources.push(entry.content)
    }
  }
  if (!sources.length) return null
  let value = {}
  let unread = 0
  for (const source of sources) {
    const parsed = parseInitvar(source)
    if (parsed) value = { ...value, ...parsed }
    else unread++
  }
  return { kind: unread ? 'unparsed' : 'json', value }
}

export function declarationError(result) {
  const first = result.errors[0]
  return new PjError('PJ_RULE_LOAD_FAILED', '裁定聲明有錯：' + (first ? (first.path ? first.path + '：' : '') + first.message : ''), { detail: { errors: result.errors.slice(0, 20) } })
}
