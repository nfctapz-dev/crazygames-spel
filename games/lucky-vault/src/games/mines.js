// MINES: 5x5 grid with 1-24 hidden mines. Every gem raises the multiplier.
// Multiplier after k gems with m mines (25 tiles):
//   M(k) = 0.99 * prod_{i=0..k-1} (25 - i) / (25 - m - i)
// which is 0.99 / P(k safe picks in a row), so every strategy returns 99%.
(function () {
  const { el } = LV;
  const N = 25;
  const GEM = '<svg viewBox="0 0 64 64"><defs><linearGradient id="gmA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9dffd0"/><stop offset="1" stop-color="#11c76f"/></linearGradient></defs><path d="M14 22l10-10h16l10 10-18 28z" fill="url(#gmA)"/><path d="M14 22h36L32 50z" fill="#0fae5e" opacity=".55"/><path d="M24 12l-4 10h24l-4-10M20 22l12 28 12-28" fill="none" stroke="#e9fff4" stroke-width="1.6" opacity=".7"/><path d="M26 16l-3 5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';
  const BOMB = '<svg viewBox="0 0 64 64"><circle cx="30" cy="36" r="17" fill="#2a1420"/><circle cx="30" cy="36" r="17" fill="url(#bmA)"/><defs><radialGradient id="bmA" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff7a8a"/><stop offset=".45" stop-color="#d12b45"/><stop offset="1" stop-color="#5a0f1e"/></radialGradient></defs><rect x="36" y="14" width="9" height="9" rx="2" transform="rotate(45 40 18)" fill="#3b2330"/><path d="M44 14q4-6 9-3" fill="none" stroke="#ffc940" stroke-width="2.4" stroke-linecap="round"/><circle cx="54" cy="10" r="3.2" fill="#ffe07a"/><circle cx="24" cy="30" r="4" fill="#fff" opacity=".45"/></svg>';
  const ICON = '<svg viewBox="0 0 96 96"><defs><linearGradient id="miA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9dffd0"/><stop offset="1" stop-color="#0fae5e"/></linearGradient></defs><rect x="6" y="6" width="38" height="38" rx="9" fill="#24365f"/><rect x="52" y="6" width="38" height="38" rx="9" fill="#24365f"/><rect x="6" y="52" width="38" height="38" rx="9" fill="#24365f"/><rect x="52" y="52" width="38" height="38" rx="9" fill="#1a2a4c"/><path d="M14 22l6-7h10l6 7-11 15z" fill="url(#miA)"/><path d="M60 68l6-7h10l6 7-11 15z" fill="url(#miA)" opacity=".5"/><circle cx="71" cy="27" r="11" fill="#e23d55"/><path d="M76 16q3-5 7-2" stroke="#ffc940" stroke-width="2.4" fill="none"/><circle cx="25" cy="71" r="11" fill="#3b4c78"/></svg>';

  function mult(m, k) { let x = 1 - LV.EDGE; for (let i = 0; i < k; i++) x *= (N - i) / (N - m - i); return x; }

  LV.register({
    id: 'mines', name: 'Mines', color: '#1fe07f', glow: '#0f5a3a55', cashout: true, max: '5,148,297x',
    tag: 'Uncover gems, dodge the mines, cash out any time.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Choose your bet and how many mines (1 to 24) hide in the 5×5 grid, then press <b>Bet</b>.</li>
      <li>Tap tiles. Each gem raises your multiplier. Hitting a mine ends the round and you lose the bet.</li>
      <li>Press <b>Cash out</b> at any time after your first gem to collect <b>bet × multiplier</b>. Finding every gem cashes out automatically.</li>
      <li>Mines are placed when you press Bet and never move during the round.</li></ul>
      <h3>Payouts</h3>
      <p>The multiplier after <i>k</i> gems with <i>m</i> mines is <code>0.99 × C(25,k) / C(25−m,k)</code>, the fair odds of surviving <i>k</i> picks minus a 1% house edge. More mines means higher multipliers but more risk.</p>
      <table><tr><th>Mines</th><th>1 gem</th><th>3 gems</th><th>5 gems</th></tr>
      ${[1, 3, 5, 10, 20].map((m) => `<tr><td>${m}</td>${[1, 3, 5].map((k) => `<td>${k <= N - m ? LV.fmtMult(mult(m, k)) : '-'}</td>`).join('')}</tr>`).join('')}</table>
      <h3>Return</h3><p>99% return to player (1% house edge), whatever you choose. Leaving or reloading keeps your round open so you can continue later.</p>`,

    mount({ root, body }) {
      let r = LV.activeRound('mines');
      let mines = LV.opt('mines', 'mines', 3);
      let lastBoard = null; // result shown after a round
      const P = LV.betPanel('mines', { onAction: action });
      root.prepend(P.el);
      const sel = el('select', { class: 'select', 'aria-label': 'Mines' }, ...Array.from({ length: 24 }, (_, i) => el('option', { value: i + 1, text: (i + 1) + (i ? ' mines' : ' mine'), selected: i + 1 === mines })));
      sel.onchange = () => { mines = +sel.value; LV.opt('mines', 'mines', 0, mines); LV.sfx.click(); refresh(); };
      const randBtn = el('button', { class: 'mini-btn', text: 'Random tile', style: { width: '100%' }, 'data-free': '1', onclick: () => {
        if (!r) return; const left = [...Array(N).keys()].filter((i) => !r.data.revealed.includes(i)); pick(left[LV.randInt(left.length)]);
      } });
      P.opts.append(el('div', { class: 'field' }, el('label', { class: 'field-label', text: 'Mines' }), sel));
      P.extra.append(randBtn);
      P.rows([{ k: 'mult', label: 'Multiplier', cls: 'gold' }, { k: 'cash', label: 'Cash out', cls: 'green' }, { k: 'next', label: 'Next gem' }, { k: 'chance', label: 'Gem chance' }]);

      body.style.containerType = 'size';
      const grid = el('div', { class: 'mines-grid' });
      const tiles = Array.from({ length: N }, (_, i) => {
        const t = el('button', { class: 'tile', 'aria-label': 'Tile ' + (i + 1), onclick: () => pick(i) }, el('span', { class: 'tile-face' }));
        grid.append(t); return t;
      });
      const banner = el('div', { class: 'mines-banner' });
      body.append(grid, banner);

      function setTile(i, kind, opts = {}) {
        const t = tiles[i];
        t.className = 'tile ' + kind + (opts.dim ? ' dim' : '') + (opts.pop ? ' pop' : '');
        t.querySelector('.tile-face').innerHTML = kind === 'gem' ? GEM : kind === 'mine' ? BOMB : '';
      }
      function drawBoard() {
        tiles.forEach((t, i) => {
          if (r) { setTile(i, r.data.revealed.includes(i) ? 'gem' : 'hidden'); t.disabled = r.data.revealed.includes(i); }
          else if (lastBoard) {
            const isMine = lastBoard.mines.includes(i), seen = lastBoard.revealed.includes(i) || i === lastBoard.hit;
            setTile(i, isMine ? 'mine' : 'gem', { dim: !seen }); if (i === lastBoard.hit) tiles[i].classList.add('hit'); t.disabled = true;
          } else { setTile(i, 'hidden'); t.disabled = true; }
        });
        grid.classList.toggle('live', !!r);
      }
      function refresh() {
        const m = r ? r.data.m : mines, k = r ? r.data.revealed.length : 0;
        const cur = mult(m, k), next = k < N - m ? mult(m, k + 1) : null;
        P.set('mult', LV.fmtMult(r ? cur : 1));
        P.set('cash', r && k ? LV.fmt(LV.payout(r.bet, cur)) : '-');
        P.set('next', next ? LV.fmtMult(next) : '-');
        P.set('chance', k < N - m ? (((N - m - k) / (N - k)) * 100).toFixed(1) + '%' : '-');
        if (r) {
          P.lock(true); sel.value = r.data.m;
          if (k) P.setButton('cashout', 'Cash out', LV.fmt(LV.payout(r.bet, cur)));
          else P.setButton('cashout', 'Cash out', 'Find a gem first', false);
          banner.textContent = k ? 'Next gem pays ' + LV.fmtMult(next || cur) : 'Pick a tile';
        } else {
          P.lock(false); P.setButton('bet', 'Bet');
          banner.textContent = mines + (mines > 1 ? ' mines' : ' mine') + ' · ' + (N - mines) + ' gems';
        }
        randBtn.disabled = !r;
      }
      function action() {
        if (r) return cashOut();
        const bet = P.getBet(); if (bet == null) return;
        const res = LV.openRound('mines', bet, { m: mines, mines: LV.sample(N, mines), revealed: [] }, true);
        if (res.error) { LV.toast(res.error, 'bad'); return; }
        r = res; lastBoard = null; LV.sfx.bet();
        grid.classList.remove('shake'); drawBoard(); refresh();
        tiles.forEach((t, i) => { t.style.animationDelay = (i % 5 + Math.floor(i / 5)) * 18 + 'ms'; t.classList.add('deal'); });
        setTimeout(() => tiles.forEach((t) => t.classList.remove('deal')), 600);
      }
      function pick(i) {
        if (!r || r.done || r.data.revealed.includes(i)) return;
        if (r.data.mines.includes(i)) {
          const board = { mines: r.data.mines, revealed: r.data.revealed.slice(), hit: i };
          LV.settle(r, 0); r = null; lastBoard = board;
          LV.sfx.boom();
          drawBoard(); setTile(i, 'mine', { pop: true }); tiles[i].classList.add('hit');
          grid.classList.remove('shake'); void grid.offsetWidth; grid.classList.add('shake');
          LV.fx.burstAt(tiles[i], { count: 26, colors: ['#ff4d63', '#ffb020', '#ffe07a'], kind: 'spark', speed: 8 });
          refresh(); banner.textContent = 'Boom! You hit a mine.';
          return;
        }
        r.data.revealed.push(i);
        LV.updateRound(r);
        LV.sfx.gem(r.data.revealed.length);
        setTile(i, 'gem', { pop: true }); tiles[i].disabled = true;
        LV.fx.burstAt(tiles[i], { count: 10, colors: ['#9dffd0', '#1fe07f', '#ffffff'], kind: 'spark', speed: 4 });
        refresh();
        P.flashCash();
        if (r.data.revealed.length === N - r.data.m) cashOut(true);
      }
      function cashOut(auto) {
        if (!r || r.done || !r.data.revealed.length) return;
        const m = mult(r.data.m, r.data.revealed.length);
        const board = { mines: r.data.mines, revealed: r.data.revealed.slice(), hit: -1 };
        const pay = LV.settle(r, m);
        if (pay == null) return;
        r = null; lastBoard = board;
        drawBoard(); refresh();
        LV.celebrate(P.btn, m); LV.resultBadge(body, true, m, pay);
        banner.textContent = (auto ? 'All gems found! ' : 'Cashed out ') + LV.fmtMult(m);
      }
      drawBoard(); refresh();
      if (r) LV.toast('Round resumed. Your mines are still where they were.', 'info');
      const unbind = LV.bindSpace(P.btn);
      return { destroy: unbind, canLeave: () => true };
    },
  });
})();
