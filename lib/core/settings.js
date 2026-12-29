// 三層設定合併（設計.md §9.1）：插件內建 < 用戶 < 卡片 < 本局，一般設定逐項（逐鍵）覆蓋。
// 規則（stages、materials…）不在這裡：規則整份取用，見 rules.js。

import { DEFAULT_TEXTS, TEXT_KEYS_NOT_ON_CARD } from './texts.js'
import { ADJUSTABLE_LIMITS } from './limits.js'
import { defaultAllowed } from './known-plugins.js'

export const LAYERS = ['user', 'card', 'game']

const limitDefaults = {}
for (const [key, spec] of Object.entries(ADJUSTABLE_LIMITS)) limitDefaults[key] = spec.default

export const DEFAULT_SETTINGS = {
  models: { judge: null, polish: null, writer: null, summary: null },
  timeouts: { judgeTotal: 120, judgeCall: 45, polish: 40, summary: 120 },
  calls: { maxOutput: 1500, maxInput: 10000, maxQuestions: 20, parallel: 2, perTurn: 12 },
  history: { keep: 15000, low: 25000, high: 40000, summaryTotal: 8000, maxVolumes: 10 },
  limits: limitDefaults,
  texts: DEFAULT_TEXTS,
  polish: { enabled: false },
  allowSections: { writer: {}, polish: {}, judge: {} },
  sectionPlacement: {},
  presetEntries: {},
  display: { turnSummary: true, streamPreview: true, previewInterval: 0.5, fullRecord: false, language: 'auto' },
}

// 每個頂層鍵能在哪幾層設定。
export const SETTING_LAYERS = {
  models: ['user', 'game'],
  timeouts: ['user', 'game'],
  calls: ['user', 'game'],
  history: ['user', 'game'],
  limits: ['user', 'game'],
  texts: ['user', 'card', 'game'],
  polish: ['user', 'card', 'game'],
  allowSections: ['user', 'card', 'game'],
  sectionPlacement: ['user', 'card', 'game'],
  presetEntries: ['user', 'game'],
  display: ['user', 'game'],
}

// 比整組更嚴的個別設定：介面語言是整個插件的介面，只放用戶層。
export const PATH_LAYERS = { 'display.language': ['user'] }

// 數值設定的範圍（超出就忽略並提醒）。
const NUMBER_RANGES = {
  'timeouts.judgeTotal': [10, 600], 'timeouts.judgeCall': [5, 300], 'timeouts.polish': [5, 300], 'timeouts.summary': [10, 600],
  'calls.maxOutput': [200, 20000], 'calls.maxInput': [1000, 200000], 'calls.maxQuestions': [1, 100],
  'calls.parallel': [1, 16], 'calls.perTurn': [1, 200],
  'history.keep': [1000, 200000], 'history.low': [2000, 400000], 'history.high': [3000, 800000],
  'history.summaryTotal': [1000, 60000], 'history.maxVolumes': [2, 100],
  'display.previewInterval': [0.2, 5],
}
for (const [key, spec] of Object.entries(ADJUSTABLE_LIMITS)) NUMBER_RANGES['limits.' + key] = [spec.min, spec.max]

const ENUMS = { 'display.language': ['auto', 'hant', 'hans'] }
// 鍵名不固定的物件：鍵是插件 ID 或條目 ID，值是列舉或是非。
const MAP_VALUES = {
  'allowSections.writer': ['allow', 'block'],
  'allowSections.polish': ['allow', 'block'],
  'allowSections.judge': ['allow', 'block'],
  sectionPlacement: ['external', 'preset'],
  presetEntries: 'boolean',
}
// 模型設定整筆當一個值，不再往下逐鍵合併。
const LEAF_OBJECTS = ['models.judge', 'models.polish', 'models.writer', 'models.summary']

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validModel(value) {
  return value === null || (isPlainObject(value) && typeof value.provider === 'string' && typeof value.model === 'string'
    && Object.keys(value).every(key => ['provider', 'model', 'reasoningEffort'].includes(key)))
}

/**
 * 檢查一層的設定，回傳只含合法項目的副本和提醒。
 * layer：user／card／game。卡片層多一條規則：texts.writer.system 不採用，polish 只認 enabled。
 */
