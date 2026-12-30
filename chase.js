'use strict';
const $=id=>document.getElementById(id),stage=$('stage'),actor=$('actor'),mouse=$('mouse'),size=$('size');
const pets=[...document.querySelectorAll('[data-pet]')],moves=[...document.querySelectorAll('[data-action]')];
const speaker=document.querySelector('.speak'),audio=new Audio(),reduce=matchMedia('(prefers-reduced-motion:reduce)');
const touch=matchMedia('(pointer:coarse)').matches,files={duo:'meow',ink:'meow',dog:'dog',bun:'bunny'};
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
let who='duo',name='多多',x,y,w,h,scale,dir=1,phase=0,lastStep=0,held=false,pose=34;
let action=0,queued=false,speed=0,sprint=0;
const motion=window.DuoMotion;
const still={36:80,37:83,55:53,34:108};
const sequence={
  36:motion.paw,37:motion.tilt,51:motion.roll,55:motion.dizzy,34:motion.wait,
  45:[{tile:41,delay:125},{tile:44,delay:155},{tile:45,delay:670},{tile:44,delay:175}],
  46:[{tile:37,delay:150},{tile:46,delay:535},{tile:38,delay:240}],
  48:[{tile:37,delay:110},{tile:48,delay:620},{tile:37,delay:230}]
};
// Match the desktop gait, including front-facing descent and rear ascent.
// A short, distance-weighted heading keeps diagonals from alternating views.
let headingX=0,headingY=0,vertical=0,edgeLane=1;
const sideWalk=[0,1,2,3,4,7,5,6],sideRun=[8,15,9,10,11,12,13,14];
function turn(dx,dy,d,dt){
  if(d<1.8)return;
  const k=dt>146||d>68?1:1-Math.exp(-Math.max(d/15,dt/54));
  headingX+=(dx/d-headingX)*k;
  headingY+=(dy/d-headingY)*k;
  if(Math.hypot(headingX,headingY)<.22)return;
  const ratio=Math.abs(headingY)/(Math.abs(headingX)+.00001);
  if(ratio>1.43){
    if(!vertical||x<w*.23||x>w*.77)edgeLane=x<w*.5?1:-1;
    vertical=headingY>0?1:-1;
  }
  else if(ratio<.96)vertical=0;
  if(!vertical&&Math.abs(headingX)>.2)dir=headingX>0?1:-1;
}
function stride(fast){
  const i=Math.floor(phase)%8;
  if(vertical)return (vertical>0?16:24)+i;
  return (fast?sideRun:sideWalk)[i];
}
function clearBearing(){vertical=0;headingX=headingY=0;lastStep=0}
const cache=new Map();
const frame=id=>'assets/'+who+'-'+id+'.png';
function load(url){
  if(!cache.has(url)){
    if(cache.size>=64)cache.delete(cache.keys().next().value);
    const img=new Image();img.decoding='async';img.src=url;cache.set(url,img);
  }
  return cache.get(url);
}
// Keep the first stride and click responsive on cold connections. The
// remaining gesture poses share the same bounded cache as the gait.
const gestureTiles=[...new Set([36,45,55,51,37].flatMap(id=>sequence[id].map(c=>c.tile)))];
function preload(){
  for(const i of [34,0,8,16,24,77,81])load(frame(i));
  for(let i=0;i<6;i++)load('assets/mouse-'+i+'.png');
  if(!navigator.connection?.saveData && !reduce.matches)
    for(const i of gestureTiles)load(frame(i));
  for(let i=0;i<32;i++)load(frame(i));
  for(const i of [36,37,44,45,48,77,78,79,80,81,82,83,84])load(frame(i));
}
let flip=false,playing=0,serial=0,keyDirection=1,card=null,active=false,press=null;
let blinkTimer,actionTimer,gestureLimit,returnTimer,quietTimer,idleTick,idleToken=0;
let turns=[],visible=true;
const playground=$('roam-layer'),flyout=$('roam-options'),roamBtn=$('roam-switch'),returnHome=$('return-home');
const fine=matchMedia('(pointer:fine) and (hover:hover)');
let mouseSeen=false,protectedControl=null;
let roaming=false,fullPage=!reduce.matches,petX=0,petY=0,flightTime=0;
let restPoint=null;
function worldSize(){
  w=document.documentElement.clientWidth;h=innerHeight;
  scale=Math.min(Number(size.value)/240,(h-18)/190,(w-20)/280);
}
function freeRoam(e){
  if(roaming||stage.hidden||!fullPage||e.pointerType!=='mouse')return;
  const r=actor.getBoundingClientRect();
  petX=clamp(r.left+r.width*.5,0,innerWidth);
  petY=clamp(r.bottom,0,innerHeight);
  const prev=stage.getBoundingClientRect();
  x+=prev.left;y+=prev.top;
  worldSize();roaming=true;active=true;flightTime=performance.now();
  playground.hidden=false;playground.append(actor,mouse);
  stage.classList.add('exploring');
  returnHome.hidden=false;stage.classList.remove('active');
  preload();
}
function dockRoam(){
  if(!roaming)return;
  roaming=false;protectedControl=null;playground.classList.remove('fade');held=false;press=null;active=false;restPoint=null;
  playground.hidden=true;returnHome.hidden=true;
  stage.classList.remove('exploring');stage.insertBefore(actor,returnHome);stage.insertBefore(mouse,returnHome);
  cancel();reset();
}
function roamOptions(){
  flyout.hidden=stage.hidden||(!fine.matches&&!mouseSeen);
  roamBtn.setAttribute('aria-checked',String(fullPage));
  if(!fullPage||flyout.hidden)dockRoam();
}
function recall(){fullPage=false;roamOptions()}
roamBtn.onclick=()=>{fullPage=!fullPage;roamOptions()};
$('recall').onclick=recall;
fine.addEventListener('change',roamOptions);
reduce.addEventListener('change',()=>{if(reduce.matches)fullPage=false;roamOptions()});
function stampHere(cx,cy,right){
  if(reduce.matches)return;
  const image='assets/print-'+who+'.png';
  for(let i=0;i<(right?2:1);i++){
    const print=document.createElement('img');
    print.src=image;print.className='little-print';print.alt='';
    print.style.cssText='left:'+clamp(cx+(i?13:-3),12,innerWidth-14)+'px;top:'+clamp(cy-(i?12:0),12,innerHeight-14)+'px;animation-delay:'+(i?.42:.24)+'s';
    document.body.append(print);setTimeout(()=>print.remove(),1400);
  }
}
function paint(){
  queued=false;
  const id=action||pose,src=frame(id),img=load(src);
  if(!img.naturalWidth){
   img.onload=defer;
   img.onerror=()=>{cache.delete(src);if(pose===id&&!action){clearBearing();pose=34;if(id!==34)defer()}};
   return;
 }
  if(!w||!h||stage.hidden)return;
  if(actor.getAttribute('src')!==src)actor.src=src;
  const [fw,fh]=window.DuoFrames[who+'-'+id]||[110,152];
  const drawScale=Math.max(.09,Math.min(scale,(w-18)/fw,(h-9)/fh));
  const width=Math.round(fw*drawScale),height=Math.round(fh*drawScale);
  const mw=Math.round(roaming?clamp(Number(size.value)*.289,27,73):clamp(w*.145,43,86)*(.84+.16*(Number(size.value)-64)/176));
  const moving=!action&&pose<32,step=moving&&!reduce.matches?Math.floor(phase*1.45)%6:0;
  const msrc='assets/mouse-'+step+'.png';
  if(mouse.getAttribute('src')!==msrc&&load(msrc).naturalWidth)mouse.src=msrc;
  const tip=clamp(x,1,w-1);
  const locked=action&&playing!==45;
  let face=locked?keyDirection:dir;
  const reach=mw*.92+(moving||id===45?width*.5:64*scale)+5;
  if(!locked&&!vertical){
    // Keep the animal on one side of the pointer until there is real room
    // for a turn. Never flip solely because the pointer crossed mid-screen.
    if(roaming&&Math.abs(tip-petX)>mw*.56)face=tip>petX?1:-1;
    const pad=Math.min(.42*w,mw*.92+width+6);
    if(tip<pad&&face>0)face=-1;
    else if(tip>w-pad&&face<0)face=1;
    dir=face;
  }
 const upright=!action&&vertical!==0;
 const nose=upright?clamp(tip,mw*.38,w-mw*.38):clamp(tip,face===1?mw*.92:mw*.08,face===1?w-mw*.08:w-mw*.92);
 let mid=clamp(nose-face*reach+(id===80?face*scale*13:0),width/2+3,w-width/2-3);
 const lift=moving&&pose>=8&&pose<16?[16,9,5,4,4,9,15,11][pose-8]*scale*2.28:0;
 let bottom=clamp(y+scale*(id===80?94:66),Math.max(Math.min(scale*157,h-8),height)+4,h-5);
 const noseY=upright?clamp(y,vertical>0?.92*mw:.08*mw,h-(vertical>0?.08*mw:.92*mw)):clamp(y,mw*.4,h-mw*.53);
 if(upright){
   // Keep the same paw line on the last step and on settling into a sit.
   // At an edge, leave a lane beside the mouse so its tail never masks the face.
   const reference=Math.min(h-10,180*scale);
   const anchor=noseY+(vertical>0?-mw*.92-6:mw*.92+6+reference);
   bottom=clamp(anchor,Math.max(reference,height)+3,h-4);
   const avoid=clamp(Math.abs(bottom-anchor)/(reference*.63+1),0,1);
   const lane=edgeLane;
   mid=clamp(nose+lane*avoid*(width*.54+mw*.42+7),width/2+3,w-width/2-3);
   face=1;
 }
  if(roaming){
    const now=performance.now(),dt=clamp((now-flightTime)/1000,.004,.047);
    flightTime=now;
    const oldX=petX,oldY=petY;
    // Keep the pointer hotspot usable and put the pet beside controls.
    // The layer never intercepts a button press, text selection or wheel event.
    if(!locked&&!upright&&protectedControl&&protectedControl.isConnected){
      const r=protectedControl.getBoundingClientRect();
      if(r.height<150&&mid+width/2>r.left-6&&mid-width/2<r.right+6&&bottom>r.top-8&&bottom-height<r.bottom+8){
        if(r.top>=height+12)bottom=r.top-9;
        else if(r.bottom+height+12<h)bottom=r.bottom+height+9;
      }
    }
    if(locked&&restPoint){mid=restPoint.x;bottom=restPoint.y}
    const lag=1-Math.exp(-dt/(locked?.045:upright?.044:.068));
    petX+=lag*(mid-petX);petY+=lag*(bottom-petY);
    const movingTo=Math.hypot(petX-mid,petY-bottom)>.72;
    if(movingTo)defer();
    if(!locked&&!upright&&Math.abs(petX-tip)>3)face=tip>=petX?1:-1;
    if(moving&&!locked&&movingTo&&now-lastStep>60&&now-lastStep<165&&!reduce.matches){
      phase+=Math.hypot(oldX-petX,oldY-petY)/Math.max(9,scale*39);
      pose=stride(speed>975);
    }
    mid=clamp(petX,width/2+1,w-width/2-1);bottom=clamp(petY,height+2,h-2);
  }
  actor.style.cssText='width:'+width+'px;height:'+height+'px;left:'+Math.round(mid-width/2)+'px;top:'+Math.round(Math.max(1,bottom-height-lift))+'px;transform:scaleX('+(flip?-face:face)+')';
  const pointerFace=locked?keyDirection:dir;
  mouse.style.cssText='width:'+mw+'px;left:'+Math.round(nose-mw*.92)+'px;top:'+Math.round(noseY-mw*.342)+'px;transform-origin:92% 34.2%;transform:'+(upright?'rotate('+(90*vertical)+'deg)':'scaleX('+pointerFace+')');
}
function defer(){if(!queued){queued=true;requestAnimationFrame(paint)}}
function hint(){ $('hint').textContent=(touch?'拖動手指':'移動滑鼠')+'，讓'+name+'追追看' }
function stopRest(){
  idleToken++;clearTimeout(quietTimer);clearTimeout(blinkTimer);clearTimeout(idleTick);
}
function idle(){
  stopRest();pose=34;speed=sprint=0;defer();
  if(stage.hidden||reduce.matches||(!visible&&!roaming)||document.hidden||playing||held)return;
  const token=idleToken;
  let i=0;
  function rest(){
    if(token!==idleToken||playing||held)return;
    const list=i<motion.loaf.length?motion.loaf:motion.sleep;
    const cel=list===motion.loaf?list[i]:list[(i-motion.loaf.length)%list.length];
    pose=cel.tile;defer();i++;idleTick=setTimeout(rest,cel.delay);
  }
  blinkTimer=setTimeout(()=>{pose=36;defer();blinkTimer=setTimeout(()=>{pose=34;defer()},155)},2350);
  idleTick=setTimeout(rest,4860);
}
function reset(){
  if(stage.hidden)return;
  if(roaming){worldSize();defer();return}
  w=stage.clientWidth;h=stage.clientHeight;
  const v=(Number(size.value)-64)/176;
  scale=Math.min((h-48)/157,(w-38)/205)*(.33+.67*Math.pow(v,.7));
  x=w*.5+(scale*110+clamp(w*.145,42,86))*.5;
  turns=[];
  clearBearing();y=h*.51;dir=1;held=false;press=null;active=false;stage.classList.remove('active');idle();hint();
}
function setSize(){
  $('sizeValue').value=size.value+' px';size.style.setProperty('--v',(size.value-64)/1.76+'%');reset();
}
function playCall(){
  audio.pause();audio.src='assets/'+files[who]+'.wav';audio.volume=.6;
  audio.play().catch(()=>{speaker.classList.remove('playing')});
  speaker.classList.add('playing');
  audio.onended=()=>speaker.classList.remove('playing');
}
function releaseCard(){
  if(!card)return;
  const img=card.querySelector('img'),id=+card.dataset.action;
  img.src=frame(still[id]||id);img.style.transform='';
  card.classList.remove('waiting','meter');card.setAttribute('aria-pressed','false');card=null;
}
function cancel(){
  ++serial;clearTimeout(actionTimer);clearTimeout(gestureLimit);clearTimeout(returnTimer);
  turns=[];restPoint=null;action=playing=0;flip=false;releaseCard();stage.dataset.busy='false';stage.dataset.turning='false';
}
async function react(id,button=null,reverse=false){
  if(stage.hidden&&!button)return;
  if(!button&&id===playing&&[36,37].includes(id))return;
  cancel();stopRest();clearBearing();playing=id;
  const token=serial,frames=sequence[id];
  keyDirection=roaming&&Math.abs(x-petX)>3?x>petX?1:-1:dir;
  if(roaming&&id!==45)restPoint={x:petX,y:petY};
  if(id===48)playCall();
  if(button){
    card=button;card.setAttribute('aria-pressed','true');
    if(id===34)button.classList.add('waiting');
    if(id===46)button.classList.add('meter');
  }
  if(!button&&(id===51||id===55)){
    // A network stall must not reserve the next gesture or leave us seated.
    // Allow the full authored duration and a short scheduling margin.
    gestureLimit=setTimeout(()=>{
      if(token!==serial)return;
      cancel();idle();
      if(!active&&!held)reset();
    },frames.reduce((ms,cel)=>ms+cel.delay,200));
  }
  const loading=setTimeout(()=>{if(token===serial)stage.dataset.busy='true'},200);
  // Fetch together, but start as soon as the first cel can be drawn.
  // A late cel holds the last complete pose and never resets the actor.
  const ready=new Map();
  for(const {tile} of frames){
    if(ready.has(tile))continue;
    const src=frame(tile),img=load(src);
    const decoded=img.decode?img.decode():img.complete?Promise.resolve():new Promise((ok,fail)=>{
      img.addEventListener('load',ok,{once:true});
      img.addEventListener('error',fail,{once:true});
    });
    ready.set(tile,decoded.then(()=>img.naturalWidth>0,()=>{
      if(cache.get(src)===img)cache.delete(src);
      return false;
    }));
  }
  let step=0;
  const advance=async()=>{
    if(token!==serial)return;
    if(step>=frames.length){
      if(id===45&&held){step=2}
      else{
        cancel();idle();
        if(!active&&!held)reset();
        return;
      }
    }
    const cel=frames[step++];
    const ok=await ready.get(cel.tile);
    clearTimeout(loading);
    if(token!==serial)return;
    if(!ok){
      cancel();idle();$('hint').textContent='動作尚未載好，請再試一次';
      return;
    }
    stage.dataset.busy='false';stage.dataset.turning=String(id===51&&active);
    action=cel.tile;flip=id===51&&step<12&&(!!cel.mirror!==reverse);defer();
    if(card){const img=card.querySelector('img');img.src=frame(cel.tile);img.style.transform=flip?'scaleX(-1)':''}
    actionTimer=setTimeout(advance,cel.delay);
  };
  advance();
}
// A full loop closes on itself. A shake is a series of reversals along one axis.
function recognize(nx,ny,now){
  const last=turns[turns.length-1];
  if(last&&Math.hypot(nx-last.x,ny-last.y)<3)return;
  if(last&&now-last.t>260)turns=[];
  turns.push({x:nx,y:ny,t:now});
  turns=turns.filter(p=>now-p.t<1140).slice(-100);
  if(turns.length<4)return;
  const xs=turns.map(p=>p.x),ys=turns.map(p=>p.y);
  const dx=Math.max(...xs)-Math.min(...xs),dy=Math.max(...ys)-Math.min(...ys);
  if(Math.min(dx,dy)>54&&Math.max(dx,dy)/Math.min(dx,dy)<2.2&&turns.length>8){
    const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
    let angle=0,total=0;
    for(let k=1;k<turns.length;k++){
      const a=turns[k-1],b=turns[k],inc=Math.atan2(b.y-cy,b.x-cx)-Math.atan2(a.y-cy,a.x-cx);
      const part=Math.atan2(Math.sin(inc),Math.cos(inc));angle+=part;total+=Math.abs(part);
    }
    if(Math.abs(angle)>5.44&&Math.abs(angle)>.86*total&&Math.hypot(nx-xs[0],ny-ys[0])<Math.min(dx,dy)*.45){react(51,null,angle<0);return}
  }
  // Native shakePet uses 76 px travel and four rapid reversals. Tiny
  // back-and-forth corrections must never queue an idle head movement.
  if(Math.max(dx,dy)<76||Math.min(dx,dy)>Math.max(dx,dy)*.45)return;
  const points=dx>=dy?xs:ys;
  let pivot=points[0],axis=0,reversals=0,when=turns[0].t;
  for(let k=1;k<points.length;k++){
    const p=points[k],direction=Math.sign(p-pivot),stamp=turns[k].t;
    if(stamp-when>240){axis=reversals=0;pivot=p;when=stamp;continue}
    if(direction===axis&&axis){pivot=p;when=stamp;continue}
    if(Math.abs(p-pivot)<76)continue;
    if(axis)reversals++;
    axis=direction;pivot=p;when=stamp;
  }
  if(reversals>=4)react(55);
}
function mwEdge(){return Math.min(.38*w,scale*124+46)}
function follow(nx,ny,gesture=true){
  const now=performance.now(),dx=nx-x,dy=ny-y,d=Math.hypot(dx,dy);
  stage.classList.add('active');active=true;clearTimeout(returnTimer);
  if(gesture&&d<1.8){if(roaming)defer();return}
  if(!playing&&gesture)turn(dx,dy,d,now-lastStep);
  x=nx;y=ny;
  if(!roaming){if(x<mwEdge())dir=-1;else if(x>w-mwEdge())dir=1;}
  if(held&&press&&playing!==45&&Math.hypot(nx-press.x,ny-press.y)>13&&now-press.t>70)react(45);
  const dt=clamp(now-lastStep,1,80);
  speed+=(Math.min(d*1000/dt,2600)-speed)*(1-Math.exp(-dt/53));
  sprint=speed>680?sprint+dt:0;
  const run=sprint>78||speed>1200&&sprint>47;
  phase+=Math.min(d/(run?17:12),dt/(run?40:59));
  if(gesture&&!held&&!playing&&!reduce.matches)recognize(x,y,now);
  lastStep=now;
  if(!playing||playing===45)pose=reduce.matches?(vertical?vertical>0?16:24:0):stride(run);
  stopRest();quietTimer=setTimeout(idle,165);defer();
}
function pointer(e,gesture=true){
  if(roaming)follow(clamp(e.clientX,0,w),clamp(e.clientY,0,h),gesture);
  else{const r=stage.getBoundingClientRect();follow(clamp(e.clientX-r.left,0,w),clamp(e.clientY-r.top,0,h),gesture)}
}
function leave(){
  if(held||roaming)return;active=false;turns=[];
  if(!playing){clearTimeout(returnTimer);returnTimer=setTimeout(reset,380)}
}
function pressAt(e){
  pointer(e,false);
  if(e.button===0){held=true;press={x,y,t:performance.now()};react(36)}
  else if(e.button===2)react(37);
  if(e.button===0||e.button===2)stampHere(e.clientX,e.clientY,e.button===2);
}
function usablePointer(e){
  return !stage.hidden&&!document.hidden&&!document.querySelector('dialog[open]')&&e.isPrimary&&e.pointerType==='mouse';
}
document.addEventListener('pointermove',e=>{
  if(!usablePointer(e))return;
  // A real mouse may be attached after a tablet reports a coarse pointer.
  if(!mouseSeen){mouseSeen=true;roamOptions()}
  if(!fullPage)return;
  if(!roaming)freeRoam(e);
  if(roaming){
    protectedControl=e.target.closest('a,button,summary,input,select,video,label,[contenteditable]');
    playground.classList.toggle('fade',!!protectedControl);
    pointer(e);
  }
},{passive:true});
document.addEventListener('pointerdown',e=>{
  if(!usablePointer(e)||!fullPage||stage.contains(e.target)||e.target.closest('a,button,summary,input,select,video,label,[contenteditable]'))return;
  if(!roaming)freeRoam(e);
  pressAt(e);
},{passive:true});
document.addEventListener('pointerup',()=>{held=false;press=null});
document.addEventListener('pointercancel',()=>{held=false;press=null});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&roaming&&!document.querySelector('dialog[open]')){recall();if(visible)stage.focus({preventScroll:true})}});
window.addEventListener('resize',()=>{if(roaming){worldSize();defer()}});
stage.onpointermove=e=>{if(!roaming&&(!fullPage||e.pointerType!=='mouse'))pointer(e)};
stage.onpointerdown=e=>{
  if(!e.isPrimary||e.target.closest('button'))return;
  if(e.pointerType==='touch'&&roaming)dockRoam();
  if(e.button===0)stage.setPointerCapture(e.pointerId);
  pressAt(e);
};
stage.oncontextmenu=e=>{if(!e.target.closest('button'))e.preventDefault()};
stage.onlostpointercapture=()=>{held=false;press=null};
stage.onpointercancel=()=>{held=false;press=null;leave()};
stage.onpointerleave=leave;
stage.onpointerup=e=>{held=false;press=null;if(e.pointerType==='touch')leave()};
stage.onkeydown=e=>{
  if(e.target!==stage)return;
  const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  if(dx||dy){e.preventDefault();if(roaming)recall();follow(clamp(x+dx*22,8,w-8),clamp(y+dy*22,8,h-8))}
  else if(e.key===' '||e.key==='Enter'){e.preventDefault();react(36)}
};
const deskPreview=window.createDeskPreview({current:()=>({pet:who,size:Number(size.value)}),voice:playCall});
function changeMode(park){
  cancel();stopRest();held=false;press=null;deskPreview.stop();
  if(park&&roaming)dockRoam();
  stage.hidden=park;$('desk').hidden=!park;$('desk-choices').hidden=!park;
  roamOptions();
  $('chase-tab').setAttribute('aria-pressed',String(!park));
  $('desk-tab').setAttribute('aria-pressed',String(park));
  if(park){deskPreview.refresh()}else reset();
}
$('desk-tab').onclick=()=>changeMode(true);
$('chase-tab').onclick=()=>changeMode(false);
stage.onblur=leave;speaker.onclick=()=>deskPreview.active()?deskPreview.sound():react(48);
size.oninput=()=>{setSize();deskPreview.refresh()};
pets.forEach(p=>p.onclick=()=>{
  cancel();clearBearing();pose=34;who=p.dataset.pet;preload();name=p.textContent.trim();actor.alt=name;$('heroName').textContent=name;
  returnHome.querySelectorAll('[data-cel]').forEach(i=>i.src=frame(i.dataset.cel));
  audio.pause();speaker.classList.remove('playing');
  pets.forEach(b=>b.setAttribute('aria-pressed',String(p===b)));
  moves.forEach(b=>b.querySelector('img').src=frame(still[b.dataset.action]||b.dataset.action));
  syncWorkshop();reset();deskPreview.swap();
});
moves.forEach(b=>b.onclick=()=>react(Number(b.dataset.action),b));
roamOptions();setSize();new ResizeObserver(reset).observe(stage);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(roaming)return;if(!visible)stopRest();else if(!playing&&!active)idle()}).observe(stage);

