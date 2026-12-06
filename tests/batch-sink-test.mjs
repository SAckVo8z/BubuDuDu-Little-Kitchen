import assert from 'node:assert/strict';
import {WebSocket} from 'ws';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {advanceStations,loadSink,pauseStation,startStation} from '../station-jobs.mjs';
import {prepTableKeys,prepSlot} from '../public/map.js';
import {contextAction} from '../public/menu.js';

function fixture(n){
 return {batchSink:true,manualPlateReturn:true,sinkLoad:0,cleanSink:0,dirtySink:0,phase:'open',plates:0,plateLimit:n,hands:[null,null],tickets:[null,null],jobs:{},guests:[],dirtyTables:[],positions:[{x:0,y:2,dir:'up'},{x:1,y:2,dir:'up'}],layout:{},slots:[],machines:[],focuses:[null,null]};
}
for(const n of [1,2,3]){
 const s=fixture(n);
 for(let i=0;i<n;i++){
  s.hands[0]='dirty';
  assert.equal(contextAction(s,0).verb,'sinkLoad');
  assert.equal(loadSink(s,0),'');
  assert.equal(s.sinkLoad,i+1);
  assert.equal(s.jobs.sink,undefined,'loading starts no wash');
 }
 if(n===3){s.hands[0]='dirty';assert(loadSink(s,0));assert.equal(s.sinkLoad,3);s.hands[0]=null;}
 assert.equal(contextAction(s,0).verb,'sink');
 assert.equal(startStation(s,0,'sink'),'');
 assert.equal(s.jobs.sink.count,n);
 assert.equal(s.sinkLoad,0);
 s.hands[1]='dirty';assert(loadSink(s,1));assert.equal(s.hands[1],'dirty');
 pauseStation(s,0);assert.equal(s.jobs.sink.count,n);assert.equal(startStation(s,0,'sink'),'');
 assert(advanceStations(s,s.jobs.sink.ends));
 assert.equal(s.cleanSink,n);
 assert.equal(contextAction(s,0).verb,'washPickup');
 assert(startStation(s,0,'sink'),'do not refill before removing clean plates');
}
{
 const s=fixture(5);s.sinkLoad=1;s.dirtySink=4;
 assert.equal(startStation(s,0,'sink'),'');
 assert.equal(s.jobs.sink.count,3);assert.equal(s.dirtySink,2);
}

const url=new URL(process.env.GAME_URL||'http://127.0.0.1:8812/');
const ws=new WebSocket((url.protocol==='https:'?'wss:':'ws:')+'//'+url.host+'/play');
await once(ws,'open');
let s;const errors=[];
ws.on('message',raw=>{
 const m=JSON.parse(raw);if(m.error)errors.push(m.error);
 if(!m.state)return;s=m.state;
 const loose=[...s.hands,s.tray,...prepTableKeys.map(k=>prepSlot(s,k)?.item)].filter(x=>['dirty','plate','washed-plate'].includes(x)||/^(meal|plated)-/.test(x)).length;
 assert.equal(s.plates+s.cleanSink+s.sinkLoad+s.dirtySink+(s.jobs.sink?.count||0)+loose+s.dirtyTables.length,s.plateLimit);
 assert(s.cleanSink<=3&&s.sinkLoad<=3);
});
const send=(type,extra={})=>ws.send(JSON.stringify({type,...extra}));
async function until(f,desc){
 const end=Date.now()+12_000;
 while(!s||!f(s)){if(Date.now()>end)throw Error(desc+' '+JSON.stringify({s,errors}));await sleep(24);}
}
async function visit(key,f){send('visit',{station:key});await until(f,key);}
try{
 send('create',{mode:'solo'});await until(q=>q.batchSink&&q.phase==='closed','create');
 send('open');await until(q=>q.phase==='open','open');
 for(let k=1;k<=3;k++){
  await visit('rack',q=>q.hands[0]==='plate');
  await visit('bin',q=>q.dirtySink===k&&!q.hands[0]);
 }
 await visit('sink',q=>q.jobs.sink?.count===3&&q.jobs.sink.actor===0);
 assert.equal(s.plates,0);
 send('close');await until(q=>q.phase==='closed'&&q.dirtySink===3&&!q.jobs.sink,'cancel batch preserves all plates');
 await visit('sink',q=>q.jobs.sink?.count===3&&q.dirtySink===0);
 await until(q=>q.cleanSink===3&&!q.jobs.sink,'finish batch while closed');
 for(let k=1;k<=3;k++){
  await visit('sink',q=>q.cleanSink===3-k&&q.hands[0]==='washed-plate');
  await visit('rack',q=>q.plates===k&&!q.hands[0]);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: staging 1/2/3, cap, pause/resume, trash autofill, clean priority, close/restart batch, single handoff, and total inventory.');
}finally{ws.close();}
