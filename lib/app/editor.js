// 規則區與規則編輯器的查詢、動作（介面.md §8.3、§8.4，架構.md §5.3、§5.4）。
// 查詢：
// - 編輯器只放規則（設計 §10.2）：卡片頁的原文是聲明裡規則的部分（rulesOf），設定在卡片頁下面的設定改。
// - rule（gameId, scope）：生效中的規則原文、載入檢查、摘要、草稿資訊；卡片頁另有能不能寫、版本、這局是不是用副本，
//   本局頁另有副本資訊、卡片有沒有聲明。
// - draft（gameId, scope）：草稿原文，和它從哪一版規則改來的（base）。
// - editor-context（gameId）：載入檢查的環境（和寫作流程同一份），讓瀏覽器打字時的檢查結果和宿主一樣。
// 動作：
// - rule/save-draft、rule/discard-draft：草稿存在插件資料（core/drafts.js），有錯誤也能存。
// - rule/apply：有錯誤就不套用（PJ_RULE_LOAD_FAILED）。
//   卡片：規則換成原文、卡片原本的設定照留（joinDeclaration），寫回卡庫裡這張卡的 dsh.prejudge，帶讀到時的版本；別人改過就不套用（PJ_CARD_CHANGED）。
//   本局：存成本局副本，副本的建立輪號、卡片雜湊照舊（從空白或範例建立時用現在的）；本局資料會超過 200 KB 就不存（PJ_LIMIT_GAME_DATA）。
//   套用成功就刪掉那份草稿。
// - rule/delete-card：整份刪掉卡片的 dsh.prejudge，卡片頁的設定也一起刪（只有設定沒有規則的聲明沒有用）；草稿留著。
// - 刪局時（onGameRemoved）一起刪掉那一局的草稿。

import { createFloors } from './floors.js'
import { readDraft, withDraft, DRAFT_SCOPES, ruleTextTooLong } from '../core/drafts.js'
import { checkRuleText, formatRuleText } from '../core/rule-text.js'
import { summarizeRules } from '../core/rule-summary.js'
import { readCopy, rulesHash, rulesOf, settingsPartOf, joinDeclaration } from '../core/rules.js'
import { withoutUndone } from '../core/record.js'
import { jsonBytes } from '../core/hash.js'
import { stamp } from '../core/versions.js'
import { STORAGE_LIMITS } from '../core/limits.js'
import { PjError } from '../core/errors.js'

const CHECK_LIMIT = 50

function limitCheck(check) {
  if (!check) return null
  const pick = list => list.slice(0, CHECK_LIMIT).map(item => ({ path: item.path, message: item.message }))
  return { ok: check.ok, errors: pick(check.errors), warnings: pick(check.warnings), more: Math.max(0, check.errors.length + check.warnings.length - CHECK_LIMIT * 2) }
}

function textOf(value) {
  return value === null || value === undefined ? null : formatRuleText(value)
}

/**
 * host、store、rules、live 同其他模組；pluginData 是插件資料 { get(), readOnly(), update(mutate) }（app/index.js）。
 */
