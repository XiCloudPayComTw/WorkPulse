import {APP_VERSION} from '../../src/shared/release.js';
import {build} from 'vite';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {compactHistorySource} from '../../demo-preview/compact-history.mjs';
import {dispatchHistorySource} from '../../demo-preview/dispatch-history-source.mjs';

// One self-contained front-end artifact for Pages, unified GAS and browser probes.
export async function buildApplicationBundle({previewHistory=false}={}){
 const configFile=fileURLToPath(new URL('../../vite.config.mjs',import.meta.url));
 let transformed=false;
 const plugins=previewHistory?[{name:'workpulse-preview-compact-history',enforce:'pre',transform(code,id){if(id===fileURLToPath(new URL('../../src/app/main.js',import.meta.url))){transformed=true;return {code:dispatchHistorySource(compactHistorySource(code)),map:null};}}}]:[];
 const result=await build({configFile,plugins,mode:'production',define:{'process.env.NODE_ENV':JSON.stringify('production'),__WORKPULSE_APP_VERSION__:JSON.stringify(APP_VERSION)},logLevel:'warn',build:{write:false,emptyOutDir:false}});
 if(previewHistory&&!transformed)throw Error('Preview history source not transformed');
 const outputs=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
 if(outputs.length!==1||outputs[0].type!=='chunk'||outputs[0].imports.length||outputs[0].dynamicImports.length)
  throw Error('Expected one self-contained application IIFE');
 const code=outputs[0].code;
 if(!code.includes('WorkPulseReact')||!code.includes('data-wp-react-header')||!code.includes('WORKPULSE_UNIFIED_PORTAL'))throw Error('Application entry missing');
 console.log('PERF Vite application bundle bytes: '+Buffer.byteLength(code,'utf8')+'; gzip bytes: '+gzipSync(code).byteLength+'; sha256: '+createHash('sha256').update(code).digest('hex'));
 return code;
}
export function injectApplicationBundle(html,src){
 const marker='<script type="module" src="./src/app.js"></script>';
 if(html.split(marker).length!==2||!/^[/a-zA-Z0-9_.-]+(?:\?v=[a-f0-9]{40})?$/.test(src))throw Error('Invalid application script insertion');
 return html.replace(marker,'<script defer src="'+src+'"></script>');
}
