# WorkPulse v1.0.0 正式營運收斂（2026-12-16）
 
## 目標與發布邊界
公司要可實際使用，而非再延長純 UI 模擬。v1.0.0 是目標，不是已發布版本；package.json 目前 0.37.6。唯一 repository 不變，原 GitHub Pages /preview/ 仍僅虛構資料；真實員工使用既有公司持有者管理的 GAS /exec（兩家公司各自配置，實際資源需核對）。公開網址不等於匿名授權，禁止把公司資料、登入碼、簽章密鑰、私人資源 ID 放進公開 Pages 或 GitHub。現有 TEST 不重初始化，不複製或覆寫正式資料，不啟用額外 Google OAuth/GitHub 部署秘密。

## 核心發布門檻（按阻擋程度排序）
| 門檻 | 可從程式碼確認的基礎 | 上線前必須完成 |
|---|---|---|
| G1 身分與配對 | 現行 owner active/effective 雙驗證、shared-code 固定人員；本批新增選配的一次性指定員工配對 | 公司 TEST 真實 owner 驗證、員工免 Google、錯碼/過期/重送/跨人拒絕、單裝置撤權及憑證更新方式；owner 管理介面尚待接線 |
| G2 真實角色及資料隔離 | 複數角色政策與控制台已有隔離候選；正式日誌/出勤有固定人員守衛 | 正式伺服器可信身分與角色儲存、逐 RPC 授權、公司及資料列範圍、稽核與撤權；不可只隱藏 UI |
| G3 日誌與出勤 | 正式 GAS RPC、分月 Sheets、revision、requestId 重送保護 | 兩位員工跨裝置寫讀、衝突、停寫、弱網及月份完整性；歷史與統計實機核對 |
| G4 點石成金工作交代 | owner 專屬正式名冊/歷史/工作單 RPC；預覽雙入口為本機模擬 | 指定角色真實讀寫及跨人/公司拒絕、同日版本與歷史、正式 UI 接線 |
| G5 美工/會計 | 美工六頁及交易儲存候選未接正式；會計本機試算與 Excel | 美工未過真實授權/庫存交易/復原前不得接正式資料；薪資永不上傳，會計授權與 Excel 實機核對 |
| G6 資料安全與營運 | 私人備份、停寫、完整性及復原工具 | 私人備份、隔離還原演練、回退、公司簽認；適用 A01–A17 實測 |
| G7 正式前端與部署 | main CI 產出 GAS 三檔；新版 UI 大部分僅 Pages preview | 將已確認 UI 安全移入正式 bundle，核對真實資料模式與權限，保留原部署及版本回退；不能將 preview 當正式 |

建議第一階段試營運只開啟已通過真實端到端驗收的功能（優先日誌、出勤、歷史；點石成金工作交代在角色接線後）。未驗收的美工等功能暫不開放正式寫入。若公司需要同時開放全部核心部門，G4/G5 亦須先通過，不能標記成已完成。UI 動畫和非必要美化不再阻擋核心開發。資料安全門檻不因提早使用而放寬。

## DN 第一批：逐人一次性配對（候選、未部署）
沿用既有 shared-code RPC 和固定人員 token 格式，不新增公開函式、不改資料表 schema，不自動修改現有設定。預設舊行為不變；只有在公司持有者明確設定 WORKPULSE_PAIRING_MODE=personal-v1 後使用新模式。此模式拒絕舊共用碼及舊模式簽章；仍需要既有兩項秘密供伺服器簽章，勿公開。模式變更/回退前須停寫、備份、核對並輪替既有秘密，避免舊模式憑證再次有效；本批不執行輪替或清除公司資料。

