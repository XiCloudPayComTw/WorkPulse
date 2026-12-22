import {Glyph} from '../../../react/components/Glyph.jsx';
import {dailyTrend} from '../report-visuals.js';
import React,{useState} from 'react';
import {formatDate,formatHours} from '../../../shared/utils.js';
const DETAIL_SIZE=40,GROUP_SIZE=20;
function Pager({total,size,page,setPage}){
 const pages=Math.max(1,Math.ceil(total/size)),i=Math.min(page,pages-1);
 if(pages===1)return null;
 return <div className="wp-history-pagination"><button type="button" className="soft-button sm" disabled={i===0} onClick={()=>setPage(i-1)}>上一頁</button><span role="status" aria-live="polite">第 {i*size+1}–{Math.min(total,(i+1)*size)} / {total} 筆</span><button type="button" className="soft-button sm" disabled={i===pages-1} onClick={()=>setPage(i+1)}>下一頁</button></div>;
}
function Metric({label,value,caption,icon}){return <div className="soft-card report-metric"><span className="report-metric-icon"><Glyph name={icon} size={20}/></span><div className="report-metric-label">{label}</div><div className="report-metric-value">{value}</div><div className="xs muted">{caption}</div></div>;}
function Bars({title,caption,rows,limit=8}){
 const max=rows.reduce((m,x)=>Math.max(m,x.hours),1);
 return <section className="soft-card report-panel"><div className="report-panel-header"><div><h3>{title}</h3><p>{caption}</p></div></div>{rows.length?<div className="report-bars">{rows.slice(0,limit).map(x=><div className="report-bar-line" key={x.id}><div className="report-bar-meta"><span title={x.label}>{x.label}</span><span>{formatHours(x.hours)} · {x.tasks} 項</span></div><div className="progress-track report-bar"><div className="progress-fill" style={{width:Math.max(0,Math.min(100,x.hours/max*100))+'%'}}/></div></div>)}</div>:<p className="small muted">此區間沒有可供統計的資料</p>}</section>;
}
function DailyTrend({rows}){
 const {max,days}=dailyTrend(rows);
 return <section className="soft-card report-panel wp-daily-trend"><div className="report-panel-header"><div><h3>每日投入趨勢</h3><p>最近 20 個有紀錄的工作日 · 工作項目登錄工時</p></div><Glyph name="chart" size={19}/></div>{days.length?<><div className="wp-trend-scale"><span>最高 {formatHours(max)}</span><span>由 0 起算</span></div><ol className="wp-trend-plot" style={{'--day-count':days.length}} aria-label="每日投入工時">{days.map(x=><li key={x.id} title={x.label+' · '+formatHours(x.hours)+' · '+x.tasks+' 項'} aria-label={x.label+' '+formatHours(x.hours)+' '+x.tasks+' 項'}><span className="wp-trend-bar" style={{height:x.percent+'%'}}/></li>)}</ol><div className="wp-trend-dates"><span>{days[0].label}</span>{days.length>1&&<span>{days.at(-1).label}</span>}</div><details className="wp-trend-detail"><summary>查看每日數值（{days.length} 天）</summary><div className="report-table-scroll"><table className="report-table"><thead><tr><th scope="col">日期</th><th scope="col">工時</th><th scope="col">項目</th></tr></thead><tbody>{days.map(x=><tr key={x.id}><th scope="row">{x.label}</th><td>{formatHours(x.hours)}</td><td>{x.tasks}</td></tr>)}</tbody></table></div></details></>:<p className="small muted">此區間沒有可供統計的資料</p>}</section>;
}
function GroupTable({rows,heading}){
 const [page,setPage]=useState(0),i=Math.min(page,Math.max(0,Math.ceil(rows.length/GROUP_SIZE)-1));
 return <section className="soft-card report-panel"><div className="report-panel-header"><div><h3>{heading}</h3><p>依篩選結果彙整，可用於工作量分析</p></div></div><div className="report-table-scroll"><table className="report-table"><thead><tr>{['名稱','項目','工時','完成率'].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead><tbody>{rows.length?rows.slice(i*GROUP_SIZE,(i+1)*GROUP_SIZE).map(x=><tr key={x.id}><th scope="row">{x.label}</th><td>{x.tasks}</td><td>{formatHours(x.hours)}</td><td>{x.rate}%</td></tr>):<tr><td colSpan={4} className="report-table-empty">無資料</td></tr>}</tbody></table></div><Pager total={rows.length} size={GROUP_SIZE} page={page} setPage={setPage}/></section>;
}
function DetailTable({rows,statuses}){
 const [page,setPage]=useState(0),i=Math.min(page,Math.max(0,Math.ceil(rows.length/DETAIL_SIZE)-1));
 return <section className="soft-card report-panel report-detail"><div className="report-panel-header"><div><h3>工作明細</h3><p>依日期排序，每頁 40 項；可逐頁查閱，匯出包含全部查詢結果。</p></div><span className="tag">{rows.length} 項</span></div><div className="report-table-scroll"><table className="report-table"><thead><tr>{['日期 / 人員','專案 / 工作項目','狀態','工時'].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead><tbody>{rows.length?rows.slice(i*DETAIL_SIZE,(i+1)*DETAIL_SIZE).map((t,k)=><tr key={i*DETAIL_SIZE+k}><td className="report-date-cell"><span>{t.date}</span><small>{t.employeeName} · {t.departmentName}</small></td><td><span className="report-task-title">{t.title}</span><small>{t.project} / {t.category}</small>{t.result&&<small>成果：{t.result}</small>}</td><td><span className={'tag '+(Object.prototype.hasOwnProperty.call(statuses,t.status)?t.status:'')}>{Object.prototype.hasOwnProperty.call(statuses,t.status)?statuses[t.status]:t.status}</span></td><td>{formatHours(t.hours)}</td></tr>):<tr><td colSpan={4} className="report-table-empty">無工作明細</td></tr>}</tbody></table></div><Pager total={rows.length} size={DETAIL_SIZE} page={page} setPage={setPage}/></section>;
}
export function ReportResults({report:r,filters,statuses}){
 return <>
  <div className="report-metrics"><Metric icon="list" label="工作項目" value={r.count} caption="符合篩選條件的工作"/><Metric icon="clock" label="累計工時" value={formatHours(r.hours)} caption="依工作項目加總"/><Metric icon="checkCircle" label="完成率" value={r.rate+'%'} caption={r.completed+' 項已完成'}/><Metric icon="calendar" label="有紀錄日期" value={r.days} caption="不等同出勤天數"/></div>
  <div className="report-export-row"><p className="small muted">共 {r.count} 項，{formatDate(filters.startDate,false)} 至 {formatDate(filters.endDate,false)}。工時不代表出勤或加班時數。</p><div className="row report-export-actions"><button type="button" className="soft-button primary sm" data-action="report-export-html">工作日誌 HTML</button><button type="button" className="soft-button sm" data-action="report-export-csv">CSV 明細</button><button type="button" className="soft-button sm" data-action="report-export-xlsx">Excel 報表</button></div></div>
  <div className="report-summary-grid"><Bars title="專案工時分布" caption="依查詢範圍、專案與工作狀態統計（前 8 項）" rows={r.byProject}/><DailyTrend rows={r.byDay}/></div>
  <div className="report-summary-grid"><GroupTable rows={r.byEmployee} heading="員工工作統計"/><GroupTable rows={r.byDepartment} heading="部門工作統計"/></div>
  <DetailTable rows={r.rows} statuses={statuses}/>
 </>;
}
