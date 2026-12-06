import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {objects,stations,seatAxis,width,height,isPrepTable,prepTableKeys,prepSlot,tileWidth,walkSpeed} from './map.js';

import {crates,contextAction,artIcon,dishes,matchesDish,wokIngredients,ingredients} from './menu.js';
// Layered menu artwork composed into small, transparent textures. The kitchen and
// all held items still live in world space; these drawings only replace each chef's skin.
const chefIllustrationCache=new Map();
const chefHeadCuts={
 bubu:'M194 365C188 297 196 236 221 192C200 162 204 126 231 115C252 104 274 112 289 130C354 96 442 95 514 138C537 111 570 115 588 135C604 153 599 183 579 203C598 238 611 282 607 329C607 382 591 419 557 442C507 475 382 475 309 465C247 456 207 434 194 409Q187 388 194 365Z',
 dudu:'M1182 258Q1176 235 1198 213Q1202 158 1241 121Q1227 90 1263 74Q1281 65 1306 73L1314 65Q1290 42 1310 24Q1332 1 1368 18Q1397 3 1418 23Q1430 32 1434 45Q1467 45 1482 69Q1497 96 1470 115Q1506 131 1490 166Q1485 175 1476 182Q1486 213 1470 255Q1456 303 1419 324Q1396 338 1354 331Q1314 320 1282 323Q1255 318 1235 311Q1215 306 1204 296Q1187 284 1182 258Z'
};
const chefInk='#4a2a20';
function chefPath(ctx,path,fill=null,stroke=chefInk,w=4.8){
 const p=new Path2D(path);
 if(fill){ctx.fillStyle=fill;ctx.fill(p);}
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(p);}
}
function chefDrawHat(ctx){
 chefPath(ctx,'M298 95c-30-16-26-46 0-61 19-12 44-12 57 0 19-28 57-35 80-15 18-11 47-5 58 13 10 15 7 34-7 48l-12 54c-44 8-115 7-161-2Z','#fff9ee',chefInk,9);
 chefPath(ctx,'M300 85q87 24 186-2l-12 51c-44 8-115 7-161-2Z','#fbf2e7',chefInk,9);
 chefPath(ctx,'M312 117q79 17 166-1',null,'#dfa698',5);
 chefPath(ctx,'M353 94l-5-19m58 24 6-22',null,chefInk,9);
}
async function menuChefIllustration(who){
 if(chefIllustrationCache.has(who))return chefIllustrationCache.get(who);
 const setup=(async()=>{
  const panda=who==='bubu',source=new Image();
  source.src=panda?'/cutin/bubu-wok-art.jpeg':'/cutin/dudu-wok-sheet.png?v=poses';await source.decode();
  const art=document.createElement('canvas');art.width=300;art.height=352;
  const ctx=art.getContext('2d');ctx.imageSmoothingQuality='high';
  const cut=new Path2D(chefHeadCuts[who]),fur=panda?'#fffdfa':'#d49b76',shade=panda?'#f5e9df':'#ba825e',apron=panda?'#f2a19a':'#b5ce84',tie=panda?'#dc827d':'#8eaa66';
  const render=(heading,pose,step)=>{
   ctx.clearRect(0,0,300,352);ctx.save();
   const back=heading==='up',side=heading==='left'||heading==='right';
   if(side){ctx.translate(150,0);ctx.scale(heading==='right'?-.93:.93,1);ctx.translate(-150,0);}
   const change=pose==='walk'?step*5:0;
   ctx.save();ctx.translate(-change*.35,-Math.max(0,change));chefPath(ctx,'M109 297Q95 306 99 318Q104 331 122 328L137 324Q145 317 138 305Z',shade);ctx.restore();
   ctx.save();ctx.translate(change*.35,-Math.max(0,-change));chefPath(ctx,'M161 305Q155 317 163 325L181 328Q199 330 202 317Q203 304 192 298Z',shade);ctx.restore();
   chefPath(ctx,'M96 282Q96 245 117 228Q148 211 180 226Q205 244 205 278L198 312Q172 323 136 319Q111 319 102 309Z',fur);
   if(back){
    chefPath(ctx,'M112 260Q151 282 189 260L198 290Q164 311 104 290Z',tie,chefInk,4);
    chefPath(ctx,'M145 277Q127 266 130 278Q132 290 146 285Q162 292 168 281Q169 271 150 278Z',apron,chefInk,4);
    chefPath(ctx,'M145 285l-9 12m14-12 9 9',null,tie,5);
   }else{
    chefPath(ctx,'M200 267Q215 255 227 262Q229 273 217 278L205 280Q228 280 222 293Q211 298 201 285Z',tie,chefInk,3.6);
    chefPath(ctx,'M114 241L128 236L129 267L170 266L172 236L187 239L185 272L199 279L193 312Q169 321 143 318Q120 317 108 311L103 280L116 273Z',apron);
    chefPath(ctx,'M138 290h26v13q-4 7-13 7t-13-7z',null,tie,3);
   }
   const left='M108 248Q94 247 87 263Q82 279 88 290Q97 296 105 283L113 263';
   const right='M193 249Q205 248 214 261Q221 277 214 288Q205 294 198 280L188 265';
   const lift=pose==='work'?5+step*3:pose==='carry'?5:0;
   ctx.save();ctx.translate(lift*.45,-lift-change*.40);chefPath(ctx,left,fur);ctx.restore();
   ctx.save();ctx.translate(-lift*.45,-lift+change*.40);chefPath(ctx,right,fur);ctx.restore();
   if(panda&&!back)chefPath(ctx,'M146 263Q129 254 133 265Q134 274 146 267Q161 277 163 266Q162 253 148 262Z','#503027',chefInk,2.3);
   ctx.save();
   if(back){
    chefPath(ctx,'M45 153Q50 109 79 101Q88 81 114 88Q147 74 184 87Q214 80 229 99Q252 119 259 162Q271 193 255 231Q237 261 153 262Q68 263 49 231Q34 200 45 153Z',fur);
    chefPath(ctx,'M52 147Q35 133 44 114Q52 97 77 110Q85 125 78 136Z',panda?'#503027':shade);
    chefPath(ctx,'M224 112Q247 97 257 117Q267 139 251 150L225 136Z',panda?'#503027':shade);
    ctx.translate(-60,25);ctx.scale(.53,.53);chefDrawHat(ctx);
   }else{
    // The face and hat literally use the approved menu illustration, not a redraw.
    if(panda){ctx.translate(-60,25);ctx.scale(.53,.53);}
    else{ctx.translate(-767,28);ctx.scale(.68,.68);}
    ctx.save();ctx.clip(cut);ctx.drawImage(source,0,0);ctx.restore();
    if(panda)chefDrawHat(ctx);
    else chefPath(ctx,'M1201 295Q1215 306 1235 311Q1255 318 1282 323Q1318 320 1354 331',null,chefInk,6);
   }
   ctx.restore();ctx.restore();
  };
  const tex=new T.CanvasTexture(art);tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;
  return {art,tex,render};
 })();
 chefIllustrationCache.set(who,setup);
 return setup;
}

