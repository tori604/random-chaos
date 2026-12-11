// サブスペル（D と F に入れる2つ）
// cast は成功したら true を返す。false のときはクールダウンに入らない
import { S, dist } from './state.js';
import { rad, clampRange, canSee } from './util.js';
import { shot, dash, heal, buffU, burst, ring, addText, clampPos } from './combat.js';

export const IGNITE={range:600,aim:220,duration:5,ticks:10,total:h=>70+20*h.level,healCut:.4};

export const SPELLS={
  flash:{name:'瞬歩',kana:'しゅんぽ',color:'#ffe98a',cd:60,
    desc:()=>'マウス方向へ最大420の距離を瞬時に移動する。',
    cast(h,x,y){
      const p=clampRange(h,x,y,420);
      burst(h.x,h.y,'#ffe98a',14);h.x=p.x;h.y=p.y;clampPos(h);burst(h.x,h.y,'#ffe98a',14);
      return true;
    }},
  ghost:{name:'疾駆',kana:'しっく',color:'#9fd8ff',cd:60,
    desc:()=>'10秒間、移動速度が30%上がる。',
    cast(h){buffU(h,{ms:.3,ghost:1},10);ring(h.x,h.y,'#9fd8ff',70);return true}},
  heal:{name:'治癒',kana:'ちゆ',color:'#7dffb0',cd:60,
    desc:h=>`自分の最大体力の15%（${Math.round(h.maxHp*.15)}）を回復する。`,
    cast(h){heal(h,h.maxHp*.15);burst(h.x,h.y,'#7dffb0',20);ring(h.x,h.y,'#7dffb0',70);return true}},
  ignite:{name:'焼印',kana:'やきいん',color:'#ff8a3d',cd:60,
    desc:h=>`指した敵英雄（射程${IGNITE.range}）を燃やし、${IGNITE.duration}秒かけて計${IGNITE.total(h)}の確定ダメージ。燃えている間、回復量を40%減らす。`,
    cast(h,x,y){
      // 指した場所にいちばん近い、射程内の敵英雄を選ぶ
      let t=null,bd=IGNITE.aim;
      for(const e of S.HER){
        if(e.dead||e.team===h.team||!canSee(h.team,e)||dist(h,e)>IGNITE.range+rad(e))continue;
        const d=Math.hypot(e.x-x,e.y-y);
        if(d<bd){bd=d;t=e}
      }
      if(!t){if(h===S.player)addText(h.x,h.y-60,'射程内の敵英雄を指してください','#ffb37d',14);return false}
      t.burn={src:h,dmg:IGNITE.total(h)/IGNITE.ticks,left:IGNITE.ticks,tick:IGNITE.duration/IGNITE.ticks};
      burst(t.x,t.y,'#ff8a3d',22);ring(t.x,t.y,'#ff8a3d',80);
      return true;
    }},
  snowball:{name:'雪玉',color:'#f4fbff',cd:40,
    desc:h=>`雪玉を投げて ${(20+10*h.level)*(h.flags?.snowCraft?2:1)} の確定ダメージ。命中から3秒以内にもう一度押すと、その敵へ飛びつく。`,
    cast(h,x,y){shot(h,x,y,{speed:1300,dist:1300,w:28,dmg:(20+10*h.level)*(h.flags?.snowCraft?2:1),dtype:'true',color:'#f4fbff',snow:1,onHit:t=>{h.mark=t;h.markT=3}});return true},
    // 命中後の再使用（クールダウン中でも使える）
    recast(h){
      if(!(h.markT>0&&h.mark&&!h.mark.dead))return false;
      dash(h,h.mark.x,h.mark.y,{speed:1600,follow:h.mark});h.dash.snowTo=h.mark;h.markT=0;h.mark=null;
      return true;
    }},
};
export const SPELL_IDS=Object.keys(SPELLS);
export const spellOf=(h,k)=>SPELLS[h.spells[k==='D'?0:1]];
// その英雄が指定のスペルを入れているキー（持っていなければ null）
export const spellKey=(h,id)=>h.spells[0]===id?'D':h.spells[1]===id?'F':null;
