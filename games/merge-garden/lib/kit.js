// Kit: shared helpers for every game (text, buttons, sound, game-over flow, boot).
(function () {
  const W = 1280, H = 720;
  const FONT = 'Arial, Helvetica, sans-serif';

  // Tiny WebAudio synth so games have sound without asset files.
  let actx = null, muted = false;
  function beep(freq = 440, dur = 0.08, type = 'square', vol = 0.08, slide = 0) {
    if (muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = freq;
      if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), actx.currentTime + dur);
      g.gain.setValueAtTime(vol, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
    } catch (e) { /* audio unavailable */ }
  }
  // iOS: resume audio on a user gesture.
  ['touchend', 'pointerup', 'keydown'].forEach((ev) =>
    window.addEventListener(ev, () => { if (actx && actx.state === 'suspended') actx.resume(); }));

  function text(scene, x, y, str, size = 32, color = '#ffffff', origin = 0.5) {
    return scene.add.text(x, y, str, {
      fontFamily: FONT, fontSize: size + 'px', color, fontStyle: 'bold',
      stroke: '#00000088', strokeThickness: Math.max(2, size / 10), align: 'center',
    }).setOrigin(origin);
  }

  function button(scene, x, y, label, onClick, opts = {}) {
    const w = opts.w || 300, h = opts.h || 76, color = opts.color ?? 0x22c55e;
    const c = scene.add.container(x, y);
    const bg = scene.add.rectangle(0, 0, w, h, color).setStrokeStyle(4, 0x000000, 0.35);
    const t = text(scene, 0, 0, label, opts.size || 34, opts.textColor || '#ffffff');
    c.add([bg, t]); c.setSize(w, h);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => c.setScale(1.05));
    bg.on('pointerout', () => c.setScale(1));
    bg.on('pointerup', () => { beep(660, 0.05); onClick(); });
    c.bg = bg; c.label = t;
    return c;
  }

  function burst(scene, x, y, color = 0xffffff, n = 12, speed = 300) {
    for (let i = 0; i < n; i++) {
      const p = scene.add.rectangle(x, y, 8, 8, color);
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      scene.tweens.add({ targets: p, x: x + Math.cos(a) * s * 0.5, y: y + Math.sin(a) * s * 0.5,
        alpha: 0, scale: 0.2, duration: 450 + Math.random() * 250, onComplete: () => p.destroy() });
    }
  }

  // Generic game-over screen. data: { game, score, best, newBest, label, extra, retryScene, retryData }
  class OverScene extends Phaser.Scene {
    constructor() { super('over'); }
    create(d) {
      this.cameras.main.setBackgroundColor(d.bg || '#1e1e2e');
      text(this, W / 2, 170, d.title || 'Game Over', 84);
      text(this, W / 2, 280, (d.label || 'Score') + ': ' + d.score, 48, '#e5e7eb');
      text(this, W / 2, 345, d.newBest ? 'New best!' : 'Best: ' + d.best, 36, d.newBest ? '#facc15' : '#9ca3af');
      if (d.extra) text(this, W / 2, 400, d.extra, 28, '#a5b4fc');
      let busy = false;
      const go = async () => {
        if (busy) return; busy = true;
        await CG.midgameAd({ pause: () => Kit.setMuted(true), resume: () => Kit.setMuted(CG.platformMuted) });
        this.scene.start(d.retryScene || 'play', d.retryData || {});
      };
      button(this, W / 2, 500, 'Play again', go, { w: 340 });
      text(this, W / 2, 590, 'Space / Enter', 22, '#6b7280');
      this.input.keyboard.once('keydown-SPACE', go);
      this.input.keyboard.once('keydown-ENTER', go);
    }
  }

  // Save best score and go to the game-over screen.
  function gameOver(scene, key, score, extra = {}) {
    CG.gameplayStop();
    // extra.lower: lower score is better (e.g. race times). extra.format: score -> string.
    const best = CG.load(key + '.best', 0);
    const newBest = extra.lower ? score > 0 && (!best || score < best) : score > best;
    if (newBest) { CG.save(key + '.best', score); CG.happytime(); }
    beep(220, 0.35, 'sawtooth', 0.08, -150);
    const f = extra.format || String;
    const bestVal = newBest ? score : best;
    scene.scene.start('over', Object.assign({}, extra, { score: f(score), best: bestVal ? f(bestVal) : '-', newBest }));
  }

  function setMuted(m) { muted = m; if (window.__game) window.__game.sound.mute = m; }

  async function boot(scenes, opts = {}) {
    CG.loadingStart();
    await CG.init();
    setMuted(CG.platformMuted);
    CG.onMuteChange(setMuted);
    window.__game = new Phaser.Game(Object.assign({
      type: Phaser.AUTO, parent: 'game', width: W, height: H,
      backgroundColor: opts.bg || '#1e1e2e',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: [...scenes, OverScene],
      callbacks: { postBoot: (game) => {
        // Stop arrows / space from scrolling the page (CrazyGames requirement).
        game.input.keyboard.addCapture('UP,DOWN,LEFT,RIGHT,SPACE');
        CG.loadingStop();
      } },
    }, opts.config || {}));
  }

  window.Kit = { W, H, FONT, beep, text, button, burst, gameOver, boot, setMuted,
    rand: (a, b) => a + Math.random() * (b - a), randInt: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    dt: (ms) => Math.min(ms, 100) / 1000 };
})();
