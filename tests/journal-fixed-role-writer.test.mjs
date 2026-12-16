import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const source=readFileSync(new URL('../apps-script/journals/FixedRoleWriterCandidate.gs',import.meta.url),'utf8');
const simple=readFileSync(new URL('../apps-script/journals/Simple.gs',import.meta.url),'utf8');
const headers={Journals:['journalId','date','employeeId','revision','updatedAt','updatedBy','requestId','note','tomorrow'],Tasks:['taskId','journalId','revision','position','project','category','title','description','result','status','hours'],Requests:['requestId','actorEmail','journalId','revision','createdAt'],Audit:['auditId','occurredAt','actorEmail','action','journalId','revision','requestId'],FixedJournalRequests:['requestId','actor','employeeId','date','journalId','revision','digest']};
function harness(){
 const ns='a'.repeat(32),data=Object.fromEntries(Object.entries(headers).map(([n,h])=>[n,[h.slice()]]));
 data.LabGuard=[['workpulse:jie:journal:fixed-role:v1:'+ns+':2026-12']];
 const props={WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE:ns};
 let locked=false,actor='employee:a',count=0,lose=false,fail=false,calls=0,checks=0,denyAt=Infinity,formula=false;
 const names=Object.keys(data),control={};
 const sheets=names.map((name,id)=>({getName:()=>name,getSheetId:()=>id,getLastRow:()=>data[name].length,getLastColumn:()=>data[name][0].length,getRange:(r,c,n,w)=>({getValues:()=>data[name].slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(formula?'=bad':''))})}));
 const book={getId:()=> 'test-month',getSheets:()=>sheets,getSheetByName:n=>sheets.find(s=>s.getName()===n)};
 const ctx=vm.createContext({WP_HEADERS:headers,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null})},wpConfig_:()=>({sheetId:'control'}),wpMonthFile_:(_,m,create)=>{assert.equal(create,false);return m==='2026-12'?book:null;},wpSheet_:(b,n)=>b.getSheetByName(n),wpRows_:s=>data[s.getName()].slice(1).map((row,i)=>Object.assign({__row:i+2},Object.fromEntries(data[s.getName()][0].map((k,j)=>[k,row[j]])))),wpPlainText_:v=>String(v??'').replace(/^'(?=[=+@-])/,''),
 wpFixedDevicePerson_:v=>typeof v==='string'&&/^[A-Za-z0-9_-]+$/.test(v),wpDate_:v=>v,Utilities:{getUuid:()=>String(++count).padStart(32,'0'),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},
 wpFixedJournalWithWrite_:(_,t,s,p,commit)=>{assert.equal(locked,false);locked=true;checks=0;try{const check=()=>{assert.ok(locked);if(++checks>=denyAt)throw Error('revoked');return control;};return commit({actor,control,validated:{...p,tasks:p.tasks.map(x=>({...x,id:String(++count)}))}},check);}finally{locked=false;}},
 Sheets:{Spreadsheets:{batchUpdate:(batch,id)=>{
  assert.ok(locked);assert.equal(id,book.getId());calls++;if(fail)throw Error('atomic reject');
  const next=JSON.parse(JSON.stringify(data));assert.equal(batch.requests.length,5);
  for(const op of batch.requests){const a=op.appendCells||op.updateCells,n=names[op.appendCells?a.sheetId:a.start.sheetId];
   const rows=a.rows.map(r=>r.values.map(c=>{assert.equal('formulaValue' in c.userEnteredValue,false);return c.userEnteredValue.stringValue??c.userEnteredValue.numberValue;}));
   if(op.appendCells)next[n].push(...rows);else next[n][a.start.rowIndex]=rows[0];
  }
  Object.assign(data,next);if(lose)throw Error('lost');
 }}}});
 vm.runInContext(simple+'\n'+source,ctx);
 return {data,props,save:p=>ctx.wpFixedJournalSave_('jie','test','scope',p),actor:v=>{actor=v;},lose:v=>{lose=v;},fail:v=>{fail=v;},formula:v=>{formula=v;},denyAt:v=>{denyAt=v;},calls:()=>calls,locked:()=>locked};
}
const payload=(rev=0,id='fixed-journal-001')=>({employeeId:'b',date:'2026-12-01',requestId:id,expectedRevision:rev,note:"'=1+1",tomorrow:'',tasks:[{title:'測試',project:'測試專案',category:'其他',status:'done',hours:2,description:'',result:''}]});
test('atomic writer preserves legacy selected target and records verified actor with exact command index',()=>{
 const h=harness(),p=payload(),r=h.save(p);assert.equal(r.journal.employeeId,'b');assert.equal(r.journal.note,'=1+1');assert.equal(r.journal.revision,1);assert.equal(h.calls(),1);
 assert.equal(h.data.Journals[1][5],'selected:b');assert.equal(h.data.Requests[1][1],'selected:b');assert.equal(h.data.Audit[1][2],'employee:a');assert.equal(h.data.FixedJournalRequests[1][1],'employee:a');
 assert.equal(h.save(p).deduplicated,true);assert.equal(h.calls(),1);assert.throws(()=>h.save({...p,note:'changed'}),/內容不符/);
 h.actor('employee:b');assert.throws(()=>h.save(p),/人員/);h.actor('employee:a');
 assert.equal(h.save(payload(1,'fixed-journal-002')).journal.revision,2);assert.equal(h.data.Journals.length,2);assert.equal(h.data.Tasks.length,3);assert.equal(h.data.Audit[2][3],'journal.updated');assert.throws(()=>h.save(p),/後續/);
});
test('lost atomic response confirms by exact index; rejected atomic batch leaves all rows unchanged',()=>{
 const h=harness(),p=payload();h.fail(true);assert.throws(()=>h.save(p),/atomic reject/);assert.ok(Object.values(h.data).every(rows=>rows.length===1));h.fail(false);h.lose(true);assert.throws(()=>h.save(p),/lost/);h.lose(false);assert.equal(h.save(p).deduplicated,true);assert.equal(h.calls(),2);assert.equal(h.data.Tasks.length,2);assert.equal(h.locked(),false);
});
test('isolation and last-minute permission guards prevent any mutation',()=>{
 const h=harness(),p=payload();h.props.WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES='false';assert.throws(()=>h.save(p),/隔離/);h.props.WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES='true';h.formula(true);assert.throws(()=>h.save(p),/標記|公式/);h.formula(false);h.denyAt(2);assert.throws(()=>h.save(p),/revoked/);assert.equal(h.calls(),0);assert.equal(h.locked(),false);
});
test('legacy request collision or missing audit cannot be silently treated as committed',()=>{
 const h=harness(),p=payload();h.data.Requests.push([p.requestId,'selected:b','old',1,'2026-12-01']);assert.throws(()=>h.save(p),/人工核對/);h.data.Requests.pop();h.save(p);h.data.Audit.pop();assert.throws(()=>h.save(p),/稽核/);assert.equal(h.calls(),1);
});
