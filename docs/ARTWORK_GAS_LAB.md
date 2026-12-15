# 美工獨立 GAS 連線驗收（E1／E2-A）

僅限資料持有者手動建立全新 Apps Script 專案及私人空白測試工作簿。禁止使用原網站專案、正式資料、正式工作簿或現有月檔。此包不包含原網站或備份維護程式，不替代正式 unified 三檔。

## 預備
1. 使用虛構資料，建立私人工作簿，僅一個工作表 ArtworkLabEvents，A1 為 workpulse:jie:artwork:lab:v1: 加上自訂的 32 位小寫十六進位隨機命名空間。其餘空白；不可含公式。禁止其他人或其他專案直接寫入。
2. 從已通過的 CI artifact workpulse-artwork-gas-lab 下載三檔，在新 GAS 專案置入 Code.gs、Index.html、appsscript.json。不要替換正式三檔。
3. Script Properties 設定 WP_ARTWORK_LAB_OWNER（持有者 Google email）、WP_ARTWORK_LAB_SHEET_ID（測試工作簿 ID）、WP_ARTWORK_LAB_NAMESPACE（上述命名空間）、WP_ARTWORK_LAB_ENABLED=true、WP_ARTWORK_LAB_WRITES_ENABLED=false。不要設定原網站 WORKPULSE_* 參數。
4. 手動建立僅自己可存取且以自己執行的測試部署。先測讀取，確認版本0與0家店，再由持有者將寫入旗標改為 true 並重新開啟頁面。實際帳號可用性及 Workspace 存取政策須人工確認。

## 驗收
- 未啟用、非持有者或錯誤專案拒絕；錯誤工作表標記/公式拒絕。
- 主動連線後才讀取。新增一個虛構店名，確認版本加一及唯一事件。兩個同帳號分頁讀取同版本，第一筆成功，第二筆衝突後重讀。
- 斷線或回應逾時保持待確認，只重送原請求；E2-A 可在同一瀏覽器、同一儲存來源及伺服器範圍重新開啟，人工核對顯示命令後才重送。禁止清除網站資料或另建同一交易；不支援 localStorage 或 Web Locks 時拒絕操作。GAS iframe 來源與儲存分區可能變動，實機須確認可恢復，不能視為跨裝置或永久保存。請勿用正式資料測試。寫入開關關閉不等於已確定未提交，舊請求可查回已提交結果。
- 紀錄 GAS 執行時間及 Sheets 延遲，不從 Node 模型量測推算。測完關閉啟用與寫入旗標，撤除測試部署由持有者人工處理。不要刪除任何正式資料。

範圍雜湊不是憑證；同一測試工作簿的歷史不可由外部覆寫、回退或截斷。測試包已有隔離六頁雲端版，但沒有正式員工授權、正式入口、自動備份或正式工作簿遷移。真正部署尚未進行。

## 跨重開驗收
使用同一測試部署、瀏覽器及帳號，故意在回應未確認時重開，確認 ID/命令相同且未自動送出；人工重送後確認唯一流水。另開分頁驗證鎖與日誌變動阻擋；儲存拒絕時不得送 RPC。不要用清除日誌作為故障排除。若瀏覽器遺失日誌，須由持有者核對測試工作簿流水，不應直接重建操作。


## E2-B 六頁隔離驗收
三檔 Index 改為六頁共用工作區，主動連線前無資料；不自動匯入虛構種子。空白工作簿可先建立案件（同時建立新店）、模板、印刷品項、批次、點收、出庫，再核對總覽與需求；不得輸入正式營運資料。模擬版仍獨立下載。隔離雲端月份可自由選擇，趨勢取所選月及前五個月；實際資料與稽核由伺服器回傳。寫入關閉時仍可人工核對既有待確認交易，伺服器拒絕新追加。實機需驗證六頁、跨分頁及重開復原。


2026-12-11 E2-B 補兩項純模型測試及本機HTTP真實Chromium雙桌機尺寸探針，RPC使用真候選服務替身；測試主動連線、空白、案件/任務/模板/印刷/點收/出庫、跨頁及重開原請求、唯讀模式與溢出。實際localStorage/Web Locks在localhost測試，不等於Google iframe；完整CI待確認。


E3-A 合併模擬包 workpulse-combined-simulation 僅用於不連線 UI review，與隔離 GAS 三檔是不同產物，不可當成正式部署。


