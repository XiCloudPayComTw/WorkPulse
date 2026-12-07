# v0.33.2 — 總覽、設定與生命週期

#61 已合併 main 093bfb1，PR CI #47746324868 / main CI #47747081941 成功。

## 遷移
- OverviewPage.jsx / SettingsPage.jsx：React 接管總覽、手機主要入口、桌機四指標、近期記錄、設定名稱維護、備份操作呈現；沿用原資料服務、事件、權限與本機/雲端隔離。手機不建立桌機統計 model；桌機單一 snapshot/month/person selector，共用統計及最近3日/每日期最多4項預覽，離頁釋放。保留無 React 的 legacy fallback。Glyph.jsx 共用新增圖示。不是所有 controller 已 React 化。
- useDeferredFocus.js：延後焦點只屬於存活元件，重複排程取消前一幀，useLayoutEffect cleanup 取消未執行 RAF，ref.isConnected 守衛。出勤/日誌選單共用。原新增高亮 timer 由頁面 owner 清理；history debounce 既有清除保留，history cache 可 clear。報表 cache 離頁清除，登入 gate 清理報表 payload。
- 行動版 dock ResizeObserver 只在可見的手機頁面維持，登出/背景 disconnect 並清空 refs，返回可見重新建立；非必要 viewport refresh 背景略過。草稿 flush、登入逾期、必要寫入/離線確認保留。全站 listener 仍是 app-lifetime，尚未完成全站非同步資源盤點。
- 報表讀取 AbortController：離頁、條件變更、session reset 取消前端等待，清除 timeout/abort listener/loading，token 防止遲到結果覆蓋。已送出的 google.script.run 不支援取消伺服端執行；不等同中止 GAS。禁止傳入 signal 取消 mutation。其他 RPC 仍採原有 timeout、token、request ID，後續逐步盤點。

## 測試
保留原 10尺寸×6路由、6尺寸 GAS 管理員、PWA、權限與資料測試；新增 observer 活動計數、合成 visibility hidden/visible 暫停恢復、桌機設定新增與更名、總覽 mount 和手機不渲染桌機統計、快取清除、取消讀取/忽略晚回覆/拒絕取消寫入。真實手機背景、記憶體 heap 長時間測試、GAS 真實回應仍未驗收。

#61 baseline bundle 249240/gzip 76391 bytes。以下是上一批 CI 原始量測（本機 runner，非正式網路）：

```
PERF real-clock local readiness {"route":"overview","readyMs":387,"domContentMs":381,"navigationMs":64,"shellRetained":true}
PERF local overview-to-history navigation 64 ms; retained shell: true
PERF real-clock local readiness {"route":"attendance","readyMs":111,"domContentMs":106}
PERF real-clock local readiness {"route":"entry","readyMs":88,"domContentMs":80}
PERF real-clock local readiness {"route":"history","readyMs":79,"domContentMs":59}
PERF real-clock local readiness {"route":"insights","readyMs":140,"domContentMs":137}
PERF real-clock local readiness {"route":"settings","readyMs":70,"domContentMs":59}
PERF local browser smoke (includes Chrome startup and test interactions; not production GAS): {"samples":60,"medianMs":946,"p95Ms":1122,"maxMs":1206}
```

新版 CI 待確認，不宣稱首次載入或記憶體已改善特定百分比。下一批剩餘管理表單/共用元件、持續資源管理與最終 Vite 整合；勞健保/扣項、GAS/手機/Excel 及正式驗收保留。不自動 Merge/部署、不改正式資料。
