// Pages preview compilation only. Fail closed if the source's history contract changes.
export function compactHistorySource(source){
 function once(a,b){if(source.split(a).length!==2)throw Error('Preview history source changed: '+a);source=source.replace(a,()=>b);}
 once('expanded:new Set([today,shiftDate(today,-1)])','expanded:new Set()');
 once("if(groups.length&&state.historyInitialKey!==key){state.historyInitialKey=key;state.expanded.add(groups[0].date);}","if(state.historyInitialKey!==key){state.historyInitialKey=key;state.expanded.clear();historyPages.clear();}");
 once("if(groups.length&&!groups.some(g=>state.expanded.has(g.date)))state.expanded.add(groups[0].date);","for(const date of state.expanded){if(!groups.some(g=>g.date===date))state.expanded.delete(date);}");
 once("if(open){state.expanded.add(date);historyPages.set(date,page);}else{state.expanded.delete(date);historyPages.delete(date);}","if(open){state.expanded.clear();historyPages.clear();state.expanded.add(date);historyPages.set(date,page);}else{state.expanded.delete(date);historyPages.delete(date);}");
 return source;
}
