// 規則區（介面.md §8.3）：卡片頁、本局頁的上半部。資料來自查詢 rule（lib/app/editor.js）。
// - 規則摘要兩頁共用（§8.3.1）；載入檢查的完整清單放在摘要下面可展開的一行（面板沒有頁頂提醒區）。
// - 有草稿時摘要上面多一行「有未生效的草稿」＋[繼續編輯] [丟棄草稿]。
// - 「建立規則」先選起點（空白、簡單、複雜，設計 §10.2）再打開編輯器。
// - 「試跑」到 M8b 才能按（架構 §7.6）。
import { t, num, messageText } from './strings.js'
import { turnText } from './parts.js'

/** 「12/17 14:30」。 */
export function draftTime(at) {
  if (typeof at !== 'number') return '—'
  const date = new Date(at)
  const pad = value => String(value).padStart(2, '0')
  return (date.getMonth() + 1) + '/' + date.getDate() + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

/** 規則摘要的文字（測試和畫面共用）。 */
export function summaryLines(summary) {
  if (!summary) return null
  return {
    counts: t('rules.counts', { stages: summary.stages.length, materials: summary.materials, polish: summary.polish ? t('rules.polishOn') : t('rules.polishOff') }),
    estimate: summary.fuzzyCalls ? t('rules.estimate', { n: summary.fuzzyCalls, s: num(summary.slowest) }) : t('rules.estimateNone'),
    stages: summary.stages.map(stage => {
      const type = stage.type ? t('rules.type.' + stage.type) : t('rules.type.unknown')
      const count = stage.type ? t('rules.count.' + stage.type, { n: stage.count }) : null
      return { no: stage.index + 1, id: stage.id || '—', detail: [type, count, stage.hasWhen ? t('rules.when') : null].filter(Boolean).join(' · ') }
    }),
    outline: t('rules.outline', { outline: t('rules.outline.' + summary.outline), breakWhen: summary.breakWhen ? t('common.yes') : t('common.no') }),
  }
}

export function createRulesArea(React, { ui, store, hooks, editor }) {
  const h = React.createElement
  const { Button, Tag, Notice, Frame, Collapsible, confirm, MoreMenu } = ui
  const { useQuery } = hooks
  const components = ui.components || {}

  function Switch({ label, checked, onChange, disabled }) {
    if (components.Switch) return h(components.Switch, { label, checked: !!checked, onChange, disabled })
    return h('label', { className: 'pj-switch' },
      h('input', { type: 'checkbox', role: 'switch', 'aria-label': label, checked: !!checked, disabled, onChange: event => onChange(event.target.checked) }),
      h('span', { className: 'pj-switch-track', 'aria-hidden': true }))
  }

  /** 載入檢查的清單（可展開）。 */
  function CheckList({ check }) {
    if (!check) return null
    const items = [...check.errors.map(item => ({ ...item, tone: 'error' })), ...check.warnings.map(item => ({ ...item, tone: 'warn' }))]
    if (!items.length) return null
    const title = (check.errors.length ? t('rules.status.error') + ' · ' + t('rules.draftErrors', { n: check.errors.length }) : '') +
      (check.warnings.length ? (check.errors.length ? ' · ' : '') + t('rules.status.warnCount', { n: check.warnings.length }) : '')
    return h(Collapsible, { title, className: 'pj-set-check pj-tone-' + (check.errors.length ? 'error' : 'warn') },
      () => h('ul', { className: 'pj-notes' }, items.map((item, index) => h('li', { key: index }, (item.tone === 'error' ? '✕ ' : '⚠ ') + (item.path ? item.path + '：' : '') + messageText(item.message))),
        check.more ? h('li', { className: 'pj-muted' }, t('set.rules.more', { n: check.more })) : null))
  }

  /** 規則摘要（§8.3.1）。 */
  function RuleSummary({ rule, faded }) {
    const lines = summaryLines(rule.summary)
    if (!lines) return null
    const status = rule.summary.status
    const tone = status === 'error' ? 'error' : status === 'warn' ? 'warn' : 'ok'
    const after = status === 'error' ? t('rules.status.errorHint') : status === 'warn' ? t('rules.status.warnCount', { n: rule.summary.warnings }) : null
    return h('div', { className: 'pj-rule-summary' + (faded ? ' pj-faded' : '') },
      h('p', { className: 'pj-rule-line' }, h(Tag, { tone }, t('rules.status.' + status)), ' ', lines.counts, after ? h('span', { className: 'pj-muted' }, ' · ' + after) : null),
      h('p', { className: 'pj-muted' }, lines.estimate),
      lines.stages.length
        ? h('ol', { className: 'pj-rule-stages' }, lines.stages.map(stage => h('li', { key: stage.no },
          h('span', { className: 'pj-rule-no' }, stage.no), h('code', { className: 'pj-rule-id' }, stage.id), h('span', { className: 'pj-muted' }, stage.detail))))
        : h('p', { className: 'pj-muted' }, t('rules.noStages')),
      h('p', { className: 'pj-muted' }, lines.outline),
      h(CheckList, { check: rule.check }))
  }

  /** 「有未生效的草稿」一行。 */
  function DraftLine({ gameId, rule, onOpen }) {
    if (!rule.draft) return null
    const state = rule.draft.errors ? t('rules.draftErrors', { n: rule.draft.errors }) : t('rules.draftOk')
    const stale = rule.draft.stale ? t('rules.draftStale') : ''
    const discard = async () => {
      const { value } = await confirm({ gameId, title: t('rules.draftDiscardTitle'), body: t('rules.draftDiscardBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'ok', label: t('rules.draftDiscard'), danger: true }] })
      if (value === 'ok') await store.action('rule/discard-draft', { gameId, scope: rule.scope })
    }
    return h(Notice, { tone: 'info', action: h('span', { className: 'pj-actions' },
      h(Button, { kind: 'small', onClick: () => onOpen('draft') }, t('rules.draftContinue')),
      h(Button, { kind: 'small', onClick: discard }, t('rules.draftDiscard'))) },
    t('rules.draft', { state, at: draftTime(rule.draft.at) }) + stale)
  }

  /** 起點選擇（§8.3.2）：回傳 Promise<起點 id 或 null>。 */
  function pickStarter(gameId) {
    if (!ui.tavernUi || typeof ui.tavernUi.openOverlay !== 'function') return Promise.resolve(null)
    return new Promise(resolve => {
      let done = false
      const finish = value => { if (!done) { done = true; resolve(value) } }
      function Picker({ close }) {
        const [picked, setPicked] = React.useState('blank')
        const end = value => { finish(value); close() }
        return h('div', { className: 'pj-root pj-confirm-backdrop', onMouseDown: event => { if (event.target === event.currentTarget) end(null) } },
          h('div', { className: 'pj-confirm pj-starter', role: 'dialog', 'aria-modal': true, 'aria-label': t('rules.start.title') },
            h('h2', { className: 'pj-confirm-title' }, t('rules.start.title')),
            h('div', { className: 'pj-starter-list', role: 'radiogroup' }, ['blank', 'simple', 'complex'].map(id => h('label', { key: id, className: 'pj-starter-item' + (picked === id ? ' pj-on' : '') },
              h('input', { type: 'radio', name: 'pj-starter', value: id, checked: picked === id, onChange: () => setPicked(id) }),
              h('span', { className: 'pj-starter-name' }, t('rules.start.' + id)),
              h('span', { className: 'pj-muted' }, t('rules.start.' + id + 'Hint'))))),
            h('div', { className: 'pj-confirm-actions' },
              h('button', { type: 'button', className: 'dsh-tavern-btn pj-btn', onClick: () => end(null) }, t('common.cancel')),
              h('button', { type: 'button', className: 'dsh-tavern-btn pj-btn pj-btn-primary', onClick: () => end(picked) }, t('rules.start.go')))))
      }
      ui.tavernUi.openOverlay({ gameId, render: ({ close }) => h(Picker, { close }), onClose: () => finish(null) })
    })
  }

  /** 「編輯」「試跑」：有草稿時先問要開哪一份（§8.4.4）；試跑直接停在試跑分頁。 */
  async function openEdit(gameId, rule, which, tab = null) {
    let start = which
    if (!start) {
      start = 'active'
      if (rule.draft) {
        const { value } = await confirm({ gameId, title: t('rules.openWhich'), body: t('rules.openWhichBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'active', label: t('rules.openActive') }, { value: 'draft', label: t('rules.openDraft'), primary: true }] })
        if (value === 'cancel') return
        start = value
      }
    }
    editor.open({ gameId, scope: rule.scope, start, tab })
  }

  async function create(gameId, scope) {
    const id = await pickStarter(gameId)
    if (id) editor.open({ gameId, scope, start: 'starter', starter: id })
  }

  async function copyJson(text, setMessage) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text || ''); setMessage(t('set.copy.copied')) } else setMessage(t('set.copy.noClipboard'))
  }

  const errorText = error => messageText((error && error.message) || String(error))

  /** 卡片頁的規則區（§8.3.2）。 */
  function CardRules({ gameId, onGoto }) {
    const read = useQuery('rule', { gameId, scope: 'card' })
    const [message, setMessage] = React.useState('')
    if (read.loading && !read.data) return h('section', { className: 'pj-set-rules' }, h(Frame, { state: 'loading' }))
    if (read.error && !read.data) return h('section', { className: 'pj-set-rules' }, h(Frame, { state: 'error', message: read.error, onRetry: read.reload }))
    const rule = read.data
    const remove = async () => {
      const { value } = await confirm({ gameId, title: t('rules.deleteTitle'), body: t('rules.deleteBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'ok', label: t('rules.delete'), danger: true }] })
      if (value !== 'ok') return
      try { await store.action('rule/delete-card', { gameId, revision: rule.revision }); setMessage(t('rules.deleted')) } catch (error) { setMessage(errorText(error)) }
    }
    return h('section', { className: 'pj-set-rules' },
      h('div', { className: 'pj-set-title' }, t('set.rules.cardTitle')),
      rule.busy ? h(Notice, { tone: 'info' }, t('rules.busy')) : null,
      rule.usesCopy ? h(Notice, { tone: 'info', action: onGoto ? h(Button, { kind: 'small', onClick: () => onGoto('game') }, t('rules.gotoGame')) : null }, t('rules.copyInUse')) : null,
      !rule.writable ? h(Notice, { tone: 'warn' }, t('rules.notLibrary')) : null,
      h(DraftLine, { gameId, rule, onOpen: which => openEdit(gameId, rule, which) }),
      rule.declared
        ? h(React.Fragment, null,
          h(RuleSummary, { rule }),
          h('div', { className: 'pj-set-rules-head' },
            h('span', { className: 'pj-actions' },
              h(Button, { onClick: () => openEdit(gameId, rule), disabled: !rule.writable }, t('rules.edit.card')),
              h(Button, { onClick: () => openEdit(gameId, rule, null, 'tryrun') }, t('rules.tryrun'))),
            h(MoreMenu, { items: [{ label: t('rules.json'), onSelect: () => copyJson(rule.text, setMessage).catch(error => setMessage(errorText(error))) }, { label: t('rules.delete'), onSelect: remove, disabled: !rule.writable }] })))
        : h(React.Fragment, null,
          h('p', null, t('rules.noDeclaration')),
          h(Button, { onClick: () => create(gameId, 'card'), disabled: !rule.writable }, t('rules.create')),
          h('p', { className: 'pj-muted' }, t('rules.workbenchHint'))),
      message ? h('p', { className: 'pj-muted', role: 'status' }, message) : null)
  }

  /** 本局頁的規則區（§8.3.3）。 */
  function GameRules({ gameId }) {
    const read = useQuery('rule', { gameId, scope: 'game' })
    const [message, setMessage] = React.useState('')
    if (read.loading && !read.data) return h('section', { className: 'pj-set-rules' }, h(Frame, { state: 'loading' }))
    if (read.error && !read.data) return h('section', { className: 'pj-set-rules' }, h(Frame, { state: 'error', message: read.error, onRetry: read.reload }))
    const rule = read.data
    const act = async (name, done) => {
      setMessage('')
      try { await store.action(name, { gameId }); if (done) setMessage(done) } catch (error) { setMessage(errorText(error)) }
    }
    const rebuild = async () => {
      const { value } = await confirm({ gameId, title: t('set.copy.rebuildTitle'), body: t('set.copy.rebuildBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'ok', label: t('set.copy.rebuild'), danger: true }] })
      if (value === 'ok') await act('rules/copy', t('set.copy.rebuilt'))
    }
    const restore = async () => {
      const { value } = await confirm({ gameId, title: t('set.copy.restoreTitle'), body: t('set.copy.restoreBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'ok', label: t('set.copy.restore'), danger: true }] })
      if (value === 'ok') await act('rules/restore', t('set.copy.restored'))
    }
    const manual = !!rule.manual
    const copy = rule.copy
    let body
    if (copy) {
      body = h(React.Fragment, null,
        h('p', null, t('set.copy.source', { turn: turnText(copy.floor, copy.turn) })),
        copy.stale ? h(Notice, { tone: 'info', action: h(Button, { kind: 'small', onClick: rebuild }, t('set.copy.rebuild')) }, t('set.copy.stale')) : null,
        h(RuleSummary, { rule, faded: manual }),
        h('div', { className: 'pj-set-rules-head' },
          h('span', { className: 'pj-actions' },
            h(Button, { onClick: () => openEdit(gameId, rule), disabled: !rule.writable }, t('rules.edit.game')),
            h(Button, { onClick: () => openEdit(gameId, rule, null, 'tryrun') }, t('rules.tryrun'))),
          h(MoreMenu, { items: [{ label: t('rules.json'), onSelect: () => copyJson(rule.text, setMessage).catch(error => setMessage(errorText(error))) }, { label: t('set.copy.restore'), onSelect: restore, disabled: !rule.writable }] })))
    } else if (rule.cardDeclared) {
      body = h(React.Fragment, null,
        h('p', null, t('set.copy.followCard')),
        h('p', { className: 'pj-muted' }, t('set.copy.hint')),
        h(Button, { onClick: () => act('rules/copy', t('set.copy.created')), disabled: !rule.writable }, t('set.copy.create')))
    } else {
      body = h(React.Fragment, null,
        h('p', null, t('set.copy.noCard')),
        h('p', { className: 'pj-actions' }, h(Button, { onClick: () => create(gameId, 'game'), disabled: !rule.writable }, t('rules.createGame')), h('span', { className: 'pj-muted' }, t('rules.createGameHint'))))
    }
    return h('section', { className: 'pj-set-rules' },
      h('div', { className: 'pj-set-title' }, t('set.rules.gameTitle')),
      rule.busy ? h(Notice, { tone: 'info' }, t('rules.busy')) : null,
      h(DraftLine, { gameId, rule, onOpen: which => openEdit(gameId, rule, which) }),
      body,
      message ? h('p', { className: 'pj-muted', role: 'status' }, message) : null,
      h('div', { className: 'pj-set-row pj-set-passthrough' },
        h('div', { className: 'pj-set-label' }, h('span', { className: 'pj-set-name' }, t('set.passthrough'))),
        h('div', { className: 'pj-set-control' }, h(Switch, { label: t('set.passthrough'), checked: manual, onChange: on => store.action('passthrough/set', { gameId, on }).catch(error => setMessage(errorText(error))) }))))
  }

  return { CardRules, GameRules, RuleSummary, pickStarter }
}
