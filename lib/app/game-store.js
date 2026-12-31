// 本局資料的讀寫（架構.md §4.2～§4.4）：同一局的寫入排隊，避免裁定日誌、重算序號互相覆蓋。
// 存的時候蓋上版本號；讀到較新版插件寫的資料時只讀不寫（readOnly），這局改走直通（設計 §3.1 步驟 2）。
// M3、M4 暫時的開發紀錄（devRulings、devLastRuling）在 M5 拿掉：下次存檔時順手刪掉這兩個欄位。

import { stamp, upgrade } from '../core/versions.js'
import { withoutCarried, withoutUndone } from '../core/record.js'

export const LEGACY_FIELDS = ['devRulings', 'devLastRuling']

export function createGameStore(host) {
  const queues = new Map() // gameId → Promise

  function enqueue(gameId, work) {
    const previous = queues.get(gameId) || Promise.resolve()
    const next = previous.catch(() => {}).then(work)
    queues.set(gameId, next)
    next.finally(() => { if (queues.get(gameId) === next) queues.delete(gameId) }).catch(() => {})
    return next
  }

  async function read(gameId) {
    const raw = await host.readGameData({ gameId })
    const { data, readOnly } = upgrade('gameData', raw)
    return { data: data || {}, readOnly }
  }

  async function save(gameId, data) {
    const clean = { ...(data || {}) }
    for (const field of LEGACY_FIELDS) delete clean[field]
    const out = stamp('gameData', clean)
    await host.saveGameData({ gameId, data: out })
    return out
  }

  return {
    /** 讀本局資料：{ data, readOnly }。 */
    read: gameId => read(gameId),
    /** 讀、改、存：mutate(data) 回傳新的資料（回傳 undefined 表示不存）。較新版的資料不寫，回傳 null。 */
    update(gameId, mutate) {
      return enqueue(gameId, async () => {
        const { data, readOnly } = await read(gameId)
        if (readOnly) return null
        const next = await mutate(data)
        if (next === undefined) return data
        // 超過宿主上限：依序丟掉撤銷回退用的那一份、只作備用的順延日誌再存（設計 §7.3「容量」），還沒寫回的優先保住
        let current = next
        for (const lighten of [withoutUndone, withoutCarried]) {
          try {
            return await save(gameId, current)
          } catch (error) {
            if (error.code !== 'PJ_LIMIT_GAME_DATA') throw error
            current = lighten(current) || current
          }
        }
        return save(gameId, current)
      })
    },
  }
}
