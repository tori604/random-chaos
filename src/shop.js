// ショップの画面（Pキーで開く。開いている間もゲームは止まらない）
import { S } from './state.js';
import { ITEMS, BUILDS, TIER_NAME, TIER_COLOR, itemDesc } from './items.js';
import { SLOTS, SELL_RATE, canShop, priceOf, buyError, buy, sell, undo } from './store.js';

const el=id=>document.getElementById(id);
let tab='basic',invKey='';

export const shopOpen=()=>!el('shop').classList.contains('hidden');
export function closeShop(){el('shop').classList.add('hidden')}
export function toggleShop(){
  if(shopOpen())return closeShop();
  if(!S.running||S.over||!S.player)return;
  el('shop').classList.remove('hidden');
  el('shopMsg').textContent='';
  renderRec();renderGrid();invKey='';refreshShop();
}

const card=id=>`<button type="button" class="it" data-id="${id}" style="--c:${TIER_COLOR[ITEMS[id].tier]}"><span>${ITEMS[id].name}</span><small></small></button>`;
function renderRec(){el('shopRec').innerHTML=BUILDS[S.player.def.id].map(card).join('<i>›</i>')}
function renderGrid(){
  for(const b of el('shopTabs').children)b.classList.toggle('on',b.dataset.tier===tab);
  el('shopGrid').innerHTML=Object.values(ITEMS).filter(i=>i.tier===tab).sort((a,b)=>a.cost-b.cost).map(i=>card(i.id)).join('');
}
function showDetail(id){
  const it=ITEMS[id],{price}=priceOf(S.player,id);
  const recipe=it.from.length?`<div class="re">材料：${it.from.map(c=>ITEMS[c].name).join(' ＋ ')}（合計 ${it.cost} G）</div>`:'';
  el('shopDetail').innerHTML=`<b style="color:${TIER_COLOR[it.tier]}">${it.name}</b>　<span class="g">${price} G</span><div>${itemDesc(it)}</div>${recipe}`;
}

// 値段と買えるかどうか、持ち物を最新にする
export function refreshShop(){
  if(!shopOpen())return;
  const h=S.player;
  if(!h||S.over||!S.running)return closeShop();
  el('shopGold').textContent=`${Math.floor(h.gold)} G`;
  el('shopWhere').textContent=canShop(h)?'購入できます':'泉の中か、倒れている間だけ購入できます';
  el('shopWhere').classList.toggle('no',!canShop(h));
  el('shopUndo').disabled=!h.undo.length||!canShop(h);
  for(const b of el('shop').querySelectorAll('.it[data-id]')){
    const id=b.dataset.id,owned=h.items.includes(id);
    b.classList.toggle('off',!!buyError(h,id));
    b.classList.toggle('owned',owned);
    const t=owned&&ITEMS[id].tier!=='basic'?'所持中':`${priceOf(h,id).price} G`;
    if(b.lastChild.textContent!==t)b.lastChild.textContent=t;
  }
  const key=h.items.join();
  if(key!==invKey||!el('shopInv').children.length){
    invKey=key;
    el('shopInv').innerHTML=Array.from({length:SLOTS},(_,i)=>{
      const it=ITEMS[h.items[i]];
      return it?`<button type="button" class="it" data-slot="${i}" style="--c:${TIER_COLOR[it.tier]}" title="右クリックで売る（${Math.floor(it.cost*SELL_RATE)} G）"><span>${it.name}</span><small>売却 ${Math.floor(it.cost*SELL_RATE)}</small></button>`:'<div class="empty">空き</div>';
    }).join('');
  }
}

export function initShop(){
  const root=el('shop');
  el('shopTabs').innerHTML=Object.entries(TIER_NAME).map(([k,v])=>`<button type="button" data-tier="${k}">${v}</button>`).join('');
  root.addEventListener('contextmenu',e=>{
    e.preventDefault();
    const b=e.target.closest('[data-slot]');
    if(b){sell(S.player,+b.dataset.slot);refreshShop()}
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    b.blur();
    if(b.dataset.tier){tab=b.dataset.tier;renderGrid()}
    else if(b.id==='shopClose')closeShop();
    else if(b.id==='shopUndo')undo(S.player);
    else if(b.dataset.id){
      const err=buyError(S.player,b.dataset.id);
      el('shopMsg').textContent=err||'';
      if(!err)buy(S.player,b.dataset.id);
      showDetail(b.dataset.id);
    }
    refreshShop();
  });
  root.addEventListener('mouseover',e=>{const b=e.target.closest('.it');if(!b)return;const id=b.dataset.id||S.player.items[b.dataset.slot];if(id)showDetail(id)});
}
