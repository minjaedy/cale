import test from 'node:test';
import assert from 'node:assert/strict';
import {createMealWatcher} from '../meal-watch.mjs';
test('switching members clears listeners and ignores stale callbacks',()=>{
 const calls=[],emitted=[];let stopped=0;
 const watcher=createMealWatcher((path,next,error)=>{calls.push({path,next,error});return()=>stopped++},v=>emitted.push(v));
 watcher.watch('a','2026-12-09');assert.equal(calls.length,8);assert.ok(calls.every(c=>c.path.includes('/a')));
 calls[0].next({name:'A'});watcher.watch('b','2026-12-09');assert.equal(stopped,8);const count=emitted.length;calls[1].next({weight:90});assert.equal(emitted.length,count);
 calls[8].next({name:'B'});calls[9].next({weight:70});assert.equal(emitted.at(-1).logs['2026-12-09'].weight,70);
 calls[10].error();assert.equal(emitted.at(-1),null);assert.equal(stopped,16);
});
