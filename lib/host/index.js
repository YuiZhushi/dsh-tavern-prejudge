// 真的 host 層：把宿主的 ctx.tavern 和 DSH 的 llm 服務轉成 contract.js 定義的接口，宿主錯誤一律轉成 PjError。
// 只在 index.mjs 建立一次（架構.md §7.2 第 4 條）。

import { PjError, isPjError, toPjError, HOST_SAFE_TOKEN } from '../core/errors.js'
import { jsonBytes } from '../core/hash.js'
import { STORAGE_LIMITS } from '../core/limits.js'

export const PLUGIN_ID = 'dsh-tavern-prejudge'
export const DECLARATION_KEY = 'dsh.prejudge'
const LOG_PREFIX = '[' + PLUGIN_ID + ']'
const MAX_USER_DATA = 256 * 1024 * 1024

/** 宿主錯誤 → PjError（架構.md 附錄 A 的對照）。 */
export function mapHostError(error, stage) {
  if (isPjError(error)) return error
  const code = error && error.code
  const message = error && error.message ? String(error.message).slice(0, 300) : String(error)
  if (code === 'TAVERN_PLUGIN_STALE_VERSION' || code === 'TAVERN_PLUGIN_TURN_UNAVAILABLE' || code === 'TAVERN_PLUGIN_REVISION_CONFLICT') {
    return new PjError('PJ_STALE', message, { stage, detail: { hostCode: code } })
  }
  if (error && error.name === 'AbortError') return new PjError('PJ_ABORTED', message, { stage })
  return new PjError('PJ_INTERNAL', message, { stage, detail: { hostCode: code || null } })
}

function httpStatusOf(error) {
  for (const value of [error && error.status, error && error.statusCode, error && error.httpStatus, error && error.response && error.response.status]) {
    const number = Number(value)
    if (Number.isInteger(number) && number >= 100 && number <= 599) return number
  }
  return null
}

/** 模型服務的錯誤 → PjError（架構.md §6.1 的 model 類）。 */
export function mapModelError(error, { stage, signal } = {}) {
  if (isPjError(error)) return error
  if ((signal && signal.aborted) || (error && error.name === 'AbortError')) return new PjError('PJ_ABORTED', '已取消', { stage })
  const status = httpStatusOf(error)
  const text = error && error.message ? String(error.message) : String(error)
  const detail = { httpStatus: status, providerCode: typeof (error && error.code) === 'string' ? error.code : null }
  if (status === 429 || /rate.?limit|too many requests/i.test(text)) return new PjError('PJ_MODEL_RATE_LIMIT', '模型服務限流，請稍後再試', { stage, detail })
  if (status === 401 || status === 402 || status === 403 || /api.?key|unauthori[sz]ed|quota|insufficient/i.test(text)) return new PjError('PJ_MODEL_AUTH', '模型金鑰或額度有問題', { stage, detail })
  return new PjError('PJ_MODEL_NETWORK', '模型呼叫失敗：' + text.slice(0, 200), { stage, detail })
}

/** PjError → 宿主正文生成器的失敗格式（plugin-api-game.md「失败契约」）：只帶安全的欄位。 */
export function toHostFailure(error) {
  const pj = toPjError(error, 'writer')
  const out = new Error(String(pj.message || pj.code).slice(0, 500))
  out.code = pj.code
  if (pj.stage && HOST_SAFE_TOKEN.test(pj.stage)) out.stage = pj.stage
  const details = {}
  const detail = pj.detail || {}
  if (Number.isInteger(detail.httpStatus) && detail.httpStatus >= 100 && detail.httpStatus <= 599) details.httpStatus = detail.httpStatus
  for (const key of ['providerCode', 'finishReason', 'blockReason']) {
    if (typeof detail[key] === 'string' && HOST_SAFE_TOKEN.test(detail[key])) details[key] = detail[key]
  }
  if (Object.keys(details).length) out.details = details
  return out
}

let messageCounter = 0
function toLlmMessages(messages) {
  return messages.map(message => ({
    id: PLUGIN_ID + '-' + Date.now().toString(36) + '-' + (messageCounter += 1),
    role: message.role,
    content: [{ type: 'text', text: message.text }],
    source: { kind: 'plugin', plugin: PLUGIN_ID },
  }))
}

