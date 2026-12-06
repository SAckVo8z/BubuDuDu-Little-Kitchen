import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

export async function instrument(page){
 await page.route('**/world3d.js',async route=>{
  const response=await route.fetch(),source=await response.text(),marker='renderer.render(scene,camera);';assert(source.includes(marker));
  const body=source.replace(marker,marker+`
   window.stationReview??={history:[],last:{}};
   const qa=window.stationReview;
   qa.at={};
   for(const [key,v] of stations3D){
    const phase=v.model.userData.stationPhase;
    const j=state.jobs?.[key],actor=j?.actor!=null?actors[j.actor]:null;
    const snap={phase,food:v.contents.filter(m=>m.visible).length,fill:v.drink.filter(m=>m.visible).length,
     water:v.water.filter(m=>m.visible).length,cup:v.glass.filter(m=>m.visible).length,load:v.fresh.visible,effects:v.effects.visible,
     actor:actor?.character||null,hand:actor?.nodes?.[3]?.rotation.x||0,upper:actor?.nodes?.[3]?.position.y||0,stageActor:j?.actor,
     installed:v.model.getWorldPosition(new T.Vector3()).toArray()};
    qa.at[key]=snap;const token=[phase,j?.actor].join('/');
    if(qa.last[key]!==token){qa.history.push({key,...snap});qa.last[key]=token;}
   }
   qa.target=targetMark.visible?targetMark.userData.target:null;qa.progress=progressRing.visible;qa.arc=progressRing.geometry.drawRange.count;qa.scale=targetMark.scale.x;
   qa.texture=(enabled)=>{for(const mat of mats.values()){if(mat.map)mat.userData.qaMap=mat.map;if(mat.userData.qaMap){mat.map=enabled?mat.userData.qaMap:null;mat.needsUpdate=true;}}};
  `);
  await route.fulfill({response,body});
 });
}
export async function captureStation(page,key,phase,tag,label=phase){
 await page.waitForFunction(([k,s])=>window.stationReview?.at[k]?.phase===s,[key,phase],{timeout:3500});
 const state=await page.evaluate(k=>window.stationReview.at[k],key);
 if(phase==='empty')assert(!state.food&&!state.cup&&!state.water&&!state.effects);
 if(phase==='working'){assert(state.load&&state.effects&&state.actor&&Math.abs(state.hand)>.5);if(key==='sink')assert(state.water>0);if(key==='soda')assert(state.cup>0);}
 if(phase==='ready'){assert(!state.effects);if(key==='rice')assert(state.food>0);if(key==='soda')assert(state.cup>0&&state.fill>0);}
 const clip=await page.locator('.floor').evaluate((floor,at)=>{
  const [px,py]=floor.projectCell(at[0]/1.72,at[2]);const w=195,h=122;
  return {x:Math.min(innerWidth-w,Math.max(0,px-w/2)),y:Math.min(innerHeight-h,Math.max(0,py-h*.70)),width:w,height:h};
 },state.installed);
 await page.screenshot({path:'test-output/station-'+tag+'-'+key+'-'+label+'.png',clip});
 if(phase==='working'){await page.waitForFunction(()=>stationReview.progress&&stationReview.arc>=60,null,{timeout:800});await page.screenshot({path:'test-output/station-'+tag+'-'+key+'-full.png'});}
}
export async function checkStations(players,tag){
 for(const d of players){
  const history=await d.p.evaluate(()=>window.stationReview.history);
  for(const k of ['rice','soda','sink']){
   const samples=history.filter(h=>h.key===k).map(h=>h.phase);
   assert(samples.includes('loaded')&&samples.includes('working')&&samples.at(-1)==='empty',k+': '+samples);
   if(k!=='sink')assert(samples.includes('ready'));
  }
  await writeFile('test-output/station-trace-'+tag+'-'+d.seat+'.json',JSON.stringify(history,null,2));
 }
}
export async function compareSurfaces(p,tag){
 for(const enabled of [false,true]){
  await p.evaluate(enabled=>window.stationReview.texture(enabled),enabled);
  await p.waitForTimeout(200);await p.screenshot({path:'test-output/restaurant-'+tag+'-'+(enabled?'textured':'plain')+'.png'});
 }
}

