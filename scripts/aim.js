// 狙いの表示の確認（`npm run test:aim`）
// 1) 全スキル（96個）に、狙いの形のデータがあること
// 2) データの形が、実際に出る弾・範囲・ダッシュと合っていること（直線の長さと幅、円の半径、ダッシュの距離）
// 3) キー操作：押している間は発動せず、離すと発動する。右クリックとEscで取り消せる。「すぐ発動」では押した瞬間に発動する。狙いのないスキルは押した瞬間に発動する
// 4) 敵が撃った範囲攻撃の予告が、敵味方どちらからも描かれる対象になっていること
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

const ng = [];
const bad = (id, msg) => ng.push(`${id}：${msg}`);

// 1) と 2)
const geo = await page.evaluate(() => {
  const g = __game, C = g.combat, S = g.S, res = [];
  g.randomizePick(); g.startGame(); g.chooseAug(0); g.player.isPlayer = false;
  const p = g.player;
  for (const h of g.HER) if (h !== p) { h.stunT = 1e9; h.aiT = 1e9; h.x = 4500 }
  for (const u of g.units) if (u.kind === 'minion') u.dead = true;
  S.nextWave = 1e9;
  let n = 0;
  for (const d of g.HEROES) for (const k of 'QWER') {
    const id = d.id + ':' + k, a = g.AIM[id];
    if (!(id in g.AIM)) { res.push([id, '狙いの形のデータがない']); continue }
    if (!a) continue;
    p.def = d; p.level = 18; C.computeStats(p, true); p.hp = p.maxHp; p.mp = p.maxMp; p.cds = { Q: 0, W: 0, E: 0, R: 0, D: 0, F: 0 };
    p.x = 1500; p.y = 400; p.stunT = 0; p.dash = null; p.channelT = 0; p.encore = false; p.hist = [{ x: p.x, y: p.y, hp: p.hp }];
    S.projs.length = 0; S.aoes.length = 0; S.deploys.length = 0; S.timers.length = 0;
    const tx = 1500 + 3000, ty = 400; // 射程の外
    const ok = C.castAbility(p, k, tx, ty);
    if (ok === false) { if (a.k === 'unit' || a.k === 'ally' || id === 'rindou:R') continue; res.push([id, '撃てなかった']); continue }
    const near = (x, y) => Math.abs(x - y) <= 1.5;
    if (a.k === 'line') {
      const pr = S.projs[0];
      if (pr) { if (!near(pr.o.dist, a.range) || !near(pr.o.w, a.w)) res.push([id, `直線 ${a.range}×${a.w} のはずが、実際は ${pr.o.dist}×${pr.o.w}`]); n++ }
    } else if (a.k === 'circle') {
      const ao = S.aoes[0];
      if (ao) { const d = Math.hypot(ao.x - p.x, ao.y - p.y); if (!near(ao.o.r, a.r) && !(id === 'lumina:R')) res.push([id, `円の半径 ${a.r} のはずが ${ao.o.r}`]); if (!near(d, a.range) && !(id === 'lumina:R')) res.push([id, `置く距離 ${a.range} のはずが ${d.toFixed(0)}`]); n++ }
    } else if (a.k === 'self') {
      const ao = S.aoes[0];
      if (ao) { if (!near(ao.o.r, a.r)) res.push([id, `自分の周りの円 ${a.r} のはずが ${ao.o.r}`]); n++ }
    } else if (a.k === 'arrow') {
      if (p.dash) { const d = Math.hypot(p.dash.tx - p.x, p.dash.ty - p.y); if (!near(d, a.range)) res.push([id, `ダッシュ ${a.range} のはずが ${d.toFixed(0)}`]); n++ }
    }
    p.dash = null;
  }
  // サブスペルとアイテム
  for (const [sp, a] of Object.entries(g.SPELL_AIM)) {
    if (!a) continue;
    p.spells = [sp, 'ghost']; p.cds.D = 0; p.x = 1500; p.y = 400; p.dash = null; S.projs.length = 0;
    C.castAbility(p, 'D', 4500, 400);
    if (a.k === 'line') { const pr = S.projs[0]; if (!pr || Math.abs(pr.o.dist - a.range) > 1.5 || Math.abs(pr.o.w - a.w) > 1.5) res.push(['spell:' + sp, '直線の形が合わない']); n++ }
    if (a.k === 'arrow') { const d = Math.hypot(p.x - 1500, p.y - 400); if (Math.abs(d - a.range) > 1.5) res.push(['spell:' + sp, `瞬歩の距離 ${a.range} のはずが ${d.toFixed(0)}`]); n++ }
  }
  return { res, n };
});
for (const [id, m] of geo.res) bad(id, m);
console.log(`形のデータを実際の効果と照合：${geo.n} 件`);

