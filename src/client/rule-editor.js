// 規則編輯器（介面.md §8.4）：用宿主的 openOverlay 開成一層浮層。
// - 左側原文：純文字框加行號；有錯誤、警告的行，行號標錯誤色、警告色。
// - 停止打字約 0.3 秒後在瀏覽器重跑載入檢查（core/rule-text.js），環境來自查詢 editor-context，和寫作流程同一份。
// - 右側分頁：JSON 樹（唯讀，點節點跳到原文）、錯誤（錯誤在前、警告在後，點一條跳到那一行）、
//   預覽、試跑（tryrun.js，M8b）。從規則區按「試跑」打開時直接停在試跑分頁。
// - 試跑的編號和「這次編輯期間不再詢問」記在編輯器裡；關掉編輯器時送 tryrun/stop 丟掉試跑結果。
// - 套用：有錯誤時停用；卡片在編輯期間被改過時三選一（重新讀取／先存成草稿／取消）。
// - 關閉（✕ 或 Esc）：有還沒存的修改時三選一（存草稿／丟棄／取消）。
// - 浮層寬度（視窗寬度 − 32px）不到 720px 時改成一排分頁（原文、樹、錯誤、預覽、試跑），存草稿和套用固定在底部；原文分頁頂端提示一次可以請工作台 Agent 改。
import { t, messageText } from './strings.js'
import { checkRuleText, formatRuleText } from '../../lib/core/rule-text.js'
import { nodeOfPath } from '../../lib/core/json-locate.js'
import { starterText } from '../../lib/core/starters.js'
import { ruleTextTooLong } from '../../lib/core/drafts.js'
import { createTryrunViews } from './tryrun.js'

const CHECK_DELAY = 300
const NARROW = 720
const HINT_KEY = 'dsh-tavern-prejudge:editor-narrow-hint'

/** 每一行開頭的字元位置。 */
export function lineStarts(text) {
  const starts = [0]
  for (let index = 0; index < text.length; index++) if (text[index] === '\n') starts.push(index + 1)
  return starts
}

/** 字元位置 → { line, col }（都從 1 開始）。 */
export function cursorOf(text, offset) {
  const before = text.slice(0, Math.max(0, offset))
  const line = (before.match(/\n/g) || []).length + 1
  return { line, col: offset - (before.lastIndexOf('\n') + 1) + 1 }
}

/** 每一行標記：錯誤優先於警告。回傳 Map 行號 → 'error'|'warn'。 */
export function lineMarks(check) {
  const marks = new Map()
  if (!check) return marks
  for (const item of check.warnings) if (item.line) marks.set(item.line, 'warn')
  for (const item of check.errors) if (item.line) marks.set(item.line, 'error')
  return marks
}

/** 樹節點的標籤：鍵名、陣列項有 id／type 時帶上（例如「[0] route · fuzzy」）、容器的項數、基本值的內容。 */
export function treeLabel(node, text) {
  const key = node.key === null ? t('editor.errors.root') : typeof node.key === 'number' ? '[' + node.key + ']' : node.key
  if (node.kind === 'object' || node.kind === 'array') {
    let extra = ''
    if (node.kind === 'object' && typeof node.key === 'number') {
      const pick = name => {
        const child = node.children.find(item => item.key === name && item.kind === 'string')
        return child ? text.slice(child.start + 1, child.end - 1) : null
      }
      extra = [pick('id'), pick('type')].filter(Boolean).join(' · ')
    }
    return { key, extra, count: node.children.length, value: null }
  }
  const raw = text.slice(node.start, node.end)
  return { key, extra: '', count: null, value: raw.length > 60 ? raw.slice(0, 60) + '…' : raw }
}

