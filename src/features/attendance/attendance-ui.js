import {dailyJournalMarker,renderDailyLedger} from '../journals/daily-work.js';
import {blockingOperationMarkup} from '../../app/loading.js';
import {adjacentAttendanceMonth,recordedDayMarker} from './attendance-visuals.js';
import {confirmLeave} from '../../app/dialog.js';
import {esc,localISODate} from '../../shared/utils.js';
import {enhanceMobileSelects,syncMobileDock,mobileSkeleton,closeMobileSheet,openMobileSheet} from '../../app/mobile-workflow.js';
import {actualAttendanceCalendar,previousAttendanceTimes,attendanceHolidayCoverage} from './calendar.js';
import {cloudEnabled} from '../../services/cloud.js';
import {DAY_TYPES,LEAVE_TYPES,attendanceSummary,weekdayLabel,hoursLabel,validateAttendanceSubmission,isEarlyWorkday,excludeNonWorkingArrival,normalizeAttendanceTime} from './attendance.js';
import {attendanceState,loadAttendance,attendanceSelectDate,updateAttendance,submitAttendance,discardAttendanceDraft,copyPreviousAttendance,clearAttendanceTimes} from './attendance-state.js';
function opts(items,selected){
 return Object.entries(items).map(([key,value])=>'<option value="'+esc(key)+'" '+(selected===key?'selected':'')+'>'+esc(value)+'</option>').join('');
}
let knownPeople=[],knownAdmin=false,attendanceNotice='',dailyContext=null;
function attendanceEditorModel(){
 const a=attendanceState;
 const draft=a.draft||{date:a.date,dayType:'workday',startTime:'',endTime:'',breakMinutes:0,leaveType:'none',leaveMinutes:0,notes:''};
 let worked=0,extra=0,previewError='',longWork=false;
 try{const checked=validateAttendanceSubmission(draft,{preview:true});worked=checked.workedMinutes;extra=checked.overtimeMinutes;longWork=worked>720;}
 catch(e){previewError=e.message;}
 return {daily:!!dailyContext,draft:{...draft},weekday:weekdayLabel(draft.date),worked:hoursLabel(worked),extra:hoursLabel(extra),previewError,longWork,
  earlyArrival:isEarlyWorkday(draft),recorded:a.rows.some(r=>r.date===a.date),previous:!!previousAttendanceTimes(a.rows,a.date,a.employeeId),saving:a.saving,dirty:a.dirty,
  dirtyMessage:!cloudEnabled()?'尚未正式儲存。':a.draftStored?'尚未正式儲存；草稿已送入本機暫存流程；請查看離線狀態。':'無法暫存草稿，請勿關閉頁面。',
  dayTypes:DAY_TYPES,leaveTypes:LEAVE_TYPES,
  sheetSupported:typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function',
  openSheet:openMobileSheet};
}
export function mountAttendanceEditor(){
 const host=document.querySelector('.att-page .att-editor');
 if(!host||!window.WorkPulseReact?.mountAttendance)return false;
 return window.WorkPulseReact.mountAttendance(host,attendanceEditorModel());
}
function syncAttendanceDockStatus(){
 const a=attendanceState,status=document.querySelector('.att-page [data-att-dock-status]');
 if(status)status.textContent=a.saving?'正在儲存…':a.dirty?(!cloudEnabled()?'未正式提交 · 請儲存出勤':a.draftStored?'尚未正式提交 · 請儲存出勤':'草稿暫存受限 · 請儲存出勤'):attendanceNotice||'出勤紀錄 · 儲存後才正式提交';
 syncMobileDock();
}
function updateAttendanceField(field,value){
 const a=attendanceState;
 const normalized=field==='leaveMinutes'||field==='breakMinutes'?Number(value):value;
 if(a.draft&&Object.is(a.draft[field],normalized)&&(field!=='breakMinutes'||a.draft.breakManual))return false;
 updateAttendance(field,value);return true;
}

