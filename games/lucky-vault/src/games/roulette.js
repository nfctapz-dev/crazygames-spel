// STORM ROULETTE: European single-zero wheel (37 pockets, each 1/37) with
// lightning numbers. Before every spin 1 to 5 numbers (equally likely) are struck
// and get a multiplier of 50, 100, 150, 200, 300 or 500 (weights 96, 54, 24, 16,
// 7, 3 out of 200, so the average is 103). A straight-number bet pays M to 1 on
// a struck number and 29 to 1 otherwise. Chance a number is struck: 3/37, so a
// straight bet returns (30 * 34/37 + 104 * 3/37) / 37 = 36/37 = 97.30%.
// Dozens, columns and even-money bets pay the usual odds, also 97.30%.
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
  const STRAIGHT = 30; // 29 to 1 when the number is not struck
  const MULTS = [50, 100, 150, 200, 300, 500], MW = [96, 54, 24, 16, 7, 3];
  const spot = (k) => (k[0] === 'n' ? { win: (n) => n === +k.slice(1), x: STRAIGHT, n: +k.slice(1) } : OUT[k]);
  const ret = (k, n, lucky) => { const s = spot(k); if (!s.win(n)) return 0; return s.n !== undefined && lucky[n] ? lucky[n] + 1 : s.x; };
  function strike() { // 1-5 distinct numbers, each with a multiplier
    const k = 1 + LV.randInt(5), pool = Array.from({ length: 37 }, (_, i) => i), out = {};
    for (let i = 0; i < k; i++) {
      const n = pool.splice(LV.randInt(pool.length), 1)[0];
      let w = LV.randInt(200), j = 0; while (w >= MW[j]) w -= MW[j++];
      out[n] = MULTS[j];
    }
    return out;
  }
  const short = (c) => { const v = c / 100; return v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1) + 'K' : v >= 10 ? Math.floor(v) + '' : +v.toFixed(2) + ''; };
  const ICON = '<svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="40" fill="#5b3a1d"/><circle cx="48" cy="48" r="34" fill="#121b31"/>' +
    Array.from({ length: 18 }, (_, i) => { const a0 = (i / 18) * Math.PI * 2, a1 = ((i + 1) / 18) * Math.PI * 2; const c = i === 0 ? '#1d9d5c' : i % 2 ? '#e23d55' : '#1b2030';
      return `<path d="M48 48 L${48 + 33 * Math.cos(a0)} ${48 + 33 * Math.sin(a0)} A33 33 0 0 1 ${48 + 33 * Math.cos(a1)} ${48 + 33 * Math.sin(a1)}Z" fill="${c}"/>`; }).join('') +
    '<circle cx="48" cy="48" r="17" fill="#c8973a"/><circle cx="48" cy="48" r="7" fill="#ffe08a"/><circle cx="70" cy="30" r="5" fill="#fff"/></svg>';

  LV.register({
    id: 'roulette', name: 'Storm Roulette', color: '#ffc940', glow: '#5a3f0f55', cashout: false, table: true, max: '501x',
    tag: 'Lightning strikes up to 5 numbers each spin with multipliers up to 500x.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Set a <b>chip value</b>, then tap spots on the table to place chips. You can place several chips on several spots.</li>
      <li>Press <b>Spin</b>. The ball lands in one of 37 pockets (0 to 36), each equally likely.</li>
      <li>Every winning spot pays its odds. Losing chips are taken. Your chips stay on the table for the next spin until you clear them.</li>
      <li><b>Hold a chip</b> to pick it up. Drag it to another spot to move it, or drop it on the bin (or off the table) to remove it.</li></ul>
      <h3>Lightning numbers</h3>
      <p>Before the ball drops, lightning strikes <b>1 to 5 random numbers</b> and gives each a multiplier: 50x, 100x, 150x, 200x, 300x or 500x. A chip straight on a struck number that wins pays that multiplier (500 to 1 at the top). Every number has the same chance to be struck, and the strike does not change where the ball lands.</p>
      <table><tr><th>Multiplier</th><th>Chance when struck</th></tr><tr><td>50x</td><td>48%</td></tr><tr><td>100x</td><td>27%</td></tr><tr><td>150x</td><td>12%</td></tr><tr><td>200x</td><td>8%</td></tr><tr><td>300x</td><td>3.5%</td></tr><tr><td>500x</td><td>1.5%</td></tr></table>
      <h3>Payouts</h3>
      <table><tr><th>Bet</th><th>Covers</th><th>Pays</th><th>Win chance</th></tr>
      <tr><td>Single number, struck</td><td>1 number</td><td>50 to 1 up to 500 to 1</td><td rowspan="2">2.70%</td></tr>
      <tr><td>Single number, not struck</td><td>1 number</td><td>29 to 1</td></tr>
      <tr><td>Dozen (1st/2nd/3rd 12)</td><td>12 numbers</td><td>2 to 1</td><td>32.43%</td></tr>
      <tr><td>Column (2:1)</td><td>12 numbers</td><td>2 to 1</td><td>32.43%</td></tr>
      <tr><td>Red / Black, Odd / Even, 1-18 / 19-36</td><td>18 numbers</td><td>1 to 1</td><td>48.65%</td></tr></table>
      <p>Zero is green. It wins only for a bet on 0 itself, and every outside bet loses on 0. Zero can be struck too.</p>
      <h3>Return</h3><p>Every bet returns 97.30% on average (house edge 2.70%), the same as a standard European wheel. Single numbers pay less when they are not struck, and that pays for the multipliers. In Compete, all chips on the table together count toward the 95% bet limit.</p>`,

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
        if (total() * 2 > LV.maxBet(LV.shownBalance())) return void LV.toast(LV.mode() === 'compete' ? 'That would go over 95% of your chips' : 'Not enough chips', 'bad');
        bets.forEach((v, k) => { bets.set(k, v * 2); stack.push([k, v]); }); LV.sfx.chip(); draw();
      } });
      P.extra.append(el('div', { class: 'quick' }, undoB, clearB, dblB));

      body.style.containerType = 'size';
      const board = el('div', { class: 'rl-board' });
      const hist = el('div', { class: 'rl-hist' });
      const cv = el('canvas', { class: 'rl-wheel' });
      const overlay = el('div', { class: 'rl-overlay' }, el('div', { class: 'rl-strip' }), cv, el('div', { class: 'rl-result' }));
      body.append(el('div', { class: 'rl' }, hist, board), overlay);
      const cells = {};
      function addCell(k, label, cls) { const c = el('button', { class: 'rl-cell ' + (cls || ''), onclick: () => { if (dragged) { dragged = false; return; } place(k); } }, el('span', { class: 'rl-lab', text: label })); cells[k] = c; board.append(c); }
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

      // Hold a chip to pick it up, then drag it to another spot or to the bin.
      let dragged = false, hold = null, drag = null;
      const trash = el('div', { class: 'rl-trash', html: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg><span>Drop here to remove</span>' });
      body.append(trash);
      const cellKey = (node) => { for (const k in cells) if (cells[k] === node) return k; return null; };
      function target(x, y) {
        const tr = trash.getBoundingClientRect();
        if (x >= tr.left - 8 && x <= tr.right + 8 && y >= tr.top - 8 && y <= tr.bottom + 8) return { del: true };
        const hit = document.elementFromPoint(x, y);
        if (!hit) return { del: true };
        const c = hit.closest('.rl-cell');
        if (c && board.contains(c)) return { k: cellKey(c) };
        return { del: !hit.closest('.rl-board') };
      }
      function startDrag(k, x, y) {
        hold = null; if (spinning || !bets.has(k)) return;
        dragged = true; LV.sfx.chip(); navigator.vibrate && navigator.vibrate(15);
        const ghost = el('div', { class: 'rl-chip rl-ghost', text: short(bets.get(k)) });
        ghost.style.setProperty('--cell', board.style.getPropertyValue('--cell'));
        document.body.append(ghost);
        cells[k].classList.add('lifted'); board.classList.add('dragging'); trash.classList.add('show');
        drag = { k, ghost, over: null }; moveDrag(x, y);
      }
      function moveDrag(x, y) {
        if (!drag) return;
        drag.ghost.style.left = x + 'px'; drag.ghost.style.top = y + 'px';
        const t = target(x, y);
        if (drag.over) drag.over.classList.remove('drop-on');
        drag.over = t.k && t.k !== drag.k ? cells[t.k] : t.del ? trash : null;
        if (drag.over) drag.over.classList.add('drop-on');
        drag.ghost.classList.toggle('del', !!t.del);
      }
      function endDrag(x, y, cancel) {
        if (!drag) return;
        const { k, ghost } = drag, t = cancel ? {} : target(x, y);
        ghost.remove(); if (drag.over) drag.over.classList.remove('drop-on');
        cells[k].classList.remove('lifted'); board.classList.remove('dragging'); trash.classList.remove('show');
        drag = null;
        const v = bets.get(k); if (v == null || spinning) return draw();
        if (t.del) {
          bets.delete(k); for (let i = stack.length - 1; i >= 0; i--) if (stack[i][0] === k) stack.splice(i, 1);
          LV.sfx.click(); LV.toast('Removed ' + LV.fmt(v) + ' from the table', 'info', 1600);
        } else if (t.k && t.k !== k) {
          bets.delete(k); bets.set(t.k, (bets.get(t.k) || 0) + v);
          stack.forEach((e) => { if (e[0] === k) e[0] = t.k; });
          LV.sfx.chip();
        }
        lastN = null; lucky = {}; draw();
        if (t.k && t.k !== k) { const ch = cells[t.k].querySelector('.rl-chip'); ch && ch.classList.add('drop'); }
      }
      board.addEventListener('pointerdown', (e) => {
        const c = e.target.closest('.rl-cell'), k = c && cellKey(c);
        dragged = false;
        if (!k || !bets.has(k) || spinning || e.button > 0) return;
        hold = { k, x: e.clientX, y: e.clientY, t: setTimeout(() => hold && startDrag(k, hold.x, hold.y), 380) };
      });
      const onMove = (e) => {
        if (drag) { e.preventDefault(); moveDrag(e.clientX, e.clientY); return; }
        if (hold) { hold.x = e.clientX; hold.y = e.clientY; }
      };
      const onUp = (e) => { if (hold) { clearTimeout(hold.t); hold = null; } if (drag) endDrag(e.clientX, e.clientY, e.type === 'pointercancel'); };
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
      board.addEventListener('contextmenu', (e) => e.preventDefault());

      const total = () => { let t = 0; bets.forEach((v) => (t += v)); return t; };
      function bestWin() { // assumes the best case: a struck 500x number
        let best = 0;
        for (let n = 0; n <= 36; n++) { let p = 0; bets.forEach((v, k) => { p += v * ret(k, n, { [n]: 500 }); }); best = Math.max(best, p); }
        return best;
      }
      let lucky = {};
      function draw() {
        for (const k in cells) {
          const c = cells[k]; c.querySelector('.rl-chip')?.remove(); c.querySelector('.rl-mult')?.remove();
          if (bets.has(k)) c.append(el('span', { class: 'rl-chip', text: short(bets.get(k)) }));
          const s = spot(k), m = s.n !== undefined ? lucky[s.n] : 0;
          c.classList.toggle('struck', !!m);
          if (m) c.append(el('span', { class: 'rl-mult', text: m + 'x' }));
          c.classList.toggle('hit', lastN !== null && s.win(lastN));
        }
        P.set('total', total() ? LV.fmt(total()) : '-'); P.set('win', bets.size ? LV.fmt(bestWin()) : '-');
        if (!spinning) P.setButton('bet', 'Spin', bets.size ? LV.fmt(total()) : 'Place chips on the table', bets.size > 0);
        undoB.disabled = clearB.disabled = dblB.disabled = spinning || !bets.size;
        hist.innerHTML = '';
        LV.opt('roulette', 'hist2', []).slice(0, 14).forEach((h, i) => hist.append(el('span', { class: 'rl-num ' + color(h.n) + (h.m ? ' zap' : '') + (i === 0 ? ' newest' : ''), text: h.n, title: h.m ? h.m + 'x' : '' })));
      }
      function place(k) {
        if (spinning) return;
        LV.audio.unlock();
        const chip = P.getBet(); if (chip == null) return;
        const cap = LV.maxBet(LV.shownBalance());
        if (total() + chip > cap) { LV.sfx.error(); LV.toast((LV.mode() === 'compete' ? 'Max 95% of your chips per spin: ' : 'Not enough chips. You have ') + LV.fmt(cap), 'bad'); return; }
        bets.set(k, (bets.get(k) || 0) + chip); stack.push([k, chip]); LV.sfx.chip();
        lastN = null; lucky = {};
        draw();
        const ch = cells[k].querySelector('.rl-chip'); ch && ch.classList.add('drop');
      }

      // Lightning bolts drawn on a canvas over the table.
      const fxc = el('canvas', { class: 'rl-fx' }); body.append(fxc);
      const bolts = [];
      function bolt(cell) {
        const br = body.getBoundingClientRect(), cr = cell.getBoundingClientRect();
        const x1 = cr.left - br.left + cr.width / 2, y1 = cr.top - br.top + cr.height / 2;
        const x0 = x1 + (LV.rand() - 0.5) * br.width * 0.3, pts = [[x0, -10]], seg = 9;
        for (let i = 1; i < seg; i++) { const f = i / seg; pts.push([x0 + (x1 - x0) * f + (LV.rand() - 0.5) * 34 * (1 - f * 0.6), -10 + (y1 + 10) * f]); }
        pts.push([x1, y1]);
        const forks = [];
        for (let i = 2; i < seg - 1; i += 3) { const [fx0, fy0] = pts[i]; forks.push([[fx0, fy0], [fx0 + (LV.rand() - 0.5) * 60, fy0 + 20 + LV.rand() * 30], [fx0 + (LV.rand() - 0.5) * 90, fy0 + 50 + LV.rand() * 30]]); }
        bolts.push({ pts, forks, t0: performance.now() });
        if (bolts.length === 1) requestAnimationFrame(paintBolts);
      }
      function paintBolts(t) {
        const { c, w, h } = LV.fitCanvas(fxc); c.clearRect(0, 0, w, h);
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i], age = (t - b.t0) / 520; if (age >= 1) { bolts.splice(i, 1); continue; }
          const a = age < 0.15 ? 1 : 1 - (age - 0.15) / 0.85, flick = 0.65 + 0.35 * Math.sin(t / 18);
          if (age < 0.12) { c.fillStyle = `rgba(200,220,255,${0.22 * (1 - age / 0.12)})`; c.fillRect(0, 0, w, h); }
          const line = (pts, lw) => { c.beginPath(); pts.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineWidth = lw; c.stroke(); };
          c.lineCap = c.lineJoin = 'round';
          c.shadowColor = '#7fb4ff'; c.shadowBlur = 24;
          c.strokeStyle = `rgba(120,170,255,${0.55 * a * flick})`; line(b.pts, 9); b.forks.forEach((f) => line(f, 4));
          c.shadowBlur = 0; c.strokeStyle = `rgba(255,255,255,${a})`; line(b.pts, 2.6); b.forks.forEach((f) => line(f, 1.2));
          const [ex, ey] = b.pts[b.pts.length - 1], g = c.createRadialGradient(ex, ey, 0, ex, ey, 46);
          g.addColorStop(0, `rgba(255,240,180,${0.9 * a})`); g.addColorStop(1, 'rgba(255,200,80,0)'); c.fillStyle = g; c.fillRect(ex - 46, ey - 46, 92, 92);
        }
        if (bolts.length) requestAnimationFrame(paintBolts); else c.clearRect(0, 0, w, h);
      }

      let rotW = 0;
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      async function spin() {
        if (spinning || !bets.size) return;
        const stake = total();
        const r = LV.openRound('roulette', stake, null, false);
        if (r.error) { LV.toast(r.error + (/95%|Not enough/.test(r.error) ? '. Remove some chips.' : ''), 'bad'); return; }
        const n = LV.randInt(37), struck = strike();
        let pay = 0; bets.forEach((v, k) => { pay += v * ret(k, n, struck); });
        LV.settle(r, 0, { pay, hold: true });
        spinning = true; lastN = null; lucky = {}; P.lock(true); P.setButton('busy', 'Lightning…', '', false); draw();
        LV.sfx.bet();
        // 1) lightning strikes the table, one number at a time
        board.classList.add('storm');
        await wait(350);
        for (const k of Object.keys(struck)) {
          if (!body.isConnected) { LV.reveal(r.hold); return; }
          lucky[k] = struck[k]; bolt(cells['n' + k]); LV.sfx.thunder(); draw();
          cells['n' + k].classList.add('zapped');
          await wait(480);
        }
        await wait(500);
        board.classList.remove('storm');
        if (!body.isConnected) { LV.reveal(r.hold); return; }
        // 2) the wheel
        P.setButton('busy', 'Spinning…', '', false);
        const strip = overlay.querySelector('.rl-strip'); strip.innerHTML = '';
        Object.keys(struck).forEach((k) => strip.append(el('span', { class: 'rl-zap ' + color(+k) }, el('b', { text: k }), el('i', { text: struck[k] + 'x' }))));
        overlay.classList.add('show'); overlay.querySelector('.rl-result').className = 'rl-result';
        LV.sfx.roll();
        const a = (Math.PI * 2) / 37, i = WHEEL.indexOf(n), pa = -Math.PI / 2 + i * a + a / 2;
        const w0 = rotW, WT = Math.PI * 2 * 2.4, D = Math.PI * 2 * 6 + LV.rand() * Math.PI * 2;
        const t0 = performance.now(), dur = 7000; let lastP = -1, shownRes = false, lastBounce = 0;
        const step = (t) => {
          if (!body.isConnected) { LV.reveal(r.hold); return; }
          const f = Math.min(1, (t - t0) / dur);
          rotW = w0 + WT * (1 - Math.pow(1 - f, 2));
          const L = 0.74, fl = Math.min(1, f / L);
          let rel = pa + D * Math.pow(1 - fl, 2.4);
          const d = Math.max(0, Math.min(1, (f - 0.5) / (L - 0.5))); // 0 on the track, 1 in the pocket
          if (d > 0 && d < 1) rel += a * 1.3 * Math.sin(d * Math.PI * 3) * (1 - d);
          const R0 = 0.885, R1 = 0.6, bounce = d > 0 && d < 1 ? Math.abs(Math.sin(d * Math.PI * 3)) * (1 - d) * 0.09 : 0;
          const rad = R1 + (R0 - R1) * Math.pow(1 - d, 2) + bounce;
          if (d > 0 && d < 1) {
            const b = Math.floor(d * 3); if (b !== lastBounce) { lastBounce = b; LV.sfx.tick(1.1); }
            const pocket = Math.floor((((rel + Math.PI / 2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / a);
            if (pocket !== lastP) { lastP = pocket; LV.sfx.tick(1.5); }
          }
          wheel(rotW, rotW + rel, rad, struck, f >= L ? i : -1, t);
          if (f >= L + 0.04 && !shownRes) {
            shownRes = true;
            const res = overlay.querySelector('.rl-result'), m = struck[n];
            res.innerHTML = ''; res.append(el('b', { text: n }), el('span', { text: m ? m + 'x LIGHTNING' : color(n).toUpperCase() }));
            res.className = 'rl-result in ' + color(n) + (m ? ' zap' : '');
            if (m) LV.sfx.thunder();
          }
          if (f < 1) return requestAnimationFrame(step);
          const h = LV.opt('roulette', 'hist2', []); h.unshift({ n, m: struck[n] || 0 }); LV.opt('roulette', 'hist2', 0, h.slice(0, 20));
          setTimeout(() => {
            overlay.classList.remove('show');
            LV.reveal(r.hold); spinning = false; lastN = n; P.lock(false); draw();
            for (const k in cells) cells[k].classList.remove('zapped');
            if (pay > stake) { LV.celebrate(board, pay / stake); LV.resultBadge(body, true, pay / stake, pay); }
            else if (pay > 0) { LV.sfx.chip(); LV.toast(n + ' ' + color(n) + ': ' + LV.fmt(pay) + ' of your ' + LV.fmt(stake) + ' back', 'info'); }
            else LV.sfx.lose();
          }, 1000);
        };
        requestAnimationFrame(step);
      }
      function wheel(rot, ballA, ballR, struck, landed, now) {
        const { c, w, h } = LV.fitCanvas(cv);
        const R = Math.min(w, h) / 2 - 4, cx = w / 2, cy = h / 2, a = (Math.PI * 2) / 37;
        if (R < 30) return;
        c.clearRect(0, 0, w, h);
        // bowl and rim
        let g = c.createRadialGradient(cx, cy, R * 0.7, cx, cy, R);
        g.addColorStop(0, '#2a1708'); g.addColorStop(0.6, '#6b4220'); g.addColorStop(0.92, '#8a5a2c'); g.addColorStop(1, '#3a210d');
        c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = g; c.fill();
        c.beginPath(); c.arc(cx, cy, R * 0.985, 0, 7); c.strokeStyle = '#e0b25a'; c.lineWidth = Math.max(1.5, R * 0.012); c.stroke();
        // ball track
        g = c.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 0.95);
        g.addColorStop(0, '#0c1020'); g.addColorStop(0.5, '#262d45'); g.addColorStop(1, '#10131f');
        c.beginPath(); c.arc(cx, cy, R * 0.95, 0, Math.PI * 2); c.moveTo(cx + R * 0.8, cy); c.arc(cx, cy, R * 0.8, Math.PI * 2, 0, true); c.fillStyle = g; c.fill('evenodd');
        // deflector diamonds (fixed)
        for (let k = 0; k < 8; k++) {
          const an = k * Math.PI / 4 + Math.PI / 8, dx = cx + Math.cos(an) * R * 0.86, dy = cy + Math.sin(an) * R * 0.86, s = R * 0.035;
          c.save(); c.translate(dx, dy); c.rotate(an); c.beginPath(); c.moveTo(-s * 1.6, 0); c.lineTo(0, -s * 0.7); c.lineTo(s * 1.6, 0); c.lineTo(0, s * 0.7); c.closePath();
          c.fillStyle = '#ffe08a'; c.shadowColor = '#000'; c.shadowBlur = 4; c.fill(); c.restore();
        }
        // rotating part
        c.save(); c.translate(cx, cy); c.rotate(rot);
        const pulse = 0.55 + 0.45 * Math.sin(now / 120);
        WHEEL.forEach((n, i) => {
          const a0 = -Math.PI / 2 + i * a, base = n === 0 ? '#1d9d5c' : REDS.has(n) ? '#d42a45' : '#151a2c';
          c.beginPath(); c.arc(0, 0, R * 0.8, a0, a0 + a); c.arc(0, 0, R * 0.66, a0 + a, a0, true); c.closePath(); c.fillStyle = base; c.fill();
          c.beginPath(); c.arc(0, 0, R * 0.66, a0, a0 + a); c.arc(0, 0, R * 0.53, a0 + a, a0, true); c.closePath();
          c.fillStyle = n === 0 ? '#136b3f' : REDS.has(n) ? '#8e1b2e' : '#0b0e19'; c.fill();
          if (struck[n] || i === landed) {
            c.beginPath(); c.arc(0, 0, R * 0.8, a0, a0 + a); c.arc(0, 0, R * 0.53, a0 + a, a0, true); c.closePath();
            c.fillStyle = i === landed ? 'rgba(255,255,255,.28)' : `rgba(255,201,64,${0.35 * pulse + 0.2})`; c.fill();
            c.strokeStyle = i === landed ? '#fff' : '#ffc940'; c.lineWidth = 2; c.stroke();
          }
          c.save(); c.rotate(a0 + a / 2); c.fillStyle = struck[n] ? '#ffe9a8' : '#fff'; c.font = `700 ${Math.max(8, R * 0.072)}px Orbitron, Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.translate(R * 0.73, 0); c.rotate(Math.PI / 2); c.fillText(n, 0, 0); c.restore();
        });
        c.strokeStyle = '#d8a84a'; c.lineWidth = Math.max(1, R * 0.008);
        for (let k = 0; k < 37; k++) { const an = -Math.PI / 2 + k * a; c.beginPath(); c.moveTo(Math.cos(an) * R * 0.53, Math.sin(an) * R * 0.53); c.lineTo(Math.cos(an) * R * 0.8, Math.sin(an) * R * 0.8); c.stroke(); }
        [0.8, 0.66, 0.53].forEach((k) => { c.beginPath(); c.arc(0, 0, R * k, 0, 7); c.stroke(); });
        // cone and turret
        g = c.createRadialGradient(-R * 0.1, -R * 0.1, R * 0.05, 0, 0, R * 0.53);
        g.addColorStop(0, '#9a6a35'); g.addColorStop(0.7, '#5b3a1d'); g.addColorStop(1, '#2e1c0c');
        c.beginPath(); c.arc(0, 0, R * 0.53, 0, 7); c.fillStyle = g; c.fill();
        for (let k = 0; k < 4; k++) {
          c.save(); c.rotate(k * Math.PI / 2);
          const gg = c.createLinearGradient(-R * 0.03, 0, R * 0.03, 0); gg.addColorStop(0, '#a87a2a'); gg.addColorStop(0.5, '#ffe08a'); gg.addColorStop(1, '#a87a2a');
          c.fillStyle = gg; c.fillRect(-R * 0.025, -R * 0.36, R * 0.05, R * 0.36);
          c.beginPath(); c.arc(0, -R * 0.38, R * 0.045, 0, 7); c.fill(); c.restore();
        }
        g = c.createRadialGradient(-R * 0.03, -R * 0.03, 1, 0, 0, R * 0.12); g.addColorStop(0, '#fff3c4'); g.addColorStop(1, '#b8862e');
        c.beginPath(); c.arc(0, 0, R * 0.11, 0, 7); c.fillStyle = g; c.fill();
        c.restore();
        // gloss
        g = c.createLinearGradient(cx - R, cy - R, cx + R * 0.4, cy + R * 0.4); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
        c.beginPath(); c.arc(cx, cy, R * 0.95, 0, 7); c.fillStyle = g; c.fill();
        // ball with shadow
        const br = R * ballR, bx = cx + Math.cos(ballA) * br, by = cy + Math.sin(ballA) * br, rb = Math.max(4, R * 0.034);
        c.beginPath(); c.arc(bx + rb * 0.4, by + rb * 0.5, rb, 0, 7); c.fillStyle = 'rgba(0,0,0,.45)'; c.fill();
        const bg = c.createRadialGradient(bx - rb * 0.4, by - rb * 0.4, rb * 0.1, bx, by, rb);
        bg.addColorStop(0, '#fff'); bg.addColorStop(0.6, '#e4e8f4'); bg.addColorStop(1, '#8b93ad');
        c.beginPath(); c.arc(bx, by, rb, 0, 7); c.fillStyle = bg; c.fill();
      }
      draw();
      const unbind = LV.bindSpace(P.btn);
      return { destroy() { unbind(); ro.disconnect(); endDrag(0, 0, true); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); }, canLeave: () => !spinning };
    },
  });
})();
