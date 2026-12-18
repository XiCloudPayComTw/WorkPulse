// 發布邊界政策：目前美工仍為隔離候選，正式產物不得包含候選入口或模擬資料。
// 基準更新：v0.39.4 三分頁離線薪資工作台、通知單 PNG、保留正式與預覽隔離；本機 npm run verify 解碼比對，Pages/unified GAS IIFE 一致。
export const BASELINE_SHA256='f46facb2633470e4f3ca54522f359b3f38641de3f63c719f2e636a3d008d0b27';
const forbidden=/WP_PERMISSION_LAB_FIXTURES|WORKPULSE_SYNTHETIC_STORAGE_LAB_V[123]|runPermissionStorageLab|WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1|WorkPulseArtworkServer|wpArtwork(?:Lab|Integration|Candidate)|WP_ARTWORK_(?:LAB|INTEGRATION_LAB)|WORKPULSE_ARTWORK_(?:CANDIDATE|INTEGRATION)|data-demo-artwork-entry|demoIsolated|artwork-preview\.html|seed-event-|workspace-request-/i;
const labNames=['Code.gs','Index.html','appsscript.json'];
const labRpc=['doGet','wpArtworkLabExecute','wpArtworkLabRead','wpArtworkLabStatus'];
const labScopes=['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/userinfo.email'];
function require(ok,message){if(!ok)throw Error(message);}
const identical=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// 檢查正式檔案路徑及可讀文字；原始 IIFE 另由 SHA-256 與 GAS 解碼比對。
export function checkProductionFile(path,content){
 require(!/(?:artwork|simulation|demo-preview|integration-lab|gas-lab|permission-candidate|candidates\/permissions)/i.test(path),'正式產物包含候選路徑：'+path);
 if(typeof content==='string')require(!forbidden.test(content),'正式產物包含候選標記：'+path);
}
export function checkProductionDigest(digest){require(digest===BASELINE_SHA256,'原網站 JS 基準已變更，須明確審查');}
// 隔離 GAS 包精確三檔、四公開入口與最小 OAuth；禁止模擬種子及原站正式 RPC。
export function checkLabPackage(files,{employee=false}={}){
 require(identical(Object.keys(files).sort(),labNames),'隔離包必須只有三檔');
 const {code,html,manifest}= {code:files['Code.gs'],html:files['Index.html'],manifest:JSON.parse(files['appsscript.json'])};
 const names=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]);
 require(new Set(names).size===names.length,'隔離包函式重複');
 require(identical(names.filter(n=>!n.endsWith('_')).sort(),labRpc),'隔離公開 RPC 不符');
 require(manifest.timeZone==='Asia/Taipei'&&manifest.runtimeVersion==='V8'&&Array.isArray(manifest.oauthScopes)&&identical([...manifest.oauthScopes].sort(),labScopes),'隔離 OAuth 或執行環境不符');
 require(!/WORKPULSE_UNIFIED_PORTAL|seed-event-|workspace-request-|data-demo-artwork-entry|<script\b[^>]*\bsrc\s*=|<script\b[^>]*type=["']module/i.test(html),'隔離頁混入正式入口、種子或外部程式');
 require(/wpArtworkLabStatus/.test(html)&&/wpArtworkLabExecute/.test(html),'隔離頁缺少連線轉接');
 require(employee?/function wpArtworkIntegrationLabValidateBook_\(/.test(code)&&/wpArtworkIntegrationLabValidateBook_\(book,id\);/.test(code):!/function wpArtworkIntegrationLabValidateBook_\(/.test(code),'隔離包資源守衛類型不符');
 require(!/function wpSharedSaveJournal\(|function workPulseInitialize\(/.test(code),'隔離包混入正式寫入介面');
}
// 權限候選另有獨立編輯器驗收包；不可作網頁部署或混入正式三檔。
export function checkPermissionLabPackage(files){
 require(identical(Object.keys(files).sort(),['Code.gs','README.md','appsscript.json']),'權限驗收包檔案不符');
 const code=files['Code.gs'],manifest=JSON.parse(files['appsscript.json']);
 const names=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]);
 require(identical(names,['runPermissionStorageLab']),'權限驗收包公開入口不符');
 require(manifest.timeZone==='Asia/Taipei'&&manifest.runtimeVersion==='V8'&&identical(manifest.oauthScopes,['https://www.googleapis.com/auth/spreadsheets.currentonly']),'權限驗收包 OAuth 不符');
 require(/WORKPULSE_SYNTHETIC_STORAGE_LAB_V3/.test(code)&&/WP_PERMISSION_LAB_FIXTURES/.test(code)&&/getActiveSpreadsheet\(/.test(code)&&/getDocumentLock\(/.test(code),'權限驗收包缺少隔離守衛或固定合成資料');
 require(!/\b(?:DriveApp|UrlFetchApp|ScriptApp)\b|\bopenById\s*\(|\bopenByUrl\s*\(|WORKPULSE_UNIFIED_PORTAL/.test(code),'權限驗收包混入外部資源或正式入口');
}
export function checkPermissionConsole(html){
 const policies=[...html.matchAll(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/gi)];
 require(policies.length===1&&policies[0][1]==="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'",'權限控制台 CSP 不符');
 require(!/<script\b[^>]*\bsrc\s*=|<script\b[^>]*type=["']module|WORKPULSE_UNIFIED_PORTAL/i.test(html),'權限控制台混入外部程式或正式入口');
 require(/權限控制台｜隔離模擬/.test(html),'權限控制台缺少隔離標示');
}
export function permissionReleaseBlockers(){
 return ['實際 GAS 身分與個人公司綁定','真實 Sheets 分區保存與跨執行競爭','正式 RPC 逐項資料範圍及鎖內授權','正式權限控制台接線與撤權驗收','資料持有者核准、遷移及回退'].map(item=>({item,status:'pending-manual'}));
}
// CI 永遠不替代人工實機驗收；本階段沒有任何授權或部署入口。
export function releaseBlockers(){
 return ['真實 Google active/effective 身分與撤權','私人工作簿所有權及分享繼承','GAS iframe 儲存分區與跨重開/跨分頁恢復','實機 Sheets 鎖、讀寫延遲與交易一致性','實機備份、復原與排程','原網站 unified 正式授權/RPC/入口整合','資料持有者書面確認及回退方案'].map(item=>({item,status:'pending-manual'}));
}
