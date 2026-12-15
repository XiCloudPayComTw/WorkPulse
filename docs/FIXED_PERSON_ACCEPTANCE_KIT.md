# WorkPulse 雙公司隔離實機驗收套件

**請勿覆蓋正式 Apps Script 專案或使用正式資料簿。** 此套件僅含候選程式、空白測試工作簿結構及未填寫的設定範本。不是正式切換，也不包含任何真實金鑰、員工資料或工作簿 ID。

## 建立順序
1. 確認 manifest.json 的 candidateCommit 與通過 CI 的 commit 相同。CI 若未通過，不開始實機。
2. 新建四個完全空白的 Google 試算表；按 workbooks 內各 JSON 建立同名分頁並填入列資料，移除預設多餘分頁。每個 <…NAMESPACE…> 以不同 32 位小寫十六進位測試 namespace 代替，必須同時填入對應的 Script Properties。儲存日期及識別字欄位使用純文字。不要複製正式工作簿。
3. 新建兩個獨立 Apps Script 專案，分別放入 jie/ 與 dian/ 的三檔，確認 Sheets v4 進階服務與 manifest。以管理員身份執行，Web App 的員工可達性及 active/effective user 要實際驗收，不要為了通過測試改弱 owner 守衛。
4. 按 script-properties.template.json 逐項設定，所有 <…> 都需管理員自行填入新的隔離值。公司 namespace、測試 access code、signing key 必須各自不同。所有測試寫入旗標預設 false；不要把設定內容提交 GitHub。
5. 部署測試用 exec URL（不是正式網址）。潔而樂 ?view=owner-portal 先做唯讀預檢；點石成金 ?view=owner-dispatch 先核對月份及空白讀取。兩家公司可分別設定對方 exec URL（不附參數），不傳遞裝置憑證。
6. 每家公司使用一般瀏覽器與獨立測試裝置／視窗進行核定：預設入口 → 管理員輸入測試金鑰 → 固定測試員工 → 管理員 ?view=permissions 核定與指派角色 → 員工回到 portal 或 dispatch。確認員工不需 Google 登入、未核定不能讀寫，owner 入口只能由最高管理員使用。
7. 確認唯讀與身份隔離後，才逐項啟用必要測試寫入旗標；測日誌、出勤、班表、美工、工作單、報表、稽核、撤權、重送、公司切換與 iframe storage。停寫後再核對資料與記錄。不得將此流程用於正式資料。
8. 不記錄金鑰、token、完整網址或真實個資到 issue；只保留 commit、通過/失敗項目、測試環境與問題代碼。保留測試證據，正式遷移仍需另行確認。

## 可選：本機設定產生器（BI）

若電腦已有 Node.js，在對應 commit 的 repository 本機執行 `node scripts/create-fixed-isolated-setup.mjs <已解壓套件> <完整commit> <本機input.json> <全新私人輸出資料夾>`。input 只需 owner（你的 Google email）與 bookIds（journal、attendance、artwork、dispatch 四個**新建空白測試簿** ID）。工具驗證套件，隨機生成兩公司獨立測試 access code、signing key、namespace 及一致的初始標記；輸出私人 JSON，不連網、不改 Google。請使用 repository 外的資料夾，不上傳任何生成設定。工具無法判斷某個 ID 是否實為正式工作簿，必須由管理員先確認是新空白簿。Windows 的 Unix 檔案權限可能不適用，需自行限制資料夾存取。手動設定流程仍可使用。

## BJ 真 GAS 驗收紀錄

另見 repository `docs/FIXED_PERSON_REAL_GAS_ACCEPTANCE.md` 的逐項測試表。`node scripts/fixed-real-gas-acceptance.mjs template <commit>` 產生全未執行的 JSON；管理員實際操作後填結果，再執行 `node scripts/fixed-real-gas-acceptance.mjs summarize <commit> <本機report.json>`。只輸出計數及未完成 ID；這是操作人回報，不會自行證明實機或授權正式切換。
