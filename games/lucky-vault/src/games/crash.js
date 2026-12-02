// MULTIPLIER (crash): a rocket climbs while the multiplier grows. Cash out
// before it crashes. The crash point C is drawn when you bet:
//   C = floor(99 / (1 - u)) / 100, u uniform in [0, 1)   (1% of rounds bust at 1.00x)
// so P(C >= x) = 0.99 / x for any x >= 1.01. Cashing out (or auto cash out) at x
// therefore returns exactly 99% on average. The multiplier grows as e^(0.12·t).
(function () {
  const { el } = LV;
  const K = 0.12, DELAY = 900, CAP = 10000;
  const mAt = (sec) => Math.max(1, Math.floor(Math.exp(K * Math.max(0, sec)) * 100 + 1e-9) / 100);
  const tAt = (m) => Math.log(m) / K;
  const ICON = '<svg viewBox="0 0 96 96"><defs><linearGradient id="crA" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ffc940" stop-opacity="0"/><stop offset="1" stop-color="#ffc940"/></linearGradient></defs><path d="M8 86 Q50 82 78 22" fill="none" stroke="url(#crA)" stroke-width="6" stroke-linecap="round"/><g transform="translate(74 24) rotate(40)"><path d="M0-16c6 4 7 14 5 22H-5C-7-2-6-12 0-16z" fill="#eef2ff"/><circle cx="0" cy="-5" r="3" fill="#4d8dff"/><path d="M-5 2l-5 7h5zM5 2l5 7H5z" fill="#ff4d63"/><path d="M-3 7h6l-3 9z" fill="#ffb020"/></g><text x="10" y="34" font-family="Arial Black,Arial" font-weight="900" font-size="22" fill="#1fe07f">2.4x</text></svg>';

  function drawCrashPoint() { const u = LV.rand(); const c = Math.floor(99 / (1 - u)) / 100; return Math.min(CAP, Math.max(1, c)); }

  LV.register({
    id: 'crash', name: 'Multiplier', color: '#ffc940', glow: '#5a3c0f44', cashout: true, max: '10,000x',
    tag: 'Watch the multiplier climb and cash out before it crashes.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Set your bet and press <b>Bet</b>. The rocket launches and the multiplier starts at 1.00x and keeps rising.</li>
      <li>Press <b>Cash out</b> (or Space) at any moment to win <b>bet × current multiplier</b>.</li>
      <li>The rocket can crash at any moment. If it crashes before you cash out, you lose the bet.</li>
      <li><b>Auto cash out</b> collects for you the moment the multiplier reaches your target.</li>
      <li>The crash point is fixed the moment you bet. 1% of rounds crash instantly at 1.00x.</li></ul>
      <h3>Odds</h3>
      <p>The chance the rocket reaches <i>x</i> is <code>0.99 ÷ x</code>: 2x happens 49.5% of the time, 10x 9.9%, 100x 0.99%. The highest possible multiplier is 10,000x.</p>
      <table><tr><th>Cash out at</th><th>Chance to reach</th></tr>${[1.5, 2, 3, 5, 10, 50, 100].map((x) => `<tr><td>${x.toFixed(2)}x</td><td>${(99 / x).toFixed(2)}%</td></tr>`).join('')}</table>
      <h3>Leaving mid-flight</h3><p>You cannot leave the game while your rocket is in the air. If the page is closed or reloaded, the flight keeps going by the clock: come back before it crashes and you can still cash out. If it crashes while you are away, the round is lost, unless your auto cash out target was reached first, in which case it pays at that target.</p>
      <h3>Return</h3><p>99% return to player (1% house edge) for every cash out target.</p>`,

    // A flight keeps going by the clock while you are away. Once its crash
    // time has passed it is settled: at the auto cash out target if that was
    // reached, otherwise lost.
    recover() {
      const r = LV.activeRound('crash'); if (!r) return;
      const d = r.data;
      if (Date.now() < d.t0 + tAt(d.c) * 1000) return; // still flying: can be resumed
      const win = d.auto && d.auto <= d.c;
      const pay = LV.settle(r, win ? d.auto : 0);
      setTimeout(() => LV.toast(win ? 'Your last Multiplier round auto cashed out at ' + LV.fmtMult(d.auto) + ' (+' + LV.fmt(pay) + ')' : 'Your last Multiplier round crashed at ' + LV.fmtMult(d.c) + ' while you were away', win ? 'good' : 'info', 4200), 600);
      pushHist(d.c);
    },

    mount({ root, body }) {
      let r = null, state = 'idle', cashed = null, crashAt = 0, ff = 1, simT = 0, lastReal = 0;
      let autoOn = LV.opt('crash', 'autoOn', false), autoVal = LV.opt('crash', 'auto', 2);
      const P = LV.betPanel('crash', { onAction: action });
      root.prepend(P.el);
      const autoInput = el('input', { class: 'num-input', type: 'text', inputmode: 'decimal', value: autoVal.toFixed(2), 'aria-label': 'Auto cash out' });
      const sw = el('button', { class: 'switch' + (autoOn ? ' on' : ''), 'aria-label': 'Auto cash out on/off', onclick: () => { autoOn = !autoOn; sw.classList.toggle('on', autoOn); LV.opt('crash', 'autoOn', 0, autoOn); LV.sfx.click(); info(); } });
      autoInput.addEventListener('focus', () => autoInput.select());
      autoInput.addEventListener('change', () => {
        let v = parseFloat(autoInput.value); if (!isFinite(v)) v = 2;
        v = LV.clamp(Math.floor(v * 100) / 100, 1.01, CAP); autoVal = v; autoInput.value = v.toFixed(2); LV.opt('crash', 'auto', 0, v); info();
      });
      P.opts.append(el('div', { class: 'field' },
        el('div', { class: 'toggle-row' }, el('label', { class: 'field-label', text: 'Auto cash out' }), sw),
        el('div', { class: 'num-box' }, autoInput, el('span', { class: 'suffix', text: 'x' }))));
      P.rows([{ k: 'mult', label: 'Multiplier', cls: 'gold' }, { k: 'cash', label: 'Cash out', cls: 'green' }, { k: 'chance', label: 'Auto win chance' }]);

      body.style.containerType = 'size';
      const cv = el('canvas', { class: 'crash-cv' });
      const big = el('div', { class: 'crash-big' }, el('div', { class: 'cb-mult', text: '1.00x' }), el('div', { class: 'cb-sub', text: 'Place a bet to launch' }));
      const hist = el('div', { class: 'crash-hist' });
      body.append(cv, big, hist);
      function drawHist() { hist.innerHTML = ''; (LV.opt('crash', 'hist', [])).slice(0, 12).forEach((c) => hist.append(el('span', { class: 'pill ' + (c >= 2 ? 'win' : c >= 1.2 ? 'push' : 'loss'), text: LV.fmtMult(c) }))); }
      drawHist();

      function info() {
        P.set('chance', autoOn ? (99 / autoVal).toFixed(2) + '%' : 'Off');
      }
      function setIdle() {
        state = 'idle'; r = null; cashed = null; P.lock(false); P.setButton('bet', 'Bet'); info();
        P.set('mult', '1.00x'); P.set('cash', '-');
      }
      function action() {
        if (state === 'flying' || state === 'countdown') return cashOut();
        if (state !== 'idle') return;
        autoInput.dispatchEvent(new Event('change'));
        const bet = P.getBet(); if (bet == null) return;
        const res = LV.openRound('crash', bet, { c: drawCrashPoint(), auto: autoOn ? autoVal : null, t0: Date.now() + DELAY }, true);
        if (res.error) { LV.toast(res.error, 'bad'); return; }
        r = res; state = 'countdown'; cashed = null; crashAt = 0; ff = 1; simT = -DELAY / 1000; lastReal = performance.now();
        LV.sfx.bet(); P.lock(true);
        P.setButton('cashout', 'Cash out', 'Launching…', false);
        big.className = 'crash-big'; big.querySelector('.cb-sub').textContent = 'Launching…';
      }
      function realSec() { return (Date.now() - r.data.t0) / 1000; }
      function cashOut() {
        if (!r || r.done || state !== 'flying') return;
        const d = r.data;
        let m = mAt(realSec());
        if (d.auto && d.auto <= Math.min(m, d.c)) m = d.auto; // auto target was already passed
        if (m > d.c) { crash(); return; } // it already crashed this instant
        if (m < 1.01) return;
        win(m);
      }
      function win(m) {
        const pay = LV.settle(r, m);
        if (pay == null) return;
        cashed = { m, pay, t: tAt(m) };
        ff = 6; // fast forward the rest of the flight
        P.setButton('busy', 'Cashed out ' + LV.fmtMult(m), '+' + LV.fmt(pay), false);
        P.set('cash', LV.fmt(pay));
        big.classList.add('won'); big.querySelector('.cb-sub').textContent = 'You won ' + LV.fmt(pay);
        LV.celebrate(P.btn, m); LV.resultBadge(body, true, m, pay);
      }
      function crash() {
        if (state === 'crashed') return;
        state = 'crashed'; crashAt = performance.now();
        const c = r.data.c;
        if (!r.done) { LV.settle(r, 0); LV.sfx.boom(); } else LV.sfx.lose();
        pushHist(c); drawHist();
        big.className = 'crash-big crashed' + (cashed ? ' won' : '');
        big.querySelector('.cb-mult').textContent = LV.fmtMult(c);
        big.querySelector('.cb-sub').textContent = cashed ? 'Crashed. You cashed out at ' + LV.fmtMult(cashed.m) : 'Crashed!';
        tip && boom(tip.x, tip.y);
        P.lock(false); P.setButton('bet', 'Bet'); r = null; state = 'idle';
        P.set('mult', LV.fmtMult(c)); P.set('cash', cashed ? LV.fmt(cashed.pay) : '-');
      }
      let tip = null; const sparks = [];
      function boom(x, y) {
        const rc = cv.getBoundingClientRect();
        LV.fx.burst(rc.left + x, rc.top + y, { count: 40, colors: ['#ff4d63', '#ffb020', '#ffe07a', '#ffffff'], kind: 'spark', speed: 9 });
      }

      const stop = LV.loop((dt, now) => {
        if (r && (state === 'countdown' || state === 'flying')) {
          // simulated time follows real time, faster after a cash out
          const realDt = (now - lastReal) / 1000; lastReal = now;
          if (!cashed) simT = realSec(); else simT += realDt * ff;
          if (state === 'countdown' && simT >= 0) { state = 'flying'; LV.sfx.launch(); big.querySelector('.cb-sub').textContent = ''; }
          const d = r.data;
          if (state === 'flying') {
            if (!cashed && d.auto && d.auto <= d.c && mAt(simT) >= d.auto) win(d.auto);
            if (simT >= tAt(d.c)) { simT = tAt(d.c); crash(); }
          }
          if (r && !r.done && state === 'flying') {
            const m = mAt(simT);
            P.setButton('cashout', 'Cash out', LV.fmt(LV.payout(r.bet, m)), m >= 1.01);
            P.set('mult', LV.fmtMult(m)); P.set('cash', LV.fmt(LV.payout(r.bet, m)));
          }
          if (state === 'flying' || state === 'countdown') {
            const m = mAt(simT);
            big.querySelector('.cb-mult').textContent = LV.fmtMult(m);
            if (Math.floor(m * 10) !== Math.floor(mAt(simT - dt * ff) * 10)) LV.sfx.tick(1 + Math.min(1, (m - 1) / 10));
          }
        }
        render(now);
      });

      function render(now) {
        const { c, w, h } = LV.fitCanvas(cv);
        c.clearRect(0, 0, w, h);
        const padL = 46, padB = 28, padT = 50, padR = 24;
        const gw = w - padL - padR, gh = h - padT - padB;
        const flying = r && (state === 'flying' || state === 'countdown');
        const showT = flying || (crashAt && now - crashAt < 5000) ? Math.max(0, simT) : 0;
        const maxT = Math.max(8, showT * 1.15);
        const maxM = Math.max(2, Math.exp(K * showT) * 1.15);
        const X = (t) => padL + (t / maxT) * gw, Y = (m) => padT + gh - ((m - 1) / (maxM - 1)) * gh;
        // grid
        c.strokeStyle = '#ffffff10'; c.lineWidth = 1; c.fillStyle = '#8e9bc4'; c.font = '600 12px Rajdhani, Arial'; c.textAlign = 'right'; c.textBaseline = 'middle';
        const stepM = niceStep((maxM - 1) / 4);
        for (let m = 1; m <= maxM + 1e-9; m += stepM) { const y = Y(m); c.beginPath(); c.moveTo(padL, y); c.lineTo(w - padR, y); c.stroke(); c.fillText(m.toFixed(m < 10 ? 1 : 0) + 'x', padL - 6, y); }
        c.textAlign = 'center'; c.textBaseline = 'top';
        const stepT = niceStep(maxT / 5);
        for (let t = 0; t <= maxT + 1e-9; t += stepT) { const x = X(t); c.fillText(Math.round(t) + 's', x, h - padB + 8); }
        if (showT <= 0) { tip = { x: X(0), y: Y(1) }; drawRocket(c, X(0), Y(1), -Math.PI / 4, now, flying); return; }
        // curve
        const pts = []; const n = 80;
        for (let i = 0; i <= n; i++) { const t = (showT * i) / n; pts.push([X(t), Y(Math.exp(K * t))]); }
        const crashed = !flying;
        const col = crashed ? '#ff4d63' : cashed ? '#1fe07f' : '#ffc940';
        const g = c.createLinearGradient(0, padT, 0, padT + gh); g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00');
        c.beginPath(); c.moveTo(pts[0][0], Y(1)); pts.forEach((p) => c.lineTo(p[0], p[1])); c.lineTo(pts[n][0], Y(1)); c.closePath(); c.fillStyle = g; c.fill();
        c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round'; c.shadowColor = col; c.shadowBlur = 14; c.stroke(); c.shadowBlur = 0;
        if (cashed && cashed.t <= showT) {
          const x = X(cashed.t), y = Y(Math.exp(K * cashed.t));
          c.fillStyle = '#1fe07f'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill();
          c.fillStyle = '#04210f'; c.font = '700 13px Rajdhani, Arial'; c.textAlign = 'center';
          const label = '+' + LV.fmt(cashed.pay); const tw = c.measureText(label).width + 14;
          c.fillStyle = '#1fe07f'; roundRect(c, x - tw / 2, y - 34, tw, 22, 8); c.fill();
          c.fillStyle = '#04210f'; c.textBaseline = 'middle'; c.fillText(label, x, y - 23);
        }
        const [tx, ty] = pts[n], [px, py] = pts[n - 2];
        tip = { x: tx, y: ty };
        if (!crashed) drawRocket(c, tx, ty, Math.atan2(ty - py, tx - px), now, true);
      }
      function drawRocket(c, x, y, ang, now, lit) {
        c.save(); c.translate(x, y); c.rotate(ang + Math.PI / 2);
        if (lit) { const f = 10 + Math.sin(now / 40) * 4; const g = c.createLinearGradient(0, 8, 0, 14 + f); g.addColorStop(0, '#ffe07a'); g.addColorStop(1, '#ff4d6300'); c.fillStyle = g; c.beginPath(); c.moveTo(-5, 8); c.lineTo(5, 8); c.lineTo(0, 16 + f); c.closePath(); c.fill(); }
        c.fillStyle = '#eef2ff'; c.beginPath(); c.moveTo(0, -18); c.bezierCurveTo(8, -10, 8, 2, 6, 9); c.lineTo(-6, 9); c.bezierCurveTo(-8, 2, -8, -10, 0, -18); c.fill();
        c.fillStyle = '#4d8dff'; c.beginPath(); c.arc(0, -5, 3.4, 0, 7); c.fill();
        c.fillStyle = '#ff4d63'; c.beginPath(); c.moveTo(-6, 2); c.lineTo(-11, 11); c.lineTo(-5, 9); c.fill(); c.beginPath(); c.moveTo(6, 2); c.lineTo(11, 11); c.lineTo(5, 9); c.fill();
        c.restore();
      }

      setIdle(); P.set('mult', '1.00x');
      LV.games.find((g) => g.id === 'crash').recover();
      if (LV.activeRound('crash')) { // resume a flight that is still in the air
        r = LV.activeRound('crash'); cashed = null; ff = 1; lastReal = performance.now(); simT = realSec();
        state = simT < 0 ? 'countdown' : 'flying'; P.lock(true);
        if (r.data.auto) { autoOn = true; autoVal = r.data.auto; sw.classList.add('on'); autoInput.value = autoVal.toFixed(2); info(); }
        LV.toast('Your rocket is still flying!', 'info');
      }
      const unbind = LV.bindSpace(P.btn);
      return {
        destroy() { stop(); unbind(); },
        canLeave: () => !(r && !r.done),
        get leaveMsg() { return 'Your rocket is in the air. Cash out or wait for the crash first.'; },
      };
    },
  });

  function pushHist(c) { const h = LV.opt('crash', 'hist', []); h.unshift(c); LV.opt('crash', 'hist', 0, h.slice(0, 20)); }
  function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x))); const n = x / p; return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p; }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
})();
