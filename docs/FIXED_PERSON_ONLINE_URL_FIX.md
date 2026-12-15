# BJ 潔而樂實機部署網址修正
使用者已完成兩間公司初始化；潔而樂 owner-portal 首次開啟回報「隔離部署網址未確認」(1704 行)。已核對原 BJ 私有函式 wpFixedPortalUrl_ 的 URL 白名單；真 getUrl() 值未取得，不能斷言根因。此修正接受 Google 多帳號與舊版網域路徑並轉為前端已接受的 canonical path；允許管理員於隔離 GAS Script Properties 指定 WP_FIXED_LAB_PORTAL_URL（須為部署管理畫面複製的同專案 exec URL，不含 query）。不改 owner、裝置、角色或資料守衛。暫時可在已部署的 BJ 測試 Code.gs 只替換此私有函式、更新原部署至新版本。新增單元測試，尚未跑 CI 或實機。不得覆寫正式站或重新初始化。
