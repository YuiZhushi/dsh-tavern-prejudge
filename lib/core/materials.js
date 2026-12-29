// 具名材料的渲染（聲明規格.md §2）。每份材料在「使用它的那個階段」的作用域裡算（§2.5）。
//
// sources（app 每輪準備好）：
//   input         玩家本輪輸入（預處理後）
//   history       宿主的歷史，已拿掉本輪輸入
//   worldbook     getPlayMaterial 的 worldbookEntries：[{ title, keys, enabled, content }]
//   card          人物卡（data 層）；persona 是玩家人設文字
//   recalled      宿主本輪召回的世界書（已合併成一段）
//   sections      getRequestContext 的段落（plugin 材料用）
//   stages        已跑完的階段：{ 階段id: { type, results, meta, events } }
//   sectionAllowed(target, pluginId) → boolean
//   working       MVU 工作副本的根（mvu 材料、完整狀態用）

import { PjError } from './errors.js'
import { parseFormula, evaluateRefs, formatPath } from './formula.js'
import { compileTemplate, renderTemplate, renderValue, renderPath, toText, checkType } from './template.js'
import { renderVariableSnapshot, hiddenPatterns, HIDDEN_NOTE } from './reference.js'

const CARD_LABELS = { description: '角色描述', personality: '性格', scenario: '情境', persona: '玩家人設' }
const DEFAULT_CARD_FIELDS = ['description', 'personality', 'scenario']
const PLUGIN_SECTION_PREFIX = /^tavern-plugin:[^:]+:/
const JUDGE_ENTRY = '[裁定]'

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key)
}

// 舞台的對白標記：@bubble:handle|名字|表情|[台詞]（設計 §11.3）
const BUBBLE = /@bubble:[^|\n]*\|([^|\n]*)\|[^|\n]*\|\[([^\]\n]*)\]/g

/** 歷史正文去掉 HTML 標籤和程式碼塊，舞台氣泡轉成 名字：「台詞」（規格 §2.2 story）。 */
/** 拿掉 MVU 的 <initvar>…</initvar> 區塊（連同裡面的初始變量）。開場白原文帶著它，宿主給插件的歷史不會拿掉（設計.md §3.1）。 */
export function stripInitvar(text) {
  return String(text || '').replace(/<initvar>[\s\S]*?<\/initvar>/gi, '').replace(/\n{3,}/g, '\n\n').trim()
}

/** 歷史每則都拿掉 <initvar> 區塊；拿完變空的照留（空白項目在組請求和算劇情時本來就會跳過）。 */
export function stripHistoryInitvar(history) {
  return (Array.isArray(history) ? history : []).map(item => item && typeof item.text === 'string' && /<initvar>/i.test(item.text) ? { ...item, text: stripInitvar(item.text) } : item)
}

export function cleanStoryText(text) {
  return stripInitvar(text)
    .replace(BUBBLE, (match, name, line) => (name.trim() ? name.trim() + '：' : '') + '「' + line + '」')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>\n]{1,200}>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** 最近幾輪劇情：每輪一段「（第 N 輪）玩家：…⏎正文」，超過 max 從最舊的輪開始拿掉。 */
export function renderStory(history, { turns = 2, max = null } = {}) {
  const items = (Array.isArray(history) ? history : []).filter(item => item && typeof item.text === 'string' && item.text.trim())
  const rounds = []
  let pendingUser = null
  for (const item of items) {
    if (item.role === 'user') pendingUser = item
    else if (item.role === 'assistant') {
      rounds.push({ turn: item.turn, user: pendingUser ? cleanStoryText(pendingUser.text) : '', text: cleanStoryText(item.text) })
      pendingUser = null
    }
  }
  let picked = rounds.slice(-Math.max(1, turns))
  const format = round => (Number.isInteger(round.turn) ? '（第 ' + round.turn + ' 輪）\n' : '') + (round.user ? '玩家：' + round.user + '\n' : '') + round.text
  let text = picked.map(format).join('\n\n')
  while (typeof max === 'number' && text.length > max && picked.length > 1) {
    picked = picked.slice(1)
    text = picked.map(format).join('\n\n')
  }
  if (typeof max === 'number' && text.length > max) text = '…' + text.slice(text.length - max + 1)
  return text
}

