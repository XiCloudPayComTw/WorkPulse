# v0.33.3 — 共用表單、選單及生命週期

## 中斷恢復
#62 已合併 main b367480cd28345f553d09da2519546398137ba6e，PR CI #47748703999 / main CI #47753613189 成功。2026-12-07 使用者回報對話串流中斷；核對 GitHub 發現原分支 feat/workpulse-v0333-react-forms-lifecycle 已 ahead 2、behind 0，head 9effbe72e631e22d15fa726f361a231fb6847e9b，19 檔修改，無 PR 或 CI。接續既有提交，不重做或 force push。

## 實作
- AdminEditor.jsx 接管管理員名稱、狀態、個人 Excel 匯出授權表單；ReportFilters.jsx 接管日期、快速區間、人員/部門/專案/類型/狀態查詢。沿用原 native input/change/action、單一狀態、角色及後端驗證；不新增權限、RPC、薪資計算、資料庫。保留舊原生 fallback。
- SheetChoice.jsx 共用出勤與日誌選單、原底部 Sheet、native fallback、useDeferredFocus cleanup。只有原 controller 寫入草稿；事件只在 select 尚存活且未禁用時執行。
- mobile-workflow.js 訂閱7個 app-lifetime 監聽器，init 重複呼叫不重註冊，dispose 使用同一 handler removeEventListener，清除 focusout timer、observer、dialog、viewport 記憶；pagehide 保存必要草稿後 dispose，pageshow 可重新啟用。隱藏分頁保留必要全站服務，釋放畫面資源。
- admin roster loadAdmin / cancelAdminRead：離開 team 或登入 gate 停止等待讀取，AbortSignal 清除前端 timeout/loading，舊 controller 身分不符不覆寫新名單；原儲存及必要寫後 bootstrap 不可取消。GAS 已送出請求不保證停止伺服端。
- 仍有 legacy controller、其他管理診斷/備份/稽核表單與全站 listener 尚未整合；不是整站 React 化完成，也未證明零 memory leak。

## 驗收
原60組響應式、6尺寸 GAS owner mock、PWA、資料安全及部署驗證保留。新增管理 React editor 權限欄、報表篩選 85→0→85、每場景3輪 overview/history（舊節點卸載及 observer 不累積）、7個 listener idempotent init/dispose/restart、名單取消讀取與晚回應隔離測試。CI 待確認。實機 BFCache、記憶體 heap、長時間切頁、真實 GAS/手機/Excel 仍待驗收。

## 效能基準
#62 bundle 263480 bytes / gzip 80082；本機 Chrome ready ms overview584 attendance125 entry83 history80 insights142 settings70，overview→history192ms，60 smoke wall median858/p95 1020/max1268。新版以 CI 為準，單次本機 runner 非真實網路對照，不宣稱整站固定加速比例。

## 下一階段
依風險分批清理 legacy fallback、Vite 完整建置及剩餘共用介面，延續六大開發原則與生命週期驗收。勞健保、薪資扣項、Excel、真實 TEST/正式驗收仍是待辦。不寫 main、不自動 Merge、不操作正式資料、不重新初始化或部署。
