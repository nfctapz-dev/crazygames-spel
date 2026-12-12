// Records gameplay of Axolotl Survivors frame by frame for the store preview videos.
// The page clock is replaced by a virtual one, so every frame is exactly 1/60 s apart no matter how
// long the screenshot takes: the video plays at true game speed and is perfectly smooth.
// Usage: node scripts/axolotl-media/record.js <land|port> <outDir> <query> <frames> [holdFrames] [skipFrames] [eventsJSON] [area] [meta]
//   query: options of test/play.html, e.g. "stage=reef&bot=good&god=1&ff=300&seed=5"
//   holdFrames: how long an upgrade choice stays on screen before the bot picks (0 = never shown)
//   area: sea shown on screen in square units (0 = the game's own; smaller is a closer camera, phones use 330000)
//   meta: level of the permanent upgrades in the save (0-3); a weaker build leaves bigger crowds alive
//   eventsJSON: [[frame, "levelup" | "bosslow" | "hunt"], ...] stages a moment at that saved frame
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [kind = 'land', outDir = '/tmp/vid/clip', query = 'stage=reef&bot=good&god=1&ff=120', framesArg = '600', holdArg = '0', skipArg = '0', eventsArg = '[]', areaArg = '0', metaArg = '3'] = process.argv.slice(2);
const FRAMES = +framesArg, HOLD = +holdArg, SKIP = +skipArg, EVENTS = JSON.parse(eventsArg), AREA = +areaArg, META = +metaArg;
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
  const save = encodeURIComponent(JSON.stringify({ v: 1, plays: 12, coins: 2380, tutorial: true, chars: ['pinky', 'mossy', 'sunny', 'coral', 'inky', 'frosty', 'glowy', 'bluey'], meta: META > 0 ? { vitality: META, power: META, armor: Math.min(2, META), agility: Math.min(2, META), reach: META, wisdom: Math.min(2, META), haste: META, growth: META, recovery: Math.min(2, META), magnet: META } : {} }));
  await page.goto('file://' + path.resolve(__dirname, '../../games/axolotl-survivors/test/play.html') + '?save=' + save + '&' + query);
  const wantsFF = /(^|&)ff=/.test(query);
  await page.waitForFunction((ff) => window.AX && AX.Main && AX.Main.mode === 'run' && AX.G.p && (!ff || (window.TEST && TEST.did)), wantsFF, { timeout: 120000 });
  await page.waitForTimeout(400);
  // steadier steering than the raw bot, and no tutorial hint
  await page.evaluate(([hold, area]) => {
    const T = window.TEST, G = AX.G, think = T.think; let sx = 0, sy = 0, wait = 0;
    if (area > 0) { AX.Render.area = area; AX.Render.resize(); }
    T.think = function (dt) {
      think(dt);
      // "hunt": stay within reach of the boss instead of leading it around the map
      const b = window.__hunt && G.boss && !G.boss.dead ? G.boss : null;
      if (b && G.state === 'play') { const dx = b.x - G.p.x, dy = b.y - G.p.y, d = Math.hypot(dx, dy) || 1, far = Math.min(G.view.w, G.view.h) * 0.3, pull = Math.min(2, Math.max(0, (d - far) / 90)); AX.input.x += (dx / d) * pull; AX.input.y += (dy / d) * pull; const l = Math.hypot(AX.input.x, AX.input.y) || 1; AX.input.x /= l; AX.input.y /= l; }
      const k = 1 - Math.exp(-dt * 7); sx += (AX.input.x - sx) * k; sy += (AX.input.y - sy) * k;
      const l = Math.hypot(sx, sy); if (l > 0.12) { AX.input.x = sx / l; AX.input.y = sy / l; } else { AX.input.x = AX.input.y = 0; }
    };
    // upgrade choices stay up for a moment, then one card is hovered and picked like a player would
    const pick = T.pick; let shown = null;
    T.pick = function () { if (G.state === 'levelup' && hold > 0) return; pick(); };
    const best = () => { let b = 0, bs = -1; G.choices.forEach((c, i) => { const s = c.kind === 'evo' ? 100 : c.kind === 'weapon' ? (c.isNew ? 70 : 50 + c.level) : c.kind === 'passive' ? 30 : 1; if (s > bs) { bs = s; b = i; } }); return b; };
    window.__afterStep = function () {
      if (G.state === 'levelup' && hold > 0) {
        if (G.choices !== shown) { shown = G.choices; wait = 0; }
        wait++;
        const card = document.querySelectorAll('#levelup .card')[best()];
        if (wait === hold - 16 && card) card.classList.add('sel');
        if (wait === hold) AX.UI.pickCard(best());
      } else { wait = 0; shown = null; }
      // without a hold the choice is made before the frame is saved, so the cards never flicker into view
      for (let n = 0; hold <= 0 && G.state === 'levelup' && n < 12; n++) pick();
      if (G.state === 'chest') AX.Game.closeChest();
    };
    AX.UI.hint(null); AX.Main.started = true;
    window.__venable();
  }, [HOLD, AREA]);
  const cdp = await ctx.newCDPSession(page);
  const t0 = Date.now();
  let saved = 0;
  for (let i = 0; i < FRAMES + SKIP; i++) {
    for (const [at, what] of EVENTS) if (at === i - SKIP) await page.evaluate((what) => {
      const G = AX.G, p = G.p;
      // a pearl worth exactly one level, dropped next to the player
      if (what === 'levelup') G.pickups.push({ kind: 'xp', x: p.x + 24, y: p.y, value: p.xpNext - p.xp + 0.5, vx: 0, vy: 0, t: 1, pull: true });
      // the boss is nearly beaten
      if (what === 'bosslow' && G.boss) G.boss.hp = Math.min(G.boss.hp, G.boss.maxHp * 0.045);
      if (what === 'hunt') window.__hunt = true;
    }, what);
    await page.evaluate(() => { window.__vstep(1000 / 60); window.__afterStep(); });
    if (i < SKIP) continue;
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94, clip: { x: 0, y: 0, width: VP.width, height: VP.height, scale: VP.scale } });
    fs.writeFileSync(path.join(outDir, 'f' + String(saved++).padStart(5, '0') + '.jpg'), Buffer.from(shot.data, 'base64'));
    if (saved % 120 === 0) console.log(saved, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's', await page.evaluate(() => 't=' + AX.G.t.toFixed(1) + ' lv ' + AX.G.p.level + ' en ' + AX.G.enemies.length + ' ' + AX.G.state));
  }
  console.log('done', saved, 'frames in', outDir, await page.evaluate(() => 't=' + AX.G.t.toFixed(1) + ' state ' + AX.G.state));
  await browser.close();
})();
