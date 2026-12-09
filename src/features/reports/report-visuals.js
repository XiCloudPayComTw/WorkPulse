// Presentation only: no changes to report totals, authorized rows, or exports.
export function dailyTrend(rows){
 const days=rows.slice(-20),max=Math.max(0,...days.map(x=>Number(x.hours)||0));
 return {max,days:days.map(x=>({...x,percent:max>0?Math.max(0,Math.min(100,Number(x.hours)/max*100)):0}))};
}