export function renderAttendance(people,isAdmin=false,daily=null){
 knownPeople=people||[];knownAdmin=isAdmin;dailyContext=daily;
 const a=attendanceState;
 if(!people?.length)return '<section class="soft-card card-pad-lg">尚未設定員工名單，請管理員先新增人員。</section>';
 const person=people.some(x=>x.id===a.employeeId)?a.employeeId:people[0].id;
 const monthStep=(step,label,arrow)=>'<button type="button" class="soft-button att-month-step" data-action="attendance-month-step" data-step="'+step+'" aria-label="'+label+'" '+(!adjacentAttendanceMonth(a.month,step)||a.saving||a.phase==='loading'?'disabled':'')+'><span aria-hidden="true">'+arrow+'</span></button>';
 const toolbar='<section class="soft-card card-pad-lg att-panel att-toolbar" aria-label="出勤人員與月份">'+
 '<div class="att-selectors">'+((!cloudEnabled()||isAdmin)?'<label class="form-group"><span class="field-label">人員</span><select class="input" data-att-person>'+
 people.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===person?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>':'')+
 '<div class="att-month-control"><label class="form-group"><span class="field-label">月份</span><input class="input" type="month" data-att-month value="'+esc(a.month)+'"></label><div class="att-month-arrows">'+monthStep(-1,'上一個月','‹')+monthStep(1,'下一個月','›')+'</div></div>'+
 (daily?'<div class="wp-daily-view-toggle" role="group" aria-label="日期檢視"><button class="soft-button mini" data-action="daily-view" data-value="calendar" aria-pressed="'+(daily.mode==='calendar')+'">月曆</button><button class="soft-button mini" data-action="daily-view" data-value="ledger" aria-pressed="'+(daily.mode==='ledger')+'">清單</button></div>':'')+'<button class="soft-button sm" data-action="attendance-refresh" '+(a.phase==='loading'?'disabled':'')+'>重新整理</button></div></section>';
 if(a.phase==='idle'||a.phase==='loading')return '<div class="att-page'+(daily?' wp-daily-page':'')+'">'+toolbar+mobileSkeleton('正在讀取出勤資料…')+'</div>';
 if(a.phase==='error')return '<div class="att-page'+(daily?' wp-daily-page':'')+'">'+toolbar+'<section class="soft-card card-pad-lg" role="alert">出勤資料讀取失敗：'+esc(a.error)+'<div><button type="button" class="soft-button" data-action="attendance-refresh">重新讀取出勤</button></div></section></div>';
 const days=actualAttendanceCalendar(a.month,a.rows,localISODate(),a.date,a.dirty?a.draft:null);
 const info=attendanceSummary(a.rows,a.month,null);
 const exportPanel=(!cloudEnabled()||a.canExportExcel===true)?'<section class="soft-card card-pad-lg att-panel att-export-panel"><div class="card-head"><div><h3 class="card-title">出勤紀錄 · 薪資匯出</h3><p class="card-sub">下載離線薪資 HTML，授權會計可選整批結算。薪資金額只在離線檔案中處理，另提供單人 Excel 備援。</p></div></div>'+
  '<button class="soft-button primary" type="button" data-action="payroll-start" data-person-id="'+esc(person)+'" data-person-name="'+esc(people.find(x=>x.id===person)?.name||'')+'">匯出薪資報表</button></section>':'';
 const pairs=[
 ['當月總上班時數',hoursLabel(info.workedMinutes)],
 ['當月總加班時數',hoursLabel(info.overtimeMinutes)],
 ['當月實際出勤天數',info.workedDays+' 天'],
 ['當月請假天數',Number(info.leaveDays.toFixed(2))+' 天'],
 ['當月請假時數',hoursLabel(info.leaveMinutes)]
 ];
 const metrics='<div class="att-metrics">'+pairs.map(pair=>'<div class="soft-card att-metric"><span>'+esc(pair[0])+'</span><strong>'+esc(pair[1])+'</strong></div>').join('')+'</div>';
 const editor=typeof window!=='undefined'&&window.WorkPulseReact?.mountAttendance?'<section class="soft-card card-pad-lg att-panel att-editor"></section>':renderLegacyAttendanceEditor(a);
 const calendar=renderAttendanceCalendar(days);
 const table='<section class="soft-card card-pad-lg att-panel att-record-panel"><div class="card-head"><div><h3 class="card-title">本月出勤明細</h3>'+
 '<p class="card-sub">點選日期可編輯既有紀錄。桌面使用表格，手機使用逐日卡片。</p></div><span class="tag">'+a.rows.length+' 筆</span></div>'+
 (a.rows.length?'<div class="att-scroll"><table class="att-table"><thead><tr><th>日期</th><th>星期</th><th>出勤日別</th><th>上班</th><th>下班</th><th>上班時數</th><th>加班時數</th><th>請假</th><th>備註</th><th>操作</th></tr></thead><tbody>'+
 a.rows.map(r=>'<tr><td>'+esc(r.date)+'</td><td>週'+weekdayLabel(r.date)+'</td><td>'+esc(DAY_TYPES[r.dayType]||r.dayType)+'</td>'+
 '<td>'+esc(normalizeAttendanceTime(r.startTime)||'—')+'</td><td>'+esc(normalizeAttendanceTime(r.endTime)||'—')+'</td><td>'+hoursLabel(r.workedMinutes)+'</td><td>'+hoursLabel(r.overtimeMinutes)+'</td>'+
 '<td>'+(r.leaveMinutes?esc(LEAVE_TYPES[r.leaveType]||r.leaveType)+' '+hoursLabel(r.leaveMinutes):'—')+'</td>'+
 '<td>'+(r.notes?'<span class="att-note" tabindex="0" data-att-note>'+esc(r.notes)+'</span>':'—')+'</td>'+
 '<td><button class="soft-button mini" data-action="attendance-edit" data-date="'+esc(r.date)+'">編輯</button></td></tr>').join('')+
 '</tbody></table></div>'+renderMobileAttendanceRows(a.rows):'<p class="small muted">尚無本月出勤紀錄。</p>')+'</section>';
 const law='<section class="soft-card att-law-panel att-panel"><h3 class="card-title">加班費計算公式（勞基法）</h3>'+
 '<div class="att-law"><p><strong>月薪制基準時薪</strong>月薪工資總額 ÷ 240</p>'+
 '<p><strong>平日加班</strong>前 2 小時 × 4/3；第 3–4 小時 × 5/3</p>'+
 '<p><strong>休息日工作</strong>前 2 小時 × 4/3；第 3–8 小時 × 5/3；第 9–12 小時 × 8/3</p>'+
 '<p><strong>國定假日／特休出勤</strong>月薪制 8 小時內另加 1 日工資；超過 8 小時依延長工時計。</p></div>'+
 '<p class="small muted">本欄為月薪制標準工時的估算，例假原則不得出勤；換班、週逾40小時、補休、天災特殊情形請人工核算。'+
 '<a href="https://calcr2.mol.gov.tw/Index" target="_blank" rel="noopener noreferrer">勞動部加班費試算</a></p></section>';
 return '<div class="att-page'+(daily?' wp-daily-page':'')+'"><span class="sr-only" data-att-dock-status>'+esc(a.saving?'正在儲存…':a.dirty?(a.draftStored?'尚未正式提交 · 請儲存出勤':'草稿暫存受限 · 請儲存出勤'):attendanceNotice||'出勤紀錄 · 儲存後才正式提交')+'</span>'+toolbar+(attendanceNotice?'<div class="notice att-notice" role="status">'+esc(attendanceNotice)+'</div>':'')+(a.saving?blockingOperationMarkup():'')+
 (daily?'<div class="att-layout wp-daily-layout">'+calendar+'<div class="wp-daily-editors"><nav class="wp-daily-tabs" role="tablist" aria-label="當日作業">'+[['attendance','每日出勤登記'],['journal','填寫工作日誌']].map(([id,label])=>'<button type="button" role="tab" id="daily-tab-'+id+'" aria-controls="daily-panel-'+id+'" aria-selected="'+((daily.section||'attendance')===id)+'" tabindex="'+((daily.section||'attendance')===id?'0':'-1')+'" data-action="daily-tab" data-value="'+id+'">'+label+'</button>').join('')+'</nav><div role="tabpanel" id="daily-panel-attendance" aria-labelledby="daily-tab-attendance" data-daily-panel="attendance"'+(daily.section==='journal'?' hidden':'')+'>'+editor+'</div><div role="tabpanel" id="daily-panel-journal" aria-labelledby="daily-tab-journal" data-daily-panel="journal"'+(daily.section==='journal'?'':' hidden')+'>'+daily.journal+'</div></div></div><details class="wp-daily-fold"><summary>本月出勤明細及統計</summary>'+table+metrics+'</details>'+exportPanel+'<details class="wp-daily-fold"><summary>加班費計算說明</summary>'+law+'</details>':'<div class="att-layout">'+editor+calendar+'</div>'+table+metrics+exportPanel+law)+'</div>';

}

// Historical public/admin and source-only test fallback; production uses React.
function renderLegacyAttendanceEditor(a){
 const model=attendanceEditorModel(),d=model.draft,previewError=model.previewError;
 const field=(label,key,type='text',extraProps='')=>'<label class="form-group"><span class="field-label">'+label+'</span><input class="input" type="'+type+'" data-att-field="'+key+'" value="'+esc(String(d[key]??''))+'" '+extraProps+'></label>';
 const previous=model.previous;
 return '<section class="soft-card card-pad-lg att-panel att-editor">'+
 '<div class="card-head"><div><h3 class="card-title">每日出勤登記</h3><p class="card-sub">時間記錄至分鐘；跨午夜下班自動視為隔日。工作時間會扣除未提供勞務的休息時間。</p></div></div>'+
 '<div class="att-copy-row"><button class="soft-button sm" data-action="attendance-copy-previous" '+(!previous||a.saving?'disabled':'')+'>複製前一天上下班時間</button><span class="small muted">只複製上下班時間；已調整的休息時間維持原值。</span></div>'+
 '<div class="att-editor-fields"><div class="att-editor-group att-editor-date"><label class="form-group"><span class="field-label">日期 · 星期'+weekdayLabel(d.date)+'</span><input class="input" type="date" data-att-date value="'+esc(d.date)+'"></label>'+
 '<label class="form-group"><span class="field-label">出勤日別</span><select class="input" data-att-field="dayType">'+opts(DAY_TYPES,d.dayType)+'</select></label></div>'+
 '<div class="att-editor-group att-editor-time" role="group" aria-label="上下班與休息時間">'+
 field('實際開始工作','startTime','time')+field('實際結束工作','endTime','time')+field('實際休息（分鐘）','breakMinutes','number','min="0" max="1440" step="1"')+'</div>'+(model.earlyArrival?'<div class="att-early-notice"><p>08:30 前若僅早到、並未工作，不計工時。實際提前工作或待命則保留。</p><button class="soft-button sm" data-action="attendance-early-arrival">僅早到，08:30 開始工作</button></div>':'')+'<p class="small muted att-lunch" data-att-lunch>本次扣除休息 '+esc(d.breakMinutes)+' 分鐘。新登記滿 9 小時預帶午休 60 分鐘；請填實際可自由休息的總分鐘（含午休、晚餐），仍待命或工作不扣。</p>'+
 '<div class="att-editor-group att-editor-leave" role="group" aria-label="請假資訊"><label class="form-group"><span class="field-label">請假類型</span><select class="input" data-att-field="leaveType">'+opts(LEAVE_TYPES,d.leaveType)+'</select></label>'+
 field('請假分鐘數','leaveMinutes','number','min="0" max="480" step="1" '+(d.leaveType==='none'?'disabled':''))+'<span class="small muted">特休依法工資照給；請假時數與實際工作時數分開登記。</span></div>'+
 '<label class="form-group att-full"><span class="field-label">備註</span><textarea class="input" maxlength="1000" data-att-field="notes" placeholder="例：出差、加班事項、補登說明…">'+esc(d.notes)+'</textarea></label></div>'+
 '<div class="att-preview"><div><span>當日上班時數</span><strong>' +model.worked+'</strong></div>'+
 '<div><span>當日加班／假日出勤時數</span><strong>' +model.extra+'</strong></div></div>'+
 (model.longWork?'<p class="att-error">超過 12 小時：可確認後儲存實際紀錄，薪資須人工核對。</p>':'')+(previewError?'<p class="att-error" role="alert">'+esc(previewError)+'</p>':'')+
 (a.dirty?'<p class="small muted" role="status">'+esc(model.dirtyMessage)+'</p><button class="soft-button sm" data-action="attendance-discard" '+(a.saving?'disabled':'')+'>捨棄未儲存修改</button>':'')+
 '<div class="att-actions"><span class="small muted">例假出勤、國定假日調移、變形工時需另行人工核對。</span>'+
 (model.recorded?'<button class="soft-button att-revoke" data-action="attendance-revoke" '+(a.saving?'disabled':'')+'>撤銷本日紀錄</button>':'')+'<button class="soft-button sm" data-action="attendance-clear-times" '+(a.saving?'disabled':'')+'>清除上下班時間</button>'+
 '<button class="soft-button primary" data-action="attendance-save" '+(a.saving?'disabled':'')+'>'+(a.saving?'儲存中…':'儲存出勤紀錄')+'</button></div></section>';
}

/** Attendance interactions are delegated here to avoid coupling the journal editor. */
function renderMobileAttendanceRows(rows){
 return '<div class="att-mobile-records" aria-label="逐日出勤明細">'+rows.map(r=>
 '<article class="att-mobile-record"><div class="row-between"><strong>'+esc(r.date)+' · 週'+weekdayLabel(r.date)+'</strong><span class="tag">'+esc(DAY_TYPES[r.dayType]||r.dayType)+'</span></div>'+
 '<dl class="att-mobile-values">'+[['上班',normalizeAttendanceTime(r.startTime)||'—'],['下班',normalizeAttendanceTime(r.endTime)||'—'],['實際工時',hoursLabel(r.workedMinutes)],['加班時數',hoursLabel(r.overtimeMinutes)],['請假',r.leaveMinutes?(LEAVE_TYPES[r.leaveType]||r.leaveType)+' '+hoursLabel(r.leaveMinutes):'—'],['休息分鐘',String(r.breakMinutes??0)]].map(v=>'<div><dt>'+esc(v[0])+'</dt><dd>'+esc(v[1])+'</dd></div>').join('')+'</dl>'+
 (r.notes?'<p class="att-mobile-note"><strong>備註：</strong>'+esc(r.notes)+'</p>':'')+
 '<button type="button" class="soft-button sm" data-action="attendance-edit" data-date="'+esc(r.date)+'">編輯這一天</button></article>').join('')+'</div>';
}
function renderAttendanceCalendar(days){
 const a=attendanceState,today=localISODate(),offset=days.length?new Date(days[0].date+'T00:00:00Z').getUTCDay():0;
 const labels={recorded:'有紀錄',leave:'請假',review:'待核對',missing:'未登記',future:'未到日期',today:'今日',off:'無工時／請假紀錄'};
 const missing=days.filter(d=>d.missing).length,review=days.filter(d=>d.issues.length).length;
 const coverage=attendanceHolidayCoverage(a.month);
 const daily=dailyContext;
 const summary=attendanceSummary(a.rows,a.month,null);
 const monthStats=daily?'<div class="wp-daily-jumps"><button class="soft-button mini" data-action="daily-jump" data-value="attendance">填寫出勤</button><button class="soft-button mini" data-action="daily-jump" data-value="journal">填寫日誌</button></div><div class="wp-daily-month-stats"><span>出勤 <strong>'+summary.workedDays+' 天</strong></span><span>工時 <strong>'+hoursLabel(summary.workedMinutes)+'</strong></span><span>加班 <strong>'+hoursLabel(summary.overtimeMinutes)+'</strong></span></div>':'';
 if(daily?.mode==='ledger')return '<section class="soft-card att-panel att-calendar wp-daily-calendar"><h3 class="card-title">每日紀錄</h3>'+renderDailyLedger({month:a.month,rows:a.rows,date:a.date,counts:daily.counts,filter:daily.filter})+monthStats+'</section>';
 const statusLegend='<div class="att-status-legend" aria-label="登記狀態圖例">'+[['recorded','有紀錄'],['leave','請假'],['review','待核對'],['missing','未登記'],['off','零工時紀錄'],['today','今日／未到日期']].map(([key,label])=>'<span class="att-state-key '+key+'">'+label+'</span>').join('')+'</div>';
 const monthLabel=a.month.slice(0,4)+' 年 '+Number(a.month.slice(5))+' 月';
 const legend='<div class="att-holiday-legend" aria-label="假日圖例"><span class="att-holiday-spring">春節年假</span><span class="att-holiday-long">其他連假</span><span class="att-holiday-single">單日節日</span><span class="att-holiday-annual">已登記特休</span></div>';
 const coverageNote=coverage==='published'?'政府辦公日曆參考（'+a.month.slice(0,4)+' 年），非員工實際排班。':coverage==='partial'?'僅含前一年度公告的跨年連假；本年度資料尚未載入。':'本年度政府日曆資料尚未載入，不代表沒有假日。';
 return '<section class="soft-card card-pad-lg att-panel att-calendar'+(daily?' wp-daily-calendar':'')+'"><div class="card-head"><div><h3 class="card-title">'+(daily?'每日工作月曆':'出勤月曆')+'</h3><p class="card-sub">點選日期登記／編輯，以實際填寫的出勤日別與工時為準。未登記不代表缺勤或休假。</p></div></div>'+
 '<div class="att-calendar-summary"><strong class="att-calendar-month">'+esc(monthLabel)+'</strong><p class="small muted">過去未登記 '+missing+' 天 · 待核對 '+review+' 天（非缺勤判定）</p></div>'+statusLegend+
 (daily?'<p class="wp-daily-legend"><span>● 出勤狀態見日期底色</span><span class="wp-daily-marker done">● 已填日誌</span></p><details class="wp-daily-holiday"><summary>假日與狀態圖例</summary>'+legend+'<p class="small muted">'+esc(coverageNote)+'</p></details>':legend+'<p class="small muted">'+esc(coverageNote)+'</p>')+
 '<div class="att-calendar-grid">'+['日','一','二','三','四','五','六'].map(x=>'<span class="att-cal-week">'+x+'</span>').join('')+
 Array.from({length:offset},()=>'<span aria-hidden="true"></span>').join('')+
 days.map(d=>{
  const h=d.holiday,holiday=h?'<small class="att-holiday-tag att-holiday-'+h.kind+'">'+esc(h.label)+'</small>':'',annual=d.annualMarker?'<small class="att-holiday-tag att-holiday-annual">'+esc(d.annualMarker)+'</small>':'';
  const marker=recordedDayMarker(d.row),dayMarker=marker?'<small class="att-day-type att-day-type-'+marker.kind+'">'+esc(marker.label)+'</small>':'';
  const journal=daily?dailyJournalMarker(daily.counts,d.date):null;
  const description=[d.date,labels[d.status],journal?.label,DAY_TYPES[d.planned]||'',h?'政府參考：'+h.label:'',d.annualMarker,...d.issues].filter(Boolean).join('；');
  return '<button type="button" class="att-cal-day '+d.status+(d.selected?' selected':'')+(h?' has-holiday':'')+(d.annualMarker?' has-annual':'')+(d.date===today?' is-today':'')+'" data-action="attendance-edit" data-date="'+esc(d.date)+'" aria-pressed="'+d.selected+'" aria-label="'+esc(description)+'" title="'+esc(description)+'"><strong>'+Number(d.date.slice(-2))+'</strong>'+holiday+annual+dayMarker+'<small class="att-cal-status">'+labels[d.status]+'</small>'+(journal?'<small class="wp-daily-marker '+journal.kind+'">'+esc(journal.label)+'</small>':'')+'</button>';
 }).join('')+'</div>'+monthStats+
 '<div class="att-cal-issues">'+days.filter(d=>d.issues.length).map(d=>'<p class="small muted">'+esc(d.date)+'：'+esc([...d.issues,...(d.missing?['尚無出勤紀錄']:[])].join('；'))+'</p>').join('')+'</div></section>';
}
function refreshAttendanceDom(){
 hideAttendanceNote();
 const element=document.querySelector('.att-page');
 if(element&&dailyContext&&element.classList.contains('wp-daily-page')){dailyContext.refresh();return;}
 if(element){closeMobileSheet(false);window.WorkPulseReact?.unmountAttendance();element.outerHTML=renderAttendance(knownPeople,knownAdmin);mountAttendanceEditor();if(attendanceState.saving)for(const input of document.querySelectorAll('.att-page input,.att-page select,.att-page textarea'))input.disabled=true;enhanceMobileSelects();syncMobileDock();}
}
async function changeAttendanceMonth(month,employee){
 attendanceNotice='';
 const promise=loadAttendance(knownPeople,knownAdmin,month,employee);
 refreshAttendanceDom();
 await promise;
 refreshAttendanceDom();
}
document.addEventListener('click',async event=>{
 const input=event.target.closest?.('.att-page input[type=date],.att-page input[type=month],.att-page input[type=time]');
 if(input&&!input.disabled){if(input.type==='time'){event.preventDefault();openAttendanceClock(input);return;}try{input.showPicker?.();}catch{}return;}
 const el=event.target.closest('[data-action]');
 if(!el||!el.closest('.att-page'))return;
 if(attendanceState.saving||dailyContext?.busy?.())return;
 const action=el.dataset.action;
 if(dailyContext&&['attendance-month-step','attendance-refresh','attendance-edit'].includes(action)){const allowed=dailyContext.beforeChange();if(allowed!==true&&!await allowed)return;}
 if(action==='attendance-month-step'){
  const month=adjacentAttendanceMonth(attendanceState.month,Number(el.dataset.step));
  if(!month||el.disabled||attendanceState.phase==='loading')return;
  if(attendanceState.dirty&&!await confirmLeave('尚有未儲存出勤','出勤資料尚未儲存，確定要切換？','確定'))return;
  if(!el.isConnected||attendanceState.saving||attendanceState.phase==='loading')return;
  changeAttendanceMonth(month,attendanceState.employeeId).catch(e=>{attendanceNotice=e.message;refreshAttendanceDom();});
 }else if(action==='attendance-refresh'){
  if(attendanceState.dirty&&!await confirmLeave('尚有未儲存出勤','出勤資料尚未儲存，確定重新讀取？','確定'))return;
  changeAttendanceMonth(attendanceState.month,attendanceState.employeeId)
   .catch(e=>{attendanceNotice=e.message;refreshAttendanceDom();});
 }else if(action==='attendance-copy-previous'){
  if(copyPreviousAttendance()){attendanceNotice='已帶入前一天時間，請核對後儲存。';refreshAttendanceDom();}
 }else if(action==='attendance-edit'){
  if(attendanceState.dirty&&!await confirmLeave('尚有未儲存出勤','目前出勤尚未正式儲存，確定切換日期？','確定'))return;
  attendanceNotice='';attendanceSelectDate(el.dataset.date);refreshAttendanceDom();
  if(!dailyContext)document.querySelector('.att-layout')?.scrollIntoView({behavior:'smooth',block:'start'});else if(window.innerWidth<=900)document.querySelector('.att-editor')?.scrollIntoView({behavior:'instant',block:'start'});
 }else if(action==='attendance-discard'){
  if(!attendanceState.saving&&await confirmLeave('尚有未儲存出勤','確定捨棄未儲存的出勤草稿？待同步請求需另外處理。','確定')){discardAttendanceDraft();refreshAttendanceDom();}
 }else if(action==='attendance-clear-times'){
  if(clearAttendanceTimes()){attendanceNotice='已清除上下班及休息時間，保留日別、請假與備註；有請假可直接儲存，整日取消請使用撤銷。';refreshAttendanceDom();}
 }else if(action==='attendance-early-arrival'){
  try{const d=excludeNonWorkingArrival(attendanceState.draft);updateAttendance('startTime',d.startTime);updateAttendance('breakMinutes',d.breakMinutes);updateAttendance('notes',d.notes);attendanceNotice='已保留早到時間於備註，按實際工作起點計算。';}catch(e){attendanceNotice=e.message;}
  refreshAttendanceDom();
 }else if(action==='attendance-revoke'){
  const a=attendanceState,date=a.date,employeeId=a.employeeId,revision=a.draft?.revision;
  if(!a.rows.some(r=>r.date===date&&r.revision===revision))return;
  if(!await confirmLeave('撤銷本日出勤紀錄？',date+' 的工時、請假及備註將取消，恢復未登記並重新計算出勤統計。保留稽核，舊薪資 HTML 須重新匯出。','確認撤銷'))return;
  if(!el.isConnected||a.saving||a.date!==date||a.employeeId!==employeeId||a.draft?.revision!==revision)return;
  attendanceNotice='正在撤銷出勤紀錄…';
  submitAttendance(true).then(()=>attendanceNotice='已撤銷本日紀錄；出勤統計已更新，請重新匯出薪資。').catch(e=>attendanceNotice='無法確認撤銷：'+e.message).finally(refreshAttendanceDom);
  refreshAttendanceDom();
 }else if(action==='attendance-save'){
  const a=attendanceState,d=a.draft,prior=a.rows.find(r=>r.date===a.date);
  const snapshot=JSON.stringify(d);let checked;try{checked=validateAttendanceSubmission(d,{preview:true});}catch(e){
   attendanceNotice='尚未送出：'+e.message;refreshAttendanceDom();document.querySelector('.att-notice')?.scrollIntoView({block:'nearest'});return;
  }
  if(isEarlyWorkday(d)&&(!prior||prior.startTime!==d.startTime||prior.dayType!==d.dayType)){
   if(!await confirmLeave('確認提早工作',''+d.startTime+' 是實際開始提供勞務或依指示待命的時間嗎？如果只是早到，請取消，改用「僅早到，08:30 開始工作」。','確認實際工作'))return;
   if(!el.isConnected||a.draft!==d||a.saving||snapshot!==JSON.stringify(d))return;
  }
  const longWork=checked.workedMinutes>720;
  if(longWork){
   if(!await confirmLeave('確認超過 12 小時的實際工時',d.date+' 實際工作 '+hoursLabel(checked.workedMinutes)+'。請確認上下班及實際休息時間無誤。紀錄會完整儲存並列為薪資人工核對，不代表核准延長工時。','確認實際紀錄並儲存'))return;
   if(!el.isConnected||a.draft!==d||a.saving||snapshot!==JSON.stringify(d))return;
  }
  attendanceNotice='正在儲存出勤紀錄…';
  submitAttendance(false,longWork).then(()=>attendanceNotice=cloudEnabled()?'出勤紀錄已成功儲存至 Google Sheets。':'出勤紀錄已儲存至此瀏覽器，未同步 Google Drive。')
   .catch(e=>attendanceNotice='無法儲存：'+e.message).finally(refreshAttendanceDom);
  refreshAttendanceDom();


 }
});
document.addEventListener('input',event=>{
 const el=event.target;
 if(!el.closest('.att-page'))return;
 if(el.matches('[data-att-field]')&&!attendanceState.saving){const changed=updateAttendanceField(el.dataset.attField,el.value);if(changed&&el.closest('[data-react-attendance=true]'))mountAttendanceEditor();syncAttendanceDockStatus();}
});
document.addEventListener('change',async event=>{
 const el=event.target;
 if(!el.closest('.att-page'))return;
 if(attendanceState.saving){refreshAttendanceDom();return;}
 if(el.matches('[data-att-person]')||el.matches('[data-att-month]')){
  if(dailyContext){const allowed=dailyContext.beforeChange();if(allowed!==true&&!await allowed){refreshAttendanceDom();return;}}
  if(attendanceState.dirty&&!await confirmLeave('尚有未儲存出勤','出勤資料尚未儲存，確定要切換？','確定')){refreshAttendanceDom();return;}
  const month=el.matches('[data-att-month]')?el.value:attendanceState.month;
  const employee=el.matches('[data-att-person]')?el.value:attendanceState.employeeId;
  if(el.matches('[data-att-person]')){
   const ok=document.dispatchEvent(new CustomEvent('workpulse:select-person',{detail:{id:employee},cancelable:true}));
   if(!ok){refreshAttendanceDom();return;}
  }
  changeAttendanceMonth(month,employee).catch(e=>{attendanceNotice=e.message;refreshAttendanceDom();});return;
 }
 if(el.matches('[data-att-date]')){
  if(dailyContext){const allowed=dailyContext.beforeChange();if(allowed!==true&&!await allowed){refreshAttendanceDom();return;}}
  if(attendanceState.dirty&&!await confirmLeave('尚有未儲存出勤','出勤資料尚未儲存，確定要切換日期？','確定')){refreshAttendanceDom();return;}
  if(!el.isConnected)return;const date=el.value;
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)){attendanceNotice='日期格式無效';refreshAttendanceDom();return;}
  if(date.slice(0,7)!==attendanceState.month){
   attendanceState.date=date;
   changeAttendanceMonth(date.slice(0,7),attendanceState.employeeId)
    .catch(e=>{attendanceNotice=e.message;refreshAttendanceDom();});
   return;
  }
  attendanceNotice='';attendanceSelectDate(date);refreshAttendanceDom();return;
 }
 if(el.matches('[data-att-field]')){
  const field=el.dataset.attField,changed=updateAttendanceField(field,el.value);
  if(el.closest('[data-react-attendance=true]')){
   if(changed)mountAttendanceEditor();
   // Only the draft's calendar status can change; confirmed rows, metrics and export stay intact.
   if(field!=='notes'){const a=attendanceState,calendar=document.querySelector('.att-page .att-calendar');if(calendar)calendar.outerHTML=renderAttendanceCalendar(actualAttendanceCalendar(a.month,a.rows,localISODate(),a.date,a.dirty?a.draft:null));}
   syncAttendanceDockStatus();
  }else refreshAttendanceDom();
 }
});


