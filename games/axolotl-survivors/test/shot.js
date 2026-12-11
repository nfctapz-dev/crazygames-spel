// Screenshot helper for the art sheet and the game. Usage: node test/shot.js <url-path> <out.png> [w] [h] [waitMs]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [rel, out, w = '1500', h = '900', wait = '300', scale = '1'] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '..', rel.split('?')[0]) + (rel.includes('?') ? '?' + rel.split('?')[1] : ''));
  await page.waitForTimeout(+wait);
  await page.screenshot({ path: out });
  if (errs.length) console.log(errs.join('\n'));
  console.log('title:', await page.title());
  await browser.close();
})();
