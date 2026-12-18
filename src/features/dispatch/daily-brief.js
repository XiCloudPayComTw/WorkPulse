import {renderRosterPicker} from './roster.js';
import {esc} from '../../shared/utils.js';

export const BRIEF_DURATIONS=Object.freeze({full:'全天',am:'上午半天',pm:'下午半天'});
export function briefWeekday(date){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';
 const d=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)return '';
 return ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'][d.getUTCDay()];
}
const newTask=()=>({work:'',people:''});
export function createDailyBrief(date){return {date:briefWeekday(date)?date:'',duration:'full',location:'',tasks:[newTask()],note:''};}
export function updateDailyBrief(draft,field,value,index){
 if(typeof value!=='string')return draft;
 if(field==='duration')return Object.hasOwn(BRIEF_DURATIONS,value)?{...draft,duration:value}:draft;
 if(['date','location','note'].includes(field))return {...draft,[field]:value};
 if(!['work','people'].includes(field)||!Number.isInteger(index)||!draft.tasks[index])return draft;
 return {...draft,tasks:draft.tasks.map((task,i)=>i===index?{...task,[field]:value}:task)};
}
export function addBriefTask(draft){return {...draft,tasks:[...draft.tasks,newTask()]};}
export function removeBriefTask(draft,index){
 if(draft.tasks.length<=1||!Number.isInteger(index)||!draft.tasks[index])return draft;
 return {...draft,tasks:draft.tasks.filter((_,i)=>i!==index)};
}
export function briefValidation(draft){
 if(!briefWeekday(draft.date))return '請選擇有效日期。';
 if(!Object.hasOwn(BRIEF_DURATIONS,draft.duration))return '請選擇全天或半天。';
 if(!draft.location.trim())return '請填寫工作地點。';
 for(const [i,task] of draft.tasks.entries()){
  if(!task.work.trim()||!task.people.trim())return '請填寫第 '+(i+1)+' 項的工作內容及對應人員。';
 }
 return '';
}
function field(label,name,value,extra=''){
 return '<label class="wp-brief-field"><span>'+label+'</span><input class="input" data-brief-field="'+name+'" value="'+esc(value)+'" '+extra+'></label>';
}
export function renderDailyBrief(draft,{capture=false,error='',roster=null,rosterPanel='',storagePanel='',storageBusy=false,storageEnabled=false,captureSaved=null,readOnly=false}={}){
 if(capture&&!briefValidation(draft)){
  return '<section class="wp-brief-page wp-brief-capture" data-wp-daily-brief><article class="wp-brief-card" aria-labelledby="wp-brief-title"><div class="wp-brief-kicker">點石成金 / DAILY BRIEF</div><h1 id="wp-brief-title" tabindex="-1">今日工作交代</h1>'+(captureSaved===false?'<p class="wp-brief-unsaved">未儲存草稿</p>':'')+'<div class="wp-brief-date"><div><time datetime="'+esc(draft.date)+'">'+esc(draft.date.replaceAll('-','/'))+'</time><span>'+briefWeekday(draft.date)+'</span></div><strong>'+BRIEF_DURATIONS[draft.duration]+'</strong></div><div class="wp-brief-location"><span>工作地點</span><p>'+esc(draft.location)+'</p></div><div class="wp-brief-list"><div class="wp-brief-list-heading"><span>工作事項</span><span>對應人員</span></div>'+draft.tasks.map((task,i)=>'<div class="wp-brief-item"><div class="wp-brief-number">'+String(i+1).padStart(2,'0')+'</div><p class="wp-brief-work">'+esc(task.work)+'</p><p class="wp-brief-people"><span class="wp-brief-mobile-person">人員：</span>'+esc(task.people)+'</p></div>').join('')+'</div><div class="wp-brief-note"><span>備註</span><p>'+esc(draft.note.trim()?draft.note:'—')+'</p></div><footer class="wp-brief-signature"><span>WorkPulse</span><span>點石成金・每日工作安排</span></footer></article><div class="wp-brief-capture-tools"><p id="wp-brief-fit" class="small muted" role="status">截圖範圍為上方工作單；內容過長可捲動查看，不會截斷。</p><button type="button" class="soft-button" data-action="brief-edit">'+(readOnly?'返回查閱':'返回編輯')+'</button></div></section>';
 }
 if(readOnly)return '<section class="wp-brief-page" data-wp-daily-brief><div class="wp-brief-editor"><h2>工作交代查閱</h2><p class="small muted">唯讀權限，請選擇日期並讀取正式工作單。</p>'+field('日期','date',draft.date,'type="date"')+(captureSaved&&!briefValidation(draft)?'<div class="wp-brief-location"><span>工作地點</span><p>'+esc(draft.location)+'</p></div><p>'+esc(BRIEF_DURATIONS[draft.duration])+'</p><div class="wp-brief-list">'+draft.tasks.map(t=>'<div><strong>'+esc(t.work)+'</strong><p>'+esc(t.people)+'</p></div>').join('')+'</div><p>'+esc(draft.note)+'</p><button class="soft-button" data-action="brief-preview">截圖模式</button>':'<p class="small muted">尚未載入工作單。</p>')+'</div>'+storagePanel+'</section>';
 return '<section class="wp-brief-page" data-wp-daily-brief><div class="wp-brief-editor" '+(storageBusy?'inert':'')+'><div class="wp-brief-editor-title"><div class="wp-brief-kicker">點石成金 / DAILY BRIEF</div><h2>今日工作交代</h2><p>'+ (storageEnabled?'填寫今日安排，截圖模式會先儲存工作單。':'填寫今日安排，再切換截圖工作單。')+'</p></div><div class="wp-brief-meta">'+field('日期','date',draft.date,'type="date"')+'<div class="wp-brief-week"><span>星期</span><output id="wp-brief-weekday">'+(briefWeekday(draft.date)||'—')+'</output></div><label class="wp-brief-field"><span>作業時段</span><select class="input" data-brief-field="duration">'+Object.entries(BRIEF_DURATIONS).map(([key,label])=>'<option value="'+key+'" '+(draft.duration===key?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div>'+field('工作地點','location',draft.location,'type="text" placeholder="工程現場／地址" autocomplete="off"')+'<div class="wp-brief-editor-list"><div class="wp-brief-list-head"><h3>工作事項與人員</h3><button type="button" class="soft-button mini" data-action="brief-add">＋ 新增工作</button></div>'+draft.tasks.map((task,i)=>'<div class="wp-brief-edit-task"><div class="wp-brief-edit-number"><span>工作 '+String(i+1).padStart(2,'0')+'</span><button type="button" class="wp-brief-remove" data-action="brief-remove" data-index="'+i+'" aria-label="移除第 '+(i+1)+' 項工作" '+(draft.tasks.length===1?'disabled':'')+'>移除</button></div><label class="wp-brief-field"><span>工作內容</span><textarea class="input" rows="2" data-brief-field="work" data-index="'+i+'" placeholder="今日工作事項">'+esc(task.work)+'</textarea></label><label class="wp-brief-field"><span>對應人員</span><textarea class="input" rows="2" data-brief-field="people" data-index="'+i+'" placeholder="姓名，多人以頓號分隔">'+esc(task.people)+'</textarea>'+renderRosterPicker(roster,i)+'</label></div>').join('')+'</div><label class="wp-brief-field"><span>備註（選填）</span><textarea class="input" rows="2" data-brief-field="note" placeholder="注意事項或補充說明">'+esc(draft.note)+'</textarea></label><p class="wp-brief-error" id="wp-brief-error" role="alert">'+esc(error)+'</p><div class="wp-brief-edit-actions"><button type="button" class="soft-button primary" data-action="brief-preview">截圖模式</button><button type="button" class="soft-button ghost" data-action="brief-reset">清空工作單</button></div><p class="wp-brief-storage small muted">'+(storageEnabled?'點擊截圖模式即儲存；成功後才會顯示截圖。':'本機展示僅保留於此分頁記憶體，關閉／重新整理會遺失。')+' 人員可手動輸入或使用已讀取的點石成金專屬名單。</p></div>'+storagePanel+rosterPanel+'</section>';
}
