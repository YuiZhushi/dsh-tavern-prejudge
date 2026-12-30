// 假的 host 層：照 lib/host/contract.js 實作，資料放記憶體。app 流程測試用。
// 行為必須和「真 host＋假 ctx.tavern」一致，由 test/contract/ 的同一套測試保證。

import { PjError } from '../../lib/core/errors.js'
import { jsonBytes } from '../../lib/core/hash.js'
import { STORAGE_LIMITS } from '../../lib/core/limits.js'
import { cloneGames, latestTurn, turnStateOf } from './tavern.js'

const DECLARATION_KEY = 'dsh.prejudge'

/**
 * games 的格式和 test/fakes/tavern.js 一樣；llm 是依呼叫順序的劇本（同 createFakeLlm），
 * 每個是 { text } 或 { chunks: [已正規化的 { type, text… }] } 或 { error: PjError }。
 * reasoning：{ 'provider/model': [{ id, name }] } 推理強度清單；null 表示宿主沒有 resolveModelInfo。
 */
export function createFakeHost({ games = {}, pluginData = null, llm = [], reasoning = {}, capabilities = { bodyGeneration: true, bodyGenerationDefaults: true, regenerateTurn: true }, damper = null } = {}) {
  const state = { games: cloneGames(games), pluginData: structuredClone(pluginData), generators: new Map(), defaults: new Map(), handlers: new Map(), published: [], modelCalls: [], turnObservers: [],
    settlementSections: [], settlementTasks: [], timelineHandlers: [], variableWrites: [], regenerations: [], settledHandlers: [], removedHandlers: [], cardHandlers: [], versionSignals: [], reasoning: reasoning === null ? null : structuredClone(reasoning), damper: damper ? structuredClone(damper) : null, tools: new Map(), skillSources: [] }
  const logs = []
  let llmIndex = 0

  function requireGame(gameId, stage) {
    const game = state.games[gameId]
    if (!game) throw new PjError('PJ_INTERNAL', '找不到这局游戏', { stage, detail: { hostCode: null } })
    return game
  }

  return {
    state,
    logs,

    async readCardDeclaration({ gameId }) {
      const game = requireGame(gameId, 'host:card')
      // 卡庫最新版（cardRaw）優先，沒有才用快照（card），和真 host 一樣
      const library = game.cardRaw ? (game.cardRaw.data || game.cardRaw) : null
      const extensions = (library || game.card || {}).extensions || {}
      const declaration = Object.prototype.hasOwnProperty.call(extensions, DECLARATION_KEY) ? structuredClone(extensions[DECLARATION_KEY]) : null
      const dshTavern = extensions.dsh_tavern || {}
      return { cardId: game.cardId || null, declaration, mvuVisibility: dshTavern.mvuVisibility ? structuredClone(dshTavern.mvuVisibility) : null, card: game.card ? structuredClone(game.card) : null,
        source: library ? 'library' : 'snapshot', revision: library ? (game.cardRevision || 0) : null }
    },

    async updateCardDeclaration({ gameId, set = {}, remove = [], expectedRevision }) {
      const game = requireGame(gameId, 'host:card-write')
      if (!game.cardId || !game.cardRaw) throw new PjError('PJ_STALE', '這局的卡片不在卡庫裡，不能改卡片層', { stage: 'host:card-write' })
      const library = game.cardRaw.data || game.cardRaw
      const declaration = library.extensions && library.extensions[DECLARATION_KEY]
      if (!declaration || typeof declaration !== 'object') throw new PjError('PJ_STALE', '這張卡沒有裁定聲明', { stage: 'host:card-write' })
      const current = game.cardRevision || 0
      if (Number.isSafeInteger(expectedRevision) && expectedRevision !== current) throw new PjError('PJ_STALE', '卡片剛被改過', { stage: 'host:card-write', detail: { hostCode: 'TAVERN_PLUGIN_REVISION_CONFLICT' } })
      const changed = Object.keys(set).length || remove.some(key => Object.prototype.hasOwnProperty.call(declaration, key))
      if (!changed) return { revision: current }
      for (const [key, value] of Object.entries(set)) declaration[key] = structuredClone(value)
      for (const key of remove) delete declaration[key]
      // 同一張卡的其他局也看到新版
      for (const other of Object.values(state.games)) {
        if (other !== game && other.cardId === game.cardId) { other.cardRaw = structuredClone(game.cardRaw); other.cardRevision = current + 1 }
      }
      game.cardRevision = current + 1
      return { revision: game.cardRevision }
    },

    async writeCardDeclaration({ gameId, declaration, expectedRevision }) {
      const game = requireGame(gameId, 'host:card-write')
      if (!game.cardId || !game.cardRaw) throw new PjError('PJ_STALE', '這局的卡片不在卡庫裡，不能改卡片規則', { stage: 'host:card-write' })
      const library = game.cardRaw.data || game.cardRaw
      const current = game.cardRevision || 0
      if (Number.isSafeInteger(expectedRevision) && expectedRevision !== current) throw new PjError('PJ_STALE', '卡片剛被改過', { stage: 'host:card-write', detail: { hostCode: 'TAVERN_PLUGIN_REVISION_CONFLICT' } })
      const exists = !!(library.extensions && Object.prototype.hasOwnProperty.call(library.extensions, DECLARATION_KEY))
      if ((declaration === null || declaration === undefined) && !exists) return { revision: current }
      if (declaration === null || declaration === undefined) delete library.extensions[DECLARATION_KEY]
      else {
        if (!library.extensions || typeof library.extensions !== 'object') library.extensions = {}
        library.extensions[DECLARATION_KEY] = structuredClone(declaration)
      }
      for (const other of Object.values(state.games)) {
        if (other !== game && other.cardId === game.cardId) { other.cardRaw = structuredClone(game.cardRaw); other.cardRevision = current + 1 }
      }
      game.cardRevision = current + 1
      return { revision: game.cardRevision }
    },

    onGameRemoved(handler) {
      state.removedHandlers.push(async event => {
        try { await handler(event || {}) } catch (error) { logs.push({ level: 'warn', message: '刪局後清理出錯：' + (error.code ? error.code + ' ' : '') + error.message }) }
      })
      return true
    },

    onCardChanged(handler) {
      state.cardHandlers.push(async event => {
        try { await handler({ cardId: (event && event.card) || null, revision: event && Number.isSafeInteger(event.revision) ? event.revision : null }) } catch (error) { logs.push({ level: 'warn', message: '卡片改動通知處理出錯：' + error.message }) }
      })
      return true
    },

    async modelReasoning({ provider, model }) {
      const table = state.reasoning
      if (table === null) return { available: false, efforts: [] }
      const efforts = table && table[provider + '/' + model]
      return { available: true, efforts: Array.isArray(efforts) ? structuredClone(efforts) : [] }
    },

    async listModels({ gameId }) {
      const game = state.games[gameId]
      return game && Array.isArray(game.modelCatalog) ? structuredClone(game.modelCatalog) : []
    },

    async readUserData() {
      return state.pluginData === null ? null : structuredClone(state.pluginData)
    },

    async saveUserData(data) {
      if (jsonBytes(data) > 256 * 1024 * 1024) throw new PjError('PJ_LIMIT_SIZE', '插件資料超過 256 MB', { stage: 'host:user' })
      state.pluginData = data === null ? null : structuredClone(data)
    },

    async readGameData({ gameId }) {
      const game = state.games[gameId]
      return game && game.data !== undefined && game.data !== null ? structuredClone(game.data) : null
    },

    async saveGameData({ gameId, data }) {
      const bytes = jsonBytes(data)
      if (bytes > STORAGE_LIMITS.gameDataBytes) throw new PjError('PJ_LIMIT_GAME_DATA', '本局資料超過 256 KB', { stage: 'host:game', detail: { bytes } })
      const game = requireGame(gameId, 'host:game')
      game.data = data === null ? null : structuredClone(data)
    },

    registerTool(spec) {
      if (capabilities.tools === false) return false
      state.tools.set(spec.name, spec)
      return true
    },

    skillSource({ dir, role = 'card' }) {
      if (capabilities.tools === false) return false
      state.skillSources.push({ dir, role })
      return true
    },

    // damper：null＝宿主沒有阻尼器設定接口；{ enabled } 是阻尼器設定（測試可直接改 state.damper）
    async damperEnabled() {
      const value = state.damper
      return value ? { available: true, enabled: value.enabled === true } : { available: false, enabled: false }
    },

    capabilities() {
      return { bodyGeneration: !!capabilities.bodyGeneration, bodyGenerationDefaults: !!capabilities.bodyGenerationDefaults, apiVersion: 8, flags: Object.keys(capabilities).filter(key => capabilities[key]).sort() }
    },

    registerBodyGenerator(spec) {
      state.generators.set(spec.name, spec)
      return () => state.generators.delete(spec.name)
    },

    async getBodyGenerationDefaults({ name }) {
      const value = state.defaults.get(name) || { mode: 'host', hostRegex: false }
      return { ...value }
    },

    async setBodyGenerationDefaults({ name, mode, hostRegex }) {
      const current = state.defaults.get(name) || { mode: 'host', hostRegex: false }
      const next = mode === 'host' ? { mode: 'host', hostRegex: false } : { mode, hostRegex: typeof hostRegex === 'boolean' ? hostRegex : current.hostRegex }
      state.defaults.set(name, next)
      return { ...next }
    },

    handle(name, handler) {
      // 和宿主同一條規則：加上前綴後只能用小寫字母、數字和 . _ : / -，最多 96 字（tavern-plugin 的 handle）
      const full = 'dsh-tavern-prejudge/' + name
      if (typeof name !== 'string' || !/^[a-z0-9._:/-]{1,96}$/.test(full)) throw new Error('handle 名稱無效：' + name)
      state.handlers.set('dsh-tavern-prejudge/' + name, handler)
      return () => state.handlers.delete('dsh-tavern-prejudge/' + name)
    },

    observeTurns(listener) {
      state.turnObservers.push(listener)
      return true
    },

    async getTurnState({ gameId }) {
      return turnStateOf(requireGame(gameId, 'host:turn'))
    },

    async getRequestContext({ gameId, turn }) {
      if (!Number.isInteger(turn)) return null
      const game = requireGame(gameId, 'host:context')
      const contexts = game.requestContexts || {}
      return contexts[turn] ? structuredClone(contexts[turn]) : null
    },

    async readGenerationPreset({ gameId }) {
      const game = state.games[gameId]
      if (!game) throw new PjError('PJ_MATERIAL_UNAVAILABLE', '讀不到本局的酒館預設：找不到这局游戏', { stage: 'host:preset' })
      return game.preset ? structuredClone(game.preset) : null
    },

    async foregroundModel({ gameId }) {
      const game = requireGame(gameId, 'host:model')
      return game.foregroundModel ? structuredClone(game.foregroundModel) : null
    },

    async readCardProfile({ gameId }) {
      const game = requireGame(gameId, 'host:card')
      const card = game.cardRaw ? (game.cardRaw.data || game.cardRaw) : game.card
      if (!card) return null
      return { description: card.description || '', personality: card.personality || '', scenario: card.scenario || '' }
    },

    async backgroundModel({ gameId }) {
      const game = requireGame(gameId, 'host:model')
      return game.backgroundModel ? structuredClone(game.backgroundModel) : null
    },

    async readPlayMaterial({ gameId }) {
      const game = requireGame(gameId, 'host:material')
      if (!game.playMaterial) return null
      return { worldbookEntries: structuredClone(game.playMaterial.worldbookEntries || []).map(entry => ({ title: entry.title, keys: entry.keys || [], enabled: entry.enabled !== false, constant: entry.constant === true, content: entry.content || '' })) }
    },

    // llm 可以是依呼叫順序的劇本陣列，或函式 (call) => 回應（判定並行時用，依提示詞內容回答）
    streamModel({ gameId, model, system, messages, maxTokens, temperature, tools, purpose, signal }) {
      const stage = 'model:' + (purpose || 'call')
      const call = structuredClone({ gameId, model, system, messages, maxTokens, temperature, tools: tools || null, purpose })
      state.modelCalls.push(call)
      const response = typeof llm === 'function' ? llm(call) || { text: '' } : llm[Math.min(llmIndex, llm.length - 1)] || { text: '' }
      llmIndex += 1
      return (async function* () {
        if (!model || !model.provider || !model.model) throw new PjError('PJ_MODEL_NOT_CONFIGURED', '這一局沒有可用的模型', { stage })
        if (response.delay) await new Promise(resolve => setTimeout(resolve, response.delay))
        if (signal && signal.aborted) throw new PjError('PJ_ABORTED', '已取消', { stage })
        if (response.error) throw response.error
        const chunks = response.chunks || [
          ...(response.text ? [{ type: 'text', text: response.text }] : []),
          ...(response.tool !== undefined ? [{ type: 'tool-call', name: 'submit_answers', arguments: typeof response.tool === 'string' ? response.tool : JSON.stringify(response.tool) }] : []),
          { type: 'finish', finishReason: 'stop' },
        ]
        for (const chunk of chunks) {
          if (signal && signal.aborted) throw new PjError('PJ_ABORTED', '已取消', { stage })
          await Promise.resolve()
          yield structuredClone(chunk)
        }
      })()
    },

    async publishState({ gameId, name, data }) {
      state.published.push({ gameId, name, data: structuredClone(data) })
    },

    // ---- 結算與時間線（M4）：資料格式同 test/fakes/tavern.js 的 timeline ----
    settlementSection({ name, text }) {
      state.settlementSections.push({ name, async text(args) {
        try {
          const value = await text(args || {})
          return typeof value === 'string' ? value : ''
        } catch (error) {
          logs.push({ level: 'warn', message: '結算說明段落 ' + name + ' 出錯：' + (error && error.code ? error.code + ' ' : '') + (error && error.message) })
          return ''
        }
      } })
      return true
    },

    settlementTask({ name, title, phase = 'after', run }) {
      state.settlementTasks.push({ name, title, phase, async run(args) {
        try { await run(args || {}) } catch (error) {
          if (error.code === 'PJ_ABORTED' || (args && args.signal && args.signal.aborted)) return
          logs.push({ level: 'warn', message: '結算任務 ' + name + ' 失敗：' + (error.code || 'PJ_INTERNAL') + ' ' + error.message })
        }
      } })
      return true
    },

    onTimelineChanged(handler) {
      state.timelineHandlers.push(async event => {
        try { await handler(event || {}) } catch (error) { logs.push({ level: 'warn', message: '時間線事件處理出錯：' + error.message }) }
      })
      return true
    },

    async setVariables({ gameId, turn, textVersion, variables }) {
      const game = requireGame(gameId, 'host:variables')
      const latest = latestTurn(game)
      if (!latest || latest.turn !== turn) throw new PjError('PJ_STALE', 'setVariables 只能改最新一轮', { stage: 'host:variables', detail: { hostCode: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' } })
      if (textVersion !== latest.entry.textVersion) throw new PjError('PJ_STALE', 'textVersion 不是当前版本', { stage: 'host:variables', detail: { hostCode: 'TAVERN_PLUGIN_STALE_VERSION' } })
      const failures = typeof game.gate === 'function' ? game.gate(variables) : []
      if (failures.length) throw new PjError('PJ_RULE_CHANGE_INVALID', '宿主拒絕寫入變量', { stage: 'host:variables', detail: { hostCode: 'DSH_MVU_WRITE_REJECTED', failures: failures.map(item => ({ path: item.path, rule: item.rule ?? null, message: item.message ?? null })) } })
      latest.entry.variables = structuredClone(variables)
      state.variableWrites.push({ gameId, turn, textVersion, variables: structuredClone(variables) })
      return { turn, textVersion }
    },

    async saveTurnData({ gameId, turn, textVersion, data }) {
      if (jsonBytes(data) > 64 * 1024) throw new PjError('PJ_LIMIT_SIZE', '裁定紀錄超過 64 KB', { stage: 'host:turn-data' })
      const game = requireGame(gameId, 'host:turn-data')
      const entry = (game.timeline || {})[turn]
      if (!entry) throw new PjError('PJ_STALE', '这一轮不存在', { stage: 'host:turn-data', detail: { hostCode: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' } })
      if (textVersion !== undefined && textVersion !== entry.textVersion) throw new PjError('PJ_STALE', 'textVersion 不是当前版本', { stage: 'host:turn-data', detail: { hostCode: 'TAVERN_PLUGIN_STALE_VERSION' } })
      entry.data = data === null ? null : structuredClone(data)
      return { turn, textVersion: entry.textVersion }
    },

    async readHistory({ gameId, from, to }) {
      const game = requireGame(gameId, 'host:history')
      return Object.keys(game.timeline || {}).map(Number).filter(turn => turn >= from && turn <= to && !game.timeline[turn].pending)
        .sort((a, b) => a - b).map(turn => ({ turn, input: game.timeline[turn].input || '', text: game.timeline[turn].text || '' }))
    },

    onTurnSettled(handler) {
      state.settledHandlers.push(async event => {
        try { await handler(event || {}) } catch (error) { logs.push({ level: 'warn', message: '結算後處理出錯：' + (error.code ? error.code + ' ' : '') + error.message }) }
      })
      return true
    },

    async versionSignal({ gameId, turn, textVersion }) {
      const controller = new AbortController()
      state.versionSignals.push({ gameId, turn, textVersion, controller })
      return controller.signal
    },

    async publishOutput({ gameId, turn, name, value }) {
      if (jsonBytes(value) > 64 * 1024) throw new PjError('PJ_LIMIT_SIZE', '產出超過 64 KB', { stage: 'host:output' })
      const game = requireGame(gameId, 'host:output')
      const entry = (game.timeline || {})[turn]
      if (!entry) throw new PjError('PJ_STALE', '这一轮不存在', { stage: 'host:output', detail: { hostCode: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' } })
      entry.outputs = { ...(entry.outputs || {}), [name]: structuredClone(value) }
      return { turn, textVersion: entry.textVersion }
    },

    async readOutput({ gameId, turn, name }) {
      const game = requireGame(gameId, 'host:output')
      const turns = Object.keys(game.timeline || {}).map(Number).filter(item => item <= turn).sort((a, b) => b - a)
      for (const item of turns) {
        const entry = game.timeline[item]
        if (entry.outputs && entry.outputs[name] !== undefined && entry.outputs[name] !== null) return { turn: item, textVersion: entry.textVersion, value: structuredClone(entry.outputs[name]) }
      }
      return null
    },
    async readTurn({ gameId, turn }) {
      const game = requireGame(gameId, 'host:turn')
      const entry = (game.timeline || {})[turn]
      if (!entry || entry.pending) return null
      return { turn, textVersion: entry.textVersion || null, variables: entry.variables ? structuredClone(entry.variables) : null }
    },

    async readTurnData({ gameId, turn }) {
      const game = requireGame(gameId, 'host:turn-data')
      const turns = Object.keys(game.timeline || {}).map(Number).filter(item => item <= turn).sort((a, b) => b - a)
      for (const item of turns) {
        const entry = game.timeline[item]
        if (entry.data !== undefined && entry.data !== null) return { turn: item, textVersion: entry.textVersion, data: structuredClone(entry.data) }
      }
      return null
    },

    async regenerateTurn({ gameId, turn, textVersion, guidance }) {
      if (capabilities.regenerateTurn === false) throw new PjError('PJ_INTERNAL', '這版 DSH Tavern 沒有 regenerateTurn', { stage: 'host:regenerate' })
      const game = requireGame(gameId, 'host:regenerate')
      const latest = latestTurn(game)
      if (!latest || latest.turn !== turn) throw new PjError('PJ_STALE', 'regenerateTurn 只能用于最新一轮正文', { stage: 'host:regenerate', detail: { hostCode: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' } })
      if (textVersion !== latest.entry.textVersion) throw new PjError('PJ_STALE', 'textVersion 不是当前版本', { stage: 'host:regenerate', detail: { hostCode: 'TAVERN_PLUGIN_STALE_VERSION' } })
      latest.entry.textVersion = textVersion + '-r'
      latest.entry.data = null
      state.regenerations.push({ gameId, turn, textVersion, guidance: guidance || '' })
      return { turn, textVersion: latest.entry.textVersion }
    },

    log(level, message, detail) {
      logs.push({ level, message, detail })
    },
  }
}
