// 効果音：Web Audio API でその場で合成する（音声ファイルは使わない）
// ブラウザは操作の前に音を鳴らせないので、「出陣する」を押したときに unlockAudio() を呼ぶ
import { S, cam, clamp } from './state.js';
import { canSee } from './vision.js';
import { SET } from './settings.js';

let ac=null,out=null,voices=0;
export const soundStats={}; // テスト用：鳴らそうとした回数（名前ごと）
const last={},noiseBufs=new WeakMap();
const MAX_VOICES=28;

export function unlockAudio(){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  try{
    if(!ac){
      ac=new AC();
      const comp=ac.createDynamicsCompressor(); // 音が重なっても割れないようにする
      out=ac.createGain();out.connect(comp);comp.connect(ac.destination);
    }
    if(ac.state==='suspended')ac.resume();
    applyVolume();
  }catch(e){ac=null}
}
export function applyVolume(){if(out)out.gain.value=SET.mute?0:SET.volume}
export const audioState=()=>ac?ac.state:'none';

/* ---------- 音の部品 ---------- */
function envelope(c,t,vol,dur){
  const g=c.createGain();
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  return g;
}
function track(src){voices++;src.onended=()=>{voices--}}
// 音程のある音。f から to へ変化する
function tone(d,{f,to,dur=.1,type='sine',vol=.3,at=0}){
  const c=d.context,t=c.currentTime+at,o=c.createOscillator(),g=envelope(c,t,vol,dur);
  o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
  o.connect(g);g.connect(d);track(o);o.start(t);o.stop(t+dur+.02);
}
// ざらついた音（雑音をフィルタに通す）
function noise(d,{dur=.1,f=1200,to,q=1,type='bandpass',vol=.3,at=0}){
  const c=d.context,t=c.currentTime+at;
  let buf=noiseBufs.get(c);
  if(!buf){buf=c.createBuffer(1,c.sampleRate,c.sampleRate);const a=buf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;noiseBufs.set(c,buf)}
  const s=c.createBufferSource(),fl=c.createBiquadFilter(),g=envelope(c,t,vol,dur);
  s.buffer=buf;fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f,t);if(to)fl.frequency.exponentialRampToValueAtTime(to,t+dur);
  s.connect(fl);fl.connect(g);g.connect(d);track(s);s.start(t,Math.random()*.4,dur+.02);
}
// 和音やメロディ
const notes=(d,list,o)=>list.forEach((f,i)=>tone(d,{...o,f,at:(o.at||0)+i*(o.step||0)}));

/* ---------- 音の一覧（[鳴らし方, 同じ音を続けて鳴らすまでの秒数]） ---------- */
export const SFX={
  swing:[d=>noise(d,{dur:.09,f:900,to:2600,q:1.4,vol:.22}),.07],
  shoot:[d=>{tone(d,{f:720,to:380,dur:.07,type:'triangle',vol:.16});noise(d,{dur:.04,f:3000,vol:.08})},.07],
  hit:[d=>{noise(d,{dur:.06,f:1400,q:.8,vol:.32});tone(d,{f:190,to:90,dur:.07,type:'square',vol:.1})},.05],
  hitSkill:[d=>{noise(d,{dur:.1,f:2200,to:600,vol:.28});tone(d,{f:520,to:260,dur:.1,type:'triangle',vol:.16})},.07],
  crit:[d=>{noise(d,{dur:.12,f:2600,to:700,vol:.42});tone(d,{f:150,to:60,dur:.14,type:'square',vol:.2});tone(d,{f:1250,dur:.09,vol:.14})},.08],
  hurt:[d=>{tone(d,{f:150,to:70,dur:.13,type:'sawtooth',vol:.2});noise(d,{dur:.08,f:500,type:'lowpass',vol:.3})},.12],
  shot:[d=>{noise(d,{dur:.18,f:600,to:2400,q:2,vol:.3});tone(d,{f:330,to:660,dur:.14,type:'triangle',vol:.14})},.08],
  area:[d=>{tone(d,{f:130,to:55,dur:.3,vol:.34});noise(d,{dur:.28,f:900,to:200,type:'lowpass',vol:.3})},.1],
  dash:[d=>noise(d,{dur:.2,f:400,to:3000,q:1.8,vol:.34}),.1],
  buff:[d=>notes(d,[440,660],{dur:.14,type:'triangle',vol:.18,step:.06}),.1],
  burn:[d=>{noise(d,{dur:.35,f:1800,to:500,vol:.3});tone(d,{f:220,to:110,dur:.3,type:'sawtooth',vol:.1})},.1],
  ult:[d=>{tone(d,{f:110,to:440,dur:.35,type:'sawtooth',vol:.16});noise(d,{dur:.45,f:300,to:3200,q:1.2,vol:.3});notes(d,[523,784,1046],{dur:.3,vol:.14,step:.05,at:.12})},.15],
  heal:[d=>notes(d,[660,880,1175],{dur:.18,vol:.14,step:.05}),.25],
  shield:[d=>{tone(d,{f:520,to:780,dur:.22,type:'triangle',vol:.16});tone(d,{f:1040,dur:.18,vol:.07,at:.04})},.25],
  kill:[d=>notes(d,[523,659,784,1046],{dur:.22,type:'square',vol:.13,step:.07}),.2],
  assist:[d=>notes(d,[659,880],{dur:.2,type:'triangle',vol:.18,step:.08}),.2],
  takedown:[d=>notes(d,[392,523],{dur:.18,type:'triangle',vol:.12,step:.09}),.3],
  death:[d=>{notes(d,[330,262,196,131],{dur:.35,type:'sawtooth',vol:.13,step:.14});noise(d,{dur:.6,f:700,to:100,type:'lowpass',vol:.25})},.5],
  pop:[d=>tone(d,{f:300,to:140,dur:.08,type:'triangle',vol:.16}),.09],
  towershot:[d=>{tone(d,{f:260,to:90,dur:.22,type:'square',vol:.13});noise(d,{dur:.12,f:700,type:'lowpass',vol:.22})},.2],
  towerwarn:[d=>notes(d,[880,880],{dur:.11,type:'square',vol:.17,step:.16}),1],
  fall:[d=>{noise(d,{dur:1,f:900,to:80,type:'lowpass',vol:.55});tone(d,{f:110,to:35,dur:.9,vol:.4});noise(d,{dur:.25,f:2000,vol:.2,at:.12})},.5],
  coin:[d=>notes(d,[1318,1760],{dur:.13,type:'triangle',vol:.2,step:.06}),.08],
  level:[d=>notes(d,[523,659,784,1046,1318],{dur:.24,type:'triangle',vol:.16,step:.06}),.3],
  augopen:[d=>notes(d,[392,587,880],{dur:.5,vol:.13,step:.1}),.3],
  augpick:[d=>{notes(d,[784,1046,1568],{dur:.35,type:'triangle',vol:.13,step:.04});noise(d,{dur:.3,f:4000,to:8000,vol:.07})},.2],
  buy:[d=>{noise(d,{dur:.05,f:5000,vol:.14});notes(d,[988,1480],{dur:.16,type:'triangle',vol:.17,step:.07,at:.02})},.1],
  sell:[d=>notes(d,[880,587],{dur:.14,type:'triangle',vol:.17,step:.07}),.1],
  respawn:[d=>{tone(d,{f:220,to:880,dur:.4,type:'triangle',vol:.17});noise(d,{dur:.4,f:500,to:3000,vol:.1})},.5],
  win:[d=>notes(d,[523,659,784,1046,784,1046],{dur:.45,type:'triangle',vol:.2,step:.15}),1],
  lose:[d=>notes(d,[440,392,349,262],{dur:.6,type:'triangle',vol:.2,step:.24}),1],
  tick:[d=>tone(d,{f:700,dur:.08,type:'triangle',vol:.25}),.05],
};

