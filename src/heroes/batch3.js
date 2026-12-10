// シエル・ゼファー・モミジ・クラウス
import { SP, clampRange, later, dist, S, shieldU, buffU, heal, burst, ring, shot, aoe, dash, homing, dealDamage, applySlow,
  enemiesIn, pickEnemy, sector, makeCage, addAura, startChannel, deploy, st } from './common.js';

export const BATCH3=[
{id:'ciel',name:'シエル',title:'氷の歌姫',role:'サポート',glyph:'歌',color:'#9fe8ff',dmgType:'magic',ap:50,apg:10,
 ...st(575,98,410,30,51,3,.63,.02,21,4.5,30,1.3,330,329,1.1,2),r:21,proj:'#d8f6ff',ab:{
 Q:{name:'凍て歌',cd:6,cost:50,desc:'直線に音符を飛ばし、貫通する。敵に 50＋60%魔力、通った味方英雄は 45＋50%魔力 回復。',ai:{type:'shot',range:750,speed:1300},
  cast(h,x,y){shot(h,x,y,{speed:1300,dist:750,w:40,dmg:50+.6*SP(h),pierce:1,allyHeal:45+.5*SP(h),color:'#d8f6ff'})}},
 W:{name:'氷の舞台',cd:13,cost:70,desc:'指定した範囲を3秒間凍らせる。中の敵は35%スロウ、味方は移動速度+25%。',ai:{type:'aoe',range:650},
  cast(h,x,y){const p=clampRange(h,x,y,650);aoe(h,p.x,p.y,{r:260,delay:0,ticks:6,interval:.5,slow:[.35,.6],allyBuff:{m:{ms:.25},t:.7},color:'#bff0ff'})}},
 E:{name:'アンコール',cd:12,cost:40,desc:'次に使うQかWの効果が1.5倍になる（10秒以内）。',ai:{type:'buff',range:800},
  cast(h){h.encore=true;ring(h.x,h.y,'#ffe6a8',60);later(10,()=>{h.encore=false})}},
 R:{name:'終幕のアリア',cd:75,cost:100,desc:'3秒間その場で歌う（動けない）。周りの味方英雄を毎秒 80＋50%魔力 回復し、敵を毎秒スロウ。',ai:{type:'heal',range:500,ult:1},
  cast(h){
    const heals=40+.25*SP(h);
    startChannel(h,3,.5,u=>{
      ring(u.x,u.y,'#9fe8ff',500);
      for(const a of S.HER)if(a.team===u.team&&!a.dead&&dist(a,u)<500)heal(a,heals,u);
      for(const e of enemiesIn(u,u.x,u.y,500))applySlow(e,.4,.7);
    });
  }}}},

{id:'zephyr',name:'ゼファー',title:'嵐の銃士',role:'マークスマン',glyph:'銃',color:'#4fd0c0',dmgType:'phys',curve:[60,11],
 ...st(615,100,320,33,59,3,.65,.03,26,4.5,30,1.3,330,346,1.2,1.6),r:21,proj:'#aef7ee',ab:{
 Q:{name:'跳弾',cd:6,cost:50,desc:'弾を撃ち、55＋90%攻撃力。最初に当たった敵の後ろにいる敵へ跳ね返る（40＋60%攻撃力）。',ai:{type:'shot',range:850,speed:1700},
  cast(h,x,y){
    const a=Math.atan2(y-h.y,x-h.x)||0,dx=Math.cos(a),dy=Math.sin(a);
    shot(h,x,y,{speed:1700,dist:850,w:30,dmg:55+.9*SP(h),color:'#aef7ee',onHit:u=>{
      const n=S.units.filter(e=>e!==u&&!e.dead&&e.team!==h.team&&(e.kind==='hero'||e.kind==='minion')&&dist(e,u)<350&&(e.x-u.x)*dx+(e.y-u.y)*dy>0).sort((p,q)=>dist(p,u)-dist(q,u))[0];
      if(n){const d=40+.6*SP(h);homing(h,n,1500,()=>dealDamage(h,n,d,'skill'),'#aef7ee',6)}
    }});
  }},
 W:{name:'雷管',cd:12,cost:50,desc:'次の3回の通常攻撃が、当たった敵を1秒の40%スロウにする（8秒以内）。',ai:{type:'buff',range:650},
  cast(h){h.slowShots=3;ring(h.x,h.y,'#aef7ee',50);later(8,()=>{h.slowShots=0})}},
 E:{name:'横っ飛び',cd:9,cost:40,desc:'マウス方向へ短く跳び、次の通常攻撃の射程 +150（タワーの射程まで）。',ai:{type:'escape'},
  cast(h,x,y){dash(h,x,y,{dist:300,speed:1500});buffU(h,{range:150,nextAuto:1},5)}},
 R:{name:'嵐の弾倉',cd:60,cost:100,desc:'6秒間、通常攻撃が扇形に3発同時に飛ぶ（追加の2発は半分の威力）。',ai:{type:'buff',range:600},
  cast(h){buffU(h,{fan:1},6);ring(h.x,h.y,'#4fd0c0',90)}}}},

{id:'momiji',name:'モミジ',title:'鬼火の陰陽師',role:'メイジ',glyph:'鬼',color:'#ff6a3d',dmgType:'magic',ap:54,apg:12,
 ...st(570,100,450,28,51,3,.64,.02,19,4.7,30,1.3,330,329,1.1,1.9),r:21,proj:'#ffb08a',ab:{
 Q:{name:'狐火',cd:9,cost:60,desc:'自分の周りに鬼火を3つ浮かべる（8秒）。近づいた敵へ1つずつ自動で飛び、1つ 45＋50%魔力。',ai:{type:'buff',range:500},
  cast(h){
    for(const d of S.deploys)if(d.type==='orbs'&&d.owner===h)d.t=0; // 古い鬼火は消す
    deploy({type:'orbs',owner:h,team:h.team,x:0,y:0,t:8,n:3,a:0,cd:0,dmg:45+.5*SP(h),dtype:'magic',color:'#ff8a3d'});
  }},
 W:{name:'結界符',cd:11,cost:70,desc:'地面に札を置く（最大3枚、25秒）。敵が踏むと1.5秒後に爆発して 70＋60%魔力 と1秒スタン。',ai:{type:'aoe',range:600},
  cast(h,x,y){
    const p=clampRange(h,x,y,600),mine=S.deploys.filter(d=>d.type==='tal'&&d.owner===h);
    while(mine.length>=3)mine.shift().t=0;
    ring(p.x,p.y,'#ff5a5a',50);
    deploy({type:'tal',owner:h,team:h.team,x:p.x,y:p.y,t:25,dmg:70+.6*SP(h),dtype:'magic',stun:1,color:'#ff5a5a'});
  }},
 E:{name:'式神',cd:8,cost:50,desc:'式神を飛ばし、40＋50%魔力。当たった敵に3秒間まとわりついて35%スロウ。',ai:{type:'shot',range:700,speed:1200},
  cast(h,x,y){
    shot(h,x,y,{speed:1200,dist:700,w:34,dmg:40+.5*SP(h),color:'#ff6b6b',onHit:u=>deploy({type:'shiki',owner:h,team:h.team,target:u,x:u.x,y:u.y,t:3,slow:.35,color:'#ff6b6b'})});
  }},
 R:{name:'百鬼夜行',cd:70,cost:100,desc:'直線に鬼の行列を走らせ、通り道の敵に 100＋90%魔力 と1秒の恐怖。',ai:{type:'shot',range:800,speed:700,ult:1},
  cast(h,x,y){shot(h,x,y,{speed:700,dist:800,w:120,dmg:100+.9*SP(h),pierce:1,fear:1,color:'#ff3d6a',big:1})}}}},

{id:'claus',name:'クラウス',title:'呪われた騎士',role:'ファイター',glyph:'呪',color:'#7a1f2b',dmgType:'phys',curve:[60,11],hpCost:true,
 ...st(756,119,0,0,65,3.5,.66,.03,36,4.8,32,2,340,165,1.5,0),r:24,ab:{
 Q:{name:'呪剣',cd:6,cost:.03,desc:'体力3%を消費。前方を斬り、66＋108%攻撃力。当たった敵1体につき 25＋30%攻撃力 回復。',ai:{type:'self',range:250},
  cast(h,x,y){
    const hit=sector(h,x,y,{len:250,ang:.75,dmg:66+1.08*SP(h),color:'#c0304a'});
    if(hit.length)heal(h,hit.length*(25+.3*SP(h)));
  }},
 W:{name:'血の誓い',cd:12,cost:.05,desc:'体力5%を消費。5秒間、攻撃力 +30%。',ai:{type:'buff',range:500},
  cast(h){buffU(h,{ad:.3},5,'oath');ring(h.x,h.y,'#c0304a',70)}},
 E:{name:'鎖つかみ',cd:9,cost:.03,desc:'体力3%を消費。鎖を投げ、当たった敵に 54＋72%攻撃力 を与えて自分の前へ引き寄せる。',ai:{type:'shot',range:650,speed:1600},
  cast(h,x,y){shot(h,x,y,{speed:1600,dist:650,w:32,dmg:54+.72*SP(h),pull:{gap:60,speed:1700},color:'#9aa3b8'})}},
 R:{name:'呪縛の決闘',cd:70,cost:.05,desc:'体力5%を消費。敵英雄1人を選び、自分とその敵の周りに4秒間の檻を作る（2人とも出られない。外からは入れる）。',ai:{type:'shot',range:700,speed:5000,ult:1},
  cast(h,x,y){
    const t=pickEnemy(h,x,y,700,{heroOnly:true,aim:320});
    if(!t)return false;
    makeCage(h,t,260,4);
  }}}},
];
