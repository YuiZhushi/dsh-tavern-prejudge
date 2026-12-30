// 假的 ctx.tavern：照宿主真實的限制檢查參數，不能比真的寬鬆（架構.md §7.2 第 3 條）。
// 每次呼叫都記在 calls 裡，host 轉接測試用來檢查參數。
// 已模擬的宿主限制（出處：tavern-plugin/lib/plugin-api.js、lib/domain/plugin-data.js）：
// - savePluginData：256 MiB，UTF-8 位元組；data 不能是 undefined
// - saveGameData：宿主不擋大小（saveGame 用 Infinity），但 data 不能是 undefined、必須能序列化
// - 不存在的局：requireGame 丟錯

const MAX_PLUGIN_DATA = 256 * 1024 * 1024

function hostError(message, code) {
  return Object.assign(new Error(message), code ? { code } : {})
}

function encode(value, limit, label) {
  let text
  try { text = JSON.stringify(value) } catch { throw hostError(label + ' 必须能序列化为 JSON', 'TAVERN_PLUGIN_INVALID') }
  if (text === undefined) throw hostError(label + ' 必须能序列化为 JSON', 'TAVERN_PLUGIN_INVALID')
  if (new TextEncoder().encode(text).length > limit) throw hostError(label + ' 不能超过 ' + Math.round(limit / 1024) + ' KB', 'TAVERN_PLUGIN_INVALID')
  return JSON.parse(text)
}

const DEFAULT_CAPABILITIES = { bodyGeneration: 1, bodyGenerationDefaults: 1, generationPresets: 1, regenerateTurn: 1 }

/** games 深拷貝；gate（模擬宿主寫入閘門的函式）不能 structuredClone，原樣帶過去。 */
export function cloneGames(games) {
  const out = {}
  for (const [id, game] of Object.entries(games || {})) {
    const { gate, ...rest } = game || {}
    out[id] = structuredClone(rest)
    if (gate) out[id].gate = gate
  }
  return out
}

/** 最新一輪：timeline 裡最大的輪號。 */
/** 和真宿主一樣：有時間線時，輪號和正文版本跟著目前顯示的最新一輪；turnState 的其他欄位（busy 等）照測試給的。 */
export function turnStateOf(game) {
  if (!game.turnState) return null
  const latest = latestTurn(game)
  return latest ? { ...structuredClone(game.turnState), turn: latest.turn, textVersion: latest.entry.textVersion } : structuredClone(game.turnState)
}

export function latestTurn(game) {
  const turns = Object.keys(game.timeline || {}).map(Number).sort((a, b) => b - a)
  return turns.length ? { turn: turns[0], entry: game.timeline[turns[0]] } : null
}
const HANDLE_NAME = /^[a-z0-9._:/-]{1,96}$/
const STATE_NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/

/**
 * games[gameId]：{ card, cardId, data, turnState, requestContexts: { [turn]: {...} }, preset: {id,name,revision,text}|null, foregroundModel }
 * 另模擬：bodyGenerator 註冊（state.generators）、bodyGenerationDefaults（state.defaults）、handle（state.handlers）、publishState（state.published）。
 */
