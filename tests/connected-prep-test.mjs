import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage({viewport:{width:1060,height:500},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.on('websocket',ws=>ws.on('framereceived',({payload})=>{if(JSON.parse(payload).error)errors.push(JSON.parse(payload).error);}));
 await page.addInitScript(()=>{const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play'))window.play=this;}};});
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:8803/');
 await page.locator('#solo').tap();
 const canvas=page.locator('#kitchen-3d');
 await page.waitForFunction(()=>document.querySelector('canvas')?.dataset.fixtures?.includes('table-two-seat'));
 const links=()=>canvas.evaluate(c=>JSON.parse(c.dataset.counterLinks));
 const cameras=await page.locator('.floor').evaluate(el=>[el.projectCell(7,3),el.projectCell(10,3)]);
 assert.equal(cameras[0][1],cameras[1][1],'camera is back at its original straight-on orientation');
 assert((await links()).prepTable.includes('w'));
 assert((await links()).potatoes.includes('e'));
 assert((await links()).prepTable3.includes('w'));
 assert((await links()).riceSupply.includes('e'));
 assert.equal((await links()).prepTable2,'','empty walkable spaces are not filled with counters');
 await page.locator('#back-to-floor').tap();
 mkdirSync('test-output',{recursive:true});
 await page.screenshot({path:'test-output/connected-prep-counter.png'});
 await page.evaluate(()=>window.play.send(JSON.stringify({type:'relocate',key:'prepTable',x:11,y:6,rotation:0,revision:0})));
 await page.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.counterLinks).prepTable==='');
 assert(!(await links()).potatoes.includes('e'));
 assert.deepEqual(errors,[]);
 console.log('PASS: original camera, counters join at both adjacent prep stations, aisle stays open, links recompute on relocation.');
}finally{await browser.close();}
