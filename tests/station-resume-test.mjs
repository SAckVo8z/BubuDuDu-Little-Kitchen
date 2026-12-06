import {chromium} from 'playwright-core';
import {instrument} from './station-review.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const pages=await Promise.all([844,736].map(w=>browser.newPage({viewport:{width:w,height:w===844?390:414},isMobile:true,hasTouch:true})));
 const [a,b]=pages;
 for(const p of pages){await instrument(p);await p.addInitScript(()=>{window.WebSocket=class extends WebSocket{constructor(...args){super(...args);this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.received=m.state;});}};});}
 await a.goto('http://127.0.0.1:8787');await a.locator('#create').tap();await a.locator('#game').waitFor();await b.goto(a.url());await b.locator('#join button').tap();await a.locator('#shift').tap();
 const same=async(stage,owner)=>{for(const p of pages)await p.waitForFunction(([s,i])=>window.stationReview?.at?.soda?.phase===s&&(s==='ready'||window.received.jobs.soda?.actor===i),[stage,owner],{timeout:5000});};
 await a.locator('.spot[data-act=soda]').tap();await same('working',0);
 await a.keyboard.press('Shift+ArrowDown');await same('loaded',null);
 assert(await a.evaluate(()=>!stationReview.at.soda.effects&&!stationReview.progress&&stationReview.target!=='soda'));
 await a.keyboard.press('Shift+ArrowUp');await a.locator('[data-input=action]').tap();await same('working',0);
 await a.reload();await a.locator('#game').waitFor();await same('loaded',null);
 await a.emulateMedia({reducedMotion:'reduce'});await a.waitForTimeout(100);
 assert.equal(await a.evaluate(()=>stationReview.scale),1);
 await a.locator('[data-input=action]').tap();await same('working',0);
 assert.equal(await a.evaluate(()=>stationReview.arc),384);await same('ready',null);
 for(const p of pages)assert(await p.evaluate(()=>!stationReview.at.soda.effects&&received.soda===1&&received.cash===197));
 await a.locator('[data-input=action]').tap();for(const p of pages)await p.waitForFunction(()=>stationReview.at.soda.phase==='empty'&&received.hands[0]==='soda'&&!stationReview.progress);
 await a.locator('.spot[data-act=serve]').tap();await a.waitForFunction(()=>received.tray==='soda');await b.locator('.spot[data-act=serve]').tap();await b.waitForFunction(()=>received.hands[1]==='soda');
 console.log('PASS: turn away pauses, reconnect retains cup, both clients agree on resume/ready, single charge, reduced-motion static rings, pickup clears the machine, peer takes soda from pass.');
}finally{await browser.close();}

