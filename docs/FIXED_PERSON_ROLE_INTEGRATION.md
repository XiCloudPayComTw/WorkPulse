# v0.39.0-F 固定員工身分接線（候選）
依 #104 的最新要求，停止將員工 Google 帳號視為必要條件。F 僅加入私有接線及測試，沒有發行新 RPC、沒有接入正式三檔或原 E 隔離包。
- 原 `wpCodeSessionVerify_` 驗證 HMAC、期限、有效執行者及 shared-code 設定；只有已固定 v2 人員憑證且仍在啟用名冊才能取得固定員工 ID。
- 潔而樂第一階段：角色成員鍵使用 companyId + employeeId；principalId 固定為 employeeId，沿用既有角色聯集、直接授權、資料範圍及保留權限政策；不造假 email，也不從前端接收角色。無角色資料預設拒絕，不回退到舊 Google 綁定。
- 角色快照格式、管理員控制台的持久化遷移、正式 RPC 及操作稽核尚未接線；目前 readMemberships 只是可信後端介面契約。既有 E Google 員工試點保留但不是目標驗收方案。
- 原 v2 token 仍有效 30 天；共用碼仍可選擇人員，這不等於管理員核定的個人裝置。下一批需先實作裝置核定、撤銷、續期及舊 token 遷移，再開放角色入口。最高管理員仍由既有 active/effective 雙驗證，固定員工 token 不得提權。
- 測試直接載入原 SharedAccess.gs 並以 Node HMAC 替身驗證簽章；不宣稱真正 GAS 或 Sheets 已驗收。正式網站與原 E 包不改。

## v0.39.0-G｜個人瀏覽器憑證候選
- 新角色入口改為僅接受 v3，不再接受 v2。原網站現行 v2 登入維持原狀，歷史 F 測試僅作回歸。
- 員工裝置由管理員輸入原金鑰取得 5 分鐘 v1 grant，選人後建立待核定項目。管理員於自己已驗證 Google 的介面核對完整配對 ID 及員工 ID，才能核定。僅私有函式，尚未接 UI 或 RPC；不可將 token 顯示在管理員清單。
- 候選預設決策：30 天未續期到期，剩 15 天內可續到未來 30 天，最長 365 天需重新核定。個別撤銷、停用名冊、金鑰/簽章密鑰或資料表範圍變更時拒絕；不支援舊 v2 自行升級。未來遷移由管理員逐裝置重新配對。
- v3 為伺服器簽章的瀏覽器 bearer 憑證，不是硬體指紋或不可複製金鑰；瀏覽器儲存被清除需重新配對，若外洩應撤銷。實際瀏覽器存放、安全傳輸、跨裝置交接、裝置管理 UI、稽核及正式業務 RPC 鎖內重驗仍待整合。
- 隔離候選以 Script Properties 單格 JSON（32 筆、8000 ASCII 字元）與 ScriptLock 驗證保存及讀回；無自動遷移或分區。更換秘密/資料範圍會拒絕舊目錄，正式清理/重建程序待設計。禁止將此目錄手動套用正式環境。
- 新增 Node VM 測試，使用原 SharedAccess.gs 與 HMAC 替身、假時鐘及 ScriptLock；不等於真 GAS/Sheets 驗收。

## v0.39.0-H｜固定人員角色目錄與管理控制台後端候選
- 不沿用 Google accounts 目錄，不造假 email。用原 `wsPeople_(...,true)` 名冊姓名、固定 ID、在職狀態；沒有角色設定即拒絕新角色能力。最高管理員以 active/effective 雙驗證讀取名冊、角色設定、稽核與裝置參考 ID，裝置清單不回傳憑證。
- 角色存放於獨立 Script Properties 候選欄位，以事件回放推導角色，沒有舊版 Google 目錄的自動遷移。沿用角色與個別授權政策；共用 ScriptLock、版本衝突、requestId 原請求重送、讀回、異動前後值及時間。新授權每次讀取 v3 + 角色目錄；正式 RPC 鎖內接線未完成。
- 候選容量 64 次異動且單格 8000 ASCII 字元，先到者為準；超限拒絕，不截斷稽核。不作正式儲存設計，正式發布前須擴充並保留歷史。名冊停用當下拒絕，若同 ID 重新啟用可能恢復既有角色；永久撤權需明確清除角色與撤銷裝置。
- 本批僅私有 GAS 轉接及純 JS server bundle entry，未生成可部署三檔；尚未接新版 HTML、公開 RPC、裝置核定 UI、前端持久請求日誌或操作稽核。既有 E UI 不直接改為新正式入口。
- 新增 6 項 Node VM 測試，使用實際候選程式與 GAS 替身，測試固定人員指派、撤權、衝突、未知提交核對、容量及損毀拒絕。真 GAS/Sheets 未驗收。

## v0.39.0-I｜隔離控制台及配對頁
- 獨立三檔建置：`node scripts/build-fixed-person-role-lab.mjs`，輸出 artifacts/fixed-person-role-lab，CI artifact 不部署。僅 email OAuth，不含 Sheets/Drive 存取。既有 E 隔離包與正式網站不改。
- 控制台 `?view=permissions` 只允許 active/effective 最高管理員；顯示名冊姓名、身分組、個別授權、角色異動稽核、配對 ID、核定/撤銷。沿用同源 Web Locks 與待確認角色請求日誌，獨立命名；裝置未知結果需重讀核對，不自動重送。員工頁可測試配對與權限，但 v3 憑證僅存當前頁面記憶體，未接續期或正式入口。
- 尚未真 GAS 部署，勿使用公司資料或正式金鑰。另開空白 Apps Script，使用隔離屬性 WP_FIXED_LAB_ENABLED=true、WP_FIXED_LAB_OWNER（指定測試持有者 email）、WP_FIXED_LAB_NAMESPACE（32位小寫 hex 隨機字串）、WP_FIXED_LAB_ACCESS_MODE=shared-code、WP_FIXED_LAB_ACCESS_CODE（獨立24–128字元）、WP_FIXED_LAB_SIGNING_KEY（獨立43–128字元）、WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED=true、WP_FIXED_LAB_ROSTER（例如 [{"id":"test-a","name":"測試員工 A","active":true}]）。不得存在原站設定，測試名冊最多50筆且 ID test-、姓名測試開頭。秘密不得提交。管理員與員工實際入口的 Google active email 行為仍需在私人測試部署驗收。
- 本批不提供正式資料存取、裝置永久儲存、全站稽核或容量遷移；仍需後續測試、擴充與實機核准。

