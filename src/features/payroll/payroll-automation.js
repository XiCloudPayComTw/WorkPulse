// 離線計算先判斷資料是否足夠，再更新未解除鎖定的欄位。每位員工各自保留調整原因。
export function resolvePayroll(member,insurance,calculate){
 const {report,inputs:i}=member;
 let raw=calculate(report,i,insurance);
 const validDays=raw.totals.valid>0&&!raw.totals.review;
 const covered=validDays&&(!raw.totals.missing||i.coverageChecked===true);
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
 return {...result,ref,attendanceFloor};
}

// 僅匯入固定資料，不接受當期核定、浮動應發、個人備註或額外屬性。
export function payrollProfiles(members,source){
 const fields=['mode','wage','allowance','attendanceTarget','insuranceWage','laborGrade','healthGrade','laborGradeOther','healthGradeOther','dependents'];
 if(source===undefined)return {format:'WorkPulse-fixed-v1',people:members.map(({report,inputs})=>({
  id:report.employeeId,name:report.employeeName,values:Object.fromEntries(fields.filter(k=>inputs[k]!==undefined).map(k=>[k,String(inputs[k])]))
 }))};
 if(source?.format!=='WorkPulse-fixed-v1'||!Array.isArray(source.people)||!source.people.length)throw Error('薪資設定檔格式不符');
 const incoming=new Map();
 for(const person of source.people){
  if(typeof person?.id!=='string'||!person.id||incoming.has(person.id)||typeof person.name!=='string'||!person.values||typeof person.values!=='object'||Array.isArray(person.values))throw Error('設定檔人員重複或格式不符');
  for(const [k,v] of Object.entries(person.values)){
   if(!fields.includes(k)||typeof v!=='string'||v.length>24)throw Error('設定檔含有未允許欄位');
   if(v===''||k==='mode'&&['monthly','hourly'].includes(v)||['laborGrade','healthGrade'].includes(k)&&v==='other')continue;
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
