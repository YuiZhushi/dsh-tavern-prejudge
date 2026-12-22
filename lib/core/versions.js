// 存檔資料的格式版本與升級（架構.md §4.4）。
// 讀的時候在記憶體裡升到最新版；不為了升級主動回寫；升級函式不能刪（時間線上的舊紀錄可能永遠是舊版本）。
// 讀到比插件新的版本：只讀不寫（readOnly: true），由呼叫者提示「請更新插件」。

// 每種資料：current 是目前版本，steps[n] 把 v(n) 升到 v(n+1)。
export const DATA_KINDS = {
  userSettings: { current: 1, steps: {} },   // 插件資料
  gameData: { current: 1, steps: {} },       // 本局資料：設定、直通、規則副本、裁定日誌、重算序號
  turnRecord: { current: 1, steps: {} },     // 時間線：裁定紀錄
  volumes: { current: 1, steps: {} },        // 產出槽位：story-volumes
  drafts: { current: 1, steps: {} },         // 插件資料：草稿
}

/** 新資料包上版本號。 */
export function stamp(kind, data) {
  const spec = DATA_KINDS[kind]
  if (!spec) throw new Error('未知的資料種類：' + kind)
  return { ...data, v: spec.current }
}

/**
 * 升級一份讀到的資料。回傳 { data, readOnly, from }。
 * 沒有 v 的資料視為 v1；null／undefined 原樣回傳。
 */
export function upgrade(kind, raw, kinds = DATA_KINDS) {
  const spec = kinds[kind]
  if (!spec) throw new Error('未知的資料種類：' + kind)
  if (raw === null || raw === undefined) return { data: raw, readOnly: false, from: null }
  const from = Number.isInteger(raw.v) ? raw.v : 1
  if (from > spec.current) return { data: raw, readOnly: true, from }
  let data = raw
  for (let version = from; version < spec.current; version++) {
    const step = spec.steps[version]
    if (typeof step !== 'function') throw new Error(kind + ' 缺少 v' + version + '→v' + (version + 1) + ' 的升級函式')
    data = step(data)
  }
  return { data: { ...data, v: spec.current }, readOnly: false, from }
}