## E3-B 整合前置（不可套用正式部署）
私有 wpArtworkIntegrationStatus_/Read_/Execute_ 尚未註冊公開RPC。未來隔離 unified 測試環境需設定 WORKPULSE_ARTWORK_INTEGRATION_ENABLED=true、WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED（預設關閉）、WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE（32位小寫十六進位，資料庫世代固定）、WORKPULSE_ARTWORK_INTEGRATION_GRANTS（例 [{"email":"staff@example.test","read":true,"write":false}]），仍須既有候選旗標、個人綁定及在職名冊。變更範圍前人工核對待確認請求，不能用換世代跳過復原。政策只適用新私有閘道，未遷移舊候選或正式RPC。須使用專用測試控制表、名冊、月檔及美工工作簿驗證Google身分、分享、存取碼隔離、撤權、同源日誌及鎖；未通過不得發布。


## E3-C 員工讀寫驗收包（另建專案）
使用 workpulse-artwork-integration-lab artifact 三檔，不可替換原站或 E1/E2 持有者測試專案。先建立兩個由資料持有者私人擁有、未分享的空白測試工作簿；控制表僅 LabGuard、Employees、MonthIndex，流水表僅 LabGuard、ArtworkEvents。兩個 LabGuard A1 分別為 workpulse:jie:artwork:integration-control:v1: 與 workpulse:jie:artwork:integration-events:v1: 加同一32位小寫十六進位命名空間；其餘空白。Employees 首列 employeeId,email,role,active（各一格），虛構員工ID、受控實際測試Google帳號、staff、TRUE；MonthIndex A1 spreadsheetId（其餘空白）；ArtworkEvents A1 workpulse:jie:artwork:events:v1（其餘空白）。不使用正式人員名冊、正式月檔或任何正式資料。

在全新 GAS 專案設定 WP_ARTWORK_INTEGRATION_LAB_ENABLED=true、WP_ARTWORK_LAB_OWNER、WP_ARTWORK_LAB_DOMAIN、WP_ARTWORK_LAB_CONTROL_ID、WORKPULSE_ARTWORK_SHEET_ID，以及 E3-B 候選/員工/整合開關、綁定、讀寫授權及命名空間。先保持 WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED=false。禁止設定 WORKPULSE_SHEET_ID、WORKPULSE_ACCESS_MODE 或 WORKPULSE_ADMIN_EMAIL。只在受控 Workspace 測試範圍手動部署，以持有者執行，測試人員須能取得可驗證 active email；無法取得即拒絕。不得為通過測試而放寬身分或公開匿名存取。

驗收順序：持有者與已綁定在職員工分別讀取→無授權與停用拒絕→只讀員工無法寫入→顯式啟用測試寫入→讀寫員工新增虛構案件與出入庫→降權後原已提交請求可重送但新操作拒絕→不同帳號/範圍拒絕→重開/跨分頁日誌與鎖→記錄實際GAS耗時。關閉旗標及撤除測試部署由持有者人工處理。此包不驗證 Drive 所有權或組織繼承分享、不包含原站完整統一入口/共用碼/備份維護，不可視為正式上線通過。


E3-D：先查 [發布前核對清單](ARTWORK_RELEASE_REVIEW.md) 與同提交 CI 的 release-boundary.json；該報告不能代替真實實機驗收，也不是正式三檔部署授權。

