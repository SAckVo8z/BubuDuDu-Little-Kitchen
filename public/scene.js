import {makeWorld,createTableFoodBadge,updateTableFoodBadge,showDiningHearts,createStationStatus,updateStationStatus} from './world3d.js';
import {dishes,heldLabel,contextAction,wokModes,stationWokModes,artIcon,guestWantsDrink} from './menu.js';
import {stations,plots,baseTables,width,height,objects,placement,seatAxis,planPurchase,isPrepTable,prepTableKeys,prepSlot} from './map.js';
const ns='http://www.w3.org/2000/svg';
const picture=(name,x,y,w,h,cls='')=>'<image class="'+cls+'" href="/art/'+name+'.svg'+(name==='station-soda'?'?v=cola-red-3':'')+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>';
function bear(i){
 const who=i?'dudu':'bubu';
 return ['idle','walk','action','wash','serve'].map(p=>'<image class="sprite '+p+'" x="-38" y="-82" width="76" height="89" href="/art/'+who+'-'+p+'.svg"/>').join('');
}
export function mountScene(send){
 const floor=document.querySelector('.floor');
 floor.innerHTML='<div class="world"><svg id="map" viewBox="0 0 960 480" preserveAspectRatio="none" role="img" aria-label="แผนที่ครัวและหมีสองตัว"></svg></div>';
 const world=floor.firstChild,svg=world.firstChild;
 const modes=document.createElement('div');modes.id='wok-modes';modes.hidden=true;modes.setAttribute('aria-label','วิธีปรุงอาหารในกระทะ');
 for(const mode of ['rice','pan','soup','stew','curry']){const b=document.createElement('button');b.type='button';b.dataset.mode=mode;b.onclick=()=>send('wokMode',{mode});modes.append(b);}
 floor.parentElement.append(modes);

 const cx=x=>(x+.5)*960/width, cy=y=>(y+.5)*480/height;
 const tools={pantry:'prop-planter',butcher:'station-grill',potatoes:'prop-planter',board:'station-pass',bin:'prop-planter',scoop:'station-scoop',rice:'station-wok',soda:'station-soda',serve:'station-pass',prepTable:'station-pass',burger:'station-grill',pizza:'station-oven',fries:'station-fryer',rack:'station-rack',sink:'station-washer'};
 const rackFixture=p=>'<svg x="'+(cx(p.x)-36.75)+'" y="'+(cy(p.y)-29.75)+'" width="73.5" height="63.75" viewBox="0 0 120 106">'+picture('station-rack',0,0,120,106)+[0,1,2,3].map(i=>'<g data-rack-plate="'+i+'" visibility="hidden" transform="translate('+(i%2?79:42)+' '+(i<2?45:80)+')" stroke="#546b60" stroke-width="1.3"><path d="M-15 0v3c0 5 30 5 30 0V0" fill="#e3d1a8"/><ellipse rx="15" ry="5" fill="#fff9e7"/><ellipse rx="11.5" ry="3.1" fill="none" stroke="#79ad96"/></g>').join('')+'</svg>';
 const fixture=([k,p])=>k==='rack'?rackFixture(p):isPrepTable(k)?'<rect x="'+(cx(p.x)-33)+'" y="'+(cy(p.y)-13)+'" width="66" height="28" rx="6" fill="#e9b06d" stroke="#82533a" stroke-width="3"/>':picture(tools[k],cx(p.x)-49,cy(p.y)-51,98,85,k==='rice'?'pan':'');
 svg.innerHTML='<image href="/art/kitchen-scene.svg" width="960" height="480"/><path d="M0 132H960V246H0Z" fill="#155563" opacity=".12" pointer-events="none"/>'+picture('prop-exterior-tile',365,432,108,48)+
  picture('prop-door-entrance',cx(3)-45,395,90,74)+picture('prop-door-exit',cx(5)-45,395,90,74)+
  '<defs id="parts"><g id="fixtures"></g><g id="furnish"></g><g id="walls"></g><g id="guests"></g><g id="actors"></g></defs><g id="depth-layer"></g><rect id="ghost" rx="5" width="118" height="51" visibility="hidden" pointer-events="none"/>';
 const wall=svg.querySelector('#walls');
 wall.innerHTML=[0,3,4,5,7].map(x=>'<g id="wall-'+x+'" data-depth="284">'+picture(x===4?'prop-partition-pass':'prop-partition-wall',cx(x)-64,219,128,91)+'</g>').join('');

 const designer=document.getElementById('designer'),piece=document.getElementById('piece'),apply=document.getElementById('apply-place'),hint=document.getElementById('place-hint');
 let preview=null,purchase=null,rotation;
 const cancel=document.getElementById('cancel-place');
 function restorePicker(){piece.hidden=false;piece.disabled=false;designer.querySelector('summary').textContent='ย้ายเฟอร์นิเจอร์';}
 function stopEdit(){purchase=null;rotation=undefined;restorePicker();designer.open=false;resetPreview();}
 cancel.onclick=stopEdit;
 document.getElementById('rotate-piece').onclick=()=>{rotation=((preview?.rotation??rotation??current.rotations?.[piece.value]??0)+1)%4;const p=preview||objects(current)[piece.value];if(p)chooseCell(p.x,p.y);};
 function resetPreview(){preview=null;apply.disabled=true;svg.querySelector('#ghost').setAttribute('visibility','hidden');hint.textContent='เลือกของแล้วแตะพื้นเพื่อดูตำแหน่ง';}
 designer.ontoggle=()=>{floor.classList.toggle('editing',designer.open);if(!designer.open){purchase=null;restorePicker();rotation=undefined;resetPreview();}};
 piece.onchange=()=>{rotation=undefined;resetPreview();};
 apply.onclick=()=>{if(!preview||apply.disabled)return;const key=purchase?.key||piece.value;
  send(purchase?'purchase':'relocate',{...preview,key,kind:purchase?.kind,revision:current.revision,rotation:preview.rotation});apply.disabled=true;};
 const labels={riceSupply:'ถุงข้าวสาร',pantry:'ลังผัก',butcher:'ลังเนื้อ',potatoes:'ลังมัน',board:'เขียง',bin:'ถังขยะ',sink:'ล้าง',rack:'ชั้นจาน',burger:'ย่าง',pizza:'อบ',fries:'ทอด',scoop:'ตักข้าว',rice:'ผัดข้าว',soda:'โซดา',serve:'รับถาด',prepTable:'โต๊ะพัก 1',prepTable2:'โต๊ะพัก 2',prepTable3:'โต๊ะพัก 3'};
 for(const [action,p] of Object.entries(stations)){
  const b=document.createElement('button');b.className='spot';b.dataset.act=action;b.textContent=labels[action];b.setAttribute('aria-label',labels[action]);b.style.left=(p.x+.5)/8*100+'%';b.style.top=(p.y+(action==='serve'?.48:.65))/9*100+'%';b.onclick=()=>send('visit',{station:action});world.append(b);
 }
 function chooseCell(x,y){const key=purchase?.key||piece.value;
   const table=purchase?.kind==='table'||!purchase&&(key.startsWith('base')||key.startsWith('plot')&&current.slots[Number(key.slice(4))]==='table');
   const axis=table&&!purchase?seatAxis(objects(current)[key],current):null;
   const displayRotation=rotation??current.rotations?.[key]??(axis?.dx?1:0);
   const plan=purchase&&planPurchase(current,purchase.kind,purchase.key,x,y,rotation);const err=purchase?plan.error:placement(current,piece.value,x,y,displayRotation),ghost=svg.querySelector('#ghost');
   ghost.setAttribute('width',960/width-2);ghost.setAttribute('x',x*960/width);ghost.setAttribute('y',y*480/9);ghost.setAttribute('fill',err?'#eb625999':'#65be8a99');ghost.setAttribute('visibility','visible');
   hint.textContent=err||('วางที่นี่ได้ · '+(displayRotation*90)+'°'+(purchase?' · '+plan.price+' จาก '+current.cash+' เหรียญ':''));preview={x,y,rotation:displayRotation,table,ok:!err};apply.disabled=Boolean(err);return !err;}
 svg.addEventListener('pointerdown',e=>{
  const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const x=Math.floor(point.x/(960/width)),y=Math.floor(point.y*9/480);
  if(current?.phase==='closed'&&designer.open){
   chooseCell(x,y);return;
  }
  send('move',{x,y});
 });
 const actors=[0,1].map(i=>{const g=document.createElementNS(ns,'g');g.innerHTML=bear(i)+'<image class="held" x="9" y="-37" width="36" height="36"/>';g.classList.add('actor');g.id='chef-'+i;svg.querySelector('#actors').append(g);return g;});
 const stick=document.getElementById('stick'),knob=stick.firstChild;
 let stickPointer=null,analog={x:0,y:0},face=null,heartbeat=0;
 function pulse(){if(face)send('turn',face);else send('stick',analog);}
 function releaseStick(){
  if(stickPointer===null)return;
  stickPointer=null;face=null;analog={x:0,y:0};clearInterval(heartbeat);send('stick',analog);
  knob.style.transform='translate(-50%,-50%)';stick.classList.remove('engaged');
 }
 function dragStick(e){
  const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
  const distance=Math.hypot(dx,dy),radius=Math.min(r.width,r.height)*.30,dead=.15;
  const travel=Math.min(1,distance/radius),power=Math.max(0,(travel-dead)/(1-dead));
  analog={x:distance?dx/distance*power:0,y:distance?dy/distance*power:0};
  face=travel>dead&&power<.16?(Math.abs(dx)>Math.abs(dy)?{dx:Math.sign(dx),dy:0}:{dx:0,dy:Math.sign(dy)}):null;
  knob.style.transform='translate(-50%,-50%) translate('+((dx/(distance||1))*travel*radius)+'px,'+((dy/(distance||1))*travel*radius)+'px)';
  pulse();
 }
 stick.onpointerdown=e=>{
  if(stickPointer!==null)return;e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);
  stick.classList.add('engaged');dragStick(e);heartbeat=setInterval(pulse,85);
 };
 stick.onpointermove=e=>{if(e.pointerId===stickPointer)dragStick(e);};
 stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId===stickPointer)releaseStick();};
 window.addEventListener('blur',releaseStick);
 matchMedia('(orientation: portrait)').addEventListener('change',e=>{if(e.matches)releaseStick();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseStick();});
 function press(b){
  if(b.dataset.input!=='action'){send(b.dataset.input);return;}
  const {verb,key}=contextAction(current,seatIndex);send('action',{verb,target:key??null});
 }
 document.querySelectorAll('[data-input]').forEach(b=>{
  b.onpointerdown=e=>{e.preventDefault();if(b.getAttribute('aria-disabled')!=='true')press(b);};
  b.onclick=e=>{if(e.detail===0)press(b);};
 });
 let lastSlots='',current,seatIndex,endDash=0,coolFrame=0;
 const dash=document.querySelector('[data-input=dash]'),actionKey=document.querySelector('[data-input=action]');
 function cooldown(){
  const left=Math.max(0,endDash-performance.now());
  dash.style.setProperty('--remaining',(left/1400*360)+'deg');dash.classList.toggle('cooling',left>0);
  dash.setAttribute('aria-disabled',String(left>0||dash.disabled));dash.lastChild.textContent=left>0?(left/1000).toFixed(1)+'s':'Dash';
  coolFrame=left>0?requestAnimationFrame(cooldown):0;
 }
 for(const [k,icon] of Object.entries({action:'✦',dash:'»'})){
  const b=document.querySelector('[data-input='+k+']');const caption=b.textContent;b.replaceChildren();
  const glyph=document.createElement('i'),label=document.createElement('span');glyph.setAttribute('aria-hidden','true');glyph.textContent=icon;label.textContent=caption;b.append(glyph,label);
 }

 window.addEventListener('keydown',e=>{
  if(!current||e.target.matches('input,select'))return;
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]};
  if(!dirs[e.key])return;e.preventDefault();const [dx,dy]=dirs[e.key],p=current.positions[seatIndex];send(e.shiftKey?'turn':'step',{dx,dy});
 });
 const flat=new URLSearchParams(location.search).get('renderer')==='2d',flatFoodBadges=new Map(),flatHearts=new Map();let space=null,flatStationStatus=null;
 if(!flat){
  space=makeWorld(floor,send,{active:()=>current?.phase==='closed'&&designer.open,choose:chooseCell,preview:()=>preview});
  floor.classList.add('spatial');
  for(const b of world.querySelectorAll('.spot'))floor.append(b);
  floor.projectCell=(x,y)=>space.projectCell(x,y);
 }
 return {buy(kind,key){
  purchase={kind,key};rotation=0;piece.disabled=true;piece.hidden=true;designer.open=true;
  designer.querySelector('summary').textContent='วาง'+({table:'โต๊ะพร้อมเก้าอี้',gear:'อุปกรณ์ประหยัดไฟ',burger:'เตาย่าง',pizza:'เตาอบ',fries:'หม้อทอด'})[kind];
  const start=objects(current)[key]||stations[key];chooseCell(start.x,start.y);
 },draw(s,seat,online,dashRemaining){
  if(current&&current.revision!==s.revision&&purchase)stopEdit();
  current=s;seatIndex=seat;space?.update(s,seat);
  const options=s.wok?.mode!==undefined&&s.phase==='open'&&!s.jobs.rice&&!s.wok.ready&&!s.hands[seat]?(s.rushMenu?stationWokModes(s):wokModes(s.wok.parts,!!s.mixedOrders).filter(([id])=>(s.riceWorkflow||id!=='stew')&&(!s.wok.rice||id==='rice'))):[];
  modes.hidden=options.length<2;
  for(const b of modes.children){const option=options.find(([id])=>id===b.dataset.mode);b.hidden=!option;if(option&&b.textContent!==option[1])b.textContent=option[1];b.setAttribute('aria-pressed',String(b.dataset.mode===s.wok?.mode));}
  const destination=i=>{const g=s.guests?.find(q=>q.id===s.tickets?.[i]&&q.table!==null);return g?' → T'+(g.table+1):'';};
  document.getElementById('carried').textContent=s.positions.map((_,i)=>((s.characters?.[i]||['bubu','dudu'][i])==='dudu'?'Dudu':'Bubu')+' · '+heldLabel(s.hands[i])+destination(i)).join(' / ')+' / ถาด · '+(s.tray?heldLabel(s.tray):'ว่าง')+' · จาน '+s.plates+(s.plateLimit?'/'+s.plateLimit:'')+(prepTableKeys.map((key,i)=>prepSlot(s,key)?.item?' / โต๊ะพัก '+(i+1)+' · '+heldLabel(prepSlot(s,key).item):'').join(''));
  const all=objects(s);
  if(!space){
   flatStationStatus??=createStationStatus(world,send);
   updateStationStatus(flatStationStatus,s,all);
   for(const [badge,key] of [[flatStationStatus.sink,'sink'],[flatStationStatus.rice,'scoop'],[flatStationStatus.soda,'soda']])if(!badge.hidden&&all[key]){
    const x=Math.max(52,cx(all[key].x));badge.style.left=x/9.6+'%';badge.style.top=(cy(all[key].y)-30)/4.8+'%';
   }
  }
  const guests=svg.querySelector('#guests'), list=s.guests||[];
  const phases={arriving:'กำลังมา',waiting:'รอรับ',following:'เดินตามไปโต๊ะ',ordered:'รออาหาร',bill:s.autoDiningPay?'กำลังกิน':'รอคิดเงิน',leaving:'กำลังออก'};
  const visible=new Set();
  for(const g of list){
   let node=guests.querySelector('[data-id="'+g.id+'"]');
   if(!node){node=document.createElementNS(ns,'g');node.dataset.id=g.id;node.id='guest-'+g.id;node.innerHTML='<image x="-34" y="-71" width="67" height="78"/><text text-anchor="middle" y="-61" fill="#45372c" stroke="#fff1d0" stroke-width="4" paint-order="stroke" font-size="17" font-weight="700"></text>';guests.append(node);}
   const pose=g.phase==='leaving'?(g.mood==='happy'?'happy':'leave'):['arriving','following'].includes(g.phase)?'walk':g.phase==='bill'?'eat':g.patience<8?'annoyed':'idle';
   const url='/art/customer-'+(g.id%2?'rabbit':'fox')+'-'+pose+'.svg';
   if(node.firstChild.getAttribute('href')!==url)node.firstChild.setAttribute('href',url);
   const fed=!!g.foodServed||g.phase==='bill';
   if(!space&&fed&&node.dataset.phase==='ordered'&&node.dataset.fed==='false'){
    flatHearts.get(g.id)?.remove();flatHearts.set(g.id,showDiningHearts(world,g.id));
   }
   node.dataset.phase=g.phase;node.dataset.fed=String(fed);visible.add(node);
   const seated=['ordered','bill'].includes(g.phase);
   const offset=seated?(g.chair===0?-1:1):0;
   const axis=seated?seatAxis(g,s):null;
   if(flat&&seated){
    let badge=flatFoodBadges.get(g.id);
    if(!badge){badge=createTableFoodBadge(world);flatFoodBadges.set(g.id,badge);}
    updateTableFoodBadge(badge,g,s.mode==='solo',!!s.mixedOrders);
    badge.style.left=(cx(g.x)+(axis?.dx?offset*22:37))/9.6+'%';
    badge.style.top=(cy(g.y)+(axis?.dx?34:offset*21))/4.8+'%';
    badge.style.transform='translate(-50%,-50%)';
   }
   const gx=cx(g.x)+(axis?.dx||0)*offset*29+(!seated&&g.count===2?(g.member?14:-14):0);
   const gy=cy(g.y)+9+(axis?.dy||0)*offset*16,hearts=flatHearts.get(g.id);
   if(hearts?.isConnected&&seated){hearts.style.left=gx/9.6+'%';hearts.style.top=(gy-62)/4.8+'%';}
   node.style.transform='translate('+gx+'px,'+gy+'px)';
   node.dataset.depth=gy;
   node.lastChild.textContent=g.mood==='happy'?(s.autoDiningPay?'฿✓':'♥'):g.mood==='sad'?'…':g.phase==='waiting'?'! '+g.patience:g.phase==='bill'?(s.autoDiningPay?'':'฿'):g.phase==='ordered'?'':g.table!==null?'T'+(g.table+1):'';
  }
  for(const n of [...guests.children])if(!visible.has(n))n.remove();
  for(const [id,hearts] of flatHearts)if(!hearts.isConnected||!list.some(g=>g.id===id&&g.table!=null)){hearts.remove();flatHearts.delete(id);}
  for(const [id,badge] of flatFoodBadges)if(!list.some(g=>g.id===id&&(g.phase==='ordered'||g.phase==='bill'))){badge.remove();flatFoodBadges.delete(id);}
  document.getElementById('customer').textContent=list.filter(g=>!['arriving','leaving'].includes(g.phase)).map(g=>(g.phase==='ordered'?dishes[g.dish].label+(guestWantsDrink(s,g)?' + โซดา':''):phases[g.phase])+(g.table===null?'':' T'+(g.table+1))+(['waiting','ordered'].includes(g.phase)?' · '+g.patience+'s':'')).join(' / ');
  const me=s.positions[seat],clamp=(v,limit)=>Math.max(-limit,Math.min(limit,v));
  const ox=clamp((3.5-me.x)*2.3,4),oy=clamp((4-me.y)*2.1,4);
  if(!world.dataset.camera||Math.abs(me.x-Number(world.dataset.cx))>=2||Math.abs(me.y-Number(world.dataset.cy))>=2){
   world.style.transform='translate('+ox+'%,'+oy+'%) scale(1.09)';world.dataset.camera=ox+','+oy;world.dataset.cx=me.x;world.dataset.cy=me.y;
  }
  const pos=s.positions[seat],adjacent=p=>p&&Math.abs(p.x-pos.x)+Math.abs(p.y-pos.y)<=1;
  const action=contextAction(s,seat);actionKey.firstChild.textContent=action.icon;actionKey.lastChild.textContent=action.label;
  actionKey.dataset.verb=action.verb;actionKey.dataset.target=action.key||'';actionKey.setAttribute('aria-label',action.label);
  dash.disabled=s.phase!=='open'||online.length!==(s.mode==='solo'?1:2)||!online.every(Boolean);
  endDash=performance.now()+dashRemaining;if(!coolFrame)cooldown();

  if(s.phase!=='closed'&&designer.open)designer.open=false;
  const key=JSON.stringify([s.layout,s.rotations,s.slots,s.machines,s.dirtyTables]);
  if(key!==lastSlots){lastSlots=key;resetPreview();
   svg.querySelector('#fixtures').innerHTML=Object.entries(all).filter(([k])=>tools[k]||isPrepTable(k)).map(([k,p])=>'<g id="fix-'+k+'" data-depth="'+(cy(p.y)+(k==='serve'?4:10))+'">'+fixture([k,p])+'</g>').join('');
   const previous=piece.value;piece.replaceChildren();for(const k of Object.keys(all)){
    const o=document.createElement('option');o.value=k;o.textContent=labels[k]||(k.startsWith('base')?'โต๊ะ '+(Number(k.slice(4))+1):'จุดตกแต่ง '+(Number(k.slice(4))+1));piece.append(o);
   }
   if(all[previous])piece.value=previous;
   for(const b of floor.querySelectorAll('.spot')){const p=all[b.dataset.act];if(p){b.style.left=(p.x+.5)/8*100+'%';b.style.top=(p.y+.5)/9*100+'%';}}
   svg.querySelector('#furnish').innerHTML=[all.base0,all.base1,...plots.map((_,i)=>all['plot'+i])].map(({x,y},i)=>{
    const obj=s.slots[i-2]==='gear'?'station-soda':s.slots[i-2]==='table'||i<2?'prop-two-seat-table':'prop-planter';
    const num=i<2?i+1:s.slots.slice(0,i-1).filter(v=>v==='table').length+2;
    const sign=obj==='prop-two-seat-table'?'<text x="'+cx(x)+'" y="'+(cy(y)+20)+'" text-anchor="middle" font-size="14" fill="#fff3ce" stroke="#65452d" stroke-width="3" paint-order="stroke">T'+num+'</text>':'';
    let objectArt=picture(obj,cx(x)-41,cy(y)-38,82,72);
    if(obj==='prop-two-seat-table'&&seatAxis({x,y},s)?.dx)objectArt='<g transform="rotate(90 '+cx(x)+' '+cy(y)+')">'+objectArt+'</g>';
    return '<g id="item-'+i+'" data-depth="'+(cy(y)+4)+'">'+objectArt+sign+(s.dirtyTables.includes(num-1)&&obj==='prop-two-seat-table'?'<ellipse cx="'+cx(x)+'" cy="'+(cy(y)-10)+'" rx="14" ry="4" fill="#a9a7a0"/>':'')+'</g>';
  }).join('');}
  svg.querySelectorAll('#fix-rack [data-rack-plate]').forEach((dish,i)=>dish.setAttribute('visibility',i<Math.min(s.plates,4)?'visible':'hidden'));
  actors.forEach((el,i)=>el.style.display=s.positions[i]?'':'none');
  s.positions.forEach((p,i)=>{
   const g=actors[i],loc=p.x+','+p.y;
   g.dataset.depth=cy(p.y)+12;g.style.opacity=online[i]?1:.38;
   const h=s.hands[i],carried=g.querySelector('.held');
   carried.style.display=h&&!/^(raw|prep)-/.test(h)?'':'none';
   if(h&&!/^(raw|prep)-/.test(h)){const sprite=h.startsWith('plated-')?(dishes[h.slice(7)]?.station==='rice'?'rice':h.slice(7)):h.startsWith('meal-')?(dishes[h.slice(5)]?.station==='rice'?'rice':h.slice(5)):({portions:'rice','cooked-rice':'rice',plate:'clean-plate','washed-plate':'clean-plate',dirty:'dirty-plate'}[h]||h);const dish=h.replace(/^(plated|meal)-/,'');carried.setAttribute('href',(dishes[dish]?.style||dish==='riceMix')?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(artIcon(dish)):'/art/carry-'+sprite+'.svg');}
   if(i===seat)floor.querySelectorAll('.spot').forEach(b=>{const t=all[b.dataset.act];b.classList.toggle('near',b.dataset.act===action.key);});
   g.dataset.dir=p.dir;
   const character=s.characters?.[i]||(i?'dudu':'bubu');
   if(g.dataset.character!==character){g.dataset.character=character;for(const pose of ['action','wash','serve'])g.querySelector('.'+pose).setAttribute('href','/art/'+character+'-'+pose+'.svg');}
   for(const pose of ['idle','walk']){
    const img=g.querySelector('.'+pose),direction={up:'-back',down:'',left:'-left',right:'-right'}[p.dir]||'';
    const url='/art/'+character+'-'+pose+direction+'.svg';
    if(img.getAttribute('href')!==url)img.setAttribute('href',url);
   }
   if(g.dataset.cell===loc)return;
   if(g.dataset.cell){g.classList.add('walking');clearTimeout(g.stop);g.stop=setTimeout(()=>g.classList.remove('walking'),165);}
   g.dataset.cell=loc;g.dataset.dir=p.dir;
   g.style.transform='translate('+cx(p.x)+'px,'+(cy(p.y)+12)+'px)';
  });
  const layer=svg.querySelector('#depth-layer');
  const entries=[...svg.querySelectorAll('#parts [data-depth]')].sort((a,b)=>Number(a.dataset.depth)-Number(b.dataset.depth));
  const live=new Set();
  entries.forEach((part,i)=>{
   live.add(part.id);let use=layer.querySelector('[href="#'+part.id+'"]');
   if(!use){use=document.createElementNS(ns,'use');use.setAttribute('href','#'+part.id);}
   if(layer.children[i]!==use)layer.insertBefore(use,layer.children[i]||null);
  });
  for(const use of [...layer.children])if(!live.has(use.getAttribute('href').slice(1)))use.remove();

 },fx(action,actor){space?.fx(action,actor);const g=actors[actor];if(!g||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 g.dataset.pose=action==='sink'?'wash':['service','serve','pickup','drop'].includes(action)?'serve':'action';g.classList.add('acting');clearTimeout(g.endAction);g.endAction=setTimeout(()=>g.classList.remove('acting'),540);
 }};
}
