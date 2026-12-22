// 純 JS、同步的雜湊與亂數（架構.md §2）：瀏覽器試跑和 Node 正式裁定得到逐字相同的結果。
// 不用 Buffer、node:crypto、Web Crypto。

/** UTF-8 位元組數；宿主的 64 KB、256 KB 都用位元組算。 */
export function utf8Bytes(text) {
  return new TextEncoder().encode(String(text)).length
}

/** 值序列化成 JSON 後的 UTF-8 位元組數。 */
export function jsonBytes(value) {
  return utf8Bytes(JSON.stringify(value === undefined ? null : value))
}

/** cyrb53：53 位元雜湊，回傳數字。 */
export function cyrb53(text, seed = 0) {
  const str = String(text)
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return 4294967296 * (2097151 & h2) + (h1 >>> 0)
}

/** 文字雜湊，固定 14 位十六進位，用於規則雜湊、正文雜湊。 */
export function hashText(text) {
  return cyrb53(text).toString(16).padStart(14, '0')
}

/** 物件雜湊：鍵排序後序列化，鍵的順序不影響結果。 */
export function hashValue(value) {
  return hashText(stableStringify(value))
}

export function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value === undefined ? null : value)
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']'
  const keys = Object.keys(value).filter(key => value[key] !== undefined).sort()
  return '{' + keys.map(key => JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}'
}

/** sfc32 亂數產生器；種子由一串文字決定（設計.md §3.4）。回傳 () => [0, 1) 的函式。 */
export function createRng(seedText) {
  const text = String(seedText)
  let a = cyrb53(text, 1) >>> 0
  let b = cyrb53(text, 2) >>> 0
  let c = cyrb53(text, 3) >>> 0
  let d = cyrb53(text, 4) >>> 0
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0
    let t = (a + b) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    d = (d + 1) | 0
    t = (t + d) | 0
    c = (c + t) | 0
    return (t >>> 0) / 4294967296
  }
  for (let i = 0; i < 12; i++) next()
  return next
}

/** 擲骰種子：gameId + turn + 原始輸入 + 重算序號 + 步驟位置 + 本輪第幾次執行（設計.md §3.4）。 */
export function diceSeed({ gameId, turn, rawInput, rejudge, stepPath, occurrence }) {
  return [gameId, turn, hashText(rawInput || ''), rejudge || 0, stepPath, occurrence || 0].join('|')
}
