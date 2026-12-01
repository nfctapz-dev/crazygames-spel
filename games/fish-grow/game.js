// Fish Grow: swim toward the mouse / your finger (or use arrows / WASD).
// Eat fish smaller than you, avoid bigger ones, become the biggest in the sea.
const { W, H } = Kit;
const KEY = 'fish-grow';
const WORLD = 3000;
const NAMES = ['Bubbles', 'Finn', 'Coral', 'Splash', 'Nemo2', 'Gill', 'Marlin', 'Pebble', 'Squid Kid', 'Tuna', 'Wave', 'Blue'];

function fish(scene, x, y, size, color) {
  const c = scene.add.container(x, y);
  c.bodyE = scene.add.ellipse(0, 0, 40, 26, color).setStrokeStyle(2, 0x000000, 0.3);
  c.tail = scene.add.triangle(-22, 0, 0, -14, 0, 14, 16, 0, color).setStrokeStyle(2, 0x000000, 0.3);
  c.add([c.tail, c.bodyE, scene.add.circle(10, -4, 4, 0xffffff), scene.add.circle(11, -4, 2, 0x000000)]);
  c.size = size; c.setScale(size / 20); c.vx = 0; c.vy = 0;
  return c;
}

class Play extends Phaser.Scene {
  constructor() { super('play'); }
  create() {
    this.cameras.main.setBackgroundColor('#0e7490');
    this.cameras.main.setBounds(0, 0, WORLD, WORLD);
    const g = this.add.graphics();
    g.fillStyle(0x155e75); for (let i = 0; i < 300; i++) g.fillCircle(Kit.rand(0, WORLD), Kit.rand(0, WORLD), Kit.rand(3, 14));
    g.lineStyle(10, 0x083344); g.strokeRect(0, 0, WORLD, WORLD);
    this.player = fish(this, WORLD / 2, WORLD / 2, 20, 0xfacc15);
    this.player.name = 'You';
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.npcs = []; this.bots = [];
    for (let i = 0; i < 70; i++) this.spawnNpc();
    NAMES.slice(0, 8).forEach((n) => this.spawnBot(n));
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT');
    this.hud = Kit.text(this, 20, 16, '', 30, '#fff', 0).setScrollFactor(0).setDepth(10);
    this.board = Kit.text(this, W - 20, 16, '', 22, '#e0f2fe', 1).setOrigin(1, 0).setScrollFactor(0).setDepth(10).setAlign('right');
    this.eaten = 0; this.boardT = 0; this.safe = 3;
    CG.gameplayStart();
  }
  far() { // spawn away from the player
    for (;;) { const x = Kit.rand(50, WORLD - 50), y = Kit.rand(50, WORLD - 50); if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) > 700) return [x, y]; }
  }
  spawnNpc() {
    const s = Math.max(8, this.player.size * Kit.rand(0.4, 1.6)) * (Math.random() < 0.6 ? 0.6 : 1);
    const f = fish(this, ...this.far(), s, Phaser.Display.Color.HSVToRGB(Math.random(), 0.6, 0.95).color);
    f.wander = Kit.rand(0, Math.PI * 2); this.npcs.push(f);
  }
  spawnBot(name) {
    const b = fish(this, ...this.far(), Kit.rand(10, 24) + this.player.size * 0.3, 0xf472b6);
    b.name = name; b.label = Kit.text(this, 0, 0, name, 16, '#fff'); this.bots.push(b);
  }
  steer(f, tx, ty, speed, dt) {
    const a = Math.atan2(ty - f.y, tx - f.x);
    f.vx += (Math.cos(a) * speed - f.vx) * Math.min(1, dt * 3); f.vy += (Math.sin(a) * speed - f.vy) * Math.min(1, dt * 3);
  }
  moveFish(f, dt) {
    f.x = Phaser.Math.Clamp(f.x + f.vx * dt, 20, WORLD - 20); f.y = Phaser.Math.Clamp(f.y + f.vy * dt, 20, WORLD - 20);
    if (Math.abs(f.vx) > 5) f.scaleX = Math.sign(f.vx) * Math.abs(f.scaleY);
    f.tail.scaleY = 1 + Math.sin(this.time.now / 90 + f.x) * 0.2;
  }
  speedOf(f) { return 330 * Math.pow(20 / f.size, 0.25); }
  grow(f, by) { f.size = Math.sqrt(f.size * f.size + by * by * 0.6); f.setScale(Math.sign(f.scaleX || 1) * f.size / 20, f.size / 20); }
  update(_t, ms) {
    if (this.dead) return;
    const dt = Kit.dt(ms), k = this.keys, p = this.player, ptr = this.input.activePointer;
    let dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (dx || dy) this.steer(p, p.x + dx * 100, p.y + dy * 100, this.speedOf(p), dt);
    else if (ptr.pointerType === 'mouse' || ptr.isDown) {
      const d = Phaser.Math.Distance.Between(p.x, p.y, ptr.worldX, ptr.worldY);
      this.steer(p, ptr.worldX, ptr.worldY, this.speedOf(p) * Math.min(1, d / 120), dt);
    }
    this.moveFish(p, dt);
    if (this.safe > 0) { this.safe -= dt; p.alpha = this.safe > 0 ? 0.5 + 0.5 * Math.sin(this.time.now / 60) : 1; }
    this.npcs.forEach((f) => {
      f.wander += Kit.rand(-1, 1) * dt;
      this.steer(f, f.x + Math.cos(f.wander) * 100, f.y + Math.sin(f.wander) * 100, 110, dt);
      if (f.x < 60 || f.x > WORLD - 60 || f.y < 60 || f.y > WORLD - 60) f.wander += Math.PI * dt;
      this.moveFish(f, dt);
    });
    const all = [p, ...this.bots];
    this.bots.forEach((b) => {
      let tgt = null, flee = null, td = 600, fd = 300;
      for (const o of [...all, ...this.npcs]) {
        if (o === b) continue;
        const d = Phaser.Math.Distance.Between(b.x, b.y, o.x, o.y);
        if (o.size < b.size * 0.85 && d < td && (o !== this.player || d < 350)) { td = d; tgt = o; }
        if (o.size > b.size * 1.15 && d < fd) { fd = d; flee = o; }
      }
      const s = this.speedOf(b) * 0.85;
      if (flee) this.steer(b, b.x * 2 - flee.x, b.y * 2 - flee.y, s, dt);
      else if (tgt) this.steer(b, tgt.x, tgt.y, s, dt);
      else this.steer(b, WORLD / 2, WORLD / 2, s * 0.5, dt);
      this.moveFish(b, dt);
      b.label.setPosition(b.x, b.y - b.size * 0.9 - 10);
    });
    // eating
    const eat = (a, b) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) < a.size * 0.9 && b.size < a.size * 0.9;
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const f = this.npcs[i];
      const eater = all.find((a) => eat(a, f));
      if (eater) {
        this.grow(eater, f.size); f.destroy(); this.npcs.splice(i, 1); this.spawnNpc();
        if (eater === p) { this.eaten++; Kit.beep(500 + Math.random() * 200, 0.05, 'sine'); }
      } else if (this.safe <= 0 && eat(f, p)) return this.die('a bigger fish');
    }
    for (const b of [...this.bots]) {
      if (eat(p, b)) { this.grow(p, b.size); this.eaten++; Kit.beep(300, 0.2, 'sine', 0.1, 400); Kit.burst(this, b.x, b.y, 0xf472b6, 16); CG.happytime(); b.label.destroy(); b.destroy(); this.bots.splice(this.bots.indexOf(b), 1); this.time.delayedCall(4000, () => this.spawnBot(Phaser.Utils.Array.GetRandom(NAMES))); continue; }
      if (this.safe <= 0 && eat(b, p)) return this.die(b.name);
      for (const o of this.bots) if (o !== b && o.active && b.active && eat(b, o)) { this.grow(b, o.size); o.label.destroy(); o.destroy(); this.bots.splice(this.bots.indexOf(o), 1); this.time.delayedCall(4000, () => this.spawnBot(Phaser.Utils.Array.GetRandom(NAMES))); }
    }
    const zoom = Phaser.Math.Clamp(1.2 - p.size / 200, 0.45, 1);
    this.cameras.main.zoom += (zoom - this.cameras.main.zoom) * dt;
    this.hud.setText('Size ' + Math.floor(p.size) + '   Eaten ' + this.eaten);
    if ((this.boardT -= dt) <= 0) {
      this.boardT = 0.5;
      const top = all.slice().sort((a, b) => b.size - a.size).slice(0, 5);
      this.board.setText('Biggest fish\n' + top.map((f, i) => (i + 1) + '. ' + f.name + ' ' + Math.floor(f.size)).join('\n'));
    }
  }
  die(by) {
    this.dead = true; Kit.burst(this, this.player.x, this.player.y, 0xfacc15, 24);
    this.player.setVisible(false);
    this.time.delayedCall(600, () => Kit.gameOver(this, KEY, Math.floor(this.player.size), { label: 'Size', extra: 'Eaten by ' + by + ' · ' + this.eaten + ' fish eaten', bg: '#164e63' }));
  }
}
Kit.boot([Play], { bg: '#0e7490' });
