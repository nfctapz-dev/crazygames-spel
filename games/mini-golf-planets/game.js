// Mini Golf Planets: drag back from the ball and release to shoot (or aim with
// arrows and hold Space for power). Planets pull the ball with gravity. 9 holes, fewest strokes wins.
const { W, H } = Kit;
const KEY = 'mini-golf-planets';
const HOLES = 9;

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function makeHole(n, round) {
  const r = rng(n * 31337 + round * 911 + 7);
  const ball = [140, 140 + r() * 440], hole = [W - 140, 140 + r() * 440];
  const planets = [];
  const count = 1 + Math.min(4, Math.floor(n / 2) + Math.floor(r() * 2));
  for (let tries = 0; planets.length < count && tries < 200; tries++) {
    const p = { x: 330 + r() * (W - 660), y: 110 + r() * (H - 220), r: 40 + r() * 50 };
    p.g = p.r * p.r * 5.5 * (0.7 + r() * 0.6);
    const clear = (q) => Math.hypot(p.x - q[0], p.y - q[1]) > p.r + 90;
    if (clear(ball) && clear(hole) && planets.every((o) => Math.hypot(p.x - o.x, p.y - o.y) > p.r + o.r + 70)) planets.push(p);
  }
  return { ball, hole, planets, par: 2 + Math.floor(count / 2) };
}

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create(data) {
    this.cameras.main.setBackgroundColor('#0f0a2e');
    this.round = (data && data.round) || CG.load(KEY + '.round', 0) + 1;
    this.holeN = (data && data.hole) || 1; this.total = (data && data.total) || 0;
    const L = makeHole(this.holeN, this.round);
    for (let i = 0; i < 80; i++) this.add.circle(Kit.rand(0, W), Kit.rand(0, H), Kit.rand(0.5, 2), 0xffffff, Kit.rand(0.2, 0.7));
    this.planets = L.planets;
    this.planets.forEach((p) => {
      this.add.circle(p.x, p.y, p.r * 2.4, 0x6366f1, 0.06);
      this.add.circle(p.x, p.y, p.r, Phaser.Display.Color.HSVToRGB(Math.random(), 0.5, 0.8).color).setStrokeStyle(4, 0x000000, 0.3);
    });
    this.hole = { x: L.hole[0], y: L.hole[1] };
    this.add.circle(this.hole.x, this.hole.y, 22, 0x000000).setStrokeStyle(4, 0x22c55e);
    this.add.rectangle(this.hole.x + 2, this.hole.y - 35, 4, 50, 0xe5e7eb); this.add.triangle(this.hole.x + 18, this.hole.y - 52, 0, 0, 0, 20, 28, 10, 0xef4444);
    this.ball = this.add.circle(L.ball[0], L.ball[1], 11, 0xffffff).setStrokeStyle(2, 0x9ca3af);
    this.start = { x: L.ball[0], y: L.ball[1] };
    this.v = new Phaser.Math.Vector2(0, 0); this.strokes = 0; this.par = L.par;
    this.aimG = this.add.graphics(); this.trail = this.add.graphics();
    this.hud = Kit.text(this, 20, 16, '', 28, '#fff', 0);
    this.drag = null; this.kAngle = 0; this.kPower = 0;
    this.input.on('pointerdown', (p) => { if (this.moving()) return; this.drag = { x: p.x, y: p.y }; });
    this.input.on('pointerup', (p) => { if (!this.drag) return; const dx = this.drag.x - p.x, dy = this.drag.y - p.y; this.drag = null; this.shoot(Math.atan2(dy, dx), Math.min(1, Math.hypot(dx, dy) / 250)); });
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,SPACE');
    this.keys.SPACE.on('up', () => { if (this.kPower > 0.05) this.shoot(this.kAngle, this.kPower); this.kPower = 0; });
    CG.gameplayStart();
  }
  moving() { return this.v.lengthSq() > 4; }
  shoot(angle, power) {
    if (this.moving() || this.sunk || power < 0.05) return;
    this.v.setToPolar(angle, power * 900); this.strokes++; Kit.beep(300 + power * 300, 0.06, 'triangle');
  }
  update(_t, ms) {
    const dt = Kit.dt(ms);
    this.aimG.clear();
    if (this.sunk) return;
    const ptr = this.input.activePointer;
    if (!this.moving()) {
      if (this.keys.LEFT.isDown) this.kAngle -= 2 * dt; if (this.keys.RIGHT.isDown) this.kAngle += 2 * dt;
      if (this.keys.SPACE.isDown) this.kPower = Math.min(1, this.kPower + dt * 0.8);
      let a = this.kAngle, pw = Math.max(0.15, this.kPower);
      if (this.drag) { const dx = this.drag.x - ptr.x, dy = this.drag.y - ptr.y; a = Math.atan2(dy, dx); pw = Math.min(1, Math.hypot(dx, dy) / 250); }
      // predicted path (first part only)
      let x = this.ball.x, y = this.ball.y, vx = Math.cos(a) * pw * 900, vy = Math.sin(a) * pw * 900;
      this.aimG.fillStyle(0xffffff, 0.6);
      for (let i = 0; i < 40; i++) {
        for (let s = 0; s < 2; s++) { const [ax, ay] = this.grav(x, y); vx += ax / 60; vy += ay / 60; x += vx / 120; y += vy / 120; }
        if (i % 2 === 0) this.aimG.fillCircle(x, y, 3 - i / 20);
      }
    }
    const steps = 4;
    for (let s = 0; s < steps; s++) {
      const h = dt / steps;
      if (this.moving()) { const [ax, ay] = this.grav(this.ball.x, this.ball.y); this.v.x += ax * h; this.v.y += ay * h; }
      this.ball.x += this.v.x * h; this.ball.y += this.v.y * h;
      if (this.ball.x < 11 || this.ball.x > W - 11) { this.v.x *= -0.8; this.ball.x = Phaser.Math.Clamp(this.ball.x, 11, W - 11); }
      if (this.ball.y < 11 || this.ball.y > H - 11) { this.v.y *= -0.8; this.ball.y = Phaser.Math.Clamp(this.ball.y, 11, H - 11); }
      for (const p of this.planets) {
        const dx = this.ball.x - p.x, dy = this.ball.y - p.y, d = Math.hypot(dx, dy);
        if (d < p.r + 11) {
          const nx = dx / d, ny = dy / d, dot = this.v.x * nx + this.v.y * ny;
          this.ball.x = p.x + nx * (p.r + 11); this.ball.y = p.y + ny * (p.r + 11);
          if (dot < 0) { this.v.x -= 1.7 * dot * nx; this.v.y -= 1.7 * dot * ny; this.v.scale(0.85); if (Math.abs(dot) > 80) Kit.beep(200, 0.03, 'square', 0.04); }
        }
      }
      this.v.scale(1 - 0.35 * h);
    }
    const near = this.planets.some((p) => Math.hypot(this.ball.x - p.x, this.ball.y - p.y) < p.r + 14);
    if (this.v.length() < (near ? 25 : 12)) this.v.set(0, 0);
    const dh = Phaser.Math.Distance.Between(this.ball.x, this.ball.y, this.hole.x, this.hole.y);
    if (dh < 20 && this.v.length() < 520) this.sink();
    this.hud.setText('Hole ' + this.holeN + '/' + HOLES + '   Par ' + this.par + '   Strokes ' + this.strokes + '   Total ' + this.total);
  }
  grav(x, y) {
    let ax = 0, ay = 0;
    for (const p of this.planets) {
      const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
      if (d < p.r * 2.4) { const f = p.g / Math.max(d2, p.r * p.r) * 60; ax += (dx / d) * f; ay += (dy / d) * f; }
    }
    return [ax, ay];
  }
  sink() {
    this.sunk = true; this.v.set(0, 0);
    this.tweens.add({ targets: this.ball, x: this.hole.x, y: this.hole.y, scale: 0, duration: 250 });
    Kit.beep(660, 0.1, 'sine'); this.time.delayedCall(120, () => Kit.beep(990, 0.15, 'sine'));
    const diff = this.strokes - this.par;
    const name = this.strokes === 1 ? 'Hole in one!' : diff <= -2 ? 'Eagle!' : diff === -1 ? 'Birdie!' : diff === 0 ? 'Par' : diff === 1 ? 'Bogey' : '+' + diff;
    if (diff < 0) CG.happytime();
    Kit.text(this, W / 2, H / 2, name, 72, diff < 0 ? '#facc15' : '#fff');
    const total = this.total + this.strokes;
    this.time.delayedCall(1300, () => {
      if (this.holeN >= HOLES) {
        CG.save(KEY + '.round', this.round);
        Kit.gameOver(this, KEY, total, { title: 'Round complete!', label: 'Strokes', lower: true, bg: '#0f0a2e', retryData: { round: this.round + 1 } });
      } else this.scene.restart({ round: this.round, hole: this.holeN + 1, total });
    });
  }
}
Kit.boot([Play], { bg: '#0f0a2e' });