const SAFETY_FINISH = /safety|content.?filter|refus|block/i

function extensionsOf(card) {
  return card && card.extensions && typeof card.extensions === 'object' ? card.extensions : {}
}

/** JSON Pointer 的一段（RFC 6901）。 */
function pointerPart(key) {
  return String(key).replace(/~/g, '~0').replace(/\//g, '~1')
}

export function createHost(tavern, options = {}) {
  // 第二個參數舊寫法是 logger 本身
  const logger = options && typeof options.info === 'function' ? options : options.logger || console
  const llm = options && options.llm ? options.llm : null
  const publishFailures = new Map() // gameId → 上次記過的 publishState 錯誤

  async function call(stage, fn) {
    try {
      return await fn()
    } catch (error) {
      throw mapHostError(error, stage)
    }
  }

  const host = {
    async readCardDeclaration({ gameId }) {
      return call('host:card', async () => {
        const card = await tavern.getCard({ gameId })
        const cardId = typeof tavern.getGameCardId === 'function' ? await tavern.getGameCardId({ gameId }) : null
        // 聲明優先讀卡庫最新版（設計 §9.1）：遊玩中的局用的是開局時的快照，卡片改版要下一輪就生效
        let extensions = extensionsOf(card)
        let source = 'snapshot'
        let revision = null
        if (cardId && typeof tavern.readCardRaw === 'function') {
          const raw = await tavern.readCardRaw({ card: cardId }).catch(() => null)
          if (raw && typeof raw === 'object') {
            extensions = extensionsOf(raw.data && typeof raw.data === 'object' ? raw.data : raw)
            source = 'library'
            if (typeof tavern.cardRevision === 'function') {
              const value = await tavern.cardRevision({ card: cardId }).catch(() => null)
              revision = Number.isSafeInteger(value) ? value : null
            }
          }
        }
        const declaration = Object.prototype.hasOwnProperty.call(extensions, DECLARATION_KEY) ? extensions[DECLARATION_KEY] : null
        const dshTavern = extensions.dsh_tavern && typeof extensions.dsh_tavern === 'object' ? extensions.dsh_tavern : {}
        return {
          cardId: cardId || null,
          declaration: declaration === undefined ? null : declaration,
          mvuVisibility: dshTavern.mvuVisibility && typeof dshTavern.mvuVisibility === 'object' ? dshTavern.mvuVisibility : null,
          card: card || null,
          source,
          revision,
        }
      })
    },

    async updateCardDeclaration({ gameId, set = {}, remove = [], expectedRevision }) {
      return call('host:card-write', async () => {
        const cardId = typeof tavern.getGameCardId === 'function' ? await tavern.getGameCardId({ gameId }) : null
        if (!cardId || typeof tavern.readCardRaw !== 'function' || typeof tavern.updateCardRaw !== 'function') {
          throw new PjError('PJ_STALE', '這局的卡片不在卡庫裡，不能改卡片層', { stage: 'host:card-write' })
        }
        const raw = await tavern.readCardRaw({ card: cardId })
        const nested = raw && raw.data && typeof raw.data === 'object'
        const extensions = extensionsOf(nested ? raw.data : raw)
        if (!Object.prototype.hasOwnProperty.call(extensions, DECLARATION_KEY) || !extensions[DECLARATION_KEY] || typeof extensions[DECLARATION_KEY] !== 'object') {
          throw new PjError('PJ_STALE', '這張卡沒有裁定聲明', { stage: 'host:card-write' })
        }
        const base = (nested ? '/data' : '') + '/extensions/' + pointerPart(DECLARATION_KEY) + '/'
        const operations = [
          ...Object.entries(set).map(([key, value]) => ({ op: 'set', path: base + pointerPart(key), value })),
          ...remove.filter(key => Object.prototype.hasOwnProperty.call(extensions[DECLARATION_KEY], key)).map(key => ({ op: 'delete', path: base + pointerPart(key) })),
        ]
        if (!operations.length) return { revision: Number.isSafeInteger(expectedRevision) ? expectedRevision : null }
        const result = await tavern.updateCardRaw({ card: cardId, operations, ...(Number.isSafeInteger(expectedRevision) ? { expectedRevision } : {}) })
        return { revision: result && Number.isSafeInteger(result.revision) ? result.revision : null }
      })
    },

    async writeCardDeclaration({ gameId, declaration, expectedRevision }) {
      return call('host:card-write', async () => {
        const cardId = typeof tavern.getGameCardId === 'function' ? await tavern.getGameCardId({ gameId }) : null
        if (!cardId || typeof tavern.readCardRaw !== 'function' || typeof tavern.updateCardRaw !== 'function') {
          throw new PjError('PJ_STALE', '這局的卡片不在卡庫裡，不能改卡片規則', { stage: 'host:card-write' })
        }
        const raw = await tavern.readCardRaw({ card: cardId })
        const nested = raw && raw.data && typeof raw.data === 'object'
        const card = nested ? raw.data : raw
        const prefix = nested ? '/data' : ''
        const hasExtensions = !!(card && card.extensions && typeof card.extensions === 'object')
        const exists = hasExtensions && Object.prototype.hasOwnProperty.call(card.extensions, DECLARATION_KEY)
        let operations
        if (declaration === null || declaration === undefined) {
          if (!exists) return { revision: Number.isSafeInteger(expectedRevision) ? expectedRevision : null }
          operations = [{ op: 'delete', path: prefix + '/extensions/' + pointerPart(DECLARATION_KEY) }]
        } else if (hasExtensions) {
          operations = [{ op: 'set', path: prefix + '/extensions/' + pointerPart(DECLARATION_KEY), value: declaration }]
        } else {
          // 卡片沒有 extensions：整個建起來
          operations = [{ op: 'set', path: prefix + '/extensions', value: { [DECLARATION_KEY]: declaration } }]
        }
        const result = await tavern.updateCardRaw({ card: cardId, operations, ...(Number.isSafeInteger(expectedRevision) ? { expectedRevision } : {}) })
        return { revision: result && Number.isSafeInteger(result.revision) ? result.revision : null }
      })
    },

    onGameRemoved(handler) {
      if (typeof tavern.onGameRemoved !== 'function') return false
      tavern.onGameRemoved(async event => {
        try { await handler({ gameId: event && event.gameId }) } catch (error) {
          host.log('warn', '刪局後清理出錯：' + (error && error.code ? error.code + ' ' : '') + (error && error.message ? String(error.message).slice(0, 200) : error))
        }
      })
      return true
    },

    // 卡庫裡任何一張卡的工作版改過（工作台、玩家、別的插件）：宿主第 3 版起才有
    onCardChanged(handler) {
      if (typeof tavern.onCardChanged !== 'function') return false
      tavern.onCardChanged(async event => {
        try { await handler({ cardId: (event && event.card) || null, revision: event && Number.isSafeInteger(event.revision) ? event.revision : null }) } catch (error) {
          host.log('warn', '卡片改動通知處理出錯：' + (error && error.message ? String(error.message).slice(0, 200) : error))
        }
      })
      return true
    },

    // 推理強度清單：DSH llm 服務的 resolveModelInfo（宿主「模型設定」的推理強度選單也是用它）；舊版沒有就回 available false（設計 §9.1）
    async modelReasoning({ provider, model }) {
      if (!llm) throw new PjError('PJ_MODEL_NOT_CONFIGURED', 'DSH 的模型服務不可用', { stage: 'model:reasoning' })
      if (typeof llm.resolveModelInfo !== 'function') return { available: false, efforts: [] }
      let info
      try {
        info = await llm.resolveModelInfo(String(provider || ''), String(model || ''))
      } catch (error) {
        throw new PjError('PJ_INTERNAL', '讀取推理強度失敗：' + String((error && error.message) || error).slice(0, 200), { stage: 'model:reasoning' })
      }
      const list = info && info.reasoning && Array.isArray(info.reasoning.efforts) ? info.reasoning.efforts : []
      return { available: true, efforts: list.filter(item => item && typeof item.id === 'string' && item.id).map(item => ({ id: item.id, name: typeof item.name === 'string' && item.name ? item.name : item.id })) }
    },

    async listModels({ gameId }) {
      if (typeof tavern.taskModels !== 'function') return []
      const result = await tavern.taskModels({ gameId }).catch(() => null)
      const catalog = result && Array.isArray(result.catalog) ? result.catalog : []
      return catalog.filter(group => group && typeof group.provider === 'string' && Array.isArray(group.models)).map(group => ({
        provider: group.provider,
        providerName: typeof group.providerName === 'string' ? group.providerName : group.provider,
        models: group.models.filter(model => model && typeof model.id === 'string').map(model => ({ id: model.id, name: typeof model.name === 'string' ? model.name : model.id })),
      }))
    },

    async readUserData() {
      return call('host:user', async () => {
        const data = await tavern.readPluginData()
        return data === undefined ? null : data
      })
    },

    async saveUserData(data) {
      if (jsonBytes(data) > MAX_USER_DATA) throw new PjError('PJ_LIMIT_SIZE', '插件資料超過 256 MB', { stage: 'host:user' })
      return call('host:user', async () => { await tavern.savePluginData({ data }) })
    },

    async readGameData({ gameId }) {
      return call('host:game', async () => {
        const data = await tavern.readGameData({ gameId })
        return data === undefined ? null : data
      })
    },

    async saveGameData({ gameId, data }) {
      // 宿主本身沒有擋 256 KB（plugin-data.js saveGame 用 Infinity），由我們自己守文件寫的上限。
      const bytes = jsonBytes(data)
      if (bytes > STORAGE_LIMITS.gameDataBytes) {
        throw new PjError('PJ_LIMIT_GAME_DATA', '本局資料超過 256 KB', { stage: 'host:game', detail: { bytes } })
      }
      return call('host:game', async () => { await tavern.saveGameData({ gameId, data }) })
    },

    capabilities() {
      const caps = tavern.capabilities || {}
      return {
        bodyGeneration: caps.bodyGeneration === 1 && typeof tavern.bodyGenerator === 'function',
        bodyGenerationDefaults: caps.bodyGenerationDefaults === 1 && typeof tavern.bodyGenerationDefaults === 'function',
        apiVersion: Number.isFinite(tavern.apiVersion) ? tavern.apiVersion : null,
        flags: Object.keys(caps).filter(key => caps[key] === 1).sort(),
      }
    },

    // 敘事阻尼器開關（M9a 提醒用）：只讀 config.enabled，讀不到就當沒有這個接口，不丟錯
    async damperEnabled() {
      const caps = tavern.capabilities || {}
      if (caps.damperSettings !== 1 || typeof tavern.readDamperSettings !== 'function') return { available: false, enabled: false }
      try {
        const read = await tavern.readDamperSettings()
        return { available: true, enabled: !!(read && read.config && read.config.enabled === true) }
      } catch (error) {
        return { available: false, enabled: false }
      }
    },

    // 卡片工作台的工具（M9a）：宿主負責執行和逾時；執行時丟錯照宿主的方式回給模型
    registerTool({ name, description, parameters, execute, modes }) {
      if (typeof tavern.registerTool !== 'function') return false
      try {
        tavern.registerTool({ name, description, parameters, modes, execute: async args => execute(args || {}) })
        return true
      } catch (error) {
        logger.warn('[dsh-tavern-prejudge] 工作台工具 ' + name + ' 註冊失敗：' + (error && error.message))
        return false
      }
    },

    // 插件自帶的 Skill（M9a）：登記 skills 目錄
    skillSource({ dir, role = 'card' }) {
      if (typeof tavern.skillSource !== 'function') return false
      try {
        tavern.skillSource({ dir, role })
        return true
      } catch (error) {
        logger.warn('[dsh-tavern-prejudge] Skill 目錄登記失敗：' + (error && error.message))
        return false
      }
    },

    registerBodyGenerator({ name, title, prepare, generate }) {
      const spec = {
        name, title,
        async generate(args) {
          try {
            return await generate(args)
          } catch (error) {
            throw toHostFailure(error)
          }
        },
      }
      if (typeof prepare === 'function') {
        spec.prepare = async args => {
          try { return await prepare(args) } catch (error) { throw toHostFailure(error) }
        }
      }
      const dispose = tavern.bodyGenerator(spec)
      return typeof dispose === 'function' ? dispose : () => {}
    },

    async getBodyGenerationDefaults({ name }) {
      return call('host:defaults', async () => {
        const value = await tavern.bodyGenerationDefaults({ name })
        return {
          mode: value && typeof value.mode === 'string' ? value.mode : null,
          hostRegex: value && typeof value.hostRegex === 'boolean' ? value.hostRegex : null,
        }
      })
    },

    async setBodyGenerationDefaults({ name, mode, hostRegex }) {
      return call('host:defaults', async () => {
        // 切回宿主時不能帶 hostRegex（設計.md §6.2）
        const args = mode === 'host' || typeof hostRegex !== 'boolean' ? { name, mode } : { name, mode, hostRegex }
        const value = await tavern.bodyGenerationDefaults(args)
        return {
          mode: value && typeof value.mode === 'string' ? value.mode : null,
          hostRegex: value && typeof value.hostRegex === 'boolean' ? value.hostRegex : null,
        }
      })
    },

    handle(name, handler) {
      const dispose = tavern.handle(PLUGIN_ID + '/' + name, async args => {
        try {
          return await handler(args || {})
        } catch (error) {
          const pj = toPjError(error, 'handle:' + name)
          throw Object.assign(new Error(pj.message), { code: pj.code })
        }
      })
      return typeof dispose === 'function' ? dispose : () => {}
    },

    observeTurns(listener) {
      // 比照 STcontext：註冊一段永遠回空字串的 turnSection，只用來得知宿主這一輪的輪號和輸入，不改提示詞
      if (typeof tavern.turnSection !== 'function') return false
      tavern.turnSection({ name: 'turn-observer', text: args => {
        try { listener({ gameId: args && args.gameId, turn: args && args.turn, input: args && args.input }) } catch (error) { logger.warn('[dsh-tavern-prejudge] observeTurns 監聽出錯：' + (error && error.message)) }
        return ''
      } })
      return true
    },

    async getTurnState({ gameId }) {
      return call('host:turn', async () => (typeof tavern.getTurnState === 'function' ? (await tavern.getTurnState({ gameId })) || null : null))
    },

    async getRequestContext({ gameId, turn }) {
      return call('host:context', async () => {
        if (typeof tavern.getRequestContext !== 'function' || !Number.isInteger(turn)) return null
        return (await tavern.getRequestContext({ gameId, turn })) || null
      })
    },

    async readGenerationPreset({ gameId }) {
      const caps = tavern.capabilities || {}
      if (caps.generationPresets !== 1 || typeof tavern.readGenerationPreset !== 'function') return null
      try {
        const preset = await tavern.readGenerationPreset({ gameId })
        return preset && typeof preset.text === 'string' ? { id: preset.id ?? null, name: preset.name ?? '', revision: preset.revision ?? null, text: preset.text } : null
      } catch (error) {
        const message = String(error && error.message || '')
        if (/未绑定|未綁定|not bound|unbound/i.test(message)) return null
        throw new PjError('PJ_MATERIAL_UNAVAILABLE', '讀不到本局的酒館預設：' + message.slice(0, 200), { stage: 'host:preset' })
      }
    },

    async foregroundModel({ gameId }) {
      return call('host:model', async () => (typeof tavern.foregroundModel === 'function' ? (await tavern.foregroundModel({ gameId })) || null : null))
    },

    async readCardProfile({ gameId }) {
      return call('host:card', async () => {
        const pick = card => {
          const data = card && card.data && typeof card.data === 'object' ? card.data : card
          if (!data || typeof data !== 'object') return null
          const text = key => (typeof data[key] === 'string' ? data[key] : '')
          return { description: text('description'), personality: text('personality'), scenario: text('scenario') }
        }
        const cardId = typeof tavern.getGameCardId === 'function' ? await tavern.getGameCardId({ gameId }) : null
        if (cardId && typeof tavern.readCardRaw === 'function') {
          const raw = await tavern.readCardRaw({ card: cardId }).catch(() => null)
          const profile = pick(raw)
          if (profile) return profile
        }
        return pick(await tavern.getCard({ gameId }))
      })
    },

    async backgroundModel({ gameId }) {
      return call('host:model', async () => (typeof tavern.backgroundModel === 'function' ? (await tavern.backgroundModel({ gameId })) || null : null))
    },

    async readPlayMaterial({ gameId }) {
      return call('host:material', async () => {
        if (typeof tavern.getPlayMaterial !== 'function') return null
        const material = await tavern.getPlayMaterial({ gameId })
        if (!material || !Array.isArray(material.worldbookEntries)) return material ? { worldbookEntries: [] } : null
        return {
          worldbookEntries: material.worldbookEntries.filter(entry => entry && typeof entry.title === 'string').map(entry => ({
            title: entry.title,
            keys: Array.isArray(entry.keys) ? entry.keys.filter(key => typeof key === 'string') : [],
            enabled: entry.enabled !== false,
            constant: entry.constant === true,
            content: typeof entry.content === 'string' ? entry.content : '',
          })),
        }
      })
    },

    streamModel({ gameId, model, system, messages, maxTokens, temperature, tools, purpose, signal }) {
      const stage = 'model:' + (purpose || 'call')
      return (async function* stream() {
        if (!llm || typeof llm.stream !== 'function') throw new PjError('PJ_MODEL_NOT_CONFIGURED', 'DSH 的模型服務不可用', { stage })
        if (!model || !model.provider || !model.model) throw new PjError('PJ_MODEL_NOT_CONFIGURED', '這一局沒有可用的模型', { stage })
        let chunks
        try {
          chunks = await llm.stream({
            // sessionId 一律加插件前綴，否則宿主會當成前台劇情請求（設計.md §4.1）
            sessionId: PLUGIN_ID + ':' + gameId,
            purpose: PLUGIN_ID + ':' + (purpose || 'call'),
            provider: model.provider,
            model: model.model,
            ...(model.reasoningEffort ? { reasoningEffort: model.reasoningEffort } : {}),
            system: system || '',
            messages: toLlmMessages(messages),
            ...(Number.isInteger(maxTokens) && maxTokens > 0 ? { maxTokens } : {}),
            ...(typeof temperature === 'number' ? { temperature } : {}),
            // DSH 的 llm 沒有 toolChoice，不能強制模型呼叫工具（設計.md §4.1）
            ...(Array.isArray(tools) && tools.length ? { tools } : {}),
            ...(signal ? { signal } : {}),
          })
        } catch (error) {
          throw mapModelError(error, { stage, signal })
        }
        let finished = false
        // 工具呼叫：參數可能分段送（tool-call-delta），也可能在 block-end 一次給齊；同一個 index 以 block-end 為準
        const toolDeltas = new Map()
        const toolDone = new Set()
        try {
          for await (const chunk of chunks) {
            if (signal && signal.aborted) throw new PjError('PJ_ABORTED', '已取消', { stage })
            if (!chunk || typeof chunk !== 'object') continue
            const index = chunk.index ?? 0
            if (chunk.type === 'tool-call-delta' && typeof chunk.argumentsDelta === 'string') {
              const current = toolDeltas.get(index) || { name: chunk.name || null, text: '' }
              current.text += chunk.argumentsDelta
              if (!current.name && chunk.name) current.name = chunk.name
              toolDeltas.set(index, current)
              continue
            }
            if (chunk.type === 'block-end' && chunk.block && chunk.block.type === 'tool-call') {
              const args = chunk.block.arguments
              const text = typeof args === 'string' ? args : args && typeof args === 'object' ? JSON.stringify(args) : (toolDeltas.get(index) || {}).text || ''
              toolDone.add(index)
              yield { type: 'tool-call', name: chunk.block.name || (toolDeltas.get(index) || {}).name || null, arguments: text }
              continue
            }
            if (chunk.type === 'finish') {
              for (const [at, item] of toolDeltas) if (!toolDone.has(at) && item.text) { toolDone.add(at); yield { type: 'tool-call', name: item.name, arguments: item.text } }
            }
            if (chunk.type === 'text-delta' && typeof chunk.text === 'string') yield { type: 'text', text: chunk.text }
            else if (chunk.type === 'reasoning-delta') yield { type: 'reasoning', text: String(chunk.text || chunk.reasoning || '') }
            else if (chunk.type === 'usage') yield { type: 'usage', usage: chunk.usage ?? null }
            else if (chunk.type === 'finish') {
              const kind = chunk.reason && chunk.reason.kind
              // 輸出到上限：宿主寫 max-tokens（有些供應商是 length），一律當截斷、保留已寫出的字（設計 §6.3）
              if (kind && !['stop', 'tool-calls', 'length', 'max-tokens'].includes(kind)) {
                const failure = chunk.reason.failure || {}
                if (SAFETY_FINISH.test(kind)) throw new PjError('PJ_MODEL_SAFETY', '模型供應商擋下了這次回覆', { stage, detail: { finishReason: kind, blockReason: typeof failure.code === 'string' ? failure.code : null } })
                throw new PjError('PJ_MODEL_NETWORK', '模型回覆異常：' + kind + (failure.message ? '，' + String(failure.message).slice(0, 200) : ''), { stage, detail: { finishReason: kind } })
              }
              finished = true
              yield { type: 'finish', finishReason: kind === 'max-tokens' ? 'length' : kind || 'stop' }
            }
          }
        } catch (error) {
          throw mapModelError(error, { stage, signal })
        }
        if (!finished) {
          if (signal && signal.aborted) throw new PjError('PJ_ABORTED', '已取消', { stage })
          throw new PjError('PJ_MODEL_NETWORK', '模型回覆沒有正常結束', { stage, detail: { finishReason: 'interrupted' } })
        }
      })()
    },

    async publishState({ gameId, name, data }) {
      try {
        if (typeof tavern.publishState === 'function') await tavern.publishState({ gameId, name, data })
      } catch (error) {
        // 玩家在某一局關掉本插件後，每次推送都會失敗：同一局同一個錯誤只記一次
        const message = error && error.message ? String(error.message).slice(0, 200) : String(error)
        if (publishFailures.get(gameId) === message) return
        publishFailures.set(gameId, message)
        host.log('warn', 'publishState 失敗：' + message)
      }
    },

    settlementSection({ name, text }) {
      if (typeof tavern.settlementSection !== 'function') return false
      tavern.settlementSection({ name, text: async args => {
        try {
          const value = await text(args || {})
          return typeof value === 'string' ? value : ''
        } catch (error) {
          host.log('warn', '結算說明段落 ' + name + ' 出錯：' + (error && error.code ? error.code + ' ' : '') + (error && error.message ? String(error.message).slice(0, 200) : error))
          return ''
        }
      } })
      return true
    },

    settlementTask({ name, title, phase = 'after', run }) {
      if (typeof tavern.settlementTask !== 'function') return false
      tavern.settlementTask({ name, title, phase, async run(args) {
        try {
          await run(args || {})
        } catch (error) {
          const pj = toPjError(error, 'settle:' + name)
          if (pj.code === 'PJ_ABORTED' || (args && args.signal && args.signal.aborted)) return
          host.log('warn', '結算任務 ' + name + ' 失敗：' + pj.code + ' ' + pj.message)
        }
      } })
      return true
    },

    onTimelineChanged(handler) {
      if (typeof tavern.onTimelineChanged !== 'function') return false
      tavern.onTimelineChanged(async event => {
        try { await handler(event || {}) } catch (error) { host.log('warn', '時間線事件處理出錯：' + (error && error.message ? String(error.message).slice(0, 200) : error)) }
      })
      return true
    },

    async setVariables({ gameId, turn, textVersion, variables }) {
      try {
        return await tavern.setVariables({ gameId, turn, textVersion, variables })
      } catch (error) {
        if (error && error.code === 'DSH_MVU_WRITE_REJECTED') {
          const failures = Array.isArray(error.failures) ? error.failures.slice(0, 50).map(item => ({ path: item.path, rule: item.rule ?? null, message: item.message ? String(item.message).slice(0, 200) : null })) : []
          throw new PjError('PJ_RULE_CHANGE_INVALID', '宿主拒絕寫入變量：' + String(error.message || '').slice(0, 300), { stage: 'host:variables', detail: { hostCode: error.code, failures } })
        }
        if (error && error.code === 'TAVERN_PLUGIN_BUSY') throw new PjError('PJ_STALE', String(error.message || '').slice(0, 300), { stage: 'host:variables', detail: { hostCode: error.code } })
        throw mapHostError(error, 'host:variables')
      }
    },

    async saveTurnData({ gameId, turn, textVersion, data }) {
      if (jsonBytes(data) > 64 * 1024) throw new PjError('PJ_LIMIT_SIZE', '裁定紀錄超過 64 KB', { stage: 'host:turn-data' })
      return call('host:turn-data', async () => tavern.saveTurnData(textVersion === undefined ? { gameId, turn, data } : { gameId, turn, textVersion, data }))
    },

    async readHistory({ gameId, from, to }) {
      return call('host:history', async () => {
        if (typeof tavern.getHistory !== 'function') return []
        const list = await tavern.getHistory({ gameId, from, to })
        return (Array.isArray(list) ? list : []).filter(item => item && Number.isInteger(item.turn)).map(item => ({ turn: item.turn, input: typeof item.input === 'string' ? item.input : '', text: typeof item.text === 'string' ? item.text : '' }))
      })
    },

    onTurnSettled(handler) {
      if (typeof tavern.onTurnSettled !== 'function') return false
      tavern.onTurnSettled(async event => {
        const args = event || {}
        try { await handler({ gameId: args.gameId, turn: args.turn, textVersion: args.textVersion, text: typeof args.text === 'string' ? args.text : '', rawText: typeof args.rawText === 'string' ? args.rawText : '' }) } catch (error) {
          host.log('warn', '結算後處理出錯：' + (error && error.code ? error.code + ' ' : '') + (error && error.message ? String(error.message).slice(0, 200) : error))
        }
      })
      return true
    },

    async versionSignal({ gameId, turn, textVersion }) {
      if (typeof tavern.versionSignal !== 'function') return new AbortController().signal
      return call('host:version-signal', async () => tavern.versionSignal({ gameId, turn, textVersion }))
    },

    async publishOutput({ gameId, turn, name, value }) {
      if (typeof tavern.publishOutput !== 'function') throw new PjError('PJ_INTERNAL', '這版 DSH Tavern 沒有 publishOutput', { stage: 'host:output' })
      if (jsonBytes(value) > 64 * 1024) throw new PjError('PJ_LIMIT_SIZE', '產出超過 64 KB', { stage: 'host:output' })
      return call('host:output', async () => tavern.publishOutput({ gameId, turn, name, value }))
    },

    async readOutput({ gameId, turn, name }) {
      if (typeof tavern.readOutput !== 'function') return null
      return call('host:output', async () => {
        const read = await tavern.readOutput({ gameId, turn, plugin: PLUGIN_ID, name })
        return read ? { turn: read.turn, textVersion: read.textVersion, value: read.value } : null
      })
    },
    async readTurn({ gameId, turn }) {
      return call('host:turn', async () => {
        if (typeof tavern.getTurn !== 'function') return null
        const read = await tavern.getTurn({ gameId, turn })
        if (!read || !Number.isInteger(read.turn)) return null
        return { turn: read.turn, textVersion: typeof read.textVersion === 'string' ? read.textVersion : null, variables: read.variables && typeof read.variables === 'object' ? read.variables : null }
      })
    },

    async readTurnData({ gameId, turn }) {
      return call('host:turn-data', async () => (typeof tavern.readTurnData === 'function' ? (await tavern.readTurnData({ gameId, turn })) || null : null))
    },

    async regenerateTurn({ gameId, turn, textVersion, guidance }) {
      const caps = tavern.capabilities || {}
      if (caps.regenerateTurn !== 1 || typeof tavern.regenerateTurn !== 'function') throw new PjError('PJ_INTERNAL', '這版 DSH Tavern 沒有 regenerateTurn', { stage: 'host:regenerate' })
      return call('host:regenerate', async () => tavern.regenerateTurn(guidance ? { gameId, turn, textVersion, guidance } : { gameId, turn, textVersion }))
    },

    log(level, message, detail) {
      try {
        const write = level === 'error' ? logger.error : level === 'warn' ? logger.warn : logger.info
        if (detail === undefined) write.call(logger, LOG_PREFIX, message)
        else write.call(logger, LOG_PREFIX, message, detail)
      } catch (ignored) {}
    },
  }
  return host
}
