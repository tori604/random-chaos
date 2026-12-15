import { ctx, CW, CH, rr } from './render/canvas.js';
import { W, LT, LB, TCOL, TNAME, clamp, S, mouse } from './state.js';
import { viewRangeX } from './render/scene.js';
import { TIERC } from './augments.js';
import { canSee } from './vision.js';
import { AD, AP, SP, hasMana, effMS, effAS, isStruct, attackRange } from './util.js';
import { xpNeed, cdOf, costOf, hpCostOf } from './combat.js';
import { spellOf } from './spells.js';
import { drawSpellIcon } from './spellIcons.js';
import { ITEMS, ACTIVE, TIER_COLOR, itemDesc } from './items.js';
import { canShop } from './store.js';
import { SET, shakeOn } from './settings.js';
import { drawItemIcon } from './itemIcons.js';

/* ---------- HUD ---------- */
// HUDのパネルを描き、クリックを通さない範囲として登録する
function hudRect(x,y,w,h,r){rr(x,y,w,h,r);S.hudRects.push({x,y,w,h})}
function slot(x,y,s,k,label,cd,max,locked,sub,icon,noMana){
  rr(x,y,s,s,8);ctx.fillStyle=locked?'#1a2136':'#22305a';ctx.fill();ctx.strokeStyle=cd>0||locked?'#3a4a74':'#f3d27e';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=locked?'#5b6788':'#e8eefc';ctx.font='700 12px "Zen Kaku Gothic New",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  if(icon){drawSpellIcon(ctx,icon,x+s/2,y+s/2-3,s*.24);ctx.fillStyle='#e8eefc';ctx.font=`700 ${s<50?8:9.5}px "Zen Kaku Gothic New",sans-serif`;ctx.textAlign='center';ctx.fillText(sub?'':label,x+s/2,y+s-8)}
  else ctx.fillText(label.length>4?label.slice(0,4):label,x+s/2,y+s/2+4);
  if(cd>0&&!locked){ctx.save();ctx.beginPath();ctx.moveTo(x+s/2,y+s/2);ctx.arc(x+s/2,y+s/2,s,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,cd/max));ctx.closePath();ctx.clip();ctx.fillStyle='rgba(5,8,18,.72)';ctx.fillRect(x,y,s,s);ctx.restore();ctx.fillStyle='#fff';ctx.font='800 17px sans-serif';ctx.fillText(cd<1?cd.toFixed(1):Math.ceil(cd),x+s/2,y+s/2)}
  if(noMana&&!locked){rr(x,y,s,s,8);ctx.fillStyle='rgba(30,60,160,.62)';ctx.fill()}
  if(sub){ctx.fillStyle='#ffe98a';ctx.font='700 10px sans-serif';ctx.fillText(sub,x+s/2,y+s-7)}
  ctx.fillStyle='#f3d27e';ctx.font='800 11px sans-serif';ctx.textAlign='left';ctx.fillText(k,x+4,y+9);
  S.hudSlots.push({k,x,y,w:s,h:s});
}
// 一時停止画面の設定（スキルの発動、通常攻撃の射程、音量、手応えの演出）。ボタンの位置は S.pauseBtns に入れ、クリックは input.js が受ける
function pauseMenu(top){
  S.pauseBtns=[];
  const vol=d=>Math.round(clamp(SET.volume+d,0,1)*10)/10;
  // [文字, 設定名, 押したときの値, 選ばれているか]。設定名がないものは、ただの表示
  const rows=[['スキルの発動',[['範囲を見てから発動','castMode','preview'],['すぐ発動','castMode','instant']]],['通常攻撃の射程',[['Aを押している間だけ','rangeAlways',false],['常にうっすら表示','rangeAlways',true]]],
    ['音量',[['－','volume',vol(-.1),false],[Math.round(SET.volume*100)+'%'],['＋','volume',vol(.1),false],['消音','mute',!SET.mute,SET.mute]]],
    ['ヒットストップ',[['オン','hitstop',true],['オフ','hitstop',false]]],
    ['画面の揺れ',[['オン','shake',true,shakeOn()],['オフ','shake',false,!shakeOn()]]]];
  let y=top;ctx.textBaseline='middle';
  for(const [label,opts] of rows){
    ctx.textAlign='right';ctx.font='700 14px "Zen Kaku Gothic New",sans-serif';ctx.fillStyle='#a9b8dc';ctx.fillText(label,CW/2-120,y);
    let x=CW/2-108;
    for(const [txt,key,val,sel] of opts){
      if(!key){ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='700 13px sans-serif';ctx.fillText(txt,x+24,y+1);x+=58;continue}
      const w=txt.length*14+28,on=sel??SET[key]===val;
      rr(x,y-16,w,32,8);ctx.fillStyle=on?'#2a3f7a':'#151d36';ctx.fill();ctx.strokeStyle=on?'#f3d27e':'#33457a';ctx.lineWidth=on?2:1;ctx.stroke();
      ctx.textAlign='center';ctx.fillStyle=on?'#fff':'#93a3c9';ctx.font='700 13px "Zen Kaku Gothic New",sans-serif';ctx.fillText(txt,x+w/2,y+1);
      S.pauseBtns.push({x,y:y-16,w,h:32,key,val});x+=w+10;
    }
    y+=46;
  }
}
export function drawHUD(){
  const h=S.player;S.hudSlots=[];S.hudRects=[];
  // 上部スコア
  const mm=Math.floor(S.gameT/60),ss=Math.floor(S.gameT%60);
  hudRect(CW/2-110,8,220,40,10);ctx.fillStyle='rgba(10,16,32,.85)';ctx.fill();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 20px sans-serif';
  ctx.fillStyle=TCOL[0];ctx.fillText(S.score[0],CW/2-70,28);ctx.fillStyle=TCOL[1];ctx.fillText(S.score[1],CW/2+70,28);
  ctx.fillStyle='#e8eefc';ctx.font='700 15px sans-serif';ctx.fillText(`${mm}:${String(ss).padStart(2,'0')}`,CW/2,28);
  // キルフィード
  ctx.textAlign='right';ctx.font='700 13px "Zen Kaku Gothic New",sans-serif';let fy=62;
  for(const f of S.feed){if(S.gameT-f.t>8)continue;const txt=`${f.a}  ▶  ${f.b}`;const w=ctx.measureText(txt).width+20;hudRect(CW-w-12,fy-12,w,24,6);ctx.fillStyle='rgba(10,16,32,.78)';ctx.fill();
    ctx.fillStyle=TCOL[f.bt];ctx.fillText(f.b,CW-22,fy);const bw=ctx.measureText(f.b).width;ctx.fillStyle='#c4d0ee';ctx.fillText('  ▶  ',CW-22-bw,fy);const mw=ctx.measureText('  ▶  ').width;ctx.fillStyle=TCOL[f.at];ctx.fillText(f.a,CW-22-bw-mw,fy);fy+=28}
  // 下部パネル
  const s=CW<700?44:54,gap=7,pw=Math.min(CW-20,s*6+gap*5+24+110),ph=s+80,px=(CW-pw)/2,py=CH-ph-10;
  hudRect(px,py,pw,ph,14);ctx.fillStyle='rgba(10,16,32,.9)';ctx.fill();ctx.strokeStyle='#33457a';ctx.lineWidth=1.5;ctx.stroke();
  const pr=38,pcx=px+16+pr,pcy=py+14+pr;
  const g=ctx.createRadialGradient(pcx-10,pcy-12,5,pcx,pcy,pr);g.addColorStop(0,'#fff');g.addColorStop(.4,h.def.color);g.addColorStop(1,'#1a2036');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(pcx,pcy,pr,0,7);ctx.fill();ctx.strokeStyle=TCOL[0];ctx.lineWidth=3;ctx.stroke();
  ctx.fillStyle='#10162a';ctx.font='800 36px "Shippori Mincho",serif';ctx.textAlign='center';ctx.fillText(h.def.glyph,pcx,pcy+2);
  ctx.beginPath();ctx.arc(pcx+pr*.75,pcy+pr*.75,13,0,7);ctx.fillStyle='#10162a';ctx.fill();ctx.strokeStyle='#f3d27e';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#f3d27e';ctx.font='800 12px sans-serif';ctx.fillText(h.level,pcx+pr*.75,pcy+pr*.75);
  // 通常攻撃のアイコン（顔の絵）：マウスを乗せている間、通常攻撃の射程を地面に出す
  S.hudSlots.push({k:'attack',x:pcx-pr,y:pcy-pr,w:pr*2,h:pr*2});
  ctx.beginPath();ctx.arc(pcx-pr*.75,pcy+pr*.75,11,0,7);ctx.fillStyle='#10162a';ctx.fill();ctx.strokeStyle='#ff9d9d';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#ff9d9d';ctx.font='800 12px "Zen Kaku Gothic New",sans-serif';ctx.textAlign='center';ctx.fillText('攻',pcx-pr*.75,pcy+pr*.75+1);
  const ax=px+110;let x=ax;
  for(const k of ['Q','W','E','R']){const ab=h.def.ab[k];slot(x,py+10,s,k,ab.name,h.cds[k],cdOf(h,k),k==='R'&&h.level<6,k==='R'&&h.level<6?'Lv6':'',null,h.mp<costOf(h,k)||(hpCostOf(h,k)>0&&h.hp<=hpCostOf(h,k)));x+=s+gap}
  x+=6;
  for(const k of ['D','F']){
    const sp=spellOf(h,k),id=h.spells[k==='D'?0:1],again=id==='snowball'&&h.markT>0;
    slot(x,py+10,s,k,sp.name,again?0:h.cds[k],sp.cd,false,again?'飛びつく '+h.markT.toFixed(1):'',id);x+=s+gap;
  }
  // アイテム6枠と所持ゴールド
  const cell=s<50?24:30,iw=cell*3+18,ix=px+pw+8;
  hudRect(ix,py,iw,ph,12);ctx.fillStyle='rgba(10,16,32,.9)';ctx.fill();ctx.strokeStyle='#33457a';ctx.lineWidth=1.5;ctx.stroke();
  for(let i=0;i<6;i++){
    const cx=ix+6+(i%3)*(cell+3),cy=py+10+Math.floor(i/3)*(cell+4),it=ITEMS[h.items[i]];
    rr(cx,cy,cell,cell,5);ctx.fillStyle='#17203a';ctx.fill();ctx.strokeStyle=it?TIER_COLOR[it.tier]:'#2c3a62';ctx.lineWidth=1.5;ctx.stroke();
    if(it){
      drawItemIcon(ctx,it.id,cx+3,cy+3,cell-6);ctx.textAlign='center';ctx.font='700 11px sans-serif';
      const p=it.p.find(k=>ACTIVE[k]);
      if(p){
        const left=(h.itemCd[p]||0)-S.gameT;
        if(left>0){rr(cx,cy,cell,cell,5);ctx.fillStyle='rgba(5,8,18,.75)';ctx.fill();ctx.fillStyle='#fff';ctx.fillText(Math.ceil(left),cx+cell/2,cy+cell/2+1)}
        ctx.fillStyle='#ffe98a';ctx.font='800 9px sans-serif';ctx.fillText(i+1,cx+5,cy+6);
      }
      S.hudSlots.push({k:'item',i,x:cx,y:cy,w:cell,h:cell});
    }
  }
  if(h.flags.quest){ // 百人斬りの進み具合
    ctx.textAlign='left';ctx.font='700 12px sans-serif';ctx.fillStyle=h.augT.questDone?'#7dffb0':'#e2b8ff';
    ctx.fillText(h.augT.questDone?'百人斬り 達成！ 攻撃力+40・魔力+60':`百人斬り ${Math.min(100,h.cs-h.augT.questBase)} / 100`,px+8,py-8);
  }
  ctx.textAlign='center';ctx.fillStyle='#ffd54a';ctx.font='800 15px sans-serif';ctx.fillText(`${Math.floor(h.gold)} G`,ix+iw/2,py+ph-36);
  ctx.font='700 10px sans-serif';ctx.fillStyle=canShop(h)?'#7dffb0':'#6b789c';ctx.fillText(canShop(h)?'Pでショップ（購入可）':'Pでショップ',ix+iw/2,py+ph-17);
  const bx=ax,bw=pw-(ax-px)-14,by=py+s+20;
  ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(bx,by,bw,16);const tot=Math.max(h.maxHp,h.hp+h.shield);
  ctx.fillStyle='#4fcf6a';ctx.fillRect(bx,by,bw*h.hp/tot,16);if(h.shield>0){ctx.fillStyle='#eef4ff';ctx.fillRect(bx+bw*h.hp/tot,by,bw*h.shield/tot,16)}
  ctx.fillStyle='#fff';ctx.font='700 12px sans-serif';ctx.textAlign='center';ctx.fillText(`${Math.ceil(h.hp)} / ${Math.round(h.maxHp)}`+(h.shield>0?`  (+${Math.round(h.shield)})`:''),bx+bw/2,by+8);
  ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(bx,by+19,bw,12);
  if(hasMana(h)){ctx.fillStyle='#3d7bff';ctx.fillRect(bx,by+19,bw*h.mp/h.maxMp,12);ctx.fillStyle='#fff';ctx.font='700 10px sans-serif';ctx.fillText(`${Math.floor(h.mp)} / ${Math.round(h.maxMp)}`,bx+bw/2,by+25)}
  else{ctx.fillStyle='#6b789c';ctx.font='700 10px sans-serif';ctx.fillText(h.def.hpCost?'体力を消費してスキルを使う':'リソースなし',bx+bw/2,by+25)}
  ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(bx,by+35,bw,6);ctx.fillStyle='#b48cff';ctx.fillRect(bx,by+35,bw*(h.level>=18?1:h.xp/xpNeed(h.level)),6);
  // ステータスとオーグメント（左下）
  if(CW>820){const sx=12,pct=v=>Math.round(v*100)+'%',lines=[['攻撃力',Math.round(AD(h))],['魔力',Math.round(AP(h))],['攻撃速度',effAS(h).toFixed(2)],['物理防御',Math.round(h.armor)],['魔法防御',Math.round(h.mr)],['移動速度',Math.round(effMS(h))],['ヘイスト',Math.round(h.s.haste)]];
    // 持っていない特殊ステータスは出さない
    for(const [n,v,t] of [['クリティカル',h.s.crit,pct],['物理貫通',h.s.armorPen,pct],['魔法貫通',h.s.magicPen,pct],['魔法貫通(固定)',h.s.magicPenFlat,Math.round],['妨害耐性',h.s.tenacity,pct],['ライフスティール',h.s.ls,pct],['オムニヴァンプ',h.s.omni,pct]])if(v>0)lines.push([n,t(v)]);
    lines.push(['K / D / A',`${h.k} / ${h.d} / ${h.a}`]);
    const sh=lines.length*18+16+h.augs.length*20+(h.augs.length?26:0),sy=CH-sh-12;
    hudRect(sx,sy,190,sh,10);ctx.fillStyle='rgba(10,16,32,.85)';ctx.fill();
    ctx.textBaseline='middle';ctx.font='600 12px "Zen Kaku Gothic New",sans-serif';let yy=sy+16;
    for(const [a,b] of lines){ctx.textAlign='left';ctx.fillStyle='#93a3c9';ctx.fillText(a,sx+12,yy);ctx.textAlign='right';ctx.fillStyle='#fff';ctx.fillText(b,sx+178,yy);yy+=18}
    if(h.augs.length){yy+=8;ctx.textAlign='left';ctx.fillStyle='#f3d27e';ctx.fillText('オーグメント',sx+12,yy);yy+=20;for(const a of h.augs){ctx.fillStyle=TIERC[a.tier];ctx.beginPath();ctx.arc(sx+17,yy,4,0,7);ctx.fill();ctx.fillStyle='#e8eefc';ctx.fillText(a.name,sx+28,yy);yy+=20}}}
  // ミニマップ
  const mw=Math.max(120,Math.min(340,CW*.26,CW-(ix+iw)-24)),mh=64,mx=CW-mw-12,my=CH-mh-12;
  if(CW>820){hudRect(mx,my,mw,mh,8);ctx.fillStyle='rgba(10,16,32,.9)';ctx.fill();ctx.strokeStyle='#33457a';ctx.stroke();
    const X=v=>mx+6+(mw-12)*v/W,Y=v=>my+6+(mh-12)*(v-LT)/(LB-LT);
    ctx.fillStyle='#4b5b80';ctx.fillRect(X(0),Y(LT),mw-12,mh-12);
    for(const u of S.units){if((u.dead&&!isStruct(u))||u.kind==='turret'||!canSee(h.team,u))continue;ctx.fillStyle=u.dead?'#2a3248':TCOL[u.team];
      if(isStruct(u)){const z=u.kind==='core'?9:6;ctx.fillRect(X(u.x)-z/2,Y(u.y)-z/2,z,z)}else if(u.kind==='minion'){const z=u.type==='cannon'?4:2;ctx.fillRect(X(u.x)-z/2,Y(u.y)-z/2,z,z)}
      else{ctx.beginPath();ctx.arc(X(u.x),Y(u.y),u===S.player?4.5:3.5,0,7);ctx.fill();if(u===S.player){ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke()}}}
    const [vx0,vx1]=viewRangeX();ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=1;ctx.strokeRect(X(Math.max(0,vx0)),my+3,X(Math.min(W,vx1))-X(Math.max(0,vx0)),mh-6)}
  // ツールチップ
  S.hover=S.hudSlots.find(r=>mouse.x>=r.x&&mouse.x<=r.x+r.w&&mouse.y>=r.y&&mouse.y<=r.y+r.h);
  if(S.hover){const k=S.hover.k;let name,desc,cd,cost=0;
    if(k==='item'){const it=ITEMS[h.items[S.hover.i]];name=it.name;desc=itemDesc(it);cd=null}
    else if(k==='attack'){name='通常攻撃';desc=`射程 ${Math.round(attackRange(h))}。右クリックで敵を指すと攻撃する。乗せている間、射程を地面に表示する（Aを押している間も表示）。`;cd=null}
    else
    if(k==='D'||k==='F'){const sp=spellOf(h,k);name=sp.kana?`${sp.name}（${sp.kana}）`:sp.name;desc=sp.desc(h);cd=sp.cd}
    else{const ab=h.def.ab[k];name=ab.name;desc=ab.desc;cd=cdOf(h,k).toFixed(1);cost=costOf(h,k);
      if(h.def.dmgType==='phys')desc+=`（スキルの「攻撃力」はレベル補正込みで ${Math.round(SP(h))}）`}
    ctx.font='13px "Zen Kaku Gothic New",sans-serif';const tw=280,lines=wrap(desc,tw-24),th=46+lines.length*18,tx=clamp(S.hover.x-tw/2+S.hover.w/2,8,CW-tw-8),ty=S.hover.y-th-10;
    rr(tx,ty,tw,th,8);ctx.fillStyle='rgba(8,12,26,.96)';ctx.fill();ctx.strokeStyle='#f3d27e';ctx.stroke();
    ctx.textAlign='left';ctx.fillStyle='#fff';ctx.font='700 15px "Zen Kaku Gothic New",sans-serif';ctx.fillText(`${name}`,tx+12,ty+18);
    ctx.fillStyle='#93a3c9';ctx.font='12px sans-serif';ctx.textAlign='right';ctx.fillText(cd===null?'':(cost?`マナ ${cost}　`:'')+(h.def.hpCost&&k!=='D'&&k!=='F'?`体力 ${Math.round((h.def.ab[k].cost||0)*100)}%　`:'')+`CD ${cd}秒`,tx+tw-12,ty+18);
    ctx.textAlign='left';ctx.fillStyle='#d6def3';ctx.font='13px "Zen Kaku Gothic New",sans-serif';lines.forEach((l,i)=>ctx.fillText(l,tx+12,ty+42+i*18))}
  if(S.amode){ctx.fillStyle='#ffb37d';ctx.font='700 13px sans-serif';ctx.textAlign='center';ctx.fillText('攻撃移動：左クリックで地点を指定（右クリックで通常の移動に戻る）',CW/2,py-14)}
  // 死亡
  if(h.dead&&!S.over){ctx.fillStyle='rgba(20,22,30,.45)';ctx.fillRect(0,0,CW,CH);ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='800 30px "Shippori Mincho",serif';ctx.fillText(`復活まで ${Math.ceil(h.respawnT)} 秒`,CW/2,CH*.38)}
  if(S.paused&&!S.augOpen){ctx.fillStyle='rgba(6,10,22,.6)';ctx.fillRect(0,0,CW,CH);ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='800 34px "Shippori Mincho",serif';const py0=Math.max(48,CH/2-160);ctx.fillText('一時停止中',CW/2,py0);ctx.font='15px sans-serif';ctx.fillStyle='#a9b8dc';ctx.fillText('Esc で再開',CW/2,py0+36);pauseMenu(py0+86)}
  if(S.showScore)drawBoard();
}
function wrap(t,w){const out=[];let line='';for(const ch of t){if(ctx.measureText(line+ch).width>w){out.push(line);line=ch}else line+=ch}if(line)out.push(line);return out}
function drawBoard(){
  const bw=Math.min(760,CW-20),bh=290,bx=(CW-bw)/2,by=70;hudRect(bx,by,bw,bh,12);ctx.fillStyle='rgba(8,12,26,.95)';ctx.fill();ctx.strokeStyle='#33457a';ctx.stroke();
  for(const t of [0,1]){const cx=bx+14+t*bw/2,list=S.HER.filter(h=>h.team===t);ctx.textAlign='left';ctx.fillStyle=TCOL[t];ctx.font='800 16px sans-serif';ctx.fillText(`${TNAME[t]}チーム　${S.score[t]}キル`,cx,by+24);
    list.forEach((h,i)=>{const y=by+58+i*44;ctx.fillStyle=h.def.color;ctx.beginPath();ctx.arc(cx+14,y,14,0,7);ctx.fill();ctx.fillStyle='#10162a';ctx.font='800 14px serif';ctx.textAlign='center';ctx.fillText(h.def.glyph,cx+14,y+1);
      ctx.textAlign='left';ctx.fillStyle=h===S.player?'#f3d27e':'#fff';ctx.font='700 13px sans-serif';ctx.fillText(`${h.name}  Lv${h.level}`,cx+36,y-7);
      ctx.fillStyle='#93a3c9';ctx.font='12px sans-serif';ctx.fillText(`${h.k}/${h.d}/${h.a} CS${h.cs}`,cx+36,y+10);h.items.forEach((id,n)=>drawItemIcon(ctx,id,cx+150+n*20,y+1,18));
      ctx.font='10px sans-serif';ctx.textAlign='right';ctx.fillText(h.augs.map(a=>a.name).join('・'),cx+bw/2-26,y-8,bw/2-170);})}
}
