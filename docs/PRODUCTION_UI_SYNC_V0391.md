# v0.39.1｜正式入口 UI 同步與發布驗收

基礎：main 547e16e55d6098aaeb1c647e9fc27e8a34757d05。先同步核心 UI 並阻止部署版本誤判，保留已初始化 TEST DB、原有 GAS 專案與網址。此次只變更前端、建置與驗收，不更動 GAS 後端、資料結構或 OAuth 範圍。

## 變更
- 工作日誌正式與預覽共用三段布局與工作序號樣式；日誌資料仍由原 RPC 或本機展示資料層提供。
- 歷史紀錄預設收合，只展開一個日期；搜尋、分頁、無障礙狀態維持共用控制器。
- 正式統一入口的管理員控制台分為人員與基礎資料、身分與權限、部署與驗收、備份與維護。切換同頁分區不丟棄人員編輯器；離開權限區清除一次性配對碼，忙碌時不能切換。
- 工作交代歷史以日期收合；美工正式交易區使用共用分區按鈕。預覽 iframe、模擬人員、模擬資料及候選操作不進入正式包；正式美工功能是否啟用仍遵循既有設定與伺端權限。因此預覽與正式資料呈現並非完全相同。
- package 及正式畫面版本統一 v0.39.1；Pages 正式版與 GAS HTML 顯示實際 git HEAD 的七位提交識別，兩者 IIFE 仍須位元組一致。發布邊界 digest 由本機實際解碼比對更新，須待 CI 再驗證。
- 部署檢查若 dataFolder 或 controller 失敗，提示資料持有者執行唯讀檢查及授權；不放寬存取、不可重設 DB。

## 發布／人工驗收順序
1. 使用者審閱並手動合併 PR（需等待 CI 全數通過）。從合併後 main 的成功 Actions run 取得 unified 三檔包，核對 commit。
2. Google Apps Script 原 TEST 專案：替換 Code.gs、Index.html、appsscript.json，保留 Script Properties、原資料夾與控制試算表 ID。**不要執行 workPulseInitialize**。
3. 在 Google 編輯器由資料持有者執行 workPulseInitializationCheck，依 Google 提示授權；若未提示，檢查同一專案、同一帳號、manifest 及私人檔案所有權。此步驟不保證現場權限問題一定修復。
4. 以管理部署作業鉛筆編輯現有部署、版本選「新版本」，維持目前私人測試。他人暫不取得網址。重新整理原 /exec 網址，核對 v0.39.1 與 main commit 七位。
5. 在系統設定 > 部署與驗收重新執行部署準備度、逐項核對；通過後依原交接規則測試正式人員、本人資料範圍、出勤/日誌寫入與跨裝置讀回、備份與還原、手機與報表，才考慮開放符合既定 access mode 的人員。

本機驗證：npm run verify 552/552 tests，三檔包與 53 RPC inventory 驗證通過；正式 Pages/GAS IIFE SHA-256 e180274ff05540dee85177c1722c4660799f9ef42f6b07d67ff66ff06b55d0e2。執行環境的 chromium 啟動器缺少真正二進位檔，以 GitHub Actions 的真實 Chrome 為正式瀏覽器驗收門檻。無實際 GAS、Drive 或資料庫操作。

第一輪 CI #49961341538：check 通過；Chrome 320px 管理設定分區切換失敗，確認分區事件錯誤置於 access-admin 專用事件區塊內。將分區事件移至獨立分支後重新驗證，原權限 RPC 守衛保留；等待新提交的實際瀏覽器 CI。
