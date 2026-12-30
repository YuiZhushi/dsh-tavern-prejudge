// 所有上限寫在這一張表（聲明規格.md §5.5），錯誤訊息引用它；調整數字只改這裡。

// 玩家可改的五項：預設值與可改範圍（用戶層、本局層，設計.md §9.1）。
export const ADJUSTABLE_LIMITS = {
  loop: { default: 200, min: 50, max: 1000, label: '單一迴圈的次數' },
  events: { default: 40, min: 10, max: 100, label: '每輪事件數' },
  each: { default: 30, min: 5, max: 100, label: '單一判斷的 each 展開題數' },
  judgments: { default: 120, min: 20, max: 300, label: '每輪模糊題總數' },
  collect: { default: 500, min: 50, max: 2000, label: 'collect、pick 的結果筆數' },
}

// 不可改的安全底線。
export const FIXED_LIMITS = {
  steps: 5000,          // 整輪執行的步驟總數
  nesting: 12,          // 步驟的巢狀深度
  deepLevels: 8,        // ** 往下的深度
  deepMatches: 200,     // ** 找到的筆數
  formulaLength: 2000,  // 公式長度（字元）
  formulaDepth: 40,     // 公式巢狀層數
  pickListed: 30,       // 一次抽選在紀錄裡最多列幾個候選
  pickListedTurn: 300,  // 整輪合計最多列幾個候選
  formulaCalls: 200,    // 一個共用公式連同它叫到的，照寫法最多算幾次
}

// 宿主的容量上限（架構.md §4.1、§4.3）。位元組一律用 UTF-8 計。
export const STORAGE_LIMITS = {
  recordBytes: 60000,       // saveTurnData／publishOutput 單筆門檻（宿主 64 KB）
  gameDataBytes: 256 * 1024,
  gameRuleCopyBytes: 200 * 1024, // 本局資料總量超過就拒絕存本局副本
}

/** 依目前生效的設定算出五項上限；超出可改範圍的值夾回範圍內。 */
export function effectiveLimits(limitsSetting) {
  const out = {}
  for (const [key, spec] of Object.entries(ADJUSTABLE_LIMITS)) {
    const raw = limitsSetting && typeof limitsSetting[key] === 'number' ? limitsSetting[key] : spec.default
    out[key] = Math.min(spec.max, Math.max(spec.min, Math.round(raw)))
  }
  return out
}
