// 全オーグメントの確認（`npm run test:augments`、英雄のidや、オーグメントのidで絞れる：node scripts/augments.js gale）
// 1) 1つずつ英雄に付けて、能力値か効果が変わること、そのまま90秒の試合を回してエラーが出ないこと
// 2) 新しく足した効果は、決まった場面を作って、説明どおりに動くこと
// 先に `npm run build` で dist/index.html を作っておく
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'url';

const file = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const only = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e.stack || e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(pathToFileURL(file).href);
await page.click('#go'); await page.click('.card >> nth=0');

const out = await page.evaluate(async only => {
  const g = __game, C = g.combat, S = g.S, res = [];
  const note = (id, name, ok, msg) => res.push({ id, name, ok, msg });
  const near = (a, b, tol = .03) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * tol);
  const heroDef = pred => g.HEROES.find(pred);
  const start = (def, spells) => {
    g.randomizePick(); g.startGame(); g.chooseAug(0); g.player.isPlayer = false;
    const p = g.player; p.def = def; if (spells) p.spells = spells;
    p.augs.length = 0; p.flags = {}; p.augT = {}; p.auras = []; for (const k in p.mods) p.mods[k] = (k === 'costMul' || k === 'size' || k === 'rcd') ? 1 : 0;
    p.items = []; p.cds.D = p.cds.F = 1e9; /* サブスペル（雪玉の200ダメージなど）が勝手に出ないように */ p.level = 18; C.computeStats(p, true); p.hp = p.maxHp; p.mp = p.maxMp;
    return p;
  };
  const snap = h => JSON.stringify([h.s, h.armor, h.mr, h.maxHp, h.maxMp, Object.keys(h.flags), h.mods]);

  // 1) 全種：付けると変わる／試合を回してもエラーが出ない
  for (const a of g.AUGS.filter(a => !only || a.id === only)) {
    const def = a.tags.includes('魔力') ? heroDef(d => d.dmgType === 'magic' && d.mp > 0) : a.tags.includes('マナ') ? heroDef(d => d.mp > 0) : heroDef(d => d.id === 'garou');
    const p = start(def, a.id === 'snowcraft' ? ['snowball', 'flash'] : null);
    if (a.up) g.applyAug(p, g.AUGS.find(b => b.id === a.up));
    const before = snap(p);
    if (!(!a.need || a.need(p))) { note(a.id, a.name, false, '付けたい英雄で need が通らない'); continue }
    g.applyAug(p, a);
    note(a.id, a.name, snap(p) !== before, '付けても能力値・効果の記録が変わらない');
    for (let i = 0; i < 90 * 60 && !g.state.over; i++) g.update(1 / 60);
  }

  // 2) 新しい効果の確認
  const dummy = () => g.HER.find(h => h.team === 1);
  const setup = (def, aug, spells) => {
    const p = start(def, spells);
    for (const h of g.HER) if (h !== p) { h.stunT = 1e9; h.aiT = 1e9 }
    for (const u of g.units) if (u.kind === 'minion' || u.kind === 'tower') u.dead = true; // 邪魔が入らないように
    S.timers.length = 0; S.nextWave = 1e9;
    const e = dummy(); e.def = { ...heroDef(d => d.id === 'gard'), hp: 1e5, hpg: 0 }; e.level = 18; /* 的の体力は、再計算されても減らないように定義ごと大きくする */ C.computeStats(e, true); // 相手は毎回同じ英雄にする
    e.x = p.x + 200; e.y = p.y; e.armor = e.mr = 0; e.maxHp = e.hp = 1e5; e.shield = 0; e.dead = false; e.respawnT = 0;
    if (aug) g.applyAug(p, g.AUGS.find(b => b.id === aug));
    p.x = 2300; p.y = 400; e.x = 2500; e.y = 400; p.mods.armor = 0;
    return { p, e };
  };
  const who = e => Object.keys(e.dmgBy).map(id => { const u = g.units.find(u => u.id === +id); return u ? u.kind + ':' + (u.def?.id || '') : id }).join(','); // 敵に当てた相手（原因調べ用）
  const should = id => !only || only === id;
  const gar = heroDef(d => d.id === 'garou'), mage = heroDef(d => d.id === 'lumina');
  if (should('greed')) { // ラストヒット +50%
    for (const [aug, want] of [[null, 20], ['greed', 30]]) {
      const { p } = setup(gar, aug); const g0 = p.gold;
      g.economy.minionGold({ type: 'melee', team: 1, x: p.x, y: p.y, familiar: false }, p);
      note('greed', '小銭拾い', near(p.gold - g0, want), `ラストヒットの金額 ${p.gold - g0}（期待 ${want}）${aug ? '' : '（付けない場合）'}`);
    }
  }
  if (should('snowcraft')) { // 雪玉：CD半分、ダメージ2倍
    const { p, e } = setup(mage, 'snowcraft', ['snowball', 'flash']);
    p.cds.D = 0; C.castAbility(p, 'D', e.x, e.y);
    const pr = S.projs.at(-1);
    note('snowcraft', '雪玉職人', near(p.cds.D, 20) && pr && near(pr.o.dmg, (20 + 10 * p.level) * 2), `CD ${p.cds.D}（期待 20）、ダメージ ${pr?.o.dmg}（期待 ${(20 + 10 * p.level) * 2}）`);
  }
  if (should('slayer')) { // 自分より体力が2倍の敵に +20%
    const { p, e } = setup(gar, 'slayer'); e.def = { ...e.def, hp: p.maxHp * 2 }; C.computeStats(e, true); e.hp = e.maxHp;
    const h0 = e.hp; C.dealDamage(p, e, 100, 'skill', 'true');
    note('slayer', '巨人殺し', near(h0 - e.hp, 120), `ダメージ ${(h0 - e.hp).toFixed(1)}（期待 120）`);
    const q = setup(gar, null); q.e.def = { ...q.e.def, hp: q.p.maxHp * 2 }; C.computeStats(q.e, true); q.e.hp = q.e.maxHp; const h1 = q.e.hp; C.dealDamage(q.p, q.e, 100, 'skill', 'true');
    note('slayer', '巨人殺し（付けない場合）', near(h1 - q.e.hp, 100), `ダメージ ${(h1 - q.e.hp).toFixed(1)}（期待 100）`);
  }
  if (should('shock')) { // 押し返し（4秒に1回）
    const { p, e } = setup(gar, 'shock'); const x0 = e.x;
    C.dealDamage(p, e, 10, 'skill', 'true'); for (let i = 0; i < 30; i++) g.update(1 / 60);
    const moved = e.x - x0; const x1 = e.x;
    C.dealDamage(p, e, 10, 'skill', 'true'); for (let i = 0; i < 30; i++) g.update(1 / 60);
    note('shock', '衝撃波', moved > 60 && Math.abs(e.x - x1) < 5, `1回目 ${moved.toFixed(0)} 押し返し、すぐの2回目 ${(e.x - x1).toFixed(0)}（期待：1回目だけ）`);
  }
  if (should('wildfire')) { // 3秒間、毎秒 最大体力の0.8%
    const { p, e } = setup(gar, 'wildfire');
    C.dealDamage(p, e, 1, 'skill', 'true'); p.stunT = 1e9; const h0 = e.hp; // 自分は動けなくして、炎のダメージだけを測る
    for (let i = 0; i < 4 * 60; i++) g.update(1 / 60);
    note('wildfire', '燃え広がる炎', near(h0 - e.hp, e.maxHp * .024, .15), `燃焼で ${(h0 - e.hp).toFixed(0)}（期待 ${(e.maxHp * .024).toFixed(0)}＝3秒×0.8%）`);
  }
  if (should('gale')) { // ダッシュの後：追加ダメージ（1回だけ）と移動速度
    const { p, e } = setup(gar, 'gale');
    C.dash(p, p.x + 150, p.y, { speed: 1500, dist: 150 }); for (let i = 0; i < 30; i++) g.update(1 / 60);
    const ok1 = p.strike > S.gameT, ms = g.combat.effMS ? 0 : 0;
    note('gale', '疾風突き', ok1 && p.buffs.some(b => b.m.ms === .2), `ダッシュ後の強化 ${ok1}、移動速度の強化 ${p.buffs.some(b => b.m.ms === .2)}`);
    const h0 = e.hp; p.target = e; p.atkCd = 0; e.x = p.x + 100; e.y = p.y;
    for (let i = 0; i < 60 && p.strike > 0; i++) g.update(1 / 60);
    note('gale', '疾風突き（追加ダメージ）', p.strike === 0 && h0 - e.hp > p.s.ad, `最初の通常攻撃で ${(h0 - e.hp).toFixed(0)}（攻撃力 ${p.s.ad.toFixed(0)} より大きい）`);
  }
  if (should('hunter')) { // キルで +150
    for (const aug of [null, 'hunter']) {
      const { p, e } = setup(gar, aug); const g0 = p.gold;
      C.dealDamage(p, e, 1e9, 'skill', 'true');
      note('hunter', '賞金稼ぎ' + (aug ? '' : '（付けない場合）'), near(p.gold - g0, aug ? 450 : 300, .02), `キルのゴールド ${(p.gold - g0).toFixed(0)}（期待 ${aug ? 450 : 300}）`);
    }
  }
  if (should('centurion')) { // 100体で 攻撃力+40・魔力+60
    const { p } = setup(gar, 'centurion'); const ad0 = p.s.ad, ap0 = p.s.ap;
    p.cs += 99; g.update(1 / 60); const a1 = p.s.ad;
    p.cs += 1; g.update(1 / 60);
    note('centurion', '百人斬り', near(a1, ad0, .001) && near(p.s.ad - ad0, 40, .05) && near(p.s.ap - ap0, 60, .05), `99体 ${a1.toFixed(1)}→100体 攻撃力 +${(p.s.ad - ad0).toFixed(1)}・魔力 +${(p.s.ap - ap0).toFixed(1)}`);
  }
  if (should('convert')) { // 防御の合計の25%
    const { p } = setup(gar, null); const ad0 = p.s.ad, ap0 = p.s.ap; const def0 = p.armor + p.mr;
    g.applyAug(p, g.AUGS.find(b => b.id === 'convert'));
    note('convert', '鋼の変換', near(p.s.ad - ad0, def0 * .25, .02) && near(p.s.ap - ap0, def0 * .25, .02), `攻撃力 +${(p.s.ad - ad0).toFixed(1)}・魔力 +${(p.s.ap - ap0).toFixed(1)}（期待 ${(def0 * .25).toFixed(1)}）`);
  }

  const run = n => { for (let i = 0; i < n; i++) g.update(1 / 60) };
  const noAuto = p => { p.atkCd = 1e9 }; // 通常攻撃を止める
  const noSkills = (p, ...keep) => { for (const k of ['Q', 'W', 'E', 'R']) if (!keep.includes(k)) p.cds[k] = 1e9 }; // ボットが勝手に撃たないように、スキルを止める
  if (should('corridor')) { // 無限回廊：ほかのスキルが1秒縮む
    const { p, e } = setup(mage, 'corridor'); noAuto(p); p.cds.W = 10; p.cds.E = 10; p.cds.R = 10; p.mp = p.maxMp;
    C.castAbility(p, 'Q', e.x, e.y);
    note('corridor', '無限回廊', near(p.cds.W, 9, .001) && near(p.cds.R, 9, .001) && p.cds.E < 9.01, `W ${p.cds.W.toFixed(2)}・E ${p.cds.E.toFixed(2)}・R ${p.cds.R.toFixed(2)}（期待 9）`);
  }
  if (should('stormsurge')) { // 魔力の嵐：3回目で衝撃波（魔力60%）
    const { p, e } = setup(mage, 'stormsurge'); noAuto(p); noSkills(p); const ap = p.s.ap;
    const hits = [];
    for (let i = 0; i < 3; i++) { const h0 = e.hp; C.dealDamage(p, e, 1, 'skill', 'true'); run(6); hits.push(h0 - e.hp) }
    note('stormsurge', '魔力の嵐', hits[0] < 2 && hits[1] < 2 && near(hits[2], 1 + .6 * ap, .03), `1〜3回目の被ダメージ ${hits.map(v => v.toFixed(0))}（3回目は 1＋魔力60%＝${(1 + .6 * ap).toFixed(0)}）`);
  }
  if (should('blades')) { // 千の刃：通常攻撃が1.5倍になる
    const { p, e } = setup(gar, 'blades'); noSkills(p); p.target = e; e.x = p.x + 100; e.y = p.y; p.atkCd = 0;
    let first = 0, total = 0, t = 0; const log = [];
    for (let i = 0; i < 90; i++) { const h0 = e.hp; g.update(1 / 60); const d = h0 - e.hp; if (d > 0) { log.push(i + ':' + d.toFixed(0)); if (!first) { first = d; t = i } if (i - t < 20) total += d } }
    note('blades', '千の刃', first > 0 && near(total, first * 1.5, .06), `1回目 ${first.toFixed(0)}、0.3秒間の合計 ${total.toFixed(0)}（期待 ${(first * 1.5).toFixed(0)}）[${log.join(' ')}] 敵 ${e.def.id} 当てた相手 ${who(e)}`);
  }
  if (should('vampking')) { // 吸血鬼の王：オムニヴァンプ20%、あふれた分がシールド
    const { p, e } = setup(gar, 'vampking'); noAuto(p); noSkills(p); p.hp = p.maxHp; C.dealDamage(p, e, 1000, 'skill', 'true');
    note('vampking', '吸血鬼の王', near(p.s.omni, .2, .01) && near(p.shield, 200, .03), `オムニヴァンプ ${p.s.omni.toFixed(2)}、シールド ${p.shield.toFixed(0)}（期待 200）`);
    p.shield = 0; C.dealDamage(p, e, 5000, 'skill', 'true');
    note('vampking', '吸血鬼の王（上限）', p.shield <= 400.5 && p.shield > 399, `シールド ${p.shield.toFixed(0)}（上限 400）`);
  }
  if (should('shadow')) { // 影の分身：次のスキルが、もう一度40%で撃たれる
    const meas = aug => {
      const { p, e } = setup(mage, aug); noAuto(p); noSkills(p, 'Q'); p.mp = p.maxMp; e.x = p.x + 300; e.y = p.y;
      const h0 = e.hp; C.castAbility(p, 'Q', e.x, e.y); run(90); return h0 - e.hp;
    };
    const base = meas(null), withS = meas('shadow');
    note('shadow', '影の分身', base > 0 && near(withS / base, 1.4, .08), `ダメージ ${base.toFixed(0)}→${withS.toFixed(0)}（期待 1.4倍、実際 ${(withS / base).toFixed(2)}倍）`);
  }
  if (should('goldaura')) { // 黄金の加護：ゴールド100ごとに 攻撃力+1・魔力+2（上限 40・80）
    const { p } = setup(gar, 'goldaura'); p.gold = 0; run(20); const ad0 = p.s.ad, ap0 = p.s.ap;
    p.gold = 3000; run(20);
    const a1 = p.s.ad - ad0, b1 = p.s.ap - ap0;
    p.gold = 99999; run(20);
    note('goldaura', '黄金の加護', near(a1, 30, .03) && near(b1, 60, .03) && near(p.s.ad - ad0, 40, .03) && near(p.s.ap - ap0, 80, .03), `3000G：攻撃力 +${a1.toFixed(0)}・魔力 +${b1.toFixed(0)}（期待 30・60）、上限：+${(p.s.ad - ad0).toFixed(0)}・+${(p.s.ap - ap0).toFixed(0)}（期待 40・80）`);
  }
  if (should('thunder2')) { // 雷鳴・改：連鎖のダメージが2倍
    const chain = both => {
      const { p, e } = setup(gar, 'thunder'); if (both) g.applyAug(p, g.AUGS.find(b => b.id === 'thunder2'));
      noSkills(p); p.target = e; e.x = p.x + 100; e.y = p.y; p.atkCd = 0; p.autoCount = 3; const ad = p.s.ad, ap = p.s.ap;
      let d = 0; for (let i = 0; i < 60 && !d; i++) { const h0 = e.hp; g.update(1 / 60); d = h0 - e.hp }
      return { d: d - ad, c: 50 + .4 * ad + .3 * ap };
    };
    const a = chain(false), b = chain(true);
    note('thunder2', '雷鳴・改', near(a.d, a.c, .05) && near(b.d, b.c * 2, .05), `連鎖 ${a.d.toFixed(0)}→${b.d.toFixed(0)}（期待 ${a.c.toFixed(0)}→${(b.c * 2).toFixed(0)}）`);
  }
  if (should('undying2')) { // 不屈・極：シールド中は行動妨害なし、CD20秒
    const { p, e } = setup(gar, 'undying'); g.applyAug(p, g.AUGS.find(b => b.id === 'undying2')); noAuto(p); noSkills(p);
    p.shield = 100; p.shieldT = 5; C.applyStun(p, 2); const immune = p.stunT === 0;
    p.shield = 0; C.applyStun(p, 2); const normal = p.stunT > 0; p.stunT = 0;
    p.hp = p.maxHp * .2; C.dealDamage(e, p, 1, 'skill', 'true');
    note('undying2', '不屈・極', immune && normal && near(p.augT.undying - S.gameT, 20, .02), `シールド中の行動妨害 ${immune ? 'なし' : 'あり'}、ないとき ${normal ? 'あり' : 'なし'}、CD ${(p.augT.undying - S.gameT).toFixed(1)}秒（期待 20）`);
  }
  return res;
}, only);
await browser.close();

let bad = 0;
for (const r of out) if (!r.ok) { bad++; console.log('NG ', `${r.name}（${r.id}）：${r.msg}`); }
console.log(`${out.length} 件を確認、問題 ${bad} 件、ページのエラー ${errors.length} 件`);
for (const e of errors.slice(0, 5)) console.log(e);
if (bad || errors.length) process.exit(1);
