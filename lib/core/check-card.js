// 整張卡的檢查（給離線改卡用，check-card.mjs 呼叫；docs/卡片作者指南.md §7）。
// 只看卡片 JSON 本身：聲明的載入檢查（帶這張卡的初始變量、世界書、dsh.rules、隱藏屬性），再加上卡片其他部分和本插件有關的問題。
// 訊息只寫欄位、標題和路徑，不引用正文或世界書內容。
//
// 錯誤：規則不會執行、內容會洩漏給寫作模型、或變量讀不到。提醒：可能是刻意的，請人看過。

import { loadDeclaration, readInitvar } from './declaration.js'
import { compileTemplate, templateParts } from './template.js'
import { sharedCalls, callProblem } from './formulas.js'
import { hiddenPatterns } from './reference.js'

export const DECLARATION_KEY = 'dsh.prejudge'
const JUDGE = '[裁定]'
const HOST_TOOLS = ['query_lorebook', 'tavern_check', 'tavern_roll', 'tavern_read_variables', 'tavern_recall_history', 'tavern_use_skill']
const TEXT_FIELDS = ['description', 'personality', 'scenario', 'mes_example', 'system_prompt', 'post_history_instructions']

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const listOf = value => (Array.isArray(value) ? value : [])

/** 認出外殼：DSH 工作區檔（raw.data）、標準卡（data）、沒有 data 的舊卡。認不出回傳 null。 */
export function unwrapCard(json) {
  if (!isObject(json)) return null
  if (isObject(json.raw)) {
    const inner = unwrapCard(json.raw)
    return inner ? { ...inner, shell: 'workspace', id: isObject(json.meta) && typeof json.meta.id === 'string' ? json.meta.id : null } : null
  }
  if (isObject(json.data)) return { data: json.data, shell: 'card', id: null }
  if (typeof json.name === 'string') return { data: json, shell: 'v1', id: null }
  return null
}

/** 卡內世界書和另外給的世界書檔，攤成同一種格式。條目可以是陣列，或 ST 匯出的 { 編號: 條目 }。 */
export function entriesOf(data, books = []) {
  const out = []
  for (const book of [isObject(data) ? data.character_book : null, ...books]) {
    const list = isObject(book) ? (Array.isArray(book.entries) ? book.entries : isObject(book.entries) ? Object.values(book.entries) : []) : []
    for (const entry of list) {
      if (!isObject(entry)) continue
      out.push({
        title: String(entry.comment || entry.name || '').trim(),
        content: typeof entry.content === 'string' ? entry.content : '',
        keys: listOf(entry.keys ?? entry.key).filter(key => typeof key === 'string' && key.trim()),
        enabled: entry.enabled !== false && entry.disable !== true,
        constant: entry.constant === true,
      })
    }
  }
  return out
}

function greetingsOf(data) {
  return [
    { path: 'first_mes', text: typeof data.first_mes === 'string' ? data.first_mes : '' },
    ...listOf(data.alternate_greetings).map((text, index) => ({ path: 'alternate_greetings[' + index + ']', text: typeof text === 'string' ? text : '' })),
  ]
}

const kindOf = value => (value === null || value === undefined ? 'null' : Array.isArray(value) ? 'array' : typeof value)

/** 兩份初始變量的結構差異：少了、多了、型別不同的路徑。可新增項目的容器和清單只比型別，不比裡面。 */
export function compareShape(base, other, path = '') {
  const out = []
  const open = isObject(base) && isObject(base.$meta) && base.$meta.extensible === true
  if (!isObject(base) || !isObject(other) || open) return out
  for (const key of new Set([...Object.keys(base), ...Object.keys(other)])) {
    if (key === '$meta') continue
    const at = path ? path + '.' + key : key
    if (!Object.hasOwn(other, key)) out.push({ path: at, kind: 'missing' })
    else if (!Object.hasOwn(base, key)) out.push({ path: at, kind: 'extra' })
    else {
      const [left, right] = [kindOf(base[key]), kindOf(other[key])]
      if (left !== right && left !== 'null' && right !== 'null') out.push({ path: at, kind: 'type' })
      else out.push(...compareShape(base[key], other[key], at))
    }
  }
  return out
}

function emptyLists(value, path = '') {
  if (Array.isArray(value)) return value.length ? [] : [path]
  if (!isObject(value)) return []
  return Object.entries(value).flatMap(([key, item]) => (key === '$meta' ? [] : emptyLists(item, path ? path + '.' + key : key)))
}

