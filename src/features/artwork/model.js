// Pure, isolated domain functions. No DOM, storage, network, clock or main-app imports.
export function requireId(value,label='id'){
 if(typeof value!=='string'||!value.trim()||value!==value.trim()||value.length>128)throw Error('invalid '+label);
 return value;
}
export function requireText(value,label='text'){
 if(typeof value!=='string'||!value.trim()||value.length>500)throw Error('invalid '+label);
 return value.trim();
}
export function requireDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('invalid date');
 const date=new Date(value+'T00:00:00Z');
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw Error('invalid date');
 return value;
}
export function quantity(value,{signed=false,zero=false}={}){
 if(!Number.isSafeInteger(value)||(!signed&&value<0)||(!zero&&value===0))throw Error('invalid quantity');
 return value;
}
export function checkedAdd(a,b){return quantity(a+b,{signed:true,zero:true});}
export function uniqueMap(items,label='id'){
 const map=new Map();
 for(const item of items){const id=requireId(item.id,label);if(map.has(id))throw Error('duplicate '+label);map.set(id,item);}
 return map;
}
export function createProject({id,storeId,title,date,dueDate=null}){
 requireId(id);requireId(storeId,'storeId');requireDate(date);
 if(dueDate!==null&&requireDate(dueDate)<date)throw Error('due date before project');
 return {id,storeId,title:requireText(title),date,dueDate,revision:0,tasks:[]};
}
export function taskProgress(project){
 const required=project.tasks.filter(t=>t.required);
 const completed=required.filter(t=>t.done).length,total=required.length;
 return {completed,total,percent:total?Math.round(completed/total*100):null};
}
export function changeProject(project,expectedRevision,command){
 if(!Number.isSafeInteger(project.revision)||project.revision<0||project.revision!==expectedRevision)throw Error('revision conflict');
 const tasks=project.tasks,byId=uniqueMap(tasks,'task id');
 let next;
 if(command.type==='add'){
  const id=requireId(command.id),template=command.template;
  if(byId.has(id))throw Error('duplicate task id');
  if(template)requireId(template.id,'template id');
  if(command.required!==undefined&&typeof command.required!=='boolean')throw Error('invalid required flag');
  const task={id,templateId:template?.id??null,title:requireText(template?.title??command.title),category:requireText(template?.category??command.category??'其他'),required:command.required??true,done:false};
  const index=command.index??tasks.length;
  if(!Number.isSafeInteger(index)||index<0||index>tasks.length)throw Error('invalid index');
  next=[...tasks.slice(0,index),task,...tasks.slice(index)];
 }else if(command.type==='complete'){
  const id=requireId(command.id);
  if(!byId.has(id)||typeof command.done!=='boolean')throw Error('invalid completion');
  next=tasks.map(t=>t.id===id?{...t,done:command.done}:t);
 }else if(command.type==='remove'){
  if(!byId.has(requireId(command.id)))throw Error('unknown task');
  next=tasks.filter(t=>t.id!==command.id);
 }else if(command.type==='reorder'){
  if(!Array.isArray(command.ids)||command.ids.length!==tasks.length||new Set(command.ids).size!==tasks.length||command.ids.some(id=>!byId.has(id)))throw Error('invalid task order');
  next=command.ids.map(id=>byId.get(id));
 }else throw Error('unknown project command');
 return {...project,revision:checkedAdd(project.revision,1),tasks:next};
}
