// 本插件專用組合（介面.md §5）：狀態一行、摘要、事件清單、變量變化清單。A1、A3、面板共用。

import { t, num, messageText } from './strings.js'

/** 狀態一行的文字（A1 第一行、面板頂端）。 */
export function modeText(status) {
  if (!status) return ''
  if (status.missed) return t('mode.missed')
  if (status.mode === 'active') return t(status.source === 'copy' ? 'mode.activeCopy' : 'mode.active') + (status.warnings ? t('mode.warnings', { n: status.warnings }) : '')
  return t('mode.passthrough.' + (status.reason || 'none'))
}

/** 「第 N 輪」：N 是樓層數；算不出來（讀不到歷史、已經不在劇情裡）時寫 DSH 輪號（介面.md「輪號」）。 */
export function turnText(floor, turn) {
  return Number.isInteger(floor) ? t('turn.floor', { floor }) : t('turn.host', { turn: turn ?? '—' })
}

/** 「第 A～B 輪」：range 是 { from, to, floors: { from, to } | null }。 */
export function rangeText(range) {
  return range.floors ? t('turn.floorRange', range.floors) : t('turn.hostRange', { from: range.from, to: range.to })
}

/** 本輪摘要的標籤（介面 §8.1.1）：正常、沿用、fallback、直通、裁定中。 */
export function summaryTag(summary) {
  if (!summary) return { tone: 'muted', text: t('summary.passthrough') }
  if (summary.kind === 'running') return { tone: 'accent', text: t('summary.running') }
  if (summary.kind === 'fallback') return { tone: 'error', text: t('summary.fallback') }
  if (summary.reused) return { tone: 'accent', text: t('summary.reused') }
  return { tone: 'ok', text: t('summary.normal') }
}

/** 摘要的其餘部分：「4 個事件 · 改了 2 個變量」之類。full 為真時加階段數、呼叫次數、秒數。 */
export function summaryParts(summary, { full = false, settling = false } = {}) {
  if (!summary) return []
  const parts = []
  if (summary.rejudge > 0) parts.push(t('summary.rejudge', { n: summary.rejudge + 1 }))
  if (full && summary.stages) parts.push(t('summary.stages', { n: summary.stages }))
  if (full && summary.calls) parts.push(t('summary.calls', { n: summary.calls }))
  if (full && summary.seconds !== null && summary.seconds !== undefined) parts.push(t('summary.seconds', { n: summary.seconds }))
  if (summary.kind !== 'fallback') parts.push(t('summary.events', { n: summary.events }))
  if (summary.changes) parts.push(t('summary.changes', { n: summary.changes }))
  else if (summary.changes === null && settling) parts.push(t('summary.settling'))
  return parts
}

/** 一行變量變化：{ path, main, notes: [{ tone, text }] }。 */
export function changeLine(change) {
  const value = text => (text === null || text === undefined ? t('change.empty') : text)
  let main
  if (change.kind === 'push') main = t('change.push') + ' ' + value(change.value)
  else if (change.kind === 'new') main = t('change.new') + ' ' + value(change.to)
  else if (change.kind === 'delete') main = value(change.from) + ' → ' + t('change.delete')
  else if (change.kind === 'transient') main = t('change.transient')
  else if (change.kind === 'reverted') main = value(change.to)
  else main = value(change.from) + ' → ' + value(change.to)
  const notes = []
  if (change.reverted) notes.push({ tone: 'warn', text: change.scribe !== undefined && change.scribe !== null ? t('change.reverted', { value: change.scribe }) : t('change.revertedOnly') })
  if (change.rejected) notes.push({ tone: 'error', text: t('change.rejected') })
  return { path: change.path, main, notes }
}

export function createParts(React, ui) {
  const h = React.createElement
  const { Tag } = ui

  function EventList({ events }) {
    const list = Array.isArray(events) ? events : []
    if (!list.length) return h('p', { className: 'pj-muted' }, t('records.noEvents'))
    return h('ul', { className: 'pj-events' }, list.map((event, index) => h('li', { key: index, className: 'pj-event' },
      h(Tag, { tone: event.need === 'never' ? 'error' : event.need === 'may' ? 'muted' : event.need === 'end' ? 'warn' : 'accent' }, t('need.' + (event.need || 'must'))),
      h('span', { className: 'pj-event-text' }, event.text))))
  }

  /** 變量變化清單（介面 §8.5.3）：本輪的在前，順延補上的另起一小段「第 N 輪補上」。 */
  function ChangeList({ changes }) {
    const list = Array.isArray(changes) ? changes : []
    if (!list.length) return h('p', { className: 'pj-muted' }, t('change.none'))
    const own = list.filter(item => !item.deferredFrom)
    const deferred = new Map()
    for (const item of list) if (item.deferredFrom) {
      if (!deferred.has(item.deferredFrom)) deferred.set(item.deferredFrom, { floor: item.deferredFromFloor, items: [] })
      deferred.get(item.deferredFrom).items.push(item)
    }
    const rows = items => h('ul', { className: 'pj-changes' }, items.map((change, index) => {
      const line = changeLine(change)
      return h('li', { key: index, className: 'pj-change' },
        h('span', { className: 'pj-change-path' }, line.path),
        h('span', { className: 'pj-change-value' }, line.main),
        line.notes.map((note, at) => h(Tag, { key: at, tone: note.tone }, note.text)))
    }))
    return h('div', null,
      own.length ? rows(own) : null,
      [...deferred.entries()].map(([turn, { floor, items }]) => h('div', { key: turn, className: 'pj-changes-deferred' },
        h('p', { className: 'pj-subhead' }, t('change.deferred', { turn: turnText(floor, turn) })), rows(items))))
  }

  /** 摘要一行：標籤＋其餘部分。 */
  function SummaryLine({ summary, full, settling }) {
    const tag = summaryTag(summary)
    const parts = summaryParts(summary, { full, settling })
    return h('span', { className: 'pj-summary' }, h(Tag, { tone: tag.tone }, tag.text), parts.length ? h('span', { className: 'pj-summary-rest' }, parts.join(' · ')) : null)
  }

  function cacheTag(node) {
    if (node.cached === true) return h(ui.Tag, { tone: 'ok' }, t('prompt.cached'))
    if (node.cached === false) return h(ui.Tag, { tone: 'muted' }, t('prompt.uncached'))
    return null
  }

  /** 提示詞結構樹的一區（介面 §8.1.3）：就地展開，最多兩層，區段 › 條目 › 原文。紀錄 › 提示詞和試跑結果共用。 */
  function PromptNode({ node, depth = 0 }) {
    const info = h('span', { className: 'pj-tree-info' }, t('prompt.chars', { n: num(node.chars) }), ' ', cacheTag(node))
    const className = 'pj-tree-node' + (depth ? ' pj-tree-nested' : '')
    if (Array.isArray(node.children)) {
      return h(ui.Collapsible, { title: messageText(node.label), info, className },
        () => node.children.map(child => h(PromptNode, { key: child.id, node: child, depth: depth + 1 })))
    }
    // empty：這一區目前沒有內容時的說明（例如 ① 後面的其他插件固定規則）
    return h(ui.Collapsible, { title: messageText(node.label), info, className: className + ' pj-tree-leaf' },
      () => (node.empty && !node.text ? h('p', { className: 'pj-muted' }, messageText(node.empty)) : h(ui.RawText, { text: node.text || '' })))
  }

  return { EventList, ChangeList, SummaryLine, PromptNode }
}

