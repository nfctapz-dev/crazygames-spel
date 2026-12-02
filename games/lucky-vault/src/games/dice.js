// DICE: roll two dice and predict the result. Each prediction pays
// 0.99 × 36 / (number of the 36 outcomes that win), so the return is 99%.
(function () {
  const { el } = LV;
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const ROT = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
  const ways = (s) => 6 - Math.abs(s - 7);
  const PRED = [
    { id: 'under', label: 'Under 7', sub: '2 to 6', win: (a, b) => a + b < 7, n: 15 },
    { id: 'seven', label: 'Lucky 7', sub: 'Exactly 7', win: (a, b) => a + b === 7, n: 6 },
    { id: 'over', label: 'Over 7', sub: '8 to 12', win: (a, b) => a + b > 7, n: 15 },
    { id: 'odd', label: 'Odd', sub: 'Odd total', win: (a, b) => (a + b) % 2 === 1, n: 18 },
    { id: 'even', label: 'Even', sub: 'Even total', win: (a, b) => (a + b) % 2 === 0, n: 18 },
    { id: 'doubles', label: 'Doubles', sub: 'Same faces', win: (a, b) => a === b, n: 6 },
  ];
  const mult = (n) => (1 - LV.EDGE) * 36 / n;
  const ICON = '<svg viewBox="0 0 96 96"><g transform="rotate(-12 34 50)"><rect x="10" y="26" width="46" height="46" rx="10" fill="#f4f6ff"/><rect x="10" y="26" width="46" height="46" rx="10" fill="none" stroke="#c9d0ea" stroke-width="2"/><circle cx="22" cy="38" r="5" fill="#e23d55"/><circle cx="33" cy="49" r="5" fill="#e23d55"/><circle cx="44" cy="60" r="5" fill="#e23d55"/></g><g transform="rotate(14 66 46)"><rect x="44" y="20" width="42" height="42" rx="9" fill="#f4f6ff"/><circle cx="55" cy="31" r="4.5" fill="#1b2642"/><circle cx="75" cy="31" r="4.5" fill="#1b2642"/><circle cx="55" cy="51" r="4.5" fill="#1b2642"/><circle cx="75" cy="51" r="4.5" fill="#1b2642"/></g></svg>';

  function dieEl() {
    const cube = el('div', { class: 'die' });
    [1, 2, 3, 4, 5, 6].forEach((v) => cube.append(el('div', { class: 'die-face f' + v }, ...Array.from({ length: 9 }, (_, i) => el('i', { class: PIPS[v].includes(i + 1) ? 'on' : '' })))));
    return el('div', { class: 'die-wrap' }, cube);
  }

  LV.register({
    id: 'dice', name: 'Dice', color: '#ff4d63', glow: '#5a0f1e44', cashout: false, max: '35.64x',
    tag: 'Roll two dice. Call under, over, lucky 7, doubles or the exact sum.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Pick a prediction, set your bet and press <b>Roll</b>.</li>
      <li>Two fair six-sided dice are rolled. If your prediction is right you win <b>bet × multiplier</b>, otherwise you lose the bet.</li>
      <li>Each roll is settled instantly, so there is nothing to cash out.</li></ul>
      <h3>Payouts</h3>
      <table><tr><th>Prediction</th><th>Wins on</th><th>Chance</th><th>Pays</th></tr>
      ${PRED.map((p) => `<tr><td>${p.label}</td><td>${p.sub}</td><td>${(p.n / 36 * 100).toFixed(2)}%</td><td>${LV.fmtMult(mult(p.n))}</td></tr>`).join('')}
      ${[2, 3, 4, 5, 6, 7].map((s) => `<tr><td>Sum ${s}${s < 7 ? ' or ' + (14 - s) : ''}</td><td>${ways(s)} of 36</td><td>${(ways(s) / 36 * 100).toFixed(2)}%</td><td>${LV.fmtMult(mult(ways(s)))}</td></tr>`).join('')}</table>
      <h3>Return</h3><p>Every prediction pays <code>0.99 × 36 ÷ winning outcomes</code>: a 99% return to player (1% house edge).</p>`,

    mount({ root, body }) {
      let pred = LV.opt('dice', 'pred', 'over'), sum = LV.opt('dice', 'sum', 7), rolling = false;
      const P = LV.betPanel('dice', { onAction: roll, betLabel: 'Roll' });
      root.prepend(P.el);
      P.rows([{ k: 'pick', label: 'Prediction' }, { k: 'chance', label: 'Win chance' }, { k: 'mult', label: 'Multiplier', cls: 'gold' }, { k: 'win', label: 'Payout on win', cls: 'green' }]);
      P.btn.querySelector('.ab-main').textContent = 'Roll';

      body.style.containerType = 'size';
      const d1 = dieEl(), d2 = dieEl();
      const total = el('div', { class: 'dice-total', text: 'Make your call' });
      const table = el('div', { class: 'dice-table' }, el('div', { class: 'dice-pair' }, d1, d2), total);
      const grid = el('div', { class: 'dice-preds' });
      const btns = {};
      PRED.forEach((p) => {
        const b = el('button', { class: 'pred', onclick: () => choose(p.id) }, el('b', { text: p.label }), el('span', { text: LV.fmtMult(mult(p.n)) }));
        btns[p.id] = b; grid.append(b);
      });
      const sumVal = el('b', { text: 'Sum ' + sum }), sumMult = el('span');
      const step = (d) => (e) => { e.stopPropagation(); if (rolling) return; sum = LV.clamp(sum + d, 2, 12); LV.opt('dice', 'sum', 0, sum); LV.sfx.click(); choose('sum', true); };
      const sumBtn = el('button', { class: 'pred sum', onclick: () => choose('sum') },
        el('span', { class: 'stepper', role: 'button', 'aria-label': 'Lower sum', text: '−', onclick: step(-1) }),
        el('div', { class: 'sum-mid' }, sumVal, sumMult),
        el('span', { class: 'stepper', role: 'button', 'aria-label': 'Higher sum', text: '+', onclick: step(1) }));
      btns.sum = sumBtn; grid.append(sumBtn);
      body.append(el('div', { class: 'dice-wrap' }, table, grid));

      const angles = [[0, 0], [0, 0]];
      setDie(d1, 3, 0, true); setDie(d2, 4, 1, true);
      function setDie(d, v, i, instant) {
        const [fx, fy] = ROT[v]; const a = angles[i];
        const spinX = instant ? 0 : 720 + 360 * LV.randInt(2), spinY = instant ? 0 : 720 + 360 * LV.randInt(2);
        const nx = Math.ceil((a[0] + spinX - fx) / 360) * 360 + fx, ny = Math.ceil((a[1] + spinY - fy) / 360) * 360 + fy;
        a[0] = nx; a[1] = ny;
        const cube = d.firstChild;
        cube.style.transition = instant ? 'none' : '';
        cube.style.transform = `translateZ(calc(var(--s) / -2)) rotateX(${nx}deg) rotateY(${ny}deg)`;
      }
      function current() {
        if (pred === 'sum') { const n = ways(sum); return { label: 'Sum ' + sum, n, win: (a, b) => a + b === sum }; }
        return PRED.find((p) => p.id === pred);
      }
      function choose(id, force) {
        if (rolling) return;
        if (id !== pred || force) { pred = id; LV.opt('dice', 'pred', 0, id); if (!force) LV.sfx.click(); }
        Object.entries(btns).forEach(([k, b]) => b.classList.toggle('on', k === pred));
        sumVal.textContent = 'Sum ' + sum; sumMult.textContent = LV.fmtMult(mult(ways(sum)));
        info();
      }
      function info() {
        const c = current();
        P.set('pick', c.label); P.set('chance', (c.n / 36 * 100).toFixed(2) + '%');
        P.set('mult', LV.fmtMult(mult(c.n))); P.set('win', LV.fmt(LV.payout(P.betPreview(), mult(c.n))));
      }
      P.el.querySelector('.bet-input').addEventListener('input', info);
      choose(pred, true);

      function roll() {
        if (rolling) return;
        const bet = P.getBet(); if (bet == null) return;
        const c = current(), m = mult(c.n);
        const r = LV.openRound('dice', bet, null, false);
        if (r.error) { LV.toast(r.error, 'bad'); return; }
        const a = LV.randInt(6) + 1, b = LV.randInt(6) + 1, won = c.win(a, b);
        const pay = LV.settle(r, won ? m : 0, { hold: true }); // settled now, shown after the roll
        rolling = true; P.lock(true); grid.classList.add('locked'); P.setButton('busy', 'Rolling…', '', false);
        LV.sfx.roll(); total.textContent = ''; total.className = 'dice-total';
        table.classList.remove('throw'); void table.offsetWidth; table.classList.add('throw');
        setDie(d1, a, 0); setDie(d2, b, 1);
        setTimeout(() => {
          LV.reveal(r.hold);
          total.textContent = a + ' + ' + b + ' = ' + (a + b); total.classList.add(won ? 'win' : 'loss');
          if (won) { LV.celebrate(table, m); } else LV.sfx.lose();
          rolling = false; P.lock(false); grid.classList.remove('locked'); P.setButton('bet', 'Roll');
        }, 1250);
      }
      const unbind = LV.bindSpace(P.btn);
      return { destroy: unbind, canLeave: () => true };
    },
  });
})();
