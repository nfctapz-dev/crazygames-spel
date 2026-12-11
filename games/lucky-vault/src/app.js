// App: boot, menu, HUD and the panels between vaults.
(function () {
  const { $, el, fmt } = LV;
  const V = LV.Vault;
  let S, level = 1, playing = false, panelOpen = null;

  const ICON = {
    pause: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
  };

  // ---------------------------------------------------------------- HUD
  function hudCoins(pulse) {
    const st = V.state();
    $('#hudCoins').textContent = fmt(S.coins + (playing && st ? st.coins : 0));
    if (pulse) { const p = $('.coin-pill'); p.classList.remove('pulse'); void p.offsetWidth; p.classList.add('pulse'); }
  }
  function hudFuses(blown) {
    const st = V.state(), box = $('#fuses');
    box.hidden = V.cfg.rush;
    box.innerHTML = '';
    for (let i = 0; i < 3; i++) box.append(el('i', { class: 'fuse' + (i >= st.fuses ? ' off' : '') + (blown && i === st.fuses ? ' blow' : '') }));
  }
  function hint(html, ms) {
    const h = $('#hint');
    clearTimeout(hint.t);
    if (!html) { h.hidden = true; return; }
    h.innerHTML = html; h.hidden = false; h.style.animation = 'none'; void h.offsetWidth; h.style.animation = '';
    if (ms) hint.t = setTimeout(() => { h.hidden = true; }, ms);
  }
  function soundIcon() { $('#btnSound').innerHTML = S.sound ? ICON.soundOn : ICON.soundOff; }

  // ---------------------------------------------------------------- flow
  function showMenu() {
    playing = false; CG.gameplayStop(); closePanel();
    V.paused = false; V.idle();
    $('#hud').hidden = true; hint(null);
    $('#menu').hidden = false;
    const L = S.unlocked;
    $('#playLabel').textContent = S.plays ? 'CONTINUE' : 'PLAY';
    $('#playSub').textContent = (V.config(L).rush ? 'Gold Rush ' : 'Vault ') + L;
    $('#menuCoins').textContent = fmt(S.coins); $('#menuStars').textContent = LV.starsTotal(); $('#menuGems').textContent = fmt(S.gems);
    setTimeout(() => $('#btnPlay').focus({ preventScroll: true }), 50);
  }

  function startLevel(L) {
    level = L; closePanel(); $('#menu').hidden = true;
    V.paused = false; LV.audio.paused = false; LV.audio.apply();
    V.load(L); playing = true;
    $('#hud').hidden = false;
    $('#hudLevel').textContent = L;
    $('#hudKind').textContent = V.cfg.rush ? 'GOLD RUSH' : 'VAULT';
    $('.hud-title').classList.toggle('rush', V.cfg.rush);
    hudFuses(); hudCoins();
    if (V.cfg.rush) hint('<b>Gold Rush!</b> Crack as many pins as you can in 15 seconds. Tap to start');
    else if (L === 1) hint('Tap or press <kbd>SPACE</kbd> when the pick is on the <b>gold pin</b>');
    else if (L === 2) hint('Grab a <b style="color:#2fd8ff">gem</b> the same way. Gems are optional, they never cost a fuse');
    else if (L === 4) hint('Two pins in a row: crack both before the pick turns', 4000);
    else if (L === 7) hint('Some pins slide. Watch the arrows', 4000);
    else hint('Tap to start', 1600);
  }

  V.on((type, d) => {
    if (type === 'start') { CG.gameplayStart(); if (level > 2 && !V.cfg.rush) hint(null); else if (V.cfg.rush) hint(null); }
    if (type === 'crack') { hudCoins(true); if (level <= 2) hint(null); }
    if (type === 'gem') { hudCoins(); if (level === 2) hint(null); }
    if (type === 'miss') { hudFuses(true); if (V.cfg.rush) return; if (level === 1 && d.fuses > 0) hint(d.why === 'pass' ? 'Too late! Tap <b>while</b> the pick touches the gold pin' : 'Too early! Wait until the pick is on the gold pin', 2600); }
    if (type === 'opening') { CG.gameplayStop(); hint(null); }
    if (type === 'win' || type === 'rushEnd') finish(d, true);
    if (type === 'fail') finish(d, false);
  });

  function finish(r, won) {
    playing = false; CG.gameplayStop();
    S.plays++;
    S.coins += r.coins; S.gems += r.gems;
    if (won) {
      S.stars[r.level] = Math.max(S.stars[r.level] || 0, r.stars);
      S.unlocked = Math.max(S.unlocked, r.level + 1);
      if (r.stars === 3) CG.happytime();
    }
    LV.save();
    hudCoins();
    won ? showWin(r) : showFail(r);
  }

  // ---------------------------------------------------------------- panels
  function openPanel(name, nodes, wide) {
    const card = $('#panelCard');
    card.className = 'card' + (wide ? ' wide' : ''); card.innerHTML = ''; card.append(...nodes);
    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    $('#panel').hidden = false; panelOpen = name;
    const prim = card.querySelector('.btn.gold, .btn.green'); if (prim) setTimeout(() => prim.focus({ preventScroll: true }), 30);
  }
  function closePanel() { $('#panel').hidden = true; panelOpen = null; }
  const btn = (cls, label, fn) => el('button', { class: 'btn ' + cls, text: label, onclick: () => { LV.sfx.click(); fn(); } });

  function starsRow(n) {
    const row = el('div', { class: 'stars' }, [0, 1, 2].map((i) => el('i', { class: i < n ? 'on' : '' })));
    for (let i = 0; i < n; i++) setTimeout(() => LV.sfx.star(i), 200 + i * 150);
    return row;
  }

  function showWin(r) {
    const next = r.level + 1, nextRush = V.config(next).rush;
    const title = r.rush ? 'GOLD RUSH!' : r.stars === 3 ? 'FLAWLESS!' : 'VAULT OPEN!';
    const sub = r.rush ? r.hits + ' pins cracked' + (r.stars < 3 ? '. Next star at ' + V.config(r.level).goals[r.stars] : '') : r.stars === 3 ? 'No fuse blown. Clean job.' : r.fuses + (r.fuses === 1 ? ' fuse' : ' fuses') + ' left. Open it with all 3 for three stars.';
    openPanel('win', [
      el('h2', { class: 'gold', text: title }),
      starsRow(r.stars),
      el('p', { text: sub }),
      el('div', { class: 'loot' },
        el('div', {}, 'Perfect hits', el('b', { text: r.perfects + '' })),
        el('div', {}, 'Gems', el('b', {}, el('span', { class: 'gem-ico' }), r.gems + '')),
        el('div', { class: 'total' }, 'Loot', el('b', {}, el('span', { class: 'coin-ico' }), '+' + fmt(r.coins)))),
      el('div', { class: 'actions' },
        btn('ghost', 'Menu', showMenu), btn('ghost', 'Replay', () => startLevel(r.level)),
        btn('gold', nextRush ? 'Gold Rush ' + next : 'Vault ' + next, () => startLevel(next))),
    ]);
  }

  function showFail(r) {
    openPanel('fail', [
      el('h2', { class: 'red', text: 'ALARM!' }),
      el('p', { text: 'All three fuses blew. ' + (r.coins ? 'You keep the ' + fmt(r.coins) + ' coins you grabbed.' : 'Try again, the vault resets.') }),
      el('div', { class: 'actions' }, btn('ghost', 'Menu', showMenu), btn('green', 'Try again', () => startLevel(r.level))),
    ]);
  }

  function pause() {
    if (!playing || V.paused || panelOpen) return;
    if (!['play', 'rush', 'ready'].includes(V.mode)) return;
    V.paused = true; LV.audio.paused = true; LV.audio.apply(); CG.gameplayStop();
    openPanel('pause', [
      el('h2', { text: 'PAUSED' }),
      el('ul', { class: 'how' },
        el('li', {}, el('i', { text: '1' }), el('span', { html: 'Tap, click or press <b>Space</b> when the pick is on a <b>gold pin</b>.' })),
        el('li', {}, el('i', { text: '2' }), el('span', { html: 'Tapping on empty track, or letting a pin slip past, blows a <b>fuse</b>.' })),
        el('li', {}, el('i', { text: '3' }), el('span', { html: 'Crack every pin to open the vault. Keep all 3 fuses for <b>3 stars</b>.' }))),
      el('div', { class: 'actions' }, btn('ghost', 'Menu', showMenu), btn('ghost', 'Restart', () => startLevel(level)), btn('green', 'Resume', resume)),
    ]);
  }
  function resume() {
    closePanel(); V.paused = false; LV.audio.paused = false; LV.audio.apply();
    if (V.mode === 'play' || V.mode === 'rush') CG.gameplayStart();
  }

  function showVaults() {
    const max = Math.max(30, Math.ceil((S.unlocked + 5) / 5) * 5);
    const grid = el('div', { class: 'grid scroll' });
    for (let L = 1; L <= max; L++) {
      const locked = L > S.unlocked, rush = V.config(L).rush, s = S.stars[L] || 0;
      grid.append(el('button', { class: 'lv' + (locked ? ' locked' : '') + (rush ? ' rush' : '') + (L === S.unlocked ? ' cur' : ''), 'aria-label': (rush ? 'Gold Rush ' : 'Vault ') + L, disabled: locked ? '' : null,
        onclick: () => { if (!locked) { LV.sfx.click(); startLevel(L); } } },
        el('span', { text: locked ? '🔒' : L + '' }), el('span', { class: 's' }, [0, 1, 2].map((i) => el('i', { class: i < s ? 'on' : '' })))));
    }
    openPanel('vaults', [el('h2', { text: 'VAULTS' }), el('p', { text: 'Every 5th vault is a Gold Rush bonus round.' }), grid, el('div', { class: 'actions' }, btn('ghost', 'Back', closePanel))], true);
    setTimeout(() => { const cur = grid.querySelector('.cur'); if (cur) cur.scrollIntoView({ block: 'center' }); }, 40);
  }

  function showSkins() {
    const list = el('div', { class: 'skins' });
    const draw = () => {
      list.innerHTML = '';
      LV.skins.forEach((sk) => {
        const owned = S.owned.includes(sk.id), on = S.skin === sk.id;
        const cv = el('canvas', { width: 192, height: 192 }); V.preview(cv, sk);
        const b = on ? el('button', { class: 'btn ghost', text: 'Equipped', disabled: '' })
          : owned ? el('button', { class: 'btn green', text: 'Equip', onclick: () => { S.skin = sk.id; LV.save(); LV.sfx.click(); draw(); } })
          : el('button', { class: 'btn gold', disabled: S.coins < sk.price ? '' : null, onclick: () => { if (S.coins < sk.price) return; S.coins -= sk.price; S.owned.push(sk.id); S.skin = sk.id; LV.save(); LV.sfx.buy(); $('#menuCoins').textContent = fmt(S.coins); coinsLine.lastChild.textContent = fmt(S.coins); draw(); } },
            el('span', { class: 'coin-ico' }), fmt(sk.price));
        list.append(el('div', { class: 'skin' + (on ? ' on' : '') }, cv, el('b', { text: sk.name }), b));
      });
    };
    const coinsLine = el('p', {}, 'Dials are looks only. Earn coins by opening vaults: ', el('b', { text: fmt(S.coins) }));
    draw();
    openPanel('skins', [el('h2', { text: 'DIALS' }), coinsLine, list, el('div', { class: 'actions' }, btn('ghost', 'Back', closePanel))], true);
  }

  // ---------------------------------------------------------------- input
  function onPointer(e) {
    if (e.button > 0) return;
    LV.audio.unlock();
    if (!playing || panelOpen || V.paused) return;
    if (e.target.closest('button, .screen')) return;
    e.preventDefault();
    V.tap();
  }
  function onKey(e) {
    if (e.repeat) return;
    const k = e.key;
    if (k === ' ' || k === 'Enter') {
      LV.audio.unlock();
      if (playing && !panelOpen && !V.paused) { e.preventDefault(); V.tap(); return; }
      // Space on a menu or panel presses the main button
      if (k === ' ' && document.activeElement && document.activeElement.tagName === 'BUTTON') return;
      const prim = !$('#panel').hidden ? $('#panelCard .btn.gold:not(:disabled), #panelCard .btn.green:not(:disabled)') : !$('#menu').hidden ? $('#btnPlay') : null;
      if (prim) { e.preventDefault(); prim.click(); }
    }
    if ((k === 'p' || k === 'P') && playing) { panelOpen === 'pause' ? resume() : pause(); }
  }

  // ---------------------------------------------------------------- boot
  async function boot() {
    await CG.init();
    CG.loadingStart();
    S = LV.load();
    LV.audio.platformMuted = CG.platformMuted;
    CG.onMuteChange((m) => { LV.audio.platformMuted = m; LV.audio.apply(); });
    try { await Promise.race([document.fonts.load('900 20px Orbitron'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* fonts optional */ }
    V.init($('#stage'));
    $('#btnPause').innerHTML = ICON.pause; soundIcon();
    $('#btnPause').addEventListener('click', () => { LV.sfx.click(); pause(); });
    $('#btnPlay').addEventListener('click', () => { LV.audio.unlock(); LV.sfx.click(); startLevel(S.unlocked); });
    $('#btnVaults').addEventListener('click', () => { LV.sfx.click(); showVaults(); });
    $('#btnSkins').addEventListener('click', () => { LV.sfx.click(); showSkins(); });
    $('#btnSound').addEventListener('click', () => { S.sound = !S.sound; LV.save(); LV.audio.apply(); soundIcon(); LV.sfx.click(); });
    $('#panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel' && (panelOpen === 'vaults' || panelOpen === 'skins')) closePanel(); });
    window.addEventListener('pointerdown', onPointer, { passive: false });
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    showMenu();
    CG.loadingStop();
  }
  LV.app = { startLevel, showMenu, pause };
  boot();
})();
