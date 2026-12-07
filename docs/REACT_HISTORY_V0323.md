# v0.32.3 — 歷史紀錄 React 清單與搜尋

#58 已合併 main 8e9315b，PR CI #47733986665 / main CI #47734764032 成功。

- src/features/journals/react/HistoryResults.jsx 接管日期卡、按需明細、分頁、空狀態；保留原 CSS、日期排序、最新紀錄優先、五筆人員/頁。React memo 使用 selector 穩定群組與日期 open/page 純量，單日展開/翻頁不重建其他日期。搜尋與狀態變更只更新結果及計數，搜尋 180ms debounce、焦點/篩選器保留；如果匹配日均未展開則開啟最新匹配日。日期/人員/月份、快速定位、編輯、管理刪除與雲端 RPC 仍原 controller。React 文字預設轉義，無 HTML 注入；寫入按原 canWriteIds 與 admin role 控制，後端驗證不改。保留 source-only/歷史舊包 fallback。
- history-query.js：延用單次結果 memo；新增 lazy WeakMap 正規化文字，依 journals/employees array identity、月份失效；同一快照反覆查詢不重新轉換工作文字，僅存實際查詢遇到的 task，不保存歷史查詢結果。仍逐筆比對關鍵字與狀態，不是全文資料庫索引。需維持 store 以新陣列表示更新的既有契約。
- 每批 10 尺寸 × 6 路由、GAS/Pages/PWA、原權限、安全及效能測試保留；新增搜尋焦點/結果/空狀態、狀態篩選、長文字不溢出且 HTML 字串只顯示文字、原分頁與日期 DOM 身分；GAS 固定人員查閱與回日誌掛載。新增 1,500 日誌/10,000 工作三次不同查詢，預期 description 正規化讀取 30,000 → 10,000（程式操作數，不等於實際網站速度），以及新資料、改名、月份失效。
- #58 基準：React bundle 231497 bytes/gzip 71831；Chrome ready ms overview 302、attendance 201、entry 95、history 79、insights 125、settings 69；60 smoke wall median 770/p95 922/max 1016。新版量測待 CI；單次本機 runner 不是正式網路實測，且空/小資料 ready 不代表大型資料搜尋延遲。
- 仍未整站 React 化。後續 v0.33.0 共用 shell/導覽，管理/統計分批；勞健保、薪資扣項、Excel 重算及 GAS/手機實機驗收保留。不修改正式資料、部署、重初始化或自動 Merge。
