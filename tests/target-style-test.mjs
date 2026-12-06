import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const version=process.argv[2]||'after';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 for(const width of [736,844]){
  const p=await browser.newPage({viewport:{width,height:width===736?414:390},hasTouch:true,isMobile:true});
  await p.addInitScript(()=>{window.WebSocket=class extends WebSocket{constructor(...args){super(...args);window.command=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.s=m.state;});}};});
  await p.goto('http://127.0.0.1:8787/');await p.locator('#solo').tap();await p.locator('#shift').tap();
  for(const [k,x,y] of [['rack',2,2],['pantry',9,4],['board',7,4]]){
   const send=m=>p.evaluate(m=>command.send(JSON.stringify(m)),m);
   await send({type:'move',x,y});await p.waitForFunction(([x,y])=>s.positions[0].x===x&&s.positions[0].y===y,[x,y]);
   await send({type:'turn',dy:-1,dx:0});await p.waitForFunction(k=>document.querySelector('[data-input=action]').dataset.target===k,k);
   await p.waitForTimeout(650);
   const b=p.locator('.spot[data-act='+k+']');const bounds=await b.boundingBox();const pos=await p.evaluate(()=>[innerWidth,innerHeight]);
   const clip={width:180,height:126,x:Math.max(0,Math.min(pos[0]-180,Math.round(bounds.x+bounds.width/2-90))),y:Math.max(0,Math.round(bounds.y+bounds.height/2-44))};
   await p.screenshot({path:'test-output/target-'+version+'-'+width+'-'+k+'.png',clip});
   if(k==='rack')await p.screenshot({path:'test-output/target-full-'+version+'-'+width+'.png'});
   if(version==='after'){assert.equal(await b.evaluate(el=>getComputedStyle(el,'::after').visibility),'hidden');assert.equal(await p.locator('[data-input=action]').getAttribute('data-target'),k);}
   await send({type:'turn',dy:1,dx:0});await p.waitForFunction(k=>document.querySelector('[data-input=action]').dataset.target!==k,k);
  }
  await p.close();
 }
 console.log('PASS',version,'rack/crates/board selection and turn away, actual gameplay at 736 and 844.');
}finally{await browser.close();}

