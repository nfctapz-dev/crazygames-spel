// Rope Swing: hold (mouse / touch / Space) to grab the nearest hook ahead,
// release to let go and fly. Don't fall. Distance is your score.
const { W, H } = Kit;
const KEY = 'rope-swing';
const G = 1500;

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#7dd3fc');
    this.bgHills = this.add.graphics().setScrollFactor(0.3, 0);
    this.bgHills.fillStyle(0x86efac, 1);
    for (let i = 0; i < 40; i++) this.bgHills.fillCircle(i * 300, H + 60, 200);
    this.add.rectangle(0, H - 10, 1e6, 40, 0xdc2626).setOrigin(0, 0.5); // lava line
    this.hooks = []; this.lastHookX = 0;
    for (let i = 0; i < 8; i++) this.addHook();
    this.pos = new Phaser.Math.Vector2(this.hooks[0].x - 120, this.hooks[0].y + 140);
    this.vel = new Phaser.Math.Vector2(300, 0);
    this.player = this.add.circle(0, 0, 18, 0xf97316).setStrokeStyle(4, 0x7c2d12);
    this.rope = this.add.graphics();
    this.hook = null; this.ropeLen = 0;
    this.holding = false;
    this.input.on('pointerdown', () => this.grab()); this.input.on('pointerup', () => this.release());
    this.input.keyboard.on('keydown-SPACE', () => this.grab()); this.input.keyboard.on('keyup-SPACE', () => this.release());
    this.scoreText = Kit.text(this, 24, 20, '', 36, '#0c4a6e', 0).setScrollFactor(0).setStroke('#ffffff', 4);
    this.hint = Kit.text(this, W / 2, 90, 'Hold to swing · release to fly', 30, '#0c4a6e').setScrollFactor(0).setStroke('#ffffff', 4);
    this.grab();
    CG.gameplayStart();
  }
  addHook() {
    const x = this.lastHookX + (this.hooks.length ? Kit.rand(230, 360) + Math.min(120, this.hooks.length * 2) : 300);
    const y = Kit.rand(90, 260);
    const h = this.add.circle(x, y, 12, 0x374151).setStrokeStyle(4, 0x9ca3af);
    h.x0 = x; this.hooks.push(h); this.lastHookX = x;
  }
  grab() {
    this.holding = true;
    let best = null, bd = 1e9;
    this.hooks.forEach((h) => {
      if (h.x < this.pos.x - 60) return;
      const d = Phaser.Math.Distance.Between(this.pos.x, this.pos.y, h.x, h.y);
      if (d < 480 && d < bd) { bd = d; best = h; }
    });
    if (best) { this.hook = best; this.ropeLen = Math.max(80, bd); Kit.beep(700, 0.04, 'triangle'); }
  }
  release() { this.holding = false; if (this.hook) Kit.beep(400, 0.04, 'triangle'); this.hook = null; }
  update(_t, ms) {
    if (this.dead) return;
    const dt = Kit.dt(ms), steps = 4, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      this.vel.y += G * h;
      this.pos.x += this.vel.x * h; this.pos.y += this.vel.y * h;
      if (this.hook) {
        const dx = this.pos.x - this.hook.x, dy = this.pos.y - this.hook.y, d = Math.hypot(dx, dy);
        if (d > this.ropeLen) {
          const nx = dx / d, ny = dy / d;
          this.pos.x = this.hook.x + nx * this.ropeLen; this.pos.y = this.hook.y + ny * this.ropeLen;
          const radial = this.vel.x * nx + this.vel.y * ny;
          if (radial > 0) { this.vel.x -= radial * nx; this.vel.y -= radial * ny; }
        }
        if (this.ropeLen > 120) this.ropeLen -= 60 * h; // reel in slowly for more speed
      }
    }
    this.vel.x *= 0.9995;
    this.player.setPosition(this.pos.x, this.pos.y);
    this.rope.clear();
    if (this.hook) { this.rope.lineStyle(4, 0x78350f); this.rope.lineBetween(this.hook.x, this.hook.y, this.pos.x, this.pos.y); }
    const cam = this.cameras.main;
    cam.scrollX = Math.max(cam.scrollX, this.pos.x - W * 0.35);
    while (this.lastHookX < cam.scrollX + W + 400) this.addHook();
    this.hooks = this.hooks.filter((hk) => { if (hk.x < cam.scrollX - 200 && hk !== this.hook) { hk.destroy(); return false; } return true; });
    const dist = Math.floor(this.pos.x / 50);
    this.scoreText.setText(dist + ' m');
    if (dist > 15 && this.hint) { this.hint.destroy(); this.hint = null; }
    if (this.pos.y > H - 20 || this.pos.x < cam.scrollX - 40) {
      this.dead = true; Kit.burst(this, this.pos.x, H - 20, 0xf97316, 25);
      this.time.delayedCall(400, () => Kit.gameOver(this, KEY, dist, { label: 'Distance (m)', bg: '#0c4a6e' }));
    }
    if (this.pos.y < -200) this.vel.y = Math.max(this.vel.y, 0);
  }
}
Kit.boot([Play], { bg: '#7dd3fc' });