// 3) キー操作
const keys = await page.evaluate(() => {
  const g = __game, S = g.S, C = g.combat, out = [];
  const fresh = id => {
    g.randomizePick(); g.startGame(); g.chooseAug(0); g.player.isPlayer = false;
    const p = g.player; p.def = g.HEROES.find(d => d.id === id); p.level = 18; C.computeStats(p, true); p.mp = p.maxMp; p.hp = p.maxHp; p.spells = ['flash', 'heal'];
    for (const h of g.HER) if (h !== p) { h.stunT = 1e9; h.aiT = 1e9; h.x = 4500 }
    p.isPlayer = true; p.cds = { Q: 0, W: 0, E: 0, R: 0, D: 0, F: 0 }; S.paused = false;
    return p;
  };
  const ev = (type, code, extra = {}) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, ...extra }));
  g.SET.castMode = 'preview';
  let p = fresh('lumina');
  ev('keydown', 'KeyQ'); out.push(['押している間は狙いが出て、まだ発動しない', S.aim === 'Q' && p.cds.Q === 0]);
  ev('keyup', 'KeyQ'); out.push(['離すと発動し、狙いが消える', S.aim === null && p.cds.Q > 0]);
  p = fresh('lumina'); ev('keydown', 'KeyQ'); ev('keydown', 'Escape'); ev('keyup', 'KeyQ'); out.push(['Escで取り消せる（発動しない）', S.aim === null && p.cds.Q === 0 && !S.paused]);
  p = fresh('lumina'); ev('keydown', 'KeyW'); const c = document.getElementById('c'); c.dispatchEvent(new MouseEvent('mousedown', { button: 2, clientX: 640, clientY: 200, bubbles: true })); ev('keyup', 'KeyW');
  out.push(['右クリックで取り消せる（発動せず、移動もしない）', S.aim === null && p.cds.W === 0 && !p.moveTo]);
  p = fresh('lumina'); ev('keydown', 'KeyE'); out.push(['狙いのないスキルは押した瞬間に発動', S.aim === null && p.cds.E > 0]);
  p = fresh('lumina'); ev('keydown', 'KeyD'); out.push(['瞬歩も狙いを出す', S.aim === 'D' && p.cds.D === 0]); ev('keyup', 'KeyD'); out.push(['瞬歩は離すと発動', p.cds.D > 0]);
  p = fresh('lumina'); ev('keydown', 'KeyF'); out.push(['治癒（狙いなし）は押した瞬間に発動', S.aim === null && p.cds.F > 0]);
  p = fresh('lumina'); p.cds.Q = 5; ev('keydown', 'KeyQ'); out.push(['クールダウン中は狙いを出さない', S.aim === null]);
  p = fresh('lumina'); ev('keydown', 'KeyQ'); ev('keydown', 'KeyW'); ev('keyup', 'KeyQ'); out.push(['別のキーに替えると、最後のキーだけが有効', S.aim === 'W' && p.cds.Q === 0]); ev('keyup', 'KeyW');
  g.SET.castMode = 'instant';
  p = fresh('lumina'); ev('keydown', 'KeyQ'); out.push(['「すぐ発動」では押した瞬間に発動', S.aim === null && p.cds.Q > 0]);
  g.SET.castMode = 'preview';
  // アイテムの使用
  p = fresh('lumina'); p.items = ['locket']; ev('keydown', 'Digit1'); out.push(['アイテム（誓いのロケット）も狙いを出す', S.aim === 'I0']); ev('keyup', 'Digit1');
  // 通常攻撃の射程：A で表示
  p = fresh('lumina'); ev('keydown', 'KeyA'); out.push(['Aで通常攻撃の射程表示の状態になる', S.amode === true]);
  // 設定の保存
  g.SET.castMode = 'instant'; g.SET.rangeAlways = true; g.saveSettings();
  const saved = JSON.parse(localStorage.getItem('randomChaos.settings')); g.SET.castMode = 'preview'; g.SET.rangeAlways = false; g.saveSettings();
  out.push(['設定が localStorage に保存される', saved.castMode === 'instant' && saved.rangeAlways === true]);
  return out;
});
for (const [m, ok] of keys) if (!ok) bad('操作', m);
console.log(`キー操作：${keys.length} 件`);

