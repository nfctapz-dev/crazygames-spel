// Color Flow: connect each pair of same-colored dots with a pipe. Pipes may not
// cross, and every cell of the board must be filled. Endless generated levels.
const { W, H } = Kit;
const KEY = 'color-flow';
const COLORS = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xf97316, 0xa855f7, 0x06b6d4, 0xec4899, 0x84cc16, 0xf5f5f4, 0x92400e, 0x6366f1];

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

// Random Hamiltonian path (serpentine + backbite moves), cut into segments.
function generate(level) {
  const n = Math.min(9, 5 + Math.floor(level / 8));
  const r = rng(level * 7919 + 17);
  let p = [];
  for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) p.push([y % 2 ? n - 1 - i : i, y]);
  const idx = new Map();
  const reindex = () => { idx.clear(); p.forEach((c, i) => idx.set(c[0] + ',' + c[1], i)); };
  reindex();
  for (let it = 0; it < n * n * 30; it++) {
    if (r() < 0.5) p.reverse();
    const [ex, ey] = p[p.length - 1];
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [ex + dx, ey + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n);
    const [nx, ny] = nb[Math.floor(r() * nb.length)];
    reindex();
    const i = idx.get(nx + ',' + ny);
    if (i === p.length - 2) continue;
    p = p.slice(0, i + 1).concat(p.slice(i + 1).reverse());
  }
  const k = Math.min(COLORS.length, Math.max(3, n - 1 + Math.floor(r() * 2)));
  // cut into k segments, each length >= 3
  const cuts = [];
  let remaining = p.length, start = 0;
  for (let c = 0; c < k; c++) {
    const left = k - c - 1;
    const maxLen = remaining - left * 3;
    const avg = remaining / (k - c);
    const len = c === k - 1 ? remaining : Math.max(3, Math.min(maxLen, Math.round(avg * (0.6 + r() * 0.8))));
    cuts.push(p.slice(start, start + len)); start += len; remaining -= len;
  }
  return { n, pairs: cuts.map((seg) => [seg[0], seg[seg.length - 1]]) };
}

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#0f172a');
    this.level = CG.load(KEY + '.level', 1);
    this.title = Kit.text(this, W / 2, 40, '', 38);
    this.info = Kit.text(this, W / 2, 85, '', 24, '#94a3b8');
    this.g = this.add.graphics();
    Kit.button(this, W - 120, 50, 'Reset', () => this.resetPaths(), { w: 160, h: 56, size: 26, color: 0x334155 });
    this.input.on('pointerdown', (p) => this.down(p));
    this.input.on('pointermove', (p) => { if (p.isDown) this.drag(p); });
    this.input.on('pointerup', () => { this.active = -1; this.checkWin(); });
    this.loadLevel();
  }
  loadLevel() {
    const lv = generate(this.level);
    this.n = lv.n; this.pairs = lv.pairs;
    this.cell = Math.floor(560 / this.n);
    this.ox = W / 2 - (this.n * this.cell) / 2; this.oy = 130;
    this.paths = this.pairs.map(() => []);
    this.active = -1; this.won = false;
    this.title.setText('Level ' + this.level);
    if (this.nextBtn) { this.nextBtn.destroy(); this.nextBtn = null; }
    this.draw();
    CG.gameplayStart();
  }
  resetPaths() { if (this.won) return; this.paths = this.pairs.map(() => []); this.draw(); }
  cellAt(p) {
    const x = Math.floor((p.x - this.ox) / this.cell), y = Math.floor((p.y - this.oy) / this.cell);
    return x >= 0 && y >= 0 && x < this.n && y < this.n ? [x, y] : null;
  }
  endpointOf(c) { for (let i = 0; i < this.pairs.length; i++) for (const e of this.pairs[i]) if (e[0] === c[0] && e[1] === c[1]) return i; return -1; }
  pathOf(c) { for (let i = 0; i < this.paths.length; i++) { const j = this.paths[i].findIndex((q) => q[0] === c[0] && q[1] === c[1]); if (j >= 0) return [i, j]; } return [-1, -1]; }
  done(i) { const p = this.paths[i]; if (p.length < 2) return false; const [a, b] = this.pairs[i], s = p[0], e = p[p.length - 1]; const eq = (u, v) => u[0] === v[0] && u[1] === v[1]; return (eq(s, a) && eq(e, b)) || (eq(s, b) && eq(e, a)); }
  down(p) {
    if (this.won) return;
    const c = this.cellAt(p); if (!c) return;
    const ep = this.endpointOf(c);
    if (ep >= 0) { this.active = ep; this.paths[ep] = [c]; }
    else { const [i, j] = this.pathOf(c); if (i < 0) return; this.active = i; this.paths[i] = this.paths[i].slice(0, j + 1); }
    this.draw();
  }
  drag(p) {
    if (this.active < 0 || this.won) return;
    const c = this.cellAt(p); if (!c) return;
    const path = this.paths[this.active], head = path[path.length - 1];
    if (c[0] === head[0] && c[1] === head[1]) return;
    if (Math.abs(c[0] - head[0]) + Math.abs(c[1] - head[1]) !== 1) return;
    const own = path.findIndex((q) => q[0] === c[0] && q[1] === c[1]);
    if (own >= 0) { this.paths[this.active] = path.slice(0, own + 1); return this.draw(); }
    if (this.done(this.active)) return;
    const ep = this.endpointOf(c);
    if (ep >= 0 && ep !== this.active) return;
    const [oi, oj] = this.pathOf(c);
    if (oi >= 0 && oi !== this.active) this.paths[oi] = this.paths[oi].slice(0, oj);
    path.push(c);
    if (this.done(this.active)) Kit.beep(520 + this.active * 40, 0.08, 'sine');
    this.draw();
  }
  checkWin() {
    if (this.won) return;
    const filled = this.paths.reduce((a, p) => a + p.length, 0);
    if (this.pairs.every((_, i) => this.done(i)) && filled === this.n * this.n) {
      this.won = true; CG.gameplayStop(); CG.happytime();
      Kit.beep(660, 0.1, 'sine'); this.time.delayedCall(100, () => Kit.beep(880, 0.15, 'sine'));
      Kit.burst(this, W / 2, H / 2, 0xfacc15, 30, 600);
      this.level++; CG.save(KEY + '.level', this.level);
      this.nextBtn = Kit.button(this, W / 2, H - 60, 'Next level', async () => {
        if (this.level % 3 === 0) await CG.midgameAd({ pause: () => Kit.setMuted(true), resume: () => Kit.setMuted(CG.platformMuted) });
        this.loadLevel();
      }, { w: 320 });
    }
  }
  draw() {
    const g = this.g, s = this.cell; g.clear();
    for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) {
      g.fillStyle(0x1e293b); g.fillRect(this.ox + x * s + 2, this.oy + y * s + 2, s - 4, s - 4);
    }
    this.paths.forEach((p, i) => {
      if (!p.length) return;
      g.fillStyle(COLORS[i], 0.25); p.forEach(([x, y]) => g.fillRect(this.ox + x * s + 2, this.oy + y * s + 2, s - 4, s - 4));
      g.lineStyle(s * 0.35, COLORS[i]);
      for (let k = 1; k < p.length; k++) g.lineBetween(this.ox + (p[k - 1][0] + 0.5) * s, this.oy + (p[k - 1][1] + 0.5) * s, this.ox + (p[k][0] + 0.5) * s, this.oy + (p[k][1] + 0.5) * s);
      p.forEach(([x, y]) => { g.fillStyle(COLORS[i]); g.fillCircle(this.ox + (x + 0.5) * s, this.oy + (y + 0.5) * s, s * 0.175); });
    });
    this.pairs.forEach((pr, i) => pr.forEach(([x, y]) => { g.fillStyle(COLORS[i]); g.fillCircle(this.ox + (x + 0.5) * s, this.oy + (y + 0.5) * s, s * 0.36); }));
    const filled = this.paths.reduce((a, p) => a + p.length, 0);
    const conn = this.pairs.filter((_, i) => this.done(i)).length;
    this.info.setText('Pipes ' + conn + '/' + this.pairs.length + '   Filled ' + Math.round((100 * filled) / (this.n * this.n)) + '%');
  }
}
Kit.boot([Play], { bg: '#0f172a' });
