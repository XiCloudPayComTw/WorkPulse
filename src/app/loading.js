import {COMPANY_LOGOS} from './company-logos.js';
/** Delayed shared loading surface; active writes take priority over reads. */
const wpLoadingRequests=new Map();
let wpLoadingSequence=0,wpLoadingReveal=null,wpLoadingSurface=null,wpLoadingRoot=null,wpLoadingPriorInert=false,wpLoadingFocus=null;
function wpLoadingMessage(){return [...wpLoadingRequests.values()].some(x=>x==='正在儲存資料…')?'正在儲存資料…':([...wpLoadingRequests.values()].at(-1)||'正在讀取資料…');}
function wpLoadingRefresh(){const label=wpLoadingSurface?.querySelector('.wp-loading-text');if(label)label.textContent=wpLoadingMessage();wpLoadingSurface?.classList?.toggle('wp-read-overlay',wpLoadingMessage()!=='正在儲存資料…');}
export function startFieldLoading(message='正在讀取資料…'){
 const id=++wpLoadingSequence;wpLoadingRequests.set(id,message);
 if(wpLoadingSurface){wpLoadingRefresh();return id;}
 if(wpLoadingReveal!==null)return id;
 wpLoadingReveal=setTimeout(()=>{
  wpLoadingReveal=null;
  if(!wpLoadingRequests.size||typeof document==='undefined'||!document.body?.appendChild)return;
  const el=document.createElement('div');el.className='wp-loading-overlay';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
  el.innerHTML='<div class="wp-loading-card">'+brandBadge()+'<p class="wp-loading-text"></p></div>';
  document.body.appendChild(el);wpLoadingSurface=el;wpLoadingRefresh();
  wpLoadingRoot=document.querySelector?.('#app')||null;wpLoadingFocus=document.activeElement;
  if(wpLoadingRoot&&'inert' in wpLoadingRoot){wpLoadingPriorInert=wpLoadingRoot.inert;wpLoadingRoot.inert=true;}
  el.tabIndex=-1;el.focus?.({preventScroll:true});
 },180);return id;
}
export function stopFieldLoading(id){
 wpLoadingRequests.delete(id);
 if(!wpLoadingRequests.size){
  if(wpLoadingReveal!==null){clearTimeout(wpLoadingReveal);wpLoadingReveal=null;}
  if(wpLoadingSurface){
   const surface=wpLoadingSurface;wpLoadingSurface=null;
   surface.setAttribute('aria-hidden','true');surface.style.pointerEvents='none';
   if(surface.animate&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    const fade=surface.animate([{opacity:1},{opacity:0}],{duration:150,fill:'forwards'});
    fade.finished.then(()=>surface.remove(),()=>surface.remove());
   }else surface.remove();
  }
  if(wpLoadingRoot&&'inert' in wpLoadingRoot)wpLoadingRoot.inert=wpLoadingPriorInert;
  if(wpLoadingFocus?.isConnected&&!wpLoadingFocus.disabled)wpLoadingFocus.focus?.({preventScroll:true});
  wpLoadingRoot=null;wpLoadingFocus=null;wpLoadingPriorInert=false;
 }else wpLoadingRefresh();
}

export function brandBadge(){
  // 兩張原圖貼合圓角霧面外殼，實體側邊在翻到 90 度時仍可見。
  const rim=Array.from({length:19},(_,i)=>'<i style="transform:translateZ('+(i-9)+'px)"></i>').join('');
  return `<div class="wp-badge-stage" aria-hidden="true"><div class="wp-badge-body">${rim}<span><img src="${COMPANY_LOGOS.jie}" alt=""></span><span><img src="${COMPANY_LOGOS.dian}" alt=""></span></div></div>`;
}
