> **v0.32.0 開發環境調整**：首次執行 `npm ci`，再 `npm run dev`（Vite localhost）；`npm run verify` 驗證 Pages 及 GAS 三檔。React 標題、出勤編輯器、日誌與歷史清單已導入，共用導覽及持久外殼已導入，管理員名單及報表結果已導入，總覽、設定與生命週期已導入，管理表單、報表篩選與共用選單已導入，Pages 與 unified GAS 單一 Vite 成品已導入，React 區域生命週期及共用控制器已導入，實際 Chromium CDP 資源壓測已導入，共用區域渲染優化已導入，工作台整合為新候選，舊功能逐批移轉；下方歷史零依賴/Node 版本說明不再適用。

# WorkPulse

工作日誌，不需要像工作日誌。

**WorkPulse** 是一個以手機／桌面皆適用的單頁式日誌原型。視覺靈感來自柔和的灰藍色階與 Neumorphism 浮凸表面，重點是讓員工在下班前輕鬆整理多項工作，也讓管理者按日期快速閱讀。

## 開發接手（2026-12-04）

- [美工正式整合候選](docs/ARTWORK_CLOUD_V0386.md)：獨立交易核心、私有 GAS 儲存轉接器、六頁同步、潔而樂成員授權及私人備份／隔離復原、每日備份、增量重播與獨立 GAS 六頁連線驗收、跨重開待確認日誌及公司入口合併模擬、私有整合授權、員工隔離驗收、發布邊界檢查與六頁衍生資料效能優化及隔離 Chromium 生命週期壓測、資源趨勢診斷與延伸效能驗收（已通過隔離CI）及權限整合前置、Chromium 啟動穩定性修正候選，尚未發布。原網站正式版本不變。
- [繁體中文 Code Review 與獨立模擬規範](docs/CHINESE_CODE_REVIEW.md)。
- [全站複數功能權限規劃](docs/PERMISSION_ROADMAP.md)：隔離複數權限、個人公司綁定、儲存版本控制、桌機控制台、異常操作及後端儲存適配候選已提交，尚未接入正式授權。

- [v0.29.0 整庫復原隔離預檢](docs/RESTORE_V029.md)：管理員唯讀全索引隔離、分批月檔檢查；不自動還原，實機驗收仍待完成。

- [v0.28.3 儲存安全與員工實測](docs/PILOT_V0283.md)：重送日期與版本驗證、兩員工模擬、鎖競爭，實機驗收仍待操作。

- [v0.28.2 介面與上線門檻](docs/RELEASE_READY_V0282.md)：時間格式、精簡連線及日誌工具、緊湊出勤登記；正式前仍須實機驗收。

- [v0.28.1 出勤簡化](docs/ATTENDANCE_V0281.md)：依實際出勤、取消班表設定 UI、完整備註與星期，候選待 CI 及實機。

- [v0.28.0 實測修正](docs/FIELD_FIX_V028.md)：出勤月份、簡化日誌、固定人員、批次儲存。實際性能仍需量測。

- [v0.26.1 手動三檔更新](docs/INSTALL_V0261.md) — 取消一鍵部署與額外 OAuth，保留 GitHub CI 和 unified ZIP。手機只使用正式 GAS 網頁加入主畫面，不另製原生 App。

- 最新需求：[v0.25.1 固定人員模式](docs/ACCESS_V0251.md)。取消員工自助新增與切換，由唯一管理員建立名單。PR #42 已合併，main CI 成功，實際 TEST 尚待驗收。

- [完整開發交接與最新實際進度](docs/PROJECT_HANDOFF.md) — 跨 ChatGPT 帳號接手請先閱讀頂部現行規則與可直接貼上的開發指令。
- 使用者已回報 v0.24.1 TEST 啟動成功，後續部署與正式驗收尚待確認。不重初始化，不提前開放舊版匿名。

## 開始使用（v0.37.6）

- [最新版三檔案手動更新](docs/INSTALL_V0261.md) — 不需要本機 Node.js，即可從已驗證 GitHub Actions 發布包安裝。
- [員工操作手冊](docs/EMPLOYEE_GUIDE_V024.md) — 日誌、出勤、歷史及弱網處理。
- [管理員操作及交接手冊](docs/ADMIN_GUIDE_V024.md) — 備份、更新、故障排除及公司交接。
- [實際營運驗收](docs/ACCEPTANCE_V021.md) — 尚待公司實際驗收；不能以 CI 取代。

