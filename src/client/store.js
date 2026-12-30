// 瀏覽器端唯一的 store（架構.md §5.6、介面.md §1.3）：以「查詢名稱＋參數」當鍵。
// - 畫面用 useQuery 讀、store.action 改，畫面自己不呼叫 callHost。
// - 訂閱每局的 pj-rev：版本表哪幾項變大，就重查畫面正在用、而且依賴那幾項的查詢；沒人用的只標成過期，下次用到再查。
// - 訂閱每局的 pj-progress：A2 直接讀；開始、結束、已完成階段數變了時重查狀態和生成中的紀錄。
// - 導覽目標 nav（介面 §9.1）：跳轉一律 navigate()，先設 nav 再打開面板；面板讀到後清掉。
// - 不做「先假設成功」的畫面更新：資料一律以後端回傳為準。

import { PLUGIN_ID } from './plugin-id.js'
import { setLanguage, onLanguage, messageText, LANGUAGES } from './strings.js'

export const PANEL_ID = 'prejudge'

// 介面語言（設定 display.language）：查到 status、settings 時跟著更新；記在這台瀏覽器，下次還沒查到資料前先用它，免得閃一下
const LANGUAGE_KEY = PLUGIN_ID + ':language'

function restoreLanguage() {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LANGUAGE_KEY) : null
    if (LANGUAGES.includes(saved)) setLanguage(saved)
  } catch (ignored) {}
}

/** 從查詢結果取出介面語言；不是這兩種查詢時回傳 null。 */
export function languageOf(name, data) {
  const display = !data ? null : name === 'status' ? data.display : name === 'settings' ? data.value && data.value.display : null
  return display && LANGUAGES.includes(display.language) ? display.language : null
}

function learnLanguage(name, data) {
  const language = languageOf(name, data)
  if (!language) return
  setLanguage(language)
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(LANGUAGE_KEY, language) } catch (ignored) {}
}

/** 每個查詢依賴版本表的哪幾項（架構 §5.2）。 */
export const QUERY_DEPS = {
  status: ['status', 'records', 'alerts', 'card', 'game', 'user'],
  turns: ['records', 'status'],
  record: ['records', 'card', 'game', 'user'],
  'last-request': ['request', 'game', 'user', 'card'],
  volumes: ['volumes', 'status', 'user'],
  settings: ['game', 'card', 'user', 'status'],
  template: ['game', 'card', 'user', 'status', 'volumes'],
  'model/reasoning': [],
  rule: ['card', 'game', 'user', 'status'],
  draft: ['card', 'game', 'user'],
  'editor-context': ['card', 'game', 'user'],
}

const MAX_IDLE_ENTRIES = 200

export function keyOf(name, args) {
  return name + ' ' + JSON.stringify(args || {})
}

export function messageOf(error) {
  if (!error) return '未知錯誤'
  if (typeof error === 'string') return error
  return error.message || error.code || '未知錯誤'
}

/**
 * 版本表裡變大的項目。之前沒收過（這局在這次啟動後第一次推送）時每一項都算變了：
 * 宿主 watchState 一開始給的是 null，不這樣算的話第一次推送會被漏掉。
 */
export function changedKeys(previous, next) {
  if (!next) return []
  if (!previous) return Object.keys(next)
  return Object.keys(next).filter(key => next[key] !== previous[key])
}

/**
 * 依宿主設定、本插件收不到變更通知的查詢（M9a：status 帶敘事阻尼器開關）：
 * 畫面重新掛上（例如從別的面板、別張卡切回來）和視窗回到前景時重查，已有的資料先照舊顯示。
 */
const REFRESH_ON_SHOW = ['status']
/**
 * 會跟著卡片變的查詢：平常靠 onCardChanged 推 pj-rev，畫面重新掛上時再重查一次，免得漏接。
 * 視窗回到前景時不重查，免得打斷正在改的設定。
 */
const REFRESH_ON_MOUNT = [...REFRESH_ON_SHOW, 'rule', 'settings', 'template']
// 同一項 2 秒內不重查（同時掛上好幾個畫面時只查一次）
const REFRESH_GAP_MS = 2000

