// 分層設定表單的欄位目錄（介面.md §8.2）：每一列設定是什麼控件、在哪個區塊、哪幾層能設。
// 純資料和純函式，畫面（settings.js）和測試共用。鍵名、範圍和 lib/core/settings.js 一致。

import { DEFAULT_SETTINGS, SETTING_LAYERS, PATH_LAYERS } from '../../lib/core/settings.js'
import { knownPlugin } from '../../lib/core/known-plugins.js'
import { DEFAULT_TEXTS, TEXT_KEYS_NOT_ON_CARD } from '../../lib/core/texts.js'
import { ADJUSTABLE_LIMITS } from '../../lib/core/limits.js'
import { ownText, LANGUAGES } from './strings.js'

// 這個檔案裡的名稱和說明都寫繁體，畫面顯示時用 ownText 照介面語言轉（介面.md §1.8）

/** 層的先後（越後面越優先）：內建 < 插件（用戶） < 卡片 < 本局。 */
export const LAYER_ORDER = ['builtin', 'user', 'card', 'game']
export const LAYER_LABEL = { builtin: '內建', user: '插件', card: '卡片', game: '本局' }

/** 層的名稱（照介面語言）。 */
export function layerLabel(layer) {
  return ownText(LAYER_LABEL[layer])
}

/** 區塊（照常用程度排，介面 §8.2.1）。advanced 的區塊預設收合並標「進階」。 */
export const GROUPS = [
  { id: 'models', title: '模型' },
  { id: 'polish', title: '潤飾' },
  { id: 'sections', title: '外部插件' },
  { id: 'writing', title: '寫作' },
  { id: 'texts', title: '提示詞文字' },
  { id: 'calls', title: '時限與呼叫上限' },
  { id: 'history', title: '歷史壓縮' },
  { id: 'display', title: '顯示' },
  { id: 'limits', title: '安全上限', advanced: true },
]

// 提示詞文字的子分組（照 texts 的分組，介面 §8.2.3）
export const TEXT_GROUPS = [
  { id: 'writer', title: '寫作' },
  { id: 'outline', title: '大綱' },
  { id: 'need', title: '事件強度用詞' },
  { id: 'tone', title: '結果檔位用詞' },
  { id: 'polish', title: '潤飾' },
  { id: 'fallback', title: '沒有大綱時' },
  { id: 'summary', title: '分卷摘要' },
  { id: 'settle', title: '結算' },
  { id: 'judge', title: '模糊判定', advanced: true },
]

// 每個文字鍵的名稱；沒列到的用鍵名
const TEXT_LABELS = {
  'writer.system': '插件寫作規範（⓪）',
  'writer.lead': '前置引導詞（①）',
  'writer.ack': '確認回覆（②）',
  'writer.prologue': '還沒有摘要時的前情（③）',
  'writer.headers.pluginRules': '標題：其他插件的固定規則（①）',
  'writer.headers.guide': '標題：指引（放行給寫作時）',
  'writer.headers.tail': '本輪末段開頭（④）',
  'writer.headers.preset': '標題：預設規則',
  'writer.headers.presetAssistant': '標題：預設規則（原為 AI 回覆）',
  'writer.headers.script': '標題：劇本與指引',
  'writer.headers.input': '標題：玩家本輪輸入',
  'writer.headers.reference': '標題：參考資料',
  'writer.headers.guidance': '標題：修改意見',
  'writer.headers.frontAssistant': '標註：原為 AI 回覆',
  'writer.headers.frontUser': '標註：原為使用者訊息',
  'outline.header': '大綱開頭',
  'outline.footer': '大綱結尾',
  'outline.empty': '沒有事件時',
  'outline.end': '停止點',
  'need.must': '必須',
  'need.may': '可略過',
  'need.never': '不能寫成發生',
  'tone.great': '大成功',
  'tone.good': '成功',
  'tone.mixed': '勉強成功',
  'tone.bad': '失敗',
  'tone.terrible': '慘敗',
  'polish.title': '寫作建議的標題',
  'polish.rules': '潤飾規則',
  'fallback.note': '沒有大綱時的說明',
  'settle.skip': '告知書記跳過的開頭',
  'settle.except': '例外清單的開頭',
  'judge.role': '裁判角色',
  'judge.rules': '判定規則',
  'judge.format': '回答格式',
  'judge.materialsHeader': '材料區標題',
  'judge.inputHeader': '玩家輸入標題',
  'judge.guideHeader': '指引標題（放行給判定時）',
  'judge.questionsHeader': '題目區標題',
  'summary.volume': '壓一卷的規則',
  'summary.overview': '前情總覽的規則',
  'summary.sourceHeader': '標題：要壓縮的原文',
  'summary.contextHeader': '標題：上一卷摘要',
  'summary.overviewHeader': '標題：前情總覽',
  'summary.volumeTitle': '每卷的標題',
  'summary.prologueHeader': '③ 前情的開頭',
  'summary.milestonesTitle': '段名：里程碑與伏筆',
  'summary.contextTitle': '段名：劇情脈絡',
}

