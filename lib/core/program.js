// 程序判定直譯器（聲明規格.md §5）：巢狀步驟清單，一步一步執行。
// 任何錯誤都丟 PjError（kind: rule），由呼叫端整輪回滾、改為 fallback 輪（§5.3）。
//
// run 是整輪共用的狀態（app/ruling.js 建立）：
//   working        MVU 工作副本的根（stat_data），change 直接改它；作用域的 mvu 指向同一個物件
//   rules          buildMvuRules 的結果
//   limits         effectiveLimits 的五項上限
//   counters       { steps, events }
//   events         事件清單（§6.1、§6.2）
//   changes        change 清單
//   rolls          擲骰、抽選紀錄（抽選的 type 是 pick）
//   notes          警告（夾回、while 跑到上限…）
//   rngFor(stepPath) → () => [0,1)：同一個步驟每執行一次換一個種子（設計 §3.4）
//   material(name, scope) → 文字：@[材料:…]

import { PjError, isPjError } from './errors.js'
import { FIXED_LIMITS } from './limits.js'
import { parseFormula, evaluateItems, formatPath, keyFor, makeRef, noteRemoval, carryRemovals, bindTracker, copyTrackers, META_EXTENSIBLE, META_KEY } from './formula.js'
import { renderTemplate, renderValue, renderPath, trackerOfField, checkType, toText } from './template.js'
import { parseRangeKey } from './ranges.js'
import { parseDice, naturalTerm, rollDice } from './dice.js'
import { DEFAULT_BANDS, gradeCheck } from './check.js'
import { candidateName, drawIndexes, tableKind } from './pick.js'
import { isExtensible, limitFor, enforceLimit, parseMeterText } from './mvu-rules.js'

/** 每輪執行軌跡最多記幾步（超過的不記，步驟照樣執行）。 */
export const TRACE_MAX = 300

const NEEDS = ['must', 'may', 'never', 'end']
const TONES = ['great', 'good', 'mixed', 'bad', 'terrible']
const STEP_KEYS = ['let', 'flag', 'roll', 'check', 'table', 'collect', 'pick', 'if', 'switch', 'repeat', 'for', 'while', 'break', 'continue', 'stop', 'event', 'change']

function has(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key)
}
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function join(path, key) {
  if (typeof key === 'number') return path + '[' + key + ']'
  return path ? path + '.' + key : key
}
function clone(value) {
  return value === null || typeof value !== 'object' ? value : JSON.parse(JSON.stringify(value))
}
function limitError(message) {
  return new PjError('PJ_RULE_LOOP_LIMIT', message)
}

/** 查 const 裡的表（§1.2）：先比一般的鍵，再依順序比範圍鍵（只有數字才比）。找不到回傳 undefined。 */
export function lookupTable(table, key) {
  const text = toText(key)
  if (has(table, text)) return table[text]
  if (typeof key === 'number') {
    for (const [name, value] of Object.entries(table)) {
      const range = parseRangeKey(name)
      if (range && key >= range.low && key <= range.high) return value
    }
  }
  return undefined
}

/**
 * 執行一個程序階段。回傳 { results, stopped: null | 原因 }。
 * scope：這個階段開始時的作用域（讀得到前面所有階段）；本階段算出的名字疊在它上面。
 */
