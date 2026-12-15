// 手応えの演出：ヒットストップ（一瞬の停止）と画面の揺れ。自分が関わるときだけ起こす
// ゲームの処理には手を入れず、main.js が「止める」と言われたフレームだけ update を呼ばない
import { S } from './state.js';
import { SET, shakeOn } from './settings.js';

// [止める秒数, 揺れの大きさ]
export const FEEL={crit:[.04,5],ult:[.07,9],kill:[.09,12],death:[.12,16]};
export const STOP_GAP=.25,SHAKE_TIME=.2; // 続けて止まらないように、停止が終わってから GAP 秒は止めない
let stop=0,since=9,shake=0,amp=0,clock=0;
export const feelState=()=>({stop:Math.max(0,stop),shake:Math.max(0,shake)});
const clear=()=>{stop=0;shake=0};

// 毎フレーム呼ぶ。blocked（一時停止・ショップ・オーグメント選択・決着後）なら打ち切る。戻り値が true のフレームはゲームを進めない
export function feelTick(dt,blocked){
  since+=dt;clock+=dt;
  if(blocked){clear();return false}
  if(shake>0)shake-=dt;
  if(stop>0){stop-=dt;return true}
  return false;
}
export function feelEvents(evs,blocked){
  if(blocked){clear();return}
  const me=S.player;
  let best=null;
  for(const e of evs){
    const k=e.k==='hit'&&e.u===me?(e.ult?'ult':e.crit?'crit':null):e.k==='kill'?(e.t===me?'death':e.u===me?'kill':null):null;
    if(k&&(!best||FEEL[k][0]>FEEL[best][0]))best=k;
  }
  if(!best)return;
  const [t,a]=FEEL[best];
  if(SET.hitstop&&since>=STOP_GAP){stop=t;since=-t}
  if(shakeOn()&&(shake<=0||a>=amp)){shake=SHAKE_TIME;amp=a}
}
// カメラをずらす量（地面の上の x, z）
export function shakeOffset(){
  if(shake<=0)return [0,0];
  const a=amp*shake/SHAKE_TIME;
  return [Math.sin(clock*95)*a,Math.cos(clock*73)*a*.7];
}