// 會打斷快取的文字（介面 §8.2.3）：⓪ 在 system，①② 在最前面，③ 前情
const CACHE_TEXTS = { 'writer.system': 'system', 'writer.lead': 'lead', 'writer.ack': 'lead', 'writer.prologue': 'prologue', 'summary.prologueHeader': 'prologue' }

function textFields() {
  const out = []
  const walk = (value, prefix) => {
    for (const [key, item] of Object.entries(value)) {
      const path = prefix ? prefix + '.' + key : key
      if (item && typeof item === 'object') { walk(item, path); continue }
      const group = path.split('.')[0]
      const layers = SETTING_LAYERS.texts.filter(layer => !(layer === 'card' && TEXT_KEYS_NOT_ON_CARD.includes(path)))
      out.push({
        path: 'texts.' + path, group: 'texts', textGroup: group, kind: 'text', label: TEXT_LABELS[path] || path,
        multiline: String(item).includes('\n') || String(item).length > 60, layers,
        cache: CACHE_TEXTS[path] || null, advanced: path === 'judge.format',
      })
    }
  }
  walk(DEFAULT_TEXTS, '')
  return out
}

const NUMBER_FIELDS = [
  { path: 'timeouts.judgeTotal', label: '整段裁定', unit: '秒', min: 10, max: 600, step: 5, group: 'calls' },
  { path: 'timeouts.judgeCall', label: '單次模糊呼叫', unit: '秒', min: 5, max: 300, step: 5, group: 'calls' },
  { path: 'timeouts.polish', label: '潤飾', unit: '秒', min: 5, max: 300, step: 5, group: 'calls' },
  { path: 'timeouts.summary', label: '分卷摘要', unit: '秒', min: 10, max: 600, step: 10, group: 'calls' },
  { path: 'calls.maxOutput', label: '每次呼叫的預估輸出上限', unit: '字', min: 200, max: 20000, step: 100, group: 'calls' },
  { path: 'calls.maxInput', label: '每次呼叫的輸入上限', unit: '字', min: 1000, max: 200000, step: 1000, group: 'calls' },
  { path: 'calls.maxQuestions', label: '每次呼叫的題數上限', unit: '題', min: 1, max: 100, step: 1, group: 'calls' },
  { path: 'calls.parallel', label: '同時呼叫上限', unit: '個', min: 1, max: 16, step: 1, group: 'calls', hint: '設 1 就是依序送出。' },
  { path: 'calls.perTurn', label: '每輪模糊呼叫上限', unit: '次', min: 1, max: 200, step: 1, group: 'calls' },
  { path: 'history.keep', label: '保留原文', unit: 'tokens', min: 1000, max: 200000, step: 500, group: 'history' },
  { path: 'history.low', label: '防抖下限', unit: 'tokens', min: 2000, max: 400000, step: 500, group: 'history' },
  { path: 'history.high', label: '強制上限', unit: 'tokens', min: 3000, max: 800000, step: 500, group: 'history' },
  { path: 'history.summaryTotal', label: '摘要總量', unit: 'tokens', min: 1000, max: 60000, step: 500, group: 'history' },
  { path: 'history.maxVolumes', label: '最多幾卷', unit: '卷', min: 2, max: 100, step: 1, group: 'history' },
  { path: 'display.previewInterval', label: '預覽更新間隔', unit: '秒', min: 0.2, max: 5, step: 0.1, group: 'display', hint: '越短預覽越即時，但推送越頻繁；手機上可以調長。', disabledWhen: { path: 'display.streamPreview', value: false } },
]

