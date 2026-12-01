// Usage: node neon-dare/test/smoke.js  (Playwright). Plays through the first run,
// the menu, and each minigame with random input; prints errors, saves screenshots.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(__dirname, 'shots'); fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
}).listen(8811);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !m.text().includes('Failed to load resource') && errs.push(m.text()));
  const scene = () => p.evaluate(() => window.__game && window.__game.scene.getScenes(true).map((s) => s.scene.key).join(','));
  const shot = (n) => p.screenshot({ path: path.join(out, n + '.png') });
  await p.goto('http://localhost:8811/'); await p.waitForTimeout(1500);
  console.log('start scene:', await scene()); await shot('01-firstrun-ready');
  await p.waitForTimeout(3000); await shot('02-firstrun-play');
  for (let i = 0; i < 80 && (await scene()) !== 'result'; i++) { await p.keyboard.press(['Space', 'ArrowDown'][i % 2]); await p.waitForTimeout(400); }
  await p.waitForTimeout(1500); console.log('after run:', await scene()); await shot('03-result');
  await p.keyboard.press('Enter'); await p.waitForTimeout(800); console.log('then:', await scene()); await shot('04-menu');
  const games = await p.evaluate(() => ND.games.map((g) => g.meta.id));
  for (const id of games) {
    await p.evaluate(() => { ND.save.data.coins = 5000; Object.keys(ND.save.data.unlocked); });
    await p.evaluate((id) => { const s = window.__game.scene.getScenes(true)[0]; s.scene.start('menu'); }, id);
    await p.waitForTimeout(500);
    await p.evaluate((id) => { const m = window.__game.scene.getScene('menu'); m.openStake(ND.gameById(id)); }, id);
    await p.waitForTimeout(300); await shot('05-stake-' + id);
    await p.keyboard.press('Enter'); await p.waitForTimeout(2500); await shot('06-' + id + '-a');
    await p.keyboard.down('Space');
    for (let i = 0; i < 40 && (await scene()) === id; i++) {
      if (i % 3 === 0) { await p.keyboard.up('Space'); await p.waitForTimeout(150); await p.keyboard.down('Space'); }
      await p.mouse.click(300 + Math.random() * 700, 200 + Math.random() * 400); await p.waitForTimeout(250);
      if (i === 8) await shot('06-' + id + '-b');
    }
    await p.keyboard.up('Space');
    await p.waitForTimeout(2000); console.log(id, '->', await scene()); await shot('07-' + id + '-result');
  }
  console.log('errors:', errs.length ? errs : 'none');
  await b.close(); server.close();
})();
