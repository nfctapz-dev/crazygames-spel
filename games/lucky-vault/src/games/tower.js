// TOWER: climb 8 floors. On each floor pick one tile; some tiles hide a trap.
// With safe chance p per floor, the multiplier after k floors is 0.99 / p^k.
(function () {
  const { el } = LV;
  const FLOORS = 8;
  const DIFF = {
    easy: { label: 'Easy', cols: 4, traps: 1 },
    medium: { label: 'Medium', cols: 3, traps: 1 },
    hard: { label: 'Hard', cols: 2, traps: 1 },
    expert: { label: 'Expert', cols: 3, traps: 2 },
    master: { label: 'Master', cols: 4, traps: 3 },
  };
  const pSafe = (d) => (DIFF[d].cols - DIFF[d].traps) / DIFF[d].cols;
  const mult = (d, k) => (1 - LV.EDGE) / Math.pow(pSafe(d), k);
  const STAR = '<svg viewBox="0 0 48 48"><path d="M24 4l6 13 14 1.5-10.5 9.5 3 14L24 35l-12.5 7 3-14L4 18.5 18 17z" fill="#ffc940" stroke="#fff3c4" stroke-width="2" stroke-linejoin="round"/></svg>';
  const SKULL = '<svg viewBox="0 0 48 48"><path d="M24 6C14 6 8 13 8 21c0 6 3 9 6 11v6h20v-6c3-2 6-5 6-11 0-8-6-15-16-15z" fill="#ffd9de"/><circle cx="17" cy="22" r="5" fill="#5a0f1e"/><circle cx="31" cy="22" r="5" fill="#5a0f1e"/><path d="M22 30h4l-2-4z" fill="#5a0f1e"/><path d="M19 38v-4M24 38v-4M29 38v-4" stroke="#5a0f1e" stroke-width="2"/></svg>';
  const ICON = '<svg viewBox="0 0 96 96"><g fill="#24365f"><rect x="16" y="70" width="20" height="14" rx="4"/><rect x="38" y="70" width="20" height="14" rx="4"/><rect x="60" y="70" width="20" height="14" rx="4"/><rect x="16" y="52" width="20" height="14" rx="4"/><rect x="60" y="52" width="20" height="14" rx="4"/><rect x="38" y="34" width="20" height="14" rx="4"/><rect x="60" y="34" width="20" height="14" rx="4"/><rect x="16" y="16" width="20" height="14" rx="4"/><rect x="38" y="16" width="20" height="14" rx="4"/><rect x="60" y="16" width="20" height="14" rx="4"/></g><rect x="38" y="52" width="20" height="14" rx="4" fill="#9b6bff"/><rect x="16" y="34" width="20" height="14" rx="4" fill="#9b6bff"/><path d="M26 74l2.5 4 4.5.6-3.3 3 .8 4.4L26 84l-4 2 .8-4.4-3.3-3 4.5-.6z" fill="#ffc940"/><path d="M48 56l2.5 4 4.5.6-3.3 3 .8 4.4L48 66l-4 2 .8-4.4-3.3-3 4.5-.6z" fill="#ffc940"/><path d="M26 38l2.5 4 4.5.6-3.3 3 .8 4.4L26 48l-4 2 .8-4.4-3.3-3 4.5-.6z" fill="#ffc940"/></svg>';

  LV.register({
    id: 'tower', name: 'Tower', color: '#9b6bff', glow: '#3a1f6e55', cashout: true, max: '64,880x',
    tag: 'Climb floor by floor. Avoid the traps and cash out on the way up.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Choose a difficulty and bet, then press <b>Bet</b>.</li>
      <li>Pick one tile on the glowing floor. A star lets you climb to the next floor and raises your multiplier. A trap ends the round and you lose the bet.</li>
      <li>Press <b>Cash out</b> any time after the first floor. Reaching the top (floor 8) cashes out automatically.</li>
      <li>All traps are placed when you bet and never move.</li></ul>
      <h3>Difficulty</h3>
      <table><tr><th>Mode</th><th>Tiles</th><th>Traps</th><th>Safe chance</th><th>Floor 1</th><th>Top</th></tr>
      ${Object.entries(DIFF).map(([k, d]) => `<tr><td>${d.label}</td><td>${d.cols}</td><td>${d.traps}</td><td>${(pSafe(k) * 100).toFixed(1)}%</td><td>${LV.fmtMult(mult(k, 1))}</td><td>${LV.fmtMult(mult(k, FLOORS))}</td></tr>`).join('')}</table>
      <h3>Return</h3><p>The multiplier after <i>k</i> floors is <code>0.99 ÷ (safe chance)^k</code>: 99% return to player (1% house edge). Your open round is saved if you leave.</p>`,

    mount({ root, body }) {
      let r = LV.activeRound('tower'), diff = LV.opt('tower', 'diff', 'medium'), last = null;
      const P = LV.betPanel('tower', { onAction: action });
      root.prepend(P.el);
      const seg = LV.segmented('Difficulty', Object.entries(DIFF).map(([k, d]) => ({ value: k, label: d.label })), diff, (v) => { diff = v; LV.opt('tower', 'diff', 0, v); build(); refresh(); });
      P.opts.append(seg);
      P.rows([{ k: 'mult', label: 'Multiplier', cls: 'gold' }, { k: 'cash', label: 'Cash out', cls: 'green' }, { k: 'next', label: 'Next floor' }, { k: 'chance', label: 'Safe chance' }]);
      body.style.containerType = 'size';
      const tower = el('div', { class: 'tower' });
      body.append(tower);
      let rows = [];

      function build() {
        const d = r ? r.data.d : diff, D = DIFF[d];
        tower.innerHTML = ''; rows = [];
        tower.style.setProperty('--cols', D.cols);
        for (let f = FLOORS - 1; f >= 0; f--) {
          const tiles = Array.from({ length: D.cols }, (_, i) => el('button', { class: 'tw-tile', onclick: () => pick(f, i) }));
          const row = el('div', { class: 'tw-row' }, el('span', { class: 'tw-mult', text: LV.fmtMult(mult(d, f + 1)) }), el('div', { class: 'tw-tiles' }, tiles));
          rows[f] = { row, tiles };
          tower.append(row);
        }
      }
      function paint(anim) {
        const data = r ? r.data : last;
        const floor = r ? r.data.picks.length : -1;
        rows.forEach(({ row, tiles }, f) => {
          row.classList.toggle('active', f === floor);
          row.classList.toggle('done', !!data && f < data.picks.length);
          tiles.forEach((t, i) => {
            t.disabled = !(r && f === floor);
            let cls = 'tw-tile', html = '';
            if (data && f < data.picks.length && data.picks[f] === i) { cls += ' star'; html = STAR; }
            else if (!r && data) {
              const trap = data.traps[f].includes(i);
              if (data.hit && data.hit[0] === f && data.hit[1] === i) { cls += ' trap hit'; html = SKULL; }
              else { cls += trap ? ' trap dim' : ' star dim'; html = trap ? SKULL : STAR; }
            }
            if (t.className !== cls) { t.className = cls; t.innerHTML = html; if (anim && anim[0] === f && anim[1] === i) t.classList.add('pop'); }
          });
        });
      }
      function refresh() {
        const d = r ? r.data.d : diff, k = r ? r.data.picks.length : 0;
        P.set('mult', LV.fmtMult(r ? mult(d, k) : 1));
        P.set('cash', r && k ? LV.fmt(LV.payout(r.bet, mult(d, k))) : '-');
        P.set('next', k < FLOORS ? LV.fmtMult(mult(d, k + 1)) : '-');
        P.set('chance', (pSafe(d) * 100).toFixed(1) + '%');
        if (r) {
          P.lock(true); seg.setValue(r.data.d);
          if (k) P.setButton('cashout', 'Cash out', LV.fmt(LV.payout(r.bet, mult(d, k))));
          else P.setButton('cashout', 'Cash out', 'Clear floor 1 first', false);
        } else { P.lock(false); P.setButton('bet', 'Bet'); }
      }
      function action() {
        if (r) return cashOut();
        const bet = P.getBet(); if (bet == null) return;
        const D = DIFF[diff];
        const traps = Array.from({ length: FLOORS }, () => LV.sample(D.cols, D.traps));
        const res = LV.openRound('tower', bet, { d: diff, traps, picks: [] }, true);
        if (res.error) { LV.toast(res.error, 'bad'); return; }
        r = res; last = null; LV.sfx.bet(); build(); paint(); refresh();
      }
      function pick(f, i) {
        if (!r || r.done || f !== r.data.picks.length) return;
        const t = rows[f].tiles[i];
        if (r.data.traps[f].includes(i)) {
          last = { d: r.data.d, traps: r.data.traps, picks: r.data.picks.slice(), hit: [f, i] };
          LV.settle(r, 0); r = null;
          LV.sfx.boom(); paint([f, i]); refresh();
          tower.classList.remove('shake'); void tower.offsetWidth; tower.classList.add('shake');
          LV.fx.burstAt(t, { count: 24, colors: ['#ff4d63', '#ffb020', '#ffd9de'], kind: 'spark' });
          return;
        }
        r.data.picks.push(i); LV.updateRound(r);
        LV.sfx.gem(r.data.picks.length * 2);
        paint([f, i]); refresh(); P.flashCash();
        LV.fx.burstAt(t, { count: 10, colors: ['#ffc940', '#fff3c4'], kind: 'spark', speed: 4 });
        if (r.data.picks.length === FLOORS) cashOut();
      }
      function cashOut() {
        if (!r || r.done || !r.data.picks.length) return;
        const m = mult(r.data.d, r.data.picks.length);
        const snap = { d: r.data.d, traps: r.data.traps, picks: r.data.picks.slice(), hit: null };
        const pay = LV.settle(r, m); if (pay == null) return;
        r = null; last = snap;
        paint(); refresh(); LV.celebrate(P.btn, m); LV.resultBadge(body, true, m, pay);
      }
      build(); paint(); refresh();
      if (r) LV.toast('Round resumed on floor ' + (r.data.picks.length + 1), 'info');
      const unbind = LV.bindSpace(P.btn);
      return { destroy: unbind, canLeave: () => true };
    },
  });
})();
