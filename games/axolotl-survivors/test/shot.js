// Screenshot helper. Usage: node test/shot.js <page?query> <out.png> [w] [h] [waitMs] [scale] [touch]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [rel, out, w = '1280', h = '720', wait = '600', scale = '1', touch = ''] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale, hasTouch: !!touch, isMobile: !!touch });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push('console.' + m.type() + ': ' + m.text()); });
  const [file, query] = rel.split('?');
  await page.goto('file://' + path.resolve(__dirname, '..', file) + (query ? '?' + query : ''));
  await page.waitForTimeout(+wait);
  if (process.env.EVAL) console.log('eval:', JSON.stringify(await page.evaluate(process.env.EVAL)));
  if (process.env.WAIT2) await page.waitForTimeout(+process.env.WAIT2);
  await page.screenshot({ path: out });
  if (errs.length) console.log(errs.slice(0, 12).join('\n'));
  console.log('title:', await page.title());
  await browser.close();
})();
