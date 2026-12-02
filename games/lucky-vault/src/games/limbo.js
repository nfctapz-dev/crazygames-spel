// LIMBO: set a target multiplier, then a random result is drawn.
// Result R = floor(99 / (1 - u)) / 100 (minimum 1.00), so P(R >= T) = 0.99 / T.
// You win bet × T when R >= T: a 99% return for any target.
(function () {
  const { el } = LV;
  const MAX = 1000000;
  const ICON = '<svg viewBox="0 0 96 96"><rect x="10" y="24" width="76" height="48" rx="12" fill="#121b31" stroke="#1fe07f" stroke-width="3"/><text x="48" y="58" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="24" fill="#1fe07f">7.77x</text><path d="M48 6l8 12H40z" fill="#ffc940"/><path d="M48 90l8-12H40z" fill="#ffc940" opacity=".5"/></svg>';

  LV.register({
    id: 'limbo', name: 'Limbo', color: '#1fe07f', glow: '#0f5a3a44', cashout: false, max: '1,000,000x',
    tag: 'Name your target multiplier. Beat it to win.',
    icon: ICON,
    rules: () => `
      <h3>How to play</h3>
      <ul><li>Set a <b>target multiplier</b> (1.01x to 1,000,000x) or a win chance, then press <b>Play</b>.</li>
      <li>A random result multiplier is drawn. If it is <b>equal to or higher than</b> your target, you win <b>bet × target</b>. Otherwise you lose the bet.</li>
      <li>Each round is settled instantly, so there is nothing to cash out.</li></ul>
      <h3>Odds</h3>
      <p>Win chance = <code>99% ÷ target</code>. A 2x target wins 49.5% of the time, 10x wins 9.9%, 100x wins 0.99%.</p>
      <h3>Return</h3><p>99% return to player (1% house edge) for any target.</p>`,

    mount({ root, body }) {
      let target = LV.opt('limbo', 'target', 2), busy = false;
      const P = LV.betPanel('limbo', { onAction: play, onBetChange: () => info() });
      root.prepend(P.el); P.setButton('bet', 'Play');
      const tIn = el('input', { class: 'num-input', type: 'text', inputmode: 'decimal', 'aria-label': 'Target multiplier' });
      const cIn = el('input', { class: 'num-input', type: 'text', inputmode: 'decimal', 'aria-label': 'Win chance' });
      [tIn, cIn].forEach((i) => i.addEventListener('focus', () => i.select()));
      P.opts.append(
        el('div', { class: 'field' }, el('label', { class: 'field-label', text: 'Target multiplier' }), el('div', { class: 'num-box' }, tIn, el('span', { class: 'suffix', text: 'x' }))),
        el('div', { class: 'field' }, el('label', { class: 'field-label', text: 'Win chance' }), el('div', { class: 'num-box' }, cIn, el('span', { class: 'suffix', text: '%' }))),
        el('div', { class: 'quick' }, ...[1.5, 2, 5, 10, 100].map((v) => el('button', { class: 'mini-btn', text: v + 'x', onclick: () => { setTarget(v); LV.sfx.click(); } }))));
      P.rows([{ k: 'win', label: 'Payout on win', cls: 'green' }]);
      function setTarget(v, from) {
        if (!isFinite(v)) v = 2;
        target = LV.clamp(Math.floor(v * 100 + 1e-7) / 100, 1.01, MAX); LV.opt('limbo', 'target', 0, target);
        if (from !== 't') tIn.value = target.toFixed(2);
        if (from !== 'c') cIn.value = (99 / target).toFixed(4).replace(/\.?0+$/, '');
        info(); tgt.textContent = 'Target ' + LV.fmtMult(target);
      }
      tIn.addEventListener('change', () => setTarget(parseFloat(tIn.value)));
      cIn.addEventListener('change', () => { const c = LV.clamp(parseFloat(cIn.value) || 49.5, 99 / MAX, 98.02); setTarget(99 / c); });
      function info() { P.set('win', LV.fmt(LV.payout(P.betPreview(), target))); }

      body.style.containerType = 'size';
      const num = el('div', { class: 'limbo-num', text: '1.00x' });
      const tgt = el('div', { class: 'limbo-target' });
      const rocket = el('div', { class: 'limbo-rise' });
      body.append(el('div', { class: 'limbo' }, rocket, num, tgt));
      setTarget(target);

      function play() {
        if (busy) return;
        tIn.blur(); cIn.blur();
        const bet = P.getBet(); if (bet == null) return;
        const T = target;
        const r = LV.openRound('limbo', bet, null, false);
        if (r.error) { LV.toast(r.error, 'bad'); return; }
        const u = LV.rand(); const R = LV.clamp(Math.floor(99 / (1 - u)) / 100, 1, MAX);
        const won = R >= T;
        LV.settle(r, won ? T : 0, { hold: true });
        busy = true; P.lock(true); P.setButton('busy', 'Playing…', '', false); LV.sfx.bet();
        num.className = 'limbo-num rolling'; rocket.classList.remove('go'); void rocket.offsetWidth; rocket.classList.add('go');
        const t0 = performance.now(), dur = Math.min(1100, 450 + Math.log10(R) * 220);
        const step = (t) => {
          const f = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - f, 3);
          const v = Math.exp(Math.log(R) * e);
          num.textContent = LV.fmtMult(v);
          if (f < 1 && num.isConnected) return requestAnimationFrame(step);
          num.textContent = LV.fmtMult(R);
          LV.reveal(r.hold); busy = false; P.lock(false); P.setButton('bet', 'Play');
          num.className = 'limbo-num ' + (won ? 'win' : 'loss');
          if (won) { LV.celebrate(num, T); } else LV.sfx.lose();
        };
        requestAnimationFrame(step);
      }
      const unbind = LV.bindSpace(P.btn);
      return { destroy: unbind, canLeave: () => true };
    },
  });
})();
