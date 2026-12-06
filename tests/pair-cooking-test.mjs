import assert from 'node:assert/strict';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
const url=process.env.GAME_WS||'ws://127.0.0.1:8806/play';
const crates={veg:'pantry',meat:'butcher',potato:'potatoes'};
async function cook(parts,mode,expected){
 const ws=new WebSocket(url);await once(ws,'open');
 let s;const errors=[];
 ws.on('message',r=>{const m=JSON.parse(r);if(m.state)s=m.state;if(m.error)errors.push(m.error);});
 const send=(type,args={})=>ws.send(JSON.stringify({type,...args}));
 const wait=async(fn,label)=>{const end=Date.now()+10000;while(!s||!fn(s)){if(Date.now()>end||errors.length)throw Error(label+JSON.stringify({hand:s?.hands[0],wok:s?.wok,errors}));await sleep(20);}};
 const visit=async(station,fn)=>{send('visit',{station});await wait(fn,station);};
 try{
  send('create',{mode:'solo'});await wait(s=>s.phase==='closed','closed');
  send('open');await wait(s=>s.phase==='open','open');
  for(const k of parts){
   await visit(crates[k],s=>s.hands[0]==='raw-'+k);
   await visit('board',s=>s.board.item==='raw-'+k);
   await visit('board',s=>s.board.item==='prep-'+k);
   await visit('board',s=>s.hands[0]==='prep-'+k);
   await visit('rice',s=>s.wok.parts.includes(k)&&!s.hands[0]);
  }
  assert.equal(s.wok.mode,mode);assert(!s.wok.rice);
  assert(!s.guests.some(g=>g.phase==='ordered'));
  await visit('rice',s=>s.wok.ready===expected);
  await visit('rack',s=>s.hands[0]==='plate');
  await visit('rice',s=>s.hands[0]==='plated-'+expected);
 }finally{ws.close();}
}
await Promise.all([
 cook(['veg','meat'],'pan','beefVegStir'),
 cook(['potato','veg'],'soup','vegPotatoSoup'),
 cook(['meat','potato'],'pan','beefPotatoStir')
]);
console.log('PASS: three pairs cook and plate without an order or rice, including the new beef & potatoes and default vegetable potato soup.');
