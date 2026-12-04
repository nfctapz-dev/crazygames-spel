// Usage: node lucky-vault/test/smoke.js [outdir]  (Playwright). Opens the lobby and
// every game on desktop, small landscape and phone sizes, plays rounds, and
// checks the wallet adds up (balance = start + refills - wagered + paid).
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = process.argv[2] || path.join(__dirname, 'shots');
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(8812);
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.argv[3];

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
    await p.goto('http://localhost:8812/');
    await W(1200);
    await p.screenshot({ path: `${out}/${vp.name}-00-lobby.png` });
    const ids = await p.evaluate(() => LV.games.map((g) => g.id));
    for (const id of ids) {
      if (only && id !== only) continue;
      await p.evaluate((id) => LV.openGame(id), id);
      await W(500);
      const click = async (sel, i = 0) => { const els = await p.$$(sel); if (els[i]) await els[i].click({ force: true }); };
      const act = () => click('.action-btn');
      const shot = (s) => p.screenshot({ path: `${out}/${vp.name}-${id}-${s}.png` });
      if (id === 'mines') { await act(); await W(300); for (let i = 0; i < 2; i++) { await click('.tile.hidden', i * 3); await W(250); } await shot('a'); await act(); await W(300); }
      else if (id === 'crash') { await act(); await W(3200); await shot('a'); await act(); await W(400); }
      else if (id === 'hilo') { await act(); await W(400); await click('.hilo-btn.hi'); await W(400); await shot('a'); await act(); }
      else if (id === 'tower') { await act(); await W(300); await click('.tw-row.active .tw-tile'); await W(300); await shot('a'); await act(); }
      else if (id === 'drop') { for (let i = 0; i < 4; i++) { await act(); await W(120); } await W(600); await shot('a'); await W(2000); }
      else if (id === 'blackjack') { await act(); await W(900); await shot('a'); await click('.bj-btn.stand'); await W(3200); }
      else if (id === 'roulette') { await click('.rl-cell', 17); await click('.rl-cell', 45); await click('.rl-cell', 40); await W(200); await shot('a0'); await act(); await W(2500); await shot('a'); await W(4000); }
      else { await act(); await W(id === 'wheel' ? 1200 : 400); await shot('a'); await W(id === 'wheel' ? 3000 : 1200); }
      await shot('b');
      await p.evaluate(() => LV.goLobby());
      await W(400);
    }
    const chk = await p.evaluate(() => { const s = LV.state(); return { bal: s.balance, expect: LV.START + s.refills * LV.REFILL - s.stats.wagered + s.stats.paid, open: Object.keys(s.active), bets: s.stats.bets }; });
    console.log(vp.name, JSON.stringify(chk), 'errors:', errs.length ? errs : 'none');
    await ctx.close();
  }
  await b.close();
  server.close();
})();
