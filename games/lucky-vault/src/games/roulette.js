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
      document.body.append(trash);
      // The bin sits over the Spin button (unused while dragging), never over the table.
      function placeTrash() {
        const vh = innerHeight, vw = innerWidth;
        const vis = (r) => r.width > 40 && r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw;
        let r = P.btn.getBoundingClientRect();
        if (!vis(r)) r = hist.getBoundingClientRect();
        if (!vis(r)) { const b = body.getBoundingClientRect(); r = { left: b.left + 8, width: b.width - 16, top: Math.max(4, b.top - 52), height: 48 }; }
        Object.assign(trash.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: Math.max(44, r.height) + 'px' });
      }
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
        cells[k].classList.add('lifted'); board.classList.add('dragging'); placeTrash(); trash.classList.add('show');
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
        prevBall = null; const t0 = performance.now(), dur = 7000; let lastP = -1, shownRes = false, lastBounce = 0;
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
      // Realistic wheel: wooden bowl and cone, polished track, chrome frets and turret.
      // The bowl and the rotor are drawn once per size and reused every frame.
      let wcache = null, prevBall = null;
      const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      function grain(x, r0, r1, base, light, dark, seed, n) {
        const r = rng(seed);
        x.save(); x.beginPath(); x.arc(0, 0, r1, 0, Math.PI * 2); x.arc(0, 0, r0, 0, Math.PI * 2, true); x.clip();
        x.fillStyle = base; x.fillRect(-r1, -r1, r1 * 2, r1 * 2);
        for (let k = 0; k < n; k++) {
          const rad = r0 + (r1 - r0) * r(), ox = (r() - 0.5) * r1 * 0.02, oy = (r() - 0.5) * r1 * 0.02;
          x.beginPath(); x.ellipse(ox, oy, rad, rad * (1 + (r() - 0.5) * 0.012), r() * 6, 0, Math.PI * 2);
          x.strokeStyle = r() < 0.55 ? dark : light; x.globalAlpha = 0.05 + r() * 0.2; x.lineWidth = 0.4 + r() * r1 * 0.006; x.stroke();
        }
        x.restore();
      }
      function chrome(x, x0, y0, x1, y1) {
        const g = x.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, '#6d7486'); g.addColorStop(0.35, '#f4f6fb'); g.addColorStop(0.55, '#a9b0c2'); g.addColorStop(1, '#4a5062');
        return g;
      }
      function buildWheel(R, dpr) {
        const S = Math.ceil(R * 2 * dpr) + 2, a = (Math.PI * 2) / 37;
        const mk = () => { const o = document.createElement('canvas'); o.width = o.height = S; const x = o.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, S / 2, S / 2); return [o, x]; };
        // ---- fixed bowl
        const [bowl, b] = mk();
        grain(b, R * 0.95, R, '#4a2410', '#a8643a', '#1c0b03', 11, 90);
        let g = b.createRadialGradient(0, 0, R * 0.95, 0, 0, R); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.35, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(255,220,170,.08)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
        b.beginPath(); b.arc(0, 0, R, 0, 7); b.arc(0, 0, R * 0.95, 0, 7, true); b.fillStyle = g; b.fill();
        b.beginPath(); b.arc(0, 0, R * 0.952, 0, 7); b.strokeStyle = '#d9b46a'; b.lineWidth = R * 0.008; b.stroke();
        // ball track: polished lighter wood, sloping down toward the rotor
        grain(b, R * 0.8, R * 0.95, '#6b3a1c', '#c98a55', '#2a1205', 23, 120);
        g = b.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 0.95);
        g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(0.28, 'rgba(0,0,0,.25)'); g.addColorStop(0.6, 'rgba(255,230,190,.06)'); g.addColorStop(0.9, 'rgba(0,0,0,.15)'); g.addColorStop(1, 'rgba(0,0,0,.6)');
        b.beginPath(); b.arc(0, 0, R * 0.95, 0, 7); b.arc(0, 0, R * 0.8, 0, 7, true); b.fillStyle = g; b.fill();
        // deflectors (chrome diamonds), alternating along and across the track
        for (let k = 0; k < 8; k++) {
          const an = k * Math.PI / 4 + Math.PI / 8, s = R * 0.03;
          b.save(); b.rotate(an); b.translate(R * 0.845, 0); if (k % 2) b.rotate(Math.PI / 2);
          b.beginPath(); b.moveTo(-s * 1.7, 0); b.lineTo(0, -s * 0.75); b.lineTo(s * 1.7, 0); b.lineTo(0, s * 0.75); b.closePath();
          b.shadowColor = 'rgba(0,0,0,.7)'; b.shadowBlur = R * 0.02; b.shadowOffsetX = R * 0.006; b.shadowOffsetY = R * 0.01;
          b.fillStyle = chrome(b, -s, -s, s, s); b.fill(); b.restore();
        }
        // ---- rotor (turns with the wheel)
        const [rotor, x] = mk();
        WHEEL.forEach((n, i) => {
          const a0 = -Math.PI / 2 + i * a, mid = a0 + a / 2;
          const col = n === 0 ? ['#25b56c', '#11683d'] : REDS.has(n) ? ['#e0344f', '#8c1426'] : ['#2a3044', '#0b0d15'];
          // number ring, glossy toward the outside
          const gg = x.createRadialGradient(0, 0, R * 0.66, 0, 0, R * 0.8); gg.addColorStop(0, col[1]); gg.addColorStop(0.55, col[0]); gg.addColorStop(1, col[1]);
          x.beginPath(); x.arc(0, 0, R * 0.8, a0, a0 + a); x.arc(0, 0, R * 0.66, a0 + a, a0, true); x.closePath(); x.fillStyle = gg; x.fill();
          // pocket floor, shaded at the outer wall
          const pg = x.createRadialGradient(0, 0, R * 0.53, 0, 0, R * 0.66); pg.addColorStop(0, col[0]); pg.addColorStop(0.7, col[1]); pg.addColorStop(1, '#000');
          x.beginPath(); x.arc(0, 0, R * 0.66, a0, a0 + a); x.arc(0, 0, R * 0.53, a0 + a, a0, true); x.closePath(); x.fillStyle = pg; x.fill();
          x.save(); x.rotate(mid); x.translate(R * 0.73, 0); x.rotate(Math.PI / 2);
          x.font = `700 ${Math.max(7, R * 0.066)}px Orbitron, Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
          x.fillStyle = 'rgba(0,0,0,.5)'; x.fillText(n, R * 0.004, R * 0.006); x.fillStyle = '#fbf6ea'; x.fillText(n, 0, 0); x.restore();
        });
        // thin gold dividers in the number ring
        x.strokeStyle = '#caa055'; x.lineWidth = Math.max(0.6, R * 0.005);
        for (let k = 0; k < 37; k++) { const an = -Math.PI / 2 + k * a; x.beginPath(); x.moveTo(Math.cos(an) * R * 0.66, Math.sin(an) * R * 0.66); x.lineTo(Math.cos(an) * R * 0.8, Math.sin(an) * R * 0.8); x.stroke(); }
        // raised chrome frets between pockets
        for (let k = 0; k < 37; k++) {
          const an = -Math.PI / 2 + k * a, fw = R * 0.014;
          x.save(); x.rotate(an);
          x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = R * 0.012; x.shadowOffsetY = R * 0.006;
          x.fillStyle = chrome(x, 0, -fw, 0, fw); x.fillRect(R * 0.53, -fw / 2, R * 0.135, fw); x.restore();
        }
        // metal rings around the pockets and the numbers
        [[0.665, 0.014], [0.53, 0.012], [0.8, 0.012]].forEach(([k, lw]) => {
          x.beginPath(); x.arc(0, 0, R * k, 0, 7); x.strokeStyle = chrome(x, -R, -R, R, R); x.lineWidth = R * lw; x.stroke();
        });
        // turned wooden cone
        grain(x, 0, R * 0.525, '#5a2e14', '#b5743f', '#1e0c03', 37, 70);
        g = x.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.525); g.addColorStop(0, 'rgba(255,220,170,.18)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
        x.beginPath(); x.arc(0, 0, R * 0.525, 0, 7); x.fillStyle = g; x.fill();
        // chrome turret: four arms with knobs and a domed centre
        x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = R * 0.03; x.shadowOffsetX = R * 0.01; x.shadowOffsetY = R * 0.018;
        for (let k = 0; k < 4; k++) {
          x.save(); x.rotate(k * Math.PI / 2 + Math.PI / 4);
          x.fillStyle = chrome(x, -R * 0.03, 0, R * 0.03, 0);
          x.beginPath(); x.moveTo(-R * 0.03, 0); x.lineTo(-R * 0.012, -R * 0.33); x.lineTo(R * 0.012, -R * 0.33); x.lineTo(R * 0.03, 0); x.closePath(); x.fill();
          const kg = x.createRadialGradient(-R * 0.012, -R * 0.36, 1, 0, -R * 0.35, R * 0.04); kg.addColorStop(0, '#fff'); kg.addColorStop(0.5, '#b9c0d0'); kg.addColorStop(1, '#505668');
          x.beginPath(); x.arc(0, -R * 0.35, R * 0.036, 0, 7); x.fillStyle = kg; x.fill(); x.restore();
        }
        g = x.createRadialGradient(-R * 0.035, -R * 0.04, 1, 0, 0, R * 0.12); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#d5dae6'); g.addColorStop(0.8, '#7a8194'); g.addColorStop(1, '#3d4252');
        x.beginPath(); x.arc(0, 0, R * 0.105, 0, 7); x.fillStyle = g; x.fill(); x.restore();
        x.beginPath(); x.arc(0, 0, R * 0.045, 0, 7); x.fillStyle = chrome(x, -R * 0.05, -R * 0.05, R * 0.05, R * 0.05); x.fill();
        return { R, dpr, S, bowl, rotor };
      }
      function wheel(rot, ballA, ballR, struck, landed, now) {
        const { c, w, h } = LV.fitCanvas(cv);
        const R = Math.min(w, h) / 2 - 4, cx = w / 2, cy = h / 2, a = (Math.PI * 2) / 37;
        if (R < 30) return;
        const dpr = cv.width / w;
        if (!wcache || wcache.R !== R || wcache.dpr !== dpr) wcache = buildWheel(R, dpr);
        const D = wcache.S / dpr;
        c.clearRect(0, 0, w, h);
        c.drawImage(wcache.bowl, cx - D / 2, cy - D / 2, D, D);
        c.save(); c.translate(cx, cy); c.rotate(rot);
        c.drawImage(wcache.rotor, -D / 2, -D / 2, D, D);
        const pulse = 0.55 + 0.45 * Math.sin(now / 120);
        WHEEL.forEach((n, i) => {
          if (!struck[n] && i !== landed) return;
          const a0 = -Math.PI / 2 + i * a;
          c.beginPath(); c.arc(0, 0, R * 0.8, a0, a0 + a); c.arc(0, 0, R * 0.53, a0 + a, a0, true); c.closePath();
          c.fillStyle = i === landed ? 'rgba(255,255,255,.26)' : `rgba(255,201,64,${0.3 * pulse + 0.15})`; c.fill();
          c.strokeStyle = i === landed ? '#fff' : '#ffc940'; c.lineWidth = 2; c.stroke();
        });
        c.restore();
        // fixed light from the top left: soft shine across the rotor and a shadow cast by the rim
        let g = c.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.05, cx - R * 0.3, cy - R * 0.3, R * 1.1);
        g.addColorStop(0, 'rgba(255,248,230,.22)'); g.addColorStop(0.45, 'rgba(255,248,230,.04)'); g.addColorStop(1, 'rgba(0,0,0,.28)');
        c.beginPath(); c.arc(cx, cy, R * 0.8, 0, 7); c.fillStyle = g; c.fill();
        // ball, with a soft shadow and a short blur trail when it is fast
        const br = R * ballR, bx = cx + Math.cos(ballA) * br, by = cy + Math.sin(ballA) * br, rb = Math.max(3.5, R * 0.03);
        if (prevBall && Math.hypot(bx - prevBall[0], by - prevBall[1]) > rb * 0.8 && Math.hypot(bx - prevBall[0], by - prevBall[1]) < R) {
          for (let k = 1; k <= 4; k++) { const f = k / 5; c.beginPath(); c.arc(bx + (prevBall[0] - bx) * f, by + (prevBall[1] - by) * f, rb * (1 - f * 0.25), 0, 7); c.fillStyle = `rgba(235,240,250,${0.22 * (1 - f)})`; c.fill(); }
        }
        prevBall = [bx, by];
        const sg = c.createRadialGradient(bx + rb * 0.5, by + rb * 0.7, 0, bx + rb * 0.5, by + rb * 0.7, rb * 1.5);
        sg.addColorStop(0, 'rgba(0,0,0,.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        c.beginPath(); c.arc(bx + rb * 0.5, by + rb * 0.7, rb * 1.5, 0, 7); c.fillStyle = sg; c.fill();
        const bg = c.createRadialGradient(bx - rb * 0.35, by - rb * 0.4, rb * 0.05, bx, by, rb);
        bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.45, '#eef0f6'); bg.addColorStop(0.85, '#aab1c4'); bg.addColorStop(1, '#6f7790');
        c.beginPath(); c.arc(bx, by, rb, 0, 7); c.fillStyle = bg; c.fill();
        c.beginPath(); c.arc(bx - rb * 0.35, by - rb * 0.4, rb * 0.22, 0, 7); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill();
      }
      draw();
      const unbind = LV.bindSpace(P.btn);
      return { destroy() { unbind(); ro.disconnect(); endDrag(0, 0, true); trash.remove(); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); }, canLeave: () => !spinning };
    },
  });
})();
