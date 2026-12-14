# 美工獨立工作區 UI（v0.38.1 候選）

2026-12-10 #103 第一批CI #48444112503成功（318/318、60/60、300切頁、16PNG，桌/手機p95 34/36ms，GC增量363308/372152 bytes、DOM/listener/document零增量；主JS 586995/gzip184913 bytes及SHA256 7ee0a1091aa7411126bbd9bae063dd75f0d743647c622831300122ef762a92b7 與#278完全相同）。#101仍open待手動合併，#103仍草稿；續同分支v0.38.1 UI候選：artwork-preview獨立原生ESM，五分頁、白底鮮色漸層、趨勢/環形圖、四指標、活動/進度/採用率表；月份與單位篩選、空資料切換，數據由第一批真實模型運算但全部為合成資料，唯案件為目前展示狀態。無網路/儲存/原網站入口/正式權限或發布改動；獨立Vite IIFE單HTML輸出artifacts/artwork-preview，CI新增2尺寸Chrome操作驗收與PNG artifact。原主應用版本仍0.37.6，待本批CI及實際視覺。下批v0.38.2案件任務拖曳及編輯；正式持久化/授權/同步及發布待後續。

## 本機驗收
`npm ci` 後執行 `npm run dev`，開啟 `http://127.0.0.1:5173/artwork-preview/`；也可 `node scripts/build-artwork-preview.mjs` 產出 `artifacts/artwork-preview/artwork-preview.html`，直接用瀏覽器開啟。`node scripts/smoke-artwork-preview.mjs` 需 Chrome。CI artifact `workpulse-artwork-preview-*` 包含單HTML與1024/1366寬總覽PNG。不是正式網站；不可輸入真實資料。使用示範文字識別（非正式LOGO），五分頁只有瀏覽與篩選，任務拖曳/增刪、印刷入庫出庫表單下批才開發。空資料不畫假曲線；不同單位不混加；出庫組成對負值不畫環形圖。原網站發布流程不包含此展示版，未定案正式GAS登入/子應用部署、未提供手機響應式。
