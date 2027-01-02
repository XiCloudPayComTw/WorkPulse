import { CATEGORIES } from './data.js';
export function normalizeCategories(list){
 if(!Array.isArray(list))return [...CATEGORIES];
 const items=list.map(v=>String(v??'').trim()).filter(Boolean);
 if(!items.length||items.length>60||items.some(v=>v.length>100)||
    new Set(items.map(v=>v.toLocaleLowerCase('zh-TW'))).size!==items.length)
  throw Error('工作類型清單格式錯誤或名稱重複');
 return items;
}
export function addWorkCategory(list,name){
 const next=String(name||'').trim();
 if(!next||next.length>100)throw Error('工作類型名稱需為 1 至 100 字');
 return normalizeCategories([...normalizeCategories(list),next]);
}
export function renameWorkCategory(list,oldName,name){
 const target=String(name||'').trim();
 if(!target||target.length>100)throw Error('工作類型名稱需為 1 至 100 字');
 const current=normalizeCategories(list);
 if(!current.includes(oldName))throw Error('找不到要編輯的工作類型');
 return normalizeCategories(current.map(v=>v===oldName?target:v));
}

export function renameLocalWorkCategory(store,previous,target){
 const categories=renameWorkCategory(store.categories||CATEGORIES,previous,target);
 return {...store,categories,journals:store.journals.map(journal=>({
  ...journal,tasks:journal.tasks.map(task=>task.category===previous?{
   ...task,category:target,title:task.title===previous?target:task.title
  }:task)
 }))};
}

// Group metadata is separate from journal category keys. Historical records retain their labels.
export function categoryCatalog(categories,stored){
 if(stored&&Array.isArray(stored.groups)&&Array.isArray(stored.entries))return structuredClone(stored);
 return {groups:[],entries:normalizeCategories(categories).map(name=>({name,group:'',description:'',active:true}))};
}
export function activeCatalogNames(catalog){
 return normalizeCategories([...catalog.groups.flatMap(g=>g.active?catalog.entries.filter(e=>e.active&&e.group===g.name).map(e=>e.name):[]),...catalog.entries.filter(e=>e.active&&!e.group).map(e=>e.name)]);
}
export function editCategoryCatalog(catalog,d){
 const next=structuredClone(catalog),group=d.kind==='categoryGroups',list=group?next.groups:next.entries;
 const name=String(d.name||'').trim(),description=String(d.description||'').trim(),groupName=String(d.group||'');
 if(!name||name.length>(group?60:100)||description.length>300||(!group&&groupName&&!next.groups.some(g=>g.name===groupName)))throw Error('請確認名稱、群組與適用說明');
 if(list.some(x=>x.name!==d.id&&x.name.toLocaleLowerCase()===name.toLocaleLowerCase()))throw Error('名稱不可重複');
 const index=list.findIndex(x=>x.name===d.id);
 if(d.id&&index<0)throw Error('找不到要編輯的資料');
 if(index>=0)list.splice(index,1);
 const position=Number(d.order);if(!Number.isInteger(position)||position<1||position>list.length+1)throw Error('請輸入有效排序位置');
 list.splice(position-1,0,group?{name,active:d.active===true}:{name,group:groupName,description,active:d.active===true});
 if(group&&d.id&&d.id!==name)for(const e of next.entries)if(e.group===d.id)e.group=name;
 if(next.entries.length>60||next.groups.length>20)throw Error('工作類型最多 60 個、群組最多 20 個');
 activeCatalogNames(next);return next;
}
