// Start-up, the main loop, controls and the flow between menu, run and results.
(function () {
  const AX = window.AX, D = AX.D, G = AX.G, R = AX.Render, UI = AX.UI, Save = AX.save, CG = window.CG, A = AX.Audio, clamp = AX.clamp;
  const M = (AX.Main = { mode: 'boot', paused: false, started: false });
  let lastRes = null, canvas, last = 0, waitT = 0, hidden = false, confirmAt = 0, firstRun = false, moved = 0, dashUsed = false, dashHint = 0, pearlTip = false, clickTip = false, perfT = 0, perfN = 0, perfBad = 0;
  const keys = new Set(), mouse = { down: false, x: 0, y: 0 }, joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, pad = { a: false, start: false };
  const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

  // ---------------------------------------------------------------- controls
  function readInput() {
    let x = 0, y = 0, any = false;
    for (const k of keys) { const m = MOVE[k]; if (m) { x += m[0]; y += m[1]; any = true; } }
    if (any) { const l = Math.hypot(x, y); if (l > 0) { x /= l; y /= l; } }
    else if (joy.id != null) { x = joy.x; y = joy.y; }
    else if (mouse.down) {
      const dx = mouse.x - window.innerWidth / 2, dy = mouse.y - window.innerHeight / 2, d = Math.hypot(dx, dy);
      if (d > 12) { const k = Math.min(1, (d - 12) / 36) / d; x = dx * k; y = dy * k; }
    }
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i]; if (!gp || !gp.connected) continue;
      const gx = gp.axes[0] || 0, gy = gp.axes[1] || 0, d = Math.hypot(gx, gy);
      if (!any && joy.id == null && !mouse.down && d > 0.25) { x = gx / Math.max(1, d); y = gy / Math.max(1, d); }
      const a = !!(gp.buttons[0] && gp.buttons[0].pressed) || !!(gp.buttons[5] && gp.buttons[5].pressed), st = !!(gp.buttons[9] && gp.buttons[9].pressed);
      if (a && !pad.a) { A.unlock(); if (M.mode === 'run' && G.state === 'play') AX.input.dash = true; else confirm(); }
      if (st && !pad.start) togglePause();
      pad.a = a; pad.start = st; break;
    }
    AX.input.x = x; AX.input.y = y;
  }
  function endJoy() { joy.id = null; joy.x = joy.y = 0; UI.joy(false); }
  function togglePause() { if (M.mode !== 'run') return; if (M.paused) M.resume(); else M.pause(); }
  // Enter / Space / gamepad A on a screen with one obvious button.
  function confirm() {
    if (performance.now() < confirmAt) return;
    const b = document.querySelector('#chest:not(.hidden) .btn.green:not(.hidden), #pause:not(.hidden) .btn.green, #result:not(.hidden) .btn.green, #result:not(.hidden) .btn.pink');
    if (b) { b.click(); return; }
    if (!document.querySelector('#chest:not(.hidden)') && M.mode === 'menu' && !UI.panel) { const p = document.querySelector('#menu .play'); if (p) p.click(); }
    else if (document.querySelector('#chest:not(.hidden)')) UI.act('chestskip');
  }
  function bind() {
    window.addEventListener('keydown', (e) => {
      const c = e.code;
      // the game sits in a frame on someone else's page: its keys must never scroll that page
      if ((MOVE[c] || c === 'Space') && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      if (e.repeat) return;
      A.unlock(); UI.learnKey(e);
      if (MOVE[c]) keys.add(c);
      if (c === 'Space') { if (M.mode === 'run' && G.state === 'play' && !M.paused) AX.input.dash = true; else confirm(); }
      else if (c === 'Enter' || c === 'NumpadEnter') confirm();
      else if (c === 'KeyP' || c === 'Escape') { if (UI.panel) UI.openPanel(null); else togglePause(); }
      else if (/^(Digit|Numpad)[1-3]$/.test(c)) { if (G.state === 'levelup' && M.mode === 'run') UI.pickCard(+c.slice(-1) - 1); }
      else if (c === 'KeyR') { if (G.state === 'levelup' && M.mode === 'run') UI.act('reroll'); }
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    window.addEventListener('blur', () => { keys.clear(); mouse.down = false; endJoy(); if (M.mode === 'run' && M.started && !M.paused && G.state === 'play') M.pause(true); });
    document.addEventListener('visibilitychange', () => {
      hidden = document.hidden;
      if (hidden) { if (M.mode === 'run' && M.started && !M.paused && G.state === 'play') M.pause(true); A.suspend(); } else { A.resume(); last = performance.now(); }
    });
    canvas.addEventListener('pointerdown', (e) => {
      A.unlock();
      if (e.pointerType === 'touch') { if (joy.id == null) { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; UI.joy(true, joy.ox, joy.oy, 0, 0); } }
      else if (e.button === 0) { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; }
      else if (e.button === 2) { if (M.mode === 'run' && G.state === 'play') AX.input.dash = true; }
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (e.pointerId !== joy.id) return;
        const rad = 11 * UI.u; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, d = Math.hypot(dx, dy);
        if (d > rad) { joy.ox += dx * (1 - rad / d); joy.oy += dy * (1 - rad / d); dx *= rad / d; dy *= rad / d; d = rad; } // the stick follows a thumb that drifts
        const k = d / rad;
        if (k < 0.14) joy.x = joy.y = 0; else { const m = Math.min(1, (k - 0.14) / 0.6); joy.x = (dx / d) * m; joy.y = (dy / d) * m; }
        UI.joy(true, joy.ox, joy.oy, dx, dy);
      } else { mouse.x = e.clientX; mouse.y = e.clientY; }
    });
    const up = (e) => { if (e.pointerId === joy.id) endJoy(); if (e.pointerType !== 'touch' && e.button === 0) mouse.down = false; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    // A press inside the game gives its frame the keyboard. The canvas cancels the press's default action
    // (no text selection, no drag), which would otherwise also cancel the focus change.
    document.addEventListener('pointerdown', () => { try { if (!document.hasFocus()) window.focus(); } catch (err) { /* not allowed here */ } }, true);
    document.addEventListener('wheel', (e) => { if (!(e.target.closest && e.target.closest('.scroll'))) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerdown', (e) => { A.unlock(); const d = e.target.closest && e.target.closest('[data-dash]'); if (d && M.mode === 'run' && G.state === 'play') { AX.input.dash = true; e.preventDefault(); } }, true);
    document.addEventListener('dragstart', (e) => e.preventDefault());
    // For a browser's sound rules a finger only counts once it lifts, so the sound is woken then too.
    for (const type of ['pointerup', 'touchend', 'click']) document.addEventListener(type, () => A.unlock(), true);
  }

  // ---------------------------------------------------------------- flow
  // On a desktop the keys only reach the game once its frame has focus: until then the tip asks for a click.
  const needsClick = () => !UI.touch && !document.hasFocus();
  const moveHint = () => (UI.touch ? 'Drag anywhere to swim' : 'Swim with ' + UI.cap('KeyW', 'KeyA', 'KeyS', 'KeyD') + ' or the arrow keys, or hold the mouse button');
  M.play = function () {
    const S = AX.S(), st = D.stage(S.stage);
    UI.openPanel(null); UI.showMenu(false); UI.hideResults(); UI.showPause(false);
    R.clear(); R.setStage(st);
    AX.Game.start({ stage: st.id, char: S.char });
    R.warm();
    M.mode = 'run'; M.paused = false; M.started = false; waitT = 0; firstRun = S.plays === 0; moved = 0; dashUsed = !firstRun; dashHint = 0; pearlTip = false;
    AX.input.x = AX.input.y = 0; AX.input.dash = false; keys.clear(); mouse.down = false;
    clickTip = needsClick();
    UI.showHud(true); UI.hint(clickTip ? 'Click to play' : moveHint());
    A.music(st.id);
    last = performance.now();
  };
  function begin() {
    M.started = true; CG.gameplayStart();
    if (!firstRun) UI.hint(null); else if (clickTip) UI.hint(moveHint());
    clickTip = false;
  }
  // auto: the window lost focus. The platform tracks focus itself, so only a pause the player
  // asked for is reported as a gameplay stop.
  M.pause = function (auto) {
    if (M.mode !== 'run' || M.paused || !M.started || G.state !== 'play') return;
    M.paused = true; if (auto !== true) CG.gameplayStop(); UI.showPause(true); A.duck(true); confirmAt = performance.now() + 300;
  };
  M.resume = function () {
    if (!M.paused) return;
    M.paused = false; UI.showPause(false); A.duck(false); CG.gameplayStart(); last = performance.now(); keys.clear();
  };
  M.giveUp = function () { if (M.mode !== 'run') return; M.paused = false; UI.showPause(false); A.duck(false); G.state = 'dead'; finish(AX.Game.result()); };
  M.endless = function () { if (G.state !== 'victory') return; UI.hideResults(); AX.Game.continueEndless(); CG.gameplayStart(); A.music(G.stage.id); last = performance.now(); };
  M.finish = function () { if (G.state === 'victory') finish(AX.Game.result()); };
  M.toMenu = function () {
    UI.openPanel(null); UI.hideResults(); UI.showHud(false); UI.showPause(false);
    M.mode = 'menu'; M.paused = false; G.p = null; G.state = 'idle';
    R.clear(); UI.showMenu(true); A.music('menu'); A.duck(false);
  };
  // The run is over: bank the coins, update quests and show the result screen.
  function finish(res) {
    if (M.mode !== 'run') return;
    M.mode = 'over'; CG.gameplayStop();
    const S = AX.S(), before = { best: S.bestTime[res.stage] || 0, quests: D.quests.filter((q) => Save.questState(q).done).map((q) => q.id), locked: D.stages.filter((s) => !Save.stageUnlocked(s)).map((s) => s.id), plays: S.plays };
    Save.applyRun(res); S.tutorial = true; Save.commit();
    const info = { newBest: before.plays > 0 && res.time > before.best, quests: D.quests.filter((q) => Save.questState(q).done && !before.quests.includes(q.id)).map((q) => q.name), unlocked: D.stages.find((s) => before.locked.includes(s.id) && Save.stageUnlocked(s)) || null };
    lastRes = res;
    const done = () => { UI.showHud(false); UI.showResults(res, info); A.music('menu'); A.duck(false); confirmAt = performance.now() + 900; };
    // a natural break: the run is over and nothing can be clicked until the ad request has answered
    CG.midgameAd({ pause: () => A.adMute(true), resume: () => A.adMute(false) }).then(done);
  }
  // Optional rewarded ad on the result screen: doubles the coins of the run that just ended.
  M.doubleCoins = function () {
    const res = lastRes;
    if (!res || res.doubled || UI.adBusy || M.mode !== 'over') return;
    UI.adBusy = true;
    CG.rewardedAd({ pause: () => A.adMute(true), resume: () => A.adMute(false) }).then((ok) => {
      UI.adBusy = false;
      if (ok && !res.doubled) { res.doubled = true; const S = AX.S(); S.coins += res.coins; S.stats.coins_total += res.coins; Save.commit(); }
      UI.doubleDone(ok, res);
    });
  };
  AX.on('dying', () => { CG.gameplayStop(); A.music(null); UI.hint(null); });
  AX.on('dead', (res) => finish(res));
  AX.on('victory', (res) => { CG.gameplayStop(); CG.happytime(); UI.showVictory(res); confirmAt = performance.now() + 900; A.music('menu'); });
  AX.on('bossSpawn', () => A.music('boss'));
  AX.on('bossDie', (e) => { if (!e.final) { CG.happytime(); A.music(G.stage.id); } else A.music(null); });
  AX.on('levelup', () => { keys.clear(); mouse.down = false; endJoy(); confirmAt = performance.now() + 400; });
  AX.on('chest', () => { keys.clear(); mouse.down = false; endJoy(); confirmAt = performance.now() + 500; });
  AX.on('resume', () => { last = performance.now(); });

  // First-run tips: how to swim, what the pearls are for, then how to dash.
  function tutorial(dt) {
    const p = G.p;
    if (p.dashT > 0) dashUsed = true;
    if (!firstRun) return;
    if (p.moving) moved += dt;
    if (moved > 1.6 && dashHint === 0) { dashHint = 1; pearlTip = p.level < 2; UI.hint(pearlTip ? 'Collect pearls <i class="pearl"></i> to level up' : null); }
    if (pearlTip && (p.level > 1 || G.t > 24)) { pearlTip = false; UI.hint(null); }
    if (dashHint === 1 && !pearlTip && G.t > 16 && !dashUsed && G.state === 'play') { UI.hint(UI.touch ? 'Tap the blue button to dash through enemies' : 'Press <kbd>Space</kbd> to dash through enemies'); dashHint = 2; }
    if (dashHint === 2 && (dashUsed || G.t > 40)) { UI.hint(null); dashHint = 3; }
  }
  // Drop detail if the device cannot keep up.
  function perf(dt) {
    if (M.mode !== 'run' || M.paused || !M.started) return;
    perfT += dt; perfN++;
    if (perfN < 90) return;
    const avg = perfT / perfN; perfT = 0; perfN = 0;
    perfBad = avg > 0.027 ? perfBad + 1 : 0;
    if (perfBad >= 2) { perfBad = 0; if (R.quality > 0) R.quality--; else if (R.q > 0.6) { R.q = Math.max(0.6, R.q - 0.2); R.resize(); } }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0.001, 0.1); last = now;
    if (hidden) return;
    if (M.mode === 'run') {
      readInput();
      if (!M.started) {
        if (clickTip && !needsClick()) { clickTip = false; UI.hint(moveHint()); }
        if (!clickTip) waitT += dt;   // the run does not start on its own while the keys cannot reach it
        if (Math.hypot(AX.input.x, AX.input.y) > 0.2 || AX.input.dash || waitT > 4) begin();
        AX.input.dash = false;
      }
      if (M.started && !M.paused) {
        let sdt = dt; if (R.slowT > 0) { R.slowT -= dt; sdt *= 0.3; }
        const n = Math.max(1, Math.ceil(sdt / 0.034));
        for (let i = 0; i < n; i++) AX.Game.step(sdt / n);
        if (G.p) tutorial(dt);
      }
    } else readInput();
    R.frame(dt, M.mode === 'menu' || M.mode === 'boot');
    UI.frame(dt);
    perf(dt);
  }

  async function boot() {
    canvas = document.getElementById('game');
    await CG.init();
    CG.loadingStart();
    try { await Promise.all(['20px "Lilita One"', '500 20px "Fredoka"', '600 20px "Fredoka"', '700 20px "Fredoka"'].map((f) => document.fonts.load(f))); } catch (e) { /* fall back to system fonts */ }
    Save.load();
    A.init();
    R.init(canvas);
    R.setStage(D.stage(AX.S().stage));
    UI.init();
    bind();
    const hello = (u) => UI.setUser(u && u.username ? u.username : '');
    CG.getUser().then(hello); CG.onAuth(hello);
    CG.onLateReady(() => { Save.adopt(); A.apply(); CG.getUser().then(hello); CG.onAuth(hello); if (M.mode === 'menu') UI.showMenu(true); });
    CG.loadingStop();
    const b = document.getElementById('boot'); b.classList.add('out'); setTimeout(() => b.remove(), 450);
    last = performance.now(); requestAnimationFrame(frame);
    if (AX.S().plays === 0) M.play(); else M.toMenu();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
