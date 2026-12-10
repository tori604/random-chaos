import { rnd, dist, S } from './state.js';
import { SP, clampRange } from './util.js';
import { shieldU, buffU, heal, burst, ring, shot, aoe, dash } from './combat.js';
import { BATCH1 } from './heroes/batch1.js';
import { BATCH2 } from './heroes/batch2.js';
import { BATCH3 } from './heroes/batch3.js';
import { BATCH4 } from './heroes/batch4.js';
import { applyTune } from './heroes/tuning.js';

/* ---------- 英雄 ---------- */
// ステータスは「レベル1の値」と「レベルごとの成長(…g)」。mp が 0 の英雄はリソースなし
// range（通常攻撃の射程）：遠距離は 323〜357。もとの設計値(500〜650)を 323+(設計値−500)×0.227 で縮めたもので、
// いちばん長い英雄がタワーの射程(420)の85%=357。近接は200未満
// dmgType：スキルのダメージ種類。'magic' の英雄は基礎魔力(ap)を持ち、スキルは魔力で伸びる
// 'phys' の英雄のスキルは攻撃力で伸びる。curve はレベルによる威力の伸び（util.js の SP を参照）
const BASE=[
{id:'lumina',name:'ルミナ',title:'灯火の魔導士',role:'メイジ',glyph:'灯',color:'#ffb347',dmgType:'magic',ap:56,apg:12,
 hp:590,hpg:100,mp:450,mpg:28,ad:52,adg:3,as:0.65,asg:0.02,armor:20,armorg:4.7,mr:30,mrg:1.3,ms:330,range:335,hpr:1.1,mpr:1.9,r:22,proj:'#ffcf70',ab:{
 Q:{name:'灯火弾',cd:4,cost:50,desc:'直線に火球を放ち、最初の敵に 60+90%魔力。',ai:{type:'shot',range:820,speed:1100},cast(h,x,y){shot(h,x,y,{speed:1100,dist:850,w:30,dmg:60+.9*SP(h),color:'#ffb347'})}},
 W:{name:'星落とし',cd:8,cost:70,desc:'0.7秒後に星が落ち、80+100%魔力と40%スロウ。',ai:{type:'aoe',range:780},cast(h,x,y){const p=clampRange(h,x,y,800);aoe(h,p.x,p.y,{r:130,delay:.7,dmg:80+1.0*SP(h),slow:[.4,1.5],color:'#ffd27a'})}},
 E:{name:'光の帳',cd:14,cost:60,desc:'2.5秒間 60+80%魔力のシールド、移動速度+30%。',ai:{type:'selfDef'},cast(h){shieldU(h,60+.8*SP(h),2.5);buffU(h,{ms:.3},2);ring(h.x,h.y,'#fff3c4',60)}},
 R:{name:'流星群',cd:70,cost:100,desc:'指定範囲に流星を5発。各 70+60%魔力。',ai:{type:'aoe',range:900},cast(h,x,y){const p=clampRange(h,x,y,950);for(let i=0;i<5;i++){const a=Math.random()*6.28,d=i?rnd(50,170):0;aoe(h,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,{r:120,delay:.8+i*.18,dmg:70+.6*SP(h),color:'#ff9a3c'})}}}}},
{id:'sera',name:'セラ',title:'疾風の射手',role:'マークスマン',glyph:'矢',color:'#8ee6b3',dmgType:'phys',curve:[62,11],
 hp:620,hpg:100,mp:320,mpg:35,ad:58,adg:3,as:0.66,asg:0.03,armor:26,armorg:4.5,mr:30,mrg:1.3,ms:330,range:335,hpr:1.2,mpr:1.6,r:21,proj:'#c9ffe0',ab:{
 Q:{name:'貫通矢',cd:6,cost:50,desc:'敵を貫く矢。当たった全員に 50+100%攻撃力。',ai:{type:'shot',range:950,speed:1600},cast(h,x,y){shot(h,x,y,{speed:1600,dist:1000,w:28,pierce:1,dmg:50+1.0*SP(h),color:'#9ff0c0'})}},
 W:{name:'速射',cd:12,cost:60,desc:'4秒間、攻撃速度+60%。',ai:{type:'buff',range:620},cast(h){buffU(h,{as:.6},4);ring(h.x,h.y,'#9ff0c0',50)}},
 E:{name:'跳躍',cd:10,cost:50,desc:'マウス方向へ素早く跳ぶ。',ai:{type:'escape'},cast(h,x,y){dash(h,x,y,{dist:350,speed:1400})}},
 R:{name:'遥かなる一矢',cd:60,cost:100,desc:'橋を貫く超長距離の矢。最初の英雄に 180+160%攻撃力と1秒スタン。',ai:{type:'shot',range:1600,speed:2000,ult:1},cast(h,x,y){shot(h,x,y,{speed:2000,dist:3200,w:46,heroOnly:1,dmg:180+1.6*SP(h),stun:1,color:'#e6fff2',big:1})}}}},
{id:'gard',name:'ガルド',title:'鉄壁の騎士',role:'タンク',glyph:'盾',color:'#a9b7cf',dmgType:'phys',curve:[46,7],
 hp:700,hpg:110,mp:0,mpg:0,ad:62,adg:3.5,as:0.63,asg:0.02,armor:38,armorg:5,mr:32,mrg:2,ms:340,range:140,hpr:2,mpr:0,r:26,ab:{
 Q:{name:'盾突進',cd:9,cost:0,desc:'突進し、最初の敵に 50+80%攻撃力と0.8秒スタン。',ai:{type:'dash',range:450},cast(h,x,y){dash(h,x,y,{dist:450,speed:1300,w:16,stopOnHit:1,dmg:50+.8*SP(h),stun:.8})}},
 W:{name:'鉄壁',cd:12,cost:0,desc:'3秒間 80+最大体力8%のシールド、周囲に 30+50%攻撃力。',ai:{type:'self',range:240},cast(h){shieldU(h,80+.08*h.maxHp,3);aoe(h,h.x,h.y,{r:200,delay:0,dmg:30+.5*SP(h),color:'#c9d6ee'})}},
 E:{name:'地鳴らし',cd:8,cost:0,desc:'周囲に 40+60%攻撃力と2秒40%スロウ。',ai:{type:'self',range:260},cast(h){aoe(h,h.x,h.y,{r:260,delay:0,dmg:40+.6*SP(h),slow:[.4,2],color:'#d8c79a'})}},
 R:{name:'大地断',cd:60,cost:0,desc:'0.5秒後に大地を割り、120+120%攻撃力と1.4秒スタン。',ai:{type:'aoe',range:520},cast(h,x,y){const p=clampRange(h,x,y,550);aoe(h,p.x,p.y,{r:260,delay:.5,dmg:120+1.2*SP(h),stun:1.4,color:'#e9c46a'})}}}},
{id:'crow',name:'クロウ',title:'影刃の暗殺者',role:'アサシン',glyph:'影',color:'#9a7cff',dmgType:'phys',curve:[66,13],
 hp:625,hpg:100,mp:320,mpg:30,ad:66,adg:3.5,as:0.66,asg:0.03,armor:30,armorg:4.5,mr:32,mrg:2,ms:345,range:130,hpr:1.4,mpr:1.6,r:21,ab:{
 Q:{name:'影手裏剣',cd:5,cost:45,desc:'手裏剣を投げ、最初の敵に 70+100%攻撃力。',ai:{type:'shot',range:780,speed:1500},cast(h,x,y){shot(h,x,y,{speed:1500,dist:800,w:25,dmg:70+1.0*SP(h),color:'#c3b0ff'})}},
 W:{name:'旋風斬',cd:6,cost:55,desc:'周囲を斬り、60+90%攻撃力。',ai:{type:'self',range:210},cast(h){aoe(h,h.x,h.y,{r:210,delay:0,dmg:60+.9*SP(h),color:'#b59cff'})}},
 E:{name:'影渡り',cd:10,cost:50,desc:'影を渡り、通過した敵に 50+70%攻撃力。',ai:{type:'dash',range:500},cast(h,x,y){dash(h,x,y,{dist:500,speed:1800,w:30,dmg:50+.7*SP(h)})}},
 R:{name:'夜宴',cd:50,cost:100,desc:'6秒間攻撃力+40%・移動速度+20%。Q・Wが即座に回復。',ai:{type:'buff',range:600},cast(h){buffU(h,{ad:.4,ms:.2},6);h.cds.Q=0;h.cds.W=0;ring(h.x,h.y,'#7a5cff',90)}}}},
{id:'mikoto',name:'ミコト',title:'癒しの巫女',role:'サポート',glyph:'巫',color:'#ff9ec7',dmgType:'magic',ap:50,apg:10,
 hp:580,hpg:100,mp:420,mpg:30,ad:52,adg:3,as:0.63,asg:0.02,armor:22,armorg:4.5,mr:30,mrg:1.3,ms:332,range:323,hpr:1.1,mpr:2,r:21,proj:'#ffd1e6',ab:{
 Q:{name:'縛鎖符',cd:10,cost:60,desc:'御札を放ち、最初の敵に 60+70%魔力と1.4秒拘束。',ai:{type:'shot',range:880,speed:1150},cast(h,x,y){shot(h,x,y,{speed:1150,dist:900,w:34,dmg:60+.7*SP(h),root:1.4,color:'#ffd1e6'})}},
 W:{name:'癒しの泉',cd:10,cost:80,desc:'周囲の味方英雄と自分を 50+60%魔力回復。',ai:{type:'heal',range:380},cast(h){aoe(h,h.x,h.y,{r:380,delay:0,allyHeal:50+.6*SP(h),color:'#9effc4'})}},
 E:{name:'追い風',cd:14,cost:60,desc:'周囲の味方英雄の移動速度+30%（2.5秒）。',ai:{type:'allyBuff'},cast(h){for(const u of S.HER)if(u.team===h.team&&!u.dead&&dist(u,h)<420)buffU(u,{ms:.3},2.5);ring(h.x,h.y,'#bff7ff',420)}},
 R:{name:'神楽',cd:75,cost:100,desc:'近くの味方英雄全員を 140+100%魔力回復し、100+80%魔力のシールド。',ai:{type:'heal',range:1000,ult:1},cast(h){for(const u of S.HER)if(u.team===h.team&&!u.dead&&dist(u,h)<1000){heal(u,140+SP(h),h);shieldU(u,100+.8*SP(h),3,h);burst(u.x,u.y,'#ffe6f2',16)}ring(h.x,h.y,'#ffc4de',1000)}}}},
{id:'borg',name:'ボルグ',title:'雪原の狂戦士',role:'ファイター',glyph:'斧',color:'#e07a5f',dmgType:'phys',curve:[60,10],
 hp:690,hpg:108,mp:0,mpg:0,ad:66,adg:3.5,as:0.67,asg:0.03,armor:35,armorg:4.8,mr:32,mrg:2,ms:340,range:150,hpr:1.9,mpr:0,r:25,ab:{
 Q:{name:'回転斬り',cd:6,cost:0,desc:'斧を振り回し周囲に 70+100%攻撃力。',ai:{type:'self',range:230},cast(h){aoe(h,h.x,h.y,{r:230,delay:0,dmg:70+1.0*SP(h),color:'#ff9f80'})}},
 W:{name:'闘志',cd:12,cost:0,desc:'50+60%攻撃力＋失った体力の8%を回復。',ai:{type:'selfDef'},cast(h){heal(h,50+.6*SP(h)+(h.maxHp-h.hp)*.08);burst(h.x,h.y,'#9effc4',14)}},
 E:{name:'猛進',cd:9,cost:0,desc:'突進し、最初の敵に 40+60%攻撃力と50%スロウ。',ai:{type:'dash',range:420},cast(h,x,y){dash(h,x,y,{dist:420,speed:1500,w:20,stopOnHit:1,dmg:40+.6*SP(h),slow:[.5,1.5]})}},
 R:{name:'狂戦士化',cd:70,cost:0,desc:'8秒間巨大化し、攻撃力+30%・攻撃速度+40%。体力15%回復。',ai:{type:'buff',range:500},cast(h){buffU(h,{size:.3,ad:.3,as:.4},8);heal(h,h.maxHp*.15);ring(h.x,h.y,'#ff7043',120)}}}},
{id:'veno',name:'ベノ',title:'毒霧の錬金術師',role:'メイジ',glyph:'毒',color:'#b5e36b',dmgType:'magic',ap:54,apg:12,
 hp:580,hpg:100,mp:430,mpg:28,ad:52,adg:3,as:0.64,asg:0.02,armor:20,armorg:4.7,mr:30,mrg:1.3,ms:330,range:329,hpr:1.1,mpr:1.9,r:21,proj:'#d9ff9a',ab:{
 Q:{name:'毒瓶',cd:5,cost:50,desc:'毒の瓶を投げ、2秒かけて計 88+120%魔力。',ai:{type:'aoe',range:740},cast(h,x,y){const p=clampRange(h,x,y,750);aoe(h,p.x,p.y,{r:150,delay:.45,ticks:4,interval:.5,dmg:22+.3*SP(h),color:'#a6e05a'})}},
 W:{name:'酸の霧',cd:11,cost:70,desc:'足元に3秒間霧を張り、毎秒 24+36%魔力とスロウ。',ai:{type:'self',range:250},cast(h){aoe(h,h.x,h.y,{r:210,delay:0,ticks:6,interval:.5,dmg:12+.18*SP(h),slow:[.35,.6],color:'#7fd36b'})}},
 E:{name:'跳び退き',cd:10,cost:50,desc:'マウス方向へ跳ぶ。',ai:{type:'escape'},cast(h,x,y){dash(h,x,y,{dist:320,speed:1300})}},
 R:{name:'大爆薬',cd:65,cost:100,desc:'1.1秒後に大爆発。200+150%魔力。',ai:{type:'aoe',range:800},cast(h,x,y){const p=clampRange(h,x,y,800);aoe(h,p.x,p.y,{r:300,delay:1.1,dmg:200+1.5*SP(h),color:'#d4ff5a'})}}}},
{id:'elvira',name:'エルヴィーラ',title:'聖槍の姫騎士',role:'ファイター',glyph:'槍',color:'#f3d27e',dmgType:'phys',curve:[60,11],
 hp:660,hpg:105,mp:300,mpg:30,ad:64,adg:3.5,as:0.66,asg:0.03,armor:34,armorg:4.8,mr:32,mrg:2,ms:340,range:170,hpr:1.7,mpr:1.6,r:23,ab:{
 Q:{name:'刺突',cd:5,cost:45,desc:'槍で前方を貫き、70+100%攻撃力。',ai:{type:'shot',range:400,speed:2400},cast(h,x,y){shot(h,x,y,{speed:2400,dist:420,w:44,pierce:1,dmg:70+1.0*SP(h),color:'#fff1c2'})}},
 W:{name:'祝福の盾',cd:12,cost:70,desc:'周囲の味方英雄と自分に 60+60%攻撃力のシールド。',ai:{type:'selfDef'},cast(h){for(const u of S.HER)if(u.team===h.team&&!u.dead&&dist(u,h)<350)shieldU(u,60+.6*SP(h),2.5,h);ring(h.x,h.y,'#fff1c2',350)}},
 E:{name:'突撃',cd:9,cost:50,desc:'突撃し、最初の敵に 50+70%攻撃力と40%スロウ。',ai:{type:'dash',range:450},cast(h,x,y){dash(h,x,y,{dist:450,speed:1500,w:26,stopOnHit:1,dmg:50+.7*SP(h),slow:[.4,1]})}},
 R:{name:'聖域',cd:70,cost:100,desc:'4秒間の聖域。敵には毎秒 50+60%攻撃力、味方は毎秒 40+50%攻撃力回復。',ai:{type:'self',range:320},cast(h){aoe(h,h.x,h.y,{r:320,delay:0,ticks:8,interval:.5,dmg:25+.3*SP(h),allyHeal:20+.25*SP(h),color:'#ffe08a'})}}}},
];

// 追加の英雄は src/heroes/ にまとめている（4体ずつ）
// 勝率の調整は heroes/tuning.js の倍率で行う
export const HEROES=[...BASE,...BATCH1,...BATCH2,...BATCH3,...BATCH4].map(applyTune);
