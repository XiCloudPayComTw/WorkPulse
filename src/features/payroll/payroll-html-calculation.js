// 此函式會原樣嵌入離線文件，不可使用外部閉包。未知與零嚴格分離；月薪本薪自動連動須明確核對適用條件；保費、加給、其他項目仍由會計核定。
export function calculatePayrollSnapshot(report,input,insurance){
 const money=v=>typeof v==='number'||typeof v==='string'&&v.trim()!==''?Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1e9?Math.round(Number(v)*100)/100:null:null;
 const positive=v=>{const n=money(v);return n>0?n:null;};
 const rounded=n=>Math.round((n+Number.EPSILON)*100)/100;
 const sum=xs=>xs.some(x=>x===null)?null:rounded(xs.reduce((a,b)=>a+b,0));
 const mode=input.mode==='hourly'?'hourly':input.mode==='monthly'?'monthly':'';
 // 正常工時工資先核對；全勤的約定額不能因請假扣減而降低加班費基準。
 const wage=positive(input.wage),allowance=money(input.allowance),target=money(input.attendanceTarget),attBonus=money(input.attendanceBonus);
 const bonusTotal=sum([money(input.bonus),money(input.otherGross)]);
 // 工資性質是既有給付中的分類，不得再次計入應發；舊文件仍接受原本的分類金額。
 const additional=input.regularAdditionalMode==='all'?bonusTotal:input.regularAdditionalMode==='none'?0:input.regularAdditionalMode===''?(bonusTotal===0?0:null):money(input.regularAdditional);
 const additions=allowance===null||target===null||attBonus===null||additional===null?null:allowance+Math.max(target,attBonus)+additional;
 const hourlyBasis=positive(input.hourlyRegularRate);
 const rate=input.wageBasisChecked!==true||wage===null||!mode||additions===null?null:mode==='monthly'?(wage+additions)/240:additions===0?wage:hourlyBasis!==null&&hourlyBasis>=wage?hourlyBasis:null;
 const start=report.startDate,end=report.endDate;
 const fullMonth=/^\d{4}-\d{2}-01$/.test(start)&&start.slice(0,7)===end.slice(0,7)&&Number(end.slice(8))===new Date(Date.UTC(Number(start.slice(0,4)),Number(start.slice(5,7)),0)).getUTCDate()&&!report.isPartialMonth;
 const clock=x=>{const m=/^(\d{1,2}):([0-5]\d)$/.exec(String(x??'').trim());return m&&Number(m[1])<24?Number(m[1])*60+Number(m[2]):null;};
 const validMinute=x=>Number.isInteger(x)&&x>=0&&x<=1440;
 const totals={work:0,ordinary:0,ot:0,annual:0,otherLeave:0,missing:0,review:0,valid:0,actualDays:0,recordedWork:0,recordedOT:0,recordedDays:0,workdayOT:0,restWork:0,holidayWork:0,annualDays:0,otherLeaveDays:0};
 const leaves=Object.create(null),leaveDays=Object.create(null),daysByType=Object.create(null);
 const rows=report.rows.map(r=>{
  if(r.status==='未登記'){totals.missing++;return {...r,reference:null,formula:'未登記；不推定缺勤或零工時'};}
  const w=r.workedMinutes,o=r.overtimeMinutes,l=r.leaveMinutes;
  if(validMinute(w)&&validMinute(o)&&o<=w){totals.recordedWork+=w;totals.recordedOT+=o;if(w>0)totals.recordedDays++;}
  const valid=[w,o,l,r.breakMinutes].every(validMinute)&&w<=720&&o<=w&&l<=720&&!(l&&(!r.leaveType||r.leaveType==='none'))&&!(r.leaveType==='annual'&&l+w>720)&&['workday','rest','holiday','weekly'].includes(r.dayType)&&!(w&&(clock(r.startTime)===null||clock(r.endTime)===null||clock(r.endTime)<=clock(r.startTime)))&&r.status==='已登記'&&!r.issues?.length;
  if(valid){totals.valid++;totals.work+=w;totals.ot+=o;if(w)totals.actualDays++;if(r.dayType==='workday'){totals.ordinary+=w-o;totals.workdayOT+=o;}if(r.dayType==='rest')totals.restWork+=w;if(r.dayType==='holiday')totals.holidayWork+=w;daysByType[r.dayType]=(daysByType[r.dayType]||0)+1;
   if(l){const key=r.leaveType==='annual'?'特別休假':r.leaveLabel||r.leaveType;leaves[key]=(leaves[key]||0)+l;leaveDays[key]=(leaveDays[key]||0)+1;if(r.leaveType==='annual'){totals.annual+=l;totals.annualDays++;}else{totals.otherLeave+=l;totals.otherLeaveDays++;}}}
  let reference=null,formula=w>720?'實際工時超過 12 小時，保留全部工時；加班費須人工核算':'人工核對：紀錄異常或適用條件未確認';
  if(valid){
   if(!w){reference=0;formula='無實際出勤；有薪假另見請假與本薪，不產生加班';}
   else if(r.dayType==='weekly')formula='例假出勤：僅法定例外，工資及補假人工核對';
   else if(r.dayType!=='workday'&&mode==='hourly')formula='時薪休息日／假日：依約定及已給工資人工核對';
   else if(rate===null)formula='先選擇薪制並輸入工資基準';
   else if(r.dayType==='workday'&&o===Math.max(0,w-480)&&o<=240){
    reference=rounded(rate*(Math.min(o/60,2)*4/3+Math.max(o/60-2,0)*5/3));
    formula='延時 '+o/60+' h：'+Math.min(o/60,2)+' × 4/3 + '+Math.max(o/60-2,0)+' × 5/3，乘時薪基準 '+rounded(rate);
   }else if(r.dayType==='rest'&&mode==='monthly'){
    reference=rounded(rate*(Math.min(w/60,2)*4/3+Math.min(Math.max(w/60-2,0),6)*5/3+Math.max(w/60-8,0)*8/3));
    formula='休息日 '+w/60+' h：'+Math.min(w/60,2)+' × 4/3 + '+Math.min(Math.max(w/60-2,0),6)+' × 5/3 + '+Math.max(w/60-8,0)+' × 8/3，乘 '+rounded(rate);
   }else if(r.dayType==='holiday'&&mode==='monthly'){
    const extra=Math.max(0,w/60-8);
    reference=rounded(rate*(8+Math.min(extra,2)*4/3+Math.max(extra-2,0)*5/3));
    formula='原薪外加 8 h + '+Math.min(extra,2)+' × 4/3 + '+Math.max(extra-2,0)+' × 5/3，乘 '+rounded(rate)+'；適用一般月薪且法定假日合法出勤';
   }
  }
  if(!valid||r.dayType==='weekly'&&w>0||mode==='hourly'&&r.dayType!=='workday'&&w>0||valid&&r.dayType==='workday'&&o!==Math.max(0,w-480))totals.review++;
  return {...r,reference,formula,valid};
 });
 const known=rounded(rows.reduce((n,r)=>n+(r.reference??0),0)),pending=rows.filter(r=>r.reference===null).length;
 // 部分期間預設人工；若確實依約全額給付，須額外明確確認及原因。
 const autoEligible=mode==='monthly'&&wage!==null&&!String(report.rosterReview||'').includes('期中到職');
 const partialConfirmed=fullMonth||input.baseMode==='auto'&&input.partialBaseChecked===true&&!!String(input.partialBaseReason||'').trim();
 const baseRef=wage===null?null:mode==='monthly'&&partialConfirmed?wage:mode==='hourly'?rounded(wage*(totals.ordinary+totals.annual)/60):null;
 const explicitMode=input.baseMode==='manual'||input.baseMode==='auto'?input.baseMode:null;
 const baseMode=explicitMode||(!autoEligible||!fullMonth||money(input.base)!==null&&money(input.base)!==baseRef?'manual':'auto');
 const amounts={};for(const key of ['base','overtime','allowance','attendanceBonus','bonus','otherGross','labor','employment','health','leaveDeduct','pension','tax','otherDeduct'])amounts[key]=money(input[key]);
 if(baseMode==='auto')amounts.base=autoEligible&&partialConfirmed?baseRef:null;
 const gross=sum(['base','overtime','allowance','attendanceBonus','bonus','otherGross'].map(k=>amounts[k]));
 const deduction=sum(['labor','employment','health','leaveDeduct','pension','tax','otherDeduct'].map(k=>amounts[k]));
 const net=gross===null||deduction===null?null:rounded(gross-deduction);
 // 分別選擇申報級距；非標準級距可登錄但不套用一般費率。
 const grade=(key,grades)=>{const selected=input[key],manual=selected==='other',value=money(manual?input[key+'Other']:selected);return {value,standard:!manual&&!!grades?.includes(value)};};
 const laborGrade=grade('laborGrade',insurance?.labor),healthGrade=grade('healthGrade',insurance?.health);
 const employmentGrade=insurance?.year===2026?laborGrade:grade('employmentGrade',insurance?.employment);
 const dependents=money(input.dependents),declared=positive(input.insuranceWage);
 // 查表可先用約定月薪作暫列參考；實際申報額及完整月資格須另行核對。
 const referenceWage=declared??(mode==='monthly'?wage:null);
 const suggested=grades=>referenceWage!==null&&grades?.length?(grades.find(g=>g>=referenceWage)??grades.at(-1)):null;
 const candidates=grades=>{
  const n=suggested(grades);if(n===null)return [];
  const start=Math.max(0,Math.min(grades.length-5,grades.indexOf(n)-2));
  return grades.slice(start,start+5);
 };
 const standard=input.standardInsurance===true&&fullMonth&&insurance;
 const laborValid=!!standard&&laborGrade.standard,healthValid=!!standard&&healthGrade.standard,employmentValid=!!standard&&employmentGrade.standard;
 const laborRate=insurance?.laborRate??null,employmentRate=insurance?.employmentRate??([2026,2027].includes(insurance?.year)? .01:null);
 const healthRate=insurance?.health?.length?(insurance.healthRate??(insurance.year===2026?.0517:null)):null;
 const ins={labor:laborValid?Math.round(laborGrade.value*laborRate*.2):null,
  employment:employmentValid&&employmentRate!==null?Math.round(employmentGrade.value*employmentRate*.2):null,
  health:healthValid&&healthRate!==null&&Number.isInteger(dependents)&&dependents>=0&&dependents<=3?Math.round(healthGrade.value*healthRate*.3)*(1+dependents):null};
 const employer={labor:laborValid?Math.round(laborGrade.value*laborRate*.7):null,
  employment:employmentValid&&employmentRate!==null?Math.round(employmentGrade.value*employmentRate*.7):null,
  health:healthValid&&healthRate!==null?Math.round(healthGrade.value*healthRate*.6*1.56):null,
  pension:money(input.employerPension),occupational:money(input.employerOccupational),other:money(input.employerOther)};
 const employerSum=sum(Object.values(employer)),cost=gross!==null&&amounts.leaveDeduct!==null&&gross>=amounts.leaveDeduct&&employerSum!==null?rounded(gross-amounts.leaveDeduct+employerSum):null;
 const insuranceDetails={laborGrade,employmentGrade,healthGrade,declared,dependents,laborRate,employmentRate,healthRate,referenceWage,referenceSource:declared!==null?'declared':referenceWage!==null?'wage':null,laborSuggested:suggested(insurance?.labor),employmentSuggested:suggested(insurance?.employment),employmentCandidates:candidates(insurance?.employment),healthSuggested:suggested(insurance?.health??insurance?.healthDraft),laborCandidates:candidates(insurance?.labor),healthCandidates:candidates(insurance?.health??insurance?.healthDraft),healthProvisional:!!insurance?.healthDraft&&!insurance?.health};
 // 應出勤參考需由會計確認，特殊班表接受人工輸入；不以實際紀錄推定班表。
 const expectedDays=money(input.expectedDays),expectedHours=money(input.expectedHours);
 const scheduleChecked=input.scheduleChecked===true&&expectedDays!==null&&Number.isInteger(expectedDays)&&expectedDays<=report.days&&expectedHours!==null&&expectedHours<=report.days*24;
 const verifiedSchedule=scheduleChecked&&input.scheduleMode==='auto'&&report.scheduleReference&&expectedDays===report.scheduleReference.days&&expectedHours===report.scheduleReference.hours;
 const workDates=verifiedSchedule?new Set(report.scheduleReference.workDates):null;
 const missingToReview=workDates?rows.filter(r=>r.status==='未登記'&&workDates.has(r.date)).length:totals.missing;
 // 不將正常休息日當作有效工作或計薪零值；只從待核對清單排除已核對班表的休息日。
 for(const r of rows)if(r.status==='未登記'&&workDates&&!workDates.has(r.date)){r.scheduledOff=true;r.formula='班表為休息日／例假／假日，未登記；不推定實際出勤。';}
 const pendingReview=pending-(totals.missing-missingToReview);
 const realDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 const annualValues=['annualAllowance','annualUsed','annualCarry','annualSettlement','annualAdjustment'].map(k=>money(input[k]));
 const annualComplete=input.annualChecked===true&&realDate(input.annualStart)&&realDate(input.annualEnd)&&input.annualStart<=input.annualEnd&&annualValues.every(x=>x!==null)&&String(input.annualNote||'').trim()!=='';
 const balance=annualComplete?rounded(annualValues[0]+annualValues[2]+annualValues[4]-annualValues[1]-annualValues[3]):null;
 const annualTotal=annualComplete?rounded(annualValues[0]+annualValues[2]+annualValues[4]):null;
 const minimum=mode==='monthly'?insurance?.minimumMonthly:mode==='hourly'?insurance?.minimumHourly:null;
 const normalWage=rate===null?null:mode==='monthly'?rate*240:rate;
 const minimumWarning=minimum!=null&&normalWage!==null&&normalWage<minimum?'正常工時工資基準低於 '+insurance.year+' 年最低工資參考；請確認全時／部分工時及法定適用條件，不含加班、不得擅自補扣。':'';
 const errors=[];
 if(rate===null)errors.push('請核對薪制與完整正常工時工資基準（含固定津貼、全勤及其他工資性給付）');
 if(target===null)errors.push('全勤約定額必須填寫，不適用填 0');
 if(target!==null&&target>0&&input.attendancePolicyChecked!==true)errors.push('請核對全勤制度及法定不得扣發的假別；不得任意扣全勤');
 if(target===0&&attBonus>0)errors.push('全勤約定額為 0，但有全勤給付，請核對');
 if(additional!==null&&additional>0&&bonusTotal!==null&&additional>bonusTotal)errors.push('其他工資性給付不可超過獎金及其他應發合計');
 if(!realDate(input.payDate)||input.payDate<end)errors.push('發薪日須有效且不早於結算結束日');
 if(baseMode==='auto'&&!autoEligible)errors.push('沿用約定月薪須為有效月薪且非期中到職；請核對薪制或切換人工核定');
 if(baseMode==='auto'&&autoEligible&&input.baseConditionChecked!==true)errors.push('須確認原約定月薪本期適用，否則人工核定');
 if(baseMode==='auto'&&autoEligible&&!partialConfirmed)errors.push('非完整月份：須確認本期約定全額給付並填寫原因，否則人工核定');
 if(baseMode==='manual'&&!String(input.baseReason||'').trim())errors.push('人工核定本薪須填寫原因（請假扣款前）');
 if(baseMode==='manual'&&amounts.leaveDeduct>0&&input.leaveSeparateChecked!==true)errors.push('人工本薪與其他假別扣款須確認未重複扣薪');
 if(gross===null||deduction===null)errors.push('每個核定金額均須填寫（不適用填 0）');
 if(net!==null&&net<0)errors.push('扣款大於應發，請核對');
 if(input.annualChecked===true&&(!annualComplete||balance<0))errors.push('特休帳本核對資料不完整或餘額為負，請更正或取消完整核對');
 if(!totals.otherLeave&&amounts.leaveDeduct!==null&&amounts.leaveDeduct!==0)errors.push('未有有效其他假別，其他假別扣款須為 0；不得扣特休');
 if(rows.some(r=>r.workedMinutes>720)&&input.longWorkReviewed!==true)errors.push('請確認超過 12 小時的實際工作紀錄及人工核算結果');
 if(input.reviewChecked!==true||!String(input.reviewNote||'').trim())errors.push('會計須核對出勤、工資條件、特休及保險，並記錄核對依據');
 return {mode,wage,rate,minimum,minimumWarning,regularAdditional:additional,fullMonth,autoEligible,baseMode,totals,leaves,leaveDays,daysByType,rows,known,pending,baseRef,amounts,gross,deduction,net,ins,insuranceDetails,employer,employerSum,cost,scheduleChecked,missingToReview,pendingReview,expectedDays:scheduleChecked?expectedDays:null,expectedHours:scheduleChecked?expectedHours:null,annualComplete,annualTotal,balance,errors,confirmed:input.confirmed===true&&errors.length===0};
}
