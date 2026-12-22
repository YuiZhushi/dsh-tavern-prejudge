// 設定畫面的查詢與動作（介面.md §8.2、§8.3.3，架構.md §5.3「M7 做到的」）。
// - settings：三層設定、合併結果與來源、偵測到的外部插件、預設條目、模型清單。
// - settings/set：改一層的一項（或清除這一層的值）。改之前先檢查，不合法就不存（PJ_SETTING_INVALID）。
// - 卡片層寫回卡庫的工作版（host.updateCardDeclaration），帶讀到時的版本，卡片被別人改過就不存（PJ_CARD_CHANGED）。
// - 本局副本：rules/copy（改寫本局規則、用卡片最新版重建）、rules/restore（還原為跟著卡片）、rules/json（複製 JSON）。
// - 直通開關：passthrough/set。
// - template：B5 模板分頁（介面 §8.7），這一局現在的設定會組出的提示詞結構，材料換成佔位（core/prompt-template.js）。

import { sanitizeLayer, mergeSettings, cardSettingsOf, SETTING_LAYERS, deepClone, sectionAllowed } from '../core/settings.js'
import { buildTemplates } from '../core/prompt-template.js'
import { makeCopy, readCopy } from '../core/rules.js'
import { splitPreset } from '../core/preset.js'
import { pluginList } from '../core/known-plugins.js'
import { PjError } from '../core/errors.js'

const LAYERS = ['user', 'card', 'game']
// 卡片層能改的路徑（設計 §9.1）：texts（插件寫作規範除外）、polish.enabled、allowSections、sectionPlacement
const CARD_KEYS = ['texts', 'polish', 'allowSections', 'sectionPlacement']

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function splitPath(path) {
  if (typeof path !== 'string' || !path) return null
  const parts = path.split('.')
  return parts.every(part => part.length > 0) ? parts : null
}

/** 在 target 裡把 parts 指的位置設成 value（中間層不存在就建立）。 */
export function setAt(target, parts, value) {
  let node = target
  for (const part of parts.slice(0, -1)) {
    if (!isPlainObject(node[part])) node[part] = {}
    node = node[part]
  }
  node[parts[parts.length - 1]] = deepClone(value)
  return target
}

/** 刪掉 parts 指的位置，順便刪掉因此變空的上層物件。 */
export function clearAt(target, parts) {
  const chain = [target]
  let node = target
  for (const part of parts.slice(0, -1)) {
    if (!isPlainObject(node[part])) return target
    node = node[part]
    chain.push(node)
  }
  delete node[parts[parts.length - 1]]
  for (let index = parts.length - 2; index >= 0; index--) {
    if (Object.keys(chain[index + 1]).length) break
    delete chain[index][parts[index]]
  }
  return target
}

/** 歷史壓縮三個數字要符合「保留 < 下限 < 上限」（介面 §8.2.3）。 */
export function historyProblem(history) {
  if (!history) return null
  if (!(history.keep < history.low)) return '保留原文要小於防抖下限'
  if (!(history.low < history.high)) return '防抖下限要小於強制上限'
  return null
}

/** 判斷材料裡用到的外部插件（設計 §9.2 玩家屏蔽優先的提醒用）。 */
export function pluginMaterials(declaration) {
  const materials = isPlainObject(declaration) && isPlainObject(declaration.materials) ? declaration.materials : {}
  return Object.entries(materials)
    .filter(([, material]) => isPlainObject(material) && material.from === 'plugin' && typeof material.plugin === 'string' && material.plugin)
    .map(([name, material]) => ({ name, plugin: material.plugin }))
}

/**
 * host：注入的 host；store：本局資料；rules：lib/app/rules.js；live：推送版本。
 * user：{ get() 用戶層設定, readOnly(), save(settings) }；defaultsStatus：B4 頂端的預設正文生成器狀態。
 */
