// 離線計算先判斷資料是否足夠，再更新未解除鎖定的欄位。每位員工各自保留調整原因。
export function resolvePayroll(member,insurance,calculate){
 const {report,inputs:i}=member;
 let raw=calculate(report,i,insurance);
 const validDays=raw.totals.valid>0&&!raw.totals.review;
 const covered=validDays&&(!raw.missingToReview||i.coverageChecked===true);
 const types=[...new Set(raw.rows.filter(r=>r.valid&&r.leaveMinutes&&r.leaveType!=='annual').map(r=>r.leaveType))];
 const rate=i.leaveHourlyRate===''||i.leaveHourlyRate==null?null:Number(i.leaveHourlyRate);
 const deduction=raw.totals.otherLeave===0?0:types.length===1&&Number.isFinite(rate)&&rate>=0&&rate<=1e9&&i.leaveRateChecked===true?Math.round(rate*raw.totals.otherLeave/60*100)/100:null;
 // 勞工請假規則第 9 條、性別平等工作法第 21 條及特休函釋。
 // 一般完整月、有效覆蓋時才提供法定最低參考；病假仍由會計確認是否為依法不得扣的例外。
 const target=i.attendanceTarget==null||String(i.attendanceTarget).trim()===''?null:Number(i.attendanceTarget);
 const validTarget=Number.isFinite(target)&&target>=0&&target<=1e9;
 const protectedTypes=new Set(['annual','official','marriage','bereavement','occupational','familyCare','menstrual','maternity','prenatal','paternity','pregnancyRest']);
 const leaveRows=raw.rows.filter(r=>r.valid&&r.leaveMinutes>0);
 const regularMonth=validTarget&&raw.fullMonth&&!report.rosterReview&&i.mode==='monthly'&&covered&&i.attendancePolicyChecked===true;
 const protectedOnly=leaveRows.every(r=>protectedTypes.has(r.leaveType));
 const sickOnly=leaveRows.every(r=>protectedTypes.has(r.leaveType)||r.leaveType==='sick');
 const sickMinutes=leaveRows.filter(r=>r.leaveType==='sick').reduce((n,r)=>n+r.leaveMinutes,0);
 // 依勞動部一般月薪、每日八小時之例，最多按月額÷30÷8×病假小時扣；保留到分，避免多扣。
 // 不自動扣病假；人工核定額不得低於最低參考。混合其他假別、特殊工時及例外人工核對。
 const attendanceFloor=validTarget&&target===0?0:regularMonth&&sickOnly?Math.ceil(Math.max(0,target*(1-sickMinutes/(30*480)))*100-1e-8)/100:null;
 const attendanceBonus=validTarget&&target===0?0:regularMonth&&protectedOnly?target:null;
 const actual={...i};
 if(i.attendanceBonusManual!==true)actual.attendanceBonus=attendanceBonus;
 raw=calculate(report,actual,insurance);
 const ref={attendanceBonus,overtime:covered&&raw.rate!==null&&raw.pending===raw.totals.missing?raw.known:null,
  leaveDeduct:covered?deduction:null,...raw.ins};
 for(const key of Object.keys(ref))if(i[key+'Manual']!==true)actual[key]=ref[key];
 const result=calculate(report,actual,insurance);
 for(const key of Object.keys(ref)){
  if(i[key+'Manual']===true&&!String(i[key+'Reason']||'').trim())result.errors.push('請填寫人工調整原因（'+({labor:'勞保',employment:'就保',health:'健保',overtime:'加給',attendanceBonus:'全勤津貼',leaveDeduct:'請假扣款'})[key]+'）');
 }
 if(attendanceFloor!==null&&result.amounts.attendanceBonus!==null&&result.amounts.attendanceBonus<attendanceFloor)result.errors.push('不得低於已確認的全勤應發最低參考 '+attendanceFloor+' 元');
 if(ref.overtime!==null&&result.amounts.overtime!==null&&result.amounts.overtime<ref.overtime)result.errors.push('加給低於已核對工時的法定參考，請更正工時或金額');
 if(i.fixedManual===true&&!String(i.fixedReason||'').trim())result.errors.push('請填寫固定設定調整原因');
 if(report.rosterReview&&i.rosterChecked!==true)result.errors.push('請核對名冊與本期受僱範圍');
 if(report.rosterReview&&i.baseMode==='auto'&&report.rosterReview.includes('期中到職'))result.errors.push('期中到職須人工核定本薪');
 if(result.errors.length)result.confirmed=false;
 // 指向真正缺少的條件，不把尚未填值一律視為資料異常。僅提示，不放寬核定守衛。
 const guidance=[];
 const add=(target,title,detail,level='pending')=>guidance.push({target,title,detail,level});
 if(!result.mode||result.wage===null)add('field-wage','薪制與約定工資','先選薪制並填約定工資。');
 if(result.baseMode==='manual'&&(result.amounts.base===null||!String(i.baseReason||'').trim()))add('field-base','本薪核定','填寫本期本薪及人工核定原因。');
 if(result.baseMode==='auto'&&(!result.autoEligible||!i.baseConditionChecked||result.amounts.base===null))add(!result.autoEligible?'field-mode':!i.baseConditionChecked?'field-baseConditionChecked':!String(i.partialBaseReason||'').trim()?'field-partialBaseReason':'field-partialBaseChecked','本薪適用條件',!result.autoEligible?'請核對月薪及受僱期間。':!result.fullMonth?'核對原約定月薪、填全額給付原因並確認。':'確認本期原約定月薪適用。');
 if(!validTarget)add('field-attendanceTarget','每月全勤獎金','填寫公司約定金額，沒有就填 0。');
 if(validTarget&&target>0&&!i.attendancePolicyChecked)add('field-attendancePolicyChecked','全勤發放規則','確認本月出勤及請假是否影響全勤。');
 if(result.rate===null&&result.mode&&result.wage!==null&&(result.amounts.attendanceBonus!==null||!i.wageBasisChecked)){
  const key=i.allowance==null||i.allowance===''?'allowance':!validTarget?'attendanceTarget':i.regularAdditionalMode===''?'regularAdditionalMode':i.regularAdditionalMode==='custom'&&(i.regularAdditional==null||i.regularAdditional==='')?'regularAdditional':i.mode==='hourly'&&i.wageBasisChecked?'hourlyRegularRate':'wageBasisChecked';
  add('field-'+key,'加班費計算基準','請補齊或確認此欄位，作為加班費計算基準。');
 }
 if(ref.attendanceBonus===null&&i.attendanceBonusManual!==true&&!raw.totals.review&&covered&&i.attendancePolicyChecked)add('wrap-attendanceBonus','本月實發全勤獎金',!raw.fullMonth?'本期非完整月，請依實際條件解鎖填入全勤金額。':'本月有特殊發放條件，請核對後解鎖填寫。');
 if(raw.rows.some(r=>r.workedMinutes>720)&&!i.overtimeManual)add('wrap-overtime','超過 12 小時的出勤','已保留實際工時；請解鎖加班費欄位、人工核定完整金額與原因。');
 if(raw.rows.some(r=>r.workedMinutes>720)&&i.longWorkReviewed!==true)add('field-longWorkReviewed','確認長工時紀錄','確認實際工時與人工核算結果後勾選，不會將工時截斷。');
 if(raw.totals.review){const invalid=raw.rows.some(r=>r.status!=='未登記'&&!r.valid);add('attendance',invalid?'出勤資料異常':'出勤例外需核對',raw.totals.review+' 日需查看逐日明細。',invalid?'error':'pending');}
 if(!validDays&&!raw.totals.review)add('attendance','本期無有效出勤','請核對結算期間及出勤來源；不自動假設零工時。');
 if(validDays&&raw.missingToReview&&!i.coverageChecked){if(report.scheduleReference&&!raw.scheduleChecked)add('field-scheduleChecked','確認本期班表','系統已提供一般班表參考，確認實際班表後可排除正常休息日。');else add('field-coverageChecked','尚未登記日期',raw.missingToReview+' 日需確認沒有漏填工時或請假。');}
 if(ref.leaveDeduct===null&&i.leaveDeductManual!==true&&!covered)add('wrap-leaveDeduct','本期請假扣款','出勤仍有例外，請核對後解鎖填寫金額；無扣款填 0。');
 if(ref.attendanceBonus===null&&i.attendanceBonusManual!==true&&raw.totals.review)add('wrap-attendanceBonus','本月實發全勤獎金','出勤存在例外，請核對實發金額後解鎖填寫。');
 if(ref.leaveDeduct===null&&i.leaveDeductManual!==true&&covered)add('field-leaveHourlyRate','請假扣款條件','核對假別、扣款時數與適用金額；混合或特殊假別人工核定。');
 if(['labor','employment','health'].some(k=>result.amounts[k]===null))add(!result.fullMonth||!insurance?'wrap-labor':insurance.healthDraft&&!insurance.health?'wrap-health':!i.laborGrade?'field-laborGrade':insurance?.year===2027&&!i.employmentGrade?'field-employmentGrade':!i.healthGrade?'field-healthGrade':i.dependents==null||i.dependents===''?'field-dependents':'field-standardInsurance','投保級距及保費',!result.fullMonth||!insurance?'本期不適用完整月自動保費；有同年度級距仍可查表，金額依實際帳單解鎖核定。':insurance.healthDraft&&!insurance.health?'選實際級距及眷口；2027 健保級距為草案，健保費須依帳單人工核定。':'選實際級距與眷口並確認投保條件，特殊情況人工核定。');
 const missingMoney=['allowance','attendanceBonus','overtime','bonus','otherGross','pension','tax','otherDeduct'].filter(k=>result.amounts[k]===null&&(k!=='attendanceBonus'&&k!=='overtime'||i[k+'Manual']===true));
 if(missingMoney.length)add('field-'+missingMoney[0],'尚未填寫金額',missingMoney.length+' 項必須填寫實際金額；確認不適用才填 0。');
 if(report.rosterReview&&!i.rosterChecked)add('field-rosterChecked','在職／名冊範圍',report.rosterReview);
 if(result.errors.some(e=>/低於|大於應發|不可超過|不得扣特休|餘額為負/.test(e)))add('errors','金額或資料衝突','查看核定區的具體錯誤並更正。','error');
 if(!i.payDate||i.payDate<report.endDate)add('field-payDate','發薪日','選擇不早於結算結束日的發薪日。');
 if(!i.reviewChecked||!String(i.reviewNote||'').trim()||result.errors.length&&!guidance.length)add(!i.reviewAttendance?'field-reviewAttendance':!i.reviewPay?'field-reviewPay':!i.reviewDeduct?'field-reviewDeduct':'field-reviewNote','最後核定','確認出勤、應發、應扣與實領，並留下核對依據。');
 return {...result,ref,attendanceFloor,guidance};
}

