import { S, TUNE } from './state.js';
import { computeStats } from './combat.js';
import { hasMana } from './util.js';
import { openAug } from './ui.js';

/* ---------- オーグメント ---------- */
const AUGS=[
{id:'greed',tier:'silver',tags:['ゴールド'],name:'小銭拾い',desc:'ラストヒットでもらえるゴールド +50%。',apply:h=>h.flags.lh=1},
{id:'snowcraft',tier:'silver',tags:['雪玉'],name:'雪玉職人',desc:'雪玉のクールダウン −50%、雪玉のダメージ2倍（雪玉を持っているときだけ出る）。',need:h=>h.spells.includes('snowball'),apply:h=>h.flags.snowCraft=1},
{id:'blade',tier:'silver',tags:['攻撃力'],name:'鋭き刃',desc:'攻撃力 +18%',apply:h=>h.mods.adPct+=.18},
{id:'font',tier:'silver',tags:['魔力'],name:'魔力の泉',desc:'魔力 +18%',need:h=>h.def.dmgType==='magic',apply:h=>h.mods.apPct+=.18},
{id:'ward',tier:'silver',tags:['耐久'],name:'抗魔の衣',desc:'魔法防御 +30',apply:h=>h.mods.mr+=30},
{id:'steady',tier:'silver',tags:['耐久'],name:'不動心',desc:'行動妨害耐性 +30%（スタンやスロウが短くなる）',apply:h=>h.mods.tenacity+=.3},
{id:'hawk',tier:'silver',tags:['通常攻撃'],name:'鷹の目',desc:'クリティカル率 +20%（通常攻撃が1.75倍）',apply:h=>h.mods.crit+=.2},
{id:'clear',tier:'silver',tags:['マナ'],name:'澄んだ泉',desc:'最大マナ +300、マナの自動回復 +100%',need:hasMana,apply:h=>{h.mods.mp+=300;h.mods.mpRegenPct+=1}},
{id:'thrift',tier:'silver',tags:['マナ'],name:'倹約詠唱',desc:'スキルのマナ消費 −50%',need:hasMana,apply:h=>h.mods.costMul*=.5},
{id:'sturdy',tier:'silver',tags:['耐久'],name:'頑健',desc:'最大体力 +22%',apply:h=>h.mods.hpPct+=.22},
{id:'swift',tier:'silver',tags:['機動'],name:'疾走',desc:`移動速度 +${Math.round(40*TUNE.moveScale)}`,apply:h=>h.mods.ms+=40},
{id:'flurry',tier:'silver',tags:['通常攻撃'],name:'連撃',desc:'攻撃速度 +35%',apply:h=>h.mods.as+=.35},
{id:'haste',tier:'silver',tags:['スキル回転'],name:'詠唱短縮',desc:'スキルヘイスト +30',apply:h=>h.mods.haste+=30},
{id:'vamp',tier:'silver',tags:['回復'],name:'吸血の紋',desc:'ライフスティール 12%、オムニヴァンプ（すべてのダメージで回復）6%',apply:h=>{h.mods.ls+=.12;h.mods.omni+=.06}},
{id:'iron',tier:'silver',tags:['耐久'],name:'鉄の皮膚',desc:'物理防御 +30',apply:h=>h.mods.armor+=30},
{id:'slayer',tier:'gold',tags:['ダメージ'],name:'巨人殺し',desc:'自分より最大体力が多い敵へのダメージが、差に応じて最大 +20%。',apply:h=>h.flags.slayer=1},
{id:'shock',tier:'gold',tags:['行動妨害'],name:'衝撃波',desc:'スキルが当たった敵を少し押し返す（同じ敵には4秒に1回）。',apply:h=>h.flags.shock=1},
{id:'wildfire',tier:'gold',tags:['継続ダメージ'],name:'燃え広がる炎',desc:'スキルが当たった敵を3秒間燃やす（毎秒、最大体力の0.8%）。',apply:h=>h.flags.burnaug=1},
{id:'gale',tier:'gold',tags:['機動'],name:'疾風突き',desc:'ダッシュか瞬歩の後、次の通常攻撃に攻撃力100%の追加ダメージ。2秒間、移動速度 +20%。',apply:h=>h.flags.dashStrike=1},
{id:'hunter',tier:'gold',tags:['ゴールド'],name:'賞金稼ぎ',desc:'キルかアシストのたびに、追加で150ゴールド。',apply:h=>h.flags.bounty=1},
{id:'centurion',tier:'gold',tags:['クエスト'],name:'百人斬り',desc:'ミニオンを100体倒すと、攻撃力 +40 と魔力 +60 を得る（進み具合はHUDに出る）。',apply:h=>{h.flags.quest=1;h.augT.questBase=h.cs;h.augT.questDone=0}},
{id:'convert',tier:'gold',tags:['変換'],name:'鋼の変換',desc:'物理防御と魔法防御の合計の25%を、攻撃力と魔力の両方に足す。',apply:h=>h.flags.convert=1},
{id:'double',tier:'gold',tags:['スキル'],name:'二重詠唱',desc:'Qを使うと0.3秒後に、もう一度同じ場所へ自動で発動。',apply:h=>h.flags.double=1},
{id:'exec',tier:'gold',tags:['ダメージ'],name:'処刑人',desc:'体力30%未満の敵へのダメージ +25%。',apply:h=>h.flags.exec=1},
{id:'frost',tier:'gold',tags:['行動妨害'],name:'凍てつく術',desc:'スキルが命中した敵を1.5秒間30%スロウ。',apply:h=>h.flags.frost=1},
{id:'chain',tier:'gold',tags:['範囲'],name:'連鎖爆発',desc:'倒した敵が爆発し、周囲に 80＋攻撃力60%＋魔力40% のダメージ。',apply:h=>h.flags.chain=1},
{id:'thunder',tier:'gold',tags:['通常攻撃'],name:'雷鳴',desc:'通常攻撃4回ごとに近くの敵3体へ連鎖雷（50＋攻撃力40%＋魔力30%）。',apply:h=>h.flags.thunder=1},
{id:'spirit',tier:'gold',tags:['通常攻撃'],name:'霊剣',desc:'通常攻撃に対象の最大体力4%の追加ダメージ。',apply:h=>h.flags.spirit=1},
{id:'undying',tier:'gold',tags:['耐久'],name:'不屈',desc:'体力30%未満で最大体力35%のシールド（45秒に1回）。',apply:h=>h.flags.undying=1},
{id:'familiar',tier:'gold',tags:['召喚'],name:'使い魔の契約',desc:'12秒ごとに、そばへ味方ミニオンを2体召喚。',apply:h=>h.flags.familiar=1},
{id:'ultrev',tier:'gold',tags:['スキル回転'],name:'究極の革命',desc:'Rのクールダウン −50%。',apply:h=>h.mods.rcd*=.5},
{id:'giant',tier:'prism',tags:['耐久'],name:'巨人化',desc:'体が1.5倍。最大体力 +45%、攻撃力と魔力 +15%。',apply:h=>{h.mods.size*=1.5;h.mods.hpPct+=.45;h.mods.adPct+=.15;h.mods.apPct+=.15}},
{id:'orbit',tier:'prism',tags:['範囲'],name:'星の衛星',desc:'3つの星が周りを回り、触れた敵に 25＋攻撃力25%＋魔力20% のダメージ。',apply:h=>h.flags.orbit=1},
{id:'snow',tier:'prism',tags:['雪玉'],name:'雪玉砲台',desc:'2.5秒ごとに近くの敵英雄へ自動で雪玉（40＋攻撃力35%＋魔力30%）。',apply:h=>h.flags.snow=1},
{id:'phoenix',tier:'prism',tags:['耐久'],name:'不死鳥の羽',desc:'倒されると体力50%でその場で復活（150秒に1回）。',apply:h=>h.flags.phoenix=1},
{id:'frenzy',tier:'prism',tags:['スキル回転'],name:'狂乱',desc:'キルかアシストでQ・W・Eのクールダウンが即座に回復。',apply:h=>h.flags.frenzy=1},
{id:'corridor',tier:'prism',tags:['スキル回転'],name:'無限回廊',desc:'スキルを使うたびに、ほかのスキル（Rを含む）のクールダウンが1秒縮む。',apply:h=>h.flags.corridor=1},
{id:'stormsurge',tier:'prism',tags:['魔力'],name:'魔力の嵐',desc:'スキルを3回当てるごとに、自分の周りに魔力60%の衝撃波。',apply:h=>h.flags.storm=1},
{id:'blades',tier:'prism',tags:['通常攻撃'],name:'千の刃',desc:'通常攻撃が2連続で出る（2回目は50%のダメージ）。',apply:h=>h.flags.blades=1},
{id:'vampking',tier:'prism',tags:['回復'],name:'吸血鬼の王',desc:'オムニヴァンプ 20%。満タンを超えて回復した分は、最大400までのシールドになる。',apply:h=>{h.mods.omni+=.2;h.flags.vampking=1}},
{id:'shadow',tier:'prism',tags:['召喚'],name:'影の分身',desc:'10秒ごとに自分の分身が現れ、次に使ったスキルを真似して撃つ（ダメージと回復は40%。ダッシュなど自分を動かす動きは真似しない）。',apply:h=>h.flags.shadow=1},
{id:'goldaura',tier:'prism',tags:['ゴールド'],name:'黄金の加護',desc:'持っているゴールド100ごとに、攻撃力 +1 と魔力 +2（上限：攻撃力+40、魔力+80）。',apply:h=>h.flags.goldblessing=1},
{id:'thunder2',tier:'prism',tags:['アップグレード'],up:'thunder',name:'雷鳴・改',desc:'雷鳴が連鎖5体になり、ダメージ2倍（雷鳴を持っているときだけ出る）。',apply:h=>h.flags.thunder2=1},
{id:'undying2',tier:'prism',tags:['アップグレード'],up:'undying',name:'不屈・極',desc:'不屈のクールダウンが20秒になり、シールド中は行動妨害を受けない（不屈を持っているときだけ出る）。',apply:h=>h.flags.undying2=1},
{id:'time',tier:'prism',tags:['スキル回転'],name:'時の加速',desc:`スキルヘイスト +70、移動速度 +${Math.round(25*TUNE.moveScale)}。`,apply:h=>{h.mods.haste+=70;h.mods.ms+=25}},
];
export const TIERN={silver:'シルバー',gold:'ゴールド',prism:'プリズム'},TIERC={silver:'#cfd8e8',gold:'#f3d27e',prism:'#e2b8ff'};
export {AUGS};

