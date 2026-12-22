// 安裝到 DSH Tavern：先跑測試、確認 client.js 是最新的，再只複製執行時需要的檔案。
// 目標：<DSH 根目錄>/profile-data/tavern/data/plugins/dsh-tavern-prejudge/
// DSH 根目錄取 DSH_HOME；沒有時從本資料夾往上三層。
// 用法：node install.mjs            安裝
//       node install.mjs --dry-run  只列出會做什麼
// 規則（架構.md §1）：不帶 .git、test、src、build.mjs；不碰 Tavern 產生的 .tavern-entry.mjs、.tavern-status.json。

import { spawnSync } from 'node:child_process'
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const PLUGIN_NAME = 'dsh-tavern-prejudge'
export const RUNTIME_FILES = ['package.json', 'index.mjs', 'client.js', 'lib', 'skills', 'README.md', 'README.zh-Hans.md', 'LICENSE']
// Tavern 自己在插件資料夾裡產生、維護的檔案，安裝時保留
export const TAVERN_OWNED = ['.tavern-entry.mjs', '.tavern-status.json', '.tavern-disabled', '.dsh-card.json']

export function pluginsDir(env = process.env, here = HERE) {
  const home = env.DSH_HOME ? path.resolve(env.DSH_HOME) : path.resolve(here, '../../..')
  return path.join(home, 'profile-data', 'tavern', 'data', 'plugins')
}

/** 把目標資料夾換成這次的執行檔：先刪掉舊的執行檔（Tavern 的檔案不動），再複製。 */
export async function install({ source = HERE, target, dryRun = false, log = console.log } = {}) {
  const parent = path.dirname(target)
  try { if (!(await stat(parent)).isDirectory()) throw new Error() }
  catch { throw new Error('找不到 DSH 插件資料夾：' + parent + '（可用 DSH_HOME 指定 DSH 根目錄）') }
  let existing = []
  try { existing = await readdir(target) } catch (error) { if (error.code !== 'ENOENT') throw error }
  const stale = existing.filter(name => !TAVERN_OWNED.includes(name))
  log((existing.length ? '更新' : '新安裝') + '：' + target)
  if (stale.length) log('  移除舊檔：' + stale.join('、'))
  log('  複製：' + RUNTIME_FILES.join('、'))
  if (dryRun) return { target, fresh: !existing.length }
  await mkdir(target, { recursive: true })
  for (const name of stale) await rm(path.join(target, name), { recursive: true, force: true })
  for (const name of RUNTIME_FILES) await cp(path.join(source, name), path.join(target, name), { recursive: true })
  return { target, fresh: !existing.length }
}

export function runChecks(action = '安裝') {
  const result = spawnSync(process.execPath, ['--test', 'test/**/*.test.mjs'], { cwd: HERE, encoding: 'utf8' })
  if (result.status !== 0) throw new Error('測試沒有通過，不' + action + '：\n' + (result.stdout + result.stderr).split('\n').filter(line => /^✖|^ℹ (pass|fail)/.test(line)).join('\n'))
  const check = spawnSync(process.execPath, ['build.mjs', '--check'], { cwd: HERE, encoding: 'utf8' })
  if (check.status !== 0) throw new Error('client.js 不是最新的，請先執行 node build.mjs：\n' + check.stdout + check.stderr)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dryRun = process.argv.includes('--dry-run')
  try {
    runChecks()
    const { fresh } = await install({ target: path.join(pluginsDir(), PLUGIN_NAME), dryRun })
    if (!dryRun) {
      console.log(fresh
        ? '完成。第一次安裝不用重啟：宿主端幾秒內載入，瀏覽器端重新整理一次頁面。'
        : '完成。改了宿主端（index.mjs、lib/）要完整重啟 DSH；只改 client.js 會自動換新。')
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