## v0.39.0-J｜隔離瀏覽器登入恢復及續期
- 新增隔離 wpFixedLabResume，按伺服器範圍核對 v3、待核定／有效／無效／暫時不可用；已核定時沿用 G 滑動續期及 365 日上限，不以本機狀態授權。測試金鑰及 v1 grant 不持久保存。
- 隔離 v3 bearer 存於同源 localStorage，以伺服器 HMAC 範圍區隔，Web Locks 防同源多分頁覆寫；重開及 storage 事件向伺服器重新核對，暫時不可用不清除、不自動重配。只有伺服器明確回覆無效且使用者按清除才移除本機憑證；清除並非伺服器撤銷。尚未認定正式瀏覽器儲存安全、Google iframe 可用性或跨裝置持久性。
- 新增 VM 續期測試；未使用正式資料或正式金鑰。真瀏覽器及真 GAS 驗收另行確認。

## v0.39.0-K｜美工業務交易固定員工接線候選
- 新增私有 ArtworkFixedRoleCandidate.gs：以 v3 已核定員工及角色目錄取得 artwork.read/write；最高管理員走顯式 null token + active/effective 雙驗證，錯誤 token 不回退至管理員。無角色預設拒絕、公司僅 jie，actor 使用 employee:固定ID 或 owner:持有者 email；同員工不同已核定裝置可確認原請求，非同人不得重送。
- 沿用真美工 createArtworkService、事件讀取、版本、原請求去重、追加稽核；取得鎖後、讀取前、追加前重驗，維護停寫及全域寫入開關維持。降權仍可核對原已提交請求（須保留讀權），不能新增寫入。
- 專用工作簿必須僅 LabGuard/ArtworkEvents，固定 namespace 標記 workpulse:jie:artwork:fixed-role:v1:<namespace>、原事件標頭、無公式；拒絕控制表與登記月檔。不自動建表；新開關 WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED，尚未加入任何 GAS 建置/公開 RPC，禁止直接部署。
- 新增6項 VM 測試，使用真交易核心、G/H 驗證與記憶體試算表替身。正式 UI/RPC、全站拒絕操作稽核、容量擴充、真正 GAS/Sheets 尚未驗收。原 E 及 I/J 隔離包不變。

## v0.39.0-L｜固定員工美工六頁隔離包
- 以 I/J 已建置三檔為基礎另建 artifacts/fixed-person-artwork-lab，包含配對頁、最高管理員控制台（?view=permissions）、員工六頁美工（?view=artwork）、最高管理員美工（?view=owner-artwork）。以原部署 URL 加 query 進入對應頁面；不經 URL 傳送憑證。員工使用同一來源已核定 v3；無憑證不回退至持有者，持有者路徑另受雙驗證。每次讀寫、原請求重送均帶憑證，範圍變更拒絕。角色變動須重新連線確認前端按鈕，後端每次均重驗。
- 沿用既有真 workspace-ui 六頁、交易復原日誌及原 K 讀寫閘道；不匯入假種子、舊 Google 員工驗證、正式站功能。CI check 建置、上傳三檔，不部署。另新增2項 transport 測試。
- 真實隔離驗收須另開空白測試專案，設定 I/J 所列獨立測試屬性，再新增 WP_FIXED_LAB_ARTWORK_ENABLED=true、WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED=true、WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED=true（需要寫入驗收時）、WORKPULSE_ARTWORK_SHEET_ID（新建虛構資料專用工作簿 ID）、WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE（獨立32位小寫hex）。工作簿僅 LabGuard 與 ArtworkEvents，各 A1 分別為 workpulse:jie:artwork:fixed-role:v1:<namespace> 及 workpulse:jie:artwork:events:v1，純文字無公式，勿使用正式資料或金鑰。額外 WP_FIXED_LAB_ARTWORK_PAUSED=true 可暫停寫入。此隔離使用虛構名冊，無正式控制表或月檔存取，僅 spreadsheets + userinfo.email OAuth。
- 實機流程：先用員工無 Google 的瀏覽器配對，再管理員控制台核定及指派美工瀏覽者；同一員工瀏覽器開 artwork 頁並連線，確認唯讀；改編輯者後重新連線，新增虛構資料，檢查事件 actor；降權及撤銷再驗證舊頁寫入阻擋。所有真 GAS、瀏覽器 iframe 儲存及 Sheets 尚待驗收；新六頁整合 Chrome 流程待補。不得部署至正式站。

## v0.39.0-M｜固定員工美工整合瀏覽器驗收
- 新增兩種桌機寬度（1024、1366）實際 Chromium 流程：同源 iframe、真 localStorage/Web Locks、實際 L 版三檔及 K 版交易/權限函式；本機替身提供 GAS 身分、Script Properties、Sheets、ScriptLock，不連 Google。先驗缺憑證拒絕、配對核定、指派唯讀與編輯，再跑六頁：案件、任務完成、模板、品項、印刷批次、入庫、出庫、統計與總覽。
- 出庫回應遺失後由另一管理員操作降權，重新開啟唯讀仍可人工重送原已提交請求，不重複出庫；再升權後於舊編輯頁撤銷裝置，確認後端拒絕新寫入；重新連線拒絕，管理員獨立入口仍可讀取。以事件筆數及伺服器固定 actor 核對。不使用正式資料。CI browser review 待執行，真 GAS/Sheets 仍需人工驗收。

## v0.39.0-N｜工作日誌固定員工候選
- 新增私有 FixedRoleCandidate.gs：固定員工 v3 + journal.read.self/all、journal.write.self/all；顯式 null token 的最高管理員另受 active/effective 驗證，不從錯誤 token 回退。作用範圍綁定控制表、員工/持有者及憑證世代，僅 jie。讀取沿用真 wsMonth_，指定目標先授權、鎖內及回傳前重驗；候選只回傳目前在職名冊內日誌（包含最高管理員；歷史離職資料仍由舊正式管理入口處理，未遷移）。狀態提供可讀及可寫 ID，不代表停寫時允許寫入。
- 寫入先接真 wsValidated_，檢查目標及維護停寫、共用 ScriptLock，分離驗證 actor 與日誌 employeeId，私有 callback 僅供下一批交易接線；目前沒有呼叫 callback 的正式 writer 或公開 RPC，不會新增/更新正式資料。現行 Journals/Requests/Audit 格式仍使用 selected:target 與舊驗證；不可直接換 actor 欄位而破壞歷史重送、刪除及完整性檢查。下一批需核對原交易資料結構及復原機制，再做相容寫入與實際操作者稽核。
- 4 項 VM 測試使用真 SharedAccess/G/H/Simple.gs 及記憶體工作簿替身；未執行本機、未真 GAS/Sheets。正式站與舊登入維持不變。

