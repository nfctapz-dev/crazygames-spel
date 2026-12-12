// Records the store preview videos of Mashup Alchemy frame by frame: a scripted player with a visible pointer.
// The page clock is replaced by a virtual one, so every frame is exactly 1/60 s apart no matter how long
// the screenshot takes: the video plays at true speed and is perfectly smooth.
// Usage: node scripts/mashup-media/record.js <land|port> <outDir>
//   land: a 720x405 window saved as 1920x1080, port: a 450x675 window saved as 1080x1620
// Then: python3 scripts/axolotl-media/cut.py <out.mp4> <cover.png> <coverFrames> <fadeFrames> <crf> <outDir>:0:<last>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [kind = 'land', outDir = '/tmp/ma/vid/land'] = process.argv.slice(2);
// a small window shown large: the chips must be readable when the video plays in a thumbnail
const VP = kind === 'port' ? { width: 450, height: 675, scale: 1080 / 450 } : { width: 720, height: 405, scale: 1920 / 720 };
const game = path.resolve(__dirname, '../../games/mashup-alchemy/index.html');

// What the player has found before the video starts, newest first (the list shows the newest on top).
// 45 things: five more make 50, which is a new rank.
const LIST = ['Rainbow', 'Horse', 'Star', 'Fish', 'Metal', 'Life', 'Space', 'Pizza', 'Cat', 'Moon', 'Rocket', 'Volcano', 'Tree', 'Castle', 'Ghost', 'Sun', 'Lizard', 'Bird', 'Egg', 'Human',
  'Cloud', 'Rain', 'Ocean', 'Mountain', 'Flower', 'Animal', 'Sand', 'Stone', 'Lightning', 'Energy', 'Swamp', 'Sky', 'Plant', 'Sea', 'Night', 'Light', 'Time', 'Steam', 'Mud', 'Lava', 'Wind', 'Air', 'Earth', 'Fire', 'Water'];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const SPOT = kind === 'port' ? [0.72, 0.84] : [0.74, 0.76];      // where Space is put down: clear of the messages
