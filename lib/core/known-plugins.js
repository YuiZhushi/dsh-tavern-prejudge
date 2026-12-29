// 已知插件（架構.md §7.6 M9a 決定、設計.md §9.2）：放行表一直列出，就算這一輪沒送段落；有中文名稱和說明。
// 一個插件的兩部分各放一區：
// - 固定規則（宿主的 promptSection）：寫作請求 ① 前置引導詞後面的「其他插件的固定規則」，只給寫作。
// - 每輪段落（宿主的 turnSection、worldbookSource）：④ 本輪末段的外部段落區（或作者指定的預設區）。
// 一個插件一個開關（allowSections.writer.<id>），同時管兩區。
// 宿主目前沒有接口讓正文生成器讀 promptSection，舞台中途的名冊更新也拿不到（宿主問題回報 2），
// 所以每個已知插件的「固定規則」先回空，不預填猜的文字；之後只改 fixedRules。
// 成長記錄的使用說明和〈角色現況〉在同一個每輪段落裡，放行就一起進來。

/** 舞台：宿主內建功能，管理上當成插件。固定部分（對白格式）已經從常駐世界書帶到。 */
export const STAGE_ID = 'dsh-tavern:stage'
/** 成長記錄：每輪段落已接上；growth 材料還沒接。 */
export const GROWTH_ID = 'dsh-tavern-growth'
/**
 * 指引（宿主 Guide）：宿主把玩家手動加的和各插件 guideSource 的指引合成一段 <user_guide>，
 * 不標是哪個插件（domain/turn-guides.js），所以整份一列。有聲明時判定預設開、寫作預設關（sectionAllowed 的預設正好如此）。
 */
export const GUIDE_ID = 'tavern:guide'

/**
 * targets：放行表要顯示的對象；placement：要不要顯示「放在」；defaultAllow：三層都沒設時也放行的對象（判定本來就預設放行，不用寫）。
 * fixedRules({ gameId })：這個插件的固定規則文字；目前全部回空。
 */
export const KNOWN_PLUGINS = Object.freeze([
  Object.freeze({
    id: STAGE_ID, name: '舞台（宿主內建）', targets: ['writer'], placement: false,
    note: '對白格式說明由常駐世界書帶入，不受這個開關影響；局中新登場角色的名冊更新，宿主還沒開放給插件。',
    fixedRules: () => '',
  }),
  Object.freeze({
    id: GROWTH_ID, name: '成長記錄', targets: ['writer', 'polish', 'judge'], placement: true, defaultAllow: ['writer'],
    note: '帶入它的使用說明和〈角色現況〉。寫作預設放行，潤飾預設屏蔽。',
    fixedRules: () => '',
  }),
  Object.freeze({
    id: GUIDE_ID, name: '指引（宿主 Guide）', targets: ['writer', 'judge'], placement: false,
    note: '含玩家手動加的和側邊導演等插件的指引，宿主合在一起給，無法分開。有聲明的卡預設給判定、不給寫作；沒有聲明的卡照原生放在預設區之後。',
    fixedRules: () => '',
  }),
])

export function knownPlugin(id) {
  return KNOWN_PLUGINS.find(item => item.id === id) || null
}

/** 三層都沒設時放不放行（設計 §9.2）：判定放行；寫作、潤飾屏蔽，除非已知插件另外寫了 defaultAllow。 */
export function defaultAllowed(target, id) {
  const known = knownPlugin(id)
  return target === 'judge' || !!(known && known.defaultAllow && known.defaultAllow.includes(target))
}

/** 放行表要列的插件：已知插件在前（固定順序），偵測到的其他插件照 ID 排在後面。 */
export function pluginList(seen) {
  const known = KNOWN_PLUGINS.map(item => item.id)
  const others = [...new Set(Array.isArray(seen) ? seen : [])].filter(id => typeof id === 'string' && id && !known.includes(id)).sort()
  return [...known, ...others]
}

/** 每段固定規則最多幾字（比照宿主 promptSection 的 8000 字）。 */
export const FIXED_RULES_MAX = 8000

/**
 * 寫作請求 ① 後面的固定規則：放行給寫作、而且有內容的已知插件，照插件 ID 排序，每段截到 8000 字。
 * allowed(id)：寫作放不放行。回傳 [{ id, title, text }]。
 */
export function fixedRulesFor({ gameId, allowed }) {
  const out = []
  for (const plugin of [...KNOWN_PLUGINS].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    if (!allowed(plugin.id)) continue
    let text = ''
    try { text = String(plugin.fixedRules({ gameId }) || '').trim() } catch (error) { text = '' }
    if (!text) continue
    out.push({ id: plugin.id, title: '【' + plugin.name + '】', text: text.slice(0, FIXED_RULES_MAX) })
  }
  return out
}

/** 固定規則區沒有內容時，結構樹上的說明。 */
export const FIXED_RULES_EMPTY = '目前沒有內容：宿主還沒開放其他插件的固定規則（promptSection）。'
