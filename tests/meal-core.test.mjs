import test from 'node:test';
import assert from 'node:assert/strict';
import {dayNutrition,recentMeals,energyMissing,energyEstimate,weeklyEstimate,latestWeight,weightProgress,shiftDay} from '../meal-core.mjs';
const date='2026-12-09',profile={age:30,height:175,startWeight:82,formulaSex:'male',activity:'light'};
const meal=(meal,calories,extra={})=>({kind:'meal',meal,date,text:meal,calories,nutritionComplete:true,...extra});
test('missing meals or unknown calories never become a zero-calorie completed day',()=>{
 const feed={a:meal('breakfast',300),b:meal('lunch',600)};
 assert.equal(dayNutrition(feed,{},date).complete,false);assert.equal(weeklyEstimate(profile,{},feed,date).days,0);
 feed.c=meal('dinner',undefined);assert.equal(dayNutrition(feed,{},date).unknown,1);assert.equal(dayNutrition(feed,{},date).complete,false);
 feed.c=meal('dinner',0,{text:'거름'});assert.equal(dayNutrition(feed,{},date).complete,true);
 feed.s=meal('snack',200);assert.equal(dayNutrition(feed,{},date).total,1100);
});
test('legacy food entries remain reusable and do not double count identical migrated entries',()=>{
 const feed={a:meal('lunch',600,{text:'현미밥'})},logs={[date]:{lunch:'현미밥',breakfast:'바나나'},'2026-12-08':{lunch:'현미밥'}};
 assert.equal(dayNutrition(feed,logs,date).entries.length,2);assert.equal(recentMeals(feed,logs).length,2);assert.equal(recentMeals(feed,logs).find(v=>v.text==='현미밥').calories,600);
});
test('BMR requires adult age, sex and activity; current fasting weight takes precedence',()=>{
 assert.equal(energyEstimate({...profile,age:undefined},82),null);assert.equal(energyEstimate({...profile,formulaSex:''},82),null);assert.equal(energyEstimate({...profile,age:16},82),null);
 assert.deepEqual(energyEstimate(profile,82),{bmr:1769,expenditure:2432});
 assert.equal(latestWeight(profile,{[date]:{weight:81.6,weeklyWeight:90}},date),81.6);
});
test('weekly projection uses only complete days in the last week, includes snacks and flags extreme totals',()=>{
 const feed={a:meal('breakfast',400),b:meal('lunch',700),c:meal('dinner',600),d:meal('snack',200),old:meal('dinner',9000,{date:shiftDay(date,-9)})};
 const estimate=weeklyEstimate(profile,{},feed,date);assert.equal(estimate.days,1);assert.equal(estimate.intake,1900);assert.equal(estimate.review,false);assert.ok(estimate.kg<0&&estimate.kg>-.6);
 feed.c.calories=0;feed.b.calories=0;feed.d.calories=0;assert.equal(weeklyEstimate(profile,{},feed,date).review,true);
});

test('goal gauge uses starting to target weight, handles gain, clamps and zero-distance goals',()=>{
 assert.equal(weightProgress({startWeight:90,targetWeight:70},80),50);
 assert.equal(weightProgress({startWeight:60,targetWeight:70},65),50);
 assert.equal(weightProgress({startWeight:90,targetWeight:70},95),0);
 assert.equal(weightProgress({startWeight:90,targetWeight:70},69),100);
 assert.equal(weightProgress({startWeight:70,targetWeight:70},70),100);
 assert.equal(weightProgress({startWeight:90},80),null);
});


test('weekly estimate identifies missing profile inputs and meals instead of guessing zero intake',()=>{
 assert.deepEqual(energyMissing({height:175},82),['만 나이(19–78세)','계산 기준 성별','활동량']);
 assert.deepEqual(energyMissing(profile,82),[]);
 assert.equal(energyEstimate({...profile,activity:'toString'},82),null);
 const feed={a:meal('lunch',600)};
 assert.deepEqual(dayNutrition(feed,{},date).missingMeals,['breakfast','dinner']);
 assert.equal(weeklyEstimate(profile,{},feed,date).days,0);
 feed.b=meal('breakfast',0,{text:'거름'});feed.c=meal('dinner',0,{text:'거름'});
 assert.equal(weeklyEstimate(profile,{},feed,date).days,1);
 assert.deepEqual(dayNutrition(feed,{},date).missingMeals,[]);
});

test('large calorie differences keep the calculated value with a review flag, and complete previous days still count',()=>{
 const feed={a:meal('breakfast',200),b:meal('lunch',400),c:meal('dinner',400)};
 const result=weeklyEstimate(profile,{},feed,date);
 assert.equal(result.days,1);assert.equal(result.review,true);assert.ok(result.kg < -1);
 assert.ok(Number.isFinite(result.kg));
 assert.equal(weeklyEstimate(profile,{},feed,shiftDay(date,1)).kg,result.kg);
 assert.equal(weeklyEstimate(profile,{},feed,shiftDay(date,7)).days,0);
});
