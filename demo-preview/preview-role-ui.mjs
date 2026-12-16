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
 const header=el('header');header.className='role-page-heading';header.append(el('h1','身分與權限管理'),el('p','模擬管理員控制台 · 角色可複選，權限合併計算。原業務頁尚未套用真實授權。'));body.append(header);
 const controls=el('div');controls.className='preview-role-grid';body.append(controls);
 const company=select('公司'),actor=select('模擬操作身分'),member=select('選取員工'),cap=select('測試能力'),target=select('資料對象');
 company.append(option('jie','潔而樂'),option('dian','點石成金'));
 controls.append(wrap('管理公司',company),wrap('模擬操作身分',actor));
 const layout=el('div');layout.className='role-workspace';
 const rosterCard=el('section'),edit=el('section'),rights=el('section'),test=el('section'),audit=el('section');
 rosterCard.className=edit.className=rights.className=test.className=audit.className='preview-role-card';
 const members=el('div');members.className='role-member-list';member.hidden=true;
 const search=el('input');search.type='search';search.placeholder='搜尋員工';search.setAttribute('aria-label','搜尋員工');
 rosterCard.append(el('h2','公司成員'),search,member,members);
 layout.append(rosterCard,edit,rights);body.append(layout);
 const lower=el('div');lower.className='role-lower-grid';lower.append(test,audit);body.append(lower);
 const heading=el('h2','角色與個別授權'),selectedName=el('p');selectedName.className='role-selected-name';
 const grantDetails=el('details'),grantSummary=el('summary','進階：個別功能授權');grantDetails.append(grantSummary);
 const rightList=el('div');rightList.className='role-effective-list';
 const enabled=el('input');enabled.type='checkbox';const boxes=el('div'),grantBoxes=el('div'),effective=el('p'),message=el('p');message.setAttribute('role','status');
 const save=el('button','儲存模擬角色'),cancel=el('button','取消變更'),reset=el('button','重設測試資料');save.type=cancel.type=reset.type='button';const actions=el('div');actions.className='role-edit-actions';actions.append(save,cancel);let dirty=false;
 boxes.className='role-choice-grid';grantBoxes.className='role-grant-grid';grantDetails.append(grantBoxes);edit.append(heading,selectedName,wrap('啟用成員',enabled),el('h3','角色組合'),boxes,grantDetails,actions,message);rights.append(el('h2','合併後的有效權限'),effective,rightList);
 const run=el('button','測試權限'),result=el('p');run.type='button';result.setAttribute('role','status');
 test.append(el('h3','操作權限測試'),el('p','依已儲存的角色驗證，不使用尚未儲存的變更。'),wrap('功能',cap),wrap('資料對象',target),run,result);
 const log=el('div');log.className='role-audit-list';const filter=select('紀錄類型');filter.append(option('all','全部紀錄'),option('role-save','角色異動'),option('allowed','允許'),option('denied','拒絕'));const auditHead=el('div');auditHead.className='role-audit-head';auditHead.append(el('h3','公司異動與操作紀錄'),filter);audit.append(auditHead,log,reset);filter.onchange=drawAudit;
 function roster(){return people.filter(p=>p.companyId===company.value);}
 function draft(){const m=model.membership(company.value,member.value);return {...m,active:enabled.checked,roles:[...boxes.querySelectorAll('input:checked')].map(n=>n.value),grants:[...grantBoxes.querySelectorAll('input:checked')].map(n=>n.value)};}
 function drawRoster(){
  const q=search.value.trim().toLowerCase();members.replaceChildren();
  for(const p of roster().filter(p=>p.name.toLowerCase().includes(q))){const m=model.membership(company.value,p.employeeId),b=el('button');b.type='button';b.className='role-member';b.dataset.employeeId=p.employeeId;b.setAttribute('aria-pressed',String(member.value===p.employeeId));
   const name=el('strong',p.name),meta=el('small',(m.active?'啟用':'停用')+' · '+m.roles.map(k=>roleNames[k]||k).join('、'));b.append(name,meta);b.disabled=dirty&&member.value!==p.employeeId;b.onclick=()=>{if(dirty)return;member.value=p.employeeId;drawMember();message.textContent='';};members.append(b);}
  if(!members.childNodes.length)members.append(el('p','沒有符合的員工'));
 }
 search.oninput=drawRoster;
 function refreshEffective(){
  const m=draft(),v=previewSelection(m),owner=actor.value==='owner';
  effective.textContent=v.valid?'已啟用 '+v.rows.filter(r=>r.effective).length+' / '+v.rows.length+' 項能力':'缺少相依權限，請調整角色或個別授權';
  rightList.replaceChildren();for(const r of v.rows){const line=el('div');line.className='role-effective-row';line.dataset.effective=String(r.effective);line.append(el('strong',(r.effective?'✓ ':'— ')+(capabilityNames[r.key]||r.key)),el('small',r.missingDependency?'缺少相依權限':r.sources.join('、')||'未授權'));rightList.append(line);}
  const stored=model.membership(company.value,member.value),same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
  dirty=m.active!==stored.active||!same(m.roles,stored.roles)||!same(m.grants,stored.grants);
  panel.dataset.dirty=String(dirty);save.disabled=!owner||!v.valid||!dirty;cancel.disabled=!dirty;enabled.disabled=!owner;reset.disabled=!owner;
  company.disabled=actor.disabled=dirty;for(const b of members.querySelectorAll('button'))b.disabled=dirty&&b.dataset.employeeId!==member.value;
  if(dirty)message.textContent=v.valid?'尚未儲存；請儲存或取消後再切換成員、公司或操作身分。':'尚未儲存；請補齊相依權限或取消變更。';else if(message.textContent.startsWith('尚未儲存'))message.textContent='';
  for(const n of edit.querySelectorAll('input'))n.disabled=!owner;
 }
 function choices(host,rows,selected,labels){host.replaceChildren();for(const item of rows){const key=item.id||item.key,n=el('input');n.type='checkbox';n.value=key;n.checked=selected.includes(key);n.onchange=refreshEffective;host.append(wrap(labels[key]||key,n));}}
 function drawMember(){const m=model.membership(company.value,member.value);if(!m)return;selectedName.textContent=roster().find(p=>p.employeeId===m.employeeId)?.name||m.employeeId;enabled.checked=m.active;choices(boxes,rolesFor(company.value),m.roles,roleNames);choices(grantBoxes,grantsFor(company.value),m.grants,capabilityNames);refreshEffective();drawRoster();}
 function drawAudit(){
  const display=id=>id==='owner'?'模擬最高管理員':people.find(p=>p.employeeId===id)?.name||id;
  const companyOf=a=>a.companyId||people.find(p=>p.employeeId===a.subject)?.companyId||(a.detail.startsWith('jie:')?'jie':a.detail.startsWith('dian:')?'dian':null);
  log.replaceChildren();for(const a of model.snapshot().audit.filter(a=>companyOf(a)===company.value&&(filter.value==='all'||filter.value===a.action)).slice().reverse().slice(0,15)){
   const row=el('article');row.className='role-audit-row';row.dataset.auditAction=a.action;const title=el('div');title.className='role-audit-title';const status=el('strong',a.action==='role-save'?'角色異動':a.action==='allowed'?'允許':'拒絕');status.dataset.action=a.action;const when=el('time',new Date(a.at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}));when.dateTime=a.at;title.append(status,when);
   const who=el('p',(a.actor?display(a.actor)+' → ':'')+display(a.subject));const detail=el('small',a.detail);row.append(title,who,detail);log.append(row);
  }if(!log.childNodes.length)log.append(el('p','尚無符合條件的模擬紀錄。'));
 }
 function drawTargets(){const p=grantsFor(company.value).find(x=>x.key===cap.value);target.replaceChildren();if(p?.scope==='company'||p?.scope==='all')target.append(option('','整家公司'));if(p?.scope!=='company')for(const p of roster())target.append(option(p.employeeId,p.name));}
 function drawCompany(){
  const old=actor.value;actor.replaceChildren(option('owner','模擬最高管理員'));member.replaceChildren();
  for(const p of roster()){actor.append(option(p.employeeId,p.name));member.append(option(p.employeeId,p.name));}
  if([...actor.options].some(o=>o.value===old))actor.value=old;else if(old&&old!=='owner')actor.value=roster()[0]?.employeeId||'owner';
  cap.replaceChildren(...grantsFor(company.value).map(p=>option(p.key,capabilityNames[p.key]||p.key)));
  drawTargets();drawMember();drawAudit();result.textContent='';message.textContent='';
 }
 company.onchange=drawCompany;actor.onchange=()=>{drawMember();message.textContent=actor.value==='owner'?'可管理角色':'員工身分不可管理角色';};member.onchange=drawMember;enabled.onchange=refreshEffective;cap.onchange=drawTargets;
 save.onclick=()=>{try{model.change(actor.value,company.value,member.value,draft());drawMember();message.textContent='模擬角色已儲存';drawAudit();}catch(e){message.textContent=e.message;}};
 cancel.onclick=()=>{drawMember();message.textContent='已取消未儲存變更';};
 run.onclick=()=>{try{const r=model.check(actor.value,company.value,cap.value,target.value||null);result.textContent=(r.allowed?'允許':'拒絕')+'｜'+r.reason;result.dataset.allowed=String(r.allowed);drawAudit();}catch(e){result.textContent=e.message;}};
 reset.textContent='重設全部網站測試資料';reset.onclick=()=>{if(actor.value!=='owner')return;if(confirm('重設本測試頁的日誌、出勤與角色紀錄？不影響原網站。')){window.localStorage.clear();location.reload();}};
 panel.open=true;panel.hidden=true;document.body.insertBefore(panel,document.getElementById('app'));drawCompany();drawAudit();window.dispatchEvent(new CustomEvent('wp-preview-roles-ready',{detail:panel}));
}
boot();
