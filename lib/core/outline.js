// 大綱與潤飾（聲明規格.md §6.1～§6.6、設計.md §5）。

import { renderTemplate, toText } from './template.js'

/**
 * 停止點整理（§6.3）：只有清單最後一項是 end 時才算停止點；前面的 end、後面還有事件的 end 改成 must 並警告。
 * 回傳新的事件清單（不改原本的）。
 */
export function normalizeEvents(events, notes = []) {
  const out = events.map(event => ({ ...event }))
  const last = out.length - 1
  out.forEach((event, index) => {
    if (event.need !== 'end' || index === last) return
    event.need = 'must'
    notes.push('事件 ' + event.no + '「' + event.text + '」標了停止點，但後面還有事件，改成必須寫出；本輪' + (out[last].need === 'end' ? '停在最後一件事' : '沒有停止點'))
  })
  return out
}

function label(event, texts) {
  const parts = [texts.need[event.need] || event.need]
  if (event.tone && texts.tone[event.tone]) parts.push(texts.tone[event.tone])
  return '（' + parts.join('，') + '）'
}

/** 寫作建議字數上限的預設值（聲明規格 §6.6 polish.max）；裁定和「模板」頁共用。 */
export const POLISH_DEFAULT_MAX = 400

/** 預設大綱模板（§6.4）。 */
export function renderDefaultOutline({ events, input, texts }) {
  const outline = texts.outline
  const lines = [outline.header, '']
  lines.push('玩家本輪的行動：', input && input.trim() ? input.trim() : '（玩家沒有輸入）', '')
  if (!events.length) {
    lines.push(outline.empty)
    return lines.join('\n').trim()
  }
  const stop = events[events.length - 1].need === 'end' ? events[events.length - 1] : null
  const body = stop ? events.slice(0, -1) : events
  let number = 0
  let group = null
  if (body.length) lines.push('依序發生：')
  for (const event of body) {
    if (event.group && event.group !== group) lines.push('［' + event.group + '］')
    group = event.group || null
    if (event.need === 'never') {
      lines.push('   ［禁止：' + event.text + '（' + (texts.need.never || '不能寫成發生') + '）］')
      continue
    }
    number += 1
    lines.push(number + '. ' + event.text + label(event, texts))
  }
  if (stop) {
    if (body.length) lines.push('')
    lines.push('本輪寫到這裡為止：')
    if (stop.group && stop.group !== group) lines.push('［' + stop.group + '］')
    lines.push((number + 1) + '. ' + stop.text + (stop.tone && texts.tone[stop.tone] ? '（' + texts.tone[stop.tone] + '）' : ''))
    lines.push(outline.end)
  }
  lines.push('', outline.footer)
  return lines.join('\n').trim()
}

/** 自訂模板：作用域多了 events（§6.4）。material(name, scope) 給 @[材料:…]。 */
export function renderCustomOutline({ compiled, scope, events, material }) {
  const local = scope.child({ events })
  return toText(renderTemplate(compiled, local, { material: name => material(name, local) })).trim()
}

/**
 * 潤飾請求（設計 §5.3）：system 放潤飾規則和不含 @ 的 guide；user 放材料、放行的外部段落、含 @ 的 guide、程式大綱。
 * 回傳 { system, user }。
 */
export function buildPolishRequest({ texts, guide, guideDynamic, materials, sections, outline, max }) {
  const system = [texts.polish.rules, !guideDynamic && guide ? '作者的潤飾指引：\n' + guide : '', '寫作建議不超過 ' + max + ' 字。'].filter(Boolean).join('\n\n')
  const parts = []
  for (const item of materials) if (item.text && item.text.trim()) parts.push('【' + item.label + '】\n' + item.text.trim())
  for (const section of sections || []) if (section.text && section.text.trim()) parts.push(section.title + '\n' + section.text.trim())
  if (guideDynamic && guide) parts.push('【作者的潤飾指引】\n' + guide)
  parts.push(outline)
  return { system, user: parts.join('\n\n') }
}

/** 潤飾回覆整理：去掉思考段落、截到上限。 */
export function cleanPolish(text, max) {
  let out = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim()
  if (Array.from(out).length > max) out = Array.from(out).slice(0, max).join('') + '…'
  return out
}

/** 大綱＋寫作建議（設計 §5.1）。 */
export function joinOutline(outline, suggestion, texts) {
  return suggestion && suggestion.trim() ? outline + '\n\n' + texts.polish.title + '\n' + suggestion.trim() : outline
}

