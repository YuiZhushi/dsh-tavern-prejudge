// 設定分頁（介面.md §7.3、§8.2、§8.3.3）：本局（B2）、卡片（B3）、插件（B4）都用同一個分層設定表單，參數是「編輯哪一層」。
// 存法照 §2.4：開關、下拉、分段選擇一改就存；數字在離開輸入框或按 Enter 時存；多行文字逐框 [取消] [儲存]。
// 規則區（上半部）在 rules-area.js（介面 §8.3，M8a）；這裡是下半部的分層設定表單。

import { t, num, ownText, messageText } from './strings.js'
import { FIELDS, TEXT_GROUPS, layerLabel, shownField, fieldOnLayer, groupsFor, valueAt, layerHas, sourceAt, overriddenBy, countSet, matches, sectionFields, presetFields, builtinAt, textLabel, modelKey, modelFromKey, parseNumber } from './settings-fields.js'
import { knownPlugin, defaultAllowed } from '../../lib/core/known-plugins.js'

/** 放行表一個對象實際的結果（設計 §9.2）：allow／block。 */
export function allowResult(value, target, plugin) {
  return value === 'allow' || value === 'block' ? value : defaultAllowed(target, plugin) ? 'allow' : 'block'
}

/** 規則狀態行的文字（介面 §8.3）。check 是 status 的 cardCheck／copyCheck。 */
export function checkLine(check) {
  if (!check) return t('set.rules.noDeclaration')
  if (!check.ok) return t('set.rules.errors', { n: check.errors.length })
  return t('set.rules.ok') + (check.warnings.length ? t('set.rules.warnings', { n: check.warnings.length }) : '')
}

/**
 * 打到一半的內容。開始打字時記住底下的值：存之前底下已經換成別的值（卡片在別處改過），
 * changed() 回 true 一次，提醒過後再存就照玩家的意思蓋過去。
 */
export function useDraft(React, value) {
  const [draft, setState] = React.useState(null)
  const base = React.useRef(null)
  if (draft !== null && draft === value) base.current = value
  const setDraft = next => {
    if (draft === null || next === null) base.current = value
    setState(next)
  }
  const changed = () => {
    if (draft === null || base.current === value) return false
    base.current = value
    return true
  }
  return { draft, setDraft, changed }
}

