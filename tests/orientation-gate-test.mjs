import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const out=[];
 page.on('websocket',ws=>ws.on('framesent',({payload})=>out.push(JSON.parse(payload))));
 await page.route('**/game.js',async route=>{
  const r=await route.fetch(),source=await r.text(),needle='connect();\n\nfunction react';
  assert(source.includes(needle));
  await route.fulfill({response:r,body:source.replace(needle,'connect();window.__orientationSend=send;\n\nfunction react')});
 });
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:8807/');
 const prompt=page.locator('#rotate-prompt');
 await prompt.waitFor();assert.match(await prompt.innerText(),/Rotate to landscape/);
 assert(await page.locator('main').evaluate(e=>e.inert));
 await page.waitForFunction(()=>typeof window.__orientationSend==='function');
 await page.evaluate(()=>window.__orientationSend('create',{mode:'solo'}));
 assert(!out.some(m=>m.type==='create'));
 await page.setViewportSize({width:844,height:390});await prompt.waitFor({state:'hidden'});
 assert(!(await page.locator('main').evaluate(e=>e.inert)));
 await page.locator('#solo').tap();await page.locator('#shift').tap();await page.locator('#management').waitFor({state:'hidden'});
 const room=await page.locator('#room').textContent();
 await page.setViewportSize({width:390,height:844});await prompt.waitFor();
 await page.evaluate(()=>{window.__orientationSend('step',{dx:1,dy:0});window.__orientationSend('action',{verb:'takeRaw',target:'pantry'});});
 assert(!out.some(m=>m.type==='step'||m.type==='action'));
 await page.setViewportSize({width:844,height:390});await prompt.waitFor({state:'hidden'});
 assert.equal(await page.locator('#room').textContent(),room);
 await page.keyboard.press('ArrowRight');
 await page.waitForFunction(()=>!document.querySelector('main').inert);
 assert(out.some(m=>m.type==='step'),'movement resumes without leaving room');
 console.log('PASS: portrait prompts on entry and in-game, blocks lobby/gameplay actions, rotation resumes the same room.');
}finally{await browser.close();}
