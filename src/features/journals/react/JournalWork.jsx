import {journalStatusBadge} from '../journal-visuals.js';
import React,{memo} from 'react';
import {SheetChoice} from '../../../react/components/SheetChoice.jsx';
import {Glyph} from '../../../react/components/Glyph.jsx';

function choiceItems(items,value,includeEmpty=false){
 const values=[...(includeEmpty?['']:[]),...(value&&!items.includes(value)?[value]:[]),...items];
 return [...new Set(values)].map(v=>[v,v||'未指定專案']);
}
function TaskChoice({field,index,full,...props}){
 return <SheetChoice {...props} full={full} selectAttrs={{'data-task':index,'data-field':field}}/>;
}
// Primitive task props + stable option sources let React skip unrelated cards.
// Native inputs keep their editing/IME state; the existing controller is the only draft writer.
const TaskCard=memo(function TaskCard({index,closed,category,project,description,result,status,hours,previewHours,categories,categoryCatalog,projects,statuses,disabled,sheetSupported,openSheet}){
 const key='task-'+index,choice={index,disabled,sheetSupported,openSheet},badge=journalStatusBadge(status,statuses);
 return <article className="task-card">
  <div className="task-heading"><button type="button" className="wp-task-toggle" data-action="task-collapse" data-index={index} aria-expanded={!closed} aria-controls={key+'-fields'} disabled={disabled}><span className="task-number-spot">{String(index+1).padStart(2,'0')}</span><span><strong data-task-category-preview={index}>{category||'工作內容'}</strong><small data-task-preview={index}>{description?.trim().slice(0,55)||'尚未填寫內容'} · {previewHours}</small></span><Glyph name="chevronDown"/></button><div className="task-heading-actions"><span className={'wp-task-state tag '+badge.kind} data-task-state={index}>{badge.label}</span><button type="button" className="soft-button ghost mini danger" aria-label={'刪除第 '+(index+1)+' 項工作'} data-action="remove-task" data-index={index} disabled={disabled}><Glyph name="trash"/></button></div></div>
  <div className="form-fields wp-task-fields" id={key+'-fields'} hidden={closed}>
   <TaskChoice label="工作類型 *" field="category" value={category} items={choiceItems(categories,category).map(([v,label])=>{const group=categoryCatalog?.entries?.find(e=>e.name===v)?.group;return [v,group?group+' ／ '+label:label];})} {...choice}/>
   {categoryCatalog?.entries?.find(e=>e.name===category)?.description&&<p className="wp-category-hint small muted">{categoryCatalog.entries.find(e=>e.name===category).description}</p>}
   <TaskChoice label="所屬專案" field="project" value={project} items={choiceItems(projects,project,true)} {...choice}/>
   <label className="form-group full wp-description-field"><span className="field-label">做了什麼？（執行內容）</span><textarea className="input" data-task={index} data-field="description" maxLength={2000} autoComplete="off" placeholder="工作名稱、現場施工與實際執行細節都寫在這裡…" defaultValue={description} disabled={disabled}/></label>
   <label className="form-group full"><span className="field-label">成果 / 交付項目</span><textarea className="input" maxLength={1000} data-task={index} data-field="result" placeholder="例如：完成平面配置圖初稿" defaultValue={result} disabled={disabled}/></label>
   <TaskChoice label="處理狀態" field="status" value={status} items={Object.entries(statuses)} {...choice}/>
   <label className="form-group"><span className="field-label">投入工時</span><input className="input" type="number" inputMode="decimal" step="0.5" min="0" max="24" data-task={index} data-field="hours" defaultValue={Number(hours)||0} disabled={disabled}/></label>
  </div>
 </article>;
});
export function JournalWork({tasks,note,tomorrow,categories,categoryCatalog,projects,statuses,disabled,sheetSupported,openSheet}){
 return <>
  <div className="section-head"><div><h2 className="section-title wp-entry-step"><span className="wp-step-number" aria-hidden="true">2</span> 記錄當日工作 <span className="muted wp-work-count">({tasks.length} 項)</span></h2></div><button type="button" className="soft-button sm wp-add-work" data-action="add-task" disabled={disabled}><Glyph name="plus" size={15}/> 新增工作</button><div className="wp-task-tools"><button type="button" className="soft-button mini" data-action="tasks-collapse" disabled={disabled}>全部收合</button><button type="button" className="soft-button mini" data-action="tasks-expand" disabled={disabled}>全部展開</button></div></div>
  <div className="entry-task-list">{tasks.map(t=><TaskCard key={t.reactKey} {...t} {...{categories,categoryCatalog,projects,statuses,disabled,sheetSupported,openSheet}}/>)}</div>
  <button type="button" className="soft-button" style={{width:'100%',marginTop:18}} data-action="add-task" disabled={disabled}><Glyph name="plus" size={17}/> 新增另一項工作</button>
  <details className="wp-journal-supplement"><summary className="card-head"><div><h2 className="card-title wp-entry-step"><span className="wp-step-number" aria-hidden="true">3</span> 每日補充 <span className="muted wp-work-count">選填</span></h2><p className="card-sub">整天的待追蹤事項與明日安排，可留空。</p></div><Glyph name="edit" size={18}/></summary><div className="form-fields"><label className="form-group full"><span className="field-label">當日備註</span><textarea className="input" data-draft="note" placeholder="記下需要協調、追蹤或提醒的事項…" defaultValue={note} disabled={disabled}/></label><label className="form-group full"><span className="field-label">明日計畫</span><textarea className="input" data-draft="tomorrow" placeholder="明天預計接續處理的工作…" defaultValue={tomorrow} disabled={disabled}/></label></div></details>
 </>;
}
