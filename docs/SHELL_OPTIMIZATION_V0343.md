# v0.34.3 — 共用區域渲染優化

#66 已合併 main ca811c6005fdb317f947de554b009a64af5d4c6b，PR CI #47762078942 / main CI #47763980162 全數成功。

## 實測基準（#66 PR CDP）
| metric | desktop | mobile CSS viewport |
|---|---:|---:|
| GC 後 warm Heap bytes | 2761288 | 2624216 |
| 第10輪 | 3149092 | 2798104 |
| 第20輪 | 3244724 | 2914844 |
| 第30輪/idle | 3297740 | 2981360 |
| 增量 | 536452 | 357144 |
| DOM nodes (無增量) | 1095 | 1093 |
| listeners (無增量) | 628 | 628 |
| documents (無增量) | 4 | 3 |
| observer / root | 0 / 4 | 1 / 4 |
| timer / interval / RAF | 0 / 0 / 0 | 0 / 0 / 0 |
| navigation median/p95/max ms | 33/34/85 | 33/34/46 |

Heap 有限成長且在原護欄內，非 leak 診斷；不得假定 shell 是根因。#66 bundle 520978/gzip161746、ready ms 502/107/51/45/60/52、overview→history155ms、60 smoke median893/p95 1022/max1131。原始 CI artifact 保留30日。

## 實作
- src/app/navigation.js：local/admin/guest 三組固定不可變桌機/手機清單，保持原角色及手機路由規則，不保存個人/登入資料。PageHeader、Navigation memo、固定 SVG shapes，避免相同 props 及每次 icon render 重建全圖示映射。
- createShellMarkupUpdater 使用 WeakMap(host→last markup) 僅管理 top-actions、support、waiting、field recovery；重新計算必要狀態，輸入相同才跳過 DOM write。不同人員/權限/網路/離線資料必須更新；獨立 lamp 更新 invalidate，PWA refresh 透過同一 updater。支援面板開啟狀態保留，切頁仍關閉人員選單；gate clear，舊 host 不被強引用。
- 不快取功能頁 DOM，不修改資料、draft、正式寫入及原生命周期/權限 guard，仍 unmountPage，歷史相容包保留。不是完整移除 legacy UI，也不宣稱此修改能消除 Heap 成長。

## 驗收
- 同一 Chrome 200 task fixture、5輪暖機+30輪正式、300次切頁、12次 visibility 合成事件、原 CDP GC/DOM/監聽器/observer/root/timer 護欄不變；測試內額外計數四個 slot 的 innerHTML setter。固定工作負載預期 desktop actions 120、mobile 60（主功能入口顯隱變化），support/wait/recovery 0（本機無變化）。舊版每次 render 寫入所有 slot，但沒有相同計數探針的歷史實測，不宣稱舊版精確次數或百分比。
- 新增單元測試、60 組真實 Chromium 切頁人員節點身分/選單關閉，GAS guest mock 支援面板保留與 offline/online lamp 失效、既有 PWA/資料保護及 Pages/GAS 一致性。CI 待確認。新增 probe 可能稍微改變測量開銷，非嚴格同機同時 A/B；不降低原護欄。
- 若 Heap 仍增加，後續可用 allocation/heap snapshot 及更長同負載測試釐清 retained objects；數十輪非數小時 soak，真實手機/GAS/Excel 尚待驗收。勞健保、扣項、薪資 Excel 仍待辦（網站禁止計薪）。不自動 Merge/部署、不寫 main、不重初始化。

## 使用者截圖回報：日誌操作版面
同批 #67 修正日期／人員高度與上緣不齊：星期置於日期標籤列，46px 控制項，同列或窄版堆疊；三步「確認填寫對象、記錄當日工作、每日補充」，內容欄醒目、工作類型與專案同列、清楚的正式儲存說明，摘要降為次要，1280px 以下不占主工作區側欄。保留相同資料、既有行動底部操作與所有 guard。新增10尺寸幾何/步驟/儲存說明驗證。第一輪 #47766284479 CDP 300次通過：桌機/手機 GC後增量526460/357360 bytes，DOM及監聽器無增量，p95 50/50ms，共用slot writes符合120/60 actions、其他0；320px shell 探針錯以桌機選單判定手機 bottom sheet，已按實際選單型態修正，不降低其他驗收。修正版 CI 待確認。截圖是既有版本實際缺陷，非新版實機驗收。