## v0.39.0-A 美工複數角色實機接線（未執行實機）
沿用 E3-C 私人測試專案、相同標記及獨立工作簿；另建專用測試控制表，保留 LabGuard、Employees、MonthIndex，新增 PermissionDirectory（A1 為 workpulse:jie:permission-directory:v1: 加相同命名空間，A2 為單一 JSON 目錄，僅兩格且不得有公式）。設定 WP_ARTWORK_LAB_AUTH_MODE=roles，使用本批新建置 artifact。未設或 legacy 保留原 E3-C 授權；未知模式拒絕。roles 不再採用舊功能 grants，拒絕時也不退回舊授權。舊個人綁定、在職名冊、有效執行持有者及全域開關仍必要；持有者仍走原守衛。
A2 格式（所有帳號為示意，實機須由持有者自行換成受控測試帳號，勿提交到 GitHub）：
```json
{"companies":[{"companyId":"jie","ownerEmail":"owner@example.test","allowedDomain":"example.test"}],"accounts":[{"principalId":"p1","email":"staff@example.test","active":true}],"roster":[{"companyId":"jie","employeeId":"s","active":true}],"memberships":[{"companyId":"jie","principalId":"p1","employeeId":"s","active":true,"roles":["staff","artwork-editor"],"grants":[]}]}
```
Employees 與 WORKPULSE_ARTWORK_MEMBER_BINDINGS 的員工 ID/email 必須與目錄一致。以 artwork-editor 寫入虛構案件，改 artwork-viewer 後只能讀取及核對原已提交請求，改 staff 後拒絕進入；停用任一來源、錯誤綁定或公式拒絕，重新連線核對。僅持有者手動調整隔離 A2，勿在交易執行中直接編輯；實際並行撤權需同一可信鎖與儲存接線。本批讀取單格上限 40000 UTF-16，非正式分區持久化、非權限控制台保存接線；仍需真實 Google/GAS 驗收。不要用正式工作簿、不要將本包覆蓋正式 GAS。

## v0.39.0-B 同鎖版本權限管理（未實機）
另建隔離控制表，使用 WP_ARTWORK_LAB_AUTH_MODE=roles-state；PermissionDirectory A1 使用 workpulse:jie:permission-directory:v2: 加同一命名空間；A2 初始化為 {"schema":1,"revision":0,"directory":上方完整目錄物件,"audit":[]}（請以實際 JSON 物件替換說明文字，不可在交易中編輯）。僅允許潔而樂目錄；舊 roles/legacy 模式保留，不自動遷移。
新增隔離持有者 RPC wpArtworkLabPermissionRead()/wpArtworkLabPermissionSave(input)，輸入 companyId=jie、employeeId、expectedRevision、requestId、active、roles、grants；沿用既有版本、稽核、衝突、冪等及容量規則。讀取與保存均取得美工交易相同 ScriptLock，保存前再核對持有者、工作簿、世代、完整快照，單格寫入後 flush/讀回。僅供隔離後端接線，尚無控制台按鈕；普通員工不能呼叫取得資料或提權。不得直接編輯 A2 或其他腳本寫入；不能宣稱 Sheets 單格替換具跨專案原子 CAS 或斷電耐久。真實 GAS 實機尚未完成，單格上限 40000 UTF-16，正式分區與遷移另行處理。

## v0.39.0-C 持有者網頁接線
使用 roles-state 隔離部署網址加 `?view=permissions`（已有 query 則加 `&view=permissions`），由 GAS 先核對持有者及版本權限目錄。原美工六頁不變。頁面顯式讀取，使用員工 ID 選取與角色/授權勾選，版本及稽核來源為專用工作簿。儲存需原讀取範圍雜湊，僅作資料環境綁定，非憑證。衝突需放棄草稿後讀最新，未知結果保留同一請求/範圍於當前頁面，禁止新儲存及重新讀取；不要重開或關閉頁面，若遺失請由持有者核對稽核，尚無跨重開持久待確認日誌。其餘功能顯示配置預覽，未正式接線。實機 Google iframe 與儲存仍待驗；無新增正式 RPC。

## v0.39.0-D 待確認請求跨重開驗收
隔離控制台在 RPC 前將單筆原命令及範圍存入同源 localStorage，使用 Web Locks 串行讀寫及重送；重新開啟後按讀取只恢復原請求，核對員工、版本、角色與個別授權再手動重送。禁止自動重送；本機儲存/鎖不可用或日誌損毀禁止新儲存。其他分頁已處理則重新讀取；重送暫時拒絕不清除未知結果。僅保存員工 ID、版本、命令、請求 ID 與範圍，不保存 Email、整份名冊或憑證。不得清除瀏覽器資料作為故障排除；若來源/瀏覽器/iframe 儲存分區改變，仍須持有者核對稽核，不保證跨裝置、永久保存或真正 Google iframe 可用。實機未完成。

## v0.39.0-E 實機操作單
最新 roles-state 驗收以 [美工與複數角色實機操作單](ARTWORK_ROLE_LIVE_ACCEPTANCE.md) 為準；舊模式歷史保留。D CI 已全綠，但真正 Google GAS / Sheets 未驗。
