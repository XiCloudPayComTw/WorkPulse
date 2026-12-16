# 正式統一入口遷移門檻（候選 AP）

目前是隔離候選，**不是正式網站已切換**。正式 production-entry.js、app/main.js、navigation.js、build-gas.mjs 與 main 分支保持原樣。新增的 fixed-portal-navigation.mjs 採用現有 NAV 與 COMPANY_WORKSPACES，僅投影可信後端各功能查詢結果。

| 現有頁面 | 新版功能授權來源 | 尚須接線 |
|---|---|---|
| 工作台／統計分析 | report.read | 正式 insights 的資料轉接 |
| 填寫日誌、歷史紀錄 | journal.write、journal.read 對應本人／全員 | 正式草稿 vault、儲存、歷史 |
| 出勤表 | attendance.read/write、額外 export、owner schedule | 正式月份、班表、Excel |
| 美工管理 | artwork.read/write | 正式功能入口 |
| 管理員控制台、設定、稽核 | 顯式 owner 驗證，不用員工角色推導 | 管理員名冊、角色、裝置、稽核持久容量 |
| 點石成金工作交代 | 獨立 dian dispatch.read/write | 正式名冊、工作單持久儲存 |
| 第三家公司 | 不啟用 | 未配置 |

## 切換前的必要驗收

1. 所有候選 CI、Chromium、真 GAS 執行身分及 iframe 儲存驗收通過；不得以測試替身結果代替。
2. 確認正式控制表／各月資料簿、舊資料完整性、備份與還原演練；建立容量與保留政策。保留原本薪資只在本機核算。
3. 設計正式雙公司身分與角色儲存。只有管理員使用 Google 驗證；其他員工由管理員核定裝置。不可將 Jie token 當成 Dian token，不能用同名人員推斷身分。
4. 以隔離正式資料副本進行舊讀取／新讀取對照，驗證每個功能的本人、全員、唯讀、拒絕及撤權。先啟用唯讀，再驗證寫入；不混用舊、新寫入路徑。
5. 用明確旗標控制切換，停寫期間備份、核對未確認請求；預先定義回退、停止寫入及後續資料對帳。不得直接合併候選或將隔離工作簿設定指向正式資料。
6. 正式切換須由管理員確認。仍待完成的真實資料／配置不能猜測或自動建立。

入口模型僅改變可見導覽與路由重驗，不是後端安全邊界。readGrant 必須由可信服務驗證並回傳公司、服務、allowed 與 owner；不能由使用者可改動的本機角色、路由、Google email 字串或跨公司憑證提供。尚未實作正式 GAS 聚合 API 與前端掛載。
## AU 切換狀態機與證據（候選）

`candidates/migration/fixed-cutover-plan.mjs` 為不執行任何部署的程序檢查器。綁定確切 legacy/candidate commit 與 revision。候選寫入不得與舊寫入並存；回退前必須停寫及對帳新寫入，不能以舊備份覆蓋尚未核對的更新。各階段 evidence 必須由可信實機驗收及管理員提供，不得由前端或測試自行宣稱為真。現有隔離 CI 不構成正式切換許可。

## AX 離線副本預檢

在有授權的本機執行 `node scripts/inspect-fixed-migration-copy.mjs --copy /path/to/offline-copy.json`。輸入 envelope 為 `version:1`、`kind:'workpulse-offline-copy'`、`commit`（40位舊版SHA）、`months`（每項 module、month、records、requests、audit、index，日誌另有 tasks）。來源由管理員另行備份及正規化；此工具不連接 Google 或讀正式工作簿。只回傳計數、問題代碼、原檔SHA256，切勿把原始 JSON 或薪資資料提交 GitHub。退出碼2表示不能視為可遷移；舊歷史無精確索引是已知需處理項目。

## AY 新舊讀取對帳

以同一隔離副本的原、候選讀取結果建立本機 JSON `{module,month,legacy,candidate}`，兩個陣列須為原 `wsRecord_` 或 `wpAttRecord_` 解碼列。執行 `node scripts/compare-fixed-read-parity.mjs --copy /path/to/parity.json`；輸出只含缺列、多列、內容異動、計數與摘要。不可將此結果當成權限測試或真 GAS 證據；尚須逐身分、月份及功能驗收，不上傳原始資料。

## AZ 真 GAS 隔離部署準備（尚未執行）

只使用 `artifacts/fixed-person-jie-portal-lab/` 的三檔新建獨立 Apps Script 專案，不覆寫現有專案。測試名冊只能是 `test-` ID、測試名稱；使用新建隔離 namespace、測試金鑰及測試簿，不能填入正式 WORKPULSE_SHEET_ID 等配置。保持日誌 `WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES`、出勤 `WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES`、班表 `WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES`、美工 `WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED` 四個 Script Properties 明確為 `false`。每月簿與美工簿 ID 各自唯一；依對應 lab 現有 exact headers 與 LabGuard 建立，不能採用正式簿。最高管理員從 `?view=owner-portal` 點唯讀預檢，確認簿數與測試名冊；此步不執行任何寫入。通過後另行驗收實際 Google owner/session、員工免 Google 進入、裝置配對、iframe storage 與實際導航；僅測試副本才可依需要啟用寫入旗標。Dian 維持獨立測試專案。實機部署與授權仍需管理員操作或具該專案權限的可信工具，本提交沒有執行。

## BE 實機套件

候選 CI 產物 `workpulse-fixed-person-acceptance-kit-*` 會集中兩公司的三檔與四個空白簿範本、設定範本及操作說明。先核對 exact commit 和完整 CI，再依 `實機驗收說明.md` 操作。套件沒有正式資料、金鑰或可直接執行的部署操作；不能用於正式工作簿。
