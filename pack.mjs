// 打包成 ZIP，給 DSH「設置 › DSH Tavern › 插件 › 上传 ZIP」安裝用（架構.md §1、§7.6 M9b）。
// 先跑測試、確認 client.js 是最新的，再只放執行時需要的檔案（和 install.mjs 同一份清單）。
// 檔案放在一層 dsh-tavern-prejudge/ 裡；時間固定寫 1980-01-01、檔案照名稱排序，同一份原始碼打出來的 ZIP 完全相同。
// 用法：node pack.mjs   產出 dist/dsh-tavern-prejudge-<版本>.zip（dist/ 不進 git）

import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32, deflateRawSync } from 'node:zlib'
import { PLUGIN_NAME, RUNTIME_FILES, runChecks } from './install.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DOS_DATE = 0x21
const UTF8_NAMES = 0x800

/** 列出要放進 ZIP 的檔案：[{ path, content }]，path 用 / 分隔。點開頭的檔案（本機產生的）不放。 */
export async function packEntries(source = HERE) {
  const entries = []
  const walk = async relative => {
    const full = path.join(source, relative)
    if ((await stat(full)).isDirectory()) {
      for (const name of await readdir(full)) if (!name.startsWith('.')) await walk(relative + '/' + name)
    } else entries.push({ path: PLUGIN_NAME + '/' + relative, content: await readFile(full) })
  }
  for (const name of RUNTIME_FILES) await walk(name)
  return entries.sort((a, b) => (a.path < b.path ? -1 : 1))
}

export function zip(entries) {
  const local = [], central = []
  let offset = 0
  for (const { path: name, content } of entries) {
    const nameBytes = Buffer.from(name, 'utf8')
    const data = deflateRawSync(content, { level: 9 })
    const head = Buffer.alloc(30)
    head.writeUInt32LE(0x04034b50, 0)
    head.writeUInt16LE(20, 4)
    head.writeUInt16LE(UTF8_NAMES, 6)
    head.writeUInt16LE(8, 8)
    head.writeUInt16LE(DOS_DATE, 12)
    head.writeUInt32LE(crc32(content), 14)
    head.writeUInt32LE(data.length, 18)
    head.writeUInt32LE(content.length, 22)
    head.writeUInt16LE(nameBytes.length, 26)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50, 0)
    record.writeUInt16LE(20, 4)
    head.copy(record, 6, 4, 30)
    record.writeUInt32LE(offset, 42)
    local.push(head, nameBytes, data)
    central.push(record, nameBytes)
    offset += head.length + nameBytes.length + data.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, directory, end])
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    runChecks('打包')
    const { version } = JSON.parse(await readFile(path.join(HERE, 'package.json'), 'utf8'))
    const entries = await packEntries()
    const file = path.join(HERE, 'dist', PLUGIN_NAME + '-' + version + '.zip')
    const bytes = zip(entries)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, bytes)
    console.log('已打包：' + file + '（' + entries.length + ' 個檔案，' + Math.round(bytes.length / 1024) + ' KB）')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
