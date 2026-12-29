'use strict';
const $=id=>document.getElementById(id),stage=$('stage'),actor=$('actor'),mouse=$('mouse'),size=$('size');
const pets=[...document.querySelectorAll('[data-pet]')],moves=[...document.querySelectorAll('[data-action]')];
const speaker=document.querySelector('.speak'),audio=new Audio(),reduce=matchMedia('(prefers-reduced-motion:reduce)');
const touch=matchMedia('(pointer:coarse)').matches,files={duo:'meow',ink:'meow',dog:'dog',bun:'bunny'};
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
let who='duo',name='多多',x,y,w,h,scale,dir=1,phase=0,lastStep=0,held=false,pose=34;
let action=0,queued=false,speed=0,sprint=0;
const motion=window.DuoMotion;
const still={36:80,37:83};
const sequence={
  36:motion.paw,37:motion.tilt,51:motion.roll,47:motion.look,55:motion.dizzy,34:motion.wait,
  45:[{tile:41,delay:125},{tile:44,delay:155},{tile:45,delay:670},{tile:44,delay:175}],
  46:[{tile:37,delay:150},{tile:46,delay:535},{tile:38,delay:240}],
  48:[{tile:37,delay:110},{tile:48,delay:620},{tile:37,delay:230}]
};
const cache=new Map();
const frame=id=>'assets/'+who+'-'+id+'.png';
function load(url){
  if(!cache.has(url)){
    if(cache.size>=45)cache.delete(cache.keys().next().value);
    const img=new Image();img.decoding='async';img.src=url;cache.set(url,img);
  }
  return cache.get(url);
}
function preload(){
  for(let i=0;i<16;i++)load(frame(i));
  for(let i=0;i<6;i++)load('assets/mouse-'+i+'.png');
  [34,36,37,44,45,48,77,78,79,80,81,82,83,84].forEach(i=>load(frame(i)));
}
let flip=false,playing=0,serial=0,keyDirection=1,card=null,active=false,press=null;
let blinkTimer,actionTimer,returnTimer,quietTimer,idleTick,idleToken=0;
let turns=[],turnTimer,visible=true;
function paint(){
  queued=false;
  const id=action||pose,src=frame(id),img=load(src);
  if(!img.naturalWidth){img.onload=defer;return}
  if(actor.getAttribute('src')!==src)actor.src=src;
  const [fw,fh]=window.DuoFrames[who+'-'+id]||[110,152];
  const drawScale=Math.min(scale,(w-18)/fw,(h-9)/fh),width=fw*drawScale,height=fh*drawScale;
  const mw=clamp(w*.145,43,86)*(.84+.16*(Number(size.value)-64)/176);
  const moving=!action&&pose<16,step=moving&&!reduce.matches?Math.floor(phase*1.45)%6:0;
  const msrc='assets/mouse-'+step+'.png';
  if(mouse.getAttribute('src')!==msrc&&load(msrc).naturalWidth)mouse.src=msrc;
  const tip=clamp(x,12,w-12);
  const dist=mw*.92+(moving||id===45?width*.5:64*scale)+(id===44||id===45?-mw*.26:5);
  const face=action&&playing!==45?keyDirection:dir;
  const mid=clamp(tip-face*dist+(id===80?face*scale*7:0),width/2+4,w-width/2-4);
  const lift=moving&&pose>=8?[16,9,5,4,4,9,15,11][pose-8]*scale*2.5:0;
  const bottom=clamp(y+scale*51,Math.max(Math.min(scale*158,h-8),height)+4,h-6);
  actor.style.cssText='width:'+width+'px;height:'+height+'px;left:'+(mid-width/2)+'px;top:'+Math.max(2,bottom-height-lift)+'px;transform:scaleX('+(flip?-face:face)+')';
  mouse.style.cssText='width:'+mw+'px;left:'+(tip-mw*.92)+'px;top:'+(clamp(y,mw*.46,h-mw*.54)-mw*.34)+'px;transform-origin:92% 40%;transform:scaleX('+face+')';
}
function defer(){if(!queued){queued=true;requestAnimationFrame(paint)}}
function hint(){ $('hint').textContent=(touch?'拖動手指':'移動滑鼠')+'，讓'+name+'追追看' }
function stopRest(){
  idleToken++;clearTimeout(quietTimer);clearTimeout(blinkTimer);clearTimeout(idleTick);
}
function idle(){
  stopRest();pose=34;speed=sprint=0;defer();
  if(stage.hidden||reduce.matches||!visible||document.hidden||playing||held)return;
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
  w=stage.clientWidth;h=stage.clientHeight;
  const v=(Number(size.value)-64)/176;
  scale=Math.min((h-48)/157,(w-38)/205)*(.33+.67*Math.pow(v,.7));
  x=w*.5+(scale*110+clamp(w*.145,42,86))*.5;
  turns=[];clearTimeout(turnTimer);
  y=h*.51;dir=1;held=false;press=null;active=false;stage.classList.remove('active');idle();hint();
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
  ++serial;clearTimeout(actionTimer);clearTimeout(returnTimer);clearTimeout(turnTimer);
  turns=[];action=playing=0;flip=false;releaseCard();stage.dataset.busy='false';stage.dataset.turning='false';
}
async function react(id,button=null,reverse=false){
  if(stage.hidden&&!button)return;
  if(!button&&id===playing&&[36,37].includes(id))return;
  cancel();stopRest();playing=id;
  const token=serial,frames=sequence[id];
  keyDirection=dir;
  if(id===48)playCall();
  if(button){
    card=button;card.setAttribute('aria-pressed','true');
    if(id===34)button.classList.add('waiting');
    if(id===46)button.classList.add('meter');
  }
  const loading=setTimeout(()=>{if(token===serial)stage.dataset.busy='true'},200);
  try{
    await Promise.all([...new Set(frames.map(o=>frame(o.tile)))].map(src=>{
      const img=load(src);
      return img.decode?img.decode():Promise.resolve();
    }));
  }catch{
    if(token===serial){cancel();idle();$('hint').textContent='動作尚未載好，請再試一次'}
    return;
  }finally{clearTimeout(loading)}
  if(token!==serial)return;
  stage.dataset.busy='false';stage.dataset.turning=String(id===51&&active);
  let step=0;
  const advance=()=>{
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
  if(last&&now-last.t>285)turns=[];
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
  if(Math.min(dx,dy)>Math.max(22,Math.max(dx,dy)*.45)){clearTimeout(turnTimer);return}
  const points=dx>=dy?xs:ys,wide=Math.max(dx,dy)>=65;
  let a=points[0],dir=0,reversals=0;
  for(const p of points){
    const next=Math.sign(p-a);
    if(next===dir){a=p;continue}
    if(Math.abs(p-a)<(wide?55:12))continue;
    if(dir)reversals++;dir=next;a=p;
  }
  if(wide){
    clearTimeout(turnTimer);
    if(reversals>=4)react(55);
  }else if(reversals>=2){
    clearTimeout(turnTimer);
    turnTimer=setTimeout(()=>{if(!playing&&!held&&active)react(47)},115);
  }
}
function follow(nx,ny,gesture=true){
  const now=performance.now(),dx=nx-x,dy=ny-y,d=Math.hypot(dx,dy);
  stage.classList.add('active');active=true;clearTimeout(returnTimer);
  if(gesture&&d<1.8)return;
  if(Math.abs(dx)>2)dir=dx>0?1:-1;
  x=nx;y=ny;
  if(dir>0&&x<w*.38)dir=-1;
  else if(dir<0&&x>w*.62)dir=1;
  if(held&&press&&playing!==45&&Math.hypot(nx-press.x,ny-press.y)>13&&now-press.t>70)react(45);
  const dt=clamp(now-lastStep,1,80);
  speed+=(Math.min(d*1000/dt,2600)-speed)*(1-Math.exp(-dt/53));
  sprint=speed>680?sprint+dt:0;
  const run=sprint>78||speed>1200&&sprint>47;
  phase+=Math.min(d/(run?17:12),dt/(run?40:59));
  if(gesture&&!held&&!playing&&!reduce.matches)recognize(x,y,now);
  lastStep=now;
  if(!playing||playing===45)pose=reduce.matches?0:(run?[8,15,9,10,11,12,13,14]:[0,1,2,3,4,7,5,6])[Math.floor(phase)%8];
  stopRest();quietTimer=setTimeout(idle,165);defer();
}
function pointer(e,gesture=true){
  const r=stage.getBoundingClientRect();
  follow(clamp(e.clientX-r.left,0,w),clamp(e.clientY-r.top,0,h),gesture);
}
function leave(){
  if(held)return;active=false;clearTimeout(turnTimer);turns=[];
  if(!playing){clearTimeout(returnTimer);returnTimer=setTimeout(reset,380)}
}
stage.onpointermove=e=>pointer(e);
stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  stage.setPointerCapture(e.pointerId);pointer(e,false);
  held=true;press={x,y,t:performance.now()};react(36);
};
stage.oncontextmenu=e=>{e.preventDefault();pointer(e,false);react(37)};
stage.onlostpointercapture=()=>{held=false;press=null};
stage.onpointercancel=()=>{held=false;press=null;leave()};
stage.onpointerleave=leave;
stage.onpointerup=e=>{held=false;press=null;if(e.pointerType==='touch')leave()};
stage.onkeydown=e=>{
  const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  if(dx||dy){e.preventDefault();follow(clamp(x+dx*22,8,w-8),clamp(y+dy*22,8,h-8))}
  else if(e.key===' '||e.key==='Enter'){e.preventDefault();react(36)}
};
const deskPreview=window.createDeskPreview({current:()=>({pet:who,size:Number(size.value)}),voice:playCall});
function changeMode(park){
  cancel();stopRest();held=false;press=null;deskPreview.stop();
  stage.hidden=park;$('desk').hidden=!park;
  $('chase-tab').setAttribute('aria-pressed',String(!park));
  $('desk-tab').setAttribute('aria-pressed',String(park));
  if(park){deskPreview.refresh()}else reset();
}
$('desk-tab').onclick=()=>changeMode(true);
$('chase-tab').onclick=()=>changeMode(false);
stage.onblur=leave;speaker.onclick=()=>deskPreview.active()?deskPreview.sound():react(48);
size.oninput=()=>{setSize();deskPreview.refresh()};
pets.forEach(p=>p.onclick=()=>{
  cancel();who=p.dataset.pet;name=p.textContent.trim();actor.alt=name;$('heroName').textContent=name;
  audio.pause();speaker.classList.remove('playing');
  pets.forEach(b=>b.setAttribute('aria-pressed',String(p===b)));
  moves.forEach(b=>b.querySelector('img').src=frame(still[b.dataset.action]||b.dataset.action));
  syncWorkshop();reset();deskPreview.swap();
});
moves.forEach(b=>b.onclick=()=>react(Number(b.dataset.action),b));
setSize();new ResizeObserver(reset).observe(stage);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(!visible)stopRest();else if(!playing&&!active)idle()}).observe(stage);