// Fixed-position tooltip is outside the scrolling table; never interpolate notes as HTML.
let noteTip=null,noteTarget=null;
function hideAttendanceNote(){
 if(noteTarget)noteTarget.removeAttribute('aria-describedby');
 noteTip?.remove();noteTip=null;noteTarget=null;
}
function showAttendanceNote(target,x,y){
 if(!target?.isConnected||!target.textContent.trim()){hideAttendanceNote();return;}
 if(noteTarget!==target){
  hideAttendanceNote();noteTarget=target;noteTip=document.createElement('div');
  noteTip.id='wp-att-note-tooltip';noteTip.className='wp-att-note-tooltip';noteTip.setAttribute('role','tooltip');
  noteTip.textContent=target.textContent;document.body.append(noteTip);target.setAttribute('aria-describedby',noteTip.id);
 }
 const margin=8,offset=14,box=noteTip.getBoundingClientRect();
 noteTip.style.left=Math.max(margin,Math.min(x+offset,window.innerWidth-box.width-margin))+'px';
 noteTip.style.top=Math.max(margin,Math.min(y+offset,window.innerHeight-box.height-margin))+'px';
}
document.addEventListener('pointermove',event=>{
 if(event.pointerType==='touch')return;
 const target=event.target.closest?.('[data-att-note]');
 if(target)showAttendanceNote(target,event.clientX,event.clientY);
 else if(noteTarget&&document.activeElement!==noteTarget)hideAttendanceNote();
});
document.addEventListener('pointerout',event=>{if(noteTarget&&event.target.closest?.('[data-att-note]')===noteTarget&&!noteTarget.contains(event.relatedTarget)&&document.activeElement!==noteTarget)hideAttendanceNote();});
document.addEventListener('focusin',event=>{const target=event.target.closest?.('[data-att-note]');if(target){const r=target.getBoundingClientRect();showAttendanceNote(target,r.left,r.bottom);}else hideAttendanceNote();});
document.addEventListener('focusout',event=>{if(event.target===noteTarget)hideAttendanceNote();});
document.addEventListener('keydown',event=>{if(event.key==='Escape')hideAttendanceNote();});
window.addEventListener('scroll',hideAttendanceNote,true);
window.addEventListener('resize',hideAttendanceNote);
window.addEventListener('hashchange',hideAttendanceNote);

