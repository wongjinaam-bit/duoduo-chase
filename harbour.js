'use strict';
// Desktop and website share the renderer, timing and picking functions.
// The image atlas and WASM module are only requested after the scene is chosen.
// Browser audio is gesture-activated. A shared source per cue prevents
// rapid clicks from stacking copies of the same sound. The monitor volume
// and the separate cat/dog controls remain untouched.
function createNightSound(offline,controls,report){
 let ctx,loading,clips,started=false,room=false,curtains=0,quiet=false,enabled=false,failed=false;
 let muted=false,sea=true,fx=true;
 const tracks=new Map();
 try{
   const flags=JSON.parse(localStorage.getItem('dodopad-night-volume')||'null');
   if(flags&&['muted','sea','fx'].every(k=>typeof flags[k]==='boolean'))({muted,sea,fx}=flags);
 }catch{}
 const buttons=[...(controls?.querySelectorAll('[data-channel]')||[])];
 function update(){
    buttons.forEach(b=>{
       const k=b.dataset.channel;
       b.setAttribute('aria-checked',String(k==='muted'?muted:!muted&&(k==='sea'?sea:fx)));
    });
    if(controls)controls.dataset.muted=String(muted);
 }
 function fade(k,seconds=.055){
   const r=tracks.get(k);if(!r)return;
   tracks.delete(k);
   const t=ctx.currentTime;
   r.g.gain.cancelScheduledValues(t);
   r.g.gain.setTargetAtTime(0,t,seconds*.25);
   try{r.src.stop(t+seconds*1.5)}catch{}
 }
 function clear(){
   for(const k of tracks.keys())fade(k);
 }
 function launch(k,offset=0){
   if(!enabled||!started||!clips||muted||document.hidden||(k===0?!sea:!fx)||offset>=clips[k].duration-.02)return;
   fade(k,.032);
   const g=ctx.createGain(),src=ctx.createBufferSource();
   src.buffer=clips[k];src.loop=k===0;src.connect(g);g.connect(ctx.destination);
   const when=ctx.currentTime;
   g.gain.value=0;g.gain.setTargetAtTime(k===0?0:1,when,.008);
   src.onended=()=>{if(tracks.get(k)?.src===src)tracks.delete(k);src.disconnect();g.disconnect()};
   tracks.set(k,{src,g});src.start(when,Math.max(0,offset));
 }
 function water(){
   let amt=room ? .52*(1-.5*curtains):1;
   if(tracks.has(1)||tracks.has(9))amt*=.385;
   if(!enabled||!sea||muted||quiet||document.hidden||amt<=0){fade(0,.45);return}
   if(!tracks.has(0))launch(0);
   const track=tracks.get(0);
   if(track&&track.amt!==amt){
      track.amt=amt;
      track.g.gain.setTargetAtTime(amt,ctx.currentTime,.18);
   }
 }
 async function init(){
   if(!enabled||muted||document.hidden)return;
   try{
     if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)();
     if(ctx.state==='suspended')await ctx.resume();
     started=ctx.state==='running';
     if(!loading)loading=(async()=>{
        const buf=offline?Uint8Array.from(atob(offline.audio),c=>c.charCodeAt(0)).buffer:
          await fetch('assets/hk-sounds.wav?v=7.4.6').then(r=>{if(!r.ok)throw Error('sound');return r.arrayBuffer()});
        const a=new DataView(buf);
        if(a.getUint32(0)!==0x52494646||a.getUint32(36)!==0x4a554e4b||a.getUint32(24,true)!==24000||a.getUint32(88,true)!==buf.byteLength-92)throw Error('cue');
        let start=92;
        const parts=Array.from({length:10},(_,i)=>{
           const n=a.getUint32(44+i*4,true),audio=ctx.createBuffer(1,n,24000);
           const floats=audio.getChannelData(0);
           for(let j=0;j<n;j++,start+=2)floats[j]=a.getInt16(start,true)/32768;
           return audio;
        });
        if(start!==buf.byteLength)throw Error('bank');
        return parts;
     })();
     clips=await loading;failed=false;water();
   }catch{
     started=false;loading=null;
     if(!failed)report?.('聲音暫時無法載入，仍可繼續試玩。');
     failed=true;
   }
 }
 let seq=0,prevFire=false,prevMusic=false,prevYear=false;
 const latest=new Map();
 function play(k,left,right,wasActive){
    const token=seq,now=performance.now();
    curtains=Number(left)+Number(right);
    const id=({1:7,2:6,4:8,5:6,6:6,7:1,8:2,9:4,10:3,11:7,12:7,13:2,14:3,15:5,16:3,17:6,18:4,19:4,20:7})[k];
    const toggle=[2,3,4,7,17].includes(k);
    if(toggle){
       [1,8,9].forEach(n=>fade(n));prevFire=false;prevMusic=false;prevYear=false;
       if(k===17&&wasActive)fade(6);
    }
    latest.set(id,now);
    void init().then(()=>{
       if(seq!==token||!wasActive&&toggle||id==null||latest.get(id)!==now)return;
       launch(id,Math.min(.32,(performance.now()-now)/1000));
       water();
    });
 }
 function sync(fire,music,year){
    if(prevMusic&&!music)fade(1);
    if(prevYear&&!year)fade(8);
    if(fire<0&&prevFire){fade(9);prevFire=false}
    if(fire>=0&&clips&&started&&!prevFire){launch(9,fire);prevFire=true}
    if(clips&&started)water();
    prevMusic=music;prevYear=year;
 }
 function stop(){
   ++seq;prevFire=prevMusic=prevYear=false;
   for(const k of tracks.keys())if(k)fade(k);
   water();
 }
 function visible(v,suite=false){
   if(room!==suite)curtains=0;
   room=suite;enabled=v;
   if(!v){stop();clear();if(ctx&&ctx.state==='running')void ctx.suspend().catch(()=>{})}
   else if(started){void init()}
 }
 buttons.forEach(b=>b.addEventListener('click',()=>{
    if(b.dataset.channel==='muted'){
       muted=!muted;if(!muted&&!sea&&!fx)sea=fx=true;
    }else{
       if(b.dataset.channel==='sea')sea=muted||!sea;
       else fx=muted||!fx;
       muted=!sea&&!fx;
    }
    try{localStorage.setItem('dodopad-night-volume',JSON.stringify({muted,sea,fx}))}catch{}
    if(muted)clear();else if(!fx)stop();
    update();void init();water();
 }));
 update();
 document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clear();if(ctx)void ctx.suspend().catch(()=>{})}
    else if(enabled&&started)void init();
 });
 return {visible,play,stop,sync,arm:init,motion(v){quiet=!v;water()}};
}

