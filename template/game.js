// Template game: "Dodge". Replace the scenes with the real game.
// Pattern to keep in every game:
//  - CG.init() before the game starts, loadingStart/Stop around asset loading
//  - straight into play (Full Launch rule: max one click to gameplay)
//  - gameplayStart when play runs, gameplayStop on game over / pause
//  - midgame ad only between rounds, never during play
//  - all movement scaled by delta so 60/144/165 Hz behave the same
const W = 1280, H = 720;
const SAVE_KEY = 'dodge.best';

class PlayScene extends Phaser.Scene {
  constructor() { super('play'); }

  create() {
    this.best = CG.load(SAVE_KEY, 0);
    this.score = 0;
    this.alive = true;
    this.spawnTimer = 0;
    this.blocks = [];

    this.player = this.add.rectangle(W / 2, H - 60, 60, 60, 0x4ade80);
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('A,D');
    this.pointerX = null;
    this.input.on('pointermove', (p) => { if (p.isDown || p.pointerType === 'mouse') this.pointerX = p.x; });
    this.input.on('pointerdown', (p) => { this.pointerX = p.x; });

    this.scoreText = this.add.text(24, 20, '', { fontFamily: 'Arial', fontSize: '36px', color: '#fff' });
    this.add.text(W - 24, 20, 'Best: ' + this.best, { fontFamily: 'Arial', fontSize: '28px', color: '#aaa' }).setOrigin(1, 0);

    CG.gameplayStart();
  }

  update(_time, deltaMs) {
    if (!this.alive) return;
    const dt = Math.min(deltaMs, 100) / 1000; // seconds, clamped for tab switches
    const speed = 700;

    let dir = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) dir -= 1;
    if (this.cursors.right.isDown || this.keys.D.isDown) dir += 1;
    if (dir !== 0) { this.player.x += dir * speed * dt; this.pointerX = null; }
    else if (this.pointerX !== null) {
      const diff = this.pointerX - this.player.x;
      this.player.x += Math.sign(diff) * Math.min(Math.abs(diff), speed * 1.5 * dt);
    }
    this.player.x = Phaser.Math.Clamp(this.player.x, 30, W - 30);

    this.score += dt * 10;
    this.scoreText.setText('Score: ' + Math.floor(this.score));

    const difficulty = 1 + this.score / 100;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(0.15, 0.8 / difficulty);
      const size = Phaser.Math.Between(30, 80);
      const b = this.add.rectangle(Phaser.Math.Between(size, W - size), -size, size, size, 0xf87171);
      b.vy = Phaser.Math.Between(250, 400) * difficulty;
      this.blocks.push(b);
    }

    const pb = this.player.getBounds();
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i];
      b.y += b.vy * dt;
      if (Phaser.Geom.Intersects.RectangleToRectangle(pb, b.getBounds())) return this.gameOver();
      if (b.y > H + 100) { b.destroy(); this.blocks.splice(i, 1); }
    }
  }

  gameOver() {
    this.alive = false;
    CG.gameplayStop();
    const final = Math.floor(this.score);
    const newBest = final > this.best;
    if (newBest) { CG.save(SAVE_KEY, final); CG.happytime(); }
    this.scene.start('over', { score: final, newBest });
  }
}

class OverScene extends Phaser.Scene {
  constructor() { super('over'); }

  create(data) {
    this.add.text(W / 2, H / 2 - 80, 'Game Over', { fontFamily: 'Arial', fontSize: '72px', color: '#fff' }).setOrigin(0.5);
    this.add.text(W / 2, H / 2, (data.newBest ? 'New best! ' : 'Score: ') + data.score,
      { fontFamily: 'Arial', fontSize: '40px', color: data.newBest ? '#facc15' : '#ddd' }).setOrigin(0.5);
    const btn = this.add.text(W / 2, H / 2 + 100, 'Play again', {
      fontFamily: 'Arial', fontSize: '44px', color: '#111', backgroundColor: '#4ade80', padding: { x: 28, y: 14 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    const restart = async () => {
      btn.disableInteractive();
      // Midgame ad between rounds; the SDK itself limits it to once per 3 minutes.
      await CG.midgameAd({
        pause: () => { this.sound.mute = true; },
        resume: () => { this.sound.mute = CG.platformMuted; },
      });
      this.scene.start('play');
    };
    btn.on('pointerup', restart);
    this.input.keyboard.once('keydown-SPACE', restart);
    this.input.keyboard.once('keydown-ENTER', restart);
  }
}

(async function boot() {
  CG.loadingStart();
  await CG.init();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: W,
    height: H,
    backgroundColor: '#1e1e2e',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [PlayScene, OverScene],
    callbacks: { postBoot: () => CG.loadingStop() },
  });
  game.sound.mute = CG.platformMuted;
  CG.onMuteChange((m) => { game.sound.mute = m; });
})();
