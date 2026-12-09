import {shiftDay} from './meal-core.mjs?v=3';
export function createMealWatcher(subscribe,emit){
  let stops=[],generation=0;
  const clear=()=>{generation++;stops.forEach(stop=>stop());stops=[];};
  return {clear,watch(member,date){clear();const current=generation,logs={},state={profile:{},logs};
    const listen=(path,apply)=>{stops.push(subscribe(path,value=>{if(current!==generation)return;apply(value);emit({...state,logs:{...logs}})},()=>{if(current!==generation)return;clear();emit(null)}));};
    listen('tempo/coaching/profiles/'+member,v=>state.profile=v||{});
    for(let i=0;i<7;i++){const day=shiftDay(date,-i);listen('tempo/users/'+member+'/days/'+day,v=>{if(v)logs[day]=v;else delete logs[day]})}
  }};
}
