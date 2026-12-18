import {esc,download} from '../../shared/utils.js';
import {attendanceState,readLocalAttendanceRange} from '../attendance/attendance-state.js';
import {cloudEnabled,cloudCall} from '../../services/cloud.js';
import {previousCompletedMonth,payrollPeriod,buildAttendanceExportReport,parsePayrollDate} from './payroll.js';
import {createPayrollXlsx} from './payroll-xlsx.js';
import {createPayrollHtml} from './payroll-html.js';
let payrollDialog=null,payrollResult=null,payrollWorking=false,payrollOriginalFocus=null;
const payrollButton=label=>'<button type="button" class="soft-button" data-action="payroll-close">'+label+'</button>';
export function payrollClose(){
 if(!payrollDialog)return;
 payrollResult=null;payrollWorking=false;payrollDialog?.remove();payrollDialog=null;document.body.classList.remove('payroll-dialog-open');
 if(payrollOriginalFocus?.isConnected)payrollOriginalFocus.focus();payrollOriginalFocus=null;
}
function payrollAlert(message){const slot=payrollDialog?.querySelector('[data-payroll-alert]');if(slot){slot.textContent=message;slot.hidden=!message;}}
function payrollAccessAllowed(){return !!document.querySelector('.att-page .att-export-panel')&&(!cloudEnabled()||attendanceState.canExportExcel===true);}
function payrollOpen(button){
 if(!payrollAccessAllowed())return;
 const month=previousCompletedMonth(),people=[...document.querySelectorAll('.att-page [data-att-person] option')];
 if(!people.length&&button.dataset.personId===attendanceState.employeeId)people.push({value:button.dataset.personId,textContent:button.dataset.personName});
 if(!people.length)return;
 payrollClose();payrollOriginalFocus=document.activeElement;
 payrollDialog=document.createElement('div');payrollDialog.className='payroll-overlay';
 payrollDialog.innerHTML='<div class="payroll-modal soft-card" role="dialog" aria-modal="true" aria-labelledby="payroll-title">'+
 '<div class="payroll-modal-head"><div><div class="overline">ATTENDANCE EXPORT</div><h2 id="payroll-title">匯出薪資報表</h2><p>預設上一完整月份，支援自訂結算期間與發薪日。網站不輸入或計算薪資。</p></div>'+payrollButton('關閉')+'</div>'+
 '<div class="payroll-modal-fields"><label class="form-group"><span class="field-label">匯出人員</span><select class="input" data-payroll-person>'+people.map(o=>'<option value="'+esc(o.value)+'" '+(o.value===attendanceState.employeeId?'selected':'')+'>'+esc(o.textContent)+'</option>').join('')+'</select></label>'+
 '<label class="form-group"><span class="field-label">發薪日期（選填）</span><input class="input" type="date" data-payroll-pay-date></label>'+
 '<label class="form-group"><span class="field-label">結算起始日期</span><input class="input" type="date" data-payroll-start value="'+esc(month.startDate)+'"></label>'+
 '<label class="form-group"><span class="field-label">結算結束日期</span><input class="input" type="date" data-payroll-end value="'+esc(month.endDate)+'"></label></div>'+
 '<p class="small muted">每次最多 366 天。依實際出勤紀錄核對後下載。</p><p class="payroll-alert" data-payroll-alert hidden role="alert"></p>'+
 '<div class="payroll-modal-actions">'+payrollButton('取消')+'<button type="button" class="soft-button primary" data-action="payroll-confirm">查詢與核對出勤</button></div>'+
 '<div data-payroll-preview></div><p class="small muted">優先下載離線 HTML，內含薪資結算、出勤與計算明細、獨立員工通知單（截圖、列印）。Excel 為備援。薪資僅在下載的檔案填寫，核定後另存至私人位置。</p></div>';
 document.body.append(payrollDialog);document.body.classList.add('payroll-dialog-open');payrollDialog.querySelector('[data-payroll-person]')?.focus();
}
function payrollPreview(report){
 const stage=payrollDialog?.querySelector('[data-payroll-preview]');if(!stage)return;
 const notes=[];
 if(report.missingDays)notes.push('有 '+report.missingDays+' 天未登記，不推定為缺勤、休假或零工時。');
 if(report.manualReviewDays)notes.push('有 '+report.manualReviewDays+' 天紀錄異常或需人工核對，報表不自動核定這些日期的加班費。');
 if(report.isPartialMonth)notes.push('選定期間包含本月份，可能尚未結束完整薪資週期。');
 const issues=report.rows.filter(d=>d.issues?.length).map(d=>d.date+'：'+d.issues.join('；'));
 stage.innerHTML='<section class="payroll-preview"><h3>出勤核對 · '+esc(report.employeeName)+'</h3><p>'+esc(report.startDate)+' ～ '+esc(report.endDate)+(report.payDate?' · 發薪 '+esc(report.payDate):'')+'</p>'+
 '<div class="payroll-stats">'+[['已登記',report.recordedDays+' 天'],['總工時',report.workHours+' h'],['總加班',report.overtimeHours+' h'],['請假時數',report.leaveHours+' h'],['實際出勤',report.workedDays+' 天'],['需核對',report.manualReviewDays+' 天']].map(v=>'<div><span>'+v[0]+'</span><strong>'+esc(v[1])+'</strong></div>').join('')+'</div>'+
 (notes.length?'<div class="payroll-flags">'+notes.map(n=>'<p>'+esc(n)+'</p>').join('')+'</div>':'')+
 (issues.length?'<details><summary>查看待核對日期</summary><div class="att-cal-issues">'+issues.map(n=>'<p>'+esc(n)+'</p>').join('')+'</div></details>':'')+
 '<div class="payroll-modal-actions"><button type="button" class="soft-button primary" data-action="payroll-export-html">下載薪資 HTML</button><button type="button" class="soft-button" data-action="payroll-export">Excel 備援</button></div><p class="small muted">下載後可選下一位人員，沿用本次結算期間與發薪日。</p></section>';
}
function payrollInvalidate(){payrollResult=null;const stage=payrollDialog?.querySelector('[data-payroll-preview]');if(stage)stage.innerHTML='';payrollAlert('');}
async function payrollConfirm(){
 if(payrollWorking||!payrollDialog||!payrollAccessAllowed())return;
 const dialog=payrollDialog,first=dialog.querySelector('[data-payroll-start]').value,last=dialog.querySelector('[data-payroll-end]').value,payDate=dialog.querySelector('[data-payroll-pay-date]').value;
 const select=dialog.querySelector('[data-payroll-person]'),employeeId=select.value,employeeName=select.selectedOptions[0]?.textContent||employeeId;payrollInvalidate();
 try{
  payrollPeriod(first,last);if(payDate&&parsePayrollDate(payDate)<parsePayrollDate(last))throw Error('發薪日期不可早於結算結束日');
  payrollWorking=true;for(const el of dialog.querySelectorAll('input,select,button'))el.disabled=true;
  dialog.querySelector('[data-action="payroll-confirm"]').textContent='正在查詢出勤資料…';
  const answer=cloudEnabled()?await cloudCall('wpAttendanceRange',{employeeId,startDate:first,endDate:last,actualOnly:true}):{rows:readLocalAttendanceRange(employeeId,first,last)};
  if(payrollDialog!==dialog||!payrollAccessAllowed())return;if(!Array.isArray(answer?.rows))throw Error('出勤回應格式不完整');
  payrollResult=buildAttendanceExportReport({employeeId,employeeName,startDate:first,endDate:last,payDate,rows:answer.rows});
  payrollPreview(payrollResult);
 }catch(error){if(payrollDialog===dialog){payrollResult=null;payrollAlert(error.message||'出勤查詢失敗');}}
 finally{if(payrollDialog===dialog){payrollWorking=false;for(const el of dialog.querySelectorAll('input,select,button'))el.disabled=false;dialog.querySelector('[data-action="payroll-confirm"]').textContent='重新查詢與核對';}}
}
async function payrollExport(format='html'){
 if(!payrollResult||payrollWorking||!payrollAccessAllowed())return;
 const report=payrollResult,dialog=payrollDialog;
 payrollWorking=true;
 for(const el of dialog.querySelectorAll('input,select,button'))el.disabled=true;
 try{
  if(cloudEnabled()){
   const checked=await cloudCall('wpAttendanceRange',{employeeId:report.employeeId,startDate:report.startDate,endDate:report.endDate,actualOnly:true,authorizeOnly:true});
   if(checked?.authorized!==true||checked.employeeId!==report.employeeId||checked.startDate!==report.startDate||checked.endDate!==report.endDate)throw Error('薪資匯出權限未確認');
  }
  if(payrollDialog!==dialog||payrollResult!==report||!payrollAccessAllowed())return;
   const name='WorkPulse-出勤-'+report.employeeName.replace(/[\\/:*?"<>|]/g,'_').slice(0,35)+'-'+report.startDate+'至'+report.endDate;
  if(format==='html'){download(name+'.html',createPayrollHtml(report),'text/html;charset=utf-8');payrollAlert('離線 HTML 已開始下載；請在下載檔案中填寫及核定薪資，再另存可編輯 HTML。');}
  else{download(name+'.xlsx',createPayrollXlsx(report),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');payrollAlert('四分頁 Excel 備援已開始下載；請核對後手動保存。');}
 }catch(error){if(payrollDialog===dialog){payrollInvalidate();payrollAlert(error.message||'薪資匯出權限未確認');}}
 finally{if(payrollDialog===dialog){payrollWorking=false;for(const el of dialog.querySelectorAll('input,select,button'))el.disabled=false;}}
}
document.addEventListener('click',event=>{
 const node=event.target.closest('[data-action]');if(!node)return;const action=node.dataset.action;
 if(action==='payroll-start'&&node.closest('.att-page'))payrollOpen(node);
 else if(action==='payroll-close'&&node.closest('.payroll-modal')&&!payrollWorking)payrollClose();
 else if(action==='payroll-confirm'&&node.closest('.payroll-modal'))void payrollConfirm();
 else if(action==='payroll-export-html'&&node.closest('.payroll-modal'))void payrollExport('html');
 else if(action==='payroll-export'&&node.closest('.payroll-modal'))void payrollExport('xlsx');
});
document.addEventListener('pointerdown',event=>{if(event.target===payrollDialog&&!payrollWorking)payrollClose();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&payrollDialog&&!payrollWorking){event.preventDefault();payrollClose();}});
document.addEventListener('input',event=>{if(payrollDialog&&event.target.closest?.('.payroll-modal')&&event.target.matches('input,select'))payrollInvalidate();});
document.addEventListener('change',event=>{if(payrollDialog&&event.target.closest?.('.payroll-modal')&&event.target.matches('input,select'))payrollInvalidate();});
window.addEventListener('hashchange',()=>{if(location.hash.replace('#/','').replace('#','')!=='attendance')payrollClose();});
