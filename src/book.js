import {el,button,p} from './dom.js';

export const BOOK_DEFAULTS=Object.freeze({
 title:'Наша история любви',
 intro:'Среди миллионов людей мы нашли друг друга. И теперь каждое мгновение, каждый взгляд, каждая улыбка становятся частью нашей маленькой истории.\n\nПусть эта книга хранит всё то, что мы никогда не захотим забывать.',
 ending:'У нашей истории ещё столько непрожитых дней, несделанных фотографий, неисполненных мечтаний и моментов, которые мы обязательно сохраним здесь.\n\nЯ хочу, чтобы однажды мы открыли эту книгу спустя много лет и снова улыбнулись, вспоминая, с чего всё начиналось.\n\nПока мы вместе, у этой истории не будет последней страницы.',
 order:'album',captions:true,cover:'',introPhoto:'',endPhoto:''
});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const BOOK_LAYOUTS=[['auto','Автоматически'],['portrait','Вертикальная'],['landscape','Горизонтальная'],['polaroid','Полароид'],['side','Два рядом'],['stack','Два друг под другом'],['flowers','Цветы'],['ribbon','Атласная лента'],['gold','Золотая рамка'],['note','Романтическая записка']];
export function bookCrop(raw={}){
 const number=(v,f,min,max)=>Number.isFinite(v)?clamp(v,min,max):f;
 return {fit:raw?.fit==='fill'?'fill':'contain',zoom:number(raw?.zoom,1,1,3),x:number(raw?.x,50,0,100),y:number(raw?.y,50,0,100)};
}
export function bookSlot(raw={},valid=null){
 const x=bookCrop(raw);if(typeof raw?.photoId==='string'&&raw.photoId&&(!valid||valid.has(raw.photoId)))x.photoId=raw.photoId;return x
}
export function bookPageEdit(raw={},valid=null){
 const layout=BOOK_LAYOUTS.some(([k])=>k===raw?.layout)?raw.layout:'auto';
 const slots={};for(const [k,v] of Object.entries(raw?.slots||{})){if(k.length<=100&&v&&typeof v==='object')slots[k]=bookSlot(v,valid)}
 return {layout,slots,...(typeof raw?.caption==='string'?{caption:raw.caption.slice(0,180)}:{})}
}
export function bookImageGeometry(w,h,iw,ih,raw={}){
 const crop=bookCrop(raw);if(![w,h,iw,ih].every(n=>Number.isFinite(n)&&n>0))return {width:0,height:0,left:0,top:0};
 const scale=(crop.fit==='fill'?Math.max(w/iw,h/ih)*crop.zoom:Math.min(w/iw,h/ih));
 const width=iw*scale,height=ih*scale;
 return {width,height,left:(w-width)*(crop.fit==='fill'?crop.x/100:.5),top:(h-height)*(crop.fit==='fill'?crop.y/100:.5)}
}
export function paintBookCrop(node,raw={}){
 const crop=bookCrop(raw),img=node.querySelector('img');if(!img)return;
 node.dataset.fit=crop.fit;img.style.objectFit=crop.fit==='fill'?'cover':'contain';img.style.objectPosition=crop.fit==='fill'?crop.x+'% '+crop.y+'%':'50% 50%';img.style.transformOrigin=crop.x+'% '+crop.y+'%';img.style.transform=crop.fit==='fill'?'scale('+crop.zoom+')':'none';
}

