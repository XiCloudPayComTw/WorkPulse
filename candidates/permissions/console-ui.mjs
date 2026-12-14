// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
import {roleCatalog,permissionCatalog} from './policy.mjs';
import {companyNames,roleNames,capabilityNames,employeeNames,previewSelection,createDemoConsole} from './console-model.mjs';
const demo=createDemoConsole(),$=id=>document.getElementById(id);
let company='jie',snapshot,draft,original,notice='';
const dirty=()=>JSON.stringify(draft)!==JSON.stringify(original);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
function choose(id){const m=snapshot.memberships.find(x=>x.employeeId===id);if(!m)return;draft=structuredClone(m);original=structuredClone(m);render();}
function load(id){snapshot=demo.readCompany(company);if(!snapshot.ok)throw Error('模擬資料讀取失敗');choose(snapshot.memberships.some(x=>x.employeeId===id)?id:snapshot.memberships[0].employeeId);}
function toggle(list,key,on){const values=new Set(draft[list]);if(on)values.add(key);else values.delete(key);draft[list]=[...values].sort();render();}
function checkbox(parent,label,checked,action,id,detail){
 const wrap=el('label',undefined,'check');const input=el('input');input.type='checkbox';input.checked=checked;input.id=id;input.addEventListener('change',()=>action(input.checked));const words=el('span',label);if(detail)words.append(el('small',detail));wrap.append(input,words);parent.append(wrap);
}
function render(){
 const changed=dirty(),view=previewSelection(draft);
 $('company').value=company;$('company').disabled=changed;
 $('member-list').replaceChildren();
 for(const m of snapshot.memberships){const button=el('button',undefined,'member'+(m.employeeId===draft.employeeId?' selected':''));button.type='button';button.dataset.employee=m.employeeId;button.disabled=changed;button.setAttribute('aria-pressed',String(m.employeeId===draft.employeeId));button.append(el('strong',employeeNames[m.employeeId]),el('small',m.active?'已啟用':'已停用'));button.addEventListener('click',()=>{notice='';choose(m.employeeId);});$('member-list').append(button);}
 $('employee').textContent=employeeNames[draft.employeeId];$('version').textContent='版本 '+snapshot.revision;
 $('enabled').checked=draft.active;
 $('roles').replaceChildren();for(const r of roleCatalog.filter(r=>r.companyId===company))checkbox($('roles'),roleNames[r.id],draft.roles.includes(r.id),v=>toggle('roles',r.id,v),'role-'+r.id,r.keys.map(k=>capabilityNames[k]).join('、'));
 $('grants').replaceChildren();for(const p of permissionCatalog.filter(p=>p.companyId===company))checkbox($('grants'),capabilityNames[p.key],draft.grants.includes(p.key),v=>toggle('grants',p.key,v),'grant-'+p.key,p.explicitOnly?'敏感操作 · 須個別授權':p.requires?'需同時具備：'+capabilityNames[p.requires]:'個別授權');
 $('effective').replaceChildren();for(const row of view.rows){const tr=el('tr');tr.append(el('td',capabilityNames[row.key]),el('td',row.effective?'允許':row.missingDependency?'缺少必要權限':'未啟用',row.effective?'yes':row.missingDependency?'warn':'muted'),el('td',row.sources.join('、')||'—'));$('effective').append(tr);}
 $('count').textContent=String(view.rows.filter(x=>x.effective).length);
 $('save').disabled=!changed||!view.valid;$('cancel').disabled=!changed;$('refresh').disabled=changed;
 $('status').textContent=!view.valid?'請先補足相依的瀏覽權限；尚未儲存。':changed?'有尚未儲存的變更。取消或儲存後才能切換員工及公司。':notice||'目前沒有未儲存變更。';
 $('audit').replaceChildren();if(!snapshot.audit.length)$('audit').append(el('p','尚無異動紀錄。','muted'));
 for(const row of snapshot.audit.slice().reverse()){const item=el('article',undefined,'audit-row');item.append(el('strong','版本 '+row.revision+' · '+employeeNames[row.employeeId]),el('small',row.at),el('p','角色：'+(row.before.roles.map(x=>roleNames[x]).join('、')||'無')+' → '+(row.after.roles.map(x=>roleNames[x]).join('、')||'無')),el('p','個別授權：'+(row.before.grants.map(x=>capabilityNames[x]).join('、')||'無')+' → '+(row.after.grants.map(x=>capabilityNames[x]).join('、')||'無')),el('p','成員狀態：'+(row.before.active?'啟用':'停用')+' → '+(row.after.active?'啟用':'停用')));$('audit').append(item);}
 document.body.dataset.revision=String(snapshot.revision);document.body.dataset.dirty=String(changed);document.body.dataset.company=company;
}
$('company').addEventListener('change',e=>{if(dirty())return;company=e.target.value;notice='';load();});
$('enabled').addEventListener('change',e=>{draft.active=e.target.checked;render();});
$('cancel').addEventListener('click',()=>{draft=structuredClone(original);notice='已取消變更。';render();});
$('refresh').addEventListener('click',()=>{notice='已重新讀取模擬資料。';load(draft.employeeId);});
$('save').addEventListener('click',()=>{if(!dirty()||!previewSelection(draft).valid)return;const result=demo.save(draft,snapshot.revision);if(result.ok){notice='已儲存模擬設定，並新增異動紀錄。';load(draft.employeeId);}else{notice='未儲存：'+result.reason;$('status').textContent=notice;}});
load();
