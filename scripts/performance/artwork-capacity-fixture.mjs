// 容量壓測固定虛構交易：初始店家、模板、品項、期初庫存，之後交替出庫與退回。
export function capacityFixture(count){
 if(!Number.isSafeInteger(count)||count<4||count>1000)throw Error('測試筆數無效');
 const commands=[
 {type:'store.add',id:'s',name:'壓測店家'},
 {type:'template.add',id:'t',title:'圖貼',category:'機台'},
 {type:'product.add',id:'p',familyId:'t',sku:'PERF-1',name:'機台圖貼',unit:'張',specification:'A4',version:'1'},
 {type:'stock.move',id:'opening',productId:'p',kind:'opening',date:'2026-12-01',quantity:100}];
 while(commands.length<count){const i=commands.length;commands.push({type:'stock.move',id:'move-'+i,productId:'p',storeId:'s',kind:i%2===0?'issue':'return',date:'2026-12-02',quantity:1});}
 return commands.map((command,i)=>({revision:i+1,actor:'perf@example.test',occurredAt:'2026-12-11T00:00:00Z',input:{companyId:'jie',requestId:'capacity-test-'+(i+1),expectedRevision:i,command}}));
}
