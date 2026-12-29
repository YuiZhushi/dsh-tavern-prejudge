// 提示詞模板（介面.md §8.7 B5）：用寫作流程同一套組裝程式，把材料換成〔 〕佔位，組出這一局現在的設定會送出的結構。
// 純函式。回傳的 list 和 last-request 的 list 同一種長相，葉節點多一個 sources：這一段用到的 texts 鍵和來源層；
// 另外每份有 messages：照送出的順序拼好的完整訊息 [{ role, text }]（「完整」檢視用，和結構樹同一次組出來）。

import { buildWriterRequest } from './writer-request.js'
import { buildJudgeRequest } from './judge.js'
import { POLISH_DEFAULT_MAX, buildPolishRequest, renderDefaultOutline, joinOutline } from './outline.js'
import { volumeRequest, overviewRequest, prologueText } from './volumes.js'
import { promptTree, plainTree } from './view.js'
import { sourceOf } from './settings.js'
import { GUIDE_ID, STAGE_ID, knownPlugin } from './known-plugins.js'

// 佔位材料：id、kind 照宿主 materials.context，groupContext 才分得對（設計 §6.1）
const CONTEXT = [
  { id: 'tavern:character-card', kind: 'character', text: '〔人物卡〕' },
  { id: 'tavern:player-persona', kind: 'persona', text: '〔玩家人設〕' },
  { id: 'tavern:constant-worldbook', kind: 'worldbook', text: '〔常駐世界書〕' },
  { id: 'template:script', kind: 'script', text: '〔劇本〕' },
  { id: 'template:guide', kind: 'guide', text: '〔指引〕' },
]
const HISTORY = [
  { role: 'assistant', text: '〔最近劇情原文：還沒壓進前情的正文和玩家輸入，依序交替〕' },
]
const EVENTS = [
  { need: 'must', text: '〔事件〕' },
  { need: 'may', text: '〔事件〕', tone: 'good' },
  { need: 'never', text: '〔不能發生的事〕' },
  { need: 'end', text: '〔停止點〕', tone: 'mixed' },
]
const VOLUME_STATE = {
  overview: { text: '〔前情總覽：里程碑與伏筆、劇情脈絡〕' },
  volumes: [{ no: '〔卷號〕', from: '〔起〕', to: '〔迄〕', text: '〔這一卷的摘要〕' }],
}

// 每一段用到的固定文字（texts 底下的鍵）
const OUTLINE_KEYS = ['outline.header', 'outline.footer', 'outline.end', 'need.must', 'need.may', 'need.never', 'tone.good', 'tone.mixed']
function writerKeys(id, { volumes, polish }) {
  if (id === 'system:writer') return ['writer.system']
  if (id.startsWith('system:front:')) return ['writer.headers.frontAssistant', 'writer.headers.frontUser']
  if (id === 'lead') return ['writer.lead']
  if (id === 'lead:plugins') return ['writer.headers.pluginRules']
  if (id === 'ack') return ['writer.ack']
  if (id === 'prologue') return volumes ? ['summary.prologueHeader', 'summary.overviewHeader', 'summary.volumeTitle'] : ['writer.prologue']
  if (id === 'tail:lead') return ['writer.headers.tail']
  if (id === 'tail:preset' || id === 'tail:back') return ['writer.headers.preset', 'writer.headers.presetAssistant']
  if (id === 'tail:script') return ['writer.headers.script']
  if (id === 'tail:input') return ['writer.headers.input']
  if (id === 'tail:reference') return ['writer.headers.reference']
  if (id === 'tail:outline') return polish ? [...OUTLINE_KEYS, 'polish.title'] : OUTLINE_KEYS
  if (id === 'tail:fallback') return ['fallback.note']
  return []
}

function textAt(texts, key) {
  let node = texts
  for (const part of key.split('.')) node = node && typeof node === 'object' ? node[part] : undefined
  return typeof node === 'string' ? node : ''
}

/**
 * 這段文字真的出現在這一段嗎（介面 §8.7「來源」）：只列出現的，例如沒有原為 AI 回覆的預設條目，就不列那個標題。
 * 文字裡的 {no}、@{sys.count} 這類會被換掉，所以拿最長的一截固定文字比對；固定文字太短（不到 2 字）就當作有出現。
 */
