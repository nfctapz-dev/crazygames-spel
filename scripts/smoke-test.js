// Usage: node scripts/smoke-test.js [game ...]  (needs Playwright)
// Serves games/, loads each game, plays with random input for a few seconds,
// reports page errors and saves screenshots to dist/shots/.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'games');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(8799);
(async () => {
  const games = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(root).filter((g) => fs.existsSync(path.join(root, g, 'index.html')));
  fs.mkdirSync(path.join(__dirname, '..', 'dist', 'shots'), { recursive: true });
  const shots = path.join(__dirname, '..', 'dist', 'shots');
  const browser = await chromium.launch();
  let failed = 0;
  for (const g of games) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`http://localhost:8799/${g}/`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${shots}/${g}-1.png` });
    for (let i = 0; i < 25; i++) {
      const x = 100 + Math.random() * 1080, y = 100 + Math.random() * 520;
      await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(60);
      await page.mouse.move(x + 50, y + 30); await page.mouse.up();
      await page.keyboard.press(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', 'ArrowDown'][i % 5]);
      await page.waitForTimeout(120);
    }
    await page.screenshot({ path: `${shots}/${g}-2.png` });
    const scene = await page.evaluate(() => window.__game && window.__game.scene.getScenes(true).map((s) => s.scene.key).join(','));
    if (errs.length) failed++;
    console.log(`${errs.length ? 'FAIL' : 'ok  '} ${g} [scene: ${scene}]${errs.length ? '\n   ' + errs.join('\n   ') : ''}`);
    await page.close();
  }
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})();
