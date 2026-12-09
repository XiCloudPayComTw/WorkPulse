import {adjacentAttendanceMonth,recordedDayMarker} from '../src/features/attendance/attendance-visuals.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {attendanceMonthDates,attendancePlannedDay,attendanceCalendar,actualAttendanceCalendar,previousAttendanceTimes,attendanceHolidayCoverage,attendanceHolidayReference,attendanceAnnualMarker} from '../src/features/attendance/calendar.js';
test('calendar handles leap years and invalid months',()=>{
 assert.equal(attendanceMonthDates('2024-02').length,29);assert.equal(attendanceMonthDates('2025-02').length,28);assert.deepEqual(attendanceMonthDates('2026-13'),[]);
});
test('calendar uses explicit schedule and does not classify today or future as missing',()=>{
 const days=attendanceCalendar('2026-11',[],{'2026-11-23':'holiday','2026-11-22':'workday'},'2026-11-24');
 const find=d=>days.find(x=>x.date===d);
 assert.equal(find('2026-11-22').missing,true);assert.equal(find('2026-11-23').missing,false);
 assert.equal(find('2026-11-24').missing,false);assert.equal(find('2026-11-25').missing,false);
 assert.equal(attendancePlannedDay('2026-11-21'),'rest');
});
test('calendar flags actual vs planned mismatch without changing recorded day',()=>{
 const row={date:'2026-11-23',dayType:'weekly',workedMinutes:300,leaveMinutes:0,startTime:'08:00',endTime:'13:00'};
 const day=attendanceCalendar('2026-11',[row],{},'2026-11-26').find(x=>x.date===row.date);
 assert.equal(day.status,'review');assert.equal(day.row.dayType,'weekly');assert.equal(day.issues.length,3);
});
test('copy uses exact preceding day, same employee, and only time fields',()=>{
 const rows=[{employeeId:'a',date:'2026-11-25',startTime:'08:00',endTime:'17:00',breakMinutes:60,notes:'secret',dayType:'rest'}];
 assert.deepEqual(previousAttendanceTimes(rows,'2026-11-26','a'),{startTime:'08:00',endTime:'17:00',breakMinutes:60});
 assert.equal(previousAttendanceTimes(rows,'2026-11-26','b'),null);assert.equal(previousAttendanceTimes(rows,'2026-11-27','a'),null);
});

test('record-driven calendar does not infer absence or compare schedules; zero-hour recorded rest is valid',()=>{
 const rows=[{date:'2026-12-01',dayType:'rest',workedMinutes:120,leaveMinutes:0,startTime:'09:00',endTime:'11:00'},{date:'2026-12-02',dayType:'rest',workedMinutes:0,leaveMinutes:0,startTime:'',endTime:''}];
 const days=actualAttendanceCalendar('2026-12',rows,'2026-12-05');
 assert.equal(days[0].status,'recorded');assert.deepEqual(days[0].issues,[]);
 assert.equal(days[1].status,'off');assert.equal(days[2].status,'missing');assert.equal(days[2].planned,'');
 assert.equal(days[4].status,'today');assert.equal(days[5].status,'future');
});

test('government reference calendars include official spring breaks, cross-month, single holidays and cross-year carryover',()=>{
 for(const [date,kind] of [['2026-02-14','spring'],['2026-02-22','spring'],['2026-03-01','long'],['2026-09-28','long'],['2026-01-01','single'],['2027-02-04','spring'],['2027-02-10','spring'],['2027-04-30','long'],['2027-05-02','long'],['2027-06-09','single'],['2027-09-15','single'],['2027-09-28','single'],['2027-12-31','long'],['2028-01-02','long']])assert.equal(attendanceHolidayReference(date).kind,kind);
 assert.equal(attendanceHolidayReference('2027-02-09').label,'春節補假');
 assert.equal(attendanceHolidayReference('2027-02-11'),null);
 assert.equal(attendanceHolidayReference('2028-02-01'),null);
 assert.equal(attendanceHolidayCoverage('2027-12'),'published');
 assert.equal(attendanceHolidayCoverage('2028-01'),'partial');
 assert.equal(attendanceHolidayCoverage('2028-02'),'unavailable');
});
test('holiday labels and recorded annual leave coexist without overriding actual day or draft and review states',()=>{
 const row={date:'2027-02-04',dayType:'workday',leaveType:'annual',leaveMinutes:480,workedMinutes:0};
 const days=actualAttendanceCalendar('2027-02',[row],'2027-02-12',row.date,{leaveType:'none'});
 const day=days.find(d=>d.date===row.date);
 assert.equal(day.holiday.kind,'spring');assert.equal(day.annualMarker,'已登記特休');
 assert.equal(day.planned,'workday');assert.equal(day.row,row);assert.equal(day.status,'review');
 const missing=days.find(d=>d.date==='2027-02-05');assert.equal(missing.status,'missing');assert.equal(missing.planned,'');assert.equal(missing.holiday.kind,'spring');
 assert.equal(attendanceAnnualMarker({leaveType:'annual',leaveMinutes:0}),'');
 assert.equal(attendanceAnnualMarker({leaveType:'sick',leaveMinutes:480}),'');
});

test('attendance UI month stepping crosses years and recorded labels do not infer schedules',()=>{
 assert.equal(adjacentAttendanceMonth('2026-12',1),'2027-01');
 assert.equal(adjacentAttendanceMonth('2027-01',-1),'2026-12');
 assert.equal(adjacentAttendanceMonth('0001-01',-1),'');
 assert.equal(adjacentAttendanceMonth('0000-12',1),'');
 assert.equal(adjacentAttendanceMonth('9999-12',1),'');
 assert.equal(adjacentAttendanceMonth('2026-13',1),'');
 assert.equal(adjacentAttendanceMonth('2026-02',2),'');
 assert.equal(recordedDayMarker(null),null);
 assert.equal(recordedDayMarker({dayType:'unknown'}),null);
 assert.deepEqual(recordedDayMarker({dayType:'weekly'}),{kind:'weekly',label:'例假日'});
 const day=actualAttendanceCalendar('2027-02',[],'2027-02-12').find(x=>x.date==='2027-02-04');
 assert.equal(day.holiday.kind,'spring');assert.equal(recordedDayMarker(day.row),null);assert.equal(day.status,'missing');
});