function formatValue(value) {
  if (value === null || value === undefined) return '（空）'
  if (typeof value === 'string') return value
  if (Array.isArray(value) && value.every(item => item === null || typeof item !== 'object')) return value.filter(item => item !== '$__META_EXTENSIBLE__$').map(formatValue).join('、') || '（無）'
  if (typeof value === 'object') return JSON.stringify(stripMeta(value))
  return String(value)
}
function stripMeta(value) {
  if (Array.isArray(value)) return value.filter(item => item !== '$__META_EXTENSIBLE__$').map(stripMeta)
  if (value && typeof value === 'object') {
    const out = {}
    for (const [key, item] of Object.entries(value)) if (!key.startsWith('$')) out[key] = stripMeta(item)
    return out
  }
  return value
}

function truncate(text, max) {
  if (typeof max !== 'number' || text.length <= max) return { text, cut: false }
  return { text: text.slice(0, Math.max(0, max - 8)) + '…（已截斷）', cut: true }
}

/**
 * 建立材料渲染器。
 * options：{ declaration, compiled, sources, target: 'judge'|'polish'|'writer', mvuVisibility, notes: [] }
 * 回傳 render(name, scope) → { name, label, from, text, priority, dynamic }
 */
export function createMaterialRenderer({ declaration, compiled, sources, target = 'judge', mvuVisibility = null, notes = [] }) {
  const materials = declaration && declaration.materials && typeof declaration.materials === 'object' ? declaration.materials : {}
  const hidden = target === 'writer' ? hiddenPatterns(mvuVisibility) : []
  const entryTemplates = new Map()
  const note = message => { if (!notes.includes(message)) notes.push(message) }

  function param(name, key, scope, expect) {
    const material = materials[name]
    if (!has(material, key)) return undefined
    const path = 'materials.' + name + '.' + key
    const value = compiled && compiled.get(path) ? renderValue(compiled.get(path), scope, { material: other => text(other, scope) }) : material[key]
    return expect ? checkType(value, expect, path) : value
  }

  function text(name, scope, stack = []) {
    return render(name, scope, stack).text
  }

  function render(name, scope, stack = []) {
    if (name === 'input' && !has(materials, 'input')) return { name, label: '玩家輸入', from: 'input', text: sources.input || '', priority: 0, dynamic: true }
    const material = materials[name]
    if (!material) throw new PjError('PJ_RULE_PATH_MISSING', '沒有「' + name + '」這份材料')
    if (stack.includes(name)) throw new PjError('PJ_RULE_TEMPLATE', '材料循環嵌入：' + [...stack, name].join(' → '))
    const label = typeof material.label === 'string' && material.label ? material.label : name
    let body = ''
    let dynamic = true
    switch (material.from) {
      case 'input':
        body = sources.input || ''
        break
      case 'story':
        body = renderStory(sources.history, { turns: param(name, 'turns', scope, 'number') ?? 2, max: param(name, 'max', scope, 'number') ?? null })
        dynamic = false
        break
      case 'worldbook':
        body = renderWorldbook(name, scope)
        break
      case 'mvu':
        body = renderMvu(name, scope)
        break
      case 'card':
        body = renderCard(material)
        dynamic = false
        break
      case 'note': {
        const field = compiled && compiled.get('materials.' + name + '.text')
        const compiledText = field || compileTemplate(material.text)
        dynamic = compiledText.kind !== 'literal'
        body = toText(renderTemplate(compiledText, scope, { material: other => text(other, scope, [...stack, name]) }))
        break
      }
      case 'stage':
        body = renderStage(material)
        break
      case 'plugin':
        body = renderPlugin(name, material)
        break
      case 'growth':
        note('材料「' + name + '」：成長記錄材料（growth）還沒接上，這一輪是空的')
        body = ''
        break
      case 'recalled':
        body = sources.recalled || ''
        break
      default:
        throw new PjError('PJ_RULE_PATH_MISSING', '材料「' + name + '」的來源不認得：' + material.from)
    }
    const max = material.from === 'story' ? null : param(name, 'max', scope, 'number')
    const cut = truncate(String(body || ''), typeof max === 'number' ? max : null)
    if (cut.cut) note('材料「' + name + '」超過 ' + max + ' 字，已截斷')
    if (!cut.text.trim()) note('材料「' + name + '」這一輪是空的')
    return { name, label, from: material.from, text: cut.text, priority: typeof material.priority === 'number' ? material.priority : 0, dynamic }
  }

  function renderWorldbook(name, scope) {
    const entries = (Array.isArray(sources.worldbook) ? sources.worldbook : []).filter(entry => entry && typeof entry.title === 'string' && entry.title.startsWith(JUDGE_ENTRY))
    const titles = param(name, 'titles', scope, 'textList') || []
    const match = param(name, 'match', scope, 'textList') || []
    const picked = entries.filter(entry => titles.includes(entry.title) ||
      (Array.isArray(entry.keys) && entry.keys.some(key => typeof key === 'string' && key && match.some(word => word === key || word.includes(key)))))
    for (const title of titles) if (!entries.some(entry => entry.title === title)) note('材料「' + name + '」：世界書裡找不到「' + title + '」')
    if (!picked.length) return ''
    const max = param(name, 'max', scope, 'number')
    const blocks = []
    let total = 0
    for (const entry of picked) {
      if (!entryTemplates.has(entry.title)) entryTemplates.set(entry.title, compileTemplate(String(entry.content || '')))
      let content
      try {
        content = toText(renderTemplate(entryTemplates.get(entry.title), scope, { material: other => text(other, scope) }))
      } catch (error) {
        throw new PjError(error.code || 'PJ_RULE_TEMPLATE', '世界書「' + entry.title + '」：' + error.message)
      }
      const block = '〔' + entry.title.slice(JUDGE_ENTRY.length) + '〕\n' + content.trim()
      // 條目整條保留或整條拿掉，不切一半（§2.7）
      if (typeof max === 'number' && total + block.length > max && blocks.length) { note('材料「' + name + '」超過 ' + max + ' 字，後面的條目拿掉了'); break }
      blocks.push(block)
      total += block.length + 2
    }
    return blocks.join('\n\n')
  }

  function renderMvu(name, scope) {
    const material = materials[name]
    const raw = material.paths
    let paths
    if (typeof raw === 'string') paths = param(name, 'paths', scope, 'list')
    else paths = raw.map((item, index) => {
      const field = compiled && compiled.get('materials.' + name + '.paths[' + index + ']')
      if (!field) return item
      try { return renderPath(field, scope) } catch (error) {
        // 代入的鍵名是空的（例如前面的判斷沒選到）、那一項已經被刪掉：這一條沒有對象，略過
        if (!error.detail || !error.detail.noTarget) throw error
        note('材料「' + name + '」：' + error.message + '，略過這一條')
        return null
      }
    })
    const lines = []
    for (const pathText of paths) {
      if (pathText === null) continue
      if (!String(pathText).trim()) { note('材料「' + name + '」：有一條路徑算出來是空的，略過這一條'); continue }
      if (pathText === 'mvu') {
        const snapshot = renderVariableSnapshot(sources.working, { mvuVisibility: target === 'writer' ? mvuVisibility : null })
        if (snapshot.text) lines.push(snapshot.text)
        continue
      }
      let result
      try {
        const tree = parseFormula(pathText)
        // ['名字'] 用在清單上是找不到，不是寫錯：和 .名字 一樣處理
        if (tree.t === 'path') tree.segs = tree.segs.map(seg => (seg.k === 'index' && seg.expr.t === 'lit' && typeof seg.expr.v === 'string' ? { k: 'key', name: seg.expr.v } : seg))
        result = evaluateRefs(tree, scope)
      } catch (error) {
        throw new PjError(error.code || 'PJ_RULE_PATH_MISSING', '材料「' + name + '」的路徑「' + pathText + '」：' + error.message)
      }
      const refs = result.refs.filter(ref => ref.path)
      if (!refs.length || refs.every(ref => ref.value === null)) { note('材料「' + name + '」：變量裡找不到「' + pathText + '」'); continue }
      for (const ref of refs) {
        // $* 走到的是鍵名：顯示那一項的內容
        const isKey = typeof ref.value === 'string' && ref.holder && typeof ref.holder === 'object' && !Array.isArray(ref.holder) && ref.key === ref.value && has(ref.holder, ref.value) && ref.holder[ref.value] !== ref.value
        const value = isKey ? ref.holder[ref.value] : ref.value
        const segments = ref.path.slice(1)
        const isHidden = hidden.some(pattern => pattern.length === segments.length && pattern.every((segment, index) => segment === '*' || segment === String(segments[index])))
        lines.push((formatPath(ref.path) || '').replace(/^mvu\./, '') + '：' + formatValue(value) + (isHidden ? '（' + HIDDEN_NOTE + '）' : ''))
      }
    }
    return lines.join('\n')
  }

  function renderCard(material) {
    const fields = Array.isArray(material.fields) ? material.fields : DEFAULT_CARD_FIELDS
    const card = sources.card || {}
    const blocks = []
    for (const field of fields) {
      const value = field === 'persona' ? sources.persona : card[field]
      if (typeof value === 'string' && value.trim()) blocks.push(CARD_LABELS[field] + '：\n' + value.trim())
    }
    return blocks.join('\n\n')
  }

  function renderStage(material) {
    const stage = sources.stages && sources.stages[material.stage]
    // 模板預覽（還沒試跑）：sources.stagePlaceholder 給佔位文字；正式流程沒有這一項，照樣是空的
    if ((!stage || stage.results === null || stage.results === undefined) && typeof sources.stagePlaceholder === 'function') return sources.stagePlaceholder(material.stage)
    if (!stage || stage.results === null || stage.results === undefined) return ''
    const lines = []
    const names = Array.isArray(material.pick) ? material.pick : Object.keys(stage.results)
    for (const name of names) {
      if (!has(stage.results, name)) continue
      const meta = stage.meta && stage.meta[name]
      const reason = meta && typeof meta.reason === 'string' && meta.reason ? '（理由：' + meta.reason + '）' : ''
      lines.push(name + '：' + formatValue(stage.results[name]) + reason)
    }
    if (material.events && Array.isArray(stage.events) && stage.events.length) {
      lines.push('事件：')
      for (const event of stage.events) lines.push('- ' + event.text)
    }
    return lines.join('\n')
  }

  function renderPlugin(name, material) {
    if (sources.sectionAllowed && !sources.sectionAllowed(target === 'writer' ? 'writer' : target, material.plugin)) {
      note('材料「' + name + '」：放行設定擋下了插件 ' + material.plugin + (target === 'polish' ? '（潤飾）' : '（判定）') + '，這份材料是空的')
      return ''
    }
    const sections = (Array.isArray(sources.sections) ? sources.sections : []).filter(section => section && section.plugin === material.plugin && typeof section.text === 'string')
    const wanted = typeof material.name === 'string' ? material.name.replace(PLUGIN_SECTION_PREFIX, '') : null
    const picked = sections.filter(section => !wanted || String(section.name || '').replace(PLUGIN_SECTION_PREFIX, '') === wanted)
    return picked.map(section => section.text.trim()).filter(Boolean).join('\n\n')
  }

  return { render, text }
}
