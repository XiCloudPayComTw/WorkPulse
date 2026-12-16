import {createFixedReportTransport} from './fixed-report-transport.mjs';
const $=id=>document.getElementById(id),scope=document.body.dataset.scope,owner=document.body.dataset.owner==='true',key='workpulse:fixed-role-lab:device:v1:'+scope;
let t,epoch=0,busy=false;
const message=v=>{$('status').textContent=v;};
function clearReport(){$('report').hidden=true;$('metrics').replaceChildren();$('groups').replaceChildren();}
function clear(){t=null;clearReport();$('filters').hidden=true;$('start').value='';$('end').value='';}
function render(r){clearReport();for(const [name,value] of [['工作項目',r.count],['累計工時',r.hours],['已完成',r.completed],['完成率',r.rate+'%']]){const cell=document.createElement('div'),n=document.createElement('span'),v=document.createElement('strong');cell.className='metric';n.textContent=name;v.textContent=value;cell.append(n,v);$('metrics').append(cell);}
 for(const [label,rows] of [['人員統計',r.byEmployee],['專案統計',r.byProject],['每日趨勢',r.byDay]]){const title=document.createElement('h2'),table=document.createElement('table'),head=document.createElement('tr');title.textContent=label;for(const name of ['項目','工作數','工時','完成數','完成率']){const th=document.createElement('th');th.textContent=name;head.append(th);}table.append(head);for(const r of rows){const tr=document.createElement('tr');for(const value of [r.label,r.tasks,r.hours,r.completed,r.rate+'%']){const td=document.createElement('td');td.textContent=value;tr.append(td);}table.append(tr);}$('groups').append(title,table);}
 $('report').hidden=false;
}
function controls(){$('connect').disabled=busy;$('query').disabled=busy||!t;$('start').disabled=busy;$('end').disabled=busy;document.body.dataset.phase=busy?'busy':t?'ready':'disconnected';}
async function action(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){clear();message(e.message||'統計未確認');}finally{busy=false;controls();}}
async function query(){const e=epoch,c=t;clearReport();const r=await c.read($('start').value,$('end').value);if(e!==epoch||c!==t)return;render(r);message('已確認統計資料');}
$('connect').onclick=()=>action(async()=>{const e=epoch;clear();if(!/^[A-Za-z0-9_-]{43}$/.test(scope))throw Error('登入範圍不符');const c=createFixedReportTransport(google.script.run,{owner,readCredential:()=>localStorage.getItem(key)}),s=await c.connect();if(e!==epoch)return;t=c;const first=s.rangeMonths[0],lastMonth=s.rangeMonths.at(-1),[y,m]=lastMonth.split('-').map(Number),last=lastMonth+'-'+new Date(Date.UTC(y,m,0)).getUTCDate();for(const k of ['start','end']){$(k).min=first+'-01';$(k).max=last;}$('start').value=$('start').min;$('end').value=last;$('filters').hidden=false;await query();});
$('query').onclick=()=>action(query);for(const k of ['start','end'])$(k).addEventListener('input',clearReport);
addEventListener('storage',e=>{if(e.key===key){epoch++;clear();message('憑證已變更，請重新確認');controls();}});
controls();