export function createStore(ui) {
  const entries = new Map() // key → { key, name, args, data, error, loading, stale, seq, listeners }
  const games = new Map() // gameId → { rev, progress, progressListeners }
  const tryruns = new Map() // gameId → { data, listeners }：試跑進度 pj-tryrun，只有規則編輯器訂閱（架構 §5.2）
  let nav = null
  const navListeners = new Set()
  restoreLanguage()

  function call(name, args) {
    if (!ui || typeof ui.callHost !== 'function') return Promise.reject(new Error('這版 DSH Tavern 沒有 callHost'))
    return ui.callHost(PLUGIN_ID + '/' + name, args || {})
  }

  // 畫面重新出現時要重查：視窗回到前景時，重查有畫面在看的這幾項
  function refreshShown() {
    for (const entry of entries.values()) {
      if (REFRESH_ON_SHOW.includes(entry.name) && entry.listeners.size && !entry.loading && Date.now() - (entry.fetchedAt || 0) > REFRESH_GAP_MS) fetchEntry(entry)
    }
  }
  if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') window.addEventListener('focus', refreshShown)
  if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') refreshShown() })
  }

  function entryOf(name, args) {
    const key = keyOf(name, args)
    let entry = entries.get(key)
    if (!entry) {
      entry = { key, name, args: args || {}, data: null, error: null, loading: false, stale: false, seq: 0, listeners: new Set() }
      entries.set(key, entry)
      trim()
    }
    return entry
  }

  function trim() {
    if (entries.size <= MAX_IDLE_ENTRIES) return
    for (const [key, entry] of entries) {
      if (entries.size <= MAX_IDLE_ENTRIES) break
      if (!entry.listeners.size) entries.delete(key)
    }
  }

  function notify(listeners) {
    for (const listener of [...listeners]) {
      try { listener() } catch (error) { warn('畫面更新失敗', error) }
    }
  }

  async function fetchEntry(entry) {
    const seq = ++entry.seq
    entry.fetchedAt = Date.now()
    entry.loading = true
    entry.stale = false
    notify(entry.listeners)
    try {
      const data = await call(entry.name, entry.args)
      if (seq !== entry.seq) return
      entry.data = data
      entry.error = null
      learnLanguage(entry.name, data)
    } catch (error) {
      if (seq !== entry.seq) return
      entry.error = messageOf(error)
    } finally {
      if (seq === entry.seq) {
        entry.loading = false
        notify(entry.listeners)
      }
    }
  }

  /** 重查這局依賴 keys 的查詢；filter 可再限定（例如只重查生成中的紀錄）。 */
  function refetchGame(gameId, keys, filter) {
    for (const entry of entries.values()) {
      if (entry.args.gameId !== gameId) continue
      if (keys && !(QUERY_DEPS[entry.name] || []).some(key => keys.includes(key))) continue
      if (filter && !filter(entry)) continue
      if (entry.listeners.size) fetchEntry(entry)
      else entry.stale = true
    }
  }

  function gameOf(gameId) {
    let game = games.get(gameId)
    if (game) return game
    game = { rev: null, progress: null, progressListeners: new Set() }
    games.set(gameId, game)
    if (ui && typeof ui.watchState === 'function') {
      try {
        ui.watchState(gameId, 'pj-rev', data => {
          const previous = game.rev
          game.rev = data || null
          const changed = changedKeys(previous, game.rev)
          if (changed.length) refetchGame(gameId, changed)
        })
        ui.watchState(gameId, 'pj-progress', data => {
          const previous = game.progress
          game.progress = data || null
          notify(game.progressListeners)
          const started = !previous && game.progress
          const ended = previous && !game.progress
          const advanced = previous && game.progress && (previous.done !== game.progress.done || previous.phase !== game.progress.phase)
          if (started || ended) refetchGame(gameId, ['status'])
          if (started || ended || advanced) refetchGame(gameId, null, entry => entry.name === 'record' && entry.args.running === true)
        })
      } catch (error) {
        warn('訂閱推送失敗', error)
      }
    }
    return game
  }

  return {
    /** 訂閱一個查詢：沒有資料或已過期就查。回傳取消函式。 */
    subscribe(name, args, listener) {
      const entry = entryOf(name, args)
      entry.listeners.add(listener)
      if (entry.args.gameId) gameOf(entry.args.gameId)
      if ((entry.data === null && entry.error === null && !entry.loading) || entry.stale) fetchEntry(entry)
      else if (REFRESH_ON_MOUNT.includes(name) && !entry.loading && Date.now() - (entry.fetchedAt || 0) > REFRESH_GAP_MS) fetchEntry(entry)
      return () => { entry.listeners.delete(listener) }
    },
    /** 讀目前的快取（不觸發查詢）。 */
    peek(name, args) {
      const entry = entries.get(keyOf(name, args))
      return entry || null
    },
    /** 確保查過一次（A5 的 when 是同步的，只能先讀快取、沒有時觸發查詢）。 */
    ensure(name, args) {
      const entry = entryOf(name, args)
      if (entry.args.gameId) gameOf(entry.args.gameId)
      if ((entry.data === null && !entry.loading) || entry.stale) fetchEntry(entry)
      return entry
    },
    reload(name, args) {
      return fetchEntry(entryOf(name, args))
    },
    /** 直接查一次，不放進快取（規則編輯器打開時讀當下的內容用）。 */
    fetch(name, args) {
      return call(name, args)
    },
    /** 動作（架構 §5.4）：成功後重查這局的狀態。 */
    async action(name, args) {
      const result = await call(name, args)
      if (args && args.gameId) refetchGame(args.gameId, ['status'])
      return result
    },

    // ---- 生成進度 ----
    progressOf(gameId) {
      return gameOf(gameId).progress
    },
    /** 試跑進度（pj-tryrun）：{ id, state, seq }；第一次訂閱這局時才向宿主訂閱。 */
    subscribeTryrun(gameId, listener) {
      let entry = tryruns.get(gameId)
      if (!entry) {
        entry = { data: null, listeners: new Set() }
        tryruns.set(gameId, entry)
        if (ui && typeof ui.watchState === 'function') {
          try {
            ui.watchState(gameId, 'pj-tryrun', data => { entry.data = data || null; for (const fn of [...entry.listeners]) { try { fn(entry.data) } catch (ignored) {} } })
          } catch (error) { /* 訂閱不到就只靠畫面自己查 */ }
        }
      }
      entry.listeners.add(listener)
      return () => { entry.listeners.delete(listener) }
    },

    subscribeProgress(gameId, listener) {
      const game = gameOf(gameId)
      game.progressListeners.add(listener)
      return () => { game.progressListeners.delete(listener) }
    },

    // ---- 導覽 ----
    getNav: () => nav,
    setNav(target) {
      nav = target || null
      notify(navListeners)
    },
    subscribeNav(listener) {
      navListeners.add(listener)
      return () => { navListeners.delete(listener) }
    },
    /** 跳到面板的某一頁（介面 §9.1）：先設 nav，再打開面板。 */
    navigate(gameId, target) {
      nav = { tab: 'records', section: 'ruling', turn: null, anchor: null, ...(target || {}), gameId }
      notify(navListeners)
      if (ui && typeof ui.openPanel === 'function') {
        Promise.resolve(ui.openPanel(PANEL_ID, gameId)).catch(error => warn('打不開面板', error))
      }
    },
  }
}

