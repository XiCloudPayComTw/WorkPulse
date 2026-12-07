// Inject React operations so ownership and disposal can be tested without a DOM.
export function createRegionRegistry({createRoot,flushSync}){
 const records=new Map();
 function unmount(key){
  const record=records.get(key);if(!record)return false;
  records.delete(key);
  try{record.root.unmount();}finally{delete record.host.dataset[record.marker];}
  return true;
 }
 function prepare({key,host,element,scope='page',marker}){
  const prior=records.get(key);
  if(prior&&(prior.host!==host||prior.scope!==scope||prior.marker!==marker))unmount(key);
  if(!records.has(key)){
   if([...records.values()].some(record=>record.host===host))throw Error('React host already owned');
   records.set(key,{host,scope,marker,root:createRoot(host)});
  }
  return {record:records.get(key),element};
 }
 function mountMany(items){
  if(items.some(item=>!item.host||!item.host.isConnected))return false;
  const pending=items.map(prepare);
  flushSync(()=>{for(const {record,element} of pending)record.root.render(element);});
  for(const {record} of pending)record.host.dataset[record.marker]='true';
  return true;
 }
 function mount(key,host,element,options){return mountMany([{key,host,element,...options}]);}
 function unmountScope(scope){for(const [key,record] of records)if(record.scope===scope)unmount(key);}
 function unmountAll(){for(const key of records.keys())unmount(key);}
 return Object.freeze({mount,mountMany,unmount,unmountScope,unmountAll,activeKeys:()=>[...records.keys()]});
}