// 一時停止画面の設定ボタン
await page.evaluate(() => { __game.randomizePick(); __game.startGame(); __game.chooseAug(0); __game.SET.castMode = 'preview'; __game.SET.rangeAlways = false });
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
const btn = await page.evaluate(() => __game.S.pauseBtns.map(b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, key: b.key, val: b.val })));
if (btn.filter(b => b.key === 'castMode' || b.key === 'rangeAlways').length !== 4) bad('一時停止', 'スキルと射程のボタンが4つ出ていない');
for (const b of btn.filter(b => (b.key === 'castMode' && b.val === 'instant') || (b.key === 'rangeAlways' && b.val === true))) await page.mouse.click(b.x, b.y);
const after = await page.evaluate(() => ({ s: { ...__game.SET }, saved: JSON.parse(localStorage.getItem('randomChaos.settings')), paused: __game.S.paused, moved: !!__game.player.moveTo }));
if (after.s.castMode !== 'instant' || after.s.rangeAlways !== true) bad('一時停止', '設定のボタンで切り替わらない');
if (after.saved?.castMode !== 'instant') bad('一時停止', '切り替えが保存されない');
if (!after.paused || after.moved) bad('一時停止', '設定のクリックで、再開したり移動の指示が出たりした');
await page.screenshot({ path: process.env.AIM_SHOT || 'pause.png' });
await page.keyboard.press('Escape');
await page.evaluate(() => { __game.SET.castMode = 'preview'; __game.SET.rangeAlways = false; __game.saveSettings() });
console.log('一時停止画面の設定：確認');

// 通常攻撃のクリック操作（右クリックで追い続ける／射程が見えているときの左クリック）
await page.evaluate(() => { const g = __game; g.randomizePick(); g.startGame(); g.chooseAug(0); g.SET.rangeAlways = false; for (const h of g.HER) { h.aiT = 1e9; if (h.team !== g.player.team) h.stunT = 1e9 } for (const u of g.units) if (u.kind === 'minion') u.dead = true; g.S.nextWave = 1e9 });
await page.mouse.move(640, 260); await page.waitForTimeout(100);
const place = async fn => page.evaluate(fn);
const foes = () => page.evaluate(() => __game.HER.filter(h => h.team !== __game.player.team).map(h => h.def.id));
// 配置：英雄2体と、より近いミニオン1体を、カーソルの地面の点のまわりに置く
const setup = () => page.evaluate(() => {
  const g = __game, m = g.mouse, p = g.player, es = g.HER.filter(h => h.team !== p.team);
  p.target = null; p.moveTo = null; p.order = null; p.stunT = 0;
  es[0].x = m.wx + 120; es[0].y = m.wy; es[1].x = m.wx - 300; es[1].y = m.wy;
  const mn = g.mkMinion(1 - p.team, 'melee', m.wx + 20, m.wy); mn.hp = mn.maxHp = 1e6; g.S.units.push(mn);
  es[2].x = 4000; es[3].x = 4100; es[4].x = 4200;
  return { hero: es[0].def.id, hero2: es[1].def.id };
});
const clickAt = async (btn) => { await page.mouse.move(641, 260); await page.mouse.click(640, 260, { button: btn }); await page.waitForTimeout(80) };
let ids = await setup(); await clickAt('left');
let r = await page.evaluate(() => ({ t: __game.player.autoAcq === false ? __game.player.target?.kind : null, id: __game.player.target?.def?.id, mv: !!__game.player.moveTo }));
if (r.t) bad('左クリック', '射程が見えていない（Aなし・常時表示オフ）のとき、左クリックで攻撃の指示が出た'); 
await page.evaluate(() => { __game.SET.rangeAlways = true }); ids = await setup(); await clickAt('left');
r = await page.evaluate(() => ({ t: __game.player.target?.kind, id: __game.player.target?.def?.id }));
if (r.t !== 'hero' || r.id !== ids.hero) bad('左クリック', `射程の常時表示オンで、カーソルにいちばん近い敵英雄を狙うはずが ${r.t}/${r.id}（近いミニオンより英雄を優先する）`);
await page.evaluate(() => { const g = __game; for (const h of g.HER) if (h.team !== g.player.team) h.x = 4000; for (const u of g.units) if (u.kind === 'minion') u.dead = true });
await page.evaluate(() => { __game.player.target = null; __game.player.moveTo = null }); await clickAt('left');
r = await page.evaluate(() => ({ t: !!__game.player.target, mv: !!__game.player.moveTo, o: __game.player.order }));
if (r.t || !r.mv) bad('左クリック', '近くに敵がいないとき、その地点へ攻撃移動するはずが、移動の指示が出ていない');
// ミニオンだけが近くにいるときは、ミニオンを狙う
await page.evaluate(() => { const g = __game, m = g.mouse, mn = g.mkMinion(1 - g.player.team, 'melee', m.wx + 50, m.wy); mn.hp = mn.maxHp = 1e6; g.S.units.push(mn) });
await clickAt('left');
r = await page.evaluate(() => ({ t: __game.player.target?.kind }));
if (r.t !== 'minion') bad('左クリック', '近くに英雄がいないとき、ミニオンを狙うはずが ' + r.t);
// 右クリック：敵のうえで1回押すと、その敵を攻撃し続ける
await page.evaluate(() => { __game.SET.rangeAlways = false; for (const u of __game.units) if (u.kind === 'minion') u.dead = true });
ids = await setup();
await page.evaluate(() => { const g = __game, m = g.mouse; for (const u of g.units) if (u.kind === 'minion') u.dead = true; const e = g.HER.find(h => h.team !== g.player.team); e.x = m.wx; e.y = m.wy; e.maxHp = e.hp = 1e7; e.armor = 1e4 });
await page.mouse.move(640, 260); await page.waitForTimeout(100); await page.mouse.move(641, 260); await page.waitForTimeout(100);
const hov = await page.evaluate(() => __game.mouse.hover?.kind);
await page.mouse.click(641, 260, { button: 'right' }); await page.waitForTimeout(60);
await page.evaluate(() => { for (let i = 0; i < 360; i++) __game.update(1 / 60) });
r = await page.evaluate(() => ({ t: __game.player.target?.kind, o: __game.player.order, dead: __game.player.target?.dead }));
if (hov !== 'hero' || r.t !== 'hero' || r.o !== 'attack') bad('右クリック', `敵にカーソルを合わせて右クリックすると、攻撃し続けるはずが hover=${hov} target=${r.t} order=${r.o}`);
console.log('クリック操作：確認');