## 功能（v0.37.6）

- **手機網頁**：[加入主畫面與弱網指引](docs/MOBILE_WEB_V027.md)；固定人員重送、儲存讀回及離線提示。不另製原生 App，不承諾離線啟動。

- **手動備份中心**：私人資料夾、全量逐檔與指定月份、JSON 資料值匯出、唯讀復原副本比對；詳見 [備份中心](docs/BACKUP_V023.md)。

- **精簡部署**：單一公司網域 Apps Script，建置後僅三檔，手動備份預設可接受；原雙入口保留回退。請優先閱讀 [三檔案部署](docs/DEPLOYMENT_V022.md)。

- **正式營運驗收工具**：每月資料關聯完整性、獨立備份／復原副本唯讀比對、驗收矩陣；實際公司上線仍待授權及驗收。詳見 [驗收流程](docs/ACCEPTANCE_V021.md)。

- **正式部署準備**：初始化前唯讀檢查、私人管理控制台準備度及備份觸發器核對；公司實際部署仍待授權。請使用 [正式部署手冊](docs/DEPLOYMENT_V020.md)。

- **UI/UX 精修**：視覺層級與通知、手機底部動態留白、鍵盤焦點、果凍動畫與減少動態支援；詳見 [UI 驗收](docs/UI_V019.md)。

- **效能與穩定性**：歷史查詢單次分組、日期卡片局部更新及詳情分頁、統計單次累加、手機首頁不渲染桌面統計；詳見 [效能驗收](docs/PERFORMANCE_V018.md)。

- **PWA 展示版**：手機桌面圖示、可安裝外殼、版本化靜態快取、更新提示。正式 Apps Script 不提供離線冷啟動；詳見 [PWA 操作](docs/PWA_V017.md)。

- **行動版長表單**：工作項目收合、歷史日期定位、常用內容、按人員／日期保存多筆草稿；既有雲端與離線安全限制不變。

- **進階離線暫存**：正式驗證帳號／部署專用 IndexedDB、自願啟用、草稿定位、待同步請求確認寫入與手動重送。非正式備份，須先成功登入，不支援離線冷啟動。詳見 [離線操作](docs/OFFLINE_V016.md)。

- **正式資料移轉預檢**：私人管理員入口手動對應人員、逐月唯讀比對日誌及出勤是否已存在，下載核對結果；不會自動匯入或覆寫。

- **Drive 驗收及移轉準備**：私人編輯器逐批驗證月檔、本機展示版下載全月份已保存日誌與出勤移轉封包、待同步請求人工保存。未自動匯入或上傳。

- **Google Drive 正式部署準備**：取消 Firebase；新增私人唯讀部署檢查、公司網域驗證選項、共用停寫與正式模式員工單一日常寫入入口。公司實際部署仍待授權。詳見 [正式部署](docs/DEPLOYMENT_V015.md)、[儲存決策](docs/STORAGE_STRATEGY.md)。
- **行動版細節**：底部抽屜搜尋、橫向緊湊排版、明確本機與雲端提示。

- **行動版深化**：固定底部操作、鍵盤避讓、Bottom Sheet、讀取骨架、平板雙欄首頁。詳見 [路線圖](docs/ROADMAP.md)。

- **定期備份與復原準備**：資料持有者可在私人 Apps Script 安裝每日備份，管理員可查看結果、核對已刪除日誌及下載復原 JSON；不會自動寫回。詳見 [維護說明](docs/MAINTENANCE.md) 與 [後續路線](docs/ROADMAP.md)。

- **營運維護**：私人管理員按月查閱稽核及已刪除日誌；資料持有者可依設定建立單檔私人備份。詳見 [維護與限制](docs/MAINTENANCE.md)。

- **出勤 Excel 匯出**：網站不輸入或試算薪資；選擇人員、結算日期、發薪日後查詢出勤與缺漏，下載含公式的 Excel，再在本機 B6 輸入月薪。手動保存至私人 Google Drive。詳見 [Excel 匯出](docs/PAYROLL_EXPORT.md)。

