import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {shouldLoadAttendance,activateAttendance} from '../src/app/attendance-lifecycle.js';

test('attendance activation is permitted on local landing and after cloud bootstrap only',()=>{
 assert.equal(shouldLoadAttendance({view:'attendance',isCloud:false,cloudPhase:'local'}),true);
 assert.equal(shouldLoadAttendance({view:'attendance',isCloud:true,cloudPhase:'loading'}),false);
 assert.equal(shouldLoadAttendance({view:'attendance',isCloud:true,cloudPhase:'ready'}),true);
 assert.equal(shouldLoadAttendance({view:'overview',isCloud:false,cloudPhase:'local'}),false);
});
test('activation shows the loading state and repaints only while route remains active',async()=>{
 const events=[];
 let complete;
 const pending=new Promise(resolve=>{complete=resolve;});
 const job=activateAttendance({
  isActive:()=>true,
  load:()=>{events.push('loading');return pending;},
  render:()=>events.push('paint')
 });
 assert.deepEqual(events,['loading','paint']);
 complete();
 assert.equal(await job,true);
 assert.deepEqual(events,['loading','paint','paint']);
});
test('when user navigates away, pending attendance request does not repaint another page',async()=>{
 let complete;
 const pending=new Promise(resolve=>complete=resolve);
 let current=true,paints=0;
 const job=activateAttendance({isActive:()=>current,load:()=>pending,render:()=>paints++});
 current=false;complete();
 await job;
 assert.equal(paints,1);
});

function runBoot(mode){
 const code=String.raw`
  const root={innerHTML:'',addEventListener(){}};
  const storage=new Map();
  const store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),
   removeItem:k=>storage.delete(k)};
  globalThis.localStorage=store;
  globalThis.sessionStorage=store;
  globalThis.location={hash:'#/attendance'};
  globalThis.window={addEventListener(){},scrollTo(){},sessionStorage:store,localStorage:store};
  globalThis.document={
    querySelector:selector=>selector==='#app'?root:null,
    querySelectorAll:()=>[],
    addEventListener(){},
    createElement(){return {innerHTML:'',style:{},addEventListener(){}};}
  };
  globalThis.confirm=()=>true;globalThis.alert=()=>{};
  if(process.env.WP_CLOUD_BOOT==='true'){
   const runner={
    withSuccessHandler(fn){this.success=fn;return this;},
    withFailureHandler(fn){this.failure=fn;return this;},
    wpSharedBootstrap(){this.success({store:{
      employees:[{id:'a',name:'測試員工',active:true}],projects:[],journals:[],mode:'cloud'
     },user:{name:'員工',email:'sample@example.com',role:'staff',canWriteIds:['a']}});},
    wpAttendanceLoad(){this.success({rows:[],expectedDays:null,canExportExcel:process.env.WP_EXCEL_ALLOWED==='true'});}
   };
   globalThis.google={script:{run:runner}};
  }
  await import('./src/app.js');
  await new Promise(resolve=>setImmediate(resolve));
  await new Promise(resolve=>setImmediate(resolve));
  if(root.innerHTML.includes('正在讀取出勤資料'))throw Error('Attendance page remained in loading state');
  if(!root.innerHTML.includes('每日出勤登記'))throw Error('Attendance form did not render after direct refresh');
  const expected=process.env.WP_CLOUD_BOOT!=='true'||process.env.WP_EXCEL_ALLOWED==='true';
  if(root.innerHTML.includes('att-export-panel')!==expected)throw Error('Excel panel permission mismatch');
  console.log('DIRECT_ATTENDANCE_BOOT_OK');
 `;
 const cwd=fileURLToPath(new URL('../',import.meta.url));
 return spawnSync(process.execPath,['--input-type=module','-e',code],{
  cwd,encoding:'utf8',timeout:12000,env:{...process.env,WP_CLOUD_BOOT:mode!=='local'?'true':'false',WP_EXCEL_ALLOWED:mode==='cloud-allowed'?'true':'false'}
 });
}
test('a fresh reload at #/attendance loads the local demo without navigating away',()=>{
 const result=runBoot('local');
 assert.equal(result.status,0,result.stderr||result.stdout);
 assert.match(result.stdout,/DIRECT_ATTENDANCE_BOOT_OK/);
});
test('a fresh reload at #/attendance waits for cloud bootstrap and then renders records',()=>{
 const result=runBoot('cloud');
 assert.equal(result.status,0,result.stderr||result.stdout);
 assert.match(result.stdout,/DIRECT_ATTENDANCE_BOOT_OK/);
});

