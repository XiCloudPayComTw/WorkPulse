# v0.39.0｜美工與複數角色：實機驗收操作單（roles-state）

狀態：**自動化驗收通過，Google GAS / Sheets 實機待執行。** 本操作單以 D 提交 c8d1289e19c9e274253ffec500b1f07ea4f44de8 與 CI 49428890744 為基準，優先於舊 E1/E2/E3-C 與 roles 模式的設定說明。只供資料持有者另建私人測試環境；不必先 Merge，禁止替換正式三檔。若後續程式變更，應使用相同提交、全綠 CI 的新版隔離包。

- [完整 CI](https://github.com/XiCloudPayComTw/WorkPulse/actions/runs/49428890744)
- [員工隔離整合三檔（登入 GitHub 下載）](https://github.com/XiCloudPayComTw/WorkPulse/actions/runs/49428890744/artifacts/16828275855)
- [新版控制台 Chromium 報告](https://github.com/XiCloudPayComTw/WorkPulse/actions/runs/49428890744/artifacts/16828230955)
- [發布邊界報告](https://github.com/XiCloudPayComTw/WorkPulse/actions/runs/49428890744/artifacts/16828425573)

## 1. 先確認條件

持有者與一位已同意參與測試、同網域受控 Google 帳號（員工）；可另用同網域未綁定測試帳號做負向驗證。實際 active/effective email 必須符合既有守衛。若組織政策或 Google 身分限制無法提供可驗證 active email，記為阻擋，不改用匿名存取、共享密碼、前端聲稱身分或正式帳號名冊繞過。持有者獨自測試不能代替員工驗收。

兩個全新私人空白試算表，持有者擁有、不分享給員工或其他專案；人工檢查實際分享與組織繼承。新獨立 Apps Script 專案。僅使用虛構工作內容；真實測試帳號及工作簿 ID 留在私人環境，不提交 GitHub、不貼到聊天或公開紀錄。

## 2. 建立兩個專用試算表

以下用固定示意命名空間 `a3b4c5d6e7f80123456789abcdef0123`；正式操作請自行換成同一組新的 32 位小寫十六進位命名空間，三處標記及 Script Properties 必須一致。不當成秘密或憑證。

**控制表**（恰好四個分頁，移除僅新空白表預設的無用分頁，不動既有公司資料）：

| 分頁 | 儲存格及內容 |
|---|---|
| LabGuard | A1: `workpulse:jie:artwork:integration-control:v1:<namespace>` |
| Employees | A1:D1: employeeId、email、role、active（各一格）；A2:D2: lab-staff-01、受控員工 email、staff、布林 TRUE |
| MonthIndex | A1: spreadsheetId；其餘空白 |
| PermissionDirectory | A1: `workpulse:jie:permission-directory:v2:<namespace>`；A2: 下方完整 JSON 純文字 |

**美工流水表**（恰好兩個分頁）：

| 分頁 | 儲存格及內容 |
|---|---|
| LabGuard | A1: `workpulse:jie:artwork:integration-events:v1:<namespace>` |
| ArtworkEvents | A1: `workpulse:jie:artwork:events:v1`；其餘空白 |

標記中的 <namespace> 請換成實際字串（不含尖括號）；全部不得含公式。Employees 既有角色欄固定 staff，不是新的多角色欄。PermissionDirectory A2 請先設定純文字格式，再貼入單行 JSON。下例 email / domain 是虛構示意，持有者在私人環境替換為實際受控測試帳號及其網域：

```json
{"schema":1,"revision":0,"directory":{"companies":[{"companyId":"jie","ownerEmail":"owner@example.test","allowedDomain":"example.test"}],"accounts":[{"principalId":"lab-person-01","email":"staff@example.test","active":true}],"roster":[{"companyId":"jie","employeeId":"lab-staff-01","active":true}],"memberships":[{"companyId":"jie","principalId":"lab-person-01","employeeId":"lab-staff-01","active":true,"roles":["staff","artwork-viewer"],"grants":[]}]},"audit":[]}
```

初始員工只有美工瀏覽權。目錄內公司只允許 jie，員工 ID 及 email 必須和 Employees 與個人綁定一致。初始化後不得直接改 A2、回退版本或截斷稽核。單格上限 40000 UTF-16。

## 3. 建立 GAS 專案並設定

從上述已通過 CI 的隔離三檔包取出 Code.gs、Index.html、appsscript.json，在全新私人專案建立對應檔案；原始包只有三檔。於專案設定顯示 manifest，使用包內原檔；不自行擴大 OAuth 範圍。

Script Properties 必須逐項建立（值為字串；示意值需換成私人實際值）：

| Key | 初始值 |
|---|---|
| WP_ARTWORK_INTEGRATION_LAB_ENABLED | true |
| WP_ARTWORK_LAB_AUTH_MODE | roles-state |
| WP_ARTWORK_LAB_OWNER | owner@example.test |
| WP_ARTWORK_LAB_DOMAIN | example.test |
| WP_ARTWORK_LAB_CONTROL_ID | 私人控制表 ID |
| WORKPULSE_ARTWORK_SHEET_ID | 私人美工流水表 ID，與控制表不同 |
| WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE | 同一個32位命名空間 |
| WORKPULSE_ARTWORK_CANDIDATE_ENABLED | true |
| WORKPULSE_ARTWORK_EMPLOYEES_ENABLED | true |
| WORKPULSE_ARTWORK_INTEGRATION_ENABLED | true |
| WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED | false |
| WP_ARTWORK_LAB_PAUSED | false |
| WORKPULSE_ARTWORK_MEMBER_BINDINGS | [{"employeeId":"lab-staff-01","email":"staff@example.test"}] |

最後一項需替換真實測試 email。roles-state 不讀舊員工功能 grants；不必設 WORKPULSE_ARTWORK_INTEGRATION_GRANTS。禁止設定 WORKPULSE_SHEET_ID、WORKPULSE_ACCESS_MODE、WORKPULSE_ADMIN_EMAIL。

部署為新的測試 Web App，以持有者執行；存取僅限可受控測試的身分範圍，若平台只能提供不合格的公開匿名存取則停止。部署前保持美工停寫，勿發布正式。記下私人部署 URL；原網址為美工六頁，增加 `?view=permissions`（已有 query 則 `&view=permissions`）為持有者控制台。

**重要：美工寫入開關並不控制權限管理保存。** 權限控制台在 roles-state 中仍可由持有者儲存測試角色。需要停止整個隔離專案時使用 WP_ARTWORK_INTEGRATION_LAB_ENABLED=false；不是僅關閉美工寫入。

## 4. 執行驗收（每項都記錄結果，不預先勾選）

| 編號 | 操作 | 預期結果 | 實機狀態 |
|---|---|---|---|
| G01 | 持有者開權限頁、點讀取 | revision 0，只有指定測試員工、無稽核 | 待驗 |
| G02 | 員工開美工頁並連線；員工嘗試進入權限頁 | 美工可讀且不可寫；權限頁拒絕 | 待驗 |
| G03 | 未綁定受控帳號開美工頁 | 拒絕；無資料回傳 | 待驗 |
| G04 | 持有者以控制台把 viewer 改 editor，保存 | 權限 revision 1、稽核一筆；員工重新讀取仍受美工全域停寫 | 待驗 |
| G05 | 持有者將美工寫入開關改 true；員工重新連線新增虛構店／案件 | 美工流水增加，權限 revision 不變 | 待驗 |
| G06 | 持有者把 editor 改 viewer；員工以原頁嘗試新寫入 | 後端拒絕，流水不新增；重讀可讀 | 待驗 |
| G07 | 同一持有者兩分頁先讀同版本，各修改不同設定，先存 A 再存 B | A 成功；B 版本衝突，不覆寫 A；核對後載入最新 | 待驗 |
| G08 | 在純測試情境中使儲存回應未知（自然中斷或受控瀏覽器網路中斷；不確定是否提交時先核對） | 原請求 ID 保留；同瀏覽器同來源重開，讀取只恢復原命令，不自動重送；人工核對後重送，最多一筆相符稽核 | 待驗 |
| G09 | 同來源兩分頁核對同一待確認請求 | 共用鎖串行；已確認後另一分頁重新讀取，不再送原命令 | 待驗 |
| G10 | 持有者停用成員，員工重讀或在原頁嘗試操作 | 讀寫均拒絕；無新流水 | 待驗 |
| G11 | 核對 Google iframe 的 localStorage/Web Locks 及重開來源 | 實際可用才允許新保存；若不支援則阻擋，不降級至不安全模式 | 待驗 |
| G12 | 先恢復測試員工 viewer 或保持停用，核對所有待確認請求，關閉美工寫入與 lab 啟用旗標 | 停止隔離讀寫；保留測試稽核與流水 | 待驗 |

G07 至 G09 必須保留原請求，不可用清除瀏覽器資料、改命名空間、直接編輯 A2、改帳號或新增不同請求來假裝恢復。若未能產生真實未知回應，G08 保持待驗，不以 localhost 成績替代。若來源、瀏覽器或儲存分區改變，請持有者核對私人稽核再決策，不保證跨裝置恢復。單專案 ScriptLock 不保證跨專案或手動編輯原子性。記錄實際 GAS 執行時間、Sheets 寫入/讀回及錯誤分類；不需要提供登入資訊或真實員工資料。

## 5. 回報模板（去識別）

- 使用的 commit / CI / artifact：
- 持有者與員工測試是否具備（只填是／否）：
- G01–G12：逐項填通過／失敗／待驗：
- 權限 revision 與稽核筆數、美工流水筆數（只填數字）：
- 錯誤訊息（遮蔽帳號、URL、ID）：
- GAS/Sheets 實際耗時與瀏覽器版本：
- 已關閉測試寫入及 lab 啟用：是／否：
- 待確認請求是否已核對：是／否：

本次仍不驗證正式 unified RPC、分區正式儲存、跨公司資料遷移、備份復原與正式功能上線。不得將測試成功視為發布授權。測完保持私人，停用／撤除測試部署由持有者自行處理；不刪除流水或稽核。
