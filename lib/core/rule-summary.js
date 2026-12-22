// 規則摘要（介面.md §8.3.1）：只列從聲明算得出的東西（聲明沒有名稱、說明欄位）。
// - 狀態：ok（有效）、warn（有警告）、error（有錯誤）。
// - 每個階段：ID、類型、題數（模糊）或步數（程序，含巢狀的步驟）、有沒有 when。
// - 呼叫估算：每個沒被條件跳過的模糊階段至少 1 次（題目多、材料大時會分批，次數只會更多），
//   最慢等於判定總時限（設定 timeouts.judgeTotal），開潤飾時再加潤飾的時限。
//   題數、分批要到執行時才知道（each、動態選項），所以只寫「至少」。

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

const NESTED_KEYS = ['then', 'else', 'do']

/** 數步驟：巢狀在 then／else／do、switch 的 cases 和 default 裡的也算。 */
export function countSteps(steps) {
  if (!Array.isArray(steps)) return 0
  let count = 0
  for (const step of steps) {
    count++
    if (!isPlainObject(step)) continue
    for (const key of NESTED_KEYS) if (Array.isArray(step[key])) count += countSteps(step[key])
    if (isPlainObject(step.cases)) for (const branch of Object.values(step.cases)) count += countSteps(branch)
    if (step.switch !== undefined && Array.isArray(step.default)) count += countSteps(step.default)
  }
  return count
}

/**
 * declaration：聲明（可以是 null）；check：loadDeclaration 的結果（或 { ok, errors, warnings }）；
 * settings：合併後的設定（取潤飾開關、時限），可省。
 */
export function summarizeRules(declaration, check, settings = null) {
  if (!isPlainObject(declaration)) return null
  const stages = (Array.isArray(declaration.stages) ? declaration.stages : []).map((stage, index) => {
    const item = isPlainObject(stage) ? stage : {}
    const type = item.type === 'fuzzy' || item.type === 'program' ? item.type : null
    return {
      index,
      id: typeof item.id === 'string' ? item.id : null,
      type,
      count: type === 'fuzzy' ? (Array.isArray(item.judgments) ? item.judgments.length : 0) : type === 'program' ? countSteps(item.steps) : 0,
      hasWhen: item.when !== undefined,
    }
  })
  const fuzzy = stages.filter(stage => stage.type === 'fuzzy').length
  const polishOn = settings && settings.polish ? settings.polish.enabled === true : !!(isPlainObject(declaration.polish) && declaration.polish.enabled === true)
  const timeouts = (settings && settings.timeouts) || {}
  const judgeTotal = Number.isFinite(timeouts.judgeTotal) ? timeouts.judgeTotal : 120
  const polishTime = Number.isFinite(timeouts.polish) ? timeouts.polish : 40
  const status = !check ? 'ok' : !check.ok ? 'error' : (check.warnings || []).length ? 'warn' : 'ok'
  return {
    status,
    errors: check && check.errors ? check.errors.length : 0,
    warnings: check && check.warnings ? check.warnings.length : 0,
    stages,
    materials: isPlainObject(declaration.materials) ? Object.keys(declaration.materials).length : 0,
    polish: polishOn,
    outline: isPlainObject(declaration.outline) && typeof declaration.outline.template === 'string' ? 'custom' : 'builtin',
    breakWhen: isPlainObject(declaration.volumes) && declaration.volumes.breakWhen !== undefined,
    fuzzyCalls: fuzzy,
    slowest: fuzzy ? judgeTotal + (polishOn ? polishTime : 0) : (polishOn ? polishTime : 0),
  }
}
