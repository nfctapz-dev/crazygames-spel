// Start-up, the once-a-second clock and the keyboard.
(function () {
  const MA = window.MA, U = MA.U, G = MA.Game, CG = window.CG;
  let started = false, lastTick = 0;

  function firstTouch() { MA.Audio.unlock(); if (!started) { started = true; CG.gameplayStart(); } }
  function tick() {
    const now = performance.now(), dt = lastTick ? Math.min(5, (now - lastTick) / 1000) : 1;
    lastTick = now;
    const out = G.tick(document.hidden ? 0 : dt);
    MA.UI.hints();
    if (out.hints && !document.hidden) { MA.UI.toast('💡 A free hint arrived'); U.flash(U.$('#btn-hint'), 'bump', 500); MA.sfx.gift(); }
    if (out.day) { MA.UI.wishes(true); MA.UI.toast('📅 A new daily wish is here'); }
  }
  function onKey(e) {
    if (e.key === 'Escape') { if (MA.UI.isOpen()) { if (!U.$('#modal').dataset.locked) MA.UI.close(); } else MA.Board.deselect(); return; }
    if (MA.UI.isOpen()) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { MA.Board.removeSelected(); e.preventDefault(); return; }
    // typing anywhere goes to the search box
    if (e.key.length === 1 && /[a-z]/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) MA.Panel.focusSearch();
  }

  async function boot() {
    await CG.init();
    CG.loadingStart();
    G.load();
    MA.Audio.init(); MA.FX.init(); MA.Board.init(); MA.Panel.init(); MA.UI.init();
    MA.Board.restore();
    try { if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* no font API */ }
    MA.Board.remeasure();
    CG.loadingStop();
    const splash = document.getElementById('boot');
    splash.classList.add('out'); setTimeout(() => splash.remove(), 450);
    MA.UI.coachStart();
    // the platform's cloud save can arrive after the start
    CG.onLateReady(() => { if (G.adopt()) { MA.Board.restore(); MA.UI.refresh(); MA.UI.coachStart(); } MA.Audio.apply(); });
    window.addEventListener('pointerdown', firstTouch, true);
    window.addEventListener('keydown', firstTouch, true);
    window.addEventListener('keydown', onKey);
    document.addEventListener('contextmenu', (e) => { if (!(e.target.closest && e.target.closest('input'))) e.preventDefault(); });
    document.addEventListener('dragstart', (e) => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { MA.Audio.suspend(); G.flush(); } else { MA.Audio.resume(); lastTick = 0; } });
    window.addEventListener('pagehide', () => G.flush());
    setInterval(tick, 1000);
    tick();
  }
  boot();
})();
