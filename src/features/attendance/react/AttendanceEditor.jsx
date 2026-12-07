import {useDeferredFocus} from '../../../react/hooks/useDeferredFocus.js';
import React,{useLayoutEffect,useRef,useState} from 'react';

// DOM controls are native/uncontrolled during the bridge phase. The shared delegated
// input/change handlers own the single attendance draft and save/validation pipeline.
function Field({label,name,type='text',value,disabled=false,...rest}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  // A dependent leave reset must reach the actual input, not only defaultValue.
  if(ref.current&&disabled&&name==='leaveMinutes')ref.current.value=String(value??0);
 },[disabled,name,value]);
 return <label className="form-group"><span className="field-label">{label}</span>
  <input ref={ref} className="input" type={type} data-att-field={name} defaultValue={String(value??'')} disabled={disabled} {...rest}/>
 </label>;
}
function Choice({label,name,value,items,disabled,sheetSupported,openSheet}){
 const ref=useRef(null),[nativeFallback,setNativeFallback]=useState(false);
 const useSheet=sheetSupported&&!nativeFallback;
 const deferFocus=useDeferredFocus(ref);
 function choose(origin){
  const select=ref.current;
  if(!select||select.disabled)return;
  const opened=openSheet(origin,label,Object.entries(items).map(([key,text])=>({value:key,label:text,selected:select.value===key})),next=>{
   if(!select.isConnected||select.disabled||select.value===next)return;
   select.value=next;
   // Same native events as desktop and legacy mobile controls.
   select.dispatchEvent(new Event('input',{bubbles:true}));
   if(select.isConnected)select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  if(!opened){setNativeFallback(true);deferFocus();}
 }
 return <label className="form-group"><span className="field-label">{label}</span>
  <select ref={ref} className="input" data-att-field={name} defaultValue={value} disabled={disabled} data-sheet-enhanced={useSheet?'1':undefined}>
   {Object.entries(items).map(([key,text])=><option key={key} value={key}>{text}</option>)}
  </select>
  {useSheet&&<button type="button" className="input wp-sheet-trigger" aria-haspopup="dialog" aria-expanded="false" aria-label={label+'：'+(items[value]||'請選擇')} disabled={disabled} onClick={e=>choose(e.currentTarget)}>{items[value]||'請選擇'}</button>}
 </label>;
}
export function AttendanceEditor({draft:d,weekday,worked,extra,previewError,previous,saving,dirty,dirtyMessage,dayTypes,leaveTypes,sheetSupported,openSheet}){
 const choice={disabled:saving,sheetSupported,openSheet};
 return <>
  <div className="card-head"><div><h3 className="card-title">每日出勤登記</h3><p className="card-sub">時間記錄至分鐘；跨午夜下班自動視為隔日。工作時間會扣除未提供勞務的休息時間。</p></div></div>
  <div className="att-copy-row"><button type="button" className="soft-button sm" data-action="attendance-copy-previous" disabled={!previous||saving}>複製前一天上下班時間</button><span className="small muted">只複製上下班時間，依本次時段自動計算午休。</span></div>
  <div className="att-editor-fields">
   <div className="att-editor-group att-editor-date"><label className="form-group"><span className="field-label">日期 · 星期{weekday}</span><input className="input" type="date" data-att-date defaultValue={d.date} disabled={saving}/></label><Choice label="出勤日別" name="dayType" value={d.dayType} items={dayTypes} {...choice}/></div>
   <div className="att-editor-group att-editor-time" role="group" aria-label="上下班與休息時間"><Field label="當日上班時間" name="startTime" type="time" value={d.startTime} disabled={saving}/><Field label="當日下班時間" name="endTime" type="time" value={d.endTime} disabled={saving}/></div>
   <p className="small muted att-lunch" data-att-lunch="">本次扣除休息 {d.breakMinutes} 分鐘。新登記滿 9 小時自動扣 60 分鐘；短班及特殊休息請人工核對。</p>
   <div className="att-editor-group att-editor-leave" role="group" aria-label="請假資訊"><Choice label="請假類型" name="leaveType" value={d.leaveType} items={leaveTypes} {...choice}/><Field label="請假分鐘數" name="leaveMinutes" type="number" value={d.leaveMinutes} min="0" max="480" step="1" disabled={saving||d.leaveType==='none'}/></div>
   <label className="form-group att-full"><span className="field-label">備註</span><textarea className="input" maxLength={1000} data-att-field="notes" placeholder="例：出差、加班事項、補登說明…" defaultValue={d.notes} disabled={saving}/></label>
  </div>
  <div className="att-preview" aria-live="polite"><div><span>當日上班時數</span><strong>{worked}</strong></div><div><span>當日加班／假日出勤時數</span><strong>{extra}</strong></div></div>
  {previewError&&<p className="att-error" role="alert">{previewError}</p>}
  {dirty&&<><p className="small muted" role="status">{dirtyMessage}</p><button type="button" className="soft-button sm" data-action="attendance-discard" disabled={saving}>捨棄未儲存修改</button></>}
  <div className="att-actions"><span className="small muted">例假出勤、國定假日調移、變形工時需另行人工核對。</span><button type="button" className="soft-button primary" data-action="attendance-save" disabled={saving}>{saving?'儲存中…':'儲存出勤紀錄'}</button></div>
 </>;
}
