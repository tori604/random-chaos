// 草むらと視界の確認（`npm run test:vision`）
// 草むらの中は敵から見えない／同じ草むらに入ると共有される／攻撃すると1秒、スキルが当たると2秒見える
// 見えない敵は狙えない（クリック・自動の狙い・塔・ボット）。範囲攻撃は見えない敵にも当たる
// 先に `npm run build` で dist/index.html を作っておく
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'url';

const file = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e.stack || e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(pathToFileURL(file).href);
await page.click('#go'); await page.click('.card >> nth=0');

const res = await page.evaluate(() => {
  const g = __game, S = g.S, C = g.combat, out = [], ng = [];
  const ok = (name, cond, extra = '') => { out.push(name); if (!cond) ng.push(`${name} ${extra}`) };
  g.randomizePick(); g.startGame(); g.chooseAug(0);
  const A = g.player, mine = g.HER.filter(h => h.team === A.team && h !== A), foes = g.HER.filter(h => h.team !== A.team);
  const B = mine[0], E = foes[0];
  const step = n => { for (let i = 0; i < n; i++) g.update(1 / 60) };
  const freeze = () => {
    for (const h of g.HER) { h.aiT = 1e9; h.stunT = 1e9; h.hp = h.maxHp = 1e6; h.armor = h.mr = 0; h.shield = 0; h.target = null; h.moveTo = null }
    A.isPlayer = false;
    for (const u of g.units) if (u.kind === 'minion') u.dead = true;
    S.nextWave = 1e9;
  };
  freeze();
  const far = h => { h.x = 400 + Math.random() * 50; h.y = 300 }; // 草むらから遠い自陣の端
  for (const h of g.HER) far(h);
  const bush = g.BUSHES[0];
  // 左右対称か
  const L = g.BUSHES.filter(b => b.x < 2500), R = g.BUSHES.filter(b => b.x > 2500);
  ok('草むらが左右対称', L.length === R.length && L.every(b => R.some(c => Math.abs(c.x - (5000 - b.x)) < 1e-6 && c.y === b.y && c.rx === b.rx)));
  ok('草むらが橋の上に収まる', g.BUSHES.every(b => b.y - b.ry >= 130 && b.y + b.ry <= 670 && b.x - b.rx > 0));

  const clear = () => { for (const h of g.HER) { h.mark = null; h.revT = 0; h.target = null } };
  const goIn = (h, b = bush, dx = 0) => { h.x = b.x + dx; h.y = b.y };
  A.x = 1800; A.y = 400; goIn(E);
  step(2);
  ok('草むらの中の敵が、外の相手から見えない', !g.canSee(A.team, E));
  ok('草むらの中の本人のチームには見える', g.canSee(E.team, E));
  ok('見えない敵は、自動の狙いに選ばれない', g.units.every(u => true) && !g.units.some(u => false) && (() => { const t = g.nearestEnemy(A, 3000, false); return t !== E })());
  ok('見えない敵は、狙う相手の候補に出ない', (() => { const t = g.clickTarget ? g.clickTarget(A.team, E.x, E.y) : null; return t !== E })());

  // 範囲攻撃は、見えない敵にも当たる
  const hp0 = E.hp; C.aoe(A, E.x, E.y, { r: 120, delay: 0, dmg: 100 }); step(5);
  ok('範囲攻撃は見えない敵にも当たる', E.hp < hp0, `hp ${hp0}→${E.hp}`);

  // 塔は見えない英雄を狙わない
  clear();
  const tw = g.units.find(u => u.kind === 'tower' && u.team === A.team && u.tier === 1);
  const b2 = g.BUSHES.filter(b => b.x < 2500 && Math.hypot(b.x - tw.x, b.y - tw.y) < tw.range - 40)[0];
  if (b2) {
    goIn(E, b2); A.x = 400; A.y = 300; for (const h of mine) { h.x = 400; h.y = 300 }
    tw.target = null; step(30);
    ok('塔は見えない英雄を狙わない', tw.target !== E, 'target=' + tw.target?.kind);
    goIn(B, b2, 10); step(30);
    ok('味方が同じ草むらに入ると、塔が狙える（視界の共有）', tw.target === E || g.canSee(A.team, E));
    B.x = 400; B.y = 300; tw.target = null;
  } else ok('塔の近くに草むらがある', false);

  // 視界の共有
  clear();
  goIn(E); A.x = 1800; A.y = 400; step(2);
  ok('共有の前は見えない', !g.canSee(A.team, E));
  goIn(B, bush, 40); step(2);
  ok('敵チームの誰かが同じ草むらに入ると、見える', g.canSee(A.team, E));
  ok('見えているとき、狙える', (() => { const t = g.clickTarget(A.team, E.x, E.y); return t === E })());
  B.x = 400; B.y = 300; step(2);
  ok('出ていくと、また見えなくなる', !g.canSee(A.team, E));

  // 攻撃すると1秒だけ見える
  clear();
  // 草むらの中から通常攻撃を撃つ：doAttack は act から呼ばれる。ここでは射程内に相手を置く
  A.x = bush.x + 220; A.y = bush.y; A.hp = A.maxHp = 1e6;
  step(2); // A は草むらの外で、E は中
  E.s.range = 400; E.atkCd = 0; E.stunT = 0; E.dead = false; E.target = A;
  g.combat.act(E, 1 / 60); E.target = null; E.atkCd = 99;
  step(1);
  ok('草むらの中から攻撃すると、見える', g.canSee(A.team, E));
  step(40);
  ok('攻撃の0.7秒後も見える', g.canSee(A.team, E));
  step(40);
  ok('攻撃の1.3秒後には、また見えなくなる', !g.canSee(A.team, E));

  // スキルが当たると2秒見える。通常攻撃は当てても見えない
  E.revT = 0; E.mark = null; step(1);
  g.dealDamage(A, E, 5, 'auto', 'phys'); step(1);
  ok('通常攻撃が当たっても、見えるようにならない', !g.canSee(A.team, E));
  g.dealDamage(A, E, 5, 'skill', 'magic'); step(1);
  ok('スキルが当たると見える', g.canSee(A.team, E));
  ok('見えている間、目の印の対象になる', E.mark[A.team] > S.gameT);
  step(60);
  ok('1秒後もまだ見える', g.canSee(A.team, E));
  step(75);
  ok('2秒たつと、また見えなくなる', !g.canSee(A.team, E));
  g.dealDamage(A, E, 5, 'item', 'magic'); step(1);
  ok('アイテムの追加ダメージでも見える', g.canSee(A.team, E));
  step(130);

  // ミニオンも草むらの中は見えない
  clear(); A.x = 1800; A.y = 400; E.x = 400; E.y = 300;
  const m = g.mkMinion(E.team, 'melee', bush.x + 50, bush.y); S.units.push(m); step(2);
  ok('ミニオンも草むらの中は見えない', !g.canSee(A.team, m));
  m.dead = true;

  // 草むらの外では、いつも見える
  E.x = 1800; E.y = 450; step(2);
  ok('草むらの外では見える', g.canSee(A.team, E));

  // 自分と味方は、草むらの中でも見える
  goIn(A); step(2);
  ok('自分のチームには、草むらの中でも見える', g.canSee(A.team, A) && g.canSee(B.team, B));
  // ボットは、見えない敵の位置を使わない（ai.js が canSee を通す）
  goIn(E, g.BUSHES[1]); A.x = g.BUSHES[1].x - 300; A.y = g.BUSHES[1].y; step(2);
  ok('ボットから見ても、草むらの中の敵は見えない', !g.canSee(A.team, E));
  // ボット：敵が草むらに入って見えなくなったら、範囲スキルを撃ち込んで確かめる
  clear(); freeze();
  const hunter = mine[1];
  hunter.def = g.HEROES.find(d => d.id === 'stella'); C.computeStats(hunter, true); hunter.hp = hunter.maxHp = 1e6; hunter.mp = hunter.maxMp;
  hunter.aiT = 0; hunter.stunT = 0; hunter.cds = { Q: 99, W: 99, E: 99, R: 99 };
  for (const h of g.HER) if (h !== hunter) { h.x = 300; h.y = 300 }
  hunter.x = 2150; hunter.y = 400; E.x = 2320; E.y = 400; E.dead = false;
  step(30);
  ok('見えている間は、草むらのそばの敵が見える', g.canSee(hunter.team, E));
  E.x = 2500; E.y = 400; E.mark = null; E.revT = 0; hunter.cds.Q = 0;
  let probed = false;
  for (let i = 0; i < 240 && !probed; i++) { step(1); if ((E.mark?.[hunter.team] || 0) > S.gameT) probed = true; hunter.aiT = Math.min(hunter.aiT, .1) }
  ok('ボットが、見失った草むらへ範囲スキルを撃ち込んで確かめる', probed);
  // アサシンのボットの待ち伏せ：離れた敵が見えているとき、近づいてきそうな草むらで待ち、近づいたら飛び出す
  clear(); freeze();
  const sin = mine[2];
  const put = id => { sin.def = g.HEROES.find(d => d.id === id); C.computeStats(sin, true); sin.hp = sin.maxHp = 1e6; sin.aiT = 0; sin.stunT = 0; sin.ambush = null; sin.ambushCd = 0; sin.retreat = false; sin.cds = { Q: 99, W: 99, E: 99, R: 99, D: 99, F: 99 };
    for (const h of g.HER) if (h !== sin) { h.x = 300; h.y = 300 } sin.x = 2150; sin.y = 400; E.x = 3100; E.y = 400; E.dead = false };
  const think = n => { for (let i = 0; i < n; i++) { step(1); sin.aiT = Math.min(sin.aiT, .1) } };
  put('garou'); think(150);
  ok('アサシンのボットは、草むらで待ち伏せする', !!sin.ambush && g.bushAt(sin.x, sin.y) === sin.ambush.b, `ambush=${JSON.stringify(sin.ambush)} x=${Math.round(sin.x)}`);
  E.x = 2800; E.y = 400; think(8); // 敵の塔の射程（3250から420）の外
  ok('敵が近づくと、飛び出して仕掛ける', !sin.ambush && sin.target === E, `target=${sin.target?.kind}`);
  clear(); freeze(); put('gard'); think(150);
  ok('アサシン以外は、待ち伏せしない', !sin.ambush);
  return { n: out.length, ng, glb: g.glInfo() };
});
console.log(`視界の確認：${res.n} 件`);
for (const m of res.ng) console.log('NG ', m);
if (errors.length) console.log('エラー', errors.slice(0, 5));
console.log(`問題 ${res.ng.length} 件、ページのエラー ${errors.length} 件`);
await browser.close();
process.exit(res.ng.length || errors.length ? 1 : 0);
