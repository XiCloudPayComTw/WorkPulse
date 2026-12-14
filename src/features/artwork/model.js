// 獨立純資料函式：不依賴 DOM、儲存、網路、時鐘或主應用。
// 驗證識別碼，禁止空值、首尾空白及過長字串。
export function requireId(value,label='id'){
 if(typeof value!=='string'||!value.trim()||value!==value.trim()||value.length>128)throw Error('invalid '+label);
 return value;
}
// 必填文字驗證與去除首尾空白。
export function requireText(value,label='text'){
 if(typeof value!=='string'||!value.trim()||value.length>500)throw Error('invalid '+label);
 return value.trim();
}
// 以 UTC 往返驗證日期，拒絕不存在的日期。
export function requireDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('invalid date');
 const date=new Date(value+'T00:00:00Z');
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw Error('invalid date');
 return value;
}
// 數量只接受安全整數；負數與零需明確開放。
export function quantity(value,{signed=false,zero=false}={}){
 if(!Number.isSafeInteger(value)||(!signed&&value<0)||(!zero&&value===0))throw Error('invalid quantity');
 return value;
}
// 加總後再次驗證安全整數，避免溢位。
export function checkedAdd(a,b){return quantity(a+b,{signed:true,zero:true});}
// 建立唯一 ID 索引，遇到重複立即拒絕。
export function uniqueMap(items,label='id'){
 const map=new Map();
 for(const item of items){const id=requireId(item.id,label);if(map.has(id))throw Error('duplicate '+label);map.set(id,item);}
 return map;
}
// 案件基本資料及初始版本，截止日不可早於成立日期。
export function createProject({id,storeId,title,date,dueDate=null}){
 requireId(id);requireId(storeId,'storeId');requireDate(date);
 if(dueDate!==null&&requireDate(dueDate)<date)throw Error('due date before project');
 return {id,storeId,title:requireText(title),date,dueDate,revision:0,tasks:[]};
}
// 只計算必要任務；未配置時回傳 null 而非虛假完成率。
export function taskProgress(project){
 const required=project.tasks.filter(t=>t.required);
 const completed=required.filter(t=>t.done).length,total=required.length;
 return {completed,total,percent:total?Math.round(completed/total*100):null};
}
// 所有案件指令使用預期版本，回傳新資料而不修改原物件。
export function changeProject(project,expectedRevision,command){
 if(!Number.isSafeInteger(project.revision)||project.revision<0||project.revision!==expectedRevision)throw Error('revision conflict');
 const tasks=project.tasks,byId=uniqueMap(tasks,'task id');
 let next;
// 新增任務時複製模板文字，避免往後更名影響歷史案件。
 if(command.type==='add'){
  const id=requireId(command.id),template=command.template;
  if(byId.has(id))throw Error('duplicate task id');
  if(template)requireId(template.id,'template id');
  if(command.required!==undefined&&typeof command.required!=='boolean')throw Error('invalid required flag');
  const task={id,templateId:template?.id??null,title:requireText(template?.title??command.title),category:requireText(template?.category??command.category??'其他'),required:command.required??true,done:false};
  const index=command.index??tasks.length;
  if(!Number.isSafeInteger(index)||index<0||index>tasks.length)throw Error('invalid index');
  next=[...tasks.slice(0,index),task,...tasks.slice(index)];
// 完成與取消完成只影響指定任務，不改庫存。
 }else if(command.type==='complete'){
  const id=requireId(command.id);
  if(!byId.has(id)||typeof command.done!=='boolean')throw Error('invalid completion');
  next=tasks.map(t=>t.id===id?{...t,done:command.done}:t);
// 移除本案任務，不刪除原始模板。
 }else if(command.type==='remove'){
  if(!byId.has(requireId(command.id)))throw Error('unknown task');
  next=tasks.filter(t=>t.id!==command.id);
// 排序必須包含原任務的所有 ID，不可遺漏或重複。
 }else if(command.type==='reorder'){
  if(!Array.isArray(command.ids)||command.ids.length!==tasks.length||new Set(command.ids).size!==tasks.length||command.ids.some(id=>!byId.has(id)))throw Error('invalid task order');
  next=command.ids.map(id=>byId.get(id));
 }else throw Error('unknown project command');
 return {...project,revision:checkedAdd(project.revision,1),tasks:next};
}
