import {esc,localISODate} from '../../shared/utils.js';
import {hoursLabel,weekdayLabel} from '../attendance/attendance.js';
import {attendanceMonthDates} from '../attendance/calendar.js';

// null means the month has not been verified (never show an unverified blank as missing).
export function journalDayCounts(journals,employeeId,month,ready){
 if(!ready)return null;
 const counts=new Map();
 for(const j of journals||[])if(j.employeeId===employeeId&&j.date.startsWith(month+'-'))counts.set(j.date,(counts.get(j.date)||0)+j.tasks.length);
 return counts;
}
export function dailyJournalMarker(counts,date){
 const count=counts?.get(date)||0;
 return counts===null?{label:'日誌尚未讀取',kind:'unknown'}:count?{label:'日誌 '+count+' 項',kind:'done'}:{label:'日誌未填',kind:'empty'};
}
export function renderDailyLedger({month,rows,date,counts,filter='all'}){
 const index=new Map(rows.map(r=>[r.date,r]));
 const entries=attendanceMonthDates(month).slice().reverse().filter(key=>filter!=='incomplete'||key<=localISODate()&&(!index.has(key)||counts!==null&&!counts.get(key)));
 return '<div class="wp-daily-ledger"><label class="form-group"><span class="field-label">清單篩選</span><select class="input" data-daily-filter><option value="all"'+(filter==='all'?' selected':'')+'>全部日期</option><option value="incomplete"'+(filter==='incomplete'?' selected':'')+'>有未填寫項目</option></select></label><div class="wp-daily-ledger-scroll"><table><thead><tr><th>日期</th><th>出勤</th><th>日誌</th></tr></thead><tbody>'+entries.map(key=>{
  const row=index.get(key),j=dailyJournalMarker(counts,key);
  return '<tr class="'+(key===date?'selected':'')+'"><td><button type="button" class="soft-button mini" data-action="attendance-edit" data-date="'+esc(key)+'" aria-pressed="'+(key===date)+'">'+key.slice(5).replace('-','/')+' 週'+weekdayLabel(key)+'</button></td><td>'+(!row?'未登記':Number(row.workedMinutes)>720?'待核對 · '+hoursLabel(row.workedMinutes):row.leaveMinutes?'請假 · '+hoursLabel(row.leaveMinutes):hoursLabel(row.workedMinutes))+'</td><td class="wp-daily-marker '+j.kind+'">'+esc(j.label)+'</td></tr>';
 }).join('')+'</tbody></table></div></div>';
}
export function duplicateJournalTasks(draft,existing){
 if(draft.editing||!existing)return false;
 const key=t=>JSON.stringify([t.category,t.project,t.description,t.result,t.status,Number(t.hours)||0].map(v=>typeof v==='string'?v.trim():v));
 const stored=new Set(existing.tasks.map(key));
 return draft.tasks.some(t=>stored.has(key(t)));
}
export function renderSavedDailyJournal(record,statuses,editable,canDeleteDay=false,busy=false){
 const tasks=record?.tasks||[],disabled=busy?' disabled':'';
 return '<div class="wp-daily-saved"><div class="wp-daily-saved-head"><h3>當日已儲存紀錄</h3><span class="tag">'+tasks.length+' 項</span>'+
 (record&&editable?'<button class="soft-button mini" data-action="daily-edit-journal"'+disabled+'>編輯全部</button>':'')+
 (record&&canDeleteDay?'<button class="soft-button mini danger" data-action="admin-delete-journal" data-id="'+esc(record.id)+'"'+disabled+'>刪除整日</button>':'')+'</div>'+
 (tasks.length?'<div class="wp-daily-saved-list">'+tasks.map((t,i)=>'<article class="wp-daily-saved-row"><details><summary><span><strong>'+esc(t.description||t.title||t.category)+'</strong><small>'+esc(t.category)+(t.project?' · '+esc(t.project):'')+' · '+esc(t.hours)+' h</small></span><span class="tag">'+esc(statuses[t.status]||t.status)+'</span></summary><p>'+esc(t.description||t.title)+'</p>'+(t.result?'<p>成果：'+esc(t.result)+'</p>':'')+'</details>'+
 (editable?'<div class="wp-daily-record-actions"><button type="button" class="soft-button mini" data-action="daily-edit-journal" data-index="'+i+'"'+disabled+'>編輯</button>'+(tasks.length>1?'<button type="button" class="soft-button mini danger" data-action="daily-delete-task" data-index="'+i+'"'+disabled+'>刪除</button>':'')+'</div>':'')+'</article>').join('')+'</div>':'<p class="small muted">這一天還沒有工作日誌。</p>')+
 (editable&&tasks.length===1&&!canDeleteDay?'<p class="small muted">最後一項工作如需刪除，請由管理員刪除整日紀錄。</p>':'')+
 (record&&(record.note||record.tomorrow)?'<details><summary>已儲存每日補充</summary><p>'+esc(record.note||'')+'</p><p>'+esc(record.tomorrow||'')+'</p></details>':'')+'</div>';
}
