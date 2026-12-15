import { W, MIDY, pick, shuffle, S, cam, mouse } from './state.js';
import { HEROES } from './heroes.js';
import { SPELLS, SPELL_IDS } from './spells.js';
import { drawSpellIcon } from './spellIcons.js';
import { ITEMS } from './items.js';
import { closeShop } from './shop.js';
import { TIERN, TIERC, rollAugs, applyAug } from './augments.js';
import { SET, saveSettings, shakeOn } from './settings.js';
import { unlockAudio, applyVolume } from './sound.js';
import { emit } from './events.js';
import { mkHero, mkTower, mkCore, burst, ring } from './combat.js';

/* ---------- オーグメント選択UI ---------- */
const augEl=document.getElementById('aug'),cardsEl=document.getElementById('augCards'),augRerollBtn=document.getElementById('augReroll');
let curChoices=[];
export function openAug(){if(S.augOpen||S.pendingAug<=0||S.over)return;S.augOpen=true;curChoices=rollAugs(S.player,3);renderAug();augEl.classList.remove('hidden');emit('augopen')}
function renderAug(){
  document.getElementById('augTitle').textContent=`オーグメントを選択（レベル ${S.player.level}）`;
  cardsEl.innerHTML=curChoices.map((a,i)=>`<div class="card ${a.tier}" tabindex="0" data-i="${i}"><div class="t">${TIERN[a.tier]}</div><div class="n">${a.name}</div><div class="tags">${a.tags.map(t=>`<span>${t}</span>`).join('')}</div><div class="d">${a.desc}</div></div>`).join('');
  augRerollBtn.textContent=`引き直す（残り${S.augRerolls}）`;augRerollBtn.disabled=S.augRerolls<=0;
}
export function initUI(){
cardsEl.addEventListener('click',e=>{const c=e.target.closest('.card');if(!c)return;chooseAug(+c.dataset.i)});
cardsEl.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const c=e.target.closest('.card');if(c){e.preventDefault();chooseAug(+c.dataset.i)}}});
augRerollBtn.addEventListener('click',()=>{if(S.augRerolls<=0)return;S.augRerolls--;curChoices=rollAugs(S.player,3);renderAug()});
rolled=pick(HEROES);
for(const [i,key] of ['D','F'].entries())document.getElementById('spell'+key).addEventListener('click',e=>{const b=e.target.closest('button');if(b)chooseSpell(i,b.dataset.id)});
document.getElementById('reroll').addEventListener('click',()=>{if(startRerolls<=0)return;startRerolls--;let n;do{n=pick(HEROES)}while(n===rolled);rolled=n;renderHeroCard()});
// 設定（スキルの発動・通常攻撃の射程）。localStorage に保存する
function syncSettings(){
  for(const b of document.querySelectorAll('#castMode button'))b.classList.toggle('on',b.dataset.m===SET.castMode);
  for(const b of document.querySelectorAll('#rangeMode button'))b.classList.toggle('on',(b.dataset.m==='1')===SET.rangeAlways);
  const v=Math.round(SET.volume*100);document.getElementById('volume').value=v;document.getElementById('volumeVal').textContent=v+'%';
  document.getElementById('mute').classList.toggle('on',SET.mute);
  for(const [id,on] of [['hitstopMode',SET.hitstop],['shakeMode',shakeOn()]])for(const b of document.querySelectorAll('#'+id+' button'))b.classList.toggle('on',(b.dataset.m==='1')===on);
}
syncSettings();
for(const [id,key] of [['hitstopMode','hitstop'],['shakeMode','shake']])document.getElementById(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;SET[key]=b.dataset.m==='1';saveSettings();syncSettings()});
document.getElementById('volume').addEventListener('input',e=>{SET.volume=e.target.value/100;saveSettings();applyVolume();syncSettings()});
document.getElementById('mute').addEventListener('click',()=>{SET.mute=!SET.mute;saveSettings();applyVolume();syncSettings()});
document.getElementById('castMode').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;SET.castMode=b.dataset.m;saveSettings();syncSettings()});
document.getElementById('rangeMode').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;SET.rangeAlways=b.dataset.m==='1';saveSettings();syncSettings()});
document.getElementById('diff').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.diff=+b.dataset.d;for(const x of document.querySelectorAll('#diff button'))x.classList.toggle('on',x===b)});
// 「出陣する」を押したときに、音の準備をする（ブラウザは操作の前に音を鳴らせない）
document.getElementById('go').addEventListener('click',()=>{unlockAudio();startGame()});
document.getElementById('again').addEventListener('click',()=>{document.getElementById('over').classList.add('hidden');rolled=pick(HEROES);startRerolls=2;renderHeroCard();syncSettings();document.getElementById('start').classList.remove('hidden');S.running=false});
renderHeroCard();
}
export function chooseAug(i){const a=curChoices[i];if(!a)return;emit('augpick');applyAug(S.player,a);ring(S.player.x,S.player.y,TIERC[a.tier],110);burst(S.player.x,S.player.y,TIERC[a.tier],30);S.pendingAug--;S.augOpen=false;augEl.classList.add('hidden');if(S.pendingAug>0)openAug()}
/* ---------- 開始・終了 ---------- */
let rolled=null,startRerolls=2;
const mySpells=['flash','snowball']; // [D, F]
// 選んだ英雄のレベル3相当の値で説明を出す
const preview=()=>({level:3,maxHp:rolled.hp+rolled.hpg*2});
function renderSpells(){
  for(const [i,key] of ['D','F'].entries()){
    const row=document.getElementById('spell'+key);
    row.innerHTML=`<kbd>${key}</kbd>`+SPELL_IDS.map(id=>`<button type="button" data-id="${id}" class="${mySpells[i]===id?'on':''}" aria-pressed="${mySpells[i]===id}" title="${SPELLS[id].desc(preview())}（CD ${SPELLS[id].cd}秒）"><canvas width="44" height="44"></canvas><span>${SPELLS[id].name}</span></button>`).join('');
    for(const b of row.querySelectorAll('button'))drawSpellIcon(b.firstChild.getContext('2d'),b.dataset.id,22,22,18);
  }
  document.getElementById('spellDesc').innerHTML=['D','F'].map((key,i)=>{const sp=SPELLS[mySpells[i]];return `<div><b>${key} ${sp.name}</b>${sp.kana?`<small>（${sp.kana}）</small>`:''}（CD ${sp.cd}秒）　${sp.desc(preview())}</div>`}).join('');
}
// もう片方で使っているスペルを選んだら、入れ替える
function chooseSpell(slot,id){
  const other=1-slot;
  if(mySpells[other]===id)mySpells[other]=mySpells[slot];
  mySpells[slot]=id;renderSpells();
}
function renderHeroCard(){
  const d=rolled;
  document.getElementById('heroCard').innerHTML=`<div class="port" style="background:radial-gradient(circle at 35% 30%,#fff,${d.color} 45%,#1a2036)">${d.glyph}</div>
  <div><div class="ht">${d.role}　/　${d.title}　/　${d.mp?'マナ':d.hpCost?'体力を消費':'リソースなし'}・スキルは${d.dmgType==='magic'?'魔法':'物理'}ダメージ</div><div class="hn">${d.name}</div>
  <div class="abl">${['Q','W','E','R'].map(k=>`<div class="ab"><kbd>${k}</kbd><b>${d.ab[k].name}</b>${d.mp?`<small>　マナ${d.ab[k].cost}</small>`:d.hpCost?`<small>　体力${Math.round(d.ab[k].cost*100)}%</small>`:''}<br>${d.ab[k].desc}</div>`).join('')}</div></div>`;
  const b=document.getElementById('reroll');b.textContent=`引き直す（残り${startRerolls}）`;b.disabled=startRerolls<=0;
  renderSpells();
}
// テスト用：自分の英雄とサブスペルも毎回ランダムにする（青の側だけ固定にならないように）
export function randomizePick(){rolled=pick(HEROES);mySpells.splice(0,2,...shuffle(SPELL_IDS).slice(0,2))}