- **出勤月曆**：逐日狀態、缺漏與異常提醒、點選編輯、同月前一天時間複製；管理員可維護每日班表。詳見 [出勤操作](docs/ATTENDANCE.md)。

- **外勤弱網路恢復**：工作日誌／出勤待同步、原始請求手動重送、版本衝突提示、當前分頁出勤草稿。詳見 [操作及後續路線](docs/FIELD_RECOVERY_V012.md)。

- **出勤表**：與工作日誌共用員工清單，記錄上下班、請假、實際工時及加班時數；月薪僅在下載後的 Excel 輸入，網站不試算金額。
- **共用姓名填寫（雲端模式）**：一般使用者不必登入 Google，選擇姓名即可填寫、修改及查閱工作日誌。這是共用填寫而非個人身分驗證。
- **工作總覽**：當月項目、總工時、完成數與紀錄天數；近期紀錄依日期分組。
- **填寫日誌**：人員與日期選擇、動態新增多項工作、專案／類別／狀態／工時、當日備註、明日計畫；新增自動暫存未提交草稿、複製上次工作與常用工作捷徑。
- **歷史查詢**：按月份、人員、狀態、文字篩選；日期群組可展開／收合；可回編同一天的紀錄。
- **統計分析**：可跨月選日期區間，依員工、部門、專案、類型、狀態查詢；員工／部門／專案排行、每日趨勢及完整工作明細，支援六分頁 XLSX 與 CSV 匯出。
- **系統設定**：編輯人員與專案選單、JSON 備份／還原、CSV（Excel 可開啟）匯出、重設資料。
- **介面**：擴大文字尺寸、固定導覽欄與卡片約束、加強選取狀態；灰藍柔和陰影、Hover／Pressed 微位移、`prefers-reduced-motion`、手機底部導覽。

### v0.11.0：外勤手機首頁、全站人員與工作類型

- 右上角從模式標籤改成**目前選定人員姓名最後兩個字**，點擊可使用與網站相同柔邊風格的下拉人員清單。選擇人員後，日誌、出勤、歷史查詢、報表會同步採用該人員；人員 ID 保存在本機瀏覽器，重新整理不會自動換成第一個人。**選姓名不等於登入身分驗證**。
- 900px 以下使用外勤導向的手機首頁：滿版功能入口（出勤、填寫、歷史、管理員如有權限），手機底部導覽不顯示「統計分析／系統設定」。桌面仍保留這兩項功能。
- 雲端資料讀寫提供客製化柔和果凍動態的載入浮層與原本的逾時錯誤。手機出勤頁隱藏會計薪資試算及勞基法說明區塊，桌面保留。
- 「執行內容」可依目前選定人員記住之前輸入或儲存的文字，在手機使用時顯示可點選的建議（只存在目前裝置瀏覽器、最多保留 35 筆，每位人員分開）。未經使用者同意不會把這些建議寫入公司 Google Sheets。
- 工作類型改為工作項目第一欄，替代可見的「工作名稱」輸入框；既有資料的工作名稱保留在舊紀錄中，新紀錄由工作類型自動填入向下相容的名稱欄位。
- 本機展示版可在桌面「系統設定」新增／編輯工作類型；公司雲端版則由**私人管理員控制台**新增與更名，設定寫入原控制試算表 Meta，不須遷移每個月份的 Sheet。
- 一般頁面不允許圈選或複製文字，輸入框／文字編輯區保留選取以利修改。這只是瀏覽器介面限制，**不是防止資料外洩的安全措施**。
- 詳細操作與限制：[v0.11.0 外勤模式與功能清單](docs/FIELD_V011.md)。

### v0.10.3：人員／專案重新命名及出勤頁排版

