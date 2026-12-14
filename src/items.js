import { TUNE } from './state.js';
// アイテム65種のデータと、ボットのおすすめビルド
// stats：ad 攻撃力 / ap 魔力 / as 攻撃速度 / haste ヘイスト / ms 移動速度(固定) / msPct 移動速度(%)
//        critDmg クリティカルダメージ / omni オムニヴァンプ / autoCut 受ける通常攻撃の軽減
// p：固有効果の名前（itemEffects.js などで処理する。同じ効果は重ならない）

export const ITEMS={};
const add=(tier,id,name,cost,stats,from=[],p=[],text='')=>{ITEMS[id]={id,tier,name,cost,stats,from,p:[].concat(p),text}};
const basic=(...a)=>add('basic',...a),mid=(...a)=>add('mid',...a),legend=(...a)=>add('legend',...a),boot=(...a)=>add('boot',...a);

/* 素材 */
basic('dirk','軽い短剣',250,{as:.10});
basic('shard','光の欠片',250,{haste:5});
basic('orb','再生の珠',300,{hpRegenPct:1});
basic('cloth','布の鎧',300,{armor:15});
basic('knife','鉄の短剣',350,{ad:10});
basic('ruby','紅玉',400,{hp:150});
basic('cloak','抗魔の外套',400,{mr:20});
basic('tome','魔石の書',400,{ap:20});
basic('feather','鷹の羽飾り',600,{crit:.15});
basic('rod','爆ぜる杖',850,{ap:45});
basic('pick','鉱夫のつるはし',875,{ad:25});
basic('wand','大仰な魔杖',1200,{ap:65});
basic('greatsword','大剣',1300,{ad:40});
basic('charm','妖精の護符',200,{mpRegenPct:.5});
basic('sapphire','蒼玉',300,{mp:300});
basic('tear','雫の宝石',400,{mp:240},[],'tear','スキルを当てるたびに最大マナが6増える（1秒に1回、上限+360）。');

/* 中級 */
mid('recurve','反り弓',700,{as:.15},['dirk','dirk']);
mid('chain','鎖帷子',800,{armor:40},['cloth']);
mid('lantern','灯りの宝玉',800,{hp:200,haste:10},['ruby']);
mid('executioner','処刑人の短剣',800,{ad:15},['knife'],'woundAuto','通常攻撃が当たった敵の回復量を3秒間40%減らす。');
mid('oblivion','忘却の宝珠',800,{ap:25},['tome'],'woundSkill','スキルが当たった敵の回復量を3秒間40%減らす。');
mid('codex','時の書',850,{ap:25,haste:10},['tome','shard']);
mid('vampdirk','吸血の短剣',900,{ad:15,ls:.07},['knife','orb']);
mid('wisp','風精の宝珠',900,{ap:30,msPct:.04},['tome']);
mid('giantbelt','巨人の帯',900,{hp:350},['ruby']);
mid('warhammer','戦槌',1050,{ad:20,haste:10},['knife','knife']);
mid('deadwood','枯れ枝の宝玉',1100,{ap:25,magicPen:.13},['tome','tome']);
mid('zephyr','疾風の短刀',1200,{as:.15,crit:.15,msPct:.04},['dirk','feather']);
mid('hood','精霊の頭巾',1250,{hp:200,mr:35,hpRegenPct:1},['ruby','cloak']);
mid('piercer','貫きの弓剣',1450,{ad:20,armorPen:.18},['pick','knife']);
mid('chapter','失われた章',1200,{ap:40,mp:300,haste:10},['tome','sapphire']);
mid('catalyst','永久の触媒',1300,{hp:300,mp:375},['ruby','tear']);
mid('frostbuckler','霜の小盾',900,{armor:25,mp:300,haste:10},['cloth','sapphire']);

