# GitHub Pages 線上預覽（BQ）

正式 WorkPulse main 與 Pages 發布條件不變。使用另一個 repository WorkPulse-Preview 作獨立 Pages 發布目標；原 repository 的 Pages 不切換分支、不覆蓋。現有完整 UI 與美工展示包可重用，仍是記憶體模擬，刷新重設。非正式員工/管理員權限，不含真 Google 資料、金鑰、GAS URL 或正式後端。Pages 可公開看到，禁止輸入真實資料。

1. 管理員在 GitHub 建立同帳號的空白 public repository WorkPulse-Preview（可選 Add README 初始化 main），Settings > Pages > Source 選 GitHub Actions。現有連接器無 create-repository/Pages 設定工具，須由管理員建立與啟用。
2. 開發方把 docs/preview-pages-workflow.yml 複製為新 repository .github/workflows/preview-pages.yml，並寫入 source-sha.txt（來源 WorkPulse 已驗收的 40 位 commit SHA）。僅新 repo main push 或手動 workflow 觸發，限制 repo/ref，無跨 repo 寫入 token。
3. workflow 以精確 commit checkout 公開來源，建置模擬包、Chromium 檢查 file/HTTP 子路徑、上傳靜態 allowlist，再發布。每次只更新 source-sha.txt 指向已通過 CI 的新 commit。
4. preview-version.json 顯示版本、檔案摘要；頁面有版本及模擬標示。先確認 deploy 成功與實際 URL，再通知使用者。不要把預計網址當成已上線。

目前新增 BQ 尚未驗 CI、尚未建立新 repository 或發布。後續在 preview 專用路徑增添 Discord 式角色 UI 模擬、可保存測試資料（需隔離且明確清除）；目前沿用記憶體替身，不宣稱完整整合。GAS 兩公司隔離專案與四簿保留，真正資料讀寫及授權另驗。BP CI 49504026525 check/browser_smoke/artwork_soak/build_pages success，deploy skipped。
