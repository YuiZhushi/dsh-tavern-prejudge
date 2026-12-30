// host 層對上提供的接口，只定義在這裡（架構.md §7.2 第 1 條）。
// 真的（lib/host/index.js）和假的（test/fakes/host.js）都照它實作；對齊測試比對三者的方法清單。
// 新增方法：先加在這裡，真假兩邊都得補，否則測試失敗。

export const HOST_CONTRACT = {
  readCardDeclaration: {
    params: '{ gameId }',
    returns: '{ cardId: string|null, declaration: object|null, mvuVisibility: object|null, card: object|null, source: "library"|"snapshot", revision: number|null }；這局綁的卡片、它的 dsh.prejudge、隱藏屬性規則、卡片本身（載入檢查讀 initvar、世界書用）。聲明優先讀卡庫最新版（readCardRaw，設計 §9.1），讀不到才退回本局的卡片快照；revision 是卡庫版本（寫回時帶）',
    errors: ['PJ_STALE'],
  },
  updateCardDeclaration: {
    params: '{ gameId, set?: { 鍵: 值 }, remove?: [鍵], expectedRevision }；改卡庫裡這張卡 dsh.prejudge 的最上層鍵（整個鍵換掉）',
    returns: '{ revision: number|null }',
    errors: ['PJ_STALE（卡片剛被改過、這張卡沒有聲明或不在卡庫）', 'PJ_INTERNAL'],
  },
  writeCardDeclaration: {
    params: '{ gameId, declaration, expectedRevision }；把卡庫裡這張卡的 dsh.prejudge 整份換成 declaration（null 時刪掉）；規則編輯器的套用、建立、刪除卡片規則用',
    returns: '{ revision: number|null }',
    errors: ['PJ_STALE（卡片剛被改過：detail.hostCode 是 TAVERN_PLUGIN_REVISION_CONFLICT；這局的卡片不在卡庫）', 'PJ_INTERNAL'],
  },
  onGameRemoved: {
    params: '(handler)；handler({ gameId })；一局被刪掉時（清本局草稿用）；handler 丟的錯由 host 記日誌',
    returns: 'boolean；宿主沒有 onGameRemoved 時 false',
    errors: [],
  },
  onCardChanged: {
    params: '(handler)；handler({ cardId, revision })；卡庫裡任何一張卡的工作版改過時；handler 丟的錯由 host 記日誌',
    returns: 'boolean；宿主沒有 onCardChanged 時 false',
    errors: [],
  },
  listModels: {
    params: '{ gameId }',
    returns: '[{ provider, providerName, models: [{ id, name }] }]；宿主的模型目錄（taskModels），一定要在某一局裡；沒有接口時回 []',
    errors: [],
  },
  modelReasoning: {
    params: '{ provider, model }',
    returns: '{ available: boolean, efforts: [{ id, name }] }；這個模型能選的推理強度（DSH llm 服務的 resolveModelInfo，宿主的模型設定也用它；沒有這個方法時 available 是 false）',
    errors: ['PJ_MODEL_NOT_CONFIGURED（模型服務不可用）', 'PJ_INTERNAL（讀取失敗）'],
  },
  capabilities: {
    params: '()',
    returns: '{ bodyGeneration: boolean, bodyGenerationDefaults: boolean, apiVersion: number|null, flags: string[] }；宿主有沒有正文生成器、預設生成器設定的接口；apiVersion、flags（值是 1 的能力標記名稱，排序過）給診斷資訊用',
    errors: [],
  },
  damperEnabled: {
    params: '()',
    returns: '{ available: boolean, enabled: boolean }；宿主的敘事阻尼器有沒有開（readDamperSettings 的 config.enabled；capabilities.damperSettings 不是 1 或讀不到時 available 是 false）。只讀開關，不碰密鑰和其他設定',
    errors: [],
  },
  registerTool: {
    params: '{ name, description, parameters, execute, modes }；execute(args) 回傳字串。工具只給卡片工作台用（modes: [\'card\']）',
    returns: 'boolean；宿主沒有 registerTool 或註冊失敗時是 false（只記日誌）',
    errors: [],
  },
  skillSource: {
    params: '{ dir, role }；dir 是插件資料夾裡 skills 目錄的絕對路徑，role 預設 card（卡片工作台）',
    returns: 'boolean；宿主沒有 skillSource 或登記失敗時是 false（只記日誌）',
    errors: [],
  },
  registerBodyGenerator: {
    params: '{ name, title, prepare?, generate }；generate({ materials, config, signal }) 回傳 { text }，丟 PjError 時由 host 轉成宿主的失敗格式',
    returns: 'function；撤銷註冊',
    errors: [],
  },
  getBodyGenerationDefaults: {
    params: '{ name }',
    returns: '{ mode: string|null, hostRegex: boolean|null }；本生成器是不是預設、宿主正則開關',
    errors: [],
  },
  setBodyGenerationDefaults: {
    params: '{ name, mode, hostRegex? }；mode 是 plugin-direct 或 host（host 時不能帶 hostRegex）',
    returns: '{ mode, hostRegex }',
    errors: [],
  },
  handle: {
    params: '(name, handler)；name 不含插件前綴，host 自動加上 dsh-tavern-prejudge/；加上前綴後只能用小寫字母、數字和 . _ : / -，最多 96 字（宿主規則，不合就丟錯、整個插件載入失敗）',
    returns: 'function；撤銷註冊',
    errors: [],
  },
  observeTurns: {
    params: '(listener)；listener({ gameId, turn, input })：宿主每次準備正文請求時呼叫一次，turn 是宿主輪號（getRequestContext 用的那個）',
    returns: 'boolean；宿主沒有 turnSection 時 false',
    errors: [],
  },
  getTurnState: {
    params: '{ gameId }',
    returns: '{ turn, textVersion, generating, … }|null',
    errors: [],
  },
  getRequestContext: {
    params: '{ gameId, turn }',
    returns: '{ turn, input, sections: [{ slot, origin, plugin?, name?, text }] }|null',
    errors: [],
  },
  readGenerationPreset: {
    params: '{ gameId }',
    returns: '{ id, name, revision, text }|null；本局沒綁預設時是 null',
    errors: ['PJ_MATERIAL_UNAVAILABLE'],
  },
  foregroundModel: {
    params: '{ gameId }',
    returns: '{ provider, model, reasoningEffort? }|null；本局前台模型',
    errors: [],
  },
  readCardProfile: {
    params: '{ gameId }',
    returns: '{ description, personality, scenario }|null；card 材料用：卡庫最新版（readCardRaw），讀不到才退回本局快照（getCard）（規格 §2.2）',
    errors: [],
  },
  backgroundModel: {
    params: '{ gameId }',
    returns: '{ provider, model, reasoningEffort? }|null；本局後台模型（判定、潤飾、摘要沒設時用它，設計.md §9.4）',
    errors: [],
  },
  readPlayMaterial: {
    params: '{ gameId }',
    returns: '{ worldbookEntries: [{ title, keys, enabled, constant, content }] }|null；getPlayMaterial 的世界書條目（含停用的，[裁定] 材料用）',
    errors: [],
  },
  streamModel: {
    params: '{ gameId, model, system, messages: [{ role, text }], maxTokens?, temperature?, tools?: [{ name, description, parameters }], purpose, signal }',
    returns: 'AsyncIterable<{ type: text|reasoning|tool-call|usage|finish, text?, name?, arguments?, usage?, finishReason? }>；tool-call 的 arguments 是 JSON 文字；finish 只在正常結束時出現',
    errors: ['PJ_MODEL_NOT_CONFIGURED', 'PJ_MODEL_NETWORK', 'PJ_MODEL_RATE_LIMIT', 'PJ_MODEL_AUTH', 'PJ_MODEL_SAFETY', 'PJ_MODEL_EMPTY', 'PJ_ABORTED'],
  },
  publishState: {
    params: '{ gameId, name, data }',
    returns: 'undefined；失敗只記日誌不丟錯（推送預覽不能讓寫作中斷）',
    errors: [],
  },
  readUserData: {
    params: '()',
    returns: 'object|null；插件資料（用戶層設定、草稿）',
    errors: [],
  },
  saveUserData: {
    params: '(data)',
    returns: 'undefined',
    errors: ['PJ_LIMIT_SIZE'],
  },
  readGameData: {
    params: '{ gameId }',
    returns: 'object|null；本局資料',
    errors: [],
  },
  saveGameData: {
    params: '{ gameId, data }',
    returns: 'undefined',
    errors: ['PJ_LIMIT_GAME_DATA', 'PJ_STALE'],
  },
  settlementSection: {
    params: '{ name, text }；text({ gameId, turn, text, textVersion }) 回傳字串（可非同步）；出錯時 host 記警告、回空字串（不注入）',
    returns: 'boolean；宿主沒有 settlementSection 時 false',
    errors: [],
  },
  settlementTask: {
    params: "{ name, title, phase: 'after', run }；run({ gameId, turn, textVersion, text, rawText, variables, signal })；run 丟的錯由 host 記日誌",
    returns: 'boolean；宿主沒有 settlementTask 時 false',
    errors: [],
  },
  onTimelineChanged: {
    params: '(handler)；handler({ gameId, kind, turn?, textVersion?, fromGameId? })',
    returns: 'boolean；宿主沒有 onTimelineChanged 時 false',
    errors: [],
  },
  setVariables: {
    params: '{ gameId, turn, textVersion, variables }；整個替換這一輪的消息變量，只能改最新一輪',
    returns: '{ turn, textVersion }',
    errors: ['PJ_STALE', 'PJ_RULE_CHANGE_INVALID（宿主寫入閘門拒絕，detail.failures 是 [{ path, rule, message… }]）'],
  },
  saveTurnData: {
    params: '{ gameId, turn, textVersion?, data }；data 超過 64 KB（UTF-8）丟 PJ_LIMIT_SIZE',
    returns: '{ turn, textVersion }',
    errors: ['PJ_STALE', 'PJ_LIMIT_SIZE'],
  },
  readTurn: {
    params: '{ gameId, turn }',
    returns: '{ turn, textVersion, variables }|null；宿主 getTurn：這一輪目前顯示版本的消息變量（副本，MVU 在 stat_data 下）；這一輪不存在、或是還沒結算完的最新一輪時 null。試跑、預覽讀本局目前的變量用（M8b）',
    errors: [],
  },
  readTurnData: {
    params: '{ gameId, turn }',
    returns: '{ turn, textVersion, data }|null；當前劇情線上第 turn 輪及之前最新的一筆',
    errors: [],
  },
  readHistory: {
    params: '{ gameId, from, to }；一次最多 50 輪',
    returns: '[{ turn, input, text }]；已寫完的輪（存檔輪號、玩家這一輪的輸入（開場白是空字串）、正文純文字）；還在生成、結算中的最新一輪不在裡面',
    errors: [],
  },
  onTurnSettled: {
    params: '(handler)；handler({ gameId, turn, textVersion, text, rawText })；一輪寫完、結算結束後一次；開場白不觸發；handler 丟的錯由 host 記日誌',
    returns: 'boolean；宿主沒有 onTurnSettled 時 false',
    errors: [],
  },
  versionSignal: {
    params: '{ gameId, turn, textVersion }',
    returns: 'AbortSignal；這個正文版本不再是目前顯示的就中止；宿主沒有這個接口時回傳永不中止的信號',
    errors: [],
  },
  publishOutput: {
    params: '{ gameId, turn, name, value }；綁到這一輪目前的正文版本；value 超過 64 KB（UTF-8）丟 PJ_LIMIT_SIZE',
    returns: '{ turn, textVersion }',
    errors: ['PJ_STALE（這一輪不存在）', 'PJ_LIMIT_SIZE', 'PJ_INTERNAL（宿主沒有這個接口）'],
  },
  readOutput: {
    params: '{ gameId, turn, name }；只讀本插件的產出',
    returns: '{ turn, textVersion, value }|null；當前劇情線上第 turn 輪及之前最新的一筆',
    errors: [],
  },
  regenerateTurn: {
    params: '{ gameId, turn, textVersion, guidance? }',
    returns: '{ turn, textVersion }；宿主沒有這個接口時丟 PJ_INTERNAL',
    errors: ['PJ_STALE', 'PJ_INTERNAL'],
  },
  log: {
    params: '(level, message, detail?)',
    returns: 'undefined；寫進 Tavern 日誌，前綴 [dsh-tavern-prejudge]',
    errors: [],
  },
}

export const HOST_METHODS = Object.keys(HOST_CONTRACT).sort()
