// Excel-only formulas; no website salary inputs or server-side payroll.
export function payrollRateFormula(){
 return 'IFERROR(IF(AND(B5="月薪制",ISNUMBER(B6),SIGN(B6)=1,E5=""),B6/240,IF(AND(B5="時薪制",ISNUMBER(E5),SIGN(E5)=1,B6=""),E5,"")),"")';
}
export function payrollDetailPayFormula(row){
 const rate="'試算總覽'!$E$6",mode="'試算總覽'!$B$5";
 const work='ROUND((MIN(MAX(H'+row+',0),2)*4/3+MIN(MAX(H'+row+'-2,0),2)*5/3)*'+rate+',2)';
 const rest='ROUND((MIN(H'+row+',2)*4/3+MIN(MAX(H'+row+'-2,0),6)*5/3+MAX(H'+row+'-8,0)*8/3)*'+rate+',2)';
 const holiday='ROUND((8+MIN(MAX(G'+row+'-8,0),2)*4/3+MIN(MAX(G'+row+'-10,0),2)*5/3)*'+rate+',2)';
 return 'IF(IFERROR(AND(ISNUMBER('+rate+'),SIGN('+rate+')=1,ISNUMBER(G'+row+')),FALSE),IF(G'+row+'=0,0,IF(C'+row+'="一般工作日",'+work+',IF(C'+row+'="休息日",'+rest+',IF(AND(C'+row+'="國定假日／特休出勤",'+mode+'="月薪制"),'+holiday+',"")))),"")';
}
export function payrollHourlyBaseFormula(last){
 const rate="'試算總覽'!$E$6",sheet="'出勤明細'!";
 const criteria=sheet+'C9:C'+last+',"一般工作日",'+sheet+'M9:M'+last+',"已登記"';
 return 'IF(IFERROR(AND(B5="時薪制",ISNUMBER('+rate+'),SIGN('+rate+')=1,SIGN(COUNTIFS('+criteria+'))=1),FALSE),ROUND((SUMIFS('+sheet+'G9:G'+last+','+criteria+')-SUMIFS('+sheet+'H9:H'+last+','+criteria+'))*'+rate+',2),"")';
}

// Official standard employee schedules. Version by coverage month, never pay date.
// Only reference estimates; actual registered amounts and eligibility must be confirmed.
const PAYROLL_LABOR_2026=Object.freeze([29500,30300,31800,33300,34800,36300,38200,40100,42000,43900,45800]);
const PAYROLL_LABOR_2027=Object.freeze([30900,31800,33300,34800,36300,38200,40100,42000,43900,45800]);
const PAYROLL_HEALTH_2026=Object.freeze([...PAYROLL_LABOR_2026,48200,50600,53000,55400,57800,60800,63800,66800,69800,72800,76500,80200,83900,87600,92100,96600,101100,105600,110100,115500,120900,126300,131700,137100,142500,147900,150000,156400,162800,169200,175600,182000,189500,197000,204500,212000,219500,228200,236900,245600,254300,263000,273000,283000,293000,303000,313000]);
const PAYROLL_HEALTH_2027=Object.freeze([...PAYROLL_LABOR_2027,...PAYROLL_HEALTH_2026.slice(PAYROLL_LABOR_2026.length)]);
const PAYROLL_EMPLOYMENT_2027=Object.freeze([...PAYROLL_LABOR_2027,48200,50600]);
function annualInsuranceRules(year){
 if(year===2026)return {year,labor:PAYROLL_LABOR_2026,laborRate:0.115,employment:PAYROLL_LABOR_2026,employmentRate:.01,health:PAYROLL_HEALTH_2026,healthRate:.0517,minimumMonthly:29500,minimumHourly:196};
 if(year===2027)return {year,labor:PAYROLL_LABOR_2027,laborRate:0.12,employment:PAYROLL_EMPLOYMENT_2027,employmentRate:.01,health:PAYROLL_HEALTH_2027,healthRate:.0517,minimumMonthly:30900,minimumHourly:205};
 return null;
}
export function payrollInsuranceRules(start,end){
 if(typeof start!=='string'||!/^\d{4}-\d{2}-01$/.test(start)||typeof end!=='string'||end.slice(0,7)!==start.slice(0,7))return null;
 const year=Number(start.slice(0,4)),month=Number(start.slice(5,7));
 if(month<1||month>12||end!==start.slice(0,7)+'-'+String(new Date(Date.UTC(year,month,0)).getUTCDate()).padStart(2,'0'))return null;
 return annualInsuranceRules(year);
}
// HTML 參考級距不等於完整月保費適用資格；跨年仍須拆期人工核對。
export function payrollInsuranceReferenceRules(start,end){
 const valid=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 if(!valid(start)||!valid(end)||start>end||start.slice(0,4)!==end.slice(0,4))return null;
 const year=Number(start.slice(0,4));
 return annualInsuranceRules(year);
}
function payrollInsuranceGuard(parts){return 'IFERROR(AND('+parts.join(',')+'),FALSE)';}
function payrollInsuranceGradeGuard(cell,grades){return ['ISNUMBER('+cell+')','OR('+grades.map(n=>cell+'='+n).join(',')+')'];}
function payrollInsuranceLookup(grades){return 'LOOKUP(B28,{'+grades.map((_,i)=>i===0?1:grades[i-1]+1).join(',')+'},{'+grades.join(',')+'})';}
export function payrollInsuranceFormulas(start,end){
 const rules=payrollInsuranceRules(start,end);
 if(!rules)return {labor:'""',employment:'""',health:'""',suggested:'""'};
 const mode='B24="一般全月已核對"',laborGuard=payrollInsuranceGuard([mode,...payrollInsuranceGradeGuard('B25',rules.labor)]);
 const employmentCell=rules.year===2027?'B22':'B25',employmentGuard=payrollInsuranceGuard([mode,...payrollInsuranceGradeGuard(employmentCell,rules.employment)]);
 const healthGuard=rules.health&&payrollInsuranceGuard([mode,...payrollInsuranceGradeGuard('B26',rules.health),'ISNUMBER(B27)','NOT(SIGN(B27)=-1)','NOT(SIGN(3-B27)=-1)','B27=INT(B27)']);
 const suggestionGuard=payrollInsuranceGuard([mode,'ISNUMBER(B28)','SIGN(B28)=1','B28=INT(B28)']);
 return {
  labor:'IF('+laborGuard+',ROUND(B25*'+rules.laborRate+'*0.2,0),"")',
  employment:'IF('+employmentGuard+',ROUND('+employmentCell+'*0.01*0.2,0),"")',
  health:rules.health?'IF('+healthGuard+',ROUND(B26*0.0517*0.3,0)*(1+B27),"")':'""',
  suggested:'IF('+suggestionGuard+',"勞保 "&'+payrollInsuranceLookup(rules.labor)+'&'+(rules.health?'" / 健保 "&'+payrollInsuranceLookup(rules.health):'" / 健保待確認"')+',"")'
 };
}
export function payrollConfirmedDeductionFormula(){
 return 'IF(IFERROR(AND(COUNT(B30:B36)=7,NOT(SIGN(MIN(B30:B36))=-1)),FALSE),ROUND(SUM(B30:B36),2),"")';
}

