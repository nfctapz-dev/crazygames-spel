// Stack Tower: a block slides back and forth. Tap / Space to drop it.
// Whatever hangs over the edge is cut off. Perfect drops grow the block back.
const { W, H } = Kit;
const KEY = 'stack-tower';
const BH = 40, BASE_Y = H - 160;

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#1e293b');
    this.stack = [{ x: W / 2, w: 360 }];
    this.drawBlock(W / 2, 360, 0);
    this.level = 1; this.combo = 0; this.dir = 1; this.speed = 380;
    this.cur = this.add.rectangle(0, this.yFor(1), 360, BH, this.color(1));
    this.cur.x = 200;
    this.scoreText = Kit.text(this, W / 2, 60, '0', 64).setScrollFactor(0);
    this.hint = Kit.text(this, W / 2, 130, 'Tap / Space to drop', 26, '#cbd5e1').setScrollFactor(0);
    this.input.on('pointerdown', () => this.drop());
    this.input.keyboard.on('keydown-SPACE', () => this.drop());
    this.camY = 0;
    CG.gameplayStart();
  }
  yFor(level) { return BASE_Y - level * BH; }
  color(level) { return Phaser.Display.Color.HSVToRGB(((level * 0.035) + 0.55) % 1, 0.55, 0.95).color; }
  drawBlock(x, w, level) { return this.add.rectangle(x, this.yFor(level), w, BH, this.color(level)).setStrokeStyle(2, 0x000000, 0.2); }
  update(_t, ms) {
    if (this.dead) return;
    const dt = Kit.dt(ms), half = this.cur.width / 2;
    this.cur.x += this.dir * this.speed * dt;
    if (this.cur.x + half > W - 40) { this.cur.x = W - 40 - half; this.dir = -1; }
    if (this.cur.x - half < 40) { this.cur.x = 40 + half; this.dir = 1; }
    const target = Math.max(0, (this.level - 5) * BH);
    this.camY += (target - this.camY) * Math.min(1, dt * 5);
    this.cameras.main.scrollY = -this.camY;
  }
  drop() {
    if (this.dead) return;
    if (this.hint) { this.hint.destroy(); this.hint = null; }
    const prev = this.stack[this.stack.length - 1];
    const w = this.cur.width, x = this.cur.x, diff = x - prev.x;
    let overlap = w - Math.abs(diff);
    if (overlap <= 0) return this.lose();
    let nx = prev.x + diff / 2, nw = overlap;
    if (Math.abs(diff) < 6) {
      this.combo++; nx = prev.x; nw = Math.min(360, w + (this.combo >= 3 ? 20 : 0));
      Kit.beep(500 + this.combo * 60, 0.1, 'sine'); Kit.burst(this, nx, this.yFor(this.level), 0xffffff, 14);
      if (this.combo >= 3) CG.happytime();
    } else {
      this.combo = 0; Kit.beep(300 + this.level * 5, 0.06, 'triangle');
      const cutW = Math.abs(diff), cutX = diff > 0 ? nx + nw / 2 + cutW / 2 : nx - nw / 2 - cutW / 2;
      const piece = this.add.rectangle(cutX, this.yFor(this.level), cutW, BH, this.color(this.level));
      this.tweens.add({ targets: piece, y: piece.y + 600, angle: diff > 0 ? 40 : -40, alpha: 0, duration: 900, onComplete: () => piece.destroy() });
    }
    this.cur.destroy();
    this.drawBlock(nx, nw, this.level);
    this.stack.push({ x: nx, w: nw });
    this.level++;
    this.scoreText.setText(String(this.level - 1));
    this.speed = Math.min(900, 380 + this.level * 12);
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.cur = this.add.rectangle(this.dir > 0 ? 40 + nw / 2 : W - 40 - nw / 2, this.yFor(this.level), nw, BH, this.color(this.level));
  }
  lose() {
    this.dead = true;
    this.tweens.add({ targets: this.cur, y: this.cur.y + 700, angle: 60, duration: 800 });
    this.time.delayedCall(700, () => Kit.gameOver(this, KEY, this.level - 1, { label: 'Height', bg: '#1e293b' }));
  }
}
Kit.boot([Play], { bg: '#1e293b' });
