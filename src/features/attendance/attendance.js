/** WorkPulse v0.9 出勤計算：原設計採一般每日 8 小時／每週 40 小時情境。
 * 加班費僅依臨時輸入月薪除以 240 做本機估算，不持久化薪資。
 * 不推斷公司排班、假日調移或變形工時；正式薪資仍需人工核算。
 */
// 出勤日別與請假種類，供表單及驗證共同使用。
export const DAY_TYPES={workday:'一般工作日',rest:'休息日',holiday:'國定假日／特休出勤',weekly:'例假日（須人工核算）'};
export const LEAVE_TYPES={none:'無',annual:'特別休假',personal:'事假',sick:'病假',official:'公假',menstrual:'生理假',compensatory:'補休',marriage:'婚假',bereavement:'喪假',maternity:'產假',prenatal:'產檢假',paternity:'陪產檢及陪產假',familyCare:'家庭照顧假',occupational:'公傷病假',pregnancyRest:'安胎休養',parental:'育嬰相關（需人工核對）',other:'其他'};
// 工時及新台幣格式化工具。
export const HOUR_FORMAT=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
export const TWD_FORMAT=new Intl.NumberFormat('zh-TW',{style:'currency',currency:'TWD',maximumFractionDigits:2});
const hour=mins=>Math.round(mins/60*100)/100;
// 舊試算表可能輸出 H:mm。合法時間統一為 HH:mm，非法資料保留供核對。
export function normalizeAttendanceTime(value){
 const s=String(value??'').trim(),m=/^(\d{1,2}):([0-5]\d)$/.exec(s);
 return m&&Number(m[1])<24?m[1].padStart(2,'0')+':'+m[2]:s;
}
export function attendanceClockMinutes(value){
 const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(normalizeAttendanceTime(value));
 return m?Number(m[1])*60+Number(m[2]):null;
}
// 計算扣除休息的分鐘數，允許跨午夜；時間格式或休息不合理即拒絕。
export function minutesBetween(start,end,breakMinutes=0){
 if(!start&&!end)return 0;
 const first=attendanceClockMinutes(start),last=attendanceClockMinutes(end);
 if(first===null||last===null)throw Error('上班、下班時間必須完整填寫');
 const span=(last<=first?last+1440:last)-first;
 const pause=Number(breakMinutes);
 if(!Number.isInteger(pause)||pause<0||pause>span)throw Error('休息分鐘數超過上班時段');
 if(span>1440)throw Error('上班時段不可超過 24 小時');
 return span-pause;
}
// 一般工作日扣除八小時，其餘日別依原有計算規則。
export function overtimeMinutes(type,workedMinutes){
 const worked=Math.max(0,Number(workedMinutes)||0);
 return type==='workday'?Math.max(0,worked-480):worked;
}
// 依現行程式的日別級距估算加班費；薪資缺失或例假日不自行推算。
export function payEstimate(type,workedMinutes,monthlyWage){
 const work=Math.max(0,Number(workedMinutes)||0),wage=Number(monthlyWage);
 if(!work||(type==='workday'&&work<=480))return 0;
 if(type==='weekly'||work>720)return null; // 例假日涉及例外與補休，回傳空值交由人工核對。
 if(!Number.isFinite(wage)||wage<=0)return null;
 const r=wage/240,ot=Math.max(0,work-480)/60,h=work/60;
 let pay=0;
 if(type==='workday')pay=r*(Math.min(2,ot)*4/3+Math.min(2,Math.max(0,ot-2))*5/3);
 else if(type==='rest')pay=r*(Math.min(2,h)*4/3+Math.min(6,Math.max(0,h-2))*5/3+Math.max(0,h-8)*8/3);
 else if(type==='holiday')pay=r*(8+Math.min(2,ot)*4/3+Math.min(2,Math.max(0,ot-2))*5/3);
 else throw Error('未知的出勤日別');
 return Math.round((pay+Number.EPSILON)*100)/100;
}
// 儲存前驗證日別、請假、休息及工時上限，重新計算工時。
export function validateAttendanceDraft(data,{preview=false}={}){
 const day=data?.dayType||'workday';
 if(!DAY_TYPES[day])throw Error('出勤日別無效');
 const leave=data?.leaveType||'none';
 if(!LEAVE_TYPES[leave])throw Error('請假種類無效');
 const pause=Number(data.breakMinutes||0),leaveMinutes=Number(data.leaveMinutes||0);
 if(!Number.isInteger(pause)||pause<0||pause>1440)throw Error('休息分鐘數無效');
 if(!Number.isInteger(leaveMinutes)||leaveMinutes<0||leaveMinutes>480)throw Error('請假分鐘數須為 0～480');
 if(leave==='none'&&leaveMinutes!==0)throw Error('請先選擇請假種類');
 const worked=minutesBetween(data.startTime,data.endTime,pause);
 if(worked>720&&!preview&&data.longWorkConfirmed!==true)throw Error('單日實際工時超過 12 小時，請確認實際工時後儲存');
 return {...data,startTime:normalizeAttendanceTime(data.startTime),endTime:normalizeAttendanceTime(data.endTime),dayType:day,leaveType:leave,breakMinutes:pause,leaveMinutes,workedMinutes:worked,
   overtimeMinutes:overtimeMinutes(day,worked)};
}
// 正式提交與試算分離：空白或未完成工時只保留草稿，不建立待同步請求。
export function validateAttendanceSubmission(data,options){
 const result=validateAttendanceDraft(data,options);
 if(!result.workedMinutes&&!result.leaveMinutes)throw Error(result.dayType==='workday'?'請填寫完整工作時間或有效請假；空白不會正式儲存。':'此日無工作或請假時不必登記；若已登記，請使用撤銷。');
 return result;
}
// UTC 日期轉星期，避免跨時區日期偏移。
export function weekdayLabel(date){
 const d=new Date(date+'T00:00:00Z');
 if(Number.isNaN(d.getTime()))return '—';
 return '日一二三四五六'[d.getUTCDay()];
}
// 計算月份週一至週五數量，僅作預估工作天數。
export function weekdayCount(month){
 const [year,m]=month.split('-').map(Number),days=new Date(Date.UTC(year,m,0)).getUTCDate();
 let count=0;
 for(let i=1;i<=days;i++){const day=new Date(Date.UTC(year,m-1,i)).getUTCDay();if(day>=1&&day<=5)count++;}
 return count;
}
// 依月份加總工作、加班、請假、出勤天數及臨時薪資估算。
export function attendanceSummary(rows,month,expectedDays,temporaryMonthlyWage=null){
 const current=rows.filter(r=>r.date?.startsWith(month));
 const worked=current.reduce((s,r)=>s+(Number(r.workedMinutes)||0),0);
 const overtime=current.reduce((s,r)=>s+(Number(r.overtimeMinutes)||0),0);
 const leave=current.reduce((s,r)=>s+(Number(r.leaveMinutes)||0),0);
 const actualWorkedDays=current.filter(r=>Number(r.workedMinutes)>0).length;
 // 僅依目前輸入月薪重算，不使用曾儲存的出勤薪資。
 const pays=current.map(row=>payEstimate(row.dayType||'workday',row.workedMinutes,temporaryMonthlyWage));
 const totalPay=pays.some(value=>value===null)?null:Math.round(pays.reduce((sum,value)=>sum+value,0)*100)/100;
 const expected=Number.isInteger(Number(expectedDays))&&expectedDays!==null&&expectedDays!==undefined?Number(expectedDays):weekdayCount(month);
 return {workedMinutes:worked,overtimeMinutes:overtime,leaveMinutes:leave,leaveDays:leave/480,
   workedDays:actualWorkedDays,expectedDays:expected,expectedIsEstimate:expectedDays==null,totalPay};
}
// 將分鐘換算為可閱讀的小時字串。
export const hoursLabel=mins=>HOUR_FORMAT.format(hour(mins))+' 小時';

