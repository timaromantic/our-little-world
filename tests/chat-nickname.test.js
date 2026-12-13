import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';
const a=readFileSync('src/app.js','utf8'),ctx={};runInNewContext(a.slice(a.indexOf('function chatPartnerName('),a.indexOf('function messages(){')),ctx);
test('only partner slot 2 sees Tim nickname in chat',()=>{assert.equal(ctx.chatPartnerName({slot:2},{slot:1,display_name:'Тима'}),'Тим🍓💗');assert.equal(ctx.chatPartnerName({slot:1},{slot:2,display_name:'Аля'}),'Аля');assert.match(a,/el\('h1',\{\},chatPartnerName\(me,other\)\)/)});
