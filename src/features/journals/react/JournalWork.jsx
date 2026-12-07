import {useDeferredFocus} from '../../../react/hooks/useDeferredFocus.js';
import React,{memo,useRef,useState} from 'react';

const paths={plus:'M12 5v14M5 12h14',chevronDown:'m6 9 6 6 6-6',trash:'M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6M10 10v7m4-7v7',edit:'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z'};
function Glyph({name,size=16}){
 return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
function choiceItems(items,value,includeEmpty=false){
 const values=[...(includeEmpty?['']:[]),...(value&&!items.includes(value)?[value]:[]),...items];
 return [...new Set(values)].map(v=>[v,v||'未指定專案']);
}
function TaskChoice({label,field,index,value,items,full=false,disabled,sheetSupported,openSheet}){
 const ref=useRef(null),[nativeFallback,setNativeFallback]=useState(false),useSheet=sheetSupported&&!nativeFallback;
 const deferFocus=useDeferredFocus(ref);
 const display=items.find(([key])=>key===value)?.[1]||'請選擇';
 function choose(origin){
  const select=ref.current;if(!select||select.disabled)return;
  const opened=openSheet(origin,label,items.map(([key,text])=>({value:key,label:text,selected:select.value===key})),next=>{
   if(!select.isConnected||select.disabled||select.value===next)return;
   select.value=next;select.dispatchEvent(new Event('input',{bubbles:true}));
   if(select.isConnected)select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  if(!opened){setNativeFallback(true);deferFocus();}
 }
 return <label className={'form-group'+(full?' full':'')}><span className="field-label">{label}</span>
  <select ref={ref} className="input" data-task={index} data-field={field} defaultValue={value} disabled={disabled} data-sheet-enhanced={useSheet?'1':undefined}>
   {items.map(([key,text])=><option key={key} value={key}>{text}</option>)}
  </select>
  {useSheet&&<button type="button" className="input wp-sheet-trigger" aria-haspopup="dialog" aria-expanded="false" aria-label={label+'：'+display} disabled={disabled} onClick={e=>choose(e.currentTarget)}>{display}</button>}
 </label>;
}
// Primitive task props + stable option sources let React skip unrelated cards.
// Native inputs keep their editing/IME state; the existing controller is the only draft writer.
const TaskCard=memo(function TaskCard({index,closed,category,project,description,result,status,hours,previewHours,categories,projects,statuses,disabled,sheetSupported,openSheet}){
 const key='task-'+index,choice={index,disabled,sheetSupported,openSheet};
 return <article className="task-card">
  <div className="task-heading"><button type="button" className="wp-task-toggle" data-action="task-collapse" data-index={index} aria-expanded={!closed} aria-controls={key+'-fields'} disabled={disabled}><span className="task-number-spot">{String(index+1).padStart(2,'0')}</span><span><strong data-task-category-preview={index}>{category||'工作內容'}</strong><small data-task-preview={index}>{description?.trim().slice(0,55)||'尚未填寫內容'} · {previewHours}</small></span><Glyph name="chevronDown"/></button><div className="task-heading-actions"><button type="button" className="soft-button ghost mini danger" aria-label={'刪除第 '+(index+1)+' 項工作'} data-action="remove-task" data-index={index} disabled={disabled}><Glyph name="trash"/></button></div></div>
  <div className="form-fields wp-task-fields" id={key+'-fields'} hidden={closed}>
   <TaskChoice label="工作類型 *" field="category" value={category} items={choiceItems(categories,category)} full {...choice}/>
   <TaskChoice label="所屬專案" field="project" value={project} items={choiceItems(projects,project,true)} {...choice}/>
   <label className="form-group full wp-description-field"><span className="field-label">執行內容</span><textarea className="input" data-task={index} data-field="description" maxLength={2000} autoComplete="off" placeholder="工作名稱、現場施工與實際執行細節都寫在這裡…" defaultValue={description} disabled={disabled}/></label>
   <label className="form-group full"><span className="field-label">成果 / 交付項目</span><input className="input" maxLength={1000} data-task={index} data-field="result" placeholder="例如：完成平面配置圖初稿" defaultValue={result} disabled={disabled}/></label>
   <TaskChoice label="處理狀態" field="status" value={status} items={Object.entries(statuses)} {...choice}/>
   <label className="form-group"><span className="field-label">投入工時</span><input className="input" type="number" inputMode="decimal" step="0.5" min="0" max="24" data-task={index} data-field="hours" defaultValue={Number(hours)||0} disabled={disabled}/></label>
  </div>
 </article>;
});
export function JournalWork({tasks,note,tomorrow,categories,projects,statuses,disabled,sheetSupported,openSheet}){
 return <>
  <div className="section-head"><div><h2 className="section-title">工作項目 <span className="muted" style={{fontSize:13}}>({tasks.length})</span></h2><p className="card-sub">每件工作獨立記錄，儲存時自動合併到同一天</p></div><button type="button" className="soft-button sm" data-action="add-task" disabled={disabled}><Glyph name="plus" size={15}/> 新增項目</button></div>
  <div className="wp-task-tools"><button type="button" className="soft-button mini" data-action="tasks-collapse" disabled={disabled}>全部收合</button><button type="button" className="soft-button mini" data-action="tasks-expand" disabled={disabled}>全部展開</button></div>
  <div className="entry-task-list">{tasks.map(t=><TaskCard key={t.reactKey} {...t} {...{categories,projects,statuses,disabled,sheetSupported,openSheet}}/>)}</div>
  <button type="button" className="soft-button" style={{width:'100%',marginTop:18}} data-action="add-task" disabled={disabled}><Glyph name="plus" size={17}/> 新增另一項工作</button>
  <div className="wp-journal-supplement"><div className="card-head"><div><h2 className="card-title">每日補充</h2><p className="card-sub">這些內容會附在當天的整體工作紀錄中</p></div><Glyph name="edit" size={18}/></div><div className="form-fields"><label className="form-group full"><span className="field-label">當日備註</span><textarea className="input" data-draft="note" placeholder="記下需要協調、追蹤或提醒的事項…" defaultValue={note} disabled={disabled}/></label><label className="form-group full"><span className="field-label">明日計畫</span><textarea className="input" data-draft="tomorrow" placeholder="明天預計接續處理的工作…" defaultValue={tomorrow} disabled={disabled}/></label></div></div>
 </>;
}
