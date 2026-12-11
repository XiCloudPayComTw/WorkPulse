// 獨立同步驗收畫面：不讀寫正式資料、不呼叫 RPC、不持久化模擬紀錄。
import {createSyncDemo} from './sync-demo.js';
import {replayInventory} from '../src/features/artwork/inventory.js';
import {taskProgress} from '../src/features/artwork/model.js';
const $=id=>document.getElementById(id);
const demo=createSyncDemo();
let client;
const labels={idle:'尚未讀取',loading:'讀取中',ready:'資料已確認',saving:'等待確認',uncertain:'待確認交易',rejected:'交易未提交','read-error':'讀取失敗'};
// 每次僅渲染確認快照；待確認請求顯示獨立狀態與原始 ID，不能再次送出新交易。
function render(v){
 const state=v.confirmed?.state,project=state?.projects[0],progress=project?taskProgress(project):null;
 const balance=state?replayInventory(state).stock.get('p1'):null;
 $('status').textContent=labels[v.status];$('message').textContent=v.message;
 $('revision').textContent=String(v.confirmed?.revision??'—');$('balance').textContent=balance===null?'—':balance+' 張';
 $('progress').textContent=progress?progress.completed+'/'+progress.total+'（'+progress.percent+'%）':'—';
 $('request').textContent=v.pending?.requestId??v.rejected?.request.requestId??'—';
 $('event-count').textContent=String(demo.eventCount());
 const ready=v.status==='ready'&&!v.busy;
 $('issue').disabled=!ready;$('complete').disabled=!ready;$('other').disabled=!ready;
 $('refresh').disabled=v.busy||!!v.pending;$('retry').disabled=v.busy||v.status!=='uncertain';
 $('fault').disabled=!ready;
 document.body.dataset.syncStatus=v.status;document.body.dataset.syncStock=String(balance??'');
 document.body.dataset.syncPending=v.pending?.requestId??'';
 document.body.dataset.syncRevision=String(v.confirmed?.revision??'');
}
client=demo.client(render);
// 操作皆使用固定選擇的模擬案件與品項，不接受外部輸入身分。
$('issue').addEventListener('click',()=>{
 const n=Number($('quantity').value);if(!Number.isSafeInteger(n)||n<=0){$('message').textContent='請輸入正整數';return;}
 demo.fault($('fault').value);$('fault').value='normal';
 client.submit({type:'stock.move',id:demo.nextId(),productId:'p1',storeId:'s1',date:'2026-12-10',kind:'issue',quantity:n});
});
$('complete').addEventListener('click',()=>{
 const p=client.view().confirmed.state.projects[0],task=p.tasks.find(t=>t.id==='task2');
 demo.fault($('fault').value);$('fault').value='normal';
 client.submit({type:'task.complete',projectId:p.id,revision:p.revision,id:task.id,done:!task.done});
});
$('other').addEventListener('click',()=>{
 try{demo.otherIssue();$('event-count').textContent=String(demo.eventCount());$('message').textContent='模擬人員 B 已出庫 1 張；本機仍保留舊版快照。';}
 catch(error){$('message').textContent='模擬人員 B 無法出庫：'+error.message;}
});
$('refresh').addEventListener('click',()=>client.refresh());
$('retry').addEventListener('click',()=>client.retry());
// 待確認交易只保留於本分頁；離開前警告，但不承諾瀏覽器必定顯示或跨分頁恢復。
const warn=e=>{if(client.view().pending){e.preventDefault();e.returnValue='';}};
window.addEventListener('beforeunload',warn);
client.refresh();
