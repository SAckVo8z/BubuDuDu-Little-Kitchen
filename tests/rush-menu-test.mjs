import assert from 'node:assert/strict';
import {openDining,updateCustomer,customerAction} from '../customers.mjs';
import {artIcon,orderParts,rushOrder,rushName,rushSpawnTicks,orderTime,customerMenu,stationWokModes} from '../public/menu.js';

const s={phase:'open',mode:'solo',positions:[{x:3,y:8,dir:'down'}],slots:[null,null,null,null],machines:[],layout:{},outdoorQueue:true,serviceSplit:true,mixedOrders:true,riceWorkflow:true,rushMenu:true,orderFoodOnly:true,wok:{parts:[],mode:'rice',rice:false},dirtyTables:[],hands:[null],tickets:[null],served:0,sales:0,cash:200,autoDiningPay:true};
let time=0;
function ticks(fn){for(let i=0;i<1700;i++){updateCustomer(s,time+=125);if(fn())return;}throw Error('Guest state timed out');}
openDining(s);
assert.equal(s.guests.length,3);
assert.equal(rushName(3),'Warm-up');assert.equal(rushName(4),'Lunch Crowd');assert.equal(rushName(9),'Rush Hour');
assert(rushSpawnTicks({...s,foodOrderCount:8})<rushSpawnTicks({...s,foodOrderCount:0}));
assert(rushSpawnTicks({...s,mode:'duo',foodOrderCount:8})<rushSpawnTicks({...s,foodOrderCount:8}));
const summary=[];
for(let n=1;n<=18;n++){
 s.positions[0]={x:3,y:8,dir:'down'};
 ticks(()=>s.guests.some(g=>g.phase==='waiting'&&g.queueIndex===0));
 const guest=s.guests.find(g=>g.phase==='waiting'&&g.queueIndex===0);
 assert(customerAction(s,0,guest.id,null,time));
 s.positions[0]={x:2,y:7,dir:'left'};
 ticks(()=>guest.phase==='ordered');
 const order=rushOrder(n);
 assert.equal(guest.dish,order.dish);assert.equal(guest.drink||null,order.drink);
 assert.equal(guest.maxPatience,orderTime(s,order.dish,n,!!order.drink));
 assert.equal(guest.patience,guest.maxPatience);
 summary.push([orderParts(guest.dish,true).length,!!order.drink]);
 const servings=order.drink?(n%2?['soda','plated-'+guest.dish]:['plated-'+guest.dish,'soda']):['plated-'+guest.dish];
 for(const [i,item] of servings.entries()){
  const sales=s.sales;
  s.hands[0]=item;assert(customerAction(s,0,guest.id,null,time));assert.equal(s.sales,sales);
  assert.equal(guest.phase,i===servings.length-1?'bill':'ordered');
 }
 ticks(()=>guest.phase==='leaving');
 assert(customerAction(s,0,null,0,time));assert.equal(s.hands[0],'dirty');s.hands[0]=null;
}
assert.equal(s.served,18);assert.equal(s.lost,0);
assert(summary.some(([n,drink])=>n===4&&drink));
assert(summary.some(([n,drink])=>n===3&&drink));
assert(summary.some(([n,drink])=>n===2&&drink));
assert.deepEqual(orderParts('beefCurryRice',true),['grain','meat','potato']);
assert.deepEqual(orderParts('riceMix',true),['grain','veg','meat','potato']);
assert.deepEqual(orderParts('beefVegStir',true),['veg','meat']);
assert(customerMenu(s).includes('riceMix'));assert(!customerMenu(s).includes('riceMeat'));
assert(!stationWokModes({...s,wok:{parts:['meat','potato'],rice:false}}).some(([mode])=>mode==='curry'));
assert(stationWokModes({...s,wok:{parts:['meat','potato'],rice:true}}).some(([mode])=>mode==='curry'));
const art=['beefCurryRice','riceMix','beefVegStir','beefPotatoStir','vegStir'].map(artIcon);
assert.equal(new Set(art).size,5);
console.log('PASS 18 live dining-state orders across 3 waves, 2/3/4-part dishes, independent drinks both service orders and balanced wait thresholds.');
