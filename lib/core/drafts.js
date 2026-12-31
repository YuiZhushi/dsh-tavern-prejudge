// 規則草稿（架構.md §4.2、介面.md §8.4.4）：存在插件資料的 drafts 底下，不跟著卡片或本局走。
// - 卡片規則的草稿以卡片 ID 區分：drafts.card[卡片 ID]
// - 本局規則的草稿以本局 ID 區分：drafts.game[本局 ID]；刪局時一起清掉
// - 每份草稿 { text, at, base }：text 是原文（有錯誤也能存），at 是存的時間（毫秒）；
//   base 是這份草稿從哪一版規則改來的（規則雜湊，當時沒有規則是空字串），和現在的規則不同時編輯器提醒。1.5.0 以前的草稿沒有 base，不提醒
// - 規則原文（草稿和套用都一樣）轉成 JSON 字串後最多 240 K 字元：瀏覽器呼叫宿主（callHost）的參數上限是 256 K（JSON 的字元數），留一點給其他參數

export const DRAFT_SCOPES = ['card', 'game']
export const MAX_RULE_TEXT = 240 * 1024

/** 原文送得送不過去（callHost 的參數上限）。 */
export function ruleTextTooLong(text) {
  return typeof text === 'string' && JSON.stringify(text).length > MAX_RULE_TEXT
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** 讀一份草稿；沒有或格式不對回傳 null。 */
export function readDraft(data, scope, key) {
  const drafts = isPlainObject(data) && isPlainObject(data.drafts) ? data.drafts : null
  const bucket = drafts && isPlainObject(drafts[scope]) ? drafts[scope] : null
  const draft = bucket && typeof key === 'string' ? bucket[key] : null
  if (!isPlainObject(draft) || typeof draft.text !== 'string') return null
  return { text: draft.text, at: typeof draft.at === 'number' ? draft.at : null, ...(typeof draft.base === 'string' ? { base: draft.base } : {}) }
}

/** 放一份草稿（draft 是 null 時刪掉）；回傳新的資料，沒變時回傳 null。 */
export function withDraft(data, scope, key, draft) {
  const base = isPlainObject(data) ? { ...data } : {}
  const drafts = isPlainObject(base.drafts) ? { ...base.drafts } : {}
  const bucket = isPlainObject(drafts[scope]) ? { ...drafts[scope] } : {}
  if (draft) bucket[key] = { text: draft.text, at: draft.at, ...(typeof draft.base === 'string' ? { base: draft.base } : {}) }
  else if (Object.prototype.hasOwnProperty.call(bucket, key)) delete bucket[key]
  else return null
  if (Object.keys(bucket).length) drafts[scope] = bucket
  else delete drafts[scope]
  if (Object.keys(drafts).length) base.drafts = drafts
  else delete base.drafts
  return base
}