TEST 限合成名冊：
1. 以公司持有者在既有 TEST 三檔更新、保留私人設定；依 INSTALL_V0261.md 備份與停寫。只有在 owner 雙重身分能驗證後，設定 WORKPULSE_PAIRING_MODE 為 personal-v1。
2. 私下在 Script Properties 設 WORKPULSE_PAIRING_TARGET 為一位已啟用員工的內部 ID；在 GAS 編輯器由持有者執行私人函式 wpPreparePersonalPairing_（非公開 RPC）。回傳只有準備狀態與到期時間；不輸出配對碼到日誌。
3. 持有者私下查看 WORKPULSE_PAIRING_DISPLAY_CODE，在指定員工瀏覽器的原登入表單親自輸入；不傳給員工、不放到聊天或 GitHub。配對碼 10 分鐘內可用且只可成功解鎖一次；重發會使舊未用碼失效；成功後移除展示碼，5 分鐘內只允許確認指定員工。若回應遺失或逾時，持有者重新發碼，不重用舊碼。
4. 登入後仍沿用 30 天固定人員 bearer token（不是硬體綁定；被複製的 token 可冒用）。原員工停用/全域輪替機制保留；個別裝置撤權、續期、系統設定 UI 尚未完成。不可把本批視為完整裝置登入系統或正式可用的安全結論。
5. 兩個合成員工驗證：A 的碼不得看見/選擇 B、錯碼/過期/重發/重用拒絕、直接 RPC 換人拒絕、同人 bind 重送去重；持有者不能被一般員工冒充。持有者驗證不成功則保持停寫，不降低 Google 管理員驗證。

## 最短實機操作路徑
由公司持有者下載已驗證 main 的 workpulse-gas-unified ZIP，先更新原 TEST、只用合成資料，核對兩家控制表及資料夾隔離；登入、日誌與出勤兩瀏覽器驗收、權限負向測試、私人備份與復原，再依 G1–G7 及 ACCEPTANCE_V021.md 決定可開放範圍。真正 GAS Workspace 身分與資料讀寫目前沒有可核對的新實機證據；本次 GitHub CI 不取代此項。

下一批優先實作逐裝置撤權與管理員配對介面，接可信伺服器角色，再移植已確認核心 UI 和點石成金/美工資料接線。各階段有通過/不通過證據才進入正式發布，不另建 repository。

## DO：個別裝置撤權與憑證生命週期（候選）
DN exact-head CI #410 已通過；DO 尚待新 CI。personal-v1 配對成功時，伺服器在原 ScriptLock 內先保存裝置清冊才發出原格式 v2 token。每次驗證已綁定 token 必須核對裝置 nonce、員工、到期時間及撤權狀態；清冊不存在或不符則拒絕，舊 shared-code 行為保持不變。撤權不刪除業務資料，其他裝置仍可用；原短效 grant 在有效期內不能重新啟用已撤權裝置。既有日誌及出勤寫入在鎖內再次驗證存取資格；已開始的讀取不能保證中止。

持有者可在私人 GAS 編輯器執行 wpListPersonalDevices_（僅回傳裝置 ID、員工 ID、建立/到期時間），私下設定 WORKPULSE_DEVICE_TARGET 為指定 ID，再執行 wpRevokePersonalDevice_。未增加公開 RPC，未新增 OAuth scope 或資料表欄位。清冊最多40筆且序列化 UTF-8 不超過8000 bytes（兩項限制取先達者），容量不足拒絕核發、不覆蓋既有資料；過期及原 grant 到期後的撤權記號於後續異動清理。實際 Apps Script 配額與多裝置併發仍待 TEST。

目前憑證到期後需由管理員重新配對；尚無自動續期、真正硬體綁定、裝置名稱管理、完整歷史稽核或站內管理介面。停用人員的既有讀寫守衛不變，重新啟用人員前應確認並撤銷其舊裝置。正式版仍需要長期登入策略，不能將 30 天重新配對視為已符合一次配對永久使用。不得在聊天或 GitHub 提供實際配對碼、token、私人設定。公司持有者先在原 TEST 用合成資料驗收，再決定正式部署；未啟用或變更真實 GAS。

## DP：正式核心角色接線及公司範圍（候選）
DO exact-head 6782f856497a CI #414 check/browser_smoke/build_pages 成功，尚未合併。DP 不再只做模擬：在 unified GAS 的個人配對模式上增加選配 WORKPULSE_ROLE_MODE=core-v1，並由持有者私下指定 WORKPULSE_COMPANY_ID=jie（dian 核心日誌/出勤拒絕）。未啟用角色模式時保留既有行為。已接線能力限 journal.read.self、journal.write.self、attendance.read.self、attendance.write.self；staff、journal-editor、attendance-editor、core-viewer 可複選，亦可明確授予這四個能力，寫入必須有對應讀取。此是正式第一階段的限制性子集，不是完整隔離候選角色目錄；不開放跨人、會計、主管、美工、dispatch 或保留 owner 功能。
 
