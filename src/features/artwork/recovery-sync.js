// 隔離驗收的本機交易日誌：只保存一筆待確認命令，不保存登入憑證或已確認的公司快照。
// 本機資料可能被刪除或修改，不是授權證明；每次重送仍由伺服器核對身分、版本與業務規則。
import {createArtworkSync} from './sync.js';
const PREFIX='workpulse:artwork:lab:pending:v1:';
const MAX_CHARS=24000;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===keys;
function validate(input){
 if(!exact(input,'command,companyId,expectedRevision,requestId')||input.companyId!=='jie'||
   typeof input.requestId!=='string'||!/^[A-Za-z0-9_-]{12,120}$/.test(input.requestId)||
   !Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||
   !input.command||typeof input.command!=='object'||Array.isArray(input.command)||typeof input.command.type!=='string')
  throw Error('待確認日誌格式損毀，須人工核對');
 return input;
}
// 以伺服器確認的範圍作為鍵值，不混用不同資料庫或帳號的待確認命令。
export function createArtworkPendingJournal({storage,scope}){
 if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||!storage)throw Error('待確認日誌範圍或儲存不可用');
 const key=PREFIX+scope;
 function load(){
  const raw=storage.getItem(key);
  if(raw===null)return null;
  if(typeof raw!=='string'||raw.length>MAX_CHARS)throw Error('待確認日誌容量或格式損毀');
  let parsed;
  try{parsed=JSON.parse(raw);}catch(error){throw Error('待確認日誌格式損毀，須人工核對');}
  if(!exact(parsed,'request,scope,version')||parsed.version!==1||parsed.scope!==scope)throw Error('待確認日誌範圍或版本不符');
  return validate(parsed.request);
 }
 function save(input){
  validate(input);
  if(load()!==null)throw Error('已有待確認交易，禁止覆寫');
  const raw=JSON.stringify({version:1,scope,request:input});
  if(raw.length>MAX_CHARS)throw Error('待確認日誌容量超限');
  storage.setItem(key,raw);
  if(storage.getItem(key)!==raw)throw Error('待確認日誌保存未確認');
 }
 function clear(input){
  // 不得清除其他分頁或其他交易的日誌，即使剛取得成功回應。
  if(!same(load(),input))throw Error('待確認日誌已變更，禁止清除');
  storage.removeItem(key);
  if(storage.getItem(key)!==null)throw Error('待確認日誌清除未確認');
 }
 return {key,load,save,clear};
}
// 同一來源及範圍的多分頁以 Web Locks 互斥；不支援時拒絕啟用，不使用不可靠的自製鎖。
export async function createArtworkRecoverySync({storage,locks,scope,transport,newRequestId,onChange}){
 if(!locks||typeof locks.request!=='function')throw Error('瀏覽器不支援跨分頁交易鎖，隔離寫入停用');
 const journal=createArtworkPendingJournal({storage,scope});
 const exclusive=fn=>locks.request(journal.key,{mode:'exclusive',ifAvailable:true},lock=>{
  if(!lock)throw Error('另一分頁正在處理交易，請稍後重新開啟');
  return fn();
 });
 // 建立時僅恢復待確認請求，不會自動送出或讀取快照。
 const core=await exclusive(()=>createArtworkSync({transport,newRequestId,onChange,journal}));
 const guard=fn=>exclusive(()=>{
  // 其他分頁完成或新增交易後，舊畫面不得繼續使用過時的本機日誌。
  if(!same(journal.load(),core.view().pending))throw Error('其他分頁已變更待確認交易，請重新開啟核對');
  return fn();
 });
 return {view:core.view,refresh:()=>guard(core.refresh),submit:command=>guard(()=>core.submit(command)),retry:()=>guard(core.retry)};
}
