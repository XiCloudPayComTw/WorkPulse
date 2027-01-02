// 出勤狀態控制層：管理月份、人員、草稿、載入及儲存；雲端與本機資料通道分離。
import {cloudEnabled,cloudCall} from '../../services/cloud.js';
import {fieldSave} from '../../services/field-recovery.js';
import {flushOfflineVault,offlineVaultStatus} from '../../services/offline-vault.js';
import {saveAttendanceDraft,readAttendanceDraft,clearAttendanceDraft} from './attendance-draft.js';
import {currentMonth,localISODate,uid} from '../../shared/utils.js';
import {validateAttendanceSubmission,DAY_TYPES,automaticLunch,normalizeAttendanceTime} from './attendance.js';
import {attendancePlannedDay,previousAttendanceTimes,attendanceMonthDates} from './calendar.js';
// 本機出勤儲存鍵；狀態物件同時記錄畫面載入及儲存生命週期。
const KEY='workpulse-attendance-v1';
export const attendanceState={month:currentMonth(),employeeId:'',date:localISODate(),rows:[],revokedRevisions:{},
  draft:null,phase:'idle',error:'',saving:false,requestId:null,expectedDays:null,canExportBatch:false,canExportExcel:false,
  adminConfig:null,configSaving:false,configRequest:null,dirty:false,draftStored:true,schedule:{days:{},revision:0},scheduleDirty:false,scheduleSaving:false,scheduleRequest:null,confirmedSchedule:{days:{},revision:0}};