const START = kind === 'port' ? [{ k: 'lizard', x: 0.27, y: 0.6 }, { k: 'fire', x: 0.74, y: 0.86 }] : [{ k: 'lizard', x: 0.3, y: 0.4 }, { k: 'fire', x: 0.66, y: 0.68 }];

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
  for (const f of fs.readdirSync(outDir)) if (/^f\d+\.jpg$/.test(f)) fs.unlinkSync(path.join(outDir, f));
  const browser = await chromium.launch({ args: ['--force-color-profile=srgb'] });
  const ctx = await browser.newContext({ viewport: { width: VP.width, height: VP.height }, deviceScaleFactor: VP.scale });
  await ctx.addInitScript(shim);
  const d = new Date(), today = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const save = { v: 1, log: LIST.slice().reverse().map(slug), hints: 3, hintAt: 0, tut: 4, sort: 'new', board: START, wishes: ['robot', 'snowman'], far: 'mermaid', daily: { day: today, key: 'treasure', done: false }, streak: 2, lastDaily: 0,
    stats: { mixes: 96, nothing: 0, time: 540, wishes: 7, hints: 2 }, set: { sfx: false, music: false, dots: true } };
  await ctx.addInitScript((s) => {
    localStorage.setItem('mashup-alchemy-v1', s);
    let seed = 20261212; Math.random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };   // the same sparks and wishes on every run
  }, JSON.stringify(save));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) console.log('console.error', m.text()); });
  await page.route('**/crazygames-sdk-v3.js', (r) => r.abort());
  await page.goto('file://' + game);
  await page.waitForFunction(() => !document.getElementById('boot') && window.MA && MA.Board.count() === 2, null, { timeout: 20000 });
  await page.waitForTimeout(500);
  const found0 = await page.evaluate(() => MA.Game.count());
  if (found0 !== 45) throw new Error('the prepared save should hold 45 things, has ' + found0);

  // the pointer the viewer sees: an arrow on the desktop video, a fingertip dot on the phone video
  await page.evaluate((touch) => {
    const c = document.createElement('div'); c.id = '__cur';
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;will-change:transform;';
    c.innerHTML = touch
      ? '<div style="width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(255,255,255,.42);box-shadow:0 0 0 2.5px rgba(255,255,255,.95),0 2px 10px rgba(0,0,0,.45);transition:transform .08s"></div>'
      : '<svg width="24" height="24" viewBox="0 0 24 24" style="display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))"><path d="M4 2.5v17.2l4.6-4.3 3 6.6 3.1-1.4-3-6.5h6.5z" fill="#fff" stroke="#15103c" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.append(c);
    const ring = document.createElement('div'); ring.id = '__ring';
    ring.style.cssText = 'position:fixed;left:0;top:0;z-index:99998;pointer-events:none;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;border:2.5px solid rgba(255,255,255,.9);opacity:0;';
    document.body.append(ring);
    window.__curAt = (x, y, down) => { c.style.transform = 'translate(' + x + 'px,' + y + 'px)'; if (touch) c.firstChild.style.transform = down ? 'scale(.78)' : 'scale(1)'; };
    window.__click = (x, y) => { ring.style.transform = 'translate(' + x + 'px,' + y + 'px)'; ring.animate([{ opacity: 0.95, scale: '0.35' }, { opacity: 0, scale: '1.25' }], { duration: 360, easing: 'ease-out' }); };
    window.__venable();
  }, kind === 'port');

  const cdp = await ctx.newCDPSession(page);
  let saved = 0, cur = { x: VP.width * 0.52, y: VP.height * (kind === 'port' ? 0.5 : 0.82) }, isDown = false;
  const t0 = Date.now();
  await page.mouse.move(cur.x, cur.y);
  await page.evaluate(([x, y]) => window.__curAt(x, y, false), [cur.x, cur.y]);
  async function frame() {
    await page.evaluate(() => window.__vstep(1000 / 60));
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, clip: { x: 0, y: 0, width: VP.width, height: VP.height, scale: VP.scale } });
    fs.writeFileSync(path.join(outDir, 'f' + String(saved++).padStart(5, '0') + '.jpg'), Buffer.from(shot.data, 'base64'));
    if (saved % 120 === 0) console.log(saved, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  const wait = async (n) => { for (let i = 0; i < n; i++) await frame(); };
  const place = async (x, y) => { cur = { x, y }; await page.mouse.move(x, y); await page.evaluate(([px, py, dn]) => window.__curAt(px, py, dn), [x, y, isDown]); };
  // glides to a point along a slightly bent path, easing in and out
  async function glide(tx, ty, n, bend = 0.12) {
    const sx = cur.x, sy = cur.y, dx = tx - sx, dy = ty - sy, nx = -dy * bend, ny = dx * bend;
    for (let i = 1; i <= n; i++) { const t = i / n, e = t * t * (3 - 2 * t), arc = Math.sin(Math.PI * e); await place(sx + dx * e + nx * arc, sy + dy * e + ny * arc); await frame(); }
  }
  const down = async () => { isDown = true; await page.mouse.down(); await page.evaluate(([x, y]) => { window.__curAt(x, y, true); window.__click(x, y); }, [cur.x, cur.y]); };
  const up = async () => { isDown = false; await page.mouse.up(); await page.evaluate(([x, y]) => window.__curAt(x, y, false), [cur.x, cur.y]); };
  const click = async () => { await down(); await wait(5); await up(); };
  const listAt = async (name) => {
    const r = await page.evaluate((k) => { const b = MA.Panel.rectOf(k), l = document.getElementById('list').getBoundingClientRect(); return b ? { x: b.left + b.width * 0.5, y: b.top + b.height * 0.55, ok: b.top >= l.top && b.bottom <= l.bottom } : null; }, slug(name));
    if (!r || !r.ok) throw new Error(name + ' is not visible in the list');
    return r;
  };
  const chipAt = async (key) => {
    const r = await page.evaluate((k) => { const c = MA.Board.chipOf(k); if (!c) return null; const p = MA.Board.pointOf(c); return { x: p.x, y: p.y, w: c.w, h: c.h }; }, key);
    if (!r) throw new Error(key + ' is not on the board');
    return r;
  };
  const has = (key) => page.evaluate((k) => MA.Game.has(k), key);
  // two taps in the list: the first lands on the board, the second flies into it
  async function tapTwo(a, b, result, hold) {
    let p = await listAt(a); await glide(p.x, p.y, 26); await wait(2); await click(); await wait(13);
    p = await listAt(b); await glide(p.x, p.y, 17); await wait(2); await click();
    await wait(hold);
    if (!(await has(result))) throw new Error(a + ' + ' + b + ' did not make ' + result);
  }
  async function dragOnto(a, b, result, hold) {
    const p = await chipAt(a); await glide(p.x + p.w * 0.12, p.y + 2, 24); await wait(3); await down(); await wait(5);
    const q = await chipAt(b); await glide(q.x + 4, q.y + 2, 30, -0.16); await wait(4); await up();
    await wait(hold);
    if (!(await has(result))) throw new Error(a + ' onto ' + b + ' did not make ' + result);
  }

  // carries a thing from the list to a free place on the board (bx, by: share of the board)
  async function listToBoard(name, bx, by, hold) {
    const p = await listAt(name); await glide(p.x, p.y, 26); await wait(2); await down(); await wait(4);
    const b = await page.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    await glide(b[0] + b[2] * bx, b[1] + b[3] * by, 30, 0.1); await wait(3); await up();
    await wait(hold);
    await chipAt(slug(name));
  }
  // carries a thing from the list onto a chip
  async function listOnto(name, onto, result, hold) {
    const p = await listAt(name); await glide(p.x, p.y, 22); await wait(2); await down(); await wait(4);
    const q = await chipAt(onto); await glide(q.x + 3, q.y + 2, 30, 0.1); await wait(4); await up();
    await wait(hold);
    if (!(await has(result))) throw new Error(name + ' onto ' + onto + ' did not make ' + result);
  }

  // ------------------------------------------------------------ the film
  await wait(26);                                         // the cover fades into this
  await dragOnto('fire', 'lizard', 'dragon', 46);         // Fire + Lizard = Dragon
  await tapTwo('Rainbow', 'Horse', 'unicorn', 40);        // Rainbow + Horse = Unicorn
  await dragOnto('unicorn', 'dragon', 'dragon~unicorn', 50);   // no recipe: a mashup, Unicorn Dragon
  await tapTwo('Star', 'Fish', 'starfish', 42);           // wordplay: Starfish
  await tapTwo('Metal', 'Life', 'robot', 70);             // a wish comes true
  await listToBoard('Space', SPOT[0], SPOT[1], 12);       // carried over from the list
  await listOnto('Life', 'space', 'alien', 84);           // the 50th thing: a new rank (its window opens a moment later)
  const p = await page.evaluate(() => { const b = document.querySelector('#modal .btn.yellow'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (!p) throw new Error('the rank window did not open');
  await wait(40); await glide(p.x + 2, p.y - 1, 34); await wait(70);

  console.log('done', saved, 'frames =', (saved / 60).toFixed(2), 's in', outDir, JSON.stringify(await page.evaluate(() => ({ found: MA.Game.count(), mash: MA.Game.mashCount(), board: MA.Board.keys(), hints: MA.Game.S().hints, rank: MA.Game.rank().cur.name }))));
  await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