export function textAppears(value, text) {
  const pieces = String(value || '').split(/@\{[^}]*\}|\{[a-z]+\}/).map(piece => piece.trim()).filter(Boolean)
  if (!pieces.length) return false
  const probe = pieces.reduce((longest, piece) => (piece.length > longest.length ? piece : longest), '')
  return probe.length < 2 || String(text || '').includes(probe)
}

function withSources(tree, keysOf, sources, texts) {
  const walk = node => {
    if (Array.isArray(node.children)) return { ...node, children: node.children.map(walk) }
    const keys = keysOf(node.id).filter(key => textAppears(textAt(texts, key), node.text))
    return { ...node, sources: keys.map(key => ({ path: 'texts.' + key, layer: sourceOf(sources, 'texts.' + key) })) }
  }
  return tree.map(walk)
}

function item(id, label, tree, messages) {
  return { id, label, tree, messages, chars: tree.reduce((total, node) => total + node.chars, 0) }
}

function plainMessages(system, user) {
  return [system ? { role: 'system', text: system } : null, user ? { role: 'user', text: user } : null].filter(Boolean)
}

/**
 * input:
 *   settings、sources  三層合併後的設定和來源（app/rules.js resolve）
 *   declaration        生效中的聲明（卡片或本局副本）；直通時 null
 *   active             這一局是不是在裁定（不是就照直通組）
 *   preset             splitPreset 的結果或 null
 *   plugins            偵測到的外部插件 ID
 *   sectionAllowed     (target, pluginId) => boolean
 *   placement          pluginId => 'external' | 'preset'
 *   hasVolumes         這一局有沒有分卷（③ 用哪一種寫法）
 */