export function runProgramStage({ stage, stagePath, compiled, constants, scope, run }) {
  const stageScope = scope.child({})
  const results = {}
  const field = path => {
    const value = compiled.get(path)
    if (!value) throw new PjError('PJ_INTERNAL', '找不到編譯好的欄位：' + path)
    return value
  }
  const render = (path, localScope, expect, where) => {
    const value = renderValue(field(path), localScope, { material: name => run.material(name, localScope) })
    return expect ? checkType(value, expect, where || path) : value
  }
  // tracker：值是 pathOf 的結果時，那是哪一項（之後清單有刪除，用這個變量仍找得到它）
  const setResult = (name, value, tracker = null) => {
    stageScope.set(name, tracker ? { ...makeRef(value, null), tracked: tracker } : value)
    results[name] = value
    bindTracker(results, name, tracker)
  }

  function exec(steps, path, localScope, depth) {
    for (let index = 0; index < steps.length; index++) {
      const step = steps[index]
      const at = join(path, index)
      const signal = execStep(step, at, localScope, depth)
      if (signal) return signal
    }
    return null
  }

  function execStep(step, at, localScope, depth) {
    run.counters.steps += 1
    if (run.counters.steps > FIXED_LIMITS.steps) throw limitError('整輪執行的步驟超過 ' + FIXED_LIMITS.steps + ' 步（可能是迴圈沒有結束）')
    const type = STEP_KEYS.find(key => has(step, key))
    // 執行軌跡（介面 §8.1.1 程序階段詳情）：照順序記下跑過的步驟，每輪最多 TRACE_MAX 筆
    if (Array.isArray(run.trace) && run.trace.length < TRACE_MAX) run.trace.push({ stage: stage.id, at, type: type || null, label: typeof step.label === 'string' ? step.label : null })
    try {
      return runStep(type, step, at, localScope, depth)
    } catch (error) {
      if (!isPjError(error) || (error.detail && error.detail.step)) throw error
      error.detail = { ...(error.detail || {}), step: at, label: typeof step.label === 'string' ? step.label : null, stage: stage.id }
      error.message = '階段 ' + stage.id + (step.label ? '〈' + step.label + '〉' : '') + '（' + at + '）：' + error.message
      throw error
    }
  }

  function loopBody(body, at, localScope, depth) {
    const signal = exec(body, join(at, 'do'), localScope, depth + 1)
    return signal
  }

  function runStep(type, step, at, localScope, depth) {
    switch (type) {
      case 'let':
      case 'flag': {
        const rendered = render(join(at, 'value'), localScope)
        const value = clone(rendered)
        copyTrackers(rendered, value)
        setResult(step[type], value, trackerOfField(field(join(at, 'value')), localScope, value))
        return null
      }
      case 'roll': {
        const dice = render(join(at, 'dice'), localScope)
        // 試跑可以指定這一步的結果（run.forcedRoll，設計 §10.2）：迴圈裡每次都用同一個值，不擲
        const forced = typeof run.forcedRoll === 'function' ? run.forcedRoll(stage.id + ':' + at) : null
        const result = Number.isSafeInteger(forced) ? { faces: [forced], total: forced } : rollDice(typeof dice === 'number' ? dice : toText(dice), run.rngFor(stage.id + ':' + at))
        run.rolls.push({ name: step.roll, step: at, stage: stage.id, label: step.label || null, dice: toText(dice), faces: result.faces, ...(result.dropped ? { dropped: result.dropped } : {}), total: result.total, secret: step.secret === true, ...(Number.isSafeInteger(forced) ? { forced: true } : {}) })
        setResult(step.roll, result.total)
        return null
      }
      case 'check': {
        const rendered = render(join(at, 'dice'), localScope)
        const dice = typeof rendered === 'number' ? rendered : toText(rendered)
        const dc = render(join(at, 'dc'), localScope, 'number')
        const rng = run.rngFor(stage.id + ':' + at)
        // 試跑指定的值：有天然骰點就是骰面點數（加值照算、crit 照判），沒有就是總和
        const asked = typeof run.forcedRoll === 'function' ? run.forcedRoll(stage.id + ':' + at) : null
        const term = naturalTerm(parseDice(dice))
        let forced = Number.isSafeInteger(asked)
        if (forced && term && (asked < 1 || asked > term.faces)) {
          run.notes.push(at + '：指定的骰面 ' + asked + ' 不在 1～' + term.faces + ' 之間，改成隨機擲')
          forced = false
        }
        const result = forced && !term ? { faces: [asked], total: asked, natural: null } : rollDice(dice, rng, forced ? asked : null)
        if (step.crit && result.natural === null) run.notes.push(at + '：骰式「' + toText(dice) + '」沒有天然骰點，crit 不判定')
        const graded = gradeCheck({
          total: result.total, dc, natural: result.natural, under: step.under === true,
          bands: typeof step.bands === 'string' ? constants[step.bands] : step.bands || DEFAULT_BANDS, crit: step.crit || null,
        })
        const { total, ...rest } = graded
        run.rolls.push({ name: step.check, step: at, stage: stage.id, label: step.label || null, dice: toText(dice), faces: result.faces, ...(result.dropped ? { dropped: result.dropped } : {}), total, secret: step.secret === true, check: rest, ...(forced ? { forced: true } : {}) })
        setResult(step.check, graded)
        return null
      }
      case 'table': {
        const table = constants[step.from]
        const key = render(join(at, 'key'), localScope)
        let value = isObject(table) ? lookupTable(table, key) : undefined
        if (value === undefined) {
          if (!has(step, 'default')) throw new PjError('PJ_RULE_PATH_MISSING', '表「' + step.from + '」查不到「' + toText(key) + '」，也沒有寫 default')
          value = render(join(at, 'default'), localScope)
        }
        setResult(step.table, clone(value))
        return null
      }
      case 'collect': {
        const tree = field(join(at, 'from'))
        const items = itemsOf(tree, localScope, join(at, 'from'))
        const authorMax = has(step, 'max') ? render(join(at, 'max'), localScope, 'number') : Infinity
        const max = Math.min(authorMax, run.limits.collect)
        const out = []
        for (const ref of items) {
          if (out.length >= max) {
            if (max === run.limits.collect && authorMax > max) run.notes.push(at + '：collect 收到上限 ' + run.limits.collect + ' 筆就停了')
            break
          }
          const itemScope = localScope.child({ [step.as]: ref })
          if (has(step, 'where') && !render(join(at, 'where'), itemScope, 'bool')) continue
          out.push(ref.value)
          if (ref.tracked) bindTracker(out, out.length - 1, ref.tracked)
        }
        setResult(step.collect, out)
        return null
      }
      case 'pick':
        applyPick(step, at, localScope)
        return null
      case 'if': {
        const test = render(join(at, 'if'), localScope, 'bool')
        if (test) return exec(step.then, join(at, 'then'), localScope, depth + 1)
        if (Array.isArray(step.else)) return exec(step.else, join(at, 'else'), localScope, depth + 1)
        return null
      }
      case 'switch': {
        const key = toText(render(join(at, 'switch'), localScope))
        if (isObject(step.cases) && has(step.cases, key)) return exec(step.cases[key], join(join(at, 'cases'), key), localScope, depth + 1)
        if (Array.isArray(step.default)) return exec(step.default, join(at, 'default'), localScope, depth + 1)
        return null
      }
      case 'repeat': {
        const count = render(join(at, 'repeat'), localScope, 'number')
        if (!Number.isInteger(count) || count < 0) throw new PjError('PJ_RULE_TYPE', 'repeat 的次數要是 0 以上的整數，算出來是 ' + count)
        if (count > run.limits.loop) throw limitError('repeat ' + count + ' 次超過迴圈上限 ' + run.limits.loop)
        for (let n = 1; n <= count; n++) {
          const signal = loopBody(step.do, at, step.as ? localScope.child({ [step.as]: n }) : localScope, depth)
          if (signal === 'break') break
          if (signal === 'stop') return signal
        }
        return null
      }
      case 'for': {
        const items = itemsOf(field(join(at, 'for')), localScope, join(at, 'for'))
        if (items.length > run.limits.loop) throw limitError('for 有 ' + items.length + ' 項，超過迴圈上限 ' + run.limits.loop)
        for (let n = 0; n < items.length; n++) {
          const locals = { [step.as]: items[n] }
          if (step.index) locals[step.index] = n + 1
          const signal = loopBody(step.do, at, localScope.child(locals), depth)
          if (signal === 'break') break
          if (signal === 'stop') return signal
        }
        return null
      }
      case 'while': {
        const max = Math.min(step.max, run.limits.loop)
        let n = 0
        while (render(join(at, 'while'), localScope, 'bool')) {
          if (n >= max) {
            run.notes.push(at + '：while 跑到上限 ' + max + ' 次，安靜結束')
            break
          }
          n += 1
          const signal = loopBody(step.do, at, localScope, depth)
          if (signal === 'break') break
          if (signal === 'stop') return signal
        }
        return null
      }
      case 'break':
        return 'break'
      case 'continue':
        return 'continue'
      case 'stop':
        run.stopped = typeof step.stop === 'string' ? step.stop : '（沒有寫原因）'
        return 'stop'
      case 'event': {
        run.counters.events += 1
        if (run.counters.events > run.limits.events) throw limitError('本輪事件超過 ' + run.limits.events + ' 件')
        // need、tone 寫字面值時載入檢查不編譯，直接用
        const enumValue = key => typeof step[key] === 'string' && !step[key].includes('@') ? step[key] : render(join(at, key), localScope)
        const need = has(step, 'need') ? enumValue('need') : 'must'
        if (!NEEDS.includes(need)) throw new PjError('PJ_RULE_TYPE', 'need 只能是 ' + NEEDS.join('、') + '，算出來是 ' + JSON.stringify(need))
        const tone = has(step, 'tone') ? enumValue('tone') : null
        if (tone !== null && !TONES.includes(tone)) throw new PjError('PJ_RULE_TYPE', 'tone 只能是 ' + TONES.join('、') + '，算出來是 ' + JSON.stringify(tone))
        run.events.push({
          no: run.events.length + 1,
          text: toText(render(join(at, 'event'), localScope)),
          need,
          tone,
          group: has(step, 'group') ? toText(render(join(at, 'group'), localScope)) || null : null,
          stage: stage.id,
        })
        return null
      }
      case 'change':
        applyChange(step, at, localScope)
        return null
    }
    throw new PjError('PJ_INTERNAL', '不認得的步驟：' + at)
  }

  function itemsOf(compiledField, localScope, path) {
    if (compiledField.kind === 'field' && compiledField.compiled.kind === 'single') return evaluateItems(compiledField.compiled.formula, localScope)
    if (compiledField.kind === 'single') return evaluateItems(compiledField.formula, localScope)
    const value = render(path, localScope)
    if (Array.isArray(value)) return value.filter(item => item !== META_EXTENSIBLE).map((item, index) => makeRef(item, null, value, index))
    if (isObject(value)) return Object.keys(value).filter(key => key !== META_KEY).map(key => ({ value: value[key], path: null, holder: value, key }))
    if (value === null) return []
    throw new PjError('PJ_RULE_TYPE', path + '：要清單或物件，算出來是 ' + JSON.stringify(value))
  }

  // ---- pick（§5.2「抽選」） ----
  function applyPick(step, at, localScope) {
    const secret = step.secret === true
    const byConst = !step.from.includes('@')
    const source = byConst ? constants[step.from] : null
    const table = isObject(source) ? tableKind(source) : null
    // 暗抽的錯誤訊息不寫內容：訊息不會遮
    const quietly = (key, read) => {
      try { return read() } catch (error) {
        if (!secret || !isPjError(error)) throw error
        throw new PjError(error.code, '暗抽的 ' + key + ' 算不出來（暗抽不顯示內容，試跑時先拿掉 secret 就看得到原因）')
      }
    }
    // 來源：const 的清單抽一項、const 的表抽鍵名；@{…} 和 for 一樣
    const items = table ? Object.keys(source).map(key => makeRef(key, null))
      : byConst ? source.map((item, index) => makeRef(item, null, source, index))
        : quietly('from', () => itemsOf(field(join(at, 'from')), localScope, join(at, 'from')))
    const pool = [] // 候選：[{ ref, weight }]，號碼照來源的順序
    items.forEach((ref, index) => {
      if (ref.value === null) return
      const itemScope = step.as ? localScope.child({ [step.as]: ref }) : localScope
      if (has(step, 'where') && !quietly('where', () => render(join(at, 'where'), itemScope, 'bool'))) return
      const weight = table === 'weights' ? source[ref.value] : has(step, 'weight') ? quietly('weight', () => render(join(at, 'weight'), itemScope)) : 1
      if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0) {
        throw new PjError('PJ_RULE_TYPE', '抽選的權重要是 0 以上的數字' + (secret ? '' : '，來源第 ' + (index + 1) + ' 項「' + candidateName(ref.value, ref.key) + '」算出來是 ' + JSON.stringify(weight)))
      }
      if (weight > 0) pool.push({ ref, weight })
    })
    let count = 1
    const many = has(step, 'count')
    if (many) {
      count = quietly('count', () => render(join(at, 'count'), localScope, 'number'))
      if (!Number.isInteger(count) || count < 0) throw new PjError('PJ_RULE_TYPE', 'pick 的 count 要是 0 以上的整數，算出來是 ' + count)
      if (count > run.limits.collect) {
        run.notes.push(at + '：pick 最多抽 ' + run.limits.collect + ' 個，超過的不抽')
        count = run.limits.collect
      }
      if (step.allowRepeat !== true && pool.length < count || !pool.length && count) run.notes.push(at + '：能抽的不夠' + (secret ? '，有幾個抽幾個' : '，要 ' + count + ' 個，只有 ' + pool.length + ' 個'))
    }
    // 試跑指定第一個抽到第幾個候選（從 1 起算）
    const asked = typeof run.forcedRoll === 'function' ? run.forcedRoll(stage.id + ':' + at) : null
    const forced = Number.isSafeInteger(asked) && asked >= 1 && asked <= pool.length && count > 0
    if (Number.isSafeInteger(asked) && !forced && count > 0) run.notes.push(at + '：指定的第 ' + asked + ' 個不在候選裡（共 ' + pool.length + ' 個），改成隨機抽')
    const chosen = drawIndexes({ weights: pool.map(item => item.weight), count, allowRepeat: step.allowRepeat === true, rng: run.rngFor(stage.id + ':' + at), first: forced ? asked - 1 : null })
    // 候選清單只供查看：一次、整輪都有上限
    const listed = Math.min(pool.length, FIXED_LIMITS.pickListed, FIXED_LIMITS.pickListedTurn - (run.counters.pickListed || 0))
    run.counters.pickListed = (run.counters.pickListed || 0) + listed
    // 用 [*] 接欄位時每一項的鍵名都一樣（裝備、裝備），改看內容才分得出來
    const keyed = pool.filter(({ ref }) => typeof ref.key === 'string').map(({ ref }) => ref.key)
    const sameKeys = keyed.length > 1 && new Set(keyed).size === 1
    const nameOf = ref => candidateName(ref.value, sameKeys ? null : ref.key)
    const weighted = table === 'weights' || has(step, 'weight')
    const shown = ({ ref, weight }) => ({ name: nameOf(ref), ...(weighted ? { weight } : {}) })
    run.rolls.push({
      type: 'pick', name: step.pick, step: at, stage: stage.id, label: step.label || null, from: byConst ? step.from : step.from.slice(0, 200),
      pool: pool.length, candidates: pool.slice(0, listed).map(shown),
      picked: chosen.slice(0, FIXED_LIMITS.pickListed).map(index => ({ no: index + 1, name: nameOf(pool[index].ref) })), count: chosen.length,
      secret, ...(forced ? { forced: true } : {}),
    })
    // 結果不複製：複製就不記得是 MVU 裡的哪一項
    if (!many) {
      const ref = chosen.length ? pool[chosen[0]].ref : null
      setResult(step.pick, ref ? ref.value : null, ref && ref.tracked ? ref.tracked : null)
      return
    }
    const out = chosen.map(index => pool[index].ref.value)
    chosen.forEach((index, position) => { if (pool[index].ref.tracked) bindTracker(out, position, pool[index].ref.tracked) })
    setResult(step.pick, out)
  }

  // ---- change（§5.2、§5.4） ----
  function applyChange(step, at, localScope) {
    const op = ['set', 'add', 'push', 'put', 'remove'].find(key => has(step, key))
    const targetText = typeof step.change === 'string' && step.change.includes('@') ? renderPath(field(join(at, 'change')), localScope, { material: name => run.material(name, localScope) }) : step.change
    const segments = resolveTarget(targetText)
    const pathText = formatPath(['mvu', ...segments])
    const parentSegments = segments.slice(0, -1)
    const key = segments[segments.length - 1]
    const parent = readAt(run.working, parentSegments)
    const exists = parent !== null && typeof parent === 'object' && (Array.isArray(parent) ? typeof key === 'number' && key >= 0 && key < parent.length : has(parent, key))

    if (op === 'remove') {
      if (!exists) throw changeError('要刪的「' + pathText + '」不存在（可能已經被刪掉）')
      if (parent[key] === META_EXTENSIBLE || key === META_KEY) throw changeError('不能刪掉擴展標記')
      if (!isExtensible(run.rules, parentSegments, parent)) throw changeError(formatPath(['mvu', ...parentSegments]) + ' 不是可擴展的清單或物件，不能刪')
      const before = clone(parent[key])
      if (Array.isArray(parent)) {
        parent.splice(key, 1)
        noteRemoval(parent, key)
      }
      else delete parent[key]
      record({ op, path: pathText, segments, before, after: null })
      return
    }
    if (op === 'push' || op === 'put') {
      const container = readAt(run.working, segments)
      if (op === 'push') {
        if (!Array.isArray(container)) throw changeError(pathText + ' 不是清單，不能 push')
        if (!isExtensible(run.rules, segments, container)) throw changeError(pathText + ' 不是可擴展的清單，不能 push')
        const value = clone(render(join(at, 'push'), localScope))
        container.push(value)
        record({ op, path: pathText, segments: [...segments, container.length - 1], before: null, after: clone(value) })
        return
      }
      if (!isObject(container)) throw changeError(pathText + ' 不是物件，不能 put')
      const name = toText(render(join(at, 'put'), localScope))
      if (!name || name === META_KEY) throw changeError('put 的鍵名不能是空的或 ' + META_KEY)
      const value = clone(render(join(at, 'value'), localScope))
      const existed = has(container, name)
      if (!existed && !isExtensible(run.rules, segments, container)) throw changeError(pathText + ' 不是可擴展的物件，不能新增「' + name + '」')
      const before = existed ? clone(container[name]) : null
      if (existed) carryRemovals(container[name], value)
      container[name] = value
      record({ op, path: formatPath(['mvu', ...segments, name]), segments: [...segments, name], before, after: clone(value) })
      return
    }
    // set、add：只能改已存在的鍵
    if (!segments.length) throw changeError('change 不能整個換掉 mvu')
    if (!exists) throw changeError('「' + pathText + '」不存在；set、add 只能改已存在的鍵，新增請用 put 或 push')
    const before = parent[key]
    const rule = limitFor(run.rules, segments)
    let next
    const meter = parseMeterText(before)
    if (op === 'add') {
      const amount = render(join(at, 'add'), localScope)
      if (typeof amount !== 'number' || !Number.isFinite(amount)) throw new PjError('PJ_RULE_TYPE', 'add 要是數字，算出來是 ' + JSON.stringify(amount))
      if (meter || (rule && rule.meter)) {
        if (!meter) throw changeError(pathText + ' 要是「目前/上限」文字才能 add')
        next = authorClamp(step, meter.cur + amount) + '/' + meter.cap
      } else {
        if (typeof before !== 'number') throw new PjError('PJ_RULE_TYPE', pathText + ' 不是數字（是 ' + JSON.stringify(before) + '），不能 add；文字型的數字請先用 set 寫成數字')
        next = authorClamp(step, before + amount)
      }
    } else {
      const value = clone(render(join(at, 'set'), localScope))
      if ((meter || (rule && rule.meter)) && typeof value === 'number') {
        if (!meter) throw changeError(pathText + ' 要是「目前/上限」文字')
        next = authorClamp(step, value) + '/' + meter.cap
      } else next = typeof value === 'number' ? authorClamp(step, value) : value
    }
    const checked = enforceLimit(rule, next, pathText)
    if (checked.note) run.notes.push(checked.note)
    parent[key] = checked.value
    carryRemovals(before, checked.value)
    record({ op, path: pathText, segments, before: clone(before), after: clone(checked.value), note: checked.note })
  }

  function authorClamp(step, value) {
    if (!Array.isArray(step.clamp)) return value
    return Math.min(step.clamp[1], Math.max(step.clamp[0], value))
  }

  function record(change) {
    run.changes.push({ stage: stage.id, ...change })
  }

  function resolveTarget(text) {
    if (typeof text !== 'string' || !text.trim()) throw changeError('change 的目標算出來是空的：前面沒有選到，或那一項已經被刪掉了')
    let tree
    try { tree = parseFormula(text) } catch (error) { throw changeError('change 的目標不是路徑：' + text) }
    const base = tree.t === 'path' ? tree.base : tree
    if (base.t !== 'name' || base.name !== 'mvu') throw changeError('change 的目標一律從 mvu 開始，算出來是 ' + text)
    const segments = []
    for (const seg of tree.t === 'path' ? tree.segs : []) {
      if (seg.k === 'key') segments.push(seg.name)
      else if (seg.k === 'keyAt') segments.push(seg) // $n：走到那一層才知道是哪個鍵
      else if (seg.k === 'index' && seg.expr.t === 'lit' && (typeof seg.expr.v === 'number' || typeof seg.expr.v === 'string')) segments.push(seg.expr.v)
      else throw changeError('change 的目標只能有固定的鍵和位置（不能有 [*]、$*、**）：' + text)
    }
    let node = run.working
    for (let i = 0; i < segments.length; i++) {
      if (isObject(segments[i])) {
        const name = isObject(node) ? Object.keys(node).filter(key => key !== META_KEY)[segments[i].n] : undefined
        if (name === undefined) throw changeError('「' + text + '」的 $' + segments[i].n + ' 沒有對應的鍵')
        segments[i] = name
      }
      segments[i] = keyFor(node, segments[i])
      node = node !== null && typeof node === 'object' ? node[segments[i]] : undefined
    }
    return segments
  }

  const signal = exec(stage.steps, join(stagePath, 'steps'), stageScope, 1)
  return { results, stopped: signal === 'stop' ? run.stopped : null }
}

function changeError(message) {
  return new PjError('PJ_RULE_CHANGE_INVALID', message)
}

/** 依片段讀值；中途不存在回傳 null。 */
export function readAt(root, segments) {
  let node = root
  for (const segment of segments) {
    if (node === null || typeof node !== 'object') return null
    if (Array.isArray(node)) node = typeof segment === 'number' ? node[segment] : undefined
    else node = has(node, segment) ? node[segment] : undefined
    if (node === undefined) return null
  }
  return node
}

/** 依片段寫值（maxStep 夾回用）。 */
export function writeAt(root, segments, value) {
  const parent = readAt(root, segments.slice(0, -1))
  if (parent !== null && typeof parent === 'object') parent[segments[segments.length - 1]] = value
}
