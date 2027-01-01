# v0.41.10 每日工作台與長工時核對
基準：main #148 / 34a257f，Actions #552 成功（使用者已在正式 GAS 驗收 v0.41.9）。本批為候選，不自動合併或部署。

## 決策
- 使用者選定 A 月曆工作台 + C 清單檢視。出勤與日誌共用日期及選定人員；分別儲存，保留既有 API、版本衝突、待同步復原及權限。狀態和歷史已存內容顯示於同日，新增預設空白，原紀錄可明確編輯；完全相同工作追加前再確認。舊深連結仍可用；統計分析與系統設定保持後段，美工與工作交代不改。
- 月曆及清單使用同月確認快照；不將未讀、失敗或未登記推定為零。出勤先可見，日誌當月背景讀取，一月快照供所有每日切換共用；不因切日重查雲端。使用相同骨架載入、獨立儲存提示、手機單欄與跳至欄位按鈕。實際 GAS 延遲需部署後同條件 HAR 驗收。
- 工作類型新增適用內容說明、分群、排序、停用。管理員用「工作類型」「類型群組」兩個設定頁，群組停用會隱藏內部類型；保留最後至少一個使用中類型。增設控制表 Meta 的可選 workCategoryCatalog JSON，不變動任何資料表表頭；舊日誌保留當時名稱；原工作類型清單仍為 active keys，既有資料未設定群組時維持未分組。未配置群組的舊版前端仍可查閱，配置後管理請使用新版，保留版本與稽核。
- 早到未提供勞務仍以實際開始工作時間登記；超過 12 小時可在確認後完整保存，不截斷；GAS 嚴格布林確認、稽核，離線薪資保留已登記總工時／天數，另列自動核算有效部分。會計須人工核算完整加給、原因及確認實際工時，不將異常工時自動套級距或視作核准延長工時。原薪資公式、休假、權限與離線保存不變。
- 開發使用 xicloud-web-design-engineering、最小必要讀取及修改；不新增第三方套件。

## 對應模組
- src/features/journals/daily-work.js、src/app/main.js、src/features/attendance/attendance-ui.js、styles/daily-work.css：工作台及日誌共用流程。
- src/features/journals/categories.js、src/features/admin及 apps-script/shared/Core.gs、admin/OwnerCategories.gs：群組與適用說明。
- src/features/attendance/attendance.js、attendance-state.js、apps-script/attendance/Attendance.gs、AttendanceSave.gs、src/services/field-recovery.js：長工時確認完整提交。
- src/features/payroll/payroll*.js：記錄總量與可計算量分離、人工核對。

## 驗收
1. 月曆任選日期，出勤及日誌同日；有紀錄顯示數量與明細，未讀明確提示。切清單、回月曆、跨月、人員切換、編輯既有日誌與追加、單獨歷史匯出；確認草稿提示及無其他人員資料洩漏。
2. 長工時例 07:00 至 22:00、實際休息 60 分鐘，保存前確認 14 小時／加班 6 小時；取消不寫入，確認後重新載入仍完整。薪資匯出核對 14 小時在已登記總量、人工核算加給並勾長工時核對，正常工時仍可自動計算。
3. 系統設定新增群組與類型、說明、排序、停用、重開，員工只見使用中類型及說明、舊工作不被重寫。授權不足應由後端拒絕。
4. 320–1920px 及橫向手機回歸，無頁面溢出、主要按鈕可操作、各自儲存，歷史／統計／美工與部署一致。原始候選環境無可用 Chromium，首輪 #553 找到舊主選單測試入口，已同步巡檢、真實 GAS 模擬及壓力測試至每日工作台入口；後續跨月驗收修正見下節。不得在 CI 全綠前合併／部署。


