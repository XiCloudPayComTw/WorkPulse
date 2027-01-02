import {SheetChoice} from '../../../react/components/SheetChoice.jsx';
import React,{useLayoutEffect,useRef} from 'react';

// DOM controls are native/uncontrolled during the bridge phase. The shared delegated
// input/change handlers own the single attendance draft and save/validation pipeline.
function Field({label,name,type='text',value,disabled=false,...rest}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  // A dependent leave reset must reach the actual input, not only defaultValue.
  if(ref.current&&(disabled&&name==='leaveMinutes'||name==='breakMinutes'&&document.activeElement!==ref.current))ref.current.value=String(value??0);
 },[disabled,name,value]);
 return <label className="form-group"><span className="field-label">{label}</span>
  <input ref={ref} className="input" type={type} data-att-field={name} defaultValue={String(value??'')} disabled={disabled} {...rest}/>
 </label>;
}
function Choice({name,items,...props}){
 return <SheetChoice {...props} items={Object.entries(items)} selectAttrs={{'data-att-field':name}}/>;
}
export function AttendanceEditor({daily,draft:d,weekday,worked,extra,previewError,longWork,previous,earlyArrival,recorded,saving,dirty,dirtyMessage,dayTypes,leaveTypes,sheetSupported,openSheet}){
 const choice={disabled:saving,sheetSupported,openSheet};
 const optional=<>   <div className="att-editor-group att-editor-leave" role="group" aria-label="請假資訊"><Choice label="請假類型" name="leaveType" value={d.leaveType} items={leaveTypes} {...choice}/><Field label="請假分鐘數" name="leaveMinutes" type="number" value={d.leaveMinutes} min="0" max="480" step="1" disabled={saving||d.leaveType==='none'}/><span className="small muted">特休依法工資照給；請假時數與實際工作時數分開登記。</span></div>
   <label className="form-group att-full"><span className="field-label">備註</span><textarea className="input" maxLength={1000} data-att-field="notes" placeholder="例：出差、加班事項、補登說明…" defaultValue={d.notes} disabled={saving}/></label></>;
 return <>
  {!daily&&<div className="card-head"><div><h3 className="card-title">每日出勤登記</h3><p className="card-sub">時間記錄至分鐘；跨午夜下班自動視為隔日。工作時間會扣除未提供勞務的休息時間。</p></div></div>}
  <div className="att-copy-row"><button type="button" className="soft-button sm" data-action="attendance-copy-previous" title="只複製上下班時間；已調整的休息時間維持原值。" disabled={!previous||saving}>複製前一天上下班時間</button>{daily?<button type="button" className="soft-button sm" data-action="attendance-clear-times" disabled={saving||!d.startTime&&!d.endTime&&!d.breakMinutes}>清除上下班時間</button>:<span className="small muted">只複製上下班時間；已調整的休息時間維持原值。</span>}</div>
  <div className="att-editor-fields">
   <div className="att-editor-group att-editor-date"><label className="form-group"><span className="field-label">日期 · 星期{weekday}</span><input className="input" type="date" data-att-date defaultValue={d.date} disabled={saving}/></label><Choice label="出勤日別" name="dayType" value={d.dayType} items={dayTypes} {...choice}/></div>
   <div className="att-editor-group att-editor-time" role="group" aria-label="上下班與休息時間"><Field label="實際開始工作" name="startTime" type="time" value={d.startTime} disabled={saving}/><Field label="實際結束工作" name="endTime" type="time" value={d.endTime} disabled={saving}/><Field label="實際休息（分鐘）" name="breakMinutes" type="number" value={d.breakMinutes} min="0" max="1440" step="1" disabled={saving}/></div>
   {earlyArrival&&<div className="att-early-notice"><p>08:30 前僅早到、未工作不計工時。實際提早工作或待命則保留。</p><button type="button" className="soft-button sm" data-action="attendance-early-arrival" disabled={saving}>僅早到，08:30 開始工作</button></div>}
   {!daily&&<div className="att-time-tools"><button type="button" className="soft-button sm" data-action="attendance-clear-times" disabled={saving||!d.startTime&&!d.endTime&&!d.breakMinutes}>清除上下班時間</button></div>}
   <p className="small muted att-lunch" data-att-lunch="">{daily?<>扣除休息 {d.breakMinutes} 分鐘，僅填實際自由休息（含午、晚餐），待命不扣。滿 9 小時預帶 60 分鐘。跨午夜下班視為隔日。</>:<>本次扣除休息 {d.breakMinutes} 分鐘。新登記滿 9 小時預帶午休 60 分鐘；請填實際可自由休息的總分鐘（含午休、晚餐），仍待命或工作不扣。</>}</p>
   {daily?<details className="wp-daily-att-extra" open={d.leaveType!=='none'||!!d.notes||undefined}><summary>請假與備註 {d.leaveType!=='none'||d.notes?' · 已填寫':' · 選填'}</summary>{optional}</details>:optional}
  </div>
  <div className="att-preview" aria-live="polite"><div><span>當日上班時數</span><strong>{worked}</strong></div><div><span>當日加班／假日出勤時數</span><strong>{extra}</strong></div></div>
  {longWork&&<p className="att-error" role="status">超過 12 小時：可確認後儲存實際紀錄，薪資須人工核對。</p>}{previewError&&<p className="att-error" role="alert">{previewError}</p>}
  {dirty&&<><p className="small muted" role="status">{dirtyMessage}</p><button type="button" className="soft-button sm" data-action="attendance-discard" disabled={saving}>捨棄未儲存修改</button></>}
  <div className="att-actions"><span className="small muted">例假出勤、假日調移、變形工時須人工核對。</span>{recorded&&<button type="button" className="soft-button att-revoke" data-action="attendance-revoke" disabled={saving}>撤銷本日紀錄</button>}<button type="button" className="soft-button primary" data-action="attendance-save" disabled={saving}>{saving?'儲存中…':'儲存出勤紀錄'}</button></div>
 </>;
}
