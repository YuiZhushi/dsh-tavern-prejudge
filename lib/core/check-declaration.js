// 卡片工作台的「檢查聲明」工具（M9a，設計.md §10.3）：和規則編輯器同一套載入檢查。
// 差別只有一個：工作台寫的是卡片上整份 data.extensions["dsh.prejudge"]，裡面可以有卡片層設定
// （texts、polish 的設定、allowSections、sectionPlacement），所以設定鍵不算錯，改用設定的檢查給提醒。

import { checkRuleText, settingKeyErrors } from './rule-text.js'
import { sanitizeLayer, cardSettingsOf } from './settings.js'

export const CHECK_TOOL_NAME = 'prejudge_check_declaration'
/** 工具一次最多收多少字（比照規則原文上限的量級，避免把整張卡塞進來）。 */
export const CHECK_TEXT_MAX = 200000
const LIST_MAX = 40

/**
 * text：聲明原文（JSON 文字）。env 同 checkRuleText（hasMvu、limits、initvar）。
 * 回傳 { ok, syntax, errors, warnings, notices }，每條 { path, message, line }。
 */
export function checkDeclarationText(text, env = {}) {
  const result = checkRuleText(text, env, 'card')
  if (result.syntax) return { ok: false, syntax: result.syntax, errors: result.errors, warnings: [], notices: [] }
  const settingPaths = new Set(settingKeyErrors(result.value, 'card').map(item => item.path))
  const errors = result.errors.filter(item => !settingPaths.has(item.path))
  const settingWarnings = sanitizeLayer(cardSettingsOf(result.value), 'card').warnings.map(item => ({ path: item.path || '', message: '設定：' + item.message, line: null }))
  return { ok: errors.length === 0, syntax: null, errors, warnings: [...result.warnings, ...settingWarnings], notices: result.notices }
}

/** 給模型看的文字結果。 */
export function describeCheck(check) {
  const line = item => '- ' + (item.line ? '第 ' + item.line + ' 行 ' : '') + (item.path ? item.path + '：' : '') + item.message
  const list = (title, items) => (items.length ? [title, ...items.slice(0, LIST_MAX).map(line), ...(items.length > LIST_MAX ? ['- ……還有 ' + (items.length - LIST_MAX) + ' 條'] : [])] : [])
  const head = check.ok
    ? '檢查通過：沒有錯誤' + (check.warnings.length ? '，有 ' + check.warnings.length + ' 條提醒' : '') + '。'
    : '檢查沒通過：有 ' + check.errors.length + ' 個錯誤' + (check.warnings.length ? '、' + check.warnings.length + ' 條提醒' : '') + '。卡片載入時有錯誤會整張改走直通（不裁定）。'
  return [head, ...list('錯誤：', check.errors), ...list('提醒：', check.warnings), ...list('說明：', check.notices || [])].join('\n')
}
