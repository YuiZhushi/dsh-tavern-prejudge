// 統一的錯誤物件（架構.md §6.1）與錯誤碼表（架構.md 附錄 A）。
// core 只丟 PjError；host 把宿主與模型服務的錯誤轉成 PjError；app 依 kind 決定去向。

export const KINDS = ['rule', 'model', 'timeout', 'stale', 'limit', 'abort', 'bug']

// 錯誤碼 → kind。新增錯誤碼加在這裡；不改既有錯誤碼的意思。
export const ERROR_CODES = {
  PJ_RULE_LOAD_FAILED: 'rule',
  PJ_RULE_PATH_MISSING: 'rule',
  PJ_RULE_TYPE: 'rule',
  PJ_RULE_DIV_ZERO: 'rule',
  PJ_RULE_LOOP_LIMIT: 'rule',
  PJ_RULE_CHANGE_INVALID: 'rule',
  PJ_RULE_TEMPLATE: 'rule',
  PJ_MODEL_NETWORK: 'model',
  PJ_MODEL_RATE_LIMIT: 'model',
  PJ_MODEL_AUTH: 'model',
  PJ_MODEL_SAFETY: 'model',
  PJ_MODEL_PARSE: 'model',
  PJ_MODEL_EMPTY: 'model',
  PJ_MODEL_NOT_CONFIGURED: 'model',
  PJ_TIMEOUT_JUDGE: 'timeout',
  PJ_TIMEOUT_WRITE: 'timeout',
  PJ_TIMEOUT_SETTLE: 'timeout',
  PJ_TIMEOUT_SUMMARY: 'timeout',
  PJ_SETTING_INVALID: 'rule',
  PJ_STALE: 'stale',
  PJ_CARD_CHANGED: 'stale',
  PJ_LIMIT_SIZE: 'limit',
  PJ_LIMIT_GAME_DATA: 'limit',
  PJ_LIMIT_CALLS: 'limit',
  PJ_MATERIAL_UNAVAILABLE: 'model',
  PJ_ABORTED: 'abort',
  PJ_INTERNAL: 'bug',
}

// 宿主的失敗契約只接受這個字元集（body-generation-failure.js），stage 一律用序號。
export const HOST_SAFE_TOKEN = /^[a-zA-Z0-9_.:-]{1,96}$/

export const PjError = class PjError extends Error {
  constructor(code, message, options = {}) {
    super(message || code)
    this.name = 'PjError'
    this.code = Object.prototype.hasOwnProperty.call(ERROR_CODES, code) ? code : 'PJ_INTERNAL'
    this.kind = ERROR_CODES[this.code]
    this.stage = options.stage || ''
    this.detail = options.detail || null
  }
}

export function isPjError(error) {
  return Boolean(error) && error.name === 'PjError' && typeof error.code === 'string' && typeof error.kind === 'string'
}

/** 不認得的錯誤一律當成 bug（架構.md §6.2），絕不讓它讓整輪停住。 */
export function toPjError(error, stage) {
  if (isPjError(error)) return error
  const message = error && typeof error.message === 'string' ? error.message : String(error)
  return new PjError('PJ_INTERNAL', '插件內部錯誤', { stage: stage || '', detail: { message: message.slice(0, 500) } })
}

/** 規則錯誤的簡寫：path 是 JSON 路徑或步驟位置。 */
export function ruleError(code, message, path) {
  return new PjError(code, message, { detail: { path: path || '' } })
}
