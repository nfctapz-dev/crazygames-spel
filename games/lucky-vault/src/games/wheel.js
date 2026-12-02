// WHEEL: spin a 20-segment wheel. Every segment is equally likely; you win
// bet × the segment's multiplier. Each layout's multipliers add up to 19.8,
// so the average payout is 19.8 / 20 = 0.99 (99% return).
(function () {
  const { el } = LV;
  const LAYOUT = {
    low: [1.1, 1.2, 1.1, 0, 1.1, 1.1, 1.2, 1.1, 0, 1.1, 1.8, 1.1, 1.2, 1.1, 0, 1.1, 1.1, 1.2, 1.1, 1.1],
    medium: [0, 1.2, 0, 1.5, 0, 2, 0, 1.2, 0, 3, 0, 1.2, 0, 1.5, 0, 2, 0, 1.2, 0, 5],
    high: [19.8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
  const COLORS = { 0: '#26314f', 1.1: '#3d6bd9', 1.2: '#1fbf6a', 1.5: '#9b6bff', 1.8: '#ffc940', 2: '#ff9d1a', 3: '#ff4d63', 5: '#2fd8ff', 19.8: '#ffc940' };
  const ICON = '<svg viewBox="0 0 96 96"><circle cx="48" cy="52" r="38" fill="#121b31" stroke="#ffc940" stroke-width="4"/>' +
    Array.from({ length: 10 }, (_, i) => { const a0 = (i / 10) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / 10) * Math.PI * 2 - Math.PI / 2; const c = ['#3d6bd9', '#26314f', '#1fbf6a', '#26314f', '#ff9d1a', '#26314f', '#9b6bff', '#26314f', '#ff4d63', '#26314f'][i];
      return `<path d="M48 52 L${48 + 34 * Math.cos(a0)} ${52 + 34 * Math.sin(a0)} A34 34 0 0 1 ${48 + 34 * Math.cos(a1)} ${52 + 34 * Math.sin(a1)}Z" fill="${c}"/>`; }).join('') +
    '<circle cx="48" cy="52" r="9" fill="#ffc940"/><path d="M40 6h16l-8 14z" fill="#fff"/></svg>';

  LV.register({
    id: 'wheel', name: 'Wheel', color: '#ff9d1a', glow: '#5a3a0f44', cashout: false, max: '19.80x',
    tag: 'Spin the wheel of multipliers. Pick your risk.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Choose a risk level, set your bet and press <b>Spin</b>.</li>
      <li>The wheel has 20 equal segments. Where the pointer stops is your multiplier: you win <b>bet × multiplier</b>. A 0.00x segment loses the bet.</li>
      <li>Each spin is settled instantly, so there is nothing to cash out.</li></ul>
      <h3>Segments</h3>
      ${Object.entries(LAYOUT).map(([k, l]) => `<p><b>${k[0].toUpperCase() + k.slice(1)}:</b> ${summary(l).map(([m, n]) => `${m.toFixed(2)}x × ${n}`).join(', ')}</p>`).join('')}
      <h3>Return</h3><p>Each layout's multipliers add up to 19.8 over 20 segments: 99% return to player (1% house edge).</p>`,

    mount({ root, body }) {
      let risk = LV.opt('wheel', 'risk', 'medium'), spinning = false, rot = 0;
      const P = LV.betPanel('wheel', { onAction: spin });
      root.prepend(P.el); P.setButton('bet', 'Spin');
      const seg = LV.segmented('Risk', ['low', 'medium', 'high'].map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) })), risk, (v) => { risk = v; LV.opt('wheel', 'risk', 0, v); legend(); });
      P.opts.append(seg);
      P.rows([{ k: 'max', label: 'Top multiplier', cls: 'gold' }, { k: 'chance', label: 'Chance to win' }]);
      body.style.containerType = 'size';
      const cv = el('canvas', { class: 'wheel-cv' });
      const center = el('div', { class: 'wheel-center', text: '' });
      const leg = el('div', { class: 'wheel-legend' });
      body.append(el('div', { class: 'wheel-wrap' }, el('div', { class: 'wheel-box' }, cv, el('div', { class: 'wheel-pointer' }), center), leg));
      let lastIdx = -1;
      function legend() {
        const l = LAYOUT[risk];
        leg.innerHTML = '';
        summary(l).forEach(([m, n]) => leg.append(el('div', { class: 'wl', style: { '--c': COLORS[m] } }, el('b', { text: LV.fmtMult(m) }), el('span', { text: (n / 20 * 100).toFixed(0) + '%' }))));
        P.set('max', LV.fmtMult(Math.max(...l))); P.set('chance', (l.filter((m) => m > 0).length / 20 * 100).toFixed(0) + '%');
        draw();
      }
      function draw(hl = -1) {
        const { c, w, h } = LV.fitCanvas(cv);
        const R = Math.min(w, h) / 2 - 6, cx = w / 2, cy = h / 2, l = LAYOUT[risk], a = (Math.PI * 2) / l.length;
        if (R < 20) return;
        c.clearRect(0, 0, w, h);
        c.save(); c.translate(cx, cy); c.rotate(rot);
        c.beginPath(); c.arc(0, 0, R + 4, 0, 7); c.fillStyle = '#0a1124'; c.fill();
        l.forEach((m, i) => {
          const a0 = -Math.PI / 2 + i * a, a1 = a0 + a;
          c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a0 + 0.012, a1 - 0.012); c.closePath();
          c.fillStyle = COLORS[m]; c.globalAlpha = hl < 0 || hl === i ? 1 : 0.4; c.fill(); c.globalAlpha = 1;
          c.save(); c.rotate(a0 + a / 2); c.fillStyle = m === 0 ? '#5b688f' : m >= 1.8 && m < 3 ? '#2a1300' : '#fff';
          c.font = `700 ${Math.max(9, R * 0.075)}px Orbitron, Arial`; c.textAlign = 'right'; c.textBaseline = 'middle';
          if (m > 0) c.fillText(m + 'x', R - 8, 0); c.restore();
        });
        c.beginPath(); c.arc(0, 0, R * 0.36, 0, 7); c.fillStyle = '#0d1426'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ffc940'; c.stroke();
        c.restore();
      }
      function spin() {
        if (spinning) return;
        const bet = P.getBet(); if (bet == null) return;
        const l = LAYOUT[risk];
        const r = LV.openRound('wheel', bet, null, false);
        if (r.error) { LV.toast(r.error, 'bad'); return; }
        const k = LV.randInt(l.length), m = l[k];
        LV.settle(r, m, { hold: true });
        spinning = true; P.lock(true); P.setButton('busy', 'Spinning…', '', false); center.textContent = ''; center.className = 'wheel-center';
        LV.sfx.bet();
        const a = (Math.PI * 2) / l.length, from = rot;
        const base = -(k + 0.5) * a + (LV.rand() - 0.5) * a * 0.7;
        let to = base; while (to < from + Math.PI * 2 * 5) to += Math.PI * 2;
        const t0 = performance.now(), dur = 3600;
        const step = (t) => {
          const f = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - f, 4);
          rot = from + (to - from) * e;
          const idx = Math.floor((((-rot) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / a);
          if (idx !== lastIdx) { lastIdx = idx; LV.sfx.tick(1.2); }
          if (!cv.isConnected) { LV.reveal(r.hold); return; }
          draw(f >= 1 ? k : -1);
          if (f < 1) return requestAnimationFrame(step);
          rot = rot % (Math.PI * 2);
          LV.reveal(r.hold); spinning = false; P.lock(false); P.setButton('bet', 'Spin');
          center.textContent = LV.fmtMult(m); center.className = 'wheel-center ' + (m >= 1 ? 'win' : 'loss');
          if (m > 0) { LV.celebrate(m >= 1.5 ? cv : null, m); } else LV.sfx.lose();
          setTimeout(() => { if (!spinning) draw(); }, 1600);
        };
        requestAnimationFrame(step);
      }
      legend();
      const ro = new ResizeObserver(() => { if (!spinning) draw(); }); ro.observe(cv);
      const unbind = LV.bindSpace(P.btn);
      return { destroy() { unbind(); ro.disconnect(); }, canLeave: () => true };
    },
  });
  function summary(l) { const m = new Map(); l.forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return [...m.entries()].sort((a, b) => a[0] - b[0]); }
})();
