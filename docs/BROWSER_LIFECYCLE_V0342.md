# v0.34.2 — 實際 Chromium 生命週期壓力測試

#65 已合併 main 7101e85120ec064e97994f9ea2870ba45af11c1d；PR CI #47759884159 / main CI #47760506395 全數成功。

## 方法
- scripts/performance/lifecycle-stress.mjs：Node 22 內建 WebSocket 連線 Chrome DevTools Protocol，本機 loopback、獨立臨時 Chrome profile，使用同一正式 Vite bundle、實際瀏覽器 wall clock，無 production dependency。固定本機合成資料（2 人、20 日誌、200 工作項目），不使用公司資料。
- 桌機 1366×900 六頁、手機 CSS viewport 390×844 四頁（不開放手機原本限制的路由），各5輪暖機、30輪正式，合計300次正式切頁、50次暖機切頁，每5輪一次 visibility hidden/visible 合成事件（12次）。同 viewport 內不重新整理、不建立新頁；每次切頁確認頁面 ready 與同一 shell；歷史搜尋輸入/清除 debounce。非實際 iOS/Android 或真實鎖屏。
- 固定在 warm baseline、10/20/30輪與閒置6.5秒後取樣。Runtime.getHeapUsage 記錄 GC 前/後/total，HeapProfiler.collectGarbage 兩次，Memory.getDOMCounters 記錄 documents/nodes/jsEventListeners；probe 額外統計 function timeout、interval、RAF、ResizeObserver observe/disconnect、React region keys、錯誤。探針僅保存數字 timer ID/計數，不保存舊節點或 observer 參照；不保證涵蓋瀏覽器內部、worker、string timeout 或所有 unobserve 情境。記錄每次切頁時間（含兩幀 paint），median/p95/max。
- 初始護欄：相較暖機後任一 post-GC checkpoint Heap 成長不得超過 max(4 MiB,35%)、DOM max(1000,25%)、監聽器 max(500,30%)、documents +1；固定四個 root、桌機0/手機1 observer、無 app error、interval 不增加、timer/RAF 不超過基準+2；切頁 p95≤1000ms。護欄是首次寬鬆回歸界線，不是記憶體洩漏判定標準或 SLA。完整 180/120 次樣本及五個 checkpoint 必須存在，失敗保留部分原始報告。
- npm run stress:lifecycle 可單獨執行，並整合既有 smoke:browser；CI artifact workpulse-lifecycle-<run>-<attempt>（30日保存）包含 artifacts/lifecycle-stress.json 原始數據。原有60組RWD、GAS mock、PWA、資料安全、255項測試及跨部署一致性驗證保留。新增3項 metrics 檢核單元測試。
- 本批未修改正式資源管理行為（僅版本文字與測試工具），未改寫資料庫、權限、草稿與正式寫入。數十輪不等同數小時 soak；CDP強制GC屬測試用途，非真實自然GC。不能宣稱零洩漏。正式 GAS、實機、Excel 及真實背景切換仍待驗收。

## 基準
#65 完整 bundle 520978 bytes/gzip161745；ready ms 586/141/60/61/85/59；overview→history196ms；60 smoke median851/p95 1007/max1078。新版 CDP 首次建立相同工作負載基準，舊版沒有 heap 對照。CI 待確認，下一批 v0.34.3 依數據追查與優化，不放寬回歸門檻；保留勞健保、薪資扣項、正式驗收、六大原則及不自動 Merge/部署。
