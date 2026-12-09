// 英雄の定義で使う共通の部品
export { SP, clampRange, later } from '../util.js';
export { rnd, dist, S } from '../state.js';
export { shieldU, buffU, heal, burst, ring, shot, aoe, dash, homing, dealDamage, applySlow, applyStun, clampPos } from '../combat.js';
export { enemiesIn, pickEnemy, pickAlly, sector, telegraph, addMark, marksOf, detonate, dispel, makeCage, addAura, startChannel, placeTurret, deploy } from '../mech.js';

// ステータスの並び：体力 成長 / マナ 成長 / 攻撃力 成長 / 攻撃速度 成長 / 物防 成長 / 魔防 成長 / 移動 / 射程 / 体力回復 / マナ回復
export const st=(hp,hpg,mp,mpg,ad,adg,as,asg,armor,armorg,mr,mrg,ms,range,hpr,mpr)=>({hp,hpg,mp,mpg,ad,adg,as,asg,armor,armorg,mr,mrg,ms,range,hpr,mpr});
