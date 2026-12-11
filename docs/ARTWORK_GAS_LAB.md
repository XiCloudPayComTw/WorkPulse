# 美工獨立 GAS 連線驗收（E1）

僅限資料持有者手動建立全新 Apps Script 專案及私人空白測試工作簿。禁止使用原網站專案、正式資料、正式工作簿或現有月檔。此包不包含原網站或備份維護程式，不替代正式 unified 三檔。

## 預備
1. 使用虛構資料，建立私人工作簿，僅一個工作表 ArtworkLabEvents，A1 為 workpulse:jie:artwork:lab:v1: 加上自訂的 32 位小寫十六進位隨機命名空間。其餘空白；不可含公式。禁止其他人或其他專案直接寫入。
2. 從已通過的 CI artifact workpulse-artwork-gas-lab 下載三檔，在新 GAS 專案置入 Code.gs、Index.html、appsscript.json。不要替換正式三檔。
3. Script Properties 設定 WP_ARTWORK_LAB_OWNER（持有者 Google email）、WP_ARTWORK_LAB_SHEET_ID（測試工作簿 ID）、WP_ARTWORK_LAB_NAMESPACE（上述命名空間）、WP_ARTWORK_LAB_ENABLED=true、WP_ARTWORK_LAB_WRITES_ENABLED=false。不要設定原網站 WORKPULSE_* 參數。
4. 手動建立僅自己可存取且以自己執行的測試部署。先測讀取，確認版本0與0家店，再由持有者將寫入旗標改為 true 並重新開啟頁面。實際帳號可用性及 Workspace 存取政策須人工確認。

## 驗收
- 未啟用、非持有者或錯誤專案拒絕；錯誤工作表標記/公式拒絕。
- 主動連線後才讀取。新增一個虛構店名，確認版本加一及唯一事件。兩個同帳號分頁讀取同版本，第一筆成功，第二筆衝突後重讀。
- 斷線或回應逾時保持待確認，只重送原請求；禁止關閉分頁或另建同一交易。未提供跨重開保存，請勿用正式資料測試。寫入開關關閉不等於已確定未提交，舊請求可查回已提交結果。
- 紀錄 GAS 執行時間及 Sheets 延遲，不從 Node 模型量測推算。測完關閉啟用與寫入旗標，撤除測試部署由持有者人工處理。不要刪除任何正式資料。

範圍雜湊不是憑證；同一測試工作簿的歷史不可由外部覆寫、回退或截斷。測試包沒有員工授權、正式入口、六頁雲端版、自動備份或正式工作簿遷移。真正部署尚未進行。