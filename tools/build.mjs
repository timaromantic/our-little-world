import {mkdirSync,copyFileSync,rmSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['tools/check.mjs'],{stdio:'inherit'});rmSync('dist',{recursive:true,force:true});mkdirSync('dist/src',{recursive:true});for(const f of ['index.html','robots.txt','config.js','manifest.webmanifest','sw.js'])copyFileSync(f,'dist/'+f);for(const f of ['app.js','api.js','dom.js','time.js','style.css','realtime.js','book.js'])copyFileSync('src/'+f,'dist/src/'+f);writeFileSync('dist/.nojekyll','');
// Demo is restricted to local source checkout, not built output.
const p='dist/src/api.js';let s=readFileSync(p,'utf8');s=s.replace(/export const demo=.*?;\nexport const configured=/s,'export const demo=false;\nexport const configured=');writeFileSync(p,s);if(!s.includes('export const demo=false;'))throw Error('Demo removal failed');
console.log('Готово: dist/ (только разрешённые публичные файлы)');

execFileSync(process.execPath,['tools/icons.mjs'],{stdio:'inherit'});
const version=createHash('sha256').update(['index.html','src/app.js','src/api.js','src/style.css','src/dom.js','src/time.js','src/realtime.js','src/book.js','config.js','sw.js','manifest.webmanifest','tools/icons.mjs'].map(p=>readFileSync(p)).join('')).digest('hex').slice(0,12);
for(const f of ['index.html','src/app.js','src/api.js','src/book.js']){const path='dist/'+f;let t=readFileSync(path,'utf8');t=t.replace(/(\.\.?\/[-\w/.]+\.(?:js|css))(?=['"])/g,'$1?v='+version);writeFileSync(path,t)}
writeFileSync('dist/sw.js',readFileSync('dist/sw.js','utf8').replace('__BUILD_VERSION__',version));
