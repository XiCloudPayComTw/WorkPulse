// 美工前端同步控制器：只接受伺服器確認的快照，不將樂觀畫面當成正式儲存。
// 注入 transport、識別碼工廠、狀態通知及選用的待確認日誌；核心不依賴 DOM 或瀏覽器 API。
const keys=['stores','templates','projects','products','batches','entries'];
const clone=value=>JSON.parse(JSON.stringify(value));
function snapshot(value,min=0){
 if(!value||value.companyId!=='jie'||!Number.isSafeInteger(value.revision)||value.revision<min||
    !value.state||keys.some(k=>!Array.isArray(value.state[k])))throw Error('伺服器快照無效或版本倒退');
 return clone({companyId:value.companyId,revision:value.revision,state:value.state});
}
// 只有明確未提交的結構化拒絕才能解除待確認；網路錯誤及未知回應一律保留原請求。
export function createArtworkSync({transport,newRequestId,onChange=()=>{},journal=null}){
 // 日誌讀取及格式檢查失敗時，建立控制器即拒絕，不開放新交易。
 let confirmed=null,pending=journal?journal.load():null,status=pending?'uncertain':'idle',message=pending?'已恢復原始待確認交易，請人工核對並重送':'尚未讀取',rejected=null,busy=false;
 const view=()=>clone({confirmed,pending,status,message,rejected,busy});
 const notify=()=>{try{onChange(view());}catch(error){/* 畫面通知失敗不得改變交易確認結果。 */}};
 const set=(s,m)=>{status=s;message=m;notify();};
 const available=()=>{if(busy)throw Error('目前有操作進行中');};
 async function refresh(){
  available();if(pending)throw Error('請先確認原始交易');
  busy=true;set('loading','讀取伺服器資料中');
  try{confirmed=snapshot(await transport.read(),confirmed?.revision??0);busy=false;set('ready','已取得伺服器資料');return view();}
  catch(error){busy=false;set('read-error','讀取失敗，保留上次確認資料');return view();}
 }
 // 僅在 ready 狀態產生新請求；版本衝突須先重新讀取，由使用者重新確認操作。
 async function submit(command){
  available();if(pending||status!=='ready'||!confirmed)throw Error('請先取得最新確認資料');
  const id=newRequestId();
  if(typeof id!=='string'||!/^[A-Za-z0-9_-]{12,120}$/.test(id))throw Error('請求識別碼無效');
  const original=clone({companyId:'jie',requestId:id,expectedRevision:confirmed.revision,command});
  // 必須先保存並讀回確認，再交給 RPC；保存失敗不可送出。
  if(journal)journal.save(original);
  pending=original;
  rejected=null;
  return send();
 }
 async function retry(){
  available();if(!pending||status!=='uncertain')throw Error('沒有待確認交易');
  return send();
 }
 async function send(){
  busy=true;const original=pending;set('saving','送出原始交易，等待伺服器確認');
  try{
   const result=await transport.execute(clone(original));
   if(result?.kind==='rejected'&&result.requestId===original.requestId&&['conflict','invalid','denied'].includes(result.code)){
    // 拒絕必須由可信任轉接器確認未寫入；不解析任意錯誤文字來猜測交易結果。
    // 已確認拒絕後才移除本機日誌；清除失敗仍保留待確認狀態。
    if(journal)journal.clear(original);
    rejected=clone({request:original,code:result.code});pending=null;busy=false;
    set('rejected','交易未提交，請重新讀取後人工確認');return view();
   }
   if(result?.kind!=='committed'||result.requestId!==original.requestId||
      result.committedRevision!==original.expectedRevision+1||
      typeof result.deduplicated!=='boolean')throw Error('確認回應不符原始交易');
   const next=snapshot(result,Math.max(confirmed?.revision??0,result.committedRevision));
   if(journal)journal.clear(original);
   confirmed=next;pending=null;busy=false;
   set('ready',result.deduplicated?'已確認原交易，未重複寫入':'伺服器已確認儲存');return view();
  }catch(error){
   // 寫入成功但回應遺失也會到這裡，禁止猜測結果、換新 ID、重建命令或自動重送。
   busy=false;set('uncertain','儲存結果未確認，請保留原請求並手動重送');return view();
  }
 }
 return {view,refresh,submit,retry};
}