const LIMIT_FIELDS = Object.entries(ADJUSTABLE_LIMITS).map(([key, spec]) => ({ path: 'limits.' + key, label: spec.label, unit: '', min: spec.min, max: spec.max, step: 1, group: 'limits' }))

const SWITCH_FIELDS = [
  { path: 'polish.enabled', label: '潤飾', group: 'polish', hint: '寫作前先讓潤飾模型給寫法建議；卡片的聲明要有 polish 規則。' },
  { path: 'display.turnSummary', label: '每輪裁定摘要', group: 'display', hint: '每輪正文下方的「本輪裁定」。' },
  { path: 'display.streamPreview', label: '串流預覽', group: 'display', hint: '寫作時在輸入框上方即時預覽。' },
  { path: 'display.fullRecord', label: '查看完整裁定紀錄（含暗骰）', group: 'display', hint: '關閉時暗骰和隱藏數值會遮住。' },
]

// 分段選擇：選項文字在字串表 set.language.*
const CHOICE_FIELDS = [
  { path: 'display.language', label: '介面語言', group: 'display', options: LANGUAGES, optionKey: 'set.language.', hint: '自動：照瀏覽器語言，台灣、香港、澳門用繁體，其他用簡體。只改插件的畫面，不影響正文和送給模型的提示詞。' },
]

const MODEL_FIELDS = [
  { path: 'models.judge', label: '判定模型', follow: 'background' },
  { path: 'models.polish', label: '潤飾模型', follow: 'background' },
  { path: 'models.summary', label: '分卷摘要模型', follow: 'background' },
  { path: 'models.writer', label: '寫作模型', follow: 'foreground' },
].map(field => ({ ...field, group: 'models', kind: 'model', hint: (field.follow === 'foreground' ? '沒設時用本局的前台模型和它的推理強度。' : '沒設時用本局的後台模型和它的推理強度。') + '選了模型才能調推理強度。' }))

function topOf(path) {
  return path.split('.')[0]
}

/** 全部欄位（固定的；放行表和預設條目是依資料動態產生，見 sectionFields、presetFields）。 */
export const FIELDS = [
  ...MODEL_FIELDS,
  ...CHOICE_FIELDS.map(field => ({ ...field, kind: 'choice' })),
  ...SWITCH_FIELDS.map(field => ({ ...field, kind: 'switch' })),
  ...NUMBER_FIELDS.map(field => ({ ...field, kind: 'number' })),
  ...LIMIT_FIELDS.map(field => ({ ...field, kind: 'number' })),
  ...textFields(),
].map(field => ({ layers: PATH_LAYERS[field.path] || SETTING_LAYERS[topOf(field.path)], ...field }))

/** 顯示用的欄位：名稱、說明、單位照介面語言（預設條目的名稱是使用者的，不轉）。 */
export function shownField(field) {
  if (field.kind === 'preset') return field
  return { ...field, label: ownText(field.label), ...(field.hint ? { hint: ownText(field.hint) } : {}), ...(field.unit ? { unit: ownText(field.unit) } : {}) }
}

/** 設定路徑的名稱（設定表單用的那個，照介面語言）；找不到時就是路徑本身。 */
export function textLabel(path) {
  const field = FIELDS.find(item => item.path === path)
  return field ? ownText(field.label) : path
}

/** 這一層能設這個欄位嗎。 */
export function fieldOnLayer(field, layer) {
  return Array.isArray(field.layers) && field.layers.includes(layer)
}

/** 這一層顯示哪些區塊（介面 §8.2.1 的表）。 */
export function groupsFor(layer) {
  const tops = { models: 'models', polish: 'polish', sections: 'allowSections', writing: 'presetEntries', texts: 'texts', calls: 'timeouts', history: 'history', display: 'display', limits: 'limits' }
  return GROUPS.filter(group => SETTING_LAYERS[tops[group.id]].includes(layer))
}

