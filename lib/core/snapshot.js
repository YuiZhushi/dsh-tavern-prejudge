// 快照比對（設計.md §6.3）：把實際送出的各段記成雜湊，和上一輪比，找出快取從哪一段斷掉。
// 前綴快取只看「從頭開始一樣的部分」，所以第一個不同的段就是斷點；之後全部算重新計算。

import { hashText, utf8Bytes } from './hash.js'

/** 只記雜湊、長度和標籤，不存原文（存進記憶體或日誌都很小）。 */
export function snapshotOf(request) {
  return request.parts
    .filter(part => part.id !== 'tail')
    .map(part => ({ id: part.id, label: part.label, role: part.role, hash: hashText(part.text), bytes: utf8Bytes(part.text), volatile: !!part.volatile }))
}

/**
 * 回傳 { first: true } 或 { breakAt: { index, id, label, reason }, reusedBytes, totalBytes, expected }
 * reason：changed（內容變了）、added（上一輪沒有這段）、removed（上一輪有、這輪沒有）
 * expected：斷點落在 ④ 本輪末段（每輪本來就會變）時為 true。
 */
export function compareSnapshots(previous, current) {
  if (!Array.isArray(previous) || !previous.length) return { first: true, totalBytes: sum(current) }
  let index = 0
  while (index < current.length && index < previous.length && current[index].id === previous[index].id && current[index].hash === previous[index].hash) index += 1
  const totalBytes = sum(current)
  const reusedBytes = sum(current.slice(0, index))
  if (index >= current.length) return { breakAt: null, reusedBytes, totalBytes, expected: true }
  const part = current[index]
  const old = previous[index]
  // 歷史只往後加：上一輪的 ④ 位置現在是新的歷史，這是正常的
  const reason = !old ? 'added' : old.id !== part.id ? (previous.some(item => item.id === part.id) ? 'changed' : 'added') : 'changed'
  const expected = part.id.startsWith('tail:') || part.id === 'prefill' || (part.id.startsWith('history:') && old && (old.id.startsWith('tail:') || old.id === 'prefill'))
  return { breakAt: { index, id: part.id, label: part.label, reason, volatile: part.volatile }, reusedBytes, totalBytes, expected }
}

function sum(parts) {
  return parts.reduce((total, part) => total + part.bytes, 0)
}

/** 日誌用的一行說明。 */
export function describeComparison(result) {
  if (result.first) return '第一次送出，沒有上一輪可比（共 ' + result.totalBytes + ' 位元組）'
  if (!result.breakAt) return '和上一輪完全相同（共 ' + result.totalBytes + ' 位元組）'
  const percent = result.totalBytes ? Math.round(result.reusedBytes / result.totalBytes * 100) : 0
  const why = result.breakAt.reason === 'added' ? '新增' : result.breakAt.reason === 'removed' ? '少了' : '內容不同'
  return '快取斷在「' + result.breakAt.label + '」（' + why + (result.breakAt.volatile ? '，含每輪會變的宏' : '') + '），前面 '
    + result.reusedBytes + '／' + result.totalBytes + ' 位元組（' + percent + '%）可重用' + (result.expected ? '' : '；斷點不在本輪末段，請檢查')
}
