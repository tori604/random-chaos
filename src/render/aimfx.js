// 狙いの表示：スキルを押している間の範囲、通常攻撃の射程の円。3Dの地面に貼り、ユニットの下に描く（ユニットは隠さない）
import * as THREE from 'three';
import { S, mouse } from '../state.js';
import { SET } from '../settings.js';
import { aimOf } from '../aim.js';
import { attackRange, clampRange, rad, clickTarget } from '../util.js';
import { marksOf } from '../mech.js';
import { GEO, flat, mesh, Pool } from './geo.js';

const Y=1.6; // 地面のすぐ上。ユニットの足より低い
export function buildAimFx(scene){
  const root=new THREE.Group();scene.add(root);
  const make=geo=>new Pool(root,()=>{const m=mesh(geo,flat('#ffffff',1));m.renderOrder=-1;return m});
  const sectors=new Map(); // 扇の角度ごとの形（使い回す）
  const sectorOf=ang=>{let g=sectors.get(ang);if(!g){g=new THREE.CircleGeometry(1,28,-ang,ang*2).rotateX(-Math.PI/2);sectors.set(ang,g)}return g};
  const discs=make(GEO.disc),rings=make(GEO.thinRing),boxes=make(GEO.box),tris=make(new THREE.CircleGeometry(1,3).rotateX(-Math.PI/2));
  const secPool=[];let secN=0;
  const tint=(m,c,o)=>{m.material.color.set(c);m.material.opacity=o};
  const disc=(x,y,r,c,o)=>{const m=discs.get();m.position.set(x,Y,y);m.scale.set(r,1,r);tint(m,c,o)};
  const ring=(x,y,r,c,o)=>{const m=rings.get();m.position.set(x,Y+.2,y);m.scale.set(r,1,r);tint(m,c,o)};
  // 中心 (x,y)・向き a・長さ len・幅 w の帯（始点が x,y）
  const band=(x,y,a,len,w,c,o)=>{const m=boxes.get();m.position.set(x+Math.cos(a)*len/2,Y,y+Math.sin(a)*len/2);m.rotation.y=-a;m.scale.set(len,.4,w);tint(m,c,o)};
  const tri=(x,y,a,r,c,o)=>{const m=tris.get();m.position.set(x,Y+.1,y);m.rotation.y=-a;m.scale.set(r,1,r);tint(m,c,o)};
  const sec=(x,y,a,len,ang,c,o)=>{
    let m=secPool[secN];if(!m){m=new THREE.Mesh(sectorOf(ang),flat('#fff',1));m.renderOrder=-1;root.add(m);secPool.push(m)}
    secN++;m.visible=true;m.geometry=sectorOf(ang);m.position.set(x,Y,y);m.rotation.y=-a;m.scale.set(len,1,len);tint(m,c,o);
  };
  // 敵（または味方）を指すスキルで、対象にできる相手を強調する
  const candidates=(me,s)=>S.units.filter(u=>{
    if(u.dead||u===me&&!s.self)return false;
    if(s.k==='ally')return u.kind==='hero'&&u.team===me.team&&(u!==me||s.self);
    if(u.team===me.team||!(u.kind==='hero'||(!s.hero&&u.kind==='minion')))return false;
    return Math.hypot(u.x-me.x,u.y-me.y)<=s.range+rad(u);
  });

  return function updateAim(){
    for(const p of [discs,rings,boxes,tris])p.begin();
    for(const m of secPool)m.visible=false;secN=0;
    const me=S.player;
    if(me&&!me.dead&&S.running){
      const col=me.def.color;
      // 通常攻撃の射程：A を押している間、通常攻撃のアイコンにマウスを乗せている間、設定で常時
      if(S.amode||S.hover?.k==='attack'||SET.rangeAlways){
        const r=attackRange(me)+rad(me),on=S.amode||S.hover?.k==='attack';
        ring(me.x,me.y,r,'#ffffff',on?.85:.28);disc(me.x,me.y,r,'#ffffff',on?.07:.03);
      }
      // 狙っている相手に赤い輪郭：射程が見えているとき（Aのあと・常時表示）は、左クリックで攻撃される相手、そうでなければ右クリックで攻撃される（カーソルの下の）敵
      const foe=(S.amode||SET.rangeAlways)?clickTarget(me.team,mouse.wx,mouse.wy):mouse.hover;
      if(foe&&!foe.dead&&foe.team!==me.team){const r=rad(foe),pulse=.75+.25*Math.sin(S.gameT*8);ring(foe.x,foe.y,r+6,'#ff3b3b',.95);ring(foe.x,foe.y,r+12,'#ff3b3b',.45*pulse);disc(foe.x,foe.y,r+6,'#ff3b3b',.18)}
      const key=S.aim,s=key&&aimOf(me,key);
      if(s){
        const mx=mouse.wx,my=mouse.wy,a=Math.atan2(my-me.y,mx-me.x)||0;
        if(s.k==='line'){band(me.x,me.y,a,s.range,s.w,col,.24);band(me.x,me.y,a,s.range,2,'#ffffff',.55)}
        else if(s.k==='circle'){
          const p=clampRange(me,mx,my,s.range);
          ring(me.x,me.y,s.range,col,.4);
          disc(p.x,p.y,s.r,col,.26);ring(p.x,p.y,s.r,'#ffffff',.8);
        }
        else if(s.k==='self'){disc(me.x,me.y,s.r,col,.2);ring(me.x,me.y,s.r,'#ffffff',.8)}
        else if(s.k==='cone'){sec(me.x,me.y,a,s.len,s.ang,col,.28);ring(me.x,me.y,s.len,'#ffffff',.3)}
        else if(s.k==='arrow'){
          const d=Math.min(s.range,Math.hypot(mx-me.x,my-me.y)),b=s.back?a+Math.PI:a,hx=me.x+Math.cos(b)*d,hy=me.y+Math.sin(b)*d;
          ring(me.x,me.y,s.range,col,.25);
          band(me.x,me.y,b,Math.max(0,d-20),20,col,.4);tri(hx,hy,b,34,'#ffffff',.85);
        }
        else if(s.k==='unit'||s.k==='ally'){
          ring(me.x,me.y,s.range,col,.4);
          const marked=s.marks?new Set(marksOf(me,s.marks,s.range)):null;
          const cs=candidates(me,s).filter(u=>!marked||marked.has(u));
          let best=null,bd=1e9;for(const u of cs){const d=Math.hypot(u.x-mx,u.y-my);if(d<bd){bd=d;best=u}}
          for(const u of cs)ring(u.x,u.y,rad(u)+(u===best?16:10),u===best?'#ffffff':col,u===best?.95:.55);
          if(best)disc(best.x,best.y,rad(best)+16,col,.3);
        }
      }
    }
    for(const p of [discs,rings,boxes,tris])p.end();
  };
}
