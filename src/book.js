import {el,button,p} from './dom.js';

export const BOOK_DEFAULTS=Object.freeze({
 title:'Наша история любви',
 intro:'Среди миллионов людей мы нашли друг друга. И теперь каждое мгновение, каждый взгляд, каждая улыбка становятся частью нашей маленькой истории.\n\nПусть эта книга хранит всё то, что мы никогда не захотим забывать.',
 ending:'У нашей истории ещё столько непрожитых дней, несделанных фотографий, неисполненных мечтаний и моментов, которые мы обязательно сохраним здесь.\n\nЯ хочу, чтобы однажды мы открыли эту книгу спустя много лет и снова улыбнулись, вспоминая, с чего всё начиналось.\n\nПока мы вместе, у этой истории не будет последней страницы.',
 order:'album',captions:true,cover:'',introPhoto:'',endPhoto:''
});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const bookHash=s=>Array.from(String(s)).reduce((h,c)=>(Math.imul(h,31)+c.codePointAt(0))>>>0,2166136261);
const dateKey=r=>String(r.event_date||r.created_at||'').slice(0,10);
function chapterName(r,albums){
 const album=albums.find(a=>r.data?.album_id===a.id||(!r.data?.album_id&&r.category===a.title));
 return album?{id:album.id,title:album.title}:{id:'other',title:'Другие воспоминания'};
}
export function buildBookPages(photos,albums=[],order='album'){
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
  for(let i=0;i<group.photos.length;){const first=group.photos[i],template=bookHash(first.id)%8,n=(template===1||template===3)&&i+1<group.photos.length?2:1;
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
 let opt=initial,settings={...BOOK_DEFAULTS,...initial.settings},pages=buildBookPages(opt.photos,opt.albums,settings.order),step=1,index=0,anchor=opt.bookmark||'intro',opened=!!opt.opened,disposed=false,turn=null,gesture=null,frame=0,coverTimer=0,sparkTimer=0,lastWidth=0,coverBusy=false,queued=null,suppressUntil=0,finalSeen=false,signature='',audio=null,resizeObserver=null;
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
 function photo(r,copy=false){
  const pic=el('span',{class:'lb-photo-image'},el('span',{class:'lb-image-fallback','aria-hidden':'true'},'♡'));
  const img=el('img',{alt:r.title||'Воспоминание',decoding:'async',draggable:'false'});img.hidden=true;pic.append(img);
  const load=()=>imageFor(r,true).then(src=>{if(disposed||!src)return;img.onload=()=>{img.hidden=false;pic.classList.add('loaded')};img.onerror=()=>{img.hidden=true;pic.classList.remove('loaded');const path=r.data?.thumb||r.data?.path;const c=cache.get(path);if(c&&c.url===src){cache.delete(path);opt.invalidate?.(path)}};img.src=src;if(img.complete&&img.naturalWidth){img.hidden=false;pic.classList.add('loaded')}});
  const path=r.data?.thumb||r.data?.path,stored=cache.get(path);if(stored?.url&&Date.now()-stored.issued<450000){img.onload=()=>{img.hidden=false;pic.classList.add('loaded')};img.onerror=()=>{img.hidden=true;pic.classList.remove('loaded');if(cache.get(path)===stored){cache.delete(path);opt.invalidate?.(path)}};img.src=stored.url;if(img.complete&&img.naturalWidth){img.hidden=false;pic.classList.add('loaded')}}else load();
  const title=String(r.title||'').trim(),description=String(r.body||'').trim(),caption=title&&!/\.(jpe?g|png|webp|heic)$/i.test(title)?title:description;
  const node=el(copy?'div':'button',{class:'lb-photo',type:copy?undefined:'button','aria-label':copy?undefined:'Открыть фотографию: '+(title||'Воспоминание')},pic,caption?el('span',{class:'lb-caption'},caption):null);
  if(!copy)node.addEventListener('click',()=>{if(!turn&&!coverBusy&&performance.now()>suppressUntil)opt.view(r)});
  return node
 }
 function chosen(id,fallback){return opt.sharedPhotos.find(r=>r.id===id&&r.data?.path)||fallback}
 function pageNode(n,copy=false){
  const d=pages[n],page=el('div',{class:'lb-page '+(d?'lb-'+d.type:'lb-blank')});page.append(...bookCorners(),flowers('top'),flowers('bottom'));
  if(!d){page.append(el('div',{class:'lb-blank-mark'},'♡'));return page}
  const content=el('div',{class:'lb-page-content'});
  if(d.type==='intro'){
   const r=chosen(settings.introPhoto,null);content.append(el('div',{class:'lb-overline'},'ТОЛЬКО ДЛЯ ДВОИХ'),el('h2',{},'Наша маленькая история'),el('div',{class:'lb-names'},opt.names),...(r?[photo(r,copy)]:[]),el('div',{class:'lb-letter-body'},...textParts(settings.intro)),el('div',{class:'lb-script'},'С любовью, навсегда ♡'));
  }else if(d.type==='end'){
   const last=pages.filter(p=>p.type==='photo').at(-1)?.photos.at(-1),r=chosen(settings.endPhoto,last);
   content.append(el('div',{class:'lb-overline'},'♡'),el('h2',{},'Это ещё не конец…'),...(r?[photo(r,copy)]:[]),el('div',{class:'lb-letter-body'},...textParts(settings.ending)),el('div',{class:'lb-names'},opt.names+' ♡'),el('div',{class:'lb-script'},'Продолжение следует…'));
  }else{
   page.classList.add('lb-layout-'+d.template);content.append(el('div',{class:'lb-overline'},d.chapterStart?'ГЛАВА · '+d.chapter:d.chapter),el('div',{class:'lb-photo-arrangement'+(d.photos.length>1?' paired':'')},...d.photos.map(r=>photo(r,copy))),...(settings.captions?[el('div',{class:'lb-script'},decorative[d.template])]:[]));
   if(d.template===6)content.append(el('div',{class:'lb-seal','aria-hidden':'true'},'♡'));
   if(d.template===5)content.append(el('div',{class:'lb-ribbon-note','aria-hidden':'true'},''));
  }
  page.append(content,el('span',{class:'lb-page-num','aria-hidden':'true'},String(n+1).padStart(2,'0')));return page
 }
 function remember(){anchor=pages[index]?.key||'intro';opt.onPosition(anchor)}
 function prewarm(){if(document.visibilityState==='hidden')return;const set=new Set();for(let j=Math.max(0,index-step);j<Math.min(pages.length,index+step*2);j++)for(const r of pages[j].photos||[])set.add(r);for(const r of set)imageFor(r)}
 function unlockAudio(){if(!sound||audio)return;try{const C=window.AudioContext||window.webkitAudioContext;if(C){audio=new C();audio.resume().catch(()=>{})}}catch{}}
 function rustle(){if(!sound||!audio||audio.state!=='running')return;try{const n=Math.floor(audio.sampleRate*.25),b=audio.createBuffer(1,n,audio.sampleRate),v=b.getChannelData(0);let prev=0;for(let i=0;i<n;i++){prev=.72*prev+.28*(Math.random()*2-1);v[i]=prev*Math.sin(Math.PI*i/n)**1.6}const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=1250;f.Q.value=.65;g.gain.value=.13;s.connect(f).connect(g).connect(audio.destination);s.start();s.onended=()=>{s.disconnect();f.disconnect();g.disconnect()}}catch{}}
 function coverNode(){
  const r=chosen(settings.cover,null),node=el('div',{class:'lb-cover'},...bookCorners(),flowers('top'),flowers('bottom'),el('div',{class:'lb-cover-band','aria-hidden':'true'}),el('div',{class:'lb-cover-inner'},el('div',{class:'lb-cover-eyebrow'},'ТОЛЬКО ДЛЯ ДВОИХ'),el('div',{class:'lb-cover-crest','aria-hidden':'true'},'♡'),el('h2',{},settings.title),r?photo(r,true):null,el('div',{class:'lb-cover-names'},opt.names),el('div',{class:'lb-cover-date'},opt.date||'')),el('div',{class:'lb-clasp','aria-hidden':'true'},el('span',{},'♥')));return node
 }
 function toolbarDraw(){
  toolbar.replaceChildren(el('div',{class:'lb-brand'},el('span',{},'✦'),el('div',{},el('strong',{},'Книга воспоминаний'),el('small',{},opt.photos.length+' фотографий'))),button('Настроить книгу',()=>opt.configure({sound,quality,setSound:v=>{sound=!!v;storageSet(key('sound'),sound?'on':'off');unlockAudio()},setQuality:v=>{quality=['auto','high','light'].includes(v)?v:'auto';storageSet(key('quality'),quality)}}),'lb-settings'));
 }
 function drawCover(){shell.classList.remove('is-open','is-turning');stage.replaceChildren();chapter.textContent='';controls.replaceChildren();const cover=coverNode();const hit=el('button',{class:'lb-cover-hit',type:'button','aria-label':'Открыть наши воспоминания',onclick:()=>open('intro')},cover);stage.append(hit);controls.append(button('Открыть наши воспоминания ♡',()=>open('intro'),'lb-primary'));if(anchor!=='intro'&&bookAnchorIndex(pages,anchor)>0)controls.append(button('Продолжить с закладки',()=>open(anchor),'lb-secondary'));live.textContent='Книга закрыта'}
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
  chapter.textContent=pages[index]?.chapter|| (pages[index]?.type==='end'?'Продолжение следует…':'Наша история');live.textContent='Страница '+(index+1)+' из '+pages.length;
  if(!finalSeen&&index+step>=pages.length&&pages.some(d=>d.type==='photo')){finalSeen=true;const marks=el('div',{class:'lb-final-sparks','aria-hidden':'true'},...Array.from({length:5},(_,i)=>el('span',{style:{'--spark':String(i)}},'♥')));stage.append(marks);clearTimeout(sparkTimer);sparkTimer=setTimeout(()=>marks.remove(),1100)}
  prewarm()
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
 function update(next){if(disposed)return;if(turn||gesture||coverBusy){queued=next;return}const s={...BOOK_DEFAULTS,...next.settings},sig=JSON.stringify([s,next.names,next.date,next.photos.map(r=>[r.id,r.title,r.body,r.event_date,r.created_at,r.category,r.data?.path,r.data?.thumb,r.data?.album_id]),next.albums.map(a=>[a.id,a.title]),next.sharedPhotos.filter(r=>[s.cover,s.introPhoto,s.endPhoto].includes(r.id)).map(r=>[r.id,r.data?.path,r.data?.thumb])]);opt=next;if(sig===signature)return;signature=sig;const current=opened?(pages[index]?.key||anchor):anchor;settings=s;pages=buildBookPages(opt.photos,opt.albums,settings.order);index=bookSpreadIndex(bookAnchorIndex(pages,current),pages.length,step);toolbarDraw();if(opened)drawOpen();else drawCover()}
 function destroy(){disposed=true;cancelAnimationFrame(frame);clearTimeout(coverTimer);clearTimeout(sparkTimer);resizeObserver?.disconnect();window.removeEventListener('resize',layout);document.removeEventListener('visibilitychange',visibility);for(const job of queue)job.resolve('');queue.length=0;cache.clear();turn=null;gesture=null;queued=null;audio?.close().catch(()=>{});audio=null;shell.remove()}
 if('ResizeObserver'in window){resizeObserver=new ResizeObserver(layout);resizeObserver.observe(shell)}window.addEventListener('resize',layout,{passive:true});document.addEventListener('visibilitychange',visibility);
 lastWidth=shell.getBoundingClientRect().width;step=lastWidth>=690?2:1;index=bookSpreadIndex(bookAnchorIndex(pages,anchor),pages.length,step);update(initial);
 return {host,update,destroy,busy:()=>!!(turn||gesture||coverBusy)};
}
