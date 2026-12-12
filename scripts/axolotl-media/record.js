// Records gameplay of Axolotl Survivors frame by frame for the store preview videos.
// The page clock is replaced by a virtual one, so every frame is exactly 1/60 s apart no matter how
// long the screenshot takes: the video plays at true game speed and is perfectly smooth.
// Usage: node scripts/axolotl-media/record.js <land|port> <outDir> <query> <frames> [holdFrames] [skipFrames]
//   query: options of test/play.html, e.g. "stage=reef&bot=good&god=1&ff=300&seed=5"
//   holdFrames: how long an upgrade choice stays on screen before the bot picks (0 = never shown)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [kind = 'land', outDir = '/tmp/vid/clip', query = 'stage=reef&bot=good&god=1&ff=120', framesArg = '600', holdArg = '0', skipArg = '0'] = process.argv.slice(2);
const FRAMES = +framesArg, HOLD = +holdArg, SKIP = +skipArg;
const VP = kind === 'port' ? { width: 540, height: 810, scale: 2, touch: true } : { width: 1920, height: 1080, scale: 1, touch: false };

// Runs in the page before any game code. Real clock until __venable() is called.
function shim() {
  let on = false, vnow = 0, rafQ = [], rafId = 1, timers = [], tid = 1e6;
  const real = { raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window), now: performance.now.bind(performance), st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window), si: window.setInterval.bind(window), ci: window.clearInterval.bind(window) };
  window.requestAnimationFrame = (cb) => (on ? (rafQ.push([rafId, cb]), rafId++) : real.raf(cb));
  window.cancelAnimationFrame = (id) => { rafQ = rafQ.filter((x) => x[0] !== id); real.caf(id); };
  performance.now = () => (on ? vnow : real.now());
  window.setTimeout = (fn, ms, ...a) => (on ? (timers.push({ id: tid, at: vnow + (ms || 0), fn, a }), tid++) : real.st(fn, ms, ...a));
  window.setInterval = (fn, ms, ...a) => (on ? (timers.push({ id: tid, at: vnow + (ms || 0), fn, a, every: Math.max(1, ms || 0) }), tid++) : real.si(fn, ms, ...a));
  window.clearTimeout = window.clearInterval = (id) => { timers = timers.filter((t) => t.id !== id); real.ct(id); real.ci(id); };
  const started = new WeakMap();
  window.__venable = () => { vnow = real.now(); on = true; };
  window.__vstep = (ms) => {
    vnow += ms;
    for (const t of timers.filter((t) => t.at <= vnow).sort((a, b) => a.at - b.at)) {
      if (t.every) t.at += t.every; else timers = timers.filter((x) => x !== t);
      try { t.fn(...t.a); } catch (e) { console.error(e); }
    }
    const q = rafQ; rafQ = [];
    for (const [, cb] of q) { try { cb(vnow); } catch (e) { console.error(e); } }
    // CSS animations and transitions follow the virtual clock too
    for (const an of document.getAnimations()) {
      let st = started.get(an);
      if (st == null) { st = vnow - (typeof an.currentTime === 'number' && an.currentTime > ms ? an.currentTime : ms); started.set(an, st); }
      const t = vnow - st, end = an.effect ? an.effect.getComputedTiming().endTime : Infinity;
      try { if (isFinite(end) && t >= end) an.finish(); else { an.pause(); an.currentTime = t; } } catch (e) { /* already gone */ }
    }
  };
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb'] });
  const ctx = await browser.newContext({ viewport: { width: VP.width, height: VP.height }, deviceScaleFactor: VP.scale, hasTouch: VP.touch, isMobile: VP.touch });
  await ctx.addInitScript(shim);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text()); });
  const save = encodeURIComponent(JSON.stringify({ v: 1, plays: 12, coins: 2380, tutorial: true, chars: ['pinky', 'mossy', 'sunny', 'coral', 'inky', 'frosty', 'glowy', 'bluey'], meta: { vitality: 3, power: 3, armor: 2, agility: 2, reach: 3, wisdom: 2, haste: 3, growth: 3, recovery: 2, magnet: 3 } }));
  await page.goto('file://' + path.resolve(__dirname, '../../games/axolotl-survivors/test/play.html') + '?save=' + save + '&' + query);
  const wantsFF = /(^|&)ff=/.test(query);
  await page.waitForFunction((ff) => window.AX && AX.Main && AX.Main.mode === 'run' && AX.G.p && (!ff || (window.TEST && TEST.did)), wantsFF, { timeout: 120000 });
  await page.waitForTimeout(400);
  // steadier steering than the raw bot, and no tutorial hint
  await page.evaluate((hold) => {
    const T = window.TEST, G = AX.G, think = T.think; let sx = 0, sy = 0, wait = 0;
    T.think = function (dt) {
      think(dt);
      const k = 1 - Math.exp(-dt * 7); sx += (AX.input.x - sx) * k; sy += (AX.input.y - sy) * k;
      const l = Math.hypot(sx, sy); if (l > 0.12) { AX.input.x = sx / l; AX.input.y = sy / l; } else { AX.input.x = AX.input.y = 0; }
    };
    // upgrade choices stay up for a moment, then the bot picks like a player would
    const pick = T.pick;
    T.pick = function () { if (G.state === 'levelup' && hold > 0) return; pick(); };
    window.__afterStep = function () {
      if (G.state === 'levelup' && hold > 0) { wait++; if (wait >= hold) { wait = 0; pick(); } } else wait = 0;
      if (G.state === 'chest') AX.Game.closeChest();
    };
    AX.UI.hint(null); AX.Main.started = true;
    window.__venable();
  }, HOLD);
  const cdp = await ctx.newCDPSession(page);
  const t0 = Date.now();
  let saved = 0;
  for (let i = 0; i < FRAMES + SKIP; i++) {
    await page.evaluate(() => { window.__vstep(1000 / 60); window.__afterStep(); });
    if (i < SKIP) continue;
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 });
    fs.writeFileSync(path.join(outDir, 'f' + String(saved++).padStart(5, '0') + '.jpg'), Buffer.from(shot.data, 'base64'));
    if (saved % 120 === 0) console.log(saved, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's', await page.evaluate(() => 't=' + AX.G.t.toFixed(1) + ' lv ' + AX.G.p.level + ' en ' + AX.G.enemies.length + ' ' + AX.G.state));
  }
  console.log('done', saved, 'frames in', outDir, await page.evaluate(() => 't=' + AX.G.t.toFixed(1) + ' state ' + AX.G.state));
  await browser.close();
})();
