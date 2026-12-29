// 範圍鍵（聲明規格.md §1.2）：const 的表和檢定的 crit 共用。

/** 解析範圍鍵：'2-5'、'10+'、'-3'；不是範圍鍵回傳 null。 */
export function parseRangeKey(key) {
  let match = key.match(/^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/)
  if (match) return { low: Number(match[1]), high: Number(match[2]) }
  match = key.match(/^(-?\d+(?:\.\d+)?)\+$/)
  if (match) return { low: Number(match[1]), high: Infinity }
  match = key.match(/^-(\d+(?:\.\d+)?)$/)
  if (match) return { low: -Infinity, high: Number(match[1]) }
  return null
}
