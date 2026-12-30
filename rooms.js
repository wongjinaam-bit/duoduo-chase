'use strict';
// Each layer is one whole prop or architectural part from the Windows stage.
// Stop the ambient loop while the preview is off screen.
window.createDodoRoom=function(canvas,preload,reduce){
 const g=canvas.getContext('2d'), W=624,H=416;
 const names=['hearth','study','kitchen'],mix=t=>Math.min(1,Math.max(0,t));
 const soft=t=>mix(t)*mix(t)*(3-2*mix(t)),f=x=>x-Math.floor(x);
 canvas.width=W;canvas.height=H;
 let name='',items=null,start=0,last=-100,raf=0,rev=0,awake=false;
 function glow(x,y,r,color,a){
   g.globalAlpha=mix(a);const grad=g.createRadialGradient(x,y,0,x,y,r);
   grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
   g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);g.globalAlpha=1;
 }
 function speck(x,y,r,color,a){
   g.globalAlpha=mix(a);g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.globalAlpha=1;
 }
 function shimmer(t){
   if(name==='hearth'){
     g.save();g.beginPath();g.arc(312,157,53,0,2*Math.PI);g.clip();
     for(let i=0;i<32;i++){
       const y=104+f(.72*i+t*(.13+.03*(i%4)))*105,x=256+f(i*.617+.08*Math.sin(t*1.2+i))*110;
       if(Math.abs(x-312)>4&&Math.abs(y-157)>4)speck(x,y,1.05+i%3*.56,'#ebfaff',.87);
     }
     g.restore();
     [[119,139],[102,175],[140,198],[120,224],[79,208],[95,229],[119,254],[165,248],[149,265],[312,19],[211,105],[161,127],[421,114],[470,131],[515,142],[559,306]].forEach(([x,y],i)=>{
       const a=.58+.42*Math.sin(i*1.89+t*3);
       glow(x,y,13+6*a,'#ffaf28',a);speck(x,y,2.1,'#fff4c4',.74+.24*a);
     });
     glow(500,259,77,'#ff870e',.47+.23*Math.sin(t*8.9));
     for(let j=0;j<9;j++){
       const u=f(j*.38+t*.69);glow(479+5*j+4*Math.sin(t*6+j),270-45*u,10-6*u,'#fff497',Math.sin(u*Math.PI));
     }
   }else{
     const kitchen=name==='kitchen',x=kitchen?191:433;
     glow(x,135,112,'#ffdb79',.19+.08*Math.sin(t));
     for(let i=0;i<18;i++){
       const v=f(.71*i+t*(.09+.009*(i%4)));
       speck(x-52+109*f(i*.317+.056*Math.sin(t*1.4+i)),91+119*v,1.3+i%3*.47,kitchen?'#ffdd6e':'#ffad46',.93*Math.sin(Math.PI*v));
     }
     if(kitchen){
       for(let i=0;i<3;i++){
         const p=f(t*.38+i*.33);g.lineWidth=2.6+3.5*p;g.lineCap='round';g.strokeStyle='rgba(255,254,236,'+(.6*(1-p))+')';
         g.beginPath();
         for(let j=0;j<13;j++){const u=p+j*.012;g.lineTo(514-19*u+6*Math.sin(u*15-t*2),172-81*u)}
         g.stroke();
       }
       glow(248,82,80,'#ffdd72',.27+.10*Math.cos(1.9*t));
       glow(530,262,44,'#ffab1d',.32+.18*Math.cos(2.4*t));
     }else{
       glow(83,177,64,'#ffc740',.42+.17*Math.sin(2.1*t));
       g.strokeStyle='#573728';g.lineWidth=1.75;g.beginPath();
       g.moveTo(180,142);g.lineTo(180+8*Math.sin(t),142-8*Math.cos(t));g.stroke();
       glow(507,135,54,'#ffbd48',.26+.08*Math.sin(t));
     }
   }
 }
 function loop(now){
   if(!awake||!items||!name||document.hidden)return;
   if(!start)start=now;
   const t=(now-start)/1000,u=reduce.matches?1:mix(t/2.56);
   if(now-last>=(u<1?24:78)||reduce.matches){
     last=now;g.clearRect(0,0,W,H);
     const arr=window.DuoHouses[names.indexOf(name)];
     arr.forEach(([x,y,w,h,delay,dx,dy,support],i)=>{
       const p=mix((u-delay)/(i?.242:.285));if(!p)return;
       const travel=soft(p/.86),spring=Math.sin(Math.PI*mix((p-.67)/.33));
       const scale=(i?.72:.82)+(i?.28:.18)*travel+(i>2?.032*spring:.007*spring);
       const ww=Math.round(w*scale),hh=Math.round(h*scale);
       const l=Math.max(0,Math.min(W-ww,Math.round(x+w/2-ww/2+dx*(1-travel)*W)));
       const top=Math.max(0,Math.min(H-hh,Math.round(y+h-hh+dy*(1-travel)*H-(i?43:0)*Math.sin(travel*Math.PI))));
       g.save();g.globalAlpha=soft(p/.41);
       if(support===1&&w<225){g.shadowBlur=8;g.shadowOffsetY=5;g.shadowColor='#411b0c70'}
       if(support===2){g.shadowBlur=5;g.shadowOffsetX=4;g.shadowOffsetY=7;g.shadowColor='#38170073'}
       g.drawImage(items[i],l,top,ww,hh);g.restore();
       if(p>.71&&p<1)glow(l+ww*.77,top+hh*.2,13,'#ffecb3',Math.sin(Math.PI*(p-.71)/.29));
     });
     if(u>=1){shimmer(t);
         g.save();g.scale(1,.18);glow(312,327/.18,80,'#2e1106',.47);g.restore();
       }
   }
   if(!reduce.matches)raf=requestAnimationFrame(loop);
 }
 function suspend(){awake=false;cancelAnimationFrame(raf);if(!items){rev++;name=''}}
 function place(theme,left,top,width){
   if(!names.includes(theme)){suspend();canvas.hidden=true;name='';items=null;rev++;return}
   Object.assign(canvas.style,{left:left+'px',top:top+'px',width:width+'px',height:width/1.5+'px'});
   if(name===theme){if(!awake&&items){awake=true;raf=requestAnimationFrame(loop)}return}
   suspend();canvas.hidden=true;items=null;name=theme;start=0;last=-100;const key=++rev;
   Promise.all(Array.from({length:window.DuoHouses[names.indexOf(theme)].length},(_,i)=>preload('assets/prop-'+theme+'-'+i+'.png'))).then(imgs=>{
     if(rev!==key||name!==theme)return;
     items=imgs;canvas.hidden=false;awake=true;raf=requestAnimationFrame(loop);
   }).catch(()=>{if(key===rev){name='';canvas.hidden=true}});
 }
 reduce.addEventListener('change',()=>{if(awake){cancelAnimationFrame(raf);last=-100;raf=requestAnimationFrame(loop)}});
 return {place,suspend};
};