- 本機展示版在「系統設定」的人員與專案清單新增 **編輯名稱**、儲存與取消。人員保留原員工 ID，歷史日誌／出勤紀錄不會因姓名更動而失聯；本機專案更名會同步更新本機既有工作日誌和常用範本中的專案文字。
- 公司雲端管理員控制台新增「使用者／專案清單」兩分頁。既有人員可修改姓名，專案可新增、更名與停用，**只有通過管理員 Google 帳號驗證才可變更**，後端使用 revision、LockService、requestId 去重和 Audit 紀錄。
- 雲端歷史日誌中的舊專案名稱保留作原始紀錄；重編歷史日誌時可維持已儲存的舊名稱，新建立的工作日誌必須使用目前啟用專案。
- 出勤表的「薪資基準 · 即時計算」移到本月出勤明細下方、勞基法計算公式上方；公式區塊調整成更精簡的版面。
- 右上角不再只顯示「示」，而是依網站入口顯示「展示版」、「共用」或「管理員」，方便辨識資料來源及管理權限。
- 詳細參見 [管理員與命名規則](docs/TEAM_ADMIN.md) 以及 [檔案分層](docs/ARCHITECTURE.md)。

### v0.10.2：路由模組、逾時恢復與真實瀏覽器測試

- 導覽路由、權限顯示與統計報表日期邏輯改成獨立 `src/app/navigation.js`、`src/features/reports/periods.js`，減少 `app/main.js` 的跨功能耦合。
- Google Apps Script 讀取最多等待 60 秒、寫入最多 90 秒，逾時顯示明確錯誤與重新讀取入口；**寫入不會自動重送**，避免網路不確定時重複寫入。管理員及一般使用者的權限規則不變。
- 雲端初次連線重試與跨月讀取會使用請求序號，只保留最新回應；出勤意外載入失敗也不會造成無法恢復的載入畫面。
- CI 增加真實 Chrome 無頭瀏覽器檢查，測試主要路由與窄螢幕／桌面瀏覽器的載入、JS 錯誤與頁面水平溢出；此檢查成功後才可打包 Pages 網站。
- 詳細開發與驗收請見 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

### v0.10.1：程式模組依檔案層級分類與出勤首次載入修正

- 直接開啟 `#/attendance` 或使用 F5 重新整理，現在會自動初始化出勤表，不必先跳到其他頁面；雲端模式會先等待使用者資料載入完成。
- 增加最新請求序號，切換人員／月份後不接受過期的查詢回應，避免畫面顯示錯誤資料。
- 原始碼重整為 `src/app`、`src/shared`、`src/services`、`src/features`；樣式放至 `styles/` 按功能拆分，Apps Script 原始檔分類至 `apps-script/shared`、`journals`、`attendance`、`admin`、`legacy`。正式 Apps Script 輸出仍維持平面檔案格式與原本公開／管理員權限分離。
- 詳細資料夾與建置方式見 [程式架構說明](docs/ARCHITECTURE.md)。

### v0.10.0：會計試算日期視窗與專業 Excel 匯出

- 會計輸入當次月薪基準後按「開始試算／匯出 Excel」，日期視窗**預設上一個完整月份**。跨年、大小月、閏年自動處理，也可調整自訂區間（最多 366 天）。
- 依所選期間跨月讀取該人員出勤，標示未登記日與人工核對日，在目前瀏覽器試算；月薪及計算金額不傳送至 Google Sheets。
- 匯出三個帶色彩、合併儲存格、列印設定及 Excel 公式的工作表：「試算總覽」、「出勤明細」、「計算依據」。Excel 內亦可修改月薪基準 B6 重新計算。**下載的 Excel 本身含機敏薪資資料**，請由會計妥善保管。
- 新增不含薪資的後端跨月份查詢 `wpAttendanceRange`。部署設定及範例見 [會計試算與 Excel 匯出說明](docs/PAYROLL_EXPORT.md)。

### v0.9.1：會計臨時薪資試算與 GitHub Pages 部署修正

- 在「出勤表」輸入當前選定人員的月薪工資總額，立即試算全部每日及當月加班費；切換員工／月份或離開出勤頁時清除，不儲存到 Google Sheets 或瀏覽器。
- 資料庫仍保存出勤、加班時數與請假資訊。後端新寫入日誌不含加班費，公開 API 不再回傳舊版加班費或月薪；私人管理員設定只保留當月應出勤天數。
- GitHub PR #9 已成功 Merge。先前 `main` 檢查失敗是 Pages 部署 HTTP 500；原流程重跑時又遇到兩個同名部署封包。現在每次部署依執行 ID 和次數使用獨立封包名稱，可避免重跑撞名。
- 歷史表格中**若曾由舊版寫入薪資資訊，原始 Sheets 及備份可能仍有舊值**，需要由管理者核對後另行清理。詳細說明見 [docs/ATTENDANCE.md](docs/ATTENDANCE.md)。