export function createFakeTavern({ games = {}, pluginData = null, apiVersion = 8, capabilities = DEFAULT_CAPABILITIES, damper = null } = {}) {
  const state = { games: cloneGames(games), pluginData: structuredClone(pluginData), generators: new Map(), defaults: new Map(), handlers: new Map(), published: [], turnSections: [], settlementSections: [], settlementTasks: [], timelineHandlers: [], settledHandlers: [], removedHandlers: [], cardHandlers: [], versionSignals: [], tools: new Map(), skillSources: [] }
  const calls = []
  const failNext = new Map()

  function record(method, args) {
    calls.push({ method, args: structuredClone(args) })
    const error = failNext.get(method)
    if (error) { failNext.delete(method); throw error }
  }

  function requireGame(gameId) {
    const game = state.games[gameId]
    if (!game) throw hostError('找不到这局游戏')
    return game
  }

  return {
    apiVersion,
    capabilities: structuredClone(capabilities),
    calls,
    state,
    registerTool(spec) { record('registerTool', { name: spec.name, modes: spec.modes }); state.tools.set(spec.name, spec) },
    skillSource(args) { record('skillSource', args); state.skillSources.push(args) },
    // 敘事阻尼器設定（capabilities.damperSettings === 1 才有）；damper 是 config
    ...(capabilities.damperSettings === 1 ? {
      async readDamperSettings() {
        record('readDamperSettings', {})
        if (failNext.has('readDamperSettings')) { const error = failNext.get('readDamperSettings'); failNext.delete('readDamperSettings'); throw error }
        return { config: structuredClone(damper || { enabled: false }), credential: { configured: false, source: null, keyName: null } }
      },
    } : {}),
    /** 讓下一次呼叫某個方法丟出指定錯誤（測錯誤轉換）。 */
    failNextCall(method, error) { failNext.set(method, error) },

    async getCard({ gameId } = {}) {
      record('getCard', { gameId })
      const game = requireGame(gameId)
      return game.card ? structuredClone(game.card) : null
    },
    async readCardRaw({ card } = {}) {
      record('readCardRaw', { card })
      const game = Object.values(state.games).find(item => item.cardId === card && item.cardRaw)
      if (!game) throw hostError('人物卡不存在：' + card, 'TAVERN_PLUGIN_NOT_FOUND')
      return structuredClone(game.cardRaw)
    },
    async cardRevision({ card } = {}) {
      record('cardRevision', { card })
      const game = Object.values(state.games).find(item => item.cardId === card && item.cardRaw)
      if (!game) throw hostError('人物卡不存在：' + card, 'TAVERN_PLUGIN_NOT_FOUND')
      return game.cardRevision || 0
    },
    async updateCardRaw({ card, operations, expectedRevision } = {}) {
      record('updateCardRaw', { card, operations, expectedRevision })
      // 和宿主一樣檢查參數：operations 1 項以上、op 是 set／delete、path 是 / 開頭的 JSON Pointer
      if (!Array.isArray(operations) || !operations.length) throw new TypeError('operations 需要 1–64 项')
      const games = Object.values(state.games).filter(item => item.cardId === card && item.cardRaw)
      if (!games.length) throw hostError('人物卡不存在：' + card, 'TAVERN_PLUGIN_NOT_FOUND')
      const current = games[0].cardRevision || 0
      if (expectedRevision !== undefined && expectedRevision !== current) throw hostError('人物卡已被修改', 'TAVERN_PLUGIN_REVISION_CONFLICT')
      const raw = structuredClone(games[0].cardRaw)
      for (const op of operations) {
        if (!op || !['set', 'delete'].includes(op.op)) throw new TypeError('op 必须是 set 或 delete')
        if (typeof op.path !== 'string' || !op.path.startsWith('/')) throw new TypeError('path 必须是以 / 开头的 JSON Pointer')
        const parts = op.path.slice(1).split('/').map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'))
        let target = raw
        for (const part of parts.slice(0, -1)) {
          if (!target || typeof target !== 'object' || !(part in target)) throw hostError('路径不存在：' + op.path, 'TAVERN_PLUGIN_INVALID')
          target = target[part]
        }
        const last = parts[parts.length - 1]
        if (op.op === 'delete') delete target[last]
        else target[last] = structuredClone(op.value)
      }
      for (const game of games) { game.cardRaw = structuredClone(raw); game.cardRevision = current + 1 }
      return { changed: true, revision: current + 1 }
    },
    async taskModels({ gameId } = {}) {
      record('taskModels', { gameId })
      const game = requireGame(gameId)
      return { catalog: structuredClone(game.modelCatalog || []), background: game.backgroundModel || null }
    },
    async getGameCardId({ gameId } = {}) {
      record('getGameCardId', { gameId })
      const game = state.games[gameId]
      return game && game.cardId ? game.cardId : null
    },
    async readPluginData() {
      record('readPluginData', {})
      return state.pluginData === null ? null : structuredClone(state.pluginData)
    },
    async savePluginData({ data } = {}) {
      record('savePluginData', { data })
      if (data === undefined) throw new TypeError('data 不能省略')
      state.pluginData = data === null ? null : encode(data, MAX_PLUGIN_DATA, 'data')
    },
    async readGameData({ gameId } = {}) {
      record('readGameData', { gameId })
      const game = state.games[gameId]
      return game && game.data !== undefined && game.data !== null ? structuredClone(game.data) : null
    },
    async saveGameData({ gameId, data } = {}) {
      record('saveGameData', { gameId, data })
      const game = requireGame(gameId)
      if (data === undefined) throw new TypeError('data 不能省略；要清除请传 null')
      game.data = data === null ? null : encode(data, Infinity, 'data')
    },

    bodyGenerator(spec) {
      record('bodyGenerator', { name: spec && spec.name, title: spec && spec.title })
      if (!spec || typeof spec.name !== 'string' || typeof spec.generate !== 'function') throw new TypeError('bodyGenerator 需要 name 和 generate')
      if (state.generators.has(spec.name)) throw hostError('生成器已注册：' + spec.name)
      state.generators.set(spec.name, spec)
      return () => state.generators.delete(spec.name)
    },
    async bodyGenerationDefaults(args = {}) {
      record('bodyGenerationDefaults', args)
      const { name, mode, hostRegex } = args
      if (!state.generators.has(name)) throw hostError('没有这个生成器：' + name)
      const current = state.defaults.get(name) || { mode: 'host', hostRegex: false }
      if (mode === undefined) {
        if (hostRegex !== undefined) throw hostError('只更新 hostRegex 时本生成器必须已是默认')
        return { ...current }
      }
      if (!['plugin-direct', 'plugin-tool-call', 'host'].includes(mode)) throw hostError('mode 无效', 'TAVERN_PLUGIN_INVALID')
      if (mode === 'host' && hostRegex !== undefined) throw hostError('切回宿主时不能同时设置 hostRegex', 'TAVERN_PLUGIN_INVALID')
      if (hostRegex !== undefined && typeof hostRegex !== 'boolean') throw hostError('hostRegex 必须是布尔值', 'TAVERN_PLUGIN_INVALID')
      const next = mode === 'host' ? { mode: 'host', hostRegex: false } : { mode, hostRegex: hostRegex === undefined ? current.hostRegex : hostRegex }
      state.defaults.set(name, next)
      return { ...next }
    },
    handle(name, handler) {
      record('handle', { name })
      if (typeof name !== 'string' || !HANDLE_NAME.test(name)) throw hostError('handle 名称无效：' + name, 'TAVERN_PLUGIN_INVALID')
      if (state.handlers.has(name)) throw hostError('处理函数已注册：' + name)
      state.handlers.set(name, handler)
      return () => state.handlers.delete(name)
    },
    turnSection(spec) {
      record('turnSection', { name: spec && spec.name })
      state.turnSections.push(spec)
    },
    async getTurnState({ gameId } = {}) {
      record('getTurnState', { gameId })
      return turnStateOf(requireGame(gameId))
    },
    async getRequestContext({ gameId, turn } = {}) {
      record('getRequestContext', { gameId, turn })
      if (!Number.isInteger(turn)) throw hostError('turn 必须是整数', 'TAVERN_PLUGIN_INVALID')
      const game = requireGame(gameId)
      const contexts = game.requestContexts || {}
      return contexts[turn] ? structuredClone(contexts[turn]) : null
    },
    async readGenerationPreset({ gameId, id } = {}) {
      record('readGenerationPreset', { gameId, id })
      const game = requireGame(gameId)
      if (!game.preset) throw hostError('本局未绑定宿主预设')
      return structuredClone(game.preset)
    },
    async foregroundModel({ gameId } = {}) {
      record('foregroundModel', { gameId })
      const game = requireGame(gameId)
      return game.foregroundModel ? structuredClone(game.foregroundModel) : null
    },
    async backgroundModel({ gameId } = {}) {
      record('backgroundModel', { gameId })
      const game = requireGame(gameId)
      return game.backgroundModel ? structuredClone(game.backgroundModel) : null
    },
    async getPlayMaterial({ gameId } = {}) {
      record('getPlayMaterial', { gameId })
      const game = requireGame(gameId)
      return game.playMaterial ? structuredClone(game.playMaterial) : null
    },
    // ---- 結算與時間線（M4）：timeline[turn] = { textVersion, variables, data }，最大的輪號是最新一輪 ----
    settlementSection(spec) {
      record('settlementSection', { name: spec && spec.name })
      if (!spec || typeof spec.name !== 'string' || (typeof spec.text !== 'string' && typeof spec.text !== 'function')) throw new TypeError('settlementSection 需要 name 和 text')
      state.settlementSections.push(spec)
    },
    settlementTask(spec) {
      record('settlementTask', { name: spec && spec.name, phase: spec && spec.phase })
      if (!spec || typeof spec.name !== 'string' || typeof spec.run !== 'function') throw new TypeError('settlementTask 需要 name 和 run')
      if (spec.phase && !['before', 'parallel', 'after'].includes(spec.phase)) throw hostError('phase 无效', 'TAVERN_PLUGIN_INVALID')
      state.settlementTasks.push(spec)
    },
    onTimelineChanged(handler) {
      record('onTimelineChanged', {})
      if (typeof handler !== 'function') throw new TypeError('handler 必须是函数')
      state.timelineHandlers.push(handler)
    },
    async setVariables({ gameId, turn, textVersion, variables } = {}) {
      record('setVariables', { gameId, turn, textVersion, variables })
      const game = requireGame(gameId)
      const latest = latestTurn(game)
      if (!latest || latest.turn !== turn) throw hostError('setVariables 只能改最新一轮', 'TAVERN_PLUGIN_TURN_UNAVAILABLE')
      if (typeof textVersion !== 'string' || textVersion !== latest.entry.textVersion) throw hostError('setVariables 的 textVersion 不是这一轮当前显示的正文版本', 'TAVERN_PLUGIN_STALE_VERSION')
      if (!variables || typeof variables !== 'object' || Array.isArray(variables)) throw new TypeError('variables 必须是对象')
      const failures = typeof game.gate === 'function' ? game.gate(variables) : []
      if (failures.length) throw Object.assign(new Error('变量没有保存：' + failures.map(item => item.message || item.path).join('；')), { code: 'DSH_MVU_WRITE_REJECTED', failures })
      latest.entry.variables = encode(variables, 1024 * 1024, 'variables')
      return { turn, textVersion }
    },
    async saveTurnData({ gameId, turn, textVersion, data } = {}) {
      record('saveTurnData', { gameId, turn, textVersion, data })
      const game = requireGame(gameId)
      const entry = (game.timeline || {})[turn]
      if (!entry) throw hostError('这一轮不存在', 'TAVERN_PLUGIN_TURN_UNAVAILABLE')
      if (textVersion !== undefined && textVersion !== entry.textVersion) throw hostError('textVersion 不是当前版本', 'TAVERN_PLUGIN_STALE_VERSION')
      if (data === undefined) throw new TypeError('data 不能省略')
      entry.data = data === null ? null : encode(data, 64 * 1024, 'data')
      return { turn, textVersion: entry.textVersion }
    },
    async getHistory({ gameId, from, to } = {}) {
      record('getHistory', { gameId, from, to })
      const game = requireGame(gameId)
      const end = to === undefined ? from + 49 : Math.min(to, from + 49)
      return Object.keys(game.timeline || {}).map(Number).filter(turn => turn >= from && turn <= end && !game.timeline[turn].pending)
        .sort((a, b) => a - b).map(turn => ({ turn, input: game.timeline[turn].input || '', text: game.timeline[turn].text || '', rawText: game.timeline[turn].text || '' }))
    },
    onGameRemoved(handler) {
      record('onGameRemoved', {})
      if (typeof handler !== 'function') throw new TypeError('handler 必须是函数')
      state.removedHandlers.push(handler)
    },
    onCardChanged(handler) {
      record('onCardChanged', {})
      if (typeof handler !== 'function') throw new TypeError('handler 必须是函数')
      state.cardHandlers.push(handler)
    },
    onTurnSettled(handler) {
      record('onTurnSettled', {})
      if (typeof handler !== 'function') throw new TypeError('handler 必须是函数')
      state.settledHandlers.push(handler)
    },
    async versionSignal({ gameId, turn, textVersion } = {}) {
      record('versionSignal', { gameId, turn, textVersion })
      const controller = new AbortController()
      state.versionSignals.push({ gameId, turn, textVersion, controller })
      return controller.signal
    },
    async publishOutput({ gameId, turn, name, value } = {}) {
      record('publishOutput', { gameId, turn, name })
      const game = requireGame(gameId)
      const entry = (game.timeline || {})[turn]
      if (!entry) throw hostError('这一轮不存在', 'TAVERN_PLUGIN_TURN_UNAVAILABLE')
      if (value === undefined) throw new TypeError('value 不能省略；要清除请传 null')
      if (JSON.stringify(value).length > 64 * 1024) throw new Error('产出最多 64 KB')
      entry.outputs = { ...(entry.outputs || {}), [name]: structuredClone(value) }
      return { turn, textVersion: entry.textVersion }
    },
    async readOutput({ gameId, turn, plugin, name } = {}) {
      record('readOutput', { gameId, turn, plugin, name })
      const game = requireGame(gameId)
      const turns = Object.keys(game.timeline || {}).map(Number).filter(item => item <= turn).sort((a, b) => b - a)
      for (const item of turns) {
        const entry = game.timeline[item]
        if (entry.outputs && entry.outputs[name] !== undefined && entry.outputs[name] !== null) return { plugin, name, turn: item, textVersion: entry.textVersion, value: structuredClone(entry.outputs[name]) }
      }
      return null
    },
    async getTurn({ gameId, turn } = {}) {
      record('getTurn', { gameId, turn })
      const game = requireGame(gameId)
      const entry = (game.timeline || {})[turn]
      if (!entry || entry.pending) return null
      return { gameId, turn, textVersion: entry.textVersion, greeting: false, text: entry.text || '', rawText: entry.text || '', variables: entry.variables ? structuredClone(entry.variables) : null }
    },
    async readTurnData({ gameId, turn } = {}) {
      record('readTurnData', { gameId, turn })
      const game = requireGame(gameId)
      const turns = Object.keys(game.timeline || {}).map(Number).filter(item => item <= turn).sort((a, b) => b - a)
      for (const item of turns) {
        const entry = game.timeline[item]
        if (entry.data !== undefined && entry.data !== null) return { turn: item, textVersion: entry.textVersion, data: structuredClone(entry.data) }
      }
      return null
    },
    async regenerateTurn({ gameId, turn, textVersion, guidance } = {}) {
      record('regenerateTurn', { gameId, turn, textVersion, guidance })
      const game = requireGame(gameId)
      const latest = latestTurn(game)
      if (!latest || latest.turn !== turn) throw hostError('regenerateTurn 只能用于最新一轮正文', 'TAVERN_PLUGIN_TURN_UNAVAILABLE')
      if (textVersion !== latest.entry.textVersion) throw hostError('textVersion 不是当前版本', 'TAVERN_PLUGIN_STALE_VERSION')
      latest.entry.textVersion = textVersion + '-r'
      latest.entry.data = null
      return { turn, textVersion: latest.entry.textVersion }
    },

    async publishState({ gameId, name, data } = {}) {
      record('publishState', { gameId, name, data })
      requireGame(gameId)
      if (typeof name !== 'string' || !STATE_NAME.test(name)) throw hostError('name 无效', 'TAVERN_PLUGIN_INVALID')
      state.published.push({ gameId, name, data: data === null ? null : encode(data, 256 * 1024, 'data') })
    },
  }
}

