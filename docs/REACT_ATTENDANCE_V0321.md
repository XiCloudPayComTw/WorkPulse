# v0.32.1 — 出勤表 React 元件化

2026-12-07：#56 已合併 main f8530dc，PR CI #47728497861 / main CI #47729816799 成功。本批不改 GAS、Sheets、權限、離線儲存契約或薪資規則。

- src/features/attendance/react/AttendanceEditor.jsx：原生日期與時間欄位、日別/假別、備註、工時預覽、儲存及捨棄由 React 渲染；同一 attendanceState 為唯一資料來源，native input/change 由既有 controller 驗證、寫草稿與正式提交；React 暫使用 uncontrolled controls 以相容站內時鐘、手機 Bottom Sheet 及原生事件。不是已完成全出勤頁或全站 React 化。React 不自行呼叫 GAS。
- src/react/entry.jsx：明確管理 attendance root；切換頁面、登入 gate、日期/月/人員切換與儲存刷新前卸載，避免失去 React 生命週期。既有無 React 的歷史 public/admin 和 source-only 測試仍使用 fallback；正式 Pages/unified GAS 直接插入 host，不再生成重複 HTML 表單。
- 每次有效欄位輸入只更新草稿、React 預覽及 dock；change 時非備註欄位更新日曆，確認資料的明細/統計/匯出不重建。input 與 change 相同值不重覆寫草稿。儲存成功後整頁更新以重讀已確認資料；保留原跨月份、確認、日期、前一日複製及請假分鐘 reset。手機 React 按鈕使用既有 Bottom Sheet，無法開啟時回到原生下拉；舊 enhanceMobileSelects 不得插入 React owned region。原樣式、首屏、底部儲存、16px 輸入、直/橫向及弱網維持。
- 10 尺寸 × 6 路由測試保留，出勤追加實際 React mount、工時/自動午休、手機選假、請假分鐘歸零、備註焦點及游標、表單/明細/統計節點保持、實際本機儲存且 revision 更新與 React 卸載重掛。GAS 既有允許/拒絕 Excel 場景加驗 React 掛載。六頁 real-clock 探針要求出勤 React 已掛載；原 Node、安全、PWA 與壓力測試保留。實際 GAS 寫入、手機鍵盤/IME、Excel 尚待 TEST。
- #56 PR 基準：React bundle 218949 bytes / gzip 67700；本機 Chrome ready ms：overview 545、attendance 194、entry 87、history 81、insights 124、settings 69；60 smoke wall median 736 / p95 835 / max 956。新版包體/速度需 CI，不能以單次跑分推論真實雲端加速。輸入保持 DOM 身分是明確回歸條件，不是聲稱速度提高固定比例。
- 後續 v0.32.2 日誌 React；v0.32.3 歷史；其餘依遷移規格，保留勞健保/薪資扣項與實機驗收。不得自行 Merge、重初始化、修改正式資料或部署。
