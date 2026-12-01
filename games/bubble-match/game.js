// Bubble Match: aim with the mouse / finger (or arrows) and shoot (click, release,
// or Space). Groups of 3+ same-colored bubbles pop, and anything hanging loose drops.
// A new row arrives every few shots. Don't let bubbles reach the line.
const { W, H } = Kit;
const KEY = 'bubble-match';
const R = 26, COLS = 15, ROW_H = R * 1.74, LEFT = W / 2 - COLS * R, TOP = 30, LOSE_Y = 600;
const COLORS = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15, 0xa855f7, 0xf97316];

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#1e1b4b');
    this.add.rectangle(W / 2, H / 2, COLS * R * 2 + 20, H, 0x312e81);
    this.add.rectangle(W / 2, LOSE_Y, COLS * R * 2, 3, 0xf87171, 0.6);
    this.grid = []; this.offset = 0; this.nColors = 4;
    for (let r = 0; r < 6; r++) this.grid.push(this.newRow());
    this.normalize();
    this.g = this.add.graphics(); this.aimG = this.add.graphics();
    this.sx = W / 2; this.sy = 670; this.angle = -Math.PI / 2;
    this.cur = this.pick(); this.next = this.pick();
    this.shot = null; this.shots = 0; this.score = 0;
    this.hud = Kit.text(this, 20, 20, '', 30, '#fff', 0);
    this.nextText = Kit.text(this, W / 2 + 120, 670, 'Next', 22, '#c7d2fe');
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,SPACE');
    this.input.on('pointermove', (p) => this.aimAt(p));
    this.input.on('pointerdown', (p) => this.aimAt(p));
    this.input.on('pointerup', (p) => { this.aimAt(p); this.fire(); });
    this.keys.SPACE.on('down', () => this.fire());
    this.draw();
    CG.gameplayStart();
  }
  normalize() { this.grid.forEach((row, r) => { if (this.cols(r) < COLS) row[COLS - 1] = -1; }); }
  newRow() { return Array.from({ length: COLS }, () => Kit.randInt(0, this.nColors - 1)); }
  shift(r) { return (r + this.offset) % 2 ? R : 0; }
  cols(r) { return this.shift(r) ? COLS - 1 : COLS; }
  pos(r, c) { return [LEFT + R + c * R * 2 + this.shift(r), TOP + R + r * ROW_H]; }
  pick() { // only colors still on the board
    const present = new Set(); this.grid.forEach((row) => row.forEach((v) => v >= 0 && present.add(v)));
    const arr = [...present]; return arr.length ? Phaser.Utils.Array.GetRandom(arr) : Kit.randInt(0, this.nColors - 1);
  }
  validCur(c) { const ok = this.grid.some((row) => row.includes(c)); return ok ? c : this.pick(); }
  aimAt(p) { if (p.y < this.sy - 20) this.angle = Phaser.Math.Clamp(Math.atan2(p.y - this.sy, p.x - this.sx), -Math.PI + 0.15, -0.15); }
  fire() {
    if (this.shot || this.dead) return;
    Kit.beep(440, 0.05, 'triangle');
    this.shot = { x: this.sx, y: this.sy, vx: Math.cos(this.angle) * 1300, vy: Math.sin(this.angle) * 1300, c: this.cur };
    this.cur = this.next; this.next = this.pick();
  }
  neighbors(r, c) {
    const s = this.shift(r) ? 1 : 0;
    return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + s], [r - 1, c + s], [r + 1, c - 1 + s], [r + 1, c + s]]
      .filter(([rr, cc]) => rr >= 0 && rr < this.grid.length && cc >= 0 && cc < this.cols(rr));
  }
  get(r, c) { return this.grid[r] && this.grid[r][c] !== undefined ? this.grid[r][c] : -1; }
  snap() {
    const s = this.shot;
    let best = null, bd = 1e9;
    for (let r = 0; r <= this.grid.length; r++) for (let c = 0; c < this.cols(r); c++) {
      if (this.get(r, c) >= 0) continue;
      const touching = r === 0 || this.neighbors(r, c).some(([a, b]) => this.get(a, b) >= 0) || (r === this.grid.length && this.grid.length > 0 && false);
      if (!touching) continue;
      const [x, y] = this.pos(r, c), d = Phaser.Math.Distance.Between(s.x, s.y, x, y);
      if (d < bd) { bd = d; best = [r, c]; }
    }
    if (!best) best = [0, 0];
    const [r, c] = best;
    while (this.grid.length <= r) this.grid.push(new Array(COLS).fill(-1));
    this.grid[r][c] = s.c; this.shot = null;
    // match
    const group = this.flood(r, c, (v) => v === s.c);
    if (group.length >= 3) {
      group.forEach(([a, b]) => { const [x, y] = this.pos(a, b); Kit.burst(this, x, y, COLORS[this.grid[a][b]], 6, 200); this.grid[a][b] = -1; });
      const fell = this.dropFloating();
      this.score += group.length * 10 + fell * 20;
      Kit.beep(600 + group.length * 30, 0.1, 'sine');
      if (fell >= 5) CG.happytime();
    } else Kit.beep(250, 0.04, 'square');
    while (this.grid.length && this.grid[this.grid.length - 1].every((v) => v < 0)) this.grid.pop();
    this.shots++;
    if (this.score > 1500) this.nColors = 5; if (this.score > 4000) this.nColors = 6;
    if (this.shots % Math.max(4, 8 - Math.floor(this.score / 1500)) === 0) { this.grid.unshift(this.newRow()); this.offset ^= 1; }
    this.normalize();
    if (!this.grid.length || this.grid.every((row) => row.every((v) => v < 0))) { this.score += 500; for (let i = 0; i < 5; i++) this.grid.push(this.newRow()); }
    this.normalize(); this.cur = this.validCur(this.cur); this.next = this.validCur(this.next);
    this.draw();
    if (this.grid.length && this.pos(this.grid.length - 1, 0)[1] + R > LOSE_Y) {
      this.dead = true; this.time.delayedCall(400, () => Kit.gameOver(this, KEY, this.score, { bg: '#1e1b4b' }));
    }
  }
  flood(r, c, test) {
    const seen = new Set([r + ',' + c]), out = [[r, c]], q = [[r, c]];
    while (q.length) {
      const [a, b] = q.pop();
      for (const [x, y] of this.neighbors(a, b)) { const k = x + ',' + y; if (!seen.has(k) && this.get(x, y) >= 0 && test(this.get(x, y))) { seen.add(k); out.push([x, y]); q.push([x, y]); } }
    }
    return out;
  }
  dropFloating() {
    const attached = new Set();
    for (let c = 0; c < this.cols(0); c++) if (this.get(0, c) >= 0) this.flood(0, c, () => true).forEach(([a, b]) => attached.add(a + ',' + b));
    let n = 0;
    this.grid.forEach((row, r) => row.forEach((v, c) => {
      if (v >= 0 && !attached.has(r + ',' + c)) {
        const [x, y] = this.pos(r, c), b = this.add.circle(x, y, R - 2, COLORS[v]);
        this.tweens.add({ targets: b, y: y + 500, alpha: 0, duration: 600, onComplete: () => b.destroy() });
        row[c] = -1; n++;
      }
    }));
    return n;
  }
  draw() {
    const g = this.g; g.clear();
    this.grid.forEach((row, r) => row.forEach((v, c) => {
      if (v < 0 || c >= this.cols(r)) return;
      const [x, y] = this.pos(r, c);
      g.fillStyle(COLORS[v]); g.fillCircle(x, y, R - 2); g.fillStyle(0xffffff, 0.35); g.fillCircle(x - 8, y - 8, 7);
    }));
    g.fillStyle(COLORS[this.cur]); g.fillCircle(this.sx, this.sy, R - 2);
    g.fillStyle(COLORS[this.next]); g.fillCircle(W / 2 + 60, 670, R * 0.7);
    this.hud.setText('Score ' + this.score);
  }
  update(_t, ms) {
    if (this.dead) return;
    const dt = Kit.dt(ms);
    if (this.keys.LEFT.isDown) this.angle = Math.max(-Math.PI + 0.15, this.angle - 1.8 * dt);
    if (this.keys.RIGHT.isDown) this.angle = Math.min(-0.15, this.angle + 1.8 * dt);
    this.aimG.clear(); this.aimG.lineStyle(3, 0xffffff, 0.3);
    this.aimG.lineBetween(this.sx, this.sy, this.sx + Math.cos(this.angle) * 160, this.sy + Math.sin(this.angle) * 160);
    const s = this.shot;
    if (s) {
      const steps = 4;
      for (let i = 0; i < steps && this.shot; i++) {
        s.x += s.vx * dt / steps; s.y += s.vy * dt / steps;
        if (s.x < LEFT + R) { s.x = LEFT + R; s.vx *= -1; } if (s.x > LEFT + COLS * R * 2 - R) { s.x = LEFT + COLS * R * 2 - R; s.vx *= -1; }
        let hit = s.y < TOP + R;
        for (let r = 0; r < this.grid.length && !hit; r++) for (let c = 0; c < this.cols(r); c++) {
          if (this.get(r, c) < 0) continue;
          const [x, y] = this.pos(r, c);
          if (Phaser.Math.Distance.Between(s.x, s.y, x, y) < R * 1.7) { hit = true; break; }
        }
        if (hit) this.snap();
      }
      if (this.shot) { this.draw(); this.g.fillStyle(COLORS[s.c]); this.g.fillCircle(s.x, s.y, R - 2); }
    }
  }
}
Kit.boot([Play], { bg: '#1e1b4b' });
