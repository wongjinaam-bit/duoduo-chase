(()=>{
'use strict';
const root=document.getElementById('workshop');
if(!root||root.dataset.ready)return;
root.dataset.ready='1';
const live=root.dataset.server==='same', server=live?'':root.dataset.server;
const website=live?'https://wongjinaam-bit.github.io/duoduo-chase/':'./', assets=live?'/assets/':'assets/';
const icon=(name)=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+({
paw:'M7 17q5-10 10 0q2 5-3 4l-2-1-2 1q-5 1-3-4M5 8q-4 1-1 5q4 2 3-2ZM10 3q-4 0-2 5q4 3 4-2ZM16 3q-4 0-3 5q4 2 5-2ZM20 8q-4 2-2 5q4 2 4-3Z',
audio:'M11 4 5 9H2v6h3l6 5zM15 9c2 2 2 4 0 6m3-9q6 6 0 12',
save:'M12 3v12m-6-6 6 6 6-6M3 15v4q0 2 2 2h14q2 0 2-2v-4',
star:'M9 3q1 9 8 10-7 0-8 9-1-9-8-9 7-1 8-10ZM19 2v7M15.5 5.5h7',
check:'M4 13l5 5L21 6',upload:'M12 16V4m-6 6 6-6 6 6M3 16v3q0 2 2 2h14q2 0 2-2v-3'
})[name]+'"/></svg>';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const file=id=>assets+id+'.png';
const names=['多多','墨墨','雪球','柯基'],species=['duo','ink','bun','dog'];
const targets=['原指標','小老鼠','紅點','腳印','自訂','雷射筆','毛線球','飛盤'];
const hats=['原樣','聖誕帽','派對帽','皇冠','蝴蝶結'],hatArt=['','santa','party','crown','bow'];
const traits=['活潑','黏人','慵懶','高冷'],voices=['貓咪','兔子','柯基'],sounds=['meow','bunny','dog'];
const gestures=['左鍵','右鍵','輕晃','大力晃','載入中','滾輪'],responses=['預設','揮爪','歪頭','翻滾','撒嬌','趴睡','跳起'];
const poses=[0,1,2,3,8,9,10,11,34,36,40,42,37,45,51,55];
const steps=['選主角','追什麼','動作和聲音','帶回桌面'];
let pet=0,step=0,who=names[0],nature=0,hat=0,cursor=1,voice=0,bindings=[0,0,0,0,0,0],motion=0,style='original';
let mode='preset',customGoal=false,customAct=false,trigger=0,playing=false,available=false,invite=false,submitting=false;
let custom=[],targetFrame=null,extra=[],reference=null,artRef=null,animation,promptText={pet:'',target:'',move:''};
let named=false,raw={},notice='',audio=new Audio(),finished=false;
{
 const picked=Number(new URLSearchParams(location.search).get('pet'));
 if(Number.isInteger(picked)&&picked>0&&picked<4){pet=picked;who=names[pet];voice=Math.max(0,pet-1)}
}
root.innerHTML=`
<header><nav><a class="brand" href="${website}"><img width="39" height="48" alt="" src="${file('duo-34')}">多多追鼠</a>
<div><a href="${website}">回官網</a><a class="get" href="${website}Duoduo.exe" download>${icon('save')} Windows 版</a></div></nav></header>
<div class="title"><div><h1>寵物工坊</h1><p>一點小巧思，讓桌面上的牠只屬於你。</p></div><button id="again">重新開始</button></div>
<div class="workspace">
 <aside aria-label="寵物預覽">
  <div class="bar"><b>即時預覽</b><button id="sound" aria-label="試聽叫聲" title="試聽叫聲">${icon('audio')}</button></div>
  <div class="plaza" id="plaza" role="button" tabindex="0" aria-label="左鍵或右鍵試看寵物反應">
   <span class="twinkle">✦</span><span class="twinkle small">✦</span>
   <div class="stand" id="stand"><img id="pet" alt="寵物"><img id="hat" alt="" hidden></div>
   <img id="prey" alt="追逐目標"><span id="caption" class="foot" role="status">輕點角色試試</span>
  </div>
  <div class="summary"><div><h2 id="nickname"></h2><span id="traits"></span></div>
  <button id="play">試播走路</button></div>
  <div id="try" class="try"></div>
 </aside>
 <section class="editor">
  <div id="steps" class="stepper"></div>
  <div id="form"></div>
  <div id="notice" role="status" aria-live="polite"></div>
  <div class="bottom"><button id="previous" class="plain">上一步</button><button class="solid" id="next"></button></div>
 </section>
</div>
<footer>作品在瀏覽器內打包。只有確認使用 AI 時，才會送出當步描述與相關圖片。<a href="${website}#faq">常見問題</a></footer>`;
let outfitText='',outfitOpen=false,quotaPerDay=0,latestCost='';
function outfitForm(){
 return '<details id="quick" '+(outfitOpen?'open':'')+'><summary>'+icon('star')+'一句話搭配 <span>本機免費</span></summary>'+
 '<p class="micro">從四隻內建寵物和現成選項找關鍵字，不會上傳文字或生成圖片。</p>'+
 '<div class="quickline"><input id="outfit" maxlength="120" aria-label="描述想要的搭配" value="'+esc(outfitText)+'" placeholder="戴皇冠的黏人柯基，追毛線球，右鍵翻滾"><button id="apply">套用</button></div>'+
 '<button id="sample">試試範例</button><span id="outfit-note" role="status"></span></details>';
}
function dressByWords(){
 const t=outfitText.trim().toLowerCase();
 if(!t){$('outfit-note').textContent='先輸入幾個特徵，或點「試試範例」。';return}
 let matched=[];
 const set=(pats,each)=>{const i=pats.findIndex(p=>p&&p.test(t));if(i!==-1)each(i)};
 set([/多多|橘貓|橘猫|虎斑/,/墨墨|黑白|黑貓|黑猫|奶牛貓|奶牛猫/,/雪球|兔|bunny|rabbit/,/柯基|狗|corgi|dog/],i=>{
  if(pet!==i){pet=i;voice=Math.max(0,i-1);if(!named)who=names[i];extra=[];customAct=false;delete raw.move}
  matched.push(names[i]);
 });
 set([/活潑|活泼|好動|好动/,/黏|粘|跟屁/,/懶|懒|愛睡|爱睡/,/高冷|冷淡/],i=>{nature=i;matched.push(traits[i])});
 set([/不戴|原樣|原样|素顏|素颜/,/聖誕|圣诞/,/派對|派对|生日/,/皇冠|王冠|公主/,/蝴蝶|領結|领结/],i=>{hat=i;matched.push(hats[i])});
 set([/原指標|原指针|原指針/,/老鼠|小鼠/,/紅點|红点/,/腳印|脚印|爪印/,null,/雷射|激光/,/毛線|毛线|線球|线球/,/飛盤|飞盘/],i=>{cursor=i;customGoal=false;matched.push(targets[i])});
 const tricks=[/預設|默认|默認/,/揮爪|挥爪|抬爪|拍爪/,/歪頭|歪头/,/翻滾|翻滚|打滾|打滚/,/撒嬌|撒娇/,/睡|趴/,/跳/];
 for(const part of t.split(/[，,。；、;\n]|(?:然後|然后)/)){
  const key=[/左鍵|左键|左擊|左击/,/右鍵|右键|右擊|右击/,/輕晃|轻晃|輕搖|轻摇/,/大力|猛晃|重晃/,/載入|加载|等待/,/滾輪|滚轮/].findIndex(r=>r.test(part));
  const act=tricks.findIndex(r=>r.test(part));
  if(key<0||act<0)continue;
  bindings[key]=act;if(trigger===key)customAct=false;matched.push(gestures[key]+responses[act]);
 }
 outfitOpen=true;
 if(!matched.length){$('outfit-note').textContent='還沒找到對應的選項。試試「慵懶的雪球，戴派對帽，追飛盤」。';return}
 finished=false;render();$('outfit-note').textContent='已搭配 '+matched.join('、')+'。';if(bindings[1])tryMove(1);
}
const path=i=>custom.length?custom[i].src:file(species[pet]+'-'+poses[i]);
function choice(id,label,selected,img='',cls=''){
 return '<button type="button" class="pick '+cls+'" data-pick="'+id+'" aria-pressed="'+selected+'">'+(img?'<img draggable="false" alt="" src="'+img+'">':'')+esc(label)+'</button>';
}
function group(title,items,cls=''){return '<div class="field"><h3>'+title+'</h3><div class="choices '+cls+'">'+items.join('')+'</div></div>'}
function drawFrame(i=8,src){
 const image=$('pet'),next=src||path(i);if(image.getAttribute('src')!==next)image.src=next;image.alt=who;
 $('stand').className='stand '+(i<8?'side':'')+([10,14,15].includes(i)?' low':'');
 const decoration=$('hat');decoration.hidden=hat===0||i===14||i===15;
 if(hat){decoration.src=file(hatArt[hat]);decoration.className=hat===4?'collar':''}
}
function update(){
 const goal=customGoal?'自訂':targets[cursor];
 if(!playing)$('caption').textContent=mode!=='preset'&&!custom.length?'示意角色 · 尚未載入動作圖':customGoal&&!targetFrame?'尚未選好自訂目標':'輕點角色試試';
 $('nickname').textContent=who.trim()||'小夥伴';
 $('traits').textContent=traits[nature]+'　·　'+goal+'　·　'+hats[hat];
 const mouse=$('prey');mouse.hidden=false;mouse.className='';
 if(customGoal&&targetFrame)mouse.src=targetFrame.src;
 else if([1,5,6,7].includes(cursor))mouse.src=file(['','mouse-0','','','','laser','yarn','disc'][cursor]);
 else if(cursor===3)mouse.src=assets+'paw.svg',mouse.className='paw';
 else if(cursor===2)mouse.src=file('laser'),mouse.className='dot';
 else mouse.hidden=true;
 document.querySelectorAll('#steps button').forEach((el,i)=>{el.className=i===step?'current':i<step?'complete':'';el.disabled=i>step||submitting});
 if(!playing)drawFrame();
}
let playbackToken=0,walking=false;
const loadedFrames=new Map();
function stop(){
 playbackToken++;clearTimeout(animation);playing=walking=false;
 $('play').textContent='試播走路';$('plaza').classList.remove('waiting','cute','fall','buffering');
 $('stand').getAnimations().forEach(a=>a.cancel());update();
}
function warm(src){
 if(src.startsWith('data:'))return sourceImage(src);
 if(loadedFrames.has(src))return loadedFrames.get(src);
 if(loadedFrames.size>=36)loadedFrames.delete(loadedFrames.keys().next().value);
 const ready=sourceImage(src).then(async img=>{if(img.decode)await img.decode();return img}).catch(err=>{loadedFrames.delete(src);throw err});
 loadedFrames.set(src,ready);return ready;
}
// A new preview cancels any old timer and invalidates its pending image loads.
async function animate(frames,rate=125,forever=false,jump=false){
 stop();playing=true;
 const token=playbackToken;
 const list=frames.map(i=>typeof i==='number'?{id:i,src:path(i)}:{id:i.id??8,src:i.src});
 const chaseMouse=forever&&!customGoal&&cursor===1;
 const mice=chaseMouse?Array.from({length:6},(_,i)=>file('mouse-'+i)):[];
 walking=forever;
 if(forever){$('play').textContent='停止試播';$('caption').textContent='慢走 · 奔跑'}
 const mark=setTimeout(()=>{if(token===playbackToken)$('plaza').classList.add('buffering')},180);
 try{
  await Promise.all([...new Set([...list.map(i=>i.src),...mice])].map(warm));
 }catch{
  if(token===playbackToken){stop();$('caption').textContent='這組圖片尚未載好，請再試一次。'}
  return;
 }finally{clearTimeout(mark)}
 if(token!==playbackToken)return;
 $('plaza').classList.remove('buffering');
 let index=0;
 function frame(){
  if(token!==playbackToken)return;
  const obj=list[index%list.length];drawFrame(obj.id,obj.src);
  if(chaseMouse)$('prey').src=mice[index%6];
  index++;
  const delay=forever?(obj.id<4?112:74):rate;
  animation=setTimeout(!forever&&index>=list.length?stop:frame,delay);
 }
 frame();
 if(jump&&!matchMedia('(prefers-reduced-motion:reduce)').matches)$('stand').animate([{translate:'0 0'},{translate:'0 -24px'},{translate:'0 0'}],{duration:530});
}
function testWalk(){
 if(walking)return stop();
 if(custom.length)return animate([0,1,2,3,0,1,2,3,4,5,6,7,4,5,6,7],120,true);
 const order=[0,1,2,3,4,7,5,6,8,15,9,10,11,12,13,14];
 return animate(order.map(i=>({id:i<8?i%4:4+i%4,src:file(species[pet]+'-'+i)})),120,true);
}
function tryMove(slot){
 if(customAct&&extra.length&&slot===trigger){animate(extra,220);$('caption').textContent=gestures[slot]+' · 自訂動作';return}
 const kind=bindings[slot], caption=kind?responses[kind]:['眨眼抬爪','好奇歪頭','左右張望','暈倒','陪你等','翻滾'][slot];
 const rawFrame=id=>({src:file(species[pet]+'-'+id)});
 const standard=[[8,9,9,8],[8,12,12,12,8],[8,12,8,12,8],[8,13,14,15,15,15,8],[8,8,8,8,8,8,8],[13,14,14,9,8]];
 const full=[[34,36,36,34],[34,37,37,37,34],[34,47,37,47,34],[34,53,54,55,56,55,55,34],[34,34,34,34,34,34,34],[49,50,51,52,34]];
 const special=[[],[8,9,11,11,8],[8,12,12,12,8],standard[5],[8,9,12,9,8],[9,10,10,10,8],[8,13,13,8]];
 const actions=kind?(kind===3&&!custom.length?full[5].map(rawFrame):special[kind]):custom.length?standard[slot]:full[slot].map(rawFrame);
 animate(actions,kind===3||!kind&&slot===5?115:150,false,kind===6);
 $('caption').textContent=gestures[slot]+' · '+caption;
 if(!kind&&slot===4)$('plaza').classList.add('waiting');
 if(kind===4)$('plaza').classList.add('cute');
 if(kind===3||!kind&&[3,5].includes(slot))$('plaza').classList.add('fall');
}
function say(text,fail=false){$('notice').className=fail?'error':'';$('notice').textContent=text;}
function options(labels,value){return labels.map((x,i)=>'<option value="'+i+'" '+(i===value?'selected':'')+'>'+esc(x)+'</option>').join('')}
function upload(kind,caption,photo=false){
 return '<label class="file">'+icon('upload')+caption+'<input type="file" accept="'+(photo?'image/jpeg,image/png':'image/png')+'" data-upload="'+kind+'"></label>';
}
function aiForm(kind){
 const title={pet:'想養一隻什麼樣的寵物？',target:'想讓牠追什麼？',move:'想換成什麼動作？'}[kind];
 const example={pet:'例如，繫著綠色領巾，耳朵一大一小的赤狐',target:'例如，拖著一小段線的草莓色毛線球',move:'例如，抬起右爪，向我揮兩下'}[kind];
 const note=!available?'<p class="caution">AI 生圖尚未開放。可以先用內建角色，或匯入透明 PNG。</p>':'<p class="micro">由開發者提供生成額度，不需要你的 API 金鑰。每次生成一張，每日每人最多 '+quotaPerDay+' 張。</p>';
 return `<div class="draw"><label for="wish">${title}</label>
  <textarea id="wish" rows="3" maxlength="240" placeholder="${example}">${esc(promptText[kind])}</textarea>
  ${kind==='pet'?'<div class="row">'+upload('photo',reference?'換一張照片':'加參考照片',true)+(reference?'<img class="ref" alt="已選參考照片" src="'+reference+'"><button data-clear="reference">移除</button>':'')+'</div><div class="choices"><button class="pick" data-pick="style:original" aria-pressed="'+(style==='original')+'">繪本</button><button class="pick" data-pick="style:sticker" aria-pressed="'+(style==='sticker')+'">貼紙</button><button class="pick" data-pick="style:pixel" aria-pressed="'+(style==='pixel')+'">像素</button></div>':''}
  ${invite?'<label>邀請碼<input type="password" id="invite" autocomplete="off" maxlength="128"></label>':''}
  ${note}<button id="generate" class="solid" data-kind="${kind}" ${available?'':'disabled'}>${icon('star')} ${raw[kind]?'重新生成':'生成圖片'}</button></div>`;
}
const sequenceLabels=['散步 1','散步 2','散步 3','散步 4','奔跑 1','奔跑 2','奔跑 3','奔跑 4','坐下','眨眼','趴睡','抬爪','歪頭','伸爪','翻滾','暈倒'];
function viewTiles(kind){
 const list=kind==='pet'?custom:kind==='move'?extra:[];
 if(!list.length)return '';
 const caption=i=>kind==='pet'?sequenceLabels[i]:'動作 '+(i+1);
 return '<details class="atlas"><summary>逐格檢查 · '+list.length+' 格</summary><p class="micro">點一格放大，確認四肢完整、角色一致。此處只顯示原始動作，不加裝扮。</p>'+
  '<figure><img id="cell" src="'+list[0].src+'" alt="'+caption(0)+'"><figcaption id="cellName">'+caption(0)+'</figcaption></figure>'+
  '<div class="cells">'+list.map((item,i)=>'<button data-cell="'+i+'" data-list="'+kind+'" aria-pressed="'+(i===0)+'"><img alt="" src="'+item.src+'">'+caption(i)+'</button>').join('')+'</div></details>';
}
function imageResult(kind){
 const valid=kind==='pet'?custom.length:kind==='target'?targetFrame:extra.length;
 if(!raw[kind])return '';
 return '<div class="result"><img alt="目前動作圖" src="'+raw[kind]+'"><div><strong>'+(valid?'圖片已就緒':'請檢查透明背景和格子')+'</strong><a download="Duoduo-'+kind+'.png" href="'+raw[kind]+'">儲存原圖</a></div><button data-clear="'+kind+'">移除</button></div>'+viewTiles(kind);
}
function illustration(){
 if(raw.pet)return '';
 return '<button class="sample-pack" id="scarf"><span class="sample-image" aria-hidden="true"></span><span>試用綠圍巾多多<small>現成的 16 格範例，免費試播與下載</small></span><span>↗</span></button>';
}
async function scarf(){
 if(submitting||step||raw.pet)return;
 submitting=true;stop();root.setAttribute('aria-busy','true');
 const controls=[...root.querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled);
 controls.forEach(el=>el.disabled=true);
 $('caption').textContent='正在載入綠圍巾多多…';
 let error='';
 try{
  const r=await fetch(file('scarf-atlas'),{signal:AbortSignal.timeout(23000)});
  if(!r.ok)throw Error('圖片暫時載入失敗');
  const blob=await r.blob();
  await openPicture('pet',new File([blob],'scarf-atlas.png',{type:'image/png'}));
  mode='png';who='綠圍巾多多';named=false;pet=voice=hat=0;nature=1;
  extra=[];customAct=false;finished=false;reference=null;
 }catch{
  delete raw.pet;custom=[];artRef=null;
  error='範例下載失敗，請檢查連線或自行匯入 PNG。';
 }finally{
  controls.forEach(el=>el.disabled=false);submitting=false;root.removeAttribute('aria-busy');
  render();
  if(error){say(error,true);$('caption').textContent='範例下載失敗，請再試一次';}
  else $('caption').textContent='已載入範例 · 點「試播走路」看看';
 }
}
function first(){
 return `<h2>今天想帶誰回家？</h2>
  ${group('選擇來源',[choice('mode:preset','內建寵物',mode==='preset'),choice('mode:ai','AI 創作',mode==='ai'),choice('mode:png','匯入圖片',mode==='png')])}
  ${mode==='preset'?group('四位小夥伴',names.map((v,i)=>choice('pet:'+i,v,pet===i,file(species[i]+'-34'))),'portraits')+outfitForm():mode==='ai'?aiForm('pet')+imageResult('pet')+illustration():
  '<p class="tip">請選 4 × 4 透明 PNG 動作圖。第一排散步、第二排奔跑、第三排坐下／眨眼／趴睡／抬爪、第四排歪頭／伸爪／翻滾／暈倒。</p>'+upload('pet','匯入 16 格動作圖')+imageResult('pet')+illustration()}
  <label class="field" for="name">名字<input id="name" maxlength="5" autocomplete="off" value="${esc(who)}" placeholder="幫牠取名字"></label>
  ${group('性格',traits.map((v,i)=>choice('nature:'+i,v,nature===i)))}
  ${group('裝扮',hats.map((v,i)=>choice('hat:'+i,v,hat===i,i?file(hatArt[i]):path(8))),'headgear')}`;
}
function second(){
 return `<h2>讓牠追什麼？</h2><p class="tip">紅點是實際點擊位置，文字編輯和縮放會保留原本的指標。</p>
 ${group('老鼠與玩具',[1,5,6,7].map((i,k)=>choice('cursor:'+i,targets[i],!customGoal&&cursor===i,file(['mouse-0','laser','yarn','disc'][k]))),'portraits toys')}
 ${group('簡單指標',[0,2,3].map(i=>choice('cursor:'+i,targets[i],!customGoal&&cursor===i)))}
 <button class="outline" data-pick="goal:1" aria-pressed="${customGoal}">${icon('star')} 製作自己的追逐目標</button>
 ${customGoal?aiForm('target')+upload('target','匯入單張透明 PNG')+imageResult('target'):''}`;
}
function third(){
 return `<h2>配上招牌動作</h2>
 ${group('叫聲 · 點一下試聽',voices.map((v,i)=>choice('voice:'+i,v,voice===i)))}
 <div class="field"><h3>手勢反應</h3><div class="pairs">${gestures.map((g,i)=>'<label>'+g+'<select data-binding="'+i+'">'+options(responses,bindings[i])+'</select></label>').join('')}</div></div>
 <p class="tip">點左側預覽下的手勢按鈕，可以試看動作。</p>
 <button class="outline" data-pick="custom:1" aria-pressed="${customAct}">${icon('star')} 自訂一組四格進階動作</button>
 ${customAct?'<label class="field">要替換的手勢<select id="trigger">'+options(gestures,trigger)+'</select></label>'+aiForm('move')+upload('move','匯入 2 × 2 透明 PNG')+imageResult('move'):''}`;
}
function last(){
 return `<h2>${esc(who)}準備好囉！</h2><p class="tip">先下載寵物檔，再匯入 Windows 的「多多追鼠」。同一份檔案也能分享給朋友。</p>
 <div class="ticket"><img alt="" src="${path(8)}"><div><strong>${esc(who)}.duopet</strong><p>${traits[nature]} · ${hats[hat]} · ${customGoal?'自訂目標':targets[cursor]}</p></div></div>
 <h3>怎麼帶到桌面？</h3>
 <ol><li>開啟 <a href="${website}Duoduo.exe" download>最新版 Windows 程式</a>。</li>
 <li>左鍵點工作列右下角的貓圖示。</li><li>選「自訂」，按「匯入寵物」，選剛下載的檔案。</li></ol>
 <p class="micro">分享檔只帶上寵物造型與設定，不包含原始照片、文字描述或帳號資訊。</p>`;
}
function render(status=''){
 stop();
 $('steps').innerHTML=steps.map((label,i)=>'<button data-step="'+i+'"><b>'+(i<step?'✓':i+1)+'</b>'+label+'</button>').join('');
 $('form').innerHTML=[first,second,third,last][step]();
 $('previous').hidden=step===0;
 $('next').innerHTML=step===3?icon('save')+(finished?'再次下載寵物檔':'下載寵物檔'):'下一步';
 $('try').innerHTML=gestures.map((label,i)=>'<button data-move="'+i+'">'+label+'</button>').join('');
 say(status);update();
}
function speak(){
 audio.pause();audio.src=assets+sounds[voice]+'.wav';audio.volume=.55;audio.play().catch(()=>say('無法播放，請檢查瀏覽器音量。',true));animate([12,11,12,8],165);
}
function sourceImage(src){
 return new Promise((resolve,reject)=>{
  const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('圖片載入失敗，請重試。'));img.src=src;
 });
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function resize(image,sw,sh,ox,oy,w,h){
 const c=canvas(w,h),ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.imageSmoothingQuality='high';ctx.drawImage(image,ox,oy,sw,sh,0,0,w,h);
 return c;
}
async function tiles(src,grid){
 const img=await sourceImage(src);const w=img.naturalWidth,h=img.naturalHeight;
 if(w>4096||h>4096||w<grid*12||h<grid*12)throw Error('圖片每格至少 12 px，整張最長邊不能超過 4096 px。');
 const full=resize(img,w,h,0,0,w,h).getContext('2d',{willReadFrequently:true});
 const frames=[];
 for(let i=0;i<grid*grid;i++){
  const x=Math.floor(i%grid*w/grid),y=Math.floor(Math.floor(i/grid)*h/grid);
  const cw=Math.floor((i%grid+1)*w/grid)-x,ch=Math.floor((Math.floor(i/grid)+1)*h/grid)-y;
  const rgba=full.getImageData(x,y,cw,ch).data;let l=cw,r=0,t=ch,b=0,n=0;
  for(let row=0;row<ch;row++)for(let col=0;col<cw;col++){
   if(rgba[(row*cw+col)*4+3]<65)continue;
   n++;l=Math.min(l,col);r=Math.max(r,col);t=Math.min(t,row);b=Math.max(b,row);
  }
  if(n<32||n>cw*ch*.96||r-l<3||b-t<3)throw Error('第 '+(i+1)+' 格空白或缺少透明背景。請確認每格都有一個完整主體。');
  const sw=r-l+1,sh=b-t+1,k=Math.min(1,512/Math.max(sw,sh));
  const c=resize(img,sw,sh,x+l,y+t,Math.max(1,Math.round(sw*k)),Math.max(1,Math.round(sh*k)));
  frames.push({canvas:c,src:c.toDataURL('image/png')});
 }
 return frames;
}
async function setSheet(kind,data){
 raw[kind]=data;
 if(kind==='pet'){custom=[];extra=[];delete raw.move;artRef=null}
 if(kind==='target')targetFrame=null;
 if(kind==='move')extra=[];
 const f=await tiles(data,kind==='pet'?4:kind==='move'?2:1);
 if(kind==='pet'){
  custom=f;
  const pic=await sourceImage(f[8].src);
  artRef=resize(pic,pic.width,pic.height,0,0,pic.width,pic.height).toDataURL('image/png');
 }else if(kind==='target')targetFrame=f[0];
 else {extra=f;bindings[trigger]=0}
}
async function openPicture(kind,f){
 if(!f)return;
 const photo=kind==='photo';
 if(f.size>12*1024*1024||!(f.type==='image/png'||photo&&f.type==='image/jpeg'))throw Error('圖片需小於 12 MB。照片可用 JPG 或 PNG，動作圖請用透明 PNG。');
 const local=URL.createObjectURL(f);
 try{
  const img=await sourceImage(local);
  if(img.width>5000||img.height>5000)throw Error('請選擇最長邊不超過 5000 px 的圖片。');
  if(photo){
   const scale=Math.min(1,1024/Math.max(img.width,img.height));
   const c=resize(img,img.width,img.height,0,0,Math.round(img.width*scale),Math.round(img.height*scale));
   reference=c.toDataURL('image/jpeg',.90);
  }else{
   const uri=await new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('讀取失敗'));reader.readAsDataURL(f)});
   await setSheet(kind,uri);
  }
 }finally{URL.revokeObjectURL(local)}
}
function flatten(i,source){
 if(!source)return new Uint8Array([1,0,0,0,1,0,0,0,0,0,0,0]);
 const sw=source.width,sh=source.height;
 const limits=i<4?[193,153]:i<8?[226,138]:i<16?[168,158]:i===16?[140,140]:[196,172];
 const factor=Math.min(limits[0]/sw,limits[1]/sh);
 const w=Math.max(1,Math.round(sw*factor)),h=Math.max(1,Math.round(sh*factor));
 const rgba=resize(source,sw,sh,0,0,w,h).getContext('2d').getImageData(0,0,w,h).data;
 const data=new Uint8Array(8+rgba.length),view=new DataView(data.buffer);
 view.setUint32(0,w,true);view.setUint32(4,h,true);
 for(let j=0;j<rgba.length;j+=4){
  let alpha=rgba[j+3];
  data[j+8]=Math.round(rgba[j+2]*alpha/255);data[j+9]=Math.round(rgba[j+1]*alpha/255);data[j+10]=Math.round(rgba[j]*alpha/255);data[j+11]=alpha;
 }
 return data;
}
async function exportPack(){
 const target=customGoal?4:cursor;
 // A compact preset references the identical built-in artwork. Only create a
 // bitmap payload if a custom name, image, voice or special move requires it.
 const embed=custom.length>0||customAct||customGoal||who!==names[pet]||voice!==Math.max(0,pet-1);
 const map=bindings.slice();if(customAct)map[trigger]=0;
 const hdr=new Uint8Array([68,80,83,50,embed?4:pet,nature,hat,target,...map,target>=5?target-5:1,0]);
 const parts=[hdr];
 if(embed){
  const head=new Uint8Array(32),v=new DataView(head.buffer);
  head.set([68,67,custom.length?80:82,49]);v.setUint32(4,[0,2,3][voice],true);v.setUint32(8,target<=4?target:1,true);
  if(!custom.length)v.setUint32(28,pet,true);
  v.setUint32(12,customAct?trigger+1:0,true);
  for(let i=0;i<who.length&&i<5;i++)v.setUint16(16+i*2,who.charCodeAt(i),true);
  parts.push(head);
  if(custom.length)for(let i=0;i<16;i++)parts.push(flatten(i,custom[i].canvas));
  parts.push(flatten(16,customGoal?targetFrame.canvas:null));
  for(let i=0;i<4;i++)parts.push(flatten(17+i,customAct?extra[i].canvas:null));
 }
 const blob=new Blob(parts,{type:'application/octet-stream'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download='多多追鼠-'+who.replace(/[^\p{L}\p{N}_-]/gu,'_')+'.duopet';
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 finished=true;render('寵物檔已打包。若未自動儲存，請再次下載。');
}
async function prepare(kind){
 let photo;
 if(kind==='pet')photo=reference;
 if(kind==='move'){
  if(artRef)photo=artRef;
  else {const img=await sourceImage(path(8));photo=resize(img,img.width,img.height,0,0,img.width,img.height).toDataURL('image/png')}
 }
 return {kind,text:promptText[kind],style,photo,invite:$('invite')?.value||undefined};
}
const problems={limit:'今天的生成額度已用完。你可以保存原圖，稍後再匯入。',invite:'邀請碼不正確。',input:'請檢查描述或圖片格式。',inactive:'AI 生圖尚未開放，仍可使用內建角色或匯入圖片。',service:'生圖服務目前無法使用，請稍後再試。',rejected:'服務無法處理這次內容，請調整描述或參考圖。',timeout:'連線逾時，沒有自動重送。請稍後查看額度。',invalid:'生成結果缺少可用的 PNG。',quota:'目前無法確認額度，沒有開始生成。'};
async function generate(kind){
 if(!available||submitting)return;
 if(!promptText[kind].trim()&&!(kind==='pet'&&reference))return say('請輸入描述。',true);
 const payload=await prepare(kind);
 if(!window.confirm('即將把這一步的描述'+(payload.photo?'與參考圖':'')+'傳至 OpenAI 生成一張圖，會使用開發者提供的額度。要繼續嗎？'))return;
 submitting=true;root.setAttribute('aria-busy','true');
 const controls=[...root.querySelectorAll('button,input,select,textarea')].filter(e=>!e.disabled);controls.forEach(e=>e.disabled=true);
 say('正在生成，可能需要幾分鐘。請保留這個頁面。');
 try{
  const result=await fetch(server+'/api/studio/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(230000)});
  const data=await result.json();
  if(!result.ok)throw Error(problems[data.error]||'服務暫時無法使用。請稍後再試。');
  await setSheet(kind,'data:image/png;base64,'+data.png);
  latestCost=typeof data.usage?.usd==='number'&&live?' 本次用量估算 US$'+data.usage.usd.toFixed(5)+'。':'';
  submitting=false;render('已生成。請確認圖格和細節，再繼續下一步。'+latestCost);
  if(kind==='move')animate(extra,220);
 }catch(e){
  submitting=false;render();say(e instanceof SyntaxError||e.name==='TypeError'?'無法連上生成服務，沒有自動重送。':e.message,true);
 }finally{root.removeAttribute('aria-busy');controls.forEach(e=>e.disabled=false);submitting=false;if(live)status()}
}
function pick(value){
 const [key,str]=value.split(':'),i=+str;
 switch(key){
  case 'mode':
   if(str!==mode&&str==='preset'){
    if(custom.length&&!confirm('切換成內建寵物會清除目前的自訂動作圖。已保存原圖了嗎？'))return;
    custom=[];artRef=null;extra=[];delete raw.pet;delete raw.move;who=names[pet];voice=Math.max(0,pet-1);named=false;
   }
   if(mode==='preset'&&str!=='preset'&&!named)who='小夥伴';
   mode=str;break;
  case 'pet':pet=i;voice=Math.max(0,pet-1);if(!named)who=names[pet];extra=[];delete raw.move;break;
  case 'nature':nature=i;break;
  case 'hat':hat=i;break;
  case 'cursor':cursor=i;customGoal=false;break;
  case 'voice':voice=i;break;
  case 'style':style=str;break;
  case 'goal':customGoal=!customGoal;break;
  case 'custom':customAct=!customAct;break;
 }
 finished=false;render();if(key==='voice')speak();
}
function check(){
 if(step===0){
  who=who.trim().slice(0,5);
  if(!who||/[\u0000-\u001f]/.test(who))return '先給小夥伴取個名字。';
  if(mode!=='preset'&&!custom.length)return '請先製作或匯入動作圖，或選一隻內建寵物。';
 }
 if(step===1&&customGoal&&!targetFrame)return '請先提供一張自訂目標圖，或選內建指標。';
 if(step===2&&customAct&&!extra.length)return '請先提供一組四格動作圖，或關閉進階動作。';
 return '';
}
root.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||submitting)return;
 if(b.dataset.step!==undefined){step=Number(b.dataset.step);render();return}
 if(b.dataset.pick)return pick(b.dataset.pick);
 if(b.dataset.cell!==undefined){
  const list=b.dataset.list==='pet'?custom:extra, index=Number(b.dataset.cell);
  if(!list[index])return;
  document.querySelectorAll('[data-cell]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
  $('cell').src=list[index].src;$('cell').alt=$('cellName').textContent=b.textContent;return;
 }
 if(b.dataset.clear){
  const slot=b.dataset.clear;
  if(slot==='reference')reference=null;
  if(slot==='pet'){custom=[];extra=[];artRef=null;delete raw.move}
  if(slot==='target')targetFrame=null;
  if(slot==='move')extra=[];
  delete raw[slot];render();return;
 }
 if(b.dataset.move!==undefined)return tryMove(Number(b.dataset.move));
 if(b.id==='scarf')return scarf();
 if(b.id==='sample'){outfitText='戴皇冠的黏人柯基，追毛線球，右鍵翻滾';return dressByWords()}
 if(b.id==='apply')return dressByWords();
 if(b.id==='sound')return speak();
 if(b.id==='play')return testWalk();
 if(b.id==='again'&&confirm('清除這次的編輯內容，從頭開始？'))return location.replace(location.pathname);
 if(b.id==='generate'){try{await generate(b.dataset.kind)}catch(err){say(err.message,true)}return}
 if(b.id==='previous')step=Math.max(0,step-1);
 else if(b.id==='next'){
  const message=check();if(message){say(message,true);return}
  if(step===3){
   b.disabled=true;
   try{await exportPack()}catch{say('圖片打包失敗，請確認連線和動作圖後再試。',true)}
   finally{b.disabled=false}return;
  }
  step++;
 }else return;
 render();
 if(innerWidth<850)document.querySelector('.editor').scrollIntoView({block:'start'});
});
root.addEventListener('input',e=>{
 if(e.target.id==='outfit'){outfitText=e.target.value;outfitOpen=true}
 if(e.target.id==='name'){who=e.target.value;named=true;update()}
 if(e.target.id==='wish'){promptText[['pet','target','move'][step]]=e.target.value}
});
root.addEventListener('change',async e=>{
 const el=e.target;
 if(el.dataset.binding!==undefined){const i=Number(el.dataset.binding);bindings[i]=+el.value;if(customAct&&trigger===i){customAct=false;render()}tryMove(i)}
 if(el.id==='trigger'){trigger=+el.value;bindings[trigger]=0;render()}
 if(el.dataset.upload&&el.files[0]){
  if(submitting)return;
  submitting=true;
  try{await openPicture(el.dataset.upload,el.files[0]);submitting=false;render(el.dataset.upload==='photo'?'參考圖已選好，確認生成前不會送出。':'圖片已載入，請確認預覽。');if(el.dataset.upload==='move')animate(extra,210)}
  catch(err){submitting=false;render();say(err.message,true)}
 }
});
root.addEventListener('keydown',e=>{
 if(e.target.id==='outfit'&&e.key==='Enter'&&!e.isComposing&&!submitting){e.preventDefault();dressByWords()}
 if(e.target.id==='plaza'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();tryMove(0)}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.pause();stop()}});