export function createConfig({ host, store, rules, live, user, defaultsStatus = async () => null, volumesOf = async () => null, now = () => Date.now() }) {
  function invalid(message, path) {
    return new PjError('PJ_SETTING_INVALID', message, { stage: 'config:set', detail: { path } })
  }

  async function busyOf(gameId) {
    const state = gameId ? await host.getTurnState({ gameId }).catch(() => null) : null
    return !!(state && state.busy) || !!(gameId && live.runOf(gameId))
  }

  async function presetOf(gameId, settings) {
    const raw = await host.readGenerationPreset({ gameId }).catch(() => null)
    if (!raw) return { bound: false, name: null, entries: [] }
    const split = splitPreset(raw.text, { entryOverrides: settings.presetEntries })
    return { bound: true, name: raw.name || null, error: split.ok ? null : split.error, entries: split.entries || [] }
  }

  async function modelsOf(gameId) {
    if (!gameId) return { inGame: false, catalog: [], background: null, foreground: null }
    const [catalog, background, foreground] = await Promise.all([
      host.listModels({ gameId }).catch(() => []),
      host.backgroundModel({ gameId }).catch(() => null),
      host.foregroundModel({ gameId }).catch(() => null),
    ])
    return { inGame: true, catalog, background, foreground }
  }

  /** 設定畫面一次要的資料。gameId 可省（不在遊戲中：只有用戶層）。 */
  async function query({ gameId = null } = {}) {
    const userLayer = user.get() || {}
    if (!gameId) {
      const merged = mergeSettings({ user: userLayer })
      return {
        inGame: false,
        layers: { user: { values: userLayer, readOnly: user.readOnly() }, card: null, game: null },
        value: merged.value, sources: merged.sources, warnings: merged.warnings,
        models: await modelsOf(null), preset: null, plugins: pluginList([]), pluginMaterials: [], busy: false,
        defaults: await defaultsStatus().catch(() => null),
      }
    }
    const resolved = await rules.resolve(gameId, { hasMvu: true })
    const cardInfo = resolved.cardInfo
    const declared = isPlainObject(cardInfo.declaration)
    const cardValues = declared ? cardSettingsOf(cardInfo.declaration) : {}
    // 卡片層只顯示能設的鍵（其他的由載入檢查警告）
    for (const key of Object.keys(cardValues)) if (!CARD_KEYS.includes(key)) delete cardValues[key]
    return {
      inGame: true,
      layers: {
        user: { values: userLayer, readOnly: user.readOnly() },
        card: { values: cardValues, declared, writable: declared && cardInfo.source === 'library', revision: cardInfo.revision, cardId: cardInfo.cardId, used: !!resolved.cardLayer },
        game: { values: resolved.gameLayer || {}, readOnly: resolved.game.readOnly },
      },
      value: resolved.settings,
      sources: resolved.sources,
      warnings: resolved.warnings,
      models: await modelsOf(gameId),
      preset: await presetOf(gameId, resolved.settings),
      plugins: pluginList(live.pluginsOf(gameId)),
      pluginMaterials: pluginMaterials(resolved.declaration),
      busy: await busyOf(gameId),
      defaults: await defaultsStatus().catch(() => null),
    }
  }

  /** 把一層改完後的設定檢查一遍；這次改的路徑被丟掉或有提醒就不存。 */
  function validate(layer, values, path) {
    const { warnings } = sanitizeLayer(values, layer)
    const hit = warnings.find(item => item.path === path || path.startsWith(item.path + '.') || item.path.startsWith(path + '.'))
    if (hit) throw invalid(hit.message, path)
  }

  /**
   * 改一項：{ layer, gameId?, path, value } 或 { layer, gameId?, path, clear: true }；卡片層要帶 revision（讀到時的卡片版本）。
   * 回傳 { ok: true }。
   */
  async function set({ layer, gameId = null, path, value, clear = false, revision }) {
    if (!LAYERS.includes(layer)) throw invalid('不認得的層「' + layer + '」', path)
    const parts = splitPath(path)
    if (!parts) throw invalid('設定路徑不對', path)
    if (!Object.prototype.hasOwnProperty.call(SETTING_LAYERS, parts[0]) || !SETTING_LAYERS[parts[0]].includes(layer)) throw invalid('「' + parts[0] + '」不能在這一層設定', path)
    if (!clear && value === undefined) throw invalid('沒有給值', path)
    if (layer !== 'user' && !gameId) throw new PjError('PJ_INTERNAL', '缺少 gameId', { stage: 'config:set' })
    const apply = current => {
      const next = deepClone(isPlainObject(current) ? current : {})
      if (clear) clearAt(next, parts)
      else setAt(next, parts, value)
      return next
    }
    // 歷史壓縮的三個數字看合併後的結果
    const checkHistory = async next => {
      if (parts[0] !== 'history' || clear) return
      const layers = layer === 'user'
        ? { user: next, ...(gameId ? await otherLayers(gameId) : {}) }
        : { user: user.get(), ...(await otherLayers(gameId)), [layer]: next }
      const problem = historyProblem(mergeSettings(layers).value.history)
      if (problem) throw invalid(problem, path)
    }

    if (layer === 'user') {
      if (user.readOnly()) throw new PjError('PJ_STALE', '插件資料來自較新版的本插件，不能改', { stage: 'config:set' })
      const next = apply(user.get())
      if (!clear) validate('user', next, path)
      await checkHistory(next)
      await user.save(next)
      host.log('info', '插件設定：' + (clear ? '清除 ' : '改了 ') + path)
      live.bumpAll('user', 'status')
      return { ok: true }
    }

    if (layer === 'game') {
      let checkError = null
      const saved = await store.update(gameId, async data => {
        const next = apply(data.settings)
        try {
          if (!clear) validate('game', next, path)
          await checkHistory(next)
        } catch (error) { checkError = error; return undefined }
        const out = { ...data }
        if (Object.keys(next).length) out.settings = next
        else delete out.settings
        return out
      })
      if (checkError) throw checkError
      if (saved === null) throw new PjError('PJ_STALE', '本局資料來自較新版插件，不能改', { stage: 'config:set' })
      host.log('info', '本局設定（gameId ' + gameId + '）：' + (clear ? '清除 ' : '改了 ') + path)
      live.bump(gameId, 'game', 'status')
      return { ok: true }
    }

    // 卡片層：改卡庫裡這張卡的工作版
    const cardInfo = await host.readCardDeclaration({ gameId })
    if (!isPlainObject(cardInfo.declaration)) throw new PjError('PJ_STALE', '這張卡沒有裁定聲明，卡片層的設定要寫在聲明裡', { stage: 'config:set' })
    if (cardInfo.source !== 'library') throw new PjError('PJ_STALE', '這局的卡片不在卡庫裡，不能改卡片層', { stage: 'config:set' })
    if (Number.isSafeInteger(revision) && Number.isSafeInteger(cardInfo.revision) && revision !== cardInfo.revision) {
      throw new PjError('PJ_CARD_CHANGED', '卡片剛被改過，請重新讀取', { stage: 'config:set' })
    }
    const top = parts[0]
    if (top === 'polish' && parts.join('.') !== 'polish.enabled') throw invalid('卡片層的 polish 只能改 enabled（其他欄位是規則）', path)
    const current = cardInfo.declaration[top]
    const next = apply({ [top]: current })[top]
    if (!clear) validate('card', { [top]: next }, path)
    const empty = next === undefined || (isPlainObject(next) && !Object.keys(next).length)
    await host.updateCardDeclaration({
      gameId,
      ...(empty ? { remove: [top] } : { set: { [top]: next } }),
      ...(Number.isSafeInteger(cardInfo.revision) ? { expectedRevision: cardInfo.revision } : {}),
    }).catch(error => {
      if (error && error.code === 'PJ_STALE' && error.detail && error.detail.hostCode === 'TAVERN_PLUGIN_REVISION_CONFLICT') throw new PjError('PJ_CARD_CHANGED', '卡片剛被改過，請重新讀取', { stage: 'config:set' })
      throw error
    })
    host.log('info', '卡片設定（gameId ' + gameId + '）：' + (clear ? '清除 ' : '改了 ') + path)
    live.bumpAll('card', 'status')
    return { ok: true }
  }

  async function otherLayers(gameId) {
    const resolved = await rules.resolve(gameId, { hasMvu: true })
    return { card: resolved.cardLayer, game: resolved.gameLayer }
  }

  async function updateGame(gameId, mutate, stage) {
    const saved = await store.update(gameId, mutate)
    if (saved === null) throw new PjError('PJ_STALE', '本局資料來自較新版插件，不能改', { stage })
    return saved
  }

  /** 改寫本局規則／用卡片最新版重建：複製卡片當下的規則（設計 §9.3）。 */
  async function copyRules({ gameId }) {
    const cardInfo = await host.readCardDeclaration({ gameId })
    if (!isPlainObject(cardInfo.declaration)) throw new PjError('PJ_STALE', '這張卡沒有裁定聲明，沒有規則可以複製', { stage: 'config:rules' })
    const state = await host.getTurnState({ gameId }).catch(() => null)
    const copy = makeCopy(cardInfo.declaration, { turn: state && Number.isInteger(state.turn) ? state.turn : null, now: now() })
    let rebuilt = false
    await updateGame(gameId, data => { rebuilt = !!readCopy(data); return { ...data, rules: copy } }, 'config:rules')
    host.log('info', (rebuilt ? '用卡片最新版重建本局副本' : '建立本局副本') + '（gameId ' + gameId + '，第 ' + copy.turn + ' 輪）')
    live.bump(gameId, 'game', 'status')
    return { ok: true, rebuilt }
  }

  /** 還原為跟著卡片：丟掉副本。 */
  async function restoreRules({ gameId }) {
    await updateGame(gameId, data => {
      if (!readCopy(data)) return undefined
      const out = { ...data }
      delete out.rules
      return out
    }, 'config:rules')
    host.log('info', '本局副本已丟掉，改回跟著卡片（gameId ' + gameId + '）')
    live.bump(gameId, 'game', 'status')
    return { ok: true }
  }

  /** 複製 JSON：副本的規則原文。 */
  async function rulesJson({ gameId }) {
    const { data } = await store.read(gameId)
    const copy = readCopy(data)
    if (!copy) throw new PjError('PJ_STALE', '這局沒有本局副本', { stage: 'config:rules' })
    return { json: JSON.stringify(copy.rules, null, 2) }
  }

  /** 直通開關（本局）。 */
  async function setPassthrough({ gameId, on }) {
    await updateGame(gameId, data => {
      const out = { ...data }
      if (on === true) out.passthrough = true
      else delete out.passthrough
      return out
    }, 'config:passthrough')
    host.log('info', '本局直通模式' + (on === true ? '已打開' : '已關閉') + '（gameId ' + gameId + '）')
    live.bump(gameId, 'game', 'status')
    return { ok: true, on: on === true }
  }

  /** B5 模板分頁：用這一局合併後的設定、生效中的聲明、綁定的預設，組出各請求的結構（材料都是佔位）。 */
  async function template({ gameId }) {
    if (!gameId) throw new PjError('PJ_STALE', '模板要在一局遊戲裡看', { stage: 'config:template' })
    const resolved = await rules.resolve(gameId, { hasMvu: true })
    const settings = resolved.settings
    const raw = await host.readGenerationPreset({ gameId }).catch(() => null)
    const preset = raw ? splitPreset(raw.text, { entryOverrides: settings.presetEntries }) : null
    const story = await volumesOf(gameId).catch(() => null)
    const hasVolumes = !!(story && (story.overview || (Array.isArray(story.volumes) && story.volumes.length)))
    return buildTemplates({
      settings,
      sources: resolved.sources,
      declaration: resolved.mode === 'active' ? resolved.declaration : null,
      active: resolved.mode === 'active',
      preset,
      plugins: pluginList(live.pluginsOf(gameId)),
      sectionAllowed: (target, plugin) => sectionAllowed(settings, target, plugin),
      placement: plugin => (settings.sectionPlacement && settings.sectionPlacement[plugin] === 'preset' ? 'preset' : 'external'),
      hasVolumes,
    })
  }

  return { query, set, copyRules, restoreRules, rulesJson, setPassthrough, template }
}
