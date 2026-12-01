// GRAPPLE RUN: hold to latch onto the nearest node ahead and swing, release to
// fly. Don't touch the laser floor, the ceiling or the spinning saws.
(function () {
  const { C } = ND;
  const G = 1500, FLOOR = ND.H - 40, CEIL = 24;

  class Grapple extends ND.MiniGame {
    static meta = {
      id: 'grapple', name: 'Grapple Run', color: C.green, kind: 'progress', unit: 'm', price: 0,
      tagline: 'Swing, release, fly. Keep going.',
      howTo: 'Hold (mouse / touch / Space) to grab a node   \u00b7   release to fly\nLasers and saws are deadly',
      tiers: [[40, 0.5], [80, 1], [150, 2], [230, 3], [330, 5], [480, 9], [680, 15]],
      bg: { horizon: ND.H * 0.75, speed: 0 },
    };
    static drawIcon(scene, c) {
      c.add(ND.img(scene, -30, -40, 'circle', C.green, 9));
      const g = scene.add.graphics(); g.lineStyle(3, C.green, 0.9); g.lineBetween(-30, -40, 20, 20); c.add(g);
      c.add(ND.img(scene, 20, 20, 'circle', C.white, 13, { fill: 0.6 }));
      const saw = ND.img(scene, 50, -30, 'star', C.red, 14); saw.spin = true; c.add(saw);
    }
    constructor() { super('grapple'); }

    setup() {
      this.bg.grid && this.bg.grid.setScrollFactor(0);
      this.floor = this.add.rectangle(0, FLOOR + 30, 4000, 60, C.red, 0.2).setOrigin(0, 0.5).setScrollFactor(0).setDepth(20);
      this.floorLine = this.add.rectangle(0, FLOOR, 4000, 4, C.red, 1).setOrigin(0, 0.5).setScrollFactor(0).setDepth(21);
      this.add.rectangle(0, CEIL - 10, 4000, 4, C.red, 0.7).setOrigin(0, 0.5).setScrollFactor(0).setDepth(21);
      this.nodes = []; this.saws = []; this.lastX = 0;
      for (let i = 0; i < 8; i++) this.addNode();
      const n0 = this.nodes[0];
      this.pos = new Phaser.Math.Vector2(n0.x - 140, n0.y + 120);
      this.vel = new Phaser.Math.Vector2(380, 0);
      this.ball = ND.img(this, 0, 0, 'circle', C.white, 15, { fill: 0.6 }).setDepth(10);
      this.ballGlow = this.add.image(0, 0, 'nd-dot').setScale(2).setTint(C.green).setBlendMode('ADD').setDepth(9);
      this.trail = ND.trail(this, this.ball, C.green, { depth: 8, scale: 0.7 });
      this.ball.setPosition(this.pos.x, this.pos.y); this.ballGlow.setPosition(this.pos.x, this.pos.y);
      this.rope = this.add.graphics().setDepth(7);
      this.hook = null; this.len = 0; this.held = false; this.startX = this.pos.x;
      const down = () => { this.held = true; this.grab(); }, up = () => { this.held = false; this.release(); };
      this.input.on('pointerdown', (p) => { if (p.y > 110 || p.x < ND.W - 120) down(); }); this.input.on('pointerup', up);
      this.input.keyboard.on('keydown-SPACE', down); this.input.keyboard.on('keyup-SPACE', up);
    }
    onStart() { // start already swinging from the first node
      const n = this.nodes[0]; this.hook = n; this.len = Phaser.Math.Distance.Between(this.pos.x, this.pos.y, n.x, n.y);
    }
    addNode() {
      const dist = (this.lastX - (this.startX || 0)) / 10; // meters so far
      const gap = this.nodes.length ? ND.rand(230, 330) + Math.min(170, dist * 0.35) : 320;
      const x = this.lastX + gap, y = ND.rand(110, 290);
      const n = ND.img(this, x, y, 'hex', C.green, 13, { fill: 0.4 }).setDepth(5);
      n.moving = dist > 140 && Math.random() < 0.4; n.baseY = y; n.ph = ND.rand(0, 6);
      this.nodes.push(n); this.lastX = x;
      // saws between nodes after the first stretch
      if (dist > 40 && Math.random() < Math.min(0.75, 0.25 + dist / 600)) {
        const s = ND.img(this, x - gap / 2 + ND.rand(-40, 40), ND.rand(380, FLOOR - 70), 'star', C.red, ND.rand(20, 30), { fill: 0.35 }).setDepth(6);
        s.r = s.width * 0.26; s.vy = dist > 220 ? ND.rand(-120, 120) : 0; s.baseY = s.y; s.ph = ND.rand(0, 6);
        this.saws.push(s);
      }
    }
    grab() {
      if (!this.running || !this.held) return;
      let best = null, bd = 1e9;
      for (const n of this.nodes) {
        if (n.x < this.pos.x - 40) continue;
        const d = Phaser.Math.Distance.Between(this.pos.x, this.pos.y, n.x, n.y);
        if (d < 470 && d < bd) { bd = d; best = n; }
      }
      if (best) {
        this.hook = best; this.len = Math.max(90, bd); ND.sfx('swing', 1.3, 0.6);
        this.tweens.add({ targets: best, scale: { from: 1.6, to: 1 }, duration: 200 });
      }
    }
    release() { if (this.hook) { this.hook = null; ND.sfx('jump', 1.2, 0.4); } }
    tick(dt) {
      const t = this.elapsed;
      this.nodes.forEach((n) => { if (n.moving) n.y = n.baseY + Math.sin(t * 1.6 + n.ph) * 60; n.rotation += dt; });
      this.saws.forEach((s) => { s.rotation += dt * 7; if (s.vy) s.y = s.baseY + Math.sin(t * 2 + s.ph) * 90; });
      if (this.held && !this.hook) this.grab();
      const steps = 4, h = dt / steps;
      for (let k = 0; k < steps; k++) {
        this.vel.y += G * h;
        this.pos.x += this.vel.x * h; this.pos.y += this.vel.y * h;
        if (this.hook) {
          const dx = this.pos.x - this.hook.x, dy = this.pos.y - this.hook.y, d = Math.hypot(dx, dy);
          if (d > this.len) {
            const nx = dx / d, ny = dy / d;
            this.pos.x = this.hook.x + nx * this.len; this.pos.y = this.hook.y + ny * this.len;
            const radial = this.vel.x * nx + this.vel.y * ny;
            if (radial > 0) { this.vel.x -= radial * nx; this.vel.y -= radial * ny; }
          }
          if (this.len > 110) this.len -= 70 * h; // reel in for speed
        }
      }
      this.vel.x *= 1 - 0.04 * dt;
      this.ball.setPosition(this.pos.x, this.pos.y); this.ballGlow.setPosition(this.pos.x, this.pos.y);
      this.rope.clear();
      if (this.hook) {
        this.rope.lineStyle(8, C.green, 0.18); this.rope.lineBetween(this.hook.x, this.hook.y, this.pos.x, this.pos.y);
        this.rope.lineStyle(3, ND.lighten(C.green, 0.4), 1); this.rope.lineBetween(this.hook.x, this.hook.y, this.pos.x, this.pos.y);
      }
      const cam = this.cameras.main;
      cam.scrollX = Math.max(cam.scrollX, this.pos.x - ND.W * 0.36);
      while (this.lastX < cam.scrollX + ND.W + 500) this.addNode();
      this.nodes = this.nodes.filter((n) => (n.x < cam.scrollX - 300 && n !== this.hook ? (n.destroy(), false) : true));
      this.saws = this.saws.filter((s) => (s.x < cam.scrollX - 300 ? (s.destroy(), false) : true));
      const m = Math.max(0, Math.floor((this.pos.x - this.startX) / 10));
      if (m > this.value) this.addProgress(m - this.value);
      for (const s of this.saws) if (Phaser.Math.Distance.Between(s.x, s.y, this.pos.x, this.pos.y) < s.r + 12) return this.crash('Shredded by a saw', this.pos.x, this.pos.y);
      if (this.pos.y > FLOOR - 14) return this.crash('Touched the laser floor', this.pos.x, FLOOR - 14);
      if (this.pos.y < CEIL) return this.crash('Hit the ceiling laser', this.pos.x, CEIL);
      if (this.pos.x < cam.scrollX - 30) return this.crash('Fell behind', cam.scrollX, this.pos.y);
    }
  }
  ND.register(Grapple);
})();
