(()=>{
"use strict";
const dialog=document.querySelector('#sharing');
const link=document.querySelector('#share-link');
document.querySelectorAll('[data-share]').forEach(button=>button.addEventListener('click',()=>{
  document.getElementById('copy-status').textContent='';
  dialog.showModal();
}));
document.getElementById('copy-site').onclick=async()=>{
 const status=document.getElementById('copy-status');
 try{await navigator.clipboard.writeText(link.href);status.textContent='已複製，可以傳給自己了。'}
 catch{const range=document.createRange();range.selectNodeContents(link);const s=getSelection();s.removeAllRanges();s.addRange(range);status.textContent='網址已選取，請手動複製。'}
};
const current=new URLSearchParams(location.search).get('from');
const latest='7.4.6';
if(current&&/^\d{1,3}(?:\.\d{1,3}){1,3}$/.test(current)){
 const actions=document.getElementById('get-app');
 const installer=actions?.querySelector('a.web-setup[download]');
 if(installer)actions.prepend(installer);
 const a=current.split('.').map(Number),b=latest.split('.').map(Number);
 const i=[0,1,2,3].find(k=>(a[k]||0)!==(b[k]||0));
 const out=document.getElementById('update-status');
 out.hidden=false;
 out.textContent=i==null?'你的 DodoPad 已是最新版 '+latest+'。':(a[i]||0)<(b[i]||0)?'目前使用 '+current+'，可更新至 '+latest+'。先退出舊版，再下載新版，寵物與偏好會保留。':'你的版本高於目前公開版 '+latest+'，請保留現有版本。';
 if(i!=null&&(a[i]||0)<(b[i]||0)){
  const more=document.createElement('a');more.href='support.html#release';more.textContent='查看這次更新 →';
  more.style.textDecoration='underline';out.append(' ',more);
 }
}
})();