## v0.39.0-O｜工作日誌隔離原子寫入候選
- 新增私有 FixedRoleWriterCandidate.gs，呼叫 N 的真 wsValidated_ 及同一 ScriptLock 授權閘道；既有 Journals/Tasks/Requests/Audit 欄位保留，Journals.updatedBy 與 Requests.actorEmail 維持 selected:目標ID，Audit.actorEmail 改記可信 employee:實際ID 或 owner:email（僅新隔離寫入）。新增隔離 FixedJournalRequests 索引記實際 actor、target、date、journalId、revision、命令雜湊，排除舊 requestId 碰撞、內容/人員不同及缺稽核的重送。新寫入、索引及稽核使用 Advanced Sheets Spreadsheets.batchUpdate 五請求原子提交，明確 stringValue/numberValue，不執行輸入公式。原資料格式不改，沒有自動遷移或自動重送。
- 僅允許獨立開關 WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES=true，另有 WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE 32位小寫hex；既有測試月份工作簿須精確包含 Audit/FixedJournalRequests/Journals/LabGuard/Requests/Tasks、原四表標頭與索引標頭 requestId,actor,employeeId,date,journalId,revision,digest；LabGuard A1=workpulse:jie:journal:fixed-role:v1:<namespace>:<YYYY-MM>。拒絕控制表、公式及非專用表，不建立月份檔，單表最多10000筆資料。正式控制表不得指向此驗收簿。尚未加入任何建置、公開 RPC 或部署；Advanced Sheets 實際 OAuth/服務設定待實機驗收。
- 新增4項 Node VM 交易測試，以原 Simple.gs 記錄解碼及原子批次替身，檢查同人同命令重送、異人/異內容拒絕、失敗無部分寫入、回應遺失、版本衝突、末次撤權及舊請求碰撞。此測試替身不證明 Google 實際交易，N 的權限及資料驗證另測；目前降權/停寫後不開放重送，原命令若已提交需由管理員核對，不擅自清除；多 Apps Script 專案或直接試算表編輯不受同一 ScriptLock 保護。正式資料歷史遷移、全站稽核及出勤尚未接線。

- N CI 49457030066 的主管跨人員測試未通過：目標 b 在職但未啟用角色成員資格。現有 target 政策要求有效目標成員；本次補測未啟用時拒絕、指派 staff 後可編輯，保留既有政策而非放寬。主管可瀏覽在職名冊，跨人員寫入仍需目標角色成員有效；是否要把名冊有效與角色成員有效完全分離，留正式政策確認。

## v0.39.0-P｜工作日誌隔離 RPC 與實際建置包驗證
- 新建 artifacts/fixed-person-journal-lab；沿用 I/J 配對與管理控制台，從原 Core.gs/Simple.gs 擷取實際欄位、列解碼、日期/文字驗證、月份讀取及 wsValidated_，不匯入原站公開 RPC、控制表或 Drive。三個隔離 RPC wpFixedLabJournalStatus/Read/Save，狀態只回傳有權限的名冊、讀寫 ID、測試專案與分類；每次操作真 N/O 閘道驗證，回應不傳工作簿 ID，未知寫入留原請求。scope 加入隔離工作簿 ID、月份與 namespace，換資料源不得重用舊 scope。最高管理員顯式 null token，非有效員工不回退。
- 另開空白測試專案，使用 I/J 測試名冊及隔離設定，加 WP_FIXED_LAB_JOURNAL_ENABLED=true、WP_FIXED_LAB_JOURNAL_BOOK（專用虛構月份工作簿 ID）、WP_FIXED_LAB_JOURNAL_MONTH（YYYY-MM）、O 版三個工作日誌候選/寫入/namespace 屬性，O 六表與標記必須吻合，僅該月份、不建新檔、讀取亦檢查標頭/公式/容量；WP_FIXED_LAB_JOURNAL_PAUSED=true 可停寫。Advanced Sheets v4 加入 manifest；如採用自訂 Cloud project 須確認啟用 API，實機尚未驗收。勿使用正式資料、正式金鑰或正式控制表。
- 新增建置包 VM 整合探針：真 SharedAccess/G/H/N/O + 原驗證、實際 bundle 同 realm，GAS/Sheets 替身；兩名虛構員工核定、本人讀寫、主管跨人員、同命令回應遺失重送、異人/異命令拒絕、停寫、範圍變更、owner、撤銷及標記拒絕。CI check 會建置執行並上傳報告。尚未執行本批 CI；無日誌前端頁面/真 Chrome 測試，原正式網站未變更。

## v0.39.0-Q｜工作日誌隔離前端與原請求復原
- P 包新增 ?view=journal / ?view=owner-journal，沿用同源 v3 配對與管理員雙驗證；獨立工作日誌操作頁可按人員、日期讀取、編輯整天或追加工作、增加移除多項任務、每日補充，直接共用現有 prepareJournalSubmission / journalFor / STATUSES。不是整個正式 main.js 的移植，暫無歷史列表、草稿快捷、出勤或正式 UI 完整遷移。
- 私有前端 transport 僅三個 P RPC，固定身分及 scope、月份、回應目標與版本；拒絕跨人員、跨月、憑證變更、不確認回應。讀寫名單由後端決定；重新連線先清除畫面舊快照。隔離待確認日誌按 scope 儲存一筆原命令，Web Locks 防同源並行；送出前確認持久保存，失敗保留、重新開啟不自動重送、僅確認同目標及版本後清除。降權保留未確認請求，須管理員核對；不同 scope 不共用原請求，原儲存鍵保留。隔離測試資料明文存在 localStorage，不是正式離線 vault，正式儲存及完整 UI 接線另做。
- 新增3項 transport/recovery Node 測試及 builder 頁面整合；尚未執行本批 CI 或新頁 Chromium，真正 GAS/Advanced Sheets 及 Google iframe 待實機驗收。