// 鳴らす。vol は 0〜1、pan は左右（-1〜1）
export function play(name,vol=1,pan=0,key=name){
  const s=SFX[name];
  if(!s)return false;
  const now=performance.now()/1000;
  if(now-(last[key]??-9)<s[1])return false; // 同じ音の連打は間引く
  last[key]=now;
  soundStats[name]=(soundStats[name]||0)+1;
  if(!ac||ac.state!=='running'||SET.mute||voices>MAX_VOICES)return false;
  const g=ac.createGain();g.gain.value=vol;
  if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(out)}else g.connect(out);
  s[0](g);
  return true;
}

/* ---------- 出来事 → 音 ---------- */
// 自分に関係する音は大きく、ほかは画面の中心から遠いほど小さく。見えていない敵の音は鳴らさない
function playAt(name,e,at){
  const me=S.player,mine=e.u===me||e.t===me;
  if(mine){play(name,1,at===me?0:clamp((at.x-cam.x)/900,-.8,.8),name+'!');return}
  if((e.u&&!canSee(me.team,e.u))||(e.t&&!canSee(me.team,e.t)))return;
  const d=Math.hypot(at.x-cam.x,at.y-cam.y),vol=.55*clamp(1-(d-350)/850,0,1);
  if(vol>.03)play(name,vol,clamp((at.x-cam.x)/900,-.8,.8));
}
const HANDLE={
  attack:e=>playAt(e.ranged?'shoot':'swing',e,e.u),
  hit:e=>playAt(e.crit?'crit':e.kind==='auto'?'hit':'hitSkill',e,e.t),
  hurt:e=>playAt('hurt',e,e.t),
  cast:e=>playAt(e.type,e,e.u),
  heal:e=>playAt('heal',e,e.t),
  shield:e=>playAt('shield',e,e.t),
  down:e=>playAt('pop',e,e.t),
  towershot:e=>playAt('towershot',e,e.u),
  towerwarn:()=>play('towerwarn'),
  fall:()=>play('fall',.8), // 塔とコアの破壊は、どこにいても聞こえる
  coin:()=>play('coin'),level:()=>play('level'),respawn:()=>play('respawn'),
  augopen:()=>play('augopen'),augpick:()=>play('augpick'),buy:()=>play('buy'),sell:()=>play('sell'),
  win:()=>play('win'),lose:()=>play('lose'),
  kill:e=>{
    const me=S.player;
    if(e.t===me)play('death');else if(e.u===me)play('kill');else if(e.assists.includes(me))play('assist');else play('takedown',.6);
  },
};
export function playEvents(evs){
  if(!S.player)return;
  for(const e of evs)HANDLE[e.k]?.(e);
}
