import {DAY_TYPES} from './attendance.js';
export function attendanceMonthDates(month){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month||''))return [];
 const [y,m]=month.split('-').map(Number);
 return Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));
}
export function attendancePlannedDay(date,overrides={}){
 if(Object.hasOwn(overrides,date)&&Object.hasOwn(DAY_TYPES,overrides[date]))return overrides[date];
 const day=new Date(date+'T00:00:00Z').getUTCDay();
 return day===0?'weekly':day===6?'rest':'workday';
}
export function attendanceCalendar(month,rows,overrides={},today,selectedDate='',draft=null){
 const dates=attendanceMonthDates(month),byDate=new Map(rows.map(r=>[r.date,r]));
 return dates.map(date=>{
  const planned=attendancePlannedDay(date,overrides),row=byDate.get(date),future=date>today;
  const missing=!row&&!future&&date<today&&planned==='workday';
  const issues=[];
  if(row){
   const worked=Number(row.workedMinutes)||0,leave=Number(row.leaveMinutes)||0;
   if(row.dayType!==planned)issues.push('出勤日別與班表不同');
   if(Boolean(row.startTime)!==Boolean(row.endTime)||(!worked&&!leave))issues.push('紀錄不完整');
   if(worked>720||worked+leave>1440)issues.push('工時異常');
   if(planned==='workday'&&worked+leave<480)issues.push('未達八小時，請依實際班表核對');
   if(row.dayType==='weekly'&&worked>0)issues.push('例假出勤須人工核對');
  }
  if(date===selectedDate&&draft)issues.push('有未提交草稿');
  return {date,planned,row,missing,future,issues,selected:date===selectedDate,
   status:issues.length?'review':row?(Number(row.leaveMinutes)>0?'leave':'recorded'):missing?'missing':future?'future':planned==='workday'?'today':'off'};
 });
}
export function previousAttendanceTimes(rows,date,employeeId){
 const d=new Date(date+'T00:00:00Z');if(!Number.isFinite(d.getTime()))return null;
 d.setUTCDate(d.getUTCDate()-1);const previous=d.toISOString().slice(0,10);
 const row=rows.find(r=>r.date===previous&&r.employeeId===employeeId&&r.startTime&&r.endTime);
 return row?{startTime:row.startTime,endTime:row.endTime,breakMinutes:Number(row.breakMinutes)||0}:null;
}

// New attendance view is record-driven. Never infer work/absence from a weekday or legacy schedule.
export function actualAttendanceCalendar(month,rows,today,selectedDate='',draft=null){
 const byDate=new Map(rows.map(r=>[r.date,r]));
 return attendanceMonthDates(month).map(date=>{
  const row=byDate.get(date),future=date>today,missing=!row&&date<today,issues=[];
  if(row){
   const worked=Number(row.workedMinutes)||0,leave=Number(row.leaveMinutes)||0;
   if(Boolean(row.startTime)!==Boolean(row.endTime))issues.push('紀錄不完整');
   if(worked<0||worked>720||leave<0||worked+leave>1440)issues.push('工時異常');
   if(row.dayType==='weekly'&&worked>0)issues.push('例假出勤須人工核對');
  }
  if(date===selectedDate&&draft)issues.push('有未提交草稿');
  return {date,planned:row?.dayType||'',row,missing,future,issues,selected:date===selectedDate,holiday:attendanceHolidayReference(date),annualMarker:attendanceAnnualMarker(row),
   status:issues.length?'review':row?(Number(row.leaveMinutes)>0?'leave':Number(row.workedMinutes)>0?'recorded':'off'):missing?'missing':future?'future':'today'};
 });
}

// Government-office calendar reference only. Payroll HTML may use it for a provisional standard schedule, confirmed explicitly. Never changes actual records or leave approval.
// DGPA 2025-06-13 / 2026-05-21 published calendars and consecutive holiday appendices.
export const HOLIDAY_REFERENCE_VERSION='DGPA-2026-2027-v1';
const holidayReferencePeriods=[
 ['2026-01-01','2026-01-01','single','元旦'],
 ['2026-02-14','2026-02-22','spring','春節'],
 ['2026-02-27','2026-03-01','long','和平紀念日'],
 ['2026-04-03','2026-04-06','long','兒童／清明'],
 ['2026-05-01','2026-05-03','long','勞動節'],
 ['2026-06-19','2026-06-21','long','端午節'],
 ['2026-09-25','2026-09-28','long','中秋／教師節'],
 ['2026-10-09','2026-10-11','long','國慶日'],
 ['2026-10-24','2026-10-26','long','臺灣光復紀念日'],
 ['2026-12-25','2026-12-27','long','行憲紀念日'],
 ['2027-01-01','2027-01-03','long','元旦'],
 ['2027-02-04','2027-02-10','spring','春節'],
 ['2027-02-27','2027-03-01','long','和平紀念日'],
 ['2027-04-03','2027-04-06','long','兒童／清明'],
 ['2027-04-30','2027-05-02','long','勞動節'],
 ['2027-06-09','2027-06-09','single','端午節'],
 ['2027-09-15','2027-09-15','single','中秋節'],
 ['2027-09-28','2027-09-28','single','教師節'],
 ['2027-10-09','2027-10-11','long','國慶日'],
 ['2027-10-23','2027-10-25','long','臺灣光復紀念日'],
 ['2027-12-24','2027-12-26','long','行憲紀念日'],
 ['2027-12-31','2028-01-02','long','元旦']
];
const holidayReferenceSpecific={
 '2026-02-15':'小年夜','2026-02-16':'除夕','2026-02-17':'初一','2026-02-18':'初二','2026-02-19':'初三','2026-02-20':'春節補假',
 '2026-02-27':'和平紀念日補假','2026-04-03':'兒童節補假','2026-04-04':'兒童節','2026-04-05':'清明節','2026-04-06':'清明節補假',
 '2026-09-25':'中秋節','2026-09-28':'教師節','2026-10-09':'國慶日補假','2026-10-26':'光復紀念日補假',
 '2027-02-04':'小年夜','2027-02-05':'除夕','2027-02-06':'初一','2027-02-07':'初二','2027-02-08':'初三','2027-02-09':'春節補假','2027-02-10':'春節補假',
 '2027-03-01':'和平紀念日補假','2027-04-04':'兒童節','2027-04-05':'清明節','2027-04-06':'兒童節補假','2027-04-30':'勞動節補假',
 '2027-10-11':'國慶日補假','2027-12-24':'行憲紀念日補假','2027-12-31':'元旦補假'
};
export function attendanceHolidayCoverage(month){
 return /^202[67]-(0[1-9]|1[0-2])$/.test(month||'')?'published':month==='2028-01'?'partial':'unavailable';
}
export function attendanceHolidayReference(date){
 const period=holidayReferencePeriods.find(([start,end])=>date>=start&&date<=end);
 if(!period||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return null;
 const [start,end,kind,name]=period;
 return {kind,label:holidayReferenceSpecific[date]||name+(kind==='long'||kind==='spring'?'連假':''),name,start,end,version:HOLIDAY_REFERENCE_VERSION};
}
export function attendanceAnnualMarker(row){
 return row?.leaveType==='annual'&&Number(row.leaveMinutes)>0?'已登記特休':'';
}
