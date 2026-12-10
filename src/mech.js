// 英雄のスキルで使う共通の仕組み
// 強制移動・恐怖・魅了は combat.js（行動妨害と同じ場所）にある。ここには、それ以外をまとめる：
// 刻印、強化の解除、檻、継続効果と詠唱、設置物（砲台・人形・紅茶・札・鬼火・光の線）、範囲の取り方
import { S, dist } from './state.js';
import { rad, isMob } from './util.js';
import { dealDamage, heal, buffU, burst, ring, aoe, homing, skillHit, applyRoot, applySlow, mkTurret } from './combat.js';

/* ---------- 対象と範囲 ---------- */
// 円の中の敵（英雄・ミニオン・砲台）
export function enemiesIn(src,x,y,r,heroOnly){
  return S.units.filter(u=>isMob(u)&&!u.dead&&u.team!==src.team&&(!heroOnly||u.kind==='hero')&&Math.hypot(u.x-x,u.y-y)<r+rad(u)*.6);
}
// カーソルに近い敵を1体選ぶ（射程内。カーソルから aim 以内。なければ null）
export function pickEnemy(h,x,y,range,o={}){
  let t=null,bd=o.aim??260;
  for(const e of S.units){
    if(!isMob(e)||e.dead||e.team===h.team||(o.heroOnly&&e.kind!=='hero')||dist(h,e)>range+rad(e))continue;
    const d=Math.hypot(e.x-x,e.y-y);
    if(d<bd){bd=d;t=e}
  }
  return t;
}
// カーソルに近い味方英雄を1人選ぶ（自分を含められる）
export function pickAlly(h,x,y,range,self=true){
  let t=null,bd=300;
  for(const a of S.HER){
    if(a.dead||a.team!==h.team||(!self&&a===h)||dist(h,a)>range)continue;
    const d=Math.hypot(a.x-x,a.y-y);
    if(d<bd){bd=d;t=a}
  }
  return t;
}
// 前方の扇形を即座に攻撃する。o：len 長さ / ang 片側の角度 / dmg / dtype / スキルの効果（slow stun fear push mark…）
export function sector(src,x,y,o){
  const a=Math.atan2(y-src.y,x-src.x)||0;src.face=a;
  const hit=[];
  for(const u of S.units){
    if(!isMob(u)||u.dead||u.team===src.team)continue;
    const dx=u.x-src.x,dy=u.y-src.y,d=Math.hypot(dx,dy);
    if(d>o.len+rad(u))continue;
    let da=Math.abs(Math.atan2(dy,dx)-a);if(da>Math.PI)da=2*Math.PI-da;
    if(d>rad(u)+16&&da>o.ang+Math.atan2(rad(u),d))continue; // 体の大きさ分は許す
    hit.push(u);
    if(o.dmg)dealDamage(src,u,o.dmg,'skill',o.dtype);
    skillHit(src,u,o);
  }
  S.parts.push({slash:1,x:src.x,y:src.y,a,r:o.len,life:.25,max:.25,color:o.color||'#fff'});
  return hit;
}
// 線分と点の距離
export function segDist(px,py,x1,y1,x2,y2){
  const dx=x2-x1,dy=y2-y1,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((px-x1)*dx+(py-y1)*dy)/l));
  return Math.hypot(px-x1-dx*t,py-y1-dy*t);
}
// 狙った方向に、少し遅れて細長い範囲を予告する
export function telegraph(x1,y1,x2,y2,w,life,color){S.parts.push({line:1,x:x1,y:y1,x2,y2,w,life,max:life,color})}

/* ---------- 刻印（印をつけて、あとで起爆する） ---------- */
export function addMark(t,src,key,dur){t.marks[key]={src,t:dur}}
export const marksOf=(src,key,range,from)=>S.units.filter(u=>!u.dead&&u.team!==src.team&&u.marks[key]?.src===src&&(!range||dist(u,from||src)<range+rad(u)));
// 起爆する。印が付いていれば true
export function detonate(t,key){if(!t.marks[key])return false;delete t.marks[key];ring(t.x,t.y,'#ff9ec7',70);burst(t.x,t.y,'#ff9ec7',14);return true}

/* ---------- 強化の解除（ダメージ軽減やシールドは消さない） ---------- */
const positive=m=>Object.values(m).some(v=>typeof v==='number'&&v>0);
export function dispel(u){const had=u.buffs.some(b=>positive(b.m));u.buffs=u.buffs.filter(b=>!positive(b.m));return had}

/* ---------- 檻（2人とも、円から出られない。外からは入れる） ---------- */
export function makeCage(a,b,r,t){
  const c={x:(a.x+b.x)/2,y:(a.y+b.y)/2,r:Math.max(r,dist(a,b)/2+rad(a)+40),t,ids:[a,b]};
  S.cages.push(c);a.cage=c;b.cage=c;ring(c.x,c.y,'#e0b0ff',c.r);
  if(S.cur&&b.team!==a.team){S.cur.any=1;if(b.kind==='hero')S.cur.hero=1} // 使用回数・命中率の記録
  return c;
}
function updateCages(dt){
  for(let i=S.cages.length-1;i>=0;i--){
    const c=S.cages[i];c.t-=dt;
    if(c.t<=0){for(const u of c.ids)if(u.cage===c)u.cage=null;S.cages.splice(i,1)}
  }
}