## v0.39.0-R｜工作日誌完整瀏覽器驗收候選
- 真 Chromium 1024/1366、同源 iframe/localStorage/Web Locks、實際 Q bundle、真 G/H/N/O/P RPC；本機 GAS/Advanced Sheets 原子替身。使用測試 fixture 透過真配對核定與角色函式準備兩名虛構員工憑證（不重測已驗證的配對 UI），員工本人新增/追加、主管跨人員編輯、提交後回應遺失與重新開啟人工重送、唯讀完整資料、舊頁撤銷後後端阻擋、管理員入口及桌機溢位。核對3筆實際交易、稽核 actor 及索引。CI browser job 建置與報告；未取得 R CI。
- UI 補待確認原請求目標已無瀏覽權時不展示內容、憑證變更 epoch 防止非同步舊回應重顯、日期範圍前端檢核；無自動清除。尚未正式頁面/離線 vault 遷移、真 GAS/Sheets 或跨專案併發驗收。

## v0.39.0-S｜出勤固定員工讀取及寫入準備
- 新增私有 apps-script/attendance/FixedRoleCandidate.gs，使用 v3/顯式 owner、獨立出勤 scope、attendance.read.self/all、attendance.write.self/all，狀態列出讀寫及明確匯出授權人員、會計本機試算資格及 owner 設定資格。一般員工本人、會計全員唯讀、主管跨在職且有效成員、複數角色合併；不授予會計寫入或隱含 Excel 匯出。最高管理員目前候選僅在職資料；出勤匯出 RPC、歷史離職、薪資及班表設定的遷移另做。
- 真 wpAttRows_/wpAttConfig_/wpAttSchedule_ 解碼單一目標月份，鎖前/內/回傳前重驗，拒絕非授權人員、跨月異常及重複日期；沿用既有不回傳月薪及加班費規則。寫入準備複用原 AttendanceSave.gs 驗證段及 wpAttMinutes_/wpAttExtra_，允許現有客戶端工時欄位但以後端重算為準，拒絕任何非白名單欄位（含薪資/金額），同一 ScriptLock 檢查停寫、身份、角色及目標。實際操作者與目標人員分開傳給私有 callback，尚無實際 writer、公開 RPC 或建置匯入，正式工時與薪資計算不變。
- 新增4項 VM 測試真 G/H/Attendance.gs，記憶體工作簿；測試會計、角色合併、明確匯出授權、主管跨人員、工時偽造、禁止薪資、停寫、撤權、owner。尚未執行本批 CI。下一批出勤原子寫入與精確重送索引，保持原 Attendance/Requests/Audit 欄位相容；全站越權紀錄、正式遷移及 GAS 實機仍待驗收。

## v0.39.0-T｜出勤隔離原子寫入
- 私有 FixedRoleWriterCandidate.gs 呼叫 S 鎖內權限及原出勤驗證，使用 Advanced Sheets batchUpdate 四個原子請求：Attendance、Requests、Audit、FixedAttendanceRequests。原出勤欄位與 Requests.actorEmail=attendance:target、Requests/Audit.journalId=attendanceId 格式保留，Audit 記實際 employee:ID / owner:email；索引包含 actor/target/date/attendanceId/revision/正規化命令雜湊。試算金額欄位固定空白，回傳 wpAttRecord_ 無薪資。精確重送比對請求、實際 actor、稽核、目前版本及持久內容；舊請求碰撞、後續更新或不一致不自行修復。未授權/停寫不允許重送。
- 獨立 WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES=true、WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE 32位 hex；專用測試月份簿精確五表 Attendance/Audit/FixedAttendanceRequests/LabGuard/Requests，LabGuard A1=workpulse:jie:attendance:fixed-role:v1:<namespace>:<YYYY-MM>，FixedAttendanceRequests 標頭 requestId,actor,employeeId,date,attendanceId,revision,digest。既有三表使用原標頭，不建立月份，拒絕控制表、公式、異常容量。不得指向正式資料，與日誌隔離簿分開。尚未加入 RPC、建置及真 Advanced Sheets 驗收；維持既有正式寫入及薪資規則不變。
- 新增4項原子批次替身測試；使用真 wpAttRecord_，S 驗證另測。尚未執行 T CI。正式出勤頁面、薪資及匯出接線、歷史遷移、全站越權稽核待整合。

## v0.39.0-U｜出勤隔離 RPC 與建置包
- 修正 T 索引解碼殘留 journalId 欄位，應為 attendanceId，否則任一已提交索引會阻斷重送與後續寫入；原 T 測試應能攔截此錯誤。
- 新增隔離出勤包，基於 I/J 角色 lab；只匯入原 Core 欄位/驗證及 Attendance.gs 私有計算、資料解碼、班表讀取，不帶正式 wpAttendanceLoad/Save/Range 或管理員設定 RPC。Status/Read/Save 真 S/T 路徑，scope 綁定隔離月份簿、月份與 namespace；實際讀寫皆需 T 五表標頭、標記與公式/容量檢查，薪資欄任何非空值拒絕。只允許指定月份，不開其他工作簿、不建新檔。
- WP_FIXED_LAB_ATTENDANCE_ENABLED=true、WP_FIXED_LAB_ATTENDANCE_BOOK、WP_FIXED_LAB_ATTENDANCE_MONTH，沿用 I/J 測試名冊與 S/T 候選旗標及隔離標記。虛構控制表只回傳每位在職測試人員 22 預計天及空班表，不使用正式設定。WP_FIXED_LAB_ATTENDANCE_PAUSED=true 停寫；canCalculate/canExportIds/canManageSettings 為角色資格，exportEnabled/settingsEnabled=false，無實際匯出、設定或薪資 RPC。Advanced Sheets v4 manifest。
- 新增實際 bundle VM 測試：真 G/H/S/T 與原出勤計算，GAS/Sheets 原子替身，兩名測試員工、會計唯讀、主管跨人員、工時後端重算、薪資禁止、遺失回應精確重送、版本/內容/身分、停寫、scope 變更、owner、撤銷及隔離標記。CI 建置上傳三檔和報告。尚未執行 U CI、真正 GAS/Sheets、出勤頁及正式離線機制、Excel/班表及資料遷移。

