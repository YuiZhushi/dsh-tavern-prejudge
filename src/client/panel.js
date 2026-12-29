// 側欄面板（B0，介面.md §8.1）：頂端狀態、提醒、分頁（紀錄、本局、卡片、插件），紀錄頁裡用分段選擇切換裁定／前情／提示詞。
// 跳轉（介面 §9.1）：面板讀 store 的 nav，切到指定的頁和區、選中指定的輪，然後清掉 nav。

import { t, num, messageText, cacheText, ownText } from './strings.js'
import { layerLabel } from './settings-fields.js'
import { modeText } from './parts.js'

/** 「N 分鐘前」。 */
export function agoText(at, now = Date.now()) {
  const minutes = Math.floor(Math.max(0, now - at) / 60000)
  return minutes < 1 ? t('prompt.justNow') : t('prompt.ago', { n: minutes })
}

/** 「其他插件的內容」一行的狀態（介面 §8.1.3）。row 是 lib/core/sections.js reportSections 的一筆。 */
export function otherText(row) {
  if (row.state === 'included') return t('prompt.others.included', { chars: num(row.chars) }) + (row.preset ? ' · ' + t('prompt.others.preset') : '')
  if (row.state === 'blocked') {
    const from = !row.layer || row.layer === 'builtin' ? t('prompt.others.default') : t('set.from', { layer: layerLabel(row.layer) })
    return t('prompt.others.blocked', { from }) + (row.inOutline ? ' · ' + t('prompt.others.inOutline') : '')
  }
  if (row.state === 'unread') return t('prompt.others.unread.' + row.reason)
  return t('prompt.others.none')
}

// 跳到某一層的設定：內建的跳到插件頁（介面 §8.7）
const TAB_OF_LAYER = { game: 'game', card: 'card', user: 'plugin', builtin: 'plugin' }
const TABS = ['records', 'template', 'game', 'card', 'plugin']

