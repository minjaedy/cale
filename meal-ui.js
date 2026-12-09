import './meal-state.js?v=3';
import {mealIcon} from './meal-icons.mjs?v=3';
import {STICKERS,stickerSvg} from './stickers.js?v=3';
import {MEALS,DEFAULT_TIMES,dayKey,shiftDay,mealEntries,dayNutrition,latestWeight,weightProgress,energyMissing,energyEstimate,weeklyEstimate,recentMeals} from './meal-core.mjs?v=3';
import {parseFood} from './nutrition-core.mjs?v=3';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let entryReady=false,entryPending=false,entryMethod='google',sessionTimer;
let state={user:null,role:'member',profile:{},feeds:{},links:{},pending:[],seen:{}},actions={},entered=false,choice=null,date=dayKey(),member='',allFeed={},photoMap={},photoRequest=0,photoKey='',trainerData=null,reminderTimes={...DEFAULT_TIMES},draftPhoto=null,mealType='breakfast',catalog=null,community=[];
const ownFeed=()=>({...state.feeds[state.user?.uid],...allFeed});
const feed=()=>state.role==='trainer'?state.feeds[member]||{}:ownFeed();
const logs=()=>state.role==='trainer'?trainerData?.logs||{}:window.Tempo.snapshot().logs;
const person=()=>state.role==='trainer'?trainerData?.profile||{}:state.profile;
const who=()=>state.role==='trainer'?member:state.user?.uid;
const num=v=>Number.isFinite(v)?v.toLocaleString('ko-KR'):'—';
function open(id){$(id).showModal()}
function close(id){$(id).close()}
function safe(fn){return async(...args)=>{try{return await fn(...args)}catch(e){window.Tempo.notify(e.message||'다시 시도해 주세요.');return false}}}
function pulse(){window.dispatchEvent(new Event('tempo-coach-view'))}
export function setActions(value){actions=value;entryReady=true;renderEntryChoice()}
function renderEntryChoice(){
  document.querySelectorAll('[data-login]').forEach(button=>{
    const selected=choice===button.dataset.login;
    button.setAttribute('aria-pressed',String(selected));
    button.setAttribute('aria-busy',String(selected&&entryPending));
    button.disabled=!entryReady||entryPending;
    button.querySelector('[data-entry-label]').textContent=selected?(entryPending?'로그인 중':'선택됨'):'';
  });
  const passkey=$('passkeyLogin');
  passkey.disabled=!entryReady||entryPending;
  passkey.textContent=entryPending&&entryMethod==='passkey'?'패스키 인증 중…':'관리자 패스키로 열기';
}
async function chooseEntry(role,method='google'){
  if(!entryReady||entryPending||typeof actions[method]!=='function')return;
  choice=role;entryMethod=method;entryBusy(true);
  const progressMessage=method==='passkey'?'관리자 패스키를 확인하고 있어요.':(role==='trainer'?'관리자':'사용자')+' 로그인 중이에요.';
  $('entryStatus').textContent=progressMessage;
  // Invoke immediately within the tap, so the browser can open Google sign-in.
  try{await actions[method](role)}catch{status('로그인을 시작하지 못했어요. 다시 눌러 주세요.')}
  finally{entryBusy(false);if(!entered&&$('entryStatus').textContent===progressMessage)$('entryStatus').textContent='다시 눌러 로그인을 진행해 주세요.'}
}
export function setNutritionActions(){}
export function setCommunityFoods(rows){community=(rows||[]).map(v=>v.food||v);}
export function upsertCommunityFood(){}
export function removeCommunityFood(){}
export function setNutritionFeed(value){allFeed=value||{};render()}
export function update(value){const changed=value.user?.uid!==state.user?.uid;if(state.pending?.length!==(value.pending||state.pending)?.length)photoKey='';state={...state,...value};if(changed){allFeed={};photoMap={};photoKey='';trainerData=null;member='';}if(state.role==='trainer'&&!state.links[member]){member=Object.keys(state.links)[0]||'';trainerData=null;actions.schedule?.(member,date);}render();}
function finishSessionLoading(){clearTimeout(sessionTimer);$('sessionLoading').hidden=true}
export function showSessionLoading(){
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  entered=false;$('entry').hidden=true;$('dashboard').hidden=true;$('sessionLoading').hidden=false;
  delete $('sessionLoading').dataset.error;$('sessionStatus').textContent='불러오는 중…';$('sessionRetry').hidden=true;
  clearTimeout(sessionTimer);sessionTimer=setTimeout(()=>{if(!$('sessionLoading').hidden){$('sessionStatus').textContent='연결이 늦어지고 있어요. 인터넷 연결을 확인해 주세요.';$('sessionRetry').hidden=false}},12000);
}
export function sessionError(message){
  clearTimeout(sessionTimer);entered=false;$('entry').hidden=true;$('dashboard').hidden=true;$('sessionLoading').hidden=false;
  $('sessionLoading').dataset.error='true';$('sessionStatus').textContent=message||'연결을 확인한 뒤 다시 시도해 주세요.';$('sessionRetry').hidden=false;
}
export function enter(){finishSessionLoading();entered=true;choice=null;entryPending=false;renderEntryChoice();$('entry').hidden=true;$('dashboard').hidden=false;window.dispatchEvent(new Event('tempo-entry'));render()}
export function showEntry(){finishSessionLoading();entered=false;if(!entryPending||!choice){choice=null;entryPending=false;$('entryStatus').textContent=''}renderEntryChoice();$('entry').hidden=false;$('dashboard').hidden=true;document.querySelectorAll('dialog[open]').forEach(d=>d.close());}
export const isEntered=()=>entered;
export const hasEntryChoice=()=>!!choice;
export const viewingMeals=()=>entered;
export const viewingMember=()=>member||'*';
export const hasDraft=()=>!!document.querySelector('dialog[open]')||[...document.querySelectorAll('.comment-form input')].some(el=>el.value.trim())||!!document.querySelector('.comment-form [data-sticker][aria-pressed="true"]');
export function registration(role){finishSessionLoading();if(!entered)$('entry').hidden=false;state.role=role;$('entryStatus').textContent='기본 정보를 입력하면 시작할 수 있어요.';openProfile(true)}
export function status(message){$('entryStatus').textContent=message;$('settingsStatus').textContent=message;}
export function entryBusy(value){entryPending=!!value;renderEntryChoice()}
export function setLoadError(message){$('syncStatus').textContent=message}
export function schedule(value){trainerData=value;render()}
export function pushState(message,enabled){$('pushState').textContent=message;$('enablePush').hidden=enabled;$('disablePush').hidden=!enabled;$('testPush').hidden=!enabled;}
export function remindersState(enabled,times){$('routineReminders').checked=enabled;reminderTimes={...DEFAULT_TIMES,...times};for(const [key] of MEALS)$('time-'+key).value=reminderTimes[key];}
export function keys(rows){$('keyList').innerHTML=(rows||[]).map(k=>'<div class="row"><small>등록된 패스키</small><button class="mini danger" data-remove-key="'+esc(k.id)+'">삭제</button></div>').join('')}
export function invite(code){$('inviteCode').textContent=code||'';$('inviteCodeRow').hidden=!code;}
export function openNotification(){enter();date=dayKey();render();window.scrollTo({top:0,behavior:'smooth'})}
function render(){
  if(!$('mealList'))return;
  const openedPickers=new Set([...document.querySelectorAll('.sticker-picker[open]')].map(el=>el.closest('form').dataset.comment));
  const openedMeals=new Set([...document.querySelectorAll('.meal-expand[open]')].map(el=>el.dataset.meal));
  const activeComment=document.activeElement?.closest('.comment-form'),commentId=activeComment?.dataset.comment,commentText=activeComment?.querySelector('input')?.value,selection=activeComment?.querySelector('input')?.selectionStart;
  $('syncStatus').textContent=state.user?(state.connected?'동기화됨':'연결 대기'):'로그인 필요';
  $('trainerBar').hidden=state.role!=='trainer';
  $('pageTitle').textContent=state.role==='trainer'?'회원 식사 기록':'오늘의 식사';
  $('pageSubtitle').textContent=state.role==='trainer'?'식사와 변화를 한눈에.':'나의 하루를 가볍게 기록해요.';
  $('memberSelect').innerHTML=Object.entries(state.links||{}).map(([id,l])=>'<option value="'+esc(id)+'"'+(id===member?' selected':'')+'>'+esc(l.memberName)+'</option>').join('')||'<option value="">연결된 회원 없음</option>';
  $('recordDate').value=date;$('recordDate').max=dayKey();$('nextDay').disabled=date>=dayKey();
  const p=person(),l=logs(),f=feed(),n=dayNutrition(f,l,date),weight=l[date]?.weight??l[date]?.weeklyWeight,latest=latestWeight(p,l,date),energy=energyEstimate(p,latest),projection=weeklyEstimate(p,l,f,date);
  if(document.activeElement!==$('fastingWeight'))$('fastingWeight').value=weight??'';
  $('fastingWeight').placeholder=latest?String(latest):'—';$('fastingWeight').readOnly=state.role==='trainer';$('saveWeight').hidden=state.role==='trainer';
  const progress=weightProgress(p,latest);$('goalWeight').textContent=p.targetWeight?num(p.targetWeight)+' kg':'미설정';$('goalProgress').style.width=(progress??0)+'%';$('goalTrack').setAttribute('aria-valuenow',String(Math.round(progress??0)));$('goalTrack').setAttribute('aria-valuetext',progress===null?'목표 체중 미설정':Math.round(progress)+'%');
  $('weightNote').textContent=weight?'기록한 공복 몸무게':latest?'최근 '+latest+'kg · 오늘은 미기록':'기상 후, 식사 전에 기록';
  $('intake').textContent=num(n.total);$('bmr').textContent=num(energy?.bmr);$('expenditure').textContent=num(energy?.expenditure);
  $('mealCount').textContent=n.count+' / 3끼';$('energyProgress').style.width=energy?Math.min(100,n.total/energy.expenditure*100)+'%':'0%';
  $('intakeNote').textContent=n.unknown?'칼로리 미입력 '+n.unknown+'건 제외':'기록한 섭취량 · kcal';
  let estimate;
  if(!energy){
    estimate='<p class="estimate-note">'+esc(energyMissing(p,latest).join(' · '))+' 정보가 필요해요.</p>'+(state.role==='trainer'?'<small>회원이 내 정보에서 입력하면 계산돼요.</small>':'<button class="pill" id="estimateSetup">계산 정보 입력</button>');
  }else if(projection?.days){
    const change=Math.abs(projection.kg),direction=change<.05?'유지':projection.kg<0?'감소':'증가';
    estimate='<div class="estimate-value">'+(direction==='유지'?'체중 유지':'약 '+change.toFixed(2)+' <span>kg / 주 '+direction+'</span>')+'</div><p class="estimate-note">최근 7일 중 '+projection.days+'일 기록 · 하루 평균 '+num(projection.intake)+' kcal 기준</p>'+(projection.review?'<p class="estimate-review">열량 차이가 커서 단순 환산값의 오차가 클 수 있어요. 빠진 음식이나 칼로리를 확인해 주세요.</p>':'');
  }else{
    const missing=n.missingMeals.map(key=>MEALS.find(([id])=>id===key)[1]),dayLabel=date===dayKey()?'오늘':'선택한 날';
    estimate='<p class="estimate-note">'+(missing.length?dayLabel+' '+missing.join(' · ')+' 기록이 남았어요.':dayLabel+' 식사 중 칼로리가 없는 기록이 '+n.unknown+'건 있어요.')+'</p><small>세 끼와 칼로리를 하루만 모두 기록해도 계산돼요. 거른 끼니는 ‘안 먹었어요’를 눌러 주세요.</small>'+(missing.length&&state.role!=='trainer'?'<button class="pill" data-estimate-meal="'+n.missingMeals[0]+'">'+missing[0]+' 기록하기</button>':'');
  }
  $('estimate').innerHTML='<div class="estimate-heading"><strong>주간 예상 변화</strong><button class="text-btn" id="estimateHelp">계산 기준</button></div>'+estimate;
  $('mealList').innerHTML=MEALS.map(([key,label])=>mealCard(key,label,n.entries.filter(v=>v.meal===key))).join('')+(n.entries.some(v=>v.meal==='snack')?mealCard('snack','간식',n.entries.filter(v=>v.meal==='snack')):'');
  $('addSnack').hidden=state.role==='trainer';
  $('pendingList').innerHTML=(state.pending||[]).map(v=>'<div class="pending">'+esc(v.text)+' · '+esc(v.error||'전송 중')+(v.error?' <button data-retry="'+esc(v.id)+'">다시 보내기</button> <button data-discard="'+esc(v.id)+'">취소</button>':'')+'</div>').join('');
  $('connections').innerHTML=Object.entries(state.links||{}).map(([id,l])=>'<div class="row"><span>'+esc(state.role==='trainer'?l.memberName:l.trainerName)+'</span><button class="mini danger" data-revoke="'+esc(id)+'">연결 해제</button></div>').join('')||'<small>연결된 '+(state.role==='trainer'?'회원':'관리자')+' 없음</small>';
  $('memberConnect').hidden=state.role==='trainer';$('trainerConnect').hidden=state.role!=='trainer';$('mealRemindersSection').hidden=state.role==='trainer';$('passkeysSection').hidden=state.role!=='trainer';
  $('history').innerHTML=Object.entries(l).filter(([,v])=>Number.isFinite(v.weight??v.weeklyWeight)).sort(([a],[b])=>b.localeCompare(a)).slice(0,14).map(([d,v])=>'<div class="history-row"><span>'+esc(d)+'</span><b>'+num(v.weight??v.weeklyWeight)+' kg</b></div>').join('')||'<small>아직 기록이 없어요.</small>';
  document.querySelectorAll('.meal-expand').forEach(el=>el.open=openedMeals.has(el.dataset.meal));
  document.querySelectorAll('.sticker-picker').forEach(el=>el.open=openedPickers.has(el.closest('form').dataset.comment));
  if(commentId){const input=[...document.querySelectorAll('.comment-form')].find(f=>f.dataset.comment===commentId)?.querySelector('input');if(input){input.value=commentText;input.focus({preventScroll:true});input.setSelectionRange(selection,selection)}}
  requestPhotos();
}
function commentDraftKey(id,kind){return 'tempo-draft:'+(state.user?.uid||'guest')+':'+kind+':'+id}
function commentDraft(id){
  try{const text=localStorage.getItem(commentDraftKey(id,'comment'))||'',sticker=localStorage.getItem(commentDraftKey(id,'sticker'))||'';return {text,sticker:Object.hasOwn(STICKERS,sticker)?sticker:''}}catch{return {text:'',sticker:''}}
}
function storeComment(id,kind,value){
  try{if(value)localStorage.setItem(commentDraftKey(id,kind),value);else localStorage.removeItem(commentDraftKey(id,kind))}catch{window.Tempo.notify('임시 저장 공간이 부족해요. 화면을 닫기 전에 전송해 주세요.')}
}
function commentView(v){
  const sticker=Object.hasOwn(STICKERS,v.sticker)?v.sticker:'';
  return '<div class="comment"><span class="comment-author">'+esc(v.authorName)+'</span>'+(sticker?'<div class="sticker-received">'+stickerSvg(sticker)+'<span>'+esc(STICKERS[sticker])+'</span></div>':'')+(v.text==='TEMPO · '+STICKERS[sticker]?'':'<p>'+esc(v.text)+'</p>')+'</div>';
}
function commentForm(id,label){
  const draft=commentDraft(id);
  return '<form class="comment-form" data-comment="'+esc(id)+'" data-member="'+esc(member)+'" data-date="'+esc(date)+'"><div class="comment-input-row"><input aria-label="'+label+' 코멘트" placeholder="코멘트 남기기" maxlength="600" value="'+esc(draft.text)+'"><button class="pill" type="submit">보내기</button></div><details class="sticker-picker"><summary>TEMPO 이모티콘 <span data-sticker-status>'+(STICKERS[draft.sticker]||'선택')+'</span></summary><div class="sticker-grid">'+Object.entries(STICKERS).map(([key,name])=>'<button type="button" data-sticker="'+key+'" aria-label="'+name+'" aria-pressed="'+(draft.sticker===key)+'">'+stickerSvg(key)+'<span>'+name+'</span></button>').join('')+'</div></details></form>';
}
function mealCard(key,label,entries){
  const title=entries.length?entries.map(v=>v.text).join(' · '):'무엇을 드셨나요?',known=entries.filter(v=>Number.isFinite(v.calories)&&v.nutritionComplete!==false),kcal=known.reduce((s,v)=>s+v.calories,0),comments=Object.entries(feed()).filter(([,v])=>v.kind==='comment'&&entries.some(m=>m.id===v.mealId));
  return '<article class="meal-card"><div class="meal-main"><div class="meal-symbol"'+(entries[0]?' data-photo="'+esc(entries[0].id)+'" data-meal-icon="'+key+'"':' aria-hidden="true"')+'>'+mealIcon(key)+'</div><div class="meal-description"><h3>'+label+' <small>'+(entries.length?'기록 완료':'미기록')+'</small></h3><p>'+esc(title)+'</p></div><div class="meal-right">'+(entries.length?'<b>'+(known.length?num(kcal)+(known.length<entries.length?'+':''):'—')+'<small> kcal</small></b>':'')+(state.role!=='trainer'?'<button class="add" data-meal="'+key+'" aria-label="'+label+' 기록 추가">+</button>':'')+'</div></div>'+(entries.length?'<details class="meal-expand" data-meal="'+key+'"><summary>기록 보기'+(state.role==='trainer'?' · 코멘트':'')+'</summary><div class="meal-details">'+entries.map(e=>'<div class="meal-detail"><span data-photo="'+esc(e.id)+'"></span><div><p>'+esc(e.text)+'</p><small>'+(e.legacy?'이전 기록 · ':'' )+(Number.isFinite(e.calories)&&e.nutritionComplete!==false?num(e.calories)+' kcal':'칼로리 미입력')+'</small></div>'+(state.role!=='trainer'?'<button class="mini" data-reuse-id="'+esc(e.id)+'">다시 쓰기</button>'+(!e.legacy?'<button class="mini danger" data-delete="'+esc(e.id)+'" aria-label="식사 기록 삭제">×</button>':''):'')+'</div>').join('')+comments.map(([,v])=>commentView(v)).join('')+(state.role==='trainer'&&entries.some(e=>!e.legacy)?commentForm(entries.find(e=>!e.legacy).id,label):'')+'</div></details>':'')+(comments.length?commentView(comments.at(-1)[1]):'')+'</article>';
}
function paintPhotos(){document.querySelectorAll('[data-photo]').forEach(el=>{const src=photoMap[el.dataset.photo];el.innerHTML=src?'<button data-view-photo="'+esc(el.dataset.photo)+'" aria-label="식사 사진 크게 보기"><img class="meal-photo" src="'+src+'" alt="식사 사진" loading="lazy"></button>':mealIcon(el.dataset.mealIcon)})}
function requestPhotos(){
  const ids=mealEntries(feed(),logs(),date).filter(e=>!e.legacy).map(v=>v.id).sort(),key=[who(),date,ids.join(',')].join('|');
  if(key===photoKey){paintPhotos();return}photoKey=key;photoMap={};const request=++photoRequest;
  if(!who()||!ids.length||!actions.photos)return;
  actions.photos(who(),date).then(result=>{if(request!==photoRequest)return;photoMap=result.photos||{};paintPhotos()}).catch(()=>{if(request===photoRequest){photoKey='';$('syncStatus').textContent='사진 연결 대기 · 다시 열면 재시도'}});
}
function draftKey(){return 'tempo-draft:'+(state.user?.uid||'guest')+':meal-slots'}
function drafts(){try{return JSON.parse(localStorage.getItem(draftKey())||'{}')}catch{return {}}}
function storeDraft(remove=false){if(state.role==='trainer')return;const rows=drafts(),key=date+':'+mealType;
 if(remove)delete rows[key];else rows[key]={text:$('foodText').value,calories:$('foodCalories').value};
 try{localStorage.setItem(draftKey(),JSON.stringify(rows))}catch{}
}
function chooseDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value>dayKey())return;date=value;photoKey='';if(state.role==='trainer'){trainerData=null;actions.schedule?.(member,date)}render();pulse()}
async function openMeal(key,item){
  mealType=key;const saved=drafts()[date+':'+key];if(!item&&saved)item={text:saved.text,...(saved.calories!==''?{calories:Number(saved.calories)}:{})};draftPhoto=null;$('mealForm').reset();$('photoPreview').hidden=true;$('photoPreview').innerHTML='';$('composerTitle').textContent=(MEALS.find(v=>v[0]===key)?.[1]||'간식')+' 기록';
  $('foodText').value=item?.text||'';$('foodCalories').value=Number.isFinite(item?.calories)?item.calories:'';$('calorieStatus').textContent='음식과 양을 적거나 칼로리를 직접 입력해 주세요.';
  $('reuseList').innerHTML=recentMeals(ownFeed(),window.Tempo.snapshot().logs).map((e,i)=>'<button type="button" data-recent="'+i+'">'+esc(e.text)+'<small>'+esc(e.date)+' · '+(Number.isFinite(e.calories)?num(e.calories)+' kcal':'칼로리 미입력')+'</small></button>').join('')||'<small>기록한 식단이 여기에 모여요.</small>';
  open('composer');
  if(!catalog)try{const r=await fetch('./food-catalog.json');if(r.ok)catalog=(await r.json()).foods}catch{}
}
async function compressPhoto(file){
  if(!file)return null;if(file.size>20*1024*1024)throw Error('20MB 이하 사진을 선택해 주세요.');
  const url=URL.createObjectURL(file),img=new Image();try{img.src=url;await img.decode();const canvas=document.createElement('canvas');let scale=Math.min(1,1000/Math.max(img.width,img.height)),result;
    for(let attempt=0;attempt<5;attempt++){canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);result=canvas.toDataURL('image/jpeg',.74-attempt*.06);if(result.length<=128000)return result;scale*=.82;}
    throw Error('사진을 줄이지 못했어요. 다른 사진으로 시도해 주세요.');
  }catch(e){throw Error(e.message?.startsWith('사진을')?e.message:'사진을 읽지 못했어요. JPEG·PNG 사진으로 다시 선택해 주세요.')}finally{URL.revokeObjectURL(url)}
}
function openProfile(first=false){
  $('profileForm').dataset.first=String(first);const p=state.profile;$('profileTitle').textContent=first?'시작하기':'내 정보';$('profileName').value=p.name||state.user?.displayName||'';
  for(const key of ['height','startWeight','targetWeight','age','formulaSex','activity'])$('profile-'+key).value=p[key]||'';
  $('bodyFields').hidden=state.role==='trainer';open('profileDialog');
}
export function initUI(){
  showSessionLoading();$('sessionRetry').onclick=()=>location.reload();
  renderEntryChoice();
  $('settingsButton').onclick=()=>entered?open('settings'):window.Tempo.notify('먼저 로그인해 주세요.');
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>close(b.dataset.close));
  document.querySelectorAll('[data-login]').forEach(b=>b.onclick=()=>void chooseEntry(b.dataset.login));
  $('passkeyLogin').onclick=()=>void chooseEntry('trainer','passkey');$('editProfile').onclick=()=>openProfile();
  $('previousDay').onclick=()=>chooseDate(shiftDay(date,-1));$('nextDay').onclick=()=>chooseDate(shiftDay(date,1));$('todayButton').onclick=()=>chooseDate(dayKey());$('recordDate').onchange=e=>chooseDate(e.target.value);
  $('memberSelect').onchange=e=>{member=e.target.value;trainerData=null;photoKey='';actions.schedule?.(member,date);render();pulse()};
  $('saveWeight').onclick=safe(()=>window.Tempo.saveWeight(date,$('fastingWeight').value===''?NaN:Number($('fastingWeight').value)));$('addSnack').onclick=()=>openMeal('snack');
  $('mealList').onclick=safe(async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.sticker){const form=b.closest('form'),current=form.querySelector('[data-sticker][aria-pressed="true"]')?.dataset.sticker,value=current===d.sticker?'':d.sticker;storeComment(form.dataset.comment,'sticker',value);form.querySelectorAll('[data-sticker]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.sticker===value)));form.querySelector('[data-sticker-status]').textContent=STICKERS[value]||'선택';}if(d.meal)openMeal(d.meal);if(d.reuseId){const item=mealEntries(feed(),logs(),date).find(v=>v.id===d.reuseId);if(item)openMeal(item.meal,item)}if(d.delete){await actions.deleteMeal?.(d.delete);photoKey='';render()}if(d.viewPhoto){$('largePhoto').src=photoMap[d.viewPhoto];open('photoDialog')}});
  $('mealList').oninput=e=>{const form=e.target.closest('.comment-form');if(form&&e.target.matches('input'))storeComment(form.dataset.comment,'comment',e.target.value)};
  $('mealList').onsubmit=safe(async e=>{
    e.preventDefault();const form=e.target,id=form.dataset.comment;if(!id||form.dataset.sending)return;
    const input=form.querySelector('input'),text=input.value.trim(),sticker=form.querySelector('[data-sticker][aria-pressed="true"]')?.dataset.sticker;
    if(!text&&!sticker){input.focus();return}
    form.dataset.sending='true';form.querySelector('[type="submit"]').disabled=true;
    try{if(await actions.comment?.({member:form.dataset.member,mealId:id,date:form.dataset.date,text:text||'TEMPO · '+STICKERS[sticker],...(sticker?{sticker}:{})})){
      storeComment(id,'comment','');storeComment(id,'sticker','');input.value='';
      document.querySelectorAll('.comment-form').forEach(f=>{if(f.dataset.comment===id){f.querySelector('input').value='';f.querySelectorAll('[data-sticker]').forEach(b=>b.setAttribute('aria-pressed','false'));f.querySelector('[data-sticker-status]').textContent='선택'}});
      render();
    }}finally{delete form.dataset.sending;form.querySelector('[type="submit"]').disabled=false}
  });
  $('estimate').onclick=e=>{if(e.target.closest('#estimateHelp'))open('calculationDialog');if(e.target.closest('#estimateSetup'))openProfile();const button=e.target.closest('[data-estimate-meal]');if(button&&state.role!=='trainer')void openMeal(button.dataset.estimateMeal)};
  $('reuseList').onclick=e=>{const b=e.target.closest('[data-recent]');if(!b)return;const item=recentMeals(ownFeed(),window.Tempo.snapshot().logs)[Number(b.dataset.recent)];$('foodText').value=item.text;$('foodCalories').value=Number.isFinite(item.calories)?item.calories:'';$('reuseDetails').open=false;};
  $('foodText').addEventListener('input',()=>storeDraft());$('foodCalories').addEventListener('input',()=>storeDraft());
  $('galleryButton').onclick=()=>$('galleryInput').click();$('cameraButton').onclick=()=>$('cameraInput').click();
  for(const id of ['galleryInput','cameraInput'])$(id).onchange=safe(async e=>{const button=$('saveMeal');button.disabled=true;try{draftPhoto=await compressPhoto(e.target.files[0]);if(draftPhoto){$('photoPreview').innerHTML='<img src="'+draftPhoto+'" alt="첨부할 식사 사진"><button type="button" class="mini danger" id="removePhoto">사진 빼기</button>';$('photoPreview').hidden=false;$('removePhoto').onclick=()=>{draftPhoto=null;$('photoPreview').hidden=true}}}finally{button.disabled=false;e.target.value=''}});
  $('calculateCalories').onclick=safe(()=>{if(!catalog)throw Error('음식 정보를 불러오는 중이에요. 잠시 후 다시 눌러 주세요.');const result=parseFood($('foodText').value,[...catalog,...community]);if(!result.complete){$('calorieStatus').textContent='일치하는 음식·양을 찾지 못했어요. kcal를 직접 입력하거나 비워두세요.';return}$('foodCalories').value=result.total;$('calorieStatus').textContent='음식 자료 기준 추정치예요. 실제 양에 맞춰 수정할 수 있어요.'});
  $('skipMeal').onclick=()=>{$('foodText').value='거름';$('foodCalories').value=0;draftPhoto=null;$('photoPreview').hidden=true;};
  $('mealForm').onsubmit=safe(async e=>{e.preventDefault();const text=$('foodText').value.trim(),value=$('foodCalories').value;if(!text)return;const calories=value===''?undefined:Number(value);if(calories!==undefined&&(!Number.isFinite(calories)||calories<0||calories>10000))throw Error('칼로리를 확인해 주세요.');const data={date,meal:mealType,text,nutritionComplete:calories!==undefined,nutritionMethod:'manual',...(calories!==undefined?{calories}:{}),...(draftPhoto?{photo:draftPhoto}:{})};if(await actions.meal?.(data)){storeDraft(true);close('composer');draftPhoto=null;$('mealForm').reset();}});
  $('profileForm').onsubmit=safe(async e=>{e.preventDefault();const data={name:$('profileName').value,calendarName:state.profile.calendarName||'식사 기록',nutritionMode:'manual'};if(state.role!=='trainer')for(const key of ['height','startWeight','targetWeight','age','formulaSex','activity']){const v=$('profile-'+key).value;if(v||!['formulaSex','activity'].includes(key))data[key]=v;}if(await actions.profile?.(data,state.role,$('profileForm').dataset.first==='true'))close('profileDialog')});
  $('enablePush').onclick=()=>actions.enablePush?.();$('disablePush').onclick=()=>actions.disablePush?.();$('testPush').onclick=()=>actions.testPush?.();
  $('saveReminders').onclick=()=>actions.reminders?.($('routineReminders').checked,Object.fromEntries(MEALS.map(([key])=>[key,$('time-'+key).value])));
  $('createInvite').onclick=()=>actions.invite?.();$('cancelInvite').onclick=()=>actions.cancelInvite?.();$('copyInvite').onclick=safe(async()=>{await navigator.clipboard.writeText($('inviteCode').textContent);window.Tempo.notify('초대 코드 복사 완료')});
  $('connectButton').onclick=()=>actions.connect?.($('inviteInput').value);$('connections').onclick=e=>{const b=e.target.closest('[data-revoke]');if(b)actions.revoke?.(b.dataset.revoke)};
  $('logout').onclick=()=>actions.logout?.();$('registerKey').onclick=()=>actions.register?.();$('keyList').onclick=e=>{const b=e.target.closest('[data-remove-key]');if(b)actions.removeKey?.(b.dataset.removeKey)};
  $('pendingList').onclick=e=>{const b=e.target.closest('button');if(b?.dataset.retry)actions.retry?.(b.dataset.retry);if(b?.dataset.discard)actions.discard?.(b.dataset.discard)};
  $('backupButton').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({...window.Tempo.snapshot(),feed:ownFeed()})],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='tempo-'+dayKey()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)};
  $('syncRetry').onclick=()=>{window.TempoCloud?.retry();photoKey='';render()};
  $('importButton').onclick=()=>window.TempoCloud?.importLocal();$('updateButton').onclick=()=>window.TempoUpdate?.check(true);
  $('markRead').onclick=()=>actions.read?.(Object.entries(feed()).filter(([id,v])=>!state.seen[id]&&v.date===date&&v.kind===(state.role==='trainer'?'meal':'comment')).map(([id])=>id));
  window.addEventListener('tempo-data',render);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){photoKey='';render()}});navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='tempo-notification')openNotification()});
  remindersState(true,DEFAULT_TIMES);render();
}
