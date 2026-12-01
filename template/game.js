// Template game "Dodge" built on Kit. Copy pattern for new games:
//  - one 'play' scene, CG.gameplayStart() in create, Kit.gameOver() at the end
//  - movement scaled by Kit.dt(delta) so all refresh rates behave the same
const { W, H } = Kit;
const KEY = 'template';

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.score = 0; this.spawn = 0; this.blocks = [];
    this.player = this.add.rectangle(W / 2, H - 60, 60, 60, 0x4ade80);
    this.cursors = this.input.keyboard.createCursorKeys();
    this.px = null;
    this.input.on('pointermove', (p) => { if (p.isDown || p.pointerType === 'mouse') this.px = p.x; });
    this.input.on('pointerdown', (p) => { this.px = p.x; });
    this.scoreText = Kit.text(this, 24, 20, '', 36, '#fff', 0);
    CG.gameplayStart();
  }
  update(_t, ms) {
    const dt = Kit.dt(ms);
    let dir = (this.cursors.right.isDown ? 1 : 0) - (this.cursors.left.isDown ? 1 : 0);
    if (dir) { this.player.x += dir * 700 * dt; this.px = null; }
    else if (this.px !== null) { const d = this.px - this.player.x; this.player.x += Math.sign(d) * Math.min(Math.abs(d), 1000 * dt); }
    this.player.x = Phaser.Math.Clamp(this.player.x, 30, W - 30);
    this.score += dt * 10; this.scoreText.setText('Score: ' + Math.floor(this.score));
    const diff = 1 + this.score / 100;
    if ((this.spawn -= dt) <= 0) {
      this.spawn = Math.max(0.15, 0.8 / diff);
      const s = Kit.randInt(30, 80), b = this.add.rectangle(Kit.randInt(s, W - s), -s, s, s, 0xf87171);
      b.vy = Kit.rand(250, 400) * diff; this.blocks.push(b);
    }
    const pb = this.player.getBounds();
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i]; b.y += b.vy * dt;
      if (Phaser.Geom.Intersects.RectangleToRectangle(pb, b.getBounds())) return Kit.gameOver(this, KEY, Math.floor(this.score));
      if (b.y > H + 100) { b.destroy(); this.blocks.splice(i, 1); }
    }
  }
}
Kit.boot([Play]);
