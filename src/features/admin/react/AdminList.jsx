import React,{useMemo,useState} from 'react';
import {annualLeaveAdminLabel} from '../../attendance/annual-leave.js';
import {localISODate} from '../../../shared/utils.js';
const PAGE_SIZE=20;
export function AdminList({kind,rows,saving}){
 const [query,setQuery]=useState(''),[page,setPage]=useState(0);
 const isProject=kind==='projects',isCategory=kind==='categories',label=isCategory?'工作類型':isProject?'專案':'使用者';
 const matches=useMemo(()=>{const q=query.trim().toLocaleLowerCase();return q?rows.filter(row=>String(row.name).toLocaleLowerCase().includes(q)):rows;},[rows,query]);
 const pages=Math.max(1,Math.ceil(matches.length/PAGE_SIZE)),index=Math.min(page,pages-1),start=index*PAGE_SIZE,end=Math.min(matches.length,start+PAGE_SIZE);
 return <>
  <label className="form-group wp-admin-search"><span className="field-label">搜尋{label}</span><input className="input" type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} placeholder={'輸入'+label+'名稱'} disabled={saving}/></label>
  <div className="team-list">{matches.slice(start,end).map((row,i)=><div className="team-member" key={row.id+'|'+(start+i)}>
   <div className="team-member-main"><span className="team-initial">{String(row.name).slice(0,1)||'—'}</span><div className="team-member-label"><div>{row.name}</div><span className="small muted">{isCategory?'填寫日誌可選類型':row.active?(isProject?'可選專案':'可填寫工作日誌'):'已停用'} · 第 {row.revision} 版{!isProject&&!isCategory?' · Excel '+(row.canExportExcel===true?'可匯出':'不可匯出')+' · '+annualLeaveAdminLabel(row,localISODate()):''}</span></div></div>
   <button type="button" className="soft-button sm" data-action="admin-edit" data-kind={kind} data-id={row.id} disabled={saving}>編輯</button>
  </div>)}{!matches.length&&<p className="team-empty">找不到符合的{label}</p>}</div>
  <div className="wp-history-pagination wp-admin-pagination"><button type="button" className="soft-button sm" disabled={saving||index===0} onClick={()=>setPage(index-1)}>上一頁</button><span role="status" aria-live="polite">{matches.length?start+1:0}–{end} / {matches.length} 筆</span><button type="button" className="soft-button sm" disabled={saving||index>=pages-1} onClick={()=>setPage(index+1)}>下一頁</button></div>
 </>;
}
