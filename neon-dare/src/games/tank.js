// TANK SIEGE: drive a neon tank through waves of enemy tanks. Your turret aims
// and fires at the nearest enemy by itself, so the skill is in moving: dodge
// bullets, use the walls as cover, and watch for sniper beams and rushers.
(function () {
  const { C } = ND;
  const WALLS = [[640, 400, 180, 30], [330, 280, 30, 150], [950, 520, 30, 150], [300, 560, 150, 30], [980, 250, 150, 30]];

  class Tank extends ND.MiniGame {
    static meta = {
      id: 'tank', name: 'Tank Siege', color: C.orange, kind: 'progress', unit: 'waves', price: 3000,
      tagline: 'Dodge, take cover, clear the waves.',
      howTo: 'Drive with WASD / arrows or hold toward a spot   \u00b7   you fire automatically   \u00b7   red beams = sniper about to fire',
      tiers: [[1, 0.5], [2, 1], [4, 2], [6, 3], [8, 5], [11, 9], [15, 15]],
      bg: { grid: false, stars: 30 }, bgColor: C.orange,
    };
    static drawIcon(scene, c) {
      c.add(ND.img(scene, -14, 14, 'square', C.orange, 22, { fill: 0.35 }));
      c.add(scene.add.rectangle(14, 4, 40, 8, C.orange, 0.8));
      c.add(ND.img(scene, 40, -36, 'tri', C.red, 12));
      c.add(ND.img(scene, 30, -6, 'circle', C.yellow, 4, { fill: 1 }));
    }
    constructor() { super('tank'); }

    makeTank(x, y, color, size = 22) {
      const c = this.add.container(x, y).setDepth(6);
      c.add(this.add.image(0, 0, ND.tex(this, 'square', color, size, { fill: 0.3 })));
      c.gun = this.add.container(0, 0, [this.add.rectangle(size * 0.9, 0, size * 1.3, size * 0.36, color, 0.9), this.add.image(0, 0, ND.tex(this, 'circle', color, size * 0.5, { fill: 0.6 }))]);
      c.add(c.gun);
      return c;
    }
    setup() {
      const g = this.add.graphics().setDepth(-10);
      g.lineStyle(1, C.orange, 0.1);
      for (let x = 0; x <= ND.W; x += 80) g.lineBetween(x, 0, x, ND.H);
      for (let y = 0; y <= ND.H; y += 80) g.lineBetween(0, y, ND.W, y);
      this.walls = WALLS.map(([x, y, w, h]) => {
        this.add.rectangle(x, y, w + 14, h + 14, C.purple, 0.1).setBlendMode('ADD');
        return this.add.rectangle(x, y, w, h, C.purple, 0.25).setStrokeStyle(3, C.purple).setDepth(2);
      });
      this.p = this.makeTank(ND.W / 2, ND.H - 90, C.cyan, 22);
      this.hp = this.maxHp = 6; this.wave = 0; this.enemies = []; this.bullets = []; this.fireT = 0; this.invuln = 0;
      this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
      this.hearts = ND.text(this, 28, 96, '', 20, C.cyan, { ox: 0 }).setDepth(300).setScrollFactor(0);
      this.waveSize = 1; this.cleared = 0;
      this.pending = 0;
    }
    onStart() { this.nextWave(); }
    nextWave() {
      this.wave++;
      const n = 2 + Math.floor(this.wave * 1.4);
      this.waveSize = n; this.cleared = 0;
      for (let i = 0; i < n; i++) this.time.delayedCall(i * 350, () => !this.over && this.spawn());
      const t = ND.text(this, ND.W / 2, ND.H / 2 - 80, 'WAVE ' + this.wave, 64, C.orange).setDepth(250);
      this.tweens.add({ targets: t, alpha: 0, scale: 1.3, delay: 700, duration: 400, onComplete: () => t.destroy() });
      ND.sfx('powerBig', 0.8);
    }
    spawn() {
      const w = this.wave, roll = Math.random();
      const type = w >= 4 && roll < 0.2 ? 'sniper' : w >= 2 && roll < 0.45 ? 'rusher' : 'grunt';
      const cfg = { grunt: [C.red, 20, 2, 70, 2.2], rusher: [C.pink, 16, 1, 210, 99], sniper: [C.yellow, 20, 3, 40, 3.2] }[type];
      let x, y;
      do { const side = ND.randInt(0, 3); x = side === 0 ? 40 : side === 1 ? ND.W - 40 : ND.rand(60, ND.W - 60); y = side === 2 ? 150 : side === 3 ? ND.H - 40 : ND.rand(150, ND.H - 60); }
      while (Phaser.Math.Distance.Between(x, y, this.p.x, this.p.y) < 300);
      const e = this.makeTank(x, y, cfg[0], cfg[1]);
      e.type = type; e.r = cfg[1]; e.hp = cfg[2] * (1 + w * 0.12); e.spd = cfg[3]; e.fire = ND.rand(1, cfg[4]); e.rate = cfg[4]; e.aim = 0;
      e.setScale(0); this.tweens.add({ targets: e, scale: 1, duration: 250 });
      this.enemies.push(e);
    }
    blocked(x, y, r) {
      if (x < r || x > ND.W - r || y < 130 + r || y > ND.H - r) return true;
      return this.walls.some((w) => Math.abs(x - w.x) < w.width / 2 + r && Math.abs(y - w.y) < w.height / 2 + r);
    }
    move(o, dx, dy, r) { if (!this.blocked(o.x + dx, o.y, r)) o.x += dx; if (!this.blocked(o.x, o.y + dy, r)) o.y += dy; }
    shoot(from, a, enemy, speed) {
      const b = this.add.image(from.x + Math.cos(a) * 30, from.y + Math.sin(a) * 30, ND.tex(this, 'circle', enemy ? C.red : C.yellow, enemy ? 6 : 5, { fill: 0.9 })).setDepth(5);
      b.vx = Math.cos(a) * speed; b.vy = Math.sin(a) * speed; b.enemy = enemy;
      this.bullets.push(b);
      ND.sfx('shoot', enemy ? 0.7 : 1.1, enemy ? 0.25 : 0.3);
    }
    tick(dt) {
      const k = this.keys, ptr = this.input.activePointer, p = this.p;
      let dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      let dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
      if (!dx && !dy && ptr.isDown && ptr.y > 110 && Phaser.Math.Distance.Between(p.x, p.y, ptr.x, ptr.y) > 24) { const a = Phaser.Math.Angle.Between(p.x, p.y, ptr.x, ptr.y); dx = Math.cos(a); dy = Math.sin(a); }
      if (dx || dy) { const l = Math.hypot(dx, dy); this.move(p, (dx / l) * 270 * dt, (dy / l) * 270 * dt, 24); p.rotation = Phaser.Math.Angle.RotateTo(p.rotation, Math.atan2(dy, dx), 12 * dt); }
      this.invuln -= dt; p.alpha = this.invuln > 0 ? 0.5 + 0.5 * Math.sin(this.elapsed * 40) : 1;
      let near = null, nd = 1e9;
      for (const e of this.enemies) { const d = Phaser.Math.Distance.Between(p.x, p.y, e.x, e.y); if (d < nd) { nd = d; near = e; } }
      if (near) {
        const a = Phaser.Math.Angle.Between(p.x, p.y, near.x, near.y);
        p.gun.rotation = a - p.rotation;
        if ((this.fireT -= dt) <= 0) { this.fireT = 0.38; this.shoot(p, a, false, 720); }
      }
      for (const e of this.enemies) {
        const a = Phaser.Math.Angle.Between(e.x, e.y, p.x, p.y), d = Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y);
        if (e.type === 'rusher') { this.move(e, Math.cos(a) * e.spd * dt, Math.sin(a) * e.spd * dt, e.r); e.rotation = a; if (d < e.r + 22) { this.damage(2); e.hp = 0; this.kill(e); continue; } }
        else if (d > (e.type === 'sniper' ? 420 : 240)) { this.move(e, Math.cos(a) * e.spd * dt, Math.sin(a) * e.spd * dt, e.r); e.rotation = a; }
        e.gun.rotation = a - e.rotation;
        if (e.type === 'rusher') continue;
        e.fire -= dt;
        if (e.type === 'sniper') {
          if (!e.beam) e.beam = this.add.graphics().setDepth(4);
          e.beam.clear();
          if (e.fire < 1) { e.beam.lineStyle(2, C.red, 0.3 + 0.5 * (1 - e.fire)); e.beam.lineBetween(e.x, e.y, e.x + Math.cos(a) * 1600, e.y + Math.sin(a) * 1600); }
        }
        if (e.fire <= 0) { e.fire = ND.rand(e.rate * 0.7, e.rate) - Math.min(0.8, this.wave * 0.05); this.shoot(e, a, true, e.type === 'sniper' ? 900 : 300 + this.wave * 12); }
      }
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt;
        let gone = this.blocked(b.x, b.y, 2) && b.y > 130;
        if (b.x < -20 || b.x > ND.W + 20 || b.y < 100 || b.y > ND.H + 20) gone = true;
        if (!gone && b.enemy && Phaser.Math.Distance.Between(b.x, b.y, p.x, p.y) < 24) { gone = true; this.damage(1); }
        if (!gone && !b.enemy) {
          const e = this.enemies.find((e) => Phaser.Math.Distance.Between(b.x, b.y, e.x, e.y) < e.r + 6);
          if (e) { gone = true; e.hp--; if (e.hp <= 0) this.kill(e); else { e.list[0].setTintFill(0xffffff); this.time.delayedCall(60, () => e.active && e.list[0].clearTint()); } }
        }
        if (gone) { if (this.blocked(b.x, b.y, 2)) ND.burst(this, b.x, b.y, b.enemy ? C.red : C.yellow, 4, 120, { life: 250, scale: 0.3 }); b.destroy(); this.bullets.splice(i, 1); }
      }
      if (this.over) return;
      if (!this.enemies.length && this.cleared >= this.waveSize && !this.between) {
        this.between = true; if (this.hp < this.maxHp) this.hp++;
        this.time.delayedCall(900, () => { this.between = false; if (!this.over) this.nextWave(); });
      }
      this.hearts.setText('ARMOR ' + '\u25a0'.repeat(Math.max(0, this.hp)) + '\u25a1'.repeat(Math.max(0, this.maxHp - this.hp)));
    }
    kill(e) {
      ND.burst(this, e.x, e.y, C.orange, 22, 320); ND.sfx('boom', 1.2, 0.6); ND.shake(this, 80, 0.004);
      if (e.beam) e.beam.destroy();
      e.destroy(); this.enemies.splice(this.enemies.indexOf(e), 1);
      this.cleared++; this.value = this.wave - 1 + Math.min(1, this.cleared / this.waveSize);
    }
    damage(n) {
      if (this.invuln > 0 || this.over) return;
      this.hp -= n; this.invuln = 0.8; ND.sfx('hit'); ND.shake(this, 150, 0.01); ND.flash(this, C.red, 150, 0.25);
      if (this.hp <= 0) this.crash('Tank destroyed', this.p.x, this.p.y);
    }
  }
  ND.register(Tank);
})();
