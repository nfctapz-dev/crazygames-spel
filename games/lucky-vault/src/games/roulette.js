// ROULETTE: European single-zero wheel, 37 pockets (0-36), each 1/37.
// Straight number pays 35 to 1 (36x back), dozens/columns 2 to 1 (3x),
// red/black, odd/even, 1-18/19-36 pay 1 to 1 (2x). Zero loses all outside bets.
// Every bet returns 36/37 = 97.30% (house edge 2.70%), the standard casino odds.
(function () {
  const { el } = LV;
  const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const color = (n) => (n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black');
  const OUT = {
    red: { label: 'Red', win: (n) => REDS.has(n), x: 2 }, black: { label: 'Black', win: (n) => n > 0 && !REDS.has(n), x: 2 },
    odd: { label: 'Odd', win: (n) => n % 2 === 1, x: 2 }, even: { label: 'Even', win: (n) => n > 0 && n % 2 === 0, x: 2 },
    low: { label: '1-18', win: (n) => n >= 1 && n <= 18, x: 2 }, high: { label: '19-36', win: (n) => n >= 19, x: 2 },
    d1: { label: '1st 12', win: (n) => n >= 1 && n <= 12, x: 3 }, d2: { label: '2nd 12', win: (n) => n >= 13 && n <= 24, x: 3 }, d3: { label: '3rd 12', win: (n) => n >= 25, x: 3 },
    c1: { label: '2:1', win: (n) => n > 0 && n % 3 === 1, x: 3 }, c2: { label: '2:1', win: (n) => n > 0 && n % 3 === 2, x: 3 }, c3: { label: '2:1', win: (n) => n > 0 && n % 3 === 0, x: 3 },
  };
  const spot = (k) => (k[0] === 'n' ? { win: (n) => n === +k.slice(1), x: 36 } : OUT[k]);
  const short = (c) => { const v = c / 100; return v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1) + 'K' : v >= 10 ? Math.floor(v) + '' : +v.toFixed(2) + ''; };
  const ICON = '<svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="40" fill="#5b3a1d"/><circle cx="48" cy="48" r="34" fill="#121b31"/>' +
    Array.from({ length: 18 }, (_, i) => { const a0 = (i / 18) * Math.PI * 2, a1 = ((i + 1) / 18) * Math.PI * 2; const c = i === 0 ? '#1d9d5c' : i % 2 ? '#e23d55' : '#1b2030';
      return `<path d="M48 48 L${48 + 33 * Math.cos(a0)} ${48 + 33 * Math.sin(a0)} A33 33 0 0 1 ${48 + 33 * Math.cos(a1)} ${48 + 33 * Math.sin(a1)}Z" fill="${c}"/>`; }).join('') +
    '<circle cx="48" cy="48" r="17" fill="#c8973a"/><circle cx="48" cy="48" r="7" fill="#ffe08a"/><circle cx="70" cy="30" r="5" fill="#fff"/></svg>';

  LV.register({
    id: 'roulette', name: 'Roulette', color: '#e23d55', glow: '#5a0f1e55', cashout: false, table: true, max: '36x',
    tag: 'European single-zero wheel. Place your chips and spin.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Set a <b>chip value</b>, then tap spots on the table to place chips. You can place several chips on several spots.</li>
      <li>Press <b>Spin</b>. The ball lands in one of 37 pockets (0 to 36), each equally likely.</li>
      <li>Every winning spot pays its odds. Losing chips are taken. Your chips stay on the table for the next spin until you clear them.</li></ul>
      <h3>Payouts</h3>
      <table><tr><th>Bet</th><th>Covers</th><th>Pays</th><th>Win chance</th></tr>
      <tr><td>Single number</td><td>1 number</td><td>35 to 1</td><td>2.70%</td></tr>
      <tr><td>Dozen (1st/2nd/3rd 12)</td><td>12 numbers</td><td>2 to 1</td><td>32.43%</td></tr>
      <tr><td>Column (2:1)</td><td>12 numbers</td><td>2 to 1</td><td>32.43%</td></tr>
      <tr><td>Red / Black, Odd / Even, 1-18 / 19-36</td><td>18 numbers</td><td>1 to 1</td><td>48.65%</td></tr></table>
      <p>Zero is green. It wins only for a bet on 0 itself, and every outside bet loses on 0.</p>
      <h3>Return</h3><p>Every bet returns 97.30% on average (house edge 2.70%), the same as a real European roulette wheel. All chips on the table together count toward the 70% bet limit.</p>`,

    mount({ root, body }) {
      const bets = new Map(); const stack = []; let spinning = false, lastN = null;
      const P = LV.betPanel('roulette', { onAction: spin, betLabel: 'Spin' });
      root.prepend(P.el); P.setButton('bet', 'Spin');
      P.el.querySelector('.field-label').firstChild.textContent = 'Chip value';
      P.rows([{ k: 'total', label: 'Total bet', cls: 'gold' }, { k: 'win', label: 'Best possible win', cls: 'green' }]);
      const undoB = el('button', { class: 'mini-btn', text: 'Undo', onclick: () => { if (spinning || !stack.length) return; const [k, c] = stack.pop(); const v = bets.get(k) - c; v > 0 ? bets.set(k, v) : bets.delete(k); LV.sfx.chip(); draw(); } });
      const clearB = el('button', { class: 'mini-btn', text: 'Clear', onclick: () => { if (spinning) return; bets.clear(); stack.length = 0; LV.sfx.chip(); draw(); } });
      const dblB = el('button', { class: 'mini-btn', text: '2× bets', onclick: () => {
        if (spinning || !bets.size) return;
        if (total() * 2 > LV.maxBet(LV.shownBalance())) return void LV.toast('That would go over 70% of your chips', 'bad');
        bets.forEach((v, k) => { bets.set(k, v * 2); stack.push([k, v]); }); LV.sfx.chip(); draw();
      } });
      P.extra.append(el('div', { class: 'quick' }, undoB, clearB, dblB));

      body.style.containerType = 'size';
      const board = el('div', { class: 'rl-board' });
      const hist = el('div', { class: 'rl-hist' });
      const cv = el('canvas', { class: 'rl-wheel' });
      const overlay = el('div', { class: 'rl-overlay' }, cv, el('div', { class: 'rl-result' }));
      body.append(el('div', { class: 'rl' }, hist, board), overlay);
      const cells = {};
      function addCell(k, label, cls) { const c = el('button', { class: 'rl-cell ' + (cls || ''), onclick: () => place(k) }, el('span', { class: 'rl-lab', text: label })); cells[k] = c; board.append(c); }
      addCell('n0', '0', 'green');
      for (let n = 1; n <= 36; n++) addCell('n' + n, String(n), color(n));
      ['c3', 'c2', 'c1', 'd1', 'd2', 'd3', 'low', 'even', 'red', 'black', 'odd', 'high'].forEach((k) => addCell(k, OUT[k].label, 'out ' + (k === 'red' ? 'redspot' : k === 'black' ? 'blackspot' : k[0] === 'c' ? 'colbet' : '')));

      function layout() {
        const w = body.clientWidth - 20, h = body.clientHeight - 56; // minus padding and number strip
        const horiz = w / Math.max(1, h) > 1.15, G = 3, PAD = 12;
        board.classList.toggle('vert', !horiz);
        const pos = {};
        if (horiz) {
          pos.n0 = [1, 1, 1, 3];
          for (let n = 1; n <= 36; n++) { const c = 1 + Math.ceil(n / 3), r = 3 - ((n - 1) % 3); pos['n' + n] = [c, r, c, r]; }
          pos.c3 = [14, 1, 14, 1]; pos.c2 = [14, 2, 14, 2]; pos.c1 = [14, 3, 14, 3];
          ['d1', 'd2', 'd3'].forEach((k, i) => (pos[k] = [2 + i * 4, 4, 5 + i * 4, 4]));
          ['low', 'even', 'red', 'black', 'odd', 'high'].forEach((k, i) => (pos[k] = [2 + i * 2, 5, 3 + i * 2, 5]));
          const cell = Math.max(12, Math.min((w - PAD - 13 * G) / 14, (h - PAD - 4 * G) / 5 / 0.95));
          board.style.gridTemplateColumns = `repeat(14, ${cell}px)`; board.style.gridTemplateRows = `repeat(5, ${cell * 0.95}px)`;
          board.style.setProperty('--cell', cell + 'px');
        } else {
          pos.n0 = [3, 1, 5, 1];
          for (let n = 1; n <= 36; n++) { const r = 1 + Math.ceil(n / 3), c = 3 + ((n - 1) % 3); pos['n' + n] = [c, r, c, r]; }
          pos.c1 = [3, 14, 3, 14]; pos.c2 = [4, 14, 4, 14]; pos.c3 = [5, 14, 5, 14];
          ['d1', 'd2', 'd3'].forEach((k, i) => (pos[k] = [2, 2 + i * 4, 2, 5 + i * 4]));
          ['low', 'even', 'red', 'black', 'odd', 'high'].forEach((k, i) => (pos[k] = [1, 2 + i * 2, 1, 3 + i * 2]));
          const cell = Math.max(12, Math.min((w - PAD - 4 * G) / 5 / 1.25, (h - PAD - 13 * G) / 14));
          board.style.gridTemplateColumns = `repeat(5, ${cell * 1.25}px)`; board.style.gridTemplateRows = `repeat(14, ${cell}px)`;
          board.style.setProperty('--cell', cell + 'px');
        }
        for (const k in pos) { const [c1, r1, c2, r2] = pos[k]; cells[k].style.gridArea = `${r1} / ${c1} / ${r2 + 1} / ${c2 + 1}`; }
      }
      const ro = new ResizeObserver(layout); ro.observe(body); layout();

      const total = () => { let t = 0; bets.forEach((v) => (t += v)); return t; };
      function bestWin() { let best = 0; for (let n = 0; n <= 36; n++) { let p = 0; bets.forEach((v, k) => { const s = spot(k); if (s.win(n)) p += v * s.x; }); best = Math.max(best, p); } return best; }
      function draw() {
        for (const k in cells) {
          const c = cells[k]; c.querySelector('.rl-chip')?.remove();
          if (bets.has(k)) c.append(el('span', { class: 'rl-chip', text: short(bets.get(k)) }));
          c.classList.toggle('hit', lastN !== null && spot(k).win(lastN));
        }
        P.set('total', total() ? LV.fmt(total()) : '-'); P.set('win', bets.size ? LV.fmt(bestWin()) : '-');
        if (!spinning) P.setButton('bet', 'Spin', bets.size ? LV.fmt(total()) : 'Place chips on the table', bets.size > 0);
        undoB.disabled = clearB.disabled = dblB.disabled = spinning || !bets.size;
        hist.innerHTML = '';
        LV.opt('roulette', 'hist', []).slice(0, 14).forEach((n, i) => hist.append(el('span', { class: 'rl-num ' + color(n) + (i === 0 ? ' newest' : ''), text: n })));
      }
      function place(k) {
        if (spinning) return;
        LV.audio.unlock();
        const chip = P.getBet(); if (chip == null) return;
        const cap = LV.maxBet(LV.shownBalance());
        if (total() + chip > cap) { LV.sfx.error(); LV.toast('Max 70% of your chips per spin: ' + LV.fmt(cap), 'bad'); return; }
        bets.set(k, (bets.get(k) || 0) + chip); stack.push([k, chip]); LV.sfx.chip();
        if (lastN !== null) { lastN = null; }
        draw();
        const ch = cells[k].querySelector('.rl-chip'); ch && ch.classList.add('drop');
      }

      let rotW = 0;
      function spin() {
        if (spinning || !bets.size) return;
        const stake = total();
        const r = LV.openRound('roulette', stake, null, false);
        if (r.error) { LV.toast(r.error + (/70%|Not enough/.test(r.error) ? '. Remove some chips.' : ''), 'bad'); return; }
        const n = LV.randInt(37);
        let pay = 0; bets.forEach((v, k) => { const s = spot(k); if (s.win(n)) pay += v * s.x; });
        LV.settle(r, 0, { pay, hold: true });
        spinning = true; lastN = null; P.lock(true); P.setButton('busy', 'Spinning…', '', false); draw();
        LV.sfx.bet(); LV.sfx.roll();
        overlay.classList.add('show'); overlay.querySelector('.rl-result').className = 'rl-result';
        const a = (Math.PI * 2) / 37, i = WHEEL.indexOf(n);
        const w0 = rotW, wf = w0 + Math.PI * 2 * 2 + LV.rand() * Math.PI * 2;
        const bf = wf + i * a + a / 2 - Math.PI / 2, b0 = bf + Math.PI * 2 * 5;
        const t0 = performance.now(), dur = 4600; let lastP = -1;
        const step = (t) => {
          if (!body.isConnected) { LV.reveal(r.hold); return; }
          const f = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - f, 3);
          rotW = w0 + (wf - w0) * e;
          const ba = b0 + (bf - b0) * (1 - Math.pow(1 - f, 2.2));
          const drop = f < 0.62 ? 0 : Math.min(1, (f - 0.62) / 0.3);
          const bounce = drop > 0 && drop < 1 ? Math.abs(Math.sin(drop * Math.PI * 3)) * (1 - drop) * 0.06 : 0;
          const pocket = Math.floor((((ba - rotW + Math.PI / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / a);
          if (drop > 0 && pocket !== lastP) { lastP = pocket; LV.sfx.tick(1.4); }
          wheel(rotW, ba, 1 - drop * 0.27 + bounce);
          if (f < 1) return requestAnimationFrame(step);
          const res = overlay.querySelector('.rl-result');
          res.textContent = n + ' ' + color(n).toUpperCase(); res.className = 'rl-result in ' + color(n);
          const h = LV.opt('roulette', 'hist', []); h.unshift(n); LV.opt('roulette', 'hist', 0, h.slice(0, 20));
          setTimeout(() => {
            overlay.classList.remove('show');
            LV.reveal(r.hold); spinning = false; lastN = n; P.lock(false); draw();
            if (pay > stake) { LV.celebrate(board, pay / stake); LV.resultBadge(body, true, pay / stake, pay); }
            else if (pay > 0) { LV.sfx.chip(); LV.toast(n + ' ' + color(n) + ': ' + LV.fmt(pay) + ' of your ' + LV.fmt(stake) + ' back', 'info'); }
            else LV.sfx.lose();
          }, 1100);
        };
        requestAnimationFrame(step);
      }
      function wheel(rot, ballA, ballR) {
        const { c, w, h } = LV.fitCanvas(cv);
        const R = Math.min(w, h) / 2 - 4, cx = w / 2, cy = h / 2, a = (Math.PI * 2) / 37;
        if (R < 30) return;
        c.clearRect(0, 0, w, h);
        c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = '#5b3a1d'; c.fill();
        c.beginPath(); c.arc(cx, cy, R * 0.9, 0, 7); c.fillStyle = '#2a1a0e'; c.fill();
        c.save(); c.translate(cx, cy); c.rotate(rot);
        WHEEL.forEach((n, i) => {
          const a0 = -Math.PI / 2 + i * a;
          c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * 0.86, a0, a0 + a); c.closePath();
          c.fillStyle = n === 0 ? '#1d9d5c' : REDS.has(n) ? '#d42a45' : '#151a2c'; c.fill();
          c.strokeStyle = '#c8973a'; c.lineWidth = 1; c.stroke();
          c.save(); c.rotate(a0 + a / 2); c.fillStyle = '#fff'; c.font = `700 ${Math.max(8, R * 0.075)}px Orbitron, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.translate(R * 0.76, 0); c.rotate(Math.PI / 2); c.fillText(n, 0, 0); c.restore();
        });
        c.beginPath(); c.arc(0, 0, R * 0.62, 0, 7); c.fillStyle = '#2a1a0e'; c.fill();
        const g = c.createRadialGradient(0, 0, 4, 0, 0, R * 0.55); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#8a5a1a');
        c.beginPath(); c.arc(0, 0, R * 0.5, 0, 7); c.fillStyle = g; c.fill();
        for (let k = 0; k < 4; k++) { c.save(); c.rotate(k * Math.PI / 2); c.fillStyle = '#c8973a'; c.fillRect(-3, -R * 0.45, 6, R * 0.9); c.restore(); }
        c.beginPath(); c.arc(0, 0, R * 0.1, 0, 7); c.fillStyle = '#ffe08a'; c.fill();
        c.restore();
        const br = R * 0.94 * ballR - R * 0.08;
        const bx = cx + Math.cos(ballA) * br, by = cy + Math.sin(ballA) * br;
        const bg = c.createRadialGradient(bx - 2, by - 2, 1, bx, by, R * 0.04);
        bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#b9c2dd');
        c.beginPath(); c.arc(bx, by, Math.max(4, R * 0.035), 0, 7); c.fillStyle = bg; c.shadowColor = '#000a'; c.shadowBlur = 6; c.fill(); c.shadowBlur = 0;
      }
      draw();
      const unbind = LV.bindSpace(P.btn);
      return { destroy() { unbind(); ro.disconnect(); }, canLeave: () => !spinning };
    },
  });
})();
