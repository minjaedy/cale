import test from 'node:test';
import assert from 'node:assert/strict';
import {createECDH,randomBytes} from 'node:crypto';
import webpush from 'web-push';
import {environment} from './helpers.js';
import {subscribe,queuePush,deliver,validSubscription,cleanup} from '../push.js';
import {publish,messageInput} from '../worker.js';
import {localClock,syncRoutine,scheduleRoutines} from '../reminders.js';
function sub(){const e=createECDH('prime256v1');e.generateKeys();return {endpoint:'https://web.push.apple.com/test-'+crypto.randomUUID(),keys:{p256dh:e.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};}
test('push delivery is deduplicated, retries failures, respects unlink and removes expired subscriptions',async()=>{
  const env=environment(),vapid=webpush.generateVAPIDKeys();env.VAPID_PUBLIC_KEY=vapid.publicKey;env.VAPID_PRIVATE_KEY=vapid.privateKey;
  const payloads=[],generate=webpush.generateRequestDetails;webpush.generateRequestDetails=(subscription,body,options)=>{payloads.push(JSON.parse(body));return generate(subscription,body,options)};
  let sent=0,linked=true,response=201;const services={database:async()=>linked?{createdAt:1}:null,fetch:async()=>{sent++;return new Response(null,{status:response})}};
  try{
    await subscribe(env,'coach',sub());const meal={id:'meal1',kind:'meal',authorUid:'member',createdAt:Date.now()};
    await queuePush(env,'member',meal,['coach']);await queuePush(env,'member',meal,['coach']);await deliver(env,null,services);await deliver(env,null,services);assert.equal(sent,1);assert.equal(payloads[0].recipient,'coach');assert.equal(payloads[0].kind,'meal');assert.equal(payloads[0].title,'식단 피드백 요청');assert.match(payloads[0].body,/코멘트를 남겨 주세요/);assert.equal(payloads[0].tag,'tempo-meal1');assert.equal(typeof payloads[0].createdAt,'number');
    response=503;await queuePush(env,'member',{...meal,id:'meal2'},['coach']);await deliver(env,null,services);assert.equal(sent,2);env.sqlite.exec('UPDATE deliveries SET next_at=0');response=201;await deliver(env,null,services);assert.equal(sent,3);
    linked=false;await queuePush(env,'member',{...meal,id:'meal3'},['coach']);await deliver(env,null,services);assert.equal(sent,3);
    linked=true;response=410;await queuePush(env,'member',{...meal,id:'meal4'},['coach']);await deliver(env,null,services);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM devices').get().n,0);
    assert.equal(validSubscription({...sub(),endpoint:'https://localhost/secret'}),false);assert.equal(validSubscription({...sub(),endpoint:'https://web.push.apple.com.attacker.test/x'}),false);
    env.sqlite.exec('UPDATE deliveries SET created_at=1');await cleanup(env);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM deliveries').get().n,0);
  }finally{webpush.generateRequestDetails=generate;env.sqlite.close()}
});
test('meals notify linked trainers; comments notify the member; retry does not rewrite the record',async()=>{
  let store={},writes=0,recipients=[];const services={database:async(_,path,options={})=>{if(path.includes('/links/'))return {coach:{createdAt:1}};if(options.method==='PUT'){writes++;store[path]={...options.body,createdAt:Date.now()};return store[path]}return store[path]||null},queuePush:async(_,member,message,to)=>recipients=to};
  const env=environment(),date=new Date().toISOString().slice(0,10),meal={id:'m1',member:'member',kind:'meal',date,meal:'lunch',text:'밥'};
  try{await publish(meal,{sub:'member'},env,'token',services);assert.deepEqual(recipients,['coach']);await publish(meal,{sub:'member'},env,'token',services);assert.equal(writes,1);await assert.rejects(()=>publish({...meal,text:'tampered'},{sub:'member'},env,'token',services));
    await publish({id:'c1',member:'member',kind:'comment',date,mealId:'m1',text:'TEMPO · 좋아요',sticker:'good'},{sub:'coach'},env,'token',services);assert.deepEqual(recipients,['member']);assert.equal(store['tempo/coaching/feed/member/c1'].sticker,'good');assert.throws(()=>messageInput({...meal,member:'other'},{sub:'member'}));
  }finally{env.sqlite.close()}
});
test('meal schedules repeat daily, deduplicate, preserve custom times and honor disabled settings',async()=>{
 const env=environment(),person={sub:'member'},at=Date.parse('2026-10-12T10:30:00Z');
 try{
  assert.deepEqual(localClock(at,'Asia/Seoul'),{date:'2026-10-12',day:0,minute:1170});await subscribe(env,'member',sub());
  await syncRoutine(env,person,{enabled:true,timeZone:'Asia/Seoul',times:{breakfast:'08:00',lunch:'13:00',dinner:'19:30'}},'token');
  assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM routine_events').get().n,21);
  await scheduleRoutines(env,at);await scheduleRoutines(env,at+60000);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM deliveries').get().n,1);
  assert.equal(env.sqlite.prepare('SELECT title FROM deliveries').get().title,'19:30 · 저녁 식단을 기록해 주세요');
  const kept=await syncRoutine(env,person,{enabled:true,timeZone:'Asia/Seoul'},'token');assert.equal(kept.times.dinner,'19:30');
  await scheduleRoutines(env,at+86400000);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM deliveries').get().n,2);
  await syncRoutine(env,person,{enabled:false,timeZone:'Asia/Seoul'},'token');await scheduleRoutines(env,at+2*86400000);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM deliveries').get().n,2);
  await assert.rejects(()=>syncRoutine(env,person,{timeZone:'INVALID'},'token'));
  await assert.rejects(()=>syncRoutine(env,person,{timeZone:'Asia/Seoul',times:{breakfast:'25:00'}},'token'));
 }finally{env.sqlite.close()}
});