持有者在 TEST 私下設定 WORKPULSE_CORE_ROLE_INPUT JSON（personId、roles、grants、expectedRevision、active），執行私人編輯器函式 wpSaveCoreRole_。首次 expectedRevision=0，後續使用回傳 revision；不接受不存在/停用人員、未知角色、非法直接授權、過期版本。角色記錄按公司資料庫 scope 和員工分開保存，每次正式 RPC 重新讀取，無跨請求快取。角色缺失、停用、損毀即拒絕；日誌 bootstrap 若無日誌讀權不回傳日誌；日誌及出勤寫入在既有 ScriptLock 內再次驗證。出勤跨期及 Excel 仍需既有獨立匯出授權，跨人操作/管理員 RPC 不放寬。前端 canWriteIds 仍是固定身分契約，尚未依能力隱藏入口；伺服器為安全邊界。未新增公開 RPC、schema 或 OAuth scope。
 
個人模式配對摘要及簽章加入公司 ID／控制表範圍，角色記錄 key 同範圍。此候選變更會令前一未部署候選的 personal token 失效；正式切換前先確定公司 ID、資料庫與秘密，不直接重用舊設定。簽章秘密輪替亦會使現有角色 key 不再可讀，須由持有者在停寫期間備份私有授權配置並重新核定，不得以回退至舊 scope 恢復授權。員工停用或重新啟用前在原鎖內撤銷其所有裝置及短效/待用配對，先撤權後名冊異動；跨 Properties/Sheets 非原子，失敗時保守停止，可能須重配對。不保證取消已開始的讀取。
 
新增完整 GAS/Sheets VM 真實 RPC 回歸：多角色、未授權資料、跨員工、角色撤除、權限依賴、過期設定、公司簽章隔離、停用再啟用及原 grant。語法檢查已完成主要 GAS 檔；最新 CI/實機待驗。管理員站內配對／角色 UI、長期登入自動續期、角色稽核完整歷史與跨人/其他功能接線仍未完成。現有 30 天到期後需重配對，未聲稱已解決長期登入。正式 GAS/真實資料未更動。

## DQ：正式站內身分權限與裝置控制（候選）
DP exact-head ee7e1d1e906a CI #423 已通過 check/browser_smoke/build_pages，未合併。DQ 於 unified GAS 新增一個 wpOwnerAccessAdmin RPC，固定 status/pair/revoke/role 四種操作與精確欄位，入口及私有異動守衛均驗證 active/effective 公司持有者，原員工憑證不授予管理權。更新公開 RPC 清冊與建置白名單；不加入舊 public/admin 包。站內產生配對碼只將明碼回傳給經雙驗證的持有者，不保存於 Script Properties 展示欄位、localStorage 或下載；只保存摘要與短效授權。舊私人編輯器流程保留。配對有效10分鐘，仍只允許單一待用碼。
 
正式前端既有系統設定→管理員控制台加入身分權限與裝置管理區，僅 unified owner 顯示，手動讀取清冊，選員工後可產生配對碼、複選核心角色與直接授權、儲存 revision、確認個別裝置撤權。明碼記憶體短暫顯示，切員工、離頁、背景、到期或手動隱藏清除；路由離開後晚到回應不採用。操作逾時不自動重送，重新讀取核對；隱藏明碼不等於取消已核發配對碼。UI 依現有正式控制台結構，非 preview 模擬介面，也未全面移植 preview 設計。
 
新增 GAS/Sheets VM owner-only 四操作、額外欄位、過期 revision、無明碼清冊與撤權測試，及前端暫態明碼/離頁回應測試。完整 CI 與實機尚待驗收；未改真實 GAS 設定或資料。尚需長期登入續期（目前30天重配對）、角色稽核歷史、前端能力導航、會計/主管/dispatch/artwork 正式接線、跨裝置實機驗收。未啟用 personal-v1/core-v1 時不會由介面自行切換模式。先驗收候選再由持有者更新原 TEST 三檔，後續才公開公司入口。

## DR：個人裝置長期登入續期（候選）
DQ exact-head 6cf92ddc310f CI #433 查得 check success、browser_smoke 進行中；尚未確認 DQ 完整驗收。DR 新增經清冊審查的 wpAccessRenew RPC，只接受 {action:'renew'} 與既有 token；個人配對模式限定，ScriptLock 內重驗簽章、同資料庫/裝置/員工、在職與 core-v1 角色資格。有效期不足或等於7天才更新，延至當下最多30天，距首次配對絕對上限365天；此安全上限為候選預設，不是使用者要求永久登入。已過期、撤權或停用不可續期。上一個 token 僅至自己的原到期時間有效，可重送取回同一續期結果，避免回應遺失直接鎖死；它仍是 bearer，不能宣稱抗憑證竊取或硬體綁定。更新後的清冊需由本版本讀取，回退較早候選需停寫、撤權和重配對，不可直接復原舊授權狀態。
 
