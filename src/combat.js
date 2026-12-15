import { W, LT, LB, MIDY, TCOL, TNAME, rnd, clamp, dist, S, TUNE } from './state.js';
import { guardRate, rad, AD, AP, bsum, isMob, hasMana, effMS, effAS, attackRange, isStruct, towerCovered, fountainX, isProtected, validTarget, later, nearestEnemy } from './util.js';
import { grantAug } from './augments.js';
import { updVision, revealSelf, markSeen, canSee } from './vision.js';
import { playerCtl } from './input.js';
import { botCtl } from './ai.js';
import { spellOf, SPELLS, IGNITE } from './spells.js';
import { endGame } from './ui.js';
import { GOLD, addGold, minionGold, heroGold, towerPlates, towerGold } from './economy.js';
import { has, itemStats, itemTick, onSkillHit, onAutoHit, onAllyAid, wound } from './itemEffects.js';
import { inFountain, canShop, botShop } from './store.js';
import { addMark, dispel, updateMech, updateAuras } from './mech.js';
import { emit } from './events.js';

/* ---------- 生成 ---------- */
function mkUnit(o){const u=Object.assign({id:++S.uid,x:0,y:0,vx:0,vy:0,r:16,hp:100,maxHp:100,armor:0,mr:0,dead:false,team:0,shield:0,shieldT:0,stunT:0,rootT:0,slowT:0,slowA:0,buffs:[],dmgBy:{},marks:{},auras:[],fearT:0,charmT:0,forced:null,cage:null,channelT:0,atkCd:0,target:null,moveTo:null,face:0},o);S.units.push(u);return u}
export function mkHero(def,team,isPlayer,slot){
  const h=mkUnit({kind:'hero',def,team,isPlayer,name:def.name,level:3,xp:0,items:[],passives:new Set(),undo:[],itemCd:{},shopT:0,woundT:0,chillT:0,stasisT:0,dot:null,revive:null,blade:false,stormCount:0,tearMana:0,tearNext:0,sunT:1,frostT:0,eternal:0,eternalT:0,gold:GOLD.start,earned:GOLD.start,cs:0,streak:0,deathStreak:0,guard:null,encore:false,huntOn:false,slowShots:0,hist:[],histT:0,r:def.r,cds:{Q:0,W:0,E:0,R:0,D:0,F:0},spells:['flash','snowball'],burn:null,
    mp:0,mods:{hp:0,hpPct:0,mp:0,ad:0,adPct:0,ap:0,apPct:0,as:0,ms:0,haste:0,ls:0,omni:0,armor:0,mr:0,crit:0,armorPen:0,magicPen:0,magicPenFlat:0,tenacity:0,msPct:0,critDmg:0,healPower:0,autoCut:0,hpRegenPct:0,mpRegenPct:0,costMul:1,size:1,rcd:1,range:0},flags:{},augs:[],k:0,d:0,a:0,
    respawnT:0,autoCount:0,aiT:Math.random()*.2,mark:null,markT:0,augT:{},orbA:0,orbHit:{},laneOff:rnd(-110,110),face:team?Math.PI:0});
  h.x=team?W-150:150;h.y=MIDY+(slot-2)*60;computeStats(h,true);h.hp=h.maxHp;h.mp=h.maxMp;S.HER.push(h);return h;
}
export function computeStats(h,init){
  const d=h.def,L=h.level,old=h.maxHp||0,oldMp=h.maxMp||0;
  const grow=(base,g)=>base+g*(L-1);
  // オーグメント(mods)にアイテムの能力値を足す
  const m={...h.mods},items=itemStats(h);
  for(const k in items)m[k]=(m[k]||0)+items[k];
  if(has(h,'tear'))m.mp+=h.tearMana;
  if(h.eternal&&has(h,'eternity')){m.hp+=10*h.eternal;m.mp+=10*h.eternal;m.ap+=3*h.eternal}
  const mana=d.mp>0,mx=grow(d.hp,d.hpg)*(1+m.hpPct)+m.hp,mxMp=mana?grow(d.mp,d.mpg)+m.mp:0;
  if(h.flags.goldblessing){const n=Math.floor(h.gold/100);m.ad+=Math.min(40,n);m.ap+=Math.min(80,n*2)} // 黄金の加護：ゴールド100ごとに 攻撃力+1・魔力+2
  if(has(h,'awe'))m.ap+=mxMp*.01;
  if(has(h,'muramana'))m.ad+=mxMp*.025;
  h.s={
    ad:(grow(d.ad,d.adg)+m.ad)*(1+m.adPct),
    ap:(grow(d.ap||0,d.apg||0)+m.ap)*(1+m.apPct),
    as:d.as*(1+d.asg*(L-1)+m.as),ms:(d.ms+m.ms)*(1+m.msPct),range:d.range+(d.range>250?m.range:0),haste:m.haste+L*1.5,
    ls:m.ls,omni:m.omni,crit:Math.min(1,m.crit),critDmg:1.75+m.critDmg,armorPen:m.armorPen,magicPen:m.magicPen,magicPenFlat:m.magicPenFlat,tenacity:Math.min(.8,m.tenacity),
    healPower:m.healPower,autoCut:m.autoCut,
    hpRegen:d.hpr*(1+m.hpRegenPct),mpRegen:mana?(d.mpr+.05*(L-1))*(1+m.mpRegenPct):0,
  };
  h.armor=grow(d.armor,d.armorg)+m.armor;h.mr=grow(d.mr,d.mrg)+m.mr;
  if(h.flags.convert){const v=.25*(h.armor+h.mr);h.s.ad+=v;h.s.ap+=v} // 鋼の変換：物理防御と魔法防御の合計の25%を、攻撃力と魔力に足す
  h.r=d.r*m.size;h.maxHp=mx;h.maxMp=mxMp;
  // 最大値の増減は、現在値にも同じだけ反映する（売り買いで回復できないように）
  if(!init&&!h.dead){h.hp=Math.max(1,Math.min(mx,h.hp+mx-old));h.mp=Math.max(0,Math.min(mxMp,h.mp+mxMp-oldMp))}
}
// 前衛（騎士）・後衛（魔導士）・大砲（隊長）
const MINION={
  melee:{hp:600,dmg:14,range:80,as:.8,armor:10,r:17,xp:32},
  caster:{hp:375,dmg:24,range:360,as:.7,armor:0,r:14,xp:26},
  cannon:{hp:1125,dmg:45,range:400,as:.7,armor:15,r:23,xp:60},
};
export function mkMinion(team,type,x,y){
  const sc=1+.08*S.gameT/60,m=MINION[type];
  const hp=m.hp*sc*(1+TUNE.minionHpLate*Math.max(0,S.gameT/60-TUNE.lateMin)); // 20分以降は、範囲スキルで全滅しないように、体力がさらに伸びる
  return mkUnit({kind:'minion',type,team,x:x??(team?W-760:760),y:y??MIDY+rnd(-70,70),laneY:MIDY+rnd(-90,90),r:m.r,maxHp:hp,hp,dmg:m.dmg*sc,range:m.range,as:m.as,ms:305,armor:m.armor,aiT:0});
}
export function mkTower(team,x,tier){return mkUnit({kind:'tower',team,x,y:MIDY,r:38,maxHp:TUNE.towerHp,hp:TUNE.towerHp,armor:TUNE.towerArmor,mr:TUNE.towerArmor,range:TUNE.towerRange,plates:0,tier,aggroT:0})}
export function mkTurret(owner,x,y,o){return mkUnit({kind:'turret',team:owner.team,owner,x,y,r:20,maxHp:o.hp,hp:o.hp,armor:o.armor??25,mr:o.armor??25,life:o.life,atkCd:.4,turret:o})}
export function mkCore(team,x){return mkUnit({kind:'core',team,x,y:MIDY,r:62,maxHp:TUNE.coreHp,hp:TUNE.coreHp,armor:TUNE.coreArmor,mr:TUNE.coreArmor})}
/* ---------- 効果 ---------- */
// 行動妨害はここを通す（行動妨害耐性で時間が短くなる）
const ccTime=(u,d)=>d*(1-(u.s?.tenacity||0));
// 不屈・極：シールドがある間は、行動妨害を受けない
const ccImmune=u=>u.flags?.undying2&&u.shield>0;
export function applyStun(u,d){if(ccImmune(u))return;u.stunT=Math.max(u.stunT,ccTime(u,d));u.dash=null;cancelChannel(u)}
export function applyRoot(u,d){if(ccImmune(u))return;u.rootT=Math.max(u.rootT,ccTime(u,d))}
// 詠唱は、スタン・恐怖・魅了・強制移動で中断される
function cancelChannel(u){if(u.channelT>0){u.channelT=0;u.auras=u.auras.filter(a=>!a.channel)}}
// 恐怖：術者から離れる向きに勝手に歩く。魅了：術者の方へ勝手に歩く（どちらもスキルと攻撃ができない）
export function applyFear(u,d,from){if(ccImmune(u))return;u.fearT=Math.max(u.fearT,ccTime(u,d));u.fearFrom=from;u.charmT=0;u.dash=null;u.target=null;u.moveTo=null;cancelChannel(u)}
export function applyCharm(u,d,by){if(ccImmune(u))return;u.charmT=Math.max(u.charmT,ccTime(u,d));u.charmBy=by;u.fearT=0;u.dash=null;u.target=null;u.moveTo=null;cancelChannel(u)}
// 引き寄せ・押し返し・打ち上げ先への移動。行動妨害耐性は効かない
export function forceMove(u,tx,ty,speed){if(isStruct(u)||u.kind==='turret')return;u.forced={tx,ty,speed};u.dash=null;u.moveTo=null;cancelChannel(u)}
export function pullToward(t,src,gap=70,speed=1500){const a=Math.atan2(t.y-src.y,t.x-src.x),d=rad(src)+rad(t)+gap;forceMove(t,src.x+Math.cos(a)*d,src.y+Math.sin(a)*d,speed)}
export function pushAway(t,src,len=120,speed=1300){const a=Math.atan2(t.y-src.y,t.x-src.x);forceMove(t,t.x+Math.cos(a)*len,t.y+Math.sin(a)*len,speed)}
// 自分では動けない間の移動。動いたら true
function involuntary(u,dt){
  if(u.forced){
    const f=u.forced,dx=f.tx-u.x,dy=f.ty-u.y,d=Math.hypot(dx,dy),s=f.speed*dt;
    if(d<=s){u.x=f.tx;u.y=f.ty;u.forced=null}else{u.x+=dx/d*s;u.y+=dy/d*s}
    clampPos(u);return true;
  }
  if(u.fearT>0||u.charmT>0){
    const fear=u.fearT>0,from=fear?u.fearFrom:u.charmBy;
    if(from&&!from.dead&&u.rootT<=0&&u.stunT<=0){
      const dx=u.x-from.x,dy=u.y-from.y,d=Math.hypot(dx,dy)||1,s=effMS(u)*dt;
      if(fear){u.x+=dx/d*s;u.y+=dy/d*s;u.face=Math.atan2(dy,dx)}
      else if(d>rad(u)+rad(from)){u.x-=dx/d*Math.min(s,d);u.y-=dy/d*Math.min(s,d);u.face=Math.atan2(-dy,-dx)}
      clampPos(u);
    }
    return true;
  }
  return false;
}
export function applySlow(u,a,d){if(ccImmune(u))return;d=ccTime(u,d);if(u.slowT<=0||a>=u.slowA)u.slowA=a;u.slowT=Math.max(u.slowT,d)}
export function shieldU(u,a,d,src){if(src)emit('shield',{u:src,t:u});u.shield+=a*(1+(u.s?.healPower||0));u.shieldT=Math.max(u.shieldT,d);if(src){onAllyAid(src,u);if(S.cur)recHit(src,u)}}
// key を付けると、同じ種類の強化は重ならず、時間だけ更新される
export function buffU(u,m,t,key){
  const old=key&&u.buffs.find(b=>b.key===key);
  if(old){old.m=m;old.t=t}else u.buffs.push({m,t,key});
}
// 回復はすべてここを通す（焼印の回復阻害をまとめてかけるため）
export function heal(u,a,src){if(u.dead)return;if(src?.cloneOf){a*=.4;src=src.cloneOf} // 影の分身の回復も、ダメージと同じく40%
  if(src){onAllyAid(src,u);if(S.cur)recHit(src,u)}a*=1+(u.s?.healPower||0);if(u.burn||u.woundT>0)a*=1-IGNITE.healCut;const b=u.hp;u.hp=Math.min(u.maxHp,u.hp+a);
  if(S.cur&&S.cur.heal!==undefined){const g=u.hp-b;S.cur.heal+=g;S.cur.healRaw+=a;if(u===S.cur.h)S.cur.healSelf+=g} // 回復量の記録（測定用）
  if(src&&u.hp-b>20)emit('heal',{u:src,t:u});
  if(u===S.player&&u.hp-b>8)addText(u.x,u.y-rad(u)-26,'+'+Math.round(u.hp-b),'#7dffb0')}
