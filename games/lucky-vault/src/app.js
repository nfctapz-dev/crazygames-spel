// App shell: boot, top bar, lobby and switching between games.
(function () {
  const { el, $ } = LV;
  const view = $('#view');
  let current = null; // { game, inst, root }

  // ---------------------------------------------------------------- top bar
  function initTopbar() {
    $('#btnHome').innerHTML = LV.icons.back;
    $('#balIco').innerHTML = LV.icons.chip;
    $('#btnRefill').innerHTML = LV.icons.plus;
    $('#btnStats').innerHTML = LV.icons.stats;
    const snd = $('#btnSound');
    const drawSnd = () => { snd.innerHTML = LV.setting('sound') ? LV.icons.soundOn : LV.icons.soundOff; };
    drawSnd();
    snd.onclick = () => { LV.setting('sound', !LV.setting('sound')); LV.audio.apply(); drawSnd(); LV.sfx.click(); };
    $('#btnHome').onclick = () => goLobby();
    $('#logo').onclick = () => goLobby();
    $('#btnStats').onclick = showStats;
    $('#btnRefill').onclick = () => {
      if (LV.refill()) { LV.toast('+' + LV.fmt(LV.REFILL) + ' free chips added', 'good'); LV.celebrate($('#balancePill'), 2); }
      else if (Object.keys(LV.state().active).length) LV.toast('Finish your open rounds first', 'info');
      else LV.toast('Free refill unlocks when your balance is below ' + LV.fmt(LV.REFILL_BELOW), 'info', 2800);
    };
    LV.on('balance', drawBalance);
    drawBalance();
  }

  let shown = null, anim = 0;
  function drawBalance(ev) {
    const target = LV.shownBalance();
    const b = $('#balance');
    $('#btnRefill').classList.toggle('off', !LV.canRefill());
    if (shown === null || !ev || (ev && ev.bet) || target < shown) {
      $('#balancePill').classList.toggle('down', !!(ev && ev.bet));
      setTimeout(() => $('#balancePill').classList.remove('down'), 300);
      cancelAnimationFrame(anim); shown = target; b.textContent = LV.fmt(target); return;
    }
    // count up wins
    const from = shown, t0 = performance.now(), dur = 600;
    cancelAnimationFrame(anim);
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      shown = Math.round(from + (target - from) * e); b.textContent = LV.fmt(shown);
      if (k < 1) anim = requestAnimationFrame(step); else shown = target;
    };
    anim = requestAnimationFrame(step);
  }

  function showStats() {
    LV.sfx.click();
    const s = LV.state().stats;
    const rtp = s.wagered ? (s.paid / s.wagered * 100).toFixed(2) + '%' : '-';
    const body = el('div', null,
      el('p', { text: 'Your Lucky Vault record on this device.' }),
      el('div', { class: 'stat-grid' },
        ...[['Balance', LV.fmt(LV.shownBalance())], ['Bets placed', s.bets.toLocaleString('en-US')], ['Total wagered', LV.fmt(s.wagered)], ['Total returned', LV.fmt(s.paid)],
          ['Your return', rtp], ['Biggest profit', LV.fmt(s.bestWin)], ['Best multiplier', s.bestMult ? LV.fmtMult(s.bestMult) : '-'], ['Free refills', String(LV.state().refills)]]
          .map(([k, v]) => el('div', null, el('b', { text: v }), el('span', { text: k })))),
      el('h3', { text: 'Recent bets' }),
      recentTable());
    LV.modal('Stats', body, { actions: (close) => [
      el('button', { class: 'btn danger', text: 'Reset progress', onclick: () => {
        if (Object.keys(LV.state().active).length) { LV.toast('Finish your open rounds first'); return; }
        close(); setTimeout(() => LV.modal('Reset progress?', '<p>This sets your balance back to ' + LV.fmt(LV.START) + ' chips and clears your stats and history.</p>', { actions: (c2) => [
          el('button', { class: 'btn', text: 'Cancel', onclick: c2 }),
          el('button', { class: 'btn danger', text: 'Reset', onclick: () => { LV.reset(); c2(); LV.toast('Progress reset', 'good'); if (!current) goLobby(true); } })] }), 260);
      } }),
      el('button', { class: 'btn primary', text: 'Close', onclick: close })] });
  }
  function recentTable() {
    const h = LV.state().history.slice(0, 15);
    if (!h.length) return el('p', { class: 'note', text: 'No bets yet.' });
    const name = (id) => (LV.games.find((g) => g.id === id) || { name: id }).name;
    return el('table', null, el('tr', null, el('th', { text: 'Game' }), el('th', { text: 'Bet' }), el('th', { text: 'Multi' }), el('th', { text: 'Payout' })),
      ...h.map((r) => el('tr', null, el('td', { text: name(r.g) }), el('td', { text: LV.fmt(r.b) }), el('td', { text: r.p ? LV.fmtMult(r.m) : '0.00x' }),
        el('td', { text: (r.p >= r.b ? '+' : '-') + LV.fmt(Math.abs(r.p - r.b)), style: { color: r.p > r.b ? 'var(--green)' : r.p === r.b ? 'var(--gold)' : '#ff8a99' } }))));
  }

  // ---------------------------------------------------------------- lobby
  function lobby() {
    const s = LV.state().stats;
    const active = LV.state().active;
    const root = el('div', { class: 'lobby scroll' },
      el('div', { class: 'lobby-inner' },
        el('section', { class: 'hero' },
          el('h1', { html: 'Welcome to <span>Lucky Vault</span>' }),
          el('p', { text: 'Ten casino-style games with live multipliers, instant cash out, Blackjack and Roulette. Play free with virtual chips.' }),
          el('div', { class: 'hero-stats' },
            el('div', { class: 'hstat' }, el('b', { text: LV.fmt(LV.shownBalance()) }), el('span', { text: 'Chips' })),
            el('div', { class: 'hstat' }, el('b', { text: s.bestMult ? LV.fmtMult(s.bestMult) : '-' }), el('span', { text: 'Best multi' })),
            el('div', { class: 'hstat' }, el('b', { text: '70%' }), el('span', { text: 'Max bet of wallet' }))),
          el('div', { class: 'hero-chips' }, el('i'), el('i'), el('i'))),
        el('div', { class: 'section-title' }, el('span', { text: 'Games' })),
        el('div', { class: 'grid' }, LV.games.map((g) => el('button', { class: 'card', style: { '--accent': g.color }, onclick: () => { LV.audio.unlock(); LV.sfx.click(); openGame(g); } },
          active[g.id] ? el('span', { class: 'card-live', text: 'ROUND OPEN' }) : null,
          el('div', { class: 'card-art', html: g.icon }),
          el('div', { class: 'card-body' },
            el('div', { class: 'card-name', text: g.name }),
            el('div', { class: 'card-tag', text: g.tag }),
            el('div', { class: 'card-meta' }, g.cashout ? el('span', { class: 'badge cash', text: 'Cash out' }) : el('span', { class: 'badge', text: g.table ? 'Table game' : 'Instant' }), el('span', { class: 'badge max', text: 'Up to ' + g.max }))))
        )),
        el('div', { class: 'lobby-foot' }, el('span', { class: 'age', text: 'FREE' }),
          el('div', { html: '<b>Virtual chips only.</b> No real money can be bet, won, bought or withdrawn. Every result is random. The arcade games have a 1% house edge (99% return), Blackjack about 0.6% with perfect play and Roulette 2.7%. One round can stake at most 70% of your chips. Tap <b>Rules</b> inside a game to see its odds.' }))));
    return root;
  }

  function swap(node) {
    [...view.children].forEach((old) => { old.classList.add('view-leave'); old.style.pointerEvents = 'none'; setTimeout(() => old.remove(), 180); });
    node.classList.add('view-enter');
    view.append(node);
    setTimeout(() => node.classList.remove('view-enter'), 400);
  }

  function goLobby(force) {
    if (current) {
      if (!force && current.inst.canLeave && !current.inst.canLeave()) { LV.sfx.error(); LV.toast(current.inst.leaveMsg || 'Finish or cash out this round first', 'bad'); return; }
      current.inst.destroy && current.inst.destroy();
      current.head && current.head.destroy && current.head.destroy();
      current = null;
    } else if (!force) return;
    LV.revealAll();
    CG.gameplayStop();
    $('#btnHome').hidden = true;
    LV.games.forEach((g) => g.recover && g.recover());
    swap(lobby());
  }

  function openGame(g) {
    const root = el('section', { class: 'game-view', 'data-game': g.id });
    const stage = el('div', { class: 'stage', style: { '--stage-glow': g.glow || '#1b2c5c55' } });
    const recent = LV.recentStrip(g.id);
    const head = el('div', { class: 'stage-head' },
      el('div', { class: 'stage-title', html: g.icon + '<span>' + g.name + '</span>' }),
      el('button', { class: 'rules-btn', html: LV.icons.info + ' Rules', onclick: () => { LV.sfx.click(); LV.modal(g.name + ' rules', g.rules() + LV.rulesFooter); } }),
      recent);
    const body = el('div', { class: 'stage-body' });
    stage.append(head, body);
    root.append(stage);
    $('#btnHome').hidden = false;
    swap(root);
    const inst = g.mount({ root, stage, body }) || {};
    current = { game: g, inst, root, head: recent };
    CG.gameplayStart();
  }

  LV.goLobby = goLobby;
  LV.openGame = (id) => { const g = LV.games.find((x) => x.id === id); if (g) { if (current) goLobby(true); openGame(g); } };

  // Another tab changed the save: rebuild the screen from the new data.
  LV.on('sync', () => { if (current) { const g = current.game; goLobby(true); openGame(g); } else goLobby(true); });

  // ---------------------------------------------------------------- boot
  (async function boot() {
    CG.loadingStart();
    await CG.init();
    try { await Promise.race([Promise.all(['900 20px Orbitron', '700 20px Orbitron', '700 20px Rajdhani', '500 20px Rajdhani'].map((f) => document.fonts.load(f))), LV.wait(2000)]); } catch (e) { /* optional */ }
    LV.load();
    LV.audio.platformMuted = CG.platformMuted;
    CG.onMuteChange((m) => { LV.audio.platformMuted = m; LV.audio.apply(); });
    LV.fx.init();
    initTopbar();
    // Rounds that cannot resume (e.g. a Multiplier flight interrupted by a reload) settle now.
    LV.games.forEach((g) => g.recover && g.recover());
    goLobby(true);
    window.addEventListener('pointerdown', () => LV.audio.unlock(), { once: true });
    CG.loadingStop();
  })();
})();
