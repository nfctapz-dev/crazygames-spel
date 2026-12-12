// The game against a stand-in for the CrazyGames SDK, and inside a frame on a page that could scroll.
// node test/sdk.test.js
const { chromium } = require('playwright');
const http = require('http'), path = require('path'), fs = require('fs');
const root = path.resolve(process.env.MA_DIR || path.join(__dirname, '..'));   // MA_DIR: the packed build
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.log('  FAIL ' + msg); } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

function serve(handler) { return new Promise((res) => { const s = http.createServer(handler); s.listen(0, '127.0.0.1', () => res(s)); }); }
const gameFiles = (req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); res.end(fs.readFileSync(p));
};

// The stand-in SDK. window.__cgOpts (set before the page loads) shapes how it behaves, window.__cg lists every call.
function mockSdk() {
  const o = Object.assign({ env: 'crazygames', initDelay: 0, ads: 'ok', adDelay: 60, adLength: 250, dataThrows: false, cloud: null, mute: false }, window.__cgOpts || {});
  const calls = (window.__cg = []);
  const log = (name, arg) => calls.push(arg === undefined ? name : name + ':' + arg);
  const store = Object.assign({}, o.cloud || {});
  const settingsListeners = [];
  const settings = { muteAudio: !!o.mute, disableChat: false };
  window.__cgStore = store;
  window.__cgMute = (m) => { settings.muteAudio = m; settingsListeners.forEach((l) => l(settings)); };
  window.CrazyGames = { SDK: {
    get environment() { return o.env; },
    init() { log('init'); return new Promise((r) => setTimeout(r, o.initDelay)); },
    game: {
      loadingStart() { log('loadingStart'); }, loadingStop() { log('loadingStop'); },
      gameplayStart() { log('gameplayStart'); }, gameplayStop() { log('gameplayStop'); }, happytime() { log('happytime'); },
      get settings() { return settings; }, addSettingsChangeListener(l) { settingsListeners.push(l); },
    },
    ad: {
      hasAdblock() { return Promise.resolve(o.ads === 'adblock'); },
      requestAd(type, cb) {
        log('requestAd', type);
        if (o.ads === 'off') return setTimeout(() => cb.adError({ code: 'unfilled', message: 'ads are disabled' }), o.adDelay);
        if (o.ads === 'silent') return;
        setTimeout(() => { log('adStarted', type); cb.adStarted(); setTimeout(() => { log('adFinished', type); cb.adFinished(); }, o.adLength); }, o.adDelay);
      },
    },
    data: {
      getItem(k) { if (o.dataThrows) throw new Error('dataModuleDisabled'); return k in store ? store[k] : null; },
      setItem(k, v) { if (o.dataThrows) throw new Error('dataModuleDisabled'); log('setItem', k); store[k] = String(v); },
      removeItem(k) { delete store[k]; }, clear() { for (const k in store) delete store[k]; },
    },
    user: { isUserAccountAvailable: false, systemInfo: { device: { type: 'desktop' } }, getUser: () => Promise.resolve(null), addAuthListener() {} },
  } };
}

