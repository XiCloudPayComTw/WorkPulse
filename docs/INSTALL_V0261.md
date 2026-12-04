# WorkPulse v0.26.1｜手動三檔更新

2026-11-30 使用者決定取消 v0.26.0 一鍵部署，保留原手動 GAS 更新。#43 已合併，基準 main 460932b、CI #45972480592 成功；v0.26.1 #44 已合併且 main CI #46342295104 成功。v0.27.0 #45 已合併且 CI 成功；v0.28.0 #46 已合併、CI 成功；v0.28.1 #47 已合併、CI 成功；v0.28.2 #48 已合併且 CI 成功；v0.28.3 #49 已合併、CI 成功；v0.29.0 #50 已合併、CI 成功；v0.30.0 #51 已合併、CI 成功；v0.30.1 [日誌追加與出勤互動](ENTRY_V0301.md) 候選，本手動更新流程繼續適用。無需另建 Cloud 專案、OAuth Client、GitHub gas-test 環境或部署秘密。保留原有 GAS 自身運作所需 Google 授權、GitHub CI 及 Pages 展示版。

## 已初始化的 TEST：每次更新

1. PR CI 通過 → 使用者手動 Merge → 確認最新 main 的 Build and deploy WorkPulse 全部綠燈。從該次 [Actions](https://github.com/XiCloudPayComTw/WorkPulse/actions) 下載 workpulse-gas-unified-<run>-<attempt> ZIP，確認版本、commit；artifact 保留 30 天，過期可在 main 重跑原 CI 或本機 npm run gas:build。不要下載 Pages 展示包。
2. 保留已知可用版本與備份；依維護規範暫停寫入、確認進行中請求及排程停止（尤其 HEAD 修改會影響觸發器）。不要重新初始化、刪除資料或切換到另一個資料庫。
3. 開啟原 WorkPulse — Admin TEST，將 ZIP 中 Code.gs、Index.html、appsscript.json 三檔完整替換對應內容並儲存；保留現有專案、部署、私人指令碼屬性及公司執行者。manifest 如有額外部署專屬設定或 scope 差異，先核對，不擅自降低權限或擴大 scope。
4. 部署 → 管理部署作業 → 原 Web app → 編輯 → 新版本，保持既有執行者與存取範圍，按部署；不新增第二個並行寫入專案。原 /exec 網址保持不變。使用者可先合併多個已驗證相容批次，再更新一次。
5. 開啟原網址核對版本、管理員控制台、固定人員、資料讀取；恢復寫入後用合成資料驗證日誌/出勤寫入與跨裝置讀取。實際 Workspace 匿名存取與身分仍須驗證。若尚未啟用 shared-code，先維持 domain，依 ACCESS_V0251.md 及 INSTALL_V025.md 的私下秘密設定與核准流程切換，不使用舊自助流程。自 v0.28.0 unified domain 僅管理員持有者可用，一般員工須使用 shared-code 固定人員。共用碼不是本人驗證，新瀏覽器或清除儲存仍可重新選擇。
6. 失敗則保留停寫，選回已知正常且相容的部署版本、核對 HEAD/觸發器內容及權限。不得覆寫現有資料；修正另開 PR。完整 A01–A17 尚待實測，不以 CI 當作上線驗收。

## 取消額外一鍵部署設定（只清理曾為該功能新增的項目）

若有新增，撤銷專用 Google OAuth 授權、刪除專用 Client 及 gas-test Environment/Secrets/Variables；確認 Cloud 專案沒有其他用途、未與原 GAS 連結才關閉。帳戶 Apps Script API 開關僅在無其他用途時關閉。保留原 WorkPulse GAS、部署、Google Sheets/Drive、指令碼屬性、github-pages Environment、main 分支保護、GitHub Actions。AI 未直接操作或確認外部清理。v0.26.0 舊程式及操作紀錄仍可於 Git 歷史查看，不需重寫歷史，不再執行舊版發布 workflow。

## 下一批

v0.27.0 手機網頁加入主畫面及連線最佳化；v0.28.0 完整穩定性驗收；公司正式簽認後 v1.0.0。僅正式 GAS 網頁，無原生 App、獨立 API 或離線冷啟動保證。首次全新安裝與實際驗收另參照 INSTALL_V024.md、ACCESS_V0251.md、ACCEPTANCE_V021.md。
