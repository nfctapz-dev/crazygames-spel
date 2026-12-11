// Smoke test for Lucky Vault (Playwright). Usage: node lucky-vault/test/smoke.js [outdir]
// Plays vault 1, fails vault 8 on purpose, plays the Gold Rush and opens the menus at three screen sizes.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..'); const out = process.argv[2] || require('path').join(__dirname, 'shots');
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(8840);
const W = (ms) => new Promise((r) => setTimeout(r, ms));
// Auto player: taps when the pick is on a pin (or deliberately misses).
const autoplay = (p, missEvery = 0) => p.evaluate((missEvery) => new Promise((done) => {
  let n = 0;
  const iv = setInterval(() => {
    const V = LV.Vault, st = V.state();
    if (V.mode === 'opened' || V.mode === 'failed' || !document.getElementById('panel').hidden) { clearInterval(iv); return done(V.mode); }
    if (V.mode === 'ready') { V.tap(); return; }
    if (V.mode !== 'play' && V.mode !== 'rush') return;
    const on = st.targets.some((t) => Math.abs(Math.atan2(Math.sin(t.a - st.pick), Math.cos(t.a - st.pick))) < st.cfg.win * 0.25);
    if (on) { n++; if (missEvery && n % missEvery === 0) { setTimeout(() => V.tap(), 400); } else V.tap(); }
  }, 8);
}), missEvery);

(async () => {
  const b = await chromium.launch();
  const sizes = [{ name: 'desk', width: 1280, height: 720 }, { name: 'small', width: 800, height: 450 }, { name: 'phone', width: 390, height: 844, mobile: true }];
  for (const vp of sizes) {
    const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && !m.text().includes('Failed to load resource') && errs.push(m.text()));
    await p.route('**/sdk.crazygames.com/**', (r) => r.abort());
    await p.goto('http://localhost:8840/');
    await W(1000);
    await p.screenshot({ path: `${out}/${vp.name}-0-menu.png` });
    await p.click('#btnPlay');
    await W(400);
    await p.screenshot({ path: `${out}/${vp.name}-1-ready.png` });
    await p.mouse.click(vp.width / 2, vp.height / 2);
    await W(700);
    await p.screenshot({ path: `${out}/${vp.name}-2-play.png` });
    const r1 = await autoplay(p);
    await W(600);
    await p.screenshot({ path: `${out}/${vp.name}-3-win.png` });
    // fail path on vault 8
    await p.evaluate(() => LV.app.startLevel(8));
    await W(300);
    await p.evaluate(() => LV.Vault.tap());
    await W(500);
    await p.screenshot({ path: `${out}/${vp.name}-4-v8.png` });
    for (let i = 0; i < 3; i++) { await p.evaluate(() => { const st = LV.Vault.state(); st.pick = st.targets[0].a + Math.PI; LV.Vault.tap(); }); await W(150); }
    await W(300);
    await p.screenshot({ path: `${out}/${vp.name}-5-alarm.png` });
    await W(1400);
    await p.screenshot({ path: `${out}/${vp.name}-6-fail.png` });
    // rush
    await p.evaluate(() => LV.app.startLevel(5));
    await W(300);
    await p.evaluate(() => LV.Vault.tap());
    await W(3000);
    await p.screenshot({ path: `${out}/${vp.name}-7-rush.png` });
    const r2 = await autoplay(p);
    await W(600);
    await p.screenshot({ path: `${out}/${vp.name}-8-rushend.png` });
    await p.evaluate(() => document.querySelector('#panelCard .btn.ghost').click());
    await W(300);
    await p.click('#btnVaults'); await W(400);
    await p.screenshot({ path: `${out}/${vp.name}-9-vaults.png` });
    await p.evaluate(() => document.querySelector('#panelCard .actions .btn').click()); await W(200);
    await p.click('#btnSkins'); await W(400);
    await p.screenshot({ path: `${out}/${vp.name}-a-skins.png` });
    const s = await p.evaluate(() => LV.state());
    console.log(vp.name, r1, r2, JSON.stringify({ unlocked: s.unlocked, coins: s.coins, stars: s.stars }), 'errors:', errs.length ? errs : 'none');
    await ctx.close();
  }
  await b.close(); server.close();
})();
