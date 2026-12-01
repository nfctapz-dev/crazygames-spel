// ORBIT DODGE: a ship circles a planet on three orbits. Switch orbit to dodge
// incoming meteors, drones flying the other way and closing shock rings.
(function () {
  const { C } = ND;
  const CX = ND.W / 2, CY = ND.H / 2 + 30, ORBITS = [125, 195, 265];

  class Orbit extends ND.MiniGame {
    static meta = {
      id: 'orbit', name: 'Orbit Dodge', color: C.cyan, kind: 'time', price: 0,
      tagline: 'Switch orbits. Dodge everything.',
      howTo: 'Tap / Space / \u2191 = orbit out   \u00b7   \u2193 or tap the lower half = orbit in\nStars add +2 seconds',
      tiers: [[10, 0.5], [20, 1], [35, 2], [50, 3], [70, 5], [100, 8], [140, 13]],
      bg: { horizon: ND.H * 0.95, speed: 25 },
    };
    static drawIcon(scene, c) {
      c.add(ND.img(scene, 0, 0, 'circle', C.cyan, 26));
      c.add(scene.add.circle(0, 0, 48).setStrokeStyle(2, C.cyan, 0.5));
      const s = ND.img(scene, 48, 0, 'diamond', C.white, 9); c.add(s);
      const m = ND.img(scene, -40, -42, 'shard', C.orange, 10); m.spin = true; c.add(m);
    }
    constructor() { super('orbit'); }

    setup() {
      for (let i = 0; i < 3; i++) {
        const g = this.add.graphics().setDepth(1);
        g.lineStyle(2, C.cyan, 0.22);
        for (let a = 0; a < 64; a++) if (a % 2 === 0) g.beginPath(), g.arc(CX, CY, ORBITS[i], (a / 64) * Math.PI * 2, ((a + 1) / 64) * Math.PI * 2), g.strokePath();
      }
      this.planetGlow = this.add.image(CX, CY, 'nd-dot').setScale(9).setTint(C.purple).setAlpha(0.35).setBlendMode('ADD');
      this.planet = ND.img(this, CX, CY, 'hex', C.purple, 62, { fill: 0.35 }).setDepth(2);
      this.core = ND.img(this, CX, CY, 'circle', C.pink, 26, { fill: 0.5 }).setDepth(3);
      this.ship = ND.img(this, CX, CY - ORBITS[1], 'diamond', C.white, 13, { fill: 0.6 }).setDepth(10);
      this.shipGlow = this.add.image(0, 0, 'nd-dot').setScale(1.6).setTint(C.cyan).setBlendMode('ADD').setDepth(9);
      this.trail = ND.trail(this, this.ship, C.cyan, { depth: 8 });
      this.angle = -Math.PI / 2; this.orbit = 1; this.r = ORBITS[1];
      this.meteors = []; this.drones = []; this.rings = []; this.stars = [];
      this.tMeteor = 1.5; this.tDrone = 6; this.tRing = 12; this.tStar = 3;
      const up = () => this.switchOrbit(1), down = () => this.switchOrbit(-1);
      this.input.keyboard.on('keydown-SPACE', up); this.input.keyboard.on('keydown-UP', up); this.input.keyboard.on('keydown-W', up);
      this.input.keyboard.on('keydown-DOWN', down); this.input.keyboard.on('keydown-S', down);
      this.input.on('pointerdown', (p) => { if (p.y > 110) (p.y > ND.H * 0.62 ? down : up)(); });
    }
    switchOrbit(dir) {
      if (!this.running) return;
      let o = this.orbit + dir;
      if (o > 2) o = 0; if (o < 0) o = 2;
      if (o === this.orbit) return;
      this.orbit = o; ND.sfx('blip', 0.8 + o * 0.25, 0.6);
    }
    get speed() { return 1.5 + this.elapsed * 0.022; } // rad/s at the middle orbit

    tick(dt) {
      const t = this.elapsed, diff = 1 + t / 45;
      this.angle += (this.speed * 195 / Math.max(this.r, 100)) * dt;
      this.r += (ORBITS[this.orbit] - this.r) * Math.min(1, dt * 16);
      const sx = CX + Math.cos(this.angle) * this.r, sy = CY + Math.sin(this.angle) * this.r;
      this.ship.setPosition(sx, sy).setRotation(this.angle);
      this.shipGlow.setPosition(sx, sy);
      this.core.setScale(1 + Math.sin(t * 6) * 0.08); this.planet.rotation += dt * 0.3;

      // spawners
      if ((this.tMeteor -= dt) <= 0) { this.tMeteor = Math.max(0.28, 1.25 / diff); this.spawnMeteor(diff); if (t > 40 && Math.random() < 0.35) this.spawnMeteor(diff); }
      if (t > 8 && (this.tDrone -= dt) <= 0) { this.tDrone = Math.max(2.2, 7 - t * 0.05); this.spawnDrone(diff); }
      if (t > 15 && (this.tRing -= dt) <= 0) { this.tRing = Math.max(4, 11 - t * 0.06); this.spawnRing(diff); }
      if ((this.tStar -= dt) <= 0) { this.tStar = ND.rand(3, 5); this.spawnStar(); }

      const hit = (x, y, r) => Phaser.Math.Distance.Between(x, y, sx, sy) < r + 11;
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.x += m.vx * dt; m.y += m.vy * dt; m.rotation += m.spin * dt;
        if (hit(m.x, m.y, m.rad)) return this.crash('Hit by a meteor', sx, sy);
        if (Phaser.Math.Distance.Between(m.x, m.y, CX, CY) < 60) { ND.burst(this, m.x, m.y, C.orange, 8, 160); ND.sfx('hit', 1.5, 0.3); m.tr.destroy(); m.destroy(); this.meteors.splice(i, 1); }
      }
      for (let i = this.drones.length - 1; i >= 0; i--) {
        const d = this.drones[i];
        d.life -= dt;
        if (d.warn > 0) { d.warn -= dt; d.setAlpha(0.3 + 0.5 * Math.abs(Math.sin(d.warn * 14))); if (d.warn <= 0) d.setAlpha(1); continue; }
        d.a -= d.w * dt; d.setPosition(CX + Math.cos(d.a) * ORBITS[d.o], CY + Math.sin(d.a) * ORBITS[d.o]).setRotation(d.a + Math.PI);
        if (hit(d.x, d.y, 15)) return this.crash('Head-on with a drone', sx, sy);
        if (d.life <= 0) { ND.burst(this, d.x, d.y, C.red, 10, 150); d.tr.destroy(); d.destroy(); this.drones.splice(i, 1); }
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const g = this.rings[i];
        const prev = g.rad; g.rad -= g.v * dt; g.gapA += g.gapW * dt;
        this.drawRing(g);
        if ((prev - this.r) * (g.rad - this.r) <= 0) { // ring passes the ship's radius
          const da = Math.abs(Phaser.Math.Angle.Wrap(this.angle - g.gapA));
          if (da > g.gap / 2) return this.crash('Caught by a shock ring', sx, sy);
          ND.sfx('perfect', 1.2, 0.5); ND.popText(this, sx, sy - 30, 'THREADED!', C.green, 24); this.addBonus(1);
        }
        if (g.rad < 70) { g.gfx.destroy(); this.rings.splice(i, 1); }
      }
      for (let i = this.stars.length - 1; i >= 0; i--) {
        const s = this.stars[i];
        s.life -= dt; s.rotation += dt * 2; s.setScale(1 + Math.sin(this.elapsed * 8) * 0.12);
        if (hit(s.x, s.y, 16)) { this.addBonus(2); ND.sfx('coin'); ND.burst(this, s.x, s.y, C.yellow, 18, 260); ND.popText(this, s.x, s.y - 20, '+2s', C.yellow, 26); s.destroy(); this.stars.splice(i, 1); continue; }
        if (s.life <= 0) { this.tweens.add({ targets: s, alpha: 0, scale: 0, duration: 200, onComplete: () => s.destroy() }); this.stars.splice(i, 1); }
      }
    }
    spawnMeteor(diff) {
      const a = ND.rand(0, Math.PI * 2), d = 820, rad = ND.rand(11, 20);
      const m = ND.img(this, CX + Math.cos(a) * d, CY + Math.sin(a) * d, 'shard', C.orange, rad).setDepth(6);
      // aim at a point on a random orbit near the planet, so meteors cross the lanes
      const ta = a + Math.PI + ND.rand(-0.5, 0.5), tr = ND.pick([0, 0, ORBITS[0], ORBITS[1]]);
      const tx = CX + Math.cos(ta) * tr * 0.3, ty = CY + Math.sin(ta) * tr * 0.3;
      const sp = ND.rand(170, 240) * Math.min(2.2, diff), ang = Math.atan2(ty - m.y, tx - m.x);
      m.vx = Math.cos(ang) * sp; m.vy = Math.sin(ang) * sp; m.rad = rad; m.spin = ND.rand(-3, 3);
      m.tr = ND.trail(this, m, C.orange, { scale: rad / 30, life: 260, depth: 5 });
      this.meteors.push(m);
    }
    spawnDrone(diff) {
      const o = ND.randInt(0, 2), a = this.angle + ND.rand(2.2, 3.4); // appears ahead of the player, telegraphed
      const d = ND.img(this, CX + Math.cos(a) * ORBITS[o], CY + Math.sin(a) * ORBITS[o], 'tri', C.red, 15, { fill: 0.4 }).setDepth(7);
      d.o = o; d.a = a; d.w = (0.9 + diff * 0.25) * 195 / ORBITS[o]; d.warn = 0.9; d.life = 6;
      d.tr = ND.trail(this, d, C.red, { depth: 6, scale: 0.45 });
      this.drones.push(d); ND.sfx('tick', 0.7);
    }
    spawnRing(diff) {
      const g = { rad: 520, v: 120 + diff * 25, gap: Math.max(0.9, 1.7 - diff * 0.15), gapA: this.angle + ND.rand(1.5, 4.5), gapW: ND.rand(-0.5, 0.5), gfx: this.add.graphics().setDepth(4) };
      this.rings.push(g); ND.sfx('swing', 0.6);
    }
    drawRing(g) {
      const gfx = g.gfx; gfx.clear();
      const a0 = g.gapA + g.gap / 2, a1 = g.gapA - g.gap / 2 + Math.PI * 2;
      gfx.lineStyle(14, C.pink, 0.18); gfx.beginPath(); gfx.arc(CX, CY, g.rad, a0, a1); gfx.strokePath();
      gfx.lineStyle(4, C.pink, 0.95); gfx.beginPath(); gfx.arc(CX, CY, g.rad, a0, a1); gfx.strokePath();
    }
    spawnStar() {
      const o = ND.randInt(0, 2), a = this.angle + ND.rand(1.2, 4);
      const s = ND.img(this, CX + Math.cos(a) * ORBITS[o], CY + Math.sin(a) * ORBITS[o], 'star', C.yellow, 15, { fill: 0.5 }).setDepth(7);
      s.life = 7; s.setScale(0); this.tweens.add({ targets: s, scale: 1, duration: 250, ease: 'Back.out' });
      this.stars.push(s);
    }
  }
  ND.register(Orbit);
})();