export function buildTemplates({ settings, sources, declaration, active, preset, plugins = [], sectionAllowed = () => false, placement = () => 'external', hasVolumes = false }) {
  const texts = settings.texts
  const declared = !!(active && declaration)
  const polishDecl = declared && declaration.polish && typeof declaration.polish === 'object' ? declaration.polish : null
  const polishOn = !!(polishDecl && settings.polish && settings.polish.enabled)
  const fuzzy = declared && Array.isArray(declaration.stages) && declaration.stages.some(stage => stage && stage.type === 'fuzzy')
  const list = []

  // 寫作
  let outline = null
  if (declared) {
    outline = typeof declaration.outline === 'string' && declaration.outline.trim()
      ? '〔卡片自訂的大綱〕'
      : renderDefaultOutline({ events: EVENTS, input: '〔玩家本輪輸入〕', texts })
    if (polishOn) outline = joinOutline(outline, '〔寫作建議〕', texts)
  }
  // 放行表上的插件：已知插件用中文名稱、只看它有的對象；指引另外處理（設計 §9.2）
  const sectionTitle = plugin => '【' + (knownPlugin(plugin) ? knownPlugin(plugin).name : plugin) + '】'
  // 舞台沒有每輪段落，放行了也不會有內容，不列
  const allowedFor = target => plugins.filter(plugin => plugin !== GUIDE_ID && plugin !== STAGE_ID && (!knownPlugin(plugin) || knownPlugin(plugin).targets.includes(target)) && sectionAllowed(target, plugin))
  const writerSections = allowedFor('writer').map(plugin => ({ plugin, title: sectionTitle(plugin), text: '〔這個插件的段落；它沒有送內容時，這一段不會出現〕' }))
  // 指引：有聲明時照放行表（寫作預設關）；直通照原生放在預設區之後（CONTEXT 裡的 guide）
  const guideToWriter = declared && sectionAllowed('writer', GUIDE_ID)
  const guideToJudge = declared && sectionAllowed('judge', GUIDE_ID)
  const writer = buildWriterRequest({
    texts,
    preset: preset && preset.ok ? preset : null,
    context: CONTEXT,
    history: HISTORY,
    prologue: hasVolumes ? prologueText(VOLUME_STATE, texts) : null,
    input: '〔玩家本輪輸入〕',
    identities: { characterName: '〔角色名〕', playerName: '〔玩家名〕' },
    declared,
    reference: declared
      ? (declaration.frontstage ? '〔參考資料：聲明 frontstage 渲染的結果〕' : '')
      : '〔參考資料：召回的世界書和目前的變量〕',
    outline,
    presetSections: writerSections.filter(section => placement(section.plugin) === 'preset'),
    externalSections: [...writerSections.filter(section => placement(section.plugin) !== 'preset'), ...(guideToWriter ? [{ title: texts.writer.headers.guide, text: '〔指引（宿主 Guide）〕' }] : [])],
    seed: 'template',
    now: new Date(0),
  })
  const writerTree = withSources(promptTree(writer.parts, null), id => writerKeys(id, { volumes: hasVolumes, polish: polishOn }), sources, texts)
  list.push({ ...item('writer', '寫作', writerTree, [{ role: 'system', text: writer.system }, ...writer.messages]), notes: writer.notes })

  // 判定：一批的樣子（題目依每輪資料展開，只寫佔位）
  if (fuzzy) {
    const request = buildJudgeRequest({
      batch: { materials: ['material'], questions: [] },
      rendered: { material: { label: '〔材料名稱〕', text: '〔材料內容〕', dynamic: false } },
      order: ['material'],
      texts,
      input: '〔玩家本輪輸入〕',
      guide: guideToJudge ? '〔指引（宿主 Guide）〕' : '',
      renderHeader: header => String(header).replace(/@\{\s*sys\.count\s*\}/g, '〔題數〕'),
    })
    const user = request.user.replace(/\n\n$/, '') + '\n\n〔各題：題號、id、題型、問題、選項〕'
    const tree = plainTree(request.system, user)
    list.push(item('judge', '判定（一批）', withSources(tree, id => (id === 'system' ? ['judge.role', 'judge.rules', 'judge.format'] : ['judge.materialsHeader', ...(guideToJudge ? ['judge.guideHeader'] : []), 'judge.inputHeader', 'judge.questionsHeader']), sources, texts), plainMessages(request.system, user)))
  }

  // 潤飾
  if (polishOn) {
    const guide = typeof polishDecl.guide === 'string' ? polishDecl.guide : ''
    const request = buildPolishRequest({
      texts,
      guide: guide ? '〔作者的潤飾指引〕' : '',
      guideDynamic: guide.includes('@'),
      materials: Array.isArray(polishDecl.context) ? polishDecl.context.map(name => ({ label: name, text: '〔' + name + '〕' })) : [{ label: '最近劇情', text: '〔最近劇情原文〕' }],
      sections: allowedFor('polish').map(plugin => ({ title: sectionTitle(plugin), text: '〔這個插件的段落；它沒有送內容時，這一段不會出現〕' })),
      outline: renderDefaultOutline({ events: EVENTS, input: '〔玩家本輪輸入〕', texts }),
      max: Number.isInteger(polishDecl.max) && polishDecl.max > 0 ? polishDecl.max : POLISH_DEFAULT_MAX,
    })
    list.push(item('polish', '潤飾', withSources(plainTree(request.system, request.user), id => (id === 'system' ? ['polish.rules'] : OUTLINE_KEYS), sources, texts), plainMessages(request.system, request.user)))
  }

  // 分卷摘要：壓一卷、合併前情總覽
  const volume = volumeRequest(texts, [{ turn: '〔輪號〕', text: '〔這一輪的正文〕', input: '〔玩家輸入〕' }], '〔上一卷摘要〕')
  list.push(item('summary-volume', '分卷摘要：壓一卷', withSources(plainTree(volume.system, volume.messages[0].text), id => (id === 'system' ? ['summary.volume'] : ['summary.sourceHeader', 'summary.contextHeader']), sources, texts), plainMessages(volume.system, volume.messages[0].text)))
  const overview = overviewRequest(texts, VOLUME_STATE.overview, VOLUME_STATE.volumes)
  list.push(item('summary-overview', '分卷摘要：合併前情總覽', withSources(plainTree(overview.system, overview.messages[0].text), id => (id === 'system' ? ['summary.overview'] : ['summary.overviewHeader', 'summary.volumeTitle']), sources, texts), plainMessages(overview.system, overview.messages[0].text)))

  return { mode: declared ? 'active' : 'passthrough', list }
}
