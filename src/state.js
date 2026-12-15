// 定数と、モジュール間で共有する状態
export const W=5000,LT=140,LB=660,MIDY=400;
export const TCOL=['#4aa3ff','#ff5a5a'],TNAME=['青','赤'];
export const DIFF=[{think:.32,acc:.45,dmg:.8},{think:.18,acc:.75,dmg:1},{think:.1,acc:.95,dmg:1.15}];

// 試合の長さを決める数値（調整はここで行う）
export const TUNE={
  moveScale:.8, // 英雄とミニオンの移動速度の倍率（固定値の移動速度アップにも掛かる。%のアップはそのまま）
  towerRange:420, // 英雄の通常攻撃の射程は、これを超えない
  towerHp:10000,towerArmor:60,coreHp:12500,coreArmor:40,
  lateMin:20,towerGuardLate:.33, // 20分以降は、塔の軽減を弱める
  minionHpLate:.25, // 20分以降は、ミニオンの体力が、1分ごとに生まれた時点の体力の+25%ずつ余分に伸びる（30分で3.5倍）
  stayHp:.45, // 味方のミニオンがいなくても、体力がこの割合以上なら、ボットは前線に残る（下がるのは体力が少ないときと塔に狙われているときだけ）
  aggroScore:1.5,aggroHp:.6, // ボットが、ミニオンを待たずに攻める条件（味方が敵を上回る度合い pushScore と、自分の体力の割合）
  towerGuard:.66, // 攻める側のミニオンが射程内にいないとき、英雄がタワーに与えるダメージの軽減率
  towerDmg:200,towerDmgPerMin:16,
  towerMinionDmg:170, // 塔の1発がミニオンに与えるダメージ（前衛・後衛・大砲すべて同じ。ミニオンの体力と同じ割合で時間とともに伸びる）
  towerStackUp:.4,towerStackMax:3,towerStackReset:3, // 同じ英雄に続けて当てるほど、1発ごとに+40%（最大+120%）。別の相手に変えるか、3秒当てないと戻る
  heroStructDmg:.6, // 英雄がタワー・コアに与えるダメージの倍率（上の軽減はさらに掛かる）
  respawnBase:4,respawnPerLevel:1.4, // 復活までの秒数 = base + レベル × perLevel
};

export const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const pick=a=>a[Math.floor(Math.random()*a.length)];
export const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

// 試合中に差し替わる値は、すべて S の中に置く
export const S={
  units:[],HER:[],projs:[],aoes:[],deploys:[],cages:[],parts:[],texts:[],timers:[],relics:[],feed:[],ev:[],
  player:null,aim:null,pauseBtns:null,gameT:0,running:false,paused:false,over:false,score:[0,0],nextWave:4,wave:0,uid:0,cur:null,casts:null,
  pendingAug:0,augOpen:false,augRerolls:3,diff:1,amode:false,showScore:false,
  hudSlots:[],hudRects:[],hover:null,
};
export const cam={x:600,y:MIDY,sc:1};
export const mouse={x:0,y:0,wx:0,wy:0,down:false};
export const flakes=Array.from({length:90},()=>({x:Math.random(),y:Math.random(),s:rnd(.6,2.2),v:rnd(10,35)}));
