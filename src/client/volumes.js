// 紀錄 › 前情（介面.md §8.1.2）和 A4 卷分隔線（§8.5.4）。
// 資料來自 'volumes' 查詢；編輯、重新生成、重試都是動作，成功後由 pj-rev 的 volumes 重查。

import { t, num, messageText } from './strings.js'
import { estimateTokens } from '../../lib/core/volumes.js'

/** 原文窗口的進度（下限、上限之間）：{ percent, line }。 */
export function windowProgress(window, history) {
  const tokens = window ? window.tokens : 0
  const percent = Math.max(0, Math.min(100, Math.round(tokens / history.high * 100)))
  let line
  if (tokens < history.low) line = t('vol.untilLow', { n: num(history.low - tokens) })
  else if (tokens < history.high) line = t('vol.betweenLowHigh', { n: num(history.high - tokens) })
  else line = t('vol.overHigh')
  return { percent, line, lowPercent: Math.round(history.low / history.high * 100) }
}

/** 一卷的標題。 */
export function volumeHeading(item) {
  if (item.no === null) return t('vol.overviewTitle', { tokens: num(item.tokens), from: item.from, to: item.to })
  return t('vol.volumeTitle', { no: item.no, from: item.from, to: item.to, tokens: num(item.tokens) })
}

/** 生成中那張卡的文字。 */
export function jobLine(phase) {
  if (!phase) return t('vol.job.cut', { no: '' })
  if (phase.kind === 'merge') return t('vol.job.merge')
  if (phase.kind === 'regenerate') return t('vol.job.regenerate', { no: phase.no })
  return t('vol.job.cut', { no: phase.no })
}

/** A4：哪一卷在這一輪結束（只看目前還是獨立一卷的；併進總覽的不畫）。 */
export function volumeEndingAt(data, turn) {
  if (!data || !Array.isArray(data.volumes)) return null
  return data.volumes.find(item => item.to === turn) || null
}

