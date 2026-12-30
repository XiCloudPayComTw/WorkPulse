// 此控制器隨 HTML 離線執行，僅保留同一份成員快照，不存入跨分頁瀏覽器持久儲存。
export function initPayrollTeam({members,member,data,mount,profiles,snapshot,table,make,cash,download,draw,noticeFor,zip}){
 const $=id=>document.getElementById(id),team=members.length>1;
 const name=m=>m.report.employeeName,number=m=>String(members.indexOf(m)+1).padStart(3,'0');
 const label=m=>number(m)+' · '+name(m);
 const clearApproval=i=>{i.confirmed=false;i.confirmedAt='';i.reviewChecked=i.reviewAttendance=i.reviewPay=i.reviewDeduct=false;};
 const buttons=document.querySelectorAll('[data-panel]');
 for(const button of buttons)button.onclick=()=>{
  const panel=$(button.dataset.panel);
  for(const item of $('drawer').querySelectorAll('section'))item.hidden=item!==panel;
  $('drawer-title').textContent=panel.dataset.title;$('drawer').showModal();$('drawer').scrollTop=0;
 };
 $('drawer-close').onclick=()=>$('drawer').close();
 $('drawer').onclick=e=>{if(e.target===$('drawer')&&e.clientX<$('drawer').getBoundingClientRect().left)$('drawer').close();};
 $('export-settings').onclick=()=>download(new Blob([JSON.stringify(profiles(members))],{type:'application/json'}),'json','WorkPulse-固定薪資設定.json');
 let changes=[],selection=0;
 $('profile-file').onchange=async e=>{
  const version=++selection,file=e.target.files[0];changes=[];$('apply-settings').disabled=true;$('profile-feedback').textContent='';
  if(!file)return;
  try{
   if(file.size>2000000)throw Error('設定檔超過 2 MB');
   const source=JSON.parse(await file.text());if(version!==selection||!e.target.isConnected)return;
   changes=profiles(members,source);
   $('profile-feedback').textContent='將套用 '+changes.length+' 人，未配對 '+(members.length-changes.length)+' 人維持原值。已配對人員的固定欄位將整組取代，含空白欄。請核對公司及名冊。'+changes.map(([m])=>label(m)).join('、');
   $('apply-settings').disabled=false;
  }catch(error){if(version===selection)$('profile-feedback').textContent='無法套用設定。'+error.message;}
 };
 $('apply-settings').onclick=()=>{
  if(changes.some(([m])=>snapshot(m).confirmed)){$('profile-feedback').textContent='已核定人員須先解除核定，才能套用設定。';return;}
  for(const [m,values] of changes){
   const i=m.inputs;Object.assign(i,values);clearApproval(i);
   i.fixedReference=Object.fromEntries(['mode','wage','allowance','attendanceTarget'].filter(k=>values[k]!=='').map(k=>[k,values[k]]));
   i.fixedManual=false;i.fixedReason='';
   i.standardInsurance=i.baseConditionChecked=i.partialBaseChecked=i.leaveSeparateChecked=i.wageBasisChecked=i.attendancePolicyChecked=false;
   i.baseMode=i.mode==='monthly'&&snapshot(m).fullMonth&&!m.report.rosterReview?'auto':'manual';
   for(const k of ['labor','employment','health']){i[k+'Manual']=false;delete i[k];delete i[k+'Reason'];}
  }
  $('drawer').close();mount(member);$('batch-feedback').textContent='已套用 '+changes.length+' 人。請重新核對工資、投保條件與人工調整。';
 };
 // 逐張編碼，僅收集壓縮後的位元組。多張圖片同一 ZIP，避免瀏覽器攔截連續下載。
 const toPng=canvas=>new Promise((ok,bad)=>canvas.toBlob(blob=>blob?ok(blob):bad(Error('無法產生 PNG，請改用 PDF')),'image/png'));
 let busy=false;
 async function capture(all,copy){
  if(busy)return;
  const host=$(all?'batch-feedback':'capture-feedback'),scale=Number($('png-scale').value);
  const targets=all?members.filter(m=>snapshot(m).confirmed):[member];
  if(!targets.length){host.textContent='尚無已核定的通知單。';return;}
  const first=targets.map(m=>({m,model:noticeFor(m)}));
  const main=document.querySelector('main');busy=true;main.inert=true;
  host.textContent='正在產生通知單…';
  try{
   const files=[];
   for(const {m,model} of first){
    let count=1;
    for(let page=0;page<count;page++){
     const canvas=draw(model,scale,page);count=canvas.pageCount;
     const pending=toPng(canvas);
     if(!all&&count===1){
      if(copy&&navigator.clipboard?.write&&typeof ClipboardItem==='function'){
       try{await navigator.clipboard.write([new ClipboardItem({'image/png':pending})]);host.textContent='已複製通知單圖片。';return;}catch{/* 下載同一份完整圖片 */}
      }
      download(await pending,'png');host.textContent=copy?'無法使用剪貼簿，已改為下載 PNG。':'已產生直式 PNG。';return;
     }
     const safe=name(m).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,45);
     files.push([number(m)+'-'+safe+'-'+m.report.startDate+'-'+(page+1)+'of'+count+'.png',new Uint8Array(await (await pending).arrayBuffer())]);
     canvas.width=canvas.height=1;
    }
   }
   download(zip(files,'application/zip'),'zip',all?'WorkPulse-已核定通知單-'+member.report.startDate+'.zip':undefined);
   host.textContent=(all?'已核定 '+targets.length+' 人，略過 '+(members.length-targets.length)+' 人。':'長內容已自動分頁。')+'共 '+files.length+' 張 PNG，已打包 ZIP。';
  }catch(e){host.textContent=e.message||'產生圖片失敗，請改用列印。';}finally{busy=false;main.inert=false;}
 }
 $('notice-png').onclick=()=>capture(false,false);$('notice-copy').onclick=()=>capture(false,true);
 if(!team)return ()=>{};
 $('member-bar').hidden=false;
 for(const [i,m] of members.entries()){
  const option=make('option',label(m));option.value=i;option.selected=m===member;$('member').append(option);
 }
 $('member').onchange=e=>mount(members[Number(e.target.value)]);
 $('team-download').onclick=()=>capture(true,false);
 const states=new Map(members.map(m=>[m,snapshot(m).confirmed]));
 function progress(s){
  states.set(member,s.confirmed);
  $('progress').textContent=[...states.values()].filter(Boolean).length+' / '+members.length+' 人已核定';
 }
 $('team-open').onclick=()=>{
  const show=$('team').hidden;$('team').hidden=!show;$('individual').hidden=show;
  $('team-open').textContent=show?'返回個人結算':'整批總覽';
  if(!show)return;
  const rows=members.map(m=>{
   const s=snapshot(m),button=make('button',label(m));button.onclick=()=>mount(m);
   return [button,m.report.rosterReview||'—',m.report.recordedDays+' 天',s.pendingReview+' 天',cash(s.gross),cash(s.deduction),cash(s.net),s.confirmed?'已核定':'待核對'];
  });
  $('team-list').replaceChildren(table(['結算人員','在職與資料提醒','已登記','待核對','應發','應扣','實領','進度'],rows));
 };
 return progress;
}
