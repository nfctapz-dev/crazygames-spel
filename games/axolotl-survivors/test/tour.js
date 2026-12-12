// Walks through every screen and saves screenshots. Usage: node test/tour.js <outDir> [w] [h] [scale] [touch]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [out = '/tmp/shots', w = '1280', h = '720', scale = '1', touch = ''] = process.argv.slice(2);
  const tag = w + 'x' + h;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale, hasTouch: !!touch, isMobile: !!touch });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  const shot = async (name) => { await page.screenshot({ path: path.join(out, 't-' + tag + '-' + name + '.png') }); };
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto('file://' + path.resolve(__dirname, 'play.html') + '?fresh=1&bot=good&seed=11');
  await wait(900);
  await shot('01-start');
  // the first level-up, cards left open
  await page.evaluate(() => { AX.Main.started = true; TEST.q.set('pick', '0'); let g = 0; while (AX.G.state === 'play' && g++ < 20000) { TEST.think(1 / 30); AX.Game.step(1 / 30); } TEST.bot = null; return AX.G.state; });
  await wait(700); await shot('02-levelup');
  // fast forward to the first treasure chest
  await page.evaluate(() => { TEST.bot = 'good'; TEST.q.set('pick', '1'); AX.Game.choose(0); let g = 0; while (AX.G.chests < 1 && g++ < 40000 && AX.G.state !== 'dead') { TEST.think(1 / 30); if (AX.G.state === 'levelup') TEST.pick(); if (AX.G.state === 'chest') break; AX.Game.step(1 / 30); AX.G.p.hp = AX.G.p.maxHp; } TEST.bot = null; return AX.G.state; });
  await wait(400); await shot('03-chest-closed');
  await wait(2600); await shot('04-chest-open');
  await page.evaluate(() => { AX.Game.closeChest(); });
  await wait(300);
  await page.evaluate(() => { TEST.bot = 'good'; TEST.ff(60); TEST.pick(); TEST.bot = null; AX.Main.pause(); });
  await wait(400); await shot('05-pause');
  const st = await page.evaluate(() => { AX.Main.resume(); TEST.bot = 'good'; TEST.ff(120); TEST.pick(); TEST.pick(); TEST.bot = null; const p = AX.G.p; p.iframes = 0; p.revives = 0; AX.G.hurt(99999); return AX.G.state; });
  if (st !== 'dying') errs.push('kill step left the state at ' + st);
  await wait(700); await shot('06-dying');
  await wait(2600); await shot('07-results');
  await wait(2500); await shot('07-results-late');
  await page.evaluate(() => { AX.UI.act('menu'); });
  await wait(700); await shot('08-menu');
  for (const p of ['axo', 'shop', 'quests', 'settings']) { await page.evaluate((p) => AX.UI.openPanel(p), p); await wait(450); await shot('09-' + p); }
  await page.evaluate(() => { AX.UI.openPanel('quests'); document.querySelector('.tab[data-id="quests"]').click(); });
  await wait(350); await shot('10-quests2');
  await page.evaluate(() => { document.querySelector('.tab[data-id="evo"]').click(); });
  await wait(350); await shot('11-evo');
  await page.evaluate(() => { AX.UI.openPanel(null); document.querySelector('[data-act="stage+"]').click(); });
  await wait(500); await shot('12-menu-locked');
  // a full run to the victory screen, then endless mode
  const v = await page.evaluate(() => { document.querySelector('[data-act="stage-"]').click(); AX.Main.play(); AX.Main.started = true; TEST.q.set('god', '1'); TEST.bot = 'good'; TEST.ff(280); TEST.pick(); TEST.bot = null; return AX.G.state + ' ' + Math.round(AX.G.t); });
  await wait(500); await shot('13-mid-run');
  const v2 = await page.evaluate(() => { TEST.bot = 'good'; let g = 0; while (AX.G.state !== 'victory' && AX.G.state !== 'dead' && g++ < 60) TEST.ff(30); const b = AX.G.boss; TEST.bot = null; return AX.G.state + ' ' + Math.round(AX.G.t); });
  await wait(1200); await shot('14-victory');
  await page.evaluate(() => { const b = document.querySelector('[data-act="endless"]'); if (b) b.click(); });
  await wait(600);
  await page.evaluate(() => { TEST.bot = 'good'; TEST.ff(45); TEST.pick(); TEST.bot = null; });
  await wait(500); await shot('15-endless');
  console.log('states:', st, '|', v, '|', v2);
  if (errs.length) console.log(errs.slice(0, 15).join('\n')); else console.log('no errors');
  await browser.close();
})();
