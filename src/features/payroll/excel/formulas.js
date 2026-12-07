// Excel-only formulas; no website salary inputs or server-side payroll.
export function payrollRateFormula(){
 return 'IF(IFERROR(AND(ISNUMBER(B6),SIGN(B6)=1),FALSE),IF(B5="月薪制",B6/240,IF(B5="時薪制",B6,"")),"")';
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
