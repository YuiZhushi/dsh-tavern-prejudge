// 這一局現在用哪份規則、哪些設定（設計.md §3.1 步驟 1～2、§9.1、§9.3）。
// 寫作流程和畫面的查詢都從這裡拿，避免兩邊判斷不一致。
// - 聲明優先讀卡庫最新版（host.readCardDeclaration）。
// - 本局有副本就用副本的規則；卡片層設定照樣從卡片讀。
// - 直通的原因：newer（本局資料來自較新版插件）、manual（本局手動打開直通）、none（沒有聲明）、error（規則有錯）。
// - 安全上限（limits）只在用戶層、本局層，載入檢查用合併後的值（規格 §5.5）。

import { loadDeclaration, readInitvar, cardEntries } from '../core/declaration.js'
import { mergeSettings, cardSettingsOf } from '../core/settings.js'
import { readCopy, rulesHash, manualPassthrough, gameSettingsOf } from '../core/rules.js'
import { hashText } from '../core/hash.js'

const CACHE_SIZE = 32

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function createRules(host, store, { userSettings = () => null } = {}) {
  const checked = new Map() // 規則＋環境的雜湊 → loadDeclaration 的結果

  function check(declaration, env) {
    const key = hashText(JSON.stringify([declaration, env.hasMvu, env.limits, env.initvar || null, env.entries || null]))
    let result = checked.get(key)
    if (!result) {
      result = loadDeclaration(declaration, { hasMvu: env.hasMvu, initvar: env.initvar || undefined, limits: env.limits, entries: env.entries, entriesPartial: env.entriesPartial })
      checked.set(key, result)
      if (checked.size > CACHE_SIZE) checked.delete(checked.keys().next().value)
    }
    return result
  }

  /**
   * hasMvu：這局有沒有 MVU 變量（生成前不知道時當作有，真的沒有時生成那一輪會改走直通）。
   * 回傳見下方 return；mode 是 active 或 passthrough。
   */
  async function resolve(gameId, { hasMvu = true } = {}) {
    const cardInfo = await host.readCardDeclaration({ gameId })
    const game = await store.read(gameId).catch(error => {
      host.log('warn', '讀不到本局資料（gameId ' + gameId + '）：' + (error.code || '') + ' ' + error.message)
      return { data: {}, readOnly: false, failed: true }
    })
    const usable = !game.readOnly
    const gameLayer = usable ? gameSettingsOf(game.data) : null
    const copy = usable ? readCopy(game.data) : null
    const manual = usable && manualPassthrough(game.data)

    // 安全上限只在用戶層、本局層，先合併出來給載入檢查用
    const limits = mergeSettings({ user: userSettings(), game: gameLayer }).value.limits
    const initvar = cardInfo.card ? readInitvar(cardInfo.card) : null
    const env = { hasMvu, limits, initvar, entries: cardInfo.card ? cardEntries(cardInfo.card) : undefined, entriesPartial: true }
    const cardDeclared = cardInfo.declaration !== null && cardInfo.declaration !== undefined
    const cardCheck = cardDeclared ? check(cardInfo.declaration, env) : null
    const copyCheck = copy ? check(copy.rules, env) : null

    const source = copy ? 'copy' : cardDeclared ? 'card' : null
    const active = copy ? copyCheck : cardCheck
    let mode = 'active'
    let reason = null
    if (game.readOnly) { mode = 'passthrough'; reason = 'newer' } else if (manual) { mode = 'passthrough'; reason = 'manual' } else if (!source) { mode = 'passthrough'; reason = 'none' } else if (!active.ok) { mode = 'passthrough'; reason = 'error' }

    // 卡片層設定：卡片規則能用、或這局用副本時才採用（卡片規則有錯又沒有副本時，照舊用預設參考資料）
    const cardLayer = cardDeclared && isPlainObject(cardInfo.declaration) && ((cardCheck && cardCheck.ok) || copy) ? cardSettingsOf(cardInfo.declaration) : null
    const merged = mergeSettings({ user: userSettings(), card: cardLayer, game: gameLayer })

    return {
      cardInfo,
      game,
      copy,
      // 建立副本後卡片的規則改過了：卡片規則的雜湊和建立時不同。卡片的聲明後來被刪掉也算改過；
      // 卡片本來就沒有聲明時建的副本（cardHash 是 null），要等卡片後來有了聲明才算改過
      copyStale: !!copy && (cardDeclared ? rulesHash(cardInfo.declaration) !== copy.cardHash : copy.cardHash !== null),
      source,
      mode,
      reason,
      manual,
      declaration: copy ? copy.rules : cardDeclared ? cardInfo.declaration : null,
      loaded: mode === 'active' ? active : null,
      cardCheck,
      copyCheck,
      // 載入檢查的環境（規則編輯器打字時用同一份，結果才會一樣）
      env,
      cardLayer,
      gameLayer,
      settings: merged.value,
      sources: merged.sources,
      warnings: merged.warnings,
    }
  }

  return { resolve, check }
}
