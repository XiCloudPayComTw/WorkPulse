# 快速定位

- v0.41.10 每日工作台、工作類型群組及長工時核對：[實作與驗收](DAILY_WORKSPACE_V04110.md)（候選）
| 範圍 | 入口與依賴 |
|---|---|
| 導覽、權限狀態、路由 | src/app/main.js、src/services/cloud.js、apps-script/shared/Core.gs |
| 雙品牌、載入、響應式 | src/app/loading.js、src/app/company-logos.js、styles/index.css、styles/field-mobile.css |
| 日誌輸入、統計 | src/features/journals/react/JournalWork.jsx、src/features/reports/reports.js、react/ReportResults.jsx（reports 下），journal-html.js 離線人員分頁 |
| 出勤與匯出 | src/features/attendance/attendance-ui.js、src/features/payroll/payroll-ui.js、apps-script/attendance/AttendanceRange.gs |
| 單檔薪資 | src/features/payroll/ 下 payroll-html.js 組裝，payroll-html-calculation.js 純計算，payroll-html-template.js 排版，payroll-automation.js 工資/自動欄位，payroll-team.js 人員/批次，payroll-notice.js 通知單 |
| 美工與工作交代 | src/features/artwork（production-ui、production-views、setup-ui（持有者設定診斷）、catalog、service）、apps-script/artwork/ProductionOperations.gs；src/features/dispatch；demo-preview 僅 CI 歷史展示 |
| 驗收 | tests/ 依模組找測試，scripts/browser-smoke.mjs、scripts/performance、scripts/verify-gas-package.mjs、scripts/artwork-release-policy.mjs |
