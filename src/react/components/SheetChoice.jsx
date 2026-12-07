import React,{useRef,useState} from 'react';
import {useDeferredFocus} from '../hooks/useDeferredFocus.js';
// Native uncontrolled select + existing delegated input/change pipeline, never a second draft writer.
export function SheetChoice({label,value,items,selectAttrs,full=false,disabled,sheetSupported,openSheet}){
 const ref=useRef(null),[nativeFallback,setNativeFallback]=useState(false),useSheet=sheetSupported&&!nativeFallback;
 const deferFocus=useDeferredFocus(ref),display=items.find(([key])=>key===value)?.[1]||'請選擇';
 function choose(origin){
  const select=ref.current;if(!select||select.disabled)return;
  const opened=openSheet(origin,label,items.map(([key,text])=>({value:key,label:text,selected:select.value===key})),next=>{
   if(!select.isConnected||select.disabled||select.value===next)return;
   select.value=next;select.dispatchEvent(new Event('input',{bubbles:true}));
   if(select.isConnected)select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  if(!opened){setNativeFallback(true);deferFocus();}
 }
 return <label className={'form-group'+(full?' full':'')}><span className="field-label">{label}</span><select ref={ref} className="input" {...selectAttrs} defaultValue={value} disabled={disabled} data-sheet-enhanced={useSheet?'1':undefined}>{items.map(([key,text])=><option key={key} value={key}>{text}</option>)}</select>{useSheet&&<button type="button" className="input wp-sheet-trigger" aria-haspopup="dialog" aria-expanded="false" aria-label={label+'：'+display} disabled={disabled} onClick={e=>choose(e.currentTarget)}>{display}</button>}</label>;
}
