// Drives the real page in a browser: node test/ui.test.js [--shots dir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
// MA_DIR=../../dist/mashup-alchemy runs the same checks against the packed build
const url = 'file://' + path.resolve(process.env.MA_DIR || path.join(__dirname, '..'), 'index.html');
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log('  FAIL ' + msg); } };

async function open(browser, vp, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: 1, hasTouch: !!opts.touch, isMobile: !!opts.touch });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push('pageerror ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) page.errors.push('console ' + m.text()); });
  await page.route('**/crazygames-sdk-v3.js', (r) => r.abort());
  if (opts.save) await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('mashup-alchemy-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(opts.save));
  await page.goto(url);
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 15000 });
  await page.waitForTimeout(300);
  return page;
}
const state = (page) => page.evaluate(() => ({ found: MA.Game.count(), mash: MA.Game.mashCount(), board: MA.Board.keys(), hints: MA.Game.S().hints, hint: MA.Game.S().hint, tut: MA.Game.S().tut, modal: !document.getElementById('modal').hidden, sel: MA.Board.selected() ? MA.Board.selected().key : null, log: MA.Game.list('all').slice() }));
const chipPos = (page, key, nth = 0) => page.evaluate(([k, n]) => { const els = Array.from(document.querySelectorAll('#chips .bchip')).filter((e) => e.firstChild.dataset.key === k); const r = els[n] && els[n].getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, [key, nth]);
const listPos = (page, key) => page.evaluate((k) => { const r = MA.Panel.rectOf(k); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, key);
const boardBox = (page) => page.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
async function drag(page, from, to) { await page.mouse.move(from[0], from[1]); await page.mouse.down(); await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 12, { steps: 5 }); await page.mouse.move(to[0], to[1], { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(320); }
const closeModals = async (page) => { for (let i = 0; i < 4; i++) { if (!(await page.evaluate(() => !document.getElementById('modal').hidden))) return; const b = await page.$('#modal .btn.yellow, #modal .x'); if (b) await b.click(); await page.waitForTimeout(350); } };
// is the grey text in the search box narrower than the box?
const placeholderFits = (page) => page.evaluate(() => { const i = document.querySelector('#search'), cs = getComputedStyle(i), c = document.createElement('canvas').getContext('2d'); c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; return i.placeholder.startsWith('Search') && c.measureText(i.placeholder).width <= i.clientWidth; });
const emptySpot = async (page) => { const [l, t, w, h] = await boardBox(page); return [l + w - 30, t + 30]; };

(async () => {
  const browser = await chromium.launch();

  // ------------------------------------------------------------ desktop, new player
  for (const vp of [[1280, 720], [800, 450], [1920, 1080]]) {
    console.log('desktop ' + vp.join('x'));
    const page = await open(browser, vp);
    let s = await state(page);
    ok(s.found === 4 && s.board.join() === 'water,fire', 'new game starts with 4 things and Water + Fire on the board: ' + JSON.stringify(s.board));
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), 'page does not scroll');
    ok(await page.evaluate(() => ['#rank', '#btn-hint', '#btn-album', '#btn-settings', '#search', '#btn-sort'].every((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width > 10 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })), 'all controls are on screen');
    ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#list .chip')).fontSize) >= 13), 'chip text is at least 13 px');
    ok(await placeholderFits(page), 'the grey text in the search box is not cut off');
    if (shots) await page.screenshot({ path: `${shots}/d${vp[0]}-1-start.png` });

    await drag(page, await chipPos(page, 'water'), await chipPos(page, 'fire'));
    s = await state(page);
    ok(s.found === 5 && s.board.join() === 'steam' && s.tut === 1, 'dragging Water onto Fire gives Steam: ' + JSON.stringify(s.board) + ' tut ' + s.tut);
    ok(await page.evaluate(() => !!document.querySelector('#toasts .toast.big')), 'a discovery message shows');

    // tap two in the list: they mix, and nothing stays chosen
    await page.mouse.click(...(await listPos(page, 'earth'))); await page.waitForTimeout(350);
    s = await state(page);
    ok(s.sel === 'earth' && s.board.includes('earth'), 'a tapped thing lands on the board and is chosen');
    await page.mouse.click(...(await listPos(page, 'water'))); await page.waitForTimeout(500);
    s = await state(page);
    ok(s.board.includes('mud') && !s.board.includes('earth') && s.sel === null && s.found === 6, 'the second tap mixes them: ' + JSON.stringify(s.board));

    // tap a chip on the board, then another one
    await page.mouse.click(...(await chipPos(page, 'steam'))); await page.waitForTimeout(150);
    ok((await state(page)).sel === 'steam', 'tapping a chip chooses it');
    await page.waitForTimeout(250);
    await page.mouse.click(...(await chipPos(page, 'mud'))); await page.waitForTimeout(550);
    s = await state(page);
    ok(s.board.length === 1 && !s.board.includes('steam'), 'tapping a second chip mixes the two: ' + JSON.stringify(s.board));
    const made = s.board[0];

    // double click copies
    await page.waitForTimeout(400);
    await page.mouse.dblclick(...(await chipPos(page, made))); await page.waitForTimeout(350);
    s = await state(page);
    ok(s.board.filter((k) => k === made).length === 2, 'double click makes a copy: ' + JSON.stringify(s.board));

    // drag a chip onto the list: gone
    const lp = await page.evaluate(() => { const r = document.getElementById('list').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.7]; });
    await drag(page, await chipPos(page, made, 1), lp);
    s = await state(page);
    ok(s.board.filter((k) => k === made).length === 1, 'dragging a chip to the list removes it');

    // drag from the list to the board, then onto a chip
    const [bl, bt, bw, bh] = await boardBox(page);
    await drag(page, await listPos(page, 'air'), [bl + bw * 0.2, bt + bh * 0.75]);
    s = await state(page);
    ok(s.board.includes('air'), 'dragging from the list puts the thing on the board: ' + JSON.stringify(s.board));
    await drag(page, await listPos(page, 'air'), await chipPos(page, 'air'));
    s = await state(page);
    ok(s.board.includes('wind') && !s.board.includes('air'), 'dragging from the list onto a chip mixes: ' + JSON.stringify(s.board));
    ok(await page.evaluate(() => Array.from(document.querySelectorAll('#chips .bchip')).every((e) => { const r = e.getBoundingClientRect(), b = document.getElementById('board').getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; })), 'every chip is inside the board');

    // right click shows the card, Escape closes it
    await page.mouse.click(...(await chipPos(page, 'wind')), { button: 'right' }); await page.waitForTimeout(300);
    ok((await state(page)).modal && (await page.textContent('#modal h3')) === 'Wind', 'right click opens the card of the thing');
    if (shots && vp[0] === 1280) await page.screenshot({ path: `${shots}/d${vp[0]}-2-info.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    ok(!(await state(page)).modal, 'Escape closes the card');

    // search by typing anywhere, Enter adds the first match
    await page.mouse.click(...(await emptySpot(page)));
    await page.keyboard.type('wat'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => document.activeElement.id === 'search' && document.activeElement.value === 'wat'), 'typing goes to the search box');
    ok(await page.evaluate(() => Array.from(document.querySelectorAll('#list .chip')).map((c) => c.dataset.key).join() === 'water'), 'the list shows only matches');
    await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    ok((await state(page)).board.includes('water'), 'Enter adds the first match to the board');
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => document.getElementById('search').value === '' && document.querySelectorAll('#list .chip').length >= 7), 'Escape clears the search');
    await page.mouse.click(...(await emptySpot(page)));

    // sorting and filters
    await page.click('#btn-sort'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => { const n = Array.from(document.querySelectorAll('#list .chip .n')).map((x) => x.textContent); return n.join() === n.slice().sort().join(); }), 'A-Z sorts by name');
    await page.click('#btn-sort');
    await page.click('#filters .filter[data-id="mash"]'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => !!document.querySelector('#list .empty')), 'the mashup filter is empty at first');
    await page.click('#filters .filter[data-id="all"]');

    // a hint, and doing what it says
    const before = await state(page);
    await page.click('#btn-hint'); await page.waitForTimeout(300);
    s = await state(page);
    ok(s.hints === before.hints - 1 && s.hint && await page.evaluate(() => !document.getElementById('hintcard').hidden), 'a hint costs one and shows a card');
    ok(!(await page.textContent('#hintcard')).includes('null'), 'the hint card has no stray text');
    await page.click('#btn-hint'); await page.waitForTimeout(200);
    ok((await state(page)).hints === s.hints, 'asking again shows the same hint for free');
    if (shots && vp[0] !== 1920) await page.screenshot({ path: `${shots}/d${vp[0]}-3-hint.png` });
    await page.click('#hintcard .chip >> nth=0'); await page.waitForTimeout(400);
    await page.click('#hintcard .chip >> nth=1'); await page.waitForTimeout(600);
    const after = await state(page);
    ok(after.found === s.found + 1 && !after.hint && await page.evaluate(() => document.getElementById('hintcard').hidden), 'tapping the two hinted things finds something new and the card goes away');
    await closeModals(page);

    // album and an unknown thing
    await page.click('#btn-album'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.querySelectorAll('#modal .tab').length === 15 && document.querySelectorAll('#modal .grid .chip').length === 87), 'the album lists the 87 elements of the first theme');
    if (shots && vp[0] === 800) await page.screenshot({ path: `${shots}/d${vp[0]}-4-album.png` });
    await page.click('#modal .tab >> nth=4'); await page.waitForTimeout(200);
    ok(await page.evaluate(() => document.querySelectorAll('#modal .grid .chip.unknown').length === 231), 'the animal tab shows 231 shapes');
    await page.click('#modal .grid .chip.unknown >> nth=0'); await page.waitForTimeout(250);
    ok((await page.textContent('#modal h3')) === '???', 'an unknown thing does not give its name away');
    await page.keyboard.press('Escape');

    // settings
    await page.click('#btn-settings'); await page.waitForTimeout(250);
    await page.click('#modal .rowbtn >> nth=1'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => MA.Game.S().set.music === false), 'the music switch works');
    if (shots && vp[0] === 800) await page.screenshot({ path: `${shots}/d${vp[0]}-5-settings.png` });
    await page.keyboard.press('Escape');
    await page.click('#rank'); await page.waitForTimeout(250);
    ok(await page.evaluate(() => document.querySelectorAll('#modal .rankrow').length === 13), 'the rank window lists 13 ranks');
    if (shots && vp[0] === 800) await page.screenshot({ path: `${shots}/d${vp[0]}-6-ranks.png` });
    await page.keyboard.press('Escape');

    // keys must not scroll, and the board survives a reload
    await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown');
    ok(await page.evaluate(() => scrollY === 0 && document.scrollingElement.scrollTop === 0), 'space and arrows do not scroll the page');
    s = await state(page);
    await page.waitForTimeout(1100);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('boot')); await page.waitForTimeout(300);
    const s2 = await state(page);
    ok(s2.found === s.found && s2.board.slice().sort().join() === s.board.slice().sort().join() && s2.hints === s.hints, 'progress and the board come back after a reload: ' + JSON.stringify(s2.board) + ' vs ' + JSON.stringify(s.board));
    ok(await page.evaluate(() => MA.Game.S().set.music === false), 'settings come back after a reload');

    // resize keeps chips inside
    await page.setViewportSize({ width: 700, height: 420 }); await page.waitForTimeout(300);
    ok(await page.evaluate(() => Array.from(document.querySelectorAll('#chips .bchip')).every((e) => { const r = e.getBoundingClientRect(), b = document.getElementById('board').getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; })), 'chips stay inside the board after a resize');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await page.context().close();
  }

  // ------------------------------------------------------------ ranks, wishes, empty hints (prepared save)
  {
    console.log('ranks, wishes and the hint shop');
    const page = await open(browser, [1280, 720], { save: { v: 1, log: ['water', 'fire', 'earth', 'air', 'steam', 'mud', 'lava', 'wind', 'heat'], hints: 0, hintAt: 0, tut: 4, board: [] } });
    let s = await state(page);
    ok(s.found === 9 && s.board.length === 0 && s.hints === 0, 'a saved game loads: ' + s.found);
    await page.click('#btn-hint'); await page.waitForTimeout(300);
    ok(s.modal === false && (await state(page)).modal && /Out of hints/.test(await page.textContent('#modal')), 'no hints left opens the hint window');
    ok(!(await page.$('#modal .btn.yellow')), 'no ad button without the platform');
    await page.keyboard.press('Escape');
    // find the 10th thing: rank up
    const step = await page.evaluate(() => { const k = MA.Mix.ready(MA.Game._debug.flags())[0]; return [MA.Mix.els[MA.Mix.R.a[k]].key, MA.Mix.els[MA.Mix.R.b[k]].key]; });
    await page.mouse.click(...(await listPos(page, step[0]))); await page.waitForTimeout(350);
    await page.mouse.click(...(await listPos(page, step[1]))); await page.waitForTimeout(1500);
    s = await state(page);
    ok(s.found === 10 && s.modal && /New rank/.test(await page.textContent('#modal')) && s.hints === 2, 'the 10th thing gives a new rank and 2 hints');
    if (shots) await page.screenshot({ path: `${shots}/x-rank.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    ok((await state(page)).modal, 'the rank window only closes with its button');
    await page.click('#modal .btn.yellow'); await page.waitForTimeout(300);
    ok(!(await state(page)).modal, 'the button closes it');
    // make a wish come true by following hints
    await page.evaluate(() => MA.Game.addHints(12));
    const wish = await page.evaluate(() => MA.Game.wishList().find((w) => w.kind === 'wish').key);
    await page.click('#wishes .wish[data-kind="wish"] >> nth=0'); await page.waitForTimeout(250);
    ok(/Wish/.test(await page.textContent('#modal .sheet-title')), 'a wish opens its window');
    await page.click('#modal .btn.yellow'); await page.waitForTimeout(300);
    for (let i = 0; i < 6 && !(await page.evaluate((k) => MA.Game.has(k), wish)); i++) {
      if (!(await page.evaluate(() => !!MA.Game.S().hint))) { await page.evaluate((k) => MA.UI.hint(k), wish); await page.waitForTimeout(200); }
      await page.click('#hintcard .chip >> nth=0'); await page.waitForTimeout(400);
      await page.click('#hintcard .chip >> nth=1'); await page.waitForTimeout(700);
      await closeModals(page);
    }
    ok(await page.evaluate((k) => MA.Game.has(k), wish), 'following hints makes the wish come true');
    await page.waitForTimeout(1200);
    ok(await page.evaluate((k) => !MA.Game.wishList().some((w) => w.key === k) && MA.Game.wishList().filter((w) => w.kind === 'wish').length === 2, wish), 'a new wish takes its place');
    ok(await page.evaluate(() => document.querySelectorAll('#wishes .wish').length === MA.Game.wishList().length), 'the wish row matches the wishes');
    // a mashup
    await page.evaluate(() => MA.Board.clear());
    const pair = await page.evaluate(() => { const els = MA.Game.list('els'); for (const a of els) for (const b of els) { const r = MA.Mix.combine(a, b); if (r && r.how === 'mash') return [a, b, MA.Mix.get(r.key).name]; } return null; });
    await page.mouse.click(...(await listPos(page, pair[0]))); await page.waitForTimeout(350);
    await page.mouse.click(...(await listPos(page, pair[1]))); await page.waitForTimeout(600);
    s = await state(page);
    ok(s.mash === 1 && await page.evaluate(() => !!document.querySelector('#chips .chip.mash')), 'two things without a recipe make a mashup: ' + pair[2]);
    await page.waitForTimeout(1500);
    ok(await page.evaluate(() => { const t = document.querySelector('#toasts .toast.tip'); return !!t && /mashup/.test(t.textContent) && t.getBoundingClientRect().right <= document.getElementById('board').getBoundingClientRect().right + 1; }) && (await page.evaluate(() => MA.Game.S().seen & 1)) === 1, 'the first mashup explains itself once');
    if (shots) await page.screenshot({ path: `${shots}/x-mashup.png` });
    await page.click('#filters .filter[data-id="mash"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => document.querySelectorAll('#list .chip.mash').length === 1), 'the mashup filter lists it');
    // the filter for things that can still make something new, the note in the rank window and the hint nudge
    await page.click('#filters .filter[data-id="hot"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => { const n = document.querySelectorAll('#list .chip'); return n.length > 0 && Array.from(n).every((c) => MA.Game.isHot(c.dataset.key)); }), 'the "can make new" filter only lists things with a new recipe in reach');
    await page.click('#rank'); await page.waitForTimeout(250);
    ok(await page.evaluate(() => { const p = document.querySelector('#modal .reach'); return !!p && p.textContent.includes(String(MA.Game.readyNow())); }), 'the rank window says how many new things are in reach');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await page.evaluate(() => { MA.Game.S().hint = null; MA.UI.hintCard(); MA.UI.nudge(60); });
    ok(await page.evaluate(() => document.getElementById('btn-hint').classList.contains('nudge')), 'the hint button glows after a quiet while');
    await page.click('#btn-hint', { force: true }); await page.waitForTimeout(250);   // the button is moving: no wait for it to stand still
    ok(await page.evaluate(() => !document.getElementById('btn-hint').classList.contains('nudge') && !!MA.Game.S().hint), 'taking the hint stops the glow');
    await page.click('#filters .filter[data-id="all"]'); await page.waitForTimeout(150);
    // start over
    await page.click('#btn-settings'); await page.waitForTimeout(200);
    await page.click('#modal .rowbtn >> nth=4'); await page.waitForTimeout(200);
    await page.click('#modal .btn.red'); await page.waitForTimeout(400);
    s = await state(page);
    ok(s.found === 4 && s.mash === 0 && s.board.join() === 'water,fire' && s.tut === 0, 'starting over wipes everything');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await page.context().close();
  }

  // ------------------------------------------------------------ a long list in a narrow panel
  for (const [vp, touch] of [[[800, 450], false], [[640, 360], false], [[844, 390], true], [[667, 375], true]]) {
    console.log('long list ' + vp.join('x') + (touch ? ' touch' : ''));
    const page = await open(browser, vp, { touch });
    await page.evaluate(() => { MA.Game.S().log = MA.Mix.els.map((e) => e.key).slice(0, 1240); MA.Game.S().tut = 4; MA.Panel.refresh(false); MA.UI.refresh(); });
    await page.waitForTimeout(250);
    ok(await placeholderFits(page), 'with 1,240 things the grey text in the search box is not cut off: ' + (await page.evaluate(() => document.querySelector('#search').placeholder)));
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), 'page does not scroll');
    ok(await page.evaluate(() => ['#rank', '#btn-hint', '#btn-album', '#btn-settings', '#search', '#btn-sort'].every((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width > 10 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })), 'all controls are on screen');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await page.context().close();
  }

  // ------------------------------------------------------------ phones
  for (const vp of [[390, 844], [844, 390]]) {
    console.log('touch ' + vp.join('x'));
    const page = await open(browser, vp, { touch: true });
    const cdp = await page.context().newCDPSession(page);
    const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) });
    const tap = async (p) => { await touch('touchStart', [p]); await page.waitForTimeout(40); await touch('touchEnd', []); await page.waitForTimeout(420); };
    const swipe = async (a, b, hold = 0, steps = 8) => { await touch('touchStart', [a]); if (hold) await page.waitForTimeout(hold); for (let i = 1; i <= steps; i++) { await touch('touchMove', [[a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps]]); await page.waitForTimeout(16); } await touch('touchEnd', []); await page.waitForTimeout(350); };
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), 'page does not scroll');
    ok(await page.evaluate(() => ['#rank', '#btn-hint', '#btn-album', '#btn-settings', '#search', '#btn-sort'].every((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width > 10 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })), 'all controls are on screen');
    ok(await page.evaluate(() => document.querySelector('#list .chip').getBoundingClientRect().height >= 30), 'chips are tall enough for a finger');
    ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#search')).fontSize) >= 16), 'the search text is at least 16 px, so an iPhone does not zoom the page when it gets the focus');
    ok(await placeholderFits(page), 'the grey text in the search box is not cut off');
    if (shots) await page.screenshot({ path: `${shots}/t${vp[0]}-1-start.png` });
    await swipe(await chipPos(page, 'water'), await chipPos(page, 'fire'));
    let s = await state(page);
    ok(s.found === 5 && s.board.join() === 'steam', 'finger drag mixes: ' + JSON.stringify(s.board));
    await tap(await listPos(page, 'earth'));
    await tap(await listPos(page, 'water'));
    s = await state(page);
    ok(s.board.includes('mud') && s.found === 6, 'two taps in the list mix: ' + JSON.stringify(s.board));
    // hold a thing in the list, then carry it to the board
    const [bl, bt, bw, bh] = await boardBox(page);
    await swipe(await listPos(page, 'air'), [bl + bw * 0.25, bt + bh * 0.3], 320);
    s = await state(page);
    ok(s.board.includes('air'), 'hold and drag carries a thing from the list to the board: ' + JSON.stringify(s.board));
    // carry one onto a chip
    await swipe(await listPos(page, 'fire'), await chipPos(page, 'air'), 320);
    s = await state(page);
    ok(!s.board.includes('air') && s.board.length === 3, 'carrying a thing onto a chip mixes them: ' + JSON.stringify(s.board));
    // a quick swipe over the list is a scroll, not a tap
    const n = s.board.length, lp = await listPos(page, 'water');
    await swipe(lp, [lp[0], lp[1] - 60], 0, 5);
    ok((await state(page)).board.length === n, 'a swipe over the list adds nothing');
    // a touch outside the search box takes the focus away, which closes the on-screen keyboard
    const searchPos = () => page.evaluate(() => { const r = document.querySelector('#search').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const focused = () => page.evaluate(() => document.activeElement && document.activeElement.id);
    await tap(await searchPos());
    ok((await focused()) === 'search', 'a tap on the search box gives it the focus');
    await touch('touchStart', [await chipPos(page, 'steam')]); await page.waitForTimeout(60);
    ok((await focused()) !== 'search', 'touching a chip on the board takes the focus from the search box');
    await touch('touchEnd', []); await page.waitForTimeout(450);
    if ((await state(page)).sel) { await tap(await chipPos(page, 'steam')); }
    await tap(await searchPos());
    const before = (await state(page)).board.length;
    await tap(await listPos(page, 'water'));
    ok((await focused()) !== 'search' && (await state(page)).board.length === before + 1, 'tapping a thing in the list adds it and takes the focus from the search box');
    await page.evaluate(() => MA.Board.deselect());
    await page.waitForTimeout(350);
    // long press on a chip shows its card
    const cp = await chipPos(page, 'steam');
    await touch('touchStart', [cp]); await page.waitForTimeout(750); await touch('touchEnd', []); await page.waitForTimeout(300);
    ok((await state(page)).modal && (await page.textContent('#modal h3')) === 'Steam', 'a long press opens the card');
    if (shots) await page.screenshot({ path: `${shots}/t${vp[0]}-2-info.png` });
    await tap(await page.evaluate(() => { const r = document.querySelector('#modal .x').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
    ok(!(await state(page)).modal, 'the close button closes it');
    // turning the phone keeps the chips on the board and the controls on screen
    await page.setViewportSize({ width: vp[1], height: vp[0] }); await page.waitForTimeout(350);
    ok(await page.evaluate(() => Array.from(document.querySelectorAll('#chips .bchip')).every((e) => { const r = e.getBoundingClientRect(), b = document.getElementById('board').getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; })), 'after turning the phone every chip is still inside the board');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight && ['#rank', '#btn-hint', '#btn-album', '#btn-settings', '#search', '#btn-sort'].every((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width > 10 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })), 'after turning the phone all controls are on screen and the page does not scroll');
    ok(await placeholderFits(page), 'after turning the phone the grey text in the search box is not cut off');
    if (shots) await page.screenshot({ path: `${shots}/t${vp[0]}-2b-turned.png` });
    await page.setViewportSize({ width: vp[0], height: vp[1] }); await page.waitForTimeout(350);
    await tap(await page.evaluate(() => { const r = document.querySelector('#btn-album').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
    ok((await state(page)).modal, 'the album opens with a tap');
    if (shots) await page.screenshot({ path: `${shots}/t${vp[0]}-3-album.png` });
    ok(await page.evaluate(() => { const r = document.querySelector('#modal .sheet').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), 'the album fits the screen');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await page.context().close();
  }

  await browser.close();

  // ------------------------------------------------------------ sound on a touch screen
  // A browser lets sound start only after a real touch, and a finger counts once it lifts.
  // Nothing is run inside the page before the tap here, because that would count as a touch too.
  {
    console.log('sound after the first tap');
    const strict = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] });
    for (const kind of ['finger', 'mouse']) {
      const ctx = await strict.newContext({ viewport: { width: 390, height: 844 }, hasTouch: kind === 'finger', isMobile: kind === 'finger' });
      const page = await ctx.newPage();
      await page.route('**/crazygames-sdk-v3.js', (r) => r.abort());
      await page.goto(url);
      await page.waitForTimeout(4500);                            // the start screen is gone by now
      if (kind === 'finger') {
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 330, id: 1 }] });
        await page.waitForTimeout(50);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else await page.mouse.click(200, 330);
      await page.waitForTimeout(400);
      const body = await page.$('body');
      const st = await body.evaluate(() => ({ boot: !!document.getElementById('boot'), audio: MA.Audio.state() }));
      ok(!st.boot, 'the game has started');
      ok(st.audio === 'running', 'the sound runs after the first ' + (kind === 'finger' ? 'tap' : 'click') + ': ' + st.audio);
      await ctx.close();
    }
    await strict.close();
  }

  console.log(fails ? fails + ' of ' + checks + ' checks FAILED' : 'all ' + checks + ' checks passed');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
