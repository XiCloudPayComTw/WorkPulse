import React,{memo} from 'react';

const navShapes=Object.freeze({
 dashboard:<>{[[3,3],[14,3],[3,14],[14,14]].map(([x,y])=><rect key={x+'-'+y} x={x} y={y} width="7" height="7" rx="1.5"/>)}</>,
 pen:<><path d="M12 19h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4Z"/></>,
 calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
 chart:<><path d="M3 3v18h18"/><path d="M8 16V9M13 16V5M18 16v-4"/></>,
 settings:<><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="M4.7 9a8 8 0 0 1 .8-1.9L4.4 5.3l1.9-1.9 1.8 1.1A8 8 0 0 1 10 3.7L10.5 2h3L14 3.7a8 8 0 0 1 1.9.8l1.8-1.1 1.9 1.9-1.1 1.8a8 8 0 0 1 .8 1.9l1.8.5v3l-1.8.5a8 8 0 0 1-.8 1.9l1.1 1.8-1.9 1.9-1.8-1.1a8 8 0 0 1-1.9.8l-.5 1.7h-3l-.5-1.7a8 8 0 0 1-1.9-.8l-1.8 1.1-1.9-1.9 1.1-1.8a8 8 0 0 1-.8-1.9L3 14.5v-3Z" transform="translate(0 -.7) scale(1 .95)"/></>,
 clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
 palette:<><path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.5-3.3 2 2 0 0 1 1.5-3.2H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="11" r=".8"/><circle cx="10" cy="7" r=".8"/><circle cx="15" cy="7.5" r=".8"/></>,
 users:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 11a3 3 0 1 0 0-6m1 15h3v-2a5 5 0 0 0-4-5"/></>
 });
function NavIcon({name,size}){
 return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{navShapes[name]||navShapes.dashboard}</svg>;
}
const NavButton=memo(function NavButton({item,selected,mobile}){
 return <button type="button" className={'nav-link '+(selected?'active':'')} data-action="navigate" data-view={item.id} aria-current={selected?'page':'false'}><NavIcon name={item.symbol} size={mobile?18:19}/><span>{item.label}</span></button>;
});
// The controller supplies visible routes. Do not replicate auth or navigation policy here.
export const Navigation=memo(function Navigation({items,view,mobile=false}){
 return items.map(item=><NavButton key={item.id} item={item} selected={view===item.id} mobile={mobile}/>);
});
