# v0.34.1 — React 區域與共用控制器

#64 已合併 main 089d3032b65b3ca305c8c03b9952d6be97f22193；PR CI #47757003814 / main CI #47757283811 全數成功。

- src/react/region-registry.js：統一12個 React region 所有權，依 scope page/shell 管理。相同 host 重用 root，換 host 先卸載；拒絕不連接的 host、拒絕同一 host 雙重所有權。卸載同步釋放 registry 記錄及 DOM marker。activeRegions 僅暴露 region keys，不含資料或 host 參照。保留既有 flushSync 及 UI 元件，非整站單一 root。
- src/react/entry.jsx：保留既有 mount 與 attendance 局部卸載契約，取消各區 root/host 全域變數與散落卸載函式；統一 unmountPage / unmountShell / unmountAll。src/app/main.js 共用 releasePageView、finishPageView 及標題資料，保留頁面資料/權限/草稿/RPC controller。歷史 public/admin 與 source-only fallback 仍保留，不一次移除全部原生 HTML。
- src/app/dialog.js：登入 gate 取消尚未完成的確認視窗，settle false，移除視窗且不回焦舊節點；正常確認仍保留原行為，不取消已送出的寫入。
- 測試：單元 100輪模擬 root 生命週期、相同/替換 host、雙重所有權、未連接 host、重複清理、gate 取消對話；60組瀏覽器反覆切頁額外驗證四個存活區域（header、desktop、mobile、history），GAS mock 登出 activeRegions 歸零。保留所有原 observer、草稿、RWD、PWA、Pages/GAS 位元組驗證與權限回歸。
- #64 基準：完整 bundle 523752 bytes/gzip161932；ready ms overview291 attendance104 entry60 history62 insights118 settings76；overview→history62ms；60 smoke wall median851/p95 1007/max1116。新版待 CI；單次 runner 非嚴格同環境對照。單元100輪不是實際 heap 分析，不可宣稱零記憶體洩漏。
- 下一批 v0.34.2 增加真實長時間 Chromium heap/DOM/資源壓測，v0.34.3 依結果優化。殘餘橋接、舊 HTML、管理診斷/備份/稽核、全站生命週期與正式實機尚未全面遷移。勞健保/扣項、真實 GAS/手機/Excel 及正式驗收保留。不自動 Merge、部署或修改正式資料。
