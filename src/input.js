import { cv } from './render/canvas.js';
import { updateMouse } from './render/scene.js';
import { dist, S, mouse } from './state.js';
import { rad, attackRange, isStruct, isProtected, nearestEnemy, clickTarget } from './util.js';
import { act, castAbility } from './combat.js';
import { aimOf, ready } from './aim.js';
import { SET, saveSettings } from './settings.js';
import { useItem } from './itemEffects.js';
import { play, applyVolume } from './sound.js';
import { toggleShop, closeShop, shopOpen } from './shop.js';

/* ---------- プレイヤー操作 ---------- */
export function playerCtl(h,dt){
  if(mouse.down&&h.order==='move'&&!h.target&&!overHUD(mouse.x,mouse.y))h.moveTo={x:mouse.wx,y:mouse.wy};
  if(h.target&&h.autoAcq&&dist(h,h.target)>attackRange(h)+rad(h.target)+140)h.target=null;
  // 立ち止まっているときと攻撃移動中は、射程内の敵を自動で狙う（攻撃移動の行き先は残す）
  if(h.order==='amove'&&!h.moveTo&&!h.target)h.order=null;
  if(!h.target&&(!h.moveTo||h.order==='amove')){const t=nearestEnemy(h,attackRange(h)+40,true);if(t){h.target=t;h.autoAcq=true}}
  act(h,dt);
}
function clickFx(x,y,c){S.parts.push({ring:1,x,y,r0:22,r1:4,life:.3,max:.3,color:c})}
function overHUD(x,y){return S.hudRects.some(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)}
function canOrder(){return !!S.player&&!S.player.dead&&S.running&&!S.paused&&!S.augOpen&&!S.over}
function clickOrder(){
  if(!canOrder())return;
  const t=mouse.hover;
  if(t){S.player.target=t;S.player.autoAcq=false;S.player.moveTo=null;S.player.order='attack';clickFx(t.x,t.y,'#ff5a5a')}
  else{S.player.target=null;S.player.moveTo={x:mouse.wx,y:mouse.wy};S.player.order='move';clickFx(mouse.wx,mouse.wy,'#7dffb0')}
}
// 射程が見えているとき（Aを押したあと、または射程の常時表示がオン）の左クリック：カーソルにいちばん近い敵を攻撃。敵英雄を優先し、近くに敵がいなければその地点へ攻撃移動
export const rangeShown=()=>S.amode||SET.rangeAlways;
function attackMove(){
  if(!canOrder())return;
  const b=clickTarget(S.player.team,mouse.wx,mouse.wy);
  if(b){S.player.target=b;S.player.autoAcq=false;S.player.moveTo=null;S.player.order='attack';clickFx(b.x,b.y,'#ff5a5a')}else{S.player.target=null;S.player.moveTo={x:mouse.wx,y:mouse.wy};S.player.order='amove';clickFx(mouse.wx,mouse.wy,'#ffb37d')}
}
// スキル・サブスペル・アイテムの発動（key は 'Q'〜'R'・'D'・'F'・'I0'〜'I5'）
function fire(key){
  if(key[0]==='I')useItem(S.player,+key.slice(1));else castAbility(S.player,key,mouse.wx,mouse.wy);
}
// 押した：「範囲を見てから発動」なら狙いを出す。狙いのないもの・撃てないとき（理由の表示のため）・すぐ発動の設定のときは、そのまま発動
function pressKey(key,code){
  const h=S.player;
  if(SET.castMode==='instant'||!aimOf(h,key)||!ready(h,key)){S.aim=null;fire(key);return}
  S.aim=key;S.aimCode=code;
}
// 離した：マウスのいまの位置で発動
function releaseKey(){const key=S.aim;S.aim=null;if(key&&canOrder())fire(key)}
/* ---------- 入力 ---------- */
export function initInput(){
// 開始画面やショップの上でも、ブラウザの右クリックメニューは出さない
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousemove',e=>{if(!(e.buttons&2))mouse.down=false;mouse.x=e.clientX;mouse.y=e.clientY;if(S.running&&S.player)updateMouse()});
cv.addEventListener('mousedown',e=>{mouse.x=e.clientX;mouse.y=e.clientY;if(S.running&&S.player)updateMouse();
  if(S.paused){ // 一時停止中は、設定のボタンだけ押せる
    const b=e.button===0&&(S.pauseBtns||[]).find(r=>mouse.x>=r.x&&mouse.x<=r.x+r.w&&mouse.y>=r.y&&mouse.y<=r.y+r.h);
    if(b){SET[b.key]=b.val;saveSettings();applyVolume();play('tick')}
    return;
  }
  if(overHUD(mouse.x,mouse.y))return;
  e.preventDefault();
  // 右クリックで移動・攻撃。左クリックは、攻撃移動（A）の地点指定だけに使う
  if(e.button===2){S.amode=false;if(S.aim){S.aim=null;return}mouse.down=true;clickOrder()}
  else if(e.button===0&&rangeShown()){S.amode=false;attackMove()}});
addEventListener('mouseup',e=>{if(e.button===2)mouse.down=false});
addEventListener('keydown',e=>{
  if(!S.running)return;
  if(e.code==='Tab'){e.preventDefault();S.showScore=true;return}
  if(e.code==='Escape'){if(S.aim){S.aim=null;return}if(S.amode){S.amode=false;return}if(shopOpen()){closeShop();return}if(!S.augOpen&&!S.over)S.paused=!S.paused;return}
  if(S.augOpen||S.over||!S.player)return;
  if(e.code==='KeyP'){toggleShop();return}
  if(S.paused)return;
  const num=/^(?:Digit|Numpad)([1-6])$/.exec(e.code);
  const map={KeyQ:'Q',KeyW:'W',KeyE:'E',KeyR:'R',KeyD:'D',KeyF:'F'};
  const key=num?'I'+(+num[1]-1):map[e.code];
  if(key){e.preventDefault();if(!e.repeat)pressKey(key,e.code)}
  else if(e.code==='KeyS'){S.amode=false;mouse.down=false;S.player.target=null;S.player.moveTo=null;S.player.order=null}
  else if(e.code==='KeyA'){S.amode=true}
});
addEventListener('keyup',e=>{if(e.code==='Tab')S.showScore=false;if(S.aim&&S.aimCode===e.code)releaseKey()});
addEventListener('blur',()=>{S.aim=null;mouse.down=false;S.showScore=false;S.amode=false});
}
