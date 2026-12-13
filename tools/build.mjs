import {mkdirSync,copyFileSync,rmSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['tools/check.mjs'],{stdio:'inherit'});rmSync('dist',{recursive:true,force:true});mkdirSync('dist/src',{recursive:true});for(const f of ['index.html','robots.txt','config.js'])copyFileSync(f,'dist/'+f);for(const f of ['app.js','api.js','dom.js','time.js','style.css'])copyFileSync('src/'+f,'dist/src/'+f);writeFileSync('dist/.nojekyll','');
// Demo is restricted to local source checkout, not built output.
const p='dist/src/api.js';let s=readFileSync(p,'utf8');s=s.replace(/export const demo=.*?;\nexport const configured=/s,'export const demo=false;\nexport const configured=');writeFileSync(p,s);if(!s.includes('export const demo=false;'))throw Error('Demo removal failed');
console.log('Готово: dist/ (только разрешённые публичные файлы)');
