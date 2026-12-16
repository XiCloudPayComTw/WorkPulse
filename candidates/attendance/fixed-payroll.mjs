// Local preparation for the existing Excel-only payroll flow. No wage input or storage.
import {buildAttendanceExportReport,payrollPeriod} from '../../src/features/payroll/payroll.js';
import {rangeMonths} from './fixed-attendance-transport.mjs';
export async function prepareFixedPayroll({transport,target,startDate,endDate,today=new Date(),purpose='calculate'}){
 if(!['calculate','export'].includes(purpose))throw Error('用途不符');
 const s=await transport.connect();
 if(!s.canReadIds.includes(target)||(purpose==='calculate'?!s.canCalculate:!s.exportEnabled||!s.canExportIds.includes(target)))throw Error('會計作業未授權');
 const period=payrollPeriod(startDate,endDate,today);
 const months=rangeMonths(s,period.startDate,period.endDate);if(!months)throw Error('僅允許完整配置的隔離測試月份');
 const result=purpose==='export'?await transport.exportRows(target,startDate,endDate):{rows:[]};
 if(purpose==='calculate')for(const m of months){const current=await transport.read(target,m);result.rows.push(...current.rows);}
 const fresh=await transport.connect();
 if(fresh.scope!==s.scope||fresh.month!==s.month||!fresh.canReadIds.includes(target)||(purpose==='calculate'?!fresh.canCalculate:!fresh.exportEnabled||!fresh.canExportIds.includes(target)))throw Error('會計作業授權已變更');
 const person=fresh.people.find(p=>p.id===target);if(!person)throw Error('人員未確認');
 return buildAttendanceExportReport({employeeId:target,employeeName:person.name,startDate,endDate,rows:result.rows,today});
}
