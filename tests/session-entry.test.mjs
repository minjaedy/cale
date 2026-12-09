import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

// Exercise the real auth-state callback, without contacting Firebase or sending pushes.
const code=readFileSync(new URL('../coaching.js',import.meta.url),'utf8')
  .replace(/^import .*;\r?$/gm,'').replace(/export async function start/,'async function start');
const noop=()=>{};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function fixture({profile={role:'member',registered:true},profilePromise,accountPromise,choice=false}={}){
  let authCallback,actions;const events=[],storage=new Map();
  const ui={
    setActions:a=>actions=a,update:noop,schedule:noop,setLoadError:noop,
    enter:()=>events.push('dashboard'),showEntry:()=>events.push('login'),
    showSessionLoading:()=>events.push('loading'),sessionError:()=>events.push('error'),
    registration:r=>events.push('registration:'+r),hasEntryChoice:()=>choice,
    isEntered:()=>false,viewingMeals:()=>false,viewingMember:()=>'*',hasDraft:()=>false,
    status:noop,entryBusy:noop,pushState:noop,remindersState:noop,keys:noop
  };
  const sandbox={
    console,URL,Date,AbortSignal,Map,Set,Promise,
    window:{TempoCoachingUIReady:Promise.resolve(ui),Tempo:{setProfile:noop,notify:noop},
      TempoCloud:{accountReady:()=>accountPromise||Promise.resolve(),state:{status:'offline'},pending:false},addEventListener:noop},
    document:{visibilityState:'hidden',addEventListener:noop},navigator:{userAgent:'test',platform:'test'},
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    setInterval:noop,clearInterval:noop,matchMedia:()=>({matches:false}),
    fetch:async()=>({ok:true,json:async()=>({enabled:true,times:{},foods:[],keys:[]})}),
    ref:(_,path)=>path,get:async()=>profilePromise?await profilePromise:{val:()=>profile},
    onValue:()=>noop,onAuthStateChanged:(_,fn)=>authCallback=fn,
    query:path=>path,orderByChild:noop,limitToLast:noop,startAt:noop,
    createMealWatcher:()=>({watch:noop,clear:noop}),
    createBadgeClient:()=>({account:async()=>{},sync:async()=>{},visible:async()=>{}}),
    setNutritionFeed:noop,setCommunityFoods:noop,upsertCommunityFood:noop,
    removeCommunityFood:noop,setNutritionActions:noop,
    cutoffs:()=>({before:'2025-01-01'})
  };
  vm.runInNewContext(code+'\nthis.startApp=start;',sandbox);
  await sandbox.startApp({auth:{},db:{}});
  return {events,emit:next=>authCallback(next),actions,settle:async()=>{for(let i=0;i<6;i++)await tick()}};
}

test('saved member and trainer sessions wait for account data, then enter without showing the role picker',async()=>{
  for(const role of ['member','trainer']){
    const account=deferred(),f=await fixture({profile:{role,registered:true},accountPromise:account.promise});
    f.emit({uid:role});await f.settle();
    assert.deepEqual(f.events,['loading']);
    account.resolve();await f.settle();
    assert.deepEqual(f.events,['loading','dashboard']);
  }
});
test('signed-out sessions show the role picker, and incomplete profiles still require setup',async()=>{
  const signedOut=await fixture();signedOut.emit(null);await signedOut.settle();
  assert.deepEqual(signedOut.events,['login']);
  const setup=await fixture({profile:{role:'trainer',registered:false}});setup.emit({uid:'trainer'});await setup.settle();
  assert.deepEqual(setup.events,['loading','registration:trainer']);
  const missing=await fixture({profile:{}});missing.emit({uid:'new'});await missing.settle();
  assert.deepEqual(missing.events,['loading','login']);
});
test('auth restoration does not override an explicit role selection',async()=>{
  const f=await fixture({choice:true});f.emit({uid:'member'});await f.settle();
  assert.deepEqual(f.events,[]);
});
test('signing out while an old profile loads cannot reopen the dashboard',async()=>{
  const pending=deferred(),f=await fixture({profilePromise:pending.promise});
  f.emit({uid:'old'});await f.settle();f.emit(null);await f.settle();
  pending.resolve({val:()=>({role:'trainer',registered:true})});await f.settle();
  assert.deepEqual(f.events,['loading','login']);
});
test('a connection failure shows a retry state instead of pretending a valid session is signed out',async()=>{
  const pending=deferred(),f=await fixture({profilePromise:pending.promise});
  f.emit({uid:'member'});await f.settle();pending.reject(Error('network unavailable'));await f.settle();
  assert.deepEqual(f.events,['loading','error']);
});
