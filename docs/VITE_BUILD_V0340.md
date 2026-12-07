# v0.34.0 — Vite 正式建置整合

#63 已合併 main f20842c211474d32d7d86deffc64cd23d54047fb，PR CI #47755471890 / main CI #47755737144 全數成功。使用者回報串流錯誤；核對 GitHub 後發現尚無 v0.34.0 提交或分支，從 main 開始，不重複建立。

- src/production-entry.js 依序載入 React bridge 及既有 app；Vite dev 使用此入口，production library 產生單一 IIFE，不需外部 JS、dynamic import 或 CDN。src/app.js 保留原生 source-only 路徑。
- Pages 不再整棵複製 src 或載入 React-only bundle 和多份 app 模組，改為 defer 載入 src/workpulse-app.js。CSS 順序維持原本，PWA manifest/worker/靜態完整性 allowlist 保留，且不快取原始 src。
- unified GAS 內嵌相同 Vite 成品，保留 ASCII/base64/UTF-8 loader、portal guard、三檔部署、server RPC inventory 與 manifest 權限。歷史 public/admin 相容包仍使用原 native 串接；不增加後端權限，未操作 Google Sheets/Drive。這是建置整合而非整站 React ownership 或已移除所有 legacy UI。
- verify-frontend.mjs 比較 Pages/unified GAS 解碼的 JS 逐位元組完全一致、SHA-256、單一 JS 檔與 PWA allowlist；既有 verify-gas 驗證仍核對三檔、語法、版本、manifest 與入口標記。60組瀏覽器和真實時鐘探針改測同一正式 bundle；GAS mock/權限、PWA offline、重複切頁及生命週期測試保留。尚未新增長時間 heap 實測。
- #63 基準：React-only bundle 268075 bytes/gzip81558；Chrome ready ms 561/103/66/65/71/59，overview→history165ms，smoke median748/p95 853/max939。新版完整應用 bundle 與舊 React-only 包不是同一範圍，不可直接宣稱增減比例；需合計舊版 app 模組原始 bytes/gzip 或另行同測法。新版 CI 待確認。
- 下一階段：先確認本批 CI/手動合併與 main 綠燈，分批統一剩餘 controller/React root ownership、提示與 legacy fallback，進行真實長時間 heap/observer/listener 測試及效能比較；六大原則、原草稿/寫入保護不可降低。勞健保/扣項、真實 GAS/手機/Excel 及正式驗收未完成；不自動 Merge、部署或重初始化。
