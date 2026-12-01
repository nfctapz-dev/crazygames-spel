// NEON HOP: bounce upward from platform to platform. Steer left/right, the
// screen wraps. Crumbling pads break, springs launch you, sparks and sweeping
// lasers kill. Falling off the bottom ends the run.
(function () {
  const { C } = ND;
  const PW = 104, GRAV = 1900, JUMP = 960, PX_PER_M = 20;

  class Hop extends ND.MiniGame {
    static meta = {
      id: 'hop', name: 'Neon Hop', color: C.purple, kind: 'progress', unit: 'm', price: 500,
      tagline: 'Bounce up. Never look down.',
      howTo: '\u2190 \u2192 / A D, or hold the left / right side of the screen   \u00b7   orange pads crumble, yellow pads launch',
      tiers: [[25, 0.5], [60, 1], [120, 2], [190, 3], [280, 5], [400, 9], [560, 15]],
      bg: { grid: false, stars: 110 },
    };
    static drawIcon(scene, c) {
      c.add(scene.add.rectangle(-26, 40, 70, 10, C.cyan, 0.3).setStrokeStyle(3, C.cyan));
      c.add(scene.add.rectangle(30, 0, 60, 10, C.orange, 0.3).setStrokeStyle(3, C.orange));
      c.add(scene.add.rectangle(-10, -42, 60, 10, C.yellow, 0.3).setStrokeStyle(3, C.yellow));
      c.add(ND.img(scene, -24, 8, 'square', C.purple, 14, { fill: 0.5 }));
    }
    constructor() { super('hop'); }

    setup() {
      this.plats = []; this.hazards = []; this.lasers = [];
      this.topY = ND.H - 40;
      this.addPlat(ND.W / 2, ND.H - 40, 'normal');
      while (this.topY > -ND.H) this.spawnRow();
      this.p = ND.img(this, ND.W / 2, ND.H - 90, 'square', C.purple, 18, { fill: 0.5 }).setDepth(10);
      this.pGlow = this.add.image(0, 0, 'nd-dot').setScale(2.2).setTint(C.purple).setBlendMode('ADD').setDepth(9);
      this.trail = ND.trail(this, this.p, C.purple, { depth: 8 });
      this.vx = 0; this.vy = -JUMP; this.startY = this.p.y; this.maxClimb = 0;
      this.keys = this.input.keyboard.addKeys('A,D,LEFT,RIGHT');
    }
    height(y) { return (this.startY - y) / PX_PER_M; }
    addPlat(x, y, type) {
      const col = { normal: C.cyan, move: C.green, crumble: C.orange, spring: C.yellow }[type];
      const r = this.add.rectangle(x, y, PW, 14, col, 0.3).setStrokeStyle(3, col).setDepth(4);
      const glow = this.add.rectangle(x, y, PW + 16, 26, col, 0.12).setBlendMode('ADD').setDepth(3);
      r.glow = glow; r.type = type; r.dir = Math.random() < 0.5 ? -1 : 1; r.spd = ND.rand(90, 170);
      this.plats.push(r); return r;
    }
    spawnRow() {
      const h = this.height(this.topY);
      const gap = ND.rand(85, 115) + Math.min(105, h * 0.3);
      this.topY -= gap;
      const x = ND.rand(70, ND.W - 70), r = Math.random();
      let type = 'normal';
      if (h > 30 && r < Math.min(0.35, 0.1 + h / 900)) type = 'move';
      else if (h > 60 && r < Math.min(0.6, 0.35 + h / 1000)) type = 'crumble';
      else if (r > 0.94) type = 'spring';
      this.addPlat(x, this.topY, type);
      if (type === 'crumble') this.addPlat(Phaser.Math.Wrap(x + ND.rand(300, 600), 70, ND.W - 70), this.topY - ND.rand(10, 40), 'normal'); // always a safe option
      if (h > 50 && Math.random() < Math.min(0.35, h / 800)) {
        const s = ND.img(this, ND.rand(60, ND.W - 60), this.topY - gap / 2, 'star', C.red, 16, { fill: 0.4 }).setDepth(6);
        s.vx = h > 150 ? ND.rand(-120, 120) : 0; this.hazards.push(s);
      }
      if (h > 200 && Math.random() < 0.12) this.lasers.push({ y: this.topY - gap / 2, t: ND.rand(0, 3), g: this.add.graphics().setDepth(5) });
    }
    tick(dt) {
      const k = this.keys, ptr = this.input.activePointer;
      let dir = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      if (!dir && ptr.isDown && ptr.y > 110) dir = ptr.x < ND.W / 2 ? -1 : 1;
      this.vx += (dir * 640 - this.vx) * Math.min(1, dt * 9);
      this.vy += GRAV * dt;
      const prevY = this.p.y;
      this.p.x = Phaser.Math.Wrap(this.p.x + this.vx * dt, -20, ND.W + 20);
      this.p.y += this.vy * dt;
      this.p.rotation += this.vx * dt * 0.01;
      this.p.setScale(1 - Math.min(0.25, Math.abs(this.vy) / 6000), 1 + Math.min(0.25, Math.abs(this.vy) / 6000));
      this.pGlow.setPosition(this.p.x, this.p.y);
      if (this.vy > 0) {
        for (const pl of this.plats) {
          if (pl.gone) continue;
          const top = pl.y - 7;
          if (prevY + 18 <= top && this.p.y + 18 >= top && Math.abs(this.p.x - pl.x) < PW / 2 + 16) {
            this.p.y = top - 18;
            if (pl.type === 'crumble') { pl.gone = true; ND.sfx('drop', 0.8); ND.burst(this, pl.x, pl.y, C.orange, 14, 220, { gravity: 600 }); this.tweens.add({ targets: [pl, pl.glow], y: pl.y + 400, alpha: 0, angle: 20, duration: 600 }); this.vy = -JUMP * 0.85; }
            else if (pl.type === 'spring') { this.vy = -JUMP * 1.65; ND.sfx('power', 1.2); ND.burst(this, pl.x, top, C.yellow, 20, 300, { angle: { min: 200, max: 340 } }); }
            else { this.vy = -JUMP; ND.sfx('jump', 0.9 + Math.random() * 0.2, 0.5); }
            this.tweens.add({ targets: pl, scaleY: { from: 0.5, to: 1 }, duration: 150 });
            break;
          }
        }
      }
      this.plats.forEach((pl) => { if (pl.type === 'move' && !pl.gone) { pl.x += pl.dir * pl.spd * dt; if (pl.x < 70 || pl.x > ND.W - 70) pl.dir *= -1; pl.glow.x = pl.x; } });
      const cam = this.cameras.main;
      const target = this.p.y - ND.H * 0.42;
      if (target < cam.scrollY) cam.scrollY = target;
      while (this.topY > cam.scrollY - 200) this.spawnRow();
      const bottom = cam.scrollY + ND.H;
      this.plats = this.plats.filter((pl) => (pl.y > bottom + 120 ? (pl.glow.destroy(), pl.destroy(), false) : true));
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const s = this.hazards[i];
        s.rotation += dt * 4; if (s.vx) { s.x += s.vx * dt; if (s.x < 40 || s.x > ND.W - 40) s.vx *= -1; }
        if (Phaser.Math.Distance.Between(s.x, s.y, this.p.x, this.p.y) < 30) return this.crash('Zapped by a spark', this.p.x, this.p.y);
        if (s.y > bottom + 120) { s.destroy(); this.hazards.splice(i, 1); }
      }
      for (let i = this.lasers.length - 1; i >= 0; i--) {
        const L = this.lasers[i]; L.t += dt; const g = L.g; g.clear();
        const phase = L.t % 3.2; // 1.2 s warning, 0.8 s firing, then off
        if (phase < 1.2) { g.lineStyle(2, C.red, 0.25 + 0.25 * Math.sin(L.t * 20)); g.lineBetween(0, L.y, ND.W, L.y); }
        else if (phase < 2) {
          g.lineStyle(16, C.red, 0.25); g.lineBetween(0, L.y, ND.W, L.y); g.lineStyle(4, 0xffffff, 0.9); g.lineBetween(0, L.y, ND.W, L.y);
          if (Math.abs(this.p.y - L.y) < 20) return this.crash('Cut by a laser', this.p.x, this.p.y);
        }
        if (L.y > bottom + 120) { g.destroy(); this.lasers.splice(i, 1); }
      }
      const climbed = Math.max(0, Math.floor(this.height(this.p.y)));
      if (climbed > this.value) this.addProgress(climbed - this.value);
      if (this.p.y > bottom + 40) return this.crash('Fell into the void', this.p.x, bottom - 10);
    }
  }
  ND.register(Hop);
})();
