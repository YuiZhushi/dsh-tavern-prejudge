// 遊戲中常駐（介面.md §8.5）：A1 狀態一行、A2 生成進度、A3 本輪裁定、A5 重新裁定的出現條件。

import { t, num, messageText } from './strings.js'
import { modeText } from './parts.js'

/** A2 第一行的文字。 */
export function progressText(progress) {
  if (!progress) return ''
  if (progress.phase === 'ruling' && progress.stage) {
    const stage = progress.stage
    const kind = t('progress.rulingType.' + (stage.type === 'fuzzy' ? 'fuzzy' : 'program'))
    const batch = stage.batch && stage.batch.total > 1 ? '，' + t('progress.batch', { no: stage.batch.no }) : ''
    return t('progress.ruling', { index: stage.index + 1, count: stage.count, name: stage.label || stage.id }) + '（' + kind + batch + '）'
  }
  if (progress.phase === 'polish') return t('progress.polish')
  // 推理模型還在思考、正文還沒開始（設計 §6.3）
  if (progress.phase === 'writing' && progress.thinking && !progress.chars) return t('progress.thinking')
  if (progress.phase === 'writing') return t('progress.writing', { chars: num(progress.chars || 0) })
  return t('progress.preparing')
}

/** A1 第二行：生成中寫階段，平常寫上一輪摘要。 */
export function secondLine(status, progress, summaryText) {
  if (progress) {
    if (progress.phase === 'ruling' && progress.count) return t('status.generating', { done: Math.min(progress.done + 1, progress.count), count: progress.count })
    if (progress.phase === 'polish') return t('status.generatingPolish')
    if (progress.phase === 'writing' && progress.thinking && !progress.chars) return t('status.generatingThink')
    if (progress.phase === 'writing') return t('status.generatingWrite')
    return t('status.generatingPrepare')
  }
  if (status && status.last) return t('status.last', { summary: summaryText(status.last) })
  return null
}

/** A5 的出現條件（介面 §8.5.5）：最新一輪、已寫完、本插件是預設、這局不是直通、沒在生成。when 是同步的，只讀快取。 */
export function canRejudge(store, context) {
  if (!context || !context.gameId || !context.settled) return false
  const entry = store.ensure('status', { gameId: context.gameId })
  const status = entry && entry.data
  if (!status) return false
  return status.isDefault && status.mode === 'active' && !status.missed && !status.busy && !status.generating && context.turn === status.latestTurn
}

/** A2 預覽的三種高度（介面 §8.5.2）。 */
export const PREVIEW_VIEWS = ['one', 'three', 'full']
/** 距底多少 px 內算「看在最底部」。 */
const STICK_PX = 24

/** 預覽「一行」：最後一行有字的行。 */
export function lastLine(text) {
  const lines = String(text || '').split('\n').filter(line => line.trim())
  return lines.length ? lines[lines.length - 1] : ''
}

