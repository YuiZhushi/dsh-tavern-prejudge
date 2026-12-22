// SillyTavern 基本宏（設計.md §6.1、§6.3）。只做寫作請求需要的那幾個，其他原樣保留。
// 穩定宏：同一局固定（{{char}}、{{user}}），快取不受影響。
// 會變的宏：每輪可能不同（{{random}}、{{time}}…）。front 裡的保留原樣不計算（保護快取），middle、back 用本輪種子計算。
// 變量宏（{{getvar}}、{{setvar}}…）：本插件不維護 ST 變量，讀取的換成空字串，寫入的拿掉。

import { createRng } from './hash.js'

const STABLE = new Set(['char', 'user', 'newline', 'trim', 'noop'])
const VOLATILE = new Set(['random', 'pick', 'roll', 'time', 'date', 'weekday', 'isotime', 'isodate', 'datetimeformat',
  'idle_duration', 'lastmessage', 'lastusermessage', 'lastcharmessage', 'lastmessageid', 'input', 'time_utc'])
const VARIABLE_READ = new Set(['getvar', 'getglobalvar'])
const VARIABLE_WRITE = new Set(['setvar', 'addvar', 'incvar', 'decvar', 'setglobalvar', 'addglobalvar', 'incglobalvar', 'decglobalvar'])

const MACRO = /\{\{([\s\S]*?)\}\}/g

function nameOf(body) {
  const trimmed = body.trim()
  if (trimmed.startsWith('//')) return '//'
  const match = /^([A-Za-z_][A-Za-z0-9_]*)/.exec(trimmed)
  return match ? match[1].toLowerCase() : ''
}

/** 這段文字有哪些宏：stable（只有同局固定的宏或沒有宏）或 volatile（含每輪會變的宏）。 */
export function classifyMacros(text) {
  const names = []
  for (const match of String(text || '').matchAll(MACRO)) names.push(nameOf(match[1]))
  const volatile = names.filter(name => VOLATILE.has(name) || VARIABLE_READ.has(name))
  return { volatile: volatile.length > 0, volatileNames: [...new Set(volatile)], count: names.length }
}

export function hasEjs(text) {
  return /<%[\s\S]*?%>/.test(String(text || ''))
}

function pad(value) { return String(value).padStart(2, '0') }

/**
 * 替換宏。env: { char, user, seed, now: Date, lastMessage, lastUserMessage, lastCharMessage, input, keepVolatile }
 * keepVolatile 為真時，會變的宏保留原樣（front 用）。
 */
export function renderMacros(text, env = {}) {
  let source = String(text || '')
  let rng = null
  const random = () => {
    if (!rng) rng = createRng(String(env.seed || 'macros'))
    return rng()
  }
  const now = env.now instanceof Date ? env.now : new Date()
  let out = source.replace(MACRO, (whole, body) => {
    const name = nameOf(body)
    if (name === '//') return ''
    if (STABLE.has(name)) {
      if (name === 'char') return String(env.char || '')
      if (name === 'user') return String(env.user || '')
      if (name === 'newline') return '\n'
      if (name === 'trim') return '\u0000TRIM\u0000'
      return ''
    }
    if (VARIABLE_WRITE.has(name)) return ''
    if (VARIABLE_READ.has(name)) return env.keepVolatile ? whole : ''
    if (!VOLATILE.has(name)) return whole
    if (env.keepVolatile) return whole
    const args = body.trim().slice(name.length).replace(/^\s*::?\s*/, '')
    if (name === 'random' || name === 'pick') {
      const options = args.includes('::') ? args.split('::') : args.split(',')
      const list = options.map(item => item.trim()).filter(item => item !== '')
      return list.length ? list[Math.floor(random() * list.length)] : ''
    }
    if (name === 'roll') {
      const match = /^(\d*)d(\d+)$/i.exec(args.trim()) || /^()(\d+)$/.exec(args.trim())
      if (!match) return whole
      const count = Math.min(100, Number(match[1] || 1)), sides = Math.max(1, Number(match[2]))
      let total = 0
      for (let index = 0; index < count; index += 1) total += 1 + Math.floor(random() * sides)
      return String(total)
    }
    if (name === 'time') return pad(now.getHours()) + ':' + pad(now.getMinutes())
    if (name === 'date') return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
    if (name === 'weekday') return ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][now.getDay()]
    if (name === 'isotime') return pad(now.getHours()) + ':' + pad(now.getMinutes())
    if (name === 'isodate') return now.toISOString().slice(0, 10)
    if (name === 'lastmessage') return String(env.lastMessage || '')
    if (name === 'lastusermessage') return String(env.lastUserMessage || '')
    if (name === 'lastcharmessage') return String(env.lastCharMessage || '')
    if (name === 'input') return String(env.input || '')
    return whole
  })
  if (out.includes('\u0000TRIM\u0000')) out = out.replace(/\s*\u0000TRIM\u0000\s*/g, '')
  return out
}
