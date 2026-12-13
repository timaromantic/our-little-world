const VERSION='__BUILD_VERSION__',CACHE='love-shell-'+VERSION;
const ROOT=new URL('./',self.location.href),PATHS=['index.html','src/app.js','src/api.js','src/dom.js','src/time.js','src/realtime.js','src/style.css','config.js','manifest.webmanifest','apple-touch-icon.png','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png'];
const urls=PATHS.map(p=>new URL(p,ROOT).href),safePaths=new Set(urls.map(u=>new URL(u).pathname));
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(urls.map(u=>new Request(u,{cache:'reload'})))))});
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('love-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE')self.skipWaiting()});
self.addEventListener('fetch',event=>{const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==ROOT.origin||req.headers.has('Authorization'))return;
 const navigation=req.mode==='navigate'&&(u.pathname===ROOT.pathname||u.pathname===ROOT.pathname+'index.html');if(!navigation&&!safePaths.has(u.pathname))return;
 // Never cache query strings or private requests. Versioned assets use the public path only.
 if(!navigation&&u.search&&u.search!=='?v='+VERSION)return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE),key=navigation?new URL('index.html',ROOT).href:u.origin+u.pathname;try{const response=await fetch(req,{cache:'no-cache'});if(response.ok&&response.type==='basic'&&!response.redirected)await cache.put(key,response.clone());return response}catch{const cached=await cache.match(key);return cached||Response.error()}})());
});
const routes=new Set(['home','message','heart','letter','card','dream','album','video','surprise','manage']);
self.addEventListener('push',event=>{let d={};try{d=event.data?.json()||{}}catch{}const route=routes.has(d.route)?d.route:'home';event.waitUntil(self.registration.showNotification(typeof d.title==='string'?d.title.slice(0,80):'Наш маленький мир',{body:typeof d.body==='string'?d.body.slice(0,180):'У тебя новый момент ♡',icon:new URL('icons/icon-192.png',ROOT).href,tag:typeof d.tag==='string'?d.tag.slice(0,150):'love-update',data:{route}}))});
self.addEventListener('notificationclick',event=>{event.notification.close();const route=routes.has(event.notification.data?.route)?event.notification.data.route:'home';event.waitUntil((async()=>{const target=new URL('./?view='+route,ROOT);for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){const u=new URL(client.url);if(u.origin===ROOT.origin&&u.pathname.startsWith(ROOT.pathname)){await client.focus();client.postMessage({type:'OPEN_ROUTE',route});return}}await self.clients.openWindow(target.href)})())});
