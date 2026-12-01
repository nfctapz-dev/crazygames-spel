// Word Grid: drag across touching letters (also diagonally) to form English
// words of 3+ letters. Longer words score more. 90 seconds per round.
const { W, H } = Kit;
const KEY = 'word-grid';
const N = 5, CELL = 104, GX = 380 - (N * CELL) / 2 + CELL / 2, GY = 170;
const FREQ = 'eeeeeeeeeeeeaaaaaaaaaiiiiiiiiioooooooonnnnnnrrrrrrttttttllllssssuuuuddddgggbbccmmppffhhvvwwyykjxz';
const POINTS = { 3: 1, 4: 2, 5: 4, 6: 7, 7: 11, 8: 16 };

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  preload() { this.load.text('words', 'words.txt'); }
  create() {
    if (!window.__dict) window.__dict = new Set(this.cache.text.get('words').split('\n'));
    this.cameras.main.setBackgroundColor('#1c1917');
    this.letters = this.makeGrid();
    this.tiles = [];
    this.letters.forEach((ch, i) => {
      const x = GX + (i % N) * CELL, y = GY + Math.floor(i / N) * CELL;
      const bg = this.add.rectangle(x, y, CELL - 12, CELL - 12, 0xfef3c7).setStrokeStyle(4, 0xd6a35c);
      const t = Kit.text(this, x, y, ch.toUpperCase(), 50, '#451a03').setStroke('#00000000', 0);
      this.tiles.push({ bg, t, x, y });
    });
    this.line = this.add.graphics();
    this.found = new Set(); this.score = 0; this.timeLeft = 90; this.sel = [];
    this.cur = Kit.text(this, 380, 80, '', 44, '#fde68a');
    this.hud = Kit.text(this, 760, 60, '', 36, '#fff', 0);
    this.list = Kit.text(this, 760, 130, '', 24, '#d6d3d1', 0).setOrigin(0, 0).setAlign('left');
    this.input.on('pointerdown', (p) => { this.sel = []; this.touch(p); });
    this.input.on('pointermove', (p) => { if (p.isDown) this.touch(p); });
    this.input.on('pointerup', () => this.submit());
    CG.gameplayStart();
  }
  makeGrid() {
    for (;;) {
      const g = Array.from({ length: N * N }, () => FREQ[Math.floor(Math.random() * FREQ.length)]);
      const vowels = g.filter((c) => 'aeiou'.includes(c)).length;
      if (vowels >= 7 && vowels <= 11) return g;
    }
  }
  touch(p) {
    const i = this.tiles.findIndex((t) => Math.abs(p.x - t.x) < CELL * 0.38 && Math.abs(p.y - t.y) < CELL * 0.38);
    if (i < 0) return;
    const last = this.sel[this.sel.length - 1];
    if (this.sel.length > 1 && this.sel[this.sel.length - 2] === i) { this.sel.pop(); return this.paint(); }
    if (this.sel.includes(i)) return;
    if (last !== undefined) {
      const dx = Math.abs((i % N) - (last % N)), dy = Math.abs(Math.floor(i / N) - Math.floor(last / N));
      if (dx > 1 || dy > 1) return;
    }
    this.sel.push(i); Kit.beep(300 + this.sel.length * 50, 0.04, 'triangle');
    this.paint();
  }
  word() { return this.sel.map((i) => this.letters[i]).join(''); }
  paint(color = 0xfbbf24) {
    this.tiles.forEach((t, i) => t.bg.setFillStyle(this.sel.includes(i) ? color : 0xfef3c7));
    this.line.clear(); this.line.lineStyle(14, color, 0.6);
    for (let k = 1; k < this.sel.length; k++) { const a = this.tiles[this.sel[k - 1]], b = this.tiles[this.sel[k]]; this.line.lineBetween(a.x, a.y, b.x, b.y); }
    this.cur.setText(this.word().toUpperCase());
  }
  submit() {
    const w = this.word();
    if (w.length >= 3 && window.__dict.has(w) && !this.found.has(w)) {
      this.found.add(w);
      const pts = POINTS[Math.min(8, w.length)];
      this.score += pts; Kit.beep(660, 0.08, 'sine'); this.time.delayedCall(80, () => Kit.beep(990, 0.1, 'sine'));
      const last = this.tiles[this.sel[this.sel.length - 1]]; Kit.burst(this, last.x, last.y, 0x4ade80, 12);
      if (w.length >= 6) CG.happytime();
      this.paint(0x4ade80);
    } else if (w.length) { this.paint(this.found.has(w) ? 0x60a5fa : 0xf87171); if (w.length >= 3) Kit.beep(160, 0.1, 'square'); }
    this.time.delayedCall(250, () => { this.sel = []; this.paint(); });
    const words = [...this.found].sort((a, b) => b.length - a.length);
    this.list.setText(words.slice(0, 14).map((w) => w.toUpperCase() + '  +' + POINTS[Math.min(8, w.length)]).join('\n') + (words.length > 14 ? '\n+' + (words.length - 14) + ' more' : ''));
  }
  update(_t, ms) {
    if (this.over) return;
    this.timeLeft -= Kit.dt(ms);
    this.hud.setText('Score ' + this.score + '    ⏱ ' + Math.max(0, Math.ceil(this.timeLeft)));
    if (this.timeLeft <= 0) { this.over = true; Kit.gameOver(this, KEY, this.score, { title: "Time's up!", extra: this.found.size + ' words found', bg: '#1c1917' }); }
  }
}
Kit.boot([Play], { bg: '#1c1917' });
