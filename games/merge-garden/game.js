// Merge Garden (idle): buy seeds, drag two equal plants together to grow a rarer
// one. Every plant earns coins over time, also while you are away (up to 2 h).
const { W, H } = Kit;
const KEY = 'merge-garden';
const COLS = 6, ROWS = 4, CELL = 115, GX = W / 2 - (COLS * CELL) / 2 + CELL / 2, GY = 190;
const NAMES = ['Sprout', 'Clover', 'Tulip', 'Rose', 'Sunflower', 'Lotus', 'Orchid', 'Cactus Bloom', 'Moon Lily', 'Star Fern', 'Crystal Tree', 'Golden Oak', 'Rainbow Vine', 'World Tree'];
const COLORS = [0x86efac, 0x4ade80, 0xf472b6, 0xef4444, 0xfacc15, 0xf9a8d4, 0xc084fc, 0x22c55e, 0xe0e7ff, 0x2dd4bf, 0x67e8f9, 0xfbbf24, 0xa78bfa, 0x16a34a];

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#365314');
    const s = CG.load(KEY + '.state', null);
    this.coins = s ? s.coins : 20;
    this.grid = s ? s.grid : new Array(COLS * ROWS).fill(0);
    this.bestLevel = s ? s.best : 1;
    this.buys = s ? s.buys || 0 : 0;
    if (s && s.t) { // offline earnings
      const away = Math.min(7200, (Date.now() - s.t) / 1000);
      const earned = Math.floor(away * this.income() * 0.5);
      if (earned > 0) { this.coins += earned; this.toast('Welcome back! +' + this.fmt(earned) + ' coins', 3000); }
    }
    for (let i = 0; i < COLS * ROWS; i++) {
      const [x, y] = this.cellPos(i);
      this.add.rectangle(x, y, CELL - 10, CELL - 10, 0x4d7c0f).setStrokeStyle(3, 0x3f6212);
    }
    this.sprites = new Array(COLS * ROWS).fill(null);
    this.grid.forEach((lv, i) => { if (lv) this.makePlant(i, lv); });
    this.coinText = Kit.text(this, 30, 30, '', 40, '#fde047', 0);
    this.incText = Kit.text(this, 30, 82, '', 24, '#d9f99d', 0);
    this.bestText = Kit.text(this, W - 30, 30, '', 28, '#ffffff', 1).setOrigin(1, 0);
    this.buyBtn = Kit.button(this, W / 2, H - 70, '', () => this.buy(), { w: 420, color: 0x15803d });
    this.input.keyboard.on('keydown-SPACE', () => this.buy());
    this.input.on('dragstart', (_p, o) => { o.setDepth(10); o.setScale(1.15); });
    this.input.on('drag', (_p, o, x, y) => o.setPosition(x, y));
    this.input.on('dragend', (_p, o) => this.dropPlant(o));
    this.acc = 0; this.saveT = 0;
    this.refresh();
    CG.gameplayStart();
  }
  cellPos(i) { return [GX + (i % COLS) * CELL, GY + Math.floor(i / COLS) * CELL]; }
  price() { return Math.floor(10 * Math.pow(1.12, this.buys)); }
  income() { return this.grid.reduce((a, lv) => a + (lv ? Math.pow(2.2, lv - 1) : 0), 0); }
  fmt(n) { return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(Math.floor(n)); }
  makePlant(i, lv) {
    const [x, y] = this.cellPos(i);
    const c = this.add.container(x, y);
    const col = COLORS[(lv - 1) % COLORS.length];
    c.add(this.add.rectangle(0, 30, 10, 40, 0x166534));
    const petals = 3 + Math.min(lv, 7);
    for (let k = 0; k < petals; k++) {
      const a = (k / petals) * Math.PI * 2;
      c.add(this.add.circle(Math.cos(a) * 20, -5 + Math.sin(a) * 20, 14 + lv, col));
    }
    c.add(this.add.circle(0, -5, 12, 0xfef08a));
    c.add(Kit.text(this, 0, 48, String(lv), 22));
    c.setSize(CELL - 10, CELL - 10).setInteractive({ draggable: true, useHandCursor: true });
    c.cell = i; c.lv = lv;
    this.sprites[i] = c;
    c.setScale(0.2); this.tweens.add({ targets: c, scale: 1, duration: 200, ease: 'Back.out' });
    return c;
  }
  buy() {
    const p = this.price(), empty = this.grid.indexOf(0);
    if (empty < 0) return this.toast('Garden full! Merge plants first.');
    if (this.coins < p) return this.toast('Not enough coins');
    this.coins -= p; this.buys++;
    this.grid[empty] = 1; this.makePlant(empty, 1);
    Kit.beep(520, 0.06, 'triangle');
    this.refresh();
  }
  dropPlant(o) {
    o.setDepth(0); o.setScale(1);
    let target = -1, bestD = CELL * 0.6;
    for (let i = 0; i < COLS * ROWS; i++) {
      const [x, y] = this.cellPos(i), d = Phaser.Math.Distance.Between(o.x, o.y, x, y);
      if (d < bestD) { bestD = d; target = i; }
    }
    const from = o.cell;
    if (target < 0 || target === from) return this.snap(o);
    if (this.grid[target] === 0) { // move
      this.grid[target] = o.lv; this.grid[from] = 0; this.sprites[target] = o; this.sprites[from] = null; o.cell = target;
      return this.snap(o);
    }
    if (this.grid[target] === o.lv) { // merge
      const lv = o.lv + 1;
      this.sprites[target].destroy(); o.destroy();
      this.grid[from] = 0; this.sprites[from] = null; this.grid[target] = lv;
      this.makePlant(target, lv);
      const [x, y] = this.cellPos(target);
      Kit.burst(this, x, y, COLORS[(lv - 1) % COLORS.length], 16);
      Kit.beep(400 + lv * 70, 0.12, 'sine');
      if (lv > this.bestLevel) {
        this.bestLevel = lv; CG.happytime();
        this.toast('New plant: ' + NAMES[Math.min(lv - 1, NAMES.length - 1)] + '!');
        CG.save(KEY + '.best', lv);
      }
      this.refresh(); this.save();
      return;
    }
    this.snap(o);
  }
  snap(o) { const [x, y] = this.cellPos(o.cell); this.tweens.add({ targets: o, x, y, duration: 120 }); }
  toast(msg, dur = 1500) {
    const t = Kit.text(this, W / 2, 150, msg, 32, '#fef9c3').setDepth(20);
    this.tweens.add({ targets: t, y: 120, alpha: 0, delay: dur - 400, duration: 400, onComplete: () => t.destroy() });
  }
  refresh() {
    this.coinText.setText('Coins: ' + this.fmt(this.coins));
    this.incText.setText('+' + this.fmt(this.income()) + ' / sec');
    this.bestText.setText('Best: ' + NAMES[Math.min(this.bestLevel - 1, NAMES.length - 1)] + ' (' + this.bestLevel + ')');
    const p = this.price();
    this.buyBtn.label.setText('Buy seed: ' + this.fmt(p));
    this.buyBtn.bg.setFillStyle(this.coins >= p ? 0x16a34a : 0x6b7280);
  }
  save() { CG.save(KEY + '.state', { coins: this.coins, grid: this.grid, best: this.bestLevel, buys: this.buys, t: Date.now() }); }
  update(_t, ms) {
    const dt = Kit.dt(ms);
    this.coins += this.income() * dt;
    if ((this.acc += dt) > 0.2) { this.acc = 0; this.refresh(); }
    if ((this.saveT += dt) > 5) { this.saveT = 0; this.save(); }
  }
}
window.addEventListener('beforeunload', () => { const s = window.__game && window.__game.scene.getScene('play'); if (s && s.save) s.save(); });
Kit.boot([Play], { bg: '#365314' });
