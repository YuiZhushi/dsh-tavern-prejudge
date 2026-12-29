// 檢定 check（聲明規格.md §5.2）：分檔 bands、大成功大失敗 crit、算出結果。
// 載入檢查（declaration.js）和執行（program.js）共用同一套解析。

import { parseDice, naturalTerm } from './dice.js'
import { parseRangeKey } from './ranges.js'

/** check 結果的固定欄位；載入檢查只准讀這些。 */
export const CHECK_FIELDS = ['total', 'dc', 'margin', 'tone', 'ok', 'natural', 'crit']
/** 可以寫門檻的檔，由好到壞；都不到就是 terrible。 */
export const BAND_ORDER = ['great', 'good', 'mixed', 'bad']
export const DEFAULT_BANDS = { great: 10, good: 5, mixed: 0, bad: -9 }

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** 分檔有什麼問題：{ errors: [文字], warnings: [文字] }。 */
export function bandProblems(bands) {
  const errors = []
  const warnings = []
  if (!isObject(bands) || !Object.keys(bands).length) return { errors: ['bands 要是物件，至少一檔，例如 { "great": 10, "good": 5, "mixed": 0, "bad": -9 }'], warnings }
  for (const [name, value] of Object.entries(bands)) {
    if (!BAND_ORDER.includes(name)) errors.push('bands 沒有「' + name + '」這一檔；能寫的是 ' + BAND_ORDER.join('、') + (name === 'terrible' ? '（都不到就是 terrible，不用寫）' : ''))
    else if (typeof value !== 'number' || !Number.isFinite(value)) errors.push('bands 的「' + name + '」要寫數字')
  }
  if (errors.length) return { errors, warnings }
  const used = BAND_ORDER.filter(name => Object.prototype.hasOwnProperty.call(bands, name))
  for (let i = 1; i < used.length; i++) {
    if (bands[used[i]] >= bands[used[i - 1]]) errors.push('bands 的數字要由大到小：「' + used[i] + '」要比「' + used[i - 1] + '」小')
  }
  if (errors.length) return { errors, warnings }
  // ok 看差值 ≥ 0；過關的最低一檔不是從 0 開始時，檔位和 ok 會對不上
  const passing = used.filter(name => name !== 'bad')
  if (!passing.length || bands[passing[passing.length - 1]] !== 0) warnings.push('檔位和 ok 會對不上：ok 是差值 0 以上，great、good、mixed 裡最低的一檔建議寫 0')
  return { errors, warnings }
}

/** 差值 → 檔位；有小數也一樣用「大於等於」比，不取整。 */
export function toneOf(margin, bands = DEFAULT_BANDS) {
  return BAND_ORDER.find(name => Object.prototype.hasOwnProperty.call(bands, name) && margin >= bands[name]) || 'terrible'
}

/** crit 的一個值 → { low, high }；看不懂回傳 null。收正整數（也可以寫成文字）和三種範圍鍵。 */
function critRange(value) {
  if (Number.isInteger(value)) return value >= 1 ? { low: value, high: value } : null
  if (typeof value !== 'string') return null
  if (/^[1-9]\d*$/.test(value)) return { low: Number(value), high: Number(value) }
  const range = parseRangeKey(value)
  if (!range || range.low > range.high || range.high < 1) return null
  if ([range.low, range.high].some(item => Number.isFinite(item) && !Number.isInteger(item))) return null
  return range
}

/** 解析 crit：{ errors, ranges: { great?, terrible? } }。 */
export function parseCrit(crit) {
  const errors = []
  const ranges = {}
  if (!isObject(crit) || !Object.keys(crit).length) return { errors: ['crit 要是物件，例如 { "great": 20, "terrible": 1 }'], ranges }
  for (const [name, value] of Object.entries(crit)) {
    if (name !== 'great' && name !== 'terrible') { errors.push('crit 只能寫 great、terrible，沒有「' + name + '」'); continue }
    const range = critRange(value)
    if (!range) errors.push('crit 的「' + name + '」要寫骰面點數（20）或範圍（"96+"、"1-5"、"-3" 是 3 以下）')
    else ranges[name] = range
  }
  if (!errors.length && ranges.great && ranges.terrible && ranges.great.low <= ranges.terrible.high && ranges.terrible.low <= ranges.great.high) errors.push('crit 的 great 和 terrible 範圍重疊')
  return { errors, ranges }
}

/** 算出檢定結果（CHECK_FIELDS）。margin 永遠是原始差值；crit 命中時檔位和 ok 照 crit。 */
export function gradeCheck({ total, dc, natural = null, under = false, bands = DEFAULT_BANDS, crit = null }) {
  const margin = under ? dc - total : total - dc
  let hit = null
  if (crit && natural !== null) {
    const { ranges } = parseCrit(crit)
    hit = ['great', 'terrible'].find(name => ranges[name] && natural >= ranges[name].low && natural <= ranges[name].high) || null
  }
  return { total, dc, margin, tone: hit || toneOf(margin, bands), ok: hit ? hit === 'great' : margin >= 0, natural, crit: hit }
}

/**
 * 骰式（可能含 @{…}）有沒有天然骰點：'yes'｜'no'｜'unknown'（要代入後才知道）。
 * faces 是那顆骰子的面數，只有 'yes' 才有。
 */
export function naturalOfTemplate(dice) {
  const text = typeof dice === 'number' ? String(dice) : typeof dice === 'string' ? dice : ''
  const cut = text.indexOf('@')
  let fixed = text
  if (cut >= 0) {
    // 只看 @ 前面寫死的部分，而且要以 + 或 - 結尾（「1d2@{x}」的骰面還沒寫完）
    const before = text.slice(0, cut).trim()
    if (!/[+-]$/.test(before)) return { natural: 'unknown', faces: null }
    fixed = before.replace(/[+\-\s]+$/, '')
  }
  let terms
  try { terms = parseDice(fixed) } catch { return { natural: 'unknown', faces: null } }
  const dieTerm = terms.find(term => term.faces !== undefined)
  if (!dieTerm) return { natural: cut >= 0 ? 'unknown' : 'no', faces: null }
  const term = naturalTerm(terms)
  return term ? { natural: 'yes', faces: term.faces } : { natural: 'no', faces: null }
}
