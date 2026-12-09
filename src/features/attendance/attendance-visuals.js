// Presentation helpers only; never infer a work schedule.
export function adjacentAttendanceMonth(month,step){
 if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||![-1,1].includes(step))return '';
 const [year,m]=month.split('-').map(Number);
 if(year<1)return '';
 const index=year*12+m-1+step,y=Math.floor(index/12),n=index%12+1;
 return y>=1&&y<=9999?String(y).padStart(4,'0')+'-'+String(n).padStart(2,'0'):'';
}
const RECORDED_DAY_LABELS=Object.freeze({workday:'工作日',rest:'休息日',holiday:'假日出勤日別',weekly:'例假日'});
export function recordedDayMarker(row){
 const key=row?.dayType;
 return Object.hasOwn(RECORDED_DAY_LABELS,key)?{kind:key,label:RECORDED_DAY_LABELS[key]}:null;
}