/** 搜尋樹：回傳要顯示的路徑集合（符合的節點和它們的上層）；query 空白時回傳 null（全部顯示）。 */
export function treeMatches(root, query, text) {
  const needle = String(query || '').trim().toLowerCase()
  if (!needle || !root) return null
  const keep = new Set()
  const walk = (node, chain) => {
    const label = treeLabel(node, text)
    const hit = String(label.key).toLowerCase().includes(needle) || (label.value !== null && text.slice(node.start, node.end).toLowerCase().includes(needle))
    if (hit) { keep.add(node.path); for (const path of chain) keep.add(path) }
    for (const child of node.children || []) walk(child, [...chain, node.path])
  }
  walk(root, [])
  return keep
}

export function createRuleEditor(React, { ui, store, parts, records }) {
  const h = React.createElement
  const { Button, Tag, Notice, Frame, confirm } = ui
  const trial = createTryrunViews(React, { ui, store, parts, records })

  const errorText = error => messageText((error && error.message) || String(error))
  // 比對的是後端原本的訊息（還沒照介面語言轉）
  const isConflict = error => !!error && (error.code === 'PJ_CARD_CHANGED' || /卡片在編輯期間被改過了/.test(String(error.message || '')))

  /**
   * 打開編輯器：start 是 active（生效中的規則）、draft（草稿）、starter（建立規則，starter 是起點 id）；
   * tab 是一開始停在哪個右側分頁（規則區的「試跑」傳 tryrun）。
   */
  function open({ gameId, scope, start = 'active', starter = 'blank', tab = null }) {
    if (!ui.tavernUi || typeof ui.tavernUi.openOverlay !== 'function') return null
    return ui.tavernUi.openOverlay({ gameId, dismissible: false, render: ({ close }) => h(Editor, { gameId, scope, start, starter, close, initialTab: tab }) })
  }

  function Tree({ root, text, marks, onPick }) {
    const [query, setQuery] = React.useState('')
    // 第一層預設展開、更深的預設收合；toggled 記使用者點過的節點（點一下就和預設相反）
    const [toggled, setToggled] = React.useState(() => new Set())
    if (!root) return h('p', { className: 'pj-muted' }, t('editor.tree.empty'))
    const matches = treeMatches(root, query, text)
    const toggle = path => setToggled(current => { const next = new Set(current); if (next.has(path)) next.delete(path); else next.add(path); return next })
    const row = (node, depth) => {
      if (matches && !matches.has(node.path)) return null
      const label = treeLabel(node, text)
      const container = node.children && node.children.length > 0
      const expanded = container && (matches ? true : (depth === 0) !== toggled.has(node.path))
      const mark = marks.get(node.path)
      return h('li', { key: node.path || '(root)' },
        h('div', { className: 'pj-jtree-row' + (mark ? ' pj-tone-' + mark : ''), style: { paddingLeft: (depth * 14) + 'px' } },
          container
            ? h('button', { type: 'button', className: 'pj-jtree-caret', 'aria-expanded': expanded, 'aria-label': label.key, onClick: () => toggle(node.path) }, expanded ? '▾' : '▸')
            : h('span', { className: 'pj-jtree-caret', 'aria-hidden': true }),
          h('button', { type: 'button', className: 'pj-jtree-node', onClick: () => onPick(node) },
            mark ? h('span', { className: 'pj-jtree-mark' }, mark === 'error' ? '✖ ' : '⚠ ') : null,
            h('span', { className: 'pj-jtree-key' }, label.key),
            label.extra ? h('span', { className: 'pj-muted' }, ' ' + label.extra) : null,
            label.count !== null ? h('span', { className: 'pj-muted' }, '（' + label.count + '）') : null,
            label.value !== null ? h('span', { className: 'pj-jtree-value' }, label.value) : null)),
        expanded ? h('ul', { className: 'pj-jtree-list' }, node.children.map(child => row(child, depth + 1))) : null)
    }
    const list = h('ul', { className: 'pj-jtree-list pj-jtree-root' }, (root.children || []).map(child => row(child, 0)))
    return h('div', { className: 'pj-jtree' },
      h('input', { type: 'search', className: 'pj-search-input pj-jtree-search', 'aria-label': t('editor.tree.search'), placeholder: '🔍 ' + t('editor.tree.search'), value: query, onChange: event => setQuery(event.target.value) }),
      matches && !matches.size ? h('p', { className: 'pj-muted' }, t('editor.tree.noMatch')) : list)
  }

  function Problems({ check, onLine }) {
    if (!check) return h(Frame, { state: 'loading' })
    const items = [...check.errors.map(item => ({ ...item, tone: 'error' })), ...check.warnings.map(item => ({ ...item, tone: 'warn' }))]
    if (!items.length) return h('p', { className: 'pj-muted' }, t('editor.errors.none'))
    return h('ul', { className: 'pj-problems' }, items.map((item, index) => h('li', { key: index, className: 'pj-problem pj-tone-' + item.tone },
      h('button', { type: 'button', className: 'pj-problem-btn', onClick: () => onLine(item.line, item.path) },
        h('span', { className: 'pj-problem-path' }, (item.tone === 'error' ? '✖ ' : '⚠ ') + (item.path || t('editor.errors.root'))),
        h('span', { className: 'pj-problem-msg' }, messageText(item.message)),
        item.line ? h('span', { className: 'pj-muted pj-problem-line' }, t('editor.errors.line', { line: item.line })) : null))))
  }

  function Editor({ gameId, scope, start, starter, close: closeOverlay, initialTab }) {
    const [load, setLoad] = React.useState({ state: 'loading' })
    const [text, setText] = React.useState('')
    const [baseline, setBaseline] = React.useState(null)
    const [lastAction, setLastAction] = React.useState('same')
    const [fromDraft, setFromDraft] = React.useState(start === 'draft')
    const [revision, setRevision] = React.useState(null)
    const [base, setBase] = React.useState(null) // 這份內容從哪一版規則改來的（規則雜湊）；null = 舊草稿沒有記
    const [check, setCheck] = React.useState(null)
    const [checking, setChecking] = React.useState(true)
    const [good, setGood] = React.useState(null) // 最後一次解析成功的 { root, text, nodes }
    const [cursor, setCursor] = React.useState({ line: 1, col: 1 })
    const [tab, setTab] = React.useState(initialTab || 'tree')
    // 試跑：這次編輯期間的試跑編號、「不再詢問」；關掉編輯器就丟掉
    const [trialId, setTrialIdState] = React.useState(null)
    const trialIdRef = React.useRef(null)
    const setTrialId = id => { trialIdRef.current = id; setTrialIdState(id) }
    const [noAsk, setNoAsk] = React.useState(false)
    const close = () => {
      const id = trialIdRef.current
      if (id) store.action('tryrun/stop', { gameId, id }).catch(() => {})
      closeOverlay()
    }
    const [split, setSplit] = React.useState(55)
    const [expanded, setExpanded] = React.useState(false)
    const [narrow, setNarrow] = React.useState(false)
    const [message, setMessage] = React.useState(null) // { tone, text }
    const [busy, setBusy] = React.useState(false)
    const [hint, setHint] = React.useState(false)
    const area = React.useRef(null)
    const gutter = React.useRef(null)
    const rootRef = React.useRef(null)
    const bodyRef = React.useRef(null)
    const pendingJump = React.useRef(null)

    const loadAll = async () => {
      setLoad({ state: 'loading' })
      try {
        const [rule, context, draft] = await Promise.all([
          store.fetch('rule', { gameId, scope }),
          store.fetch('editor-context', { gameId }),
          start === 'draft' ? store.fetch('draft', { gameId, scope }) : Promise.resolve(null),
        ])
        let initial
        if (start === 'draft' && draft) initial = draft.text
        else if (start === 'starter') initial = starterText(starter) || starterText('blank')
        else initial = rule.text || starterText('blank')
        setText(initial)
        setBaseline(start === 'starter' ? null : initial)
        setLastAction(start === 'draft' && draft ? 'draft' : 'same')
        setFromDraft(start === 'draft' && !!draft)
        setRevision(rule.revision ?? null)
        setBase(start === 'draft' && draft ? draft.base ?? null : rule.hash ?? null)
        setLoad({ state: 'ready', rule, env: context.env })
      } catch (error) {
        setLoad({ state: 'error', message: errorText(error) })
      }
    }
    React.useEffect(() => { loadAll() }, [])

    // 停止打字約 0.3 秒後重跑載入檢查
    React.useEffect(() => {
      if (load.state !== 'ready') return undefined
      setChecking(true)
      const timer = setTimeout(() => {
        const result = checkRuleText(text, load.env, scope)
        setCheck(result)
        setChecking(false)
        if (result.root) setGood({ root: result.root, nodes: result.nodes, text })
      }, CHECK_DELAY)
      return () => clearTimeout(timer)
    }, [text, load.state])

    // 寬度：浮層放不下 720px 時改成窄版。看視窗寬度（浮層寬度 = 視窗寬度 − 32px），不看浮層本身，免得切換後寬度又變、來回跳
    React.useEffect(() => {
      if (typeof window === 'undefined') return undefined
      const measure = () => setNarrow(window.innerWidth - 32 < NARROW)
      measure()
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }, [])
    // 窄版預設停在原文分頁；回到寬版時原文在左邊，右側改回 JSON 樹
    React.useEffect(() => {
      if (!narrow) { if (tab === 'source') setTab('tree'); return }
      if (!initialTab) setTab('source')
      try { if (typeof localStorage !== 'undefined' && !localStorage.getItem(HINT_KEY)) { setHint(true); localStorage.setItem(HINT_KEY, '1') } } catch (error) { /* 不能存就算了 */ }
    }, [narrow])

    // 跳到原文某一段：窄版先切到原文分頁，畫好後再選取
    React.useEffect(() => {
      const jump = pendingJump.current
      const node = area.current
      if (!jump || !node) return
      pendingJump.current = null
      node.focus()
      node.setSelectionRange(jump.start, jump.end)
      const lineHeight = parseFloat(typeof getComputedStyle === 'function' ? getComputedStyle(node).lineHeight : '') || 20
      node.scrollTop = Math.max(0, (jump.line - 3) * lineHeight)
      setCursor(cursorOf(text, jump.start))
    })
    const [, force] = React.useState(0)
    const jumpTo = (start, end, line) => {
      pendingJump.current = { start, end, line }
      if (narrow) setTab('source')
      force(value => value + 1)
    }
    const jumpLine = line => {
      if (!line) return
      const starts = lineStarts(text)
      const begin = starts[line - 1] ?? 0
      const end = (starts[line] ?? text.length + 1) - 1
      jumpTo(begin, Math.max(begin, end), line)
    }
    const jumpNode = node => {
      // 樹可能是上一次解析的結果：原文變了就只跳行
      if (good && good.text === text) jumpTo(node.start, node.end, node.line)
      else jumpLine(node.line)
    }

    const dirty = baseline === null || text !== baseline
    const stateTag = dirty ? 'dirty' : lastAction
    const rule = load.rule
    const errors = check ? check.errors.length : 0
    const warnings = check ? check.warnings.length : 0
    const canApply = !!check && !checking && check.ok && !busy && !(scope === 'card' && rule && !rule.writable)

    const saveDraft = async () => {
      if (ruleTextTooLong(text)) { setMessage({ tone: 'error', text: t('editor.tooLongDraft') }); return false }
      setBusy(true)
      try {
        await store.action('rule/save-draft', { gameId, scope, text, ...(base === null ? {} : { base }) })
        setBaseline(text)
        setLastAction('draft')
        setFromDraft(true)
        setMessage({ tone: 'info', text: t('editor.draftSaved') })
        return true
      } catch (error) {
        setMessage({ tone: 'error', text: errorText(error) })
        return false
      } finally { setBusy(false) }
    }

    const apply = async () => {
      if (!canApply) return
      if (ruleTextTooLong(text)) { setMessage({ tone: 'error', text: t('editor.tooLongApply') }); return }
      setBusy(true)
      try {
        const result = await store.action('rule/apply', { gameId, scope, text, revision })
        if (result && Number.isSafeInteger(result.revision)) setRevision(result.revision)
        if (result && typeof result.hash === 'string') { setBase(result.hash); setLoad(current => ({ ...current, rule: { ...current.rule, hash: result.hash } })) }
        setBaseline(text)
        setLastAction('applied')
        setFromDraft(false)
        setMessage({ tone: 'info', text: t('editor.applied') })
      } catch (error) {
        if (scope === 'card' && isConflict(error)) {
          setBusy(false)
          const { value } = await confirm({ gameId, title: t('editor.conflictTitle'), body: t('editor.conflictBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'draft', label: t('editor.conflictDraft') }, { value: 'reload', label: t('editor.conflictReload'), danger: true }] })
          if (value === 'reload') await loadAllActive()
          else if (value === 'draft') await saveDraft()
          return
        }
        setMessage({ tone: 'error', text: errorText(error) })
      } finally { setBusy(false) }
    }

    // 重新讀取：丟掉這裡的修改，換成卡片現在的規則
    const loadAllActive = async () => {
      try {
        const fresh = await store.fetch('rule', { gameId, scope })
        const next = fresh.text || starterText('blank')
        setText(next)
        setBaseline(next)
        setLastAction('same')
        setFromDraft(false)
        setRevision(fresh.revision ?? null)
        setBase(fresh.hash ?? null)
        setLoad(current => ({ ...current, rule: fresh }))
        setMessage(null)
      } catch (error) { setMessage({ tone: 'error', text: errorText(error) }) }
    }

    const format = () => {
      if (!check || check.syntax) { setMessage({ tone: 'error', text: t('editor.formatFail') }); return }
      setText(formatRuleText(check.value))
    }

    const requestClose = async () => {
      if (load.state !== 'ready' || !dirty) { close(); return }
      const { value } = await confirm({ gameId, title: t('editor.closeTitle'), body: t('editor.closeBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'discard', label: t('editor.closeDiscard'), danger: true }, { value: 'draft', label: t('editor.closeDraft'), primary: true }] })
      if (value === 'discard') close()
      else if (value === 'draft' && await saveDraft()) close()
    }
    const closeRef = React.useRef(requestClose)
    closeRef.current = requestClose
    React.useEffect(() => {
      if (typeof document === 'undefined') return undefined
      const onKey = event => {
        if (event.key !== 'Escape') return
        // 確認框開著時由確認框處理
        if (document.querySelector('.pj-confirm')) return
        event.preventDefault()
        closeRef.current()
      }
      document.addEventListener('keydown', onKey)
      return () => document.removeEventListener('keydown', onKey)
    }, [])

    // 拖動分隔線
    const startDrag = event => {
      const body = bodyRef.current
      if (!body) return
      event.preventDefault()
      const rect = body.getBoundingClientRect()
      const move = moveEvent => {
        const x = (moveEvent.touches ? moveEvent.touches[0].clientX : moveEvent.clientX) - rect.left
        setSplit(Math.min(80, Math.max(20, (x / rect.width) * 100)))
      }
      const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); document.removeEventListener('touchmove', move); document.removeEventListener('touchend', up) }
      document.addEventListener('mousemove', move)
      document.addEventListener('mouseup', up)
      document.addEventListener('touchmove', move)
      document.addEventListener('touchend', up)
    }

    const created = start === 'starter' && !(rule && rule.declared) && lastAction !== 'applied'
    const titleKey = created ? (scope === 'card' ? 'editor.title.createCard' : 'editor.title.createGame') : (scope === 'card' ? 'editor.title.card' : 'editor.title.game')
    const title = t(titleKey) + (fromDraft ? t('editor.title.draft') : '') + (rule && rule.cardName ? ' · ' + rule.cardName : '')

    const head = h('div', { className: 'pj-editor-head' },
      h('h2', { className: 'pj-overlay-title' }, title),
      load.state === 'ready' ? h(Tag, { tone: stateTag === 'dirty' ? 'warn' : stateTag === 'applied' ? 'ok' : 'muted' }, t('editor.state.' + stateTag)) : null,
      h(Button, { kind: 'icon', onClick: requestClose, 'aria-label': t('editor.close'), title: t('editor.close') }, '✕'))

    if (load.state !== 'ready') {
      return h('div', { className: 'pj-root pj-overlay pj-editor', role: 'dialog', 'aria-label': title, ref: rootRef },
        head,
        h('div', { className: 'pj-overlay-body' }, load.state === 'loading'
          ? h(Frame, { state: 'loading' })
          : h(Frame, { state: 'error', message: t('editor.loadFail', { message: load.message }), onRetry: loadAll })))
    }

    const marks = lineMarks(check)
    const lineCount = lineStarts(text).length
    const treeMarks = new Map()
    if (check && good) {
      for (const item of check.warnings) { const node = nodeOfPath(good.nodes, item.path); if (node) treeMarks.set(node.path, 'warn') }
      for (const item of check.errors) { const node = nodeOfPath(good.nodes, item.path); if (node) treeMarks.set(node.path, 'error') }
    }

    const source = h('div', { className: 'pj-editor-source' },
      narrow && hint ? h(Notice, { tone: 'info' }, t('editor.narrowHint')) : null,
      h('div', { className: 'pj-editor-code' },
        h('div', { className: 'pj-editor-gutter', ref: gutter, 'aria-hidden': true },
          Array.from({ length: lineCount }, (_, index) => {
            const mark = marks.get(index + 1)
            return h('div', { key: index, className: 'pj-editor-ln' + (mark ? ' pj-tone-' + mark : '') }, (mark === 'error' ? '✖' : '') + (index + 1))
          })),
        h('textarea', {
          ref: area, className: 'pj-editor-text', value: text, spellCheck: false, wrap: 'off', 'aria-label': t('editor.tab.source'),
          onChange: event => { setText(event.target.value); setCursor(cursorOf(event.target.value, event.target.selectionStart)) },
          onSelect: event => setCursor(cursorOf(event.target.value, event.target.selectionStart)),
          onScroll: event => { if (gutter.current) gutter.current.scrollTop = event.target.scrollTop },
          onKeyDown: event => {
            // Tab 鍵插兩個空白，不跳出文字框
            if (event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return
            event.preventDefault()
            const node = event.target
            const begin = node.selectionStart
            const next = text.slice(0, begin) + '  ' + text.slice(node.selectionEnd)
            setText(next)
            pendingJump.current = { start: begin + 2, end: begin + 2, line: cursorOf(next, begin).line }
          },
        })))

    const treeView = h('div', { className: 'pj-editor-pane' },
      check && check.syntax && good ? h(Notice, { tone: 'warn' }, t('editor.tree.stale')) : null,
      h(Tree, { root: good ? good.root : null, text: good ? good.text : text, marks: treeMarks, onPick: jumpNode }))
    const problems = h('div', { className: 'pj-editor-pane' }, h(Problems, { check, onLine: line => jumpLine(line) }))
    const goodValue = check && check.value !== undefined && !check.syntax ? check.value : null
    const ok = !!check && !checking && check.ok
    const session = { trialId, setTrialId, trialIdRef, noAsk, setNoAsk }
    const previewView = h('div', { className: 'pj-editor-pane' }, h(trial.PreviewTab, { gameId, scope, text, value: goodValue, ok, trialId }))
    const tryrunView = h('div', { className: 'pj-editor-pane' }, h(trial.TryrunTab, { gameId, scope, text, value: goodValue, ok, session }))

    const tabs = (narrow ? ['source'] : []).concat(['tree', 'errors', 'preview', 'tryrun'])
    const tabBar = h('div', { className: 'pj-editor-tabs', role: 'tablist' },
      tabs.map(value => h('button', {
        key: value, type: 'button', role: 'tab', 'aria-selected': tab === value,
        className: 'pj-editor-tab' + (tab === value ? ' pj-on' : ''),
        onClick: () => setTab(value),
      }, value === 'errors' ? t('editor.tab.errorsCount', { n: errors + warnings }) : t('editor.tab.' + value))),
      narrow ? null : h(Button, { kind: 'small', onClick: () => setExpanded(!expanded) }, expanded ? t('editor.shrink') : t('editor.expand')))
    // 試跑分頁一直掛著（切走再切回來，作答到一半的內容還在），只是不顯示
    const pane = h(React.Fragment, null,
      tab === 'source' ? source : tab === 'tree' ? treeView : tab === 'errors' ? problems : tab === 'preview' ? previewView : null,
      h('div', { className: 'pj-editor-keep', hidden: tab !== 'tryrun' }, tryrunView))

    const applyButton = h(Button, { kind: 'primary', onClick: apply, disabled: !canApply, title: !canApply && errors ? t('editor.applyBlocked', { n: errors }) : undefined }, t('editor.apply'))
    const draftButton = h(Button, { onClick: saveDraft, disabled: busy }, t('editor.saveDraft'))
    const notices = h(React.Fragment, null,
      scope === 'card' && rule.usesCopy ? h(Notice, { tone: 'info' }, t('editor.copyNote')) : null,
      rule.busy ? h(Notice, { tone: 'info' }, t('editor.busy')) : null,
      base !== null && typeof rule.hash === 'string' && base !== rule.hash ? h(Notice, { tone: 'warn', action: h(Button, { kind: 'small', onClick: () => setBase(rule.hash) }, t('editor.draftStaleOk')) }, t('editor.draftStale')) : null,
      message ? h(Notice, { tone: message.tone === 'error' ? 'error' : 'info' }, message.text) : null)
    const counts = t('editor.status.counts', { errors, warnings })
    const status = h('div', { className: 'pj-editor-status' },
      narrow ? null : h('span', null, t('editor.status.pos', cursor)),
      narrow
        ? h('button', { type: 'button', className: 'pj-btn-link pj-editor-counts', onClick: () => setTab('errors') }, counts)
        : h('span', { className: 'pj-editor-counts' }, counts),
      narrow ? null : h('span', { className: 'pj-muted' }, checking ? t('editor.status.checking') : t('editor.status.done')))

    return h('div', { className: 'pj-root pj-overlay pj-editor' + (narrow ? ' pj-editor-narrow' : ''), role: 'dialog', 'aria-label': title, ref: rootRef },
      head,
      h('div', { className: 'pj-editor-toolbar' },
        h(Button, { kind: 'small', onClick: format }, t('editor.format')),
        narrow ? null : h('span', { className: 'pj-actions' }, draftButton, applyButton)),
      notices,
      narrow
        ? h('div', { className: 'pj-editor-body pj-editor-single', ref: bodyRef }, tabBar, pane)
        : h('div', { className: 'pj-editor-body', ref: bodyRef },
          expanded ? null : h('div', { className: 'pj-editor-left', style: { flexBasis: split + '%' } }, source),
          expanded ? null : h('div', { className: 'pj-editor-split', role: 'separator', 'aria-orientation': 'vertical', onMouseDown: startDrag, onTouchStart: startDrag }),
          h('div', { className: 'pj-editor-right' }, tabBar, pane)),
      status,
      narrow ? h('div', { className: 'pj-editor-foot' }, draftButton, applyButton) : null)
  }

  return { open }
}
