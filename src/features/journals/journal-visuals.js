// Presentation only: use the existing authorized, filtered day aggregates.
export function historyVisibleTotals(groups){
 return groups.reduce((sum,g)=>({days:sum.days+1,tasks:sum.tasks+g.taskCount,hours:sum.hours+g.hours}),{days:0,tasks:0,hours:0});
}
export function journalStatusBadge(status,statuses){
 const known=typeof status==='string'&&Object.hasOwn(statuses,status);
 return {kind:known?status:'unknown',label:known?statuses[status]:'未分類狀態'};
}