## v0.39.0-V｜出勤隔離前端與原請求復原
- U lab 新增 ?view=attendance / ?view=owner-attendance，獨立桌機操作頁沿用 DAY_TYPES、LEAVE_TYPES、validateAttendanceDraft、attendanceSummary；單一授權人員月份查詢、日期選擇、出勤填寫、工時/加班/請假合計及唯讀完整欄位。每次人員切換先清舊資料再讀，憑證 epoch 防舊非同步回應重顯，未儲存離開提醒。
- 專用 transport 只呼叫 U 三 RPC，固定 v3 或顯式 owner，校驗 scope、月份、授權人員、版本、實際工時及回傳列白名單；拒絕薪資欄位。出勤原請求使用獨立 scope localStorage 鍵與 Web Locks，送出前持久核對，未知保留、不自動重送，重送確認才清除；待確認且無瀏覽權時不顯示內容。每 scope 一筆，測試資料明文，不是正式離線 vault。
- 新增4項 Node transport/recovery 測試，未取得本批 CI。薪資試算資格僅顯示，匯出/班表/正式 UI、離線草稿、真 Chromium、真 GAS/Sheets 及全站稽核仍未完成。

## v0.39.0-W｜出勤 API 名稱修正及 Chromium 驗收
- V CI 兩項 transport 測試失敗：前端狀態 RPC 與測試替身殘留 Journal，統一 Attendance，新增真建置包 Chromium 1024/1366：本人填寫/更新、會計唯讀、主管代寫、遺失回應復原、撤權、owner、三筆原子交易與 actor 核對。仍待 CI，GAS/Sheets 替身非實機。

## v0.39.0-X｜會計本機核算準備
- 保留既有 Excel-only 薪資模式，網站不新增薪資輸入；會計資格控制出勤核對面板，前後兩次狀態核對、單人指定月、既有 buildAttendanceExportReport，未登記與人工核對提示；不持久化報表或薪資。2 項測試，未取得 CI。

## v0.39.0-Y｜明確 Excel 匯出權限與既有四分頁
- 隔離新增 wpFixedLabAttendanceExport，單人指定月內日期、明確 attendance.export.self/all、前後重驗，無薪資及控制資料。會計角色本身不等同匯出。前端用原 createPayrollXlsx/buildAttendanceExportReport 本機產生四頁未填薪資 Excel，下載前重讀資料與重驗權限；可只授匯出而不授試算。新增 RPC probe 與 transport 測試；未取得 CI，尚不支援跨月或正式頁面。

## v0.39.0-Z｜統計分析彙總授權
- journal lab 新增 report.read 隔離專用 Status/Read，資源 scope 與日誌分離，單月日期、有效名冊、鎖內重新驗證與容量限制；沿用原 buildReport 以 IIFE 伺服器包計算，只回傳總件數/工時/完成率/人員/專案/每日彙總，不含工作明細、備註、內容、成果、日誌列表。會計可取得彙總不因此取得 journal.read.all；員工無 report.read 不開放。實際 bundle probe 測會計、拒絕他人 scope、跨月、撤權。尚未取得 CI，部門資料及跨月正式報表待接線。

## v0.39.0-AA｜統計操作頁與出勤/會計跨角色驗收
- journal lab 新增 report/owner-report 頁面，單月日期、工作數/工時/完成率、人員/專案/每日彙總；專用 transport 白名單驗證、scope/憑證、無持久報表與明細、不呼叫正式 API。擴充真 Chromium journal 測試：會計只可彙總、日誌明細拒絕、一般員工報表拒絕。擴充 attendance Chromium：會計核對、無隱含匯出、明確匯出使用原四頁 Excel，攔截下載的 ZIP bytes，撤銷匯出授權拒絕舊頁。仍待 CI、真正 GAS/Sheets/iframe/正式頁面與資料遷移、跨月報表/班表與全站越權稽核。W/X/Y/Z/AA 五批各獨立 commit，W CI 執行期間保留 X~AA 候選不干擾。

## v0.39.0-AB｜出勤跨月讀取及核對候選
- 共用明確月份/工作簿清單，額外 WP_FIXED_LAB_ATTENDANCE_EXTRA_BOOKS JSON 陣列（最多11筆，月與簿唯一），scope 包含完整資源；跨月最多366天/12個月份且必須每月配置，缺月拒絕。原主月寫入不變；跨月出勤匯出及會計核對讀取逐月重驗，不能視為跨簿原子快照。前端日期範圍擴大，仍不傳薪資；新增範圍測試，未實機或 CI。

## v0.39.0-AC｜跨月份統計候選
- journal lab 額外 WP_FIXED_LAB_JOURNAL_EXTRA_BOOKS，同 AB 明確配置；主月日誌讀寫不變，report.read 專用跨月彙總，鎖內每月重驗 scope、總1500日誌/10000工作上限；跨簿不宣稱交易快照。報表 transport/date 控制檢查完整配置與回應白名單，新增跨年/缺月/明細拒絕測試。未取得 CI 或實機。

## v0.39.0-AD｜最高管理員班表寫入候選
- 隔離 schedule RPC 顯式 null owner、scope、測試旗標 WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES、停寫與在職名冊；使用原班表日別驗證，ScriptLock 下單一 ScriptProperty 事件序列，版本/原請求/實際 actor/讀回確認，最多64筆與8000字元。透過虛構 Meta 讀回供員工出勤頁使用，不改實際出勤、薪資、正式 Meta；未提供班表編輯 UI，settingsEnabled 仍 false。新增 VM 測試，未取得 CI。

## v0.39.0-AE｜點石成金工作交代私有服務候選
- 依原 daily-brief/storage 格式與 policy.mjs，獨立 dian 身分及名冊轉接契約，viewer/read、editor/write、顯式 owner、scope、鎖內重驗。每天記錄有版本、實際 actor、原請求比對及 CAS/readback；20版本/450000字元上限，儲存介面必須由可信後端提供。現有 G/H 固定裝置與名冊只支援 jie，未將其偽裝為 dian；未建立 dian 真憑證、儲存 adapter、歷史查詢、RPC 或 UI。新增測試，未取得 CI。

## v0.39.0-AF｜操作稽核核對 API 候選
- journal/attendance lab 各新增顯式 owner-only Audit RPC，按已配置月份、scope、鎖內讀取既有 Audit 與精確請求索引交叉核對，回傳操作者、目標人員、業務日期、時間、動作、版本、請求ID及 committed，拒絕孤立/重複/不一致；不回傳原內容、薪資或憑證。另新增私有 wpFixedAuditDenied_ 容量限制事件紀錄契約，僅可信後端明確確認的拒絕才可呼叫；尚未掛接業務路徑，不宣稱越權紀錄已上線。未做跨模組控制台、全站拒絕事件、真 GAS 或正式遷移。新增測試；未取得 CI。

