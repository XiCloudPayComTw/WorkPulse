import {journalStatusBadge} from '../journal-visuals.js';
import React,{memo,useMemo} from 'react';
import {historyDetailPage} from '../history-query.js';
import {formatDate,formatHours} from '../../../shared/utils.js';

function Glyph({name,size=16,extra=''}){
 const paths={
 calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
 users:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 11a3 3 0 1 0 0-6m1 15h3v-2a5 5 0 0 0-4-5"/></>,
 chevronDown:<path d="m6 9 6 6 6-6"/>,
 edit:<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/>,
 trash:<path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6M10 10v7m4-7v7"/>,
 search:<><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
 plus:<path d="M12 5v14M5 12h14"/>
 };
 return <svg className={'icon '+extra} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function JournalDetail({journal:j,name,cloud,admin,writeIds,statuses}){
 const canEdit=!cloud||!!writeIds?.includes(j.employeeId);
 return <div className="history-detail">
  <div className="row-between wp-history-person"><span className="small" style={{fontWeight:550}}><Glyph name="users"/> &nbsp;{name}</span><span className="small muted">{j.tasks.length} 項</span></div>
  {j.tasks.map((t,i)=><div className="history-task" key={i}><div className="wp-history-task-body"><span className="wp-history-task-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span><div className="pill-row"><span className="tag">{t.category}</span>{t.project&&<span className="tag">{t.project}</span>}</div>{t.title&&t.title!==t.category&&<h4>{t.title}</h4>}{t.description&&<p>{t.description}</p>}{t.result&&<p className="wp-history-result">成果：{t.result}</p>}</div><div className="wp-history-task-meta" style={{textAlign:'right'}}><span className={'tag '+journalStatusBadge(t.status,statuses).kind}>{journalStatusBadge(t.status,statuses).label}</span><p className="xs muted">{formatHours(t.hours)}</p></div></div>)}
  {j.note&&<p className="small muted">當日備註：{j.note}</p>}{j.tomorrow&&<p className="small muted">後續計畫：{j.tomorrow}</p>}
  <div className="history-foot"><span className="xs muted">最後更新：{(j.updatedAt||'').slice(0,10)}</span><div className="review-actions">
   {admin&&<button type="button" className="soft-button sm danger" data-action="admin-delete-journal" data-id={j.id}><Glyph name="trash" size={15}/> 刪除此紀錄</button>}
   {canEdit?<button type="button" className="soft-button sm" data-action="edit-journal" data-id={j.id}><Glyph name="edit" size={15}/> 編輯這一天</button>:<span className="xs muted">僅供查閱</span>}
  </div></div>
 </div>;
}
function DayDetail({group,page,names,cloud,admin,writeIds,statuses}){
 const p=historyDetailPage(group,page);
 return <>
  {p.journals.map((j,i)=><JournalDetail key={j.id+'|'+(p.start+i)} journal={j} name={names.get(j.employeeId)||'未指定人員'} {...{cloud,admin,writeIds,statuses}}/>)}
  {p.pages>1&&<div className="wp-history-pagination">
   <button type="button" className="soft-button sm" data-action="history-detail-page" data-date={group.date} data-page={p.index-1} disabled={p.index===0}>上一頁</button>
   <span role="status">第 {p.start+1}–{p.end} / {p.total} 筆 · {p.index+1}/{p.pages} 頁</span>
   <button type="button" className="soft-button sm" data-action="history-detail-page" data-date={group.date} data-page={p.index+1} disabled={p.index===p.pages-1}>下一頁</button>
  </div>}
 </>;
}
// The selector returns stable group objects for an unchanged filter. Primitive open/page
// props let an unrelated day's entire subtree skip a render.
const HistoryDay=memo(function HistoryDay({group:g,open,page,names,cloud,admin,writeIds,statuses}){
 return <article className="soft-card history-record">
  <button type="button" className="accordion-heading history-head" data-action="toggle-day" data-date={g.date} aria-expanded={open} aria-controls={'day-'+g.date}>
   <div className="row"><span className="date-icon"><Glyph name="calendar" size={17}/></span><div><div className="history-date-name">{formatDate(g.date)}</div><div className="small muted">{g.date.slice(0,4)} 年 · {g.journals.length} 位人員</div></div></div>
   <div className="history-day-summary"><span>{g.taskCount} 項工作</span><span>·</span><span>{formatHours(g.hours)}</span><Glyph name="chevronDown" size={18} extra="accordion-arrow"/></div>
  </button>
  <div id={'day-'+g.date} hidden={!open}>{open&&<DayDetail group={g} {...{page,names,cloud,admin,writeIds,statuses}}/>}</div>
 </article>;
});
export function HistoryResults({groups,expanded,pages,employees,cloud,admin,writeIds,statuses}){
 const names=useMemo(()=>new Map(employees.map(e=>[e.id,e.name])),[employees]);
 if(!groups.length)return <div className="empty"><div className="empty-orb"><Glyph name="search" size={28}/></div><h3>找不到符合的紀錄</h3><p>可以試試其他關鍵字、日期或工作狀態。</p><button type="button" className="soft-button sm" data-action="new-journal"><Glyph name="plus" size={15}/> 新增工作日誌</button></div>;
 return groups.map(g=><HistoryDay key={g.date} group={g} open={expanded.has(g.date)} page={pages.get(g.date)||0} {...{names,cloud,admin,writeIds,statuses}}/>);
}
