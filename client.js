// 建置產出，不要手改。原始碼在 src/client 和 lib/core，用 node build.mjs 重建。
window.__ModuleLoader__.load({
  id: "dsh-tavern-prejudge",
  factory: (__require) => {
    const __PJ_CSS = "/* 正文前裁定的樣式（介面.md §1.1、§2.1）：類名一律 pj- 前綴，只用主題變量，不寫死顏色。\n   酒館有的變量先取酒館的、再退回 DSH 的；酒館沒有的直接取 DSH 的 --dsw-alias-*。\n   字級：標題 15、內文 13（行高 1.55）、次要 12（1.45）、標籤 11。最多一層框。容器 480px 以上用寬版（§1.7）。 */\n\n.pj-root {\n  --pj-accent: var(--dsh-tavern-accent, var(--dsw-alias-brand-primary));\n  --pj-accent-border: var(--dsh-tavern-accent-border, color-mix(in srgb, var(--pj-accent) 42%, transparent));\n  --pj-error: var(--dsh-tavern-accent-error, var(--pj-accent));\n  --pj-warn: color-mix(in srgb, var(--pj-error) 50%, var(--pj-accent));\n  --pj-ink: var(--dsh-tavern-accent-ink, var(--dsw-alias-label-primary));\n  --pj-muted: var(--dsh-tavern-accent-muted, var(--dsw-alias-label-secondary));\n  --pj-border: var(--dsw-alias-border-l2, var(--dsh-tavern-accent-hairline));\n  --pj-border-soft: color-mix(in srgb, var(--pj-border) 68%, transparent);\n  --pj-line: color-mix(in srgb, var(--pj-border) 55%, transparent);\n  --pj-surface: var(--dsh-tavern-accent-surface, var(--dsw-alias-bg-layer-1));\n  --pj-input: var(--dsw-alias-specific-input-major, var(--pj-surface));\n  --pj-soft: var(--dsh-tavern-accent-soft, color-mix(in srgb, var(--pj-accent) 12%, transparent));\n  --pj-tint: color-mix(in srgb, var(--pj-ink) 5%, transparent);\n  --pj-radius-sm: var(--dsh-tavern-radius-sm, 6px);\n  --pj-radius-md: var(--dsh-tavern-radius-md, 8px);\n  --pj-radius-lg: var(--dsh-tavern-radius-lg, 12px);\n  color: var(--pj-ink);\n  font-family: var(--dsh-tavern-font-sans, inherit);\n  font-size: 13px;\n  line-height: 1.55;\n}\n.pj-root :where(div, span, p, li, button) { min-width: 0; overflow-wrap: anywhere; }\n.pj-root, .pj-root *, .pj-root *::before, .pj-root *::after { box-sizing: border-box; }\n.pj-root p { margin: 0; }\n.pj-root ul, .pj-root ol { margin: 0; padding: 0; list-style: none; }\n\n/* ---- 顏色（§2.3） ---- */\n.pj-muted { color: var(--pj-muted); }\n.pj-tone-ok { --pj-tone: var(--pj-accent); }\n.pj-tone-accent { --pj-tone: var(--pj-accent); }\n.pj-tone-error { --pj-tone: var(--pj-error); color: var(--pj-error); }\n.pj-tone-warn { --pj-tone: var(--pj-warn); color: var(--pj-warn); }\n.pj-tone-muted { --pj-tone: var(--pj-muted); }\n\n/* ---- 按鈕補充樣式 ---- */\n.pj-btn-small { padding: 2px 8px; font-size: 13px; min-height: 28px; }\n.pj-btn-link { background: none; border: none; padding: 0 4px; color: var(--pj-accent); font-size: 13px; cursor: pointer; }\n.pj-btn-icon { padding: 2px 8px; min-width: 32px; }\n.pj-root button:focus-visible, .pj-root [role=\"option\"]:focus-visible { outline: 2px solid var(--pj-accent); outline-offset: 2px; }\n.pj-root button:disabled { opacity: .45; cursor: default; }\n\n/* ---- 標籤 ---- */\n.pj-tag {\n  display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; font-size: 11px; line-height: 1.45; white-space: nowrap;\n  color: var(--pj-tone, var(--pj-muted));\n  background: color-mix(in srgb, var(--pj-tone, var(--pj-muted)) 12%, transparent);\n}\n\n/* ---- 提示列 ---- */\n.pj-notice {\n  display: flex; align-items: center; gap: 8px; padding: 6px 8px; margin: 0; border-radius: var(--pj-radius-sm); font-size: 12px; line-height: 1.45;\n  color: var(--pj-tone, var(--pj-muted));\n  background: color-mix(in srgb, var(--pj-tone, var(--pj-muted)) 12%, transparent);\n}\n.pj-notice-text { flex: 1; }\n\n/* ---- 轉圈（酒館沒有 Spinner 時） ---- */\n.pj-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid var(--pj-line); border-top-color: var(--pj-accent); border-radius: 50%; animation: pj-spin 0.8s linear infinite; vertical-align: middle; }\n@keyframes pj-spin { to { transform: rotate(360deg); } }\n\n/* ---- 狀態外框 ---- */\n.pj-frame { padding: 12px 0; }\n.pj-frame-loading { display: flex; align-items: center; gap: 8px; color: var(--pj-muted); }\n.pj-empty { color: var(--pj-muted); padding: 16px 0; }\n\n/* ---- 折疊區塊 ---- */\n.pj-collapsible { margin: 4px 0; }\n.pj-collapsible-head {\n  display: flex; align-items: center; gap: 8px; width: 100%; padding: 4px 0; background: none; border: none; color: inherit; font: inherit; text-align: left; cursor: pointer;\n}\n.pj-collapsible-head:hover { color: var(--pj-accent); }\n.pj-collapsible-title { flex: 1; min-width: 0; }\n.pj-collapsible-info { color: var(--pj-muted); font-size: 12px; white-space: nowrap; }\n.pj-collapsible-body { padding: 2px 0 6px 12px; }\n.pj-record > .pj-collapsible > .pj-collapsible-body { padding-left: 0; }\n.pj-caret { color: var(--pj-muted); width: 12px; flex: none; font-size: 11px; }\n\n/* ---- 下拉選單（自己畫） ---- */\n.pj-dropdown { position: relative; display: inline-block; min-width: 120px; }\n/* 打開的下拉清單蓋在後面的列和區塊上面 */\n.pj-dropdown.pj-open { z-index: 30; }\n.pj-set-row:has(.pj-open), .pj-set-group:has(.pj-open), .pj-set-plugin:has(.pj-open), .pj-set-rules:has(.pj-open), .pj-set-rules:has(.pj-more-menu) { position: relative; z-index: 30; }\n.pj-dropdown-button {\n  display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 32px; padding: 4px 12px;\n  background: var(--pj-input); color: inherit; font: inherit; border: 1px solid var(--pj-border); border-radius: var(--pj-radius-md); cursor: pointer;\n}\n.pj-dropdown-button:hover { border-color: var(--pj-accent); }\n.pj-dropdown-list {\n  position: absolute; z-index: 20; top: calc(100% + 4px); left: 0; min-width: 100%; max-height: 280px; overflow-y: auto;\n  background: var(--pj-surface); border: 1px solid var(--pj-border); border-radius: var(--pj-radius-md); padding: 4px;\n  box-shadow: 0 8px 24px color-mix(in srgb, var(--pj-ink) 18%, transparent);\n}\n.pj-dropdown-item { display: flex; justify-content: space-between; gap: 12px; padding: 4px 8px; border-radius: var(--pj-radius-sm); cursor: pointer; white-space: nowrap; }\n.pj-dropdown-item.pj-active { background: var(--pj-soft); }\n.pj-dropdown-item.pj-selected { color: var(--pj-accent); }\n.pj-dropdown-hint { color: var(--pj-muted); font-size: 12px; }\n\n/* ---- 頁籤與頁內切換（§3.7，比照 STcontext 的頁籤） ---- */\n.pj-tabs { display: flex; flex-wrap: wrap; gap: 6px; padding-bottom: 8px; border-bottom: 1px solid var(--pj-border-soft); }\n.pj-segmented { display: flex; flex-wrap: wrap; gap: 6px; }\n.pj-tab, .pj-segment {\n  display: inline-flex; align-items: center; gap: 4px; min-height: 32px; padding: 4px 12px;\n  border: 1px solid transparent; border-radius: var(--pj-radius-md); background: none; color: var(--pj-muted); font: inherit; cursor: pointer;\n}\n.pj-tab:hover, .pj-segment:hover { color: var(--pj-ink); background: var(--pj-tint); }\n.pj-tab.pj-selected, .pj-segment.pj-selected { color: var(--pj-accent); background: var(--pj-soft); border-color: var(--pj-accent-border); font-weight: 600; }\n.pj-segmented-mini .pj-segment { min-height: 28px; padding: 2px 10px; font-size: 12px; }\n.pj-segment:disabled { opacity: 0.5; cursor: not-allowed; }\n.pj-tab-count { font-size: 11px; color: var(--pj-muted); }\n\n/* ---- 原文檢視、細捲軸 ---- */\n.pj-raw { margin: 4px 0; padding: 6px 8px; white-space: pre-wrap; word-break: break-word; font-size: 12px; line-height: 1.45; background: var(--pj-tint); border-radius: var(--pj-radius-sm); overflow: auto; max-height: 280px; }\n.pj-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }\n.pj-root ::-webkit-scrollbar { width: 6px; height: 6px; }\n.pj-root ::-webkit-scrollbar-thumb { background: var(--pj-line); border-radius: 3px; }\n.pj-root ::-webkit-scrollbar-track { background: transparent; }\n.pj-root [class*=\"pj-\"] { overscroll-behavior: contain; }\n@media (prefers-reduced-motion: reduce) { .pj-root *, .pj-root *::before, .pj-root *::after { animation: none !important; transition: none !important; } }\n:root[data-dsh-motion=\"reduced\"] .pj-root *, :root[data-dsh-motion=\"reduced\"] .pj-root *::before, :root[data-dsh-motion=\"reduced\"] .pj-root *::after { animation: none !important; transition: none !important; }\n\n/* ---- 卡片 ---- */\n.pj-card { border: 1px solid var(--pj-border-soft); border-radius: var(--pj-radius-lg); padding: 10px 11px; margin: 0; background: var(--pj-surface); }\n.pj-card-head { display: flex; align-items: center; gap: 8px; }\n.pj-card-head > :first-child { flex: 1; min-width: 0; }\n.pj-card-foot { display: flex; justify-content: flex-end; }\n.pj-stage-title { font-weight: 600; }\n.pj-stage-running { border-style: dashed; }\n.pj-kv { font-size: 12px; line-height: 1.45; }\n.pj-kv-key { color: var(--pj-muted); }\n\n/* ---- 事件、變量變化 ---- */\n.pj-events { display: flex; flex-direction: column; gap: 4px; }\n.pj-event { display: flex; align-items: baseline; gap: 8px; }\n.pj-event-text { flex: 1; }\n.pj-changes { display: flex; flex-direction: column; gap: 4px; font-size: 12px; line-height: 1.45; }\n.pj-change { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; }\n.pj-change-path { color: var(--pj-muted); }\n.pj-change-value { word-break: break-word; }\n.pj-changes-deferred { margin-top: 8px; }\n.pj-subhead { font-size: 12px; line-height: 1.45; font-weight: 600; color: var(--pj-muted); margin: 0 0 4px; }\n.pj-section + .pj-section { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--pj-line); }\n.pj-mask-note { font-size: 12px; color: var(--pj-muted); margin: 4px 0; }\n.pj-notes { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--pj-warn); }\n.pj-plain-list { font-size: 12px; }\n.pj-others { display: flex; flex-direction: column; gap: 4px; }\n.pj-trace { font-size: 12px; display: flex; flex-direction: column; gap: 2px; }\n\n/* ---- 摘要一行 ---- */\n.pj-summary { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }\n.pj-summary-rest { color: var(--pj-muted); font-size: 12px; }\n\n/* ---- A1 狀態一節 ---- */\n.pj-status-row { display: flex; align-items: center; gap: 8px; }\n.pj-status-mode { flex: 1; min-width: 0; }\n.pj-status-sub { font-size: 12px; line-height: 1.45; }\n\n/* ---- A2 生成進度（寬度交給宿主的停靠區，不另設；完整預覽扣掉狀態列，只有預覽區捲動） ---- */\n.pj-composer { padding: 8px 12px; border: 1px solid var(--pj-border-soft); border-radius: var(--pj-radius-lg); background: var(--pj-surface); }\n.pj-composer-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n.pj-composer-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.pj-composer-time { font-size: 12px; }\n.pj-bar { height: 4px; margin-top: 8px; border-radius: 2px; background: var(--pj-line); overflow: hidden; }\n.pj-bar-fill { height: 100%; background: var(--pj-accent); transition: width .3s ease; }\n.pj-preview { margin-top: 8px; padding-left: 8px; border-left: 2px solid var(--pj-border); white-space: pre-wrap; word-break: break-word; font-size: 13px; color: var(--pj-muted); line-height: 1.55; overflow-y: auto; }\n.pj-preview-one { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.pj-preview-three { max-height: 4.65em; }\n.pj-preview-full { max-height: calc(40vh - 64px); }\n\n/* ---- A3 本輪裁定（收合時極淡，展開後才像卡片；裡面靠小標題和細線分段） ---- */\n.pj-turn { margin: 6px 0 10px; font-size: 13px; }\n.pj-turn > .pj-collapsible, .pj-turn-settling {\n  margin: 0; padding: 6px 10px; border-radius: var(--pj-radius-md);\n  border: 1px solid color-mix(in srgb, var(--pj-border) 48%, transparent);\n  background: color-mix(in srgb, var(--pj-ink) 2.5%, transparent);\n}\n.pj-turn > .pj-collapsible.pj-open {\n  padding: 8px 10px; border-color: var(--pj-border-soft);\n  background: color-mix(in srgb, var(--pj-accent) 4%, var(--pj-surface));\n}\n.pj-turn > .pj-collapsible > .pj-collapsible-head { padding: 0; }\n.pj-turn > .pj-collapsible > .pj-collapsible-body { padding: 8px 0 0; margin-top: 6px; border-top: 1px solid var(--pj-line); }\n.pj-turn-body { display: flex; flex-direction: column; }\n.pj-turn-actions { display: flex; justify-content: flex-end; }\n.pj-fallback { display: flex; flex-direction: column; gap: 4px; }\n\n/* ---- B0 面板（自己捲動；宿主的面板容器不替插件捲） ---- */\n.pj-panel {\n  display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; padding: 10px 10px 24px;\n  overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; container-type: inline-size;\n}\n.pj-panel > * { flex: none; }\n.pj-panel-head { display: flex; flex-direction: column; gap: 2px; }\n.pj-panel-title { font-family: var(--dsh-tavern-font-display, inherit); font-size: 15px; font-weight: 700; }\n.pj-panel-body { display: flex; flex-direction: column; gap: 10px; }\n\n/* ---- B1 紀錄 › 裁定 ---- */\n.pj-records-grid { display: block; }\n.pj-turn-list { display: none; }\n.pj-turn-picker { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 0 8px; }\n.pj-turn-running { display: inline-flex; align-items: center; gap: 4px; }\n.pj-input-line { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.pj-record { display: flex; flex-direction: column; gap: 6px; }\n.pj-record-summary { margin: 0 0 4px; }\n.pj-record > .pj-collapsible { margin: 0; padding-top: 6px; border-top: 1px solid var(--pj-line); }\n.pj-record > .pj-collapsible > .pj-collapsible-head { font-weight: 600; }\n.pj-stages { display: flex; flex-direction: column; gap: 8px; padding-top: 4px; }\n.pj-turn-item {\n  display: flex; flex: none; flex-wrap: wrap; align-items: center; gap: 1px 8px; width: 100%; padding: 4px 8px; border: none; border-radius: var(--pj-radius-sm);\n  background: none; color: inherit; font: inherit; font-size: 12px; text-align: left; cursor: pointer;\n}\n.pj-turn-item:hover { background: var(--pj-soft); }\n.pj-turn-item.pj-selected { background: var(--pj-soft); color: var(--pj-accent); }\n.pj-turn-no { flex: 1; }\n.pj-turn-input:empty { display: none; }\n.pj-turn-host { flex: none; font-size: 11px; font-weight: 400; color: var(--pj-muted); }\n.pj-turn-title { display: none; align-items: baseline; gap: 8px; margin: 0 0 6px; font-weight: 600; }\n/* 第二行：玩家輸入。沒有輸入（開場白）時不佔一行 */\n.pj-turn-input { order: 1; flex: 0 0 100%; box-sizing: border-box; padding-left: 16px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--pj-muted); }\n.pj-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--pj-tone, var(--pj-muted)); }\n@container (min-width: 480px) {\n  .pj-records-grid { display: grid; grid-template-columns: minmax(140px, 32%) 1fr; gap: 12px; }\n  .pj-turn-list { display: flex; flex-direction: column; gap: 2px; max-height: 70vh; overflow-y: auto; border-right: 1px solid var(--pj-line); padding-right: 8px; }\n  .pj-records-main .pj-turn-picker { display: none; }\n  .pj-turn-title { display: flex; }\n}\n\n/* ---- B1 紀錄 › 提示詞 ---- */\n.pj-prompt { display: flex; flex-direction: column; gap: 8px; }\n.pj-prompt-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n.pj-prompt > .pj-muted { font-size: 12px; }\n.pj-tree { border-top: 1px solid var(--pj-line); padding-top: 4px; }\n.pj-tree > .pj-tree-node + .pj-tree-node { border-top: 1px solid var(--pj-line); }\n.pj-tree-leaf > .pj-collapsible-head { font-size: 12px; }\n.pj-tree-info { display: inline-flex; align-items: center; gap: 4px; color: var(--pj-muted); font-size: 12px; white-space: nowrap; }\n\n/* ---- 詳情面板（openOverlay 裡） ---- */\n.pj-overlay {\n  width: min(680px, calc(100vw - 32px)); max-height: calc(100vh - 64px); margin: 32px auto; display: flex; flex-direction: column;\n  background: var(--pj-surface); border-radius: var(--pj-radius-lg); border: 1px solid var(--pj-border-soft);\n  box-shadow: 0 16px 48px color-mix(in srgb, var(--pj-ink) 24%, transparent);\n}\n.pj-overlay-head { display: flex; align-items: center; gap: 8px; padding: 12px 16px; border-bottom: 1px solid var(--pj-line); }\n.pj-overlay-title { flex: 1; margin: 0; font-size: 15px; font-weight: 700; font-family: var(--dsh-tavern-font-display, inherit); }\n.pj-overlay-body { padding: 12px 16px; overflow-y: auto; }\n.pj-detail { display: flex; flex-direction: column; gap: 4px; }\n.pj-raw-batch { margin-bottom: 12px; }\n@media (max-width: 480px) {\n  .pj-overlay { width: 100vw; max-height: 100vh; height: 100vh; margin: 0; border-radius: 0; }\n}\n\n/* ---- 最小啟用入口 ---- */\n/* ---- 主要、危險按鈕（介面 §2.1 四級按鈕的兩級） ---- */\n.pj-btn-primary { background: var(--pj-accent); border-color: var(--pj-accent); color: var(--pj-surface); }\n.pj-btn-danger { background: var(--pj-error); border-color: var(--pj-error); color: var(--pj-surface); }\n\n/* ---- D3 確認框（§8.6.1）：小尺寸、置中 ---- */\n.pj-confirm-backdrop { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; padding: 16px; background: color-mix(in srgb, var(--pj-ink) 28%, transparent); }\n.pj-confirm {\n  width: min(420px, calc(100vw - 32px)); display: flex; flex-direction: column; gap: 10px; padding: 16px;\n  background: var(--pj-surface); border: 1px solid var(--pj-border-soft); border-radius: var(--pj-radius-lg);\n  box-shadow: 0 16px 48px color-mix(in srgb, var(--pj-ink) 24%, transparent);\n}\n.pj-confirm-title { margin: 0; font-size: 15px; font-weight: 700; font-family: var(--dsh-tavern-font-display, inherit); }\n.pj-confirm-body { color: var(--pj-muted); }\n.pj-confirm-check { display: flex; align-items: center; gap: 6px; font-size: 12px; }\n.pj-confirm-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 4px; }\n\n/* ---- 紀錄 › 前情（§8.1.2） ---- */\n.pj-volumes { display: flex; flex-direction: column; gap: 10px; }\n.pj-vol-head { display: flex; flex-direction: column; gap: 4px; }\n.pj-vol-head-row { display: flex; align-items: center; gap: 8px; justify-content: space-between; }\n.pj-vol-head .pj-muted, .pj-vol-foot { font-size: 12px; line-height: 1.45; }\n.pj-meter { position: relative; height: 6px; border-radius: 999px; background: var(--pj-tint); overflow: hidden; }\n.pj-meter-fill { height: 100%; border-radius: 999px; background: var(--pj-accent); }\n.pj-meter-mark { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--pj-border); }\n.pj-vol-tip { display: flex; flex-direction: column; gap: 2px; font-size: 12px; }\n.pj-linkish { background: none; border: none; padding: 0; text-align: left; color: var(--pj-muted); font: inherit; cursor: pointer; }\n.pj-vol-list { display: flex; flex-direction: column; border-top: 1px solid var(--pj-line); }\n.pj-vol-list > .pj-vol { border-bottom: 1px solid var(--pj-line); }\n.pj-vol-anchor > .pj-collapsible-head { color: var(--pj-accent); }\n.pj-vol-body, .pj-vol-edit { display: flex; flex-direction: column; gap: 6px; padding: 2px 0 8px 12px; }\n.pj-vol-job { display: flex; align-items: center; gap: 8px; }\n.pj-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 6px; }\n.pj-textarea {\n  width: 100%; min-height: 8em; resize: vertical; padding: 6px 8px; font: inherit; line-height: 1.55; color: var(--pj-ink);\n  background: var(--pj-input); border: 1px solid var(--pj-border); border-radius: var(--pj-radius-sm);\n}\n.pj-textarea:focus-visible { outline: 2px solid var(--pj-accent); outline-offset: 1px; }\n.pj-more { position: relative; }\n.pj-more-menu {\n  position: absolute; right: 0; top: calc(100% + 4px); z-index: 5; min-width: 160px; display: flex; flex-direction: column; padding: 4px;\n  background: var(--pj-surface); border: 1px solid var(--pj-border-soft); border-radius: var(--pj-radius-md);\n  box-shadow: 0 8px 24px color-mix(in srgb, var(--pj-ink) 18%, transparent);\n}\n.pj-more-item { background: none; border: none; padding: 6px 8px; text-align: left; font: inherit; color: var(--pj-ink); border-radius: var(--pj-radius-sm); cursor: pointer; }\n.pj-more-item:hover:not(:disabled) { background: var(--pj-tint); }\n\n/* ---- A4 卷分隔線（§8.5.4） ---- */\n.pj-divider { margin-top: 6px; }\n.pj-divider-line > .pj-collapsible-head { color: var(--pj-muted); font-size: 12px; }\n.pj-divider .pj-vol-body { font-size: 12px; }\n\n/* ---- 最小啟用入口：分卷測試門檻 ---- */\n\n/* ---- B2～B4 設定分頁（介面 §8.2、§8.3.3） ---- */\n.pj-set-page { display: flex; flex-direction: column; gap: 16px; }\n.pj-set-page-tools { display: flex; justify-content: flex-end; margin-bottom: -12px; }\n.pj-set { display: flex; flex-direction: column; gap: 8px; container-type: inline-size; }\n.pj-set-head { display: flex; flex-direction: column; gap: 2px; }\n.pj-set-title { font-weight: 600; font-family: var(--dsh-tavern-font-display, inherit); }\n.pj-set-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }\n.pj-set-tools > :first-child { flex: 1 1 160px; }\n.pj-set-mine { display: inline-flex; align-items: center; gap: 6px; color: var(--pj-muted); }\n.pj-set-saved { font-size: 12px; }\n.pj-set-group { border: 1px solid var(--pj-border-soft); border-radius: var(--pj-radius-md); background: var(--pj-surface); }\n.pj-set-group > .pj-collapsible-head { padding: 8px 10px; }\n.pj-set-group > .pj-collapsible-body { padding: 0 10px 10px; display: flex; flex-direction: column; }\n.pj-set-sub { border-top: 1px solid var(--pj-line); padding-top: 4px; }\n.pj-set-subtitle { color: var(--pj-muted); font-size: 12px; padding: 6px 0 2px; }\n.pj-set-row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px 12px; align-items: center; padding: 8px 0; border-top: 1px solid var(--pj-line); }\n.pj-set-row:first-child { border-top: 0; }\n/* 480px 以上：標籤在左、控件在右；多行文字仍是標籤在上（介面 §8.2.4） */\n@container (min-width: 480px) {\n  .pj-set-row { grid-template-columns: minmax(0, 1fr) auto; }\n  .pj-set-row.pj-set-wide { grid-template-columns: minmax(0, 1fr); }\n}\n.pj-set-row > :not(.pj-set-label):not(.pj-set-control) { grid-column: 1 / -1; }\n.pj-set-label { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }\n.pj-set-from { font-size: 12px; }\n/* 沒設、用下一層的值：淡色文字（介面 §8.2.2）。不用 opacity：它會讓這一列自成一層，下拉清單會被下一列蓋住 */\n.pj-set-inherited .pj-set-control .pj-dropdown-value, .pj-set-inherited .pj-set-control .pj-number-input, .pj-set-inherited .pj-set-preview { color: var(--pj-muted); }\n.pj-set-control { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }\n@container (min-width: 480px) { .pj-set-control { align-items: flex-end; } }\n.pj-set-wide .pj-set-control { align-items: stretch; }\n.pj-set-hint { font-size: 12px; }\n.pj-set-over { font-size: 12px; color: var(--pj-warn); }\n.pj-set-message { font-size: 12px; color: var(--pj-error); }\n.pj-set-error { box-shadow: inset 2px 0 0 var(--pj-error); padding-left: 8px; }\n.pj-set-foot { display: flex; justify-content: flex-end; }\n.pj-set-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }\n.pj-set-preview { all: unset; cursor: pointer; color: var(--pj-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; max-width: 100%; }\n.pj-set-preview:focus-visible { outline: 2px solid var(--pj-accent); outline-offset: 2px; }\n.pj-set-text { display: flex; flex-direction: column; gap: 4px; }\n.pj-input, .pj-textarea {\n  width: 100%; background: var(--pj-input); color: inherit; font: inherit;\n  border: 1px solid var(--pj-border); border-radius: var(--pj-radius-sm); padding: 4px 8px;\n}\n.pj-textarea { resize: vertical; min-height: 4.5em; line-height: 1.5; }\n.pj-input:focus-visible, .pj-textarea:focus-visible { outline: 2px solid var(--pj-accent); outline-offset: 0; }\n.pj-number { display: inline-flex; align-items: center; gap: 4px; }\n.pj-number-input { width: 7em; text-align: right; }\n.pj-switch { display: inline-flex; align-items: center; position: relative; }\n.pj-switch input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }\n.pj-switch-track { width: 32px; height: 18px; border-radius: 9px; background: var(--pj-border); position: relative; transition: background 120ms; }\n.pj-switch-track::after { content: ''; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--pj-surface); transition: transform 120ms; }\n.pj-switch input:checked + .pj-switch-track { background: var(--pj-accent); }\n.pj-switch input:checked + .pj-switch-track::after { transform: translateX(14px); }\n.pj-switch input:focus-visible + .pj-switch-track { outline: 2px solid var(--pj-accent); outline-offset: 2px; }\n.pj-set-plugins { display: flex; flex-direction: column; gap: 8px; }\n.pj-set-plugin { border: 1px solid var(--pj-line); border-radius: var(--pj-radius-sm); padding: 8px; display: flex; flex-direction: column; gap: 6px; }\n.pj-set-plugin-head { font-weight: 600; }\n.pj-set-allow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }\n.pj-set-allow > .pj-set-name { min-width: 4em; }\n.pj-set-rules { display: flex; flex-direction: column; gap: 8px; padding: 10px; border: 1px solid var(--pj-border-soft); border-radius: var(--pj-radius-md); }\n.pj-set-rules .pj-set-actions { justify-content: flex-start; }\n.pj-set-rules-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }\n.pj-set-rules.pj-faded > :not(.pj-set-passthrough):not(.pj-set-title) { color: var(--pj-muted); }\n.pj-set-passthrough { border-top: 1px solid var(--pj-line); }\n\n/* 搜尋框（介面 §3.1）：宿主的 SearchBox 不帶樣式，這裡補 */\n.pj-search {\n  display: flex; align-items: center; gap: 6px; min-width: 0;\n  background: var(--pj-input); border: 1px solid var(--pj-border); border-radius: var(--pj-radius-sm); padding: 0 8px; color: var(--pj-muted);\n}\n.pj-search:focus-within { outline: 2px solid var(--pj-accent); outline-offset: 0; }\n.pj-search-icon { flex: none; }\n.pj-search-input { flex: 1 1 auto; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--pj-ink); font: inherit; padding: 4px 0; }\n.pj-search-input::placeholder { color: var(--pj-muted); }\n.pj-search-input::-webkit-search-cancel-button { cursor: pointer; }\n\n/* B5 模板分頁 */\n.pj-tpl { display: flex; flex-direction: column; gap: 8px; }\n.pj-tpl-entry { display: flex; flex-direction: column; gap: 4px; }\n.pj-tpl-tags { display: inline-flex; gap: 4px; }\n.pj-tpl-sources { display: flex; flex-direction: column; gap: 2px; padding-top: 6px; font-size: 12px; color: var(--pj-muted); }\n.pj-tpl-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }\n.pj-tpl-full { display: flex; flex-direction: column; gap: 8px; }\n.pj-tpl-message { display: flex; flex-direction: column; gap: 4px; }\n.pj-tpl-role { font-size: 12px; font-weight: 600; color: var(--pj-muted); border-bottom: 1px solid var(--pj-line); padding-bottom: 2px; }\n.pj-set-model { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }\n\n/* ---- 規則區（介面 §8.3，M8a） ---- */\n.pj-rule-summary { display: flex; flex-direction: column; gap: 4px; }\n.pj-rule-summary p { margin: 0; }\n.pj-rule-line { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }\n.pj-rule-summary.pj-faded, .pj-rule-summary.pj-faded .pj-rule-id { color: var(--pj-muted); }\n.pj-rule-stages { list-style: none; margin: 0; padding: 0 0 0 4px; display: grid; gap: 2px; font-size: 13px; }\n.pj-rule-stages li { display: flex; align-items: baseline; gap: 8px; }\n.pj-rule-no { color: var(--pj-muted); min-width: 1.5em; text-align: right; font-variant-numeric: tabular-nums; }\n.pj-rule-id { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; min-width: 6em; }\n@media (min-width: 480px) { .pj-rule-stages { grid-template-columns: 1fr 1fr; column-gap: 16px; } }\n.pj-starter { width: min(460px, calc(100vw - 32px)); }\n.pj-starter-list { display: flex; flex-direction: column; gap: 6px; }\n.pj-starter-item { display: grid; grid-template-columns: auto auto 1fr; align-items: baseline; gap: 8px; padding: 8px 10px; border: 1px solid var(--pj-border-soft); border-radius: var(--pj-radius-md); cursor: pointer; }\n.pj-starter-item.pj-on { border-color: var(--pj-accent); background: var(--pj-soft); }\n.pj-starter-name { font-weight: 600; }\n\n/* ---- 規則編輯器（介面 §8.4，M8a） ---- */\n/* JSON 樹用 pj-jtree-*：pj-tree-* 已經是紀錄、模板、分卷摘要的「結構」檢視在用（panel.js、template.js） */\n.pj-overlay.pj-editor { width: min(1040px, calc(100vw - 32px)); height: min(86vh, 820px); }\n/* 480px 以下和其他浮層一樣全螢幕（上面這行比 .pj-overlay 具體，要另外蓋過） */\n@media (max-width: 480px) {\n  .pj-overlay.pj-editor { width: 100vw; height: 100vh; }\n}\n.pj-editor-head { display: flex; align-items: center; gap: 8px; padding: 12px 16px; border-bottom: 1px solid var(--pj-line); }\n.pj-editor-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 16px; }\n.pj-editor > .pj-notice { margin: 0 16px 6px; }\n.pj-editor-body { flex: 1 1 auto; min-height: 0; display: flex; border-top: 1px solid var(--pj-line); border-bottom: 1px solid var(--pj-line); }\n.pj-editor-left { flex: 0 0 55%; min-width: 0; display: flex; }\n.pj-editor-split { flex: none; width: 6px; cursor: col-resize; background: var(--pj-line); }\n.pj-editor-split:hover { background: var(--pj-accent-border); }\n.pj-editor-right { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; }\n.pj-editor-single { flex-direction: column; }\n.pj-editor-source { flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; flex-direction: column; }\n.pj-editor-code { flex: 1 1 auto; min-height: 0; display: flex; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; line-height: 20px; }\n.pj-editor-gutter { flex: none; overflow: hidden; padding: 8px 0; min-width: 3.5em; text-align: right; color: var(--pj-muted); background: var(--pj-tint); user-select: none; }\n.pj-editor-ln { height: 20px; padding: 0 8px; font-variant-numeric: tabular-nums; white-space: nowrap; }\n.pj-editor-ln.pj-tone-error { background: color-mix(in srgb, var(--pj-error) 16%, transparent); }\n.pj-editor-ln.pj-tone-warn { background: color-mix(in srgb, var(--pj-warn) 14%, transparent); }\n.pj-editor-text { flex: 1 1 auto; min-width: 0; resize: none; margin: 0; padding: 8px; border: 0; outline: 0; background: var(--pj-input); color: var(--pj-ink); font: inherit; line-height: 20px; white-space: pre; overflow: auto; tab-size: 2; }\n.pj-editor-tabs { display: flex; align-items: center; gap: 2px; padding: 6px 8px 0; border-bottom: 1px solid var(--pj-line); flex-wrap: wrap; }\n.pj-editor-tabs > .pj-btn { margin-left: auto; margin-bottom: 4px; }\n.pj-editor-tab { background: none; border: 0; border-bottom: 2px solid transparent; padding: 6px 10px; color: var(--pj-muted); font: inherit; font-size: 13px; cursor: pointer; }\n.pj-editor-tab.pj-on { color: var(--pj-ink); border-bottom-color: var(--pj-accent); }\n.pj-editor-tab:disabled { cursor: default; opacity: 1; color: color-mix(in srgb, var(--pj-muted) 60%, transparent); }\n.pj-editor-pane { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 8px 12px; }\n.pj-editor-status { display: flex; align-items: center; gap: 16px; padding: 6px 16px; font-size: 12px; }\n.pj-editor-counts { font-variant-numeric: tabular-nums; }\n.pj-editor-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 8px 16px; border-top: 1px solid var(--pj-line); background: var(--pj-surface); }\n.pj-editor-narrow { width: 100vw; height: 100vh; max-height: 100vh; margin: 0; border-radius: 0; }\n.pj-jtree { display: flex; flex-direction: column; gap: 6px; }\n.pj-jtree-search { border: 1px solid var(--pj-border); border-radius: var(--pj-radius-md); padding: 4px 8px; background: var(--pj-input); }\n.pj-jtree-list { list-style: none; margin: 0; padding: 0; }\n.pj-jtree-row { display: flex; align-items: center; gap: 2px; min-height: 22px; }\n.pj-jtree-caret { flex: none; width: 16px; background: none; border: 0; padding: 0; color: var(--pj-muted); font-size: 11px; cursor: pointer; }\n.pj-jtree-node { display: flex; align-items: baseline; gap: 4px; min-width: 0; background: none; border: 0; padding: 1px 4px; border-radius: var(--pj-radius-sm); color: inherit; font: inherit; font-size: 13px; text-align: left; cursor: pointer; }\n.pj-jtree-node:hover { background: var(--pj-tint); }\n.pj-jtree-key { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }\n.pj-jtree-value { color: var(--pj-muted); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.pj-jtree-row.pj-tone-error .pj-jtree-key { color: var(--pj-error); }\n.pj-jtree-row.pj-tone-warn .pj-jtree-key { color: var(--pj-warn); }\n.pj-problems { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }\n.pj-problem-btn { width: 100%; display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; background: none; border: 0; border-radius: var(--pj-radius-sm); padding: 6px 8px; color: inherit; font: inherit; text-align: left; cursor: pointer; }\n.pj-problem-btn:hover { background: var(--pj-tint); }\n.pj-problem-path { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: var(--pj-tone); }\n.pj-problem-msg { grid-column: 1; color: var(--pj-ink); font-size: 13px; }\n.pj-problem-line { grid-column: 2; grid-row: 1 / span 2; align-self: center; font-size: 12px; }\n\n/* ---- 預覽、試跑（介面 §8.4.2、§8.4.3，M8b） ---- */\n.pj-editor-keep[hidden] { display: none; }\n.pj-editor-keep { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }\n.pj-tryrun { display: flex; flex-direction: column; gap: 8px; }\n.pj-tryrun-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }\n.pj-tryrun-head { justify-content: space-between; font-weight: 600; margin: 0; }\n.pj-tryrun-label { font-size: 13px; color: var(--pj-muted); }\n.pj-tryrun-form { display: flex; flex-direction: column; gap: 8px; }\n.pj-tryrun-box { border: 1px solid var(--pj-line); border-radius: var(--pj-radius-md); padding: 8px 10px; background: var(--pj-tint); }\n.pj-tryrun-actions { justify-content: flex-end; }\n.pj-tryrun-dice { display: flex; flex-direction: column; gap: 4px; }\n.pj-tryrun-dicerow { display: grid; grid-template-columns: minmax(0, 1fr) 8em; align-items: center; gap: 4px 8px; font-size: 12px; }\n.pj-tryrun-dicerow > .pj-muted, .pj-tryrun-dicerow > :first-child { grid-column: 1 / -1; }\n.pj-tryrun-num { width: 8em; max-width: 100%; }\n.pj-tryrun-questions { display: flex; flex-direction: column; gap: 8px; }\n.pj-tryrun-question p { margin: 4px 0; }\n.pj-tryrun-checks, .pj-tryrun-radios { display: flex; flex-wrap: wrap; gap: 6px 14px; }\n.pj-tryrun-rows { display: flex; flex-direction: column; gap: 6px; }\n.pj-tryrun-listrow { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; padding: 6px; border: 1px solid var(--pj-line); border-radius: var(--pj-radius-sm); }\n.pj-tryrun-field { display: flex; flex-direction: column; gap: 2px; min-width: 8em; flex: 1 1 8em; }\n.pj-tryrun-result { display: flex; flex-direction: column; gap: 8px; }\n.pj-check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer; }\n.pj-check input { accent-color: var(--pj-accent); margin: 0; }\n\n/* ---- 勾選框、單選鈕自己畫（介面 §1.2，M9b）：仍是原生元素，鍵盤和讀屏照常，只換外觀；開關（pj-switch）另外畫 ---- */\n.pj-root input:is([type='checkbox'], [type='radio']):not(.pj-switch input) {\n  appearance: none; flex: none; width: 16px; height: 16px; margin: 0; display: inline-grid; place-content: center; cursor: pointer;\n  background: var(--pj-input); border: 1px solid var(--pj-border); border-radius: 4px;\n}\n.pj-root input[type='radio']:not(.pj-switch input) { border-radius: 50%; }\n.pj-root input:is([type='checkbox'], [type='radio']):not(.pj-switch input):checked { background: var(--pj-accent); border-color: var(--pj-accent); }\n.pj-root input[type='checkbox']:not(.pj-switch input):checked::before { content: ''; width: 9px; height: 5px; border: solid var(--pj-surface); border-width: 0 0 2px 2px; transform: translateY(-1px) rotate(-45deg); }\n.pj-root input[type='radio']:not(.pj-switch input):checked::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--pj-surface); }\n.pj-root input:is([type='checkbox'], [type='radio']):focus-visible { outline: 2px solid var(--pj-accent); outline-offset: 2px; }\n\n/* ---- 觸控裝置（介面 §1.7，M9b）：放在最後，蓋過上面的尺寸；滑鼠操作的畫面不變 ---- */\n@media (pointer: coarse) {\n  /* 可點範圍至少 40px */\n  .pj-root :is(.pj-btn, .pj-btn-link, .pj-tab, .pj-segment, .pj-dropdown-button, .pj-dropdown-item, .pj-collapsible-head, .pj-turn-item, .pj-editor-tab, .pj-editor-counts, .pj-problem-btn, .pj-more-item, .pj-check, .pj-set-preview, .pj-jtree-row, .pj-jtree-node) { min-height: 40px; }\n  .pj-root :is(.pj-btn, .pj-segment, .pj-tab, .pj-btn-icon) { min-width: 40px; }\n  .pj-root .pj-jtree-caret { width: 40px; min-height: 40px; }\n  .pj-root :is(.pj-jtree-node, .pj-check, .pj-set-preview) { align-items: center; }\n  .pj-root .pj-set-preview { line-height: 40px; }\n  /* 開關看起來一樣大，只把可點範圍往外擴 */\n  .pj-root .pj-switch input { inset: -11px -4px; width: 40px; height: 40px; }\n  /* 輸入框 16px：小於 16px 時手機瀏覽器點進去會自動放大整頁 */\n  .pj-root :is(.pj-input, .pj-textarea, .pj-search-input, .pj-editor-code) { font-size: 16px; }\n  .pj-root :is(.pj-input, .pj-search-input) { min-height: 40px; }\n}\n/* 全螢幕浮層改用 dvh：手機網址列收放時，底部按鈕才不會被擋住 */\n@media (max-width: 480px) {\n  .pj-overlay, .pj-overlay.pj-editor { height: 100dvh; max-height: 100dvh; }\n}\n.pj-overlay.pj-editor-narrow { height: 100dvh; max-height: 100dvh; }\n"
    // ---- src/client/plugin-id.js ----
    const __m_src_client_plugin_id = (() => {
      // 插件 ID：必須和 package.json 的 name 一致。
      const PLUGIN_ID = 'dsh-tavern-prejudge'

      return { PLUGIN_ID }
    })()
    // ---- src/client/strings-hans.js ----
    const __m_src_client_strings_hans = (() => {
      // 介面文字的簡體版（介面.md §1.8）：用詞照 DSH（設定→设置、呼叫→调用、快取→缓存、潤飾→润色…）。
      // 鍵和 {名稱} 要和 strings.js 完全一樣，由 test/core/hans.test.mjs 檢查；改了繁體的句子，這裡也要一起改。

      const STRINGS_HANS = {
        'plugin.title': '正文前裁定',

        // 狀態一行（A1、面板頂端）
        'mode.active': '● 裁定中 · 卡片规则',
        'mode.activeCopy': '● 裁定中 · 本局改版规则',
        'mode.passthrough.none': '○ 直通（卡片没有声明）',
        'mode.passthrough.error': '○ 直通（声明有错）',
        'mode.passthrough.newer': '○ 直通（需要更新插件）',
        'mode.passthrough.manual': '○ 直通（本局手动）',
        'mode.warnings': ' · {n} 个警告',
        'mode.missed': '⚠ 上一轮没经过本插件',
        'damper.alert': '⚠ 叙事阻尼器开着',
        'damper.hint': '这张卡由本插件裁定，阻尼器在本插件下不会影响正文，但每轮仍会调用一次模型、照样扣费，建议到「插件 › 叙事阻尼器」关掉。本插件不会自动关它。',
        'mode.missedHint': '上一轮正文不是本插件写的，可能被其他插件或本局生成设置接管。下一轮正常经过本插件时，这条提醒会自己消失。',
        'mode.notDefault': '本插件目前不是默认正文生成器',
        'status.openPanel': '面板 ›',
        'status.generating': '生成中：阶段 {done}/{count}',
        'status.generatingWrite': '生成中：写作',
        'status.generatingThink': '生成中：模型思考中',
        'status.generatingPrepare': '生成中：准备材料',
        'status.generatingPolish': '生成中：润色大纲',
        'status.last': '上一轮：{summary}',
        'status.lastNone': '上一轮没有裁定记录',

        // 摘要
        'summary.normal': '正常',
        'summary.reused': '沿用',
        'summary.fallback': 'fallback',
        'summary.passthrough': '直通',
        'summary.running': '裁定中',
        'summary.events': '{n} 个事件',
        'summary.changes': '改了 {n} 个变量',
        'summary.stages': '{n} 个阶段',
        'summary.calls': '调用 {n} 次',
        'summary.seconds': '{n} 秒',
        'summary.rejudge': '第 {n} 次裁定',
        'summary.settling': '变量结算中',

        // A2
        'progress.preparing': '◐ 准备材料中…',
        'progress.ruling': '◐ 裁定中 · 阶段 {index}/{count}：{name}',
        'progress.rulingType.fuzzy': '模糊',
        'progress.rulingType.program': '程序',
        'progress.batch': '第 {no} 批',
        'progress.polish': '◐ 润色大纲中…',
        'progress.writing': '✎ 写作中 · 已写 {chars} 字',
        'progress.thinking': '✎ 模型思考中…（思考完才开始写正文）',
        'progress.seconds': '{n} 秒',
        'progress.view': '预览高度',
        'progress.view.one': '一行',
        'progress.view.three': '三行',
        'progress.view.full': '完整',

        // A5
        'action.rejudge': '重新裁定',

        // A3
        'turn.title': '本轮裁定',
        'turn.detail': '详细 ›',
        'turn.changes': '变量变化',
        'turn.events': '事件',

        // 事件
        'need.must': '必须',
        'need.may': '可略过',
        'need.never': '禁止',
        'need.end': '停止点',

        // 變量變化
        'change.new': '（新增）',
        'change.delete': '（删除）',
        'change.transient': '（新增又删除）',
        'change.push': '（加一项）',
        'change.reverted': '已改回（书记改成 {value}）',
        'change.revertedOnly': '书记改了，已改回',
        'change.rejected': '被拒绝',
        'change.deferred': '{turn}补上',
        'change.none': '这一轮没有改动变量',
        'change.empty': '（空）',

        // fallback
        'fallback.title': '裁定出错，已改走自然续写',
        'fallback.where': '出错位置：{where}',
        'fallback.code': '错误：{code} {message}',

        // 遮蔽
        'mask.note': '已遮住，可在设置里打开',

        // 面板
        'panel.tab.records': '记录',
        'panel.section.ruling': '裁定',
        'panel.section.prompt': '提示词',
        'panel.notFound': '找不到这一轮（DSH 第 {turn} 号，可能已回退）',

        // 紀錄 › 裁定
        'records.prev': '上一轮',
        'records.next': '下一轮',
        'records.latest': '回到最新',
        'turn.floor': '第 {floor} 轮',
        'turn.host': 'DSH 第 {turn} 号',
        'turn.floorRange': '第 {from}～{to} 轮',
        'turn.hostRange': 'DSH 第 {from}～{to} 号',
        'records.more': '加载更早',
        'records.loadingMore': '加载中…',
        'records.turnRunning': '生成中的这一轮',
        'records.empty': '这局还没有裁定记录。送出第一轮后，这里会显示每轮怎么判的。',
        'records.none.passthrough': '这一轮没有裁定（直通，或由酒馆原生生成器写的）。',
        'records.none.gone': '这一轮已不在剧情里（可能已回退），记录已作废。',
        'records.none.waiting': '这一轮还在结算或等待补写，稍后就会出现记录。',
        'records.error': '读不到{turn}的记录',
        'records.loadError': '读不到记录',
        'records.events': '事件（{n}）',
        'records.stages': '阶段（{n}）',
        'records.outline': '大纲',
        'records.suggestion': '写作建议',
        'records.changes': '变量变化（{n}）',
        'records.frontstage': '写作用的材料',
        'records.notes': '提醒（{n}）',
        'records.noEvents': '这一轮没有事件',
        'records.input': '「{input}」',
        'records.noInput': '（没有玩家输入）',
        'records.runningHint': '裁定中，已完成的阶段会一个个出现；事件和大纲裁定完才有。',
        'records.writingHint': '裁定完成，正在写正文；结算后会换成完整记录。',
        'records.stageSkipped': '没有执行（{why}）',
        'records.skip.when': '条件不成立',
        'records.skip.stopped': '前面停止了',
        'records.stageFailed': '在这个阶段出错',
        'records.stageRunning': '进行中',
        'records.type.fuzzy': '模糊',
        'records.type.program': '程序',
        'records.usedDefault': '（使用默认答案）',
        'records.deferredTo': '这一轮的变量变化顺延到{turn}才写进去。',

        // 階段詳情
        'detail.close': '关闭',
        'detail.stage': '阶段 {index}：{name}（{type}）',
        'detail.answer': '答案：{value}',
        'detail.reason': '理由：{value}',
        'detail.problem': '用了默认答案：{value}',
        'detail.batch': '第 {no} 批 · 模型 {model}',
        'detail.prompt': '题目原文（第 {no} 批）',
        'detail.raw': '模型原始回复',
        'detail.rawOnlyLatest': '模型原始回复只保留最新一轮。',
        'detail.rawAttempt': '第 {n} 次 · {ms} 毫秒',
        'detail.rawError': '失败：{error}',
        'detail.trace': '执行的步骤（{n}）',
        'detail.results': '设置的值',
        'detail.rolls': '掷骰和抽选',
        'detail.pick': '🎴 {from} → {result}',
        'detail.picked': '{name}（第 {no} 个）',
        'detail.pickNone': '没有抽到',
        'detail.pool': '候选 {n} 个',
        'detail.pickSecret': '（暗抽）',
        'detail.changes': '改了哪些值',
        'detail.noChanges': '这个阶段没有改值',
        'detail.roll': '🎲 {dice} = {total}',
        'detail.versus': '，难度 {dc}：',
        'detail.check': '{tone}（差 {margin}）',
        'detail.crit': '，掷出 {face}',
        'detail.dropped': '没采用',
        'grade.great': '大成功',
        'grade.good': '成功',
        'grade.mixed': '勉强成功',
        'grade.bad': '失败',
        'grade.terrible': '惨败',
        'detail.secret': '（暗骰）',

        // 紀錄 › 提示詞
        'prompt.request': '请求',
        'prompt.total': '合计 {chars} 字',
        'prompt.empty': '还没有送出过请求。重启 DSH 后，要等下一轮生成才会有。',
        'prompt.generating': '生成中，送出后更新',
        'prompt.passthrough': '直通轮没有裁定和润色请求',
        'prompt.reused': '这一轮沿用之前的裁定，没有送出判定和润色请求',
        'prompt.noPreset': '没有绑定酒馆预设，只用插件写作规范',
        'prompt.cached': '缓存 ✓',
        'prompt.uncached': '每轮重算',
        'prompt.chars': '{n} 字',
        'prompt.region': '区段原文',
        'prompt.ago': '{n} 分钟前',
        'prompt.justNow': '刚刚',
        'prompt.others': '其他插件的内容',
        'prompt.others.included': '已带入 · {chars} 字',
        'prompt.others.preset': '放在预设区',
        'prompt.others.blocked': '被挡下 · {from}',
        'prompt.others.default': '默认不放行',
        'prompt.others.inOutline': '卡片的大纲里另外有它的内容',
        'prompt.others.none': '这一轮没有送内容',
        'prompt.others.unread.normal': '没有带入：这一轮对不上 DSH 准备的内容',
        'prompt.others.unread.missing': '没有带入：重新生成时找不到这一轮原本的内容（例如刚回退过）',
        'prompt.others.unread.input': '没有带入：找到的内容和这一轮的输入对不上（例如改过输入）',
        'prompt.others.unread.error': '没有带入：向 DSH 读取时出错',
        'prompt.others.pending.writer.allow': '已改成放行，下一次生成才会应用',
        'prompt.others.pending.writer.block': '已改成屏蔽，下一次生成才会应用',
        'prompt.others.pending.polish.allow': '已改成放行，重新裁定或写下一轮才会应用',
        'prompt.others.pending.polish.block': '已改成屏蔽，重新裁定或写下一轮才会应用',
        'prompt.others.howto': '要放行，请到「本局」页的「外部插件」改成放行。没有被卡片或本局挡下的，也可以在「插件」页改，每一局都会放行。',

        // 紀錄 › 前情、A4（介面 §8.1.2、§8.5.4）
        'panel.section.volumes': '前情',
        'vol.window': '原文窗口：{range} · 约 {tokens} tokens',
        'vol.windowEmpty': '原文窗口：还没有写完的轮',
        'vol.untilLow': '距下次可切卷还差约 {n} tokens',
        'vol.betweenLowHigh': '可以切卷了：等段落结束（卡片的断点），最晚再约 {n} tokens 一定切',
        'vol.overHigh': '已到上限：下一轮结算完会切卷',
        'vol.tip': '建议把酒馆的自动压缩设成手动，历史压缩交给本插件',
        'vol.tipDetail': '酒馆自己的自动压缩（按轮数或百分比）会在后台另外压一份本插件读不到的摘要，重复花额度。到酒馆的「生成设置 › 上下文压缩」改成手动；书记、舞台成员自己的压缩不受影响。插件读不到这个设置，所以这行提示一直都在。',
        'vol.overviewTitle': '《前情总览》 · {tokens} tokens · 涵盖{range}',
        'vol.volumeTitle': '第 {no} 卷 · {range} · {tokens} tokens',
        'vol.edited': '已手动修改',
        'vol.editing': '编辑中',
        'vol.edit': '编辑',
        'vol.copy': '复制',
        'vol.edit.tokens': '约 {n} tokens（原本 {before}）',
        'vol.edit.cacheNote': '保存后，下一轮送出时从「③ 前情」开始的缓存会失效，那一轮的费用会比平常高。',
        'vol.edit.busy': '正在整理摘要，稍后再改',
        'vol.milestones': '里程碑与伏笔',
        'vol.context': '剧情脉络',
        'vol.empty': '原文还不到 {low} tokens，还没有分卷。',
        'vol.inactive': '这局不是用本插件写的，没有分卷。',
        'vol.newer': '前情摘要来自较新版的本插件，这一版不读，请更新插件。',
        'vol.stopped': '摘要连续 {n} 轮失败，已停止自动重试，原文窗口暂时加长（最多到上限的 1.375 倍）。最后一次：{message}',
        'vol.failed': '上一次摘要失败（连续 {n} 次），下一轮结算完会再试：{message}',
        'vol.dropped': '原文窗口超过上限：{range}没有摘要，已不在提示词里。',
        'vol.retry': '重新生成摘要',
        'vol.job.cut': '正在压缩第 {no} 卷…',
        'vol.job.merge': '正在整理《前情总览》…',
        'vol.job.regenerate': '正在重新生成第 {no} 卷…',
        'vol.total': '摘要总量：{tokens} / {max} tokens · {n} / {maxVolumes} 卷',
        'vol.regen.menu': '重新生成最新一卷',
        'vol.regen.title': '重新生成第 {no} 卷摘要？',
        'vol.regen.body': '会调用摘要模型（花额度），并盖掉这一卷的手动修改。',
        'vol.regen.go': '重新生成',
        'vol.divider': '── 第 {no} 卷结束 · {range} ──',
        'vol.dividerSummary': '摘要',
        'vol.openInPanel': '在面板中查看',

        // 設定分頁（B2～B4，介面 §8.2、§8.3.3）
        'plugin.summary': '依卡片声明在写正文前完成判定，再交给写作模型。',
        'panel.tab.template': '模板',
        'tpl.request': '请求',
        'tpl.view': '查看',
        'tpl.full': '完整',
        'tpl.tree': '结构',
        'tpl.copyAll': '复制全部',
        'tpl.writer': '写作',
        'tpl.judge': '判定',
        'tpl.polish': '润色',
        'tpl.summary': '分卷摘要',
        'tpl.intro': '这一局目前生效的模板；〔 〕是每轮才填入的数据。',
        'tpl.introPassthrough': '这一局目前是直通，写作照直通的样子组；〔 〕是每轮才填入的数据。',
        'tpl.from': '来自 {layer} · 改',
        'panel.tab.game': '本局',
        'panel.tab.card': '卡片',
        'panel.tab.plugin': '插件',
        'set.title.game': '本局设置',
        'set.title.card': '卡片设置',
        'set.title.user': '插件设置',
        'set.intro.game': '只影响这一局，优先于卡片和插件设置。',
        'set.intro.card': '写进卡库里这张卡的工作版，用这张卡的每一局都会用到（本局有设置的除外）。',
        'set.intro.user': '所有游戏的默认值；卡片和本局有设置时以它们为准。',
        'set.outside': '进入一局游戏后才能设置这一层。',
        'set.search': '搜索设置',
        'set.mine': '只看这一层设过的',
        'set.mineEmpty': '这一层还没有设置任何项目，全部跟随下一层',
        'set.searchEmpty': '没有符合的设置。',
        'set.from': '来自 {layer}',
        'set.overridden': '{layer}已改成{value}，这里的值在这局不生效。',
        'set.goto': '前往{layer}',
        'set.clear': '清除这一层',
        'set.count': '{layer}设了 {n} 项',
        'set.advanced': '高级',
        'set.saved': '已保存',
        'set.busy': '这一轮正在生成，修改从下一轮开始生效',
        'set.readOnly': '设置数据读取有问题，暂时不能修改；用的是内置值。',
        'set.cardChanged': '卡片刚被改过',
        'set.fieldChanged': '这一栏刚在别处改过，你填的还没存。要换成你填的内容就按「重试」。',
        'set.reload': '重新读取',
        'set.on': '开',
        'set.off': '关',
        'set.minus': '减少',
        'set.plus': '增加',
        'set.range': '范围 {min}～{max}',
        'set.language.auto': '自动',
        'set.language.hant': '繁體',
        'set.language.hans': '简体',
        'set.chars': '约 {n} 字',
        'set.cache.system': '改这里会让 system 的缓存失效',
        'set.cache.lead': '改这里会让 ①② 和之后的缓存失效',
        'set.cache.prologue': '改这里会让前情和之后的缓存失效',
        'set.model.followBackground': '跟随后台模型',
        'set.model.followForeground': '跟随前台模型',
        'set.model.current': '（目前：{model}）',
        'set.model.missing': '已不在清单中',
        'set.model.outside': '进入游戏后才能选模型',
        'set.effort.label': '{name}的推理强度',
        'set.effort.default': '模型默认',
        'set.effort.follow': '跟着上面的模型',
        'set.effort.recommended': '推荐',
        'set.effort.none': '这个模型不能调推理强度',
        'set.effort.unavailable': '这个 DSH 版本没提供推理强度清单',
        'set.effort.error': '读取推理强度失败：{message}',
        'set.preset.none': '这局没有绑定酒馆预设',
        'set.preset.bound': '预设条目　绑定的预设：「{name}」。开关只影响本插件的写作请求，不改预设本身。',
        'set.preset.ejs': '已略过：含 EJS',
        'set.preset.volatile': '内容每轮会变，每轮都会打断缓存',
        'set.sections.none': '上面是一直列出的已知插件；其他插件还没检测到（重启后要先玩一轮才列得出来）。',
        'set.sections.found': '上面是一直列出的已知插件；另外检测到 {n} 个插件有段落。',
        'set.sections.writer': '写作',
        'set.sections.polish': '润色',
        'set.sections.judge': '判定',
        'set.sections.follow': '跟随',
        'set.sections.allow': '放行',
        'set.sections.block': '屏蔽',
        'set.sections.placement': '放在',
        'set.sections.external': '外部段落区',
        'set.sections.preset': '预设区',
        'set.sections.applied': '已保存。写作在下一次生成时应用（重新生成也算）；判定和润色要重新裁定或写下一轮。「记录 › 提示词」显示的仍是上一次送出的内容。',
        'set.sections.playerBlock': '你屏蔽了「判定」，作者的材料{names}用到它，用到这些材料的题目会少一份材料',
        'set.limits.warning': '调高会让一轮更久、更花额度，大纲也可能长到写不完；调低可能让原本正常的卡出错。作者在调高的设置下写的卡，分享后在默认设置下可能跑不动。',
        'set.limits.adjusted': '已调整',
        'set.history.order': '三个数字要符合：保留原文 < 防抖下限 < 强制上限。',
        'set.card.noDeclaration': '这张卡没有裁定声明，卡片层的设置要写在声明里；可以先在上面创建规则。',
        'set.card.notLibrary': '读不到卡库里这张卡（可能已删除），卡片设置暂时不能修改。',
        'set.card.unused': '卡片的声明有错，这一局没有采用卡片设置；修好声明后才会生效。',
        'set.card.write': '卡片设置写回卡库的工作版，用这张卡的其他局下一轮也会用到。',
        'set.rules.gameTitle': '本局规则',
        'set.rules.cardTitle': '卡片规则',
        'set.rules.copyInUse': '这一局用的是本局副本，卡片规则的改动不会影响这一局。',
        'set.rules.noDeclaration': '没有声明',
        'set.rules.ok': '规则有效',
        'set.rules.errors': '{n} 个错误',
        'set.rules.warnings': ' · {n} 个警告',
        'set.rules.more': '另外还有 {n} 项没列出',
        'set.copy.followCard': '跟着卡片。',
        'set.copy.hint': '改写本局规则会复制卡片目前的规则给这一局用，卡片之后改版也不影响这一局。只复制规则，不复制卡片设置。',
        'set.copy.create': '改写本局规则',
        'set.copy.created': '已创建本局副本。',
        'set.copy.noCard': '规则来源：卡片没有声明',
        'set.copy.source': '本局副本 · {turn}创建',
        'set.copy.stale': '创建副本后卡片规则改过了',
        'set.copy.rebuild': '用卡片最新版重建',
        'set.copy.rebuildTitle': '用卡片最新版重建本局副本？',
        'set.copy.rebuildBody': '目前的本局副本会被卡片最新的规则取代，从下一轮开始生效。',
        'set.copy.rebuilt': '已用卡片最新版重建。',
        'set.copy.restore': '还原为跟着卡片',
        'set.copy.restoreTitle': '删除本局副本？',
        'set.copy.restoreBody': '这一局之后改回跟随卡片的规则，本局副本会删掉，不能恢复。',
        'set.copy.restored': '已还原为跟着卡片。',
        'set.copy.json': '复制 JSON',
        'set.copy.copied': '已复制到剪贴板。',
        'diag.copy': '复制诊断信息',
        'diag.copied': '已复制诊断信息（插件与宿主接口版本、这局最近 200 条事件；不含正文、提示词、玩家输入）。反馈问题时贴给作者即可。',
        'set.copy.noClipboard': '这个浏览器不能写入剪贴板。',
        'set.passthrough': '直通模式（这局暂停裁定）',
        'set.defaults.unavailable': '无法使用：{reason}',
        'set.defaults.regexOn': '宿主正则已开启。',
        'set.defaults.regexOff': '宿主正则已关闭。',
        'set.defaults.title': '正文由谁写',
        'set.defaults.plugin': '本插件',
        'set.defaults.native': '酒馆原生',
        'set.defaults.note': '选「本插件」时，先依卡片声明裁定，再写正文；卡片没有声明时直接写。',

        // 共用
        'rules.status.ok': '有效',
        'rules.status.warn': '有警告',
        'rules.status.error': '有错误',
        'rules.status.errorHint': '本卡暂时以直通模式运行',
        'rules.status.warnCount': '{n} 个警告',
        'rules.counts': '{stages} 个阶段 · {materials} 份材料 · 润色{polish}',
        'rules.polishOn': '开',
        'rules.polishOff': '关',
        'rules.estimate': '预估每轮至少 {n} 次模糊调用，最慢约 {s} 秒',
        'rules.estimateNone': '没有模糊阶段，不调用判定模型',
        'rules.type.fuzzy': '模糊',
        'rules.type.program': '程序',
        'rules.type.unknown': '类型不明',
        'rules.count.fuzzy': '{n} 题',
        'rules.count.program': '{n} 步',
        'rules.when': '有条件',
        'rules.outline': '大纲：{outline} · 分卷断点：{breakWhen}',
        'rules.outline.builtin': '默认模板',
        'rules.outline.custom': '自定义模板',
        'rules.noStages': '还没有任何阶段',
        'rules.busy': '这一轮正在生成，修改从下一轮开始生效。',
        'rules.edit.card': '编辑卡片规则',
        'rules.edit.game': '编辑本局规则',
        'rules.tryrun': '试跑',
        'rules.json': '复制 JSON',
        'rules.delete': '删除卡片规则',
        'rules.deleteTitle': '删除这张卡的裁定规则？',
        'rules.deleteBody': '卡片页下面的设置也会一起删掉。这张卡之后改走直通；可以用酒馆的「恢复人物卡」还原成导入时的版本。',
        'rules.deleted': '已删除卡片规则，之后改走直通。',
        'rules.create': '创建规则',
        'rules.createGame': '创建本局规则',
        'rules.createGameHint': '只用在这一局，不改卡片',
        'rules.noDeclaration': '这张卡没有裁定声明，目前以直通模式运行。',
        'rules.workbenchHint': '也可以在 DSH 的卡片工作台请 Agent 帮你写。',
        'rules.copyInUse': '这局使用本局副本，卡片规则在这局不生效，改了会影响之后开的新局。',
        'rules.gotoGame': '前往本局',
        'rules.notLibrary': '读不到卡库里这张卡（可能已删除），卡片规则暂时不能修改。',
        'rules.draft': '有未生效的草稿：{state} · {at} 存',
        'rules.draftOk': '没有错误',
        'rules.draftStale': '（存了之后，规则又改过）',
        'rules.draftErrors': '{n} 个错误',
        'rules.draftContinue': '继续编辑',
        'rules.draftDiscard': '丢弃草稿',
        'rules.draftDiscardTitle': '丢弃草稿？',
        'rules.draftDiscardBody': '草稿里还没应用的修改会删掉，不能恢复。',
        'rules.openWhich': '要打开哪一份？',
        'rules.openWhichBody': '这份规则有一份还没应用的草稿。',
        'rules.openActive': '生效中的规则',
        'rules.openDraft': '草稿',
        'rules.start.title': '从哪里开始？',
        'rules.start.blank': '空白',
        'rules.start.blankHint': '只有基本字段，自己从头写',
        'rules.start.simple': '简单',
        'rules.start.simpleHint': '市集讨价还价：两个模糊判定＋一个程序判定',
        'rules.start.complex': '复杂',
        'rules.start.complexHint': '森林采集：多种题型、步骤、材料的写法',
        'rules.start.go': '开始编辑',
        'editor.title.card': '编辑卡片规则',
        'editor.title.game': '编辑本局规则',
        'editor.title.createCard': '创建卡片规则',
        'editor.title.createGame': '创建本局规则',
        'editor.title.draft': '（草稿）',
        'editor.state.dirty': '有未存的修改',
        'editor.state.draft': '已存草稿',
        'editor.state.applied': '已应用',
        'editor.state.same': '和生效中相同',
        'editor.format': '格式化',
        'editor.formatFail': '原文有语法错误，不能格式化',
        'editor.saveDraft': '存草稿',
        'editor.apply': '应用',
        'editor.applyBlocked': '先修好 {n} 个错误',
        'editor.tooLongDraft': '规则原文太长（超过 240 K 字符），存不下',
        'editor.tooLongApply': '规则原文太长（超过 240 K 字符），不能应用',
        'editor.applied': '已应用，从下一轮开始生效。',
        'editor.draftSaved': '已存成草稿。',
        'editor.draftStale': '存这份草稿之后，规则又改过了。现在应用会盖掉那次的修改，请先对照生效中的规则。',
        'editor.draftStaleOk': '对照过了',
        'editor.expand': '放大',
        'editor.shrink': '还原',
        'editor.tab.source': '原文',
        'editor.tab.tree': 'JSON 树',
        'editor.tab.errors': '错误',
        'editor.tab.errorsCount': '错误 {n}',
        'editor.tab.preview': '预览',
        'editor.tab.tryrun': '试跑',
        'editor.status.pos': '第 {line} 行 · 第 {col} 列',
        'editor.status.counts': '✖ {errors} 个错误 · ⚠ {warnings} 个警告',
        'editor.status.checking': '检查中…',
        'editor.status.done': '检查完毕',
        'editor.copyNote': '这局用本局副本，这里改的是卡片，对这局没有影响。',
        'editor.busy': '这一轮正在生成，应用后从下一轮开始生效。',
        'editor.narrowHint': '也可以在 DSH 卡片工作台请 Agent 帮你改。',
        'editor.tree.search': '搜索键或值',
        'editor.tree.stale': '原文目前有语法错误，下面是上一次的结果。',
        'editor.tree.empty': '原文还解析不了，没有可以显示的结构。',
        'editor.tree.noMatch': '找不到符合的键或值。',
        'editor.errors.none': '没有错误也没有警告。',
        'editor.errors.line': '第 {line} 行 ›',
        'editor.errors.root': '（最上层）',
        'editor.close': '关闭',
        'editor.closeTitle': '有还没存的修改',
        'editor.closeBody': '关掉编辑器前要怎么处理这些修改？',
        'editor.closeDraft': '存草稿',
        'editor.closeDiscard': '丢弃',
        'editor.conflictTitle': '卡片在编辑期间被改过了',
        'editor.conflictBody': '有人（或别的插件）改过这张卡。重新读取会丢掉这里的修改；也可以先存成草稿，之后再对照着改。',
        'editor.conflictReload': '重新读取（丢掉我的修改）',
        'editor.conflictDraft': '先存成草稿',
        'editor.loadFail': '读不到规则：{message}',
        // ---- 預覽、試跑（介面 §8.4.2、§8.4.3，M8b） ----
        'tryrun.preview.pick': '预览',
        'tryrun.preview.material': '{from}『{name}』',
        'tryrun.preview.outline': '大纲模板',
        'tryrun.preview.outlineDefault': '大纲模板（默认）',
        'tryrun.preview.frontstage': 'frontstage {which}',
        'tryrun.preview.none': '规则里没有可以预览的材料、大纲模板或 frontstage。',
        'tryrun.preview.blocked': '原文有错误，修好后才会更新预览。',
        'tryrun.preview.fromTrial': '阶段结果来自最近一次试跑',
        'tryrun.preview.noTrial': '还没试跑，阶段结果显示占位',
        'tryrun.preview.masked': '隐藏数值已遮住（插件设置可改成查看完整裁定记录）',
        'tryrun.preview.failed': '算不出来：{message}',
        'tryrun.preview.empty': '（空的）',
        'tryrun.state.turn': '用的状态：{turn}的变量',
        'tryrun.state.noTurn': '用的状态：读不到变量',
        'tryrun.state.afterTrial': '用的状态：试跑裁定后的变量',
        'tryrun.state.loading': '读取本局状态…',
        'tryrun.state.limits': '试跑时没有这一轮召回的世界书、玩家人设和其他插件的段落',
        'tryrun.input': '玩家输入',
        'tryrun.judge': '模糊判定',
        'tryrun.mode.manual': '手动作答',
        'tryrun.mode.model': '调用模型 · 花额度',
        'tryrun.polish': '也跑润色（花额度）',
        'tryrun.dice': '指定骰子和抽选结果（{n} 个）',
        'tryrun.diceRandom': '空白就随机',
        'tryrun.diceLoop': '循环里每次都用这个值',
        'tryrun.dice.natural': '填天然骰点 1～{faces}，加值照算',
        'tryrun.dice.total': '填总和',
        'tryrun.dice.pick': '填第一个要抽到第几个候选',
        'tryrun.dice.auto': '有天然骰点就填骰点，没有就填总和',
        'tryrun.start': '试跑',
        'tryrun.again': '再跑一次',
        'tryrun.stop': '停止',
        'tryrun.blocked': '原文有错误，先修好才能试跑。',
        'tryrun.costTitle': '这次试跑会调用模型',
        'tryrun.costBody': '调用模型或跑润色会花你的模型额度。',
        'tryrun.costNoAsk': '这次编辑期间不再询问',
        'tryrun.starting': '试跑中…',
        'tryrun.running': '试跑中 · 阶段 {index}/{count}：{id}（{type}）',
        'tryrun.paused': '试跑中 · 阶段 {index}/{count}：{id}（模糊）等你作答',
        'tryrun.useDefaults': '用默认答案',
        'tryrun.continue': '继续',
        'tryrun.answer.default': '默认：{value}',
        'tryrun.answer.empty': '（空）',
        'tryrun.answer.none': '都不是',
        'tryrun.answer.listHint': '一行一项',
        'tryrun.answer.integer': '整数，{min}～{max}',
        'tryrun.answer.decimal': '可以有小数，{min}～{max}',
        'tryrun.answer.numberNone': '；空白表示没提到',
        'tryrun.answer.addRow': '新增一行',
        'tryrun.answer.removeRow': '删除这行',
        'tryrun.type.single': '单选',
        'tryrun.type.multi': '多选',
        'tryrun.type.fill': '填空',
        'tryrun.type.number': '数字',
        'tryrun.type.list': '列举',
        'tryrun.failed': '试跑出错：{message}',
        'tryrun.done': '试跑完成 · {seconds} 秒 · 调用 {calls} 次',
        'tryrun.result': '试跑结果',
        'tryrun.tab.ruling': '裁定',
        'tryrun.tab.material': '写作材料',
        'tryrun.tab.prompt': '提示词',
        'tryrun.noNormal': '这次裁定出错、改成自然续写，没有 normal 的写作材料。',
        'tryrun.noPrompt': '这次没有组出请求。',
        'tryrun.promptNote': '试跑的写作请求只带最近 50 轮原文，没有前情摘要、召回的世界书和其他插件的段落；正式生成时会比这里完整。',
        'common.cancel': '取消',
        'common.save': '保存',
        'common.more': '更多',
        'common.loading': '读取中…',
        'common.retry': '重试',
        'common.error': '出错了：{message}',
        'common.yes': '是',
        'common.no': '否',
      }

      return { STRINGS_HANS }
    })()
    // ---- src/client/hans.js ----
    const __m_src_client_hans = (() => {
      // 繁體轉簡體（介面.md §1.8，架構.md §7.6 M10b）：只給畫面上「插件自己寫的字」用，不碰送給模型的提示詞。
      // - 先換用詞（TERMS，照 DSH 的說法，長的先比），再逐字換（CHARS）。
      // - ownText：插件寫死的文字（欄位名稱、說明），整句都轉。
      // - messageText：後端送來的訊息，裡面可能夾著作者寫的名字，下面這些原樣保留：
      //   「」『』〈〉和英文雙引號裡的內容、@{…}、階段 ID、判斷 ID、JSON 路徑、外部段落的標題。
      // 後端新增訊息用到表裡沒有的字時，test/core/hans.test.mjs 會列出缺哪幾個字。

      // 一個繁體字接一個簡體字
      const CHAR_PAIRS = '權权遷迁況况灣湾籤签塊块後后於于丟丢並并佔占併并來来係系個个們们側侧偵侦備备傳传傷伤價价優优儲储兒儿內内兩两冊册別别刪删則则剛刚劇剧動动務务勝胜匯汇區区參参叢丛員员問问啟启單单嗎吗嘆叹圍围圖图執执報报場场壓压壞坏夠够夾夹寫写尋寻對对導导層层屬属帶带幣币幫帮幾几庫库廢废張张強强徑径從从復复態态慘惨慮虑憶忆應应戰战戲戏戶户採采換换揮挥搖摇擊击擋挡據据擲掷擴扩攔拦敗败敘叙敵敌數数斷断時时暫暂書书會会東东條条棄弃構构標标樣样樹树機机檔档檢检檻槛欄栏歷历歸归殺杀氣气決决沒没淨净減减測测湊凑準准潤润瀏浏灘滩為为烏乌無无熱热狀状獨独獲获現现環环產产畢毕畫画異异當当疊叠發发盡尽監监確确碼码種种稱称穫获筆笔節节範范簡简紀纪約约純纯級级細细組组結结絕绝絡络給给綁绑經经綱纲綴缀緒绪線线編编縮缩總总繞绕繼继續续義义聲声聽听脈脉脫脱與与舉举舊旧萊莱著着蓋盖薦荐藥药處处號号衝冲補补裡里製制複复見见規规視视覽览觸触訂订計计訊讯討讨記记設设診诊註注評评詞词詢询試试話话該该詳详誌志認认語语誤误說说誰谁調调談谈請请論论譯译議议讀读變变讓让負负貫贯費费貼贴資资較较載载輪轮輯辑輸输轉转辭辞迴回這这連连進进遊游運运過过達达遠远適适選选還还邊边針针鈕钮銅铜銜衔銷销錄录錢钱錯错鍵键鐘钟鑰钥鑽钻長长門门閃闪閉闭開开閒闲間间閘闸閱阅關关陣阵陳陈隊队階阶隨随險险隱隐雙双雜杂離离難难雲云靜静響响頁页項项順顺須须預预領领頭头頻频顆颗題题額额願愿類类顧顾顯显飾饰餘余館馆駐驻驟骤體体鬥斗麼么點点'

      // 用詞對照：[繁體說法, DSH 的說法]。預設有兩個意思：酒館預設（preset）照樣叫预设，其他的是默认
      const TERMS = [
        ['酒館預設', '酒馆预设'], ['預設條目', '预设条目'], ['預設佔位', '预设占位'], ['預設規則', '预设规则'], ['預設區', '预设区'],
        ['預設本身', '预设本身'], ['綁定的預設', '绑定的预设'], ['綁預設', '绑预设'], ['預設裡', '预设里'],
        ['預設 front', '预设 front'], ['預設 middle', '预设 middle'], ['預設 back', '预设 back'], ['預設不是', '预设不是'],
        ['預設', '默认'],
        ['恢復人物卡', '恢复人物卡'], ['復原', '恢复'], ['設定', '设置'], ['載入', '加载'], ['儲存', '保存'], ['呼叫', '调用'], ['快取', '缓存'],
        ['剪貼簿', '剪贴板'], ['匯入', '导入'], ['匯出', '导出'], ['物件', '对象'], ['陣列', '数组'], ['位元組', '字节'], ['字元', '字符'], ['字串', '字符串'],
        ['介面', '界面'], ['檔案', '文件'], ['資料夾', '文件夹'], ['參考資料', '参考资料'], ['資料', '数据'], ['資訊', '信息'], ['訊息', '消息'], ['搜尋', '搜索'],
        ['啟用', '启用'], ['函式', '函数'], ['迴圈', '循环'], ['逾時', '超时'], ['網路', '网络'], ['程式碼', '代码'], ['程式', '程序'], ['重新整理', '刷新'],
        ['視窗', '窗口'], ['支援', '支持'], ['串流', '流式'], ['即時', '实时'], ['使用者', '用户'], ['自訂', '自定义'], ['型別', '类型'], ['巢狀', '嵌套'],
        ['欄位', '字段'], ['運作', '运行'], ['進階', '高级'], ['檢視', '查看'], ['內建', '内置'], ['透過', '通过'], ['回覆', '回复'], ['引導詞', '引导词'],
        ['紀錄', '记录'], ['潤飾', '润色'], ['套用', '应用'], ['建立', '创建'], ['偵測', '检测'], [' 筆', ' 条'], ['回報', '反馈'], ['一列', '一行'], ['這列', '这行'], ['後台', '后台'],
      ]

      const CHARS = new Map()
      for (let index = 0; index < CHAR_PAIRS.length; index += 2) CHARS.set(CHAR_PAIRS[index], CHAR_PAIRS[index + 1])
      const TERM_MAP = new Map(TERMS)
      const TERM_RE = new RegExp(TERMS.map(item => item[0]).sort((a, b) => b.length - a.length).join('|'), 'g')
      const HAN_RE = /[\u4e00-\u9fff]/g

      /** 整句轉簡體。 */
      function toHans(text) {
        // 換過的用詞已經是簡體，逐字換時不會再變
        return String(text).replace(TERM_RE, term => TERM_MAP.get(term)).replace(HAN_RE, char => CHARS.get(char) || char)
      }

      const OPEN = { '「': '」', '『': '』', '〈': '〉' }
      // 沒有引號包住、但也是作者寫的東西：外部段落標題、階段 ID、判斷 ID、點開頭或中間有點的路徑（mvu.主角.體力、@.數量、材料[0].from）
      const PATH = '(?:@|[\\p{L}_$][\\p{L}\\p{N}_$]*)(?:\\[[^\\]\\s]*\\]|\\.(?=[\\p{L}\\p{N}_$*])[\\p{L}\\p{N}_$*]+)+'
      const KEEP_RE = new RegExp('(?<title>外部段落：).+|(?<id>(?:階段|判定|判斷) )[^\\s：（），、。；]+|@\\{[^}]*\\}|' + PATH, 'gu')

      function convertOpen(text) {
        let out = ''
        let last = 0
        for (const match of text.matchAll(KEEP_RE)) {
          const lead = match.groups.title || match.groups.id || ''
          out += toHans(text.slice(last, match.index) + lead) + match[0].slice(lead.length)
          last = match.index + match[0].length
        }
        return out + toHans(text.slice(last))
      }

      /** 後端訊息轉簡體：引號裡的內容和路徑原樣保留；引號沒關時，後面全部保留。 */
      function messageToHans(text) {
        const source = String(text)
        let out = ''
        let start = 0
        let index = 0
        while (index < source.length) {
          if (source[index] === '"') {
            // 英文雙引號（JSON 寫法的值）；沒有配對就當一般字
            const quoted = /^"(?:[^"\\]|\\.)*"/.exec(source.slice(index))
            if (!quoted) { index++; continue }
            out += convertOpen(source.slice(start, index)) + quoted[0]
            index += quoted[0].length
            start = index
            continue
          }
          const close = OPEN[source[index]]
          if (!close) { index++; continue }
          const open = source[index]
          let depth = 1
          let end = index + 1
          while (end < source.length && depth) {
            if (source[end] === open) depth++
            else if (source[end] === close) depth--
            end++
          }
          out += convertOpen(source.slice(start, index)) + source.slice(index, end)
          start = end
          index = end
        }
        return out + convertOpen(source.slice(start))
      }

      return { toHans, messageToHans }
    })()
    // ---- src/client/strings.js ----
    const __m_src_client_strings = (() => {
      // 介面文字（介面.md §1.8）：所有畫面上的文字都放這裡，程式裡不直接寫文字。這裡是繁體，簡體在 strings-hans.js，兩份的鍵和 {名稱} 要一樣。
      // {名稱} 會換成 t() 傳進來的值。
      // 語言（設定 display.language）：auto 照瀏覽器、hant 繁體、hans 簡體；只影響畫面，不影響送給模型的提示詞。
      // - t()：查字串表。
      // - ownText()：不在字串表裡、插件寫死的名稱和說明（設定欄位、已知插件），整句轉。
      // - messageText()：後端送來的訊息（後端只寫繁體），顯示時才轉，作者寫的名字和路徑不動。

      const { STRINGS_HANS } = __m_src_client_strings_hans
      const { toHans, messageToHans } = __m_src_client_hans

      const STRINGS = {
        'plugin.title': '正文前裁定',

        // 狀態一行（A1、面板頂端）
        'mode.active': '● 裁定中 · 卡片規則',
        'mode.activeCopy': '● 裁定中 · 本局改版規則',
        'mode.passthrough.none': '○ 直通（卡片沒有聲明）',
        'mode.passthrough.error': '○ 直通（聲明有錯）',
        'mode.passthrough.newer': '○ 直通（需要更新插件）',
        'mode.passthrough.manual': '○ 直通（本局手動）',
        'mode.warnings': ' · {n} 個警告',
        'mode.missed': '⚠ 上一輪沒經過本插件',
        'damper.alert': '⚠ 敘事阻尼器開著',
        'damper.hint': '這張卡由本插件裁定，阻尼器在本插件下不會影響正文，但每輪仍會呼叫一次模型、照樣扣費，建議到「插件 › 敘事阻尼器」關掉。本插件不會自動關它。',
        'mode.missedHint': '上一輪正文不是本插件寫的，可能被其他插件或本局生成設定接管。下一輪正常經過本插件時，這條提醒會自己消失。',
        'mode.notDefault': '本插件目前不是預設正文生成器',
        'status.openPanel': '面板 ›',
        'status.generating': '生成中：階段 {done}/{count}',
        'status.generatingWrite': '生成中：寫作',
        'status.generatingThink': '生成中：模型思考中',
        'status.generatingPrepare': '生成中：準備材料',
        'status.generatingPolish': '生成中：潤飾大綱',
        'status.last': '上一輪：{summary}',
        'status.lastNone': '上一輪沒有裁定紀錄',

        // 摘要
        'summary.normal': '正常',
        'summary.reused': '沿用',
        'summary.fallback': 'fallback',
        'summary.passthrough': '直通',
        'summary.running': '裁定中',
        'summary.events': '{n} 個事件',
        'summary.changes': '改了 {n} 個變量',
        'summary.stages': '{n} 個階段',
        'summary.calls': '呼叫 {n} 次',
        'summary.seconds': '{n} 秒',
        'summary.rejudge': '第 {n} 次裁定',
        'summary.settling': '變量結算中',

        // A2
        'progress.preparing': '◐ 準備材料中…',
        'progress.ruling': '◐ 裁定中 · 階段 {index}/{count}：{name}',
        'progress.rulingType.fuzzy': '模糊',
        'progress.rulingType.program': '程序',
        'progress.batch': '第 {no} 批',
        'progress.polish': '◐ 潤飾大綱中…',
        'progress.writing': '✎ 寫作中 · 已寫 {chars} 字',
        'progress.thinking': '✎ 模型思考中…（思考完才開始寫正文）',
        'progress.seconds': '{n} 秒',
        'progress.view': '預覽高度',
        'progress.view.one': '一行',
        'progress.view.three': '三行',
        'progress.view.full': '完整',

        // A5
        'action.rejudge': '重新裁定',

        // A3
        'turn.title': '本輪裁定',
        'turn.detail': '詳細 ›',
        'turn.changes': '變量變化',
        'turn.events': '事件',

        // 事件
        'need.must': '必須',
        'need.may': '可略過',
        'need.never': '禁止',
        'need.end': '停止點',

        // 變量變化
        'change.new': '（新增）',
        'change.delete': '（刪除）',
        'change.transient': '（新增又刪除）',
        'change.push': '（加一項）',
        'change.reverted': '已改回（書記改成 {value}）',
        'change.revertedOnly': '書記改了，已改回',
        'change.rejected': '被拒絕',
        'change.deferred': '{turn}補上',
        'change.none': '這一輪沒有改變量',
        'change.empty': '（空）',

        // fallback
        'fallback.title': '裁定出錯，已改走自然續寫',
        'fallback.where': '出錯位置：{where}',
        'fallback.code': '錯誤：{code} {message}',

        // 遮蔽
        'mask.note': '已遮住，可在設定開啟',

        // 面板
        'panel.tab.records': '紀錄',
        'panel.section.ruling': '裁定',
        'panel.section.prompt': '提示詞',
        'panel.notFound': '找不到這一輪（DSH 第 {turn} 號，可能已回退）',

        // 紀錄 › 裁定
        'records.prev': '上一輪',
        'records.next': '下一輪',
        'records.latest': '回到最新',
        'turn.floor': '第 {floor} 輪',
        'turn.host': 'DSH 第 {turn} 號',
        'turn.floorRange': '第 {from}～{to} 輪',
        'turn.hostRange': 'DSH 第 {from}～{to} 號',
        'records.more': '載入更早',
        'records.loadingMore': '載入中…',
        'records.turnRunning': '生成中的這一輪',
        'records.empty': '這局還沒有裁定紀錄。送出第一輪後，這裡會顯示每輪怎麼判的。',
        'records.none.passthrough': '這一輪沒有裁定（直通，或由酒館原生生成器寫的）。',
        'records.none.gone': '這一輪已不在劇情裡（可能已回退），紀錄已作廢。',
        'records.none.waiting': '這一輪還在結算或等待補寫，稍後就會出現紀錄。',
        'records.error': '讀不到{turn}的紀錄',
        'records.loadError': '讀不到紀錄',
        'records.events': '事件（{n}）',
        'records.stages': '階段（{n}）',
        'records.outline': '大綱',
        'records.suggestion': '寫作建議',
        'records.changes': '變量變化（{n}）',
        'records.frontstage': '寫作用的材料',
        'records.notes': '提醒（{n}）',
        'records.noEvents': '這一輪沒有事件',
        'records.input': '「{input}」',
        'records.noInput': '（沒有玩家輸入）',
        'records.runningHint': '裁定中，已完成的階段會一個個出現；事件和大綱裁定完才有。',
        'records.writingHint': '裁定完成，正在寫正文；結算後會換成完整紀錄。',
        'records.stageSkipped': '沒有執行（{why}）',
        'records.skip.when': '條件不成立',
        'records.skip.stopped': '前面停止了',
        'records.stageFailed': '在這個階段出錯',
        'records.stageRunning': '進行中',
        'records.type.fuzzy': '模糊',
        'records.type.program': '程序',
        'records.usedDefault': '（使用預設答案）',
        'records.deferredTo': '這一輪的變量變化順延到{turn}才寫進去。',

        // 階段詳情
        'detail.close': '關閉',
        'detail.stage': '階段 {index}：{name}（{type}）',
        'detail.answer': '答案：{value}',
        'detail.reason': '理由：{value}',
        'detail.problem': '用了預設答案：{value}',
        'detail.batch': '第 {no} 批 · 模型 {model}',
        'detail.prompt': '題目原文（第 {no} 批）',
        'detail.raw': '模型原始回覆',
        'detail.rawOnlyLatest': '模型原始回覆只保留最新一輪。',
        'detail.rawAttempt': '第 {n} 次 · {ms} 毫秒',
        'detail.rawError': '失敗：{error}',
        'detail.trace': '執行的步驟（{n}）',
        'detail.results': '設定的值',
        'detail.rolls': '擲骰和抽選',
        'detail.pick': '🎴 {from} → {result}',
        'detail.picked': '{name}（第 {no} 個）',
        'detail.pickNone': '沒有抽到',
        'detail.pool': '候選 {n} 個',
        'detail.pickSecret': '（暗抽）',
        'detail.changes': '改了哪些值',
        'detail.noChanges': '這個階段沒有改值',
        'detail.roll': '🎲 {dice} = {total}',
        'detail.versus': '，難度 {dc}：',
        'detail.check': '{tone}（差 {margin}）',
        'detail.crit': '，骰出 {face}',
        'detail.dropped': '沒採用',
        'grade.great': '大成功',
        'grade.good': '成功',
        'grade.mixed': '勉強成功',
        'grade.bad': '失敗',
        'grade.terrible': '慘敗',
        'detail.secret': '（暗骰）',

        // 紀錄 › 提示詞
        'prompt.request': '請求',
        'prompt.total': '合計 {chars} 字',
        'prompt.empty': '還沒有送出過請求。重啟 DSH 後，要等下一輪生成才會有。',
        'prompt.generating': '生成中，送出後更新',
        'prompt.passthrough': '直通輪沒有裁定和潤飾請求',
        'prompt.reused': '這一輪沿用之前的裁定，沒有送出判定和潤飾請求',
        'prompt.noPreset': '沒有綁定酒館預設，只用插件寫作規範',
        'prompt.cached': '快取 ✓',
        'prompt.uncached': '每輪重算',
        'prompt.chars': '{n} 字',
        'prompt.region': '區段原文',
        'prompt.ago': '{n} 分鐘前',
        'prompt.justNow': '剛剛',
        'prompt.others': '其他插件的內容',
        'prompt.others.included': '已帶入 · {chars} 字',
        'prompt.others.preset': '放在預設區',
        'prompt.others.blocked': '被擋下 · {from}',
        'prompt.others.default': '預設不放行',
        'prompt.others.inOutline': '卡片的大綱裡另外有它的內容',
        'prompt.others.none': '這一輪沒有送內容',
        'prompt.others.unread.normal': '沒有帶入：這一輪對不上 DSH 準備的內容',
        'prompt.others.unread.missing': '沒有帶入：重新生成時找不到這一輪原本的內容（例如剛回退過）',
        'prompt.others.unread.input': '沒有帶入：找到的內容和這一輪的輸入對不上（例如改過輸入）',
        'prompt.others.unread.error': '沒有帶入：向 DSH 讀取時出錯',
        'prompt.others.pending.writer.allow': '已改成放行，下一次生成才會套用',
        'prompt.others.pending.writer.block': '已改成屏蔽，下一次生成才會套用',
        'prompt.others.pending.polish.allow': '已改成放行，重新裁定或寫下一輪才會套用',
        'prompt.others.pending.polish.block': '已改成屏蔽，重新裁定或寫下一輪才會套用',
        'prompt.others.howto': '要放行，請到「本局」頁的「外部插件」改成放行。沒有被卡片或本局擋下的，也可以在「插件」頁改，每一局都會放行。',

        // 紀錄 › 前情、A4（介面 §8.1.2、§8.5.4）
        'panel.section.volumes': '前情',
        'vol.window': '原文窗口：{range} · 約 {tokens} tokens',
        'vol.windowEmpty': '原文窗口：還沒有寫完的輪',
        'vol.untilLow': '距下次可切卷還差約 {n} tokens',
        'vol.betweenLowHigh': '可以切卷了：等段落結束（卡片的斷點），最晚再約 {n} tokens 一定切',
        'vol.overHigh': '已到上限：下一輪結算完會切卷',
        'vol.tip': '建議把酒館的自動壓縮設成手動，歷史壓縮交給本插件',
        'vol.tipDetail': '酒館自己的自動壓縮（按輪數或百分比）會在後台另外壓一份本插件讀不到的摘要，重複花額度。到酒館的「生成設定 › 上下文壓縮」改成手動；書記、舞台成員自己的壓縮不受影響。插件讀不到這個設定，所以這行提示一直都在。',
        'vol.overviewTitle': '《前情總覽》 · {tokens} tokens · 涵蓋{range}',
        'vol.volumeTitle': '第 {no} 卷 · {range} · {tokens} tokens',
        'vol.edited': '已手動修改',
        'vol.editing': '編輯中',
        'vol.edit': '編輯',
        'vol.copy': '複製',
        'vol.edit.tokens': '約 {n} tokens（原本 {before}）',
        'vol.edit.cacheNote': '儲存後，下一輪送出時從「③ 前情」開始的快取會失效，那一輪的費用會比平常高。',
        'vol.edit.busy': '正在整理摘要，稍後再改',
        'vol.milestones': '里程碑與伏筆',
        'vol.context': '劇情脈絡',
        'vol.empty': '原文還不到 {low} tokens，還沒有分卷。',
        'vol.inactive': '這局不是用本插件寫的，沒有分卷。',
        'vol.newer': '前情摘要來自較新版的本插件，這一版不讀，請更新插件。',
        'vol.stopped': '摘要連續 {n} 輪失敗，已停止自動重試，原文窗口暫時加長（最多到上限的 1.375 倍）。最後一次：{message}',
        'vol.failed': '上一次摘要失敗（連續 {n} 次），下一輪結算完會再試：{message}',
        'vol.dropped': '原文窗口超過上限：{range}沒有摘要，已不在提示詞裡。',
        'vol.retry': '重新生成摘要',
        'vol.job.cut': '正在壓縮第 {no} 卷…',
        'vol.job.merge': '正在整理《前情總覽》…',
        'vol.job.regenerate': '正在重新生成第 {no} 卷…',
        'vol.total': '摘要總量：{tokens} / {max} tokens · {n} / {maxVolumes} 卷',
        'vol.regen.menu': '重新生成最新一卷',
        'vol.regen.title': '重新生成第 {no} 卷摘要？',
        'vol.regen.body': '會呼叫摘要模型（花額度），並蓋掉這一卷的手動修改。',
        'vol.regen.go': '重新生成',
        'vol.divider': '── 第 {no} 卷結束 · {range} ──',
        'vol.dividerSummary': '摘要',
        'vol.openInPanel': '在面板中查看',

        // 設定分頁（B2～B4，介面 §8.2、§8.3.3）
        'plugin.summary': '依卡片聲明在寫正文前完成判定，再交給寫作模型。',
        'panel.tab.template': '模板',
        'tpl.request': '請求',
        'tpl.view': '檢視',
        'tpl.full': '完整',
        'tpl.tree': '結構',
        'tpl.copyAll': '複製全部',
        'tpl.writer': '寫作',
        'tpl.judge': '判定',
        'tpl.polish': '潤飾',
        'tpl.summary': '分卷摘要',
        'tpl.intro': '這一局目前生效的模板；〔 〕是每輪才填入的資料。',
        'tpl.introPassthrough': '這一局目前是直通，寫作照直通的樣子組；〔 〕是每輪才填入的資料。',
        'tpl.from': '來自 {layer} · 改',
        'panel.tab.game': '本局',
        'panel.tab.card': '卡片',
        'panel.tab.plugin': '插件',
        'set.title.game': '本局設定',
        'set.title.card': '卡片設定',
        'set.title.user': '插件設定',
        'set.intro.game': '只影響這一局，優先於卡片和插件設定。',
        'set.intro.card': '寫進卡庫裡這張卡的工作版，用這張卡的每一局都會用到（本局有設定的除外）。',
        'set.intro.user': '所有遊戲的預設值；卡片和本局有設定時以它們為準。',
        'set.outside': '進入一局遊戲後才能設定這一層。',
        'set.search': '搜尋設定',
        'set.mine': '只看這一層設過的',
        'set.mineEmpty': '這一層還沒有設定任何項目，全部跟隨下一層',
        'set.searchEmpty': '沒有符合的設定。',
        'set.from': '來自 {layer}',
        'set.overridden': '{layer}已改成{value}，這裡的值在這局不生效。',
        'set.goto': '前往{layer}',
        'set.clear': '清除這一層',
        'set.count': '{layer}設了 {n} 項',
        'set.advanced': '進階',
        'set.saved': '已儲存',
        'set.busy': '這一輪正在生成，修改從下一輪開始生效',
        'set.readOnly': '設定資料讀取有問題，暫時不能修改；用的是內建值。',
        'set.cardChanged': '卡片剛被改過',
        'set.fieldChanged': '這一欄剛在別處改過，你填的還沒存。要換成你填的內容就按「重試」。',
        'set.reload': '重新讀取',
        'set.on': '開',
        'set.off': '關',
        'set.minus': '減少',
        'set.plus': '增加',
        'set.range': '範圍 {min}～{max}',
        'set.language.auto': '自動',
        'set.language.hant': '繁體',
        'set.language.hans': '简体',
        'set.chars': '約 {n} 字',
        'set.cache.system': '改這裡會讓 system 的快取失效',
        'set.cache.lead': '改這裡會讓 ①② 和之後的快取失效',
        'set.cache.prologue': '改這裡會讓前情和之後的快取失效',
        'set.model.followBackground': '跟隨後台模型',
        'set.model.followForeground': '跟隨前台模型',
        'set.model.current': '（目前：{model}）',
        'set.model.missing': '已不在清單中',
        'set.model.outside': '進入遊戲後才能選模型',
        'set.effort.label': '{name}的推理強度',
        'set.effort.default': '模型預設',
        'set.effort.follow': '跟著上面的模型',
        'set.effort.recommended': '推薦',
        'set.effort.none': '這個模型不能調推理強度',
        'set.effort.unavailable': '這個 DSH 版本沒提供推理強度清單',
        'set.effort.error': '讀取推理強度失敗：{message}',
        'set.preset.none': '這局沒有綁定酒館預設',
        'set.preset.bound': '預設條目　綁定的預設：「{name}」。開關只影響本插件的寫作請求，不改預設本身。',
        'set.preset.ejs': '已略過：含 EJS',
        'set.preset.volatile': '內容每輪會變，每輪都會打斷快取',
        'set.sections.none': '上面是一直列出的已知插件；其他插件還沒偵測到（重啟後要先玩一輪才列得出來）。',
        'set.sections.found': '上面是一直列出的已知插件；另外偵測到 {n} 個插件有段落。',
        'set.sections.writer': '寫作',
        'set.sections.polish': '潤飾',
        'set.sections.judge': '判定',
        'set.sections.follow': '跟隨',
        'set.sections.allow': '放行',
        'set.sections.block': '屏蔽',
        'set.sections.placement': '放在',
        'set.sections.external': '外部段落區',
        'set.sections.preset': '預設區',
        'set.sections.applied': '已儲存。寫作在下一次生成時套用（重新生成也算）；判定和潤飾要重新裁定或寫下一輪。「紀錄 › 提示詞」顯示的仍是上一次送出的內容。',
        'set.sections.playerBlock': '你屏蔽了「判定」，作者的材料{names}用到它，用到這些材料的題目會少一份材料',
        'set.limits.warning': '調高會讓一輪更久、更花額度，大綱也可能長到寫不完；調低可能讓原本正常的卡出錯。作者在調高的設定下寫的卡，分享後在預設設定下可能跑不動。',
        'set.limits.adjusted': '已調整',
        'set.history.order': '三個數字要符合：保留原文 < 防抖下限 < 強制上限。',
        'set.card.noDeclaration': '這張卡沒有裁定聲明，卡片層的設定要寫在聲明裡；可以先在上面建立規則。',
        'set.card.notLibrary': '讀不到卡庫裡這張卡（可能已刪除），卡片設定暫時不能修改。',
        'set.card.unused': '卡片的聲明有錯，這一局沒有採用卡片設定；修好聲明後才會生效。',
        'set.card.write': '卡片設定寫回卡庫的工作版，用這張卡的其他局下一輪也會用到。',
        'set.rules.gameTitle': '本局規則',
        'set.rules.cardTitle': '卡片規則',
        'set.rules.copyInUse': '這一局用的是本局副本，卡片規則的改動不會影響這一局。',
        'set.rules.noDeclaration': '沒有聲明',
        'set.rules.ok': '規則有效',
        'set.rules.errors': '{n} 個錯誤',
        'set.rules.warnings': ' · {n} 個警告',
        'set.rules.more': '另外還有 {n} 項沒列出',
        'set.copy.followCard': '跟著卡片。',
        'set.copy.hint': '改寫本局規則會複製卡片目前的規則給這一局用，卡片之後改版也不影響這一局。只複製規則，不複製卡片設定。',
        'set.copy.create': '改寫本局規則',
        'set.copy.created': '已建立本局副本。',
        'set.copy.noCard': '規則來源：卡片沒有聲明',
        'set.copy.source': '本局副本 · {turn}建立',
        'set.copy.stale': '建立副本後卡片規則改過了',
        'set.copy.rebuild': '用卡片最新版重建',
        'set.copy.rebuildTitle': '用卡片最新版重建本局副本？',
        'set.copy.rebuildBody': '目前的本局副本會被卡片最新的規則取代，從下一輪開始生效。',
        'set.copy.rebuilt': '已用卡片最新版重建。',
        'set.copy.restore': '還原為跟著卡片',
        'set.copy.restoreTitle': '刪除本局副本？',
        'set.copy.restoreBody': '這一局之後改回跟隨卡片的規則，本局副本會刪掉，不能復原。',
        'set.copy.restored': '已還原為跟著卡片。',
        'set.copy.json': '複製 JSON',
        'set.copy.copied': '已複製到剪貼簿。',
        'diag.copy': '複製診斷資訊',
        'diag.copied': '已複製診斷資訊（插件與宿主接口版本、這局最近 200 筆事件；不含正文、提示詞、玩家輸入）。回報問題時貼給作者即可。',
        'set.copy.noClipboard': '這個瀏覽器不能寫入剪貼簿。',
        'set.passthrough': '直通模式（這局暫停裁定）',
        'set.defaults.unavailable': '無法使用：{reason}',
        'set.defaults.regexOn': '宿主正則開啟。',
        'set.defaults.regexOff': '宿主正則關閉。',
        'set.defaults.title': '正文由誰寫',
        'set.defaults.plugin': '本插件',
        'set.defaults.native': '酒館原生',
        'set.defaults.note': '選「本插件」時，先依卡片聲明裁定，再寫正文；卡片沒有聲明時直接寫。',

        // 共用
        'rules.status.ok': '有效',
        'rules.status.warn': '有警告',
        'rules.status.error': '有錯誤',
        'rules.status.errorHint': '本卡暫時以直通模式運作',
        'rules.status.warnCount': '{n} 個警告',
        'rules.counts': '{stages} 個階段 · {materials} 份材料 · 潤飾{polish}',
        'rules.polishOn': '開',
        'rules.polishOff': '關',
        'rules.estimate': '預估每輪至少 {n} 次模糊呼叫，最慢約 {s} 秒',
        'rules.estimateNone': '沒有模糊階段，不呼叫判定模型',
        'rules.type.fuzzy': '模糊',
        'rules.type.program': '程序',
        'rules.type.unknown': '類型不明',
        'rules.count.fuzzy': '{n} 題',
        'rules.count.program': '{n} 步',
        'rules.when': '有條件',
        'rules.outline': '大綱：{outline} · 分卷斷點：{breakWhen}',
        'rules.outline.builtin': '預設模板',
        'rules.outline.custom': '自訂模板',
        'rules.noStages': '還沒有任何階段',
        'rules.busy': '這一輪正在生成，修改從下一輪開始生效。',
        'rules.edit.card': '編輯卡片規則',
        'rules.edit.game': '編輯本局規則',
        'rules.tryrun': '試跑',
        'rules.json': '複製 JSON',
        'rules.delete': '刪除卡片規則',
        'rules.deleteTitle': '刪除這張卡的裁定規則？',
        'rules.deleteBody': '卡片頁下面的設定也會一起刪掉。這張卡之後改走直通；可以用酒館的「恢復人物卡」還原成匯入時的版本。',
        'rules.deleted': '已刪除卡片規則，之後改走直通。',
        'rules.create': '建立規則',
        'rules.createGame': '建立本局規則',
        'rules.createGameHint': '只用在這一局，不改卡片',
        'rules.noDeclaration': '這張卡沒有裁定聲明，目前以直通模式運作。',
        'rules.workbenchHint': '也可以在 DSH 的卡片工作台請 Agent 幫你寫。',
        'rules.copyInUse': '這局使用本局副本，卡片規則在這局不生效，改了會影響之後開的新局。',
        'rules.gotoGame': '前往本局',
        'rules.notLibrary': '讀不到卡庫裡這張卡（可能已刪除），卡片規則暫時不能修改。',
        'rules.draft': '有未生效的草稿：{state} · {at} 存',
        'rules.draftOk': '沒有錯誤',
        'rules.draftStale': '（存了之後，規則又改過）',
        'rules.draftErrors': '{n} 個錯誤',
        'rules.draftContinue': '繼續編輯',
        'rules.draftDiscard': '丟棄草稿',
        'rules.draftDiscardTitle': '丟棄草稿？',
        'rules.draftDiscardBody': '草稿裡還沒套用的修改會刪掉，不能復原。',
        'rules.openWhich': '要打開哪一份？',
        'rules.openWhichBody': '這份規則有一份還沒套用的草稿。',
        'rules.openActive': '生效中的規則',
        'rules.openDraft': '草稿',
        'rules.start.title': '從哪裡開始？',
        'rules.start.blank': '空白',
        'rules.start.blankHint': '只有基本欄位，自己從頭寫',
        'rules.start.simple': '簡單',
        'rules.start.simpleHint': '市集討價還價：兩個模糊判定＋一個程序判定',
        'rules.start.complex': '複雜',
        'rules.start.complexHint': '森林採集：多種題型、步驟、材料的寫法',
        'rules.start.go': '開始編輯',
        'editor.title.card': '編輯卡片規則',
        'editor.title.game': '編輯本局規則',
        'editor.title.createCard': '建立卡片規則',
        'editor.title.createGame': '建立本局規則',
        'editor.title.draft': '（草稿）',
        'editor.state.dirty': '有未存的修改',
        'editor.state.draft': '已存草稿',
        'editor.state.applied': '已套用',
        'editor.state.same': '和生效中相同',
        'editor.format': '格式化',
        'editor.formatFail': '原文有語法錯誤，不能格式化',
        'editor.saveDraft': '存草稿',
        'editor.apply': '套用',
        'editor.applyBlocked': '先修好 {n} 個錯誤',
        'editor.tooLongDraft': '規則原文太長（超過 240 K 字元），存不下',
        'editor.tooLongApply': '規則原文太長（超過 240 K 字元），不能套用',
        'editor.applied': '已套用，從下一輪開始生效。',
        'editor.draftSaved': '已存成草稿。',
        'editor.draftStale': '存這份草稿之後，規則又改過了。現在套用會蓋掉那次的修改，請先對照生效中的規則。',
        'editor.draftStaleOk': '對照過了',
        'editor.expand': '放大',
        'editor.shrink': '還原',
        'editor.tab.source': '原文',
        'editor.tab.tree': 'JSON 樹',
        'editor.tab.errors': '錯誤',
        'editor.tab.errorsCount': '錯誤 {n}',
        'editor.tab.preview': '預覽',
        'editor.tab.tryrun': '試跑',
        'editor.status.pos': '第 {line} 行 · 第 {col} 欄',
        'editor.status.counts': '✖ {errors} 個錯誤 · ⚠ {warnings} 個警告',
        'editor.status.checking': '檢查中…',
        'editor.status.done': '檢查完畢',
        'editor.copyNote': '這局用本局副本，這裡改的是卡片，對這局沒有影響。',
        'editor.busy': '這一輪正在生成，套用後從下一輪開始生效。',
        'editor.narrowHint': '也可以在 DSH 卡片工作台請 Agent 幫你改。',
        'editor.tree.search': '搜尋鍵或值',
        'editor.tree.stale': '原文目前有語法錯誤，下面是上一次的結果。',
        'editor.tree.empty': '原文還解析不了，沒有可以顯示的結構。',
        'editor.tree.noMatch': '找不到符合的鍵或值。',
        'editor.errors.none': '沒有錯誤也沒有警告。',
        'editor.errors.line': '第 {line} 行 ›',
        'editor.errors.root': '（最上層）',
        'editor.close': '關閉',
        'editor.closeTitle': '有還沒存的修改',
        'editor.closeBody': '關掉編輯器前要怎麼處理這些修改？',
        'editor.closeDraft': '存草稿',
        'editor.closeDiscard': '丟棄',
        'editor.conflictTitle': '卡片在編輯期間被改過了',
        'editor.conflictBody': '有人（或別的插件）改過這張卡。重新讀取會丟掉這裡的修改；也可以先存成草稿，之後再對照著改。',
        'editor.conflictReload': '重新讀取（丟掉我的修改）',
        'editor.conflictDraft': '先存成草稿',
        'editor.loadFail': '讀不到規則：{message}',
        // ---- 預覽、試跑（介面 §8.4.2、§8.4.3，M8b） ----
        'tryrun.preview.pick': '預覽',
        'tryrun.preview.material': '{from}『{name}』',
        'tryrun.preview.outline': '大綱模板',
        'tryrun.preview.outlineDefault': '大綱模板（預設）',
        'tryrun.preview.frontstage': 'frontstage {which}',
        'tryrun.preview.none': '規則裡沒有可以預覽的材料、大綱模板或 frontstage。',
        'tryrun.preview.blocked': '原文有錯誤，修好後才會更新預覽。',
        'tryrun.preview.fromTrial': '階段結果來自最近一次試跑',
        'tryrun.preview.noTrial': '還沒試跑，階段結果顯示佔位',
        'tryrun.preview.masked': '隱藏數值已遮住（插件設定可改成查看完整裁定紀錄）',
        'tryrun.preview.failed': '算不出來：{message}',
        'tryrun.preview.empty': '（空的）',
        'tryrun.state.turn': '用的狀態：{turn}的變量',
        'tryrun.state.noTurn': '用的狀態：讀不到變量',
        'tryrun.state.afterTrial': '用的狀態：試跑裁定後的變量',
        'tryrun.state.loading': '讀取本局狀態…',
        'tryrun.state.limits': '試跑時沒有這一輪召回的世界書、玩家人設和其他插件的段落',
        'tryrun.input': '玩家輸入',
        'tryrun.judge': '模糊判定',
        'tryrun.mode.manual': '手動作答',
        'tryrun.mode.model': '呼叫模型 · 花額度',
        'tryrun.polish': '也跑潤飾（花額度）',
        'tryrun.dice': '指定骰子和抽選結果（{n} 個）',
        'tryrun.diceRandom': '空白就隨機',
        'tryrun.diceLoop': '迴圈裡每次都用這個值',
        'tryrun.dice.natural': '填天然骰點 1～{faces}，加值照算',
        'tryrun.dice.total': '填總和',
        'tryrun.dice.pick': '填第一個要抽到第幾個候選',
        'tryrun.dice.auto': '有天然骰點就填骰點，沒有就填總和',
        'tryrun.start': '試跑',
        'tryrun.again': '再跑一次',
        'tryrun.stop': '停止',
        'tryrun.blocked': '原文有錯誤，先修好才能試跑。',
        'tryrun.costTitle': '這次試跑會呼叫模型',
        'tryrun.costBody': '呼叫模型或跑潤飾會花你的模型額度。',
        'tryrun.costNoAsk': '這次編輯期間不再詢問',
        'tryrun.starting': '試跑中…',
        'tryrun.running': '試跑中 · 階段 {index}/{count}：{id}（{type}）',
        'tryrun.paused': '試跑中 · 階段 {index}/{count}：{id}（模糊）等你作答',
        'tryrun.useDefaults': '用預設答案',
        'tryrun.continue': '繼續',
        'tryrun.answer.default': '預設：{value}',
        'tryrun.answer.empty': '（空）',
        'tryrun.answer.none': '都不是',
        'tryrun.answer.listHint': '一行一項',
        'tryrun.answer.integer': '整數，{min}～{max}',
        'tryrun.answer.decimal': '可以有小數，{min}～{max}',
        'tryrun.answer.numberNone': '；空白表示沒提到',
        'tryrun.answer.addRow': '新增一列',
        'tryrun.answer.removeRow': '刪除這列',
        'tryrun.type.single': '單選',
        'tryrun.type.multi': '多選',
        'tryrun.type.fill': '填空',
        'tryrun.type.number': '數字',
        'tryrun.type.list': '列舉',
        'tryrun.failed': '試跑出錯：{message}',
        'tryrun.done': '試跑完成 · {seconds} 秒 · 呼叫 {calls} 次',
        'tryrun.result': '試跑結果',
        'tryrun.tab.ruling': '裁定',
        'tryrun.tab.material': '寫作材料',
        'tryrun.tab.prompt': '提示詞',
        'tryrun.noNormal': '這次裁定出錯、改成自然續寫，沒有 normal 的寫作材料。',
        'tryrun.noPrompt': '這次沒有組出請求。',
        'tryrun.promptNote': '試跑的寫作請求只帶最近 50 輪原文，沒有前情摘要、召回的世界書和其他插件的段落；正式生成時會比這裡完整。',
        'common.cancel': '取消',
        'common.save': '儲存',
        'common.more': '更多',
        'common.loading': '讀取中…',
        'common.retry': '重試',
        'common.error': '出錯了：{message}',
        'common.yes': '是',
        'common.no': '否',
      }

      /** 語言選項（和 lib/core/settings.js 的範圍一致）。 */
      const LANGUAGES = ['auto', 'hant', 'hans']

      /** auto 時照瀏覽器語言：台灣、香港、澳門或標明繁體的用繁體，其他一律簡體。 */
      function browserScript(tag) {
        const text = String(tag || '').toLowerCase()
        if (/^zh\b.*\bhans\b/.test(text)) return 'hans'
        return /^zh\b.*\b(hant|tw|hk|mo)\b/.test(text) ? 'hant' : 'hans'
      }

      let setting = 'auto'
      let script = null // 目前用的字體：hant／hans；第一次用到時才算
      const listeners = new Set()

      function resolveScript() {
        return setting === 'auto' ? browserScript(typeof navigator !== 'undefined' && navigator ? navigator.language : '') : setting
      }

      /** 目前畫面用繁體（hant）還是簡體（hans）。 */
      function currentScript() {
        if (!script) script = resolveScript()
        return script
      }

      /** 換語言設定；字體真的變了才通知畫面重畫。不認得的值當成 auto。 */
      function setLanguage(value) {
        setting = LANGUAGES.includes(value) ? value : 'auto'
        const next = resolveScript()
        const changed = next !== currentScript()
        script = next
        if (changed) for (const listener of [...listeners]) { try { listener() } catch (ignored) {} }
      }

      /** 訂閱語言改變；回傳取消函式。 */
      function onLanguage(listener) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      }

      /** 插件寫死的文字（整句轉）；繁體時原樣。 */
      function ownText(text) {
        return text && currentScript() === 'hans' ? toHans(text) : text
      }

      /** 後端訊息（作者寫的名字、路徑不轉）；繁體時原樣。 */
      function messageText(text) {
        return text && currentScript() === 'hans' ? messageToHans(text) : text
      }

      /** 取一段介面文字；{名稱} 換成 vars 裡的值。找不到時回傳鍵本身（方便發現漏字）。 */
      function t(key, vars) {
        const table = currentScript() === 'hans' ? STRINGS_HANS : STRINGS
        const text = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : key
        if (!vars) return text
        return text.replace(/\{(\w+)\}/g, (all, name) => (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : all))
      }

      /** 數字加千分位（介面 §2.6）。 */
      function num(value) {
        const n = Number(value)
        if (!Number.isFinite(n)) return String(value)
        return n.toLocaleString('en-US')
      }

      /** 快取說明：「」裡是段落的名稱（插件自己的），也要轉；名稱裡的預設條目名、外部段落標題照樣不動。 */
      function cacheText(text) {
        const match = /^快取斷在「(.*)」（(新增|少了|內容不同)/.exec(text || '')
        if (!match) return messageText(text)
        const from = '快取斷在「'.length
        return messageText('快取斷在') + '「' + messageText(match[1]) + '」' + messageText(text.slice(from + match[1].length + 1))
      }

      return { STRINGS, LANGUAGES, browserScript, currentScript, setLanguage, onLanguage, ownText, messageText, t, num, cacheText }
    })()
    // ---- lib/core/texts.js ----
    const __m_lib_core_texts = (() => {
      // 插件內建的固定文字（聲明規格.md §1.3）。本局 → 卡片 → 用戶 → 這裡，逐鍵覆蓋。
      // judge.format 的題型範例刻意和故事無關，五種一律全列（設計.md §4.4）。

      const JUDGE_FORMAT = [
        '回答格式：',
        '只輸出一個 JSON 物件，不要加任何其他文字或程式碼框。',
        '以題目 id 為鍵，每題的值是一個物件：',
        '- 題目寫「需要理由」：{ "reason": "判斷理由", "answer": 答案 }',
        '- 沒寫：{ "answer": 答案 }',
        'reason 一定寫在 answer 前面，長度不超過題目註明的字數。',
        '每一題都要回答，不能漏題，也不能多出題目以外的鍵。',
        '單選題寫了「可以都不選」時，沒有合適的選項就把 answer 寫成 null。',
        '',
        '各題型的 answer 寫法範例：',
        '',
        '【單選】answer 是一個選項 id 字串',
        '題目：id: weather｜單選｜需要理由（30 字內）',
        '選項：sunny：晴天／rain：下雨',
        '回答："weather": { "reason": "資料提到窗外烏雲密布", "answer": "rain" }',
        '',
        '【多選】answer 是選項 id 的陣列；一項都不選時寫 []',
        '題目：id: items｜多選｜最少 0 項、最多 2 項',
        '選項：key：鑰匙／map：地圖／coin：硬幣',
        '回答："items": { "answer": ["key", "coin"] }',
        '',
        '【填空】answer 是一個字串，不超過題目註明的字數',
        '題目：id: nickname｜填空｜20 字內',
        '回答："nickname": { "answer": "小書呆" }',
        '',
        '【數字】answer 是一個數字，不加單位；題目寫「沒提到寫 null」時，資料裡找不到就寫 null，不要猜',
        '題目：id: pages｜數字｜整數，0～500｜沒提到寫 null',
        '回答："pages": { "answer": 120 }',
        '',
        '【列舉】answer 是物件陣列，每個物件只能有題目列出的欄位；一項都沒有時寫 []',
        '題目：id: npcs｜列舉｜最多 3 項',
        '每項欄位：',
        '- name（文字，10 字內）：名字',
        '- role（單選：friend / enemy）：立場',
        '回答："npcs": { "answer": [ { "name": "老陳", "role": "friend" } ] }',
        '',
        '完整回答的樣子（假設有上面五題）：',
        '{',
        '  "weather": { "reason": "資料提到窗外烏雲密布", "answer": "rain" },',
        '  "items": { "answer": ["key", "coin"] },',
        '  "nickname": { "answer": "小書呆" },',
        '  "pages": { "answer": 120 },',
        '  "npcs": { "answer": [ { "name": "老陳", "role": "friend" } ] }',
        '}',
      ].join('\n')

      const DEFAULT_TEXTS = {
        writer: {
          system: '你是這個故事的作者。依照本輪大綱與提供的資料，用自然的小說文筆寫出正文；不寫出大綱以外的重大結果，不替玩家角色做決定。若下方的寫作設定另有規定，以其為準。',
          // ① 預告接下來給什麼，② 表示準備好了；③ 前情和歷史接在後面（設計.md §6.2，2026-12-20 改）
          lead: '接下來我會先給你故事的前情摘要和最近的劇情原文，讓你了解目前的進展；看完劇情後，我會再給你本輪的大綱、參考資料和寫作要求。',
          ack: '好的，請提供前情和最近的劇情。',
          prologue: '【前情】故事從這裡開始。',
          // ④ 本輪末段各區的標題（設計.md §6.2）
          headers: {
            // ① 後面「其他插件的固定規則」的標題（M9a）
            pluginRules: '【其他插件的固定規則】以下是其他插件要求寫作時遵守的規則。',
            // ④ 外部段落區裡「指引（宿主 Guide）」的標題（有聲明、而且玩家把指引放行給寫作時才有）
            guide: '【指引】玩家與其他插件希望劇情往這些方向走；和本輪大綱衝突時以大綱為準。',
            // ④ 本輪末段最前面固定的一句（直通、fallback 輪也放）
            tail: '【本輪寫作】以上是到目前為止的劇情。接下來是本輪的大綱、參考資料與寫作要求，讀完後開始寫本輪正文。',
            preset: '【預設規則】',
            presetAssistant: '【預設規則（原為 AI 回覆）】',
            script: '【劇本與指引】',
            input: '【玩家本輪輸入】',
            reference: '【參考資料】',
            guidance: '【修改意見】（請照這些意見重寫本輪）',
            frontAssistant: '（以下原為 AI 回覆）',
            frontUser: '（以下原為使用者訊息）',
          },
        },
        outline: {
          header: '【本輪大綱】\n以下是本輪已裁定的結果，請照順序寫成正文。',
          footer: '除了上述結果，不要自行加入新的重大結果（勝負、傷亡、關係變化、獲得或失去物品）。',
          empty: '本輪沒有需要裁定的事件，請依玩家行動自然續寫。',
          end: '寫完這件事就結束本輪，不要往後推進。',
        },
        need: { must: '必須', may: '可略過', never: '不能寫成發生' },
        tone: { great: '大成功', good: '成功', mixed: '勉強成功', bad: '失敗', terrible: '慘敗' },
        polish: {
          title: '【寫作建議】（以上裁定結果為準，以下只是寫法上的建議）',
          rules: [
            '你是寫作顧問。下面會給你本輪已裁定的大綱，請在不改變任何結果的前提下，寫幾條寫法上的建議。',
            '可以：安排事件之間的過渡、節奏、場景切換；補角色反應的動機和情緒（和結果一致）；建議描寫重點、氣氛、對話要表達的意思；建議怎麼收在停止點。',
            '不可以：新增、刪除、改變任何事件和結果；加入大綱以外的重大結果；寫出標明不能發生的內容；推進到停止點之後；直接寫正文或完整台詞。',
            '只輸出條列的建議，不要重述大綱。',
          ].join('\n'),
        },
        fallback: { note: '本輪無預設事件裁定，請承接上文自然續寫。' },
        // 告知書記跳過的路徑清單開頭（設計.md §7.1 第 1 點）；後面一行一個路徑
        settle: {
          skip: '【正文前裁定】以下變量由程式結算，結算時不要修改它們（包括底下的子項目），其他變量照常依正文更新：',
          except: '上面路徑底下的這些例外，照常依正文更新：',
        },
        judge: {
          role: '你是這個故事的裁判。你的工作是根據提供的資料回答判定題，\n回答會交給程式決定劇情結果，不會直接給讀者看。',
          rules: [
            '規則：',
            '1. 只根據下面提供的資料和玩家輸入回答，不要自己補設定。',
            '2. 每一題獨立回答，題目之間不要互相影響。',
            '3. 單選、多選只能選題目列出的選項 id。',
            '4. 資料不足以判斷時，選最保守、最符合目前狀態的答案。',
            '5. 你不寫劇情，也不要在理由裡寫出劇情發展。',
          ].join('\n'),
          format: JUDGE_FORMAT,
          materialsHeader: '以下是判定用的資料，每份有代號，題目會註明依據哪幾份。',
          inputHeader: '本輪玩家輸入：',
          // 指引（宿主 Guide）放行給判定時，放在玩家輸入前面的標題（M9a）
          guideHeader: '【指引】玩家與其他插件希望劇情往這些方向走，判定時可以參考，但仍以資料和玩家輸入為準。',
          questionsHeader: '請回答以下 @{sys.count} 題：',
        },
        // 分卷摘要（設計.md §8.2）。volume、overview 是兩種請求的 system；其餘是請求和 ③ 前情裡的標題。
        // volumeTitle 的 {no}、{from}、{to} 換成卷號和涵蓋的存檔輪號。
        summary: {
          volume: [
            '你是這個故事的記錄員。下面是故事的一段原文，請把它壓縮成一卷劇情摘要，之後會代替原文交給作者。',
            '要求：',
            '1. 照時間順序寫，約 400～600 字，用第三人稱、過去式。',
            '2. 保留：發生的事和結果、人物的關係變化、得到或失去的重要東西、立下的約定、留下的伏筆和還沒解決的問題、地點的轉換。',
            '3. 人名、地名、物品名照原文寫，不要改名或自己取名。',
            '4. 不要評論、不要寫原文沒有的內容、不要推測之後會怎樣。',
            '5. 只輸出摘要本身，不要標題或其他說明。',
          ].join('\n'),
          overview: [
            '你是這個故事的記錄員。下面是舊的前情總覽和幾卷劇情摘要，請把它們合併成一份新的《前情總覽》。',
            '只輸出下面兩段，段名照寫：',
            '【里程碑與伏筆】',
            '條列：重大事件的結果、人物關係的轉折、立下的約定、留下的伏筆和還沒解決的問題。約佔三成篇幅。',
            '【劇情脈絡】',
            '照時間順序寫成連貫的敘述，約佔七成篇幅。',
            '要求：總長約 1500～2500 字；人名、地名、物品名照原文寫；越早的事寫得越簡略，但伏筆和約定不能丟。',
          ].join('\n'),
          sourceHeader: '【要壓縮的原文】',
          contextHeader: '【上一卷摘要】（只供銜接參考，不要寫進這一卷）',
          overviewHeader: '【前情總覽】',
          volumeTitle: '【第 {no} 卷（第 {from}～{to} 輪）】',
          prologueHeader: '【前情】以下是較早劇情的摘要，之後是最近的原文。',
          milestonesTitle: '【里程碑與伏筆】',
          contextTitle: '【劇情脈絡】',
        },
      }

      // 只能在用戶層、本局層設定的文字鍵（卡片寫了也不採用）。
      const TEXT_KEYS_NOT_ON_CARD = ['writer.system']

      return { DEFAULT_TEXTS, TEXT_KEYS_NOT_ON_CARD }
    })()
    // ---- lib/core/limits.js ----
    const __m_lib_core_limits = (() => {
      // 所有上限寫在這一張表（聲明規格.md §5.5），錯誤訊息引用它；調整數字只改這裡。

      // 玩家可改的五項：預設值與可改範圍（用戶層、本局層，設計.md §9.1）。
      const ADJUSTABLE_LIMITS = {
        loop: { default: 200, min: 50, max: 1000, label: '單一迴圈的次數' },
        events: { default: 40, min: 10, max: 100, label: '每輪事件數' },
        each: { default: 30, min: 5, max: 100, label: '單一判斷的 each 展開題數' },
        judgments: { default: 120, min: 20, max: 300, label: '每輪模糊題總數' },
        collect: { default: 500, min: 50, max: 2000, label: 'collect、pick 的結果筆數' },
      }

      // 不可改的安全底線。
      const FIXED_LIMITS = {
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
      const STORAGE_LIMITS = {
        recordBytes: 60000,       // saveTurnData／publishOutput 單筆門檻（宿主 64 KB）
        gameDataBytes: 256 * 1024,
        gameRuleCopyBytes: 200 * 1024, // 本局資料總量超過就拒絕存本局副本
      }

      /** 依目前生效的設定算出五項上限；超出可改範圍的值夾回範圍內。 */
      function effectiveLimits(limitsSetting) {
        const out = {}
        for (const [key, spec] of Object.entries(ADJUSTABLE_LIMITS)) {
          const raw = limitsSetting && typeof limitsSetting[key] === 'number' ? limitsSetting[key] : spec.default
          out[key] = Math.min(spec.max, Math.max(spec.min, Math.round(raw)))
        }
        return out
      }

      return { ADJUSTABLE_LIMITS, FIXED_LIMITS, STORAGE_LIMITS, effectiveLimits }
    })()
    // ---- lib/core/known-plugins.js ----
    const __m_lib_core_known_plugins = (() => {
      // 已知插件（架構.md §7.6 M9a 決定、設計.md §9.2）：放行表一直列出，就算這一輪沒送段落；有中文名稱和說明。
      // 一個插件的兩部分各放一區：
      // - 固定規則（宿主的 promptSection）：寫作請求 ① 前置引導詞後面的「其他插件的固定規則」，只給寫作。
      // - 每輪段落（宿主的 turnSection、worldbookSource）：④ 本輪末段的外部段落區（或作者指定的預設區）。
      // 一個插件一個開關（allowSections.writer.<id>），同時管兩區。
      // 宿主目前沒有接口讓正文生成器讀 promptSection，舞台中途的名冊更新也拿不到（宿主問題回報 2），
      // 所以每個已知插件的「固定規則」先回空，不預填猜的文字；之後只改 fixedRules。
      // 成長記錄的使用說明和〈角色現況〉在同一個每輪段落裡，放行就一起進來。

      /** 舞台：宿主內建功能，管理上當成插件。固定部分（對白格式）已經從常駐世界書帶到。 */
      const STAGE_ID = 'dsh-tavern:stage'
      /** 成長記錄：每輪段落已接上；growth 材料還沒接。 */
      const GROWTH_ID = 'dsh-tavern-growth'
      /**
       * 指引（宿主 Guide）：宿主把玩家手動加的和各插件 guideSource 的指引合成一段 <user_guide>，
       * 不標是哪個插件（domain/turn-guides.js），所以整份一列。有聲明時判定預設開、寫作預設關（sectionAllowed 的預設正好如此）。
       */
      const GUIDE_ID = 'tavern:guide'

      /**
       * targets：放行表要顯示的對象；placement：要不要顯示「放在」；defaultAllow：三層都沒設時也放行的對象（判定本來就預設放行，不用寫）。
       * fixedRules({ gameId })：這個插件的固定規則文字；目前全部回空。
       */
      const KNOWN_PLUGINS = Object.freeze([
        Object.freeze({
          id: STAGE_ID, name: '舞台（宿主內建）', targets: ['writer'], placement: false,
          note: '對白格式說明由常駐世界書帶入，不受這個開關影響；局中新登場角色的名冊更新，宿主還沒開放給插件。',
          fixedRules: () => '',
        }),
        Object.freeze({
          id: GROWTH_ID, name: '成長記錄', targets: ['writer', 'polish', 'judge'], placement: true, defaultAllow: ['writer'],
          note: '帶入它的使用說明和〈角色現況〉。寫作預設放行，潤飾預設屏蔽。',
          fixedRules: () => '',
        }),
        Object.freeze({
          id: GUIDE_ID, name: '指引（宿主 Guide）', targets: ['writer', 'judge'], placement: false,
          note: '含玩家手動加的和側邊導演等插件的指引，宿主合在一起給，無法分開。有聲明的卡預設給判定、不給寫作；沒有聲明的卡照原生放在預設區之後。',
          fixedRules: () => '',
        }),
      ])

      function knownPlugin(id) {
        return KNOWN_PLUGINS.find(item => item.id === id) || null
      }

      /** 三層都沒設時放不放行（設計 §9.2）：判定放行；寫作、潤飾屏蔽，除非已知插件另外寫了 defaultAllow。 */
      function defaultAllowed(target, id) {
        const known = knownPlugin(id)
        return target === 'judge' || !!(known && known.defaultAllow && known.defaultAllow.includes(target))
      }

      /** 放行表要列的插件：已知插件在前（固定順序），偵測到的其他插件照 ID 排在後面。 */
      function pluginList(seen) {
        const known = KNOWN_PLUGINS.map(item => item.id)
        const others = [...new Set(Array.isArray(seen) ? seen : [])].filter(id => typeof id === 'string' && id && !known.includes(id)).sort()
        return [...known, ...others]
      }

      /** 每段固定規則最多幾字（比照宿主 promptSection 的 8000 字）。 */
      const FIXED_RULES_MAX = 8000

      /**
       * 寫作請求 ① 後面的固定規則：放行給寫作、而且有內容的已知插件，照插件 ID 排序，每段截到 8000 字。
       * allowed(id)：寫作放不放行。回傳 [{ id, title, text }]。
       */
      function fixedRulesFor({ gameId, allowed }) {
        const out = []
        for (const plugin of [...KNOWN_PLUGINS].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
          if (!allowed(plugin.id)) continue
          let text = ''
          try { text = String(plugin.fixedRules({ gameId }) || '').trim() } catch (error) { text = '' }
          if (!text) continue
          out.push({ id: plugin.id, title: '【' + plugin.name + '】', text: text.slice(0, FIXED_RULES_MAX) })
        }
        return out
      }

      /** 固定規則區沒有內容時，結構樹上的說明。 */
      const FIXED_RULES_EMPTY = '目前沒有內容：宿主還沒開放其他插件的固定規則（promptSection）。'

      return { STAGE_ID, GROWTH_ID, GUIDE_ID, KNOWN_PLUGINS, knownPlugin, defaultAllowed, pluginList, FIXED_RULES_MAX, fixedRulesFor, FIXED_RULES_EMPTY }
    })()
    // ---- lib/core/settings.js ----
    const __m_lib_core_settings = (() => {
      // 三層設定合併（設計.md §9.1）：插件內建 < 用戶 < 卡片 < 本局，一般設定逐項（逐鍵）覆蓋。
      // 規則（stages、materials…）不在這裡：規則整份取用，見 rules.js。

      const { DEFAULT_TEXTS, TEXT_KEYS_NOT_ON_CARD } = __m_lib_core_texts
      const { ADJUSTABLE_LIMITS } = __m_lib_core_limits
      const { defaultAllowed } = __m_lib_core_known_plugins

      const LAYERS = ['user', 'card', 'game']

      const limitDefaults = {}
      for (const [key, spec] of Object.entries(ADJUSTABLE_LIMITS)) limitDefaults[key] = spec.default

      const DEFAULT_SETTINGS = {
        models: { judge: null, polish: null, writer: null, summary: null },
        timeouts: { judgeTotal: 120, judgeCall: 45, polish: 40, summary: 120 },
        calls: { maxOutput: 1500, maxInput: 10000, maxQuestions: 20, parallel: 2, perTurn: 12 },
        history: { keep: 15000, low: 25000, high: 40000, summaryTotal: 8000, maxVolumes: 10 },
        limits: limitDefaults,
        texts: DEFAULT_TEXTS,
        polish: { enabled: false },
        allowSections: { writer: {}, polish: {}, judge: {} },
        sectionPlacement: {},
        presetEntries: {},
        display: { turnSummary: true, streamPreview: true, previewInterval: 0.5, fullRecord: false, language: 'auto' },
      }

      // 每個頂層鍵能在哪幾層設定。
      const SETTING_LAYERS = {
        models: ['user', 'game'],
        timeouts: ['user', 'game'],
        calls: ['user', 'game'],
        history: ['user', 'game'],
        limits: ['user', 'game'],
        texts: ['user', 'card', 'game'],
        polish: ['user', 'card', 'game'],
        allowSections: ['user', 'card', 'game'],
        sectionPlacement: ['user', 'card', 'game'],
        presetEntries: ['user', 'game'],
        display: ['user', 'game'],
      }

      // 比整組更嚴的個別設定：介面語言是整個插件的介面，只放用戶層。
      const PATH_LAYERS = { 'display.language': ['user'] }

      // 數值設定的範圍（超出就忽略並提醒）。
      const NUMBER_RANGES = {
        'timeouts.judgeTotal': [10, 600], 'timeouts.judgeCall': [5, 300], 'timeouts.polish': [5, 300], 'timeouts.summary': [10, 600],
        'calls.maxOutput': [200, 20000], 'calls.maxInput': [1000, 200000], 'calls.maxQuestions': [1, 100],
        'calls.parallel': [1, 16], 'calls.perTurn': [1, 200],
        'history.keep': [1000, 200000], 'history.low': [2000, 400000], 'history.high': [3000, 800000],
        'history.summaryTotal': [1000, 60000], 'history.maxVolumes': [2, 100],
        'display.previewInterval': [0.2, 5],
      }
      for (const [key, spec] of Object.entries(ADJUSTABLE_LIMITS)) NUMBER_RANGES['limits.' + key] = [spec.min, spec.max]

      const ENUMS = { 'display.language': ['auto', 'hant', 'hans'] }
      // 鍵名不固定的物件：鍵是插件 ID 或條目 ID，值是列舉或是非。
      const MAP_VALUES = {
        'allowSections.writer': ['allow', 'block'],
        'allowSections.polish': ['allow', 'block'],
        'allowSections.judge': ['allow', 'block'],
        sectionPlacement: ['external', 'preset'],
        presetEntries: 'boolean',
      }
      // 模型設定整筆當一個值，不再往下逐鍵合併。
      const LEAF_OBJECTS = ['models.judge', 'models.polish', 'models.writer', 'models.summary']

      function isPlainObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }

      function validModel(value) {
        return value === null || (isPlainObject(value) && typeof value.provider === 'string' && typeof value.model === 'string'
          && Object.keys(value).every(key => ['provider', 'model', 'reasoningEffort'].includes(key)))
      }

      /**
       * 檢查一層的設定，回傳只含合法項目的副本和提醒。
       * layer：user／card／game。卡片層多一條規則：texts.writer.system 不採用，polish 只認 enabled。
       */
      function sanitizeLayer(raw, layer) {
        const warnings = []
        const clean = {}
        if (raw === undefined || raw === null) return { clean, warnings }
        if (!isPlainObject(raw)) return { clean, warnings: [{ path: '', message: '設定必須是物件' }] }
        for (const [key, value] of Object.entries(raw)) {
          if (!Object.prototype.hasOwnProperty.call(SETTING_LAYERS, key)) {
            warnings.push({ path: key, message: '不認得的設定「' + key + '」，已忽略' })
            continue
          }
          if (!SETTING_LAYERS[key].includes(layer)) {
            warnings.push({ path: key, message: '「' + key + '」不能在' + layerName(layer) + '設定，已忽略' })
            continue
          }
          const out = sanitizeValue(key, value, DEFAULT_SETTINGS[key], layer, warnings)
          if (out !== undefined) clean[key] = out
        }
        return { clean, warnings }
      }

      function layerName(layer) {
        return layer === 'user' ? '插件設定' : layer === 'card' ? '卡片' : '本局'
      }

      function sanitizeValue(path, value, reference, layer, warnings) {
        if (LEAF_OBJECTS.includes(path)) {
          if (validModel(value)) return value
          warnings.push({ path, message: '模型設定要寫成 { provider, model, reasoningEffort? } 或 null' })
          return undefined
        }
        if (Object.prototype.hasOwnProperty.call(MAP_VALUES, path)) {
          if (!isPlainObject(value)) { warnings.push({ path, message: '必須是物件' }); return undefined }
          const allowed = MAP_VALUES[path]
          const out = {}
          for (const [key, item] of Object.entries(value)) {
            const ok = allowed === 'boolean' ? typeof item === 'boolean' : allowed.includes(item)
            if (ok) out[key] = item
            else warnings.push({ path: path + '.' + key, message: '值只能是 ' + (allowed === 'boolean' ? 'true／false' : allowed.join('／')) })
          }
          return out
        }
        if (path === 'polish' && layer === 'card') {
          // 卡片的 polish 其他欄位是規則，這裡只取 enabled。
          if (!isPlainObject(value)) { warnings.push({ path, message: '必須是物件' }); return undefined }
          return typeof value.enabled === 'boolean' ? { enabled: value.enabled } : undefined
        }
        if (isPlainObject(reference)) {
          if (!isPlainObject(value)) { warnings.push({ path, message: '必須是物件' }); return undefined }
          const out = {}
          for (const [key, item] of Object.entries(value)) {
            const childPath = path + '.' + key
            if (!Object.prototype.hasOwnProperty.call(reference, key)) {
              warnings.push({ path: childPath, message: '不認得的設定「' + childPath + '」，已忽略' })
              continue
            }
            if (layer === 'card' && TEXT_KEYS_NOT_ON_CARD.includes(childPath.replace(/^texts\./, ''))) {
              warnings.push({ path: childPath, message: '插件寫作規範只能在插件設定或本局設定，卡片寫了不採用' })
              continue
            }
            if (PATH_LAYERS[childPath] && !PATH_LAYERS[childPath].includes(layer)) {
              warnings.push({ path: childPath, message: '「' + childPath + '」不能在' + layerName(layer) + '設定，已忽略' })
              continue
            }
            const child = sanitizeValue(childPath, item, reference[key], layer, warnings)
            if (child !== undefined) out[key] = child
          }
          return out
        }
        if (Object.prototype.hasOwnProperty.call(ENUMS, path)) {
          if (ENUMS[path].includes(value)) return value
          warnings.push({ path, message: '值只能是 ' + ENUMS[path].join('／') })
          return undefined
        }
        if (typeof reference === 'number') {
          const range = NUMBER_RANGES[path]
          if (typeof value !== 'number' || !Number.isFinite(value) || (range && (value < range[0] || value > range[1]))) {
            warnings.push({ path, message: range ? '必須是 ' + range[0] + '～' + range[1] + ' 的數字' : '必須是數字' })
            return undefined
          }
          return value
        }
        if (typeof value !== typeof reference) {
          warnings.push({ path, message: '型別不符，應該是' + (typeof reference === 'string' ? '文字' : typeof reference === 'boolean' ? '是非' : typeof reference) })
          return undefined
        }
        return value
      }

      /** 從卡片聲明取出設定的部分（聲明最上層和規則並列，規格 §1.1）。 */
      function cardSettingsOf(declaration) {
        if (!isPlainObject(declaration)) return {}
        const out = {}
        for (const key of ['texts', 'polish', 'allowSections', 'sectionPlacement']) {
          if (Object.prototype.hasOwnProperty.call(declaration, key)) out[key] = declaration[key]
        }
        // 卡片不能設的設定鍵也收進來，讓 sanitizeLayer 給出提醒。
        for (const key of ['models', 'timeouts', 'calls', 'history', 'limits', 'presetEntries', 'display']) {
          if (Object.prototype.hasOwnProperty.call(declaration, key)) out[key] = declaration[key]
        }
        return out
      }

      /**
       * 合併三層。回傳 value（完整設定）、sources（每個葉節點的來源：builtin／user／card／game）、warnings。
       * layers：{ user, card, game }，card 是 cardSettingsOf(聲明) 的結果。
       */
      function mergeSettings(layers = {}) {
        const warnings = []
        const value = deepClone(DEFAULT_SETTINGS)
        const sources = {}
        markSources(value, '', 'builtin', sources)
        const cleanByLayer = {}
        for (const layer of LAYERS) {
          const { clean, warnings: layerWarnings } = sanitizeLayer(layers[layer], layer)
          for (const warning of layerWarnings) warnings.push({ layer, ...warning })
          cleanByLayer[layer] = clean
          overlay(value, clean, '', layer, sources)
        }
        applyPlayerBlock(value, cleanByLayer, sources)
        return { value, sources, warnings }
      }

      // 玩家屏蔽優先（設計.md §9.2）：用戶層屏蔽、本局層沒設時，卡片的放行不能蓋過它。
      function applyPlayerBlock(value, cleanByLayer, sources) {
        const user = cleanByLayer.user && cleanByLayer.user.allowSections
        if (!user) return
        const game = (cleanByLayer.game && cleanByLayer.game.allowSections) || {}
        for (const target of Object.keys(user)) {
          for (const [pluginId, choice] of Object.entries(user[target])) {
            const gameSet = game[target] && Object.prototype.hasOwnProperty.call(game[target], pluginId)
            if (choice === 'block' && !gameSet) {
              value.allowSections[target][pluginId] = 'block'
              sources['allowSections.' + target + '.' + pluginId] = 'user'
            }
          }
        }
      }

      function overlay(target, source, prefix, layer, sources) {
        for (const [key, item] of Object.entries(source)) {
          const path = prefix ? prefix + '.' + key : key
          if (isPlainObject(item) && !LEAF_OBJECTS.includes(path) && isPlainObject(target[key])) {
            overlay(target[key], item, path, layer, sources)
          } else {
            target[key] = deepClone(item)
            for (const sourcePath of Object.keys(sources)) if (sourcePath.startsWith(path + '.')) delete sources[sourcePath]
            sources[path] = layer
          }
        }
      }

      function markSources(value, prefix, layer, sources) {
        for (const [key, item] of Object.entries(value)) {
          const path = prefix ? prefix + '.' + key : key
          if (isPlainObject(item) && !LEAF_OBJECTS.includes(path) && Object.keys(item).length) markSources(item, path, layer, sources)
          else sources[path] = layer
        }
      }

      /** 一個設定值的來源；沒有精確對應時往上找最近的。 */
      function sourceOf(sources, path) {
        let current = path
        while (current) {
          if (Object.prototype.hasOwnProperty.call(sources, current)) return sources[current]
          const cut = current.lastIndexOf('.')
          current = cut < 0 ? '' : current.slice(0, cut)
        }
        return 'builtin'
      }

      /** 外部插件對某個對象（writer／polish／judge）實際的放行結果（設計.md §9.2）。 */
      function sectionAllowed(settings, target, pluginId) {
        const value = settings.allowSections && settings.allowSections[target] && settings.allowSections[target][pluginId]
        if (value === 'allow') return true
        if (value === 'block') return false
        return defaultAllowed(target, pluginId)
      }

      function deepClone(value) {
        if (value === null || typeof value !== 'object') return value
        if (Array.isArray(value)) return value.map(deepClone)
        const out = {}
        for (const [key, item] of Object.entries(value)) out[key] = deepClone(item)
        return out
      }

      return { LAYERS, DEFAULT_SETTINGS, SETTING_LAYERS, PATH_LAYERS, sanitizeLayer, cardSettingsOf, mergeSettings, sourceOf, sectionAllowed, deepClone }
    })()
    // ---- src/client/settings-fields.js ----
    const __m_src_client_settings_fields = (() => {
      // 分層設定表單的欄位目錄（介面.md §8.2）：每一列設定是什麼控件、在哪個區塊、哪幾層能設。
      // 純資料和純函式，畫面（settings.js）和測試共用。鍵名、範圍和 lib/core/settings.js 一致。

      const { DEFAULT_SETTINGS, SETTING_LAYERS, PATH_LAYERS } = __m_lib_core_settings
      const { knownPlugin } = __m_lib_core_known_plugins
      const { DEFAULT_TEXTS, TEXT_KEYS_NOT_ON_CARD } = __m_lib_core_texts
      const { ADJUSTABLE_LIMITS } = __m_lib_core_limits
      const { ownText, LANGUAGES } = __m_src_client_strings

      // 這個檔案裡的名稱和說明都寫繁體，畫面顯示時用 ownText 照介面語言轉（介面.md §1.8）

      /** 層的先後（越後面越優先）：內建 < 插件（用戶） < 卡片 < 本局。 */
      const LAYER_ORDER = ['builtin', 'user', 'card', 'game']
      const LAYER_LABEL = { builtin: '內建', user: '插件', card: '卡片', game: '本局' }

      /** 層的名稱（照介面語言）。 */
      function layerLabel(layer) {
        return ownText(LAYER_LABEL[layer])
      }

      /** 區塊（照常用程度排，介面 §8.2.1）。advanced 的區塊預設收合並標「進階」。 */
      const GROUPS = [
        { id: 'models', title: '模型' },
        { id: 'polish', title: '潤飾' },
        { id: 'sections', title: '外部插件' },
        { id: 'writing', title: '寫作' },
        { id: 'texts', title: '提示詞文字' },
        { id: 'calls', title: '時限與呼叫上限' },
        { id: 'history', title: '歷史壓縮' },
        { id: 'display', title: '顯示' },
        { id: 'limits', title: '安全上限', advanced: true },
      ]

      // 提示詞文字的子分組（照 texts 的分組，介面 §8.2.3）
      const TEXT_GROUPS = [
        { id: 'writer', title: '寫作' },
        { id: 'outline', title: '大綱' },
        { id: 'need', title: '事件強度用詞' },
        { id: 'tone', title: '結果檔位用詞' },
        { id: 'polish', title: '潤飾' },
        { id: 'fallback', title: '沒有大綱時' },
        { id: 'summary', title: '分卷摘要' },
        { id: 'settle', title: '結算' },
        { id: 'judge', title: '模糊判定', advanced: true },
      ]

      // 每個文字鍵的名稱；沒列到的用鍵名
      const TEXT_LABELS = {
        'writer.system': '插件寫作規範（⓪）',
        'writer.lead': '前置引導詞（①）',
        'writer.ack': '確認回覆（②）',
        'writer.prologue': '還沒有摘要時的前情（③）',
        'writer.headers.pluginRules': '標題：其他插件的固定規則（①）',
        'writer.headers.guide': '標題：指引（放行給寫作時）',
        'writer.headers.tail': '本輪末段開頭（④）',
        'writer.headers.preset': '標題：預設規則',
        'writer.headers.presetAssistant': '標題：預設規則（原為 AI 回覆）',
        'writer.headers.script': '標題：劇本與指引',
        'writer.headers.input': '標題：玩家本輪輸入',
        'writer.headers.reference': '標題：參考資料',
        'writer.headers.guidance': '標題：修改意見',
        'writer.headers.frontAssistant': '標註：原為 AI 回覆',
        'writer.headers.frontUser': '標註：原為使用者訊息',
        'outline.header': '大綱開頭',
        'outline.footer': '大綱結尾',
        'outline.empty': '沒有事件時',
        'outline.end': '停止點',
        'need.must': '必須',
        'need.may': '可略過',
        'need.never': '不能寫成發生',
        'tone.great': '大成功',
        'tone.good': '成功',
        'tone.mixed': '勉強成功',
        'tone.bad': '失敗',
        'tone.terrible': '慘敗',
        'polish.title': '寫作建議的標題',
        'polish.rules': '潤飾規則',
        'fallback.note': '沒有大綱時的說明',
        'settle.skip': '告知書記跳過的開頭',
        'settle.except': '例外清單的開頭',
        'judge.role': '裁判角色',
        'judge.rules': '判定規則',
        'judge.format': '回答格式',
        'judge.materialsHeader': '材料區標題',
        'judge.inputHeader': '玩家輸入標題',
        'judge.guideHeader': '指引標題（放行給判定時）',
        'judge.questionsHeader': '題目區標題',
        'summary.volume': '壓一卷的規則',
        'summary.overview': '前情總覽的規則',
        'summary.sourceHeader': '標題：要壓縮的原文',
        'summary.contextHeader': '標題：上一卷摘要',
        'summary.overviewHeader': '標題：前情總覽',
        'summary.volumeTitle': '每卷的標題',
        'summary.prologueHeader': '③ 前情的開頭',
        'summary.milestonesTitle': '段名：里程碑與伏筆',
        'summary.contextTitle': '段名：劇情脈絡',
      }

      // 會打斷快取的文字（介面 §8.2.3）：⓪ 在 system，①② 在最前面，③ 前情
      const CACHE_TEXTS = { 'writer.system': 'system', 'writer.lead': 'lead', 'writer.ack': 'lead', 'writer.prologue': 'prologue', 'summary.prologueHeader': 'prologue' }

      function textFields() {
        const out = []
        const walk = (value, prefix) => {
          for (const [key, item] of Object.entries(value)) {
            const path = prefix ? prefix + '.' + key : key
            if (item && typeof item === 'object') { walk(item, path); continue }
            const group = path.split('.')[0]
            const layers = SETTING_LAYERS.texts.filter(layer => !(layer === 'card' && TEXT_KEYS_NOT_ON_CARD.includes(path)))
            out.push({
              path: 'texts.' + path, group: 'texts', textGroup: group, kind: 'text', label: TEXT_LABELS[path] || path,
              multiline: String(item).includes('\n') || String(item).length > 60, layers,
              cache: CACHE_TEXTS[path] || null, advanced: path === 'judge.format',
            })
          }
        }
        walk(DEFAULT_TEXTS, '')
        return out
      }

      const NUMBER_FIELDS = [
        { path: 'timeouts.judgeTotal', label: '整段裁定', unit: '秒', min: 10, max: 600, step: 5, group: 'calls' },
        { path: 'timeouts.judgeCall', label: '單次模糊呼叫', unit: '秒', min: 5, max: 300, step: 5, group: 'calls' },
        { path: 'timeouts.polish', label: '潤飾', unit: '秒', min: 5, max: 300, step: 5, group: 'calls' },
        { path: 'timeouts.summary', label: '分卷摘要', unit: '秒', min: 10, max: 600, step: 10, group: 'calls' },
        { path: 'calls.maxOutput', label: '每次呼叫的預估輸出上限', unit: '字', min: 200, max: 20000, step: 100, group: 'calls' },
        { path: 'calls.maxInput', label: '每次呼叫的輸入上限', unit: '字', min: 1000, max: 200000, step: 1000, group: 'calls' },
        { path: 'calls.maxQuestions', label: '每次呼叫的題數上限', unit: '題', min: 1, max: 100, step: 1, group: 'calls' },
        { path: 'calls.parallel', label: '同時呼叫上限', unit: '個', min: 1, max: 16, step: 1, group: 'calls', hint: '設 1 就是依序送出。' },
        { path: 'calls.perTurn', label: '每輪模糊呼叫上限', unit: '次', min: 1, max: 200, step: 1, group: 'calls' },
        { path: 'history.keep', label: '保留原文', unit: 'tokens', min: 1000, max: 200000, step: 500, group: 'history' },
        { path: 'history.low', label: '防抖下限', unit: 'tokens', min: 2000, max: 400000, step: 500, group: 'history' },
        { path: 'history.high', label: '強制上限', unit: 'tokens', min: 3000, max: 800000, step: 500, group: 'history' },
        { path: 'history.summaryTotal', label: '摘要總量', unit: 'tokens', min: 1000, max: 60000, step: 500, group: 'history' },
        { path: 'history.maxVolumes', label: '最多幾卷', unit: '卷', min: 2, max: 100, step: 1, group: 'history' },
        { path: 'display.previewInterval', label: '預覽更新間隔', unit: '秒', min: 0.2, max: 5, step: 0.1, group: 'display', hint: '越短預覽越即時，但推送越頻繁；手機上可以調長。', disabledWhen: { path: 'display.streamPreview', value: false } },
      ]

      const LIMIT_FIELDS = Object.entries(ADJUSTABLE_LIMITS).map(([key, spec]) => ({ path: 'limits.' + key, label: spec.label, unit: '', min: spec.min, max: spec.max, step: 1, group: 'limits' }))

      const SWITCH_FIELDS = [
        { path: 'polish.enabled', label: '潤飾', group: 'polish', hint: '寫作前先讓潤飾模型給寫法建議；卡片的聲明要有 polish 規則。' },
        { path: 'display.turnSummary', label: '每輪裁定摘要', group: 'display', hint: '每輪正文下方的「本輪裁定」。' },
        { path: 'display.streamPreview', label: '串流預覽', group: 'display', hint: '寫作時在輸入框上方即時預覽。' },
        { path: 'display.fullRecord', label: '查看完整裁定紀錄（含暗骰）', group: 'display', hint: '關閉時暗骰和隱藏數值會遮住。' },
      ]

      // 分段選擇：選項文字在字串表 set.language.*
      const CHOICE_FIELDS = [
        { path: 'display.language', label: '介面語言', group: 'display', options: LANGUAGES, optionKey: 'set.language.', hint: '自動：照瀏覽器語言，台灣、香港、澳門用繁體，其他用簡體。只改插件的畫面，不影響正文和送給模型的提示詞。' },
      ]

      const MODEL_FIELDS = [
        { path: 'models.judge', label: '判定模型', follow: 'background' },
        { path: 'models.polish', label: '潤飾模型', follow: 'background' },
        { path: 'models.summary', label: '分卷摘要模型', follow: 'background' },
        { path: 'models.writer', label: '寫作模型', follow: 'foreground' },
      ].map(field => ({ ...field, group: 'models', kind: 'model', hint: (field.follow === 'foreground' ? '沒設時用本局的前台模型和它的推理強度。' : '沒設時用本局的後台模型和它的推理強度。') + '選了模型才能調推理強度。' }))

      function topOf(path) {
        return path.split('.')[0]
      }

      /** 全部欄位（固定的；放行表和預設條目是依資料動態產生，見 sectionFields、presetFields）。 */
      const FIELDS = [
        ...MODEL_FIELDS,
        ...CHOICE_FIELDS.map(field => ({ ...field, kind: 'choice' })),
        ...SWITCH_FIELDS.map(field => ({ ...field, kind: 'switch' })),
        ...NUMBER_FIELDS.map(field => ({ ...field, kind: 'number' })),
        ...LIMIT_FIELDS.map(field => ({ ...field, kind: 'number' })),
        ...textFields(),
      ].map(field => ({ layers: PATH_LAYERS[field.path] || SETTING_LAYERS[topOf(field.path)], ...field }))

      /** 顯示用的欄位：名稱、說明、單位照介面語言（預設條目的名稱是使用者的，不轉）。 */
      function shownField(field) {
        if (field.kind === 'preset') return field
        return { ...field, label: ownText(field.label), ...(field.hint ? { hint: ownText(field.hint) } : {}), ...(field.unit ? { unit: ownText(field.unit) } : {}) }
      }

      /** 設定路徑的名稱（設定表單用的那個，照介面語言）；找不到時就是路徑本身。 */
      function textLabel(path) {
        const field = FIELDS.find(item => item.path === path)
        return field ? ownText(field.label) : path
      }

      /** 這一層能設這個欄位嗎。 */
      function fieldOnLayer(field, layer) {
        return Array.isArray(field.layers) && field.layers.includes(layer)
      }

      /** 這一層顯示哪些區塊（介面 §8.2.1 的表）。 */
      function groupsFor(layer) {
        const tops = { models: 'models', polish: 'polish', sections: 'allowSections', writing: 'presetEntries', texts: 'texts', calls: 'timeouts', history: 'history', display: 'display', limits: 'limits' }
        return GROUPS.filter(group => SETTING_LAYERS[tops[group.id]].includes(layer))
      }

      /** 物件裡某個路徑的值；沒有時回傳 undefined。 */
      function valueAt(object, path) {
        let node = object
        for (const part of path.split('.')) {
          if (!node || typeof node !== 'object' || !Object.prototype.hasOwnProperty.call(node, part)) return undefined
          node = node[part]
        }
        return node
      }

      /** 這一層有沒有設這個路徑。 */
      function layerHas(values, path) {
        return valueAt(values, path) !== undefined
      }

      /** 一個路徑的來源（合併結果的 sources 往上找，和 lib/core/settings.js sourceOf 一樣）。 */
      function sourceAt(sources, path) {
        let current = path
        while (current) {
          if (sources && Object.prototype.hasOwnProperty.call(sources, current)) return sources[current]
          const cut = current.lastIndexOf('.')
          current = cut < 0 ? '' : current.slice(0, cut)
        }
        return 'builtin'
      }

      /** 這一層設了、但被更上層蓋掉（介面 §8.2.2 第 3 種；只出現在插件頁、卡片頁）。回傳蓋掉它的層或 null。 */
      function overriddenBy(layer, source, hasHere) {
        if (!hasHere || layer === 'game') return null
        return LAYER_ORDER.indexOf(source) > LAYER_ORDER.indexOf(layer) ? source : null
      }

      /** 這一層在某個區塊設了幾項。 */
      function countSet(values, fields) {
        return fields.filter(field => layerHas(values, field.path)).length
      }

      /** 搜尋（繁體、畫面上的字都比對得到）：標籤、路徑、說明、單位，和畫面另外畫的文字（extra，例如框下的快取提示）裡有就算。 */
      function matches(field, query, extra = []) {
        const q = String(query || '').trim().toLowerCase()
        if (!q) return true
        const shown = shownField(field)
        return [field.label, shown.label, field.path, field.hint || '', shown.hint || '', shown.unit || '', ...extra].some(text => String(text).toLowerCase().includes(q))
      }

      /**
       * 放行表的欄位：一個插件三個對象＋放在哪一區（介面 §8.2.3）。
       * 已知插件（known-plugins.js）只列它有的對象，「放在」也看它要不要；搜尋時中文名稱也比對得到。
       */
      function sectionFields(plugins) {
        const out = []
        for (const plugin of plugins) {
          const known = knownPlugin(plugin)
          const name = known ? known.name : plugin
          for (const target of known ? known.targets : ['writer', 'polish', 'judge']) {
            out.push({ path: 'allowSections.' + target + '.' + plugin, group: 'sections', kind: 'allow', plugin, target, label: name + ' ' + target, hint: plugin, layers: SETTING_LAYERS.allowSections })
          }
          if (!known || known.placement) out.push({ path: 'sectionPlacement.' + plugin, group: 'sections', kind: 'placement', plugin, label: name + ' 放在', hint: plugin, layers: SETTING_LAYERS.sectionPlacement })
        }
        return out
      }

      /** 預設條目的欄位（介面 §8.2.3「寫作」）。 */
      function presetFields(entries) {
        return entries.map(entry => ({ path: 'presetEntries.' + entry.key, group: 'writing', kind: 'preset', entry, label: entry.name, layers: SETTING_LAYERS.presetEntries }))
      }

      /** 內建值（畫面顯示「來自 內建」時用）。 */
      function builtinAt(path) {
        return valueAt(DEFAULT_SETTINGS, path)
      }

      /** 模型設定和下拉值互轉：跟隨是 ''。 */
      function modelKey(model) {
        return model && typeof model === 'object' && model.provider && model.model ? model.provider + '\u0000' + model.model : ''
      }
      function modelFromKey(key) {
        if (!key) return null
        const cut = key.indexOf('\u0000')
        return cut < 0 ? null : { provider: key.slice(0, cut), model: key.slice(cut + 1) }
      }

      /** 數字輸入：解析並檢查範圍。回傳 { ok, value, message }。 */
      function parseNumber(text, field) {
        const value = Number(String(text).replace(/,/g, '').trim())
        if (String(text).trim() === '' || !Number.isFinite(value)) return { ok: false, message: ownText('要填數字') }
        if (value < field.min || value > field.max) return { ok: false, message: ownText('要在 ' + field.min + '～' + field.max + ' 之間') }
        return { ok: true, value }
      }

      return { LAYER_ORDER, LAYER_LABEL, layerLabel, GROUPS, TEXT_GROUPS, FIELDS, shownField, textLabel, fieldOnLayer, groupsFor, valueAt, layerHas, sourceAt, overriddenBy, countSet, matches, sectionFields, presetFields, builtinAt, modelKey, modelFromKey, parseNumber }
    })()
    // ---- src/client/settings.js ----
    const __m_src_client_settings = (() => {
      // 設定分頁（介面.md §7.3、§8.2、§8.3.3）：本局（B2）、卡片（B3）、插件（B4）都用同一個分層設定表單，參數是「編輯哪一層」。
      // 存法照 §2.4：開關、下拉、分段選擇一改就存；數字在離開輸入框或按 Enter 時存；多行文字逐框 [取消] [儲存]。
      // 規則區（上半部）在 rules-area.js（介面 §8.3，M8a）；這裡是下半部的分層設定表單。

      const { t, num, ownText, messageText } = __m_src_client_strings
      const { FIELDS, TEXT_GROUPS, layerLabel, shownField, fieldOnLayer, groupsFor, valueAt, layerHas, sourceAt, overriddenBy, countSet, matches, sectionFields, presetFields, builtinAt, textLabel, modelKey, modelFromKey, parseNumber } = __m_src_client_settings_fields
      const { knownPlugin, defaultAllowed } = __m_lib_core_known_plugins

      /** 放行表一個對象實際的結果（設計 §9.2）：allow／block。 */
      function allowResult(value, target, plugin) {
        return value === 'allow' || value === 'block' ? value : defaultAllowed(target, plugin) ? 'allow' : 'block'
      }

      /** 規則狀態行的文字（介面 §8.3）。check 是 status 的 cardCheck／copyCheck。 */
      function checkLine(check) {
        if (!check) return t('set.rules.noDeclaration')
        if (!check.ok) return t('set.rules.errors', { n: check.errors.length })
        return t('set.rules.ok') + (check.warnings.length ? t('set.rules.warnings', { n: check.warnings.length }) : '')
      }

      /**
       * 打到一半的內容。開始打字時記住底下的值：存之前底下已經換成別的值（卡片在別處改過），
       * changed() 回 true 一次，提醒過後再存就照玩家的意思蓋過去。
       */
      function useDraft(React, value) {
        const [draft, setState] = React.useState(null)
        const base = React.useRef(null)
        if (draft !== null && draft === value) base.current = value
        const setDraft = next => {
          if (draft === null || next === null) base.current = value
          setState(next)
        }
        const changed = () => {
          if (draft === null || base.current === value) return false
          base.current = value
          return true
        }
        return { draft, setDraft, changed }
      }

      function createSettings(React, { ui, store, hooks, rulesArea }) {
        const h = React.createElement
        const { Button, Tag, Notice, Dropdown, Frame, Collapsible, confirm, MoreMenu } = ui
        const { useQuery, useLanguage } = hooks
        const components = ui.components || {}

        function Switch({ label, checked, onChange, disabled }) {
          if (components.Switch) return h(components.Switch, { label, checked: !!checked, onChange, disabled })
          return h('label', { className: 'pj-switch' },
            h('input', { type: 'checkbox', role: 'switch', 'aria-label': label, checked: !!checked, disabled, onChange: event => onChange(event.target.checked) }),
            h('span', { className: 'pj-switch-track', 'aria-hidden': true }))
        }

        // 設定列的分段選擇：用自己的（ui.Segmented），宿主的不帶樣式（介面 §3.1）
        function Choice({ label, value, options, onChange, disabled }) {
          return h(ui.Segmented, { label, value, options, onChange, size: 'mini', disabled })
        }

        // 搜尋框（介面 §3.1）：宿主的 SearchBox 本身不帶樣式，外觀由 pj-search 補
        function Search({ value, onChange }) {
          const icon = h('svg', { className: 'pj-search-icon', viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true },
            h('circle', { cx: 7, cy: 7, r: 4.5, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 }),
            h('path', { d: 'M10.4 10.4 13.5 13.5', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }))
          const input = components.SearchBox
            ? h(components.SearchBox, { bare: true, label: t('set.search'), inputClassName: 'pj-search-input', value, onChange })
            : h('input', { type: 'search', className: 'pj-search-input', 'aria-label': t('set.search'), placeholder: t('set.search'), value, onChange: event => onChange(event.target.value) })
          return h('label', { className: 'pj-search' }, icon, input)
        }

        // ---- 一列設定 ----

        /** 設定列的外框（介面 §8.2.2）：標籤、來源、控件、說明、清除這一層、被上層蓋掉的提示、錯誤。 */
        function Row({ field, ctx, children, wide, valueText }) {
          const { layer, data, errors, onClear, onGoto, disabled } = ctx
          const here = layerHas(data.layers[layer].values, field.path)
          const source = sourceAt(data.sources, field.path)
          const over = overriddenBy(layer, source, here)
          const error = errors[field.path]
          return h('div', { className: 'pj-set-row' + (wide ? ' pj-set-wide' : '') + (here ? '' : ' pj-set-inherited') + (error ? ' pj-set-error' : ''), 'data-path': field.path },
            h('div', { className: 'pj-set-label' },
              h('span', { className: 'pj-set-name' }, field.label),
              here ? h(Tag, { tone: 'accent' }, layerLabel(layer)) : h('span', { className: 'pj-muted pj-set-from' }, t('set.from', { layer: layerLabel(source) }))),
            h('div', { className: 'pj-set-control' }, children),
            field.hint ? h('p', { className: 'pj-muted pj-set-hint' }, field.hint) : null,
            over ? h('p', { className: 'pj-set-over' }, t('set.overridden', { layer: layerLabel(over), value: valueText ? valueText(valueAt(data.value, field.path)) : '' }), ' ',
              h(Button, { kind: 'link', onClick: () => onGoto(over) }, t('set.goto', { layer: layerLabel(over) }))) : null,
            error ? h('p', { className: 'pj-set-message', role: 'alert' }, messageText(error.message), ' ', h(Button, { kind: 'link', onClick: error.retry }, t('common.retry'))) : null,
            here && !disabled ? h('div', { className: 'pj-set-foot' }, h(Button, { kind: 'link', onClick: () => onClear(field.path) }, '↺ ' + t('set.clear'))) : null)
        }

        /** 顯示用的值：這一層有設用這一層的，沒有用合併結果（淡色）。 */
        function shown(ctx, field) {
          const values = ctx.data.layers[ctx.layer].values
          return layerHas(values, field.path) ? valueAt(values, field.path) : valueAt(ctx.data.value, field.path)
        }

        function SwitchRow({ field, ctx }) {
          const value = shown(ctx, field)
          const off = field.disabledWhen && valueAt(ctx.data.value, field.disabledWhen.path) === field.disabledWhen.value
          return h(Row, { field, ctx, valueText: v => (v ? t('set.on') : t('set.off')) },
            h(Switch, { label: field.label, checked: value === true, disabled: ctx.disabled || off, onChange: next => ctx.onSave(field.path, next) }))
        }

        function ChoiceRow({ field, ctx }) {
          const text = value => t(field.optionKey + value)
          return h(Row, { field, ctx, valueText: text },
            h(Choice, { label: field.label, value: shown(ctx, field), disabled: ctx.disabled, options: field.options.map(value => ({ value, label: text(value) })), onChange: next => ctx.onSave(field.path, next) }))
        }

        function NumberRow({ field, ctx }) {
          const value = shown(ctx, field)
          const { draft, setDraft, changed } = useDraft(React, value)
          const [problem, setProblem] = React.useState('')
          const off = ctx.disabled || (field.disabledWhen && valueAt(ctx.data.value, field.disabledWhen.path) === field.disabledWhen.value)
          const commit = text => {
            const parsed = parseNumber(text, field)
            if (!parsed.ok) { setProblem(parsed.message); return }
            setProblem('')
            const conflict = changed()
            setDraft(null)
            if (parsed.value !== value) ctx.onSave(field.path, parsed.value, conflict)
          }
          const step = delta => {
            const base = typeof value === 'number' ? value : field.min
            const next = Math.min(field.max, Math.max(field.min, Math.round((base + delta) * 10) / 10))
            if (next !== value) ctx.onSave(field.path, next)
          }
          return h(Row, { field, ctx, valueText: v => num(v) + (field.unit ? ' ' + field.unit : '') },
            h('div', { className: 'pj-number' },
              h(Button, { kind: 'small', disabled: off, 'aria-label': t('set.minus'), onClick: () => step(-field.step) }, '−'),
              h('input', {
                type: 'text', inputMode: 'decimal', className: 'pj-input pj-number-input', 'aria-label': field.label, disabled: off,
                value: draft !== null ? draft : String(value ?? ''),
                onChange: event => setDraft(event.target.value),
                onBlur: () => { if (draft !== null) commit(draft) },
                onKeyDown: event => { if (event.key === 'Enter') { event.preventDefault(); commit(event.target.value) } if (event.key === 'Escape') { setDraft(null); setProblem('') } },
              }),
              h(Button, { kind: 'small', disabled: off, 'aria-label': t('set.plus'), onClick: () => step(field.step) }, '＋'),
              field.unit ? h('span', { className: 'pj-muted' }, field.unit) : null),
            problem ? h('p', { className: 'pj-set-message', role: 'alert' }, problem) : null,
            h('p', { className: 'pj-muted pj-set-hint' }, t('set.range', { min: num(field.min), max: num(field.max) })))
        }

        function TextRow({ field, ctx }) {
          const value = String(shown(ctx, field) ?? '')
          const here = layerHas(ctx.data.layers[ctx.layer].values, field.path)
          const { draft, setDraft, changed } = useDraft(React, value)
          const [open, setOpen] = React.useState(here)
          const editing = draft !== null
          const firstLine = value.split('\n')[0]
          return h(Row, { field, ctx, wide: true, valueText: v => '「' + String(v || '').split('\n')[0].slice(0, 24) + '…」' },
            !open && !editing
              ? h('button', { type: 'button', className: 'pj-set-preview', disabled: ctx.disabled, onClick: () => setOpen(true) }, '「' + firstLine + (value.includes('\n') ? '…' : '') + '」')
              : h('div', { className: 'pj-set-text' },
                field.multiline
                  ? h('textarea', { className: 'pj-textarea', 'aria-label': field.label, disabled: ctx.disabled, rows: Math.min(12, Math.max(3, value.split('\n').length + 1)), value: editing ? draft : value, onChange: event => setDraft(event.target.value) })
                  : h('input', { type: 'text', className: 'pj-input', 'aria-label': field.label, disabled: ctx.disabled, value: editing ? draft : value, onChange: event => setDraft(event.target.value) }),
                h('p', { className: 'pj-muted pj-set-hint' }, t('set.chars', { n: num((editing ? draft : value).length) }) + (field.cache ? ' · ' + t('set.cache.' + field.cache) : '')),
                editing ? h('div', { className: 'pj-set-actions' },
                  h(Button, { kind: 'small', onClick: () => { setDraft(null); ctx.onDismiss(field.path) } }, t('common.cancel')),
                  h(Button, { kind: 'primary', disabled: draft === value, onClick: async () => { if (await ctx.onSave(field.path, draft, changed())) setDraft(null) } }, t('common.save'))) : null))
        }

        function ModelRow({ field, ctx }) {
          const value = shown(ctx, field)
          const models = ctx.data.models || {}
          const current = field.follow === 'foreground' ? models.foreground : models.background
          const followLabel = t(field.follow === 'foreground' ? 'set.model.followForeground' : 'set.model.followBackground')
            + (models.inGame && current && current.model ? t('set.model.current', { model: current.model }) : '')
          const options = [{ value: '', label: followLabel }]
          for (const group of models.catalog || []) {
            for (const model of group.models) options.push({ value: group.provider + '\u0000' + model.id, label: model.name, hint: group.providerName })
          }
          const key = modelKey(value)
          if (key && !options.some(item => item.value === key)) options.push({ value: key, label: value.model, hint: t('set.model.missing') })
          // 推理強度（設計 §9.1）：選了模型才查這個模型能選哪些；換模型時清掉（modelFromKey 只帶 provider、model）
          const reasoning = useQuery('model/reasoning', key ? { provider: value.provider, model: value.model } : {}, !!key)
          const efforts = reasoning.data && Array.isArray(reasoning.data.efforts) ? reasoning.data.efforts : []
          const effort = (value && value.reasoningEffort) || ''
          const effortOptions = [{ value: '', label: key ? t('set.effort.default') : t('set.effort.follow') }]
          if (effort && !efforts.some(item => item.id === effort)) effortOptions.push({ value: effort, label: effort, hint: t('set.model.missing') })
          for (const item of efforts) effortOptions.push({ value: item.id, label: item.name, hint: item.id === 'high' ? t('set.effort.recommended') : undefined })
          const effortNote = !key ? null
            : reasoning.error ? t('set.effort.error', { message: reasoning.error })
              : reasoning.data && !reasoning.data.available ? t('set.effort.unavailable')
                : reasoning.data && !efforts.length ? t('set.effort.none') : null
          const saveEffort = next => ctx.onSave(field.path, { provider: value.provider, model: value.model, ...(next ? { reasoningEffort: next } : {}) })
          const effortText = id => { const found = efforts.find(item => item.id === id); return found ? found.name : id }
          return h(Row, { field, ctx, valueText: v => (v && v.model ? v.model + (v.reasoningEffort ? ' · ' + effortText(v.reasoningEffort) : '') : followLabel) },
            h('div', { className: 'pj-set-model' },
              h(Dropdown, { label: field.label, value: key, options, disabled: ctx.disabled, onChange: next => ctx.onSave(field.path, modelFromKey(next)) }),
              h(Dropdown, { label: t('set.effort.label', { name: field.label }), value: effort, options: effortOptions, disabled: ctx.disabled || !key || !efforts.length, onChange: saveEffort })),
            effortNote ? h('p', { className: 'pj-muted pj-set-hint' }, effortNote) : null,
            models.inGame ? null : h('p', { className: 'pj-muted pj-set-hint' }, t('set.model.outside')))
        }

        function PresetRow({ field, ctx }) {
          const entry = field.entry
          const here = layerHas(ctx.data.layers[ctx.layer].values, field.path)
          const override = valueAt(ctx.data.value, field.path)
          const value = typeof override === 'boolean' ? override : entry.enabled
          const shownValue = here ? valueAt(ctx.data.layers[ctx.layer].values, field.path) : value
          if (entry.ejs) {
            return h('div', { className: 'pj-set-row pj-set-inherited' },
              h('div', { className: 'pj-set-label' }, h('span', { className: 'pj-set-name' }, entry.name)),
              h('p', { className: 'pj-muted' }, '— ' + t('set.preset.ejs')))
          }
          return h(Row, { field: { ...field, hint: entry.volatile ? '⚠ ' + t('set.preset.volatile') : null }, ctx, valueText: v => (v ? t('set.on') : t('set.off')) },
            h(Switch, { label: entry.name, checked: shownValue === true, disabled: ctx.disabled, onChange: next => ctx.onSave(field.path, next) }))
        }

        // ---- 區塊 ----

        // 搜尋或篩選開始時自動展開，之後點標題照樣收得起來（介面 §8.2.1）
        function useAutoOpen(forceOpen) {
          const [open, setOpen] = React.useState(!!forceOpen)
          React.useEffect(() => { if (forceOpen) setOpen(true) }, [forceOpen])
          return [open, setOpen]
        }

        function Group({ group, title, count, alerts, adjusted, forceOpen, layer, children }) {
          const [open, setOpen] = useAutoOpen(forceOpen)
          const isOpen = open
          const info = [count ? t('set.count', { layer: layerLabel(layer), n: count }) : '', alerts ? '⚠ ' + alerts : '', adjusted ? t('set.limits.adjusted') : '', group && group.advanced ? t('set.advanced') : ''].filter(Boolean).join(' · ')
          return h('section', { className: 'pj-set-group' + (isOpen ? ' pj-open' : '') },
            h('button', { type: 'button', className: 'pj-collapsible-head', 'aria-expanded': isOpen, onClick: () => setOpen(!open) },
              h('span', { className: 'pj-caret', 'aria-hidden': true }, isOpen ? '▾' : '▸'),
              h('span', { className: 'pj-collapsible-title' }, title),
              info ? h('span', { className: 'pj-collapsible-info' }, info) : null),
            isOpen ? h('div', { className: 'pj-collapsible-body' }, children) : null)
        }

        function fieldRow(source, ctx) {
          const field = shownField(source)
          const key = field.path
          if (field.kind === 'choice') return h(ChoiceRow, { key, field, ctx })
          if (field.kind === 'switch') return h(SwitchRow, { key, field, ctx })
          if (field.kind === 'number') return h(NumberRow, { key, field, ctx })
          if (field.kind === 'text') return h(TextRow, { key, field, ctx })
          if (field.kind === 'model') return h(ModelRow, { key, field, ctx })
          if (field.kind === 'preset') return h(PresetRow, { key, field, ctx })
          return null
        }

        /** 外部插件（放行表，介面 §8.2.3）：一個插件一張卡片。 */
        function SectionsGroup({ ctx, plugins, fields }) {
          const values = ctx.data.layers[ctx.layer].values
          const materials = ctx.data.pluginMaterials || []
          const others = plugins.filter(plugin => !knownPlugin(plugin)).length
          return h('div', { className: 'pj-set-plugins' },
            h('p', { className: 'pj-muted' }, others ? t('set.sections.found', { n: others }) : t('set.sections.none')),
            ctx.sectionsSaved ? h('p', { className: 'pj-set-hint', role: 'status' }, t('set.sections.applied')) : null,
            plugins.map(plugin => {
              const own = fields.filter(field => field.plugin === plugin)
              const used = materials.filter(item => item.plugin === plugin)
              const known = knownPlugin(plugin)
              return h('div', { key: plugin, className: 'pj-set-plugin' },
                h('div', { className: 'pj-set-plugin-head' }, known ? h('span', { className: 'pj-set-name' }, ownText(known.name)) : null, h('span', { className: 'pj-mono' + (known ? ' pj-muted' : '') }, plugin)),
                known && known.note ? h('p', { className: 'pj-muted pj-set-hint' }, ownText(known.note)) : null,
                own.map(field => {
                  const here = valueAt(values, field.path)
                  const source = sourceAt(ctx.data.sources, field.path)
                  if (field.kind === 'placement') {
                    const value = valueAt(ctx.data.value, field.path) || 'external'
                    return h('div', { key: field.path, className: 'pj-set-allow' },
                      h('span', { className: 'pj-set-name' }, t('set.sections.placement')),
                      h(Choice, { label: t('set.sections.placement'), value: here || value, disabled: ctx.disabled, options: [{ value: 'external', label: t('set.sections.external') }, { value: 'preset', label: t('set.sections.preset') }], onChange: next => ctx.onSave(field.path, next) }),
                      here ? h(Button, { kind: 'link', onClick: () => ctx.onClear(field.path) }, '↺') : null)
                  }
                  const result = allowResult(valueAt(ctx.data.value, field.path), field.target, plugin)
                  const playerBlock = field.target === 'judge' && result === 'block' && source === ctx.layer && ctx.layer !== 'card' && used.length
                  return h(React.Fragment, { key: field.path },
                    h('div', { className: 'pj-set-allow' },
                      h('span', { className: 'pj-set-name' }, t('set.sections.' + field.target)),
                      h(Choice, {
                        label: plugin + ' ' + t('set.sections.' + field.target), value: here || 'follow', disabled: ctx.disabled,
                        options: [{ value: 'follow', label: t('set.sections.follow') }, { value: 'allow', label: t('set.sections.allow') }, { value: 'block', label: t('set.sections.block') }],
                        onChange: next => (next === 'follow' ? ctx.onClear(field.path) : ctx.onSave(field.path, next)),
                      }),
                      h('span', { className: 'pj-muted' }, '→ ' + t('set.sections.' + result) + ' · ' + (source === 'builtin' ? layerLabel('builtin') : t('set.from', { layer: layerLabel(source) })))),
                    playerBlock ? h('p', { className: 'pj-set-over' }, '⚠ ' + t('set.sections.playerBlock', { names: used.map(item => '『' + item.name + '』').join('') })) : null,
                    ctx.errors[field.path] ? h('p', { className: 'pj-set-message', role: 'alert' }, messageText(ctx.errors[field.path].message), ' ', h(Button, { kind: 'link', onClick: ctx.errors[field.path].retry }, t('common.retry'))) : null)
                }))
            }))
        }

        /** 分層設定表單（介面 §8.2）。layer：user／card／game。 */
        function SettingsForm({ gameId, layer, onGoto, focus }) {
          const args = gameId ? { gameId } : {}
          const read = useQuery('settings', args)
          const [query, setQuery] = React.useState(focus ? textLabel(focus) : '')
          const [mine, setMine] = React.useState(false)
          const [errors, setErrors] = React.useState({})
          const [cardChanged, setCardChanged] = React.useState(false)
          const [saved, setSaved] = React.useState(false)
          const [sectionsSaved, setSectionsSaved] = React.useState(false)
          if (read.loading && !read.data) return h(Frame, { state: 'loading' })
          if (read.error && !read.data) return h(Frame, { state: 'error', message: read.error, onRetry: read.reload })
          const data = read.data
          if (!data || !data.layers[layer]) return h(Frame, { state: 'inactive', message: t('set.outside') })
          const info = data.layers[layer]
          const cardBlocked = layer === 'card' && (!info.declared || !info.writable)
          const disabled = !!info.readOnly || cardBlocked

          const dismiss = path => setErrors(previous => { const next = { ...previous }; delete next[path]; return next })
          // changed：打字途中這一欄在別處改過；先不存，讓玩家決定要不要蓋過去
          const run = async (path, body, changed = false) => {
            setSaved(false)
            setSectionsSaved(false)
            if (changed) {
              setErrors(previous => ({ ...previous, [path]: { message: t('set.fieldChanged'), retry: () => run(path, body) } }))
              return false
            }
            try {
              await store.action('settings/set', { layer, path, ...(gameId ? { gameId } : {}), ...(layer === 'card' ? { revision: info.revision } : {}), ...body })
              dismiss(path)
              setSaved(true)
              if (/^(allowSections|sectionPlacement)\./.test(path)) setSectionsSaved(true)
              await store.reload('settings', args)
              return true
            } catch (error) {
              if (error && error.code === 'PJ_CARD_CHANGED') setCardChanged(true)
              else setErrors(previous => ({ ...previous, [path]: { message: (error && error.message) || String(error), retry: () => run(path, body) } }))
              return false
            }
          }
          const ctx = { layer, data, errors, disabled, sectionsSaved, onGoto: target => onGoto && onGoto(target), onDismiss: dismiss, onSave: (path, value, changed) => run(path, { value }, changed), onClear: path => run(path, { clear: true }) }

          const filter = field => fieldOnLayer(field, layer) && matches(field, query, field.cache ? [t('set.cache.' + field.cache)] : []) && (!mine || layerHas(info.values, field.path))
          const forceOpen = !!query.trim() || mine
          const plugins = data.plugins || []
          const groups = groupsFor(layer).map(group => {
            if (group.id === 'sections') {
              const fields = sectionFields(plugins).filter(filter)
              if ((query.trim() || mine) && !fields.length) return null
              const alerts = layer === 'card' ? 0 : (data.pluginMaterials || []).filter(item => allowResult(valueAt(data.value, 'allowSections.judge.' + item.plugin), 'judge', item.plugin) === 'block' && sourceAt(data.sources, 'allowSections.judge.' + item.plugin) === layer).length
              return h(Group, { key: group.id, layer, group, title: ownText(group.title), count: countSet(info.values, fields), alerts, forceOpen }, h(SectionsGroup, { ctx, plugins: plugins.filter(plugin => fields.some(field => field.plugin === plugin)), fields }))
            }
            if (group.id === 'writing') {
              const preset = data.preset
              const fields = preset && preset.bound ? presetFields(preset.entries).filter(filter) : []
              if ((query.trim() || mine) && !fields.length) return null
              return h(Group, { key: group.id, layer, group, title: ownText(group.title), count: countSet(info.values, fields), forceOpen },
                !preset || !preset.bound ? h('p', { className: 'pj-muted' }, t('set.preset.none')) : h(React.Fragment, null,
                  h('p', { className: 'pj-muted' }, t('set.preset.bound', { name: preset.name || '—' })),
                  preset.error ? h(Notice, { tone: 'warn' }, messageText(preset.error)) : null,
                  ['middle', 'back'].map(phase => {
                    const rows = fields.filter(field => field.entry.phase === phase)
                    return rows.length ? h('div', { key: phase, className: 'pj-set-sub' }, h('div', { className: 'pj-set-subtitle' }, phase), rows.map(field => fieldRow(field, ctx))) : null
                  })))
            }
            const fields = FIELDS.filter(field => field.group === group.id).filter(filter)
            if (!fields.length) return null
            if (group.id === 'texts') {
              return h(Group, { key: group.id, layer, group, title: ownText(group.title), count: countSet(info.values, fields), forceOpen },
                TEXT_GROUPS.map(sub => {
                  const rows = fields.filter(field => field.textGroup === sub.id)
                  if (!rows.length) return null
                  return h(SubGroup, { key: sub.id, layer, title: ownText(sub.title), advanced: sub.advanced, count: countSet(info.values, rows), forceOpen }, rows.map(field => fieldRow(field, ctx)))
                }))
            }
            const adjusted = group.id === 'limits' && fields.some(field => valueAt(data.value, field.path) !== builtinAt(field.path))
            return h(Group, { key: group.id, layer, group, title: ownText(group.title), count: countSet(info.values, fields), adjusted, forceOpen },
              group.id === 'limits' ? h(Notice, { tone: 'warn' }, t('set.limits.warning')) : null,
              group.id === 'history' ? h('p', { className: 'pj-muted' }, t('set.history.order')) : null,
              fields.map(field => fieldRow(field, ctx)))
          }).filter(Boolean)

          return h('div', { className: 'pj-set' },
            h('div', { className: 'pj-set-head' },
              h('div', { className: 'pj-set-title' }, t('set.title.' + layer)),
              h('p', { className: 'pj-muted' }, t('set.intro.' + layer))),
            data.busy ? h(Notice, { tone: 'info' }, t('set.busy')) : null,
            cardChanged ? h(Notice, { tone: 'warn', action: h(Button, { kind: 'small', onClick: async () => { setCardChanged(false); await read.reload() } }, t('set.reload')) }, t('set.cardChanged')) : null,
            info.readOnly ? h(Notice, { tone: 'warn' }, t('set.readOnly')) : null,
            layer === 'card' && !info.declared ? h(Frame, { state: 'inactive', message: t('set.card.noDeclaration') }) : null,
            layer === 'card' && info.declared && !info.writable ? h(Notice, { tone: 'warn' }, t('set.card.notLibrary')) : null,
            layer === 'card' && info.declared && info.writable && !info.used ? h(Notice, { tone: 'warn' }, t('set.card.unused')) : null,
            layer === 'card' && cardBlocked ? null : h(React.Fragment, null,
              h('div', { className: 'pj-set-tools' },
                h(Search, { value: query, onChange: setQuery }),
                h('label', { className: 'pj-set-mine' }, h(Switch, { label: t('set.mine'), checked: mine, onChange: setMine }), h('span', null, t('set.mine')))),
              saved ? h('p', { className: 'pj-muted pj-set-saved', role: 'status' }, t('set.saved')) : null,
              groups.length ? groups : h(Frame, { state: 'empty', message: mine ? t('set.mineEmpty') : t('set.searchEmpty') })))
        }

        function SubGroup({ title, advanced, count, forceOpen, layer, children }) {
          const [open, setOpen] = useAutoOpen(forceOpen)
          const isOpen = open
          const info = [count ? t('set.count', { layer: layerLabel(layer), n: count }) : '', advanced ? t('set.advanced') : ''].filter(Boolean).join(' · ')
          return h('div', { className: 'pj-set-sub' + (isOpen ? ' pj-open' : '') },
            h('button', { type: 'button', className: 'pj-collapsible-head', 'aria-expanded': isOpen, onClick: () => setOpen(!open) },
              h('span', { className: 'pj-caret', 'aria-hidden': true }, isOpen ? '▾' : '▸'),
              h('span', { className: 'pj-collapsible-title' }, title),
              info ? h('span', { className: 'pj-collapsible-info' }, info) : null),
            isOpen ? h('div', { className: 'pj-collapsible-body' }, children) : null)
        }

        /** B2 本局。 */
        function GameTab({ gameId, onGoto, focus }) {
          return h('div', { className: 'pj-set-page' },
            h(rulesArea.GameRules, { gameId }),
            h(SettingsForm, { gameId, layer: 'game', onGoto, focus }))
        }

        /** B3 卡片。 */
        function CardTab({ gameId, onGoto, focus }) {
          return h('div', { className: 'pj-set-page' },
            h(rulesArea.CardRules, { gameId, onGoto }),
            h(SettingsForm, { gameId, layer: 'card', onGoto, focus }))
        }

        /** B4 插件：最上面設為預設正文生成器／切回酒館原生，再來是插件層的設定表單。 */
        function PluginTab({ gameId, onGoto, focus }) {
          useLanguage()
          const read = useQuery('settings', gameId ? { gameId } : {})
          const [busy, setBusy] = React.useState(false)
          const [message, setMessage] = React.useState('')
          const defaults = read.data && read.data.defaults
          const change = async active => {
            setBusy(true)
            setMessage('')
            try { await store.action('defaults/set', { active, ...(gameId ? { gameId } : {}) }); await store.reload('settings', gameId ? { gameId } : {}) } catch (error) { setMessage(messageText((error && error.message) || String(error))) } finally { setBusy(false) }
          }
          const canUse = !!(defaults && defaults.available)
          // ⋯ › 複製診斷資訊（M9a，介面 §8.2.4）：插件與宿主接口版本、這局最近事件；不含正文、提示詞、輸入
          const copyDiagnostics = async () => {
            setMessage('')
            try {
              const result = await store.action('diagnostics', gameId ? { gameId } : {})
              if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.writeText) { setMessage(t('set.copy.noClipboard')); return }
              await navigator.clipboard.writeText(result && result.text ? result.text : '')
              setMessage(t('diag.copied'))
            } catch (error) { setMessage(messageText((error && error.message) || String(error))) }
          }
          let hint = t('common.loading')
          if (defaults && !defaults.available) hint = t('set.defaults.unavailable', { reason: messageText(defaults.reason) })
          else if (defaults) hint = t('set.defaults.note') + (defaults.active ? ' ' + (defaults.hostRegex ? t('set.defaults.regexOn') : t('set.defaults.regexOff')) : '')
          return h('div', { className: 'pj-set-page' },
            h('div', { className: 'pj-set-page-tools' }, h(MoreMenu, { items: [{ label: t('diag.copy'), onSelect: () => { copyDiagnostics() } }] })),
            h('section', { className: 'pj-set-rules' },
              h('div', { className: 'pj-set-row pj-set-defaults' },
                h('div', { className: 'pj-set-label' }, h('span', { className: 'pj-set-name' }, t('set.defaults.title'))),
                h('div', { className: 'pj-set-control' }, h(Choice, {
                  label: t('set.defaults.title'), value: defaults && defaults.active ? 'plugin' : 'native', disabled: !canUse || busy,
                  options: [{ value: 'plugin', label: t('set.defaults.plugin') }, { value: 'native', label: t('set.defaults.native') }],
                  onChange: next => change(next === 'plugin'),
                })),
                h('p', { className: 'pj-muted pj-set-hint', role: 'status' }, hint)),
              message ? h('p', { className: 'pj-set-message', role: 'alert' }, message) : null),
            h(SettingsForm, { gameId, layer: 'user', onGoto, focus }))
        }

        return { GameTab, CardTab, PluginTab, SettingsForm }
      }

      return { allowResult, checkLine, useDraft, createSettings }
    })()
    // ---- src/client/parts.js ----
    const __m_src_client_parts = (() => {
      // 本插件專用組合（介面.md §5）：狀態一行、摘要、事件清單、變量變化清單。A1、A3、面板共用。

      const { t, num, messageText } = __m_src_client_strings

      /** 狀態一行的文字（A1 第一行、面板頂端）。 */
      function modeText(status) {
        if (!status) return ''
        if (status.missed) return t('mode.missed')
        if (status.mode === 'active') return t(status.source === 'copy' ? 'mode.activeCopy' : 'mode.active') + (status.warnings ? t('mode.warnings', { n: status.warnings }) : '')
        return t('mode.passthrough.' + (status.reason || 'none'))
      }

      /** 「第 N 輪」：N 是樓層數；算不出來（讀不到歷史、已經不在劇情裡）時寫 DSH 輪號（介面.md「輪號」）。 */
      function turnText(floor, turn) {
        return Number.isInteger(floor) ? t('turn.floor', { floor }) : t('turn.host', { turn: turn ?? '—' })
      }

      /** 「第 A～B 輪」：range 是 { from, to, floors: { from, to } | null }。 */
      function rangeText(range) {
        return range.floors ? t('turn.floorRange', range.floors) : t('turn.hostRange', { from: range.from, to: range.to })
      }

      /** 本輪摘要的標籤（介面 §8.1.1）：正常、沿用、fallback、直通、裁定中。 */
      function summaryTag(summary) {
        if (!summary) return { tone: 'muted', text: t('summary.passthrough') }
        if (summary.kind === 'running') return { tone: 'accent', text: t('summary.running') }
        if (summary.kind === 'fallback') return { tone: 'error', text: t('summary.fallback') }
        if (summary.reused) return { tone: 'accent', text: t('summary.reused') }
        return { tone: 'ok', text: t('summary.normal') }
      }

      /** 摘要的其餘部分：「4 個事件 · 改了 2 個變量」之類。full 為真時加階段數、呼叫次數、秒數。 */
      function summaryParts(summary, { full = false, settling = false } = {}) {
        if (!summary) return []
        const parts = []
        if (summary.rejudge > 0) parts.push(t('summary.rejudge', { n: summary.rejudge + 1 }))
        if (full && summary.stages) parts.push(t('summary.stages', { n: summary.stages }))
        if (full && summary.calls) parts.push(t('summary.calls', { n: summary.calls }))
        if (full && summary.seconds !== null && summary.seconds !== undefined) parts.push(t('summary.seconds', { n: summary.seconds }))
        if (summary.kind !== 'fallback') parts.push(t('summary.events', { n: summary.events }))
        if (summary.changes) parts.push(t('summary.changes', { n: summary.changes }))
        else if (summary.changes === null && settling) parts.push(t('summary.settling'))
        return parts
      }

      /** 一行變量變化：{ path, main, notes: [{ tone, text }] }。 */
      function changeLine(change) {
        const value = text => (text === null || text === undefined ? t('change.empty') : text)
        let main
        if (change.kind === 'push') main = t('change.push') + ' ' + value(change.value)
        else if (change.kind === 'new') main = t('change.new') + ' ' + value(change.to)
        else if (change.kind === 'delete') main = value(change.from) + ' → ' + t('change.delete')
        else if (change.kind === 'transient') main = t('change.transient')
        else if (change.kind === 'reverted') main = value(change.to)
        else main = value(change.from) + ' → ' + value(change.to)
        const notes = []
        if (change.reverted) notes.push({ tone: 'warn', text: change.scribe !== undefined && change.scribe !== null ? t('change.reverted', { value: change.scribe }) : t('change.revertedOnly') })
        if (change.rejected) notes.push({ tone: 'error', text: t('change.rejected') })
        return { path: change.path, main, notes }
      }

      function createParts(React, ui) {
        const h = React.createElement
        const { Tag } = ui

        function EventList({ events }) {
          const list = Array.isArray(events) ? events : []
          if (!list.length) return h('p', { className: 'pj-muted' }, t('records.noEvents'))
          return h('ul', { className: 'pj-events' }, list.map((event, index) => h('li', { key: index, className: 'pj-event' },
            h(Tag, { tone: event.need === 'never' ? 'error' : event.need === 'may' ? 'muted' : event.need === 'end' ? 'warn' : 'accent' }, t('need.' + (event.need || 'must'))),
            h('span', { className: 'pj-event-text' }, event.text))))
        }

        /** 變量變化清單（介面 §8.5.3）：本輪的在前，順延補上的另起一小段「第 N 輪補上」。 */
        function ChangeList({ changes }) {
          const list = Array.isArray(changes) ? changes : []
          if (!list.length) return h('p', { className: 'pj-muted' }, t('change.none'))
          const own = list.filter(item => !item.deferredFrom)
          const deferred = new Map()
          for (const item of list) if (item.deferredFrom) {
            if (!deferred.has(item.deferredFrom)) deferred.set(item.deferredFrom, { floor: item.deferredFromFloor, items: [] })
            deferred.get(item.deferredFrom).items.push(item)
          }
          const rows = items => h('ul', { className: 'pj-changes' }, items.map((change, index) => {
            const line = changeLine(change)
            return h('li', { key: index, className: 'pj-change' },
              h('span', { className: 'pj-change-path' }, line.path),
              h('span', { className: 'pj-change-value' }, line.main),
              line.notes.map((note, at) => h(Tag, { key: at, tone: note.tone }, note.text)))
          }))
          return h('div', null,
            own.length ? rows(own) : null,
            [...deferred.entries()].map(([turn, { floor, items }]) => h('div', { key: turn, className: 'pj-changes-deferred' },
              h('p', { className: 'pj-subhead' }, t('change.deferred', { turn: turnText(floor, turn) })), rows(items))))
        }

        /** 摘要一行：標籤＋其餘部分。 */
        function SummaryLine({ summary, full, settling }) {
          const tag = summaryTag(summary)
          const parts = summaryParts(summary, { full, settling })
          return h('span', { className: 'pj-summary' }, h(Tag, { tone: tag.tone }, tag.text), parts.length ? h('span', { className: 'pj-summary-rest' }, parts.join(' · ')) : null)
        }

        function cacheTag(node) {
          if (node.cached === true) return h(ui.Tag, { tone: 'ok' }, t('prompt.cached'))
          if (node.cached === false) return h(ui.Tag, { tone: 'muted' }, t('prompt.uncached'))
          return null
        }

        /** 提示詞結構樹的一區（介面 §8.1.3）：就地展開，最多兩層，區段 › 條目 › 原文。紀錄 › 提示詞和試跑結果共用。 */
        function PromptNode({ node, depth = 0 }) {
          const info = h('span', { className: 'pj-tree-info' }, t('prompt.chars', { n: num(node.chars) }), ' ', cacheTag(node))
          const className = 'pj-tree-node' + (depth ? ' pj-tree-nested' : '')
          if (Array.isArray(node.children)) {
            return h(ui.Collapsible, { title: messageText(node.label), info, className },
              () => node.children.map(child => h(PromptNode, { key: child.id, node: child, depth: depth + 1 })))
          }
          // empty：這一區目前沒有內容時的說明（例如 ① 後面的其他插件固定規則）
          return h(ui.Collapsible, { title: messageText(node.label), info, className: className + ' pj-tree-leaf' },
            () => (node.empty && !node.text ? h('p', { className: 'pj-muted' }, messageText(node.empty)) : h(ui.RawText, { text: node.text || '' })))
        }

        return { EventList, ChangeList, SummaryLine, PromptNode }
      }


      return { modeText, turnText, rangeText, summaryTag, summaryParts, changeLine, createParts }
    })()
    // ---- src/client/rules-area.js ----
    const __m_src_client_rules_area = (() => {
      // 規則區（介面.md §8.3）：卡片頁、本局頁的上半部。資料來自查詢 rule（lib/app/editor.js）。
      // - 規則摘要兩頁共用（§8.3.1）；載入檢查的完整清單放在摘要下面可展開的一行（面板沒有頁頂提醒區）。
      // - 有草稿時摘要上面多一行「有未生效的草稿」＋[繼續編輯] [丟棄草稿]。
      // - 「建立規則」先選起點（空白、簡單、複雜，設計 §10.2）再打開編輯器。
      // - 「試跑」到 M8b 才能按（架構 §7.6）。
      const { t, num, messageText } = __m_src_client_strings
      const { turnText } = __m_src_client_parts

      /** 「12/17 14:30」。 */
      function draftTime(at) {
        if (typeof at !== 'number') return '—'
        const date = new Date(at)
        const pad = value => String(value).padStart(2, '0')
        return (date.getMonth() + 1) + '/' + date.getDate() + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
      }

      /** 規則摘要的文字（測試和畫面共用）。 */
      function summaryLines(summary) {
        if (!summary) return null
        return {
          counts: t('rules.counts', { stages: summary.stages.length, materials: summary.materials, polish: summary.polish ? t('rules.polishOn') : t('rules.polishOff') }),
          estimate: summary.fuzzyCalls ? t('rules.estimate', { n: summary.fuzzyCalls, s: num(summary.slowest) }) : t('rules.estimateNone'),
          stages: summary.stages.map(stage => {
            const type = stage.type ? t('rules.type.' + stage.type) : t('rules.type.unknown')
            const count = stage.type ? t('rules.count.' + stage.type, { n: stage.count }) : null
            return { no: stage.index + 1, id: stage.id || '—', detail: [type, count, stage.hasWhen ? t('rules.when') : null].filter(Boolean).join(' · ') }
          }),
          outline: t('rules.outline', { outline: t('rules.outline.' + summary.outline), breakWhen: summary.breakWhen ? t('common.yes') : t('common.no') }),
        }
      }

      function createRulesArea(React, { ui, store, hooks, editor }) {
        const h = React.createElement
        const { Button, Tag, Notice, Frame, Collapsible, confirm, MoreMenu } = ui
        const { useQuery } = hooks
        const components = ui.components || {}

        function Switch({ label, checked, onChange, disabled }) {
          if (components.Switch) return h(components.Switch, { label, checked: !!checked, onChange, disabled })
          return h('label', { className: 'pj-switch' },
            h('input', { type: 'checkbox', role: 'switch', 'aria-label': label, checked: !!checked, disabled, onChange: event => onChange(event.target.checked) }),
            h('span', { className: 'pj-switch-track', 'aria-hidden': true }))
        }

        /** 載入檢查的清單（可展開）。 */
        function CheckList({ check }) {
          if (!check) return null
          const items = [...check.errors.map(item => ({ ...item, tone: 'error' })), ...check.warnings.map(item => ({ ...item, tone: 'warn' }))]
          if (!items.length) return null
          const title = (check.errors.length ? t('rules.status.error') + ' · ' + t('rules.draftErrors', { n: check.errors.length }) : '') +
            (check.warnings.length ? (check.errors.length ? ' · ' : '') + t('rules.status.warnCount', { n: check.warnings.length }) : '')
          return h(Collapsible, { title, className: 'pj-set-check pj-tone-' + (check.errors.length ? 'error' : 'warn') },
            () => h('ul', { className: 'pj-notes' }, items.map((item, index) => h('li', { key: index }, (item.tone === 'error' ? '✕ ' : '⚠ ') + (item.path ? item.path + '：' : '') + messageText(item.message))),
              check.more ? h('li', { className: 'pj-muted' }, t('set.rules.more', { n: check.more })) : null))
        }

        /** 規則摘要（§8.3.1）。 */
        function RuleSummary({ rule, faded }) {
          const lines = summaryLines(rule.summary)
          if (!lines) return null
          const status = rule.summary.status
          const tone = status === 'error' ? 'error' : status === 'warn' ? 'warn' : 'ok'
          const after = status === 'error' ? t('rules.status.errorHint') : status === 'warn' ? t('rules.status.warnCount', { n: rule.summary.warnings }) : null
          return h('div', { className: 'pj-rule-summary' + (faded ? ' pj-faded' : '') },
            h('p', { className: 'pj-rule-line' }, h(Tag, { tone }, t('rules.status.' + status)), ' ', lines.counts, after ? h('span', { className: 'pj-muted' }, ' · ' + after) : null),
            h('p', { className: 'pj-muted' }, lines.estimate),
            lines.stages.length
              ? h('ol', { className: 'pj-rule-stages' }, lines.stages.map(stage => h('li', { key: stage.no },
                h('span', { className: 'pj-rule-no' }, stage.no), h('code', { className: 'pj-rule-id' }, stage.id), h('span', { className: 'pj-muted' }, stage.detail))))
              : h('p', { className: 'pj-muted' }, t('rules.noStages')),
            h('p', { className: 'pj-muted' }, lines.outline),
            h(CheckList, { check: rule.check }))
        }

        /** 「有未生效的草稿」一行。 */
        function DraftLine({ gameId, rule, onOpen }) {
          if (!rule.draft) return null
          const state = rule.draft.errors ? t('rules.draftErrors', { n: rule.draft.errors }) : t('rules.draftOk')
          const stale = rule.draft.stale ? t('rules.draftStale') : ''
          const discard = async () => {
            const { value } = await confirm({ gameId, title: t('rules.draftDiscardTitle'), body: t('rules.draftDiscardBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'ok', label: t('rules.draftDiscard'), danger: true }] })
            if (value === 'ok') await store.action('rule/discard-draft', { gameId, scope: rule.scope })
          }
          return h(Notice, { tone: 'info', action: h('span', { className: 'pj-actions' },
            h(Button, { kind: 'small', onClick: () => onOpen('draft') }, t('rules.draftContinue')),
            h(Button, { kind: 'small', onClick: discard }, t('rules.draftDiscard'))) },
          t('rules.draft', { state, at: draftTime(rule.draft.at) }) + stale)
        }

        /** 起點選擇（§8.3.2）：回傳 Promise<起點 id 或 null>。 */
        function pickStarter(gameId) {
          if (!ui.tavernUi || typeof ui.tavernUi.openOverlay !== 'function') return Promise.resolve(null)
          return new Promise(resolve => {
            let done = false
            const finish = value => { if (!done) { done = true; resolve(value) } }
            function Picker({ close }) {
              const [picked, setPicked] = React.useState('blank')
              const end = value => { finish(value); close() }
              return h('div', { className: 'pj-root pj-confirm-backdrop', onMouseDown: event => { if (event.target === event.currentTarget) end(null) } },
                h('div', { className: 'pj-confirm pj-starter', role: 'dialog', 'aria-modal': true, 'aria-label': t('rules.start.title') },
                  h('h2', { className: 'pj-confirm-title' }, t('rules.start.title')),
                  h('div', { className: 'pj-starter-list', role: 'radiogroup' }, ['blank', 'simple', 'complex'].map(id => h('label', { key: id, className: 'pj-starter-item' + (picked === id ? ' pj-on' : '') },
                    h('input', { type: 'radio', name: 'pj-starter', value: id, checked: picked === id, onChange: () => setPicked(id) }),
                    h('span', { className: 'pj-starter-name' }, t('rules.start.' + id)),
                    h('span', { className: 'pj-muted' }, t('rules.start.' + id + 'Hint'))))),
                  h('div', { className: 'pj-confirm-actions' },
                    h('button', { type: 'button', className: 'dsh-tavern-btn pj-btn', onClick: () => end(null) }, t('common.cancel')),
                    h('button', { type: 'button', className: 'dsh-tavern-btn pj-btn pj-btn-primary', onClick: () => end(picked) }, t('rules.start.go')))))
            }
            ui.tavernUi.openOverlay({ gameId, render: ({ close }) => h(Picker, { close }), onClose: () => finish(null) })
          })
        }

        /** 「編輯」「試跑」：有草稿時先問要開哪一份（§8.4.4）；試跑直接停在試跑分頁。 */
        async function openEdit(gameId, rule, which, tab = null) {
          let start = which
          if (!start) {
            start = 'active'
            if (rule.draft) {
              const { value } = await confirm({ gameId, title: t('rules.openWhich'), body: t('rules.openWhichBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'active', label: t('rules.openActive') }, { value: 'draft', label: t('rules.openDraft'), primary: true }] })
              if (value === 'cancel') return
              start = value
            }
          }
          editor.open({ gameId, scope: rule.scope, start, tab })
        }

        async function create(gameId, scope) {
          const id = await pickStarter(gameId)
          if (id) editor.open({ gameId, scope, start: 'starter', starter: id })
        }

        async function copyJson(text, setMessage) {
          if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text || ''); setMessage(t('set.copy.copied')) } else setMessage(t('set.copy.noClipboard'))
        }

        const errorText = error => messageText((error && error.message) || String(error))

        /** 卡片頁的規則區（§8.3.2）。 */
        function CardRules({ gameId, onGoto }) {
          const read = useQuery('rule', { gameId, scope: 'card' })
          const [message, setMessage] = React.useState('')
          if (read.loading && !read.data) return h('section', { className: 'pj-set-rules' }, h(Frame, { state: 'loading' }))
          if (read.error && !read.data) return h('section', { className: 'pj-set-rules' }, h(Frame, { state: 'error', message: read.error, onRetry: read.reload }))
          const rule = read.data
          const remove = async () => {
            const { value } = await confirm({ gameId, title: t('rules.deleteTitle'), body: t('rules.deleteBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'ok', label: t('rules.delete'), danger: true }] })
            if (value !== 'ok') return
            try { await store.action('rule/delete-card', { gameId, revision: rule.revision }); setMessage(t('rules.deleted')) } catch (error) { setMessage(errorText(error)) }
          }
          return h('section', { className: 'pj-set-rules' },
            h('div', { className: 'pj-set-title' }, t('set.rules.cardTitle')),
            rule.busy ? h(Notice, { tone: 'info' }, t('rules.busy')) : null,
            rule.usesCopy ? h(Notice, { tone: 'info', action: onGoto ? h(Button, { kind: 'small', onClick: () => onGoto('game') }, t('rules.gotoGame')) : null }, t('rules.copyInUse')) : null,
            !rule.writable ? h(Notice, { tone: 'warn' }, t('rules.notLibrary')) : null,
            h(DraftLine, { gameId, rule, onOpen: which => openEdit(gameId, rule, which) }),
            rule.declared
              ? h(React.Fragment, null,
                h(RuleSummary, { rule }),
                h('div', { className: 'pj-set-rules-head' },
                  h('span', { className: 'pj-actions' },
                    h(Button, { onClick: () => openEdit(gameId, rule), disabled: !rule.writable }, t('rules.edit.card')),
                    h(Button, { onClick: () => openEdit(gameId, rule, null, 'tryrun') }, t('rules.tryrun'))),
                  h(MoreMenu, { items: [{ label: t('rules.json'), onSelect: () => copyJson(rule.text, setMessage).catch(error => setMessage(errorText(error))) }, { label: t('rules.delete'), onSelect: remove, disabled: !rule.writable }] })))
              : h(React.Fragment, null,
                h('p', null, t('rules.noDeclaration')),
                h(Button, { onClick: () => create(gameId, 'card'), disabled: !rule.writable }, t('rules.create')),
                h('p', { className: 'pj-muted' }, t('rules.workbenchHint'))),
            message ? h('p', { className: 'pj-muted', role: 'status' }, message) : null)
        }

        /** 本局頁的規則區（§8.3.3）。 */
        function GameRules({ gameId }) {
          const read = useQuery('rule', { gameId, scope: 'game' })
          const [message, setMessage] = React.useState('')
          if (read.loading && !read.data) return h('section', { className: 'pj-set-rules' }, h(Frame, { state: 'loading' }))
          if (read.error && !read.data) return h('section', { className: 'pj-set-rules' }, h(Frame, { state: 'error', message: read.error, onRetry: read.reload }))
          const rule = read.data
          const act = async (name, done) => {
            setMessage('')
            try { await store.action(name, { gameId }); if (done) setMessage(done) } catch (error) { setMessage(errorText(error)) }
          }
          const rebuild = async () => {
            const { value } = await confirm({ gameId, title: t('set.copy.rebuildTitle'), body: t('set.copy.rebuildBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'ok', label: t('set.copy.rebuild'), danger: true }] })
            if (value === 'ok') await act('rules/copy', t('set.copy.rebuilt'))
          }
          const restore = async () => {
            const { value } = await confirm({ gameId, title: t('set.copy.restoreTitle'), body: t('set.copy.restoreBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'ok', label: t('set.copy.restore'), danger: true }] })
            if (value === 'ok') await act('rules/restore', t('set.copy.restored'))
          }
          const manual = !!rule.manual
          const copy = rule.copy
          let body
          if (copy) {
            body = h(React.Fragment, null,
              h('p', null, t('set.copy.source', { turn: turnText(copy.floor, copy.turn) })),
              copy.stale ? h(Notice, { tone: 'info', action: h(Button, { kind: 'small', onClick: rebuild }, t('set.copy.rebuild')) }, t('set.copy.stale')) : null,
              h(RuleSummary, { rule, faded: manual }),
              h('div', { className: 'pj-set-rules-head' },
                h('span', { className: 'pj-actions' },
                  h(Button, { onClick: () => openEdit(gameId, rule), disabled: !rule.writable }, t('rules.edit.game')),
                  h(Button, { onClick: () => openEdit(gameId, rule, null, 'tryrun') }, t('rules.tryrun'))),
                h(MoreMenu, { items: [{ label: t('rules.json'), onSelect: () => copyJson(rule.text, setMessage).catch(error => setMessage(errorText(error))) }, { label: t('set.copy.restore'), onSelect: restore, disabled: !rule.writable }] })))
          } else if (rule.cardDeclared) {
            body = h(React.Fragment, null,
              h('p', null, t('set.copy.followCard')),
              h('p', { className: 'pj-muted' }, t('set.copy.hint')),
              h(Button, { onClick: () => act('rules/copy', t('set.copy.created')), disabled: !rule.writable }, t('set.copy.create')))
          } else {
            body = h(React.Fragment, null,
              h('p', null, t('set.copy.noCard')),
              h('p', { className: 'pj-actions' }, h(Button, { onClick: () => create(gameId, 'game'), disabled: !rule.writable }, t('rules.createGame')), h('span', { className: 'pj-muted' }, t('rules.createGameHint'))))
          }
          return h('section', { className: 'pj-set-rules' },
            h('div', { className: 'pj-set-title' }, t('set.rules.gameTitle')),
            rule.busy ? h(Notice, { tone: 'info' }, t('rules.busy')) : null,
            h(DraftLine, { gameId, rule, onOpen: which => openEdit(gameId, rule, which) }),
            body,
            message ? h('p', { className: 'pj-muted', role: 'status' }, message) : null,
            h('div', { className: 'pj-set-row pj-set-passthrough' },
              h('div', { className: 'pj-set-label' }, h('span', { className: 'pj-set-name' }, t('set.passthrough'))),
              h('div', { className: 'pj-set-control' }, h(Switch, { label: t('set.passthrough'), checked: manual, onChange: on => store.action('passthrough/set', { gameId, on }).catch(error => setMessage(errorText(error))) }))))
        }

        return { CardRules, GameRules, RuleSummary, pickStarter }
      }

      return { draftTime, summaryLines, createRulesArea }
    })()
    // ---- lib/core/errors.js ----
    const __m_lib_core_errors = (() => {
      // 統一的錯誤物件（架構.md §6.1）與錯誤碼表（架構.md 附錄 A）。
      // core 只丟 PjError；host 把宿主與模型服務的錯誤轉成 PjError；app 依 kind 決定去向。

      const KINDS = ['rule', 'model', 'timeout', 'stale', 'limit', 'abort', 'bug']

      // 錯誤碼 → kind。新增錯誤碼加在這裡；不改既有錯誤碼的意思。
      const ERROR_CODES = {
        PJ_RULE_LOAD_FAILED: 'rule',
        PJ_RULE_PATH_MISSING: 'rule',
        PJ_RULE_TYPE: 'rule',
        PJ_RULE_DIV_ZERO: 'rule',
        PJ_RULE_LOOP_LIMIT: 'rule',
        PJ_RULE_CHANGE_INVALID: 'rule',
        PJ_RULE_TEMPLATE: 'rule',
        PJ_MODEL_NETWORK: 'model',
        PJ_MODEL_RATE_LIMIT: 'model',
        PJ_MODEL_AUTH: 'model',
        PJ_MODEL_SAFETY: 'model',
        PJ_MODEL_PARSE: 'model',
        PJ_MODEL_EMPTY: 'model',
        PJ_MODEL_NOT_CONFIGURED: 'model',
        PJ_TIMEOUT_JUDGE: 'timeout',
        PJ_TIMEOUT_WRITE: 'timeout',
        PJ_TIMEOUT_SETTLE: 'timeout',
        PJ_TIMEOUT_SUMMARY: 'timeout',
        PJ_SETTING_INVALID: 'rule',
        PJ_STALE: 'stale',
        PJ_CARD_CHANGED: 'stale',
        PJ_LIMIT_SIZE: 'limit',
        PJ_LIMIT_GAME_DATA: 'limit',
        PJ_LIMIT_CALLS: 'limit',
        PJ_MATERIAL_UNAVAILABLE: 'model',
        PJ_ABORTED: 'abort',
        PJ_INTERNAL: 'bug',
      }

      // 宿主的失敗契約只接受這個字元集（body-generation-failure.js），stage 一律用序號。
      const HOST_SAFE_TOKEN = /^[a-zA-Z0-9_.:-]{1,96}$/

      const PjError = class PjError extends Error {
        constructor(code, message, options = {}) {
          super(message || code)
          this.name = 'PjError'
          this.code = Object.prototype.hasOwnProperty.call(ERROR_CODES, code) ? code : 'PJ_INTERNAL'
          this.kind = ERROR_CODES[this.code]
          this.stage = options.stage || ''
          this.detail = options.detail || null
        }
      }

      function isPjError(error) {
        return Boolean(error) && error.name === 'PjError' && typeof error.code === 'string' && typeof error.kind === 'string'
      }

      /** 不認得的錯誤一律當成 bug（架構.md §6.2），絕不讓它讓整輪停住。 */
      function toPjError(error, stage) {
        if (isPjError(error)) return error
        const message = error && typeof error.message === 'string' ? error.message : String(error)
        return new PjError('PJ_INTERNAL', '插件內部錯誤', { stage: stage || '', detail: { message: message.slice(0, 500) } })
      }

      /** 規則錯誤的簡寫：path 是 JSON 路徑或步驟位置。 */
      function ruleError(code, message, path) {
        return new PjError(code, message, { detail: { path: path || '' } })
      }

      return { KINDS, ERROR_CODES, HOST_SAFE_TOKEN, PjError, isPjError, toPjError, ruleError }
    })()
    // ---- lib/core/formula.js ----
    const __m_lib_core_formula = (() => {
      // 公式語言（聲明規格.md §3.3～§3.5）：解析成樹，再在作用域裡求值。公式是資料，不執行任意程式。
      // 語法相容宿主 dsh.rules（check-expr.js），但自己寫：多了 ??、[a, b] 清單、文字裡的 \' 跳脫、路徑片段 [*] $n $* **。
      //
      // 求值時路徑保留「出處」（Ref：值、原始路徑、所在容器與鍵），pathOf／keyOf／find 用得到；
      // 物件型的值另外記在 scope.provenance（WeakMap），所以經過 union 等函數後仍找得回原始路徑。

      const { PjError } = __m_lib_core_errors
      const { FIXED_LIMITS } = __m_lib_core_limits

      const RESERVED_ROOTS = ['mvu', 'mvuStart', 'prev', 'sys', 'const']
      const META_KEY = '$meta'
      const META_EXTENSIBLE = '$__META_EXTENSIBLE__$'

      const IDENT_START = /[\p{L}_]/u
      const IDENT_PART = /[\p{L}\p{N}_]/u
      const SAFE_KEY = /^[\p{L}\p{N}_]+$/u

      function syntaxError(message, source) {
        return new PjError('PJ_RULE_LOAD_FAILED', '公式寫法錯誤：' + message + (source !== undefined ? '（「' + String(source).slice(0, 80) + '」）' : ''))
      }
      function typeError(message) {
        return new PjError('PJ_RULE_TYPE', message)
      }

      // ---------- 斷詞 ----------

      function tokenize(source) {
        const tokens = []
        let i = 0
        const n = source.length
        while (i < n) {
          const ch = source[i]
          if (/\s/.test(ch)) { i++; continue }
          const at = i
          // 「.」後面的數字是鍵名，不是數值：mvu.背包.3號鑰匙、mvu.表.2（規格 §3.5）
          const before = tokens[tokens.length - 1]
          if (/\p{N}/u.test(ch) && before && before.kind === 'op' && before.value === '.') {
            let j = i + 1
            while (j < n && IDENT_PART.test(source[j])) j++
            tokens.push({ kind: 'id', value: source.slice(i, j), at })
            i = j
            continue
          }
          if (/[0-9]/.test(ch)) {
            let j = i
            while (j < n && /[0-9]/.test(source[j])) j++
            if (source[j] === '.' && /[0-9]/.test(source[j + 1] || '')) { j++; while (j < n && /[0-9]/.test(source[j])) j++ }
            tokens.push({ kind: 'num', value: Number(source.slice(i, j)), at })
            i = j
            continue
          }
          if (ch === "'") {
            let j = i + 1, text = ''
            for (;;) {
              if (j >= n) throw syntaxError('文字少了結尾的 \'', source)
              const c = source[j]
              if (c === '\\') {
                const next = source[j + 1]
                if (next === undefined) throw syntaxError('文字少了結尾的 \'', source)
                text += next === 'n' ? '\n' : next === 't' ? '\t' : next
                j += 2
                continue
              }
              if (c === "'") break
              text += c
              j++
            }
            tokens.push({ kind: 'str', value: text, at })
            i = j + 1
            continue
          }
          if (ch === '$') {
            const rest = source.slice(i + 1)
            let match = rest.match(/^[0-9]+/)
            if (match) { tokens.push({ kind: 'keyAt', value: Number(match[0]), at }); i += 1 + match[0].length; continue }
            if (rest[0] === '*') { tokens.push({ kind: 'keys', at }); i += 2; continue }
            match = rest.match(/^[\p{L}\p{N}_$]+/u)
            if (match) { tokens.push({ kind: 'id', value: '$' + match[0], at }); i += 1 + match[0].length; continue }
            throw syntaxError('$ 後面要接數字、* 或名字', source)
          }
          if (IDENT_START.test(ch)) {
            let j = i + 1
            while (j < n && IDENT_PART.test(source[j])) j++
            const word = source.slice(i, j)
            if (word === 'and') tokens.push({ kind: 'op', value: '&&', at })
            else if (word === 'or') tokens.push({ kind: 'op', value: '||', at })
            else if (word === 'not') tokens.push({ kind: 'op', value: '!', at })
            else if (word === 'true' || word === 'false') tokens.push({ kind: 'lit', value: word === 'true', at })
            else if (word === 'null') tokens.push({ kind: 'lit', value: null, at })
            else tokens.push({ kind: 'id', value: word, at })
            i = j
            continue
          }
          const two = source.slice(i, i + 2)
          if (['==', '!=', '<=', '>=', '&&', '||', '??'].includes(two)) { tokens.push({ kind: 'op', value: two, at }); i += 2; continue }
          if ('+-*/%<>!?:(),[].'.includes(ch)) { tokens.push({ kind: 'op', value: ch, at }); i++; continue }
          throw syntaxError('看不懂的字元「' + ch + '」', source)
        }
        return tokens
      }

      // ---------- 解析 ----------

      const BINARY = [['||'], ['&&'], ['==', '!='], ['<', '<=', '>', '>='], ['+', '-'], ['*', '/', '%']]

      /** 解析公式，回傳樹。數字、是非直接當字面值。 */
      function parseFormula(source) {
        if (typeof source === 'number' || typeof source === 'boolean' || source === null) return { t: 'lit', v: source }
        if (typeof source !== 'string' || !source.trim()) throw syntaxError('公式不能是空的', source)
        if (source.length > FIXED_LIMITS.formulaLength) throw syntaxError('公式最長 ' + FIXED_LIMITS.formulaLength + ' 個字元', source)
        const tokens = tokenize(source)
        let at = 0, depth = 0
        const peek = (offset = 0) => tokens[at + offset]
        const isOp = (value, offset = 0) => peek(offset) && peek(offset).kind === 'op' && peek(offset).value === value
        const expect = value => {
          if (!isOp(value)) throw syntaxError('這裡應該是「' + value + '」', source)
          at++
        }

        function enter() { if (++depth > FIXED_LIMITS.formulaDepth) throw syntaxError('公式最多巢狀 ' + FIXED_LIMITS.formulaDepth + ' 層', source) }

        function conditional() {
          enter()
          const test = nullish()
          if (!isOp('?')) { depth--; return test }
          at++
          const yes = conditional()
          expect(':')
          const no = conditional()
          depth--
          return { t: 'cond', c: test, a: yes, b: no }
        }
        function nullish() {
          let left = binary(0)
          while (isOp('??')) { at++; left = { t: 'bin', op: '??', a: left, b: binary(0) } }
          return left
        }
        function binary(level) {
          if (level === BINARY.length) return unary()
          let left = binary(level + 1)
          while (peek() && peek().kind === 'op' && BINARY[level].includes(peek().value)) {
            const op = tokens[at++].value
            left = { t: 'bin', op, a: left, b: binary(level + 1) }
          }
          return left
        }
        function unary() {
          if (isOp('!') || isOp('-')) {
            const op = tokens[at++].value
            enter()
            const node = { t: 'un', op, a: unary() }
            depth--
            return node
          }
          return postfix(primary())
        }
        function postfix(node) {
          const segs = []
          for (;;) {
            if (isOp('[')) {
              if (isOp('*', 1) && isOp(']', 2)) { at += 3; segs.push({ k: 'all' }); continue }
              at++
              const expr = conditional()
              expect(']')
              segs.push({ k: 'index', expr })
              continue
            }
            if (isOp('.')) {
              at++
              const token = peek()
              if (!token) throw syntaxError('「.」後面少了名字', source)
              if (token.kind === 'id') { at++; segs.push({ k: 'key', name: token.value }); continue }
              if (token.kind === 'keyAt') { at++; segs.push({ k: 'keyAt', n: token.value }); continue }
              if (token.kind === 'keys') { at++; segs.push({ k: 'keys' }); continue }
              if (isOp('*') && isOp('*', 1)) {
                at += 2
                // **['名字']：名字含 -、空格等符號時用
                if (isOp('[') && peek(1) && (peek(1).kind === 'str' || peek(1).kind === 'num') && isOp(']', 2)) {
                  segs.push({ k: 'deep', name: String(peek(1).value) })
                  at += 3
                  continue
                }
                if (!isOp('.') || !peek(1) || peek(1).kind !== 'id') throw syntaxError('「**」後面要接「.名字」或「[\'名字\']」', source)
                at++
                segs.push({ k: 'deep', name: tokens[at++].value })
                continue
              }
              throw syntaxError('「.」後面要接名字', source)
            }
            break
          }
          return segs.length ? { t: 'path', base: node, segs } : node
        }
        function primary() {
          const token = tokens[at++]
          if (!token) throw syntaxError('公式提早結束', source)
          if (token.kind === 'num' || token.kind === 'str' || token.kind === 'lit') return { t: 'lit', v: token.value }
          if (token.kind === 'keyAt' || token.kind === 'keys') throw syntaxError('$n、$* 只能接在路徑後面', source)
          if (token.kind === 'id') {
            if (!isOp('(')) return { t: 'name', name: token.value }
            at++
            const args = []
            if (!isOp(')')) {
              args.push(conditional())
              while (isOp(',')) { at++; args.push(conditional()) }
            }
            expect(')')
            // 不是內建函數：當成共用公式。有沒有這個公式由載入檢查核對，執行時找不到才丟錯（這裡看不到聲明）
            if (!Object.prototype.hasOwnProperty.call(FUNCTIONS, token.value)) return { t: 'call', fn: token.value, args, shared: true }
            const spec = FUNCTIONS[token.value]
            if (args.length < spec.min || args.length > spec.max) {
              throw syntaxError(token.value + '() 要 ' + (spec.min === spec.max ? spec.min : spec.min + '～' + (spec.max === Infinity ? '多' : spec.max)) + ' 個參數', source)
            }
            if (token.value === 'find' || token.value === 'findAll') {
              if (args[1].t !== 'lit' || typeof args[1].v !== 'string') throw syntaxError(token.value + '() 的第二個參數要直接寫路徑文字，例如 \'**.效果\'', source)
              args[1] = { t: 'lit', v: args[1].v, segs: parseFragments(args[1].v) }
              // 這段文字不在 walkFormula 走訪的範圍，叫了共用公式載入檢查看不到，所以直接不准
              for (const seg of args[1].segs) if (seg.k === 'index') walkFormula(seg.expr, node => { if (node.shared) throw syntaxError('沒有 ' + node.fn + '() 這個內建函數；' + token.value + '() 的路徑文字裡不能叫共用公式', source) })
            }
            if (token.value === 'why' || token.value === 'usedDefault') checkJudgmentRef(token.value, args[0], source)
            return { t: 'call', fn: token.value, args }
          }
          if (token.kind === 'op' && token.value === '(') {
            const inner = conditional()
            expect(')')
            return inner
          }
          if (token.kind === 'op' && token.value === '[') {
            const items = []
            if (!isOp(']')) {
              items.push(conditional())
              while (isOp(',')) { at++; items.push(conditional()) }
            }
            expect(']')
            return { t: 'list', items }
          }
          throw syntaxError('這裡不該出現「' + token.value + '」', source)
        }

        const tree = conditional()
        if (at < tokens.length) throw syntaxError('多出來的「' + (tokens[at].value ?? '') + '」', source)
        return tree
      }

      /** 解析一段路徑片段（find 的第二個參數），例如 '**.效果'、'[0].name'。 */
      function parseFragments(text) {
        const body = text.startsWith('[') || text.startsWith('.') ? text : '.' + text
        const tree = parseFormula('__x' + body)
        if (tree.t !== 'path' || tree.base.t !== 'name' || tree.base.name !== '__x') throw syntaxError('不是路徑片段', text)
        return tree.segs
      }

      // why()／usedDefault() 的參數必須直接寫判斷的引用：階段id.判斷id，each 判斷再加 [鍵]；可加 prev. 前綴。
      function checkJudgmentRef(fn, arg, source) {
        const ok = arg && arg.t === 'path' && arg.base.t === 'name' && arg.segs.every(seg => seg.k === 'key' || seg.k === 'index')
        if (!ok) throw syntaxError(fn + '() 的參數要直接寫判斷，例如 ' + fn + '(route.kind)', source)
        const isPrev = arg.base.name === 'prev'
        const keys = arg.segs.filter(seg => seg.k === 'key')
        if (isPrev ? keys.length < 2 : keys.length < 1) throw syntaxError(fn + '() 的參數要寫成 階段id.判斷id', source)
        if (fn === 'why' && isPrev) throw syntaxError('why() 不能讀上一輪（上一輪的紀錄可能只剩精簡版，沒有理由）', source)
        if (!isPrev && RESERVED_ROOTS.includes(arg.base.name)) throw syntaxError(fn + '() 的參數要寫判斷，不能是 ' + arg.base.name, source)
      }

      // ---------- 走訪（給載入檢查用） ----------

      /** 依序走過樹的每個節點。 */
      function walkFormula(tree, visit) {
        if (!tree || typeof tree !== 'object') return
        visit(tree)
        if (tree.t === 'path') {
          walkFormula(tree.base, visit)
          for (const seg of tree.segs) if (seg.k === 'index') walkFormula(seg.expr, visit)
        } else if (tree.t === 'call') for (const arg of tree.args) walkFormula(arg, visit)
        else if (tree.t === 'list') for (const item of tree.items) walkFormula(item, visit)
        else if (tree.t === 'un') walkFormula(tree.a, visit)
        else if (tree.t === 'bin') { walkFormula(tree.a, visit); walkFormula(tree.b, visit) }
        else if (tree.t === 'cond') { walkFormula(tree.c, visit); walkFormula(tree.a, visit); walkFormula(tree.b, visit) }
      }

      /** 公式讀到的根名字（不含函數名）。 */
      function formulaRoots(tree) {
        const names = new Set()
        walkFormula(tree, node => { if (node.t === 'name') names.add(node.name) })
        return names
      }

      /** 路徑節點的靜態描述：根名＋前面連續的 .鍵（遇到非 .鍵 就停），給載入檢查找「階段.判斷」用。 */
      function staticPath(node) {
        if (node.t === 'name') return [node.name]
        if (node.t !== 'path' || node.base.t !== 'name') return null
        const out = [node.base.name]
        for (const seg of node.segs) {
          if (seg.k !== 'key') break
          out.push(seg.name)
        }
        return out
      }

      // ---------- 求值 ----------

      function isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }

      // 每個清單刪過哪幾個位置（照順序）。清單只會因為刪除而移動位置，照這份紀錄就能從「當時第幾項」推出「現在第幾項」；
      // 文字、數字項目和整項被 set 換掉的也適用，不靠比對內容。
      const REMOVALS = new WeakMap()
      /** change 的 remove 從清單刪掉一項後呼叫。 */
      function noteRemoval(list, index) {
        if (!REMOVALS.has(list)) REMOVALS.set(list, [])
        REMOVALS.get(list).push(index)
      }
      /**
       * 一個值整個被換掉（set、put）後呼叫：裡面同一個位置的清單接著用舊清單的刪除紀錄，
       * 之前記下的位置才會落在換上去的內容裡同一個位置。
       */
      function carryRemovals(before, after) {
        if (before === null || typeof before !== 'object' || after === null || typeof after !== 'object' || before === after) return
        if (Array.isArray(before) !== Array.isArray(after)) return
        if (Array.isArray(before) && REMOVALS.has(before)) REMOVALS.set(after, REMOVALS.get(before).slice())
        for (const key of Object.keys(before)) if (Object.prototype.hasOwnProperty.call(after, key)) carryRemovals(before[key], after[key])
      }
      function removalCount(list) {
        return REMOVALS.has(list) ? REMOVALS.get(list).length : 0
      }
      /** 刪過 since 筆之後記下的位置 index，現在是第幾項；那一項已經被刪掉就是 null。 */
      function shiftedIndex(list, index, since) {
        for (const removed of (REMOVALS.get(list) || []).slice(since)) {
          if (removed === index) return null
          if (removed < index) index -= 1
        }
        return index
      }

      /** up：上一層的 Ref；since：建立時 holder 這個清單已經刪過幾筆。pathOf 靠這兩個推算現在的位置。tracked：值是存下來的 pathOf 結果時，它指的是哪一項。 */
      function makeRef(value, path, holder = null, key = null, up = null) {
        return { value: value === undefined ? null : value, path, holder, key, up, since: Array.isArray(holder) ? removalCount(holder) : 0, tracked: typeof value === 'string' ? trackedAt(holder, key) : null }
      }

      /**
       * 路徑裡的數字是鍵還是清單位置，看那一層實際是什麼（規格 §3.5），不看寫法：
       * 物件一律當鍵（[2]、.2、['2'] 都是鍵 "2"），清單一律當位置。
       */
      function keyFor(holder, key) {
        if (Array.isArray(holder)) return typeof key === 'string' && /^\d+$/.test(key) ? Number(key) : key
        return isObject(holder) && typeof key === 'number' ? String(key) : key
      }

      /** 路徑陣列 → 文字，例如 ['mvu','背包',0,'item1'] → mvu.背包[0].item1。 */
      function formatPath(path) {
        if (!path || !path.length) return null
        let out = String(path[0])
        for (const seg of path.slice(1)) {
          if (typeof seg === 'number') out += '[' + seg + ']'
          else if (SAFE_KEY.test(seg) || /^\$[\p{L}\p{N}_$]+$/u.test(seg)) out += '.' + seg
          else out += "['" + String(seg).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "']"
        }
        return out
      }

      function remember(scope, ref) {
        if (scope.provenance && ref.value !== null && typeof ref.value === 'object' && ref.path) {
          if (!scope.provenance.has(ref.value)) scope.provenance.set(ref.value, ref)
        }
        return ref
      }

      function fromMvu(path) {
        return Array.isArray(path) && (path[0] === 'mvu' || path[0] === 'mvuStart')
      }

      function child(scope, parent, name) {
        const holder = parent.value
        const key = keyFor(holder, name)
        let value = null
        if (Array.isArray(holder)) value = typeof key === 'number' && key >= 0 && key < holder.length ? holder[key] : null
        else if (isObject(holder)) value = Object.prototype.hasOwnProperty.call(holder, key) ? holder[key] : null
        const ref = makeRef(value, parent.path ? [...parent.path, key] : null, holder, key, parent)
        if (parent.gone) ref.gone = true // 那一項已經被刪掉，裡面的也沒有位置
        // 前面階段 collect 出的清單：項目本來就是 MVU 裡的那一項，出處照原本的（規格 §3.5），不是清單裡的位置
        if (!fromMvu(ref.path) && value !== null && typeof value === 'object' && scope.provenance) {
          const origin = scope.provenance.get(value)
          if (origin && fromMvu(origin.path)) return origin
        }
        return remember(scope, ref)
      }

      /** $n、$* 走到最後：值是鍵名，位置是那個鍵。 */
      function keyRef(parent, key) {
        const ref = makeRef(key, parent.path ? [...parent.path, key] : null, parent.value, key, parent)
        if (parent.gone) ref.gone = true
        return ref
      }

      function visibleKeys(value) {
        return Object.keys(value).filter(key => key !== META_KEY)
      }

      function visibleEntries(value) {
        if (Array.isArray(value)) {
          const out = []
          value.forEach((item, index) => { if (item !== META_EXTENSIBLE) out.push(index) })
          return out
        }
        if (isObject(value)) return visibleKeys(value)
        return []
      }

      function deepFind(scope, start, name, found) {
        const walk = (ref, level) => {
          if (level > FIXED_LIMITS.deepLevels) return
          const value = ref.value
          if (isObject(value) && Object.prototype.hasOwnProperty.call(value, name) && level > 0) {
            found.push(child(scope, ref, name))
            if (found.length > FIXED_LIMITS.deepMatches) throw new PjError('PJ_RULE_LOOP_LIMIT', '「**」找到超過 ' + FIXED_LIMITS.deepMatches + ' 筆')
            return
          }
          for (const key of visibleEntries(value)) walk(child(scope, ref, key), level + 1)
        }
        // 從 start 自己這一層開始找：x.**.效果 包含 x.效果
        const value = start.value
        if (isObject(value) && Object.prototype.hasOwnProperty.call(value, name)) {
          found.push(child(scope, start, name))
          return
        }
        for (const key of visibleEntries(value)) walk(child(scope, start, key), 1)
      }

      function applySegments(scope, refs, multi, segs) {
        let current = refs
        let isMulti = multi
        segs.forEach((seg, index) => {
          const last = index === segs.length - 1
          const next = []
          for (const ref of current) {
            const value = ref.value
            switch (seg.k) {
              case 'key':
                next.push(child(scope, ref, seg.name))
                break
              case 'index': {
                const key = keyFor(value, evaluate(seg.expr, scope))
                if (Array.isArray(value)) {
                  if (typeof key !== 'number' || !Number.isInteger(key)) throw typeError('清單的位置要是整數，拿到 ' + JSON.stringify(key))
                  next.push(child(scope, ref, key))
                } else if (isObject(value)) {
                  if (typeof key !== 'string' && typeof key !== 'number') throw typeError('物件的鍵要是文字，拿到 ' + JSON.stringify(key))
                  next.push(child(scope, ref, String(key)))
                } else next.push(makeRef(null, null))
                break
              }
              case 'all':
                for (const key of visibleEntries(value)) next.push(child(scope, ref, key))
                break
              case 'keyAt': {
                const keys = isObject(value) ? visibleKeys(value) : []
                const key = keys[seg.n]
                if (key === undefined) next.push(makeRef(null, null))
                else if (last) next.push(keyRef(ref, key))
                else next.push(child(scope, ref, key))
                break
              }
              case 'keys':
                if (isObject(value)) {
                  for (const key of visibleKeys(value)) {
                    next.push(last ? keyRef(ref, key) : child(scope, ref, key))
                  }
                }
                break
              case 'deep':
                deepFind(scope, ref, seg.name, next)
                break
            }
          }
          if (seg.k === 'all' || seg.k === 'keys' || seg.k === 'deep') isMulti = true
          current = next
        })
        return { refs: current, multi: isMulti }
      }

      /** 求值並保留出處：回傳 { refs, multi }。 */
      function evaluateRefs(tree, scope) {
        if (tree.t === 'name') {
          const ref = scope.resolve(tree.name)
          if (!ref) throw new PjError('PJ_RULE_PATH_MISSING', '沒有「' + tree.name + '」這個名字', { detail: { name: tree.name } })
          if (!ref.path && ref.value !== null && typeof ref.value === 'object' && scope.provenance && scope.provenance.has(ref.value)) {
            return { refs: [scope.provenance.get(ref.value)], multi: false }
          }
          return { refs: [ref], multi: false }
        }
        if (tree.t === 'path') {
          const base = evaluateRefs(tree.base, scope)
          return applySegments(scope, base.refs, base.multi, tree.segs)
        }
        if (tree.t === 'call' && (tree.fn === 'find' || tree.fn === 'findAll')) {
          const base = evaluateRefs(tree.args[0], scope)
          const found = applySegments(scope, base.refs, base.multi, tree.args[1].segs)
          if (tree.fn === 'find') return { refs: [found.refs.find(ref => ref.value !== null) || makeRef(null, null)], multi: false }
          return { refs: found.refs.filter(ref => ref.value !== null), multi: true }
        }
        if (tree.t === 'call' && tree.shared) return callShared(tree, scope)
        return { refs: [valueRef(evaluate(tree, scope), scope)], multi: false }
      }

      function valueRef(value, scope, tracked = null) {
        const known = value !== null && typeof value === 'object' && scope.provenance ? scope.provenance.get(value) : null
        const ref = known || makeRef(value, null)
        return tracked ? { ...ref, tracked } : ref
      }

      const asOne = result => (result.multi ? makeRef(refsValue(result), null) : result.refs[0])

      /**
       * 叫共用公式（規格 §1.7）：參數綁的是「那一項」（Ref），所以公式裡對參數用 pathOf、keyOf 和在外面一樣；
       * 多個值（[*]、$*、**）傳進去和回傳都是一份清單。公式裡只看得到參數和保留根名。
       */
      function callShared(tree, scope) {
        const spec = scope.formulas && scope.formulas.get(tree.fn)
        if (!spec) throw new PjError('PJ_RULE_PATH_MISSING', '沒有 ' + tree.fn + '() 這個函數或共用公式')
        if (tree.args.length !== spec.params.length) throw new PjError('PJ_RULE_TYPE', tree.fn + '() 要 ' + spec.params.length + ' 個參數，這裡寫了 ' + tree.args.length + ' 個')
        const locals = Object.create(null)
        spec.params.forEach((param, index) => {
          locals[param] = asOne(evaluateTracked(tree.args[index], scope))
        })
        try {
          return { refs: [asOne(evaluateTracked(spec.tree, scope.formulaScope(locals)))], multi: false }
        } catch (error) {
          // 訊息寫出是哪個公式；一層層叫的寫成 公式「甲」→「乙」
          if (error instanceof PjError) {
            const { formulas = [], plain = error.message } = error.detail || {}
            error.detail = { ...(error.detail || {}), formulas: [tree.fn, ...formulas], plain }
            error.message = '公式' + error.detail.formulas.map(name => '「' + name + '」').join('→') + '：' + plain
          }
          throw error
        }
      }

      /**
       * 求值並同時找出結果指的是哪一項（Ref 和 pathOf 的記號）。每個節點只算一次：
       * 先 evaluate 再 trackerOf 會讓共用公式每叫一層就多算一倍。
       */
      function evaluateTracked(tree, scope) {
        if (tree.t === 'cond') return evaluateTracked(evaluate(tree.c, scope) ? tree.a : tree.b, scope)
        if (tree.t === 'bin' && ['??', '||', '&&'].includes(tree.op)) {
          const left = evaluateTracked(tree.a, scope)
          const value = refsValue(left)
          if (tree.op === '&&') return value ? evaluateTracked(tree.b, scope) : { refs: [makeRef(false, null)], multi: false }
          return (tree.op === '??' ? value !== null && value !== undefined : value) ? left : evaluateTracked(tree.b, scope)
        }
        if (tree.t === 'call' && !tree.shared) {
          const one = (value, tracked) => ({ refs: [valueRef(value, scope, tracked)], multi: false })
          if (tree.fn === 'pathOf') {
            const result = evaluateRefs(tree.args[0], scope)
            const targets = result.refs.map(ref => pathTarget(scope, ref))
            const paths = targets.map(ref => formatPath(currentPath(ref)))
            if (!result.multi) return one(paths[0], { ref: targets[0], suffix: '' })
            targets.forEach((ref, index) => bindTracker(paths, index, { ref, suffix: '' }))
            return one(paths, null)
          }
          if (tree.fn === 'join' || tree.fn === 'text') {
            const first = evaluateTracked(tree.args[0], scope)
            const value = FUNCTIONS[tree.fn].call([refsValue(first), ...tree.args.slice(1).map(arg => evaluate(arg, scope))])
            const tracked = first.multi ? null : first.refs[0].tracked
            // 那一項已經刪掉時 pathOf 是 null（文字是空的），記號還在
            return one(value, tracked && { ref: tracked.ref, suffix: tracked.suffix + value.slice(FUNCTIONS.text.call([refsValue(first)]).length) })
          }
          if (tree.fn === 'get') {
            const map = evaluate(tree.args[0], scope)
            const key = evaluate(tree.args[1], scope)
            const fallback = evaluateTracked(tree.args[2], scope)
            rememberItems(scope, map)
            return isObject(map) && Object.prototype.hasOwnProperty.call(map, key) ? one(map[key], trackedAt(map, key)) : fallback
          }
        }
        return evaluateRefs(tree, scope)
      }

      function refsValue({ refs, multi }) {
        if (!multi) return refs[0].value
        const values = refs.map(ref => ref.value)
        refs.forEach((ref, index) => { if (ref.tracked) bindTracker(values, index, ref.tracked) })
        return values
      }

      function asNumber(value, what) {
        if (typeof value === 'boolean') return value ? 1 : 0
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          if (value === null) throw typeError(what + ' 拿到空值；沒有值時請用 ?? 給預設，例如 x ?? 0')
          throw typeError(what + ' 需要數字，拿到 ' + JSON.stringify(value) + (typeof value === 'string' ? '（文字請先用 num() 轉）' : ''))
        }
        return value
      }

      function asList(value, name) {
        if (Array.isArray(value)) return value.filter(item => item !== META_EXTENSIBLE)
        if (isObject(value)) return visibleKeys(value).map(key => value[key])
        throw typeError(name + '() 需要清單，拿到 ' + JSON.stringify(value))
      }

      function asListOrText(value, name) {
        if (typeof value === 'string') return value
        return asList(value, name)
      }

      function equals(a, b) {
        return a === b
      }

      function parseMeter(value, name) {
        if (typeof value === 'number') return { cur: value, cap: null }
        if (typeof value === 'string') {
          const match = value.trim().match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/)
          if (match) return { cur: Number(match[1]), cap: Number(match[2]) }
        }
        throw typeError(name + '() 需要「目前/上限」格式的文字，例如 "62/100"，拿到 ' + JSON.stringify(value))
      }

      function compareForSort(a, b) {
        if (a === b) return 0
        if (a === null || a === undefined) return 1
        if (b === null || b === undefined) return -1
        if (typeof a === 'number' && typeof b === 'number') return a - b
        return String(a) < String(b) ? -1 : 1
      }

      // 函數表：min／max 是參數個數。call(args, scope, tree) 收到已算好的值。
      const FUNCTIONS = {
        count: { min: 1, max: 2, call: ([list, face], args) => asList(list, 'count').filter(item => args.length < 2 ? Boolean(item) : equals(item, face)).length },
        sum: { min: 1, max: 1, call: ([list]) => asList(list, 'sum').reduce((total, item) => total + asNumber(item, 'sum()'), 0) },
        len: { min: 1, max: 1, call: ([value]) => typeof value === 'string' ? Array.from(value).length : asList(value, 'len').length },
        max: { min: 1, max: Infinity, call: values => Math.max(...values.map(value => asNumber(value, 'max()'))) },
        min: { min: 1, max: Infinity, call: values => Math.min(...values.map(value => asNumber(value, 'min()'))) },
        abs: { min: 1, max: 1, call: ([x]) => Math.abs(asNumber(x, 'abs()')) },
        floor: { min: 1, max: 1, call: ([x]) => Math.floor(asNumber(x, 'floor()')) },
        ceil: { min: 1, max: 1, call: ([x]) => Math.ceil(asNumber(x, 'ceil()')) },
        round: { min: 1, max: 1, call: ([x]) => Math.round(asNumber(x, 'round()')) },
        clamp: { min: 3, max: 3, call: ([x, low, high]) => Math.min(asNumber(high, 'clamp()'), Math.max(asNumber(low, 'clamp()'), asNumber(x, 'clamp()'))) },
        has: { min: 2, max: 2, call: ([container, value]) => {
          const list = asListOrText(container, 'has')
          if (typeof list === 'string') return typeof value === 'string' && list.includes(value)
          return list.some(item => equals(item, value))
        } },
        hasAny: { min: 2, max: 2, call: ([container, wanted]) => {
          const list = asListOrText(container, 'hasAny')
          return asList(wanted, 'hasAny').some(value => typeof list === 'string' ? typeof value === 'string' && list.includes(value) : list.some(item => equals(item, value)))
        } },
        hasAll: { min: 2, max: 2, call: ([container, wanted]) => {
          const list = asListOrText(container, 'hasAll')
          return asList(wanted, 'hasAll').every(value => typeof list === 'string' ? typeof value === 'string' && list.includes(value) : list.some(item => equals(item, value)))
        } },
        get: { min: 3, max: 3, call: ([map, key, fallback]) => isObject(map) && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : fallback },
        join: { min: 1, max: Infinity, call: values => values.map(value => value === null ? '' : String(value)).join('') },
        union: { min: 1, max: Infinity, call: lists => {
          const out = []
          for (const list of lists) for (const item of asList(list, 'union')) if (!out.includes(item)) out.push(item)
          return out
        } },
        keys: { min: 1, max: 1, call: ([map]) => {
          if (!isObject(map)) throw typeError('keys() 需要物件，拿到 ' + JSON.stringify(map))
          return visibleKeys(map)
        } },
        range: { min: 1, max: 1, call: ([n]) => {
          const count = asNumber(n, 'range()')
          if (!Number.isInteger(count) || count < 0 || count > 1000) throw typeError('range() 需要 0～1000 的整數')
          return Array.from({ length: count }, (_, index) => index)
        } },
        slice: { min: 2, max: 3, call: ([value, start, end]) => {
          const from = asNumber(start, 'slice()')
          const to = end === undefined || end === null ? undefined : asNumber(end, 'slice()')
          if (typeof value === 'string') return Array.from(value).slice(from, to).join('')
          return asList(value, 'slice').slice(from, to)
        } },
        sortBy: { min: 2, max: 3, call: ([list, field, direction]) => {
          if (direction !== undefined && direction !== 'asc' && direction !== 'desc') throw typeError('sortBy() 的第三個參數只能是 \'asc\' 或 \'desc\'')
          const items = asList(list, 'sortBy').slice()
          const pick = item => isObject(item) && Object.prototype.hasOwnProperty.call(item, field) ? item[field] : null
          items.sort((a, b) => compareForSort(pick(a), pick(b)))
          if (direction === 'desc') {
            const withValue = items.filter(item => pick(item) !== null).reverse()
            return [...withValue, ...items.filter(item => pick(item) === null)]
          }
          return items
        } },
        num: { min: 1, max: 1, call: ([value]) => {
          if (typeof value === 'number' && Number.isFinite(value)) return value
          if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value.trim()))) return Number(value.trim())
          throw typeError('num() 轉不成數字：' + JSON.stringify(value))
        } },
        text: { min: 1, max: 1, call: ([value]) => value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value) },
        cur: { min: 1, max: 1, call: ([value]) => parseMeter(value, 'cur').cur },
        cap: { min: 1, max: 1, call: ([value]) => {
          const meter = parseMeter(value, 'cap')
          if (meter.cap === null) throw typeError('cap() 需要「目前/上限」格式的文字')
          return meter.cap
        } },
        // 下面幾個由 evaluate 特別處理（需要出處或靜態參數）
        find: { min: 2, max: 2, special: true },
        findAll: { min: 2, max: 2, special: true },
        pathOf: { min: 1, max: 1, special: true },
        keyOf: { min: 1, max: 1, special: true },
        why: { min: 1, max: 1, special: true },
        usedDefault: { min: 1, max: 1, special: true },
      }
      const FUNCTION_NAMES = Object.keys(FUNCTIONS)
      // 共用公式不能取的名字。固定寫死 1.5.0 的名單：以後新增內建函數時不要加進來，
      // 不然已經取了那個名字的舊卡會整份規則不執行（同名時要讓卡片自己的公式優先，只給警告）。
      const RESERVED_FUNCTIONS = ['count', 'sum', 'len', 'max', 'min', 'abs', 'floor', 'ceil', 'round', 'clamp', 'has', 'hasAny', 'hasAll', 'get', 'join', 'union', 'keys', 'range', 'slice', 'sortBy', 'num', 'text', 'cur', 'cap', 'find', 'findAll', 'pathOf', 'keyOf', 'why', 'usedDefault']

      // 這些函數把容器裡的項目原樣交出來：先記住每一項的出處，結果才找得回原本的路徑
      const KEEPS_ITEMS = new Set(['sortBy', 'slice', 'union', 'get'])
      function rememberItems(scope, container) {
        const known = container !== null && typeof container === 'object' && scope.provenance ? scope.provenance.get(container) : null
        if (known && fromMvu(known.path)) for (const key of visibleEntries(container)) child(scope, known, key)
      }

      function judgmentMeta(tree, scope) {
        const arg = tree.args[0]
        const segs = arg.segs.map(seg => seg.k === 'key' ? { k: 'key', name: seg.name } : { k: 'index', value: evaluate(seg.expr, scope) })
        return scope.judgment ? scope.judgment(arg.base.name, segs) : null
      }

      /** 求值，回傳一般的值；有 [*]、$*、** 的路徑回傳清單。 */
      function evaluate(tree, scope) {
        switch (tree.t) {
          case 'lit': return tree.v
          case 'list': {
            const results = tree.items.map(item => evaluateTracked(item, scope))
            const values = results.map(refsValue)
            results.forEach((result, index) => { if (!result.multi && maybePath(values[index])) bindTracker(values, index, result.refs[0].tracked) })
            return values
          }
          case 'name':
          case 'path':
            return refsValue(evaluateRefs(tree, scope))
          case 'un': {
            const value = evaluate(tree.a, scope)
            return tree.op === '!' ? !value : -asNumber(value, '負號')
          }
          case 'cond': return evaluate(tree.c, scope) ? evaluate(tree.a, scope) : evaluate(tree.b, scope)
          case 'bin': {
            if (tree.op === '&&') return evaluate(tree.a, scope) ? evaluate(tree.b, scope) : false
            if (tree.op === '||') { const left = evaluate(tree.a, scope); return left ? left : evaluate(tree.b, scope) }
            if (tree.op === '??') { const left = evaluate(tree.a, scope); return left === null || left === undefined ? evaluate(tree.b, scope) : left }
            const a = evaluate(tree.a, scope), b = evaluate(tree.b, scope)
            if (tree.op === '==') return equals(a, b)
            if (tree.op === '!=') return !equals(a, b)
            const x = asNumber(a, '「' + tree.op + '」'), y = asNumber(b, '「' + tree.op + '」')
            switch (tree.op) {
              case '<': return x < y
              case '<=': return x <= y
              case '>': return x > y
              case '>=': return x >= y
              case '+': return x + y
              case '-': return x - y
              case '*': return x * y
              case '/': if (y === 0) throw new PjError('PJ_RULE_DIV_ZERO', '除以零'); return x / y
              case '%': if (y === 0) throw new PjError('PJ_RULE_DIV_ZERO', '除以零'); return x % y
            }
            break
          }
          case 'call': {
            if (tree.shared) return refsValue(callShared(tree, scope))
            const spec = FUNCTIONS[tree.fn]
            if (!spec.special) {
              const args = tree.args.map(arg => evaluate(arg, scope))
              if (KEEPS_ITEMS.has(tree.fn)) for (const arg of args) rememberItems(scope, arg)
              const value = spec.call(args, args)
              if (KEEPS_ITEMS.has(tree.fn) && Array.isArray(value)) keepTrackers(args, value)
              return value
            }
            switch (tree.fn) {
              case 'find':
              case 'findAll':
                return refsValue(evaluateRefs(tree, scope))
              case 'pathOf': {
                const result = evaluateRefs(tree.args[0], scope)
                const targets = result.refs.map(ref => pathTarget(scope, ref))
                const paths = targets.map(ref => formatPath(currentPath(ref)))
                if (!result.multi) return paths[0]
                targets.forEach((ref, index) => bindTracker(paths, index, { ref, suffix: '' }))
                return paths
              }
              case 'keyOf': {
                const result = evaluateRefs(tree.args[0], scope)
                const keys = result.refs.map(ref => typeof ref.key === 'string' ? ref.key : null)
                return result.multi ? keys : keys[0]
              }
              case 'why': {
                const meta = judgmentMeta(tree, scope)
                return meta && typeof meta.reason === 'string' ? meta.reason : null
              }
              case 'usedDefault': {
                const meta = judgmentMeta(tree, scope)
                return Boolean(meta && meta.usedDefault)
              }
            }
          }
        }
        throw new PjError('PJ_INTERNAL', '公式樹有不認得的節點')
      }

      /**
       * 這個 Ref 現在的路徑（陣列）；那一項已經被刪掉就是 null。
       * 從最上層往下走，每一層清單照刪除紀錄推算位置；中間有一層整個被 set 換掉時，接著用換上去的內容裡同一個位置。
       */
      function currentPath(ref) {
        if (!ref || !ref.path || ref.gone) return null
        const levels = []
        for (let level = ref; level; level = level.up) levels.unshift(level)
        if (levels.length !== ref.path.length) return ref.path.slice() // 從紀錄還原的：存的就是當時的位置
        const path = [ref.path[0]]
        let node = levels[0].value
        for (const level of levels.slice(1)) {
          let key = level.key
          if (typeof key === 'number' && Array.isArray(level.holder)) {
            // 換上去的清單接著舊清單的刪除紀錄（carryRemovals），所以直接用現在這個清單的
            key = shiftedIndex(Array.isArray(node) ? node : level.holder, key, level.since)
            if (key === null) return null
          } else if (ref.value !== null && isObject(node) && !Object.prototype.hasOwnProperty.call(node, key)) return null // 當時有、現在沒有這個鍵了
          path.push(key)
          node = node !== null && typeof node === 'object' ? node[key] : undefined
        }
        return path
      }

      /** pathOf(ref) 指的那一項。判斷的答案是生成選項的 ID 時，換成那個選項原本的項目（聲明規格 §4.3「找回原始資料」）。 */
      function pathTarget(scope, ref) {
        return (scope.optionPath && ref.path ? scope.optionPath(ref.path, ref.value) : null) || ref
      }

      // ---- 存下來的 pathOf 結果（規格 §3.5）----
      // 路徑存進變量、清單、物件後只是一段文字，這裡另外記它指的是哪一項：
      // 容器（階段結果、清單、物件）→ { 鍵或位置: { ref, suffix } }，suffix 是後面接的文字（@{pathOf(w)}.血 的 .血）。
      // 只跟著值走，不比對文字：作者直接寫的 mvu.隊[2] 就是當下的第幾項。
      const TRACKED = new WeakMap()
      function bindTracker(holder, key, tracker) {
        const table = TRACKED.get(holder)
        if (tracker) {
          if (table) table.set(key, tracker)
          else TRACKED.set(holder, new Map([[key, tracker]]))
        } else if (table) table.delete(key)
      }
      function trackedAt(holder, key) {
        const table = holder !== null && typeof holder === 'object' ? TRACKED.get(holder) : null
        return (table && table.get(key)) || null
      }
      /** 複製值之後，把記號搬到副本。 */
      function copyTrackers(from, to) {
        if (from === null || typeof from !== 'object' || to === null || typeof to !== 'object') return
        for (const [key, tracker] of TRACKED.get(from) || []) bindTracker(to, key, tracker)
        for (const key of Object.keys(from)) copyTrackers(from[key], to[key])
      }
      /** sortBy、slice、union 重新排過的清單：照原本清單裡同一段文字的記號。 */
      function keepTrackers(lists, value) {
        value.forEach((item, index) => {
          if (!maybePath(item)) return
          for (const list of lists) for (const [key, tracker] of (list !== null && typeof list === 'object' && TRACKED.get(list)) || []) if (list[key] === item) bindTracker(value, index, tracker)
        })
      }
      function maybePath(value) {
        return typeof value === 'string' && value.startsWith('mvu')
      }

      /** 公式算出來的文字指的是哪一項：{ ref, suffix }；不是 pathOf 來的就是 null（一般文字）。 */
      function trackerOf(tree, scope) {
        switch (tree.t) {
          case 'name':
          case 'path': {
            const { refs, multi } = evaluateRefs(tree, scope)
            return (!multi && refs[0].tracked) || null
          }
          case 'cond': return trackerOf(evaluate(tree.c, scope) ? tree.a : tree.b, scope)
          case 'bin': {
            if (!['??', '||', '&&'].includes(tree.op)) return null
            const left = evaluate(tree.a, scope)
            const useLeft = tree.op === '??' ? left !== null && left !== undefined : tree.op === '||' ? Boolean(left) : false
            return tree.op === '&&' && !left ? null : trackerOf(useLeft ? tree.a : tree.b, scope)
          }
          case 'call': {
            if (tree.shared) {
              return callShared(tree, scope).refs[0].tracked || null
            }
            if (tree.fn === 'pathOf') {
              const { refs, multi } = evaluateRefs(tree.args[0], scope)
              return multi ? null : { ref: pathTarget(scope, refs[0]), suffix: '' }
            }
            if (tree.fn === 'find') return evaluateRefs(tree, scope).refs[0].tracked || null
            if (tree.fn === 'text') return trackerOf(tree.args[0], scope)
            if (tree.fn === 'join') {
              const first = trackerOf(tree.args[0], scope)
              return first && { ref: first.ref, suffix: first.suffix + FUNCTIONS.join.call(tree.args.slice(1).map(arg => evaluate(arg, scope))) }
            }
            if (tree.fn === 'get') {
              const map = evaluate(tree.args[0], scope)
              const key = evaluate(tree.args[1], scope)
              return isObject(map) && Object.prototype.hasOwnProperty.call(map, key) ? trackedAt(map, key) : trackerOf(tree.args[2], scope)
            }
            return null
          }
        }
        return null
      }

      /** 記號現在的路徑文字；那一項已經被刪掉就是 null。 */
      function trackedText(tracker) {
        const path = currentPath(tracker.ref)
        return path ? formatPath(path) + tracker.suffix : null
      }

      /** 存進紀錄的路徑：路徑陣列；那一項已經被刪掉就是 { key }（keyOf 還要用）。 */
      function savedPath(ref) {
        return currentPath(ref) || { key: typeof ref.key === 'string' ? ref.key : null }
      }

      /** 階段結果裡存下的 pathOf 結果：[{ at: 在結果裡的位置, path: savedPath, suffix }]；沒有就是 null。 */
      function collectTrackers(results) {
        const out = []
        const visit = (value, at) => {
          if (value === null || typeof value !== 'object') return
          for (const [key, { ref, suffix }] of TRACKED.get(value) || []) if (ref.path) out.push({ at: [...at, key], path: savedPath(ref), suffix })
          for (const key of Object.keys(value)) visit(value[key], [...at, Array.isArray(value) ? Number(key) : key])
        }
        visit(results, [])
        return out.length ? out : null
      }
      function restoreTrackers(results, saved) {
        for (const { at, path, suffix } of Array.isArray(saved) ? saved : []) {
          const holder = at.slice(0, -1).reduce((node, key) => (node !== null && typeof node === 'object' ? node[key] : null), results)
          if (holder !== null && typeof holder === 'object') bindTracker(holder, at[at.length - 1], { ref: restoredRef(null, path), suffix })
        }
      }

      /**
       * 階段結果裡哪些項目來自 MVU：清單是 { 結果名: [savedPath | null（不是 MVU 的）, …] }，
       * 結果本身就是一項（pick 抽一個）時是 { 結果名: { item: savedPath } }；沒有就是 null。
       * 結果存成紀錄後物件會換成副本，沿用裁定、試跑預覽時靠它找回出處（restoreOrigins）。
       */
      function collectOrigins(results, provenance) {
        const out = {}
        for (const [name, list] of Object.entries(isObject(results) ? results : {})) {
          // 抽選只抽一個：結果本身就是 MVU 裡的那一項
          const self = list !== null && typeof list === 'object' ? provenance.get(list) : null
          if (self && fromMvu(self.path)) { out[name] = { item: savedPath(self) }; continue }
          if (!Array.isArray(list)) continue
          const paths = list.map(item => {
            const origin = item !== null && typeof item === 'object' ? provenance.get(item) : null
            return origin && fromMvu(origin.path) ? savedPath(origin) : null
          })
          if (paths.some(path => path !== null)) out[name] = paths
        }
        return Object.keys(out).length ? out : null
      }

      /** 從紀錄還原的出處（savedPath 的反向）。 */
      function restoredRef(value, path) {
        return Array.isArray(path) ? makeRef(value, path, null, path[path.length - 1]) : { ...makeRef(value, ['mvu'], null, path.key), gone: true }
      }

      function restoreOrigins(results, origins, provenance) {
        for (const [name, paths] of Object.entries(origins || {})) {
          if (isObject(paths) && paths.item) {
            const value = isObject(results) ? results[name] : null
            if (value !== null && typeof value === 'object') provenance.set(value, restoredRef(value, paths.item))
            continue
          }
          const list = isObject(results) && Array.isArray(results[name]) ? results[name] : []
          list.forEach((item, index) => {
            const path = Array.isArray(paths) ? paths[index] : null
            if (item !== null && typeof item === 'object' && path) provenance.set(item, restoredRef(item, path))
          })
        }
      }

      /** 求值並保留出處的單一結果（給 each／for／collect 綁定局部名字）。 */
      function evaluateItems(tree, scope) {
        const result = evaluateRefs(tree, scope)
        if (result.multi) return result.refs
        const value = result.refs[0].value
        if (Array.isArray(value)) {
          return visibleEntries(value).map(index => {
            const item = value[index]
            const known = item !== null && typeof item === 'object' && scope.provenance ? scope.provenance.get(item) : null
            return known || (result.refs[0].path ? child(scope, result.refs[0], index) : makeRef(item, null, value, index))
          })
        }
        if (isObject(value)) return visibleKeys(value).map(key => result.refs[0].path ? child(scope, result.refs[0], key) : makeRef(value[key], null, value, key))
        if (value === null) return []
        throw typeError('需要清單或物件，拿到 ' + JSON.stringify(value))
      }

      return { RESERVED_ROOTS, META_KEY, META_EXTENSIBLE, tokenize, parseFormula, parseFragments, walkFormula, formulaRoots, staticPath, noteRemoval, carryRemovals, makeRef, keyFor, formatPath, evaluateRefs, FUNCTIONS, FUNCTION_NAMES, RESERVED_FUNCTIONS, evaluate, currentPath, bindTracker, copyTrackers, trackerOf, trackedText, savedPath, collectTrackers, restoreTrackers, collectOrigins, restoredRef, restoreOrigins, evaluateItems }
    })()
    // ---- lib/core/template.js ----
    const __m_lib_core_template = (() => {
      // @ 模板（聲明規格.md §3.1、§3.2）。
      //   @{公式}  @[\d]  @[材料:名字]  @if(…) @elif(…) @else @end  @each(公式 as 名字[, sep '文字']) … @end  @@
      // 換行規則：一整行只有流程控制標籤時，那一行不輸出、也不留空行。
      // 型別規則：沒有 @ 是字面值；整欄只有一個 @{…} 保留算出來的型別；其他情況一律是文字。

      const { PjError } = __m_lib_core_errors
      const { parseFormula, evaluate, evaluateItems, walkFormula, trackerOf, trackedText, bindTracker } = __m_lib_core_formula

      function loadError(message, source) {
        return new PjError('PJ_RULE_LOAD_FAILED', '模板寫法錯誤：' + message + (source !== undefined ? '（' + String(source).slice(0, 60) + '）' : ''))
      }
      function renderError(message) {
        return new PjError('PJ_RULE_TEMPLATE', message)
      }

      const LOCAL_NAME = /^[\p{L}_][\p{L}\p{N}_]*$/u

      // 從 start 開始找到對應的結尾字元，跳過 '…' 文字（含 \' 跳脫）與巢狀括號。
      function scanClose(source, start, open, close) {
        let depth = 1
        for (let i = start; i < source.length; i++) {
          const ch = source[i]
          if (ch === "'") {
            i++
            while (i < source.length && source[i] !== "'") { if (source[i] === '\\') i++; i++ }
            if (i >= source.length) return -1
            continue
          }
          if (ch === open) depth++
          else if (ch === close && --depth === 0) return i
        }
        return -1
      }

      function parseSep(text, source) {
        const body = text.slice(1, -1)
        let out = ''
        for (let i = 0; i < body.length; i++) {
          if (body[i] === '\\') {
            const next = body[++i]
            if (next === undefined) throw loadError('sep 的文字寫法錯誤', source)
            out += next === 'n' ? '\n' : next === 't' ? '\t' : next
          } else out += body[i]
        }
        return out
      }

      /** 斷詞：文字、換行、運算式、控制標籤。 */
      function lex(source) {
        const tokens = []
        let text = ''
        const flush = () => { if (text) { tokens.push({ type: 'text', value: text }); text = '' } }
        let i = 0
        while (i < source.length) {
          const ch = source[i]
          if (ch === '\n') { flush(); tokens.push({ type: 'nl' }); i++; continue }
          if (ch !== '@') { text += ch; i++; continue }
          const rest = source.slice(i + 1)
          if (rest[0] === '@') { text += '@'; i += 2; continue }
          if (rest[0] === '{') {
            const end = scanClose(source, i + 2, '{', '}')
            if (end < 0) throw loadError('@{ 少了結尾的 }', source)
            flush()
            const formulaText = source.slice(i + 2, end)
            if (formulaText.includes('@{')) throw loadError('@{ } 裡不能再寫 @{ }，名字直接寫', source)
            tokens.push({ type: 'expr', formula: parseFormula(formulaText), text: formulaText })
            i = end + 1
            continue
          }
          if (rest.startsWith('[\\d]')) { flush(); tokens.push({ type: 'index' }); i += 5; continue }
          if (rest.startsWith('[材料:')) {
            const end = source.indexOf(']', i + 5)
            if (end < 0) throw loadError('@[材料: 少了結尾的 ]', source)
            const name = source.slice(i + 5, end).trim()
            if (!name) throw loadError('@[材料:] 少了材料名字', source)
            flush()
            tokens.push({ type: 'material', name })
            i = end + 1
            continue
          }
          const control = rest.match(/^(each|elif|if)\(/)
          if (control) {
            const open = i + 1 + control[1].length
            const end = scanClose(source, open + 1, '(', ')')
            if (end < 0) throw loadError('@' + control[1] + '( 少了結尾的 )', source)
            const inner = source.slice(open + 1, end)
            flush()
            if (control[1] === 'each') {
              const match = inner.match(/^([\s\S]*\S)\s+as\s+([\p{L}_][\p{L}\p{N}_]*)\s*(?:,\s*sep\s+('(?:\\.|[^'\\])*'))?\s*$/u)
              if (!match) throw loadError('@each 要寫成 @each(清單 as 名字) 或 @each(清單 as 名字, sep \'文字\')', source)
              tokens.push({ type: 'each', formula: parseFormula(match[1]), name: match[2], sep: match[3] ? parseSep(match[3], source) : '' })
            } else {
              tokens.push({ type: control[1], formula: parseFormula(inner) })
            }
            i = end + 1
            continue
          }
          if (rest.startsWith('else')) { flush(); tokens.push({ type: 'else' }); i += 5; continue }
          if (rest.startsWith('end')) { flush(); tokens.push({ type: 'end' }); i += 4; continue }
          throw loadError('看不懂的「@' + rest.slice(0, 6) + '」；要寫 @ 字元請用 @@', source)
        }
        flush()
        return tokens
      }

      const CONTROL = new Set(['if', 'elif', 'else', 'end', 'each'])

      /** 換行規則：只有控制標籤（和空白）的行整行拿掉，連同它的換行。 */
      function dropControlLines(tokens) {
        const lines = [[]]
        for (const token of tokens) {
          lines[lines.length - 1].push(token)
          if (token.type === 'nl') lines.push([])
        }
        const out = []
        for (const line of lines) {
          const body = line.filter(token => token.type !== 'nl')
          const controlOnly = body.some(token => CONTROL.has(token.type)) &&
            body.every(token => CONTROL.has(token.type) || (token.type === 'text' && !token.value.trim()))
          if (controlOnly) out.push(...body.filter(token => CONTROL.has(token.type)))
          else out.push(...line)
        }
        return out
      }

      function buildTree(tokens, source) {
        let at = 0
        function block(stopAt) {
          const nodes = []
          while (at < tokens.length) {
            const token = tokens[at]
            if (stopAt.includes(token.type)) return nodes
            at++
            if (token.type === 'if') {
              const branches = [{ test: token.formula, body: block(['elif', 'else', 'end']) }]
              let otherwise = null
              while (at < tokens.length && tokens[at].type === 'elif') {
                const test = tokens[at++].formula
                branches.push({ test, body: block(['elif', 'else', 'end']) })
              }
              if (at < tokens.length && tokens[at].type === 'else') { at++; otherwise = block(['end', 'elif', 'else']) }
              if (at >= tokens.length || tokens[at].type !== 'end') throw loadError('@if 少了 @end', source)
              at++
              nodes.push({ type: 'if', branches, otherwise })
            } else if (token.type === 'each') {
              const body = block(['end', 'elif', 'else'])
              if (at >= tokens.length || tokens[at].type !== 'end') throw loadError('@each 少了 @end', source)
              at++
              nodes.push({ type: 'each', formula: token.formula, name: token.name, sep: token.sep, body })
            } else if (token.type === 'elif' || token.type === 'else' || token.type === 'end') {
              throw loadError('多出來的 @' + token.type, source)
            } else nodes.push(token)
          }
          return nodes
        }
        const nodes = block([])
        if (at < tokens.length) throw loadError('多出來的 @' + tokens[at].type, source)
        return nodes
      }

      /**
       * 編譯一個欄位。回傳：
       *   { kind: 'literal', value }                       沒有 @
       *   { kind: 'single', formula, text }                整欄只有一個 @{…}
       *   { kind: 'template', nodes }                      其他（結果一律是文字）
       */
      function compileTemplate(source) {
        if (typeof source !== 'string') return { kind: 'literal', value: source }
        if (!source.includes('@')) return { kind: 'literal', value: source }
        const tokens = lex(source)
        if (tokens.length === 1 && tokens[0].type === 'expr') return { kind: 'single', formula: tokens[0].formula, text: tokens[0].text }
        const nodes = buildTree(dropControlLines(tokens), source)
        const onlyText = nodes.every(node => node.type === 'text' || node.type === 'nl')
        if (onlyText) return { kind: 'literal', value: nodes.map(node => node.type === 'nl' ? '\n' : node.value).join('') }
        return { kind: 'template', nodes }
      }

      /** 走過編譯結果的每個部分（載入檢查用）：公式、材料嵌入、@[\d]、@each 的局部名字。 */
      function templateParts(compiled) {
        // formulaLocals 和 formulas 一一對應：那條公式所在範圍的 @each 名字
        const parts = { formulas: [], formulaLocals: [], materials: [], usesIndex: false, locals: [] }
        const add = (formula, scope) => { parts.formulas.push(formula); parts.formulaLocals.push(scope) }
        if (compiled.kind === 'single') add(compiled.formula, [])
        const visit = (nodes, scope) => {
          for (const node of nodes) {
            if (node.type === 'expr') add(node.formula, scope)
            else if (node.type === 'material') parts.materials.push(node.name)
            else if (node.type === 'index') parts.usesIndex = true
            else if (node.type === 'if') {
              for (const branch of node.branches) { add(branch.test, scope); visit(branch.body, scope) }
              if (node.otherwise) visit(node.otherwise, scope)
            } else if (node.type === 'each') {
              add(node.formula, scope)
              parts.locals.push(node.name)
              visit(node.body, [...scope, node.name])
            }
          }
        }
        if (compiled.kind === 'template') visit(compiled.nodes, [])
        return parts
      }

      /** 值放進文字時的寫法。 */
      function toText(value) {
        if (value === null || value === undefined) return ''
        if (typeof value === 'string') return value
        if (typeof value === 'number' || typeof value === 'boolean') return String(value)
        if (Array.isArray(value) && value.every(item => item === null || typeof item !== 'object')) return value.map(toText).join('、')
        return JSON.stringify(value)
      }

      /** 公式裡有沒有 [*]、$*、**（會算出多個值）。 */
      function hasWildcard(tree) {
        let found = false
        walkFormula(tree, node => {
          if (node.t === 'path' && node.segs.some(seg => seg.k === 'all' || seg.k === 'keys' || seg.k === 'deep')) found = true
        })
        return found
      }

      // 生成選項逐項渲染（聲明規格 §4.3「key 和 value 裡的 [*]／$* 指同一項」）：有萬用字元的公式取第 ctx.item 個值。
      function evaluateField(formula, scope, ctx) {
        const value = evaluate(formula, scope)
        if (typeof ctx.item === 'number' && Array.isArray(value) && hasWildcard(formula)) return ctx.item < value.length ? value[ctx.item] : null
        return value
      }

      /**
       * 渲染。ctx：{ index?: number, item?: number, material?: (name) => string }。
       * 回傳值的型別照 §3.2。
       */
      function renderTemplate(compiled, scope, ctx = {}) {
        if (compiled.kind === 'literal') return compiled.value
        if (compiled.kind === 'single') return evaluateField(compiled.formula, scope, ctx)
        return renderNodes(compiled.nodes, scope, ctx)
      }

      function renderNodes(nodes, scope, ctx) {
        let out = ''
        for (const node of nodes) {
          switch (node.type) {
            case 'text': out += node.value; break
            case 'nl': out += '\n'; break
            case 'expr': {
              const value = evaluateField(node.formula, scope, ctx)
              out += typeof ctx.expr === 'function' ? ctx.expr(value, node.formula, scope) : toText(value)
              break
            }
            case 'index':
              if (typeof ctx.index !== 'number') throw renderError('@[\\d] 只能用在逐項展開的地方（options 的 key／value、each.key）')
              out += String(ctx.index)
              break
            case 'material':
              if (typeof ctx.material !== 'function') throw renderError('這裡不能用 @[材料:' + node.name + ']')
              out += ctx.material(node.name)
              break
            case 'if': {
              const branch = node.branches.find(item => evaluate(item.test, scope))
              if (branch) out += renderNodes(branch.body, scope, ctx)
              else if (node.otherwise) out += renderNodes(node.otherwise, scope, ctx)
              break
            }
            case 'each': {
              const items = evaluateItems(node.formula, scope)
              out += items.map(ref => renderNodes(node.body, scope.child({ [node.name]: ref }), ctx)).join(node.sep)
              break
            }
          }
        }
        return out
      }

      // ---------- 路徑欄位（§3.5「路徑裡的 @{…}」） ----------

      const MARK = '\u0000' // 代入值的記號：\0編號\0，等路徑切好段才換成值，值裡的 . [ ] ' 就不會被當成路徑語法
      const MARKS = /\u0000(\d+)\u0000/g

      function quoteBody(text) {
        return text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
      }

      /**
       * 渲染路徑欄位（change 的目標、mvu 材料的 paths），回傳路徑文字。
       * - 「.」後面、「[ ]」裡的 @{…} 是鍵名的一部分：整段算出來是一個鍵，含 -、空格、. 都可以。
       * - 開頭的 @{…} 是 pathOf 的結果時，換成那一項現在的位置（中間刪過清單前面的項目也不會指錯）。
       * - 開頭的 @{…}（例如 @{pathOf(w)}）、直接接在 ] 或別的 @{…} 後面的，照原樣當成路徑。
       * 代入的鍵名是空的，或是物件、清單，丟 PjError。
       */
      function renderPath(compiledValue, scope, ctx = {}) {
        const compiled = compiledValue.kind === 'field' ? compiledValue.compiled : compiledValue
        const lead = (value, formula, localScope, rest = '') => {
          if (toText(value) === '' && /^(?:$|[.[])/.test(rest)) throw new PjError('PJ_RULE_PATH_MISSING', '路徑開頭的 @{…} 算出來是空的：前面沒有選到，或那一項已經被刪掉了', { detail: { noTarget: true } })
          const tracker = typeof value === 'string' ? trackerOf(formula, localScope) : null
          if (!tracker) return toText(value)
          const now = trackedText(tracker)
          if (!now) throw new PjError('PJ_RULE_PATH_MISSING', '「' + value + '」那一項已經被刪掉了', { detail: { noTarget: true } })
          return now
        }
        if (compiled.kind === 'single') return lead(evaluateField(compiled.formula, scope, ctx), compiled.formula, scope)
        if (compiled.kind !== 'template') return toText(renderTemplate(compiled, scope, ctx))
        const values = []
        const sources = [] // 每個值的公式和作用域
        const source = renderTemplate(compiled, scope, { ...ctx, expr: (value, formula, localScope) => { sources.push([formula, localScope]); return MARK + (values.push(value) - 1) + MARK } }).trimStart()
        const shown = () => source.replace(MARKS, '@{…}')
        // 只有一項的清單當成那一項：多選題只選一個時，1.2.0 以前就能直接當鍵名用
        const one = value => (Array.isArray(value) && value.length === 1 ? value[0] : value)
        const keyText = raw => {
          const value = Array.isArray(raw) && !raw.length ? '' : one(raw)
          if (value !== null && typeof value === 'object') throw new PjError('PJ_RULE_TYPE', '路徑「' + shown() + '」代入的鍵名要是文字或數字，算出來是' + (Array.isArray(value) ? '有 ' + value.length + ' 項的清單' : '物件'), { detail: { noTarget: true } })
          return toText(value)
        }
        const emptyName = () => new PjError('PJ_RULE_PATH_MISSING', '路徑「' + shown() + '」代入的鍵名是空的', { detail: { noTarget: true } })
        const segment = run => {
          const only = /^\s*\u0000(\d+)\u0000\s*$/.exec(run)
          if (only) {
            const value = one(values[Number(only[1])])
            if (Number.isSafeInteger(value) && value >= 0) return '[' + value + ']'
          }
          // $@{n}：第 n 個鍵
          const nth = /^\s*\$\u0000(\d+)\u0000\s*$/.exec(run)
          let nthValue = nth && one(values[Number(nth[1])])
          if (typeof nthValue === 'string' && /^\d+$/.test(nthValue)) nthValue = Number(nthValue) // 選項 id 是文字的 "0"
          if (nth && Number.isSafeInteger(nthValue) && nthValue >= 0) return '.$' + nthValue
          const text = run.trim().replace(MARKS, (_, index) => keyText(values[Number(index)]))
          if (!text) throw emptyName()
          return "['" + quoteBody(text) + "']"
        }
        let out = ''
        let i = 0
        while (i < source.length) {
          const rest = source.slice(i)
          let match
          if ((match = /^'(?:\\[\s\S]|[^'\\])*'/.exec(rest))) {
            const quoted = match[0].replace(MARKS, (_, index) => quoteBody(keyText(values[Number(index)])))
            if (quoted === "''" && match[0] !== quoted) throw emptyName()
            out += quoted
          }
          else if ((match = /^\.([^.[\]]*)/.exec(rest))) out += match[1].includes(MARK) ? segment(match[1]) : match[0]
          else if ((match = /^\[([^\]'[]*\u0000\d+\u0000[^\]'[]*)\]/.exec(rest))) out += segment(match[1])
          else if ((match = /^\u0000(\d+)\u0000/.exec(rest))) out += i === 0 ? lead(values[Number(match[1])], ...sources[Number(match[1])], source.slice(match[0].length)) : toText(values[Number(match[1])])
          else { out += source[i]; i += 1; continue }
          i += match[0].length
        }
        return out
      }

      // ---------- 欄位型別（§3.6） ----------

      const EXPECT_LABEL = { text: '文字', bool: '是非', number: '數字', list: '清單', textList: '文字清單', any: '任意值', textOrNumber: '文字或數字' }

      /** 檢查渲染結果符不符合欄位要求的型別；不符就丟 PJ_RULE_TYPE。 */
      function checkType(value, expect, where) {
        const ok = {
          any: () => true,
          text: () => typeof value === 'string',
          bool: () => typeof value === 'boolean',
          number: () => typeof value === 'number' && Number.isFinite(value),
          list: () => Array.isArray(value),
          textList: () => Array.isArray(value) && value.every(item => typeof item === 'string'),
          textOrNumber: () => typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)),
        }[expect]
        if (!ok) throw new PjError('PJ_INTERNAL', '未知的欄位型別：' + expect)
        if (!ok()) throw new PjError('PJ_RULE_TYPE', (where ? where + '：' : '') + '要' + EXPECT_LABEL[expect] + '，算出來是 ' + JSON.stringify(value), { detail: { path: where || '' } })
        return value
      }

      /** 編譯時就能確定的型別問題：非文字欄位只能寫字面值或單獨一個 @{…}。 */
      function checkFieldShape(compiled, expect) {
        if (expect === 'text' || expect === 'any') return null
        if (compiled.kind === 'template') return '這個欄位要' + EXPECT_LABEL[expect] + '，只能寫字面值或單獨一個 @{…}'
        if (compiled.kind === 'literal') {
          try { checkType(compiled.value, expect) } catch (error) { return error.message }
        }
        return null
      }

      function isLocalName(name) {
        return LOCAL_NAME.test(name)
      }

      // ---------- 物件、清單裡的值逐層代入（§3.2） ----------

      /** 編譯「任意」型別欄位的值：字串照 compileTemplate，物件、清單逐層往下；鍵名不代入。 */
      function compileValue(value) {
        if (typeof value === 'string') return { kind: 'field', compiled: compileTemplate(value) }
        if (Array.isArray(value)) return { kind: 'array', items: value.map(compileValue) }
        if (value !== null && typeof value === 'object') {
          return { kind: 'object', entries: Object.entries(value).map(([key, item]) => [key, compileValue(item)]) }
        }
        return { kind: 'field', compiled: { kind: 'literal', value } }
      }

      /** 欄位算出來的文字 text 指的是哪一項：單獨一個 @{…}，或 @{…} 開頭、後面接 . 或 [ 的（@{pathOf(w)}.血）。不是就 null。 */
      function trackerOfField(compiledValue, scope, text) {
        const compiled = compiledValue.kind === 'field' ? compiledValue.compiled : compiledValue
        if (typeof text !== 'string') return null
        if (compiled.kind === 'single') return trackerOf(compiled.formula, scope)
        if (compiled.kind !== 'template' || compiled.nodes[0].type !== 'expr') return null
        const { formula } = compiled.nodes[0]
        const tracker = trackerOf(formula, scope)
        const suffix = tracker ? text.slice(toText(evaluate(formula, scope)).length) : ''
        return tracker && /^(?:$|[.[])/.test(suffix) ? { ref: tracker.ref, suffix: tracker.suffix + suffix } : null
      }

      function renderValue(compiledValue, scope, ctx = {}) {
        // 清單、物件裡的 pathOf 結果，記下它指的是哪一項（規格 §3.5）
        const put = (out, key, item) => {
          out[key] = renderValue(item, scope, ctx)
          if (typeof out[key] === 'string') bindTracker(out, key, trackerOfField(item, scope, out[key]))
        }
        if (compiledValue.kind === 'array') {
          const out = []
          compiledValue.items.forEach((item, index) => put(out, index, item))
          return out
        }
        if (compiledValue.kind === 'object') {
          const out = {}
          for (const [key, item] of compiledValue.entries) put(out, key, item)
          return out
        }
        if (compiledValue.kind === 'field') return renderTemplate(compiledValue.compiled, scope, ctx)
        return renderTemplate(compiledValue, scope, ctx) // 一般欄位的編譯結果（literal／single／template）也接受
      }

      return { scanClose, compileTemplate, templateParts, toText, hasWildcard, renderTemplate, renderPath, checkType, checkFieldShape, isLocalName, compileValue, trackerOfField, renderValue }
    })()
    // ---- lib/core/scope.js ----
    const __m_lib_core_scope = (() => {
      // 作用域（聲明規格.md §3.4）：根名、階段結果、局部名字。局部名字用 child() 疊上去，用完就丟。
      // 局部名字綁的是 Ref（值＋原始路徑），所以 pathOf(p) 找得回 p 在 MVU 裡的位置。

      const { makeRef, RESERVED_ROOTS } = __m_lib_core_formula

      /**
       * roots：{ mvu, mvuStart, prev, sys, const, events, 階段id: 結果, … }，值是一般的值。
       * options.judgment(root, segs) → { reason, usedDefault } | null：why()／usedDefault() 用。
       *   （聲明規格 §3.5「pathOf 記的是那一項而不是數字位置」）。
       * options.optionPath(path, value) → 那個選項的 Ref | null：判斷答案是生成選項的 ID 時，pathOf 回傳選項原本的路徑。
       * options.formulas：共用公式表（formulas.js），沒有就不能叫共用公式。
       */
      function createScope(roots, options = {}) {
        const rootRefs = new Map()
        for (const [name, value] of Object.entries(roots)) rootRefs.set(name, makeRef(value, [name]))
        const provenance = options.provenance || new WeakMap()
        return build(rootRefs, null, provenance, options.judgment || null, options.optionPath || null, options.formulas || null)
      }

      function build(bindings, parent, provenance, judgment, optionPath, formulas) {
        const scope = {
          provenance,
          formulas,
          judgment,
          optionPath,
          resolve(name) {
            if (bindings.has(name)) return bindings.get(name)
            return parent ? parent.resolve(name) : undefined
          },
          has(name) {
            return Boolean(scope.resolve(name))
          },
          /** 疊一層局部名字：值可以是 Ref，或一般的值。 */
          child(locals = {}) {
            const map = new Map()
            for (const [name, value] of Object.entries(locals)) {
              map.set(name, isRef(value) ? value : makeRef(value, null))
            }
            return build(map, scope, provenance, judgment, optionPath, formulas)
          },
          /** 共用公式裡的作用域：參數（Ref）＋保留根名；看不到階段結果和局部名字。 */
          formulaScope(locals) {
            const roots = { resolve: name => (RESERVED_ROOTS.includes(name) ? scope.resolve(name) : undefined) }
            return build(new Map(Object.entries(locals)), roots, provenance, judgment, optionPath, formulas)
          },
          /** 在目前這一層設一個名字（程序階段的 let／roll…）。 */
          set(name, value) {
            bindings.set(name, isRef(value) ? value : makeRef(value, null))
          },
        }
        return scope
      }

      function isRef(value) {
        return value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'value') &&
          Object.prototype.hasOwnProperty.call(value, 'path') && Object.prototype.hasOwnProperty.call(value, 'holder')
      }

      return { createScope }
    })()
    // ---- lib/core/hash.js ----
    const __m_lib_core_hash = (() => {
      // 純 JS、同步的雜湊與亂數（架構.md §2）：瀏覽器試跑和 Node 正式裁定得到逐字相同的結果。
      // 不用 Buffer、node:crypto、Web Crypto。

      /** UTF-8 位元組數；宿主的 64 KB、256 KB 都用位元組算。 */
      function utf8Bytes(text) {
        return new TextEncoder().encode(String(text)).length
      }

      /** 值序列化成 JSON 後的 UTF-8 位元組數。 */
      function jsonBytes(value) {
        return utf8Bytes(JSON.stringify(value === undefined ? null : value))
      }

      /** cyrb53：53 位元雜湊，回傳數字。 */
      function cyrb53(text, seed = 0) {
        const str = String(text)
        let h1 = 0xdeadbeef ^ seed
        let h2 = 0x41c6ce57 ^ seed
        for (let i = 0; i < str.length; i++) {
          const ch = str.charCodeAt(i)
          h1 = Math.imul(h1 ^ ch, 2654435761)
          h2 = Math.imul(h2 ^ ch, 1597334677)
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
        h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
        h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
        return 4294967296 * (2097151 & h2) + (h1 >>> 0)
      }

      /** 文字雜湊，固定 14 位十六進位，用於規則雜湊、正文雜湊。 */
      function hashText(text) {
        return cyrb53(text).toString(16).padStart(14, '0')
      }

      /** 物件雜湊：鍵排序後序列化，鍵的順序不影響結果。 */
      function hashValue(value) {
        return hashText(stableStringify(value))
      }

      function stableStringify(value) {
        if (value === null || typeof value !== 'object') return JSON.stringify(value === undefined ? null : value)
        if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']'
        const keys = Object.keys(value).filter(key => value[key] !== undefined).sort()
        return '{' + keys.map(key => JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}'
      }

      /** sfc32 亂數產生器；種子由一串文字決定（設計.md §3.4）。回傳 () => [0, 1) 的函式。 */
      function createRng(seedText) {
        const text = String(seedText)
        let a = cyrb53(text, 1) >>> 0
        let b = cyrb53(text, 2) >>> 0
        let c = cyrb53(text, 3) >>> 0
        let d = cyrb53(text, 4) >>> 0
        const next = () => {
          a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0
          let t = (a + b) | 0
          a = b ^ (b >>> 9)
          b = (c + (c << 3)) | 0
          c = (c << 21) | (c >>> 11)
          d = (d + 1) | 0
          t = (t + d) | 0
          c = (c + t) | 0
          return (t >>> 0) / 4294967296
        }
        for (let i = 0; i < 12; i++) next()
        return next
      }

      /** 擲骰種子：gameId + turn + 原始輸入 + 重算序號 + 步驟位置 + 本輪第幾次執行（設計.md §3.4）。 */
      function diceSeed({ gameId, turn, rawInput, rejudge, stepPath, occurrence }) {
        return [gameId, turn, hashText(rawInput || ''), rejudge || 0, stepPath, occurrence || 0].join('|')
      }

      return { utf8Bytes, jsonBytes, cyrb53, hashText, hashValue, stableStringify, createRng, diceSeed }
    })()
    // ---- lib/core/settle.js ----
    const __m_lib_core_settle = (() => {
      // 結算與變量寫回的純邏輯（設計.md §7.1、§7.3）：本輪 change 整理成寫回清單、套到書記更新後的變量、
      // 宿主拒絕時還原被拒的路徑。告知書記跳過的路徑在 owner.js。

      const { hashText } = __m_lib_core_hash
      const { formatPath } = __m_lib_core_formula

      function clone(value) {
        return value === null || typeof value !== 'object' ? value : JSON.parse(JSON.stringify(value))
      }
      function isContainer(value) {
        return value !== null && typeof value === 'object'
      }
      function same(a, b) {
        return JSON.stringify(a) === JSON.stringify(b)
      }

      /** 讀一個路徑；中途不存在就回傳 undefined。 */
      function valueAt(root, segments) {
        let node = root
        for (const segment of segments) {
          if (!isContainer(node) || !Object.prototype.hasOwnProperty.call(node, segment)) return undefined
          node = node[segment]
        }
        return node
      }

      /** 正文雜湊（設計 §7.3）：先拿掉所有空白再算，宿主存檔時調整換行、空白也認得出來。 */
      function bodyHash(text) {
        return hashText(String(text || '').replace(/\s+/g, ''))
      }

      /** 路徑文字去掉開頭的 mvu.，給書記看的寫法。 */
      function plainPath(path) {
        return String(path || '').replace(/^mvu\.?/, '')
      }

      /**
       * 本輪 change 清單 → 寫回清單（設計 §7.1 第 2 點）：照 change 的先後一步一步重做，每一步都是當時的路徑和當時的值。
       * - set、add：記改完的值（不重放加減）。同一個路徑改好幾次只留一項；中間那個清單刪過項目、或它的上層整個換掉時分開記，
       *   因為同一個路徑前後可能不是同一項。
       * - push：加在哪個清單的第幾個、加了什麼；put：哪個物件的哪個鍵、值；remove：刪哪一項，附上刪之前的值。
       */
      function buildOps(changes) {
        const ops = []
        const latest = new Map() // 路徑 → 可以直接更新的那一項
        const forget = parent => { for (const [path, op] of latest) if (below(op.segments, parent) || same(op.segments, parent)) latest.delete(path) }
        for (const change of Array.isArray(changes) ? changes : []) {
          if (!change || !Array.isArray(change.segments)) continue
          const segments = change.segments.slice()
          if (change.op === 'set' || change.op === 'add') {
            const plain = !isContainer(change.before) && !isContainer(change.after)
            const last = ops[ops.length - 1]
            const again = plain ? latest.get(change.path) : last && last.op === 'set' && last.path === change.path ? last : null
            if (again) { again.value = clone(change.after); continue }
            const op = { op: 'set', path: change.path, segments, value: clone(change.after) }
            ops.push(op)
            if (plain) latest.set(change.path, op)
            else forget(segments)
            continue
          }
          if (change.op === 'push') ops.push({ op: 'push', path: change.path, segments: segments.slice(0, -1), at: segments[segments.length - 1], value: clone(change.after) })
          else if (change.op === 'put') ops.push({ op: 'put', path: change.path, segments, value: clone(change.after) })
          else if (change.op === 'remove') ops.push({ op: 'remove', path: change.path, segments, before: clone(change.before) })
          // push 只加在最後，不影響別的位置
          const removal = change.op === 'remove' && listRemoval(ops[ops.length - 1])
          if (change.op !== 'push') forget(removal ? removal.list : segments)
        }
        return ops
      }

      // ---- 清單刪過項目時，同一項前後的位置不一樣 ----

      const below = (path, parent) => path.length > parent.length && parent.every((key, index) => key === path[index])
      /** 刪的是清單的第幾項：{ list, at }；不是刪清單項目就 null。 */
      function listRemoval(op) {
        const at = op.op === 'remove' ? op.segments[op.segments.length - 1] : null
        return typeof at === 'number' ? { list: op.segments.slice(0, -1), at } : null
      }
      /** op 有沒有把 path 的上層整個換掉，而且中間隔著清單（換掉後同一個位置不一定是同一項）。 */
      const replaces = (op, path) => (op.op === 'set' || op.op === 'put') && below(path, op.segments) && path.slice(op.segments.length).some(key => typeof key === 'number')
      const moved = (path, depth, step) => path.map((key, index) => index === depth ? key + step : key)

      /**
       * 寫回清單第 index 項指的東西，在本輪開始時的路徑：{ path, replaced }。本輪才加進清單的是 null。
       * replaced：它在本輪整個換掉的內容裡，而且隔著清單，和開始時的那一項不一定是同一個。
       */
      function startOf(ops, index) {
        let path = ops[index].segments
        let replaced = false
        for (let i = index - 1; i >= 0; i--) {
          const op = ops[i]
          const removal = listRemoval(op)
          if (removal) {
            if (below(path, removal.list) && path[removal.list.length] >= removal.at) path = moved(path, removal.list.length, 1)
          } else if (op.op === 'push') {
            if (Number.isInteger(op.at) && below(path, op.segments) && path[op.segments.length] === op.at) return null
          } else if (replaces(op, path)) replaced = true
        }
        return { path, replaced }
      }

      /** 本輪改過、最後還在的值：[{ start, end }]（maxStep 用）。本輪才加進清單的沒有開始時的值、整個清單被換掉的認不出是哪一項，不列。 */
      function changedValues(changes) {
        const ops = buildOps(changes)
        const out = new Map()
        ops.forEach((op, index) => {
          if (op.op !== 'set' && op.op !== 'put') return
          const start = startOf(ops, index)
          const end = endOf(ops, index)
          if (start && end && !start.replaced && !end.replaced) out.set(JSON.stringify(end.path), { start: start.path, end: end.path })
        })
        return [...out.values()]
      }

      /** 寫回清單第 index 項指的東西，全部做完（含 later）之後的路徑：{ path, replaced }；已經從清單刪掉就是 null。 */
      function endOf(ops, index, later = []) {
        if (listRemoval(ops[index])) return null
        let path = ops[index].segments
        let replaced = false
        for (const op of [...ops.slice(index + 1), ...later]) {
          if (op.skipped) continue // 實際沒套上的（只有換算過位置的清單才有）
          if (replaces(op, path)) replaced = true
          const removal = listRemoval(op)
          if (!removal || !below(path, removal.list)) continue
          const at = path[removal.list.length]
          if (at === removal.at) return null
          if (at > removal.at) path = moved(path, removal.list.length, -1)
        }
        return { path, replaced }
      }

      /** push 進去的那一項最後的樣子：{ value }；後來又刪掉就是 null。只照寫回清單算，不讀存檔。ops、later 要是同一套位置（換算過的）。 */
      function pushedItem(ops, index, later) {
        const own = ops[index]
        const box = { value: clone(own.value) }
        if (!Number.isInteger(own.at)) return box // 1.2.0 以前的寫回清單沒記位置
        let path = [...own.segments, own.at]
        for (const op of [...ops.slice(index + 1), ...later]) {
          if (op.skipped) continue
          if (replaces(op, path)) return box
          if (below(op.segments, path) || same(op.segments, path)) {
            if (listRemoval(op) && same(op.segments, path)) return null
            applyOps(box, [{ ...op, segments: ['value', ...op.segments.slice(path.length)] }])
            continue
          }
          const removal = listRemoval(op)
          if (removal && below(path, removal.list) && path[removal.list.length] >= removal.at) {
            if (path[removal.list.length] === removal.at) return null
            path = moved(path, removal.list.length, -1)
          }
        }
        return box
      }

      // ---- 程序加進清單的項目：裁定時的位置和存檔裡實際的位置（設計 §7.1） ----
      //
      // 書記可能也往同一個清單加了、刪了東西，所以程序 push 的那一項在存檔裡不一定是裁定時算的第幾個。
      // 每一項記一筆 { id, path, actual }：path 是裁定時的路徑，actual 是存檔裡實際的路徑。
      // - actual 是 null：那一項沒加進去，或已經不在了，之後指到它的修改都略過；
      // - path 是 null：這一輪的寫回清單指不到它（舊版日誌沒記位置），只留著給後面的輪認。
      // 「還在」的對照裡，兩份路徑各自跟著清單刪項目往前補。

      const startsWith = (path, head) => path.length >= head.length && head.every((key, index) => key === path[index])

      /** 裁定時的路徑 → 實際路徑：{ path }；指到沒加進去的項目、或會落在別的程序項目上時是 { problem }。 */
      function resolvePath(items, segments) {
        let owner = null
        for (const item of items) if (item.path && startsWith(segments, item.path) && (!owner || item.path.length > owner.path.length)) owner = item
        if (owner && !owner.actual) return { problem: '那一項沒加進清單' }
        const path = owner ? [...owner.actual, ...segments.slice(owner.path.length)] : segments
        const depth = owner ? owner.actual.length : 0
        // 指的不是程序加的項目，實際位置上卻是程序加的那一項：書記刪過東西，位置對不上了
        if (items.some(item => item !== owner && item.path && item.actual && item.actual.length > depth && startsWith(path, item.actual))) return { problem: '清單被書記改過，找不到原本那一項' }
        return { path }
      }

      /** field（path 或 actual）這一份路徑跟著清單刪掉第 at 項：後面的往前補；剛好是那一項或在它底下的交給 gone。 */
      function shiftRemoved(items, field, list, at, gone) {
        for (const item of items.slice()) {
          const path = item[field]
          if (!path || !below(path, list)) continue
          if (path[list.length] === at) gone(item)
          else if (path[list.length] > at) item[field] = moved(path, list.length, -1)
        }
      }

      /** 一輪的寫回清單照順序套到 root 上。items 是對照表（直接改）；skipped 收沒套上的說明。回傳每一項實際改在哪裡。 */
      function applyRound(root, { turn = null, ops }, items, skipped) {
        const drop = item => { const index = items.indexOf(item); if (index >= 0) items.splice(index, 1) }
        const lose = item => { item.actual = null }
        const placed = []
        const list = Array.isArray(ops) ? ops : []
        list.forEach((op, index) => {
          const segments = op.segments || []
          const skip = (why, extra) => { skipped.push(plainPath(op.path) + '：' + why); placed.push({ ...op, skipped: true, why, ...extra }) }
          const found = resolvePath(items, segments)
          if (op.op === 'push') {
            const target = found.path ? valueAt(root, found.path) : undefined
            const item = { id: [turn, index], path: Number.isInteger(op.at) ? [...segments, op.at] : null, actual: null }
            if (Array.isArray(target)) {
              item.actual = [...found.path, target.length]
              target.push(clone(op.value))
              placed.push({ ...op, segments: found.path, ...(item.path ? { at: target.length - 1 } : {}) })
            } else skip(found.problem || '清單不在了，沒加上', { lost: !found.path })
            items.push(item) // 沒有位置（1.2.0 以前的日誌）也要登記，後面的輪才認得它
            return
          }
          const removal = listRemoval(op)
          // 裁定時的位置：不管實際有沒有套上都要跟著變，後面的路徑是照裁定時的樣子寫的
          const settleRuled = () => {
            if (removal) shiftRemoved(items, 'path', removal.list, removal.at, drop)
            else for (const item of items.slice()) if (item.path && (op.op === 'remove' ? startsWith(item.path, segments) : below(item.path, segments))) drop(item)
          }
          if (!segments.length) { skip('不能整個換掉'); return }
          const own = removal ? items.find(item => item.path && item.path.length === segments.length && startsWith(item.path, segments)) : null
          // 刪清單項目：先找上層，位置另外找；其他：整條路徑換算
          const at = removal && !own ? resolvePath(items, removal.list) : found
          if (!at.path) { settleRuled(); skip(at.problem, { lost: true }); return }
          const where = removal && !own ? [...at.path, removal.at] : at.path
          const parent = valueAt(root, where.slice(0, -1))
          let key = where[where.length - 1]
          if (!isContainer(parent)) { settleRuled(); skip('上一層不在了', { segments: where }); return }
          if (op.op === 'set' || op.op === 'put') {
            if (op.value === undefined) { placed.push({ ...op, segments: where, skipped: true }); return }
            settleRuled()
            if (Array.isArray(parent) && !(key < parent.length)) { skip('清單沒有這個位置了', { segments: where }); return }
            for (const item of items) if (item.actual && below(item.actual, where)) lose(item)
            parent[key] = clone(op.value)
            placed.push({ ...op, segments: where })
            return
          }
          if (op.op !== 'remove') { placed.push(op); return }
          if (Array.isArray(parent)) {
            const base = where.slice(0, -1)
            if (!own) {
              // 刪的不是程序加的項目：程序加的那幾項不算在內，免得內容剛好一樣時刪錯
              const taken = new Set(items.filter(item => item.path && item.actual && item.actual.length === base.length + 1 && startsWith(item.actual, base)).map(item => item.actual[base.length]))
              const matches = position => !taken.has(position) && same(parent[position], op.before)
              const wanted = key
              key = matches(wanted) ? wanted : parent.findIndex((value, position) => matches(position))
              if (key < 0 && typeof wanted === 'number' && wanted < parent.length && !taken.has(wanted)) key = wanted
            }
            settleRuled()
            if (!(key >= 0 && key < parent.length)) { skip('要刪的那一項已經不在', { segments: where }); return }
            parent.splice(key, 1)
            shiftRemoved(items, 'actual', base, key, lose)
            placed.push({ ...op, segments: [...base, key] })
            return
          }
          settleRuled()
          for (const item of items) if (item.actual && startsWith(item.actual, where)) lose(item)
          if (Object.prototype.hasOwnProperty.call(parent, key)) delete parent[key]
          placed.push({ ...op, segments: where })
        })
        return placed
      }

      /**
       * 一輪或好幾輪（順延的在前）的寫回清單依序套到 root（stat_data）上，直接改 root。
       * rounds：[{ turn, ops, landed }]。landed 是前面幾輪加進清單的項目在「那一輪開始時」的位置 [[輪號, 第幾項, 路徑]]；
       * 每一輪的寫回清單都照自己那一輪的位置寫，所以換一輪就換一份對照（設計 §7.3）。沒有 landed（1.3.0 以前的日誌）就照原本的位置。
       * 回傳 { skipped: 沒套上的說明, placed: 每一輪實際改在哪裡（和 ops 一一對應）, landed: 還在的項目現在的位置，給下一輪用 }。
       */
      function applyRounds(root, rounds) {
        const skipped = []
        const placed = []
        const items = []
        for (const round of rounds) {
          for (const item of items) item.path = null
          for (const [turn, index, path] of Array.isArray(round.landed) ? round.landed : []) {
            const known = items.find(item => item.id[0] === turn && item.id[1] === index)
            if (known) known.path = path.slice()
            else items.push({ id: [turn, index], path: path.slice(), actual: null }) // 那一輪作廢了：指到它的修改略過
          }
          placed.push(applyRound(root, round, items, skipped))
        }
        return { skipped, placed, landed: items.filter(item => item.actual).map(item => [...item.id, item.actual.slice()]) }
      }

      /** landed 只留這一輪的寫回清單會用到的：改到那一項，或改到同一個清單的其他項。順延很多輪時日誌才不會一直變大。 */
      function neededLanded(landed, ops) {
        const list = Array.isArray(ops) ? ops : []
        return (Array.isArray(landed) ? landed : []).filter(([, , path]) => list.some(op => below(op.segments || [], path.slice(0, -1))))
      }

      /**
       * 一份寫回清單套到 root 上。回傳沒套上的項目說明。
       * - set：父層還在就覆蓋；清單已經沒有那個位置就略過並提醒。
       * - push：清單還在就加在最後，記下實際是第幾個，後面指到它的修改跟著換位置；put：物件還在就設那個鍵。
       * - remove：物件刪那個鍵；清單先看原位置是不是刪之前的那一項，不是就在清單裡找（書記可能動過清單），都沒有才照位置。
       */
      function applyOps(root, ops) {
        return applyRounds(root, [{ ops }]).skipped
      }

      /** 寫回清單動到的路徑（不重複，照順序），給書記跳過用。 */
      function opPaths(ops) {
        const out = []
        for (const op of Array.isArray(ops) ? ops : []) {
          const path = plainPath(op.path)
          if (path && !out.includes(path)) out.push(path)
        }
        return out
      }

      /** 宿主寫入閘門的 JSON Pointer（/stat_data/a/b）→ stat_data 底下的路徑片段。 */
      function pointerSegments(pointer) {
        const parts = String(pointer || '').split('/').slice(1).map(part => part.replace(/~1/g, '/').replace(/~0/g, '~'))
        return parts[0] === 'stat_data' ? parts.slice(1) : parts
      }

      /**
       * 被拒絕的路徑還原成 source（書記更新後）的值；source 沒有這個路徑就刪掉。
       * 路徑在本輪刪過項目的清單裡時，位置已經對不上，整個清單還原。回傳實際還原的路徑片段。
       */
      function restorePaths(target, source, segmentsList, ops = []) {
        const shape = segments => JSON.stringify(segments.map(key => (typeof key === 'number' || /^\d+$/.test(key) ? '*' : key)))
        const shrunk = new Set((Array.isArray(ops) ? ops : []).map(op => listRemoval(op)).filter(Boolean).map(removal => shape(removal.list)))
        const restored = []
        for (const full of segmentsList) {
          if (!full.length) continue
          const depth = full.findIndex((key, index) => shrunk.has(shape(full.slice(0, index))) && Array.isArray(valueAt(source, full.slice(0, index))))
          const segments = depth > 0 ? full.slice(0, depth) : full
          if (restored.some(done => same(done, segments))) continue
          restored.push(segments)
          const parent = valueAt(target, segments.slice(0, -1))
          if (!isContainer(parent)) continue
          const key = segments[segments.length - 1]
          const original = valueAt(source, segments)
          if (original === undefined) {
            if (Array.isArray(parent)) continue
            delete parent[key]
          } else parent[key] = clone(original)
        }
        return restored
      }

      // ---------- 變量變化清單（介面 §8.5.3，設計 §7.2） ----------

      const PREVIEW_MAX = 120

      /** 值的簡短文字：字串照原樣，其他寫成 JSON；太長截斷。沒有值（不存在）是 null。 */
      function previewValue(value, max = PREVIEW_MAX) {
        if (value === undefined) return null
        const text = typeof value === 'string' ? value : JSON.stringify(value)
        return text.length > max ? text.slice(0, max) + '…' : text
      }

      /** 寫回清單每一項附上「改之前」的值（start：本輪開始、補完順延之後的變量），結算時拿來列變量變化。push 不用。 */
      function withFrom(ops, start) {
        const list = Array.isArray(ops) ? ops : []
        return list.map((op, index) => {
          if (op.op === 'push') return op
          const origin = startOf(list, index)
          return { ...op, from: origin ? previewValue(valueAt(start, origin.path)) : null }
        })
      }

      /**
       * 這一輪實際寫回的變量變化（一路徑一行）：
       * { path, kind: set|new|delete|transient|push|reverted, from, to, value?, scribe?, reverted?, rejected?, deferredFrom? }
       * transient：本輪新增又刪除（改之前沒有、改之後也沒有）。
       * 清單項目的 path 是本輪開始時的位置，刪掉的列成 delete；只是往前補位的不列。本輪加進清單的只列一行 push，值是最後的樣子。
       * placed 是 applyRounds 換算過位置的 ops（位置和裁定時一樣就不用給），later 是同一次寫回裡排在後面的，也要換算過；
       * end 是寫回後的值，applied 是套完寫回清單、還沒守住程序路徑時的值，沒給就看 end；
       * ruled：程序守住的路徑最後就是裁定時的樣子，所以照裁定時的位置看 end：{ covers(路徑), placed, later }；
       * scribe 是書記結算後、插件寫回前的值；
       * reverted 是 enforceGuard 改回的路徑，給一段一段的（鍵名可能含「.」），rejected 是宿主拒絕的片段。
       */
      function variableChanges({ ops, placed = ops, end, applied = end, ruled = null, later = [], scribe, reverted = [], rejected = [], deferredFrom = null }) {
        const list = []
        const byPath = new Map()
        const byEnd = new Map() // 寫回後的路徑 → 那一行（reverted 用寫回後的路徑）
        const all = Array.isArray(ops) ? ops : []
        const extra = deferredFrom ? { deferredFrom } : {}
        // 宿主拒絕、已還原的路徑（restorePaths 的回傳，數字鍵可能是文字）
        const refused = (Array.isArray(rejected) ? rejected : []).map(failure => (failure.segments || []).map(String))
        const isRefused = path => refused.some(item => item.length && item.length <= path.length && item.every((key, index) => key === String(path[index])))
        all.forEach((op, index) => {
          const path = plainPath(op.path)
          if (!path) return
          const origin = startOf(all, index)
          const kept = !!ruled && ruled.covers(op.segments)
          const real = (kept ? ruled.placed : placed) || all
          const next = kept ? ruled.later : later
          if (real[index].lost) return // 沒套上，原因在提醒裡
          if (!origin) return // 本輪才加進清單的：push 那一行已經是最後的樣子
          const label = origin.path === op.segments ? path : plainPath(formatPath(['mvu', ...origin.path]))
          if (op.op === 'push') {
            const item = pushedItem(real, index, next)
            list.push({ path: label, ...(item ? { kind: 'push', value: previewValue(item.value) } : { kind: 'transient', from: null, to: null }), ...extra, ...(isRefused(origin.path) ? { rejected: true } : {}) })
            return
          }
          let last = endOf(real, index, next)
          // 所在的清單整個被換掉：同一個位置不一定是同一項，看換掉的那一行
          if (origin.replaced || (last && last.replaced)) return
          // 所在的清單因為宿主拒絕整個還原了：項目回到開始時的位置
          const restored = refused.some(item => item.length < origin.path.length && item.every((key, at) => key === String(origin.path[at])))
          if (restored) last = origin
          if (!last && !listRemoval(op)) return // 後來整項從清單刪掉了，看刪除那一行
          const to = last ? valueAt(kept || restored || isRefused(last.path) ? end : applied, last.path) : undefined
          const from = op.op === 'remove' && op.from === undefined ? previewValue(op.before) : (op.from === undefined ? null : op.from)
          const kindOf = (before, after) => after === undefined ? (before === null ? 'transient' : 'delete') : before === null ? 'new' : 'set'
          let item = byPath.get(label)
          if (item) { item.to = previewValue(to); item.kind = kindOf(item.from, to) }
          else {
            item = { path: label, kind: kindOf(from, to), from, to: previewValue(to), ...extra }
            byPath.set(label, item)
            list.push(item)
          }
          if (last && isRefused(last.path)) item.rejected = true
          if (last) byEnd.set(last.path.join('.'), item)
        })
        for (const entryPath of Array.isArray(reverted) ? reverted : []) {
          const path = Array.isArray(entryPath) ? entryPath.join('.') : entryPath
          const segments = Array.isArray(entryPath) ? entryPath : path.split('.')
          const scribeText = previewValue(valueAt(scribe, segments))
          const entry = byEnd.get(path)
          if (entry) { entry.reverted = true; entry.scribe = scribeText; continue }
          const kept = previewValue(valueAt(end, segments))
          // 路徑和其他行同一種寫法（['Lv.1'].好），隱藏數值才認得出來
          list.push({ path: Array.isArray(entryPath) ? plainPath(formatPath(['mvu', ...entryPath])) : path, kind: 'reverted', from: kept, to: kept, reverted: true, scribe: scribeText })
        }
        return list
      }

      return { valueAt, bodyHash, plainPath, buildOps, startOf, changedValues, endOf, applyRounds, neededLanded, applyOps, opPaths, pointerSegments, restorePaths, PREVIEW_MAX, previewValue, withFrom, variableChanges }
    })()
    // ---- lib/core/owner.js ----
    const __m_lib_core_owner = (() => {
      // 變量歸屬（設計.md §7.1「路徑歸屬」、聲明規格.md §1.6）：哪些 MVU 路徑歸程序管、哪些程序和書記共同管。
      // - 程序（program）：書記每輪都跳過；結算時書記若還是改了，改回程序的值（沒變化的輪就是本輪開始時的值）。
      // - 共同（shared）：只在本輪程序改了它時書記跳過，其他輪書記照正文更新。
      // - 沒列到的歸書記。
      // 路徑一律用 stat_data 底下的鍵陣列表示（不含開頭的 mvu）。

      const { valueAt } = __m_lib_core_settle

      function clone(value) {
        return value === null || typeof value !== 'object' ? value : JSON.parse(JSON.stringify(value))
      }
      function same(a, b) {
        return JSON.stringify(a) === JSON.stringify(b)
      }
      function isContainer(value) {
        return value !== null && typeof value === 'object'
      }
      function key(segments) {
        return segments.join('\u0000')
      }
      /** a 是不是 b 本身或 b 的上層。 */
      function covers(a, b) {
        return a.length <= b.length && a.every((part, index) => part === b[index])
      }
      function joinPath(segments) {
        return segments.join('.')
      }

      /**
       * 把三個來源合成歸屬表（規格 §1.6）：
       * - auto：從 change 步驟推出來的路徑，預設歸程序；
       * - program、shared：作者在 settle 裡列的。
       * 作者列的比自動推出的優先：自動推出的路徑本身或上層被作者列了，就照作者的；
       * 作者自己列的兩份之間，判斷一個路徑歸誰看最接近它的那一條（寫得比較細的為準）。
       * 回傳 { program: 程序管的路徑（最上層，不含被共同蓋住的）, except: 程序路徑底下例外歸共同的, shared: 所有共同路徑 }，都照深度排好。
       */
      function resolveOwnership({ auto = [], program = [], shared = [] } = {}) {
        const table = new Map()
        const explicit = [...program, ...shared]
        for (const segments of auto) if (segments.length && !explicit.some(item => covers(item, segments))) table.set(key(segments), { segments, owner: 'program' })
        for (const segments of program) if (segments.length) table.set(key(segments), { segments, owner: 'program' })
        for (const segments of shared) if (segments.length) table.set(key(segments), { segments, owner: 'shared' })
        const entries = [...table.values()].sort((a, b) => a.segments.length - b.segments.length)
        const parentOwner = entry => {
          let best = null
          for (const other of entries) {
            if (other === entry || other.segments.length >= entry.segments.length || !covers(other.segments, entry.segments)) continue
            if (!best || other.segments.length > best.segments.length) best = other
          }
          return best ? best.owner : null
        }
        const out = { program: [], except: [], shared: [] }
        for (const entry of entries) {
          const above = parentOwner(entry)
          if (entry.owner === 'program' && above !== 'program') out.program.push(entry.segments)
          if (entry.owner === 'shared') {
            out.shared.push(entry.segments)
            if (above === 'program') out.except.push(entry.segments)
          }
        }
        return out
      }

      /** 一個路徑歸誰：看最接近它的那一條，'program'、'shared' 或 null（書記）。 */
      function ownerOf(ownership, segments) {
        let best = null
        const consider = (list, owner) => {
          for (const item of list || []) if (covers(item, segments) && (!best || item.length > best.length)) best = { owner, length: item.length }
        }
        consider(ownership && ownership.program, 'program')
        consider(ownership && ownership.shared, 'shared')
        return best ? best.owner : null
      }

      /**
       * 告知書記的兩份清單（設計 §7.1 第 1 點）：
       * - skip：程序管的路徑，加上本輪（含順延補寫）change 動到、但沒被程序路徑蓋住的路徑；
       * - except：程序路徑底下照常更新的例外（本輪 change 剛好動到的不列，它已在 skip 裡）。
       * changed 是寫回清單動到的路徑（鍵陣列）。回傳路徑文字。
       */
      function skipLists(ownership, changed) {
        const skip = []
        const add = segments => { const text = joinPath(segments); if (text && !skip.includes(text)) skip.push(text) }
        for (const segments of ownership ? ownership.program : []) add(segments)
        for (const segments of changed || []) {
          if (ownership && ownerOf(ownership, segments) === 'program') continue
          add(segments)
        }
        const except = []
        for (const segments of ownership ? ownership.except : []) {
          if ((changed || []).some(item => same(item, segments))) continue
          const text = joinPath(segments)
          if (!except.includes(text)) except.push(text)
        }
        return { skip, except }
      }

      /** 跳過段落文字；兩份清單都空時回傳空字串（不注入）。 */
      function skipText(lists, texts) {
        if (!lists || !lists.skip.length) return ''
        let out = String(texts.skip || '') + '\n' + lists.skip.map(path => '- ' + path).join('\n')
        if (lists.except.length) out += '\n' + String(texts.except || '') + '\n' + lists.except.map(path => '- ' + path).join('\n')
        return out
      }

      /**
       * 結算時要守住的值：程序管的路徑、程序路徑底下的例外，照深度排好。
       * end 是本輪開始的變量套上本輪寫回清單之後的 stat_data（也就是程序認定的結果）。
       */
      function buildGuard(ownership, end) {
        if (!ownership || !ownership.program.length) return []
        const items = [
          ...ownership.program.map(segments => ({ segments, owner: 'program' })),
          ...ownership.except.map(segments => ({ segments, owner: 'shared' })),
        ].sort((a, b) => a.segments.length - b.segments.length)
        return items.map(item => {
          if (item.owner !== 'program') return { segments: item.segments, owner: 'shared' }
          const value = valueAt(end, item.segments)
          return value === undefined ? { segments: item.segments, owner: 'program', missing: true } : { segments: item.segments, owner: 'program', value: clone(value) }
        })
      }

      function putAt(root, segments, value, missing) {
        const parent = valueAt(root, segments.slice(0, -1))
        if (!isContainer(parent)) return false
        const last = segments[segments.length - 1]
        if (missing) {
          if (Array.isArray(parent) || !Object.prototype.hasOwnProperty.call(parent, last)) return false
          delete parent[last]
          return true
        }
        parent[last] = clone(value)
        return true
      }

      /**
       * 把程序管的路徑改回 guard 的值（設計 §7.1 第 2 點），直接改 root；例外的路徑保留 root 原本（書記加寫回清單後）的值。
       * 回傳被書記改過、已改回的程序路徑文字。
       */
      function enforceGuard(root, guard) {
        if (!Array.isArray(guard) || !guard.length || !isContainer(root)) return []
        const before = clone(root)
        for (const item of guard) {
          if (!item.segments || !item.segments.length) continue
          if (item.owner === 'program') putAt(root, item.segments, item.value, item.missing)
          else {
            const kept = valueAt(before, item.segments)
            if (kept === undefined) putAt(root, item.segments, null, true)
            else putAt(root, item.segments, kept, false)
          }
        }
        const changed = []
        for (const item of guard) {
          if (item.owner !== 'program') continue
          if (!same(valueAt(before, item.segments), valueAt(root, item.segments))) changed.push(joinPath(item.segments))
        }
        return changed
      }

      return { covers, joinPath, resolveOwnership, ownerOf, skipLists, skipText, buildGuard, enforceGuard }
    })()
    // ---- lib/core/yaml.js ----
    const __m_lib_core_yaml = (() => {
      // 小型 YAML 解析器，只給卡片的初始變量用（聲明規格.md §7「試算」、架構.md §7.6 M10a）。純函式，不帶別人的套件。
      // 支援：巢狀的物件和清單、行內 { }／[ ]（可跨行）、單雙引號、數字、true／false、null／~、# 註解、|／> 多行文字。
      // 看不懂的寫法一律丟錯（name 是 YamlError），不猜：錨點與別名（& *）、標籤（!）、? 鍵、<< 合併、沒加引號而換行的文字、多份文件、用 Tab 縮排。
      // 純量的規則和宿主的 yaml 套件一樣（YAML 1.2 core）：yes／no 是文字；test/contract/yaml-host.test.mjs 逐條對照。

      function yamlError(message) {
        const error = new Error(message)
        error.name = 'YamlError'
        return error
      }

      const MAX_DEPTH = 40
      const ESCAPES = { 0: '\0', a: '\x07', b: '\b', e: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v', N: '\x85', _: '\xa0', L: '\u2028', P: '\u2029', ' ': ' ', '"': '"', '/': '/', '\\': '\\', '\t': '\t' }
      const HEX = { x: 2, u: 4, U: 8 }

      function scalar(text) {
        if (/^(?:~|null|Null|NULL|)$/.test(text)) return null
        if (/^(?:true|True|TRUE)$/.test(text)) return true
        if (/^(?:false|False|FALSE)$/.test(text)) return false
        if (/^[-+]?[0-9]+$/.test(text)) return Number(text)
        if (/^0o[0-7]+$/.test(text)) return parseInt(text.slice(2), 8)
        if (/^0x[0-9a-fA-F]+$/.test(text)) return parseInt(text.slice(2), 16)
        if (/^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)(?:[eE][-+]?[0-9]+)?$/.test(text)) return Number(text)
        if (/^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/.test(text)) throw yamlError('不支援無限大和 NaN')
        return text
      }

      /** 解析 YAML 文字，回傳值；看不懂就丟錯（name 是 YamlError）。 */
      function parseYaml(input) {
        let src = String(input).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
        const starts = [0]
        for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1)
        let row = 0

        const endOf = index => (index + 1 < starts.length ? starts[index + 1] - 1 : src.length)
        const lineOf = offset => { let low = row; while (low + 1 < starts.length && starts[low + 1] <= offset) low++; return low }
        const fail = (message, index = row) => { throw yamlError('第 ' + (index + 1) + ' 行：' + message) }
        const indentOf = index => { let at = starts[index]; while (src[at] === ' ') at++; return at - starts[index] }
        const isBlank = index => /^[ \t]*(?:#.*)?$/.test(src.slice(starts[index], endOf(index)))

        /** 移到下一個有內容的行，回傳它的縮排；沒有了回傳 -1。 */
        function next() {
          while (row < starts.length && isBlank(row)) row++
          if (row >= starts.length) return -1
          const indent = indentOf(row)
          const at = starts[row] + indent
          if (src[at] === '\t') fail('不能用 Tab 縮排')
          if (indent === 0 && /^(?:---|\.\.\.)(?:[ \t]|$)/.test(src.slice(at, endOf(row)))) fail('不支援多份文件')
          return indent
        }
        const isDash = at => src[at] === '-' && (at + 1 >= src.length || /[ \t\n]/.test(src[at + 1]))

        function quoted(at) {
          const mark = src[at]
          let out = ''
          for (let i = at + 1; i < src.length; i++) {
            const char = src[i]
            if (char === '\n') fail('引號裡不能換行', lineOf(i))
            if (char === mark) {
              if (mark === "'" && src[i + 1] === "'") { out += "'"; i++; continue }
              return { value: out, end: i + 1 }
            }
            if (mark === '"' && char === '\\') {
              const code = src[++i]
              if (HEX[code]) {
                const digits = src.slice(i + 1, i + 1 + HEX[code])
                if (digits.length !== HEX[code] || !/^[0-9a-fA-F]+$/.test(digits) || parseInt(digits, 16) > 0x10ffff) fail('跳脫字元寫錯', lineOf(i))
                out += String.fromCodePoint(parseInt(digits, 16)); i += HEX[code]
              } else if (Object.prototype.hasOwnProperty.call(ESCAPES, code)) out += ESCAPES[code]
              else fail('看不懂的跳脫字元', lineOf(i))
              continue
            }
            out += char
          }
          return fail('引號沒有結束', lineOf(at))
        }

        /** 沒加引號的文字不能用這些開頭。 */
        function checkPlain(text, at) {
          if (/^[&*!|>%@`"'\[\]{},#]/.test(text) || /^[?:-](?:\s|$)/.test(text)) fail('不支援的寫法「' + text.slice(0, 12) + '」', lineOf(at))
        }
        function put(target, key, value, at) {
          if (key === null || key === '<<' || key === '__proto__') fail('不支援的鍵', lineOf(at))
          const name = String(key)
          if (Object.prototype.hasOwnProperty.call(target, name)) fail('鍵「' + name + '」重複', lineOf(at))
          target[name] = value
        }

        // ---- 行內寫法 { }、[ ]；parent 是外層的縮排，換行後要縮得比它多（最外層結尾的括號可以一樣） ----
        function flow(at, parent, depth, outer = false) {
          if (depth > MAX_DEPTH) fail('巢狀太深', lineOf(at))
          const skip = from => {
            let i = from
            for (;;) {
              while (src[i] === ' ' || src[i] === '\t') i++
              if (src[i] === '#' && (i === 0 || /\s/.test(src[i - 1]))) while (i < src.length && src[i] !== '\n') i++
              if (src[i] !== '\n') return i
              i++
              const line = lineOf(i)
              if (isBlank(line)) continue
              const indent = indentOf(line)
              const char = src[i + indent]
              if (indent < parent || (indent === parent && !(outer && (char === '}' || char === ']')))) fail('行內寫法的縮排不夠', line)
            }
          }
          const open = src[at]
          if (open === '"' || open === "'") return quoted(at)
          if (open !== '{' && open !== '[') {
            let end = at
            while (end < src.length && !/[\n,\[\]{}]/.test(src[end])
              && !(src[end] === ':' && (end + 1 >= src.length || /[\s,\[\]{}]/.test(src[end + 1])))
              && !(src[end] === '#' && /\s/.test(src[end - 1]))) end++
            const text = src.slice(at, end).trim()
            if (!text) fail('少了內容', lineOf(at))
            checkPlain(text, at)
            return { value: scalar(text), end, plain: text }
          }
          const close = open === '{' ? '}' : ']'
          const out = open === '{' ? {} : []
          let i = skip(at + 1)
          while (src[i] !== close) {
            if (i >= src.length) fail('括號沒有結束', lineOf(at))
            const item = flow(i, parent, depth + 1)
            const itemLine = lineOf(i)
            let after = skip(item.end)
            if (open === '{') {
              if (src[i] === '{' || src[i] === '[') fail('不支援的鍵', itemLine)
              if (src[after] !== ':' || lineOf(after) !== itemLine) fail('少了冒號', itemLine)
              const from = skip(after + 1)
              if (src[from] === ',' || src[from] === '}') { put(out, item.value, null, i); after = from }
              else {
                const value = flow(from, parent, depth + 1)
                put(out, item.value, value.value, i)
                after = skip(value.end)
              }
            } else out.push(item.value)
            if (src[after] === ',') i = skip(after + 1)
            else if (src[after] === close) i = after
            else fail('少了逗號或括號', lineOf(Math.min(after, src.length)))
          }
          return { value: out, end: i + 1 }
        }

        /** 引號或行內寫法之後，那一行只能剩註解。 */
        function finishLine(end) {
          row = lineOf(end)
          const rest = src.slice(end, endOf(row))
          if (!/^[ \t]*$|^[ \t]+#/.test(rest)) fail('後面多了內容')
          row++
        }

        // ---- 多行文字 | 和 > ----
        function blockText(at, parent) {
          const header = /^([|>])([+-]?)[ \t]*(?:[ \t]#.*)?$/.exec(src.slice(at, endOf(row)))
          if (!header) fail('不支援的多行文字寫法')
          row++
          const lines = []
          let indent = -1
          for (; row < starts.length; row++) {
            const line = src.slice(starts[row], endOf(row))
            if (/^ *$/.test(line)) {
              if (indent < 0 && line.length > parent + 1) fail('多行文字開頭的空行縮排太多')
              lines.push(indent >= 0 && line.length > indent ? line.slice(indent) : '')
              continue
            }
            const own = indentOf(row)
            if (line[own] === '\t' && (indent < 0 || own < indent)) fail('不能用 Tab 縮排')
            if (indent < 0) { if (own <= parent) break; indent = own }
            if (own < indent) { if (own > parent) fail('多行文字的縮排不一致'); break }
            lines.push(line.slice(indent))
          }
          let tail = 0
          while (lines.length && lines[lines.length - 1] === '') { lines.pop(); tail++ }
          // 檔案結尾的換行會多切出一個空行
          if (row >= starts.length && tail) tail--
          let text = ''
          if (header[1] === '|') text = lines.join('\n')
          else {
            if (lines.some(line => /^[ \t]/.test(line))) fail('不支援 > 裡再縮排')
            let blanks = 0
            lines.forEach((line, index) => {
              if (line === '') { blanks++; return }
              text += index === 0 ? '' : blanks ? '\n'.repeat(blanks) : ' '
              text += line
              blanks = 0
            })
          }
          if (header[2] === '-') return text
          if (header[2] === '+') return text + '\n'.repeat(lines.length ? tail + 1 : tail)
          return lines.length ? text + '\n' : ''
        }

        /** 這一行開頭是不是「鍵:」；是就回傳鍵和冒號後面的位置。 */
        function keyAt(at) {
          const end = endOf(row)
          if (src[at] === '"' || src[at] === "'") {
            const { value, end: after } = quoted(at)
            const match = /^[ \t]*:(?=[ \t]|$)/.exec(src.slice(after, end))
            return match ? { key: value, after: after + match[0].length } : null
          }
          if (src[at] === '{' || src[at] === '[') return null
          for (let i = at; i < end; i++) {
            if (src[i] === '#' && i > at && /[ \t]/.test(src[i - 1])) return null
            if (src[i] === ':' && (i + 1 >= end || /[ \t]/.test(src[i + 1]))) {
              const text = src.slice(at, i).trim()
              if (!text) fail('少了鍵')
              checkPlain(text, at)
              return { key: scalar(text), after: i + 1 }
            }
          }
          return null
        }

        /** 冒號或 - 後面的值；parent 是這個鍵的縮排。 */
        function valueAfter(from, parent, depth, inMap) {
          let at = from
          while (src[at] === ' ' || src[at] === '\t') at++
          if (at >= endOf(row) || (src[at] === '#' && at > from)) {
            const from = ++row
            const indent = next()
            for (let line = from; line < row; line++) if (/^ *\t/.test(src.slice(starts[line], endOf(line)))) fail('不能用 Tab 縮排', line)
            if (indent > parent) return node(indent, depth + 1)
            if (inMap && indent === parent && isDash(starts[row] + indent)) return list(indent, depth + 1)
            return null
          }
          return inline(at, parent, depth)
        }

        function inline(at, parent, depth) {
          const char = src[at]
          if (char === '|' || char === '>') return blockText(at, parent)
          if ('{["\''.includes(char)) {
            const { value, end } = flow(at, parent, depth + 1, true)
            finishLine(end)
            return value
          }
          const text = src.slice(at, endOf(row)).replace(/[ \t]#.*$/, '').trim()
          checkPlain(text, at)
          if (/:(?:[ \t]|$)/.test(text)) fail('一行只能有一個冒號，文字裡有冒號請加引號')
          row++
          const mark = row
          if (next() > parent) fail('沒加引號的文字不能換行')
          if (row > starts.length) row = mark
          return scalar(text)
        }

        function map(indent, depth) {
          const out = {}
          while (next() === indent) {
            const at = starts[row] + indent
            if (isDash(at)) fail('物件裡混了清單')
            const found = keyAt(at)
            if (!found) fail('少了冒號')
            put(out, found.key, valueAfter(found.after, indent, depth, true), at)
          }
          if (next() > indent) fail('縮排不一致')
          return out
        }

        function list(indent, depth) {
          const out = []
          while (next() === indent && isDash(starts[row] + indent)) {
            const at = starts[row] + indent
            let content = at + 1
            while (src[content] === ' ') content++
            if (src[content] === '\t') fail('不能用 Tab 縮排')
            const empty = content >= endOf(row) || src[content] === '#'
            // 「- 鍵: 值」「- - 值」：把 - 換成空白，後面就是縮排更深的一層
            if (!empty && (isDash(content) || keyAt(content))) {
              src = src.slice(0, at) + ' ' + src.slice(at + 1)
              out.push(node(indentOf(row), depth + 1))
            } else out.push(valueAfter(at + 1, indent, depth, false))
          }
          if (next() > indent) fail('縮排不一致')
          return out
        }

        function node(indent, depth) {
          if (depth > MAX_DEPTH) fail('巢狀太深')
          const at = starts[row] + indent
          if (isDash(at)) return list(indent, depth)
          if (keyAt(at)) return map(indent, depth)
          return inline(at, indent - 1, depth)
        }

        while (row < starts.length && isBlank(row)) row++
        if (row < starts.length && /^---[ \t]*$/.test(src.slice(starts[row], endOf(row)))) row++
        const indent = next()
        if (indent < 0) return null
        const value = node(indent, 0)
        if (next() >= 0) fail('縮排不一致')
        return value
      }

      return { parseYaml }
    })()
    // ---- lib/core/mvu-rules.js ----
    const __m_lib_core_mvu_rules = (() => {
      // change 對齊 MVU 規則（聲明規格.md §5.4）：書記不能做的，插件也不能做。
      // 規則從卡片初值（<initvar>）讀：可擴展標記、$meta.limits。開局後變量裡的標記會被移除，所以不讀工作副本的。
      // 寫法比照宿主 mvu-limits.js（只讀，不 import）：limits 的鍵相對該層物件，多層用 /，* 表示每一項，名稱裡的 / 寫 ~1。

      const { PjError } = __m_lib_core_errors
      const { META_KEY, META_EXTENSIBLE } = __m_lib_core_formula

      const METER = /^\s*(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)\s*$/

      function isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }
      function decode(segment) {
        return segment.replace(/~1/g, '/').replace(/~0/g, '~')
      }
      function changeError(message, path) {
        return new PjError('PJ_RULE_CHANGE_INVALID', message, { detail: { path: path || '' } })
      }

      /** "62/100" → { cur, cap }；不是這種文字回傳 null。 */
      function parseMeterText(value) {
        const match = typeof value === 'string' ? METER.exec(value) : null
        return match ? { cur: Number(match[1]), cap: Number(match[2]) } : null
      }

      /** 清單位置一律當成 *（可擴展和範圍對整個清單的每一項都一樣）。 */
      function pattern(segments) {
        return segments.map(segment => typeof segment === 'number' ? '*' : String(segment))
      }
      function matches(rule, segments) {
        if (rule.length !== segments.length) return false
        return rule.every((segment, index) => segment === '*' || segment === String(segments[index]) || (typeof segments[index] === 'number' && segment === '*'))
      }

      function normalizeLimit(rule) {
        if (!isObject(rule)) return null
        const out = {}
        for (const key of ['min', 'max', 'cap', 'maxStep']) if (typeof rule[key] === 'number' && Number.isFinite(rule[key])) out[key] = rule[key]
        for (const key of ['integer', 'meter', 'clamp']) if (rule[key] === true) out[key] = true
        if (Array.isArray(rule.values) && rule.values.length) out.values = rule.values.filter(value => value === null || typeof value !== 'object')
        return Object.keys(out).length ? out : null
      }

      /**
       * 從初值建立規則表。initvar 是 readInitvar 的結果：{ kind: 'json', value } | { kind: 'unparsed', value } | null。
       * 回傳 { known, extensible: [片段樣式], limits: [{ segments, rule }] }；known = false 時表示讀不到全部初值（不檢查可擴展）；
       * 讀得懂的那部分仍然取出範圍（limits），因為宿主寫回時也會照它檢查。
       */
      function buildMvuRules(initvar) {
        const rules = { known: false, extensible: [], limits: [] }
        if (!initvar || !isObject(initvar.value)) return rules
        rules.known = initvar.kind === 'json'
        const root = isObject(initvar.value.stat_data) ? initvar.value.stat_data : initvar.value
        const walk = (node, segments) => {
          if (Array.isArray(node)) {
            if (node.includes(META_EXTENSIBLE)) rules.extensible.push(pattern(segments))
            node.forEach((item, index) => { if (item !== META_EXTENSIBLE) walk(item, [...segments, index]) })
            return
          }
          if (!isObject(node)) return
          const meta = isObject(node[META_KEY]) ? node[META_KEY] : null
          if (meta && meta.extensible === true) rules.extensible.push(pattern(segments))
          if (meta && isObject(meta.limits)) {
            for (const [key, raw] of Object.entries(meta.limits)) {
              const rule = normalizeLimit(raw)
              if (!rule) continue
              const relative = key.split('/').map(decode)
              if (relative.some(segment => !segment || segment === META_KEY)) continue
              rules.limits.push({ segments: [...pattern(segments), ...relative], rule })
            }
          }
          for (const [key, child] of Object.entries(node)) if (key !== META_KEY) walk(child, [...segments, key])
        }
        walk(root, [])
        return rules
      }

      /** 這一層可不可以新增或刪除（初值有標可擴展，或工作副本本身還帶著標記）。 */
      function isExtensible(rules, segments, container) {
        if (Array.isArray(container) && container.includes(META_EXTENSIBLE)) return true
        if (isObject(container) && isObject(container[META_KEY]) && container[META_KEY].extensible === true) return true
        if (!rules || !rules.known) return true
        return rules.extensible.some(rule => matches(rule, segments))
      }

      /** 這個位置的取值範圍；有多條符合時取最後寫的那條（較內層的覆蓋較外層的）。 */
      function limitFor(rules, segments) {
        if (!rules) return null
        let found = null
        for (const item of rules.limits) if (matches(item.segments, segments)) found = item.rule
        return found
      }

      function describe(rule) {
        const parts = []
        if (rule.values) parts.push('只能是 ' + rule.values.map(value => JSON.stringify(value)).join('、'))
        if (rule.integer) parts.push('要是整數')
        if (rule.min !== undefined) parts.push('不小於 ' + rule.min)
        if (rule.max !== undefined) parts.push('不大於 ' + rule.max)
        if (rule.cap !== undefined) parts.push('上限固定 ' + rule.cap)
        return parts.join('，')
      }

      /**
       * 依範圍檢查一個新值（每次 change 當下，§5.4 第 2 條）。回傳 { value, note }：
       * 有 clamp 就夾回並附說明；沒有 clamp、或違反 values／integer（不夾），丟 PJ_RULE_CHANGE_INVALID。
       */
      function enforceLimit(rule, value, pathText) {
        if (!rule) return { value, note: null }
        if (rule.meter) {
          const meter = parseMeterText(value)
          if (!meter) throw changeError(pathText + ' 要寫成「目前/上限」，例如 "62/100"，算出來是 ' + JSON.stringify(value), pathText)
          let { cur, cap } = meter
          if (!Number.isInteger(cur) || !Number.isInteger(cap)) throw changeError(pathText + ' 的目前值和上限要是整數', pathText)
          const notes = []
          const low = rule.min !== undefined ? rule.min : 0
          if (rule.cap !== undefined && cap !== rule.cap) {
            if (!rule.clamp) throw changeError(pathText + ' 的上限固定是 ' + rule.cap, pathText)
            notes.push('上限 ' + cap + ' → ' + rule.cap); cap = rule.cap
          }
          if (rule.max !== undefined && cap > rule.max) {
            if (!rule.clamp) throw changeError(pathText + ' 的上限不能超過 ' + rule.max, pathText)
            notes.push('上限 ' + cap + ' → ' + rule.max); cap = rule.max
          }
          if (cur > cap || cur < low) {
            if (!rule.clamp) throw changeError(pathText + ' 的目前值要在 ' + low + '～' + cap + ' 之間，算出來是 ' + cur, pathText)
            const next = Math.min(cap, Math.max(low, cur))
            notes.push(cur + ' → 夾到 ' + next); cur = next
          }
          return { value: cur + '/' + cap, note: notes.length ? pathText + '：' + notes.join('，') : null }
        }
        if (rule.values && !rule.values.some(item => item === value)) throw changeError(pathText + ' ' + describe({ values: rule.values }) + '，算出來是 ' + JSON.stringify(value), pathText)
        if (typeof value === 'number') {
          if (rule.integer && !Number.isInteger(value)) throw changeError(pathText + ' 要是整數，算出來是 ' + value, pathText)
          const low = rule.min, high = rule.max
          if ((low !== undefined && value < low) || (high !== undefined && value > high)) {
            if (!rule.clamp) throw changeError(pathText + ' 超出範圍（' + describe(rule) + '），算出來是 ' + value, pathText)
            const next = Math.min(high !== undefined ? high : Infinity, Math.max(low !== undefined ? low : -Infinity, value))
            return { value: next, note: pathText + '：' + value + ' → 夾到 ' + next }
          }
        } else if ((rule.min !== undefined || rule.max !== undefined || rule.integer) && value !== null) {
          throw changeError(pathText + ' 要是數字（' + describe(rule) + '），算出來是 ' + JSON.stringify(value), pathText)
        }
        return { value, note: null }
      }

      /**
       * 裁定跑完時的 maxStep 檢查（§5.4 第 2 條）：拿最後的值和 mvuStart 比。
       * touched 是本輪改過的值 [{ start, end }]：同一個值在本輪開始時、裁定跑完時的路徑（清單刪過項目時兩個不一樣）。
       * read(root, segments)／write(root, segments, value) 由呼叫端提供。
       * 回傳夾回的說明清單；沒有 clamp 而超過時丟錯。
       */
      function enforceMaxStep(rules, { working, start, touched, read, write }) {
        const notes = []
        if (!rules) return notes
        for (const { start: from, end: segments } of touched) {
          const rule = limitFor(rules, segments)
          if (!rule || rule.maxStep === undefined || rule.meter) continue
          const after = read(working, segments)
          const before = read(start, from)
          if (typeof after !== 'number' || typeof before !== 'number') continue
          const delta = after - before
          if (Math.abs(delta) <= rule.maxStep) continue
          const pathText = 'mvu.' + segments.join('.')
          if (!rule.clamp) throw changeError(pathText + ' 本輪淨變化 ' + delta + ' 超過上限 ' + rule.maxStep, pathText)
          const next = before + Math.sign(delta) * rule.maxStep
          write(working, segments, next)
          notes.push(pathText + '：本輪淨變化 ' + delta + ' → 夾到 ' + (next - before))
        }
        return notes
      }

      return { parseMeterText, buildMvuRules, isExtensible, limitFor, enforceLimit, enforceMaxStep }
    })()
    // ---- lib/core/ranges.js ----
    const __m_lib_core_ranges = (() => {
      // 範圍鍵（聲明規格.md §1.2）：const 的表和檢定的 crit 共用。

      /** 解析範圍鍵：'2-5'、'10+'、'-3'；不是範圍鍵回傳 null。 */
      function parseRangeKey(key) {
        let match = key.match(/^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/)
        if (match) return { low: Number(match[1]), high: Number(match[2]) }
        match = key.match(/^(-?\d+(?:\.\d+)?)\+$/)
        if (match) return { low: Number(match[1]), high: Infinity }
        match = key.match(/^-(\d+(?:\.\d+)?)$/)
        if (match) return { low: -Infinity, high: Number(match[1]) }
        return null
      }

      return { parseRangeKey }
    })()
    // ---- lib/core/formulas.js ----
    const __m_lib_core_formulas = (() => {
      // 共用公式 formulas（聲明規格.md §1.7）：把 { "傷害(攻, 防)": "@{…}" } 編成公式表，載入檢查和執行共用。
      // 表是 Map：名字 → { name, params, tree, key }；key 是聲明裡的原文（錯誤位置用）。執行在 formula.js 的 evaluateTracked。

      const { walkFormula, staticPath, RESERVED_ROOTS, RESERVED_FUNCTIONS } = __m_lib_core_formula
      const { FIXED_LIMITS } = __m_lib_core_limits

      const NAME = /^[\p{L}_][\p{L}\p{N}_]*$/u
      const KEYWORDS = ['and', 'or', 'not', 'true', 'false', 'null']

      /** 拆左邊的寫法：'傷害(攻, 防)' → { name, params }；不對回傳 { problem }。 */
      function parseSignature(key) {
        if (/[（），、]/.test(key)) return { problem: '括號和逗號要用半形，例如 "傷害(攻, 防)"' }
        const match = /^\s*([^()]*?)\s*\(([^()]*)\)\s*$/.exec(key)
        if (!match) return { problem: '左邊要寫成 名字(參數, 參數)，沒有參數也要寫 ()，例如 "傷害(攻, 防)"、"熟客()"' }
        const name = match[1]
        const params = match[2].trim() ? match[2].split(',').map(item => item.trim()) : []
        for (const [what, word] of [['公式名', name], ...params.map(item => ['參數名', item])]) {
          if (!NAME.test(word)) return { problem: what + '「' + word + '」只能用中文、英文、數字和底線，不能用數字開頭' }
          if (KEYWORDS.includes(word)) return { problem: what + '不能用「' + word + '」，那是公式的保留字' }
        }
        if (RESERVED_FUNCTIONS.includes(name)) return { problem: '「' + name + '」是內建函數，請換一個名字' }
        for (const param of params) if (RESERVED_ROOTS.includes(param)) return { problem: '參數名「' + param + '」和保留根名重複' }
        const twice = params.find((param, index) => params.indexOf(param) !== index)
        if (twice) return { problem: '參數名「' + twice + '」重複了' }
        return { name, params }
      }

      /** 公式裡叫到的共用公式：[呼叫節點]。 */
      function sharedCalls(tree) {
        const out = []
        walkFormula(tree, node => { if (node.t === 'call' && node.shared) out.push(node) })
        return out
      }

      /** 一個呼叫寫得對不對：公式存在、參數個數。沒問題回傳 null。 */
      function callProblem(node, table) {
        const spec = table && table.get(node.fn)
        if (!spec) {
          const names = table ? [...table.keys()] : []
          return '沒有 ' + node.fn + '() 這個函數或共用公式；' + (names.length ? '這張卡的共用公式有 ' + names.join('、') + '；' : '') + '內建函數有 ' + RESERVED_FUNCTIONS.join('、')
        }
        if (node.args.length !== spec.params.length) return node.fn + '() 要 ' + spec.params.length + ' 個參數（' + spec.key.trim() + '），這裡寫了 ' + node.args.length + ' 個'
        return null
      }

      /** 這些公式連同它們叫到的共用公式（公式再叫的也算），每個公式本體只列一次。 */
      function withCalled(formulas, table) {
        const out = [...formulas]
        const seen = new Set()
        for (let index = 0; index < out.length; index++) {
          for (const { fn } of sharedCalls(out[index])) {
            if (seen.has(fn) || !table.has(fn)) continue
            seen.add(fn)
            out.push(table.get(fn).tree)
          }
        }
        return { formulas: out, names: seen }
      }

      /**
       * 公式讀到的固定路徑（staticPath），連叫到的共用公式一起看，參數換成傳進去的路徑：
       * h(x) 是 x.好感、寫 h(mvu.老周) 時，會走到 ['mvu','老周','好感']。公式表有錯（繞回自己、算太多次）時不能用。
       */
      function readPaths(tree, table, visit, bound = new Map()) {
        const resolve = node => {
          const parts = staticPath(node)
          if (!parts || !bound.has(parts[0])) return parts
          const base = bound.get(parts[0])
          return base && [...base, ...parts.slice(1)]
        }
        walkFormula(tree, node => {
          const parts = resolve(node)
          if (parts) visit(parts)
          if (node.t !== 'call' || !node.shared || !table.has(node.fn)) return
          const { params, tree: body } = table.get(node.fn)
          const whole = arg => arg && (arg.t === 'name' || (arg.t === 'path' && arg.segs.every(seg => seg.k === 'key')))
          readPaths(body, table, visit, new Map(params.map((param, index) => [param, whole(node.args[index]) ? resolve(node.args[index]) : null])))
        })
      }

      /**
       * 繞回自己、算太多次：[{ name, message }]。次數照寫法數：1 加上裡面每個呼叫的次數，每個公式只算一次，不展開。
       * 沒有這個上限的話，公式互相叫幾層就會爆量，而求值中途停不下來。
       */
      function costProblems(table) {
        const problems = []
        const cost = new Map() // 名字 → 次數；'doing' 是正在算
        const visit = (name, trail) => {
          if (cost.get(name) === 'doing') {
            problems.push({ name, message: '共用公式繞回自己：' + [...trail.slice(trail.indexOf(name)), name].join(' → ') })
            return 0
          }
          if (cost.has(name)) return cost.get(name)
          if (trail.length > FIXED_LIMITS.formulaCalls) return 1 // 最上面那個一定超過了，不再往下（幾千層會爆掉呼叫堆疊）
          cost.set(name, 'doing')
          let total = 1
          for (const { fn } of sharedCalls(table.get(name).tree)) if (table.has(fn)) total += visit(fn, [...trail, name])
          if (total > FIXED_LIMITS.formulaCalls) {
            problems.push({ name, message: '「' + name + '()」連同它叫到的公式，一次要算超過 ' + FIXED_LIMITS.formulaCalls + ' 次，請拆小' })
            total = 0 // 只在超過的那個公式報，不讓叫它的公式也跟著報
          }
          cost.set(name, total)
          return total
        }
        for (const name of table.keys()) visit(name, [])
        return problems
      }

      return { parseSignature, sharedCalls, callProblem, withCalled, readPaths, costProblems }
    })()
    // ---- lib/core/pick.js ----
    const __m_lib_core_pick = (() => {
      // 抽選（聲明規格.md §5.2 pick）的純邏輯：從候選裡照權重抽，以及候選在紀錄裡的短名稱。

      /** const 的表怎麼抽：weights（值全是數字，數字就是權重）、keys（抽鍵名）、mixed（數字和別的混用，載入時就報錯）。 */
      function tableKind(table) {
        const values = Object.values(table)
        const numbers = values.filter(value => typeof value === 'number').length
        return !numbers ? 'keys' : numbers === values.length ? 'weights' : 'mixed'
      }

      /**
       * 照權重抽。weights 都要大於 0；rng() 回傳 [0, 1)。回傳抽到的位置（從 0 起算），順序就是抽到的順序。
       * - allowRepeat 是 false 時抽過的拿掉；不夠抽就有幾個抽幾個。
       * - first：第一個指定抽到第幾個（試跑用），其餘照常隨機。
       */
      function drawIndexes({ weights, count, allowRepeat = false, rng, first = null }) {
        const left = weights.map((weight, index) => ({ weight, index }))
        const out = []
        while (out.length < count && left.length) {
          let at
          if (first !== null && !out.length) at = first
          else {
            // 先除以剩下最大的，加總才不會超出數字範圍
            const top = left.reduce((max, item) => Math.max(max, item.weight), 0)
            const total = left.reduce((sum, item) => sum + item.weight / top, 0)
            let point = rng() * total
            at = left.findIndex(item => (point -= item.weight / top) < 0)
            if (at < 0) at = left.length - 1 // 小數加總的誤差
          }
          out.push(left[at].index)
          if (!allowRepeat) left.splice(at, 1)
        }
        return out
      }

      const NAME_KEYS = ['名稱', '名字', '姓名', '名', 'name', 'title', 'id']
      const NAME_MAX = 30

      /** 候選在紀錄裡的短名稱：物件的鍵名、內容裡的名稱欄位，都沒有就取內容開頭。 */
      function candidateName(value, key = null) {
        const cut = text => (text.length > NAME_MAX ? text.slice(0, NAME_MAX) + '…' : text)
        if (value === null || typeof value !== 'object') return cut(String(value))
        if (typeof key === 'string') return cut(key)
        if (!Array.isArray(value)) {
          const field = NAME_KEYS.find(name => Object.prototype.hasOwnProperty.call(value, name) && ['string', 'number'].includes(typeof value[name]) && value[name] !== '')
          if (field) return cut(String(value[field]))
        }
        return cut(JSON.stringify(value))
      }

      return { tableKind, drawIndexes, candidateName }
    })()
    // ---- lib/core/dice.js ----
    const __m_lib_core_dice = (() => {
      // 骰式（聲明規格.md §5.2 roll）：先代入 @{…}，再當骰式解析。
      // 寫法：幾個項用 + 或 - 接起來，每一項是 NdM（N 省略時是 1）或整數，例如 "1d20 + 3"、"2d2"、"0"、"1d4 - 1"。
      // 一組骰子後面可以加 kh（取點數最高的）或 kl（取最低的）和顆數，例如 "2d20kh1"、"4d6kh3"；顆數不寫是 1。
      // 運算子後面可以再接一個負號：代入的值是負數時會變成 "1d20 + -1"（＝減 1）、"1d20 - -1"（＝加 1）。

      const { PjError } = __m_lib_core_errors

      const MAX_DICE = 100
      const MAX_FACES = 1000

      function diceError(message, text) {
        return new PjError('PJ_RULE_TYPE', '骰式寫法錯誤：' + message + '（' + String(text).slice(0, 60) + '）')
      }

      /** 解析骰式，回傳 [{ sign, count, faces, keep? }｜{ sign, value }]；keep 是 { high, count }。 */
      function parseDice(text) {
        if (typeof text === 'number' && Number.isFinite(text)) return [{ sign: 1, value: text }]
        if (typeof text !== 'string' || !text.trim()) throw diceError('是空的', text)
        const source = text.replace(/\s+/g, '').toLowerCase()
        const terms = []
        let i = 0
        let sign = 1
        let first = true
        while (i < source.length) {
          if (source[i] === '+' || source[i] === '-') {
            // 前一項後面的運算子；開頭的負號也接受
            sign = source[i] === '-' ? -1 : 1
            i++
            if (source[i] === '-') { sign = -sign; i++ }
            if (i >= source.length) throw diceError('結尾多了一個運算子', text)
          } else if (!first) throw diceError('項和項之間要用 + 或 -', text)
          const match = /^(\d*)d(\d+)(?:(kh|kl)(\d*))?|^(\d+(?:\.\d+)?)/.exec(source.slice(i))
          if (!match) throw diceError('看不懂「' + source.slice(i, i + 8) + '」', text)
          if (match[2] !== undefined) {
            const count = match[1] === '' ? 1 : Number(match[1])
            const faces = Number(match[2])
            if (count < 1 || count > MAX_DICE) throw diceError('一次最多擲 ' + MAX_DICE + ' 顆骰子', text)
            if (faces < 1 || faces > MAX_FACES) throw diceError('骰子面數要在 1～' + MAX_FACES + ' 之間', text)
            const term = { sign, count, faces }
            if (match[3]) {
              const keep = match[4] === '' ? 1 : Number(match[4])
              if (keep < 1 || keep > count) throw diceError(match[3] + ' 後面的顆數要在 1～' + count + ' 之間', text)
              term.keep = { high: match[3] === 'kh', count: keep }
            }
            terms.push(term)
          } else terms.push({ sign, value: Number(match[5]) })
          i += match[0].length
          sign = 1
          first = false
        }
        if (!terms.length) throw diceError('是空的', text)
        return terms
      }

      /** 有天然骰點的那一組：骰式第一組骰子只採用一顆時就是它，其他時候是 null。 */
      function naturalTerm(terms) {
        const term = terms.find(item => item.faces !== undefined)
        return term && (term.keep ? term.keep.count : term.count) === 1 ? term : null
      }

      /**
       * 擲骰：rng() 回傳 [0, 1)。回傳 { total, faces: [每顆的點數，照擲的順序，減號的那組是負數], natural, dropped? }。
       * - natural：天然骰點（骰面上的正數），沒有就是 null。
       * - dropped：kh、kl 沒採用的是 faces 的第幾個；沒有用 kh、kl 就沒有這一欄。
       * - forcedNatural：試跑指定天然骰點；那一組只列這一顆，其他組照常擲。
       */
      function rollDice(text, rng, forcedNatural = null) {
        const terms = parseDice(text)
        const naturalFrom = naturalTerm(terms)
        let total = 0
        let natural = null
        const faces = []
        const dropped = []
        for (const term of terms) {
          if (term.value !== undefined) { total += term.sign * term.value; continue }
          const forced = term === naturalFrom && forcedNatural !== null
          const rolled = forced ? [forcedNatural] : Array.from({ length: term.count }, () => 1 + Math.floor(rng() * term.faces))
          const keep = !forced && term.keep ? term.keep : { high: true, count: rolled.length }
          // 點數相同時留先擲的
          const order = rolled.map((face, index) => ({ face, index })).sort((a, b) => (keep.high ? b.face - a.face : a.face - b.face) || a.index - b.index)
          const kept = new Set(order.slice(0, keep.count).map(item => item.index))
          rolled.forEach((face, index) => {
            if (kept.has(index)) {
              total += term.sign * face
              if (term === naturalFrom) natural = face
            } else dropped.push(faces.length)
            faces.push(term.sign * face)
          })
        }
        return { total, faces, natural, ...(dropped.length ? { dropped } : {}) }
      }

      return { parseDice, naturalTerm, rollDice }
    })()
    // ---- lib/core/check.js ----
    const __m_lib_core_check = (() => {
      // 檢定 check（聲明規格.md §5.2）：分檔 bands、大成功大失敗 crit、算出結果。
      // 載入檢查（declaration.js）和執行（program.js）共用同一套解析。

      const { parseDice, naturalTerm } = __m_lib_core_dice
      const { parseRangeKey } = __m_lib_core_ranges

      /** check 結果的固定欄位；載入檢查只准讀這些。 */
      const CHECK_FIELDS = ['total', 'dc', 'margin', 'tone', 'ok', 'natural', 'crit']
      /** 可以寫門檻的檔，由好到壞；都不到就是 terrible。 */
      const BAND_ORDER = ['great', 'good', 'mixed', 'bad']
      const DEFAULT_BANDS = { great: 10, good: 5, mixed: 0, bad: -9 }

      function isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }

      /** 分檔有什麼問題：{ errors: [文字], warnings: [文字] }。 */
      function bandProblems(bands) {
        const errors = []
        const warnings = []
        if (!isObject(bands) || !Object.keys(bands).length) return { errors: ['bands 要是物件，至少一檔，例如 { "great": 10, "good": 5, "mixed": 0, "bad": -9 }'], warnings }
        for (const [name, value] of Object.entries(bands)) {
          if (!BAND_ORDER.includes(name)) errors.push('bands 沒有「' + name + '」這一檔；能寫的是 ' + BAND_ORDER.join('、') + (name === 'terrible' ? '（都不到就是 terrible，不用寫）' : ''))
          else if (typeof value !== 'number' || !Number.isFinite(value)) errors.push('bands 的「' + name + '」要寫數字')
        }
        if (errors.length) return { errors, warnings }
        const used = BAND_ORDER.filter(name => Object.prototype.hasOwnProperty.call(bands, name))
        for (let i = 1; i < used.length; i++) {
          if (bands[used[i]] >= bands[used[i - 1]]) errors.push('bands 的數字要由大到小：「' + used[i] + '」要比「' + used[i - 1] + '」小')
        }
        if (errors.length) return { errors, warnings }
        // ok 看差值 ≥ 0；過關的最低一檔不是從 0 開始時，檔位和 ok 會對不上
        const passing = used.filter(name => name !== 'bad')
        if (!passing.length || bands[passing[passing.length - 1]] !== 0) warnings.push('檔位和 ok 會對不上：ok 是差值 0 以上，great、good、mixed 裡最低的一檔建議寫 0')
        return { errors, warnings }
      }

      /** 差值 → 檔位；有小數也一樣用「大於等於」比，不取整。 */
      function toneOf(margin, bands = DEFAULT_BANDS) {
        return BAND_ORDER.find(name => Object.prototype.hasOwnProperty.call(bands, name) && margin >= bands[name]) || 'terrible'
      }

      /** crit 的一個值 → { low, high }；看不懂回傳 null。收正整數（也可以寫成文字）和三種範圍鍵。 */
      function critRange(value) {
        if (Number.isInteger(value)) return value >= 1 ? { low: value, high: value } : null
        if (typeof value !== 'string') return null
        if (/^[1-9]\d*$/.test(value)) return { low: Number(value), high: Number(value) }
        const range = parseRangeKey(value)
        if (!range || range.low > range.high || range.high < 1) return null
        if ([range.low, range.high].some(item => Number.isFinite(item) && !Number.isInteger(item))) return null
        return range
      }

      /** 解析 crit：{ errors, ranges: { great?, terrible? } }。 */
      function parseCrit(crit) {
        const errors = []
        const ranges = {}
        if (!isObject(crit) || !Object.keys(crit).length) return { errors: ['crit 要是物件，例如 { "great": 20, "terrible": 1 }'], ranges }
        for (const [name, value] of Object.entries(crit)) {
          if (name !== 'great' && name !== 'terrible') { errors.push('crit 只能寫 great、terrible，沒有「' + name + '」'); continue }
          const range = critRange(value)
          if (!range) errors.push('crit 的「' + name + '」要寫骰面點數（20）或範圍（"96+"、"1-5"、"-3" 是 3 以下）')
          else ranges[name] = range
        }
        if (!errors.length && ranges.great && ranges.terrible && ranges.great.low <= ranges.terrible.high && ranges.terrible.low <= ranges.great.high) errors.push('crit 的 great 和 terrible 範圍重疊')
        return { errors, ranges }
      }

      /** 算出檢定結果（CHECK_FIELDS）。margin 永遠是原始差值；crit 命中時檔位和 ok 照 crit。 */
      function gradeCheck({ total, dc, natural = null, under = false, bands = DEFAULT_BANDS, crit = null }) {
        const margin = under ? dc - total : total - dc
        let hit = null
        if (crit && natural !== null) {
          const { ranges } = parseCrit(crit)
          hit = ['great', 'terrible'].find(name => ranges[name] && natural >= ranges[name].low && natural <= ranges[name].high) || null
        }
        return { total, dc, margin, tone: hit || toneOf(margin, bands), ok: hit ? hit === 'great' : margin >= 0, natural, crit: hit }
      }

      /**
       * 骰式（可能含 @{…}）有沒有天然骰點：'yes'｜'no'｜'unknown'（要代入後才知道）。
       * faces 是那顆骰子的面數，只有 'yes' 才有。
       */
      function naturalOfTemplate(dice) {
        const text = typeof dice === 'number' ? String(dice) : typeof dice === 'string' ? dice : ''
        const cut = text.indexOf('@')
        let fixed = text
        if (cut >= 0) {
          // 只看 @ 前面寫死的部分，而且要以 + 或 - 結尾（「1d2@{x}」的骰面還沒寫完）
          const before = text.slice(0, cut).trim()
          if (!/[+-]$/.test(before)) return { natural: 'unknown', faces: null }
          fixed = before.replace(/[+\-\s]+$/, '')
        }
        let terms
        try { terms = parseDice(fixed) } catch { return { natural: 'unknown', faces: null } }
        const dieTerm = terms.find(term => term.faces !== undefined)
        if (!dieTerm) return { natural: cut >= 0 ? 'unknown' : 'no', faces: null }
        const term = naturalTerm(terms)
        return term ? { natural: 'yes', faces: term.faces } : { natural: 'no', faces: null }
      }

      return { CHECK_FIELDS, BAND_ORDER, DEFAULT_BANDS, bandProblems, toneOf, parseCrit, gradeCheck, naturalOfTemplate }
    })()
    // ---- lib/core/declaration.js ----
    const __m_lib_core_declaration = (() => {
      // 聲明解析與載入檢查（聲明規格.md §7）。
      // 回傳 { ok, errors, warnings, notices, compiled }：有任何錯誤就 ok = false，整張卡改走直通。
      // 每一條都用 JSON 路徑標明位置，例如 stages[1].steps[3].change。
      //
      // M1 先做「只看聲明本身就能確定」的檢查；需要宿主資料的檢查由 env 提供資料時才做：
      //   env.limits         目前生效的五項上限（沒給用預設）
      //   env.hasMvu         false 時引用 mvu／mvuStart、用 change 算錯誤
      //   env.initvar        { kind: 'json', value } | { kind: 'unparsed', value } | null（readInitvar）：試算固定的 mvu 路徑
      //   env.worldbook      [{ title, enabled }]：固定標題存不存在、啟用中的 [裁定] 條目
      //   env.entriesPartial true 表示 entries 只有卡內世界書，可能還有外掛的
      //   env.entries        [{ title, content, enabled }]（cardEntries）：查 [mvu_update] 和 change 有沒有管到同一個變量、const 有沒有用到
      //   env.hasDshRules    同時聲明 dsh.rules 時警告
      //   env.hiddenPaths    隱藏屬性路徑（相對 stat_data，例如 '阿青.好感'）：note 引用時提醒
      // 留到 M3（要等 change 執行器、MVU 規則讀取、分批規劃）：change 目標的可擴展與 $meta.limits 檢查、
      // dsh.rules 管的路徑、動態選項試算、每輪呼叫次數估算、骰式語法。

      const { PjError } = __m_lib_core_errors
      const { parseFormula, walkFormula, staticPath, formulaRoots, RESERVED_ROOTS, evaluate, formatPath, keyFor } = __m_lib_core_formula
      const { compileTemplate, templateParts, checkFieldShape, isLocalName } = __m_lib_core_template
      const { effectiveLimits, FIXED_LIMITS } = __m_lib_core_limits
      const { cardSettingsOf, sanitizeLayer } = __m_lib_core_settings
      const { createScope } = __m_lib_core_scope
      const { resolveOwnership, covers, ownerOf } = __m_lib_core_owner
      const { parseYaml } = __m_lib_core_yaml
      const { buildMvuRules, isExtensible } = __m_lib_core_mvu_rules
      const { parseRangeKey } = __m_lib_core_ranges
      const { parseSignature, sharedCalls, callProblem, withCalled, readPaths, costProblems } = __m_lib_core_formulas
      const { tableKind } = __m_lib_core_pick
      const { CHECK_FIELDS, bandProblems, parseCrit, naturalOfTemplate } = __m_lib_core_check

      const FORMAT = 'dsh-prejudge'
      const SUPPORTED_VERSION = 1

      const ID_PATTERN = /^[\p{L}\p{N}_]+$/u
      const TOP_KEYS = ['format', 'version', 'const', 'formulas', 'materials', 'stages', 'outline', 'polish', 'frontstage', 'allowSections', 'sectionPlacement', 'texts', 'volumes', 'settle']
      const SOURCES = {
        input: { params: {} },
        story: { params: { turns: 'number' } },
        worldbook: { params: { match: 'textList', titles: 'textList' } },
        mvu: { params: { paths: 'paths' }, required: ['paths'] },
        card: { params: { fields: 'literal' } },
        note: { params: { text: 'text' }, required: ['text'] },
        stage: { params: { stage: 'literal', pick: 'literal', events: 'literal' }, required: ['stage'] },
        plugin: { params: { plugin: 'literal', name: 'literal' }, required: ['plugin'] },
        growth: { params: { match: 'textList', ids: 'textList', kinds: 'textList', fields: 'textList', relations: 'literal' } },
        recalled: { params: {} },
      }
      const COMMON_MATERIAL_KEYS = ['from', 'label', 'max', 'priority']
      const CARD_FIELDS = ['description', 'personality', 'scenario', 'persona']
      const FRONTSTAGE_SOURCES = ['mvu', 'note', 'worldbook', 'stage', 'growth', 'recalled']
      const JUDGMENT_TYPES = ['single', 'multi', 'fill', 'number', 'list']
      const JUDGMENT_KEYS = {
        common: ['id', 'ask', 'type', 'default', 'context', 'when', 'reason', 'batch', 'each'],
        single: ['options', 'allowNone'],
        multi: ['options', 'min', 'max'],
        fill: ['max'],
        number: ['min', 'max', 'integer', 'allowNone'],
        list: ['fields', 'min', 'max'],
      }
      const LIST_FIELD_KEYS = { fill: ['type', 'max'], number: ['type', 'min', 'max', 'integer', 'allowNone'], single: ['type', 'options', 'allowNone'], multi: ['type', 'options', 'min', 'max'] }
      const NEEDS = ['must', 'may', 'never', 'end']
      const TONES = ['great', 'good', 'mixed', 'bad', 'terrible']

      // 程序步驟：必填與選填欄位（聲明規格.md §5.2）；每個步驟都可以加 label。
      const STEP_TYPES = {
        let: { req: ['let', 'value'], opt: [] },
        flag: { req: ['flag', 'value'], opt: [] },
        roll: { req: ['roll', 'dice'], opt: ['secret'] },
        check: { req: ['check', 'dice', 'dc'], opt: ['under', 'bands', 'crit', 'secret'] },
        table: { req: ['table', 'from', 'key'], opt: ['default'] },
        collect: { req: ['collect', 'from', 'as'], opt: ['where', 'max'] },
        pick: { req: ['pick', 'from'], opt: ['count', 'as', 'where', 'weight', 'allowRepeat', 'secret'] },
        if: { req: ['if', 'then'], opt: ['else'] },
        switch: { req: ['switch', 'cases'], opt: ['default'] },
        repeat: { req: ['repeat', 'do'], opt: ['as'] },
        for: { req: ['for', 'as', 'do'], opt: ['index'] },
        while: { req: ['while', 'max', 'do'], opt: [] },
        break: { req: ['break'], opt: [] },
        continue: { req: ['continue'], opt: [] },
        stop: { req: ['stop'], opt: [] },
        event: { req: ['event'], opt: ['need', 'tone', 'group'] },
        change: { req: ['change'], opt: ['set', 'add', 'push', 'put', 'value', 'remove', 'clamp'] },
      }
      const RESULT_STEPS = ['let', 'flag', 'roll', 'check', 'table', 'collect', 'pick']
      const CHANGE_OPS = ['set', 'add', 'push', 'put', 'remove']

      function isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }
      function has(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key)
      }
      function join(path, key) {
        if (typeof key === 'number') return path + '[' + key + ']'
        return path ? path + '.' + key : key
      }

      function loadDeclaration(raw, env = {}) {
        const errors = []
        const warnings = []
        const notices = []
        const compiled = new Map()
        const limits = effectiveLimits(env.limits)
        const error = (path, message) => errors.push({ path, message })
        const warn = (path, message) => warnings.push({ path, message })

        const autoOwned = []
        const changeTargets = [] // 固定的 change 目標（含動態目標的固定開頭），試算時核對存不存在
        let ownership = { program: [], except: [], shared: [] }
        const formulaTable = new Map() // 共用公式（formulas.js）
        const result = () => ({ ok: errors.length === 0, errors, warnings, notices, compiled, formulas: formulaTable, declaration: raw, ownership })

        if (!isObject(raw)) { error('', '聲明必須是物件'); return result() }

        // ---- 頂層 ----
        if (raw.format !== FORMAT) error('format', 'format 要寫 "' + FORMAT + '"')
        if (!Number.isInteger(raw.version) || raw.version < 1) error('version', 'version 要寫正整數，目前是 ' + SUPPORTED_VERSION)
        else if (raw.version > SUPPORTED_VERSION) error('version', '聲明版本 ' + raw.version + ' 比插件認得的新（' + SUPPORTED_VERSION + '），請更新插件')
        for (const key of Object.keys(raw)) {
          if (TOP_KEYS.includes(key)) continue
          if (['models', 'timeouts', 'calls', 'history', 'limits', 'presetEntries', 'display'].includes(key)) continue // 交給設定檢查提醒
          error(key, '不認得的欄位「' + key + '」')
        }
        const { warnings: settingWarnings } = sanitizeLayer(cardSettingsOf(raw), 'card')
        for (const item of settingWarnings) warn(item.path, item.message)
        if (env.hasDshRules) warn('', '本卡的 dsh.rules 在本插件下不會執行，請把它的動作改寫成程序判定')
        for (const entry of activeJudgeEntries(env.worldbook)) warn('', '世界書條目「' + entry.title + '」是啟用的：[裁定] 條目必須停用，否則寫作模型會看到原始模板')

        // ---- const ----
        const constants = has(raw, 'const') ? raw.const : {}
        if (!isObject(constants)) error('const', 'const 必須是物件')
        else checkConstTables(constants, warn)

        // ---- 編譯欄位的共用工具 ----
        // 每個編譯過的欄位記下它讀到的根名，之後統一核對名字。
        const fieldRecords = []
        const wholeFields = new Set() // 可以把整個檢定結果存起來的欄位（let、flag、table 的 default、change 的 set／push／value）
        function field(path, value, expect, ctx = {}) {
          // 任意型別的物件、清單：裡面每個字串各自編譯，名字合併起來核對（§3.2 逐層代入）
          if (expect === 'any' && value !== null && typeof value === 'object') {
            const merged = { formulas: [], formulaPaths: [], formulaLocals: [], materials: [], usesIndex: false, locals: [] }
            const entries = Array.isArray(value) ? value.map((item, index) => [index, item]) : Object.entries(value)
            const children = []
            for (const [key, item] of entries) {
              const record = field(join(path, key), item, 'any', ctx)
              // 沿用子欄位已編譯的結果，不再重新編譯（寫錯的子欄位已經報過錯）
              const childCompiled = !record ? { kind: 'field', compiled: { kind: 'literal', value: item } }
                : record.compiled.kind === 'object' || record.compiled.kind === 'array' ? record.compiled : { kind: 'field', compiled: record.compiled }
              children.push([key, childCompiled])
              if (!record) continue
              merged.formulas.push(...record.parts.formulas)
              merged.formulaLocals.push(...record.parts.formulaLocals)
              record.parts.formulas.forEach((_, index) => merged.formulaPaths.push(record.parts.formulaPaths ? record.parts.formulaPaths[index] : join(path, key)))
              merged.materials.push(...record.parts.materials)
              merged.usesIndex = merged.usesIndex || record.parts.usesIndex
              merged.locals.push(...record.parts.locals)
            }
            const compiledValue = Array.isArray(value) ? { kind: 'array', items: children.map(([, item]) => item) } : { kind: 'object', entries: children }
            compiled.set(path, compiledValue)
            return { path, compiled: compiledValue, parts: merged }
          }
          if (ctx.whole) wholeFields.add(path)
          let compiledField
          try {
            compiledField = compileTemplate(value)
          } catch (caught) {
            error(path, caught.message)
            return null
          }
          const shape = checkFieldShape(compiledField, expect)
          if (shape) error(path, shape)
          const parts = templateParts(compiledField)
          if (parts.usesIndex && !ctx.allowIndex) error(path, '@[\\d] 只能用在 options 的 key／value 和 each.key')
          if (parts.materials.length && !ctx.allowMaterial) error(path, '這個欄位不能嵌入材料（@[材料:…] 只能用在 note、[裁定] 世界書條目、大綱模板、潤飾指引）')
          for (const name of parts.locals) {
            if (!isLocalName(name)) error(path, '@each 的名字「' + name + '」只能用中文、英文、數字和底線')
            if (RESERVED_ROOTS.includes(name)) error(path, '@each 的名字「' + name + '」和保留根名重複')
          }
          compiled.set(path, compiledField)
          fieldRecords.push({ path, parts, ctx })
          return { path, compiled: compiledField, parts }
        }

        // ---- 共用公式：先編成表；裡面讀到的名字要等階段都認得了才核對 ----
        const formulaRecords = []
        let formulasSound = true // 沒有繞回自己、沒有算太多次，才能照呼叫一層層走進去
        if (has(raw, 'formulas')) {
          if (!isObject(raw.formulas)) error('formulas', 'formulas 必須是物件，例如 { "傷害(攻, 防)": "@{max(攻 - 防, 1)}" }')
          else {
            for (const [key, value] of Object.entries(raw.formulas)) {
              const path = join('formulas', key)
              const { name, params, problem } = parseSignature(key)
              if (problem) { error(path, problem); continue }
              if (formulaTable.has(name)) { error(path, '共用公式「' + name + '」定義了兩次；參數個數不同也不能同名'); continue }
              const record = field(path, value, 'any')
              if (record && record.compiled.kind === 'single') {
                formulaRecords.push({ path, params, record })
                formulaTable.set(name, { name, params, tree: record.compiled.formula, key })
                continue
              }
              if (record) error(path, '共用公式的右邊只能是單獨一個 @{…}')
              formulaTable.set(name, { name, params, tree: { t: 'lit', v: null }, key }) // 叫它的地方不用再報一次
            }
            const problems = costProblems(formulaTable)
            formulasSound = !problems.length
            for (const { name, message } of problems) error(join('formulas', formulaTable.get(name).key), message)
          }
        }

        // ---- 材料 ----
        const materials = has(raw, 'materials') ? raw.materials : {}
        const materialInfo = new Map() // 名字 → { from, deps: Set(材料), freeRoots: Set, stageRefs: Set }
        if (!isObject(materials)) error('materials', 'materials 必須是物件')
        else {
          for (const [name, material] of Object.entries(materials)) {
            const path = 'materials.' + name
            if (!name.trim() || name.includes(']')) { error(path, '材料名字不能是空的，也不能含「]」'); continue }
            if (!isObject(material)) { error(path, '材料必須是物件'); continue }
            const source = SOURCES[material.from]
            if (!source) { error(join(path, 'from'), '不認得的來源「' + material.from + '」；能用的有 ' + Object.keys(SOURCES).join('、')); continue }
            const info = { from: material.from, embeds: [], records: [] }
            materialInfo.set(name, info)
            for (const key of Object.keys(material)) {
              if (!COMMON_MATERIAL_KEYS.includes(key) && !has(source.params, key)) error(join(path, key), material.from + ' 材料沒有「' + key + '」這個參數')
            }
            for (const key of source.required || []) if (!has(material, key)) error(path, material.from + ' 材料必須寫 ' + key)
            if (has(material, 'label') && typeof material.label !== 'string') error(join(path, 'label'), 'label 要是文字')
            if (has(material, 'priority') && typeof material.priority !== 'number') error(join(path, 'priority'), 'priority 要是數字')
            const mark = record => { if (record) info.records.push(record) }
            // 不加 @ 的方括號裡的公式：舊寫法仍會計算，只核對名字存不存在和 const 用量，其他檢查不做（舊卡原本能跑）
            const markPlain = (at, trees) => {
              const record = { path: at, plain: true, parts: { formulas: trees, formulaLocals: trees.map(() => []), materials: [], usesIndex: false, locals: [] } }
              fieldRecords.push(record)
              info.records.push(record)
            }
            if (has(material, 'max')) mark(field(join(path, 'max'), material.max, 'number', { material: name }))
            switch (material.from) {
              case 'story':
                if (has(material, 'turns')) {
                  mark(field(join(path, 'turns'), material.turns, 'number', { material: name }))
                  if (typeof material.turns === 'number' && (!Number.isInteger(material.turns) || material.turns < 1 || material.turns > 20)) error(join(path, 'turns'), 'turns 要是 1～20 的整數')
                }
                break
              case 'worldbook':
                if (!has(material, 'match') && !has(material, 'titles')) error(path, 'worldbook 材料至少要寫 match 或 titles（都不寫會把所有 [裁定] 條目都塞進去）')
                if (has(material, 'match')) mark(field(join(path, 'match'), material.match, 'textList', { material: name }))
                if (has(material, 'titles')) {
                  mark(field(join(path, 'titles'), material.titles, 'textList', { material: name }))
                  if (Array.isArray(material.titles)) checkTitles(join(path, 'titles'), material.titles, env, warn)
                }
                break
              case 'mvu':
                if (has(material, 'paths')) checkMvuPaths(join(path, 'paths'), material.paths, { error, warn, field, mark, markPlain, name, formulas: formulaTable })
                break
              case 'card':
                if (has(material, 'fields') && (!Array.isArray(material.fields) || !material.fields.every(item => CARD_FIELDS.includes(item)))) {
                  error(join(path, 'fields'), 'fields 只能用 ' + CARD_FIELDS.join('、'))
                }
                break
              case 'note': {
                const record = field(join(path, 'text'), material.text, 'text', { material: name, allowMaterial: true })
                mark(record)
                if (record) info.embeds.push(...record.parts.materials)
                if (typeof material.text !== 'string') error(join(path, 'text'), 'text 要是文字')
                break
              }
              case 'stage':
                if (typeof material.stage !== 'string') error(join(path, 'stage'), 'stage 要寫階段 ID')
                if (has(material, 'pick') && (!Array.isArray(material.pick) || !material.pick.every(item => typeof item === 'string'))) error(join(path, 'pick'), 'pick 要是名字清單')
                if (has(material, 'events') && typeof material.events !== 'boolean') error(join(path, 'events'), 'events 要寫 true 或 false')
                break
              case 'plugin':
                if (typeof material.plugin !== 'string' || !material.plugin) error(join(path, 'plugin'), 'plugin 要寫插件 ID')
                if (has(material, 'name') && typeof material.name !== 'string') error(join(path, 'name'), 'name 要寫段落名')
                break
              case 'growth':
                for (const key of ['match', 'ids', 'fields']) if (has(material, key)) mark(field(join(path, key), material[key], 'textList', { material: name }))
                if (has(material, 'kinds') && (!Array.isArray(material.kinds) || !material.kinds.every(item => ['character', 'group'].includes(item)))) {
                  error(join(path, 'kinds'), 'kinds 只能用 character、group')
                }
                if (has(material, 'relations') && !['between', 'touching', 'none'].includes(material.relations)) error(join(path, 'relations'), 'relations 只能是 between、touching、none')
                break
            }
          }
        }
        if (!materialInfo.has('input')) materialInfo.set('input', { from: 'input', embeds: [], records: [] })
        // 材料嵌入：存在、不能循環
        for (const [name, info] of materialInfo) {
          for (const target of info.embeds) if (!materialInfo.has(target)) error('materials.' + name + '.text', '嵌入了不存在的材料「' + target + '」')
        }
        for (const cycle of findCycles(materialInfo)) error('materials.' + cycle[0], '材料循環嵌入：' + cycle.map(name => '「' + name + '」').join(' → '))

        // ---- 階段 ----
        const stages = Array.isArray(raw.stages) ? raw.stages : []
        if (!Array.isArray(raw.stages)) error('stages', 'stages 必須是陣列（可以是空陣列）')
        const stageIndex = new Map()   // id → index
        const stageResults = new Map() // id → { type, names: Map(name → info) }
        stages.forEach((stage, index) => {
          const path = join('stages', index)
          if (!isObject(stage)) { error(path, '階段必須是物件'); return }
          if (typeof stage.id !== 'string' || !ID_PATTERN.test(stage.id)) error(join(path, 'id'), '階段 ID 必填，只能用中文、英文、數字和底線')
          else if (RESERVED_ROOTS.includes(stage.id) || stage.id === 'events') error(join(path, 'id'), '階段 ID「' + stage.id + '」和保留名字重複')
          else if (stageIndex.has(stage.id)) error(join(path, 'id'), '階段 ID「' + stage.id + '」重複')
          else stageIndex.set(stage.id, index)
          if (stage.type !== 'fuzzy' && stage.type !== 'program') error(join(path, 'type'), 'type 只能是 fuzzy 或 program')
          const allowed = ['id', 'type', 'when', stage.type === 'program' ? 'steps' : 'judgments']
          for (const key of Object.keys(stage)) if (!allowed.includes(key)) error(join(path, key), '階段沒有「' + key + '」這個欄位')
          const names = new Map()
          if (stage.type === 'fuzzy') {
            if (!Array.isArray(stage.judgments)) error(join(path, 'judgments'), '模糊階段必須有 judgments 陣列')
            else stage.judgments.forEach(judgment => {
              if (isObject(judgment) && typeof judgment.id === 'string') names.set(judgment.id, { type: judgment.type, each: has(judgment, 'each') })
            })
          } else if (stage.type === 'program') {
            if (!Array.isArray(stage.steps)) error(join(path, 'steps'), '程序階段必須有 steps 陣列')
            else collectResultNames(stage.steps, names)
          }
          if (typeof stage.id === 'string') stageResults.set(stage.id, { type: stage.type, names, index })
        })

        // 名字核對：根名 → 允許的範圍。visible(stageIdx) 是 stageIdx 之前的階段。
        function checkRoots(path, parts, allowed) {
          parts.formulas.forEach((formula, index) => {
            checkFormulaNames(parts.formulaPaths ? parts.formulaPaths[index] : path, formula, allowed, parts.formulaLocals[index])
          })
        }
        // 檢定結果是物件：只能讀固定欄位；整個拿去計算、當條件、放進文字都不行，只有存值的欄位（wholeFields）可以整個存起來。scoped 是這條公式所在範圍的 @each 名字
        function checkCheckRefs(path, formula, allowed, locals, scoped) {
          const field = compiled.get(path)
          const wholeOk = !!field && field.kind === 'single' && field.formula === formula && wholeFields.has(path)
          const bases = new Set()
          walkFormula(formula, node => { if (node.t === 'path') bases.add(node.base) })
          walkFormula(formula, node => {
            if ((node.t !== 'path' && node.t !== 'name') || bases.has(node)) return
            const root = staticPath(node)
            if (!root) return
            const parts = [root[0], ...fixedSegments(node).map(String)] // hit.tone 和 hit['tone'] 都要核對
            let at // 檢定名字是 parts 的第幾個
            if (scoped.includes(parts[0])) return
            if (allowed.checks && allowed.checks.has(parts[0])) at = 0
            else if (locals.has(parts[0])) return
            else {
              const offset = parts[0] === 'prev' ? 1 : 0
              const target = stageResults.get(parts[offset])
              const info = target && parts.length > offset + 1 ? target.names.get(parts[offset + 1]) : null
              if (!info || info.type !== 'check') return
              at = offset + 1
            }
            const name = parts.slice(0, at + 1).join('.')
            const rest = parts[at + 1]
            if (rest !== undefined) {
              if (!CHECK_FIELDS.includes(rest)) error(path, '檢定「' + name + '」沒有「' + rest + '」這個欄位；能讀的是 ' + CHECK_FIELDS.join('、'))
              return
            }
            if (node.t === 'path' && node.segs.length > at) return // 後面接 [..] 這類動態片段，執行時才知道
            if (!wholeOk || node !== formula) error(path, '「' + name + '」是檢定結果，不能整個拿來算、當條件或放進文字；總和寫 ' + name + '.total，有沒有過寫 ' + name + '.ok')
          })
        }
        // 名字其實是共用公式：忘了寫 ()
        const forgotCall = name => (formulaTable.has(name) ? '「' + name + '」是共用公式，要寫成 ' + formulaTable.get(name).key.trim() : null)
        function checkFormulaNames(path, formula, allowed, scoped = []) {
          const locals = new Set(allowed.locals || [])
          for (const name of formulaRoots(formula)) {
            if (locals.has(name)) continue
            if (RESERVED_ROOTS.includes(name)) {
              if ((name === 'mvu' || name === 'mvuStart') && env.hasMvu === false) error(path, '這張卡沒有 MVU，不能引用 ' + name)
              continue
            }
            if (name === 'events' && allowed.events) continue
            if (allowed.shared) {
              error(path, stageResults.has(name) ? '共用公式裡讀不到階段結果「' + name + '」，要用就當參數傳進來' : forgotCall(name) || '共用公式裡沒有「' + name + '」這個名字；步驟算出的名字、迴圈的名字、events 要當參數傳進來')
              continue
            }
            if (stageResults.has(name)) {
              const target = stageResults.get(name)
              if (target.index >= allowed.beforeStage) error(path, '「' + name + '」是後面（或同一個）階段，這裡還讀不到')
              continue
            }
            if (forgotCall(name)) { error(path, forgotCall(name)); continue }
            if (allowed.freeLocals) { allowed.freeLocals.add(name); continue }
            error(path, '沒有「' + name + '」這個名字（不是保留根名、前面的階段或局部名字）')
          }
          checkCheckRefs(path, formula, allowed, locals, scoped)
          walkFormula(formula, node => {
            if (node.t === 'path' || node.t === 'name') {
              const parts = staticPath(node)
              if (!parts) return
              let [root, first] = parts
              let offset = 1
              if (root === 'prev') {
                if (parts.length < 2) return
                root = parts[1]; first = parts[2]; offset = 2
                if (!stageResults.has(root)) { error(path, 'prev.' + root + '：沒有這個階段'); return }
              } else if (!stageResults.has(root) || locals.has(root)) return
              const target = stageResults.get(root)
              if (first === undefined) return
              if (!target.names.has(first)) error(path, '「' + parts.slice(0, offset + 1).join('.') + '」：階段 ' + root + ' 沒有結果「' + first + '」')
            }
            if (node.t === 'call' && (node.fn === 'why' || node.fn === 'usedDefault')) {
              const parts = staticPath(node.args[0])
              if (allowed.shared && parts[0] !== 'prev') { error(path, '共用公式裡不能用本輪的 ' + node.fn + '()，把它的結果當參數傳進來'); return }
              const [root, judgment] = parts[0] === 'prev' ? parts.slice(1) : parts
              const target = stageResults.get(root)
              if (!target || target.type !== 'fuzzy') error(path, node.fn + '() 的參數要是模糊階段的判斷')
              else if (!target.names.has(judgment)) error(path, node.fn + '()：階段 ' + root + ' 沒有判斷「' + judgment + '」')
            }
            if (node.t === 'bin' && (node.op === '==' || node.op === '!=')) {
              for (const side of [node.a, node.b]) {
                const parts = side.t === 'path' || side.t === 'name' ? staticPath(side) : null
                if (!parts) continue
                const [root, judgment] = parts[0] === 'prev' ? parts.slice(1) : parts
                const target = stageResults.get(root)
                if (target && target.type === 'fuzzy' && target.names.has(judgment) && target.names.get(judgment).type === 'fill') {
                  error(path, '填空題「' + root + '.' + judgment + '」的結果不能用 ' + node.op + ' 比對（模型每次措辭不同）；改用 len()、has()、hasAny()、hasAll()')
                }
              }
            }
          })
        }

        for (const { path, params, record } of formulaRecords) {
          for (const param of params) if (stageResults.has(param)) error(path, '參數名「' + param + '」和階段 ID 重複')
          checkRoots(path, record.parts, { shared: true, locals: params, beforeStage: Infinity })
        }

        // 材料的名字核對：先找出材料公式裡的自由名字（只能由 each 的局部名字提供）。
        for (const [name, info] of materialInfo) {
          info.freeRoots = new Set()
          info.plainRoots = new Set() // 出現在不加 @ 的方括號裡的：只警告（1.x 的舊卡可能根本不會算到那裡）
          info.stageDeps = new Set()
          for (const record of info.records) {
            if (record.plain) {
              for (const root of record.parts.formulas.flatMap(formula => [...formulaRoots(formula)])) if (!RESERVED_ROOTS.includes(root) && !stageResults.has(root)) info.plainRoots.add(root)
              continue // 讀到還沒跑的階段不擋：1.4.0 沒檢查過，舊卡可能根本不會算到那裡
            }
            checkRoots(record.path, record.parts, { beforeStage: Infinity, freeLocals: info.freeRoots, locals: record.parts.locals })
            for (const formula of record.parts.formulas) for (const root of formulaRoots(formula)) if (stageResults.has(root)) info.stageDeps.add(root)
          }
          if (info.from === 'stage' && typeof materials[name].stage === 'string') {
            const target = stageResults.get(materials[name].stage)
            if (!target) error('materials.' + name + '.stage', '沒有「' + materials[name].stage + '」這個階段')
            else {
              info.stageDeps.add(materials[name].stage)
              for (const pick of Array.isArray(materials[name].pick) ? materials[name].pick : []) {
                if (!target.names.has(pick)) error('materials.' + name + '.pick', '階段 ' + materials[name].stage + ' 沒有結果「' + pick + '」')
              }
              if (materials[name].events && target.type !== 'program') warn('materials.' + name + '.events', '只有程序階段會產生事件')
            }
          }
        }
        // 材料的相依（含嵌入的）：用在第 k 個階段時，依賴的階段必須在 k 之前；自由名字必須由 each 提供。
        function materialDeps(name, seen = new Set()) {
          const info = materialInfo.get(name)
          const out = { stages: new Set(), free: new Set(), plain: new Set() }
          if (!info || seen.has(name)) return out
          seen.add(name)
          for (const stage of info.stageDeps || []) out.stages.add(stage)
          for (const free of info.freeRoots || []) out.free.add(free)
          for (const name of info.plainRoots || []) out.plain.add(name)
          for (const embedded of info.embeds) {
            const child = materialDeps(embedded, seen)
            for (const stage of child.stages) out.stages.add(stage)
            for (const free of child.free) out.free.add(free)
            for (const plain of child.plain) out.plain.add(plain)
          }
          return out
        }
        // 名字出現在不加 @ 的方括號裡（mvu.隊[阿青]）：多半是想寫固定的鍵。算到時那一輪會出錯；2.0 再改成載入錯誤
        function warnPlain(at, name, deps, known) {
          for (const free of deps.plain) {
            if (known.includes(free) || deps.free.has(free)) continue
            warn(at, '材料「' + name + "」的路徑方括號裡有「" + free + "」，這裡沒有這個名字，讀到這條路徑的那一輪會改成自然續寫；是固定的鍵就寫 ['" + free + "'] 或 ." + free)
          }
        }
        function checkMaterialUse(path, names, { beforeStage = Infinity, locals = [], forFrontstage = false } = {}) {
          if (!Array.isArray(names) || !names.every(item => typeof item === 'string')) { error(path, '要寫材料名字清單'); return }
          const seen = new Set()
          names.forEach((name, index) => {
            const at = join(path, index)
            if (seen.has(name)) error(at, '材料「' + name + '」在同一個清單裡出現兩次')
            seen.add(name)
            if (!materialInfo.has(name)) { error(at, '沒有「' + name + '」這份材料'); return }
            const deps = materialDeps(name)
            for (const stage of deps.stages) {
              if (stageResults.get(stage).index >= beforeStage) error(at, '材料「' + name + '」讀到階段 ' + stage + '，這裡還沒跑到')
            }
            for (const free of deps.free) {
              if (!locals.includes(free)) error(at, '材料「' + name + '」用到「' + free + '」，這裡沒有這個名字（只有 each 的局部名字能這樣用）')
            }
            warnPlain(at, name, deps, locals)
            if (forFrontstage && !FRONTSTAGE_SOURCES.includes(materialInfo.get(name).from)) {
              error(at, '參考資料不能放 ' + materialInfo.get(name).from + ' 材料（能放：' + FRONTSTAGE_SOURCES.join('、') + '）')
            }
          })
        }

        stages.forEach((stage, index) => {
          if (!isObject(stage)) return
          const path = join('stages', index)
          const allowedHere = { beforeStage: index }
          if (has(stage, 'when')) {
            const record = field(join(path, 'when'), stage.when, 'bool')
            if (record) checkRoots(join(path, 'when'), record.parts, allowedHere)
          }
          if (stage.type === 'fuzzy' && Array.isArray(stage.judgments)) checkJudgments(path, stage.judgments, index)
          if (stage.type === 'program' && Array.isArray(stage.steps)) checkProgram(path, stage, index)
        })

        function checkJudgments(stagePath, judgments, stageIdx) {
          const ids = new Set()
          let expanded = 0
          judgments.forEach((judgment, index) => {
            const path = join(join(stagePath, 'judgments'), index)
            if (!isObject(judgment)) { error(path, '判斷必須是物件'); return }
            if (typeof judgment.id !== 'string' || !ID_PATTERN.test(judgment.id)) error(join(path, 'id'), '判斷 ID 必填，只能用中文、英文、數字和底線')
            else if (ids.has(judgment.id)) error(join(path, 'id'), '判斷 ID「' + judgment.id + '」在同一階段重複')
            else ids.add(judgment.id)
            if (!JUDGMENT_TYPES.includes(judgment.type)) { error(join(path, 'type'), 'type 只能是 single、multi、fill、number、list（只接受英文）'); return }
            const allowedKeys = [...JUDGMENT_KEYS.common, ...JUDGMENT_KEYS[judgment.type]]
            for (const key of Object.keys(judgment)) if (!allowedKeys.includes(key)) error(join(path, key), judgment.type + ' 題沒有「' + key + '」這個欄位')
            if (!has(judgment, 'ask')) error(path, '必須寫 ask')
            if (!has(judgment, 'default')) error(path, '必須寫 default（模型失敗時用的值）')

            const locals = []
            if (has(judgment, 'each')) {
              const each = judgment.each
              const eachPath = join(path, 'each')
              if (!isObject(each)) error(eachPath, 'each 必須是物件')
              else {
                for (const key of Object.keys(each)) if (!['from', 'as', 'key'].includes(key)) error(join(eachPath, key), 'each 沒有「' + key + '」這個欄位')
                for (const key of ['from', 'as', 'key']) if (!has(each, key)) error(eachPath, 'each 必須寫 ' + key)
                if (has(each, 'from')) {
                  const record = field(join(eachPath, 'from'), each.from, 'list')
                  if (record) checkRoots(join(eachPath, 'from'), record.parts, { beforeStage: stageIdx })
                }
                if (has(each, 'as')) {
                  if (!checkLocalName(join(eachPath, 'as'), each.as)) return
                  locals.push(each.as)
                }
                if (has(each, 'key')) {
                  const record = field(join(eachPath, 'key'), each.key, 'text', { allowIndex: true })
                  if (record) checkRoots(join(eachPath, 'key'), record.parts, { beforeStage: stageIdx, locals })
                }
              }
              expanded += limits.each
            } else expanded += 1
            const here = { beforeStage: stageIdx, locals }
            const textField = (key, expect, ctx = {}) => {
              if (!has(judgment, key)) return null
              const record = field(join(path, key), judgment[key], expect, ctx)
              if (record) checkRoots(join(path, key), record.parts, { ...here, locals: [...locals, ...(record.parts.locals || [])] })
              return record
            }
            textField('ask', 'text')
            textField('when', 'bool')
            textField('default', 'any')
            if (has(judgment, 'context')) checkMaterialUse(join(path, 'context'), judgment.context, { beforeStage: stageIdx, locals })
            if (has(judgment, 'reason') && judgment.reason !== true && !(Number.isInteger(judgment.reason) && judgment.reason > 0)) error(join(path, 'reason'), 'reason 要寫 true 或正整數（字數上限）')
            if (has(judgment, 'batch') && !(Number.isInteger(judgment.batch) && judgment.batch > 0)) error(join(path, 'batch'), 'batch 要寫正整數')
            if (has(judgment, 'allowNone') && typeof judgment.allowNone !== 'boolean') error(join(path, 'allowNone'), 'allowNone 要寫 true 或 false')
            if (judgment.type === 'number') checkNumberSpec(path, judgment)
            else for (const key of ['min', 'max']) {
              if (has(judgment, key) && !(Number.isInteger(judgment[key]) && judgment[key] >= 0)) error(join(path, key), key + ' 要寫 0 以上的整數')
            }
            if (Number.isInteger(judgment.min) && Number.isInteger(judgment.max) && judgment.min > judgment.max && judgment.type !== 'number') error(path, 'min 不能大於 max')

            let fixedIds = null
            let generated = false
            if (judgment.type === 'single' || judgment.type === 'multi') {
              if (!has(judgment, 'options')) error(path, judgment.type + ' 題必須寫 options')
              else {
                const result = checkOptions(join(path, 'options'), judgment.options, here)
                fixedIds = result.fixedIds
                generated = result.generated
              }
            }
            if (judgment.type === 'list' && has(judgment, 'fields')) checkListFields(join(path, 'fields'), judgment.fields, here)
            if (has(judgment, 'default')) checkDefault(join(path, 'default'), judgment, fixedIds, generated)
          })
          if (expanded > limits.judgments) warn(stagePath, '這個階段最多可能展開 ' + expanded + ' 題，超過每輪模糊題總數上限 ' + limits.judgments)
        }

        function checkOptions(path, options, here) {
          if (!isObject(options) || !Object.keys(options).length) { error(path, 'options 必須是物件，至少一個選項'); return { fixedIds: null, generated: false } }
          const keys = Object.keys(options)
          const generated = keys.length === 2 && has(options, 'key') && has(options, 'value') && typeof options.key === 'string' && options.key.includes('@')
          if (generated) {
            for (const key of ['key', 'value']) {
              const record = field(join(path, key), options[key], 'text', { allowIndex: true })
              if (record) checkRoots(join(path, key), record.parts, here)
            }
            return { fixedIds: null, generated: true }
          }
          for (const id of keys) {
            if (!id.trim()) error(path, '選項 ID 不能是空的')
            const record = field(join(path, id), options[id], 'text')
            if (record) checkRoots(join(path, id), record.parts, here)
          }
          return { fixedIds: keys, generated: false }
        }

        function checkListFields(path, fields, here) {
          if (!isObject(fields) || !Object.keys(fields).length) { error(path, 'fields 必須是物件，至少一個欄位'); return }
          for (const [name, spec] of Object.entries(fields)) {
            const at = join(path, name)
            if (!isObject(spec)) { error(at, '欄位定義必須是物件'); continue }
            if (!has(LIST_FIELD_KEYS, spec.type)) { error(join(at, 'type'), '列舉的欄位只能是 fill、number、single、multi（不能再放 list）'); continue }
            for (const key of Object.keys(spec)) if (!LIST_FIELD_KEYS[spec.type].includes(key)) error(join(at, key), spec.type + ' 欄位沒有「' + key + '」')
            if (spec.type === 'number') {
              checkNumberSpec(at, spec)
              if (has(spec, 'allowNone') && typeof spec.allowNone !== 'boolean') error(join(at, 'allowNone'), 'allowNone 要寫 true 或 false')
            } else if (spec.type !== 'fill') {
              if (!has(spec, 'options')) error(at, spec.type + ' 欄位必須寫 options')
              else checkOptions(join(at, 'options'), spec.options, here)
            }
          }
        }

        // 數字題、列舉的數字欄位：min、max 必填，只收固定數字
        function checkNumberSpec(path, spec) {
          if (has(spec, 'integer') && typeof spec.integer !== 'boolean') error(join(path, 'integer'), 'integer 要寫 true 或 false')
          const whole = spec.integer !== false
          const good = value => typeof value === 'number' && Number.isFinite(value) && (!whole || Number.isInteger(value))
          for (const key of ['min', 'max']) {
            if (!has(spec, key)) error(path, 'number 必須寫 ' + key)
            else if (!good(spec[key])) error(join(path, key), key + (whole ? ' 要寫固定的整數（要收小數就寫 "integer": false）' : ' 要寫固定的數字'))
          }
          if (good(spec.min) && good(spec.max) && spec.min > spec.max) error(path, 'min 不能大於 max')
        }

        function checkDefault(path, judgment, fixedIds, generated) {
          const value = judgment.default
          if (judgment.type === 'number') {
            if (value === null) {
              if (judgment.allowNone !== true) error(path, '數字題的 default 要寫 null，得先打開 allowNone')
            } else if (typeof value !== 'number' || !Number.isFinite(value)) error(path, '數字題的 default 要寫固定的數字' + (judgment.allowNone === true ? '或 null' : ''))
            else if (judgment.integer !== false && !Number.isInteger(value)) error(path, 'default 要是整數')
            else if (value < judgment.min || value > judgment.max) error(path, 'default ' + value + ' 不在 ' + judgment.min + '～' + judgment.max)
            return
          }
          if (typeof value === 'string' && value.includes('@')) return // 模板：執行時才知道
          switch (judgment.type) {
            case 'single':
              if (value === null) {
                if (!judgment.allowNone && !generated) error(path, '固定選項的單選題，default 要寫一個選項 ID（或打開 allowNone）')
              } else if (typeof value !== 'string') error(path, '單選題的 default 要寫一個選項 ID')
              else if (fixedIds && !fixedIds.includes(value)) error(path, 'default「' + value + '」不是選項 ID（' + fixedIds.join('、') + '）')
              break
            case 'multi':
              if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) error(path, '多選題的 default 要寫 ID 清單或 []')
              else if (fixedIds) for (const item of value) if (!fixedIds.includes(item)) error(path, 'default 裡的「' + item + '」不是選項 ID')
              break
            case 'fill':
              if (typeof value !== 'string') error(path, '填空題的 default 要寫文字（可以是 ""）')
              break
            case 'list':
              if (!Array.isArray(value)) error(path, '列舉題的 default 要寫清單，通常是 []')
              break
          }
        }

        function checkLocalName(path, name) {
          if (typeof name !== 'string' || !ID_PATTERN.test(name)) { error(path, '名字只能用中文、英文、數字和底線'); return false }
          if (RESERVED_ROOTS.includes(name)) { error(path, '名字「' + name + '」和保留根名重複'); return false }
          if (stageResults.has(name)) { error(path, '名字「' + name + '」和階段 ID 重複'); return false }
          return true
        }

        function checkProgram(stagePath, stage, stageIdx) {
          const defined = new Set() // 本階段前面步驟算出的名字（照文件順序）
          const checks = new Set() // 其中是檢定的
          const otherNames = new Map() // 檢定以外的步驟用的名字
          collectResultNames(stage.steps, otherNames, RESULT_STEPS.filter(item => item !== 'check'))
          function walk(steps, path, ctx) {
            if (!Array.isArray(steps)) { error(path, '必須是步驟陣列'); return }
            if (ctx.depth > FIXED_LIMITS.nesting) { error(path, '步驟巢狀超過 ' + FIXED_LIMITS.nesting + ' 層'); return }
            steps.forEach((step, index) => checkStep(step, join(path, index), ctx))
          }
          function use(path, value, expect, ctx, extra = {}) {
            const record = field(path, value, expect, extra)
            if (record) {
              // as、index 的名字蓋過同名的檢定；@each 的名字只在它的範圍內蓋過（checkCheckRefs 逐條公式看）
              checkRoots(path, record.parts, { beforeStage: stageIdx, locals: [...defined, ...ctx.locals, ...record.parts.locals], checks: new Set([...checks].filter(item => !ctx.locals.includes(item))) })
            }
            return record
          }
          function checkStep(step, path, ctx) {
            if (!isObject(step)) { error(path, '步驟必須是物件'); return }
            const types = Object.keys(step).filter(key => has(STEP_TYPES, key))
            if (types.length !== 1) { error(path, types.length ? '一個步驟只能有一個類型鍵，這裡有 ' + types.join('、') : '步驟沒有類型鍵（let、if、event…）'); return }
            const type = types[0]
            const spec = STEP_TYPES[type]
            for (const key of Object.keys(step)) {
              if (key !== 'label' && !spec.req.includes(key) && !spec.opt.includes(key)) error(join(path, key), type + ' 步驟沒有「' + key + '」這個欄位')
            }
            for (const key of spec.req) if (!has(step, key)) error(path, type + ' 步驟必須寫 ' + key)
            if (has(step, 'label') && typeof step.label !== 'string') error(join(path, 'label'), 'label 要是文字')
            const name = (key, at) => {
              if (!checkLocalName(join(path, at), key)) return false
              return true
            }
            switch (type) {
              case 'let':
              case 'flag':
                if (has(step, 'value')) use(join(path, 'value'), step.value, 'any', ctx, { whole: true })
                if (name(step[type], type)) defined.add(step[type])
                break
              case 'roll':
                if (has(step, 'dice')) use(join(path, 'dice'), step.dice, 'text', ctx)
                if (has(step, 'secret') && typeof step.secret !== 'boolean') error(join(path, 'secret'), 'secret 要寫 true 或 false')
                if (name(step.roll, 'roll')) defined.add(step.roll)
                break
              case 'check': {
                if (has(step, 'dice')) use(join(path, 'dice'), step.dice, 'text', ctx)
                if (has(step, 'dc')) use(join(path, 'dc'), step.dc, 'number', ctx)
                for (const key of ['under', 'secret']) if (has(step, key) && typeof step[key] !== 'boolean') error(join(path, key), key + ' 要寫 true 或 false')
                if (has(step, 'bands')) {
                  const shared = typeof step.bands === 'string'
                  if (shared && (!isObject(constants) || !isObject(constants[step.bands]))) error(join(path, 'bands'), 'const 裡沒有「' + step.bands + '」這張表')
                  else {
                    const { errors: wrong, warnings: odd } = bandProblems(shared ? constants[step.bands] : step.bands)
                    for (const message of wrong) error(join(path, 'bands'), message)
                    for (const message of odd) warn(join(path, 'bands'), message)
                  }
                }
                if (has(step, 'crit')) {
                  for (const message of parseCrit(step.crit).errors) error(join(path, 'crit'), message)
                  if (naturalOfTemplate(step.dice).natural === 'no') warn(join(path, 'crit'), '這個骰式沒有天然骰點（第一組骰子要剛好採用一顆），crit 不會有作用')
                }
                if (name(step.check, 'check')) {
                  if (otherNames.has(step.check)) error(join(path, 'check'), '檢定的名字「' + step.check + '」和同一階段的 ' + otherNames.get(step.check).type + ' 步驟重複')
                  defined.add(step.check)
                  checks.add(step.check)
                }
                break
              }
              case 'table':
                if (typeof step.from !== 'string' || !isObject(constants) || !isObject(constants[step.from])) error(join(path, 'from'), 'const 裡沒有「' + step.from + '」這張表')
                if (has(step, 'key')) use(join(path, 'key'), step.key, typeof step.key === 'number' ? 'any' : 'textOrNumber', ctx)
                if (has(step, 'default')) use(join(path, 'default'), step.default, 'any', ctx, { whole: true })
                if (name(step.table, 'table')) defined.add(step.table)
                break
              case 'collect': {
                if (has(step, 'from')) use(join(path, 'from'), step.from, 'any', ctx)
                const local = has(step, 'as') && name(step.as, 'as') ? [step.as] : []
                if (has(step, 'where')) use(join(path, 'where'), step.where, 'bool', { ...ctx, locals: [...ctx.locals, ...local] })
                if (has(step, 'max')) {
                  use(join(path, 'max'), step.max, 'number', ctx)
                  if (typeof step.max === 'number' && step.max > limits.collect) warn(join(path, 'max'), 'max ' + step.max + ' 超過目前的 collect 上限 ' + limits.collect + '，執行時取 ' + limits.collect)
                }
                if (name(step.collect, 'collect')) defined.add(step.collect)
                break
              }
              case 'pick': {
                const source = has(step, 'from') ? checkPickFrom(join(path, 'from'), step, ctx) : null
                const local = has(step, 'as') && name(step.as, 'as') ? [step.as] : []
                for (const key of ['where', 'weight']) {
                  if (!has(step, key)) continue
                  if (!has(step, 'as')) error(path, 'pick 寫了 ' + key + ' 就要寫 as，才讀得到每一項')
                  use(join(path, key), step[key], key === 'where' ? 'bool' : 'number', { ...ctx, locals: [...ctx.locals, ...local] })
                }
                if (source === 'weights' && has(step, 'weight')) error(join(path, 'weight'), '「' + step.from + '」的值已經是權重，不能再寫 weight')
                if (has(step, 'count')) {
                  use(join(path, 'count'), step.count, 'number', ctx)
                  if (typeof step.count === 'number' && !(Number.isInteger(step.count) && step.count >= 0)) error(join(path, 'count'), 'count 要是 0 以上的整數')
                  else if (typeof step.count === 'number' && step.count > limits.collect) warn(join(path, 'count'), 'count ' + step.count + ' 超過目前的上限 ' + limits.collect + '，執行時取 ' + limits.collect)
                }
                for (const key of ['allowRepeat', 'secret']) if (has(step, key) && typeof step[key] !== 'boolean') error(join(path, key), key + ' 要寫 true 或 false')
                if (step.allowRepeat === true && !has(step, 'count')) error(join(path, 'allowRepeat'), 'allowRepeat 要和 count 一起用')
                if (name(step.pick, 'pick')) defined.add(step.pick)
                break
              }
              case 'if':
                use(join(path, 'if'), step.if, 'bool', ctx)
                walk(step.then, join(path, 'then'), { ...ctx, depth: ctx.depth + 1 })
                if (has(step, 'else')) walk(step.else, join(path, 'else'), { ...ctx, depth: ctx.depth + 1 })
                break
              case 'switch':
                use(join(path, 'switch'), step.switch, 'any', ctx)
                if (!isObject(step.cases)) error(join(path, 'cases'), 'cases 必須是物件')
                else for (const [key, branch] of Object.entries(step.cases)) walk(branch, join(join(path, 'cases'), key), { ...ctx, depth: ctx.depth + 1 })
                if (has(step, 'default')) walk(step.default, join(path, 'default'), { ...ctx, depth: ctx.depth + 1 })
                break
              case 'repeat': {
                use(join(path, 'repeat'), step.repeat, 'number', ctx)
                const local = has(step, 'as') && name(step.as, 'as') ? [step.as] : []
                walk(step.do, join(path, 'do'), { ...ctx, loop: true, depth: ctx.depth + 1, locals: [...ctx.locals, ...local] })
                break
              }
              case 'for': {
                use(join(path, 'for'), step.for, 'any', ctx)
                const local = []
                if (has(step, 'as') && name(step.as, 'as')) local.push(step.as)
                if (has(step, 'index') && name(step.index, 'index')) local.push(step.index)
                walk(step.do, join(path, 'do'), { ...ctx, loop: true, depth: ctx.depth + 1, locals: [...ctx.locals, ...local] })
                break
              }
              case 'while':
                use(join(path, 'while'), step.while, 'bool', ctx)
                if (!(Number.isInteger(step.max) && step.max > 0)) error(join(path, 'max'), 'while 必須寫上限 max（正整數，只能寫字面值）')
                else if (step.max > limits.loop) warn(join(path, 'max'), 'max ' + step.max + ' 超過目前的迴圈上限 ' + limits.loop + '，執行時取 ' + limits.loop)
                walk(step.do, join(path, 'do'), { ...ctx, loop: true, depth: ctx.depth + 1 })
                break
              case 'break':
              case 'continue':
                if (step[type] !== true) error(join(path, type), type + ' 要寫成 { "' + type + '": true }')
                if (!ctx.loop) error(path, type + ' 只能出現在迴圈（repeat、for、while）裡')
                break
              case 'stop':
                if (step.stop !== true && typeof step.stop !== 'string') error(join(path, 'stop'), 'stop 要寫 true 或原因文字')
                break
              case 'event':
                use(join(path, 'event'), step.event, 'text', ctx)
                if (has(step, 'need')) checkEnumField(join(path, 'need'), step.need, NEEDS, ctx)
                if (has(step, 'tone')) checkEnumField(join(path, 'tone'), step.tone, TONES, ctx)
                if (has(step, 'group')) use(join(path, 'group'), step.group, 'text', ctx)
                break
              case 'change': {
                if (env.hasMvu === false) error(path, '這張卡沒有 MVU，不能用 change')
                const ops = CHANGE_OPS.filter(op => has(step, op))
                if (ops.length !== 1) error(path, ops.length ? '一個 change 只能有一種操作，這裡有 ' + ops.join('、') : 'change 要寫 set、add、push、put、remove 其中一個')
                const op = ops[0]
                checkChangeTarget(join(path, 'change'), step.change, ctx, { op, step })
                if (op === 'put' && !has(step, 'value')) error(path, 'put 必須寫 value')
                if (op !== 'put' && has(step, 'value')) error(join(path, 'value'), 'value 只用在 put')
                if (has(step, 'clamp')) {
                  if (op !== 'set' && op !== 'add') error(join(path, 'clamp'), 'clamp 只能用在 set、add')
                  if (!Array.isArray(step.clamp) || step.clamp.length !== 2 || !step.clamp.every(item => typeof item === 'number') || step.clamp[0] > step.clamp[1]) {
                    error(join(path, 'clamp'), 'clamp 要寫成 [最小, 最大]')
                  }
                }
                if (op === 'remove' && step.remove !== true) error(join(path, 'remove'), 'remove 要寫 true')
                for (const key of ['set', 'add', 'push', 'value']) if (has(step, key)) use(join(path, key), step[key], 'any', ctx, { whole: key !== 'add' })
                if (op === 'add' && typeof step.add !== 'number' && !(typeof step.add === 'string' && compiled.get(join(path, 'add')) && compiled.get(join(path, 'add')).kind === 'single')) {
                  error(join(path, 'add'), 'add 要寫數字或單獨一個 @{…}')
                }
                if (op === 'put') use(join(path, 'put'), step.put, 'text', ctx)
                break
              }
            }
          }
          /** pick 的 from：const 的名字，或單獨一個 @{…}。回傳 const 的表怎麼抽（weights／keys），其他是 null。 */
          function checkPickFrom(path, step, ctx) {
            const { from } = step
            if (typeof from !== 'string') { error(path, 'from 要寫 const 裡的名字，或單獨一個 @{…}；直接寫的清單、物件請放進 const'); return null }
            const known = value => value !== null && typeof value === 'object'
            if (!from.includes('@')) {
              const source = isObject(constants) && has(constants, from) ? constants[from] : undefined
              if (!known(source)) { error(path, source === undefined ? 'const 裡沒有「' + from + '」；變量和前面的結果要寫 @{…}' : 'const 的「' + from + '」不是清單或表，不能抽'); return null }
              if (!Object.keys(source).length) warn(path, '「' + from + '」是空的，永遠抽不到')
              if (Array.isArray(source)) return null
              const kind = tableKind(source)
              if (kind === 'mixed') error(path, '「' + from + '」有的值是數字、有的不是；當權重表用時每個值都要是數字')
              if (kind === 'weights') {
                const wrong = Object.keys(source).filter(key => !(source[key] >= 0))
                if (wrong.length) error(path, '「' + from + '」的權重不能是負數：' + wrong.join('、'))
                else if (!Object.values(source).some(value => value > 0)) warn(path, '「' + from + '」的權重都是 0，永遠抽不到')
              }
              return kind
            }
            const record = use(path, from, 'any', ctx)
            if (!record) return null
            if (record.compiled.kind !== 'single') { error(path, 'from 要寫 const 裡的名字，或單獨一個 @{…}'); return null }
            // 寫死的 const 路徑指到權重表：最上層的算錯；更裡面的沒有名字可寫，只警告
            const node = record.compiled.formula
            const segments = node.t === 'path' && node.base.t === 'name' && node.base.name === 'const' ? fixedSegments(node) : []
            if (!segments.length) return null
            const table = segments.reduce((value, key) => (value !== null && typeof value === 'object' && has(value, key) ? value[key] : null), constants)
            const weights = value => isObject(value) && Object.keys(value).length > 0 && tableKind(value) === 'weights'
            // 最後一段是變量（const.季節[mvu.季]）：裡面每一張都是權重表才警告
            const inner = segments.length === node.segs.length - 1 && node.segs[segments.length].k === 'index' && isObject(table) && Object.keys(table).length > 0 && Object.values(table).every(weights)
            if (!inner && (segments.length !== node.segs.length || !weights(table))) return null
            if (!inner && segments.length === 1) error(path, '這樣會抽到數字，不是名字；權重表請直接寫 "from": "' + segments[0] + '"')
            else warn(path, '這樣會抽到數字，不是名字；要照權重抽，from 寫 @{keys(這張表)}，再用 weight 讀每個名字的數字')
            return null
          }
          function checkEnumField(path, value, allowed, ctx) {
            if (typeof value === 'string' && !value.includes('@')) {
              if (!allowed.includes(value)) error(path, '只能是 ' + allowed.join('、'))
              return
            }
            const record = use(path, value, 'text', ctx)
            if (record && record.compiled.kind !== 'single') error(path, '只能寫字面值或單獨一個 @{…}')
          }
          function checkChangeTarget(path, target, ctx, how) {
            // whole：整條路徑都寫死；fixed 是開頭寫死的片段
            const note = (tree, plain) => {
              const fixed = fixedSegments(tree)
              changeTargets.push({ path, tree, fixed, whole: plain && fixed.length === (tree && tree.t === 'path' ? tree.segs.length : 0), ...how })
            }
            if (typeof target !== 'string' || !target.trim()) { error(path, 'change 要寫 MVU 路徑'); return }
            if (!target.includes('@')) {
              let tree
              try { tree = parseFormula(target) } catch (caught) { error(path, caught.message); return }
              const parts = staticPath(tree)
              if (!parts || (tree.t !== 'name' && tree.t !== 'path')) { error(path, 'change 的目標要是路徑；鍵名有空格或符號時寫成 mvu.背包[\'舊 鑰匙\'].數量'); return }
              if (sharedCalls(tree).length) error(path, '不加 @ 的路徑照字面，不能叫共用公式；要計算請寫 [@{…}]')
              if (parts[0] !== 'mvu') error(path, parts[0] === 'mvuStart' ? 'mvuStart 是唯讀的，change 不能寫' : 'change 的目標一律從 mvu 開始')
              if (tree.t === 'path' && tree.segs.some(seg => seg.k === 'all' || seg.k === 'keys' || seg.k === 'deep')) error(path, 'change 的目標不能有 [*]、$*、**（一次只改一個位置）')
              else if (parts[0] === 'mvu') { ownTarget(path, ownedSegments(tree)); note(tree, true) }
              return
            }
            if (/^\s*mvuStart\b/.test(target)) error(path, 'mvuStart 是唯讀的，change 不能寫')
            use(path, target, 'text', ctx)
            // 動態目標：歸屬取到動態部分之前（設計 §7.1「路徑歸屬」）
            // 只留 @ 前面寫完整的片段：「mvu.第@{n}章」的「第」不是完整的鍵
            // 「mvu.幹員@if(…).甲@end」的「幹員」是完整的：@if、@each 的內容從 . 或 [ 開始
            const before = target.slice(0, target.indexOf('@'))
            const prefix = dynamicStartsNewKey(target) ? before : before.replace(/(\[\s*'(?:[^'\\]|\\.)*|[.\[][^.[\]]*)$/, '')
            let parts = null
            let tree = null
            try { tree = parseFormula(prefix); parts = staticPath(tree) } catch (ignored) {}
            // 固定部分寫錯只警告：1.2.0 以前收下過，改到那一步的那一輪才會出錯（2.0 再改成載入錯誤）
            const wrong = message => { warn(path, message + '；改到這裡的那一輪會改成自然續寫'); ownTarget(path, []) }
            if (!parts || parts[0] !== 'mvu') note(null, false)
            if (tree && sharedCalls(tree).some(node => formulaTable.has(node.fn))) error(path, '不加 @ 的路徑照字面，不能叫共用公式；要計算請寫 [@{…}]')
            else if (tree && sharedCalls(tree).length) wrong('change 的目標裡沒有 ' + sharedCalls(tree)[0].fn + '() 這個函數')
            else if (parts && parts[0] === 'mvu') { ownTarget(path, ownedSegments(tree)); note(tree, false) }
            else if (!prefix.trim()) ownTarget(path, [])
            else if (!parts || parts[0] !== 'mvuStart') wrong(parts && tree.t !== 'bin' && (tree.t === 'name' || tree.t === 'path') ? 'change 的目標一律從 mvu 開始' : 'change 的目標「' + prefix.trim() + '」不是路徑；鍵名有空格或符號時寫成 mvu.背包[\'舊 鑰匙\'].數量')
          }
          // 歸屬取到清單那一層為止。[2] 是鍵還是清單位置要看初始變量；看不到時當成清單位置，停在上一層
          function ownedSegments(tree) {
            let node = env.initvar && env.initvar.kind === 'json' ? env.initvar.value : undefined
            const out = []
            for (const segment of fixedSegments(tree)) {
              if (Array.isArray(node) || (typeof segment === 'number' && !isObject(node))) break
              out.push(String(segment))
              node = isObject(node) ? node[segment] : undefined
            }
            return out
          }
          function ownTarget(path, segments) {
            if (!segments.length) { notices.push({ path, message: 'change 的目標從最上層就是動態的，推算不出歸屬，這個 change 改的路徑不會自動列入程序管的路徑（需要的話在 settle.program 補列）' }); return }
            if (!autoOwned.some(item => item.join('.') === segments.join('.'))) autoOwned.push(segments)
          }
          walk(stage.steps, join(stagePath, 'steps'), { loop: false, depth: 1, locals: [] })
        }

        // ---- 大綱、潤飾、參考資料、分卷 ----
        // 這些公式讀到的固定路徑，連叫到的共用公式一起看
        const pathsIn = formulas => {
          const out = []
          if (formulasSound) for (const formula of formulas) readPaths(formula, formulaTable, parts => out.push(parts))
          return out
        }
        const afterAll = { beforeStage: Infinity }
        if (has(raw, 'outline')) {
          if (!isObject(raw.outline)) error('outline', 'outline 必須是物件')
          else {
            for (const key of Object.keys(raw.outline)) if (key !== 'template') error(join('outline', key), 'outline 沒有「' + key + '」這個欄位')
            if (has(raw.outline, 'template')) {
              const record = field('outline.template', raw.outline.template, 'text', { allowMaterial: true })
              if (record) {
                checkRoots('outline.template', record.parts, { ...afterAll, events: true, locals: record.parts.locals })
                checkEmbeds('outline.template', record.parts.materials, ['events'])
                const mentionsInput = !formulasSound || pathsIn(record.parts.formulas).some(parts => parts[0] === 'sys' && parts[1] === 'input')
                if (!mentionsInput) warn('outline.template', '自訂大綱模板沒有引用 sys.input：有大綱時寫作請求不另放玩家輸入，寫作模型會不知道玩家做了什麼')
              }
            }
          }
        }
        if (has(raw, 'polish')) {
          if (!isObject(raw.polish)) error('polish', 'polish 必須是物件')
          else {
            for (const key of Object.keys(raw.polish)) if (!['enabled', 'context', 'guide', 'max', 'runWhenEmpty'].includes(key)) error(join('polish', key), 'polish 沒有「' + key + '」這個欄位')
            if (has(raw.polish, 'context')) checkMaterialUse('polish.context', raw.polish.context, afterAll)
            if (has(raw.polish, 'guide')) {
              const record = field('polish.guide', raw.polish.guide, 'text', { allowMaterial: true })
              if (record) { checkRoots('polish.guide', record.parts, { ...afterAll, locals: record.parts.locals }); checkEmbeds('polish.guide', record.parts.materials) }
            }
            if (has(raw.polish, 'max') && !(Number.isInteger(raw.polish.max) && raw.polish.max > 0)) error('polish.max', 'max 要寫正整數')
            if (has(raw.polish, 'runWhenEmpty') && typeof raw.polish.runWhenEmpty !== 'boolean') error('polish.runWhenEmpty', 'runWhenEmpty 要寫 true 或 false')
          }
        }
        if (has(raw, 'frontstage')) {
          if (!isObject(raw.frontstage)) error('frontstage', 'frontstage 要寫成物件 { "normal": [...], "fallback": [...] }，不能直接寫陣列')
          else {
            for (const key of Object.keys(raw.frontstage)) if (key !== 'normal' && key !== 'fallback') error(join('frontstage', key), 'frontstage 只有 normal 和 fallback')
            for (const key of ['normal', 'fallback']) if (has(raw.frontstage, key)) checkMaterialUse(join('frontstage', key), raw.frontstage[key], { ...afterAll, forFrontstage: true })
            if (Array.isArray(raw.frontstage.fallback)) {
              for (const name of raw.frontstage.fallback) {
                if (materialInfo.has(name) && materialInfo.get(name).from === 'stage') warn('frontstage.fallback', '「' + name + '」是 stage 材料：沒有大綱的輪次階段結果是空的，這份材料永遠空白')
              }
            }
            if (!has(raw.frontstage, 'fallback')) warn('frontstage', 'frontstage 沒有寫 fallback，fallback 輪會附完整變量快照' + snapshotSize(env) + '，建議自己挑選')
          }
        } else if (stages.length) warn('frontstage', '沒有寫 frontstage：正常輪只給召回的世界書，fallback 輪會附完整變量快照' + snapshotSize(env))
        if (has(raw, 'volumes')) {
          if (!isObject(raw.volumes)) error('volumes', 'volumes 必須是物件')
          else {
            for (const key of Object.keys(raw.volumes)) if (key !== 'breakWhen') error(join('volumes', key), 'volumes 沒有「' + key + '」這個欄位')
            if (has(raw.volumes, 'breakWhen')) {
              const record = field('volumes.breakWhen', raw.volumes.breakWhen, 'bool')
              if (record) checkRoots('volumes.breakWhen', record.parts, afterAll)
            }
          }
        }

        // provided：這個位置本來就有的名字（大綱模板的 events）
        function checkEmbeds(path, names, provided = []) {
          for (const name of names) {
            if (!materialInfo.has(name)) { error(path, '嵌入了不存在的材料「' + name + '」'); continue }
            const deps = materialDeps(name)
            for (const free of deps.free) if (!provided.includes(free)) error(path, '材料「' + name + '」用到「' + free + '」，這裡沒有這個名字')
            warnPlain(path, name, deps, provided)
          }
        }

        // ---- 隱藏屬性：note 引用了隱藏數值 ----
        if (Array.isArray(env.hiddenPaths) && env.hiddenPaths.length) {
          for (const [name, info] of materialInfo) {
            if (info.from !== 'note') continue
            for (const record of info.records) {
              const read = pathsIn(record.parts.formulas).filter(parts => parts[0] === 'mvu').map(parts => parts.slice(1).join('.'))
              for (const joined of new Set(read)) {
                const hit = env.hiddenPaths.find(hidden => joined === hidden || joined.startsWith(hidden + '.'))
                if (hit) warn(record.path, 'note「' + name + '」引用了隱藏數值 ' + hit + '，若它會交給寫作模型，請自己避免寫出數字')
              }
            }
          }
        }

        // ---- 叫共用公式的地方：公式存在、參數個數、沒有整個階段當參數 ----
        for (const { path, parts, plain } of fieldRecords) {
          if (plain) continue // checkMvuPaths 看過了
          parts.formulas.forEach((formula, index) => {
            const eachNames = parts.formulaLocals[index] || [] // @each 的名字可以和階段同名，指的是那一項
            const wholeStage = arg => {
              if (arg.t === 'cond') return wholeStage(arg.a) || wholeStage(arg.b)
              if (arg.t === 'bin' && ['??', '||', '&&'].includes(arg.op)) return (arg.op !== '&&' && wholeStage(arg.a)) || wholeStage(arg.b)
              const keys = arg.t === 'name' || (arg.t === 'path' && arg.segs.every(seg => seg.k === 'key')) ? staticPath(arg) : null
              if (!keys || eachNames.includes(keys[0])) return null
              return stageResults.has(keys[0] === 'prev' ? keys[1] : keys[0]) && keys.length === (keys[0] === 'prev' ? 2 : 1) ? keys.join('.') : null
            }
            for (const node of sharedCalls(formula)) {
              const problem = callProblem(node, formulaTable)
              if (problem) error(path, problem)
              for (const stage of node.args.map(wholeStage)) if (stage) error(path, '整個階段「' + stage + '」不能當參數，請傳裡面的結果，例如 ' + node.fn + '(' + stage + '.名字)')
            }
          })
        }
        // 這段文字是設定（玩家也能改），不屬於這張卡，讀不到共用公式
        const header = isObject(raw.texts) && isObject(raw.texts.judge) ? raw.texts.judge.questionsHeader : null
        if (typeof header === 'string') {
          const at = 'texts.judge.questionsHeader'
          try {
            const parts = templateParts(compileTemplate(header))
            const calls = parts.formulas.flatMap(sharedCalls)
            const unreadable = parts.formulas.some((formula, index) => [...formulaRoots(formula)].some(name => name !== 'sys' && !parts.formulaLocals[index].includes(name)))
            if (calls.some(node => formulaTable.has(node.fn))) error(at, 'texts 的文字不能叫共用公式')
            else if (calls.length) warn(at, '沒有 ' + calls[0].fn + '() 這個函數，會改用內建的標題')
            else if (unreadable || parts.materials.length) warn(at, '題目區標題只讀得到 sys（例如 @{sys.count}），會改用內建的標題')
          } catch (caught) { warn(at, caught.message + '；會改用內建的標題') }
        }

        // ---- settle：路徑歸屬（規格 §1.6）----
        const owned = { program: [], shared: [] }
        if (has(raw, 'settle')) {
          if (!isObject(raw.settle)) error('settle', 'settle 必須是物件 { "shared": [...], "program": [...] }')
          else {
            for (const key of Object.keys(raw.settle)) if (key !== 'shared' && key !== 'program') error(join('settle', key), 'settle 只有 shared 和 program')
            const seen = new Map()
            for (const owner of ['program', 'shared']) {
              if (!has(raw.settle, owner)) continue
              if (!Array.isArray(raw.settle[owner])) { error(join('settle', owner), owner + ' 要寫成路徑清單'); continue }
              raw.settle[owner].forEach((text, index) => {
                const at = join(join('settle', owner), index)
                if (env.hasMvu === false) { error(at, '這張卡沒有 MVU，不能寫 settle'); return }
                if (typeof text !== 'string' || !text.trim()) { error(at, '要寫 MVU 路徑文字，例如 "阿青.心情"'); return }
                if (/^\s*mvu(Start)?\b/.test(text)) { error(at, 'settle 的路徑不用寫 mvu. 開頭，直接寫 "' + text.replace(/^\s*mvu(Start)?\.?/, '') + '"'); return }
                if (text.includes('@')) { error(at, 'settle 的路徑只能寫固定的路徑，不能用 @'); return }
                let tree = null
                try { tree = parseFormula('mvu.' + text.trim()) } catch (caught) { error(at, '「' + text + '」不是合法的路徑'); return }
                const parts = staticPath(tree)
                if (!parts || tree.t !== 'path' || tree.segs.some(seg => seg.k !== 'key')) { error(at, '「' + text + '」只能用 . 接物件的鍵，不能有 [ ]、[*]、$*、**'); return }
                const segments = parts.slice(1)
                const id = segments.join('.')
                if (seen.has(id)) {
                  if (seen.get(id) !== owner) error(at, '「' + id + '」同時列在 program 和 shared')
                  else warn(at, '「' + id + '」重複列了兩次')
                  return
                }
                seen.set(id, owner)
                owned[owner].push(segments)
                if (env.initvar && env.initvar.kind === 'json' && probePath(env.initvar.value, segments) === 'missing') warn(at, '初始變量裡找不到「' + id + '」')
              })
            }
          }
        }
        ownership = resolveOwnership({ auto: autoOwned, program: owned.program, shared: owned.shared })
        owned.shared.forEach(segments => {
          const touched = autoOwned.some(item => covers(item, segments) || covers(segments, item))
          if (!touched) warn('settle.shared', '「' + segments.join('.') + '」沒有 change 會改到，列成 shared 和交給書記一樣')
        })

        // ---- 試算：卡片初始變量 ----
        if (env.initvar && env.initvar.kind === 'unparsed') {
          notices.push({ path: '', message: '卡片的初始變量（<initvar>）有一部分讀不懂：不是 JSON，也不是支援的 YAML 寫法，或含有 EJS。路徑和「能不能新增」這次不檢查' })
        } else if (env.initvar && env.initvar.kind === 'json') {
          for (const [name, material] of Object.entries(isObject(materials) ? materials : {})) {
            if (!isObject(material) || material.from !== 'mvu' || !Array.isArray(material.paths)) continue
            material.paths.forEach((text, index) => {
              if (typeof text !== 'string' || text.includes('@') || text === 'mvu') return
              try {
                const tree = parseFormula(text)
                if (probePath(env.initvar.value, fixedSegments(tree)) === 'open') return
                const value = evaluate(tree, createScope({ mvu: env.initvar.value }))
                if (value === null || (Array.isArray(value) && !value.length)) warn(join(join('materials.' + name, 'paths'), index), '初始變量裡找不到「' + text + '」')
              } catch (ignored) {}
            })
          }
          // change 的目標和所有公式、@{…} 裡寫死的 mvu 路徑（規格 §7「試算」）
          const reported = new Set()
          const probe = (path, node) => {
            const parts = staticPath(node)
            if (!parts || (parts[0] !== 'mvu' && parts[0] !== 'mvuStart')) return
            const segments = fixedSegments(node)
            if (!segments.length || probePath(env.initvar.value, segments) !== 'missing') return
            let holder = env.initvar.value
            const text = formatPath([parts[0], ...segments.map(segment => {
              const key = keyFor(holder, segment)
              holder = holder !== null && typeof holder === 'object' ? holder[key] : undefined
              return key
            })])
            if (reported.has(path + '\n' + text)) return
            reported.add(path + '\n' + text)
            warn(path, '初始變量裡找不到「' + text + '」')
          }
          for (const item of changeTargets) if (item.tree) probe(item.path, item.tree)
          // push、put、remove 只能用在標了可擴展的地方（規格 §5.4）；不標的話玩到那一步才出錯。只查寫死、初始變量裡已經有的位置，看不準的不提醒
          const mvuRules = buildMvuRules(env.initvar)
          const literalKey = step => (typeof step.put === 'number' || typeof step.put === 'boolean' ? String(step.put) : typeof step.put === 'string' && !step.put.includes('@') ? step.put : null)
          const own = (node, key) => node !== null && typeof node === 'object' && Object.prototype.hasOwnProperty.call(node, key)
          const starts = (long, short) => short.length <= long.length && short.every((key, index) => String(key) === String(long[index]))
          // set、put 會把整個位置換掉，連同可擴展標記：可能換掉這個容器的，就看不準
          const replaces = changeTargets.filter(item => item.op === 'set' || item.op === 'put').map(({ fixed, whole, op, step }) => {
            const key = whole && op === 'put' ? literalKey(step) : null
            // @if、@each 開頭的動態部分可能是空的，目標就剛好是寫死的那一段
            return { at: key === null ? fixed : [...fixed, key], exact: op === 'set' ? whole || /@(if|each)\b/.test(String(step.change)) : key !== null }
          })
          for (const { path, fixed, whole, op, step } of changeTargets) {
            if (!whole || !['push', 'put', 'remove'].includes(op) || (op === 'remove' && !fixed.length)) continue
            const at = op === 'remove' ? fixed.slice(0, -1) : fixed
            let container = env.initvar.value
            let sure = true
            at.forEach((key, index) => {
              // 可擴展清單的位置會變（標記開局時拿掉、項目會增減）
              if (Array.isArray(container) && isExtensible(mvuRules, at.slice(0, index), container)) sure = false
              container = own(container, key) ? container[key] : undefined
            })
            if (!sure || replaces.some(item => (item.exact ? item.at.length <= at.length : item.at.length < at.length) && starts(at, item.at))) continue
            if (op === 'push' ? !Array.isArray(container) : op === 'put' ? !isObject(container) : !Array.isArray(container) && !isObject(container)) continue
            if (op === 'put' && (literalKey(step) === null || own(container, literalKey(step)))) continue
            if (isExtensible(mvuRules, at, container)) continue
            warn(path, '「' + formatPath(['mvu', ...at]) + '」在初始變量裡沒有標可擴展，玩到這一步會出錯，那一輪改成自然續寫。'
              + (Array.isArray(container) ? '請在這個清單裡加一項 "$__META_EXTENSIBLE__$"' : '請在這個物件裡加 "$meta": { "extensible": true }'))
          }
          for (const { path, parts } of fieldRecords) for (const formula of parts.formulas) walkFormula(formula, node => { if (node.t === 'path') probe(path, node) })
        }

        // ---- 程序和書記同時管同一個變量（要有卡片的世界書才查得到）----
        const entries = Array.isArray(env.entries) ? env.entries.filter(entry => entry && typeof entry.title === 'string' && typeof entry.content === 'string') : null
        for (const entry of entries || []) {
          if (entry.enabled === false || !/^\s*\[mvu_update\]/i.test(entry.title)) continue
          const hits = programPathsIn(entry.content, ownership, env.initvar && env.initvar.kind === 'json' ? env.initvar.value : null).map(segments => '「' + segments.join('.') + '」')
          if (hits.length) warn('', '世界書「' + entry.title + '」寫了 ' + hits.join('、') + ' 的更新規則，但這些變量由程序的 change 管，書記改了也會被改回：請刪掉那幾條（要兩邊都能改就列進 settle.shared；只是寫明不要更新的可以不管）')
        }

        // ---- 沒用到的 const、共用公式（有錯誤時公式可能沒讀完，不查）----
        const bookFormulas = errors.length ? null : judgeEntryFormulas({ materials, entries, partial: env.entriesPartial === true })
        if (bookFormulas && formulaTable.size) {
          const own = new Set(formulaRecords.map(item => item.record.parts))
          const { names } = withCalled([...fieldRecords.filter(record => !own.has(record.parts)).flatMap(record => record.parts.formulas), ...bookFormulas], formulaTable)
          for (const { name, key } of formulaTable.values()) if (!names.has(name)) warn(join('formulas', key), '沒有任何地方用到「' + name + '()」')
        }
        if (bookFormulas && isObject(constants)) {
          const used = usedConstants({ formulas: [...fieldRecords.flatMap(record => record.parts.formulas), ...bookFormulas], stages })
          if (used) for (const name of Object.keys(constants)) if (!used.has(name)) warn('const.' + name, '沒有任何地方用到「' + name + '」')
        }

        return result()
      }

      /** 第一個 @ 部分是 @if／@each，而且不管走哪一支，接下去都是 . 或 [（前面的鍵名已經寫完）。 */
      function dynamicStartsNewKey(target) {
        let nodes
        try { nodes = compileTemplate(target).nodes } catch (ignored) { return false }
        const at = (nodes || []).findIndex(node => node.type !== 'text')
        if (at < 0 || !['if', 'each'].includes(nodes[at].type)) return false
        const starts = list => {
          const [first, ...rest] = list
          if (!first) return true
          if (first.type === 'text') return first.value ? /^[.[]/.test(first.value) : starts(rest)
          if (first.type === 'if') return [...first.branches.map(branch => branch.body), first.otherwise || []].every(body => starts([...body, ...rest]))
          if (first.type === 'each') return starts([...first.body, ...rest]) && starts(rest)
          return false
        }
        return starts(nodes.slice(at))
      }

      /** 卡內世界書 → [{ title, content, enabled }]，給 loadDeclaration 的 env.entries。 */
      function cardEntries(card) {
        const list = card && card.character_book && card.character_book.entries
        return (Array.isArray(list) ? list : isObject(list) ? Object.values(list) : []).filter(isObject).map(entry => ({
          title: String(entry.comment || entry.name || '').trim(),
          content: typeof entry.content === 'string' ? entry.content : '',
          enabled: entry.enabled !== false && entry.disable !== true,
        }))
      }

      /**
       * 更新規則的文字裡寫到了哪些程序管的路徑。root 是初始變量（沒有就是 null），用來分辨外層的鍵是變量還是「變量更新規則:」這種標題。
       * - 寫成一串：阿青.信任、/阿青/信任、阿青['信任']，前面可以加 stat_data.、mvu.；要從最上層寫起，敵人.阿青.信任 不算 阿青.信任。
       *   只有一層的路徑（體力）要寫成 /體力、stat_data.體力、體力.目前、('體力' 其中一種，或下面的鍵；單獨提到不算。
       * - 寫成縮排的鍵：「阿青:」底下縮排的「信任: …」；鍵名前後的 - * 編號、粗體、引號和後面的括號說明會去掉。只看最裡層的鍵。
       *   沒有冒號的「- 阿青」「## 阿青」，在初始變量裡找得到這個名字時也當成上層。
       * - settle.shared 列的路徑不算。
       */
      function programPathsIn(text, ownership, root = null) {
        const hits = new Set()
        for (const segments of ownership.program) if (stringMention(text, segments, (ownership.except || []).filter(item => covers(segments, item)))) hits.add(segments)

        const check = path => {
          let from = path[0] === 'stat_data' || path[0] === 'mvu' ? 1 : 0
          const known = name => isObject(root) && has(root, name)
          // 有初始變量：略過外層不是變量的標題；沒有就每一層都試
          const starts = isObject(root) ? [path.findIndex((name, index) => index >= from && known(name))].filter(index => index >= 0) : path.map((_, index) => index).slice(from)
          for (const start of starts) {
            const mentioned = path.slice(start)
            if (ownerOf(ownership, mentioned) === 'program') for (const segments of ownership.program) if (covers(segments, mentioned)) hits.add(segments)
          }
        }
        // 初始變量裡有沒有這條路徑（外層可以有不是變量的標題）
        const isVariable = path => isObject(root) && path.some((_, from) => {
          let node = root
          return path.slice(from).every(name => {
            if (!isObject(node) || !has(node, name)) return false
            node = node[name]
            return true
          })
        })
        const stack = [] // 目前這一行和上層的鍵：{ indent, names }
        let open = false // 最後一個鍵還沒檢查（要先知道它底下有沒有更裡層的鍵）
        const leaf = () => { if (open) check(stack.flatMap(item => item.names)); open = false }
        for (const line of text.split(/\r?\n/)) {
          const colon = line.search(/[:：]/)
          let rest = colon < 0 ? line.trimEnd() : line.slice(0, colon)
          const heading = /^\s*(#{1,6})\s+/.exec(rest)
          if (heading) rest = rest.slice(heading[0].length)
          const width = rest.length
          rest = rest.trimStart()
          for (let marker; (marker = /^(?:[-+]|\*(?!\*)|\d+[.)、])\s*/.exec(rest));) rest = rest.slice(marker[0].length)
          // 標題比所有內文都外層，# 越少越外層
          const indent = heading ? heading[1].length - 10 : width - rest.length
          const names = rest.replace(/^[\s*_`'"「/]+/, '').replace(/(.)[（(].*$/, '$1').replace(/[\s*_`'"」]+$/, '').split(/[./[\]'"]+/).map(name => name.trim()).filter(Boolean)
          if (!names.length) continue
          const upper = stack.filter(item => item.indent < indent).flatMap(item => item.names)
          if (colon < 0 && !(names.length === 1 && isVariable([...upper, ...names]))) continue
          if (stack.length && stack[stack.length - 1].indent >= indent) leaf()
          while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop()
          stack.push({ indent, names })
          open = colon >= 0 || !!heading // 「- 阿青」後面沒有更裡層的鍵時只是提到名字，不算寫了規則
        }
        leaf()
        return ownership.program.filter(segments => hits.has(segments))
      }

      const WORD = '\\p{L}\\p{N}_'
      const SEP = '[\'"\\]]*[./\\[][\'"]*'
      function stringMention(text, segments, excepts) {
        const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const names = list => list.map(escape).join(SEP)
        const end = '(?![' + WORD + '])'
        const skip = excepts.map(item => '(?!' + SEP + names(item.slice(segments.length)) + end + ')').join('')
        const start = '(?<![' + WORD + './\\[\\]\'"])'
        const root = '(?:stat_data|mvu)' + SEP
        const forms = segments.length > 1
          ? [start + '\\[?[\'"]?/?(?:' + root + ')?' + names(segments) + end + skip]
          : [
              start + '\\[?[\'"]?/?' + root + names(segments) + end + skip,
              start + '[\'"]?/' + names(segments) + end + skip,
              start + '\\[?[\'"]?' + names(segments) + '(?=[\'"\\]]*[.\\[][\'"]*[' + WORD + '])' + skip,
              '\\(\\s*[\'"]' + names(segments) + '[\'"]',
            ]
        return new RegExp(forms.join('|'), 'u').test(text)
      }

      /** 用到的 const 名字；有地方看不出用了哪個（const[…]）就回傳 null，不查。 */
      function usedConstants({ formulas, stages }) {
        const used = new Set()
        let unknown = false
        const read = formula => walkFormula(formula, node => {
          if (node.t === 'path' && node.base.t === 'name' && node.base.name === 'const') {
            const seg = node.segs[0]
            if (seg.k === 'key') used.add(seg.name)
            else if (seg.k === 'index' && seg.expr.t === 'lit') used.add(String(seg.expr.v))
            else unknown = true
          }
        })
        // 整個 const 拿去用（例如 find(const, …)）：名字節點比路徑節點多
        const whole = formula => {
          let names = 0, paths = 0
          walkFormula(formula, node => {
            if (node.t === 'name' && node.name === 'const') names += 1
            if (node.t === 'path' && node.base.t === 'name' && node.base.name === 'const') paths += 1
          })
          return names > paths
        }
        const scan = formula => { read(formula); if (whole(formula)) unknown = true }
        formulas.forEach(scan)
        const walk = steps => {
          for (const step of Array.isArray(steps) ? steps : []) {
            if (!isObject(step)) continue
            if ((has(step, 'table') || has(step, 'pick')) && typeof step.from === 'string') used.add(step.from)
            if (has(step, 'check') && typeof step.bands === 'string') used.add(step.bands)
            for (const key of ['then', 'else', 'do', 'default']) walk(step[key])
            if (isObject(step.cases)) Object.values(step.cases).forEach(walk)
          }
        }
        for (const stage of stages) if (isObject(stage)) walk(stage.steps)
        return unknown ? null : used
      }

      /** [裁定] 世界書條目裡的公式（也能寫 @{const.…}、叫共用公式）；有條目看不到或寫錯就回傳 null。 */
      function judgeEntryFormulas({ materials, entries, partial }) {
        const out = []
        const books = Object.values(isObject(materials) ? materials : {}).filter(item => isObject(item) && item.from === 'worldbook')
        if (books.length && !entries) return null
        // 遊戲中只看得到卡內世界書：照關鍵詞或動態標題找的材料，可能用到外掛世界書的條目
        if (partial && books.some(item => !Array.isArray(item.titles) || item.titles.some(title => typeof title !== 'string' || title.includes('@')))) return null
        if (entries) {
          const titles = new Set(entries.map(entry => entry.title))
          if (books.some(item => Array.isArray(item.titles) && item.titles.some(title => typeof title === 'string' && !title.includes('@') && !titles.has(title)))) return null
          for (const entry of entries) {
            if (!entry.title.startsWith('[裁定]')) continue
            try { out.push(...templateParts(compileTemplate(entry.content)).formulas) } catch (ignored) { return null }
          }
        }
        return out
      }

      /** 路徑節點根名之後寫死的片段：.鍵、['鍵']、[0]；遇到要計算的部分就停。 */
      function fixedSegments(node) {
        const out = []
        for (const seg of (node && node.t === 'path' && node.segs) || []) {
          if (seg.k === 'key') out.push(seg.name)
          else if (seg.k === 'index' && seg.expr.t === 'lit' && (typeof seg.expr.v === 'string' || Number.isInteger(seg.expr.v))) out.push(seg.expr.v)
          else break
        }
        return out
      }

      /**
       * 初始變量裡有沒有這條路徑：ok、missing、open。
       * open＝經過可新增項目的容器（$meta.extensible、$__META_EXTENSIBLE__$）、清單的位置，或原本是空值：之後才會有，不算找不到。
       */
      function probePath(root, segments) {
        let node = root
        for (const segment of segments) {
          if (node === null || node === undefined) return 'open'
          if (Array.isArray(node)) return node.includes('$__META_EXTENSIBLE__$') || /^\d+$/.test(String(segment)) ? 'open' : 'missing'
          if (typeof node !== 'object') return 'missing'
          if (isObject(node.$meta) && node.$meta.extensible === true) return 'open'
          if (!Object.prototype.hasOwnProperty.call(node, segment)) return 'missing'
          node = node[segment]
        }
        return 'ok'
      }

      function snapshotSize(env) {
        if (env.initvar && env.initvar.kind === 'json') {
          const size = JSON.stringify(env.initvar.value).length
          return '（約 ' + size.toLocaleString('en-US') + ' 字）'
        }
        return ''
      }

      function checkTitles(path, titles, env, warn) {
        titles.forEach((title, index) => {
          if (typeof title !== 'string' || title.includes('@')) return
          if (!title.startsWith('[裁定]')) warn(join(path, index), '「' + title + '」沒有 [裁定] 開頭，不會被當成候選條目')
          if (Array.isArray(env.worldbook) && !env.worldbook.some(entry => entry.title === title)) warn(join(path, index), '世界書裡找不到「' + title + '」')
        })
      }

      /**
       * 不加 @ 的方括號裡要計算的公式（規格 §3.5「不加 @ 就照字面」）：mvu.隊[阿青]、mvu.a[const.k]。
       * 固定寫法 [0]、['名字']、[*] 不算；沒有 @ 的路徑直接看解析好的樹。
       */
      function plainIndexes(tree) {
        return tree.t === 'path' ? tree.segs.filter(seg => seg.k === 'index' && seg.expr.t !== 'lit').map(seg => seg.expr) : []
      }

      /** 有 @ 的路徑：自己掃方括號。引號裡的 [ ] 是鍵名；引號外夾了 @ 的括號（[@{n}]、[第@{n}章]）不算。
       * 括號開到一半遇到 @if、@each 的分界就不再往下看：各分支接起來不是真的文字，寧可少提醒也不誤報。 */
      function plainBrackets(nodes) {
        const HOLE = '\u0000'
        const EDGE = '\u0001'
        const flat = list => (list || []).map(node => {
          if (node.type === 'text') return node.value
          if (node.type === 'nl') return '\n'
          if (node.type === 'if') return EDGE + [...node.branches.map(branch => flat(branch.body)), flat(node.otherwise)].join(EDGE) + EDGE
          if (node.type === 'each') return EDGE + flat(node.body) + EDGE
          return HOLE
        }).join('')
        const text = flat(nodes)
        const out = []
        let depth = 0
        let start = 0
        let quoted = false
        let mixed = false
        for (let index = 0; index < text.length; index++) {
          const char = text[index]
          if (char === EDGE) {
            if (depth) return out
          } else if (quoted) {
            if (char === '\\') index++
            else if (char === "'") quoted = false
          } else if (char === '[') {
            if (!depth++) { start = index + 1; mixed = false }
          } else if (!depth) continue
          else if (char === "'") quoted = true
          else if (char === HOLE) mixed = true
          else if (char === ']' && !--depth && !mixed) {
            const inner = text.slice(start, index)
            if (inner.trim() === '*') continue
            try {
              const tree = parseFormula(inner)
              if (tree.t !== 'lit') out.push(tree)
            } catch (ignored) {}
          }
        }
        return out
      }

      function checkMvuPaths(path, paths, { error, warn, field, mark, markPlain, name, formulas }) {
        if (typeof paths === 'string') {
          mark(field(path, paths, 'list', { material: name }))
          return
        }
        if (!Array.isArray(paths) || !paths.length) { error(path, 'paths 要寫路徑清單'); return }
        paths.forEach((text, index) => {
          const at = join(path, index)
          if (typeof text !== 'string') { error(at, '路徑要是文字'); return }
          const plain = trees => {
            if (!trees.length) return
            // 這張卡自己的共用公式才報錯；其他沒有的函數名，舊版收下過（有 @ 的路徑），只警告
            const calls = trees.flatMap(sharedCalls)
            if (calls.some(node => formulas.has(node.fn)) || (calls.length && !text.includes('@'))) { error(at, '不加 @ 的方括號照字面，不能叫共用公式；要計算請寫 [@{…}]'); return }
            for (const node of calls) warn(at, '沒有 ' + node.fn + '() 這個函數，讀到這條路徑的那一輪會改成自然續寫')
            warn(at, '方括號裡沒有加 @：固定的鍵請寫 [\'名字\'] 或 .名字，要計算請寫 [@{…}]')
            markPlain(at, trees)
          }
          if (text.includes('@')) {
            const record = field(at, text, 'text', { material: name })
            mark(record)
            if (record) plain(plainBrackets(record.compiled.nodes))
            return
          }
          try {
            const tree = parseFormula(text)
            const parts = staticPath(tree)
            if (!parts || (tree.t !== 'name' && tree.t !== 'path')) error(at, '要寫路徑，例如 mvu.阿青.好感')
            else if (parts[0] !== 'mvu') error(at, 'mvu 材料的路徑一律從 mvu 開始')
            else plain(plainIndexes(tree))
          } catch (caught) {
            error(at, caught.message)
          }
        })
      }

      function checkConstTables(constants, warn) {
        for (const [name, table] of Object.entries(constants)) {
          if (!isObject(table)) continue
          const ranges = []
          for (const key of Object.keys(table)) {
            const range = parseRangeKey(key)
            if (range) ranges.push({ key, ...range })
          }
          for (let i = 0; i < ranges.length; i++) {
            for (let j = i + 1; j < ranges.length; j++) {
              if (ranges[i].low <= ranges[j].high && ranges[j].low <= ranges[i].high) {
                warn('const.' + name, '範圍鍵「' + ranges[i].key + '」和「' + ranges[j].key + '」重疊，查表時取前面那個')
              }
            }
          }
        }
      }

      /** 步驟（含分支、迴圈裡的）存下的結果名字 → { type }。 */
      function collectResultNames(steps, names, types = RESULT_STEPS) {
        if (!Array.isArray(steps)) return
        for (const step of steps) {
          if (!isObject(step)) continue
          for (const type of types) if (has(step, type) && typeof step[type] === 'string') names.set(step[type], { type })
          for (const key of ['then', 'else', 'do', 'default']) if (Array.isArray(step[key])) collectResultNames(step[key], names, types)
          if (isObject(step.cases)) for (const branch of Object.values(step.cases)) collectResultNames(branch, names, types)
        }
      }

      function findCycles(materialInfo) {
        const cycles = []
        const state = new Map()
        const visit = (name, chain) => {
          if (state.get(name) === 'done') return
          if (state.get(name) === 'visiting') {
            cycles.push([...chain.slice(chain.indexOf(name)), name])
            return
          }
          state.set(name, 'visiting')
          const info = materialInfo.get(name)
          for (const target of info ? info.embeds : []) if (materialInfo.has(target)) visit(target, [...chain, name])
          state.set(name, 'done')
        }
        for (const name of materialInfo.keys()) visit(name, [])
        return cycles
      }

      /** 啟用中的 [裁定] 條目（規格 §2.3 第 2 條）。 */
      function activeJudgeEntries(worldbook) {
        return (Array.isArray(worldbook) ? worldbook : []).filter(entry => entry && typeof entry.title === 'string' && entry.title.startsWith('[裁定]') && entry.enabled)
      }

      const FENCE = /^\s*```[^\n]*\r?\n([\s\S]*?)\r?\n```\s*$/

      /** 一個來源的文字 → 物件；讀不懂、不是物件、含 EJS 都回傳 null。比照宿主先去掉程式碼框和多包的一層 <initvar>。 */
      function parseInitvar(source) {
        let text = String(source).trim().replace(FENCE, '$1').trim()
        const tagged = /^\s*<initvar\b[^>]*>([\s\S]*?)<\/initvar>\s*$/i.exec(text)
        if (tagged) text = tagged[1].trim()
        text = text.replace(FENCE, '$1').trim()
        if (!text) return {}
        if (text.includes('<%')) return null
        let value
        try { value = JSON.parse(text) } catch (ignored) {
          try { value = parseYaml(text) } catch (error) { return null }
        }
        return isObject(value) ? value : null
      }

      /**
       * 卡片的初始變量（規格 §7「試算」），讀法和宿主 mvu-limits.js 的 initialValues 一致：
       * 第一個開場白有 <initvar> 就只用它；沒有才讀標題以 [initvar] 開頭的每一條世界書，最上層的鍵後面的蓋前面的。內容是 JSON 或 YAML。
       * 回傳 { kind: 'json', value }（已解析好的物件，不管原本是哪一種寫法）；
       * 有來源讀不懂時回傳 { kind: 'unparsed', value }，value 是讀得懂的那幾條（宿主也會照用），可能是空物件；完全沒有來源回傳 null。
       */
      function readInitvar(card) {
        const block = /<initvar>([\s\S]*?)<\/initvar>/i.exec(card && typeof card.first_mes === 'string' ? card.first_mes : '')
        const sources = block ? [block[1]] : []
        const entries = card && card.character_book && Array.isArray(card.character_book.entries) ? card.character_book.entries : []
        if (!block) {
          for (const entry of entries) {
            if (entry && /^\s*\[initvar\]/i.test(String(entry.comment || entry.name || '')) && typeof entry.content === 'string') sources.push(entry.content)
          }
        }
        if (!sources.length) return null
        let value = {}
        let unread = 0
        for (const source of sources) {
          const parsed = parseInitvar(source)
          if (parsed) value = { ...value, ...parsed }
          else unread++
        }
        return { kind: unread ? 'unparsed' : 'json', value }
      }

      function declarationError(result) {
        const first = result.errors[0]
        return new PjError('PJ_RULE_LOAD_FAILED', '裁定聲明有錯：' + (first ? (first.path ? first.path + '：' : '') + first.message : ''), { detail: { errors: result.errors.slice(0, 20) } })
      }

      return { FORMAT, SUPPORTED_VERSION, TOP_KEYS, SOURCES, COMMON_MATERIAL_KEYS, JUDGMENT_TYPES, JUDGMENT_KEYS, NEEDS, TONES, STEP_TYPES, loadDeclaration, cardEntries, programPathsIn, collectResultNames, activeJudgeEntries, readInitvar, declarationError }
    })()
    // ---- lib/core/json-locate.js ----
    const __m_lib_core_json_locate = (() => {
      // 規則編輯器用的 JSON 解析（介面.md §8.4.1、§8.4.2）：除了值，還記下每個節點在原文的位置。
      // - 路徑寫法和載入檢查一樣：物件的鍵用「.」接，陣列用 [i]，例如 stages[1].steps[3].change；最上層是 ''。
      // - 語法錯誤回傳中文說明和行、欄（都從 1 開始）。
      // - 值另外用 JSON.parse 取，保證和宿主、載入檢查讀到的一樣。

      const ESCAPES = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }

      function childPath(parent, key, isIndex) {
        if (isIndex) return parent + '[' + key + ']'
        return parent ? parent + '.' + key : String(key)
      }

      /**
       * 解析原文。回傳：
       * - ok：true 時 value 是解析結果、root 是節點樹、nodes 是 路徑 → 節點
       * - ok：false 時 error 是 { message, line, col, offset }
       * 節點：{ path, key, kind（object／array／string／number／boolean／null）, start, end, line, endLine, children? }，
       * start、end 是原文的字元位置（end 不含）。
       */
      function locateJson(text) {
        const source = typeof text === 'string' ? text : ''
        const lineStarts = [0]
        for (let index = 0; index < source.length; index++) if (source[index] === '\n') lineStarts.push(index + 1)
        const lineOf = offset => {
          let low = 0
          let high = lineStarts.length - 1
          while (low < high) {
            const mid = (low + high + 1) >> 1
            if (lineStarts[mid] <= offset) low = mid
            else high = mid - 1
          }
          return low + 1
        }
        const nodes = new Map()
        let pos = 0

        class Fail extends Error {}
        const fail = (message, at = pos) => {
          const line = lineOf(at)
          const error = new Fail(message)
          error.info = { message, line, col: at - lineStarts[line - 1] + 1, offset: at }
          throw error
        }
        const space = () => { while (pos < source.length && ' \t\n\r'.includes(source[pos])) pos++ }
        const describe = () => (pos >= source.length ? '原文結束' : '「' + source[pos] + '」')

        function parseString() {
          const start = pos
          pos++
          let out = ''
          while (pos < source.length) {
            const char = source[pos]
            if (char === '"') { pos++; return { value: out, start } }
            if (char === '\n') fail('字串沒有結尾的引號', start)
            if (char === '\\') {
              const next = source[pos + 1]
              if (next === 'u') {
                const hex = source.slice(pos + 2, pos + 6)
                if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail('\\u 後面要接 4 個十六進位數字')
                out += String.fromCharCode(parseInt(hex, 16))
                pos += 6
                continue
              }
              if (!Object.prototype.hasOwnProperty.call(ESCAPES, next)) fail('不認得的跳脫字元「\\' + (next || '') + '」')
              out += ESCAPES[next]
              pos += 2
              continue
            }
            if (char < ' ') fail('字串裡不能直接放控制字元（換行請寫 \\n）')
            out += char
            pos++
          }
          fail('字串沒有結尾的引號', start)
        }

        function node(path, key, kind, start) {
          const item = { path, key, kind, start, end: pos, line: lineOf(start), endLine: lineOf(Math.max(start, pos - 1)) }
          nodes.set(path, item)
          return item
        }

        function parseValue(path, key) {
          space()
          const start = pos
          const char = source[pos]
          if (char === '{') {
            pos++
            const children = []
            const seen = new Set()
            space()
            if (source[pos] === '}') { pos++; return Object.assign(node(path, key, 'object', start), { children }) }
            for (;;) {
              space()
              if (source[pos] !== '"') fail(source[pos] === '}' ? '最後一項後面不能有逗號' : '這裡要放用雙引號包住的鍵名，看到的是' + describe())
              const { value: name, start: keyStart } = parseString()
              if (seen.has(name)) fail('鍵名「' + name + '」重複了', keyStart)
              seen.add(name)
              space()
              if (source[pos] !== ':') fail('鍵名後面要接冒號「:」，看到的是' + describe())
              pos++
              children.push(parseValue(childPath(path, name, false), name))
              space()
              if (source[pos] === ',') { pos++; continue }
              if (source[pos] === '}') { pos++; break }
              fail('這裡少了逗號或「}」，看到的是' + describe())
            }
            return Object.assign(node(path, key, 'object', start), { children })
          }
          if (char === '[') {
            pos++
            const children = []
            space()
            if (source[pos] === ']') { pos++; return Object.assign(node(path, key, 'array', start), { children }) }
            for (;;) {
              space()
              if (source[pos] === ']') fail('最後一項後面不能有逗號')
              children.push(parseValue(childPath(path, children.length, true), children.length))
              space()
              if (source[pos] === ',') { pos++; continue }
              if (source[pos] === ']') { pos++; break }
              fail('這裡少了逗號或「]」，看到的是' + describe())
            }
            return Object.assign(node(path, key, 'array', start), { children })
          }
          if (char === '"') { parseString(); return node(path, key, 'string', start) }
          const number = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(source.slice(pos, pos + 64))
          if (number && number[0]) { pos += number[0].length; return node(path, key, 'number', start) }
          for (const [word, kind] of [['true', 'boolean'], ['false', 'boolean'], ['null', 'null']]) {
            if (source.startsWith(word, pos)) { pos += word.length; return node(path, key, kind, start) }
          }
          if (char === "'") fail('字串要用雙引號，不能用單引號')
          fail(pos >= source.length ? '原文在這裡就結束了，還少一個值' : '這裡要放一個值，看到的是' + describe())
        }

        try {
          space()
          if (pos >= source.length) fail('原文是空的')
          const root = parseValue('', null)
          space()
          if (pos < source.length) fail('值已經結束，後面還有多的內容：' + describe())
          return { ok: true, value: JSON.parse(source), root, nodes }
        } catch (error) {
          if (error instanceof Fail) return { ok: false, error: error.info }
          return { ok: false, error: { message: (error && error.message) || String(error), line: 1, col: 1, offset: 0 } }
        }
      }

      /**
       * 找路徑對應的節點：找不到就往上一層找（例如錯誤指向還不存在的欄位時，落在它的上層）。
       * 回傳節點或 null。
       */
      function nodeOfPath(nodes, path) {
        if (!nodes) return null
        let current = typeof path === 'string' ? path : ''
        for (;;) {
          if (nodes.has(current)) return nodes.get(current)
          if (!current) return null
          const cut = Math.max(current.lastIndexOf('.'), current.lastIndexOf('['))
          current = cut > 0 ? current.slice(0, cut) : ''
        }
      }

      return { locateJson, nodeOfPath }
    })()
    // ---- lib/core/rules.js ----
    const __m_lib_core_rules = (() => {
      // 規則與本局副本（設計.md §9.1、§9.3）。
      // 聲明裡分兩種東西：規則（整份取用）和卡片層的一般設定（逐項合併，見 settings.js 的 cardSettingsOf）。
      // 本局副本只複製規則；卡片層設定照樣從卡片讀，這樣每個設定只有一個「來自 卡片」的來源。

      const { hashText } = __m_lib_core_hash

      /** 聲明裡屬於規則的最上層鍵。polish 另外處理：只有 enabled 以外的欄位是規則。 */
      const RULE_KEYS = ['format', 'version', 'const', 'formulas', 'materials', 'stages', 'outline', 'frontstage', 'volumes', 'settle']
      /** polish 裡屬於規則的欄位（enabled 是設定）。 */
      const POLISH_RULE_KEYS = ['context', 'guide', 'max', 'runWhenEmpty']

      function isPlainObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }

      /** 從聲明取出規則的部分（深拷貝）。不是物件時回傳 null。 */
      function rulesOf(declaration) {
        if (!isPlainObject(declaration)) return null
        const out = {}
        for (const key of RULE_KEYS) {
          if (Object.prototype.hasOwnProperty.call(declaration, key)) out[key] = structuredClone(declaration[key])
        }
        if (isPlainObject(declaration.polish)) {
          const polish = {}
          for (const key of POLISH_RULE_KEYS) {
            if (Object.prototype.hasOwnProperty.call(declaration.polish, key)) polish[key] = structuredClone(declaration.polish[key])
          }
          if (Object.keys(polish).length) out.polish = polish
        }
        return out
      }

      /** 從聲明取出設定的部分（規則以外的一切，深拷貝），和 rulesOf 互補。不是物件時回傳 {}。 */
      function settingsPartOf(declaration) {
        if (!isPlainObject(declaration)) return {}
        const out = {}
        for (const key of Object.keys(declaration)) {
          if (RULE_KEYS.includes(key)) continue
          if (key === 'polish' && isPlainObject(declaration.polish)) {
            const polish = {}
            for (const inner of Object.keys(declaration.polish)) {
              if (!POLISH_RULE_KEYS.includes(inner)) polish[inner] = structuredClone(declaration.polish[inner])
            }
            if (Object.keys(polish).length) out.polish = polish
            continue
          }
          out[key] = structuredClone(declaration[key])
        }
        return out
      }

      /**
       * 把規則和設定合回一份聲明（卡片規則編輯器套用時用：規則換新、卡片原本的設定照留）。
       * 規則在前、設定在後；polish 兩邊的欄位合成一個物件。
       */
      function joinDeclaration(rules, settings) {
        const out = { ...(isPlainObject(rules) ? structuredClone(rules) : {}) }
        for (const [key, value] of Object.entries(isPlainObject(settings) ? settings : {})) {
          if (key === 'polish' && isPlainObject(value) && isPlainObject(out.polish)) out.polish = { ...out.polish, ...structuredClone(value) }
          else out[key] = structuredClone(value)
        }
        return out
      }

      /** 規則的雜湊：卡片改過規則沒有（只比規則，改卡片層設定不算）。 */
      function rulesHash(declaration) {
        const rules = rulesOf(declaration)
        return rules ? hashText(JSON.stringify(rules)) : null
      }

      /**
       * 本局資料裡的副本：{ rules, cardHash, turn, createdAt }。
       * 格式不對時回傳 null（當作沒有副本）。
       */
      function readCopy(gameData) {
        const copy = gameData && gameData.rules
        if (!isPlainObject(copy) || !isPlainObject(copy.rules)) return null
        return {
          rules: copy.rules,
          cardHash: typeof copy.cardHash === 'string' ? copy.cardHash : null,
          turn: Number.isInteger(copy.turn) ? copy.turn : null,
          createdAt: typeof copy.createdAt === 'number' ? copy.createdAt : null,
        }
      }

      /** 建立副本：複製卡片當下的規則，記下規則雜湊。 */
      function makeCopy(declaration, { turn = null, now = Date.now() } = {}) {
        const rules = rulesOf(declaration)
        if (!rules) return null
        return { rules, cardHash: rulesHash(declaration), turn: Number.isInteger(turn) ? turn : null, createdAt: now }
      }

      /** 本局資料的直通開關（設計 §9.1：和 settings 並列）。 */
      function manualPassthrough(gameData) {
        return !!(gameData && gameData.passthrough === true)
      }

      /** 本局層設定（本局資料的 settings）。 */
      function gameSettingsOf(gameData) {
        const settings = gameData && gameData.settings
        return isPlainObject(settings) ? settings : null
      }

      return { RULE_KEYS, POLISH_RULE_KEYS, rulesOf, settingsPartOf, joinDeclaration, rulesHash, readCopy, makeCopy, manualPassthrough, gameSettingsOf }
    })()
    // ---- lib/core/rule-text.js ----
    const __m_lib_core_rule_text = (() => {
      // 規則編輯器的原文檢查（介面.md §8.4.1、§8.4.2）：宿主端（套用、草稿資訊）和瀏覽器端（打字時）用同一份。
      // - 先照 JSON 語法解析；解析不了時只有一條語法錯誤，標出行、欄。
      // - 解析得了就跑載入檢查（聲明規格 §7），每條錯誤、警告依路徑找到原文的行號（找不到就落在上一層）。
      // - 編輯器只放規則（卡片、本局都一樣）：設定（texts、polish.enabled、allowSections、sectionPlacement 等）
      //   放進來算錯誤，請到卡片頁或本局頁下面的設定改（設計 §9.3、§10.2）。

      const { loadDeclaration } = __m_lib_core_declaration
      const { locateJson, nodeOfPath } = __m_lib_core_json_locate
      const { RULE_KEYS, POLISH_RULE_KEYS } = __m_lib_core_rules

      function isPlainObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }

      /** 規則原文裡不該有的鍵（設定）：回傳錯誤清單 [{ path, message }]。scope 決定提示去哪一頁改。 */
      function settingKeyErrors(value, scope = 'card') {
        if (!isPlainObject(value)) return []
        const page = scope === 'game' ? '本局頁' : '卡片頁'
        const out = []
        for (const key of Object.keys(value)) {
          if (RULE_KEYS.includes(key)) continue
          if (key === 'polish' && isPlainObject(value.polish)) {
            for (const inner of Object.keys(value.polish)) {
              if (!POLISH_RULE_KEYS.includes(inner)) out.push({ path: 'polish.' + inner, message: '規則原文只放規則；polish.' + inner + ' 是設定，請到' + page + '下面的設定改' })
            }
            continue
          }
          out.push({ path: key, message: '規則原文只放規則；「' + key + '」不是規則，請到' + page + '下面的設定改' })
        }
        return out
      }

      /**
       * text：原文；env：載入檢查的環境（hasMvu、limits、initvar）；scope：card 或 game（決定提示去哪一頁改設定）；null 時不檢查設定鍵。
       * 回傳 { syntax, value, ok, errors, warnings, notices, nodes, root }：
       * - syntax：語法錯誤 { message, line, col } 或 null
       * - errors、warnings、notices：每條 { path, message, line }（line 可能是 null）
       */
      function checkRuleText(text, env = {}, scope = 'card') {
        const parsed = locateJson(text)
        if (!parsed.ok) {
          const { message, line, col } = parsed.error
          return {
            syntax: { message, line, col },
            value: undefined,
            ok: false,
            errors: [{ path: '', message: 'JSON 語法錯誤：' + message + '（第 ' + line + ' 行第 ' + col + ' 欄）', line }],
            warnings: [],
            notices: [],
            nodes: null,
            root: null,
          }
        }
        const result = loadDeclaration(parsed.value, { hasMvu: env.hasMvu !== false, initvar: env.initvar || undefined, limits: env.limits, entries: env.entries, entriesPartial: env.entriesPartial })
        const extra = scope ? settingKeyErrors(parsed.value, scope) : []
        const withLine = item => {
          const node = nodeOfPath(parsed.nodes, item.path)
          return { path: item.path || '', message: item.message, line: node ? node.line : null }
        }
        const errors = [...extra, ...result.errors].map(withLine)
        return {
          syntax: null,
          value: parsed.value,
          ok: errors.length === 0,
          errors,
          warnings: result.warnings.map(withLine),
          notices: (result.notices || []).map(withLine),
          nodes: parsed.nodes,
          root: parsed.root,
        }
      }

      /** 排好縮排的原文（格式化、打開編輯器時用）。 */
      function formatRuleText(value) {
        return JSON.stringify(value, null, 2)
      }

      return { settingKeyErrors, checkRuleText, formatRuleText }
    })()
    // ---- lib/core/starters.js ----
    const __m_lib_core_starters = (() => {
      // 「建立規則」的三種起點（設計.md §10.2、介面.md §8.3.2）：都只放規則，沒有設定（編輯器只放規則）。
      // - blank：只有 format、version 和空的 stages。
      // - simple：市集討價還價（聲明規格.md 附錄，和那裡的 JSON 一字不差）。
      // - complex：測試卡「森林採集」聲明裡規則的部分（test/cards/forest-herbs.card.json，拿掉 polish.enabled）。
      // 三份都要通過載入檢查；test/core/starters.test.mjs 也檢查它們和規格附錄、測試卡一致。

      const STARTER_IDS = ['blank', 'simple', 'complex']

      const BLANK = {
        "format": "dsh-prejudge",
        "version": 1,
        "stages": []
      }

      const SIMPLE = {
        "format": "dsh-prejudge",
        "version": 1,
        "const": {
          "熟客門檻": 60,
          "讓價表": {
            "1-2": 2,
            "3-5": 5,
            "6+": 10
          }
        },
        "materials": {
          "最近劇情": {
            "from": "story",
            "turns": 2,
            "max": 1500
          },
          "老周性格": {
            "from": "worldbook",
            "titles": [
              "[裁定]老周·性格"
            ]
          },
          "目前狀態": {
            "from": "note",
            "text": "主角的錢包：@{mvu.主角.金幣} 枚銅板\n老周對主角的好感：@{mvu.老周.好感}"
          },
          "讓價標準": {
            "from": "note",
            "text": "@if(mvu.老周.好感 >= const.熟客門檻)老周把主角當熟客，殺價時願意多讓一點。@else老周跟主角還不熟，不太肯讓價。@end"
          },
          "召回世界書": {
            "from": "recalled"
          }
        },
        "stages": [
          {
            "id": "route",
            "type": "fuzzy",
            "judgments": [
              {
                "id": "kind",
                "ask": "玩家這輪主要在做什麼？",
                "type": "single",
                "options": {
                  "haggle": "跟老周討價還價",
                  "other": "其他"
                },
                "context": [
                  "最近劇情"
                ],
                "default": "other"
              }
            ]
          },
          {
            "id": "haggle",
            "type": "fuzzy",
            "when": "@{route.kind == 'haggle'}",
            "judgments": [
              {
                "id": "offer",
                "ask": "玩家開的價或提出的條件是什麼？",
                "type": "fill",
                "max": 30,
                "context": [
                  "最近劇情"
                ],
                "default": ""
              },
              {
                "id": "mood",
                "ask": "老周對這次殺價的態度是什麼？",
                "type": "single",
                "options": {
                  "yes": "願意讓價",
                  "little": "只肯讓一點",
                  "no": "不讓"
                },
                "context": [
                  "老周性格",
                  "最近劇情",
                  "目前狀態",
                  "讓價標準"
                ],
                "reason": true,
                "default": "little"
              }
            ]
          },
          {
            "id": "settle",
            "type": "program",
            "when": "@{route.kind == 'haggle'}",
            "steps": [
              {
                "switch": "@{haggle.mood}",
                "cases": {
                  "yes": [
                    {
                      "roll": "手氣",
                      "dice": "1d6 + @{mvu.老周.好感 >= const.熟客門檻 ? 1 : 0}"
                    },
                    {
                      "table": "讓價",
                      "from": "讓價表",
                      "key": "@{手氣}"
                    },
                    {
                      "change": "mvu.老周.好感",
                      "add": 2,
                      "clamp": [
                        0,
                        100
                      ]
                    },
                    {
                      "event": "老周嘆口氣，算主角便宜 @{讓價} 枚銅板",
                      "tone": "good",
                      "need": "end"
                    }
                  ],
                  "little": [
                    {
                      "event": "老周只肯抹掉零頭",
                      "tone": "mixed",
                      "need": "end"
                    }
                  ],
                  "no": [
                    {
                      "change": "mvu.老周.好感",
                      "add": -3,
                      "clamp": [
                        0,
                        100
                      ]
                    },
                    {
                      "event": "老周搖頭，說這已經是最低價",
                      "tone": "bad"
                    },
                    {
                      "event": "主角可以考慮去別家看看",
                      "need": "may"
                    }
                  ]
                }
              }
            ]
          }
        ],
        "frontstage": {
          "normal": [
            "召回世界書",
            "目前狀態"
          ],
          "fallback": [
            "召回世界書",
            "目前狀態"
          ]
        }
      }

      const COMPLEX = {
        "format": "dsh-prejudge",
        "version": 1,
        "const": {
          "信任門檻": 60,
          "收穫表": {
            "1-2": 1,
            "3-5": 2,
            "6+": 3
          },
          "反擊表": {
            "great": "0",
            "good": "1",
            "mixed": "1d2",
            "bad": "1d3",
            "terrible": "2d2"
          }
        },
        "materials": {
          "最近劇情": {
            "from": "story",
            "turns": 2,
            "max": 1500
          },
          "阿青性格": {
            "from": "worldbook",
            "titles": [
              "[裁定]阿青·性格"
            ]
          },
          "地點資料": {
            "from": "worldbook",
            "match": "@{prep.placeIds}",
            "priority": -1
          },
          "已知地點": {
            "from": "mvu",
            "paths": [
              "mvu.已知地點.$*"
            ],
            "label": "已經知道的地點"
          },
          "背包": {
            "from": "mvu",
            "paths": [
              "mvu.背包"
            ]
          },
          "人物設定": {
            "from": "card",
            "fields": [
              "description",
              "personality"
            ]
          },
          "信任標準": {
            "from": "note",
            "text": "阿青目前的信任是 @{mvu.阿青.信任}，門檻 @{const.信任門檻}。\n@if(mvu.阿青.信任 >= const.信任門檻)\n她會比較願意接話。\n@else\n她回應通常很簡短。\n@end\n@[材料:阿青性格]"
          },
          "前置": {
            "from": "stage",
            "stage": "prep",
            "pick": [
              "inCombat",
              "weaponCount"
            ]
          },
          "召回世界書": {
            "from": "recalled"
          },
          "描寫資料": {
            "from": "note",
            "text": "時間 @{mvu.時間}，地點 @{mvu.地點}，阿青穿著 @{mvu.阿青.衣著}，心情 @{mvu.阿青.心情}。"
          },
          "完整狀態": {
            "from": "mvu",
            "paths": [
              "mvu"
            ]
          }
        },
        "stages": [
          {
            "id": "route",
            "type": "fuzzy",
            "judgments": [
              {
                "id": "action",
                "ask": "玩家這輪主要在做什麼？",
                "type": "single",
                "options": {
                  "gather": "採集藥草",
                  "explore": "往森林深處探索",
                  "fight": "和史萊姆戰鬥",
                  "talk": "和阿青聊天",
                  "rest": "休息",
                  "other": "其他"
                },
                "context": [
                  "最近劇情"
                ],
                "reason": true,
                "default": "other"
              },
              {
                "id": "tools",
                "ask": "玩家這輪用到了背包裡的哪些東西？",
                "type": "multi",
                "options": {
                  "key": "@{mvu.背包.$*}",
                  "value": "@{mvu.背包.$*}（@{mvu.背包.$*.類型}）"
                },
                "min": 0,
                "max": 2,
                "when": "@{len(keys(mvu.背包)) > 0}",
                "context": [
                  "最近劇情",
                  "背包"
                ],
                "default": []
              }
            ]
          },
          {
            "id": "prep",
            "type": "program",
            "steps": [
              {
                "flag": "inCombat",
                "value": "@{route.action == 'fight'}"
              },
              {
                "collect": "weapons",
                "from": "@{mvu.背包[*]}",
                "as": "w",
                "where": "@{w.類型 == '武器' and (w.耐久 ?? 0) > 0}",
                "max": 20
              },
              {
                "let": "weaponCount",
                "value": "@{len(weapons)}"
              },
              {
                "let": "placeIds",
                "value": "@{keys(mvu.已知地點)}"
              }
            ]
          },
          {
            "id": "scan",
            "type": "fuzzy",
            "when": "@{route.action == 'explore'}",
            "judgments": [
              {
                "id": "newPlaces",
                "ask": "正文裡出現了哪些「已知地點」以外的新地點？",
                "type": "list",
                "fields": {
                  "名稱": {
                    "type": "fill",
                    "max": 10
                  },
                  "描述": {
                    "type": "fill",
                    "max": 30
                  },
                  "危險度": {
                    "type": "single",
                    "options": {
                      "safe": "安全",
                      "risky": "有點危險",
                      "deadly": "很危險"
                    }
                  }
                },
                "max": 2,
                "context": [
                  "最近劇情",
                  "已知地點",
                  "地點資料"
                ],
                "default": []
              },
              {
                "id": "mood",
                "ask": "阿青此刻心裡的一句話是什麼？",
                "type": "fill",
                "max": 30,
                "context": [
                  "最近劇情",
                  "阿青性格"
                ],
                "default": ""
              }
            ]
          },
          {
            "id": "assess",
            "type": "fuzzy",
            "judgments": [
              {
                "id": "worth",
                "each": {
                  "from": "@{scan.newPlaces}",
                  "as": "p",
                  "key": "@{p.名稱}"
                },
                "when": "@{p.危險度 != 'safe'}",
                "ask": "「@{p.名稱}」（@{p.描述}）值得現在深入嗎？",
                "type": "single",
                "options": {
                  "yes": "值得",
                  "no": "先不要"
                },
                "context": [
                  "最近劇情",
                  "前置"
                ],
                "default": "no"
              },
              {
                "id": "talkReact",
                "when": "@{route.action == 'talk'}",
                "ask": "阿青會怎麼回應主角的話？",
                "type": "single",
                "options": {
                  "warm": "比平常熱絡",
                  "neutral": "普通地回應",
                  "cold": "冷淡帶過"
                },
                "context": [
                  "最近劇情",
                  "信任標準"
                ],
                "reason": 40,
                "default": "neutral"
              }
            ]
          },
          {
            "id": "settle",
            "type": "program",
            "steps": [
              {
                "switch": "@{route.action}",
                "label": "依行動結算",
                "cases": {
                  "gather": [
                    {
                      "roll": "g",
                      "dice": "1d6"
                    },
                    {
                      "table": "amount",
                      "from": "收穫表",
                      "key": "@{g}"
                    },
                    {
                      "if": "@{has(keys(mvu.背包), '藥草')}",
                      "then": [
                        {
                          "change": "mvu.背包.藥草.數量",
                          "add": "@{amount}"
                        }
                      ],
                      "else": [
                        {
                          "change": "mvu.背包",
                          "put": "藥草",
                          "value": {
                            "類型": "材料",
                            "數量": "@{amount}"
                          }
                        }
                      ]
                    },
                    {
                      "event": "主角在 @{mvu.地點} 採到 @{amount} 株藥草",
                      "tone": "@{amount >= 3 ? 'great' : 'good'}"
                    }
                  ],
                  "fight": [
                    {
                      "change": "mvu.敵人",
                      "put": "史萊姆",
                      "value": {
                        "體力": 6
                      }
                    },
                    {
                      "let": "round",
                      "value": 0
                    },
                    {
                      "while": "@{mvu.敵人.史萊姆.體力 > 0}",
                      "max": 6,
                      "do": [
                        {
                          "let": "round",
                          "value": "@{round + 1}"
                        },
                        {
                          "roll": "hit",
                          "dice": "1d20 + @{mvu.主角.攻擊}"
                        },
                        {
                          "if": "@{hit >= 10}",
                          "then": [
                            {
                              "roll": "dmg",
                              "dice": "1d4 + 1"
                            },
                            {
                              "change": "mvu.敵人.史萊姆.體力",
                              "add": "@{-dmg}",
                              "clamp": [
                                0,
                                99
                              ]
                            },
                            {
                              "event": "主角揮刀砍中史萊姆，造成 @{dmg} 點傷害",
                              "tone": "good",
                              "group": "第 @{round} 回合"
                            }
                          ],
                          "else": [
                            {
                              "event": "史萊姆閃開了主角的攻擊",
                              "tone": "bad",
                              "group": "第 @{round} 回合"
                            }
                          ]
                        },
                        {
                          "if": "@{mvu.敵人.史萊姆.體力 <= 0}",
                          "then": [
                            {
                              "break": true
                            }
                          ]
                        },
                        {
                          "table": "counterDice",
                          "from": "反擊表",
                          "key": "@{hit >= 15 ? 'good' : 'bad'}",
                          "default": "1"
                        },
                        {
                          "roll": "counter",
                          "dice": "@{counterDice}",
                          "secret": true
                        },
                        {
                          "change": "mvu.主角.體力",
                          "add": "@{-counter}"
                        },
                        {
                          "event": "史萊姆撞了主角一下",
                          "need": "may",
                          "group": "第 @{round} 回合"
                        }
                      ]
                    },
                    {
                      "if": "@{mvu.敵人.史萊姆.體力 <= 0}",
                      "then": [
                        {
                          "change": "mvu.敵人.史萊姆",
                          "remove": true
                        },
                        {
                          "event": "史萊姆化成一灘水，消失了",
                          "tone": "good",
                          "need": "end"
                        }
                      ],
                      "else": [
                        {
                          "event": "史萊姆鑽進草叢逃走了",
                          "tone": "mixed"
                        }
                      ]
                    }
                  ],
                  "explore": [
                    {
                      "for": "@{scan.newPlaces}",
                      "as": "p",
                      "index": "i",
                      "do": [
                        {
                          "if": "@{p.危險度 == 'deadly'}",
                          "then": [
                            {
                              "event": "阿青攔住主角，不讓靠近 @{p.名稱}",
                              "need": "must"
                            },
                            {
                              "continue": true
                            }
                          ]
                        },
                        {
                          "change": "mvu.已知地點",
                          "put": "@{p.名稱}",
                          "value": {
                            "危險度": "@{p.危險度}"
                          }
                        },
                        {
                          "event": "第 @{i} 個發現：@{p.名稱}（@{p.描述}）",
                          "need": "may"
                        },
                        {
                          "if": "@{assess.worth[p.名稱] == 'yes'}",
                          "then": [
                            {
                              "change": "mvu.地點",
                              "set": "@{p.名稱}"
                            },
                            {
                              "event": "兩人決定深入 @{p.名稱}",
                              "need": "end"
                            }
                          ]
                        }
                      ]
                    },
                    {
                      "if": "@{len(scan.newPlaces) == 0}",
                      "then": [
                        {
                          "event": "繞了一圈，沒有發現新地方",
                          "tone": "mixed"
                        }
                      ]
                    }
                  ],
                  "talk": [
                    {
                      "switch": "@{assess.talkReact}",
                      "cases": {
                        "warm": [
                          {
                            "change": "mvu.阿青.信任",
                            "add": 3
                          },
                          {
                            "change": "mvu.阿青.心情",
                            "set": "愉快"
                          },
                          {
                            "event": "阿青難得多說了幾句",
                            "tone": "good"
                          }
                        ],
                        "cold": [
                          {
                            "change": "mvu.阿青.信任",
                            "add": -1
                          },
                          {
                            "event": "阿青只淡淡回了一句，沒有接話",
                            "tone": "bad"
                          }
                        ]
                      },
                      "default": [
                        {
                          "event": "阿青簡短回應，不太談自己的事",
                          "tone": "mixed"
                        }
                      ]
                    },
                    {
                      "event": "阿青突然離開隊伍",
                      "need": "never"
                    }
                  ],
                  "rest": [
                    {
                      "repeat": 2,
                      "as": "i",
                      "do": [
                        {
                          "change": "mvu.主角.體力",
                          "add": 5
                        }
                      ]
                    },
                    {
                      "event": "兩人在樹下休息了一會兒，體力恢復到 @{cur(mvu.主角.體力)}"
                    }
                  ]
                }
              },
              {
                "collect": "broken",
                "from": "@{mvu.背包[*]}",
                "as": "w",
                "where": "@{w.類型 == '武器' and (w.耐久 ?? 1) <= 0}"
              },
              {
                "for": "@{broken}",
                "as": "w",
                "do": [
                  {
                    "change": "@{pathOf(w)}",
                    "remove": true
                  },
                  {
                    "event": "@{keyOf(w)} 壞掉了，被丟掉",
                    "need": "may"
                  }
                ]
              },
              {
                "if": "@{cur(mvu.主角.體力) <= 0}",
                "then": [
                  {
                    "event": "主角累倒了",
                    "need": "end"
                  },
                  {
                    "stop": "主角體力耗盡"
                  }
                ]
              }
            ]
          }
        ],
        "polish": {
          "context": [
            "阿青性格",
            "最近劇情"
          ],
          "guide": "多描寫森林的聲音和氣味。",
          "max": 300
        },
        "frontstage": {
          "normal": [
            "描寫資料",
            "召回世界書"
          ],
          "fallback": [
            "召回世界書",
            "完整狀態"
          ]
        },
        "volumes": {
          "breakWhen": "@{mvu.地點 != mvuStart.地點}"
        }
      }

      const STARTERS = { blank: BLANK, simple: SIMPLE, complex: COMPLEX }

      /** 起點的聲明（深拷貝）；不認得的 id 回傳 null。 */
      function starterDeclaration(id) {
        return Object.prototype.hasOwnProperty.call(STARTERS, id) ? structuredClone(STARTERS[id]) : null
      }

      /** 起點的原文：排好縮排的 JSON。 */
      function starterText(id) {
        const declaration = starterDeclaration(id)
        return declaration ? JSON.stringify(declaration, null, 2) : null
      }

      return { STARTER_IDS, starterDeclaration, starterText }
    })()
    // ---- lib/core/drafts.js ----
    const __m_lib_core_drafts = (() => {
      // 規則草稿（架構.md §4.2、介面.md §8.4.4）：存在插件資料的 drafts 底下，不跟著卡片或本局走。
      // - 卡片規則的草稿以卡片 ID 區分：drafts.card[卡片 ID]
      // - 本局規則的草稿以本局 ID 區分：drafts.game[本局 ID]；刪局時一起清掉
      // - 每份草稿 { text, at, base }：text 是原文（有錯誤也能存），at 是存的時間（毫秒）；
      //   base 是這份草稿從哪一版規則改來的（規則雜湊，當時沒有規則是空字串），和現在的規則不同時編輯器提醒。1.5.0 以前的草稿沒有 base，不提醒
      // - 規則原文（草稿和套用都一樣）轉成 JSON 字串後最多 240 K 字元：瀏覽器呼叫宿主（callHost）的參數上限是 256 K（JSON 的字元數），留一點給其他參數

      const DRAFT_SCOPES = ['card', 'game']
      const MAX_RULE_TEXT = 240 * 1024

      /** 原文送得送不過去（callHost 的參數上限）。 */
      function ruleTextTooLong(text) {
        return typeof text === 'string' && JSON.stringify(text).length > MAX_RULE_TEXT
      }

      function isPlainObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }

      /** 讀一份草稿；沒有或格式不對回傳 null。 */
      function readDraft(data, scope, key) {
        const drafts = isPlainObject(data) && isPlainObject(data.drafts) ? data.drafts : null
        const bucket = drafts && isPlainObject(drafts[scope]) ? drafts[scope] : null
        const draft = bucket && typeof key === 'string' ? bucket[key] : null
        if (!isPlainObject(draft) || typeof draft.text !== 'string') return null
        return { text: draft.text, at: typeof draft.at === 'number' ? draft.at : null, ...(typeof draft.base === 'string' ? { base: draft.base } : {}) }
      }

      /** 放一份草稿（draft 是 null 時刪掉）；回傳新的資料，沒變時回傳 null。 */
      function withDraft(data, scope, key, draft) {
        const base = isPlainObject(data) ? { ...data } : {}
        const drafts = isPlainObject(base.drafts) ? { ...base.drafts } : {}
        const bucket = isPlainObject(drafts[scope]) ? { ...drafts[scope] } : {}
        if (draft) bucket[key] = { text: draft.text, at: draft.at, ...(typeof draft.base === 'string' ? { base: draft.base } : {}) }
        else if (Object.prototype.hasOwnProperty.call(bucket, key)) delete bucket[key]
        else return null
        if (Object.keys(bucket).length) drafts[scope] = bucket
        else delete drafts[scope]
        if (Object.keys(drafts).length) base.drafts = drafts
        else delete base.drafts
        return base
      }

      return { DRAFT_SCOPES, MAX_RULE_TEXT, ruleTextTooLong, readDraft, withDraft }
    })()
    // ---- lib/core/tryrun.js ----
    const __m_lib_core_tryrun = (() => {
      // 試跑與模板預覽的純邏輯（設計.md §10.2 第 3、4 點，介面.md §8.4.2、§8.4.3）。
      // - diceSteps：從聲明找出所有擲骰、抽選步驟，試跑前就能指定結果；迴圈裡的步驟標 loop（指定的值套到每一次）。
      //   檢定（check）標 target：natural 填天然骰點（faces 是面數）、total 填總和、auto 要代入後才知道。抽選（pick）的 target 是 pick：填第幾個候選，dice 是來源。
      // - pendingQuestion：手動作答時送到瀏覽器的題目（拿掉作用域這種送不過去的東西）。
      // - previewTargets：預覽下拉能選的東西：每份材料、每個 note、大綱模板、frontstage 的 normal 和 fallback。
      // - placeholderStage：還沒試跑過的階段，讀它的結果時顯示「‹路徑：試跑後才有›」。

      const { naturalOfTemplate } = __m_lib_core_check

      const TRYRUN_IDLE_MS = 10 * 60 * 1000

      const LOOP_KEYS = ['repeat', 'for', 'while']

      function isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
      }
      function join(path, key) {
        if (typeof key === 'number') return path + '[' + key + ']'
        return path ? path + '.' + key : key
      }

      /**
       * 聲明裡的擲骰、抽選步驟：[{ key, type, stage, at, dice, label, name, loop, target, faces }]。
       * key 是 程序執行時用的 階段id:步驟路徑（app/ruling.js 的 rngFor），at 例如 stages[1].steps[2]。
       */
      function diceSteps(declaration) {
        const out = []
        const stages = isObject(declaration) && Array.isArray(declaration.stages) ? declaration.stages : []
        stages.forEach((stage, index) => {
          if (!isObject(stage) || stage.type !== 'program' || !Array.isArray(stage.steps) || typeof stage.id !== 'string') return
          const walk = (steps, path, loop) => {
            if (!Array.isArray(steps)) return
            steps.forEach((step, stepIndex) => {
              if (!isObject(step)) return
              const at = join(path, stepIndex)
              const type = ['roll', 'check', 'pick'].find(key => Object.prototype.hasOwnProperty.call(step, key))
              if (type) {
                const { natural, faces } = type === 'check' ? naturalOfTemplate(step.dice) : { natural: 'no', faces: null }
                out.push({ key: stage.id + ':' + at, type, stage: stage.id, at, dice: String((type === 'pick' ? step.from : step.dice) ?? ''), label: typeof step.label === 'string' ? step.label : null, name: String(step[type]), loop, target: type === 'pick' ? 'pick' : { yes: 'natural', no: 'total', unknown: 'auto' }[natural], faces })
              }
              const inLoop = loop || LOOP_KEYS.some(key => Object.prototype.hasOwnProperty.call(step, key))
              if (Array.isArray(step.then)) walk(step.then, join(at, 'then'), loop)
              if (Array.isArray(step.else)) walk(step.else, join(at, 'else'), loop)
              if (Array.isArray(step.do)) walk(step.do, join(at, 'do'), inLoop)
              if (isObject(step.cases)) for (const [key, list] of Object.entries(step.cases)) walk(list, join(join(at, 'cases'), key), loop)
              if (Array.isArray(step.default)) walk(step.default, join(at, 'default'), loop)
            })
          }
          walk(stage.steps, 'stages[' + index + '].steps', false)
        })
        return out
      }

      /** 指定的骰子結果整理成 key → 整數；空白、不是整數的略過。 */
      function cleanDice(input) {
        const out = {}
        if (!isObject(input)) return out
        for (const [key, value] of Object.entries(input)) {
          const number = typeof value === 'string' && value.trim() ? Number(value.trim()) : value
          if (Number.isSafeInteger(number)) out[key] = number
        }
        return out
      }

      /** 手動作答要給瀏覽器的一題（作用域、原始判斷物件不送）。 */
      function pendingQuestion(question) {
        return {
          qid: question.qid,
          judgmentId: question.judgmentId,
          key: question.key === undefined ? null : question.key,
          ask: question.ask,
          type: question.type,
          options: question.options || null,
          fields: question.fields || null,
          min: question.min,
          max: question.max,
          integer: question.integer === true,
          allowNone: !!(question.judgment && question.judgment.allowNone === true),
          default: question.default === undefined ? null : question.default,
        }
      }

      /** 預覽能選的東西：[{ id, kind, name, label }]。kind：material、outline、frontstage。 */
      function previewTargets(declaration) {
        const out = []
        if (!isObject(declaration)) return out
        for (const [name, material] of Object.entries(isObject(declaration.materials) ? declaration.materials : {})) {
          if (!isObject(material)) continue
          out.push({ id: 'material:' + name, kind: 'material', name, from: typeof material.from === 'string' ? material.from : null, label: typeof material.label === 'string' && material.label ? material.label : name })
        }
        // 大綱模板一律列出：沒寫 outline.template 時用預設模板（custom: false）
        out.push({ id: 'outline', kind: 'outline', name: 'outline', label: null, custom: !!(isObject(declaration.outline) && typeof declaration.outline.template === 'string') })
        const frontstage = isObject(declaration.frontstage) ? declaration.frontstage : {}
        for (const which of ['normal', 'fallback']) if (Array.isArray(frontstage[which])) out.push({ id: 'frontstage:' + which, kind: 'frontstage', name: which, label: null })
        return out
      }

      /** 預覽出錯是因為拿佔位文字去計算時，換成說得清楚的訊息。 */
      function previewMessage(message) {
        return String(message).includes('：試跑後才有›') ? '這裡要用階段結果計算或比較，先試跑一次才能預覽' : message
      }

      /** 佔位文字。 */
      function placeholderText(path) {
        return '‹' + path + '：試跑後才有›'
      }

      /**
       * 還沒試跑過的階段：讀任何一個鍵都拿到佔位文字（例如 route.place → ‹route.place：試跑後才有›）。
       * 讀的地方（formula.js）用 hasOwnProperty 判斷有沒有這個鍵，所以要讓每個鍵都「有」。
       * checks 是這個階段的檢定名字：它們再往下讀一層（battle.hit.tone → ‹battle.hit.tone：試跑後才有›）。
       * 放進作用域時要先用 makeRef 包好：它連 value、path 也說「有」，scope.set 會誤以為它已經是參考。
       */
      function placeholderStage(id, checks = []) {
        const child = key => checks.includes(key) ? placeholderStage(id + '.' + key) : placeholderText(id + '.' + key)
        return new Proxy({}, {
          get(target, key) {
            if (typeof key !== 'string') return undefined
            if (key === 'toJSON') return () => placeholderText(id)
            return child(key)
          },
          has(target, key) { return typeof key === 'string' },
          getOwnPropertyDescriptor(target, key) {
            if (typeof key !== 'string') return undefined
            return { value: child(key), writable: false, enumerable: false, configurable: true }
          },
          ownKeys() { return [] },
        })
      }

      return { TRYRUN_IDLE_MS, diceSteps, cleanDice, pendingQuestion, previewTargets, previewMessage, placeholderText, placeholderStage }
    })()
    // ---- src/client/tryrun.js ----
    const __m_src_client_tryrun = (() => {
      // 規則編輯器右側的「預覽」「試跑」分頁（介面.md §8.4.2、§8.4.3，設計.md §10.2）。
      // - 預覽：選一份材料、大綱模板或 frontstage，宿主端用編輯器裡的原文渲染（查詢 tryrun/preview）。
      //   變量用本局目前的值；階段結果用這次編輯期間最近一次試跑的結果，沒有就顯示佔位。
      // - 試跑：玩家輸入、模糊判定（手動作答／呼叫模型）、也跑潤飾、指定骰子結果；
      //   動作 tryrun/start 開跑，進度從 pj-tryrun 推來，再查 tryrun 拿完整狀態；手動作答時暫停等 tryrun/answer。
      //   呼叫模型或潤飾要花額度：按「試跑」時確認，可勾「這次編輯期間不再詢問」（關掉編輯器後恢復詢問）。
      //   結果：裁定（紀錄 › 裁定的畫面，暗骰一律顯示）、寫作材料（normal／fallback）、提示詞（結構樹）。
      const { t, num, messageText } = __m_src_client_strings
      const { turnText } = __m_src_client_parts
      const { diceSteps, previewTargets } = __m_lib_core_tryrun

      /** 預覽下拉的選項。 */
      function previewOptions(declaration) {
        return previewTargets(declaration).map(item => ({
          value: item.id,
          label: item.kind === 'material' ? t('tryrun.preview.material', { name: item.name, from: item.from || '?' })
            : item.kind === 'outline' ? t(item.custom ? 'tryrun.preview.outline' : 'tryrun.preview.outlineDefault')
              : t('tryrun.preview.frontstage', { which: item.name }),
          target: item,
        }))
      }

      /** 一題的預設作答（介面 §8.4.3：每題預先填好 default）。列舉題沒寫 fields 時用一行一項的文字。 */
      function initialAnswer(question) {
        const value = question.default
        if (question.type === 'multi') return Array.isArray(value) ? value.slice() : []
        if (question.type === 'list') {
          if (question.fields) return Array.isArray(value) ? value.map(item => ({ ...item })) : []
          return Array.isArray(value) ? value.join('\n') : ''
        }
        if (question.type === 'fill') return typeof value === 'string' ? value : ''
        if (question.type === 'number') return typeof value === 'number' ? String(value) : ''
        return value === undefined ? null : value
      }

      /** 預設答案的顯示文字：選項題用選項的文字。 */
      function defaultText(question) {
        const value = question.default
        if (value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)) return null
        const label = id => (question.options && Object.prototype.hasOwnProperty.call(question.options, id) ? String(question.options[id]) : String(id))
        if (question.type === 'single') return label(value)
        if (question.type === 'multi' && Array.isArray(value)) return value.map(label).join('、')
        if (question.type === 'number') return String(value)
        if (question.type === 'list' && Array.isArray(value)) return value.map(item => (typeof item === 'string' ? item : JSON.stringify(item))).join('、')
        return typeof value === 'string' ? value : JSON.stringify(value)
      }

      /** 畫面上的作答 → 送給宿主的答案。 */
      function answerValue(question, value) {
        // 數字題沒改預填的內容：直接送原本的預設值（1e-7 這種寫成文字會不合法）
        if (question.type === 'number' && typeof question.default === 'number' && value === initialAnswer(question)) return question.default
        if (question.type === 'list' && !question.fields) return String(value || '').split('\n').map(line => line.trim()).filter(Boolean)
        return value
      }

      function createTryrunViews(React, { ui, store, parts, records }) {
        const h = React.createElement
        const { Button, Notice, Frame, Dropdown, Segmented, RawText, Spinner, confirm } = ui
        const errorText = error => messageText((error && error.message) || String(error))

        /** 預覽分頁。value：最後一次解析成功的聲明；ok：原文目前沒有錯誤。 */
        function PreviewTab({ gameId, scope, text, value, ok, trialId }) {
          const options = previewOptions(value)
          const [picked, setPicked] = React.useState(null)
          const [read, setRead] = React.useState({ state: 'idle' })
          const current = options.find(item => item.value === picked) || options[0] || null
          React.useEffect(() => {
            if (!current || !ok) return undefined
            let alive = true
            setRead(previous => ({ ...previous, state: 'loading' }))
            const timer = setTimeout(async () => {
              try {
                const data = await store.fetch('tryrun/preview', { gameId, scope, text, target: current.target, id: trialId || null })
                if (alive) setRead({ state: 'ready', data })
              } catch (error) {
                if (alive) setRead({ state: 'error', message: errorText(error) })
              }
            }, 500)
            return () => { alive = false; clearTimeout(timer) }
          }, [current ? current.value : null, text, ok, trialId])

          if (!options.length) return h('p', { className: 'pj-muted' }, t('tryrun.preview.none'))
          const data = read.data
          return h('div', { className: 'pj-tryrun' },
            h('div', { className: 'pj-tryrun-row' },
              h('span', null, t('tryrun.preview.pick')),
              h(Dropdown, { label: t('tryrun.preview.pick'), value: current.value, options, onChange: setPicked })),
            !ok ? h(Notice, { tone: 'warn' }, t('tryrun.preview.blocked')) : null,
            data ? h('p', { className: 'pj-muted' }, [
              data.variablesFrom === 'trial' ? t('tryrun.state.afterTrial') : data.variablesTurn ? t('tryrun.state.turn', { turn: turnText(data.variablesFloor, data.variablesTurn) }) : t('tryrun.state.noTurn'),
              data.usedTrial ? t('tryrun.preview.fromTrial') : t('tryrun.preview.noTrial'),
              data.masked ? t('tryrun.preview.masked') : null,
            ].filter(Boolean).join(' · ')) : null,
            read.state === 'loading' && !data ? h(Frame, { state: 'loading' }) : null,
            read.state === 'error' ? h(Notice, { tone: 'error' }, read.message) : null,
            data && data.ok === false ? h(Notice, { tone: 'error' }, t('tryrun.preview.failed', { message: messageText(data.error.message) })) : null,
            data && data.ok ? h('div', { className: 'pj-tryrun-box' }, data.text ? h(RawText, { text: data.text, mono: false }) : h('p', { className: 'pj-muted' }, t('tryrun.preview.empty'))) : null,
            data && data.notes && data.notes.length ? h('ul', { className: 'pj-notes' }, data.notes.map((note, index) => h('li', { key: index }, '⚠ ' + messageText(note)))) : null)
        }

        /** 一題的作答控件（介面 §8.4.3）。 */
        function Answer({ question, value, onChange }) {
          const options = Object.entries(question.options || {}).map(([id, label]) => ({ value: id, label: String(label) }))
          if (question.type === 'single') {
            const list = question.allowNone ? [{ value: '', label: t('tryrun.answer.none') }, ...options] : options
            const current = value === null ? '' : value
            return list.length <= 6
              ? h(Segmented, { label: question.ask, value: current, options: list, onChange: next => onChange(next === '' ? null : next) })
              : h('div', { className: 'pj-tryrun-radios', role: 'radiogroup', 'aria-label': question.ask }, list.map(item => h('label', { key: item.value, className: 'pj-check' },
                h('input', { type: 'radio', name: question.qid, checked: current === item.value, onChange: () => onChange(item.value === '' ? null : item.value) }), h('span', null, item.label))))
          }
          if (question.type === 'multi') {
            const set = new Set(Array.isArray(value) ? value : [])
            return h('div', { className: 'pj-tryrun-checks' }, options.map(item => h('label', { key: item.value, className: 'pj-check' },
              h('input', { type: 'checkbox', checked: set.has(item.value), onChange: event => { const next = new Set(set); if (event.target.checked) next.add(item.value); else next.delete(item.value); onChange([...next]) } }),
              h('span', null, item.label))))
          }
          if (question.type === 'fill') {
            return h('input', { className: 'pj-input', type: 'text', value: value || '', maxLength: question.max || undefined, 'aria-label': question.ask, onChange: event => onChange(event.target.value) })
          }
          if (question.type === 'number') {
            const range = { min: question.min, max: question.max }
            return h('div', null,
              h('input', { className: 'pj-input', type: 'text', inputMode: 'decimal', value: value === null || value === undefined ? '' : String(value), 'aria-label': question.ask, onChange: event => onChange(event.target.value) }),
              h('p', { className: 'pj-muted' }, t(question.integer ? 'tryrun.answer.integer' : 'tryrun.answer.decimal', range) + (question.allowNone ? t('tryrun.answer.numberNone') : '')))
          }
          if (question.type === 'list' && !question.fields) {
            return h('textarea', { className: 'pj-textarea', rows: 3, value: value || '', placeholder: t('tryrun.answer.listHint'), 'aria-label': question.ask, onChange: event => onChange(event.target.value) })
          }
          // 列舉題有 fields：可新增、刪除列，每列依 fields 作答，列數受 max 限制
          const rows = Array.isArray(value) ? value : []
          const fields = Object.entries(question.fields || {})
          const blank = () => Object.fromEntries(fields.map(([name, spec]) => [name, spec.type === 'multi' ? [] : spec.type === 'fill' || spec.type === 'number' ? '' : null]))
          const setRow = (index, row) => onChange(rows.map((item, at) => (at === index ? row : item)))
          return h('div', { className: 'pj-tryrun-rows' },
            rows.map((row, index) => h('div', { key: index, className: 'pj-tryrun-listrow' },
              fields.map(([name, spec]) => h('div', { key: name, className: 'pj-tryrun-field' },
                h('span', { className: 'pj-muted' }, name),
                h(Answer, { question: { qid: question.qid + ':' + index + ':' + name, ask: name, type: spec.type, options: spec.options || null, allowNone: spec.allowNone, min: spec.min, max: spec.max, integer: spec.integer }, value: row[name], onChange: next => setRow(index, { ...row, [name]: next }) }))),
              h(Button, { kind: 'small', onClick: () => onChange(rows.filter((item, at) => at !== index)) }, t('tryrun.answer.removeRow')))),
            rows.length < (question.max || 5) ? h(Button, { kind: 'small', onClick: () => onChange([...rows, blank()]) }, t('tryrun.answer.addRow')) : null)
        }

        function Questions({ pending, onSubmit, onDefaults, busy }) {
          const [values, setValues] = React.useState(() => Object.fromEntries(pending.questions.map(question => [question.qid, initialAnswer(question)])))
          return h('div', { className: 'pj-tryrun-questions' },
            pending.questions.map(question => h('div', { key: question.qid, className: 'pj-card pj-tryrun-question' },
              h('div', { className: 'pj-card-head' }, h('span', { className: 'pj-stage-title' }, question.qid), h('span', { className: 'pj-muted' }, t('tryrun.type.' + question.type))),
              h('p', null, question.ask),
              h(Answer, { question, value: values[question.qid], onChange: next => setValues(current => ({ ...current, [question.qid]: next })) }),
              h('p', { className: 'pj-muted' }, t('tryrun.answer.default', { value: defaultText(question) ?? t('tryrun.answer.empty') })))),
            h('div', { className: 'pj-actions pj-tryrun-actions' },
              h(Button, { onClick: onDefaults, disabled: busy }, t('tryrun.useDefaults')),
              h(Button, { kind: 'primary', disabled: busy, onClick: () => onSubmit(Object.fromEntries(pending.questions.map(question => [question.qid, answerValue(question, values[question.qid])]))) }, t('tryrun.continue'))))
        }

        /**
         * 試跑分頁。value：最後一次解析成功的聲明；ok：原文目前沒有錯誤。
         * session：編輯器層的狀態 { trialId, setTrialId, noAsk, setNoAsk }（關掉編輯器就沒了）。
         */
        function TryrunTab({ gameId, scope, text, value, ok, session }) {
          const [setup, setSetup] = React.useState({ input: null, mode: 'manual', polish: false, dice: {} })
          const [context, setContext] = React.useState(null)
          const [run, setRun] = React.useState(null)
          const [message, setMessage] = React.useState(null)
          const [busy, setBusy] = React.useState(false)
          const [resultTab, setResultTab] = React.useState('ruling')
          const [frontTab, setFrontTab] = React.useState('normal')
          const [request, setRequest] = React.useState('writer')
          const [showDice, setShowDice] = React.useState(false)
          const id = session.trialId

          React.useEffect(() => {
            let alive = true
            store.fetch('tryrun/context', { gameId }).then(data => {
              if (!alive) return
              setContext(data)
              setSetup(current => (current.input === null ? { ...current, input: data.defaultInput || '' } : current))
            }).catch(error => { if (alive) setMessage({ tone: 'error', text: errorText(error) }) })
            return () => { alive = false }
          }, [])

          const refresh = async which => {
            if (!which) return
            try { setRun(await store.fetch('tryrun', { gameId, id: which })) } catch (error) { setMessage({ tone: 'error', text: errorText(error) }) }
          }
          React.useEffect(() => {
            if (id) refresh(id)
            return store.subscribeTryrun(gameId, data => { if (data && data.id === session.trialIdRef.current) refresh(data.id) })
          }, [id])

          const steps = diceSteps(value)
          const costly = setup.mode === 'model' || setup.polish

          const startRun = async () => {
            if (!ok) return
            if (costly && !session.noAsk) {
              const { value: choice, checked } = await confirm({ gameId, title: t('tryrun.costTitle'), body: t('tryrun.costBody'), checkbox: { label: t('tryrun.costNoAsk') }, actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'go', label: t('tryrun.start'), primary: true }] })
              if (choice !== 'go') return
              if (checked) session.setNoAsk(true)
            }
            setBusy(true)
            setMessage(null)
            try {
              const started = await store.action('tryrun/start', { gameId, scope, text, input: setup.input || '', mode: setup.mode, polish: setup.polish, dice: setup.dice })
              session.setTrialId(started.id)
              setResultTab('ruling')
            } catch (error) {
              setMessage({ tone: 'error', text: errorText(error) })
            } finally { setBusy(false) }
          }
          const stop = async () => {
            if (!id) return
            try { await store.action('tryrun/stop', { gameId, id }) } catch (error) { /* 停不掉就算了 */ }
            session.setTrialId(null)
            setRun(null)
          }
          const answer = async answers => {
            setBusy(true)
            try { await store.action('tryrun/answer', { gameId, id, answers }) } catch (error) { setMessage({ tone: 'error', text: errorText(error) }) } finally { setBusy(false) }
          }

          const live = run && run.id === id ? run : null
          const stateLine = live && (live.state === 'running' || live.state === 'paused')
            ? h('div', { className: 'pj-tryrun-row pj-tryrun-head' },
              h('span', null, live.state === 'paused' && live.pending
                ? t('tryrun.paused', { index: live.pending.index + 1, count: live.pending.count, id: live.pending.label || live.pending.stage })
                : live.stage ? t('tryrun.running', { index: live.stage.index + 1, count: live.stage.count, id: live.stage.label || live.stage.id, type: t('records.type.' + (live.stage.type === 'fuzzy' ? 'fuzzy' : 'program')) }) : t('tryrun.starting')),
              live.state === 'running' ? h(Spinner) : null,
              h(Button, { kind: 'small', onClick: stop }, t('tryrun.stop')))
            : null

          // ---- 試跑前（以及跑完後可以改設定再跑一次） ----
          const form = h('div', { className: 'pj-tryrun-form' },
            h('label', { className: 'pj-tryrun-label' }, t('tryrun.input')),
            h('textarea', { className: 'pj-textarea', rows: 3, value: setup.input || '', 'aria-label': t('tryrun.input'), onChange: event => setSetup({ ...setup, input: event.target.value }) }),
            h('div', { className: 'pj-tryrun-row' }, h('span', { className: 'pj-tryrun-label' }, t('tryrun.judge')),
              h(Segmented, { label: t('tryrun.judge'), value: setup.mode, options: [{ value: 'manual', label: t('tryrun.mode.manual') }, { value: 'model', label: t('tryrun.mode.model') }], onChange: mode => setSetup({ ...setup, mode }) })),
            h('label', { className: 'pj-check' }, h('input', { type: 'checkbox', checked: setup.polish, onChange: event => setSetup({ ...setup, polish: event.target.checked }) }), h('span', null, t('tryrun.polish'))),
            steps.length ? h('div', { className: 'pj-tryrun-dice' },
              h('button', { type: 'button', className: 'pj-btn-link', 'aria-expanded': showDice, onClick: () => setShowDice(!showDice) }, (showDice ? '▾ ' : '▸ ') + t('tryrun.dice', { n: steps.length })),
              showDice ? steps.map(step => h('div', { key: step.key, className: 'pj-tryrun-dicerow' },
                h('code', null, step.at), h('span', null, step.label ? step.label + ' · ' : '', step.name + ' ', h('code', null, step.dice)),
                h('input', { className: 'pj-input pj-tryrun-num', type: 'number', inputMode: 'numeric', value: setup.dice[step.key] ?? '', min: step.target === 'natural' || step.target === 'pick' ? 1 : undefined, max: step.target === 'natural' ? step.faces : undefined, placeholder: t('tryrun.diceRandom'), 'aria-label': step.name, onChange: event => setSetup({ ...setup, dice: { ...setup.dice, [step.key]: event.target.value } }) }),
                step.type !== 'roll' ? h('span', { className: 'pj-muted' }, t('tryrun.dice.' + step.target, { faces: step.faces })) : null,
                step.loop ? h('span', { className: 'pj-muted' }, t('tryrun.diceLoop')) : null)) : null) : null,
            h('p', { className: 'pj-muted' }, context ? (context.variablesTurn ? t('tryrun.state.turn', { turn: turnText(context.variablesFloor, context.variablesTurn) }) : t('tryrun.state.noTurn')) + ' · ' + t('tryrun.state.limits') : t('tryrun.state.loading')),
            h('div', { className: 'pj-actions pj-tryrun-actions' },
              h(Button, { kind: 'primary', onClick: startRun, disabled: !ok || busy || !!(live && (live.state === 'running' || live.state === 'paused')), title: !ok ? t('tryrun.blocked') : undefined }, live && live.state === 'done' ? t('tryrun.again') : t('tryrun.start'))))

          let body = null
          if (live && live.state === 'paused' && live.pending) body = h(Questions, { key: live.pending.stage + ':' + live.pending.index, pending: live.pending, busy, onSubmit: answer, onDefaults: () => answer({}) })
          else if (live && live.state === 'error') body = h(Notice, { tone: 'error' }, t('tryrun.failed', { message: live.error ? messageText(live.error.message) : '' }))
          else if (live && live.state === 'done' && live.result) body = h(Result, { gameId, run: live, resultTab, setResultTab, frontTab, setFrontTab, request, setRequest })

          return h('div', { className: 'pj-tryrun' },
            !ok ? h(Notice, { tone: 'warn' }, t('tryrun.blocked')) : null,
            message ? h(Notice, { tone: message.tone === 'error' ? 'error' : 'info' }, message.text) : null,
            stateLine,
            live && (live.state === 'running' || live.state === 'paused') ? null : form,
            body)
        }

        function Result({ gameId, run, resultTab, setResultTab, frontTab, setFrontTab, request, setRequest }) {
          const result = run.result
          // 裁定紀錄裡已有的提醒不再列一次
          const shown = new Set(Array.isArray(result.record.notes) ? result.record.notes : [])
          const extraNotes = (result.notes || []).filter(note => !shown.has(note))
          const head = h('p', { className: 'pj-tryrun-head' }, t('tryrun.done', { seconds: Math.round((run.ms || 0) / 100) / 10, calls: num(result.calls) }))
          const tabs = h(Segmented, { label: t('tryrun.result'), value: resultTab, options: [{ value: 'ruling', label: t('tryrun.tab.ruling') }, { value: 'material', label: t('tryrun.tab.material') }, { value: 'prompt', label: t('tryrun.tab.prompt') }], onChange: setResultTab })
          let content
          if (resultTab === 'ruling') {
            content = h(records.RecordBody, { gameId, record: result.record, raw: result.raw, summary: null, input: run.input, running: null, turn: result.record.turn })
          } else if (resultTab === 'material') {
            const text = frontTab === 'fallback' ? result.fallback : result.normal
            content = h('div', null,
              h(Segmented, { label: t('tryrun.tab.material'), value: frontTab, options: [{ value: 'normal', label: 'normal' }, { value: 'fallback', label: 'fallback' }], onChange: setFrontTab }),
              frontTab === 'normal' && result.normal === null ? h(Notice, { tone: 'warn' }, t('tryrun.noNormal')) : null,
              text ? h('div', { className: 'pj-tryrun-box' }, h(RawText, { text, mono: false })) : h('p', { className: 'pj-muted' }, t('tryrun.preview.empty')))
          } else {
            const list = result.requests && Array.isArray(result.requests.list) ? result.requests.list : []
            const current = list.find(item => item.id === request) || list[0]
            content = current
              ? h('div', { className: 'pj-prompt' },
                h('div', { className: 'pj-prompt-head' }, h('span', null, t('prompt.request') + '：'),
                  h(Dropdown, { label: t('prompt.request'), value: current.id, options: list.map(item => ({ value: item.id, label: messageText(item.label), hint: num(item.chars) })), onChange: setRequest })),
                h('p', { className: 'pj-muted' }, t('prompt.total', { chars: num(current.chars) }) + (current.model ? ' · ' + current.model : '')),
                current.id === 'writer' ? h(Notice, { tone: 'info' }, t('tryrun.promptNote')) : null,
                h('div', { className: 'pj-tree' }, current.tree.map(node => h(parts.PromptNode, { key: node.id, node }))))
              : h('p', { className: 'pj-muted' }, t('tryrun.noPrompt'))
          }
          return h('div', { className: 'pj-tryrun-result' },
            head, tabs,
            extraNotes.length ? h('ul', { className: 'pj-notes' }, extraNotes.map((note, index) => h('li', { key: index }, '⚠ ' + messageText(note)))) : null,
            content)
        }

        return { PreviewTab, TryrunTab }
      }

      return { previewOptions, initialAnswer, defaultText, answerValue, createTryrunViews }
    })()
    // ---- src/client/rule-editor.js ----
    const __m_src_client_rule_editor = (() => {
      // 規則編輯器（介面.md §8.4）：用宿主的 openOverlay 開成一層浮層。
      // - 左側原文：純文字框加行號；有錯誤、警告的行，行號標錯誤色、警告色。
      // - 停止打字約 0.3 秒後在瀏覽器重跑載入檢查（core/rule-text.js），環境來自查詢 editor-context，和寫作流程同一份。
      // - 右側分頁：JSON 樹（唯讀，點節點跳到原文）、錯誤（錯誤在前、警告在後，點一條跳到那一行）、
      //   預覽、試跑（tryrun.js，M8b）。從規則區按「試跑」打開時直接停在試跑分頁。
      // - 試跑的編號和「這次編輯期間不再詢問」記在編輯器裡；關掉編輯器時送 tryrun/stop 丟掉試跑結果。
      // - 套用：有錯誤時停用；卡片在編輯期間被改過時三選一（重新讀取／先存成草稿／取消）。
      // - 關閉（✕ 或 Esc）：有還沒存的修改時三選一（存草稿／丟棄／取消）。
      // - 浮層寬度（視窗寬度 − 32px）不到 720px 時改成一排分頁（原文、樹、錯誤、預覽、試跑），存草稿和套用固定在底部；原文分頁頂端提示一次可以請工作台 Agent 改。
      const { t, messageText } = __m_src_client_strings
      const { checkRuleText, formatRuleText } = __m_lib_core_rule_text
      const { nodeOfPath } = __m_lib_core_json_locate
      const { starterText } = __m_lib_core_starters
      const { ruleTextTooLong } = __m_lib_core_drafts
      const { createTryrunViews } = __m_src_client_tryrun

      const CHECK_DELAY = 300
      const NARROW = 720
      const HINT_KEY = 'dsh-tavern-prejudge:editor-narrow-hint'

      /** 每一行開頭的字元位置。 */
      function lineStarts(text) {
        const starts = [0]
        for (let index = 0; index < text.length; index++) if (text[index] === '\n') starts.push(index + 1)
        return starts
      }

      /** 字元位置 → { line, col }（都從 1 開始）。 */
      function cursorOf(text, offset) {
        const before = text.slice(0, Math.max(0, offset))
        const line = (before.match(/\n/g) || []).length + 1
        return { line, col: offset - (before.lastIndexOf('\n') + 1) + 1 }
      }

      /** 每一行標記：錯誤優先於警告。回傳 Map 行號 → 'error'|'warn'。 */
      function lineMarks(check) {
        const marks = new Map()
        if (!check) return marks
        for (const item of check.warnings) if (item.line) marks.set(item.line, 'warn')
        for (const item of check.errors) if (item.line) marks.set(item.line, 'error')
        return marks
      }

      /** 樹節點的標籤：鍵名、陣列項有 id／type 時帶上（例如「[0] route · fuzzy」）、容器的項數、基本值的內容。 */
      function treeLabel(node, text) {
        const key = node.key === null ? t('editor.errors.root') : typeof node.key === 'number' ? '[' + node.key + ']' : node.key
        if (node.kind === 'object' || node.kind === 'array') {
          let extra = ''
          if (node.kind === 'object' && typeof node.key === 'number') {
            const pick = name => {
              const child = node.children.find(item => item.key === name && item.kind === 'string')
              return child ? text.slice(child.start + 1, child.end - 1) : null
            }
            extra = [pick('id'), pick('type')].filter(Boolean).join(' · ')
          }
          return { key, extra, count: node.children.length, value: null }
        }
        const raw = text.slice(node.start, node.end)
        return { key, extra: '', count: null, value: raw.length > 60 ? raw.slice(0, 60) + '…' : raw }
      }

      /** 搜尋樹：回傳要顯示的路徑集合（符合的節點和它們的上層）；query 空白時回傳 null（全部顯示）。 */
      function treeMatches(root, query, text) {
        const needle = String(query || '').trim().toLowerCase()
        if (!needle || !root) return null
        const keep = new Set()
        const walk = (node, chain) => {
          const label = treeLabel(node, text)
          const hit = String(label.key).toLowerCase().includes(needle) || (label.value !== null && text.slice(node.start, node.end).toLowerCase().includes(needle))
          if (hit) { keep.add(node.path); for (const path of chain) keep.add(path) }
          for (const child of node.children || []) walk(child, [...chain, node.path])
        }
        walk(root, [])
        return keep
      }

      function createRuleEditor(React, { ui, store, parts, records }) {
        const h = React.createElement
        const { Button, Tag, Notice, Frame, confirm } = ui
        const trial = createTryrunViews(React, { ui, store, parts, records })

        const errorText = error => messageText((error && error.message) || String(error))
        // 比對的是後端原本的訊息（還沒照介面語言轉）
        const isConflict = error => !!error && (error.code === 'PJ_CARD_CHANGED' || /卡片在編輯期間被改過了/.test(String(error.message || '')))

        /**
         * 打開編輯器：start 是 active（生效中的規則）、draft（草稿）、starter（建立規則，starter 是起點 id）；
         * tab 是一開始停在哪個右側分頁（規則區的「試跑」傳 tryrun）。
         */
        function open({ gameId, scope, start = 'active', starter = 'blank', tab = null }) {
          if (!ui.tavernUi || typeof ui.tavernUi.openOverlay !== 'function') return null
          return ui.tavernUi.openOverlay({ gameId, dismissible: false, render: ({ close }) => h(Editor, { gameId, scope, start, starter, close, initialTab: tab }) })
        }

        function Tree({ root, text, marks, onPick }) {
          const [query, setQuery] = React.useState('')
          // 第一層預設展開、更深的預設收合；toggled 記使用者點過的節點（點一下就和預設相反）
          const [toggled, setToggled] = React.useState(() => new Set())
          if (!root) return h('p', { className: 'pj-muted' }, t('editor.tree.empty'))
          const matches = treeMatches(root, query, text)
          const toggle = path => setToggled(current => { const next = new Set(current); if (next.has(path)) next.delete(path); else next.add(path); return next })
          const row = (node, depth) => {
            if (matches && !matches.has(node.path)) return null
            const label = treeLabel(node, text)
            const container = node.children && node.children.length > 0
            const expanded = container && (matches ? true : (depth === 0) !== toggled.has(node.path))
            const mark = marks.get(node.path)
            return h('li', { key: node.path || '(root)' },
              h('div', { className: 'pj-jtree-row' + (mark ? ' pj-tone-' + mark : ''), style: { paddingLeft: (depth * 14) + 'px' } },
                container
                  ? h('button', { type: 'button', className: 'pj-jtree-caret', 'aria-expanded': expanded, 'aria-label': label.key, onClick: () => toggle(node.path) }, expanded ? '▾' : '▸')
                  : h('span', { className: 'pj-jtree-caret', 'aria-hidden': true }),
                h('button', { type: 'button', className: 'pj-jtree-node', onClick: () => onPick(node) },
                  mark ? h('span', { className: 'pj-jtree-mark' }, mark === 'error' ? '✖ ' : '⚠ ') : null,
                  h('span', { className: 'pj-jtree-key' }, label.key),
                  label.extra ? h('span', { className: 'pj-muted' }, ' ' + label.extra) : null,
                  label.count !== null ? h('span', { className: 'pj-muted' }, '（' + label.count + '）') : null,
                  label.value !== null ? h('span', { className: 'pj-jtree-value' }, label.value) : null)),
              expanded ? h('ul', { className: 'pj-jtree-list' }, node.children.map(child => row(child, depth + 1))) : null)
          }
          const list = h('ul', { className: 'pj-jtree-list pj-jtree-root' }, (root.children || []).map(child => row(child, 0)))
          return h('div', { className: 'pj-jtree' },
            h('input', { type: 'search', className: 'pj-search-input pj-jtree-search', 'aria-label': t('editor.tree.search'), placeholder: '🔍 ' + t('editor.tree.search'), value: query, onChange: event => setQuery(event.target.value) }),
            matches && !matches.size ? h('p', { className: 'pj-muted' }, t('editor.tree.noMatch')) : list)
        }

        function Problems({ check, onLine }) {
          if (!check) return h(Frame, { state: 'loading' })
          const items = [...check.errors.map(item => ({ ...item, tone: 'error' })), ...check.warnings.map(item => ({ ...item, tone: 'warn' }))]
          if (!items.length) return h('p', { className: 'pj-muted' }, t('editor.errors.none'))
          return h('ul', { className: 'pj-problems' }, items.map((item, index) => h('li', { key: index, className: 'pj-problem pj-tone-' + item.tone },
            h('button', { type: 'button', className: 'pj-problem-btn', onClick: () => onLine(item.line, item.path) },
              h('span', { className: 'pj-problem-path' }, (item.tone === 'error' ? '✖ ' : '⚠ ') + (item.path || t('editor.errors.root'))),
              h('span', { className: 'pj-problem-msg' }, messageText(item.message)),
              item.line ? h('span', { className: 'pj-muted pj-problem-line' }, t('editor.errors.line', { line: item.line })) : null))))
        }

        function Editor({ gameId, scope, start, starter, close: closeOverlay, initialTab }) {
          const [load, setLoad] = React.useState({ state: 'loading' })
          const [text, setText] = React.useState('')
          const [baseline, setBaseline] = React.useState(null)
          const [lastAction, setLastAction] = React.useState('same')
          const [fromDraft, setFromDraft] = React.useState(start === 'draft')
          const [revision, setRevision] = React.useState(null)
          const [base, setBase] = React.useState(null) // 這份內容從哪一版規則改來的（規則雜湊）；null = 舊草稿沒有記
          const [check, setCheck] = React.useState(null)
          const [checking, setChecking] = React.useState(true)
          const [good, setGood] = React.useState(null) // 最後一次解析成功的 { root, text, nodes }
          const [cursor, setCursor] = React.useState({ line: 1, col: 1 })
          const [tab, setTab] = React.useState(initialTab || 'tree')
          // 試跑：這次編輯期間的試跑編號、「不再詢問」；關掉編輯器就丟掉
          const [trialId, setTrialIdState] = React.useState(null)
          const trialIdRef = React.useRef(null)
          const setTrialId = id => { trialIdRef.current = id; setTrialIdState(id) }
          const [noAsk, setNoAsk] = React.useState(false)
          const close = () => {
            const id = trialIdRef.current
            if (id) store.action('tryrun/stop', { gameId, id }).catch(() => {})
            closeOverlay()
          }
          const [split, setSplit] = React.useState(55)
          const [expanded, setExpanded] = React.useState(false)
          const [narrow, setNarrow] = React.useState(false)
          const [message, setMessage] = React.useState(null) // { tone, text }
          const [busy, setBusy] = React.useState(false)
          const [hint, setHint] = React.useState(false)
          const area = React.useRef(null)
          const gutter = React.useRef(null)
          const rootRef = React.useRef(null)
          const bodyRef = React.useRef(null)
          const pendingJump = React.useRef(null)

          const loadAll = async () => {
            setLoad({ state: 'loading' })
            try {
              const [rule, context, draft] = await Promise.all([
                store.fetch('rule', { gameId, scope }),
                store.fetch('editor-context', { gameId }),
                start === 'draft' ? store.fetch('draft', { gameId, scope }) : Promise.resolve(null),
              ])
              let initial
              if (start === 'draft' && draft) initial = draft.text
              else if (start === 'starter') initial = starterText(starter) || starterText('blank')
              else initial = rule.text || starterText('blank')
              setText(initial)
              setBaseline(start === 'starter' ? null : initial)
              setLastAction(start === 'draft' && draft ? 'draft' : 'same')
              setFromDraft(start === 'draft' && !!draft)
              setRevision(rule.revision ?? null)
              setBase(start === 'draft' && draft ? draft.base ?? null : rule.hash ?? null)
              setLoad({ state: 'ready', rule, env: context.env })
            } catch (error) {
              setLoad({ state: 'error', message: errorText(error) })
            }
          }
          React.useEffect(() => { loadAll() }, [])

          // 停止打字約 0.3 秒後重跑載入檢查
          React.useEffect(() => {
            if (load.state !== 'ready') return undefined
            setChecking(true)
            const timer = setTimeout(() => {
              const result = checkRuleText(text, load.env, scope)
              setCheck(result)
              setChecking(false)
              if (result.root) setGood({ root: result.root, nodes: result.nodes, text })
            }, CHECK_DELAY)
            return () => clearTimeout(timer)
          }, [text, load.state])

          // 寬度：浮層放不下 720px 時改成窄版。看視窗寬度（浮層寬度 = 視窗寬度 − 32px），不看浮層本身，免得切換後寬度又變、來回跳
          React.useEffect(() => {
            if (typeof window === 'undefined') return undefined
            const measure = () => setNarrow(window.innerWidth - 32 < NARROW)
            measure()
            window.addEventListener('resize', measure)
            return () => window.removeEventListener('resize', measure)
          }, [])
          // 窄版預設停在原文分頁；回到寬版時原文在左邊，右側改回 JSON 樹
          React.useEffect(() => {
            if (!narrow) { if (tab === 'source') setTab('tree'); return }
            if (!initialTab) setTab('source')
            try { if (typeof localStorage !== 'undefined' && !localStorage.getItem(HINT_KEY)) { setHint(true); localStorage.setItem(HINT_KEY, '1') } } catch (error) { /* 不能存就算了 */ }
          }, [narrow])

          // 跳到原文某一段：窄版先切到原文分頁，畫好後再選取
          React.useEffect(() => {
            const jump = pendingJump.current
            const node = area.current
            if (!jump || !node) return
            pendingJump.current = null
            node.focus()
            node.setSelectionRange(jump.start, jump.end)
            const lineHeight = parseFloat(typeof getComputedStyle === 'function' ? getComputedStyle(node).lineHeight : '') || 20
            node.scrollTop = Math.max(0, (jump.line - 3) * lineHeight)
            setCursor(cursorOf(text, jump.start))
          })
          const [, force] = React.useState(0)
          const jumpTo = (start, end, line) => {
            pendingJump.current = { start, end, line }
            if (narrow) setTab('source')
            force(value => value + 1)
          }
          const jumpLine = line => {
            if (!line) return
            const starts = lineStarts(text)
            const begin = starts[line - 1] ?? 0
            const end = (starts[line] ?? text.length + 1) - 1
            jumpTo(begin, Math.max(begin, end), line)
          }
          const jumpNode = node => {
            // 樹可能是上一次解析的結果：原文變了就只跳行
            if (good && good.text === text) jumpTo(node.start, node.end, node.line)
            else jumpLine(node.line)
          }

          const dirty = baseline === null || text !== baseline
          const stateTag = dirty ? 'dirty' : lastAction
          const rule = load.rule
          const errors = check ? check.errors.length : 0
          const warnings = check ? check.warnings.length : 0
          const canApply = !!check && !checking && check.ok && !busy && !(scope === 'card' && rule && !rule.writable)

          const saveDraft = async () => {
            if (ruleTextTooLong(text)) { setMessage({ tone: 'error', text: t('editor.tooLongDraft') }); return false }
            setBusy(true)
            try {
              await store.action('rule/save-draft', { gameId, scope, text, ...(base === null ? {} : { base }) })
              setBaseline(text)
              setLastAction('draft')
              setFromDraft(true)
              setMessage({ tone: 'info', text: t('editor.draftSaved') })
              return true
            } catch (error) {
              setMessage({ tone: 'error', text: errorText(error) })
              return false
            } finally { setBusy(false) }
          }

          const apply = async () => {
            if (!canApply) return
            if (ruleTextTooLong(text)) { setMessage({ tone: 'error', text: t('editor.tooLongApply') }); return }
            setBusy(true)
            try {
              const result = await store.action('rule/apply', { gameId, scope, text, revision })
              if (result && Number.isSafeInteger(result.revision)) setRevision(result.revision)
              if (result && typeof result.hash === 'string') { setBase(result.hash); setLoad(current => ({ ...current, rule: { ...current.rule, hash: result.hash } })) }
              setBaseline(text)
              setLastAction('applied')
              setFromDraft(false)
              setMessage({ tone: 'info', text: t('editor.applied') })
            } catch (error) {
              if (scope === 'card' && isConflict(error)) {
                setBusy(false)
                const { value } = await confirm({ gameId, title: t('editor.conflictTitle'), body: t('editor.conflictBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'draft', label: t('editor.conflictDraft') }, { value: 'reload', label: t('editor.conflictReload'), danger: true }] })
                if (value === 'reload') await loadAllActive()
                else if (value === 'draft') await saveDraft()
                return
              }
              setMessage({ tone: 'error', text: errorText(error) })
            } finally { setBusy(false) }
          }

          // 重新讀取：丟掉這裡的修改，換成卡片現在的規則
          const loadAllActive = async () => {
            try {
              const fresh = await store.fetch('rule', { gameId, scope })
              const next = fresh.text || starterText('blank')
              setText(next)
              setBaseline(next)
              setLastAction('same')
              setFromDraft(false)
              setRevision(fresh.revision ?? null)
              setBase(fresh.hash ?? null)
              setLoad(current => ({ ...current, rule: fresh }))
              setMessage(null)
            } catch (error) { setMessage({ tone: 'error', text: errorText(error) }) }
          }

          const format = () => {
            if (!check || check.syntax) { setMessage({ tone: 'error', text: t('editor.formatFail') }); return }
            setText(formatRuleText(check.value))
          }

          const requestClose = async () => {
            if (load.state !== 'ready' || !dirty) { close(); return }
            const { value } = await confirm({ gameId, title: t('editor.closeTitle'), body: t('editor.closeBody'), actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'discard', label: t('editor.closeDiscard'), danger: true }, { value: 'draft', label: t('editor.closeDraft'), primary: true }] })
            if (value === 'discard') close()
            else if (value === 'draft' && await saveDraft()) close()
          }
          const closeRef = React.useRef(requestClose)
          closeRef.current = requestClose
          React.useEffect(() => {
            if (typeof document === 'undefined') return undefined
            const onKey = event => {
              if (event.key !== 'Escape') return
              // 確認框開著時由確認框處理
              if (document.querySelector('.pj-confirm')) return
              event.preventDefault()
              closeRef.current()
            }
            document.addEventListener('keydown', onKey)
            return () => document.removeEventListener('keydown', onKey)
          }, [])

          // 拖動分隔線
          const startDrag = event => {
            const body = bodyRef.current
            if (!body) return
            event.preventDefault()
            const rect = body.getBoundingClientRect()
            const move = moveEvent => {
              const x = (moveEvent.touches ? moveEvent.touches[0].clientX : moveEvent.clientX) - rect.left
              setSplit(Math.min(80, Math.max(20, (x / rect.width) * 100)))
            }
            const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); document.removeEventListener('touchmove', move); document.removeEventListener('touchend', up) }
            document.addEventListener('mousemove', move)
            document.addEventListener('mouseup', up)
            document.addEventListener('touchmove', move)
            document.addEventListener('touchend', up)
          }

          const created = start === 'starter' && !(rule && rule.declared) && lastAction !== 'applied'
          const titleKey = created ? (scope === 'card' ? 'editor.title.createCard' : 'editor.title.createGame') : (scope === 'card' ? 'editor.title.card' : 'editor.title.game')
          const title = t(titleKey) + (fromDraft ? t('editor.title.draft') : '') + (rule && rule.cardName ? ' · ' + rule.cardName : '')

          const head = h('div', { className: 'pj-editor-head' },
            h('h2', { className: 'pj-overlay-title' }, title),
            load.state === 'ready' ? h(Tag, { tone: stateTag === 'dirty' ? 'warn' : stateTag === 'applied' ? 'ok' : 'muted' }, t('editor.state.' + stateTag)) : null,
            h(Button, { kind: 'icon', onClick: requestClose, 'aria-label': t('editor.close'), title: t('editor.close') }, '✕'))

          if (load.state !== 'ready') {
            return h('div', { className: 'pj-root pj-overlay pj-editor', role: 'dialog', 'aria-label': title, ref: rootRef },
              head,
              h('div', { className: 'pj-overlay-body' }, load.state === 'loading'
                ? h(Frame, { state: 'loading' })
                : h(Frame, { state: 'error', message: t('editor.loadFail', { message: load.message }), onRetry: loadAll })))
          }

          const marks = lineMarks(check)
          const lineCount = lineStarts(text).length
          const treeMarks = new Map()
          if (check && good) {
            for (const item of check.warnings) { const node = nodeOfPath(good.nodes, item.path); if (node) treeMarks.set(node.path, 'warn') }
            for (const item of check.errors) { const node = nodeOfPath(good.nodes, item.path); if (node) treeMarks.set(node.path, 'error') }
          }

          const source = h('div', { className: 'pj-editor-source' },
            narrow && hint ? h(Notice, { tone: 'info' }, t('editor.narrowHint')) : null,
            h('div', { className: 'pj-editor-code' },
              h('div', { className: 'pj-editor-gutter', ref: gutter, 'aria-hidden': true },
                Array.from({ length: lineCount }, (_, index) => {
                  const mark = marks.get(index + 1)
                  return h('div', { key: index, className: 'pj-editor-ln' + (mark ? ' pj-tone-' + mark : '') }, (mark === 'error' ? '✖' : '') + (index + 1))
                })),
              h('textarea', {
                ref: area, className: 'pj-editor-text', value: text, spellCheck: false, wrap: 'off', 'aria-label': t('editor.tab.source'),
                onChange: event => { setText(event.target.value); setCursor(cursorOf(event.target.value, event.target.selectionStart)) },
                onSelect: event => setCursor(cursorOf(event.target.value, event.target.selectionStart)),
                onScroll: event => { if (gutter.current) gutter.current.scrollTop = event.target.scrollTop },
                onKeyDown: event => {
                  // Tab 鍵插兩個空白，不跳出文字框
                  if (event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return
                  event.preventDefault()
                  const node = event.target
                  const begin = node.selectionStart
                  const next = text.slice(0, begin) + '  ' + text.slice(node.selectionEnd)
                  setText(next)
                  pendingJump.current = { start: begin + 2, end: begin + 2, line: cursorOf(next, begin).line }
                },
              })))

          const treeView = h('div', { className: 'pj-editor-pane' },
            check && check.syntax && good ? h(Notice, { tone: 'warn' }, t('editor.tree.stale')) : null,
            h(Tree, { root: good ? good.root : null, text: good ? good.text : text, marks: treeMarks, onPick: jumpNode }))
          const problems = h('div', { className: 'pj-editor-pane' }, h(Problems, { check, onLine: line => jumpLine(line) }))
          const goodValue = check && check.value !== undefined && !check.syntax ? check.value : null
          const ok = !!check && !checking && check.ok
          const session = { trialId, setTrialId, trialIdRef, noAsk, setNoAsk }
          const previewView = h('div', { className: 'pj-editor-pane' }, h(trial.PreviewTab, { gameId, scope, text, value: goodValue, ok, trialId }))
          const tryrunView = h('div', { className: 'pj-editor-pane' }, h(trial.TryrunTab, { gameId, scope, text, value: goodValue, ok, session }))

          const tabs = (narrow ? ['source'] : []).concat(['tree', 'errors', 'preview', 'tryrun'])
          const tabBar = h('div', { className: 'pj-editor-tabs', role: 'tablist' },
            tabs.map(value => h('button', {
              key: value, type: 'button', role: 'tab', 'aria-selected': tab === value,
              className: 'pj-editor-tab' + (tab === value ? ' pj-on' : ''),
              onClick: () => setTab(value),
            }, value === 'errors' ? t('editor.tab.errorsCount', { n: errors + warnings }) : t('editor.tab.' + value))),
            narrow ? null : h(Button, { kind: 'small', onClick: () => setExpanded(!expanded) }, expanded ? t('editor.shrink') : t('editor.expand')))
          // 試跑分頁一直掛著（切走再切回來，作答到一半的內容還在），只是不顯示
          const pane = h(React.Fragment, null,
            tab === 'source' ? source : tab === 'tree' ? treeView : tab === 'errors' ? problems : tab === 'preview' ? previewView : null,
            h('div', { className: 'pj-editor-keep', hidden: tab !== 'tryrun' }, tryrunView))

          const applyButton = h(Button, { kind: 'primary', onClick: apply, disabled: !canApply, title: !canApply && errors ? t('editor.applyBlocked', { n: errors }) : undefined }, t('editor.apply'))
          const draftButton = h(Button, { onClick: saveDraft, disabled: busy }, t('editor.saveDraft'))
          const notices = h(React.Fragment, null,
            scope === 'card' && rule.usesCopy ? h(Notice, { tone: 'info' }, t('editor.copyNote')) : null,
            rule.busy ? h(Notice, { tone: 'info' }, t('editor.busy')) : null,
            base !== null && typeof rule.hash === 'string' && base !== rule.hash ? h(Notice, { tone: 'warn', action: h(Button, { kind: 'small', onClick: () => setBase(rule.hash) }, t('editor.draftStaleOk')) }, t('editor.draftStale')) : null,
            message ? h(Notice, { tone: message.tone === 'error' ? 'error' : 'info' }, message.text) : null)
          const counts = t('editor.status.counts', { errors, warnings })
          const status = h('div', { className: 'pj-editor-status' },
            narrow ? null : h('span', null, t('editor.status.pos', cursor)),
            narrow
              ? h('button', { type: 'button', className: 'pj-btn-link pj-editor-counts', onClick: () => setTab('errors') }, counts)
              : h('span', { className: 'pj-editor-counts' }, counts),
            narrow ? null : h('span', { className: 'pj-muted' }, checking ? t('editor.status.checking') : t('editor.status.done')))

          return h('div', { className: 'pj-root pj-overlay pj-editor' + (narrow ? ' pj-editor-narrow' : ''), role: 'dialog', 'aria-label': title, ref: rootRef },
            head,
            h('div', { className: 'pj-editor-toolbar' },
              h(Button, { kind: 'small', onClick: format }, t('editor.format')),
              narrow ? null : h('span', { className: 'pj-actions' }, draftButton, applyButton)),
            notices,
            narrow
              ? h('div', { className: 'pj-editor-body pj-editor-single', ref: bodyRef }, tabBar, pane)
              : h('div', { className: 'pj-editor-body', ref: bodyRef },
                expanded ? null : h('div', { className: 'pj-editor-left', style: { flexBasis: split + '%' } }, source),
                expanded ? null : h('div', { className: 'pj-editor-split', role: 'separator', 'aria-orientation': 'vertical', onMouseDown: startDrag, onTouchStart: startDrag }),
                h('div', { className: 'pj-editor-right' }, tabBar, pane)),
            status,
            narrow ? h('div', { className: 'pj-editor-foot' }, draftButton, applyButton) : null)
        }

        return { open }
      }

      return { lineStarts, cursorOf, lineMarks, treeLabel, treeMatches, createRuleEditor }
    })()
    // ---- src/client/template.js ----
    const __m_src_client_template = (() => {
      // B5 模板分頁（介面.md §8.7）：這一局現在的設定會組出的提示詞結構，材料是〔 〕佔位。
      // 兩種檢視：「完整」照送出的順序拼好整份訊息（預設，看總覽）；「結構」和「紀錄 › 提示詞」一樣是結構樹，
      // 每段標用到的固定文字從哪一層來，點來源跳到那一層的分頁並搜尋那一項。

      const { t, num, messageText } = __m_src_client_strings
      const { layerLabel, textLabel } = __m_src_client_settings_fields

      const LAYER_ORDER = ['game', 'card', 'user', 'builtin']

      /** 分段選擇的選項：寫作、判定、潤飾、分卷摘要（後兩份摘要併成一項）。 */
      function templateViews(list) {
        const ids = (Array.isArray(list) ? list : []).map(item => item.id)
        const views = [{ value: 'writer', label: t('tpl.writer') }]
        if (ids.includes('judge')) views.push({ value: 'judge', label: t('tpl.judge') })
        if (ids.includes('polish')) views.push({ value: 'polish', label: t('tpl.polish') })
        if (ids.some(id => id.startsWith('summary'))) views.push({ value: 'summary', label: t('tpl.summary') })
        return views
      }

      /** 一段的來源層（去重，本局在前）。 */
      function layersOf(sources) {
        const set = new Set((sources || []).map(item => item.layer))
        return LAYER_ORDER.filter(layer => set.has(layer))
      }

      /** 完整檢視的純文字（複製全部用）：每則訊息前面一行角色。 */
      function fullText(messages) {
        return (Array.isArray(messages) ? messages : []).map(message => '── ' + message.role + ' ──\n' + message.text).join('\n\n')
      }

      function createTemplate(React, { ui, hooks }) {
        const h = React.createElement
        const { Collapsible, RawText, Frame, Segmented, Tag, Button, Notice } = ui
        const { useQuery } = hooks

        function SourceTags({ sources }) {
          const layers = layersOf(sources)
          if (!layers.length) return null
          return h('span', { className: 'pj-tpl-tags' }, layers.map(layer => h(Tag, { key: layer, tone: layer === 'builtin' ? 'muted' : 'accent' }, layerLabel(layer))))
        }

        function SourceList({ sources, onGoto }) {
          if (!sources || !sources.length) return null
          return h('ul', { className: 'pj-tpl-sources' }, sources.map(item => h('li', { key: item.path },
            h('span', null, textLabel(item.path)), ' ',
            h(Button, { kind: 'link', onClick: () => onGoto(item.layer, item.path) }, t('tpl.from', { layer: layerLabel(item.layer) })))))
        }

        function Node({ node, depth, onGoto }) {
          const info = h('span', { className: 'pj-tree-info' }, t('prompt.chars', { n: num(node.chars) }), ' ', node.sources ? h(SourceTags, { sources: node.sources }) : null)
          const className = 'pj-tree-node' + (depth ? ' pj-tree-nested' : '')
          if (Array.isArray(node.children)) {
            return h(Collapsible, { title: messageText(node.label), info, className }, () => node.children.map(child => h(Node, { key: child.id, node: child, depth: depth + 1, onGoto })))
          }
          return h(Collapsible, { title: messageText(node.label), info, className: className + ' pj-tree-leaf' },
            () => h(React.Fragment, null, node.empty && !node.text ? h('p', { className: 'pj-muted' }, messageText(node.empty)) : h(RawText, { text: node.text || '' }), h(SourceList, { sources: node.sources, onGoto })))
        }

        function Tree({ entry, onGoto }) {
          return h('div', { className: 'pj-tree' }, entry.tree.map(node => h(Node, { key: node.id, node, depth: 0, onGoto })))
        }

        function Full({ entry }) {
          return h('div', { className: 'pj-tpl-full' }, (entry.messages || []).map((message, index) => h('div', { key: index, className: 'pj-tpl-message' },
            h('div', { className: 'pj-tpl-role' }, message.role),
            h(RawText, { text: message.text }))))
        }

        /** B5。onGoto(layer, path)：跳到那一層的分頁、搜尋那一項。 */
        function TemplateTab({ gameId, onGoto }) {
          const read = useQuery('template', { gameId })
          const [view, setView] = React.useState('writer')
          const [mode, setMode] = React.useState('full')
          const [copied, setCopied] = React.useState('')
          if (read.loading && !read.data) return h(Frame, { state: 'loading' })
          if (read.error && !read.data) return h(Frame, { state: 'error', message: read.error, onRetry: read.reload })
          const data = read.data
          if (!data || !Array.isArray(data.list)) return h(Frame, { state: 'loading' })
          const views = templateViews(data.list)
          const current = views.some(item => item.value === view) ? view : 'writer'
          const entries = current === 'summary' ? data.list.filter(item => item.id.startsWith('summary')) : data.list.filter(item => item.id === current)
          const writer = data.list.find(item => item.id === 'writer')
          const copyAll = async () => {
            const text = entries.map(entry => (entries.length > 1 ? '【' + messageText(entry.label) + '】\n' : '') + fullText(entry.messages)).join('\n\n')
            try {
              if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.writeText) { setCopied(t('set.copy.noClipboard')); return }
              await navigator.clipboard.writeText(text)
              setCopied(t('set.copy.copied'))
            } catch (error) { setCopied(messageText((error && error.message) || String(error))) }
          }
          return h('div', { className: 'pj-tpl' },
            h(Segmented, { label: t('tpl.request'), size: 'mini', value: current, onChange: next => { setCopied(''); setView(next) }, options: views }),
            h('div', { className: 'pj-tpl-bar' },
              h(Segmented, { label: t('tpl.view'), size: 'mini', value: mode, onChange: setMode, options: [{ value: 'full', label: t('tpl.full') }, { value: 'tree', label: t('tpl.tree') }] }),
              mode === 'full' ? h(Button, { kind: 'small', onClick: copyAll }, t('tpl.copyAll')) : null),
            copied ? h('p', { className: 'pj-muted', role: 'status' }, copied) : null,
            h('p', { className: 'pj-muted' }, t(data.mode === 'active' ? 'tpl.intro' : 'tpl.introPassthrough')),
            current === 'writer' && writer && Array.isArray(writer.notes) && writer.notes.length
              ? h(Notice, { tone: 'info' }, writer.notes.map(messageText).join('；')) : null,
            entries.map(entry => h('section', { key: entry.id, className: 'pj-tpl-entry' },
              entries.length > 1 ? h('div', { className: 'pj-set-subtitle' }, messageText(entry.label) + ' · ' + t('prompt.chars', { n: num(entry.chars) })) : h('p', { className: 'pj-muted' }, t('prompt.total', { chars: num(entry.chars) })),
              mode === 'full' ? h(Full, { entry }) : h(Tree, { entry, onGoto }))))
        }

        return { TemplateTab }
      }

      return { templateViews, layersOf, fullText, createTemplate }
    })()
    // ---- src/client/store.js ----
    const __m_src_client_store = (() => {
      // 瀏覽器端唯一的 store（架構.md §5.6、介面.md §1.3）：以「查詢名稱＋參數」當鍵。
      // - 畫面用 useQuery 讀、store.action 改，畫面自己不呼叫 callHost。
      // - 訂閱每局的 pj-rev：版本表哪幾項變大，就重查畫面正在用、而且依賴那幾項的查詢；沒人用的只標成過期，下次用到再查。
      // - 訂閱每局的 pj-progress：A2 直接讀；開始、結束、已完成階段數變了時重查狀態和生成中的紀錄。
      // - 導覽目標 nav（介面 §9.1）：跳轉一律 navigate()，先設 nav 再打開面板；面板讀到後清掉。
      // - 不做「先假設成功」的畫面更新：資料一律以後端回傳為準。

      const { PLUGIN_ID } = __m_src_client_plugin_id
      const { setLanguage, onLanguage, messageText, LANGUAGES } = __m_src_client_strings

      const PANEL_ID = 'prejudge'

      // 介面語言（設定 display.language）：查到 status、settings 時跟著更新；記在這台瀏覽器，下次還沒查到資料前先用它，免得閃一下
      const LANGUAGE_KEY = PLUGIN_ID + ':language'

      function restoreLanguage() {
        try {
          const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LANGUAGE_KEY) : null
          if (LANGUAGES.includes(saved)) setLanguage(saved)
        } catch (ignored) {}
      }

      /** 從查詢結果取出介面語言；不是這兩種查詢時回傳 null。 */
      function languageOf(name, data) {
        const display = !data ? null : name === 'status' ? data.display : name === 'settings' ? data.value && data.value.display : null
        return display && LANGUAGES.includes(display.language) ? display.language : null
      }

      function learnLanguage(name, data) {
        const language = languageOf(name, data)
        if (!language) return
        setLanguage(language)
        try { if (typeof localStorage !== 'undefined') localStorage.setItem(LANGUAGE_KEY, language) } catch (ignored) {}
      }

      /** 每個查詢依賴版本表的哪幾項（架構 §5.2）。 */
      const QUERY_DEPS = {
        status: ['status', 'records', 'alerts', 'card', 'game', 'user'],
        turns: ['records', 'status'],
        record: ['records', 'card', 'game', 'user'],
        'last-request': ['request', 'game', 'user', 'card'],
        volumes: ['volumes', 'status', 'user'],
        settings: ['game', 'card', 'user', 'status'],
        template: ['game', 'card', 'user', 'status', 'volumes'],
        'model/reasoning': [],
        rule: ['card', 'game', 'user', 'status'],
        draft: ['card', 'game', 'user'],
        'editor-context': ['card', 'game', 'user'],
      }

      const MAX_IDLE_ENTRIES = 200

      function keyOf(name, args) {
        return name + ' ' + JSON.stringify(args || {})
      }

      function messageOf(error) {
        if (!error) return '未知錯誤'
        if (typeof error === 'string') return error
        return error.message || error.code || '未知錯誤'
      }

      /**
       * 版本表裡變大的項目。之前沒收過（這局在這次啟動後第一次推送）時每一項都算變了：
       * 宿主 watchState 一開始給的是 null，不這樣算的話第一次推送會被漏掉。
       */
      function changedKeys(previous, next) {
        if (!next) return []
        if (!previous) return Object.keys(next)
        return Object.keys(next).filter(key => next[key] !== previous[key])
      }

      /**
       * 依宿主設定、本插件收不到變更通知的查詢（M9a：status 帶敘事阻尼器開關）：
       * 畫面重新掛上（例如從別的面板、別張卡切回來）和視窗回到前景時重查，已有的資料先照舊顯示。
       */
      const REFRESH_ON_SHOW = ['status']
      /**
       * 會跟著卡片變的查詢：平常靠 onCardChanged 推 pj-rev，畫面重新掛上時再重查一次，免得漏接。
       * 視窗回到前景時不重查，免得打斷正在改的設定。
       */
      const REFRESH_ON_MOUNT = [...REFRESH_ON_SHOW, 'rule', 'settings', 'template']
      // 同一項 2 秒內不重查（同時掛上好幾個畫面時只查一次）
      const REFRESH_GAP_MS = 2000

      function createStore(ui) {
        const entries = new Map() // key → { key, name, args, data, error, loading, stale, seq, listeners }
        const games = new Map() // gameId → { rev, progress, progressListeners }
        const tryruns = new Map() // gameId → { data, listeners }：試跑進度 pj-tryrun，只有規則編輯器訂閱（架構 §5.2）
        let nav = null
        const navListeners = new Set()
        restoreLanguage()

        function call(name, args) {
          if (!ui || typeof ui.callHost !== 'function') return Promise.reject(new Error('這版 DSH Tavern 沒有 callHost'))
          return ui.callHost(PLUGIN_ID + '/' + name, args || {})
        }

        // 畫面重新出現時要重查：視窗回到前景時，重查有畫面在看的這幾項
        function refreshShown() {
          for (const entry of entries.values()) {
            if (REFRESH_ON_SHOW.includes(entry.name) && entry.listeners.size && !entry.loading && Date.now() - (entry.fetchedAt || 0) > REFRESH_GAP_MS) fetchEntry(entry)
          }
        }
        if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') window.addEventListener('focus', refreshShown)
        if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
          document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') refreshShown() })
        }

        function entryOf(name, args) {
          const key = keyOf(name, args)
          let entry = entries.get(key)
          if (!entry) {
            entry = { key, name, args: args || {}, data: null, error: null, loading: false, stale: false, seq: 0, listeners: new Set() }
            entries.set(key, entry)
            trim()
          }
          return entry
        }

        function trim() {
          if (entries.size <= MAX_IDLE_ENTRIES) return
          for (const [key, entry] of entries) {
            if (entries.size <= MAX_IDLE_ENTRIES) break
            if (!entry.listeners.size) entries.delete(key)
          }
        }

        function notify(listeners) {
          for (const listener of [...listeners]) {
            try { listener() } catch (error) { warn('畫面更新失敗', error) }
          }
        }

        async function fetchEntry(entry) {
          const seq = ++entry.seq
          entry.fetchedAt = Date.now()
          entry.loading = true
          entry.stale = false
          notify(entry.listeners)
          try {
            const data = await call(entry.name, entry.args)
            if (seq !== entry.seq) return
            entry.data = data
            entry.error = null
            learnLanguage(entry.name, data)
          } catch (error) {
            if (seq !== entry.seq) return
            entry.error = messageOf(error)
          } finally {
            if (seq === entry.seq) {
              entry.loading = false
              notify(entry.listeners)
            }
          }
        }

        /** 重查這局依賴 keys 的查詢；filter 可再限定（例如只重查生成中的紀錄）。 */
        function refetchGame(gameId, keys, filter) {
          for (const entry of entries.values()) {
            if (entry.args.gameId !== gameId) continue
            if (keys && !(QUERY_DEPS[entry.name] || []).some(key => keys.includes(key))) continue
            if (filter && !filter(entry)) continue
            if (entry.listeners.size) fetchEntry(entry)
            else entry.stale = true
          }
        }

        function gameOf(gameId) {
          let game = games.get(gameId)
          if (game) return game
          game = { rev: null, progress: null, progressListeners: new Set() }
          games.set(gameId, game)
          if (ui && typeof ui.watchState === 'function') {
            try {
              ui.watchState(gameId, 'pj-rev', data => {
                const previous = game.rev
                game.rev = data || null
                const changed = changedKeys(previous, game.rev)
                if (changed.length) refetchGame(gameId, changed)
              })
              ui.watchState(gameId, 'pj-progress', data => {
                const previous = game.progress
                game.progress = data || null
                notify(game.progressListeners)
                const started = !previous && game.progress
                const ended = previous && !game.progress
                const advanced = previous && game.progress && (previous.done !== game.progress.done || previous.phase !== game.progress.phase)
                if (started || ended) refetchGame(gameId, ['status'])
                if (started || ended || advanced) refetchGame(gameId, null, entry => entry.name === 'record' && entry.args.running === true)
              })
            } catch (error) {
              warn('訂閱推送失敗', error)
            }
          }
          return game
        }

        return {
          /** 訂閱一個查詢：沒有資料或已過期就查。回傳取消函式。 */
          subscribe(name, args, listener) {
            const entry = entryOf(name, args)
            entry.listeners.add(listener)
            if (entry.args.gameId) gameOf(entry.args.gameId)
            if ((entry.data === null && entry.error === null && !entry.loading) || entry.stale) fetchEntry(entry)
            else if (REFRESH_ON_MOUNT.includes(name) && !entry.loading && Date.now() - (entry.fetchedAt || 0) > REFRESH_GAP_MS) fetchEntry(entry)
            return () => { entry.listeners.delete(listener) }
          },
          /** 讀目前的快取（不觸發查詢）。 */
          peek(name, args) {
            const entry = entries.get(keyOf(name, args))
            return entry || null
          },
          /** 確保查過一次（A5 的 when 是同步的，只能先讀快取、沒有時觸發查詢）。 */
          ensure(name, args) {
            const entry = entryOf(name, args)
            if (entry.args.gameId) gameOf(entry.args.gameId)
            if ((entry.data === null && !entry.loading) || entry.stale) fetchEntry(entry)
            return entry
          },
          reload(name, args) {
            return fetchEntry(entryOf(name, args))
          },
          /** 直接查一次，不放進快取（規則編輯器打開時讀當下的內容用）。 */
          fetch(name, args) {
            return call(name, args)
          },
          /** 動作（架構 §5.4）：成功後重查這局的狀態。 */
          async action(name, args) {
            const result = await call(name, args)
            if (args && args.gameId) refetchGame(args.gameId, ['status'])
            return result
          },

          // ---- 生成進度 ----
          progressOf(gameId) {
            return gameOf(gameId).progress
          },
          /** 試跑進度（pj-tryrun）：{ id, state, seq }；第一次訂閱這局時才向宿主訂閱。 */
          subscribeTryrun(gameId, listener) {
            let entry = tryruns.get(gameId)
            if (!entry) {
              entry = { data: null, listeners: new Set() }
              tryruns.set(gameId, entry)
              if (ui && typeof ui.watchState === 'function') {
                try {
                  ui.watchState(gameId, 'pj-tryrun', data => { entry.data = data || null; for (const fn of [...entry.listeners]) { try { fn(entry.data) } catch (ignored) {} } })
                } catch (error) { /* 訂閱不到就只靠畫面自己查 */ }
              }
            }
            entry.listeners.add(listener)
            return () => { entry.listeners.delete(listener) }
          },

          subscribeProgress(gameId, listener) {
            const game = gameOf(gameId)
            game.progressListeners.add(listener)
            return () => { game.progressListeners.delete(listener) }
          },

          // ---- 導覽 ----
          getNav: () => nav,
          setNav(target) {
            nav = target || null
            notify(navListeners)
          },
          subscribeNav(listener) {
            navListeners.add(listener)
            return () => { navListeners.delete(listener) }
          },
          /** 跳到面板的某一頁（介面 §9.1）：先設 nav，再打開面板。 */
          navigate(gameId, target) {
            nav = { tab: 'records', section: 'ruling', turn: null, anchor: null, ...(target || {}), gameId }
            notify(navListeners)
            if (ui && typeof ui.openPanel === 'function') {
              Promise.resolve(ui.openPanel(PANEL_ID, gameId)).catch(error => warn('打不開面板', error))
            }
          },
        }
      }

      /** React hooks：useQuery、useProgress、useNav、usePersisted、useClock、useLanguage。 */
      function createHooks(React, store) {
        function useTick() {
          const [, tick] = React.useReducer(count => count + 1, 0)
          return tick
        }

        function useQuery(name, args, enabled = true) {
          const key = enabled ? keyOf(name, args) : null
          const tick = useTick()
          React.useEffect(() => (key ? store.subscribe(name, args, tick) : undefined), [key])
          const entry = key ? store.peek(name, args) : null
          return {
            data: entry ? entry.data : null,
            // 後端訊息只寫繁體，顯示時才照介面語言轉
            error: entry && entry.error ? messageText(entry.error) : null,
            loading: !!key && (!entry || entry.loading || (entry.data === null && entry.error === null)),
            reload: () => (key ? store.reload(name, args) : null),
          }
        }

        function useProgress(gameId) {
          const tick = useTick()
          React.useEffect(() => (gameId ? store.subscribeProgress(gameId, tick) : undefined), [gameId])
          return gameId ? store.progressOf(gameId) : null
        }

        function useNav() {
          const tick = useTick()
          React.useEffect(() => store.subscribeNav(tick), [])
          return store.getNav()
        }

        /** 記在這台瀏覽器的小設定（例如 A2 的預覽高度）。 */
        function usePersisted(key, initial) {
          const storageKey = PLUGIN_ID + ':' + key
          const [value, setValue] = React.useState(() => {
            try {
              const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null
              return raw === null ? initial : JSON.parse(raw)
            } catch (ignored) {
              return initial
            }
          })
          const update = next => {
            setValue(next)
            try { if (typeof localStorage !== 'undefined') localStorage.setItem(storageKey, JSON.stringify(next)) } catch (ignored) {}
          }
          return [value, update]
        }

        /** 每秒重畫一次（顯示經過秒數）。 */
        function useClock(active) {
          const tick = useTick()
          React.useEffect(() => {
            if (!active) return undefined
            const timer = setInterval(tick, 1000)
            return () => clearInterval(timer)
          }, [active])
        }

        /** 介面語言改變時重畫；每個獨立掛上的畫面（面板、狀態一節、每輪下方…）各用一次。 */
        function useLanguage() {
          const tick = useTick()
          React.useEffect(() => onLanguage(tick), [])
        }

        return { useQuery, useProgress, useNav, usePersisted, useClock, useLanguage }
      }

      function warn(what, error) {
        try { console.warn('[' + PLUGIN_ID + '] ' + what + '：', error && error.message) } catch (ignored) {}
      }

      return { PANEL_ID, languageOf, QUERY_DEPS, keyOf, messageOf, changedKeys, createStore, createHooks }
    })()
    // ---- src/client/ui.js ----
    const __m_src_client_ui = (() => {
      // 基礎控件（介面.md §3）：酒館有的用酒館的（components、.dsh-tavern-btn、openOverlay），沒有的自己畫。
      // 自己畫的控件只用 pj- 類名和酒館主題變量；能用鍵盤操作、讀屏讀得出來。

      const { t } = __m_src_client_strings

      function createUi(React, tavernUi) {
        const h = React.createElement
        const components = (tavernUi && tavernUi.components) || {}

        /** 按鈕：酒館的穩定類名，可加 pj-btn-small／pj-btn-link。 */
        function Button({ onClick, disabled, kind, title, children, ...rest }) {
          const className = 'dsh-tavern-btn pj-btn' + (kind ? ' pj-btn-' + kind : '')
          return h('button', { type: 'button', className, onClick, disabled, title, ...rest }, children)
        }

        /** 標籤（§3.4）：tone 是 ok、warn、error、muted、accent。 */
        function Tag({ tone = 'muted', children }) {
          return h('span', { className: 'pj-tag pj-tone-' + tone }, children)
        }

        function Spinner() {
          if (components.Spinner) return h(components.Spinner, { size: 16 })
          return h('span', { className: 'pj-spinner', role: 'progressbar', 'aria-label': t('common.loading') })
        }

        /** 提示列（§3.5）：tone 是 info、warn、error。 */
        function Notice({ tone = 'info', children, action }) {
          return h('div', { className: 'pj-notice pj-tone-' + (tone === 'info' ? 'muted' : tone), role: tone === 'error' ? 'alert' : 'status' },
            h('span', { className: 'pj-notice-text' }, children),
            action || null)
        }

        /** 折疊區塊（§3.3）：標題右側可帶資訊；用按鈕當標題，鍵盤可開合。開著時外層加 pj-open。 */
        function Collapsible({ title, info, defaultOpen = false, children, className }) {
          const [open, setOpen] = React.useState(defaultOpen)
          return h('div', { className: 'pj-collapsible' + (open ? ' pj-open' : '') + (className ? ' ' + className : '') },
            h('button', { type: 'button', className: 'pj-collapsible-head', 'aria-expanded': open, onClick: () => setOpen(!open) },
              h('span', { className: 'pj-caret', 'aria-hidden': true }, open ? '▾' : '▸'),
              h('span', { className: 'pj-collapsible-title' }, title),
              info ? h('span', { className: 'pj-collapsible-info' }, info) : null),
            open ? h('div', { className: 'pj-collapsible-body' }, typeof children === 'function' ? children() : children) : null)
        }

        /**
         * 下拉選單（§3.2，自己畫，不用原生 select）：options 是 [{ value, label, hint? }]。
         * 鍵盤：Enter／空白開關，上下鍵移動，Enter 選定，Esc 關閉。
         */
        function Dropdown({ label, value, options, onChange, disabled }) {
          const [open, setOpen] = React.useState(false)
          const [active, setActive] = React.useState(0)
          const root = React.useRef(null)
          const list = Array.isArray(options) ? options : []
          const current = list.find(item => item.value === value)
          React.useEffect(() => {
            if (!open) return undefined
            const away = event => { if (root.current && !root.current.contains(event.target)) setOpen(false) }
            document.addEventListener('mousedown', away)
            return () => document.removeEventListener('mousedown', away)
          }, [open])
          const choose = item => { setOpen(false); if (item && item.value !== value) onChange(item.value) }
          const onKeyDown = event => {
            if (disabled) return
            if (!open && (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown')) {
              event.preventDefault()
              setActive(Math.max(0, list.indexOf(current)))
              setOpen(true)
              return
            }
            if (!open) return
            if (event.key === 'Escape') { event.preventDefault(); setOpen(false) }
            else if (event.key === 'ArrowDown') { event.preventDefault(); setActive(Math.min(list.length - 1, active + 1)) }
            else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(Math.max(0, active - 1)) }
            else if (event.key === 'Enter') { event.preventDefault(); choose(list[active]) }
          }
          return h('div', { className: 'pj-dropdown' + (open ? ' pj-open' : ''), ref: root },
            h('button', {
              type: 'button', className: 'pj-dropdown-button', disabled, 'aria-haspopup': 'listbox', 'aria-expanded': open, 'aria-label': label,
              onClick: () => { setActive(Math.max(0, list.indexOf(current))); setOpen(!open) }, onKeyDown,
            }, h('span', { className: 'pj-dropdown-value' }, current ? current.label : '—'), h('span', { className: 'pj-caret', 'aria-hidden': true }, '▾')),
            open ? h('ul', { className: 'pj-dropdown-list', role: 'listbox', 'aria-label': label },
              list.map((item, index) => h('li', {
                key: String(item.value), role: 'option', 'aria-selected': item.value === value,
                className: 'pj-dropdown-item' + (index === active ? ' pj-active' : '') + (item.value === value ? ' pj-selected' : ''),
                onMouseEnter: () => setActive(index), onMouseDown: event => { event.preventDefault(); choose(item) },
              }, h('span', null, item.label), item.hint ? h('span', { className: 'pj-dropdown-hint' }, item.hint) : null))) : null)
        }

        /**
         * 分段選擇（§2.5、§3.1）：頁內的檢視切換和設定列都用這個，自己畫。
         * 宿主的 components.Segmented 本身不帶樣式（宿主靠內部類名上色，不在穩定類名清單裡），所以不用它。
         */
        function Segmented({ label, value, options, onChange, size, disabled }) {
          return h('div', { className: 'pj-segmented' + (size === 'mini' ? ' pj-segmented-mini' : ''), role: 'radiogroup', 'aria-label': label },
            options.map(item => h('button', {
              key: item.value, type: 'button', role: 'radio', 'aria-checked': item.value === value, disabled: disabled || undefined,
              className: 'pj-segment' + (item.value === value ? ' pj-selected' : ''), onClick: () => { if (item.value !== value) onChange(item.value) },
            }, item.label)))
        }

        /** 分頁的頁籤列（§3.7）：只有一頁時照樣畫，讓之後加頁不改版面。左右鍵切換。 */
        function TabBar({ tabs, value, onChange }) {
          const onKeyDown = event => {
            const index = tabs.findIndex(tab => tab.value === value)
            if (event.key === 'ArrowRight' && index < tabs.length - 1) onChange(tabs[index + 1].value)
            if (event.key === 'ArrowLeft' && index > 0) onChange(tabs[index - 1].value)
          }
          return h('div', { className: 'pj-tabs', role: 'tablist', onKeyDown },
            tabs.map(tab => h('button', {
              key: tab.value, type: 'button', role: 'tab', 'aria-selected': tab.value === value, tabIndex: tab.value === value ? 0 : -1,
              className: 'pj-tab' + (tab.value === value ? ' pj-selected' : ''), onClick: () => onChange(tab.value),
            }, tab.label, tab.count ? h('span', { className: 'pj-tab-count' }, tab.count) : null)))
        }

        /** 原文檢視（§3.4）：自動換行、可選取複製。 */
        function RawText({ text, mono = true, limitLines = 0 }) {
          return h('pre', { className: 'pj-raw' + (mono ? ' pj-mono' : '') + (limitLines ? ' pj-raw-limit' : ''), style: limitLines ? { maxHeight: (limitLines * 1.5) + 'em' } : undefined }, text)
        }

        /**
         * 狀態外框（§3.6）：loading、empty、error、inactive；都不是時畫 children。
         * generating 為真時在頂端加一條提示，內容照常顯示。
         */
        function Frame({ state, message, onRetry, generating, children }) {
          if (state === 'loading') return h('div', { className: 'pj-frame pj-frame-loading' }, h(Spinner), h('span', null, t('common.loading')))
          if (state === 'error') return h('div', { className: 'pj-frame' }, h(Notice, { tone: 'error', action: onRetry ? h(Button, { kind: 'small', onClick: onRetry }, t('common.retry')) : null }, message))
          if (state === 'empty' || state === 'inactive') {
            if (components.EmptyState && state === 'empty') return h('div', { className: 'pj-frame' }, h(components.EmptyState, { title: message }))
            return h('div', { className: 'pj-frame' }, h('p', { className: 'pj-empty' }, message))
          }
          return h(React.Fragment, null, generating ? h(Notice, { tone: 'info' }, generating) : null, children)
        }

        /** 詳情面板（§3.3）：用宿主的 openOverlay 開在畫面中間，右上角關閉；Esc 也能關。 */
        function openDetail({ gameId, title, render }) {
          if (!tavernUi || typeof tavernUi.openOverlay !== 'function') return null
          return tavernUi.openOverlay({
            gameId,
            render: ({ close }) => h('div', { className: 'pj-root pj-overlay', role: 'dialog', 'aria-label': title },
              h('div', { className: 'pj-overlay-head' },
                h('h2', { className: 'pj-overlay-title' }, title),
                h(Button, { kind: 'icon', onClick: close, 'aria-label': t('detail.close'), title: t('detail.close') }, '✕')),
              h('div', { className: 'pj-overlay-body' }, render({ close }))),
          })
        }

        /**
         * D3 確認框（§8.6.1）：小尺寸、置中。actions 是 [{ value, label, primary?, danger? }]，安全的放前面；
         * 打開時焦點在第一個（最安全的）按鈕；Esc、點外面、宿主關掉都等於第一個動作（取消）。
         * checkbox 是可選的 { label }。回傳 Promise<{ value, checked }>；沒有 openOverlay 時直接回傳取消。
         */
        function confirm({ gameId, title, body, actions, checkbox }) {
          const list = Array.isArray(actions) && actions.length ? actions : [{ value: 'cancel', label: t('common.cancel') }]
          const cancel = list[0].value
          if (!tavernUi || typeof tavernUi.openOverlay !== 'function') return Promise.resolve({ value: cancel, checked: false })
          return new Promise(resolve => {
            let done = false
            let checked = false
            let overlay = null
            const finish = value => {
              if (done) return
              done = true
              resolve({ value, checked })
              if (overlay && typeof overlay.close === 'function') overlay.close()
            }
            function Dialog({ close }) {
              const [tick, setTick] = React.useState(false)
              const first = React.useRef(null)
              React.useEffect(() => { if (first.current && typeof first.current.focus === 'function') first.current.focus() }, [])
              const pick = value => { finish(value); close() }
              return h('div', { className: 'pj-root pj-confirm-backdrop', onMouseDown: event => { if (event.target === event.currentTarget) pick(cancel) } },
                h('div', { className: 'pj-confirm', role: 'alertdialog', 'aria-modal': true, 'aria-label': title },
                  h('h2', { className: 'pj-confirm-title' }, title),
                  body ? h('p', { className: 'pj-confirm-body' }, body) : null,
                  checkbox ? h('label', { className: 'pj-confirm-check' },
                    h('input', { type: 'checkbox', checked: tick, onChange: event => { checked = event.target.checked; setTick(event.target.checked) } }),
                    h('span', null, checkbox.label)) : null,
                  // 原生按鈕（Button 是函式元件，拿不到 ref 來放焦點）
                  h('div', { className: 'pj-confirm-actions' }, list.map((action, index) => h('button', {
                    key: action.value, type: 'button', className: 'dsh-tavern-btn pj-btn' + (action.danger ? ' pj-btn-danger' : action.primary ? ' pj-btn-primary' : ''),
                    ref: index === 0 ? first : undefined, onClick: () => pick(action.value),
                  }, action.label)))))
            }
            overlay = tavernUi.openOverlay({ gameId, render: ({ close }) => h(Dialog, { close }), onClose: () => finish(cancel) })
          })
        }

        /** 「⋯」選單（§3.2）：items 是 [{ label, onSelect, disabled? }]；點外面或 Esc 關閉。 */
        function MoreMenu({ items }) {
          const [open, setOpen] = React.useState(false)
          const ref = React.useRef(null)
          React.useEffect(() => {
            if (!open || typeof document === 'undefined') return undefined
            const close = event => { if (!ref.current || !ref.current.contains(event.target)) setOpen(false) }
            const key = event => { if (event.key === 'Escape') setOpen(false) }
            document.addEventListener('mousedown', close)
            document.addEventListener('keydown', key)
            return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key) }
          }, [open])
          return h('div', { className: 'pj-more', ref },
            h(Button, { kind: 'icon', 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-label': t('common.more'), title: t('common.more'), onClick: () => setOpen(!open) }, '⋯'),
            open ? h('div', { className: 'pj-more-menu', role: 'menu' }, items.map(item => h('button', {
              key: item.label, type: 'button', role: 'menuitem', className: 'pj-more-item', disabled: item.disabled,
              onClick: () => { setOpen(false); item.onSelect() },
            }, item.label))) : null)
        }

        return { h, components, tavernUi, Button, Tag, Spinner, Notice, Collapsible, Dropdown, Segmented, TabBar, RawText, Frame, openDetail, confirm, MoreMenu }
      }

      return { createUi }
    })()
    // ---- src/client/ingame.js ----
    const __m_src_client_ingame = (() => {
      // 遊戲中常駐（介面.md §8.5）：A1 狀態一行、A2 生成進度、A3 本輪裁定、A5 重新裁定的出現條件。

      const { t, num, messageText } = __m_src_client_strings
      const { modeText } = __m_src_client_parts

      /** A2 第一行的文字。 */
      function progressText(progress) {
        if (!progress) return ''
        if (progress.phase === 'ruling' && progress.stage) {
          const stage = progress.stage
          const kind = t('progress.rulingType.' + (stage.type === 'fuzzy' ? 'fuzzy' : 'program'))
          const batch = stage.batch && stage.batch.total > 1 ? '，' + t('progress.batch', { no: stage.batch.no }) : ''
          return t('progress.ruling', { index: stage.index + 1, count: stage.count, name: stage.label || stage.id }) + '（' + kind + batch + '）'
        }
        if (progress.phase === 'polish') return t('progress.polish')
        // 推理模型還在思考、正文還沒開始（設計 §6.3）
        if (progress.phase === 'writing' && progress.thinking && !progress.chars) return t('progress.thinking')
        if (progress.phase === 'writing') return t('progress.writing', { chars: num(progress.chars || 0) })
        return t('progress.preparing')
      }

      /** A1 第二行：生成中寫階段，平常寫上一輪摘要。 */
      function secondLine(status, progress, summaryText) {
        if (progress) {
          if (progress.phase === 'ruling' && progress.count) return t('status.generating', { done: Math.min(progress.done + 1, progress.count), count: progress.count })
          if (progress.phase === 'polish') return t('status.generatingPolish')
          if (progress.phase === 'writing' && progress.thinking && !progress.chars) return t('status.generatingThink')
          if (progress.phase === 'writing') return t('status.generatingWrite')
          return t('status.generatingPrepare')
        }
        if (status && status.last) return t('status.last', { summary: summaryText(status.last) })
        return null
      }

      /** A5 的出現條件（介面 §8.5.5）：最新一輪、已寫完、本插件是預設、這局不是直通、沒在生成。when 是同步的，只讀快取。 */
      function canRejudge(store, context) {
        if (!context || !context.gameId || !context.settled) return false
        const entry = store.ensure('status', { gameId: context.gameId })
        const status = entry && entry.data
        if (!status) return false
        return status.isDefault && status.mode === 'active' && !status.missed && !status.busy && !status.generating && context.turn === status.latestTurn
      }

      /** A2 預覽的三種高度（介面 §8.5.2）。 */
      const PREVIEW_VIEWS = ['one', 'three', 'full']
      /** 距底多少 px 內算「看在最底部」。 */
      const STICK_PX = 24

      /** 預覽「一行」：最後一行有字的行。 */
      function lastLine(text) {
        const lines = String(text || '').split('\n').filter(line => line.trim())
        return lines.length ? lines[lines.length - 1] : ''
      }

      function createInGame(React, { ui, parts, store, hooks }) {
        const h = React.createElement
        const { Button, Tag, Collapsible, Segmented } = ui
        const { EventList, ChangeList, SummaryLine } = parts
        const { useQuery, useProgress, usePersisted, useClock, useLanguage } = hooks

        const summaryText = summary => {
          const tag = summary.kind === 'fallback' ? t('summary.fallback') : summary.reused ? t('summary.reused') : t('summary.normal')
          const rest = []
          if (summary.kind !== 'fallback') rest.push(t('summary.events', { n: summary.events }))
          if (summary.seconds !== null && summary.seconds !== undefined) rest.push(t('summary.seconds', { n: summary.seconds }))
          return [tag, ...rest].join(' · ')
        }

        /** A1：酒館狀態頁的一節。本插件不是預設正文生成器時整節隱藏。 */
        function StatusSection({ gameId }) {
          useLanguage()
          const { data: status } = useQuery('status', { gameId }, !!gameId)
          const progress = useProgress(gameId)
          if (!status || !status.isDefault) return null
          const line2 = secondLine(status, progress, summaryText)
          return h('div', { className: 'pj-root pj-status' },
            h('div', { className: 'pj-status-row' },
              h('span', { className: 'pj-status-mode' + (status.missed ? ' pj-tone-warn' : status.mode === 'active' ? '' : ' pj-muted') }, modeText(status)),
              h(Button, { kind: 'small', onClick: () => store.navigate(gameId, { tab: 'records', section: 'ruling' }) }, t('status.openPanel'))),
            line2 ? h('div', { className: 'pj-status-sub pj-muted' }, line2) : null,
            status.damper ? h('div', { className: 'pj-status-sub pj-tone-warn', title: t('damper.hint') }, t('damper.alert')) : null)
        }

        /**
         * A2：輸入框上方的生成進度，只在本插件生成中出現。
         * 預覽高度「一行／三行／完整」記在這台瀏覽器（介面 §8.5.2）；只有原本看在最底部時才跟著新字捲動。
         */
        function Composer({ gameId }) {
          useLanguage()
          const progress = useProgress(gameId)
          // 順便讓 A5 的出現條件有資料可讀
          useQuery('status', { gameId }, !!gameId)
          const [stored, setView] = usePersisted('composerPreview', 'three')
          const view = PREVIEW_VIEWS.includes(stored) ? stored : 'three'
          const box = React.useRef(null)
          const stick = React.useRef(true)
          useClock(!!progress)
          React.useEffect(() => { if (box.current && stick.current) box.current.scrollTop = box.current.scrollHeight })
          if (!progress) return null
          const onScroll = event => {
            const el = event.currentTarget
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_PX
          }
          const seconds = Math.max(0, Math.round((Date.now() - (progress.startedAt || Date.now())) / 1000))
          const writing = progress.phase === 'writing'
          const ratio = progress.count ? Math.min(1, progress.done / progress.count) : 0
          return h('div', { className: 'pj-root pj-composer', role: 'status' },
            h('div', { className: 'pj-composer-row' },
              h('span', { className: 'pj-composer-text' }, progressText(progress)),
              h('span', { className: 'pj-muted pj-composer-time' }, t('progress.seconds', { n: seconds })),
              writing && typeof progress.text === 'string'
                ? h(Segmented, { label: t('progress.view'), size: 'mini', value: view, onChange: setView, options: PREVIEW_VIEWS.map(value => ({ value, label: t('progress.view.' + value) })) })
                : null),
            progress.phase === 'ruling'
              ? h('div', { className: 'pj-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': progress.count || 0, 'aria-valuenow': progress.done || 0 }, h('div', { className: 'pj-bar-fill', style: { width: Math.round(ratio * 100) + '%' } }))
              : null,
            writing && typeof progress.text === 'string' && progress.text
              ? view === 'one'
                ? h('div', { className: 'pj-preview pj-preview-one' }, lastLine(progress.text))
                : h('div', { className: 'pj-preview pj-preview-' + (view === 'full' ? 'full' : 'three'), ref: box, onScroll }, progress.text)
              : null)
        }

        /** A3：每輪正文下方。只在本插件裁定過的輪出現；收合成一行，展開看事件和變量變化。 */
        function TurnSummary({ gameId, turn }) {
          useLanguage()
          const { data: status } = useQuery('status', { gameId })
          const { data: read } = useQuery('record', { gameId, turn })
          if (!status || !status.display || status.display.turnSummary === false) return null
          if (!read) return null
          if (read.state !== 'ok') {
            if (read.reason === 'waiting' && status.settling && turn === status.latestTurn) {
              return h('div', { className: 'pj-root pj-turn' }, h('div', { className: 'pj-turn-settling pj-muted' }, '▸ ' + t('turn.title') + ' · ' + t('summary.settling')))
            }
            return null
          }
          const record = read.record
          const detail = h(Button, { kind: 'link', onClick: () => store.navigate(gameId, { tab: 'records', section: 'ruling', turn }) }, t('turn.detail'))
          return h('div', { className: 'pj-root pj-turn' },
            h(Collapsible, {
              title: h('span', null, t('turn.title') + ' · ', h(SummaryLine, { summary: read.summary })),
            }, () => h('div', { className: 'pj-turn-body' },
              record.kind === 'fallback'
                ? h('section', { className: 'pj-section' }, h(FallbackNote, { record }))
                : h('section', { className: 'pj-section' }, h('p', { className: 'pj-subhead' }, t('turn.events')), h(EventList, { events: record.events })),
              record.settle && Array.isArray(record.settle.changes)
                ? h('section', { className: 'pj-section' }, h('p', { className: 'pj-subhead' }, t('turn.changes')),
                  record.settle.changes.some(change => change.masked) ? h('p', { className: 'pj-mask-note' }, t('mask.note')) : null,
                  h(ChangeList, { changes: record.settle.changes }))
                : null,
              h('div', { className: 'pj-turn-actions' }, detail))))
        }

        function FallbackNote({ record }) {
          const error = record.error || {}
          const failed = (record.order || []).find(item => item.failed)
          return h('div', { className: 'pj-fallback' },
            h('p', null, h(Tag, { tone: 'error' }, t('summary.fallback')), ' ', t('fallback.title')),
            failed ? h('p', { className: 'pj-muted' }, t('fallback.where', { where: failed.label || failed.id })) : null,
            error.code ? h('p', { className: 'pj-muted' }, t('fallback.code', { code: error.code, message: messageText(error.message || '') })) : null)
        }

        return { StatusSection, Composer, TurnSummary, FallbackNote }
      }

      return { progressText, secondLine, canRejudge, PREVIEW_VIEWS, lastLine, createInGame }
    })()
    // ---- src/client/records.js ----
    const __m_src_client_records = (() => {
      // 紀錄 › 裁定（介面.md §8.1.1）：輪次選擇、本輪摘要、事件、階段卡、詳情面板。
      // 窄版（< 480px）上面是輪次選擇列；寬版左欄是輪次清單、右欄是內容（CSS 容器查詢切換，兩種都畫）。
      // 生成中自動跳到最新一輪：已完成的階段一張張出現，進行中的那張轉圈；事件和大綱裁定完才出現。

      const { t, num, messageText } = __m_src_client_strings
      const { summaryTag, turnText } = __m_src_client_parts

      /** 值的顯示文字。 */
      /** 檢定的結果寫成一句：「勉強成功，差 +2」；大成功、大失敗是骰出來的就註明。 */
      function checkText(check) {
        if (!check || typeof check !== 'object') return ''
        const margin = Math.round(check.margin * 100) / 100
        return t('detail.check', { tone: t('grade.' + check.tone), margin: (margin > 0 ? '+' : '') + margin }) + (check.crit ? t('detail.crit', { face: check.natural }) : '')
      }

      /** 抽選的權重：整數照寫，小數取到看得出差別（最多 4 位有效數字，整數部分不動）。 */
      function weightText(weight) {
        return String(Number.isInteger(weight) ? weight : Number(weight.toPrecision(Math.max(4, String(Math.trunc(Math.abs(weight))).length + 2))))
      }

      function valueText(value) {
        if (value === null || value === undefined) return t('change.empty')
        if (typeof value === 'string') return value
        if (typeof value === 'boolean') return value ? t('common.yes') : t('common.no')
        return JSON.stringify(value)
      }

      // 輪次選單最後一項：載入更早（不是輪號）
      const MORE = 'more'

      /** 輪次選擇的前後輪：items 依新到舊排列。 */
      function neighbours(items, turn) {
        const index = items.findIndex(item => item.turn === turn)
        if (index < 0) return { prev: null, next: null }
        return { prev: index + 1 < items.length ? items[index + 1].turn : null, next: index > 0 ? items[index - 1].turn : null }
      }

      function createRecords(React, { ui, parts, store, hooks, ingame }) {
        const h = React.createElement
        const { Button, Tag, Collapsible, Dropdown, RawText, Frame, Spinner, openDetail } = ui
        const { EventList, ChangeList, SummaryLine } = parts
        const { useQuery, useProgress } = hooks

        function RecordsTab({ gameId, wantTurn, onTurnHandled }) {
          const progress = useProgress(gameId)
          const [picked, setPicked] = React.useState(null) // null＝跟著最新一輪
          const [missing, setMissing] = React.useState(null)
          const [pages, setPages] = React.useState(1)
          const [reach, setReach] = React.useState(null) // 跳過來的那一輪比載入的還舊：請後端一路載到那一輪
          const [stepping, setStepping] = React.useState(null) // 在最舊的一輪按「上一輪」：載入後選到它的前一輪
          const read = useQuery('turns', { gameId, pages, reach })
          // 換頁數是另一次查詢：查到之前先留著原來的清單，不閃掉
          const kept = React.useRef({ gameId: null, data: null })
          if (read.data) kept.current = { gameId, data: read.data }
          const turns = { ...read, data: read.data || (kept.current.gameId === gameId ? kept.current.data : null) }
          // 重查時 store 還留著上次的錯誤，所以也看 loading
          const waiting = !read.data && (read.loading || !read.error)
          // 從別處跳過來（A3「詳細 ›」）：選中那一輪
          React.useEffect(() => {
            if (!Number.isInteger(wantTurn)) return
            setPicked(wantTurn)
            setMissing(null)
            if (onTurnHandled) onTurnHandled()
          }, [wantTurn])
          const items = turns.data && Array.isArray(turns.data.items) ? turns.data.items : []
          const latest = turns.data ? turns.data.latest : null
          const more = !!(turns.data && turns.data.more)
          // 不在載入的清單裡：還有更早的就一路載到那一輪；都載完了還是沒有，停在這頁，頂端寫一行（介面 §9.1）
          React.useEffect(() => {
            if (picked === null || !read.data) return
            if (items.some(item => item.turn === picked)) { setMissing(null); return }
            if (read.loading) return // 重查中的舊清單不下結論
            if (more && reach !== picked) setReach(picked)
            else setMissing(picked)
          }, [picked, read.data, read.loading])
          // 在最舊的一輪按「上一輪」：載入更早的之後接著選
          React.useEffect(() => {
            if (stepping === null || waiting) return
            setStepping(null)
            const before = neighbours(items, stepping).prev
            if (before !== null && picked === stepping) setPicked(before)
          }, [stepping, waiting, read.data])
          const loadMore = () => {
            if (waiting || !turns.data) return
            // 上次載入失敗：頁數已經加過，直接重查
            if (!read.data && read.error) { read.reload(); return }
            setPages((turns.data.pages || pages) + 1)
          }
          const following = picked === null
          const running = !!progress && following
          const turn = following ? (items.length ? items[0].turn : latest) : picked
          // 跳過來的輪在清單很下面時，左欄捲到看得見；載入更早時選中的沒變，不捲
          const listRef = React.useRef(null)
          React.useEffect(() => {
            const list = listRef.current
            const item = list ? list.querySelector('.pj-selected') : null
            if (!item) return
            const box = list.getBoundingClientRect()
            const row = item.getBoundingClientRect()
            if (row.top < box.top || row.bottom > box.bottom) list.scrollTop += row.top - box.top - (box.height - row.height) / 2
          }, [turn, items.some(item => item.turn === turn)])

          if (turns.loading && !turns.data) return h(Frame, { state: 'loading' })
          if (turns.error && !turns.data) return h(Frame, { state: 'error', message: t('records.loadError') + '：' + turns.error, onRetry: turns.reload })
          // 還沒玩過（只有開場白）才是空狀態；直通局玩過的輪照樣列出，選中時寫明「沒有裁定」
          const played = items.some(item => item.summary || item.input)
          if (!played && !progress) return h(Frame, { state: 'empty', message: t('records.empty') })

          const select = value => { if (value === MORE) { loadMore(); return } setPicked(value); setMissing(null); setStepping(null) }
          const { prev, next } = neighbours(items, turn)
          // 目前這一輪是載入的最舊一輪、前面還有：「上一輪」先載入再選過去
          const atOldest = prev === null && more && items.length > 0 && items[items.length - 1].turn === turn
          const goPrev = () => { if (!atOldest) { select(prev); return } setPicked(turn); setStepping(turn); loadMore() }
          const current = items.find(item => item.turn === turn) || null
          const hostNo = item => t('turn.host', { turn: item.turn })
          const options = items.map(item => ({ value: item.turn, label: turnText(item.floor, item.turn), hint: (item.summary ? summaryTag(item.summary).text : t('summary.passthrough')) + ' · ' + hostNo(item) }))
          if (more) options.push({ value: MORE, label: t(waiting ? 'records.loadingMore' : 'records.more') })
          return h('div', { className: 'pj-records' },
            missing !== null ? h(ui.Notice, { tone: 'warn' }, t('panel.notFound', { turn: missing })) : null,
            h('div', { className: 'pj-records-grid' },
              h('nav', { className: 'pj-turn-list', ref: listRef, 'aria-label': t('panel.section.ruling') },
                progress ? h('button', { type: 'button', className: 'pj-turn-item' + (running ? ' pj-selected' : ''), onClick: () => select(null) }, h(Spinner), ' ', t('records.turnRunning')) : null,
                items.map(item => h('button', {
                  key: item.turn, type: 'button', 'aria-current': !running && item.turn === turn ? 'true' : undefined,
                  className: 'pj-turn-item' + (!running && item.turn === turn ? ' pj-selected' : ''), onClick: () => select(item.turn),
                },
                h('span', { className: 'pj-dot pj-tone-' + (item.summary ? summaryTag(item.summary).tone : 'muted') }),
                h('span', { className: 'pj-turn-no' }, turnText(item.floor, item.turn)),
                h('span', { className: 'pj-turn-input' }, item.input),
                h('span', { className: 'pj-turn-host' }, hostNo(item)))),
                more ? h(Button, { kind: 'small', disabled: waiting, onClick: loadMore }, t(waiting ? 'records.loadingMore' : 'records.more')) : null),
              h('div', { className: 'pj-records-main' },
                h('div', { className: 'pj-turn-picker' },
                  h(Button, { kind: 'small', disabled: running || waiting || (prev === null && !atOldest), onClick: goPrev, 'aria-label': t('records.prev') }, '◀'),
                  running ? h('span', { className: 'pj-turn-running' }, h(Spinner), ' ', t('records.turnRunning'))
                    : h(Dropdown, { label: t('panel.section.ruling'), value: turn, options, onChange: select }),
                  h(Button, { kind: 'small', disabled: running || next === null, onClick: () => select(next), 'aria-label': t('records.next') }, '▶'),
                  h(Button, { kind: 'small', disabled: following, onClick: () => select(null) }, t('records.latest')),
                  !running && current ? h('span', { className: 'pj-turn-host' }, hostNo(current)) : null),
                !running && current ? h('p', { className: 'pj-turn-title' }, turnText(current.floor, current.turn), h('span', { className: 'pj-turn-host' }, hostNo(current))) : null,
                read.error ? h(ui.Notice, { tone: 'error', action: h(Button, { kind: 'small', onClick: read.reload }, t('common.retry')) }, t('records.loadError') + '：' + read.error) : null,
                running ? h(RunningRecord, { gameId }) : Number.isInteger(turn) ? h(TurnRecord, { gameId, turn, floor: current ? current.floor : null, key: turn }) : h(Frame, { state: 'empty', message: t('records.empty') }))))
        }

        function TurnRecord({ gameId, turn, floor }) {
          const read = useQuery('record', { gameId, turn })
          if (read.loading && !read.data) return h(Frame, { state: 'loading' })
          if (read.error && !read.data) return h(Frame, { state: 'error', message: t('records.error', { turn: turnText(floor, turn) }) + '：' + read.error, onRetry: read.reload })
          const data = read.data
          if (data.state !== 'ok') return h('div', null, h(InputLine, { input: data.input }), h(Frame, { state: 'inactive', message: t('records.none.' + (data.reason || 'passthrough')) }))
          return h(RecordBody, { gameId, record: data.record, raw: data.raw, summary: data.summary, input: data.input, turn })
        }

        function RunningRecord({ gameId }) {
          const read = useQuery('record', { gameId, running: true })
          const progress = useProgress(gameId)
          if (!read.data) return h(Frame, { state: 'loading' })
          const data = read.data
          if (data.state !== 'running' || !data.record) return h(Frame, { state: 'loading' })
          const hint = data.record.kind === 'running' ? t('records.runningHint') : t('records.writingHint')
          return h(Frame, { generating: hint },
            h(RecordBody, { gameId, record: data.record, raw: data.raw, summary: data.record.kind === 'running' ? { kind: 'running', events: 0, rejudge: 0, changes: null } : null, running: progress, turn: null }))
        }

        function InputLine({ input }) {
          return h('p', { className: 'pj-input-line' }, input ? t('records.input', { input }) : t('records.noInput'))
        }

        function RecordBody({ gameId, record, raw, summary, input, running, turn }) {
          const order = Array.isArray(record.order) && record.order.length
            ? record.order
            : Object.entries(record.stages || {}).map(([id, stage]) => ({ id, type: stage.type }))
          const runningStage = running && running.stage ? running.stage : null
          const done = running ? running.done || 0 : null
          // 「已遮住」只寫在第一次出現的地方（介面 §8.1.1）：先看階段卡裡的暗骰，沒有才寫在變量變化
          const maskStage = record.masked ? (order.find(item => (record.rolls || []).some(roll => roll.stage === item.id && roll.masked)) || null) : null
          const stageCards = order.map((item, index) => h(StageCard, { key: item.id, gameId, record, raw, item, index, maskNote: !!maskStage && maskStage.id === item.id }))
          if (runningStage && !order.some(item => item.id === runningStage.id)) {
            stageCards.push(h('div', { key: 'running', className: 'pj-card pj-stage pj-stage-running' },
              h('div', { className: 'pj-card-head' }, h('span', null, (runningStage.index + 1) + ' ' + (runningStage.label || runningStage.id)), h(Spinner)),
              h('p', { className: 'pj-muted' }, t('records.stageRunning'))))
          }
          const settle = record.settle || null
          const changes = settle && Array.isArray(settle.changes) ? settle.changes : null
          const notes = Array.isArray(record.notes) ? record.notes : []
          const finished = record.kind === 'normal' || record.kind === 'fallback'
          return h('div', { className: 'pj-record' },
            turn !== null ? h(InputLine, { input }) : null,
            h('p', { className: 'pj-record-summary' }, h(SummaryLine, { summary: summary || { kind: record.kind, events: (record.events || []).length, rejudge: record.rejudge || 0, changes: null, reused: record.reused }, full: true })),
            record.kind === 'fallback' ? h(ingame.FallbackNote, { record }) : null,
            settle && settle.deferredTo ? h('p', { className: 'pj-muted' }, t('records.deferredTo', { turn: turnText(settle.deferredToFloor, settle.deferredTo) })) : null,
            notes.length ? h(Collapsible, { title: t('records.notes', { n: notes.length }), defaultOpen: true },
              () => h('ul', { className: 'pj-notes' }, notes.map((note, index) => h('li', { key: index }, '⚠ ' + messageText(note))))) : null,
            finished && record.kind === 'normal' ? h(Collapsible, { title: t('records.events', { n: (record.events || []).length }), defaultOpen: true }, () => h(EventList, { events: record.events })) : null,
            h(Collapsible, { title: t('records.stages', { n: running && running.count ? running.count : order.length }), defaultOpen: true }, () => h('div', { className: 'pj-stages' }, stageCards)),
            record.outline ? h(Collapsible, { title: t('records.outline') }, () => h(RawText, { text: record.outline, mono: false })) : null,
            record.suggestion ? h(Collapsible, { title: t('records.suggestion') }, () => h(RawText, { text: record.suggestion, mono: false })) : null,
            changes ? h(Collapsible, { title: t('records.changes', { n: changes.length }) }, () => h('div', null,
              !maskStage && changes.some(change => change.masked) ? h('p', { className: 'pj-mask-note' }, t('mask.note')) : null,
              h(ChangeList, { changes }))) : null,
            Array.isArray(record.frontstage) && record.frontstage.length
              ? h(Collapsible, { title: t('records.frontstage') }, () => h('ul', { className: 'pj-plain-list' }, record.frontstage.map(name => h('li', { key: name }, name))))
              : null,
            done !== null && done < (running.count || 0) && !runningStage ? h('p', { className: 'pj-muted' }, h(Spinner)) : null)
        }

        function stageName(item) {
          return item.label || item.id
        }

        function StageCard({ gameId, record, raw, item, index, maskNote }) {
          const stage = record.stages ? record.stages[item.id] : null
          const typeText = item.type ? t('records.type.' + (item.type === 'fuzzy' ? 'fuzzy' : 'program')) : ''
          const meta = stage && stage.meta ? stage.meta : {}
          const anyDefault = Object.values(meta || {}).some(value => value && value.usedDefault)
          const status = item.failed ? h(Tag, { tone: 'error' }, '✖') : item.skipped ? h(Tag, { tone: 'muted' }, '—') : anyDefault ? h(Tag, { tone: 'warn' }, '⚠') : h(Tag, { tone: 'ok' }, '✓')
          const lines = []
          if (item.skipped) lines.push(h('p', { key: 'skip', className: 'pj-muted' }, t('records.stageSkipped', { why: t('records.skip.' + item.skipped) })))
          else if (item.failed) lines.push(h('p', { key: 'fail', className: 'pj-tone-error' }, t('records.stageFailed')))
          else if (stage && stage.results && typeof stage.results === 'object') {
            for (const [key, value] of Object.entries(stage.results)) {
              const used = meta && meta[key] && meta[key].usedDefault
              lines.push(h('p', { key, className: 'pj-kv' }, h('span', { className: 'pj-kv-key' }, key), '：', resultText(value), used ? h('span', { className: 'pj-tone-warn' }, ' ' + t('records.usedDefault')) : null))
            }
          }
          for (const roll of (record.rolls || []).filter(roll => roll.stage === item.id)) {
            lines.push(h(RollLine, { key: 'roll:' + lines.length, roll: { ...roll, label: null } }))
          }
          const canOpen = !item.skipped && (stage || item.trace || item.failed)
          return h('div', { className: 'pj-card pj-stage' },
            h('div', { className: 'pj-card-head' },
              h('span', { className: 'pj-stage-title' }, (index + 1) + ' ' + stageName(item)),
              h('span', { className: 'pj-muted' }, [typeText, Number.isFinite(item.ms) ? t('summary.seconds', { n: Math.round(item.ms / 100) / 10 }) : null].filter(Boolean).join(' · ')),
              status),
            lines,
            maskNote ? h('p', { className: 'pj-mask-note' }, t('mask.note')) : null,
            canOpen ? h('div', { className: 'pj-card-foot' },
              h(Button, { kind: 'link', onClick: () => openDetail({ gameId, title: t('detail.stage', { index: index + 1, name: stageName(item), type: typeText }), render: () => h(StageDetail, { record, raw, item }) }) }, t('turn.detail'))) : null)
        }

        /** 一次抽選：來源、抽到什麼（第幾個）；候選和權重放在後面，沒列完的寫總數。 */
        function PickLine({ roll }) {
          if (roll.masked) return h('p', { className: 'pj-kv' }, (roll.label ? roll.label + '：' : ''), t('detail.pick', { from: roll.from, result: '●●' }), h('span', { className: 'pj-muted' }, t('detail.pickSecret')))
          const picked = Array.isArray(roll.picked) ? roll.picked : []
          const candidates = Array.isArray(roll.candidates) ? roll.candidates : []
          const names = picked.map(item => t('detail.picked', { name: item.name, no: item.no })).join('、') + (roll.count > picked.length ? '…' : '')
          return h('p', { className: 'pj-kv' }, (roll.label ? roll.label + '：' : ''), t('detail.pick', { from: roll.from, result: names || t('detail.pickNone') }),
            h('span', { className: 'pj-muted' }, '［', t('detail.pool', { n: roll.pool }), candidates.length ? '：' + candidates.map(item => item.name + (item.weight === undefined ? '' : ' ' + weightText(item.weight))).join('、') + (roll.pool > candidates.length ? '…' : '') : '', '］'),
            roll.secret ? h('span', { className: 'pj-muted' }, t('detail.pickSecret')) : null)
        }

        /** 一次擲骰：骰式、總和、檢定結果；超過一顆或有沒採用的，後面列出每一顆。 */
        function RollLine({ roll }) {
          if (roll.type === 'pick') return h(PickLine, { roll })
          const faces = Array.isArray(roll.faces) ? roll.faces : []
          const dropped = new Set(Array.isArray(roll.dropped) ? roll.dropped : [])
          return h('p', { className: 'pj-kv' }, (roll.label ? roll.label + '：' : ''), t('detail.roll', { dice: roll.dice, total: valueText(roll.total) }),
            roll.check ? t('detail.versus', { dc: roll.check.dc }) + checkText(roll.check) : null,
            faces.length > 1 ? h('span', { className: 'pj-muted' }, '［', faces.map((face, index) => h(React.Fragment, { key: index }, index ? '、' : '',
              dropped.has(index) ? h('s', { title: t('detail.dropped') }, String(face)) : String(face))), '］') : null,
            roll.secret ? h('span', { className: 'pj-muted' }, t('detail.secret')) : null)
        }

        /** 階段結果的一個值：檢定的結果改寫成一句，不顯示整個物件。 */
        function resultText(value) {
          const isCheck = value && typeof value === 'object' && ['dc', 'margin', 'tone', 'ok'].every(key => key in value)
          return isCheck ? checkText(value) : valueText(value)
        }

        /** 階段詳情：模糊階段列每題的答案、理由、題目原文、模型原始回覆；程序階段列步驟、設定的值、擲骰、改了哪些值。 */
        function StageDetail({ record, raw, item }) {
          const stage = record.stages ? record.stages[item.id] || {} : {}
          if (item.type === 'fuzzy') {
            const meta = stage.meta || {}
            const results = stage.results || {}
            const questions = (record.questions || []).filter(question => question.stage === item.id)
            const replies = raw && raw.stages ? raw.stages[item.id] : null
            return h('div', { className: 'pj-detail' },
              Object.keys(results).map(key => h(Collapsible, { key, title: key, defaultOpen: true }, () => h('div', null,
                h('p', null, t('detail.answer', { value: valueText(results[key]) })),
                meta[key] && meta[key].reason ? h('p', null, t('detail.reason', { value: meta[key].reason })) : null,
                meta[key] && meta[key].usedDefault ? h('p', { className: 'pj-tone-warn' }, t('records.usedDefault')) : null))),
              questions.map(question => h(Collapsible, { key: 'q' + question.no, title: t('detail.prompt', { no: question.no }), info: question.model }, () => h(RawText, { text: question.prompt }))),
              replies ? h(Collapsible, { title: t('detail.raw') }, () => h('div', null, replies.map(batch => h('div', { key: batch.no, className: 'pj-raw-batch' },
                h('p', { className: 'pj-subhead' }, t('detail.batch', { no: batch.no, model: batch.model })),
                batch.attempts.map((attempt, index) => h('div', { key: index },
                  h('p', { className: 'pj-muted' }, t('detail.rawAttempt', { n: index + 1, ms: num(attempt.ms || 0) })),
                  attempt.error ? h('p', { className: 'pj-tone-error' }, t('detail.rawError', { error: messageText(attempt.error) })) : null,
                  attempt.toolArgs ? h(RawText, { text: attempt.toolArgs }) : null,
                  attempt.text ? h(RawText, { text: attempt.text }) : null))))))
                : h('p', { className: 'pj-muted' }, t('detail.rawOnlyLatest')))
          }
          const trace = Array.isArray(item.trace) ? item.trace : []
          const changes = (record.changes || []).filter(change => change.stage === item.id)
          const rolls = (record.rolls || []).filter(roll => roll.stage === item.id)
          const results = stage.results || {}
          return h('div', { className: 'pj-detail' },
            h(Collapsible, { title: t('detail.trace', { n: trace.length }), defaultOpen: true }, () => h('ol', { className: 'pj-trace' },
              trace.map((step, index) => h('li', { key: index }, h('code', null, step.type || '?'), ' ', step.label ? step.label + ' ' : '', h('span', { className: 'pj-muted' }, step.at))))),
            Object.keys(results).length ? h(Collapsible, { title: t('detail.results'), defaultOpen: true }, () => h('div', null,
              Object.entries(results).map(([key, value]) => h('p', { key, className: 'pj-kv' }, h('span', { className: 'pj-kv-key' }, key), '：', resultText(value))))) : null,
            rolls.length ? h(Collapsible, { title: t('detail.rolls'), defaultOpen: true }, () => h('div', null,
              rolls.map((roll, index) => h(RollLine, { key: index, roll })))) : null,
            h(Collapsible, { title: t('detail.changes'), defaultOpen: true }, () => changes.length
              ? h('ul', { className: 'pj-changes' }, changes.map((change, index) => h('li', { key: index, className: 'pj-change' },
                h('span', { className: 'pj-change-path' }, String(change.path || '').replace(/^mvu\./, '')),
                h('span', { className: 'pj-change-value' }, change.op + ' ' + valueText(change.before) + ' → ' + valueText(change.after)))))
              : h('p', { className: 'pj-muted' }, t('detail.noChanges'))))
        }

        return { RecordsTab, RecordBody }
      }

      return { checkText, weightText, valueText, neighbours, createRecords }
    })()
    // ---- src/client/panel.js ----
    const __m_src_client_panel = (() => {
      // 側欄面板（B0，介面.md §8.1）：頂端狀態、提醒、分頁（紀錄、本局、卡片、插件），紀錄頁裡用分段選擇切換裁定／前情／提示詞。
      // 跳轉（介面 §9.1）：面板讀 store 的 nav，切到指定的頁和區、選中指定的輪，然後清掉 nav。

      const { t, num, messageText, cacheText, ownText } = __m_src_client_strings
      const { layerLabel } = __m_src_client_settings_fields
      const { modeText } = __m_src_client_parts

      /** 「N 分鐘前」。 */
      function agoText(at, now = Date.now()) {
        const minutes = Math.floor(Math.max(0, now - at) / 60000)
        return minutes < 1 ? t('prompt.justNow') : t('prompt.ago', { n: minutes })
      }

      /** 「其他插件的內容」一行的狀態（介面 §8.1.3）。row 是 lib/core/sections.js reportSections 的一筆。 */
      function otherText(row) {
        if (row.state === 'included') return t('prompt.others.included', { chars: num(row.chars) }) + (row.preset ? ' · ' + t('prompt.others.preset') : '')
        if (row.state === 'blocked') {
          const from = !row.layer || row.layer === 'builtin' ? t('prompt.others.default') : t('set.from', { layer: layerLabel(row.layer) })
          return t('prompt.others.blocked', { from }) + (row.inOutline ? ' · ' + t('prompt.others.inOutline') : '')
        }
        if (row.state === 'unread') return t('prompt.others.unread.' + row.reason)
        return t('prompt.others.none')
      }

      // 跳到某一層的設定：內建的跳到插件頁（介面 §8.7）
      const TAB_OF_LAYER = { game: 'game', card: 'card', user: 'plugin', builtin: 'plugin' }
      const TABS = ['records', 'template', 'game', 'card', 'plugin']

      function createPanel(React, { ui, store, hooks, parts, records, volumes, settings, template }) {
        const h = React.createElement
        const { Notice, Collapsible, Dropdown, RawText, Frame, Segmented, TabBar, Tag } = ui
        const { useQuery, useNav, useProgress, useLanguage } = hooks

        function Panel({ gameId }) {
          useLanguage()
          const nav = useNav()
          const { data: status } = useQuery('status', { gameId })
          const [section, setSection] = React.useState('ruling')
          const [tab, setTab] = React.useState('records')
          const [focus, setFocus] = React.useState(null)
          const [wantTurn, setWantTurn] = React.useState(null)
          const [anchor, setAnchor] = React.useState(null)
          React.useEffect(() => {
            if (!nav || (nav.gameId && nav.gameId !== gameId)) return
            if (TABS.includes(nav.tab)) setTab(nav.tab)
            if (nav.section === 'ruling' || nav.section === 'prompt' || nav.section === 'volumes') setSection(nav.section)
            if (Number.isInteger(nav.turn)) setWantTurn(nav.turn)
            if (nav.anchor !== null && nav.anchor !== undefined) setAnchor(nav.anchor)
            store.setNav(null)
          }, [nav, gameId])
          // path 有給時，那一頁的搜尋框填好那一項（key 換掉讓表單重新掛載）
          const onGoto = (layer, path) => { setFocus(path ? { path, at: Date.now() } : null); setTab(TAB_OF_LAYER[layer] || 'records') }
          const changeTab = value => { setFocus(null); setTab(value) }
          return h('div', { className: 'pj-root pj-panel' },
            h('header', { className: 'pj-panel-head' },
              h('div', { className: 'pj-panel-title' }, t('plugin.title')),
              status ? h('div', { className: 'pj-muted' }, status.isDefault ? modeText({ ...status, missed: null }) : t('mode.notDefault')) : null),
            status && status.missed ? h(Notice, { tone: 'warn' }, t('mode.missed') + '：' + t('mode.missedHint')) : null,
            status && status.isDefault && status.damper ? h(Notice, { tone: 'warn' }, t('damper.alert') + '：' + t('damper.hint')) : null,
            h(TabBar, { tabs: TABS.map(value => ({ value, label: t('panel.tab.' + value) })), value: tab, onChange: changeTab }),
            tab === 'records' ? h('div', { className: 'pj-panel-body', role: 'tabpanel' },
              h(Segmented, { label: t('panel.tab.records'), size: 'mini', value: section, onChange: setSection, options: [{ value: 'ruling', label: t('panel.section.ruling') }, { value: 'prompt', label: t('panel.section.prompt') }, { value: 'volumes', label: t('panel.section.volumes') }] }),
              section === 'ruling'
                ? h(records.RecordsTab, { gameId, wantTurn, onTurnHandled: () => setWantTurn(null) })
                : section === 'volumes'
                  // key 換成卷號：從 A4 跳過來時重新掛載，那一卷預設展開
                  ? h(volumes.VolumesTab, { key: 'vol:' + (anchor ?? ''), gameId, anchor, onAnchorHandled: () => {} })
                  : h(PromptTab, { gameId }))
              : tab === 'template'
                ? h('div', { className: 'pj-panel-body', role: 'tabpanel' }, h(template.TemplateTab, { gameId, onGoto }))
                : h('div', { className: 'pj-panel-body', role: 'tabpanel' }, h(tab === 'game' ? settings.GameTab : tab === 'card' ? settings.CardTab : settings.PluginTab, { key: tab + ':' + (focus ? focus.at : ''), gameId, onGoto, focus: focus ? focus.path : null })))
        }

        /** 紀錄 › 提示詞（介面 §8.1.3）：只保留最近一次的請求，存在記憶體。 */
        function PromptTab({ gameId }) {
          const read = useQuery('last-request', { gameId })
          const progress = useProgress(gameId)
          const [picked, setPicked] = React.useState('writer')
          if (read.loading && !read.data) return h(Frame, { state: 'loading' })
          if (read.error && !read.data) return h(Frame, { state: 'error', message: read.error, onRetry: read.reload })
          const data = read.data
          if (!data || data.state !== 'ok') {
            return h(Frame, { state: 'empty', message: progress ? t('prompt.generating') : t('prompt.empty') })
          }
          const list = Array.isArray(data.list) ? data.list : []
          const current = list.find(item => item.id === picked) || list[0]
          return h(Frame, { generating: progress ? t('prompt.generating') : null },
            h('div', { className: 'pj-prompt' },
              h('div', { className: 'pj-prompt-head' },
                h('span', null, t('prompt.request') + '：'),
                h(Dropdown, { label: t('prompt.request'), value: current.id, options: list.map(item => ({ value: item.id, label: messageText(item.label), hint: num(item.chars) })), onChange: setPicked }),
                h('span', { className: 'pj-muted' }, agoText(data.at))),
              h('p', { className: 'pj-muted' }, t('prompt.total', { chars: num(current.chars) }) + (current.id === 'writer' && data.cache ? ' · ' + cacheText(data.cache) : '') + (current.model ? ' · ' + current.model : '')),
              !data.presetBound && current.id === 'writer' ? h(Notice, { tone: 'warn' }, t('prompt.noPreset')) : null,
              data.passthrough ? h(Notice, { tone: 'info' }, t('prompt.passthrough')) : data.reused ? h(Notice, { tone: 'info' }, t('prompt.reused')) : null,
              current.id === 'writer' && Array.isArray(data.notes) && data.notes.length
                ? h('ul', { className: 'pj-notes' }, data.notes.map((note, index) => h('li', { key: index }, '⚠ ' + messageText(note)))) : null,
              h(OtherPlugins, { rows: data.external && data.external[current.id], target: current.id }),
              h('div', { className: 'pj-tree' }, current.tree.map(node => h(parts.PromptNode, { key: node.id, node })))))
        }

        /** 其他插件的內容：每個插件有沒有帶進這份請求、沒有的原因（介面 §8.1.3）。只有寫作和潤飾有。 */
        function OtherPlugins({ rows, target }) {
          if (!Array.isArray(rows) || !rows.length) return null
          return h('section', { className: 'pj-others' },
            h('div', { className: 'pj-set-subtitle' }, t('prompt.others')),
            h('ul', { className: 'pj-plain-list' }, rows.map(row => h('li', { key: row.id },
              h('span', { className: row.name ? '' : 'pj-mono' }, row.name ? ownText(row.name) : row.id), '：',
              h('span', { className: row.state === 'unread' ? 'pj-set-over' : 'pj-muted' }, otherText(row)),
              row.pending ? h('span', { className: 'pj-set-over' }, ' · ' + t('prompt.others.pending.' + target + '.' + row.pending)) : null))),
            rows.some(row => row.state === 'blocked' && !row.pending) ? h('p', { className: 'pj-muted pj-set-hint' }, t('prompt.others.howto')) : null)
        }

        return { Panel }
      }

      return { agoText, otherText, createPanel }
    })()
    // ---- lib/core/volumes.js ----
    const __m_lib_core_volumes = (() => {
      // 分卷摘要（設計.md §8）：完整原文窗口（L1）＋分卷摘要（L3）。純函式，不碰宿主。
      //
      // 「層」：歷史以「assistant＋user」一層一層算。第 k 層＝第 k 則正文（第 1 層是開場白）＋緊接的下一則玩家輸入。
      // 一卷涵蓋連續的幾層，所以被壓縮的範圍以玩家輸入結束，留下的窗口一定從 assistant 開始（§6.2）。
      // 卷記「已壓到第幾輪」（coveredTo，存檔輪號）：寫作器拿掉輪號 ≤ coveredTo 的正文和它後面的玩家輸入，背景切卷從 coveredTo＋1 讀起。
      // 用輪號對齊、不用層數，宿主的歷史少了哪一則也不會錯位。
      //
      // story-volumes 的值（存進 publishOutput，§8.4）：
      //   { v, coveredTo, nextNo, overview: Volume|null, volumes: [Volume] }
      //   Volume：{ no, from, to, layers, tokens, text, edited, cutTurn, model }
      //     no      卷號（一直往上加，歸併後不重排）；總覽沒有卷號
      //     from/to 涵蓋的存檔輪號；layers 這一卷有幾層；cutTurn 在哪一輪切出來（A4 分隔線畫在那一輪下方）

      const VOLUMES_VERSION = 1
      const OUTPUT_NAME = 'story-volumes'
      /** 宿主存檔用 UTF-8 位元組檢查 64 KB；我們留餘裕，超過 60,000 位元組就先歸併（§8.4）。 */
      const MAX_BYTES = 60000
      /** 摘要失敗期間窗口最多放寬到「上限 × 1.375」（預設 40K → 55K，§8.3）。 */
      const HARD_CAP_RATIO = 1.375
      /** 連續失敗幾輪後停止自動重試（§8.3）。 */
      const MAX_FAILURES = 3

      const CJK = /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF\u3000-\u303F]/u

      /**
       * token 估算（§8.1，2026-12-20 定）：中日韓文字（含全形標點）1 字算 1 token，其他字元每 3.5 個算 1 token，四捨五入。
       * 只用來判斷切卷和顯示，不求和供應商一致。
       */
      function estimateTokens(text) {
        if (typeof text !== 'string' || !text) return 0
        let cjk = 0
        let other = 0
        for (const char of text) {
          if (CJK.test(char)) cjk++
          else if (!/\s/.test(char)) other++
        }
        return Math.round(cjk + other / 3.5)
      }

      function byteLength(value) {
        return new TextEncoder().encode(JSON.stringify(value)).length
      }

      function emptyVolumes() {
        return { v: VOLUMES_VERSION, coveredTo: 0, nextNo: 1, overview: null, volumes: [] }
      }

      /** 讀到的 story-volumes 整理成固定的樣子；認不得的當作沒有。 */
      function normalizeVolumes(value) {
        if (!value || typeof value !== 'object' || !Array.isArray(value.volumes)) return emptyVolumes()
        if (Number.isInteger(value.v) && value.v > VOLUMES_VERSION) return { ...emptyVolumes(), newer: true }
        const volume = item => item && typeof item.text === 'string' ? {
          no: Number.isInteger(item.no) ? item.no : null,
          from: Number.isInteger(item.from) ? item.from : null,
          to: Number.isInteger(item.to) ? item.to : null,
          layers: Number.isInteger(item.layers) && item.layers > 0 ? item.layers : 0,
          tokens: estimateTokens(item.text),
          text: item.text,
          edited: item.edited === true,
          cutTurn: Number.isInteger(item.cutTurn) ? item.cutTurn : null,
          model: typeof item.model === 'string' ? item.model : null,
        } : null
        const volumes = value.volumes.map(volume).filter(Boolean)
        const overview = volume(value.overview)
        const lastTo = Math.max(0, ...[overview, ...volumes].filter(Boolean).map(item => item.to || 0))
        const coveredTo = Number.isInteger(value.coveredTo) ? value.coveredTo : lastTo
        const nextNo = Number.isInteger(value.nextNo) ? value.nextNo : Math.max(0, ...volumes.map(item => item.no || 0)) + 1
        return { v: VOLUMES_VERSION, coveredTo, nextNo, overview, volumes }
      }

      /** 摘要總量（總覽＋各卷）。 */
      function summaryTokens(state) {
        return (state.overview ? state.overview.tokens : 0) + state.volumes.reduce((sum, item) => sum + item.tokens, 0)
      }

      /**
       * getHistory 的輪次 [{ turn, input, text }]（存檔輪號，第 1 輪是開場白）→ 層。
       * 第 k 層＝第 k 輪的正文＋第 k+1 輪的玩家輸入；最後一層只有正文。
       */
      function layersOf(turns) {
        const list = (Array.isArray(turns) ? turns : []).filter(item => item && Number.isInteger(item.turn) && typeof item.text === 'string')
        return list.map((item, index) => {
          const next = list[index + 1]
          const input = next && typeof next.input === 'string' ? next.input : ''
          return { turn: item.turn, text: item.text, input, tokens: estimateTokens(item.text) + estimateTokens(input) }
        })
      }

      /** 原文窗口（還沒壓進卷的層，輪號 > coveredTo）：{ from, to, tokens, layers }。 */
      function windowOf(layers, coveredTo) {
        const rest = layers.filter(item => item.turn > coveredTo)
        return {
          from: rest.length ? rest[0].turn : null,
          to: rest.length ? rest[rest.length - 1].turn : null,
          tokens: rest.reduce((sum, item) => sum + item.tokens, 0),
          layers: rest.length,
        }
      }

      /**
       * 要不要切卷（§8.1）。history 是合併後的 settings.history；breakWhen 是本輪 volumes.breakWhen 的結果。
       * - 未達下限：不切；下限～上限：breakWhen 為真才切；達上限：一定切。
       * - 切多少：從最新往回留下至少 keep tokens 的層，其餘壓成一卷；至少壓一層、至少留一層。
       * layers 只要給 coveredTo 之後的（多給的會略過）。回傳 null 或 { count, layers, from, to, anchor, tokens, reason: 'break'|'force' }。
       * anchor 是卷之後第一個實際存在的輪（卷存在這一輪，設計 §8.4）：存檔輪號可能跳號，不能用 to＋1。
       */
      function planCut({ layers, coveredTo, history, breakWhen }) {
        const rest = layers.filter(item => item.turn > coveredTo)
        if (rest.length < 2) return null
        const total = rest.reduce((sum, item) => sum + item.tokens, 0)
        if (total < history.low) return null
        const forced = total >= history.high
        if (!forced && breakWhen !== true) return null
        let kept = 0
        let keepCount = 0
        for (let index = rest.length - 1; index >= 0 && kept < history.keep; index--) {
          kept += rest[index].tokens
          keepCount++
        }
        const count = Math.max(1, Math.min(rest.length - 1, rest.length - keepCount))
        const part = rest.slice(0, count)
        return { count, layers: part, from: part[0].turn, to: part[part.length - 1].turn, anchor: rest[count].turn, tokens: part.reduce((sum, item) => sum + item.tokens, 0), reason: forced ? 'force' : 'break', windowTokens: total }
      }

      /** 要壓成一卷的原文（給摘要模型）：每層標輪號；第 1 層是開場白。 */
      function sourceText(layers) {
        return layers.map(item => {
          const head = item.turn === 1 ? '【第 1 輪（開場白）】' : '【第 ' + item.turn + ' 輪】'
          return head + '\n' + item.text.trim() + (item.input && item.input.trim() ? '\n【玩家】' + item.input.trim() : '')
        }).join('\n\n')
      }

      /** 壓一卷的請求（§0.3 ④）。 */
      function volumeRequest(texts, layers, previous) {
        const before = previous ? '\n\n' + texts.summary.contextHeader + '\n' + previous : ''
        return { system: texts.summary.volume, messages: [{ role: 'user', text: texts.summary.sourceHeader + '\n' + sourceText(layers) + before }] }
      }

      /** 歸併（§8.2）：要不要歸併、歸併哪幾卷。卷數超過上限或總量超過上限時，把總覽＋最舊的一半（無條件進位）重壓。 */
      function planMerge(state, history) {
        const over = state.volumes.length > history.maxVolumes || summaryTokens(state) > history.summaryTotal
        if (!over || !state.volumes.length) return null
        const count = Math.max(1, Math.ceil(state.volumes.length / 2))
        return { count, volumes: state.volumes.slice(0, count) }
      }

      function overviewRequest(texts, overview, volumes) {
        const parts = []
        if (overview) parts.push(texts.summary.overviewHeader + '\n' + overview.text.trim())
        for (const item of volumes) parts.push(volumeTitle(texts, item) + '\n' + item.text.trim())
        return { system: texts.summary.overview, messages: [{ role: 'user', text: parts.join('\n\n') }] }
      }

      function volumeTitle(texts, item) {
        return texts.summary.volumeTitle.replace('{no}', String(item.no)).replace('{from}', String(item.from)).replace('{to}', String(item.to))
      }

      /** 新的一卷接在最後。 */
      function appendVolume(state, plan, text, { cutTurn, model }) {
        const next = {
          ...state,
          coveredTo: plan.to,
          nextNo: state.nextNo + 1,
          volumes: [...state.volumes, { no: state.nextNo, from: plan.from, to: plan.to, layers: plan.count, tokens: estimateTokens(text), text, edited: false, cutTurn, model: model || null }],
        }
        return next
      }

      /** 歸併結果：總覽換新，涵蓋範圍從原本總覽（或第一卷）開頭到最後一個被歸併的卷。 */
      function applyMerge(state, merge, text, { model }) {
        const first = state.overview || merge.volumes[0]
        const last = merge.volumes[merge.volumes.length - 1]
        const layers = (state.overview ? state.overview.layers : 0) + merge.volumes.reduce((sum, item) => sum + item.layers, 0)
        return {
          ...state,
          overview: { no: null, from: first.from, to: last.to, layers, tokens: estimateTokens(text), text, edited: false, cutTurn: null, model: model || null },
          volumes: state.volumes.slice(merge.count),
        }
      }

      /** 存之前的大小檢查（§8.4）：超過就截短總覽最舊的部分（開頭），截到放得下為止；還是放不下回傳 null。 */
      function fitBytes(state, max = MAX_BYTES) {
        if (byteLength(state) <= max) return { state, trimmed: 0 }
        if (!state.overview) return null
        let text = state.overview.text
        let trimmed = 0
        while (text.length > 200 && byteLength({ ...state, overview: { ...state.overview, text } }) > max) {
          const cut = Math.ceil(text.length * 0.1)
          text = text.slice(cut)
          trimmed += cut
        }
        const next = { ...state, overview: { ...state.overview, text, tokens: estimateTokens(text) } }
        return byteLength(next) <= max ? { state: next, trimmed } : null
      }

      /** ③ 前情的文字（§6.2）：有摘要就放總覽＋各卷，沒有就放 texts.writer.prologue。 */
      function prologueText(state, texts) {
        if (!state || (!state.overview && !state.volumes.length)) return texts.writer.prologue
        const parts = [texts.summary.prologueHeader]
        if (state.overview) parts.push(texts.summary.overviewHeader + '\n' + state.overview.text.trim())
        for (const item of state.volumes) parts.push(volumeTitle(texts, item) + '\n' + item.text.trim())
        return parts.join('\n\n')
      }

      /**
       * 寫作器的歷史窗口（§6.2、§8）：從第一則輪號 > coveredTo 的正文開始，前面的（含它們後面的玩家輸入）都已壓進卷。
       * history 是 materials.history（已整理成本輪之前）。
       * 回傳 { items, skipped }：skipped 是拿掉幾則；找不到這樣的正文（歷史沒有輪號，或全都壓過了）就不拿。
       */
      function windowHistory(history, coveredTo) {
        const list = Array.isArray(history) ? history : []
        if (!coveredTo) return { items: list, skipped: 0 }
        const index = list.findIndex(item => item && item.role === 'assistant' && Number.isInteger(item.turn) && item.turn > coveredTo)
        if (index <= 0) return { items: list, skipped: 0 }
        return { items: list.slice(index), skipped: index }
      }

      /**
       * 窗口硬上限（§8.3）：摘要一直失敗時窗口可超過上限，最多到 cap；再多就丟掉最舊的層。
       * 回傳 { items, dropped: { from, to }|null }。
       */
      function capWindow(items, cap) {
        const list = Array.isArray(items) ? items : []
        const layers = []
        for (const item of list) {
          if (item.role === 'assistant' || !layers.length) layers.push([item])
          else layers[layers.length - 1].push(item)
        }
        const tokensOf = layer => layer.reduce((sum, item) => sum + estimateTokens(item.text || ''), 0)
        let total = layers.reduce((sum, layer) => sum + tokensOf(layer), 0)
        let drop = 0
        while (total > cap && layers.length - drop > 1) {
          total -= tokensOf(layers[drop])
          drop++
        }
        if (!drop) return { items: list, dropped: null }
        const droppedTurns = layers.slice(0, drop).flat().filter(item => item.role === 'assistant').map(item => item.turn).filter(Number.isInteger)
        return { items: layers.slice(drop).flat(), dropped: droppedTurns.length ? { from: Math.min(...droppedTurns), to: Math.max(...droppedTurns) } : { from: null, to: null } }
      }

      /** 《前情總覽》分兩欄（§8.2）：照 texts.summary 的兩個欄名切開；切不出來時整段當「劇情脈絡」。 */
      function splitOverview(text, texts) {
        const a = texts.summary.milestonesTitle
        const b = texts.summary.contextTitle
        const source = typeof text === 'string' ? text : ''
        const ia = source.indexOf(a)
        const ib = source.indexOf(b)
        if (ia < 0 || ib < 0 || ib < ia) return { milestones: '', context: source.trim() }
        return { milestones: source.slice(ia + a.length, ib).trim(), context: source.slice(ib + b.length).trim() }
      }

      return { VOLUMES_VERSION, OUTPUT_NAME, MAX_BYTES, HARD_CAP_RATIO, MAX_FAILURES, estimateTokens, byteLength, emptyVolumes, normalizeVolumes, summaryTokens, layersOf, windowOf, planCut, sourceText, volumeRequest, planMerge, overviewRequest, volumeTitle, appendVolume, applyMerge, fitBytes, prologueText, windowHistory, capWindow, splitOverview }
    })()
    // ---- src/client/volumes.js ----
    const __m_src_client_volumes = (() => {
      // 紀錄 › 前情（介面.md §8.1.2）和 A4 卷分隔線（§8.5.4）。
      // 資料來自 'volumes' 查詢；編輯、重新生成、重試都是動作，成功後由 pj-rev 的 volumes 重查。

      const { rangeText } = __m_src_client_parts
      const { t, num, messageText } = __m_src_client_strings
      const { estimateTokens } = __m_lib_core_volumes

      /** 原文窗口的進度（下限、上限之間）：{ percent, line }。 */
      function windowProgress(window, history) {
        const tokens = window ? window.tokens : 0
        const percent = Math.max(0, Math.min(100, Math.round(tokens / history.high * 100)))
        let line
        if (tokens < history.low) line = t('vol.untilLow', { n: num(history.low - tokens) })
        else if (tokens < history.high) line = t('vol.betweenLowHigh', { n: num(history.high - tokens) })
        else line = t('vol.overHigh')
        return { percent, line, lowPercent: Math.round(history.low / history.high * 100) }
      }

      /** 一卷的標題。 */
      function volumeHeading(item) {
        if (item.no === null) return t('vol.overviewTitle', { tokens: num(item.tokens), range: rangeText(item) })
        return t('vol.volumeTitle', { no: item.no, range: rangeText(item), tokens: num(item.tokens) })
      }

      /** 生成中那張卡的文字。 */
      function jobLine(phase) {
        if (!phase) return t('vol.job.cut', { no: '' })
        if (phase.kind === 'merge') return t('vol.job.merge')
        if (phase.kind === 'regenerate') return t('vol.job.regenerate', { no: phase.no })
        return t('vol.job.cut', { no: phase.no })
      }

      /** A4：哪一卷在這一輪結束（只看目前還是獨立一卷的；併進總覽的不畫）。 */
      function volumeEndingAt(data, turn) {
        if (!data || !Array.isArray(data.volumes)) return null
        return data.volumes.find(item => item.to === turn) || null
      }

      function createVolumes(React, { ui, store, hooks }) {
        const h = React.createElement
        const { Button, Tag, Collapsible, Notice, Frame, Spinner, RawText, confirm, MoreMenu } = ui
        const { useQuery, usePersisted, useLanguage } = hooks

        function VolumesTab({ gameId, anchor, onAnchorHandled }) {
          const { data, error, loading, reload } = useQuery('volumes', { gameId })
          const { data: status } = useQuery('status', { gameId })
          const [editing, setEditing] = React.useState(null) // { target, text, original }
          const [busy, setBusy] = React.useState(false)
          const [message, setMessage] = React.useState(null)
          const [tipOpen, setTipOpen] = usePersisted('volumesTip', true)
          React.useEffect(() => {
            if (anchor !== null && anchor !== undefined && onAnchorHandled) onAnchorHandled()
          }, [anchor])

          if (loading && !data) return h(Frame, { state: 'loading' })
          if (error && !data) return h(Frame, { state: 'error', message: t('common.error', { message: error }), onRetry: reload })
          if (!data) return null
          if (status && status.isDefault === false && !data.volumes.length && !data.overview) return h(Frame, { state: 'inactive', message: t('vol.inactive') })

          const job = data.job || {}
          const running = !!job.running
          const progress = windowProgress(data.window, data.history)
          const items = [...(data.overview ? [data.overview] : []), ...data.volumes]
          const latestNo = data.volumes.length ? data.volumes[data.volumes.length - 1].no : null
          // 從 A4 跳過來的那一卷（總覽沒有卷號，不會是目標）
          const isAnchor = item => Number.isInteger(anchor) && item.no === anchor

          const act = async (name, args, done) => {
            setBusy(true)
            setMessage(null)
            try {
              await store.action(name, { gameId, ...args })
              if (done) done()
            } catch (failure) {
              setMessage(messageText(failure && failure.message ? failure.message : String(failure)))
            } finally {
              setBusy(false)
            }
          }

          const regenerate = async () => {
            const volume = data.volumes[data.volumes.length - 1]
            if (!volume) return
            const answer = await confirm({
              gameId, title: t('vol.regen.title', { no: volume.no }), body: t('vol.regen.body'),
              actions: [{ value: 'cancel', label: t('common.cancel') }, { value: 'go', label: t('vol.regen.go'), primary: true }],
            })
            if (answer.value === 'go') act('volumes/regenerate', { base: data.base })
          }

          const copy = text => {
            try {
              if (typeof navigator !== 'undefined' && navigator.clipboard) navigator.clipboard.writeText(text)
            } catch (ignored) {}
          }

          // 一般函式（不是元件）：在 VolumesTab 裡定義元件會每次重畫都換新型別，文字框會失去焦點
          function renderBody(item) {
            const target = item.no === null ? 'overview' : item.no
            if (editing && editing.target === target) {
              const tokens = estimateTokens(editing.text)
              return h('div', { className: 'pj-vol-edit' },
                h('textarea', { className: 'pj-textarea', value: editing.text, rows: 8, 'aria-label': volumeHeading(item), onChange: event => setEditing({ ...editing, text: event.target.value }) }),
                h('div', { className: 'pj-muted' }, t('vol.edit.tokens', { n: num(tokens), before: num(item.tokens) })),
                h(Notice, { tone: 'info' }, t('vol.edit.cacheNote')),
                h('div', { className: 'pj-actions' },
                  h(Button, { kind: 'small', disabled: busy, onClick: () => setEditing(null) }, t('common.cancel')),
                  h(Button, { kind: 'primary', disabled: busy || !editing.text.trim() || editing.text === editing.original,
                    onClick: () => act('volumes/edit', { base: data.base, target, text: editing.text }, () => setEditing(null)) }, t('common.save'))))
            }
            const actions = h('div', { className: 'pj-actions' },
              h(Button, { kind: 'small', disabled: running || busy || !data.base, title: running ? t('vol.edit.busy') : undefined, onClick: () => setEditing({ target, text: item.text, original: item.text }) }, t('vol.edit')),
              h(Button, { kind: 'small', onClick: () => copy(item.text) }, t('vol.copy')))
            if (item.no === null) {
              return h('div', { className: 'pj-vol-body' },
                item.milestones ? h('section', { className: 'pj-section' }, h('div', { className: 'pj-subhead' }, t('vol.milestones')), h(RawText, { text: item.milestones, mono: false })) : null,
                h('section', { className: 'pj-section' }, h('div', { className: 'pj-subhead' }, t('vol.context')), h(RawText, { text: item.context || item.text, mono: false })),
                running ? h('div', { className: 'pj-muted' }, t('vol.edit.busy')) : null,
                actions)
            }
            return h('div', { className: 'pj-vol-body' }, h(RawText, { text: item.text, mono: false }), running ? h('div', { className: 'pj-muted' }, t('vol.edit.busy')) : null, actions)
          }

          return h('div', { className: 'pj-volumes' },
            h('div', { className: 'pj-vol-head' },
              h('div', { className: 'pj-vol-head-row' },
                h('div', null, data.window && data.window.layers
                  ? t('vol.window', { range: rangeText(data.window), tokens: num(data.window.tokens) })
                  : t('vol.windowEmpty')),
                latestNo !== null ? h(MoreMenu, { items: [{ label: t('vol.regen.menu'), disabled: running || busy || !data.base, onSelect: regenerate }] }) : null),
              h('div', { className: 'pj-meter', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': progress.percent, 'aria-label': progress.line },
                h('div', { className: 'pj-meter-fill', style: { width: progress.percent + '%' } }),
                h('div', { className: 'pj-meter-mark', style: { left: progress.lowPercent + '%' } })),
              h('div', { className: 'pj-muted' }, progress.line),
              h('div', { className: 'pj-vol-tip' },
                h('button', { type: 'button', className: 'pj-linkish', 'aria-expanded': tipOpen, onClick: () => setTipOpen(!tipOpen) }, 'ⓘ ' + t('vol.tip') + (tipOpen ? ' ▴' : ' ▾')),
                tipOpen ? h('div', { className: 'pj-muted' }, t('vol.tipDetail')) : null)),
            data.newer ? h(Notice, { tone: 'warn' }, t('vol.newer')) : null,
            job.stopped ? h(Notice, { tone: 'error', action: h(Button, { kind: 'small', disabled: busy, onClick: () => act('volumes/retry', {}) }, t('vol.retry')) },
              t('vol.stopped', { n: job.failures, message: job.lastError ? messageText(job.lastError.message) : '' })) : null,
            !job.stopped && job.failures ? h(Notice, { tone: 'warn' }, t('vol.failed', { n: job.failures, message: job.lastError ? messageText(job.lastError.message) : '' })) : null,
            job.dropped ? h(Notice, { tone: 'warn' }, t('vol.dropped', { range: rangeText(job.dropped) })) : null,
            message ? h(Notice, { tone: 'error' }, message) : null,
            items.length
              ? h('div', { className: 'pj-vol-list' }, items.map(item => h(Collapsible, {
                key: item.no === null ? 'overview' : 'v' + item.no,
                className: 'pj-vol' + (isAnchor(item) ? ' pj-vol-anchor' : ''),
                defaultOpen: (item.no !== null && item.no === latestNo) || isAnchor(item),
                title: volumeHeading(item),
                info: h(React.Fragment, null,
                  item.edited ? h(Tag, { tone: 'muted' }, t('vol.edited')) : null,
                  editing && editing.target === (item.no === null ? 'overview' : item.no) ? h(Tag, { tone: 'accent' }, t('vol.editing')) : null),
              }, () => renderBody(item))))
              : h('p', { className: 'pj-empty' }, t('vol.empty', { low: num(data.history.low) })),
            running ? h('div', { className: 'pj-card pj-vol-job', role: 'status' }, h(Spinner), h('span', null, jobLine(job.phase))) : null,
            h('div', { className: 'pj-muted pj-vol-foot' }, t('vol.total', { tokens: num(data.summaryTokens), max: num(data.history.summaryTotal), n: data.volumes.length, maxVolumes: data.history.maxVolumes })))
        }

        /** 「⋯」選單：只有幾個動作時用。點外面或 Esc 收起。 */
        /** A4：這一卷涵蓋的最後一輪下方。只能看，不能編輯。 */
        function VolumeDivider({ gameId, turn }) {
          useLanguage()
          const { data } = useQuery('volumes', { gameId })
          const volume = volumeEndingAt(data, turn)
          if (!volume) return null
          return h('div', { className: 'pj-root pj-divider' },
            h(Collapsible, {
              className: 'pj-divider-line',
              title: t('vol.divider', { no: volume.no, range: rangeText(volume) }),
              info: h('span', { className: 'pj-muted' }, t('vol.dividerSummary')),
            }, () => h('div', { className: 'pj-vol-body' },
              h(RawText, { text: volume.text, mono: false }),
              h('div', { className: 'pj-actions' }, h(Button, { kind: 'small', onClick: () => store.navigate(gameId, { section: 'volumes', anchor: volume.no }) }, t('vol.openInPanel'))))))
        }

        return { VolumesTab, VolumeDivider, MoreMenu }
      }

      return { windowProgress, volumeHeading, jobLine, volumeEndingAt, createVolumes }
    })()
    // ---- src/client/main.js ----
    const __m_src_client_main = (() => {
      // 瀏覽器端入口（M5）：一個 store，註冊 A1 狀態一節、A2 輸入框上方的進度、A3 每輪下方的本輪裁定、A5 重新裁定按鈕、
      // B0 側欄面板（紀錄、本局、卡片、插件四頁），和 DSH 插件管理頁的設定區（插件分頁；宿主目前不顯示這個位置，介面 §7.3 C1 延後）。
      // apply 出錯會讓整個 DSH 頁面打不開，所以每一項註冊都各自包在 try/catch 裡，失敗只放棄那一項。

      const { PLUGIN_ID } = __m_src_client_plugin_id
      const { createSettings } = __m_src_client_settings
      const { createRulesArea } = __m_src_client_rules_area
      const { createRuleEditor } = __m_src_client_rule_editor
      const { createTemplate } = __m_src_client_template
      const { createStore, createHooks, PANEL_ID } = __m_src_client_store
      const { createUi } = __m_src_client_ui
      const { createParts } = __m_src_client_parts
      const { createInGame, canRejudge } = __m_src_client_ingame
      const { createRecords } = __m_src_client_records
      const { createPanel } = __m_src_client_panel
      const { createVolumes } = __m_src_client_volumes
      const { t } = __m_src_client_strings

      function createClientPlugin(require, css) {
        return {
          name: PLUGIN_ID,
          inject: ['tavernUi', 'slots'],
          apply(ctx) {
            if (!ctx || !ctx.tavernUi) return
            const tavernUi = ctx.tavernUi
            try {
              injectCss(css)
            } catch (error) {
              warn('樣式載入失敗', error)
            }
            let React
            let views
            try {
              React = require('react')
              views = createViews(React, tavernUi)
            } catch (error) {
              warn('畫面建立失敗', error)
              return
            }
            const h = React.createElement
            const { store, settings, ingame, volumes, Panel } = views

            // B0：右側欄「開始 → 插件」的面板
            register('側欄面板', () => {
              if (typeof tavernUi.registerPanel !== 'function') return
              tavernUi.registerPanel({ id: PANEL_ID, title: t('plugin.title'), render: ({ gameId }) => h(Panel, { gameId }) })
            })
            // A1：酒館狀態頁的一節；render 直接用元件，回傳 null 時宿主隱藏整節
            register('狀態頁一節', () => {
              if (typeof tavernUi.registerStatusSection !== 'function') return
              tavernUi.registerStatusSection({ id: 'status', title: t('plugin.title'), render: ingame.StatusSection })
            })
            // A2：輸入框上方，只在本插件生成中出現
            register('輸入框上方的進度', () => {
              if (typeof tavernUi.registerComposerSlot !== 'function') return
              tavernUi.registerComposerSlot({ id: 'progress', modes: ['play'], render: ({ sessionId }) => h(ingame.Composer, { gameId: sessionId }) })
            })
            // A3＋A4：每輪正文下方，同一個 registerTurnView，A3 在前；寫完（settled）才出現。
            // A3 開場白沒有；A4 畫在卷涵蓋的最後一輪下方（第 1 卷可能只有開場白）
            register('每輪下方的本輪裁定與卷分隔線', () => {
              if (typeof tavernUi.registerTurnView !== 'function') return
              tavernUi.registerTurnView({
                id: 'ruling', label: t('plugin.title'), placement: 'after',
                render: ({ gameId, turn, settled, streaming, greeting }) => {
                  if (!gameId || streaming || !settled || !Number.isInteger(turn)) return null
                  return h(React.Fragment, null,
                    greeting ? null : h(ingame.TurnSummary, { gameId, turn }),
                    h(volumes.VolumeDivider, { gameId, turn }))
                },
              })
            })
            // A5：最新一輪的「重新裁定」
            register('重新裁定按鈕', () => {
              if (typeof tavernUi.registerMessageAction !== 'function') return
              tavernUi.registerMessageAction({
                id: 'rejudge', label: t('action.rejudge'),
                when: context => canRejudge(store, context),
                run: async context => {
                  const entry = store.peek('status', { gameId: context.gameId })
                  const status = entry && entry.data
                  await store.action('rejudge', { gameId: context.gameId, turn: context.turn, textVersion: status ? status.textVersion : undefined })
                },
              })
            })
            // DSH 插件管理頁（側欄「插件」）的設定區；有這一頁的 DSH 才看得到
            register('插件設定區', () => {
              if (!ctx.slots || typeof ctx.slots.inject !== 'function') return
              const add = () => ctx.slots.inject('plugins.item', () => ctx.slots.register({
                name: 'plugins.item', id: PLUGIN_ID, order: 120, label: () => t('plugin.title'),
              }, ({ view }) => view === 'summary' ? t('plugin.summary') : h(settings.PluginTab, {})))
              if (typeof ctx.effect === 'function') ctx.effect(add, '正文前裁定：插件設定區')
              else add()
            })
          },
        }
      }

      /** 建立 store 和全部畫面（測試也用它）。 */
      function createViews(React, tavernUi) {
        const store = createStore(tavernUi)
        const hooks = createHooks(React, store)
        const ui = createUi(React, tavernUi)
        const parts = createParts(React, ui)
        const ingame = createInGame(React, { ui, parts, store, hooks })
        const records = createRecords(React, { ui, parts, store, hooks, ingame })
        const volumes = createVolumes(React, { ui, store, hooks })
        const ruleEditor = createRuleEditor(React, { ui, store, parts, records })
        const rulesArea = createRulesArea(React, { ui, store, hooks, editor: ruleEditor })
        const settings = createSettings(React, { ui, store, hooks, rulesArea })
        const template = createTemplate(React, { ui, hooks })
        const { Panel } = createPanel(React, { ui, store, hooks, parts, records, volumes, settings, template })
        return { store, hooks, ui, parts, ingame, records, volumes, settings, template, Panel }
      }

      function register(what, fn) {
        try { fn() } catch (error) { warn(what + '註冊失敗', error) }
      }

      function warn(what, error) {
        try { console.warn('[' + PLUGIN_ID + '] ' + what + '：', error && error.message) } catch (ignored) {}
      }

      function injectCss(css) {
        if (!css || typeof document === 'undefined') return
        const id = PLUGIN_ID + '-style'
        if (document.getElementById(id)) return
        const style = document.createElement('style')
        style.id = id
        style.textContent = css
        document.head.appendChild(style)
      }

      return { createClientPlugin, createViews }
    })()
    return __m_src_client_main.createClientPlugin(__require, __PJ_CSS)
  },
})
