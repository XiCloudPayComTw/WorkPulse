import {createPreviewRoles,people,rolesFor,grantsFor} from './preview-roles.mjs';
import {roleNames,capabilityNames,previewSelection} from '../candidates/permissions/console-model.mjs';
function boot(){
 if(document.documentElement.dataset.demoIsolated!=='true'||typeof globalThis.google!=='undefined')return;
 const model=createPreviewRoles(window.localStorage);
 const el=(tag,label)=>{const n=document.createElement(tag);if(label!==undefined)n.textContent=label;return n;};
 const select=(name)=>{const n=el('select');n.setAttribute('aria-label',name);return n;};
 const option=(v,label)=>{const n=el('option',label);n.value=v;return n;};
 const wrap=(label,n)=>{const x=el('label');x.append(el('span',label),n);return x;};
 const panel=el('details');panel.id='preview-role-panel';panel.className='preview-role-panel';
 const summary=el('summary','測試工具｜管理員與員工身分組（模擬）');panel.append(summary);
 const body=el('div');body.className='preview-role-body';panel.append(body);
 body.append(el('p','這裡測試角色與資料範圍規則；原網站的功能仍為可自由操作的本機展示，尚未套用角色限制。不是正式登入。'));
 const controls=el('div');controls.className='preview-role-grid';body.append(controls);
 const company=select('公司'),actor=select('模擬操作身分'),member=select('選取員工'),cap=select('測試能力'),target=select('資料對象');
 company.append(option('jie','潔而樂'),option('dian','點石成金'));
 controls.append(wrap('公司',company),wrap('操作身分',actor),wrap('管理成員',member));
 const edit=el('section'),test=el('section'),audit=el('section');edit.className=test.className=audit.className='preview-role-card';body.append(edit,test,audit);
 const enabled=el('input');enabled.type='checkbox';const boxes=el('div'),grantBoxes=el('div'),effective=el('p'),message=el('p');message.setAttribute('role','status');
 const save=el('button','儲存模擬角色'),reset=el('button','重設測試資料');save.type=reset.type='button';
 edit.append(el('h3','角色與個別授權'),wrap('啟用成員',enabled),el('h4','角色組合'),boxes,el('h4','個別授權'),grantBoxes,effective,save,message);
 const run=el('button','測試權限'),result=el('p');run.type='button';result.setAttribute('role','status');
 test.append(el('h3','操作權限測試'),wrap('功能',cap),wrap('資料對象',target),run,result);
 const log=el('div');audit.append(el('h3','最近異動與拒絕紀錄'),log,reset);
 function roster(){return people.filter(p=>p.companyId===company.value);}
 function draft(){const m=model.membership(company.value,member.value);return {...m,active:enabled.checked,roles:[...boxes.querySelectorAll('input:checked')].map(n=>n.value),grants:[...grantBoxes.querySelectorAll('input:checked')].map(n=>n.value)};}
 function refreshEffective(){
  const m=draft(),v=previewSelection(m),owner=actor.value==='owner';
  effective.textContent=v.valid?'合併能力：'+(v.rows.filter(r=>r.effective).map(r=>capabilityNames[r.key]).join('、')||'無'):'缺少相依權限，請調整角色或個別授權';
  save.disabled=!owner||!v.valid;enabled.disabled=!owner;
  for(const n of edit.querySelectorAll('input'))n.disabled=!owner;
 }
 function choices(host,rows,selected,labels){host.replaceChildren();for(const item of rows){const key=item.id||item.key,n=el('input');n.type='checkbox';n.value=key;n.checked=selected.includes(key);n.onchange=refreshEffective;host.append(wrap(labels[key]||key,n));}}
 function drawMember(){const m=model.membership(company.value,member.value);if(!m)return;enabled.checked=m.active;choices(boxes,rolesFor(company.value),m.roles,roleNames);choices(grantBoxes,grantsFor(company.value),m.grants,capabilityNames);refreshEffective();}
 function drawAudit(){log.replaceChildren();for(const a of model.snapshot().audit.slice().reverse().slice(0,15))log.append(el('p',(a.action==='role-save'?'角色異動':a.action==='allowed'?'允許':'拒絕')+' · '+a.subject+' · '+a.detail));if(!log.childNodes.length)log.append(el('p','尚無模擬操作。'));}
 function drawTargets(){const p=grantsFor(company.value).find(x=>x.key===cap.value);target.replaceChildren();if(p?.scope==='company'||p?.scope==='all')target.append(option('','整家公司'));if(p?.scope!=='company')for(const p of roster())target.append(option(p.employeeId,p.name));}
 function drawCompany(){
  const old=actor.value;actor.replaceChildren(option('owner','模擬最高管理員'));member.replaceChildren();
  for(const p of roster()){actor.append(option(p.employeeId,p.name));member.append(option(p.employeeId,p.name));}
  if([...actor.options].some(o=>o.value===old))actor.value=old;
  cap.replaceChildren(...grantsFor(company.value).map(p=>option(p.key,capabilityNames[p.key]||p.key)));
  drawTargets();drawMember();result.textContent='';message.textContent='';
 }
 company.onchange=drawCompany;actor.onchange=()=>{drawMember();message.textContent=actor.value==='owner'?'可管理角色':'員工身分不可管理角色';};member.onchange=drawMember;enabled.onchange=refreshEffective;cap.onchange=drawTargets;
 save.onclick=()=>{try{model.change(actor.value,company.value,member.value,draft());message.textContent='模擬角色已儲存';drawMember();drawAudit();}catch(e){message.textContent=e.message;}};
 run.onclick=()=>{try{const r=model.check(actor.value,company.value,cap.value,target.value||null);result.textContent=(r.allowed?'允許':'拒絕')+'｜'+r.reason;result.dataset.allowed=String(r.allowed);drawAudit();}catch(e){result.textContent=e.message;}};
 reset.onclick=()=>{if(confirm('重設本測試頁資料？不影響原網站。')){window.localStorage.clear();location.reload();}};
 panel.open=true;panel.hidden=true;document.body.insertBefore(panel,document.getElementById('app'));drawCompany();drawAudit();window.dispatchEvent(new CustomEvent('wp-preview-roles-ready',{detail:panel}));
}
boot();
