import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import {buildApplicationBundle,injectApplicationBundle} from './frontend/react-bundle.mjs';
import {createHash} from 'node:crypto';
import {releaseCommit,releaseStamp} from './frontend/release-stamp.mjs';
import {buildPwa} from './build-pwa.mjs';
await rm('dist', { recursive: true, force: true });
await mkdir('dist/src', { recursive: true });
await Promise.all(['index.html', 'styles', 'favicon.svg'].map(path => cp(path, `dist/${path}`, { recursive: true })));
const application=await buildApplicationBundle();
await writeFile('dist/src/workpulse-app.js',application);
// 每次建置皆使用同一提交的資源網址；SRI 阻止 CDN 或快取回傳不同的應用程式。
const commit=releaseCommit(),query='?v='+commit;
const src='./src/workpulse-app.js'+query;
const integrity='sha384-'+createHash('sha384').update(application).digest('base64');
const html=injectApplicationBundle(await readFile('dist/index.html','utf8'),src)
 .replace('src="'+src+'"','src="'+src+'" integrity="'+integrity+'" onerror="document.getElementById(\'app\').textContent=\'WorkPulse 資源載入失敗或版本不符，請關閉網站分頁後重新開啟。\'"')
 .replace('./styles/index.css"', './styles/index.css'+query+'"')
 .replace('</head>',releaseStamp()+'</head>');
await writeFile('dist/index.html',html);
const cssIndex='dist/styles/index.css';
await writeFile(cssIndex,(await readFile(cssIndex,'utf8')).replace(/url\("(\.\/[\w.-]+\.css)"\)/g,(_,p)=>'url("'+p+query+'")'));
await buildPwa('dist',{assetQuery:query});
console.log('Built static assets in dist/ (one self-contained Vite application).');
