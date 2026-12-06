import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import assert from 'node:assert/strict';
import {instrument,captureStation,checkStations,compareSurfaces} from './station-review.mjs';
import {inspectCarry,checkCarry} from './carry-review.mjs';
const liftReview=!!process.env.LIFT_REVIEW;
const review=!!process.env.STATION_REVIEW;
let finishFilm,encoding;
import {chromium} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
import {pathTo,objects} from '../public/map.js';
const mode=process.argv[2]||'coop',first=process.argv[3]||'dudu',tag=process.argv[4]||'current';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const url=process.env.GAME_URL||'http://127.0.0.1:8787/',players=[],events=[];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const log=(...line)=>{events.push([Date.now(),...line]);console.log(...line);};
try{
 async function open(seat){
  const p=await browser.newPage({viewport:{width:seat||process.env.NARROW?736:844,height:seat||process.env.NARROW?414:390},hasTouch:true,isMobile:true});p.setDefaultTimeout(5500);
  const d={p,seat};players.push(d);
  p.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)d.s=m.state;if(m.error)d.err=m.error;}));
  if(liftReview)await inspectCarry(p);else if(review)await instrument(p);
  await p.goto(seat?players[0].p.url():url);
  if(!seat){await p.locator('label:has([value="'+first+'"])').tap();await p.locator(mode==='solo'?'#solo':'#create').tap();}
  else{const expected=first==='bubu'?'dudu':'bubu';await p.waitForFunction(a=>document.querySelector('input[value='+a+']').disabled,first);await p.locator('label:has([value="'+expected+'"])').tap();await p.locator('#join button').tap();}
  await p.locator('#game').waitFor();d.cdp=await p.context().newCDPSession(p);
  return d;
 }
 const a=await open(0),b=mode==='solo'?a:await open(1);await a.p.locator('#shift').tap();
 async function until(fn,msg,timeout=7000){const start=Date.now();while(!fn()){if(Date.now()-start>timeout)throw Error(msg+' '+JSON.stringify({p:players.map(d=>d.s.positions[d.seat]),hands:a.s.hands,guest:a.s.guests,err:players.map(d=>d.err)}));await wait(18);}}
 await until(()=>players.every(d=>d.s.phase==='open'),'Open');const began=Date.now();
 for(const d of players){const r=await d.p.locator('#stick').boundingBox();d.cx=r.x+r.width/2;d.cy=r.y+r.height/2;d.radius=r.width*.30;}
 const touch=(d,type,dx=0,dy=0)=>d.cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x:d.cx+dx,y:d.cy+dy}]});
 function pos(d){const p=d.s.positions[d.seat];return [p.wx??p.x,p.wy??p.y];}
 async function go(d,x,y){
  const path=pathTo(d.s.positions[d.seat],{x,y},d.s,d.s.positions[1-d.seat]);if(!path)throw Error('No route '+x+','+y);
  const cells=[{x:d.s.positions[d.seat].x,y:d.s.positions[d.seat].y},...path];
  await touch(d,'touchStart');try{
   for(let i=0;i<cells.length;i++){
    const c=cells[i],next=cells[i+1],prev=cells[i-1];
    if(prev&&next&&next.x-prev.x===2*(c.x-prev.x)&&next.y-prev.y===2*(c.y-prev.y))continue;
    const start=Date.now();
    for(;;){
     const [px,py]=pos(d),dx=(c.x-px)*1.72,dz=c.y-py,len=Math.hypot(dx,dz);
     if(len<.066)break;
     if(Date.now()-start>10500)throw Error('Stick blocked '+JSON.stringify({goal:c,foot:[px,py],others:d.s.positions}));
     const speed=Math.max(.19,Math.min(1,len*1.65)),travel=(.15+.85*speed)*d.radius;
     await touch(d,'touchMove',dx/len*travel,dz/len*travel);await wait(22);
    }
   }
  }finally{await touch(d,'touchEnd');}await wait(60);
 }
 async function face(d,dx,dy){await touch(d,'touchStart',dx*8,dy*8);await wait(75);await touch(d,'touchEnd');}
 async function work(d,key,desired){
  const station=objects(d.s)[key],p=d.s.positions[d.seat],peer=d.s.positions[1-d.seat];
  const choices=[[0,1],[-1,0],[1,0],[0,-1]].map(([dx,dy])=>({x:station.x+dx,y:station.y+dy,dx:-dx,dy:-dy})).map(v=>({...v,path:pathTo(p,v,d.s,peer)})).filter(v=>v.path).sort((v,w)=>v.path.length-w.path.length);
  const q=choices[0];await go(d,q.x,q.y);await face(d,q.dx,q.dy);await press(d,key,desired);
 }
 async function press(d,key,pred){
  await d.p.waitForFunction(k=>document.querySelector('[data-input=action]').dataset.target===k,key,{timeout:2500});
  const button=d.p.locator('[data-input=action]'),caption=await button.innerText();
  const staged=review&&['rice','soda','sink'].includes(key)&&['rice','soda','sink'].includes(await button.getAttribute('data-verb'));
  const verb=await button.getAttribute('data-verb');
  if(staged){await captureStation(d.p,key,'empty',tag);if(!(await d.p.locator('#order-card').isHidden()))await d.p.locator('#order-card').tap();}
  if(process.env.LIFT_VIDEO&&verb==='chop')finishFilm=await (await import('./capture-lift.mjs')).captureFilm(d.p);
  await button.tap();
  if(liftReview){
   async function moment(predicate,name){
    await d.p.waitForFunction(predicate,null,{timeout:3200,polling:'raf'});
    await d.p.screenshot({path:'test-output/lift-'+tag+'-'+name+'.png'});
   }
   if(verb==='rice'){await moment(()=>liftAction.pour,'pour');await moment(()=>liftAction.pan==='working','cook');await moment(()=>liftAction.pan==='ready','ready');}
   if(verb==='plate')await moment(()=>liftAction.ladle,'scoop');
   if(key==='board'&&verb==='chop')await moment(()=>liftAction.chop,'chop');
   if(key==='guest-1'&&caption.includes('เสิร์ฟ')){
    await moment(()=>liftAction.meal&&liftAction.eat,'eat');
    for(const player of players)await player.p.waitForFunction(()=>liftAction.meal);
    if(finishFilm){await wait(700);encoding=finishFilm();}
   }
  }
  if(staged){
   await captureStation(d.p,key,'loaded',tag);await captureStation(d.p,key,'working',tag);
   await captureStation(d.p,key,key==='sink'?'empty':'ready',tag,key==='sink'?'washed':'ready');
  }
  if(pred)await until(()=>pred(d.s),'Action '+key+' '+caption);
  if(review&&['plate','takeDrink'].includes(verb))await captureStation(d.p,key,'empty',tag,'collected');
  if(liftReview){
   const item=d.s.hands[d.seat];await checkCarry(players,d.seat,item,tag,!!item);
   if(key==='rice'&&item==='plated-rice')await d.p.screenshot({path:'test-output/lift-'+tag+'-full.png'});
   if(key==='guest-1'&&d.s.guests[0]?.phase==='bill')await d.p.screenshot({path:'test-output/lift-'+tag+'-served.png'});
  }
  log(d.seat,caption.replace(/\s+/g,' '));
 }
 const chef=async()=>{
  await work(a,'pantry',s=>s.hands[0]==='raw-veg');await work(a,'board',s=>s.board.item==='raw-veg');
  await press(a,'board',s=>s.board.readyAt>0);
  await a.p.screenshot({path:'test-output/touch-chop-'+tag+'.png'});await until(()=>a.s.board.item==='prep-veg','Chop');
  await press(a,'board',s=>s.hands[0]==='prep-veg');await work(a,'scoop',s=>s.portions===1);
  await work(a,'rice',s=>s.rice===1);await work(a,'soda',s=>s.soda===1);if(a!==b)await go(a,5,3);
 };
 const seatGuest=async()=>{
  await until(()=>b.s.guests.some(g=>g.phase==='waiting'),'Guest queued');
  await go(b,4,7);await face(b,0,1);await press(b,'guest-1',s=>s.guests[0].phase==='following');
  await go(b,1,8);await until(()=>b.s.guests[0].phase==='ordered','Guest seated');
 };
 if(mode==='solo'){await seatGuest();await chef();}else await Promise.all([chef(),seatGuest()]);
 await work(b,'rack',s=>s.hands[b.seat]==='plate');await work(b,'rice',s=>s.hands[b.seat]==='plated-rice');await work(b,'soda',s=>s.hands[b.seat]==='meal-rice');
 const inMotion=liftReview?b.p.waitForFunction(i=>window.liftViews[i]?.walking&&Math.abs(Math.sin(window.liftViews[i].yaw))>.85,b.seat).then(async()=>{
  const snap=await b.p.evaluate(i=>window.liftViews[i],b.seat);
  assert.equal(snap.item,'meal-rice');assert(snap.posed&&snap.drawn>0);
  await b.p.screenshot({path:'test-output/lift-'+tag+'-moving.png'});
 }):Promise.resolve();
 await Promise.all([go(b,1,8),inMotion]);await face(b,0,-1);await press(b,'guest-1',s=>s.guests[0].phase==='bill');
 for(const d of players)await d.p.locator('#order-card').waitFor({state:'hidden'});
 await press(b,'guest-1',s=>s.sales===29);await press(b,'table-0',s=>s.hands[b.seat]==='dirty');
 await work(b,'sink',s=>s.plates===6);
 if(liftReview){
  const histories=await Promise.all(players.map(d=>d.p.evaluate(()=>window.liftTravel)));
  for(const item of ['raw-veg','prep-veg','plate','plated-rice','meal-rice','dirty']){
   assert(histories.some(h=>h[item]?.walking)&&histories.some(h=>h[item]?.stopped),'missing moving/still '+item);
  }
 }
 if(review){await checkStations(players,tag);await compareSurfaces(a.p,tag);}
 await a.p.screenshot({path:'test-output/touch-shift-'+mode+'-'+tag+'.png'});
 await a.p.locator('#shop-sign').tap();await a.p.locator('#shift').tap();await until(()=>a.s.phase==='closed','Close');
 assert.equal(a.s.served,1);assert.equal(a.s.cash,185);assert.equal(a.s.characters[0],first);
 await a.p.reload();await a.p.locator('#game').waitFor();await until(()=>a.s.characters[0]===first,'Reconnect');
 const summary={mode,first,characters:a.s.characters,seconds:(Date.now()-began)/1000,served:a.s.served,sales:a.s.sales,cash:a.s.cash,lost:a.s.lost,events};
 await a.p.locator('#slots button').nth(2).tap();await a.p.locator('#rotate-piece').tap();
 await a.p.locator('#cancel-place').tap();assert.equal(a.s.cash,185);
 await a.p.locator('#slots button').nth(2).tap();await a.p.locator('#rotate-piece').tap();
 await a.p.locator('#apply-place').tap();await until(()=>players.every(d=>d.s.slots[2]==='table'&&d.s.cash===145),'Buy third table');
 assert.equal(a.s.rotations.plot2,1);await a.p.locator('#shift').tap();await until(()=>a.s.phase==='open','Next shift');
 await until(()=>b.s.guests[0]?.phase==='waiting','Next guest');await go(b,4,7);await face(b,0,1);
 await press(b,'guest-1',s=>s.guests[0].phase==='following');await go(b,4,8);await go(b,9,8);await face(b,0,-1);
 await until(()=>players.every(d=>d.s.guests[0]?.phase==='ordered'&&d.s.guests[0]?.table===2),'Seat at purchased table');
 await b.p.screenshot({path:'test-output/third-table-'+mode+'-'+tag+'.png'});summary.purchasedTable='plot2, 9/7, 90 degrees';
 await writeFile('test-output/touch-shift-'+mode+'-'+tag+'.json',JSON.stringify(summary,null,2));log('PASS',JSON.stringify({...summary,events:events.length}));
 await encoding;
}finally{await browser.close();}
