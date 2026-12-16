// Pages preview only. Keep one moving selection surface; no timers or animation loops.
export function createSlidingSelection(doc){
 const node=doc.createElement('span');node.className='wp-preview-slider';node.setAttribute('aria-hidden','true');
 let host=null,old=null;
 return function update(next,target,color){
  if(!next||!target||!next.isConnected||!target.getClientRects().length){node.remove();host=null;old=null;return;}
  const r=target.getBoundingClientRect(),p=next.getBoundingClientRect();
  const box={x:r.left-p.left+next.scrollLeft,y:r.top-p.top+next.scrollTop,w:r.width,h:r.height};
  if(host!==next){node.remove();host=next;old=null;}
  if(node.parentNode!==next){next.prepend(node);if(old)node.getBoundingClientRect();}
  const same=old&&Object.keys(box).every(k=>Math.abs(box[k]-old[k])<.5);
  node.style.setProperty('--slide-color',color);
  if(same)return;
  if(!old)node.classList.add('wp-slide-initial');
  Object.assign(node.style,{width:box.w+'px',height:box.h+'px',transform:'translate('+box.x+'px,'+box.y+'px)'});
  if(!old){node.getBoundingClientRect();node.classList.remove('wp-slide-initial');}
  old=box;
 };
}