const X=tileWidth,Z=1, mint=0x339b91,cream=0xffe6bb,wood=0xb77340,amber=0xffbc48,ink=0x304c55;
const sx=x=>x*X, sz=y=>y*Z;
// Match the guest and serving anchors to table-two-seat.glb's seat centers and top surface.
const diningScale=[1.04,.94,.90];
const seatDepth=.620*diningScale[2],seatHeight=(.349+.045)*diningScale[1];
const furnitureMountY=.08;
const tableDepth=.412*diningScale[2],tableHeight=(.638+.069)*diningScale[1];
const servingSurfaceY=furnitureMountY+tableHeight+.006;
const plateScale=.39,plateDepth=.181;
// Eight hand-designed surface swatches share a single canvas and GPU texture source.
function kitchenFinishes(){
 const size=192,atlas=document.createElement('canvas');atlas.width=size*4;atlas.height=size*2;
 const ctx=atlas.getContext('2d');let seed=813;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const stroke=(pts,color,width)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();};
 const names=['stone0','stone1','stone2','garden','wood','plaster','enamel','timber'];
 const textures={};
 names.forEach((name,index)=>{
  const x=index%4*size,y=Math.floor(index/4)*size;ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,size,size);ctx.clip();
  ctx.fillStyle='#fcf7ed';ctx.fillRect(0,0,size,size);
  if(index<3){
   for(let i=0;i<12;i++){const u=rnd()*size,v=rnd()*size;ctx.fillStyle=i%2?'#dccfbd65':'#fffbefb0';ctx.beginPath();ctx.moveTo(u-21,v+8);ctx.lineTo(u+7,v-13);ctx.lineTo(u+38,v-10);ctx.lineTo(u+23,v+3);ctx.fill();}
   stroke([[6,16],[13,7],[67,6],[93,8]],'#fffdf5',4);
   const z=25+index*37;stroke([[0,z],[14,z+3],[23,z-4],[40,z-1]],'#bcab9880',2.8);
   stroke([[size,142-index*8],[173,135-index*8],[155,146-index*8]],'#c3b29e98',2);
  }else if(name==='garden'){
   ctx.fillStyle='#e6eee4';ctx.fillRect(0,0,size,size);
   for(let i=0;i<2;i++)for(let j=0;j<2;j++){
    ctx.save();ctx.translate(48+i*96,48+j*96);ctx.rotate(Math.PI/4);
    ctx.strokeStyle='#b7cabb';ctx.lineWidth=2;ctx.strokeRect(-32,-32,64,64);ctx.strokeRect(-28,-28,56,56);ctx.restore();
   }
   stroke([[1,1],[191,1],[191,191]],'#fff9df',4);
  }else if(name==='wood'||name==='timber'){
   for(let j=0;j<15;j++){
    const v=j*14+rnd()*5;ctx.strokeStyle=j%3?'#bd926e95':'#fff3d4';ctx.lineWidth=1.6+rnd()*1.5;
    ctx.beginPath();ctx.moveTo(-8,v);ctx.bezierCurveTo(48,v-9,86,v+12,122,v+1);ctx.quadraticCurveTo(164,v-5,202,v+2);ctx.stroke();
   }
   for(let j=0;j<3;j++){ctx.beginPath();ctx.ellipse(56,86,15-j*4,5-j,.03,0,Math.PI*2);ctx.strokeStyle='#a9806299';ctx.stroke();}
  }else if(name==='plaster'){
   for(let j=0;j<28;j++){const u=rnd()*size,v=rnd()*size;stroke([[u,v],[u+12,v-2],[u+22,v-1]],'#c8b69f55',2.3);}
  }else{
   stroke([[1,4],[191,4]],'#ffecd2',4);stroke([[191,189],[1,189]],'#bc8970',3);
   for(const [u,v] of [[14,5],[28,5],[191,58],[4,142],[151,188]])stroke([[u,v],[u+7,v-1]],'#ffe2b8',3.7);
  }
  for(let n=0;n<(index===5?420:100);n++){ctx.fillStyle=n%2?'#82695324':'#ffffffb0';ctx.fillRect(rnd()*size,rnd()*size,1+rnd()*3,1+rnd()*2);}
  ctx.restore();
 });
 const base=new T.CanvasTexture(atlas);base.colorSpace=T.SRGBColorSpace;
 names.forEach((name,i)=>{const tex=base.clone();tex.repeat.set((size-2)/atlas.width,(size-2)/atlas.height);tex.offset.set((i%4*size+1)/atlas.width,1-(Math.floor(i/4)*size+size-1)/atlas.height);tex.needsUpdate=true;textures[name]=tex;});
 return textures;
}
const finishes=kitchenFinishes();
const finishForColor=new Map([[0xb85639,'wood'],[0xa54a35,'wood'],[0xda6542,'enamel'],[0xb77340,'timber'],[0x925f45,'timber'],[0xa26448,'timber'],[0xf5c68c,'plaster'],[0xe3ae88,'plaster'],[0xd79775,'plaster'],[0x72b6a0,'garden'],[0x82bfa7,'garden'],[0xbb6749,'wood'],[0xe7a06a,'timber'],[0x85573f,'timber'],[0xb47a51,'timber'],[0x8c5744,'wood']]);
const mats=new Map();
function material(color){
 if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.72,map:finishes[finishForColor.get(color)]||null}));
 return mats.get(color);
}
const unitBox=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(1,18,12),round=new T.CylinderGeometry(1,1,1,28);
function shape(parent,geometry,color,x,y,z,w,h,d){
 const m=new T.Mesh(geometry,material(color));m.position.set(x,y,z);m.scale.set(w,h,d);
 m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
const box=(p,c,x,y,z,w,h,d)=>shape(p,unitBox,c,x,y,z,w,h,d);
const egg=(p,c,x,y,z,w,h,d)=>shape(p,ball,c,x,y,z,w,h,d);
const cyl=(p,c,x,y,z,r,h,rz=r)=>shape(p,round,c,x,y,z,r,h,rz);
const group=p=>{const g=new T.Group();p.add(g);return g;};
function plate(p,x,y,z){cyl(p,0xf0f0d8,x,y,z,.18,.04);cyl(p,0xfff9e7,x,y+.025,z,.145,.018);}
function seat(p,x,z){
 const g=group(p);g.position.set(x,0,z);
 for(const xx of [-.12,.12])for(const zz of [-.11,.11])box(g,wood,xx,.16,zz,.045,.32,.045);
 cyl(g,0xf4ae4f,0,.36,0,.22,.09,.19);return g;
}
function plant(p){
 cyl(p,0xcb7356,0,.18,0,.21,.34,.19);
 for(let i=0;i<7;i++){const a=i*.91;const leaf=egg(p,i%2?0x53af71:0x2e825e,Math.sin(a)*.15,.48,Math.cos(a)*.15,.09,.27,.085);leaf.rotation.z=-Math.sin(a)*.65;leaf.rotation.x=Math.cos(a)*.6;}
}
function table(p){
 for(const xx of [-.36,.36])for(const zz of [-.21,.21])box(p,wood,xx,.28,zz,.075,.54,.075);
 cyl(p,0xc98546,0,.56,0,.60,.105,tableDepth-.02);
 cyl(p,0xffcb79,0,tableHeight-.0325,0,.62,.065,tableDepth);
 for(const sign of [-1,1])seat(p,0,sign*seatDepth);
}
function carried(parent,item){
 if(!item)return;
 if(/^(raw|prep)-/.test(item)){ingredient(parent,item);return;}
 if(item==='soda'){cyl(parent,0x9ae3e8,0,.10,0,.078,.19);cyl(parent,cream,0,.20,0,.081,.018);return;}
 plate(parent,0,0,0);
 const food=item.replace(/^(meal|plated)-/,'');
 if(food==='rice'||food==='portions')egg(parent,food==='rice'?0xe8b15a:cream,0,.065,0,.128,.07,.115);
 if(food==='burger'){cyl(parent,0x784532,0,.065,0,.125,.05);egg(parent,0xf4b45a,0,.105,0,.14,.07,.14);}
 if(food==='pizza'){cyl(parent,0xdc8340,0,.05,0,.14,.035);for(const x of [-.06,.04])cyl(parent,0xce5941,x,.076,0,.034,.016);}
 if(food==='fries')for(let i=0;i<4;i++)box(parent,amber,(i-1.5)*.04,.09,0,.027,.055,.17);
 if(item.startsWith('meal-')){const cup=group(parent);cup.position.set(.16,.02,.07);carried(cup,'soda');}
 if(food==='dirty')egg(parent,0x966d4f,.02,.046,0,.08,.012,.055);
}
// Item origins sit on their support surface. Instances share the recipe meshes.
const carryModels=new Map();
function revolved(profile){
 return new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),28);
}
const servingPlate=revolved([[.001,0],[.245,0],[.340,.018],[.424,.048],[.448,.065],[.454,.082],[.446,.095],[.417,.099],[.340,.055],[.272,.038],[.001,.038]]);
const soupBowl=revolved([[.001,0],[.11,0],[.148,.019],[.205,.10],[.233,.16],[.238,.176],[.229,.180],[.212,.167],[.180,.106],[.117,.025],[.001,.025]]);
const soupRim=revolved([[.218,.169],[.232,.181],[.239,.177]]);
const dishStripe=revolved([[.414,.098],[.428,.101],[.442,.098]]);
const tumbler=revolved([[.001,0],[.077,0],[.101,.016],[.107,.057],[.124,.211],[.120,.231],[.109,.230],[.103,.211],[.001,.204]]);
const drinkRim=revolved([[.115,.216],[.126,.223],[.125,.236],[.108,.236],[.106,.225]]);
const boardLip=revolved([[.001,0],[.36,0],[.396,.028],[.393,.045],[.362,.052],[.001,.052]]);
function softenedCut(){
 const path=new T.Shape();
 path.moveTo(-.34,-.42);path.lineTo(.34,-.42);path.quadraticCurveTo(.42,-.42,.42,-.34);path.lineTo(.42,.34);
 path.quadraticCurveTo(.42,.42,.34,.42);path.lineTo(-.34,.42);path.quadraticCurveTo(-.42,.42,-.42,.34);
 path.lineTo(-.42,-.34);path.quadraticCurveTo(-.42,-.42,-.34,-.42);
 const geom=new T.ExtrudeGeometry(path,{depth:.84,bevelEnabled:true,bevelThickness:.08,bevelSize:.075,bevelSegments:2,curveSegments:2});
 geom.translate(0,0,-.42);return geom;
}
const cutForm=softenedCut();
const morsel=(parent,tint,x,y,z,w,h,d)=>shape(parent,cutForm,tint,x,y,z,w,h,d);
let colaCupMaterial;
function colaWrap(){
 if(colaCupMaterial)return colaCupMaterial;
 const label=document.createElement('canvas');label.width=256;label.height=128;const ctx=label.getContext('2d');
 // The red cup is the same in the chef's paws and on the dining table.
 const draw=(im=null)=>{
  ctx.fillStyle='#d8252f';ctx.fillRect(0,0,256,128);
  for(const x of [0,128]){
   ctx.save();ctx.translate(x,0);
   if(im)ctx.drawImage(im,8,138,524,281,0,21,128,79);
   else{
    ctx.beginPath();ctx.moveTo(0,80);ctx.bezierCurveTo(65,98,73,51,128,55);
    ctx.lineWidth=9;ctx.strokeStyle='#fff4e2';ctx.stroke();
    ctx.fillStyle='#fff6e7';ctx.font='italic 700 22px Georgia';ctx.textAlign='center';ctx.fillText('Coca-Cola',62,60);
   }
   ctx.restore();
  }
 };
 draw();const map=new T.CanvasTexture(label);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 colaCupMaterial=new T.MeshStandardMaterial({map,color:0xffffff,roughness:.76});
 // Reuse the exact logo art already supplied for the dispenser.
 fetch('/art/station-soda.svg?v=cola-red-3').then(r=>r.text()).then(svg=>{
  const src=svg.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)?.[0];if(!src)return;
  const logo=new Image();logo.onload=()=>{draw(logo);map.needsUpdate=true;};logo.src=src;
 }).catch(()=>{});
 return colaCupMaterial;
}
function sodaGlass(parent,x=0,y=0,z=0){
 const g=group(parent);g.position.set(x,y,z);g.name='CocaColaCup';
 shape(g,tumbler,0xcd202b,0,0,0,1,1,1).material=colaWrap();
 const rim=shape(g,drinkRim,0xfff4dd,0,0,0,1,1,1);rim.name='CreamCupLip';
 cyl(g,0x633126,0,.215,0,.103,.010);
 for(const [x,z] of [[-.034,-.015],[.024,.027]]){
  const ice=morsel(g,0xf0d8b0,x,.219,z,.040,.020,.036);ice.rotation.y=.48;
 }
 const straw=cyl(g,0xfff5e6,.048,.266,-.027,.011,.113);straw.rotation.z=-.16;
 for(const y of [-.035,.018,.047])cyl(straw,0xe34749,0,y/.113,0,1.07,.093);
 return g;
}
function carryIngredient(parent,item){
 const [stage,kind]=item.split('-'),raw=stage==='raw';
 const g=group(parent);g.name=raw?'WholeIngredient':'CutIngredient';g.position.y=.052;
 if(raw&&kind==='grain'){
  g.name='RawRiceSack';egg(g,0xd6a36d,0,.092,0,.143,.104,.134);cyl(g,0x9e6946,0,.169,0,.095,.045);cyl(g,0xfff1c3,0,.179,0,.078,.018);
  for(let i=0;i<7;i++){const a=i*2.4;egg(g,0xffe4a2,Math.cos(a)*.068,.189,Math.sin(a)*.058,.024,.011,.012);}
 }else if(raw&&kind==='veg'){
  g.name='WholeLettuceHead';egg(g,0x87ac48,0,.13,0,.174,.145,.146);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const leaf=egg(g,[0x719b42,0x8cb74f,0xa5c763][i%3],Math.cos(a)*.109,.132,Math.sin(a)*.09,.102,.117,.070);leaf.rotation.set(Math.sin(a)*.46,-a,-Math.cos(a)*.55);}
  for(let i=0;i<4;i++){const a=i*Math.PI/2;const curl=egg(g,0xb4d175,Math.cos(a)*.055,.232,Math.sin(a)*.051,.070,.042,.055);curl.rotation.y=a;}
  cyl(g,0xe8dfb5,0,.016,0,.056,.035);
 }else if(raw&&kind==='meat'){
  const leg=group(g);leg.name='BoneInDrumstick';leg.rotation.y=-.36;
  egg(leg,0xaf4f43,-.073,.128,0,.169,.125,.116);
  egg(leg,0xd87560,-.103,.158,.022,.130,.093,.099);
  egg(leg,0xf4d7a6,.118,.102,-.004,.142,.052,.046);
  for(const z of [-.053,.044])egg(leg,0xffecc9,.236,.11,z,.047,.059,.043);
  egg(leg,0xf8bc99,-.173,.218,.018,.064,.017,.028);
 }else if(!raw&&kind==='meat'){
  g.name='CutSteak';
  for(const [x,z,yaw] of [[-.095,.038,-.34],[.105,-.043,.42]]){
   const steak=group(g);steak.position.set(x,.068,z);steak.rotation.y=yaw;
   egg(steak,0x994038,0,0,0,.124,.043,.092);egg(steak,0xd67b64,.004,.023,0,.114,.030,.086);
   const fat=egg(steak,0xf9cb9d,-.019,.052,0,.012,.006,.070);fat.rotation.y=.44;
  }
 }else if(!raw&&kind==='veg'){
  g.name='CutLettuceLeaves';
  for(let i=0;i<7;i++){const a=i*2.4,leaf=group(g);leaf.rotation.y=a;leaf.position.set(Math.cos(a)*.095,.026+(i%3)*.025,Math.sin(a)*.082);egg(leaf,i%2?0x6ba14b:0x9dca5e,0,.025,0,.068,.026,.115).rotation.x=(i%3-1)*.30;box(leaf,0xc3d888,0,.043,-.035,.013,.011,.108);}
 }else if(!raw&&kind==='potato'){
  g.name='RawPotatoSticks';
  for(let i=0;i<7;i++){const bit=morsel(g,i%2?0xf7d689:0xffe4a2,(i%4-1.5)*.066,i<4?.034:.084,i<4?-.024:.032,.051,.049,.182+(i%3)*.018);bit.rotation.y=(i%4-1)*.20;}
 }else if(raw){
  const tuber=egg(g,0xd89d45,0,.13,0,.205,.133,.143);tuber.rotation.y=-.32;
  for(const [x,z] of [[-.08,.045],[.074,-.02],[.042,.084]])egg(g,0xae7538,x,.245-Math.abs(z)*.35,z,.014,.007,.012);
 }else{
  const colors=kind==='veg'?[0x62b348,0xa2d95d]:kind==='meat'?[0xc75a58,0xe28b76]:[0xf1c267,0xffdd8b];
  const pieces=[[-.108,-.068,.12], [.058,-.080,-.43], [-.095,.076,.56],[.087,.068,.22],[.005,-.008,-.21]];
  pieces.forEach(([x,z,angle],i)=>{const y=i===4?.120:.057;
   const bit=morsel(g,colors[i%2],x,y,z,kind==='potato'?.066:.109,kind==='veg'?.061:.083,kind==='potato'?.151:.087);bit.rotation.y=angle;
   if(kind==='veg')box(bit,0xb2de7b,0,.50,.08,.16,.065,.83);
  });
 }
}
function cookedTopping(parent,menu,inPan=false){
 const p=group(parent);p.name='FoodOnPlate';p.position.y=.033;
 const food=dishes[menu],variant=food?.style;
 if(menu==='beefCurryRice'){
  p.userData.art='BeefCurryRice';
  const y=inPan?.036:.066;
  const sauce=egg(p,0x9b4c23,.065,y,0,.178,.037,.152);sauce.name='GlossyCurrySauce';
  sauce.material=new T.MeshStandardMaterial({color:0x9b4c23,roughness:.34});
  const rice=egg(p,0xffecd4,-.114,y+.032,0,.113,.075,.142);rice.name='SteamedRiceMound';
  for(let i=0;i<20;i++){
   const angle=i*2.4,r=Math.sqrt(i/20)*.09;
   egg(p,i%3?0xfff1d9:0xfadcb2,-.114+Math.cos(angle)*r,y+.109-r*.42,Math.sin(angle)*r*1.23,.018,.012,.011).rotation.y=angle;
  }
  for(const [i,[x,z]] of [[.047,-.084],[.137,.05],[.057,.092],[.141,-.063],[.197,-.009],[.003,-.01]].entries()){
   const potato=i%2===1;
   const chunk=morsel(p,potato?0xf6bf5e:0x653528,x,y+.046,z,potato?.073:.101,.056,.066);
   chunk.name=potato?'GoldenPotatoCube':'BraisedBeefChunk';
   chunk.rotation.y=i*.63;
  }
 }else if(menu==='riceMix'){
  p.userData.art='GoldenHouseFriedRice';const y=inPan?.048:.103;
  const mound=egg(p,0xe6a744,0,y,0,.227,.084,.164);mound.name='GoldenFriedRiceMound';
  for(let i=0;i<35;i++){
   const a=i*2.4,r=.023+Math.sqrt(i/34)*.181;
   const h=y+.084*Math.sqrt(1-(r/.226)**2);
   const grain=egg(p,[0xf9ca68,0xf5dc91,0xffe2a2][i%3],Math.cos(a)*r,h,Math.sin(a)*r*.74,.025,.012,.014);
   grain.name='ToastedRiceGrain';grain.rotation.y=a;
  }
  for(const [i,[x,z]] of [[-.11,-.068],[.10,-.049],[.04,.096],[-.11,.066],[.128,.061],[.055,-.096],[-.028,.041],[.017,-.021],[-.044,-.097]].entries()){
   const c=morsel(p,[0x763528,0x5ea447,0xffcd69][i%3],x,y+.082,z,i%3===0?.062:.046,.041,.045);
   c.name=['SearedBeefBite','ChoppedLeaf','PotatoDice'][i%3];c.rotation.y=i*.72;
  }
 }else if(variant==='stew'){
  p.userData.art='ChunkyBeefStew';const y=inPan?.062:.151;
  if(!inPan){shape(p,soupBowl,0xf0d7b0,0,0,0,1,1,1);shape(p,soupRim,0x874b36,0,0,0,1,1,1);}
  cyl(p,0xa65432,0,y-.016,0,inPan?.265:.206,.037);
  for(const [i,[x,z]] of [[-.15,-.025],[-.086,.108],[-.02,-.095],[.018,.034],[.097,-.036],[.11,.087],[-.091,-.084],[.016,.128]].entries()){
   const cut=morsel(p,i%3===0?0x7b4432:i%3===1?0xf0bd67:0x6a9e4f,x,y+.043,z,i%3===0?.105:.079,.074,.079);cut.rotation.y=i*.63;
  }
 }else if(variant==='soup'){
  p.userData.art='VegetableSoup';
  const surface=inPan?.058:.156,depth=inPan?.013:.039;
  if(!inPan){shape(p,soupBowl,0xeaf1df,0,0,0,1,1,1);shape(p,soupRim,0x458d79,0,0,0,1,1,1);}
  const broth=cyl(p,0xe89b4c,0,surface-depth/2,0,inPan?.25:.203,depth);
  broth.name='AmberBroth';broth.material=new T.MeshStandardMaterial({color:0xe8a552,roughness:.28,metalness:.04});
  const garnish=group(p);garnish.name='FloatingSoupVegetables';
  [[-.10,.083],[.12,-.043],[.015,-.096],[.017,.094],[-.13,-.04],[.095,.076]].forEach(([x,z],i)=>{
   const leaf=egg(garnish,i%2?0x83ba54:0x528c45,x,surface+.014,z,.040,.014,.058);leaf.rotation.y=i*1.6;
   if(i%2===0){const root=morsel(garnish,food.ingredients.includes('potato')?0xffdd8e:0xf18d47,x+.045,surface+.018,z-.021,.049,.036,.041);root.rotation.y=i;}
  });
  if(inPan)for(let i=0;i<5;i++){const bubble=egg(p,0xffd899,Math.cos(i*2.4)*.18,surface+.013,Math.sin(i*2.4)*.16,.018,.011,.018);bubble.name='SimmerBubble';}
 }else if(menu==='vegStir'||menu==='beefVegStir'||menu==='beefPotatoStir'){
  const leafy=menu!=='beefPotatoStir',beef=menu!=='vegStir';
  p.userData.art=!beef?'CrispRuffledLeaves':leafy?'SearedBeefAndGreens':'SearedBeefAndGoldenPotatoes';
  if(leafy){
   const layout=beef?[[-.17,-.025],[-.116,-.112],[.021,-.131],[.156,-.097],[.179,.041],[.123,.113]]:[[-.17,-.029],[-.127,-.112],[.014,-.133],[.143,-.092],[.174,.035],[.11,.112],[-.052,.12],[-.093,.021],[.047,.025]];
   for(const [i,[x,z]] of layout.entries()){
    const leaf=group(p);leaf.name='BokChoyLeaf';leaf.position.set(x,.057+(i%3)*.018,z);
    leaf.rotation.y=i*2.4+.5;
    const color=[0x34703c,0x5c9c41,0x79aa4b][i%3];
    egg(leaf,color,0,.028,.025,.067,.022,.097).rotation.x=.30;
    egg(leaf,color,-.034,.025,.035,.044,.019,.061).rotation.z=-.19;
    egg(leaf,color,.037,.033,.045,.045,.019,.062).rotation.z=.19;
    egg(leaf,0xc9da83,0,.053,-.024,.017,.010,.084).rotation.x=-.16;
    for(const side of [-1,1])egg(leaf,0xb5cf72,side*.024,.051,.021,.009,.005,.034).rotation.y=side*.68;
   }
  }else{
   for(const [i,[x,z]] of [[-.161,-.044],[-.107,-.113],[.018,-.124],[.143,-.093],[.175,.027],[.118,.114]].entries()){
    const c=morsel(p,i%2?0xeab357:0xffd67c,x,.065+(i%2)*.024,z,.077,.067,.071);
    c.name='GoldenPotatoCube';c.rotation.y=.41*i;
    box(c,0xdda049,.04,.52,0,.60,.029,.46);
   }
  }
  if(beef)for(const [i,[x,z,a,y]] of [[-.108,.05,.58,.112],[-.014,-.021,.39,.139],[.091,-.053,.42,.127],[.068,.074,.61,.104],[-.073,.104,.8,.091]].entries()){
   const strip=group(p);strip.name='SearedBeefStrip';strip.position.set(x,y,z);strip.rotation.y=a;
   egg(strip,0x542a20,0,0,0,.091,.032,.040);
   egg(strip,i%2?0xa85a3b:0xb66a45,.002,.019,0,.084,.024,.036);
   const edge=egg(strip,0xe1a573,-.006,.018,-.027,.073,.012,.011);edge.rotation.y=.04;
   for(const offset of [-.045,0,.045]){
    const mark=egg(strip,0x633024,offset,.041,0,.009,.003,.027);mark.rotation.y=-.33;
   }
  }
 }else if(menu==='steak'){
  p.userData.art='PanSearedSteak';const steak=group(p);steak.rotation.y=-.17;
  egg(steak,0x663222,0,.064,0,.202,.070,.131);
  egg(steak,0x9d5140,.003,.107,0,.188,.049,.118);
  for(const x of [-.102,-.051,.004,.056,.101]){const sear=egg(steak,0x602f24,x,.147,-.007,.016,.010,.077);sear.rotation.y=.53;}
  for(const [x,z] of [[-.12,-.079],[.14,.082],[.13,.11]])egg(steak,0x649d4d,x,.143,z,.033,.017,.021);
  egg(steak,0xf2cb82,-.11,.14,.084,.040,.017,.020);
 }else if((food?.station==='rice'&&menu!=='wokFries')||menu==='portions'){
  p.userData.art='FriedRice';
  egg(p,menu==='portions'?0xffedc9:0xe6aa4a,0,.086,0,.233,.092,.177);
  for(let i=0;i<12;i++){
   const angle=i*2.40,r=.042+Math.sqrt(i/11)*.131,x=Math.cos(angle)*r,z=Math.sin(angle)*r*.73;
   const grain=egg(p,i%4===0?0xffda7d:0xf1bf61,x,.17-r*.25,z,.036,.025,.022);grain.rotation.y=angle;
  }
  for(const [i,[x,z]] of [[-.09,-.06],[.09,-.01],[0,.09],[.14,.07],[-.14,.03],[.025,-.09]].entries()){
   const palette={veg:0x4b9b4d,meat:0xab5341,potato:0xffd675},parts=dishes[menu]?.ingredients||[];const y=.184-.17*Math.hypot(x,z);
   const grain=egg(p,parts.length?palette[parts[i%parts.length]]:cream,x,y,z,.046,.026,.034);grain.rotation.y=i*.8;
  }
 }else if(menu==='burger'){
  cyl(p,0xe7a354,0,.038,0,.182,.075);egg(p,0x5d9f44,0,.079,0,.205,.031,.183);
  cyl(p,0x77432f,0,.115,0,.183,.062);
  const cheese=morsel(p,0xffc751,0,.15,0,.282,.022,.27);cheese.rotation.y=.26;
  egg(p,0xeab362,0,.196,0,.193,.095,.168);
  for(const [x,z] of [[-.075,.038],[.068,.052],[.031,-.070]])egg(p,0xffe0a2,x,.275,z,.018,.008,.009);
 }else if(menu==='pizza'){
  cyl(p,0xc5803c,0,.032,0,.246,.058);cyl(p,0xf1b850,0,.065,0,.221,.027);
  for(const [x,z] of [[.10,0],[-.093,.059],[-.052,-.108]])cyl(p,0xc44d3b,x,.088,z,.052,.022);
  egg(p,0x538f4b,.064,.092,.112,.040,.012,.020);
 }else if(menu==='fries'||menu==='wokFries'){
  p.userData.art='GoldenFries';
  for(let i=0;i<9;i++){const chip=morsel(p,i%3?0xf6bd49:0xffdc73,(i%4-1.5)*.063,i<4?.039:.092,i<4?0:.024,.056,.062,.240+(i%3)*.030);chip.rotation.y=i<4?(i-2)*.09:(i-5)*.39;}
 }
}
function matchingCarryTray(parent){
 const tray=shape(parent,servingPlate,0xd39b61,0,0,0,1,.53,1);
 tray.name='MatchingCarryTray';
 shape(parent,dishStripe,0xf4cb88,0,.003,0,1,.53,1);
 return tray;
}
function carryModel(item){
 if(carryModels.has(item))return carryModels.get(item);
 const model=new T.Group();model.name='LiftedItem';model.userData.item=item;
 if(item==='cooked-rice'){
  model.name='BowlOfCookedRice';shape(model,soupBowl,0xecf1d9,0,0,0,1,1,1);shape(model,soupRim,0x529181,0,0,0,1,1,1);
  egg(model,0xffedc7,0,.153,0,.180,.062,.171);
  for(let i=0;i<11;i++){const a=i*2.4,rad=.022+i*.010;egg(model,0xfff5d8,Math.cos(a)*rad,.213-rad*.13,Math.sin(a)*rad,.025,.012,.014);}
 }else if(item==='soda'){
  matchingCarryTray(model);sodaGlass(model,0,.044,.09);
 }else if(item.startsWith('raw-')||item.startsWith('prep-')){
  matchingCarryTray(model);carryIngredient(model,item);
 }else{
  shape(model,servingPlate,0xfff6e6,0,0,0,1,1,1);
  shape(model,dishStripe,0x408b83,0,.003,0,1,1,1);
  if(item==='dirty'){
   egg(model,0x9f6039,-.037,.045,.025,.122,.009,.060);
   for(const [x,z] of [[.14,.075],[.07,-.09],[-.15,-.055]])egg(model,0xc68b4b,x,.050,z,.033,.019,.026);
  }else if(item!=='plate'){
   const combo=item.startsWith('meal-'),food=group(model);
   if(combo){food.position.x=-.102;const drink=group(model);drink.position.set(.246,.052,-.09);drink.scale.setScalar(.86);sodaGlass(drink);}else food.scale.setScalar(1.12);
   cookedTopping(food,item.replace(/^(meal|plated)-/,''));
  }
 }
 carryModels.set(item,model);return model;
}
// Keep the actual short paw meshes on their native shoulder pivots. Instead of
// fabricating a bridge from shoulder to item, place a slightly smaller item
// where their arms reach naturally.
function compactCarryPose(item){
 if(!item)return {y:.34,z:.34,scale:.74};
 if(item==='cooked-rice')return {y:.319,z:.327,scale:.76};
 return {y:.336,z:.408,scale:1.10};
}
function setupLift(a){
 const socket=group(a.rig);socket.name='FrontCarry';
 const arms=['Left','Right'].map((side,i)=>{
  const arm=a.rig.getObjectByName(side+'Arm'),paw=a.rig.getObjectByName(side+'Paw');
  if(!arm||!paw)return null;
  return {arm,paw,sign:i?1:-1,pos:arm.position.clone(),rot:arm.quaternion.clone(),
   aim:paw.position.clone().normalize(),target:new T.Vector3()};
 }).filter(Boolean);
 const wash=group(a.rig);wash.name='HandWashKit';wash.visible=false;
 const plate=group(wash);plate.name='SingleScrubPlate';plate.position.set(-.040,.334,.307);plate.rotation.x=.49;
 shape(plate,servingPlate,0xfff2dd,0,0,0,.54,.54,.54);shape(plate,dishStripe,0x72ad9d,0,.003,0,.54,.54,.54);
 const sponge=morsel(wash,0xffcb5a,0,0,0,.097,.046,.071);sponge.name='SoftYellowSponge';
 const suds=Array.from({length:7},(_,i)=>{
  const b=egg(wash,i%2?0xe9fffb:0xc0eee9,0,0,0,.026,.023,.027);b.name='ScrubFoam';return b;
 });
 a.lift={socket,arms,posing:false,rest:new T.Vector3(0,.34,.34),wash,plate,sponge,suds,washHand:new T.Vector3()};
 showHeld(a,a.held);
}
function showHeld(a,item){
 a.scooping=a.held==='plate'&&item?.startsWith('plated-')?performance.now():null;
 a.held=item;const lift=a.lift;if(!lift)return;
 const pose=compactCarryPose(item);
 lift.rest.set(0,pose.y,pose.z);lift.socket.position.copy(lift.rest);
 lift.socket.clear();
 if(item){const itemModel=carryModel(item).clone(true);itemModel.scale.setScalar(pose.scale);lift.socket.add(itemModel);}
}
function resetLiftPose(lift){
 if(!lift?.posing)return;
 for(const {arm,pos,rot} of lift.arms){arm.position.copy(pos);arm.quaternion.copy(rot);}
 lift.posing=false;
}
function animateLift(a,working){
 const lift=a.lift;if(!lift)return;
 const up=!!a.held&&!working;lift.socket.visible=up;
 if(!up)return;
 lift.socket.position.copy(lift.rest);
 lift.posing=true;
}
function carryGrip(lift,item){
 const bowl=item==='cooked-rice';
 for(const {arm,sign,aim,target} of lift.arms){
  // Tuck inward, with no stretching, scaling or moving the shoulder.
  target.set(sign*(bowl?-.115:-.038),-.028,.108).normalize();
  arm.quaternion.setFromUnitVectors(aim,target);
 }
}
// Soft cocoa contour: thin back-face shells follow the articulated 3D silhouettes.
const chefInkOutline=new T.MeshBasicMaterial({color:0x563426,side:T.BackSide});
export function addChefInkSilhouette(rig){
 const hulls=[];
 rig.traverse(o=>{
  if(!o.isMesh)return;
  const n=o.name, factor=/^RoundedHead/.test(n)?1.028:/^ToqueBand/.test(n)?1.035:
   /^Ear/.test(n)&&!/^EarCenter/.test(n)?1.035:/^(Body|LeftPaw|RightPaw|LeftToe|RightToe)/.test(n)?1.028:0;
  if(factor)hulls.push([o,factor]);
 });
 for(const [part,factor] of hulls){
  const edge=new T.Mesh(part.geometry,chefInkOutline);edge.name='MenuInkContour';edge.scale.setScalar(factor);part.add(edge);
 }
}
function attachHat(rig){
 const head=rig.getObjectByName('Head');
 if(!head)return;
 let present=false;head.traverse(n=>{if(/hat|toque/i.test(n.name))present=true;});
 if(present)return;
 const hat=group(head);hat.name='KitchenToque';
 const mesh=rig.getObjectByName('RoundedHead');
 mesh?.geometry?.computeBoundingBox();
 const top=mesh?.geometry?.boundingBox?.max.y||.40;
 hat.position.set(0,top-.018,-.016);
 cyl(hat,0xf6ede1,0,.039,0,.19,.078,.14);
 egg(hat,0xfffcf3,0,.112,-.006,.223,.085,.16);
 for(let i=0;i<6;i++)egg(hat,0xfffbef,Math.cos(i*Math.PI/3)*.142,.105,Math.sin(i*Math.PI/3)*.098,.076,.061,.071);
}
// The countertop runs to a shared cell edge only where another workstation meets it.
function paving(parent,x,z,w,d,tint,seed){
 // Six-sided, clipped sandstone flags. The shallow bevel catches the window light.
 const cut=.06+((seed*37)%7)*.013;
 const path=new T.Shape();
 path.moveTo(-w/2+cut,-d/2);path.lineTo(w/2-.04,-d/2);path.lineTo(w/2,-d/2+.05);
 path.lineTo(w/2,d/2-cut);path.lineTo(w/2-cut,d/2);path.lineTo(-w/2+.038,d/2);
 path.lineTo(-w/2,d/2-.05);path.lineTo(-w/2,-d/2+cut);path.closePath();
 const geometry=new T.ExtrudeGeometry(path,{depth:.03,bevelThickness:.012,bevelSize:.012,bevelSegments:1,curveSegments:1});
 geometry.rotateX(-Math.PI/2);
 const uv=geometry.attributes.uv,vertices=geometry.attributes.position;
 for(let i=0;i<uv.count;i++)uv.setXY(i,T.MathUtils.clamp(vertices.getX(i)/w+.5,0,1),T.MathUtils.clamp(vertices.getZ(i)/d+.5,0,1));
 const key=tint+'-stone-'+seed%3;
 if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color:tint,roughness:.92,map:finishes['stone'+seed%3]}));
 const stone=new T.Mesh(geometry,mats.get(key));stone.position.set(x,.039,z);
 stone.receiveShadow=true;parent.add(stone);
}
function lantern(parent,x,y,z){
 const g=group(parent);g.position.set(x,y,z);
 box(g,0x734638,0,.30,-.10,.095,.56,.12);box(g,0x734638,0,.52,.05,.10,.075,.31);
 const glow=new T.Mesh(new T.CylinderGeometry(.08,.15,.24,8),new T.MeshStandardMaterial({color:0xffd78b,emissive:0xffa94c,emissiveIntensity:.45}));
 glow.position.set(0,.30,.17);g.add(glow);
 for(const h of [.16,.43])cyl(g,0x934d32,0,h,.17,.15,.05);
}
function crateSign(g,type){
 const texture=document.createElement('canvas');texture.width=96;texture.height=96;
 const ctx=texture.getContext('2d');ctx.fillStyle='#fff0c9';ctx.fillRect(0,0,96,96);
 ctx.strokeStyle='#945d3e';ctx.lineWidth=7;ctx.strokeRect(3.5,3.5,89,89);
 ctx.font='62px Apple Color Emoji, system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 const icon=new Image();icon.onload=()=>{ctx.drawImage(icon,9,9,78,78);map.needsUpdate=true;};icon.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(artIcon(type));
 const map=new T.CanvasTexture(texture);map.colorSpace=T.SRGBColorSpace;
 const placard=new T.Mesh(new T.PlaneGeometry(.33,.33),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
 placard.rotation.x=-.32;placard.position.set(0,1.06,-.22);g.add(placard);box(g,wood,0,.93,-.25,.045,.3,.04);
}
function worktop(g,neighbors){
 const {n,e,s,w}=neighbors;
 const x0=w?-X/2:-X/2+.07,x1=e?X/2:X/2-.07,z0=n?-Z/2:-Z/2+.07,z1=s?Z/2:Z/2-.07;
 const x=(x0+x1)/2,z=(z0+z1)/2,width=x1-x0,depth=z1-z0;
 box(g,0x9e6244,x,.10,z,width,.18,depth-.03);
 box(g,0xb85639,x,.39,z,width,.47,depth-.02);
 box(g,0xda6542,x,.66,z,width,.10,depth);
 if(!s)for(const dx of [-.34,.34]){
  box(g,0xa54a35,dx,.38,z1-.009,.59,.29,.031);box(g,0xeeb764,dx,.46,z1+.011,.17,.035,.033);
 }
 for(const [open,end] of [[!w,x0],[!e,x1]])if(open)box(g,0xd89b65,end,.39,z,.026,.46,depth-.054);
}
function ingredient(g,item){
 if(/^(raw|prep)-(veg|meat|potato|grain)$/.test(item)){const meat=group(g);meat.scale.setScalar(.72);carryIngredient(meat,item);return;}
 const type=item?.split('-')[1]||'veg',color=({veg:0x55b765,meat:0xc86763,potato:0xedbd63})[type];
 if(item?.startsWith('prep-')){for(let i=0;i<5;i++)box(g,color,(i%3-1)*.08,.041,Math.floor(i/3)*.07,.062,.075,.056);}
 else {egg(g,color,0,.09,0,.15,.102,.105);if(type==='veg')egg(g,0x3a9458,.05,.15,0,.09,.077,.066);}
}
function prepFurniture(g,k){
 if(k==='board'){
  box(g,0xaa6342,0,.735,0,.89,.065,.53);box(g,0xe6b478,0,.778,0,.87,.036,.51);
  const knife=group(g);knife.name='RestingKnife';
  box(knife,0xa4bab9,.26,.83,-.12,.27,.09,.028);box(knife,0x594b43,.45,.835,-.12,.14,.043,.042);
 }else{
  crateSign(g,crates[k]);
  for(const [i,type] of [crates[k],crates[k],crates[k]].entries()){
   const crate=group(g);crate.position.set((i-1)*.46,.715,0);
   box(crate,wood,0,.045,0,.43,.09,.46);for(const side of [-1,1])box(crate,0xe1ae72,0,.10,side*.21,.44,.13,.032);
   ingredient(crate,'raw-'+type);
  }
 }
}
function plateRack(parent,limit){
 const rack=group(parent);rack.name='PlateStorageRack';
 // Scale around the worktop so the smaller rack stays seated on the counter.
 rack.scale.set(.72,.74,.76);rack.position.y=.71*(1-.74);
 const frame=0x339b91,edge=0x76b9a4;
 // Open fronts and a shallower upper shelf keep both tiers readable from above.
 for(const x of [-.68,.68])for(const z of [-.32,.33]){
  box(rack,frame,x,1.16,z,.065,.96,.065);
  box(rack,0xffd9a1,x,1.65,z,.083,.055,.083);
 }
 for(const [tier,y,z,depth] of [[0,.77,.035,.79],[1,1.20,-.055,.61]]){
  const shelf=group(rack);shelf.name='PlateShelf'+tier;
  box(shelf,0xb77340,0,y-.035,z,1.43,.075,depth);
  box(shelf,0xffe6bb,0,y+.01,z,1.30,.025,depth-.09);
  box(shelf,edge,0,y-.009,z+depth/2,1.43,.065,.045);
  for(const x of [-.68,.68])box(shelf,frame,x,y+.055,z,.055,.09,depth);
  box(shelf,frame,0,y+.10,z-depth/2,1.38,.16,.045);
 }
 box(rack,frame,0,1.57,-.32,1.45,.18,.075);
 box(rack,0xffe6bb,0,1.57,-.272,.44,.145,.025);
 const emblem=group(rack);emblem.name='PlateStorageSign';
 emblem.position.set(0,1.57,-.251);emblem.rotation.x=Math.PI/2;
 cyl(emblem,0x339b91,0,0,0,.061,.008);
 cyl(emblem,0xfff9e7,0,.006,0,.047,.012);
 const plates=[];
 for(let i=0;i<Math.min(limit,4);i++){
  const slot=i,tier=Math.floor(slot/2);
  const dish=carryModel('plate').clone(true);dish.name='StoredCleanPlate'+i;
  dish.position.set(slot%2?.31:-.31,tier?1.227:.797,tier?-.035:.10);
  dish.scale.set(.57,.68,.57);rack.add(dish);plates.push(dish);
 }
 return plates;
}
function wallPanel(parent,x,z,width,depth,height,tint=0xe6ba91){
 const g=group(parent);g.position.set(x,.075,z);
 box(g,0x8c5744,0,.075,0,width,.15,depth);
 box(g,tint,0,(height+.12)/2,0,width,height-.12,depth-.013);
 box(g,0xffdaa4,0,height-.025,0,width,.082,depth+.018);
 return g;
}
function counter(p,k){
 const base={soda:0x4f9fb1,rice:0xe77e49,burger:0xc15442,pizza:0xdb874a,fries:0xf1b344,sink:0x62a3ac,serve:mint}[k]||mint;
 box(p,wood,0,.11,0,1.32,.18,.73);box(p,base,0,.42,0,1.37,.54,.79);box(p,cream,0,.74,0,1.46,.115,.85);
 for(const xx of [-.32,.32]){box(p,base,xx,.44,.41,.57,.39,.035);box(p,amber,xx,.55,.445,.16,.04,.035);}
 if(k==='scoop'){cyl(p,0xc56a42,0,.96,0,.34,.29);egg(p,0xf8edc5,0,1.12,0,.32,.10,.30);const spoon=box(p,wood,.29,1.23,.02,.055,.42,.055);spoon.rotation.z=-.48;}
 if(k==='rice'||k==='burger'){cyl(p,0xefab47,0,.845,0,.37,.08);cyl(p,ink,0,.92,0,.33,.085);box(p,wood,.38,.97,0,.27,.07,.075);for(let i=0;i<7;i++)egg(p,k==='rice'?0xe9c464:0x89503a,Math.sin(i*2)*.16,1,Math.cos(i*2)*.14,.08,.04,.07);}
 if(k==='soda'){box(p,0x4887b1,0,1.14,0,.65,.63,.37);box(p,0x9ad9df,0,1.24,.20,.51,.29,.04);for(const x of [-.16,.16])cyl(p,ink,x,1.02,.26,.048,.12);cyl(p,0xf1c97f,.13,.87,.30,.092,.16);}
 if(k==='pizza'){box(p,0xdf8b65,0,1.14,0,.90,.64,.60);box(p,ink,0,1.11,.31,.65,.35,.035);cyl(p,amber,0,.99,.26,.22,.04);}
 if(k==='fries'){box(p,ink,0,.95,0,.53,.25,.48);for(let i=0;i<8;i++)box(p,amber,Math.sin(i*1.8)*.18,1.12,Math.cos(i)*.15,.05,.29,.05);}
 if(k==='sink'){cyl(p,ink,0,.805,0,.27,.035,.2);cyl(p,0x81d1dc,0,.829,0,.23,.025,.16);box(p,ink,0,1,-.29,.045,.34,.045);box(p,ink,0,1.16,-.19,.045,.045,.2);}
 if(k==='serve'){plate(p,-.22,.82,.04);cyl(p,amber,.27,.85,.05,.11,.10);}
}
function guestMesh(p,fox){
 const g=group(p),fur=fox?0xf6a361:0xf1cda5;
 egg(g,fox?0x509fb1:0xbd73a5,0,.35,0,.23,.25,.20);
 egg(g,fur,0,.69,.02,.29,.25,.24);
 for(const x of [-.16,.16]){
  egg(g,fur,x,.91,0,.074,fox?.11:.21,.07);
  egg(g,0x342b36,x*.67,.70,.237,.024,.029,.018);
  egg(g,fur,x,.10,.06,.093,.07,.13);
 }
 egg(g,0xb87465,0,.63,.263,.043,.029,.024);
 const paws=[-.18,.18].map(x=>egg(g,fur,x,.38,.15,.071,.097,.076));
 g.userData.paws=paws;return g;
}
function fitStation(model,key){
 const contents=[],heat=[],glass=[],drink=[],water=[];
 model.traverse(n=>{
  if(!n.isMesh)return;
  const id=n.name.toLowerCase().replace(/[^a-z]/g,'');
  if(/^(friedrice|ricegarnish|grainpile|ricesurface|fries|bunbase|cheese|lettuce|meat|sesame|topbun)/.test(id))contents.push(n);
  if(/^(orangeglow|flamefin|woodfirevisible|basketoil)/.test(id))heat.push(n);
  if(id==='cup')glass.push(n);
  if(/^soda(straw|surface)/.test(id))drink.push(n);
  if(/^(sinkfoam|watersurface)/.test(id))water.push(n);
 });
 const fresh=group(model),effects=group(model),prepared=group(model);
 let lever=null,washBasin=null;
 if(key==='sink'){
  const dish=group(fresh);dish.position.set(-.06,.76,.01);dish.rotation.z=.16;carried(dish,'dirty');
  washBasin=group(effects);washBasin.name='BasinScrubAction';washBasin.position.set(-.075,.731,.080);
  const dishTurn=group(washBasin);dishTurn.name='BasinActivePlate';dishTurn.rotation.x=.38;
  shape(dishTurn,servingPlate,0xfff2dd,0,0,0,.49,.49,.49);
  shape(dishTurn,dishStripe,0x7ab4a1,0,.004,0,.49,.49,.49);
  const sponge=morsel(washBasin,0xffcb56,0,.078,.025,.137,.059,.108);sponge.name='BasinMovingSponge';
  for(let i=0;i<8;i++){
   const foam=egg(washBasin,i%2?0xf4fffb:0xcdf5ee,0,.071,0,.028,.023,.028);
   foam.name='BasinPlateFoam';foam.userData.phase=i*(Math.PI/4);
  }
  const stream=cyl(effects,0x9bdbef,.218,.795,.037,.011,.225);stream.name='GentleTapStream';
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   const b=egg(effects,0xd5f4ee,.218+Math.cos(a)*.037,.699+Math.sin(a)*.014,.037+Math.sin(a)*.045,.017,.014,.016);
   b.name='SmallBasinRipple';b.userData.phase=a;
  }
 }else if(key==='soda'){
  lever=group(model);lever.position.set(.19,.55,.32);
  const stem=cyl(lever,0x63787d,0,-.06,.14,.018,.32);stem.rotation.x=-1.16;
  egg(lever,0xf3aa62,0,-.125,.29,.075,.035,.071);
  cyl(effects,0xf6bf67,0,.49,.405,.014,.105);
  for(let i=0;i<3;i++)egg(effects,0xfff1cf,.028*Math.cos(i*2.4),.45+i*.018,.433+.025*Math.sin(i*2.4),.015,.017,.015);
 }else if(key==='scoop'){
  fresh.position.y=.49;
  for(let i=0;i<4;i++)egg(effects,0xfff5d6,(i-1.5)*.073,.61+i*.045,.032,.030,.046,.027);
 }else{
  const y={rice:.40,burger:.34,fries:.34,pizza:.27}[key];fresh.position.set(0,y,key==='pizza'?.20:0);
  if(key==='rice'){prepared.position.set(0,.40,0);carryIngredient(fresh,'prep-veg');}
  else carryIngredient(fresh,'prep-'+(key==='burger'?'meat':key==='fries'?'potato':'veg'));
  if(key==='pizza'){prepared.position.set(0,y,.24);carried(prepared,'pizza');}
  for(let i=0;i<3;i++)egg(effects,0xfff1d4,(i-1)*.09,y+.13+i*.07,.03,.030,.055,.030);
 }
 const station={model,contents,heat,glass,drink,water,fresh,effects,prepared,lever,washBasin};
 if(['rice','burger','pizza','fries'].includes(key)){
  station.dock=fresh.position.clone();
  station.pourBoard=shape(model,boardLip,0xcd9658,0,0,0,.82,1,.58);station.pourBoard.visible=false;
 }
 return station;
}
function drawStation(v,key,s,reduced,now){
 const job=s.jobs?.[key],working=job?.stage==='working',loaded=!!job;
 const newWok=key==='rice'&&s.wok;
 if(newWok){
  const parts=s.wok.parts.join(',');
  if(v.partKey!==parts){v.partKey=parts;v.fresh.clear();s.wok.parts.forEach((kind,i)=>{const food=group(v.fresh),angle=i*Math.PI*2/s.wok.parts.length;food.position.set(Math.cos(angle)*.12,0,Math.sin(angle)*.12);food.scale.setScalar(s.wok.parts.length>1?.70:.95);carryIngredient(food,'prep-'+kind);});}
  const present=s.wok.ready||(job?.stage==='working'&&dishes[job.dish]?.style?job.dish:null);
  if(v.readyKey!==present){v.readyKey=present;v.prepared.clear();if(present)cookedTopping(v.prepared,present,true);}
  v.prepared.traverse(n=>{if(n.name==='SimmerBubble')n.visible=working&&!reduced&&Math.sin((now-job.starts)*.015+n.id)>-.28;});
 }
 const ready=key==='scoop'?s.portions>0:key==='soda'?s.soda>0:key==='rice'?s.rice>0:!!s.stock[key];
 for(const mesh of v.contents)mesh.visible=ready&&!newWok;
 for(const mesh of v.heat)mesh.visible=working;
 for(const mesh of v.glass)mesh.visible=loaded||ready;
 for(const mesh of v.drink)mesh.visible=ready;
 for(const mesh of v.water)mesh.visible=working;
 v.fresh.visible=(loaded||!!(newWok&&s.wok.parts.length&&!ready))&&!(newWok&&v.readyKey)&&!(key==='sink'&&(s.batchSink||s.manualPlateReturn));v.effects.visible=working;v.prepared.visible=ready||!!(newWok&&v.readyKey);
 if(v.dock){
  v.fresh.position.copy(v.dock);v.pourBoard.visible=false;
  if(!newWok&&!reduced&&job?.stage==='loaded'&&job.actor!=null&&v.from){
   const t=T.MathUtils.clamp(1-(job.starts-now)/330,0,1),drop=t*t;
   v.fresh.position.lerp(v.from,1-drop);v.fresh.position.y+=Math.sin(Math.PI*t)*.14;
   v.pourBoard.visible=t<.90;v.pourBoard.position.copy(v.from).lerp(v.dock,t*.52);
   v.pourBoard.rotation.z=t*1.2;
  }
 }
 const phase=working&&!reduced?(now-job.starts)*.007:0;
 if(key==='sink'){
  v.fresh.rotation.y=Math.sin(phase)*.12;
  if(v.washBasin){
   const [dish,sponge,...foam]=v.washBasin.children;
   const scrub=reduced?0:Math.sin(phase*2.5);
   dish.rotation.z=-.10+scrub*.19;
   sponge.position.set(.022+scrub*.088,.085,.033-Math.cos(phase*2.5)*.025);
   sponge.rotation.y=.19+scrub*.21;
   foam.forEach((n,i)=>{
    const a=n.userData.phase,t=reduced?.55:.45+.55*Math.sin(phase*1.32+a);
    n.position.set(Math.cos(a)*(.094+Math.max(0,t)*.042),.057+Math.max(0,t)*.094,Math.sin(a)*.079);
    n.scale.setScalar(.025+(i%3)*.004);
   });
  }

  v.effects.children.forEach(n=>{
   if(n.name==='SmallBasinRipple'){
    const t=reduced?.70:(.75+.25*Math.sin(phase*2.2+n.userData.phase));
    n.scale.set(.017*t,.012*t,.016*t);
   }
  });
 }
 else if(key!=='soda')v.fresh.rotation.y=Math.sin(phase)*.27;
 if(working&&key!=='sink'&&key!=='soda')v.effects.position.y=reduced?0:.052*(1+Math.sin(phase*1.6));
 if(v.lever)v.lever.rotation.x=working?.38:0;
 if(key==='soda'&&v.glass.length){
  const cup=v.glass[0];cup.userData.dock??=cup.position.clone();
  cup.position.copy(cup.userData.dock);
  if(job?.stage==='loaded'&&job.actor!=null&&v.hand){
   const t=T.MathUtils.clamp(1-(job.starts-now)/330,0,1);
   cup.position.lerp(v.hand, reduced?0:1-t);
  }
 }
 v.model.userData.stationPhase=job?.stage||(ready?'ready':'empty');
}
function chefModel(){
 const g=new T.Group();guestMesh(g,false);return g;
}
const dirtyPlateIcon='<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="17" rx="13" ry="11" fill="#ffdfad" stroke="#613d33" stroke-width="2"/><ellipse cx="16" cy="16" rx="9" ry="7" fill="#fff0cc" stroke="#cf9d70"/><path d="M12 16q2-4 6-2 3 2 1 4-2 2-7 1t0-3Z" fill="#a66348"/><path d="m20 20 3-2m-11-6 1-2" stroke="#8a6748" stroke-width="1.8" stroke-linecap="round"/></svg>';
const cleanPlateIcon='<svg viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="15" cy="17" rx="12" ry="10" fill="#faffed" stroke="#3f655d" stroke-width="2"/><ellipse cx="15" cy="17" rx="8" ry="6" fill="#f4fff0" stroke="#9cbbaa"/><path d="M24 3l1.6 4.4L30 9l-4.4 1.6L24 15l-1.6-4.4L18 9l4.4-1.6Z" fill="#ffd870" stroke="#8c6a35" stroke-width="1.1"/></svg>';
const cookedRiceIcon='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 15q0-4 4-5 1-5 6-4 5-1 6 4 4 0 4 5l-2 4H8Z" fill="#fff8df" stroke="#59403b" stroke-width="1.5"/><path d="M4 15h24q-1 9-8 11l-1 2h-6l-1-2Q5 24 4 15Z" fill="#5f9f8a" stroke="#59403b" stroke-width="1.6"/><path d="M7 18q8 3 17 0" fill="none" stroke="#cdf0c6" stroke-width="1.6" stroke-linecap="round"/><path d="m13 12 2-2m4 3 2-2" fill="none" stroke="#d5c2a1" stroke-width="1.1" stroke-linecap="round"/></svg>';
export function createStationStatus(parent,send){
 const sink=document.createElement('button'),rice=document.createElement('button'),soda=document.createElement('button');
 sink.type=rice.type=soda.type='button';sink.className='station-status sink-status';rice.className='station-status rice-ready-status';soda.className='station-status soda-ready-status';
 sink.hidden=rice.hidden=soda.hidden=true;
 const dirtySlots=Array.from({length:3},()=>'<span class="station-chip">'+dirtyPlateIcon+'</span>').join('');
 const cleanSlots=Array.from({length:3},()=>'<span class="station-chip">'+cleanPlateIcon+'</span>').join('');
 sink.innerHTML='<span class="sink-dirty-icons">'+dirtySlots+'<b class="sink-extra" hidden></b></span><span class="sink-clean-icons">'+cleanSlots+'</span>';
 rice.innerHTML=cookedRiceIcon;rice.setAttribute('aria-label','ข้าวสุก พร้อมหยิบ');
 soda.innerHTML=artIcon('soda');soda.setAttribute('aria-label','โค้กพร้อมหยิบ');
 for(const [element,station] of [[sink,'sink'],[rice,'scoop'],[soda,'soda']])element.onclick=()=>send('visit',{station});
 parent.append(sink,rice,soda);
 return {sink,rice,soda,signature:''};
}
export function updateStationStatus(cues,s,all){
 const job=s.jobs?.sink,backlog=s.dirtySink??0,staged=s.sinkLoad??0,active=job?.count??(job?1:0);
 const total=job?active+backlog:staged+backlog,shown=job?active:Math.min(3,total),ready=s.cleanSink??0;
 const sinkOn=!!((s.batchSink||s.manualPlateReturn)&&all.sink&&(shown||ready)),riceOn=!!(s.riceWorkflow&&s.phase==='open'&&all.scoop&&s.portions>0);
 const sodaOn=!!(s.phase==='open'&&all.soda&&s.soda>0&&!s.jobs?.soda);
 const signature=[sinkOn,shown,total,ready,job?.stage,riceOn,sodaOn].join('|');
 if(signature===cues.signature)return;
 cues.signature=signature;
 const {sink,rice,soda}=cues;
 sink.hidden=!sinkOn;rice.hidden=!riceOn;soda.hidden=!sodaOn;
 if(!sinkOn)return;
 const [dirty,clean]=sink.children;
 dirty.hidden=!shown;clean.hidden=!ready;
 sink.dataset.washing=String(job?.stage==='working');
 sink.dataset.dirty=String(shown);sink.dataset.clean=String(ready);
 for(let i=0;i<3;i++){dirty.children[i].dataset.filled=String(i<shown);clean.children[i].hidden=i>=ready;}
 const extra=dirty.lastElementChild;
 extra.hidden=total<=shown;extra.textContent=total>shown?'+'+(total-shown):'';
 sink.setAttribute('aria-label',(job?'กำลังล้าง '+shown+' ใบ':'จานสกปรก '+total+' ใบ')+(ready?' · จานล้างแล้ว '+ready+' ใบ พร้อมหยิบ':''));
}
export function showDiningHearts(parent,guestId){
 const burst=document.createElement('span');burst.className='guest-hearts';burst.dataset.guestId=String(guestId);burst.setAttribute('aria-hidden','true');
 const heart='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21S2 15 2 8.7a5.3 5.3 0 0 1 10-2.4 5.3 5.3 0 0 1 10 2.4C22 15 12 21 12 21Z" stroke="#fff5df" stroke-width="1.5" stroke-linejoin="round"/><path d="M5.5 8.5c0-1.2.8-2.1 2-2.4" stroke="white" stroke-opacity=".75" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>';
 burst.innerHTML='<i>'+heart+'</i><i>'+heart+'</i><i>'+heart+'</i>';parent.append(burst);
 setTimeout(()=>burst.remove(),1560);
 return burst;
}
export function createTableFoodBadge(parent){
 const badge=document.createElement('span');badge.className='table-food-badge';badge.hidden=true;
 badge.innerHTML='<span class="table-food-art"></span><span class="table-drink-art" hidden></span><progress class="table-wait-meter" hidden aria-hidden="true"></progress>';
 badge.setAttribute('role','img');parent.append(badge);return badge;
}
export function updateTableFoodBadge(badge,guest,solo,showDrink=false){
 const dish=dishes[guest.dish],onTable=guest.table!=null&&(guest.phase==='ordered'||guest.phase==='bill');
 badge.hidden=!(onTable&&dish);
 if(badge.hidden)return;
 const served=Boolean(guest.foodServed)||guest.phase==='bill';
 const changedDish=badge.dataset.dish!==guest.dish;
 if(changedDish){badge.dataset.dish=guest.dish;badge.firstElementChild.innerHTML=artIcon(guest.dish);}
 const drink=badge.children[1],drinkOrdered=showDrink&&guest.drink==='soda',drinkDone=!!guest.drinkServed;
 drink.hidden=!drinkOrdered;
 if(drinkOrdered&&!drink.firstElementChild)drink.innerHTML=artIcon('soda');
 if(!drinkOrdered&&drink.firstElementChild)drink.replaceChildren();
 drink.dataset.served=String(drinkDone);
 const meter=badge.lastElementChild,seconds=Math.max(0,guest.patience??0);
 meter.hidden=served;
 if(!served){
  meter.max=guest.maxPatience??((solo?75:36)+Math.max(0,(dish.ingredients?.length??1)-1)*20);
  meter.value=seconds;
  meter.dataset.low=String(seconds/meter.max<=.25);
 }
 badge.setAttribute('aria-label','โต๊ะ '+(guest.table+1)+' · '+dish.label+(served?' · เสิร์ฟแล้ว':' · รออาหาร '+seconds+' วินาที')+(drinkOrdered?(drinkDone?' · ส่งโซดาแล้ว':' · รอโซดา'):''));
 Object.assign(badge.dataset,{served:String(served),table:guest.table,seat:guest.chair,guestId:guest.id});
}
function badge(){
 const el=document.createElement('span');el.className='world-cue';return el;
}
export function makeWorld(floor,send,edit){
 const canvas=document.createElement('canvas');canvas.id='kitchen-3d';canvas.setAttribute('aria-label','ฉากสามมิติของ Little Kitchen');floor.prepend(canvas);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.outputColorSpace=T.SRGBColorSpace;const scene=new T.Scene();scene.background=new T.Color(0xaec5a0);
 const camera=new T.OrthographicCamera(-8,8,5,-5,.1,90), hemi=new T.HemisphereLight(0xfff4da,0xb8b5b0,1.56);scene.add(hemi);
 const sun=new T.DirectionalLight(0xffe4c8,2.16);sun.position.set(-4,13,6);sun.target.position.set(5,0,4);scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12});sun.shadow.normalBias=.025;
 const set=group(scene),pieces=group(scene);
 const stations3D=new Map(),cleanPlates=[];let layoutRevision=0;
 const loader=new GLTFLoader(),models=new Map(),ready=new Set();
 function furnish(parent,name,scale=[1,1,1]){
  const revision=layoutRevision;
  if(!models.has(name))models.set(name,loader.loadAsync('/models/'+name+'.glb'+(name==='soda'?'?v=cola-red-3':name==='washer'?'?v=flush-wash-2':'')));
  models.get(name).then(asset=>{
   if(!parent.parent)return;
   const model=asset.scene.clone(true);parent.clear();model.scale.set(...scale);
   if(name.startsWith('door-')){
    // Swing the colored leaf inwards around its hinge; the frame and threshold stay anchored.
    const leaf=group(model);leaf.position.set(-.37,0,0);model.updateMatrixWorld(true);
    const moving=[];model.traverse(m=>{if(m.isMesh&&/leaf|mullion|crossbar|handle/i.test(m.name))moving.push(m);});
    for(const mesh of moving)leaf.attach(mesh);
    leaf.rotation.y=-1.20;
   }
   if(name==='table-two-seat')model.traverse(n=>{if(n.name.startsWith('Plate_for_guest')||n.name.startsWith('Plate for guest'))n.visible=false;});
   model.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;}});
   if(name.startsWith('partition-'))model.traverse(n=>{
    if(!n.isMesh)return;const t={'Kitchen.teal':0xbb6749,'Kitchen.mint':0xe7a06a,'Kitchen.dark':0x85573f}[n.material?.name];
    if(t)n.material=material(t);
   });
   if(name==='table-two-seat'||name.startsWith('door-'))model.traverse(n=>{
    if(!n.isMesh||!n.geometry.attributes.uv)return;
    const surface=n.material.name;
    const finish=surface==='Kitchen.wood'?'wood':(surface==='Kitchen.top'||(name.startsWith('door-')&&surface==='Kitchen.lemon'))?'timber':null;
    if(finish){const key='finish-'+n.material.uuid;
     if(!mats.has(key)){const painted=n.material.clone();painted.map=finishes[finish];mats.set(key,painted);}
     n.material=mats.get(key);}
   });
   const key=Object.keys(kit).find(k=>kit[k]===name);
   if(key&&key!=='serve'&&revision===layoutRevision)stations3D.set(key,fitStation(model,key));
   parent.add(model);ready.add(name);canvas.dataset.fixtures=[...ready].sort().join(',');
  }).catch(()=>{canvas.dataset.assetError=name;});
 }

 const kit={scoop:'rice-cooker',rice:'wok',soda:'soda',sink:'washer',serve:'serving-pass',burger:'grill',pizza:'oven',fries:'fryer'};

 box(set,0x76a778,6,-.48,4,70,.48,45);
 box(set,0xc48563,sx((width-1)/2),-.18,4,X*width+.08,.38,9.17);
 for(let z=0;z<height;z++)for(let x=0;x<width;x++){
  const kitchen=z<5,color=kitchen?((x+z)%2?0xc29f85:0xd5b8a0):((x+z)%2?0x72b6a0:0x82bfa7);
  if(kitchen){
   const colors=[0xb9a292,0xc9b29e,0xd4bca6,0xbfa491,0xd4b7a2];
   paving(set,sx(x),sz(z),X-.039,Z-.037,colors[(x*7+z*11)%colors.length],x+z*8);
  }else{
   box(set,color,sx(x),.03,sz(z),X-.018,.085,Z-.02);
   if((x+z)%3===0)for(const sign of [-1,1])box(set,0xb3d1b3,sx(x)+sign*.68,.075,sz(z)+.34,.09,.006,.018);
  }
 }
 for(let i=-3;i<29;i++)box(set,i%2?0xd3c6a6:0xe1d5b7,i*.83,-.15,9.07,.81,.16,.75);
 for(const [x,z,scale,tone] of [[-1.9,-.4,1.15,0xe87842],[-1.9,4.7,.93,0xe7a044],[21.6,.1,1.10,0xcc5640],[21.55,5.65,.96,0xe78444],[1,-1.8,1.02,0xd46d43],[18.2,-1.8,1.05,0xeaa14d]]){
  const tree=group(set);tree.position.set(x,0,z);tree.scale.setScalar(scale);
  cyl(tree,0x8d5942,0,.65,0,.16,1.3);
  for(const [dx,dy,dz,r] of [[-.33,1.47,.06,.55],[.31,1.50,-.08,.57],[0,1.94,-.03,.59]]){
   const crown=new T.Mesh(new T.IcosahedronGeometry(r,1),material(tone));crown.position.set(dx,dy,dz);crown.castShadow=true;tree.add(crown);
   for(let n=0;n<5;n++){
    const theta=n*2.4+dy*3;
    const cluster=new T.Mesh(new T.IcosahedronGeometry(r*.47,0),material(n%2?0xf19b4b:0xbb5c34));
    cluster.position.set(dx+Math.cos(theta)*r*.80,dy+Math.sin(theta)*.22,dz+Math.sin(theta)*r*.61);cluster.rotation.z=theta;tree.add(cluster);
   }
  }
 }
 for(const z of [1,3,6,7.8])for(const x of [-1.7,21.65]){const g=group(set);g.position.set(x,0,z);plant(g);}
 box(set,0xb67854,sx((width-1)/2),1.12,-.48,X*width,2.25,.20);box(set,0xf5c68c,sx((width-1)/2),1.2,-.34,X*width,1.95,.14);
 for(const x of [0,3.55,8.25,12.1,15.8,19.4]){
  box(set,0xa26448,x,1.12,-.26,.18,2.25,.22);lantern(set,x,1.23,-.08);
 }
 box(set,0x925f45,sx((width-1)/2),2.24,-.41,X*width+.1,.15,.30);
 for(const x of [1.1,5.9,10.8,14.2,17.8]){
  box(set,wood,x,1.36,-.23,2.65,1.18,.10);box(set,0x9bdce6,x,1.36,-.155,2.51,1.06,.08);
  box(set,cream,x,1.38,-.085,.05,1.08,.06);box(set,cream,x,1.38,-.083,2.53,.05,.06);
  box(set,wood,x,.79,-.08,2.76,.09,.28);
 }
 // Side walls and the cutaway facade retain a solid plinth at every zoom.
 const left=-X/2,right=(width-.5)*X,front=8.48;
 for(const x of [left,right]){
  wallPanel(set,x,4,.20,8.96,1.04,0xe3ae88);
  for(const z of [-.43,2,4.74,7,front]){box(set,0xb47a51,x,.61,z,.265,1.07,.21);box(set,0xf1c186,x,1.15,z,.28,.092,.25);}
 }
 const outdoor=group(set);outdoor.name='SidewalkAndStreet';
 const mid=sx((width-1)/2);
 box(outdoor,0xd9c9ab,mid,-.082,9.35,X*width+.24,.15,1.79);
 for(let i=0;i<width;i++)for(const z of [8.91,9.58])paving(outdoor,sx(i),z,X-.018,.645,[0xe4d4ba,0xe8dabf,0xe0d2ba][i%3],i*13+Math.round(z*10));
 box(outdoor,0xc8b599,mid,.015,10.22,X*width+.25,.13,.14);
 box(outdoor,0x50535b,mid,-.112,11.86,X*width+6,.11,3.30);
 for(let i=-2;i<14;i++)box(outdoor,0xd8cbb0,sx(i),-.051,11.90,.79,.008,.043);
 for(let i=0;i<6;i++)box(outdoor,0xefead8,sx(3)+(i-2.5)*.24,-.049,10.97,.135,.007,1.05);
 const streetCars=[0x72a39a,0xd79258].map((paint,i)=>{
  const car=group(outdoor);car.name='StreetCar';car.rotation.y=i?Math.PI:0;
  box(car,paint,0,.16,0,1.55,.31,.64);box(car,paint,-.04,.35,0,.84,.16,.54);
  box(car,0xa8bfc3,-.04,.35,i?.27:-.27,.60,.105,.026);
  for(const x of [-.47,.48])for(const z of [-.315,.315]){const wheel=cyl(car,0x292c32,x,.115,z,.108,.076);wheel.rotation.x=Math.PI/2;}
  for(const z of [-.18,.18])box(car,0xffe4aa,.779,.19,z,.04,.065,.11);
  car.position.z=i?12.52:11.18;return car;
 });
 const foreground=group(set);
 const gates=[3,5].map(x=>sx(x)),jamb=.485;
 for(const [start,end] of [[left,gates[0]-jamb],[gates[0]+jamb,gates[1]-jamb],[gates[1]+jamb,right]]){
  wallPanel(foreground,(start+end)/2,front,end-start,.235,.49,0xd79775);
 }
 for(const [x,door] of [[3,'door-entrance'],[5,'door-exit']]){
  const part=group(foreground);part.position.set(sx(x),.078,front);furnish(part,door,[1.05,1,.92]);
 }
 // One bounded model per blocked interval. Keep staff and right entrances open on the floor grid.
 const divider=group(set);divider.name='KitchenDividerV2';
 const dividerZ=4.76,dividerInserts=group(divider);
 function dividerPanel(a,b,pass=false,parent=divider){
  const w=b-a,g=group(parent);g.name=pass?'ServiceWindow':'DividerPanel';g.position.set((a+b)/2,.075,dividerZ);
  box(g,0xb87c59,0,.101,0,w,.202,.31);
  box(g,0xf1c592,0,.384,0,w,.455,.284);
  box(g,0xad7856,0,.62,0,w,.086,.34);
  // Inset decorative tiles rather than raised slats across seams.
  const count=Math.max(1,Math.round(w/.38)),step=w/count;
  for(let i=0;i<count;i++){
   const t=(i+.5)*step-w/2;
   box(g,i%2?0x83aaa0:0x6c9b92,t,.38,.144,step-.034,.26,.018);
  }
  if(pass){
   const ledge=box(g,0xf5c68c,0,.902,.079,w-.015,.146,.66);ledge.name='ServiceShelf';
   for(const sign of [-1,1])box(g,0xad7856,sign*(w/2-.095),.758,0,.184,.34,.30);
   box(g,0xe8bb86,0,.626,0,w,.065,.34);
  }else{
   box(g,0xe8bb86,0,.676,0,w,.086,.36);
   for(const sign of [-1,1])box(g,0xa87559,sign*(w/2-.04),.367,0,.08,.53,.30);
  }
 }
 const edge=x=>(x-.5)*X;
 dividerPanel(left,edge(1));
 dividerPanel(edge(3),edge(4));dividerPanel(edge(4),edge(5),true);dividerPanel(edge(5),edge(6));dividerPanel(edge(7),edge(9));
 dividerPanel(edge(11),right); // close the corner against the right exterior wall
 for(const [start,end] of [[edge(2),edge(3)],[edge(9),edge(11)]]){
  const threshold=box(set,0xe1b68e,(start+end)/2,.078,dividerZ,end-start-.055,.015,.105);
  threshold.name='FlushPassageThreshold';
 }
 // A timber garden pergola follows the outer boundary beyond the seats.
 for(const x of [sx(9)-.36,sx(11)+.33]){box(foreground,0x87634d,x,1.01,8.45,.13,1.84,.14);lantern(foreground,x,1.33,8.42);}
 box(foreground,0xaf7752,sx(10),1.94,8.45,X*2+.88,.14,.20);
 for(let j=0;j<7;j++){const x=sx(9)-.35+j*.69;box(foreground,0xbc8656,x,2.05,8.44,.11,.11,.57);egg(foreground,j%2?0x72935e:0xb7894f,x,1.98,8.55,.25,.095,.13);}
 // Low foliage and leaf litter frame the two guest doors without covering the floor.
 const leafShape=new T.Shape();leafShape.moveTo(0,-.18);
 for(const [x,z] of [[-.035,-.05],[-.16,-.085],[-.13,.005],[-.22,.045],[-.10,.10],[-.095,.19],[-.025,.15],[0,.27],[.047,.15],[.126,.19],[.118,.095],[.23,.045],[.134,.008],[.17,-.087],[.035,-.051],[0,-.18]])leafShape.lineTo(x,z);
 const maple=new T.ShapeGeometry(leafShape);maple.rotateX(-Math.PI/2);
 const autumn=[0xa83e2c,0xcf562d,0xe88a35,0xa99747,0xecaf58];
 for(let n=0;n<92;n++){
  const side=n%4,seed=(n*37%79)/79;
  let x,z;
  if(side===0||side===1){x=(side===0?left-1.02:right+1.02)+Math.cos(n*1.8)*.64;z=seed*9.3-.62;}
  else{x=seed*X*width-.7;z=(side===2?10.07:-1.36)+Math.sin(n*1.4)*(side===2?.075:.46);}
  const leaf=new T.Mesh(maple,material(autumn[n%5]));leaf.position.set(x,-.219,z);leaf.rotation.y=n*1.31;
  leaf.scale.setScalar(.50+seed*.65);set.add(leaf);
 }
 for(const [x,z,r] of [[left-1.21,1.6,.73],[left-1.35,6.9,.87],[right+1.14,3.0,.89],[right+.95,7.72,.73],[left-0.78,9.79,.49],[right+.84,9.69,.59]]){
  for(let j=0;j<6;j++){
   const bud=new T.Mesh(new T.IcosahedronGeometry(r*(.40+.06*(j%3)),1),material([0x647850,0x9b7442,0xb76538][j%3]));
   bud.position.set(x+Math.cos(j*2.4)*r*.63,.03+r*.17,z+Math.sin(j*2.4)*r*.48);bud.scale.y=.78;bud.castShadow=true;set.add(bud);
  }
 }
 for(const x of [3.55,12.1,15.8]){
  box(set,0x784a38,x-.05,.88,-.015,1.58,.095,.32);
  for(let j=0;j<4;j++){const jar=x-.56+j*.34;cyl(set,[0xcf653d,0xa05c3a,0x7b9574,0xc89554][j],jar,1.06,-.01,.082,.27);cyl(set,0xf2d196,jar,1.21,-.01,.093,.038);}
 }
 const shadowSurface=document.createElement('canvas');shadowSurface.width=shadowSurface.height=64;
 const shade=shadowSurface.getContext('2d'),fade=shade.createRadialGradient(32,32,2,32,32,31);
 fade.addColorStop(0,'rgba(46,29,18,0.53)');fade.addColorStop(.50,'rgba(65,37,21,0.21)');fade.addColorStop(1,'rgba(65,37,21,0)');shade.fillStyle=fade;shade.fillRect(0,0,64,64);
 const contactMap=new T.CanvasTexture(shadowSurface),contactMat=new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false});
 const contactGeo=new T.PlaneGeometry(1,1);contactGeo.rotateX(-Math.PI/2);
 function contact(parent,w,d){const sh=new T.Mesh(contactGeo,contactMat);sh.scale.set(w,1,d);sh.position.y=.01;parent.add(sh);}
 const useMenuChefs=new URLSearchParams(location.search).get('chefRender')==='illustrated';
 const actors=[0,1].map((i)=>{const pivot=group(scene);pivot.position.set(sx(i?5:2),.08,sz(i?6:3));const rig=chefModel();pivot.add(rig);contact(pivot,1.17,.90);return {character:i?'dudu':'bubu',pivot,rig,aim:pivot.position.clone(),last:'',walkUntil:0,fxUntil:0,direction:0};});
 async function loadChef(i,name){
  const a=actors[i];
  const url='/models/'+name+'.glb',response=await fetch(url,{cache:'no-store'});
  if(!response.ok)throw Error('Cannot load '+url);
  const bytes=await response.arrayBuffer();
  const digest=crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join(''):'unavailable';
  const gltf=await loader.parseAsync(bytes,'/models/');

  a.pivot.remove(a.rig);a.rig=gltf.scene;a.rig.scale.multiplyScalar(1.13);a.pivot.add(a.rig);attachHat(a.rig);
  a.rig.traverse(n=>{if(n.isMesh){n.castShadow=!/MenuInkContour|OriginalMenuFaceInk/.test(n.name);n.receiveShadow=!/MenuInkContour|OriginalMenuFaceInk/.test(n.name);}});
  let observed=false;
  gltf.scene.traverse(n=>{if(n.isMesh){
    n.onAfterRender=()=>{if(!observed&&a.pivot.children.includes(gltf.scene)){
     observed=true;canvas.dataset[name+'Drawn']=digest;
    }};
  }});
  a.mixer=new T.AnimationMixer(a.rig);a.clips=new Map(gltf.animations.map(c=>[c.name.toLowerCase(),a.mixer.clipAction(c)]));
  a.nodes=['LeftFoot','RightFoot','LeftArm','RightArm','Head'].map(n=>a.rig.getObjectByName(n));
  const head=a.nodes[4];
  if(head){
   // Keep the hat, ears, face and eyes together on a separate visual pivot.
   const parts=[...head.children],tilt=group(head);
   tilt.name='GentleHeadTilt';tilt.add(...parts);tilt.rotation.x=T.MathUtils.degToRad(-16);a.headTilt=tilt;
  }

  if(!a.clips.has('walk')&&gltf.animations[0])a.clips.set('walk',a.mixer.clipAction(gltf.animations[0]));a.pose='';setupLift(a);canvas.dataset[name]='loaded';
 }
 for(const [i,name] of ['bubu','dudu'].entries()){
  const a=actors[i];
  const rigReady=loadChef(i,name).catch(()=>{
   a.rig.visible=false;canvas.dataset[name]='failed';document.getElementById('msg').textContent='โหลดตัวละครไม่สำเร็จ กรุณารีเฟรช';
  });
  if(useMenuChefs)Promise.all([rigReady,menuChefIllustration(name)]).then(([,art])=>{
   const material=new T.SpriteMaterial({map:art.tex,transparent:true,alphaTest:.16,depthWrite:true,toneMapped:false});
   // Approximate an upright body in the depth buffer: the hat is nearer
   // the high camera than the feet while its screen-space artwork stays intact.
   material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('mvPosition.xy += rotatedPosition;',
     'mvPosition.xy += rotatedPosition; mvPosition.z += alignedPosition.y * 0.72;');
   };
   const billboard=new T.Sprite(material);
   billboard.name='IllustratedChef-'+name;billboard.center.set(.5,(352-329)/352);
   billboard.scale.set(1.41,1.655,1);billboard.visible=false;
   art.render('down','idle',0);art.tex.needsUpdate=true;
   a.illustration={...art,node:billboard,stamp:'down,0,idle'};scene.add(billboard);
   // Keep the native skeleton, station hooks and the real 3D item socket.
   a.rig.traverse(n=>{if(n.isMesh)n.visible=false;});
   // The lifted-item model must stay visible even when the rig itself is hidden.
   a.lift?.socket.traverse(n=>{if(n.isMesh)n.visible=true;});
   canvas.dataset[name+'Sprite']='ready';
  }).catch(()=>{canvas.dataset[name+'Sprite']='fallback';});
 }

 const particles=Array.from({length:8},()=>{const m=egg(scene,0xffedc7,0,0,0,.045,.065,.045);m.visible=false;return m;});
 let burst=null;
 const prepVisuals=new Map(prepTableKeys.map(key=>[key,group(scene)]));
 const stationStatus=createStationStatus(floor,send);
 const trayVisual=group(scene),boardVisual=group(scene),knife=box(scene,0xbfd0cb,0,0,0,.32,.13,.04);let trayKey,boardKey;knife.visible=false;
 box(knife,0x794934,.70,0,0,.65,.46,1.2);
 const chopping=new T.Mesh(new T.RingGeometry(.28,.335,40),new T.MeshBasicMaterial({color:0xfff2ad,side:T.DoubleSide}));
 chopping.rotation.x=-Math.PI/2;chopping.visible=false;scene.add(chopping);
 const wokCue=document.createElement('div');wokCue.className='wok-parts-cue ingredient-tray';wokCue.hidden=true;wokCue.setAttribute('aria-label','วัตถุดิบในกระทะ');
 const cues=['grain',...wokIngredients].map(kind=>{const chip=document.createElement('span');chip.className='ingredient-chip';chip.dataset.kind=kind;chip.dataset.active='false';chip.hidden=kind==='grain';chip.innerHTML=artIcon(kind==='grain'?'cookedRice':kind);chip.title=kind==='grain'?'ข้าวสุก':ingredients[kind].name;wokCue.append(chip);return chip;});floor.append(wokCue);
 const guests=new Map(),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.075);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let state,local=0,layoutKey='',frameTime=0;
 const pitch=T.MathUtils.degToRad(57);
 const viewDirection=new T.Vector3(0,Math.sin(pitch),Math.cos(pitch));
 const center=new T.Vector3(sx((width-1)/2),0,4.05),target=center.clone();
 const sight=new T.Raycaster(),eyePoint=new T.Vector3(),faded=new Map();
 sight.far=3.5;
 function followAxis(value,previous,deadZone,low,high){
  if(high<=low)return (low+high)/2;
  return T.MathUtils.clamp(T.MathUtils.clamp(previous,value-deadZone,value+deadZone),low,high);
 }
 function frameCamera(dt){
  const focus=actors[local].pivot.position;
  const halfX=camera.right,halfZ=camera.top/viewDirection.y;
  target.x=followAxis(focus.x,target.x,1.35,left-1.70+halfX,right+1.70-halfX);
  target.z=followAxis(focus.z,target.z,.95,-2.58+halfZ,(state?.outdoorQueue?12.45:10.55)-halfZ);
  const distance=center.distanceTo(target);
  if(distance>.0001)center.lerp(target,Math.min(1,reduced.matches?1:1-Math.exp(-6*dt),6.5*dt/distance));
  camera.position.copy(center).addScaledVector(viewDirection,18);
  camera.lookAt(center);camera.updateMatrixWorld();
 }
 function revealChefs(dt){
  // Fade only facade meshes on the sightline; the threshold, remaining frame and plinth stay visible.
  const hits=new Set(),cover=new Set();
  pieces.updateMatrixWorld(true);
  for(const actor of actors){
   if(!actor.pivot.visible)continue;
   const z=actor.pivot.position.z;
   const socket=actor.lift?.socket;
   if(actor.held&&socket?.visible){
    const origin=socket.getWorldPosition(new T.Vector3());
    for(const x of [0,-.20,.20]){eyePoint.copy(origin);eyePoint.x+=x;eyePoint.y+=.092;sight.set(eyePoint,viewDirection);for(const layer of [pieces,divider,foreground])for(const hit of sight.intersectObject(layer,true)){if(hit.distance<2.2&&!Array.isArray(hit.object.material)){hits.add(hit.object);cover.add(hit.object);}}}
   }
   const obstruction=z>=7?foreground:z>=3.2&&z<4.8?divider:null;
   if(!obstruction)continue;
   for(const height of [.18,.53,1.02]){
    eyePoint.copy(actor.pivot.position);eyePoint.y+=height;
    sight.set(eyePoint,viewDirection);
    for(const hit of sight.intersectObject(obstruction,true))if(!/skirting|threshold/i.test(hit.object.name))hits.add(hit.object);
   }
  }
  for(const mesh of hits){
   if(faded.has(mesh))continue;
   const original=mesh.material,soft=original.clone();soft.transparent=true;soft.depthWrite=false;
   mesh.material=soft;faded.set(mesh,original);
  }
  for(const [mesh,original] of faded){
   const desired=cover.has(mesh)?.17:hits.has(mesh)?.33:1;
   mesh.material.opacity=T.MathUtils.lerp(mesh.material.opacity,desired,reduced.matches?1:1-Math.exp(-18*dt));
   if(desired===1&&mesh.material.opacity>.99){
    mesh.material.dispose();mesh.material=original;faded.delete(mesh);
   }
  }
 }
 function project(x,y,z){const v=new T.Vector3(x,y,z).project(camera);return [(v.x+1)*canvas.clientWidth/2,(1-v.y)*canvas.clientHeight/2];}
 function refresh(){
  const w=floor.clientWidth,h=floor.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);const aspect=w/h,half=Math.max(4.55,(aspect<1?X*width/2+.4:7.7)/aspect);
  camera.top=half;camera.bottom=-half;camera.left=-half*aspect;camera.right=half*aspect;camera.updateProjectionMatrix();
 }
 new ResizeObserver(refresh).observe(floor);
 const targetMark=group(scene),markVariants=new Map();targetMark.visible=false;
 const amberEdge=new T.MeshBasicMaterial({color:0x87502e}),vanillaEdge=new T.MeshBasicMaterial({color:0xffe3a4});
 function fittedMark(key){
  const type=crates[key]?'crate':key.startsWith('guest-')?'guest':key.startsWith('table-')?'table':isPrepTable(key)?'prepTable':key;
  if(markVariants.has(type))return markVariants.get(type);
  const marker=group(targetMark);
  function stroke(points){
   const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
   const edge=new T.Mesh(new T.TubeGeometry(curve,8,.022,6,false),amberEdge);
   const line=new T.Mesh(new T.TubeGeometry(curve,8,.013,6,false),vanillaEdge);line.position.y=.015;
   marker.add(edge,line);
  }
  if(['rice','scoop','bin','guest','table'].includes(type)){
   const radius=({rice:.40,scoop:.415,bin:.33,guest:.29,table:.32})[type];
   for(const angle of [.17,.86,1.52]){
    const points=[];for(let j=0;j<=4;j++){const a=(angle+j*.055)*Math.PI;points.push([Math.cos(a)*radius,Math.sin(a)*radius]);}
    stroke(points);
   }
  }else{
   const [x,z]=({rack:[.54,.34],board:[.466,.282],crate:[.710,.254],soda:[.40,.30],sink:[.55,.39],serve:[.54,.26],prepTable:[.55,.36]})[type]||[.49,.34];
   for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    stroke([[(x-.11)*dx,z*dz],[(x-.036)*dx,z*dz],[x*dx,(z-.033)*dz],[x*dx,(z-.106)*dz]]);
   }
  }
  marker.visible=false;markVariants.set(type,marker);return marker;
 }
 const progressRing=new T.Mesh(new T.RingGeometry(.405,.447,64),new T.MeshBasicMaterial({color:0x9de8bd,side:T.DoubleSide}));progressRing.rotation.x=-Math.PI/2;scene.add(progressRing);progressRing.visible=false;
 const ghost=box(scene,0x30c574,0,.13,0,X*.94,.05,.94);ghost.visible=false;
 const previewArrow=new T.ArrowHelper(new T.Vector3(0,0,1),new T.Vector3(),.52,0xfff5ce,.15,.12);scene.add(previewArrow);previewArrow.visible=false;
 const seatPreview=group(scene);
 const previewLine=new T.LineBasicMaterial({color:0xfff5ce,depthTest:false});
 for(const side of [-1,0,1]){
  const geometry=new T.EdgesGeometry(new T.BoxGeometry(side?.38:.84,.065,side?.28:.47));
  const outline=new T.LineSegments(geometry,previewLine);outline.position.z=side*seatDepth;outline.renderOrder=4;seatPreview.add(outline);
 }
 seatPreview.visible=false;
 const ghostMat=ghost.material.clone();ghost.material=ghostMat;ghostMat.transparent=true;ghostMat.opacity=.66;
 canvas.onpointerdown=e=>{
  const r=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
  const hit=new T.Vector3();if(!ray.ray.intersectPlane(plane,hit))return;
  const x=Math.round(hit.x/X),y=Math.round(hit.z/Z);
  if(edit.active()){const ok=edit.choose(x,y);ghost.visible=true;ghost.position.set(sx(x),.15,sz(y));ghostMat.color.setHex(ok?0x36c886:0xec5349);}
  else send('move',{x,y});
 };
 function update(s,i){
  const previous=state;state=s;local=i;
  const first=s.characters?.[0]||'bubu';
  if(actors[0].character!==first)actors.reverse();
  actors.forEach((a,j)=>{a.pivot.visible=!!s.positions[j]&&(s.mode!=='solo'||j===0);});
  const positions=objects(s),pass=positions.serve,aim=contextAction(s,i);

  targetMark.visible=!!aim.key&&s.phase==='open';
  if(targetMark.userData.target!==aim.key){
   if(targetMark.userData.mark)targetMark.userData.mark.visible=false;
   targetMark.userData.target=aim.key;targetMark.userData.mark=aim.key?fittedMark(aim.key):null;
   if(targetMark.userData.mark)targetMark.userData.mark.visible=true;
  }
  if(targetMark.visible){
   const guest=s.guests?.find(g=>'guest-'+g.id===aim.key);
   const tables=[positions.base0,positions.base1,...s.slots.flatMap((v,n)=>v==='table'?[positions['plot'+n]]:[])];
   const table=aim.key.startsWith('table-')?tables[Number(aim.key.slice(6))]:null;
   const target=positions[aim.key]||guest||table;
   if(target){
    let height=.804;
    if(table||guest?.phase==='bill'||guest?.phase==='ordered')height=.775;
    else if(guest||aim.key==='bin'||aim.key==='serve')height=.106;
    targetMark.position.set(sx(target.x),height,sz(target.y));
    targetMark.rotation.y=(s.rotations?.[aim.key]||0)*Math.PI/2;
   }
  }
  if(positions.board){
   boardVisual.position.set(sx(positions.board.x),.88,sz(positions.board.y));
   if(boardKey!==s.board?.item){boardVisual.clear();boardKey=s.board?.item;if(boardKey)carryIngredient(boardVisual,boardKey);}
  }
  if(trayKey!==s.tray){trayKey=s.tray;trayVisual.clear();if(s.tray){const item=carryModel(s.tray).clone(true);item.scale.setScalar(.78);trayVisual.add(item);}}
  const atWindow=pass.x===4&&pass.y===5&&!s.rotations?.serve;
  trayVisual.position.set(sx(pass.x)+(atWindow?0:.24),atWindow?1.057:1.05,sz(pass.y)+(atWindow?-.16:.03));
  for(const [key,visual] of prepVisuals){
   const held=prepSlot(s,key)?.item,prep=positions[key];
   if(visual.userData.item!==held){visual.userData.item=held;visual.clear();if(held){const item=carryModel(held).clone(true);item.scale.setScalar(.93);visual.add(item);}}
   visual.visible=!!prep&&!!held;if(prep)visual.position.set(sx(prep.x),.793,sz(prep.y));
  }
  const key=JSON.stringify([s.layout,s.rotations,s.slots,s.machines,s.dirtyTables,s.plateLimit]);
  if(key!==layoutKey){
   layoutKey=key;layoutRevision++;stations3D.clear();cleanPlates.length=0;pieces.clear();const all=objects(s);
   // GLTF clones share geometry with cached assets. Re-layout detaches the old meshes.
   const counters=Object.entries(all).filter(([k])=>Object.hasOwn(stations,k)&&k!=='serve'&&k!=='bin');
   const cells=new Set(counters.map(([,p])=>p.x+','+p.y)),links={};
   dividerInserts.clear();
   for(const [k,p] of Object.entries(all))if(k.startsWith('plot')&&!s.slots[Number(k.slice(4))]&&p.y===5&&[1,6].includes(p.x))dividerPanel(edge(p.x),edge(p.x+1),false,dividerInserts);
   for(const [k,p] of Object.entries(all)){
    if(k.startsWith('plot')&&!s.slots[Number(k.slice(4))]&&p.y===5&&[1,6].includes(p.x))continue;
    const g=group(pieces);g.position.set(sx(p.x),furnitureMountY,sz(p.y));contact(g,1.6,1);
    if(k==='serve'||k==='bin'||k.startsWith('plot'))g.rotation.y=(s.rotations?.[k]||0)*Math.PI/2;
    if(Object.hasOwn(stations,k)){
     if(k==='serve'){if(p.x!==4||p.y!==5||s.rotations?.[k])furnish(g,kit[k],[1.15,1,1]);continue;}
     if(k==='bin'){
      cyl(g,0x536c62,0,.35,0,.30,.68,.27);cyl(g,0xecb873,0,.704,0,.32,.075,.29);cyl(g,0x363f3d,0,.746,0,.22,.02,.17);continue;
     }
     const has=(dx,dy)=>cells.has((p.x+dx)+','+(p.y+dy));
     const neighbors={n:has(0,-1),e:has(1,0),s:has(0,1),w:has(-1,0)};
     links[k]=Object.keys(neighbors).filter(d=>neighbors[d]).join('');worktop(g,neighbors);
     if(isPrepTable(k))continue;
     const top=group(g);top.rotation.y=(s.rotations?.[k]||0)*Math.PI/2;
     if(crates[k]||k==='board')prepFurniture(top,k);
     else if(k==='rack')cleanPlates.push(...plateRack(top,s.plateLimit??6));
     else if(kit[k]){
      const surface=group(top);
      if(k==='sink'){
       surface.position.set(0,.025,.065);furnish(surface,kit[k],[1.20,1.04,1.04]);
      }else{surface.position.y=.71;furnish(surface,kit[k],[1.16,.98,.95]);}
     }
    }
    else if(k.startsWith('base')||s.slots[Number(k.slice(4))]==='table'){const axis=seatAxis(p,s);table(g);g.rotation.y=axis?.dx?Math.PI/2:0;furnish(g,'table-two-seat',diningScale);}
    else if(s.slots[Number(k.slice(4))]==='gear')counter(g,'soda');else plant(g);
   }
   boardVisual.userData.restingKnife=pieces.getObjectByName('RestingKnife');
   const tables=[all.base0,all.base1,...s.slots.flatMap((kind,i)=>kind==='table'?[all['plot'+i]]:[])];
   s.dirtyTables.forEach((i,n)=>{const t=tables[i];if(!t)return;const used=carryModel('dirty').clone(true);used.scale.setScalar(plateScale);used.position.set(sx(t.x)+.06*n,servingSurfaceY,sz(t.y));pieces.add(used);});
   canvas.dataset.counterLinks=JSON.stringify(links);
  }
  cleanPlates.forEach((plate,i)=>{plate.visible=i<s.plates;});
  actors.forEach((a,j)=>{
   if(!a.pivot.visible)return;
   const p=s.positions[j],px=p.wx??p.x,py=p.wy??p.y,key=px+','+py;
   if(a.held!==s.hands[j])showHeld(a,s.hands[j]);
   if(a.last!==key){
    const next=new T.Vector3(sx(px),.09,sz(py));
    if(!a.last){a.pivot.position.copy(next);a.queue=[];}
    else {
     const speed=p.motion==='dash'?Math.max(walkSpeed,a.pivot.position.distanceTo(next)/.18):p.motion==='step'?a.aim.distanceTo(next)/.105:walkSpeed;
     if(p.motion==='dash')a.queue=[];
     a.queue.push({position:next,speed});
    }
    a.last=key;a.aim.copy(next);a.walkUntil=performance.now()+165;
   }
   a.direction=p.yaw??{down:0,right:Math.PI/2,up:Math.PI,left:-Math.PI/2}[p.dir];
  });
  const ids=new Set();
  for(const q of s.guests||[]){
   ids.add(q.id);let n=guests.get(q.id);
   if(!n){const pivot=group(scene),rig=guestMesh(pivot,q.id%2===0),label=badge();const icon=document.createElement('span'),bar=document.createElement('span'),fill=document.createElement('i');
    bar.className='patience';bar.append(fill);label.append(icon,bar);floor.append(label);
    n={pivot,rig,label,icon,bar,fill,aim:new T.Vector3(),foodBadge:createTableFoodBadge(floor)};guests.set(q.id,n);pivot.position.set(sx(q.x),.08,sz(q.y));}
   const seated=q.phase==='ordered'||q.phase==='bill',axis=seated?seatAxis(q,s):null,side=q.chair===0?-1:1;
   n.aim.set(sx(q.x)+(axis?.dx||0)*side*seatDepth,seated?seatHeight:.09,sz(q.y)+(axis?.dy||0)*side*seatDepth);
   updateTableFoodBadge(n.foodBadge,q,s.mode==='solo',!!s.mixedOrders);
   if(!n.foodBadge.hidden){
    // Place each ticket outside the table edge, away from both the plate and the guest's head.
    const x=sx(q.x)+(axis?.dx?side*.50:.79+side*.07),z=sz(q.y)+(axis?.dx?.64:side*.48);
    (n.foodBadgeAt??=new T.Vector3()).set(x,servingSurfaceY-.095,z);
   }
   const waiting=q.phase==='waiting'||q.phase==='ordered';
   const grouped=(state.guests||[]).some(o=>o.party===q.party&&o.id<q.id&&o.phase===q.phase);
   n.bar.hidden=q.phase!=='waiting'||grouped;n.bar.classList.toggle('urgent',q.patience<=7);
   if(!n.bar.hidden){n.fill.style.transform='scaleX('+Math.max(0,Math.min(1,q.patience/(q.phase==='waiting'?(s.mode==='solo'?45:24):(s.mode==='solo'?75:36))))+')';n.bar.setAttribute('aria-label','เหลือ '+q.patience);}
   const onTable=s.serviceSplit?!!q.foodServed&&seated:q.phase==='bill';
   if(onTable&&!n.meal){
    n.meal=carryModel((s.serviceSplit?'plated-':'meal-')+q.dish).clone(true);n.meal.scale.setScalar(plateScale);scene.add(n.meal);
    n.place=new T.Vector3(sx(q.x)+(axis?.dx||0)*side*plateDepth,servingSurfaceY,sz(q.y)+(axis?.dy||0)*side*plateDepth);
    const source=previous?.hands.findIndex((held,i)=>/^(meal|plated)-/.test(held)&&matchesDish(held.replace(/^(meal|plated)-/,''),q.dish)&&!s.hands[i]&&previous.positions[i]&&Math.abs(previous.positions[i].x-q.x)+Math.abs(previous.positions[i].y-q.y)===1)??-1;
    n.servedFrom=n.place.clone();
    if(source>=0){const chef=actors[source];chef.lift?.socket.getWorldPosition(n.servedFrom);chef.serving=performance.now();}
    const justServed=n.q?.phase==='ordered'&&!n.q.foodServed;
    n.ateAt=justServed||source>=0?performance.now():-Infinity;
    if(justServed)n.hearts=showDiningHearts(floor,q.id);
   }else if(!onTable&&n.meal){n.meal.removeFromParent();n.meal=null;}
   if(s.serviceSplit&&q.drinkServed&&seated&&!n.cup){
    n.cup=group(scene);sodaGlass(n.cup);n.cup.scale.setScalar(.64);
    n.cupPlace=new T.Vector3(sx(q.x)+side*((axis?.dx||0)*.11+(axis?.dy||0)*.31),servingSurfaceY,sz(q.y)+side*((axis?.dy||0)*.11-(axis?.dx||0)*.31));
    const source=previous?.hands.findIndex((hand,i)=>hand==='soda'&&!s.hands[i]&&Math.abs(previous.positions[i].x-q.x)+Math.abs(previous.positions[i].y-q.y)===1)??-1;
    n.cupFrom=n.cupPlace.clone();if(source>=0)actors[source].lift?.socket.getWorldPosition(n.cupFrom);
    n.cupAt=performance.now();n.cup.position.copy(n.cupFrom);
   }
   else if(!seated&&n.cup){n.cup.removeFromParent();n.cup=null;}
   n.q=q;n.icon.textContent=s.outdoorQueue&&q.phase==='waiting'?(q.queueIndex===0?'♡ รับลูกค้า':'คิว '+(q.queueIndex+1)):(waiting&&q.patience<=7&&!grouped?'! ':'')+(q.phase==='waiting'?'♡':q.phase==='bill'?(s.autoDiningPay?'':'฿'):q.mood==='happy'?(s.autoDiningPay?'฿✓':'♥'):'');
  }
  for(const [id,n] of guests)if(!ids.has(id)){n.meal?.removeFromParent();n.cup?.removeFromParent();n.pivot.removeFromParent();n.label.remove();n.foodBadge.remove();n.hearts?.remove();guests.delete(id);}
 }
 // Small floor-hugging puffs are pooled and spawned from actual movement, not joystick intent.
 const dustCanvas=document.createElement('canvas');dustCanvas.width=dustCanvas.height=64;
 const dustInk=dustCanvas.getContext('2d');
 dustInk.lineJoin='round';dustInk.lineWidth=1.1;dustInk.strokeStyle='#e6c89d';
 const dustTint=dustInk.createLinearGradient(0,12,0,52);dustTint.addColorStop(0,'#fffdf3');dustTint.addColorStop(1,'#f5dcb9');dustInk.fillStyle=dustTint;
 dustInk.beginPath();dustInk.moveTo(11,42);dustInk.bezierCurveTo(2,38,7,26,16,25);dustInk.bezierCurveTo(14,13,29,8,35,20);dustInk.bezierCurveTo(43,13,53,22,51,28);dustInk.bezierCurveTo(62,29,61,41,52,45);dustInk.bezierCurveTo(43,51,17,50,11,42);dustInk.closePath();dustInk.fill();dustInk.stroke();
 dustInk.fillStyle='#fffdf2';dustInk.beginPath();dustInk.ellipse(27,22,6,3,-.2,0,Math.PI*2);dustInk.fill();
 const dustMap=new T.CanvasTexture(dustCanvas);dustMap.colorSpace=T.SRGBColorSpace;
 const chefDust=group(scene);chefDust.name='ChefRunPuffs';
 const dustPool=Array.from({length:18},()=>{const sprite=new T.Sprite(new T.SpriteMaterial({map:dustMap,transparent:true,depthWrite:false}));sprite.visible=false;chefDust.add(sprite);return {sprite,created:-1000};});
 let dustCursor=0;
 function leaveDust(a,now,dt,dx,dz){
  const speed=Math.hypot(dx,dz);
  if(reduced.matches||!a.pivot.visible||state.phase!=='open'||speed<dt*2.35||speed>.92||now<(a.nextDust??0))return;
  a.nextDust=now+105;const ux=dx/speed,uz=dz/speed;
  const pos=a.pivot.position,side=(dustCursor%2?1:-1)*.09,puff=dustPool[dustCursor++%dustPool.length];
  Object.assign(puff,{created:now,x:pos.x-ux*.28-uz*side,z:pos.z-uz*.28+ux*side,dx:-ux*.20,dz:-uz*.20});
  puff.sprite.userData.chef=a.character;
  puff.sprite.material.color.setHex(a.character==='dudu'?0xfff2dc:0xffe6c3);
  puff.sprite.material.rotation=side*1.5;
 }
 function ageDust(now){
  for(const {sprite,created,x,z,dx,dz} of dustPool){
   const t=(now-created)/375;sprite.visible=!reduced.matches&&state.phase==='open'&&t>=0&&t<1;
   if(sprite.visible){sprite.position.set(x+t*dx,.14+t*.12,z+t*dz);sprite.scale.set(.23+t*.27,.19+t*.19,1);sprite.material.opacity=.71*(1-t)*(1+.41*t);}
  }
 }
 const illustrationRay=new T.Vector3(),illustrationCarry=new T.Vector3(),illustrationOffset=new T.Vector3(),illustrationCamera=new T.Quaternion();
 function frame(now){
  requestAnimationFrame(frame);if(!state||floor.closest('#game').hidden)return;
  const dt=Math.min(.05,(now-frameTime)/1000);frameTime=now;
  const wallTime=Date.now();
  for(const [key,v] of stations3D){
   const job=state.jobs?.[key];
   if(v.dock&&job?.stage==='loaded'&&job.actor!=null){
    const lift=actors[job.actor]?.lift;
    if(lift){v.from??=new T.Vector3();lift.socket.getWorldPosition(v.from);v.model.worldToLocal(v.from);}
   }
   drawStation(v,key,state,reduced.matches,wallTime);
  }
  const focused=targetMark.userData.target,workingTarget=state.jobs?.[focused];
  progressRing.visible=targetMark.visible&&workingTarget?.stage==='working';
  if(progressRing.visible){
   progressRing.position.copy(targetMark.position);
   progressRing.position.y=({rice:1.22,soda:1.34,sink:.92,burger:1.25,fries:1.25,pizza:1.30})[focused]+.008;
   const progress=T.MathUtils.clamp((wallTime-workingTarget.starts)/(workingTarget.ends-workingTarget.starts),0,1);
   progressRing.geometry.setDrawRange(0,6*(reduced.matches?64:Math.max(3,Math.ceil(64*progress))));
  }
  for(const [seat,a] of actors.entries()){
   const active=Object.entries(state.jobs||{}).find(([,j])=>j.actor===seat&&!j.unattended),key=active?.[0],job=active?.[1];
   const pos=a.pivot.position,fromX=pos.x,fromZ=pos.z;let time=dt;
   while(a.queue?.length && time>0){
    const {position:dest,speed:velocity}=a.queue[0],dx=dest.x-pos.x,dz=dest.z-pos.z,steps=Math.hypot(dx,dz);
    if(steps<=velocity*time){pos.copy(dest);a.queue.shift();time-=steps/velocity;}
    else {pos.lerp(dest,velocity*time/steps);time=0;}
   }
   leaveDust(a,now,dt,pos.x-fromX,pos.z-fromZ);
   const station=key&&objects(state)[key];
   const facing=station?Math.atan2(sx(station.x)-pos.x,sz(station.y)-pos.z):a.direction;
   const turn=Math.atan2(Math.sin(facing-a.pivot.rotation.y),Math.cos(facing-a.pivot.rotation.y));
   a.pivot.rotation.y+=turn*(reduced.matches?1:1-Math.exp(-18*dt));
   const moving=a.queue?.length>0||now<a.walkUntil,pose=job?'station':now<a.fxUntil?a.effect:moving?'walk':'idle';
   resetLiftPose(a.lift);
   if(a.mixer){
    const clip=a.clips.get(pose);
    if(!clip&&a.active){a.active.stop();a.active=null;}
    if(clip&&a.active!==clip){a.active?.fadeOut(.08);clip.reset().fadeIn(.08).play();a.active=clip;}
    a.mixer.update(reduced.matches?0:dt);
    if(!clip&&a.nodes){const swing=!reduced.matches&&(moving||now<a.fxUntil)?Math.sin(now*.026)*.35:0;a.nodes.slice(0,4).forEach((n,j)=>{if(n)n.rotation.x=(j%2?-1:1)*swing;});}
   }
   if(a.nodes){
    const l=a.nodes[2],r=a.nodes[3],head=a.nodes[4];
    if(a.savedPose&&!job){
     for(const [node,position,quaternion] of a.savedPose){node.position.copy(position);node.quaternion.copy(quaternion);}
     a.savedPose=null;
    }
    if(job&&l&&r&&head){
     if(!a.savedPose)a.savedPose=[l,r,head].map(n=>[n,n.position.clone(),n.quaternion.clone()]);
     const working=job.stage==='working',wave=working&&!reduced.matches?Math.sin((wallTime-job.starts)*.013):0;
     // The original arms pivot at their shoulders. Work effects stay at the station;
     // do not draw a per-frame bridge from a paw to the appliance.
     [l,r,head].forEach((n,j)=>{n.position.copy(a.savedPose[j][1]);n.quaternion.copy(a.savedPose[j][2]);});
     l.rotation.x-=key==='sink'?1.42+wave*.15:1.02-wave*.10;
     r.rotation.x-=key==='soda'?1.72:key==='sink'?1.49-wave*.17:1.66+wave*.22;
     l.rotation.z+=key==='sink'?-wave*.11:.06;
     r.rotation.z+=key==='sink'?wave*.16:wave*.29;
     head.rotation.x+=.10;head.rotation.z+=wave*.028;
    }
    if(key==='soda'&&stations3D.has(key)&&r){const v=stations3D.get(key);v.hand??=new T.Vector3();(a.rig.getObjectByName('RightPaw')||r).getWorldPosition(v.hand);v.model.worldToLocal(v.hand);}
   }
   const wash=a.lift;
   if(wash?.wash){
    const washing=key==='sink'&&job?.actor===seat&&!a.illustration;
    wash.wash.visible=washing&&!stations3D.get('sink')?.washBasin;
    if(washing){
     const working=job.stage==='working',at=working?Math.max(0,wallTime-job.starts):0;
     const rhythm=working&&!reduced.matches?Math.sin(at*.015):0;
     for(const limb of wash.arms){
      limb.target.set(limb.sign*(limb.sign>0?-.048+rhythm*.077:-.034),-.037,.122).normalize();
      limb.arm.quaternion.setFromUnitVectors(limb.aim,limb.target);
     }
     const paw=wash.arms[1]?.paw;
     if(paw){
      paw.getWorldPosition(wash.washHand);a.rig.worldToLocal(wash.washHand);
      wash.sponge.position.set(wash.washHand.x-.018,wash.washHand.y+.011,wash.washHand.z+.029);
     }
     wash.sponge.visible=working;
     wash.sponge.rotation.y=.31+rhythm*.24;
     wash.plate.rotation.x=.49+rhythm*.09;wash.plate.rotation.z=-.10+rhythm*.09;
     wash.suds.forEach((b,i)=>{
      b.visible=working;
      const t=reduced?.48:((at/520+i*.137)%1),th=i*2.399;
      b.position.copy(wash.sponge.position);
      b.position.x+=(.017+t*.081)*Math.cos(th);
      b.position.y+=.019+t*.105;
      b.position.z+=.02+Math.sin(th)*t*.063;
      b.scale.setScalar(.023*(1-.32*t));
     });
    }
   }
   animateLift(a,!!job);
   const lift=a.lift,board=state.board;
   const choppingHere=board?.by===seat&&board.readyAt>wallTime;
   if(a.serving!=null&&!a.held&&!job&&!reduced.matches&&a.nodes&&now-a.serving<350){
    const u=Math.max(0,(now-a.serving)/350);
    a.nodes[2].rotation.x=a.nodes[3].rotation.x=-1.48*(1-u);
   }
   if(choppingHere&&a.nodes){
    const phase=(wallTime-board.startedAt)/(board.readyAt-board.startedAt);
    const r=a.nodes[3],l=a.nodes[2],wave=reduced.matches?0:Math.cos(phase*Math.PI*8);
    r.rotation.x=-2.08+wave*.42;l.rotation.x=-1.26;
   }
   if(lift){
    const model=lift.socket.children[0],food=model?.getObjectByName('FoodOnPlate');
    const u=a.scooping!=null&&!reduced.matches?(now-a.scooping)/550:1;
    if(food){
     food.visible=true;
     food.position.set(0,.033+(u<1?Math.sin(Math.PI*Math.max(0,u))*.047:0),0);
    }
    if(lift.posing)carryGrip(lift,a.held);
   }
   const prance=moving&&!job&&!reduced.matches;
   a.rig.position.y=prance?.068*Math.pow(Math.max(0,Math.sin(now*.025)),1.5):0;
   a.rig.rotation.z=prance?Math.sin(now*.015)*.060:0;
   a.rig.rotation.x=prance?.055+Math.cos(now*.025)*.028:0;


  }
  frameCamera(dt);revealChefs(dt);
  for(const n of guests.values()){
   const moving=n.pivot.position.distanceTo(n.aim)>.05;
   if(moving)n.pivot.rotation.y=Math.atan2(n.aim.x-n.pivot.position.x,n.aim.z-n.pivot.position.z);
   n.pivot.position.lerp(n.aim,reduced.matches?1:1-Math.exp(-17*dt));
   n.rig.rotation.z=reduced.matches?0:n.q.mood==='happy'?Math.sin(now*.014)*.12:n.q.mood==='sad'||n.q.patience<8?Math.sin(now*.019)*.055:0;
   if(state.outdoorQueue&&n.q.phase==='waiting'&&!moving)n.pivot.rotation.y=n.q.queueIndex===0?Math.PI:-Math.PI/2;
   if(['ordered','bill'].includes(n.q.phase)){const facing=seatAxis(n.q,state);if(facing)n.pivot.rotation.y=Math.atan2(facing.dx,facing.dy)+(n.q.chair===0?0:Math.PI);}
   const delight=n.meal&&!reduced.matches?Math.sin(Math.PI*T.MathUtils.clamp((now-n.ateAt-420)/900,0,1)):0;
   n.rig.position.y=(!reduced.matches&&moving?.035*Math.abs(Math.sin(now*.017)):0)+.055*delight;
   const bite=n.meal&&!reduced.matches?T.MathUtils.clamp((now-n.ateAt-220)/940,0,1):1;
   const munch=n.meal?Math.abs(Math.sin(Math.PI*2*bite)):0;
   n.rig.rotation.x=munch*.22; n.rig.rotation.z+=delight*Math.sin(now*.018)*.14;
   for(const paw of n.rig.userData.paws){
    paw.position.y=.38+munch*.19;paw.position.z=.15+munch*.085;paw.rotation.x=-munch*.70;
   }
   if(n.meal){
    const t=reduced.matches?1:T.MathUtils.clamp((now-n.ateAt)/250,0,1);
    n.meal.position.copy(n.servedFrom).lerp(n.place,t);n.meal.position.y+=Math.sin(t*Math.PI)*.085;
   }
   if(n.cup){const t=reduced.matches?1:T.MathUtils.clamp((now-n.cupAt)/280,0,1);n.cup.position.copy(n.cupFrom).lerp(n.cupPlace,t);n.cup.position.y+=Math.sin(Math.PI*t)*.10;}
   const [x,y]=project(n.pivot.position.x,n.pivot.position.y+1.15,n.pivot.position.z);
   n.label.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)';
   const celebrating=!!n.hearts?.isConnected&&!!n.meal;
   if(n.hearts?.isConnected){
    if(!celebrating)n.hearts.remove();
    else n.hearts.style.transform='translate('+x+'px,'+(y-5)+'px)';
   }
   n.icon.style.visibility=celebrating?'hidden':'';
   if(!n.foodBadge.hidden&&n.foodBadgeAt){
    const [foodX,foodY]=project(n.foodBadgeAt.x,n.foodBadgeAt.y,n.foodBadgeAt.z);
    n.foodBadge.style.transform='translate('+foodX+'px,'+foodY+'px) translate(-50%,-50%)';
   }
  }
  const all=objects(state);
  updateStationStatus(stationStatus,state,all);
  for(const [badge,key] of [[stationStatus.sink,'sink'],[stationStatus.rice,'scoop'],[stationStatus.soda,'soda']])if(!badge.hidden&&all[key]){
   const [x,y]=project(sx(all[key].x),key==='soda'?1.87:1.62,sz(all[key].y)-.10);
   badge.style.visibility=x<-10||x>canvas.clientWidth+10||y<0||y>canvas.clientHeight?'hidden':'';
   badge.style.left=Math.max(badge.offsetWidth*.5,Math.min(canvas.clientWidth-badge.offsetWidth*.5,x))+'px';
   badge.style.top=y+'px';
  }
  const loadedParts=state.wok?.parts||[];wokCue.hidden=!(loadedParts.length||state.wok?.rice)||!!state.wok?.ready||state.phase!=='open';
  if(!wokCue.hidden){const [x,y]=project(sx(all.rice.x),1.58,sz(all.rice.y)-.08);wokCue.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)';
   for(const chip of cues){
    const grain=chip.dataset.kind==='grain',on=grain?!!state.wok?.rice:loadedParts.includes(chip.dataset.kind);
    if(grain)chip.hidden=!on;
    if(chip.dataset.active!==String(on))chip.dataset.active=String(on);
   }
   wokCue.setAttribute('aria-label','ใส่แล้ว: '+[...(state.wok.rice?['ข้าวสุก']:[]),...loadedParts.map(k=>ingredients[k].name)].join(', '));
  }
  for(const b of floor.querySelectorAll('.spot')){const p=all[b.dataset.act];if(!p)continue;const [x,y]=project(sx(p.x),1.02,sz(p.y));b.style.left=x+'px';b.style.top=y+'px';b.style.width=Math.min(64,(project(sx(p.x+1),1.02,sz(p.y))[0]-x)*.94)+'px';b.style.height=Math.min(50,(project(sx(p.x),1.02,sz(p.y+1))[1]-y)*.97)+'px';}
  const preview=edit.active()&&edit.preview();
  ghost.visible=previewArrow.visible=!!preview;seatPreview.visible=!!preview?.table;
  if(preview){ghost.position.set(sx(preview.x),.90,sz(preview.y));ghostMat.color.setHex(preview.ok?0x219e69:0xc83b42);
   seatPreview.position.copy(ghost.position);seatPreview.position.y+=.05;seatPreview.rotation.y=(preview.rotation||0)*Math.PI/2;
   previewArrow.position.copy(ghost.position);previewArrow.position.y+=.055;
   const angle=(preview.rotation||0)*Math.PI/2;previewArrow.setDirection(new T.Vector3(Math.sin(angle),0,Math.cos(angle)));}

  canvas.dataset.camera=center.x.toFixed(2)+','+center.z.toFixed(2);
  if(burst){
   const age=(now-burst.at)/590;
   particles.forEach((m,i)=>{m.visible=age<1&&!reduced.matches;if(!m.visible)return;
    m.material=material(burst.kind==='soda'?0xc0ffff:0xffedcf);m.position.set(burst.x+Math.sin(i*4.2+age)*age*.32,1.35+age*(.4+i*.05),burst.z+Math.cos(i*3.5)*age*.17);});
   if(age>=1)burst=null;
  }
  knife.visible=chopping.visible=!!state.board?.readyAt;
  if(boardVisual.userData.restingKnife)boardVisual.userData.restingKnife.visible=!knife.visible;
  if(knife.visible){
   const board=all.board;const progress=T.MathUtils.clamp((Date.now()-state.board.startedAt)/(state.board.readyAt-state.board.startedAt),0,1);
   chopping.position.set(sx(board.x),.91,sz(board.y));chopping.geometry.setDrawRange(0,6*Math.max(1,Math.ceil(progress*40)));
   knife.position.set(sx(board.x)+.12,.99+(reduced.matches?0:.17*Math.abs(Math.sin(progress*4*Math.PI))),sz(board.y)+.02);
   knife.rotation.z=reduced.matches?0:.22*Math.cos(progress*4*Math.PI);
  }
  canvas.dataset.chefPositions=actors.map(a=>[a.pivot.position.x.toFixed(3),a.pivot.position.z.toFixed(3)].join(',')).join('|');
  ageDust(now);
  for(const [i,car] of streetCars.entries()){const lap=(reduced.matches?(i?15:5):(now*.00085+i*14))%(X*width+6);car.position.x=i?right+3-lap:left-3+lap;}
  renderer.render(scene,camera);
 }
 refresh();requestAnimationFrame(frame);
 return {update,projectCell:(x,y)=>project(sx(x),.075,sz(y)),fx(action,i){const p=state&&objects(state)[action];if(!state?.jobs&&p&&['rice','soda','fries','burger','pizza','sink'].includes(action))burst={at:performance.now(),x:sx(p.x),z:sz(p.y),kind:action};const a=actors[i];if(a){a.fxUntil=performance.now()+590;a.effect=action==='sink'?'wash':['serve','service','pickup','drop'].includes(action)?'serve':'cook';}}};
}
