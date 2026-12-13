import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('function musicTime('),src.indexOf('function letters('));
function setup(){
 const records=[{title:'First',data:{path:'a'}},{title:'Second',data:{path:'b'}}];let active;
 const node=(tag,attrs={},...children)=>{const ev={},classes=new Set();return {tag,attrs,children,paused:true,ended:false,duration:120,currentTime:0,style:{setProperty(){}},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,v)=>v?classes.add(x):classes.delete(x)},setAttribute(k,v){this.attrs[k]=v},append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n},addEventListener(k,fn){(ev[k]??=[]).push(fn)},emit(k){for(const fn of ev[k]||[])fn()},play(){this.paused=false;this.emit('play');return Promise.resolve()},pause(){this.paused=true;this.emit('pause')}}};
 const ctx={document:{createElementNS:(_,tag)=>node(tag)},el:node,root:node('root'),player:node('player'),musicRequest:0,sessionEpoch:1,me:{id:'fake'},playing:null,playlistIndex:0,by:()=>records,url:async path=>path,task:fn=>fn,notify:()=>{},paintMusicActive:()=>{},activeTrackId:null,stopMusic:()=>{ctx.musicRequest++;ctx.playing=null}};
 runInNewContext(code,ctx);return ctx;
}
const find=(n,p)=>!n||typeof n!=='object'?null:p(n)?n:(n.children||[]).map(x=>find(x,p)).find(Boolean)||null;
test('music time formatting',()=>{const c=setup();assert.equal(c.musicTime(125.9),'2:05');assert.equal(c.musicTime(NaN),'0:00')});
test('mini player has only prev, play/pause, next, close; seek and next work',async()=>{const c=setup();await c.play(0);const get=label=>find(c.player,n=>n.attrs?.['aria-label']===label);assert.ok(get('Пауза'));assert.ok(get('Предыдущий трек'));assert.ok(get('Следующий трек'));assert.ok(get('Закрыть плеер'));assert.equal(get('Перемешать'),null);await get('Пауза').attrs.onclick();assert.ok(get('Воспроизвести'));await get('Воспроизвести').attrs.onclick();const range=get('Позиция воспроизведения');range.value='500';range.emit('input');assert.equal(c.playing.currentTime,60);await get('Следующий трек').attrs.onclick();assert.equal(c.playlistIndex,1);await get('Следующий трек').attrs.onclick();assert.equal(c.playlistIndex,0)});
