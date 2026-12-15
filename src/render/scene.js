// 3Dの画面全体：カメラ、画面座標と地面の変換、1フレームの描画
import * as THREE from 'three';
import { MIDY, S, cam, mouse } from '../state.js';
import { rad, validTarget } from '../util.js';
import { cv, ctx, CW, CH } from './canvas.js';
import { buildMap } from './map.js';
import { buildUnits } from './units.js';
import { buildEffects } from './effects.js';
import { buildAimFx } from './aimfx.js';
import { drawOverlay } from './overlay.js';
import { drawHUD } from '../hud.js';
import { shakeOffset } from '../feel.js';

const FOV=35,PITCH=55*Math.PI/180;
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('gl'),antialias:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
const scene=new THREE.Scene();
scene.background=new THREE.Color('#0b1530');
scene.fog=new THREE.Fog('#0b1530',2000,3800);
const camera=new THREE.PerspectiveCamera(FOV,1,10,8000);
scene.add(new THREE.HemisphereLight('#dbe8ff','#2a3150',2.1));
const sun=new THREE.DirectionalLight('#fff1dc',1.5);sun.position.set(-.4,1,.6);scene.add(sun);

let updaters=null,sizeW=0,sizeH=0;

function placeCamera(){
  if(sizeW!==CW||sizeH!==CH){sizeW=CW;sizeH=CH;renderer.setSize(CW,CH);camera.aspect=CW/CH;camera.updateProjectionMatrix()}
  cam.sc=Math.max(.45,Math.min(CH/880,CW/1250));
  const d=CH/cam.sc*.95/(2*Math.tan(FOV*Math.PI/360));
  // 下のHUDに隠れないよう、注視点を少し手前にする
  const [sx,sz]=shakeOffset(),tx=cam.x+sx,tz=cam.y+45+sz; // sx, sz：画面の揺れ
  camera.position.set(tx,Math.sin(PITCH)*d,tz+Math.cos(PITCH)*d);
  camera.lookAt(tx,0,tz);
  camera.updateMatrixWorld();
}

const v=new THREE.Vector3();
// ゲーム座標と高さ → 画面座標。カメラの後ろなら null
export function project(x,y,h=0){
  v.set(x,h,y).project(camera);
  if(v.z>1)return null;
  return {x:(v.x+1)/2*CW,y:(1-v.y)/2*CH};
}
const ray=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),0),ndc=new THREE.Vector2(),hit=new THREE.Vector3();
// 画面座標 → 地面上のゲーム座標
export function toGround(sx,sy){
  ndc.set(sx/CW*2-1,1-sy/CH*2);ray.setFromCamera(ndc,camera);
  return ray.ray.intersectPlane(ground,hit)?{x:hit.x,y:hit.z}:null;
}

export const unitHeight=u=>u.kind==='hero'?rad(u)*3:u.kind==='minion'?rad(u)*2.4:u.kind==='turret'?50:u.kind==='tower'?165:155;

// 画面上でユニットの体に重なっている敵を探す（足元から頭までの帯で判定）
function enemyUnderPointer(sx,sy){
  const me=S.player;
  if(!me)return null;
  let best=null,bd=1e9;
  for(const u of S.units){
    if(!validTarget(me,u))continue;
    const a=project(u.x,u.y,0),b=project(u.x,u.y,unitHeight(u)),side=project(u.x+rad(u),u.y,0);
    if(!a||!b||!side)continue;
    const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((sx-a.x)*dx+(sy-a.y)*dy)/(dx*dx+dy*dy||1)));
    const d=Math.hypot(sx-a.x-dx*t,sy-a.y-dy*t),r=Math.abs(side.x-a.x)+8;
    if(d<r&&d/r<bd){bd=d/r;best=u}
  }
  return best;
}

// マウスの指している場所を更新する。敵の体を指していれば、その敵の足元を狙う
export function updateMouse(){
  mouse.hover=enemyUnderPointer(mouse.x,mouse.y);
  const p=mouse.hover||toGround(mouse.x,mouse.y);
  if(p){mouse.wx=p.x;mouse.wy=p.y}
}

// ミニマップに出す、画面に映っている横の範囲
export function viewRangeX(){
  const a=toGround(0,CH/2),b=toGround(CW,CH/2);
  return a&&b?[a.x,b.x]:[cam.x-700,cam.x+700];
}

export function draw(){
  updaters||=[buildMap(scene),buildUnits(scene),buildEffects(scene),buildAimFx(scene)];
  const me=S.player;
  if(me){const ty=MIDY+(me.y-MIDY)*.35;cam.x+=(me.x-cam.x)*.12;cam.y+=(ty-cam.y)*.12}
  placeCamera();
  updateMouse();
  cv.style.cursor=S.amode||mouse.hover?'crosshair':'default';
  for(const update of updaters)update();
  renderer.render(scene,camera);
  ctx.clearRect(0,0,CW,CH);
  drawOverlay();
  if(me)drawHUD();
}

// テスト用：描画のメモリの使用状況（試合を重ねても増え続けないか確かめる）
export function glInfo(){let n=0;scene.traverse(()=>n++);return{geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,programs:renderer.info.programs?.length||0,objects:n}}
