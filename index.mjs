// 正文前裁定：宿主端入口。只做註冊，把 app 接上宿主（架構.md §2）。
// 真 host 只在這裡建立一次：createApp(createHost(ctx.tavern))。
// 聲明規格見 docs/聲明規格.md。註解裡的「設計 §」「架構.md §」「介面 §」指作者的開發文件，沒有放進公開倉庫。

import { fileURLToPath } from 'node:url'
import { createHost } from './lib/host/index.js'
import { skillDirFor } from './lib/host/skill-dir.js'
import { createApp, APP_VERSION } from './lib/app/index.js'

export const name = 'dsh-tavern-prejudge'
export const inject = { tavern: { required: true }, llm: { required: false } }

export function apply(ctx) {
  // apply 不能丟錯：丟錯會讓宿主把整個插件標成載入失敗。
  try {
    if (!ctx || !ctx.tavern || !(ctx.tavern.apiVersion >= 3)) {
      console.warn('[dsh-tavern-prejudge] 宿主插件接口版本太舊（需要第 3 版以上），不啟用')
      return
    }
    // 卡片工作台的 Skill 放在插件資料夾的 skills/（M9a）；Windows 上登記暫存副本，免得宿主監看時鎖住插件資料夾
    const skillDir = skillDirFor(fileURLToPath(new URL('./skills', import.meta.url)), {
      version: APP_VERSION, warn: text => console.warn('[dsh-tavern-prejudge] ' + text),
    })
    const app = createApp(createHost(ctx.tavern, { llm: ctx.llm || null, logger: console }), { skillDir })
    app.start().catch(error => console.error('[dsh-tavern-prejudge] 啟動失敗', error))
  } catch (error) {
    console.error('[dsh-tavern-prejudge] 載入失敗', error)
  }
}
