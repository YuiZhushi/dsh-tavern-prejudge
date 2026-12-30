// 規則與本局副本（設計.md §9.1、§9.3）。
// 聲明裡分兩種東西：規則（整份取用）和卡片層的一般設定（逐項合併，見 settings.js 的 cardSettingsOf）。
// 本局副本只複製規則；卡片層設定照樣從卡片讀，這樣每個設定只有一個「來自 卡片」的來源。

import { hashText } from './hash.js'

/** 聲明裡屬於規則的最上層鍵。polish 另外處理：只有 enabled 以外的欄位是規則。 */
export const RULE_KEYS = ['format', 'version', 'const', 'formulas', 'materials', 'stages', 'outline', 'frontstage', 'volumes', 'settle']
/** polish 裡屬於規則的欄位（enabled 是設定）。 */
export const POLISH_RULE_KEYS = ['context', 'guide', 'max', 'runWhenEmpty']

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** 從聲明取出規則的部分（深拷貝）。不是物件時回傳 null。 */
export function rulesOf(declaration) {
  if (!isPlainObject(declaration)) return null
  const out = {}
  for (const key of RULE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(declaration, key)) out[key] = structuredClone(declaration[key])
  }
  if (isPlainObject(declaration.polish)) {
    const polish = {}
    for (const key of POLISH_RULE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(declaration.polish, key)) polish[key] = structuredClone(declaration.polish[key])
    }
    if (Object.keys(polish).length) out.polish = polish
  }
  return out
}

/** 從聲明取出設定的部分（規則以外的一切，深拷貝），和 rulesOf 互補。不是物件時回傳 {}。 */
export function settingsPartOf(declaration) {
  if (!isPlainObject(declaration)) return {}
  const out = {}
  for (const key of Object.keys(declaration)) {
    if (RULE_KEYS.includes(key)) continue
    if (key === 'polish' && isPlainObject(declaration.polish)) {
      const polish = {}
      for (const inner of Object.keys(declaration.polish)) {
        if (!POLISH_RULE_KEYS.includes(inner)) polish[inner] = structuredClone(declaration.polish[inner])
      }
      if (Object.keys(polish).length) out.polish = polish
      continue
    }
    out[key] = structuredClone(declaration[key])
  }
  return out
}

/**
 * 把規則和設定合回一份聲明（卡片規則編輯器套用時用：規則換新、卡片原本的設定照留）。
 * 規則在前、設定在後；polish 兩邊的欄位合成一個物件。
 */
export function joinDeclaration(rules, settings) {
  const out = { ...(isPlainObject(rules) ? structuredClone(rules) : {}) }
  for (const [key, value] of Object.entries(isPlainObject(settings) ? settings : {})) {
    if (key === 'polish' && isPlainObject(value) && isPlainObject(out.polish)) out.polish = { ...out.polish, ...structuredClone(value) }
    else out[key] = structuredClone(value)
  }
  return out
}

/** 規則的雜湊：卡片改過規則沒有（只比規則，改卡片層設定不算）。 */
export function rulesHash(declaration) {
  const rules = rulesOf(declaration)
  return rules ? hashText(JSON.stringify(rules)) : null
}

/**
 * 本局資料裡的副本：{ rules, cardHash, turn, createdAt }。
 * 格式不對時回傳 null（當作沒有副本）。
 */
export function readCopy(gameData) {
  const copy = gameData && gameData.rules
  if (!isPlainObject(copy) || !isPlainObject(copy.rules)) return null
  return {
    rules: copy.rules,
    cardHash: typeof copy.cardHash === 'string' ? copy.cardHash : null,
    turn: Number.isInteger(copy.turn) ? copy.turn : null,
    createdAt: typeof copy.createdAt === 'number' ? copy.createdAt : null,
  }
}

/** 建立副本：複製卡片當下的規則，記下規則雜湊。 */
export function makeCopy(declaration, { turn = null, now = Date.now() } = {}) {
  const rules = rulesOf(declaration)
  if (!rules) return null
  return { rules, cardHash: rulesHash(declaration), turn: Number.isInteger(turn) ? turn : null, createdAt: now }
}

/** 本局資料的直通開關（設計 §9.1：和 settings 並列）。 */
export function manualPassthrough(gameData) {
  return !!(gameData && gameData.passthrough === true)
}

/** 本局層設定（本局資料的 settings）。 */
export function gameSettingsOf(gameData) {
  const settings = gameData && gameData.settings
  return isPlainObject(settings) ? settings : null
}