// Five adjacent grade references around the statutory ceiling-mapped grade.
// This is not a list of legally interchangeable choices; the actual declared grade is separate.
export function payrollGradeCandidatesFormula(grades,column){
 if(!grades||grades.length<5)return '""';
 const thresholds='{'+grades.map((_,i)=>i===0?1:grades[i-1]+1).join(',')+'}';
 const start='MAX(1,MIN('+(grades.length-4)+',MATCH(B28,'+thresholds+',1)-2))';
 const range='$'+column+'$50:$'+column+'$'+(49+grades.length);
 const values=Array.from({length:5},(_,i)=>'INDEX('+range+','+start+'+'+i+')').join('&" / "&');
 return 'IF(IFERROR(AND(B24="一般全月已核對",ISNUMBER(B28),SIGN(B28)=1,B28=INT(B28)),FALSE),'+values+',"")';
}
export function payrollMonthlyBaseReferenceFormula(start,end){
 const month=typeof start==='string'&&/^\d{4}-\d{2}-01$/.test(start)?Number(start.slice(5,7)):0;
 const whole=month>=1&&month<=12&&end===start.slice(0,7)+'-'+String(new Date(Date.UTC(Number(start.slice(0,4)),month,0)).getUTCDate()).padStart(2,'0');
 return whole?'IF(IFERROR(AND(B5="月薪制",ISNUMBER(E6),SIGN(E6)=1),FALSE),ROUND(B6,2),"")':'""';
}
export function payrollOrdinaryHoursFormula(last){
 const sheet="'出勤明細'!",criteria=sheet+'C9:C'+last+',"一般工作日",'+sheet+'M9:M'+last+',"已登記"';
 return 'IF(SIGN(COUNTIFS('+criteria+'))=1,ROUND(SUMIFS('+sheet+'G9:G'+last+','+criteria+')-SUMIFS('+sheet+'H9:H'+last+','+criteria+'),2),"")';
}
export function payrollConfirmedGrossFormula(){
 return 'IF(IFERROR(AND(COUNT(B13:B15)=3,NOT(SIGN(MIN(B13:B15))=-1)),FALSE),ROUND(SUM(B13:B15),2),"")';
}

export function payrollWageStatusFormula(){
 return 'IF(IFERROR(AND(ISNUMBER(E6),SIGN(E6)=1),FALSE),"基準有效",IF(IFERROR(AND(NOT(B6=""),NOT(E5="")),FALSE),"兩欄皆有值，請清空非使用欄","請依薪制填正數，另一欄留白"))';
}
export function payrollSelectedWageFormula(){
 const s="'試算總覽'!";
 return 'IF(IFERROR(AND(ISNUMBER('+s+'E6),SIGN('+s+'E6)=1),FALSE),IF('+s+'B5="月薪制",'+s+'B6,'+s+'E5),"")';
}
export const PAYROLL_LEAVE_REVIEW_OPTIONS=Object.freeze(['待核對','全薪已核','部分給薪已核','不給薪已核','其他方式已核']);
export function payrollLeaveReviewStatusFormula(first,last,annualRows=[]){
 if(last<first)return '"無已登記請假；仍須核對缺漏"';
 const range='C'+first+':C'+last;
 const done=PAYROLL_LEAVE_REVIEW_OPTIONS.slice(1).map(v=>'COUNTIF('+range+',"'+v+'")').join('+');
 const all='('+done+')='+String(last-first+1),guard=annualRows.length?'AND('+[all,...annualRows.map(n=>'C'+n+'="全薪已核"')].join(',')+')':all;
 return 'IFERROR(IF('+guard+',"已逐筆核對；金額另核定","尚有請假給薪待核對"),"尚有請假給薪待核對")';
}
