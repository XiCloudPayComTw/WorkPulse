// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
import {roleCatalog,permissionCatalog} from './policy.mjs';
import {companyNames,roleNames,capabilityNames,employeeNames,previewSelection,createDemoConsole} from './console-model.mjs';
const demo=createDemoConsole(),$=id=>document.getElementById(id);
let company='jie',snapshot,draft,original,notice='',pending=null,phase='idle',latest=null;
const selection=m=>({active:m.active,roles:[...m.roles].sort(),grants:[...m.grants].sort()});
const dirty=()=>JSON.stringify(selection(draft))!==JSON.stringify(selection(original));
const blocked=()=>phase!=='idle';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
function choose(id){const m=snapshot.memberships.find(x=>x.employeeId===id);if(!m)return;draft=structuredClone(m);original=structuredClone(m);render();}
function load(id){snapshot=demo.readCompany(company);if(!snapshot.ok)throw Error('模擬資料讀取失敗');choose(snapshot.memberships.some(x=>x.employeeId===id)?id:snapshot.memberships[0].employeeId);}
function toggle(list,key,on){if(blocked())return;const values=new Set(draft[list]);if(on)values.add(key);else values.delete(key);draft[list]=[...values].sort();render();}
function checkbox(parent,label,checked,action,id,detail){
 const wrap=el('label',undefined,'check');const input=el('input');input.type='checkbox';input.checked=checked;input.disabled=blocked();input.id=id;input.addEventListener('change',()=>action(input.checked));const words=el('span',label);if(detail)words.append(el('small',detail));wrap.append(input,words);parent.append(wrap);
}
function render(){
 const changed=dirty(),view=previewSelection(draft);
 $('company').value=company;$('company').disabled=changed||blocked();
 $('member-list').replaceChildren();
 for(const m of snapshot.memberships){const button=el('button',undefined,'member'+(m.employeeId===draft.employeeId?' selected':''));button.type='button';button.dataset.employee=m.employeeId;button.disabled=changed||blocked();button.setAttribute('aria-pressed',String(m.employeeId===draft.employeeId));button.append(el('strong',employeeNames[m.employeeId]),el('small',m.active?'已啟用':'已停用'));button.addEventListener('click',()=>{notice='';choose(m.employeeId);});$('member-list').append(button);}
 $('employee').textContent=employeeNames[draft.employeeId];$('version').textContent='版本 '+snapshot.revision;
 $('enabled').checked=draft.active;$('enabled').disabled=blocked();
 $('roles').replaceChildren();for(const r of roleCatalog.filter(r=>r.companyId===company))checkbox($('roles'),roleNames[r.id],draft.roles.includes(r.id),v=>toggle('roles',r.id,v),'role-'+r.id,r.keys.map(k=>capabilityNames[k]).join('、'));
 $('grants').replaceChildren();for(const p of permissionCatalog.filter(p=>p.companyId===company))checkbox($('grants'),capabilityNames[p.key],draft.grants.includes(p.key),v=>toggle('grants',p.key,v),'grant-'+p.key,p.explicitOnly?'敏感操作 · 須個別授權':p.requires?'需同時具備：'+capabilityNames[p.requires]:'個別授權');
 $('effective').replaceChildren();for(const row of view.rows){const tr=el('tr');tr.append(el('td',capabilityNames[row.key]),el('td',row.effective?'允許':row.missingDependency?'缺少必要權限':'未啟用',row.effective?'yes':row.missingDependency?'warn':'muted'),el('td',row.sources.join('、')||'—'));$('effective').append(tr);}
 $('count').textContent=String(view.rows.filter(x=>x.effective).length);
 $('save').disabled=blocked()||!changed||!view.valid;$('cancel').disabled=blocked()||!changed;$('refresh').disabled=blocked()||changed;
 $('fault').disabled=blocked();$('retry').hidden=phase!=='uncertain';$('review').hidden=phase!=='conflict';$('discard').hidden=phase!=='reviewed';
 $('comparison').hidden=phase!=='reviewed';$('comparison').replaceChildren();
 if(phase==='reviewed'){
  const m=latest.memberships.find(x=>x.employeeId===draft.employeeId);
  const summary=x=>(x.active?'啟用':'停用')+'｜角色：'+(x.roles.map(k=>roleNames[k]).join('、')||'無')+'｜個別授權：'+(x.grants.map(k=>capabilityNames[k]).join('、')||'無');
  $('comparison').append(el('strong','最新版本 '+latest.revision+' 與未儲存草稿'),el('p','原始版本：'+summary(original)),el('p','最新設定：'+(m?summary(m):'成員已不存在')),el('p','本次草稿：'+summary(draft)),el('small','確認後載入最新設定；如需修改，請重新勾選。'));
 }
 $('status').textContent=blocked()?notice:!view.valid?'請先補足相依的瀏覽權限；尚未儲存。':changed?(notice||'有尚未儲存的變更。取消或儲存後才能切換員工及公司。'):notice||'目前沒有未儲存變更。';
 $('audit').replaceChildren();if(!snapshot.audit.length)$('audit').append(el('p','尚無異動紀錄。','muted'));
 for(const row of snapshot.audit.slice().reverse()){const item=el('article',undefined,'audit-row');item.append(el('strong','版本 '+row.revision+' · '+employeeNames[row.employeeId]),el('small',row.at),el('p','角色：'+(row.before.roles.map(x=>roleNames[x]).join('、')||'無')+' → '+(row.after.roles.map(x=>roleNames[x]).join('、')||'無')),el('p','個別授權：'+(row.before.grants.map(x=>capabilityNames[x]).join('、')||'無')+' → '+(row.after.grants.map(x=>capabilityNames[x]).join('、')||'無')),el('p','成員狀態：'+(row.before.active?'啟用':'停用')+' → '+(row.after.active?'啟用':'停用')));$('audit').append(item);}
 document.body.dataset.revision=String(snapshot.revision);document.body.dataset.dirty=String(changed);document.body.dataset.company=company;document.body.dataset.phase=phase;document.body.dataset.pending=pending?.requestId||'';
}
$('company').addEventListener('change',e=>{if(dirty()||blocked())return;company=e.target.value;notice='';load();});
$('enabled').addEventListener('change',e=>{if(blocked())return;notice='';draft.active=e.target.checked;render();});
$('cancel').addEventListener('click',()=>{if(blocked())return;draft=structuredClone(original);notice='已取消變更。';render();});
$('refresh').addEventListener('click',()=>{if(blocked()||dirty())return;notice='已重新讀取模擬資料。';load(draft.employeeId);});
function submit(fault){
 const result=demo.submit(pending,fault);
 if(result.ok){pending=null;phase='idle';notice=result.replayed?'已核對原請求：先前已儲存，未重複新增紀錄。':'已儲存模擬設定，並重新讀取最新資料。';load(draft.employeeId);return;}
 if(result.reason==='commit-unknown'){phase='uncertain';notice='儲存結果尚未確認。請使用原請求重新確認；暫停其他操作。';}
 else if(result.reason==='revision-conflict'){pending=null;phase='conflict';notice='設定已被其他操作更新。本次未儲存，請先檢視最新版本。';}
 else{pending=null;phase='idle';notice='未儲存：'+result.reason;}
 render();
}
$('save').addEventListener('click',()=>{if(blocked()||!dirty()||!previewSelection(draft).valid)return;pending=demo.prepare(draft,snapshot.revision);const fault=$('fault').value;$('fault').value='none';submit(fault);});
$('retry').addEventListener('click',()=>{if(phase==='uncertain'&&pending)submit('none');});
$('review').addEventListener('click',()=>{if(phase!=='conflict')return;const result=demo.readCompany(company);if(!result.ok){notice='無法讀取最新版本，請再試一次。';render();return;}latest=result;phase='reviewed';notice='已取得最新設定。請比對下方資料；載入最新版本將放棄本次草稿。';render();});
$('discard').addEventListener('click',()=>{if(phase!=='reviewed')return;const id=draft.employeeId;latest=null;phase='idle';notice='已放棄舊草稿並載入最新設定，請重新編輯。';load(id);});
load();
