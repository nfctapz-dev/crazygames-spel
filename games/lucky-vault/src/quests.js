// Levels and daily quests (Classic mode only).
// XP comes from rounds played, not from the size of the bet, so free refills
// cannot buy levels: 10 XP per round, +5 when the round wins.
// Three quests a day (new set at local midnight). Each pays XP and chips once
// claimed. Every level-up pays chips too. All quest and level chips are free
// chips and count as bonus in the wallet check.
(function () {
  const Q = (LV.quests = {});
  const XP_ROUND = 10, XP_WIN = 5;
  Q.need = (lvl) => 100 + 50 * lvl;                 // XP from level lvl to lvl + 1
  Q.levelChips = (lvl) => 50000 * lvl;              // 500 × the new level
  const TITLES = [[1, 'Rookie'], [3, 'Regular'], [6, 'Card Shark'], [10, 'High Roller'], [15, 'Vault Boss'], [25, 'Legend']];
  Q.title = (lvl) => TITLES.filter(([l]) => lvl >= l).pop()[1];
  const pick = (a) => a[LV.randInt(a.length)];
  const name = (id) => (LV.games.find((g) => g.id === id) || { name: id }).name;

  // Quest kinds. Each makes one quest with its own target and reward tier (0-2).
  const KINDS = {
    play: () => { const g = pick(LV.games).id, n = pick([5, 8, 10]); return { k: 'play', g, n, tier: n >= 10 ? 1 : 0 }; },
    win: () => { const n = pick([3, 5, 8]); return { k: 'win', n, tier: n >= 8 ? 1 : 0 }; },
    wingame: () => { const g = pick(['blackjack', 'roulette', 'dice', 'hilo', 'mines']), n = pick([2, 3, 4]); return { k: 'win', g, n, tier: 1 }; },
    mult: () => { const x = pick([3, 5, 10, 25]); return { k: 'mult', x, n: 1, tier: x >= 10 ? 2 : x >= 5 ? 1 : 0 }; },
    cash: () => { const g = pick(LV.games.filter((x) => x.cashout)).id, n = pick([3, 5]); return { k: 'cash', g, n, tier: n >= 5 ? 1 : 0 }; },
    variety: () => { const n = pick([3, 4, 5]); return { k: 'variety', n, tier: n >= 5 ? 1 : 0, seen: [] }; },
    streak: () => { const n = pick([2, 3, 4]); return { k: 'streak', n, tier: n >= 4 ? 2 : n >= 3 ? 1 : 0, run: 0 }; },
  };
  const REWARD = [{ xp: 150, chips: 50000 }, { xp: 250, chips: 100000 }, { xp: 400, chips: 200000 }];
  Q.text = (q) => ({
    play: 'Play ' + q.n + ' rounds of ' + name(q.g),
    win: 'Win ' + q.n + ' rounds' + (q.g ? ' of ' + name(q.g) : ''),
    mult: 'Win a round at ' + q.x + 'x or more',
    cash: 'Cash out ' + q.n + ' times in ' + name(q.g),
    variety: 'Play ' + q.n + ' different games',
    streak: 'Win ' + q.n + ' rounds in a row',
  })[q.k];

  function prog() {
    const S = LV.state();
    if (!S.prog) S.prog = { lvl: 1, xp: 0, day: '', quests: [] };
    const P = S.prog;
    if (P.day !== LV.dayKey()) {
      const kinds = Object.keys(KINDS), chosen = [];
      while (chosen.length < 3) { const k = pick(kinds); if (!chosen.includes(k) && !(k === 'wingame' && chosen.includes('win'))) chosen.push(k); }
      P.quests = chosen.map((k) => { const q = KINDS[k](); return Object.assign(q, REWARD[q.tier], { got: 0, done: false, claimed: false }); });
      P.day = LV.dayKey();
      LV.save();
    }
    return P;
  }
  Q.state = () => (LV.mode() === 'classic' ? prog() : null);
  Q.claimable = () => { const P = Q.state(); return P ? P.quests.filter((q) => q.done && !q.claimed).length : 0; };

  // A round counts once its result is on screen, so a quest or level-up never
  // gives away the outcome during an animation.
  const waiting = new Map();
  function show(items) {
    items.forEach((it, i) => setTimeout(() => {
      if (it.t === 'quest') { LV.toast('Quest complete: ' + it.text + '. Claim it in the lobby.', 'good', 3200); LV.sfx.gem(8); }
      else { LV.toast('Level ' + it.lvl + '! +' + LV.fmt(it.chips) + ' chips' + (it.title ? ' · New title: ' + it.title : ''), 'good', 3600); LV.sfx.bigwin(); LV.fx.burstAt(document.getElementById('balancePill'), { count: 50, up: false, speed: 8 }); }
    }, i * 700));
  }
  LV.on('revealed', (id) => { const r = waiting.get(id); if (r) { waiting.delete(id); count(r); } });

  function addXp(P, xp) {
    const S = LV.state(), ups = [];
    P.xp += xp;
    while (P.xp >= Q.need(P.lvl)) {
      P.xp -= Q.need(P.lvl); P.lvl++;
      const chips = Q.levelChips(P.lvl), before = Q.title(P.lvl - 1), after = Q.title(P.lvl);
      S.balance += chips; S.bonus = (S.bonus || 0) + chips;
      ups.push({ t: 'level', lvl: P.lvl, chips, title: before !== after ? after : null });
    }
    return ups;
  }

  LV.on('round', (r) => { if (r.hold) waiting.set(r.hold, r); else count(r); });
  function count(r) {
    if (LV.mode() !== 'classic') return;
    const P = prog(), win = r.pay > r.bet, g = LV.games.find((x) => x.id === r.game) || {};
    const out = [];
    for (const q of P.quests) {
      if (q.done) { if (q.k === 'streak') q.run = win ? q.run + 1 : 0; continue; }
      let hit = false;
      if (q.k === 'play') hit = r.game === q.g;
      else if (q.k === 'win') hit = win && (!q.g || r.game === q.g);
      else if (q.k === 'mult') hit = win && r.mult >= q.x;
      else if (q.k === 'cash') hit = r.game === q.g && g.cashout && r.pay > 0;
      else if (q.k === 'variety') { if (!q.seen.includes(r.game)) { q.seen.push(r.game); hit = true; } }
      else if (q.k === 'streak') { q.run = win ? q.run + 1 : 0; q.got = Math.max(q.got, Math.min(q.n, q.run)); }
      if (hit) q.got = Math.min(q.n, q.got + 1);
      if (q.got >= q.n) { q.done = true; out.push({ t: 'quest', text: Q.text(q) }); }
    }
    const ups = addXp(P, XP_ROUND + (win ? XP_WIN : 0));
    LV.save();
    if (ups.length) LV.emit('balance', { refill: true });
    show(out.concat(ups)); LV.emit('quests');
  }

  Q.claim = function (i) {
    if (LV.mode() !== 'classic') return null;
    const P = prog(), q = P.quests[i], S = LV.state();
    if (!q || !q.done || q.claimed) return null;
    q.claimed = true;
    S.balance += q.chips; S.bonus = (S.bonus || 0) + q.chips;
    const ups = addXp(P, q.xp);
    LV.save(); LV.emit('balance', { refill: true });
    show(ups); LV.emit('quests');
    return q;
  };
})();
