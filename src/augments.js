import { pick, S } from './state.js';
import { computeStats } from './combat.js';
import { hasMana } from './util.js';
import { openAug } from './ui.js';

/* ---------- オーグメント ---------- */
const AUGS=[
{id:'blade',tier:'silver',name:'鋭き刃',desc:'攻撃力 +18%',apply:h=>h.mods.adPct+=.18},
{id:'font',tier:'silver',name:'魔力の泉',desc:'魔力 +18%',need:h=>h.def.dmgType==='magic',apply:h=>h.mods.apPct+=.18},
{id:'ward',tier:'silver',name:'抗魔の衣',desc:'魔法防御 +30',apply:h=>h.mods.mr+=30},
{id:'steady',tier:'silver',name:'不動心',desc:'行動妨害耐性 +30%（スタンやスロウが短くなる）',apply:h=>h.mods.tenacity+=.3},
{id:'hawk',tier:'silver',name:'鷹の目',desc:'クリティカル率 +20%（通常攻撃が1.75倍）',apply:h=>h.mods.crit+=.2},
{id:'clear',tier:'silver',name:'澄んだ泉',desc:'最大マナ +300、マナの自動回復 +100%',need:hasMana,apply:h=>{h.mods.mp+=300;h.mods.mpRegenPct+=1}},
{id:'thrift',tier:'silver',name:'倹約詠唱',desc:'スキルのマナ消費 −50%',need:hasMana,apply:h=>h.mods.costMul*=.5},
{id:'sturdy',tier:'silver',name:'頑健',desc:'最大体力 +22%',apply:h=>h.mods.hpPct+=.22},
{id:'swift',tier:'silver',name:'疾走',desc:'移動速度 +40',apply:h=>h.mods.ms+=40},
{id:'flurry',tier:'silver',name:'連撃',desc:'攻撃速度 +35%',apply:h=>h.mods.as+=.35},
{id:'haste',tier:'silver',name:'詠唱短縮',desc:'スキルヘイスト +30',apply:h=>h.mods.haste+=30},
{id:'vamp',tier:'silver',name:'吸血の紋',desc:'ライフスティール 12%、オムニヴァンプ（すべてのダメージで回復）6%',apply:h=>{h.mods.ls+=.12;h.mods.omni+=.06}},
{id:'iron',tier:'silver',name:'鉄の皮膚',desc:'物理防御 +30',apply:h=>h.mods.armor+=30},
{id:'double',tier:'gold',name:'二重詠唱',desc:'Qを使うと0.3秒後に、もう一度同じ場所へ自動で発動。',apply:h=>h.flags.double=1},
{id:'exec',tier:'gold',name:'処刑人',desc:'体力30%未満の敵へのダメージ +25%。',apply:h=>h.flags.exec=1},
{id:'frost',tier:'gold',name:'凍てつく術',desc:'スキルが命中した敵を1.5秒間30%スロウ。',apply:h=>h.flags.frost=1},
{id:'chain',tier:'gold',name:'連鎖爆発',desc:'倒した敵が爆発し、周囲に 80＋攻撃力60%＋魔力40% のダメージ。',apply:h=>h.flags.chain=1},
{id:'thunder',tier:'gold',name:'雷鳴',desc:'通常攻撃4回ごとに近くの敵3体へ連鎖雷（50＋攻撃力40%＋魔力30%）。',apply:h=>h.flags.thunder=1},
{id:'spirit',tier:'gold',name:'霊剣',desc:'通常攻撃に対象の最大体力4%の追加ダメージ。',apply:h=>h.flags.spirit=1},
{id:'undying',tier:'gold',name:'不屈',desc:'体力30%未満で最大体力35%のシールド（45秒に1回）。',apply:h=>h.flags.undying=1},
{id:'familiar',tier:'gold',name:'使い魔の契約',desc:'12秒ごとに、そばへ味方ミニオンを2体召喚。',apply:h=>h.flags.familiar=1},
{id:'ultrev',tier:'gold',name:'究極の革命',desc:'Rのクールダウン −50%。',apply:h=>h.mods.rcd*=.5},
{id:'giant',tier:'prism',name:'巨人化',desc:'体が1.5倍。最大体力 +45%、攻撃力と魔力 +15%。',apply:h=>{h.mods.size*=1.5;h.mods.hpPct+=.45;h.mods.adPct+=.15;h.mods.apPct+=.15}},
{id:'orbit',tier:'prism',name:'星の衛星',desc:'3つの星が周りを回り、触れた敵に 25＋攻撃力25%＋魔力20% のダメージ。',apply:h=>h.flags.orbit=1},
{id:'snow',tier:'prism',name:'雪玉砲台',desc:'2.5秒ごとに近くの敵英雄へ自動で雪玉（40＋攻撃力35%＋魔力30%）。',apply:h=>h.flags.snow=1},
{id:'phoenix',tier:'prism',name:'不死鳥の羽',desc:'倒されると体力50%でその場で復活（150秒に1回）。',apply:h=>h.flags.phoenix=1},
{id:'frenzy',tier:'prism',name:'狂乱',desc:'キルかアシストでQ・W・Eのクールダウンが即座に回復。',apply:h=>h.flags.frenzy=1},
{id:'time',tier:'prism',name:'時の加速',desc:'スキルヘイスト +70、移動速度 +25。',apply:h=>{h.mods.haste+=70;h.mods.ms+=25}},
];
export const TIERN={silver:'シルバー',gold:'ゴールド',prism:'プリズム'},TIERC={silver:'#cfd8e8',gold:'#f3d27e',prism:'#e2b8ff'};
export function grantAug(h){if(h.isPlayer){S.pendingAug++;openAug()}else{const c=rollAugs(h,1)[0];if(c)applyAug(h,c)}}
export function rollAugs(h,n){
  const L=h.level,w=L<=3?[.55,.4,.05]:L<=7?[.4,.45,.15]:L<=11?[.2,.5,.3]:[.1,.45,.45];
  const out=[];
  const ok=a=>(!a.need||a.need(h))&&!h.augs.includes(a)&&!out.includes(a); // 英雄に合わないものは出さない
  for(let i=0;i<n;i++){
    const r=Math.random(),tier=r<w[0]?'silver':r<w[0]+w[1]?'gold':'prism';
    let pool=AUGS.filter(a=>a.tier===tier&&ok(a));
    if(!pool.length)pool=AUGS.filter(ok);
    if(pool.length)out.push(pick(pool));
  }
  return out;
}
export function applyAug(h,a){h.augs.push(a);a.apply(h);computeStats(h)}
