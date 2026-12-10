// ドンガ・カノン・ネジマキ・ヴィンセント
import { SP, clampRange, later, rnd, dist, S, shieldU, buffU, heal, burst, ring, shot, aoe, dash, homing, dealDamage, applySlow, clampPos,
  enemiesIn, pickAlly, addAura, placeTurret, deploy, st } from './common.js';

export const BATCH1=[
{id:'donga',name:'ドンガ',title:'雷鎚の巨人',role:'タンク',glyph:'雷',color:'#ffe066',dmgType:'phys',curve:[48,8],
 ...st(710,110,0,0,62,3.5,.63,.02,37,5,32,2,335,150,2,0),r:26,ab:{
 Q:{name:'雷鎚投げ',cd:7,cost:0,desc:'鎚を投げ、最初の敵に 60＋80%攻撃力 と、1.5秒の35%スロウ。',ai:{type:'shot',range:700,speed:1300},
  cast(h,x,y){shot(h,x,y,{speed:1300,dist:700,w:36,dmg:60+.8*SP(h),slow:[.35,1.5],color:'#ffe066'})}},
 W:{name:'帯電',cd:12,cost:0,desc:'4秒間、周りの敵に毎秒 35＋35%攻撃力。',ai:{type:'self',range:230},
  cast(h){
    const d=35+.35*SP(h);
    ring(h.x,h.y,'#ffe066',230);
    addAura(h,{t:4,every:1,fn:u=>{ring(u.x,u.y,'#ffe066',230);for(const e of enemiesIn(u,u.x,u.y,230))dealDamage(u,e,d,'skill')}});
  }},
 E:{name:'地響き跳び',cd:10,cost:0,desc:'指定した地点へ跳び、着地点の周りに 60＋70%攻撃力 と0.75秒スタン。',ai:{type:'dash',range:550},
  cast(h,x,y){const d=60+.7*SP(h);dash(h,x,y,{dist:550,speed:1500,onEnd:u=>aoe(u,u.x,u.y,{r:240,delay:0,dmg:d,stun:.75,color:'#ffe066'})})}},
 R:{name:'万雷',cd:70,cost:0,desc:'1.2秒後、自分の周りの広い範囲に雷を落とし、140＋100%攻撃力 と1秒スタン。',ai:{type:'self',range:380,ult:1},
  cast(h){aoe(h,h.x,h.y,{r:400,delay:1.2,dmg:140+1.0*SP(h),stun:1,color:'#fff27a'})}}}},

{id:'cannon',name:'カノン',title:'鋼鉄の砲撃手',role:'マークスマン',glyph:'砲',color:'#9aa7b8',dmgType:'phys',curve:[60,11],
 ...st(573,94,330,35,58,3,.64,.03,25,4.5,30,1.3,325,357,1.2,1.6),r:22,proj:'#ffd9a0',ab:{
 Q:{name:'榴弾',cd:6,cost:50,desc:'指定した地点に砲弾を撃ち、0.6秒後に範囲へ 53＋80%攻撃力。',ai:{type:'aoe',range:700},
  cast(h,x,y){const p=clampRange(h,x,y,700);aoe(h,p.x,p.y,{r:150,delay:.6,dmg:53+.8*SP(h),color:'#ffb347'})}},
 W:{name:'設置砲台',cd:14,cost:70,desc:'その場に砲台を置く。8秒間、近くの敵を自動で撃つ（1発 20＋30%攻撃力）。砲台は壊せる。',ai:{type:'aoe',range:420},
  cast(h,x,y){const p=clampRange(h,x,y,350);placeTurret(h,p.x,p.y,{id:'cannon',hp:350,life:8,as:.9,range:420,dmg:o=>20+.3*SP(o),dtype:'phys',color:'#9aa7b8',max:1})}},
 E:{name:'反動ジャンプ',cd:10,cost:50,desc:'マウスと逆方向へ跳び、元いた場所で 36＋45%攻撃力 の小さな爆発。',ai:{type:'escape',invert:1},
  cast(h,x,y){aoe(h,h.x,h.y,{r:150,delay:0,dmg:36+.45*SP(h),color:'#ffb347'});dash(h,2*h.x-x,2*h.y-y,{dist:330,speed:1500})}},
 R:{name:'一斉砲撃',cd:60,cost:100,desc:'3秒間、マウス方向の扇形に砲弾を連射（1発 22＋31%攻撃力）。',ai:{type:'shot',range:800,speed:1500},
  cast(h,x,y){
    const a=Math.atan2(y-h.y,x-h.x)||0;h.face=a;
    for(let i=0;i<15;i++)later(i*.2,()=>{
      if(h.dead||h.stunT>0)return;
      const s=a+rnd(-.28,.28);
      shot(h,h.x+Math.cos(s)*100,h.y+Math.sin(s)*100,{speed:1500,dist:820,w:36,dmg:22+.31*SP(h),color:'#ffcf70'});
    });
  }}}},

{id:'nejimaki',name:'ネジマキ',title:'時計仕掛けの人形使い',role:'メイジ',glyph:'歯',color:'#d9a05b',dmgType:'magic',ap:54,apg:11,track:true,
 ...st(575,100,440,28,51,3,.64,.02,19,4.7,30,1.3,330,329,1.1,1.9),r:21,proj:'#ffd9a0',ab:{
 Q:{name:'歯車弾',cd:5,cost:45,desc:'歯車を投げ、55＋80%魔力。当たると近くの別の敵へ1回跳ね返る（35＋50%魔力）。',ai:{type:'shot',range:750,speed:1300},
  cast(h,x,y){
    shot(h,x,y,{speed:1300,dist:750,w:30,dmg:55+.8*SP(h),color:'#d9a05b',onHit:u=>{
      const n=S.units.find(e=>e!==u&&!e.dead&&e.team!==h.team&&(e.kind==='hero'||e.kind==='minion')&&dist(e,u)<450);
      if(n){const d=35+.5*SP(h);homing(h,n,1100,()=>dealDamage(h,n,d,'skill'),'#d9a05b',6)}
    }});
  }},
 W:{name:'人形の行進',cd:12,cost:70,desc:'人形を置く。人形は近くの敵へ歩いていき、触れると 80＋60%魔力 で爆発する（7秒）。',ai:{type:'aoe',range:600},
  cast(h,x,y){const p=clampRange(h,x,y,150);deploy({type:'doll',owner:h,team:h.team,x:p.x,y:p.y,t:7,speed:260,dmg:80+.6*SP(h),dtype:'magic',color:'#d9a05b'})}},
 E:{name:'巻き戻し',cd:20,cost:60,desc:'3秒前の位置へ戻り、その間に失った体力の半分を取り戻す。',ai:{type:'selfDef'},
  cast(h){
    const old=h.hist[0];
    if(!old)return false;
    const lost=Math.max(0,old.hp-h.hp);
    burst(h.x,h.y,'#d9a05b',14);h.dash=null;h.x=old.x;h.y=old.y;clampPos(h);burst(h.x,h.y,'#d9a05b',14);ring(h.x,h.y,'#ffe0a0',70);
    heal(h,lost/2);
  }},
 R:{name:'時計塔の鐘',cd:70,cost:100,desc:'0.5秒後、指定した範囲の敵の時間を止める（1.5秒スタン、40＋30%魔力）。',ai:{type:'aoe',range:750,ult:1},
  cast(h,x,y){const p=clampRange(h,x,y,750);aoe(h,p.x,p.y,{r:300,delay:.5,dmg:40+.3*SP(h),stun:1.5,color:'#ffe0a0'})}}}},

{id:'vincent',name:'ヴィンセント',title:'銀盆の執事',role:'サポート',glyph:'盆',color:'#d8dce6',dmgType:'magic',ap:48,apg:10,
 ...st(590,100,380,30,52,3,.63,.02,23,4.5,30,1.3,335,270,1.2,2),r:21,proj:'#eef2ff',ab:{
 Q:{name:'銀盆投げ',cd:7,cost:50,desc:'銀盆をブーメランのように投げる。行きと帰りの両方で 50＋70%魔力。',ai:{type:'shot',range:600,speed:1100},
  cast(h,x,y){shot(h,x,y,{speed:1100,dist:600,w:44,dmg:50+.7*SP(h),pierce:1,boomerang:1,color:'#eef2ff'})}},
 W:{name:'ティータイム',cd:14,cost:70,desc:'紅茶を置く。拾った味方英雄は 70＋70%魔力 回復し、3秒間少し足が速くなる（15秒）。',ai:{type:'heal',range:380},
  cast(h,x,y){const p=clampRange(h,x,y,250);deploy({type:'tea',owner:h,team:h.team,x:p.x,y:p.y,t:15,heal:70+.7*SP(h),color:'#ffd1a0'})}},
 E:{name:'おもてなし',cd:14,cost:60,desc:'味方英雄のもとへ駆けつけ、その味方に 70＋70%魔力 のシールド（2.5秒）。',ai:{type:'ally',range:800,self:false,hp:.85},
  cast(h,x,y){
    const a=pickAlly(h,x,y,800,false);
    if(!a)return false;
    const sh=70+.7*SP(h);
    dash(h,a.x,a.y,{speed:1400,follow:a,onEnd:(u,t)=>{if(t&&!t.dead)shieldU(t,sh,2.5,u)}});
  }},
 R:{name:'総出の給仕',cd:75,cost:100,desc:'4秒間、周りの味方英雄の攻撃速度+30%・移動速度+25%、周りの敵は30%スロウ。',ai:{type:'allyBuff'},
  cast(h){
    const tick=u=>{
      ring(u.x,u.y,'#d8dce6',500);
      for(const a of S.HER)if(a.team===u.team&&!a.dead&&dist(a,u)<500)buffU(a,{as:.3,ms:.25},.8,'serve');
      for(const e of enemiesIn(u,u.x,u.y,500))applySlow(e,.3,.8);
    };
    tick(h);addAura(h,{t:4,every:.5,fn:tick});
  }}}},
];