// 実際に描かれること（画面を撮って、狙いの色が出ているかを数える代わりに、3Dの部品が増えることを確かめる）
const draw = await page.evaluate(async () => {
  const g = __game, S = g.S, C = g.combat;
  g.randomizePick(); g.startGame(); g.chooseAug(0);
  const p = g.player; p.def = g.HEROES.find(d => d.id === 'lumina'); C.computeStats(p, true);
  const frame = () => new Promise(r => requestAnimationFrame(() => r()));
  await frame(); const base = g.glInfo().objects;
  S.aim = 'Q'; await frame(); await frame(); const withAim = g.glInfo().objects;
  S.aim = null; g.SET.rangeAlways = true; await frame(); await frame(); const withRange = g.glInfo().objects;
  g.SET.rangeAlways = false;
  // 敵の予告：相手チームの範囲攻撃も、同じ描画の対象（チームで絞らない）
  const foe = g.HER.find(h => h.team !== p.team);
  g.combat.aoe(foe, p.x, p.y, { r: 150, delay: 1, dmg: 1, color: '#ff0000' });
  const teams = S.aoes.map(a => a.team);
  return { base, withAim, withRange, teams, mine: p.team };
});
if (!(draw.withAim > draw.base)) bad('描画', '狙いを出しても、3Dの部品が増えない');
if (!(draw.withRange > draw.base)) bad('描画', '射程の常時表示で、3Dの部品が増えない');
if (!draw.teams.includes(1 - draw.mine)) bad('描画', '敵のスキルの予告が、予告の一覧に入らない');
console.log('描画の確認：3Dの部品 ' + draw.base + ' → 狙い ' + draw.withAim + ' → 射程 ' + draw.withRange);

await browser.close();
for (const m of ng) console.log('NG ', m);
console.log(`問題 ${ng.length} 件、ページのエラー ${errors.length} 件`);
for (const e of errors.slice(0, 5)) console.log(e);
if (ng.length || errors.length) process.exit(1);
