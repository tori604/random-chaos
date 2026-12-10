// ボット同士の自動対戦。`npm test`（10試合）、`npm test -- 20` で試合数、`npm test -- 20 --jobs=4` で並列数（初期値2）を指定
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
      const frame = () => new Promise(done => requestAnimationFrame(() => done()));
      let n = 0;
      while (!g.state.over && g.state.gameT < limit * 60) {
        g.update(1 / 60);
        if (++n % 3600 === 0) await frame(); // 描画も通す
      }
      const core = g.units.find(u => u.kind === 'core' && u.dead);
      const avg = f => Math.round(g.HER.reduce((s, h) => s + f(h), 0) / g.HER.length);
      return {
        cs: avg(h => h.cs), gold: avg(h => h.earned), min: +(g.state.gameT / 60).toFixed(1),
        winner: core ? (core.team ? '青' : '赤') : '未決着', score: g.state.score.join('-'),
        heroes: g.HER.map(h => ({ name: h.def.name, role: h.def.role, ranged: h.def.range >= 200, win: core ? h.team !== core.team : null })),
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
const { summarize } = await import('./botstats.js');
console.log('\n' + summarize(results, errors));
for (const e of errors.slice(0, 5)) console.log(e);
if (errors.length) process.exit(1);
