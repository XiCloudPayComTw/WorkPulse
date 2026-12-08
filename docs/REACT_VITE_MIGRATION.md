# React + Vite 漸進遷移與任務優先設計

2026-12-07 使用者指定 React + Vite，保留現行視覺，出勤、日誌、歷史的主功能首屏優先；所有修改桌機/平板/手機直橫向同步，保持每批效能量測與資料夾分層。#55 已合併 main e806b8f，main CI #47726520150 成功。原 v0.31.3 勞健保/扣項與薪資完整驗收仍待開發，未取消。

## 參考成熟產品（以公開官方功能文件與操作模式為基礎，非複製程式碼或品牌）
- Clockify 手動時間記錄與 Timesheet：https://clockify.me/help/track-time-and-expenses/creating-a-time-entry 、https://clockify.me/help/track-time-and-expenses/adding-time-manually 。先呈現使用者要填的時間和日期。
- Kimai Timesheet / Calendar：https://www.kimai.org/documentation/timesheet.html 、https://www.kimai.org/documentation/calendar.html 。時間紀錄優先、日曆選擇與日期分組，次要功能分離。
- Frappe HR Attendance / Employee Checkin：https://docs.frappe.io/hr/attendance 、https://docs.frappe.io/hr/employee-checkin 。明確出勤動作與查閱已存在的資料，避免導入本案未要求的審批或打卡功能。
- React 漸進整合：https://react.dev/reference/react-dom/client/createRoot ；Vite 建置：https://vite.dev/guide/build 。本批先使用單一 React root/受控 DOM 邊界，其他資料服務不改。

## v0.32.0 第一批
- src/react/components/PageHeader.jsx 與 src/react/entry.jsx：React 實際管理頁面標題區；legacy shell 更新前 unmount，避免 React 與 innerHTML 同時操作。暫保留原始碼測試及舊模組；不是全站 React。
- vite.config.mjs、scripts/frontend/react-bundle.mjs：固定 React/ReactDOM 19.3.1、Vite 8.4.1；npm run dev 使用 Vite localhost，npm run build 的 Pages 和 unified GAS 同一個自包含 IIFE；無執行時 CDN 或新增後端伺服器；仍以原三檔部署。歷史 public/admin 回退包維持舊原生路徑，不當正式環境。首次 CI #47727794916 生成 package-lock.json v3 並提交，後續三個 CI job 使用 npm ci；明確指定 production mode 與 process.env.NODE_ENV 以消除 React 開發分支，記錄原始及 gzip 包體。首次未明確指定的包體 646271 bytes，優化後數據待 CI。
- 出勤：日期/人員/月份選擇壓縮，實際 DOM 順序為出勤表單、月曆、明細、統計、授權匯出、法規；寬桌機表單和月曆並排，手機先表單再月曆。日誌：基本日期壓縮、工作欄預設展開、原草稿與底部儲存保留。歷史：搜尋與月份/人員篩選縮短，首次該人員與月份開啟最新紀錄，保留原收合與分頁。窄/橫向不要求完整長表塞在單一螢幕；保證主表單開始區可見、可捲動、字體與觸控區不犧牲。沒有新增打卡/審批。
- 測試：React mount、unmount、Pages offline React cache、GAS sandbox、10 尺寸/60 路由 DOM 主區順序與首屏（高度 >=800）、舊安全及保存回歸。CI 與實際 iOS/Android/GAS/Excel 分開記錄。
- #55 PR 基準本機 Chrome 真實時鐘 ready（ms）：overview 506、attendance 182、entry 83、history 65、insights 86、settings 60；60 smoke 程序 wall median 662 / p95 801 / max 871。第一批改用含 React production bundle 的探針，增加包體與 runtime 是預期成本；同 CI 環境仍非嚴格同機同快取對照，不能由一次數值宣稱生產加速。保持 5000ms 寬鬆回歸門檻，後續測同工作負載、重複採樣與真正 GAS RPC/手機；若退步查因，不為速度刪除安全檢查。

## CI 修正紀錄
- #47727794916：237/237 與 GAS 驗證通過，React 掛載 readiness 0/6 逾時；正式 build 明確 production 定義並鎖依賴。#47728045132：React 包體 646271 → 218949 bytes（gzip 67700），六頁 readiness 通過（overview 439、attendance 243、entry 95、history 94、insights 122、settings 88 ms）；320×900 歷史首筆 top 936px，首屏測試失敗，未降低測試門檻。修正：移除重複篩選標題，搜尋/月份/人員/狀態保留可見，手機月份及人員並排，次要日期跳轉用 details，桌面預設展開，重新驗證原門檻。

