import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
// Isolate the actual story functions with inert test-only DOM stubs; never ship fixtures.
const source=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const block=source.slice(source.indexOf('function story()'),source.indexOf('function mediaList('));
function setup(records){
 let opened;
 const node=(tag,attrs,...children)=>({tag,attrs,children:children.flat(Infinity).filter(x=>x!=null)});
 const ctx={rows:records,me:{slot:2},appearanceMedia:()=>null,el:node,by:k=>records.filter(r=>r.kind===k),thumbnail:r=>node('img',{alt:r.title}),task:f=>f,viewMedia:r=>{opened=r},heading:(...x)=>node('header',{},...x),timerCard:()=>node('timer',{}),button:(t,f)=>node('button',{onclick:f},t),editForm:()=>{},dateText:d=>d,p:s=>node('p',{},s),actions:()=>node('actions',{}),empty:()=>node('empty',{})};
 runInNewContext(block,ctx);return {ctx,opened:()=>opened};
}
const all=(n,p)=>!n||typeof n!=='object'?[]:[...(p(n)?[n]:[]),...(n.children||[]).flatMap(x=>all(x,p))];
test('story preview resolves photo and video, opens matching record',()=>{
 const photo={id:'p',kind:'photo',title:'Photo fixture',data:{import_id:'p-import',thumb:'x'}},video={id:'v',kind:'video',title:'Video fixture',data:{thumb:'y'}};
 const {ctx,opened}=setup([photo,video]);
 for(const [id,record] of [['p-import',photo],['v',video]]){const preview=ctx.mediaLink(id),btn=all(preview,n=>n.tag==='button')[0];assert.ok(btn);assert.equal(all(preview,n=>n.tag==='img').length,1);assert.equal(all(preview,n=>n.attrs?.class==='story-media-play').length,Number(record.kind==='video'));btn.attrs.onclick();assert.equal(opened(),record)}
 assert.equal(ctx.mediaLink('missing'),null);
});
test('story renders cards and omits empty date/body; video without poster has fallback',()=>{
 const v={id:'v',kind:'video',title:'Fixture',data:{}};
 const {ctx}=setup([v,...Array.from({length:11},(_,i)=>({id:'e'+i,kind:'event',title:'Event '+i,event_date:null,body:'',data:{media_id:'v'}}))]);
 const list=ctx.story();const timeline=list[3];assert.equal(all(timeline,n=>n.tag==='article').length,11);assert.equal(all(timeline,n=>n.tag==='time'||n.tag==='p').length,0);assert.equal(all(timeline,n=>n.attrs?.class==='story-video-placeholder').length,11);
});

test('story honors owner-selected appearance without changing original event',()=>{const photo={id:'p',kind:'photo',title:'Fixture photo',data:{path:'x'}},video={id:'v',kind:'video',title:'Fixture video',data:{path:'y'}},event={id:'e',kind:'event',title:'Fixture event',data:{media_id:'v'}};const {ctx,opened}=setup([photo,video,event]);ctx.appearanceMedia=key=>key==='event:e'?photo:null;const preview=all(ctx.story()[3],n=>n.attrs?.class==='story-media-preview')[0];preview.attrs.onclick();assert.equal(opened(),photo);assert.equal(event.data.media_id,'v')});

test('story events without media do not get unrelated photos',()=>{const {ctx}=setup([{id:'p',kind:'photo',data:{path:'p'}},{id:'e',kind:'event',title:'No photo',data:{}}]);assert.equal(ctx.mediaLink(undefined),null);assert.equal(all(ctx.story()[3],n=>n.attrs?.class==='story-media-preview').length,0)});
