// 規則編輯器右側的「預覽」「試跑」分頁（介面.md §8.4.2、§8.4.3，設計.md §10.2）。
// - 預覽：選一份材料、大綱模板或 frontstage，宿主端用編輯器裡的原文渲染（查詢 tryrun/preview）。
//   變量用本局目前的值；階段結果用這次編輯期間最近一次試跑的結果，沒有就顯示佔位。
// - 試跑：玩家輸入、模糊判定（手動作答／呼叫模型）、也跑潤飾、指定骰子結果；
//   動作 tryrun/start 開跑，進度從 pj-tryrun 推來，再查 tryrun 拿完整狀態；手動作答時暫停等 tryrun/answer。
//   呼叫模型或潤飾要花額度：按「試跑」時確認，可勾「這次編輯期間不再詢問」（關掉編輯器後恢復詢問）。
//   結果：裁定（紀錄 › 裁定的畫面，暗骰一律顯示）、寫作材料（normal／fallback）、提示詞（結構樹）。
import { t, num, messageText } from './strings.js'
import { turnText } from './parts.js'
import { diceSteps, previewTargets } from '../../lib/core/tryrun.js'

/** 預覽下拉的選項。 */
export function previewOptions(declaration) {
  return previewTargets(declaration).map(item => ({
    value: item.id,
    label: item.kind === 'material' ? t('tryrun.preview.material', { name: item.name, from: item.from || '?' })
      : item.kind === 'outline' ? t(item.custom ? 'tryrun.preview.outline' : 'tryrun.preview.outlineDefault')
        : t('tryrun.preview.frontstage', { which: item.name }),
    target: item,
  }))
}

/** 一題的預設作答（介面 §8.4.3：每題預先填好 default）。列舉題沒寫 fields 時用一行一項的文字。 */
export function initialAnswer(question) {
  const value = question.default
  if (question.type === 'multi') return Array.isArray(value) ? value.slice() : []
  if (question.type === 'list') {
    if (question.fields) return Array.isArray(value) ? value.map(item => ({ ...item })) : []
    return Array.isArray(value) ? value.join('\n') : ''
  }
  if (question.type === 'fill') return typeof value === 'string' ? value : ''
  if (question.type === 'number') return typeof value === 'number' ? String(value) : ''
  return value === undefined ? null : value
}

/** 預設答案的顯示文字：選項題用選項的文字。 */
export function defaultText(question) {
  const value = question.default
  if (value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)) return null
  const label = id => (question.options && Object.prototype.hasOwnProperty.call(question.options, id) ? String(question.options[id]) : String(id))
  if (question.type === 'single') return label(value)
  if (question.type === 'multi' && Array.isArray(value)) return value.map(label).join('、')
  if (question.type === 'number') return String(value)
  if (question.type === 'list' && Array.isArray(value)) return value.map(item => (typeof item === 'string' ? item : JSON.stringify(item))).join('、')
  return typeof value === 'string' ? value : JSON.stringify(value)
}

/** 畫面上的作答 → 送給宿主的答案。 */
export function answerValue(question, value) {
  // 數字題沒改預填的內容：直接送原本的預設值（1e-7 這種寫成文字會不合法）
  if (question.type === 'number' && typeof question.default === 'number' && value === initialAnswer(question)) return question.default
  if (question.type === 'list' && !question.fields) return String(value || '').split('\n').map(line => line.trim()).filter(Boolean)
  return value
}

