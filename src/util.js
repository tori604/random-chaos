import { W, dist, S, DIFF, TUNE } from './state.js';
import { canSee } from './vision.js';
export { canSee };

/* ---------- ユーティリティ ---------- */
// 左クリックで攻撃する相手：カーソルにいちばん近い敵。敵英雄を優先し、近くに英雄がいなければミニオンや塔。いなければ null
export const CLICK_RADIUS=380;
export function clickTarget(team,x,y){
  let hero=null,other=null,hd=CLICK_RADIUS,od=CLICK_RADIUS;
  for(const u of S.units){
    if(u.dead||u.team===team||!canSee(team,u)||(isStruct(u)&&isProtected(u)))continue;
    const d=Math.hypot(u.x-x,u.y-y)-rad(u);
    if(u.kind==='hero'){if(d<hd){hd=d;hero=u}}else if(d<od){od=d;other=u}
  }
  return hero||other;
}
// いまの塔の軽減率（攻める側のミニオンがいないとき）。20分以降は弱まる
export const guardRate=()=>S.gameT>=TUNE.lateMin*60?TUNE.towerGuardLate:TUNE.towerGuard;
export const rad=u=>u.r*(1+bsum(u,'size'));
export function bsum(u,k){let s=0;for(const b of u.buffs)if(b.m[k])s+=b.m[k];return s}
const botMul=h=>h.isPlayer?1:DIFF[S.diff].dmg;
export const AD=h=>h.s.ad*(1+bsum(h,'ad'))*botMul(h);
export const AP=h=>h.s.ap*(1+bsum(h,'ap'))*botMul(h);
// スキルの威力。魔法の英雄は魔力。物理の英雄は攻撃力に、レベルによる補正を足した値
export function SP(h){
  const d=h.def;
  if(d.dmgType==='magic')return AP(h);
  return AD(h)+(d.curve[0]-d.ad+(d.curve[1]-d.adg)*(h.level-1))*botMul(h);
}
export const hasMana=h=>h.def.mp>0;
// 英雄・ミニオン・砲台（スキルや範囲の対象になるもの）
export const isMob=u=>u.kind==='hero'||u.kind==='minion'||u.kind==='turret';
export function effMS(u){let ms=(u.kind==='hero'?u.s.ms:u.ms)*TUNE.moveScale*(1+bsum(u,'ms')+(u.huntOn?bsum(u,'hunt'):0));if(u.slowT>0)ms*=1-u.slowA;return ms}
export function effAS(u){return Math.min(2.5,(u.kind==='hero'?u.s.as:u.as)*(1+bsum(u,'as'))*(u.chillT>0?.8:1))}
// 英雄の通常攻撃は、アイテムや強化で伸びてもタワーの射程まで
export const attackRange=u=>u.kind==='hero'?Math.min(TUNE.towerRange,u.s.range+bsum(u,'range')):u.range;
export const isStruct=u=>u.kind==='tower'||u.kind==='core';
// タワーの射程内に、攻める側のミニオンがいるか
export function towerCovered(tw){return S.units.some(m=>m.kind==='minion'&&!m.dead&&m.team!==tw.team&&dist(m,tw)<tw.range+rad(m))}
export const fountainX=t=>t?W-60:60;
export function clampRange(h,x,y,m){const dx=x-h.x,dy=y-h.y,d=Math.hypot(dx,dy);return d<=m?{x,y}:{x:h.x+dx/d*m,y:h.y+dy/d*m}}
export function isProtected(t){if(t.kind==='tower'&&t.tier===2)return S.units.some(u=>u.kind==='tower'&&u.team===t.team&&u.tier===1&&!u.dead);if(t.kind==='core')return S.units.some(u=>u.kind==='tower'&&u.team===t.team&&!u.dead);return false}
export function validTarget(u,t){return t&&!t.dead&&t.team!==u.team&&canSee(u.team,t)&&!(isStruct(t)&&isProtected(t))}
export function later(t,fn){S.timers.push({t,fn,cast:S.cur})}
export function nearestEnemy(u,range,structs){let b=null,bd=range;for(const e of S.units){if(e.dead||e.team===u.team||!canSee(u.team,e))continue;if(isStruct(e)&&(!structs||isProtected(e)))continue;const d=dist(u,e)-rad(e);if(d<bd){bd=d;b=e}}return b}
