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
 const roomSelect=$('room-choice'),house=window.createDodoRoom($('mini-room'),preload,reduce);
 const harbour=window.createVictoriaHarbour(area,{info:setMsg,hover(k,label){
    if(area.classList.contains('hk-active')&&status==='idle')setMsg(k?label:'點場景或拖動寵物');
 },error(){area.querySelector('.night-audio').hidden=true;setMsg('桌景載入失敗，請重新選擇')}});
 const live=$('mini-typing'),fx=live.getContext('2d'),keyboard=[...document.querySelectorAll('[data-key]')];
 const mouth={duo:[.897,.881,.864,.887],ink:[.900,.900,.899,.913],bun:[.915,.896,.899,.900],dog:[.861,.856,.863,.923]};

 // One opaque surface per pet, shared with the native renderer. The
 // WebAssembly module works on the current pet's transparent frame only.
 let loader;
 function model(){
   if(!loader)loader=Promise.resolve().then(async()=>{
     if(!window.WebAssembly||reduce.matches)return null;
     const response=await fetch('skin.wasm?v=7.4.6');
     if(!response.ok)throw Error('offline');
     const {instance}=await WebAssembly.instantiate(await response.arrayBuffer());
     return instance.exports;
   }).catch(()=>null);
   return loader;
 }
 async function performer(initial,ids,key){
   const name=current().pet,which=['duo','ink','bun','dog'].indexOf(name);
   const n=u>.73?240:168,base=Math.round(n*80/96);
   const sources=[...new Set([initial,...ids])];
   const [core,imgs]=await Promise.all([model(),Promise.all(sources.map(k=>preload(sprite(k))))]);
   if(key!==token)return null;
   const stage=document.createElement('canvas');stage.width=stage.height=n;
   const ctx=stage.getContext('2d',{willReadFrequently:true});
   const target=core?.begin(n);
   const src=target?new Uint8ClampedArray(core.memory.buffer,target,n*n*4):null;
   const working=core&&src&&which>=0;
   let cur=null,age=0,done=false,pixels;
   function step(id,dt,span,beat=-1){
     if(id!==cur){
       cur=id;age=0;done=false;
       const [w,h]=window.DuoFrames[name+'-'+id];
       let width=Math.round(w*n/240),height=Math.round(h*n/240);
       const meal=String(id).startsWith('meal');
       let cel=meal?57+Number(id.slice(-1)):id>=100?id-19:id>=77?id-16:id;
       const k=meal?cel-57:0;
       let dx=Math.floor((n-width)*.5)+(id===80?Math.round(.031*n):0);
       if(meal)dx=clamp(Math.round(n*.74-(width-1)*mouth[name][k]),0,n-width);
       const dy=Math.max(0,base-height);
       ctx.clearRect(0,0,n,n);
       ctx.drawImage(imgs[sources.indexOf(id)],dx,dy,width,height);
       if(working){
         src.set(ctx.getImageData(0,0,n,n).data);
         core.goal(which,cel,dx,dy,width,height);
       }
     }
     if((!done||beat>=0)&&working){
       if(beat>=0)core.strike(beat);
       age+=dt;
       const t=span?clamp(age/span,0,1):1;
       const out=core.pose(t+.162*(ease(t)-t));
       if(!pixels)pixels=new ImageData(new Uint8ClampedArray(core.memory.buffer,out,n*n*4),n,n);
       ctx.putImageData(pixels,0,0);
       done=t===1;
     }else if(!working)done=true;
     return done;
   }
   function draw(){
     fx.save();fx.translate(x,y);fx.scale(dir*u,u);
     fx.drawImage(stage,-120,-200,240,240);
     fx.restore();
   }
   step(initial,0,0);
   live.hidden=false;body.classList.add('at-keys');
   Object.assign(live.style,{width:W+'px',height:H+'px'});
   live.width=Math.round(2*W);live.height=Math.round(2*H);fx.scale(2,2);
   live.dataset.renderer=working?'joints':'solid';
   return {step,draw};
 }
 function sourcePose(){
   return typeof pose==='number'&&pose>=32&&pose<=92?pose:34;
 }
 const balloon=$('desk-bubble');
 const lines={
   typing:['我也來幫忙。','這一排交給我！','我負責空白鍵！','慢一點，爪子跟不上啦！'],
   enter:['紙飛機，出發！','這封我來送！','咻，飛過去了！','送到下一行囉。'],
   erase:['鍵帽飛走啦！','我幫你撿回來！','倒帶一下。','剛才那句呢？']
 };
 let counts={typing:0,enter:0,erase:0};
 function drawKeyboard(kind){
   const currentStatus=status;
   if(currentStatus==='typing'&&sendEffect){sendEffect(kind);return}
   const from=sourcePose(),ids=[100,101,102,103,34,87];
   start('typing',[from,...ids].map(sprite),async key=>{
     const rig=await performer(from,ids,key);
     if(!rig||key!==token)return;
     const start=performance.now(),nap=from>=85&&from<=92;
     let keep=2.62,trigger=.77,action=kind,phase=0,prev=start,stage=0;
     const setLabel=()=>{
       const turn=(counts[action]++)%4;
       balloon.textContent=lines[action][turn];
       balloon.dataset.look=action==='typing'&&turn===3?'speed':action;
       balloon.hidden=false;balloon.style.opacity='0';
       setMsg(action==='enter'?'Enter · 送出紙飛機':action==='erase'?'2 秒退格 5 次 · 鍵帽飛起':'兩隻前爪輪流敲鍵盤');
       keyboard.forEach(b=>b.setAttribute('aria-pressed',String(action===b.dataset.key)));
     };
     setLabel();
     sendEffect=kind=>{
       const t=(performance.now()-start)/1000;
       keep=Math.max(keep,t+2.18);action=kind;
       trigger=Math.max(.77,t+.09);setLabel();
     };
     function special(t){
       if(t<=0||t>1.66||reduce.matches)return;
       fx.save();fx.translate(x,y);fx.scale(dir,1);
       const r=Math.min(W*.33,244*u);
       fx.globalAlpha=clamp(Math.min(t/.1,(1.66-t)/.27),0,1);
       if(action==='enter'){
         const z=ease(clamp(t/1.48,0,1)),A=r*(.42+.55*z),B=-r*(.17+.56*z+.14*Math.sin(Math.PI*z));
         fx.strokeStyle='#faffff';fx.lineWidth=1.8;fx.setLineDash([4,4]);fx.beginPath();
         fx.moveTo(.36*r,-.14*r);fx.quadraticCurveTo(.42*r,-r*(.14+.60*z),A,B);fx.stroke();
         fx.setLineDash([]);fx.translate(A,B);fx.rotate(-.23);
         fx.scale(Math.max(.56,u),Math.max(.56,u));
         fx.beginPath();fx.moveTo(20,-16);fx.lineTo(-17,-7);fx.lineTo(-8,1);fx.lineTo(-7,14);fx.closePath();
         fx.fillStyle='#f7ffff';fx.fill();fx.strokeStyle='#166271';fx.stroke();
         fx.beginPath();fx.moveTo(-8,1);fx.lineTo(20,-16);fx.lineTo(-7,14);fx.fillStyle='#70cde0';fx.fill();fx.stroke();
       }else if(action==='erase'){
         for(let j=0;j<5;j++){
           const v=(t-j*.138)/.91;if(v<0||v>1)continue;
           const X=r*(.38+.47*v),Y=-r*(.09+.61*v+.075*Math.sin(Math.PI*v)),d=clamp(u*11,5,12);
           fx.beginPath();fx.arc(X,Y,d,0,Math.PI*2);
           fx.fillStyle=['#ffd275','#91dbdf','#f89974','#ffee99','#bcb1ff'][j];fx.fill();
           fx.strokeStyle='#265653';fx.lineWidth=1.4;fx.stroke();fx.beginPath();fx.moveTo(X-d/2,Y);fx.lineTo(X+d/2,Y);fx.stroke();
         }
       }
       fx.restore();
     }
     function tick(now){
       if(key!==token)return;
       if(now>prev&&now-prev<13){frameId=requestAnimationFrame(tick);return}
       const t=Math.max(0,now-start)/1000,dt=clamp((now-prev)/1000,0,.05);prev=Math.max(prev,now);
       stage=clamp(stage+dt*(t<=keep?1/.855:-1/.965),0,1);
       if(t>keep&&stage<=0){idle();return}
       const k=t<=keep?
         (nap&&t<.155?87:stage<.31?100:stage<.51?101:stage<.73?102:103):
         (stage>.77?103:stage>.59?102:stage>.37?101:stage>.18?100:34);
       if(k===103&&stage===1&&!reduce.matches)phase=(phase+dt*3.7)%16;
       rig.step(k,dt,k===87?.145:k===100&&t<=keep?.35:k===101?.275:k===34?.17:.19,k===103?Math.round(phase*16)&255:-1);
       fx.clearRect(0,0,W,H);
       rig.draw();
      fx.save();fx.globalCompositeOperation='destination-over';special(t-trigger);fx.restore();
       balloon.style.opacity=String(reduce.matches?1:clamp(Math.min((t-trigger+.14)*6,(trigger+1.98-t)*4),0,1));
       const half=balloon.offsetWidth*.5;
       balloon.style.left=clamp(x,half+5,W-half-5)+'px';
       balloon.style.top=Math.max(48,y-u*175-46)+'px';
       frameId=requestAnimationFrame(tick);
     }
    tick(start);
   });
 }
 let sendEffect=null;
 roomSelect.addEventListener('change',()=>{position=null;idle();if(area.classList.contains('hk-active'))void harbour.arm()});
 keyboard.forEach(button=>button.onclick=()=>drawKeyboard(button.dataset.key));
 function setMsg(msg){
   info.textContent=msg;
   info.classList.toggle('other-side',x<W/2);
 }
 function layout(){
   W=area.clientWidth;H=area.clientHeight;
   const theme=roomSelect.value,space=H-66;
   const t=(current().size-64)/176;
   let minX,minY,maxX,maxY;
   const port=theme==='harbour'||theme==='hotel',suite=theme==='hotel';
   area.querySelector('.night-audio').hidden=!port;
   if(!port)harbour.hide();
   if(theme){
     const ratio=port?.64:1/1.5,feet=suite?.754:port?.825:.787;
     const roomW=Math.floor(Math.min(W-14,space/ratio)*(.61+.39*t));
     const roomH=roomW*ratio;
     u=roomW/(240*(port?2.72:2.32));
     minX=roomW/2+2;maxX=W-minX;
     minY=46+feet*roomH;maxY=H-19-(1-feet)*roomH;
     x=clamp(position?position.x*W:W*.5,minX,maxX);
     y=clamp(position?position.y*H:(minY+maxY)*.5,minY,maxY);
     if(port){
       house.place('',0,0,0);
       harbour.place(x-roomW/2,y-feet*roomH,roomW,0,suite);
     }else house.place(theme,x-roomW/2,y-feet*roomH,roomW);
   }else{
     house.place('',0,0,0);
     u=Math.min((H-74)/166,(W-10)/240)*(.38+.62*t);
     minX=Math.min(W/2,Math.round(98*u+7));minY=Math.min(H-10,Math.round(159*u+45));
     maxX=W-minX;maxY=H-Math.max(10,33*u);
     x=clamp(position?position.x*W:maxX,minX,maxX);
     y=clamp(position?position.y*H:maxY,minY,maxY);
   }
   dir=x>=W/2?-1:1;
   info.classList.toggle('other-side',dir>0);
 }
 function locate(k,cx=x,feet=y,look=dir){
   pose=k;
   const name=current().pet+'-'+k,src=url(name);
   if(pet.getAttribute('src')!==src)pet.src=src;
   let [w,h]=window.DuoFrames[name]||[148,112];
   w*=u;h*=u;
   if(String(k).startsWith('meal')){
     const mx=mouth[current().pet][Number(k.slice(-1))];
     cx=x+look*(.24*240*u-w*(mx-.5));
   }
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
 function stop(leave=false){
   if(leave)harbour.suspend();
   ++token;unarm();
   wool.hidden=true;live.hidden=true;balloon.hidden=true;body.classList.remove('at-keys');sendEffect=null;house.suspend();
   keyboard.forEach(b=>b.setAttribute('aria-pressed','false'));
   area.removeAttribute('data-game');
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
   layout();locate(34);setMsg(area.classList.contains('hk-active')?'點場景或拖動寵物':'拖曳寵物換位置');
   if(!reduce.matches)model();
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
   stop();layout();status=kind;area.dataset.game=kind;const key=token;
   setMsg('準備中…');area.setAttribute('aria-busy','true');
   try{await Promise.all([...new Set(assets)].map(preload))}catch{
     if(token===key){idle();setMsg('再試一次');}return;
   }
   if(key!==token)return;
   area.removeAttribute('aria-busy');
   try{await run(key)}catch(e){if(token===key){idle();setMsg('動作尚未載入，請再試一次')}}
 }
 // Reuse the same foot contact and mouth markers when eating and waving.
 // The bowl is a separate prop. No pixels of the food go into the face.
 function perform(kind,from,rows,message,food=''){
   const ids=rows.map(row=>row[0]);
   const extras=food?[food,food+'-half',food+'-bowl'].map(url):[];
   start(kind,[from,...ids].map(sprite).concat(extras),async key=>{
     const rig=await performer(from,ids,key);
     if(!rig||token!==key)return;
     setMsg(message);
     let index=0,age=0,total=0,prev=performance.now();
     function run(now){
       if(token!==key)return;
       if(now>prev&&now-prev<13){frameId=requestAnimationFrame(run);return}
       const dt=clamp((now-prev)/1000,0,.05);
       prev=Math.max(prev,now);age+=dt;total+=dt;
       while(index<rows.length&&age>=rows[index][1]){
         age-=rows[index][1];index++;
       }
       if(index>=rows.length){
         if(food)hasEaten=true;
         idle(food?'yum':'');return;
       }
       const [target,,span]=rows[index];
       if(pose!==target)locate(target);
       rig.step(target,dt,span);
       fx.clearRect(0,0,W,H);rig.draw();
       if(food){
         const k=ease(clamp(Math.min(total,3.26-total)/.26,0,1));
         const plate=total<1.12?'':total<2.30?'-half':'-bowl';
         if(k>.05)prop(food+plate,x+dir*240*.24*u,y+240*(.912-.057*k-80/96)*u,240*.236*u*k);
         else item.hidden=true;
       }
       frameId=requestAnimationFrame(run);
     }
     run(prev);
   });
 }
 function tap(sound=false){
   if(sound)voice();
   const a=sound?[[37,.16,.16],[48,.68,.25],[37,.19,.19]]:clips.paw.slice(0,-1).map(k=>[k.tile,k.delay/1000,.205]);
   const from=sourcePose();
   if(from>=85)a.unshift([34,.35,.35]);
   a.push([34,.21,.20]);
   perform('tap',from,a,sound?'叫一聲':'擊掌！');
 }
 function open(){
   if(!tray.hidden){idle();return}
   stop();layout();locate(34);foodOptions(true);status='menu';setMsg('選一道餐點');
 }
 function eat(food){
   const label={fish:'香烤魚',chicken:'嫩雞丁',carrot:'胡蘿蔔'}[food];
   const seq=[['meal0',.38,.54]];
   for(let i=0;i<3;i++)seq.push(['meal1',.19,.20],['meal2',.28,.20],['meal0',.18,.20]);
   seq.push(['meal3',.67,.20],[36,.46,.46],[34,.20,.19]);
   perform('eat',34,seq,'開飯了 · '+label,food);
 }
 const wool=$('thread');
 // Picking a toy arms it. Only an actual stroke or charged release starts play.
 const games=[$('draw-laser'),$('throw-yarn'),$('throw-disc')];
 let aim=null;
 function unarm(){
   const id=aim?.pointer;aim=null;
   if(id!=null&&id>=0&&wool.hasPointerCapture(id))wool.releasePointerCapture(id);
   games.forEach(b=>b.setAttribute('aria-pressed','false'));
   delete area.dataset.power;delete area.dataset.toy;
 }
 function ink(){
   const c=wool.getContext('2d');
   if(wool.hidden){
     wool.width=Math.round(W*2);wool.height=Math.round(H*2);
     wool.style.width=W+'px';wool.style.height=H+'px';
     wool.hidden=false;c.scale(2,2);c.lineCap=c.lineJoin='round';
   }
   c.clearRect(0,0,W,H);return c;
 }
 function glow(path,first,pt){
   const c=ink();
   c.save();c.beginPath();c.moveTo(pt.x,pt.y);
   for(let i=first;i<path.length;i++)c.lineTo(path[i].x,path[i].y);
   c.shadowColor='#ff4168db';c.shadowBlur=11;
   c.lineWidth=6;c.strokeStyle='#ff435b6e';c.stroke();
   c.shadowBlur=0;c.lineWidth=3;c.strokeStyle='#ca254b';c.stroke();
   c.lineWidth=1.35;c.strokeStyle='#fff6bd';c.stroke();
   c.fillStyle='#fff9cb';
   for(let i=first;i<path.length;i+=7){
     const p=path[i];c.beginPath();c.arc(p.x,p.y,2.5,0,Math.PI*2);c.fill();
   }
   for(const [r,color] of [[10,'#ff305447'],[6,'#d91e42'],[3.4,'#fff8dd']]){
     c.beginPath();c.arc(pt.x,pt.y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
   }
   c.restore();
 }
 function route(p){
   if(!aim)return;
   aim.cursor={x:clamp(p.x,8,W-8),y:clamp(p.y,45,H-11)};
   if(aim.pointer===null||aim.which)return;
   let path=aim.path,prev=path.at(-1),b=aim.cursor;
   if(!prev)path.push({...b,at:0});
   else{
     const len=Math.hypot(b.x-prev.x,b.y-prev.y);
     if(len<2||prev.at>W*5)return;
     const steps=Math.ceil(len/5);
     for(let j=1;j<=steps;j++){
       const q=j/steps;
       path.push({x:prev.x+(b.x-prev.x)*q,y:prev.y+(b.y-prev.y)*q,at:prev.at+len*q});
     }
   }
   glow(path,1,path[0]);
 }
 function direction(p){
   const edge=106*u+6;
   const side=Math.sign(p.x-x)||dir;
   return (side===1?W-x:x)>edge+56?side:dir;
 }
 function charge(){
   if(!aim||!aim.which||aim.pointer===null)return;
   const {cursor:p,since}=aim;
   const c=ink(),k=clamp((performance.now()-since)/1060,0,1);
   area.dataset.power=String(Math.floor(k*100));
   if(k===1&&info.textContent!=='蓄力完成，鬆手丟出')setMsg('蓄力完成，鬆手丟出');
   const d=direction(p),x0=clamp(x+d*30*u,15,W-15),y0=clamp(y-58*u,76,H-30);
   const tilt=clamp(Math.atan2(p.y-y0,Math.abs(p.x-x0)+18),-.73,.24);
   const r=Math.min(42+79*k,(d>0?W-x0:x0)-6);
   c.save();c.translate(x0,y0);c.scale(d,1);c.rotate(tilt);
   c.beginPath();c.moveTo(13,0);c.lineTo(r,0);c.moveTo(r-10,-7);c.lineTo(r,0);c.lineTo(r-10,7);
   c.strokeStyle='#fffcdd';c.lineWidth=8;c.stroke();
   c.strokeStyle=k>=.96?'#db553b':'#185848';c.lineWidth=4;c.stroke();
   c.beginPath();c.arc(0,0,15,0,2*Math.PI);c.fillStyle='#154337';c.fill();c.lineWidth=4;c.strokeStyle='#fffef0';c.stroke();
   c.beginPath();c.arc(0,0,11,-Math.PI/2,(k*2-.5)*Math.PI);c.strokeStyle=k>=.96?'#ff9571':'#ffde72';c.stroke();c.restore();
   frameId=requestAnimationFrame(charge);
 }
 function pick(which){
   if(aim?.which===which){idle();return}
   stop();layout();locate(34);
   status='aim';area.dataset.game='aim';
   area.dataset.toy=['laser','yarn','disc'][which];
   games[which].setAttribute('aria-pressed','true');
   aim={which,pointer:null,path:[],cursor:{x:x+dir*70*u,y:y-35*u}};
   setMsg(which?'按住蓄力，移動瞄準，放開丟出':'按住畫路線，放開追光');
   wool.setAttribute('aria-label',which?'按住空白鍵蓄力，方向鍵瞄準，放開發射':'按住空白鍵，用方向鍵畫線，放開追光');
   ink();wool.focus({preventScroll:true});
   const prep=[8,15,9,10,11,12,13,14,41,42,34,...(!which?[77,78,79,80]:which===1?[1,2,3,4,7,5,6,0,45]:[112,113,114,115,116,117,118,119,120])];
   for(const k of prep)preload(sprite(k)).catch(()=>{});
 }
 function begin(id,p){
   if(!aim||aim.pointer!==null)return;
   aim.pointer=id;aim.since=performance.now();aim.path=[];route(p);
   if(aim.which){setMsg('移動箭頭瞄準，鬆手丟出');charge()}
   else setMsg('畫出光路，放開開始追');
 }
 function release(id){
   if(!aim||aim.pointer!==id)return;
   const {path,since,which,cursor}=aim;
   const k=clamp((performance.now()-since)/1060,0,1);
   aim.pointer=null;cancelAnimationFrame(frameId);
   if(which?k<.16:!path.length||path.at(-1).at<16){
     setMsg(which?'再按久一點，等箭頭伸長':'按住滑鼠拖出一條線');ink();return;
   }
   if(!which)followLight(path);
   else chaseToy(which===2,k,direction(cursor),clamp((y-cursor.y)/H,.08,.74));
 }
 function point(e){const b=wool.getBoundingClientRect();return {x:e.clientX-b.x,y:e.clientY-b.y}}
 wool.onpointerdown=e=>{
   if(!aim||!e.isPrimary||e.button!==0)return;
   e.preventDefault();wool.setPointerCapture(e.pointerId);begin(e.pointerId,point(e));
 };
 wool.onpointermove=e=>{if(aim?.pointer===e.pointerId)route(point(e))};
 wool.onpointerup=e=>{if(aim?.pointer===e.pointerId){route(point(e));release(e.pointerId)}};
 wool.onpointercancel=wool.onlostpointercapture=e=>{if(aim?.pointer===e.pointerId)idle()};
 wool.oncontextmenu=e=>{if(aim){e.preventDefault();idle()}};
 wool.onkeydown=e=>{
   if(!aim)return;
   if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(!e.repeat)begin(-1,aim.cursor);return}
   const vec={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];
   if(vec){e.preventDefault();route({x:aim.cursor.x+vec[0],y:aim.cursor.y+vec[1]})}
 };
 wool.onkeyup=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();release(-1)}};
 window.addEventListener('blur',()=>{if(aim?.pointer!=null)idle()});
 games.forEach((b,i)=>b.onclick=()=>pick(i));
 function followLight(path){
   const run=[8,15,9,10,11,12,13,14];
   start('fetch',[...run,77,78,79,80,34].map(sprite),key=>{
     let px=x,py=y,face=dir,t=0,step=0,at=0,j=1,phase=0,last=performance.now();
     const len=path.at(-1).at,rate=clamp(len/2,154,460),foot=38*u;
     const pace=Math.max(360,W*1.16),gap=clamp(u*44,12,66);
     let dot=path[0];
     setMsg('跑到起點，再沿線追光');
     area.dataset.toy='laser';
     function runTo(now){
       if(key!==token)return;
       const dt=clamp((now-last)/1000,0,.05);last=now;t+=dt;
       if(phase===1){
         at=Math.min(len,at+rate*dt);
         while(j+1<path.length&&path[j].at<=at)j++;
         const a=path[j-1],b=path[j],q=clamp((at-a.at)/Math.max(.01,b.at-a.at),0,1);
         dot={x:a.x+q*(b.x-a.x),y:a.y+q*(b.y-a.y)};
       }
       if(phase<=2)glow(path,j,dot);
       const finish=phase===3;
       if(!finish&&Math.abs(dot.x-px)>gap*.62)face=Math.sign(dot.x-px);
       if(finish&&Math.abs(x-px)>3)face=Math.sign(x-px);
       const tx=finish?x:clamp(dot.x-face*gap*.40,90*u+2,W-90*u-2);
       const ty=finish?y:clamp(dot.y+foot,132*u+8,H-12);
       const dist=Math.hypot(tx-px,ty-py);
       const amount=Math.min(dist,dt*(phase===1?Math.min(pace,rate*1.3+90):pace));
       if(dist>.01){px+=(tx-px)*amount/dist;py+=(ty-py)*amount/dist;step+=amount/Math.max(12,25*u)}
       let tile=run[Math.floor(step)%8];
       if(!phase&&dist<gap*.27){phase=1;t=0}
       if(phase===1&&at>=len&&dist<gap*.32){phase=2;t=0;setMsg('抓到了！')}
       if(phase===2){
         tile=t<.10?77:t<.17?78:t<.24?79:80;
         if(t>.48){phase=3;wool.hidden=true;setMsg('跑回原位')}
       }else if(finish&&dist<4){idle('fetch');return}
       locate(tile,px,py,face);
       frameId=requestAnimationFrame(runTo);
     }
     runTo(last);
   });
 }
 function strand(x0,x1,ground,diam){
   const out=ink();
   const yarnLength=Math.abs(x1-x0),d=Math.sign(x1-x0);
   const y=ground+diam*.334;
   if(yarnLength<=1)return;
   out.beginPath();out.moveTo(x0,y);
   for(let i=0;i<=Math.ceil(yarnLength/3);i++){
     const s=Math.min(yarnLength,i*3);
     out.lineTo(x0+d*s,y+(Math.sin(s*.084)*.073+Math.sin(s*.179)*.032)*diam);
   }
   out.strokeStyle='#92263b';out.lineWidth=clamp(diam*.124,2.5,5.4);out.stroke();
   out.strokeStyle='#ff7282';out.lineWidth=clamp(diam*.068,1.2,3.1);out.stroke();
   out.save();out.strokeStyle='#ffd9b0';out.setLineDash([3,4]);out.lineWidth=.78;out.stroke();out.restore();
 }
 function chaseToy(disc,power,dir,loft){
   const run=[8,15,9,10,11,12,13,14],walk=[1,2,3,4,7,5,6,0],retrieve=Array.from({length:9},(_,j)=>112+j);
   start('fetch',[...run,...(disc?retrieve:[...walk,45]),41,42,34].map(sprite).concat(url(disc?'disc':'yarn')),key=>{
     setMsg(disc?'低頭咬住盤緣，再把飛盤叼回來':'踢一踢，毛線慢慢捲回來');
     const start=performance.now(),diam=clamp((disc?55:51)*u,18,58);
     const edge=dir===1?W-106*u-5:106*u+5;
     const distance=(edge-x)*(.55+.45*power),end=x+distance;
     area.dataset.toy=disc?'disc':'yarn';
     const dest=clamp(end-dir*(disc?81:68)*u,diam*.53,W-diam*.53);
     const base=clamp(x-dir*(disc?81:68)*u,diam*.53,W-diam*.53);
     const ground=y-diam*(disc?.24:.46);
     const arrive=1.2,back=disc?1.69:1.54,home=back+(disc?1.04:1.82),done=home+(disc?.73:.47);
     const fromX=disc?clamp(x+dir*64*u,diam*.52,W-diam*.52):base,vertical=Math.min(y-52,160*u*(.58+loft)*(.64+.36*power));
     function move(now){
       if(key!==token)return;
       const t=Math.max(0,now-start)/1000;
       if(t>=done){idle('fetch');return}
       const travel=clamp((t-.07)/(arrive-.07),0,1),part=clamp((t-back)/(home-back),0,1),step=part*5,beat=step%1;
       const going=t<back,approach=t<arrive-.16;
       const facing=approach?dir:-dir;
       const cx=going?x+distance*ease(travel):end-distance*(disc?ease(part):part);
       const foot=y-(reduce.matches||!approach?0:Math.abs(Math.sin(t*12))*u*6+Math.sin(travel*Math.PI)*u*18);
       let k=run[Math.floor(t*16)%8];
       if(!approach){
         if(disc)k=t<arrive?112:t<arrive+.235?113:t<back?114:t<home?115+Math.floor((t-back)/.104)%6:t<home+.16?114:t<home+.407?113:t<home+.58?112:34;
         else k=t<back?45:t>=home?34:beat<.16?45:walk[Math.floor((beat-.16)/.84*8)%8];
       }
       locate(k,cx,foot,facing);
       if(disc){
         if(t>=arrive&&t<home+.407){item.hidden=true;}
         else if(t>=home+.407){prop('disc',base,ground,diam)}
         else {
           const q=clamp(t/.94,0,1);
           prop('disc',fromX+(dest-fromX)*(2-q)*q,ground-(reduce.matches?0:Math.sin(q*Math.PI)*vertical*.72),diam,Math.sin(q*7)*12*(1-q));
         }
       }else{
         const contact=clamp((beat-.06)/.94,0,1),s=contact<.12?contact*contact/.12:1-(1-contact)**2/.88;
         const p=(Math.floor(step)+s)/5,q=clamp(t/.91,0,1);
         const ball=going?fromX+(dest-fromX)*(2-q)*q:dest+(base-dest)*p;
         strand(base,ball,ground,diam);
         prop('yarn',ball,ground-(reduce.matches?0:(going?0:Math.sin(beat*Math.PI)*2)),diam,reduce.matches?0:(ball-fromX)*114.592/diam);
       }
       frameId=requestAnimationFrame(move);
     }
     frameId=requestAnimationFrame(move);
   });
 }
 function fetchBall(){pick(1)}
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

 tray.querySelectorAll('[data-food]').forEach(b=>b.onclick=()=>eat(b.dataset.food));
 new ResizeObserver(()=>{if(!area.hidden&&area.clientWidth&&(area.clientWidth!==W||area.clientHeight!==H))idle()}).observe(area);
 new IntersectionObserver(([e])=>{
   onScreen=e.isIntersecting;if(area.hidden)return;
   if(!onScreen)stop(true);else if(!status||status==='idle')idle();
 }).observe(area);
 document.addEventListener('visibilitychange',()=>{if(!area.hidden){if(document.hidden)stop(true);else idle()}});
 return {
   active:()=>!area.hidden,stop:()=>stop(true),
   refresh(){if(!area.hidden)idle()},
   swap(){if(!area.hidden){hasEaten=false;idle()}},
   sound(){if(status==='fetch'||status==='eat')voice();else tap(true)}
 };
};