/* 伝説 */
legend('royal','王家の宝剣',3500,{ad:75,crit:.25,critDmg:.3},['greatsword','zephyr','knife']);
legend('bloodlord','吸命の大剣',3400,{ad:80,ls:.15},['vampdirk','greatsword','knife'],'overheal','満タンを超えて吸収した分は、最大350のシールドになる。');
legend('trinity','三連の剣',3333,{ad:36,as:.3,hp:333,haste:15},['warhammer','recurve','giantbelt'],'spellblade','スキルを使った後の次の通常攻撃に、攻撃力の200%の追加ダメージ。');
legend('feast','血宴の斧',3300,{ad:65,haste:15,ls:.12},['vampdirk','warhammer','recurve'],'cleave','通常攻撃が周りの敵にも当たる（60%のダメージ）。');
legend('breaker','鎧砕き',3300,{ad:35,armorPen:.35,crit:.25},['piercer','zephyr']);
legend('stormbow','嵐の弓',3200,{ad:50,as:.25,crit:.25},['zephyr','pick','feather'],'storm','5回目の通常攻撃で、近くの敵5体に連鎖する雷（40＋攻撃力30%の魔法ダメージ）。');
legend('angel','守護天使の首飾り',3200,{ad:55,armor:45},['chain','greatsword','knife'],'angel','倒されると4秒後に、その場で体力40%で復活する（CD 300秒）。');
legend('cutblade','断血の剣',3100,{ad:35,armorPen:.3,crit:.25},['executioner','piercer'],'woundAuto','通常攻撃が当たった敵の回復量（ライフスティール・オムニヴァンプ・スキルの回復を含む）を3秒間40%減らす。');
legend('sealstaff','封癒の杖',2400,{ap:75,haste:15},['oblivion','rod'],'woundSkill','スキルが当たった敵の回復量（ライフスティール・オムニヴァンプ・スキルの回復を含む）を3秒間40%減らす。');
legend('twinblade','舞踏の双刃',2650,{as:.65,crit:.25,msPct:.10},['zephyr','recurve']);
legend('sagehat','賢者の大帽子',3500,{ap:130,apPct:.3},['codex','wand','rod'],[],'魔力の合計が30%増える。');
legend('voidstaff','虚空の杖',3000,{ap:95,magicPen:.4},['deadwood','rod','tome']);
legend('hellbook','業火の魔導書',3000,{ap:70,hp:300,haste:20},['codex','giantbelt','tome'],'burnbook','スキルが当たった敵を3秒間燃やす（毎秒、最大体力の1%）。');
legend('hourglass','時の砂時計',3250,{ap:80,armor:45},['chain','rod','rod'],'stasis','使用：2.5秒間、無敵になるが動けない（CD 120秒）。');
legend('gunblade','血吸いの銃刃',3000,{ad:40,ap:80,omni:.10},['vampdirk','rod','tome']);
legend('thornmail','茨の鎧',2700,{hp:350,armor:70},['chain','giantbelt','cloth'],'thorns','通常攻撃を受けると反撃（10＋物理防御15%の魔法ダメージ）し、相手の回復量を40%減らす。');
legend('bulwark','不動の盾',2700,{hp:350,armor:75},['giantbelt','chain','cloth'],'bulwark','受ける通常攻撃のダメージ −12%、クリティカルの上乗せ分 −30%。');
legend('spiritcloak','精霊の外套',2900,{hp:400,mr:60,healPower:.25},['hood','lantern'],[],'受ける回復とシールドが25%増える。');
legend('sunmail','日輪の鎧',2800,{hp:450,armor:40},['giantbelt','lantern','cloth'],'sunfire','周り（280）の敵に毎秒 15＋最大体力1.2% の魔法ダメージ。');
legend('censer','祝福の香炉',2300,{ap:45,haste:15},['wisp','tome','tome'],'censer','味方を回復かシールドすると、その味方の攻撃速度+20%・通常攻撃のダメージ+10%（6秒）。');
legend('locket','誓いのロケット',2500,{hp:200,armor:30,mr:30},['lantern','chain','cloak'],'locket','使用：周り（500）の味方英雄に 150＋15×レベル のシールド（CD 90秒）。');
legend('starstaff','星読みの杖',3000,{ap:70,mp:600,haste:25},['chapter','rod','tear'],['tear','awe'],'最大マナの1%を魔力に足す。スキルを当てると最大マナが増える。');
legend('manablade','魔力の剣',2900,{ad:35,mp:500,haste:15},['warhammer','pick','tear'],['tear','muramana'],'最大マナの2.5%を攻撃力に足す。スキルを当てると最大マナが増える。');
legend('eternal','悠久の杖',2600,{hp:400,ap:50,mp:400},['catalyst','tome'],'eternity','30秒ごとに体力+10・マナ+10・魔力+3（20回まで）。');
legend('frostheart','氷晶の心臓',2500,{armor:75,mp:400,haste:20},['frostbuckler','chain'],'frostheart','周り（350）の敵の攻撃速度 −20%。');