export function startGame(){
  S.aim=null;S.units=[];S.HER=[];S.projs=[];S.aoes=[];S.deploys=[];S.cages=[];S.parts=[];S.texts=[];S.timers=[];S.feed=[];S.ev=[];S.score=[0,0];S.gameT=0;S.nextWave=4;S.wave=0;closeShop();S.over=false;S.paused=false;S.augRerolls=3;S.pendingAug=0;S.augOpen=false;S.amode=false;S.showScore=false;mouse.down=false;S.hudRects=[];
  for(const t of [0,1]){const s=t?-1:1,b=t?W:0;mkTower(t,b+s*1750,1);mkTower(t,b+s*1150,2);mkCore(t,b+s*600)}
  S.relics=[{x:1450,y:MIDY-150,t:30},{x:2150,y:MIDY+160,t:30},{x:W-2150,y:MIDY-160,t:30},{x:W-1450,y:MIDY+150,t:30}];
  const allies=shuffle(HEROES.filter(h=>h!==rolled)).slice(0,4),enemies=shuffle(HEROES).slice(0,5);
  S.player=mkHero(rolled,0,true,2);
  allies.forEach((d,i)=>mkHero(d,0,false,i<2?i:i+1));
  enemies.forEach((d,i)=>mkHero(d,1,false,i));
  for(const h of S.HER)h.spells=h.isPlayer?mySpells.slice():shuffle(SPELL_IDS).slice(0,2);
  for(const h of S.HER)if(!h.isPlayer){const c=rollAugs(h,1)[0];if(c)applyAug(h,c);h.hp=h.maxHp}
  cam.x=S.player.x;
  document.getElementById('start').classList.add('hidden');
  S.running=true;S.pendingAug=1;openAug();
}
export function endGame(w){
  if(S.over)return;S.over=true;closeShop();
  const win=w===S.player.team;
  emit(win?'win':'lose');
  document.getElementById('overTitle').textContent=win?'勝利 ― 優雅なる幕引きです':'敗北 ― 次こそは雪辱を';
  document.getElementById('overSub').textContent=`試合時間 ${Math.floor(S.gameT/60)}分${Math.floor(S.gameT%60)}秒　／　${S.score[0]} 対 ${S.score[1]}`;
  const row=h=>`<tr><td class="${h.team?'tr':'tb'}">${h.name}${h===S.player?'（あなた）':''}</td><td class="n">${h.level}</td><td class="n">${h.k} / ${h.d} / ${h.a}</td><td class="n">${h.cs}</td><td class="n">${Math.floor(h.earned)}</td><td>${h.items.map(i=>ITEMS[i].name).join('・')}</td><td>${h.augs.map(a=>a.name).join('・')}</td></tr>`;
  document.getElementById('overTable').innerHTML=`<thead><tr><th>英雄</th><th>Lv</th><th>K / D / A</th><th>CS</th><th>獲得G</th><th>アイテム</th><th>オーグメント</th></tr></thead><tbody>${S.HER.map(row).join('')}</tbody>`;
  document.getElementById('over').classList.remove('hidden');
}