function openAttendanceClock(input){
 if(document.querySelector('.wp-att-clock'))return;
 const [hour,minute]=(input.value||(input.dataset.attField==='startTime'?'08:30':'17:30')).split(':');
 const dialog=document.createElement('dialog');dialog.className='wp-confirm-dialog wp-att-clock';dialog.setAttribute('aria-label',input.dataset.attField==='startTime'?'選擇上班時間':'選擇下班時間');
 const pad=n=>String(n).padStart(2,'0');
 dialog.innerHTML='<h2>選擇時間</h2><p class="small muted">24 小時制，可直接輸入或使用快速選擇。</p><form class="wp-clock-form"><div class="wp-clock-fields"><label class="form-group"><span class="field-label">小時</span><input class="input" type="number" inputmode="numeric" aria-label="小時" min="0" max="23" required value="'+Number(hour)+'" data-clock-hour></label><span aria-hidden="true">:</span><label class="form-group"><span class="field-label">分鐘</span><input class="input" type="number" inputmode="numeric" aria-label="分鐘" min="0" max="59" required value="'+Number(minute)+'" data-clock-minute></label></div><div class="wp-clock-quick">'+['08:00','08:30','12:00','13:00','17:30','18:00'].map(t=>'<button type="button" class="soft-button mini" data-clock-quick="'+t+'">'+t+'</button>').join('')+'</div><div class="wp-confirm-actions"><button type="button" class="soft-button" data-cancel>取消</button><button type="submit" class="soft-button primary">確認時間</button></div></form>';

 document.body.append(dialog);
 if(typeof dialog.showModal!=='function'){dialog.remove();try{input.showPicker?.();}catch{}return;}
 let settled=false;
 const finish=(value)=>{
  if(settled)return;
  settled=true;
  if(dialog.open)dialog.close();
  dialog.remove();
  if(value!==undefined&&input.isConnected&&!attendanceState.saving){input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));}
  const next=input.isConnected?input:document.querySelector('.att-page [data-att-field="'+input.dataset.attField+'"]');next?.focus({preventScroll:true});
 };
 dialog.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.clockQuick){const [h,m]=b.dataset.clockQuick.split(':');dialog.querySelector('[data-clock-hour]').value=Number(h);dialog.querySelector('[data-clock-minute]').value=Number(m);}else if(b.hasAttribute('data-cancel'))finish();});
 dialog.querySelector('form').addEventListener('submit',e=>{e.preventDefault();if(e.target.reportValidity())finish(pad(Number(dialog.querySelector('[data-clock-hour]').value))+':'+pad(Number(dialog.querySelector('[data-clock-minute]').value)));});
 dialog.addEventListener('cancel',e=>{e.preventDefault();finish();});
 dialog.addEventListener('close',()=>finish(),{once:true});
 try{dialog.showModal();}catch{finish();try{input.showPicker?.();}catch{}}
}