### v0.9.0：出勤表、請假與勞基法加班費

- 與工作日誌共用可選人員；記錄每日時間、星期、日別、休息、請假、出勤、加班時數與備註。
- 依台灣勞基法一般月薪制計算平日、休息日及國定假日加班費概算；例假和特殊工時需要人工核對。各月份 Google Sheets 對應 Attendance 分頁。

### v0.8.0：公司 Google Drive 分月存檔與正式部署準備

- 已新增「管理者 Google Drive 控制試算表」與月份索引。每個月份第一次儲存工作日誌時，自動建立 WorkPulse_YYYY-MM 原生 Google Sheets；跨月報表會由各月份讀取，查詢不存在的月份不會建立空白檔案。
- 產生**兩套獨立 Apps Script 部署包**：dist-gas/public 為一般使用者入口，**不包含管理員新增／刪除 API**；dist-gas/admin 為私人管理入口，需公司帳號驗證。
- 私人管理員可從 Apps Script 編輯器執行 workPulseInitialize 初始化 WorkPulse 資料夾與控制試算表。既有單一 v4 工作簿必須先完整備份，再透過 workPulseMigrateLegacy 遷移；資料不會自動清空。
- **尚未於 hello.murui.lab@xicloudpay.com.tw 真正建立或部署**。目前連接的 Google Drive 是其他帳號，不能把個人 Drive 當作公司資料庫。公司帳號登入、授權與真實端對端測試仍是正式啟用的必要條件。
- 實際部署步驟、兩個專案的檔案清單、Script Properties、備份與正式驗收詳見 [docs/DEPLOYMENT_V080.md](docs/DEPLOYMENT_V080.md)。

### v0.7.0：簡化工作日誌與管理員功能

- 移除主管角色、送審及退回流程。一般員工選姓名填寫；管理員可新增、修改、停用使用者，並在確認視窗中刪除日誌。
- 管理員權限必須由 Google Script 後端驗證指定擁有者帳號；若部署環境無法辨識，就拒絕管理請求。
- v0.7.0 歷史版本仍使用單一 v4 Google Sheets；從 v0.8.0 起改為控制表與月份個別檔案。公司 Google Drive 尚未連接或建立，不能把本機 GitHub Pages 當成已同步。
- 目前沒有驗證公司真實 Google Workspace；清楚的部署與安全限制見 [`docs/SIMPLIFIED_WORKFLOW.md`](docs/SIMPLIFIED_WORKFLOW.md)。

### v0.6.0（已停用的歷史功能）：可選式主管審核

- Apps Script 增加 `Reviews` 事件表、`reviewEnabled` 設定、主管審核工作台及提交／通過／退回操作；已送審或核准的日誌不可修改，退回後可修正並重新送審。
- **Google Sheets schema v4**：新公司執行新版 `setupWorkPulse_()`，既有 v3 必須先完整備份、再明確執行 `upgradeWorkPulseV4_()`；v2 必須先升到 v3。
- `npm run gas:build` 輸出 `Code.gs`、`Simple.gs`、`Index.html`、`appsscript.json`。GitHub Pages 仍是本機展示版，沒有真正的主管審核或 Google Sheets 同步。
- 角色、遷移與完整驗收見 [`docs/REVIEWS.md`](docs/REVIEWS.md)。公司 Workspace 身分及真實雲端部署尚待管理員驗證。

### v0.5.0：文字可讀性、版面穩定與快速填寫

