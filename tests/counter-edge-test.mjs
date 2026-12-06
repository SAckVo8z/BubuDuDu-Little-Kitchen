import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';

const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const base='http://127.0.0.1:8787/';
const pages=[],records=[];
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 for(const width of [844,736]){
  const p=await browser.newPage({viewport:{width,height:width===844?390:414},hasTouch:true,isMobile:true});pages.push(p);
  await p.addInitScript(()=>{const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);window.play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.roomState=m.state;if(m.error)window.lastError=m.error;});}};});
 }
 const [a,b]=pages;
 await a.goto(base);await a.locator('#create').tap();await a.locator('#room').waitFor();await b.goto(a.url());await b.locator('#join button').tap();await a.locator('#shift').tap();
 const send=(p,type,data={})=>p.evaluate(m=>play.send(JSON.stringify(m)),{...data,type});
 async function go(p,i,x,y){await send(p,'move',{x,y});await p.waitForFunction(([i,x,y])=>roomState.positions[i].x===x&&roomState.positions[i].y===y,[i,x,y],{timeout:6000});await pause(400);}
 async function shot(path){await a.waitForTimeout(500);await a.screenshot({path});const anchor=await a.locator('.floor').evaluate(f=>f.projectCell(7,3));return anchor;}
 const turned=(p,dx,dy)=>send(p,'turn',{dx,dy});
  for(const [station,x,y] of [['board',7,3],['butcher',8,3]]){
   for(const side of [-1,1]){
    const i=side<0?0:1,p=pages[i];await go(p,i,x,y+side);await turned(p,0,-side);
    await p.waitForFunction(st=>document.querySelector('[data-input=action]').dataset.target===st,station);
    const drive=setInterval(()=>send(p,'stick',{x:0,y:-side}).catch(()=>{}),85);
    try{await pause(400);await p.locator('[data-input=dash]').tap();await pause(230);}finally{clearInterval(drive);await send(p,'stick',{x:0,y:0});}
    await pause(300);
    const snapshots=await Promise.all(pages.map(q=>q.evaluate(i=>({p:roomState.positions[i],foot:document.querySelector('canvas').dataset.chefPositions.split('|')[i].split(',').map(Number)}),i)));
    for(const {p:pos,foot} of snapshots){const z=pos.wy??pos.y;assert(side*(z-y)>=.919);assert(Math.abs(z-foot[1])<.012);assert(Math.abs((pos.wx??pos.x)*1.72-foot[0])<.012);}
    records.push({station,side,snapshots});
    if(station==='butcher'&&side>0){await p.locator('[data-input=action]').tap();await a.waitForFunction(()=>roomState.hands[1]==='raw-meat');}
   }
  }
  await go(a,0,6,3);await turned(a,1,0);
  await send(a,'dash');await pause(350);
  const anchor=await shot('test-output/overlap-after.png');await writeFile('test-output/overlap-after-anchor.json',JSON.stringify(anchor));
  assert.equal((await a.evaluate(()=>roomState.positions[0].x)),6);
  await go(a,0,5,4);await a.locator('#shop-sign').tap();await a.locator('#shift').tap();
  await send(a,'relocate',{key:'board',x:6,y:3,revision:0});
  await b.waitForFunction(()=>roomState.layout.board?.x===6);
  await a.locator('#shift').tap();await go(a,0,7,3);await turned(a,-1,0);await send(a,'dash');await pause(400);
  assert.equal(await a.evaluate(()=>roomState.positions[0].x),7);
  await send(a,'step',{dx:-1,dy:0});await pause(200);
  assert.equal(await b.evaluate(()=>roomState.positions[0].x),7);
  await turned(a,1,0);await a.locator('[data-input=action]').tap();await b.waitForFunction(()=>roomState.hands[0]==='raw-meat');
  await b.reload();await b.locator('#game').waitFor();await b.waitForFunction(()=>roomState.layout.board.x===6&&roomState.hands[0]==='raw-meat');
  await writeFile('test-output/counter-edge-results.json',JSON.stringify(records,null,2));console.log('PASS',records.map(r=>[r.station,r.side,r.snapshots[0].p.wy]),'relocation, exposed former cell, pickup, reconnect, peer agreement');
}finally{await browser.close();}
