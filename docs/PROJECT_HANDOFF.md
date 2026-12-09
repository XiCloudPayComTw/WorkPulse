# WorkPulse — 開發交接與批次紀錄

## 目前唯一有效的接手入口｜2026-12-08

> 以下是現行 TEST、手動發布與固定人員模式的進度及待辦，優先於本文件下方歷史紀錄與舊版架構說明。歷史段落完整保留，不能把其中過時的規則、未合併狀態或待辦當作現況。接手時仍須重新查最新 main、PR、CI 及使用者實際環境。

### 0. 最新需求（優先於下方歷史方案 A）

2026-12-09 #89 已於14:24合併 main 8f0a99c，修正PR CI #48242554766 / main CI #48243461242 成功，301/301、60/60、300切頁、20次水紋、兩張64px Logo解碼通過；PR桌/手機切頁p95 39/50ms，GC後增量491336/368776 bytes，DOM/listener增量0，水紋frame p95 16.7ms、peak1/remaining0。v0.37.1 [桌機工作台與統計分析](DASHBOARD_UI_V0371.md) 候選，Issue #90：桌機本月個人摘要四卡置頂，快速操作次之，最近工作及完成概況雙區，圓環顯示實際完成率、分類色條，統計篩選、四卡、表格/匯出工具列白底鮮色統一。每日投入趨勢用既有授權byDay最新20個有紀錄日、零起點垂直柱及可展開逐日數值表；無假資料/無改統計公式、權限、篩選、分頁、匯出或資料。React/Legacy一致，原手機快速操作保留、暫不做新版響應式同步；圖表200/220ms一次性transform/opacity及reduced-motion守衛，無新增套件/事件/計時器/RAF。新增純規則（20日/0值/不改來源）及桌機摘要順序、直條/數值表/四卡Chrome斷言，原60組/300切頁/20水紋與GAS三檔維持；針對性JS模擬及cooked probe語法通過，JSX/Vite及完整CI待確認。下一批出勤表、年度行事曆視覺；其後日誌/歷史、設定/點石成金、細部動態，使用者確認桌機UI後才同步響應式。原薪資HTML、日別計薪、特休遞延、正式員工授權及實機驗收全保留待辦。不自動Merge/部署、不修改正式資料。

2026-12-09 #89 首輪 CI #48240688127：301/301 程式、GAS/Pages 同包驗證通過，實時300次切頁/12次可見性循環及20次水紋通過，桌/手機route p95均34ms；heap GC後增量491748/370072 bytes、DOM/listener增量0，水紋peak1/remaining0、frame p95 16.8ms（headless RAF間隔非實機FPS）。36組窄版通過，overview@1024 虛擬時間探針未輸出完成標記，build_pages/deploy跳過。初步定位新加入的非同步圖像decode/WAAPI finish在virtual-time探針中的相容問題（尚無原始例外，待重跑確認）。將解碼及自然尺寸驗證移到真時鐘CDP，保留原20次真時鐘水紋完成與清理檢查；虛擬時間保留兩個內嵌Logo、32px展示尺寸、白底、頂部導覽及既有所有版面與功能斷言。新增探針錯誤輸出，無降低既有門檻。兩份WebP RIFF/chunk長度檢查一致，尚待Chrome實際解碼。完整CI重新驗證，未Merge/部署。

2026-12-09 #87 已合併 main e4be7ca，PR CI #48228765138 / main CI #48233767282 成功。依使用者最高優先新需求，v0.37.0 [桌機 UI 重構](DESKTOP_UI_V0370.md) 候選，Issue #88。白底、鮮豔藍與珊瑚紅品牌、柔和對比、翡翠綠/琥珀/紫點綴，參考圖4/5。左側只留公司與收合，兩個使用者Logo原圖縮至64px WebP內嵌、無外部請求，第三家公司未啟用；主內容上方橫排既有功能，React/Legacy同一導覽宿主、原權限/路由不變。桌機共用卡片、按鈕、表單、文字/色票基礎更新；<=900px原手機版保留，暫不做新視覺響應式同步。桌機輕微點擊水紋240ms/切頁淡入150ms、按鈕/焦點/摺疊微動畫，最多一個水紋及一個入口動畫，無新增計時器/RAF循環，離頁/隱藏取消、鍵盤及reduced motion不做水紋、截圖模式無干擾。這批不是全站各細部元件動畫全部完成；後續逐頁視覺重構與動態統一、待使用者確認再同步響應式。每批維持60組Chrome回歸與300次生命週期/CDP速度和記憶體監測，新增20次桌機點擊真時鐘frame interval診斷（非GPU/真實裝置FPS）、logo解碼/白底/功能列/收合驗證。2/2動畫純測試模擬及語法檢查通過，完整CI與實際視覺仍待。原薪資HTML（先前預定v0.37.0）、日別計薪、特休遞延、點石成金正式員工入口/資料權限全部保留待辦、版號後移；不自動Merge/部署，不改正式資料或RPC。

2026-12-09 #85 已於11:56合併 main 32599d5，PR CI #48224223908 / main CI #48224611878 成功。v0.36.9 [點石成金個人帳號與成員權限](DISPATCH_MEMBERS_V0369.md) 候選，Issue #86：主資料持有者在點石成金工作交代頁按需讀取獨立成員設定，將既有專屬人員ID綁定精確公司網域Google個人帳號（不含持有者帳號），預定viewer/editor/disabled，唯一email、名單停用即資格失效、獨立Meta company:dian:members:v1 JSON、lock/revision/最近請求重送及停寫、異常拒絕覆寫。名單操作後成員設定快照清除；離頁/權限失效清除、不自動查詢。unified存取閘道新增按需個人身分檢查：伺服器驗證effective為持有者、active為精確網域帳號及有效名單/綁定；不採信前端email/role或共用碼，不回傳姓名/email/ID/token/業務資料。檢查只回傳自己預定資格，不改登入狀態、不授予任何非owner資料RPC、不自動登入。需真實GAS部署確認active email可用與個人隔離；空白或未授權失敗關閉。原共用存取碼、原公司出勤/薪資/人員/權限不變；第三家公司未啟用。本批新增GAS mock回歸與前端2/2組純規則模擬、JS語法通過，完整CI待確認。下一批在獨立成員入口及伺服器逐次授權（view/edit分權、撤權、跨公司與原RPC拒絕、真實部署驗收）完成前不得開放員工操作；日別計薪、HTML四分頁、特休遞延等待辦保留。未自動Merge/部署。

2026-12-09 #83 已於11:35合併 main 139d1dc，PR CI #48221114222 / main CI #48222043763 成功。v0.36.8 [點石成金工作單留存](DISPATCH_STORAGE_V0368.md) 候選，Issue #84：本批採每日一張（公司+日期唯一），工作交代頁新增儲存、指定日期讀取、所選月份歷史摘要/載入；保留逐項人員文字快照與截圖模式，雲端未儲存草稿明示。讀取前確認未儲存內容，不自動刪除雲端紀錄，日期變更不繼承其他日期revision；存檔後確認回應版本/內容，錯誤保留草稿及最近原請求可重送，讀寫中阻擋跨公司/表單操作。新增primary-owner/companyId=dian RPC，獨立Meta company:dian:brief:v1:日期 JSON 單格保存、lock、revision、最近請求digest及時間、重複日期/壞資料拒絕覆寫、維護停寫。上限30項，地點300字/工作500字/人員200字/備註1000字及單格45000字元。單次月份查詢最多31張摘要；目前掃描既有Meta，長期成長需另評估索引/獨立儲存。最新版本留存不是每次修改的不可變歷史；人員為文字快照尚未實作ID關聯，尚不支援同日多工地多單/刪除。未改原Employees/登入/出勤/薪資，未開放一般員工跨公司，既有備份/真實GAS及手機待驗收。前端2/2純規則、針對性伺服器模擬、JS語法通過，完整CI待確認。下一批正式成員與個人登入權限設計，原日別計薪、HTML四分頁、特休遞延仍保留。未自動Merge/部署。

2026-12-09 #81 已於11:18合併 main 669ad44，PR CI #48219317399 / main CI #48219906383 成功。v0.36.7 [點石成金專屬人員名單](DISPATCH_ROSTER_V0367.md) 候選，Issue #82：管理員在點石成金工作交代頁按需讀取獨立人員名單、新增/編輯/停用（穩定ID，最多100人），每項工作可從使用中名單逐一加入多人並保留手動輸入，避免重複；截圖仍只顯示工作單。新增 primary-owner 雙身分及明確 companyId=dian 的伺服器 RPC，使用獨立 Meta company:dian:roster:v1 JSON 單格保存名單/revision/最後一次request fingerprint，lock、版本衝突、相同最近請求重送、異常/重複資料拒絕覆寫、維護停寫守衛；原Employees及共用存取碼登入名冊不變，未授權公司及一般員工不可存取。名單僅指派用途，不等於登入成員授權，不聲稱完整多租戶資料隔離；最後一次修改時間與請求保留，非完整不可變歷史稽核。未改既有出勤/薪資/RPC授權，工作單仍只在分頁記憶體、未實作正式留存；切換或失去授權清除名單快照，不自動請求。新增伺服器GAS mock與前端兩組測試；針對性模擬及語法通過，完整CI、真實GAS/備份及手機尚待。下一批獨立工作單持久化/核對，正式員工登入與跨公司成員權限須先有可驗證個人身分，不用原共用碼冒認。原薪資HTML四分頁、日別計薪、特休遞延與實機驗收保留。未自動Merge/部署。

2026-12-09 #81 首輪 CI #48219120956：289項288通過、1失敗（結構測試要求存取閘道前三個既有清理動作的順序）。已保留原清理順序，於後方清除工作單，並擴充結構斷言確認clearDispatch；不移除舊測試。另無草稿首次進入工作交代時重新取得當日、桌機欄頭對齊。語法與相關結構斷言通過；完整CI仍待。

2026-12-09 #80 已於10:53合併 main b114ce7，PR CI #48212189128 / main CI #48216612336 成功。v0.36.6 [點石成金今日工作交代](DAILY_BRIEF_V0366.md) 候選，沿用 Issue #79：獨立工作單包含日期、星期自動連動、全天/上午半天/下午半天、地點、逐項工作內容與對應人員、備註；可新增、移除工作，至少一項，必要欄位驗證。截圖模式隱藏公司/功能導覽、頁首及底部導覽，工作單內無操作控制，返回編輯與超出一頁提示在單外；窄版自然換行、長內容不截斷。輸入轉義、無新RPC、不讀原公司人員，維持owner/local預覽守衛；資料只在本分頁記憶體、切回原公司保留草稿但不共享，重整/關閉遺失，未儲存離頁提示，失去權限/存取閘道清除。不是已完成雲端保存、正式多公司成員授權或資料隔離。新增3組純功能測試，模擬3/3及語法檢查通過；新增原Chromium overview回歸涵蓋日期/多項/驗證/截圖/返回/切換，完整CI與實機尚待。不自動Merge/部署。下一批須確認多公司正式成員權限及儲存方案；原日別計薪、離線HTML四分頁、遞延帳本、實機驗收保留。

2026-12-09 #80 初輪 CI #48211944663：286項中280通過、6失敗。5項啟動/雲端重試測試使用只有innerHTML的Legacy DOM替身，新增syncCompanySelectors錯誤要求root.querySelectorAll；改Legacy直接輸出完整工作區class與選單，不重複查DOM，React保留原地sync。另1項結構測試匹配舊導覽語法，改精確斷言新workspaceMenu包裝原policy、owner守衛及Legacy class；不移除原啟動/權限/回歸。JS語法及該結構斷言通過，完整CI待確認。

2026-12-09 #77 已於09:52合併 main 6580998，PR CI #48197603510 / main CI #48208430236 成功；Issue #76 已補合併紀錄、實機驗收未確認故保留開啟。使用者新需求：三子公司第一層工作區、不同公司功能、側欄可收合、點石成金早晨一頁式工作交代（日/星期/全天半天/地點/每項內容對應人員/備註），手機及截圖優先。v0.36.5 [多公司工作區](COMPANY_WORKSPACES_V0365.md) 候選，Issue #78；本批新增桌機雙層導覽、窄桌機上下排列、側欄整體收合/展開不重建頁面、手機公司摺疊選單，既有潔而樂功能保持；點石成金獨立非資料預覽路由 dispatch，僅本機或已驗證owner管理員可進入，第三家公司未命名禁用。預覽不掛原人員/出勤/薪資、既有RPC與資料不變，未完成真正多租戶權限及儲存，不可當成正式公司資料隔離。跨公司阻擋未儲存草稿與同步中狀態；原hash及React shell保留。導覽純規則4/4模擬、JS語法通過；新增原browser smoke的overview收合/切換/返回回歸，完整CI尚待。下一批 Issue #79 v0.36.6 點石成金今日工作交代，先獨立無雲端資料工作單與截圖模式；正式多人共享/存檔/公司成員權限另設計。日別計薪引擎、離線HTML四分頁、遞延帳本與實機驗收保留，暫後移，不自動Merge/部署。

2026-12-09 #75 已合併 main e1c6363，PR CI #48032862823 / main CI #48196602656 成功。依使用者新規則：每版主要功能建立 GitHub Issue（標題版本＋大項、內文目標/驗收），細項、修正、測試、PR/CI 及限制寫在同 Issue 回應，不另開碎小 Issue；PR 引用 Issue，不自動關閉，合併及必要驗收確認再關閉。v0.36.4 [年度行事曆分色](HOLIDAY_CALENDAR_V0364.md) 候選，追蹤 Issue #76：依人事總處2026/2027辦公日曆及連假附表建立靜態版控參考，春節暖紅、其他連假藍、單日橘、已登記特休綠，標籤保留出勤狀態與草稿/待核對，跨月及2027年底跨年補假，未載入年度明示；僅視覺提示，不改日別、班表、薪資公式、資料或權限。行事曆純測試7/7模擬通過、UI語法通過；完整CI、真實桌手機視覺仍待。既有三檔、PWA、生命週期保留，不自動Merge/部署。下一批日別與假別計薪引擎、離線HTML四分頁；遞延帳本仍待。

2026-12-08 #74 已合併 main d4084a8，PR CI #48021128375 / main CI #48031164932 成功。v0.36.3 [跨月特休使用量與本期額度核對](ANNUAL_LEAVE_USAGE_V0363.md) 候選：管理員系統設定→使用者→編輯的獨立唯讀查詢，owner-only RPC、指定一人及版本、最多366天，讀既有分月Attendance，不另存扣抵計數器、不改出勤或薪資；有效特休分鐘數及日期逐筆列出，重查反映修改。缺月份、異常日別/時數、重複同日、資料未核對或超額時不顯示餘額。僅完整歷史、一般全時每日8h及無遞延/調整均由管理員明確確認時顯示本期參考剩餘（不是永久帳本或核准），不自動清零或扣薪。前期未休、遞延協議、未休工資、部分工時與歷史補登仍待建立完整帳本；不宣稱已實作自動遞延。讀取取消/換人/離頁/改草稿清除快照；不擴張原員工、會計匯出權限、不新增背景程序。純特休6/6模擬通過、JS語法檢查通過，新增GAS mock跨月、改寫、權限及版本回歸尚待完整CI。真實GAS/備份/手機/長時間soak/Excel/HTML驗收未完成。不自動Merge/部署。

2026-12-08 #73 已合併 main 9d08e71，PR CI #48018261535 / main CI #48018765623 全數成功。v0.36.2 [到職日與特休全薪](EMPLOYMENT_ANNUAL_PAY_V0362.md) 候選：使用者確認請假下拉特休須不扣薪。沿用 annual 假別，React/legacy 提示依法工資照給；Excel備援逐筆特休僅待核或全薪，公式防貼上不給薪選項被判已核對，仍不自動修改人工核定金額。管理員人員同頁新增到職日與連續一般全時週年制確認，既有 Meta employment:v1:<ID> JSON（不新增固定欄、不改 schema 4），沿用 owner save revision/requestId/lock/audit，舊客戶省略則保留，重複/壞資料拒絕覆寫，名單一批讀取、舊後端禁填、儲存回應核對；只owner roster回傳，普通出勤RPC不新增欄。名單顯示法定本期及期間、非餘額。新增GAS mock及XLSX回歸，純特休5/5與JS語法檢查通過；完整CI、真實Sheets多次寫入失敗復原與備份驗收仍待。未實作跨月使用/遞延/餘額、時薪特休薪資及HTML計薪；下一批連動帳本與日曆、完整日別引擎；禁止自動Merge/部署。

2026-12-08 #72 已合併 main 460868c，PR CI #48015427400 / main CI #48016674222 成功。使用者正式確認離線單檔 HTML 為主要薪資核算，保留 Excel 備援、PDF 定稿；同一檔四分頁（試算總覽、出勤明細、計算依據、員工通知單），所有計算項目、公式、代入數字、各階段結果與年度法規完整可追溯，不因橫式一頁刪減內容；員工通知單是乾淨的橫式單頁截圖／發薪通知，不包含會計控制項與其他員工資料。詳細清單採分頁；必要明細不可截斷。v0.36.1 [特休法定年資核心](ANNUAL_LEAVE_CORE_V0361.md) 候選：純函式及4組邊界測試（實際JS模擬執行4/4通過），連續一般全時週年制明確確認才輸出本期法定額度、期間及下一核給日，未設定/無效/未到職/法規跨期/月底與閏日不明確返回待核對，已用/剩餘一律null；不假裝完整帳本。到職日管理員UI、雲端儲存、跨月使用/遞延/未休工資未實作，須另批非破壞資料相容與owner-only/稽核/備份回歸；HTML、日曆及日別計薪尚未實作。原資料、權限、GAS三檔、PWA、生命週期不變。新CI待確認，不自動Merge/部署。

