// Does the sound run after the first tap on a touch screen, and after the first click?
// Usage: node test/sound.js [dir with index.html]   (default: this game; pass dist/axolotl-survivors for the packed build)
// Nothing is run inside the page before the tap, because that would count as a touch too.
const { chromium } = require('playwright');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] });
  let bad = 0;
  for (const kind of ['finger', 'mouse']) {
    const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: kind === 'finger', isMobile: kind === 'finger' });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.route('**/crazygames-sdk-v3.js', (r) => r.abort());
    await page.goto('file://' + path.resolve(dir, 'index.html'));
    await page.waitForTimeout(4500);
    if (kind === 'finger') {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 420, y: 200, id: 1 }] });
      await page.waitForTimeout(50);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await page.mouse.click(420, 200);
    await page.waitForTimeout(400);
    const st = await (await page.$('body')).evaluate(() => ({ boot: !!document.getElementById('boot'), audio: AX.Audio.state(), mode: AX.Main.mode }));
    const good = !st.boot && st.audio === 'running' && !errs.length;
    if (!good) bad++;
    console.log(kind, good ? 'ok  ' : 'FAIL', JSON.stringify(st), errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
