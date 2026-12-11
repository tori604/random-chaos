// 英雄・ミニオン・タワー・コアの3Dモデル
import * as THREE from 'three';
import { TCOL, S, dist } from '../state.js';
import { rad, isStruct, isProtected, canSee } from '../util.js';
import { GEO, mat, flat, mesh } from './geo.js';

const HERO_BASE=22; // 英雄モデルはこの半径を基準に作り、実際の半径に合わせて拡大する

// 武器と帽子。モデルは +x が正面
const GEAR={
  lumina(g){mesh(GEO.cyl,mat('#6b4a2b'),2.2,56,2.2,8,30,19,g);mesh(GEO.sphere,mat('#ffcf70',.8),8,8,8,8,62,19,g);mesh(GEO.cone,mat('#8a4b1f'),15,24,15,0,66,0,g)},
  sera(g){const b=mesh(GEO.bow,mat('#d9c08a'),22,22,22,12,30,16,g);b.name='bow';mesh(GEO.box,mat('#c9ffe0',.4),34,2,2,16,30,16,g);mesh(GEO.cone,mat('#2f7a57'),13,18,13,-2,62,0,g)},
  gard(g){mesh(GEO.box,mat('#8795b3'),7,38,30,20,28,-10,g);mesh(GEO.box,mat('#e9c46a'),8,26,6,21,28,-10,g);mesh(GEO.box,mat('#dfe8f6'),30,4,5,16,24,20,g);mesh(GEO.cyl8,mat('#6f7d9d'),12,14,12,0,60,0,g)},
  crow(g){for(const z of [-19,19]){const d=mesh(GEO.cone,mat('#d8d0ff',.3),3.5,28,3.5,22,26,z,g);d.rotation.z=-Math.PI/2}mesh(GEO.cone,mat('#2a1d52'),15,26,15,-4,62,0,g)},
  mikoto(g){mesh(GEO.cyl,mat('#b03a48'),2,44,2,10,30,18,g);for(let i=0;i<3;i++)mesh(GEO.box,mat('#ffffff',.35),8,10,2,10+i*3,50-i*7,22+i,g);mesh(GEO.torus,mat('#e9c46a',.4),9,9,9,0,66,0,g).rotation.x=Math.PI/2},
  borg(g){mesh(GEO.cyl,mat('#5b3a26'),2.8,52,2.8,12,30,21,g);mesh(GEO.box,mat('#c9d1de'),22,18,5,18,50,21,g);for(const z of [-10,10]){const h=mesh(GEO.cone,mat('#f1e6cf'),4,18,4,0,64,z,g);h.rotation.x=z>0?.7:-.7}},
  veno(g){mesh(GEO.sphere,mat('#a6e05a',.7),9,9,9,16,26,17,g);mesh(GEO.cyl,mat('#d9ff9a'),3,9,3,16,37,17,g);mesh(GEO.cyl,mat('#39402a'),15,3,15,0,58,0,g);mesh(GEO.cyl,mat('#39402a'),9,14,9,0,65,0,g)},
  donga(g){mesh(GEO.cyl,mat('#6b4a2b'),3,64,3,14,34,22,g);mesh(GEO.box,mat('#c9d1de'),18,14,14,14,68,22,g);mesh(GEO.octa,mat('#ffe066',.9),5,5,5,14,68,36,g);mesh(GEO.cyl8,mat('#5a6580'),12,10,12,0,60,0,g)},
  cannon(g){const b=mesh(GEO.cyl,mat('#6f7d9d'),5,34,5,8,44,-16,g);b.rotation.z=Math.PI/2.3;mesh(GEO.sphere,mat('#2f3a58'),7,7,7,-6,40,-16,g);mesh(GEO.cone,mat('#4a5578'),14,12,14,0,62,0,g)},
  nejimaki(g){mesh(GEO.torus,mat('#d9a05b',.4),10,10,10,-10,42,-17,g);mesh(GEO.torus,mat('#c9d1de'),6,6,6,12,26,17,g).rotation.y=Math.PI/2;mesh(GEO.cyl,mat('#5a3d22'),12,12,12,0,60,0,g);mesh(GEO.cyl,mat('#d9a05b'),14,2,14,0,55,0,g)},
  vincent(g){mesh(GEO.cyl,mat('#eef2ff'),12,2,12,12,34,19,g);mesh(GEO.sphere,mat('#c9d1de'),4,3,4,12,38,19,g);mesh(GEO.octa,mat('#b03a48'),5,3,6,10,41,0,g);mesh(GEO.cone,mat('#9aa3b8'),11,16,11,-3,62,0,g)},
  rindou(g){mesh(GEO.box,mat('#e8eefc'),34,3,3,22,32,19,g);mesh(GEO.box,mat('#b03a68'),6,5,5,5,32,19,g);mesh(GEO.sphere,mat('#ff9ec7',.5),6,6,6,-8,60,10,g);mesh(GEO.sphere,mat('#ffd1e6',.5),5,5,5,-12,62,3,g)},
  garou(g){for(const z of [-18,18])for(let i=-1;i<=1;i++){const c=mesh(GEO.cone,mat('#e8e0d0'),2.2,16,2.2,22,32+i*4,z+i*2,g);c.rotation.z=-Math.PI/2}mesh(GEO.cone,mat('#6b4a2b'),5,12,5,-4,63,-8,g);mesh(GEO.cone,mat('#6b4a2b'),5,12,5,-4,63,8,g)},
  stella(g){mesh(GEO.cyl,mat('#33407a'),2.2,52,2.2,10,28,19,g);mesh(GEO.octa,mat('#cfe0ff',.9),8,8,8,10,58,19,g);mesh(GEO.cone,mat('#33407a'),15,26,15,0,66,0,g)},
  block(g){mesh(GEO.sphere,mat('#9c8668'),11,11,11,10,22,25,g);mesh(GEO.sphere,mat('#9c8668'),11,11,11,10,22,-25,g);mesh(GEO.sphere,mat('#7a6a52'),7,6,7,-2,66,0,g)},
  ciel(g){mesh(GEO.cyl,mat('#c9d8f0'),1.6,40,1.6,12,26,18,g);mesh(GEO.sphere,mat('#9fe8ff',.8),5,5,5,12,48,18,g);mesh(GEO.torus,mat('#e8f6ff'),9,9,9,0,60,0,g).rotation.x=Math.PI/2;mesh(GEO.octa,mat('#bff0ff',.7),4,6,4,-8,36,-22,g)},
  zephyr(g){mesh(GEO.box,mat('#3a4a5c'),24,5,5,16,34,19,g);mesh(GEO.cyl,mat('#4fd0c0',.5),3,10,3,30,34,19,g).rotation.z=Math.PI/2;mesh(GEO.box,mat('#8a5a3a'),6,12,5,8,28,19,g);mesh(GEO.cone,mat('#2f6f68'),14,14,14,0,62,0,g)},
  momiji(g){mesh(GEO.sphere,mat('#ff8a3d',.9),6,6,6,14,36,18,g);mesh(GEO.cone,mat('#ff8a3d',.9),4,9,4,14,43,18,g);mesh(GEO.box,mat('#f4efe6'),9,13,1,-2,34,-20,g);mesh(GEO.cyl,mat('#1f1a3a'),9,10,9,0,61,0,g)},
  claus(g){mesh(GEO.box,mat('#9aa3b8'),34,3,4,22,32,19,g);mesh(GEO.box,mat('#c0304a'),3,12,3,4,32,19,g);mesh(GEO.torus,mat('#6b7288'),9,9,9,-6,30,-22,g);mesh(GEO.cone,mat('#4a1220'),5,13,5,-3,62,-9,g);mesh(GEO.cone,mat('#4a1220'),5,13,5,-3,62,9,g)},
  millefi(g){mesh(GEO.cyl,mat('#f4efe6'),1.6,38,1.6,12,24,18,g);mesh(GEO.sphere,mat('#ff6ab8'),8,8,8,12,46,18,g);mesh(GEO.torus,mat('#ffe08a'),7,7,7,12,46,18,g);mesh(GEO.cone,mat('#6a3d8a'),14,18,14,0,63,0,g)},
  marielle(g){mesh(GEO.cyl,mat('#8a6a3a'),1.8,48,1.8,14,26,19,g);mesh(GEO.box,mat('#e8e0d0'),16,6,10,14,4+2,19,g);mesh(GEO.box,mat('#f4f8ff'),18,3,18,0,58,0,g);mesh(GEO.box,mat('#2b3550'),14,22,16,0,30,0,g)},
  volt(g){mesh(GEO.box,mat('#4a5578'),10,24,14,-12,36,0,g);mesh(GEO.torus,mat('#5fb0ff',.5),8,8,8,-16,40,0,g).rotation.y=Math.PI/2;mesh(GEO.cyl,mat('#c9d1de'),2.2,34,2.2,12,30,19,g).rotation.z=-.5;mesh(GEO.cyl,mat('#f0a030'),11,7,11,0,59,0,g)},
  kagerou(g){for(const z of [-20,20]){const f=mesh(GEO.box,mat('#ff8f70'),16,1.5,22,16,34,z,g);f.rotation.x=z>0?.4:-.4}mesh(GEO.sphere,mat('#ffb3d9',.4),5,5,5,-6,62,10,g);mesh(GEO.cone,mat('#4a1f1f'),5,12,5,-3,62,-9,g)},
  elvira(g){mesh(GEO.cyl,mat('#c9a24b'),2.2,70,2.2,14,34,19,g).rotation.z=-.35;mesh(GEO.cone,mat('#fff1c2',.5),6,18,6,28,72,19,g).rotation.z=-.35;mesh(GEO.torus,mat('#f3d27e',.3),10,10,10,0,60,0,g).rotation.x=Math.PI/2},
};