test('a granted cloud employee sees the Excel export panel',()=>{const result=runBoot('cloud-allowed');assert.equal(result.status,0,result.stderr||result.stdout);assert.match(result.stdout,/DIRECT_ATTENDANCE_BOOT_OK/);});

test('unified root uses prepared attendance; daily journal fails closed, retries, and history reuses loaded month',()=>{
 const code=String.raw`
 const handlers={},root={innerHTML:'',addEventListener(kind,fn){handlers[kind]=fn;}};
 const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
 globalThis.localStorage=storage;globalThis.sessionStorage=storage;
 globalThis.location={hash:''};
 globalThis.window={WORKPULSE_UNIFIED_PORTAL:true,addEventListener(){},scrollTo(){},sessionStorage:storage,localStorage:storage};
 globalThis.document={querySelector:s=>s==='#app'?root:null,querySelectorAll:()=>[],addEventListener(){},createElement(){return {innerHTML:'',style:{},addEventListener(){}};}};
 globalThis.confirm=()=>true;globalThis.alert=()=>{};
 const calls=[],pending=[];
 const runner={withSuccessHandler(fn){return {...this,success:fn};},withFailureHandler(fn){return {...this,failure:fn};},
 wpPortalStartup(req){
  if(req.view!=='attendance')throw Error('missing attendance intent');
  calls.push('startup');this.success({access:{mode:'domain',owner:true},bootstrap:{month:req.month,journalDeferred:true,initialAttendance:{month:req.attendanceMonth,employeeId:'a',rows:[],canExportExcel:true,canExportBatch:true},store:{employees:[{id:'a',name:'測試員工'}],projects:[],categories:['其他'],journals:[]},user:{id:'admin',name:'管理員',role:'admin',email:'owner@example.test',canWriteIds:['a']}}});
 },wpSharedLoadMonth(month){calls.push('journal');pending.push({month,success:this.success,failure:this.failure});}};
 globalThis.google={script:{run:runner}};
 await import('./src/app.js');
 const tick=()=>new Promise(resolve=>setImmediate(resolve));await tick();await tick();
 const check=(ok,msg)=>{if(!ok)throw Error(msg+' '+calls.join(','));};
 check(root.innerHTML.includes('每日出勤登記')&&calls.join(',')==='startup,journal'&&!root.innerHTML.includes('這一天還沒有工作日誌'),'prepared attendance and eager journal skeleton');
 const click=(action,view)=>handlers.click({detail:1,target:{closest:()=>({dataset:{action,view}})}});
 pending[0].failure({message:'離線測試'});await tick();
 check(root.innerHTML.includes('日誌讀取失敗')&&root.innerHTML.includes('daily-retry')&&!root.innerHTML.includes('這一天還沒有工作日誌'),'failure must not look empty');
 await click('daily-retry');await tick();
 // The initial selection is today, not necessarily the first day of the month.
 const selectedDate=(await import('./src/features/attendance/attendance-state.js')).attendanceState.date;
 pending[1].success({month:pending[1].month,journals:[{id:'j1',date:selectedDate,employeeId:'a',revision:3,note:'已儲存',tomorrow:'',tasks:[{id:'t1',category:'其他',title:'已存在的工作',status:'done',hours:2}]}]});await tick();
 check(root.innerHTML.includes('當日已儲存紀錄')&&root.innerHTML.includes('日誌 1 項')&&root.innerHTML.includes('save-journal'),'daily restored');
 await click('navigate','history');await tick();
 check(calls.join(',')==='startup,journal,journal'&&root.innerHTML.includes('history-results'),'history reuses snapshot');
 await click('navigate','attendance');await tick();check(calls.join(',')==='startup,journal,journal'&&root.innerHTML.includes('save-journal'),'daily reuses confirmed month');
 console.log('ATTENDANCE_HOME_DEFERRED_OK');
 `;
 const result=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8',timeout:12000});
 assert.equal(result.status,0,result.stderr||result.stdout);
 assert.match(result.stdout,/ATTENDANCE_HOME_DEFERRED_OK/);
});
