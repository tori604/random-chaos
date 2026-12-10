import { ITEMS, ACTIVE } from './items.js';
import { S } from './state.js';
import { costOf, hpCostOf } from './combat.js';
// スキルの狙い方の形（押している間に、地面へ範囲を出すためのデータ）
// k：line＝直線の弾（range, w）/ circle＝指定した地点の範囲（range, r。射程の外ならマウス方向の射程ぎりぎり）/
//    self＝自分の周りの円（r）/ cone＝扇形（len, ang＝片側の角度）/ arrow＝ダッシュ（range。back＝マウスと逆へ）/
//    unit＝敵1体を指す（range）/ ally＝味方英雄を指す（range）/ null＝狙いのない（自分だけの）スキル。押した瞬間に発動
// 数値は各スキルの cast と同じ値。スキルを変えたら、ここも直す（npm run test:skills が、形の抜けを確かめる）
export const AIM={
  'lumina:Q':{k:'line',range:850,w:30},
  'lumina:W':{k:'circle',range:800,r:130},
  'lumina:E':null,
  'lumina:R':{k:'circle',range:950,r:220},
  'sera:Q':{k:'line',range:1000,w:28},
  'sera:W':null,
  'sera:E':{k:'arrow',range:350},
  'sera:R':{k:'line',range:3200,w:46},
  'gard:Q':{k:'arrow',range:450},
  'gard:W':{k:'self',r:200},
  'gard:E':{k:'self',r:260},
  'gard:R':{k:'circle',range:550,r:260},
  'crow:Q':{k:'line',range:800,w:25},
  'crow:W':{k:'self',r:210},
  'crow:E':{k:'arrow',range:500},
  'crow:R':null,
  'mikoto:Q':{k:'line',range:900,w:34},
  'mikoto:W':{k:'self',r:380},
  'mikoto:E':{k:'self',r:420},
  'mikoto:R':{k:'self',r:1000},
  'borg:Q':{k:'self',r:230},
  'borg:W':null,
  'borg:E':{k:'arrow',range:420},
  'borg:R':null,
  'veno:Q':{k:'circle',range:750,r:150},
  'veno:W':{k:'self',r:210},
  'veno:E':{k:'arrow',range:320},
  'veno:R':{k:'circle',range:800,r:300},
  'elvira:Q':{k:'line',range:420,w:44},
  'elvira:W':null,
  'elvira:E':{k:'arrow',range:450},
  'elvira:R':{k:'self',r:320},
  'donga:Q':{k:'line',range:700,w:36},
  'donga:W':{k:'self',r:230},
  'donga:E':{k:'arrow',range:550},
  'donga:R':{k:'self',r:400},
  'cannon:Q':{k:'circle',range:700,r:150},
  'cannon:W':{k:'circle',range:350,r:30},
  'cannon:E':{k:'arrow',range:330,back:1},
  'cannon:R':{k:'cone',len:820,ang:0.28},
  'nejimaki:Q':{k:'line',range:750,w:30},
  'nejimaki:W':{k:'circle',range:150,r:30},
  'nejimaki:E':null,
  'nejimaki:R':{k:'circle',range:750,r:300},
  'vincent:Q':{k:'line',range:600,w:44},
  'vincent:W':{k:'circle',range:250,r:40},
  'vincent:E':{k:'ally',range:800,self:false},
  'vincent:R':{k:'self',r:500},
  'rindou:Q':{k:'cone',len:280,ang:0.7},
  'rindou:W':{k:'self',r:260},
  'rindou:E':{k:'unit',range:700,marks:'flower'},
  'rindou:R':{k:'self',r:600},
  'garou:Q':{k:'unit',range:500},
  'garou:W':{k:'self',r:350},
  'garou:E':null,
  'garou:R':null,
  'stella:Q':{k:'circle',range:800,r:110},
  'stella:W':{k:'line',range:650,w:40},
  'stella:E':{k:'ally',range:700,self:true},
  'stella:R':{k:'circle',range:900,r:320},
  'block:Q':{k:'line',range:650,w:44},
  'block:W':null,
  'block:E':{k:'arrow',range:500},
  'block:R':{k:'self',r:500},
  'ciel:Q':{k:'line',range:750,w:40},
  'ciel:W':{k:'circle',range:650,r:260},
  'ciel:E':null,
  'ciel:R':{k:'self',r:500},
  'zephyr:Q':{k:'line',range:850,w:30},
  'zephyr:W':null,
  'zephyr:E':{k:'arrow',range:300},
  'zephyr:R':null,
  'momiji:Q':null,
  'momiji:W':{k:'circle',range:600,r:50},
  'momiji:E':{k:'line',range:700,w:34},
  'momiji:R':{k:'line',range:800,w:120},
  'claus:Q':{k:'cone',len:250,ang:0.75},
  'claus:W':null,
  'claus:E':{k:'line',range:650,w:32},
  'claus:R':{k:'unit',range:700,hero:true},
  'millefi:Q':{k:'line',range:700,w:26},
  'millefi:W':{k:'circle',range:650,r:230},
  'millefi:E':{k:'line',range:750,w:40},
  'millefi:R':{k:'circle',range:750,r:300},
  'marielle:Q':{k:'cone',len:220,ang:0.8},
  'marielle:W':{k:'ally',range:900,self:false},
  'marielle:E':{k:'self',r:300},
  'marielle:R':{k:'self',r:600},
  'volt:Q':{k:'circle',range:400,r:30},
  'volt:W':{k:'circle',range:650,r:170},
  'volt:E':null,
  'volt:R':{k:'line',range:1700,w:90},
  'kagerou:Q':{k:'line',range:550,w:40},
  'kagerou:W':null,
  'kagerou:E':{k:'arrow',range:350},
  'kagerou:R':{k:'self',r:220},
};
export const SPELL_AIM={
  flash:{k:'arrow',range:420},
  ghost:null,
  heal:null,
  ignite:{k:'unit',range:600,hero:true},
  snowball:{k:'line',range:1300,w:28},
};
// 持ち物の「使用」（時の砂時計は狙いなし。誓いのロケットは周りの味方英雄）
export const ITEM_AIM={stasis:null,default:{k:'self',r:500}};

// 押したキー（'Q'〜'R'、'D'・'F'、'I0'〜'I5'＝アイテム枠）に対する、狙いの形。狙いのないものは null
export function aimOf(h,key){
  if(key[0]==='I'){
    const p=h.items[+key.slice(1)]&&ITEMS[h.items[+key.slice(1)]]?.p.find(k=>ACTIVE[k]);
    return p?(p in ITEM_AIM?ITEM_AIM[p]:ITEM_AIM.default):null;
  }
  if(key==='D'||key==='F')return SPELL_AIM[h.spells[key==='D'?0:1]]||null;
  return AIM[h.def.id+':'+key]||null;
}
// 狙いを見せる前に「いま撃てるか」を調べる（撃てないときは、すぐ発動を試して理由の表示を出す）
export function ready(h,key){
  if(key[0]==='I'){const p=ITEMS[h.items[+key.slice(1)]]?.p.find(k=>ACTIVE[k]);return !!p&&(h.itemCd[p]||0)<=S.gameT}
  if(key==='D'||key==='F')return h.cds[key]<=0;
  return h.cds[key]<=0&&!(key==='R'&&h.level<6)&&h.mp>=costOf(h,key)&&(!hpCostOf(h,key)||h.hp>hpCostOf(h,key));
}