export function createEditor({ host, store, rules, live, pluginData, floors = createFloors(host), now = () => Date.now() }) {
  function scopeOf(scope, stage) {
    if (!DRAFT_SCOPES.includes(scope)) throw new PjError('PJ_INTERNAL', '不認得的 scope「' + scope + '」', { stage })
    return scope
  }

  async function busyOf(gameId) {
    const state = await host.getTurnState({ gameId }).catch(() => null)
    return !!(state && state.busy) || !!live.runOf(gameId)
  }

  /** 草稿的鍵：卡片用卡片 ID，本局用本局 ID。卡片不在卡庫時沒有鍵（不能存卡片草稿）。 */
  function draftKey(scope, gameId, cardInfo) {
    return scope === 'game' ? gameId : (cardInfo && cardInfo.cardId) || null
  }

  function draftInfo(scope, key, env, hash) {
    const draft = key ? readDraft(pluginData.get(), scope, key) : null
    if (!draft) return null
    const checked = checkRuleText(draft.text, env, scope)
    return { at: draft.at, errors: checked.errors.length, warnings: checked.warnings.length, syntax: !!checked.syntax, stale: typeof draft.base === 'string' && draft.base !== hash }
  }

  /** 查詢 rule。 */
  async function rule({ gameId, scope }) {
    scopeOf(scope, 'editor:rule')
    const resolved = await rules.resolve(gameId, { hasMvu: true })
    const cardInfo = resolved.cardInfo
    const busy = await busyOf(gameId)
    const key = draftKey(scope, gameId, cardInfo)
    const cardDeclared = cardInfo.declaration !== null && cardInfo.declaration !== undefined
    if (scope === 'card') {
      const hash = rulesHash(cardInfo.declaration) || ''
      return {
        scope,
        hash,
        declared: cardDeclared,
        writable: !!cardInfo.cardId && cardInfo.source === 'library',
        revision: cardInfo.revision,
        cardId: cardInfo.cardId,
        cardName: cardInfo.card && typeof cardInfo.card.name === 'string' ? cardInfo.card.name : null,
        text: cardDeclared ? textOf(rulesOf(cardInfo.declaration)) : null,
        check: limitCheck(resolved.cardCheck),
        summary: cardDeclared ? summarizeRules(cardInfo.declaration, resolved.cardCheck, resolved.settings) : null,
        draft: draftInfo(scope, key, resolved.env, hash),
        usesCopy: resolved.source === 'copy',
        busy,
      }
    }
    const copy = resolved.copy
    // 副本不隨回退作廢：建立時的那一輪已經不在劇情裡時，floor 是 null（畫面改寫 DSH 輪號）
    const index = copy && Number.isInteger(copy.turn) ? await floors.indexOrNone(gameId) : null
    const hash = (copy && rulesHash(copy.rules)) || ''
    return {
      scope,
      hash,
      declared: !!copy,
      writable: !resolved.game.readOnly,
      cardName: cardInfo.card && typeof cardInfo.card.name === 'string' ? cardInfo.card.name : null,
      text: copy ? textOf(copy.rules) : null,
      check: limitCheck(resolved.copyCheck),
      summary: copy ? summarizeRules(copy.rules, resolved.copyCheck, resolved.settings) : null,
      draft: draftInfo(scope, key, resolved.env, hash),
      copy: copy ? { turn: copy.turn, floor: index && index.has(copy.turn) ? index.floorOf(copy.turn) : null, createdAt: copy.createdAt, stale: resolved.copyStale } : null,
      cardDeclared,
      manual: resolved.manual,
      busy,
    }
  }

  /** 查詢 draft。 */
  async function draft({ gameId, scope }) {
    scopeOf(scope, 'editor:draft')
    const cardInfo = scope === 'card' ? await host.readCardDeclaration({ gameId }) : null
    const key = draftKey(scope, gameId, cardInfo)
    return key ? readDraft(pluginData.get(), scope, key) : null
  }

  /** 查詢 editor-context。 */
  async function context({ gameId }) {
    const resolved = await rules.resolve(gameId, { hasMvu: true })
    return { env: resolved.env }
  }

  async function saveDraft({ gameId, scope, text, base }) {
    scopeOf(scope, 'editor:draft')
    if (typeof text !== 'string') throw new PjError('PJ_INTERNAL', '草稿要是文字', { stage: 'editor:draft' })
    if (ruleTextTooLong(text)) throw new PjError('PJ_LIMIT_SIZE', '規則原文太長（超過 240 K 字元），存不下', { stage: 'editor:draft' })
    if (pluginData.readOnly()) throw new PjError('PJ_STALE', '插件資料來自較新版的本插件，不能存草稿', { stage: 'editor:draft' })
    const cardInfo = scope === 'card' ? await host.readCardDeclaration({ gameId }) : null
    const key = draftKey(scope, gameId, cardInfo)
    if (!key) throw new PjError('PJ_STALE', '這局的卡片不在卡庫裡，不能存卡片規則的草稿', { stage: 'editor:draft' })
    const at = now()
    await pluginData.update(data => withDraft(data, scope, key, { text, at, base }) || undefined)
    host.log('info', (scope === 'card' ? '存了卡片規則的草稿' : '存了本局規則的草稿') + '（gameId ' + gameId + '）')
    live.bumpAll('user')
    return { ok: true, at }
  }

  async function removeDraft(scope, key) {
    if (!key || pluginData.readOnly()) return false
    let removed = false
    await pluginData.update(data => {
      const next = withDraft(data, scope, key, null)
      removed = !!next
      return next || undefined
    })
    return removed
  }

  async function discardDraft({ gameId, scope }) {
    scopeOf(scope, 'editor:draft')
    const cardInfo = scope === 'card' ? await host.readCardDeclaration({ gameId }) : null
    const removed = await removeDraft(scope, draftKey(scope, gameId, cardInfo))
    if (removed) {
      host.log('info', (scope === 'card' ? '丟掉了卡片規則的草稿' : '丟掉了本局規則的草稿') + '（gameId ' + gameId + '）')
      live.bumpAll('user')
    }
    return { ok: true }
  }

  function cardConflict(error) {
    if (error && error.code === 'PJ_STALE' && error.detail && error.detail.hostCode === 'TAVERN_PLUGIN_REVISION_CONFLICT') {
      return new PjError('PJ_CARD_CHANGED', '卡片在編輯期間被改過了', { stage: 'editor:apply' })
    }
    return error
  }

  async function apply({ gameId, scope, text, revision }) {
    scopeOf(scope, 'editor:apply')
    if (typeof text !== 'string') throw new PjError('PJ_INTERNAL', '規則原文要是文字', { stage: 'editor:apply' })
    if (ruleTextTooLong(text)) throw new PjError('PJ_LIMIT_SIZE', '規則原文太長（超過 240 K 字元），不能套用', { stage: 'editor:apply' })
    const resolved = await rules.resolve(gameId, { hasMvu: true })
    const checked = checkRuleText(text, resolved.env, scope)
    if (!checked.ok) {
      throw new PjError('PJ_RULE_LOAD_FAILED', '規則還有 ' + checked.errors.length + ' 個錯誤，先修好再套用', { stage: 'editor:apply', detail: { errors: checked.errors.length } })
    }
    const cardInfo = resolved.cardInfo
    if (scope === 'card') {
      if (!cardInfo.cardId || cardInfo.source !== 'library') throw new PjError('PJ_STALE', '這局的卡片不在卡庫裡，不能改卡片規則', { stage: 'editor:apply' })
      const expectedRevision = Number.isSafeInteger(revision) ? revision : cardInfo.revision
      const declaration = joinDeclaration(checked.value, settingsPartOf(cardInfo.declaration))
      const result = await host.writeCardDeclaration({ gameId, declaration, ...(Number.isSafeInteger(expectedRevision) ? { expectedRevision } : {}) })
        .catch(error => { throw cardConflict(error) })
      await removeDraft('card', cardInfo.cardId).catch(() => false)
      host.log('info', '套用了卡片規則（gameId ' + gameId + '，卡片版本 ' + result.revision + '）')
      live.bumpAll('card', 'status', 'user')
      return { ok: true, revision: result.revision, hash: rulesHash(declaration) || '' }
    }

    const state = await host.getTurnState({ gameId }).catch(() => null)
    const cardDeclared = cardInfo.declaration !== null && cardInfo.declaration !== undefined
    let tooBig = null
    const saved = await store.update(gameId, data => {
      const old = readCopy(data)
      const copy = {
        rules: checked.value,
        cardHash: old ? old.cardHash : (cardDeclared ? rulesHash(cardInfo.declaration) : null),
        turn: old ? old.turn : (state && Number.isInteger(state.turn) ? state.turn : null),
        createdAt: old ? old.createdAt : now(),
      }
      let next = { ...data, rules: copy }
      let bytes = jsonBytes(stamp('gameData', next))
      if (bytes > STORAGE_LIMITS.gameRuleCopyBytes) {
        // 撤銷回退用的那份日誌最先丟（設計 §7.3「容量」）
        next = withoutUndone(next) || next
        bytes = jsonBytes(stamp('gameData', next))
      }
      if (bytes > STORAGE_LIMITS.gameRuleCopyBytes) { tooBig = bytes; return undefined }
      return next
    })
    if (tooBig !== null) {
      throw new PjError('PJ_LIMIT_GAME_DATA', '本局資料會變成 ' + Math.ceil(tooBig / 1024) + ' KB，超過本局副本的上限 200 KB（要留空間給裁定日誌），沒有套用', { stage: 'editor:apply', detail: { bytes: tooBig } })
    }
    if (saved === null) throw new PjError('PJ_STALE', '本局資料來自較新版插件，不能改', { stage: 'editor:apply' })
    await removeDraft('game', gameId).catch(() => false)
    host.log('info', '套用了本局規則（gameId ' + gameId + '）')
    live.bump(gameId, 'game', 'status')
    live.bumpAll('user')
    return { ok: true, hash: rulesHash(checked.value) || '' }
  }

  async function deleteCard({ gameId, revision }) {
    const cardInfo = await host.readCardDeclaration({ gameId })
    if (!cardInfo.cardId || cardInfo.source !== 'library') throw new PjError('PJ_STALE', '這局的卡片不在卡庫裡，不能改卡片規則', { stage: 'editor:delete' })
    const expectedRevision = Number.isSafeInteger(revision) ? revision : cardInfo.revision
    const result = await host.writeCardDeclaration({ gameId, declaration: null, ...(Number.isSafeInteger(expectedRevision) ? { expectedRevision } : {}) })
      .catch(error => { throw cardConflict(error) })
    host.log('info', '刪掉了卡片規則（gameId ' + gameId + '）')
    live.bumpAll('card', 'status')
    return { ok: true, revision: result.revision }
  }

  /** 刪局：一起刪掉那一局的草稿（架構 §4.2）。 */
  async function gameRemoved({ gameId }) {
    if (typeof gameId !== 'string' || !gameId) return
    if (await removeDraft('game', gameId)) host.log('info', '刪局時一起清掉了本局規則的草稿（gameId ' + gameId + '）')
  }

  return { rule, draft, context, saveDraft, discardDraft, apply, deleteCard, gameRemoved }
}
