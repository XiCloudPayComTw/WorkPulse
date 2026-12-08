// Taiwan Labor Standards Act art. 38 / Enforcement Rules art. 24.
// A reference for continuous service and full-time workers on an anniversary basis.
// No salary, storage, I/O, current-clock dependency, or assumption of used/remaining leave.
export const ANNUAL_LEAVE_RULE_VERSION='TW-LSA38-2017';
export function validEmploymentDate(value){
 if(typeof value!=='string'||!/^[1-9]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
function boundary(start,months){
 const [y,m,d]=start.split('-').map(Number),index=y*12+m-1+months;
 const year=Math.floor(index/12),month=index%12+1;
 if(year>9999)return null;
 const date=String(year)+'-'+String(month).padStart(2,'0')+'-'+String(d).padStart(2,'0');
 return validEmploymentDate(date)?date:null;
}
function previousDay(date){
 const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);
}
export function statutoryAnnualLeaveDays(completedMonths){
 if(!Number.isSafeInteger(completedMonths)||completedMonths<0)return null;
 if(completedMonths<6)return 0;
 if(completedMonths<12)return 3;
 const years=Math.floor(completedMonths/12);
 if(years===1)return 7;if(years===2)return 10;if(years<5)return 14;if(years<10)return 15;
 return Math.min(30,16+years-10);
}
export function annualLeaveReference(hireDate,asOf,{continuousFullTimeConfirmed=false}={}){
 const base={ruleVersion:ANNUAL_LEAVE_RULE_VERSION,hireDate:hireDate||null,asOf,method:'anniversary',days:null,periodStart:null,periodEnd:null,nextGrantDate:null,completedYears:null,usedDays:null,remainingDays:null};
 const pending=(status,reason)=>({...base,status,reason});
 if(!validEmploymentDate(asOf))return pending('invalid','基準日期無效');
 if(hireDate==null||hireDate==='')return pending('unset','尚未設定到職日');
 if(!validEmploymentDate(hireDate))return pending('invalid','到職日期無效');
 if(hireDate>asOf)return pending('not-started','尚未到職');
 if(asOf<'2017-01-01')return pending('review','歷史法規版本須核對');
 if(continuousFullTimeConfirmed!==true)return pending('review','須確認連續年資、一般全時及週年制；特殊情境另核');
 const [y,m]=hireDate.split('-').map(Number),[ay,am]=asOf.split('-').map(Number);
 let years=ay-y;
 const anniversary=boundary(hireDate,years*12);
 // Do not silently clamp leap-day or nonexistent calendar dates; require a confirmed rule.
 if(!anniversary)return pending('review','閏日週年日期須人工核對');
 if(anniversary>asOf)years--;
 let start,endExclusive,months;
 if(years===0){
  const half=boundary(hireDate,6),first=boundary(hireDate,12);
  if(!half||!first)return pending('review','月底或閏日核給日期須人工核對');
  if(asOf<half){start=hireDate;endExclusive=half;months=0;}
  else{start=half;endExclusive=first;months=6;}
 }else{
  start=boundary(hireDate,years*12);endExclusive=boundary(hireDate,(years+1)*12);months=years*12;
  if(!start||!endExclusive)return pending('review','閏日週年日期須人工核對');
 }
 if(!start||!endExclusive||asOf<start||asOf>=endExclusive)return pending('review','核給期間須人工核對');
 if(start<'2017-01-01')return pending('review','跨法規版本期間須人工核對');
 return {...base,status:'reference',reason:'法定本期核給參考；未扣已用、未加遞延，不是可用餘額',days:statutoryAnnualLeaveDays(months),periodStart:start,periodEnd:previousDay(endExclusive),nextGrantDate:endExclusive,completedYears:years};
}

export function annualLeaveAdminLabel(person,asOf){
 if(person?.employmentProfileIssue)return '到職資料異常，待核對';
 if(!person?.hireDate)return '到職日未設定';
 const r=annualLeaveReference(person.hireDate,asOf,{continuousFullTimeConfirmed:person.continuousFullTimeConfirmed===true});
 return r.status==='reference'?'到職 '+person.hireDate+' · 本期法定 '+r.days+' 日（非餘額）｜'+r.periodStart+' ～ '+r.periodEnd:'到職 '+person.hireDate+' · '+r.reason;
}
export const ANNUAL_LEAVE_PAY_RULE=Object.freeze({leaveType:'annual',payMode:'full',deduction:0,legalArticle:'勞動基準法第39條',source:'https://laws.mol.gov.tw/FLAW/FLAWDOC01.aspx?flno=39&id=FL014930'});

// Observed attendance is not a complete leave ledger. Never infer zero from missing data.
export function annualLeaveUsageReference(grant,usage,{completeEightHourNoCarryoverConfirmed=false}={}){
 const base={recordedMinutes:null,remainingMinutes:null,remainingDays:null,status:'review'};
 if(grant?.status!=='reference'||!usage||usage.startDate!==grant.periodStart||usage.endDate!==grant.asOf||
  !Number.isSafeInteger(usage.recordedMinutes)||usage.recordedMinutes<0||!Array.isArray(usage.missingMonths)||!Array.isArray(usage.issues))return base;
 const observed={...base,recordedMinutes:usage.recordedMinutes};
 if(usage.missingMonths.length||usage.issues.length||completeEightHourNoCarryoverConfirmed!==true)return observed;
 const balance=grant.days*480-usage.recordedMinutes;
 if(balance<0)return {...observed,status:'over-grant'};
 return {...observed,status:'reference',remainingMinutes:balance,remainingDays:balance/480};
}
