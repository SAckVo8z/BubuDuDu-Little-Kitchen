import assert from 'node:assert/strict';
import {available,contextAction,dishes,orderParts,wokDish} from '../public/menu.js';
import {advanceStations,pauseStation,startStation,startWok} from '../station-jobs.mjs';
import {objects} from '../public/map.js';

const recipes=[
 ['rice','veg'],['riceMeat','meat'],['ricePotato','potato'],
 ['riceVegMeat','meat','veg'],['riceVegPotato','potato','veg'],
 ['riceMeatPotato','potato','meat'],['riceMix','potato','veg','meat'],
];
const initial=(parts=[])=>({phase:'open',wok:{parts,ready:null},kitchenRules:true,positions:[{x:3,y:2,dir:'up'}],guests:[],hands:[null],tickets:[null],jobs:{},rice:0,portions:0,cash:200,cost:0,power:0,slots:[],machines:[],layout:{},dirtyTables:[]});
assert.deepEqual(available(initial()).sort(),recipes.map(([k])=>k).sort());
assert(objects(initial()).butcher&&objects(initial()).potatoes);
const noWok=initial();delete noWok.wok;
assert.equal(objects(noWok).butcher,undefined);assert.equal(objects(noWok).potatoes,undefined);
noWok.machines.push('burger');assert(objects(noWok).butcher);assert.equal(objects(noWok).potatoes,undefined);
for(const [dish,...parts] of recipes){
 const s=initial(parts);assert.equal(wokDish(parts),dish);
 assert.equal(dishes[dish].station,'rice');assert.equal(orderParts(dish).length,parts.length+2);
 assert.equal(contextAction(s,0).verb,'wokCook');
 s.hands[0]='prep-'+parts[0];assert.equal(contextAction(s,0).verb,'wokDuplicate');s.hands[0]=null;
 assert.equal(startWok(s,0),'');assert.equal(startWok(s,0),'กระทะไม่พร้อมผัด');
 if(dish==='riceMix'){pauseStation(s,0);assert.equal(s.jobs.rice.dish,dish);assert.equal(startStation(s,0,'rice'),'');}
 assert.equal(advanceStations(s,Date.now()+4000),true);
 assert.equal(s.wok.ready,dish);assert.equal(s.rice,1);assert.equal(s.cost,dishes[dish].cost);
 assert.equal(contextAction(s,0).verb,'wokWait');s.hands[0]='plate';assert.equal(contextAction(s,0).verb,'plate');
}
assert.notEqual(startWok(initial(),0),'');
console.log('PASS: seven recipes, unavailable crates, same-topping rejection, staging, paused batch, and empty/ready cookware.');