export function addText(x,y,txt,color,size){S.texts.push({x,y,txt:String(txt),color,life:1,size:size||15})}
export function burst(x,y,color,n){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=rnd(60,260);S.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rnd(.3,.7),max:.7,color,size:rnd(2,5)})}}
export function ring(x,y,color,r){S.parts.push({ring:1,x,y,r0:10,r1:r,life:.45,max:.45,color})}
// 使用回数・命中率の記録：いま処理しているスキルの発動（S.cur）に、命中を書き込む（S.casts があるときだけ記録する）
function recHit(src,t){
  const c=S.cur;if(!c||!src||c.h!==(src.owner||src)||isStruct(t))return;
  if(t.team!==src.team){c.any=1;if(t.kind==='hero')c.hero=1}else if(t!==c.h&&t.kind==='hero')c.ally=1;
}
export function skillHit(src,t,o){
  if(S.cur)recHit(src,t);
  if(o.slow)applySlow(t,o.slow[0],o.slow[1]);
  if(o.stun)applyStun(t,o.stun);
  if(o.root)applyRoot(t,o.root);
  if(o.fear)applyFear(t,o.fear,src);
  if(o.charm)applyCharm(t,o.charm,src);
  if(o.pull)pullToward(t,src,o.pull.gap,o.pull.speed);
  if(o.push)pushAway(t,src,o.push);
  if(o.debuff)buffU(t,o.debuff.m,o.debuff.t);
  if(o.dispel)dispel(t);
  if(o.mark)addMark(t,src,o.mark.key,o.mark.t);
  if(src.flags&&src.flags.frost)applySlow(t,.3,1.5);
}
export function shot(h,x,y,o){const a=Math.atan2(y-h.y,x-h.x)||0;const p={kind:'shot',src:h,team:h.team,x:h.x+Math.cos(a)*rad(h)*.6,y:h.y+Math.sin(a)*rad(h)*.6,vx:Math.cos(a)*o.speed,vy:Math.sin(a)*o.speed,left:o.dist,o,hit:new Set(),cast:S.cur};S.projs.push(p);h.face=a;return p}
export function homing(src,tgt,speed,onHit,color,size){const p={kind:'home',src,team:src.team,x:src.x,y:src.y,tgt,speed,onHit,color,size:size||5,h0:isStruct(src)?140:30,d0:dist(src,tgt),cast:S.cur};S.projs.push(p);return p}
export function aoe(src,x,y,o){S.aoes.push({src,team:src.team,x,y,o,t:o.delay||0,delay:o.delay||0,ticks:o.ticks||1,fired:false,cast:S.cur})}
export function dash(h,x,y,o){
  const a=Math.atan2(y-h.y,x-h.x)||0,d=Math.min(o.dist||9999,Math.hypot(x-h.x,y-h.y)||o.dist);
  h.dash={tx:h.x+Math.cos(a)*d,ty:h.y+Math.sin(a)*d,speed:o.speed,o,hit:new Set(),follow:o.follow||null,cast:S.cur};h.face=a;h.target=null;h.moveTo=null;
}
function trigAoe(a){
  const o=a.o;
  const foes=o.dmg||o.slow||o.stun||o.root||o.fear||o.charm||o.pull||o.push||o.debuff||o.dispel||o.mark;
  if(foes)for(const u of S.units)if(isMob(u)&&!u.dead&&u.team!==a.team&&Math.hypot(u.x-a.x,u.y-a.y)<o.r+rad(u)*.6){if(o.dmg)dealDamage(a.src,u,o.dmg,'skill',o.dtype);skillHit(a.src,u,o)}
  if(o.allyHeal||o.allyBuff||o.allyShield)for(const u of S.HER)if(u.team===a.team&&!u.dead&&Math.hypot(u.x-a.x,u.y-a.y)<o.r){
    if(o.allyHeal)heal(u,o.allyHeal,a.src);
    if(o.allyBuff)buffU(u,o.allyBuff.m,o.allyBuff.t,'zone'); // 範囲の中にいる間は更新するだけ（重ねない）
    if(o.allyShield)shieldU(u,o.allyShield,o.allyShieldT||2,a.src);
  }
  if(!a.fired){ring(a.x,a.y,o.color||'#fff',o.r);burst(a.x,a.y,o.color||'#fff',Math.min(26,o.r/8))}
  a.fired=true;
}
/* ---------- ダメージ ---------- */
// kind: 'auto'（通常攻撃）/ 'skill' / 'dot'　dtype: 'phys' / 'magic' / 'true'
// dtype を省くと、通常攻撃は物理、スキルは英雄ごとの種類になる
export function dealDamage(src,t,amt,kind,dtype,crit){
  if(!t||t.dead||t.stasisT>0)return 0;
  if(src&&src.cloneOf){amt*=.4;src=src.cloneOf} // 影の分身が与えるダメージは、持ち主のものとして40%
  if(isStruct(t)&&isProtected(t))return 0;
  if(S.cur&&kind==='skill')recHit(src,t);
  if(src?.kind==='hero'&&t.team!==src.team&&(kind==='skill'||kind==='item'))markSeen(src,t); // スキル（オーグメント・アイテムの追加ダメージを含む）が当たった敵は2秒見える
  dtype??=kind==='skill'?src?.def?.dmgType||'phys':'phys';
  if(src&&src.kind==='hero'&&src.flags.exec&&t.hp<t.maxHp*.3)amt*=1.25;
  if(src&&src.kind==='hero'&&src.flags.slayer&&!isStruct(t)&&t.maxHp>src.maxHp)amt*=1+Math.min(.2,(t.maxHp-src.maxHp)/src.maxHp*.2); // 巨人殺し：自分より体力が多い敵へ、差に応じて最大+20%
  if(kind==='auto'){
    if(src?.kind==='hero')for(const b of src.buffs)if(b.m.autoDmg)amt*=1+b.m.autoDmg;
    amt*=1-(t.s?.autoCut||0);
    if(has(t,'bulwark')){amt*=.88;if(crit){const c=src.s.critDmg;amt*=(1+(c-1)*.7)/c}}
  }
  if(isStruct(t)&&src?.kind==='hero')amt*=TUNE.heroStructDmg;
  // ミニオンなしの英雄は、タワーを削りにくい
  if(t.kind==='tower'&&src?.kind==='hero'&&!towerCovered(t))amt*=1-guardRate();
  let d=amt;
  if(dtype!=='true'){
    const pen=src?.s;
    const dp=bsum(t,'defPct');
    let def=dtype==='phys'?t.armor*Math.max(0,1+dp+bsum(t,'armorPct'))*(1-(pen?.armorPen||0)):t.mr*Math.max(0,1+dp)*(1-(pen?.magicPen||0))-(pen?.magicPenFlat||0);
    d=amt*100/(100+Math.max(0,def));
    d*=1-Math.min(.8,bsum(t,'dr')); // 受けるダメージの軽減
  }
  // 屋敷の守り：近くの味方が受けるダメージの一部を、守っている英雄が代わりに受ける
  if(t.kind==='hero'&&kind!=='redirect'&&d>0){
    const g=S.HER.find(a=>a!==t&&a.team===t.team&&!a.dead&&a.guard&&dist(a,t)<a.guard.r);
    if(g){const sh=d*g.guard.rate;d-=sh;dealDamage(src,g,sh,'redirect','true')}
  }
  if(t.shield>0){const a=Math.min(t.shield,d);t.shield-=a;d-=a}
  t.hp-=d;
  if(t.kind==='hero'&&src?.kind==='hero'&&src!==t)src.heroDmg=(src.heroDmg||0)+Math.max(0,d+Math.min(0,t.hp)); // 測定用：敵英雄に与えたダメージ（倒しきった分まで）
  if(src&&src.kind==='hero'&&!src.dead){
    const rate=(kind==='auto'?src.s.ls+bsum(src,'ls'):0)+src.s.omni;
    if(rate>0&&d>0){
      const v=d*rate*(t.kind==='hero'?1:.5),over=v-(src.maxHp-src.hp);
      heal(src,v);
      // 吸命の大剣：あふれた分はシールド（最大350）
      const cap=src.flags.vampking?400:has(src,'overheal')?350:0; // 吸命の大剣は350、吸血鬼の王は400まで
      if(over>0&&cap&&src.shield<cap){src.shield=Math.min(cap,src.shield+over);src.shieldT=Math.max(src.shieldT,3)}
    }
    if(t.kind==='hero'){t.dmgBy[src.id]=S.gameT;
      if(kind==='auto'||kind==='skill')for(const tw of S.units)if(tw.kind==='tower'&&!tw.dead&&tw.team===t.team&&dist(tw,src)<tw.range+rad(src)){tw.target=src;tw.aggroT=2.5}}
    t.lastHeroHit={h:src,t:S.gameT};
  }
  // 自分の R が敵英雄に当たった最初の1回（ヒットストップ用。何発当たっても1回の発動につき1回）
  const ult=S.cur?.k==='R'&&!S.cur.felt&&d>.5&&src===S.player&&S.cur.h===src&&t.kind==='hero'&&t.team!==src.team;
  if(ult)S.cur.felt=true;
  if(d>.5&&(ult||(kind!=='dot'&&kind!=='redirect'&&(src===S.player||t===S.player))))emit(t===S.player?'hurt':'hit',{u:src,t,kind,crit,ult});
  if(d>.5&&(src===S.player||t===S.player))addText(t.x+rnd(-10,10),t.y-rad(t)-12,Math.round(d)+(crit?'！':''),t===S.player?'#ff7b7b':dtype==='magic'?'#d3b4ff':dtype==='true'?'#ffffff':'#ffd27a',crit?22:kind==='auto'?14:16);
  if(t.kind==='hero'&&t.flags.undying&&t.hp>0&&t.hp<t.maxHp*.3&&(t.augT.undying||0)<=S.gameT){t.augT.undying=S.gameT+(t.flags.undying2?20:45);shieldU(t,t.maxHp*.35,3);burst(t.x,t.y,'#9fe8ff',18);ring(t.x,t.y,'#9fe8ff',80)}
  if(src?.kind==='hero'&&kind==='skill'&&!isStruct(t))onSkillHit(src,t);
  if(kind==='auto'&&has(t,'thorns')&&src&&!src.dead){dealDamage(t,src,10+.15*t.armor,'item','magic');wound(src)}
  if(t.kind==='tower')towerPlates(t);
  if(t.hp<=0)kill(t,src);
  return d;
}
// 賞金稼ぎ：キルかアシストのたびに、追加で150ゴールド
function bountyBonus(h,victim){addGold(h,150);if(h===S.player)addText(victim.x,victim.y-52,'+150','#ffd54a',18)}
function onTakedown(h){if(h.flags.frenzy){h.cds.Q=h.cds.W=h.cds.E=0;ring(h.x,h.y,'#ff6ad5',70)}}
function pushFeed(a,at,b,bt,verb){S.feed.push({a,at,b,bt,verb,t:S.gameT});if(S.feed.length>6)S.feed.shift()}
function clearStatus(t){t.shield=0;t.buffs=[];t.dash=null;t.target=null;t.moveTo=null;t.mark=null;t.markT=0;t.burn=null;t.dot=null;t.woundT=0;t.chillT=0;t.stasisT=0;t.blade=false;t.auras=[];t.channelT=0;t.guard=null;t.forced=null;t.fearT=t.charmT=0;t.marks={};t.encore=false;if(t.cage){t.cage.t=0;t.cage=null}}
function kill(t,src){
  if(t.dead)return;
  if(t.kind==='hero'&&t.flags.phoenix&&(t.augT.phoenix||0)<=S.gameT){t.augT.phoenix=S.gameT+150;t.burn=null;t.hp=t.maxHp*.5;burst(t.x,t.y,'#ff8a3d',40);ring(t.x,t.y,'#ffb347',120);addText(t.x,t.y-50,'不死鳥！','#ffb347',20);return}
  // 守護天使：キルにならず、4秒後にその場で復活
  if(t.kind==='hero'&&has(t,'angel')&&(t.itemCd.angel||0)<=S.gameT){
    t.itemCd.angel=S.gameT+300;t.revive={x:t.x,y:t.y};
    t.dead=true;t.hp=0;t.respawnT=4;clearStatus(t);ring(t.x,t.y,'#fff1b8',130);burst(t.x,t.y,'#fff1b8',30);
    return;
  }
  t.dead=true;t.hp=0;
  let killer=src&&src.kind==='hero'?src:null;
  if(!killer&&t.lastHeroHit&&S.gameT-t.lastHeroHit.t<10&&t.lastHeroHit.h.team!==t.team)killer=t.lastHeroHit.h;
  if(t.kind==='minion'){
    burst(t.x,t.y,TCOL[t.team],8);
    for(const h of S.HER)if(h.team!==t.team&&!h.dead&&dist(h,t)<1000)gainXp(h,MINION[t.type].xp);
    minionGold(t,src);
    emit('down',{t});
  }else if(t.kind==='hero'){
    t.d++;t.respawnT=TUNE.respawnBase+t.level*TUNE.respawnPerLevel;clearStatus(t);
    S.score[1-t.team]++;burst(t.x,t.y,t.def.color,30);
    const assists=S.HER.filter(h=>h.team!==t.team&&h!==killer&&t.dmgBy[h.id]&&S.gameT-t.dmgBy[h.id]<10);
    if(killer){killer.k++;gainXp(killer,220+25*t.level);onTakedown(killer);if(killer.flags.bounty)bountyBonus(killer,t)}
    for(const a of assists){a.a++;gainXp(a,130+10*t.level);onTakedown(a);if(a.flags.bounty)bountyBonus(a,t)}
    heroGold(t,killer,assists);
    emit('kill',{u:killer,t,assists});
    t.dmgBy={};
    pushFeed(killer?killer.name:'砲撃',1-t.team,t.name,t.team,'撃破');
  }else if(t.kind==='turret'){
    burst(t.x,t.y,t.turret.color,14);
  }else{
    burst(t.x,t.y,TCOL[t.team],60);ring(t.x,t.y,TCOL[t.team],300);
    for(const h of S.HER)if(h.team!==t.team)gainXp(h,150);
    if(t.kind==='tower')towerGold(t,src);
    emit('fall',{t});
    pushFeed(TNAME[1-t.team]+'チーム',1-t.team,t.kind==='core'?'コア':'タワー',t.team,'破壊');
    if(t.kind==='core')later(1.2,()=>endGame(1-t.team));
  }
  if(killer&&killer.flags.chain&&!isStruct(t))aoe(killer,t.x,t.y,{r:190,delay:0,dmg:80+.6*AD(killer)+.4*AP(killer),dtype:'magic',color:'#ff6ad5'});
}
export const xpNeed=L=>160+95*(L-1);
function gainXp(h,x){if(h.level>=18)return;h.xp+=x;while(h.level<18&&h.xp>=xpNeed(h.level)){h.xp-=xpNeed(h.level);h.level++;computeStats(h);if(!h.dead){ring(h.x,h.y,'#f3d27e',70)}if(h===S.player){emit('level',{t:h});addText(h.x,h.y-60,'レベル '+h.level,'#f3d27e',18)}if([7,11,15].includes(h.level))grantAug(h)}}
/* ---------- 攻撃 ---------- */
function autoHit(u,t){
  if(t.dead)return;
  let dmg=u.kind==='hero'?AD(u):u.dmg,crit=false;
  if(u.kind==='hero'){
    // クリティカルは通常攻撃の本体だけにかかる（塔とコアには出ない）
    if(!isStruct(t)&&Math.random()<u.s.crit){dmg*=u.s.critDmg;crit=true}
    if(u.flags.spirit&&!isStruct(t))dmg+=Math.min(t.kind==='hero'?9999:220,t.maxHp*.04);
    if(u.strike>S.gameT){dmg+=AD(u);u.strike=0}
    if(u.flags.thunder&&++u.autoCount%4===0){
      const ts=S.units.filter(e=>(e.kind==='hero'||e.kind==='minion')&&!e.dead&&e.team!==u.team&&dist(e,t)<450).sort((a,b)=>dist(a,t)-dist(b,t)).slice(0,u.flags.thunder2?5:3);
      let px=u.x,py=u.y;for(const e of ts){S.parts.push({bolt:1,x:px,y:py,x2:e.x,y2:e.y,life:.25,max:.25,color:'#9fd8ff'});px=e.x;py=e.y;dealDamage(u,e,(50+.4*AD(u)+.3*AP(u))*(u.flags.thunder2?2:1),'skill','magic')}
    }
  }
  dealDamage(u,t,dmg,'auto','phys',crit);
  if(u.kind==='hero'&&u.flags.blades)later(.15,()=>{if(!u.dead&&!t.dead)dealDamage(u,t,AD(u)*.5,'auto','phys')}); // 千の刃：2回目は50%のダメージ
  if(u.kind==='hero'){
    if(u.slowShots>0){u.slowShots--;applySlow(t,.4,1)} // 雷管
    u.buffs=u.buffs.filter(b=>!b.m.nextAuto); // 次の通常攻撃だけの強化
    onAutoHit(u,t);
  }
}
function doAttack(u,t){
  revealSelf(u); // 草むらの中から攻撃すると、1秒見える
  emit('attack',{u,ranged:attackRange(u)>250});
  u.face=Math.atan2(t.y-u.y,t.x-u.x);
  if(attackRange(u)>250){
    const col=u.kind==='hero'?(u.def.proj||'#fff'):TCOL[u.team];
    homing(u,t,1400,()=>autoHit(u,t),col,u.kind==='hero'?5:3.5);
    // 嵐の弾倉：近くの敵へあと2発（威力は半分）
    if(u.kind==='hero'&&bsum(u,'fan')>0){
      const others=S.units.filter(e=>isMob(e)&&!e.dead&&e.team!==u.team&&e!==t&&dist(e,t)<260).slice(0,2);
      for(let i=0;i<2;i++){const e=others[i]||t;homing(u,e,1400,()=>dealDamage(u,e,AD(u)*.5,'auto','phys'),col,4)}
    }
  }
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
  if(h.dead||h.stunT>0||h.stasisT>0||h.dash||h.forced||h.fearT>0||h.charmT>0||h.channelT>0||S.over)return false;
  if(k==='D'||k==='F'){
    const sp=spellOf(h,k);
    if(sp.recast?.(h)){emit('cast',{u:h,type:'dash'});return true}
    if(h.cds[k]>0||!sp.cast(h,x,y))return false;
    emit('cast',{u:h,type:sp===SPELLS.flash?'dash':sp===SPELLS.snowball?'shot':sp===SPELLS.ignite?'burn':sp===SPELLS.heal?'heal':'buff'});
    h.cds[k]=sp.cd*(h.flags.snowCraft&&sp===SPELLS.snowball?.5:1); // 雪玉職人：雪玉のクールダウン半分
    if(sp===SPELLS.flash)dashStrike(h);
    return true;
  }
  const ab=h.def.ab[k];
  if(ab.recast?.(h,x,y)){emit('cast',{u:h,type:'dash'});return true} // 時間内なら、クールダウン中でも使える2回目
  if(h.cds[k]>0)return false;
  if(k==='R'&&h.level<6)return false;
  const cost=costOf(h,k),hpCost=hpCostOf(h,k);
  if(h.mp<cost){if(h===S.player)addText(h.x,h.y-60,'マナが足りません','#7fb2ff',14);return false}
  if(hpCost&&h.hp<=hpCost){if(h===S.player)addText(h.x,h.y-60,'体力が足りません','#ff9d9d',14);return false}
  const boost=h.encore&&(k==='Q'||k==='W'),n0=S.projs.length,a0=S.aoes.length,d0=S.deploys.length,u0=S.units.length;
  const rec=h.kind==='hero'&&(S.casts||(k==='R'&&h===S.player))?{h,id:h.def.id,k,hero:0,any:0,ally:0,heal:0,healRaw:0,healSelf:0}:null;
  S.cur=rec;const r=ab.cast(h,x,y);S.cur=null;
  if(r===false)return false; // 対象がいないなど。マナもクールダウンも使わない
  if(rec&&S.casts)S.casts.push(rec);
  // 音は、出た効果の種類で鳴らし分ける
  emit('cast',{u:h,type:k==='R'?'ult':h.dash?'dash':S.projs.length>n0?'shot':S.aoes.length>a0||S.deploys.length>d0||S.units.length>u0?'area':'buff'});
  if(boost){scaleEffects(1.5,n0,a0,d0);h.encore=false}
  h.mp-=cost;h.hp-=hpCost;revealSelf(h);
  if(has(h,'spellblade'))h.blade=true;
  if(h.flags.corridor)for(const o of ['Q','W','E','R'])if(o!==k)h.cds[o]=Math.max(0,h.cds[o]-1); // 無限回廊：ほかのスキルのクールダウンが1秒縮む
  if(h.flags.shadow&&(h.augT.shadow||0)<=S.gameT){h.augT.shadow=S.gameT+10;shadowCast(h,k,x,y)}
  if(k==='Q'&&h.flags.double)later(.3,()=>{if(!h.dead)ab.cast(h,x,y)});
  h.cds[k]=cdOf(h,k)*(typeof r==='number'?r:1);return true;
}
// 影の分身：10秒ごとに分身が現れ、次に使ったスキルを真似して撃つ（ダメージ40%）。
// 分身は持ち主のコピー（Object.create）で、位置だけを持つ。ダッシュなど持ち主を動かす部分は再現しない
function shadowCast(h,k,x,y){
  const c=Object.create(h);c.cloneOf=h;c.flags={};c.auras=[];c.dash=null;c.channelT=0;c.x=h.x+rnd(-80,80);c.y=h.y+rnd(-80,80);
  burst(c.x,c.y,h.def.color,14);ring(c.x,c.y,h.def.color,60);
  later(.25,()=>{if(h.dead)return;try{h.def.ab[k].cast(c,x,y)}catch(e){}});
}
// アンコール：いま出たスキルの弾・範囲・設置物の、ダメージ・回復・シールドを倍にする
function scaleEffects(m,n0,a0,d0){
  const scale=(o,keys)=>{const c={...o};for(const k of keys)if(typeof c[k]==='number')c[k]*=m;return c};
  for(const p of S.projs.slice(n0))if(p.o)p.o=scale(p.o,['dmg','allyHeal']);
  for(const a of S.aoes.slice(a0))a.o=scale(a.o,['dmg','allyHeal','allyShield']);
  for(const d of S.deploys.slice(d0)){if(d.dmg)d.dmg*=m;if(d.heal)d.heal*=m}
}
export const hpCostOf=(h,k)=>h.def.hpCost?Math.round(h.maxHp*(h.def.ab[k].cost||0)):0;
export const costOf=(h,k)=>hasMana(h)?Math.round((h.def.ab[k].cost||0)*h.mods.costMul):0;
export function cdOf(h,k){let cd=h.def.ab[k].cd;if(k==='R')cd*=h.mods.rcd;return cd*100/(100+h.s.haste)}
/* ---------- 英雄の更新 ---------- */
function respawn(h){
  const at=h.revive;h.revive=null;
  h.dead=false;computeStats(h,true);h.hp=at?h.maxHp*.4:h.maxHp;h.mp=h.maxMp;h.x=at?at.x:h.team?W-150:150;h.y=at?at.y:MIDY+rnd(-80,80);h.stunT=h.rootT=h.slowT=0;h.target=null;h.moveTo=null;h.retreat=false;ring(h.x,h.y,TCOL[h.team],80);
  if(h===S.player)emit('respawn',{t:h})}