export function sanitizeLayer(raw, layer) {
  const warnings = []
  const clean = {}
  if (raw === undefined || raw === null) return { clean, warnings }
  if (!isPlainObject(raw)) return { clean, warnings: [{ path: '', message: '設定必須是物件' }] }
  for (const [key, value] of Object.entries(raw)) {
    if (!Object.prototype.hasOwnProperty.call(SETTING_LAYERS, key)) {
      warnings.push({ path: key, message: '不認得的設定「' + key + '」，已忽略' })
      continue
    }
    if (!SETTING_LAYERS[key].includes(layer)) {
      warnings.push({ path: key, message: '「' + key + '」不能在' + layerName(layer) + '設定，已忽略' })
      continue
    }
    const out = sanitizeValue(key, value, DEFAULT_SETTINGS[key], layer, warnings)
    if (out !== undefined) clean[key] = out
  }
  return { clean, warnings }
}

function layerName(layer) {
  return layer === 'user' ? '插件設定' : layer === 'card' ? '卡片' : '本局'
}

function sanitizeValue(path, value, reference, layer, warnings) {
  if (LEAF_OBJECTS.includes(path)) {
    if (validModel(value)) return value
    warnings.push({ path, message: '模型設定要寫成 { provider, model, reasoningEffort? } 或 null' })
    return undefined
  }
  if (Object.prototype.hasOwnProperty.call(MAP_VALUES, path)) {
    if (!isPlainObject(value)) { warnings.push({ path, message: '必須是物件' }); return undefined }
    const allowed = MAP_VALUES[path]
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      const ok = allowed === 'boolean' ? typeof item === 'boolean' : allowed.includes(item)
      if (ok) out[key] = item
      else warnings.push({ path: path + '.' + key, message: '值只能是 ' + (allowed === 'boolean' ? 'true／false' : allowed.join('／')) })
    }
    return out
  }
  if (path === 'polish' && layer === 'card') {
    // 卡片的 polish 其他欄位是規則，這裡只取 enabled。
    if (!isPlainObject(value)) { warnings.push({ path, message: '必須是物件' }); return undefined }
    return typeof value.enabled === 'boolean' ? { enabled: value.enabled } : undefined
  }
  if (isPlainObject(reference)) {
    if (!isPlainObject(value)) { warnings.push({ path, message: '必須是物件' }); return undefined }
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      const childPath = path + '.' + key
      if (!Object.prototype.hasOwnProperty.call(reference, key)) {
        warnings.push({ path: childPath, message: '不認得的設定「' + childPath + '」，已忽略' })
        continue
      }
      if (layer === 'card' && TEXT_KEYS_NOT_ON_CARD.includes(childPath.replace(/^texts\./, ''))) {
        warnings.push({ path: childPath, message: '插件寫作規範只能在插件設定或本局設定，卡片寫了不採用' })
        continue
      }
      if (PATH_LAYERS[childPath] && !PATH_LAYERS[childPath].includes(layer)) {
        warnings.push({ path: childPath, message: '「' + childPath + '」不能在' + layerName(layer) + '設定，已忽略' })
        continue
      }
      const child = sanitizeValue(childPath, item, reference[key], layer, warnings)
      if (child !== undefined) out[key] = child
    }
    return out
  }
  if (Object.prototype.hasOwnProperty.call(ENUMS, path)) {
    if (ENUMS[path].includes(value)) return value
    warnings.push({ path, message: '值只能是 ' + ENUMS[path].join('／') })
    return undefined
  }
  if (typeof reference === 'number') {
    const range = NUMBER_RANGES[path]
    if (typeof value !== 'number' || !Number.isFinite(value) || (range && (value < range[0] || value > range[1]))) {
      warnings.push({ path, message: range ? '必須是 ' + range[0] + '～' + range[1] + ' 的數字' : '必須是數字' })
      return undefined
    }
    return value
  }
  if (typeof value !== typeof reference) {
    warnings.push({ path, message: '型別不符，應該是' + (typeof reference === 'string' ? '文字' : typeof reference === 'boolean' ? '是非' : typeof reference) })
    return undefined
  }
  return value
}

