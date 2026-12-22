# v0.41.1｜正式 GAS 啟動效能與驗收

## 實測基線（2026-12-22，v0.41.0 管理員）
使用者 HAR：HTML 2.11s／Load 2.39s；依序 `wpAccessStatus` 1.33s、`wpSharedBootstrap` 3.89s、`wpOwnerBootstrap` 2.64s、`wpSharedQueryReport` 3.98s，最後回應完成 14.39s。主頁約 428 KB 傳輸、等待約 1.79s；優先減少 RPC 往返，非先重寫 UI。HAR 是單次網路紀錄，不等於使用者可操作時間或所有裝置速度，原始 HAR 含公司資訊不納入 repo。

## 本批決策
- `wpPortalStartup(month)`：單一入口，預設只呼叫既有存取狀態；僅雙重驗證通過的持有者回傳當月授權快照，員工仍先查 scope 再以原 token bootstrap，不能把舊 token 傳給未驗證範圍；所有讀寫 RPC 原守衛保留。原 `wpAccessStatus`、`wpSharedBootstrap`、`wpOwnerBootstrap` 介面不變。
- 管理員首次開站由 4 次 RPC 變為 1 次（預設同月統計）；進設定才讀完整管理名冊。初始報表只用此次授權日誌與含停用人員的精簡報表名冊，不重複傳送日誌；符合日期、員工及容量限制才採用。跨月、其他篩選或手動重新查詢仍由原授權報表 RPC 查新資料。報表與名冊讀取各用原頁內載入提示，不再阻塞全站導覽。
- 單次啟動重用已驗證控制 Meta，跨月報表重用一次索引，每份月文件仍檢查標籤／版本。不持久化快照、不增加跨請求快取、不修改資料格式、授權、薪資、出勤計算、日誌或美工寫入。
- 前端開發者工具 Console `WorkPulse startup timing (ms)`：僅 RPC／server／access／control／roster／month 毫秒。無資料內容、識別碼、token；非監控上傳。

## 驗收
- 模擬 GAS 同一資料比較：Sheets 列讀取 23→8（-65%），工作簿開啟 5→2；報表結果及停用人員歷史一致；未驗證者零 Sheets 讀取，舊 token 不傳給新入口，跨月讀索引一次並拒絕錯標月檔。584/584 本機測試、54 RPC 清冊、三檔建置及 Pages／GAS JS SHA-256 相同。真實 Chrome CI 仍須綠燈。
- 人工合併後下載同一 main Actions 的 GAS unified 三檔，依原部署更新新版本，不新增資料庫或更改權限。原網址確認 v0.41.1。冷開、已開頁強制重新載入各至少 3 次；桌機管理員首頁預期只看到 `wpPortalStartup`，員工已配對預期 `wpPortalStartup`＋`wpSharedBootstrap`（需續期例外）；設定才見 `wpOwnerBootstrap`。手動查跨月報表、出勤／日誌及美工仍依頁面需要讀取。
- 以相同裝置、網路、帳號和資料比較最後必要請求完成與可操作時間；記錄中位數、慢次與 Console 各段時間。目標第一階段約 6 秒，理想約 3 秒，均未實測，GAS 冷啟動及 Google Sheets 延遲不可保證。客戶端 bundle 約 743 KB（gzip 236 KB），與前版近似，未宣稱已壓縮；依新 HAR 再決定是否拆分或進一步調整讀取。先不引入持久快取或增加技術棧。
