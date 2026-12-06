import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {tileWidth,walkSpeed} from '../public/map.js';

const root=new URL('../',import.meta.url);
const child=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:'0'}});
let ws,s,driveTimer;
const errors=[],trace=[],speeds={};
const actual=p=>({x:p.wx??p.x,y:p.wy??p.y});
const distance=(a,b)=>Math.hypot((a.x-b.x)*tileWidth,a.y-b.y);
const at=(q,x,y)=>distance(actual(q.positions[0]),{x,y})<1e-6;
const send=(type,args={})=>ws.send(JSON.stringify({type,...args}));
async function until(test,label){
 const end=Date.now()+14000;
 while(!s||!test(s)){
  if(Date.now()>end)throw Error(label+' '+JSON.stringify({position:s?.positions[0],hands:s?.hands,phase:s?.phase,jobs:s?.jobs,errors}));
  await sleep(12);
 }
}
async function halt(){
 clearInterval(driveTimer);driveTimer=undefined;
 send('stick',{x:0,y:0});
 const marker=trace.length;
 send('turn',{dx:1,dy:0});
 await until(()=>trace.length>marker,'movement stop acknowledged');
}
async function move(x,y){
 send('move',{x,y});await until(q=>at(q,x,y),'move to actual '+x+','+y);
}
function drive(x,y){
 clearInterval(driveTimer);send('stick',{x,y});
 driveTimer=setInterval(()=>send('stick',{x,y}),80);
}
async function visit(station,pred){send('visit',{station});await until(pred,'visit '+station);}
function measuredSpeed(samples){
 const moving=samples.filter((sample,i)=>i===0||distance(sample.pos,samples[i-1].pos)>1e-7);
 assert(moving.length>=6,'enough continuous movement samples');
 let travelled=0;
 for(let i=1;i<moving.length;i++)travelled+=distance(moving[i].pos,moving[i-1].pos);
 return travelled/((moving.at(-1).at-moving[0].at)/1000);
}
async function measure(input,axis,verifyRelease=false){
 const start=axis==='x'?{x:2,y:4}:{x:2,y:2};
 await move(start.x,start.y);
 const marker=trace.length;
 if(input==='mouse')send('move',axis==='x'?{x:8,y:4}:{x:2,y:8});
 else drive(axis==='x'?1:0,axis==='y'?1:0);
 await until(q=>distance(actual(q.positions[0]),start)>=3,'sample '+input+' '+axis);
 if(verifyRelease){
  clearInterval(driveTimer);driveTimer=undefined;
  send('stick',{x:0,y:0});
  await sleep(90);
  const stopped=actual(s.positions[0]);
  await sleep(160);
  assert(distance(actual(s.positions[0]),stopped)<1e-6,'closed joystick keeps moving after release');
 }
 await halt();
 const result=measuredSpeed(trace.slice(marker));
 assert(Math.abs(result-walkSpeed)<walkSpeed*.12,input+' '+axis+' world speed '+result.toFixed(3)+' differs from '+walkSpeed);
 return result;
}
try{
 const [line]=await once(child.stdout,'data');
 const port=line.toString().match(/port: (\d+)/)[1];
 ws=new WebSocket('ws://127.0.0.1:'+port+'/play');
 ws.on('message',raw=>{
  const m=JSON.parse(raw);
  if(m.error)errors.push(m.error);
  if(m.state){s=m.state;trace.push({at:performance.now(),pos:actual(s.positions[0]),state:s});}
 });
 await once(ws,'open');
 send('create',{mode:'solo'});await until(q=>q.phase==='closed','create');
 // Before opening, both inputs can move and releasing the joystick stops it.
 const closedMouse=await measure('mouse','x'),closedStick=await measure('stick','x',true);
 assert.equal(s.phase,'closed');
 assert(Math.abs(closedMouse-closedStick)<walkSpeed*.12,'closed mouse/stick speed mismatch');
 speeds.closed={mouse:closedMouse,stick:closedStick};
 send('open');await until(q=>q.phase==='open','open');

 for(const axis of ['x','y']){
  const mouse=await measure('mouse',axis),stick=await measure('stick',axis);
  assert(Math.abs(mouse-stick)<walkSpeed*.12,axis+' mouse/stick speed mismatch');
  speeds[axis]={mouse,stick};
 }

 // Switch from a diagonal partial stick position to a mouse visit without snapping.
 await move(2,4);drive(.6,.3);await sleep(170);await halt();
 const fractional=actual(s.positions[0]);
 assert(Math.abs(fractional.x-Math.round(fractional.x))>.01||Math.abs(fractional.y-Math.round(fractional.y))>.01,'stick leaves a fractional position');
 const pickupStart=trace.length;
 await visit('rack',q=>q.hands[0]==='plate');
 assert(at(s,2,2),'rack pickup waits for the exact neighboring cell center');
 for(const sample of trace.slice(pickupStart))if(sample.state.hands[0]==='plate')assert(at(sample.state,2,2),'pickup occurred before physical arrival');
 await visit('rack',q=>!q.hands[0]&&q.plates===q.plateLimit);

 // A new mouse target cancels the earlier station visit and its deferred pickup.
 await move(2,4);
 const retargetStart=trace.length;
 send('visit',{station:'rack'});
 await until(q=>actual(q.positions[0]).y<3.95,'old route started');
 await move(8,4);await sleep(180);
 assert(trace.slice(retargetStart).every(sample=>sample.state.hands[0]===null),'retargeted visit picked up a plate');

 // Starting the joystick also cancels a queued station action.
 await move(2,4);
 const stickCancelStart=trace.length;
 send('visit',{station:'rack'});
 await until(q=>actual(q.positions[0]).y<3.95,'visit before stick interruption');
 drive(1,0);
 await until(q=>actual(q.positions[0]).x>=3.2,'stick replaced route');
 await halt();await sleep(180);
 assert(trace.slice(stickCancelStart).every(sample=>sample.state.hands[0]===null),'stick-cancelled visit picked up a plate');
 assert.equal(s.plates,s.plateLimit);

 // Route movement remains available for washing and re-racking after closing.
 await visit('rack',q=>q.hands[0]==='plate');
 await visit('bin',q=>q.dirtySink===1&&!q.hands[0]);
 send('close');await until(q=>q.phase==='closed','close');
 await visit('sink',q=>q.jobs.sink?.actor===0);
 await until(q=>q.cleanSink===1&&!q.jobs.sink,'closed wash completed');
 await visit('sink',q=>q.hands[0]==='washed-plate');
 await visit('rack',q=>q.phase==='closed'&&q.plates===q.plateLimit&&!q.hands[0]);

 // Every observed walk update respects the server's capped 80 ms movement budget.
 for(let i=1;i<trace.length;i++){
  const delta=distance(trace[i].pos,trace[i-1].pos);
  assert(delta<=walkSpeed*.08+.035,'walk teleported '+delta.toFixed(4)+' world units');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: closed joystick movement/release, matched closed/open mouse/stick speeds, X/Y movement, fractional handoff, exact station arrival, retarget/stick cancellation, bounded updates, and closed cleanup.',JSON.stringify(speeds));
}finally{
 clearInterval(driveTimer);ws?.close();child.kill();
}
