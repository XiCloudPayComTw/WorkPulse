// 歷史收合行為已移入共用正式控制器；預覽不再改寫正式原始碼。
export function compactHistorySource(source){
 for(const marker of ['expanded:new Set()', 'state.expanded.clear();historyPages.clear();state.expanded.add(date)', 'state.historyInitialKey!==key']){
  if(!source.includes(marker))throw Error('Shared history source changed: '+marker);
 }
 return source;
}
