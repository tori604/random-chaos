// 3Dで共有する形・材質と、小さな部品
// ゲーム座標 (x, y) は、3D空間の (x, 高さ, y) に置く
import * as THREE from 'three';

export const GEO={
  box:new THREE.BoxGeometry(1,1,1),
  sphere:new THREE.SphereGeometry(1,16,12),
  cyl:new THREE.CylinderGeometry(1,1,1,12),
  taper:new THREE.CylinderGeometry(.65,1,1,10),
  cyl8:new THREE.CylinderGeometry(.85,1,1,8),
  cone:new THREE.ConeGeometry(1,1,10),
  octa:new THREE.OctahedronGeometry(1),
  disc:new THREE.CircleGeometry(1,48).rotateX(-Math.PI/2),
  ring:new THREE.RingGeometry(.94,1,64).rotateX(-Math.PI/2),
  thinRing:new THREE.RingGeometry(.985,1,96).rotateX(-Math.PI/2),
  // +x 方向を中心にした弧（斬撃用）
  arc:new THREE.RingGeometry(.82,1,24,1,-.7,1.4).rotateX(-Math.PI/2),
  torus:new THREE.TorusGeometry(1,.09,6,24),
  bow:new THREE.TorusGeometry(1,.08,6,20,Math.PI*1.2).rotateZ(-Math.PI*.6),
};

const cache=new Map();
// 光を受ける材質（色ごとに使い回す）
export function mat(color,glow){
  const key=color+'|'+(glow||0);
  let m=cache.get(key);
  if(!m){m=new THREE.MeshLambertMaterial({color,emissive:color,emissiveIntensity:glow||0,flatShading:true});cache.set(key,m)}
  return m;
}
// 光の影響を受けない半透明の材質（毎回新しく作る）
export function flat(color,opacity=1,additive=false){
  return new THREE.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending});
}
export function mesh(geo,material,sx=1,sy=sx,sz=sx,x=0,y=0,z=0,parent){
  const m=new THREE.Mesh(geo,material);m.scale.set(sx,sy,sz);m.position.set(x,y,z);
  if(parent)parent.add(m);
  return m;
}

// 毎フレーム描き直すもの用の使い回し置き場
export class Pool{
  constructor(parent,make){this.parent=parent;this.make=make;this.list=[];this.n=0}
  begin(){this.n=0}
  get(){let o=this.list[this.n];if(!o){o=this.make();this.list.push(o);this.parent.add(o)}this.n++;o.visible=true;return o}
  end(){for(let i=this.n;i<this.list.length;i++)this.list[i].visible=false}
}
