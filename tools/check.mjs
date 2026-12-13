import {readdirSync,readFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';
for(const f of readdirSync('src').filter(x=>x.endsWith('.js')))execFileSync(process.execPath,['--check','src/'+f],{stdio:'inherit'});
const cfg=readFileSync('config.js','utf8');if(/sb_secret_[A-Za-z0-9_-]+/.test(cfg))throw Error('Secret key detected');for(const m of cfg.matchAll(/eyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)){try{if(JSON.parse(Buffer.from(m[1],'base64url')).role!=='anon')throw Error('Not an anon key')}catch(e){throw Error('Unsafe JWT config')}}
console.log('Синтаксис JS и проверка публичного ключа: OK');
