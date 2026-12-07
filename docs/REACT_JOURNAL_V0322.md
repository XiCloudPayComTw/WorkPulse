# v0.32.2 — 日誌 React 工作區

#57 已合併 main 6860de0，PR CI #47730893003 / main CI #47732986651 成功。

- React 元件 src/features/journals/react/JournalWork.jsx 接管工作項目、卡片收合、增刪按鈕及每日補充。保留日期/人員、正式儲存、草稿狀態、摘要及既有 controller，單一 draft 資料來源；native input/change 延續儲存/暫存/權限服務，不另建 RPC 或資料庫。歷史舊包與 source-only 測試保留原生 fallback。
- 穩定 WeakMap 物件識別鍵，刪除前項不交換後項 DOM 或資料；React memo 以純量欄位及穩定選項來源避免無關卡片重渲染。新增/刪除及收合只更新工作區及必要摘要，原資料欄位/草稿計時器/新增高亮/焦點保留；日期/人員變更、正式儲存與登出仍卸載整個 React root。手機 Bottom Sheet 由 React 管理其觸發按鈕，不能由舊 enhancer 重複插入，失敗回退原生選單。未提交草稿 offer 與儲存中禁用操作。
- 測試：原 10 尺寸 × 6 路由、真實時鐘六頁、PWA、GAS 權限、弱網、安全及歷史壓測保留。新增日誌 React 掛載、焦點與卡片節點身分、刪除後重編號、收合、真實本機草稿及同日追加後保留原紀錄/清除草稿測試；GAS 固定人員檢查 React 工作區。真實 GAS、手機鍵盤/IME、跨裝置、Excel 仍待驗收。
- #57 CI 基準：React bundle 224743 bytes/gzip 69926；overview 521、attendance 215、entry 95、history 79、insights 127、settings 84 ms；60 smoke wall median 757/p95 970/max 1016。新版 CI 待確認。節點保持不等於固定速度提升百分比，單次 CI 不等於真實網路速度。
- 下一批 v0.32.3 歷史 React；勞健保/薪資扣項、實機驗收不取消。不直接操作正式資料、部署、重初始化或替使用者 Merge。