正式前端在 startCloudAccess 初始 bootstrap 之前，若 status 宣告 renewable 且有效期進入7天，嘗試一次續期，驗證同員工/nonce、期限不倒退，拒絕已登出或新一輪啟動後的過時回應。相同裝置已寫入的較新憑證優先；失敗且原 token 有效時仍由正常 bootstrap 伺服器判斷權限，不自動重送業務寫入。裝置撤銷/員工停用錯誤接入既有鎖定流程。只在啟動或手動重新讀取登入流程時續期，不在已開啟分頁的業務寫入中換 token；長期不重開分頁、跨分頁同時登出/儲存的完整協調尚待實機驗收。仍可能因長期未使用、逾期、365天上限或管理員撤權需重新配對。舊 shared-code 模式不續期。
 
新增後端 VM 續期、重送同結果、原憑證到期、一年上限、撤權/停用、舊模式測試；前端測試期限/裝置/員工一致性和憑證傳遞。最新完整 CI、真實 GAS 裝置跨月驗收待確認。DR 僅完成登入生命週期第一階段，員工能力導航、角色稽核、日誌/出勤真實 Sheets 跨裝置驗收及其他部門接線尚待。未改現有公司設定或真實資料、未正式部署。

## DS：點石成金工作交代正式員工後端（候選）
DR exact-head 9bf7ac6f3210 CI #442 check success，browser_smoke failure at verify-artwork-release-boundary：DQ/DR 正式前端變更已使舊 IIFE SHA-256 基準失效。查閱 #442 建置記錄（原站 043ecbc5c711fb17317bbfcd7caf77270891e09d05b7255c9243d70cdbd31e7a；另有 preview build，不混用），明確更新固定基準，保留候選路徑/標記拒絕、Pages/GAS 同產物比對、隔離包清冊與人工門檻；新 CI 待驗，沒有跳過驗證。
 
DS 後端在 core-v1 的 dian 公司範圍新增 dispatch-viewer（dispatch.read）、dispatch-editor（dispatch.read+dispatch.write）及相應直接授權，寫入必須同時有讀取權限。沿用正式 Employees 作為員工配對身份，工作交代人員名冊仍是獨立業務名單，不能把工作單所列人名當登入或權限。公司持有者可用私人編輯器或已審查 wpOwnerAccessAdmin role 操作設定；站內角色選項尚未接入 dian。
 
新增 wpDispatchAccess 固定 read/history/roster/save 四操作及精確欄位；必須有 unified personal-v1/core-v1、dian 控制表 scope 的有效固定員工憑證、啟用名冊/角色及相應能力。讀取工作單及月份歷史與既有資料格式一致；名冊只回傳啟用工作人員。寫入共用既有單日快照、版本、requestId 重送、停寫檢查與 ScriptLock，鎖內重驗員工/角色，最近一次儲存者識別寫入同一 JSON last.actor，不存 token，不新增 schema；這不是完整歷次版本/稽核帳本。原 wpOwnerDispatch* 持有者雙驗證仍保留，名冊編輯及成員設定不開放員工；舊 Google 成員設定仍是 staged，不作員工授權。潔而樂的角色權限不授予工作交代，點石成金員工不能取得日誌/出勤資料。
 
新增真實 GAS/Sheets VM 回歸：無憑證、錯公司、偽造欄位、唯讀寫入拒絕、有效儲存/重送/日期歷史、衝突、角色即時撤除、舊 owner API 拒絕、最近儲存者與 token 隔離。主要 GAS 語法已檢查，完整 CI 尚待。此批刻意未變更正式前端，以便驗證已審查的 DR IIFE 基準；dian 員工 bootstrap 暫時明確拒絕直到專用前端及角色 UI 接線，不可視為部門已可用。下一批接入員工專用頁面、角色導航及控制台，驗收後才啟用公司正式部署。未修改真實 GAS/Sheets、未上線。

