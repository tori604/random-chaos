// リンドウ・ガロウ・ステラ・ブロック
import { applySlow } from '../combat.js';
import { SP, clampRange, later, dist, S, shieldU, buffU, heal, burst, ring, shot, aoe, dash, dealDamage,
  pickEnemy, pickAlly, sector, addMark, marksOf, detonate, deploy, st } from './common.js';

export const BATCH2=[
{id:'rindou',name:'リンドウ',title:'花守りの剣士',role:'ファイター',glyph:'花',color:'#ff7aa8',dmgType:'phys',curve:[60,10],
 ...st(721,114,0,0,66,3.5,.67,.03,35,4.8,32,2,340,160,1.9,0),r:23,ab:{
 Q:{name:'花吹雪',cd:6,cost:0,desc:'前方の扇形を斬り、68＋95%攻撃力。当たった敵に「花の刻印」を付ける（6秒）。',ai:{type:'self',range:280},
  cast(h,x,y){sector(h,x,y,{len:280,ang:.7,dmg:68+.95*SP(h),mark:{key:'flower',t:6},color:'#ff9ec7'})}},
 W:{name:'根張り',cd:12,cost:0,desc:'2秒間、受けるダメージを30%減らす。終わると周りの敵を0.75秒拘束。',ai:{type:'selfDef'},
  cast(h){
    buffU(h,{dr:.3},2,'root');ring(h.x,h.y,'#9fe0a0',70);
    later(2,()=>{if(!h.dead)aoe(h,h.x,h.y,{r:260,delay:0,root:.75,color:'#9fe0a0'})});
  }},
 E:{name:'一輪挿し',cd:9,cost:0,desc:'刻印の付いた敵へ跳び、刻印を起爆して 85＋105%攻撃力。',ai:{type:'mark',key:'flower',range:700},
  cast(h,x,y){
    const list=marksOf(h,'flower',700).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));
    const t=list[0];
    if(!t)return false;
    const d=85+1.05*SP(h);
    dash(h,t.x,t.y,{speed:1700,follow:t,onEnd:(u,tg)=>{if(tg&&!tg.dead&&detonate(tg,'flower'))dealDamage(u,tg,d,'skill')}});
  }},
 R:{name:'満開',cd:70,cost:0,desc:'周りの刻印をすべて起爆し、1つにつき 72＋72%攻撃力。起爆した数に応じて 70＋50%攻撃力 ずつ回復。',ai:{type:'self',range:600,ult:1},
  cast(h){
    const list=marksOf(h,'flower',600);
    if(!list.length)return false;
    const d=72+.72*SP(h);let n=0;
    for(const t of list)if(detonate(t,'flower')){n++;dealDamage(h,t,d,'skill')}
    heal(h,n*(70+.5*SP(h)));ring(h.x,h.y,'#ff9ec7',600);
  }}}},

{id:'garou',name:'ガロウ',title:'鉄牙の獣人',role:'アサシン',glyph:'牙',color:'#c0763a',dmgType:'phys',curve:[66,13],
 ...st(768,120,0,0,68,3.5,.67,.03,32,4.5,32,2,345,130,1.6,0),r:21,ab:{
 Q:{name:'噛みつき',cd:6,cost:0,desc:'敵1体へ跳びかかって 154＋168%攻撃力と1.5秒間40%スロウ。相手の体力が50%以下ならクールダウンが半分。',ai:{type:'dash',range:500},
  cast(h,x,y){
    const t=pickEnemy(h,x,y,500,{aim:320});
    if(!t)return false;
    const low=t.hp<=t.maxHp*.5,d=154+1.68*SP(h);
    dash(h,t.x,t.y,{speed:1700,follow:t,onEnd:(u,tg)=>{if(tg&&!tg.dead){dealDamage(u,tg,d,'skill');applySlow(tg,.4,1.5);burst(tg.x,tg.y,'#c0763a',10)}}});
    return low?.5:undefined;
  }},
 W:{name:'遠吠え',cd:8,cost:0,desc:'周りの敵に 56＋84%攻撃力 を与え、物理防御を4秒間20%下げ、1.5秒間30%スロウにする。',ai:{type:'self',range:350},
  cast(h){aoe(h,h.x,h.y,{r:350,delay:0,dmg:56+.84*SP(h),debuff:{m:{armorPct:-.2},t:4},slow:[.3,1.5],color:'#c0763a'})}},
 E:{name:'血の匂い',cd:14,cost:0,desc:'3秒間、体力が50%以下の敵英雄に向かって走るときの移動速度 +40%。',ai:{type:'buff',range:900},
  cast(h){buffU(h,{hunt:.4},3);ring(h.x,h.y,'#c0763a',60)}},
 R:{name:'狩猟本能',cd:60,cost:0,desc:'6秒間、攻撃速度+80%、ライフスティール25%。',ai:{type:'buff',range:500},
  cast(h){buffU(h,{as:.8,ls:.25},6);ring(h.x,h.y,'#ff5a3d',90)}}}},