2026-12-08 使用者新需求（優先）：(1) Excel 四頁版面不佳，討論單檔離線 HTML 橫式一頁核薪、PDF 定稿、Excel 選用備份；暫不取消 Excel，薪資不得回寫網站/Sheets。 (2) 系統設定→人員同一編輯畫面新增管理員可設定到職日，依勞基法38條算特休，建議週年制，曆年制須約定；缺日期不推定0，歷史已用/遞延/未休工資及部分工時另核，需相容資料欄位、owner-only RPC、revision/稽核/備份復原及權限回歸。 (3) 日別加班公式分一般日、休息日、國定假日/特休出勤、例假緊急例外；年度官方日曆版控，春節、其他國定連假、單日國定假日、員工特休分色及文字，不把政府行事曆/週末自動當個人計薪日別、不改歷史日別、不推定未登記缺勤。詳見 [新需求與驗收規格](PAYROLL_LEAVE_CALENDAR_NEXT.md)。#72 CI #48012334165 272/273通過，唯一失敗是舊發布測試只允許 deploy.yml；限定允許新增 lifecycle-soak.yml，驗證手動、唯讀、固定命令、無部署/排程；保留禁止其他流程與遠端GAS部署限制。以實際來源和git清單模擬驗證2/2通過。完整CI待確認，不自動Merge/部署；新功能尚未實作，先完成#72再分批開發。

2026-12-08 #71 已合併 main 98e47c5，PR CI #47996309657 / main CI #48009796385 成功。v0.36.0 [長時間生命週期壓測](LIFECYCLE_SOAK_V0360.md) 候選：保留原300次/12次visibility及所有門檻；新增手動獨立 soak 3,000次切頁/120次合成visibility，桌機手機各15分鐘閒置（5分鐘3次取樣），同頁同profile、真實CDP、獨立artifact；新增逐checkpoint shell寫入斷言、前後段及idle GC Heap趨勢，僅記錄不宣稱零leak。測試環境不接觸公司資料、不新增應用背景工作、不改頁面/權限/資料/GAS/PWA，CI與真實手機/GAS/桌面Excel驗收分開。原始純metrics 6/6 通過、runner語法檢查通過；完整CI及soak實測未取得。不自動Merge/部署或啟動長時間工作。

2026-12-08 #70 已合併 main c2e8ef0，PR CI #47992277083 / main CI #47995356031 全數成功。v0.35.2 [薪制防混用及請假核對](PAYROLL_WAGE_REVIEW_V0352.md) 候選：第一頁 B6 月薪/E5 時薪分欄，僅啟用薪制填正數且另一欄空白才產生 E6 換算時薪，兩欄同時填寫停止參考試算；第四頁顯示有效選定工資。第三頁保留逐日已登記假別、時數、狀態及會計給薪方式下拉，第四頁顯示核對進度；不推定未登記缺勤、不以假別自動扣薪、不把核對選項直接轉成扣項。新查勞動部就保獨立級距修法預計2027生效，正式新級距及施行日尚待核對，暫停2027就保估算，2026不變；保留2027勞保與原健保限制。原四頁、權限、資料、GAS、PWA、生命週期不變。原始模組及 byte shim 22/22 薪資測試通過；完整CI、桌面Excel重算及實際核薪待驗。不自動Merge/部署。

2026-12-08 #69 已合併 main 3a56043，PR CI #47981600702 / main CI #47991189416 全數成功。v0.35.1 [Excel 級距選擇與薪資核對](PAYROLL_RECONCILIATION_V0351.md) 候選：依完整曆月年度、確認月薪資總額及一般投保條件，第一頁顯示第三頁計算的鄰近5級；第三頁保留實際申報級距空白，新增同工作表完整有效級距下拉（非任選，無2027健保表不提供）。第一頁整月月薪參考及有效一般工作日正常工時；第四頁正常工時、三項核定應發合計，維持七扣項與實領守衛。非整月不直接以月薪當實際本薪，假別/給薪/跨期/特殊工時人工核定，未登記不推定缺勤。原4頁、匯出權限、資料、GAS、PWA、生命週期不變。原始模組及 byte shim 21/21 薪資測試通過；完整CI與桌面Excel重算/單頁截圖仍待確認。不自動Merge/部署。

2026-12-08 #69 首次 CI #47956776119 在 check 的4項 XLSX 匯出測試失敗（Excel 公式格式無效），browser_smoke/build_pages/deploy 跳過。原因新增比較運算符與既有 OOXML writer 禁止角括號規則不相容；保留 writer、不鬆綁公式安全檢查，改用 SIGN/NOT 等價條件（眷口0–3、正數薪資、七項非負扣款及實領非負），同步更新精確斷言。新增5種期間的實際XLSX ZIP封裝測試，核對四頁、空白核定值、公式與不支援年度。以取得的原始模組及 byte shim 重跑薪資測試 18/18 通過；完整 Node CI、Chrome、桌面 Excel 重算尚待確認。維持原權限、資料、GAS、生命週期及不自動Merge/部署。

2026-12-08 #68 已合併 main e960adb，PR CI #47954641572 / main CI #47955468266 全數成功。v0.35.0 [Excel 勞健保及扣項](PAYROLL_DEDUCTIONS_V0350.md) 候選：第三頁依完整曆月年度、一般全月適用條件及實際申報級距計算參考勞保/就保、2026健保；2027勞保新級距與12%普通事故率（就保另1%），2027健保未取得完整官方表不沿用。會計七項核定扣款皆必填（無則0），第四頁逐項連結、實領須完整非負且應發不小於扣款。保留四頁、出勤/權限/資料/三檔/生命週期原規則，不在網站輸入或儲存薪資。新 CI 待確認；桌面 Excel 實際重算、真實GAS/手機及長時間驗收仍未完成；不自動Merge/部署。

2026-12-08 #68 CI #47795562671：check、GAS mock、IndexedDB/Web Locks、PWA 與300次CDP通過；60組響應式測試於 overview@320 未產生結果。已重現日期 regex 在 template literal 轉成 inline JS 時失去跳脫造成語法錯誤，修正為不需跳脫的字元類別，新增 npm test 探針編譯/日期格式回歸及瀏覽器執行前編譯檢查，所有原斷言、尺寸與門檻保留。桌機 GC Heap 2756092→3284204 (+528112 B)，手機2612484→2969240 (+356756 B)，DOM/監聽器/文件零增量、切頁 median/p95 33/33ms、max34ms，bundle 521034/gzip161790；桌機負載順序已變，不宣稱加速或零 leak。修正版完整 CI 待確認，先修復 #68 並由使用者手動合併，再開下一功能批；勞健保/扣項與 Excel、真實GAS/手機及長時間驗收仍待辦。不自動Merge/部署。

2026-12-07 #67 已合併 main 6911b98、PR CI #47767086065 / main CI #47793025453 全數成功（262項、日誌幾何/響應式、300次CDP）。使用者提供首頁及日期截圖，要求移除宣傳式 hero、大型展示版警示，工作總覽與統計整合，同一頁首保留當前使用者與年月日、不斷行。v0.34.4 [工作台整合](WORKSPACE_V0344.md) 候選：唯一頂層工作台；桌機管理員/本機「我的工作」「統計分析」分頁，保留 overview/insights hash 與原後端權限，guest/手機不開放報表；精簡快速操作及個人摘要，移除 hero/示範大卡，展示版小字未同步、移轉工具移到頁尾；日期單行 time、完整姓名可截斷，窄版保留日期與人員。保留草稿/報表離頁取消與 root 清理，新增分頁、日期幾何及權限回歸；300次壓測仍保留，桌機順序因入口整合調整，不直接宣稱同負載效能改善。新版CI待確認。下一階段依實際UI回報及CI處理，再進入勞健保/扣項與 Excel 驗收，真實GAS/手機/長時間heap仍待辦。不自動Merge/部署。

2026-12-07 使用者提供實際日誌截圖：日期與人員控制項不齊、主要工作填寫不直觀。接續開啟的 #67 v0.34.3，同批改為三階段「確認填寫對象→記錄當日工作→每日補充」，日期星期移入標籤列，46px 同高、同列對齊、窄版堆疊；工作類型/專案並排、內容欄突出、儲存明示草稿非正式紀錄，摘要次要；React/legacy 及原儲存、固定人員、資料結構不變。新增10尺寸日誌幾何/操作順序測試。第一輪 #47766284479 300次CDP壓測通過，但320px shell 測試錯把手機底部選單當桌機 dropdown；修正依 viewport 驗證真實選單，原護欄不降。修正版 CI 待確認。

2026-12-07 #66 已合併 main ca811c6、PR CI #47762078942 / main CI #47763980162 全數成功。CDP 基準：桌機 GC後 Heap 2761288→3297740 (+536452 B /19.43%)、手機2624216→2981360 (+357144 B /13.61%)，DOM 1095/1093、監聽器各628、文件4/3皆無增量，timer/RAF/interval 0，observer 0/1、root 4；切頁 median/p95 33/34ms、max85/46ms。v0.34.3 [共用區域渲染優化](SHELL_OPTIMIZATION_V0343.md) 候選：三種有限唯讀路由清單、memo 頁首/導覽、靜態圖示、僅共用非編輯 slot markup 未變時跳過 innerHTML；網路更新/PWA 使用原狀態、外部 lamp 更新明確 invalidate、gate clear WeakMap，選單切頁仍關閉；功能頁照常卸載、不保留離頁資料。相同300次切頁CDP加入實際 slot write 計數：預期桌機120/手機60次 actions、support/wait/recovery 0，不降低原護欄；新增單元及本機/GAS mock 節點與網路變化測試。#66 完整 bundle 520978/gzip161746、ready ms 502/107/51/45/60/52、overview→history155ms、smoke median893/p95 1022/max1131。新版 CI 待確認；不能把 Heap 成長直接歸因於 shell 或宣稱已解決 leak。下一批依新版結果決定是否續查 Heap/殘餘架構，並進入勞健保/扣項與 Excel 及真實驗收。六大原則、不自動 Merge/部署、正式資料不變。

2026-12-07 #65 已合併 main 7101e85、PR CI #47759884159 / main CI #47760506395 成功。v0.34.2 [瀏覽器生命週期壓測](BROWSER_LIFECYCLE_V0342.md) 候選：同一頁面同一 Chrome profile 內桌機1366×900、手機390×844各5輪暖機+30輪，正式300次切頁、12次合成 visibility hidden/visible 及搜尋 debounce；CDP Runtime.getHeapUsage/HeapProfiler.collectGarbage/Memory.getDOMCounters 量測暖機後及第10/20/30輪與閒置6.5秒，前後GC、DOM/文件/監聽器、root、timer/RAF/observer、切頁延遲。測試用數字計數器不保留舊DOM引用；原始 JSON CI artifact，超出暫定寬鬆護欄則失敗，不以首次數據宣稱零 leak。新增 npm run stress:lifecycle，保留60響應式與GAS/PWA回歸。#65基準完整 bundle 520978/gzip161745、ready ms 586/141/60/61/85/59、切頁196ms、smoke median851/p95 1007/max1078。新版 CI 待確認；下一批依實測優化與殘餘架構，延續六大原則。真實長時間(數小時)、實際背景鎖屏、GAS/手機/Excel、勞健保/扣項及正式驗收仍待完成，不自動 Merge/部署。

2026-12-07 #64 已合併 main 089d303、PR CI #47757003814 / main CI #47757283811 全數成功。v0.34.1 [React 區域及共用控制器](REACT_REGIONS_V0341.md) 候選：12 個 root/host 改為單一 registry，scope page/shell、同 host 更新、換 host 先 unmount、清除 DOM marker，集中 releasePageView / finishPageView 及頁首 metadata，登出 gate unmountAll 並取消未決確認對話（false，不回焦舊頁）。保留原 controller、草稿、正式寫入及歷史 native fallback；不宣稱全站 React 化或零 leak。新增100輪 root 所有權測試、重複切頁 active region 清單、GAS 登出零 root、確認取消單元測試。#64 完整 app bundle 523752/gzip161932，ready ms 291/104/60/62/118/76、切頁62ms、smoke median851/p95 1007/max1116。新版 CI 待確認；下一批長時間 Chrome heap/資源壓測，再按證據優化。勞健保/扣項、真實 GAS/手機/Excel 與正式驗收保留，不自動 Merge/部署。

2026-12-07 #63 已合併 main f20842c、PR CI #47755471890 / main CI #47755737144 全數成功。串流再次中斷於 v0.34.0 規劃階段；核對無新分支/PR/提交，從已合併 main 接續。v0.34.0 [Vite 正式建置整合](VITE_BUILD_V0340.md) 候選：production-entry 先初始化 React 再載入既有 app，單一自包含 production IIFE；Pages 與 unified GAS 相同 JS，驗證解碼後逐位元組相等及 SHA-256、PWA allowlist 不含舊模組。移除 Pages 原始 src 樹及 unified 手動串接 JS 的輸出路徑，仍保留 source-only、歷史 public/admin 原生相容包、現有 bridge/legacy UI；未更改 GAS 後端、權限、生命週期或資料儲存。瀏覽器/實時量測改用正式 Vite JS；原測試與六大原則保留。#63 基準 React-only bundle 268075/gzip81558（不可直接與新版完整 app 比大小），ready ms 561/103/66/65/71/59，切頁165ms，smoke wall median748/p95 853/max939。新版 CI 待確認。下一階段逐步移除殘餘 bridge/fallback、集中共用生命週期、長時間 heap 及效能量測；勞健保/扣項、真實 GAS/手機/Excel、正式驗收保留。不自動 Merge/部署。

2026-12-07 #62 已合併 main b367480、PR CI #47748703999 / main CI #47753613189 全數成功。串流中斷前 v0.33.3 分支已提交2次，head 9effbe7、19檔；接續原分支，不重建或覆寫。v0.33.3 [共用表單與生命週期](REACT_FORMS_V0333.md) 候選：AdminEditor、ReportFilters React，出勤/日誌共用 SheetChoice、原單一 draft/native event/RPC、權限與 Excel 授權保留；手機工作流程7項監聽器 idempotent init/dispose、pagehide/pageshow 重建、focusout timer 清理；管理名單讀取離頁取消前端等待並隔離遲到回應，寫入與必要寫後核對不取消。新增3輪總覽/歷史切頁、observer計數、訂閱清除/重啟、報表篩選與管理表單測試。#62基準 bundle 263480/gzip80082，ready ms 584/125/83/80/142/70，切頁192ms，smoke median858/p95 1020/max1268。新版 CI 待確認。下一階段分批清理 legacy fallback、Vite 統一建置及剩餘共用介面；生命週期/長時間 heap、勞健保/扣項、真實 GAS/手機/Excel 仍待驗收，不自動 Merge 或部署。

2026-12-07 #61 已合併 main 093bfb1、PR CI #47746324868 / main CI #47747081941 全數成功。使用者新增永久要求：生命週期、Hook cleanup 及背景資源管理，每批驗證釋放及恢復。v0.33.2 [總覽、設定與生命週期](REACT_LIFECYCLE_V0332.md) 候選：React 總覽與設定，手機不計算桌機摘要，單一總覽快取；歷史/總覽/報表離頁清除 selector cache；報表讀取 AbortSignal 只取消前端等待與 loading，忽略遲到回覆，GAS server 不保證中止，禁止以相同方式取消寫入。Hook useDeferredFocus 使用 useLayoutEffect cleanup/cancelAnimationFrame，頁面高亮 timer 清除，手機 ResizeObserver 登出/背景 disconnect，恢復可見後重新訂閱；保留草稿、正式儲存確認、PWA、登入逾期。新增真實瀏覽器 60 場景 Observer 暫停恢復、設定新增更名與單元取消讀取/快取測試。CI 待確認。下一批剩餘表單與共用元件整合，繼續全面盤點生命周期；保留勞健保、Excel、實機與正式驗收待辦。

2026-12-07 #60 已合併 main cb09b1b、PR CI #47741046742 / main CI #47745236072 全數成功。v0.33.1 [管理員與統計 React](REACT_ADMIN_REPORT_V0331.md) 候選：人員/專案/工作類型清單 React 搜尋與每頁20筆，編輯定位、授權狀態保留，修正管理頁籤重複 active；報表結果 React（工作明細40筆/頁、分組20筆/頁、每日趨勢20日），完整匯出不截斷；原角色、查詢、稽核、備份、表單及寫入 RPC 不改。單一 snapshot/filter 報表快取共用呈現/匯出，角色及工作階段失效清除，新增10,000工作快取與完整匯出測試、6尺寸管理名單25人及授權編輯、桌機85工作分頁測試；保留60組原驗收及六路由效能。#60 基準 ready ms 611/146/75/76/132/64，bundle 240559/gzip 74359 bytes，切頁205ms，smoke median830/p95 1002/max1129。CI 待確認。下一批其餘頁面/共用控制器及舊架構清理（分批），勞健保與實機驗收待辦保留。不操作正式資料或部署。

2026-12-07 #59 已合併 main 0ef9396、PR CI #47736603339 / main CI #47738313162 成功。v0.33.0 [共用外殼與 React 導覽](REACT_SHELL_V0330.md) 候選：登入後 React 桌機/手機導覽與頁首保持同一 DOM；切頁保留 shell/main/page host/dock/通知區，只卸載舊頁面 React root 並刷新內容及連線、支援、等待狀態；固定人員、管理員權限、手機路由與未提交草稿守衛沿用原 controller。登入 gate/登出必須完整卸載及替換外殼，無預授權導覽。歷史舊包/source-only 保留原生 fallback；React 未接管整個 shell。新增 60 場景切頁 DOM 身分及 active nav/底部 dock、GAS 登出清除、PWA offline 掛載，真實時鐘 overview→history 兩幀 ready 量測（1000ms 寬鬆上限）。#59 基準 ready ms 330/183/68/65/106/56，bundle 238076/gzip 73705 bytes，smoke wall median 644/p95 775/max 956。第一輪 #47740765832 242/242、GAS 三檔及六頁 ready 成功，overview→history 180ms 且 shell retained；320px overview 探針因誤跑日誌編輯而觸發未儲存草稿守衛，已隔離 route 場景並保留原 entry 斷言與安全守衛，修正版 CI 待確認。真實 GAS/手機/Excel 未驗收。下一批管理員/統計 React，勞健保/扣項待辦保留。

