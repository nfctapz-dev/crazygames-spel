// Boot: CrazyGames SDK, fonts, save data, then start Phaser.
(async function () {
  if (!CanvasRenderingContext2D.prototype.roundRect) { // older Safari
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
    };
  }
  CG.loadingStart();
  await CG.init();
  try { await Promise.race([Promise.all(['900 20px Orbitron', '700 20px Orbitron', '700 20px Rajdhani', '500 20px Rajdhani'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fonts optional */ }
  ND.save.load();
  ND.audio.platformMuted = CG.platformMuted;
  CG.onMuteChange((m) => { ND.audio.platformMuted = m; ND.applyVolume(); });
  window.__game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: ND.W, height: ND.H, backgroundColor: '#07051a',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, roundPixels: false },
    scene: [...ND.hubScenes, ...ND.games],
    callbacks: { postBoot: (game) => game.input.keyboard.addCapture('UP,DOWN,LEFT,RIGHT,SPACE') },
  });
})();
