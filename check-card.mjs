// 檢查整張卡（不用開 DSH、不呼叫模型、不改檔案）：規則、變量路徑、[裁定] 世界書，以及寫作模型拿不到的東西。
// 用法：node check-card.mjs <卡片.json> [--old <舊卡.json>] [--book <世界書.json>]…
//   --old   和舊卡比，列出少了、改了什麼（只列名稱）
//   --book  卡片另外綁的世界書檔，可以寫多次
// 結束碼：0 沒有錯誤；1 有錯誤；2 檔案讀不到或用法不對

import { readFile } from 'node:fs/promises'
import { checkCard, compareCards, describeCard } from './lib/core/check-card.js'

const USAGE = '用法：node check-card.mjs <卡片.json> [--old <舊卡.json>] [--book <世界書.json>]…'

async function readJson(file) {
  let text
  try { text = await readFile(file, 'utf8') } catch (error) { throw new Error('讀不到檔案：' + file) }
  if (/\.png$/i.test(file) || text.startsWith('\uFFFDPNG')) throw new Error('不支援 PNG 卡，請先匯入 DSH，再檢查工作區 cards/ 裡的 JSON：' + file)
  try { return JSON.parse(text.replace(/^\uFEFF/, '')) } catch (error) { throw new Error('不是正確的 JSON：' + file + '（' + error.message + '）') }
}

async function main(args) {
  const books = []
  let card = null
  let old = null
  for (let i = 0; i < args.length; i++) {
    const option = args[i] === '--old' || args[i] === '--book'
    if (option && !args[i + 1]) throw new Error(USAGE)
    if (args[i] === '--old') old = args[++i]
    else if (args[i] === '--book') books.push(await readJson(args[++i]))
    else if (args[i].startsWith('--') || card) throw new Error(USAGE)
    else card = args[i]
  }
  if (!card) throw new Error(USAGE)
  const json = await readJson(card)
  const result = checkCard(json, { books })
  // 舊卡也算進同一批另外綁的世界書，免得全部被當成新增
  const diff = old ? compareCards(await readJson(old), json, { beforeBooks: books, afterBooks: books }) : null
  console.log(describeCard(result, diff))
  return result.ok ? 0 : 1
}

main(process.argv.slice(2)).then(code => { process.exitCode = code }, error => { console.error(error.message); process.exitCode = 2 })
