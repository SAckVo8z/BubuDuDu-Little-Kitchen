import assert from 'node:assert/strict';
import {openDining,updateCustomer,customerAction,tablesFor} from '../customers.mjs';
import {objects,pathTo,placement,seatAxis,walkable} from '../public/map.js';
const s={phase:'open',positions:[{x:4,y:8},{x:5,y:6}],slots:[null,null,null,null],layout:{},machines:[],dirtyTables:[],hands:[null,null],tickets:[null,null],served:0,sales:0,cash:200};
openDining(s);
function tickUntil(f){for(let i=0;i<1800;i++){updateCustomer(s);if(f())return;}throw Error('Guest state timed out');}
tickUntil(()=>s.guests.filter(g=>g.party===5&&g.phase==='waiting').length===2);
assert.equal(s.lost,4);assert.equal(s.cash,200);
assert(customerAction(s,0));
const table=tablesFor(s)[0];assert(seatAxis(table,s));
s.positions[0]={x:1,y:8};tickUntil(()=>s.guests.filter(g=>g.phase==='ordered').length===2);
const pair=s.guests.filter(g=>g.phase==='ordered');assert.deepEqual(pair.map(q=>q.table),[0,0]);assert.deepEqual(pair.map(q=>q.chair),[0,1]);
for(const g of pair){s.hands[0]='meal-rice';s.tickets[0]=g.id;assert(customerAction(s,0));assert.equal(g.phase,'bill');assert(customerAction(s,0));}
assert.equal(s.served,2);assert.equal(s.sales,58);assert.equal(s.dirtyTables.length,2);
tickUntil(()=>pair.every(p=>!s.guests.includes(p)));assert(pair.every(q=>q.x===5&&q.y===8));
assert(!walkable(0,5,s));assert(!walkable(7,5,s));assert(walkable(2,5,s));
const route=pathTo({x:4,y:3},{x:4,y:8},s);assert(route.some(p=>p.x===2&&p.y===5));
s.phase='closed';assert(placement(s,'rack',5,8));assert(placement(s,'rack',2,5));
assert(!walkable(8,0,s));assert(walkable(8,1,s));
assert(!walkable(6,1,s));assert(walkable(5,1,s));
const equipped={...s,machines:['pizza']};assert(!walkable(5,1,equipped));
const relocated={...equipped,layout:{pizza:{x:5,y:2}}};
assert(walkable(5,1,relocated));assert(!walkable(5,2,relocated));
assert(pathTo({x:8,y:2},{x:10,y:1},s));
console.log('PASS: four impatient guests leave unpaid, fifth party seats two at opposite chair anchors, two plates and payments, exit door, walk through the staff doorway, protected doors.');
