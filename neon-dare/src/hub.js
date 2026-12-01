// Hub scenes: Boot (fonts, textures, first-run routing), Menu (wallet, game
// cards, stake picker, settings) and Result (payout, replay).
(function () {
  const { C } = ND;
  const STAKES = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
  const DAILY = 200, REFILL = 100, MIN_STAKE = 10;

  class Boot extends Phaser.Scene {
    constructor() { super('boot'); }
    create() {
      ND.baseTextures(this);
      CG.loadingStop();
      const d = ND.save.data;
      if (d.firstRun) this.scene.start(ND.games[0].meta.id, { stake: 50, house: true });
      else this.scene.start('menu');
    }
  }

  // Draws a coin counter that animates toward the wallet value.
  function wallet(scene, x, y) {
    const c = scene.add.container(x, y).setDepth(100);
    c.add(scene.add.image(0, 0, ND.panelTex(scene, 230, 54, C.yellow, { fill: 0.12, radius: 27 })));
    c.add(scene.add.image(-88, 0, 'nd-coin').setScale(1.1));
    const t = ND.text(scene, 12, 1, ND.fmt(ND.save.data.coins), 26, C.yellow);
    c.add(t);
    c.shown = ND.save.data.coins;
    c.refresh = () => {
      const target = ND.save.data.coins, from = c.shown;
      if (from === target) return;
      scene.tweens.addCounter({ from, to: target, duration: Math.min(900, 200 + Math.abs(target - from)), ease: 'Cubic.out',
        onUpdate: (tw) => { c.shown = Math.round(tw.getValue()); t.setText(ND.fmt(c.shown)); } });
      scene.tweens.add({ targets: c, scale: { from: 1.12, to: 1 }, duration: 260 });
    };
    return c;
  }

  class Menu extends Phaser.Scene {
    constructor() { super('menu'); }
    create() {
      this._leaving = false;
      ND.music.setIntensity(0);
      this.bg = new ND.Background(this, { color: C.purple, speed: 30 });
      this.cameras.main.fadeIn(250, 7, 5, 26);
      const d = ND.save.data;
      const logo = ND.text(this, ND.W / 2, 70, 'NEON DARE', 72, C.pink);
      this.tweens.add({ targets: logo, scale: 1.03, yoyo: true, repeat: -1, duration: 1400, ease: 'Sine.inOut' });
      ND.text(this, ND.W / 2, 122, 'BET ON YOURSELF  \u00b7  SURVIVE  \u00b7  MULTIPLY', 18, C.cyan, { body: true });
      this.wallet = wallet(this, ND.W - 150, 52);
      this.cards = [];
      const cols = 3, cw = 360, ch = 200, gx = 30, gy = 26;
      const x0 = ND.W / 2 - ((cols - 1) * (cw + gx)) / 2, y0 = 270;
      ND.games.forEach((G, i) => {
        const x = x0 + (i % cols) * (cw + gx), y = y0 + Math.floor(i / cols) * (ch + gy);
        this.cards.push(this.card(G, x, y, cw, ch));
      });
      // bottom bar
      const by = ND.H - 42;
      this.soundBtn = ND.button(this, 80, by, 120, 50, '', C.cyan, () => { d.sound = !d.sound; ND.save.persist(); ND.applyVolume(); this.syncToggles(); }, { size: 16 });
      this.musicBtn = ND.button(this, 215, by, 120, 50, '', C.cyan, () => { d.music = !d.music; ND.save.persist(); ND.applyVolume(); this.syncToggles(); }, { size: 16 });
      this.syncToggles();
      ND.text(this, ND.W - 30, by, 'Runs ' + d.runs + '   \u00b7   Best win ' + ND.fmt(d.biggestWin), 20, C.dim, { ox: 1, body: true, glow: false, textColor: 0xa9a3d9 });
      // daily bonus / refill
      const now = Date.now();
      if (now - d.lastDaily > 20 * 3600 * 1000) {
        this.bonusBtn = ND.button(this, ND.W / 2, by, 330, 54, 'DAILY BONUS +' + DAILY, C.green, () => {
          d.lastDaily = Date.now(); ND.save.add(DAILY); ND.sfx('coinBig'); this.wallet.refresh(); this.bonusBtn.destroy();
          ND.burst(this, ND.W - 238, 52, C.yellow, 30, 300);
        }, { size: 20 });
        this.tweens.add({ targets: this.bonusBtn, scale: 1.06, yoyo: true, repeat: -1, duration: 600 });
      } else if (d.coins < MIN_STAKE) {
        this.bonusBtn = ND.button(this, ND.W / 2, by, 330, 54, 'OUT OF COINS? +' + REFILL, C.green, () => {
          ND.save.add(REFILL); ND.sfx('coinBig'); this.wallet.refresh(); this.bonusBtn.destroy();
        }, { size: 20 });
      }
      // quick play: one click back into the last game with the last stake
      const last = d.lastGame && ND.gameById(d.lastGame);
      if (last && d.unlocked[last.meta.id] !== false && this.isUnlocked(last)) {
        const st = Math.min(d.lastStake[last.meta.id] || MIN_STAKE, d.coins);
        if (st >= MIN_STAKE) {
          ND.button(this, ND.W / 2, 190, 420, 58, 'PLAY ' + last.meta.name.toUpperCase(), last.meta.color, () => this.play(last, st), { size: 22, sub: 'stake ' + ND.fmt(st), fill: 0.28 });
        }
      }
      this.input.keyboard.on('keydown-ESC', () => this.closeStake());
    }
    syncToggles() {
      const d = ND.save.data;
      this.soundBtn.setLabel('SFX ' + (d.sound ? 'ON' : 'OFF')).setAlpha(d.sound ? 1 : 0.5);
      this.musicBtn.setLabel('MUSIC ' + (d.music ? 'ON' : 'OFF')).setAlpha(d.music ? 1 : 0.5);
    }
    isUnlocked(G) { return !G.meta.price || ND.save.data.unlocked[G.meta.id]; }
    card(G, x, y, w, h) {
      const m = G.meta, d = ND.save.data, c = this.add.container(x, y);
      const unlocked = this.isUnlocked(G);
      c.add(this.add.image(0, 0, ND.panelTex(this, w, h, m.color, { solid: 0x0b0826, radius: 16 })));
      const icon = this.add.container(-w / 2 + 80, -8); G.drawIcon(this, icon); c.add(icon);
      if (!unlocked) icon.setAlpha(0.35);
      c.add(ND.text(this, -w / 2 + 160, -h / 2 + 42, m.name.toUpperCase(), m.name.length > 12 ? 17 : 20, m.color, { ox: 0 }).setAlpha(unlocked ? 1 : 0.6));
      const best = d.best[m.id];
      if (unlocked) {
        c.add(ND.text(this, -w / 2 + 160, -h / 2 + 80, m.tagline, 18, m.color, { ox: 0, oy: 0, body: true, glow: false, textColor: 0xc9c3f5, wrap: 180 }));
        c.add(ND.text(this, -w / 2 + 160, h / 2 - 32, best ? 'BEST ' + ND.fmtMult(best) : 'NOT PLAYED', 16, best >= 1 ? C.green : C.dim, { ox: 0 }));
      } else {
        const can = d.coins >= m.price;
        c.add(ND.text(this, -w / 2 + 160, -2, 'LOCKED', 22, C.dim, { ox: 0 }));
        c.add(this.add.image(-w / 2 + 176, 44, 'nd-coin'));
        c.add(ND.text(this, -w / 2 + 200, 45, ND.fmt(m.price), 22, C.yellow, { ox: 0 }));
        if (can) c.add(ND.text(this, w / 2 - 20, h / 2 - 22, 'TAP TO UNLOCK', 13, C.green, { ox: 1 }));
      }
      const hit = this.add.rectangle(0, 0, w, h, 0, 0.001).setInteractive({ useHandCursor: true });
      c.add(hit);
      hit.on('pointerover', () => { this.tweens.add({ targets: c, scale: 1.04, duration: 100 }); ND.sfx('hover'); icon.list.forEach((o) => o.spin && this.tweens.add({ targets: o, angle: '+=90', duration: 300 })); });
      hit.on('pointerout', () => this.tweens.add({ targets: c, scale: 1, duration: 100 }));
      hit.on('pointerup', () => {
        if (this.stakeUi) return;
        if (this.isUnlocked(G)) { ND.sfx('click'); return this.openStake(G); }
        if (d.coins >= m.price) {
          d.coins -= m.price; d.unlocked[m.id] = true; ND.save.persist();
          ND.sfx('powerBig'); ND.burst(this, x, y, m.color, 50, 420); this.wallet.refresh();
          this.time.delayedCall(350, () => this.scene.restart());
        } else { ND.sfx('deny'); this.tweens.add({ targets: c, x: x + 8, yoyo: true, repeat: 3, duration: 40 }); }
      });
      return c;
    }
    openStake(G) {
      const m = G.meta, d = ND.save.data, D = 200;
      const ui = (this.stakeUi = this.add.container(0, 0).setDepth(D));
      ui.add(this.add.rectangle(ND.W / 2, ND.H / 2, ND.W, ND.H, 0x000000, 0.72).setInteractive().on('pointerup', (p) => { if (p.y < 70 || p.y > 680) this.closeStake(); }));
      ui.add(this.add.image(ND.W / 2, ND.H / 2 + 10, ND.panelTex(this, 900, 560, m.color, { fill: 0.08, solid: 0x0b0826, radius: 22 })));
      ui.add(ND.text(this, ND.W / 2, 110, m.name.toUpperCase(), 44, m.color));
      ui.add(ND.text(this, ND.W / 2, 160, m.howTo, 22, m.color, { body: true, glow: false, textColor: 0xd9d4ff, wrap: 780 }));
      // payout curve
      const tiers = m.tiers.slice(0, 6);
      ui.add(ND.text(this, ND.W / 2, 212, m.kind === 'time' ? 'SURVIVE LONGER, WIN MORE' : 'GO FURTHER, WIN MORE', 16, C.dim, { body: true, glow: false, textColor: 0xa9a3d9 }));
      tiers.forEach(([v, mult], i) => {
        const x = ND.W / 2 - ((tiers.length - 1) * 130) / 2 + i * 130;
        const col = mult < 1 ? C.red : mult < 2 ? C.cyan : mult < 5 ? C.yellow : C.pink;
        ui.add(ND.text(this, x, 252, ND.fmtMult(mult), 24, col));
        ui.add(ND.text(this, x, 282, m.kind === 'time' ? v + ' s' : v + ' ' + m.unit, 18, C.dim, { body: true, glow: false, textColor: 0xc9c3f5 }));
      });
      // stake chips
      let sel = Math.min(d.lastStake[m.id] || 50, d.coins);
      const chips = [];
      const options = STAKES.filter((s) => s <= Math.max(d.coins, MIN_STAKE));
      if (d.coins > options[options.length - 1]) options.push(d.coins);
      if (!options.includes(sel)) sel = options.filter((s) => s <= sel).pop() || options[0];
      const shown = options.slice(-6);
      if (!shown.includes(sel)) sel = shown[0];
      ui.add(ND.text(this, ND.W / 2, 340, 'CHOOSE YOUR STAKE', 20, C.yellow));
      shown.forEach((s, i) => {
        const x = ND.W / 2 - ((shown.length - 1) * 128) / 2 + i * 128;
        const isMax = s === d.coins && !STAKES.includes(s);
        const b = ND.button(this, x, 400, 116, 60, isMax ? 'ALL IN' : ND.fmt(s), C.yellow, () => { sel = s; sync(); }, { size: isMax ? 17 : 22, fill: 0.08 });
        b.value = s; chips.push(b); ui.add(b);
      });
      const payLine = ND.text(this, ND.W / 2, 470, '', 22, C.white, { body: true, glow: false, textColor: 0xe9e5ff });
      ui.add(payLine);
      const canPlay = d.coins >= MIN_STAKE;
      const playBtn = ND.button(this, ND.W / 2 + 110, 555, 300, 76, 'PLAY', C.green, () => this.play(G, sel), { size: 34, fill: 0.3 });
      ui.add(playBtn);
      ui.add(ND.button(this, ND.W / 2 - 200, 555, 200, 64, 'BACK', C.dim, () => this.closeStake(), { size: 22 }));
      if (!canPlay) { playBtn.setEnabled(false); payLine.setText('You need at least ' + MIN_STAKE + ' coins. Grab the free coins below.'); }
      const sync = () => {
        chips.forEach((b) => { b.bg.setTexture(ND.panelTex(this, 116, 60, C.yellow, { fill: b.value === sel ? 0.5 : 0.08, radius: 12 })); });
        if (canPlay) payLine.setText('Reach ' + ND.fmtMult(m.tiers[2][1]) + ' and win ' + ND.fmt(sel * m.tiers[2][1]) + '   \u00b7   die early and lose part of it');
      };
      sync();
      ui.setAlpha(0); this.tweens.add({ targets: ui, alpha: 1, duration: 150 });
      this.enterKey = this.input.keyboard.once('keydown-ENTER', () => canPlay && this.play(G, sel));
    }
    closeStake() { if (this.stakeUi) { this.stakeUi.destroy(); this.stakeUi = null; this.input.keyboard.removeAllListeners('keydown-ENTER'); } }
    play(G, stake) {
      const d = ND.save.data;
      stake = Math.min(stake, d.coins);
      if (stake < MIN_STAKE || this._leaving) return;
      d.coins -= stake; d.lastStake[G.meta.id] = stake; d.lastGame = G.meta.id; ND.save.persist();
      ND.sfx('coin');
      ND.fadeTo(this, G.meta.id, { stake });
    }
    update(_t, ms) { this.bg.update(ND.dt(ms)); }
  }

  class Result extends Phaser.Scene {
    constructor() { super('result'); }
    create(r) {
      this._leaving = false;
      const d = ND.save.data, G = ND.gameById(r.id), m = G.meta;
      this.bg = new ND.Background(this, { color: m.color, speed: 20 });
      this.cameras.main.fadeIn(250, 7, 5, 26);
      const base = r.house ? 50 : r.stake;
      const payout = Math.floor(base * r.mult);
      const net = r.house ? payout : payout - r.stake;
      d.coins += payout; d.runs++;
      if (r.mult >= 1) d.wins++;
      if (net > d.biggestWin) d.biggestWin = net;
      const newBest = !d.best[m.id] || r.mult > d.best[m.id];
      if (newBest) { d.best[m.id] = Math.round(r.mult * 100) / 100; d.bestValue[m.id] = r.value; CG.happytime(); }
      const wasFirst = d.firstRun; d.firstRun = false;
      ND.save.persist();

      ND.text(this, ND.W / 2, 70, m.name.toUpperCase(), 30, m.color);
      ND.text(this, ND.W / 2, 112, r.reason, 22, C.dim, { body: true, glow: false, textColor: 0xc9c3f5 });
      const col = r.mult < 1 ? C.red : r.mult < 2 ? C.cyan : r.mult < 5 ? C.yellow : C.pink;
      const big = ND.text(this, ND.W / 2, 215, ND.fmtMult(0), 120, col);
      const valueStr = m.kind === 'time' ? r.value.toFixed(1) + ' seconds' : Math.floor(r.value) + ' ' + m.unit;
      ND.text(this, ND.W / 2, 300, valueStr + (newBest ? '   \u00b7   NEW BEST!' : ''), 24, newBest ? C.yellow : C.dim, { body: true });
      const line = r.house ? 'Free run: 50 \u00d7 ' + ND.fmtMult(r.mult) : ND.fmt(r.stake) + ' \u00d7 ' + ND.fmtMult(r.mult);
      ND.text(this, ND.W / 2, 360, line, 26, C.white, { body: true, glow: false, textColor: 0xe9e5ff });
      const netText = ND.text(this, ND.W / 2, 415, '', 44, net >= 0 ? C.green : C.red);
      this.wallet = wallet(this, ND.W - 150, 52);
      this.wallet.shown = d.coins - payout; this.wallet.list[2].setText(ND.fmt(this.wallet.shown));
      this.tweens.addCounter({ from: 0, to: r.mult, duration: 900, ease: 'Cubic.out', onUpdate: (tw) => big.setText(ND.fmtMult(tw.getValue())),
        onComplete: () => {
          big.setText(ND.fmtMult(r.mult));
          netText.setText((net >= 0 ? '+' : '\u2212') + ND.fmt(Math.abs(net)) + ' COINS');
          ND.sfx(net > 0 ? 'coinBig' : 'deny'); if (net > 0) ND.burst(this, ND.W / 2, 415, C.yellow, 40, 400);
          this.wallet.refresh();
          this.tweens.add({ targets: big, scale: { from: 1.25, to: 1 }, duration: 300, ease: 'Back.out' });
        } });
      if (wasFirst) ND.text(this, ND.W / 2, 470, 'That one was on the house. From now on you bet your own coins.', 22, C.cyan, { body: true });

      const again = Math.min(r.house ? 50 : r.stake, d.coins);
      const canAgain = again >= MIN_STAKE && !wasFirst;
      const playAgain = async () => {
        if (this._leaving) return; this._leaving = true;
        if (ND.ADS_ENABLED) await CG.midgameAd({ pause: () => ND.audio.master && (ND.audio.master.gain.value = 0), resume: () => ND.audio.master && (ND.audio.master.gain.value = 1) });
        d.coins -= again; d.lastStake[m.id] = again; d.lastGame = m.id; ND.save.persist();
        this._leaving = false; ND.fadeTo(this, m.id, { stake: again });
      };
      const y = 560;
      if (canAgain) {
        ND.button(this, ND.W / 2 + 170, y, 320, 76, 'AGAIN \u00b7 ' + ND.fmt(again), C.green, playAgain, { size: 26, fill: 0.3 });
        ND.button(this, ND.W / 2 - 170, y, 280, 66, 'MENU', C.cyan, () => ND.fadeTo(this, 'menu'), { size: 24 });
        this.input.keyboard.once('keydown-SPACE', playAgain);
        this.input.keyboard.once('keydown-ENTER', playAgain);
      } else {
        ND.button(this, ND.W / 2, y, 340, 76, 'CONTINUE', C.green, () => ND.fadeTo(this, 'menu'), { size: 28, fill: 0.3 });
        this.input.keyboard.once('keydown-ENTER', () => ND.fadeTo(this, 'menu'));
      }
      // Rewarded ad to double a winning payout (Full Launch only, never shown when ads are off).
      if (ND.ADS_ENABLED && net > 0 && !r.house) {
        const dbl = ND.button(this, ND.W / 2, 650, 380, 54, 'WATCH AD: DOUBLE WIN', C.pink, async () => {
          dbl.setEnabled(false);
          const ok = await CG.rewardedAd({ pause: () => ND.audio.master && (ND.audio.master.gain.value = 0), resume: () => ND.audio.master && (ND.audio.master.gain.value = 1) });
          if (ok) { ND.save.add(payout); this.wallet.refresh(); ND.sfx('coinBig'); dbl.destroy(); } else dbl.setLabel('NO AD AVAILABLE');
        }, { size: 18 });
      }
    }
    update(_t, ms) { this.bg.update(ND.dt(ms)); }
  }

  ND.hubScenes = [Boot, Menu, Result];
})();
