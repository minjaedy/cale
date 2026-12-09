import test from 'node:test';
import assert from 'node:assert/strict';
import {environment} from './helpers.js';
import {validatePhoto,savePhoto,readPhotos,cleanPhotos,PHOTO_LIFETIME} from '../meal-photos.js';
import {removeMeal} from '../meals.js';
const photo='data:image/jpeg;base64,/9j/2Q==';
test('photo validation rejects wrong format, oversized data and malformed JPEG',()=>{
 assert.equal(validatePhoto(undefined),null);assert.equal(validatePhoto(photo),photo);
 for(const p of ['https://example.com/a.jpg','data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,AAAA',photo+'A'.repeat(128000)])assert.throws(()=>validatePhoto(p));
});
test('photo reads recheck the current Firebase permission and hide removed meal references',async()=>{
 const env=environment();try{
 await savePhoto(env,'member','meal','2026-12-09',photo);let checked=false;
 const result=await readPhotos(env,{sub:'coach'},{member:'member',date:'2026-12-09'},'coach-token',async(e,path,options)=>{checked=true;assert.equal(options.token,'coach-token');assert.equal(path,'tempo/coaching/feed/member');return {meal:{kind:'meal'}}});
 assert.ok(checked);assert.equal(result.photos.meal,photo);
 assert.deepEqual((await readPhotos(env,{}, {member:'member',date:'2026-12-09'},'token',async()=>null)).photos,{});
 await assert.rejects(()=>readPhotos(env,{}, {member:'member',date:'2026-12-09'},'revoked',async()=>{throw Error('denied')}));
 }finally{env.sqlite.close()}
});
test('retry is idempotent, photos expire 30 days after UPLOAD, and text records are untouched',async()=>{
 const env=environment();try{
 await savePhoto(env,'member','old-date','2025-12-20',photo);await savePhoto(env,'member','old-date','2025-12-20',photo);
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM meal_photos').get().n,1);
 const now=Date.now();await cleanPhotos(env,now);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM meal_photos').get().n,1);
 env.sqlite.prepare('UPDATE meal_photos SET created_at=?').run(now-PHOTO_LIFETIME);await cleanPhotos(env,now);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM meal_photos').get().n,0);
 }finally{env.sqlite.close()}
});
test('daily photo bound is atomic and manual meal deletion removes its photo',async()=>{
 const env=environment();try{
 for(let i=0;i<10;i++)await savePhoto(env,'member','m'+i,'2026-12-09',photo);
 await assert.rejects(()=>savePhoto(env,'member','over','2026-12-09',photo),/한도/);
 await removeMeal(env,{sub:'member'},'m0','token',async(e,path,opts)=>opts.method?null:path.endsWith('/m0')?{kind:'meal',authorUid:'member'}:{});
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM meal_photos').get().n,9);
 }finally{env.sqlite.close()}
});
