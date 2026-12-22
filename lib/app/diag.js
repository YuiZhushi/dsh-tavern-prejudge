// 診斷資訊（M9a，設計.md §11.5）：每局最近 200 筆事件，只放在記憶體，重啟 DSH 就清空。
// 只記「發生了什麼」：輪號、階段、模型、花多久、錯誤代碼。不記正文、提示詞、玩家輸入、模型回覆、錯誤訊息原文
// （訊息可能帶到內容），所以玩家可以放心貼給作者或插件作者。
// 外掛在 host 上：每次呼叫模型都記一筆（判定、潤飾、寫作、摘要都經過 host.streamModel）。

import { toPjError } from '../core/errors.js'

export const DIAG_KEEP = 200
const GAMES_KEEP = 32

export function createDiag({ now = () => new Date() } = {}) {
  const games = new Map() // gameId → [事件]

  function note(gameId, event) {
    if (typeof gameId !== 'string' || !gameId) return
    const list = games.get(gameId) || []
    list.push({ at: now().toISOString(), ...event })
    if (list.length > DIAG_KEEP) list.splice(0, list.length - DIAG_KEEP)
    games.delete(gameId)
    games.set(gameId, list)
    if (games.size > GAMES_KEEP) games.delete(games.keys().next().value)
  }

  return {
    note,
    eventsOf: gameId => (games.get(gameId) || []).slice(),
    forget: gameId => { games.delete(gameId) },
  }
}

/** 模型名稱：provider/model；沒有就是 null。 */
function modelName(model) {
  if (!model || typeof model !== 'object') return null
  return [model.provider, model.model].filter(Boolean).join('/') || null
}

/**
 * 包一層 host：streamModel 記下用途、模型、花多久、結果（ok／錯誤代碼），其他方法和欄位都直接讀原 host（之後換掉的也讀得到）。
 */
export function withDiag(host, diag, { clock = () => Date.now() } = {}) {
  const wrapped = {
    streamModel(args) {
      const source = host.streamModel(args)
      const gameId = args && args.gameId
      const base = { kind: 'model', purpose: (args && args.purpose) || null, model: modelName(args && args.model) }
      return (async function* () {
        const started = clock()
        let chars = 0
        let result = 'closed' // 呼叫端中途不讀了（例如停止）
        try {
          for await (const chunk of source) {
            if (chunk && chunk.type === 'text' && typeof chunk.text === 'string') chars += chunk.text.length
            yield chunk
          }
          result = 'ok'
        } catch (error) {
          result = toPjError(error, 'model').code
          throw error
        } finally {
          diag.note(gameId, { ...base, ms: clock() - started, result, chars })
        }
      })()
    },
  }
  return new Proxy(host, {
    get(target, key, receiver) {
      if (key === 'streamModel') return wrapped.streamModel
      return Reflect.get(target, key, receiver)
    },
  })
}