export function createPanel(React, { ui, store, hooks, parts, records, volumes, settings, template }) {
  const h = React.createElement
  const { Notice, Collapsible, Dropdown, RawText, Frame, Segmented, TabBar, Tag } = ui
  const { useQuery, useNav, useProgress, useLanguage } = hooks

  function Panel({ gameId }) {
    useLanguage()
    const nav = useNav()
    const { data: status } = useQuery('status', { gameId })
    const [section, setSection] = React.useState('ruling')
    const [tab, setTab] = React.useState('records')
    const [focus, setFocus] = React.useState(null)
    const [wantTurn, setWantTurn] = React.useState(null)
    const [anchor, setAnchor] = React.useState(null)
    React.useEffect(() => {
      if (!nav || (nav.gameId && nav.gameId !== gameId)) return
      if (TABS.includes(nav.tab)) setTab(nav.tab)
      if (nav.section === 'ruling' || nav.section === 'prompt' || nav.section === 'volumes') setSection(nav.section)
      if (Number.isInteger(nav.turn)) setWantTurn(nav.turn)
      if (nav.anchor !== null && nav.anchor !== undefined) setAnchor(nav.anchor)
      store.setNav(null)
    }, [nav, gameId])
    // path 有給時，那一頁的搜尋框填好那一項（key 換掉讓表單重新掛載）
    const onGoto = (layer, path) => { setFocus(path ? { path, at: Date.now() } : null); setTab(TAB_OF_LAYER[layer] || 'records') }
    const changeTab = value => { setFocus(null); setTab(value) }
    return h('div', { className: 'pj-root pj-panel' },
      h('header', { className: 'pj-panel-head' },
        h('div', { className: 'pj-panel-title' }, t('plugin.title')),
        status ? h('div', { className: 'pj-muted' }, status.isDefault ? modeText({ ...status, missed: null }) : t('mode.notDefault')) : null),
      status && status.missed ? h(Notice, { tone: 'warn' }, t('mode.missed') + '：' + t('mode.missedHint')) : null,
      status && status.isDefault && status.damper ? h(Notice, { tone: 'warn' }, t('damper.alert') + '：' + t('damper.hint')) : null,
      h(TabBar, { tabs: TABS.map(value => ({ value, label: t('panel.tab.' + value) })), value: tab, onChange: changeTab }),
      tab === 'records' ? h('div', { className: 'pj-panel-body', role: 'tabpanel' },
        h(Segmented, { label: t('panel.tab.records'), size: 'mini', value: section, onChange: setSection, options: [{ value: 'ruling', label: t('panel.section.ruling') }, { value: 'prompt', label: t('panel.section.prompt') }, { value: 'volumes', label: t('panel.section.volumes') }] }),
        section === 'ruling'
          ? h(records.RecordsTab, { gameId, wantTurn, onTurnHandled: () => setWantTurn(null) })
          : section === 'volumes'
            // key 換成卷號：從 A4 跳過來時重新掛載，那一卷預設展開
            ? h(volumes.VolumesTab, { key: 'vol:' + (anchor ?? ''), gameId, anchor, onAnchorHandled: () => {} })
            : h(PromptTab, { gameId }))
        : tab === 'template'
          ? h('div', { className: 'pj-panel-body', role: 'tabpanel' }, h(template.TemplateTab, { gameId, onGoto }))
          : h('div', { className: 'pj-panel-body', role: 'tabpanel' }, h(tab === 'game' ? settings.GameTab : tab === 'card' ? settings.CardTab : settings.PluginTab, { key: tab + ':' + (focus ? focus.at : ''), gameId, onGoto, focus: focus ? focus.path : null })))
  }

  /** 紀錄 › 提示詞（介面 §8.1.3）：只保留最近一次的請求，存在記憶體。 */
  function PromptTab({ gameId }) {
    const read = useQuery('last-request', { gameId })
    const progress = useProgress(gameId)
    const [picked, setPicked] = React.useState('writer')
    if (read.loading && !read.data) return h(Frame, { state: 'loading' })
    if (read.error && !read.data) return h(Frame, { state: 'error', message: read.error, onRetry: read.reload })
    const data = read.data
    if (!data || data.state !== 'ok') {
      return h(Frame, { state: 'empty', message: progress ? t('prompt.generating') : t('prompt.empty') })
    }
    const list = Array.isArray(data.list) ? data.list : []
    const current = list.find(item => item.id === picked) || list[0]
    return h(Frame, { generating: progress ? t('prompt.generating') : null },
      h('div', { className: 'pj-prompt' },
        h('div', { className: 'pj-prompt-head' },
          h('span', null, t('prompt.request') + '：'),
          h(Dropdown, { label: t('prompt.request'), value: current.id, options: list.map(item => ({ value: item.id, label: messageText(item.label), hint: num(item.chars) })), onChange: setPicked }),
          h('span', { className: 'pj-muted' }, agoText(data.at))),
        h('p', { className: 'pj-muted' }, t('prompt.total', { chars: num(current.chars) }) + (current.id === 'writer' && data.cache ? ' · ' + cacheText(data.cache) : '') + (current.model ? ' · ' + current.model : '')),
        !data.presetBound && current.id === 'writer' ? h(Notice, { tone: 'warn' }, t('prompt.noPreset')) : null,
        data.passthrough ? h(Notice, { tone: 'info' }, t('prompt.passthrough')) : data.reused ? h(Notice, { tone: 'info' }, t('prompt.reused')) : null,
        current.id === 'writer' && Array.isArray(data.notes) && data.notes.length
          ? h('ul', { className: 'pj-notes' }, data.notes.map((note, index) => h('li', { key: index }, '⚠ ' + messageText(note)))) : null,
        h(OtherPlugins, { rows: data.external && data.external[current.id], target: current.id }),
        h('div', { className: 'pj-tree' }, current.tree.map(node => h(parts.PromptNode, { key: node.id, node })))))
  }

  /** 其他插件的內容：每個插件有沒有帶進這份請求、沒有的原因（介面 §8.1.3）。只有寫作和潤飾有。 */
  function OtherPlugins({ rows, target }) {
    if (!Array.isArray(rows) || !rows.length) return null
    return h('section', { className: 'pj-others' },
      h('div', { className: 'pj-set-subtitle' }, t('prompt.others')),
      h('ul', { className: 'pj-plain-list' }, rows.map(row => h('li', { key: row.id },
        h('span', { className: row.name ? '' : 'pj-mono' }, row.name ? ownText(row.name) : row.id), '：',
        h('span', { className: row.state === 'unread' ? 'pj-set-over' : 'pj-muted' }, otherText(row)),
        row.pending ? h('span', { className: 'pj-set-over' }, ' · ' + t('prompt.others.pending.' + target + '.' + row.pending)) : null))),
      rows.some(row => row.state === 'blocked' && !row.pending) ? h('p', { className: 'pj-muted pj-set-hint' }, t('prompt.others.howto')) : null)
  }

  return { Panel }
}
