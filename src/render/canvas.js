// 画面に重ねる2Dキャンバス
export const cv=document.getElementById('c'),ctx=cv.getContext('2d');
export let CW=0,CH=0;
function resize(){const D=Math.min(2,window.devicePixelRatio||1);CW=innerWidth;CH=innerHeight;cv.width=CW*D;cv.height=CH*D;cv.style.width=CW+'px';cv.style.height=CH+'px';ctx.setTransform(D,0,0,D,0,0);}
addEventListener('resize',resize);resize();
export function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect?ctx.roundRect(x,y,w,h,r):ctx.rect(x,y,w,h)}
