import {ANNUAL_LEAVE_PAY_RULE} from '../attendance/annual-leave.js';
import {buildStyledXlsx} from '../../shared/xlsx.js';
import {payrollRateFormula,payrollDetailPayFormula,payrollHourlyBaseFormula,payrollInsuranceRules,payrollInsuranceFormulas,payrollConfirmedDeductionFormula,payrollGradeCandidatesFormula,payrollMonthlyBaseReferenceFormula,payrollOrdinaryHoursFormula,payrollConfirmedGrossFormula,payrollWageStatusFormula,payrollSelectedWageFormula,PAYROLL_LEAVE_REVIEW_OPTIONS,payrollLeaveReviewStatusFormula} from './excel/formulas.js';
import {DAY_TYPES,LEAVE_TYPES} from '../attendance/attendance.js';
const c=(v,s=6)=>({v,s});
const f=(formula,cached,s=7)=>({f:formula,cached,s});
const blank=(n=14)=>Array(n).fill(undefined);
const put=(rows,number,values)=>{rows[number-1]=[...values];};
const group=(rows,row,start,end,value,style)=>{const line=rows[row-1]||blank();line[start-1]=c(value,style);rows[row-1]=line;};
const fmt=(iso)=>iso.replace(/-/g,'/');
// Conservative CJK width estimate; preserve the entire value even if Excel reaches its row height limit.
function payrollTextHeight(value,columns){
 const lines=String(value||'').split('\n');
 const lineCount=lines.reduce((n,line)=>{
  const units=Array.from(line).reduce((w,ch)=>w+(ch.codePointAt(0)<=127?1:2),0);
  return n+Math.max(1,Math.ceil(units/columns));
 },0);
 return Math.min(409,Math.max(30,lineCount*16+12));
}
const numeric=(minutes)=>minutes===null?null:minutes/60;
function makeDetail(report){
 const rows=[],detailHeights={1:37,2:34,4:26,5:34,7:32,8:40};
 put(rows,1,[c('WORKPULSE  /  ATTENDANCE DETAIL',1)]);
 put(rows,2,[c('員工：'+report.employeeName+'   |   期間：'+fmt(report.startDate)+' — '+fmt(report.endDate),2)]);
 put(rows,4,[c('每日出勤及加班費試算明細',3)]);
 put(rows,5,[c('依「試算總覽」薪制及工資基準試算；時薪制國定假日／特休出勤、例假、特殊班表及請假給薪須人工核對。',15)]);
 put(rows,7,[c('列有出勤紀錄的日期才能列入工時；未登記日期不可推定為缺勤、休假或零工時。',15)]);
 put(rows,8,['日期','星期','日別','上班','下班','休息（分鐘）','實際工時（h）','加班時數（h）','加班費（NT$）','請假類型','請假時數（h）','備註','資料狀態','修訂版本'].map(v=>c(v,4)));
 report.rows.forEach((r,index)=>{
  const row=index+9,zebra=index%2?6:5,number=index%2?8:7,money=index%2?10:9;
  detailHeights[row]=Math.max(36,payrollTextHeight([r.notes,...(r.issues||[])].filter(Boolean).join('；'),32));
  if(r.status==='未登記'){
   put(rows,row,[c(r.date,11),c('週'+r.weekday,11),c('—',11),c('',11),c('',11),
    c('',11),c('',11),c('',11),c('',11),c('',11),c('',11),
    c('此日期尚無出勤資料',11),c('未登記',11),c('',11)]);
  }else{
   const pay=r.status==='需人工核對'?c('',11):f(payrollDetailPayFormula(row),r.pay,money);
   put(rows,row,[c(r.date,zebra),c('週'+r.weekday,zebra),c(r.dayTypeLabel,zebra),
    c(r.startTime||'—',zebra),c(r.endTime||'—',zebra),
    c(r.breakMinutes,number),c(numeric(r.workedMinutes),number),
    c(numeric(r.overtimeMinutes),number),pay,c(r.leaveLabel||'—',zebra),
    c(numeric(r.leaveMinutes),number),c([r.notes,...(r.issues||[])].filter(Boolean).join('；')||'—',zebra),
    c(r.status,r.status==='需人工核對'?11:zebra),c(r.revision,number)]);
  }
 });
 const last=report.rows.length+8,totals=last+2;
 put(rows,totals,[c('總計（已登記）',17),undefined,undefined,undefined,undefined,undefined,
  f('SUM(G9:G'+last+')',report.workHours,18),f('SUM(H9:H'+last+')',report.overtimeHours,18),
  f(report.exportOnly?'IF(IFERROR(AND(ISNUMBER(\'試算總覽\'!$E$6),SIGN(\'試算總覽\'!$E$6)=1,SIGN(COUNT(I9:I'+last+'))=1),FALSE),SUM(I9:I'+last+'),"")':'SUM(I9:I'+last+')',report.knownPaySubtotal,17),undefined,
  f('SUM(K9:K'+last+')',report.leaveHours,18),undefined,c(report.manualReviewDays?'另有人工核對項目':'已列示有效資料',17)]);
 put(rows,totals+2,[c('注意：此檔為出勤及加班費試算，非實際薪資明細或已核准之加班費。未登記與人工核對項目不代表零元。',15)]);
 return {name:'出勤明細',rows,widths:[15,8,23,10,10,13,13,13,17,15,13,38,16,10],
  merges:['A1:N1','A2:N2','A4:N4','A5:N5','A7:N7','A'+(totals+2)+':N'+(totals+2)],
  heights:{...detailHeights,[totals]:40,[totals+2]:40},
  freezeRows:8,autoFilter:'A8:N'+last,landscape:true,protect:report.exportOnly,totalRow:totals,lastDataRow:last};
}
function makeSummary(report,detail){
 const rows=[],last=detail.lastDataRow;
 put(rows,1,[c('WORKPULSE  /  PAYROLL ESTIMATE',1)]);
 put(rows,2,[c('出勤與加班費試算報表   •   CONFIDENTIAL  /  會計核對用',2)]);
 put(rows,4,[c('人員',12),c(report.employeeName,3),undefined,c('試算期間',12),
  c(fmt(report.startDate)+' — '+fmt(report.endDate),3),undefined,undefined,
  c('建立日期',12),c(report.generatedAt.slice(0,10),3)]);
 put(rows,5,[c('計薪制度',12),c('月薪制',20),undefined,c('時薪輸入（NT$／h）',12),c('',16),undefined,c('只填所選薪制的金額；切換時清空另一欄。',15)]);
 put(rows,6,[c('月薪輸入（NT$／月）',12),c(report.exportOnly?'':report.monthlyWage,16),undefined,c('換算時薪（NT$）',12),
  f(payrollRateFormula(),report.hourlyWage,9),undefined,c('資料狀態',12),c(report.manualReviewDays?'部分人工核對':report.missingDays?'含未登記':'已全部登記',11)]);
 put(rows,7,[c('發薪日期',12),c(report.payDate||'未指定',6),undefined,c('基準檢查',12),f(payrollWageStatusFormula(),null,11)]);
 put(rows,8,[c('本次試算重點',3)]);
 put(rows,9,[c('實際上班總時數',12),undefined,undefined,c('加班總時數',12),undefined,undefined,
  c('已計算加班費（NT$）',12),undefined,undefined,c('請假總時數',12)]);
 put(rows,10,[f("'出勤明細'!G"+detail.totalRow,report.workHours,13),undefined,undefined,
  f("'出勤明細'!H"+detail.totalRow,report.overtimeHours,13),undefined,undefined,
  f(report.exportOnly?'IF(ISNUMBER(\'出勤明細\'!I'+detail.totalRow+'),\'出勤明細\'!I'+detail.totalRow+',"")':"'出勤明細'!I"+detail.totalRow,report.knownPaySubtotal,14),undefined,undefined,
  f("'出勤明細'!K"+detail.totalRow,report.leaveHours,13)]);
 put(rows,12,[c('時薪制正常工時本薪（部分）',12),undefined,undefined,f(payrollHourlyBaseFormula(last),null,14),undefined,undefined,c('只含有效一般工作日的非加班工時；假日、請假及特殊班表另核。',15)]);
 put(rows,13,[c('已登記天數',12),c(report.recordedDays,13),undefined,c('未登記天數',12),c(report.missingDays,report.missingDays?11:13),
  undefined,c('需人工核對',12),c(report.manualReviewDays,report.manualReviewDays?11:13),
  undefined,c('範圍日數',12),c(report.days,13)]);
 put(rows,14,[c('請假換算天數',12),c(report.leaveDays,13),undefined,c(report.exportOnly?'實際出勤天數':'預估應上班天數',12),c(report.exportOnly?report.workedDays:report.estimatedWorkingDays,13),undefined,
  c('說明',12),c(report.exportOnly?'依實際紀錄計算；未登記不推定缺勤或休假':'週一至週五估算；尚未扣國定假日、調班與輪班',15)]);
 put(rows,16,[c('試算限制與核對提醒',3)]);
 put(rows,18,[c('01',12),c('缺少紀錄',3),c('本次範圍有 '+report.missingDays+' 天未登記。這些日期不視為無出勤，不列入已計算工時。',15)]);
 put(rows,20,[c('02',12),c('特殊日別',3),c(report.manualReviewDays?'有 '+report.manualReviewDays+' 天須人工核算。總加班費顯示已能計算部分，尚非最終給付總額。':'例假、調移國定假日、變形工時及跨日特殊情況須人工確認。',15)]);
 put(rows,22,[c('03',12),c('資料保密',3),c('月薪及本次試算只存於下載的 Excel 檔案，不回寫 WorkPulse／Google Sheets。此檔含敏感資料，請妥善保管。',15)]);
 put(rows,24,[c('04',12),c('試算依據',3),c('月薪 B6 ÷ 240；時薪 E5 直接使用。時薪假日、請假給薪、週工時與特殊班表須人工核對。',15)]);
 // Grade hints are computed in the third sheet from the separately confirmed monthly wage.
 const hint=n=>f("IF('計算依據'!C"+n+"=\"\",\"\",'計算依據'!C"+n+")",null,6);
 put(rows,25,[c('勞保鄰近級距',12),hint(47),undefined,undefined,undefined,undefined,c('在第三頁確認投保薪資；候選不是可任選級距。',15)]);
 put(rows,26,[c('健保鄰近級距',12),hint(48),undefined,undefined,undefined,undefined,c('未支援期間不估算；實際級距以申報資料為準。',15)]);
 put(rows,27,[c('核算總結',3)]);
 put(rows,28,[c('已計算加班費',12),f(report.exportOnly?'IF(ISNUMBER(\'出勤明細\'!I'+detail.totalRow+'),\'出勤明細\'!I'+detail.totalRow+',"")':"'出勤明細'!I"+detail.totalRow,report.knownPaySubtotal,14),
  undefined,c('最終加班費',12),c(report.manualReviewDays||report.missingDays?'有缺漏／人工核對項目':'請依公司核薪流程確認',11)]);
 put(rows,29,[c('整月月薪參考',12),f(payrollMonthlyBaseReferenceFormula(report.startDate,report.endDate),null,14),undefined,c('一般工作日正常工時',12),f(payrollOrdinaryHoursFormula(last),null,13),undefined,c('僅參考，不自動扣假或推定未登記缺勤；時薪本薪見第12列。',15)]);
 put(rows,31,[c('注意：若報表中存在未登記日、未核准加班、調班或特殊日別，請核對完整資料後再確認應給付金額。',15)]);
 return {name:'試算總覽',rows,widths:[19,20,10,20,20,10,20,17,10,19,12,10,8,8],
  merges:['A1:N1','A2:N2','B4:C4','E4:G4','I4:N4','B5:C5','E5:F5','G5:N5','B6:C6','E6:F6','H6:K6','B7:C7','E7:N7',
   'A8:N8','A9:C9','D9:F9','G9:I9','J9:L9',
   'A10:C11','D10:F11','G10:I11','J10:L11','A12:C12','D12:F12','G12:N12',
   'A16:N16','C18:N18','C20:N20','C22:N22','C24:N24',
   'H14:N14','B25:F25','G25:N25','B26:F26','G26:N26','A27:N27','B28:C28','E28:N28','B29:C29','E29:F29','G29:N29','A31:N31'],
  heights:{1:39,2:29,4:payrollTextHeight(report.employeeName,26),5:32,6:34,7:34,8:29,9:34,10:36,12:40,13:34,14:36,16:28,18:35,20:35,22:35,24:35,25:32,26:32,27:26,28:40,29:42,31:36},
  landscape:true,fitHeight:1,validations:[{ref:'B5',values:['月薪制','時薪制']}],protect:report.exportOnly};
}
function makeBasis(report){
 const rows=[];
 put(rows,1,[c('WORKPULSE  /  CALCULATION RULES',1)]);
 put(rows,2,[c('加班費計算基準與試算限制',2)]);
 const clauses=[
  ['月薪制時薪','符合工資定義的月薪工資總額 ÷ 240','用來推算平日每小時工資基準；特殊計薪需另行核對'],
  ['時薪制','一般工作日正常工時 × 時薪；延長及休息日依適用倍率試算','國定假日/特休、週逾40小時、請假給薪及補休等另核；不是完整薪資'],
  ['平日延長工時','第 1–2 小時 × 4/3；第 3–4 小時 × 5/3','依勞基法第 24 條'],
  ['休息日出勤','第 1–2 小時 × 4/3；第 3–8 小時 × 5/3；第 9–12 小時 × 8/3','依勞基法第 24 條相關規定'],
  ['國定假日／特別休假','月薪制 8 小時內另加一日工資；超過 8 小時部分按延長工時倍率計算','國定假日經合法調移者須重判日別'],
  ['例假出勤','原則不得安排工作；符合法定例外才可另行核算','本次報表標為需人工核對，不自動當成 0 元'],
  ['休息時間','只有未提供勞務的休息分鐘數才可扣除','跨午夜需注意兩個日期不同假日的情形'],
  ['資料未登記','不代表沒有上班，也不代表零工時','須與實際打卡紀錄、核准加班單核對'],
  ['請假計算','請假時數按分鐘累計，以 8 小時折算 1 天','實際計算仍須符合公司合法班表及請假制度'],
  ['本次試算日期',fmt(report.startDate)+' — '+fmt(report.endDate),'依會計於網站中確認的區間，不會自動跨期合併薪資'],
  ['保密與保存','薪資與金額只存在匯出的這份 Excel，網站未保存。','請限制檔案權限、避免公開分享']
 ];
 put(rows,4,[c('項目',4),c('公式／原則',4),c('適用條件或提醒',4)]);
 clauses.forEach((p,i)=>put(rows,5+i,p.map(v=>c(v,i%2?6:5))));
 put(rows,17,[c('官方參考資料',3)]);
 put(rows,18,[c('勞動部加班費試算系統',12),c('https://calcr2.mol.gov.tw/Index',15)]);
 put(rows,19,[c('勞動基準法第 24 條',12),c('https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0030001',15)]);
 put(rows,21,[c('本表不是正式薪資單。下方保費僅一般全月受僱者參考；實際應扣金額須逐項核定，不自動採用試算。',11)]);
 const insurance=payrollInsuranceFormulas(report.startDate,report.endDate),rules=payrollInsuranceRules(report.startDate,report.endDate);
 if(rules?.year===2027)put(rows,22,[c('已申報就保級距（鄰近5級見右）',12),c('',16),f(payrollGradeCandidatesFormula(rules.employment,'C'),null,6)]);
 put(rows,23,[c('勞健保及其他扣項｜會計核對區（NT$）',3)]);
 put(rows,24,[c('適用條件',12),c('人工核對',20),c(rules?rules.year+' 年；僅一般全月投保、勞保與就保均適用、健保一般受僱者且無補助。確認後選一般全月已核對。':'非已支援的完整曆月；全部依實際帳單人工核定。',15)]);
 put(rows,25,[c('已申報勞保級距',12),c('',16),c('填實際月投保薪資，不是本薪；一般級距：'+(rules?.labor.join('、')||'待人工確認'),15)]);
 put(rows,26,[c('已申報健保級距',12),c('',16),c(rules?.health?'依實際月投保金額填寫（'+rules.health[0]+'～313,000）；非有效級距不試算。':'此期間健保級距尚未收錄／待官方確認；不沿用舊表。',15)]);
 put(rows,27,[c('健保計費眷口',12),c('',16),c('填實際計費眷口 0～3；本人另計。補助、轉保、特殊計費須人工核對。',15)]);
 put(rows,28,[c('月薪資總額（選填）',12),c('',16),f(insurance.suggested,null,6)]);
 put(rows,29,[c('扣項',4),c('核定應扣｜必填，無則 0',4),c('一般保費參考／核對提醒',4)]);
 put(rows,30,[c('勞保普通事故',12),c('',16),f(insurance.labor,null,9)]);
 put(rows,31,[c('就業保險',12),c('',16),f(insurance.employment,null,9)]);
 put(rows,32,[c('健保一般保費',12),c('',16),f(insurance.health,null,9)]);
 put(rows,33,[c('健保補充保費',12),c('',16),c('依適用給付與扣費規則人工核定。',15)]);
 put(rows,34,[c('所得稅扣繳',12),c('',16),c('依身分、給付與適用扣繳規定人工核定。',15)]);
 put(rows,35,[c('勞退自願提繳',12),c('',16),c('僅實際員工自提；雇主法定提繳不可列入。',15)]);
 put(rows,36,[c('其他合法扣項',12),c('',16),c('依公司及法定依據核對；不得將雇主負擔轉嫁員工。',15)]);
 put(rows,37,[c('核定應扣合計',12),f(payrollConfirmedDeductionFormula(),null,14),c('7 項皆為非負數字才顯示，未填不視為零；第四頁自動連結。',15)]);
 put(rows,39,[c('官方保費資料（2027/01/02 核對）',3)]);
 put(rows,40,[c('2026 勞保級距',12),c('https://www.bli.gov.tw/Files/25661',15)]);
 put(rows,41,[c('2027 勞保級距',12),c('https://www.bli.gov.tw/Files/26684',15)]);
 put(rows,42,[c('勞保／就保分攤',12),c('https://www.bli.gov.tw/0011588.html',15)]);
 put(rows,43,[c('2026 健保級距',12),c('https://www.nhi.gov.tw/ch/cp-19421-f9533-2569-1.html',15)]);
 put(rows,44,[c('2026 健保負擔',12),c('https://www.nhi.gov.tw/ch/cp-19418-9eefb-2576-1.html',15)]);
 put(rows,45,[c('2027 年正式健保／就保級距',12),c('https://www.nhi.gov.tw/ch/cp-20818-66daa-2569-1.html',15),c('https://www.bli.gov.tw/Files/26857',15)]);
 put(rows,46,[c('特殊投保、非整月、跨月、部分工時低薪級距、補助、非一般身分與未支援年度不自動估算；依實際保費單核定。參考級距非申報建議，不回傳網站。'+(rules?' '+rules.year+' 年最低工資月薪 '+rules.minimumMonthly+'／時薪 '+rules.minimumHourly+' 元。':''),11)]);
 put(rows,47,[c('勞保鄰近5級',12),c('候選非任選',15),f(payrollGradeCandidatesFormula(rules?.labor,'A'),null,6)]);
 put(rows,48,[c('健保鄰近5級',12),c('候選非任選',15),f(payrollGradeCandidatesFormula(rules?.health,'B'),null,6)]);
 put(rows,49,[c('勞保一般級距',4),c('健保一般級距',4),c(rules?.year===2027?'就保一般級距（B22）':'版本化參考表｜供 B25 / B26 下拉選擇',4)]);
 for(let i=0;i<Math.max(rules?.labor.length||0,rules?.health?.length||0);i++)put(rows,50+i,[rules?.labor[i]===undefined?undefined:c(rules.labor[i],7),rules?.health?.[i]===undefined?undefined:c(rules.health[i],7),rules?.year===2027&&rules.employment[i]!==undefined?c(rules.employment[i],7):undefined]);
 const gradeValidations=[{ref:'B24',values:['人工核對','一般全月已核對']}];
 if(rules?.labor)gradeValidations.push({ref:'B25',range:'$A$50:$A$'+(49+rules.labor.length)});
 if(rules?.health)gradeValidations.push({ref:'B26',range:'$B$50:$B$'+(49+rules.health.length)});
 if(rules?.year===2027)gradeValidations.push({ref:'B22',range:'$C$50:$C$'+(49+rules.employment.length)});
 // Keep the review section after the largest supported grade table; do not infer leave from missing dates.
 const leaveRows=report.rows.filter(r=>r.status!=='未登記'&&(r.leaveMinutes!==0||r.leaveType&&r.leaveType!=='none'));
 const reviewTitle=110,first=113,last=first+leaveRows.length-1,reviewEnd=Math.max(first,last)+2;
 put(rows,reviewTitle,[c('請假給薪逐筆核對｜僅供會計核定，不自動扣薪',3)]);
 put(rows,111,[c('核對狀態',12),f(payrollLeaveReviewStatusFormula(first,last,leaveRows.flatMap((r,i)=>r.leaveType===ANNUAL_LEAVE_PAY_RULE.leaveType?[first+i]:[])),null,11)]);
 put(rows,112,[c('日期／假別',4),c('已登記時數／紀錄狀態',4),c('核定給薪方式（依當日法規、契約及資格）',4)]);
 const reviewHeights={110:32,111:36,112:40};
 leaveRows.forEach((r,i)=>{
  const n=first+i,label=r.leaveLabel||LEAVE_TYPES[r.leaveType]||r.leaveType||'未分類';
  const annual=r.leaveType===ANNUAL_LEAVE_PAY_RULE.leaveType;
  put(rows,n,[c(r.date+'｜'+label,6),c((Number.isFinite(r.leaveMinutes)?r.leaveMinutes/60:'需核對')+' 小時｜'+r.status+(annual?'｜依法全薪（第39條），不扣薪；資格／時數待核':''),6),c('待核對',20)]);
  gradeValidations.push({ref:'C'+n,values:annual?['待核對','全薪已核']:[...PAYROLL_LEAVE_REVIEW_OPTIONS]});
  reviewHeights[n]=Math.max(annual?52:40,payrollTextHeight(r.date+'｜'+label,24));
 });
 if(!leaveRows.length)put(rows,first,[c('沒有已登記請假；不代表沒有請假或缺勤。',15)]);
 put(rows,reviewEnd,[c('核對當日適用法規、年資、累計假日、部分工時及合法班表。依會計核定調整本薪／其他應發；勿重複扣款。',15)]);
 put(rows,reviewEnd+1,[c('勞動部假別及工資權益',12),c('https://www.mol.gov.tw/1607/28162/28166/28218/28226/81499/post',15)]);
 put(rows,reviewEnd+2,[c('勞工請假規則',12),c('https://laws.mol.gov.tw/flaw/FLAWDAT0202.aspx?id=FL014935&ldate=20251209',15)]);
 put(rows,reviewEnd+3,[c('2027 勞動新制',12),c('https://www.mol.gov.tw/1607/1632/1633/102791/',15)]);
 return {name:'計算依據',rows,widths:[27,58,58],
  merges:['A1:C1','A2:C2','A17:C17','B18:C18','B19:C19','A21:C21','A23:C23','A39:C39',...[40,41,42,43,44].map(n=>'B'+n+':C'+n),'A46:C46','A110:C110','B111:C111',...(!leaveRows.length?['A113:C113']:[]),'A'+reviewEnd+':C'+reviewEnd,...[1,2,3].map(i=>'B'+(reviewEnd+i)+':C'+(reviewEnd+i))],
  heights:{1:38,2:29,4:28,...Object.fromEntries(clauses.map((p,i)=>[5+i,Math.max(38,...p.map((v,j)=>payrollTextHeight(v,j===0?22:48)))])),17:28,18:34,19:34,21:45,22:46,23:30,24:60,25:86,26:52,27:52,28:38,29:36,...Object.fromEntries(Array.from({length:8},(_,i)=>[30+i,42])),39:30,40:34,41:34,42:34,43:34,44:34,45:52,46:56,47:42,48:42,49:34,...reviewHeights,[reviewEnd]:52,[reviewEnd+1]:34,[reviewEnd+2]:34,[reviewEnd+3]:34},
  freezeRows:4,landscape:true,validations:gradeValidations,protect:report.exportOnly};
}
// Fourth worksheet is a handoff draft, not an automatic payroll determination.
// Only manually confirmed amounts are used; blanks must never be treated as zero.
function makeEmployeeNotice(report,detail){
 const rows=[];
 put(rows,1,[c('WORKPULSE  /  EMPLOYEE PAY NOTICE',1)]);
 put(rows,2,[c('員工薪資通知單｜會計核對草稿 · 非已核准薪資',2)]);
 put(rows,4,[c('員工姓名',12),c(report.employeeName,3),undefined,undefined,c('結算期間',12),c(fmt(report.startDate)+' — '+fmt(report.endDate),6)]);
 put(rows,5,[c('發薪日期',12),c(report.payDate||'未指定',6),undefined,undefined,c('工資基準（依薪制）',12),f(payrollSelectedWageFormula(),report.exportOnly?null:report.monthlyWage,9)]);
 put(rows,6,[c('計薪制度',12),f("'試算總覽'!B5",null,6)]);
 put(rows,7,[c('01  出勤摘要｜僅已登記資料',3)]);
 put(rows,8,[c('實際出勤天數',12),c(report.workedDays,13),undefined,undefined,c('實際總工時（h）',12),c(report.workHours,13)]);
 put(rows,9,[c('加班總時數（h）',12),c(report.overtimeHours,13),undefined,undefined,c('請假總時數（h）',12),c(report.leaveHours,13)]);
 put(rows,10,[c('未登記 '+report.missingDays+' 天／待人工核對 '+report.manualReviewDays+' 天。未登記不代表缺勤或零工時。',11)]);
 put(rows,11,[c('一般工作日正常工時（h）',12),f(payrollOrdinaryHoursFormula(detail.lastDataRow),null,13),undefined,undefined,c('僅已登記有效資料，不代表完整應計薪時數。',15)]);
 put(rows,12,[c('02  本期實際核定金額（NT$）｜會計填寫綠色欄位；扣項在第三頁逐項核定',3)]);
 const deductionLink=n=>f("IF(ISNUMBER('計算依據'!B"+n+"),'計算依據'!B"+n+",\"\")",null,9);
 put(rows,13,[c('本期應付本薪',12),c('',16),undefined,undefined,c('勞保',12),deductionLink(30),c('就保',12),deductionLink(31)]);
 put(rows,14,[c('核定加班費',12),c('',16),undefined,undefined,c('健保',12),deductionLink(32),c('補充保費',12),deductionLink(33)]);
 put(rows,15,[c('其他應發合計',12),c('',16),undefined,undefined,c('所得稅',12),deductionLink(34),c('勞退自提',12),deductionLink(35)]);
 put(rows,16,[c('應扣項目合計',12),deductionLink(37),undefined,undefined,c('其他合法扣項',12),deductionLink(36),c('見第三頁',15)]);
 put(rows,17,[c('本期應發合計',12),f(payrollConfirmedGrossFormula(),null,14),undefined,undefined,c('本薪、加班及其他應發皆核定後顯示。',15)]);
 const ready='IFERROR(AND(COUNT(B13:B16)=4,OR(SIGN(MIN(B13:B16))=0,SIGN(MIN(B13:B16))=1),NOT(SIGN(SUM(B13:B15)-B16)=-1)),FALSE)';
 put(rows,18,[c('本期實領試算',12),f('IF('+ready+',ROUND(SUM(B13:B15)-B16,2),"")',null,14),undefined,undefined,c('核對狀態',12),f('IF('+ready+',"金額已填，仍需核准","待填寫／核對應扣")',null,11)]);
 put(rows,19,[c('請假給薪核對',12),f("'計算依據'!B111",null,11),undefined,undefined,c('第三頁逐筆核定；實領仍依人工核定金額，請勿重複扣款。',15)]);
 put(rows,20,[c('03  會計備註／核准紀錄（選填）',3)]);
 put(rows,21,[c('',20)]);
 put(rows,23,[c('本表僅供會計核對及員工通知草稿。請確認出勤、應發與扣項後，依公司核薪程序另行核准；本檔不回傳 WorkPulse。',15)]);
 return {name:'員工通知單',rows,widths:[23,20,13,12,23,18,13,12],
  merges:['A1:H1','A2:H2','B4:D4','F4:H4','B5:D5','F5:H5','B6:D6','A7:H7','B8:D8','F8:H8','B9:D9','F9:H9','A10:H10','B11:D11','E11:H11','A12:H12',
   ...[13,14,15,16].map(n=>'B'+n+':D'+n),'G16:H16','B17:D17','E17:H17','B18:D18','F18:H18','B19:D19','E19:H19','A20:H20','A21:H22','A23:H23'],
  heights:{1:38,2:29,4:Math.max(38,payrollTextHeight(report.employeeName,35)),5:35,6:28,7:28,8:36,9:36,10:36,11:36,12:32,13:38,14:38,15:38,16:38,17:34,18:42,19:38,20:28,21:26,22:26,23:40},
  landscape:true,fitHeight:1,protect:report.exportOnly};
}
export function payrollWorkbookSheets(report){
 const detail=makeDetail(report);
 return [makeSummary(report,detail),detail,makeBasis(report),makeEmployeeNotice(report,detail)];
}
export function createPayrollXlsx(report){
 return buildStyledXlsx(payrollWorkbookSheets(report));
}
