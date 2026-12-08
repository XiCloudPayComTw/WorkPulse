# v0.36.0 — 長時間生命週期壓測

2026-12-08 #71 已合併 main 98e47c5，PR CI #47996309657 / main CI #48009796385 成功。v0.36.0 [長時間生命週期壓測](LIFECYCLE_SOAK_V0360.md) 候選：保留原300次/12次visibility及所有門檻；新增手動獨立 soak 3,000次切頁/120次合成visibility，桌機手機各15分鐘閒置（5分鐘3次取樣），同頁同profile、真實CDP、獨立artifact；新增逐checkpoint shell寫入斷言、前後段及idle GC Heap趨勢，僅記錄不宣稱零leak。測試環境不接觸公司資料、不新增應用背景工作、不改頁面/權限/資料/GAS/PWA，CI與真實手機/GAS/桌面Excel驗收分開。原始純metrics 6/6 通過、runner語法檢查通過；完整CI及soak實測未取得。不自動Merge/部署或啟動長時間工作。

## 基準與決策

#71 PR真實 Chromium 60/60、300次CDP；bundle 531211/gzip165600；六路由 ready 248/75/50/48/64/47ms，切頁47ms，smoke median738/p95 833/max864ms。桌機 GC Heap 2759528→3148048→3244128→3320008→3320008 (+560480 B)，手機 2617232→2797388→2917764→2973904→2973904 (+356672 B)。DOM、監聽器、文件增量0，timer/interval/RAF 0，observer桌機0手機1，切頁 median/p95 33/33ms、max34ms。後段仍增長，先增加量測再決定是否拆除殘餘bridge或查retainer；不同CI runner不直接宣稱加速。

| 模式 | 暖機 | 測量 | 閒置 | 取樣 |
|---|---|---|---|---|
| standard | 各5輪 | 桌機180＋手機120次 | 各6.5秒 | 每10輪＋idle |
| soak | 各5輪 | 桌機1800＋手機1200次 | 各15分鐘 | 每30輪＋每5分鐘idle，共14點/尺寸 |

- `npm run stress:lifecycle` 原模式、原 artifact 檔名；`npm run stress:lifecycle:soak` 手動延長版。獨立 Actions workflow `WorkPulse lifecycle soak (manual)` 僅 workflow_dispatch，無部署或公司資料權限；合併後 Actions 選 Run workflow，可依需求執行。固定60分鐘 job timeout；沒有排程。兩模式均保留原暖機、原寬鬆peak/資源/p95門檻，額外檢查各取樣點的 shell slot 次數；原60響應式/安全/三檔/PWA CI未改。
- 量測含實際 Chrome CDP GC、DOM、事件監聽器、文件、timer、RAF、observer、root、實際路由延遲；每個sample新增 elapsedMs。延長閒置由 Node delay 而非 30 秒 CDP command 等待，同一Chrome profile和文件，不重新整理或重新建頁。報告新增前半段/後半段 growth、每100次切頁後段growth、idle與peak，未加入未校準的斜率硬門檻。輸出 artifacts/lifecycle-soak.json；不同於原CI檔。若超出護欄或樣本不完整失敗，不刪除原有測試。
- 限制：合成資料及合成visibility、headless非真手機，15分鐘每尺寸閒置不等於數小時使用或真正背景鎖屏；仍須真實TEST GAS/手機/Excel與公司A01–A17、長時間驗收。正式薪資及資料不變。手動 soak 尚未執行，不能宣稱通過。

## 首輪 CI 修正與新需求

2026-12-08 使用者新需求（優先）：(1) Excel 四頁版面不佳，討論單檔離線 HTML 橫式一頁核薪、PDF 定稿、Excel 選用備份；暫不取消 Excel，薪資不得回寫網站/Sheets。 (2) 系統設定→人員同一編輯畫面新增管理員可設定到職日，依勞基法38條算特休，建議週年制，曆年制須約定；缺日期不推定0，歷史已用/遞延/未休工資及部分工時另核，需相容資料欄位、owner-only RPC、revision/稽核/備份復原及權限回歸。 (3) 日別加班公式分一般日、休息日、國定假日/特休出勤、例假緊急例外；年度官方日曆版控，春節、其他國定連假、單日國定假日、員工特休分色及文字，不把政府行事曆/週末自動當個人計薪日別、不改歷史日別、不推定未登記缺勤。詳見 [新需求與驗收規格](PAYROLL_LEAVE_CALENDAR_NEXT.md)。#72 CI #48012334165 272/273通過，唯一失敗是舊發布測試只允許 deploy.yml；限定允許新增 lifecycle-soak.yml，驗證手動、唯讀、固定命令、無部署/排程；保留禁止其他流程與遠端GAS部署限制。以實際來源和git清單模擬驗證2/2通過。完整CI待確認，不自動Merge/部署；新功能尚未實作，先完成#72再分批開發。