## 分批接手（順序可按 CI 及實機缺陷調整）
1. v0.32.0 Vite/React bridge、主功能優先 UI（#56 已合併，PR/main CI 成功）。
2. v0.32.1 [出勤 React 元件與狀態橋接](REACT_ATTENDANCE_V0321.md)（#57 已合併，PR/main CI 成功），保留實際日期、午休、草稿、權限、Excel guard。單一 owner DOM、對照舊流程測試。
3. v0.32.2 [日誌 React 工作區](REACT_JOURNAL_V0322.md)（#58 已合併，PR/main CI 成功），工作項目及每日補充，保留原草稿、新增/追加/歷史修改、儲存、弱網與手機鍵盤。
4. v0.32.3 [歷史 React 清單](REACT_HISTORY_V0323.md)（#59 已合併，PR/main CI 成功）：結果/分頁 React、篩選及搜尋局部更新、快取搜尋文字；保留原大資料壓測。
5. v0.33.0 [共用外殼與 React 導覽](REACT_SHELL_V0330.md)（#60 已合併，PR/main CI 成功）：持久外殼、React 導覽及真實切頁量測。v0.33.1 [管理員與統計 React](REACT_ADMIN_REPORT_V0331.md)（#61 已合併，PR/main CI 成功）：名單與報表結果。v0.33.2 [總覽、設定與生命週期](REACT_LIFECYCLE_V0332.md)（#62 已合併，PR/main CI 成功）。v0.33.3 [共用表單與生命週期](REACT_FORMS_V0333.md)（#63 已合併，PR/main CI 成功），管理表單、報表篩選、共用選單及事件訂閱清理。v0.34.0 [Vite 正式建置整合](VITE_BUILD_V0340.md)（#64 已合併，PR/main CI 成功）統一 Pages/unified GAS JS；v0.34.1 [React 區域及共用控制器](REACT_REGIONS_V0341.md)（#65 已合併，PR/main CI 成功）集中掛載/卸載、頁面生命週期及登入 gate 清理；v0.34.2 [瀏覽器生命週期壓測](BROWSER_LIFECYCLE_V0342.md)（#66 已合併，PR/main CI 成功）實際 Chrome CDP GC/DOM/事件監聽器及反覆切頁；v0.34.3 [共用區域渲染優化](SHELL_OPTIMIZATION_V0343.md)（#67 已合併，PR/main CI 成功）依基準減少不變 slot 的 DOM 寫入及導覽配置、日誌重設計；v0.34.4 [工作台整合](WORKSPACE_V0344.md)（#68 已合併，PR/main CI 成功）首頁與統計分頁、單行日期及精簡操作區；後續提示及剩餘表單與共用介面、臨時 bridge 與舊 HTML 字串分批清理；分割或延遲載入須相容 GAS 單檔、安全及 PWA cache。
6. 勞健保、薪資扣項、完整 Excel 實測仍是獨立待辦；不自動正式核薪。不操作正式資料、不重新初始化、不替使用者 Merge；A01–A17 及真實 TEST/公司簽認完成才正式上線。

## 永久第六項：生命週期與資源所有權
- 每個 effect 明確定義依賴及 cleanup；有副作用才使用 effect，不以 useMemo/memo 取代取消。timer/RAF/event listener/observer/subscription 在離頁、依賴變更、卸載時對稱釋放；StrictMode setup-cleanup-setup 不重複訂閱。全站事件及登入/草稿/離線工作有明確 app/session owner，不任意停止。
- 背景 visibility hidden 暫停非必要動畫/觀察/輪詢；visible 恢復一次，不累積多個 observer/timer。HTTP 可用 AbortController；GAS 只能取消前端等待、清除 timer/浮層並忽略遲到回覆，不宣稱伺服端停止；不得取消已送出的寫入、丟棄 request ID 或自動重試。每批檢查重複進出、背景/恢復、登出、遲到回覆、資料一致性及手機。尚未全面完成所有全站事件/非同步服務遷移。

## v0.36.0 長時間生命週期

2026-12-08 #71 已合併 main 98e47c5，PR CI #47996309657 / main CI #48009796385 成功。v0.36.0 [長時間生命週期壓測](LIFECYCLE_SOAK_V0360.md) 候選：保留原300次/12次visibility及所有門檻；新增手動獨立 soak 3,000次切頁/120次合成visibility，桌機手機各15分鐘閒置（5分鐘3次取樣），同頁同profile、真實CDP、獨立artifact；新增逐checkpoint shell寫入斷言、前後段及idle GC Heap趨勢，僅記錄不宣稱零leak。測試環境不接觸公司資料、不新增應用背景工作、不改頁面/權限/資料/GAS/PWA，CI與真實手機/GAS/桌面Excel驗收分開。原始純metrics 6/6 通過、runner語法檢查通過；完整CI及soak實測未取得。不自動Merge/部署或啟動長時間工作。
