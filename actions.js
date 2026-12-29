// Same order, timing (ms) and change of shoulder as the Windows pet.
// Both the home playground and the workshop consume these sequences.
(()=>{
'use strict';
const strip=(ids,ms)=>ids.map((tile,i)=>({tile,delay:ms[i]}));
const paw=strip([77,78,79,80,79,78,77,34],[130,130,135,735,130,110,80,30]);
const tilt=strip([81,82,83,84,83,82,81],[170,210,510,300,290,190,130]);
const roll=strip([49,52,93,94,95,96,95,94,93,52,49,38],[110,85,80,72,68,65,65,68,72,80,85,110])
 .map((item,i)=>({...item,mirror:i>=6&&i<11}));
const look=strip([34,47,37,47,34],[110,270,250,270,110]);
const dizzy=strip([53,54,53,54,55,56,55,38],[130,130,110,115,200,230,420,240]);
const wait=strip([34,37,36,37,34],[330,390,130,410,240]);
const loaf=strip([38,85,86,87,86,88,89,88,85],[230,450,410,450,420,180,165,175,460]);
const sleep=strip([89,90,91,92,91,90,89,90,91,90,89,90,91,92,91,90,89],
                  [560,430,470,400,330,450,480,480,420,560,560,360,580,390,510,410,460]);
window.DuoMotion={paw,tilt,roll,look,dizzy,wait,loaf,sleep};
})();
