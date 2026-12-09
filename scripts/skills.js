// 全英雄の全スキルを1回ずつ発動して、動くこと・何かが起きることを確かめる（`npm run test:skills`）
// 先に `npm run build` で dist/index.html を作っておく
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'url';

const file = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const only = process.argv[2]; // 英雄のidで絞り込み
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e.stack || e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(pathToFileURL(file).href);
await page.click('#go'); await page.click('.card >> nth=0');

const results = await page.evaluate(async only => {
  const g = __game, C = g.combat, M = g.mech, S = g.S, out = [];
  const p = g.player, e = g.HER.find(h => h.team === 1), e2 = g.HER.filter(h => h.team === 1)[1], ally = g.HER.find(h => h.team === 0 && h !== p);
  for (const h of g.HER) if (![p, e, e2, ally].includes(h)) { h.dead = true; h.respawnT = 1e9; }
  p.isPlayer = false;
  const sig = () => JSON.stringify([
    e.hp, e.stunT > 0, e.slowT > 0, e.rootT > 0, e.fearT > 0, e.charmT > 0, Math.round(e.x), Math.round(e.y), Object.keys(e.marks).length, e.buffs.length,
    e2.hp, Math.round(e2.x), p.hp, p.mp, Math.round(p.x), Math.round(p.y), Math.round(p.shield), p.buffs.length, p.auras.length, p.channelT > 0, !!p.guard, p.encore,
    ally.hp, Math.round(ally.shield), ally.buffs.length, Math.round(ally.x), S.deploys.length, g.units.filter(u => u.kind === 'turret' && !u.dead).length, S.cages.length, S.aoes.length, S.projs.length,
  ]);
  const heroes = g.HEROES.filter(d => !only || d.id === only);
  for (const def of heroes) {
    for (const k of ['Q', 'W', 'E', 'R']) {
      // 状態をそろえる
      S.deploys.length = 0; S.cages.length = 0; S.projs.length = 0; S.aoes.length = 0; S.timers.length = 0;
      for (const u of g.units) if (u.kind === 'turret') u.dead = true;
      for (const h of [p, e, e2, ally]) { h.dead = false; h.flags = {}; h.augs.length = 0; h.items = []; h.buffs = []; h.auras = []; h.marks = {}; h.shield = 0; h.stunT = h.rootT = h.slowT = h.fearT = h.charmT = 0; h.forced = null; h.cage = null; h.guard = null; h.channelT = 0; h.stasisT = 0; h.dash = null; h.burn = null; h.dot = null; h.woundT = 0; h.target = null; h.moveTo = null; h.atkCd = 99; h.level = 18; h.xp = 0; h.encore = false; h.powMul = 1; h.hist = []; }
      p.def = def; C.computeStats(p, true); C.computeStats(e, true); C.computeStats(e2, true); C.computeStats(ally, true);
      for (const h of [p, e, e2, ally]) { h.hp = h.maxHp = Math.max(h.maxHp, 5000); h.mp = h.maxMp; h.s.hpRegen = 0; h.s.tenacity = 0; }
      p.hp = p.maxHp * .6; ally.hp = ally.maxHp * .6;
      p.cds = { Q: 0, W: 0, E: 0, R: 0, D: 0, F: 0 };
      p.x = 2300; p.y = 400; e.x = 2490; e.y = 400; e2.x = 2800; e2.y = 330; ally.x = 2150; ally.y = 480;
      e.stunT = e2.stunT = 99; // 敵は動かさない
      // 条件つきのスキルの準備（印が要る、など）
      if (def.id === 'rindou' && (k === 'E' || k === 'R')) { M.addMark(e, p, 'flower', 9); M.addMark(e2, p, 'flower', 9); }
      if (def.id === 'claus' && k === 'R') e.stunT = 99;
      for (let i = 0; i < 40; i++) { p.hist.push({ x: p.x - 30, y: p.y, hp: p.maxHp }) }
      const before = sig(), mp0 = p.mp, hp0 = p.hp;
      let ok, err = null, changed = false; // 観察の途中で変化したか（短い効果を見逃さない）
      try {
        // 味方を指すスキルは、味方に向けて撃つ
        const tgt = def.ab[k].ai?.type === 'ally' ? ally : e;
        ok = C.castAbility(p, k, tgt.x, tgt.y);
        for (let i = 0; i < 180; i++) {
          for (const h of g.HER) { h.aiT = 99; if (h !== p || !p.channelT) { h.target = null; h.moveTo = null } }
          for (const u of g.units) if (u.kind === 'minion') u.dead = true;
          g.update(1 / 60);
          if (!changed && sig() !== before) changed = true;
        }
      } catch (x) { err = String(x.stack || x).split('\n').slice(0, 3).join(' | ') }
      const ab = def.ab[k];
      out.push({ hero: def.name, id: def.id, k, name: ab.name, ok, err, changed, cd: p.cds[k] > 0, paid: (def.mp > 0 ? p.mp < mp0 + 5 : !def.hpCost || p.hp < hp0) , cost: ab.cost });
    }
  }
  return out;
}, only);
await browser.close();

let bad = 0;
for (const r of results) {
  const problems = [];
  if (r.err) problems.push('例外 ' + r.err);
  else {
    if (!r.ok) problems.push('発動できなかった');
    if (r.ok && !r.changed) problems.push('何も起きなかった');
    if (r.ok && !r.cd) problems.push('クールダウンに入らなかった');
  }
  if (problems.length) { bad++; console.log('NG ', `${r.hero} ${r.k} ${r.name}：${problems.join('、')}`); }
}
console.log(`${results.length} 個のスキルを確認、問題 ${bad} 件、ページのエラー ${errors.length} 件`);
for (const e of errors.slice(0, 5)) console.log(e);
if (bad || errors.length) process.exit(1);
