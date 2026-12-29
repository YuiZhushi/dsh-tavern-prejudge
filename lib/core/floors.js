// 樓層數（設計.md §3.1、介面.md「輪號」）：畫面上的「第 N 輪」是這則正文在劇情裡排第幾，開場白是 1，和 DSH 的「第 N 樓」相同。
// 存取時間線、程式之間傳遞仍用 DSH 的輪號（turn）；這裡只管換算，不讀資料。

/** 排序好的輪號裡，比 turn 小的有幾個。 */
function countBefore(turns, turn) {
  let low = 0
  let high = turns.length
  while (low < high) {
    const mid = (low + high) >> 1
    if (turns[mid] < turn) low = mid + 1
    else high = mid
  }
  return low
}

/**
 * 輪號 → 樓層數。turns 是目前劇情裡寫完的正文的輪號，由小到大。
 * 算法是「前面有幾則正文，再加一」，所以三種輪號都對得上：存檔輪號、比實際存檔輪號小的劇情輪號（預估值）、還沒結算完的最新一輪。
 */
export function floorOf(turns, turn) {
  return Number.isInteger(turn) && turn > 0 ? countBefore(turns, turn) + 1 : null
}

/** 目前劇情裡有沒有這一輪。 */
export function hasTurn(turns, turn) {
  return Number.isInteger(turn) && turns[countBefore(turns, turn)] === turn
}

const NOTE = /第 (\d+(?:、\d+)*) 輪/g
const LABEL = /(歷史 (?:正文|玩家)（)第 (\d+) 輪）/g

/** 後端提醒裡的「第 N 輪」換成樓層數。「」裡是作者寫的名字，不動。floor(turn) 回傳數字或 null（null 就照原樣）。 */
export function relabelNote(text, floor) {
  if (typeof text !== 'string') return text
  return text.split(/(「[^」]*」)/).map((part, index) => (index % 2 ? part
    : part.replace(NOTE, (all, list) => '第 ' + list.split('、').map(item => floor(Number(item)) ?? item).join('、') + ' 輪'))).join('')
}

/** 提示詞結構裡歷史段落的名稱（writer-request.js）換成樓層數；快取說明引用的也是這個名稱。floor 回 null（讀不到歷史、那一輪已回退）就寫明是 DSH 輪號。 */
export function relabelHistory(text, floor) {
  return typeof text === 'string' ? text.replace(LABEL, (all, head, turn) => {
    const no = floor(Number(turn))
    return head + (no === null ? 'DSH 第 ' + turn + ' 號）' : '第 ' + no + ' 輪）')
  }) : text
}

/**
 * 一份提示詞結構（passthrough.js 的 requestsOf）換成樓層數，給畫面用；送出的內容不動。index 是 lib/app/floors.js 的索引。
 * 歷史段落的輪號是確定的存檔輪號，已經不在劇情裡就不換算；提醒裡的可能是預估的劇情輪號，一律換算。
 */
export function relabelRequests(value, index) {
  const present = turn => (index.has(turn) ? index.floorOf(turn) : null)
  const relabel = node => ({ ...node, label: relabelHistory(node.label, present), ...(Array.isArray(node.children) ? { children: node.children.map(relabel) } : {}) })
  return {
    ...value,
    cache: relabelHistory(value.cache, present),
    ...(Array.isArray(value.notes) ? { notes: value.notes.map(note => relabelNote(note, index.floorOf)) } : {}),
    ...(Array.isArray(value.list) ? { list: value.list.map(item => ({ ...item, ...(Array.isArray(item.tree) ? { tree: item.tree.map(relabel) } : {}) })) } : {}),
  }
}

/** 文字裡有沒有要換的輪號（沒有就不用讀歷史）。 */
export function mentionsTurn(texts) {
  return (Array.isArray(texts) ? texts : []).some(text => typeof text === 'string' && /第 \d+(?:、\d+)* 輪/.test(text))
}
