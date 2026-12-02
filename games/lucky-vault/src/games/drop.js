// PEG DROP: a ball falls through rows of pegs, bouncing left or right with
// equal chance on each row, and lands in a slot with a multiplier.
// Landing slot k (0..n) has binomial chance C(n,k) / 2^n. The tables below were
// tuned so the expected return is just under 99% (exact value shown in Rules).
(function () {
  const { el } = LV;
  const TABLES = {
    8: { low: [5.7, 2.7, 1.4, 0.7, 0.6], medium: [13, 3.7, 1.3, 0.6, 0.4], high: [29, 5, 1.2, 0.3, 0.2] },
    12: { low: [10, 6.1, 3.3, 1.8, 1.1, 0.7, 0.5], medium: [33, 12, 4.7, 2.1, 1, 0.5, 0.4], high: [170, 31, 7, 1.8, 0.6, 0.3, 0.2] },
    16: { low: [16, 10, 6.5, 3.8, 2.2, 1.4, 1, 0.7, 0.5], medium: [110, 39, 15, 6.4, 3, 1.4, 0.8, 0.5, 0.4], high: [1000, 180, 39, 9.8, 2.9, 1, 0.5, 0.3, 0.2] },
  };
  const RISKS = ['low', 'medium', 'high'];
  function table(n, risk) { const half = TABLES[n][risk]; return [...half, ...half.slice(0, n / 2).reverse()]; } // symmetric, n+1 slots
  function comb(n, k) { let c = 1; for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i; return c; }
  function rtp(n, risk) { const t = table(n, risk); let s = 0; for (let k = 0; k <= n; k++) s += (comb(n, k) / Math.pow(2, n)) * t[k]; return s; }
  const ICON = '<svg viewBox="0 0 96 96"><g fill="#c9d2ef">' + [[48, 18], [38, 32], [58, 32], [28, 46], [48, 46], [68, 46], [18, 60], [38, 60], [58, 60], [78, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6"/>`).join('') + '</g><rect x="8" y="72" width="16" height="14" rx="4" fill="#ff4d63"/><rect x="26" y="72" width="14" height="14" rx="4" fill="#ff9d1a"/><rect x="42" y="72" width="12" height="14" rx="4" fill="#ffc940"/><rect x="56" y="72" width="14" height="14" rx="4" fill="#ff9d1a"/><rect x="72" y="72" width="16" height="14" rx="4" fill="#ff4d63"/><circle cx="43" cy="39" r="6" fill="#2fd8ff"/><circle cx="43" cy="39" r="6" fill="none" stroke="#fff" stroke-width="1.5" opacity=".6"/></svg>';

  function slotColor(m) {
    if (m >= 100) return ['#ff2d55', '#ff6b85'];
    if (m >= 10) return ['#ff4d4d', '#ff8a6b'];
    if (m >= 3) return ['#ff7a1a', '#ffab5c'];
    if (m >= 1) return ['#ffb020', '#ffd36b'];
    return ['#e0c030', '#f3e08a'];
  }

  LV.register({
    id: 'drop', name: 'Peg Drop', color: '#2fd8ff', glow: '#0f4a5a55', cashout: false, max: '1,000x',
    tag: 'Drop balls through the pegs and land on big edge multipliers.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Pick a risk level and the number of peg rows, set your bet and press <b>Drop ball</b>.</li>
      <li>The ball bounces left or right (50/50) at every row and lands in a slot. You win <b>bet × that slot's multiplier</b>.</li>
      <li>Middle slots are the most likely and pay less than your bet. Edge slots are rare and pay big.</li>
      <li>You can drop several balls at once. Each ball is its own bet, settled the moment it is dropped.</li></ul>
      <h3>Return by setting</h3>
      <table><tr><th>Rows</th>${RISKS.map((r) => `<th>${r[0].toUpperCase() + r.slice(1)}</th>`).join('')}</tr>
      ${[8, 12, 16].map((n) => `<tr><td>${n}</td>${RISKS.map((r) => `<td>${(rtp(n, r) * 100).toFixed(2)}%<br><small>max ${table(n, r)[0]}x</small></td>`).join('')}</tr>`).join('')}</table>
      <p>Slot <i>k</i> of <i>n</i> rows is reached with chance <code>C(n,k) ÷ 2ⁿ</code>. With 16 rows the outer slot hits about once in 65,536 drops.</p>`,

    mount({ root, body }) {
      let risk = LV.opt('drop', 'risk', 'medium'), rows = LV.opt('drop', 'rows', 12);
      const balls = []; const hits = new Map(); // slot -> time of last hit
      const P = LV.betPanel('drop', { onAction: drop });
      root.prepend(P.el);
      P.setButton('bet', 'Drop ball');
      const segR = LV.segmented('Risk', RISKS.map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) })), risk, (v) => { if (balls.length) { segR.setValue(risk); return LV.toast('Wait for the balls to land', 'info'); } risk = v; LV.opt('drop', 'risk', 0, v); info(); });
      const segN = LV.segmented('Rows', [8, 12, 16].map((n) => ({ value: n, label: String(n) })), rows, (v) => { if (balls.length) { segN.setValue(rows); return LV.toast('Wait for the balls to land', 'info'); } rows = v; LV.opt('drop', 'rows', 0, v); info(); });
      P.opts.append(segR, segN);
      P.rows([{ k: 'max', label: 'Top multiplier', cls: 'gold' }, { k: 'rtp', label: 'Return to player' }, { k: 'live', label: 'Balls in play' }]);
      function info() { P.set('max', LV.fmtMult(table(rows, risk)[0])); P.set('rtp', (rtp(rows, risk) * 100).toFixed(2) + '%'); P.set('live', String(balls.length)); }
      info();

      const cv = el('canvas', { class: 'drop-cv' });
      body.append(cv);
      let geo = null;
      function geometry(w, h) {
        const n = rows, top = 26, binH = Math.max(26, Math.min(40, h * 0.07));
        const s = Math.min((w - 20) / (n + 2), (h - top - binH - 24) / (n + 0.5));
        return { n, s, top, cx: w / 2, binY: top + n * s + 6, binH, pegR: Math.max(2.2, s * 0.09), ballR: Math.max(4, s * 0.24) };
      }
      const pegPos = (g, i, j) => [g.cx + (j - (i + 2) / 2) * g.s, g.top + i * g.s];

      function drop() {
        if (balls.length >= 12) { LV.toast('Too many balls in play', 'info'); return; }
        const bet = P.getBet(); if (bet == null) return;
        const r = LV.openRound('drop', bet, null, false);
        if (r.error) { LV.toast(r.error, 'bad'); return; }
        const path = Array.from({ length: rows }, () => LV.randInt(2)); // 1 = right
        const k = path.reduce((a, b) => a + b, 0);
        const m = table(rows, risk)[k];
        LV.settle(r, m, { hold: true });
        balls.push({ r, path, k, m, t: 0, speed: 0.105 + Math.random() * 0.01, jitter: (Math.random() - 0.5) * 0.3 });
        LV.sfx.bet(); P.lock(true); P.btn.disabled = false; info();
        segR.querySelectorAll('button').forEach((b) => (b.disabled = true)); segN.querySelectorAll('button').forEach((b) => (b.disabled = true));
      }
      function land(b) {
        LV.reveal(b.r.hold); hits.set(b.k, performance.now());
        if (b.m >= 1) { if (b.m >= 3) LV.celebrate(null, b.m); else LV.sfx.chip(); }
        else LV.sfx.peg(0.6);
        if (b.m >= 10) { LV.resultBadge(body, true, b.m, b.r.pay); const rc = cv.getBoundingClientRect(); const g = geo; LV.fx.burst(rc.left + g.cx + (b.k - g.n / 2) * g.s, rc.top + g.binY, { count: 50, up: true, speed: 10 }); }
      }
      const stop = LV.loop((dt, now) => {
        const { c, w, h } = LV.fitCanvas(cv);
        const g = (geo = geometry(w, h));
        c.clearRect(0, 0, w, h);
        // pegs
        c.fillStyle = '#c9d2ef';
        for (let i = 0; i < g.n; i++) for (let j = 0; j < i + 3; j++) { const [x, y] = pegPos(g, i, j); c.beginPath(); c.arc(x, y, g.pegR, 0, 7); c.fill(); }
        // slots
        const t = table(g.n, risk);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        for (let k = 0; k <= g.n; k++) {
          const x = g.cx + (k - g.n / 2) * g.s, hit = hits.get(k), age = hit ? (now - hit) / 300 : 9;
          const bounce = age < 1 ? Math.sin(age * Math.PI) * 6 : 0;
          const [c1, c2] = slotColor(t[k]);
          const bw = g.s * 0.9, y = g.binY + bounce;
          const grd = c.createLinearGradient(0, y, 0, y + g.binH); grd.addColorStop(0, c2); grd.addColorStop(1, c1);
          c.fillStyle = grd; rr(c, x - bw / 2, y, bw, g.binH, 6); c.fill();
          c.fillStyle = '#0006'; c.fillRect(x - bw / 2 + 3, y + g.binH - 4, bw - 6, 3);
          c.fillStyle = '#2a1300'; c.font = `700 ${Math.max(8, Math.min(14, g.s * 0.3))}px Orbitron, Arial`;
          const label = t[k] >= 100 ? t[k] + '' : t[k] + (g.s > 34 ? 'x' : '');
          c.fillText(label, x, y + g.binH / 2 + 1);
          if (age < 1) { c.fillStyle = `rgba(255,255,255,${0.5 * (1 - age)})`; rr(c, x - bw / 2, y, bw, g.binH, 6); c.fill(); }
        }
        // balls
        for (let bi = balls.length - 1; bi >= 0; bi--) {
          const b = balls[bi];
          b.t += dt / b.speed;
          const seg = Math.floor(b.t), f = b.t - seg;
          if (seg >= g.n + 1) { balls.splice(bi, 1); land(b); info(); continue; }
          // positions: start above row 0, then on each peg row, then slot
          const posAt = (i) => {
            if (i < 0) return [g.cx, g.top - g.s * 0.9];
            let k = 0; for (let q = 0; q < i; q++) k += b.path[q];
            if (i >= g.n) return [g.cx + (k - g.n / 2) * g.s, g.binY + g.binH * 0.3];
            return [g.cx + (k - i / 2) * g.s, g.top + i * g.s - g.pegR - g.ballR];
          };
          const [ax, ay] = posAt(seg - 1), [bx, by] = posAt(seg);
          const hop = seg === 0 ? 0 : g.s * 0.35;
          const x = ax + (bx - ax) * f, y = ay + (by - ay) * f * f - hop * Math.sin(f * Math.PI) * (1 - f);
          if (!b.ticked || b.ticked !== seg) { b.ticked = seg; if (seg > 0 && seg <= g.n) LV.sfx.peg(1 + seg / g.n * 0.5); }
          const grd = c.createRadialGradient(x - g.ballR * 0.3, y - g.ballR * 0.3, 1, x, y, g.ballR);
          grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.4, '#7fe9ff'); grd.addColorStop(1, '#1aa8d8');
          c.shadowColor = '#2fd8ff'; c.shadowBlur = 12; c.fillStyle = grd; c.beginPath(); c.arc(x, y, g.ballR, 0, 7); c.fill(); c.shadowBlur = 0;
        }
        if (!balls.length && P.locked) { P.lock(false); segR.querySelectorAll('button').forEach((x) => (x.disabled = false)); segN.querySelectorAll('button').forEach((x) => (x.disabled = false)); }
      });
      const unbind = LV.bindSpace(P.btn);
      return { destroy() { stop(); unbind(); LV.revealAll(); }, canLeave: () => true };
    },
  });
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
})();