## 2027-01-01｜PR #150 跨月瀏覽器驗收修正
- 失敗來源：原 PR head `dda900f77c5991a8cd33bcc69a76a5fe02d13e5c`，[Actions #53153651071 / job #164598522804](https://github.com/XiCloudPayComTw/WorkPulse/actions/runs/53153651071/job/164598522804)，隔離 Pages 驗收 `history-compact | not-ready: history-compact`。前段正式路由 smoke 已通過；不是新版歷史入口 DOM 消失。隔離種子 `demo-preview/seed.js` 滾動最近 42 天且只填平日，1/1（星期五）預設當月僅一個實際工作日，測試卻硬等至少兩組。歷史查詢及收合功能正常。
- 原 453 個檔案 size/Git blob SHA 驗證、還原真實 commit/tree；本機隔離 Chromium 實際聚焦測試保留原 history 段落：原版重現同一 `history-compact`，修版實際顯示 2027-01（1 日）→ 2026-12（23 日），收合、第一日展開明細、第二日唯一展開、關閉及還原原月成功。修改 `scripts/smoke-pages-preview.mjs`：先核對真實 route/active nav 與預設當月的精確資料日期及空狀態，再使用 UI 月份 input 選前月，維持至少兩個實際日期；同時驗證 aria、明細可見及正確日期，最後復原月份。無新增假日誌、無跳過或縮減原測項。用真實種子＋選擇器交叉分析 2024–2031 的 8,766 個日期×三人情境，零不一致，521 個預設月不足兩日。
- 真實 320/390px 每日工作台額外檢查揭露日誌未填標記共用 `.empty` 類別，誤繼承整頁空狀態的 62px/20px padding，實際標記跨出日格；僅在 `styles/daily-work.css` 限定月曆標記 reset padding、允許換行、小螢幕 grid 單欄。行動歷史匯出原按鈕曾因歷史樣式隱藏，現在既有按鈕在 <=900px 顯示，保持原處理流程和權限，不重排核心 UI。Chromium 合成 GAS 在 320/390px 注入精確樣式後日格溢出 0，既有 HTML 匯出按鈕可點擊並攔截產物驗證 v0.41.10 與合成日誌。新增 `browser-smoke.mjs` 中日格標記邊界與行動匯出可見性斷言；桌面歷史、每日草稿、重複追加確認與兩種獨立儲存回歸亦通過。
- 預先辨識另一個會阻擋後續 CI 的發行檢查：`scripts/artwork-release-policy.mjs` 固定 v0.41.9 IIFE digest 未隨候選更新。原候選的實際正式 JS 791,882 bytes / gzip 251,203，兩次獨立建置、遠端原 check log 與本機 GAS 解碼一致，SHA-256 `f3429825123a3985953b0351e9e85ab963a70ac11fc06b0f0ba7e2821738d03c`。只更新已審查的固定 digest 與註解，隔離路徑、候選標記、人工發布門檻、負向斷言不放寬。GAS 恰 3 檔及 54 個 RPC 清冊；隔離預覽獨立 manifest、同版號及 source commit，不把故意不同的 preview bundle 誤稱正式 IIFE 相同。既有 5/5 release-policy 負向測試覆核。
- 原候選本機 `npm run verify` 615/615；獨立 Node/GAS 相關 170/170，擴充合成 GAS 99/99（含 12h 臨界／跨夜 13h、嚴格布林長工時確認、讀回原總量、舊工作類型停用後原記錄可改但不可新建、版本及重送稽核）。14h/6h OT 匯出原值、人工薪資核算、不截斷；正常薪資公式不變、待同步同 request ID 及回執確認。
- 五款視窗 320×844、390×844、844×390、1366×900、1920×1080 的實際 Chromium 合成 GAS RPC 檢查 35/35：startup + journal；同月 3次月曆與1次清單切換零追加 RPC，跨月只出勤＋日誌各1。並非正式 GAS 延遲測量。原候選全本機完整靜態及單元驗證與局部 browser 證據已實際取得；本地 full Chrome CLI 受環境 Unix socket 限制，CDP headless Chromium 可運行聚焦測試，完整原版/修版動態 smoke 在該替代引擎出現 stationary-text-fade 不同結果。因此完整不變的官方 Chrome 驗證以 PR 遠端 CI 為準，不宣稱本地完整 browser_smoke 通過。
- 四位原生 GPT-6.2 Sol Extra High 子代理獨立分析/驗收；ImageGen 0，無 Work/Codex。保留原分支 `feature/v0.41.10-daily-workspace`、[PR #150 最新 checks](https://github.com/XiCloudPayComTw/WorkPulse/pull/150/checks)，最終 exact head、CI 數據與產物連結見 PR 驗收留言；不自行 merge、部署或接觸正式資料，實際 GAS 帳戶權限、長工時、薪資及 HAR 仍由使用者在核准部署後驗收。
- 最終修正版（含實際 CSS）重新執行 `npm run verify` 615/615、正式 Pages 邊界、GAS 三檔與 IIFE parity、隔離 Pages 建置均通過；同一正式 IIFE digest 不變。獨立無 CSS 注入的實際 rebuilt GAS Index Chromium 1366／390／320 三種視窗皆全流程通過，日格標記溢出 0；實際點擊匯出所得 HTML blob 版號及合成日誌正確，獨立兩種儲存各一次。只模擬 RPC，未操作公司資料。
