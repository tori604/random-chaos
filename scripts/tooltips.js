// スキルの説明文の数値（「60＋90%攻撃力」など）と、実際のダメージ・回復・シールドが合っているか確かめる（`npm run test:tooltips`）
// 先に `npm run build` で dist/index.html を作っておく。英雄のidを渡すと、その英雄だけ確かめる
// 方法：レベル18・アイテムなし・防御0の的（敵2体・味方1体・砲台）に、向きを変えて3回撃つ。
//       1回ごとの量・最大・合計・最初の1秒の合計のどれかが、説明文から計算した値（基礎＋係数×攻撃力か魔力）と合えばOK。
//       複数の対象に当たる数値は、対象ごとに測る（跳ね返りの2発目、味方への回復など）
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

const results = await page.evaluate(async only => {
  const g = __game, C = g.combat, M = g.mech, S = g.S, out = [];
  const p = g.player, e = g.HER.find(h => h.team === 1), e2 = g.HER.filter(h => h.team === 1)[1], ally = g.HER.find(h => h.team === 0 && h !== p);
  for (const h of g.HER) if (![p, e, e2, ally].includes(h)) { h.dead = true; h.respawnT = 1e9; }
  p.isPlayer = false;
  const RE = /(\d+(?:\.\d+)?)[+＋](\d+(?:\.\d+)?)%(攻撃力|魔力)/g, MISS = 1000; // 回復を測るため、味方は1000だけ体力を減らしておく
  const sum = a => a.reduce((s, v) => s + v, 0), dt = 1 / 60;
  // 1回ごとの量の列から、比べる値を作る（2体以上に同時に当たる数値のために、合計を2で割った値も）
  const metrics = series => {
    const nz = series.map((v, i) => [v, i]).filter(([v]) => v > 0.5);
    if (!nz.length) return [];
    const vals = nz.map(([v]) => v), t0 = nz[0][1], total = sum(vals);
    return [vals[0], Math.max(...vals), total, total / 2, sum(series.slice(t0, t0 + Math.round(1 / dt)))];
  };
  const reset = (def, k) => {
    S.deploys.length = 0; S.cages.length = 0; S.projs.length = 0; S.aoes.length = 0; S.timers.length = 0;
    for (const u of g.units) if (u.kind === 'turret') u.dead = true;
    for (const h of [p, e, e2, ally]) { h.dead = false; h.flags = {}; h.augs.length = 0; h.items = []; h.buffs = []; h.auras = []; h.marks = {}; h.shield = 0; h.stunT = h.rootT = h.slowT = h.fearT = h.charmT = 0; h.forced = null; h.cage = null; h.guard = null; h.channelT = 0; h.stasisT = 0; h.dash = null; h.burn = null; h.dot = null; h.woundT = 0; h.target = null; h.moveTo = null; h.atkCd = 99; h.level = 18; h.xp = 0; h.encore = false; h.hist = []; }
    p.def = def; for (const h of [p, e, e2, ally]) C.computeStats(h, true);
    for (const h of [p, e, e2, ally]) { h.hp = h.maxHp = 1e6; h.mp = h.maxMp; h.s.hpRegen = 0; h.s.tenacity = 0; h.s.autoCut = 0; h.armor = 0; h.mr = 0; h.s.armor = 0; h.s.mr = 0 }
    p.hp = p.maxHp - MISS; ally.hp = ally.maxHp - MISS;
    p.cds = { Q: 0, W: 0, E: 0, R: 0, D: 0, F: 0 };
    p.x = 2300; p.y = 400; e.x = 2490; e.y = 400; e2.x = 2800; e2.y = 330; ally.x = 2150; ally.y = 480;
    e.stunT = e2.stunT = 99;
    if (def.id === 'rindou' && (k === 'E' || k === 'R')) { M.addMark(e, p, 'flower', 9); M.addMark(e2, p, 'flower', 9); }
    for (let i = 0; i < 40; i++) p.hist.push({ x: p.x - 30, y: p.y, hp: p.maxHp });
  };
  for (const def of g.HEROES.filter(d => !only || d.id === only)) {
    for (const k of ['Q', 'W', 'E', 'R']) {
      const ab = def.ab[k], found = [...ab.desc.matchAll(RE)];
      if (!found.length) continue;
      const got = []; let shieldMax = 0, err = null;
      // 向き：敵に撃つ／敵を近くに置いて撃つ／味方に撃つ
      for (const variant of ['far', 'near', 'ally']) {
        const series = { e: [], e2: [], p: [], ally: [], turret: [] };
        try {
          reset(def, k);
          if (variant === 'near') e.x = 2400;
          let tur = null;
          if (def.id === 'volt' && k === 'E') { // 修理は砲台が要る
            C.castAbility(p, 'Q', e.x, e.y); p.cds.E = 0; p.mp = p.maxMp;
            tur = g.units.find(u => u.kind === 'turret' && u.owner === p && !u.dead); if (tur) { tur.maxHp = 1e6; tur.hp = 1 }
          }
          const aim = variant === 'ally' ? ally : e;
          let pe = e.hp, pe2 = e2.hp, pp = p.hp, pa = ally.hp, pt = tur ? tur.hp : 0;
          if (def.hpCost) pp -= ab.cost * p.maxHp; // 体力を使うスキルの分は引いておく
          C.castAbility(p, k, aim.x, aim.y);
          for (let i = 0; i < 480; i++) {
            if (i) {
              for (const h of g.HER) { h.aiT = 99; if (h !== p || !p.channelT) { h.target = null; h.moveTo = null } }
              for (const u of g.units) if (u.kind === 'minion') u.dead = true;
              g.update(dt);
            }
            series.e.push(Math.max(0, pe - e.hp)); series.e2.push(Math.max(0, pe2 - e2.hp)); series.p.push(Math.max(0, p.hp - pp)); series.ally.push(Math.max(0, ally.hp - pa)); series.turret.push(tur ? Math.max(0, tur.hp - pt) : 0);
            pe = e.hp; pe2 = e2.hp; pp = p.hp; pa = ally.hp; pt = tur ? tur.hp : 0;
            shieldMax = Math.max(shieldMax, p.shield, ally.shield);
          }
        } catch (x) { err = String(x.stack || x).split('\n').slice(0, 3).join(' | ') }
        for (const key of Object.keys(series)) got.push(...metrics(series[key]));
      }
      got.push(shieldMax);
      const spv = g.spOf(p);
      for (const m of found) {
        let want = +m[1] + +m[2] / 100 * spv;
        const lost = ab.desc.match(/失った体力の(\d+)%/); // 失った体力に比例する回復は、減らしておいた分を足す
        if (lost && ab.desc.indexOf(m[0]) < ab.desc.indexOf('失った体力')) want += MISS * +lost[1] / 100;
        const hit = got.some(v => Math.abs(v - want) <= Math.max(1.5, want * .02));
        out.push({ sp: +spv.toFixed(1), hero: def.name, id: def.id, k, name: ab.name, text: m[0], want: +want.toFixed(1), got: [...new Set(got.map(v => +v.toFixed(1)))], err, hit });
      }
    }
  }
  return out;
}, only);
await browser.close();

let bad = 0;
for (const r of results) if (!r.hit) { bad++; console.log('NG ', `${r.hero} ${r.k} ${r.name}「${r.text}」 SP ${r.sp} 説明の値 ${r.want} ／ 実測 [${r.got.join(', ')}]${r.err ? ' 例外 ' + r.err : ''}`); }
console.log(`${results.length} 個の数値を確認、合わない ${bad} 件、ページのエラー ${errors.length} 件`);
for (const e of errors.slice(0, 5)) console.log(e);
if (bad || errors.length) process.exit(1);