// 依日期與既有出勤建立可編輯草稿；沒有既有紀錄時使用預設日別。
export function newAttendanceDraft(date=attendanceState.date,source=null){
 return {date,employeeId:attendanceState.employeeId,dayType:source?.dayType||attendancePlannedDay(date),
   startTime:normalizeAttendanceTime(source?.startTime),endTime:normalizeAttendanceTime(source?.endTime),breakMinutes:source?.breakMinutes||0,breakManual:source?.breakManual??!!source?.revision,
   leaveType:source?.leaveType||'none',leaveMinutes:source?.leaveMinutes||0,
   notes:source?.notes||'',revision:source?.revision||0};
}
// 讀取本機出勤，清除舊版曾儲存的薪資相關欄位；讀取失敗回傳空陣列。
function localRows(){
 try{
  const saved=localStorage.getItem(KEY)||'[]',rows=JSON.parse(saved);
  if(!Array.isArray(rows))return [];
  // 升級舊本機紀錄時移除薪資及加班費計算值，不持久化薪資。
  const clean=rows.map(({overtimePay,monthlyWage,...row})=>row);
  if(JSON.stringify(clean)!==saved)localStorage.setItem(KEY,JSON.stringify(clean));
  return clean;
 }catch{return [];}
}
/** 讀取跨月匿名展示出勤，不回傳薪資。 */
// 依人員與日期區間讀取匿名本機出勤；不回傳薪資資料。
export function readLocalAttendanceRange(employeeId,startDate,endDate){
 return localRows().filter(r=>!r.revoked&&r.employeeId===employeeId&&r.date>=startDate&&r.date<=endDate)
  .map(({overtimePay,monthlyWage,...r})=>r);
}
// 切換日期後重新建立草稿，雲端模式才嘗試還原未提交暫存。
export function attendanceSelectDate(date){
 attendanceState.date=date;
 attendanceState.draft=newAttendanceDraft(date,attendanceState.rows.find(r=>r.date===date));
 if(attendanceState.revokedRevisions?.[date])attendanceState.draft.revision=attendanceState.revokedRevisions[date];
 attendanceState.requestId=null;attendanceState.dirty=false;attendanceState.draftStored=true;
 if(cloudEnabled()){const saved=readAttendanceDraft(attendanceState.employeeId,date);if(saved){attendanceState.draft=saved;attendanceState.dirty=true;}}
}
// 捨棄未提交草稿，再以目前日期的既有紀錄重建。
export function discardAttendanceDraft(){const a=attendanceState;clearAttendanceDraft(a.employeeId,a.date);attendanceSelectDate(a.date);}
// 載入序號只接受最後一次請求的回應，避免切換月份或人員後遭舊回應覆蓋。
let attendanceLoadSequence=0,attendanceReadyScope=null;
// 僅當前已驗證階段的短時快照；重登及切換身分必須失效。
export function invalidateAttendanceRead(){
 attendanceLoadSequence++;attendanceReadyScope=null;
 Object.assign(attendanceState,{phase:'idle',rows:[],revokedRevisions:{},draft:null,dirty:false,canExportExcel:false,canExportBatch:false});
}
export function reuseAttendanceRead(month,employeeId,now=Date.now()){
 const a=attendanceState,s=attendanceReadyScope;
 return a.phase==='ready'&&a.draft?.date===a.date&&a.month===month&&a.employeeId===employeeId&&s?.month===month&&s.employeeId===employeeId&&(a.dirty||now-s.at<30000);
}
/** 僅套用最後一次載入回應，避免前一月份或人員的慢速回應覆蓋新選擇。 */
// 驗證月份與人員，依環境讀取雲端或本機資料，成功後同步草稿與畫面狀態。
export async function loadAttendance(people,admin=false,month=attendanceState.month,employeeId=attendanceState.employeeId,prepared=null){
 const seq=++attendanceLoadSequence;attendanceReadyScope=null;
 attendanceState.canExportBatch=false;attendanceState.canExportExcel=false;
 month=String(month||'').trim();
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)){attendanceState.phase='error';attendanceState.error='月份格式錯誤，請重新選擇有效月份';return false;}
 if(!people?.length){
  attendanceState.month=month;attendanceState.phase='ready';
  attendanceState.employeeId='';attendanceState.rows=[];attendanceState.revokedRevisions={};
  attendanceState.expectedDays=null;attendanceState.adminConfig=null;attendanceState.schedule={days:{},revision:0};attendanceState.confirmedSchedule={days:{},revision:0};attendanceState.scheduleDirty=false;
  attendanceState.draft=null;attendanceState.error='';
  return true;
 }
 if(!people.some(p=>p.id===employeeId))employeeId=people[0].id;
 attendanceState.month=month;
 attendanceState.employeeId=employeeId;
 attendanceState.phase='loading';attendanceState.error='';
 try{
  let rows,revokedRevisions={},expectedDays=null,adminConfig=null,schedule={days:{},revision:0};
  // 雲端資料透過受控 API 讀取；本機僅使用本機儲存紀錄。
  if(cloudEnabled()){
   let data;try{data=prepared?.month===month&&prepared.employeeId===employeeId&&Array.isArray(prepared.rows)&&prepared.rows.every(row=>row.employeeId===employeeId&&String(row.date).startsWith(month+'-'))?prepared:await cloudCall('wpAttendanceLoad',{month,employeeId,actualOnly:true});}catch(e){throw Error('出勤月份 '+month+'：'+e.message);}
   if(seq!==attendanceLoadSequence)return false;
   rows=Array.isArray(data.rows)?data.rows:[];
   revokedRevisions=Object.fromEntries(Object.entries(data.revokedRevisions||{}).filter(([date,revision])=>date.startsWith(month+'-')&&Number.isSafeInteger(revision)&&revision>0));
   attendanceState.canExportBatch=data.canExportBatch===true;attendanceState.canExportExcel=data.canExportExcel===true;
   // 現行以實際出勤為主，不套用舊排班設定。
  }else{
   const records=localRows().filter(r=>r.employeeId===employeeId&&r.date.startsWith(month));
   rows=records.filter(r=>!r.revoked);revokedRevisions=Object.fromEntries(records.filter(r=>r.revoked).map(r=>[r.date,r.revision]));
   attendanceState.canExportBatch=true;attendanceState.canExportExcel=true;
  }
  // 回應仍屬目前請求才寫入畫面狀態，並選擇該月可用日期。
  if(seq!==attendanceLoadSequence)return false;
  attendanceState.rows=rows;attendanceState.revokedRevisions=revokedRevisions;
  attendanceState.expectedDays=expectedDays;
  attendanceState.adminConfig=adminConfig;
  attendanceState.schedule=schedule;attendanceState.confirmedSchedule=schedule;attendanceState.scheduleDirty=false;attendanceState.scheduleRequest=null;
  const requested=attendanceState.date.startsWith(month)?attendanceState.date:month+'-01';
  attendanceSelectDate(requested);
  attendanceState.phase='ready';attendanceReadyScope={month,employeeId,at:Date.now()};
  return true;
 }catch(error){
  if(seq!==attendanceLoadSequence)return false;
  attendanceState.phase='error';
  attendanceState.error=error?.message||'讀取出勤資料失敗';
  return false;
 }
}
// 僅接受已知可編輯欄位；更改上下班時間時重新計算預設午休。
export function updateAttendance(field,value){
 const a=attendanceState;
 if(a.saving||!a.draft||!['dayType','startTime','endTime','breakMinutes','leaveType','leaveMinutes','notes'].includes(field))return;
 const changed=a.draft[field]!==value;
 a.draft[field]=['breakMinutes','leaveMinutes'].includes(field)?Number(value):value;
 if(field==='breakMinutes')a.draft.breakManual=true;
 if(changed&&!a.draft.breakManual&&(field==='startTime'||field==='endTime'))a.draft.breakMinutes=automaticLunch(a.draft.startTime,a.draft.endTime);
 if(field==='leaveType'&&value==='none')a.draft.leaveMinutes=0;
 a.requestId=null;a.dirty=true;
 if(cloudEnabled())a.draftStored=saveAttendanceDraft(a.draft);
}
// 提交前驗證草稿及人員；同一請求保留識別碼，雲端確認後才更新畫面。
export function clearAttendanceTimes(){
 const a=attendanceState;if(a.saving||!a.draft)return false;
 for(const [key,value] of Object.entries({startTime:'',endTime:'',breakMinutes:0}))updateAttendance(key,value);
 a.draft.breakManual=false;if(cloudEnabled())a.draftStored=saveAttendanceDraft(a.draft);return true;
}
export async function submitAttendance(revoke=false,longWorkConfirmed=false){
 const a=attendanceState;
 if(offlineVaultStatus().busy||a.saving||a.phase!=='ready'||!a.draft)throw Error('出勤表尚未準備完成');
 const existingRow=a.rows.find(r=>r.date===a.date);
 if(revoke&&(!existingRow||existingRow.revision!==a.draft.revision))throw Error('請重新讀取有效出勤紀錄後再撤銷');
 const {breakManual,...data}=revoke?{date:a.date}:validateAttendanceSubmission({...a.draft,...(longWorkConfirmed?{longWorkConfirmed:true}:{})});
 if(!a.employeeId)throw Error('請先選擇人員');
 a.saving=true;a.requestId=a.requestId||uid();
 try{
  // 攜帶既有版本與請求 ID，讓儲存端可檢查版本及重送。
  const request={...data,...(revoke?{action:'revoke'}:{}),employeeId:a.employeeId,expectedRevision:a.draft.revision||0,requestId:a.requestId};
  let result;
  if(cloudEnabled()){a.draftStored=saveAttendanceDraft(a.draft);result=await fieldSave('wpAttendanceSave',request);}
  else{
   // 本機儲存：依人員及日期更新或新增一筆紀錄，與正式雲端無關。
   const existing=localRows();
   const prior=existing.find(r=>r.date===data.date&&r.employeeId===a.employeeId);
   if((prior?.revision||0)!==request.expectedRevision)throw Error('CONFLICT:出勤紀錄已被更新');
   const item={...request,...(revoke?{revoked:true}:{}),id:prior?.id||uid(),
     revision:request.expectedRevision+1,updatedAt:new Date().toISOString()};
   const index=existing.findIndex(r=>r.date===data.date&&r.employeeId===a.employeeId);
   if(index>=0)existing[index]=item;else existing.push(item);
   localStorage.setItem(KEY,JSON.stringify(existing));
   result={ok:true,row:item};
  }
  if(!result?.ok||!result.row||(result.row.revoked===true)!==revoke)throw Error('雲端尚未確認儲存結果');
  // 避免儲存回應覆蓋使用者已切換的日期或人員。
  const sameDraft=a.employeeId===request.employeeId&&a.date===request.date&&a.requestId===request.requestId;
  if(cloudEnabled()&&sameDraft){clearAttendanceDraft(request.employeeId,request.date);await flushOfflineVault();}
  if(a.employeeId!==request.employeeId||a.month!==request.date.slice(0,7))return result;
  const index=a.rows.findIndex(r=>r.date===result.row.date);
  if(revoke){if(index>=0)a.rows.splice(index,1);a.revokedRevisions[result.row.date]=result.row.revision;}
  else{delete a.revokedRevisions[result.row.date];if(index>=0)a.rows[index]=result.row;else a.rows.push(result.row);}
  a.rows.sort((x,y)=>x.date.localeCompare(y.date));
  if(sameDraft){a.requestId=null;a.dirty=false;a.draftStored=true;a.draft=newAttendanceDraft(result.row.date,revoke?null:result.row);a.draft.revision=result.row.revision;}
  return result;
 }finally{a.saving=false;}
}
// 更新管理員設定草稿，變更後清除原請求識別碼。
export function updateAttendanceConfig(field,value){
 const a=attendanceState;
 if(!a.adminConfig)return;
 if(field==='expectedDays'){
   a.adminConfig.expectedDays=value===''?null:Number(value);
   a.configRequest=null;
 }
}
// 只有雲端私人管理員設定可進入此儲存流程。
export async function saveAttendanceConfig(){
 const a=attendanceState;
 if(!cloudEnabled()||!a.adminConfig||a.configSaving)throw Error('僅能在私人管理員網站設定');
 a.configSaving=true;a.configRequest=a.configRequest||uid();
 try{
  const result=await cloudCall('wpOwnerSaveAttendanceConfig',{
    employeeId:a.employeeId,month:a.month,
    expectedDays:a.adminConfig.expectedDays,expectedRevision:a.adminConfig.revision||0,
    requestId:a.configRequest
  });
  if(!result?.ok)throw Error('設定未儲存');
  a.adminConfig=result.config;a.configRequest=null;a.expectedDays=result.config.expectedDays;
  return result;
 }finally{a.configSaving=false;}
}

