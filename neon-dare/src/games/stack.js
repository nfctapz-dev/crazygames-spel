// STACK RUSH: a slab slides across the tower. Drop it; anything hanging over
// is sliced off. Perfect drops build a combo that grows the slab back.
(function () {
  const { C } = ND;
  const BH = 34, BASE_Y = ND.H - 120, MAXW = 340, LEFT = 140, RIGHT = ND.W - 140;
  const HUES = [C.cyan, C.purple, C.pink, C.orange, C.yellow, C.green];

  class Stack extends ND.MiniGame {
    static meta = {
      id: 'stack', name: 'Stack Rush', color: C.pink, kind: 'progress', unit: 'floors', price: 0,
      tagline: 'Drop it perfectly. Build higher.',
      howTo: 'Tap / Space to drop the slab   \u00b7   3 perfect drops in a row grow it back',
      tiers: [[6, 0.5], [12, 1], [20, 2], [28, 3], [38, 5], [52, 9], [70, 15]],
      bg: { horizon: ND.H * 0.7, speed: 15 },
    };
    static drawIcon(scene, c) {
      [[0, 34, 90, C.cyan], [-6, 10, 80, C.purple], [4, -14, 70, C.pink], [-2, -38, 56, C.orange]].forEach(([x, y, w, col]) => {
        c.add(scene.add.rectangle(x, y, w, 20, col, 0.25).setStrokeStyle(3, col));
      });
    }
    constructor() { super('stack'); }

    color(i) { return HUES[Math.floor(i / 5) % HUES.length]; }
    yFor(i) { return BASE_Y - i * BH; }
    slab(x, w, i) {
      const col = this.color(i), y = this.yFor(i);
      const glow = this.add.rectangle(x, y, w + 14, BH + 10, col, 0.12).setBlendMode('ADD');
      const r = this.add.rectangle(x, y, w, BH - 4, col, 0.28).setStrokeStyle(3, col);
      const top = this.add.rectangle(x, y - BH / 2 + 4, w - 6, 3, 0xffffff, 0.55);
      return { parts: [glow, r, top], set(xx, ww) {
        glow.x = r.x = top.x = xx;
        glow.setSize(ww + 14, BH + 10); r.setSize(ww, BH - 4); top.setSize(Math.max(1, ww - 6), 3);
      } };
    }
    setup() {
      this.add.rectangle(ND.W / 2, BASE_Y + BH / 2 + 60, ND.W, 120, C.deep, 1);
      this.add.rectangle(ND.W / 2, BASE_Y + BH / 2 + 1, ND.W, 3, C.pink, 0.8);
      this.stack = [{ x: ND.W / 2, w: MAXW }];
      this.slab(ND.W / 2, MAXW, 0);
      this.level = 1; this.combo = 0; this.dir = 1;
      this.newMover();
      this.camY = 0;
      const drop = () => this.drop();
      this.input.on('pointerdown', (p) => { if (p.y > 110 || p.x < ND.W - 120) drop(); });
      this.input.keyboard.on('keydown-SPACE', drop); this.input.keyboard.on('keydown-DOWN', drop);
      this.comboText = ND.text(this, ND.W - 40, 150, '', 26, C.green, { ox: 1 }).setScrollFactor(0).setDepth(300);
    }
    get speed() { // px/s, rises with height; after 20 floors it also varies per slab
      const base = 330 + this.level * 14;
      return Math.min(1000, base) * (this.level > 20 ? this.speedVar : 1);
    }
    newMover() {
      const prev = this.stack[this.stack.length - 1];
      this.dir = this.level % 2 ? 1 : -1;
      this.speedVar = ND.rand(0.85, 1.25);
      this.cur = this.slab(this.dir > 0 ? LEFT : RIGHT, prev.w, this.level);
      this.curX = this.dir > 0 ? LEFT : RIGHT; this.curW = prev.w;
      this.cur.set(this.curX, this.curW);
      this.wobble = this.level > 30 ? ND.rand(0, Math.PI * 2) : null;
    }
    tick(dt) {
      if (this.dropping) return;
      let v = this.speed;
      if (this.wobble !== null) v *= 1 + 0.45 * Math.sin(this.elapsed * 5 + this.wobble); // late floors: speed surges
      this.curX += this.dir * v * dt;
      if (this.curX > RIGHT) { this.curX = RIGHT; this.dir = -1; }
      if (this.curX < LEFT) { this.curX = LEFT; this.dir = 1; }
      this.cur.set(this.curX, this.curW);
      const target = Math.max(0, (this.level - 9) * BH);
      this.camY += (target - this.camY) * Math.min(1, dt * 6);
      this.cameras.main.scrollY = -this.camY;
    }
    drop() {
      if (!this.running || this.over) return;
      const prev = this.stack[this.stack.length - 1];
      const diff = this.curX - prev.x, overlap = this.curW - Math.abs(diff);
      const y = this.yFor(this.level);
      if (overlap <= 0) { // missed completely
        this.cur.parts.forEach((p) => this.tweens.add({ targets: p, y: p.y + 700, angle: diff > 0 ? 50 : -50, duration: 900 }));
        return this.crash('Missed the tower', this.curX, y);
      }
      let nx = prev.x + diff / 2, nw = overlap;
      if (Math.abs(diff) < 5) {
        this.combo++; nx = prev.x; nw = Math.min(MAXW, this.curW + (this.combo >= 3 ? 14 : 0));
        ND.sfx('perfect', 1 + Math.min(this.combo, 8) * 0.08);
        ND.burst(this, nx - nw / 2, y, this.color(this.level), 10, 200); ND.burst(this, nx + nw / 2, y, this.color(this.level), 10, 200);
        ND.popText(this, nx, y - 40, this.combo >= 3 ? 'PERFECT x' + this.combo + '  +GROW' : 'PERFECT', C.green, 24);
        this.comboText.setText('COMBO ' + this.combo);
      } else {
        this.combo = 0; this.comboText.setText('');
        ND.sfx('drop', 1 + this.level * 0.01);
        const cutW = Math.abs(diff), cutX = diff > 0 ? nx + nw / 2 + cutW / 2 : nx - nw / 2 - cutW / 2;
        const piece = this.slab(cutX, cutW, this.level);
        piece.parts.forEach((p) => this.tweens.add({ targets: p, y: p.y + 650, angle: diff > 0 ? 35 : -35, alpha: 0, duration: 1000, ease: 'Quad.in', onComplete: () => p.destroy() }));
        ND.burst(this, diff > 0 ? nx + nw / 2 : nx - nw / 2, y, 0xffffff, 8, 160);
      }
      this.cur.set(nx, nw);
      this.cur.parts.forEach((p) => this.tweens.add({ targets: p, scaleY: { from: 0.6, to: 1 }, duration: 120 }));
      this.stack.push({ x: nx, w: nw });
      this.level++; this.addProgress(1);
      if (nw < 24) return this.crash('Slab too thin', nx, y);
      this.newMover();
    }
  }
  ND.register(Stack);
})();
