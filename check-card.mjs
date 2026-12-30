// 檢查整張卡（不用開 DSH、不呼叫模型、不改原檔）：規則、變量路徑、[裁定] 世界書，以及寫作模型拿不到的東西。
// 用法：node check-card.mjs <卡片.json> [--old <舊卡.json>] [--book <世界書.json>]… [--migrate <新檔.json>]
//   --old   和舊卡比，列出少了、改了什麼（只列名稱）
//   --book  卡片另外綁的世界書檔，可以寫多次
//   --migrate  把 1.2.0 以前的路徑寫法改成新寫法，另存成新檔再檢查；檔案已經存在就不寫，沒有要改的也不寫
// 結束碼：0 沒有錯誤；1 有錯誤；2 檔案讀不到或用法不對

import { readFile, writeFile } from 'node:fs/promises'
import { checkCard, compareCards, describeCard } from './lib/core/check-card.js'
import { describeMigration, migrateCard, migratedText } from './lib/core/migrate.js'

const USAGE = '用法：node check-card.mjs <卡片.json> [--old <舊卡.json>] [--book <世界書.json>]… [--migrate <新檔.json>]'

async function readSource(file) {
  let text
  try { text = await readFile(file, 'utf8') } catch (error) { throw new Error('讀不到檔案：' + file) }
  if (/\.png$/i.test(file) || text.startsWith('\uFFFDPNG')) throw new Error('不支援 PNG 卡，請先匯入 DSH，再檢查工作區 cards/ 裡的 JSON：' + file)
  const source = text.replace(/^\uFEFF/, '')
  try { return { source, json: JSON.parse(source) } } catch (error) { throw new Error('不是正確的 JSON：' + file + '（' + error.message + '）') }
}

const readJson = async file => (await readSource(file)).json

async function main(args) {
  const books = []
  let card = null
  let old = null
  let target = null
  for (let i = 0; i < args.length; i++) {
    const option = ['--old', '--book', '--migrate'].includes(args[i])
    if (option && (!args[i + 1] || args[i + 1].startsWith('--') || (args[i] === '--migrate' && target))) throw new Error(USAGE)
    if (args[i] === '--old') old = args[++i]
    else if (args[i] === '--migrate') target = args[++i]
    else if (args[i] === '--book') books.push(await readJson(args[++i]))
    else if (args[i].startsWith('--') || card) throw new Error(USAGE)
    else card = args[i]
  }
  if (!card) throw new Error(USAGE)
  const input = await readSource(card)
  let { json } = input
  if (target) {
    const migrated = migrateCard(json, { books })
    if (migrated.changes.length) {
      // wx：檔案已經存在就失敗，不會蓋掉原卡或別的檔案
      try { await writeFile(target, migratedText(input.source, migrated), { flag: 'wx' }) } catch (error) {
        throw new Error(error.code === 'EEXIST' ? '檔案已經存在，沒有寫入：' + target : error.code === 'ENOENT' ? '資料夾不存在，沒有寫入：' + target : '寫不進檔案：' + target + '（' + error.message + '）')
      }
      json = migrated.card
    }
    console.log(describeMigration(migrated))
    console.log('\n' + (migrated.changes.length ? '已另存：' + target + '（原檔沒有動）。下面是新檔的檢查結果。' : '沒有自動改的地方，不另存新檔。下面是原檔的檢查結果。') + '\n')
  }
  const result = checkCard(json, { books })
  // 舊卡也算進同一批另外綁的世界書，免得全部被當成新增
  const diff = old ? compareCards(await readJson(old), json, { beforeBooks: books, afterBooks: books }) : null
  console.log(describeCard(result, diff))
  return result.ok ? 0 : 1
}

main(process.argv.slice(2)).then(code => { process.exitCode = code }, error => { console.error(error.message); process.exitCode = 2 })
