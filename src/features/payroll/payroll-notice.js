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
  attendance:[['有效實際工時',h(s.totals.work)],['一般工作日正常工時',h(s.totals.ordinary)],['有效已登記加班',h(s.totals.ot)],['結算期有薪特休',h(s.totals.annual)],['其他有效請假',h(s.totals.otherLeave)],['未登記／待核對',s.totals.missing+'／'+s.pending+' 日'],['已核對特休餘額',s.balance===null?'待核對':fmt(s.balance)+' h'],['特休期間',s.annualComplete?input.annualStart+' 至 '+input.annualEnd:'待核對']],
  note:String(input.employeeNote||''),confirmedAt:s.confirmed?input.confirmedAt||'已核定':'未核定',footer:'特休為有薪請假，不扣薪。工時摘要僅計有效紀錄。請妥善保管個人薪資資料。'
 };
}

// 以 Canvas 逐行繪製同一通知單（無第三方截圖套件、無外部字型或影像）。
// 先排版計算完整高度，再產生 2x PNG；超出安全畫布上限時明確提示，不裁切。
export function renderPayrollNoticeCanvas(model){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)throw Error('此瀏覽器不支援 Canvas，請使用列印 PDF');
 const width=880,padding=32,inner=width-padding*2,gap=16,col=(inner-gap)/2,scale=2;
 const font=(size,weight=400)=>weight+' '+size+'px system-ui, "Microsoft JhengHei", "Noto Sans CJK TC", sans-serif';
 const ink='#19354c',muted='#50677b',blue='#115897',line='#dfe7ee';
 const wrap=(value,max,size,weight=400)=>{
  ctx.font=font(size,weight);const lines=[];
  for(const part of String(value??'').split(/\r?\n/)){
   let row='';for(const ch of Array.from(part)){if(row&&ctx.measureText(row+ch).width>max){lines.push(row);row=ch;}else row+=ch;}
   lines.push(row);
  }return lines;
 };
 const rows=(items,w)=>items.map(([label,value])=>{const left=wrap(label,w*.55-12,14),right=wrap(value,w*.45-8,15,600);return {left,right,height:Math.max(left.length,right.length)*21+12};});
 const heightOf=a=>a.reduce((n,r)=>n+r.height,0);
 const meta=rows([['員工姓名',model.person],['結算期間',model.period],...model.meta],inner);
 const gross=rows(model.gross,col-28),deduct=rows(model.deduct,col-28),att=rows(model.attendance,inner);
 const note=wrap(model.note,inner,15),foot=wrap(model.footer,inner,13),confirmed=rows([['核定時間',model.confirmedAt]],inner);
 const netLines=wrap(model.net,inner-32,34,700);
 const groupsHeight=Math.max(heightOf(gross),heightOf(deduct))+80;
 const height=padding+48+heightOf(meta)+14+64+netLines.length*42+14+groupsHeight+16+30+heightOf(att)+12+heightOf(confirmed)+(model.note?36+note.length*23:0)+18+foot.length*19+padding;
 if(height*scale>16384||width*height*scale*scale>26000000)throw Error('通知單內容過長，請縮短員工補充或使用完整 PDF 列印；未產出裁切圖片');
 canvas.width=width*scale;canvas.height=Math.ceil(height*scale);ctx.scale(scale,scale);ctx.textBaseline='top';
 const rect=(x,y,w,h,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);};
 const text=(value,x,y,size=15,weight=400,color=ink,align='left')=>{ctx.font=font(size,weight);ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y);};
 const rule=(x,y,w)=>rect(x,y,w,1,line);
 const drawRows=(data,x,y,w)=>{
  for(const r of data){r.left.forEach((l,i)=>text(l,x,y+6+i*21,14,400,muted));r.right.forEach((v,i)=>text(v,x+w,y+6+i*21,15,600,ink,'right'));y+=r.height;rule(x,y-1,w);}return y;
 };
 rect(0,0,width,height,'#ffffff');rect(0,0,width,7,blue);
 let y=padding;
 text(model.title,padding,y,25,700);text(model.status,width-padding,y+4,17,700,model.confirmed?'#15774c':'#b66a09','right');y+=48;
 y=drawRows(meta,padding,y,inner)+14;
 const netHeight=64+netLines.length*42;rect(padding,y,inner,netHeight,'#ecf4ff');
 text('本期實領薪資',padding+16,y+13,15,600,blue);netLines.forEach((v,i)=>text(v,width-padding-16,y+40+i*42,34,700,blue,'right'));y+=netHeight+14;
 for(const [i,label,items,total] of [[0,'應發明細',gross,model.grossTotal],[1,'應扣明細',deduct,model.deductTotal]]){
  const x=padding+i*(col+gap);rect(x,y,col,groupsHeight,'#f5f8fb');text(label,x+14,y+12,18,700,blue);
  drawRows(items,x+14,y+40,col-28);rule(x+14,y+groupsHeight-36,col-28);text('合計',x+14,y+groupsHeight-27,14,600);text(total,x+col-14,y+groupsHeight-29,16,700,ink,'right');
 }y+=groupsHeight+16;
 text('出勤與請假摘要',padding,y,18,700,blue);y=drawRows(att,padding,y+30,inner)+12;y=drawRows(confirmed,padding,y,inner);
 if(model.note){y+=12;text('員工補充說明',padding,y,15,700);y+=24;note.forEach((v,i)=>text(v,padding,y+i*23,15));y+=note.length*23;}
 y+=18;foot.forEach((v,i)=>text(v,padding,y+i*19,13,400,muted));
 return canvas;
}