## v0.39.0-AG｜班表管理前端與原請求復原
- owner 隔離出勤頁依 scheduleEnabled 顯示當日預計日別，獨立 scope 原請求佇列及 Web Locks，版本與 days 核對、重送確認才清除；實際出勤不因班表調整而覆寫。新增實際 bundle probe（owner、員工拒絕、重送、讀回班表），仍待 CI；完整月曆批次編輯及正式 UI 待接線。

## v0.39.0-AH｜點石成金獨立固定裝置與角色建置
- 另建 dian role lab 三檔，僅特化固定人員/角色 adapter 與控制台，保留雙公司 policy；獨立 WP_FIXED_DIAN_LAB_*、裝置/角色 property、site scope 前綴與 browser key。沿用核定、續期、撤銷，不需員工 Google 登入；禁止 jie 身分及角色混用。新增實際 bundle VM probe，尚未 CI；需獨立隔離部署與名冊，非正式站登入。

## v0.39.0-AI｜點石成金隔離工作交代 API 與班表診斷
- AH 獨立 grant 簽章網域；AE service 以真 Dian 裝置/角色/owner 與 ScriptLock、單測試月份及每日期 property（保守 URI 編碼8000字元）接線 Status/Read/Save，不使用正式 Sheets。CI 建置與真 bundle probe 測配對、角色、工作單寫入/重送/讀取。AF CI 班表第一筆儲存測試失敗（通用錯誤），分離私有 wpFixedScheduleSave_ 供測試定位，對外錯誤仍通用；根因未確認。未取得本批 CI。

## v0.39.0-AJ｜點石成金工作交代隔離前端
- 獨立 dispatch/owner-dispatch 頁，既有工作單格式/截圖 renderDailyBrief、日期、歷史、唯讀與編輯、版本、明確原請求重送與 Web Locks；憑證改變清畫面，工作單明文 pending 僅測試。歷史逐日讀取並重新驗證，不是原子快照；尚未 Chromium、真 GAS、正式 roster picker 與資料遷移。未取得 CI。

## v0.39.0-AK｜管理員稽核畫面與明確拒絕接線
- journal/attendance lab 各 owner-audit 頁，僅最高管理員驗證及原 Audit/索引核對，呈現成功操作者/目標/動作/時間/版本與已確認拒絕；未建全站統一畫面。日誌/出勤單目標讀寫、出勤匯出在業務 RPC 前先鎖內核對真 v3 身分與政策 reason，只有兩條能力皆明確拒絕才記錄，拒絕後終止；未知/無效 token/錯誤 scope 不歸因個人，原業務守衛仍重驗。各隔離部署 64筆/8000字元上限；未接所有入口、統計、點石成金、美工或後續競態拒絕。未取得 CI、Chromium 或真 GAS 驗收。

### AK 驗收修正
- AI CI 49472735467 私有診斷確認 ReferenceError: wsPeople_ is not defined，原 Attendance.gs 宣告 wpAttEmployee_ 覆蓋測試 stub；改以 wsPeople_ 名冊替身，保留真 wpAttEmployee_ 驗證。待 CI 重新執行，不視為已通過。

## v0.39.0-AL｜跨月真建置包驗收
- 擴充出勤/日誌 RPC probe：第二獨立測試簿、跨年實際兩月份、舊 scope、缺月、第二簿標記異常；出勤班表 scope 改變不默默清空，測試明確重置 fixture 後才查詢。出勤 transport 驗證月份排序/唯一性及 owner 班表資格。實際 GAS/Sheets 尚未驗收，CI 待確認。

## v0.39.0-AM｜班表 Chromium 與互斥操作
- 擴充既有兩桌機寬度真 Chromium：員工無班表編輯、owner 改日別、已存出勤維持原值、未登記日期使用班表、員工重讀日別。待確認班表時停用出勤編輯、重送須相符人員/月，跨分頁 pending 變化重驗。尚待 CI，不代表真 GAS 已驗收。

## v0.39.0-AN｜點石成金 Chromium 驗收
- 真建置包同源 iframe、真瀏覽器儲存及 Web Locks，測未核定阻擋、編輯、截圖返回、歷史、回應遺失原請求重送、唯讀、撤權、owner、兩筆事件與 actor；1024/1366 寬度。CI 新增獨立瀏覽器探針及報告，不含真正 GAS 或正式資料。待 CI。

## v0.39.0-AO｜操作稽核端到端驗收
- 日誌/出勤實際 bundle 測 owner-only audit、操作者與目標交叉核對、明確拒絕、錯 scope 不歸因、無敏感欄位；出勤真 Chromium 新增員工越權讀取與 owner-audit 查詢，確認 3 筆成功交易及 1 筆明確拒絕。各模組拒絕事件 property 分開（舊隔離 property 不自動遷移，正式未部署）。尚待 CI，仍非全站稽核。

## v0.39.0-AP｜正式入口遷移轉接候選
- 使用既有 NAV、COMPANY_WORKSPACES、DISPATCH_NAV 的獨立導覽投影，各模組真狀態轉接契約、owner-only、公司隔離、無舊 guest/admin fallback、切頁重新驗證及 epoch 防止舊回應。新增2項測試與正式遷移門檻文件，尚未掛載正式 main 或建立 GAS 聚合服務；不改部署或資料。CI 待確認。

## v0.39.0-AQ｜潔而樂統一隔離後端
- 以四個已建置 lab 的精確 common base 組合單一 Jie 測試包；日誌/統計、出勤、美工各自 closure 保留 resource helpers、月份與 marker，僅白名單 RPC 轉發，共用固定裝置及角色狀態；分開稽核路由。建置 VM 檢查公開函式與禁止正式資料 API。尚未接正式部署或 CI，Dian 獨立。

## v0.39.0-AR｜潔而樂統一入口狀態與頁面
- 共用 v3/顯式 owner 由真模組狀態產生導航 grant，不以客戶端角色判斷；每次切頁重新核對，設定未接線不開放，獨立模組業務 RPC 仍驗證。portal/owner-portal 頁及 CI 三檔建置。GAS iframe 的實際連結導航及統一登入流程尚未實機驗收；僅潔而樂。

## v0.39.0-AS｜單憑證跨功能真建置包驗收
- 同一 Jie v3 配對一次，真組合包以日誌、出勤、美工三個獨立測試簿，驗證 staff/美工複數角色/會計/owner/撤權，兩筆原子交易、scope 混用拒絕、報表與明細權限、稽核。新增 CI probe，未執行；GAS/Sheets 替身，非正式資料。