function makeHero(u){
  const root=new THREE.Group(),body=new THREE.Group(),model=new THREE.Group(),col=u.def.color;
  root.add(body);body.add(model);
  mesh(GEO.taper,mat(col),17,34,17,0,23,0,model);
  mesh(GEO.cyl,mat(TCOL[u.team]),17.5,6,17.5,0,14,0,model);
  for(const z of [-15,15])mesh(GEO.sphere,mat(TCOL[u.team]),7,7,7,0,37,z,model);
  for(const z of [-7,7])mesh(GEO.box,mat('#1a2036'),9,8,8,1,4,z,model);
  mesh(GEO.sphere,mat('#f2d3b8'),11,11,11,0,50,0,model);
  for(const z of [-4,4])mesh(GEO.sphere,mat('#10162a'),1.8,1.8,1.8,10,52,z,model);
  GEAR[u.def.id]?.(model);

  // 足元
  mesh(GEO.disc,flat('#000000',.35),24,1,24,0,.8,0,root);
  const team=mesh(GEO.ring,flat(TCOL[u.team],.9),28,1,28,0,1.6,0,root);
  const nose=mesh(GEO.cone,mat(TCOL[u.team],.4),6,14,6,33,3,0,body);nose.rotation.z=-Math.PI/2;
  // 状態の表示
  const fx={
    me:mesh(GEO.ring,flat('#f3d27e',.8),36,1,36,0,1.4,0,root),
    shield:mesh(GEO.sphere,flat('#f4f8ff',.22),34,40,34,0,30,0,root),
    slow:mesh(GEO.sphere,flat('#a0dcff',.28),24,32,24,0,28,0,root),
    root:mesh(GEO.torus,mat('#ff9ec7',.6),24,24,24,0,10,0,root),
    mark:mesh(GEO.torus,mat('#f4fbff',.8),34,34,34,0,5,0,root),
    stun:new THREE.Group(),
    burn:new THREE.Group(),
    ghost:new THREE.Group(),
    orbit:[],
  };
  fx.root.rotation.x=fx.mark.rotation.x=Math.PI/2;
  // 恐怖・魅了・刻印・屋敷の守り
  fx.fear=mesh(GEO.octa,flat('#b06bff',.9,true),9,12,9,0,0,0,root);
  fx.charm=mesh(GEO.sphere,flat('#ff7ab8',.9,true),9,9,9,0,0,0,root);
  fx.markf=mesh(GEO.octa,mat('#ff9ec7',.9),6,6,6,0,0,0,root);
  fx.guard=mesh(GEO.ring,flat('#ffe6a8',.8,true),1,1,1,0,1.2,0,root);
  for(let i=0;i<3;i++){const a=i*2.094;mesh(GEO.octa,mat('#ffe066',.8),5,5,5,Math.cos(a)*17,0,Math.sin(a)*17,fx.stun)}
  fx.stun.position.y=80;root.add(fx.stun);
  // 燃えている炎と、疾駆の残像
  for(let i=0;i<5;i++){const a=i*1.257;mesh(GEO.cone,flat(i%2?'#ffd24a':'#ff6a2b',.85,true),7,24,7,Math.cos(a)*19,14,Math.sin(a)*19,fx.burn)}
  for(let i=1;i<=3;i++)mesh(GEO.taper,flat('#9fd8ff',.3-i*.07,true),15,36,15,-i*17,23,0,fx.ghost);
  root.add(fx.burn);body.add(fx.ghost);
  for(let i=0;i<3;i++)fx.orbit.push(mesh(GEO.octa,mat('#fff4b0',.9),11,11,11,0,30,0,root));

  // 草むらの中の自分・味方は半透明にする（材質は、必要になったときに英雄ごとに複製する）
  let ghostOn=false,own=null;
  const ghost=on=>{
    if(on===ghostOn)return;ghostOn=on;
    if(!own){own=[];model.traverse(o=>{if(o.isMesh&&o.material){const orig=o.material;o.material=orig.clone();o.material.transparent=true;o.userData.own=true;own.push([o.material,orig.opacity??1])}})}
    for(const [m,op] of own){m.opacity=on?.38*op:op;m.depthWrite=!on}
  };
  return {root,ghost,update(u){
    root.visible=!u.dead;
    if(u.dead)return;
    const r=rad(u),s=r/HERO_BASE;
    root.position.set(u.x,0,u.y);
    body.rotation.y=-u.face;
    model.scale.setScalar(s);
    const moving=Math.hypot(u.vx,u.vy)>20&&!u.dash;
    model.position.y=moving?Math.abs(Math.sin(S.gameT*11+u.id))*4:0;
    team.scale.set(r+6,1,r+6);
    nose.position.x=r+11;
    fx.me.visible=u===S.player;fx.me.scale.set(r+13,1,r+13);
    fx.shield.visible=u.shield>0;fx.shield.scale.set(34*s,40*s,34*s);fx.shield.position.y=30*s;
    fx.slow.visible=u.slowT>0;fx.slow.scale.set(24*s,32*s,24*s);
    fx.root.visible=u.rootT>0;fx.root.scale.setScalar(r+4);
    fx.mark.visible=!!S.player&&S.player.mark===u&&S.player.markT>0;fx.mark.scale.setScalar(r+14);fx.mark.rotation.z=S.gameT*4;
    fx.stun.visible=u.stunT>0;fx.stun.rotation.y=S.gameT*5;fx.stun.position.y=r*3+8;
    const top=r*3+24;
    fx.fear.visible=u.fearT>0;fx.fear.position.y=top;fx.fear.rotation.y=S.gameT*6;
    fx.charm.visible=u.charmT>0;fx.charm.position.y=top;fx.charm.scale.setScalar(9+Math.sin(S.gameT*10)*1.5);
    fx.markf.visible=Object.keys(u.marks).length>0;fx.markf.position.y=top+10;fx.markf.rotation.y=S.gameT*3;
    fx.guard.visible=!!u.guard;if(u.guard)fx.guard.scale.set(u.guard.r,1,u.guard.r);
    fx.burn.visible=!!u.burn;fx.burn.scale.setScalar(s);
    if(u.burn)fx.burn.children.forEach((f,i)=>{const k=.6+.4*Math.abs(Math.sin(S.gameT*13+i*2));f.scale.set(7,24*k,7);f.position.y=12*k+4});
    fx.ghost.visible=u.buffs.some(b=>b.m.ghost);fx.ghost.scale.setScalar(s);
    // 星の衛星は、当たり判定と同じ位置に置く
    fx.orbit.forEach((m,i)=>{m.visible=!!u.flags.orbit;const a=u.orbA+i*2.094,R=r+70;m.position.set(Math.cos(a)*R,30,Math.sin(a)*R);m.rotation.y=S.gameT*3});
  }};
}