2026-12-07 #58 已合併 main 8e9315b、PR CI #47733986665 / main CI #47734764032 全數成功。v0.32.3 [歷史 React 清單](REACT_HISTORY_V0323.md) 候選：React 接管日期、明細、分頁及空狀態，保留原篩選/日期跳轉、編輯與後端權限；memo 日期群組、只在展開時渲染明細、每頁五筆人員，搜尋及狀態切換局部更新並保留焦點。history-query lazy WeakMap 依不可變 journals/employees snapshot 與月份重置，重複關鍵字共用正規化字串；新增 10,000 工作三次查詢讀取次數測試、改名/新資料/跨月失效；十尺寸搜尋、空狀態、長字串安全、分頁及既有 GAS 固定人員掛載。#58 基準 ready ms 302/201/95/79/125/69，bundle 231497/gzip 71831 bytes，smoke wall median 770/p95 922/max 1016。CI 待確認；真實 GAS/手機/Excel 未驗收。下一批共用 shell/導覽 React，勞健保待辦保留。

2026-12-07 #57 已合併 main 6860de0、PR CI #47730893003 / main CI #47732986651 成功。v0.32.2 [日誌 React 工作區](REACT_JOURNAL_V0322.md) 候選：React 接管工作卡片、收合、增刪與每日補充，穩定物件識別鍵及 memo，輸入與增刪不重建整頁；保留單一既有 draft、native events、暫存、同日追加/歷史編輯、權限/RPC 及手機 Bottom Sheet。日期、人員、正式儲存仍由原 controller 處理。新增十尺寸卡片身分、焦點、重編號、草稿及實際本機追加儲存測試；GAS 固定人員加驗 React 工作區。#57 基準 ready ms 521/215/95/79/127/84，bundle 224743/gzip 69926 bytes，smoke wall median 757/p95 970/max 1016。保留六路由真實時鐘、60 smoke、弱網/PWA，CI 待確認；真實 GAS/手機/Excel 未驗收。下一批歷史 React，勞健保待辦保留。

2026-12-07 #56 已合併 main f8530dc、PR CI #47728497861 / main CI #47729816799 全數成功。v0.32.1 [出勤 React 編輯器](REACT_ATTENDANCE_V0321.md) 候選：React 直接管理每日出勤表單、假別按鈕及即時工時預覽；保留單一既有 attendanceState/驗證/儲存/RPC、原生事件橋接（非另建資料狀態）、日期切換/儲存前卸載，已確認明細及統計不隨輸入重建，日曆僅於非備註欄位 change 更新；手機 Bottom Sheet 由 React 按鈕觸發原服務，避免兩套 DOM owner；保留 fallback（歷史 public/admin 與 source-only 測試）、前一日複製、自動午休、草稿、權限和 Excel guard。新增十尺寸實際本機儲存/假別/工時/焦點/節點身分測試與 GAS 權限路由掛載檢查；原六路由效能、60 smoke、弱網及 PWA 測試不取消。#56 最終 PR ready ms 545/194/87/81/124/69，bundle 218949 bytes、gzip 67700，smoke wall median 736/p95 835/max 956。新版 CI 待確認；真實 GAS、手機、Excel 未驗收，不改資料庫或部署。下一批日誌 React，保留勞健保等待辦。

2026-12-07 #55 已合併 main e806b8f，main CI #47726520150 成功。使用者最新決策：正式遷移 React + Vite，可分批，不改 GAS/Sheets、身分權限、資料、離線安全或原灰藍 Neumorphism；取代早期原生 JS/零 runtime 依賴的限制。v0.32.0 [React/Vite 遷移與任務優先版面](REACT_VITE_MIGRATION.md) 第一批候選：React 19、Vite 8、Node 20.19+/22.12+；開發 Vite localhost；Pages 與 unified GAS 內嵌同一自包含 React production bundle，第一個 React owned region 為頁面標題，既有表單/狀態/路由暫沿用原生 ES modules，後續逐步接管，不宣稱全站已 React 化。出勤編輯置前、寬桌機旁放月曆、手機先表單後月曆、統計與匯出/法規後置；日誌日期區壓縮、工作項目優先；歷史篩選壓縮、首次進入該月/人員開啟最新紀錄，保留日期分組與按需分頁。每批保留 10 尺寸/60 路由、橫直向、GAS/Pages/弱網/PWA；新增 primary order、第一屏位置、React mount 檢查。每批比較六路由及包體，基準與限制見規格。勞健保級距/扣項、薪資完整公式及正式核薪驗收仍待辦，不因框架轉換遺漏。首次 CI #47727794916 check 237/237、GAS 三檔通過；提交同次 CI 生成的 package-lock.json，所有建置改 npm ci，明確 production 編譯及 gzip 包體記錄；首次 React bundle 646271 bytes、第二輪 #47728045132 優化至 218949 bytes（gzip 67700）且六頁 readiness 通過；320×900 歷史首筆 top 936 未通過首屏門檻，已壓縮篩選並將日期跳轉設為次要展開操作，保留原門檻；修正版 CI 待確認。不操作正式部署。

2026-12-07 #54 已合併 main eb794bc、main CI #47724902774 成功；本批 v0.31.2 [月薪／時薪與假別](PAYROLL_MODES_V0312.md) 候選。前端原生 HTML/CSS/ES modules，非 React/Vite。新永久要求：程式按 feature/domain 與用途分層，新增 Excel 公式在 src/features/payroll/excel/，效能探針在 scripts/performance/；不為分類任意搬動正式 Drive/索引或既有模組。每批必查效能、比較前次 CI 數據、定位及改善瓶頸，保留 10 尺寸／60 路由、歷史壓力測試；新增六路由真實時鐘本機頁面 ready 及 DCL、5000ms 寬鬆回歸門檻、整體 smoke 程序耗時統計；不是正式 GAS/手機速度。管理名單權限由每人重讀 Meta 改單次批量索引，仍拒絕重複/停用/缺值，新增 20 人讀取次數回歸。真實 GAS 應於 TEST 測量登入、讀取、儲存、匯出，紀錄裝置/資料量/網路/中位數及慢速值，不能宣稱 CI 等於實機。Excel B5 薪制、B6 工資基準（改薪制需重填），E6 時薪、一般工作日已登記正常工時部分本薪；時薪假日、週工時、請假給薪仍人工，無自動正式核薪。新增假別前後端同步不改 schema；育嬰相關只作紀錄。CI 待確認。

PR #54 首次 CI #47724492307：語法檢查發現 payrollTextHeight 括號未閉合，改為可讀的逐步計算函式，保留文字寬度、換行及 409pt 上限；未刪除測試，修正版 CI 待確認。

2026-12-07 #53 已合併 main d17ecd0，PR CI #47291814293、main CI #47723271909 成功。v0.31.1 [Excel 四分頁版面](EXCEL_LAYOUT_V0311.md) 候選：試算總覽及第四頁單頁橫向列印、既有出勤明細及計算依據保留、文字換行及備註列高、第四頁員工通知單以已登記工時與人工核定本薪/加班/其他應發/應扣金額計算實領（全部填寫才顯示），不自動核薪、不回傳網站。原有月薪 B6 及加班公式不改，月薪/時薪完整公式、完整假別、保費級距及扣項明細留後續批次依法規與會計政策驗收。實際桌面 Excel、GAS、手機仍未驗收；本批 CI 待確認。不改資料庫或權限。

2026-12-04 #52 已合併 main 7d9577c，main CI #47289987505 成功。本批 v0.31.0 [Excel 匯出權限](EXCEL_ACCESS_V031.md) 候選：使用者確認網站不計算/儲存薪資；會計下載 Excel 才輸入月薪/時薪。管理員逐人指定匯出權限、預設拒絕、停用撤銷；後端讀取及下載前重驗證，未授權隱藏整區。依既有資料隔離，指定員工僅本人、持有者跨員工；代匯出他人需另確認，非管理員身分。Meta 不改 schema；本批 CI 待確認。後續四頁/公式/假別/勞健保/薪制皆在 Excel，實際薪資不回傳網站。

2026-12-04 #51 已合併 main d1632c3，PR CI #47284946574 及 main #47285624282 成功。本批 v0.30.1 [日誌追加與出勤互動](ENTRY_V0301.md) 候選：新日誌空白、同日合併已確認工作與補充、歷史才編輯、草稿需明確恢復/捨棄、版本衝突拒絕、全框日期選擇與站內分鐘選完收合、自動午休（滿 9 小時扣60，短班0並人工核對）、共用客製確認及出勤儲存等待。保留全部響應式測試並擴充時間選擇及已有日誌空白檢查。仍需真實跨裝置/手機與特殊休息核對；Excel 四頁及月薪/時薪留 v0.31.x，薪資不得回寫雲端。

PR #52 首次 CI #47287453721：Node 226/226、GAS 三檔驗證成功；GAS boot 4/4、管理員響應式 6/6 通過；shared access fresh 因登出已改站內 dialog、舊探針只 mock window.confirm 且未點確認而失敗。修正探針：確認彈窗顯示、取消保留導覽及原憑證、重新開啟並按確定、原登出三項（登入畫面、無導覽、憑證清除）及原 RPC 次序全部保留；不變更產品權限、不刪除測試。修正版 CI 待確認，未全綠勿 Merge。

PR #52 第二次 CI #47289160997：check 成功，GAS boot 4/4、管理頁 6/6 通過；新探針已開啟登出 dialog，但取消後節點仍在、無法重新開啟，後續登出未確認。原共用 dialog 僅依賴 native close 事件（可能延後至動畫幀）。修正按鈕及 Escape 立即單次完成、關閉移除、恢復焦點、resolve；保留 native close fallback，並同步出勤時間 dialog 避免相同清理競態。不繞過原取消/登出/憑證斷言，待新 CI 驗證。

PR #51 首次 CI #47284127602：check 成功；GAS 啟動 4/4、管理員響應式 6/6、shared access 5/5 通過；Chromium 320px overview/attendance 通過，entry 因 missing-gap 停止。工作項目重組後原 .section-head.section-space 不再存在，且外層沿用一般 section-space（手機 23px），未保留專用間距。修正外層 32px/手機 26px、標題下 18px，測試依新結構核對實際渲染距離及原門檻；歷史頁維持原門檻，長文檢查移至分頁切換前、要求可見且非零尺寸，並檢查展開後頁面寬度。未刪除任何原有案例；新 CI 待確認。

2026-12-04 #50 已合併 main cfcbdaa，CI #47264026402 成功。使用者 v0.29.0 實機 18 點回饋：v0.30.0 首批 [全站響應式與操作](UI_V030.md) 候選，新增六種 GAS 管理頁響應式探針，日誌補充合併、新增工作定位高亮、導覽離開客製彈窗、安全連線/日誌及管理儲存等待樣式、長文換行、統計僅管理員、管理資料刷新提示。其餘全新追加日誌與草稿模式、出勤日期時間選擇及休息規則、所有其他原生確認與等待、Excel 及月薪/時薪留後續批次；不宣稱已完整完成。

2026-12-04 PR #49 已合併 main 9ffcefc，CI #47261785540 全綠。v0.29.0 [整庫復原隔離預檢](RESTORE_V029.md) 候選：管理員限定、唯讀核對獨立控制表、全月份索引不與目前環境重疊、月檔私人權限及結構，每批最多 12 月；禁止把現行檔案誤作備份副本。無自動還原、索引改寫、資料遷移或正式部署。新增三項回歸測試。尚無最新 TEST、員工/併發、備份還原、Excel、手機實機證據；下一階段以 A01–A17 實機簽認為主，不盲目升 v1.0.0。

2026-12-04 PR #48 已合併，main 740b546、CI #47259302168 成功。本批 v0.28.3 [儲存安全與員工實測](PILOT_V0283.md) 候選：重送檢查原日期、人員、版本與現行 requestId；舊請求之後已有新版本時拒絕假成功，前端核對回傳版本，保留原待同步。新增兩人交錯讀寫、同人兩 token、模擬鎖競爭及錯誤回傳測試。尚未實際部署 v0.28.2/3 或取得普通員工、速度、併發及 A01–A17 通過證據。

PR #48 第二次 CI #47257559657：check 成功、9 個 GAS browser 案例通過，Chrome attendance@320 因舊 .att-fields 選擇器失敗（新版 .att-editor-fields，calendar-check 正常，無頁面溢出或 JS 錯誤）。更新探針驗證新版容器內日期、日別、上下班、休息、請假及備註欄位，保留原所有寬度、分組與溢出檢查。新 CI 尚待確認。

PR #48 首次 CI #47256802164：214/216 Node 通過，兩個 cloud-recovery 舊測試仍以已取消顯示的 email 判斷 bootstrap；改以最新人員、ready 燈號、拒絕舊人員與不顯示 email/舊橫幅驗證。保留全部測試，新 CI 待確認。

2026-12-04 使用者實測 v0.28.1 回報：Google Sheets 連線橫幅及帳號不要顯示、取消日誌快速填寫／草稿工具、出勤時間顯示 1899 Date 字串重疊、每日出勤需緊湊分組。v0.28.2 候選 [介面修正與上線門檻](RELEASE_READY_V0282.md)：單一右上燈號、取消快填入口但保留背景草稿與正式儲存保護、Sheets Date 時間正規化 HH:mm、上下班相鄰及響應式表格。#47 已合併 main 4459b44、CI #47254066736 成功。正式前優先修正、員工兩帳號權限及真實併發/弱網測試、備份還原、Excel/手機驗收；不得將 CI 視為實機通過。

2026-12-04 使用者 v0.28.0 截圖證實出勤表已有實際紀錄顯示、日誌日期單欄與簡化頂部；未回報儲存秒數或完整 shared-code 驗收。v0.28.1 #47 已合併 [出勤簡化](ATTENDANCE_V0281.md)：移除管理員每日班表及應上班天數設定，出勤月曆、統計、Excel 使用實際出勤，未登記不推定缺勤；保留舊設定資料與相容 RPC，不再由新 UI 使用。桌面備註跟隨滑鼠全文、鍵盤可查看、手機卡片全文；日誌日期顯示星期。

2026-11-30 使用者明確取消 GAS 一鍵部署與額外 OAuth 設定，恢復 [手動三檔發布](INSTALL_V0261.md)。v0.26.0 #43 已合併且 CI 成功；v0.26.1 #44 已合併移除專用 workflow、部署腳本、七項模擬部署測試及 OAuth 教學，保留原 CI、unified ZIP 與 GitHub Pages 展示版。使用者自行清理額外授權，未取得清理或真實部署證據，不操作 Google 帳號、GAS 或資料庫。禁止另建部署 OAuth、clasp、原生 Android/iOS App、獨立 API 或商店。v0.27.0 #45 已合併：手機捷徑引導、GAS favicon（系統決定桌面圖示）、已選姓名重送固定、儲存讀回驗證、明確離線時不送 RPC、返回分頁核對期限及連線，詳見 [手機網頁](MOBILE_WEB_V027.md)。2026-11-30 使用者實測 v0.27.0 已開啟並顯示 Google Sheets 連線、管理員控制台入口，出勤報月份格式錯誤，日誌頂部說明過多、人員下拉多餘、儲存位置及文字不直覺，主觀儲存約 20–30 秒。v0.28.0 #46 已合併 [實測修正](FIELD_FIX_V028.md)：日期型別正規化、出勤錯誤定位、簡化日誌、固定員工且 domain 限持有者、批次寫入 Tasks。實測延遲仍須重新量測，v1.0.0 待完整驗收。

2026-11-27 使用者取消員工自助新增及自由切換。v0.25.1 PR #42 已合併：管理員透過 WORKPULSE_ADMIN_EMAIL 與 active/effective 雙驗證，統一建立人員；shared-code 員工首次從名單選擇、伺服器簽章固定人員、只回傳該人員日誌/出勤/報表，禁止自行新增及切換。舊 v0.25.0 憑證失效，重新輸入碼；正常瀏覽器保留原選擇。共用碼並非本人驗證，清除網站資料或新瀏覽器仍可重新選擇。管理員保留跨人員管理操作，domain 自 v0.28.0 unified 僅允許指定持有者驗證管理，不允許一般員工自由選人。實際 TEST 狀態尚待確認，不重初始化、不提前開放舊版。詳見 [固定人員規格](ACCESS_V0251.md)。

### 0.1 原始 18 點需求逐項核對（2026-12-04，永久待辦／驗收清單）

來源：使用者本次提供的 v0.30.0 / v0.31.0 規劃文字（18 點）。下列「已合併」指程式已進 main，不代表真實 TEST 已驗收；「候選」指該列當時未合併（#52 現已合併）；「待辦」不得在後續對話遺漏。以現行安全規則優先，不為符合舊規劃而回退資料保護。

