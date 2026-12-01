// Idle Miner: tap the rock to mine gold. Spend gold on a better pickaxe, more
// miners (they dig while you're away too) and on digging deeper for richer ore.
const { W, H } = Kit;
const KEY = 'idle-miner';
const LAYERS = [['Dirt', 0x92400e], ['Stone', 0x57534e], ['Coal', 0x292524], ['Iron', 0x9a3412], ['Silver', 0x94a3b8], ['Gold', 0xca8a04], ['Ruby', 0xbe123c], ['Emerald', 0x047857], ['Diamond', 0x0891b2], ['Magma', 0xc2410c], ['Core', 0xfacc15]];
const fmt = (n) => n >= 1e12 ? (n / 1e12).toFixed(2) + 'T' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toString();

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    const s = CG.load(KEY + '.state', null) || {};
    this.gold = s.gold || 0; this.pick = s.pick || 1; this.miners = s.miners || 0; this.depth = s.depth || 0; this.total = s.total || 0;
    this.cameras.main.setBackgroundColor('#0c0a09');
    this.add.rectangle(W / 2, 60, W, 120, 0x38bdf8); this.add.rectangle(W / 2, 125, W, 20, 0x15803d);
    this.layerG = this.add.graphics();
    this.rock = this.add.circle(360, 420, 120, 0x57534e).setStrokeStyle(8, 0x000000, 0.35).setInteractive({ useHandCursor: true });
    this.rockGems = this.add.graphics();
    this.rock.on('pointerdown', () => this.tap());
    this.input.keyboard.on('keydown-SPACE', () => this.tap());
    this.minerSprites = this.add.container(0, 0);
    this.goldText = Kit.text(this, 360, 190, '', 48, '#facc15');
    this.rateText = Kit.text(this, 360, 240, '', 24, '#fde68a');
    this.depthText = Kit.text(this, 360, 610, '', 28, '#e7e5e4');
    this.btns = [
      ['pick', 'Better pickaxe', () => this.cost('pick')],
      ['miner', 'Hire miner', () => this.cost('miner')],
      ['depth', 'Dig deeper', () => this.cost('depth')],
    ].map(([id, label], i) => {
      const b = Kit.button(this, 960, 260 + i * 130, '', () => this.buy(id), { w: 480, h: 100, size: 26, color: 0x44403c });
      b.id = id; b.title = label; return b;
    });
    if (s.t) {
      const away = Math.min(8 * 3600, (Date.now() - s.t) / 1000), earned = away * this.rate() * 0.5;
      if (earned >= 1) { this.gold += earned; this.toast('While you were away: +' + fmt(earned) + ' gold'); }
    }
    this.redraw(); this.acc = 0; this.saveT = 0;
    CG.gameplayStart();
  }
  mult() { return Math.pow(3, this.depth); }
  rate() { return this.miners * 0.8 * this.mult() * (1 + this.pick * 0.1); }
  cost(id) {
    if (id === 'pick') return Math.floor(15 * Math.pow(1.6, this.pick - 1));
    if (id === 'miner') return Math.floor(25 * Math.pow(1.18, this.miners));
    return Math.floor(1000 * Math.pow(12, this.depth));
  }
  tap() {
    const v = this.pick * this.mult();
    this.gold += v; this.total += v;
    this.tweens.add({ targets: [this.rock, this.rockGems], scale: 0.93, duration: 50, yoyo: true });
    Kit.beep(180 + Math.random() * 80, 0.04, 'square', 0.05);
    const p = this.input.activePointer, x = p.isDown ? p.x : 360 + Kit.rand(-60, 60), y = p.isDown ? p.y : 380;
    const t = Kit.text(this, x, y - 20, '+' + fmt(v), 28, '#facc15');
    this.tweens.add({ targets: t, y: y - 90, alpha: 0, duration: 700, onComplete: () => t.destroy() });
    Kit.burst(this, 360, 420, LAYERS[Math.min(this.depth, LAYERS.length - 1)][1], 5, 220);
    this.refresh();
  }
  buy(id) {
    const c = this.cost(id);
    if (this.gold < c) { Kit.beep(140, 0.1, 'square'); return; }
    if (id === 'depth' && this.depth >= LAYERS.length - 1) return;
    this.gold -= c;
    if (id === 'pick') this.pick++; else if (id === 'miner') this.miners++; else { this.depth++; CG.happytime(); this.toast('Reached the ' + LAYERS[this.depth][0] + ' layer! x3 gold'); }
    Kit.beep(520, 0.08, 'sine'); this.redraw(); this.save();
  }
  toast(msg) { const t = Kit.text(this, W / 2, 60, msg, 32, '#ffffff').setDepth(10); this.tweens.add({ targets: t, alpha: 0, delay: 2500, duration: 500, onComplete: () => t.destroy() }); }
  redraw() {
    const g = this.layerG; g.clear();
    for (let i = 0; i < LAYERS.length; i++) { g.fillStyle(LAYERS[i][1], i <= this.depth ? 1 : 0.25); g.fillRect(0, 135 + i * 55, 720, 55); }
    const L = LAYERS[Math.min(this.depth, LAYERS.length - 1)];
    this.rock.setFillStyle(L[1]);
    this.rockGems.clear(); this.rockGems.setPosition(360, 420);
    for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 30 + (i * 23) % 70; this.rockGems.fillStyle(0xffffff, 0.25); this.rockGems.fillCircle(Math.cos(a) * r, Math.sin(a) * r, 10); }
    this.minerSprites.removeAll(true);
    for (let i = 0; i < Math.min(this.miners, 12); i++) {
      const x = 120 + (i % 6) * 95, y = i < 6 ? 640 : 690;
      const m = this.add.container(x, y, [this.add.rectangle(0, 0, 22, 30, 0x2563eb), this.add.circle(0, -22, 10, 0xfcd34d), this.add.rectangle(0, -32, 24, 8, 0xfacc15), this.add.rectangle(16, -6, 18, 5, 0x9ca3af)]);
      this.tweens.add({ targets: m.list[3], angle: -50, duration: 300 + i * 20, yoyo: true, repeat: -1 });
      this.minerSprites.add(m);
    }
    this.refresh();
  }
  refresh() {
    this.goldText.setText(fmt(this.gold) + ' gold');
    this.rateText.setText(fmt(this.rate()) + ' / sec   ·   ' + fmt(this.pick * this.mult()) + ' / tap');
    this.depthText.setText('Layer: ' + LAYERS[Math.min(this.depth, LAYERS.length - 1)][0] + ' (x' + fmt(this.mult()) + ')');
    this.btns.forEach((b) => {
      const maxed = b.id === 'depth' && this.depth >= LAYERS.length - 1;
      const c = this.cost(b.id), lv = b.id === 'pick' ? this.pick : b.id === 'miner' ? this.miners : this.depth;
      b.label.setText(maxed ? 'Deepest layer reached!' : b.title + ' (' + lv + ')\n' + fmt(c) + ' gold');
      b.bg.setFillStyle(!maxed && this.gold >= c ? 0xb45309 : 0x44403c);
    });
  }
  save() { CG.save(KEY + '.state', { gold: this.gold, pick: this.pick, miners: this.miners, depth: this.depth, total: this.total, t: Date.now() }); CG.save(KEY + '.best', this.depth); }
  update(_t, ms) {
    const dt = Kit.dt(ms), r = this.rate();
    this.gold += r * dt; this.total += r * dt;
    if ((this.acc += dt) > 0.25) { this.acc = 0; this.refresh(); }
    if ((this.saveT += dt) > 5) { this.saveT = 0; this.save(); }
  }
}
window.addEventListener('beforeunload', () => { const s = window.__game && window.__game.scene.getScene('play'); if (s && s.save) s.save(); });
Kit.boot([Play], { bg: '#0c0a09' });
