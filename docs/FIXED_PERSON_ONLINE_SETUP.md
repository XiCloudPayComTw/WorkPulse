# BJ 純線上初始化（獨立輔助程式）

此檔不是 BJ 的 Web App，也不變更 BJ 已通過 CI 的 commit。僅供管理員在全新空白 GAS 測試專案編輯器執行一次。禁止在正式專案或現有資料簿執行，禁止部署此初始化程式。

- 先確認四個新測試簿名稱與初始化檔完全相符，且各只有一個空白分頁。將對應 ID 填入檔案頂部，不提交 ID 到 GitHub。
- 潔而樂專案只執行 setupJieTest；點石成金專案只執行 setupDianTest。登入同一管理員帳號，按 GAS 編輯器執行並授權。
- 初始化只寫測試簿表頭、LabGuard 及該測試專案 Script Properties。隨機測試金鑰不印出；後續管理員可從專案設定查看 ACCESS_CODE，切勿分享。
- 若執行中途失敗，跨簿/Script Properties 並非原子交易，可能有部分初始化；不要重跑、刪除或覆寫資料，先確認執行紀錄。
- 成功後完全替換暫時 Code.gs 為對應 BJ 套件 Code.gs，加入 Index.html 與 appsscript.json，保留 Script Properties。再依原實機驗收文件部署。尚未在真 GAS 執行，且不能判斷被刻意改名的正式簿，因此必須人工確認是新建空白簿。