// 僅匯入固定資料，不接受當期核定、浮動應發、個人備註或額外屬性。
export function payrollProfiles(members,source){
 const fields=['mode','wage','allowance','attendanceTarget','insuranceWage','laborGrade','employmentGrade','healthGrade','laborGradeOther','employmentGradeOther','healthGradeOther','dependents'];
 if(source===undefined)return {format:'WorkPulse-fixed-v1',people:members.map(({report,inputs})=>({
  id:report.employeeId,name:report.employeeName,values:Object.fromEntries(fields.filter(k=>inputs[k]!==undefined).map(k=>[k,String(inputs[k])]))
 }))};
 if(source?.format!=='WorkPulse-fixed-v1'||!Array.isArray(source.people)||!source.people.length)throw Error('薪資設定檔格式不符');
 const incoming=new Map();
 for(const person of source.people){
  if(typeof person?.id!=='string'||!person.id||incoming.has(person.id)||typeof person.name!=='string'||!person.values||typeof person.values!=='object'||Array.isArray(person.values))throw Error('設定檔人員重複或格式不符');
  for(const [k,v] of Object.entries(person.values)){
   if(!fields.includes(k)||typeof v!=='string'||v.length>24)throw Error('設定檔含有未允許欄位');
   if(v===''||k==='mode'&&['monthly','hourly'].includes(v)||['laborGrade','employmentGrade','healthGrade'].includes(k)&&v==='other')continue;
   if(k==='mode'||!/^\d+(?:\.\d{1,2})?$/.test(v)||Number(v)>1e9||k==='dependents'&&!/^[0-3]$/.test(v))throw Error('設定檔數值不符');
  }
  incoming.set(person.id,person);
 }
 const changes=[];
 for(const m of members){
  const p=incoming.get(m.report.employeeId);if(!p)continue;
  if(p.name!==m.report.employeeName)throw Error('同編號姓名不同，請核對公司與員工名冊');
  // 空白名冊列沒有可供套用的資料。已配對者整組取代，避免殘留上次的投保級距。
  if(!Object.values(p.values).some(Boolean))continue;
  changes.push([m,Object.fromEntries(fields.map(k=>[k,p.values[k]??'']))]);
 }
 if(!changes.length)throw Error('設定檔沒有符合的人員');
 return changes;
}