## DT-a：點石成金正式員工介面與公司角色接線（候選）
DS exact head a819a9dec9ff CI #449 check success，browser_smoke/build_pages 因後續提交取消，未完成驗收。DT-a 接續 DS，先補齊員工介面而非新增美工候選。dian 個人角色 bootstrap 只回傳本人名冊、公司與 dispatch.read/write 能力，日誌/專案/工作類型為空，未授予讀取則拒絕；jie 保留現有身份契約並提供角色能力 metadata（前端全面潔而樂能力導覽仍待整合）。員工端固定工作交代路由、其他公司入口停用、原工作交代讀取/月份歷史/存檔與人員名冊轉接 wpDispatchAccess，token 以獨立參數傳遞。唯讀頁僅日期查閱、歷史、已存工作單截圖，隱藏編輯/儲存；編輯可填寫、載入及儲存，名冊與成員管理仍為 owner-only。管理員控制台依正式公司顯示角色選項（dian viewer/editor），不使用舊 Google 成員候選作授權。登出清理 dispatch 狀態，明確提示未存或未確認內容；尚未提供 dispatch 離線草稿持久化。既有角色撤除後下一次 RPC 由伺服器拒絕，前端已載入的資料不保證即時清除。
 
新增 GAS/Sheets VM bootstrap 隔離測試、唯讀 markup/歷史存檔按鈕、公司角色選項及憑證傳遞測試。主要 JS 語法檢查通過，完整 CI 與真人驗收待確認。此次確實修改正式 IIFE，既有固定 SHA-256 基準預期需依新 exact-head CI 實際原站產物再次審查更新（不得採 preview hash、不得取消候選標記/清冊、Pages/GAS 一致性與人工門檻）；下一批先凍結前端確認新基準與驗收，再推進核心上線。DT 原美工正式整合順延，尚未操作真實 GAS、Sheets 或部署。

## DT-b：美工正式交易後端第一階段（候選）
DN–DT-a PR #124 exact head f1306dd4d85a，CI #466 544/544 tests、browser_smoke/build_pages success，squash main e8c78ccd3e8f40873ee0a731d25dc86f8ba403a6；main CI #467（49756623069）check/browser_smoke/build_pages/deploy success。Pages /preview/ 已發布；真實公司 GAS 未更新。DT-b 另開 feat/workpulse-core-artwork，不修改正式前端及其已審查的 IIFE SHA-256。

沿用既有 createArtworkService 交易/庫存流水核心，僅正式 unified Code.gs 透過窄匯出 production-server.js 建置 WorkPulseOperations（交易及容量函式，不含候選帳號授權、lab/preview 入口或種子）。新增一個精確 action schema 的 wpDesignAccess：status/read/execute。持有者 active/effective 雙驗證，員工須 personal-v1/core-v1/jie、固定名冊、有效裝置及 design.read/write 角色；staff 原四項能力不變，不自動授予美工；design-viewer/editor 與直接能力授權新增，寫入須讀取。點石成金禁止。角色設定先可由已審查 owner role RPC 處理，站內角色選項尚未新增。
 
預設服務及寫入皆停用。TEST 持有者私下設定 WORKPULSE_COMPANY_ID=jie、WORKPULSE_DESIGN_SHEET_ID（獨立私人工作簿）、WORKPULSE_DESIGN_GENERATION（16–80字元資料世代），經核對後顯式啟用 WORKPULSE_DESIGN_ENABLED=true，保持 WORKPULSE_DESIGN_WRITES_ENABLED 非 true。只允許單一 DesignEvents 分頁與一欄；第1列標記由私人編輯器 wpDesignHeader_ 回傳，持有者可用除錯器檢視後放入 A1。此標記綁定控制表、工作簿及世代；不自動建表、寫標頭、搬移種子或修改真實資源。拒絕控制表、月檔、非持有者私人檔案、錯誤標記。status 回傳 actor-specific scope 及寫入能力，不暴露工作簿 ID；scope 不是授權憑證。確認獨立 TEST 無資料後才可手動開寫入開關。不得提供真實 ID 或憑證到 GitHub/聊天。
 
正式交易採原服務的鎖內重驗、全流水重播、單一事件一格 JSON、requestId 去重、全域及案件 revision、入出庫守恆與容量上限（1000事件/200萬字元）。資料與伺服器 actor/time 同事件，拒絕前端偽造；追加前檢查停寫、私有資料範圍及讀取時列數。所有新寫入需 design.write 且全域開寫；關閉寫入後也不允許 execute 重送，應讀取核對，未知結果不能宣稱未提交。不依賴多表原子交易，但仍不能保證阻止持有者直接在 Sheets 編輯造成競爭。正式備份/復原、歸檔與超量後運作仍待接線，不能以既有隔離候選包代替實機驗收。
 