/**
 * 假的 DSH llm 服務。responses：依呼叫順序回傳的劇本，每個是 { chunks: [...原始 chunk] } 或 { error }。
 * 沒給 chunks 時用 text 組成「text-delta…＋finish stop」。
 */
export function createFakeLlm(responses = []) {
  const calls = []
  let index = 0
  return {
    calls,
    async stream(options) {
      calls.push(structuredClone({ ...options, signal: undefined }))
      if (!options || !Array.isArray(options.messages) || typeof options.sessionId !== 'string') throw new TypeError('stream 需要 messages 和 sessionId')
      for (const message of options.messages) {
        if (!message.id || !['user', 'assistant'].includes(message.role) || !Array.isArray(message.content)) throw new TypeError('messages 格式不對')
      }
      const response = responses[Math.min(index, responses.length - 1)] || { text: '' }
      index += 1
      if (response.error) throw response.error
      const chunks = response.chunks || [
        ...splitText(response.text || '').map(text => ({ type: 'text-delta', index: 0, text })),
        { type: 'finish', reason: { kind: 'stop' } },
      ]
      const signal = options.signal
      return (async function* () {
        for (const chunk of chunks) {
          if (signal && signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' })
          await Promise.resolve()
          yield structuredClone(chunk)
        }
      })()
    },
  }
}

function splitText(text) {
  const parts = []
  for (let start = 0; start < text.length; start += 5) parts.push(text.slice(start, start + 5))
  return parts
}
