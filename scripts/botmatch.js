// ボット同士の自動対戦。`npm test`（10試合）、`npm test -- 40` で試合数を指定
// ビルド済みの dist/index.html を、PCに入っている Chrome か Edge で開いて早回しする
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'url';

const N = Number(process.argv[2]) || 10;
const LIMIT = 40; // 分。これを超えたら未決着
const file = fileURLToPath(new URL('../dist/index.html', import.meta.url));

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
const page = await browser.newPage({ viewport: { width: 1400, height: 850 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e.stack || e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(pathToFileURL(file).href);

const results = [];
for (let i = 0; i < N; i++) {
  const r = await page.evaluate(async limit => {
    const g = window.__game;
    g.randomizePick(); g.startGame(); g.chooseAug(0); g.player.isPlayer = false;
    const frame = () => new Promise(done => requestAnimationFrame(() => done()));
    let n = 0;
    while (!g.state.over && g.state.gameT < limit * 60) {
      g.update(1 / 60);
      if (++n % 1800 === 0) { await frame(); await frame(); } // 描画も通す
    }
    const core = g.units.find(u => u.kind === 'core' && u.dead);
    const avg = f => Math.round(g.HER.reduce((s, h) => s + f(h), 0) / g.HER.length);
    return { cs: avg(h => h.cs), gold: avg(h => h.earned), min: +(g.state.gameT / 60).toFixed(1), winner: core ? (core.team ? '青' : '赤') : '未決着', score: g.state.score.join('-') };
  }, LIMIT);
  results.push(r);
  console.log(String(i + 1).padStart(2), `${r.winner}  ${r.min}分  ${r.score}  平均CS ${r.cs}  平均獲得 ${r.gold}G`);
}
await browser.close();

const count = w => results.filter(r => r.winner === w).length;
const times = results.map(r => r.min).sort((a, b) => a - b);
const median = (times[(N - 1) >> 1] + times[N >> 1]) / 2;
console.log(`\n青 ${count('青')} / 赤 ${count('赤')} / 未決着 ${count('未決着')}（青の勝率 ${Math.round(count('青') / N * 100)}%）`);
console.log(`試合時間  最短 ${times[0]}  中央値 ${median.toFixed(1)}  最長 ${times[N - 1]} 分`);
console.log(`エラー ${errors.length} 件`);
for (const e of errors.slice(0, 5)) console.log(e);
if (errors.length) process.exit(1);
