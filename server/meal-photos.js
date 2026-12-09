import {sql,problem} from './auth.js';
import {database} from './firebase.js';
export const PHOTO_LIFETIME=30*86400000;
export function validatePhoto(photo){
  if(photo===undefined)return null;
  if(typeof photo!=='string'||photo.length>128000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))throw problem('사진은 압축된 JPEG 형식으로 첨부해 주세요.',413);
  let data;try{data=atob(photo.slice(23))}catch{throw problem('사진 파일을 읽지 못했어요.')}
  if(data.length<4||data.charCodeAt(0)!==255||data.charCodeAt(1)!==216||data.charCodeAt(data.length-2)!==255||data.charCodeAt(data.length-1)!==217)throw problem('올바른 JPEG 사진을 선택해 주세요.');
  return photo;
}
export async function savePhoto(env,uid,id,date,photo){
  if(!photo)return;
  const previous=await sql(env,'SELECT photo FROM meal_photos WHERE uid=? AND meal_id=?',uid,id).first();
  if(previous){if(previous.photo!==photo)throw problem('같은 기록에 다른 사진이 있어요.',409);return;}
  // One atomic statement bounds storage, even when several devices upload at once.
  await sql(env,`INSERT OR IGNORE INTO meal_photos(uid,meal_id,date,photo,bytes,created_at)
    SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM meal_photos WHERE uid=? AND date=?)<10
    AND COALESCE((SELECT SUM(bytes) FROM meal_photos WHERE uid=?),0)+?<=167772160
    AND COALESCE((SELECT SUM(bytes) FROM meal_photos),0)+?<=402653184`,uid,id,date,photo,photo.length,Date.now(),uid,date,uid,photo.length,photo.length).run();
  if(!await sql(env,'SELECT 1 FROM meal_photos WHERE uid=? AND meal_id=?',uid,id).first())throw problem('사진 보관 한도에 도달했어요. 하루 10장까지이며, 이전 사진 기록을 정리한 뒤 다시 보내 주세요.',409);
}
export async function readPhotos(env,person,b,token,read=database){
  if(typeof b.member!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(b.member)||!/^\d{4}-\d{2}-\d{2}$/.test(b.date||''))throw problem('조회할 식사를 확인해 주세요.');
  // RTDB rules check both the member and currently linked trainer on EVERY read.
  const feed=await read(env,'tempo/coaching/feed/'+b.member,{token,query:{orderBy:'date',equalTo:b.date}});
  const rows=(await sql(env,'SELECT meal_id,photo FROM meal_photos WHERE uid=? AND date=? AND created_at>? LIMIT 10',b.member,b.date,Date.now()-PHOTO_LIFETIME).all()).results;
  return {photos:Object.fromEntries(rows.filter(r=>feed?.[r.meal_id]?.kind==='meal').map(r=>[r.meal_id,r.photo]))};
}
export async function cleanPhotos(env,now=Date.now()){
  await sql(env,'DELETE FROM meal_photos WHERE rowid IN (SELECT rowid FROM meal_photos WHERE created_at <= ? LIMIT 100)',now-PHOTO_LIFETIME).run();
}
