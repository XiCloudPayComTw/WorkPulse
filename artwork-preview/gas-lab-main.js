// 真實 GAS 隔離驗收介面：不載入展示種子、不自動重送、不接正式網站。
import {createArtworkGasTransport} from '../src/features/artwork/gas-transport.js';
import {createArtworkSync} from '../src/features/artwork/sync.js';
const $=id=>document.getElementById(id);
let client=null,enabled=false;
function render(v){
 $('status').textContent=v.message;
 $('revision').textContent=String(v.confirmed?.revision??'—');
 $('stores').textContent=String(v.confirmed?.state.stores.length??'—');
 $('pending').textContent=v.pending?.requestId??'—';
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
  client=createArtworkSync({transport,newRequestId:()=>crypto.randomUUID(),onChange:render});
  await client.refresh();
 }catch(error){$('status').textContent='連線失敗或未授權；請核對隔離部署設定';$('connect').disabled=false;}
}
$('connect').addEventListener('click',connect);
$('refresh').addEventListener('click',()=>client?.refresh());
$('retry').addEventListener('click',()=>client?.retry());
$('form').addEventListener('submit',e=>{
 e.preventDefault();if(!client||!enabled||client.view().status!=='ready')return;
 const name=$('name').value.trim();if(!name)return;
 client.submit({type:'store.add',id:crypto.randomUUID(),name}).catch(()=>{$('status').textContent='無法建立請求，請核對狀態';});
});
window.addEventListener('beforeunload',e=>{if(client?.view().pending){e.preventDefault();e.returnValue='';}});
