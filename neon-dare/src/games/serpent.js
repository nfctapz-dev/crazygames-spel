// SERPENT SWARM: steer a neon serpent through an endless swarm. Every body
// segment fires at nearby enemies by itself. Collect shards to level up and pick
// an upgrade. Touching enemies drains your shield.
(function () {
  const { C } = ND;
  const UPGRADES = [
    ['LONGER', '+2 segments = more guns', (s) => { s.addSeg(); s.addSeg(); }],
    ['RAPID FIRE', 'Shoot 20% faster', (s) => { s.fireRate *= 0.8; }],
    ['PIERCE', '+50% damage', (s) => { s.dmg *= 1.5; }],
    ['THRUSTERS', 'Move 12% faster', (s) => { s.speed *= 1.12; }],
    ['MAGNET', 'Pull shards from further away', (s) => { s.magnet *= 1.5; }],
    ['REPAIR', 'Restore the full shield', (s) => { s.hp = s.maxHp; }],
    ['ARMOR', '+30 max shield', (s) => { s.maxHp += 30; s.hp += 30; }],
    ['RANGE', 'Guns reach 25% further', (s) => { s.range *= 1.25; }],
  ];

  class Serpent extends ND.MiniGame {
    static meta = {
      id: 'serpent', name: 'Serpent Swarm', color: C.green, kind: 'time', price: 1500,
      tagline: 'Grow, upgrade, outlast the swarm.',
      howTo: 'Steer with the mouse / finger or WASD   \u00b7   your body shoots by itself   \u00b7   grab shards to level up',
      tiers: [[15, 0.5], [30, 1], [50, 2], [75, 3], [105, 5], [150, 9], [210, 15]],
      bg: { grid: false, stars: 60 }, bgColor: C.green,
    };
    static drawIcon(scene, c) {
      [[-40, 20], [-24, 8], [-6, 0], [12, -6], [30, -14]].forEach(([x, y], i) => c.add(ND.img(scene, x, y, 'circle', C.green, i === 4 ? 13 : 10, { fill: 0.4 })));
      c.add(ND.img(scene, 40, 36, 'tri', C.red, 11)); c.add(ND.img(scene, -10, -44, 'diamond', C.red, 10));
    }
    constructor() { super('serpent'); }

    setup() {
      const g = this.add.graphics().setDepth(-10);
      g.lineStyle(1, C.green, 0.12);
      for (let x = 0; x <= ND.W; x += 64) g.lineBetween(x, 0, x, ND.H);
      for (let y = 0; y <= ND.H; y += 64) g.lineBetween(0, y, ND.W, y);
      this.heading = 0; this.speed = 230; this.fireRate = 0.85; this.dmg = 1; this.magnet = 90; this.range = 280;
      this.hp = this.maxHp = 100; this.xp = 0; this.need = 6; this.level = 1; this.kills = 0;
      this.trailPts = []; this.segs = [];
      this.head = ND.img(this, ND.W / 2, ND.H / 2 + 40, 'circle', C.green, 17, { fill: 0.55 }).setDepth(6);
      this.head.radius = 16;
      for (let i = 0; i < 3; i++) this.addSeg();
      this.enemies = []; this.bullets = []; this.gems = [];
      this.spawnT = 1;
      this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
      this.xpBar = this.add.rectangle(ND.W / 2 - 200, 122, 0, 6, C.green).setOrigin(0, 0.5).setDepth(300).setScrollFactor(0);
      this.add.rectangle(ND.W / 2, 122, 400, 6).setStrokeStyle(1, C.green, 0.6).setDepth(300).setScrollFactor(0);
      this.hpBar = this.add.rectangle(28, 96, 180, 8, C.cyan).setOrigin(0, 0.5).setDepth(300).setScrollFactor(0);
      this.add.rectangle(28, 96, 180, 8).setOrigin(0, 0.5).setStrokeStyle(1, C.cyan, 0.6).setDepth(300).setScrollFactor(0);
      this.lvText = ND.text(this, ND.W / 2 + 220, 122, 'LV 1', 14, C.green, { ox: 0 }).setDepth(300);
    }
    addSeg() {
      const last = this.segs[this.segs.length - 1] || this.head;
      const s = ND.img(this, last.x, last.y, 'circle', C.green, 12, { fill: 0.3 }).setDepth(5);
      s.radius = 12; s.cool = Math.random(); this.segs.push(s);
    }
    spawnEnemy() {
      const t = this.elapsed;
      const side = ND.randInt(0, 3), x = side === 0 ? -30 : side === 1 ? ND.W + 30 : ND.rand(0, ND.W), y = side === 2 ? -30 : side === 3 ? ND.H + 30 : ND.rand(0, ND.H);
      const roll = Math.random();
      const type = t > 60 && roll < 0.07 ? 'brute' : t > 20 && roll < 0.3 ? 'dart' : 'grunt';
      const cfg = { grunt: ['tri', C.red, 13, 2, 95, 1], dart: ['diamond', C.orange, 11, 1.2, 190, 1], brute: ['hex', C.pink, 28, 18, 60, 6] }[type];
      const e = ND.img(this, x, y, cfg[0], cfg[1], cfg[2], { fill: 0.35 }).setDepth(4);
      const scale = 1 + t / 70;
      e.radius = cfg[2]; e.hp = cfg[3] * scale; e.spd = cfg[4] * (1 + t / 300); e.xp = cfg[5]; e.col = cfg[1];
      this.enemies.push(e);
    }
    levelUp() {
      this.halt = true; this.level++; this.xp = 0; this.need = Math.floor(this.need * 1.4) + 2;
      this.lvText.setText('LV ' + this.level);
      ND.sfx('powerBig');
      const picks = Phaser.Utils.Array.Shuffle(UPGRADES.slice()).slice(0, 3);
      const ui = this.add.container(0, 0).setDepth(450).setScrollFactor(0);
      ui.add(this.add.rectangle(ND.W / 2, ND.H / 2, ND.W, ND.H, 0x000000, 0.7).setInteractive());
      ui.add(ND.text(this, ND.W / 2, 170, 'LEVEL ' + this.level + '  \u00b7  PICK AN UPGRADE', 38, C.green));
      const choose = (u) => { u[2](this); ui.destroy(); this.input.keyboard.off('keydown', onKey); this.halt = false; ND.sfx('perfect'); };
      picks.forEach((u, i) => {
        const b = ND.button(this, ND.W / 2 - 380 + i * 380, 380, 340, 190, (i + 1) + '. ' + u[0], C.green, () => choose(u), { size: 24, sub: ' ', fill: 0.12 });
        b.label.y = -34; b.sub.setText(u[1]).setWordWrapWidth(300).setY(30).setFontSize(22);
        ui.add(b);
      });
      const onKey = (e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= 3) choose(picks[n - 1]); };
      this.input.keyboard.on('keydown', onKey);
    }
    tick(dt) {
      const k = this.keys, ptr = this.input.activePointer, h = this.head;
      let dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      let dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
      let want = null;
      if (dx || dy) want = Math.atan2(dy, dx);
      else if ((ptr.isDown || ptr.pointerType === 'mouse') && Phaser.Math.Distance.Between(ptr.x, ptr.y, h.x, h.y) > 30) want = Math.atan2(ptr.y - h.y, ptr.x - h.x);
      if (want !== null) this.heading = Phaser.Math.Angle.RotateTo(this.heading, want, 5.5 * dt);
      h.x = ND.clamp(h.x + Math.cos(this.heading) * this.speed * dt, 18, ND.W - 18);
      h.y = ND.clamp(h.y + Math.sin(this.heading) * this.speed * dt, 140, ND.H - 18);
      h.rotation = this.heading;
      this.trailPts.unshift([h.x, h.y]);
      let idx = 0, acc = 0;
      for (const s of this.segs) {
        while (idx < this.trailPts.length - 1 && acc < 22) { acc += Phaser.Math.Distance.Between(...this.trailPts[idx], ...this.trailPts[idx + 1]); idx++; }
        acc -= 22; if (this.trailPts[idx]) s.setPosition(...this.trailPts[idx]);
      }
      if (this.trailPts.length > 3000) this.trailPts.length = 3000;
      const t = this.elapsed;
      if ((this.spawnT -= dt) <= 0) { this.spawnT = Math.max(0.1, 1.0 - t / 80); this.spawnEnemy(); if (t > 40) this.spawnEnemy(); if (t > 100) this.spawnEnemy(); }
      for (const s of this.segs) {
        if ((s.cool -= dt) > 0) continue;
        let tgt = null, td = this.range;
        for (const e of this.enemies) { const d = Phaser.Math.Distance.Between(s.x, s.y, e.x, e.y); if (d < td) { td = d; tgt = e; } }
        if (!tgt) continue;
        s.cool = this.fireRate;
        const a = Phaser.Math.Angle.Between(s.x, s.y, tgt.x, tgt.y);
        const b = this.add.image(s.x, s.y, 'nd-spark').setTint(C.green).setBlendMode('ADD').setRotation(a).setDepth(3);
        b.vx = Math.cos(a) * 640; b.vy = Math.sin(a) * 640; b.life = 0.6; this.bullets.push(b);
        ND.sfx('shoot', 1.3 + Math.random() * 0.3, 0.25);
      }
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        const e = this.enemies.find((e) => Phaser.Math.Distance.Between(b.x, b.y, e.x, e.y) < e.radius + 6);
        if (e) {
          e.hp -= this.dmg; b.life = 0; e.setTintFill(0xffffff); this.time.delayedCall(50, () => e.active && e.clearTint());
          if (e.hp <= 0) {
            this.kills++; ND.burst(this, e.x, e.y, e.col, 10, 220); ND.sfx('hit', 1.4, 0.35);
            const gm = ND.img(this, e.x, e.y, 'diamond', C.cyan, 7, { fill: 0.6 }).setDepth(2); gm.xp = e.xp; this.gems.push(gm);
            e.destroy(); this.enemies.splice(this.enemies.indexOf(e), 1);
          }
        }
        if (b.life <= 0) { b.destroy(); this.bullets.splice(i, 1); }
      }
      const body = [h, ...this.segs];
      let hurt = false;
      for (const e of this.enemies) {
        const a = Phaser.Math.Angle.Between(e.x, e.y, h.x, h.y);
        e.x += Math.cos(a) * e.spd * dt; e.y += Math.sin(a) * e.spd * dt; e.rotation = a;
        for (const s of body) if (Phaser.Math.Distance.Between(e.x, e.y, s.x, s.y) < e.radius + s.radius) {
          this.hp -= 26 * dt * (e.radius / 13); hurt = true;
          e.x -= Math.cos(a) * 60 * dt; e.y -= Math.sin(a) * 60 * dt; break;
        }
      }
      if (hurt) { h.setTint(0xff6b7a); if (Math.random() < 0.15) ND.sfx('hit', 0.7, 0.3); } else h.clearTint();
      for (let i = this.gems.length - 1; i >= 0; i--) {
        const gm = this.gems[i], d = Phaser.Math.Distance.Between(gm.x, gm.y, h.x, h.y);
        gm.rotation += dt * 3;
        if (d < this.magnet) { const a = Phaser.Math.Angle.Between(gm.x, gm.y, h.x, h.y); gm.x += Math.cos(a) * 520 * dt; gm.y += Math.sin(a) * 520 * dt; }
        if (d < 22) { this.xp += gm.xp; gm.destroy(); this.gems.splice(i, 1); ND.sfx('coin', 1.5, 0.3); if (this.xp >= this.need) { this.levelUp(); break; } }
      }
      this.xpBar.width = 400 * Math.min(1, this.xp / this.need);
      this.hpBar.width = 180 * Math.max(0, this.hp / this.maxHp);
      if (this.hp <= 0) return this.crash('Overwhelmed by the swarm', h.x, h.y);
    }
  }
  ND.register(Serpent);
})();
