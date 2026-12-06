import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
mkdirSync('test-output',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 for(const who of ['bubu','dudu']){
  const page=await browser.newPage({viewport:{width:938,height:448},hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
  page.setDefaultTimeout(14000);const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   const Socket=WebSocket;window.WebSocket=class extends Socket{
    constructor(...args){super(...args);if(this.url.endsWith('/play')){window.wokTestSocket=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.wokTestState=m.state;if(m.error)window.wokTestError=m.error;});}}
   };
  });
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:8811/');
  if(who==='bubu')assert.equal((await page.request.get(new URL('/cutin/bubu-wok-art.jpeg',page.url()).href)).ok(),true);
  await page.locator('#chefs input[value='+who+']').check();await page.locator('#solo').tap();
  await page.locator('#shift').tap();
  const state=()=>page.evaluate(()=>window.wokTestState);
  const send=(type,extra={})=>page.evaluate(m=>window.wokTestSocket.send(JSON.stringify(m)),{type,...extra});
  async function visit(station,held,board,wok=false){
   await send('visit',{station});await page.waitForFunction(([h,b,w])=>{
    const s=window.wokTestState;
    return s?.hands[0]===h&&s.board.item===b&&(!w||s.wok.parts.includes('meat'));
   },[held,board,wok]);
  }
  await page.waitForFunction(()=>window.wokTestState?.phase==='open');
  assert.equal((await state()).characters[0],who);
  assert.equal((await state()).cookingCutin,true);
  const banner=page.locator('#wok-cutin');
  await visit('butcher','raw-meat',null);
  await visit('board',null,'raw-meat');
  await visit('board',null,'prep-meat');
  await visit('board','prep-meat',null);
  await visit('rice',null,null,true);
  assert.equal(await banner.isVisible(),false,'loading ingredients is not cooking yet');
  await send('visit',{station:'rice'});
  await banner.waitFor();assert.equal(await banner.getAttribute('data-chef'),who);
  assert.equal(await banner.evaluate(e=>getComputedStyle(e).pointerEvents),'none');
  assert.equal(await banner.locator('.wok-manga-title small').innerText(),who.toUpperCase());
  await page.waitForFunction(()=>Number(document.querySelector('#wok-cutin')?.dataset.frame)===1);
  await page.waitForTimeout(155);
  const bubuArt=banner.locator('.wok-bubu-art');
  assert.equal(await bubuArt.isVisible(),who==='bubu');
  if(who==='bubu'){
   assert.notEqual(await bubuArt.locator('.wok-bubu-pan').evaluate(e=>getComputedStyle(e).transform),'none');
   assert(await bubuArt.locator('use[href="#bubu-chef-toque"]').evaluate(e=>e.getBBox().height>0),'Bubu wears the same hat in the cut-in');
   assert.deepEqual(await bubuArt.locator('.wok-bubu-source').evaluateAll(els=>els.map(el=>el.getAttribute('href'))),['/cutin/bubu-wok-art.jpeg','/cutin/bubu-wok-art.jpeg'],'uses the exact supplied white Bubu photo');

  }
  const pixels=await banner.locator('canvas').evaluate(c=>{
   const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let flame=0,person=0;
   for(let y=20;y<145;y++)for(let x=85;x<310;x++){
    const i=(y*c.width+x)*4,[r,g,b,a]=[data[i],data[i+1],data[i+2],data[i+3]];
    if(x<153&&y<80&&r>233&&g<200&&g>65&&b<100&&a>180)flame++;
    if(x>190&&a>225)person++;
   }
   return {clear:data[(c.width-1)*4+3],flame,person};
  });
  assert.equal(pixels.clear,0);
  if(who==='dudu')assert(pixels.person>3500,'only Dudu uses its supplied pose sheet');
  else assert(pixels.person<80,'Bubu canvas contains fire only, never a Dudu character frame');
  assert(pixels.flame>35,'separate bright flame above the pan');
  await page.screenshot({path:'test-output/wok-cutin-'+who+'.png'});
  await banner.waitFor({state:'hidden'});
  await page.waitForFunction(()=>window.wokTestState?.wok.ready==='steak');
  assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>window.wokTestError),undefined);
  await page.close();
  console.log('PASS',who,'actual cooking job triggered cut-in; controls enabled; overlay hides and food completes');
 }
}finally{await browser.close();}
