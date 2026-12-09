import { W, dist, S, DIFF } from './state.js';

/* ---------- ユーティリティ ---------- */
export const rad=u=>u.r*(1+bsum(u,'size'));
function bsum(u,k){let s=0;for(const b of u.buffs)if(b.m[k])s+=b.m[k];return s}
export const P=h=>h.s.pw*(1+bsum(h,'pw'))*(h.isPlayer?1:DIFF[S.diff].dmg);
export function effMS(u){let ms=(u.kind==='hero'?u.s.ms:u.ms)*(1+bsum(u,'ms'));if(u.slowT>0)ms*=1-u.slowA;return ms}
export function effAS(u){return Math.min(2.5,(u.kind==='hero'?u.s.as:u.as)*(1+bsum(u,'as')))}
export const attackRange=u=>u.kind==='hero'?u.s.range:u.range;
export const isStruct=u=>u.kind==='tower'||u.kind==='core';
export const fountainX=t=>t?W-60:60;
export function clampRange(h,x,y,m){const dx=x-h.x,dy=y-h.y,d=Math.hypot(dx,dy);return d<=m?{x,y}:{x:h.x+dx/d*m,y:h.y+dy/d*m}}
export function isProtected(t){if(t.kind==='tower'&&t.tier===2)return S.units.some(u=>u.kind==='tower'&&u.team===t.team&&u.tier===1&&!u.dead);if(t.kind==='core')return S.units.some(u=>u.kind==='tower'&&u.team===t.team&&!u.dead);return false}
export function validTarget(u,t){return t&&!t.dead&&t.team!==u.team&&!(isStruct(t)&&isProtected(t))}
export function later(t,fn){S.timers.push({t,fn})}
export function nearestEnemy(u,range,structs){let b=null,bd=range;for(const e of S.units){if(e.dead||e.team===u.team)continue;if(isStruct(e)&&(!structs||isProtected(e)))continue;const d=dist(u,e)-rad(e);if(d<bd){bd=d;b=e}}return b}
