// Isolated journal page: existing append/edit rules, no formal global app state.
import {prepareJournalSubmission} from '../../src/features/journals/append.js';
import {journalFor,STATUSES} from '../../src/features/journals/data.js';
import {createFixedJournalTransport,createFixedJournalRecovery} from './fixed-journal-transport.mjs';
const $=id=>document.getElementById(id),scope=document.body.dataset.scope,owner=document.body.dataset.owner==='true';
let transport,recovery,cap,journals=[],draft=null,busy=false,credentialEpoch=0;
const message=s=>{$('status').textContent=s;};
function option(value,label=value){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
function previous(){return journalFor({journals},$('date').value,$('person').value);}
function writable(){return !!cap&&cap.canWriteIds.includes($('person').value);}
function clear(){cap=null;draft=null;journals=[];$('selection').hidden=true;$('editor').hidden=true;$('pending').hidden=true;$('pending-content').textContent='';$('tasks').replaceChildren();$('note').value='';$('tomorrow').value='';$('summary').textContent='';$('record').replaceChildren();}
function update(){
 const p=recovery?.load()??null;
 $('pending').hidden=!p;$('pending-content').textContent=p?(cap?.canReadIds.includes(p.employeeId)?JSON.stringify(p,null,2):'原請求仍保留，但目前沒有資料瀏覽授權，請聯絡管理員。'):'';
 $('retry').disabled=busy||!p||!cap?.canWriteIds.includes(p?.employeeId);
 $('connect').disabled=busy;$('person').disabled=busy||!!p;$('date').disabled=busy||!!p;
 const old=previous();$('summary').textContent=old?'已確認版本 '+old.revision+' · '+old.tasks.length+' 項工作':'當日尚無日誌';
 const record=$('record');record.replaceChildren();
 if(old){
  for(const t of old.tasks){const item=document.createElement('div');item.className='task';const title=document.createElement('strong');title.textContent=t.title||t.category;const meta=document.createElement('p');meta.textContent=[t.project,t.category,STATUSES[t.status]||t.status,t.hours+' 小時'].filter(Boolean).join(' · ');const description=document.createElement('p');description.textContent=t.description;const result=document.createElement('p');result.textContent=t.result?'成果：'+t.result:'';item.append(title,meta,description,result);record.append(item);}
  for(const [name,value] of [['當日備註',old.note],['明日計畫',old.tomorrow]]){const p=document.createElement('p');p.textContent=name+'：'+(value||'—');record.append(p);}
 }
 $('edit').disabled=busy||!!p||!writable()||!old;$('append').disabled=busy||!!p||!writable();
 $('fields').disabled=busy||!!p||!writable();$('save').disabled=busy||!!p||!draft||!writable();
 document.body.dataset.phase=busy?'busy':p?'pending':cap?'ready':'disconnected';
}
async function action(fn){
 if(busy)return;busy=true;
 try{update();await fn();}catch(e){message(e.message||'日誌操作未確認');}finally{busy=false;try{update();}catch{clear();message('待確認資料損毀，請聯絡管理員；未清除原請求。');$('connect').disabled=false;}}
}
function field(label,key,value,values){
 const l=document.createElement('label');l.append(document.createTextNode(label));
 const el=document.createElement(values?'select':key==='description'||key==='result'?'textarea':'input');el.dataset.key=key;
 if(values){for(const [v,n] of values)el.append(option(v,n));}
 if(key==='hours'){el.type='number';el.min='0';el.max='24';el.step='0.25';}
 el.value=value;l.append(el);return l;
}
function task(t){
 const div=document.createElement('div');div.className='task';div.dataset.id=t.id;
 const row=document.createElement('div');row.className='row';
 const choices=(values,original)=>[...new Set([...values,original])].map(v=>[v,v]);
 row.append(field('工作名稱','title',t.title),field('專案','project',t.project,choices(['',...cap.projects],t.project)),field('分類','category',t.category,choices(cap.categories,t.category)),field('狀態','status',t.status,Object.entries(STATUSES)),field('工時','hours',t.hours));
 div.append(row,field('工作內容','description',t.description),field('成果','result',t.result));
 const remove=document.createElement('button');remove.textContent='移除此項';remove.onclick=()=>{if($('tasks').children.length>1)div.remove();};div.append(remove);$('tasks').append(div);
}
function blank(){return {id:crypto.randomUUID(),title:'',project:'',category:cap.categories[0]||'其他',status:'doing',hours:0,description:'',result:''};}
function start(editing){
 if(!writable()||recovery.load())return;const old=previous();
 draft={date:$('date').value,employeeId:$('person').value,revision:old?.revision||0,editing};
 $('editor').hidden=false;$('editor-title').textContent=editing?'編輯整天工作':'追加工作項目';
 $('tasks').replaceChildren();for(const t of editing&&old?old.tasks:[blank()])task(t);
 $('note').value=editing?old?.note||'':'';$('tomorrow').value=editing?old?.tomorrow||'':'';update();
}
function readDraft(){
 const tasks=[...$('tasks').children].map(div=>({id:div.dataset.id,...Object.fromEntries([...div.querySelectorAll('[data-key]')].map(el=>[el.dataset.key,el.dataset.key==='hours'?Number(el.value):el.value]))}));
 return {...draft,tasks,note:$('note').value,tomorrow:$('tomorrow').value};
}
async function connect(){
 // Recheck credentials and capability before showing any data. Preserve pending journal on disk.
 const epoch=credentialEpoch,selected=$('person').value,date=$('date').value;clear();transport=null;recovery=null;
 if(!/^[A-Za-z0-9_-]{43}$/.test(scope))throw Error('隔離登入範圍不符');
 const t=createFixedJournalTransport(google.script.run,{owner,readCredential:()=>localStorage.getItem('workpulse:fixed-role-lab:device:v1:'+scope)});
 const s=await t.connect(),r=createFixedJournalRecovery({storage:localStorage,locks:navigator.locks,scope:s.scope,transport:t});
 const rows=await t.read();r.load();if(epoch!==credentialEpoch)throw Error('憑證已變更，請重新開啟頁面');transport=t;recovery=r;cap=s;journals=rows;
 $('person').replaceChildren(...s.people.map(p=>option(p.id,p.name)));
 $('person').value=s.canReadIds.includes(selected)?selected:s.employeeId&&s.canReadIds.includes(s.employeeId)?s.employeeId:s.canReadIds[0]||'';
 $('date').min=s.month+'-01';const [y,m]=s.month.split('-').map(Number);$('date').max=s.month+'-'+new Date(Date.UTC(y,m,0)).getUTCDate();
 $('date').value=date.startsWith(s.month+'-')?date:$('date').min;$('selection').hidden=false;
 message('已確認 '+s.month+' · '+(s.canWriteIds.length?'具備授權寫入':'僅讀取'));
}
function mayLeave(){return !draft||!!recovery?.load()||confirm('目前有未儲存編輯，確定離開？');}
$('connect').onclick=()=>{if(mayLeave())action(connect);};
$('person').onchange=$('date').onchange=()=>{if(!mayLeave()){$('person').value=draft.employeeId;$('date').value=draft.date;return;}draft=null;$('editor').hidden=true;update();};
$('edit').onclick=()=>{if(mayLeave())start(true);};$('append').onclick=()=>{if(mayLeave())start(false);};$('add').onclick=()=>task(blank());
$('save').onclick=()=>action(async()=>{
 if(!draft||!writable())throw Error('日誌未授權');
 if(!$('date').validity.valid||!$('date').value.startsWith(cap.month+'-'))throw Error('日期不在測試月份');
 const epoch=credentialEpoch,clean=prepareJournalSubmission(readDraft(),previous());
 const p={date:clean.date,employeeId:clean.employeeId,requestId:crypto.randomUUID(),expectedRevision:clean.revision,note:clean.note,tomorrow:clean.tomorrow,tasks:clean.tasks};
 const result=await recovery.submit(p);if(epoch!==credentialEpoch)return;journals=[...journals.filter(j=>j.employeeId!==p.employeeId||j.date!==p.date),result.journal];draft=null;$('editor').hidden=true;message('已確認儲存，版本 '+result.journal.revision);
});
$('retry').onclick=()=>action(async()=>{const epoch=credentialEpoch,result=await recovery.retry();if(epoch!==credentialEpoch)return;const j=result.journal;journals=[...journals.filter(x=>x.employeeId!==j.employeeId||x.date!==j.date),j];draft=null;$('editor').hidden=true;message('原請求已確認，版本 '+j.revision);});
addEventListener('storage',e=>{if(e.key==='workpulse:fixed-role-lab:device:v1:'+scope){credentialEpoch++;clear();transport=null;recovery=null;message('憑證已變更，請重新開啟頁面');}else if(e.key?.startsWith('workpulse:fixed-journal-lab:pending:v1:')&&cap&&!busy){try{update();}catch{clear();message('待確認資料異常，請聯絡管理員。');}}});
addEventListener('beforeunload',e=>{if(draft&&!recovery?.load()){e.preventDefault();e.returnValue='';}});
update();