| 原編號 | 需求及驗收條件 | 狀態 |
|---|---|---|
| 1 | 每日補充整合至當日工作日誌主區塊底部，不另設卡片。 | #51 已合併 |
| 2 | 新增工作區塊自動捲動、柔和高亮約 1–2 秒後淡出，手機同步且尊重減少動態。 | #51 已合併，實機待驗 |
| 3 | 原生提示改站內客製彈窗：標題、內容、主要/次要按鈕，取消不破壞草稿，不顯示 Google 內嵌網址或不必要技術字樣。 | #51 部分；#52 擴充，剩餘原生 confirm/prompt 及瀏覽器離頁限制待清查 |
| 4 | 初始讀取、儲存、新增人員刷新、Excel 匯出及歷史讀取的等待提示統一視覺、標題、簡述及 loading。 | #51/#52 部分；Excel、歷史及其他等待流程仍須逐一核對 |
| 5 | 日期全框可點；選完小時/分鐘即收合；移除手填休息；日期/星期、日別、相鄰上下班、假別/分鐘、備註及自動計算結果清楚分組。一般 9 小時班扣60分鐘；#52 採滿9小時扣60、短班0，歷史不重算，特殊班次由會計核對，非法律或實際休息證明。 | #52 已合併，手機原生日期回退與短班例外待驗 |
| 6 | Excel 四頁重構：專業寬版一頁式、摘要/警示/欄寬，避免截斷；月薪基準輸入後正確重算；例如僅匯出12/1–12/3、12/3未登記時仍能試算且標為未登記/待補資料，不推定缺勤。 | v0.31.1 四頁/版面候選；桌面重算、完整薪制及特殊工時待驗 |
| 7 | 第二頁出勤明細完整列出假別：事假、病假、生理假、特休、補休、公假、婚假、喪假、產假、陪產檢及陪產假、家庭照顧假、公傷病假、育嬰相關、其他/自訂備註；分類、給薪與資格按當期官方規則核對。 | v0.31.x 待辦 |
| 8 | 第一頁試算總覽含月薪/時薪基準、勞保及健保投保級距候選；依輸入基準提供接近的3–5個級距及下拉選單，會計確認正確適用級距，不把候選視為合法任選，須版本化官方級距。 | v0.31.x 待辦 |
| 9 | 第四頁正式員工通知/薪資摘要單，乾淨適合截圖：姓名、計薪區間、出勤摘要、正常工時及加班、請假、預估薪資、適用勞健保/扣項、備註與提醒。 | v0.31.1 會計核對草稿候選；個別扣項及正式核薪仍待後續驗收 |
| 10 | 管理員新增人員成功後自動刷新清單，無需手動重整；區分寫入已確認與刷新失敗。 | #51 已合併，實際新增待驗 |
| 11 | 安全連線中頁面只留標題、簡短說明、柔和果凍 loading，不顯示多餘文案。 | #51 已合併 |
| 12 | 過長文字換行，必要時收合/展開完整顯示，歷史及卡片不爆版。 | #51 防溢出已合併；各長文展開及實機驗收待核對 |
| 13 | 重進填寫日誌預設今日空白新增；同日追加保留已確認工作/補充，修改舊資料從歷史；未送出草稿明確提示恢復或捨棄，不自動塞入。 | #52 已合併，需驗同日追加、歷史編輯、跨裝置衝突 |
| 14 | 統計分析僅管理員可見，非管理員側欄不顯示、直接路由及管理報表 RPC 拒絕。 | #51 已合併，實際兩角色待驗 |
| 15 | 管理權限取決於指定 Google 管理帳號的 active/effective 雙驗證及 WORKPULSE_ADMIN_EMAIL，非輸入員工姓名；shared-code 員工非管理員。 | 已有規則，真實帳號驗收待完成 |
| 16 | 月薪/時薪共用出勤頁、依人員類型顯示；月薪出勤/加班/請假/試算；時薪今日及本期工時、時薪基準及預估薪資；Excel 依人員制度切換公式。2026-12-04 使用者更新決策：網站只處理出勤與工時，不做薪資計算；月薪/時薪選擇、薪資基準、預估薪資及勞健保扣項皆在下載後 Excel，由會計填寫，不在網站顯示或回寫。 | v0.31.x 待辦，已確認薪資僅 Excel |
| 17 | 其他未要求功能維持，不擅自改產品流程。 | 持續約束 |
| 18 | 所有變更同步驗手機直/橫向、平板、桌機；重點新增引導、出勤、彈窗、loading、長文、日誌流程。 | 自動化保留10尺寸/60路由及6個GAS管理頁探針；真實 iOS/Android、平板等仍待驗 |

**新增第19點：** 管理員可逐人設定 Excel 匯出權限，無權限隱藏整區，後端每次匯出與下載前驗證；指定人員先保留本人資料範圍，跨人員代匯出待明確授權，詳見 [v0.31.0](EXCEL_ACCESS_V031.md)。

**v0.31.x 接手門檻**：#53 已合併，先完成 v0.31.1 四分頁 CI 及使用者手動合併，再依第6–9、16點剩餘規格逐批開發；原規劃 v0.31.0 可拆 v0.31.x。既有三頁保留業務資料並重整（第一試算總覽、第二出勤明細、第三既有工作表用途先核對、第四員工通知單）；確認匯出期間、不完整資料、月薪/時薪、正常/加班、假別、保險級距與本機試算公式。依臺灣當期官方規則及會計政策驗證，桌面 Excel 實際開啟/重算與截圖驗收；薪資不得回寫 Google Sheets。未通過 A01–A17 及公司簽認不得宣稱正式上線。

### 1. 可核對的基準與實際進度