## v0.39.0-AT｜正式資料副本遷移預檢
- 依原 Journals/Tasks/Attendance/Requests/Audit 與新版精確索引欄位，離線單月解碼資料檢查重複、版本/最新請求、歷史索引與實際 actor 對照、任務連結、舊薪資欄。僅輸出計數與問題代碼，不寫入、不臆造歷史 digest/actor、不輸出薪資。缺舊請求證明須人工處理，非自動遷移；未讀正式資料、未取得 CI。

## v0.39.0-AU｜正式切換與回退狀態機候選
- 純程序，不部署、不停寫、不備份實際資料。綁定舊版/候選 commit 與版本，依 legacy→paused→verified-copy→candidate-read→candidate-write；真 GAS/CI/瀏覽器/公司隔離/撤權、資料預檢與備份還原、原請求對帳、舊寫入路徑停用為必要條件。rollback-paused 必須核對候選寫入、舊讀取與回退摘要後才能回 legacy。證據需未來可信轉接器驗證，布林值本身非真正證據。新增2測試，未取得 CI。

## v0.39.0-AV｜統一入口狀態一致性與 GAS 導航
- 一次入口讀取只取單一模組狀態彙總；切頁仍獨立重驗。彙總前後比較真角色與名冊，變動則拒絕。GAS 頁面使用 ScriptApp.getService().getUrl() 白名單 HTTPS 部署 URL（不從客戶端提供），避免 iframe 相對網址錯誤；未實機驗收。新增 bulk 查詢測試。AP CI 狀態不同步改建獨立草稿 #106 驗收相同 AP，未合併。

## v0.39.0-AW｜統一入口 Chromium 驗收候選
- 實際組合包、1024/1366 Chrome、同一瀏覽器裝置儲存：未核定、staff、出勤共用 token、複數身分、舊功能撤權、會計、裝置撤銷及 owner。驗證絕對部署連結字串；實際點擊導覽仍以本機替身路徑驗收，非真 GAS iframe。新增 CI 瀏覽器步驟及報告，尚待執行。

## v0.39.0-AX｜離線資料副本預檢執行器
- 新增 scripts/inspect-fixed-migration-copy.mjs --copy 本機JSON，明確 version/kind/commit、最多24個模組月份、32MiB、禁止重複月，原始位元 SHA256、僅輸出計數與問題代碼。退出碼0可通過、2有問題、1無法核對；不寫來源、非備份工具。舊索引缺證明仍阻擋，不假造。2測試待CI。

## v0.39.0-AY｜新舊讀取內容對帳
- 離線比較原 wsRecord_/wpAttRecord_ 解碼與候選回應的精確當期列及任務順序；查缺列、多列、內容改變、重複及出勤衍生工時，拒絕薪資與額外欄位。不以總工時代替內容相等，僅輸出差異計數及 SHA256。CLI compare-fixed-read-parity.mjs，2測試未取得 CI；未讀實際公司資料。

## v0.39.0-AZ｜隔離 GAS 唯讀預檢與實機門檻
- 組合包 owner-only readiness：必須明確停用四個測試寫入旗標，先核對日誌/出勤/美工資源ID不重複，再經實際 marker/欄位/公式/薪資守衛逐簿唯讀；讀取前後確認資源與裝置 scope，不回傳ID、內容或金鑰。owner 入口增加預檢按鈕，真 bundle probe 測員工拒絕、未停寫、重複簿與通過。只驗證隔離設定，尚未執行真 GAS 或正式資料備份。待 CI。

## v0.39.0-BA｜補齊候選耐久驗收
- AZ CI 49478449646 check/browser_smoke/build_pages success、artwork_soak/deploy skipped。恢復專用 feat/workpulse-ci-recovery-* 分支的 PR / workflow_dispatch 耐久測試；部署條件不變。後續以 exact-head 草稿驗收，避免舊 PR head 不同步。未執行本版 CI。

## v0.39.0-BB｜兩公司入口互切（隔離）
- Jie portal 與 Dian dispatch 可由各自 Script Properties 設定對方 exec URL，僅接受明確 Google HTTPS 部署網址，不附 token/金鑰/人員ID，不接受任意 query/redirect/self URL。目的公司仍需自己的裝置核定或 Google owner 驗證。未配置時隱藏連結，不是跨公司共用登入。新增2測試，待CI及真GAS。

## v0.39.0-BC｜點石成金隔離持久工作簿
- 可選 sheet adapter，指定月、唯一測試簿、LabGuard、exact headers、無公式、明確 scope。每份工作單 JSON 以最多30段明確 stringValue 儲存，單次 Sheets batchUpdate，沿用原服務鎖/CAS/原請求；寫後重讀。舊 property 模式仍保留；有舊資料不得直接切至 sheet，未做遷移或正式接線。GAS manifest 新增 Sheets v4 與 spreadsheets scope。尚待測試與實機。

## v0.39.0-BD｜點石成金工作簿真包驗收候選
- 原 Dian bundle probe 擴充實際隔離 sheet adapter、Sheets batchUpdate 替身，舊 property 有資料禁止切換、舊 scope 拒絕、已提交但回應遺失原請求重送、版本修改、停寫、錯 marker 及重複片段拒絕、操作者仍由原服務驗證。僅測試 fixture 清除舊資料以進入空白 sheet 模式，無正式遷移。待 CI。

## v0.39.0-BE｜雙公司隔離實機套件
- CI 組裝兩套三檔、四個空白測試簿 exact headers/marker、Script Properties 未填範本（所有寫入 false）、實機步驟、精確候選 commit 與 SHA256 檔案摘要。無真金鑰、公司資料或部署 API；管理員須自行建立隔離簿/專案與設定後才能實機驗收。待本版 CI。

## v0.39.0-BF｜實機套件完整性驗證
- BE CI 49481461556 check/browser_smoke/artwork_soak/build_pages 全 success、deploy skipped，實機套件 artifact 16851512920 已產出。新增離線 exact commit、檔案白名單、SHA256、未填金鑰及停寫旗標核對器，CI 打包後自驗；不讀正式資料或保證 GitHub 以外來源的真偽。新增單元測試，待本批CI。

## v0.39.0-BG｜點石成金唯讀結構預檢
- owner-only RPC 與管理頁按鈕：要求 sheet 模式及寫入旗標明確 false，驗證隔離 marker、headers、無公式、片段、文件 envelope、測試名冊與 scope 前後一致，只回傳月份/計數；完整工作單事件內容仍由原服務讀取驗證。擴充真 bundle probe，待CI及實機。

