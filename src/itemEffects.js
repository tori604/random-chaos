// アイテムの固有効果
import { dist, S } from './state.js';
import { AD, AP, isStruct } from './util.js';
import { ITEMS, ACTIVE } from './items.js';
import { dealDamage, shieldU, buffU, computeStats, burst, ring, pushAway, aoe } from './combat.js';
import { emit } from './events.js';

export const has=(u,p)=>!!u?.passives?.has(p);

// 持っているアイテムの能力値の合計と、固有効果の一覧
export function itemStats(h){
  const sum={},passives=new Set();
  for(const id of h.items){
    const it=ITEMS[id];
    for(const k in it.stats)sum[k]=(sum[k]||0)+it.stats[k];
    for(const p of it.p)passives.add(p);
  }
  h.passives=passives;
  return sum;
}

// 回復を減らす効果（焼印と同じ仕組み。重ねず、いちばん強いものだけ）
export function wound(u,t=3){if(u.kind==='hero')u.woundT=Math.max(u.woundT||0,t)}

// 香炉：味方を回復・シールドしたとき
export function onAllyAid(src,u){
  if(!has(src,'censer')||src===u||u.kind!=='hero')return;
  u.buffs=u.buffs.filter(b=>!b.m.censer);
  buffU(u,{as:.2,autoDmg:.1,censer:1},6);
}

export function onSkillHit(src,t){
  if(has(src,'woundSkill'))wound(t);
  if(has(src,'burnbook'))t.dot={src,t:3,tick:.5};
  else if(src.flags.burnaug&&(!t.dot||t.dot.src!==src))t.dot={src,t:3,tick:.5,pct:.004}; // 燃え広がる炎：3秒間、毎秒 最大体力の0.8%
  if(src.flags.storm&&S.gameT-(src.augT.stormLast??-1)>.08){ // 魔力の嵐：スキルを3回当てるごと（同時に当たった複数の敵は1回）に、周りへ魔力60%の衝撃波
    src.augT.stormLast=S.gameT;
    if((src.augT.storm=(src.augT.storm||0)+1)>=3){src.augT.storm=0;aoe(src,src.x,src.y,{r:240,delay:0,dmg:.6*AP(src),dtype:'magic',color:'#b58cff'})}
  }
  if(src.flags.shock&&!(t.shockT>S.gameT)){t.shockT=S.gameT+4;pushAway(t,src,110)} // 衝撃波：少し押し返す（同じ敵には4秒に1回）
  if(has(src,'tear')&&src.tearMana<360&&S.gameT>=src.tearNext){src.tearNext=S.gameT+1;src.tearMana+=6;computeStats(src)}
}

// 通常攻撃が当たったときの追加効果
export function onAutoHit(u,t){
  if(has(u,'woundAuto'))wound(t);
  if(u.blade){u.blade=false;dealDamage(u,t,2*AD(u),'item','phys')}
  const others=(r,n)=>S.units.filter(e=>e!==t&&(e.kind==='hero'||e.kind==='minion')&&!e.dead&&e.team!==u.team&&dist(e,t)<r).sort((a,b)=>dist(a,t)-dist(b,t)).slice(0,n);
  if(has(u,'cleave')&&!isStruct(t))for(const e of others(200,99))dealDamage(u,e,AD(u)*.6,'item','phys');
  if(has(u,'storm')&&++u.stormCount%5===0){
    let px=u.x,py=u.y;
    const list=isStruct(t)?others(450,5):[t,...others(450,4)];
    for(const e of list){S.parts.push({bolt:1,x:px,y:py,x2:e.x,y2:e.y,life:.25,max:.25,color:'#d9f3ff'});px=e.x;py=e.y;dealDamage(u,e,40+.3*AD(u),'item','magic')}
  }
}

// 時間で働く効果（生きている間だけ）
export function itemTick(h,dt){
  const near=r=>S.units.filter(e=>(e.kind==='hero'||e.kind==='minion')&&!e.dead&&e.team!==h.team&&dist(e,h)<r+e.r);
  if(has(h,'sunfire')){h.sunT-=dt;if(h.sunT<=0){h.sunT=1;for(const e of near(280))dealDamage(h,e,15+.012*h.maxHp,'item','magic')}}
  if(has(h,'frostheart')){h.frostT-=dt;if(h.frostT<=0){h.frostT=.3;for(const e of near(350))e.chillT=.4}}
  if(has(h,'eternity')&&h.eternal<20){h.eternalT+=dt;if(h.eternalT>=30){h.eternalT=0;h.eternal++;computeStats(h)}}
}

// 「使用」のあるアイテム。slot は 0〜5
export function useItem(h,slot){
  const it=ITEMS[h.items[slot]],p=it?.p.find(k=>ACTIVE[k]);
  if(!p||h.dead||h.stasisT>0||S.over||(h.itemCd[p]||0)>S.gameT)return false;
  if(p==='stasis'){emit('cast',{u:h,type:'shield'});h.stasisT=2.5;h.dash=null;h.target=null;h.moveTo=null;ring(h.x,h.y,'#ffe08a',70)}
  else{
    for(const a of S.HER)if(a.team===h.team&&!a.dead&&dist(a,h)<500){shieldU(a,150+15*h.level,2.5,h);burst(a.x,a.y,'#ffe6a8',10)}
    ring(h.x,h.y,'#ffe6a8',500);
  }
  h.itemCd[p]=S.gameT+ACTIVE[p].cd;
  return true;
}
