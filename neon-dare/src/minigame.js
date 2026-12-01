// Base class for every minigame. A minigame subclass provides:
//   static meta = { id, name, tagline, howTo, color, kind: 'time' | 'progress', unit, tiers, price }
//   setup()      build the world (called once in create)
//   tick(dt)     advance the game while running (seconds)
// and calls this.addProgress(n) (progress games), this.addBonus(seconds) (time games)
// and this.crash(reason, x, y) when the run ends. The base class handles the
// countdown, live multiplier HUD, pause menu, CrazyGames gameplay events and
// hand-off to the result screen.
(function () {
  const { C } = ND;

  ND.MiniGame = class extends Phaser.Scene {
    init(data) {
      this.stake = data.stake || 0; this.house = !!data.house;
      this.value = 0; this.bonus = 0; this.elapsed = 0;
      this.running = false; this.over = false; this.paused = false; this.halt = false; this._leaving = false;
      this.lastWhole = 0;
    }
    get meta() { return this.constructor.meta; }
    get mult() { return Math.max(0, ND.multAt(this.meta.tiers, this.value)); }

    create() {
      const m = this.meta;
      this.bg = new ND.Background(this, Object.assign({ color: m.bgColor ?? m.color }, m.bg || {}));
      this.cameras.main.fadeIn(250, 7, 5, 26);
      this.setup();
      this.buildHud();
      this.input.keyboard.on('keydown-ESC', () => this.togglePause());
      this.input.keyboard.on('keydown-P', () => this.togglePause());
      this.countdown();
    }

    countdown() {
      const m = this.meta;
      const how = this.add.container(0, 0).setDepth(200).setScrollFactor(0);
      how.add(this.add.rectangle(ND.W / 2, ND.H - 95, ND.W, 92, 0x000000, 0.55));
      how.add(ND.text(this, ND.W / 2, ND.H - 95, m.howTo, 25, m.color, { body: true, wrap: 1100 }));
      const t = ND.text(this, ND.W / 2, ND.H / 2 - 20, 'READY', 84, m.color).setDepth(200).setScrollFactor(0);
      ND.sfx('tick');
      this.time.delayedCall(650, () => {
        t.setText('GO!'); t.setScale(1.4); ND.sfx('blip', 1.4);
        this.tweens.add({ targets: t, scale: 1, alpha: 0, duration: 450, onComplete: () => t.destroy() });
        this.tweens.add({ targets: how, alpha: 0, delay: 2200, duration: 600, onComplete: () => how.destroy() });
        this.running = true; this.onStart && this.onStart();
        CG.gameplayStart();
        ND.music.setIntensity(1);
      });
    }

    buildHud() {
      const m = this.meta, D = 300;
      this.hud = this.add.container(0, 0).setDepth(D).setScrollFactor(0);
      this.multText = ND.text(this, ND.W / 2, 46, 'x0.00', 54, C.red);
      this.subText = ND.text(this, ND.W / 2, 92, '', 22, C.dim, { body: true, glow: false, textColor: 0xc9c3f5 });
      const stakeLabel = this.house ? 'FREE RUN' : 'STAKE ' + ND.fmt(this.stake);
      this.stakeText = ND.text(this, 28, 30, stakeLabel, 20, C.yellow, { ox: 0 });
      this.payText = ND.text(this, 28, 60, '', 22, C.white, { ox: 0, body: true, glow: false, textColor: 0xe9e5ff });
      this.hud.add([this.multText, this.subText, this.stakeText, this.payText]);
      const pause = ND.button(this, ND.W - 52, 44, 64, 56, 'II', C.cyan, () => this.togglePause(), { size: 24 });
      this.hud.add(pause);
      this.updateHud();
    }

    updateHud() {
      const m = this.meta, mult = this.mult;
      this.multText.setText(ND.fmtMult(mult));
      const col = mult < 1 ? C.red : mult < 2 ? C.cyan : mult < 5 ? C.yellow : C.pink;
      if (col !== this._col) { this._col = col; this.multText.setShadow(0, 0, ND.hex(col), 24, true, true).setColor(ND.hex(ND.lighten(col, 0.55))); }
      const v = m.kind === 'time' ? this.value.toFixed(1) + ' s' : Math.floor(this.value) + ' ' + m.unit;
      const nt = ND.nextTier(m.tiers, this.value);
      const nv = nt ? (m.kind === 'time' ? nt[0] + ' s' : nt[0] + ' ' + m.unit) : '';
      this.subText.setText(v + (nt ? '   \u00b7   ' + ND.fmtMult(nt[1]) + ' at ' + nv : ''));
      const base = this.house ? 50 : this.stake;
      this.payText.setText('Payout ' + ND.fmt(base * mult));
      const whole = Math.floor(mult);
      if (whole > this.lastWhole) {
        this.lastWhole = whole;
        if (this.running) {
          ND.sfx(whole >= 3 ? 'powerBig' : 'power');
          this.tweens.add({ targets: this.multText, scale: { from: 1.5, to: 1 }, duration: 350, ease: 'Back.out' });
          ND.popText(this, ND.W / 2, 150, ND.fmtMult(whole) + '!', col, 40);
        }
      }
    }

    addProgress(n = 1) { if (this.meta.kind !== 'time') this.value += n; }
    addBonus(sec) { this.bonus += sec; }

    update(_t, ms) {
      const dt = ND.dt(ms);
      this.bg.update(this.paused ? 0 : dt);
      if (!this.running || this.paused || this.halt) return;
      this.elapsed += dt;
      if (this.meta.kind === 'time') this.value = this.elapsed + this.bonus;
      this.tick(dt);
      if (!this.over) this.updateHud();
    }

    togglePause() {
      if (this.over || !this.running || this.halt) return;
      if (this.paused) return this.resume();
      this.paused = true; CG.gameplayStop();
      this.tweens.pauseAll(); this.physicsPause && this.physicsPause(true);
      const D = 400, o = (this.pauseUi = this.add.container(0, 0).setDepth(D).setScrollFactor(0));
      o.add(this.add.rectangle(ND.W / 2, ND.H / 2, ND.W, ND.H, 0x000000, 0.7).setInteractive());
      o.add(ND.text(this, ND.W / 2, 220, 'PAUSED', 72, C.cyan));
      o.add(ND.text(this, ND.W / 2, 300, 'Quitting ends the run at ' + ND.fmtMult(this.mult), 26, C.dim, { body: true, glow: false, textColor: 0xc9c3f5 }));
      o.add(ND.button(this, ND.W / 2, 400, 320, 72, 'RESUME', C.green, () => this.resume()));
      o.add(ND.button(this, ND.W / 2, 495, 320, 64, 'END RUN', C.red, () => { this.resume(); this.crash('You ended the run'); }, { size: 22 }));
    }
    resume() {
      if (!this.paused || !this.pauseUi) return;
      this.paused = false; this.pauseUi.destroy(); this.pauseUi = null; this.tweens.resumeAll(); this.physicsPause && this.physicsPause(false);
      CG.gameplayStart();
    }

    // End the run. Optional x/y for an explosion at the player.
    crash(reason = 'Crashed', x, y) {
      if (this.over) return;
      this.over = true; this.running = false;
      CG.gameplayStop(); ND.music.setIntensity(0);
      this.updateHud();
      if (x !== undefined) { ND.burst(this, x, y, this.meta.color, 40, 520, { life: 900, scale: 0.9 }); ND.burst(this, x, y, 0xffffff, 16, 300); }
      ND.sfx('boomBig'); ND.shake(this, 380, 0.018); ND.flash(this, this.meta.color, 260, 0.45);
      this.tweens.timeScale = 0.35;
      const t = ND.text(this, ND.W / 2, ND.H / 2 - 40, reason.toUpperCase(), 46, C.red).setDepth(350).setScrollFactor(0).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 60 });
      this.time.delayedCall(1100, () => {
        this.tweens.timeScale = 1;
        ND.fadeTo(this, 'result', { id: this.meta.id, stake: this.stake, house: this.house, value: this.value, mult: this.mult, reason });
      });
    }
  };
})();