export function createSettings(React, { ui, store, hooks, rulesArea }) {
  const h = React.createElement
  const { Button, Tag, Notice, Dropdown, Frame, Collapsible, confirm, MoreMenu } = ui
  const { useQuery, useLanguage } = hooks
  const components = ui.components || {}

  function Switch({ label, checked, onChange, disabled }) {
    if (components.Switch) return h(components.Switch, { label, checked: !!checked, onChange, disabled })
    return h('label', { className: 'pj-switch' },
      h('input', { type: 'checkbox', role: 'switch', 'aria-label': label, checked: !!checked, disabled, onChange: event => onChange(event.target.checked) }),
      h('span', { className: 'pj-switch-track', 'aria-hidden': true }))
  }

  // 設定列的分段選擇：用自己的（ui.Segmented），宿主的不帶樣式（介面 §3.1）
  function Choice({ label, value, options, onChange, disabled }) {
    return h(ui.Segmented, { label, value, options, onChange, size: 'mini', disabled })
  }

  // 搜尋框（介面 §3.1）：宿主的 SearchBox 本身不帶樣式，外觀由 pj-search 補
  function Search({ value, onChange }) {
    const icon = h('svg', { className: 'pj-search-icon', viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true },
      h('circle', { cx: 7, cy: 7, r: 4.5, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }),
      h('path', { d: 'M10.4 10.4 13.5 13.5', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))
    const input = components.SearchBox
      ? h(components.SearchBox, { bare: true, label: t('set.search'), inputClassName: 'pj-search-input', value, onChange })
      : h('input', { type: 'search', className: 'pj-search-input', 'aria-label': t('set.search'), placeholder: t('set.search'), value, onChange: event => onChange(event.target.value) })
    return h('label', { className: 'pj-search' }, icon, input)
  }

  // ---- 一列設定 ----

  /** 設定列的外框（介面 §8.2.2）：標籤、來源、控件、說明、清除這一層、被上層蓋掉的提示、錯誤。 */
  function Row({ field, ctx, children, wide, valueText }) {
    const { layer, data, errors, onClear, onGoto, disabled } = ctx
    const here = layerHas(data.layers[layer].values, field.path)
    const source = sourceAt(data.sources, field.path)
    const over = overriddenBy(layer, source, here)
    const error = errors[field.path]
    return h('div', { className: 'pj-set-row' + (wide ? ' pj-set-wide' : '') + (here ? '' : ' pj-set-inherited') + (error ? ' pj-set-error' : ''), 'data-path': field.path },
      h('div', { className: 'pj-set-label' },
        h('span', { className: 'pj-set-name' }, field.label),
        here ? h(Tag, { tone: 'accent' }, layerLabel(layer)) : h('span', { className: 'pj-muted pj-set-from' }, t('set.from', { layer: layerLabel(source) }))),
      h('div', { className: 'pj-set-control' }, children),
      field.hint ? h('p', { className: 'pj-muted pj-set-hint' }, field.hint) : null,
      over ? h('p', { className: 'pj-set-over' }, t('set.overridden', { layer: layerLabel(over), value: valueText ? valueText(valueAt(data.value, field.path)) : '' }), ' ',
        h(Button, { kind: 'link', onClick: () => onGoto(over) }, t('set.goto', { layer: layerLabel(over) }))) : null,
      error ? h('p', { className: 'pj-set-message', role: 'alert' }, messageText(error.message), ' ', h(Button, { kind: 'link', onClick: error.retry }, t('common.retry'))) : null,
      here && !disabled ? h('div', { className: 'pj-set-foot' }, h(Button, { kind: 'link', onClick: () => onClear(field.path) }, '↺ ' + t('set.clear'))) : null)
  }

  /** 顯示用的值：這一層有設用這一層的，沒有用合併結果（淡色）。 */
  function shown(ctx, field) {
    const values = ctx.data.layers[ctx.layer].values
    return layerHas(values, field.path) ? valueAt(values, field.path) : valueAt(ctx.data.value, field.path)
  }

  function SwitchRow({ field, ctx }) {
    const value = shown(ctx, field)
    const off = field.disabledWhen && valueAt(ctx.data.value, field.disabledWhen.path) === field.disabledWhen.value
    return h(Row, { field, ctx, valueText: v => (v ? t('set.on') : t('set.off')) },
      h(Switch, { label: field.label, checked: value === true, disabled: ctx.disabled || off, onChange: next => ctx.onSave(field.path, next) }))
  }

  function ChoiceRow({ field, ctx }) {
    const text = value => t(field.optionKey + value)
    return h(Row, { field, ctx, valueText: text },
      h(Choice, { label: field.label, value: shown(ctx, field), disabled: ctx.disabled, options: field.options.map(value => ({ value, label: text(value) })), onChange: next => ctx.onSave(field.path, next) }))
  }

  function NumberRow({ field, ctx }) {
    const value = shown(ctx, field)
    const { draft, setDraft, changed } = useDraft(React, value)
    const [problem, setProblem] = React.useState('')
    const off = ctx.disabled || (field.disabledWhen && valueAt(ctx.data.value, field.disabledWhen.path) === field.disabledWhen.value)
    const commit = text => {
      const parsed = parseNumber(text, field)
      if (!parsed.ok) { setProblem(parsed.message); return }
      setProblem('')
      const conflict = changed()
      setDraft(null)
      if (parsed.value !== value) ctx.onSave(field.path, parsed.value, conflict)
    }
    const step = delta => {
      const base = typeof value === 'number' ? value : field.min
      const next = Math.min(field.max, Math.max(field.min, Math.round((base + delta) * 10) / 10))
      if (next !== value) ctx.onSave(field.path, next)
    }
    return h(Row, { field, ctx, valueText: v => num(v) + (field.unit ? ' ' + field.unit : '') },
      h('div', { className: 'pj-number' },
        h(Button, { kind: 'small', disabled: off, 'aria-label': t('set.minus'), onClick: () => step(-field.step) }, '−'),
        h('input', {
          type: 'text', inputMode: 'decimal', className: 'pj-input pj-number-input', 'aria-label': field.label, disabled: off,
          value: draft !== null ? draft : String(value ?? ''),
          onChange: event => setDraft(event.target.value),
          onBlur: () => { if (draft !== null) commit(draft) },
          onKeyDown: event => { if (event.key === 'Enter') { event.preventDefault(); commit(event.target.value) } if (event.key === 'Escape') { setDraft(null); setProblem('') } },
        }),
        h(Button, { kind: 'small', disabled: off, 'aria-label': t('set.plus'), onClick: () => step(field.step) }, '＋'),
        field.unit ? h('span', { className: 'pj-muted' }, field.unit) : null),
      problem ? h('p', { className: 'pj-set-message', role: 'alert' }, problem) : null,
      h('p', { className: 'pj-muted pj-set-hint' }, t('set.range', { min: num(field.min), max: num(field.max) })))
  }

  function TextRow({ field, ctx }) {
    const value = String(shown(ctx, field) ?? '')
    const here = layerHas(ctx.data.layers[ctx.layer].values, field.path)
    const { draft, setDraft, changed } = useDraft(React, value)
    const [open, setOpen] = React.useState(here)
    const editing = draft !== null
    const firstLine = value.split('\n')[0]
    return h(Row, { field, ctx, wide: true, valueText: v => '「' + String(v || '').split('\n')[0].slice(0, 24) + '…」' },
      !open && !editing
        ? h('button', { type: 'button', className: 'pj-set-preview', disabled: ctx.disabled, onClick: () => setOpen(true) }, '「' + firstLine + (value.includes('\n') ? '…' : '') + '」')
        : h('div', { className: 'pj-set-text' },
          field.multiline
            ? h('textarea', { className: 'pj-textarea', 'aria-label': field.label, disabled: ctx.disabled, rows: Math.min(12, Math.max(3, value.split('\n').length + 1)), value: editing ? draft : value, onChange: event => setDraft(event.target.value) })
            : h('input', { type: 'text', className: 'pj-input', 'aria-label': field.label, disabled: ctx.disabled, value: editing ? draft : value, onChange: event => setDraft(event.target.value) }),
          h('p', { className: 'pj-muted pj-set-hint' }, t('set.chars', { n: num((editing ? draft : value).length) }) + (field.cache ? ' · ' + t('set.cache.' + field.cache) : '')),
          editing ? h('div', { className: 'pj-set-actions' },
            h(Button, { kind: 'small', onClick: () => { setDraft(null); ctx.onDismiss(field.path) } }, t('common.cancel')),
            h(Button, { kind: 'primary', disabled: draft === value, onClick: async () => { if (await ctx.onSave(field.path, draft, changed())) setDraft(null) } }, t('common.save'))) : null))
  }

  function ModelRow({ field, ctx }) {
    const value = shown(ctx, field)
    const models = ctx.data.models || {}
    const current = field.follow === 'foreground' ? models.foreground : models.background
    const followLabel = t(field.follow === 'foreground' ? 'set.model.followForeground' : 'set.model.followBackground')
      + (models.inGame && current && current.model ? t('set.model.current', { model: current.model }) : '')
    const options = [{ value: '', label: followLabel }]
    for (const group of models.catalog || []) {
      for (const model of group.models) options.push({ value: group.provider + '\u0000' + model.id, label: model.name, hint: group.providerName })
    }
    const key = modelKey(value)
    if (key && !options.some(item => item.value === key)) options.push({ value: key, label: value.model, hint: t('set.model.missing') })
    // 推理強度（設計 §9.1）：選了模型才查這個模型能選哪些；換模型時清掉（modelFromKey 只帶 provider、model）
    const reasoning = useQuery('model/reasoning', key ? { provider: value.provider, model: value.model } : {}, !!key)
    const efforts = reasoning.data && Array.isArray(reasoning.data.efforts) ? reasoning.data.efforts : []
    const effort = (value && value.reasoningEffort) || ''
    const effortOptions = [{ value: '', label: key ? t('set.effort.default') : t('set.effort.follow') }]
    if (effort && !efforts.some(item => item.id === effort)) effortOptions.push({ value: effort, label: effort, hint: t('set.model.missing') })
    for (const item of efforts) effortOptions.push({ value: item.id, label: item.name, hint: item.id === 'high' ? t('set.effort.recommended') : undefined })
    const effortNote = !key ? null
      : reasoning.error ? t('set.effort.error', { message: reasoning.error })
        : reasoning.data && !reasoning.data.available ? t('set.effort.unavailable')
          : reasoning.data && !efforts.length ? t('set.effort.none') : null
    const saveEffort = next => ctx.onSave(field.path, { provider: value.provider, model: value.model, ...(next ? { reasoningEffort: next } : {}) })
    const effortText = id => { const found = efforts.find(item => item.id === id); return found ? found.name : id }
    return h(Row, { field, ctx, valueText: v => (v && v.model ? v.model + (v.reasoningEffort ? ' · ' + effortText(v.reasoningEffort) : '') : followLabel) },
      h('div', { className: 'pj-set-model' },
        h(Dropdown, { label: field.label, value: key, options, disabled: ctx.disabled, onChange: next => ctx.onSave(field.path, modelFromKey(next)) }),
        h(Dropdown, { label: t('set.effort.label', { name: field.label }), value: effort, options: effortOptions, disabled: ctx.disabled || !key || !efforts.length, onChange: saveEffort })),
      effortNote ? h('p', { className: 'pj-muted pj-set-hint' }, effortNote) : null,
      models.inGame ? null : h('p', { className: 'pj-muted pj-set-hint' }, t('set.model.outside')))
  }

  function PresetRow({ field, ctx }) {
    const entry = field.entry
    const here = layerHas(ctx.data.layers[ctx.layer].values, field.path)
    const override = valueAt(ctx.data.value, field.path)
    const value = typeof override === 'boolean' ? override : entry.enabled
    const shownValue = here ? valueAt(ctx.data.layers[ctx.layer].values, field.path) : value
    if (entry.ejs) {
      return h('div', { className: 'pj-set-row pj-set-inherited' },
        h('div', { className: 'pj-set-label' }, h('span', { className: 'pj-set-name' }, entry.name)),
        h('p', { className: 'pj-muted' }, '— ' + t('set.preset.ejs')))
    }
    return h(Row, { field: { ...field, hint: entry.volatile ? '⚠ ' + t('set.preset.volatile') : null }, ctx, valueText: v => (v ? t('set.on') : t('set.off')) },
      h(Switch, { label: entry.name, checked: shownValue === true, disabled: ctx.disabled, onChange: next => ctx.onSave(field.path, next) }))
  }

  // ---- 區塊 ----

  // 搜尋或篩選開始時自動展開，之後點標題照樣收得起來（介面 §8.2.1）
  function useAutoOpen(forceOpen) {
    const [open, setOpen] = React.useState(!!forceOpen)
    React.useEffect(() => { if (forceOpen) setOpen(true) }, [forceOpen])
    return [open, setOpen]
  }

  function Group({ group, title, count, alerts, adjusted, forceOpen, layer, children }) {
    const [open, setOpen] = useAutoOpen(forceOpen)
    const isOpen = open
    const info = [count ? t('set.count', { layer: layerLabel(layer), n: count }) : '', alerts ? '⚠ ' + alerts : '', adjusted ? t('set.limits.adjusted') : '', group && group.advanced ? t('set.advanced') : ''].filter(Boolean).join(' · ')
    return h('section', { className: 'pj-set-group' + (isOpen ? ' pj-open' : '') },
      h('button', { type: 'button', className: 'pj-collapsible-head', 'aria-expanded': isOpen, onClick: () => setOpen(!open) },
        h('span', { className: 'pj-caret', 'aria-hidden': true }, isOpen ? '▾' : '▸'),
        h('span', { className: 'pj-collapsible-title' }, title),
        info ? h('span', { className: 'pj-collapsible-info' }, info) : null),
      isOpen ? h('div', { className: 'pj-collapsible-body' }, children) : null)
  }

  function fieldRow(source, ctx) {
    const field = shownField(source)
    const key = field.path
    if (field.kind === 'choice') return h(ChoiceRow, { key, field, ctx })
    if (field.kind === 'switch') return h(SwitchRow, { key, field, ctx })
    if (field.kind === 'number') return h(NumberRow, { key, field, ctx })
    if (field.kind === 'text') return h(TextRow, { key, field, ctx })
    if (field.kind === 'model') return h(ModelRow, { key, field, ctx })
    if (field.kind === 'preset') return h(PresetRow, { key, field, ctx })
    return null
  }

  /** 外部插件（放行表，介面 §8.2.3）：一個插件一張卡片。 */
  function SectionsGroup({ ctx, plugins, fields }) {
    const values = ctx.data.layers[ctx.layer].values
    const materials = ctx.data.pluginMaterials || []
    const others = plugins.filter(plugin => !knownPlugin(plugin)).length
    return h('div', { className: 'pj-set-plugins' },
      h('p', { className: 'pj-muted' }, others ? t('set.sections.found', { n: others }) : t('set.sections.none')),
      ctx.sectionsSaved ? h('p', { className: 'pj-set-hint', role: 'status' }, t('set.sections.applied')) : null,
      plugins.map(plugin => {
        const own = fields.filter(field => field.plugin === plugin)
        const used = materials.filter(item => item.plugin === plugin)
        const known = knownPlugin(plugin)
        return h('div', { key: plugin, className: 'pj-set-plugin' },
          h('div', { className: 'pj-set-plugin-head' }, known ? h('span', { className: 'pj-set-name' }, ownText(known.name)) : null, h('span', { className: 'pj-mono' + (known ? ' pj-muted' : '') }, plugin)),
          known && known.note ? h('p', { className: 'pj-muted pj-set-hint' }, ownText(known.note)) : null,
          own.map(field => {
            const here = valueAt(values, field.path)
            const source = sourceAt(ctx.data.sources, field.path)
            if (field.kind === 'placement') {
              const value = valueAt(ctx.data.value, field.path) || 'external'
              return h('div', { key: field.path, className: 'pj-set-allow' },
                h('span', { className: 'pj-set-name' }, t('set.sections.placement')),
                h(Choice, { label: t('set.sections.placement'), value: here || value, disabled: ctx.disabled, options: [{ value: 'external', label: t('set.sections.external') }, { value: 'preset', label: t('set.sections.preset') }], onChange: next => ctx.onSave(field.path, next) }),
                here ? h(Button, { kind: 'link', onClick: () => ctx.onClear(field.path) }, '↺') : null)
            }
            const result = allowResult(valueAt(ctx.data.value, field.path), field.target, plugin)
            const playerBlock = field.target === 'judge' && result === 'block' && source === ctx.layer && ctx.layer !== 'card' && used.length
            return h(React.Fragment, { key: field.path },
              h('div', { className: 'pj-set-allow' },
                h('span', { className: 'pj-set-name' }, t('set.sections.' + field.target)),
                h(Choice, {
                  label: plugin + ' ' + t('set.sections.' + field.target), value: here || 'follow', disabled: ctx.disabled,
                  options: [{ value: 'follow', label: t('set.sections.follow') }, { value: 'allow', label: t('set.sections.allow') }, { value: 'block', label: t('set.sections.block') }],
                  onChange: next => (next === 'follow' ? ctx.onClear(field.path) : ctx.onSave(field.path, next)),
                }),
                h('span', { className: 'pj-muted' }, '→ ' + t('set.sections.' + result) + ' · ' + (source === 'builtin' ? layerLabel('builtin') : t('set.from', { layer: layerLabel(source) })))),
              playerBlock ? h('p', { className: 'pj-set-over' }, '⚠ ' + t('set.sections.playerBlock', { names: used.map(item => '『' + item.name + '』').join('') })) : null,
              ctx.errors[field.path] ? h('p', { className: 'pj-set-message', role: 'alert' }, messageText(ctx.errors[field.path].message), ' ', h(Button, { kind: 'link', onClick: ctx.errors[field.path].retry }, t('common.retry'))) : null)
          }))
      }))
  }

  /** 分層設定表單（介面 §8.2）。layer：user／card／game。 */
  function SettingsForm({ gameId, layer, onGoto, focus }) {
    const args = gameId ? { gameId } : {}
    const read = useQuery('settings', args)
    const [query, setQuery] = React.useState(focus ? textLabel(focus) : '')
    const [mine, setMine] = React.useState(false)
    const [errors, setErrors] = React.useState({})
    const [cardChanged, setCardChanged] = React.useState(false)
    const [saved, setSaved] = React.useState(false)
    const [sectionsSaved, setSectionsSaved] = React.useState(false)
    if (read.loading && !read.data) return h(Frame, { state: 'loading' })
    if (read.error && !read.data) return h(Frame, { state: 'error', message: read.error, onRetry: read.reload })
    const data = read.data
    if (!data || !data.layers[layer]) return h(Frame, { state: 'inactive', message: t('set.outside') })
    const info = data.layers[layer]
    const cardBlocked = layer === 'card' && (!info.declared || !info.writable)
    const disabled = !!info.readOnly || cardBlocked

    const dismiss = path => setErrors(previous => { const next = { ...previous }; delete next[path]; return next })
    // changed：打字途中這一欄在別處改過；先不存，讓玩家決定要不要蓋過去
    const run = async (path, body, changed = false) => {
      setSaved(false)
      setSectionsSaved(false)
      if (changed) {
        setErrors(previous => ({ ...previous, [path]: { message: t('set.fieldChanged'), retry: () => run(path, body) } }))
        return false
      }
      try {
        await store.action('settings/set', { layer, path, ...(gameId ? { gameId } : {}), ...(layer === 'card' ? { revision: info.revision } : {}), ...body })
        dismiss(path)
        setSaved(true)
        if (/^(allowSections|sectionPlacement)\./.test(path)) setSectionsSaved(true)
        await store.reload('settings', args)
        return true
      } catch (error) {
        if (error && error.code === 'PJ_CARD_CHANGED') setCardChanged(true)
        else setErrors(previous => ({ ...previous, [path]: { message: (error && error.message) || String(error), retry: () => run(path, body) } }))
        return false
      }
    }
    const ctx = { layer, data, errors, disabled, sectionsSaved, onGoto: target => onGoto && onGoto(target), onDismiss: dismiss, onSave: (path, value, changed) => run(path, { value }, changed), onClear: path => run(path, { clear: true }) }

    const filter = field => fieldOnLayer(field, layer) && matches(field, query, field.cache ? [t('set.cache.' + field.cache)] : []) && (!mine || layerHas(info.values, field.path))
    const forceOpen = !!query.trim() || mine
    const plugins = data.plugins || []
    const groups = groupsFor(layer).map(group => {
      if (group.id === 'sections') {
        const fields = sectionFields(plugins).filter(filter)
        if ((query.trim() || mine) && !fields.length) return null
        const alerts = layer === 'card' ? 0 : (data.pluginMaterials || []).filter(item => allowResult(valueAt(data.value, 'allowSections.judge.' + item.plugin), 'judge', item.plugin) === 'block' && sourceAt(data.sources, 'allowSections.judge.' + item.plugin) === layer).length
        return h(Group, { key: group.id, layer, group, title: ownText(group.title), count: countSet(info.values, fields), alerts, forceOpen }, h(SectionsGroup, { ctx, plugins: plugins.filter(plugin => fields.some(field => field.plugin === plugin)), fields }))
      }
      if (group.id === 'writing') {
        const preset = data.preset
        const fields = preset && preset.bound ? presetFields(preset.entries).filter(filter) : []
        if ((query.trim() || mine) && !fields.length) return null
        return h(Group, { key: group.id, layer, group, title: ownText(group.title), count: countSet(info.values, fields), forceOpen },
          !preset || !preset.bound ? h('p', { className: 'pj-muted' }, t('set.preset.none')) : h(React.Fragment, null,
            h('p', { className: 'pj-muted' }, t('set.preset.bound', { name: preset.name || '—' })),
            preset.error ? h(Notice, { tone: 'warn' }, messageText(preset.error)) : null,
            ['middle', 'back'].map(phase => {
              const rows = fields.filter(field => field.entry.phase === phase)
              return rows.length ? h('div', { key: phase, className: 'pj-set-sub' }, h('div', { className: 'pj-set-subtitle' }, phase), rows.map(field => fieldRow(field, ctx))) : null
            })))
      }
      const fields = FIELDS.filter(field => field.group === group.id).filter(filter)
      if (!fields.length) return null
      if (group.id === 'texts') {
        return h(Group, { key: group.id, layer, group, title: ownText(group.title), count: countSet(info.values, fields), forceOpen },
          TEXT_GROUPS.map(sub => {
            const rows = fields.filter(field => field.textGroup === sub.id)
            if (!rows.length) return null
            return h(SubGroup, { key: sub.id, layer, title: ownText(sub.title), advanced: sub.advanced, count: countSet(info.values, rows), forceOpen }, rows.map(field => fieldRow(field, ctx)))
          }))
      }
      const adjusted = group.id === 'limits' && fields.some(field => valueAt(data.value, field.path) !== builtinAt(field.path))
      return h(Group, { key: group.id, layer, group, title: ownText(group.title), count: countSet(info.values, fields), adjusted, forceOpen },
        group.id === 'limits' ? h(Notice, { tone: 'warn' }, t('set.limits.warning')) : null,
        group.id === 'history' ? h('p', { className: 'pj-muted' }, t('set.history.order')) : null,
        fields.map(field => fieldRow(field, ctx)))
    }).filter(Boolean)

    return h('div', { className: 'pj-set' },
      h('div', { className: 'pj-set-head' },
        h('div', { className: 'pj-set-title' }, t('set.title.' + layer)),
        h('p', { className: 'pj-muted' }, t('set.intro.' + layer))),
      data.busy ? h(Notice, { tone: 'info' }, t('set.busy')) : null,
      cardChanged ? h(Notice, { tone: 'warn', action: h(Button, { kind: 'small', onClick: async () => { setCardChanged(false); await read.reload() } }, t('set.reload')) }, t('set.cardChanged')) : null,
      info.readOnly ? h(Notice, { tone: 'warn' }, t('set.readOnly')) : null,
      layer === 'card' && !info.declared ? h(Frame, { state: 'inactive', message: t('set.card.noDeclaration') }) : null,
      layer === 'card' && info.declared && !info.writable ? h(Notice, { tone: 'warn' }, t('set.card.notLibrary')) : null,
      layer === 'card' && info.declared && info.writable && !info.used ? h(Notice, { tone: 'warn' }, t('set.card.unused')) : null,
      layer === 'card' && cardBlocked ? null : h(React.Fragment, null,
        h('div', { className: 'pj-set-tools' },
          h(Search, { value: query, onChange: setQuery }),
          h('label', { className: 'pj-set-mine' }, h(Switch, { label: t('set.mine'), checked: mine, onChange: setMine }), h('span', null, t('set.mine')))),
        saved ? h('p', { className: 'pj-muted pj-set-saved', role: 'status' }, t('set.saved')) : null,
        groups.length ? groups : h(Frame, { state: 'empty', message: mine ? t('set.mineEmpty') : t('set.searchEmpty') })))
  }

  function SubGroup({ title, advanced, count, forceOpen, layer, children }) {
    const [open, setOpen] = useAutoOpen(forceOpen)
    const isOpen = open
    const info = [count ? t('set.count', { layer: layerLabel(layer), n: count }) : '', advanced ? t('set.advanced') : ''].filter(Boolean).join(' · ')
    return h('div', { className: 'pj-set-sub' + (isOpen ? ' pj-open' : '') },
      h('button', { type: 'button', className: 'pj-collapsible-head', 'aria-expanded': isOpen, onClick: () => setOpen(!open) },
        h('span', { className: 'pj-caret', 'aria-hidden': true }, isOpen ? '▾' : '▸'),
        h('span', { className: 'pj-collapsible-title' }, title),
        info ? h('span', { className: 'pj-collapsible-info' }, info) : null),
      isOpen ? h('div', { className: 'pj-collapsible-body' }, children) : null)
  }

  /** B2 本局。 */
  function GameTab({ gameId, onGoto, focus }) {
    return h('div', { className: 'pj-set-page' },
      h(rulesArea.GameRules, { gameId }),
      h(SettingsForm, { gameId, layer: 'game', onGoto, focus }))
  }

  /** B3 卡片。 */
  function CardTab({ gameId, onGoto, focus }) {
    return h('div', { className: 'pj-set-page' },
      h(rulesArea.CardRules, { gameId, onGoto }),
      h(SettingsForm, { gameId, layer: 'card', onGoto, focus }))
  }

  /** B4 插件：最上面設為預設正文生成器／切回酒館原生，再來是插件層的設定表單。 */
  function PluginTab({ gameId, onGoto, focus }) {
    useLanguage()
    const read = useQuery('settings', gameId ? { gameId } : {})
    const [busy, setBusy] = React.useState(false)
    const [message, setMessage] = React.useState('')
    const defaults = read.data && read.data.defaults
    const change = async active => {
      setBusy(true)
      setMessage('')
      try { await store.action('defaults/set', { active, ...(gameId ? { gameId } : {}) }); await store.reload('settings', gameId ? { gameId } : {}) } catch (error) { setMessage(messageText((error && error.message) || String(error))) } finally { setBusy(false) }
    }
    const canUse = !!(defaults && defaults.available)
    // ⋯ › 複製診斷資訊（M9a，介面 §8.2.4）：插件與宿主接口版本、這局最近事件；不含正文、提示詞、輸入
    const copyDiagnostics = async () => {
      setMessage('')
      try {
        const result = await store.action('diagnostics', gameId ? { gameId } : {})
        if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.writeText) { setMessage(t('set.copy.noClipboard')); return }
        await navigator.clipboard.writeText(result && result.text ? result.text : '')
        setMessage(t('diag.copied'))
      } catch (error) { setMessage(messageText((error && error.message) || String(error))) }
    }
    let hint = t('common.loading')
    if (defaults && !defaults.available) hint = t('set.defaults.unavailable', { reason: messageText(defaults.reason) })
    else if (defaults) hint = t('set.defaults.note') + (defaults.active ? ' ' + (defaults.hostRegex ? t('set.defaults.regexOn') : t('set.defaults.regexOff')) : '')
    return h('div', { className: 'pj-set-page' },
      h('div', { className: 'pj-set-page-tools' }, h(MoreMenu, { items: [{ label: t('diag.copy'), onSelect: () => { copyDiagnostics() } }] })),
      h('section', { className: 'pj-set-rules' },
        h('div', { className: 'pj-set-row pj-set-defaults' },
          h('div', { className: 'pj-set-label' }, h('span', { className: 'pj-set-name' }, t('set.defaults.title'))),
          h('div', { className: 'pj-set-control' }, h(Choice, {
            label: t('set.defaults.title'), value: defaults && defaults.active ? 'plugin' : 'native', disabled: !canUse || busy,
            options: [{ value: 'plugin', label: t('set.defaults.plugin') }, { value: 'native', label: t('set.defaults.native') }],
            onChange: next => change(next === 'plugin'),
          })),
          h('p', { className: 'pj-muted pj-set-hint', role: 'status' }, hint)),
        message ? h('p', { className: 'pj-set-message', role: 'alert' }, message) : null),
      h(SettingsForm, { gameId, layer: 'user', onGoto, focus }))
  }

  return { GameTab, CardTab, PluginTab, SettingsForm }
}
