// 売買の規則と、ボットの買い物
import { S } from './state.js';
import { fountainX } from './util.js';
import { ITEMS, BUILDS } from './items.js';
import { computeStats } from './combat.js';

export const SLOTS=6,SELL_RATE=.7;
export const inFountain=h=>Math.abs(h.x-fountainX(h.team))<380;
// 買えるのは、死亡中と泉の範囲にいる間だけ
export const canShop=h=>h.dead||inFountain(h);

// 持っている素材を差し引いた値段と、消える素材の場所
export function priceOf(h,id){
  const used=new Set();
  let price=ITEMS[id].cost;
  const walk=item=>{
    for(const c of ITEMS[item].from){
      const i=h.items.findIndex((x,i)=>x===c&&!used.has(i));
      if(i>=0){used.add(i);price-=ITEMS[c].cost}else walk(c);
    }
  };
  walk(id);
  return {price,used};
}

// 画面に出す合成ツリー。owned＝持っている材料、covered＝持っている品の下にある材料
export function treeOf(h,id){
  const pool=h.items.slice();
  const node=(nid,root,covered)=>{
    const i=root||covered?-1:pool.indexOf(nid),owned=i>=0;
    if(owned)pool.splice(i,1);
    const children=ITEMS[nid].from.map(c=>node(c,false,covered||owned));
    const paid=children.reduce((s,c)=>s+(c.owned?ITEMS[c.id].cost:c.paid),0);
    return {id:nid,owned,covered,children,paid,price:owned?0:ITEMS[nid].cost-paid};
  };
  const tree=node(id,true,false);
  tree.owned=ITEMS[id].tier!=='basic'&&h.items.includes(id);
  return tree;
}

// 買えないときは理由を返す
export function buyError(h,id){
  const it=ITEMS[id],{price,used}=priceOf(h,id),rest=h.items.filter((_,i)=>!used.has(i));
  if(!canShop(h))return '泉の中か、倒れている間だけ買えます';
  if(it.tier==='legend'&&rest.includes(id))return '同じ伝説アイテムは1つまでです';
  if(it.tier==='boot'&&rest.some(x=>ITEMS[x].tier==='boot'))return '靴は1足までです';
  if(rest.length>=SLOTS)return 'アイテム枠がいっぱいです';
  if(h.gold<price)return 'ゴールドが足りません';
  return null;
}
export function buy(h,id){
  if(buyError(h,id))return false;
  const {price,used}=priceOf(h,id);
  h.undo.push({items:h.items.slice(),price});
  h.items=[...h.items.filter((_,i)=>!used.has(i)),id];
  h.gold-=price;computeStats(h);
  return true;
}
export function sell(h,slot){
  const id=h.items[slot];
  if(!id||!canShop(h))return false;
  h.items.splice(slot,1);h.gold+=Math.floor(ITEMS[id].cost*SELL_RATE);
  h.undo.length=0;computeStats(h);
  return true;
}
// 泉から出る前なら、直前の購入を全額戻して取り消せる
export function undo(h){
  if(!h.undo.length||!canShop(h))return false;
  const u=h.undo.pop();
  h.items=u.items;h.gold+=u.price;computeStats(h);
  return true;
}

// まだ持っていない素材（下の段まで）
function missing(id,pool,out=[]){
  for(const c of ITEMS[id].from){
    const i=pool.indexOf(c);
    if(i>=0)pool.splice(i,1);
    else{out.push(c);missing(c,pool,out)}
  }
  return out;
}
// おすすめの順に、完成品が買えなければ高い素材から買う
export function botShop(h){
  for(let n=0;n<8;n++){
    const goal=BUILDS[h.def.id].find(id=>!h.items.includes(id));
    if(!goal)return;
    const next=[goal,...missing(goal,h.items.slice())].filter(id=>!buyError(h,id)).sort((a,b)=>ITEMS[b].cost-ITEMS[a].cost)[0];
    if(!next)return;
    buy(h,next);
    if(next===goal&&h===S.player)return;
  }
}
