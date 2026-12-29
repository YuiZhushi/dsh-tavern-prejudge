// 骰式（聲明規格.md §5.2 roll）：先代入 @{…}，再當骰式解析。
// 寫法：幾個項用 + 或 - 接起來，每一項是 NdM（N 省略時是 1）或整數，例如 "1d20 + 3"、"2d2"、"0"、"1d4 - 1"。
// 一組骰子後面可以加 kh（取點數最高的）或 kl（取最低的）和顆數，例如 "2d20kh1"、"4d6kh3"；顆數不寫是 1。
// 運算子後面可以再接一個負號：代入的值是負數時會變成 "1d20 + -1"（＝減 1）、"1d20 - -1"（＝加 1）。

import { PjError } from './errors.js'

const MAX_DICE = 100
const MAX_FACES = 1000

function diceError(message, text) {
  return new PjError('PJ_RULE_TYPE', '骰式寫法錯誤：' + message + '（' + String(text).slice(0, 60) + '）')
}

/** 解析骰式，回傳 [{ sign, count, faces, keep? }｜{ sign, value }]；keep 是 { high, count }。 */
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
    const match = /^(\d*)d(\d+)(?:(kh|kl)(\d*))?|^(\d+(?:\.\d+)?)/.exec(source.slice(i))
    if (!match) throw diceError('看不懂「' + source.slice(i, i + 8) + '」', text)
    if (match[2] !== undefined) {
      const count = match[1] === '' ? 1 : Number(match[1])
      const faces = Number(match[2])
      if (count < 1 || count > MAX_DICE) throw diceError('一次最多擲 ' + MAX_DICE + ' 顆骰子', text)
      if (faces < 1 || faces > MAX_FACES) throw diceError('骰子面數要在 1～' + MAX_FACES + ' 之間', text)
      const term = { sign, count, faces }
      if (match[3]) {
        const keep = match[4] === '' ? 1 : Number(match[4])
        if (keep < 1 || keep > count) throw diceError(match[3] + ' 後面的顆數要在 1～' + count + ' 之間', text)
        term.keep = { high: match[3] === 'kh', count: keep }
      }
      terms.push(term)
    } else terms.push({ sign, value: Number(match[5]) })
    i += match[0].length
    sign = 1
    first = false
  }
  if (!terms.length) throw diceError('是空的', text)
  return terms
}

/** 有天然骰點的那一組：骰式第一組骰子只採用一顆時就是它，其他時候是 null。 */
export function naturalTerm(terms) {
  const term = terms.find(item => item.faces !== undefined)
  return term && (term.keep ? term.keep.count : term.count) === 1 ? term : null
}

/**
 * 擲骰：rng() 回傳 [0, 1)。回傳 { total, faces: [每顆的點數，照擲的順序，減號的那組是負數], natural, dropped? }。
 * - natural：天然骰點（骰面上的正數），沒有就是 null。
 * - dropped：kh、kl 沒採用的是 faces 的第幾個；沒有用 kh、kl 就沒有這一欄。
 * - forcedNatural：試跑指定天然骰點；那一組只列這一顆，其他組照常擲。
 */
export function rollDice(text, rng, forcedNatural = null) {
  const terms = parseDice(text)
  const naturalFrom = naturalTerm(terms)
  let total = 0
  let natural = null
  const faces = []
  const dropped = []
  for (const term of terms) {
    if (term.value !== undefined) { total += term.sign * term.value; continue }
    const forced = term === naturalFrom && forcedNatural !== null
    const rolled = forced ? [forcedNatural] : Array.from({ length: term.count }, () => 1 + Math.floor(rng() * term.faces))
    const keep = !forced && term.keep ? term.keep : { high: true, count: rolled.length }
    // 點數相同時留先擲的
    const order = rolled.map((face, index) => ({ face, index })).sort((a, b) => (keep.high ? b.face - a.face : a.face - b.face) || a.index - b.index)
    const kept = new Set(order.slice(0, keep.count).map(item => item.index))
    rolled.forEach((face, index) => {
      if (kept.has(index)) {
        total += term.sign * face
        if (term === naturalFrom) natural = face
      } else dropped.push(faces.length)
      faces.push(term.sign * face)
    })
  }
  return { total, faces, natural, ...(dropped.length ? { dropped } : {}) }
}
