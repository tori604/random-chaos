// ショップの画面（Pキーで開く。開いている間もゲームは止まらない）
// 左の一覧でアイテムを選ぶと、右に合成ツリーが出る。ツリーの品をクリックすると、その品だけ買う
import { S } from './state.js';
import { ITEMS, BUILDS, TIER_NAME, TIER_COLOR, itemDesc, feeOf } from './items.js';
import { iconSVG } from './itemIcons.js';
import { SLOTS, SELL_RATE, canShop, priceOf, buyError, buy, sell, undo, treeOf } from './store.js';
import { emit } from './events.js';

const el=id=>document.getElementById(id);
let tab='rec',selected='ruby',drawn='',query='';

// カテゴリ（1つのアイテムが複数に入ってもいい）。おすすめは英雄ごとのビルドとその材料
export const CATS=[['rec','おすすめ'],['atk','攻撃力'],['crit','クリティカル・攻撃速度'],['ap','魔力'],['def','防御（タンク）'],['sup','サポート'],['wound','重傷（回復阻害）'],['boot','ブーツ']];
export function catsOf(it){
  const s=it.stats,p=it.p,c=new Set();
  if(it.tier==='boot')c.add('boot');
  if(s.ad||s.armorPen||s.ls||s.omni)c.add('atk');
  if(s.crit||s.critDmg||s.as)c.add('crit');
  if(s.ap||s.apPct||s.magicPen||s.magicPenFlat||s.mp||s.mpRegenPct)c.add('ap');
  if(s.hp||s.armor||s.mr||s.tenacity||s.hpRegenPct||s.autoCut||p.some(k=>['thorns','bulwark','sunfire','angel','stasis'].includes(k)))c.add('def');
  if(s.haste||s.healPower||s.msPct||p.some(k=>['censer','locket','frostheart'].includes(k)))c.add('sup');
  if(p.some(k=>['woundAuto','woundSkill','thorns'].includes(k)))c.add('wound');
  return c;
}
// おすすめ：ビルドの品と、その材料（再帰）
function recIds(h){
  const ids=new Set(),add=id=>{ids.add(id);for(const c of ITEMS[id].from)add(c)};
  for(const id of BUILDS[h.def.id])add(id);
  return ids;
}
function listed(){
  const q=query.trim().toLowerCase();
  if(q)return Object.values(ITEMS).filter(i=>i.name.toLowerCase().includes(q)||i.id.includes(q)); // 検索中は、全アイテムから名前で絞る
  const rec=tab==='rec'?recIds(S.player):null;
  return Object.values(ITEMS).filter(i=>tab==='rec'?rec.has(i.id):catsOf(i).has(tab));
}

export const shopOpen=()=>!el('shop').classList.contains('hidden');
export function closeShop(){el('shop').classList.add('hidden')}
export function toggleShop(){
  if(shopOpen())return closeShop();
  if(!S.running||S.over||!S.player)return;
  el('shop').classList.remove('hidden');
  el('shopMsg').textContent='';
  const goal=BUILDS[S.player.def.id].find(id=>!S.player.items.includes(id));
  if(goal)selected=goal;
  renderRec();renderGrid();drawn='';refreshShop();showDetail(selected);
}

// 一覧用の小さなカード（クリックで選ぶ）
const card=id=>`<button type="button" class="it" data-id="${id}" style="--c:${TIER_COLOR[ITEMS[id].tier]}">${iconSVG(id)}<span><b>${ITEMS[id].name}</b><small></small></span></button>`;
function renderRec(){el('shopRec').innerHTML=BUILDS[S.player.def.id].map(card).join('<i>›</i>')}
function renderGrid(){
  for(const b of el('shopTabs').children)b.classList.toggle('on',!query.trim()&&b.dataset.cat===tab);
  // 素材・中級・伝説（ブーツは別枠）の段ごとに並べる
  const items=listed();
  el('shopGrid').innerHTML=['basic','mid','legend','boot'].map(t=>{
    const list=items.filter(i=>i.tier===t).sort((a,b)=>a.cost-b.cost);
    return list.length?`<div class="tier" style="--c:${TIER_COLOR[t]}">${TIER_NAME[t]}</div>${list.map(i=>card(i.id)).join('')}`:'';
  }).join('')||'<span class="none">該当するアイテムがありません</span>';
}

