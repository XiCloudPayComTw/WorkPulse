# WorkPulse 同站 GitHub Pages 預覽（BR）

依使用者指示取消 BQ 另建 WorkPulse-Preview 的方案。唯一 repository 為 XiCloudPayComTw/WorkPulse；不需要額外 repository 或 Pages 設定。原 Pages 根目錄與 GAS 正式包保持原內容。新增同站 /preview/ 子路徑（不是另一個網站），提供完整原 UI + 美工模擬。若現有 Pages 使用預設 project site，網址預計為 https://xicloudpaycomtw.github.io/WorkPulse/preview/；發布成功後確認實際網址，不先宣稱已上線。

- PR 的 check / browser_smoke 仍驗證原站與隔離模擬；browser_smoke 產出版本、SHA256 檔案清單及 HTTP 子路徑測試，無真實資料。
- build_pages 先 npm run build 及原 release boundary，下載同次已驗收的 preview artifact（含隱藏 .nojekyll），確認精確 checkout SHA 與檔案白名單/摘要，再另建 artifacts/workpulse-pages-site。根目錄和 dist 位元組不變，只在發布容器加入 preview/。正式 GAS 及正式 release boundary 不放寬。
- 既有 deploy 僅 main、非 PR；候選分支仍禁止部署。需待 BR exact-head CI 完整通過，再按原發布流程確認更新；未合併、未部署前不能使用 /preview/。
- /preview/ 明確標示版本、模擬資料、禁止網路請求、記憶體替身、無 PWA。刷新重設；不能證明真實 Google 身分/資料讀寫/後端延遲。新版身分組操作與持久測試資料尚未整合。
- 原網站及已初始化 GAS 與四簿不需改設定，禁止把真實資料、金鑰輸入公開 Pages。
- BQ CI 49506177434 check/browser_smoke/artwork_soak/build_pages 通過，deploy skipped；BR 待驗。

## BS：最小發布提交
BR CI 49507941362 全非部署 job success，stage log 確認原根目錄 byte-identical。只移植 Pages 預覽建置、smoke、staging 與發布 workflow 至原 main 基線；候選 GAS/角色功能仍在 PR #113，未合入。main CI 通過才會發布；如失敗不部署。版本標記為實際發布 commit，尚未宣稱線上可用。

## BT｜BS 上線紀錄
main 0eb7190ae0441a78400accf2fdbca14c2cbe41b1，CI 49509475630 check、browser_smoke、build_pages、deploy success，soak 按 main 條件 skipped。部署環境 URL https://xicloudpaycomtw.github.io/WorkPulse/；/preview/ 由發佈包提供，但本回合無法直接讀取公開頁面，未宣稱真人驗收。候選 PR #113 不合入，保留原 main/GAS 發布邊界。

## BU｜角色模擬模型
沿用 main 既有 roleCatalog/permissionCatalog/evaluatePermission，以固定虛構名冊模擬最高管理員、多角色聯集、個別授權、停用、公司隔離及允許/拒絕紀錄。此處 synthetic identity 只供本機政策驗收，非 Google 登入或正式授權；不改正式 RPC 或原網站導航。

## BV｜完整網站內角色測試工具
只在 Pages preview 加入可收合控制台：公司、虛構操作身分、成員、複數角色、個別授權、合併能力、操作範圍測試與稽核。原 UI 仍可自由操作；未接入實際路由或資料操作限制，避免把展示模擬當真權限。正式 dist 不變。

## BW｜限定測試資料保存
只有 Pages preview 專用 storage adapter 保存日誌、出勤、選取人員與角色紀錄；每個 key 加 workpulse-preview:data:v1:，不讀寫原站 key。薪資欄位非空不保存出勤資料，薪資/其他未知 key 僅記憶體。重設只刪測試 key。瀏覽器禁止或容量不足時仍可使用暫存，無跨裝置同步，工作交代與美工仍暫存。

## BX｜回歸驗收
新增角色聯集/本人範圍/公司隔離/停用/依賴/owner-only/稽核及 namespace 儲存測試；HTTP Chrome probe 增加角色工具、員工不能改權限、會計能力及原站資料隔離驗證。BT–BX 基於已發布 BS main 的 preview-only 分支，未合入 BR 候選後端。新版 CI 尚待，未發布。

## BY｜第一批 UI：同頁美工與雙層滑動導覽
永久交接 PROJECT_HANDOFF.md 新增 2026-12-16 使用者七項要求及五批順序；原始 TXT 保存 docs/ARTWORK_CATALOG_USER_SOURCE.txt。BX browser probe 失敗確認為 driver UTF-8 缺失，補 meta/HTTP charset。Pages-only 用原六頁美工 iframe 嵌在原 main，保留主列與公司側欄，隱藏子頁重複外殼，不另開分頁，按原導航/切公司恢復原頁；保留模擬狀態，未接正式後端。主列/子列使用一個滑動高亮、彈性 CSS transition、ResizeObserver 與 reduced-motion。新增 Chrome probe 驗證同頁、子列、切回。未完成其餘四批，CI待驗，未發布。

## BZ–CD UI 修改
BZ 96 項原文目錄、固定四列等高卡片與插入推擠；CA 直接數量 +/-、新增 SKU、盤點流水；CB 步驟與工作編號；CC SVG 曲線與漸層環形；CD 整合回歸與固定展示時鐘。使用者需求已寫 PROJECT_HANDOFF.md。BY CI 49692979989 公司切換 smoke 失敗，改同步觀察與等待；本批新 CI 待驗。主站及 GAS 未修改、未發布，僅預覽模式目錄替換。呼吸動畫三輪，減少動態偏好可停用，不採 CDN。

## CE–CI｜發布前修正及回歸
CD 49696515034 check success、browser_smoke fail（not-ready），後續未執行。CE 具名等待與逾時階段；CF 驗證未存日誌跨公司阻擋、正常保存後切換；CG 內嵌高度與公司殼層同步；CH 重新整理保存日誌及角色紀錄；CI 同站發布容器的真腳本正向及負向測試。未取消安全/功能斷言；待新版 exact-head CI，main 0eb7190 不動。原站已部署 BS，不能宣稱新版已發布。

## CL–CP｜原站身分管理介面
CK CI 49711213952 check/browser_smoke/build_pages success。CL 主列同站身分頁、兩公司可進入；CM 三欄成員搜尋/角色卡/有效權限來源；CN 未儲存角色草稿鎖定與取消；CO 公司及操作人稽核、篩選及重設保護；CP Chrome 端到端及舊紀錄相容測試。永久交接檔逐批更新。只使用虛構身分及本機儲存，正式後端授權仍未接，未發布。

## CR｜實測後修正
CQ 49715722543 部署成功。歷史清單預設全部收合且單日展開，透過 preview-only 編譯轉換保留正式 bundle；身分權限改在系統設定內收合區塊，點石成金以系統設定入口呈現；美工主/子導覽統一藍色選取，未選取中性。新增 HTTP probe，未發布，待 CI。

## CS｜點石成金工作交代留存
獨立本機測試工作單、按月/日期收合查閱、載回編輯及截圖，版本檢查防止未讀取覆寫；未接正式 GAS，資料與潔而樂隔離。CR CI 49722089240 已通過，CS 待驗收。
