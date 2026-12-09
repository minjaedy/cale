export const MEALS = [['breakfast','아침'],['lunch','점심'],['dinner','저녁']];
export const DEFAULT_TIMES = {breakfast:'08:00',lunch:'13:00',dinner:'19:00'};
export const dayKey = (date=new Date()) => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export function shiftDay(date,amount){return new Date(Date.parse(date+'T12:00:00Z')+amount*86400000).toISOString().slice(0,10)}
export function mealEntries(feed,logs,date){
  const entries=Object.entries(feed||{}).filter(([,v])=>v.kind==='meal'&&v.date===date).map(([id,v])=>({...v,id}));
  for(const meal of ['breakfast','lunch','dinner','snack']){
    const text=logs?.[date]?.[meal];
    if(typeof text==='string'&&text.trim()&&!entries.some(v=>v.meal===meal&&v.text.trim()===text.trim()))entries.push({id:'legacy-'+date+'-'+meal,kind:'meal',date,meal,text,legacy:true,createdAt:0});
  }
  return entries.sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
}
export function dayNutrition(feed,logs,date){
  const entries=mealEntries(feed,logs,date),count=MEALS.filter(([key])=>entries.some(e=>e.meal===key)).length;
  const known=entries.filter(v=>Number.isFinite(v.calories)&&v.nutritionComplete!==false);
  return {entries,count,missingMeals:MEALS.filter(([key])=>!entries.some(e=>e.meal===key)).map(([key])=>key),total:Math.round(known.reduce((s,v)=>s+v.calories,0)),unknown:entries.length-known.length,complete:count===3&&known.length===entries.length};
}
export function latestWeight(profile,logs,through){
  for(const date of Object.keys(logs||{}).filter(d=>d<=through).sort().reverse()){
    const v=logs[date]?.weight??logs[date]?.weeklyWeight;
    if(Number.isFinite(v)&&v>=30&&v<=200)return v;
  }
  return Number(profile?.startWeight)||null;
}
const ACTIVITY_FACTORS={low:1.2,light:1.375,moderate:1.55,high:1.725};
export function energyMissing(profile,weight){
  const {age,height,formulaSex,activity}=profile||{};
  return [[age>=19&&age<=78,'만 나이(19–78세)'],[height>=100&&height<=250,'키'],[weight>=30&&weight<=200,'체중'],[['male','female'].includes(formulaSex),'계산 기준 성별'],[Object.hasOwn(ACTIVITY_FACTORS,activity),'활동량']].filter(([valid])=>!valid).map(([,label])=>label);
}
export function energyEstimate(profile,weight){
  const {age,height,formulaSex,activity}=profile||{},factor=ACTIVITY_FACTORS[activity];
  if(energyMissing(profile,weight).length)return null;
  const bmr=Math.round(10*weight+6.25*height-5*age+(formulaSex==='male'?5:-161));
  return {bmr,expenditure:Math.round(bmr*factor)};
}
export function weightProgress(profile,current){
  const start=Number(profile?.startWeight),goal=Number(profile?.targetWeight);
  if(!(start>=30&&start<=200&&goal>=30&&goal<=200&&current>=30&&current<=200))return null;
  if(start===goal)return Math.abs(current-goal)<.1?100:0;
  return Math.max(0,Math.min(100,(current-start)/(goal-start)*100));
}
export function weeklyEstimate(profile,logs,feed,through){
  const energy=energyEstimate(profile,latestWeight(profile,logs,through));if(!energy)return null;
  const days=Array.from({length:7},(_,i)=>dayNutrition(feed,logs,shiftDay(through,-i))).filter(v=>v.complete);
  if(!days.length)return {days:0,...energy};
  const intake=Math.round(days.reduce((s,v)=>s+v.total,0)/days.length),kg=(intake-energy.expenditure)*7/7700;
  return {days:days.length,intake,kg,...energy,review:intake<1000||Math.abs(kg)>1};
}
export function recentMeals(feed,logs,limit=30){
  const dates=new Set([...Object.keys(logs||{}),...Object.values(feed||{}).map(v=>v.date).filter(Boolean)]),seen=new Set(),result=[];
  for(const date of [...dates].sort().reverse())for(const item of mealEntries(feed,logs,date).reverse()){
    const key=item.text.trim().replace(/\s+/g,' ').toLowerCase();if(!key||key==='거름'||seen.has(key))continue;seen.add(key);result.push(item);
  }
  return result.slice(0,limit);
}
