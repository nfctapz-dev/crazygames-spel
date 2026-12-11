// Records raw gameplay of Lucky Vault v2 with CDP screencast frames.
// Usage: node record2.js <gameDir> <outDir> <landscape|portrait>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [root, out, kind] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const port = kind === 'portrait' ? 8852 : 8851;
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(port);
const W = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const vp = kind === 'portrait' ? { width: 540, height: 810, s: 2, mobile: true } : { width: 1280, height: 720, s: 1.5 };
  const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.s, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
  await ctx.addInitScript(() => {
    localStorage.setItem('lucky-vault-v2', JSON.stringify({ v: 2, unlocked: 6, stars: { 1: 3, 2: 3, 3: 2, 4: 3, 5: 2 }, coins: 1240, gems: 7, skin: 'steel', owned: ['steel'], sound: true, best: {}, plays: 9 }));
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.route('**/sdk.crazygames.com/**', (r) => r.abort());
  await p.goto(`http://localhost:${port}/`);
  await W(1200);
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  let n = 0;
  cdp.on('Page.screencastFrame', async (f) => {
    const file = path.join(out, `f${String(n++).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ file, t: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  const marks = {}; const mark = (k) => { marks[k] = Date.now() / 1000; };
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: vp.width * vp.s, maxHeight: vp.height * vp.s });
  // Auto player: taps on pins and gems, close to the centre for perfect hits.
  const auto = () => p.evaluate(() => { if (window.__auto) return; window.__auto = true; const step = () => {
    const V = LV.Vault, st = V.state();
    if (V.mode === 'play' || V.mode === 'rush') {
      const ahead = (a) => Math.atan2(Math.sin((a - st.pick) * st.dir), Math.cos((a - st.pick) * st.dir));
      const ok = (a, f) => { const d = ahead(a); return Math.abs(d) < st.cfg.win * f || (d < 0 && d > -st.cfg.win * 0.8); };
      if (st.targets.some((t) => ok(t.a, 0.28)) || (st.gem && ok(st.gem.a, 0.25))) V.tap();
    }
    requestAnimationFrame(step);
  }; requestAnimationFrame(step); });
  await W(300);
  mark('menu');
  await W(1500);
  mark('play'); await p.evaluate(() => document.getElementById('btnPlay').click());
  await W(900);
  mark('start'); await p.evaluate(() => LV.Vault.tap()); await auto();
  await p.waitForFunction(() => LV.Vault.mode === 'opening', null, { timeout: 40000, polling: 50 });
  mark('opening');
  await p.waitForFunction(() => !document.getElementById('panel').hidden, null, { timeout: 10000, polling: 50 });
  mark('panel');
  await W(1800);
  mark('rush'); await p.evaluate(() => document.querySelector('#panelCard .btn.gold').click());
  await W(700);
  mark('rushStart'); await p.evaluate(() => LV.Vault.tap()); await auto();
  await W(5500);
  mark('end'); await cdp.send('Page.stopScreencast');
  await W(300);
  const t0 = frames[0].t;
  let list = '';
  frames.forEach((f, i) => { const d = i + 1 < frames.length ? frames[i + 1].t - f.t : 0.5; list += `file '${f.file}'\nduration ${d.toFixed(4)}\n`; });
  list += `file '${frames[frames.length - 1].file}'\n`;
  fs.writeFileSync(path.join(out, 'list.txt'), list);
  const rel = {}; for (const k in marks) rel[k] = +(marks[k] - t0).toFixed(2);
  fs.writeFileSync(path.join(out, 'marks.json'), JSON.stringify(rel));
  console.log(kind, JSON.stringify(rel), 'frames', frames.length);
  await b.close(); server.close();
})();
