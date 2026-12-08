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
    $('#lvlPill').onclick = () => { LV.sfx.click(); goLobby(); setTimeout(() => { const q = document.querySelector('.prog'); q && q.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 250); };
    LV.on('quests', drawLevel); LV.on('mode', drawLevel); drawLevel();
    $('#btnRefill').onclick = () => { LV.sfx.click(); chipsModal(); };
    LV.on('balance', drawBalance);
    LV.on('balance', watchOut);
    drawBalance();
  }

  function drawLevel() {
    const P = LV.quests.state(), pill = $('#lvlPill');
    pill.hidden = !P; if (!P) return;
    pill.querySelector('b').textContent = P.lvl;
    pill.style.setProperty('--p', Math.round((P.xp / LV.quests.need(P.lvl)) * 100) + '%');
    pill.classList.toggle('dot', LV.quests.claimable() > 0);
  }

  // ---------------------------------------------------------------- levels and quests
  const QICON = { play: '▶', win: '★', mult: '✕', cash: '$', variety: '◆', streak: '⚡' };
  function progPanel() {
    const box = el('section', { class: 'prog' });
    const draw = () => {
      if (!box.isConnected && box.dataset.drawn) return LV.off('quests', draw);
      box.dataset.drawn = 1;
      const P = LV.quests.state(); if (!P) return;
      const need = LV.quests.need(P.lvl);
      box.innerHTML = '';
      box.append(el('div', { class: 'prog-level' },
        el('div', { class: 'lvl-badge', style: { '--p': Math.round((P.xp / need) * 100) + '%' } }, el('b', { text: P.lvl })),
        el('div', { class: 'lvl-txt' },
          el('span', { class: 'lvl-title', text: LV.quests.title(P.lvl) }),
          el('div', { class: 'xp-bar' }, el('i', { style: { width: (P.xp / need) * 100 + '%' } })),
          el('span', { class: 'xp-num', text: P.xp + ' / ' + need + ' XP · Level ' + (P.lvl + 1) + ' pays +' + LV.fmt(LV.quests.levelChips(P.lvl + 1)) }))));
      box.append(el('div', { class: 'prog-head' }, el('h2', { text: 'Daily quests' }), el('span', { class: 'board-time', text: 'New in ' + fmtWait(LV.msToNextDay()) })));
      const list = el('div', { class: 'quests' });
      P.quests.forEach((q, i) => list.append(el('div', { class: 'quest' + (q.done ? ' done' : '') + (q.claimed ? ' claimed' : '') },
        el('span', { class: 'q-ico', text: QICON[q.k] || '★' }),
        el('div', { class: 'q-txt' }, el('b', { text: LV.quests.text(q) }),
          el('div', { class: 'q-bar' }, el('i', { style: { width: (q.got / q.n) * 100 + '%' } })),
          el('span', { text: q.got + ' / ' + q.n + ' · +' + q.xp + ' XP, +' + LV.fmt(q.chips) + ' chips' })),
        q.claimed ? el('span', { class: 'q-ok', text: 'Claimed' })
          : q.done ? el('button', { class: 'btn primary', text: 'Claim', onclick: (e) => { LV.audio.unlock(); const r = LV.quests.claim(i); if (!r) return; LV.toast('+' + r.xp + ' XP and +' + LV.fmt(r.chips) + ' chips', 'good'); LV.celebrate(e.currentTarget, 3); draw(); } })
          : null)));
      box.append(list);
      box.append(el('p', { class: 'note', text: 'Every round gives 10 XP, a win gives 15. Bet size does not matter. Levels and quests are part of Classic mode.' }));
    };
    draw(); LV.on('quests', draw);
    return box;
  }

  // ---------------------------------------------------------------- free chips
  // One place for every free-chip source: refill when low, daily bonus and
  // (Full Launch only) an optional rewarded ad. Opens by itself when chips run low.
  const dayKeyNow = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const fmtWait = (ms) => { const h = Math.floor(ms / 3600000), m = Math.ceil((ms % 3600000) / 60000); return h ? h + 'h ' + m + 'm' : m + 'm'; };
  let closeChips = null;
  const short = (c) => { const v = c / 100; return v >= 1000 ? (v / 1000) + 'K' : String(v); };
  function chipsModal(reason) {
    if (closeChips) closeChips();
    const s = LV.state(), open = Object.keys(s.active).length > 0;
    const claim = (fn, amount, label) => async () => {
      const ok = await fn();
      if (!ok) { LV.sfx.error(); return; }
      LV.toast('+' + LV.fmt(amount) + ' ' + label, 'good'); LV.celebrate($('#balancePill'), 3);
      closeChips && closeChips(); if (!current) goLobby(true);
    };
    const row = (title, sub, btnLabel, enabled, onClick, note) => el('div', { class: 'fc-row' + (enabled ? ' ready' : '') },
      el('span', { class: 'fc-ico', html: LV.icons.gift }),
      el('div', { class: 'fc-txt' }, el('b', { text: title }), el('span', { text: sub })),
      enabled ? el('button', { class: 'btn primary', text: btnLabel, onclick: onClick }) : el('span', { class: 'fc-note', text: note }));
    const body = el('div', { class: 'fc' },
      reason === 'out' ? el('p', { class: 'fc-lead', html: 'You are down to <b>' + LV.fmt(LV.shownBalance()) + '</b> chips. ' + (s.stats.bets ? 'So far: ' + s.stats.bets + (s.stats.bets === 1 ? ' round' : ' rounds') + (s.stats.bestMult ? ', best multiplier <b>' + LV.fmtMult(s.stats.bestMult) + '</b>, biggest profit <b>' + LV.fmt(s.stats.bestWin) + '</b>' : '') + '.' : '') + ' Grab free chips below and keep playing.' }) : null,
      LV.mode() === 'compete' ? row('Daily re-buy', 'Reset your Compete wallet to ' + LV.fmt(LV.START) + ' once a day. Your best score is kept.', 'Re-buy', LV.canRebuy(), claim(LV.rebuy, LV.START, 'Compete wallet reset to ' + LV.fmt(LV.START)),
        open ? 'Finish open rounds first' : LV.competeInfo().rebuy === dayKeyNow() ? 'Used today' : 'Below ' + LV.fmt(LV.START)) : null,
      LV.mode() === 'compete' ? el('p', { class: 'note', text: 'Free refills and the daily bonus belong to Classic mode. Switch in the lobby.' }) : null,
      LV.mode() === 'compete' ? null : el('div', { class: 'fc-row ready fc-refill' },
        el('div', { class: 'fc-top' }, el('span', { class: 'fc-ico', html: LV.icons.gift }),
          el('div', { class: 'fc-txt' }, el('b', { text: 'Free chips' }), el('span', { text: 'Pick an amount from ' + LV.fmt(LV.REFILL) + ' to ' + LV.fmt(LV.REFILL_MAX) + ', as often as you like' }))),
        el('div', { class: 'fc-amounts' }, LV.REFILL_STEPS.map((a) => el('button', { class: 'btn primary', text: '+' + short(a), onclick: claim(() => LV.refill(a), a, 'free chips added') })))),
      LV.mode() === 'compete' ? null : row('Daily bonus', '+' + LV.fmt(LV.DAILY) + ' chips once a day', 'Claim', LV.dailyReady(), claim(LV.claimDaily, LV.DAILY, 'daily bonus added'), 'Next in ' + fmtWait(LV.msToNextDay())),
      LV.ADS_ENABLED ? row('Watch a short ad', '+' + LV.fmt(LV.AD_BONUS) + ' chips, optional', 'Watch', LV.canAdRefill(), claim(LV.adRefill, LV.AD_BONUS, 'chips added'), 'When you are low on chips') : null,
      el('p', { class: 'note', text: 'Chips are always free and have no cash value.' }));
    closeChips = LV.modal(reason === 'out' ? 'Running out of chips' : 'Free chips', body);
    const c = closeChips; closeChips = () => { c(); closeChips = null; };
  }
  LV.chipsModal = chipsModal;

  // Show the free-chips screen once each time the balance drops below the refill line.
  let outShown = false;
  function watchOut() {
    if (LV.shownBalance() >= LV.REFILL_BELOW) { outShown = false; return; }
    const can = () => LV.canRefill() || LV.canRebuy();
    if (outShown || LV.pendingHolds() || !can()) return;
    setTimeout(() => {
      if (outShown || LV.pendingHolds() || !can() || !$('#modal').hidden) return;
      outShown = true; chipsModal('out');
    }, 900);
  }

  let shown = null, anim = 0;
  function drawBalance(ev) {
    const target = LV.shownBalance();
    const b = $('#balance');
    const free = LV.canRefill() || LV.dailyReady() || LV.canRebuy();
    $('#btnRefill').classList.toggle('off', !free);
    $('#btnRefill').classList.toggle('dot', LV.dailyReady() || LV.canRebuy() || (LV.canRefill() && target < LV.REFILL_BELOW));
    $('#balancePill').classList.toggle('compete', LV.mode() === 'compete');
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
          ['Your return', rtp], ['Biggest profit', LV.fmt(s.bestWin)], ['Best multiplier', s.bestMult ? LV.fmtMult(s.bestMult) : '-'], ['Free chips received', LV.fmt(LV.state().bonus || 0)]]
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
  // ---------------------------------------------------------------- modes
  const TROPHY = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M7 4h10v4a5 5 0 01-10 0z" fill="currentColor"/><path d="M7 5H4v2a3 3 0 003 3M17 5h3v2a3 3 0 01-3 3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 13v4M8 20h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  function modeSwitch() {
    const m = LV.mode();
    const tile = (id, title, text, icon) => el('button', { class: 'mode-tile ' + id + (m === id ? ' on' : ''), onclick: () => {
      if (m === id) return;
      LV.audio.unlock();
      const r = LV.setMode(id);
      if (r.error) { LV.sfx.error(); LV.toast(r.error, 'bad'); return; }
      LV.sfx.bet(); LV.toast(id === 'compete' ? 'Compete mode: your weekly wallet is in play' : 'Classic mode: free chips are back', 'good');
      goLobby(true);
    } }, el('span', { class: 'mt-ico', html: icon }), el('span', { class: 'mt-txt' }, el('b', { text: title }), el('span', { text: text })), m === id ? el('span', { class: 'mt-on', text: 'Playing' }) : el('span', { class: 'mt-go', text: 'Switch' }));
    return el('div', { class: 'mode-switch' },
      tile('classic', 'Classic', 'Play freely. Add 1,000 free chips any time.', LV.icons.chip),
      tile('compete', 'Compete', 'Weekly race for the biggest wallet against other players.', TROPHY));
  }
  function boardPanel() {
    const box = el('section', { class: 'board' });
    const draw = () => {
      if (!box.isConnected && box.dataset.drawn) return LV.off('board', draw);
      box.dataset.drawn = 1;
      const c = LV.competeInfo() || { best: LV.START, balance: LV.START };
      const B = LV.board;
      box.innerHTML = '';
      box.append(el('div', { class: 'board-head' }, el('h2', { html: TROPHY + ' This week' }), el('span', { class: 'board-time', text: 'Ends in ' + fmtWait(LV.msToSeasonEnd()) })));
      box.append(el('div', { class: 'board-me' },
        el('div', null, el('b', { text: LV.fmt(c.balance) }), el('span', { text: 'Wallet now' })),
        el('div', null, el('b', { text: LV.fmt(c.best) }), el('span', { text: 'Your score (best this week)' }))));
      if (B.source === 'shared') {
        const rows = B.ranked();
        if (B.status === 'loading' && !rows.length) box.append(el('p', { class: 'note', text: 'Loading the leaderboard…' }));
        else if (B.status === 'error' || B.status === 'slow') box.append(el('p', { class: 'note', text: 'The leaderboard can\'t be reached right now. Your score is kept and sent when it can.' }));
        else if (!rows.length) box.append(el('p', { class: 'note', text: 'No scores yet this week. Play a round to get on the board.' }));
        const list = el('ol', { class: 'board-list' });
        rows.slice(0, 20).forEach((r, i) => list.append(el('li', { class: r.id === B.me ? 'me' : '' }, el('span', { class: 'bl-rank', text: i + 1 }), el('span', { class: 'bl-name', text: B.name(r.id) }), el('span', { class: 'bl-score', text: r.best.toLocaleString('en-US') }))));
        const myIdx = rows.findIndex((r) => r.id === B.me);
        if (myIdx >= 20) list.append(el('li', { class: 'me' }, el('span', { class: 'bl-rank', text: myIdx + 1 }), el('span', { class: 'bl-name', text: 'You' }), el('span', { class: 'bl-score', text: rows[myIdx].best.toLocaleString('en-US') })));
        if (rows.length) box.append(list);
        if (!B.canWrite) box.append(el('p', { class: 'note', text: 'Your score could not be posted. Ask the owner of this link for edit access to join the board.' }));
      } else if (B.source === 'crazygames') {
        box.append(el('p', { class: 'note', text: 'Your best wallet is sent to the CrazyGames weekly leaderboard. See your rank on the game page.' }));
      } else {
        box.append(el('p', { class: 'note', text: 'The shared leaderboard is not connected here. Your weekly score is still tracked.' }));
      }
      box.append(el('p', { class: 'board-rules', text: 'Everyone starts the week with ' + LV.fmt(LV.START) + ' chips. No refills or daily bonus in Compete. If you run low you get one re-buy to ' + LV.fmt(LV.START) + ' per day. Your score is the biggest wallet you reach before Monday 09:00 UTC.' }));
    };
    draw(); LV.on('board', draw); LV.on('balance', draw);
    return box;
  }

  function lobby() {
    const s = LV.state().stats;
    const active = LV.state().active;
    const compete = LV.mode() === 'compete';
    const root = el('div', { class: 'lobby scroll' + (compete ? ' compete' : '') },
      el('div', { class: 'lobby-inner' },
        modeSwitch(),
        compete ? boardPanel() : null,
        compete ? null : el('section', { class: 'hero' },
          el('h1', { html: 'Welcome to <span>Lucky Vault</span>' }),
          el('p', { text: 'Ten casino-style games with live multipliers, instant cash out, Blackjack and Roulette. Play free with virtual chips.' }),
          el('div', { class: 'hero-stats' },
            el('div', { class: 'hstat' }, el('b', { text: LV.fmt(LV.shownBalance()) }), el('span', { text: 'Chips' })),
            el('div', { class: 'hstat' }, el('b', { text: s.bestMult ? LV.fmtMult(s.bestMult) : '-' }), el('span', { text: 'Best multi' })),
            el('div', { class: 'hstat' }, el('b', { text: 'No limit' }), el('span', { text: 'Max bet' })),
            LV.dailyReady()
              ? el('button', { class: 'daily-btn ready', html: LV.icons.gift + '<span><b>Daily bonus</b>Claim +' + LV.fmt(LV.DAILY) + '</span>', onclick: () => { LV.audio.unlock(); chipsModal(); } })
              : el('div', { class: 'daily-btn', html: LV.icons.gift + '<span><b>Daily bonus claimed</b>Next in ' + fmtWait(LV.msToNextDay()) + '</span>' })),
          el('div', { class: 'hero-chips' }, el('i'), el('i'), el('i'))),
        compete ? null : progPanel(),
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
          el('div', { html: '<b>Virtual chips only.</b> No real money can be bet, won, bought or withdrawn. Every result is random. The arcade games have a 1% house edge (99% return), Blackjack about 0.6% with perfect play and Roulette 2.7%. In Compete one round can stake at most 95% of your chips; Classic has no bet limit. Tap <b>Rules</b> inside a game to see its odds.' }))));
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
    LV.ensureSeason();
    LV.board.init();
    setInterval(() => { if (LV.ensureSeason() && !current) goLobby(true); }, 60000);
    goLobby(true);
    if (LV.dailyReady()) setTimeout(() => LV.toast('Your daily bonus of ' + LV.fmt(LV.DAILY) + ' chips is ready. Tap the gift in the lobby.', 'good', 3600), 800);
    window.addEventListener('pointerdown', () => LV.audio.unlock(), { once: true });
    CG.loadingStop();
  })();
})();
