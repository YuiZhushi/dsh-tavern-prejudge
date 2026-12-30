// 紀錄 › 裁定（介面.md §8.1.1）：輪次選擇、本輪摘要、事件、階段卡、詳情面板。
// 窄版（< 480px）上面是輪次選擇列；寬版左欄是輪次清單、右欄是內容（CSS 容器查詢切換，兩種都畫）。
// 生成中自動跳到最新一輪：已完成的階段一張張出現，進行中的那張轉圈；事件和大綱裁定完才出現。

import { t, num, messageText } from './strings.js'
import { summaryTag, turnText } from './parts.js'

/** 值的顯示文字。 */
/** 檢定的結果寫成一句：「勉強成功，差 +2」；大成功、大失敗是骰出來的就註明。 */
export function checkText(check) {
  if (!check || typeof check !== 'object') return ''
  const margin = Math.round(check.margin * 100) / 100
  return t('detail.check', { tone: t('grade.' + check.tone), margin: (margin > 0 ? '+' : '') + margin }) + (check.crit ? t('detail.crit', { face: check.natural }) : '')
}

/** 抽選的權重：整數照寫，小數取到看得出差別（最多 4 位有效數字，整數部分不動）。 */
export function weightText(weight) {
  return String(Number.isInteger(weight) ? weight : Number(weight.toPrecision(Math.max(4, String(Math.trunc(Math.abs(weight))).length + 2))))
}

export function valueText(value) {
  if (value === null || value === undefined) return t('change.empty')
  if (typeof value === 'string') return value
  if (typeof value === 'boolean') return value ? t('common.yes') : t('common.no')
  return JSON.stringify(value)
}

// 輪次選單最後一項：載入更早（不是輪號）
const MORE = 'more'

/** 輪次選擇的前後輪：items 依新到舊排列。 */
export function neighbours(items, turn) {
  const index = items.findIndex(item => item.turn === turn)
  if (index < 0) return { prev: null, next: null }
  return { prev: index + 1 < items.length ? items[index + 1].turn : null, next: index > 0 ? items[index - 1].turn : null }
}

