// 流程協調層：只用傳進來的 host，不 import lib/host（架構.md §7.2 第 4 條）。
// M9a：正文生成器＋結算＋分卷＋「重新裁定並重生成」＋畫面的查詢與推送＋設定＋規則區與規則編輯器＋試跑與模板預覽＋阻尼器提醒、診斷資訊、外部插件兩區與指引、卡片工作台。

import { mergeSettings } from '../core/settings.js'
import { upgrade } from '../core/versions.js'
import { toPjError, PjError } from '../core/errors.js'
import { bumpRejudge, withForce } from '../core/record.js'
import { createPassthroughWriter, GENERATOR_NAME } from './passthrough.js'
import { createGameStore } from './game-store.js'
import { createSettler, SECTION_NAME, TASK_NAME, TASK_TITLE } from './settle.js'
import { createLive } from './live.js'
import { createQueries } from './queries.js'
import { createFloors } from './floors.js'
import { createVolumes } from './volumes.js'
import { createRules } from './rules.js'
import { createConfig } from './config.js'
import { createEditor } from './editor.js'
import { createTryrun } from './tryrun.js'
import { stamp } from '../core/versions.js'
import { createDiag, withDiag } from './diag.js'
import { CHECK_TOOL_NAME, CHECK_TEXT_MAX, checkDeclarationText, describeCheck } from '../core/check-declaration.js'

export const APP_VERSION = '1.5.1'
export const GENERATOR_TITLE = '正文前裁定'

