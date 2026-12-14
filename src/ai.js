import { canSee, bushAt, BUSHES } from './vision.js';
import { W, LT, LB, MIDY, rnd, clamp, dist, S, DIFF, TUNE } from './state.js';
import { rad, AD, hasMana, attackRange, isStruct, towerCovered, fountainX, isProtected, nearestEnemy, validTarget } from './util.js';
import { act, castAbility } from './combat.js';
import { spellKey, IGNITE } from './spells.js';
import { useItem, has } from './itemEffects.js';
import { ITEMS } from './items.js';
import { marksOf } from './mech.js';

/* ---------- ボットAI ---------- */
function enemyTowerAt(team,x,y,pad){for(const tw of S.units)if(tw.kind==='tower'&&!tw.dead&&tw.team!==team&&Math.hypot(tw.x-x,tw.y-y)<tw.range+(pad||0))return tw;return null}
export function botCtl(h,dt){if(h.stasisT>0)return;h.aiT-=dt;if(h.aiT<=0){h.aiT=DIFF[S.diff].think+Math.random()*.08;botThink(h)}act(h,dt)}
function aimAt(h,t,speed){const d=dist(h,t),k=speed?d/speed:0,acc=DIFF[S.diff].acc;return{x:t.x+t.vx*k*acc+rnd(-30,30)*(1-acc),y:t.y+t.vy*k*acc+rnd(-30,30)*(1-acc)}}
// 下がる場所：いちばん前にある味方タワーの後ろ（タワーがなければコアの後ろ）
function guardSpot(h){
  const dir=h.team?-1:1;
  let front=null;
  for(const u of S.units)if(u.kind==='tower'&&!u.dead&&u.team===h.team&&(!front||(u.x-front.x)*dir>0))front=u;
  const base=front||S.units.find(u=>u.kind==='core'&&u.team===h.team);
  // 建物の正面でつかえないように、上下どちらかへずらす
  return {x:base.x-dir*150,y:MIDY+(h.laneOff<0?-1:1)*(70+Math.abs(h.laneOff)*.4)};
}
// 近くにある、安全に取れる回復レリック
function safeRelic(h,range){
  let best=null,bd=range;
  for(const r of S.relics){
    if(r.t>S.gameT)continue;
    const d=dist(h,r);
    if(d<bd&&!enemyTowerAt(h.team,r.x,r.y,0)&&!S.HER.some(e=>e.team!==h.team&&!e.dead&&canSee(h.team,e)&&dist(e,r)<300)){bd=d;best=r}
  }
  return best;
}
// 勝てそうか：生きている英雄の数と、体力の合計で、味方が敵を上回っている（強気のとき、ミニオンを待たずに攻める）
export function pushScore(h){
  let a=0,e=0,ha=0,he=0;
  for(const u of S.HER){if(u.dead)continue;if(u.team===h.team){a++;ha+=u.hp}else{e++;he+=u.hp}}
  if(!a)return -9;if(!e)return 9;
  return (a-e)+(ha/he-1)*2;
}
// ---- 草むら ----
// 敵英雄が草むらのそばで見えなくなったら、その草むらを8秒間「あやしい」と覚える（見えている敵の位置しか覚えない）
const MEM=[{t:-1,last:{},probe:{}},{t:-1,last:{},probe:{}}];
function suspects(team){
  const m=MEM[team];
  if(m.t>S.gameT){m.last={};m.probe={}} // 新しい試合
  if(m.t!==S.gameT){
    m.t=S.gameT;
    for(const e of S.HER){
      if(e.team===team)continue;
      if(e.dead){delete m.last[e.id];continue}
      if(canSee(team,e))m.last[e.id]={t:S.gameT,b:bushAt(e.x,e.y,90)};
    }
  }
  const out=[];
  for(const e of S.HER){
    if(e.team===team||e.dead||canSee(team,e))continue;
    const l=m.last[e.id];if(l&&l.b>=0&&S.gameT-l.t<8&&!out.includes(l.b))out.push(l.b);
  }
  return out;
}
// 体力に余裕があるとき、あやしい草むらへ範囲スキルを撃ち込んで確かめる（当たると2秒見える）
function botProbe(h){
  const m=MEM[h.team];
  for(const b of suspects(h.team).sort((p,q)=>dist(h,BUSHES[p])-dist(h,BUSHES[q]))){
    const bu=BUSHES[b];if((m.probe[b]||0)>S.gameT)continue;
    for(const k of ['Q','W','E']){
      const ai=h.def.ab[k].ai;
      if(ai?.type!=='aoe'||h.cds[k]>0||dist(h,bu)>ai.range)continue;
      if(hasMana(h)&&h.mp<h.maxMp*.4)continue;
      if(castAbility(h,k,bu.x,bu.y)){m.probe[b]=S.gameT+5;return true}
    }
  }
  return false;
}
// 逃げるとき、後ろ寄りの近い草むらで姿を消す
function hideBush(h,dir){
  let best=-1,bd=450;
  BUSHES.forEach((b,i)=>{const d=dist(h,b);if(d<bd&&(b.x-h.x)*dir<=120&&!enemyTowerAt(h.team,b.x,b.y,0)&&!S.HER.some(e=>e.team!==h.team&&!e.dead&&canSee(h.team,e)&&bushAt(e.x,e.y)===i)){bd=d;best=i}});
  return best;
}
// アサシンの待ち伏せ：敵英雄が近づいてきそうな草むら（敵に近く、自分から500以内、塔の射程の外）に入って待ち、近づいたら飛び出して仕掛ける。ほかのクラスは使わない
function botAmbush(h,near,nd,hpP){
  const A=h.ambush,inB=bushAt(h.x,h.y),P=h.pounce;
  if(P){ // 飛び出したあとは、2.5秒間は仕掛けきる（体力が減ったら下がる）
    if(S.gameT<P.until&&!h.retreat&&hpP>=.35&&validTarget(h,P.t)){h.target=P.t;h.moveTo=null;botAbilities(h,P.t,dist(h,P.t),false);return true}
    h.pounce=null;
  }
  if(A){
    if(h.retreat||hpP<.55||S.gameT>A.until){h.ambush=null;h.ambushCd=S.gameT+12;return false}
    if(inB===A.b){
      if(near&&nd<520&&!enemyTowerAt(h.team,near.x,near.y,0)){h.ambush=null;h.ambushCd=S.gameT+10;h.pounce={t:near,until:S.gameT+2.5};h.target=near;h.moveTo=null;botAbilities(h,near,nd,false);return true} // 飛び出す
      h.target=null;h.moveTo=null;return true; // 息を潜める
    }
    h.target=null;h.moveTo={x:BUSHES[A.b].x,y:BUSHES[A.b].y};return true;
  }
  if(h.retreat||hpP<.7||(h.ambushCd||0)>S.gameT||!near||nd<650||nd>1700)return false;
  let bi=-1,bd=1e9;
  BUSHES.forEach((b,i)=>{
    if(dist(h,b)>500||enemyTowerAt(h.team,b.x,b.y,0))return;
    if(S.HER.some(e=>e.team!==h.team&&!e.dead&&canSee(h.team,e)&&bushAt(e.x,e.y)===i))return; // 敵がもう入っている草むらは使わない
    const d=Math.hypot(b.x-near.x,b.y-near.y);if(d<nd&&d<bd){bd=d;bi=i}
  });
  if(bi<0)return false;
  h.ambush={b:bi,until:S.gameT+8};
  return botAmbush(h,near,nd,hpP);
}
function botThink(h){
  suspects(h.team); // 見えている敵の位置を覚える
  botThink0(h);
  // あやしい草むらの中へは、自分から入らない（縁で止まる）
  if(h.moveTo){const b=bushAt(h.moveTo.x,h.moveTo.y);if(b>=0&&suspects(h.team).includes(b)&&bushAt(h.x,h.y)!==b)h.moveTo={x:BUSHES[b].x-(h.team?-1:1)*(BUSHES[b].rx+40),y:h.moveTo.y}}
}
function botThink0(h){
  const dir=h.team?-1:1,hpP=h.hp/h.maxHp,myR=attackRange(h);
  let near=null,nd=1e9;for(const e of S.HER){if(e.dead||e.team===h.team||!canSee(h.team,e))continue;const d=dist(h,e);if(d<nd){nd=d;near=e}} // 見えない敵の位置は分からない
  const threat=nd<900,home=guardSpot(h);
  const relic=hpP<.5?safeRelic(h,hpP<.25||h.retreat?800:450):null;
  if(hpP>.45){h.retreat=false;h.rested=false}
  else if(hpP<.25&&(!h.rested||threat))h.retreat=true;
  // タワーの後ろまで下がって、敵もレリックもなければ、慎重に前線へ戻る
  if(h.retreat&&!threat&&!relic&&(h.x-home.x)*dir<=40){h.retreat=false;h.rested=true}
  botItems(h,nd);
  if(botSpells(h,near,nd))return;
  if(relic&&(h.retreat||nd>400)){
    botAbilities(h,near,nd,true);
    h.target=null;h.moveTo={x:relic.x,y:relic.y};return;
  }
  if(nd>1000&&!h.retreat&&hpP>=.7&&botProbe(h))return; // 近くに見えている敵がいないとき
  if(h.def.role==='アサシン'&&botAmbush(h,near,nd,hpP))return;
  if(h.retreat){
    botAbilities(h,near,nd,true);
    // 逃げるときは、近くの草むらに入って姿を隠す（入ったら少しだけ息を潜める）
    const hb=hpP<.45?hideBush(h,dir):-1,inB=bushAt(h.x,h.y);
    if(hb>=0&&inB!==hb){h.target=null;h.moveTo={x:BUSHES[hb].x,y:BUSHES[hb].y};return}
    if(inB>=0&&hpP<.45&&!(near&&nd<350)){if(!(h.hideUntil>S.gameT)&&!(h.hideDone>S.gameT))h.hideUntil=S.gameT+2.5;if(h.hideUntil>S.gameT){h.target=null;h.moveTo=null;return}h.hideDone=S.gameT+20}
    // 下がりきったあとは、届く敵だけ殴り返す
    if((h.x-home.x)*dir<=40&&near&&nd<=myR){h.target=near;h.moveTo=null}
    else{h.target=null;h.moveTo=home}
    return;
  }
  // 塔の下で殴られていたら下がる
  const twHere=enemyTowerAt(h.team,h.x,h.y,rad(h));
  // 勝てそうで体力に余裕があるときは、ミニオンがいなくても塔の下で戦う。ただし、塔に狙われていて体力が半分を切ったら下がる
  const aggro=pushScore(h)>=TUNE.aggroScore&&hpP>=TUNE.aggroHp;
  const dive=aggro&&!(twHere&&twHere.target===h&&hpP<.5);
  if(twHere&&(twHere.target===h||!towerCovered(twHere))&&!dive&&!(near&&near.hp/near.maxHp<.2)){h.target=null;h.moveTo={x:twHere.x-dir*(twHere.range+80),y:h.y};botAbilities(h,near,nd,true);return}
  let tgt=null;
  if(near&&nd<760){
    const allyN=S.HER.filter(a=>a.team===h.team&&!a.dead&&dist(a,near)<800).length,enN=S.HER.filter(e=>e.team!==h.team&&!e.dead&&canSee(h.team,e)&&dist(e,near)<800).length;
    const tw=enemyTowerAt(h.team,near.x,near.y,40);
    if((!tw||aggro||near.hp/near.maxHp<.2)&&(hpP>.4||near.hp/near.maxHp<hpP)&&allyN+1>=enN)tgt=near;
  }
  if(botAbilities(h,tgt||near,nd,false))return;
  if(tgt){
    h.target=tgt;h.moveTo=null;
    if(myR>300&&nd<myR*.55&&h.atkCd>.12){const a=Math.atan2(h.y-tgt.y,h.x-tgt.x);h.target=null;h.moveTo={x:h.x+Math.cos(a)*130,y:h.y+Math.sin(a)*130}}
    return;
  }
  // レーン戦
  let front=null;for(const m of S.units)if(m.kind==='minion'&&!m.dead&&m.team===h.team&&(!front||(m.x-front.x)*dir>0))front=m;
  let anchorX;
  if(front)anchorX=front.x-dir*(myR>300?230:110);
  else if(hpP>=TUNE.stayHp){
    // 味方のミニオンがいなくても、体力に余裕があるうちは前線（敵のミニオンや敵英雄の近く）に残る。敵の塔の射程には入らない
    let fo=null,fd=1e9;
    for(const u of S.units){if(u.dead||u.team===h.team||!canSee(h.team,u)||!(u.kind==='minion'||u.kind==='hero'))continue;const d=dist(h,u);if(d<fd){fd=d;fo=u}}
    const px=fo?fo.x-dir*Math.min(myR*.8,400):W/2;
    anchorX=enemyTowerAt(h.team,px,MIDY,60)?h.x-dir*60:px;
  }
  else{const tws=S.units.filter(t=>t.kind==='tower'&&!t.dead&&t.team===h.team).sort((a,b)=>(b.x-a.x)*dir);anchorX=tws.length?tws[0].x-dir*40:fountainX(h.team)+dir*500}
  if(hpP<.35)anchorX-=dir*150; // 体力が少ないときは後ろ寄りに立つ
  let best=null,bd=myR+320;
  for(const u of S.units){
    if(u.dead||u.team===h.team||u.kind==='hero'||!canSee(h.team,u))continue;
    if(isStruct(u)&&(isProtected(u)||!towerCovered(u)&&u.kind==='tower'&&!aggro))continue;
    const tw=enemyTowerAt(h.team,u.x,u.y,0);if(tw&&!towerCovered(tw)&&u!==tw&&!aggro)continue;
    let d=dist(h,u)-rad(u);
    // とどめを刺せるミニオンを最優先（大砲は特に）
    if(u.kind==='minion'&&u.hp<AD(h)*100/(100+u.armor)*1.15)d-=u.type==='cannon'?600:400;
    if(d<bd){bd=d;best=u}
  }
  if(best){h.target=best;h.moveTo=null}
  else if(aggro&&!front){ // 味方のミニオンがいなくても、勝てそうなら、敵のいちばん手前の塔へ向かう
    const tw=S.units.filter(t=>t.kind==='tower'&&!t.dead&&t.team!==h.team&&!isProtected(t)).sort((a,b)=>(a.x-b.x)*dir)[0];
    h.target=null;h.moveTo=tw?{x:tw.x-dir*(Math.min(myR,tw.range)-40),y:clamp(MIDY+h.laneOff,LT+40,LB-40)}:{x:anchorX,y:clamp(MIDY+h.laneOff,LT+40,LB-40)};
  }
  else{h.target=null;h.moveTo={x:anchorX,y:clamp(MIDY+h.laneOff,LT+40,LB-40)}}
}
// サブスペルの使いどころ。移動した（そのまま次の判断を待つ）ときだけ true
function botItems(h,nd){
  const slot=p=>h.items.findIndex(id=>ITEMS[id].p.includes(p));
  if(has(h,'stasis')&&h.hp<h.maxHp*.25&&nd<450)useItem(h,slot('stasis'));
  if(has(h,'locket')&&nd<900&&S.HER.some(a=>a.team===h.team&&!a.dead&&dist(a,h)<500&&a.hp<a.maxHp*.5))useItem(h,slot('locket'));
}
function botSpells(h,e,nd){
  if(!e||h.dead)return false;
  const hpP=h.hp/h.maxHp,eP=e.hp/e.maxHp,myR=attackRange(h);
  const quick=Math.random()<.4+DIFF[S.diff].acc*.6; // 弱いボットは反応が鈍い
  const ready=id=>{const k=spellKey(h,id);return k&&h.cds[k]<=0&&quick?k:null};
  let k;
  // 守り
  if((k=ready('heal'))&&hpP<.4&&nd<800)castAbility(h,k,h.x,h.y);
  if((k=ready('ghost'))){
    const flee=h.retreat&&nd<600;
    const chase=!h.retreat&&hpP>.5&&eP<.4&&nd>300&&nd<800&&!enemyTowerAt(h.team,e.x,e.y,0);
    if(flee||chase)castAbility(h,k,h.x,h.y);
  }
  // とどめ・回復潰し
  if((k=ready('ignite'))&&!e.burn&&nd<IGNITE.range&&(e.hp<IGNITE.total(h)*1.5||eP<.45&&hpP>.3))castAbility(h,k,e.x,e.y);
  if((k=ready('flash'))){
    if(h.retreat&&nd<350&&hpP<.3)return castAbility(h,k,fountainX(h.team),h.y);
    // 逃げる相手に届かないときだけ詰める
    if(!h.retreat&&hpP>.45&&eP<.2&&nd>myR+60&&nd<myR+420&&!enemyTowerAt(h.team,e.x,e.y,0))return castAbility(h,k,e.x,e.y);
  }
  const sk=spellKey(h,'snowball');
  if(sk&&!h.retreat){
    if(h.markT>0){
      const m=h.mark;
      if(m&&m.kind==='hero'&&hpP>.55&&m.hp/m.maxHp<.5&&!enemyTowerAt(h.team,m.x,m.y,0))return castAbility(h,sk,0,0);
    }else if(nd<1100&&hpP>.6&&h.cds[sk]<=0&&Math.random()<.25){
      const p=aimAt(h,e,1300);castAbility(h,sk,p.x,p.y);
    }
  }
  return false;
}
// 射程内にいる敵英雄の数（ミニオンは数えない）
const heroesNear=(h,r)=>S.HER.filter(e=>e.team!==h.team&&!e.dead&&canSee(h.team,e)&&dist(e,h)<r+rad(e));
function botAbilities(h,t,nd,defensive){
  const hpP=h.hp/h.maxHp;
  const saveMana=hasMana(h)&&h.mp<h.maxMp*.3; // 残り3割を切ったら、ミニオンにはスキルを使わない
  for(const k of ['R','Q','W','E']){
    // 時間内の2回目の発動（カゲロウの足さばき）：クールダウン中でも、仕掛けるときは使う
    if(k==='E'&&h.e2&&h.def.ab.E.recast&&!defensive&&t&&!t.dead&&nd>140&&nd<420&&hpP>.45&&!enemyTowerAt(h.team,t.x,t.y,0))castAbility(h,k,t.x,t.y);
    const ab=h.def.ab[k];if(h.cds[k]>0||(k==='R'&&h.level<6))continue;
    if(h.def.hpCost&&hpP<.35)continue; // 体力を使う英雄は、体力が35%を切ったらスキルを使わない
    const ai=ab.ai;let fire=null;
    switch(ai.type){
      case 'shot':case 'aoe':
        if(t&&!t.dead&&nd<ai.range&&(!defensive||k!=='R')){if(k==='R'&&!ai.ult&&t.hp/t.maxHp>.8&&Math.random()<.6)break;if(ai.ult&&t.hp/t.maxHp>.6)break;fire=aimAt(h,t,ai.speed)}
        else if(!defensive&&!saveMana&&k==='Q'&&Math.random()<.06){const m=nearestEnemy(h,ai.range*.9,false);if(m&&m.kind==='minion')fire={x:m.x,y:m.y}}
        break;
      case 'self':
        if(t&&!t.dead&&nd<ai.range+rad(t))fire={x:t.x,y:t.y};
        else if(!defensive&&!saveMana&&k!=='R'&&S.units.filter(u=>u.kind==='minion'&&!u.dead&&u.team!==h.team&&dist(u,h)<ai.range).length>=3&&Math.random()<.3)fire={x:h.x,y:h.y};
        break;
      case 'turret':{ // 砲台：敵が近くにいるときに、自分のすぐ前（自分から150以内）に置く。前線に置いて壊されないようにする。すでに2台が十分もつなら置かない
        const mine=S.units.filter(u=>u.kind==='turret'&&!u.dead&&u.owner===h&&u.turret.id===ai.id);
        if(t&&!t.dead&&nd<ai.range&&!(mine.length>=2&&mine.every(u=>u.life>8))&&!defensive){const d=Math.max(1,nd),k2=Math.min(150,d*.5)/d;fire={x:h.x+(t.x-h.x)*k2,y:h.y+(t.y-h.y)*k2}}
        break}
      case 'selfDef':if(t&&nd<520&&hpP<.75)fire={x:h.x,y:h.y};break;
      case 'dash':if(!defensive&&t&&nd<ai.range&&nd>140&&hpP>.45&&!enemyTowerAt(h.team,t.x,t.y,0))fire={x:t.x,y:t.y};break;
      case 'escape':if(t&&nd<380&&hpP<.45){const dir=(h.team?1:-1)*(ai.invert?-1:1);fire={x:h.x+dir*300,y:h.y+rnd(-100,100)}}break;
      case 'buff':if(!defensive&&heroesNear(h,ai.range).length)fire={x:h.x,y:h.y};break; // 敵英雄が射程内にいるときだけ（ミニオン相手には使わない）
      case 'allyBuff':if(heroesNear(h,700).length)fire={x:h.x,y:h.y};break;
      case 'mark':{ // 刻印の付いた敵がいるときだけ（距離は問わない）
        const m=marksOf(h,ai.key,ai.range).sort((a,b)=>dist(a,h)-dist(b,h))[0];
        if(!defensive&&m&&!enemyTowerAt(h.team,m.x,m.y,0))fire={x:m.x,y:m.y};
        break}
      case 'tea':{ // 体力が減っている味方英雄の足元か、少し後ろ（敵から離れる側）に置く。いなければ使わない
        let b=null,bh=.65;
        for(const a of S.HER)if(a.team===h.team&&!a.dead&&dist(a,h)<ai.range){const r=a.hp/a.maxHp;if(r<bh){bh=r;b=a}}
        if(b){
          const e=nearestEnemy(b,900,false),d=e?dist(b,e)||1:0;
          fire=e?{x:b.x+(b.x-e.x)/d*40,y:b.y+(b.y-e.y)/d*40}:{x:b.x,y:b.y};
        }
        break}
      case 'guard':{ // 範囲内に味方英雄がいて、その体力が60%未満か、近くに敵英雄が2人以上いるとき
        const al=S.HER.filter(a=>a.team===h.team&&a!==h&&!a.dead&&dist(a,h)<ai.range);
        if(al.length&&(al.some(a=>a.hp/a.maxHp<.6)||heroesNear(h,ai.range).length>=2))fire={x:h.x,y:h.y};
        break}
      case 'ally':{
        // いちばん傷ついた味方英雄（敵が近いときだけ）。ai.self=false なら自分以外
        let b=null,bh=ai.hp??.75;
        if(nd<1000)for(const a of S.HER)if(a.team===h.team&&!a.dead&&dist(a,h)<ai.range&&(ai.self!==false||a!==h)){const r=a.hp/a.maxHp;if(r<bh){bh=r;b=a}}
        if(b)fire={x:b.x,y:b.y};
        break}
      case 'heal':{const low=S.HER.some(a=>a.team===h.team&&!a.dead&&dist(a,h)<ai.range&&a.hp/a.maxHp<(ai.ult?.45:.65));if(low)fire={x:h.x,y:h.y};break}
    }
    if(fire&&castAbility(h,k,fire.x,fire.y))return true;
  }
  return false;
}
