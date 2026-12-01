// Slime Jumper: the slime bounces by itself. Steer left/right (arrows, A/D, or
// hold the left/right half of the screen). Climb, collect coins, unlock colors.
const { W, H } = Kit;
const KEY = 'slime-jumper';
const SKINS = [[0x22c55e, 0], [0x3b82f6, 50], [0xec4899, 150], [0xfacc15, 300], [0xa855f7, 600], [0xf97316, 1000], [0xffffff, 2000]];
const PW = 110;

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#312e81');
    for (let i = 0; i < 60; i++) this.add.circle(Kit.rand(0, W), Kit.rand(0, H), Kit.rand(1, 2.5), 0xffffff, 0.4).setScrollFactor(0);
    this.bank = CG.load(KEY + '.coins', 0);
    const skin = SKINS.filter((s) => this.bank >= s[1]).pop();
    this.slime = this.add.container(W / 2, H - 150);
    this.body = this.add.ellipse(0, 0, 56, 48, skin[0]).setStrokeStyle(3, 0x000000, 0.3);
    this.slime.add([this.body, this.add.circle(-10, -6, 6, 0xffffff), this.add.circle(10, -6, 6, 0xffffff), this.add.circle(-9, -5, 3, 0x111827), this.add.circle(11, -5, 3, 0x111827)]);
    this.vx = 0; this.vy = -900;
    this.plats = []; this.coins = []; this.topY = H - 40;
    this.addPlat(W / 2, H - 40, 'normal');
    while (this.topY > -H) this.spawnRow();
    this.maxH = 0; this.got = 0;
    this.keys = this.input.keyboard.addKeys('A,D,LEFT,RIGHT');
    this.hud = Kit.text(this, 20, 16, '', 32, '#fff', 0).setScrollFactor(0);
    CG.gameplayStart();
  }
  addPlat(x, y, type) {
    const color = type === 'move' ? 0x38bdf8 : type === 'break' ? 0xa16207 : 0x4ade80;
    const p = this.add.rectangle(x, y, PW, 20, color).setStrokeStyle(3, 0x000000, 0.25);
    p.type = type; p.dir = Math.random() < 0.5 ? -1 : 1; this.plats.push(p);
  }
  spawnRow() {
    const height = (H - this.topY) / 100;
    this.topY -= Kit.rand(70, 95 + Math.min(70, height * 0.6));
    const x = Kit.rand(70, W - 70), r = Math.random();
    const type = height > 20 && r < 0.2 ? 'move' : height > 40 && r < 0.32 ? 'break' : 'normal';
    this.addPlat(x, this.topY, type);
    if (type === 'break') this.addPlat(Phaser.Math.Wrap(x + W / 2, 70, W - 70), this.topY - 30, 'normal');
    if (Math.random() < 0.25) { const c = this.add.circle(x, this.topY - 45, 12, 0xfacc15).setStrokeStyle(3, 0xa16207); this.coins.push(c); }
  }
  update(_t, ms) {
    if (this.dead) return;
    const dt = Kit.dt(ms), k = this.keys, ptr = this.input.activePointer;
    let dir = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    if (!dir && ptr.isDown) dir = ptr.x < W / 2 ? -1 : 1;
    this.vx += (dir * 650 - this.vx) * Math.min(1, dt * 8);
    this.vy += 1800 * dt;
    const prevY = this.slime.y;
    this.slime.x = Phaser.Math.Wrap(this.slime.x + this.vx * dt, -20, W + 20);
    this.slime.y += this.vy * dt;
    this.body.scaleY = Phaser.Math.Clamp(1 - this.vy / 4000, 0.8, 1.2);
    if (this.vy > 0) {
      for (const p of this.plats) {
        const top = p.y - 10;
        if (prevY + 22 <= top && this.slime.y + 22 >= top && Math.abs(this.slime.x - p.x) < PW / 2 + 20) {
          if (p.type === 'break') { Kit.beep(150, 0.1, 'square'); this.tweens.add({ targets: p, y: p.y + 300, alpha: 0, duration: 500 }); p.type = 'gone'; continue; }
          if (p.type === 'gone') continue;
          this.vy = -900; this.slime.y = top - 22; Kit.beep(330 + Math.random() * 60, 0.06, 'sine'); break;
        }
      }
    }
    this.plats.forEach((p) => { if (p.type === 'move') { p.x += p.dir * 140 * dt; if (p.x < 70 || p.x > W - 70) p.dir *= -1; } });
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (Phaser.Math.Distance.Between(c.x, c.y, this.slime.x, this.slime.y) < 36) { this.got++; Kit.beep(990, 0.06, 'sine'); Kit.burst(this, c.x, c.y, 0xfacc15, 8); c.destroy(); this.coins.splice(i, 1); }
    }
    const cam = this.cameras.main;
    const target = this.slime.y - H * 0.45;
    if (target < cam.scrollY) cam.scrollY = target;
    while (this.topY > cam.scrollY - 200) this.spawnRow();
    this.plats = this.plats.filter((p) => { if (p.y > cam.scrollY + H + 100) { p.destroy(); return false; } return true; });
    this.coins = this.coins.filter((c) => { if (c.y > cam.scrollY + H + 100) { c.destroy(); return false; } return true; });
    this.maxH = Math.max(this.maxH, Math.floor((H - 150 - this.slime.y) / 50));
    this.hud.setText(this.maxH + ' m    ● ' + this.got);
    if (this.slime.y > cam.scrollY + H + 60) {
      this.dead = true;
      const total = this.bank + this.got; CG.save(KEY + '.coins', total);
      const next = SKINS.find((s) => s[1] > total);
      const unlocked = SKINS.find((s) => s[1] > this.bank && s[1] <= total);
      Kit.gameOver(this, KEY, this.maxH, { label: 'Height (m)', bg: '#312e81',
        extra: unlocked ? 'New slime color unlocked!' : next ? 'Coins ' + total + ' / ' + next[1] + ' for next color' : 'All colors unlocked!' });
    }
  }
}
Kit.boot([Play], { bg: '#312e81' });
