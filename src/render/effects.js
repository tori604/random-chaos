// 弾、範囲攻撃の予告円、斬撃・雷・波紋・粒子
import * as THREE from 'three';
import { S, rnd } from '../state.js';
import { GEO, mat, flat, mesh, Pool } from './geo.js';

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

  // 設置物（人形・紅茶・札・鬼火・光の線・式神）と、檻
  const dViews=new Map();
  const cages=new Pool(root,()=>{const g=new THREE.Group();g.add(mesh(GEO.thinRing,flat('#e0b0ff',.9),1,1,1,0,3,0));g.add(mesh(GEO.cyl,flat('#c9a0ff',.16,true),1,90,1,0,45,0));return g});
  const makeDeploy=d=>{
    const g=new THREE.Group(),c=d.color;
    if(d.type==='doll'){mesh(GEO.cyl,mat('#8a6a3a'),8,16,8,0,9,0,g);mesh(GEO.sphere,mat(c),7,7,7,0,22,0,g);mesh(GEO.box,mat('#d9c08a'),3,10,3,0,12,-9,g)}
    else if(d.type==='tea'){mesh(GEO.cyl,mat('#f4efe6'),9,10,9,0,5,0,g);mesh(GEO.torus,mat('#f4efe6'),5,5,5,9,5,0,g);mesh(GEO.disc,flat(c,.9),8,1,8,0,10.5,0,g);mesh(GEO.sphere,flat('#ffffff',.35,true),5,8,5,0,20,0,g)}
    else if(d.type==='cake'){const r=d.r;mesh(GEO.cyl,mat('#f4e0c0'),r*.8,24,r*.8,0,12,0,g);mesh(GEO.cyl,mat(c),r*.62,22,r*.62,0,35,0,g);mesh(GEO.cyl,mat('#fff6ec'),r*.42,18,r*.42,0,55,0,g);mesh(GEO.sphere,mat('#e0304a'),14,14,14,0,72,0,g)}
    else if(d.type==='tal'){mesh(GEO.box,mat('#f4efe6'),26,1.5,36,0,1.5,0,g);mesh(GEO.box,mat(c),8,1.8,24,0,2.4,0,g);mesh(GEO.thinRing,flat(c,.8,true),48,1,48,0,2,0,g)}
    else if(d.type==='orbs'){for(let i=0;i<3;i++)mesh(GEO.sphere,flat(c,.95,true),8,8,8,0,30,0,g)}
    else if(d.type==='line'){mesh(GEO.box,flat(c,.8,true),1,3,6,0,30,0,g);mesh(GEO.box,flat('#ffffff',.5,true),1,1.5,2.5,0,30,0,g);mesh(GEO.sphere,flat(c,.9,true),8,8,8,-.5,30,0,g);mesh(GEO.sphere,flat(c,.9,true),8,8,8,.5,30,0,g)}
    else if(d.type==='shiki'){mesh(GEO.cone,mat(c,.5),6,14,6,0,0,0,g);mesh(GEO.thinRing,flat(c,.7,true),22,1,22,0,-45,0,g)}
    return g;
  };
  const updateDeploy=(d,g)=>{
    if(d.type==='orbs'){
      d.owner&&g.position.set(0,0,0);
      g.children.forEach((m,i)=>{m.visible=i<d.n;const a=d.a+i*2.094;m.position.set(d.owner.x+Math.cos(a)*70,30+Math.sin(S.gameT*5+i)*4,d.owner.y+Math.sin(a)*70)});
    }else if(d.type==='line'){
      const len=Math.hypot(d.x2-d.x,d.y2-d.y)||1;
      g.position.set((d.x+d.x2)/2,0,(d.y+d.y2)/2);g.rotation.y=-Math.atan2(d.y2-d.y,d.x2-d.x);
      g.children[0].scale.x=len;g.children[1].scale.x=len;
      g.children[2].position.x=-len/2;g.children[3].position.x=len/2;
    }else if(d.type==='shiki'){g.position.set(d.x,56+Math.sin(S.gameT*6)*4,d.y);g.rotation.y=S.gameT*4}
    else{
      g.position.set(d.x,d.type==='doll'?Math.abs(Math.sin(S.gameT*9))*3:0,d.y);
      if(d.type==='doll')g.rotation.y=-(d.face||0);
      if(d.type==='tal'){const hot=d.fuse!==undefined;g.children[2].material.color.set(hot?'#ff6a3d':d.color);g.children[2].scale.setScalar(48*(hot?1+.2*Math.sin(S.gameT*20):1))}
    }
  };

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

    const seen=new Set();
    for(const d of S.deploys){
      seen.add(d);let v=dViews.get(d);
      if(!v){v=makeDeploy(d);dViews.set(d,v);root.add(v)}
      updateDeploy(d,v);
    }
    for(const [d,v] of dViews)if(!seen.has(d)){root.remove(v);v.traverse(o=>{if(o.material?.isMeshBasicMaterial)o.material.dispose()});dViews.delete(d)}
    cages.begin();
    for(const c of S.cages){const g=cages.get();g.position.set(c.x,0,c.y);g.scale.set(c.r,1,c.r);g.children[0].material.opacity=.5+.4*Math.sin(S.gameT*6)}
    cages.end();

    let n=0;
    for(const p of S.parts){
      const k=Math.max(0,p.life/p.max);
      if(p.ring){
        const r=rings.get(),s=Math.max(1,p.r1+(p.r0-p.r1)*k);
        r.position.set(p.x,3,p.y);r.scale.set(s,1,s);tint(r,p.color,k);
      }else if(p.slash){
        const a=arcs.get();a.position.set(p.x,28,p.y);a.scale.set(p.r,1,p.r);a.rotation.y=-p.a;tint(a,p.color,k);
      }else if(p.line){
        const b=bolts.get(),len=Math.hypot(p.x2-p.x,p.y2-p.y)||1;
        b.position.set((p.x+p.x2)/2,4,(p.y+p.y2)/2);b.scale.set(len,2,p.w);b.rotation.y=-Math.atan2(p.y2-p.y,p.x2-p.x);tint(b,p.color,.2+.35*k);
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