export function createRecords(React, { ui, parts, store, hooks, ingame }) {
  const h = React.createElement
  const { Button, Tag, Collapsible, Dropdown, RawText, Frame, Spinner, openDetail } = ui
  const { EventList, ChangeList, SummaryLine } = parts
  const { useQuery, useProgress } = hooks

  function RecordsTab({ gameId, wantTurn, onTurnHandled }) {
    const progress = useProgress(gameId)
    const [picked, setPicked] = React.useState(null) // null＝跟著最新一輪
    const [missing, setMissing] = React.useState(null)
    const [pages, setPages] = React.useState(1)
    const [reach, setReach] = React.useState(null) // 跳過來的那一輪比載入的還舊：請後端一路載到那一輪
    const [stepping, setStepping] = React.useState(null) // 在最舊的一輪按「上一輪」：載入後選到它的前一輪
    const read = useQuery('turns', { gameId, pages, reach })
    // 換頁數是另一次查詢：查到之前先留著原來的清單，不閃掉
    const kept = React.useRef({ gameId: null, data: null })
    if (read.data) kept.current = { gameId, data: read.data }
    const turns = { ...read, data: read.data || (kept.current.gameId === gameId ? kept.current.data : null) }
    // 重查時 store 還留著上次的錯誤，所以也看 loading
    const waiting = !read.data && (read.loading || !read.error)
    // 從別處跳過來（A3「詳細 ›」）：選中那一輪
    React.useEffect(() => {
      if (!Number.isInteger(wantTurn)) return
      setPicked(wantTurn)
      setMissing(null)
      if (onTurnHandled) onTurnHandled()
    }, [wantTurn])
    const items = turns.data && Array.isArray(turns.data.items) ? turns.data.items : []
    const latest = turns.data ? turns.data.latest : null
    const more = !!(turns.data && turns.data.more)
    // 不在載入的清單裡：還有更早的就一路載到那一輪；都載完了還是沒有，停在這頁，頂端寫一行（介面 §9.1）
    React.useEffect(() => {
      if (picked === null || !read.data) return
      if (items.some(item => item.turn === picked)) { setMissing(null); return }
      if (read.loading) return // 重查中的舊清單不下結論
      if (more && reach !== picked) setReach(picked)
      else setMissing(picked)
    }, [picked, read.data, read.loading])
    // 在最舊的一輪按「上一輪」：載入更早的之後接著選
    React.useEffect(() => {
      if (stepping === null || waiting) return
      setStepping(null)
      const before = neighbours(items, stepping).prev
      if (before !== null && picked === stepping) setPicked(before)
    }, [stepping, waiting, read.data])
    const loadMore = () => {
      if (waiting || !turns.data) return
      // 上次載入失敗：頁數已經加過，直接重查
      if (!read.data && read.error) { read.reload(); return }
      setPages((turns.data.pages || pages) + 1)
    }
    const following = picked === null
    const running = !!progress && following
    const turn = following ? (items.length ? items[0].turn : latest) : picked
    // 跳過來的輪在清單很下面時，左欄捲到看得見；載入更早時選中的沒變，不捲
    const listRef = React.useRef(null)
    React.useEffect(() => {
      const list = listRef.current
      const item = list ? list.querySelector('.pj-selected') : null
      if (!item) return
      const box = list.getBoundingClientRect()
      const row = item.getBoundingClientRect()
      if (row.top < box.top || row.bottom > box.bottom) list.scrollTop += row.top - box.top - (box.height - row.height) / 2
    }, [turn, items.some(item => item.turn === turn)])

    if (turns.loading && !turns.data) return h(Frame, { state: 'loading' })
    if (turns.error && !turns.data) return h(Frame, { state: 'error', message: t('records.loadError') + '：' + turns.error, onRetry: turns.reload })
    // 還沒玩過（只有開場白）才是空狀態；直通局玩過的輪照樣列出，選中時寫明「沒有裁定」
    const played = items.some(item => item.summary || item.input)
    if (!played && !progress) return h(Frame, { state: 'empty', message: t('records.empty') })

    const select = value => { if (value === MORE) { loadMore(); return } setPicked(value); setMissing(null); setStepping(null) }
    const { prev, next } = neighbours(items, turn)
    // 目前這一輪是載入的最舊一輪、前面還有：「上一輪」先載入再選過去
    const atOldest = prev === null && more && items.length > 0 && items[items.length - 1].turn === turn
    const goPrev = () => { if (!atOldest) { select(prev); return } setPicked(turn); setStepping(turn); loadMore() }
    const current = items.find(item => item.turn === turn) || null
    const hostNo = item => t('turn.host', { turn: item.turn })
    const options = items.map(item => ({ value: item.turn, label: turnText(item.floor, item.turn), hint: (item.summary ? summaryTag(item.summary).text : t('summary.passthrough')) + ' · ' + hostNo(item) }))
    if (more) options.push({ value: MORE, label: t(waiting ? 'records.loadingMore' : 'records.more') })
    return h('div', { className: 'pj-records' },
      missing !== null ? h(ui.Notice, { tone: 'warn' }, t('panel.notFound', { turn: missing })) : null,
      h('div', { className: 'pj-records-grid' },
        h('nav', { className: 'pj-turn-list', ref: listRef, 'aria-label': t('panel.section.ruling') },
          progress ? h('button', { type: 'button', className: 'pj-turn-item' + (running ? ' pj-selected' : ''), onClick: () => select(null) }, h(Spinner), ' ', t('records.turnRunning')) : null,
          items.map(item => h('button', {
            key: item.turn, type: 'button', 'aria-current': !running && item.turn === turn ? 'true' : undefined,
            className: 'pj-turn-item' + (!running && item.turn === turn ? ' pj-selected' : ''), onClick: () => select(item.turn),
          },
          h('span', { className: 'pj-dot pj-tone-' + (item.summary ? summaryTag(item.summary).tone : 'muted') }),
          h('span', { className: 'pj-turn-no' }, turnText(item.floor, item.turn)),
          h('span', { className: 'pj-turn-input' }, item.input),
          h('span', { className: 'pj-turn-host' }, hostNo(item)))),
          more ? h(Button, { kind: 'small', disabled: waiting, onClick: loadMore }, t(waiting ? 'records.loadingMore' : 'records.more')) : null),
        h('div', { className: 'pj-records-main' },
          h('div', { className: 'pj-turn-picker' },
            h(Button, { kind: 'small', disabled: running || waiting || (prev === null && !atOldest), onClick: goPrev, 'aria-label': t('records.prev') }, '◀'),
            running ? h('span', { className: 'pj-turn-running' }, h(Spinner), ' ', t('records.turnRunning'))
              : h(Dropdown, { label: t('panel.section.ruling'), value: turn, options, onChange: select }),
            h(Button, { kind: 'small', disabled: running || next === null, onClick: () => select(next), 'aria-label': t('records.next') }, '▶'),
            h(Button, { kind: 'small', disabled: following, onClick: () => select(null) }, t('records.latest')),
            !running && current ? h('span', { className: 'pj-turn-host' }, hostNo(current)) : null),
          !running && current ? h('p', { className: 'pj-turn-title' }, turnText(current.floor, current.turn), h('span', { className: 'pj-turn-host' }, hostNo(current))) : null,
          read.error ? h(ui.Notice, { tone: 'error', action: h(Button, { kind: 'small', onClick: read.reload }, t('common.retry')) }, t('records.loadError') + '：' + read.error) : null,
          running ? h(RunningRecord, { gameId }) : Number.isInteger(turn) ? h(TurnRecord, { gameId, turn, floor: current ? current.floor : null, key: turn }) : h(Frame, { state: 'empty', message: t('records.empty') }))))
  }

  function TurnRecord({ gameId, turn, floor }) {
    const read = useQuery('record', { gameId, turn })
    if (read.loading && !read.data) return h(Frame, { state: 'loading' })
    if (read.error && !read.data) return h(Frame, { state: 'error', message: t('records.error', { turn: turnText(floor, turn) }) + '：' + read.error, onRetry: read.reload })
    const data = read.data
    if (data.state !== 'ok') return h('div', null, h(InputLine, { input: data.input }), h(Frame, { state: 'inactive', message: t('records.none.' + (data.reason || 'passthrough')) }))
    return h(RecordBody, { gameId, record: data.record, raw: data.raw, summary: data.summary, input: data.input, turn })
  }

  function RunningRecord({ gameId }) {
    const read = useQuery('record', { gameId, running: true })
    const progress = useProgress(gameId)
    if (!read.data) return h(Frame, { state: 'loading' })
    const data = read.data
    if (data.state !== 'running' || !data.record) return h(Frame, { state: 'loading' })
    const hint = data.record.kind === 'running' ? t('records.runningHint') : t('records.writingHint')
    return h(Frame, { generating: hint },
      h(RecordBody, { gameId, record: data.record, raw: data.raw, summary: data.record.kind === 'running' ? { kind: 'running', events: 0, rejudge: 0, changes: null } : null, running: progress, turn: null }))
  }

  function InputLine({ input }) {
    return h('p', { className: 'pj-input-line' }, input ? t('records.input', { input }) : t('records.noInput'))
  }

  function RecordBody({ gameId, record, raw, summary, input, running, turn }) {
    const order = Array.isArray(record.order) && record.order.length
      ? record.order
      : Object.entries(record.stages || {}).map(([id, stage]) => ({ id, type: stage.type }))
    const runningStage = running && running.stage ? running.stage : null
    const done = running ? running.done || 0 : null
    // 「已遮住」只寫在第一次出現的地方（介面 §8.1.1）：先看階段卡裡的暗骰，沒有才寫在變量變化
    const maskStage = record.masked ? (order.find(item => (record.rolls || []).some(roll => roll.stage === item.id && roll.masked)) || null) : null
    const stageCards = order.map((item, index) => h(StageCard, { key: item.id, gameId, record, raw, item, index, maskNote: !!maskStage && maskStage.id === item.id }))
    if (runningStage && !order.some(item => item.id === runningStage.id)) {
      stageCards.push(h('div', { key: 'running', className: 'pj-card pj-stage pj-stage-running' },
        h('div', { className: 'pj-card-head' }, h('span', null, (runningStage.index + 1) + ' ' + (runningStage.label || runningStage.id)), h(Spinner)),
        h('p', { className: 'pj-muted' }, t('records.stageRunning'))))
    }
    const settle = record.settle || null
    const changes = settle && Array.isArray(settle.changes) ? settle.changes : null
    const notes = Array.isArray(record.notes) ? record.notes : []
    const finished = record.kind === 'normal' || record.kind === 'fallback'
    return h('div', { className: 'pj-record' },
      turn !== null ? h(InputLine, { input }) : null,
      h('p', { className: 'pj-record-summary' }, h(SummaryLine, { summary: summary || { kind: record.kind, events: (record.events || []).length, rejudge: record.rejudge || 0, changes: null, reused: record.reused }, full: true })),
      record.kind === 'fallback' ? h(ingame.FallbackNote, { record }) : null,
      settle && settle.deferredTo ? h('p', { className: 'pj-muted' }, t('records.deferredTo', { turn: turnText(settle.deferredToFloor, settle.deferredTo) })) : null,
      notes.length ? h(Collapsible, { title: t('records.notes', { n: notes.length }), defaultOpen: true },
        () => h('ul', { className: 'pj-notes' }, notes.map((note, index) => h('li', { key: index }, '⚠ ' + messageText(note))))) : null,
      finished && record.kind === 'normal' ? h(Collapsible, { title: t('records.events', { n: (record.events || []).length }), defaultOpen: true }, () => h(EventList, { events: record.events })) : null,
      h(Collapsible, { title: t('records.stages', { n: running && running.count ? running.count : order.length }), defaultOpen: true }, () => h('div', { className: 'pj-stages' }, stageCards)),
      record.outline ? h(Collapsible, { title: t('records.outline') }, () => h(RawText, { text: record.outline, mono: false })) : null,
      record.suggestion ? h(Collapsible, { title: t('records.suggestion') }, () => h(RawText, { text: record.suggestion, mono: false })) : null,
      changes ? h(Collapsible, { title: t('records.changes', { n: changes.length }) }, () => h('div', null,
        !maskStage && changes.some(change => change.masked) ? h('p', { className: 'pj-mask-note' }, t('mask.note')) : null,
        h(ChangeList, { changes }))) : null,
      Array.isArray(record.frontstage) && record.frontstage.length
        ? h(Collapsible, { title: t('records.frontstage') }, () => h('ul', { className: 'pj-plain-list' }, record.frontstage.map(name => h('li', { key: name }, name))))
        : null,
      done !== null && done < (running.count || 0) && !runningStage ? h('p', { className: 'pj-muted' }, h(Spinner)) : null)
  }

  function stageName(item) {
    return item.label || item.id
  }

  function StageCard({ gameId, record, raw, item, index, maskNote }) {
    const stage = record.stages ? record.stages[item.id] : null
    const typeText = item.type ? t('records.type.' + (item.type === 'fuzzy' ? 'fuzzy' : 'program')) : ''
    const meta = stage && stage.meta ? stage.meta : {}
    const anyDefault = Object.values(meta || {}).some(value => value && value.usedDefault)
    const status = item.failed ? h(Tag, { tone: 'error' }, '✖') : item.skipped ? h(Tag, { tone: 'muted' }, '—') : anyDefault ? h(Tag, { tone: 'warn' }, '⚠') : h(Tag, { tone: 'ok' }, '✓')
    const lines = []
    if (item.skipped) lines.push(h('p', { key: 'skip', className: 'pj-muted' }, t('records.stageSkipped', { why: t('records.skip.' + item.skipped) })))
    else if (item.failed) lines.push(h('p', { key: 'fail', className: 'pj-tone-error' }, t('records.stageFailed')))
    else if (stage && stage.results && typeof stage.results === 'object') {
      for (const [key, value] of Object.entries(stage.results)) {
        const used = meta && meta[key] && meta[key].usedDefault
        lines.push(h('p', { key, className: 'pj-kv' }, h('span', { className: 'pj-kv-key' }, key), '：', resultText(value), used ? h('span', { className: 'pj-tone-warn' }, ' ' + t('records.usedDefault')) : null))
      }
    }
    for (const roll of (record.rolls || []).filter(roll => roll.stage === item.id)) {
      lines.push(h(RollLine, { key: 'roll:' + lines.length, roll: { ...roll, label: null } }))
    }
    const canOpen = !item.skipped && (stage || item.trace || item.failed)
    return h('div', { className: 'pj-card pj-stage' },
      h('div', { className: 'pj-card-head' },
        h('span', { className: 'pj-stage-title' }, (index + 1) + ' ' + stageName(item)),
        h('span', { className: 'pj-muted' }, [typeText, Number.isFinite(item.ms) ? t('summary.seconds', { n: Math.round(item.ms / 100) / 10 }) : null].filter(Boolean).join(' · ')),
        status),
      lines,
      maskNote ? h('p', { className: 'pj-mask-note' }, t('mask.note')) : null,
      canOpen ? h('div', { className: 'pj-card-foot' },
        h(Button, { kind: 'link', onClick: () => openDetail({ gameId, title: t('detail.stage', { index: index + 1, name: stageName(item), type: typeText }), render: () => h(StageDetail, { record, raw, item }) }) }, t('turn.detail'))) : null)
  }

  /** 一次抽選：來源、抽到什麼（第幾個）；候選和權重放在後面，沒列完的寫總數。 */
  function PickLine({ roll }) {
    if (roll.masked) return h('p', { className: 'pj-kv' }, (roll.label ? roll.label + '：' : ''), t('detail.pick', { from: roll.from, result: '●●' }), h('span', { className: 'pj-muted' }, t('detail.pickSecret')))
    const picked = Array.isArray(roll.picked) ? roll.picked : []
    const candidates = Array.isArray(roll.candidates) ? roll.candidates : []
    const names = picked.map(item => t('detail.picked', { name: item.name, no: item.no })).join('、') + (roll.count > picked.length ? '…' : '')
    return h('p', { className: 'pj-kv' }, (roll.label ? roll.label + '：' : ''), t('detail.pick', { from: roll.from, result: names || t('detail.pickNone') }),
      h('span', { className: 'pj-muted' }, '［', t('detail.pool', { n: roll.pool }), candidates.length ? '：' + candidates.map(item => item.name + (item.weight === undefined ? '' : ' ' + weightText(item.weight))).join('、') + (roll.pool > candidates.length ? '…' : '') : '', '］'),
      roll.secret ? h('span', { className: 'pj-muted' }, t('detail.pickSecret')) : null)
  }

  /** 一次擲骰：骰式、總和、檢定結果；超過一顆或有沒採用的，後面列出每一顆。 */
  function RollLine({ roll }) {
    if (roll.type === 'pick') return h(PickLine, { roll })
    const faces = Array.isArray(roll.faces) ? roll.faces : []
    const dropped = new Set(Array.isArray(roll.dropped) ? roll.dropped : [])
    return h('p', { className: 'pj-kv' }, (roll.label ? roll.label + '：' : ''), t('detail.roll', { dice: roll.dice, total: valueText(roll.total) }),
      roll.check ? t('detail.versus', { dc: roll.check.dc }) + checkText(roll.check) : null,
      faces.length > 1 ? h('span', { className: 'pj-muted' }, '［', faces.map((face, index) => h(React.Fragment, { key: index }, index ? '、' : '',
        dropped.has(index) ? h('s', { title: t('detail.dropped') }, String(face)) : String(face))), '］') : null,
      roll.secret ? h('span', { className: 'pj-muted' }, t('detail.secret')) : null)
  }

  /** 階段結果的一個值：檢定的結果改寫成一句，不顯示整個物件。 */
  function resultText(value) {
    const isCheck = value && typeof value === 'object' && ['dc', 'margin', 'tone', 'ok'].every(key => key in value)
    return isCheck ? checkText(value) : valueText(value)
  }

  /** 階段詳情：模糊階段列每題的答案、理由、題目原文、模型原始回覆；程序階段列步驟、設定的值、擲骰、改了哪些值。 */
  function StageDetail({ record, raw, item }) {
    const stage = record.stages ? record.stages[item.id] || {} : {}
    if (item.type === 'fuzzy') {
      const meta = stage.meta || {}
      const results = stage.results || {}
      const questions = (record.questions || []).filter(question => question.stage === item.id)
      const replies = raw && raw.stages ? raw.stages[item.id] : null
      return h('div', { className: 'pj-detail' },
        Object.keys(results).map(key => h(Collapsible, { key, title: key, defaultOpen: true }, () => h('div', null,
          h('p', null, t('detail.answer', { value: valueText(results[key]) })),
          meta[key] && meta[key].reason ? h('p', null, t('detail.reason', { value: meta[key].reason })) : null,
          meta[key] && meta[key].usedDefault ? h('p', { className: 'pj-tone-warn' }, t('records.usedDefault')) : null))),
        questions.map(question => h(Collapsible, { key: 'q' + question.no, title: t('detail.prompt', { no: question.no }), info: question.model }, () => h(RawText, { text: question.prompt }))),
        replies ? h(Collapsible, { title: t('detail.raw') }, () => h('div', null, replies.map(batch => h('div', { key: batch.no, className: 'pj-raw-batch' },
          h('p', { className: 'pj-subhead' }, t('detail.batch', { no: batch.no, model: batch.model })),
          batch.attempts.map((attempt, index) => h('div', { key: index },
            h('p', { className: 'pj-muted' }, t('detail.rawAttempt', { n: index + 1, ms: num(attempt.ms || 0) })),
            attempt.error ? h('p', { className: 'pj-tone-error' }, t('detail.rawError', { error: messageText(attempt.error) })) : null,
            attempt.toolArgs ? h(RawText, { text: attempt.toolArgs }) : null,
            attempt.text ? h(RawText, { text: attempt.text }) : null))))))
          : h('p', { className: 'pj-muted' }, t('detail.rawOnlyLatest')))
    }
    const trace = Array.isArray(item.trace) ? item.trace : []
    const changes = (record.changes || []).filter(change => change.stage === item.id)
    const rolls = (record.rolls || []).filter(roll => roll.stage === item.id)
    const results = stage.results || {}
    return h('div', { className: 'pj-detail' },
      h(Collapsible, { title: t('detail.trace', { n: trace.length }), defaultOpen: true }, () => h('ol', { className: 'pj-trace' },
        trace.map((step, index) => h('li', { key: index }, h('code', null, step.type || '?'), ' ', step.label ? step.label + ' ' : '', h('span', { className: 'pj-muted' }, step.at))))),
      Object.keys(results).length ? h(Collapsible, { title: t('detail.results'), defaultOpen: true }, () => h('div', null,
        Object.entries(results).map(([key, value]) => h('p', { key, className: 'pj-kv' }, h('span', { className: 'pj-kv-key' }, key), '：', resultText(value))))) : null,
      rolls.length ? h(Collapsible, { title: t('detail.rolls'), defaultOpen: true }, () => h('div', null,
        rolls.map((roll, index) => h(RollLine, { key: index, roll })))) : null,
      h(Collapsible, { title: t('detail.changes'), defaultOpen: true }, () => changes.length
        ? h('ul', { className: 'pj-changes' }, changes.map((change, index) => h('li', { key: index, className: 'pj-change' },
          h('span', { className: 'pj-change-path' }, String(change.path || '').replace(/^mvu\./, '')),
          h('span', { className: 'pj-change-value' }, change.op + ' ' + valueText(change.before) + ' → ' + valueText(change.after)))))
        : h('p', { className: 'pj-muted' }, t('detail.noChanges'))))
  }

  return { RecordsTab, RecordBody }
}