// 英雄の役割に合うタグ（少し出やすくなる）
export const ROLE_TAGS={
  マークスマン:['通常攻撃','攻撃力'],
  メイジ:['スキル回転','魔力','マナ'],
  サポート:['回復','スキル回転','魔力','マナ'],
  アサシン:['攻撃力','機動','ダメージ'],
  ファイター:['耐久','攻撃力','ダメージ'],
  タンク:['耐久','行動妨害','範囲'],
};
// 英雄に合わないものは出さない：「魔力」は魔力のスキルを持つ英雄だけ、「マナ」はマナの英雄だけ、
// 「アップグレード」は元のオーグメント（up）を持っているときだけ
function fits(a,h){
  if(a.tags.includes('魔力')&&h.def.dmgType!=='magic')return false;
  if(a.tags.includes('マナ')&&!hasMana(h))return false;
  if(a.up&&!h.augs.some(b=>b.id===a.up))return false;
  return !a.need||a.need(h);
}
// 出やすさ：役割に合うタグ1つにつき +1、アップグレードは3倍
function weightOf(a,h){
  const pref=ROLE_TAGS[h.def.role]||[];
  let w=1+a.tags.filter(t=>pref.includes(t)).length;
  if(a.up)w*=3;
  return w;
}
function weightedPick(pool,h){
  let r=Math.random()*pool.reduce((s,a)=>s+weightOf(a,h),0);
  for(const a of pool){r-=weightOf(a,h);if(r<=0)return a}
  return pool[pool.length-1];
}
export function rollAugs(h,n){
  const L=h.level,w=L<=3?[.55,.4,.05]:L<=7?[.4,.45,.15]:L<=11?[.2,.5,.3]:[.1,.45,.45];
  const out=[];
  const ok=a=>fits(a,h)&&!h.augs.includes(a)&&!out.includes(a);
  for(let i=0;i<n;i++){
    const r=Math.random(),tier=r<w[0]?'silver':r<w[0]+w[1]?'gold':'prism';
    let pool=AUGS.filter(a=>a.tier===tier&&ok(a));
    if(!pool.length)pool=AUGS.filter(ok);
    if(pool.length)out.push(weightedPick(pool,h));
  }
  return out;
}
// ボットも同じルールで3択を引き、自分の役割に合うタグ（と上位のティア、アップグレード）を優先して選ぶ
export function botPickAug(h,choices){
  const pref=ROLE_TAGS[h.def.role]||[],tier={silver:0,gold:.6,prism:1.2};
  let best=null,bs=-1;
  for(const a of choices){const sc=tier[a.tier]+a.tags.filter(t=>pref.includes(t)).length*1.5+(a.up?2:0)+Math.random()*.8;if(sc>bs){bs=sc;best=a}}
  return best;
}
export function grantAug(h){if(h.isPlayer){S.pendingAug++;openAug()}else{const c=botPickAug(h,rollAugs(h,3));if(c)applyAug(h,c)}}
export function applyAug(h,a){h.augs.push(a);a.apply(h);computeStats(h)}