新增 GAS/Sheets VM 與真實交易核心整合回歸：未啟用、錯誤範圍、私有工作簿/世代、角色最小權限、跨員工 scope、入出庫超發、版本衝突、重送、停寫、actor/token 隔離。主要 GAS 語法檢查通過，完整 CI 待驗。正式六頁介面、員工能力導航、管理員角色選項、美工備份復原與真實 TEST 仍未完成。未更動公司真實資料、未啟用服務、未正式 GAS 部署。

## DT-c1：美工正式六頁查閱與角色控制（候選）
DT-b exact head 93bc741c35b9 CI #468（49760579685）544 tests pass / 1 fail，唯一失敗為 tests/artwork-preview.test.mjs 原正規式禁止任何 features/artwork 引用。改為正式 production-server.js / production-ui.js 精確入口白名單，仍拒絕候選/展示/隔離 API，未取消發布邊界。DT-c1 新增 production-ui.js，非直接嵌入展示頁或複製模擬資料；統一網站 design 路由，僅已確認 owner 或 jie 固定員工 design.read 角色可見，dian 員工與本機展示不能進入。管理員在現有身分權限設定可勾選 design-viewer/editor 和直接能力，其他公司選項不混用。owner 即使尚未設定美工資料庫也可見入口，但 status/read 拒絕未啟用或錯誤公司的正式操作。
 
六分頁（總覽、案件進度、製作項目庫、印刷、庫存、需求統計）先以正式資料查閱版接線。手動讀取經 cloudCall wpDesignAccess status→read 核對 company/actor scope，固定憑證由既有獨立參數傳遞；畫面不讀種子、無假數值、不寫 localStorage、不保存登入憑證。以已確認的流水重播庫存，需求統計按 SKU/單位分開，採累計數值；庫存近期明細顯示最近100筆，尚無完整日期篩選與分頁。所有文字轉義；離頁、重新登入、登出、重新讀取失敗時清除資料，generation 防晚到回應復活。既有潔而樂全面能力導覽及新版視覺尚待整合，已載入資料不保證角色在其他裝置撤銷時即時清除。
 
刻意不開啟正式交易表單：即使後端 design.write 已授權，UI 仍明確標示交易操作未開放，避免在正式待確認交易復原、跨分頁、登出/重啟流程未完成前送出真實入出庫。下階段須接入安全待確認命令、同 requestId 重送與核對、版本衝突及實際寫入 UI，不直接沿用隔離 lab 的本機明碼持久化策略。正式六頁不是完整原 preview 視覺移植。
 
新增實際路由政策、正式 UI 六頁/庫存重播、錯 scope、撤權讀取失敗/離頁晚到回應、角色選項與 token routing 測試；直接檢查 compact-history/dispatch-history source transforms 可解析、空正式資料讀取/六頁及跨公司拒絕。完整新 CI 尚待。正式前端 IIFE 已改，需下一輪凍結前端並從 exact-head CI 的原站 Pages/GAS 一致性紀錄更新固定 digest（不得用 preview digest 或弱化其他檢查）。未更動實機工作簿或 GAS 部署。

## DT-c2a：正式美工交易待確認與復原後端（候選）
DT-c1 exact head cb26df2e6335591304d3c5dc52a1421e91b4081d，CI #478（49762227865）549/549 tests、Pages/unified GAS 前端 IIFE 一致；browser_smoke 在舊固定基準拒絕新版 IIFE。從 check 的 Verified identical 與多次原站 build log 審閱 db02c303820c2f069f95480b30b7a24587d1884995259bce1e783fffb1c17c8a 更新固定基準，保留其他候選隔離及發布門檻。本批正式前端不變。
 
正式 wpDesignAccess 交易改成 server-staged protocol，舊直接 execute(input) 不再接受。status/read 保留；prepare {action,companyId,scope,input} 先在既有 ScriptLock 內核對讀寫角色、公司與資料庫、原 requestId/版本及命令格式，將一筆待確認原命令保存於私有 Script Properties。每個 actor+資料世代一筆（同員工不同配對裝置共用），單筆 UTF-8 7000 bytes 上限，無瀏覽器本機保存或 token。相同 prepare 可返回原 intentId；不同命令須先處理待確認項目。prepare 不追加庫存事件，不保證命令業務有效，正式提交才做完整業務驗證。
 
