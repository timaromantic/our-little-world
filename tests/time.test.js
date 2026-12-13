import test from 'node:test';import assert from 'node:assert/strict';import {timer,dayKey} from '../src/time.js';
test('107-й день, 106 суток',()=>{let t=timer('2020-03-01T00:00:00+06:00',new Date('2020-06-15T12:00:00+06:00'));assert.equal(t.ordinal,107);assert.equal(t.days,106);assert.equal(t.months,3);assert.equal(t.calendarRemainder,14);assert.equal(t.hours,12);assert.equal(t.next,16)});
test('Бишкек не зависит от UTC',()=>{assert.equal(dayKey(new Date('2020-06-14T18:00:00Z')),'2020-06-15')});
test('Конец февраля',()=>{assert.equal(timer('2024-01-31T00:00:00+06:00',new Date('2024-02-29T00:00:00+06:00')).months,1)});
test('Годовщина',()=>{assert.equal(timer('2020-03-01T00:00:00+06:00',new Date('2021-03-01T00:00:00+06:00')).years,1)});
