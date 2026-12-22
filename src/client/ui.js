// 基礎控件（介面.md §3）：酒館有的用酒館的（components、.dsh-tavern-btn、openOverlay），沒有的自己畫。
// 自己畫的控件只用 pj- 類名和酒館主題變量；能用鍵盤操作、讀屏讀得出來。

import { t } from './strings.js'

export function createUi(React, tavernUi) {
  const h = React.createElement
  const components = (tavernUi && tavernUi.components) || {}

  /** 按鈕：酒館的穩定類名，可加 pj-btn-small／pj-btn-link。 */
  function Button({ onClick, disabled, kind, title, children, ...rest }) {
    const className = 'dsh-tavern-btn pj-btn' + (kind ? ' pj-btn-' + kind : '')
    return h('button', { type: 'button', className, onClick, disabled, title, ...rest }, children)
  }

  /** 標籤（§3.4）：tone 是 ok、warn、error、muted、accent。 */
  function Tag({ tone = 'muted', children }) {
    return h('span', { className: 'pj-tag pj-tone-' + tone }, children)
  }

  function Spinner() {
    if (components.Spinner) return h(components.Spinner, { size: 16 })
    return h('span', { className: 'pj-spinner', role: 'progressbar', 'aria-label': t('common.loading') })
  }

  /** 提示列（§3.5）：tone 是 info、warn、error。 */
  function Notice({ tone = 'info', children, action }) {
    return h('div', { className: 'pj-notice pj-tone-' + (tone === 'info' ? 'muted' : tone), role: tone === 'error' ? 'alert' : 'status' },
      h('span', { className: 'pj-notice-text' }, children),
      action || null)
  }

  /** 折疊區塊（§3.3）：標題右側可帶資訊；用按鈕當標題，鍵盤可開合。開著時外層加 pj-open。 */
  function Collapsible({ title, info, defaultOpen = false, children, className }) {
    const [open, setOpen] = React.useState(defaultOpen)
    return h('div', { className: 'pj-collapsible' + (open ? ' pj-open' : '') + (className ? ' ' + className : '') },
      h('button', { type: 'button', className: 'pj-collapsible-head', 'aria-expanded': open, onClick: () => setOpen(!open) },
        h('span', { className: 'pj-caret', 'aria-hidden': true }, open ? '▾' : '▸'),
        h('span', { className: 'pj-collapsible-title' }, title),
        info ? h('span', { className: 'pj-collapsible-info' }, info) : null),
      open ? h('div', { className: 'pj-collapsible-body' }, typeof children === 'function' ? children() : children) : null)
  }

  /**
   * 下拉選單（§3.2，自己畫，不用原生 select）：options 是 [{ value, label, hint? }]。
   * 鍵盤：Enter／空白開關，上下鍵移動，Enter 選定，Esc 關閉。
   */
  function Dropdown({ label, value, options, onChange, disabled }) {
    const [open, setOpen] = React.useState(false)
    const [active, setActive] = React.useState(0)
    const root = React.useRef(null)
    const list = Array.isArray(options) ? options : []
    const current = list.find(item => item.value === value)
    React.useEffect(() => {
      if (!open) return undefined
      const away = event => { if (root.current && !root.current.contains(event.target)) setOpen(false) }
      document.addEventListener('mousedown', away)
      return () => document.removeEventListener('mousedown', away)
    }, [open])
    const choose = item => { setOpen(false); if (item && item.value !== value) onChange(item.value) }
    const onKeyDown = event => {
      if (disabled) return
      if (!open && (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown')) {
        event.preventDefault()
        setActive(Math.max(0, list.indexOf(current)))
        setOpen(true)
        return
      }
      if (!open) return
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false) }
      else if (event.key === 'ArrowDown') { event.preventDefault(); setActive(Math.min(list.length - 1, active + 1)) }
      else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(Math.max(0, active - 1)) }
      else if (event.key === 'Enter') { event.preventDefault(); choose(list[active]) }
    }
    return h('div', { className: 'pj-dropdown' + (open ? ' pj-open' : ''), ref: root },
      h('button', {
        type: 'button', className: 'pj-dropdown-button', disabled, 'aria-haspopup': 'listbox', 'aria-expanded': open, 'aria-label': label,
        onClick: () => { setActive(Math.max(0, list.indexOf(current))); setOpen(!open) }, onKeyDown,
      }, h('span', { className: 'pj-dropdown-value' }, current ? current.label : '—'), h('span', { className: 'pj-caret', 'aria-hidden': true }, '▾')),
      open ? h('ul', { className: 'pj-dropdown-list', role: 'listbox', 'aria-label': label },
        list.map((item, index) => h('li', {
          key: String(item.value), role: 'option', 'aria-selected': item.value === value,
          className: 'pj-dropdown-item' + (index === active ? ' pj-active' : '') + (item.value === value ? ' pj-selected' : ''),
          onMouseEnter: () => setActive(index), onMouseDown: event => { event.preventDefault(); choose(item) },
        }, h('span', null, item.label), item.hint ? h('span', { className: 'pj-dropdown-hint' }, item.hint) : null))) : null)
  }

  /**
   * 分段選擇（§2.5、§3.1）：頁內的檢視切換和設定列都用這個，自己畫。
   * 宿主的 components.Segmented 本身不帶樣式（宿主靠內部類名上色，不在穩定類名清單裡），所以不用它。
   */
  function Segmented({ label, value, options, onChange, size, disabled }) {
    return h('div', { className: 'pj-segmented' + (size === 'mini' ? ' pj-segmented-mini' : ''), role: 'radiogroup', 'aria-label': label },
      options.map(item => h('button', {
        key: item.value, type: 'button', role: 'radio', 'aria-checked': item.value === value, disabled: disabled || undefined,
        className: 'pj-segment' + (item.value === value ? ' pj-selected' : ''), onClick: () => { if (item.value !== value) onChange(item.value) },
      }, item.label)))
  }

  /** 分頁的頁籤列（§3.7）：只有一頁時照樣畫，讓之後加頁不改版面。左右鍵切換。 */
  function TabBar({ tabs, value, onChange }) {
    const onKeyDown = event => {
      const index = tabs.findIndex(tab => tab.value === value)
      if (event.key === 'ArrowRight' && index < tabs.length - 1) onChange(tabs[index + 1].value)
      if (event.key === 'ArrowLeft' && index > 0) onChange(tabs[index - 1].value)
    }
    return h('div', { className: 'pj-tabs', role: 'tablist', onKeyDown },
      tabs.map(tab => h('button', {
        key: tab.value, type: 'button', role: 'tab', 'aria-selected': tab.value === value, tabIndex: tab.value === value ? 0 : -1,
        className: 'pj-tab' + (tab.value === value ? ' pj-selected' : ''), onClick: () => onChange(tab.value),
      }, tab.label, tab.count ? h('span', { className: 'pj-tab-count' }, tab.count) : null)))
  }

  /** 原文檢視（§3.4）：自動換行、可選取複製。 */
  function RawText({ text, mono = true, limitLines = 0 }) {
    return h('pre', { className: 'pj-raw' + (mono ? ' pj-mono' : '') + (limitLines ? ' pj-raw-limit' : ''), style: limitLines ? { maxHeight: (limitLines * 1.5) + 'em' } : undefined }, text)
  }

  /**
   * 狀態外框（§3.6）：loading、empty、error、inactive；都不是時畫 children。
   * generating 為真時在頂端加一條提示，內容照常顯示。
   */
  function Frame({ state, message, onRetry, generating, children }) {
    if (state === 'loading') return h('div', { className: 'pj-frame pj-frame-loading' }, h(Spinner), h('span', null, t('common.loading')))
    if (state === 'error') return h('div', { className: 'pj-frame' }, h(Notice, { tone: 'error', action: onRetry ? h(Button, { kind: 'small', onClick: onRetry }, t('common.retry')) : null }, message))
    if (state === 'empty' || state === 'inactive') {
      if (components.EmptyState && state === 'empty') return h('div', { className: 'pj-frame' }, h(components.EmptyState, { title: message }))
      return h('div', { className: 'pj-frame' }, h('p', { className: 'pj-empty' }, message))
    }
    return h(React.Fragment, null, generating ? h(Notice, { tone: 'info' }, generating) : null, children)
  }

  /** 詳情面板（§3.3）：用宿主的 openOverlay 開在畫面中間，右上角關閉；Esc 也能關。 */
  function openDetail({ gameId, title, render }) {
    if (!tavernUi || typeof tavernUi.openOverlay !== 'function') return null
    return tavernUi.openOverlay({
      gameId,
      render: ({ close }) => h('div', { className: 'pj-root pj-overlay', role: 'dialog', 'aria-label': title },
        h('div', { className: 'pj-overlay-head' },
          h('h2', { className: 'pj-overlay-title' }, title),
          h(Button, { kind: 'icon', onClick: close, 'aria-label': t('detail.close'), title: t('detail.close') }, '✕')),
        h('div', { className: 'pj-overlay-body' }, render({ close }))),
    })
  }

  /**
   * D3 確認框（§8.6.1）：小尺寸、置中。actions 是 [{ value, label, primary?, danger? }]，安全的放前面；
   * 打開時焦點在第一個（最安全的）按鈕；Esc、點外面、宿主關掉都等於第一個動作（取消）。
   * checkbox 是可選的 { label }。回傳 Promise<{ value, checked }>；沒有 openOverlay 時直接回傳取消。
   */
  function confirm({ gameId, title, body, actions, checkbox }) {
    const list = Array.isArray(actions) && actions.length ? actions : [{ value: 'cancel', label: t('common.cancel') }]
    const cancel = list[0].value
    if (!tavernUi || typeof tavernUi.openOverlay !== 'function') return Promise.resolve({ value: cancel, checked: false })
    return new Promise(resolve => {
      let done = false
      let checked = false
      let overlay = null
      const finish = value => {
        if (done) return
        done = true
        resolve({ value, checked })
        if (overlay && typeof overlay.close === 'function') overlay.close()
      }
      function Dialog({ close }) {
        const [tick, setTick] = React.useState(false)
        const first = React.useRef(null)
        React.useEffect(() => { if (first.current && typeof first.current.focus === 'function') first.current.focus() }, [])
        const pick = value => { finish(value); close() }
        return h('div', { className: 'pj-root pj-confirm-backdrop', onMouseDown: event => { if (event.target === event.currentTarget) pick(cancel) } },
          h('div', { className: 'pj-confirm', role: 'alertdialog', 'aria-modal': true, 'aria-label': title },
            h('h2', { className: 'pj-confirm-title' }, title),
            body ? h('p', { className: 'pj-confirm-body' }, body) : null,
            checkbox ? h('label', { className: 'pj-confirm-check' },
              h('input', { type: 'checkbox', checked: tick, onChange: event => { checked = event.target.checked; setTick(event.target.checked) } }),
              h('span', null, checkbox.label)) : null,
            // 原生按鈕（Button 是函式元件，拿不到 ref 來放焦點）
            h('div', { className: 'pj-confirm-actions' }, list.map((action, index) => h('button', {
              key: action.value, type: 'button', className: 'dsh-tavern-btn pj-btn' + (action.danger ? ' pj-btn-danger' : action.primary ? ' pj-btn-primary' : ''),
              ref: index === 0 ? first : undefined, onClick: () => pick(action.value),
            }, action.label)))))
      }
      overlay = tavernUi.openOverlay({ gameId, render: ({ close }) => h(Dialog, { close }), onClose: () => finish(cancel) })
    })
  }

  /** 「⋯」選單（§3.2）：items 是 [{ label, onSelect, disabled? }]；點外面或 Esc 關閉。 */
  function MoreMenu({ items }) {
    const [open, setOpen] = React.useState(false)
    const ref = React.useRef(null)
    React.useEffect(() => {
      if (!open || typeof document === 'undefined') return undefined
      const close = event => { if (!ref.current || !ref.current.contains(event.target)) setOpen(false) }
      const key = event => { if (event.key === 'Escape') setOpen(false) }
      document.addEventListener('mousedown', close)
      document.addEventListener('keydown', key)
      return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key) }
    }, [open])
    return h('div', { className: 'pj-more', ref },
      h(Button, { kind: 'icon', 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-label': t('common.more'), title: t('common.more'), onClick: () => setOpen(!open) }, '⋯'),
      open ? h('div', { className: 'pj-more-menu', role: 'menu' }, items.map(item => h('button', {
        key: item.label, type: 'button', role: 'menuitem', className: 'pj-more-item', disabled: item.disabled,
        onClick: () => { setOpen(false); item.onSelect() },
      }, item.label))) : null)
  }

  return { h, components, tavernUi, Button, Tag, Spinner, Notice, Collapsible, Dropdown, Segmented, TabBar, RawText, Frame, openDetail, confirm, MoreMenu }
}