pending {action,companyId,scope} 由讀權限核對同 actor 的待確認命令及 receipt（committed/uncommitted、revision、committedRevision），不送出交易。execute {action,companyId,scope,intentId} 只提交已存命令，禁止替換內容，原鎖內重驗授權、版本、停寫、流水與原 requestId。原交易已寫入但回應遺失時仍保留待確認命令，可讀 receipt，或在寫權限及開關仍有效時原樣重送。resolve {action,companyId,scope,intentId,requestId,decision} 需明確 ack-committed 或 discard-uncommitted，原鎖內重新檢查真實流水，結果不符拒絕；清除後舊 execute/resolve 不可執行，即使重新準備相同原命令也會取得新 intentId。此為單一 actor 的待確認控制，不會為跨 actor 鎖住整個公司直到人工確認；兩人以同 revision 準備時，後提交者仍會被版本衝突拒絕。uncommitted 是當下鎖內查核結果，不代表之後不會提交，須成功 resolve 才取消既有 intent。停用寫入或撤除 write 但仍有 read 可查核及 resolve，不可提交；完全撤除 read 無法查看，管理員代查/移轉未完成，須保留原資料庫及私有日誌供日後核對。
 
新增 service.inspect 只讀查核 exact canonical command 與 actor，不新增事件；原帳本 requestId 去重仍保留。GAS/Sheets VM 測試涵蓋 prepare 重送、未準備 execute 拒絕、追加後 flush 回應失敗、讀回 committed、同一交易重送、關閉寫入仍可查核、錯誤 resolve、放棄及新 intent 世代、跨 actor 版本衝突、write 角色撤除後 read/resolve。尚待完整 CI。Script Properties 有總容量/配額，失敗保守拒絕，沒有自動清理、跨資料世代搬移、永久稽核或備份；不要手動刪除未核對待確認紀錄。前端六頁仍唯讀，下階段接 pending/prepare/execute/resolve 操作及表單、再做實機 Google GAS 驗收。未更新真實公司部署或資料。

## DT-c2b：正式美工交易操作介面（候選）
DT-c2a exact head db955a198b2c4b7a78792261bdfa2377ff55e731，CI #487（49763757235）check 因 tests/monthly.test.mjs 的重複 const q 宣告 SyntaxError 失敗，其餘關卡未執行；修正測試名稱並語法檢查。DT-c2b 延續 #125，正式 production-ui.js 保留六頁，讀取 status→pending→read，檢查同 actor scope、確認版本及 receipt。只有正式已確認寫入能力、無 pending 且非忙碌才出現操作表單。新增店家、案件、工作新增/完成切換/移除、製作項目、品項、印刷批次/實印量、入庫、出庫及退回；欄位及外鍵依確認資料選取，後端仍為最終業務驗證。沒有新增案件/模板更名、任務排序、期初/報廢/調整操作 UI；非完整 preview 視覺移植。
 
表單只 prepare 保存 server pending，無自動 execute。待確認區顯示中文摘要及可展開原始命令，獨立確認提交或 resolve；execute 只送 server intentId；返回成功仍須讀回 receipt 並明確確認入帳，不因錯誤字串猜測結果。失敗清除本頁確認快照與寫入入口，要求重新讀取；重新開頁/登入/換裝置靠原 server pending 復原，無瀏覽器業務資料持久化。generation 防晚到回應，scope 變更拒絕同一操作，提交前確認當前資料版本與原命令相符，後端同鎖再查。跨分頁競爭、取消、降權處理由 DT-c2a 後端；無 read 時需管理員另行核對（代查尚未建置）。路由離開不會取消已送出的 RPC，保留 server intent。未送出的表單內容不做離線草稿保存；操作前仍需先確認資料與權限。
 
更新 regression，直接用現行 JS 與輕量斷言執行五個 UI 測試（唯讀、六頁、錯 scope/晚到、回應遺失後重新開啟及降權確認、版本過期禁止提交），均通過；兩個 preview source transform 亦通過語法解析。此不是完整 Node/Chrome CI。正式 IIFE 再次變更，下一批先凍結前端，依 exact-head 原站 Pages/GAS 同產物 digest 審查更新基準，保留所有隔離檢查；服務仍預設停用，未更新實際 GAS 或公司資料，未合併。備份/完整稽核/歸檔與實機測試尚待。
