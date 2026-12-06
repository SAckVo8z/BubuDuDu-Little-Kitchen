import assert from 'node:assert/strict';
import {WebSocket} from 'ws';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {advanceStations} from '../station-jobs.mjs';
import {objects,prepSlot,prepTableKeys} from '../public/map.js';
import {contextAction} from '../public/menu.js';

const game=new URL(process.env.GAME_URL||'http://127.0.0.1:8810/');
const ws=new WebSocket((game.protocol==='https:'?'wss://':'ws://')+game.host+'/play');
await once(ws,'open');
let s; const errors=[];
ws.on('message',raw=>{
 const m=JSON.parse(raw);
 if(m.state){
  s=m.state;
  const held=[...s.hands,s.tray,...prepTableKeys.map(k=>prepSlot(s,k)?.item)].filter(x=>['dirty','plate','washed-plate'].includes(x)||/^(meal|plated)-/.test(x)).length;
  assert.equal(s.plates+s.cleanSink+s.dirtySink+(s.jobs.sink?1:0)+held+s.dirtyTables.length,s.plateLimit,'plate inventory miscount');
 }
 if(m.error)errors.push(m.error);
});
const send=(type,extra={})=>ws.send(JSON.stringify({type,...extra}));
async function until(pred,label){
 const deadline=Date.now()+12_000;
 while(!s||!pred(s)){
  if(Date.now()>deadline)throw Error(label+' '+JSON.stringify({s,errors}));
  await sleep(25);
 }
}
async function visit(key,pred){send('visit',{station:key});await until(pred,key);}
async function wash(){
 await visit('sink',q=>q.jobs.sink?.actor===0);
 await until(q=>!q.jobs.sink&&q.cleanSink===1,'clean plate not available');
 assert.equal(s.plates,s.plateLimit-1,'rack should not auto-refill');
}
try{
 send('create',{mode:'solo'});await until(q=>q.phase==='closed','created');
 assert(s.manualPlateReturn);
 send('open');await until(q=>q.phase==='open','opened');
 await visit('rack',q=>q.hands[0]==='plate');
 await visit('bin',q=>!q.hands[0]&&q.dirtySink===1);
 await wash();
 assert.equal(contextAction(s,0).verb,'washPickup');
 send('action',{verb:'washPickup',target:'sink'});
 await until(q=>q.hands[0]==='washed-plate'&&q.cleanSink===0,'direct sink pickup');
 await visit('rack',q=>q.plates===q.plateLimit&&!q.hands[0]);

 // Closing with washed plates in transit preserves their clean state.
 await visit('rack',q=>q.hands[0]==='plate');
 await visit('bin',q=>!q.hands[0]&&q.dirtySink===1);
 await wash();
 await visit('sink',q=>q.hands[0]==='washed-plate'&&q.cleanSink===0);
 send('close');await until(q=>q.phase==='closed'&&q.cleanSink===1&&!q.hands[0],'close kept plate');
 send('open');await until(q=>q.phase==='open','reopened');
 await visit('sink',q=>q.hands[0]==='washed-plate'&&q.cleanSink===0);
 await visit('bin',q=>!q.hands[0]&&q.dirtySink===1);
 await wash();
 await visit('sink',q=>q.hands[0]==='washed-plate');
 const rack=objects(s).rack;
 // Go to a walkable neighboring rack position via ordinary route and use direct contextual action.
 send('move',{x:rack.x,y:rack.y+1});
 await until(q=>q.positions[0].x===rack.x&&q.positions[0].y===rack.y+1,'face rack position');
 send('turn',{dx:0,dy:-1});await until(q=>contextAction(q,0).verb==='rackReturn','face rack');
 send('action',{verb:'rackReturn',target:'rack'});await until(q=>q.plates===q.plateLimit&&!q.hands[0],'direct rack return');
 // A dirty plate enqueued at shift end can also be washed and re-racked before reopening.
 await visit('rack',q=>q.hands[0]==='plate');
 send('close');await until(q=>q.phase==='closed'&&q.dirtySink===1&&!q.hands[0],'closed dirty plate recovery');
 await wash();
 await visit('sink',q=>q.hands[0]==='washed-plate');
 await visit('rack',q=>q.phase==='closed'&&q.plates===q.plateLimit&&!q.hands[0]);
 assert.deepEqual(errors,[]);

 const old={plates:1,layout:{},slots:[null,null,null,null],jobs:{sink:{actor:0,unattended:true,ends:0}}};
 assert(advanceStations(old,Date.now()));
 assert.equal(old.plates,2,'legacy rack auto-refill');
 console.log('PASS: washer output separate, click/keyboard pickup and return, clean-state preservation across shifts, trash recycling, exact inventory, and legacy wash behavior.');
}finally{ws.close();}
