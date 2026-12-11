// 草むらと視界：草むらの中のユニットは、敵から見えない
import { S, W } from './state.js';

// 橋の端に沿って置く草むら（左側を決めて、右側は左右対称に作る）。rx・ry は横と縦の半径
const LEFT=[
  {x:2500,y:400,rx:150,ry:95,seed:1},
  {x:2050,y:200,rx:190,ry:70,seed:2},{x:2050,y:600,rx:190,ry:70,seed:3},
  {x:1450,y:200,rx:190,ry:70,seed:4},{x:1450,y:600,rx:190,ry:70,seed:5},
];
export const BUSHES=[];
for(const b of LEFT){
  BUSHES.push({...b,mirror:false});
  if(b.x!==W/2)BUSHES.push({...b,x:W-b.x,mirror:true});
}
export const REVEAL_ATTACK=1,REVEAL_HIT=2; // 草むらの中から攻撃・スキルを使うと1秒、スキルが当たると2秒見える

export function bushAt(x,y,pad=0){ // pad：草むらの縁から、これだけ外側までを「そば」として数える
  for(let i=0;i<BUSHES.length;i++){const b=BUSHES[i],dx=(x-b.x)/(b.rx+pad),dy=(y-b.y)/(b.ry+pad);if(dx*dx+dy*dy<1)return i}
  return -1;
}
const isMobKind=u=>u.kind==='hero'||u.kind==='minion'||u.kind==='turret';

// 毎フレーム、各ユニットが草むらのどこにいるか、どちらのチームから見えるかを決める
export function updVision(){
  const occ=BUSHES.map(()=>[0,0]);
  for(const u of S.units){
    if(u.dead||!isMobKind(u)){u.bush=-1;continue}
    u.bush=bushAt(u.x,u.y);
    if(u.bush>=0)occ[u.bush][u.team]++;
  }
  for(const u of S.units){
    if(!isMobKind(u)){u.vis=null;continue}
    const hid=u.bush>=0&&!(S.gameT<(u.revT||0));
    const v=u.vis||(u.vis=[true,true]);
    for(let t=0;t<2;t++)v[t]=t===u.team||!hid||occ[u.bush][t]>0||S.gameT<(u.mark?.[t]||0);
  }
}
// そのチームから、そのユニットが見えているか
export const canSee=(team,u)=>!u.vis||u.vis[team];
// 草むらの中から攻撃・スキルを使うと、自分の姿が1秒見える
export const revealSelf=u=>{u.revT=S.gameT+REVEAL_ATTACK};
// スキルが当たった敵は、そのチームから2秒見える（目の印が出る）
export const markSeen=(src,t)=>{(t.mark||(t.mark=[0,0]))[src.team]=S.gameT+REVEAL_HIT};