/* 靴（1足まで） */
boot('boots','旅人の靴',300,{ms:25});
boot('sageboots','叡智の靴',900,{haste:10,ms:45},['boots','shard']);
boot('swiftboots','疾風の靴',1000,{ms:55},['boots','dirk']);
boot('mageboots','魔導師の靴',1100,{magicPenFlat:12,ms:45},['boots','tome']);
boot('berserkboots','狂戦士の靴',1100,{as:.3,ms:45},['boots','knife']);
boot('ironboots','鉄底の靴',1200,{armor:25,ms:45,autoCut:.12},['boots','ruby'],[],'受ける通常攻撃のダメージを12%軽減。');
boot('steadyboots','不屈の靴',1250,{mr:20,ms:45,tenacity:.3},['boots','cloak']);

// 合成費用 ＝ 値段 − 材料の値段の合計（素材は0）
export const feeOf=it=>it.from.length?it.cost-it.from.reduce((sum,c)=>sum+ITEMS[c].cost,0):0;

export const TIER_NAME={basic:'素材',mid:'中級',legend:'伝説',boot:'靴'};
export const TIER_COLOR={basic:'#8fa0c4',mid:'#6fc6a0',legend:'#e9c46a',boot:'#9fc0ff'};
export const ACTIVE={stasis:{cd:120},locket:{cd:90}};

const STAT={ad:['攻撃力'],ap:['魔力'],hp:['体力'],mp:['マナ'],armor:['物理防御'],mr:['魔法防御'],haste:['スキルヘイスト'],ms:['移動速度'],
  as:['攻撃速度',1],msPct:['移動速度',1],crit:['クリティカル率',1],critDmg:['クリティカルダメージ',1],ls:['ライフスティール',1],omni:['オムニヴァンプ',1],
  armorPen:['物理防御貫通',1],magicPen:['魔法防御貫通',1],magicPenFlat:['魔法防御貫通'],tenacity:['行動妨害耐性',1],
  hpRegenPct:['体力の自動回復',1],mpRegenPct:['マナの自動回復',1]};
export function statText(it){
  return Object.entries(it.stats).filter(([k])=>STAT[k]).map(([k,v])=>`${STAT[k][0]} +${STAT[k][1]?Math.round(v*100)+'%':k==='ms'?Math.round(v*TUNE.moveScale):v}`).join('、');
}
export const itemDesc=it=>[statText(it),it.text].filter(Boolean).join('。');

// 英雄ごとのおすすめ（ボットはこの順に買う）。靴＋伝説5個
export const BUILDS={
  lumina:['mageboots','starstaff','sagehat','voidstaff','hourglass','hellbook'],
  sera:['berserkboots','stormbow','royal','breaker','bloodlord','twinblade'],
  gard:['ironboots','sunmail','thornmail','spiritcloak','bulwark','locket'],
  crow:['sageboots','trinity','breaker','feast','royal','angel'],
  mikoto:['sageboots','censer','starstaff','locket','voidstaff','hourglass'],
  borg:['ironboots','trinity','feast','spiritcloak','thornmail','angel'],
  veno:['mageboots','hellbook','eternal','sagehat','voidstaff','hourglass'],
  donga:['ironboots','sunmail','thornmail','spiritcloak','bulwark','angel'],
  cannon:['berserkboots','stormbow','royal','breaker','bloodlord','twinblade'],
  nejimaki:['mageboots','starstaff','sagehat','voidstaff','hourglass','hellbook'],
  vincent:['sageboots','censer','locket','spiritcloak','starstaff','hourglass'],
  rindou:['steadyboots','trinity','feast','spiritcloak','angel','bulwark'],
  garou:['swiftboots','trinity','breaker','feast','royal','angel'],
  stella:['mageboots','starstaff','sagehat','voidstaff','hourglass','hellbook'],
  block:['ironboots','sunmail','thornmail','spiritcloak','bulwark','locket'],
  ciel:['sageboots','censer','starstaff','locket','voidstaff','hourglass'],
  zephyr:['berserkboots','stormbow','royal','breaker','bloodlord','twinblade'],
  momiji:['mageboots','starstaff','sagehat','voidstaff','hourglass','hellbook'],
  claus:['ironboots','trinity','feast','spiritcloak','thornmail','angel'],
  millefi:['mageboots','starstaff','sagehat','voidstaff','hourglass','hellbook'],
  marielle:['sageboots','censer','locket','spiritcloak','hourglass','starstaff'],
  volt:['mageboots','starstaff','sagehat','voidstaff','hourglass','hellbook'],
  kagerou:['sageboots','trinity','breaker','feast','royal','angel'],
  elvira:['steadyboots','trinity','feast','spiritcloak','angel','bulwark'],
};