export function createVolumes(React, { ui, store, hooks }) {
  const h = React.createElement
  const { Button, Tag, Collapsible, Notice, Frame, Spinner, RawText, confirm, MoreMenu } = ui
  const { useQuery, usePersisted, useLanguage } = hooks

  function VolumesTab({ gameId, anchor, onAnchorHandled }) {
    const { data, error, loading, reload } = useQuery('volumes', { gameId })
    const { data: status } = useQuery('status', { gameId })
    const [editing, setEditing] = React.useState(null) // { target, text, original }
    const [busy, setBusy] = React.useState(false)
    const [message, setMessage] = React.useState(null)
    const [tipOpen, setTipOpen] = usePersisted('volumesTip', true)
    React.useEffect(() => {
      if (anchor !== null && anchor !== undefined && onAnchorHandled) onAnchorHandled()
    }, [anchor])

    if (loading && !data) return h(Frame, { state: 'loading' })
    if (error && !data) return h(Frame, { state: 'error', message: t('common.error', { message: error }), onRetry: reload })
    if (!data) return null
    if (status && status.isDefault === false && !data.volumes.length && !data.overview) return h(Frame, { state: 'inactive', message: t('vol.inactive') })

    const job = data.job || {}
    const running = !!job.running
    const progress = windowProgress(data.window, data.history)
    const items = [...(data.overview ? [data.overview] : []), ...data.volumes]
    const latestNo = data.volumes.length ? data.volumes[data.volumes.length - 1].no : null
    // 從 A4 跳過來的那一卷（總覽沒有卷號，不會是目標）
    const isAnchor = item => Number.isInteger(anchor) && item.no === anchor

    const act = async (name, args, done) => {
      setBusy(true)
      setMessage(null)
      try {
        await store.action(name, { gameId, ...args })
        if (done) done()
      } catch (failure) {
        setMessage(messageText(failure && failure.message ? failure.message : String(failure)))
      } finally {
        setBusy(false)
      }
    }

    const regenerate = async () => {
      const volume = data.volumes[data.volumes.length - 1]
      if (!volume) return
      const answer = await confirm({
        gameId, title: t('vol.regen.title', { no: volume.no }), body: t('vol.regen.body'),
        actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'go', label: t('vol.regen.go'), primary: true }],
      })
      if (answer.value === 'go') act('volumes/regenerate', { base: data.base })
    }

    const copy = text => {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard) navigator.clipboard.writeText(text)
      } catch (ignored) {}
    }

    // 一般函式（不是元件）：在 VolumesTab 裡定義元件會每次重畫都換新型別，文字框會失去焦點
    function renderBody(item) {
      const target = item.no === null ? 'overview' : item.no
      if (editing && editing.target === target) {
        const tokens = estimateTokens(editing.text)
        return h('div', { className: 'pj-vol-edit' },
          h('textarea', { className: 'pj-textarea', value: editing.text, rows: 8, 'aria-label': volumeHeading(item), onChange: event => setEditing({ ...editing, text: event.target.value }) }),
          h('div', { className: 'pj-muted' }, t('vol.edit.tokens', { n: num(tokens), before: num(item.tokens) })),
          h(Notice, { tone: 'info' }, t('vol.edit.cacheNote')),
          h('div', { className: 'pj-actions' },
            h(Button, { kind: 'small', disabled: busy, onClick: () => setEditing(null) }, t('common.cancel')),
            h(Button, { kind: 'primary', disabled: busy || !editing.text.trim() || editing.text === editing.original,
              onClick: () => act('volumes/edit', { base: data.base, target, text: editing.text }, () => setEditing(null)) }, t('common.save'))))
      }
      const actions = h('div', { className: 'pj-actions' },
        h(Button, { kind: 'small', disabled: running || busy || !data.base, title: running ? t('vol.edit.busy') : undefined, onClick: () => setEditing({ target, text: item.text, original: item.text }) }, t('vol.edit')),
        h(Button, { kind: 'small', onClick: () => copy(item.text) }, t('vol.copy')))
      if (item.no === null) {
        return h('div', { className: 'pj-vol-body' },
          item.milestones ? h('section', { className: 'pj-section' }, h('div', { className: 'pj-subhead' }, t('vol.milestones')), h(RawText, { text: item.milestones, mono: false })) : null,
          h('section', { className: 'pj-section' }, h('div', { className: 'pj-subhead' }, t('vol.context')), h(RawText, { text: item.context || item.text, mono: false })),
          running ? h('div', { className: 'pj-muted' }, t('vol.edit.busy')) : null,
          actions)
      }
      return h('div', { className: 'pj-vol-body' }, h(RawText, { text: item.text, mono: false }), running ? h('div', { className: 'pj-muted' }, t('vol.edit.busy')) : null, actions)
    }

    return h('div', { className: 'pj-volumes' },
      h('div', { className: 'pj-vol-head' },
        h('div', { className: 'pj-vol-head-row' },
          h('div', null, data.window && data.window.layers
            ? t('vol.window', { from: data.window.from, to: data.window.to, tokens: num(data.window.tokens) })
            : t('vol.windowEmpty')),
          latestNo !== null ? h(MoreMenu, { items: [{ label: t('vol.regen.menu'), disabled: running || busy || !data.base, onSelect: regenerate }] }) : null),
        h('div', { className: 'pj-meter', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': progress.percent, 'aria-label': progress.line },
          h('div', { className: 'pj-meter-fill', style: { width: progress.percent + '%' } }),
          h('div', { className: 'pj-meter-mark', style: { left: progress.lowPercent + '%' } })),
        h('div', { className: 'pj-muted' }, progress.line),
        h('div', { className: 'pj-vol-tip' },
          h('button', { type: 'button', className: 'pj-linkish', 'aria-expanded': tipOpen, onClick: () => setTipOpen(!tipOpen) }, 'ⓘ ' + t('vol.tip') + (tipOpen ? ' ▴' : ' ▾')),
          tipOpen ? h('div', { className: 'pj-muted' }, t('vol.tipDetail')) : null)),
      data.newer ? h(Notice, { tone: 'warn' }, t('vol.newer')) : null,
      job.stopped ? h(Notice, { tone: 'error', action: h(Button, { kind: 'small', disabled: busy, onClick: () => act('volumes/retry', {}) }, t('vol.retry')) },
        t('vol.stopped', { n: job.failures, message: job.lastError ? messageText(job.lastError.message) : '' })) : null,
      !job.stopped && job.failures ? h(Notice, { tone: 'warn' }, t('vol.failed', { n: job.failures, message: job.lastError ? messageText(job.lastError.message) : '' })) : null,
      job.dropped ? h(Notice, { tone: 'warn' }, t('vol.dropped', { from: job.dropped.from, to: job.dropped.to })) : null,
      message ? h(Notice, { tone: 'error' }, message) : null,
      items.length
        ? h('div', { className: 'pj-vol-list' }, items.map(item => h(Collapsible, {
          key: item.no === null ? 'overview' : 'v' + item.no,
          className: 'pj-vol' + (isAnchor(item) ? ' pj-vol-anchor' : ''),
          defaultOpen: (item.no !== null && item.no === latestNo) || isAnchor(item),
          title: volumeHeading(item),
          info: h(React.Fragment, null,
            item.edited ? h(Tag, { tone: 'muted' }, t('vol.edited')) : null,
            editing && editing.target === (item.no === null ? 'overview' : item.no) ? h(Tag, { tone: 'accent' }, t('vol.editing')) : null),
        }, () => renderBody(item))))
        : h('p', { className: 'pj-empty' }, t('vol.empty', { low: num(data.history.low) })),
      running ? h('div', { className: 'pj-card pj-vol-job', role: 'status' }, h(Spinner), h('span', null, jobLine(job.phase))) : null,
      h('div', { className: 'pj-muted pj-vol-foot' }, t('vol.total', { tokens: num(data.summaryTokens), max: num(data.history.summaryTotal), n: data.volumes.length, maxVolumes: data.history.maxVolumes })))
  }

  /** 「⋯」選單：只有幾個動作時用。點外面或 Esc 收起。 */
  /** A4：這一卷涵蓋的最後一輪下方。只能看，不能編輯。 */
  function VolumeDivider({ gameId, turn }) {
    useLanguage()
    const { data } = useQuery('volumes', { gameId })
    const volume = volumeEndingAt(data, turn)
    if (!volume) return null
    return h('div', { className: 'pj-root pj-divider' },
      h(Collapsible, {
        className: 'pj-divider-line',
        title: t('vol.divider', { no: volume.no, from: volume.from, to: volume.to }),
        info: h('span', { className: 'pj-muted' }, t('vol.dividerSummary')),
      }, () => h('div', { className: 'pj-vol-body' },
        h(RawText, { text: volume.text, mono: false }),
        h('div', { className: 'pj-actions' }, h(Button, { kind: 'small', onClick: () => store.navigate(gameId, { section: 'volumes', anchor: volume.no }) }, t('vol.openInPanel'))))))
  }

  return { VolumesTab, VolumeDivider, MoreMenu }
}
