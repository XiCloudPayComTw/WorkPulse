import {esc} from '../../shared/utils.js';
export const MEMBER_ROLES=Object.freeze({unassigned:'未設定',viewer:'預定檢視',editor:'預定編輯',disabled:'已停用'});
export function validMemberEmail(value,domain){
 if(typeof value!=='string'||typeof domain!=='string')return false;
 const email=value.trim().toLowerCase(),parts=email.split('@');
 return email.length<=254&&parts.length===2&&parts[1]===domain&&/^[a-z0-9][a-z0-9._+-]{0,63}$/.test(parts[0]);
}
export function validateDispatchMembers(r){
 if(r?.companyId!=='dian'||r.version!==1||r.activation!=='staged'||!Number.isSafeInteger(r.revision)||r.revision<0||typeof r.domain!=='string'||!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(r.domain)||!Array.isArray(r.people)||r.people.length>100)throw Error('成員設定回應異常');
 const ids=new Set(),emails=new Set();
 for(const p of r.people){
  if(!p||typeof p.id!=='string'||!/^[a-zA-Z0-9_-]{1,120}$/.test(p.id)||typeof p.name!=='string'||!p.name.trim()||typeof p.active!=='boolean'||!Object.hasOwn(MEMBER_ROLES,p.role)||ids.has(p.id)||typeof p.email!=='string'||(p.role==='unassigned'?p.email!=='':!validMemberEmail(p.email,r.domain)||p.email!==p.email.trim().toLowerCase()||emails.has(p.email)))throw Error('成員設定回應異常');
  ids.add(p.id);if(p.email)emails.add(p.email);
 }
 return r;
}
export function dispatchIdentityMessage(r){
 if(r?.companyId!=='dian'||r.version!==1||r.activation!=='staged')throw Error('身分檢查回應異常');
 if(r.status==='staged'&&['viewer','editor'].includes(r.role))return '已辨識個人帳號 · '+MEMBER_ROLES[r.role]+'。正式成員入口尚未開放。';
 if(r.role!==null)throw Error('身分檢查回應異常');
 if(r.status==='owner')return '已辨識資料持有者。此檢查不會變更登入狀態。';
 if(r.status==='not-assigned')return '已辨識公司網域帳號，但未設定有效成員資格。';
 if(r.status==='unverified')return '未取得可驗證的公司網域個人帳號，無法確認身分。';
 throw Error('身分檢查回應異常');
}
export function renderMemberPanel(a){
 const d=a.edit,p=a.data?.people||[],disabled=a.busy?'disabled':'';
 return '<section class="wp-brief-roster" data-brief-panel="members"><div class="wp-brief-list-head"><h3>個人帳號與成員權限</h3><button type="button" class="soft-button mini" data-action="brief-member-load" '+disabled+'>'+(a.busy?'處理中…':a.data?'重新讀取':'讀取設定')+'</button></div><p class="small muted">設定預定權限，尚未開放員工登入或工作單資料。請使用各自的公司網域 Google 帳號，不使用共用帳號。</p>'+
 (a.error?'<p class="wp-brief-error" role="alert">'+esc(a.error)+'</p>':'')+(a.message?'<p class="small" role="status">'+esc(a.message)+'</p>':'')+
 (a.data?'<details '+(d?'open':'')+'><summary>成員設定 · '+p.length+' 位</summary><p class="small muted">公司網域：'+esc(a.data.domain)+'</p><div class="wp-brief-roster-list">'+p.map(x=>'<div><span><strong>'+esc(x.name)+'</strong> · '+esc(x.active?MEMBER_ROLES[x.role]:'名單已停用')+'<br>'+esc(x.email||'尚未綁定個人帳號')+'</span><button type="button" class="soft-button mini" data-action="brief-member-edit" data-id="'+esc(x.id)+'" '+disabled+(!x.active&&!x.email?' disabled':'')+'>設定</button></div>').join('')+'</div>'+
 (d?'<div class="wp-brief-roster-edit"><label class="wp-brief-field"><span>個人公司帳號</span><input class="input" type="email" autocomplete="off" spellcheck="false" maxlength="254" data-brief-member-field="email" value="'+esc(d.email)+'" '+disabled+'></label><label class="wp-brief-field"><span>預定權限</span><select class="input" data-brief-member-field="role" '+disabled+'>'+['viewer','editor','disabled'].filter(role=>d.active||role==='disabled').map(role=>'<option value="'+role+'" '+(d.role===role?'selected':'')+'>'+MEMBER_ROLES[role]+'</option>').join('')+'</select></label><button class="soft-button mini" type="button" data-action="brief-member-save" '+disabled+'>儲存設定</button><button class="soft-button mini" type="button" data-action="brief-member-cancel" '+disabled+'>取消</button></div>':'')+'</details>':'')+'</section>';
}