const guideDescriptions=[
 '第一條滑桿調整寵物大小，範圍是 64 到 240 px。第二條調目標大小，第三條決定什麼速度才會跑起來。',
 '每張卡右上方是開關。點動作名稱就能改反應，還能在上方試按左、右鍵。輕晃滑鼠只會移動，用力搖晃才會出現反應。',
 '選一位玩伴，讓牠們一起追或接力。選玩具後按右側按鈕，也可按 Ctrl + Alt + T。雷射筆按住畫線，毛線球和飛盤按住蓄力。',
 '在追鼠模式挑帽子、小花髮夾和指標。點「試穿走一圈」看配件轉向，也能把穿搭與動作匯出給朋友。',
 '匯入 .duopet 或透明的 4 × 4 PNG 動作圖。新夥伴會加入清單，可用滾輪或滑桿找牠。AI 創作目前只展示範例。',
 '點橘色「餵食」，選香烤魚、嫩雞丁或胡蘿蔔。等牠吃完就會補充飽食度，離線時不扣。',
 '點頭像列下方的愛心，看看下一個親密反應。陪伴、餵食和玩耍都會累積親密度。',
 '按「切換桌寵」，再按住寵物拖到想要的位置。這裡可選個性、大小與入睡時間。按「繼續追鼠」就能回來。',
 '從無背景、聖誕暖屋、書房和廚房挑一個。下方可試播鍵盤與工作動作，按鍵和效果成對顯示。',
 '選 15、25 或 50 分鐘專注，或休息 5 分鐘。開啟「顯示倒數」，就能在小屋外或螢幕一角讀秒。到點會顯示提醒並發出靜音通知。',
 '在這裡調叫聲音量、開機啟動、截圖隱藏和腳印。可立即檢查更新，或每天自動核對最新版本。',
 '第一次使用時跟著六步提示上手。想再看一次，點開左下角「設定」，選「新手教學」。',
 '切換成桌寵後，「陪伴」會把快捷選單、陪玩、擊掌、目光、小屋動態、短句、打字和工作彩蛋放在一起。',
 '選擇裝飾後，可同時看牠坐下、慢走和快跑。頭飾跟著寵物一起縮放，轉身也有側面造型。'
];
const chapters=[...document.querySelectorAll('[data-guide]')];
function showGuide(index){
 const src='assets/settings-'+chapters[index].dataset.guide+'.png?v=7.4.5';
 chapters.forEach((item,i)=>item.setAttribute('aria-pressed',String(index===i)));
 $('panel').src=src;$('panel').alt='Windows 寵物清單 · '+chapters[index].querySelector('span').textContent;$('full').href=src;
 $('guideText').textContent=guideDescriptions[Number(chapters[index].dataset.guide)];
}
const modeView=[...document.querySelectorAll('[data-mode-view]')];
modeView.forEach(b=>b.onclick=()=>{
 const desk=b.dataset.modeView==='desk';
 const views=desk?[7,8,12,13,9,5,6,4,10]:[0,1,2,3,9,5,6,4,10];
 modeView.forEach(m=>m.setAttribute('aria-pressed',String(m===b)));
 chapters.forEach((c,i)=>{c.dataset.guide=views[i]});
 chapters[1].querySelector('span').textContent=desk?'桌景':'互動';
 showGuide(0);
});
chapters.forEach((btn,i)=>{
 btn.onclick=()=>showGuide(i);
 btn.onkeydown=e=>{
  if(!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(e.key))return;
  e.preventDefault();const next=(i+chapters.length+({ArrowDown:3,ArrowUp:-3,ArrowRight:1,ArrowLeft:-1}[e.key]))%chapters.length;
  chapters[next].focus();showGuide(next);
 };
});
function syncWorkshop(){
 const key=['duo','ink','bun','dog'].indexOf(who);
 document.querySelectorAll('.workshop-link').forEach(a=>a.href='studio.html?pet='+key);
}
syncWorkshop();
if(new URLSearchParams(location.search).get('mode')==='desk')changeMode(true);
stage.addEventListener('pointerenter',preload,{once:true});
stage.addEventListener('focus',preload,{once:true});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){audio.pause();speaker.classList.remove('playing');cancel();stopRest();held=false;press=null}
 else reset();
});

