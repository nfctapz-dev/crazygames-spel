// A restless player: taps on random things in the list, on chips on the board and on the hint card, at random
// speeds, and often several times in a row on the same spot. Whatever they do, no thing may lie on the board
// twice (they never carry one there from the list), nothing may be left flying, and no error may show.
//   node test/restless.test.js [rounds] [seed]
// MA_DIR=../../dist/mashup-alchemy runs it against the packed build.
const { chromium } = require('playwright');
const path = require('path');
const serve = require('./serve.js');
const N = +(process.argv[2] || 200), seed0 = +(process.argv[3] || 7);

(async () => {
  const url = (await serve(process.env.MA_DIR || path.join(__dirname, '..'))).url + 'index.html';
  const browser = await chromium.launch();
  let bad = 0;
  for (const [w, h, touch] of [[1280, 720, false], [390, 844, true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.route('**/crazygames-sdk-v3.js', (r) => r.abort());
    await page.goto(url);
    await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 15000 });
    await page.waitForTimeout(300);
    // a diary of what happened, printed when something goes wrong
    await page.evaluate(() => {
      const B = MA.Board, log = (window.__log = []), t0 = performance.now(), at = () => Math.round(performance.now() - t0);
      const short = () => JSON.stringify(B.dump().map((c) => c.key + (c.sel ? '*' : '') + (c.mixing ? ' (mixing)' : c.busy ? ' (busy)' : '')));
      const tapItem = B.tapItem; B.tapItem = function (key) { log.push(at() + ' list tap ' + key + ' | board ' + short()); return tapItem.apply(this, arguments); };
      const mix = MA.Game.mix; MA.Game.mix = function (a, b) { const out = mix.apply(this, arguments); log.push(at() + ' mix ' + a + ' + ' + b + ' = ' + (out ? out.key : 'nothing')); return out; };
      document.getElementById('board').addEventListener('pointerdown', (e) => { const n = e.target.closest('.bchip'); log.push(at() + ' press on ' + (n ? 'chip ' + n.firstChild.dataset.key : 'the board')); }, true);
    });
    let seed = seed0; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const cdp = touch ? await ctx.newCDPSession(page) : null;
    const click = async (x, y) => {
      if (!touch) return page.mouse.click(x, y);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
      await page.waitForTimeout(25);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const closeWindow = async () => {            // a new rank, the hint shop
      if (!(await page.evaluate(() => !document.getElementById('modal').hidden))) return false;
      const btn = await page.$('#modal .btn.yellow, #modal .btn, #modal .x');
      if (btn) await btn.click({ force: true }).catch(() => {});
      await page.waitForTimeout(350);
      return true;
    };
    // the things that lie loose on the board twice (not the ones in the middle of a mix or on their way out)
    const twiceNow = async () => { const rest = (await page.evaluate(() => MA.Board.dump())).filter((c) => !c.busy && !c.own).map((c) => c.key); return rest.filter((k, i) => rest.indexOf(k) !== i); };
    let most = 0, first = null;
    for (let i = 0; i < N && !first; i++) {
      const kind = rnd();
      if (await closeWindow()) continue;
      const target = await page.evaluate(([r1, k]) => {
        const pick = (els) => { if (!els.length) return null; const q = els[Math.floor(r1 * els.length)].getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; };
        const list = document.getElementById('list').getBoundingClientRect();
        if (k < 0.78) return pick(Array.from(document.querySelectorAll('#list .chip')).filter((e) => { const q = e.getBoundingClientRect(); return q.top >= list.top && q.bottom <= list.bottom; }).slice(0, 14));
        if (k < 0.92) return pick(Array.from(document.querySelectorAll('#chips .bchip')));
        const hint = Array.from(document.querySelectorAll('#hintcard:not([hidden]) .chip'));
        return pick(hint.length ? hint : [document.getElementById('btn-hint')]);
      }, [rnd(), kind]);
      if (!target) continue;
      await click(target[0], target[1]);
      // every fourth time the same spot is hit several times in a row
      if (rnd() < 0.25) { const more = 2 + Math.floor(rnd() * 5); for (let j = 0; j < more; j++) { await page.waitForTimeout(30 + rnd() * 120); await click(target[0], target[1]); } }
      await page.waitForTimeout(20 + rnd() * rnd() * 600);
      const dup = await twiceNow();
      if (dup.length) first = { round: i, dup, log: await page.evaluate(() => window.__log.slice(-24)) };
      if (i % 10 === 9) most = Math.max(most, await page.evaluate(() => MA.Board.count()));
    }
    await page.waitForTimeout(1200);
    await closeWindow();
    const end = await page.evaluate(() => ({ keys: MA.Board.keys(), found: MA.Game.count(), mash: MA.Game.mashCount(), flying: document.querySelectorAll('#chips .bchip.fly').length, dom: document.querySelectorAll('#chips .bchip').length, busy: MA.Board.dump().filter((c) => c.busy).length, mixes: MA.Game.S().stats.mixes }));
    const twice = end.keys.filter((k, i) => end.keys.indexOf(k) !== i);
    const good = !errs.length && !first && !twice.length && !end.flying && !end.busy && end.dom === end.keys.length;
    if (!good) bad++;
    console.log(`${w}x${h}${touch ? ' finger' : ' mouse'}, seed ${seed0}: ${N} rounds, ${end.mixes} mixes, found ${end.found} things and ${end.mash} mashups, ${end.keys.length} things on the board at the end (most ${most}), twice ${JSON.stringify(twice)}, still flying ${end.flying}, still busy ${end.busy} ` + (good ? 'OK' : 'FAIL'));
    if (errs.length) console.log('  errors: ' + errs.join(' | '));
    if (end.dom !== end.keys.length) console.log(`  ${end.dom} chips in the page but ${end.keys.length} on the board`);
    if (first) console.log(`  round ${first.round}: twice on the board ${JSON.stringify(first.dup)}\n    ` + first.log.join('\n    '));
    await ctx.close();
  }
  await browser.close();
  console.log(bad ? 'the restless player FAILED' : 'the restless player passed');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
