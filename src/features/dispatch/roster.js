import {esc} from '../../shared/utils.js';
export function validateDispatchRoster(value){
 if(value?.companyId!=='dian'||value.version!==1||!Number.isSafeInteger(value.revision)||value.revision<0||!Array.isArray(value.people)||value.people.length>100)throw Error('點石成金名單回應異常');
 const ids=new Set(),names=new Set();
 const people=value.people.map(p=>{
  if(!p||typeof p.id!=='string'||!/^[a-zA-Z0-9_-]{1,120}$/.test(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name!==p.name.trim()||p.name.length>60||/[\u0000-\u001f\u007f、,，]/.test(p.name)||typeof p.active!=='boolean'||ids.has(p.id)||names.has(p.name.toLocaleLowerCase()))throw Error('點石成金名單回應異常');
  ids.add(p.id);names.add(p.name.toLocaleLowerCase());return {id:p.id,name:p.name,active:p.active};
 });
 return {companyId:'dian',version:1,revision:value.revision,people};
}
export function appendRosterPerson(text,personId,roster){
 const person=roster?.people.find(p=>p.id===personId&&p.active);
 if(!person)return text;
 if(text.split(/[、,，\n]/).some(n=>n.trim()===person.name))return text;
 return text.trim()?text.trimEnd()+'、'+person.name:person.name;
}
export function renderRosterPanel(a){
 const p=a.data?.people||[],d=a.edit;
 return '<section class="wp-brief-roster" data-brief-panel="roster"><div class="wp-brief-list-head"><h3>點石成金人員名單</h3><button type="button" class="soft-button mini" data-action="brief-roster-load" '+(a.busy?'disabled':'')+'>'+(a.busy?'處理中…':a.data?'重新讀取':'讀取名單')+'</button></div><p class="small muted">獨立名單僅供指派工作，不授予登入或薪資權限。</p>'+
 (a.error?'<p role="alert" class="wp-brief-error">'+esc(a.error)+'</p>':'')+
 (a.data?'<details '+(d?'open':'')+'><summary>管理人員（'+p.filter(x=>x.active).length+' 位使用中）</summary><div class="wp-brief-roster-list">'+p.map(x=>'<div><span>'+esc(x.name)+' · '+(x.active?'使用中':'停用')+'</span><button type="button" class="soft-button mini" data-action="brief-roster-edit" data-id="'+esc(x.id)+'" '+(a.busy?'disabled':'')+'>編輯</button></div>').join('')+'</div><button type="button" class="soft-button mini" data-action="brief-roster-new" '+(a.busy?'disabled':'')+'>新增人員</button>'+
 (d?'<div class="wp-brief-roster-edit"><label class="wp-brief-field"><span>人員姓名</span><input class="input" data-brief-roster-field="name" maxlength="60" value="'+esc(d.name)+'" '+(a.busy?'disabled':'')+'></label><label class="wp-brief-field"><span>狀態</span><select class="input" data-brief-roster-field="active" '+(a.busy?'disabled':'')+'><option value="true" '+(d.active?'selected':'')+'>使用中</option><option value="false" '+(!d.active?'selected':'')+'>停用</option></select></label><button type="button" class="soft-button mini" data-action="brief-roster-save" '+(a.busy?'disabled':'')+'>儲存人員</button><button type="button" class="soft-button mini" data-action="brief-roster-cancel" '+(a.busy?'disabled':'')+'>取消</button></div>':'')+'</details>':'')+'</section>';
}
export function renderRosterPicker(roster,index){
 const people=roster?.people.filter(p=>p.active)||[];
 return people.length?'<select class="input wp-brief-person-picker" data-brief-person="'+index+'" aria-label="第 '+(index+1)+' 項選擇人員"><option value="">＋ 從點石成金名單加入</option>'+people.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('')+'</select>':'';
}
