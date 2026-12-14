// 真實 GAS 隔離驗收介面：不載入展示種子、不自動重送、不接正式網站。
import {createArtworkGasTransport} from '../src/features/artwork/gas-transport.js';
import {createArtworkRecoverySync} from '../src/features/artwork/recovery-sync.js';
const $=id=>document.getElementById(id);
let client=null,enabled=false;
function render(v){
 $('status').textContent=v.message;
 $('revision').textContent=String(v.confirmed?.revision??'—');
 $('stores').textContent=String(v.confirmed?.state.stores.length??'—');
 $('pending').textContent=v.pending?.requestId??'—';
 // 復原的命令須由使用者看見內容後手動確認，不自動重送。
 $('pending-command').textContent=v.pending?JSON.stringify(v.pending.command,null,2):'—';
 $('submit').disabled=!enabled||v.status!=='ready'||v.busy;
 $('refresh').disabled=v.busy||!!v.pending;
 $('retry').disabled=v.busy||v.status!=='uncertain';
 // 以文字節點列出店家名稱，不解析使用者資料為 HTML。
 const list=$('list');list.replaceChildren();
 for(const s of v.confirmed?.state.stores??[]){const li=document.createElement('li');li.textContent=s.name;list.append(li);}
}
async function connect(){
 $('connect').disabled=true;
 try{
  if(!globalThis.google?.script?.run||!globalThis.crypto?.randomUUID)throw Error('需在獨立 GAS 網頁安全環境執行');
  const transport=createArtworkGasTransport(globalThis.google.script.run);
  const capability=await transport.connect();enabled=capability.writesEnabled;
  $('write-mode').textContent=enabled?'隔離寫入已啟用':'僅讀取模式';
  client=await createArtworkRecoverySync({storage:globalThis.localStorage,locks:navigator.locks,scope:capability.scope,transport,newRequestId:()=>crypto.randomUUID(),onChange:render});
  render(client.view());
  if(!client.view().pending)await client.refresh();
 }catch(error){client=null;enabled=false;$('submit').disabled=true;$('refresh').disabled=true;$('retry').disabled=true;$('status').textContent='連線或待確認日誌無法使用；請核對隔離部署與瀏覽器設定（不要清除日誌）';$('connect').disabled=false;}
}
$('connect').addEventListener('click',connect);
// 互斥鎖、日誌損毀或跨分頁狀態變更均阻止操作，不提供強制清除按鈕。
function blocked(error){$('status').textContent=error.message+'；請核對原請求，不要另建同一交易。';}
$('refresh').addEventListener('click',()=>client?.refresh().catch(blocked));
$('retry').addEventListener('click',()=>client?.retry().catch(blocked));
$('form').addEventListener('submit',e=>{
 e.preventDefault();if(!client||!enabled||client.view().status!=='ready')return;
 const name=$('name').value.trim();if(!name)return;
 client.submit({type:'store.add',id:crypto.randomUUID(),name}).catch(blocked);
});
window.addEventListener('beforeunload',e=>{if(client?.view().pending){e.preventDefault();e.returnValue='';}});