/* ---------- 継続効果と詠唱 ---------- */
// every 秒ごとに fn(h) を、t 秒の間くり返す（1回目は every 秒後。すぐ効かせたいときは呼び出し側で1回呼ぶ）
export function addAura(h,o){h.auras.push({cast:S.cur,t:o.t,every:o.every,tick:o.every,fn:o.fn,channel:!!o.channel})}
// 詠唱：その場から動けず、スタンなどで中断される
export function startChannel(h,t,every,fn){h.channelT=t;h.dash=null;h.target=null;h.moveTo=null;addAura(h,{t,every,fn,channel:true})}
export function updateAuras(h,dt){
  for(let i=h.auras.length-1;i>=0;i--){
    const a=h.auras[i];S.cur=a.cast||null;a.tick-=dt;a.t-=dt;
    if(a.tick<=0){a.tick+=a.every;a.fn(h)}
    if(a.t<=0)h.auras.splice(i,1);
  }
  S.cur=null;
}

/* ---------- 設置物 ---------- */
// 砲台は壊せる（体力あり）。それ以外は S.deploys に入れる
export function placeTurret(owner,x,y,o){
  // 最大数を超えたら、古いものから消す
  const mine=S.units.filter(u=>u.kind==='turret'&&!u.dead&&u.owner===owner&&u.turret.id===o.id);
  while(o.max&&mine.length>=o.max){const old=mine.shift();old.dead=true}
  ring(x,y,o.color,60);
  return mkTurret(owner,x,y,o);
}
export function deploy(d){d.id=++S.uid;d.cast=S.cur;S.deploys.push(d);return d}
const nearestFoe=(d,r)=>{let b=null,bd=r;for(const u of S.units){if(!isMob(u)||u.dead||u.team===d.team)continue;const k=dist(d,u)-rad(u);if(k<bd){bd=k;b=u}}return b};

export function updateDeploys(dt){
  for(let i=S.deploys.length-1;i>=0;i--){
    const d=S.deploys[i];S.cur=d.cast||null;d.t-=dt;
    let end=d.t<=0||(d.owner&&d.owner.dead&&!KEEP.has(d.type));
    if(!end)end=UPDATE[d.type](d,dt);
    if(end)S.deploys.splice(i,1);
  }
  S.cur=null;
}
const KEEP=new Set(['tea','cake']); // 持ち主が倒れても残る
const UPDATE={
  cake(){return false}, // ケーキは見た目だけ（回復は範囲効果が行う）
  // 人形：近くの敵へ歩いていき、触れると爆発する
  doll(d,dt){
    const t=nearestFoe(d,700);
    if(!t)return false;
    const dx=t.x-d.x,dy=t.y-d.y,k=Math.hypot(dx,dy)||1;
    d.x+=dx/k*d.speed*dt;d.y+=dy/k*d.speed*dt;d.face=Math.atan2(dy,dx);
    if(k<rad(t)+34){aoe(d.owner,d.x,d.y,{r:130,delay:0,dmg:d.dmg,dtype:d.dtype,color:d.color});return true}
    return false;
  },
  // 紅茶：拾った味方英雄を回復して、少し足を速くする
  tea(d){
    for(const a of S.HER){
      if(a.dead||a.team!==d.team||dist(a,d)>rad(a)+36)continue;
      heal(a,d.heal,d.owner);buffU(a,{ms:.2},3);burst(a.x,a.y,'#ffd1a0',12);
      return true;
    }
    return false;
  },
  // 札：敵が踏むと、少し遅れて爆発してスタン
  tal(d,dt){
    if(d.fuse===undefined){
      if(nearestFoe(d,48))d.fuse=1.5;
      return false;
    }
    d.fuse-=dt;
    if(d.fuse<=0){aoe(d.owner,d.x,d.y,{r:140,delay:0,dmg:d.dmg,dtype:d.dtype,stun:d.stun,color:d.color});return true}
    return false;
  },
  // 鬼火：持ち主の周りを回り、近づいた敵へ1つずつ飛んでいく
  orbs(d,dt){
    const o=d.owner;
    d.a+=dt*2.4;d.x=o.x;d.y=o.y;
    d.cd-=dt;
    if(d.cd<=0&&d.n>0){
      const t=nearestFoe(o,320);
      if(t){
        d.cd=.5;d.n--;
        const ang=d.a+d.n*2.094,sx=o.x+Math.cos(ang)*70,sy=o.y+Math.sin(ang)*70;
        const p=homing(o,t,900,()=>dealDamage(o,t,d.dmg,'skill',d.dtype),d.color,7);
        if(p){p.x=sx;p.y=sy}
      }
    }
    return d.n<=0;
  },
  // 光の線：触れた敵を拘束する
  line(d){
    for(const u of enemiesIn({team:d.team},(d.x+d.x2)/2,(d.y+d.y2)/2,Math.hypot(d.x2-d.x,d.y2-d.y)/2+60)){
      if(d.hit.has(u)||segDist(u.x,u.y,d.x,d.y,d.x2,d.y2)>rad(u)+30)continue;
      d.hit.add(u);dealDamage(d.owner,u,d.dmg,'skill',d.dtype);applyRoot(u,d.root);burst(u.x,u.y,d.color,8);
    }
    return false;
  },
  // 式神：敵にまとわりついて、足を遅くし続ける
  shiki(d){
    const t=d.target;
    if(!t||t.dead)return true;
    d.x=t.x;d.y=t.y;applySlow(t,d.slow,.3);
    return false;
  },
};

export function updateMech(dt){updateDeploys(dt);updateCages(dt)}
