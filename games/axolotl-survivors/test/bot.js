// Test helper for the browser: a bot that plays the game, plus fast-forward. Not shipped.
// URL options: ?bot=avg|good|novice  &ff=SECONDS (skip ahead)  &seed=N  &save=JSON  &stage=ID  &char=ID  &pick=0 (leave cards open)
(function () {
  const AX = window.AX, G = AX.G, q = new URLSearchParams(location.search);
  const T = (window.TEST = { q, bot: q.get('bot'), log: [] });
  if (q.get('save')) { try { localStorage.setItem('axolotl-survivors-v1', q.get('save')); } catch (e) {} } else if (q.get('fresh')) { try { localStorage.removeItem('axolotl-survivors-v1'); } catch (e) {} }
  let seed = +(q.get('seed') || 7);
  const rng = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const cfgs = { novice: { react: 0.35, noise: 0.22, see: 120, greed: 0.6, dash: 0.2 }, avg: { react: 0.22, noise: 0.12, see: 150, greed: 0.8, dash: 0.6 }, good: { react: 0.08, noise: 0.03, see: 190, greed: 1, dash: 1 } };
  let timer = 0, wander = 0, bx = 0, by = 0;
  T.think = function (dt) {
    const cfg = cfgs[T.bot]; if (!cfg || !G.p || G.state !== 'play') return;
    timer -= dt;
    if (timer <= 0) {
      timer = cfg.react;
      const p = G.p; let fx = 0, fy = 0, close = 0, urgent = false;
      G.grid.query(p.x, p.y, cfg.see + G.maxR, (e) => { if (e.dead) return; const dx = p.x - e.x, dy = p.y - e.y, d = Math.max(4, Math.hypot(dx, dy) - e.r); if (d > cfg.see) return; const w = (e.boss || e.elite ? 3 : 1) * 900 / (d * d); fx += (dx / d) * w; fy += (dy / d) * w; if (d < 46) close++; });
      for (const s of G.eshots) { const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy); if (d < cfg.see * 0.8) { const w = 500 / (d * d + 30); fx += (dx / d) * w; fy += (dy / d) * w; } }
      for (const t of G.teles) {
        if (t.type === 'circle') { const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy) || 1; if (d < t.r + 30) { fx += (dx / d) * 6; fy += (dy / d) * 6; urgent = true; } }
        else { const rx = p.x - t.x, ry = p.y - t.y, along = rx * t.dx + ry * t.dy, side = rx * -t.dy + ry * t.dx; if (along > -20 && along < t.len + 40 && Math.abs(side) < t.w + 30) { const sg = side >= 0 ? 1 : -1; fx += -t.dy * sg * 6; fy += t.dx * sg * 6; urgent = true; } }
      }
      const danger = Math.hypot(fx, fy); let gx = 0, gy = 0, bd = 320 * 320;
      for (const o of G.pickups) { const dx = o.x - p.x, dy = o.y - p.y, d2 = dx * dx + dy * dy, pri = o.kind === 'chest' ? 0.15 : o.kind === 'xp' ? 1 : 0.5; if (d2 * pri < bd) { bd = d2 * pri; gx = dx; gy = dy; } }
      const gl = Math.hypot(gx, gy); let mx, my;
      if (gl > 0 && danger < 1.2 / cfg.greed) { mx = gx / gl + fx * 0.6; my = gy / gl + fy * 0.6; } else if (danger > 0.02) { mx = fx; my = fy; } else { wander += (rng() - 0.5) * 0.8; mx = Math.cos(wander); my = Math.sin(wander); }
      if (rng() < cfg.noise) { const a = rng() * 6.28; mx = Math.cos(a); my = Math.sin(a); }
      const l = Math.hypot(mx, my) || 1; bx = mx / l; by = my / l;
      if ((close >= 3 || urgent) && rng() < cfg.dash) AX.input.dash = true;
    }
    AX.input.x = bx; AX.input.y = by;
  };
  T.pick = function () {
    if (G.state === 'levelup' && q.get('pick') !== '0') {
      const p = G.p, score = (c) => (c.kind === 'evo' ? 100 : c.kind === 'weapon' && !c.isNew ? 50 + c.level : c.kind === 'weapon' ? (p.weapons.length < 4 ? 45 : 20) : c.kind === 'passive' ? 30 : 1);
      let best = 0, bs = -1; G.choices.forEach((c, i) => { const s = score(c) + rng() * 8; if (s > bs) { bs = s; best = i; } });
      AX.Game.choose(best);
    }
    if (G.state === 'chest' && q.get('pick') !== '0') AX.Game.closeChest();
  };
  // Run the rules ahead without drawing. Returns the game time reached.
  T.ff = function (seconds) {
    const end = G.t + seconds; let guard = 0;
    while (G.t < end && G.state !== 'dead' && G.state !== 'dying' && G.state !== 'victory' && guard++ < 200000) { T.pick(); T.think(1 / 30); AX.Game.step(1 / 30); if (q.get('god')) G.p.hp = G.p.maxHp; }
    return G.t;
  };
  // hook the real loop: the bot steers after the normal controls are read
  const step = AX.Game.step;
  AX.Game.step = function (dt) { if (T.bot) { T.think(dt); T.pick(); if (q.get('god') && G.p) G.p.hp = G.p.maxHp; } return step(dt); };
  // ?stage= / ?char= start a run there straight away (unlocks are ignored: test page only)
  if (q.get('stage') || q.get('char')) {
    const iv = setInterval(() => {
      if (!AX.Main || AX.Main.mode === 'boot') return;
      clearInterval(iv);
      const S = AX.S(); if (q.get('stage')) S.stage = q.get('stage'); if (q.get('char')) { S.char = q.get('char'); if (!S.chars.includes(S.char)) S.chars.push(S.char); }
      S.plays = Math.max(1, S.plays); T.did = false; AX.Main.play();
    }, 30);
  }
  // one fast-forward per page load, on the run that is still current when the timer fires
  let ffTimer = 0;
  AX.on('start', () => { if (q.get('ff') && !T.did) { clearTimeout(ffTimer); ffTimer = setTimeout(() => { T.did = true; AX.Main.started = true; T.ff(+q.get('ff')); }, 50); } });
})();