/** 從卡片聲明取出設定的部分（聲明最上層和規則並列，規格 §1.1）。 */
export function cardSettingsOf(declaration) {
  if (!isPlainObject(declaration)) return {}
  const out = {}
  for (const key of ['texts', 'polish', 'allowSections', 'sectionPlacement']) {
    if (Object.prototype.hasOwnProperty.call(declaration, key)) out[key] = declaration[key]
  }
  // 卡片不能設的設定鍵也收進來，讓 sanitizeLayer 給出提醒。
  for (const key of ['models', 'timeouts', 'calls', 'history', 'limits', 'presetEntries', 'display']) {
    if (Object.prototype.hasOwnProperty.call(declaration, key)) out[key] = declaration[key]
  }
  return out
}

/**
 * 合併三層。回傳 value（完整設定）、sources（每個葉節點的來源：builtin／user／card／game）、warnings。
 * layers：{ user, card, game }，card 是 cardSettingsOf(聲明) 的結果。
 */
export function mergeSettings(layers = {}) {
  const warnings = []
  const value = deepClone(DEFAULT_SETTINGS)
  const sources = {}
  markSources(value, '', 'builtin', sources)
  const cleanByLayer = {}
  for (const layer of LAYERS) {
    const { clean, warnings: layerWarnings } = sanitizeLayer(layers[layer], layer)
    for (const warning of layerWarnings) warnings.push({ layer, ...warning })
    cleanByLayer[layer] = clean
    overlay(value, clean, '', layer, sources)
  }
  applyPlayerBlock(value, cleanByLayer, sources)
  return { value, sources, warnings }
}

// 玩家屏蔽優先（設計.md §9.2）：用戶層屏蔽、本局層沒設時，卡片的放行不能蓋過它。
function applyPlayerBlock(value, cleanByLayer, sources) {
  const user = cleanByLayer.user && cleanByLayer.user.allowSections
  if (!user) return
  const game = (cleanByLayer.game && cleanByLayer.game.allowSections) || {}
  for (const target of Object.keys(user)) {
    for (const [pluginId, choice] of Object.entries(user[target])) {
      const gameSet = game[target] && Object.prototype.hasOwnProperty.call(game[target], pluginId)
      if (choice === 'block' && !gameSet) {
        value.allowSections[target][pluginId] = 'block'
        sources['allowSections.' + target + '.' + pluginId] = 'user'
      }
    }
  }
}

function overlay(target, source, prefix, layer, sources) {
  for (const [key, item] of Object.entries(source)) {
    const path = prefix ? prefix + '.' + key : key
    if (isPlainObject(item) && !LEAF_OBJECTS.includes(path) && isPlainObject(target[key])) {
      overlay(target[key], item, path, layer, sources)
    } else {
      target[key] = deepClone(item)
      for (const sourcePath of Object.keys(sources)) if (sourcePath.startsWith(path + '.')) delete sources[sourcePath]
      sources[path] = layer
    }
  }
}

function markSources(value, prefix, layer, sources) {
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? prefix + '.' + key : key
    if (isPlainObject(item) && !LEAF_OBJECTS.includes(path) && Object.keys(item).length) markSources(item, path, layer, sources)
    else sources[path] = layer
  }
}

/** 一個設定值的來源；沒有精確對應時往上找最近的。 */
export function sourceOf(sources, path) {
  let current = path
  while (current) {
    if (Object.prototype.hasOwnProperty.call(sources, current)) return sources[current]
    const cut = current.lastIndexOf('.')
    current = cut < 0 ? '' : current.slice(0, cut)
  }
  return 'builtin'
}

/** 外部插件對某個對象（writer／polish／judge）實際的放行結果（設計.md §9.2）。 */
export function sectionAllowed(settings, target, pluginId) {
  const value = settings.allowSections && settings.allowSections[target] && settings.allowSections[target][pluginId]
  if (value === 'allow') return true
  if (value === 'block') return false
  return defaultAllowed(target, pluginId)
}

export function deepClone(value) {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(deepClone)
  const out = {}
  for (const [key, item] of Object.entries(value)) out[key] = deepClone(item)
  return out
}