(async () => {
  const game = await serve(gameFiles);
  const gameUrl = 'http://127.0.0.1:' + game.address().port + '/';
  // a host page as tall as three screens, with the game in a frame at the top (another origin: another port)
  const host = await serve((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body style="margin:0;height:3000px;background:#222"><iframe id="g" src="' + gameUrl + '" style="width:960px;height:540px;border:0;display:block" allow="autoplay"></iframe><p style="color:#fff">below the game</p></body>'); });
  const hostUrl = 'http://127.0.0.1:' + host.address().port + '/';
  const browser = await chromium.launch();

  async function open(opts = {}, vp = [1280, 720]) {
    const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] } });
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push('pageerror ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') page.errors.push('console ' + m.text()); });
    await page.route('**/crazygames-sdk-v3.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '(' + mockSdk.toString() + ')();' }));
    await page.addInitScript((o) => { window.__cgOpts = o; }, opts.sdk || {});
    if (opts.local) await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('mashup-alchemy-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(opts.local));
    await page.goto(opts.url || gameUrl);
    const frame = opts.url ? page.frames().find((f) => f.url().startsWith(gameUrl)) || (await (await page.waitForSelector('#g')).contentFrame()) : page.mainFrame();
    await frame.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 20000 });
    await page.waitForTimeout(300);
    return { page, frame, ctx };
  }
  const calls = (f) => f.evaluate(() => window.__cg.slice());
  const st = (f) => f.evaluate(() => ({ found: MA.Game.count(), hints: MA.Game.S().hints, modal: !document.getElementById('modal').hidden, board: MA.Board.keys(), mash: MA.Game.mashCount() }));
  const listPos = (f, key) => f.evaluate((k) => { const r = MA.Panel.rectOf(k); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, key);
  const count = (list, name) => list.filter((c) => c === name).length;
  const save = (keys, extra) => Object.assign({ v: 1, log: keys, hints: 3, hintAt: 0, tut: 4, board: [] }, extra || {});
  const NINE = ['water', 'fire', 'earth', 'air', 'steam', 'mud', 'lava', 'wind', 'heat'];

  // ------------------------------------------------------------ the normal life of a session
  {
    console.log('start, play, windows, saving');
    const { page, frame, ctx } = await open();
    let c = await calls(frame);
    ok(c.join() === 'init,loadingStart,loadingStop', 'start: init, loadingStart, loadingStop and nothing else: ' + c.join());
    await page.waitForTimeout(1300);
    ok(!(await calls(frame)).includes('gameplayStart'), 'no gameplayStart before the player does anything');
    // first touch: mix two things from the list
    await page.mouse.click(...(await listPos(frame, 'earth'))); await page.waitForTimeout(350);
    await page.mouse.click(...(await listPos(frame, 'water'))); await page.waitForTimeout(700);
    c = await calls(frame);
    ok(count(c, 'gameplayStart') === 1 && !c.includes('gameplayStop'), 'the first touch sends gameplayStart once: ' + c.join());
    ok((await st(frame)).found === 5, 'the mix worked');
    await page.waitForTimeout(700);
    c = await calls(frame);
    ok(c.includes('setItem:mashup-alchemy-v1'), 'progress goes to the data module');
    const cloud = await frame.evaluate(() => JSON.parse(window.__cgStore['mashup-alchemy-v1']));
    ok(cloud.v === 1 && cloud.log.includes('mud') && cloud.log.length === 5, 'the cloud save holds the discoveries: ' + JSON.stringify(cloud.log));
    // a window stops play, closing it starts play again
    await page.waitForTimeout(600);
    await page.click('#btn-settings'); await page.waitForTimeout(1300);
    c = await calls(frame);
    ok(c[c.length - 1] === 'gameplayStop' || c.slice(-2).includes('gameplayStop'), 'a window sends gameplayStop: ' + c.slice(-3).join());
    await page.keyboard.press('Escape'); await page.waitForTimeout(1300);
    c = (await calls(frame)).filter((x) => x.startsWith('gameplay'));
    ok(c.join() === 'gameplayStart,gameplayStop,gameplayStart', 'closing it sends gameplayStart: ' + c.join());
    // quick open and close: no flood of calls, and the last word is "playing"
    for (let i = 0; i < 4; i++) { await page.click('#btn-album'); await page.waitForTimeout(80); await page.keyboard.press('Escape'); await page.waitForTimeout(80); }
    await page.waitForTimeout(1500);
    c = (await calls(frame)).filter((x) => x.startsWith('gameplay'));
    ok(c.length <= 5 && c[c.length - 1] === 'gameplayStart', 'fast opening and closing stays calm and ends in play: ' + c.join());
    ok(!(await calls(frame)).some((x) => x.startsWith('requestAd')), 'no ad was asked for so far');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------ cloud save comes back on another device
  {
    console.log('cloud save');
    const { page, frame, ctx } = await open({ sdk: { cloud: { 'mashup-alchemy-v1': JSON.stringify(save(NINE.concat(['brick', 'sky']))) } } });
    const s = await st(frame);
    ok(s.found === 11, 'a save from the data module loads when this browser has none: ' + s.found);
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await ctx.close();
  }
  {
    // the SDK answers late: the game has started from the local save, then takes the bigger cloud save
    const { page, frame, ctx } = await open({ sdk: { initDelay: 4200, cloud: { 'mashup-alchemy-v1': JSON.stringify(save(NINE.concat(['brick', 'sky', 'mist']))) } }, local: save(NINE) });
    let s = await st(frame);
    ok(s.found === 9, 'a slow SDK does not hold the game: it starts from the local save (' + s.found + ')');
    await page.waitForTimeout(2400);
    s = await st(frame);
    ok(s.found === 12, 'when the SDK arrives the bigger cloud save is taken: ' + s.found);
    ok(await frame.evaluate(() => document.querySelectorAll('#list .chip').length === 12), 'the list shows it');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await ctx.close();
  }
  {
    // the data module is switched off: the browser's own storage still works
    const { page, frame, ctx } = await open({ sdk: { dataThrows: true }, local: save(NINE) });
    ok((await st(frame)).found === 9, 'a broken data module falls back to local storage');
    await page.mouse.click(...(await listPos(frame, 'earth'))); await page.waitForTimeout(350);
    await page.mouse.click(...(await listPos(frame, 'earth'))); await page.waitForTimeout(1200);
    const local = await frame.evaluate(() => JSON.parse(localStorage.getItem('mashup-alchemy-v1')));
    ok(local.log.length === 10, 'and still saves there: ' + local.log.length);
    await ctx.close();
  }

  // ------------------------------------------------------------ ads
  {
    console.log('rewarded ad');
    const { page, frame, ctx } = await open({ local: save(NINE, { hints: 0 }) });
    await page.click('#btn-hint'); await page.waitForTimeout(300);
    ok(/Out of hints/.test(await frame.textContent('#modal')) && !!(await frame.$('#modal .btn.yellow')), 'out of hints: the window offers an ad');
    await page.click('#modal .btn.yellow'); await page.waitForTimeout(150);
    ok((await calls(frame)).includes('requestAd:rewarded'), 'the button asks the SDK for a rewarded ad');
    await page.waitForTimeout(700);
    const s = await st(frame);
    ok(s.hints === 3 && !s.modal, 'a finished ad gives 3 hints and closes the window: ' + s.hints);
    await page.waitForTimeout(1300);
    const c = (await calls(frame)).filter((x) => x.startsWith('gameplay'));
    ok(c[c.length - 1] === 'gameplayStart', 'play goes on after the ad: ' + c.join());
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await ctx.close();
  }
  {
    console.log('ads switched off (Basic Launch)');
    const { page, frame, ctx } = await open({ sdk: { ads: 'off' }, local: save(NINE, { hints: 0 }) });
    await page.click('#btn-hint'); await page.waitForTimeout(300);
    await page.click('#modal .btn.yellow'); await page.waitForTimeout(500);
    let s = await st(frame);
    ok(s.hints === 0 && s.modal && /No ad right now/.test(await frame.textContent('#toasts')), 'a refused ad gives nothing and says so');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    // rank up: the window, then a midgame request that is refused, then play goes on
    const step = await frame.evaluate(() => { const k = MA.Mix.ready(MA.Game._debug.flags())[0]; return [MA.Mix.els[MA.Mix.R.a[k]].key, MA.Mix.els[MA.Mix.R.b[k]].key]; });
    await page.mouse.click(...(await listPos(frame, step[0]))); await page.waitForTimeout(350);
    await page.mouse.click(...(await listPos(frame, step[1]))); await page.waitForTimeout(1500);
    s = await st(frame);
    ok(s.found === 10 && s.modal && /New rank/.test(await frame.textContent('#modal')), 'the 10th thing opens the rank window');
    ok((await calls(frame)).includes('happytime'), 'a new rank sends happytime');
    ok(!(await calls(frame)).includes('requestAd:midgame'), 'no ad while the window is open');
    await page.click('#modal .btn.yellow'); await page.waitForTimeout(400);
    ok((await calls(frame)).includes('requestAd:midgame'), 'closing the rank window asks for a midgame ad');
    await page.waitForTimeout(1500);
    const c = (await calls(frame)).filter((x) => x.startsWith('gameplay'));
    ok(c[c.length - 1] === 'gameplayStart', 'a refused midgame ad does not stop the game: ' + c.join());
    await page.mouse.click(...(await listPos(frame, 'fire'))); await page.waitForTimeout(400);
    ok((await st(frame)).board.includes('fire'), 'and the board still answers');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await ctx.close();
  }
  {
    console.log('midgame ad that plays, and one that never answers');
    const { page, frame, ctx } = await open({ sdk: { adLength: 900 }, local: save(NINE) });
    const step = await frame.evaluate(() => { const k = MA.Mix.ready(MA.Game._debug.flags())[0]; return [MA.Mix.els[MA.Mix.R.a[k]].key, MA.Mix.els[MA.Mix.R.b[k]].key]; });
    await page.mouse.click(...(await listPos(frame, step[0]))); await page.waitForTimeout(350);
    await page.mouse.click(...(await listPos(frame, step[1]))); await page.waitForTimeout(1500);
    await page.click('#modal .btn.yellow'); await page.waitForTimeout(500);
    let c = await calls(frame);
    ok(c.includes('adStarted:midgame') && !c.includes('adFinished:midgame'), 'the midgame ad is playing');
    ok(c.filter((x) => x.startsWith('gameplay')).pop() === 'gameplayStop', 'no gameplayStart while the ad plays: ' + c.filter((x) => x.startsWith('gameplay')).join());
    await page.waitForTimeout(1900);
    c = await calls(frame);
    ok(c.includes('adFinished:midgame') && c.filter((x) => x.startsWith('gameplay')).pop() === 'gameplayStart', 'gameplayStart after the ad: ' + c.filter((x) => x.startsWith('gameplay')).join());
    await ctx.close();
    const b = await open({ sdk: { ads: 'silent' }, local: save(NINE) });
    await b.page.mouse.click(...(await listPos(b.frame, step[0]))); await b.page.waitForTimeout(350);
    await b.page.mouse.click(...(await listPos(b.frame, step[1]))); await b.page.waitForTimeout(1500);
    await b.page.click('#modal .btn.yellow'); await b.page.waitForTimeout(5400);
    c = (await calls(b.frame)).filter((x) => x.startsWith('gameplay'));
    ok(c[c.length - 1] === 'gameplayStart', 'an ad request without an answer lets go after a few seconds: ' + c.join());
    await b.ctx.close();
  }
  {
    console.log('adblock and mute');
    const { page, frame, ctx } = await open({ sdk: { ads: 'adblock', mute: true }, local: save(NINE, { hints: 0 }) });
    await page.click('#btn-hint'); await page.waitForTimeout(300);
    ok(/Out of hints/.test(await frame.textContent('#modal')) && !(await frame.$('#modal .btn.yellow')), 'with an ad blocker no ad button is offered');
    await page.keyboard.press('Escape');
    ok(await frame.evaluate(() => window.CG.platformMuted === true), 'the platform mute is read at the start');
    await frame.evaluate(() => window.__cgMute(false));
    ok(await frame.evaluate(() => window.CG.platformMuted === false), 'and follows the platform when it changes');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await ctx.close();
  }

  // ------------------------------------------------------------ inside a frame on a page that can scroll
  {
    console.log('inside a frame');
    const { page, frame, ctx } = await open({ url: hostUrl, local: null });
    const fx = async (key) => { const p = await listPos(frame, key); return p; };   // frame is at 0,0 of the host page
    ok((await st(frame)).found === 4, 'the game starts inside a frame');
    let p = await fx('earth'); await page.mouse.click(p[0], p[1]); await page.waitForTimeout(350);
    p = await fx('water'); await page.mouse.click(p[0], p[1]); await page.waitForTimeout(700);
    ok((await st(frame)).found === 5, 'taps reach the game');
    for (const k of [' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'ArrowLeft', 'ArrowRight']) await page.keyboard.press(k === ' ' ? 'Space' : k);
    await page.waitForTimeout(250);
    ok(await page.evaluate(() => window.scrollY === 0), 'space, arrows and page down do not scroll the host page');
    await page.mouse.move(300, 300); await page.mouse.wheel(0, 400); await page.waitForTimeout(250);
    ok(await page.evaluate(() => window.scrollY === 0), 'the wheel over the board does not scroll the host page');
    p = await fx('earth'); await page.mouse.move(p[0], p[1]); await page.mouse.wheel(0, 400); await page.waitForTimeout(250);
    ok(await page.evaluate(() => window.scrollY === 0), 'the wheel over a short list does not scroll the host page');
    await page.mouse.move(120, 75); await page.mouse.wheel(0, 300); await page.waitForTimeout(250);
    ok(await page.evaluate(() => window.scrollY === 0), 'the wheel over the wishes does not scroll the host page');
    await page.click('#g', { position: { x: 300, y: 400 } });
    await page.keyboard.type('ea'); await page.waitForTimeout(250);
    ok(await frame.evaluate(() => document.activeElement.id === 'search' && document.getElementById('search').value === 'ea'), 'typing goes to the search box: ' + (await frame.evaluate(() => document.getElementById('search').value)));
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    ok((await st(frame)).board.includes('earth'), 'Enter adds the first match');
    await page.keyboard.press('Space'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => window.scrollY === 0), 'a space typed in the search box does not scroll the host page');
    // album open: wheel inside it, then past its end
    await frame.evaluate(() => { document.getElementById('search').blur(); MA.UI.album(0); });
    await page.waitForTimeout(300);
    await page.mouse.move(480, 300);
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 600);
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => window.scrollY === 0), 'the wheel at the end of the album does not scroll the host page');
    ok(page.errors.length === 0, 'no script errors: ' + page.errors.join(' | '));
    await ctx.close();
  }

  await browser.close(); game.close(); host.close();
  console.log(fails ? fails + ' of ' + checks + ' checks FAILED' : 'all ' + checks + ' checks passed');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
