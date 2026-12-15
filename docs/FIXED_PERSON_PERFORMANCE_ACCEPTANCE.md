# BP 實機效能驗收（僅潔而樂隔離測試站）

前次實測 GAS 執行紀錄：入口 30.682、14.366、25.893 秒；唯讀預檢 35.945、17.303 秒。頁面 doGet 1.763 秒。控制台尚未連線，沒有讀取時間基準。

1. 確認 BP exact-head CI 的 check/browser_smoke/artwork_soak/build_pages 通過、deploy skipped。下載同版 combined Jie portal artifact，核對版本。
2. 只更新已初始化的 WorkPulse-TEST-潔而樂 GAS 三檔，保留 Script Properties、工作簿及所有停寫旗標，不重跑初始化、不合併 main。使用管理部署作業更新既有 Web App 至新版本（仍僅本人）。
3. owner-portal 執行完整權限確認 3 次，每次完成再下一次；另執行唯讀預檢 3 次、管理員控制台讀取 3 次。從 GAS 執行項目記錄每次 duration 與 WP_PERF 行（只含固定階段與毫秒，不複製其他 log）。
4. 記錄首筆與中位數、失敗/逾時數；先比較入口同功能基準，初步目標一般權限確認 3–5 秒、預檢 5 秒。唯讀預檢不是每次登入必要步驟。
5. CI performance-report.json 僅計模擬服務呼叫次數，不能代替真實 GAS 延遲。若實機仍慢，依 log 最長階段再分析；不要取消 owner、裝置、角色、資料範圍或寫入守衛。正式網站不在本次變更範圍。

BL–BO 只針對組合入口與控制台等指定唯讀 RPC 做 request-local snapshot；不跨請求、不使用 CacheService 保存授權，寫入仍即時重新驗證。Google Sheets 一般讀寫、角色儲存與其他模組實際速度尚未完整最佳化。尚未實際驗收 BP。
