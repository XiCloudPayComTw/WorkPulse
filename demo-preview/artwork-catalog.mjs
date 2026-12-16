// Exact user catalog; stable category + title IDs, spare markers retained separately.
export function parseArtworkCatalog(text){
 let category='',spare=false;const out=[],seen=new Set();
 for(const raw of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
  const line=raw.trim();if(!line||/^-+$/.test(line))continue;
  if(line==='-以下有備品-'){if(!category)throw Error('備品缺分類');spare=true;continue;}
  if(/^-.+-$/.test(line)){category=line.slice(1,-1);spare=false;continue;}
  if(!category)throw Error('項目缺分類');
  const key=category+'\u0000'+line;if(seen.has(key))throw Error('重複分類項目');seen.add(key);
  let hash=2166136261;for(const ch of key)hash=Math.imul(hash^ch.codePointAt(0),16777619);
  const id='catalog-'+(hash>>>0).toString(16).padStart(8,'0');
  if(out.some(x=>x.id===id))throw Error('項目 ID 衝突');
  out.push({id,title:line,category,spare});
 }
 return out;
}
