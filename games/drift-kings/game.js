// Drift Kings: top-down racing. The car accelerates by itself; steer with
// arrows / A-D, or hold the left / right half of the screen. 3 laps, beat your time.
const { W, H } = Kit;
const KEY = 'drift-kings';
const TRACKS = [
  [[200, 360], [260, 160], [520, 110], [760, 200], [1060, 120], [1150, 330], [1000, 560], [700, 470], [430, 610], [220, 560]],
  [[170, 200], [450, 110], [640, 300], [830, 110], [1110, 200], [1110, 520], [830, 610], [640, 420], [450, 610], [170, 520]],
  [[640, 90], [1050, 150], [1170, 380], [980, 620], [640, 470], [300, 620], [110, 380], [230, 150]],
];
const TW = 150, LAPS = 3;
const fmt = (s) => s.toFixed(2) + ' s';

function smooth(pts, n = 12) { // Catmull-Rom through the control points (closed loop)
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  return out;
}

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create(data) {
    this.cameras.main.setBackgroundColor('#4d7c0f');
    this.trackIdx = data && data.track !== undefined ? data.track : CG.load(KEY + '.track', 0) % TRACKS.length;
    this.pts = smooth(TRACKS[this.trackIdx]);
    const g = this.add.graphics();
    const loop = (w, c) => { g.lineStyle(w, c); g.beginPath(); g.moveTo(...this.pts[0]); this.pts.forEach((p) => g.lineTo(...p)); g.closePath(); g.strokePath(); this.pts.forEach((p) => { g.fillStyle(c); g.fillCircle(p[0], p[1], w / 2); }); };
    loop(TW + 24, 0xe5e7eb); loop(TW + 10, 0xdc2626); loop(TW, 0x374151);
    const [a, b] = [this.pts[0], this.pts[1]], ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = -3; i <= 3; i++) this.add.rectangle(a[0] + Math.cos(ang + Math.PI / 2) * i * 20, a[1] + Math.sin(ang + Math.PI / 2) * i * 20, 10, 20, i % 2 ? 0xffffff : 0x000000).setRotation(ang);
    this.skids = this.add.graphics();
    this.car = this.add.container(a[0], a[1], [this.add.rectangle(0, 0, 44, 24, 0xfacc15).setStrokeStyle(3, 0x000000, 0.5), this.add.rectangle(6, 0, 14, 18, 0x1e3a8a)]);
    this.heading = ang; this.v = new Phaser.Math.Vector2(0, 0);
    this.lap = 1; this.t = 0; this.lapT = 0; this.bestLap = 0; this.seg = 0; this.half = false;
    this.keys = this.input.keyboard.addKeys('A,D,LEFT,RIGHT');
    this.hud = Kit.text(this, 20, 16, '', 30, '#fff', 0);
    this.count = 3; this.started = false;
    this.cd = Kit.text(this, W / 2, H / 2, '3', 120);
    this.time.addEvent({ delay: 600, repeat: 3, callback: () => {
      this.count--; Kit.beep(this.count ? 440 : 880, 0.15, 'square');
      if (this.count > 0) this.cd.setText(String(this.count));
      else if (this.count === 0) { this.cd.setText('GO!'); this.started = true; CG.gameplayStart(); }
      else this.cd.destroy();
    } });
  }
  nearest(x, y) {
    let best = 1e9, idx = 0;
    for (let i = 0; i < this.pts.length; i++) {
      const p = this.pts[i], q = this.pts[(i + 1) % this.pts.length];
      const dx = q[0] - p[0], dy = q[1] - p[1], t = Phaser.Math.Clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy), 0, 1);
      const d = Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t);
      if (d < best) { best = d; idx = i; }
    }
    return [best, idx];
  }
  update(_t, ms) {
    if (!this.started || this.done) return;
    const dt = Kit.dt(ms), k = this.keys, ptr = this.input.activePointer;
    this.t += dt; this.lapT += dt;
    let steer = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    if (!steer && ptr.isDown) steer = ptr.x < W / 2 ? -1 : 1;
    const [dist, seg] = this.nearest(this.car.x, this.car.y);
    const onTrack = dist < TW / 2;
    const speed = this.v.length();
    this.heading += steer * 3.2 * dt * Math.min(1, speed / 200);
    const max = onTrack ? 520 : 200;
    const fwd = new Phaser.Math.Vector2(Math.cos(this.heading), Math.sin(this.heading));
    const along = Math.min(max, this.v.dot(fwd) + 500 * dt);
    const desired = fwd.clone().scale(along);
    const grip = onTrack ? 2.6 : 6;
    this.v.x += (desired.x - this.v.x) * Math.min(1, grip * dt);
    this.v.y += (desired.y - this.v.y) * Math.min(1, grip * dt);
    if (!onTrack) this.v.scale(1 - 1.5 * dt);
    this.car.x = Phaser.Math.Clamp(this.car.x + this.v.x * dt, 10, W - 10);
    this.car.y = Phaser.Math.Clamp(this.car.y + this.v.y * dt, 10, H - 10);
    this.car.rotation = this.heading;
    const slip = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(this.v.y, this.v.x) - this.heading));
    if (slip > 0.25 && speed > 200) {
      this.skids.fillStyle(0x111111, 0.35);
      [-1, 1].forEach((s) => this.skids.fillCircle(this.car.x - fwd.x * 18 + -fwd.y * 10 * s, this.car.y - fwd.y * 18 + fwd.x * 10 * s, 3));
    }
    // lap logic: must pass the far half of the track before crossing the start again
    const n = this.pts.length;
    if (seg > n * 0.4 && seg < n * 0.6) this.half = true;
    if (this.half && this.seg > n * 0.8 && seg < n * 0.2) {
      this.half = false;
      this.bestLap = this.bestLap ? Math.min(this.bestLap, this.lapT) : this.lapT; this.lapT = 0;
      Kit.beep(880, 0.15, 'sine');
      if (this.lap === LAPS) {
        this.done = true;
        const total = Math.round(this.t * 100) / 100;
        CG.save(KEY + '.track', this.trackIdx + 1);
        return Kit.gameOver(this, KEY + this.trackIdx, total, { title: 'Finish!', label: 'Time', lower: true, format: fmt, extra: 'Best lap ' + fmt(this.bestLap) + ' · Track ' + (this.trackIdx + 1), bg: '#365314', retryData: { track: this.trackIdx } });
      }
      this.lap++;
    }
    this.seg = seg;
    this.hud.setText('Lap ' + this.lap + '/' + LAPS + '   ' + fmt(this.t) + (onTrack ? '' : '   OFF TRACK'));
  }
}
Kit.boot([Play], { bg: '#4d7c0f' });
