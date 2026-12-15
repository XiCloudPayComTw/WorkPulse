# v0.39.0-F 固定員工身分接線（候選）
依 #104 的最新要求，停止將員工 Google 帳號視為必要條件。F 僅加入私有接線及測試，沒有發行新 RPC、沒有接入正式三檔或原 E 隔離包。
- 原 `wpCodeSessionVerify_` 驗證 HMAC、期限、有效執行者及 shared-code 設定；只有已固定 v2 人員憑證且仍在啟用名冊才能取得固定員工 ID。
- 潔而樂第一階段：角色成員鍵使用 companyId + employeeId；principalId 固定為 employeeId，沿用既有角色聯集、直接授權、資料範圍及保留權限政策；不造假 email，也不從前端接收角色。無角色資料預設拒絕，不回退到舊 Google 綁定。
- 角色快照格式、管理員控制台的持久化遷移、正式 RPC 及操作稽核尚未接線；目前 readMemberships 只是可信後端介面契約。既有 E Google 員工試點保留但不是目標驗收方案。
- 原 v2 token 仍有效 30 天；共用碼仍可選擇人員，這不等於管理員核定的個人裝置。下一批需先實作裝置核定、撤銷、續期及舊 token 遷移，再開放角色入口。最高管理員仍由既有 active/effective 雙驗證，固定員工 token 不得提權。
- 測試直接載入原 SharedAccess.gs 並以 Node HMAC 替身驗證簽章；不宣稱真正 GAS 或 Sheets 已驗收。正式網站與原 E 包不改。
