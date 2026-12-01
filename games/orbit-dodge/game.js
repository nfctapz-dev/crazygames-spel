// Orbit Dodge: a satellite circles a planet. Tap / Space switches between the
// inner and outer orbit. Dodge incoming debris, collect stars.
const { W, H } = Kit;
const KEY = 'orbit-dodge';
const CX = W / 2, CY = H / 2 + 20, ORBITS = [130, 220];

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#0b1026');
    for (let i = 0; i < 90; i++) this.add.circle(Kit.rand(0, W), Kit.rand(0, H), Kit.rand(0.5, 2), 0xffffff, Kit.rand(0.2, 0.8));
    ORBITS.forEach((r) => this.add.circle(CX, CY, r).setStrokeStyle(2, 0x334155));
    this.planet = this.add.circle(CX, CY, 70, 0x3b82f6);
    this.add.circle(CX - 20, CY - 15, 18, 0x60a5fa); this.add.circle(CX + 25, CY + 20, 12, 0x60a5fa);
    this.ship = this.add.container(0, 0, [this.add.rectangle(0, 0, 26, 26, 0xf8fafc), this.add.rectangle(-22, 0, 18, 8, 0x38bdf8), this.add.rectangle(22, 0, 18, 8, 0x38bdf8)]);
    this.angle = -Math.PI / 2; this.orbit = 1; this.r = ORBITS[1];
    this.speed = 1.6; this.time0 = 0; this.score = 0; this.stars = 0;
    this.things = []; this.spawn = 1;
    this.scoreText = Kit.text(this, 24, 20, '', 34, '#fff', 0);
    Kit.text(this, W / 2, H - 30, 'Tap / Space: switch orbit', 22, '#94a3b8');
    const sw = () => { this.orbit = 1 - this.orbit; Kit.beep(this.orbit ? 520 : 390, 0.05, 'triangle'); };
    this.input.on('pointerdown', sw);
    this.input.keyboard.on('keydown-SPACE', sw);
    this.input.keyboard.on('keydown-UP', () => { if (this.orbit === 0) sw(); });
    this.input.keyboard.on('keydown-DOWN', () => { if (this.orbit === 1) sw(); });
    CG.gameplayStart();
  }
  update(_t, ms) {
    const dt = Kit.dt(ms);
    this.time0 += dt;
    this.speed = 1.6 + this.time0 * 0.02;
    this.angle += this.speed * dt * (this.orbit ? 0.8 : 1.2);
    this.r += (ORBITS[this.orbit] - this.r) * Math.min(1, dt * 14);
    this.ship.setPosition(CX + Math.cos(this.angle) * this.r, CY + Math.sin(this.angle) * this.r);
    this.ship.rotation = this.angle + Math.PI / 2;

    if ((this.spawn -= dt) <= 0) {
      this.spawn = Math.max(0.35, 1.3 - this.time0 * 0.015);
      const a = Kit.rand(0, Math.PI * 2), star = Math.random() < 0.3;
      const o = star ? this.add.star(0, 0, 5, 8, 18, 0xfacc15) : this.add.circle(0, 0, Kit.rand(12, 22), 0x9ca3af).setStrokeStyle(3, 0x6b7280);
      o.a = a; o.dist = 760; o.v = Kit.rand(140, 200) + this.time0 * 2; o.star = star;
      this.things.push(o);
    }
    for (let i = this.things.length - 1; i >= 0; i--) {
      const o = this.things[i];
      o.dist -= o.v * dt; o.a += 0.15 * dt; o.rotation += dt * 2;
      o.setPosition(CX + Math.cos(o.a) * o.dist, CY + Math.sin(o.a) * o.dist);
      const hit = Phaser.Math.Distance.Between(o.x, o.y, this.ship.x, this.ship.y) < (o.star ? 30 : (o.radius || 18) + 12);
      if (hit && o.star) { this.stars++; Kit.beep(880, 0.08, 'sine'); Kit.burst(this, o.x, o.y, 0xfacc15); o.destroy(); this.things.splice(i, 1); continue; }
      if (hit) { Kit.burst(this, this.ship.x, this.ship.y, 0xf87171, 20); return Kit.gameOver(this, KEY, this.points(), { bg: '#0b1026', extra: 'Stars: ' + this.stars }); }
      if (o.dist < 70) { Kit.burst(this, o.x, o.y, o.star ? 0xfacc15 : 0x9ca3af, 6, 120); o.destroy(); this.things.splice(i, 1); }
    }
    this.scoreText.setText('Score: ' + this.points());
  }
  points() { return Math.floor(this.time0 * 5) + this.stars * 25; }
}
Kit.boot([Play], { bg: '#0b1026' });
