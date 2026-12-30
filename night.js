'use strict';
(()=>{
 const $=id=>document.getElementById(id),all=selector=>Array.from(document.querySelectorAll(selector));
 const offline=window.victoriaOffline, pier=$('pier'), msg=$('status'), actions=all('[data-event]'),pets=all('[data-pet]');
 const names=['多多','墨墨','雪球','柯基'],caps=[[101,53,24],[101,53,24],[101,50,24],[101,53,24],[112,67,24],[111,67,24],[108,58,24],[108,58,24],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]];
 const replies=['','渡輪劃過維港，留下一道金色尾浪。','拉近鏡頭，在小小的港灣看煙花。','煙花從右岸的禮花筒升起。','燈牌逐個跳起，三秒後看煙花拼出祝福。','帽沿藏著一圈小星光。','摩天輪亮起彩燈，座艙穩穩朝下。','隨著琴聲，用 16 秒環看維港兩岸的船影與射燈。','叮！你的跨年房卡到了。','切換床邊的暖光。','拉動左半邊窗簾。','紅帆映出一道金紅色的水紋。','遊艇後面亮起藍色尾浪。','行李箱為你送來房卡。','拉動右半邊窗簾。','軟綿綿的被子彈起幾片羽絨。','兩側窗簾一起移動。','窗外的維港，原來也藏在相框裡。','切換左邊壁燈。','切換右邊壁燈。','渡輪正往岸邊來，停一會再開走。'];
 const pref=matchMedia('(prefers-reduced-motion: reduce)');
 const startMessage='點繫船柱讓渡輪靠岸，或點燈牌一起倒數。';
 let suite=false,lightOff=false,closed=false;
 const tile=i=>(suite?8:0)+i*2;
 let pet=0,active=0,blinkTimer=0,moving=!pref.matches,rev=0,live=false,face=0,fail=false,home=startMessage;
 let seed=27;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const dust=document.querySelector('.stardust');
 for(let i=0;i<120;i++){
   const p=document.createElement('i'),r=rand()>.90?2:1;
   p.style.cssText='left:'+rand()*100+'%;top:'+rand()*100+'%;width:'+r+'px;height:'+r+'px;opacity:'+(.1+rand()*.6);
   dust.append(p);
 }
 function portrait(n){return offline?offline.pets[n]:'assets/hk-pet-'+n+'.png?v=7.4.6'}
 function pose(n){
    face=n;const a=caps[n];
    const visitor=$('visitor');visitor.src=portrait(n);visitor.alt=(suite?'':'戴星夜禮帽的')+names[pet];
    Object.assign($('hat').style,{left:a[0]/2.4+'%',top:a[1]/2.4+'%',width:a[2]/1.2+'%'});
 }
 function blink(){
    clearTimeout(blinkTimer);
    if(!moving||document.hidden||!live){if(live)pose(tile(pet));return}
    blinkTimer=setTimeout(()=>{
      pose(tile(pet)+1);blinkTimer=setTimeout(()=>{pose(tile(pet));blink()},145);
    },2450+rand()*2700);
 }
 async function select(i){
   const id=++rev;
   try{
     await Promise.all([tile(i),tile(i)+1].map(n=>{const p=new Image();p.src=portrait(n);return p.decode()}));
     if(id!==rev)return;
     pet=i;$('pal').textContent=names[i];pose(tile(i));blink();
     pets.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
   }catch{if(id===rev)msg.textContent='夥伴載入失敗，請重新整理。'}
 }
 function change(k){
   active=k;
   msg.textContent=k?(suite&&k===4?'房匙上的數字依次彈起，三秒後窗外的浮台放煙花。':replies[k]):home;
   document.querySelector('.buttons [data-event="7"] span').textContent=k===7?'放下水晶球':'捧起水晶球';
   document.querySelector('.buttons [data-event="4"] span').textContent=k===4&&suite?'收起煙花':'房匙倒數';
   for(const btn of actions)btn.setAttribute('aria-pressed',String(+btn.dataset.event===k));
   $('halt').hidden=!k;
   document.querySelector('.buttons [data-event="3"] span').textContent=k===3?'收起煙花':'放滿屏煙花';
   document.querySelector('.buttons [data-event="2"] span').textContent=k===2?'收起鏡頭':'望遠鏡';
 }
 function hover(k,label){if(!active)msg.textContent=k?label:home}
 function toggle(k,dim,left,right){
   lightOff=dim;closed=left||right;
   document.querySelector('[data-event="9"]').textContent=lightOff?'開燈':'關燈';
   document.querySelector('[data-event="16"]').textContent=closed?'拉開窗簾':'拉上窗簾';
 }
 const view=window.createVictoriaHarbour(pier,{data:offline,hover,change,toggle,info:m=>msg.textContent=m,
   cap(){const a=caps[face];return [.5+(a[0]-120)/652.8,(suite?.754:.825)+(a[1]-200)/(652.8*.64),a[2]/652.8]},
   ready(){live=true;$('loading').hidden=true;blink()},
   error(){fail=true;$('loading').textContent='未能載入夜景';msg.textContent='請重新整理，或改用支援 WebAssembly 的新版瀏覽器。'}
 });
 function layout(){view.place(0,0,pier.getBoundingClientRect().width,0,suite)}
 function chooseScene(hotel){
   suite=hotel;document.body.classList.toggle('indoor',suite);
   clearTimeout(blinkTimer);live=false;
   all('[data-place]').forEach(el=>el.hidden=(el.dataset.place==='suite')!==suite);
   all('[data-room]').forEach(el=>el.setAttribute('aria-pressed',String((el.dataset.room==='suite')===suite)));
   $('place').textContent=suite?'海景酒店':'維港零點';
   $('arrival').textContent=suite?'在維港的轉角套房，和':'在維多利亞港，和';
   $('invite').textContent=suite?'點地板前端的房匙，讓窗外升起煙花。':'點一點岸邊的道具，讓煙花升上夜空。';
   $('hat').hidden=suite;
   pier.setAttribute('aria-label',suite?'海景酒店，點選景物播放動畫':'維港岸邊，點選景物播放動畫');
   pets.forEach((b,i)=>b.querySelector('img').src=portrait(tile(i)));
   toggle(0,false,false);home=moving?(suite?'左右窗簾可以各自拉動。點窗頂金環，兩邊一起開合。':startMessage):'背景動態已暫停，仍可點選單次特效。';
   layout();select(pet);msg.textContent=home;
 }
 all('[data-room]').forEach(btn=>btn.onclick=()=>{
   const target=btn.dataset.room==='suite';
   if(target===suite)return;
   chooseScene(target);void view.arm();
   if(location.protocol!=='file:')history.replaceState(null,'',location.pathname+location.search+(suite?'#hotel':''));
 });
 pets.forEach((b,i)=>{
   b.title=names[i];b.querySelector('img').src=portrait(i*2);b.onclick=()=>{void view.arm();select(i)};
 });
 for(const b of actions){
   const k=+b.dataset.event;
   b.onclick=()=>{if(!fail)view.play(k)};
   b.addEventListener('pointerenter',()=>view.highlight(k));b.addEventListener('pointerleave',()=>view.highlight(0));
 }
 function motion(v){
   moving=v;view.setMotion(moving);blink();
   const button=$('motion');
   button.querySelector('use').setAttribute('href',moving?'#pause':'#play');
   button.querySelector('span').textContent=moving?'暫停動態':'播放動態';
   button.title=moving?'暫停背景動態':'播放背景動態';button.setAttribute('aria-label',button.title);
   home=moving?(suite?'左右窗簾可以各自拉動。點窗頂金環，兩邊一起開合。':startMessage):'背景動態已暫停，仍可點選單次特效。';$('again').disabled=!moving;
   $('again').title=moving?'重播每件道具的進場動畫':'先開啟背景動態，即可重播進場';
   if(!active)msg.textContent=home;
 }
 $('motion').onclick=()=>motion(!moving);
 pref.addEventListener('change',()=>motion(!pref.matches));
 $('halt').onclick=()=>view.stop();
 $('again').onclick=()=>view.restart();
 const ex=$('expandView');
 if(!document.fullscreenEnabled)ex.hidden=true;
 ex.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{msg.textContent='瀏覽器目前不允許全螢幕顯示。'}};
 document.addEventListener('fullscreenchange',()=>{
   const full=!!document.fullscreenElement;
   ex.title=full?'退出全螢幕':'進入全螢幕';ex.setAttribute('aria-label',ex.title);ex.querySelector('use').setAttribute('href',full?'#shrink':'#expand');
 });
 document.addEventListener('visibilitychange',blink);
 window.addEventListener('pagehide',()=>view.suspend());
 window.addEventListener('pageshow',()=>view.resume());
 new ResizeObserver(layout).observe(pier);
 chooseScene(location.hash==="#hotel");motion(moving);
})();
