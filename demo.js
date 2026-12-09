const ui=await window.TempoCoachingUIReady;
const {dayKey,shiftDay}=await import('./meal-core.mjs?v=3');
const today=dayKey(),yesterday=shiftDay(today,-1),profile={role:'member',name:'민재',registered:true,calendarName:'식사 기록',height:175,startWeight:90,targetWeight:75,age:30,formulaSex:'male',activity:'light'};
let role='member',logs={[today]:{weight:81.6},[yesterday]:{weight:81.9}},feeds={sample:{}},photos={},seen={};
let sampleCounter=0;
function add(date,meal,text,calories){const id='sample-'+(++sampleCounter);feeds.sample[id]={id,kind:'meal',authorUid:'sample',authorName:'민재',date,meal,text,calories,nutritionComplete:true,createdAt:Date.now()+sampleCounter};return id;}
add(today,'breakfast','그릭요거트, 바나나, 견과류',385);
add(today,'lunch','현미밥, 닭가슴살 샐러드',620);
add(yesterday,'breakfast','통밀 토스트, 달걀 2개',430);add(yesterday,'lunch','소고기 비빔밥',760);add(yesterday,'dinner','연어 샐러드, 고구마',610);
feeds.sample.comment={kind:'comment',authorName:'관리자',authorUid:'coach',mealId:'sample-2',date:today,text:'점심 기록 확인했어요. 저녁도 편하게 남겨 주세요.',createdAt:Date.now()};
function refresh(){window.Tempo.receiveCloud({events:[],logs});ui.setNutritionFeed(role==='member'?feeds.sample:{});ui.update({user:{uid:role==='member'?'sample':'coach',displayName:role==='member'?'민재':'관리자'},role,profile:role==='member'?profile:{name:'관리자',role:'trainer',registered:true},connected:true,links:role==='member'?{coach:{trainerName:'관리자'}}:{sample:{memberName:'민재'}},feeds,seen,pending:[]});}
window.TempoCloud={state:{status:'connected',user:{uid:'sample'}},pending:false,logChanged(date,p){logs[date]={...logs[date],...p};refresh()},retry:refresh,importLocal(){window.Tempo.notify('미리보기에서는 실제 기록을 가져오지 않아요.')}};
window.TempoCoach={get pending(){return false},get hasDraft(){return ui.hasDraft()}};
ui.setActions({
 google:async next=>{role=next;refresh();ui.enter();},continue:async next=>{role=next;refresh();ui.enter();},passkey:()=>{role='trainer';refresh();ui.enter()},
 profile:async(data)=>{Object.assign(profile,data);for(const k of ['age','height','startWeight','targetWeight'])if(profile[k])profile[k]=Number(profile[k]);refresh();ui.enter();return true},
 meal:async data=>{const id=add(data.date,data.meal,data.text,data.calories);feeds.sample[id].nutritionComplete=data.nutritionComplete;if(data.photo)photos[id]=data.photo;refresh();window.Tempo.notify('미리보기 식사 저장 완료');return true},
 photos:async(member,date)=>({photos:Object.fromEntries(Object.entries(photos).filter(([id])=>feeds.sample[id]?.date===date))}),
 comment:async data=>{feeds.sample['c-'+Date.now()]={...data,kind:'comment',authorName:'관리자',createdAt:Date.now()};refresh();return true},
 deleteMeal:async id=>{delete feeds.sample[id];delete photos[id];for(const k of Object.keys(feeds.sample))if(feeds.sample[k].mealId===id)delete feeds.sample[k];refresh()},
 schedule:(member,date)=>queueMicrotask(()=>ui.schedule(member?{logs,profile}:null)),
 read:async ids=>{ids.forEach(id=>seen[id]=Date.now());refresh();window.Tempo.notify('확인했어요')},
 enablePush:()=>ui.pushState('미리보기 · 실제 알림은 운영 앱에서 연결',true),disablePush:()=>ui.pushState('알림 꺼짐',false),testPush:()=>window.Tempo.notify('미리보기에서는 알림을 발송하지 않아요'),
 reminders:async(enabled,times)=>{ui.remindersState(enabled,times);window.Tempo.notify('알림 시간 저장 완료')},
 invite:()=>ui.invite('samplecode12345678901234567890123'),cancelInvite:()=>ui.invite(null),connect:()=>window.Tempo.notify('미리보기 회원이 연결되어 있어요'),revoke:()=>window.Tempo.notify('미리보기 연결'),register:()=>window.Tempo.notify('운영 앱에서 등록해 주세요'),logout:()=>ui.showEntry()
});
refresh();ui.enter();ui.pushState('미리보기 · 알림 미발송',false);
const switcher=document.createElement('button');switcher.className='pill';switcher.textContent='관리자 미리보기';switcher.style.cssText='display:block;margin:22px auto';
switcher.onclick=()=>{role=role==='member'?'trainer':'member';switcher.textContent=role==='member'?'관리자 미리보기':'회원 미리보기';refresh();ui.enter()};document.querySelector('.shell').append(switcher);
