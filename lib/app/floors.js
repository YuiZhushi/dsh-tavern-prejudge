// 樓層索引（架構.md §5.3）：每局劇情裡有哪些輪，用來把 DSH 輪號換成樓層數、照樓數分頁。
// 宿主沒有「第幾樓」的接口，只能用 getHistory 從第 1 輪數起，一次 50 個輪號。數過的段落留在記憶體，劇情一變就丟掉。
// 人物卡腳本刪掉中間的樓時宿主不通知，所以最多只留 KEEP_MS。

import { floorOf, hasTurn } from '../core/floors.js'

const PAGE = 50
// 同時讀幾段（長局第一次打開面板時）
const PARALLEL = 4
const KEEP_GAMES = 64
// 夠同一次畫面更新的幾個查詢共用
const KEEP_MS = 5000
export const INPUT_PREVIEW = 80

export function createFloors(host, { now = () => Date.now() } = {}) {
  const games = new Map() // gameId → { blocks: Map(段 → Promise<rows>), latest, at }
  let caching = false

  function boxOf(gameId, latest) {
    let box = games.get(gameId)
    // 最新輪號變小：回退過，數過的不算數；留太久的也重數
    if (!box || latest < box.latest || now() - box.at >= KEEP_MS) box = { blocks: new Map(), latest, at: now() }
    box.latest = latest
    games.delete(gameId)
    games.set(gameId, box)
    while (games.size > KEEP_GAMES) games.delete(games.keys().next().value)
    return box
  }

  function readBlock(gameId, box, index, latest) {
    const from = index * PAGE + 1
    const to = Math.min(latest, from + PAGE - 1)
    // 整段都比最新一輪舊才留著；最新那一段隨時會多一輪（結算完），每次重讀
    const keep = caching && from + PAGE - 1 < latest
    if (keep && box.blocks.has(index)) return box.blocks.get(index)
    const work = host.readHistory({ gameId, from, to }).then(rows => rows.map(row => ({ turn: row.turn, input: String(row.input || '').slice(0, INPUT_PREVIEW) })))
    if (keep) {
      box.blocks.set(index, work)
      work.catch(() => { if (box.blocks.get(index) === work) box.blocks.delete(index) })
    }
    return work
  }

  /**
   * 這一局目前的樓層。rows 是寫完的正文 [{ turn, input }]，舊的在前（還在結算的最新一輪不在裡面）。
   * floorOf(turn) 是樓層數；has(turn) 是這一輪還在不在劇情裡（含還在結算的最新一輪）。讀不到歷史就丟錯。
   */
  async function index(gameId) {
    const state = await host.getTurnState({ gameId })
    const latest = state && Number.isInteger(state.turn) && state.turn > 0 ? state.turn : 0
    const box = boxOf(gameId, latest)
    const count = Math.ceil(latest / PAGE)
    const rows = []
    for (let start = 0; start < count; start += PARALLEL) {
      const batch = []
      for (let at = start; at < Math.min(count, start + PARALLEL); at++) batch.push(readBlock(gameId, box, at, latest))
      for (const list of await Promise.all(batch)) rows.push(...list)
    }
    const turns = rows.map(row => row.turn)
    return { latest, rows, floorOf: turn => floorOf(turns, turn), has: turn => hasTurn(turns, turn) || (latest > 0 && turn === latest) }
  }

  return {
    index,
    /** 讀不到時不丟錯：floorOf 一律回 null，畫面改寫 DSH 輪號。 */
    async indexOrNone(gameId) {
      return index(gameId).catch(() => ({ latest: 0, rows: [], floorOf: () => null, has: () => false }))
    },
    /** 收得到劇情變動的通知才留著數過的段落。 */
    setCaching(on) { caching = !!on },
    /** 回退、重新生成、編輯、分支、刪局：數過的全部丟掉。 */
    forget(gameId) { games.delete(gameId) },
  }
}
