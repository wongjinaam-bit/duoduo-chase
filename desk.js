// Tiny, local-only rehearsal of the Windows desk mode. The pet has its own
// foot contact point. Moving the mouse alone cannot change that position.
'use strict';
window.createDeskPreview=function({current,voice}){
 const $=id=>document.getElementById(id), area=$('desk'), body=$('desk-pet'), pet=$('companion');
 const item=$('game-item'),wish=$('wish'),tray=$('food-options'),info=$('desk-info');
 const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)), ease=x=>x*x*(3-2*x);
 const clips=window.DuoMotion, reduce=matchMedia('(prefers-reduced-motion:reduce)');
 let timer,reminder,frameId,token=0,position,drag,pose=34,request='',status='idle',hasEaten=false,onScreen=false;
 let W,H,u,x,y,dir,stillTimer;
 const ready=new Map();
 const url=k=>'assets/'+k+'.png';
 const sprite=k=>url(current().pet+'-'+k);
 function preload(src){
   if(ready.has(src))return ready.get(src);
   if(ready.size>40)ready.delete(ready.keys().next().value);
   const img=new Image();img.src=src;
   const p=img.decode().then(()=>img).catch(err=>{ready.delete(src);throw err});
   ready.set(src,p);return p;
 }
 function setMsg(msg){
   info.textContent=msg;
   info.classList.toggle('other-side',x<W/2);
 }
 function layout(){
   W=area.clientWidth;H=area.clientHeight;
   u=Math.min((H-59)/166,(W-10)/240)*(.38+.62*(current().size-64)/176);
   const minX=Math.min(W/2,Math.round(87*u+7)),minY=Math.min(H-8,Math.round(153*u+35));
   const maxX=W-minX,maxY=H-10;
   x=clamp(position?position.x*W:maxX,minX,maxX);
   y=clamp(position?position.y*H:maxY,minY,maxY);
   dir=x>=W/2?-1:1;
   info.classList.toggle('other-side',dir>0);
 }
 function locate(k,cx=x,feet=y,look=dir){
   pose=k;
   const name=current().pet+'-'+k,src=url(name);
   if(pet.getAttribute('src')!==src)pet.src=src;
   let [w,h]=window.DuoFrames[name]||[148,112];
   if(String(k).startsWith('meal')&&pet.naturalWidth&&pet.complete){
     const fit=Math.min(.545,170/pet.naturalWidth,141/pet.naturalHeight);
     w=fit*pet.naturalWidth;h=fit*pet.naturalHeight;
   }
   w*=u;h*=u;
   const X=clamp(cx,w/2+1,W-w/2-1);
   Object.assign(body.style,{width:w+'px',height:h+'px',left:X-w/2+'px',top:Math.max(1,feet-h)+'px'});
   pet.style.transform='scaleX('+look+')';
   if(!wish.hidden){
     const a=clamp(x+dir*(w*.44+40)-48,5,W-101);
     Object.assign(wish.style,{left:a+'px',top:clamp(y-h-36,33,H-84)+'px'});
   }
   return [X,w,h];
 }
 function prop(name,X,Y,width,angle=0){
   if(item.getAttribute('src')!==url(name))item.src=url(name);
   item.hidden=false;
   Object.assign(item.style,{width:width+'px',height:width+'px',left:(X-width/2)+'px',top:(Y-width/2)+'px',transform:'rotate('+angle+'deg)'});
 }
 function foodOptions(open){
   tray.hidden=!open;$('open-food').setAttribute('aria-expanded',String(open));
   if(open){
     tray.classList.toggle('near-right',x<W/2);
     tray.classList.toggle('compact',Math.max(W-x,x)-68*u<344);
   }
 }
 function stop(){
   ++token;
   clearTimeout(timer);clearTimeout(reminder);clearTimeout(stillTimer);cancelAnimationFrame(frameId);
   item.hidden=wish.hidden=true;foodOptions(false);request='';drag=null;body.classList.remove('dragging');
   area.removeAttribute('aria-busy');status='idle';
 }
 function hint(key){
   request=key;
   const label={food:'有點餓了',play:'一起玩嗎',yum:'好好吃',fetch:'撿回來了'}[key];
   $('wish-pic').src=url('thought-'+key);
   wish.setAttribute('aria-label',label);wish.hidden=false;
   locate(pose);setMsg(key==='food'||key==='play'?'點牠回應':'拖曳寵物換位置');
 }
 function idle(answer=''){
   stop();if(area.hidden||document.hidden)return;
   layout();locate(34);setMsg('拖曳寵物換位置');
   if(answer){hint(answer);stillTimer=setTimeout(()=>{wish.hidden=true;request=''},1900)}
   if(!onScreen)return;
   const key=token;
   const seq=[{tile:34,delay:1500},{tile:36,delay:150},{tile:34,delay:1090},...clips.loaf];
   let i=0;
   function rest(){
     if(token!==key)return;
     const q=i<seq.length?seq[i]:clips.sleep[(i-seq.length)%clips.sleep.length];
     i++;locate(q.tile);timer=setTimeout(rest,q.delay);
   }
   if(!reduce.matches)rest();
   // Accelerated hints are confined to this playground; no live app data.
   reminder=setTimeout(()=>{
     if(token!==key)return;
     hint(hasEaten?'play':'food');
     stillTimer=setTimeout(()=>{if(token===key){wish.hidden=true;request='';setMsg('拖曳寵物換位置')}},5600);
   },hasEaten?5200:4200);
 }
 async function start(kind,assets,run){
   stop();layout();status=kind;const key=token;
   setMsg('準備中…');area.setAttribute('aria-busy','true');
   try{await Promise.all([...new Set(assets)].map(preload))}catch{
     if(token===key){idle();setMsg('再試一次');}return;
   }
   if(key!==token)return;
   area.removeAttribute('aria-busy');run(key);
 }
 function tap(sound=false){
   const a=sound?[{tile:37,delay:90},{tile:48,delay:650},{tile:37,delay:160}]:clips.paw;
   if(sound)voice();
   start('tap',a.map(k=>sprite(k.tile)),key=>{
     let i=0;
     setMsg(sound?'叫一聲':'擊掌！');
     function step(){
       if(key!==token)return;
       if(i===a.length){idle();return}
       const q=a[i++];locate(q.tile);timer=setTimeout(step,q.delay);
     }
     step();
   });
 }
 function open(){
   if(!tray.hidden){idle();return}
   stop();layout();locate(34);foodOptions(true);status='menu';setMsg('選一道餐點');
 }
 function eat(food){
   const label={fish:'香烤魚',chicken:'嫩雞丁',carrot:'胡蘿蔔'}[food];
   const seq=[[0,380,'']];
   for(let i=0;i<3;i++)seq.push([1,190,i?'-half':''],[2,280,i?'-half':''],[0,180,'-half']);
   seq.push([3,665,'-bowl']);
   start('eat',seq.flatMap(([cel,,stage])=>[sprite('meal'+cel),url(food+stage)]),key=>{
     setMsg('開飯了 · '+label);let i=0;
     function bite(){
       if(key!==token)return;
       if(i>=seq.length){hasEaten=true;idle('yum');return}
       const [cel,delay,plate]=seq[i++];
       const [cx,w]=locate('meal'+cel);
       const d=52*u;
       prop(food+plate,clamp(cx+dir*(w/2+d*.06),d/2,W-d/2),y-d*.16,d);
       timer=setTimeout(bite,delay);
     }
     bite();
   });
 }
 function fetchBall(){
   const run=[8,15,9,10,11,12,13,14];
   start('fetch',[...run,41,42,43].map(sprite).concat(url('yarn')),key=>{
     setMsg('去撿球！');
     const start=performance.now(),diam=clamp(36*u,23,54);
     const end=dir===1?W-108*u-4:108*u+4;
     const distance=end-x;
     const dest=end+dir*75*u,base=x+dir*66*u;
     const lift=Math.min(y-48,105*u);
     function move(now){
       if(key!==token)return;
       const t=(now-start)/1000;
       if(t>=3.12){idle('fetch');return}
       const back=t>=1.58,contact=t>=1.24&&t<1.58;
       const dt=back?(t-1.58)/1.4:(t-.14)/1.10;
       const pct=ease(clamp(dt,0,1));
       const cx=back?end-distance*pct:x+distance*pct;
       const look=back?-dir:dir;
       const k=contact?42:t<.14?41:t>=2.98?43:run[Math.floor(t*16)%8];
       const foot=y-(reduce.matches||contact||t<.14||t>=2.98?0:Math.abs(Math.sin(t*12))*u*9);
       const [mx,w,h]=locate(k,cx,foot,look);
       if(t<1.29){
         const p=clamp(t/1.10,0,1);
         const a=base+(dest-base)*(1-(1-p)*(1-p));
         const b=y-diam*.46-lift*(1-p)*(reduce.matches?0:Math.abs(Math.sin(p*3*Math.PI)));
         prop('yarn',a,b,diam,reduce.matches?0:t*410*dir);
       }else{
         // The mouth changes sides at pickup. Keep the yarn tucked below
         // the nose and in bounds as the animal returns to its saved spot.
         const dx=mx+look*w*.453;
         prop('yarn',clamp(dx,diam/2,W-diam/2),foot-h*.34,diam*.82);
       }
       frameId=requestAnimationFrame(move);
     }
     frameId=requestAnimationFrame(move);
   });
 }
 function respond(){
   if(request==='food')open();
   else if(request==='play')fetchBall();
   else if(status!=='eat'&&status!=='fetch')tap();
 }
 function park(px,py){
   position={x:px/W,y:py/H};layout();
   position={x:x/W,y:y/H};
 }
 body.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||status==='eat'||status==='fetch')return;
   body.setPointerCapture(e.pointerId);
   drag={dx:e.clientX,dy:e.clientY,x,y,moved:false};
 };
 body.onpointermove=e=>{
   if(!drag)return;
   const dx=e.clientX-drag.dx,dy=e.clientY-drag.dy;
   if(!drag.moved&&Math.hypot(dx,dy)<4)return;
   if(!drag.moved){const saved=drag;stop();drag=saved;drag.moved=true;body.classList.add('dragging')}
   park(drag.x+dx,drag.y+dy);locate(45);setMsg('放開就定位');
 };
 body.onpointerup=()=>{
   if(!drag)return;
   const moved=drag.moved;drag=null;
   if(moved)idle();else respond();
 };
 body.onlostpointercapture=()=>{if(drag)idle()};
 body.onkeydown=e=>{
   const a={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];
   if(a){e.preventDefault();park(x+a[0],y+a[1]);idle()}
   if(e.key===' '||e.key==='Enter'){e.preventDefault();respond()}
 };
 area.onkeydown=e=>{if(e.key==='Escape'){idle();body.focus()}};
 wish.onclick=respond;
 $('open-food').onclick=open;
 $('tray-close').onclick=()=>{idle();$('open-food').focus()};
 $('throw-yarn').onclick=fetchBall;
 $('home-pet').onclick=()=>{position=null;idle()};
 tray.querySelectorAll('[data-food]').forEach(b=>b.onclick=()=>eat(b.dataset.food));
 new ResizeObserver(()=>{if(!area.hidden&&area.clientWidth&&(area.clientWidth!==W||area.clientHeight!==H))idle()}).observe(area);
 new IntersectionObserver(([e])=>{
   onScreen=e.isIntersecting;if(area.hidden)return;
   if(!onScreen)stop();else if(!status||status==='idle')idle();
 }).observe(area);
 document.addEventListener('visibilitychange',()=>{if(!area.hidden){if(document.hidden)stop();else idle()}});
 return {
   active:()=>!area.hidden,stop,
   refresh(){if(!area.hidden)idle()},
   swap(){if(!area.hidden){hasEaten=false;idle()}},
   sound(){if(status==='fetch'||status==='eat')voice();else tap(true)}
 };
};
