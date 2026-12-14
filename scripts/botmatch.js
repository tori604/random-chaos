// ボット同士の自動対戦。`npm test`（10試合）、`npm test -- 20` で試合数、`npm test -- 20 --jobs=4` で並列数（初期値2）を指定
// --skills（全英雄）か --skills=claus,vincent（英雄のid）で、スキルごとの使用回数と命中率も出す
// 結果をファイルに残すには --out=結果.json（GitHub Actions の分割実行で使う）
// ビルド済みの dist/index.html を、PCに入っている Chrome か Edge で開いて早回しする
import { chromium } from 'playwright-core';
import { availableParallelism } from 'os';
import { fileURLToPath, pathToFileURL } from 'url';

const args = process.argv.slice(2);
const opt = name => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const N = Number(args.find(a => /^\d+$/.test(a))) || 10;
const LIMIT = 40; // 分。これを超えたら未決着
const JOBS = Math.max(1, Math.min(N, Number(opt('jobs') || process.env.BOT_JOBS) || 2, availableParallelism() - 1));
const file = fileURLToPath(new URL('../dist/index.html', import.meta.url));

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
const errors = [], results = [];
let started = 0;

async function worker() {
  const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(pathToFileURL(file).href);
  while (started < N) {
    started++;
    const r = await page.evaluate(async limit => {
      const g = window.__game;
      g.randomizePick(); g.startGame(); g.chooseAug(0); g.player.isPlayer = false;
      g.S.casts = []; // スキルの使用回数と命中の記録を取る
      const ready = {}; // 使える状態（クールダウンが終わり、マナ・体力が足りる）だった時間（秒）
      const frame = () => new Promise(done => requestAnimationFrame(() => done()));
      let n = 0; const hist = [], trace = []; // 1秒ごとのキル数（未決着のときに、直近5分のキル数を出す）
      while (!g.state.over && g.state.gameT < limit * 60) {
        g.update(1 / 60);
        if (n % 60 === 0) hist.push(g.state.score[0] + g.state.score[1]);
        if (n % 3600 === 0) { // 1分ごと：塔とコアの体力の合計・ミニオン数・生きている英雄数・英雄の平均位置（0=赤側の泉、5000=青側の泉）
          const tm = t => { const us = g.units.filter(u => u.team === t); const hs = g.HER.filter(h => h.team === t && !h.dead);
            return [Math.round(us.filter(u => (u.kind === 'tower' || u.kind === 'core') && !u.dead).reduce((a, u) => a + u.hp, 0)), us.filter(u => u.kind === 'minion' && !u.dead).length, hs.length, hs.length ? Math.round(hs.reduce((a, h) => a + h.x, 0) / hs.length) : -1] };
          trace.push([tm(0), tm(1)]);
        }
        if (n % 30 === 0) for (const h of g.HER) if (!h.dead) { // 0.5秒ごとに、各スキルが使える状態か見る
          const id = h.def.id; ready[id + ':alive'] = (ready[id + ':alive'] || 0) + .5;
          if (h.stunT > 0 || h.fearT > 0 || h.charmT > 0) continue;
          for (const k of ['Q', 'W', 'E', 'R']) {
            const c = h.def.ab[k].cost || 0, enough = h.def.hpCost ? h.hp > c * h.maxHp : h.mp >= c;
            if (h.cds[k] <= 0 && enough && (k !== 'R' || h.level >= 6)) ready[id + ':' + k] = (ready[id + ':' + k] || 0) + .5;
          }
        }
        if (++n % 3600 === 0) await frame(); // 描画も通す
      }
      const core = g.units.find(u => u.kind === 'core' && u.dead);
      const avg = f => Math.round(g.HER.reduce((s, h) => s + f(h), 0) / g.HER.length);
      const skills = {};
      for (const c of g.S.casts) { const a = skills[c.id + ':' + c.k] || (skills[c.id + ':' + c.k] = [0, 0, 0, 0, 0, 0, 0]); a[0]++; a[1] += c.hero; a[2] += c.any; a[3] += c.ally; a[4] += c.heal; a[5] += c.healRaw; a[6] += c.healSelf; }
      // 未決着：打ち切った時点の状態（原因を調べるため）
      let stall = null;
      if (!core) {
        const st = u => ({ k: u.kind, hp: Math.round(u.hp), max: u.maxHp, dead: !!u.dead });
        const side = t => ({ structs: g.units.filter(u => (u.kind === 'tower' || u.kind === 'core') && u.team === t).map(st), minions: g.units.filter(u => u.kind === 'minion' && !u.dead && u.team === t).length });
        stall = { teams: [side(0), side(1)], trace: trace.slice(-12), kills5: hist.length > 300 ? hist.at(-1) - hist.at(-301) : null,
          heroes: g.HER.map(h => ({ id: h.def.id, team: h.team, lv: h.level, dead: h.dead, hp: Math.round(h.hp), augs: h.augs.map(a => a.id), items: h.items.map(i => i.id || i), gold: Math.round(h.gold), cs: h.cs })) };
      }
      return {
        skills, ready, stall,
        cs: avg(h => h.cs), gold: avg(h => h.earned), min: +(g.state.gameT / 60).toFixed(1),
        winner: core ? (core.team ? '青' : '赤') : '未決着', score: g.state.score.join('-'),
        heroes: g.HER.map(h => ({ k: h.k, d: h.d, a: h.a, dmg: Math.round(h.heroDmg || 0), heal: +((h.s.ls || 0) + (h.s.omni || 0)).toFixed(2), wound: h.passives.has('woundAuto') || h.passives.has('woundSkill'), id: h.def.id, name: h.def.name, ab: ['Q', 'W', 'E', 'R'].map(k => h.def.ab[k].name), role: h.def.role, ranged: h.def.range >= 200, win: core ? h.team !== core.team : null })),
      };
    }, LIMIT);
    results.push(r);
    console.log(String(results.length).padStart(3), `${r.winner}  ${r.min}分  ${r.score}  平均CS ${r.cs}  平均獲得 ${r.gold}G`);
  }
  await page.close();
}
await Promise.all(Array.from({ length: JOBS }, worker));
await browser.close();

const out = opt('out') || process.env.BOT_OUT;
if (out) (await import('fs')).writeFileSync(out, JSON.stringify(results));
const { summarize, skillReport, stallReport } = await import('./botstats.js');
console.log('\n' + summarize(results, errors));
const sr = stallReport(results); if (sr) console.log('\n' + sr);
const sk = args.find(a => a === '--skills' || a.startsWith('--skills='));
if (sk) console.log('\n' + skillReport(results, sk.includes('=') ? sk.split('=')[1].split(',') : null));
for (const e of errors.slice(0, 5)) console.log(e);
if (errors.length) process.exit(1);
