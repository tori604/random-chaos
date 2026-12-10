// 自動対戦の結果をまとめて表示する（botmatch.js と botsummary.js が使う）
export function summarize(results, errors = []) {
  const N = results.length;
  const count = w => results.filter(r => r.winner === w).length;
  const times = results.map(r => r.min).sort((a, b) => a - b);
  const median = (times[(N - 1) >> 1] + times[N >> 1]) / 2;
  // 決着した試合で、その分類の英雄が勝った割合
  function rates(key) {
    const table = new Map();
    for (const r of results) for (const h of r.heroes) {
      if (h.win === null) continue;
      const t = table.get(key(h)) || [0, 0];
      t[0] += h.win ? 1 : 0; t[1]++;
      table.set(key(h), t);
    }
    return [...table].sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1]);
  }
  const fmt = list => list.map(([k, [w, n]]) => `${k} ${Math.round(w / n * 100)}%(${n})`).join('  ');
  const lines = [
    `青 ${count('青')} / 赤 ${count('赤')} / 未決着 ${count('未決着')}（青の勝率 ${Math.round(count('青') / N * 100)}%）`,
    `試合時間  最短 ${times[0]}  中央値 ${median.toFixed(1)}  最長 ${times[N - 1]} 分`,
    `射程別の勝率  ${fmt(rates(h => (h.ranged ? '遠距離' : '近接')))}`,
    `クラス別の勝率  ${fmt(rates(h => h.role))}`,
    `試合数 ${N}`,
    `英雄別の勝率  ${fmt(rates(h => h.name))}`,
  ];
  const heroes = rates(h => h.name);
  const out = heroes.filter(([, [w, n]]) => w / n < .4 || w / n > .6);
  const fewest = Math.min(...heroes.map(([, [, n]]) => n));
  lines.push(fewest < 40 ? `（1体あたり最低 ${fewest} 試合。40試合に満たないので、英雄別の判定はしない）` : out.length ? `4〜6割の外: ${out.map(([k, [w, n]]) => `${k} ${(w / n * 100).toFixed(1)}%`).join(' / ')}` : '全英雄が4〜6割に入っている');
  lines.push(`エラー ${errors.length} 件`);
  return lines.join('\n');
}
