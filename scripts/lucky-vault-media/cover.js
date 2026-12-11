// Renders the three cover images from the game's own vault drawing.
// Usage: node cover.js <gameDir> <outDir>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [root, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); }).listen(8842);
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const layouts = [
  // vault centre (fraction of w/h), vault radius (fraction of min side), title box
  { name: 'cover-1920x1080', w: 1920, h: 1080, vx: 0.7, vy: 0.52, vr: 0.45, title: { left: '3%', top: '25%', width: '40%', size: 190, align: 'center' } },
  { name: 'cover-800x1200', w: 800, h: 1200, vx: 0.5, vy: 0.645, vr: 0.47, title: { left: '0', top: '5%', width: '100%', size: 150, align: 'center' } },
  { name: 'cover-800x800', w: 800, h: 800, vx: 0.5, vy: 0.655, vr: 0.36, title: { left: '0', top: '3%', width: '100%', size: 118, align: 'center' } },
];
(async () => {
  const b = await chromium.launch();
  for (const L of layouts) {
    const p = await b.newPage({ viewport: { width: L.w, height: L.h }, deviceScaleFactor: 1 });
    p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.route('**/sdk.crazygames.com/**', (r) => r.abort());
    await p.goto('http://localhost:8842/'); await W(900);
    await p.evaluate((L) => {
      document.getElementById('menu').hidden = true;
      const V = LV.Vault; V.load(1);
      const G = V.geom(), R = Math.min(L.w, L.h) * L.vr;
      Object.assign(G, { cx: L.w * L.vx, cy: L.h * L.vy, R, rt: R * 0.83, tw: R * 0.12, rd: R * 0.68 });
      const st = V.state(); st.handle = 0.5; V.mode = 'opened'; st.open = 0.55; st.targets.length = 0; st.gem = null; st.t = 0.3;
      V.coinShower(48);
      const t = L.title, d = document.createElement('div');
      d.className = 'title';
      d.style.cssText = `position:absolute;z-index:9;left:${t.left};top:${t.top};width:${t.width};align-items:center;filter:drop-shadow(0 ${t.size * 0.06}px 0 #000000a0) drop-shadow(0 0 ${t.size * 0.4}px #ffc94055)`;
      d.innerHTML = `<span class="t1" style="font-size:${t.size * 0.86}px;-webkit-text-stroke:${t.size * 0.025}px #6b7aa6">LUCKY</span><span class="t2" style="font-size:${t.size}px">VAULT</span>`;
      document.getElementById('app').append(d);
    }, L);
    await W(380);
    await p.evaluate(() => { LV.Vault.paused = true; });
    await W(100);
    await p.screenshot({ path: path.join(out, L.name + '.png') });
    await p.close();
  }
  await b.close(); server.close();
})();
