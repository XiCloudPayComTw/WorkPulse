// A single-entry selector avoids retaining all historical searches in memory.
// Store updates replace journal / employee arrays; the selector never mutates its inputs.
export function createHistorySelector(){
 let previous=null,indexScope=null,searchText=new WeakMap();
 function select(journals,employees,month,filters){
  const q=String(filters.query||'').trim().toLocaleLowerCase(),person=filters.employee,status=filters.status;
  if(previous&&previous.journals===journals&&previous.employees===employees&&previous.month===month&&previous.q===q&&previous.person===person&&previous.status===status)return previous.groups;
  // Lazy normalized text cache is scoped to one immutable snapshot/month. No retained search history.
  if(!indexScope||indexScope.journals!==journals||indexScope.employees!==employees||indexScope.month!==month){
   indexScope={journals,employees,month};searchText=new WeakMap();
  }
  const names=new Map(employees.map(e=>[e.id,e.name])),days=new Map();
  function matches(task,name){
   let entry=searchText.get(task);
   if(!entry||entry.name!==name){entry={name,text:[task.title,task.project,task.description,task.result,task.category,name].join(' ').toLocaleLowerCase()};searchText.set(task,entry);}
   return entry.text.includes(q);
  }
  for(const j of journals){
   if(!j.date.startsWith(month)||(person!=='all'&&j.employeeId!==person))continue;
   const name=names.get(j.employeeId)||'未指定人員';
   const tasks=j.tasks.filter(t=>(status==='all'||t.status===status)&&(!q||matches(t,name)));
   if(!tasks.length)continue;
   let g=days.get(j.date);if(!g){g={date:j.date,journals:[],taskCount:0,hours:0};days.set(j.date,g);}
   g.journals.push({...j,tasks});g.taskCount+=tasks.length;
   for(const task of tasks)g.hours+=Number(task.hours)||0;
  }
  const groups=[...days.values()].sort((a,b)=>b.date.localeCompare(a.date));
  previous={journals,employees,month,q,person,status,groups};return groups;
 }
 select.clear=()=>{previous=null;indexScope=null;searchText=new WeakMap();};return select;;
}
export function historyDetailPage(group,page=0,pageSize=5){
 const size=Math.max(1,Math.min(10,Number.isInteger(pageSize)?pageSize:5)),total=group.journals.length;
 const pages=Math.max(1,Math.ceil(total/size)),index=Math.max(0,Math.min(pages-1,Number.isInteger(page)?page:0));
 const start=index*size;return {index,pages,total,start,end:Math.min(total,start+size),journals:group.journals.slice(start,start+size)};
}
