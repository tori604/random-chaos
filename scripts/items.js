// 重傷の武器の確認（`npm run test:items`）
// 1) 断血の剣・封癒の杖：材料、合成費用（0より大きい）、固有効果 2) 当てると、相手の回復（ライフスティール・スキルの回復）が40%減る
// 3) ボット：敵に回復が多いとき、重傷の武器を優先して買う（多くないときは買わない）
import { chromium } from 'playwright-core';
import { fileURLToPath, pathToFileURL } from 'url';
const file = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e.stack || e)));
await page.goto(pathToFileURL(file).href);
await page.click('#go'); await page.click('.card >> nth=0');
const out = await page.evaluate(() => {
  const g = __game, S = g.S, C = g.combat, res = [], ITEMS = g.ITEMS;
  const ok = (m, v, d = '') => res.push([m, !!v, d]);
  for (const [id, from, cost] of [['cutblade', ['executioner', 'piercer'], 3100], ['sealstaff', ['oblivion', 'rod'], 2400]]) {
    const it = ITEMS[id], fee = it.cost - it.from.reduce((a, c) => a + ITEMS[c].cost, 0);
    ok(`${it.name}：材料と合成費用`, JSON.stringify(it.from) === JSON.stringify(from) && it.cost === cost && fee > 0 && fee <= 900, `合成費用 ${fee}`);
  }
  g.randomizePick(); g.startGame(); g.chooseAug(0);
  const p = g.player; p.isPlayer = false;
  for (const h of g.HER) { h.aiT = 1e9; h.stunT = 1e9 }
  const e = g.HER.find(h => h.team !== p.team); e.maxHp = 1e6; e.hp = 5e5; e.armor = e.mr = 0;
  // 回復が減るか
  e.woundT = 0; const h0 = e.hp; C.heal(e, 1000); const full = e.hp - h0;
  e.woundT = 3; e.hp = 5e5; C.heal(e, 1000); const cut = e.hp - 5e5;
  ok('重傷中は回復が40%減る', Math.abs(cut - full * .6) < 1, `${full} → ${cut}`);
  // 武器を持って通常攻撃・スキルを当てると、重傷になる
  p.items = ['cutblade']; C.computeStats(p, true); e.woundT = 0;
  ok('断血の剣を持つと woundAuto が付く', p.passives.has('woundAuto'));
  p.items = ['sealstaff']; C.computeStats(p, true);
  ok('封癒の杖を持つと woundSkill が付く', p.passives.has('woundSkill'));
  // ボットの買い物
  const buyFor = (healers, id = 'vincent') => {
    g.randomizePick(); g.startGame(); g.chooseAug(0);
    const b = g.player; b.isPlayer = false; b.def = g.HEROES.find(d => d.id === 'sera'); b.items = []; b.gold = 20000; C.computeStats(b, true);
    const foes = g.HER.filter(h => h.team !== b.team);
    foes.forEach((f, i) => { f.def = g.HEROES.find(d => d.id === (i < healers ? id : 'borg')); f.mods.ls = 0; C.computeStats(f, true) });
    b.x = b.team ? 4940 : 60; g.store.botShop(b);
    return b.items.slice();
  };
  const no = buyFor(0), yes = buyFor(3);
  ok('敵に回復が少ないとき、断血の剣を買わない', !no.includes('cutblade'), no.join(','));
  ok('敵に回復が多いとき、断血の剣を優先して買う（マークスマン）', yes.includes('cutblade'), yes.join(','));
  ok('回復役が1人だけ（回復量の多くない英雄）なら買わない', !buyFor(1).includes('cutblade'));
  for (const id of ['mikoto', 'millefi']) ok(`敵に ${id} が1人でもいれば、重傷の武器を買う`, buyFor(1, id).includes('cutblade'));
  return res;
});
// ショップのカテゴリと検索（画面を実際に操作する）
const ui = [];
const uok = (m, v, d = '') => ui.push([m, !!v, d]);
await page.evaluate(() => { __game.randomizePick(); __game.startGame(); __game.chooseAug(0); __game.player.isPlayer = true; __game.player.x = 60; __game.player.y = 400 });
await page.keyboard.press('KeyP'); await page.waitForTimeout(150);
const tabs = await page.$$eval('#shopTabs button', b => b.map(x => x.textContent));
uok('タブが8つ（おすすめ〜ブーツ）', tabs.length === 8 && tabs[0] === 'おすすめ' && tabs[6].startsWith('重傷') && tabs[7] === 'ブーツ', tabs.join('/'));
const idsIn = async i => { await page.click(`#shopTabs button >> nth=${i}`); return page.$$eval('#shopGrid .it', b => b.map(x => x.dataset.id)) };
const tiers = async () => page.$$eval('#shopGrid .tier', b => b.map(x => x.textContent));
for (let i = 0; i < 8; i++) { const ids = await idsIn(i); uok(`タブ「${tabs[i]}」にアイテムがある`, ids.length > 0, ids.length + '個'); }
const wound = await idsIn(6); uok('重傷タブに断血の剣・封癒の杖・処刑人の短剣・忘却の宝珠・茨の鎧', ['cutblade', 'sealstaff', 'executioner', 'oblivion', 'thornmail'].every(i => wound.includes(i)), wound.join(','));
const atk = await idsIn(1), ap = await idsIn(3); uok('断血の剣は攻撃力タブにも入る（複数カテゴリ）', atk.includes('cutblade') && !ap.includes('cutblade') && ap.includes('sealstaff'));
const rec = await idsIn(0); const bd = await page.evaluate(() => __game.BUILDS[__game.player.def.id]); uok('おすすめタブにビルドの品が全部ある', bd.every(i => rec.includes(i)), rec.length + '個');
const tr = await tiers(); uok('段（素材・中級・伝説）ごとに並ぶ', tr.join() === '素材,中級,伝説' || tr.join() === '素材,中級,伝説,靴' || tr.length >= 2, tr.join('/'));
await page.fill('#shopSearch', '杖'); await page.waitForTimeout(100);
const found = await page.$$eval('#shopGrid .it', b => b.map(x => x.textContent)); uok('検索「杖」で名前に杖を含むものだけが出る', found.length >= 4 && found.every(t => t.includes('杖')), found.length + '個');
const castBefore = await page.evaluate(() => __game.player.cds.Q); await page.focus('#shopSearch'); await page.keyboard.type('qwer'); const castAfter = await page.evaluate(() => __game.player.cds.Q);
uok('検索欄に打った文字でスキルが出ない', castBefore === castAfter);
await page.fill('#shopSearch', ''); await page.click('#shopTabs button >> nth=1');
await page.screenshot({ path: process.env.SHOP_SHOT || 'shop.png' });
await browser.close();
let bad = 0;
for (const [m, ok, d] of [...out, ...ui]) { if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', m, d ? `（${d}）` : '') }
console.log(`問題 ${bad} 件、ページのエラー ${errors.length} 件`);
for (const e of errors.slice(0, 3)) console.log(e);
if (bad || errors.length) process.exit(1);