const guideDescriptions=[
 '第一條滑桿就是寵物大小，從 64 到 240 px。第二條調整追逐目標，第三條往右拉會走久一點才跑。',
 '直接試玩左鍵與右鍵。滾輪回應預設關閉，避免捲動網頁就翻身。按 Ctrl + Alt + J 試聽叫聲。',
 '挑玩伴後，可以切換「一起追」或「接力追」。選玩具就會換指標，按右側按鈕或 Ctrl + Alt + T 開玩。',
 '選好帽子或蝴蝶結，點「試穿走一圈」。還能換成腳印、調整入睡時間，以及在支援的擷取工具裡隱藏寵物。',
 '為六種手勢換動作。把 .duopet 拖到清單，或點「匯入寵物」。頭像列可滾動，也能用下方橫桿切換收藏。',
 '選香烤魚、嫩雞丁或胡蘿蔔，等牠低頭吃完。出場每四分鐘消耗一點飽食度，離線時不扣。',
 '停下時送愛心、撿回玩具後擊掌、歪頭撒嬌。點頭像下方的親密度，就能查看下一個解鎖的反應。',
 '點右上角「桌寵模式」，就能拖曳定位、設定入睡時間、快速陪玩或回右下角。想安靜時，到「陪伴」關閉陪玩邀請。'
];
const chapters=[...document.querySelectorAll('[data-guide]')];
function showGuide(index){
 const src='assets/settings-'+index+'.png';
 chapters.forEach((item,i)=>item.setAttribute('aria-pressed',String(index===i)));
 $('panel').src=src;$('panel').alt='Windows 寵物清單 · '+chapters[index].querySelector('span').textContent;$('full').href=src;
 $('guideText').textContent=guideDescriptions[index];
}
chapters.forEach((btn,i)=>{
 btn.onclick=()=>showGuide(i);
 btn.onkeydown=e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();const next=(i+(e.key==='ArrowDown'?1:chapters.length-1))%chapters.length;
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
 const checksum=$('checksum').textContent.trim();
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
   if(file.size!==Number($('checksum').dataset.bytes)){tell('檔案大小和 7.2.0 版不符，請確認版本及下載來源。',false);return}
   tell('正在本機比對…');
   try{
     const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
     if(id!==revision)return;
     const hash=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
     const pass=hash===checksum;
     tell(pass?'✓ 檔案與本頁的 7.2.0 版相同。':'檔案內容不符，請勿執行。',pass);
   }catch{if(id===revision)tell('瀏覽器無法完成比對。請查看下方的 SHA-256。',false)}
 };
})();