export function createTryrunViews(React, { ui, store, parts, records }) {
  const h = React.createElement
  const { Button, Notice, Frame, Dropdown, Segmented, RawText, Spinner, confirm } = ui
  const errorText = error => messageText((error && error.message) || String(error))

  /** 預覽分頁。value：最後一次解析成功的聲明；ok：原文目前沒有錯誤。 */
  function PreviewTab({ gameId, scope, text, value, ok, trialId }) {
    const options = previewOptions(value)
    const [picked, setPicked] = React.useState(null)
    const [read, setRead] = React.useState({ state: 'idle' })
    const current = options.find(item => item.value === picked) || options[0] || null
    React.useEffect(() => {
      if (!current || !ok) return undefined
      let alive = true
      setRead(previous => ({ ...previous, state: 'loading' }))
      const timer = setTimeout(async () => {
        try {
          const data = await store.fetch('tryrun/preview', { gameId, scope, text, target: current.target, id: trialId || null })
          if (alive) setRead({ state: 'ready', data })
        } catch (error) {
          if (alive) setRead({ state: 'error', message: errorText(error) })
        }
      }, 500)
      return () => { alive = false; clearTimeout(timer) }
    }, [current ? current.value : null, text, ok, trialId])

    if (!options.length) return h('p', { className: 'pj-muted' }, t('tryrun.preview.none'))
    const data = read.data
    return h('div', { className: 'pj-tryrun' },
      h('div', { className: 'pj-tryrun-row' },
        h('span', null, t('tryrun.preview.pick')),
        h(Dropdown, { label: t('tryrun.preview.pick'), value: current.value, options, onChange: setPicked })),
      !ok ? h(Notice, { tone: 'warn' }, t('tryrun.preview.blocked')) : null,
      data ? h('p', { className: 'pj-muted' }, [
        data.variablesFrom === 'trial' ? t('tryrun.state.afterTrial') : data.variablesTurn ? t('tryrun.state.turn', { turn: turnText(data.variablesFloor, data.variablesTurn) }) : t('tryrun.state.noTurn'),
        data.usedTrial ? t('tryrun.preview.fromTrial') : t('tryrun.preview.noTrial'),
        data.masked ? t('tryrun.preview.masked') : null,
      ].filter(Boolean).join(' · ')) : null,
      read.state === 'loading' && !data ? h(Frame, { state: 'loading' }) : null,
      read.state === 'error' ? h(Notice, { tone: 'error' }, read.message) : null,
      data && data.ok === false ? h(Notice, { tone: 'error' }, t('tryrun.preview.failed', { message: messageText(data.error.message) })) : null,
      data && data.ok ? h('div', { className: 'pj-tryrun-box' }, data.text ? h(RawText, { text: data.text, mono: false }) : h('p', { className: 'pj-muted' }, t('tryrun.preview.empty'))) : null,
      data && data.notes && data.notes.length ? h('ul', { className: 'pj-notes' }, data.notes.map((note, index) => h('li', { key: index }, '⚠ ' + messageText(note)))) : null)
  }

  /** 一題的作答控件（介面 §8.4.3）。 */
  function Answer({ question, value, onChange }) {
    const options = Object.entries(question.options || {}).map(([id, label]) => ({ value: id, label: String(label) }))
    if (question.type === 'single') {
      const list = question.allowNone ? [{ value: '', label: t('tryrun.answer.none') }, ...options] : options
      const current = value === null ? '' : value
      return list.length <= 6
        ? h(Segmented, { label: question.ask, value: current, options: list, onChange: next => onChange(next === '' ? null : next) })
        : h('div', { className: 'pj-tryrun-radios', role: 'radiogroup', 'aria-label': question.ask }, list.map(item => h('label', { key: item.value, className: 'pj-check' },
          h('input', { type: 'radio', name: question.qid, checked: current === item.value, onChange: () => onChange(item.value === '' ? null : item.value) }), h('span', null, item.label))))
    }
    if (question.type === 'multi') {
      const set = new Set(Array.isArray(value) ? value : [])
      return h('div', { className: 'pj-tryrun-checks' }, options.map(item => h('label', { key: item.value, className: 'pj-check' },
        h('input', { type: 'checkbox', checked: set.has(item.value), onChange: event => { const next = new Set(set); if (event.target.checked) next.add(item.value); else next.delete(item.value); onChange([...next]) } }),
        h('span', null, item.label))))
    }
    if (question.type === 'fill') {
      return h('input', { className: 'pj-input', type: 'text', value: value || '', maxLength: question.max || undefined, 'aria-label': question.ask, onChange: event => onChange(event.target.value) })
    }
    if (question.type === 'number') {
      const range = { min: question.min, max: question.max }
      return h('div', null,
        h('input', { className: 'pj-input', type: 'text', inputMode: 'decimal', value: value === null || value === undefined ? '' : String(value), 'aria-label': question.ask, onChange: event => onChange(event.target.value) }),
        h('p', { className: 'pj-muted' }, t(question.integer ? 'tryrun.answer.integer' : 'tryrun.answer.decimal', range) + (question.allowNone ? t('tryrun.answer.numberNone') : '')))
    }
    if (question.type === 'list' && !question.fields) {
      return h('textarea', { className: 'pj-textarea', rows: 3, value: value || '', placeholder: t('tryrun.answer.listHint'), 'aria-label': question.ask, onChange: event => onChange(event.target.value) })
    }
    // 列舉題有 fields：可新增、刪除列，每列依 fields 作答，列數受 max 限制
    const rows = Array.isArray(value) ? value : []
    const fields = Object.entries(question.fields || {})
    const blank = () => Object.fromEntries(fields.map(([name, spec]) => [name, spec.type === 'multi' ? [] : spec.type === 'fill' || spec.type === 'number' ? '' : null]))
    const setRow = (index, row) => onChange(rows.map((item, at) => (at === index ? row : item)))
    return h('div', { className: 'pj-tryrun-rows' },
      rows.map((row, index) => h('div', { key: index, className: 'pj-tryrun-listrow' },
        fields.map(([name, spec]) => h('div', { key: name, className: 'pj-tryrun-field' },
          h('span', { className: 'pj-muted' }, name),
          h(Answer, { question: { qid: question.qid + ':' + index + ':' + name, ask: name, type: spec.type, options: spec.options || null, allowNone: spec.allowNone, min: spec.min, max: spec.max, integer: spec.integer }, value: row[name], onChange: next => setRow(index, { ...row, [name]: next }) }))),
        h(Button, { kind: 'small', onClick: () => onChange(rows.filter((item, at) => at !== index)) }, t('tryrun.answer.removeRow')))),
      rows.length < (question.max || 5) ? h(Button, { kind: 'small', onClick: () => onChange([...rows, blank()]) }, t('tryrun.answer.addRow')) : null)
  }

  function Questions({ pending, onSubmit, onDefaults, busy }) {
    const [values, setValues] = React.useState(() => Object.fromEntries(pending.questions.map(question => [question.qid, initialAnswer(question)])))
    return h('div', { className: 'pj-tryrun-questions' },
      pending.questions.map(question => h('div', { key: question.qid, className: 'pj-card pj-tryrun-question' },
        h('div', { className: 'pj-card-head' }, h('span', { className: 'pj-stage-title' }, question.qid), h('span', { className: 'pj-muted' }, t('tryrun.type.' + question.type))),
        h('p', null, question.ask),
        h(Answer, { question, value: values[question.qid], onChange: next => setValues(current => ({ ...current, [question.qid]: next })) }),
        h('p', { className: 'pj-muted' }, t('tryrun.answer.default', { value: defaultText(question) ?? t('tryrun.answer.empty') })))),
      h('div', { className: 'pj-actions pj-tryrun-actions' },
        h(Button, { onClick: onDefaults, disabled: busy }, t('tryrun.useDefaults')),
        h(Button, { kind: 'primary', disabled: busy, onClick: () => onSubmit(Object.fromEntries(pending.questions.map(question => [question.qid, answerValue(question, values[question.qid])]))) }, t('tryrun.continue'))))
  }

  /**
   * 試跑分頁。value：最後一次解析成功的聲明；ok：原文目前沒有錯誤。
   * session：編輯器層的狀態 { trialId, setTrialId, noAsk, setNoAsk }（關掉編輯器就沒了）。
   */
  function TryrunTab({ gameId, scope, text, value, ok, session }) {
    const [setup, setSetup] = React.useState({ input: null, mode: 'manual', polish: false, dice: {} })
    const [context, setContext] = React.useState(null)
    const [run, setRun] = React.useState(null)
    const [message, setMessage] = React.useState(null)
    const [busy, setBusy] = React.useState(false)
    const [resultTab, setResultTab] = React.useState('ruling')
    const [frontTab, setFrontTab] = React.useState('normal')
    const [request, setRequest] = React.useState('writer')
    const [showDice, setShowDice] = React.useState(false)
    const id = session.trialId

    React.useEffect(() => {
      let alive = true
      store.fetch('tryrun/context', { gameId }).then(data => {
        if (!alive) return
        setContext(data)
        setSetup(current => (current.input === null ? { ...current, input: data.defaultInput || '' } : current))
      }).catch(error => { if (alive) setMessage({ tone: 'error', text: errorText(error) }) })
      return () => { alive = false }
    }, [])

    const refresh = async which => {
      if (!which) return
      try { setRun(await store.fetch('tryrun', { gameId, id: which })) } catch (error) { setMessage({ tone: 'error', text: errorText(error) }) }
    }
    React.useEffect(() => {
      if (id) refresh(id)
      return store.subscribeTryrun(gameId, data => { if (data && data.id === session.trialIdRef.current) refresh(data.id) })
    }, [id])

    const steps = diceSteps(value)
    const costly = setup.mode === 'model' || setup.polish

    const startRun = async () => {
      if (!ok) return
      if (costly && !session.noAsk) {
        const { value: choice, checked } = await confirm({ gameId, title: t('tryrun.costTitle'), body: t('tryrun.costBody'), checkbox: { label: t('tryrun.costNoAsk') }, actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'go', label: t('tryrun.start'), primary: true }] })
        if (choice !== 'go') return
        if (checked) session.setNoAsk(true)
      }
      setBusy(true)
      setMessage(null)
      try {
        const started = await store.action('tryrun/start', { gameId, scope, text, input: setup.input || '', mode: setup.mode, polish: setup.polish, dice: setup.dice })
        session.setTrialId(started.id)
        setResultTab('ruling')
      } catch (error) {
        setMessage({ tone: 'error', text: errorText(error) })
      } finally { setBusy(false) }
    }
    const stop = async () => {
      if (!id) return
      try { await store.action('tryrun/stop', { gameId, id }) } catch (error) { /* 停不掉就算了 */ }
      session.setTrialId(null)
      setRun(null)
    }
    const answer = async answers => {
      setBusy(true)
      try { await store.action('tryrun/answer', { gameId, id, answers }) } catch (error) { setMessage({ tone: 'error', text: errorText(error) }) } finally { setBusy(false) }
    }

    const live = run && run.id === id ? run : null
    const stateLine = live && (live.state === 'running' || live.state === 'paused')
      ? h('div', { className: 'pj-tryrun-row pj-tryrun-head' },
        h('span', null, live.state === 'paused' && live.pending
          ? t('tryrun.paused', { index: live.pending.index + 1, count: live.pending.count, id: live.pending.label || live.pending.stage })
          : live.stage ? t('tryrun.running', { index: live.stage.index + 1, count: live.stage.count, id: live.stage.label || live.stage.id, type: t('records.type.' + (live.stage.type === 'fuzzy' ? 'fuzzy' : 'program')) }) : t('tryrun.starting')),
        live.state === 'running' ? h(Spinner) : null,
        h(Button, { kind: 'small', onClick: stop }, t('tryrun.stop')))
      : null

    // ---- 試跑前（以及跑完後可以改設定再跑一次） ----
    const form = h('div', { className: 'pj-tryrun-form' },
      h('label', { className: 'pj-tryrun-label' }, t('tryrun.input')),
      h('textarea', { className: 'pj-textarea', rows: 3, value: setup.input || '', 'aria-label': t('tryrun.input'), onChange: event => setSetup({ ...setup, input: event.target.value }) }),
      h('div', { className: 'pj-tryrun-row' }, h('span', { className: 'pj-tryrun-label' }, t('tryrun.judge')),
        h(Segmented, { label: t('tryrun.judge'), value: setup.mode, options: [{ value: 'manual', label: t('tryrun.mode.manual') }, { value: 'model', label: t('tryrun.mode.model') }], onChange: mode => setSetup({ ...setup, mode }) })),
      h('label', { className: 'pj-check' }, h('input', { type: 'checkbox', checked: setup.polish, onChange: event => setSetup({ ...setup, polish: event.target.checked }) }), h('span', null, t('tryrun.polish'))),
      steps.length ? h('div', { className: 'pj-tryrun-dice' },
        h('button', { type: 'button', className: 'pj-btn-link', 'aria-expanded': showDice, onClick: () => setShowDice(!showDice) }, (showDice ? '▾ ' : '▸ ') + t('tryrun.dice', { n: steps.length })),
        showDice ? steps.map(step => h('div', { key: step.key, className: 'pj-tryrun-dicerow' },
          h('code', null, step.at), h('span', null, step.label ? step.label + ' · ' : '', step.name + ' ', h('code', null, step.dice)),
          h('input', { className: 'pj-input pj-tryrun-num', type: 'number', inputMode: 'numeric', value: setup.dice[step.key] ?? '', min: step.target === 'natural' || step.target === 'pick' ? 1 : undefined, max: step.target === 'natural' ? step.faces : undefined, placeholder: t('tryrun.diceRandom'), 'aria-label': step.name, onChange: event => setSetup({ ...setup, dice: { ...setup.dice, [step.key]: event.target.value } }) }),
          step.type !== 'roll' ? h('span', { className: 'pj-muted' }, t('tryrun.dice.' + step.target, { faces: step.faces })) : null,
          step.loop ? h('span', { className: 'pj-muted' }, t('tryrun.diceLoop')) : null)) : null) : null,
      h('p', { className: 'pj-muted' }, context ? (context.variablesTurn ? t('tryrun.state.turn', { turn: turnText(context.variablesFloor, context.variablesTurn) }) : t('tryrun.state.noTurn')) + ' · ' + t('tryrun.state.limits') : t('tryrun.state.loading')),
      h('div', { className: 'pj-actions pj-tryrun-actions' },
        h(Button, { kind: 'primary', onClick: startRun, disabled: !ok || busy || !!(live && (live.state === 'running' || live.state === 'paused')), title: !ok ? t('tryrun.blocked') : undefined }, live && live.state === 'done' ? t('tryrun.again') : t('tryrun.start'))))

    let body = null
    if (live && live.state === 'paused' && live.pending) body = h(Questions, { key: live.pending.stage + ':' + live.pending.index, pending: live.pending, busy, onSubmit: answer, onDefaults: () => answer({}) })
    else if (live && live.state === 'error') body = h(Notice, { tone: 'error' }, t('tryrun.failed', { message: live.error ? messageText(live.error.message) : '' }))
    else if (live && live.state === 'done' && live.result) body = h(Result, { gameId, run: live, resultTab, setResultTab, frontTab, setFrontTab, request, setRequest })

    return h('div', { className: 'pj-tryrun' },
      !ok ? h(Notice, { tone: 'warn' }, t('tryrun.blocked')) : null,
      message ? h(Notice, { tone: message.tone === 'error' ? 'error' : 'info' }, message.text) : null,
      stateLine,
      live && (live.state === 'running' || live.state === 'paused') ? null : form,
      body)
  }

  function Result({ gameId, run, resultTab, setResultTab, frontTab, setFrontTab, request, setRequest }) {
    const result = run.result
    // 裁定紀錄裡已有的提醒不再列一次
    const shown = new Set(Array.isArray(result.record.notes) ? result.record.notes : [])
    const extraNotes = (result.notes || []).filter(note => !shown.has(note))
    const head = h('p', { className: 'pj-tryrun-head' }, t('tryrun.done', { seconds: Math.round((run.ms || 0) / 100) / 10, calls: num(result.calls) }))
    const tabs = h(Segmented, { label: t('tryrun.result'), value: resultTab, options: [{ value: 'ruling', label: t('tryrun.tab.ruling') }, { value: 'material', label: t('tryrun.tab.material') }, { value: 'prompt', label: t('tryrun.tab.prompt') }], onChange: setResultTab })
    let content
    if (resultTab === 'ruling') {
      content = h(records.RecordBody, { gameId, record: result.record, raw: result.raw, summary: null, input: run.input, running: null, turn: result.record.turn })
    } else if (resultTab === 'material') {
      const text = frontTab === 'fallback' ? result.fallback : result.normal
      content = h('div', null,
        h(Segmented, { label: t('tryrun.tab.material'), value: frontTab, options: [{ value: 'normal', label: 'normal' }, { value: 'fallback', label: 'fallback' }], onChange: setFrontTab }),
        frontTab === 'normal' && result.normal === null ? h(Notice, { tone: 'warn' }, t('tryrun.noNormal')) : null,
        text ? h('div', { className: 'pj-tryrun-box' }, h(RawText, { text, mono: false })) : h('p', { className: 'pj-muted' }, t('tryrun.preview.empty')))
    } else {
      const list = result.requests && Array.isArray(result.requests.list) ? result.requests.list : []
      const current = list.find(item => item.id === request) || list[0]
      content = current
        ? h('div', { className: 'pj-prompt' },
          h('div', { className: 'pj-prompt-head' }, h('span', null, t('prompt.request') + '：'),
            h(Dropdown, { label: t('prompt.request'), value: current.id, options: list.map(item => ({ value: item.id, label: messageText(item.label), hint: num(item.chars) })), onChange: setRequest })),
          h('p', { className: 'pj-muted' }, t('prompt.total', { chars: num(current.chars) }) + (current.model ? ' · ' + current.model : '')),
          current.id === 'writer' ? h(Notice, { tone: 'info' }, t('tryrun.promptNote')) : null,
          h('div', { className: 'pj-tree' }, current.tree.map(node => h(parts.PromptNode, { key: node.id, node }))))
        : h('p', { className: 'pj-muted' }, t('tryrun.noPrompt'))
    }
    return h('div', { className: 'pj-tryrun-result' },
      head, tabs,
      extraNotes.length ? h('ul', { className: 'pj-notes' }, extraNotes.map((note, index) => h('li', { key: index }, '⚠ ' + messageText(note)))) : null,
      content)
  }

  return { PreviewTab, TryrunTab }
}