export function createApp(rawHost, options = {}) {
  // 診斷資訊（M9a）：每次呼叫模型、每輪的開始、階段、結束、錯誤代碼都記進每局 200 筆的環
  const diag = createDiag({ now: options.now })
  const host = withDiag(rawHost, diag)
  let userSettings = null
  const store = createGameStore(host)
  const live = createLive(host, { diag })
  const floors = createFloors(host)
  const settler = createSettler(host, store, live, {
    isDefault: async () => (host.capabilities().bodyGenerationDefaults ? (await host.getBodyGenerationDefaults({ name: GENERATOR_NAME })).mode !== 'host' : null),
  })
  const rules = createRules(host, store, { userSettings: () => userSettings })
  let writer = null
  const volumes = createVolumes(host, { live, settler, floors, settingsOf: gameId => (writer ? writer.settingsOf(gameId) : null), userSettings: () => userSettings })
  writer = createPassthroughWriter(host, { userSettings: () => userSettings, now: options.now, store, settler, live, volumes, rules })
  let userData = null
  let generatorRegistered = false

  async function defaultsStatus() {
    const caps = host.capabilities()
    if (!caps.bodyGeneration) return { available: false, reason: '這版 DSH Tavern 沒有正文生成器接口' }
    if (!caps.bodyGenerationDefaults) return { available: false, reason: '這版 DSH Tavern 不能由插件設定預設正文生成器' }
    if (!generatorRegistered) return { available: false, reason: '正文生成器沒有註冊成功，請看 Tavern 日誌' }
    const value = await host.getBodyGenerationDefaults({ name: GENERATOR_NAME })
    return { available: true, active: value.mode === 'plugin-direct', mode: value.mode, hostRegex: value.hostRegex }
  }

  /**
   * 「複製診斷資訊」（M9a，設計 §11.5）：插件版本、宿主接口版本和能力標記、是不是預設正文生成器、這局的規則狀態和最近事件。
   * 不放正文、提示詞、玩家輸入、模型回覆、錯誤訊息原文；回傳 { text }（JSON 文字，畫面直接複製）。
   */
  async function diagnostics({ gameId }) {
    const caps = host.capabilities()
    const defaults = await defaultsStatus().catch(() => null)
    const out = {
      plugin: { id: 'dsh-tavern-prejudge', version: APP_VERSION },
      host: { apiVersion: caps.apiVersion ?? null, flags: caps.flags || [] },
      defaultGenerator: defaults ? (defaults.available ? (defaults.active ? 'plugin' : 'native') : 'unavailable') : 'unknown',
      at: (options.now ? options.now() : new Date()).toISOString(),
    }
    if (typeof gameId === 'string' && gameId) {
      const state = await queries.status({ gameId }).catch(() => null)
      out.game = {
        mode: state ? state.mode : null,
        source: state ? state.source || null : null,
        errors: state && Array.isArray(state.errors) ? state.errors.length : null,
        latestTurn: state ? state.latestTurn : null,
        missed: state ? !!state.missed : null,
        damper: state ? !!state.damper : null,
        events: diag.eventsOf(gameId),
      }
    }
    return { text: JSON.stringify(out, null, 2) }
  }

  /** 「檢查聲明」工具：只收一個 text；太長、不是字串都回說明文字，不丟錯。 */
  function checkTool(args) {
    const text = args && typeof args.text === 'string' ? args.text : null
    if (text === null) return '請把整份聲明的 JSON 文字放在 text 參數裡。'
    if (text.length > CHECK_TEXT_MAX) return '聲明太長（' + text.length + ' 字，上限 ' + CHECK_TEXT_MAX + ' 字），請只放 data.extensions["dsh.prejudge"] 的內容。'
    // 工作台拿不到卡片的 <initvar>，路徑試算留給遊戲中的規則編輯器
    return describeCheck(checkDeclarationText(text)) + '\n\n（這個工具沒有拿卡片的 <initvar> 試算 MVU 路徑；存進卡片後，在遊戲中打開規則編輯器會再檢查一次，也可以在那裡試跑。）'
  }

  /** 查詢都要 gameId（架構 §5.3）。 */
  function gameArgs(args) {
    if (!args || typeof args.gameId !== 'string' || !args.gameId) throw new PjError('PJ_INTERNAL', '缺少 gameId', { stage: 'handle:query' })
    return args
  }

  /** 「重新裁定並重生成」（設計 §3.3）：重算序號加一、清掉本輪的裁定快取、寫一次性 forceRejudge 標記，再請宿主重生成最新一輪。 */
  async function rejudge({ gameId, turn, textVersion, guidance }) {
    if (typeof gameId !== 'string' || !gameId) throw new PjError('PJ_INTERNAL', '缺少 gameId', { stage: 'handle:rejudge' })
    const state = await host.getTurnState({ gameId })
    if (!state || !Number.isInteger(state.turn) || state.greeting) throw new PjError('PJ_STALE', '目前沒有可以重新裁定的正文', { stage: 'handle:rejudge' })
    if (state.busy) throw new PjError('PJ_STALE', '這一局正在生成或結算，請稍後再試', { stage: 'handle:rejudge' })
    // 畫面帶來讀到時的輪次和正文版本（架構 §5.4）：和現在不同就不做
    if ((Number.isInteger(turn) && turn !== state.turn) || (typeof textVersion === 'string' && textVersion !== state.textVersion)) {
      throw new PjError('PJ_STALE', '正文已經變了，請重新讀取', { stage: 'handle:rejudge' })
    }
    const saved = await store.update(gameId, data => withForce(bumpRejudge(data, state.turn), state.turn))
    if (saved === null) throw new PjError('PJ_STALE', '本局資料來自較新版插件，不能重新裁定', { stage: 'handle:rejudge' })
    writer.forget(gameId)
    host.log('info', '宿主第 ' + state.turn + ' 輪重新裁定並重生成（gameId ' + gameId + '，重算序號 ' + saved.rejudge[String(state.turn)] + '）')
    return host.regenerateTurn({ gameId, turn: state.turn, textVersion: state.textVersion, guidance })
  }

  /**
   * 插件資料（用戶層設定 settings、規則草稿 drafts）：讀、改、存一次一個，設定和草稿不會互相覆蓋。
   * mutate(data) 回傳新的資料；回傳 undefined 表示不存。
   */
  let pluginQueue = Promise.resolve()
  const pluginData = {
    get: () => (userData && userData.data) || null,
    readOnly: () => !!(userData && userData.readOnly),
    update(mutate) {
      const work = pluginQueue.catch(() => {}).then(async () => {
        if (userData && userData.readOnly) throw new PjError('PJ_STALE', '插件資料來自較新版的本插件，不能改', { stage: 'host:user' })
        const next = await mutate({ ...((userData && userData.data) || {}) })
        if (next === undefined) return null
        const data = stamp('userSettings', next)
        await host.saveUserData(data)
        userData = { data, readOnly: false }
        userSettings = data.settings || null
        return data
      })
      pluginQueue = work
      return work
    },
  }

  /** 用戶層設定（插件資料的 settings）。 */
  const user = {
    get: () => userSettings,
    readOnly: () => pluginData.readOnly(),
    async save(settings) {
      const clean = settings && Object.keys(settings).length ? settings : null
      await pluginData.update(base => {
        if (clean) base.settings = clean
        else delete base.settings
        return base
      })
    },
  }

  // 卡片改動通知合併的時間（毫秒）
  const cardDelay = options.cardDelayMs ?? 250
  let cardTimer = null
  function cardChanged() {
    if (cardTimer) return
    cardTimer = setTimeout(() => { cardTimer = null; live.bumpAll('card', 'status') }, cardDelay)
    if (typeof cardTimer.unref === 'function') cardTimer.unref()
  }

  const queries = createQueries({ host, live, settler, store, defaultsStatus, userSettings: () => userSettings, rules, floors })
  const config = createConfig({ host, store, rules, live, user, defaultsStatus, volumesOf: gameId => volumes.query({ gameId }), now: options.nowMs })
  const editor = createEditor({ host, store, rules, live, pluginData, floors, now: options.nowMs })
  const tryrun = createTryrun({ host, rules, floors, ...(options.nowMs ? { now: options.nowMs } : {}) })

  return {
    async start() {
      try {
        const raw = await host.readUserData()
        const { data, readOnly } = upgrade('userSettings', raw)
        if (readOnly) host.log('warn', '插件資料來自較新版的本插件，這一版只讀不寫，請更新插件')
        userData = { data: data || null, readOnly }
        userSettings = data && data.settings ? data.settings : null
        const { warnings } = mergeSettings({ user: userSettings })
        for (const warning of warnings) host.log('warn', '插件設定：' + warning.path + ' ' + warning.message)

        const caps = host.capabilities()
        if (caps.bodyGeneration) {
          host.registerBodyGenerator({ name: GENERATOR_NAME, title: GENERATOR_TITLE, generate: args => writer.generate(args) })
          if (!host.observeTurns(args => writer.observeTurn(args))) host.log('warn', '這版 DSH Tavern 沒有 turnSection，讀不到本輪的外部段落')
          generatorRegistered = true
        } else {
          host.log('warn', '這版 DSH Tavern 沒有正文生成器接口（capabilities.bodyGeneration），本插件不會接管正文')
        }

        // 結算（設計 §7）：三者都只處理本插件寫的輪，別的局直接返回
        const settle = [
          host.settlementSection({ name: SECTION_NAME, text: args => settler.section(args) }),
          host.settlementTask({ name: TASK_NAME, title: TASK_TITLE, phase: 'after', run: args => settler.after(args) }),
          // 樓層索引先丟掉：settler.timeline 一開始就會請畫面重查
          host.onTimelineChanged(async event => { floors.forget(event.gameId); try { await settler.timeline(event) } finally { await volumes.timeline(event) } }),
        ]
        if (settle.includes(false)) host.log('warn', '這版 DSH Tavern 缺少結算接口（settlementSection／settlementTask／onTimelineChanged），變量不會寫回')
        floors.setCaching(settle[2] !== false)
        // 分卷（設計 §8.3）：結算完才讀得到這一輪的原文，所以等 onTurnSettled
        if (!host.onTurnSettled(async event => {
          // 編輯正文後宿主會再發一次：先補存紀錄和卷，再看要不要切卷
          try { await settler.carry(event.gameId); await volumes.restore(event.gameId) } finally { await volumes.settled(event) }
        })) host.log('warn', '這版 DSH Tavern 沒有 onTurnSettled，不會自動切卷')

        // 最小啟用入口（C1 的暫時畫面）用的兩個處理函式
        host.handle('defaults/get', async () => defaultsStatus())
        host.handle('defaults/set', async ({ active }) => {
          const status = await defaultsStatus()
          if (!status.available) return status
          // 設為預設時一律開宿主正則，保留輸出正則、對白氣泡與 HTML 面板（設計.md §6.2）
          await host.setBodyGenerationDefaults(active
            ? { name: GENERATOR_NAME, mode: 'plugin-direct', hostRegex: true }
            : { name: GENERATOR_NAME, mode: 'host' })
          host.log('info', active ? '已設為預設正文生成器（宿主正則開啟）' : '已切回酒館原生正文生成')
          return defaultsStatus()
        })
        // 「重新裁定並重生成」：按鈕在 M5，宿主端先備好
        host.handle('rejudge', async args => rejudge(args))
        host.handle('diagnostics', async args => diagnostics(args || {}))
        // 畫面的查詢（架構 §5.3）
        host.handle('status', async args => queries.status(gameArgs(args)))
        host.handle('turns', async args => queries.turns(gameArgs(args)))
        host.handle('record', async args => queries.record(gameArgs(args)))
        host.handle('last-request', async args => queries.lastRequest(gameArgs(args)))
        // 前情頁（介面 §8.1.2）
        host.handle('volumes', async args => volumes.query(gameArgs(args)))
        host.handle('volumes/edit', async args => volumes.edit(gameArgs(args)))
        host.handle('volumes/regenerate', async args => volumes.regenerate(gameArgs(args)))
        host.handle('volumes/retry', async args => volumes.retry(gameArgs(args)))
        // 設定（介面 §8.2、§8.3.3）：settings 不帶 gameId 時只有用戶層
        host.handle('settings', async args => config.query(args || {}))
        host.handle('template', async args => config.template(gameArgs(args)))
        host.handle('settings/set', async args => config.set(args || {}))
        // 推理強度清單（設定列的推理強度選單）：只看模型，不看局
        host.handle('model/reasoning', async args => host.modelReasoning({ provider: args && args.provider, model: args && args.model }))
        host.handle('rules/copy', async args => config.copyRules(gameArgs(args)))
        host.handle('rules/restore', async args => config.restoreRules(gameArgs(args)))
        host.handle('rules/json', async args => config.rulesJson(gameArgs(args)))
        host.handle('passthrough/set', async args => config.setPassthrough(gameArgs(args)))
        // 規則區與規則編輯器（介面 §8.3、§8.4）
        host.handle('rule', async args => editor.rule(gameArgs(args)))
        host.handle('draft', async args => editor.draft(gameArgs(args)))
        host.handle('editor-context', async args => editor.context(gameArgs(args)))
        host.handle('rule/save-draft', async args => editor.saveDraft(gameArgs(args)))
        host.handle('rule/discard-draft', async args => editor.discardDraft(gameArgs(args)))
        host.handle('rule/apply', async args => editor.apply(gameArgs(args)))
        host.handle('rule/delete-card', async args => editor.deleteCard(gameArgs(args)))
        // 試跑與模板預覽（介面 §8.4.2、§8.4.3，架構 §5.5）：tryrun、tryrun/preview 是查詢，其他是動作
        host.handle('tryrun', async args => tryrun.state(gameArgs(args)))
        host.handle('tryrun/preview', async args => tryrun.preview(gameArgs(args)))
        host.handle('tryrun/context', async args => tryrun.info(gameArgs(args)))
        host.handle('tryrun/start', async args => tryrun.start(gameArgs(args)))
        host.handle('tryrun/answer', async args => tryrun.answer(gameArgs(args)))
        host.handle('tryrun/stop', async args => tryrun.stop(gameArgs(args)))
        // 卡片在別處改過（工作台、玩家、別的插件）：看過的每一局都重查。後端每次都重讀卡片，這裡只是讓畫面更新；短時間內連續改很多次時合併成一次推送
        if (!host.onCardChanged(cardChanged)) host.log('warn', '這版 DSH Tavern 沒有 onCardChanged，卡片在別處改過時，要重新打開面板才看得到')
        if (!host.onGameRemoved(event => { diag.forget(event && event.gameId); floors.forget(event && event.gameId); live.forget(event && event.gameId); return editor.gameRemoved(event) })) host.log('warn', '這版 DSH Tavern 沒有 onGameRemoved，刪局時不會自動清掉本局規則的草稿')

        // 卡片工作台（M9a，設計 §10.3）：Skill（教 AI 寫聲明）和「檢查聲明」工具；宿主沒有這些接口時只記日誌
        const toolOk = host.registerTool({
          name: CHECK_TOOL_NAME,
          description: '檢查一份「正文前裁定」卡片聲明（人物卡 data.extensions["dsh.prejudge"] 的 JSON）。回傳和遊戲中規則編輯器相同的錯誤與提醒；有錯誤的聲明載入時整張卡會改走直通。',
          parameters: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string', description: '整份聲明的 JSON 文字' } } },
          modes: ['card'],
          execute: args => checkTool(args),
        })
        // skillDir 由入口 index.mjs 給；沒給（測試）就不登記也不提醒
        const skillOk = options.skillDir ? host.skillSource({ dir: options.skillDir, role: 'card' }) : true
        const missing = [skillOk ? null : 'Skill', toolOk ? null : '「檢查聲明」工具'].filter(Boolean)
        if (missing.length) host.log('warn', '卡片工作台的' + missing.join('和') + '沒有登記成功（這版 DSH Tavern 可能沒有這些接口）')

        host.log('info', '已載入 v' + APP_VERSION + (generatorRegistered ? '' : '（正文生成器未註冊）'))
        return { ok: true }
      } catch (error) {
        const pj = toPjError(error, 'app:start')
        host.log('error', '載入失敗：' + pj.code + ' ' + pj.message, pj.detail || undefined)
        return { ok: false, error: pj }
      }
    },
    writer,
    settler,
    store,
    live,
    queries,
    volumes,
    config,
    rules,
    editor,
    tryrun,
  }
}
