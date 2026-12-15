// ゴールド：時間経過、ミニオン、英雄キルと賞金首、タワープレート
import { rnd, dist, S } from './state.js';
import { addText } from './combat.js';
import { emit } from './events.js';

export const GOLD={
  start:1400,perSec:4,
  kill:300,bountyStep:100,bountyMax:700,penaltyStep:50,killMin:100,assistRate:.5,
  plate:150,plates:5,towerTeam:100,towerLast:150,
  // [とどめ, とどめ以外の下限, 上限]
  minion:{melee:[20,6,8],caster:[17,6,8],cannon:[35,12,12]},
};
export const NEAR=1000; // 経験値と同じ範囲

export function addGold(h,a){h.gold+=a;h.earned+=a}
const nearby=(team,t)=>S.HER.filter(h=>h.team===team&&!h.dead&&dist(h,t)<NEAR);

// とどめを取った英雄は満額。ほかの近くの味方（ミニオンや塔がとどめなら全員）は少額
export function minionGold(t,src){
  if(t.familiar)return; // 使い魔はゴールドにもCSにもならない
  const [last,lo,hi]=GOLD.minion[t.type];
  const hitter=src&&src.kind==='hero'&&src.team!==t.team?src:null;
  if(hitter){
    const g=Math.round(last*(hitter.flags.lh?1.5:1)); // 小銭拾い：ラストヒットのゴールド+50%
    addGold(hitter,g);hitter.cs++;
    if(hitter===S.player){emit('coin',{t:hitter});addText(t.x,t.y-30,'+'+g,'#ffd54a',18)}
  }
  for(const h of nearby(1-t.team,t))if(h!==hitter)addGold(h,Math.round(rnd(lo-.49,hi+.49)));
}

// いま倒したらもらえる額。連続キル中は増え、連続デス中は減る
export function bountyOf(v){
  let g=GOLD.kill;
  if(v.streak>=2)g+=Math.min(GOLD.bountyMax,GOLD.bountyStep*(v.streak-1));
  if(v.deathStreak>=2)g=Math.max(GOLD.killMin,g-GOLD.penaltyStep*(v.deathStreak-1));
  return g;
}
export function heroGold(victim,killer,assists){
  const g=bountyOf(victim);
  if(killer){
    addGold(killer,g);killer.streak++;killer.deathStreak=0;
    if(killer===S.player){emit('coin',{t:killer});addText(victim.x,victim.y-30,'+'+g,'#ffd54a',22)}
  }
  for(const a of assists)addGold(a,Math.round(g*GOLD.assistRate/assists.length));
  victim.streak=0;victim.deathStreak++;
}

// 外側・内側タワーは、体力が20%減るごとにプレートが1枚割れる
export function towerPlates(t){
  const broken=Math.min(GOLD.plates,Math.floor((1-Math.max(0,t.hp)/t.maxHp)*GOLD.plates+1e-9));
  while(t.plates<broken){
    t.plates++;
    const list=nearby(1-t.team,t);
    for(const h of list){
      const g=Math.round(GOLD.plate/list.length);addGold(h,g);
      if(h===S.player){emit('coin',{t:h});addText(t.x,t.y-60,'プレート +'+g,'#ffd54a',16)}
    }
  }
}
export function towerGold(t,src){
  for(const h of S.HER)if(h.team!==t.team)addGold(h,GOLD.towerTeam);
  if(src&&src.kind==='hero'&&src.team!==t.team)addGold(src,GOLD.towerLast);
}
