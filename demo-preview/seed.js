// 原網站獨立驗收資料：全部為虛構人員及工作，日期跟隨測試裝置。
export function makeDemoSeed(today){
 const day=n=>{const d=new Date(today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const employees=[{id:'sim-design',name:'模擬設計 A'},{id:'sim-dev',name:'模擬開發 B'},{id:'sim-field',name:'模擬工程 C'}];
 const projects=['示範洗衣店 A','示範洗衣店 B','WorkPulse 測試'];
 const categories=['前端開發','展店設計','現場勘查','行政／會議','其他'];
 const journals=[],attendance=[];
 // 最近 42 天、三位人員；工作日有不同工作量、處理狀態及請假情境。
 for(let offset=-41;offset<=0;offset++){
  const date=day(offset),weekday=new Date(date+'T00:00:00Z').getUTCDay();
  if(weekday===0||weekday===6)continue;
  for(const [i,employee] of employees.entries()){
   const leave=offset===-2&&i===1,late=!leave&&(offset+i)%5===0;
   const tasks=leave?[]:[0,1,2].map(j=>({id:'sim-task-'+date+'-'+i+'-'+j,project:projects[(i+j)%3],category:categories[(i+j)%4],title:['配置圖確認','工作進度整理','設備及交付核對'][j],description:['整理示範案場配置並確認尺寸。','更新測試工作進度及待辦。','核對設備清單與交付項目。'][j],result:['平面配置初稿','進度紀錄','確認清單'][j],status:['done','doing','blocked'][(j+i+Math.abs(offset))%3],hours:[2,3,2][j]}));
   if(tasks.length)journals.push({id:'sim-journal-'+date+'-'+i,date,employeeId:employee.id,tasks,note:'模擬日誌：待確認事項已記錄。',tomorrow:'持續追蹤示範案件。',updatedAt:date+'T17:00:00'});
   attendance.push({id:'sim-att-'+date+'-'+i,date,employeeId:employee.id,dayType:'workday',startTime:leave?'':'09:00',endTime:leave?'':late?'19:00':'18:00',breakMinutes:leave?0:60,leaveType:leave?'annual':'none',leaveMinutes:leave?480:0,workedMinutes:leave?0:late?540:480,overtimeMinutes:late?60:0,notes:leave?'模擬特休':late?'模擬加班':'模擬正常出勤',revision:1,updatedAt:date+'T19:00:00'});
  }
 }
 return {store:{version:1,mode:'local',employees,projects,categories,journals},attendance};
}
// 驗收版使用記憶體 Storage 替身，不讀取或覆寫使用者的真實瀏覽器儲存。
export function installDemo(seed,storageFactory){
 const memory=initial=>{
  const values=new Map(Object.entries(initial));
  return {get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(String(k))??null,setItem:(k,v)=>{values.set(String(k),String(v));},removeItem:k=>{values.delete(String(k));},clear:()=>values.clear()};
 };
 const initial={'workpulse:v1':JSON.stringify(seed.store),'workpulse-attendance-v1':JSON.stringify(seed.attendance),'workpulse:selected-person:v1':seed.store.employees[0].id};
 const local=typeof storageFactory==='function'?storageFactory(initial):memory(initial);
 // 若瀏覽器禁止替換 Storage，立即停止展示，不退回真實儲存通道。
 try{
  Object.defineProperty(window,'localStorage',{value:local,configurable:false,writable:false});
  Object.defineProperty(window,'sessionStorage',{value:memory({}),configurable:false,writable:false});
  if(window.localStorage!==local)throw Error('storage isolation failed');
 }catch(e){document.documentElement.dataset.demoBlocked='true';throw e;}
 document.documentElement.dataset.demoIsolated='true';
 // 僅在首次進入空白表單時填入示範草稿；不按下儲存，不重複蓋掉人工輸入。
 const done=new Set();
 const set=(selector,value)=>{
  const node=document.querySelector(selector);if(!node)return;
  node.value=value;node.dispatchEvent(new Event('input',{bubbles:true}));node.dispatchEvent(new Event('change',{bubbles:true}));
 };
 function fill(){
  const entry=document.querySelector('[data-field=description][data-task="0"]');
  if(entry&&!done.has('entry')){
   done.add('entry');
   if(!entry.value.trim()){
    set('[data-field=project][data-task="0"]','示範洗衣店 A');
    set('[data-field=description][data-task="0"]','模擬工作：核對店面配置與設備尺寸。');
    set('[data-field=result][data-task="0"]','完成平面配置初稿');
    set('[data-field=hours][data-task="0"]','3');
    set('[data-draft=note]','模擬備註：等待業主確認。');
    set('[data-draft=tomorrow]','整理下一階段設計圖。');
   }
  }
  const brief=document.querySelector('[data-brief-field=location]');
  if(brief&&!done.has('dispatch')){
   done.add('dispatch');
   if(!brief.value.trim()){
    set('[data-brief-field=location]','模擬案場 A');
    set('[data-brief-field=work][data-index="0"]','現場尺寸確認及設備定位');
    set('[data-brief-field=people][data-index="0"]','模擬工程 C');
    set('[data-brief-field=note]','模擬交代：施工前確認動線。');
   }
  }
 }
 // 監看僅限此獨立驗收頁；完成兩個表單後釋放，不存在正式網站。
 window.addEventListener('DOMContentLoaded',()=>{
  const observer=new MutationObserver(()=>{fill();if(done.size===2)observer.disconnect();});
  observer.observe(document.getElementById('app'),{childList:true,subtree:true});fill();
  window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
 },{once:true});
}
