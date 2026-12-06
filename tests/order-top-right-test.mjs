import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 for(const [width,height] of [[568,320],[844,390],[1440,900]]){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:width<1000});
  await p.route('**/game.js',async route=>{
   const r=await route.fetch(),body=await r.text(),needle='connect();\n\nfunction react';
   assert(body.includes(needle));
   const source=body.replace(needle,`connect();window.__showTwoOrders=()=>orderCard({...snapshot.state,guests:[
   {id:1,table:0,chair:0,dish:'vegStir',phase:'ordered',patience:32},
   {id:2,table:1,chair:0,dish:'steak',phase:'ordered',patience:38}
   ]});\n\nfunction react`);
   await route.fulfill({response:r,body:source});
  });
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8812/');
  await p.locator('#solo').click();await p.locator('#shift').click();
  await p.locator('#management').waitFor({state:'hidden'});
  await p.evaluate(()=>window.__showTwoOrders());
  await p.locator('#order-card').waitFor();
  const pos=await p.evaluate(()=>{
   const stack=document.querySelector('#order-stack'),a=stack.getBoundingClientRect(),b=document.querySelector('#shop-sign').getBoundingClientRect();
   return {xRight:innerWidth-a.right,y:a.top,left:b.left,separate:b.right<a.left,cards:stack.children.length,style:document.querySelector('link[href*="theme.css"]').getAttribute('href')};
  });
  assert(pos.xRight>=0&&pos.xRight<=12&&pos.y<=12,JSON.stringify(pos));
  assert(pos.left<=12&&pos.separate&&pos.cards===2,JSON.stringify(pos));
  assert.match(pos.style,/orders-right-1/);
  await p.close();
  console.log('PASS',width+'×'+height,'both tickets top-right, shop separate at top-left');
 }
}finally{await browser.close();}
