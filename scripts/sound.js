// 効果音と演出の確認（`npm run test:sound`）
// 1) 「出陣する」を押すと音の準備ができる 2) 全部の効果音が鳴り（無音でない）、割れない
// 3) 出来事ごとに正しい音が出る 4) 見えない敵・遠くの音は鳴らさない 5) 読む側がいなくても出来事がたまり続けない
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

const out = [], ng = [];
const ok = (name, cond, extra = '') => { out.push(name); if (!cond) ng.push(`${name} ${extra}`) };

ok('開始画面では、まだ音の準備をしない', await page.evaluate(() => __game.sound.audioState()) === 'none');
await page.click('#go');
await page.waitForFunction(() => __game.sound.audioState() === 'running', null, { timeout: 3000 }).catch(() => {});
ok('「出陣する」を押すと、音の準備ができる', await page.evaluate(() => __game.sound.audioState()) === 'running');
await page.click('.card >> nth=0');

// 2) 全部の音を書き出して、大きさを調べる
const peaks = await page.evaluate(async () => {
  const res = [];
  for (const [name, [fn]] of Object.entries(__game.sound.SFX)) {
    const c = new OfflineAudioContext(1, 44100 * 2, 44100);
    fn(c.destination);
    const a = (await c.startRendering()).getChannelData(0);
    let p = 0; for (const v of a) p = Math.max(p, Math.abs(v));
    res.push([name, p]);
  }
  return res;
});
for (const [name, p] of peaks) ok(`音「${name}」が鳴り、割れない`, p > .02 && p <= 1, `最大 ${p.toFixed(3)}`);

