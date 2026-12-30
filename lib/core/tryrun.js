// 試跑與模板預覽的純邏輯（設計.md §10.2 第 3、4 點，介面.md §8.4.2、§8.4.3）。
// - diceSteps：從聲明找出所有擲骰、抽選步驟，試跑前就能指定結果；迴圈裡的步驟標 loop（指定的值套到每一次）。
//   檢定（check）標 target：natural 填天然骰點（faces 是面數）、total 填總和、auto 要代入後才知道。抽選（pick）的 target 是 pick：填第幾個候選，dice 是來源。
// - pendingQuestion：手動作答時送到瀏覽器的題目（拿掉作用域這種送不過去的東西）。
// - previewTargets：預覽下拉能選的東西：每份材料、每個 note、大綱模板、frontstage 的 normal 和 fallback。
// - placeholderStage：還沒試跑過的階段，讀它的結果時顯示「‹路徑：試跑後才有›」。

import { naturalOfTemplate } from './check.js'

export const TRYRUN_IDLE_MS = 10 * 60 * 1000

const LOOP_KEYS = ['repeat', 'for', 'while']

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function join(path, key) {
  if (typeof key === 'number') return path + '[' + key + ']'
  return path ? path + '.' + key : key
}

/**
 * 聲明裡的擲骰、抽選步驟：[{ key, type, stage, at, dice, label, name, loop, target, faces }]。
 * key 是 程序執行時用的 階段id:步驟路徑（app/ruling.js 的 rngFor），at 例如 stages[1].steps[2]。
 */
export function diceSteps(declaration) {
  const out = []
  const stages = isObject(declaration) && Array.isArray(declaration.stages) ? declaration.stages : []
  stages.forEach((stage, index) => {
    if (!isObject(stage) || stage.type !== 'program' || !Array.isArray(stage.steps) || typeof stage.id !== 'string') return
    const walk = (steps, path, loop) => {
      if (!Array.isArray(steps)) return
      steps.forEach((step, stepIndex) => {
        if (!isObject(step)) return
        const at = join(path, stepIndex)
        const type = ['roll', 'check', 'pick'].find(key => Object.prototype.hasOwnProperty.call(step, key))
        if (type) {
          const { natural, faces } = type === 'check' ? naturalOfTemplate(step.dice) : { natural: 'no', faces: null }
          out.push({ key: stage.id + ':' + at, type, stage: stage.id, at, dice: String((type === 'pick' ? step.from : step.dice) ?? ''), label: typeof step.label === 'string' ? step.label : null, name: String(step[type]), loop, target: type === 'pick' ? 'pick' : { yes: 'natural', no: 'total', unknown: 'auto' }[natural], faces })
        }
        const inLoop = loop || LOOP_KEYS.some(key => Object.prototype.hasOwnProperty.call(step, key))
        if (Array.isArray(step.then)) walk(step.then, join(at, 'then'), loop)
        if (Array.isArray(step.else)) walk(step.else, join(at, 'else'), loop)
        if (Array.isArray(step.do)) walk(step.do, join(at, 'do'), inLoop)
        if (isObject(step.cases)) for (const [key, list] of Object.entries(step.cases)) walk(list, join(join(at, 'cases'), key), loop)
        if (Array.isArray(step.default)) walk(step.default, join(at, 'default'), loop)
      })
    }
    walk(stage.steps, 'stages[' + index + '].steps', false)
  })
  return out
}

/** 指定的骰子結果整理成 key → 整數；空白、不是整數的略過。 */
export function cleanDice(input) {
  const out = {}
  if (!isObject(input)) return out
  for (const [key, value] of Object.entries(input)) {
    const number = typeof value === 'string' && value.trim() ? Number(value.trim()) : value
    if (Number.isSafeInteger(number)) out[key] = number
  }
  return out
}

/** 手動作答要給瀏覽器的一題（作用域、原始判斷物件不送）。 */
export function pendingQuestion(question) {
  return {
    qid: question.qid,
    judgmentId: question.judgmentId,
    key: question.key === undefined ? null : question.key,
    ask: question.ask,
    type: question.type,
    options: question.options || null,
    fields: question.fields || null,
    min: question.min,
    max: question.max,
    integer: question.integer === true,
    allowNone: !!(question.judgment && question.judgment.allowNone === true),
    default: question.default === undefined ? null : question.default,
  }
}

/** 預覽能選的東西：[{ id, kind, name, label }]。kind：material、outline、frontstage。 */
export function previewTargets(declaration) {
  const out = []
  if (!isObject(declaration)) return out
  for (const [name, material] of Object.entries(isObject(declaration.materials) ? declaration.materials : {})) {
    if (!isObject(material)) continue
    out.push({ id: 'material:' + name, kind: 'material', name, from: typeof material.from === 'string' ? material.from : null, label: typeof material.label === 'string' && material.label ? material.label : name })
  }
  // 大綱模板一律列出：沒寫 outline.template 時用預設模板（custom: false）
  out.push({ id: 'outline', kind: 'outline', name: 'outline', label: null, custom: !!(isObject(declaration.outline) && typeof declaration.outline.template === 'string') })
  const frontstage = isObject(declaration.frontstage) ? declaration.frontstage : {}
  for (const which of ['normal', 'fallback']) if (Array.isArray(frontstage[which])) out.push({ id: 'frontstage:' + which, kind: 'frontstage', name: which, label: null })
  return out
}

/** 預覽出錯是因為拿佔位文字去計算時，換成說得清楚的訊息。 */
export function previewMessage(message) {
  return String(message).includes('：試跑後才有›') ? '這裡要用階段結果計算或比較，先試跑一次才能預覽' : message
}

/** 佔位文字。 */
export function placeholderText(path) {
  return '‹' + path + '：試跑後才有›'
}

/**
 * 還沒試跑過的階段：讀任何一個鍵都拿到佔位文字（例如 route.place → ‹route.place：試跑後才有›）。
 * 讀的地方（formula.js）用 hasOwnProperty 判斷有沒有這個鍵，所以要讓每個鍵都「有」。
 * checks 是這個階段的檢定名字：它們再往下讀一層（battle.hit.tone → ‹battle.hit.tone：試跑後才有›）。
 * 放進作用域時要先用 makeRef 包好：它連 value、path 也說「有」，scope.set 會誤以為它已經是參考。
 */
export function placeholderStage(id, checks = []) {
  const child = key => checks.includes(key) ? placeholderStage(id + '.' + key) : placeholderText(id + '.' + key)
  return new Proxy({}, {
    get(target, key) {
      if (typeof key !== 'string') return undefined
      if (key === 'toJSON') return () => placeholderText(id)
      return child(key)
    },
    has(target, key) { return typeof key === 'string' },
    getOwnPropertyDescriptor(target, key) {
      if (typeof key !== 'string') return undefined
      return { value: child(key), writable: false, enumerable: false, configurable: true }
    },
    ownKeys() { return [] },
  })
}