export function createInGame(React, { ui, parts, store, hooks }) {
  const h = React.createElement
  const { Button, Tag, Collapsible, Segmented } = ui
  const { EventList, ChangeList, SummaryLine } = parts
  const { useQuery, useProgress, usePersisted, useClock, useLanguage } = hooks

  const summaryText = summary => {
    const tag = summary.kind === 'fallback' ? t('summary.fallback') : summary.reused ? t('summary.reused') : t('summary.normal')
    const rest = []
    if (summary.kind !== 'fallback') rest.push(t('summary.events', { n: summary.events }))
    if (summary.seconds !== null && summary.seconds !== undefined) rest.push(t('summary.seconds', { n: summary.seconds }))
    return [tag, ...rest].join(' · ')
  }

  /** A1：酒館狀態頁的一節。本插件不是預設正文生成器時整節隱藏。 */
  function StatusSection({ gameId }) {
    useLanguage()
    const { data: status } = useQuery('status', { gameId }, !!gameId)
    const progress = useProgress(gameId)
    if (!status || !status.isDefault) return null
    const line2 = secondLine(status, progress, summaryText)
    return h('div', { className: 'pj-root pj-status' },
      h('div', { className: 'pj-status-row' },
        h('span', { className: 'pj-status-mode' + (status.missed ? ' pj-tone-warn' : status.mode === 'active' ? '' : ' pj-muted') }, modeText(status)),
        h(Button, { kind: 'small', onClick: () => store.navigate(gameId, { tab: 'records', section: 'ruling' }) }, t('status.openPanel'))),
      line2 ? h('div', { className: 'pj-status-sub pj-muted' }, line2) : null,
      status.damper ? h('div', { className: 'pj-status-sub pj-tone-warn', title: t('damper.hint') }, t('damper.alert')) : null)
  }

  /**
   * A2：輸入框上方的生成進度，只在本插件生成中出現。
   * 預覽高度「一行／三行／完整」記在這台瀏覽器（介面 §8.5.2）；只有原本看在最底部時才跟著新字捲動。
   */
  function Composer({ gameId }) {
    useLanguage()
    const progress = useProgress(gameId)
    // 順便讓 A5 的出現條件有資料可讀
    useQuery('status', { gameId }, !!gameId)
    const [stored, setView] = usePersisted('composerPreview', 'three')
    const view = PREVIEW_VIEWS.includes(stored) ? stored : 'three'
    const box = React.useRef(null)
    const stick = React.useRef(true)
    useClock(!!progress)
    React.useEffect(() => { if (box.current && stick.current) box.current.scrollTop = box.current.scrollHeight })
    if (!progress) return null
    const onScroll = event => {
      const el = event.currentTarget
      stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_PX
    }
    const seconds = Math.max(0, Math.round((Date.now() - (progress.startedAt || Date.now())) / 1000))
    const writing = progress.phase === 'writing'
    const ratio = progress.count ? Math.min(1, progress.done / progress.count) : 0
    return h('div', { className: 'pj-root pj-composer', role: 'status' },
      h('div', { className: 'pj-composer-row' },
        h('span', { className: 'pj-composer-text' }, progressText(progress)),
        h('span', { className: 'pj-muted pj-composer-time' }, t('progress.seconds', { n: seconds })),
        writing && typeof progress.text === 'string'
          ? h(Segmented, { label: t('progress.view'), size: 'mini', value: view, onChange: setView, options: PREVIEW_VIEWS.map(value => ({ value, label: t('progress.view.' + value) })) })
          : null),
      progress.phase === 'ruling'
        ? h('div', { className: 'pj-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': progress.count || 0, 'aria-valuenow': progress.done || 0 }, h('div', { className: 'pj-bar-fill', style: { width: Math.round(ratio * 100) + '%' } }))
        : null,
      writing && typeof progress.text === 'string' && progress.text
        ? view === 'one'
          ? h('div', { className: 'pj-preview pj-preview-one' }, lastLine(progress.text))
          : h('div', { className: 'pj-preview pj-preview-' + (view === 'full' ? 'full' : 'three'), ref: box, onScroll }, progress.text)
        : null)
  }

  /** A3：每輪正文下方。只在本插件裁定過的輪出現；收合成一行，展開看事件和變量變化。 */
  function TurnSummary({ gameId, turn }) {
    useLanguage()
    const { data: status } = useQuery('status', { gameId })
    const { data: read } = useQuery('record', { gameId, turn })
    if (!status || !status.display || status.display.turnSummary === false) return null
    if (!read) return null
    if (read.state !== 'ok') {
      if (read.reason === 'waiting' && status.settling && turn === status.latestTurn) {
        return h('div', { className: 'pj-root pj-turn' }, h('div', { className: 'pj-turn-settling pj-muted' }, '▸ ' + t('turn.title') + ' · ' + t('summary.settling')))
      }
      return null
    }
    const record = read.record
    const detail = h(Button, { kind: 'link', onClick: () => store.navigate(gameId, { tab: 'records', section: 'ruling', turn }) }, t('turn.detail'))
    return h('div', { className: 'pj-root pj-turn' },
      h(Collapsible, {
        title: h('span', null, t('turn.title') + ' · ', h(SummaryLine, { summary: read.summary })),
      }, () => h('div', { className: 'pj-turn-body' },
        record.kind === 'fallback'
          ? h('section', { className: 'pj-section' }, h(FallbackNote, { record }))
          : h('section', { className: 'pj-section' }, h('p', { className: 'pj-subhead' }, t('turn.events')), h(EventList, { events: record.events })),
        record.settle && Array.isArray(record.settle.changes)
          ? h('section', { className: 'pj-section' }, h('p', { className: 'pj-subhead' }, t('turn.changes')),
            record.settle.changes.some(change => change.masked) ? h('p', { className: 'pj-mask-note' }, t('mask.note')) : null,
            h(ChangeList, { changes: record.settle.changes }))
          : null,
        h('div', { className: 'pj-turn-actions' }, detail))))
  }

  function FallbackNote({ record }) {
    const error = record.error || {}
    const failed = (record.order || []).find(item => item.failed)
    return h('div', { className: 'pj-fallback' },
      h('p', null, h(Tag, { tone: 'error' }, t('summary.fallback')), ' ', t('fallback.title')),
      failed ? h('p', { className: 'pj-muted' }, t('fallback.where', { where: failed.label || failed.id })) : null,
      error.code ? h('p', { className: 'pj-muted' }, t('fallback.code', { code: error.code, message: messageText(error.message || '') })) : null)
  }

  return { StatusSection, Composer, TurnSummary, FallbackNote }
}
