// 3Dの上に重ねる2D表示：体力バー、名前、ダメージ数字、降る雪
import { TCOL, S, cam, flakes, TUNE } from '../state.js';
import { canSee } from '../vision.js';
import { guardRate, isStruct, isProtected, towerCovered } from '../util.js';
import { ctx, CW, CH } from './canvas.js';
import { project, unitHeight } from './scene.js';

function hpBar(u,x,y,w,h,col){
  ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(x-1,y-1,w+2,h+2);
  const tot=Math.max(u.maxHp,u.hp+u.shield);
  ctx.fillStyle=col;ctx.fillRect(x,y,w*u.hp/tot,h);
  if(u.shield>0){ctx.fillStyle='#f4f8ff';ctx.fillRect(x+w*u.hp/tot,y,w*u.shield/tot,h)}
  if(u.kind==='hero'){ctx.fillStyle='rgba(0,0,0,.5)';for(let i=1;i<u.maxHp/250;i++)ctx.fillRect(x+w*i*250/tot,y,1,h)}
}

// ダメージ軽減中のタワーに出す盾
function guardIcon(x,y){
  ctx.save();ctx.translate(x-18,y);
  ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(10,-7);ctx.lineTo(8,4);ctx.lineTo(0,11);ctx.lineTo(-8,4);ctx.lineTo(-10,-7);ctx.closePath();
  ctx.fillStyle='#cfe0ff';ctx.fill();ctx.strokeStyle='#33457a';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#33457a';ctx.fillRect(-1.5,-6,3,12);ctx.fillRect(-5,-2.5,10,3);
  ctx.textAlign='left';ctx.font='800 12px sans-serif';ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.7)';
  const t=`−${Math.round(guardRate()*100)}%`;ctx.strokeText(t,14,1);ctx.fillStyle='#cfe0ff';ctx.fillText(t,14,1);
  ctx.restore();
}

// 重傷（回復量が減っている）の印：割れたハート
function woundIcon(x,y){
  ctx.save();ctx.translate(x,y);
  ctx.beginPath();ctx.arc(0,0,10,0,7);ctx.fillStyle='#2a0d14';ctx.fill();ctx.strokeStyle='#ff5a6e';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#ff5a6e';ctx.font='800 13px sans-serif';ctx.textAlign='center';ctx.fillText('♥',0,1);
  ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,5);ctx.lineTo(6,-6);ctx.stroke();
  ctx.restore();
}
// スキルが当たって見えている敵に出す、目の印
function eyeIcon(x,y){
  ctx.save();ctx.translate(x,y);
  ctx.beginPath();ctx.arc(0,0,10,0,7);ctx.fillStyle='#10162a';ctx.fill();ctx.strokeStyle='#ffe066';ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-7,0);ctx.quadraticCurveTo(0,-7,7,0);ctx.quadraticCurveTo(0,7,-7,0);ctx.fillStyle='#fff';ctx.fill();
  ctx.beginPath();ctx.arc(0,0,2.6,0,7);ctx.fillStyle='#ff5a5a';ctx.fill();
  ctx.restore();
}
export function drawOverlay(){
  const me=S.player,k=Math.max(.75,Math.min(1.25,cam.sc));
  ctx.textAlign='center';ctx.textBaseline='middle';
  // 手前のユニットほど後に描く
  const order=S.units.filter(u=>!u.dead).sort((a,b)=>a.y-b.y);
  for(const u of order){
    if(me&&!canSee(me.team,u))continue; // 見えない敵は出さない
    if(u.kind==='minion'&&u.hp>=u.maxHp)continue;
    const p=project(u.x,u.y,unitHeight(u)+8);
    if(!p||p.x<-100||p.x>CW+100||p.y<-60||p.y>CH+60)continue;
    const ally=!!me&&u.team===me.team;
    if(u.kind==='minion'){const mw=(u.type==='cannon'?52:32)*k;hpBar(u,p.x-mw/2,p.y-4,mw,u.type==='cannon'?6:4,ally?'#6fb6ff':'#ff7676');continue}
    if(u.kind==='turret'){hpBar(u,p.x-18*k,p.y-4,36*k,4,ally?'#6fb6ff':'#ff7676');continue}
    if(isStruct(u)){
      const w=(u.kind==='core'?120:90)*k;hpBar(u,p.x-w/2,p.y-10,w,u.kind==='core'?10:8,ally?'#4aa3ff':'#ff5a5a');
      if(u.kind==='tower'&&!isProtected(u)&&!towerCovered(u))guardIcon(p.x,p.y-30);
      continue;
    }
    const w=76*k,x=p.x-w/2,y=p.y-8;
    hpBar(u,x,y,w,8,u===me?'#6be37a':ally?'#4aa3ff':'#ff5a5a');
    if(u.maxMp>0){ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(x-1,y+9,w+2,5);ctx.fillStyle='#4f8dff';ctx.fillRect(x,y+10,w*u.mp/u.maxMp,3)}
    // 英雄の一文字とレベル
    ctx.beginPath();ctx.arc(x-14,y+2,11,0,7);ctx.fillStyle=u.def.color;ctx.fill();ctx.strokeStyle=TCOL[u.team];ctx.lineWidth=2.5;ctx.stroke();
    ctx.fillStyle='#10162a';ctx.font='800 13px "Shippori Mincho",serif';ctx.fillText(u.def.glyph,x-14,y+3);
    ctx.fillStyle='#10162a';ctx.fillRect(x+w+3,y-2,16,12);ctx.fillStyle='#f3d27e';ctx.font='700 10px sans-serif';ctx.fillText(u.level,x+w+11,y+4);
    if(u.woundT>0||u.burn)woundIcon(x+w+34,y+4);
    if(me&&u.team!==me.team&&(u.mark?.[me.team]||0)>S.gameT)eyeIcon(x+w+(u.woundT>0||u.burn?56:34),y+4);
    ctx.font='700 12px "Zen Kaku Gothic New",sans-serif';ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.7)';ctx.strokeText(u.name,p.x,y-10);ctx.fillStyle='#fff';ctx.fillText(u.name,p.x,y-10);
  }
  for(const t of S.texts){
    const p=project(t.x,t.y,55);
    if(!p)continue;
    ctx.globalAlpha=Math.max(0,Math.min(1,t.life*2));ctx.font=`800 ${t.size}px "Zen Kaku Gothic New",sans-serif`;ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.7)';
    ctx.strokeText(t.txt,p.x,p.y);ctx.fillStyle=t.color;ctx.fillText(t.txt,p.x,p.y);
  }
  ctx.globalAlpha=1;
  // 雪
  ctx.fillStyle='rgba(235,245,255,.7)';
  for(const f of flakes){f.y+=f.v/CH*.016;f.x+=Math.sin(S.gameT+f.s*9)*.0004;if(f.y>1)f.y=0;ctx.beginPath();ctx.arc(((f.x-cam.x*.00003*f.s)%1+1)%1*CW,f.y*CH,f.s,0,7);ctx.fill()}
}
