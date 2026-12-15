// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
import {roleCatalog,permissionCatalog} from './policy.mjs';
import {roleNames,capabilityNames,previewSelection} from './console-model.mjs';
import {createLivePermissionConsole} from './live-console.mjs';
import {fixedRoleTransport} from './fixed-role-transport.mjs';
const $=id=>document.getElementById(id),clone=v=>JSON.parse(JSON.stringify(v));
import {createPermissionJournal} from './permission-journal.mjs';
let storage,locks;try{storage=globalThis.localStorage;locks=navigator.locks;}catch{}
const transport=fixedRoleTransport(globalThis.google?.script?.run);
const controller=createLivePermissionConsole({transport,requestId:()=>crypto.randomUUID(),journal:createPermissionJournal({storage,locks,key:'workpulse:fixed-role-lab:pending:v1'})});
let snapshot=null,draft=null,original=null,busy=false,notice='請先連線讀取隔離設定。';
const changed=()=>!!draft&&JSON.stringify(draft)!==JSON.stringify(original);
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
function select(m){draft=m?clone(m):null;original=draft&&clone(draft);}
const personName=id=>snapshot?.people?.find(p=>p.id===id)?.name||id;
let deviceUncertain=false;
function render(){
 const state=controller.status(),phase=state.phase,editable=!busy&&!deviceUncertain&&phase==='idle'&&!!draft;
 document.body.dataset.phase=phase;document.body.dataset.pending=state.pending?.input.requestId||'';document.body.dataset.revision=String(snapshot?.revision??'');
 $('status').textContent=notice;
 const pending=state.pending?.input;$('comparison').hidden=!pending;$('comparison').replaceChildren();
 if(pending){$('comparison').append(el('strong','待確認原請求（請人工核對後重送）'),el('p','員工：'+pending.employeeId+'｜原版本：'+pending.expectedRevision),el('p','成員：'+(pending.active?'啟用':'停用')+'｜角色：'+(pending.roles.map(k=>roleNames[k]||k).join('、')||'無')),el('p','個別授權：'+(pending.grants.map(k=>capabilityNames[k]||k).join('、')||'無')),el('small','請求 ID：'+pending.requestId));}$('version').textContent=snapshot?'版本 '+snapshot.revision:'尚未連線';
 $('member-list').replaceChildren();for(const m of snapshot?.memberships||[]){const b=el('button',personName(m.employeeId)+' · '+(m.active?'角色啟用':'未啟用角色'));b.className='member'+(draft?.employeeId===m.employeeId?' selected':'');b.disabled=!editable||changed();b.onclick=()=>{select(m);render();};$('member-list').append(b);}
 $('employee').textContent=draft?personName(draft.employeeId)+'（'+draft.employeeId+'）':'尚未選取';$('enabled').checked=!!draft?.active;$('enabled').disabled=!editable;
 const view=draft?previewSelection(draft):null;
 $('roles').replaceChildren();$('grants').replaceChildren();$('effective').replaceChildren();
 function choice(parent,list,key,name){const label=el('label'),input=el('input');label.className='check';input.type='checkbox';input.checked=draft[list].includes(key);input.disabled=!editable;input.onchange=()=>{const keys=new Set(draft[list]);input.checked?keys.add(key):keys.delete(key);draft[list]=[...keys].sort();render();};label.append(input,el('span',name));parent.append(label);}
 if(draft){for(const r of roleCatalog.filter(r=>r.companyId==='jie'))choice($('roles'),'roles',r.id,roleNames[r.id]);for(const p of permissionCatalog.filter(p=>p.companyId==='jie'))choice($('grants'),'grants',p.key,capabilityNames[p.key]);
 for(const r of view.rows){const tr=el('tr');tr.append(el('td',capabilityNames[r.key]),el('td',r.effective?'已配置':r.missingDependency?'缺少相依權限':'未配置'),el('td',r.sources.join('、')||'—'));$('effective').append(tr);}}
 $('count').textContent=String(view?.rows.filter(r=>r.effective).length||0);
 $('save').disabled=!editable||!changed()||!view?.valid;$('cancel').disabled=!editable||!changed();
 $('refresh').disabled=busy||phase==='uncertain'||phase==='scope-changed'||(phase==='idle'&&changed());$('refresh').textContent=phase==='conflict'?'放棄舊草稿，載入最新':'讀取／重新整理';
 $('retry').hidden=phase!=='uncertain';$('retry').disabled=busy;
 renderDevices(editable&&!changed());
 $('audit').replaceChildren();for(const a of (snapshot?.audit||[]).slice().reverse()){const row=el('article');row.className='audit-row';row.append(el('strong','版本 '+a.revision+' · '+a.employeeId),el('p',a.at),el('p',JSON.stringify(a.before)+' → '+JSON.stringify(a.after)));$('audit').append(row);}
}
function renderDevices(editable){
 const box=$('devices');box.replaceChildren();
 const list=(snapshot?.devices||[]).filter(d=>d.employeeId===draft?.employeeId);
 if(!list.length)box.append(el('p','目前沒有有效或待核定的裝置。'));
 for(const d of list){const row=el('article');row.className='audit-row';row.append(el('strong',d.status==='pending'?'待核定':d.status==='active'?'已核定':'已撤銷'),el('small','配對 ID：'+d.deviceId),el('small','期限：'+new Date(d.expiresAt).toLocaleString('zh-TW')));
 if(d.status==='pending'||d.status==='active'){const entry=el('input');entry.placeholder='輸入完整配對 ID 確認';entry.autocomplete='off';entry.setAttribute('aria-label','核對完整配對 ID');entry.disabled=!editable;const b=el('button',d.status==='pending'?'核定裝置':'撤銷裝置');b.disabled=true;entry.oninput=()=>{b.disabled=!editable||entry.value!==d.deviceId;};b.onclick=()=>{if(entry.value===d.deviceId)run(()=>changeDevice(d));};row.append(entry,b);}
 box.append(row);}
}
async function changeDevice(d){
 if(deviceUncertain||controller.status().phase!=='idle'||changed())return;
 const scope=snapshot.scope;deviceUncertain=true;
 try{const result=await (d.status==='pending'?transport.approve(d.deviceId,d.employeeId,scope):transport.revoke(d.deviceId,d.employeeId,scope));
 if(result?.ok!==true)throw Error('not-confirmed');
 notice='已確認裝置操作，請重新讀取。';await load();
 }catch{notice='裝置操作結果未確認；請重新讀取裝置清單核對，不會自動重送。';}
}
async function run(fn){if(busy)return;busy=true;render();try{await fn();}finally{busy=false;render();}}
async function load(){notice='正在讀取最新隔離權限及裝置資料…';render();const id=draft?.employeeId,r=await controller.read();if(r.phase==='idle'){snapshot=r.snapshot;deviceUncertain=false;select(snapshot.memberships.find(m=>m.employeeId===id)||snapshot.memberships[0]);notice='已讀取隔離權限資料。';}else notice=r.phase==='uncertain'?'已恢復待確認原請求，未自動重送。':r.phase==='storage-blocked'?'本機儲存或多分頁鎖不可用，禁止儲存；請由持有者核對。':r.phase==='scope-changed'?'資料環境已改變，禁止沿用舊頁面；請由持有者核對後重新開啟。':'讀取失敗，請確認隔離設定及持有者身分。';}
async function submit(retry){const r=await (retry?controller.retry():controller.save(draft));if(r.phase==='committed'){notice='已確認儲存，重新讀取最新版本。';await load();}else if(r.phase==='conflict')notice='其他操作已更新版本；舊草稿未儲存，請核對後載入最新。';else if(r.phase==='uncertain')notice='儲存結果未知。已保留待確認原請求，請核對內容後重新確認。';else if(r.phase==='rejected'){notice='本次未儲存，請重新讀取設定。';}else if(r.phase==='storage-blocked')notice='本機儲存或多分頁鎖不可用，未送出新請求。';else if(r.phase==='read-required')notice='其他分頁已處理原請求，請重新讀取最新設定。';else notice='目前無法儲存。';}
$('refresh').onclick=()=>run(load);$('retry').onclick=()=>run(()=>submit(true));$('save').onclick=()=>run(()=>submit(false));
$('cancel').onclick=()=>{if(busy||controller.status().phase!=='idle')return;draft=clone(original);render();};$('enabled').onchange=()=>{if(!busy&&controller.status().phase==='idle'&&draft){draft.active=$('enabled').checked;render();}};
addEventListener('beforeunload',e=>{if(busy||changed()||controller.status().pending){e.preventDefault();e.returnValue='';}});
render();