/** React hooks：useQuery、useProgress、useNav、usePersisted、useClock、useLanguage。 */
export function createHooks(React, store) {
  function useTick() {
    const [, tick] = React.useReducer(count => count + 1, 0)
    return tick
  }

  function useQuery(name, args, enabled = true) {
    const key = enabled ? keyOf(name, args) : null
    const tick = useTick()
    React.useEffect(() => (key ? store.subscribe(name, args, tick) : undefined), [key])
    const entry = key ? store.peek(name, args) : null
    return {
      data: entry ? entry.data : null,
      // 後端訊息只寫繁體，顯示時才照介面語言轉
      error: entry && entry.error ? messageText(entry.error) : null,
      loading: !!key && (!entry || entry.loading || (entry.data === null && entry.error === null)),
      reload: () => (key ? store.reload(name, args) : null),
    }
  }

  function useProgress(gameId) {
    const tick = useTick()
    React.useEffect(() => (gameId ? store.subscribeProgress(gameId, tick) : undefined), [gameId])
    return gameId ? store.progressOf(gameId) : null
  }

  function useNav() {
    const tick = useTick()
    React.useEffect(() => store.subscribeNav(tick), [])
    return store.getNav()
  }

  /** 記在這台瀏覽器的小設定（例如 A2 的預覽高度）。 */
  function usePersisted(key, initial) {
    const storageKey = PLUGIN_ID + ':' + key
    const [value, setValue] = React.useState(() => {
      try {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null
        return raw === null ? initial : JSON.parse(raw)
      } catch (ignored) {
        return initial
      }
    })
    const update = next => {
      setValue(next)
      try { if (typeof localStorage !== 'undefined') localStorage.setItem(storageKey, JSON.stringify(next)) } catch (ignored) {}
    }
    return [value, update]
  }

  /** 每秒重畫一次（顯示經過秒數）。 */
  function useClock(active) {
    const tick = useTick()
    React.useEffect(() => {
      if (!active) return undefined
      const timer = setInterval(tick, 1000)
      return () => clearInterval(timer)
    }, [active])
  }

  /** 介面語言改變時重畫；每個獨立掛上的畫面（面板、狀態一節、每輪下方…）各用一次。 */
  function useLanguage() {
    const tick = useTick()
    React.useEffect(() => onLanguage(tick), [])
  }

  return { useQuery, useProgress, useNav, usePersisted, useClock, useLanguage }
}

function warn(what, error) {
  try { console.warn('[' + PLUGIN_ID + '] ' + what + '：', error && error.message) } catch (ignored) {}
}