## v0.39.0-BH｜工作區裝置自動續期
- Jie portal/Dian dispatch 的員工連線先以既有 token 呼叫真 wpFixedLabResume（原30日續期、365日上限），不重新輸入金鑰、不刪除或自動重配，明確區分等待核定、失效與暫時不可用；驗證同 deviceId、scope、憑證未變更，再進業務狀態。owner 不走員工續期。新增純測試及原 Chrome 真 RPC bridge 接線；直接書籤至其他獨立模組仍須經入口/配對頁續期。待 CI。

## v0.39.0-BI｜隔離實機本機設定產生器
- 驗證原套件與 exact commit，輸入管理員 email、四個新空白簿 ID，產生獨立公司 access code/signing key/namespace 與一致 marker，停寫保持 false。新建私人目錄及不覆寫檔案，不輸出金鑰至 stdout，不連網。無法核實輸入 ID 是否正式，管理員必須確認。新增測試，待CI。

## v0.39.0-BJ｜真 GAS 實機驗收清單與回報工具
- 17項兩公司真實操作測試，含 owner/免Google、讀寫/稽核、裝置續期、公司切換、真 iframe、停寫；模板全 not-run，綁 exact commit、拒重複或缺少項目，回報只計數/未完成ID；即便全部 operator-reported pass 也不授權正式部署。新增測試、文件，待 CI；尚未執行任何真 GAS。

## v0.39.0-BK｜真 GAS 效能觀測第一批
- 實機 BJ+網址修正：2026-12-15 潔而樂 owner portal 成功、唯讀預檢日誌/出勤/美工各1簿及2位測試員工；控制台載入、未連線。使用者實際 GAS 紀錄 portal status 30.682/14.366 秒，readiness 35.945/17.303 秒。原 status 30秒逾時可能解釋先前未確認，尚未確認各階段根因。
- 新增 WP_PERF 診斷 log（固定階段、毫秒、結果，不含身分、token、簿ID或內容），status 拆 identity/role-roster/4模組/final，readiness 拆 identity/lock/flags/config/3簿驗證/final。保持原授權及資料守衛。前端權限90秒/預檢120秒，提示進行中與逾時，暫緩過早失敗而非效能改善；不聲稱已變快。真 bundle probe 驗證診斷形狀與無敏感欄位。尚未執行本版CI或真GAS；下一批依實機 log 優化重複 Properties/Session 查詢，禁止跨請求快取授權。

## v0.39.0-BL｜入口權限查詢單次唯讀快照
- 僅組合 Jie portal status 的同步唯讀區段使用一次 getProperties + Session snapshot，結束清除並 fresh 比對所有設定與身分；變更即拒絕。禁止快照寫入，不跨RPC、不變更寫入/撤權守衛。原模組及 lock 保留；builder 僅組合包轉接，獨立候選/正式 build 不改。真 bundle probe 驗證兩次 bulk、零逐項 property RPC、查詢中變更拒絕及清除。模擬呼叫次數非 GAS 實測速度，CI 待驗。

## v0.39.0-BM｜唯讀預檢及出勤欄位讀取縮減
- readiness 亦採 BL 兩次設定快照及 fresh 核對，仍保留整段鎖與所有隔離標記、公式、欄位、名冊守衛。出勤薪資防護僅讀 overtimePay 單欄，空簿免額外讀取，嚴格非空拒絕，不讀整列只為檢查薪資；業務讀取與原子寫入不變。組合 probe 新增預檢設定呼叫計數，尚待 CI 與實機速度確認。

## v0.39.0-BN｜入口切頁單功能權限重驗
- 初次仍取得完整授權；選單開啟改以現有 RPC 的可選 service 參數，只執行對應模組（audit 仍查日誌/出勤），owner 控制台不須查其他模組。相同 snapshot/fresh recheck 與業務 RPC 授權守衛，不快取或跳過撤權。白名單外拒絕；probe 斷言只回單項、無關階段不執行、非owner管理拒絕。CI/真GAS待驗。

## v0.39.0-BO｜管理員控制台讀取最佳化
- 僅組合包 wpFixedLabRead 使用相同 request-local snapshot，保留 owner-only、現有角色鎖及回傳前最新設定/身分核對；角色與裝置寫入仍即時讀取。新增 console-read 計時與控制台立即顯示讀取中提示。真 bundle probe 核對 owner 兩次 bulk/零逐項、非owner拒絕及清除。CI與實機待驗。

## v0.39.0-BP｜效能回歸門檻與實機採樣流程
- BK CI 49502526406 核心/Chrome/耐久/建置全 success、deploy skipped。BP 真組合包新增入口、單控制台路由、控制台讀取、預檢的計數報告（2 bulk、0逐項、0/0/0/3 workbook opens 預期），新增 snapshot 單元測試拒寫、清理及配置/身分變更。實機採樣文件列舊實測、三次序列操作、WP_PERF、正式站不動。僅計數目標，尚未取得 BP CI 或實機改善數字。

## v0.39.0-BQ｜回歸 GitHub Pages 線上 UI 驗收
- BP CI 49504026525 check/browser_smoke/artwork_soak/build_pages 全 success、deploy skipped。重用原網站+美工合併模擬包，新增獨立靜態 Pages 產物、exact 檔案白名單、版本/SHA256、HTTP 子路徑與同 origin 記憶體隔離測試，禁止連線及 PWA，不改 dist 或正式 deploy。獨立 repo workflow 範本固定 WorkPulse-Preview/main 與來源 SHA。尚未建立 repo/啟用 Pages 或實際部署；現有工具不支援建立 repo/設定 Pages，需管理員一次操作。保留 GAS 環境；角色 UI 模擬、持久測試資料後續處理。

## v0.39.0-BR｜同一 WorkPulse Pages 網站預覽路徑
- 使用者取消額外 repo。BQ CI 49506177434 全非部署 job success。撤除獨立 repo 發布範本，改原 Pages 的 /preview/。原 dist / GAS release boundary 不改；build_pages 從同次已驗證 artifact 讀取，核對 SHA、完整路徑與摘要，根目錄 byte-identical，發布容器只加 preview/。HTTP smoke 測試路徑改 /WorkPulse/preview/。main-only deploy 仍保留。BR 待CI，未部署；不需另建repo。角色UI與持久資料仍待整合。