{id:'stella',name:'ステラ',title:'星詠みの占星術師',role:'メイジ',glyph:'星',color:'#7f9dff',dmgType:'magic',ap:55,apg:12,
 ...st(570,100,470,28,51,3,.64,.02,19,4.7,30,1.3,330,335,1.1,1.9),r:21,proj:'#cfe0ff',ab:{
 Q:{name:'流れ星',cd:5,cost:45,desc:'指定した地点に、0.7秒後に小さな星が落ち、55＋70%魔力。',ai:{type:'aoe',range:800},
  cast(h,x,y){const p=clampRange(h,x,y,800);aoe(h,p.x,p.y,{r:110,delay:.7,dmg:55+.7*SP(h),color:'#cfe0ff'})}},
 W:{name:'星座結び',cd:12,cost:70,desc:'前方に光の線を引く（2.5秒）。線に触れた敵は 40＋40%魔力 と1.2秒の拘束。',ai:{type:'shot',range:650,speed:900},
  cast(h,x,y){
    const p=clampRange(h,x,y,650);
    deploy({type:'line',owner:h,team:h.team,x:h.x,y:h.y,x2:p.x,y2:p.y,t:2.5,hit:new Set(),dmg:40+.4*SP(h),dtype:'magic',root:1.2,color:'#cfe0ff'});
  }},
 E:{name:'星の加護',cd:12,cost:60,desc:'味方英雄1人（自分も可）に 60＋60%魔力 のシールド（2.5秒）と、2秒間の移動速度+25%。',ai:{type:'ally',range:700,hp:.9},
  cast(h,x,y){
    const a=pickAlly(h,x,y,700,true)||h;
    shieldU(a,60+.6*SP(h),2.5,h);buffU(a,{ms:.25},2);ring(a.x,a.y,'#cfe0ff',60);
  }},
 R:{name:'超新星',cd:75,cost:100,desc:'指定した範囲に星を呼び、3秒後に大爆発して 220＋140%魔力。予告円がはっきり見える。',ai:{type:'aoe',range:900,ult:1},
  cast(h,x,y){const p=clampRange(h,x,y,900);aoe(h,p.x,p.y,{r:320,delay:3,dmg:220+1.4*SP(h),color:'#ffe08a'})}}}},

{id:'block',name:'ブロック',title:'岩の番人',role:'タンク',glyph:'岩',color:'#8b7355',dmgType:'phys',curve:[44,7],
 ...st(720,112,0,0,61,3.5,.63,.02,39,5,32,2,335,140,2.1,0),r:27,ab:{
 Q:{name:'岩投げ',cd:8,cost:0,desc:'岩を投げ、最初の敵に 60＋80%攻撃力 と、2秒の40%スロウ。',ai:{type:'shot',range:650,speed:1100},
  cast(h,x,y){shot(h,x,y,{speed:1100,dist:650,w:44,dmg:60+.8*SP(h),slow:[.4,2],color:'#b39b78'})}},
 W:{name:'石の皮膚',cd:14,cost:0,desc:'4秒間、物理防御と魔法防御 +50%、移動速度 −20%。',ai:{type:'selfDef'},
  cast(h){buffU(h,{defPct:.5,ms:-.2},4,'skin');ring(h.x,h.y,'#b39b78',70)}},
 E:{name:'地割れ突進',cd:10,cost:0,desc:'直線に突進し、通り道の敵を打ち上げる（50＋70%攻撃力、0.75秒スタン）。',ai:{type:'dash',range:500},
  cast(h,x,y){dash(h,x,y,{dist:500,speed:1500,w:34,dmg:50+.7*SP(h),stun:.75})}},
 R:{name:'山崩し',cd:70,cost:0,desc:'周りの敵を自分の方へ引き寄せ、80＋60%攻撃力 と1秒スタン。',ai:{type:'self',range:450,ult:1},
  cast(h){aoe(h,h.x,h.y,{r:500,delay:0,dmg:80+.6*SP(h),pull:{gap:40,speed:1600},stun:1,color:'#b39b78'})}}}},
];
