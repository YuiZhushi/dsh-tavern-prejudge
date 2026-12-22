// 瀏覽器端入口（M5）：一個 store，註冊 A1 狀態一節、A2 輸入框上方的進度、A3 每輪下方的本輪裁定、A5 重新裁定按鈕、
// B0 側欄面板（紀錄、本局、卡片、插件四頁），和 DSH 插件管理頁的設定區（插件分頁；宿主目前不顯示這個位置，介面 §7.3 C1 延後）。
// apply 出錯會讓整個 DSH 頁面打不開，所以每一項註冊都各自包在 try/catch 裡，失敗只放棄那一項。

import { PLUGIN_ID } from './plugin-id.js'
import { createSettings } from './settings.js'
import { createRulesArea } from './rules-area.js'
import { createRuleEditor } from './rule-editor.js'
import { createTemplate } from './template.js'
import { createStore, createHooks, PANEL_ID } from './store.js'
import { createUi } from './ui.js'
import { createParts } from './parts.js'
import { createInGame, canRejudge } from './ingame.js'
import { createRecords } from './records.js'
import { createPanel } from './panel.js'
import { createVolumes } from './volumes.js'
import { t } from './strings.js'

export function createClientPlugin(require, css) {
  return {
    name: PLUGIN_ID,
    inject: ['tavernUi', 'slots'],
    apply(ctx) {
      if (!ctx || !ctx.tavernUi) return
      const tavernUi = ctx.tavernUi
      try {
        injectCss(css)
      } catch (error) {
        warn('樣式載入失敗', error)
      }
      let React
      let views
      try {
        React = require('react')
        views = createViews(React, tavernUi)
      } catch (error) {
        warn('畫面建立失敗', error)
        return
      }
      const h = React.createElement
      const { store, settings, ingame, volumes, Panel } = views

      // B0：右側欄「開始 → 插件」的面板
      register('側欄面板', () => {
        if (typeof tavernUi.registerPanel !== 'function') return
        tavernUi.registerPanel({ id: PANEL_ID, title: t('plugin.title'), render: ({ gameId }) => h(Panel, { gameId }) })
      })
      // A1：酒館狀態頁的一節；render 直接用元件，回傳 null 時宿主隱藏整節
      register('狀態頁一節', () => {
        if (typeof tavernUi.registerStatusSection !== 'function') return
        tavernUi.registerStatusSection({ id: 'status', title: t('plugin.title'), render: ingame.StatusSection })
      })
      // A2：輸入框上方，只在本插件生成中出現
      register('輸入框上方的進度', () => {
        if (typeof tavernUi.registerComposerSlot !== 'function') return
        tavernUi.registerComposerSlot({ id: 'progress', modes: ['play'], render: ({ sessionId }) => h(ingame.Composer, { gameId: sessionId }) })
      })
      // A3＋A4：每輪正文下方，同一個 registerTurnView，A3 在前；寫完（settled）才出現。
      // A3 開場白沒有；A4 畫在卷涵蓋的最後一輪下方（第 1 卷可能只有開場白）
      register('每輪下方的本輪裁定與卷分隔線', () => {
        if (typeof tavernUi.registerTurnView !== 'function') return
        tavernUi.registerTurnView({
          id: 'ruling', label: t('plugin.title'), placement: 'after',
          render: ({ gameId, turn, settled, streaming, greeting }) => {
            if (!gameId || streaming || !settled || !Number.isInteger(turn)) return null
            return h(React.Fragment, null,
              greeting ? null : h(ingame.TurnSummary, { gameId, turn }),
              h(volumes.VolumeDivider, { gameId, turn }))
          },
        })
      })
      // A5：最新一輪的「重新裁定」
      register('重新裁定按鈕', () => {
        if (typeof tavernUi.registerMessageAction !== 'function') return
        tavernUi.registerMessageAction({
          id: 'rejudge', label: t('action.rejudge'),
          when: context => canRejudge(store, context),
          run: async context => {
            const entry = store.peek('status', { gameId: context.gameId })
            const status = entry && entry.data
            await store.action('rejudge', { gameId: context.gameId, turn: context.turn, textVersion: status ? status.textVersion : undefined })
          },
        })
      })
      // DSH 插件管理頁（側欄「插件」）的設定區；有這一頁的 DSH 才看得到
      register('插件設定區', () => {
        if (!ctx.slots || typeof ctx.slots.inject !== 'function') return
        const add = () => ctx.slots.inject('plugins.item', () => ctx.slots.register({
          name: 'plugins.item', id: PLUGIN_ID, order: 120, label: () => t('plugin.title'),
        }, ({ view }) => view === 'summary' ? t('plugin.summary') : h(settings.PluginTab, {})))
        if (typeof ctx.effect === 'function') ctx.effect(add, '正文前裁定：插件設定區')
        else add()
      })
    },
  }
}

/** 建立 store 和全部畫面（測試也用它）。 */
export function createViews(React, tavernUi) {
  const store = createStore(tavernUi)
  const hooks = createHooks(React, store)
  const ui = createUi(React, tavernUi)
  const parts = createParts(React, ui)
  const ingame = createInGame(React, { ui, parts, store, hooks })
  const records = createRecords(React, { ui, parts, store, hooks, ingame })
  const volumes = createVolumes(React, { ui, store, hooks })
  const ruleEditor = createRuleEditor(React, { ui, store, parts, records })
  const rulesArea = createRulesArea(React, { ui, store, hooks, editor: ruleEditor })
  const settings = createSettings(React, { ui, store, hooks, rulesArea })
  const template = createTemplate(React, { ui, hooks })
  const { Panel } = createPanel(React, { ui, store, hooks, parts, records, volumes, settings, template })
  return { store, hooks, ui, parts, ingame, records, volumes, settings, template, Panel }
}

function register(what, fn) {
  try { fn() } catch (error) { warn(what + '註冊失敗', error) }
}

function warn(what, error) {
  try { console.warn('[' + PLUGIN_ID + '] ' + what + '：', error && error.message) } catch (ignored) {}
}

function injectCss(css) {
  if (!css || typeof document === 'undefined') return
  const id = PLUGIN_ID + '-style'
  if (document.getElementById(id)) return
  const style = document.createElement('style')
  style.id = id
  style.textContent = css
  document.head.appendChild(style)
}