- **字級與排版**：主要表單字體約 15–16px（輸入欄位 16px），大幅降低 10–12px 輔助文字；側欄固定欄寬、移動到手機導覽的斷點提前到 900px，長員工姓名／專案／備註只會在所屬卡片內換行或截斷，不會擠壓整頁。已選取的選單使用更明確的灰藍內凹底色、左側標記，並維持 `aria-current` / `aria-selected`。
- **下班快速填寫**：未提交文字在編輯後約 0.5 秒暫存；重開頁面可還原、明確按鈕捨棄。可複製**目前已載入日期範圍內，同一位員工的最近一筆紀錄**，或收藏工作成常用項目；帶入時會清空原有成果、已完成狀態和工時。
- **鍵盤**：Ctrl/Cmd + S 正式提交；Ctrl/Cmd + Enter 增加工作。快捷鍵只在日誌編輯頁生效。
- **儲存界線**：本機展示版的草稿與常用項目保存在目前瀏覽器 `localStorage`；雲端版僅存在目前分頁 `sessionStorage`，依公司帳號隔離，**它不是 Google Sheets 同步或正式提交**；正式儲存仍必須通過既有 Apps Script 權限及版本檢查。共用電腦務必關閉工作分頁並清除必要瀏覽資料。
- **測試**：`npm run verify`（40 項測試）＋ Chromium 離線版、模擬 Workspace 登入版，涵蓋 320–1920px、五個一般頁面、管理員三個子頁籤、故意超長文字，以及草稿還原／快速新增流程。完整紀錄見 [`docs/UX_STABILITY.md`](docs/UX_STABILITY.md)。

### v0.4.0：月度報表、進階查詢與 Excel 匯出

新增 Apps Script 唯讀 `wpQueryReport` API（含後端角色／部門檢查），以及真正的 `.xlsx` 多工作表匯出。篩選日期可跨月但最多 366 天；最多查閱 1,500 份日誌或 10,000 項明細。工作內容一律當 Excel 純文字儲存，避免意外執行公式。詳見 [`docs/REPORTS.md`](docs/REPORTS.md)。

### v0.3.0：員工／部門／專案管理及角色保護

**已實作程式碼、尚未部署到公司 Google Workspace**：

- **GitHub Pages**：維持本機展示版（`localStorage`），沒有雲端同步；適合無公司憑證時試用畫面，不要輸入公司敏感內容。
- **Apps Script Web App**：`apps-script/Code.gs` 內有 Sheets 後端、公司 email 驗證、staff/manager/admin 權限、按月讀取、日誌版本衝突保護、重複寫入去重及稽核記錄。**管理員**另有團隊管理頁，能新增／修改／停用員工、部門、專案。
- **共享前端**：`src/cloud.js` 偵測 `google.script.run`；若是 Apps Script 託管，使用安全的伺服端方法；若不是，維持本機展示。連線或身分驗證失敗時 **不會假裝同步成功**。
- **部署**：`npm run gas:build` 產生可手動放入 Apps Script 的 `dist-gas/` 三個檔案。正式部署需要公司允許並設定自己的 Sheets ID、管理員 email 與網域。

完整部署與安全驗收請先閱讀 **[`docs/GOOGLE_SHEETS_DEPLOYMENT.md`](docs/GOOGLE_SHEETS_DEPLOYMENT.md)**、**[`docs/TEAM_ADMIN.md`](docs/TEAM_ADMIN.md)**。從 v0.2.0 的 schema v2 升級必須備份並在 Apps Script 編輯器明確執行 `upgradeWorkPulseV3_()`，不可直接覆寫資料表。

## 執行

需要 Node.js 20+，**無需安裝任何 npm 相依套件**。

```bash
npm run dev
# 開啟 http://127.0.0.1:5173
```

```bash
npm run verify # 語法檢查 + 單元測試 + 靜態建置 + Apps Script 發佈包
npm run build  # 輸出 dist/（GitHub Pages 展示版）
npm run gas:build # 輸出 dist-gas/（Apps Script 公司雲端版）
```

也可直接用靜態伺服器提供專案根目錄；因為採用 ES modules，不建議使用 `file://` 直接開啟。

## GitHub Pages

合併 PR 到 `main` 後，在 GitHub repository 的 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。工作流程在 `.github/workflows/deploy.yml`，會先測試再部署 `dist/`，如未啟用 Pages 則工作流程可能無法部署。

> GitHub Pages 只提供靜態網站，不是資料庫。正式多人紀錄必須部署另一個 Apps Script Web App（請見部署指南）。

## 系統架構

