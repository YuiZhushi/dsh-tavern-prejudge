// 骰式（聲明規格.md §5.2 roll）：先代入 @{…}，再當骰式解析。
// 寫法：幾個項用 + 或 - 接起來，每一項是 NdM（N 省略時是 1）或整數，例如 "1d20 + 3"、"2d2"、"0"、"1d4 - 1"。
// 運算子後面可以再接一個負號：代入的值是負數時會變成 "1d20 + -1"（＝減 1）、"1d20 - -1"（＝加 1）。

import { PjError } from './errors.js'

const MAX_DICE = 100
const MAX_FACES = 1000

function diceError(message, text) {
  return new PjError('PJ_RULE_TYPE', '骰式寫法錯誤：' + message + '（' + String(text).slice(0, 60) + '）')
}

/** 解析骰式，回傳 [{ sign, count, faces }｜{ sign, value }]。 */
export function parseDice(text) {
  if (typeof text === 'number' && Number.isFinite(text)) return [{ sign: 1, value: text }]
  if (typeof text !== 'string' || !text.trim()) throw diceError('是空的', text)
  const source = text.replace(/\s+/g, '').toLowerCase()
  const terms = []
  let i = 0
  let sign = 1
  let first = true
  while (i < source.length) {
    if (source[i] === '+' || source[i] === '-') {
      // 前一項後面的運算子；開頭的負號也接受
      sign = source[i] === '-' ? -1 : 1
      i++
      if (source[i] === '-') { sign = -sign; i++ }
      if (i >= source.length) throw diceError('結尾多了一個運算子', text)
    } else if (!first) throw diceError('項和項之間要用 + 或 -', text)
    const match = /^(\d*)d(\d+)|^(\d+(?:\.\d+)?)/.exec(source.slice(i))
    if (!match) throw diceError('看不懂「' + source.slice(i, i + 8) + '」', text)
    if (match[2] !== undefined) {
      const count = match[1] === '' ? 1 : Number(match[1])
      const faces = Number(match[2])
      if (count < 1 || count > MAX_DICE) throw diceError('一次最多擲 ' + MAX_DICE + ' 顆骰子', text)
      if (faces < 1 || faces > MAX_FACES) throw diceError('骰子面數要在 1～' + MAX_FACES + ' 之間', text)
      terms.push({ sign, count, faces })
    } else terms.push({ sign, value: Number(match[3]) })
    i += match[0].length
    sign = 1
    first = false
  }
  if (!terms.length) throw diceError('是空的', text)
  return terms
}

/** 擲骰：rng() 回傳 [0, 1)。回傳 { total, faces: [每顆的點數] }。 */
export function rollDice(text, rng) {
  const terms = parseDice(text)
  let total = 0
  const faces = []
  for (const term of terms) {
    if (term.value !== undefined) { total += term.sign * term.value; continue }
    for (let n = 0; n < term.count; n++) {
      const face = 1 + Math.floor(rng() * term.faces)
      faces.push(term.sign * face)
      total += term.sign * face
    }
  }
  return { total, faces }
}
