// HI-LO: guess if the next card is higher or lower. Each right guess
// multiplies your winnings by 1 / P(guess). Cash out whenever you like.
// Cards are drawn from an endless shuffled shoe: each rank A..K has 1/13 chance.
// Cash-out multiplier = 0.99 × product(1 / p_i) over the guesses made, so the
// return is 99% whatever you pick or skip.
(function () {
  const { el } = LV;
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['♠', '♥', '♦', '♣'];
  const red = (s) => s === 1 || s === 2;
  const CAP = 1e6;
  const draw = () => ({ r: LV.randInt(13) + 1, s: LV.randInt(4) });
  function choices(r) {
    const hi = r === 13 ? { label: 'Same', p: 1 / 13, t: (n) => n === r } : r === 1 ? { label: 'Higher', p: 12 / 13, t: (n) => n > r } : { label: 'Higher or same', p: (14 - r) / 13, t: (n) => n >= r };
    const lo = r === 1 ? { label: 'Same', p: 1 / 13, t: (n) => n === r } : r === 13 ? { label: 'Lower', p: 12 / 13, t: (n) => n < r } : { label: 'Lower or same', p: r / 13, t: (n) => n <= r };
    return { hi, lo };
  }
  const ICON = '<svg viewBox="0 0 96 96"><rect x="12" y="18" width="40" height="58" rx="7" fill="#f4f6ff" transform="rotate(-12 32 47)"/><text x="18" y="52" font-family="Arial Black,Arial" font-size="22" fill="#1b2642" transform="rotate(-12 32 47)">7</text><rect x="42" y="14" width="42" height="60" rx="7" fill="#fff"/><text x="50" y="40" font-family="Arial Black,Arial" font-size="20" fill="#e23d55">K</text><text x="58" y="66" font-family="Arial" font-size="24" fill="#e23d55">♥</text><path d="M30 86l8-8 8 8" stroke="#1fe07f" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M54 78l8 8 8-8" stroke="#ff4d63" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function cardEl(c, cls = '') {
    if (!c) return el('div', { class: 'pcard back ' + cls });
    return el('div', { class: 'pcard ' + (red(c.s) ? 'red ' : '') + cls },
      el('span', { class: 'pc-tl', html: RANKS[c.r - 1] + '<br>' + SUITS[c.s] }),
      el('span', { class: 'pc-mid', text: SUITS[c.s] }),
      el('span', { class: 'pc-br', html: RANKS[c.r - 1] + '<br>' + SUITS[c.s] }));
  }

  LV.register({
    id: 'hilo', name: 'Hi-Lo', color: '#4d8dff', glow: '#0f2a5a55', cashout: true, max: '1,000,000x',
    tag: 'Higher or lower? Build a streak and cash out before you miss.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Press <b>Bet</b> to deal the first card.</li>
      <li>Guess whether the next card will be <b>higher or the same</b>, or <b>lower or the same</b>. On an Ace or King the options become Higher/Same or Lower/Same.</li>
      <li>Each right guess grows your multiplier. A wrong guess ends the round and you lose the bet.</li>
      <li>Press <b>Cash out</b> after at least one right guess to collect <b>bet × multiplier</b>.</li>
      <li><b>Skip</b> swaps the card for a new one without changing your multiplier.</li></ul>
      <h3>Odds</h3>
      <p>Ranks run A (low) to K (high). Every card is drawn from an endless deck, so each rank always has a 1 in 13 chance. A guess that wins with chance <i>p</i> multiplies your winnings by <code>1 ÷ p</code>. The total cash out is <code>0.99 × (1÷p₁) × (1÷p₂) × …</code>.</p>
      <table><tr><th>Card</th><th>Higher or same</th><th>Lower or same</th></tr>${[2, 5, 7, 10, 12].map((r) => { const c = choices(r); return `<tr><td>${RANKS[r - 1]}</td><td>${(c.hi.p * 100).toFixed(1)}%</td><td>${(c.lo.p * 100).toFixed(1)}%</td></tr>`; }).join('')}</table>
      <p>The maximum win is 1,000,000x your bet. Reaching it cashes out automatically.</p>
      <h3>Return</h3><p>99% return to player (1% house edge). Your open round is saved if you leave or reload.</p>`,

    mount({ root, body }) {
      let r = LV.activeRound('hilo'), lastCard = null, busy = false;
      const P = LV.betPanel('hilo', { onAction: action });
      root.prepend(P.el);
      P.rows([{ k: 'mult', label: 'Multiplier', cls: 'gold' }, { k: 'cash', label: 'Cash out', cls: 'green' }, { k: 'streak', label: 'Streak' }]);
      const skipBtn = el('button', { class: 'mini-btn', text: 'Skip card', style: { width: '100%' }, onclick: () => skip() });
      P.extra.append(skipBtn);

      body.style.containerType = 'size';
      const trail = el('div', { class: 'hilo-trail' });
      const slot = el('div', { class: 'hilo-slot' });
      const mk = (dir) => el('button', { class: 'hilo-btn ' + dir, onclick: () => guess(dir) },
        el('span', { class: 'hb-arrow', html: dir === 'hi' ? '<svg viewBox="0 0 24 24"><path d="M5 15l7-7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>' }),
        el('b', { class: 'hb-label' }), el('span', { class: 'hb-odds' }));
      const hiBtn = mk('hi'), loBtn = mk('lo');
      const msg = el('div', { class: 'hilo-msg' });
      body.append(el('div', { class: 'hilo' }, trail, el('div', { class: 'hilo-main' }, loBtn, slot, hiBtn), msg));

      const trim = () => { if (r.data.hist.length > 24) r.data.hist.splice(0, r.data.hist.length - 24); };
      const M = () => (r ? (1 - LV.EDGE) * r.data.f : 1);
      function showCard(c, anim) {
        slot.innerHTML = ''; const e = cardEl(c, anim ? 'deal' : ''); slot.append(e);
      }
      function drawTrail() {
        trail.innerHTML = '';
        const list = r ? r.data.hist : (lastCard && lastCard.hist) || [];
        list.slice(-12).forEach((h) => { const e = cardEl(h.c, 'mini ' + (h.res || '')); trail.append(e); });
        trail.scrollLeft = 1e5;
      }
      function refresh() {
        const card = r ? r.data.card : lastCard && lastCard.card;
        const ch = card ? choices(card.r) : null;
        [[hiBtn, ch && ch.hi], [loBtn, ch && ch.lo]].forEach(([b, o]) => {
          b.disabled = !r || busy;
          b.querySelector('.hb-label').textContent = o ? o.label : b.classList.contains('hi') ? 'Higher' : 'Lower';
          b.querySelector('.hb-odds').textContent = o ? (o.p * 100).toFixed(1) + '% · ' + LV.fmtMult((1 - LV.EDGE) * (r ? r.data.f : 1) / o.p) : '-';
        });
        skipBtn.disabled = !r || busy;
        P.set('mult', LV.fmtMult(M())); P.set('streak', String(r ? r.data.steps : 0));
        P.set('cash', r && r.data.steps ? LV.fmt(LV.payout(r.bet, M())) : '-');
        if (r) {
          P.lock(true);
          if (r.data.steps) P.setButton('cashout', 'Cash out', LV.fmt(LV.payout(r.bet, M())), !busy);
          else P.setButton('cashout', 'Cash out', 'Guess right once first', false);
        } else { P.lock(false); P.setButton('bet', 'Bet', '', !busy); }
      }
      function action() {
        if (r) return cashOut();
        if (busy) return;
        const bet = P.getBet(); if (bet == null) return;
        const c = draw();
        const res = LV.openRound('hilo', bet, { card: c, f: 1, steps: 0, hist: [{ c, res: 'start' }] }, true);
        if (res.error) { LV.toast(res.error, 'bad'); return; }
        r = res; LV.sfx.bet(); LV.sfx.card(); msg.textContent = 'Higher or lower?'; msg.className = 'hilo-msg';
        showCard(c, true); drawTrail(); refresh();
      }
      function guess(dir) {
        if (!r || r.done || busy) return;
        const o = choices(r.data.card.r)[dir];
        const n = draw();
        const ok = o.t(n.r);
        LV.sfx.card();
        if (!ok) {
          r.data.hist.push({ c: n, res: 'bad' });
          lastCard = { card: n, hist: r.data.hist };
          LV.settle(r, 0); r = null;
          busy = true; showCard(n, true); drawTrail(); refresh();
          slot.firstChild.classList.add('wrong'); LV.sfx.lose();
          msg.textContent = 'Wrong! ' + RANKS[n.r - 1] + ' was drawn.'; msg.className = 'hilo-msg loss';
          setTimeout(() => { busy = false; refresh(); }, 650);
          return;
        }
        r.data.f *= 1 / o.p; r.data.steps++; r.data.card = n; r.data.hist.push({ c: n, res: 'ok' }); trim();
        LV.updateRound(r);
        if (M() >= CAP) { showCard(n, true); drawTrail(); cashOut(); msg.textContent = 'Max win reached! ' + msg.textContent; return; }
        LV.sfx.gem(r.data.steps);
        showCard(n, true); drawTrail(); refresh(); P.flashCash();
        msg.textContent = 'Correct! ' + LV.fmtMult(M()); msg.className = 'hilo-msg win';
      }
      function skip() {
        if (!r || r.done || busy) return;
        const n = draw(); r.data.card = n; r.data.hist.push({ c: n, res: 'skip' }); trim(); LV.updateRound(r);
        LV.sfx.card(); showCard(n, true); drawTrail(); refresh(); msg.textContent = 'Card skipped'; msg.className = 'hilo-msg';
      }
      function cashOut() {
        if (!r || r.done || !r.data.steps) return;
        const m = M(); const card = r.data.card, hist = r.data.hist;
        const pay = LV.settle(r, m); if (pay == null) return;
        r = null; lastCard = { card, hist };
        refresh(); LV.celebrate(P.btn, m); LV.resultBadge(body, true, m, pay);
        msg.textContent = 'Cashed out ' + LV.fmtMult(m); msg.className = 'hilo-msg win';
      }
      showCard(r ? r.data.card : null); drawTrail(); refresh();
      msg.textContent = r ? 'Round resumed. Higher or lower?' : 'Press Bet to deal a card';
      const unbind = LV.bindSpace(P.btn);
      const keys = (e) => { if (document.activeElement.tagName === 'INPUT') return; if (e.key === 'ArrowUp') guess('hi'); if (e.key === 'ArrowDown') guess('lo'); };
      window.addEventListener('keydown', keys);
      return { destroy() { unbind(); window.removeEventListener('keydown', keys); }, canLeave: () => true };
    },
  });
})();