$('plaza').onclick=()=>tryMove(0);
$('plaza').oncontextmenu=e=>{e.preventDefault();tryMove(1)};
render();
function developerPanel(data){
 if(!live||!data.owner)return;
 let panel=$('costs');
 if(!panel){
  panel=document.createElement('details');panel.id='costs';
  document.querySelector('.title').after(panel);
  panel.innerHTML='<summary><span>開發者用量</span><b id="connection"></b></summary>'+
   '<p id="daily"></p><div class="budget"><label>預計製作數量<input type="number" min="1" max="10000" value="100" id="quantity"></label>'+
   '<label>每隻搭配<select id="plan"><option value="0.04446">寵物動作圖</option><option value="0.088255">寵物＋目標</option><option value="0.132205">寵物＋目標＋新動作</option></select></label>'+
   '<strong id="forecast" aria-live="polite"></strong></div>'+
   '<p class="micro">預算範例按 GPT Image 2.6 Flare、1024 × 1024、中畫質估算，不含參考圖輸入及重試。實際用量以 <a target="_blank" rel="noopener" href="https://platform.openai.com/usage">OpenAI 用量明細</a> 為準。</p>'+
   '<p id="connecting" class="micro">在 Codex 啟用 OpenAI Developers，讓 Codex 為此服務設定開發者金鑰。請勿將金鑰填進寵物描述。</p>';
  const cost=()=>{const n=Math.min(10000,Math.max(1,Math.floor(+$('quantity').value)||1));$('forecast').textContent='約 US$ '+(n*Number($('plan').value)).toFixed(2)};
  $('quantity').oninput=cost;$('plan').onchange=cost;cost();
 }
 $('connection').textContent=data.ready?'已連線 · 僅本人':'尚未連接 OpenAI';
 $('connecting').hidden=data.ready;
 $('daily').textContent=data.usage?'今日已使用 '+data.usage.used+' / '+data.daily+' 次。其中 '+data.usage.priced+' 次有回傳用量，估計 US$ '+Number(data.usage.usd).toFixed(5)+'。每日按 UTC 重設。':'每日上限 '+data.daily+' 次。暫時無法取得今日用量。';
}
async function status(){
 if(!server&&!live)return;
 try{
  const response=await fetch(server+'/api/studio/status',{cache:'no-store',signal:AbortSignal.timeout(6500)});
  if(!response.ok)return;
  const data=await response.json();developerPanel(data);
  const changed=available!==!!data.ready||invite!==!!data.invite;
  available=!!data.ready;invite=!!data.invite;quotaPerDay=data.each;
  if(changed&&$('generate')&&!submitting)render();
 }catch{ /* Free local tools remain available even if the server cannot be reached. */ }
}
status();
if(new URLSearchParams(location.search).get('example')==='scarf')scarf();
})();
