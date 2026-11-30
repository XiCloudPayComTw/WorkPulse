# WorkPulse v0.27.0｜手機網頁與主畫面

使用者只使用正式 GAS 網頁，不開發原生 App、獨立 API 或額外 OAuth。基準 #44 已合併，main e16f1dc、CI #46342295104 全綠。v0.27.0 候選待 CI、使用者合併及手機實機。

## 員工操作

- iPhone/iPad：Safari 開啟公司提供的原始 /exec 網址，分享 → 加入主畫面 → 加入；若版本提供「以網頁 App 開啟」而獨立模式連線/記憶不穩，改用 Safari 一般網站。
- Android：Chrome 開啟同一網址，右上選單 → 加到主畫面 → 建立捷徑（選單文字依版本不同）。名稱 WorkPulse。
- 入口及登入頁內均提供說明；勿從 LINE 內嵌瀏覽器、Google iframe 網址或 GitHub Pages 展示版建立。GAS HtmlOutput.setFaviconUrl 設定公開既有 favicon.svg，失敗不阻止入口；僅圖示資源由公開 GitHub 提供，沒有額外登入或資料 API。桌面實際圖示、獨立模式與儲存由手機系統決定，可能顯示預設圖示。官方說明 https://developers.google.com/apps-script/reference/html/html-output 、https://support.apple.com/guide/iphone/iph42ab2f3a7/ios 、https://support.google.com/chrome/answer/15085120 。
- 捷徑若使用不同儲存容器，首次需重新驗證公司碼及選擇本人，不清除原瀏覽器資料。共用碼不是本人認證；同一儲存容器有效 token 綁定固定人員，不提供換人或自行新增。到期須重新輸入碼，原記憶仍在時沿用；伺服器驗證未通過不顯示資料。
- 確認姓名時先在本機記錄選擇，若綁定回覆遺失，原選擇固定，重試同一人。憑證與姓名寫入均讀回確認，失敗顯示可能需再驗證；後端回傳人員與 token claim 不一致則拒絕。解析 claim 不是驗證簽章，仍由伺服器授權。
- 網路明確離線時不送 RPC；連線恢復只更新提示，不自動重送。navigator.onLine=true 不保證 Google 可達；逾時或回覆遺失仍需人工核對及使用原 requestId 重送。進入背景時盡力暫存未提交日誌，回前景核對期限及連線。關閉頁面或系統終止可能遺失 shared-code 分頁草稿，非備份；不提供正式 GAS 離線冷啟動、SW 或自動同步。

## 實機驗收（合成測試資料）

1. 依 INSTALL_V0261.md 更新原 TEST 三檔，保留 ID、URL、部署存取權限；持有者確認管理台，匿名模式依 ACCESS_V0251.md 驗收。
2. iOS Safari、Android Chrome 各從原網址建立捷徑，啟動、選人、重開、背景前景、跨頁、登出及重輸碼；核對固定人員、圖示及記憶，記錄儲存限制。
3. 開啟日誌、填寫未提交資料，離線、儲存、恢復、核對原請求並手動重送；出勤同樣驗收；檢查不重複、不誤顯示已同步、無法暫存時保留頁面。
4. 320–430px、平板、橫向、鍵盤、安全區及底部操作區；GAS iframe sandbox 與實際手機差異須記錄。A01–A17 仍未完成，不宣稱正式營運。
