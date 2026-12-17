import {esc} from '../../shared/utils.js';
import {briefWeekday,BRIEF_DURATIONS,briefValidation} from './daily-brief.js';
export function validStoredDraft(d){
 return !!d&&typeof d==='object'&&!!briefWeekday(d.date)&&Object.hasOwn(BRIEF_DURATIONS,d.duration)&&typeof d.location==='string'&&d.location.length<=300&&typeof d.note==='string'&&d.note.length<=1000&&Array.isArray(d.tasks)&&d.tasks.length>=1&&d.tasks.length<=30&&d.tasks.every(t=>t&&typeof t.work==='string'&&t.work.length<=500&&typeof t.people==='string'&&t.people.length<=200)&&!briefValidation(d);
}
export function validateBriefRecord(r,date){
 if(r?.companyId!=='dian'||r.version!==1||r.date!==date||!briefWeekday(date)||!Number.isSafeInteger(r.revision)||r.revision<0||
 (r.revision===0?r.draft!==null||r.updatedAt!==null:!validStoredDraft(r.draft)||r.draft.date!==date||typeof r.updatedAt!=='string'||!Number.isFinite(Date.parse(r.updatedAt))))throw Error('工作單回應異常');
 return r;
}
export function validateBriefHistory(r,month){
 if(r?.companyId!=='dian'||r.version!==1||r.month!==month||!Array.isArray(r.records)||r.records.length>31)throw Error('歷史查詢回應異常');
 const seen=new Set();
 for(const x of r.records){
  if(!x||!briefWeekday(x.date)||x.date.slice(0,7)!==month||seen.has(x.date)||typeof x.location!=='string'||x.location.length>300||!Object.hasOwn(BRIEF_DURATIONS,x.duration)||!Number.isSafeInteger(x.taskCount)||x.taskCount<1||x.taskCount>30||!Number.isSafeInteger(x.revision)||x.revision<1||typeof x.updatedAt!=='string'||!Number.isFinite(Date.parse(x.updatedAt)))throw Error('歷史查詢回應異常');
  seen.add(x.date);
 }
 return r;
}
export function briefExpectedRevision(saved,date){return saved?.date===date?saved.revision:0;}
export function briefIsSaved(saved,draft){return !!saved?.revision&&saved.date===draft.date&&JSON.stringify(saved.draft)===JSON.stringify(draft);}
export function renderBriefStorage(a,draft,dirty,{readOnly=false}={}){
 const saved=briefIsSaved(a.saved,draft),blocked=a.busy?'disabled':'',status=a.pending?'儲存結果待核對／可重送原請求':saved?'已儲存 · 版本 '+a.saved.revision:dirty?'尚未儲存':'尚未載入已存工作單';
 const statusKind=a.pending?'pending':saved?'saved':dirty?'dirty':'idle';
 return '<section class="wp-brief-roster wp-brief-history"><div class="wp-brief-list-head"><h3>工作單留存</h3><span class="small" role="status" data-brief-storage-state="'+statusKind+'">'+esc(status)+'</span></div><div class="wp-brief-edit-actions">'+(readOnly?'':'<button type="button" class="soft-button primary" data-action="brief-store-save" '+blocked+'>'+(a.busy?'處理中…':'儲存工作單')+'</button>')+'<button type="button" class="soft-button" data-action="brief-store-load" '+blocked+'>讀取選定日期</button><button type="button" class="soft-button" data-action="brief-store-history" '+blocked+'>查詢 '+esc(draft.date.slice(0,7))+'</button></div>'+
 (a.message?'<p class="small" role="status">'+esc(a.message)+'</p>':'')+(a.error?'<p class="wp-brief-error" role="alert">'+esc(a.error)+'</p>':'')+
 (a.history?'<h3>'+esc(a.history.month)+' 歷史工作單</h3>'+(a.history.records.length?'<div class="wp-brief-roster-list">'+a.history.records.map(x=>'<details class="wp-brief-history-day"><summary>'+esc(x.date)+' · '+esc(BRIEF_DURATIONS[x.duration])+' · '+x.taskCount+' 項</summary><div class="row-between"><span>'+esc(x.location)+'</span><button type="button" class="soft-button mini" data-action="brief-store-open" data-date="'+esc(x.date)+'" '+blocked+'>載入</button></div></details>').join('')+'</div>':'<p class="small muted">本月尚無已儲存工作單。</p>'):'')+
 '<p class="small muted">每日一張；修改已存工作單前須先讀取該日期。清空只清除畫面，不刪除雲端紀錄。</p></section>';
}