window.createVictoriaHarbour=function(parent,opts={}){
 const panel=opts.audio||document.querySelector('[data-night-audio]');
 const sound=createNightSound(opts.data,panel,opts.info);
 if(panel){
   document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target))panel.open=false});
   document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open){panel.open=false;panel.querySelector('summary').focus()}});
   panel.addEventListener('toggle',()=>{if(panel.open)sound.arm()});
 }
 const reduced=window.matchMedia('(prefers-reduced-motion:reduce)');
 const buttonNames=['','渡輪 · 點亮金色船浪','望遠鏡 · 近看煙花','禮花筒 · 滿屏煙花','2027 · 一起倒數','星夜禮帽 · 星光','摩天輪 · 亮起彩燈','水晶球 · 16 秒環看維港夜景','服務鈴 · 取房卡','檯燈 · 切換暖光','左窗簾 · 拉開或拉上左半邊','紅帆船 · 點亮船帆','遊艇 · 藍色尾浪','行李箱 · 取房卡','右窗簾 · 拉開或拉上右半邊','床鋪 · 輕按被褥','金環 · 同時開合兩側窗簾','相框 · 放大維港夜景','左壁燈 · 開關','右壁燈 · 開關','繫船柱 · 讓渡輪靠岸'];
 const names=['','渡輪','望遠鏡','禮花筒','2027','星夜禮帽','摩天輪','水晶球','服務鈴','檯燈','窗簾','紅帆船','遊艇','行李箱','右窗簾','床鋪','窗頂金環','相框','左壁燈','右壁燈','繫船柱'];
 const base=opts.data;
 const make=(name,tag='canvas',p=parent)=>{
   const a=document.createElement(tag);a.className=name;p.append(a);return a;
 };
 const wrap=make('hk-view','div'),scene=make('hk-scene','canvas',wrap),local=make('hk-lens'),sky=make('hk-sky','canvas',document.body);
 const props=[15,20,1,11,12,6,4,3,2,13,7,8,9,10,14,16,17,18,19],targets=new Map();
 [scene,local,sky].forEach(el=>el.setAttribute('aria-hidden','true'));
 [wrap,local,sky].forEach(el=>el.hidden=true);
 let engine,loading,active=false,shown=false,motion=!reduced.matches,hot=0,begin=-1,elapsed=0,prev=0,last=-1,frame=0,refresh=true,lastScene=-5,rev=0;
 let hotel=false;
 let lock=null, stageW=0,stageH=0,group=0,changing=false,effect=0,queued=0,selected=0;
 const coords=k=>[engine.centre(k,0,lastScene,motion,group),engine.centre(k,1,lastScene,motion,group)];
 function schedule(force=false){
   if(force)refresh=true;
   if(!frame&&active&&engine&&!document.hidden)frame=requestAnimationFrame(draw);
 }
 function setHot(k,down){
   if(!engine)return;
   hot=k;engine.hot(k,down?1:0);
   opts.hover?.(k,buttonNames[k]);schedule(true);
 }
 function target(k){
   const el=make('hk-hit','button',wrap);
   el.type='button';el.title=buttonNames[k];el.setAttribute('aria-label',buttonNames[k]);el.dataset.harbour=String(k);
   el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')setHot(k,false)});
   el.addEventListener('pointerleave',()=>{if(hot===k)setHot(0,false)});
   el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))setHot(k,false)});
   el.addEventListener('blur',()=>{if(hot===k)setHot(0,false)});
   el.addEventListener('pointerdown',e=>{if(e.button===0){setHot(k,true);lock=k;el.setPointerCapture(e.pointerId)}});
   el.addEventListener('lostpointercapture',()=>{lock=null;setHot(el.matches(':hover')?k:0,false)});
   el.addEventListener('click',e=>{
     if(e.detail){const p=el.getBoundingClientRect();
       if(e.clientX<p.left-6||e.clientX>p.right+6||e.clientY<p.top-6||e.clientY>p.bottom+6)return;
     }
     const p=wrap.getBoundingClientRect();
     const u=e.detail?(e.clientX-p.left)/p.width:0,v=e.detail?(e.clientY-p.top)/p.height:0;
     // Small screens have generous targets. Resolve their overlap using
     // the same foreground/ship occlusion as the installed version.
     const sceneHit=e.detail&&hotel?engine.hit(u,v,lastScene,motion,group,Math.round(p.width)):0;
     const overlap=[1,7,11,12].includes(k)&&[1,7,11,12].includes(sceneHit);
     play(overlap?sceneHit:k,u,v);
   });
   targets.set(k,el);
 }
 props.forEach(target);
 function focusAt(k){
   const el=targets.get(k);
   if(!el||lock===k)return;
   if(!engine.available(k,lastScene,motion,group)){el.hidden=true;return}
   el.hidden=false;
   const [x,y]=coords(k);
   if(k===10||k===14){
     el.style.width=(200*engine.centre(k,2,lastScene,motion,group))+'%';
     el.style.height=(200*engine.centre(k,3,lastScene,motion,group))+'%';
   }
   el.style.left=(x*100)+'%';el.style.top=(y*100)+'%';
 }
 function atlasImage(n){
   const im=new Image();im.src=base?base.pieces[n]:'assets/hk-'+n+'.png?v=7.4.6';
   return im.decode().then(()=>im);
 }
 async function initialize(){
   if(!window.WebAssembly)throw Error('此瀏覽器無法播放維港，請改用新版瀏覽器。');
   const binary=base?Uint8Array.from(atob(base.module),c=>c.charCodeAt(0)):fetch('harbour.wasm?v=7.4.6').then(r=>{
      if(!r.ok)throw Error('維港下載中斷，請再試一次。');return r.arrayBuffer();
   });
   const [bytes,...imgs]=await Promise.all([binary,...Array.from({length:26},(_,i)=>atlasImage(i))]);
   const {instance:{exports:api}}=await WebAssembly.instantiate(bytes,{env:Math});
   const scratch=document.createElement('canvas'),ctx=scratch.getContext('2d',{willReadFrequently:true});
   imgs.forEach((im,k)=>{
     const w=im.naturalWidth,h=im.naturalHeight,ptr=api.upload(k,w,h);
     if(!ptr)throw Error('維港素材大小不符。');
     scratch.width=w;scratch.height=h;ctx.drawImage(im,0,0);
     const pixels=ctx.getImageData(0,0,w,h).data;
     const dest=new Uint8Array(api.memory.buffer,ptr,pixels.length);
     for(let i=0;i<pixels.length;i+=4){
        const a=pixels[i+3];dest[i+3]=a;
        dest[i]=Math.round(a*pixels[i+2]/255);dest[i+1]=Math.round(a*pixels[i+1]/255);dest[i+2]=Math.round(a*pixels[i]/255);
     }
   });
   scratch.width=scratch.height=1;engine=api;engine.setHotel(hotel);
 }
 function size(canvas,w,h){
   if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
 }
 function update(canvas,p,show=true){
   if(!p)throw Error('此視窗大小無法播放。');
   const w=canvas.width,h=canvas.height;
   const v=new Uint8ClampedArray(engine.memory.buffer,p,w*h*4);
   canvas.getContext('2d').putImageData(new ImageData(v,w,h),0,0);
   if(show)canvas.hidden=false;
 }
 function geometry(x,y,w){
   stageW=w;stageH=w*.64;
   for(const box of [wrap,local])Object.assign(box.style,{left:x+'px',top:y+'px',width:w+'px',height:stageH+'px'});
   const width=Math.max(120,Math.min(1100,Math.round(w*Math.min(2,window.devicePixelRatio||1))));
   size(scene,width,Math.round(width*.64));size(local,scene.width,scene.height);
 }
 function disposeSky(){
   if(!sky.hidden||sky.width>2){sky.hidden=true;size(sky,1,1)}
 }
 function updateEffect(k){
   if(k===3||k===7||k===17){
     local.hidden=true;
     const p=wrap.getBoundingClientRect();
     const a=Math.max(1,innerWidth),b=Math.max(1,innerHeight);
     const s=Math.min(devicePixelRatio||1,Math.sqrt((1920*1080)/(a*b)),4999/Math.max(a,b));
     const w=Math.max(1,Math.floor(s*a)),h=Math.max(1,Math.floor(s*b));
     size(sky,w,h);
     const x=(p.left+engine.muzzle(0,group)*p.width)*w/a,y=(p.top+engine.muzzle(1,group)*p.height)*h/b;
     update(sky,engine.effect(k,w,h,x,y,p.width*w/a,elapsed));
   }else{
     disposeSky();
     if(k){
       const w=local.width,h=local.height,[x,y,r]=opts.cap?.()||[.5,.51,.028];
       update(local,engine.effect(k,w,h,x*w,y*h,r*w,elapsed));
     }else local.hidden=true;
   }
 }
 function status(k){
   selected=k;opts.change?.(k,buttonNames[k]||'');
   if(k)parent.dataset.fx=names[k];else delete parent.dataset.fx;
 }
 function draw(now){
   frame=0;
   if(!active||!engine||document.hidden)return;
   if(prev)elapsed+=Math.min(.084,Math.max(0,(now-prev)/1000));
   prev=now;
   if(begin<0)begin=elapsed;
   if(queued){const k=queued;queued=0;play(k)}
   const progress=motion?Math.min(1,(elapsed-begin)/2.56):1;
   const flash=engine.age(3,elapsed),globe=engine.age(7,elapsed)>=0;
   sound.sync(flash,globe,engine.age(4,elapsed)>=0);
   const k=flash>=0?3:globe?7:engine.age(17,elapsed)>=0?17:engine.age(2,elapsed)>=0?2:engine.age(5,elapsed)>=0?5:0;
   const alive=engine.playing(elapsed);
   if(selected&&engine.age(selected,elapsed)<0)status(0);
   const need=refresh||progress<1||changing||alive||effect!==k||now-last>38;
   if(need){
     const dx=scene.width,dy=scene.height;
     if(refresh||progress<1||changing||now-last>38){
       update(scene,engine.scene(dx,dy,elapsed,progress,motion,group));
       lastScene=elapsed;last=now;
       if(progress>=1){
         if(changing||refresh){props.forEach(focusAt);wrap.classList.add('hk-open')}
         else [1,11,12].forEach(focusAt);
       }
     }
     if(k||effect||refresh)updateEffect(k);
     effect=k;refresh=false;
     const was=changing;
     changing=progress<1||!!alive;
     if(was&&!changing)refresh=true;
   }
   if(motion||changing||refresh)schedule();
 }
 function stop(){
    sound.stop();queued=0;engine?.reset();hot=0;effect=0;lock=null;status(0);
    local.hidden=true;disposeSky();schedule(true);
 }
 function play(k,x=0,y=0){
   if(!active||k<1||k>=buttonNames.length)return;
   if(!engine){queued=k;void sound.arm();return}
   if(begin<0||elapsed-begin<2.56){if(elapsed<2.57)elapsed=2.57;begin=elapsed-2.57;}
   engine.tap(k,elapsed,x,y);
   const l=!!engine.toggled(10),r=!!engine.toggled(14);
   opts.toggle?.(k,!!engine.toggled(9),l,r);
   sound.play(k,l,r,engine.age(k,elapsed)>=0);
   status(engine.age(k,elapsed)>=0?k:0);schedule(true);
 }
 function restart(){
   stop();elapsed=0;prev=0;begin=-1;last=-1;changing=true;
   wrap.classList.remove('hk-open');schedule(true);
 }
 function suspend(){
    sound.visible(false,hotel);active=false;prev=0;cancelAnimationFrame(frame);frame=0;
    stop();
 }
 function hide(){
    if(!shown)return;
    hotel=false;engine?.setHotel(0);parent.classList.remove('hotel-active');
    suspend();shown=false;delete parent.dataset.harbour;wrap.hidden=local.hidden=true;parent.classList.remove('hk-active');rev++;
 }
 function resume(){
   if(!shown||active||document.hidden)return;
   sound.visible(true,hotel);active=true;prev=0;refresh=true;schedule();
 }
 function place(x,y,w,duo=0,suite=false){
    if(w<=0){hide();return}
    const changed=hotel!==!!suite,entering=!shown||changed;shown=true;group=duo?1:0;geometry(x,y,w);
    if(changed){
      hotel=!!suite;sound.visible(true,hotel);engine?.setHotel(hotel);parent.classList.toggle('hotel-active',hotel);
      buttonNames[4]=hotel?'2027 房匙 · 倒數放煙花':'2027 · 一起倒數';
      buttonNames[5]='星夜禮帽 · 星光';
      for(const k of props){const el=targets.get(k);el.title=buttonNames[k];el.setAttribute('aria-label',buttonNames[k])}
    }
    parent.classList.add('hk-active');resume();
    if(entering){
      const keep=changed?elapsed:0;restart();elapsed=keep;begin=keep;
      const id=++rev;parent.dataset.harbour='loading';
      if(!loading)loading=initialize().catch(err=>{loading=null;throw err});
      loading.then(()=>{
        if(id!==rev||!shown)return;
        parent.dataset.harbour='ready';wrap.hidden=false;opts.ready?.();schedule(true);
      }).catch(err=>{
        if(id!==rev)return;
        hide();parent.dataset.harbour='error';opts.error?.(err);
      });
    }
    schedule(true);
 }
 function setMotion(v){
   motion=!!v;sound.motion(motion);if(!motion){stop();elapsed=Math.max(2.57,elapsed);begin=elapsed-2.57}prev=0;schedule(true);
 }
 reduced.addEventListener('change',()=>setMotion(!reduced.matches));
 document.addEventListener('keydown',e=>{if(active&&e.key==='Escape')stop()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){prev=0;cancelAnimationFrame(frame);frame=0}else schedule(true)});
 window.addEventListener('resize',()=>schedule(true));
 return {arm:sound.arm,place,hide,suspend,resume,play,stop,restart,setMotion,highlight:k=>setHot(k,false)};
};
