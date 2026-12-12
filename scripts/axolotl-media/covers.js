// Renders the three store covers from games/axolotl-survivors/test/cover.html.
// Usage: node scripts/axolotl-media/covers.js <outDir>
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = path.resolve(process.argv[2] || 'dist/axolotl-media');
  require('fs').mkdirSync(out, { recursive: true });
  const page0 = 'file://' + path.resolve(__dirname, '../../games/axolotl-survivors/test/cover.html');
  const browser = await chromium.launch();
  // the last one is the portrait cover at video size: the first frame of the 1080x1620 preview video
  for (const [fmt, w, h, name, scale] of [['land', 1920, 1080, 'cover-1920x1080.png', 1], ['port', 800, 1200, 'cover-800x1200.png', 1], ['square', 800, 800, 'cover-800x800.png', 1], ['port', 1080, 1620, 'video-first-frame-1080x1620.png', 1.35]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log(fmt, 'pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log(fmt, 'console', m.text()); });
    await page.goto(page0 + '?fmt=' + fmt + '&scale=' + scale);
    await page.waitForSelector('body[data-done]', { timeout: 20000 });
    await page.screenshot({ path: path.join(out, name), clip: { x: 0, y: 0, width: w, height: h } });
    console.log('wrote', path.join(out, name));
    await ctx.close();
  }
  await browser.close();
})();
