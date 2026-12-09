import {historyVisibleTotals,journalStatusBadge} from '../src/features/journals/journal-visuals.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHistorySelector,historyDetailPage} from '../src/features/journals/history-query.js';
import {monthStats,createOverviewSelector} from '../src/features/journals/data.js';
import {descriptionSuggestions} from '../src/features/journals/description-memory.js';
function fixture(){
 const employees=Array.from({length:50},(_,i)=>({id:'e'+i,name:'同仁'+i}));
 const journals=Array.from({length:1500},(_,i)=>({id:'j'+i,date:'2026-11-'+String(Math.floor(i/50)+1).padStart(2,'0'),employeeId:'e'+i%50,tasks:Array.from({length:i<1000?7:6},(_,k)=>({category:k%2?'設計':'工務',description:'紀錄'+i+'-'+k,title:'工作',status:k%2?'done':'doing',hours:1}))}));
 return {employees,journals};
}
test('1500 journals and 10000 tasks aggregate without changing results or inputs',()=>{
 const {employees,journals}=fixture(),stats=monthStats({journals},'2026-11'),select=createHistorySelector(),filters={employee:'all',status:'all',query:''};
 const groups=select(journals,employees,'2026-11',filters);
 assert.equal(stats.count,10000);assert.equal(stats.hours,10000);assert.equal(stats.days,30);assert.equal(stats.byCategory.reduce((n,x)=>n+x.count,0),10000);
 assert.equal(stats.byDay.reduce((n,x)=>n+x.hours,0),10000);assert.equal(groups.length,30);assert.equal(groups.reduce((n,g)=>n+g.taskCount,0),10000);
 assert.equal(groups[0].date,'2026-11-30');assert.strictEqual(select(journals,employees,'2026-11',filters),groups);
 assert.equal(journals[0].tasks.length,7);
 const page=historyDetailPage(groups[0],9);assert.equal(page.total,50);assert.equal(page.pages,10);assert.equal(page.journals.length,5);assert.equal(page.start,45);assert.equal(historyDetailPage(groups[0],99).index,9);
});
test('history selector invalidates for filters, month, new records and employee names',()=>{
 const {employees,journals}=fixture(),select=createHistorySelector(),filters={employee:'e0',status:'done',query:'同仁0'};
 const first=select(journals,employees,'2026-11',filters);assert.equal(first.length,30);assert.ok(first.every(g=>g.journals.every(j=>j.employeeId==='e0'&&j.tasks.every(t=>t.status==='done'))));
 assert.equal(select(journals,employees,'2026-12',filters).length,0);
 const renamed=employees.map(e=>e.id==='e0'?{...e,name:'新名字'}:e);assert.equal(select(journals,renamed,'2026-11',filters).length,0);
 assert.equal(select(journals.slice(50),employees,'2026-11',filters).length,29);
});
test('suggestions stop after limit and preserve local priority, uniqueness and person boundaries',()=>{
 const storage={getItem:()=>JSON.stringify(['常用一','常用一','常用二'])};
 const journals=[{employeeId:'other',tasks:[{description:'其他人'}]},{employeeId:'e',tasks:[{description:'常用一'},{description:'第三'}]}];
 assert.deepEqual(descriptionSuggestions(storage,'e','',journals,3),['常用一','常用二','第三']);
 assert.deepEqual(descriptionSuggestions(storage,'e','常用一',journals),[]);
 assert.deepEqual(descriptionSuggestions(storage,'e','',journals,0),[]);
});

test('history text normalization is reused for repeated queries and invalidated on snapshot change',()=>{
 const {employees,journals}=fixture();let reads=0;
 const counted=journals.map(j=>({...j,tasks:j.tasks.map(t=>({...t,get description(){reads++;return t.description;}}))}));
 const select=createHistorySelector(),base={employee:'all',status:'all'};
 const start=performance.now();
 for(const query of ['紀錄','紀錄1','紀錄12']){
  const groups=select(counted,employees,'2026-11',{...base,query});
  assert.ok(groups.length>0);
 }
 const elapsed=Math.round(performance.now()-start);
 assert.equal(reads,10000);
 console.log('PERF history search: 3 distinct queries; description normalization reads 30000 -> '+reads+'; local Node elapsed '+elapsed+' ms (not browser/network)');
 const updated=counted.map((j,i)=>i===0?{...j,tasks:[{...j.tasks[0],description:'更新後唯一內容'}]}:j);
 assert.equal(select(updated,employees,'2026-11',{...base,query:'更新後唯一內容'})[0].taskCount,1);
 const renamed=employees.map(e=>e.id==='e0'?{...e,name:'新名字'}:e);
 assert.equal(select(updated,renamed,'2026-11',{...base,query:'新名字'}).length,30);
 assert.equal(select(updated,renamed,'2026-12',{...base,query:'新名字'}).length,0);
});

test('overview selector reuses current snapshot, bounds recent records, and clears on route exit',()=>{
 const {journals,employees}=fixture(),select=createOverviewSelector(),m=select(journals,'2026-11','e0');
 const expected=monthStats({journals:journals.filter(j=>j.employeeId==='e0')},'2026-11');
 assert.deepEqual(m.stats,expected);assert.equal(m.recent.length,3);assert.equal(m.recent[0].date,'2026-11-30');assert.ok(m.recent.every(g=>g.tasks.length<=4));
 assert.strictEqual(select(journals,'2026-11','e0'),m);
 assert.notStrictEqual(select(journals,'2026-11','e1'),m);
 assert.equal(select(journals,'2026-12','e0').stats.count,0);
 const previous=select(journals,'2026-11','e0');select.clear();assert.notStrictEqual(select(journals,'2026-11','e0'),previous);
 const history=createHistorySelector(),filters={employee:'all',status:'all',query:'紀錄'};
 const g=history(journals,employees,'2026-11',filters);history.clear();assert.notStrictEqual(history(journals,employees,'2026-11',filters),g);
});

test('journal visual totals only use filtered aggregates and status labels reject unknown keys',()=>{
 const groups=[{taskCount:2,hours:1.5},{taskCount:1,hours:0}];
 assert.deepEqual(historyVisibleTotals(groups),{days:2,tasks:3,hours:1.5});
 assert.deepEqual(historyVisibleTotals([]),{days:0,tasks:0,hours:0});
 assert.deepEqual(journalStatusBadge('done',{done:'已完成'}),{kind:'done',label:'已完成'});
 assert.deepEqual(journalStatusBadge('__proto__',{done:'已完成'}),{kind:'unknown',label:'未分類狀態'});
});
