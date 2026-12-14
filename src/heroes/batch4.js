// ミルフィ・マリエル・ヴォルト・カゲロウ
import { SP, clampRange, later, dist, S, shieldU, buffU, heal, burst, ring, shot, aoe, dash, dealDamage,
  pickAlly, sector, telegraph, dispel, addAura, placeTurret, deploy, st } from './common.js';

export const BATCH4=[
{id:'millefi',name:'ミルフィ',title:'お菓子の魔女',role:'メイジ',glyph:'菓',color:'#ffb3d9',dmgType:'magic',ap:54,apg:12,
 ...st(575,100,440,28,51,3,.64,.02,19,4.7,30,1.3,330,323,1.1,1.9),r:21,proj:'#ffd1e6',ab:{
 Q:{name:'キャンディ弾',cd:6,cost:50,desc:'指定方向へ小さな弾を3連射（1発 24＋33%魔力）。',ai:{type:'shot',range:700,speed:1400},
  cast(h,x,y){
    for(let i=0;i<3;i++)later(i*.12,()=>{if(!h.dead)shot(h,x,y,{speed:1400,dist:700,w:26,dmg:24+.33*SP(h),color:['#ff9ec7','#ffe08a','#9fe0ff'][i]})});
    h.face=Math.atan2(y-h.y,x-h.x);
  }},
 W:{name:'綿あめの雲',cd:12,cost:70,desc:'指定した範囲に3秒間雲を出す。中の敵は40%スロウ。',ai:{type:'aoe',range:650},
  cast(h,x,y){const p=clampRange(h,x,y,650);aoe(h,p.x,p.y,{r:230,delay:0,ticks:6,interval:.5,slow:[.4,.6],color:'#ffd1e6'})}},
 E:{name:'甘い誘惑',cd:14,cost:60,desc:'ハートを飛ばし、当たった敵英雄に 35＋45%魔力 と0.85秒の魅了。',ai:{type:'shot',range:750,speed:1100},
  cast(h,x,y){shot(h,x,y,{speed:1100,dist:750,w:40,heroOnly:1,dmg:35+.45*SP(h),charm:.85,color:'#ff6ab8'})}},
 R:{name:'特大ケーキ',cd:70,cost:100,desc:'指定した範囲に巨大なケーキを落とし、125＋83%魔力。ケーキは5秒残り、乗った味方英雄は毎秒 40＋40%魔力 回復。',ai:{type:'aoe',range:750,ult:1},
  cast(h,x,y){
    const p=clampRange(h,x,y,750);
    aoe(h,p.x,p.y,{r:300,delay:.8,dmg:125+.83*SP(h),color:'#ffb3d9'});
    aoe(h,p.x,p.y,{r:300,delay:.8,ticks:10,interval:.5,allyHeal:20+.2*SP(h),color:'#9effc4'});
    later(.8,()=>deploy({type:'cake',owner:h,team:h.team,x:p.x,y:p.y,t:5,r:300,color:'#ffb3d9'}));
  }}}},

{id:'marielle',name:'マリエル',title:'屋敷のメイド長',role:'サポート',glyph:'掃',color:'#e8e0d0',dmgType:'magic',ap:48,apg:10,
 ...st(900,150,380,30,54,3,.63,.02,30,4.5,30,1.3,335,150,1.5,2),r:23,ab:{
 Q:{name:'モップ払い',cd:7,cost:50,desc:'前方の扇形を払い、83＋99%魔力。当たった敵を少し押し返す。',ai:{type:'self',range:220},
  cast(h,x,y){sector(h,x,y,{len:220,ang:.8,dmg:83+.99*SP(h),push:120,color:'#e8e0d0'})}},
 W:{name:'完璧な給仕',cd:14,cost:70,desc:'味方英雄のもとへ素早く移動し、その味方を 80＋80%魔力 回復する。',ai:{type:'ally',range:900,self:false,hp:.7},
  cast(h,x,y){
    const a=pickAlly(h,x,y,900,false);
    if(!a)return false;
    const hl=80+.8*SP(h);
    dash(h,a.x,a.y,{speed:1700,follow:a,onEnd:(u,t)=>{if(t&&!t.dead){heal(t,hl,u);burst(t.x,t.y,'#9effc4',12)}}});
  }},
 E:{name:'お掃除',cd:11,cost:60,desc:'周りの敵の強化効果（攻撃速度アップなどのバフ）を消し、2秒の35%スロウ。',ai:{type:'self',range:300},
  cast(h){aoe(h,h.x,h.y,{r:300,delay:0,dispel:1,slow:[.35,2],color:'#e8e0d0'})}},
 R:{name:'屋敷の守り',cd:75,cost:100,desc:'6秒間、近くの味方英雄が受けるダメージの30%を代わりに受ける。その間、自分の物理防御と魔法防御 +40%。',ai:{type:'guard',range:600},
  cast(h){h.guard={t:6,rate:.3,r:600};buffU(h,{defPct:.4},6,'estate');ring(h.x,h.y,'#ffe6a8',600)}}}},

{id:'volt',name:'ヴォルト',title:'機械仕掛けの工兵',role:'メイジ',glyph:'機',color:'#5fb0ff',dmgType:'magic',ap:54,apg:12,
 ...st(575,100,450,28,51,3,.64,.02,19,4.7,30,1.3,330,335,1.1,1.9),r:21,proj:'#bfe0ff',ab:{
 Q:{name:'小型砲台',cd:8,cost:60,desc:'砲台を置く（最大2台、20秒）。近くの敵を自動で撃つ（1発 18＋25%魔力）。砲台は壊せる。',ai:{type:'turret',id:'volt',range:450},
  cast(h,x,y){const p=clampRange(h,x,y,400);placeTurret(h,p.x,p.y,{id:'volt',hp:400,life:20,as:.9,range:400,dmg:o=>18+.25*SP(o),dtype:'magic',color:'#5fb0ff',max:2})}},
 W:{name:'電磁網',cd:12,cost:70,desc:'網を投げ、0.25秒後に当たった範囲の敵へ 40＋40%魔力 と1秒の拘束。',ai:{type:'aoe',range:650},
  cast(h,x,y){const p=clampRange(h,x,y,650);aoe(h,p.x,p.y,{r:170,delay:.25,dmg:40+.4*SP(h),root:1,color:'#9fd0ff'})}},
 E:{name:'修理',cd:14,cost:50,desc:'自分を 70＋70%魔力、自分の砲台を 100＋80%魔力 回復する。',ai:{type:'selfDef'},
  cast(h){
    heal(h,70+.7*SP(h));burst(h.x,h.y,'#9fd0ff',12);
    for(const u of S.units)if(u.kind==='turret'&&!u.dead&&u.owner===h){heal(u,100+.8*SP(h),h);burst(u.x,u.y,'#9fd0ff',10)}
  }},
 R:{name:'超電磁砲',cd:70,cost:100,desc:'1秒ためてから、長い直線にビームを撃つ（貫通）。180＋110%魔力。ためている間は予告線が出る。',ai:{type:'shot',range:1000,speed:6000,ult:1},
  cast(h,x,y){
    const a=Math.atan2(y-h.y,x-h.x)||0;h.face=a;
    const dx=Math.cos(a),dy=Math.sin(a);
    telegraph(h.x,h.y,h.x+dx*1700,h.y+dy*1700,90,1,'#9fd0ff');
    later(1,()=>{
      if(h.dead||h.stunT>0)return; // ためている間にスタンされたら中断
      shot(h,h.x+dx*100,h.y+dy*100,{speed:6000,dist:1700,w:90,dmg:180+1.1*SP(h),pierce:1,color:'#e8f6ff',big:1});
      ring(h.x,h.y,'#9fd0ff',90);
    });
  }}}},

{id:'kagerou',name:'カゲロウ',title:'陽炎の踊り子',role:'アサシン',glyph:'扇',color:'#ff8f70',dmgType:'phys',curve:[64,12],
 ...st(660,105,320,30,64,3.5,.67,.03,29,4.5,32,2,345,130,1.5,1.6),r:21,ab:{
 Q:{name:'舞扇',cd:6,cost:45,desc:'扇を投げる。扇は戻ってきて、行きと帰りの両方で 65＋94%攻撃力。',ai:{type:'shot',range:550,speed:1300},
  cast(h,x,y){shot(h,x,y,{speed:1300,dist:550,w:40,dmg:65+.94*SP(h),pierce:1,boomerang:1,color:'#ff8f70'})}},
 W:{name:'陽炎',cd:12,cost:50,desc:'1.5秒間、受けるダメージを40%減らす。',ai:{type:'selfDef'},
  cast(h){buffU(h,{dr:.4},1.5,'haze');ring(h.x,h.y,'#ffb09a',60)}},
 E:{name:'足さばき',cd:10,cost:40,desc:'マウス方向へ短くダッシュする。3秒以内なら、続けてもう1回使える。',ai:{type:'dash',range:500},
  cast(h,x,y){dash(h,x,y,{dist:350,speed:1800});h.e2=true;later(3,()=>{h.e2=false})},
  // 2回目：クールダウン中でも、3秒以内なら使える（マナは使わない）
  recast(h,x,y){if(!h.e2)return false;h.e2=false;dash(h,x,y,{dist:350,speed:1800});return true}},
 R:{name:'千本桜の舞',cd:60,cost:100,desc:'3秒間、自分の周りに花びらが舞い、0.3秒ごとに 34＋34%攻撃力（動きながら使える）。',ai:{type:'self',range:220},
  cast(h){
    const d=34+.34*SP(h);
    addAura(h,{t:3,every:.3,fn:u=>{
      ring(u.x,u.y,'#ffb3d9',220);burst(u.x,u.y,'#ffb3d9',8);
      for(const e of S.units)if((e.kind==='hero'||e.kind==='minion'||e.kind==='turret')&&!e.dead&&e.team!==u.team&&Math.hypot(e.x-u.x,e.y-u.y)<220+e.r*.6)dealDamage(u,e,d,'skill');
    }});
  }}}},
];