export function copyPreviousAttendance(){
 const a=attendanceState;if(a.saving||!a.draft)return false;
 const times=previousAttendanceTimes(a.rows,a.date,a.employeeId);if(!times)return false;
 for(const [field,value] of Object.entries(times))if(field!=='breakMinutes')updateAttendance(field,value);
 return true;
}
export function updateAttendanceSchedule(date,day){
 const a=attendanceState;
 if(!a.adminConfig||a.scheduleSaving||!attendanceMonthDates(a.month).includes(date))return false;
 if(day!==''&&!Object.hasOwn(DAY_TYPES,day))return false;
 const days={...a.schedule.days};if(day==='')delete days[date];else days[date]=day;
 a.schedule={...a.schedule,days};a.scheduleDirty=true;a.scheduleRequest=null;return true;
}
export async function saveAttendanceSchedule(){
 const a=attendanceState;
 if(!cloudEnabled()||!a.adminConfig||a.scheduleSaving)throw Error('僅私人管理員可儲存班表');
 a.scheduleSaving=true;a.scheduleRequest=a.scheduleRequest||uid();
 const employeeId=a.employeeId,month=a.month,requestId=a.scheduleRequest;
 try{
  const result=await cloudCall('wpOwnerSaveAttendanceSchedule',{employeeId,month,requestId,expectedRevision:a.schedule.revision,days:a.schedule.days});
  if(!result?.ok||!result.schedule)throw Error('班表未確認儲存');
  if(a.employeeId===employeeId&&a.month===month&&a.scheduleRequest===requestId){a.schedule=result.schedule;a.confirmedSchedule=result.schedule;a.scheduleDirty=false;a.scheduleRequest=null;}
  return result;
 }finally{a.scheduleSaving=false;}
}