// 3〜5)
const res = await page.evaluate(async () => {
  const g = __game, S = g.S, C = g.combat, snd = g.sound, out = [];
  const ok = (name, cond, extra = '') => out.push([name, !!cond, extra]);
  const wait = () => new Promise(r => setTimeout(r, 600)); // 同じ音の間引きが解けるまで待つ
  S.paused = true; // ゲームは止めて、出来事を手で起こす
  const p = g.player;
  const e = g.HER.find(h => h.team !== p.team);
  for (const u of g.units) if (u.kind === 'minion') u.dead = true;
  for (const h of g.HER) { h.x = 4500; h.y = 400 }
  for (const h of g.HER) if (h !== p) { h.aiT = 1e9; h.stunT = 1e9 } // 敵と味方のボットは、勝手に動かさない
  p.x = 1500; e.x = 1600; g.update(1 / 60); p.isPlayer = true;
  const run = async fn => {
    await wait(); S.ev.length = 0;
    for (const k in snd.soundStats) delete snd.soundStats[k];
    fn();
    const evs = S.ev.splice(0); snd.playEvents(evs);
    return snd.soundStats;
  };
  const fill = h => { h.hp = h.maxHp; h.dead = false; h.shield = 0 };
  let r = await run(() => { fill(e); C.dealDamage(p, e, 50, 'auto') });
  ok('自分の攻撃が当たると「hit」', r.hit === 1, JSON.stringify(r));
  r = await run(() => { fill(e); C.dealDamage(p, e, 50, 'auto', 'phys', true) });
  ok('クリティカルは「crit」', r.crit === 1, JSON.stringify(r));
  r = await run(() => { fill(e); C.dealDamage(p, e, 50, 'skill') });
  ok('スキルの命中は「hitSkill」', r.hitSkill === 1, JSON.stringify(r));
  r = await run(() => { fill(p); C.dealDamage(e, p, 50, 'auto') });
  ok('自分が受けると「hurt」', r.hurt === 1, JSON.stringify(r));
  r = await run(() => { fill(p); C.dealDamage(e, p, 50, 'dot') });
  ok('継続ダメージは鳴らさない', Object.keys(r).length === 0, JSON.stringify(r));
  r = await run(() => { p.hp = 10; C.heal(p, 500, p) });
  ok('回復は「heal」', r.heal === 1, JSON.stringify(r));
  r = await run(() => C.shieldU(p, 100, 2, p));
  ok('シールドは「shield」', r.shield === 1, JSON.stringify(r));
  r = await run(() => { p.spells = ['flash', 'ghost']; p.cds.D = p.cds.F = 0; p.x = 1500; C.castAbility(p, 'D', 1550, 400); C.castAbility(p, 'F', 1550, 400) });
  ok('瞬歩は「dash」、疾駆は「buff」', r.dash === 1 && r.buff === 1, JSON.stringify(r));
  r = await run(() => { p.def = g.HEROES.find(d => d.id === 'lumina'); p.level = 18; C.computeStats(p, true); p.mp = p.maxMp; p.cds.Q = p.cds.R = 0; p.x = 1500; C.castAbility(p, 'Q', 1900, 400); C.castAbility(p, 'R', 1900, 400) });
  ok('Qは弾の音、Rは「ult」', r.shot === 1 && r.ult === 1, JSON.stringify(r));
  S.projs.length = 0; S.aoes.length = 0;
  r = await run(() => { fill(e); e.flags = {}; e.items = []; e.passives.clear(); C.dealDamage(p, e, 1e6, 'auto') });
  ok('自分が倒すと「kill」', r.kill === 1, JSON.stringify(r));
  r = await run(() => { fill(e); fill(p); p.flags = {}; p.items = []; p.passives.clear(); C.dealDamage(e, p, 1e6, 'auto') });
  ok('自分が倒されると「death」', r.death === 1, JSON.stringify(r));
  // 見えない敵・遠くの音
  fill(p); fill(e); p.x = 1500; p.y = 400;
  p.isPlayer = true;
  e.x = 1600; e.y = 400; g.update(1 / 60);
  r = await run(() => S.ev.push({ k: 'cast', type: 'dash', u: e }));
  ok('見える敵のスキルは鳴る', r.dash === 1, JSON.stringify(r));
  const b = g.BUSHES[0];
  e.revT = 0; e.mark = null; // 直前の攻撃や命中で「見えている」状態が残らないようにする
  e.x = b.x; e.y = b.y; p.x = b.x + 500; p.y = 400; g.update(1 / 60); S.ev.length = 0;
  ok('（草むらの敵は見えない）', !g.canSee(p.team, e));
  r = await run(() => S.ev.push({ k: 'cast', type: 'dash', u: e }, { k: 'attack', u: e, ranged: true }));
  ok('見えない敵の音は鳴らさない', Object.keys(r).length === 0, JSON.stringify(r));
  const ally = g.HER.find(h => h.team === p.team && h !== p);
  r = await run(() => { ally.x = 4900; ally.y = 400; S.ev.push({ k: 'cast', type: 'dash', u: ally }) });
  ok('遠くの味方の音は鳴らさない', Object.keys(r).length === 0, JSON.stringify(r));
  // 読む側がいなくても、たまり続けない
  p.isPlayer = false; S.ev.length = 0; S.paused = false;
  for (const h of g.HER) { h.aiT = 0; h.stunT = 0 }
  for (let i = 0; i < 60 * 240 && !S.over; i++) { if (S.augOpen) g.chooseAug(0); g.update(1 / 60) }
  ok('出来事の記録は上限で止まる', S.ev.length <= 300, String(S.ev.length));
  S.ev.length = 0;
  return out;
});
for (const [name, cond, extra] of res) ok(name, cond, extra);

// 6) 音量の設定：開始画面と一時停止画面で変えられて、保存される
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('randomChaos.settings') || '{}'));
await page.reload(); await page.fill('#volume', '80');
ok('開始画面の音量が保存される', (await saved()).volume === .8);
await page.click('#mute'); ok('開始画面の消音が保存される', (await saved()).mute === true);
await page.reload();
ok('読み込み直しても、音量と消音が残る', await page.evaluate(() => __game.SET.volume === .8 && __game.SET.mute === true && document.getElementById('volume').value === '80'));
await page.click('#mute'); await page.click('#go'); await page.click('.card >> nth=0');
await page.keyboard.press('Escape'); await page.waitForTimeout(150);
const press = async (key, val) => {
  const b = await page.evaluate(([k, v]) => (__game.S.pauseBtns || []).find(r => r.key === k && (v === null || r.val === v)), [key, val]);
  if (b) await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
  await page.waitForTimeout(100);
  return !!b;
};
ok('一時停止画面に音量の＋がある', await press('volume', .9));
ok('一時停止画面で音量が上がる', (await saved()).volume === .9);
await press('mute', null); ok('一時停止画面で消音にできる', (await saved()).mute === true);
await press('mute', null); ok('消音を解除できる', (await saved()).mute === false);

