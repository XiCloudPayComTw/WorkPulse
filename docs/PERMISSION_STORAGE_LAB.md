# 權限儲存 GAS 隔離驗收（未執行實機）

此包不包含正式權限目錄、員工資料、管理 RPC 或網頁部署，不驗證真正 Google 身分。僅供資料持有者在新建空白試算表操作。

1. 新建私人空白試算表，命名為「WorkPulse 權限儲存驗收（隔離）」。不要複製正式工作簿，不要共用。
2. 只保留一個分頁 PermissionLab，A1 填入 WORKPULSE_SYNTHETIC_STORAGE_LAB_V1，其餘儲存格空白。
3. 由該試算表的擴充功能開啟 Apps Script，將本包 Code.gs 與 appsscript.json 放入新繫結專案。不要覆蓋正式專案，不要部署網頁應用程式。
4. 由編輯器手動執行 runPermissionStorageLab，核對授權只限目前試算表，查看執行日誌。
5. 驗收 1000、10000、40000 UTF-16 code units 合成文字的寫入、flush、讀回完全一致及清除，記錄各階段延遲；確認 A2 最後空白。
6. 若失敗，保留日誌及合成文字供人工核對，不自動清除未知內容。重測須使用符合空白前置條件的專用工作簿。

此驗收不代表分散式原子 CAS、真正身份、跨專案鎖或權限安全已完成。後續需驗證同一繫結專案中兩次同時操作的競爭、回應遺失、容量成長與歸檔，才可接入候選權限快照。正式資料與上線門檻不變。

## V2 分區及發布邊界驗收（v0.38.8-U，尚未實機）
另建符合相同名稱、單一 PermissionLab 分頁的私人空白試算表，A1 改填 WORKPULSE_SYNTHETIC_STORAGE_LAB_V2。使用同一 runPermissionStorageLab 與 currentonly 授權。A2 為合成發布索引，A3/B3 與 A4/B4 各為合成區段及描述；寫入後保留供核對，不重跑、不自動清除。
- 文件鎖內先發布區段1，再暫存區段2，確認指標仍為1，重試並發布2；重送相同已發布區間只讀核對、不再寫入。
- 兩段分別為1000、40000 UTF-16 code units，含繁體中文與補充平面字元，逐次 flush 並讀回完全相同、無公式。正常執行預期7次單格寫入及5個保留合成儲存格（不含A1）。
- 日誌預期 format:2、throughRevision:2、beforePublishRetry:true、afterPublishReplay:true、passed:true；失敗時保留現況，不自動清除或覆寫。新工作簿才能重測。
- 這是固定合成流程驗收，不是可供正式資料使用的通用儲存器；前後中斷是流程內模擬，不是真正程序終止、跨執行競爭或 Sheets 原子交易證明。仍需實機、實際權限及資料格式轉接驗收。

## V3 既有候選分區格式驗收（尚未實機）
另建相同名稱、單一 PermissionLab 分頁的私人空白試算表，A1 填 WORKPULSE_SYNTHETIC_STORAGE_LAB_V3。須使用建置 artifact 的 Code.gs（含編碼器生成的固定合成快照），不可只複製原始 .gs。
- 以既有 encodePartitions/decodePartitions 產生並核對 5 名虛構成員、revision 0 與 150 兩版快照；A/B 欄自第3列分別儲存完整 manifest 及分區，A2 為發布索引。
- GAS Utilities SHA-256/UTF-8 與原分區雜湊核對；每格逐次 flush/讀回，不允許公式，發布前後重新核對。兩版完整保留，不自動刪除。
- 預期日誌 labVersion:3、format:1、throughRevision:150、sha256Verified:true、retainedGenerations:2、passed:true。
- 仍僅是固定合成完整快照傳輸與發布順序驗收；未接實際權限變更、增量稽核、正式 RPC，非跨執行 CAS、真實程序中斷或 Sheets 原子性證明。實機驗收需由資料持有者在隔離工作簿進行。
