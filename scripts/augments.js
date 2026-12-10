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
    p.augs.length = 0; p.flags = {}; for (const k in p.mods) p.mods[k] = (k === 'costMul' || k === 'size' || k === 'rcd') ? 1 : 0;
    p.items = []; p.level = 18; C.computeStats(p, true); p.hp = p.maxHp; p.mp = p.maxMp;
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
    const e = dummy(); e.x = p.x + 200; e.y = p.y; e.armor = e.mr = 0; e.maxHp = e.hp = 1e5; e.shield = 0; e.dead = false; e.respawnT = 0;
    if (aug) g.applyAug(p, g.AUGS.find(b => b.id === aug));
    p.x = 2300; p.y = 400; e.x = 2500; e.y = 400; p.mods.armor = 0;
    return { p, e };
  };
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
    C.castAbility(p, 'D', e.x, e.y);
    const pr = S.projs.at(-1);
    note('snowcraft', '雪玉職人', near(p.cds.D, 20) && pr && near(pr.o.dmg, (20 + 10 * p.level) * 2), `CD ${p.cds.D}（期待 20）、ダメージ ${pr?.o.dmg}（期待 ${(20 + 10 * p.level) * 2}）`);
  }
  if (should('slayer')) { // 自分より体力が2倍の敵に +20%
    const { p, e } = setup(gar, 'slayer'); e.maxHp = e.hp = p.maxHp * 2;
    const h0 = e.hp; C.dealDamage(p, e, 100, 'skill', 'true');
    note('slayer', '巨人殺し', near(h0 - e.hp, 120), `ダメージ ${(h0 - e.hp).toFixed(1)}（期待 120）`);
    const q = setup(gar, null); q.e.maxHp = q.e.hp = q.p.maxHp * 2; const h1 = q.e.hp; C.dealDamage(q.p, q.e, 100, 'skill', 'true');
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
  return res;
}, only);
await browser.close();

let bad = 0;
for (const r of out) if (!r.ok) { bad++; console.log('NG ', `${r.name}（${r.id}）：${r.msg}`); }
console.log(`${out.length} 件を確認、問題 ${bad} 件、ページのエラー ${errors.length} 件`);
for (const e of errors.slice(0, 5)) console.log(e);
if (bad || errors.length) process.exit(1);
