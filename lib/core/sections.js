// 其他插件的每輪段落（設計.md §9.2）：哪些算、標題怎麼寫、每個插件有沒有帶入和原因（提示詞頁，介面 §8.1.3）。

import { GUIDE_ID, STAGE_ID, knownPlugin, pluginList } from './known-plugins.js'
import { sectionAllowed, sourceOf } from './settings.js'

const HOST_PLUGIN = 'dsh-tavern'
const SELF_PLUGIN = 'dsh-tavern-prejudge'

/** getRequestContext 的 sections 裡，其他插件送來、而且有內容的段落。宿主自己和本插件的不算。 */
export function externalOf(sections) {
  return (Array.isArray(sections) ? sections : []).filter(section => section && section.origin === 'plugin' && section.plugin
    && section.plugin !== HOST_PLUGIN && section.plugin !== SELF_PLUGIN && typeof section.text === 'string' && section.text.trim())
}

/**
 * 段落標題：已知插件用中文名稱（【成長記錄】），同一輪送了幾段時才加上段落名分辨；其他插件是【插件 ID：段落名】。
 * all：這一輪全部的外部段落。
 */
export function sectionTitle(section, all = []) {
  const known = knownPlugin(section.plugin)
  if (!known) return '【' + section.plugin + (section.name ? '：' + section.name : '') + '】'
  const several = all.filter(item => item.plugin === section.plugin).length > 1
  const prefix = 'tavern-plugin:' + section.plugin + ':'
  const name = String(section.name || '')
  return '【' + known.name + (several && name ? '：' + (name.startsWith(prefix) ? name.slice(prefix.length) : name) : '') + '】'
}

/**
 * 一個請求（writer 或 polish）裡，每個插件有沒有帶入（介面 §8.1.3「其他插件的內容」）。
 * read：這一輪有沒有讀到請求上下文；reason：沒讀到的原因（normal／missing／input／error）。
 * seen：這次啟動後在這一局看過的插件。guide：指引的文字；guideNative：沒有聲明，指引照原生帶入、不看放行。
 * 每筆 { id, name, state, … }：
 *   included 已帶入（chars、preset 放在預設區）；blocked 被擋下（layer 是哪一層）；none 這一輪沒有送；unread 讀不到（reason）。
 * outline：這一輪的大綱。卡片的大綱模板引用過該插件的材料時（照判定的放行），沒帶入的那一筆加 inOutline。
 * 擋下優先：擋下的插件不管這一輪有沒有送，都寫被擋下。舞台沒有每輪段落，不列。
 */
export function reportSections({ target, sections, read, reason = null, settings, sources, seen = [], guide = '', guideNative = false, outline = '' }) {
  const external = externalOf(sections)
  const ids = pluginList([...seen, ...external.map(section => section.plugin)])
    .filter(id => id !== STAGE_ID && (!knownPlugin(id) || knownPlugin(id).targets.includes(target)))
  return ids.map(id => {
    const isGuide = id === GUIDE_ID
    const texts = isGuide ? [guide].filter(Boolean) : external.filter(section => section.plugin === id).map(section => section.text)
    const inOutline = !isGuide && !!outline && texts.some(text => outline.includes(text.trim()))
    const row = { id, name: knownPlugin(id) ? knownPlugin(id).name : null }
    if (isGuide && guideNative) row.native = true
    else if (!sectionAllowed(settings, target, id)) return { ...row, state: 'blocked', layer: sourceOf(sources || {}, 'allowSections.' + target + '.' + id), ...(inOutline ? { inOutline } : {}) }
    if (texts.length) {
      const preset = target === 'writer' && !isGuide && !!settings.sectionPlacement && settings.sectionPlacement[id] === 'preset'
      return { ...row, state: 'included', chars: texts.reduce((total, text) => total + text.length, 0), preset }
    }
    return !isGuide && !read ? { ...row, state: 'unread', reason: reason || 'normal' } : { ...row, state: 'none' }
  })
}

/** 送出之後放行表又改過的插件，加上 pending（allow／block）；還沒套用到這份請求。 */
export function markPending(rows, target, settings) {
  return rows.map(row => {
    if (row.native) return row
    const allowed = sectionAllowed(settings, target, row.id)
    return allowed === (row.state !== 'blocked') ? row : { ...row, pending: allowed ? 'allow' : 'block' }
  })
}