export const bookHash=s=>Array.from(String(s)).reduce((h,c)=>(Math.imul(h,31)+c.codePointAt(0))>>>0,2166136261);
const dateKey=r=>String(r.event_date||r.created_at||'').slice(0,10);
function chapterName(r,albums){
 const album=albums.find(a=>r.data?.album_id===a.id||(!r.data?.album_id&&r.category===a.title));
 return album?{id:album.id,title:album.title}:{id:'other',title:'Другие воспоминания'};
}
export function buildBookPages(photos,albums=[],order='album',pageEdits={}){
 const unique=[...new Map(photos.filter(r=>r?.id&&r.kind==='photo'&&r.data?.path).map(r=>[r.id,r])).values()];
 const sorted=unique.sort((a,b)=>(dateKey(a).localeCompare(dateKey(b))||a.id.localeCompare(b.id))*(order==='newest'?-1:1));
 const groups=new Map();
 for(const r of sorted){
  let c;
  if(order==='album')c=chapterName(r,albums);
  else {const d=dateKey(r).slice(0,7);let title='Воспоминания';if(/^\d{4}-\d{2}$/.test(d)){const t=new Date(d+'-01T12:00:00Z');if(Number.isFinite(+t))title=new Intl.DateTimeFormat('ru',{year:'numeric',month:'long',timeZone:'UTC'}).format(t)}c={id:d||'other',title}}
  if(!groups.has(c.id))groups.set(c.id,{...c,photos:[]});groups.get(c.id).photos.push(r);
 }
 const pages=[{key:'intro',type:'intro',photos:[]}];
 for(const group of groups.values()){
  // Chapter labels are real album names or recorded months, never invented events.
  for(let i=0;i<group.photos.length;){const first=group.photos[i],template=bookHash(first.id)%8,n=(template===1||template===3)&&i+1<group.photos.length&&!Object.hasOwn(pageEdits||{},'photo:'+group.photos[i+1].id)?2:1;
   pages.push({key:'photo:'+first.id,type:'photo',chapter:group.title,chapterStart:i===0,template,photos:group.photos.slice(i,i+n)});i+=n;
  }
 }
 pages.push({key:'end',type:'end',photos:[]});return pages;
}
export function bookAnchorIndex(pages,key){let i=pages.findIndex(x=>x.key===key);if(i<0&&String(key).startsWith('photo:'))i=pages.findIndex(x=>x.photos.some(p=>p.id===key.slice(6)));return i<0?0:i}
export function bookSpreadIndex(index,count,step){return Math.floor(clamp(Number(index)||0,0,Math.max(0,count-1))/step)*step}
export function bookNextIndex(index,dir,count,step){const target=index+dir*step;return target>=0&&target<count?target:index}
export function bookTurnDecision(progress,velocity,cancel=false){return !cancel&&(progress>=.37||(progress>=.10&&velocity>=.48))}
export function bookBend(progress,segments,width,dir){
 const p=clamp(progress,0,1),n=Math.max(1,segments),w=width/n,curve=Math.sin(Math.PI*p)*.94,base=Math.PI*p-curve*.48;
 const arc=s=>{if(Math.abs(curve)<1e-6)return {x:width*s*Math.cos(base),z:width*s*Math.sin(base)};return {x:width*(Math.sin(base+curve*s)-Math.sin(base))/curve,z:width*(Math.cos(base)-Math.cos(base+curve*s))/curve}};
 return Array.from({length:n},(_,i)=>{const s=(dir>0?i:i+1)/n,mid=(i+.5)/n,q=arc(s);return {x:dir*q.x,z:q.z,angle:-dir*(base+curve*mid)*180/Math.PI,front:dir>0?i:n-1-i,back:dir>0?n-1-i:i,width:w}});
}
function flowers(extra=''){return el('div',{class:'lb-flower '+extra,'aria-hidden':'true'})}
function bookCorners(){return ['tl','tr','bl','br'].map(x=>el('i',{class:'lb-corner '+x,'aria-hidden':'true'}))}
function storageGet(key,fallback){try{return localStorage.getItem(key)??fallback}catch{return fallback}}
function storageSet(key,value){try{localStorage.setItem(key,value)}catch{}}
function textParts(s){return String(s||'').split(/\n\s*\n/).map(t=>p(t,'lb-letter'))}
const decorative=['Наш маленький мир ♡','Ты и я','Моменты, которые хочется сохранить','Вместе','Тёплые воспоминания','♡','Маленькие радости','С любовью'];
export function mountLoveBook(host,initial){
 let opt=initial,settings={...BOOK_DEFAULTS,...initial.settings},pages=buildBookPages(opt.photos,opt.albums,settings.order,settings.pageEdits),step=1,index=0,anchor=opt.bookmark||'intro',opened=!!opt.opened,disposed=false,turn=null,gesture=null,frame=0,coverTimer=0,sparkTimer=0,lastWidth=0,coverBusy=false,queued=null,suppressUntil=0,finalSeen=false,signature='',audio=null,resizeObserver=null;
 const cache=new Map(),queue=[];let loading=0;
 const shell=el('section',{class:'love-book','aria-label':'Книга наших воспоминаний'}),stage=el('div',{class:'lb-stage'}),controls=el('div',{class:'lb-controls'}),toolbar=el('div',{class:'lb-toolbar'}),live=el('div',{class:'lb-live','aria-live':'polite'}),chapter=el('div',{class:'lb-chapter'});shell.append(toolbar,stage,chapter,controls,live);host.replaceChildren(shell);
 const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const key=kind=>'love.book.'+kind+'.'+opt.userKey;
 let quality=storageGet(key('quality'),'auto'),sound=storageGet(key('sound'),'off')==='on', slowFrames=0;
 function imageFor(r,priority=false){
  const path=r?.data?.thumb||r?.data?.path;if(!path)return Promise.resolve('');
  const old=cache.get(path);if(old&&(old.failed?Date.now()-old.at<20000:!old.url||Date.now()-old.issued<450000)){old.at=Date.now();return old.promise}
  const item={at:Date.now(),issued:0,failed:false,url:'',promise:null};item.promise=new Promise(resolve=>{const job={path,item,resolve,warm:!priority};if(priority)queue.unshift(job);else queue.push(job);pump()});cache.set(path,item);
  if(cache.size>18){const entries=[...cache].filter(([,v])=>v.url||v.failed).sort((a,b)=>a[1].at-b[1].at);while(cache.size>18&&entries.length)cache.delete(entries.shift()[0])}
  return item.promise
 }
 function pump(){while(!disposed&&loading<2&&queue.length){const job=queue.shift();loading++;Promise.resolve().then(()=>opt.sign(job.path)).then(src=>{if(disposed||!src){job.item.failed=true;return ''}job.item.url=src;job.item.issued=Date.now();return src}).catch(()=>{job.item.failed=true;return ''}).then(async src=>{job.resolve(src);if(!src||!job.warm||disposed)return;const img=new Image();let timer;try{img.src=src;await Promise.race([typeof img.decode==='function'?img.decode().catch(()=>{}):Promise.resolve(),new Promise(resolve=>{timer=setTimeout(resolve,5500)})])}finally{clearTimeout(timer)}}).finally(()=>{loading--;pump()})}}
 function photo(r,copy=false,raw={},slot='',lazy=false){
  const pic=el('span',{class:'lb-photo-image','data-book-slot':slot},el('span',{class:'lb-image-fallback','aria-hidden':'true'},'♡'));
  const img=el('img',{alt:r.title||'Воспоминание',decoding:'async',draggable:'false'});img.hidden=true;pic.append(img);paintBookCrop(pic,raw);const loaded=()=>{if(!img.naturalWidth)return;img.hidden=false;pic.classList.add('loaded');const ratio=img.naturalWidth/img.naturalHeight;pic.dataset.orientation=ratio<.86?'portrait':ratio>1.7?'panorama':ratio>1.15?'landscape':'square';pic.style.setProperty('--photo-ratio',String(ratio))};
  const load=()=>imageFor(r,true).then(src=>{if(disposed||!src)return;img.onload=loaded;img.onerror=()=>{img.hidden=true;pic.classList.remove('loaded');const path=r.data?.thumb||r.data?.path;const c=cache.get(path);if(c&&c.url===src){cache.delete(path);opt.invalidate?.(path)}};img.src=src;if(img.complete&&img.naturalWidth)loaded()});
  const path=r.data?.thumb||r.data?.path,stored=cache.get(path);if(stored?.url&&Date.now()-stored.issued<450000){img.onload=loaded;img.onerror=()=>{img.hidden=true;pic.classList.remove('loaded');if(cache.get(path)===stored){cache.delete(path);opt.invalidate?.(path)}};img.src=stored.url;if(img.complete&&img.naturalWidth)loaded()}else if(lazy&&'IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}},{rootMargin:'80px'});observer.observe(pic);setTimeout(()=>{if(!pic.isConnected)observer.disconnect()},8000)}else load();
  const title=String(r.title||'').trim(),description=String(r.body||'').trim(),caption=title&&!/\.(jpe?g|png|webp|heic)$/i.test(title)?title:description;
  const node=el(copy?'div':'button',{class:'lb-photo',type:copy?undefined:'button','aria-label':copy?undefined:'Открыть фотографию: '+(title||'Воспоминание')},pic,caption?el('span',{class:'lb-caption'},caption):null);
  if(!copy)node.addEventListener('click',()=>{if(!turn&&!coverBusy&&performance.now()>suppressUntil)opt.view(r)});
  return node
 }
 function chosen(id,fallback){return opt.sharedPhotos.find(r=>r.id===id&&r.data?.path)||fallback}
 function sourceSlot(d,r){return d.type==='photo'?'photo:'+r.id:d.type}
 function pageStyle(d,draft=null){if(draft)return draft;const ids=d.type==='photo'?d.photos.map(r=>sourceSlot(d,r)):[d.type],slots=Object.fromEntries(ids.filter(k=>settings.photoSlots?.[k]).map(k=>[k,settings.photoSlots[k]]));return bookPageEdit({...(settings.pageEdits?.[d.key]||{}),slots})}
 function resolvedSlot(d,r,style){const k=sourceSlot(d,r),s=bookSlot(style.slots?.[k]);return {key:k,crop:s,photo:chosen(s.photoId,r)}}
 function shownPhoto(d,r,copy,style){const v=resolvedSlot(d,r,style);return v.photo?photo(v.photo,copy,v.crop,v.key):null}
 function specialPhoto(d,style,fallback){const key=d.type==='cover'?'cover':d.type==='intro'?'introPhoto':'endPhoto';return chosen(style.slots?.[d.type]?.photoId,chosen(settings[key],fallback))}
 function layoutClass(d,style){const k=style.layout==='auto'?['polaroid','stack','flowers','stack','polaroid','ribbon','note','gold'][d.template??0]:style.layout;return 'lb-compose-'+k}

 function pageNode(n,copy=false,draft=null){
  const d=pages[n],page=el('div',{class:'lb-page '+(d?(d.type==='photo'?'lb-photo-page':'lb-'+d.type):'lb-blank')});page.append(...bookCorners(),flowers('top'),flowers('bottom'));
  if(!d){page.append(el('div',{class:'lb-blank-mark'},'♡'));return page}
  const style=pageStyle(d,draft),content=el('div',{class:'lb-page-content'});
  if(d.type==='intro'){
   const r=specialPhoto(d,style,null);content.append(el('div',{class:'lb-overline'},'ТОЛЬКО ДЛЯ ДВОИХ'),el('h2',{},'Наша маленькая история'),el('div',{class:'lb-names'},opt.names),...(r?[photo(r,copy,style.slots?.intro,'intro')]:[]),el('div',{class:'lb-letter-body'},...textParts(settings.intro)),el('div',{class:'lb-script'},'С любовью, навсегда ♡'));
  }else if(d.type==='end'){
   const last=pages.filter(p=>p.type==='photo').at(-1)?.photos.at(-1),r=specialPhoto(d,style,last);
   content.append(el('div',{class:'lb-overline'},'♡'),el('h2',{},'Это ещё не конец…'),...(r?[photo(r,copy,style.slots?.end,'end')]:[]),el('div',{class:'lb-letter-body'},...textParts(settings.ending)),el('div',{class:'lb-names'},opt.names+' ♡'),el('div',{class:'lb-script'},'Продолжение следует…'));
  }else{
   page.classList.add('lb-layout-'+d.template,layoutClass(d,style));content.append(el('div',{class:'lb-overline'},d.chapterStart?'ГЛАВА · '+d.chapter:d.chapter),el('div',{class:'lb-photo-arrangement'+(d.photos.length>1?' paired':'')},...d.photos.map(r=>shownPhoto(d,r,copy,style))),...((typeof style.caption==='string'?style.caption:settings.captions?decorative[d.template]:'')?[el('div',{class:'lb-script'},typeof style.caption==='string'?style.caption:decorative[d.template])]:[]));
   if(style.layout==='note'||style.layout==='auto'&&d.template===6)content.append(el('div',{class:'lb-seal','aria-hidden':'true'},'♡'));
   if(style.layout==='ribbon'||style.layout==='auto'&&d.template===5)content.append(el('div',{class:'lb-ribbon-note','aria-hidden':'true'},''));
  }
  page.append(content,el('span',{class:'lb-page-num','aria-hidden':'true'},String(n+1).padStart(2,'0')));return page
 }
 function remember(){anchor=pages[index]?.key||'intro';opt.onPosition(anchor)}
 function prewarm(){if(document.visibilityState==='hidden')return;const set=new Set();for(let j=Math.max(0,index-step);j<Math.min(pages.length,index+step*2);j++)for(const r of pages[j].photos||[])set.add(resolvedSlot(pages[j],r,pageStyle(pages[j])).photo);for(const r of set)imageFor(r)}
 function unlockAudio(){if(!sound||audio)return;try{const C=window.AudioContext||window.webkitAudioContext;if(C){audio=new C();audio.resume().catch(()=>{})}}catch{}}
 function rustle(){if(!sound||!audio||audio.state!=='running')return;try{const n=Math.floor(audio.sampleRate*.25),b=audio.createBuffer(1,n,audio.sampleRate),v=b.getChannelData(0);let prev=0;for(let i=0;i<n;i++){prev=.72*prev+.28*(Math.random()*2-1);v[i]=prev*Math.sin(Math.PI*i/n)**1.6}const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=1250;f.Q.value=.65;g.gain.value=.13;s.connect(f).connect(g).connect(audio.destination);s.start();s.onended=()=>{s.disconnect();f.disconnect();g.disconnect()}}catch{}}
 function coverNode(draft=null){
  const d={key:'cover',type:'cover'},style=pageStyle(d,draft),r=specialPhoto(d,style,null),node=el('div',{class:'lb-cover'},...bookCorners(),flowers('top'),flowers('bottom'),el('div',{class:'lb-cover-band','aria-hidden':'true'}),el('div',{class:'lb-cover-inner'},el('div',{class:'lb-cover-eyebrow'},'ТОЛЬКО ДЛЯ ДВОИХ'),el('div',{class:'lb-cover-crest','aria-hidden':'true'},'♡'),el('h2',{},settings.title),r?photo(r,true,style.slots?.cover,'cover'):null,el('div',{class:'lb-cover-names'},opt.names),el('div',{class:'lb-cover-date'},opt.date||'')),el('div',{class:'lb-clasp','aria-hidden':'true'},el('span',{},'♥')));return node
 }
 function toolbarDraw(){
  toolbar.replaceChildren(el('div',{class:'lb-brand'},el('span',{},'✦'),el('div',{},el('strong',{},'Книга воспоминаний'),el('small',{},opt.photos.length+' фотографий'))),button('Настроить книгу',()=>opt.configure({sound,quality,setSound:v=>{sound=!!v;storageSet(key('sound'),sound?'on':'off');unlockAudio()},setQuality:v=>{quality=['auto','high','light'].includes(v)?v:'auto';storageSet(key('quality'),quality)}}),'lb-settings'));
 }
 function drawCover(){shell.classList.remove('is-open','is-turning');stage.replaceChildren();chapter.textContent='';controls.replaceChildren();const cover=coverNode();const hit=el('button',{class:'lb-cover-hit',type:'button','aria-label':'Открыть наши воспоминания',onclick:()=>open('intro')},cover);stage.append(hit);controls.append(button('Открыть наши воспоминания ♡',()=>open('intro'),'lb-primary'));if(anchor!=='intro'&&bookAnchorIndex(pages,anchor)>0)controls.append(button('Продолжить с закладки',()=>open(anchor),'lb-secondary'));if(opt.canEdit)controls.append(button('✎ Сменить фото обложки',()=>editPage(-1),'lb-secondary'));live.textContent='Книга закрыта'}
 function boardNode(){const board=el('div',{class:'lb-board',tabindex:'0',role:'group','aria-label':'Перелистываемая книга'});board.classList.toggle('lb-single',step===1);board.style.setProperty('--left-stack',String(2+12*index/Math.max(1,pages.length-1))+'px');board.style.setProperty('--right-stack',String(2+12*(1-index/Math.max(1,pages.length-1)))+'px');const leaves=el('div',{class:'lb-leaves'});for(let j=0;j<step;j++)leaves.append(pageNode(index+j));board.append(el('div',{class:'lb-stack left','aria-hidden':'true'}),el('div',{class:'lb-stack right','aria-hidden':'true'}),el('div',{class:'lb-bookmark','aria-hidden':'true'}),leaves,el('span',{class:'lb-gutter','aria-hidden':'true'}));
  board.addEventListener('pointerdown',down);board.addEventListener('pointermove',move);board.addEventListener('pointerup',up);board.addEventListener('pointercancel',cancelGesture);board.addEventListener('lostpointercapture',cancelGesture);
  board.addEventListener('click',e=>{if(performance.now()<suppressUntil||turn){e.preventDefault();e.stopPropagation()}},true);
  board.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();autoTurn(e.key==='ArrowRight'?1:-1)}});return board
 }
 function drawOpen(){if(disposed)return;shell.classList.add('is-open');shell.classList.remove('is-turning');stage.replaceChildren(boardNode());const prev=button('‹',()=>autoTurn(-1),'lb-arrow'),next=button('›',()=>autoTurn(1),'lb-arrow');prev.setAttribute('aria-label','Предыдущая страница');next.setAttribute('aria-label','Следующая страница');prev.disabled=index===0;next.disabled=index+step>=pages.length;
  const jump=el('select',{class:'lb-jump','aria-label':'Перейти к странице'},...pages.filter((d,i)=>i%step===0).map((d,i)=>el('option',{value:String(i*step),selected:i*step===index},String(i*step+1)+' · '+(d.type==='intro'?'Начало':d.type==='end'?'Продолжение следует':d.chapter))));
  jump.addEventListener('change',()=>{if(turn||coverBusy)return;index=bookSpreadIndex(+jump.value,pages.length,step);remember();drawOpen()});
  const indicator=el('div',{class:'lb-page-indicator'},el('span',{},'— ♡ —'),el('strong',{},(step===2&&index+1<pages.length?(index+1)+'–'+(index+2):String(index+1))+' / '+pages.length));
  controls.replaceChildren(el('div',{class:'lb-pagination'},prev,indicator,next),el('div',{class:'lb-bottom'},jump,button('Закрыть книгу',close,'lb-secondary')));
  if(opt.canEdit){const edits=el('div',{class:'lb-edit-actions'});for(let j=0;j<step&&index+j<pages.length;j++){const at=index+j,d=pages[at];edits.append(button('✎ '+(d.type==='photo'?'Редактировать страницу '+(at+1):d.type==='intro'?'Редактировать вступление':'Редактировать финал'),()=>editPage(at),'lb-secondary'))}controls.append(edits)}
  chapter.textContent=pages[index]?.chapter|| (pages[index]?.type==='end'?'Продолжение следует…':'Наша история');live.textContent='Страница '+(index+1)+' из '+pages.length;
  if(!finalSeen&&index+step>=pages.length&&pages.some(d=>d.type==='photo')){finalSeen=true;const marks=el('div',{class:'lb-final-sparks','aria-hidden':'true'},...Array.from({length:5},(_,i)=>el('span',{style:{'--spark':String(i)}},'♥')));stage.append(marks);clearTimeout(sparkTimer);sparkTimer=setTimeout(()=>marks.remove(),1100)}
  prewarm()
 }

 function editPage(at){
  if(!opt.canEdit||!opt.openEditor||!opt.savePage||turn||gesture||coverBusy||disposed)return;
  const d=at<0?{key:'cover',type:'cover',photos:[]}:pages[at];if(!d)return;
  const ids=d.type==='photo'?d.photos.map(r=>sourceSlot(d,r)):[d.type];
  const old=pageStyle(d),draft={layout:old.layout,slots:Object.fromEntries(ids.map(k=>[k,bookSlot(old.slots?.[k])])),...(typeof old.caption==='string'?{caption:old.caption}:{})};
  let active=ids[0],dead=false,raf=0,points=new Map(),baseline=null,shown=null,dialog=null;
  const livePage=at<0?stage.querySelector('.lb-cover'):stage.querySelectorAll('.lb-leaves>.lb-page')[at-index];
  const pw=Math.max(180,livePage?.offsetWidth||300),ph=Math.max(200,livePage?.offsetHeight||420);
  const editor=el('section',{class:'lb-editor'}),preview=el('div',{class:'lb-editor-preview','aria-label':'Предварительный просмотр страницы'}),canvas=el('div',{class:'lb-editor-canvas'}),chosenText=p('','muted'),status=p('','muted');
  editor.style.setProperty('--lb-floral',getComputedStyle(shell).getPropertyValue('--lb-floral'));
  preview.append(canvas);editor.append(el('h2',{},d.type==='cover'?'Фото обложки':'Редактор страницы'),p('Фото целиком — без обрезки. В режиме заполнения двигай снимок пальцем и меняй масштаб.','muted'),preview);
  const makeSelect=(entries,value)=>el('select',{},...entries.map(([k,label])=>el('option',{value:k,selected:k===value},label)));
  const slotSelect=makeSelect(ids.map((k,i)=>[k,'Снимок '+(i+1)]),active);
  if(ids.length>1)editor.append(el('label',{},'Редактируемый снимок',slotSelect));
  const fit=makeSelect([['contain','Фото целиком'],['fill','Заполнить рамку']],draft.slots[active].fit);
  const range=(min,max,step)=>el('input',{type:'range',min:String(min),max:String(max),step:String(step)});
  const zoom=range(1,3,.01),x=range(0,100,1),y=range(0,100,1),zoomText=el('span',{},'100%');
  const cropPanel=el('div',{class:'lb-crop-controls'},el('label',{},'Режим показа',fit),el('label',{},el('span',{},'Масштаб · ',zoomText),zoom),el('label',{},'Положение по горизонтали',x),el('label',{},'Положение по вертикали',y),el('div',{class:'row'},button('Сбросить положение',()=>{Object.assign(draft.slots[active],{zoom:1,x:50,y:50});syncControls();paint()}),button('Показать целиком',()=>{Object.assign(draft.slots[active],{fit:'contain',zoom:1,x:50,y:50});syncControls();paint()})));
  editor.append(cropPanel,chosenText);
  function defaultPhoto(k){if(d.type==='photo')return d.photos[ids.indexOf(k)];if(d.type==='end')return chosen(settings.endPhoto,pages.filter(p=>p.type==='photo').at(-1)?.photos.at(-1));return chosen(settings[d.type==='intro'?'introPhoto':'cover'],null)}
  function currentPhoto(k){return chosen(draft.slots[k]?.photoId,defaultPhoto(k))}
  function syncControls(){const v=draft.slots[active];fit.value=v.fit;zoom.value=String(v.zoom);x.value=String(v.x);y.value=String(v.y);zoomText.textContent=Math.round(v.zoom*100)+'%';zoom.disabled=x.disabled=y.disabled=v.fit!=='fill';chosenText.textContent=currentPhoto(active)?.title||'Фото пока не выбрано'}
  function paint(){if(dead)return;for(const node of canvas.querySelectorAll('[data-book-slot]')){const k=node.dataset.bookSlot;paintBookCrop(node,draft.slots[k]);node.classList.toggle('lb-editor-active',k===active)}}
  function redraw(){if(dead)return;shown=at<0?coverNode(draft):pageNode(at,true,draft);shown.style.width=pw+'px';shown.style.height=ph+'px';shown.style.margin='0';canvas.replaceChildren(shown);canvas.style.width=pw+'px';canvas.style.height=ph+'px';resizePreview();paint();syncControls()}
  function resizePreview(){if(dead)return;const w=preview.clientWidth||Math.min(pw,300),scale=Math.min(1,w/pw,440/ph);canvas.style.transform='scale('+scale+')';preview.style.height=Math.ceil(ph*scale)+4+'px';preview.style.setProperty('--preview-width',Math.ceil(pw*scale)+'px')}
  function schedulePaint(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;syncControls();paint()})}
  slotSelect.addEventListener('change',()=>{active=slotSelect.value;syncControls();paint();if(details.open)drawPicker()});
  fit.addEventListener('change',()=>{draft.slots[active].fit=fit.value;syncControls();paint()});
  for(const [key,control] of [['zoom',zoom],['x',x],['y',y]])control.addEventListener('input',()=>{draft.slots[active][key]=Number(control.value);schedulePaint()});
  function setBaseline(){const pts=[...points.values()];if(!pts.length){baseline=null;return}const v=draft.slots[active];baseline={x:v.x,y:v.y,zoom:v.zoom,center:{x:pts.reduce((s,p)=>s+p.x,0)/pts.length,y:pts.reduce((s,p)=>s+p.y,0)/pts.length},distance:pts.length===2?Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y):0}}
  preview.addEventListener('pointerdown',e=>{const target=e.target.closest('[data-book-slot]');if(!target||!ids.includes(target.dataset.bookSlot)||points.size>=2)return;const k=target.dataset.bookSlot;if(points.size&&k!==active)return;active=k;slotSelect.value=k;syncControls();paint();if(draft.slots[active].fit!=='fill')return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});try{preview.setPointerCapture(e.pointerId)}catch{}setBaseline();if(e.cancelable)e.preventDefault()});
  preview.addEventListener('pointermove',e=>{if(!points.has(e.pointerId)||!baseline)return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});const pts=[...points.values()],v=draft.slots[active],target=[...canvas.querySelectorAll('[data-book-slot]')].find(n=>n.dataset.bookSlot===active),rect=target?.getBoundingClientRect();if(!rect)return;const center={x:pts.reduce((s,p)=>s+p.x,0)/pts.length,y:pts.reduce((s,p)=>s+p.y,0)/pts.length};if(pts.length===2&&baseline.distance>0)v.zoom=clamp(baseline.zoom*Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y)/baseline.distance,1,3);v.x=clamp(baseline.x-(center.x-baseline.center.x)/Math.max(1,rect.width)*100,0,100);v.y=clamp(baseline.y-(center.y-baseline.center.y)/Math.max(1,rect.height)*100,0,100);schedulePaint();if(e.cancelable)e.preventDefault()});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])preview.addEventListener(ev,e=>{if(points.delete(e.pointerId))setBaseline()});
  const search=el('input',{type:'search',placeholder:'Найти фотографию'}),albums=makeSelect([['','Все альбомы'],...opt.albums.map(a=>[a.id,a.title])],'');
  const tiles=el('div',{class:'lb-picker-grid'}),more=el('div',{});let limit=18;
  function drawPicker(){const q=search.value.toLowerCase(),list=opt.sharedPhotos.filter(r=>(!albums.value||r.data?.album_id===albums.value||(!r.data?.album_id&&r.category===opt.albums.find(a=>a.id===albums.value)?.title))&&((r.title||'')+' '+(r.category||'')).toLowerCase().includes(q));tiles.replaceChildren(...list.slice(0,limit).map(r=>{const pic=photo(r,true,{},'',true);return el('button',{class:'lb-picker-tile',type:'button','aria-pressed':String(currentPhoto(active)?.id===r.id),onclick:()=>{draft.slots[active]={...bookCrop(draft.slots[active]),photoId:r.id};redraw();drawPicker()}},pic,el('small',{},r.title||'Фото'))}));more.replaceChildren(...(list.length>limit?[button('Показать ещё',()=>{limit+=18;drawPicker()})]:[]))}
  search.addEventListener('input',()=>{limit=18;drawPicker()});albums.addEventListener('change',()=>{limit=18;drawPicker()});
  const details=el('details',{class:'lb-picker-details'},el('summary',{},'Сменить фото'),el('label',{},'Альбом',albums),search,tiles,more);details.addEventListener('toggle',()=>{if(details.open)drawPicker();else tiles.replaceChildren()});editor.append(details,button('Вернуть автоматический выбор снимка',()=>{draft.slots[active]=bookCrop();redraw();if(details.open)drawPicker()},'lb-secondary'));
  if(ids.length===2)editor.append(button('⇄ Поменять снимки местами',()=>{const first=currentPhoto(ids[0]),second=currentPhoto(ids[1]),a=draft.slots[ids[0]],b=draft.slots[ids[1]];draft.slots[ids[0]]={...b,photoId:second?.id};draft.slots[ids[1]]={...a,photoId:first?.id};redraw()},'lb-secondary'));
  if(d.type==='photo'){
   const layouts=el('div',{class:'lb-layout-picker','aria-label':'Композиция страницы'});
   function drawLayouts(){layouts.replaceChildren(...BOOK_LAYOUTS.map(([k,label])=>el('button',{type:'button',class:'lb-layout-option','data-layout':k,'aria-pressed':String(draft.layout===k),onclick:()=>{draft.layout=k;drawLayouts();redraw()}},el('span',{class:'lb-layout-mini','aria-hidden':'true'},el('i',{}),el('i',{})),el('small',{},label))))}
   drawLayouts();const caption=el('textarea',{maxlength:'180',placeholder:'Автоматическая подпись'});caption.value=draft.caption??(settings.captions?decorative[d.template]:'');caption.addEventListener('input',()=>{draft.caption=caption.value;redraw()});editor.append(p('Композиция','eyebrow'),layouts,p('Оформление не удаляет снимки: если их два, оба останутся на странице.','muted'),el('label',{},'Подпись страницы',caption))
  }
  let saving=false;const save=button('Сохранить',async()=>{if(saving||dead)return;saving=true;save.disabled=true;status.textContent='Сохраняем…';try{await opt.savePage(d.key,bookPageEdit(draft),ids);if(dialog?.open)dialog.close()}catch(e){status.textContent=e?.message||'Не удалось сохранить. Попробуй ещё раз.'}finally{saving=false;save.disabled=false}},'primary');
  editor.append(button('Сбросить оформление страницы',()=>{draft.layout='auto';delete draft.caption;for(const k of ids)draft.slots[k]=bookCrop();redraw();if(details.open)drawPicker()},'lb-secondary'),status,el('div',{class:'row'},save,button('Отмена',()=>{if(!saving&&dialog?.open)dialog.close()})));
  dialog=opt.openEditor(editor);dialog?.classList.add('lb-editor-dialog');const ro='ResizeObserver'in window?new ResizeObserver(resizePreview):null;ro?.observe(preview);dialog?.addEventListener('close',()=>{dead=true;cancelAnimationFrame(raf);ro?.disconnect();points.clear()},{once:true});redraw()
 }
 function open(at){if(disposed||coverBusy||opened)return;unlockAudio();opened=true;opt.onOpen(true);index=bookSpreadIndex(bookAnchorIndex(pages,at),pages.length,step);remember();drawOpen();if(reduce())return;coverBusy=true;const cover=coverNode();cover.classList.add('lb-opening-cover');stage.append(cover);shell.classList.add('is-cover-moving');coverTimer=setTimeout(()=>{cover.remove();coverBusy=false;shell.classList.remove('is-cover-moving');flush()},1150)}
 function close(){if(disposed||!opened||turn||coverBusy)return;remember();unlockAudio();if(reduce()){opened=false;opt.onOpen(false);drawCover();return}coverBusy=true;const cover=coverNode();cover.classList.add('lb-closing-cover');stage.append(cover);shell.classList.add('is-cover-moving');coverTimer=setTimeout(()=>{coverBusy=false;opened=false;opt.onOpen(false);shell.classList.remove('is-cover-moving');drawCover();flush()},780)}
 function createTurn(dir){const target=bookNextIndex(index,dir,pages.length,step);if(target===index||turn||coverBusy||disposed)return null;const board=stage.querySelector('.lb-board'),leaves=board?.querySelector('.lb-leaves');if(!board||!leaves)return null;
  const rect=leaves.getBoundingClientRect(),w=rect.width/step,h=rect.height;if(w<1||h<1)return null;
  const front=step===1?index:index+(dir>0?1:0),back=step===1?target:target+(dir>0?0:1),under=step===1?target:target+(dir>0?1:0),slot=step===1?0:dir>0?1:0,original=leaves.children[slot],replacement=pageNode(under);original.replaceWith(replacement);
  const n=(quality==='light'||(quality==='auto'&&slowFrames>=4))?5:quality==='auto'&&step===1?6:8,layer=el('div',{class:'lb-turn-layer','aria-hidden':'true'}),hinge=(step===2?w:(dir>0?0:w)),slices=[];
  layer.style.left=hinge+'px';layer.style.width=w+'px';layer.style.height=h+'px';layer.style.top='0';const shade=el('div',{class:'lb-turn-shadow','aria-hidden':'true'});shade.style.left=(slot*w)+'px';shade.style.width=w+'px';leaves.append(shade,layer);
  for(let i=0;i<n;i++){const geo=bookBend(0,n,w,dir)[i],slice=el('div',{class:'lb-strip'}),f=el('div',{class:'lb-face front'},pageNode(front,true)),b=el('div',{class:'lb-face back'},pageNode(back,true));slice.style.width=(w/n+.45)+'px';slice.style.height=h+'px';
   for(const [face,offset] of [[f,geo.front],[b,geo.back]]){const inner=face.firstElementChild;inner.style.width=w+'px';inner.style.height=h+'px';inner.style.left=(-offset*w/n)+'px';face.append(el('i',{class:'lb-curl-light'}))}
   slice.append(f,b);layer.append(slice);slices.push(slice)
  }
  shell.classList.add('is-turning');controls.querySelectorAll('button,select').forEach(n=>n.disabled=true);
  turn={dir,target,n,w,board,leaves,layer,shade,slices,replacement,original,progress:0,goal:0,lastFrame:0};paintTurn(0);return turn
 }
 function paintTurn(value){if(!turn)return;const t=turn;t.progress=clamp(value,0,1);const geometry=bookBend(t.progress,t.n,t.w,t.dir);for(let i=0;i<t.n;i++){const g=geometry[i];t.slices[i].style.transform='translate3d('+g.x.toFixed(2)+'px,0,'+g.z.toFixed(2)+'px) rotateY('+g.angle.toFixed(2)+'deg)';t.slices[i].style.setProperty('--curl-light',String(Math.sin(Math.PI*t.progress)*(.13+.13*i/t.n)))}t.shade.style.opacity=String(Math.sin(Math.PI*t.progress)*.55)}
 function requestPaint(value){if(!turn)return;turn.goal=value;if(!frame)frame=requestAnimationFrame(now=>{frame=0;if(turn){if(turn.lastFrame&&now-turn.lastFrame>28)slowFrames++;turn.lastFrame=now;paintTurn(turn.goal)}})}
 function endTurn(commit){if(!turn)return;cancelAnimationFrame(frame);frame=0;const t=turn;turn=null;gesture=null;if(commit){index=t.target;remember();rustle()}drawOpen();flush()}
 function settle(commit){if(!turn)return;cancelAnimationFrame(frame);frame=0;const t=turn,from=t.progress,to=commit?1:0,start=performance.now(),duration=clamp(590*Math.abs(to-from),150,590);if(reduce()){endTurn(commit);return}
  const tick=now=>{if(disposed||turn!==t)return;const x=clamp((now-start)/duration,0,1),ease=1-(1-x)**3;paintTurn(from+(to-from)*ease);if(x<1)frame=requestAnimationFrame(tick);else endTurn(commit)};frame=requestAnimationFrame(tick)
 }
 function autoTurn(dir){if(turn||gesture||coverBusy||!opened)return;unlockAudio();const target=bookNextIndex(index,dir,pages.length,step);if(target===index)return;if(reduce()){index=target;remember();rustle();drawOpen();return}if(createTurn(dir))settle(true)}
 function down(e){if(!opened||turn||gesture||coverBusy||e.button!==0||!e.isPrimary||e.clientX<27)return;const board=e.currentTarget,rect=board.getBoundingClientRect();gesture={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),lastX:e.clientX,lastAt:performance.now(),velocity:0,board,rect,dir:0};unlockAudio()}
 function move(e){const g=gesture;if(!g||e.pointerId!==g.id)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(!g.dir){if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*1.1){gesture=null;return}if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.2)return;const dir=dx<0?1:-1;if(reduce()){if(bookNextIndex(index,dir,pages.length,step)===index){gesture=null;return}}else if(!createTurn(dir)){gesture=null;return}g.dir=dir;try{g.board.setPointerCapture(g.id)}catch{}}
  if(!turn&&!g.dir)return;if(e.cancelable)e.preventDefault();const now=performance.now(),dt=Math.max(1,now-g.lastAt);g.velocity=.65*g.velocity+.35*((g.lastX-e.clientX)*g.dir/dt);g.lastX=e.clientX;g.lastAt=now;if(turn)requestPaint(clamp(-dx*g.dir/turn.w,0,1))
 }
 function up(e){const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;if(!turn){if(g.dir&&reduce()){suppressUntil=performance.now()+450;const value=clamp((g.x-e.clientX)*g.dir/g.rect.width*step,0,1),velocity=performance.now()-g.lastAt<110?g.velocity:0;if(bookTurnDecision(value,velocity)){index=bookNextIndex(index,g.dir,pages.length,step);remember();rustle();drawOpen()}}flush();return}suppressUntil=performance.now()+450;const value=clamp((g.x-e.clientX)*g.dir/turn.w,0,1);paintTurn(value);const velocity=performance.now()-g.lastAt<110?g.velocity:0;settle(bookTurnDecision(value,velocity))}
 function cancelGesture(e){if(!gesture||e?.pointerId!==undefined&&gesture.id!==e.pointerId)return;const dragged=gesture.dir;gesture=null;if(turn){suppressUntil=performance.now()+450;settle(false)}else{if(dragged)suppressUntil=performance.now()+450;flush()}}
 function flush(){if(queued&&!turn&&!gesture&&!coverBusy){const next=queued;queued=null;update(next)}}
 function layout(){if(disposed)return;const width=shell.getBoundingClientRect().width,newStep=width>=690?2:1,changed=Math.abs(width-lastWidth)>4;lastWidth=width;if(newStep===step&&!(changed&&(turn||gesture||coverBusy)))return;const current=pages[index]?.key||anchor;if(turn||gesture){cancelAnimationFrame(frame);frame=0;turn=null;gesture=null;shell.classList.remove('is-turning')}if(coverBusy){clearTimeout(coverTimer);coverBusy=false;shell.classList.remove('is-cover-moving')}step=newStep;index=bookSpreadIndex(bookAnchorIndex(pages,current),pages.length,step);if(opened)drawOpen();else drawCover();flush()}
 function visibility(){if(document.visibilityState==='hidden'){gesture=null;if(turn){cancelAnimationFrame(frame);frame=0;turn=null;drawOpen()}if(coverBusy){clearTimeout(coverTimer);coverBusy=false;shell.classList.remove('is-cover-moving');if(opened)drawOpen();else drawCover()}}else flush()}
 function update(next){if(disposed)return;if(turn||gesture||coverBusy){queued=next;return}const s={...BOOK_DEFAULTS,...next.settings},sig=JSON.stringify([s,next.names,next.date,next.photos.map(r=>[r.id,r.title,r.body,r.event_date,r.created_at,r.category,r.data?.path,r.data?.thumb,r.data?.album_id]),next.albums.map(a=>[a.id,a.title]),next.sharedPhotos.filter(r=>[s.cover,s.introPhoto,s.endPhoto,...Object.values(s.photoSlots||{}).map(v=>v?.photoId)].includes(r.id)).map(r=>[r.id,r.data?.path,r.data?.thumb])]);opt=next;if(sig===signature)return;signature=sig;const current=opened?(pages[index]?.key||anchor):anchor;settings=s;pages=buildBookPages(opt.photos,opt.albums,settings.order,settings.pageEdits);index=bookSpreadIndex(bookAnchorIndex(pages,current),pages.length,step);toolbarDraw();if(opened)drawOpen();else drawCover()}
 function destroy(){disposed=true;cancelAnimationFrame(frame);clearTimeout(coverTimer);clearTimeout(sparkTimer);resizeObserver?.disconnect();window.removeEventListener('resize',layout);document.removeEventListener('visibilitychange',visibility);for(const job of queue)job.resolve('');queue.length=0;cache.clear();turn=null;gesture=null;queued=null;audio?.close().catch(()=>{});audio=null;shell.remove()}
 if('ResizeObserver'in window){resizeObserver=new ResizeObserver(layout);resizeObserver.observe(shell)}window.addEventListener('resize',layout,{passive:true});document.addEventListener('visibilitychange',visibility);
 lastWidth=shell.getBoundingClientRect().width;step=lastWidth>=690?2:1;index=bookSpreadIndex(bookAnchorIndex(pages,anchor),pages.length,step);update(initial);
 return {host,update,destroy,busy:()=>!!(turn||gesture||coverBusy)};
}
