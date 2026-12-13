import {writeFileSync} from 'node:fs';
const url=(process.env.SUPABASE_URL||'').trim().replace(/\/$/,'');
const key=(process.env.SUPABASE_PUBLISHABLE_KEY||'').trim();
if(Boolean(url)!==Boolean(key)) throw Error('Нужно указать URL и публичный ключ вместе.');
if(url&&!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw Error('Некорректный Project URL.');
if(key){let safe=/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);if(!safe&&/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)){try{safe=JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon'}catch{}}if(!safe)throw Error('Допускается только publishable или anon key.');}
writeFileSync('config.js','export const config='+JSON.stringify({url,key})+';\n');
console.log(url?'Публичная конфигурация создана.':'Конфигурация отсутствует: вход закрыт.');
