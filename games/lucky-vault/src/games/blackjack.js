// BLACKJACK: classic rules against the dealer.
// Endless deck (every rank 1/13), dealer stands on soft 17, blackjack pays 3:2,
// dealer peeks for blackjack, double on any two cards (also after a split),
// split once, split aces get one card each. No insurance or surrender.
// With perfect basic strategy the return is about 99.4% (simulated, 3M hands).
(function () {
  const { el } = LV;
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['♠', '♥', '♦', '♣'];
  const draw = () => ({ r: LV.randInt(13) + 1, s: LV.randInt(4) });
  const val = (c) => (c.r === 1 ? 11 : Math.min(10, c.r));
  function score(cards) {
    let t = 0, aces = 0;
    for (const c of cards) { t += val(c); if (c.r === 1) aces++; }
    while (t > 21 && aces) { t -= 10; aces--; }
    return { t, soft: aces > 0 };
  }
  const isBJ = (cards) => cards.length === 2 && score(cards).t === 21;
  const ICON = '<svg viewBox="0 0 96 96"><rect x="14" y="20" width="42" height="60" rx="7" fill="#f4f6ff" transform="rotate(-10 35 50)"/><text x="20" y="46" font-family="Arial Black,Arial" font-size="20" fill="#1b2642" transform="rotate(-10 35 50)">A</text><text x="28" y="72" font-family="Arial" font-size="24" fill="#1b2642" transform="rotate(-10 35 50)">♠</text><rect x="42" y="16" width="42" height="60" rx="7" fill="#fff" transform="rotate(8 63 46)"/><text x="49" y="42" font-family="Arial Black,Arial" font-size="20" fill="#e23d55" transform="rotate(8 63 46)">K</text><text x="57" y="68" font-family="Arial" font-size="24" fill="#e23d55" transform="rotate(8 63 46)">♥</text><circle cx="48" cy="84" r="9" fill="#1fe07f"/><text x="48" y="88" text-anchor="middle" font-family="Arial Black,Arial" font-size="9" fill="#04210f">21</text></svg>';

  function cardEl(c, cls = '') {
    if (!c) return el('div', { class: 'pcard back ' + cls });
    const red = c.s === 1 || c.s === 2;
    return el('div', { class: 'pcard ' + (red ? 'red ' : '') + cls },
      el('span', { class: 'pc-tl', html: RANKS[c.r - 1] + '<br>' + SUITS[c.s] }),
      el('span', { class: 'pc-mid', text: SUITS[c.s] }),
      el('span', { class: 'pc-br', html: RANKS[c.r - 1] + '<br>' + SUITS[c.s] }));
  }

  LV.register({
    id: 'blackjack', name: 'Blackjack', color: '#1d9d5c', glow: '#0f5a3a55', cashout: false, table: true, max: '2.5x',
    tag: 'Beat the dealer to 21. Blackjack pays 3 to 2.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Set your bet and press <b>Deal</b>. You and the dealer get two cards; one dealer card stays face down.</li>
      <li>Get closer to 21 than the dealer without going over. Number cards count their value, J/Q/K count 10, an Ace counts 1 or 11.</li>
      <li><b>Hit</b> takes a card, <b>Stand</b> keeps your total, <b>Double</b> doubles your bet for exactly one more card, <b>Split</b> turns a pair into two hands (adds a second bet).</li>
      <li>The dealer then draws until reaching 17 or more and stands on every 17, including soft 17.</li></ul>
      <h3>Payouts</h3>
      <table><tr><th>Result</th><th>Pays</th></tr><tr><td>Blackjack (Ace + 10-value card)</td><td>3 to 2 (2.5x back)</td></tr><tr><td>Win</td><td>1 to 1 (2x back)</td></tr><tr><td>Push (same total)</td><td>Bet returned</td></tr><tr><td>Bust or lower total</td><td>Bet lost</td></tr></table>
      <h3>Table rules</h3>
      <ul><li>Endless deck: every card has the same 1 in 13 chance of each rank, so counting cards does not help.</li>
      <li>If the dealer shows an Ace or 10-value card, the dealer checks for blackjack first. If the dealer has it, you lose only your original bet (or push with your own blackjack).</li>
      <li>Split once per round. Split Aces get one card each. A 21 after a split is not a blackjack. Doubling after a split is allowed.</li>
      <li>No insurance and no surrender. In Compete, doubling and splitting count toward the 95% bet limit.</li></ul>
      <h3>Return</h3><p>About 99.4% with perfect basic strategy (house edge about 0.6%). Mistakes lower your return. Your open hand is saved if you leave or reload.</p>`,

    mount({ root, body }) {
      let r = LV.activeRound('blackjack'), view = null, anim = false;
      const P = LV.betPanel('blackjack', { onAction: deal, betLabel: 'Deal' });
      root.prepend(P.el);
      P.rows([{ k: 'stake', label: 'Stake on table', cls: 'gold' }, { k: 'bj', label: 'Blackjack pays', value: '3 to 2' }, { k: 'rule', label: 'Dealer', value: 'Stands on 17' }]);

      body.style.containerType = 'size';
      const dealerRow = el('div', { class: 'bj-cards' }), dealerTot = el('span', { class: 'bj-tot' });
      const handsBox = el('div', { class: 'bj-hands' });
      const msg = el('div', { class: 'bj-msg', text: 'Blackjack pays 3 to 2' });
      const btn = (k, label, key) => el('button', { class: 'bj-btn ' + k, 'data-act': k, onclick: () => act(k) }, el('b', { text: label }), el('span', { text: key }));
      const bar = el('div', { class: 'bj-bar' }, btn('hit', 'Hit', 'H'), btn('stand', 'Stand', 'S'), btn('double', 'Double', 'D'), btn('split', 'Split', 'P'));
      const felt = el('div', { class: 'bj-felt', html: '<svg viewBox="0 0 400 140" aria-hidden="true"><defs><path id="bjArc" d="M30 30 Q200 150 370 30"/><path id="bjArc2" d="M62 18 Q200 118 338 18"/></defs>' +
        '<path d="M14 36 Q200 172 386 36" fill="none" stroke="#ffe08a55" stroke-width="2"/><path d="M14 46 Q200 182 386 46" fill="none" stroke="#ffe08a33" stroke-width="1"/>' +
        '<text font-family="Orbitron,Arial" font-weight="900" font-size="17" fill="#ffe08acc" letter-spacing="3"><textPath href="#bjArc" startOffset="50%" text-anchor="middle">BLACKJACK PAYS 3 TO 2</textPath></text>' +
        '<text font-family="Rajdhani,Arial" font-weight="700" font-size="11" fill="#cfeee099" letter-spacing="2"><textPath href="#bjArc2" startOffset="50%" text-anchor="middle">DEALER MUST STAND ON ALL 17s</textPath></text></svg>' });
      const shoe = el('div', { class: 'bj-shoe' }, el('span'), el('span'), el('span'));
      body.append(el('div', { class: 'bj' }, felt, shoe,
        el('div', { class: 'bj-side' }, el('div', { class: 'bj-label' }, 'Dealer ', dealerTot), dealerRow),
        msg,
        el('div', { class: 'bj-side player' }, handsBox),
        bar));
      const shown = { d: 0, h: [], hole: false, tot: {} };
      const CARD_GAP = 0.26; // seconds between cards in the opening deal
      const pop = (node, key, text) => { if (shown.tot[key] !== text && text !== '') { node.classList.remove('pop'); void node.offsetWidth; node.classList.add('pop'); } shown.tot[key] = text; };

      // ---------------------------------------------------------------- render
      // order (opening deal only): the slot of each card in the dealing sequence
      function render(v, order) {
        v = v || (r ? { dealer: r.data.dealer, hole: true, hands: r.data.hands, cur: r.data.cur } : view);
        if (!v) { dealerRow.innerHTML = ''; handsBox.innerHTML = ''; dealerTot.textContent = ''; return; }
        const dc = v.dealer.slice(0, v.dShown ?? v.dealer.length);
        const flip = shown.hole && !v.hole;
        dealerRow.innerHTML = '';
        dc.forEach((c, i) => {
          const hid = v.hole && i === 1, card = cardEl(hid ? null : c, (i >= shown.d ? 'deal' : '') + (flip && i === 1 ? ' flip' : '') + (hid ? ' hole' : ''));
          if (order && i >= shown.d) card.style.animationDelay = order.d[i] * CARD_GAP + 's';
          dealerRow.append(card);
        });
        shown.d = dc.length; shown.hole = !!v.hole;
        const ds = v.hole ? score([dc[0]]) : score(dc);
        const dtxt = dc.length ? String(ds.t > 21 ? 'Bust' : ds.t) : '';
        dealerTot.textContent = dtxt; pop(dealerTot, 'd', dtxt);
        dealerTot.className = 'bj-tot' + (!v.hole && ds.t > 21 ? ' bust' : '') + (dealerTot.classList.contains('pop') ? ' pop' : '');
        if (order) dealerTot.style.animationDelay = (order.d[0] * CARD_GAP + 0.2) + 's'; else dealerTot.style.animationDelay = '';
        handsBox.innerHTML = '';
        v.hands.forEach((h, i) => {
          const s = score(h.cards);
          const row = el('div', { class: 'bj-cards' });
          h.cards.forEach((c, j) => {
            const card = cardEl(c, j >= (shown.h[i] || 0) ? 'deal' : '');
            if (order && j >= (shown.h[i] || 0)) card.style.animationDelay = order.h[j] * CARD_GAP + 's';
            row.append(card);
          });
          shown.h[i] = h.cards.length;
          const tag = h.res ? el('span', { class: 'bj-res ' + h.res.cls, text: h.res.text }) : null;
          const ttxt = String(s.t > 21 ? 'Bust' : (s.soft && s.t < 21 ? s.t - 10 + '/' + s.t : s.t));
          const tot = el('span', { class: 'bj-tot' + (s.t > 21 ? ' bust' : '') + (s.t === 21 ? ' bj21' : ''), text: ttxt });
          pop(tot, 'h' + i, ttxt);
          if (order) tot.style.animationDelay = (order.h[1] * CARD_GAP + 0.2) + 's';
          const chips = el('div', { class: 'bj-stack' + (h.doubled ? ' dbl' : '') }, el('i'), el('i'), el('i'), h.doubled ? el('i', { class: 'b' }) : null, h.doubled ? el('i', { class: 'b' }) : null);
          handsBox.append(el('div', { class: 'bj-hand' + (r && v.hands.length > 1 && i === v.cur ? ' cur' : '') + (h.res ? ' ' + h.res.cls : '') },
            el('div', { class: 'bj-label' }, tot, chips, el('span', { class: 'bj-bet', text: LV.fmt(h.bet) })),
            row, tag));
        });
      }
      function buttons() {
        const live = r && !anim;
        const h = live ? r.data.hands[r.data.cur] : null;
        const two = h && h.cards.length === 2;
        const set = (k, on) => { bar.querySelector(`[data-act="${k}"]`).disabled = !on; };
        set('hit', !!h); set('stand', !!h);
        set('double', !!(two && !h.splitAces && LV.canAddStake(r, h.bet)));
        set('split', !!(two && !r.data.split && val(h.cards[0]) === val(h.cards[1]) && LV.canAddStake(r, h.bet)));
        bar.classList.toggle('off', !live);
        P.set('stake', r ? LV.fmt(r.bet) : '-');
        if (r) { P.lock(true); P.setButton('busy', 'Your move', 'Hit, stand, double or split', false); }
        else if (!anim) { P.lock(false); P.setButton('bet', 'Deal'); }
      }

      // ---------------------------------------------------------------- play
      function deal() {
        if (r || anim) return;
        const bet = P.getBet(); if (bet == null) return;
        const p1 = draw(), d1 = draw(), p2 = draw(), d2 = draw();
        const res = LV.openRound('blackjack', bet, { dealer: [d1, d2], hands: [{ cards: [p1, p2], bet }], cur: 0, split: false }, true);
        if (res.error) { LV.toast(res.error, 'bad'); return; }
        r = res; view = null; shown.d = 0; shown.h = []; shown.hole = false; shown.tot = {};
        LV.sfx.bet();
        msg.textContent = ''; msg.className = 'bj-msg';
        const dBJ = isBJ(r.data.dealer), pBJ = isBJ([p1, p2]);
        anim = true; render(null, { h: [0, 2], d: [1, 3] }); buttons();
        for (let k = 0; k < 4; k++) setTimeout(() => body.isConnected && LV.sfx.card(), k * CARD_GAP * 1000);
        const peek = val(d1) >= 10; // dealer shows an Ace or a 10-value card
        let t = 3 * CARD_GAP * 1000 + 420;
        if (peek) {
          setTimeout(() => {
            if (!body.isConnected) return;
            msg.textContent = 'Dealer checks for blackjack…';
            const hole = dealerRow.querySelector('.hole'); hole && hole.classList.add('peek');
          }, t);
          t += 900;
        }
        setTimeout(() => {
          anim = false;
          if (dBJ || pBJ) return finish();
          buttons(); msg.textContent = 'Your move';
        }, t);
      }
      function act(k) {
        if (!r || r.done || anim) return;
        const d = r.data, h = d.hands[d.cur];
        if (k === 'hit') { h.cards.push(draw()); LV.sfx.card(); if (score(h.cards).t >= 21) h.done = true; }
        else if (k === 'stand') { h.done = true; LV.sfx.click(); }
        else if (k === 'double') {
          if (h.cards.length !== 2 || h.splitAces) return;
          const add = LV.addStake(r, h.bet); if (add.error) { LV.toast(add.error, 'bad'); return; }
          h.bet *= 2; h.doubled = true; h.cards.push(draw()); h.done = true; LV.sfx.chip(); LV.sfx.card();
        } else if (k === 'split') {
          if (h.cards.length !== 2 || d.split || val(h.cards[0]) !== val(h.cards[1])) return;
          const add = LV.addStake(r, h.bet); if (add.error) { LV.toast(add.error, 'bad'); return; }
          const aces = h.cards[0].r === 1;
          const h2 = { cards: [h.cards[1], draw()], bet: h.bet, splitAces: aces, done: aces };
          h.cards = [h.cards[0], draw()]; h.splitAces = aces; h.done = aces;
          d.hands.splice(d.cur + 1, 0, h2); d.split = true; shown.h = [1, 1];
          LV.sfx.chip(); LV.sfx.card();
        }
        if (score(h.cards).t >= 21) h.done = true;
        while (d.cur < d.hands.length && d.hands[d.cur].done) d.cur++;
        if (d.cur >= d.hands.length) { d.cur = d.hands.length - 1; render(); finish(); return; }
        if (d.hands[d.cur].cards.length === 2 && score(d.hands[d.cur].cards).t === 21) { d.hands[d.cur].done = true; return act('noop'); }
        LV.updateRound(r); render(); buttons();
      }
      // Dealer plays out, the round is settled at once, then shown step by step.
      function finish() {
        if (!r || r.done) return;
        const d = r.data;
        const dealer = d.dealer.slice();
        const dBJ = isBJ(dealer);
        const single = d.hands.length === 1;
        const anyLive = d.hands.some((h) => score(h.cards).t <= 21) && !dBJ && !(single && isBJ(d.hands[0].cards));
        if (anyLive) while (score(dealer).t < 17) dealer.push(draw());
        const dt = score(dealer).t;
        let pay = 0;
        const hands = d.hands.map((h) => {
          const t = score(h.cards).t, natural = single && !d.split && isBJ(h.cards);
          let p = 0, res;
          if (dBJ) { p = natural ? h.bet : 0; res = natural ? { text: 'Push', cls: 'push' } : { text: 'Dealer blackjack', cls: 'loss' }; }
          else if (natural) { p = Math.floor(h.bet * 2.5); res = { text: 'Blackjack!', cls: 'win' }; }
          else if (t > 21) res = { text: 'Bust', cls: 'loss' };
          else if (dt > 21 || t > dt) { p = h.bet * 2; res = { text: 'Win', cls: 'win' }; }
          else if (t === dt) { p = h.bet; res = { text: 'Push', cls: 'push' }; }
          else res = { text: 'Lose', cls: 'loss' };
          pay += p;
          return Object.assign({}, h, { res });
        });
        const stake = r.bet, rr = r;
        LV.settle(r, 0, { pay, hold: true });
        r = null; anim = true; buttons();
        // reveal: hole card, then each dealer draw
        let n = 2;
        const base = { dealer, hole: false, hands: d.hands, cur: -1 };
        LV.sfx.card(); render(Object.assign({}, base, { dShown: 2 }));
        msg.textContent = ''; msg.className = 'bj-msg';
        const step = () => {
          if (!body.isConnected) { LV.reveal(rr.hold); return; }
          if (n < dealer.length) { n++; LV.sfx.card(); render(Object.assign({}, base, { dShown: n })); return void setTimeout(step, 650); }
          view = { dealer, hole: false, hands, cur: -1 };
          render(view);
          LV.reveal(rr.hold); anim = false; buttons();
          const net = pay - stake;
          msg.innerHTML = '';
          msg.append(el('b', { text: net > 0 ? (hands.some((h) => h.res.text === 'Blackjack!') ? 'Blackjack!' : 'You win') : net === 0 ? 'Push' : dBJ ? 'Dealer blackjack' : 'Dealer wins' }),
            el('span', { text: net > 0 ? '+' + LV.fmt(net) : net === 0 ? 'Bet returned' : '-' + LV.fmt(-net) }));
          msg.className = 'bj-msg banner ' + (net > 0 ? 'win' : net === 0 ? 'push' : 'loss');
          if (net > 0) LV.celebrate(handsBox, pay / stake); else if (net < 0) LV.sfx.lose();
        };
        setTimeout(step, 520);
      }

      render(); buttons();
      if (r) {
        msg.textContent = 'Hand resumed. Your move';
        if (isBJ(r.data.dealer) || (r.data.hands.length === 1 && isBJ(r.data.hands[0].cards))) finish();
        else if (r.data.hands.every((h) => h.done)) finish();
      }
      const unbind = LV.bindSpace(P.btn);
      const keys = (e) => {
        if (document.activeElement.tagName === 'INPUT' || e.repeat) return;
        const k = { h: 'hit', s: 'stand', d: 'double', p: 'split' }[e.key.toLowerCase()];
        if (k) { const b = bar.querySelector(`[data-act="${k}"]`); if (!b.disabled) act(k); }
      };
      window.addEventListener('keydown', keys);
      return { destroy() { unbind(); window.removeEventListener('keydown', keys); }, canLeave: () => !anim };
    },
  });
})();