// 新增或修改完整班別的公司預設午休；較短班別不自動推定一小時午休。
export function automaticLunch(start,end){if(!start||!end||start===end)return 0;try{return minutesBetween(start,end,0)>=540?60:0;}catch{return 0;}}


// 正常班參考；只在使用者明確選擇「早到未工作」時更正起點。
// 保留抵達時間於備註，不從實際勞務時數自動扣除。
export const STANDARD_WORK_START='08:30';
export function isEarlyWorkday(d){
 return d?.dayType==='workday'&&attendanceClockMinutes(d.startTime)!==null&&attendanceClockMinutes(d.startTime)<attendanceClockMinutes(STANDARD_WORK_START);
}
export function excludeNonWorkingArrival(d){
 if(!isEarlyWorkday(d)||attendanceClockMinutes(d.endTime)===null||attendanceClockMinutes(d.endTime)<=attendanceClockMinutes(STANDARD_WORK_START))throw Error('請確認實際開始工作與下班時間');
 const note='早到 '+d.startTime+'（未工作），'+STANDARD_WORK_START+' 開始工作';
 const notes=[d.notes,note].filter(Boolean).join('\n');
 if(notes.length>1000)throw Error('備註空間不足，請先整理備註');
 const corrected={...d,startTime:STANDARD_WORK_START,notes};
 validateAttendanceDraft(corrected);
 return corrected;
}