// 7) 買い物・レベルアップ・塔・勝敗の音
await page.keyboard.press('Escape');
const more = await page.evaluate(async () => {
  const g = __game, S = g.S, C = g.combat, snd = g.sound, p = g.player, out = [];
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const clear = () => { for (const k in snd.soundStats) delete snd.soundStats[k] };
  for (const h of g.HER) { h.aiT = 1e9; h.stunT = 1e9 }
  S.nextWave = 1e9; p.gold = 5000; p.x = 100; p.y = 400; clear();
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', bubbles: true }));
  await frame();
  document.querySelector('#shopRec [data-buy], #shopGrid [data-id]').click();
  document.querySelector('#shopTree [data-root]')?.click();
  await frame();
  out.push(['買い物の音', snd.soundStats.buy >= 1, JSON.stringify(snd.soundStats)]);
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', bubbles: true }));
  const tw = g.units.find(u => u.kind === 'tower' && u.team !== p.team && u.tier === 1);
  p.x = tw.x - 300; p.y = tw.y; p.hp = p.maxHp = 1e6; clear();
  for (let i = 0; i < 90; i++) await frame();
  out.push(['塔に狙われた警告と、塔の弾の音', snd.soundStats.towerwarn >= 1 && snd.soundStats.towershot >= 1, JSON.stringify(snd.soundStats)]);
  clear(); C.dealDamage(p, tw, 1e9, 'auto', 'true'); await frame();
  out.push(['塔の破壊の音', snd.soundStats.fall === 1, JSON.stringify(snd.soundStats)]);
  clear(); g.endGame(p.team); await frame();
  out.push(['勝ちの音', snd.soundStats.win === 1, JSON.stringify(snd.soundStats)]);
  return out;
});
for (const [name, cond, extra] of more) ok(name, cond, extra);

