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
    // 試合終了時の持ち物で分ける（ライフスティールとオムニヴァンプの合計が10%以上か、重傷のアイテムを持っているか）
    `回復吸収の持ち主の勝率  ${fmt(rates(h => (h.heal >= .1 ? '吸収10%以上' : '吸収なし')))}  重傷アイテム ${fmt(rates(h => (h.wound ? '持つ' : '持たない')))}`,
  ];
  const heroes = rates(h => h.name);
  const out = heroes.filter(([, [w, n]]) => w / n < .4 || w / n > .6);
  const fewest = Math.min(...heroes.map(([, [, n]]) => n));
  lines.push(fewest < 40 ? `（1体あたり最低 ${fewest} 試合。40試合に満たないので、英雄別の判定はしない）` : out.length ? `4〜6割の外: ${out.map(([k, [w, n]]) => `${k} ${(w / n * 100).toFixed(1)}%`).join(' / ')}` : '全英雄が4〜6割に入っている');
  lines.push(`エラー ${errors.length} 件`);
  return lines.join('\n');
}

// スキルごとの使用回数と命中率（ids：英雄のid。省略すると全員）
// 命中＝そのスキルの効果が、敵（英雄／ミニオン）に当たった、または味方英雄を回復・シールドした
// 使える状態＝クールダウンが終わり、マナ（体力）が足りて、行動できる状態。生きている時間のうち何%がそうだったか
export function skillReport(results, ids) {
  const heroes = new Map(); // id → { name, ab, n, alive, skills: {k: {uses, hero, any, ally, ready}} }
  for (const r of results) {
    // 同じ英雄が両チームに出ることがある。使用回数や生存時間は英雄の種類ごとの合計なので、1試合で1回だけ足す
    const done = new Set();
    for (const h of r.heroes) {
      const e = heroes.get(h.id) || { name: h.name, ab: h.ab || [], role: h.role, n: 0, alive: 0, skills: {} };
      const first = !done.has(h.id); done.add(h.id);
      e.n++; e.alive += first ? r.ready?.[h.id + ':alive'] || 0 : 0;
      e.k = (e.k || 0) + (h.k || 0); e.d = (e.d || 0) + (h.d || 0); e.a = (e.a || 0) + (h.a || 0); e.dmg = (e.dmg || 0) + (h.dmg || 0); e.min = (e.min || 0) + r.min;
      if (first) for (const k of ['Q', 'W', 'E', 'R']) {
        const s = e.skills[k] || (e.skills[k] = { uses: 0, hero: 0, any: 0, ally: 0, ready: 0, heal: 0, raw: 0, self: 0 });
        const c = r.skills?.[h.id + ':' + k];
        if (c) { s.uses += c[0]; s.hero += c[1]; s.any += c[2]; s.ally += c[3]; s.heal += c[4] || 0; s.raw += c[5] || 0; s.self += c[6] || 0; }
        s.ready += r.ready?.[h.id + ':' + k] || 0;
      }
      for (const k of ['Q', 'W', 'E', 'R']) e.skills[k] ||= { uses: 0, hero: 0, any: 0, ally: 0, ready: 0, heal: 0, raw: 0, self: 0 };
      heroes.set(h.id, e);
    }
  }
  const pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '-');
  const lines = ['スキルごとの使用回数と命中率（使用＝1試合あたりの回数。命中は使った回数のうちの割合。使える状態＝生きている時間のうち、使える状態だった割合）'];
  // クラス別の戦いぶり（1試合あたり）。試合の長さが違うので、ダメージは生存1分あたりも出す
  const roles = new Map();
  for (const e of heroes.values()) { const c = roles.get(e.role) || { n: 0, k: 0, d: 0, a: 0, dmg: 0, alive: 0, min: 0 }; for (const key of Object.keys(c)) c[key] += e[key] || 0; roles.set(e.role, c); }
  const fight = e => `キル ${(e.k / e.n).toFixed(1)}・デス ${(e.d / e.n).toFixed(1)}・アシスト ${(e.a / e.n).toFixed(1)}・生存 ${(e.alive / e.n / 60).toFixed(1)}分（試合の${Math.round(e.alive / 60 / e.min * 100)}%）・敵英雄へのダメージ ${Math.round(e.dmg / e.n)}（生存1分あたり ${Math.round(e.dmg / (e.alive / 60))}）`;
  for (const [role, e] of roles) lines.push(`クラス ${role}　${fight(e)}`);
  for (const [id, e] of heroes) lines.push(`英雄 ${e.name}（${e.role}）　${fight(e)}`);
  for (const [id, e] of heroes) {
    if (ids && !ids.includes(id)) continue;
    lines.push(`■ ${e.name}（${e.role}）出場 ${e.n} 試合、1試合あたり生存 ${(e.alive / e.n / 60).toFixed(1)} 分`);
    ['Q', 'W', 'E', 'R'].forEach((k, i) => {
      const s = e.skills[k], hit = s.hero + s.any + s.ally;
      const hits = hit ? `敵英雄 ${pct(s.hero, s.uses)} ・敵（ミニオン含む）${pct(s.any, s.uses)}${s.ally ? ` ・味方 ${pct(s.ally, s.uses)}` : ''}` : '命中の記録なし（強化・移動など）';
      lines.push(`  ${k} ${(e.ab[i] || '').padEnd(8, '　')} 使用 ${(s.uses / e.n).toFixed(1)}回  ${hits}  使える状態 ${pct(s.ready, e.alive)}${s.raw ? `  回復 ${Math.round(s.heal / e.n)}/試合（実際に増えた量。うち自分 ${Math.round(s.self / e.n)}。上限で無駄になった分を含めると ${Math.round(s.raw / e.n)}）` : ''}`);
    });
  }
  return lines.join('\n');
}

