// 抽選（聲明規格.md §5.2 pick）的純邏輯：從候選裡照權重抽，以及候選在紀錄裡的短名稱。

/** const 的表怎麼抽：weights（值全是數字，數字就是權重）、keys（抽鍵名）、mixed（數字和別的混用，載入時就報錯）。 */
export function tableKind(table) {
  const values = Object.values(table)
  const numbers = values.filter(value => typeof value === 'number').length
  return !numbers ? 'keys' : numbers === values.length ? 'weights' : 'mixed'
}

/**
 * 照權重抽。weights 都要大於 0；rng() 回傳 [0, 1)。回傳抽到的位置（從 0 起算），順序就是抽到的順序。
 * - allowRepeat 是 false 時抽過的拿掉；不夠抽就有幾個抽幾個。
 * - first：第一個指定抽到第幾個（試跑用），其餘照常隨機。
 */
export function drawIndexes({ weights, count, allowRepeat = false, rng, first = null }) {
  const left = weights.map((weight, index) => ({ weight, index }))
  const out = []
  while (out.length < count && left.length) {
    let at
    if (first !== null && !out.length) at = first
    else {
      // 先除以剩下最大的，加總才不會超出數字範圍
      const top = left.reduce((max, item) => Math.max(max, item.weight), 0)
      const total = left.reduce((sum, item) => sum + item.weight / top, 0)
      let point = rng() * total
      at = left.findIndex(item => (point -= item.weight / top) < 0)
      if (at < 0) at = left.length - 1 // 小數加總的誤差
    }
    out.push(left[at].index)
    if (!allowRepeat) left.splice(at, 1)
  }
  return out
}

const NAME_KEYS = ['名稱', '名字', '姓名', '名', 'name', 'title', 'id']
const NAME_MAX = 30

/** 候選在紀錄裡的短名稱：物件的鍵名、內容裡的名稱欄位，都沒有就取內容開頭。 */
export function candidateName(value, key = null) {
  const cut = text => (text.length > NAME_MAX ? text.slice(0, NAME_MAX) + '…' : text)
  if (value === null || typeof value !== 'object') return cut(String(value))
  if (typeof key === 'string') return cut(key)
  if (!Array.isArray(value)) {
    const field = NAME_KEYS.find(name => Object.prototype.hasOwnProperty.call(value, name) && ['string', 'number'].includes(typeof value[name]) && value[name] !== '')
    if (field) return cut(String(value[field]))
  }
  return cut(JSON.stringify(value))
}
