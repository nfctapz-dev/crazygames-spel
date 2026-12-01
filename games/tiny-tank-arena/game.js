// Tiny Tank Arena: drive with WASD / arrows (or hold the screen to drive toward
// your finger). Your turret fires automatically at the nearest enemy. Survive waves.
const { W, H } = Kit;
const KEY = 'tiny-tank-arena';

function tank(scene, x, y, body, turret) {
  const c = scene.add.container(x, y);
  c.add(scene.add.rectangle(0, 0, 46, 38, body).setStrokeStyle(3, 0x000000, 0.4));
  c.add(scene.add.rectangle(0, -21, 50, 8, 0x1f2937)); c.add(scene.add.rectangle(0, 21, 50, 8, 0x1f2937));
  c.gun = scene.add.container(0, 0, [scene.add.rectangle(16, 0, 32, 9, turret), scene.add.circle(0, 0, 13, turret)]);
  c.add(c.gun);
  return c;
}

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#a3a380');
    for (let x = 0; x < W; x += 80) for (let y = 0; y < H; y += 80) if ((x + y) % 160 === 0) this.add.rectangle(x + 40, y + 40, 80, 80, 0x9a9a74);
    this.walls = [[W / 2, H / 2, 160, 40], [300, 220, 40, 160], [W - 300, H - 220, 40, 160], [300, H - 160, 120, 40], [W - 300, 160, 120, 40]]
      .map(([x, y, w, h]) => this.add.rectangle(x, y, w, h, 0x57534e).setStrokeStyle(4, 0x292524));
    this.p = tank(this, W / 2, H - 100, 0x16a34a, 0x15803d);
    this.hp = 5; this.wave = 0; this.kills = 0; this.score = 0;
    this.enemies = []; this.bullets = [];
    this.fireT = 0;
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    this.hud = Kit.text(this, 20, 16, '', 30, '#fff', 0);
    this.nextWave();
    CG.gameplayStart();
  }
  nextWave() {
    this.wave++;
    const n = 2 + this.wave;
    for (let i = 0; i < n; i++) {
      const side = i % 4, x = side === 0 ? 40 : side === 1 ? W - 40 : Kit.rand(80, W - 80), y = side === 2 ? 40 : side === 3 ? H - 40 : Kit.rand(80, H - 80);
      const strong = this.wave > 3 && Math.random() < 0.3;
      const e = tank(this, x, y, strong ? 0x7f1d1d : 0xdc2626, strong ? 0x450a0a : 0x991b1b);
      e.hp = strong ? 3 : 1; e.fire = Kit.rand(1, 3); e.spd = strong ? 70 : 100;
      e.setScale(0); this.tweens.add({ targets: e, scale: 1, duration: 300 });
      this.enemies.push(e);
    }
    const t = Kit.text(this, W / 2, H / 2 - 100, 'Wave ' + this.wave, 64); this.tweens.add({ targets: t, alpha: 0, delay: 800, duration: 400, onComplete: () => t.destroy() });
  }
  blocked(x, y, r) {
    if (x < r || y < r || x > W - r || y > H - r) return true;
    return this.walls.some((w) => Math.abs(x - w.x) < w.width / 2 + r && Math.abs(y - w.y) < w.height / 2 + r);
  }
  move(o, dx, dy, r) {
    if (!this.blocked(o.x + dx, o.y, r)) o.x += dx;
    if (!this.blocked(o.x, o.y + dy, r)) o.y += dy;
  }
  shoot(from, angle, enemy) {
    const b = this.add.circle(from.x + Math.cos(angle) * 34, from.y + Math.sin(angle) * 34, 6, enemy ? 0xfca5a5 : 0xfef08a);
    b.vx = Math.cos(angle) * (enemy ? 300 : 650); b.vy = Math.sin(angle) * (enemy ? 300 : 650); b.enemy = enemy;
    this.bullets.push(b);
    Kit.beep(enemy ? 180 : 300, 0.05, 'square', 0.05);
  }
  update(_t, ms) {
    if (this.dead) return;
    const dt = Kit.dt(ms), k = this.keys;
    let dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    const ptr = this.input.activePointer;
    if (!dx && !dy && ptr.isDown) {
      const a = Phaser.Math.Angle.Between(this.p.x, this.p.y, ptr.worldX, ptr.worldY);
      if (Phaser.Math.Distance.Between(this.p.x, this.p.y, ptr.worldX, ptr.worldY) > 20) { dx = Math.cos(a); dy = Math.sin(a); }
    }
    if (dx || dy) {
      const len = Math.hypot(dx, dy); dx /= len; dy /= len;
      this.move(this.p, dx * 260 * dt, dy * 260 * dt, 24);
      this.p.rotation = Math.atan2(dy, dx);
    }
    // auto-aim
    let near = null, nd = 1e9;
    this.enemies.forEach((e) => { const d = Phaser.Math.Distance.Between(this.p.x, this.p.y, e.x, e.y); if (d < nd) { nd = d; near = e; } });
    if (near) {
      const a = Phaser.Math.Angle.Between(this.p.x, this.p.y, near.x, near.y);
      this.p.gun.rotation = a - this.p.rotation;
      if ((this.fireT -= dt) <= 0) { this.fireT = 0.45; this.shoot(this.p, a, false); }
    }
    this.enemies.forEach((e) => {
      const a = Phaser.Math.Angle.Between(e.x, e.y, this.p.x, this.p.y), d = Phaser.Math.Distance.Between(e.x, e.y, this.p.x, this.p.y);
      if (d > 220) { this.move(e, Math.cos(a) * e.spd * dt, Math.sin(a) * e.spd * dt, 24); e.rotation = a; }
      e.gun.rotation = a - e.rotation;
      if ((e.fire -= dt) <= 0) { e.fire = Kit.rand(1.6, 2.8) - Math.min(0.8, this.wave * 0.05); this.shoot(e, a, true); }
    });
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt;
      let gone = this.blocked(b.x, b.y, 2);
      if (!gone && b.enemy && Phaser.Math.Distance.Between(b.x, b.y, this.p.x, this.p.y) < 26) {
        gone = true; this.hp--; this.cameras.main.shake(150, 0.01); Kit.beep(120, 0.15, 'sawtooth');
        if (this.hp <= 0) { this.dead = true; Kit.burst(this, this.p.x, this.p.y, 0x16a34a, 30); return this.time.delayedCall(500, () => Kit.gameOver(this, KEY, this.score, { extra: 'Wave ' + this.wave + ' · ' + this.kills + ' kills' })); }
      }
      if (!gone && !b.enemy) {
        const e = this.enemies.find((e) => Phaser.Math.Distance.Between(b.x, b.y, e.x, e.y) < 26);
        if (e) {
          gone = true; e.hp--;
          if (e.hp <= 0) { Kit.burst(this, e.x, e.y, 0xf97316, 20); Kit.beep(90, 0.2, 'sawtooth', 0.08); e.destroy(); this.enemies.splice(this.enemies.indexOf(e), 1); this.kills++; this.score += 10 * this.wave; }
          else { e.setAlpha(0.6); this.time.delayedCall(80, () => e.active && e.setAlpha(1)); }
        }
      }
      if (gone) { b.destroy(); this.bullets.splice(i, 1); }
    }
    if (!this.enemies.length) { this.score += 50; if (this.hp < 5) this.hp++; this.nextWave(); }
    this.hud.setText('HP ' + '♥'.repeat(this.hp) + '   Wave ' + this.wave + '   Score ' + this.score);
  }
}
Kit.boot([Play], { bg: '#a3a380' });
