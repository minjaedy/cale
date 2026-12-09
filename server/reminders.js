import {sql,problem} from './auth.js';
import {DEFAULT_TIMES,MEALS} from '../meal-core.mjs';
export function localClock(at,timeZone){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(at).map(p=>[p.type,p.value]));
  return {date:parts.year+'-'+parts.month+'-'+parts.day,day:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(parts.weekday),minute:+parts.hour*60 + +parts.minute};
}
export async function mealSettings(env,uid){
  const settings=await sql(env,'SELECT enabled FROM routine_settings WHERE uid=?',uid).first();
  const row=await sql(env,'SELECT times FROM meal_reminder_times WHERE uid=?',uid).first();
  return {enabled:settings?settings.enabled===1:true,times:row?JSON.parse(row.times):{...DEFAULT_TIMES}};
}
export async function syncRoutine(env,person,b,token){
  if(b.enabled!==undefined&&typeof b.enabled!=='boolean'||typeof b.timeZone!=='string'||b.timeZone.length>80)throw problem('알림 설정을 확인해 주세요.');
  try{localClock(Date.now(),b.timeZone)}catch{throw problem('시간대 설정을 확인해 주세요.')}
  const previous=await mealSettings(env,person.sub),times=b.times??previous.times,rows=[];
  if(!times||typeof times!=='object'||Array.isArray(times)||Object.keys(times).some(k=>!Object.hasOwn(DEFAULT_TIMES,k)))throw problem('식사 알림 시간을 확인해 주세요.');
  for(const [key,label] of MEALS){
    if(typeof times[key]!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(times[key]))throw problem('식사 알림 시간을 확인해 주세요.');
    const [h,m]=times[key].split(':').map(Number);
    for(let day=0;day<7;day++)rows.push({id:'meal-'+key+'-'+day,day,minute:h*60+m,title:label+' 식단을 기록해 주세요'});
  }
  const enabled=b.enabled??previous.enabled;
  await env.DB.batch([
    env.DB.prepare('DELETE FROM routine_events WHERE uid=?').bind(person.sub),
    env.DB.prepare('INSERT INTO routine_settings(uid,enabled,timezone) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET enabled=excluded.enabled,timezone=excluded.timezone').bind(person.sub,+enabled,b.timeZone),
    env.DB.prepare('INSERT INTO meal_reminder_times(uid,times) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET times=excluded.times').bind(person.sub,JSON.stringify(times)),
    env.DB.prepare("INSERT INTO routine_events(uid,id,day,minute,title) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.day'),json_extract(value,'$.minute'),json_extract(value,'$.title') FROM json_each(?)").bind(person.sub,JSON.stringify(rows))
  ]);
  return {ok:true,enabled,times};
}
export async function scheduleRoutines(env,now=Date.now()){
  const zones=(await sql(env,'SELECT DISTINCT timezone FROM routine_settings WHERE enabled=1').all()).results;
  const clocks=zones.flatMap(({timezone})=>[0,1,2].map(offset=>({...localClock(now-offset*60000,timezone),timezone})));
  // Bulk fan-out stays within free-plan query limits and deduplicates cron overlap.
  await sql(env,`INSERT OR IGNORE INTO deliveries(id,device_id,recipient,member,author,kind,message_id,created_at,title)
    SELECT e.uid||'|routine-'||e.id||'-'||json_extract(c.value,'$.date')||'-'||e.minute||'|'||d.id,
      d.id,e.uid,e.uid,e.uid,'routine','routine-'||e.id||'-'||json_extract(c.value,'$.date')||'-'||e.minute,?,printf('%02d:%02d',e.minute/60,e.minute%60)||' · '||e.title
    FROM json_each(?) c JOIN routine_settings s ON s.enabled=1 AND s.timezone=json_extract(c.value,'$.timezone')
    JOIN routine_events e ON e.uid=s.uid AND e.day=json_extract(c.value,'$.day') AND e.minute=json_extract(c.value,'$.minute')
    JOIN devices d ON d.uid=e.uid`,now,JSON.stringify(clocks)).run();
}
