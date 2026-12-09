// 弾、範囲攻撃の予告円、斬撃・雷・波紋・粒子
import * as THREE from 'three';
import { S, rnd } from '../state.js';
import { GEO, flat, mesh, Pool } from './geo.js';

const MAXP=2500;

export function buildEffects(scene){
  const root=new THREE.Group();scene.add(root);
  const single=(geo,additive)=>new Pool(root,()=>mesh(geo,flat('#ffffff',1,additive)));
  const aoeRing=single(GEO.ring),aoeFill=single(GEO.disc);
  const rings=single(GEO.ring),arcs=single(GEO.arc),bolts=single(GEO.box,true);
  // 弾は「芯」と「光」の2枚
  const shots=new Pool(root,()=>{const g=new THREE.Group();mesh(GEO.sphere,flat('#ffffff',1),1,1,1,0,0,0,g);mesh(GEO.sphere,flat('#ffffff',.35,true),1.8,1.8,1.8,0,0,0,g);return g});

  const dots=new THREE.InstancedMesh(GEO.octa,new THREE.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}),MAXP);
  dots.frustumCulled=false;dots.count=0;root.add(dots);
  const m4=new THREE.Matrix4(),color=new THREE.Color();
  dots.setColorAt(0,color);

  const tint=(m,c,o)=>{m.material.color.set(c);m.material.opacity=o};

  return function updateEffects(){
    for(const p of [aoeRing,aoeFill,rings,arcs,bolts,shots])p.begin();

    for(const a of S.aoes){
      const o=a.o,c=o.color||'#ffffff';
      const fill=aoeFill.get();fill.position.set(a.x,2.2,a.y);
      if(!a.fired){
        const k=a.delay?Math.max(0,1-a.t/a.delay):1;
        const r=aoeRing.get();r.position.set(a.x,2.6,a.y);r.scale.set(o.r,1,o.r);tint(r,c,.9);
        fill.scale.set(Math.max(1,o.r*k),1,Math.max(1,o.r*k));tint(fill,c,.28);
      }else{
        fill.scale.set(o.r,1,o.r);tint(fill,c,.18+.07*Math.sin(S.gameT*8));
      }
    }

    for(const p of S.projs){
      const g=shots.get(),[core,glow]=g.children;
      let c,len,thick;
      if(p.kind==='home'){
        c=p.color;len=thick=p.size*1.4;
        // 塔の弾は高い所から目標の胸の高さへ降りてくる
        const left=Math.hypot(p.tgt.x-p.x,p.tgt.y-p.y);
        const h=30+(p.h0-30)*Math.min(1,left/(p.d0||1));
        g.position.set(p.x,h,p.y);g.rotation.y=0;
      }else{
        const o=p.o;c=o.color;
        if(o.snow){len=thick=o.w*.45}else{len=o.w*(o.big?1.6:.9);thick=o.w*.32}
        g.position.set(p.x,30,p.y);g.rotation.y=-Math.atan2(p.vy,p.vx);
      }
      g.scale.set(len,thick,thick);
      core.material.color.set(c);glow.material.color.set(c);
    }

    let n=0;
    for(const p of S.parts){
      const k=Math.max(0,p.life/p.max);
      if(p.ring){
        const r=rings.get(),s=Math.max(1,p.r1+(p.r0-p.r1)*k);
        r.position.set(p.x,3,p.y);r.scale.set(s,1,s);tint(r,p.color,k);
      }else if(p.slash){
        const a=arcs.get();a.position.set(p.x,28,p.y);a.scale.set(p.r,1,p.r);a.rotation.y=-p.a;tint(a,p.color,k);
      }else if(p.bolt){
        let px=p.x,py=p.y;const steps=5;
        for(let i=1;i<=steps;i++){
          const nx=i===steps?p.x2:p.x+(p.x2-p.x)*i/steps+rnd(-14,14),ny=i===steps?p.y2:p.y+(p.y2-p.y)*i/steps+rnd(-14,14);
          const b=bolts.get();b.position.set((px+nx)/2,32,(py+ny)/2);b.scale.set(Math.hypot(nx-px,ny-py)||1,4,4);b.rotation.y=-Math.atan2(ny-py,nx-px);tint(b,p.color,k);
          px=nx;py=ny;
        }
      }else if(n<MAXP){
        const s=p.size*(.4+.6*k)*Math.min(1,k*2.5);
        m4.makeScale(s,s,s).setPosition(p.x,22+(1-k)*26,p.y);
        dots.setMatrixAt(n,m4);dots.setColorAt(n,color.set(p.color));n++;
      }
    }
    dots.count=n;dots.instanceMatrix.needsUpdate=true;dots.instanceColor.needsUpdate=true;

    for(const p of [aoeRing,aoeFill,rings,arcs,bolts,shots])p.end();
  };
}
