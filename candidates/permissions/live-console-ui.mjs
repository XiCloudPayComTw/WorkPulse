// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
import {roleCatalog,permissionCatalog} from './policy.mjs';
import {roleNames,capabilityNames,previewSelection} from './console-model.mjs';
import {gasPermissionTransport,createLivePermissionConsole} from './live-console.mjs';
const $=id=>document.getElementById(id),clone=v=>JSON.parse(JSON.stringify(v));
const controller=createLivePermissionConsole({transport:gasPermissionTransport(globalThis.google?.script?.run),requestId:()=>crypto.randomUUID()});
let snapshot=null,draft=null,original=null,busy=false,notice='請先連線讀取隔離設定。';
const changed=()=>!!draft&&JSON.stringify(draft)!==JSON.stringify(original);
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
function select(m){draft=m?clone(m):null;original=draft&&clone(draft);}
function render(){
 const phase=controller.status().phase,editable=!busy&&phase==='idle'&&!!draft;
 $('status').textContent=notice;$('version').textContent=snapshot?'版本 '+snapshot.revision:'尚未連線';
 $('member-list').replaceChildren();for(const m of snapshot?.memberships||[]){const b=el('button',m.employeeId+(m.active?' · 啟用':' · 停用'));b.className='member'+(draft?.employeeId===m.employeeId?' selected':'');b.disabled=!editable||changed();b.onclick=()=>{select(m);render();};$('member-list').append(b);}
 $('employee').textContent=draft?.employeeId||'尚未選取';$('enabled').checked=!!draft?.active;$('enabled').disabled=!editable;
 const view=draft?previewSelection(draft):null;
 $('roles').replaceChildren();$('grants').replaceChildren();$('effective').replaceChildren();
 function choice(parent,list,key,name){const label=el('label'),input=el('input');label.className='check';input.type='checkbox';input.checked=draft[list].includes(key);input.disabled=!editable;input.onchange=()=>{const keys=new Set(draft[list]);input.checked?keys.add(key):keys.delete(key);draft[list]=[...keys].sort();render();};label.append(input,el('span',name));parent.append(label);}
 if(draft){for(const r of roleCatalog.filter(r=>r.companyId==='jie'))choice($('roles'),'roles',r.id,roleNames[r.id]);for(const p of permissionCatalog.filter(p=>p.companyId==='jie'))choice($('grants'),'grants',p.key,capabilityNames[p.key]);
 for(const r of view.rows){const tr=el('tr');tr.append(el('td',capabilityNames[r.key]),el('td',r.effective?'已配置':r.missingDependency?'缺少相依權限':'未配置'),el('td',r.sources.join('、')||'—'));$('effective').append(tr);}}
 $('count').textContent=String(view?.rows.filter(r=>r.effective).length||0);
 $('save').disabled=!editable||!changed()||!view?.valid;$('cancel').disabled=!editable||!changed();
 $('refresh').disabled=busy||phase==='uncertain'||phase==='scope-changed'||(phase==='idle'&&changed());$('refresh').textContent=phase==='conflict'?'放棄舊草稿，載入最新':'讀取／重新整理';
 $('retry').hidden=phase!=='uncertain';$('retry').disabled=busy;
 $('audit').replaceChildren();for(const a of (snapshot?.audit||[]).slice().reverse()){const row=el('article');row.className='audit-row';row.append(el('strong','版本 '+a.revision+' · '+a.employeeId),el('p',a.at),el('p',JSON.stringify(a.before)+' → '+JSON.stringify(a.after)));$('audit').append(row);}
}
async function run(fn){if(busy)return;busy=true;render();try{await fn();}finally{busy=false;render();}}
async function load(){const id=draft?.employeeId,r=await controller.read();if(r.phase==='idle'){snapshot=r.snapshot;select(snapshot.memberships.find(m=>m.employeeId===id)||snapshot.memberships[0]);notice='已讀取隔離權限資料。';}else notice=r.phase==='scope-changed'?'資料環境已改變，禁止沿用舊頁面；請由持有者核對後重新開啟。':'讀取失敗，請確認隔離設定及持有者身分。';}
async function submit(retry){const r=await (retry?controller.retry():controller.save(draft));if(r.phase==='committed'){notice='已確認儲存，重新讀取最新版本。';await load();}else if(r.phase==='conflict')notice='其他操作已更新版本；舊草稿未儲存，請核對後載入最新。';else if(r.phase==='uncertain')notice='儲存結果未知。保留此頁與原請求，請按原請求重新確認。';else if(r.phase==='rejected'){notice='本次未儲存，請重新讀取設定。';}else notice='目前無法儲存。';}
$('refresh').onclick=()=>run(load);$('retry').onclick=()=>run(()=>submit(true));$('save').onclick=()=>run(()=>submit(false));
$('cancel').onclick=()=>{if(busy||controller.status().phase!=='idle')return;draft=clone(original);render();};$('enabled').onchange=()=>{if(!busy&&controller.status().phase==='idle'&&draft){draft.active=$('enabled').checked;render();}};
addEventListener('beforeunload',e=>{if(busy||changed()||controller.status().pending){e.preventDefault();e.returnValue='';}});
render();