function makeTurret(u){
  const root=new THREE.Group(),col=u.turret.color,head=new THREE.Group();
  mesh(GEO.disc,flat('#000000',.3),24,1,24,0,.7,0,root);
  mesh(GEO.cyl8,mat('#4a5578'),20,12,20,0,6,0,root);
  head.position.y=20;root.add(head);
  mesh(GEO.sphere,mat(col,.4),12,10,12,0,0,0,head);
  mesh(GEO.cyl,mat('#c9d1de'),3.5,22,3.5,11,0,0,head).rotation.z=Math.PI/2;
  mesh(GEO.ring,flat(TCOL[u.team],.9),22,1,22,0,1.4,0,root);
  return {root,update(u){root.visible=!u.dead;root.position.set(u.x,0,u.y);head.rotation.y=-(u.face||0)}};
}
function makeMinion(u){
  const root=new THREE.Group(),body=new THREE.Group();
  root.add(body);
  const col=u.team?'#c94a4a':'#3b7fd1',r=u.r;
  mesh(GEO.disc,flat('#000000',.3),r*1.1,1,r*1.1,0,.7,0,root);
  if(u.type==='cannon'){
    // 隊長：大きな車台に大砲と旗
    mesh(GEO.box,mat(col),r*1.7,r*.9,r*1.5,0,r*.75,0,body);
    for(const z of [-r*.85,r*.85])mesh(GEO.cyl,mat('#2a3248'),r*.55,r*.25,r*.55,0,r*.55,z,body).rotation.x=Math.PI/2;
    mesh(GEO.cyl,mat('#c9d1de'),r*.32,r*1.9,r*.32,r*.9,r*1.4,0,body).rotation.z=-Math.PI/2+.18;
    mesh(GEO.sphere,mat('#e7f0ff'),r*.4,r*.4,r*.4,-r*.35,r*1.6,0,body);
    mesh(GEO.cyl,mat('#d9c08a'),2,r*2.2,2,-r*.8,r*2,0,body);
    mesh(GEO.box,mat('#f3d27e',.5),r*.9,r*.55,3,-r*1.25,r*2.8,0,body);
  }else if(u.type==='caster'){
    mesh(GEO.cone,mat(col),r,r*1.9,r,0,r*.95,0,body);
    mesh(GEO.sphere,mat('#e7f0ff'),r*.45,r*.45,r*.45,0,r*2,0,body);
    mesh(GEO.octa,mat(TCOL[u.team],.8),4,6,4,r*.8,r*1.5,r*.6,body);
  }else{
    mesh(GEO.box,mat(col),r*1.3,r*1.2,r*1.4,0,r*.8,0,body);
    mesh(GEO.sphere,mat('#e7f0ff'),r*.5,r*.5,r*.5,0,r*1.75,0,body);
    mesh(GEO.box,mat('#9fb0cf'),4,r*1.1,r*1.1,r*.8,r*.8,-r*.25,body);
  }
  if(u.familiar)mesh(GEO.ring,flat('#f3d27e',.9),r+5,1,r+5,0,1.4,0,root);
  return {root,update(u){
    root.position.set(u.x,0,u.y);
    body.rotation.y=-u.face;
    body.position.y=Math.hypot(u.vx,u.vy)>20?Math.abs(Math.sin(S.gameT*10+u.id))*3:0;
  }};
}

