// Snake Survivor: steer the snake (arrows / WASD, or hold toward a point on the
// screen). Every body segment shoots at nearby enemies by itself. Collect green
// gems to level up and pick an upgrade. Survive as long as you can.
const { W, H } = Kit;
const KEY = 'snake-survivor';
const UPGRADES = [
  ['Longer snake', '+2 segments (more guns)', (s) => { s.addSeg(); s.addSeg(); }],
  ['Rapid fire', 'Shoot 20% faster', (s) => { s.fireRate *= 0.8; }],
  ['Sharp bullets', '+50% damage', (s) => { s.dmg *= 1.5; }],
  ['Speed', 'Move 12% faster', (s) => { s.speed *= 1.12; }],
  ['Magnet', 'Pick up gems from further away', (s) => { s.magnet *= 1.5; }],
  ['Heal', 'Restore full health', (s) => { s.hp = s.maxHp; }],
  ['Armor', '+30 max health', (s) => { s.maxHp += 30; s.hp += 30; }],
];

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#14532d');
    const g = this.add.graphics(); g.fillStyle(0x166534);
    for (let x = 0; x < W; x += 64) for (let y = 0; y < H; y += 64) if (((x + y) / 64) % 2 === 0) g.fillRect(x, y, 64, 64);
    this.heading = 0; this.speed = 210; this.fireRate = 0.9; this.dmg = 1; this.magnet = 80;
    this.hp = this.maxHp = 100; this.xp = 0; this.need = 5; this.level = 1; this.kills = 0; this.t = 0;
    this.trail = []; this.segs = [];
    this.head = this.add.circle(W / 2, H / 2, 18, 0x4ade80).setStrokeStyle(3, 0x14532d).setDepth(3);
    this.eye = this.add.circle(0, 0, 5, 0x000000).setDepth(4);
    for (let i = 0; i < 3; i++) this.addSeg();
    this.enemies = []; this.bullets = []; this.gems = [];
    this.spawnT = 1;
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    this.hud = Kit.text(this, 20, 16, '', 28, '#fff', 0).setDepth(10);
    this.bar = this.add.rectangle(20, 62, 300, 12, 0x60a5fa).setOrigin(0, 0.5).setDepth(10);
    this.add.rectangle(20, 62, 300, 12).setStrokeStyle(2, 0x000000).setOrigin(0, 0.5).setDepth(10);
    this.paused = false;
    CG.gameplayStart();
  }
  addSeg() { const s = this.add.circle(this.head ? this.head.x : W / 2, this.head ? this.head.y : H / 2, 15, 0x22c55e).setStrokeStyle(3, 0x14532d).setDepth(2); s.cool = Math.random(); this.segs.push(s); }
  spawnEnemy() {
    const side = Kit.randInt(0, 3), x = side === 0 ? -30 : side === 1 ? W + 30 : Kit.rand(0, W), y = side === 2 ? -30 : side === 3 ? H + 30 : Kit.rand(0, H);
    const tier = Math.random() < Math.min(0.4, this.t / 300) ? 1 : 0;
    const big = this.t > 60 && Math.random() < 0.08;
    const e = this.add.circle(x, y, big ? 30 : tier ? 18 : 14, big ? 0x7c2d12 : tier ? 0xb91c1c : 0xef4444).setStrokeStyle(3, 0x000000, 0.4);
    e.hp = (big ? 25 : tier ? 4 : 2) * (1 + this.t / 120); e.spd = big ? 55 : tier ? 75 : 95; e.xp = big ? 10 : tier ? 2 : 1;
    this.enemies.push(e);
  }
  levelUp() {
    this.paused = true; this.level++; this.xp = 0; this.need = Math.floor(this.need * 1.45);
    Kit.beep(660, 0.1, 'sine'); this.time.delayedCall(100, () => Kit.beep(880, 0.15, 'sine'));
    const picks = Phaser.Utils.Array.Shuffle(UPGRADES.slice()).slice(0, 3);
    const ui = [this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.6).setDepth(20).setInteractive(), Kit.text(this, W / 2, 170, 'Level ' + this.level + '! Pick an upgrade', 46).setDepth(21)];
    const choose = (u) => { u[2](this); ui.forEach((o) => o.destroy()); this.input.keyboard.off('keydown', onKey); this.paused = false; };
    picks.forEach((u, i) => {
      const b = Kit.button(this, W / 2 - 400 + i * 400, 380, '', () => choose(u), { w: 360, h: 200, size: 26, color: 0x1d4ed8 }).setDepth(21);
      b.label.setText((i + 1) + '. ' + u[0] + '\n\n' + u[1]).setWordWrapWidth(320); ui.push(b);
    });
    const onKey = (e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= 3) choose(picks[n - 1]); };
    this.input.keyboard.on('keydown', onKey);
  }
  update(_t, ms) {
    if (this.paused || this.dead) return;
    const dt = Kit.dt(ms), k = this.keys, ptr = this.input.activePointer;
    this.t += dt;
    let dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    let want = null;
    if (dx || dy) want = Math.atan2(dy, dx);
    else if (ptr.isDown || ptr.pointerType === 'mouse') { if (Phaser.Math.Distance.Between(ptr.x, ptr.y, this.head.x, this.head.y) > 30) want = Math.atan2(ptr.y - this.head.y, ptr.x - this.head.x); }
    if (want !== null) this.heading = Phaser.Math.Angle.RotateTo(this.heading, want, 5 * dt);
    this.head.x = Phaser.Math.Clamp(this.head.x + Math.cos(this.heading) * this.speed * dt, 18, W - 18);
    this.head.y = Phaser.Math.Clamp(this.head.y + Math.sin(this.heading) * this.speed * dt, 18, H - 18);
    this.eye.setPosition(this.head.x + Math.cos(this.heading) * 8, this.head.y + Math.sin(this.heading) * 8);
    this.trail.unshift([this.head.x, this.head.y]);
    const spacing = 24; let idx = 0, acc = 0;
    for (const s of this.segs) {
      while (idx < this.trail.length - 1 && acc < spacing) { acc += Phaser.Math.Distance.Between(...this.trail[idx], ...this.trail[idx + 1]); idx++; }
      acc -= spacing; if (this.trail[idx]) s.setPosition(...this.trail[idx]);
    }
    if (this.trail.length > 4000) this.trail.length = 4000;
    // spawn
    if ((this.spawnT -= dt) <= 0) { this.spawnT = Math.max(0.12, 1.1 - this.t / 90); this.spawnEnemy(); if (this.t > 45) this.spawnEnemy(); }
    // segments shoot
    this.segs.forEach((s) => {
      if ((s.cool -= dt) > 0) return;
      let tgt = null, td = 300;
      for (const e of this.enemies) { const d = Phaser.Math.Distance.Between(s.x, s.y, e.x, e.y); if (d < td) { td = d; tgt = e; } }
      if (!tgt) return;
      s.cool = this.fireRate;
      const a = Phaser.Math.Angle.Between(s.x, s.y, tgt.x, tgt.y), b = this.add.circle(s.x, s.y, 5, 0xfef08a).setDepth(1);
      b.vx = Math.cos(a) * 600; b.vy = Math.sin(a) * 600; b.life = 0.6; this.bullets.push(b);
    });
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      const e = this.enemies.find((e) => Phaser.Math.Distance.Between(b.x, b.y, e.x, e.y) < e.radius + 5);
      if (e) {
        e.hp -= this.dmg; b.life = 0;
        if (e.hp <= 0) {
          this.kills++; Kit.burst(this, e.x, e.y, e.fillColor, 8, 180); Kit.beep(260, 0.04, 'triangle', 0.04);
          const gem = this.add.star(e.x, e.y, 4, 4, 9, 0x4ade80); gem.xp = e.xp; this.gems.push(gem);
          e.destroy(); this.enemies.splice(this.enemies.indexOf(e), 1);
        }
      }
      if (b.life <= 0) { b.destroy(); this.bullets.splice(i, 1); }
    }
    const body = [this.head, ...this.segs];
    for (const e of this.enemies) {
      const a = Phaser.Math.Angle.Between(e.x, e.y, this.head.x, this.head.y);
      e.x += Math.cos(a) * e.spd * dt; e.y += Math.sin(a) * e.spd * dt;
      for (const s of body) if (Phaser.Math.Distance.Between(e.x, e.y, s.x, s.y) < e.radius + s.radius) {
        this.hp -= 20 * dt * (e.radius / 14); this.cameras.main.shake(40, 0.003);
        e.x -= Math.cos(a) * 40 * dt; e.y -= Math.sin(a) * 40 * dt; break;
      }
    }
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const gm = this.gems[i], d = Phaser.Math.Distance.Between(gm.x, gm.y, this.head.x, this.head.y);
      if (d < this.magnet) { const a = Phaser.Math.Angle.Between(gm.x, gm.y, this.head.x, this.head.y); gm.x += Math.cos(a) * 500 * dt; gm.y += Math.sin(a) * 500 * dt; }
      if (d < 22) { this.xp += gm.xp; gm.destroy(); this.gems.splice(i, 1); Kit.beep(900, 0.03, 'sine', 0.04); if (this.xp >= this.need) return this.levelUp(); }
    }
    this.bar.width = 300 * this.xp / this.need;
    const score = Math.floor(this.t) * 2 + this.kills * 5;
    this.hud.setText('♥ ' + Math.ceil(this.hp) + '/' + this.maxHp + '   Lv ' + this.level + '   ' + Math.floor(this.t) + ' s   Kills ' + this.kills);
    if (this.hp <= 0) {
      this.dead = true; Kit.burst(this, this.head.x, this.head.y, 0x4ade80, 30);
      this.time.delayedCall(500, () => Kit.gameOver(this, KEY, score, { extra: 'Survived ' + Math.floor(this.t) + ' s · ' + this.kills + ' kills · Lv ' + this.level, bg: '#14532d' }));
    }
  }
}
Kit.boot([Play], { bg: '#14532d' });
