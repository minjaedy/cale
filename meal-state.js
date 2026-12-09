const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
let events=[],logs={},profile={},eventKey='tempo-guest-events',logKey='tempo-guest-logs';
const refresh=()=>window.dispatchEvent(new Event('tempo-data'));
let toastTimer;
export function notify(message){const el=document.getElementById('toast');el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3500)}
window.Tempo={
  get currentPage(){return 'coaching'},get canUpdate(){return !document.querySelector('dialog[open]')&&!document.activeElement?.matches('input,textarea,select')},
  showPage(){window.scrollTo({top:0,behavior:'smooth'})},showPlan(){},setRole(){},notify,
  snapshot:()=>structuredClone({events,logs,profile}),
  guestSnapshot:()=>({events:read('tempo-guest-events',[]),logs:read('tempo-guest-logs',{})}),
  setProfile(value){profile={...value}},
  setAccount(uid,legacy=false){eventKey=uid?'minjae-routine-v8:'+uid:'tempo-guest-events';logKey=uid?'minjae-tracker-v1:'+uid:'tempo-guest-logs';events=read(eventKey,legacy?read('minjae-routine-v8',[]):[]);logs=read(logKey,legacy?read('minjae-tracker-v1',{}):{});profile={};refresh()},
  receiveCloud(data){events=data.events||[];logs=data.logs||{};try{localStorage.setItem(eventKey,JSON.stringify(events));localStorage.setItem(logKey,JSON.stringify(logs))}catch{}refresh()},
  cloudStatus(state){document.getElementById('syncStatus').textContent=state.status==='connected'?'동기화됨':state.status==='signed-out'?'로그인 필요':state.message||'연결 중'},
  saveWeight(date,value){if(!Number.isFinite(value)||value<30||value>200)throw Error('몸무게를 30–200kg 사이로 입력해 주세요.');if(!window.TempoCloud?.state.user)throw Error('먼저 로그인해 주세요.');window.TempoCloud.logChanged(date,{weight:value});logs[date]={...logs[date],weight:value};try{localStorage.setItem(logKey,JSON.stringify(logs))}catch{}refresh();notify('공복 몸무게 저장 중');}
};
window.addEventListener('tempo-synced',()=>{document.getElementById('syncStatus').textContent='동기화됨'});