function makeStruct(u){
  const root=new THREE.Group(),alive=new THREE.Group(),rubble=new THREE.Group(),col=TCOL[u.team],core=u.kind==='core';
  root.add(alive,rubble);root.position.set(u.x,0,u.y);
  mesh(GEO.disc,flat('#000000',.3),u.r+14,1,u.r+14,0,.9,0,root);
  let crystal,range=null;
  if(core){
    mesh(GEO.cyl8,mat('#3d4a6b'),u.r,22,u.r,0,11,0,alive);
    mesh(GEO.torus,mat('#e7f0ff'),u.r-8,u.r-8,u.r-8,0,24,0,alive).rotation.x=Math.PI/2;
    crystal=mesh(GEO.octa,mat(col,.55),36,62,36,0,92,0,alive);
  }else{
    mesh(GEO.cyl8,mat('#3d4a6b'),u.r,20,u.r,0,10,0,alive);
    mesh(GEO.taper,mat('#56648a'),24,82,24,0,60,0,alive);
    mesh(GEO.cyl8,mat('#e7f0ff'),24,9,24,0,104,0,alive);
    crystal=mesh(GEO.octa,mat(col,.65),16,25,16,0,140,0,alive);
    range=mesh(GEO.thinRing,flat('#ff7878',.4),u.range,1,u.range,0,2,0,root);
  }
  const dome=mesh(GEO.sphere,flat('#c8e6ff',.13),u.r+24,core?150:170,u.r+24,0,0,0,alive);
  for(let i=0;i<7;i++){
    const a=i*2.4,d=u.r*(.2+(i%3)*.3);
    mesh(GEO.box,mat(i%2?'#2a3248':'#3a4560'),16+i*2,10+(i%4)*5,18,Math.cos(a)*d,7,Math.sin(a)*d,rubble).rotation.set(a*.3,a,a*.2);
  }
  return {root,update(u){
    alive.visible=!u.dead;rubble.visible=u.dead;
    if(range){
      const p=S.player;
      range.visible=!u.dead&&!!p&&!p.dead&&u.team!==p.team&&dist(p,u)<u.range+260;
      range.material.opacity=u.target===p?.85:.35;
      range.material.color.set(u.target===p?'#ff5050':'#ff7878');
    }
    if(u.dead)return;
    crystal.rotation.y=S.gameT*(core?.8:1.5);
    crystal.position.y=(core?92:140)+Math.sin(S.gameT*2+u.x)*4;
    dome.visible=isProtected(u);
  }};
}

export function buildUnits(scene){
  const views=new Map();
  return function updateUnits(){
    const seen=new Set();
    for(const u of S.units){
      seen.add(u.id);
      let v=views.get(u.id);
      if(!v){
        v=isStruct(u)?makeStruct(u):u.kind==='hero'?makeHero(u):u.kind==='turret'?makeTurret(u):makeMinion(u);
        views.set(u.id,v);scene.add(v.root);
      }
      v.update(u);
      // 見えない敵は描かない。自分や味方が草むらの中にいるときは、半透明にする
      const me=S.player;
      if(me&&!isStruct(u)){
        if(!canSee(me.team,u))v.root.visible=false;
        if(v.ghost)v.ghost(u.team===me.team&&u.bush>=0&&!u.dead);
      }
    }
    for(const [id,v] of views)if(!seen.has(id)){
      scene.remove(v.root);
      // 形は共有。個別に作った半透明の材質だけ解放する
      v.root.traverse(o=>{if(o.material?.isMeshBasicMaterial||o.userData.own)o.material.dispose()});
      views.delete(id);
    }
  };
}