/** 隱藏屬性裡沒有萬用字元的路徑（載入檢查要寫死的路徑）。 */
function fixedHidden(visibility) {
  return hiddenPatterns(visibility).filter(parts => !parts.includes('*')).map(parts => parts.join('.'))
}

/**
 * json：卡片檔解析後的物件；books：另外綁的世界書檔（解析後）。
 * 回傳 { ok, errors, warnings, summary }，每條 { path, message }。
 */
export function checkCard(json, { books = [] } = {}) {
  const errors = []
  const warnings = []
  const error = (path, message) => errors.push({ path, message })
  const warn = (path, message) => warnings.push({ path, message })
  const card = unwrapCard(json)
  if (!card) return { ok: false, errors: [{ path: '', message: '認不出這是人物卡（要有 raw.data、data 或 name）' }], warnings, summary: null }
  const { data } = card
  if (typeof data.name !== 'string' || !data.name.trim()) error('name', '沒有名字')
  if (card.shell === 'v1') warn('', '這是沒有 data 的舊格式，先在 DSH 匯入再改')

  const extensions = isObject(data.extensions) ? data.extensions : {}
  const entries = entriesOf(data, books)
  const greetings = greetingsOf(data)
  if (!greetings[0].text.trim()) error('first_mes', '沒有第一個開場白')

  // ---- 初始變量 ----
  const initvar = readInitvar({ ...data, character_book: { entries: entries.map(entry => ({ comment: entry.title, content: entry.content })) } })
  const hasMvu = initvar !== null
  if (hasMvu) {
    if (initvar.kind === 'unparsed') error('<initvar>', '初始變量讀不懂（要是 JSON 或支援的 YAML，不能含 EJS）')
    if (!(isObject(initvar.value.$meta) && initvar.value.$meta.strictSet === true)) warn('<initvar>', '根上沒有 "$meta": {"strictSet": true}')
    for (const path of emptyLists(initvar.value)) warn('<initvar>', '「' + path + '」是空清單；之後要加東西的話寫成 ["$__META_EXTENSIBLE__$"]')
    for (const greeting of greetings) {
      const own = /<initvar>/i.test(greeting.text) ? readInitvar({ first_mes: greeting.text }) : null
      if (!own) { warn(greeting.path, '沒有 <initvar>；每個開場白都要有完整的一份'); continue }
      if (greeting.path === 'first_mes') continue
      if (own.kind === 'unparsed') { error(greeting.path, '<initvar> 讀不懂'); continue }
      for (const item of compareShape(initvar.value, own.value)) {
        warn(greeting.path, '<initvar> 和第一個開場白' + (item.kind === 'missing' ? '比，少了' : item.kind === 'extra' ? '比，多了' : '的型別不同：') + '「' + item.path + '」')
      }
    }
    // 狀態面板：標記和兩條正則要成套（dsh-card-spec 03 §4）
    const marked = greetings.filter(greeting => /<mvu-status\s*\/>/.test(greeting.text))
    const scripts = listOf(extensions.regex_scripts).filter(item => isObject(item) && item.disabled !== true && String(item.findRegex).includes('mvu-status'))
    if (marked.length) {
      if (!scripts.some(item => item.promptOnly !== true)) warn('extensions.regex_scripts', '開場白有 <mvu-status/>，但沒有顯示面板的正則：玩家看不到狀態面板')
      if (!scripts.some(item => item.promptOnly === true)) warn('extensions.regex_scripts', '開場白有 <mvu-status/>，但沒有從模型歷史移除它的正則（promptOnly）')
      for (const greeting of greetings) if (!marked.includes(greeting)) warn(greeting.path, '沒有 <mvu-status/>，其他開場白有')
    }
    // MVU 找不到任何世界書時，不會讀開場白的 <initvar>，DSH 會一直等初始化，不能開始玩
    if (!entries.length) error('character_book', '有 <initvar> 但沒有世界書：變量不會初始化，遊戲會卡住。至少放一條世界書條目；世界書另外綁的話，用 --book 指定')
    const updates = entries.filter(entry => /^\s*\[mvu_update\]/i.test(entry.title))
    if (!updates.length) warn('character_book', '沒有 [mvu_update] 條目，書記不知道其他變量怎麼更新')
    for (const entry of updates) if (!entry.enabled || !entry.constant) warn('character_book', '「' + entry.title + '」要啟用並勾常駐')
  }

  // ---- 聲明 ----
  const declared = Object.hasOwn(extensions, DECLARATION_KEY)
  const declaration = declared ? extensions[DECLARATION_KEY] : null
  const hasDshRules = isObject(extensions['dsh.rules']) || (isObject(extensions['dsh.dice']) && isObject(extensions['dsh.dice'].rules))
  const judgeEntries = entries.filter(entry => entry.title.startsWith(JUDGE))
  let formulaTable = null
  if (!declared) warn('extensions', '沒有 ' + DECLARATION_KEY + '：這張卡會走直通，不裁定')
  else {
    const visibility = isObject(extensions.dsh_tavern) ? extensions.dsh_tavern.mvuVisibility : null
    const result = loadDeclaration(declaration, {
      hasMvu, initvar: initvar || undefined, hasDshRules, hiddenPaths: fixedHidden(visibility),
      // 啟用中的 [裁定] 條目下面自己報成錯誤，這裡一律當停用，免得重複
      worldbook: entries.map(entry => ({ title: entry.title, enabled: false })),
      entries: entries.map(({ title, content, enabled }) => ({ title, content, enabled })),
    })
    formulaTable = result.formulas
    const at = path => DECLARATION_KEY + (path ? (path.startsWith('[') ? '' : '.') + path : '')
    for (const item of result.errors) error(at(item.path), item.message)
    for (const item of result.warnings) warn(at(item.path), item.message)

    const materials = isObject(declaration) && isObject(declaration.materials) ? declaration.materials : {}
    const books = Object.values(materials).filter(item => isObject(item) && item.from === 'worldbook')
    const byMatch = books.some(item => Object.hasOwn(item, 'match')) || books.some(item => typeof item.titles === 'string' || listOf(item.titles).some(title => String(title).includes('@')))
    const named = new Set(books.flatMap(item => listOf(item.titles)))
    if (!byMatch) for (const entry of judgeEntries) if (!named.has(entry.title)) warn('character_book', '「' + entry.title + '」沒有任何材料用到')

    const normal = isObject(declaration) && isObject(declaration.frontstage) ? declaration.frontstage.normal : null
    const keyed = entries.filter(entry => entry.enabled && !entry.constant && !entry.title.startsWith('['))
    if (Array.isArray(normal) && keyed.length && !normal.some(name => isObject(materials[name]) && materials[name].from === 'recalled')) {
      warn(at('frontstage.normal'), '沒有放 recalled 材料：' + keyed.length + ' 條靠關鍵詞的世界書不會送到寫作模型')
    }
  }
  if (!declared && hasDshRules) warn('extensions', '有 dsh.rules：由本插件寫正文時不會執行')

  // ---- [裁定] 世界書 ----
  for (const entry of judgeEntries) {
    if (entry.enabled) error('character_book', '「' + entry.title + '」是啟用的：[裁定] 條目必須停用，不然內容會送給寫作模型')
    if (entry.content.includes('<%')) error('character_book', '「' + entry.title + '」含 EJS，[裁定] 條目不支援，改用 @ 模板')
    try {
      const problems = templateParts(compileTemplate(entry.content)).formulas.flatMap(sharedCalls).map(node => callProblem(node, formulaTable)).filter(Boolean)
      for (const problem of new Set(problems)) error('character_book', '「' + entry.title + '」：' + problem)
    } catch (caught) { error('character_book', '「' + entry.title + '」的 @ 模板有錯：' + caught.message) }
  }

  // ---- 寫作模型拿不到的東西 ----
  for (const entry of entries) {
    if (!entry.enabled || entry.title.startsWith('[')) continue
    if (!entry.title) warn('character_book', '有一條啟用的世界書沒有標題')
    if (!entry.constant && !entry.keys.length) warn('character_book', '「' + (entry.title || '（沒有標題）') + '」沒勾常駐也沒有關鍵詞，寫作模型看不到')
  }
  const shown = [
    ...TEXT_FIELDS.map(key => ({ path: key, text: typeof data[key] === 'string' ? data[key] : '' })),
    ...entries.filter(entry => entry.enabled && !/^\s*\[(mvu_update|initvar|裁定)\]/i.test(entry.title)).map(entry => ({ path: 'character_book', name: entry.title, text: entry.content })),
  ]
  for (const item of shown) {
    const where = item.name ? '「' + item.name + '」' : ''
    const tools = HOST_TOOLS.filter(tool => item.text.includes(tool))
    if (tools.length) warn(item.path, where + '叫模型用 ' + tools.join('、') + '：本插件的寫作模型不能用工具')
    if (/<UpdateVariable|<JSONPatch|_\.set\(/i.test(item.text)) warn(item.path, where + '要求正文輸出變量更新：變量由規則和書記更新，請刪掉')
    // 舊卡常見寫法，只能靠字面猜，所以是提醒
    else if (/[輸输]出[^。\n]{0,20}<[A-Za-z][\w-]*>/.test(item.text)) warn(item.path, where + '要求正文輸出標籤：如果是狀態塊，改用 MVU，並刪掉這段要求')
    if (/\d+\s*%\s*(的)?\s*(機率|几率|幾率|概率)|\{\{(random|roll|pick)\b/i.test(item.text)) warn(item.path, where + '有機率或擲骰的寫法：會影響結果的，改成程序判定的 roll')
  }

  return {
    ok: errors.length === 0, errors, warnings,
    summary: { name: data.name, shell: card.shell, id: card.id, greetings: greetings.length, entries: entries.length, judgeEntries: judgeEntries.length, mvu: hasMvu, declared },
  }
}

/** 和舊卡比：少了什麼、改了什麼。只列名稱，不列內容，給人核對有沒有誤刪。 */
export function compareCards(before, after, { beforeBooks = [], afterBooks = [] } = {}) {
  const [old, now] = [unwrapCard(before), unwrapCard(after)]
  if (!old || !now) return null
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
  const group = list => {
    const map = new Map()
    for (const entry of list) map.set(entry.title, [...(map.get(entry.title) || []), entry])
    return map
  }
  const [oldEntries, newEntries] = [group(entriesOf(old.data, beforeBooks)), group(entriesOf(now.data, afterBooks))]
  const regexes = data => listOf(isObject(data.extensions) ? data.extensions.regex_scripts : null).map(item => (isObject(item) ? String(item.scriptName || item.id || '') : ''))
  const extensionKeys = data => Object.keys(isObject(data.extensions) ? data.extensions : {})
  return {
    sameId: old.id !== null && old.id === now.id,
    fields: [...TEXT_FIELDS, 'name', 'first_mes', 'creator_notes'].filter(key => !same(old.data[key] || '', now.data[key] || '')),
    greetings: [greetingsOf(old.data).length, greetingsOf(now.data).length],
    entriesRemoved: [...oldEntries].filter(([title, list]) => list.length > (newEntries.get(title) || []).length).map(([title]) => title),
    entriesAdded: [...newEntries].filter(([title, list]) => list.length > (oldEntries.get(title) || []).length).map(([title]) => title),
    entriesChanged: [...oldEntries].filter(([title, list]) => newEntries.has(title) && list.length === newEntries.get(title).length && !same(list, newEntries.get(title))).map(([title]) => title),
    extensionsRemoved: extensionKeys(old.data).filter(key => !extensionKeys(now.data).includes(key)),
    regexRemoved: regexes(old.data).filter(name => !regexes(now.data).includes(name)),
  }
}

/** 給人和 Agent 看的文字報告。 */
export function describeCard(result, diff = null) {
  const lines = []
  const { summary } = result
  if (summary) lines.push('卡片：' + summary.name + '｜開場白 ' + summary.greetings + '｜世界書 ' + summary.entries + ' 條（[裁定] ' + summary.judgeEntries + '）｜MVU ' + (summary.mvu ? '有' : '沒有') + '｜裁定規則 ' + (summary.declared ? '有' : '沒有'))
  lines.push(result.ok ? '檢查通過：0 個錯誤，' + result.warnings.length + ' 條提醒。' : '檢查沒通過：' + result.errors.length + ' 個錯誤，' + result.warnings.length + ' 條提醒。')
  const list = (title, items) => { if (items.length) lines.push('', title, ...items.map(item => '- ' + (item.path ? item.path + '：' : '') + item.message)) }
  list('錯誤（一定要修）', result.errors)
  list('提醒（逐條看過，不改要說明原因）', result.warnings)
  if (diff) {
    const names = items => (items.length ? items.map(name => '「' + (name || '（沒有標題）') + '」').join('、') : '無')
    lines.push('', '和舊卡比（只列名稱）')
    if (diff.sameId) lines.push('- meta.id 和舊卡一樣：副本要換新的 id，不然會蓋掉舊卡')
    lines.push('- 改過的欄位：' + (diff.fields.join('、') || '無'), '- 開場白：' + diff.greetings[0] + ' → ' + diff.greetings[1],
      '- 少了的世界書：' + names(diff.entriesRemoved), '- 新增的世界書：' + names(diff.entriesAdded), '- 改過的世界書：' + names(diff.entriesChanged),
      '- 少了的擴展：' + names(diff.extensionsRemoved), '- 少了的正則：' + names(diff.regexRemoved))
  }
  return lines.join('\n')
}
