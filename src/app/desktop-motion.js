// Three bounded slots: click ring, page entrance, and current interaction feedback.
// No timers, RAF loops, persistent listeners, or delayed business actions.
export const DESKTOP_MOTION=Object.freeze({ring:240,entrance:150,feedback:180});
export function createDesktopMotion(win,doc){
 const slots={ring:null,entrance:null,feedback:null};
 let suspended=false;
 const enabled=()=>!suspended&&doc.visibilityState!=='hidden'&&win.matchMedia?.('(min-width:901px) and (prefers-reduced-motion:no-preference)').matches===true&&!doc.querySelector('.wp-dispatch-capture-mode');
 function stop(kind,expected=null){
  const item=slots[kind];
  if(!item||(expected&&item.animation!==expected))return;
  slots[kind]=null;
  item.animation.onfinish=null;item.animation.oncancel=null;
  item.animation.cancel();item.dispose?.();
 }
 function clearFeedback(){stop('feedback');}
 function clearContent(){stop('entrance');clearFeedback();}
 function clear(){stop('ring');clearContent();}
 function suspend(){suspended=true;clear();doc.documentElement?.classList?.add('wp-motion-suspended');}
 function resume(){suspended=false;doc.documentElement?.classList?.remove('wp-motion-suspended');}
 function start(kind,node,frames,options,dispose){
  stop(kind);
  if(!enabled()||!node?.animate||node.isConnected===false){dispose?.();return;}
  let animation;
  try{animation=node.animate(frames,options);}
  catch{dispose?.();return;}
  animation.id='wp-motion-'+kind;
  slots[kind]={animation,dispose};
  // Both natural completion and external cancellation release the same slot.
  animation.onfinish=animation.oncancel=()=>stop(kind,animation);
 }
 function ripple(event){
  if(!enabled()||event.detail<1||event.button!==0||!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY)||event.target?.closest?.('button:disabled,[aria-disabled="true"],[inert]'))return;
  stop('ring');
  const node=doc.createElement('span');node.className='wp-click-ripple';node.setAttribute('aria-hidden','true');node.style.left=event.clientX+'px';node.style.top=event.clientY+'px';
  node.style.color=doc.querySelector('.wp-dispatch-workspace')?'#e34b66':'#2379e8';
  if(typeof node.animate!=='function')return;
  doc.body.append(node);
  start('ring',node,[{transform:'translate(-50%,-50%) scale(.25)',opacity:.42},{transform:'translate(-50%,-50%) scale(1.65)',opacity:0}],{duration:DESKTOP_MOTION.ring,easing:'cubic-bezier(.2,.7,.3,1)'},()=>node.remove());
 }
 function enter(node){
  start('entrance',node,[{opacity:.84},{opacity:1}],{duration:DESKTOP_MOTION.entrance,easing:'ease-out'});
 }
 function feedback(node){
  // Opacity only: preserve form geometry, pointer targets and focus.
  start('feedback',node,[{opacity:.72},{opacity:1}],{duration:DESKTOP_MOTION.feedback,easing:'ease-out'});
 }
 return {ripple,enter,feedback,clearFeedback,clearContent,clear,suspend,resume};
}
