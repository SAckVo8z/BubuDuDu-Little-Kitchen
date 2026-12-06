import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {dishes,orderParts} from '../public/menu.js';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const pages=await Promise.all([844,736].map(w=>browser.newPage({viewport:{width:w,height:w===844?390:414},isMobile:true,hasTouch:true})));
 const [a,b]=pages,errors=[];
 for(const p of pages){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  await p.addInitScript(()=>{window.WebSocket=class extends WebSocket{constructor(...args){super(...args);window.conn=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.s=m.state;});}};});}
 await a.goto('http://127.0.0.1:8787/');await a.locator('#create').tap();await a.locator('#game').waitFor();await b.goto(a.url());await b.locator('#join button').tap();
 const send=(p,type,data={})=>p.evaluate(m=>conn.send(JSON.stringify(m)),{type,...data});
 for(const kind of ['burger','pizza','fries']){await a.locator('[data-machine='+kind+']').tap();await a.locator('#apply-place').tap();await b.waitForFunction(k=>s.machines.includes(k),kind);}
 await a.locator('#shift').tap();
 const go=async(x,y)=>{await send(b,'move',{x,y});await b.waitForFunction(([x,y])=>s.positions[1].x===x&&s.positions[1].y===y,[x,y]);};
 for(let id=1;id<=4;id++){
  await b.waitForFunction(i=>s.guests.some(g=>g.id===i&&g.phase==='waiting'),id);await go(4,7);await send(b,'turn',{dx:0,dy:1});await b.locator('[data-input=action]').tap();
  await b.waitForFunction(i=>s.guests.find(g=>g.id===i)?.phase==='following',id);
  const table=await b.evaluate(i=>s.guests.find(g=>g.id===i).table,id);await go(table===0?2:5,7);
  await b.waitForFunction(i=>s.guests.find(g=>g.id===i)?.phase==='ordered',id);
  const dish=await b.evaluate(i=>s.guests.find(g=>g.id===i).dish,id);assert.equal(dish,Object.keys(dishes)[id-1]);
  for(const p of pages){
   await p.waitForFunction(name=>document.querySelector('.ticket-title')?.textContent.includes(name),dishes[dish].label);
   const exact=await p.evaluate(async dish=>{const {artIcon,orderParts}=await import('/menu.js');
    const comparable=s=>{const t=document.createElement('template');t.innerHTML=s;return t.content.firstElementChild.innerHTML;};
    const card=document.querySelector('#order-card');
    return card.querySelector('.ticket-dish svg').innerHTML===comparable(artIcon(dish))&&[...card.querySelectorAll('.ticket-parts span')].every((el,j)=>el.querySelector('svg').innerHTML===comparable(artIcon(orderParts(dish)[j]))&&el.querySelector('b').textContent==='1');
   },dish);assert(exact);assert.equal(await p.locator('.ticket-parts span').count(),orderParts(dish).length);
  }
  await a.locator('#order-card').screenshot({path:'test-output/order-art-'+dish+'.png'});
 }
 await b.waitForFunction(()=>document.querySelector('#order-card').dataset.compact==='true');await b.locator('#order-card').tap();assert(await b.locator('.ticket-parts').isVisible());
 await a.locator('#shop-sign').tap();await a.locator('#shift').tap();
 for(const p of pages){await p.locator('#order-card').waitFor({state:'hidden'});assert.equal(await p.locator('.ticket-dish').count(),0);}
 assert.deepEqual(errors,[]);console.log('PASS: four actual customer orders, both screens match dish drawing and every recipe count, cards reopen and clear on close, no missing resources.');
}finally{await browser.close();}