// 8) ヒットストップと揺れ（実際のゲームループで確かめる）
await page.reload(); await page.evaluate(() => localStorage.clear()); await page.reload();
await page.click('#go'); await page.click('.card >> nth=0');
const feel = await page.evaluate(async () => {
  const g = __game, S = g.S, C = g.combat, p = g.player, out = [];
  const ok = (n, c, x = '') => out.push([n, !!c, x]);
  const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const key = code => dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  const e = g.HER.find(h => h.team !== p.team);
  for (const h of g.HER) if (h !== p) { h.aiT = 1e9; h.stunT = 1e9; h.x = 4500 }
  p.isPlayer = true; p.x = 100; p.y = 400; S.nextWave = 1e9;
  const die = () => S.ev.push({ k: 'kill', u: e, t: p, assists: [] }); // 自分が倒された出来事
  const st = () => g.feel.feelState();
  const trigger = async () => { await sleep(500); die(); await frame(); return st() };
  let s = await trigger();
  ok('自分が倒されると、止まって揺れる', s.stop > 0 && s.shake > 0, JSON.stringify(s));
  const t0 = S.gameT; await frame(); await frame();
  ok('止まっている間は、ゲームが進まない', S.gameT === t0, `${t0} → ${S.gameT}`);
  await sleep(300);
  ok('止まったあとは、また進む', S.gameT > t0);
  s = await trigger(); await sleep(150); die(); await frame();
  ok('停止が終わってすぐは、続けて止めない', st().stop === 0, JSON.stringify(st()));
  // 途中で一時停止・ショップ・オーグメント選択を開くと、打ち切る。開いている間は起きない
  for (const [name, open, close] of [
    ['一時停止中', () => key('Escape'), () => key('Escape')],
    ['ショップを開いている間', () => key('KeyP'), () => key('KeyP')],
    ['オーグメント選択中', () => { S.augOpen = true }, () => { S.augOpen = false }],
  ]) {
    await trigger(); open(); await frame();
    s = st(); ok(`${name}：開いた時点で、停止と揺れを打ち切る`, s.stop === 0 && s.shake === 0, JSON.stringify(s));
    await sleep(500); die(); await frame(); s = st();
    ok(`${name}は、止まらず揺れない`, s.stop === 0 && s.shake === 0, JSON.stringify(s));
    close(); await frame();
  }
  await sleep(500); key('KeyP'); const t1 = S.gameT; die(); await frame(); await frame(); await frame();
  ok('ショップを開いていても、ゲームは進み続ける', S.gameT > t1); key('KeyP');
  // 設定で切る
  g.SET.hitstop = false; s = await trigger();
  ok('ヒットストップを切ると、止まらず揺れだけ', s.stop === 0 && s.shake > 0, JSON.stringify(s));
  g.SET.hitstop = true; g.SET.shake = false; s = await trigger();
  ok('揺れを切ると、揺れず停止だけ', s.stop > 0 && s.shake === 0, JSON.stringify(s));
  g.SET.shake = null;
  // ほかの人どうしの出来事では起きない
  await sleep(500); S.ev.push({ k: 'kill', u: e, t: g.HER.find(h => h.team === p.team && h !== p), assists: [] }); await frame(); s = st();
  ok('自分が関わらないキルでは起きない', s.stop === 0 && s.shake === 0, JSON.stringify(s));
  // R の命中は、何発当たっても1回の発動につき1回
  S.paused = true;
  p.def = g.HEROES.find(d => d.id === 'lumina'); p.level = 18; C.computeStats(p, true); p.mp = p.maxMp; p.hp = p.maxHp; p.cds.R = 0; p.x = 1500;
  e.x = 1900; e.y = 400; e.maxHp = e.hp = 1e6; e.flags = {}; S.aoes.length = 0; S.ev.length = 0;
  C.castAbility(p, 'R', 1900, 400);
  let ults = 0, hits = 0;
  for (let i = 0; i < 240; i++) { g.update(1 / 60); for (const v of S.ev.splice(0)) if (v.k === 'hit' && v.t === e) { hits++; if (v.ult) ults++ } }
  ok('R の命中の合図は、1回の発動で1回だけ', ults === 1 && hits > 1, `命中 ${hits}、合図 ${ults}`);
  return out;
});
for (const [name, cond, extra] of feel) ok(name, cond, extra);

// 9) OSの「動きを減らす」設定：揺れは最初からオフ。自分でオンにすれば、その選択を保存する
const calm = await browser.newPage({ viewport: { width: 1280, height: 760 }, reducedMotion: 'reduce' });
calm.on('pageerror', e => errors.push(String(e.stack || e)));
await calm.goto(pathToFileURL(file).href); await calm.evaluate(() => localStorage.clear()); await calm.reload();
ok('「動きを減らす」の人は、揺れが最初からオフ', await calm.evaluate(() => !__game.shakeOn() && document.querySelector('#shakeMode [data-m="0"]').classList.contains('on')));
ok('「動きを減らす」の人でも、ヒットストップは初期状態でオン', await calm.evaluate(() => __game.SET.hitstop));
await calm.click('#volume'); 
ok('ほかの設定を変えただけでは、揺れの選択を保存しない', await calm.evaluate(() => { __game.saveSettings(); return JSON.parse(localStorage.getItem('randomChaos.settings')).shake === null }));
await calm.click('#shakeMode [data-m="1"]'); await calm.reload();
ok('自分でオンにすると、読み込み直してもオン', await calm.evaluate(() => __game.shakeOn()));
await calm.close();

console.log(`効果音と演出の確認：${out.length} 件`);
for (const m of ng) console.log('NG ', m);
if (errors.length) console.log('エラー', errors.slice(0, 5));
console.log(`問題 ${ng.length} 件、ページのエラー ${errors.length} 件`);
await browser.close();
process.exit(ng.length || errors.length ? 1 : 0);