// A local integrity check only. Never send or execute a visitor's file.
(()=>{
 const box=$('verify-download'),input=$('check-file'),out=$('check-result');
 const downloads=[$('checksum'),$('portable-sum')];
 const checksum=downloads.map(n=>n.textContent.trim()).join(' · ');
 const tell=(msg,pass)=>{out.textContent=msg;if(pass==null)delete out.dataset.pass;else out.dataset.pass=String(pass)};
 let revision=0;
 $('check-digest').textContent=checksum;
 document.querySelectorAll('[data-verify]').forEach(button=>button.onclick=()=>{
   tell('等待選取檔案');box.showModal();
 });
 box.onclose=()=>{revision++;input.value='';box.querySelector('details').open=false};
 input.onchange=async()=>{
   const id=++revision,file=input.files?.[0];
   if(!file){tell('等待選取檔案');return}
   const match=downloads.filter(n=>Number(n.dataset.bytes)===file.size);
   if(!match.length){tell('檔案大小和 7.4.5 版不符，請確認版本及下載來源。',false);return}
   tell('正在本機比對…');
   try{
     const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
     if(id!==revision)return;
     const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
     const pass=match.some(n=>n.textContent.trim()===hash);
     tell(pass?'✓ 檔案與本頁的 7.4.5 版相同。':'檔案內容不符，請勿執行。',pass);
   }catch{if(id===revision)tell('瀏覽器無法完成比對。請查看下方的 SHA-256。',false)}
 };
})();