前端維持原生 HTML、CSS 與 JavaScript ES modules，無外部 runtime 依賴。GitHub Pages 使用模組檔案；Apps Script 則由離線建置腳本將相同前端整合成 HTMLService 的 `Index.html`，確保視覺與工作流程一致。

目前實際使用的是簡化的姓名填寫模式，不再提供主管審核。正式雲端部署採雙 Apps Script 專案，並由公司管理者帳號擁有資料。完整部署、安全與遷移方式以 v0.8.0 的 DEPLOYMENT_V080.md 為準；舊版角色／審核章節僅供歷史參考。

開發交接請閱讀 [`docs/PROJECT_HANDOFF.md`](docs/PROJECT_HANDOFF.md)。

- [v0.37.6 桌機整體驗收](docs/DESKTOP_REVIEW_V0376.md) #101 草稿候選，首輪CI成功、中文字型修正待驗證；[Issue #100](https://github.com/XiCloudPayComTw/WorkPulse/issues/100)，CI 與人工視覺待驗收。
- [v0.37.5 桌機微動畫及效能](docs/MOTION_PERFORMANCE_V0375.md)；[PR #99](https://github.com/XiCloudPayComTw/WorkPulse/pull/99) CI 通過、已合併，[Issue #98](https://github.com/XiCloudPayComTw/WorkPulse/issues/98)。
- [v0.37.4 桌機系統設定及點石成金](docs/SETTINGS_DISPATCH_UI_V0374.md)；#97 已合併、main CI 成功，[Issue #96](https://github.com/XiCloudPayComTw/WorkPulse/issues/96)。
- [v0.37.3 桌機日誌與歷史紀錄](docs/JOURNAL_UI_V0373.md)；#95 已合併、main CI 成功；[Issue #94](https://github.com/XiCloudPayComTw/WorkPulse/issues/94)。

- [潔而樂美工製作、印刷庫存與需求統計規劃](docs/ARTWORK_PROJECT_PROPOSAL.md)（[Issue #102](https://github.com/XiCloudPayComTw/WorkPulse/issues/102)，尚未實作）。


- [權限儲存 GAS 隔離實機驗收](docs/PERMISSION_STORAGE_LAB.md)：專用空白試算表手動驗收包，未實機驗收，未接正式權限。

- 權限快照容量：`node scripts/performance/permission-capacity.mjs`（合成資料，獨立CI報告；實機及歸檔待驗）。

- 權限容量預檢：隔離儲存已區分確定容量不足與提交結果未知，真實GAS及分區歸檔尚待驗收。

- 權限分區儲存：隔離 Node 格式及完整替換契約候選，尚未接入 Google Sheets 或正式授權。

- 權限分區持久化：隔離 Node 本機版本切換與異常測試，尚未接入 Google Sheets；歸檔及真正雲端交易待驗。

- 權限歷史版本：隔離本機唯讀預檢候選，不自動復原或清理，長期歸檔及實機驗收尚待完成。

- 權限稽核保存格式及請求核對索引：隔離候選，仍保留現行完整稽核與1000筆上限，未接正式資料。

- 權限歷史稽核：新增隔離 Node 保存目錄及原請求唯讀核對，未裁切現行歷史或接入正式資料。

- 權限長期稽核：隔離候選新增可信後端容量配置，預設1000不變；跨千筆測試待CI，尚未實測GAS。

- 分區及歷史保存空間量測：`node scripts/performance/permission-partition-scale.mjs`（24組合成格式檢查點，CI獨立JSON；非真實交易或Sheets實測）。

- 權限增量稽核保存：隔離格式與連續範圍核對候選，未接持久化或正式資料。

- 增量稽核持久化：隔離 Node 私有目錄、共享鎖及明確發布邊界，保留現行完整歷史，尚未接正式GAS。

- 增量稽核容量預檢：隔離 Node 唯讀預估、追加重新驗證，未引用段只計數不刪除；GAS TEST 驗收前置規格見 `docs/PERMISSION_ROADMAP.md`，尚未實機驗收。

- GAS 權限儲存隔離驗收 V2：固定合成分區與發布邊界，原 V1 保留；未實機執行，非正式儲存轉接。

- GAS 隔離驗收 V3：既有候選分區格式、兩代固定合成快照及 GAS SHA-256 讀回核對；尚未實機，非正式授權。
