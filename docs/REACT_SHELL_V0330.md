# v0.33.0 — 共用外殼與 React 導覽

#59 已合併 main 0ef9396，PR CI #47736603339 / main CI #47738313162 成功。

- src/react/components/Navigation.jsx：同一 React Navigation/NavButton 元件用於桌機側欄與手機底部導覽，穩定 route id、memo、aria-current、保留原圖示與 CSS。可見 route 由 src/app/navigation.js 的原策略與 controller 傳入，事件仍走既有 navigate/草稿/班表/權限守衛，不新增另一個 router。
- src/app/main.js：登入後持久 shell/main/page host/header/nav/dock/通知區，普通切頁卸載舊頁面 feature React root、替換 page 子內容，更新連線、人員、支援及儲存等待區，導覽與標題 React root 不重建。底部 ResizeObserver 可重用，支援面板與手機捷徑開啟狀態保留。登入 gate、登出及工作階段失效時必須完整卸載所有 React root 與替換 shell，避免預授權內容。原 native shell 保留給歷史舊包/source-only 測試。本批非完整 React shell ownership，top-actions、support、等待、頁面 controller 等仍是過渡架構；不要宣稱全站已 React 化。
- 保留原 CSS 及 10 尺寸 × 6 路由、PWA、GAS 權限/離線與所有既有回歸。新增每個尺寸切頁保持 shell、兩個 nav、header、page host、dock 及 button 身分，舊頁子節點卸載，active nav 唯一，日誌掛載/歷史卸載及 dock 顯隱；GAS 固定人員跨頁與登出後清除舊 shell，PWA offline 雙導覽掛載。
- #59 基準：React bundle 238076 bytes/gzip 73705；Chrome ready ms overview 330、attendance 183、entry 68、history 65、insights 106、settings 56；60 smoke wall median 644/p95 775/max 956。新增 overview→history 真實時鐘切頁後兩個動畫幀量測，需保持 shell 與實際 history root，1000ms 寬鬆上限；首輪沒有舊版同測法基準，不宣稱百分比加速。仍非正式 GAS/手機網路量測。
- 下一批管理員/統計 React，可按風險分批；後續共用狀態與殘餘原生 markup 逐步移除、統一 Vite 建置。勞健保、薪資扣項、Excel 實測、GAS/手機驗收保留。不操作正式資料或部署、不重新初始化、不自動 Merge。

## CI 修正紀錄
- #47740765832：242/242 程式測試、GAS 三檔、六頁 ready 及 GAS sandbox/固定人員等通過；overview→history 180ms 且 shell retained true。320px overview 瀏覽器場景失敗：總覽人員選擇探針先進入日誌，後續以可變 location.hash 判斷而誤跑日誌新增/選擇測試，產生未儲存草稿，正常離開確認阻擋切頁。修正以原測試路由 route 隔離手機日誌編輯（原 entry 場景斷言不變），增加 shell stages 診斷；未改草稿離開守衛。修正版待 CI。第一輪 ready ms 613/154/99/96/110/83；總覽比 #59 單次結果慢，非一致網路或重複採樣，不宣稱全站加速。
