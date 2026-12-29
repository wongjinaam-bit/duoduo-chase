'use strict';
const $=id=>document.getElementById(id),stage=$('stage'),actor=$('actor'),mouse=$('mouse'),size=$('size');
const pets=[...document.querySelectorAll('[data-pet]')],moves=[...document.querySelectorAll('[data-action]')];
const speaker=document.querySelector('.speak'),audio=new Audio(),reduce=matchMedia('(prefers-reduced-motion:reduce)');
const touch=matchMedia('(pointer:coarse)').matches,files={duo:'meow',ink:'meow',dog:'dog',bun:'bunny'};
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
let who='duo',name='多多',x,y,w,h,scale,dir=1,phase=0,lastStep=0,held=false,travel=0,pose=34;
let timer,blink,nap,actTimer,action=0,queued=false,speed=0,sprint=0;
const turns=[{reach:13,min:2,id:37},{reach:64,min:4,id:55}];
const cache=new Map();
function frame(id){return 'assets/'+who+'-'+id+'.png'}
function load(url){if(!cache.has(url)){const img=new Image();img.src=url;cache.set(url,img)}return cache.get(url)}
function preload(){
  for(let i=0;i<16;i++)load(frame(i));
  for(let i=0;i<6;i++)load('assets/mouse-'+i+'.png');
  [34,36,37,40,44,45,48].forEach(i=>load(frame(i)));
}
function paint(){
  queued=false;
  const id=action||pose,src=frame(id),img=load(src);
  if(!img.naturalWidth){img.onload=defer;return}
  if(actor.getAttribute('src')!==src)actor.src=src;
  const width=img.naturalWidth*scale,height=img.naturalHeight*scale;
  const mw=clamp(w*.145,42,86);
  const moving=pose<16,step=moving&& !reduce.matches?Math.floor(phase*1.45)%6:0;
  const msrc='assets/mouse-'+step+'.png';
  if(mouse.getAttribute('src')!==msrc)mouse.src=msrc;
  const tip=clamp(x,12,w-12);
  const dist=mw*.92+width*.52+(id===44||id===45?-mw*.36:7);
  if(dir>0&&tip<dist+width*.17&&tip<w*.44)dir=-1;
  if(dir<0&&w-tip<dist+width*.17&&tip>w*.56)dir=1;
  const mid=clamp(tip-dir*dist,width/2+4,w-width/2-4);
  const bottom=clamp(y+height*.34,height+6,h-6);
  actor.style.cssText='width:'+width+'px;left:'+(mid-width/2)+'px;top:'+(bottom-height)+'px;transform:scaleX('+dir+')';
  mouse.style.cssText='width:'+mw+'px;left:'+(tip-mw*.92)+'px;top:'+(clamp(y,mw*.46,h-mw*.54)-mw*.34)+'px;transform-origin:92% 40%;transform:scaleX('+dir+')';
}
function defer(){if(!queued){queued=true;requestAnimationFrame(paint)}}
function hint(){ $('hint').textContent=(touch?'拖動手指':'移動滑鼠')+'，讓'+name+'追追看' }
function idle(){
  clearTimeout(timer);clearTimeout(blink);clearTimeout(nap);pose=34;speed=sprint=0;defer();
  if(!reduce.matches&&stage.classList.contains('active'))nap=setTimeout(()=>{pose=40;defer()},9000);
  if(!reduce.matches)blink=setTimeout(()=>{pose=36;defer();blink=setTimeout(()=>{pose=34;defer()},145)},3200);
}
function reset(){
  w=stage.clientWidth;h=stage.clientHeight;
  const v=(Number(size.value)-64)/176;
  scale=Math.min((h-53)/157,(w-57)/230)*(.34+.66*(1-Math.pow(1-v,2.25)));
  x=w*.5+(scale*110+clamp(w*.145,42,86))*.5;
  turns.forEach(r=>{r.t=0;r.n=0;r.dir=0});
  y=h*.51;dir=1;held=false;travel=0;stage.classList.remove('active');idle();hint();
}
function setSize(){
  $('sizeValue').value=size.value+' px';
  size.style.setProperty('--v',(size.value-64)/1.76+'%');reset();
}
function playCall(){
  audio.pause();audio.src='assets/'+files[who]+'.wav';audio.volume=.6;
  audio.play().catch(()=>{speaker.classList.remove('playing')});
  speaker.classList.add('playing');
  audio.onended=()=>speaker.classList.remove('playing');
}
function react(id,time=550){
  clearTimeout(actTimer);action=id;defer();
  if(id===48)playCall();
  actTimer=setTimeout(()=>{action=0;defer()},time);
}
function follow(nx,ny){
  const now=performance.now(),dx=nx-x,dy=ny-y,d=Math.hypot(dx,dy);
  if(Math.abs(dx)>2)dir=dx>0?1:-1;
  x=nx;y=ny;
  if(held){travel+=d;if(travel>6)react(45,300)}
  stage.classList.add('active');
  const dt=clamp(now-lastStep,1,80);
  speed+=(Math.min(d*1000/dt,2600)-speed)*(1-Math.exp(-dt/46));
  sprint=speed>680?sprint+dt:0;
  const run=sprint>68||speed>1200&&sprint>35;
  phase+=Math.min(d/(run?17:12),dt/(run?40:59));
  if(!held&&action!==55&&!reduce.matches)for(const r of turns){
    if(!r.t||now-r.t>275){Object.assign(r,{x,y,t:now,n:0,dir:0});continue}
    const ax=x-r.x,ay=y-r.y,amt=Math.abs(ax)>Math.abs(ay)?ax:ay;
    if(Math.abs(amt)<r.reach)continue;
    const sign=Math.sign(amt)*(amt===ax?1:2);
    if(r.dir===-sign)r.n++;else if(Math.abs(r.dir)!==Math.abs(sign))r.n=0;
    if(r.n>=r.min){react(r.id,r.id===55?1250:610);r.n=0}
    Object.assign(r,{x,y,t:now,dir:sign})
  }
  lastStep=now;pose=reduce.matches?0:(run?[8,15,9,10,11,12,13,14]:[0,1,2,3,4,7,5,6])[Math.floor(phase)%8];
  clearTimeout(timer);clearTimeout(blink);clearTimeout(nap);timer=setTimeout(idle,150);defer();
}
function pointer(e){const r=stage.getBoundingClientRect();follow(clamp(e.clientX-r.left,0,w),clamp(e.clientY-r.top,0,h))}
stage.onpointermove=pointer;
stage.onpointerdown=e=>{if(e.button!==0)return;stage.setPointerCapture(e.pointerId);pointer(e);held=true;travel=0;react(36,250)};
stage.oncontextmenu=e=>{e.preventDefault();react(37,780)};
stage.onwheel=()=>{react(51,360)};
stage.onlostpointercapture=()=>{held=false;if(action===45)react(45,110)};
stage.onpointerleave=()=>{if(!held)reset()};
stage.onpointerup=e=>{held=false;if(e.pointerType==='touch')setTimeout(()=>{if(!held)reset()},600)};
stage.onkeydown=e=>{
  let dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  if(dx||dy){e.preventDefault();follow(clamp(x+dx*22,8,w-8),clamp(y+dy*22,8,h-8))}
  else if(e.key===' '||e.key==='Enter'){e.preventDefault();react(36)}
};
stage.onblur=reset;
speaker.onclick=()=>react(48,750);
size.oninput=setSize;
pets.forEach(p=>p.onclick=()=>{
  who=p.dataset.pet;name=p.textContent.trim();actor.alt=name;$('heroName').textContent=name;
  audio.pause();speaker.classList.remove('playing');clearTimeout(actTimer);action=0;
  pets.forEach(b=>b.setAttribute('aria-pressed',String(p===b)));
  moves.forEach(b=>b.querySelector('img').src=frame(b.dataset.action));
  preload();reset();
});
moves.forEach(b=>b.onclick=()=>{
  const id=Number(b.dataset.action),img=b.querySelector('img');
  react(id,850);
  img.getAnimations().forEach(a=>a.cancel());
  const effect={37:'rotate(12deg)',47:'rotate(-10deg)',45:'translateX(10px) scaleX(1.08)',51:'rotate(360deg)',55:'rotate(-19deg)',36:'scale(1.14)',48:'translateY(-7px) scale(1.06)'}[id];
  if(!reduce.matches){img.style.transformOrigin=id===51?'center':'bottom center';
    img.animate(id===51?[{transform:'rotate(0)'},{transform:effect}]:[{transform:'none'},{transform:effect},{transform:'none'}],{duration:570,easing:'ease-in-out'})}
  if(id===34){b.classList.add('waiting');setTimeout(()=>b.classList.remove('waiting'),1000)}
  if(id===46){b.classList.add('meter');setTimeout(()=>b.classList.remove('meter'),1000)}
});
setSize();new ResizeObserver(reset).observe(stage);
if('requestIdleCallback' in window)requestIdleCallback(preload);else setTimeout(preload,400);