// 未決着（40分で打ち切り）の試合の状態をまとめる
export function stallReport(results) {
  const st = results.filter(r => r.stall);
  if (!st.length) return '';
  const L = [`未決着 ${st.length} 試合の状態`];
  const cnt = (arr, f) => { const m = {}; for (const x of arr) { const k = f(x); m[k] = (m[k] || 0) + 1 } return Object.entries(m).sort((a, b) => b[1] - a[1]) };
  st.forEach((r, i) => {
    const s = r.stall, side = t => { const x = s.teams[t]; const alive = x.structs.filter(u => !u.dead); return `生存 ${alive.map(u => u.k[0] === 'c' ? `コア${u.hp}` : `塔${u.hp}`).join('/') || 'なし'} ミニオン${x.minions}` };
    const lv = t => (s.heroes.filter(h => h.team === t).reduce((a, h) => a + h.lv, 0) / 5).toFixed(1);
    L.push(`#${i + 1} ${r.min}分 スコア${r.score} 直近5分キル ${s.kills5}  赤[${side(0)} 平均Lv${lv(0)}] 青[${side(1)} 平均Lv${lv(1)}]`);
  });
  L.push('最後の12分（1分ごと） [塔コア体力合計/ミニオン/生存英雄/平均x] 赤|青');
  st.slice(0, 8).forEach((r, i) => L.push(`#${i + 1} ` + (r.stall.trace || []).filter((_, j) => j % 3 === 2).map(([a, c]) => `[${a.join('/')}|${c.join('/')}]`).join(' ')));
  const all = st.flatMap(r => r.stall.heroes);
  L.push('英雄の出現（未決着の試合）: ' + cnt(all, h => h.id).slice(0, 12).map(([k, v]) => `${k}${v}`).join(' '));
  L.push('オーグメント: ' + cnt(all.flatMap(h => h.augs), x => x).slice(0, 14).map(([k, v]) => `${k}${v}`).join(' '));
  L.push('アイテム: ' + cnt(all.flatMap(h => h.items), x => x).slice(0, 14).map(([k, v]) => `${k}${v}`).join(' '));
  L.push(`平均の所持ゴールド ${Math.round(all.reduce((a, h) => a + h.gold, 0) / all.length)}、死亡中 ${all.filter(h => h.dead).length}/${all.length}`);
  return L.join('\n');
}
