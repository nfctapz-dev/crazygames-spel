// Castle Defense: enemies walk the road toward your castle. Tap a free spot to
// build a tower, tap a tower to upgrade it. Gold comes from defeated enemies.
const { W, H } = Kit;
const KEY = 'castle-defense';
const PATH = [[-40, 140], [300, 140], [300, 420], [620, 420], [620, 200], [940, 200], [940, 560], [1180, 560]];
const SPOTS = [[180, 240], [400, 300], [420, 520], [520, 300], [720, 320], [760, 110], [840, 320], [1040, 420], [1050, 640], [200, 40], [820, 640], [460, 510]];

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#4d7c0f');
    const g = this.add.graphics();
    g.lineStyle(70, 0xd6b88a); g.beginPath(); g.moveTo(...PATH[0]); PATH.forEach((p) => g.lineTo(...p)); g.strokePath();
    PATH.forEach((p) => { g.fillStyle(0xd6b88a); g.fillCircle(p[0], p[1], 35); });
    this.add.rectangle(1210, 560, 100, 120, 0x9ca3af).setStrokeStyle(4, 0x4b5563);
    [-35, 0, 35].forEach((dx) => this.add.rectangle(1210 + dx, 490, 20, 24, 0x9ca3af).setStrokeStyle(3, 0x4b5563));
    this.segs = []; let total = 0;
    for (let i = 1; i < PATH.length; i++) { const l = Phaser.Math.Distance.Between(...PATH[i - 1], ...PATH[i]); this.segs.push(l); total += l; }
    this.total = total;
    this.gold = 120; this.lives = 15; this.wave = 0; this.score = 0;
    this.enemies = []; this.shots = []; this.towers = SPOTS.map(() => null);
    this.spots = SPOTS.map(([x, y], i) => {
      const s = this.add.circle(x, y, 30, 0x365314, 0.7).setStrokeStyle(3, 0x1a2e05).setInteractive({ useHandCursor: true });
      s.on('pointerup', () => this.tapSpot(i)); return s;
    });
    this.hud = Kit.text(this, 20, H - 40, '', 30, '#fff', 0).setDepth(5);
    this.tip = Kit.text(this, W / 2, H - 40, 'Tap a dark spot to build (50 gold)', 26, '#fef9c3').setDepth(5);
    this.spawnQ = []; this.spawnT = 0; this.waveDelay = 3;
    CG.gameplayStart();
  }
  costOf(i) { const t = this.towers[i]; return t ? 40 * t.lv + 20 : 50; }
  tapSpot(i) {
    const cost = this.costOf(i);
    if (this.gold < cost) { Kit.beep(150, 0.1, 'square'); return; }
    const t = this.towers[i];
    if (t && t.lv >= 5) return;
    this.gold -= cost; Kit.beep(520, 0.08, 'triangle');
    if (this.tip) { this.tip.destroy(); this.tip = null; }
    if (!t) {
      const [x, y] = SPOTS[i];
      const c = this.add.container(x, y, [this.add.rectangle(0, 6, 44, 44, 0x78716c).setStrokeStyle(3, 0x44403c), this.add.rectangle(0, -22, 50, 14, 0x57534e)]);
      c.lvText = Kit.text(this, 0, 6, '1', 22); c.add(c.lvText);
      c.lv = 1; c.cool = 0; c.x0 = x; c.y0 = y;
      this.towers[i] = c;
    } else { t.lv++; t.lvText.setText(String(t.lv)); t.setScale(1 + t.lv * 0.06); }
  }
  posAt(d) {
    for (let i = 0; i < this.segs.length; i++) {
      if (d <= this.segs[i]) { const t = d / this.segs[i], a = PATH[i], b = PATH[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
      d -= this.segs[i];
    }
    return PATH[PATH.length - 1];
  }
  startWave() {
    this.wave++;
    const n = 6 + this.wave * 2;
    for (let i = 0; i < n; i++) {
      const big = this.wave >= 3 && i % 5 === 4, fast = this.wave >= 2 && i % 4 === 1;
      this.spawnQ.push(big ? 'big' : fast ? 'fast' : 'normal');
    }
    if (this.wave % 5 === 0) this.spawnQ.push('boss');
  }
  spawn(type) {
    const hp0 = 3 + this.wave * 1.6;
    const cfg = { normal: [hp0, 70, 16, 0xdc2626, 5], fast: [hp0 * 0.6, 130, 12, 0xf97316, 6], big: [hp0 * 3, 50, 24, 0x7f1d1d, 12], boss: [hp0 * 15, 40, 34, 0x581c87, 60] }[type];
    const e = this.add.circle(...PATH[0], cfg[2], cfg[3]).setStrokeStyle(3, 0x000000, 0.4);
    e.hp = e.max = cfg[0]; e.spd = cfg[1]; e.d = 0; e.reward = cfg[4];
    e.bar = this.add.rectangle(e.x, e.y - cfg[2] - 8, 30, 5, 0x22c55e);
    this.enemies.push(e);
  }
  update(_t, ms) {
    if (this.dead) return;
    const dt = Kit.dt(ms);
    if (!this.spawnQ.length && !this.enemies.length) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) { this.startWave(); this.waveDelay = 4; if (this.wave > 1) { this.gold += 20 + this.wave * 5; this.score += 25 * this.wave; } }
    }
    if (this.spawnQ.length && (this.spawnT -= dt) <= 0) { this.spawnT = Math.max(0.35, 0.9 - this.wave * 0.03); this.spawn(this.spawnQ.shift()); }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.d += e.spd * dt; const [x, y] = this.posAt(e.d); e.setPosition(x, y);
      e.bar.setPosition(x, y - e.radius - 8); e.bar.width = 30 * Math.max(0, e.hp / e.max);
      if (e.d >= this.total) {
        this.lives -= e.reward >= 60 ? 5 : 1; this.cameras.main.shake(120, 0.006); Kit.beep(110, 0.2, 'sawtooth');
        e.bar.destroy(); e.destroy(); this.enemies.splice(i, 1);
        if (this.lives <= 0) { this.dead = true; return Kit.gameOver(this, KEY, this.score, { extra: 'Reached wave ' + this.wave, bg: '#365314' }); }
      }
    }
    this.towers.forEach((t) => {
      if (!t) return;
      t.cool -= dt; if (t.cool > 0) return;
      const range = 150 + t.lv * 15;
      let target = null;
      for (const e of this.enemies) if (Phaser.Math.Distance.Between(t.x0, t.y0, e.x, e.y) < range && (!target || e.d > target.d)) target = e;
      if (!target) return;
      t.cool = Math.max(0.25, 0.9 - t.lv * 0.1);
      const s = this.add.circle(t.x0, t.y0 - 22, 6 + t.lv, 0xfef08a); s.target = target; s.dmg = 1 + t.lv * 0.9;
      this.shots.push(s); Kit.beep(800, 0.03, 'square', 0.03);
    });
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], e = s.target;
      if (!e.active) { s.destroy(); this.shots.splice(i, 1); continue; }
      const a = Phaser.Math.Angle.Between(s.x, s.y, e.x, e.y); s.x += Math.cos(a) * 700 * dt; s.y += Math.sin(a) * 700 * dt;
      if (Phaser.Math.Distance.Between(s.x, s.y, e.x, e.y) < e.radius + 4) {
        e.hp -= s.dmg; s.destroy(); this.shots.splice(i, 1);
        if (e.hp <= 0) { this.gold += e.reward; this.score += e.reward * 2; Kit.burst(this, e.x, e.y, e.fillColor, 10); Kit.beep(240, 0.06, 'triangle'); e.bar.destroy(); e.destroy(); this.enemies.splice(this.enemies.indexOf(e), 1); }
      }
    }
    this.spots.forEach((s, i) => s.setFillStyle(this.gold >= this.costOf(i) && !(this.towers[i] && this.towers[i].lv >= 5) ? 0x65a30d : 0x365314, 0.7));
    this.hud.setText('♥ ' + this.lives + '   Gold ' + this.gold + '   Wave ' + this.wave + '   Score ' + this.score);
  }
}
Kit.boot([Play], { bg: '#4d7c0f' });
