// Independent candidate page. No wages, export, settings or formal app state.
import {DAY_TYPES,LEAVE_TYPES,validateAttendanceDraft,hoursLabel,attendanceSummary} from '../../src/features/attendance/attendance.js';
import {createFixedAttendanceTransport,createFixedAttendanceRecovery,createFixedScheduleRecovery} from './fixed-attendance-transport.mjs';
import {prepareFixedPayroll} from './fixed-payroll.mjs';
import {createPayrollXlsx} from '../../src/features/payroll/payroll-xlsx.js';
import {download} from '../../src/shared/utils.js';
const $=id=>document.getElementById(id),scope=document.body.dataset.scope,owner=document.body.dataset.owner==='true';
const fields=['dayType','startTime','endTime','breakMinutes','leaveType','leaveMinutes','notes'];
const credentialKey='workpulse:fixed-role-lab:device:v1:'+scope;
let transport,recovery,scheduleRecovery,cap,data=null,target='',date='',revision=0,busy=false,dirty=false,epoch=0;
const message=s=>{$('status').textContent=s;};
function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
for(const [id,values] of [['dayType',DAY_TYPES],['leaveType',LEAVE_TYPES]])$(id).replaceChildren(...Object.entries(values).map(([v,n])=>option(v,n)));
function clearPayroll(){ $('payroll-summary').textContent=''; }
for(const [v,n] of Object.entries(DAY_TYPES))$('schedule-day').append(option(v,n));
function clearData(){$('schedule').hidden=true;$('schedule-info').textContent='';clearPayroll();$('payroll').hidden=true;data=null;dirty=false;revision=0;$('editor').hidden=true;$('records').replaceChildren();$('summary').textContent='';$('monthly').textContent='';$('preview').textContent='';for(const k of fields)$(k).value='';}
function clear(){clearData();cap=null;transport=null;recovery=null;scheduleRecovery=null;target='';date='';$('selection').hidden=true;$('pending').hidden=true;$('pending-content').textContent='';$('person').replaceChildren();$('mode').textContent='';}
function writable(){return !!data&&cap?.canWriteIds.includes(target);}
function currentRow(){return data?.rows.find(r=>r.date===date);}
function draft(){
 const p=Object.fromEntries(fields.map(k=>[k,['breakMinutes','leaveMinutes'].includes(k)?Number($(k).value):$(k).value]));
 return {employeeId:target,date,expectedRevision:revision,...p};
}
function render(){
 const p=recovery?.load()??null;
 $('pending').hidden=!p;$('pending-content').textContent=p?(cap?.canReadIds.includes(p.employeeId)?JSON.stringify(p,null,2):'原請求仍保留，目前無瀏覽權限，請聯絡管理員。'):'';
 $('retry').disabled=busy||!p||!cap?.canWriteIds.includes(p?.employeeId);
 $('connect').disabled=busy;$('person').disabled=busy||!!p;$('date').disabled=busy||!!p||!data;
 $('fields').disabled=busy||!!p||!writable();$('save').disabled=busy||!!p||!writable()||!dirty;
 const canExport=!!cap?.exportEnabled&&cap.canExportIds.includes(target);
 $('payroll').hidden=!data||(!cap?.canCalculate&&!canExport);$('payroll-review').hidden=!cap?.canCalculate;$('payroll-review').disabled=busy||!!p||!data||!cap?.canCalculate;$('payroll-export').hidden=!canExport;$('payroll-export').disabled=busy||!!p||!data||!canExport;
 const pendingSchedule=scheduleRecovery?.load()??null;
 $('schedule').hidden=!owner||!data||!cap?.scheduleEnabled;
 $('schedule-day').disabled=busy||!!pendingSchedule||!!p||dirty;$('schedule-save').disabled=busy||!!pendingSchedule||!!p||dirty||!data||!cap?.scheduleEnabled;
 $('schedule-retry').hidden=!pendingSchedule;$('schedule-retry').disabled=busy||!cap?.scheduleEnabled||!cap.canReadIds.includes(pendingSchedule?.employeeId)||pendingSchedule?.employeeId!==target||pendingSchedule?.month!==cap?.month;
 if(pendingSchedule)$('schedule-info').textContent='原班表請求待確認，請重新核對後重送。';
 $('person').disabled=busy||!!p||!!pendingSchedule;$('date').disabled=busy||!!p||!!pendingSchedule||!data;$('fields').disabled=$('fields').disabled||!!pendingSchedule;$('save').disabled=$('save').disabled||!!pendingSchedule;
 document.body.dataset.phase=busy?'busy':p?'pending':cap?'ready':'disconnected';
}
function show(){
 const row=currentRow(),defaults={dayType:data?.schedule.days[date]||'workday',startTime:'',endTime:'',breakMinutes:0,leaveType:'none',leaveMinutes:0,notes:''};
 revision=row?.revision||0;dirty=false;$('schedule-day').value=data?.schedule.days[date]||'';$('schedule-info').textContent='班表版本 '+(data?.schedule.revision||0);
 for(const k of fields)$(k).value=row?.[k]??defaults[k];
 $('editor').hidden=!data;$('summary').textContent=row?'已確認版本 '+row.revision:'當日尚無出勤紀錄';
 const body=$('records');body.replaceChildren();
 for(const r of data?.rows||[]){const tr=document.createElement('tr');for(const v of [r.date,DAY_TYPES[r.dayType],(r.startTime||'—')+'–'+(r.endTime||'—'),hoursLabel(r.workedMinutes),hoursLabel(r.overtimeMinutes),LEAVE_TYPES[r.leaveType]+' '+hoursLabel(r.leaveMinutes)]){const td=document.createElement('td');td.textContent=v;tr.append(td);}body.append(tr);}
 if(data){const s=attendanceSummary(data.rows,cap.month,data.expectedDays);$('monthly').textContent='出勤 '+s.workedDays+' / '+s.expectedDays+' 天 · 工時 '+hoursLabel(s.workedMinutes)+' · 加班 '+hoursLabel(s.overtimeMinutes)+' · 請假 '+hoursLabel(s.leaveMinutes);}
 preview();render();
}
function preview(){try{const p=validateAttendanceDraft(draft());$('preview').textContent='工時 '+hoursLabel(p.workedMinutes)+' · 加班 '+hoursLabel(p.overtimeMinutes);}catch(e){$('preview').textContent=e.message;}}
function mayLeave(){try{return !dirty||!!recovery?.load()||confirm('目前有未儲存編輯，確定離開？');}catch{return false;}}
async function action(fn){
 if(busy)return;busy=true;
 try{render();await fn();}catch(e){message(e.message||'出勤操作未確認');}finally{busy=false;try{render();}catch{clear();message('待確認資料異常，未清除原請求，請聯絡管理員。');$('connect').disabled=false;}}
}
async function connect(){
 const e=epoch,oldTarget=target,oldDate=date;clear();
 if(!/^[A-Za-z0-9_-]{43}$/.test(scope))throw Error('隔離登入範圍不符');
 const t=createFixedAttendanceTransport(google.script.run,{owner,readCredential:()=>localStorage.getItem(credentialKey)}),s=await t.connect();
 const r=createFixedAttendanceRecovery({storage:localStorage,locks:navigator.locks,scope:s.scope,transport:t}),pending=r.load();
 const sr=owner?createFixedScheduleRecovery({storage:localStorage,locks:navigator.locks,scope:s.scope,transport:t}):null,sp=sr?.load();
 const selected=[sp?.employeeId,pending?.employeeId,oldTarget,s.employeeId,s.canReadIds[0]].find(id=>s.canReadIds.includes(id))||'';
 const result=selected?await t.read(selected):null;
 if(e!==epoch)throw Error('憑證已變更，請重新開啟頁面');
 transport=t;cap=s;recovery=r;scheduleRecovery=sr;data=result;target=selected;
 $('person').replaceChildren(...s.people.map(p=>option(p.id,p.name)));$('person').value=target;
 $('date').min=s.month+'-01';const [y,m]=s.month.split('-').map(Number);$('date').max=s.month+'-'+new Date(Date.UTC(y,m,0)).getUTCDate();
 date=[pending?.date,oldDate].find(v=>v?.startsWith(s.month+'-')&&v>=$('date').min&&v<=$('date').max)||$('date').min;$('date').value=date;
 $('mode').textContent=(s.canWriteIds.length?'有授權寫入':'僅讀取')+' · '+(s.canCalculate?'具會計本機核算資格':'無薪資試算資格')+' · 匯出依額外授權，設定未開放';
 const months=s.rangeMonths||[s.month],first=months[0],last=months.at(-1),[ry,rm]=last.split('-').map(Number);for(const k of ['payroll-start','payroll-end']){$(k).min=first+'-01';$(k).max=last+'-'+new Date(Date.UTC(ry,rm,0)).getUTCDate();} $('payroll-start').value=$('date').min;const now=new Date(),local=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');$('payroll-end').value=local<$('date').max?local:$('date').max;
 $('selection').hidden=false;show();message('已確認 '+s.month);
}
$('connect').onclick=()=>{if(mayLeave())action(connect);};
$('person').onchange=()=>{const next=$('person').value;if(!mayLeave()){$('person').value=target;return;}action(async()=>{
 const e=epoch;clearData();target=next;
 try{const r=await transport.read(next);if(e!==epoch)return;data=r;show();message('已讀取人員出勤');}catch(err){if(e===epoch)clear();throw err;}
});};
$('date').onchange=()=>{if(!mayLeave()||!$('date').validity.valid||!$('date').value){$('date').value=date;return;}date=$('date').value;show();};
for(const k of fields)$(k).addEventListener('input',()=>{dirty=true;preview();render();});
function accept(result){const r=result.row;if(r.employeeId===target&&data){data.rows=[...data.rows.filter(x=>x.date!==r.date),r].sort((a,b)=>a.date.localeCompare(b.date));date=r.date;$('date').value=date;show();}}
$('save').onclick=()=>action(async()=>{if(!writable()||!dirty||!$('date').validity.valid||fields.some(k=>!$(k).validity.valid))throw Error('出勤尚未準備完成');const e=epoch,p={...draft(),requestId:crypto.randomUUID()};validateAttendanceDraft(p);const r=await recovery.submit(p);if(e!==epoch)return;accept(r);message('已確認儲存，版本 '+r.row.revision);});
$('retry').onclick=()=>action(async()=>{const e=epoch,r=await recovery.retry();if(e!==epoch)return;accept(r);message('原請求已確認，版本 '+r.row.revision);});
addEventListener('storage',e=>{if(e.key===credentialKey){epoch++;clear();message('憑證已變更，請重新開啟頁面');}else if((e.key?.startsWith('workpulse:fixed-attendance-lab:pending:v1:')||e.key?.startsWith('workpulse:fixed-schedule-lab:pending:v1:'))&&cap&&!busy){try{render();}catch{clear();message('待確認資料異常，請聯絡管理員。');}}});
for(const k of ['payroll-start','payroll-end'])$(k).addEventListener('input',clearPayroll);
$('payroll-review').onclick=()=>action(async()=>{clearPayroll();const e=epoch,id=target;
 try{const r=await prepareFixedPayroll({transport,target:id,startDate:$('payroll-start').value,endDate:$('payroll-end').value});if(e!==epoch||id!==target)return;$('payroll-summary').textContent=r.employeeName+' · 已登記 '+r.recordedDays+' 天 · 未登記 '+r.missingDays+' 天 · 工時 '+r.workHours+' h · 加班 '+r.overtimeHours+' h · 請假 '+r.leaveHours+' h · 需人工核對 '+r.manualReviewDays+' 天';}catch(err){if(e===epoch)clear();throw err;}
});
$('payroll-export').onclick=()=>action(async()=>{clearPayroll();const e=epoch,id=target;
 try{const r=await prepareFixedPayroll({transport,target:id,startDate:$('payroll-start').value,endDate:$('payroll-end').value,purpose:'export'});if(e!==epoch||id!==target)return;
 const filename='WorkPulse-出勤-'+r.employeeName.replace(/[\\/:*?"<>|]/g,'_').slice(0,35)+'-'+r.startDate+'至'+r.endDate+'.xlsx';
 download(filename,createPayrollXlsx(r),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 $('payroll-summary').textContent='四分頁 Excel 已開始下載，薪資欄未填寫，請於本機核算。';
 }catch(err){if(e===epoch)clear();throw err;}
});
async function scheduleCommit(retry){
 const e=epoch,id=target;
 try{const days={...data.schedule.days},v=$('schedule-day').value;if(v)days[date]=v;else delete days[date];
 const result=retry?await scheduleRecovery.retry():await scheduleRecovery.submit({employeeId:id,month:cap.month,days,expectedRevision:data.schedule.revision,requestId:crypto.randomUUID()});
 if(e!==epoch||id!==target)return;data.schedule=result.schedule;show();$('schedule-info').textContent='已確認班表版本 '+result.schedule.revision;
 }catch(err){if(e===epoch){const pending=scheduleRecovery?.load();if(pending)$('schedule-info').textContent='原班表請求待確認';}throw err;}
}
$('schedule-save').onclick=()=>action(()=>scheduleCommit(false));$('schedule-retry').onclick=()=>action(()=>scheduleCommit(true));
addEventListener('beforeunload',e=>{if(dirty){try{if(recovery?.load())return;}catch{}e.preventDefault();e.returnValue='';}});
render();
