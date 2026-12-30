// 通知單的畫面、列印及 PNG 共同使用唯一資料模型；不得包含會計核對備註與雇主成本。
// 函式會序列化到單檔 HTML，不依賴外部變數或網路。
export function payrollNoticeModel(report,input,s,payItems,deductItems,hideZero=false){
 const fmt=n=>n===null||n===undefined||!Number.isFinite(Number(n))?'待核對':Number(n).toLocaleString('zh-TW',{maximumFractionDigits:2});
 const cash=n=>n===null||n===undefined?'待核對':'NT$ '+fmt(n);
 const h=n=>fmt(n/60)+' h';
 // 已核定的非零應發應扣不得隱藏，未知也不當成零。僅使用明確的員工補充說明。
 const entries=items=>items.filter(([k])=>!hideZero||s.amounts[k]!==0).map(([k,label])=>[label,cash(s.amounts[k])]);
 return {
  title:'員工薪資通知單',status:s.confirmed?'會計已核定':'草稿 · 尚未核定',
  confirmed:s.confirmed,person:report.employeeName,period:report.startDate+' 至 '+report.endDate,
  meta:[['發薪日',input.payDate||'待確認'],['薪制',s.mode==='monthly'?'月薪制':s.mode==='hourly'?'時薪制':'待核對'],['約定工資基準',cash(s.wage)+(s.mode==='hourly'?'／小時':s.mode==='monthly'?'／月':'')]],
  gross:entries(payItems),deduct:entries(deductItems),grossTotal:cash(s.gross),deductTotal:cash(s.deduction),net:cash(s.net),
  attendance:[['有效實際工時',h(s.totals.work)],['一般工作日正常工時',h(s.totals.ordinary)],['有效已登記加班',h(s.totals.ot)],['結算期有薪特休',h(s.totals.annual)],['其他有效請假',h(s.totals.otherLeave)],['未登記／待核對',s.totals.missing+'／'+s.pendingReview+' 日'],['已核對特休餘額',s.balance===null?'待核對':fmt(s.balance)+' h'],['特休期間',s.annualComplete?input.annualStart+' 至 '+input.annualEnd:'待核對']],
  note:String(input.employeeNote||''),confirmedAt:s.confirmed?input.confirmedAt||'已核定':'未核定',footer:'特休為有薪請假，不扣薪。工時摘要僅計有效紀錄。請妥善保管個人薪資資料。'
 };
}

// 以 540×960 的版心逐行量測，分頁後只建立當前一張畫布，避免整批同時占用記憶體。
export function renderPayrollNoticeCanvas(model,scale=2,index=0){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx||![2,4].includes(scale))throw Error('無法建立圖片，請使用列印 PDF');
 const font=(n,bold=false)=>(bold?'650 ':'400 ')+n+'px "Microsoft JhengHei",system-ui,sans-serif';
 const lines=(value,max,size,bold=false)=>{
  ctx.font=font(size,bold);const out=[];
  for(const para of String(value).split(/\r?\n/)){
   let line='';for(const c of Array.from(para)){
    if(line&&ctx.measureText(line+c).width>max){out.push(line);line='';}line+=c;
   }out.push(line);
  }return out;
 };
 const names=lines(model.person,480,17,true),top=88+names.length*23;
 if(top>480)throw Error('姓名過長，請使用列印 PDF');
 const pages=[[]];let y=top;
 const add=(height,draw,keep=0)=>{
  if(y+height+keep>912){pages.push([]);y=top;}
  const at=y;pages.at(-1).push(()=>draw(at));y+=height;
 };
 const ink='#153651',slate='#476579',blue='#1262ad';
 const rect=(x,t,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,t,w,h);};
 const text=(v,x,t,n=15,c=ink,bold=false,right=false)=>{ctx.font=font(n,bold);ctx.textAlign=right?'right':'left';ctx.fillStyle=c;ctx.fillText(v,x,t);};
 const row=([k,v],strong=false)=>{
  const left=lines(k,233,15,strong),right=lines(v,235,15,true);
  // 一般完整薪資項目與短備註應能容納於同一張；長內容仍依量測結果分頁。
  const height=Math.max(left.length,right.length)*20+1;
  add(height,t=>{if(strong)rect(22,t,496,height,'#edf5ff');left.forEach((a,i)=>text(a,30,t+15+i*20,15,strong?blue:slate,strong));right.forEach((a,i)=>text(a,510,t+15+i*20,15,strong?blue:ink,true,true));});
 };
 const group=name=>add(28,t=>text(name,30,t+20,17,blue,true),23);
 add(64,t=>{rect(22,t,496,58,'#e7f2ff');text('本期實領',34,t+36,17,blue,true);text(model.net,504,t+38,26,blue,true,true);});
 model.meta.forEach(item=>row(item));
 group('應發明細');model.gross.forEach(item=>row(item));row(['應發合計',model.grossTotal],true);
 group('應扣明細');model.deduct.forEach(item=>row(item));row(['應扣合計',model.deductTotal],true);
 group('出勤與假別');model.attendance.forEach(item=>row(item));
 row(['核定時間',model.confirmedAt]);
 if(model.note){group('補充說明');for(const l of lines(model.note,480,15))add(22,t=>text(l,30,t+16));}
 if(!pages[index])throw Error('通知單頁次無效');
 canvas.width=540*scale;canvas.height=960*scale;canvas.pageCount=pages.length;ctx.scale(scale,scale);
 rect(0,0,540,960,'#fff');rect(0,0,540,7,blue);
 text(model.title,30,40,22,ink,true);text(model.status,510,39,15,model.confirmed?'#12735b':'#985512',true,true);
 text(model.period,30,67,15,slate);text((index+1)+' / '+pages.length,510,67,14,slate,false,true);
 names.forEach((line,i)=>text(line,30,91+i*23,17,ink,true));
 pages[index].forEach(draw=>draw());
 rect(30,921,480,1,'#d7e4ee');text(model.footer,30,945,12,slate);return canvas;
}