| 項目 | 最新確認 |
|---|---|
| Repository | [XiCloudPayComTw/WorkPulse](https://github.com/XiCloudPayComTw/WorkPulse) |
| 應用程式版本 | v0.37.0 #89 已合併、main CI 成功；v0.37.1 候選，真實部署須確認 |
| 本批開發基準 main | `8f0a99c7190b9b8347f97ee8312a7bfb4b3e7c38`（PR #89 已合併） |
| 功能與交接 PR | #89 已合併；v0.37.1 候選；#42 固定人員、#44 手動發布清理仍有效 |
| CI | [main run 48243461242](https://github.com/XiCloudPayComTw/WorkPulse/actions/runs/48243461242) 全數成功；v0.37.1 候選待確認 |
| 已驗證發布包 | 從 [最新已成功 main run 48243461242](https://github.com/XiCloudPayComTw/WorkPulse/actions/runs/48243461242) 核對 unified ZIP；新批手動合併且 main CI 全綠後改用新包 |
| GitHub Pages | 本機展示版，非正式雲端資料來源 |

儲存庫已由原 shinkureru 帳號移轉；現行網址以表列新儲存庫為準。移轉修正批次僅更新文件與已核對的基準，不變更應用版本、程式或資料；不自動 Merge。本批基準 main CI #45963121694 全數成功。

**使用者已回報完成（未由 AI 直接登入查核）**：指定公司資料持有帳號已建立 `WorkPulse — Admin TEST`，Asia/Taipei、V8、顯示 manifest，已填入三項 Script Properties，已匯入 v0.24.0 unified 三檔並儲存。已依授權、唯讀檢查及初始化步驟操作；使用者起初看不到自動新增的兩項屬性，重新整理後回報「好，完成了」。以 TEST 初始化完成作為接手起點；部署前請其核對初始化成功記錄、兩個 ID 已存在且指向同一公司持有者的私人 WorkPulse 資料夾及 WorkPulse_Control，勿再次初始化或刪除/重填 ID。未取得實際 ID、登入或 Drive 證據；不將使用者回報等同獨立驗收。

**下一步**：優先完成桌機 UI 逐頁視覺、動態與使用者驗收；先確認 v0.37.1 CI、手動合併且 main CI 全綠；比較原始 CDP 數據，依證據續查 Heap 及殘餘共用介面/legacy，每批檢查生命週期，勞健保、扣項與完整薪資驗收仍須完成；由使用者更新原 TEST，依 PILOT_V0283.md 與 RESTORE_V029.md 實測權限、速度、備份復原、Excel 與手機；不提前建立正式環境或標記 v1.0.0。已收到 v0.27.0 真實網站截圖及缺陷，shared-code 與完整 A01–A17 尚未取得通過證據；依 [固定人員規格](ACCESS_V0251.md) 與 [手動發布](INSTALL_V0261.md) 驗證，不重新初始化或提前開放舊版本匿名。

### 2. 現行產品決策（不能被早期文件覆蓋）

- 內部工作日誌及出勤工具；一名員工一天一筆日誌，可含多項工作。人員僅由管理員建立及停用；shared-code 員工首次選定並固定，無主管審核，保留歷史與稽核；不要重加審核工作流程。Google Drive/Sheets 是唯一正式雲端，Firebase 已取消；不用額外付費資料庫。
- v0.32.0 起 React + Vite 分批遷移；第一批 React 標題、第二批出勤表單、第三批日誌工作區、第四批歷史結果清單、第五批共用導覽與持久外殼、第六批管理員名單及報表結果、第七批總覽與設定、第八批管理編輯表單、報表篩選與共用 SheetChoice；剩餘 controller、部分表單/共用區仍為既有 ES modules。Node 20.19+/22.12+，CI Node 22；React/ReactDOM 與 Vite 固定版本，GAS 三檔和 Pages 自包含 bundle，避免執行時 CDN 依賴。柔和灰藍 Neumorphism、原風格果凍寫入浮層及骨架讀取、動畫 transform/opacity、減少動態支援。手機優先功能首頁，隱藏統計分析與系統設定，保留日誌/出勤/歷史及符合權限的管理入口；shared-code 右上姓名靜態顯示並跨頁固定，日期/人員草稿分開。保留鍵盤避讓、底部固定動作區、Bottom Sheet、日期欄位不溢出。
- v0.22 起正式推薦單一 Apps Script unified 三檔（Code.gs、Index.html、appsscript.json），透過 HTMLService 的 google.script.run。舊 public/admin 兩包及 legacy 原始碼僅回退/歷史，不混裝或同時寫入同一資料庫。GitHub Pages 仍是 localStorage 展示版、PWA 靜態外殼；正式 GAS 無離線冷啟動或 Service Worker 保證。
- 正式模式明確選用 domain 或經驗收的 shared-code，執行身分為指定持有者；domain 拒絕外部與匿名，shared-code 須有效公司碼工作階段，兩者均拒絕錯誤 effective identity。不降級無驗證/legacy。主資料持有者 active/effective 雙驗證才允許管理 RPC，無委派管理員。shared-code 固定人員憑證限制同一人員的讀寫；共用碼不是本人身分驗證，清除瀏覽器資料或新裝置仍可重新選擇，**須公司明確接受**；unified domain 僅持有者管理/回退，不允許一般員工登入；員工使用 shared-code 固定人員。UI 角色或隱藏按鈕不可作為安全邊界。
- schema 4 控制表、month-1 分月檔，由 My Drive 持有者持有，首次寫入按月建檔；Shared Drive 未支援。控制表含 Employees、Departments、Projects、Journals、Tasks、Requests、Audit、Reviews、Meta、MonthIndex、AttendanceSettings，月檔含 Journals、Tasks、Requests、Audit、Meta、Attendance。不得自行重設、刪除歷史或任意重建索引。
- 寫入 LockService、expectedRevision、requestId 去重、舊版本 Tasks append-only，日誌邏輯刪除；正式刪除須停寫至少 10 分鐘並人工確認進行中寫入停止。停寫非跨專案/手動 Sheets 交易鎖。網路結果未確認需保留原始請求、人工核對後同 ID 手動重送，版本衝突不可直接覆蓋，不自動重試。
- 離線：先驗證登入，分頁暫存；可選獨立環境 scope 的 IndexedDB 自願啟用、未加密、同 scope 跨分頁鎖、無自動合併、關閉瀏覽器/清除資料仍有風險。不是正式備份。歷史日期展開分頁及單次分組 memo selector 保留。
- 出勤 Excel 本機匯出，月薪在 Excel B6、時薪在 E5 分欄輸入，網站不儲存/上傳薪資；行政核對特殊工時、公式與法規，不把系統估算當成最終薪資。避免 JSON/CSV 公式注入。
- 手動備份為預設可接受方式，自動排程選用且 manifest 仍保留 scope。備份中心建立獨立私人 WorkPulse_Backups、控制表/單月/全部逐檔複製、停寫/恢復、比對及報告。全部備份非原子快照，暫停期間禁止其他管理資料變更及手動修改 Sheets；進度僅頁面記憶，失敗後人工核對同 requestId 繼續，不背景執行。JSON 資料值逐檔匯出有 250000 cells/150萬字元限制、薪資欄位清空、仍有私人資料，不可直接匯入。復原預檢只讀非現行正式索引的兩份月檔，比對值非格式/公式；整庫必須隔離演練與重對應控制表 MonthIndex，禁止覆寫正式資料。

### 3. 程式碼定位與測試

| 路徑 | 功能 |
|---|---|
| src/app/main.js、navigation.js、person.js、mobile-workflow.js、loading.js | SPA 狀態、路由、人員、行動版及載入回饋 |
| src/features/journals/ | 日誌模型、快速填寫、描述建議、歷史查詢、移轉封包 |
| src/features/attendance/、src/features/payroll/ | 出勤、班表、草稿、Excel |
| src/features/admin/admin.js、backup-center.js、migration-review.js | 管理台、完整性/維護、手動備份、唯讀移轉 |
| src/services/cloud.js、field-recovery.js、offline-vault.js | RPC allowlist/timeout、未確認寫入、暫存隔離 |
| apps-script/shared/Core.gs、Monthly.gs | 驗證、schema、停寫、月索引 |
| apps-script/journals/Simple.gs、attendance/*.gs | 員工讀寫與出勤 |
| apps-script/admin/*.gs | 特權 RPC、初始化、維護、備份/復原 |
| scripts/build-gas.mjs、verify-gas-package.mjs | 三套發布包及 unified 三檔/語法/manifest/版本驗證 |
| scripts/build.mjs、build-pwa.mjs、browser-smoke.mjs、pwa-smoke.mjs | Pages、靜態 PWA、瀏覽器測試 |
| .github/workflows/deploy.yml | main/PR CI、artifact、Pages 發布 |

指令：`npm run dev`、`npm run verify`（語法、node:test、Pages、GAS）、`npm run smoke:browser`（Chrome）、`npm run gas:build`。GAS 建置依固定模組順序串接 ESM 去除 import/export，新增模組須同步順序及避免重名；unified 公開函式清單必須與伺服端守衛及測試同步，尾端底線為私有函式。勿提交 dist 或真實資料。每批檢查 package/畫面版本、測試、README、ROADMAP、PROJECT_HANDOFF。查閱 [架構](ARCHITECTURE.md) 時注意歷史與現況差異。

### 4. 接手後按順序執行

1. **v0.26.1 清理、v0.27.0 手機網頁（目前）**：依 [手動發布](INSTALL_V0261.md) 下載成功 main 的 unified ZIP；取消 OAuth 與自動部署。手機加入主畫面、連線與弱網最佳化後由使用者更新原 TEST；不重初始化、不刪除 ID、不提前開放舊版匿名。
2. **身份與資料驗收**：新版完成後以持有者登入應有管理台；免 Google 員工無碼時拒絕資料、正碼可使用但管理 RPC 拒絕。核對公司共用碼政策、session、管理員建立名單及固定人員。建立測試人員，雙裝置實際日誌/出勤新增、查詢、版本衝突、原請求去重、月份索引及私人 ACL 核對。
3. **維護與還原**：備份中心建立資料夾、停寫、全部備份、核對逐檔結果、恢復、獨立副本比對、獨立整庫還原演練；月檔完整性檢查及舊展示資料移轉唯讀預檢。不要使用真實員工資料做測試。
4. **手機、Excel、回退**：iOS Safari/Android Chrome 日期、鍵盤、橫向、弱網及持久暫存，桌面 Excel 開啟/重算、薪資不回傳、舊版相容回退與交接。逐項記錄 A01–A17 結果（未測、失敗或通過，證據私下留存）。詳見 [驗收矩陣](ACCEPTANCE_V021.md)。
5. **修正及正式發布**：實測缺陷開獨立修正 PR，由使用者合併。完成 TEST 驗收及公司確認政策後，另建隔離正式專案和資料庫，使用經驗證的三檔與不同離線 scope，再逐項核對正式環境；不得把 TEST ID 指向正式、不得把測試資料搬進正式。正式上線須公司持有者簽認、所有必要驗收通過，才規劃 v1.0.0 PR/發布。之後更新同一部署版本，保留網址，先備份停寫再驗收/恢復。

優先文件：[手動更新](INSTALL_V0261.md)、[員工](EMPLOYEE_GUIDE_V024.md)、[管理與交接](ADMIN_GUIDE_V024.md)、[手動備份](BACKUP_V023.md)、[驗收](ACCEPTANCE_V021.md)、[路線](ROADMAP.md)。

### 5. 跨 ChatGPT 帳號接手規則

新使用者使用自己的 GitHub 帳號與授權；GitHub 儲存庫擁有者可依公司政策邀請協作者、授予必要寫入權限（僅讀取不夠建立 PR），勿分享密碼、token、Google Drive 全域存取或公司個資。一般 ChatGPT GitHub 連接器可能僅能讀取；使用有 Git 寫入與 PR 能力的 Codex 或其他已授權開發環境，依實際能力核對。若無寫入能力，提供 patch 及操作指令，由人員提交，不宣稱已建立 PR。官方指引：[GitHub 連接](https://help.openai.com/zh-hant/articles/11145903-connecting-github-to-chatgpt)、[Codex](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)。不需要繼承舊聊天記憶；本文件與 repo 才是持久來源。

每輪先讀本文件頂部及最新 main、所有開啟 PR、CI、相關程式與文件。每次只做一個版本批次，使用獨立分支/PR，禁止自動 Merge、強推、直接寫 main 或擅自操作公司 GAS/Drive。遇到尚未合併 PR 先確認狀態，不盲目重開；失敗先修原 PR。CI 未回傳要明確標記未確認。使用者手動合併且告知後才開始下批。每批回報實際修改、測試數量、PR URL、CI、已知限制及下一步，更新永久文件。使用繁體中文台灣用語。

**新對話第一則可直接貼上：**

```text
請接手 GitHub 專案 XiCloudPayComTw/WorkPulse。先讀取最新 main 的 docs/PROJECT_HANDOFF.md（尤其頂部目前唯一有效的接手入口）、docs/ROADMAP.md、docs/INSTALL_V024.md 與 docs/ACCEPTANCE_V021.md，再核對 main SHA、開啟 PR、最新 CI 和相關原始碼。請以實際 repo 為準，不要憑歷史版本猜測。

我已完成 WorkPulse TEST 初始化及 v0.24.1 啟動回報，後續部署狀態須再確認。現行方案依 docs/ACCESS_V0251.md：員工免 Google 登入、公司共用碼、管理員預建名單、首次選定人員後固定。依 docs/INSTALL_V0261.md 手動更新原 GAS 三檔，取消 OAuth 一鍵部署與原生 App，手機只使用網頁加入主畫面。現有 domain 不提前放寬，不重新初始化。遇到缺陷再按獨立小批次開發、測試、提交 PR；不要新增未要求功能，不要替我 Merge。v1.0.0 只在正式環境與公司驗收完成後發布。

保留 Google Drive/Sheets、單一 GAS 三檔、手動備份、現有 UI/UX、響應式、固定人員規則（共用碼非本人驗證，須公司同意）、後端權限、版本衝突與原請求手動重送。不要使用 Firebase，不自動覆寫資料、不存薪資、不要求分享公司密碼、token 或私人 ID。每批更新永久交接文件及路線圖，回報真實測試/PR/CI 狀態。以繁體中文回答。
```

---

## 協作規則

- 每一批變更由獨立 Pull Request 提交。使用者合併、測試後再進行下一批。
- 交付前核對最新 `main`、開啟中的 PR、已知問題與測試結果。
- 每批更新此文件；禁止把未完成的功能宣稱為已上線。

## v0.1.0 — 初始可操作原型

- 技術：零外部 runtime dependencies，HTML / CSS / 原生 ES modules，Node.js 僅負責本地靜態伺服器與建置。
- 五個頁面：工作總覽／填寫日誌／歷史紀錄／統計分析／系統設定。
- 視覺：參考圖色彩 `#EFF2F9`、`#E4EBF1`、`#B5BFC6`、`#6E7F8D`；深色文字確保對比；柔和浮凸按鈕、陰影、inset 欄位。
- 資料模型：`journals`（每位員工一天一筆，包含 `tasks[]`），`employees`、`projects`；儲存於 `localStorage`。支援備份及 CSV 匯出。
- 首次開啟為示範模式，首次儲存移除示範資料，避免混淆。
- 表單狀態、閱讀頁按日期群組、篩選、資料驗證、XSS escape、CSV 公式注入防護。
- 鍵盤焦點樣式與系統減少動態偏好；無額外網路請求／動畫框架。
- GitHub Actions 驗證與 Pages 部署工作流程；須由 repo 管理者在 Settings → Pages 選 GitHub Actions。

## 必須保留的限制聲明

1. 本機原型未串接 Google Sheets，跨裝置不共享，瀏覽器清除資料會遺失。
2. 選單不是登入與權限管理。正式公司環境必須由後端驗證登入者並授權。
3. GitHub Pages 的靜態前端**不可**內嵌 Google API 機密金鑰。
4. 動畫效能以 `transform` 與 `opacity` 為主；大型陰影會觸發重繪，低階裝置應視實測調整數量與模糊半徑。

## 下一批建議（v0.2.0）

- 驗證 Google Workspace 帳號與部門存取規則。
- Google Sheets 資料表結構（員工、日誌、工作明細、專案、版本與變更紀錄）。
- 伺服端資料操作：依真實登入者查讀／新增／修改，禁止客戶端自行宣告別人的身份。
- 失敗重試、重複提交去重、衝突處理、編輯紀錄與備份。
- 針對公司網域與 Apps Script 部署模式選擇可行的安全方案；先取得管理者核准與測試權限。

## 驗證方式

- `npm run verify`
- 320px、375px、390px、768px、1024px、1440px、1920px 檢查導覽和水平溢出。
- 新增、修改、跨日期切換、工時範圍、空表單、瀏覽器重整、匯出 CSV/JSON、還原、篩選及收合。
- Lighthouse／Performance 面板評估首次載入與輸入回饋；實測無框架，但不保證所有裝置都達固定 FPS。

## v0.2.0 — Google Sheets / Apps Script 雲端層（獨立 PR）

- `main` 確認已合併 v0.1.0 PR #1，開發分支單獨提交，**未替使用者 Merge**。
- GitHub Pages 繼續是 `localStorage` 本機展示版；公司雲端版需部署到 Apps Script HTMLService，*不能*把 Apps Script 私密設定貼到 GitHub Pages。
- `apps-script/Code.gs`：7 個分頁的 schema v2、手動初始化、`Session.getActiveUser` 同網域 email 身分與 Employees allowlist、staff / manager / admin 查閱／編輯規則、按月讀取、LockService 寫入鎖、expectedRevision 樂觀鎖、requestId 去重、工作細節 append-only 版本與 Audit。
- `src/cloud.js` + `src/app.js`：當 `google.script.run` 存在時啟動雲端模式；登入中／失敗狀態、儲存同步、更新、跨月讀取。雲端錯誤保留草稿，不能用本機寫入或 JSON 匯入偷渡資料。
- `scripts/build-gas.mjs`：將零相依 ES modules 轉成 `dist-gas/Index.html`，另附 `Code.gs`／`appsscript.json`。此檔案不需加入版控，建置產出即可。
- `tests/apps-script.test.mjs`：使用 Node vm + Sheets/Session 模擬驗證權限、資料衝突、重試、日誌讀寫及注入過濾。完整驗證 `npm run verify`。
- 正式部署及現場驗收：[`docs/GOOGLE_SHEETS_DEPLOYMENT.md`](GOOGLE_SHEETS_DEPLOYMENT.md)。

### 尚未完成／不得宣稱完成

1. **未在公司 Google Workspace 實際授權或部署**，無真實 Spreadsheet ID；未進行端對端 Google 身分驗證或正式環境效能驗證。
2. 個人 Gmail、跨公司網域或空 `Session.getActiveUser().getEmail()` 都不能用身分下拉選單代替，必須使用可驗證的授權方式才能上線。
3. 使用 Sheets 進行大量月度讀取並非資料庫最佳化；本批適合低量員工紀錄試行，資料量增長時評估分頁、索引或專用資料庫。
4. 管理員新增員工／專案仍需由受控 Sheets 操作，不提供公開前端編輯名單的寫入端點；資料備份政策需公司自行確認。

### 後續 v0.3.0 候選

- 完成真實 Workspace 帳號／角色／網域驗收後再提升管理 UI。
- 安全的管理員專案／員工維護流程、部門權限、離職停用。
- 版本衝突前端差異顯示、同步載入體驗、時區與操作稽核強化。
- 備份／匯入遷移、月度大資料量效能測試與部署自動化。

## v0.3.0 — 團隊管理與角色權限（獨立 PR）

- 已核對 v0.2.0 PR #2 合併至 `main`，無開啟中的 PR；從合併 commit `ec9cf253844adae8891f72271d72eee07a415b35` 繼續。
- `apps-script/Code.gs`：schema v3；Departments、新增員工/部門/專案的 CRUD（soft deactivate）、admin-only 伺服端 API、角色權限與部門可見範圍、ID／email 唯一、防最後管理員鎖死、衝突／重送保護、Audit 記錄。
- **資料遷移是明確操作**：既有 schema v2 必須先備份，使用公司管理員在 Apps Script 編輯器執行 `upgradeWorkPulseV3_()`，再發布新版；不會自動重設或刪除既有工作日誌。新公司可以執行 `setupWorkPulse_()` 建 v3。
- `src/admin.js`：雲端管理員專用的員工／部門／專案維護 UI；載入、建立、編輯、停用、同步、錯誤保留、角色選擇、部門指定。原本 GitHub Pages localStorage 展示功能不更動。權限仍由後端檢查，不信任 UI 隱藏。
- `scripts/build-gas.mjs`：加入 `admin.js` 打包；修正 HTMLService 初始 script 位置，避免 DOM 尚未存在就初始化。
- `tests/apps-script.test.mjs`：原本 9 個後端測試 + 新增 7 個管理、遷移、權限測試，連同 7 個前端資料測試共 **23 個**。`npm run verify` 通過；Chromium 離線載入 Apps Script HTML + 模擬 `google.script.run`，檢查管理員流程和七種螢幕寬度。
- 部署／角色／遷移詳見 [TEAM_ADMIN.md](TEAM_ADMIN.md)、[GOOGLE_SHEETS_DEPLOYMENT.md](GOOGLE_SHEETS_DEPLOYMENT.md)。

### v0.3.0 尚未完成（不可宣稱正式上線）

1. 未取得公司 Google Workspace 身分驗證或正式試算表 ID，尚未做真實雲端端對端測試；模擬 API 不代表真實 Google 授權已通過。
2. 版本遷移尚未在公司真實既有表格執行；正式環境執行前必須備份。
3. 尚未實作細緻的「主管審核日誌」、「多層部門管理」、批次人員匯入、人事歷史快照或大量工作日誌優化。
4. 團隊管理只在 Apps Script 雲端模式可用；GitHub Pages 仍為本機原型。

### 後續 v0.4.0 建議

- 月度彙總、部門與人員統計、查詢與 Excel / CSV 匯出；先確認資料存取政策與效能。
- 管理員稽核檢視、主管審核需求評估、支援多人使用的資料備份及跨月索引優化。

## v0.4.0 — 月度報表／進階查詢／Excel 匯出（獨立 PR）

- 先核對 PR #3 已合併至 `main`（起始 commit `21cf751ce61cedb1bf936002c1c3861ff12f60dd`），當時沒有其他開啟中的 PR。本批從該合併版本的獨立分支開發。
- `apps-script/Code.gs`：新增 `wpQueryReport` 唯讀報表 API，沿用 schema v3、伺服端 OAuth Session / Employee allowlist / role+department 權限；支援最多 366 天跨月日期、員工/部門/專案/類型/狀態篩選，排除舊版 Tasks revision。超過 1,500 份日誌或 10,000 項工作時拒絕大型回傳。
- `src/reports.js`：純函式計算工時、件數、完成率、日期、員工／部門／專案彙總，CSV 純文字安全匯出。
- `src/xlsx.js`：零相依真正 XLSX/OOXML 多工作表輸出（含凍結首列、標題底色、欄寬與欄位篩選）；文字一律用 inlineStr，防止公式被當指令。
- `src/report-ui.js` + `src/app.js`：統計分析頁改成可選日期區間／跨月／員工／部門／專案／狀態，支援本月／上月／近 90 天快捷、重新查詢與 CSV/XLSX 下載。雲端篩選變更後，直到 API 成功回傳前不可匯出舊結果；GitHub Pages 仍本機演示。
- `src/cloud.js`：增加 `wpQueryReport` 白名單。`scripts/build-gas.mjs` 加入新模組。新增 `docs/REPORTS.md` 操作／權限與驗收指南。
- 驗證：`npm run verify` 通過 **33/33**；Python `openpyxl` 成功讀取六張 XLSX 工作表、繁體中文、凍結標題、篩選及公式純文字；Chromium 使用離線載入與模擬登入測試，於 320/375/390/768/1024/1440/1920px 沒有水平溢出；雲端模擬確認查詢參數與匯出行為。
- **沒有對正式 Google Sheets 進行寫入或部署**；schema v3 不變，若已是 v3 不需執行資料遷移。

### 後續 v0.5.0 候選

- 下班草稿自動儲存、快速複製昨日工作、常用項目、鍵盤操作與低階手機效能。
- 大量工作日誌的索引／分頁／快取評估，主管審核操作及資料備份排程；視公司授權情況再決定正式部署與審核流程。


## v0.5.0 — UX 穩定性與快速填寫（獨立 PR）

- 基於 v0.4.0 PR #4 已合併的 `main` commit `53511d3018b3ec9e9ee1db8f7eddb215cd71917b` 開發；合併前沒有開啟中的 PR。
- `styles.css`：文字全面提升一級、主字級 16px、輸入欄位 16px；透過 `minmax(0,1fr)` / `min-width:0` / overflow 限制長文字只影響自身，固定 sidebar 與主內容格局；導航顯著選取狀態（灰藍柔和背景與左側細線）；手機導覽斷點提早為 900px。保留 transition/transform 與 reduced-motion。
- `src/quick-entry.js`：未提交草稿讀寫、到期與帳號隔離；本機 localStorage、雲端 sessionStorage；常用工作範本上限 10 個；讀取已載入日誌中同人最近前一筆；複製重設結果、完成狀態和時數。
- `src/app.js`：填寫頁新增快速工具、常用工作、捨棄／還原草稿、Ctrl/Cmd+S／Ctrl/Cmd+Enter；確認正式儲存成功後才清除草稿。雲端儲存失敗保留草稿，未改變既有伺服端授權政策。
- `src/report-ui.js`：日期快速範圍增加 aria-pressed 與醒目選取樣式；團隊子頁籤維持 aria-selected。
- `scripts/build-gas.mjs` 加入 quick-entry 模組；`package.json` 版本 v0.5.0。Google Sheets schema v3 不變，無須遷移。
- `tests/quick-entry.test.mjs` 新增 7 項；`npm run verify` 共 40 項單元測試通過。Chromium 離線／模擬雲端在 320–1920px（12 種寬度）檢查布局；強制超長員工／專案／工作標題；測試草稿暫存／還原、複製、快捷鍵與儲存清除。詳見 [UX_STABILITY.md](UX_STABILITY.md)。

### 本批限制／下一步

1. **沒有在公司真實 Google Workspace 執行部署**；現有 Google Sheets schema v3 不變，虛擬 Workspace API 測試不等於正式授權驗收。
2. 雲端版草稿與範本只在當前分頁，且 sessionStorage 會留在重整後的同一分頁；不是跨裝置同步與企業長期儲存。共用裝置要另做帳號安全稽核與作業政策。
3. 近期工作只會搜尋已載入月份，跨月缺漏時不會擅自讀取未授權紀錄；複製與套用範本都不直接提交。
4. 大量記錄的分頁、正式登入實測、主管審核與備份仍屬後續批次。

## v0.6.0 — 主管審核工作流（PR #6）

- 核對 v0.5.0 PR #5 已合併，起始 main commit `0a5399fefec170541d9a4a2779dc8839c773b790`，開發時無待處理 PR；基於獨立 `feat/workpulse-v0.6.0`。
- `apps-script/Review.gs`：新增可選式審核，schema v4 `Reviews` append-only 事件、Meta 開關與版本、使用者與部門後端授權、本人提交／主管通過或退回、自我審核禁止、版本鎖與 idempotency；斷線後同一 requestId 重送可回傳日誌，且重送前重新檢查使用者的部門權限；不允許在仍有 submitted 日誌時停用功能。
- `apps-script/Code.gs`：初始化 v4，讀取與儲存整合審核狀態；送審與通過後鎖定寫入，退回才重新可編輯；保留舊 `Tasks`／`Audit`。
- `src/review-ui.js` 和 `src/app.js`：新增主管審核導覽／工作台、員工提交按鈕、歷史狀態與原因、事件歷程，以及管理員的啟用開關。原本簡約浮凸色彩維持，行動版防止長文字溢出。
- `scripts/build-gas.mjs`：加入 review-ui 模組並輸出 Review.gs；`src/cloud.js` 只允許明確列出的審核 API；`package.json` v0.6.0。
- 由既有 v3 資料升級**必須先備份**、管理員從 Apps Script 編輯器手動執行 `upgradeWorkPulseV4_()`；v2 應先經 v3。新公司可用 v4 初始化。流程見 [REVIEWS.md](REVIEWS.md)。
- GitHub Pages 不具公司身分與後端寫入，**沒有真實主管審核能力**；Google Workspace 真實授權、多人端對端與資料備份仍未正式驗收。
- 完成後以 `npm run verify`（54 項）與 GitHub Actions 做完整驗證；真實 Workspace／Sheets 仍需部署後獨立測試。

## v0.7.0 — 簡化姓名填寫／管理員維護（PR #7）

- 使用者明確取消主管與審核工作流。一般人員僅需姓名下拉選擇、填寫與調閱；管理員可新增／停用使用者並刪除工作日誌。
- 基於 v0.6.0 PR #6 已 Merge 的 `main` commit `6e9fd8998f1aeb8881a1a1cc7d069826152a3e2b`，獨立分支 `feat/workpulse-v0.7.0-simplify`，**等使用者 Merge 後再進下一批**。
- `apps-script/Simple.gs`：共享姓名 public API（讀寫、月份讀取、報表）、Google Session owner-only API（員工名單、新增／停用、刪除日誌）。公開 API 的選姓名不是身分驗證；資料一律透過 Apps Script 後端驗證格式與版本。
- 刪除採 Audit `journal.deleted` 事件的邏輯刪除，可稽核且普通查詢與報表不再回傳已刪除紀錄；前端按鈕另有確認視窗與輸入「刪除」驗證，後端仍獨立進行管理者驗證。
- `src/admin.js`：簡化為管理員名稱與狀態維護；`src/app.js` 移除主管導航、審核操作及歷程、使用新的 `wpShared*` API。現在 GitHub Pages 仍本機展示模式。
- 管理者 Google 帳號為 `hello.murui.lab@xicloudpay.com.tw`；目前連接 Google Drive 的帳號不同，**不得把資料建在私人 Google Drive 或聲稱已建立公司試算表**。
- 此批仍沿用 v4 單一 Google Sheets 工作簿，尚未實作月份自動分檔（預計 v0.8.0）、正式管理員身分與雲端端對端驗證（v0.9.0）、整體上線效能與備份（v1.0.0）。
- 詳細規劃、部署注意與公司身分安全條件見 [SIMPLIFIED_WORKFLOW.md](SIMPLIFIED_WORKFLOW.md)。


## v0.8.0 — Google Drive 分月建檔／雙入口正式部署準備（PR #8）

- 核對 PR #7 已 Merge；本批基於 main commit b8426bc744a5db9e4cceb72a0b6cb3d7b9d52eac，使用獨立分支 feat/workpulse-v0.8.0-monthly-deployment，等待使用者 Merge 後才進行下一批。
- 核心資料：每月第一次儲存會以指定公司的 Google Drive 擁有者身分建立 WorkPulse_YYYY-MM 原生 Google Sheets。WorkPulse_Control 保留 Employees、Projects、MonthIndex 等資訊；各月份含 Journals、Tasks、Requests、Audit、Meta。
- apps-script/Core.gs：移出舊版 Code.gs 的必要共用函式，只提供查詢與寫入基本功能，沒有舊主管審核與管理員 API。apps-script/Monthly.gs：月檔索引、同月建檔去重、跨月份範圍、所有權檢查與安全遷移。apps-script/Simple.gs：訪客姓名填寫、月檔儲存與查詢、跨月報表。apps-script/Owner.gs：只在私人管理員專案部署的新增／停用使用者與日誌刪除 API。
- scripts/build-gas.mjs 產生 dist-gas/public 與 dist-gas/admin 兩份各自獨立的 Apps Script 發布包，先刪除舊輸出防止意外公開上一版管理員程式。公開版只包含 Core、Monthly、Simple、Index、manifest；私人版另外包含 Owner。舊 Code.gs/Review.gs 不再部署。
- src/app.js 新增 private portal 驗證機制；必須先成功從私人端取得 wpOwnerBootstrap 才顯示管理選單。管理員刪除請求指定日誌 ID、日期與版本。
- Apps Script 私人編輯器可執行 workPulseInitialize：在設定的公司管理者雲端建立資料夾與控制 Google Sheets，使用 WORKPULSE_ADMIN_EMAIL、WORKPULSE_ALLOWED_DOMAIN、WORKPULSE_SHEET_ID、WORKPULSE_FOLDER_ID。已有舊 v4 資料時要求備份，再用 workPulseMigrateLegacy 遷移，不會自動清除。
- tests/monthly.test.mjs 使用模擬 Google Drive/Sheets 驗證空月份不建檔、兩個月不同檔案、跨月查詢、重複請求、版控、刪除權限、擁有者雙重驗證、備份遷移及初始化。歷史 Code/Review 的測試分離為舊版相容測試。
- **正式公司 Google Drive 尚未連線**：目前 ChatGPT 的 Google Drive 連線經檔案擁有者驗證是其他 Gmail；本批沒有在 hello.murui.lab@xicloudpay.com.tw 建立任何資料，也未取得 Apps Script 真實 /exec 部署網址。模擬測試與 CI 不代表正式上線。
- 人員選姓名不是身分驗證；公開網址使用者可能選別人姓名查閱／修改。使用者要求保留這個簡便模式，但應避免放入機密資料或無控制地散佈網址。
- 詳細操作以 docs/DEPLOYMENT_V080.md 為準：由公司帳號建立私人和公開兩個獨立 Apps Script 專案、同步 Script Properties、只發布不同權限包、實際驗證匿名讀寫和管理員刪除、備份及資料恢復。
- 下一批優先進行**公司帳號授權後的端對端驗收**、備份、跨專案競態與大量工作日誌性能測試。開發流程依舊：每批測試 → PR → 使用者 Merge。

## v0.9.0 — 出勤表／加班費與公司維護帳號（PR #9）

- 起始 main 已含 v0.8.0 PR #8（commit 0477bab78fa8941c454f992055beac5eef862a12），獨立分支 feat/workpulse-v0.9.0-attendance。
- 新增出勤頁，位於工作總覽後，與工作日誌共用人員下拉清單。每日日期、星期、上班及下班時間、休息分鐘、出勤日別、加班時數及估算費用、請假種類與時數、備註。月統計：總工時、加班時數、加班費、應出勤天數、請假天數與請假時數。
- apps-script/Attendance.gs / AttendanceSave.gs：按月在 Google Sheets 新增 Attendance 分頁，資料版本、重送去重、時間驗證與費用計算。apps-script/OwnerAttendance.gs 僅私人版可存取，依員工和月份設定月薪基準及應上班天數，控制表新增 AttendanceSettings。
- 依勞動部官方資訊計算一般月薪制平日（4/3、5/3）、休息日（4/3、5/3、8/3）、國定假日另發一天工資及超時部分；例假、變形工時、時薪制、週工時和國定假日調班需人工核對。未設薪資時不虛構加班費。
- 設定 WORKPULSE_OPERATOR_EMAIL 可允許 design.dev@xicloudpay.com.tw 在授權及共用 Drive 權限下使用私人管理介面；首次初始化與遷移仍由 hello.murui.lab@xicloudpay.com.tw 主責，不因同一網域自動分享權限。
- 網站 UI 延續灰藍色柔邊、主要文字 16px、卡片 min-width 0 及明細內部橫向捲動；手機底部導航增加可水平捲動避免擠壓。
- 既有公司月檔採懶增 Attendance，控制表由私人編輯器執行 workPulseUpgradeAttendance 安全補建設定表。部署與驗收見 ATTENDANCE.md。
- 尚未取得公司 Google Drive 的可核對寫入權限，Google Workspace／跨裝置端對端、歷史資料和真實工時排班未正式驗證；不得宣稱已上線。


## v0.9.1 — Merge 後 Pages 部署及月薪臨時試算（PR #10）

- 已查 PR #9 於 2026-11-26（臺灣時間）真正 Merge，main= b40c41d965cc530652fc85e5befae8e3e3d31820。main 的 check/build 成功，但 deploy-pages 回 HTTP 500；重跑相同 workflow 的失敗 job 因重複 github-pages artifacts 而失敗。v0.9.1 上傳與部署改為每次 run_id/run_attempt 唯一 artifact 名稱；需 Merge 後下一個全新 workflow push 才能實際驗證 Pages。
- 使用者將「薪資基準待設定」改成會計在出勤頁面當次輸入的框。frontend src/attendance-state.js 使用純記憶體 temporarySalary，不走 localStorage/sessionStorage 或 API；離開頁面、換員工或月份清除。src/attendance-ui.js 逐格更新每日、當日預覽與月度金額，輸入框不失焦。
- src/attendance.js attendanceSummary 不再信任任何 persisted overtimePay，一律按當前輸入月薪基準重算；無月薪且涉及加班則呈現待設定，沒加班則 0 元。
- apps-script/AttendanceSave.gs 明確禁止月薪或 overtimePay 欄位上傳，新出勤記錄只存工時／請假等，Google Sheets 的歷史 overtimePay 欄位新寫入會留空。Attendance.gs 的 public wpAttendanceLoad 與 private wpOwnerAttendanceConfig 均不回傳舊版月薪／加班費。OwnerAttendance.gs 只儲存 expectedDays，拒絕儲存月薪。舊 localStorage 展示紀錄也在讀取時移除已保存的薪資與試算欄位。
- **正式公司資料未改動**，如果已由 v0.9.0 真的存過工資或加班費，原 Sheets 儲存格、歷史版本或備份仍可能有舊資料。需公司擁有者自行核對、備份後再清理；本次只阻止後續洩漏，不能宣稱完全刪除。
- CI、Pages 部署及實際 Google Workspace 尚需分別驗證，PR 不自動合併。

## v0.10.0 — 會計月度試算、日期懸浮視窗與 Excel（PR #11）

- 基於 v0.9.1 合併後 main 252c79e45a4473fcc46ab3933e4cdec44c044827，分支 feat/workpulse-v0.10.0-payroll-export。
- 出勤頁臨時月薪欄位旁新增「開始試算／匯出 Excel」，日期 modal 依瀏覽器本地日期預設上個完整曆月；支持跨年、閏年、大小月及自訂起訖日（最多 366 日），禁止未來日期。
- apps-script/AttendanceRange.gs 新增不攜帶薪資的單一人員跨月份唯讀查詢。Apps Script 公開與管理員發布包都需包含此檔，前端 src/cloud.js 已加入方法白名單。
- 前端 src/payroll.js 純函式組合整段日期（含缺資料日），只在記憶體中估算加班費，標記缺資料與例假人工核算，避免零時數假象。
- src/payroll-ui.js 在前端建立無障礙日期懸浮視窗、查詢預覽與本機 XLSX 下載，不將輸入薪資傳至後端。
- src/xlsx.js 新增 buildStyledXlsx，對既有簡易 buildXlsx 保留相容；src/payroll-xlsx.js 使用富格式 OOXML 編製彩色總覽／逐日明細／計算依據，包含凍結列、打印設定、數值格式、公式與跨表引用，Excel 改總覽 B6 月薪可重算。
- tests/payroll.test.mjs 與 tests/monthly.test.mjs 增加閏年、跨月、安全、缺資料與 OOXML 驗證。真實 Google Workspace、Excel 現場開啟與行動版瀏覽器需公司完成部署驗收。
- 報表下載至會計裝置後有機密薪資，應限制權限。WorkPulse 網頁和共用 Sheets 不保存計算薪資資料。
- 交付文件：docs/PAYROLL_EXPORT.md；待使用者自行 Merge PR #11。

## v0.10.1 — 模組檔案結構與出勤深連結初始化（PR #13）

- 以 PR #12 已合併且 Pages 成功部署的 main（a63df999dc2c290e52f43f31b470d933e607619f）建立獨立分支 fix/workpulse-v0.10.1-structure-attendance-boot。
- 原本 `src/app.js` 本機模式只在頁面切換時啟動出勤查詢；直接 `#/attendance` 或 F5 刷新會讓 attendanceState.phase 持續 idle 並顯示「正在讀取出勤資料」。現在用 `src/app/attendance-lifecycle.js` 統一啟動，直接落地載入本機出勤；GAS 雲端則待 bootstrap 完成才載入，所有入口一致。
- `attendance-state.js` 使用遞增查詢序號，只允許最後一次人員／月份查詢覆蓋資料，防止併行導致舊資料回寫。
- 原始碼依功能拆到 `src/features/{journals,attendance,payroll,reports,admin}`；共用工具放 `src/shared`、雲端 API 放 `src/services`、主介面整合放 `src/app`，入口 src/app.js 只 import 新主程式。
- CSS 拆分為 styles/index.css 加 8 個功能 CSS layer，瀏覽器透過 @import 依順序載入，GAS builder 依相同順序直接拼接 CSS 到 Index.html。
- Apps Script 原始檔移入 `shared`、`journals`、`attendance`、`admin`、`legacy` 資料夾；發布時仍產生 public／admin 分離且檔案平面化的 dist-gas，不混入舊版管理員 API。歷史測試與部署建置腳本均已更新路徑。
- 新增直接 deep link 本機／雲端回歸與資料夾結構測試。詳細架構 docs/ARCHITECTURE.md。未操作 Google Drive 公司正式資料。

## v0.10.2 — 路由模組與雲端載入穩定性（PR #14）

- main 已包含 v0.10.1 PR #13，並已成功完成 GitHub Pages 部署；本批分支 feat/workpulse-v0.10.2-stability。
- 將原本 `src/app/main.js` 的路由清單、Hash 解析與管理員導覽可見性抽至 `src/app/navigation.js`；報表日期驗證與期間快捷邏輯抽至 `src/features/reports/periods.js`。Apps Script 打包順序已加入新的前端模組，維持原有兩個獨立發行包。
- `src/services/cloud.js` 為 Google Apps Script 呼叫設置讀取 60 秒、寫入 90 秒的等待期限與回應去重。載入失敗會顯示可手動重試的錯誤狀態，絕不自動重送寫入 API。
- `src/app/main.js` 加上 bootstrap 重試請求序號以及月份讀取最後請求保護，避免網路回應順序顛倒造成過時資料覆蓋。出勤 loader 額外在未預期拋錯時進入 error 畫面。
- 增加路由／報表日期／雲端讀寫逾時／Bootstrap 重試的 Node 回歸測試；GitHub Actions 額外增加 Headless Chrome 的窄螢幕、桌面路由煙霧測試，成功才建 Pages artifact。
- 不調整既有 Google Sheets Schema、薪資暫時試算、權限架構與 UI 主題。正式 Workspace 部署仍待公司帳號驗收。

## v0.10.3 — 名稱編輯、管理員專案與出勤排版（PR #15）

- 本批來自成功合併且 Pages 已部署的 v0.10.2 main，獨立分支 feat/workpulse-v0.10.3-edit-names-layout。
- 展示版新增「編輯人員名稱」、「編輯專案名稱」內嵌輸入框；原員工 ID 不變，本機專案更名會連同已儲存日誌與常用範本文字更新。
- 雲端 Admin 原本可以編輯姓名，此批新增專案管理分頁與私人 `wpOwnerSaveProject`（新增／更名／停用）和各項伺服端安全檢查；公開 Apps Script 封包不包含私人 API。
- 雲端歷史日誌仍保存原本專案名稱。歷史紀錄保留舊標籤並允許回編，新紀錄限用目前啟用專案。
- 出勤薪資試算卡片移至明細後、勞基法公式前；公式卡片改緊湊；頭部模式改明確「展示版／共用／管理員」。
- 不更改 Google Sheets schema，不擅自操作公司 Drive。須在公司管理員正式部署後驗證 private `OwnerProjects.gs` 的寫入權限。

## v0.11.0 — 外勤手機 UI／全站人員／動態工作類型（PR #16）

- branch feat/workpulse-v0.11.0-field-mobile 自 v0.10.3 已成功合併與 Pages 部署的 main 建立。
- `src/app/person.js`：用穩定 ID 於 localStorage 保存已選人員，右上角只顯示最後兩字，點開自訂名單。明確人員變更同步至工作日誌、出勤表、歷史查詢、報表。選姓名不是驗證。
- `src/app/main.js`：手機外勤首頁採大面積功能入口，mobile 導覽不含 insights/settings，且阻擋手機深連結進入這兩頁。日誌第一欄使用工作類型，工作名稱改向下相容資料欄，歷史內容保留。
- `src/features/journals/categories.js` 及 `src/features/journals/data.js`：本機工作類型新增／改名、舊日誌映射及 JSON 匯入相容。
- `apps-script/shared/Core.gs`：公開讀取的 `wsCategories_`、`wsCategoryRevision_` 讀取 Meta JSON，保留預設 `WP_CATEGORIES`。
- `apps-script/admin/OwnerCategories.gs`：管理員私人變更清單、LockService + revision + requestId + Audit；公開 GAS 不包含修改函式，並不改動月表 schema。
- `src/app/loading.js` + `styles/field-mobile.css`：雲端請求統一果凍式浮層；900px 以下手機隱藏薪資／法規卡，但保留出勤操作；一般文字禁止圈選與複製，文字編輯欄保留正常操作。
- `src/features/journals/description-memory.js`：每一個人員在單一裝置獨立記憶 35 筆已填寫／已儲存內容，手機執行內容輸入框有建議選單；沒有把建議額外寫入雲端。
- 細節及所有功能：[docs/FIELD_V011.md](FIELD_V011.md)。CI 與後端整合驗證需通過；真正公司 Workspace 部署仍須另行進行。


## v0.12.0 — 外勤弱網路與資料恢復

- 起始 main 305af6d063452626a475b9635587c12893cd10e7，已合併 PR #16；獨立分支 feat/workpulse-v0.12.0-field-recovery，不自動 Merge。
- `src/services/field-recovery.js`：工作日誌及出勤寫入的 per-tab 待同步；保留原始 requestId、expectedRevision 與內容；離線不發送、不自動重送；已知 CONFLICT 需人工核對；手動重送結果確認後移除待同步，使用者需重新查閱對應日期。
- `src/features/attendance/attendance-draft.js`：按人員日期保存未提交草稿，保留原 revision，成功提交才清除；提供捨棄按鈕。薪資維持記憶體試算。
- 連線狀態與待同步清單、同時讀寫載入提示修正、常用範本以工作類型／專案／執行內容區分。
- 限制：sessionStorage 不保證跨關閉分頁／裝置；禁用儲存僅記憶體；不支援離線冷啟動或背景同步；Chrome 窄螢幕改採精準 CSS viewport（320／375／390／430px）與桌面 1366px；手機實機及公司 Workspace 正式部署仍待驗收。
- 操作及驗收見 [FIELD_RECOVERY_V012.md](FIELD_RECOVERY_V012.md)；CI 狀態以 PR 最新提交為準。

### 後續路線（2026-11-26 使用者提供原始規劃，可靠性優先調整）
- v0.12.0：外勤弱網路與資料恢復；原規劃出勤月曆、前日時間複製、班表設定及異常提醒移至 v0.12.1。
- v0.13.0：會計結算週期、發薪日、缺漏／異常檢查、Excel 列印／公式保護與逐人匯出；薪資維持記憶體試算。
- v0.14.0：資料安全、刪除復原、備份／還原演練、版本衝突、權限與跨月效能。
- v0.15.0：公司 Google Workspace 正式部署與跨裝置驗收，須取得公司授權；公開展示與正式入口分離。
- v1.0.0：核心功能全數實際驗收才可稱正式營運；PWA 視 Apps Script 限制另列候選，不取代會計強化。


## v0.12.1 — 出勤月曆與區塊標題間距

- 基於已合併 PR #17 的 main f8d4332a9e16f55502b7ad558fa2ae1c67b777d0，分支 feat/workpulse-v0.12.1-attendance-calendar；不自動 Merge。
- 修復 .section-head.section-space 上方 margin 被覆蓋；紀錄清單、工作項目標題桌面 32px、手機 26px 上距。
- 出勤月曆以每人每月呈現已登記、請假、待核對、缺漏、今日及未來；點選日期進編輯。缺漏只對過去預計工作日提示，不等於曠職。週曆預設週一至五工作、六休息、日例假，國定假日與公司調班須管理員設定。
- 私人管理員每日班表覆寫存控制表 Meta 單列 JSON，獨立 revision／requestId、鎖定與 Audit；公開端唯讀，不改月表 schema、不自動修改已存出勤。應上班天數保留原手動設定優先，未設定時按日班表推算。
- 前日複製僅使用已載入同人同月前一天的上下班及休息分鐘；不複製請假、備註、日別。跨月第一天暫不支援。
- 異常提示包括班表日別不符、紀錄不全、工時與例假需核對；既有加班費公式維持不變，特殊班表仍人工核算，不自行認定合法班表。實際雲端部署仍待公司授權。
- Excel 下載在本機，不會自動上傳 Drive；原生月份 Google Sheets 的 Attendance 工作表寫入已實作但未正式驗收，薪資維持本機記憶體。若需自動匯出雲端須另行設計私人會計資料夾及權限。
- 下一批 v0.13.0 會計結算、缺漏核對、Excel 強化；v0.14.0 備份及安全、v0.15.0 正式 Workspace 驗收、v1.0.0 正式營運。

- 管理員未儲存的班表修改僅留在設定區，月曆與新出勤預設以最後已確認班表為準；Chrome 增加月曆點選與兩處區塊標題上距檢查。


## v0.13.0 — Excel 專屬計薪與出勤匯出

- 使用者明確決策：網站移除薪資輸入、即時金額及試算 UI；保留工時、加班時數、出勤月曆與勞基法說明（依原設計桌面顯示）。Excel 下載至本機，會計填寫薪資後手動放至公司私人 Google Drive；不新增自動上傳。此決策取代先前網站記憶體試算流程。
- 匯出視窗選人員、結算起訖（預設上一完整月份）、選填發薪日期；逐人查詢、檢查缺漏與異常後各自下載，不需關閉視窗；未來日期不納入，發薪日不可早於結算結束。日期與發薪日不寫入公司設定，也不跨視窗保存。
- 出勤明細讀取已確認資料與已儲存班表；依預計工作日標記缺漏，日別不符、例假出勤、跨午夜與異常工時需人工核對，不自動計薪。班表未設定依週曆推估，不等於法定排班。
- Excel 試算總覽 B6 空白且可編輯，金額公式在薪資有效輸入前留白；公式與資料工作表保護避免誤改（非加密、可取消保護），保留 A4 橫向縮放列印。出勤原始資料與薪資不回寫網站。僅加班費估算，不含完整薪資扣繳；有人工核對資料須人工補算。實際 Excel 開啟、公式重新計算與公司 Workspace 驗收尚需實測。
- 基於 PR #18 head ec8f52cfa66af98df98e17d736a2c76e4b2047ae（尚未合併時建立 stacked branch feat/workpulse-v0.13.0-excel-only），PR #19 base 已改為 main 以觸發現有 CI；先 Merge #18，再檢查 #19 的 diff／CI 並 Merge #19；不自動 Merge。
- 下一批 v0.14.0 資料安全、備份與營運維護；v0.15.0 正式公司 Workspace；v1.0.0 驗收。薪資匯出原則以本批為準。

- PR #19 CI 修正：桌面 Chrome 的匯出視窗測試失敗（attendance@1366, missing-export）。根因是靜態 src/app.js 未載入 payroll-ui.js，GAS 原已包含該模組。新增靜態入口 import，保留原測試並加驗查詢預覽及下載按鈕；結構測試確認兩套入口均包含模組。CI 以最新提交為準，未自動合併。


## v0.14.0 — 營運維護第一階段

- 基於 PR #19 已合併且 Pages CI 成功的 main b6f8f9031319e50b18f92077585ccd05d274ac2e；分支 feat/workpulse-v0.14.0-maintenance。不自動 Merge。
- 私人管理員控制台：按月查閱控制表當月／指定月份檔 Audit（合併後最多 100 筆）、已刪除日誌唯讀清單（最多 100 筆）。不返回日誌全文、不修改既有資料。公共封包無私人 API。
- 持有者限定單檔 Drive 原生副本：明確配置 WORKPULSE_BACKUP_FOLDER_ID，檢查持有者、私人分享及編輯／檢視權限，拒絕同營運資料夾；控制表或指定月份各自備份，requestId 防重複命名，來源與副本工作表／列數比對僅作初步檢查。非原子跨檔快照；建議暫停填寫再執行。未操作真實公司 Drive。
- 公開與私人 Apps Script 是不同專案，ScriptLock 不跨專案，不能宣稱全域多人互斥。刪除仍是稽核標記；直接恢復至正式資料、跨專案寫入序列化、自動排程及完整還原演練留 v0.14.1，禁止自動覆寫正式資料。詳見 [MAINTENANCE.md](MAINTENANCE.md)。
- 薪資仍僅 Excel、本機下載手動存 Drive。

- 響應式：900px 以下出勤明細採逐日卡片，桌面保留完整表格；底部導航均分、44px 以上主要觸控區、16px 表單、safe-area 與浮動提示位置調整；原本手機隱藏會計與法規區的決策維持。Chrome 加驗導航無溢出、觸控高度與輸入字級；iOS/Android 鍵盤、旋轉與觸控仍需實機驗證。

- 備份新增模擬 Drive 複製成功、同 requestId 重試、拒絕額外分享者及正式索引不變測試。GAS viewport 同步 viewport-fit=cover。備份權限驗證不能代替實際 Drive 管理員檢查（含父層分享）。稽核 selected: 人員僅代表選取的姓名，不能當成登入身分證明。


## v0.14.1 — 定期備份、內容核對與復原準備

- 基於 PR #20 已合併、Pages CI 通過的 main fff629f5f163f96bc854a6e2029b99fcaca9f6ba，分支 feat/workpulse-v0.14.1-backup-recovery，不自動 Merge。
- 每日備份排程：僅由資料持有者登入私人 Apps Script 編輯器執行 workPulseInstallDailyBackup，先配置私人 WORKPULSE_BACKUP_FOLDER_ID；03:00–04:00 台北時間為預設觸發區間（Google 調度非精準分鐘）。控制表、已存在的當月、上月及每日輪替一個較舊月份；未自動刪除備份。每日日期與目標作命名去重；同日重試若來源已變動，拒絕宣稱驗證成功。管理員可看到最近一次結果；移除用 workPulseRemoveDailyBackup。私人封包額外 script.scriptapp scope，公開封包不增加。
- 備份核對已由列數提升為已知 schema 欄位的儲存格值前後比對（最多 250000 格），非公式／格式／ACL 完整驗證、非跨檔原子快照；來源變動拒絕確認，不自動刪副本。觸發器需符合已登記 UID 及持有者 effective account。未安裝真實觸發器、未操作公司 Drive。
- 管理員可查閱已刪除日誌快照、檢查同人同日正式紀錄衝突、下載 JSON 人工核對；不變更正式資料，不自動解除刪除標記。跨專案寫入互斥未完成，直接復原與完整還原演練移至 v0.15.0 的正式環境驗收前置；普通使用者以姓名選取並非登入驗證。
- 月份與跨月報表以 journalId 建立 task index，避免每份日誌掃描全部工作明細；保留 revision 過濾及原有查詢上限，無真實大型資料量基準測試。
- 使用者確認將所有行動版提升納入正式路線，見 [ROADMAP.md](ROADMAP.md)。工作日誌及出勤正式保存仍使用公司 Drive 原生分月 Sheets；GitHub Pages 本機版不會自動上傳。薪資只在下載 Excel 處理。

## 已確認後續路線（v0.14.1 起）

- **v0.14.2 — 行動版操作體驗深化**：固定底部儲存／新增操作區，顯示草稿與正式儲存狀態；VisualViewport 鍵盤避讓與焦點／安全區；人員、工作類型、專案及歷史篩選 Bottom Sheet（鍵盤、焦點、返回與無障礙）；一般讀取 Skeleton 骨架與錯誤重試，正式寫入仍保留果凍浮層；平板獨立雙欄／橫式版型。所有既有手機隱藏功能限制維持。加驗 320–430px、平板 768/820/1024px、桌面、橫向及減少動態，真實 iOS Safari／Android Chrome 鍵盤與觸控需實機驗收。
- **v0.15.0 — 正式公司 Workspace 部署與資料安全驗收**：正式資料持有者及維護授權、雙入口權限與一般共用姓名的風險驗收；評估並落實單一可信寫入路徑，避免兩套 GAS 的 ScriptLock 互斥缺口。停寫演練與獨立測試還原、正式 Drive 備份排程驗證、跨裝置測試、Excel 實機測試。未完成前不得提供自動覆寫正式紀錄的復原按鈕。
- **v0.16.0 — 進階離線與 PWA**：IndexedDB 持久草稿、離線快取、重新連線管理；按人員／裝置隔離、資料清除與保留政策、未確認寫入去重及衝突防護；先驗證 Apps Script iframe／service worker 可行性，不承諾完整離線冷啟動。若限制無法克服，評估獨立前端與受控 API。不得將本機暫存當作正式備份。
- **v1.0.0 — 正式營運驗收**：功能、資安、備份／還原、實機、權限及文件通過後再標記正式營運。


## v0.14.2 — 行動版操作體驗深化

- 基於已合併 PR #21 的 main 7e85c701b95fbeb02f316efdbf77e64e2726d381，分支 feat/workpulse-v0.14.2-mobile-workflow，不自動 Merge。
- 手機固定底部日誌新增／正式儲存與出勤儲存操作區，委派既有事件，不另行寫入；顯示暫存提示。鍵盤以 VisualViewport、可編輯焦點及可見高度推估，遮擋時隱藏底部操作與導覽；手機實機、旋轉及瀏覽器差異待測。
- Native dialog Bottom Sheet：全站人員選擇、日誌人員／工作類型／專案、歷史人員／狀態及出勤人員；沿用 select 原生 input/change 與既有人員切換規則；桌面和不支援 dialog 的瀏覽器保留舊控制。Escape/關閉、原生 modal 焦點限制，切換頁面清除。
- bootstrap／月份／出勤讀取改頁內 skeleton，其餘讀取保留有遮罩的骨架浮層；寫入果凍浮層不變。月份讀取暫時隱藏舊表單，避免對錯誤月份操作。保留逾時與錯誤提示、重讀；尚未全面非阻塞化。
- 700–900px 平板雙欄首頁與日誌摘要；901–1100px 緊湊桌面單欄。原手機隱藏統計／設定／會計原則不變。Chrome 加入 768/820/1024px、固定操作與抽屜選項測試；真實手機觸控、鍵盤及橫向／減少動畫完整驗收仍待完成。
- 公司帳號所有權與 Firebase Spark 備份選項詳見 [STORAGE_STRATEGY.md](STORAGE_STRATEGY.md)；不新增外部資料傳輸，未修改正式公司 Drive。v0.15.0 須先選定公司控制的資料持有與權限設計、處理跨專案寫入互斥、實際驗收。v0.16.0 進階離線仍保留。

- 讀取骨架期間阻擋新增／切換人員與日誌寫入，避免未確認月份的競爭；鍵盤隱藏導覽時不把 dock 高度寫為 0，出勤錯誤提供重新讀取按鈕。Chrome 探針於互動後再檢查 JS 錯誤。


## v0.15.0 — Google Drive 正式部署準備與行動細節

- 使用者確認 Google Drive／Sheets 唯一雲端方案，不採用 Firebase Firestore，取消原先候選第二備份，不增加外部資料庫；維持本機 Excel 計薪與手動 Drive 保存。資料持有以公司管控 My Drive 帳號為現階段相容方案；Shared Drive 尚未支援。
- PR #22 最新 CI 通過但建立本批時未合併；基於其 head 2fcec48da6c68077b746e6d58313667d1687fe1a。分支 feat/workpulse-v0.15.0-drive-readiness，PR 目標 main，先合併 #22 再本批，不自動 Merge。
- 私人編輯器新增 workPulseDeploymentCheck：唯讀檢查公司存取設定、控制表 schema、資料夾／控制表擁有者及分享初步檢查、索引、獨立備份資料夾及最近成功紀錄，不宣稱正式驗收。未連接公司 Google Drive、不建立真實檔案或觸發器。
- 兩套專案可設 WORKPULSE_ACCESS_MODE=domain，公司 Google 登入無法辨識時拒絕讀寫。預設 legacy 保留既有姓名共用模式供相容；正式上線須核對實際 Workspace 政策。domain 只確認網域成員，仍可選別人姓名，不是每員工資料隔離。正式模式日常日誌與出勤寫入只走 public bundle，私人 admin bundle 的日常寫入拒絕；控制表 Meta 共用停寫標記，兩套新版日常寫入均拒絕。資料持有者執行 workPulsePauseFieldWrites / workPulseResumeFieldWrites，domain 下刪除須停寫至少 10 分鐘並人工確認舊部署與執行已停止。這不是跨專案原子鎖或完整交易保證，直接還原仍禁止，管理員設定競爭仍須驗收。
- 手機 Bottom Sheet 增加搜尋／無結果、狀態及假別選擇；狹短橫向排版、可視高度限制、焦點樣式與縮放區分；明確本機提示與出勤草稿狀態。Chrome 新增 667×375、844×390 及搜尋驗證，實際 iOS/Android 鍵盤、觸控仍待驗收。
- 正式部署前使用 [DEPLOYMENT_V015.md](DEPLOYMENT_V015.md)，下一階段 v0.15.x 真實公司授權、正式員工身份與跨裝置／備份還原演練；v0.16.0 持久草稿、離線與 PWA，v1.0.0 正式驗收。Firebase 不再列為候選。


## v0.15.1 — Google Drive 驗收工具與本機移轉準備

- 基於已合併 PR #22/#23、main Pages CI 通過的 c93c440bbe23361264f0ce2880c75f461febee94；分支 feat/workpulse-v0.15.1-drive-verification，不自動 Merge。Google Drive／Sheets 唯一雲端方案，Firebase 取消不變。
- 私人編輯器 workPulseVerifyMonthFiles()：逐批核對最多 12 個索引月檔（預設最新），驗證持有者與私人分享初步條件、索引唯一、月份標籤、6 個分頁及表頭；回傳各表資料列數與 nextFromMonth；設定 WORKPULSE_VERIFY_FROM_MONTH 繼續舊月份。唯讀，不創檔、不改表，不代表完整資料一致性或還原驗收。
- 本機展示版手機／桌面提示新增「下載移轉封包」：保存已儲存日誌、工作明細、員工、專案、類型及全月份出勤；不取未提交草稿、不自動上傳、不包含薪資或未知出勤欄位；缺人員、重複與 demo ID 提醒，使用既有日誌格式正規化。非原始資料無損備份，仍須保留原 JSON、逐筆核對人員對應及資料；尚無自動匯入正式庫。資料應由公司私下保存。
- 弱網路：待同步區提示其他人員待處理筆數、可下載目前人員未確認的原始請求 JSON 供人工核對，原 requestId／revision 保留；不自動重送、不宣稱已儲存，不取代 sessionStorage／IndexedDB。窄手機按鈕重排為可觸控全寬與雙欄。
- 公司實際 Google Workspace 尚未授權，未建立真實資料或排程，個別員工身份授權、備份還原、跨裝置與真實手機驗收仍待完成；v0.15.2 優先完成公司部署及安全驗收，v0.16.0 進階離線與 PWA。不得把本機展示版當正式雲端。

## v0.15.2 — 正式資料移轉預檢

- 基於已合併 PR #24、Pages CI 通過的 main c1b0fa108b8d55a686604abcfede585c93b21d71，分支 feat/workpulse-v0.15.2-migration-preflight，不自動 Merge。
- 私人管理入口新增本機移轉封包預檢（最多 10 MB）：瀏覽器只保留來源人員識別、日期、紀錄類型與範例／重複標記，不保留完整工作內容；手動對應有效正式人員，預設不對應。展示範例、未對應及映射後同人同日重複項目排除；每次選一月份、最多 500 筆。正式人員名單以管理控制台資料為準，後端再次驗證。
- wpOwnerMigrationPreflight 僅資料持有者雙重身分驗證，唯讀；只接收 kind/date/employeeId，不接收完整工作內容。檢查當下已存在紀錄、曾刪除日誌及未找到現有紀錄；不建檔、不修改、不匯入、不保證查詢後狀態不變。核對結果可下載私人 JSON；無自動寫回及無自動覆蓋。前端清除可釋放暫存識別資料，重新整理即消失。
- Google Drive／Sheets 唯一雲端方案，Firebase 已取消。實際公司授權、備份、還原、跨裝置及真實手機驗收尚未完成；不聲稱已正式部署。個別員工身分隔離仍須由公司確認需求；維持選姓名工作流程，不新增主管審核。下一個可獨立開發批次 v0.16.0 進階離線，正式部署驗收可並行於公司授權後執行。


## v0.16.0 — 進階離線：持久草稿與待同步請求

- 基於已合併 PR #25 main f680746e9b856e1ab64bb7ab882e59a441c1c332，分支 feat/workpulse-v0.16.0-offline-vault，不自動 Merge。
- 新增 IndexedDB vault：僅在正式 domain 模式有經伺服器驗證的帳號、且員工入口配置 WORKPULSE_OFFLINE_SCOPE（部署唯一 16–80 ASCII 英數／底線／連字號）時提供。資料依部署＋登入帳號隔離，日誌／出勤另依選取人員、出勤日期隔離；選姓名仍非員工身份授權。管理入口及 legacy 無持久模式。公司尚未實際設定或授權。
- 預設不啟用持久化，使用者須確認專用裝置（未加密、勿共用）。Web Locks 保證同一瀏覽器同一 origin／scope 僅一個分頁可持久寫入；其他分頁仍可用各自分頁暫存，不能保證跨裝置互斥。缺支援時不降級成不安全的共享持久寫入。重開後須先成功雲端 bootstrap 才能恢復該帳號的持久副本；不支援完整離線冷啟動、整月資料快取、service worker 或 PWA 安裝。GAS iframe 儲存分區與 Web Locks 真實可行性尚待驗收。
- 僅保存草稿與原始待同步請求（不快取整份雲端紀錄、不存薪資或憑證）。日誌仍每人一份最近草稿（持久啟用時讀取有效期 7 天），出勤每人每日；最多 250 鍵／4 MB 字元封包、待同步 30 筆。待同步及出勤草稿不自動刪除；應由使用者核對、清理。非正式備份，瀏覽器清除／配額／私密模式可能造成遺失。配置 scope 前先下載舊待同步及正式本機資料，原有未分區 session 草稿不自動搬入新 scope，避免跨帳號混合。
- 手機與桌面待同步區加入持久狀態、啟用／停用清除副本、目前人員草稿定位。停用只清除持久副本，保留本分頁暫存；如分頁與持久副本不一致不自動合併。啟用後送出前等待 IndexedDB 交易完成；失敗保留原請求、不自動重送；雲端已確認但本機清除失敗時仍以伺服器確認為準，須人工核對舊請求，原 requestId/revision 不變。
- Google Drive／Sheets 唯一正式雲端架構，Firebase 取消；本批無公司資料操作。下一批 v0.16.1 響應式深化（長表單收合、日期定位、常用內容、減少渲染），v0.17.0 PWA 與離線冷啟動可行性，正式公司部署及真實手機驗收仍需公司實測。

- 啟用／清除交易期間拒絕並行暫存及正式送出；跨月日誌草稿先讀取正確月份再開啟，出勤走既有月份載入流程。雲端確認後等待本機清除交易，若清除失敗仍顯示本機警告。

- Chrome CI 新增原生 IndexedDB／Web Locks 測試（合成資料、同一 origin，重新建立 storage instance、第二實例拒絕鎖及清除），不是關閉實體手機或 GAS iframe 實測。跨月草稿不在錯誤月份自動載入；待同步資料若只能留在記憶體，持久模式不發送 RPC。

- PR #26 CI 修正：原生 IndexedDB 探針在 Chrome --virtual-time-budget 下觸發「離線資料庫開啟逾時」。改用獨立 loopback 測試伺服器、真實時鐘、隔離暫存 Chrome profile，等待實際瀏覽器回報結果（45 秒上限，原產品 5 秒開啟／交易逾時不變）。保留原生啟用、寫入、第二實例鎖定、復原及清除檢查，並回報失敗階段；其他 60 個響應式路由測試不變。最新 CI 通過前勿 Merge，正式 GAS 實機仍待驗收。


## v0.16.1 — 響應式長表單與多日期草稿

- 基於 PR #26 已合併且完整 CI 通過的 main 07855d9cc920e95e3bc29517acc788cdd5ae3e4a，分支 feat/workpulse-v0.16.1-mobile-detail；不自動 Merge。
- 工作項目逐項收合、全部收合／展開，保留 DOM 與未提交內容，不重新渲染整個表單；標題摘要顯示類別、執行內容及工時；手機 44px 觸控。常用內容按鈕可主動查閱目前人員的既有建議，不另增雲端請求。
- 歷史日期定位支援跨月份載入，保留搜尋、人員與狀態篩選；找不到符合紀錄時提示。搜尋防抖 180ms，單次計算分組，減少重複渲染。
- 日誌草稿改同一 storage key 的 v2 rows，依人員／日期分開，兼容 v0.16.0 單筆格式；每個 account key 最多 31 筆，滿額拒絕新存不自動淘汰，依既有 24 小時／7 天讀取期限。正式儲存及單筆捨棄只清除當前人員日期；日期切換前若暫存失敗不離開。未提交草稿列表與跨月份定位。過期草稿不自動清除，仍占額度，可透過清除持久副本等人工處理。IndexedDB 既有 4MB 與 250 鍵上限仍適用。
- 保留公司 Google Drive／Sheets 唯一雲端架構、手動重送、原版本防護；未操作正式公司資料。真實 GAS、iOS/Android 實機仍待驗收。下一批 v0.17.0 PWA 可行性，再 v0.18.0 效能及穩定性，v1.0.0 正式驗收。

- 額外補強：草稿超期／異常項目可經確認後獨立清理，不清除未確認的待同步請求；日期格式驗證、類型摘要即時更新、無常用內容提示、捨棄清除失敗時保留畫面。切換月份前先暫存目前草稿。


## v0.17.0 — PWA 外殼與安裝體驗

- 基於 PR #27 已合併且完整 CI 通過的 main d1fd260164a6d42b18895dbb4cc329eaae06bcc1，分支 feat/workpulse-v0.17.0-pwa-shell；不自動 Merge。
- 僅 GitHub Pages 靜態 build 生成 relative manifest、192/512 PNG、maskable 512、Apple 180 圖示及 Service Worker，支援 /WorkPulse/ 子目錄。來源開發頁面及兩套 GAS 不註冊 Service Worker；GAS 只顯示瀏覽器捷徑說明。
- 首次連線預載固定靜態清單，依內容雜湊版本及 SHA-256 驗證，安裝失敗不啟用部分快取。只攔截同 origin、固定清單 GET／根或 index 導覽；不快取 API、登入回應、公司資料、查詢參數或任意請求。舊 worker 仍服務舊版；不 skipWaiting、不強制重整，待所有舊視窗關閉後新 worker 接管，清除同 scope 舊快取。離線重新啟動僅展示版，既有本機資料仍依瀏覽器儲存規則。
- 安裝提示使用 beforeinstallprompt（若支援），其餘提供 Safari/Chrome/Edge 手動說明；standalone 模式，非原生 App，實際安裝按鈕與啟動畫面由 OS/browser 決定。保留 safe-area 與手機功能限制。新版下載提示不強制刷新。
- 增加建置與原生 Chrome 子目錄測試：快取完整、未知路徑不寫入、來源伺服器回 503 時重新載入日誌表單。這是模擬來源不可用，不是實機飛航模式或 OS 安裝驗收。保留 60 項響應式及 IndexedDB 原生測試。
- 正式 Apps Script iframe 無本專案控制的同 origin worker URL／scope，不能直接套用 Pages worker；仍須雲端驗證，已開啟頁面的 opt-in IndexedDB 草稿與手動重送不變。不自動改為匿名代理、外部 API 或雙主庫。公司正式 Google Drive 未操作，Firebase 取消。下一批 v0.18.0 全站效能穩定性，v1.0.0 正式部署與驗收。

- PR #28 修正（實機 iOS 回報）：日期欄位超出卡片。手機 `.form-group` 單欄 minmax(0,1fr)，原生 date/month/time/datetime-local 欄位明確 border-box、inline-size、min/max width、移除 WebKit 原生外觀及內部 value/edit 置中最小尺寸，保留原生選擇器與 16px 字體；Chrome 全路由檢查可見日期／月份／時間欄位矩形是否超出 form-group／卡片，不只量整頁 scrollWidth。實際 iOS Safari 仍需確認。
- PR #28 原 CI 163/163 通過，但原生 PWA probe `FAIL offline: wait timed out`。靜態 worker 導覽快取 key 明確去除 hash fragment，測試改為來源 503 後建立新的 iframe 文件（非沿用舊已載入 app 或 hash-only navigation），保留指定 entry 路由、controller、表單及本機提示的驗證；若失敗回傳 URL、標題、body 片段供診斷。原生 IndexedDB 和 60 項響應式測試保留，未確認新 CI 通過前勿 Merge。


## v0.18.0 — 歷史與統計效能、行動裝置穩定性

- 基於 PR #28 修正版已合併且 CI 通過的 main e4d7effd4cfed66144354715dfa9f6e595f6b1e7，分支 feat/workpulse-v0.18.0-performance；不自動 Merge。iOS 日期欄位修正與原生 PWA/IndexedDB 測試保留。
- 歷史查詢單一結果 memo（依 journals/employees 陣列參照與月份、人員、狀態、關鍵字；既有寫入以替換陣列為契約），一次分組與統計；只保留最近一份，不建立永久搜尋索引。日期展開／收合僅更新該卡片 DOM，保留兄弟節點及焦點；關閉時移除詳情。每日期每頁最多 5 筆人員日誌（每筆原上限 100 項），保留全部日期標頭、總數與工時、上一頁／下一頁；完整重新渲染時詳情頁回第一頁，原篩選維持。不是無限滾動，也不改雲端查詢限制。
- 月統計改單次累加各日、分類、完成率；常用描述依原優先順序逐項搜尋、達上限即停止，不建立全量陣列。手機總覽直接輸出功能首頁、不生成隱藏桌面統計 DOM；切換斷點重新渲染總覽。沒有宣稱實測加速百分比。
- 新增 1500 筆日誌／10000 項工作合成資料測試（等同跨月報表原限制規模，不是實際公司資料或 GAS 效能基準）、篩選／快取失效、分頁、常用內容隔離，以及 Chromium 日期展開不替換兄弟節點的回歸測試。保留 60 項響應式、原生 PWA 與 IndexedDB。真實低階手機、Safari、長期記憶體及正式公司 GAS 負載尚待實測。
- Google Drive／Sheets 唯一正式雲端架構，Firebase 取消；未操作正式公司資料、未新增備份或改寫權限。下一批 v0.19.0 UI/UX 最終精修，v1.0.0 公司正式部署及驗收。

- Chrome 歷史測試使用當月固定兩日期、其中七人同日的合成資料，核對跨頁 5/2 筆、原日期卡片節點保持；避免月初 demo 只有一天導致測試不穩。此資料僅在測試瀏覽器內使用。


## v0.19.0 — UI/UX 最終精修

- 基於 PR #29 已合併且完整 CI 通過的 main b09d65ff23e69898e2a6a6f163dc9361888935de，分支 feat/workpulse-v0.19.0-ui-polish；不自動 Merge。
- 沿用灰藍新擬態視覺，集中最後一層色彩、控制元件圓角、次要文字、主要按鈕與焦點輪廓；成功／錯誤通知文字及背景區分。成功訊息 6 秒自動消失，錯誤保留至手動關閉或下一則通知；通知不會在重新渲染後無限延長。沒有更換整套設計或資料格式。
- 手機以實測導覽及操作區高度計算下方留白與通知位置，ResizeObserver 同步後續高度改變；鍵盤開啟仍隱藏底部區域、保留原生日期欄位限制。新增儲存按鈕較大比例、48px 觸控高度（橫向 44px）。保留 fallback 高度，不支援 ResizeObserver 時由既有 sync/resize 更新。
- 新增鍵盤跳至主要內容、鍵盤導覽後焦點定位、頁內 aria-busy、錯誤 alert；延遲浮層顯示時阻止背景鍵盤操作（原生 inert 支援時），結束還原原焦點及 inert 狀態。保留果凍及骨架，果凍改 transform 動畫，不再逐影格改 border-radius；尊重減少動態偏好、觸控不做 hover 位移。
- Chrome 60 路由增加主要內容焦點與底部留白檢查，單元測試底部高度計算。保留 iOS 日期欄位邊界、歷史分頁、IndexedDB 和 PWA。不是完整 WCAG 稽核，實機 iOS/Android、讀屏、低階裝置仍待驗收。
- Google Drive/Sheets 唯一正式雲端，Firebase 取消，未操作公司真實資料或安裝排程。下一階段 v1.0.0 須公司授權、正式部署、備份還原與跨裝置驗收；不因程式完成即宣稱正式營運。

- 額外 Chrome 驗證：歷史頁定位不存在的日期觸發錯誤通知（role=alert），關閉通知後不殘留；若焦點在被關閉的通知按鈕，回到頁面主要內容。


## v0.20.0 — 正式部署準備

- 基於 PR #30 已合併且必要 CI 通過的 main cbf007ab608ad175dd3263d4235f8e37c27b9e09，分支 feat/workpulse-v0.20.0-deployment-ready；不自動 Merge。
- 新增私人編輯器 workPulseInitializationCheck()，不需已存在的控制表 ID，雙重驗證指定持有者；檢查公司網域／維護帳號、存取模式、已指定資料夾與控制表私人權限、非空白分頁表頭、schema/Meta、備份資料夾及選用離線 scope。缺備份或 legacy 模式是正式上線待辦，不阻止空白初始化；已指定但不安全的備份資料夾、格式錯誤等會阻止初始化。workPulseInitialize() 先執行唯讀預檢，不合格不建檔；舊版控制表既有日誌不自動遷移。僅是前置檢查，仍須確認父層共用、實際控制表內容，並由單一持有者逐步執行；不是跨專案交易或鎖保證。
- 私人管理控制台新增正式部署準備度面板，執行既有 workPulseDeploymentCheck()（僅主資料持有者），逐項顯示結果。加強備份檢查：實際可見 wpDailyBackup_ 觸發器須唯一且 UID 與登記一致，最近成功紀錄不得是未來或超過 48 小時；不能證明觸發器排程時間、其他帳號不可見觸發器或副本完整性，需人工核對。取消無實際逐檔驗證的 120 月索引數量限制，逐檔仍用 workPulseVerifyMonthFiles() 分批。
- 新增正式部署手冊 DEPLOYMENT_V020.md（取代舊版相衝突的匿名設定建議）及合成資料測試。保留兩套發布包、Google Drive／Sheets 唯一雲端、Firebase 取消、原有選人流程與不自動重送；未連接公司正式環境、未初始化、未開啟排程、未變更公司權限。v0.21.0 正式環境驗收需要公司持有者授權及測試環境；v0.22.0 操作與交接；通過正式驗收才發布 v1.0.0。


## v0.21.0 — 正式營運驗收工具（尚未實際上線）

- 基於 PR #31 已合併且完整必要 CI 通過的 main 5b15ce30e49bef48fac3a31764bd8580046610a9，分支 feat/workpulse-v0.21.0-acceptance；不自動 Merge。
- 私人資料持有者新增分月完整性面板與 wpOwnerMonthIntegrity：每次一月、最多 250000 儲存格（預期表頭範圍），檢查索引／權限／月檔結構、日期、員工、紀錄 ID、同人同日有效日誌及出勤、版本、工作項目參照與順序、當前請求與歷史請求參照、刪除稽核關聯。已刪除日誌可與新日誌同日存在，舊版明細可留存。只回傳計數、異常代碼及每類最多五個列位置，不回傳員工識別或工作內容；可下載私人 JSON。空月份標為未驗收，不建檔。舊遷移資料可能欠缺新版請求關聯，須人工判讀。非所有業務規則、非全域交易；須停寫及確認無進行中寫入，不能證明跨專案一致性。
- 私人編輯器 workPulseCompareRestoredMonth() 只比較明確指定的兩份非當前控制表／正式月索引 ID、持有者私人月檔（預期月份與版本、分頁及表頭）；使用既有 wpBackupContent_ 逐值比較，並重讀確認觀察期間未變；上限每檔 250000 儲存格。只讀不 remap、不寫入、不建立副本；不驗證公式、格式、完整 Drive 歷史、父層分享或控制表整庫復原。須手動確認來源確為指定備份及測試副本，不在其他環境使用。禁止直接覆寫正式庫。
- 新增 ACCEPTANCE_V021.md 實測矩陣（含登入、隔離、跨裝置、版本衝突、停寫、備份還原、手機、Excel、回退及驗收紀錄），全數預設未實測。保留 60 項響應式、PWA、IndexedDB 及既有測試。正式公司授權與持有者尚未確認，無真實公司 Google Drive 操作。下一批 v0.22.0 操作手冊與交接可獨立完成，v1.0.0 仍須正式驗收通過。


## v0.22.0 — 單一 Apps Script 三檔案部署

- 基於 PR #32 CI 全綠但尚未合併的 c624e29a73d49b6c85104fb0c028b1e3eb2586f6，分支 feat/workpulse-v0.22.0-unified-deploy，開發基礎疊在 #32，PR 改指 main 以觸發既有 CI；必須先合併 #32，再核對本批差異及 CI，不自動 Merge。
- npm run gas:build 新增 dist-gas/unified，僅 Code.gs、Index.html、appsscript.json 三檔。原始碼維持模組化，保留 dist-gas/public 和 admin 作為舊架構回退，不可混裝或同時開放同一資料庫寫入。統一入口以持有者執行、限制公司網域，強制 WORKPULSE_ACCESS_MODE=domain；空白 active email、外部帳號、錯誤 effective email 或 legacy 模式全部拒絕。管理角色由伺服器 bootstrap 判斷，所有特權 RPC 逐一核對主資料持有者 active/effective，拒絕一般員工與維護帳號；不支援單一入口委派管理員。公司網域同仁仍可選其他姓名，並非個別員工資料隔離。實際 Workspace 必須驗證 active email 可取得，不能降級匿名。
- 單入口管理員可正常日誌/出勤寫入，也可進入管理功能；保留停寫、版本、日誌刪除等待、原請求手動重送。原兩包行為不變。建置時稽核公開函式清單與重複名稱，測試直接呼叫全部特權端點；UI 標誌不是安全邊界。
- 自動備份不再是單入口設定通過的必要條件；無登記排程時標示手動備份、須人工完成備份還原驗收。若指定不安全備份資料夾仍拒絕；已登記自動排程則照舊核對。保留選用自動觸發器及 script.scriptapp scope，既有逐檔手動備份可用（須設定獨立私人資料夾）。不等於已完成備份；不得自動覆寫或整庫還原。
- 使用現有 Admin TEST 專案及三項屬性即可匯入 unified；此版本尚未部署公司帳號或授權 Drive，未操作真實資料。下一批 v0.23.0 手動備份/復原中心、v0.24.0 精簡安裝及操作手冊、v1.0.0 實際驗收後正式發布。

- CI 工作流程在 verify 通過後上傳三檔案 ZIP artifact（30 天），使用者可從已合併且完整 CI 通過的 run 下載，不必本機建置。PR #33 改指 main 以觸發現有 CI；先 Merge #32，不自動合併。


## v0.23.0 — 手動備份與復原中心

- 基於已合併且 CI 全綠的 PR #32/#33，main 3f7ab28f39934735c0d0744c9668f3d2d6e90fe8，分支 feat/workpulse-v0.23.0-manual-backup；不自動 Merge。單一入口及三檔發布保留。
- 管理員中心提供明確確認後建立/重用獨立私人 WorkPulse_Backups 資料夾、讀取已索引月份、停寫及恢復。全部備份逐檔（控制表＋當下索引所有月份），須停寫、人工確認舊入口及執行已停止；每檔前與完成後核對月份清單及同一停寫時間，鎖內核對停寫 token。若失敗停止，保留同一 requestId，核對 Drive 後手動續傳；不自動重送。進度僅頁面記憶，關閉/重載不繼續，下載結果保留請求識別碼。未完成批次不可直接恢復，需下載紀錄、人工核對後重載並恢復。非整庫原子快照；外部手動修改或舊部署仍需人工防範。現有單檔複製額外核對來源私人權限與索引。
- 管理員可逐檔下載 JSON 資料值（250000 儲存格、150萬字元上限），不含公式/格式、清空 monthlyWage/overtimePay 欄位，其他資料仍屬私人含人員識別與索引 ID；不可直接匯入，不是完整備份。月檔復原預檢由 UI 輸入兩份私人、非現行正式索引的月檔 ID，沿用唯讀值比對，不寫回、不 remap；其他環境的索引須人工核對，控制表整庫演練仍需人工。自動排程維持選用。
- 新增四個持有者限定 RPC，更新公開函式清單及拒絕測試。合成資料測試資料夾、停寫 token、JSON 薪資欄位清空、逐檔失敗續傳；原有完整性、PWA、IndexedDB 及響應式測試保留。未授權或操作公司 Drive，未實測 Apps Script/手機。下一批 v0.24.0 安裝及操作手冊；正式 v1.0.0 需實際驗收。


## v0.24.0 — 精簡安裝、操作手冊及發布包驗證

- 基於 PR #34 已合併且 CI 全數通過的 main db3d756a5e59b6d2c8c8cc373afdaf1cab7ec8d7，分支 feat/workpulse-v0.24.0-install-handbook；不自動 Merge。
- 新增 INSTALL_V024.md（GitHub Artifacts 下載、既有 TEST 三檔匯入、OAuth、前置檢查、初始化、單一 domain 部署、既有部署更新及回退）、EMPLOYEE_GUIDE_V024.md、ADMIN_GUIDE_V024.md；舊版雙入口文件保留歷史但現行安裝以 v0.24 為準。
- gas:build 追加三檔案驗證：恰好 Code.gs、Index.html、appsscript.json，伺服器與內嵌腳本語法、unified 標誌、版本、manifest scopes 及時區。CI 僅在 verify 通過後上傳 ZIP，不包含公司資料、屬性或憑證；保留既有程式測試及瀏覽器驗證。這不是 Google Workspace 實機權限測試。
- 本批不新增資料格式、權限模型或實際部署，不操作公司 Drive，不啟用排程。現有公司 TEST 專案與三項指令碼屬性可沿用；下一步應由公司持有者下載合併後完整 CI 通過的 main 發布包，依手冊安裝及逐項實測；未驗收前不得標記 v1.0.0。原共用姓名規則須公司確認。

- 安裝便利修正：統一入口預檢直接輸出不含帳號／ID／原始錯誤詳情的 canInitialize 與各項 required/ok 摘要；初始化完成記錄不含 ID，不必新增臨時程式。驗收矩陣 A02、A11 及復原流程已改成單一入口與手動備份的現行規則，不再要求兩套發布或必裝排程。
