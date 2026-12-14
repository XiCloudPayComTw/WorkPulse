// 發布邊界政策：目前美工仍為隔離候選，正式產物不得包含候選入口或模擬資料。
// 基準取自 #307 已通過的原網站 IIFE；未來正式整合需明確審查並更新此門檻。
export const BASELINE_SHA256='7ee0a1091aa7411126bbd9bae063dd75f0d743647c622831300122ef762a92b7';
const forbidden=/WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1|WorkPulseArtworkServer|wpArtwork(?:Lab|Integration|Candidate)|WP_ARTWORK_(?:LAB|INTEGRATION_LAB)|WORKPULSE_ARTWORK_(?:CANDIDATE|INTEGRATION)|data-demo-artwork-entry|demoIsolated|artwork-preview\.html|seed-event-|workspace-request-/i;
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
// CI 永遠不替代人工實機驗收；本階段沒有任何授權或部署入口。
export function releaseBlockers(){
 return ['真實 Google active/effective 身分與撤權','私人工作簿所有權及分享繼承','GAS iframe 儲存分區與跨重開/跨分頁恢復','實機 Sheets 鎖、讀寫延遲與交易一致性','實機備份、復原與排程','原網站 unified 正式授權/RPC/入口整合','資料持有者書面確認及回退方案'].map(item=>({item,status:'pending-manual'}));
}