// ツリーの1品。持っている材料にはチェックを付け、その分を値段から引く
function nodeHTML(n,root){
  const it=ITEMS[n.id],fee=feeOf(it);
  const price=n.owned?'✓ 所持':n.price<it.cost?`<s>${it.cost}</s> ${n.price} G`:`${n.price} G`;
  const cls=`tn${n.owned?' owned':''}${n.covered?' covered':''}`;
  const kids=n.children.length?`<ul>${n.children.map(c=>nodeHTML(c)).join('')}</ul>`:'';
  return `<li><button type="button" class="${cls}" data-buy="${n.id}"${root===true?' data-root':''} style="--c:${TIER_COLOR[it.tier]}">${iconSVG(n.id)}<b>${it.name}</b><span class="pr">${price}</span>${fee?`<span class="fee">合成 ${fee}</span>`:''}</button>${kids}</li>`;
}
function renderTree(){
  el('shopTree').innerHTML=`<ul>${nodeHTML(treeOf(S.player,selected),true)}</ul>`;
  const into=Object.values(ITEMS).filter(i=>i.from.includes(selected)).sort((a,b)=>a.cost-b.cost);
  el('shopInto').innerHTML=into.length?into.map(i=>card(i.id)).join(''):'<span class="none">これを材料にする上位アイテムはありません</span>';
}
function showDetail(id){
  const it=ITEMS[id],fee=feeOf(it);
  const recipe=fee?`<div class="re">材料 ${it.from.map(c=>ITEMS[c].name).join(' ＋ ')} ＋ 合成費用 ${fee} ＝ ${it.cost} G</div>`:'';
  el('shopDetail').innerHTML=`<b style="color:${TIER_COLOR[it.tier]}">${it.name}</b>　<span class="g">${priceOf(S.player,id).price} G</span><div>${itemDesc(it)}</div>${recipe}`;
}
function select(id){selected=id;drawn='';refreshShop();showDetail(id)}

// 値段と買えるかどうか、持ち物を最新にする
// クリックの途中でボタンが作り直されないように、中身は持ち物か選択が変わったときだけ描き直す
export function refreshShop(){
  if(!shopOpen())return;
  const h=S.player;
  if(!h||S.over||!S.running)return closeShop();
  el('shopGold').textContent=`${Math.floor(h.gold)} G`;
  el('shopWhere').textContent=canShop(h)?'購入できます':'泉の中か、倒れている間だけ購入できます';
  el('shopWhere').classList.toggle('no',!canShop(h));
  el('shopUndo').disabled=!h.undo.length||!canShop(h);
  const key=selected+'|'+h.items.join();
  if(key!==drawn){
    drawn=key;
    renderTree();
    el('shopInv').innerHTML=Array.from({length:SLOTS},(_,i)=>{
      const it=ITEMS[h.items[i]];
      return it?`<button type="button" class="it" data-slot="${i}" style="--c:${TIER_COLOR[it.tier]}" title="右クリックで売る">${iconSVG(it.id)}<span><b>${it.name}</b><small>売却 ${Math.floor(it.cost*SELL_RATE)}</small></span></button>`:'<div class="empty">空き</div>';
    }).join('');
  }
  for(const b of el('shop').querySelectorAll('.it[data-id]')){
    const id=b.dataset.id,owned=h.items.includes(id);
    b.classList.toggle('off',!!buyError(h,id));
    b.classList.toggle('owned',owned);
    b.classList.toggle('sel',id===selected);
    const t=owned&&ITEMS[id].tier!=='basic'?'✓ 所持':`${priceOf(h,id).price} G`,small=b.querySelector('small');
    if(small.textContent!==t)small.textContent=t;
  }
  for(const b of el('shopTree').querySelectorAll('.tn'))b.classList.toggle('off',!b.classList.contains('owned')&&!!buyError(h,b.dataset.buy));
}

export function initShop(){
  const root=el('shop');
  el('shopTabs').innerHTML=CATS.map(([k,v])=>`<button type="button" data-cat="${k}">${v}</button>`).join('');
  el('shopSearch').addEventListener('input',e=>{query=e.target.value;renderGrid();refreshShop()});
  el('shopSearch').addEventListener('keydown',e=>e.stopPropagation()); // 検索欄に打った文字が、ゲームのキー操作にならないように
  root.addEventListener('contextmenu',e=>{
    const b=e.target.closest('[data-slot]');
    if(b){if(sell(S.player,+b.dataset.slot))emit('sell');refreshShop()}
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    b.blur();
    el('shopMsg').textContent='';
    if(b.dataset.cat){tab=b.dataset.cat;query='';el('shopSearch').value='';renderGrid()}
    else if(b.id==='shopClose')return closeShop();
    else if(b.id==='shopUndo'){if(undo(S.player))emit('sell')}
    else if(b.dataset.buy){
      const id=b.dataset.buy;
      // チェックの付いた材料は、二重に買わないようにする
      const err=b.classList.contains('owned')&&!('root' in b.dataset)?'その材料はもう持っています':buyError(S.player,id);
      if(err)el('shopMsg').textContent=err;else if(buy(S.player,id))emit('buy');
      showDetail(id);
    }
    else if(b.dataset.id)return select(b.dataset.id);
    else if(b.dataset.slot!==undefined)return select(S.player.items[b.dataset.slot]);
    refreshShop();
  });
  root.addEventListener('mouseover',e=>{
    const b=e.target.closest('.it,.tn');
    if(!b)return;
    const id=b.dataset.buy||b.dataset.id||S.player.items[b.dataset.slot];
    if(id)showDetail(id);
  });
}
