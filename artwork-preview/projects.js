// 案件展示控制層：統一使用底層模型，僅在記憶體內操作。
import {createProject,changeProject,requireId,requireText} from '../src/features/artwork/model.js';
// 僅記憶體展示：識別碼由呼叫端產生，沒有網路或持久化。
// 建立案件時驗證店家識別碼、同名店家與日期。
export function addCase(data,{id,storeId,title,date,dueDate,newStoreName}){
 requireId(storeId);
 if(data.projects.some(p=>p.id===id))throw Error('案件編號重複');
 let stores=data.stores;
 if(newStoreName!==undefined){
  if(stores.some(s=>s.id===storeId))throw Error('店家編號重複');
  const name=requireText(newStoreName,'店名');
  if(stores.some(s=>s.name===name))throw Error('已有同名店家，請選取既有店家');
  stores=[...stores,{id:storeId,name}];
 }else if(!stores.some(s=>s.id===storeId))throw Error('請選擇店家');
 const project=createProject({id,storeId,title,date,dueDate:dueDate||null});
 return {...data,stores,projects:[...data.projects,project]};
}
// 建立可跨案件使用的標準模板，防止重複項目。
export function addTemplate(data,{id,title,category}){
 requireId(id);title=requireText(title);category=requireText(category);
 if(data.templates.some(t=>t.id===id||t.title===title&&t.category===category))throw Error('製作項目已存在');
 return {...data,templates:[...data.templates,{id,title,category}]};
}
// 加入模板時建立快照，並使用案件版本檢查避免覆寫。
export function applyCase(data,projectId,revision,command){
 const p=data.projects.find(p=>p.id===projectId);
 if(!p)throw Error('找不到案件');
 if(command.type==='template'){
  const template=data.templates.find(t=>t.id===command.templateId);
  if(!template)throw Error('找不到製作項目');
  if(p.tasks.some(t=>t.templateId===template.id))throw Error('此製作項目已加入案件');
  command={type:'add',id:command.id,template,index:command.index};
 }
 const next=changeProject(p,revision,command);
 return {...data,projects:data.projects.map(x=>x.id===projectId?next:x)};
}
// 插槽索引以移除前的排列計算，包含最後一格。
// 拖放位置以移除前的插槽索引計算，避免向下移動偏一格。
export function reorderAtSlot(tasks,id,slot){
 const at=tasks.findIndex(t=>t.id===id);
 if(at<0||!Number.isSafeInteger(slot)||slot<0||slot>tasks.length)throw Error('無效拖曳位置');
 const ids=tasks.map(t=>t.id);ids.splice(at,1);ids.splice(slot>at?slot-1:slot,0,id);
 return ids;
}
// 只有放置成功才異動；原位置不增加版本，過期版本拒絕。
export function applyDrop(data,{projectId,revision,kind,id},slot,newId){
 const p=data.projects.find(p=>p.id===projectId);
 if(!p||p.revision!==revision)throw Error('案件已更新，請重新拖曳');
 if(!Number.isSafeInteger(slot)||slot<0||slot>p.tasks.length)throw Error('無效拖曳位置');
 if(kind==='template')return applyCase(data,projectId,revision,{type:'template',id:newId,templateId:id,index:slot});
 if(kind==='task'){
  const ids=reorderAtSlot(p.tasks,id,slot);
  if(ids.every((x,i)=>x===p.tasks[i].id))return data;
  return applyCase(data,projectId,revision,{type:'reorder',ids});
 }
 throw Error('無效拖曳類型');
}
