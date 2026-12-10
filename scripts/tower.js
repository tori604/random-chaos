// 塔の攻撃の確認（`npm run test:tower`）：ミニオンへは種類によらず同じダメージ、英雄へは続けて当てるほど +40%（最大 +120%）、狙いを変える／3秒空けると戻る
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'url';
const file = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e.stack || e)));
await page.goto(pathToFileURL(file).href);
await page.click('#go'); await page.click('.card >> nth=0');
const res = await page.evaluate(() => {
  const g = __game, S = g.S, C = g.combat, out = [];
  g.randomizePick(); g.startGame(); g.chooseAug(0);
  const tw = g.units.find(u => u.kind === 'tower' && u.team === 0 && u.tier === 1);
  for (const u of g.units) if (u.kind === 'minion') u.dead = true;
  S.nextWave = 1e9; S.timers.length = 0;
  const foes = g.HER.filter(h => h.team === 1);
  for (const h of g.HER) { h.aiT = 1e9; h.stunT = 1e9 }
  const hero = foes[0], hero2 = foes[1];
  for (const h of [hero, hero2]) { h.armor = 0; h.maxHp = h.hp = 1e6; h.x = tw.x + 900; h.y = tw.y; h.dead = false }
  hero.x = tw.x + 200; // 英雄2は、最初は射程の外
  const base = g.TUNE.towerDmg + g.TUNE.towerDmgPerMin * S.gameT / 60;
  const hits = (h, n) => { const r = []; for (let i = 0; i < n * 70; i++) { const h0 = h.hp; g.update(1 / 60); const d = h0 - h.hp; if (d > 1) r.push(d / base) } return r };
  const near = (a, b) => Math.abs(a - b) < .05;
  tw.target = null;
  const a = hits(hero, 5);
  out.push(['同じ英雄に続けて：1, 1.4, 1.8, 2.2, 2.2 倍', a.length >= 5 && [1, 1.4, 1.8, 2.2, 2.2].every((v, i) => near(a[i], v)), a.map(v => v.toFixed(2)).join(' ')]);
  // 3秒当てない
  tw.target = null; hero.x = tw.x + 900; for (let i = 0; i < 4 * 60; i++) g.update(1 / 60); hero.x = tw.x + 200;
  const b = hits(hero, 1); out.push(['3秒空けると初撃に戻る', b.length && near(b[0], 1), b.map(v => v.toFixed(2)).join(' ')]);
  // 狙いを変えたら戻る
  hits(hero, 3); hero2.x = tw.x + 200; hero.x = tw.x + 900; tw.target = hero2;
  const c = hits(hero2, 1);  out.push(['狙いを変えると初撃に戻る', c.length && near(c[0], 1), c.map(v => v.toFixed(2)).join(' ')]);
  // ミニオン：種類によらず同じダメージ
  hero.x += 3000; hero2.x += 3000; const dm = [];
  for (const type of ['melee', 'caster', 'cannon']) {
    const m = C.mkMinion ? C.mkMinion(0, type) : null; if (!m) { out.push(['mkMinion が見つからない', false, '']); break }
    m.team = 1; m.x = tw.x + 200; m.y = tw.y; m.maxHp = m.hp = 1e6; m.armor = 0; S.units.push(m); tw.target = null;
    let d = 0; for (let i = 0; i < 80 && d < 50; i++) { const h0 = m.hp; g.update(1 / 60); d = h0 - m.hp } dm.push(d); m.dead = true;
  }
  out.push(['ミニオンへは3種類とも同じダメージ', dm.length === 3 && dm.every(v => Math.abs(v - dm[0]) < 1), dm.map(v => v.toFixed(1)).join(' ')]);
  return out;
});
await browser.close();
let bad = 0;
for (const [m, ok, v] of res) { if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', m, '（', v, '）') }
console.log(`問題 ${bad} 件、ページのエラー ${errors.length} 件`);
for (const e of errors.slice(0, 3)) console.log(e);
if (bad || errors.length) process.exit(1);