function updHero(h,dt){
  for(const k in h.cds)if(h.cds[k]>0)h.cds[k]-=dt;
  // ボットは、泉にいる間と倒れている間に買い物をする
  if(canShop(h)){if(!h.isPlayer){h.shopT-=dt;if(h.shopT<=0){h.shopT=1;botShop(h)}}}
  else h.undo.length=0;
  if(h.dead){h.respawnT-=dt;if(h.respawnT<=0)respawn(h);return}
  if(h.markT>0){h.markT-=dt;if(h.markT<=0)h.mark=null}
  gainXp(h,9*dt);heal(h,h.s.hpRegen*dt);h.mp=Math.min(h.maxMp,h.mp+h.s.mpRegen*dt);
  // 自陣の泉では回復しない（ランダムミッドと同じ）。敵の泉に入るとダメージ
  const enF=Math.abs(h.x-fountainX(1-h.team));
  if(enF<420)dealDamage(null,h,900*dt,'dot','true');
  if(h.dead)return;
  // オーグメントの周期効果
  if(h.flags.convert||h.flags.goldblessing){h.augT.recalc=(h.augT.recalc??.25)-dt;if(h.augT.recalc<=0){h.augT.recalc=.25;computeStats(h)}} // ゴールドや防御が変わるので、0.25秒ごとに計算し直す
  if(h.flags.quest&&!h.augT.questDone&&h.cs-h.augT.questBase>=100){h.augT.questDone=1;h.mods.ad+=40;h.mods.ap+=60;computeStats(h);ring(h.x,h.y,'#ffd54a',100);burst(h.x,h.y,'#ffd54a',30);if(h===S.player)addText(h.x,h.y-60,'百人斬り達成！','#ffd54a',20)}
  if(h.flags.familiar){h.augT.fam=(h.augT.fam??12)-dt;if(h.augT.fam<=0){h.augT.fam=12;for(let i=0;i<2;i++){const m=mkMinion(h.team,'melee',h.x+rnd(-30,30),h.y+rnd(-30,30));m.familiar=1}ring(h.x,h.y,TCOL[h.team],70)}}
  if(h.flags.snow){h.augT.snow=(h.augT.snow??2.5)-dt;if(h.augT.snow<=0){const e=S.HER.filter(e=>e.team!==h.team&&!e.dead&&dist(e,h)<900).sort((a,b)=>dist(a,h)-dist(b,h))[0];if(e){h.augT.snow=2.5;shot(h,e.x,e.y,{speed:1200,dist:950,w:26,heroOnly:1,dmg:40+.35*AD(h)+.3*AP(h),dtype:'magic',color:'#e8f6ff',snow:1})}else h.augT.snow=.3}}
  if(h.flags.orbit){h.orbA+=dt*3;const R=rad(h)+70;for(let i=0;i<3;i++){const a=h.orbA+i*2.094,ox=h.x+Math.cos(a)*R,oy=h.y+Math.sin(a)*R;for(const u of S.units){if(u.dead||u.team===h.team||isStruct(u))continue;if(Math.hypot(u.x-ox,u.y-oy)<rad(u)+16&&(h.orbHit[u.id]||0)<S.gameT){h.orbHit[u.id]=S.gameT+.6;dealDamage(h,u,25+.25*AD(h)+.2*AP(h),'skill','magic');burst(ox,oy,'#fff4b0',4)}}}}
  itemTick(h,dt);updateAuras(h,dt);
  if(bsum(h,'hunt')>0){
    const sp=Math.hypot(h.vx,h.vy);
    h.huntOn=sp>20&&S.HER.some(e=>e.team!==h.team&&!e.dead&&e.hp<=e.maxHp*.5&&dist(e,h)<1200&&(e.x-h.x)*h.vx+(e.y-h.y)*h.vy>0);
  }else h.huntOn=false;
  if(h.guard&&(h.guard.t-=dt)<=0)h.guard=null;
  if(h.def.track){h.histT-=dt;if(h.histT<=0){h.histT=.25;h.hist.push({x:h.x,y:h.y,hp:h.hp});if(h.hist.length>13)h.hist.shift()}}
  if(h.stasisT>0)return;
  if(h.channelT>0){h.channelT-=dt;return}
  if(involuntary(h,dt))return;
  if(h.dash){S.cur=h.dash.cast||null;doDash(h,dt);S.cur=null;return}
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
  if(o.dmg){for(const u of S.units){if(u.dead||u.team===h.team||isStruct(u)||ds.hit.has(u))continue;if(dist(u,h)<rad(u)+rad(h)+(o.w||0)){ds.hit.add(u);dealDamage(h,u,o.dmg,'skill',o.dtype);skillHit(h,u,o);burst(u.x,u.y,h.def.color,8);if(o.stopOnHit){endDash(h);return}}}}
}
// 疾風突き：ダッシュか瞬歩の後、2秒間 移動速度+20%、次の通常攻撃に攻撃力100%の追加ダメージ
function dashStrike(h){if(h.kind!=='hero'||!h.flags.dashStrike)return;buffU(h,{ms:.2},2,'dashstrike');h.strike=S.gameT+6}
function endDash(h){const ds=h.dash;h.dash=null;dashStrike(h);ds.o.onEnd?.(h,ds.follow);if(ds.snowTo&&h.isPlayer&&!ds.snowTo.dead&&ds.snowTo.kind==='hero'){h.target=ds.snowTo;h.autoAcq=false}}
/* ---------- ミニオン・タワー ---------- */
function updMinion(m,dt){
  m.atkCd-=dt;if(involuntary(m,dt))return;if(m.stunT>0)return;
  m.aiT-=dt;
  if(m.aiT<=0||!validTarget(m,m.target)){m.aiT=.3;const t=nearestEnemy(m,480,true);m.target=t;
    if(!t)m.moveTo={x:m.team?40:W-40,y:m.laneY}}
  if(m.target&&dist(m,m.target)>620)m.target=null;
  act(m,dt);
}
function updTurret(t,dt){
  t.life-=dt;t.atkCd-=dt;
  if(t.life<=0){t.dead=true;burst(t.x,t.y,t.turret.color,10);return}
  if(t.atkCd>0)return;
  const o=t.turret;let b=null,bd=o.range;
  for(const u of S.units){if(!isMob(u)||u.dead||u.team===t.team||u.kind==='turret')continue;const d=dist(t,u)-rad(u);if(d<bd){bd=d;b=u}}
  if(b){t.atkCd=o.as;t.face=Math.atan2(b.y-t.y,b.x-t.x);homing(t,b,1200,()=>dealDamage(t.owner,b,o.dmg(t.owner),'dot',o.dtype),o.color,6)}
}
// 塔の弾の色：段階が上がるほど濃くなる（青と赤）
const STACK_COL=[['#8cc6ff','#4aa3ff','#1f6fff','#0a3cd8'],['#ffa0a0','#ff5a5a','#ff2a2a','#c80000']];
function updTower(tw,dt){
  if(tw.dead)return;tw.atkCd-=dt;tw.aggroT-=dt;
  if(tw.stack&&S.gameT-tw.stackT>TUNE.towerStackReset){tw.stack=0;tw.gen=(tw.gen||0)+1}
  const inR=u=>u&&!u.dead&&dist(u,tw)<tw.range+rad(u)&&canSee(tw.team,u); // 見えない英雄やミニオンは狙わない
  if(tw.target&&(!inR(tw.target)||(tw.target.kind==='hero'&&tw.aggroT<=0&&S.units.some(m=>m.kind==='minion'&&m.team!==tw.team&&inR(m)))))tw.target=null;
  if(!tw.target){let b=null,bd=1e9;for(const u of S.units)if(u.kind==='minion'&&u.team!==tw.team&&inR(u)){const d=dist(u,tw);if(d<bd){bd=d;b=u}}
    if(!b)for(const u of S.HER)if(u.team!==tw.team&&inR(u)){const d=dist(u,tw);if(d<bd){bd=d;b=u}}tw.target=b}
  if(tw.target!==tw.lastTgt){tw.lastTgt=tw.target;tw.stack=0;tw.gen=(tw.gen||0)+1; // 狙いを変えたら、上がった分は戻る
    if(tw.target&&tw.target===S.player)emit('towerwarn',{u:tw,t:tw.target})}
  if(tw.target&&tw.atkCd<=0){tw.atkCd=.9;const t=tw.target;
    // 英雄には、同じ相手に続けて当てるほど強くなる（段階は弾の色と大きさで分かる）。ミニオンには、種類によらず同じダメージ
    const hero=t.kind==='hero',st=hero?tw.stack||0:0,gen=tw.gen; // 戻したあとに、古い弾が当たって段階を上げないように、世代を持たせる
    emit('towershot',{u:tw,t});
    homing(tw,t,1100,()=>{
      if(!hero)dealDamage(tw,t,TUNE.towerMinionDmg*(1+.08*S.gameT/60),'auto','true');
      else{dealDamage(tw,t,(TUNE.towerDmg+TUNE.towerDmgPerMin*S.gameT/60)*(1+TUNE.towerStackUp*st),'auto','phys');if(tw.gen===gen){tw.stack=Math.min(TUNE.towerStackMax,st+1);tw.stackT=S.gameT}}
    },STACK_COL[tw.team][st],9+2*st)}
}
/* ---------- 物理 ---------- */
export function clampPos(u){
  const r=rad(u);u.x=clamp(u.x,30,W-30);u.y=clamp(u.y,LT+r,LB-r);
  const c=u.cage; // 檻の中の2人は外へ出られない
  if(c&&c.t>0){const dx=u.x-c.x,dy=u.y-c.y,d=Math.hypot(dx,dy),m=c.r-r;if(d>m&&d>0){u.x=c.x+dx/d*m;u.y=c.y+dy/d*m}}
}
function separate(){
  const mov=S.units.filter(u=>!u.dead&&!isStruct(u)&&u.kind!=='turret'),st=S.units.filter(u=>(isStruct(u)||u.kind==='turret')&&!u.dead);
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
  updVision();
  for(const u of S.units){u.px=u.x;u.py=u.y}
  for(let i=S.timers.length-1;i>=0;i--){const t=S.timers[i];t.t-=dt;if(t.t<=0){S.timers.splice(i,1);S.cur=t.cast||null;t.fn();S.cur=null}}
  if(S.gameT>=S.nextWave){
    S.nextWave+=25;S.wave++;
    // 3ウェーブに1回、大砲ミニオンが加わる
    const types=['melee','melee','melee',...(S.wave%3===0?['cannon']:[]),'caster','caster','caster'];
    for(const tm of [0,1])types.forEach((type,i)=>later(i*.35,()=>{if(!S.over)mkMinion(tm,type)}));
  }
  for(const h of S.HER)addGold(h,GOLD.perSec*dt);
  for(const u of S.units){
    if(u.stunT>0)u.stunT-=dt;if(u.rootT>0)u.rootT-=dt;if(u.fearT>0)u.fearT-=dt;if(u.charmT>0)u.charmT-=dt;
    for(const k in u.marks)if((u.marks[k].t-=dt)<=0)delete u.marks[k];
    if(u.slowT>0){u.slowT-=dt;if(u.slowT<=0)u.slowA=0}
    if(u.burn&&!u.dead){const b=u.burn;b.tick-=dt;if(b.tick<=0){b.tick+=IGNITE.duration/IGNITE.ticks;if(--b.left<=0)u.burn=null;dealDamage(b.src,u,b.dmg,'dot','true')}}
    if(u.woundT>0)u.woundT-=dt;if(u.chillT>0)u.chillT-=dt;if(u.stasisT>0)u.stasisT-=dt;
    // 業火の魔導書の燃焼
    if(u.dot&&!u.dead){const o=u.dot;o.tick-=dt;o.t-=dt;if(o.tick<=0){o.tick+=.5;if(o.t<=.01)u.dot=null;dealDamage(o.src,u,u.maxHp*(o.pct||.005),'dot','magic')}}
    if(u.shieldT>0){u.shieldT-=dt;if(u.shieldT<=0)u.shield=0}
    for(let i=u.buffs.length-1;i>=0;i--){u.buffs[i].t-=dt;if(u.buffs[i].t<=0)u.buffs.splice(i,1)}
  }
  for(const u of S.units.slice()){if(u.dead&&u.kind!=='hero')continue;if(u.kind==='hero')updHero(u,dt);else if(u.kind==='minion')updMinion(u,dt);else if(u.kind==='tower')updTower(u,dt);else if(u.kind==='turret')updTurret(u,dt)}
  for(let i=S.projs.length-1;i>=0;i--){const p=S.projs[i];S.cur=p.cast||null;
    if(p.kind==='home'){const t=p.tgt;if(t.dead){S.projs.splice(i,1);continue}const dx=t.x-p.x,dy=t.y-p.y,d=Math.hypot(dx,dy),s=p.speed*dt;if(d<=s+rad(t)*.5){S.projs.splice(i,1);p.onHit();continue}p.x+=dx/d*s;p.y+=dy/d*s;continue}
    const s=Math.hypot(p.vx,p.vy)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.left-=s;let done=false;
    if(p.left<=0){if(p.o.boomerang&&!p.back){p.back=true;p.hit.clear();p.left=1e9}else done=true}
    if(p.back){ // 往復する弾：持ち主のもとへ戻る
      const o=p.src,dx=o.x-p.x,dy=o.y-p.y,d=Math.hypot(dx,dy)||1;
      if(o.dead||d<40)done=true;else{p.vx=dx/d*p.o.speed;p.vy=dy/d*p.o.speed}
    }
    if(p.o.allyHeal)for(const u of S.HER)if(u.team===p.team&&u!==p.src&&!u.dead&&!p.hit.has(u)&&Math.hypot(u.x-p.x,u.y-p.y)<rad(u)+p.o.w/2){p.hit.add(u);heal(u,p.o.allyHeal,p.src)}
    if(Math.random()<.5)S.parts.push({x:p.x,y:p.y,vx:0,vy:0,life:.2,max:.2,color:p.o.color,size:p.o.w*.25});
    for(const u of S.units){if(done)break;if(u.dead||u.team===p.team||isStruct(u)||p.hit.has(u))continue;if(p.o.heroOnly&&u.kind!=='hero')continue;
      if(Math.hypot(u.x-p.x,u.y-p.y)<rad(u)+p.o.w/2){p.hit.add(u);dealDamage(p.src,u,p.o.dmg,'skill',p.o.dtype);skillHit(p.src,u,p.o);if(p.o.onHit)p.o.onHit(u);burst(p.x,p.y,p.o.color,8);if(!p.o.pierce)done=true}}
    if(done)S.projs.splice(i,1);
  }
  S.cur=null;
  for(let i=S.aoes.length-1;i>=0;i--){const a=S.aoes[i];S.cur=a.cast||null;a.t-=dt;if(a.t<=0){trigAoe(a);a.ticks--;if(a.ticks>0)a.t=a.o.interval;else S.aoes.splice(i,1)}}
  S.cur=null;
  updateMech(dt);
  separate();
  for(const u of S.units){u.vx=(u.x-u.px)/dt;u.vy=(u.y-u.py)/dt}
  for(const r of S.relics){if(r.t>S.gameT)continue;for(const h of S.HER)if(!h.dead&&Math.hypot(h.x-r.x,h.y-r.y)<rad(h)+22){heal(h,h.maxHp*.18);h.mp=Math.min(h.maxMp,h.mp+h.maxMp*.15);r.t=S.gameT+40;burst(r.x,r.y,'#7dffb0',18);break}}
  for(let i=S.parts.length-1;i>=0;i--){const p=S.parts[i];p.life-=dt;if(p.life<=0){S.parts.splice(i,1);continue}if(p.vx!==undefined){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.92;p.vy*=.92}}
  for(let i=S.texts.length-1;i>=0;i--){const t=S.texts[i];t.life-=dt;t.y-=40*dt;if(t.life<=0)S.texts.splice(i,1)}
  S.units=S.units.filter(u=>!(u.dead&&(u.kind==='minion'||u.kind==='turret')));
}
