// 地形：谷、橋、欄干、泉、回復レリック
import * as THREE from 'three';
import { W, LT, LB, MIDY, TCOL, S } from '../state.js';
import { BUSHES } from '../vision.js';
import { GEO, mat, flat, mesh, Pool } from './geo.js';

const DEPTH=LB-LT;

// 橋の石畳は、起動時に一度だけキャンバスに描いて貼る
function deckTexture(){
  const k=.8,c=document.createElement('canvas');c.width=W*k;c.height=DEPTH*k;
  const g=c.getContext('2d');g.scale(k,k);
  const base=g.createLinearGradient(0,0,0,DEPTH);base.addColorStop(0,'#5c6e8f');base.addColorStop(.5,'#7b8db0');base.addColorStop(1,'#566788');
  g.fillStyle=base;g.fillRect(0,0,W,DEPTH);
  for(const [x0,x1,rgb] of [[0,1300,'74,163,255'],[W,W-1300,'255,90,90']]){
    const t=g.createLinearGradient(x0,0,x1,0);t.addColorStop(0,`rgba(${rgb},.3)`);t.addColorStop(1,`rgba(${rgb},0)`);
    g.fillStyle=t;g.fillRect(Math.min(x0,x1),0,1300,DEPTH);
  }
  g.strokeStyle='rgba(30,40,62,.4)';g.lineWidth=3;
  for(let x=0;x<W;x+=90){g.beginPath();g.moveTo(x,0);g.lineTo(x,DEPTH);g.stroke()}
  for(let y=65;y<DEPTH;y+=130){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  g.fillStyle='rgba(240,248,255,.6)';
  for(let x=0;x<W;x+=240){const s=Math.sin(x*.013)*.5+.5;g.beginPath();g.ellipse(x+60,12,70+s*40,16,0,0,7);g.fill();g.beginPath();g.ellipse(x+170,DEPTH-12,60+s*50,15,0,0,7);g.fill()}
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

// 草むらの足元の、濃い緑の地面
function glowPatch(root,b){mesh(GEO.disc,flat('#1f5a37',.45),b.rx,1,b.ry,b.x,1.1,b.y,root)}

export function buildMap(scene){
  const root=new THREE.Group();scene.add(root);

  // 橋の本体
  const side=mat('#2b3550'),top=new THREE.MeshLambertMaterial({map:deckTexture()});
  const deck=new THREE.Mesh(new THREE.BoxGeometry(W,70,DEPTH),[side,side,top,side,side,side]);
  deck.position.set(W/2,-35,MIDY);root.add(deck);
  // 橋脚と谷底
  for(let x=300;x<W;x+=620)mesh(GEO.box,mat('#222b46'),90,700,DEPTH*.7,x,-420,MIDY,root);
  mesh(GEO.disc,mat('#0a1128'),9000,1,4000,W/2,-760,MIDY,root);
  // 両岸の岩山
  for(let i=0;i<70;i++){
    const far=i%3!==0,x=(i*397)%(W+1600)-800,s=Math.abs(Math.sin(i*12.9898));
    const z=far?LT-420-s*600:LB+520+s*500,h=300+s*(far?520:160);
    mesh(GEO.cone,mat('#2d4070'),160+s*140,h,160+s*140,x,-760+h/2,z,root);
    mesh(GEO.cone,mat('#aebfdc'),(160+s*140)*.3,h*.3,(160+s*140)*.3,x,-760+h*.85+1,z,root);
  }
  // 両端の台座
  for(const t of [0,1])mesh(GEO.box,mat('#34405f'),260,120,DEPTH+160,t?W+130:-130,-62,MIDY,root);

  // 欄干（手前側は戦いが隠れないように低くする）
  for(const [z,h] of [[LT-11,30],[LB+11,18]]){
    mesh(GEO.box,mat('#2f3a58'),W,h,22,W/2,h/2,z,root);
    mesh(GEO.box,mat('#d9e6f7'),W,5,24,W/2,h+2,z,root);
    const n=Math.floor(W/180)+1;
    const posts=new THREE.InstancedMesh(GEO.box,mat('#39466a'),n),caps=new THREE.InstancedMesh(GEO.box,mat('#eef6ff'),n),m=new THREE.Matrix4();
    for(let i=0;i<n;i++){
      m.makeScale(20,h+18,28).setPosition(i*180,(h+18)/2,z);posts.setMatrixAt(i,m);
      m.makeScale(26,9,34).setPosition(i*180,h+22,z);caps.setMatrixAt(i,m);
    }
    root.add(posts,caps);
  }

  // 草むら：背の高い草（1本ずつの葉を、まとめて1つの描画で出す）。左右対称
  {
    const per=46,blades=new THREE.InstancedMesh(GEO.cone,mat('#ffffff'),BUSHES.length*per),m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),c=new THREE.Color();
    BUSHES.forEach((b,bi)=>{
      glowPatch(root,b);
      for(let i=0;i<per;i++){
        const r1=Math.abs(Math.sin(b.seed*91.7+i*12.9898)),r2=Math.abs(Math.sin(b.seed*37.3+i*78.233)),r3=Math.abs(Math.sin(b.seed*11.1+i*4.17));
        const a=r1*6.283,d=Math.sqrt(r2)*.92,ux=Math.cos(a)*d*(b.mirror?-1:1),uy=Math.sin(a)*d;
        const h=62+r3*38,w=9+r1*5;
        e.set((r2-.5)*.3,r1*6,(r3-.5)*.3);q.setFromEuler(e);
        m.compose(new THREE.Vector3(b.x+ux*b.rx,h/2,b.y+uy*b.ry),q,new THREE.Vector3(w,h,w));
        blades.setMatrixAt(bi*per+i,m);
        c.setHSL(.33+r2*.07,.55,.28+r3*.16);blades.setColorAt(bi*per+i,c);
      }
    });
    root.add(blades);
  }

  // 泉
  const glows=[];
  for(const t of [0,1]){
    const fx=t?W-60:60;
    glows.push(mesh(GEO.disc,flat(TCOL[t],.3,true),110,1,110,fx,1.5,MIDY,root));
    mesh(GEO.cyl,flat(TCOL[t],.05,true),40,200,40,fx,100,MIDY,root);
    // 泉の範囲を示す破線（橋の上に収まる分だけ）
    for(let a=-1.2;a<1.2;a+=.09){
      const x=fx+(t?-1:1)*Math.cos(a)*380,z=MIDY+Math.sin(a)*380;
      if(z<LT||z>LB)continue;
      const d=mesh(GEO.box,flat(TCOL[t],.45),5,1,20,x,1.2,z,root);d.rotation.y=(t?1:-1)*a;
    }
  }

  // 回復レリック
  const relics=new Pool(root,()=>{
    const g=new THREE.Group();
    mesh(GEO.disc,flat('#7dffb0',.3,true),26,1,26,0,1.5,0,g);
    const c=new THREE.Group();c.name='cross';g.add(c);
    mesh(GEO.box,mat('#7dffb0',.6),9,28,9,0,0,0,c);mesh(GEO.box,mat('#7dffb0',.6),28,9,9,0,0,0,c);
    return g;
  });

  return function updateMap(){
    for(const g of glows)g.material.opacity=.26+.08*Math.sin(S.gameT*3);
    relics.begin();
    for(const r of S.relics){
      if(r.t>S.gameT)continue;
      const g=relics.get();g.position.set(r.x,0,r.y);
      const c=g.getObjectByName('cross');c.position.y=30+Math.sin(S.gameT*4)*4;c.rotation.y=S.gameT*1.5;
    }
    relics.end();
  };
}
