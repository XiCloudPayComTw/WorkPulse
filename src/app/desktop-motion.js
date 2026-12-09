// One click ring and one page entrance at most. No timers, RAF loops, or retained page trees.
export function createDesktopMotion(win,doc){
 let ring=null,entrance=null;
 const enabled=()=>doc.visibilityState!=='hidden'&&win.matchMedia?.('(min-width:901px) and (prefers-reduced-motion:no-preference)').matches===true;
 function clearRing(){if(!ring)return;const old=ring;ring=null;old.animation.onfinish=null;old.animation.cancel();old.node.remove();}
 function clearEntrance(){if(!entrance)return;const old=entrance;entrance=null;old.onfinish=null;old.cancel();}
 function clear(){clearRing();clearEntrance();}
 function ripple(event){
  if(!enabled()||event.detail<1||event.button!==0||!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY)||doc.querySelector('.wp-dispatch-capture-mode')||event.target?.closest?.('button:disabled,[aria-disabled="true"]'))return;
  clearRing();
  const node=doc.createElement('span');node.className='wp-click-ripple';node.setAttribute('aria-hidden','true');node.style.left=event.clientX+'px';node.style.top=event.clientY+'px';
  const color=doc.querySelector('.wp-dispatch-workspace')?'#e34b66':'#2379e8';node.style.color=color;
  if(typeof node.animate!=='function')return;
  doc.body.append(node);
  const animation=node.animate([{transform:'translate(-50%,-50%) scale(.25)',opacity:.42},{transform:'translate(-50%,-50%) scale(1.65)',opacity:0}],{duration:240,easing:'cubic-bezier(.2,.7,.3,1)'});
  ring={node,animation};animation.onfinish=()=>{if(ring?.animation===animation)clearRing();};
 }
 function enter(node){
  clearEntrance();if(!enabled()||!node?.animate||doc.querySelector('.wp-dispatch-capture-mode'))return;
  const animation=node.animate([{opacity:.84},{opacity:1}],{duration:150,easing:'ease-out'});
  entrance=animation;animation.onfinish=()=>{if(entrance===animation)clearEntrance();};
 }
 return {ripple,enter,clear};
}
