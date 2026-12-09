import { W, LT, LB, MIDY, TCOL, TNAME, rnd, clamp, dist, S } from './state.js';
import { rad, P, effMS, effAS, attackRange, isStruct, fountainX, isProtected, validTarget, later, nearestEnemy } from './util.js';
import { grantAug } from './augments.js';
import { playerCtl } from './input.js';
import { botCtl } from './ai.js';
import { spellOf, IGNITE } from './spells.js';
import { endGame } from './ui.js';

/* ---------- 生成 ---------- */
function mkUnit(o){const u=Object.assign({id:++S.uid,x:0,y:0,vx:0,vy:0,r:16,hp:100,maxHp:100,res:0,dead:false,team:0,shield:0,shieldT:0,stunT:0,rootT:0,slowT:0,slowA:0,buffs:[],dmgBy:{},atkCd:0,target:null,moveTo:null,face:0},o);S.units.push(u);return u}
export function mkHero(def,team,isPlayer,slot){
  const h=mkUnit({kind:'hero',def,team,isPlayer,name:def.name,level:3,xp:0,r:def.r,cds:{Q:0,W:0,E:0,R:0,D:0,F:0},spells:['flash','snowball'],burn:null,
    mods:{hp:0,hpPct:0,pw:0,pwPct:0,as:0,ms:0,haste:0,ls:0,vamp:0,res:0,size:1,rcd:1,range:0},flags:{},augs:[],k:0,d:0,a:0,
    respawnT:0,autoCount:0,aiT:Math.random()*.2,mark:null,markT:0,augT:{},orbA:0,orbHit:{},laneOff:rnd(-110,110),face:team?Math.PI:0});
  h.x=team?W-150:150;h.y=MIDY+(slot-2)*60;computeStats(h,true);h.hp=h.maxHp;S.HER.push(h);return h;
}
export function computeStats(h,init){
  const d=h.def,L=h.level,m=h.mods,old=h.maxHp||0;
  const mx=(d.hp+d.hpg*(L-1))*(1+m.hpPct)+m.hp;
  h.s={pw:(d.pw+d.pwg*(L-1))*(1+m.pwPct)+m.pw,as:d.as*(1+d.asg*(L-1)+m.as),ms:d.ms+m.ms,range:d.range+(d.range>250?m.range:0),haste:m.haste+L*1.5,ls:m.ls,vamp:m.vamp};
  h.res=d.res+3.5*(L-1)+m.res;h.r=d.r*m.size;h.maxHp=mx;
  if(!init&&!h.dead)h.hp=Math.min(mx,h.hp+Math.max(0,mx-old));
}
function mkMinion(team,type,x,y){
  const sc=1+.08*S.gameT/60,melee=type==='melee';
  const hp=(melee?480:300)*sc;
  return mkUnit({kind:'minion',type,team,x:x??(team?W-760:760),y:y??MIDY+rnd(-70,70),laneY:MIDY+rnd(-90,90),r:melee?17:14,maxHp:hp,hp,dmg:(melee?14:24)*sc,range:melee?80:360,as:melee?.8:.7,ms:305,res:melee?10:0,aiT:0});
}
export function mkTower(team,x,tier){return mkUnit({kind:'tower',team,x,y:MIDY,r:38,maxHp:4600,hp:4600,res:60,range:420,tier,aggroT:0})}
export function mkCore(team,x){return mkUnit({kind:'core',team,x,y:MIDY,r:62,maxHp:6000,hp:6000,res:40})}
/* ---------- 効果 ---------- */
function applySlow(u,a,d){if(u.slowT<=0||a>=u.slowA)u.slowA=a;u.slowT=Math.max(u.slowT,d)}
export function shieldU(u,a,d){u.shield+=a;u.shieldT=Math.max(u.shieldT,d)}
export function buffU(u,m,t){u.buffs.push({m,t})}
// 回復はすべてここを通す（イグナイトの回復阻害をまとめてかけるため）
export function heal(u,a){if(u.dead)return;if(u.burn)a*=1-IGNITE.healCut;const b=u.hp;u.hp=Math.min(u.maxHp,u.hp+a);if(u===S.player&&u.hp-b>8)addText(u.x,u.y-rad(u)-26,'+'+Math.round(u.hp-b),'#7dffb0')}
export function addText(x,y,txt,color,size){S.texts.push({x,y,txt:String(txt),color,life:1,size:size||15})}
export function burst(x,y,color,n){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=rnd(60,260);S.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(.3,.7),max:.7,color,size:rnd(2,5)})}}
export function ring(x,y,color,r){S.parts.push({ring:1,x,y,r0:10,r1:r,life:.45,max:.45,color})}
function skillHit(src,t,o){
  if(o.slow)applySlow(t,o.slow[0],o.slow[1]);
  if(o.stun){t.stunT=Math.max(t.stunT,o.stun);t.dash=null}
  if(o.root)t.rootT=Math.max(t.rootT,o.root);
  if(src.flags&&src.flags.frost)applySlow(t,.3,1.5);
}
export function shot(h,x,y,o){const a=Math.atan2(y-h.y,x-h.x)||0;const p={kind:'shot',src:h,team:h.team,x:h.x+Math.cos(a)*rad(h)*.6,y:h.y+Math.sin(a)*rad(h)*.6,vx:Math.cos(a)*o.speed,vy:Math.sin(a)*o.speed,left:o.dist,o,hit:new Set()};S.projs.push(p);h.face=a;return p}
function homing(src,tgt,speed,onHit,color,size){S.projs.push({kind:'home',src,team:src.team,x:src.x,y:src.y,tgt,speed,onHit,color,size:size||5,h0:isStruct(src)?140:30,d0:dist(src,tgt)})}
export function aoe(src,x,y,o){S.aoes.push({src,team:src.team,x,y,o,t:o.delay||0,delay:o.delay||0,ticks:o.ticks||1,fired:false})}
export function dash(h,x,y,o){
  const a=Math.atan2(y-h.y,x-h.x)||0,d=Math.min(o.dist||9999,Math.hypot(x-h.x,y-h.y)||o.dist);
  h.dash={tx:h.x+Math.cos(a)*d,ty:h.y+Math.sin(a)*d,speed:o.speed,o,hit:new Set(),follow:o.follow||null};h.face=a;h.target=null;h.moveTo=null;
}
function trigAoe(a){
  const o=a.o;
  if(o.dmg)for(const u of S.units)if((u.kind==='hero'||u.kind==='minion')&&!u.dead&&u.team!==a.team&&Math.hypot(u.x-a.x,u.y-a.y)<o.r+rad(u)*.6){dealDamage(a.src,u,o.dmg,'skill');skillHit(a.src,u,o)}
  if(o.allyHeal)for(const u of S.HER)if(u.team===a.team&&!u.dead&&Math.hypot(u.x-a.x,u.y-a.y)<o.r)heal(u,o.allyHeal);
  if(!a.fired){ring(a.x,a.y,o.color||'#fff',o.r);burst(a.x,a.y,o.color||'#fff',Math.min(26,o.r/8))}
  a.fired=true;
}
/* ---------- ダメージ ---------- */
function dealDamage(src,t,amt,type){
  if(!t||t.dead)return 0;
  if(isStruct(t)&&isProtected(t))return 0;
  if(src&&src.kind==='hero'&&src.flags.exec&&t.hp<t.maxHp*.3)amt*=1.25;
  let d=type==='true'?amt:amt*100/(100+Math.max(0,t.res));
  if(t.shield>0){const a=Math.min(t.shield,d);t.shield-=a;d-=a}
  t.hp-=d;
  if(src&&src.kind==='hero'&&!src.dead){
    const rate=type==='auto'?src.s.ls:type==='skill'?src.s.vamp:0;
    if(rate>0&&d>0)heal(src,d*rate*(t.kind==='hero'?1:.5));
    if(t.kind==='hero'){t.dmgBy[src.id]=S.gameT;
      for(const tw of S.units)if(tw.kind==='tower'&&!tw.dead&&tw.team===t.team&&dist(tw,src)<tw.range+rad(src)){tw.target=src;tw.aggroT=2.5}}
    t.lastHeroHit={h:src,t:S.gameT};
  }
  if(d>.5&&(src===S.player||t===S.player))addText(t.x+rnd(-10,10),t.y-rad(t)-12,Math.round(d),t===S.player?'#ff7b7b':type==='skill'?'#d3b4ff':type==='true'?'#ffffff':'#ffd27a',type==='auto'?14:16);
  if(t.kind==='hero'&&t.flags.undying&&t.hp>0&&t.hp<t.maxHp*.3&&(t.augT.undying||0)<=S.gameT){t.augT.undying=S.gameT+45;shieldU(t,t.maxHp*.35,3);burst(t.x,t.y,'#9fe8ff',18);ring(t.x,t.y,'#9fe8ff',80)}
  if(t.hp<=0)kill(t,src);
  return d;
}
function onTakedown(h){if(h.flags.frenzy){h.cds.Q=h.cds.W=h.cds.E=0;ring(h.x,h.y,'#ff6ad5',70)}}
function pushFeed(a,at,b,bt,verb){S.feed.push({a,at,b,bt,verb,t:S.gameT});if(S.feed.length>6)S.feed.shift()}
function kill(t,src){
  if(t.dead)return;
  if(t.kind==='hero'&&t.flags.phoenix&&(t.augT.phoenix||0)<=S.gameT){t.augT.phoenix=S.gameT+150;t.burn=null;t.hp=t.maxHp*.5;burst(t.x,t.y,'#ff8a3d',40);ring(t.x,t.y,'#ffb347',120);addText(t.x,t.y-50,'不死鳥！','#ffb347',20);return}
  t.dead=true;t.hp=0;
  let killer=src&&src.kind==='hero'?src:null;
  if(!killer&&t.lastHeroHit&&S.gameT-t.lastHeroHit.t<10&&t.lastHeroHit.h.team!==t.team)killer=t.lastHeroHit.h;
  if(t.kind==='minion'){
    burst(t.x,t.y,TCOL[t.team],8);
    for(const h of S.HER)if(h.team!==t.team&&!h.dead&&dist(h,t)<1000)gainXp(h,t.type==='melee'?32:26);
  }else if(t.kind==='hero'){
    t.d++;t.respawnT=6+t.level*1.4;t.shield=0;t.buffs=[];t.dash=null;t.target=null;t.moveTo=null;t.mark=null;t.markT=0;t.burn=null;
    S.score[1-t.team]++;burst(t.x,t.y,t.def.color,30);
    const assists=S.HER.filter(h=>h.team!==t.team&&h!==killer&&t.dmgBy[h.id]&&S.gameT-t.dmgBy[h.id]<10);
    if(killer){killer.k++;gainXp(killer,220+25*t.level);onTakedown(killer)}
    for(const a of assists){a.a++;gainXp(a,130+10*t.level);onTakedown(a)}
    t.dmgBy={};
    pushFeed(killer?killer.name:'砲撃',1-t.team,t.name,t.team,'撃破');
  }else{
    burst(t.x,t.y,TCOL[t.team],60);ring(t.x,t.y,TCOL[t.team],300);
    for(const h of S.HER)if(h.team!==t.team)gainXp(h,150);
    pushFeed(TNAME[1-t.team]+'チーム',1-t.team,t.kind==='core'?'コア':'タワー',t.team,'破壊');
    if(t.kind==='core')later(1.2,()=>endGame(1-t.team));
  }
  if(killer&&killer.flags.chain&&!isStruct(t))aoe(killer,t.x,t.y,{r:190,delay:0,dmg:80+.6*P(killer),color:'#ff6ad5'});
}
export const xpNeed=L=>160+95*(L-1);
function gainXp(h,x){if(h.level>=18)return;h.xp+=x;while(h.level<18&&h.xp>=xpNeed(h.level)){h.xp-=xpNeed(h.level);h.level++;computeStats(h);if(!h.dead){ring(h.x,h.y,'#f3d27e',70)}if(h===S.player)addText(h.x,h.y-60,'レベル '+h.level,'#f3d27e',18);if([7,11,15].includes(h.level))grantAug(h)}}
/* ---------- 攻撃 ---------- */
function autoHit(u,t){
  if(t.dead)return;
  let dmg=u.kind==='hero'?P(u)*u.def.atk:u.dmg;
  if(u.kind==='hero'){
    if(u.flags.spirit&&!isStruct(t))dmg+=Math.min(t.kind==='hero'?9999:220,t.maxHp*.04);
    if(u.flags.thunder&&++u.autoCount%4===0){
      const ts=S.units.filter(e=>(e.kind==='hero'||e.kind==='minion')&&!e.dead&&e.team!==u.team&&dist(e,t)<450).sort((a,b)=>dist(a,t)-dist(b,t)).slice(0,3);
      let px=u.x,py=u.y;for(const e of ts){S.parts.push({bolt:1,x:px,y:py,x2:e.x,y2:e.y,life:.25,max:.25,color:'#9fd8ff'});px=e.x;py=e.y;dealDamage(u,e,50+.5*P(u),'skill')}
    }
  }
  dealDamage(u,t,dmg,'auto');
}
function doAttack(u,t){
  u.face=Math.atan2(t.y-u.y,t.x-u.x);
  if(attackRange(u)>250)homing(u,t,1400,()=>autoHit(u,t),u.kind==='hero'?(u.def.proj||'#fff'):TCOL[u.team],u.kind==='hero'?5:3.5);
  else{autoHit(u,t);S.parts.push({slash:1,x:u.x,y:u.y,a:u.face,r:rad(u)+30,life:.15,max:.15,color:u.kind==='hero'?u.def.color:'#ddd'})}
}
function moveToward(u,tx,ty,dt){if(u.rootT>0||u.stunT>0)return;const dx=tx-u.x,dy=ty-u.y,d=Math.hypot(dx,dy);if(d<2)return;const s=Math.min(d,effMS(u)*dt);u.x+=dx/d*s;u.y+=dy/d*s;u.face=Math.atan2(dy,dx)}
export function act(u,dt){
  const t=u.target;
  if(t&&validTarget(u,t)){
    if(dist(u,t)<=attackRange(u)+rad(t)+rad(u)*.5){if(u.atkCd<=0){doAttack(u,t);u.atkCd=1/effAS(u)}}
    else moveToward(u,t.x,t.y,dt);
  }else{
    if(t)u.target=null;
    if(u.moveTo){moveToward(u,u.moveTo.x,u.moveTo.y,dt);if(Math.hypot(u.moveTo.x-u.x,u.moveTo.y-u.y)<6)u.moveTo=null}
  }
}
/* ---------- スキル発動 ---------- */
export function castAbility(h,k,x,y){
  if(h.dead||h.stunT>0||h.dash||S.over)return false;
  if(k==='D'||k==='F'){
    const sp=spellOf(h,k);
    if(sp.recast?.(h))return true;
    if(h.cds[k]>0||!sp.cast(h,x,y))return false;
    h.cds[k]=sp.cd;return true;
  }
  if(h.cds[k]>0)return false;
  if(k==='R'&&h.level<6)return false;
  const ab=h.def.ab[k];ab.cast(h,x,y);
  if(k==='Q'&&h.flags.double)later(.3,()=>{if(!h.dead)ab.cast(h,x,y)});
  h.cds[k]=cdOf(h,k);return true;
}
export function cdOf(h,k){let cd=h.def.ab[k].cd;if(k==='R')cd*=h.mods.rcd;return cd*100/(100+h.s.haste)}
/* ---------- 英雄の更新 ---------- */
function respawn(h){h.dead=false;h.hp=h.maxHp;h.x=h.team?W-150:150;h.y=MIDY+rnd(-80,80);h.stunT=h.rootT=h.slowT=0;h.target=null;h.moveTo=null;h.retreat=false;ring(h.x,h.y,TCOL[h.team],80)}
function updHero(h,dt){
  for(const k in h.cds)if(h.cds[k]>0)h.cds[k]-=dt;
  if(h.dead){h.respawnT-=dt;if(h.respawnT<=0)respawn(h);return}
  if(h.markT>0){h.markT-=dt;if(h.markT<=0)h.mark=null}
  gainXp(h,9*dt);heal(h,h.maxHp*.004*dt);
  const ownF=Math.abs(h.x-fountainX(h.team)),enF=Math.abs(h.x-fountainX(1-h.team));
  if(ownF<380)heal(h,h.maxHp*.15*dt);
  if(enF<420)dealDamage(null,h,900*dt,'true');
  if(h.dead)return;
  // オーグメントの周期効果
  if(h.flags.familiar){h.augT.fam=(h.augT.fam??12)-dt;if(h.augT.fam<=0){h.augT.fam=12;for(let i=0;i<2;i++){const m=mkMinion(h.team,'melee',h.x+rnd(-30,30),h.y+rnd(-30,30));m.familiar=1}ring(h.x,h.y,TCOL[h.team],70)}}
  if(h.flags.snow){h.augT.snow=(h.augT.snow??2.5)-dt;if(h.augT.snow<=0){const e=S.HER.filter(e=>e.team!==h.team&&!e.dead&&dist(e,h)<900).sort((a,b)=>dist(a,h)-dist(b,h))[0];if(e){h.augT.snow=2.5;shot(h,e.x,e.y,{speed:1200,dist:950,w:26,heroOnly:1,dmg:40+.45*P(h),color:'#e8f6ff',snow:1})}else h.augT.snow=.3}}
  if(h.flags.orbit){h.orbA+=dt*3;const R=rad(h)+70;for(let i=0;i<3;i++){const a=h.orbA+i*2.094,ox=h.x+Math.cos(a)*R,oy=h.y+Math.sin(a)*R;for(const u of S.units){if(u.dead||u.team===h.team||isStruct(u))continue;if(Math.hypot(u.x-ox,u.y-oy)<rad(u)+16&&(h.orbHit[u.id]||0)<S.gameT){h.orbHit[u.id]=S.gameT+.6;dealDamage(h,u,25+.3*P(h),'skill');burst(ox,oy,'#fff4b0',4)}}}}
  if(h.dash){doDash(h,dt);return}
  if(h.stunT>0)return;
  h.atkCd-=dt;
  if(h.isPlayer)playerCtl(h,dt);else botCtl(h,dt);
}
function doDash(h,dt){
  const ds=h.dash,o=ds.o;let tx=ds.tx,ty=ds.ty;
  if(ds.follow){if(ds.follow.dead){h.dash=null;return}tx=ds.follow.x;ty=ds.follow.y}
  const dx=tx-h.x,dy=ty-h.y,d=Math.hypot(dx,dy),step=ds.speed*dt;
  const endD=ds.follow?rad(h)+rad(ds.follow)+6:0;
  if(d-endD<=step){if(d>0){const s=Math.max(0,d-endD);h.x+=dx/d*s;h.y+=dy/d*s}endDash(h);return}
  h.x+=dx/d*step;h.y+=dy/d*step;clampPos(h);
  if(Math.random()<.6)S.parts.push({x:h.x,y:h.y,vx:0,vy:0,life:.25,max:.25,color:h.def.color,size:rad(h)*.5});
  if(o.dmg){for(const u of S.units){if(u.dead||u.team===h.team||isStruct(u)||ds.hit.has(u))continue;if(dist(u,h)<rad(u)+rad(h)+(o.w||0)){ds.hit.add(u);dealDamage(h,u,o.dmg,'skill');skillHit(h,u,o);burst(u.x,u.y,h.def.color,8);if(o.stopOnHit){endDash(h);return}}}}
}
function endDash(h){const ds=h.dash;h.dash=null;if(ds.snowTo&&h.isPlayer&&!ds.snowTo.dead&&ds.snowTo.kind==='hero'){h.target=ds.snowTo;h.autoAcq=false}}
/* ---------- ミニオン・タワー ---------- */
function updMinion(m,dt){
  m.atkCd-=dt;if(m.stunT>0)return;
  m.aiT-=dt;
  if(m.aiT<=0||!validTarget(m,m.target)){m.aiT=.3;const t=nearestEnemy(m,480,true);m.target=t;
    if(!t)m.moveTo={x:m.team?40:W-40,y:m.laneY}}
  if(m.target&&dist(m,m.target)>620)m.target=null;
  act(m,dt);
}
function updTower(tw,dt){
  if(tw.dead)return;tw.atkCd-=dt;tw.aggroT-=dt;
  const inR=u=>u&&!u.dead&&dist(u,tw)<tw.range+rad(u);
  if(tw.target&&(!inR(tw.target)||(tw.target.kind==='hero'&&tw.aggroT<=0&&S.units.some(m=>m.kind==='minion'&&m.team!==tw.team&&inR(m)))))tw.target=null;
  if(!tw.target){let b=null,bd=1e9;for(const u of S.units)if(u.kind==='minion'&&u.team!==tw.team&&inR(u)){const d=dist(u,tw);if(d<bd){bd=d;b=u}}
    if(!b)for(const u of S.HER)if(u.team!==tw.team&&inR(u)){const d=dist(u,tw);if(d<bd){bd=d;b=u}}tw.target=b}
  if(tw.target&&tw.atkCd<=0){tw.atkCd=.9;const t=tw.target;
    homing(tw,t,1100,()=>{if(t.kind==='minion')dealDamage(tw,t,t.maxHp*.45,'true');else dealDamage(tw,t,200+16*S.gameT/60,'auto')},TCOL[tw.team],9)}
}
/* ---------- 物理 ---------- */
export function clampPos(u){const r=rad(u);u.x=clamp(u.x,30,W-30);u.y=clamp(u.y,LT+r,LB-r)}
function separate(){
  const mov=S.units.filter(u=>!u.dead&&!isStruct(u)),st=S.units.filter(u=>isStruct(u)&&!u.dead);
  for(let i=0;i<mov.length;i++){const a=mov[i];
    for(let j=i+1;j<mov.length;j++){const b=mov[j];const dx=b.x-a.x;if(dx>90||dx<-90)continue;const dy=b.y-a.y,d=Math.hypot(dx,dy),m=rad(a)+rad(b)-4;
      if(d<m&&d>.01){const push=(m-d)/2,nx=dx/d,ny=dy/d;const wa=a.dash?0:b.dash?1:a.kind==='hero'&&b.kind==='minion'?.25:b.kind==='hero'&&a.kind==='minion'?.75:.5;a.x-=nx*push*2*wa;a.y-=ny*push*2*wa;b.x+=nx*push*2*(1-wa);b.y+=ny*push*2*(1-wa)}}
    for(const s of st){const dx=a.x-s.x,dy=a.y-s.y,d=Math.hypot(dx,dy),m=rad(a)+s.r;if(d<m&&d>.01){a.x=s.x+dx/d*m;a.y=s.y+dy/d*m}}
    clampPos(a);
  }
}
/* ---------- メインループ ---------- */
export function update(dt){
  S.gameT+=dt;
  for(const u of S.units){u.px=u.x;u.py=u.y}
  for(let i=S.timers.length-1;i>=0;i--){const t=S.timers[i];t.t-=dt;if(t.t<=0){S.timers.splice(i,1);t.fn()}}
  if(S.gameT>=S.nextWave){S.nextWave+=25;for(const tm of [0,1])for(let i=0;i<6;i++){const melee=i<3;later(i*.35,()=>{if(!S.over)mkMinion(tm,melee?'melee':'caster')})}}
  for(const u of S.units){
    if(u.stunT>0)u.stunT-=dt;if(u.rootT>0)u.rootT-=dt;
    if(u.slowT>0){u.slowT-=dt;if(u.slowT<=0)u.slowA=0}
    if(u.burn&&!u.dead){const b=u.burn;b.tick-=dt;if(b.tick<=0){b.tick+=IGNITE.duration/IGNITE.ticks;if(--b.left<=0)u.burn=null;dealDamage(b.src,u,b.dmg,'true')}}
    if(u.shieldT>0){u.shieldT-=dt;if(u.shieldT<=0)u.shield=0}
    for(let i=u.buffs.length-1;i>=0;i--){u.buffs[i].t-=dt;if(u.buffs[i].t<=0)u.buffs.splice(i,1)}
  }
  for(const u of S.units.slice()){if(u.dead&&u.kind!=='hero')continue;if(u.kind==='hero')updHero(u,dt);else if(u.kind==='minion')updMinion(u,dt);else if(u.kind==='tower')updTower(u,dt)}
  for(let i=S.projs.length-1;i>=0;i--){const p=S.projs[i];
    if(p.kind==='home'){const t=p.tgt;if(t.dead){S.projs.splice(i,1);continue}const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy),s=p.speed*dt;if(d<=s+rad(t)*.5){S.projs.splice(i,1);p.onHit();continue}p.x+=dx/d*s;p.y+=dy/d*s;continue}
    const s=Math.hypot(p.vx,p.vy)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.left-=s;let done=p.left<=0;
    if(Math.random()<.5)S.parts.push({x:p.x,y:p.y,vx:0,vy:0,life:.2,max:.2,color:p.o.color,size:p.o.w*.25});
    for(const u of S.units){if(done)break;if(u.dead||u.team===p.team||isStruct(u)||p.hit.has(u))continue;if(p.o.heroOnly&&u.kind!=='hero')continue;
      if(Math.hypot(u.x-p.x,u.y-p.y)<rad(u)+p.o.w/2){p.hit.add(u);dealDamage(p.src,u,p.o.dmg,p.o.type||'skill');skillHit(p.src,u,p.o);if(p.o.onHit)p.o.onHit(u);burst(p.x,p.y,p.o.color,8);if(!p.o.pierce)done=true}}
    if(done)S.projs.splice(i,1);
  }
  for(let i=S.aoes.length-1;i>=0;i--){const a=S.aoes[i];a.t-=dt;if(a.t<=0){trigAoe(a);a.ticks--;if(a.ticks>0)a.t=a.o.interval;else S.aoes.splice(i,1)}}
  separate();
  for(const u of S.units){u.vx=(u.x-u.px)/dt;u.vy=(u.y-u.py)/dt}
  for(const r of S.relics){if(r.t>S.gameT)continue;for(const h of S.HER)if(!h.dead&&Math.hypot(h.x-r.x,h.y-r.y)<rad(h)+22){heal(h,h.maxHp*.18);r.t=S.gameT+40;burst(r.x,r.y,'#7dffb0',18);break}}
  for(let i=S.parts.length-1;i>=0;i--){const p=S.parts[i];p.life-=dt;if(p.life<=0){S.parts.splice(i,1);continue}if(p.vx!==undefined){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.92;p.vy*=.92}}
  for(let i=S.texts.length-1;i>=0;i--){const t=S.texts[i];t.life-=dt;t.y-=40*dt;if(t.life<=0)S.texts.splice(i,1)}
  S.units=S.units.filter(u=>!(u.dead&&u.kind==='minion'));
}
