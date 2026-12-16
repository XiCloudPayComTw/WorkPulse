import {validStoredDraft,validateBriefRecord} from '../src/features/dispatch/storage.js';
import {BRIEF_DURATIONS,briefWeekday} from '../src/features/dispatch/daily-brief.js';
import {esc} from '../src/shared/utils.js';
export const BRIEF_KEY='workpulse-preview-dian-briefs:v1';
export function readBriefs(storage){
 const raw=storage.getItem(BRIEF_KEY);if(raw===null)return [];
 const state=JSON.parse(raw);if(state?.schema!==1||!Array.isArray(state.records)||state.records.length>366)throw Error('工作單紀錄格式異常');
 const dates=new Set();for(const r of state.records){validateBriefRecord(r,r.date);if(!r.revision||dates.has(r.date))throw Error('工作單日期重複');dates.add(r.date);}
 return state.records;
}
export function saveBrief(storage,draft,expected,now=new Date().toISOString()){
 if(!validStoredDraft(draft))throw Error('請填寫完整工作單，並確認欄位長度與工作項目數量');
 const records=readBriefs(storage),old=records.find(r=>r.date===draft.date);
 if((old?.revision||0)!==expected)throw Error('這一天已有工作單，請先從歷史紀錄載入，再修改儲存。');
 const record=validateBriefRecord({companyId:'dian',version:1,date:draft.date,revision:expected+1,draft:JSON.parse(JSON.stringify(draft)),updatedAt:now},draft.date);
 const next=records.filter(r=>r.date!==draft.date).concat(record);
 if(next.length>366)throw Error('本機測試最多保存366天');
 const raw=JSON.stringify({schema:1,records:next});if(raw.length>2000000)throw Error('本機測試儲存容量已達上限');
 storage.setItem(BRIEF_KEY,raw);if(storage.getItem(BRIEF_KEY)!==raw)throw Error('工作單未能儲存');
 return record;
}
export function renderBriefHistory(storage,month){
 let records=[],error='';try{records=readBriefs(storage).filter(r=>r.date.startsWith(month+'-')).sort((a,b)=>b.date.localeCompare(a.date));}catch(e){error=e.message;}
 return '<section class="preview-dispatch-history" data-preview-dispatch-history><header><h2>工作交代歷史紀錄</h2><p>點石成金 · 每日一張工作單 · 僅本機虛構測試資料</p></header><div class="brief-history-tools"><label>月份 <input type="month" class="input" id="preview-brief-month" value="'+esc(month)+'"></label><button type="button" class="soft-button" data-action="brief-local-month">查詢</button><button type="button" class="soft-button" data-action="brief-local-back">返回今日工作交代</button><span>'+records.length+' 個工作日</span></div>'+(error?'<p role="alert">'+esc(error)+'</p>':'')+(!records.length&&!error?'<p class="muted">本月尚無已儲存工作單。</p>':'')+records.map(r=>'<details name="preview-brief-day" class="soft-card brief-history-day" data-brief-history-date="'+esc(r.date)+'"><summary><strong>'+esc(r.date)+' · '+briefWeekday(r.date)+'</strong><span>'+esc(r.draft.location)+'</span><small>'+esc(BRIEF_DURATIONS[r.draft.duration])+' · '+r.draft.tasks.length+' 項工作</small></summary><div class="brief-history-detail">'+r.draft.tasks.map((t,i)=>'<div class="brief-history-task"><span>工作 '+(i+1)+'</span><p>'+esc(t.work)+'</p><p>'+esc(t.people)+'</p></div>').join('')+'<p>備註：'+esc(r.draft.note||'—')+'</p><div class="brief-history-foot"><small>版本 '+r.revision+' · '+esc(r.updatedAt.slice(0,10))+'</small><button type="button" class="soft-button" data-action="brief-local-open" data-date="'+esc(r.date)+'">載入編輯／截圖</button></div></div></details>').join('')+'</section>';
}
export function renderBriefSave(saved,draft){
 const same=saved?.date===draft.date&&JSON.stringify(saved.draft)===JSON.stringify(draft);
 return '<section class="preview-brief-save soft-card"><button type="button" class="soft-button primary" data-action="brief-local-save">儲存工作單</button><button type="button" class="soft-button" data-action="brief-local-history">歷史紀錄</button><span role="status">'+(same?'已儲存 · 版本 '+saved.revision:'請儲存後再離開；截圖不等於存檔')+'</span><small>每日一張，已存日期須先從歷史紀錄載入。清空畫面不刪除紀錄。</small></section>';
}
