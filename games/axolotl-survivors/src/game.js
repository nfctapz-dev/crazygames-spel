// The run: player, enemies, spawning, pickups, levelling, bosses. No drawing and no DOM in here,
// so the same code runs in the browser and in the headless balance tests.
(function () {
  const AX = (typeof window !== 'undefined' ? window : globalThis).AX;
  const D = AX.D, R = AX.R, TAU = AX.TAU, clamp = AX.clamp;
  const noop = () => {};
  const stub = () => new Proxy({}, { get: () => noop });
  AX.fx = AX.fx || stub();   // replaced by render.js
  AX.sfx = AX.sfx || stub(); // replaced by audio.js
  AX.input = AX.input || { x: 0, y: 0, dash: false };

  const G = (AX.G = { state: 'idle', view: { w: 1032, h: 580 }, cap: 300, enemies: [], shots: [], eshots: [], pickups: [], zones: [], teles: [] });
  let uid = 1, p = null;

  // ---------------------------------------------------------------- start
  function start(opts) {
    const stage = D.stage(opts.stage), ch = D.char(opts.char);
    if (opts.seed != null) R.seed(opts.seed); else R.seed((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    Object.assign(G, {
      state: 'play', stage, charId: ch.id, t: 0, clock: 0, kills: 0, coins: 0, chests: 0, elites: 0, evos: [], bossesKilled: [], cleared: false, endless: false,
      enemies: [], shots: [], eshots: [], pickups: [], zones: [], teles: [], boss: null, bossFight: false, bossWarn: 0, victoryT: 0, deathT: 0, pending: 0, choices: null,
      grid: new AX.Grid(64), maxR: 20, waveT: stage.waves.map(() => 0), evIdx: 0, events: stage.events.slice().sort((a, b) => a.t - b.t), cam: { x: 0, y: 0 },
      base: AX.save.baseStats(ch.id), dmgTaken: 0, dmgBy: {}, lastHit: '', loop: 0, hearts: 0, fillT: 0,
    });
    p = G.p = { x: 0, y: 0, r: D.player.r, hp: 1, maxHp: 0, face: 1, aimX: 1, aimY: 0, iframes: 0, dashT: 0, dashCd: 0, dashX: 1, dashY: 0, level: 1, xp: 0, xpNext: D.xpNeed(1),
      weapons: [], passives: [], stats: null, hurtT: 0, moving: false, animT: 0, rerolls: 0, revives: 0, speed: 0, pickup: 0, healAcc: 0 };
    recalc();
    p.rerolls = G.base.rerolls; p.revives = G.base.revives;
    addWeapon(ch.weapon);
    p.hp = p.maxHp;
    // a few fish are already in sight, so there is something to shoot at from the first second
    for (let i = 0; i < D.tune.pre; i++) { const a = (i / D.tune.pre) * TAU + R.range(-0.3, 0.3), d = R.range(0.62, 0.86); spawn(stage.waves[0][2], Math.cos(a) * d * G.view.w / 2, Math.sin(a) * d * G.view.h / 2); }
    AX.emit('start');
  }

  function recalc() {
    const s = Object.assign({}, G.base);
    for (const ps of p.passives) { const d = D.passive(ps.id); if (d.mul) s[d.stat] *= Math.pow(d.mul, ps.level); else s[d.stat] += d.add * ps.level; }
    p.stats = s;
    const old = p.maxHp;
    p.maxHp = Math.round(D.player.maxHp * s.maxHp);
    if (old && p.maxHp > old) p.hp += p.maxHp - old;
    p.speed = D.player.speed * s.speed; p.pickup = D.player.pickup * s.magnet;
    for (const w of p.weapons) w.s = AX.W.stats(w);
  }
  G.recalc = recalc;

  function addWeapon(id) {
    const w = { id, def: D.weapon(id), level: 1, evolved: false, t: 0.5, slot: p.weapons.length, total: 0, q: 0, qt: 0, st: {}, s: null };
    p.weapons.push(w); w.s = AX.W.stats(w); AX.W.init(w);
    return w;
  }

  // ---------------------------------------------------------------- difficulty over time
  const hpTime = (t) => { const m = t / 60; return 1 + m * D.tune.hpA + m * m * D.tune.hpB + m * m * m * D.tune.hpC; };
  // Contact damage grows with time. The opening is extra soft so a first-time player has room to learn.
  const dmgTime = (t) => (D.tune.dmg0 + (t / 60) * D.tune.dmgA) * clamp(D.tune.soft0 + t / D.tune.softT, 0, 1);
  const spawnMul = (t) => D.tune.spawn * (1 + (t / 60) * D.tune.spawnA);
  // Crowd size: dens(t) times as many regular enemies, each with that much less HP and XP, so the
  // flow of HP and XP into a run stays where the balance tests put it.
  const dens = (t) => D.tune.dens1 + (D.tune.dens0 - D.tune.dens1) * clamp(1 - t / D.tune.densT, 0, 1);
  // Later stages start close to stage 1 and reach their full toughness after a few minutes.
  const stageRamp = (t) => clamp(D.tune.ramp0 + t / D.tune.rampT, 0, 1);
  const stageHp = (t) => 1 + (G.stage.hpMul - 1) * stageRamp(t);
  const stageDmg = (t) => 1 + (G.stage.dmgMul - 1) * stageRamp(t);
  function loopMul() { return G.endless ? Math.pow(1.7, G.loop) * (1 + (G.t - G.loopStart) / 150) : 1; }

  // ---------------------------------------------------------------- spawning
  function edgePoint(margin) {
    const hw = G.view.w / 2 + margin, hh = G.view.h / 2 + margin, side = R.int(4);
    let x, y;
    if (side === 0) { x = R.range(-hw, hw); y = -hh; } else if (side === 1) { x = R.range(-hw, hw); y = hh; } else if (side === 2) { x = -hw; y = R.range(-hh, hh); } else { x = hw; y = R.range(-hh, hh); }
    return [p.x + x, p.y + y];
  }
  function spawn(type, x, y, kind) {
    const def = D.enemies[type], st = G.stage, lm = loopMul(), nm = D.norm(st, G.endless ? D.stageLength - 1 : G.t);
    const e = { id: uid++, type, def, x, y, kx: 0, ky: 0, r: def.r, hp: 0, maxHp: 0, spd: def.spd * R.range(0.92, 1.08), dmg: def.dmg * stageDmg(G.t) * dmgTime(G.t) * Math.sqrt(lm),
      xp: def.xp * nm.xp, flash: 0, slowT: 0, slowAmt: 0, stunT: 0, t: R.f() * 10, face: 1, elite: false, mini: false, boss: null, bs: null, dead: false, hc: new Float32Array(8),
      ph: 0, tm: R.range(0.5, 2), dx: 0, dy: 0, scale: 1, life: 0, variant: st.variant, bonusXp: 0 };
    let hp = def.hp * nm.hp * stageHp(G.t) * hpTime(G.t) * lm;
    if (!kind) { const dn = dens(G.endless ? D.stageLength - 1 : G.t); hp /= dn; e.xp /= dn; }
    if (kind === 'elite') { e.elite = true; e.scale = 1.85; e.r = def.r * 1.7; hp *= D.tune.eliteHp; e.dmg *= 1.4; e.xp = def.xp * nm.xp * 12; e.spd *= 0.9; }
    if (kind === 'mini') { e.mini = true; e.elite = true; e.scale = 1.25; hp *= 1.6; }
    e.hp = e.maxHp = hp;
    G.enemies.push(e);
    return e;
  }
  function spawnBoss(id, final) {
    const b = D.bosses[id], st = G.stage, lm = loopMul();
    const [x, y] = [p.x, p.y - G.view.h / 2 - 90];
    const e = spawn('crab', x, y);
    Object.assign(e, { type: id, boss: b, bossId: id, r: b.r, spd: b.spd, dmg: b.dmg * st.dmgMul * Math.sqrt(lm), xp: b.xp, final,
      bs: { mode: 'move', timer: 2.4, idx: 0, sub: 0, ph: 0, acc: 0, ang: 0, cx: 0, cy: 1, move: null } });
    e.hp = e.maxHp = b.hp * st.hpMul * lm;
    G.boss = e;
    AX.emit('bossSpawn', e);
    return e;
  }
  function runEvent(ev) {
    const hw = G.view.w / 2, hh = G.view.h / 2, rad = Math.hypot(hw, hh) + 40;
    const count = ev.count ? Math.round(ev.count * dens(G.endless ? D.stageLength - 1 : G.t)) : 0;
    if (ev.type === 'ring') {
      const off = R.f() * TAU;
      for (let i = 0; i < count; i++) { const a = off + (i / count) * TAU; spawn(ev.enemy, p.x + Math.cos(a) * rad, p.y + Math.sin(a) * rad); }
    } else if (ev.type === 'swarm') {
      for (let r = 0; r < ev.rows; r++) {
        const horiz = R.chance(0.7), dir = R.chance(0.5) ? 1 : -1, n = Math.ceil(count / ev.rows);
        for (let i = 0; i < n; i++) {
          let x, y, vx, vy;
          if (horiz) { x = p.x - dir * (hw + 60 + i * 26 + r * 120); y = p.y + R.range(-hh * 0.75, hh * 0.75); vx = dir; vy = R.range(-0.08, 0.08); }
          else { y = p.y - dir * (hh + 60 + i * 26 + r * 120); x = p.x + R.range(-hw * 0.75, hw * 0.75); vy = dir; vx = R.range(-0.08, 0.08); }
          const e = spawn(ev.enemy, x, y); e.dx = vx; e.dy = vy; e.life = 9 + r * 1.2 + i * 0.15;
        }
      }
      AX.emit('banner', { text: 'Eel swarm!', kind: 'warn' });
    } else if (ev.type === 'wall') {
      const a0 = R.f() * TAU, span = Math.PI * 0.9;
      for (let i = 0; i < count; i++) { const a = a0 + (i / (count - 1) - 0.5) * span; spawn(ev.enemy, p.x + Math.cos(a) * rad * 0.82, p.y + Math.sin(a) * rad * 0.82); }
    } else if (ev.type === 'elite') {
      const [x, y] = edgePoint(50); spawn(ev.enemy, x, y, 'elite');
    } else if (ev.type === 'mini') {
      const [x, y] = edgePoint(70); spawn(ev.enemy, x, y, 'mini');
      AX.emit('banner', { text: 'A shark is coming!', kind: 'warn' });
    } else if (ev.type === 'boss') {
      G.bossWarn = 2.6; G.bossNext = ev; G.bossFight = true;
      AX.emit('banner', { text: D.bosses[ev.boss].name + ' approaches!', kind: 'boss' }); AX.sfx.bossWarn();
    }
  }
  function spawner(dt) {
    const st = G.stage, len = D.stageLength;
    // Endless mode replays the last two and a half minutes of the stage, harder every loop.
    let t = G.t;
    if (G.endless) t = len - 150 + ((G.t - G.loopStart) % 150);
    const rate = G.endless ? 0.8 : 1;
    // The crowd may only grow so fast: a player who falls behind is chased by a big shoal, not buried.
    const capNow = Math.min(G.cap, D.tune.cap0 + D.tune.capA * t), active = [];
    if (!G.bossFight || G.endless) {
      for (let i = 0; i < st.waves.length; i++) {
        const w = st.waves[i];
        if (t < w[0] || t >= w[1]) continue;
        G.waveT[i] -= dt;
        while (G.waveT[i] <= 0) {
          G.waveT[i] += w[3] * rate;
          const cnt = w[4] * spawnMul(t) * dens(t), whole = Math.floor(cnt) + (R.f() < cnt % 1 ? 1 : 0);
          for (let k = 0; k < whole; k++) { if (G.enemies.length >= capNow) break; const [x, y] = edgePoint(R.range(30, 110)); spawn(w[2], x, y); }
        }
        active.push(w[2]);
      }
      // never an empty sea: a player who clears the screen gets a few more fish straight away
      G.fillT -= dt;
      if (active.length && G.fillT <= 0 && G.enemies.length < Math.min(D.tune.minMax, D.tune.min0 + t * D.tune.minA)) { G.fillT = 0.14; const [x, y] = edgePoint(R.range(30, 90)); spawn(active[R.int(active.length)], x, y); }
    } else if (G.boss && G.enemies.length < 40) {
      // keep a trickle of small enemies during a boss fight so weapons keep feeding pearls
      G.waveT[0] -= dt;
      if (G.waveT[0] <= 0) { G.waveT[0] = 0.9; const [x, y] = edgePoint(60); spawn(st.waves[0][2], x, y); }
    }
    if (!G.endless) {
      while (G.evIdx < G.events.length && G.events[G.evIdx].t <= G.t) runEvent(G.events[G.evIdx++]);
    } else {
      const lt = G.t - G.loopStart, k = Math.floor(lt / 150);
      if (k > G.loop) { G.loop = k; G.evIdx = 0; G.loopEv = 0; AX.emit('banner', { text: 'Endless wave ' + (k + 1), kind: 'warn' }); }
      const evs = G.events, base = len - 150;
      while (G.loopEv < evs.length) {
        const ev = evs[G.loopEv];
        if (ev.t < base) { G.loopEv++; continue; }
        if (ev.t - base > lt - G.loop * 150) break;
        G.loopEv++;
        if (ev.type === 'boss') { if (!G.boss) { G.bossWarn = 2.6; G.bossNext = ev; AX.emit('banner', { text: D.bosses[ev.boss].name + ' returns!', kind: 'boss' }); AX.sfx.bossWarn(); } } else runEvent(ev);
      }
    }
    if (G.bossWarn > 0) { G.bossWarn -= dt; if (G.bossWarn <= 0) spawnBoss(G.bossNext.boss, G.bossNext.final && !G.endless); }
  }

  // ---------------------------------------------------------------- damage
  function damage(e, dmg, ang, kb, w) {
    if (e.dead) return;
    dmg *= p.stats.might;
    if (e.boss && e.bs.age > 50) dmg *= 1 + (e.bs.age - 50) * 0.012;
    e.hp -= dmg;
    if (e.flash < -0.1 || (e.flash <= 0 && dmg > e.maxHp * 0.1)) e.flash = 0.09; // steady damage must not keep an enemy white
    if (w) w.total += dmg;
    if (kb) { const k = kb * (1 - (e.boss ? 0.97 : e.elite ? 0.8 : e.def.kbRes || 0)); e.kx += Math.cos(ang) * k; e.ky += Math.sin(ang) * k; }
    AX.fx.hit(e, dmg);
    if (e.hp <= 0) kill(e, w);
  }
  G.damage = damage;

  function drop(kind, x, y, value) {
    if (kind === 'xp' && G.pickups.length > 380) {
      for (let i = 0; i < 6; i++) { const o = G.pickups[R.int(G.pickups.length)]; if (o.kind === 'xp') { o.value += value; return; } }
    }
    G.pickups.push({ kind, x, y, value: value || 0, vx: R.range(-50, 50), vy: R.range(-50, 50), t: 0, pull: false });
  }
  G.drop = drop;

  function kill(e, w) {
    e.dead = true; G.kills++;
    const st = G.stage;
    let xp = e.xp * st.xpMul;
    if (w && w.s && w.def.base.bonusXp) xp *= 1.5;
    drop('xp', e.x, e.y, xp);
    if (e.boss) {
      G.bossesKilled.push(e.bossId); G.boss = null;
      for (let i = 0; i < 14; i++) drop('coin', e.x + R.range(-60, 60), e.y + R.range(-60, 60), Math.round(e.boss.coins * st.coinMul / 14));
      for (let i = 0; i < 20; i++) drop('xp', e.x + R.range(-70, 70), e.y + R.range(-70, 70), e.xp * st.xpMul / 10);
      drop('chest', e.x, e.y, 3); drop('magnet', e.x + 30, e.y + 20);
      AX.fx.bossDie(e); AX.sfx.bossDie(); AX.emit('bossDie', e);
      if (e.final) { G.cleared = true; G.victoryT = 3.2; for (const o of G.enemies) if (!o.dead && o !== e) { o.dead = true; AX.fx.pop(o); drop('xp', o.x, o.y, o.xp * st.xpMul); } G.eshots.length = 0; }
      else G.bossFight = false;
      return;
    }
    if (e.elite) {
      G.elites++;
      drop('chest', e.x, e.y, e.mini ? 2 : 1);
      for (let i = 0; i < 5; i++) drop('coin', e.x + R.range(-24, 24), e.y + R.range(-24, 24), Math.round(3 * st.coinMul));
      AX.fx.pop(e, true); AX.sfx.elitePop();
    } else {
      if (R.chance(0.05)) drop('coin', e.x, e.y, Math.max(1, Math.round(st.coinMul)));
      else if (w && w.def.base.coins && R.chance(w.def.base.coins)) drop('coin', e.x, e.y, Math.max(1, Math.round(st.coinMul)));
      const roll = R.f();
      const hc = p.hp < p.maxHp * 0.4 ? D.tune.heartLow : 0.004;
      if (roll < hc && p.hp < p.maxHp) drop('heart', e.x, e.y); else if (roll < hc + 0.0016) drop('magnet', e.x, e.y); else if (roll < hc + 0.0028) drop('bomb', e.x, e.y);
      AX.fx.pop(e, false); AX.sfx.pop();
    }
    if (e.def.spikes) {
      const n = e.elite ? 14 : e.def.spikes, off = R.f() * TAU;
      for (let i = 0; i < n; i++) { const a = off + (i / n) * TAU; G.eshots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 125, vy: Math.sin(a) * 125, r: 5, dmg: e.dmg * 0.55, life: 1.5, kind: 0, a, by: 'spikes' }); }
    }
  }

  function hurt(dmg, by) {
    if (p.iframes > 0 || G.state !== 'play') return;
    dmg = Math.max(1, Math.round(dmg - p.stats.armor));
    G.dmgBy[by] = (G.dmgBy[by] || 0) + dmg; G.lastHit = by;
    p.hp -= dmg; p.iframes = 0.6; p.hurtT = 0.35; G.dmgTaken += dmg;
    AX.fx.hurt(dmg); AX.sfx.hurt();
    if (p.hp <= 0) {
      if (p.revives > 0) {
        p.revives--; p.hp = Math.round(p.maxHp * 0.5); p.iframes = 2.5;
        blast(p.x, p.y, 260, 60, 600);
        AX.fx.revive(); AX.sfx.revive(); AX.emit('banner', { text: 'Second Wind!', kind: 'good' });
      } else { p.hp = 0; G.state = 'dying'; G.deathT = 1.5; AX.fx.death(); AX.sfx.death(); AX.emit('dying'); }
    }
  }
  G.hurt = hurt;

  // Damage and push everything in a circle (bombs, revive).
  function blast(x, y, r, dmg, kb) {
    G.grid.query(x, y, r + G.maxR, (e) => {
      if (e.dead) return;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy < (r + e.r) * (r + e.r)) damage(e, dmg / p.stats.might, Math.atan2(dy, dx), kb, null);
    });
    for (let i = G.eshots.length - 1; i >= 0; i--) { const s = G.eshots[i]; if (Math.hypot(s.x - x, s.y - y) < r) AX.removeAt(G.eshots, i); }
  }
  G.blast = blast;

  // ---------------------------------------------------------------- helpers for weapons
  G.nearest = function (x, y, maxR, skip) {
    let best = null, bd = Infinity;
    for (const rr of [200, 420, maxR]) {
      if (rr > maxR) continue;
      G.grid.query(x, y, rr, (e) => { if (e.dead || (skip && skip.includes(e.id))) return; const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y); if (d < bd) { bd = d; best = e; } });
      if (best && bd <= rr * rr) break;
    }
    return best && bd <= maxR * maxR ? best : null;
  };
  const tmp = [];
  G.randomEnemy = function (x, y, maxR) {
    tmp.length = 0;
    G.grid.query(x, y, maxR, (e) => { if (!e.dead && (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y) < maxR * maxR) tmp.push(e); });
    return tmp.length ? tmp[R.int(tmp.length)] : null;
  };
  G.inView = (x, y, m) => Math.abs(x - p.x) < G.view.w / 2 + m && Math.abs(y - p.y) < G.view.h / 2 + m;

  // ---------------------------------------------------------------- level-ups and chests
  function options() {
    const out = [], haveW = p.weapons.length, haveP = p.passives.length;
    for (const w of p.weapons) {
      if (w.evolved) continue;
      if (w.level < D.weaponMax) out.push({ kind: 'weapon', id: w.id, level: w.level + 1, text: w.def.ups[w.level - 1].t, name: w.def.name, weight: p.passives.some((x) => x.id === w.def.evo.needs) ? 2.4 : 1.6 });
      else if (p.passives.some((x) => x.id === w.def.evo.needs)) out.push({ kind: 'evo', id: w.id, evo: w.def.evo.id, name: w.def.evo.name, text: w.def.evo.desc, weight: 99 });
    }
    if (haveW < D.maxWeapons) for (const d of D.weapons) if (!p.weapons.some((w) => w.id === d.id)) out.push({ kind: 'weapon', id: d.id, level: 1, isNew: true, text: d.desc, name: d.name, weight: 1, needs: d.evo.needs });
    for (const ps of p.passives) { const d = D.passive(ps.id); if (ps.level < d.max) out.push({ kind: 'passive', id: d.id, level: ps.level + 1, text: d.t, name: d.name, weight: 1.3 }); }
    if (haveP < D.maxPassives) for (const d of D.passives) if (!p.passives.some((x) => x.id === d.id)) {
      const helps = p.weapons.find((w) => !w.evolved && w.def.evo.needs === d.id);
      // the item a strong weapon is waiting for shows up much more often
      out.push({ kind: 'passive', id: d.id, level: 1, isNew: true, text: d.t, name: d.name, weight: !helps ? 0.9 : helps.level >= D.weaponMax ? 7 : helps.level >= 3 ? 2.6 : 1.5, evolves: helps ? helps.def.name : null });
    }
    return out;
  }
  function rollChoices(n) {
    const pool = options(), picks = [];
    const evos = pool.filter((o) => o.kind === 'evo');
    for (const e of evos) if (picks.length < 2) picks.push(e);
    const rest = pool.filter((o) => o.kind !== 'evo');
    if (p.level <= 6) for (const o of rest) if (o.kind === 'weapon') o.weight *= 2.5; // early picks should mostly be weapons
    while (picks.length < n && rest.length) {
      let tot = 0; for (const o of rest) tot += o.weight;
      let r = R.f() * tot, idx = 0;
      for (let i = 0; i < rest.length; i++) { r -= rest[i].weight; if (r <= 0) { idx = i; break; } }
      picks.push(rest.splice(idx, 1)[0]);
    }
    if (picks.length < n) picks.push({ kind: 'heal', name: 'Sea Snack', text: 'Restore 30 HP' });
    if (picks.length < n) picks.push({ kind: 'coins', name: 'Coin Pouch', text: '+25 coins' });
    return picks;
  }
  function apply(c) {
    if (c.kind === 'weapon') { const w = p.weapons.find((x) => x.id === c.id); if (w) { w.level++; } else addWeapon(c.id); }
    else if (c.kind === 'evo') { const w = p.weapons.find((x) => x.id === c.id); w.evolved = true; w.def = w.def.evo; w.st = {}; w.t = 0.2; AX.W.init(w); G.evos.push(c.evo); AX.sfx.evolve(); AX.emit('banner', { text: c.name + '!', kind: 'good' }); }
    else if (c.kind === 'passive') { const ps = p.passives.find((x) => x.id === c.id); if (ps) ps.level++; else p.passives.push({ id: c.id, level: 1 }); }
    else if (c.kind === 'heal') p.hp = Math.min(p.maxHp, p.hp + 30);
    else if (c.kind === 'coins') G.coins += 25;
    recalc();
    AX.emit('build');
  }
  function openLevelUp() { G.state = 'levelup'; G.choices = rollChoices(3); AX.sfx.levelUp(); AX.emit('levelup', G.choices); }
  function choose(i) {
    if (G.state !== 'levelup' || !G.choices[i]) return;
    apply(G.choices[i]); G.pending--;
    if (G.pending > 0) { G.choices = rollChoices(3); AX.emit('levelup', G.choices); }
    else { G.state = 'play'; G.choices = null; p.iframes = Math.max(p.iframes, 0.6); AX.emit('resume'); }
  }
  function reroll() {
    if (G.state !== 'levelup' || p.rerolls <= 0) return false;
    p.rerolls--; G.choices = rollChoices(3); AX.emit('levelup', G.choices);
    return true;
  }
  function openChest(tier) {
    const roll = R.f();
    let n = tier >= 3 ? 5 : tier === 2 ? 3 : roll < 0.08 ? 5 : roll < 0.32 ? 3 : 1;
    const items = [];
    for (let i = 0; i < n; i++) {
      const pool = options().filter((o) => !o.isNew);
      const evo = pool.find((o) => o.kind === 'evo');
      const c = evo || (pool.length ? pool[R.int(pool.length)] : null);
      if (!c) break;
      apply(c); items.push(c);
    }
    const coins = Math.round(R.range(20, 40) * G.stage.coinMul * (tier >= 3 ? 3 : tier === 2 ? 2 : 1) * p.stats.greed);
    G.coins += coins; G.chests++;
    G.state = 'chest'; AX.sfx.chest(); AX.emit('chest', { items, coins });
  }
  function closeChest() { if (G.state !== 'chest') return; G.state = 'play'; p.iframes = Math.max(p.iframes, 0.6); AX.emit('resume'); }

  // ---------------------------------------------------------------- bosses
  function bossShot(e, a, speed, kind) { G.eshots.push({ x: e.x + Math.cos(a) * e.r * 0.7, y: e.y + Math.sin(a) * e.r * 0.7, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 7, dmg: e.dmg * 0.6, life: 7, kind: kind || 1, a, by: 'bossShot' }); }
  function updateBoss(e, dt, dx, dy) {
    const B = e.bs, enr = e.hp < e.maxHp * 0.35 ? 1.3 : 1;
    B.age = (B.age || 0) + dt;
    if (B.mode === 'move') {
      e.x += dx * e.spd * enr * dt; e.y += dy * e.spd * enr * dt; e.face = dx >= 0 ? 1 : -1;
      B.timer -= dt * enr;
      if (B.timer <= 0) { B.move = e.boss.moves[B.idx % e.boss.moves.length]; B.idx++; B.mode = B.move.m; B.sub = 0; B.ph = 0; B.acc = 0; B.timer = 0; }
      return;
    }
    const m = B.move, end = () => { B.mode = 'move'; B.timer = 2.3; };
    if (B.mode === 'charge') {
      if (B.ph === 0) { B.cx = dx; B.cy = dy; e.face = dx >= 0 ? 1 : -1; B.timer = 0.8 / enr; B.ph = 1; G.teles.push({ type: 'line', x: e.x, y: e.y, dx, dy, len: m.speed * 0.55, w: e.r * 1.7, t: 0, dur: B.timer }); AX.sfx.telegraph(); }
      else if (B.ph === 1) { B.timer -= dt; if (B.timer <= 0) { B.ph = 2; B.timer = 0.55; AX.sfx.charge(); } }
      else if (B.ph === 2) { e.x += B.cx * m.speed * dt; e.y += B.cy * m.speed * dt; B.timer -= dt; if (B.timer <= 0) { B.sub++; B.ph = 3; B.timer = 0.3; AX.fx.shake(6); } }
      else { B.timer -= dt; if (B.timer <= 0) { if (B.sub < m.n) B.ph = 0; else end(); } }
    } else if (B.mode === 'radial') {
      if (B.ph === 0) { B.timer = 0.6; B.ph = 1; e.flash = 0.6; }
      else { B.timer -= dt; if (B.timer <= 0) { const off = B.sub * Math.PI / m.n; for (let i = 0; i < m.n; i++) bossShot(e, off + (i / m.n) * TAU, m.speed); AX.sfx.bossShoot(); B.sub++; if (B.sub < (m.waves || 1)) B.timer = 0.5; else end(); } }
    } else if (B.mode === 'spiral') {
      const arms = m.arms || 1; B.ang += dt * 2.6; B.acc += dt * (m.n / 2.6) * enr;
      while (B.acc >= 1) { B.acc -= 1; for (let a = 0; a < arms; a++) bossShot(e, B.ang + (a / arms) * TAU, m.speed); B.sub++; if (B.sub % 4 === 0) AX.sfx.bossShoot(); }
      e.x += dx * e.spd * 0.4 * dt; e.y += dy * e.spd * 0.4 * dt;
      if (B.sub >= m.n) end();
    } else if (B.mode === 'summon') {
      if (B.ph === 0) { B.timer = 0.7; B.ph = 1; e.flash = 0.7; }
      else { B.timer -= dt; if (B.timer <= 0) { for (let i = 0; i < m.n; i++) { const a = (i / m.n) * TAU; spawn(m.enemy, e.x + Math.cos(a) * (e.r + 50), e.y + Math.sin(a) * (e.r + 50), 'add'); } AX.sfx.summon(); end(); } }
    } else if (B.mode === 'slam') {
      B.acc -= dt * enr;
      if (B.acc <= 0 && B.sub < m.n) {
        B.acc = 0.42; B.sub++;
        const lead = B.sub % 2 ? 0 : 0.5;
        G.teles.push({ type: 'circle', x: p.x + AX.input.x * p.speed * lead + R.range(-20, 20), y: p.y + AX.input.y * p.speed * lead + R.range(-20, 20), r: m.r, t: 0, dur: 0.85, dmg: e.dmg * 1.1 });
        AX.sfx.telegraph();
      }
      e.x += dx * e.spd * 0.5 * dt; e.y += dy * e.spd * 0.5 * dt;
      if (B.sub >= m.n && B.acc <= -0.5) end();
    }
  }

  // ---------------------------------------------------------------- one step of the simulation
  function step(dt) {
    if (G.state === 'dying') { G.deathT -= dt; if (G.deathT <= 0) { G.state = 'dead'; AX.emit('dead', result()); } return; }
    if (G.state !== 'play') return;
    G.t += dt; G.clock += dt;
    const inp = AX.input, S = p.stats;

    // --- player
    let ix = inp.x, iy = inp.y; const il = Math.hypot(ix, iy);
    if (il > 1) { ix /= il; iy /= il; }
    p.moving = il > 0.08;
    if (p.moving) { p.aimX = ix / (il > 1 ? 1 : il); p.aimY = iy / (il > 1 ? 1 : il); if (Math.abs(ix) > 0.05) p.face = ix > 0 ? 1 : -1; }
    if (p.dashCd > 0) p.dashCd -= dt;
    if (inp.dash && p.dashCd <= 0 && p.dashT <= 0) {
      p.dashT = D.player.dashTime; p.dashCd = D.player.dashCd * S.dashCd; p.dashX = p.aimX; p.dashY = p.aimY; p.iframes = Math.max(p.iframes, D.player.dashTime + 0.12);
      AX.fx.dash(p); AX.sfx.dash();
    }
    inp.dash = false;
    if (p.dashT > 0) { p.dashT -= dt; p.x += p.dashX * D.player.dashSpeed * dt; p.y += p.dashY * D.player.dashSpeed * dt; }
    else { p.x += ix * p.speed * dt; p.y += iy * p.speed * dt; }
    p.animT += dt * (p.moving ? 1.6 : 0.8);
    if (p.iframes > 0) p.iframes -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;
    if (S.regen > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + S.regen * dt);

    spawner(dt);

    // --- grid
    const es = G.enemies, grid = G.grid;
    grid.clear(); let maxR = 20;
    for (let i = 0; i < es.length; i++) { const e = es[i]; if (!e.dead) { grid.insert(e); if (e.r > maxR) maxR = e.r; } }
    G.maxR = maxR;

    // --- enemies
    const farX = G.view.w * 0.95 + 200, farY = G.view.h * 0.95 + 200, kdec = Math.pow(0.003, dt);
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.dead) continue;
      e.t += dt; if (e.flash > -1) e.flash -= dt;
      let dx = p.x - e.x, dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      if (e.kx || e.ky) { e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= kdec; e.ky *= kdec; if (Math.abs(e.kx) + Math.abs(e.ky) < 2) e.kx = e.ky = 0; }
      let sp = e.spd;
      if (e.slowT > 0) { e.slowT -= dt; sp *= 1 - e.slowAmt; }
      if (e.stunT > 0) { e.stunT -= dt; sp = 0; }
      if (e.boss) { if (sp > 0) updateBoss(e, dt, dx, dy); }
      else {
        const ai = e.def.ai;
        if (ai === 'chase') { e.x += dx * sp * dt; e.y += dy * sp * dt; e.face = dx >= 0 ? 1 : -1; }
        else if (ai === 'drift') { const pulse = 0.45 + 0.9 * Math.max(0, Math.sin(e.t * 3.2)); e.x += (dx * pulse + -dy * Math.sin(e.t * 1.3) * 0.25) * sp * dt; e.y += (dy * pulse + dx * Math.sin(e.t * 1.3) * 0.25) * sp * dt; e.face = dx >= 0 ? 1 : -1; }
        else if (ai === 'zig') { const z = Math.sin(e.t * 4.2) * 0.9; e.x += (dx - dy * z) * sp * dt; e.y += (dy + dx * z) * sp * dt; e.face = dx >= 0 ? 1 : -1; }
        else if (ai === 'line') { e.x += e.dx * sp * dt; e.y += e.dy * sp * dt; e.face = e.dx >= 0 ? 1 : -1; e.life -= dt; if (e.life <= 0) { e.dead = true; continue; } }
        else if (ai === 'dash') {
          e.tm -= dt;
          if (e.ph === 0) { e.x += dx * sp * 0.35 * dt; e.y += dy * sp * 0.35 * dt; e.face = dx >= 0 ? 1 : -1; if (e.tm <= 0) { if (d < 330) { e.ph = 2; e.tm = 0.4; e.tell = 0.4; } else e.tm = 0.3; } }
          else if (e.ph === 2) { e.tell = e.tm; e.face = dx >= 0 ? 1 : -1; if (e.tm <= 0) { e.ph = 1; e.tm = 0.5; e.dx = dx; e.dy = dy; e.tell = 0; } }
          else if (e.ph === 1) { const k = sp > 0 ? 270 * (sp / e.spd) : 0; e.x += e.dx * k * dt; e.y += e.dy * k * dt; if (e.tm <= 0) { e.ph = 0; e.tm = R.range(1.1, 1.7); } }
        } else if (ai === 'shoot') {
          const want = 215, mv = d > want + 30 ? 1 : d < want - 60 ? -0.7 : 0;
          e.x += (dx * mv - dy * 0.35) * sp * dt; e.y += (dy * mv + dx * 0.35) * sp * dt; e.face = dx >= 0 ? 1 : -1;
          e.tm -= dt;
          if (e.tm <= 0 && d < 420 && sp > 0) { e.tm = R.range(3.2, 4.4); G.eshots.push({ x: e.x, y: e.y, vx: dx * 125, vy: dy * 125, r: 6, dmg: e.dmg * 0.8, life: 4.2, kind: 1, a: 0, by: 'seahorseShot' }); e.flash = 0.08; }
        } else if (ai === 'charge') {
          e.tm -= dt;
          if (e.ph === 0) { e.x += dx * sp * dt; e.y += dy * sp * dt; e.face = dx >= 0 ? 1 : -1; if (e.tm <= 0 && d < 420) { e.ph = 1; e.tm = 0.7; e.dx = dx; e.dy = dy; G.teles.push({ type: 'line', x: e.x, y: e.y, dx, dy, len: 330, w: e.r * 1.6, t: 0, dur: 0.7 }); AX.sfx.telegraph(); } }
          else if (e.ph === 1) { if (e.tm <= 0) { e.ph = 2; e.tm = 0.75; AX.sfx.charge(); } }
          else { const k = sp > 0 ? 440 : 0; e.x += e.dx * k * dt; e.y += e.dy * k * dt; if (e.tm <= 0) { e.ph = 0; e.tm = R.range(2.8, 4); } }
        }
        // recycle enemies that fell far behind
        if (ai !== 'line' && (Math.abs(e.x - p.x) > farX || Math.abs(e.y - p.y) > farY)) { const [x, y] = edgePoint(60); e.x = x; e.y = y; }
      }
      // soft separation so the swarm spreads out instead of stacking
      if (!e.boss) {
        const er = e.r;
        grid.query(e.x, e.y, (er + 22) * D.tune.sepR, (o) => {
          if (o === e || o.dead || o.boss) return;
          const ox = e.x - o.x, oy = e.y - o.y, min = (er + o.r) * D.tune.sepR, d2 = ox * ox + oy * oy;
          if (d2 < min * min && d2 > 0.01) { const od = Math.sqrt(d2), push = (min - od) / min * D.tune.sep * dt; e.x += (ox / od) * push; e.y += (oy / od) * push; }
        });
      }
      // touch damage
      if (d < e.r + p.r - 3 && p.iframes <= 0) { hurt(e.dmg, e.boss ? 'boss' : e.mini ? 'shark' : e.elite ? 'elite' : e.type); if (!e.boss && !e.elite) { e.kx -= dx * 160; e.ky -= dy * 160; } if (G.state !== 'play') return; }
    }

    // --- weapons, shots, zones
    AX.W.update(dt);

    // --- enemy shots
    const esh = G.eshots;
    for (let i = esh.length - 1; i >= 0; i--) {
      const s = esh[i];
      if (!s) continue; // a revive blast can clear shots while this loop runs
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      const dx = s.x - p.x, dy = s.y - p.y;
      if (dx * dx + dy * dy < (s.r + p.r - 3) * (s.r + p.r - 3) && p.iframes <= 0) { hurt(s.dmg, s.by || 'shot'); const j = esh.indexOf(s); if (j >= 0) AX.removeAt(esh, j); if (G.state !== 'play') return; continue; }
      if (s.life <= 0) AX.removeAt(esh, i);
    }

    // --- telegraphed attacks
    for (let i = G.teles.length - 1; i >= 0; i--) {
      const t = G.teles[i]; t.t += dt;
      if (t.t >= t.dur) {
        if (t.type === 'circle') { AX.fx.slam(t.x, t.y, t.r); AX.sfx.slam(); if (Math.hypot(p.x - t.x, p.y - t.y) < t.r + p.r * 0.4) { hurt(t.dmg, 'slam'); if (G.state !== 'play') return; } }
        AX.removeAt(G.teles, i);
      }
    }

    // --- pickups
    const pk = G.pickups, pr2 = p.pickup * p.pickup;
    for (let i = pk.length - 1; i >= 0; i--) {
      const o = pk[i]; o.t += dt;
      const dx = p.x - o.x, dy = p.y - o.y, d2 = dx * dx + dy * dy;
      if (o.vx || o.vy) { o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= kdec; o.vy *= kdec; if (Math.abs(o.vx) + Math.abs(o.vy) < 3) o.vx = o.vy = 0; }
      if (!o.pull && d2 < pr2 && o.t > 0.25) o.pull = true;
      if (o.pull) {
        const d = Math.sqrt(d2) || 1, sp = Math.min(900, 260 + o.t * 500 + 200000 / (d2 + 400));
        o.x += (dx / d) * sp * dt; o.y += (dy / d) * sp * dt;
        if (d < p.r + 8 + sp * dt) { collect(o); AX.removeAt(pk, i); if (G.state !== 'play' && G.state !== 'chest') { /* level-up handled below */ } }
      }
    }

    // --- clean up the dead
    let n = 0;
    for (let i = 0; i < es.length; i++) { const e = es[i]; if (!e.dead) es[n++] = e; }
    es.length = n;

    // --- camera
    G.cam.x = p.x; G.cam.y = p.y;

    // --- level up, victory
    while (p.xp >= p.xpNext) { p.xp -= p.xpNext; p.level++; p.xpNext = D.xpNeed(p.level); G.pending++; }
    if (G.state === 'play' && G.pending > 0) openLevelUp();
    if (G.victoryT > 0 && G.state === 'play') { G.victoryT -= dt; if (G.victoryT <= 0) { G.state = 'victory'; AX.sfx.victory(); AX.emit('victory', result()); } }
  }

  function collect(o) {
    const S = p.stats;
    if (o.kind === 'xp') { p.xp += o.value * S.growth; AX.sfx.xp(); AX.fx.pickup(o); }
    else if (o.kind === 'coin') { const v = o.value * S.greed; G.coins += v; AX.sfx.coin(); AX.fx.pickup(o); AX.emit('coins'); }
    else if (o.kind === 'heart') { p.hp = Math.min(p.maxHp, p.hp + 30); G.hearts++; AX.sfx.heal(); AX.fx.heal(30); }
    else if (o.kind === 'magnet') { for (const q of G.pickups) if (q.kind === 'xp' || q.kind === 'coin') { q.pull = true; q.t = Math.max(q.t, 0.6); } AX.sfx.magnet(); AX.fx.magnet(); }
    else if (o.kind === 'bomb') { blast(p.x, p.y, Math.hypot(G.view.w, G.view.h) * 0.6, 80 + G.t * 0.5, 300); AX.fx.bomb(); AX.sfx.bomb(); }
    else if (o.kind === 'chest') openChest(o.value);
  }

  function continueEndless() {
    if (G.state !== 'victory') return;
    G.endless = true; G.loop = 0; G.loopStart = G.t; G.loopEv = 0; G.bossFight = false; G.state = 'play';
    for (const w of G.waveT.keys()) G.waveT[w] = 0;
    AX.emit('resume');
  }

  function result() {
    const cm = G.stage.coinMul;
    const bonus = Math.round((G.t / 6 + p.level * 2 + (G.cleared ? 150 : 0)) * cm);
    return { stage: G.stage.id, stageName: G.stage.name, char: G.charId, time: G.t, level: p.level, kills: G.kills, picked: Math.round(G.coins), bonus, coins: Math.round(G.coins) + bonus,
      chests: G.chests, elites: G.elites, evos: G.evos.slice(), bosses: G.bossesKilled.slice(), cleared: G.cleared, endless: G.endless,
      weapons: p.weapons.map((w) => ({ id: w.def.id, base: w.id, name: w.def.name, level: w.level, evolved: w.evolved, total: w.total })) };
  }

  AX.Game = { start, step, choose, reroll, closeChest, continueEndless, result, spawn, options };
})();