/** 物件裡某個路徑的值；沒有時回傳 undefined。 */
export function valueAt(object, path) {
  let node = object
  for (const part of path.split('.')) {
    if (!node || typeof node !== 'object' || !Object.prototype.hasOwnProperty.call(node, part)) return undefined
    node = node[part]
  }
  return node
}

/** 這一層有沒有設這個路徑。 */
export function layerHas(values, path) {
  return valueAt(values, path) !== undefined
}

/** 一個路徑的來源（合併結果的 sources 往上找，和 lib/core/settings.js sourceOf 一樣）。 */
export function sourceAt(sources, path) {
  let current = path
  while (current) {
    if (sources && Object.prototype.hasOwnProperty.call(sources, current)) return sources[current]
    const cut = current.lastIndexOf('.')
    current = cut < 0 ? '' : current.slice(0, cut)
  }
  return 'builtin'
}

/** 這一層設了、但被更上層蓋掉（介面 §8.2.2 第 3 種；只出現在插件頁、卡片頁）。回傳蓋掉它的層或 null。 */
export function overriddenBy(layer, source, hasHere) {
  if (!hasHere || layer === 'game') return null
  return LAYER_ORDER.indexOf(source) > LAYER_ORDER.indexOf(layer) ? source : null
}

/** 這一層在某個區塊設了幾項。 */
export function countSet(values, fields) {
  return fields.filter(field => layerHas(values, field.path)).length
}

/** 搜尋（繁體、畫面上的字都比對得到）：標籤、路徑、說明、單位，和畫面另外畫的文字（extra，例如框下的快取提示）裡有就算。 */
export function matches(field, query, extra = []) {
  const q = String(query || '').trim().toLowerCase()
  if (!q) return true
  const shown = shownField(field)
  return [field.label, shown.label, field.path, field.hint || '', shown.hint || '', shown.unit || '', ...extra].some(text => String(text).toLowerCase().includes(q))
}

/**
 * 放行表的欄位：一個插件三個對象＋放在哪一區（介面 §8.2.3）。
 * 已知插件（known-plugins.js）只列它有的對象，「放在」也看它要不要；搜尋時中文名稱也比對得到。
 */
export function sectionFields(plugins) {
  const out = []
  for (const plugin of plugins) {
    const known = knownPlugin(plugin)
    const name = known ? known.name : plugin
    for (const target of known ? known.targets : ['writer', 'polish', 'judge']) {
      out.push({ path: 'allowSections.' + target + '.' + plugin, group: 'sections', kind: 'allow', plugin, target, label: name + ' ' + target, hint: plugin, layers: SETTING_LAYERS.allowSections })
    }
    if (!known || known.placement) out.push({ path: 'sectionPlacement.' + plugin, group: 'sections', kind: 'placement', plugin, label: name + ' 放在', hint: plugin, layers: SETTING_LAYERS.sectionPlacement })
  }
  return out
}

/** 預設條目的欄位（介面 §8.2.3「寫作」）。 */
export function presetFields(entries) {
  return entries.map(entry => ({ path: 'presetEntries.' + entry.key, group: 'writing', kind: 'preset', entry, label: entry.name, layers: SETTING_LAYERS.presetEntries }))
}

/** 內建值（畫面顯示「來自 內建」時用）。 */
export function builtinAt(path) {
  return valueAt(DEFAULT_SETTINGS, path)
}

/** 模型設定和下拉值互轉：跟隨是 ''。 */
export function modelKey(model) {
  return model && typeof model === 'object' && model.provider && model.model ? model.provider + '\u0000' + model.model : ''
}
export function modelFromKey(key) {
  if (!key) return null
  const cut = key.indexOf('\u0000')
  return cut < 0 ? null : { provider: key.slice(0, cut), model: key.slice(cut + 1) }
}

/** 數字輸入：解析並檢查範圍。回傳 { ok, value, message }。 */
export function parseNumber(text, field) {
  const value = Number(String(text).replace(/,/g, '').trim())
  if (String(text).trim() === '' || !Number.isFinite(value)) return { ok: false, message: ownText('要填數字') }
  if (value < field.min || value > field.max) return { ok: false, message: ownText('要在 ' + field.min + '～' + field.max + ' 之間') }
  return { ok: true, value }
}
