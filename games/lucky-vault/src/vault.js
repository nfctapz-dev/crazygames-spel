// The vault: game rules and drawing on one canvas.
// A pick runs around the lock ring. Tap when it touches a gold pin to crack it.
// Missing a pin, or tapping on empty track, blows one of three fuses.
(function () {
  const TAU = Math.PI * 2;
  const wrap = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; }; // to (-PI, PI]
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

  // Level design. Every 5th vault is a Gold Rush bonus round.
  function config(L) {
    const rush = L % 5 === 0;
    return {
      level: L, rush,
      pins: rush ? 0 : Math.min(3 + Math.floor((L - 1) * 0.55), 15),
      speed: rush ? Math.min(2.1 + 0.05 * L, 3.6) : Math.min(1.6 + 0.09 * (L - 1), 4.0),
      accel: rush ? 0.02 : 0.03,
      win: rush ? 0.16 : Math.max(0.095, 0.2 - 0.006 * (L - 1)),
      dbl: L >= 4 ? Math.min(0.4, 0.12 + 0.03 * (L - 4)) : 0,
      moveP: L >= 7 ? Math.min(0.55, 0.22 + 0.035 * (L - 7)) : 0,
      moveSpd: Math.min(0.85, 0.4 + 0.02 * Math.max(0, L - 7)),
      gemP: L >= 2 ? 0.3 : 0,
      time: 15,
      goals: [5, 9, 13],
    };
  }

  const V = (LV.Vault = { cfg: config(1), mode: 'idle', listeners: [] });
  V.config = config;
  V.on = (fn) => V.listeners.push(fn);
  const emit = (type, data) => V.listeners.forEach((fn) => fn(type, data));

  let cv, cx, W = 0, H = 0, dpr = 1;
  let G = null; // geometry
  const fx = { parts: [], texts: [], rings: [], shake: 0, flash: 0, flashCol: '255,77,99', alarm: 0, rays: 0 };
  const dust = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.6, 2.2), s: rnd(0.004, 0.018), a: rnd(0.15, 0.5) }));

  // ---------------------------------------------------------------- state
  let st = null;
  function freshState(cfg) {
    return { cfg, pick: -Math.PI / 2, dir: 1, speed: cfg.speed, targets: [], gem: null, cracked: 0, fuses: 3, combo: 0, perfects: 0, coins: 0, gems: 0,
      handle: 0, handleV: 0, lamps: 0, t: 0, open: 0, fail: 0, timeLeft: cfg.time, hits: 0, misses: 0, lastHitAt: -9, started: false };
  }
  V.load = function (L) {
    V.cfg = config(L); st = freshState(V.cfg); V.mode = 'ready';
    fx.parts.length = fx.texts.length = fx.rings.length = 0; fx.alarm = 0; fx.flash = 0;
    spawnSet(true);
  };
  V.idle = function () { V.mode = 'idle'; st = freshState(config(1)); st.speed = 0.9; };
  V.state = () => st;

  function spawnSet(first) {
    const c = st.cfg, dist = first ? rnd(1.3, 2.0) : rnd(0.95, 3.5);
    const mk = (d) => {
      const t = { a: st.pick + st.dir * d, born: st.t, vx: 0, pop: 0 };
      if (!first && Math.random() < c.moveP) t.vx = (Math.random() < 0.5 ? -1 : 1) * c.moveSpd;
      return t;
    };
    st.targets = [mk(dist)];
    const left = c.rush ? Infinity : c.pins - st.cracked;
    if (left >= 2 && Math.random() < c.dbl) { const t2 = mk(dist + rnd(0.42, 0.62)); t2.vx = st.targets[0].vx; st.targets.push(t2); }
    if (!st.gem && Math.random() < c.gemP && left > 1) {
      let a, tries = 0;
      do { a = st.pick + st.dir * rnd(0.6, 5.2); tries++; } while (tries < 20 && st.targets.some((t) => Math.abs(wrap(t.a - a)) < 0.6));
      st.gem = { a, born: st.t, life: 7 };
    }
  }

  // ---------------------------------------------------------------- input
  V.tap = function () {
    if (!st) return;
    if (V.mode === 'ready') { V.mode = V.cfg.rush ? 'rush' : 'play'; st.started = true; emit('start'); return; }
    if (V.mode !== 'play' && V.mode !== 'rush') return;
    const c = st.cfg;
    let best = null, bd = Infinity;
    st.targets.forEach((t) => { const d = Math.abs(wrap(t.a - st.pick)); if (d <= c.win && d < bd) { bd = d; best = t; } });
    if (best) return hit(best, bd / c.win);
    if (st.gem && Math.abs(wrap(st.gem.a - st.pick)) <= c.win * 1.15) return grabGem();
    miss('tap');
  };

  function polar(a, r) { return [G.cx + Math.cos(a) * r, G.cy + Math.sin(a) * r]; }

  function hit(t, q) {
    const c = st.cfg, perfect = q < 0.32;
    st.targets.splice(st.targets.indexOf(t), 1);
    st.cracked += c.rush ? 0 : 1; st.hits++; st.combo++; st.lastHitAt = st.t;
    if (perfect) st.perfects++;
    const gain = c.rush ? 4 + (perfect ? 2 : 0) : 5 + Math.min(st.combo, 10) + (perfect ? 3 : 0);
    st.coins += gain;
    st.speed += c.speed * c.accel;
    st.handleV += st.dir * 9;
    const [x, y] = polar(t.a, G.rt);
    burst(x, y, perfect ? 26 : 16, perfect ? ['#fff6c8', '#ffc940', '#ffffff'] : ['#ffc940', '#ffe27a', '#ff9d1a'], G.R * 0.012);
    fx.rings.push({ x, y, t: 0, col: perfect ? '#fff2b0' : '#ffc940', r: G.tw * 1.4 });
    text(x, y - G.tw, perfect ? 'PERFECT' : '+' + gain, perfect ? '#fff2b0' : '#ffc940', perfect ? 1.1 : 0.9, perfect ? '+' + gain : null);
    perfect ? (LV.sfx.crack(st.combo), LV.sfx.perfect(st.combo)) : LV.sfx.crack(st.combo);
    emit('crack', { perfect, gain });
    if (!c.rush && st.cracked >= c.pins) return win();
    if (!st.targets.length) { st.dir *= -1; spawnSet(false); }
  }

  function grabGem() {
    const [x, y] = polar(st.gem.a, G.rt);
    st.gems++; st.gem = null;
    burst(x, y, 20, ['#b6fff0', '#2fd8ff', '#ffffff'], G.R * 0.01);
    fx.rings.push({ x, y, t: 0, col: '#2fd8ff', r: G.tw * 1.4 });
    text(x, y - G.tw, '+1 GEM', '#9ff3ff', 0.9);
    LV.sfx.gem(); emit('gem');
  }

  function miss(why) {
    const c = st.cfg;
    st.combo = 0; st.misses++;
    fx.shake = 0.35; fx.flash = 0.5; fx.flashCol = '255,77,99';
    LV.sfx.miss();
    const [x, y] = polar(st.pick, G.rt);
    burst(x, y, 12, ['#ff4d63', '#ff8a99', '#5b2030'], G.R * 0.01);
    if (c.rush) {
      st.timeLeft = Math.max(0, st.timeLeft - 1);
      text(x, y - G.tw, '-1s', '#ff8a99', 0.9);
      emit('miss', { why });
      if (why === 'pass') { st.targets.length = 0; st.dir *= -1; spawnSet(false); }
      return;
    }
    st.fuses--;
    text(x, y - G.tw, why === 'pass' ? 'MISSED' : 'MISS', '#ff8a99', 0.9);
    emit('miss', { why, fuses: st.fuses });
    if (st.fuses <= 0) { V.mode = 'failed'; st.fail = 0; LV.sfx.alarm(); emit('alarm'); return; }
    if (why === 'pass') { st.targets.length = 0; st.dir *= -1; spawnSet(false); }
  }

  function win() {
    V.mode = 'opening'; st.open = 0; st.targets.length = 0; st.gem = null;
    st.coins += 20 + 10 * st.fuses;
    LV.sfx.open();
    emit('opening');
  }

  // ---------------------------------------------------------------- effects
  function burst(x, y, n, cols, sz) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = rnd(80, 420) * (G.R / 300);
      fx.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: rnd(0.4, 0.9), t: 0, r: rnd(0.6, 1.6) * sz, col: cols[i % cols.length], g: 500 });
    }
  }
  function coinShower(n) {
    for (let i = 0; i < n; i++) {
      const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), s = rnd(250, 700) * (G.R / 300);
      fx.parts.push({ x: G.cx + rnd(-0.3, 0.3) * G.rd, y: G.cy + rnd(-0.2, 0.3) * G.rd, vx: Math.cos(a) * s * 0.8, vy: Math.sin(a) * s, life: rnd(1.2, 2), t: 0, r: rnd(0.025, 0.04) * G.R, coin: true, spin: rnd(4, 12), g: 900 });
    }
  }
  function text(x, y, s, col, size, sub) { fx.texts.push({ x, y, s, col, size, sub, t: 0 }); }
  V.coinShower = (n) => G && coinShower(n);

  // ---------------------------------------------------------------- update
  function update(dt) {
    fx.rays += dt * 0.05;
    dust.forEach((d) => { d.y -= d.s * dt; if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); } });
    if (!st) return;
    st.t += dt;
    const m = V.mode;
    const running = m === 'play' || m === 'rush' || m === 'idle';
    if (running) st.pick += st.dir * st.speed * dt;
    if (m === 'ready') st.pick += st.dir * 0.35 * dt * Math.sin(st.t * 2) * 0.3;
    st.handle += st.handleV * dt; st.handleV *= Math.pow(0.02, dt);
    st.handle += (running ? st.dir * st.speed * 0.08 : 0) * dt;
    st.lamps += (st.cracked - st.lamps) * Math.min(1, dt * 12);

    if (m === 'play' || m === 'rush') {
      const c = st.cfg;
      for (const t of st.targets) {
        t.a += t.vx * dt;
        const d = wrap((t.a - st.pick) * st.dir);
        if (d < -c.win && d > -1.6) { miss('pass'); break; }
      }
      if (st.gem) { st.gem.life -= dt; if (st.gem.life <= 0) st.gem = null; }
      if (m === 'rush') {
        st.timeLeft -= dt;
        if (st.timeLeft <= 0) { st.timeLeft = 0; V.mode = 'opening'; st.open = 0; st.targets.length = 0; st.gem = null; LV.sfx.open(); emit('opening'); }
      }
    }
    if (m === 'opening') {
      st.open += dt;
      st.handleV = st.open < 0.6 ? 26 : st.handleV;
      if (st.open > 0.7 && !st.showered) { st.showered = true; coinShower(Math.min(70, 24 + st.coins / 6)); fx.flash = 0.4; fx.flashCol = '255,201,64'; }
      if (st.open > 1.9 && !st.done) { st.done = true; V.mode = 'opened'; emit(st.cfg.rush ? 'rushEnd' : 'win', result()); }
    }
    if (m === 'opened') st.open += dt;
    if (m === 'failed') { st.fail += dt; fx.alarm = Math.min(1, fx.alarm + dt * 3); if (st.fail > 1.3 && !st.done) { st.done = true; emit('fail', result()); } }
    else fx.alarm = Math.max(0, fx.alarm - dt * 2);

    fx.parts = fx.parts.filter((p) => (p.t += dt) < p.life);
    fx.parts.forEach((p) => { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.4, dt); });
    fx.texts = fx.texts.filter((t) => (t.t += dt) < 0.9);
    fx.rings = fx.rings.filter((r) => (r.t += dt) < 0.5);
    fx.shake = Math.max(0, fx.shake - dt); fx.flash = Math.max(0, fx.flash - dt * 1.6);
  }

  function result() {
    const c = st.cfg;
    let stars;
    if (c.rush) stars = c.goals.filter((g) => st.hits >= g).length;
    else stars = st.fuses <= 0 ? 0 : st.fuses;
    return { level: c.level, rush: c.rush, stars, coins: st.coins, gems: st.gems, hits: st.hits, perfects: st.perfects, misses: st.misses, fuses: st.fuses };
  }

  // ---------------------------------------------------------------- drawing
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const top = 70, bottom = H < 520 ? 52 : 70;
    const avail = Math.min(W * 0.92, H - top - bottom);
    const R = Math.max(80, avail / 2);
    G = { R, cx: W / 2, cy: top + (H - top - bottom) / 2, rt: R * 0.83, tw: R * 0.12, rd: R * 0.68 };
  }
  V.geom = () => G;

  function metal(x0, y0, x1, y1, cols) {
    const g = cx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, cols[0]); g.addColorStop(0.38, cols[1]); g.addColorStop(0.62, cols[2]); g.addColorStop(1, cols[3]);
    return g;
  }

  function drawBackground() {
    const g = cx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
    g.addColorStop(0, '#1c2350'); g.addColorStop(0.45, '#10163a'); g.addColorStop(1, '#070a18');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    // slow light rays behind the vault
    cx.save(); cx.translate(G.cx, G.cy); cx.rotate(fx.rays);
    const L = Math.max(W, H);
    for (let i = 0; i < 14; i++) {
      cx.rotate(TAU / 14);
      cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, L, -0.07, 0.07); cx.closePath();
      cx.fillStyle = i % 2 ? 'rgba(120,140,255,0.035)' : 'rgba(255,201,64,0.03)'; cx.fill();
    }
    cx.restore();
    const halo = cx.createRadialGradient(G.cx, G.cy, G.R * 0.8, G.cx, G.cy, G.R * 1.6);
    halo.addColorStop(0, 'rgba(255,201,64,0.16)'); halo.addColorStop(1, 'rgba(255,201,64,0)');
    cx.fillStyle = halo; cx.fillRect(0, 0, W, H);
    dust.forEach((d) => { cx.globalAlpha = d.a; cx.fillStyle = '#ffe9a8'; cx.beginPath(); cx.arc(d.x * W, d.y * H, d.r, 0, TAU); cx.fill(); });
    cx.globalAlpha = 1;
  }

  function drawFrame(sk) {
    const { R } = G;
    cx.save(); cx.translate(G.cx, G.cy);
    // drop shadow
    cx.beginPath(); cx.arc(0, R * 0.04, R * 1.01, 0, TAU); cx.fillStyle = 'rgba(0,0,0,0.5)'; cx.filter = 'blur(' + Math.round(R * 0.05) + 'px)'; cx.fill(); cx.filter = 'none';
    // outer ring
    cx.beginPath(); cx.arc(0, 0, R, 0, TAU); cx.arc(0, 0, G.rt + G.tw * 0.75, 0, TAU, true);
    cx.fillStyle = metal(-R, -R, R, R, sk.ring); cx.fill();
    cx.lineWidth = Math.max(1, R * 0.008); cx.strokeStyle = 'rgba(255,255,255,0.35)';
    cx.beginPath(); cx.arc(0, 0, R * 0.985, Math.PI * 1.05, Math.PI * 1.75); cx.stroke();
    cx.strokeStyle = 'rgba(0,0,0,0.45)'; cx.beginPath(); cx.arc(0, 0, R, 0, TAU); cx.stroke();
    // bolts
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU, x = Math.cos(a) * R * 0.955, y = Math.sin(a) * R * 0.955, r = R * 0.022;
      const bg = cx.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.4, sk.ring[2]); bg.addColorStop(1, sk.ring[3]);
      cx.beginPath(); cx.arc(x, y, r, 0, TAU); cx.fillStyle = bg; cx.fill();
    }
    // track groove
    cx.beginPath(); cx.arc(0, 0, G.rt + G.tw * 0.75, 0, TAU); cx.arc(0, 0, G.rt - G.tw * 0.75, 0, TAU, true);
    const tg = cx.createRadialGradient(0, 0, G.rt - G.tw * 0.75, 0, 0, G.rt + G.tw * 0.75);
    tg.addColorStop(0, '#02040a'); tg.addColorStop(0.5, '#0b1124'); tg.addColorStop(1, '#02040a');
    cx.fillStyle = tg; cx.fill();
    // ticks
    cx.strokeStyle = 'rgba(160,180,255,0.18)'; cx.lineWidth = Math.max(1, R * 0.004);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU, r0 = G.rt + G.tw * (i % 6 ? 0.45 : 0.3), r1 = G.rt + G.tw * 0.62;
      cx.beginPath(); cx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); cx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); cx.stroke();
    }
    cx.restore();
  }

  function drawPin(t) {
    const c = st.cfg, age = st.t - t.born, s = ease(age / 0.25);
    const half = c.win * 0.55, r0 = G.rt - G.tw * 0.5, r1 = G.rt + G.tw * 0.5;
    const pulse = 0.6 + 0.4 * Math.sin(st.t * 8);
    cx.save(); cx.translate(G.cx, G.cy); cx.rotate(t.a);
    cx.scale(1, 1);
    // glow
    cx.shadowColor = 'rgba(255,201,64,' + (0.6 + 0.4 * pulse) + ')'; cx.shadowBlur = G.R * 0.06;
    cx.beginPath(); cx.arc(0, 0, r1, -half * s, half * s); cx.arc(0, 0, r0, half * s, -half * s, true); cx.closePath();
    const g = cx.createRadialGradient(0, 0, r0, 0, 0, r1);
    g.addColorStop(0, '#c77a00'); g.addColorStop(0.45, '#ffe27a'); g.addColorStop(0.7, '#ffc940'); g.addColorStop(1, '#b86a00');
    cx.fillStyle = g; cx.fill();
    cx.shadowBlur = 0;
    cx.strokeStyle = 'rgba(255,255,255,0.7)'; cx.lineWidth = Math.max(1, G.R * 0.004); cx.stroke();
    if (t.vx) { // moving pin: small chevrons show the way it slides
      const sgn = Math.sign(t.vx); cx.fillStyle = 'rgba(255,226,122,' + (0.5 + 0.5 * pulse) + ')';
      for (let k = 1; k <= 2; k++) {
        const a = sgn * (half + k * 0.06), rr = G.rt, sz = G.tw * 0.18;
        cx.save(); cx.rotate(a); cx.translate(rr, 0); cx.rotate(sgn > 0 ? Math.PI / 2 : -Math.PI / 2);
        cx.beginPath(); cx.moveTo(-sz, -sz * 0.5); cx.lineTo(0, sz * 0.6); cx.lineTo(sz, -sz * 0.5); cx.lineWidth = Math.max(1.5, G.R * 0.008); cx.strokeStyle = cx.fillStyle; cx.stroke(); cx.restore();
      }
    }
    cx.restore();
  }

  function drawGem(gm) {
    const [x, y] = polar(gm.a, G.rt), s = G.tw * 0.36 * ease((st.t - gm.born) / 0.3) * (gm.life < 1 ? gm.life : 1);
    const bob = Math.sin(st.t * 5) * G.tw * 0.04;
    cx.save(); cx.translate(x, y + bob);
    cx.shadowColor = '#2fd8ff'; cx.shadowBlur = G.R * 0.05;
    cx.beginPath(); cx.moveTo(-s * 0.55, -s * 0.5); cx.lineTo(s * 0.55, -s * 0.5); cx.lineTo(s, -s * 0.05); cx.lineTo(0, s); cx.lineTo(-s, -s * 0.05); cx.closePath();
    const g = cx.createLinearGradient(-s, -s, s, s); g.addColorStop(0, '#e6fffb'); g.addColorStop(0.4, '#2fd8ff'); g.addColorStop(1, '#1b5bff');
    cx.fillStyle = g; cx.fill(); cx.shadowBlur = 0;
    cx.strokeStyle = 'rgba(255,255,255,0.8)'; cx.lineWidth = Math.max(1, s * 0.08);
    cx.beginPath(); cx.moveTo(-s, -s * 0.05); cx.lineTo(s, -s * 0.05); cx.moveTo(-s * 0.25, -s * 0.5); cx.lineTo(0, s); cx.lineTo(s * 0.25, -s * 0.5); cx.stroke();
    cx.restore();
  }

  function drawPick(sk) {
    const a = st.pick, r0 = G.rt - G.tw * 0.68, r1 = G.rt + G.tw * 0.68;
    cx.save(); cx.translate(G.cx, G.cy);
    // trail
    if (V.mode === 'play' || V.mode === 'rush' || V.mode === 'idle') {
      const len = Math.min(0.9, st.speed * 0.12);
      for (let i = 0; i < 10; i++) {
        const f0 = i / 10, f1 = (i + 1) / 10;
        cx.beginPath(); cx.arc(0, 0, G.rt, a - st.dir * len * f1, a - st.dir * len * f0, st.dir < 0);
        cx.strokeStyle = sk.glow; cx.globalAlpha = 0.28 * (1 - f0); cx.lineWidth = G.tw * 0.55 * (1 - f0 * 0.6); cx.stroke();
      }
      cx.globalAlpha = 1;
    }
    cx.rotate(a);
    cx.shadowColor = sk.glow; cx.shadowBlur = G.R * 0.05;
    cx.lineCap = 'round'; cx.strokeStyle = sk.pick; cx.lineWidth = Math.max(3, G.R * 0.022);
    cx.beginPath(); cx.moveTo(r0, 0); cx.lineTo(r1, 0); cx.stroke();
    cx.shadowBlur = 0; cx.strokeStyle = '#ffffff'; cx.lineWidth = Math.max(1.2, G.R * 0.008);
    cx.beginPath(); cx.moveTo(r0 + 2, 0); cx.lineTo(r1 - 2, 0); cx.stroke();
    cx.restore();
  }

  function drawDoorFace(sk, hingeSwing) {
    const rd = G.rd;
    // face
    const g = cx.createRadialGradient(-rd * 0.3, -rd * 0.35, rd * 0.05, 0, 0, rd);
    g.addColorStop(0, sk.door[0]); g.addColorStop(0.6, sk.door[1]); g.addColorStop(1, sk.door[2]);
    cx.beginPath(); cx.arc(0, 0, rd, 0, TAU); cx.fillStyle = g; cx.fill();
    // brushed rings
    cx.lineWidth = Math.max(1, rd * 0.006);
    for (let i = 1; i < 9; i++) { cx.beginPath(); cx.arc(0, 0, rd * (0.42 + i * 0.065), 0, TAU); cx.strokeStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)'; cx.stroke(); }
    cx.beginPath(); cx.arc(0, 0, rd, 0, TAU); cx.strokeStyle = 'rgba(0,0,0,0.5)'; cx.lineWidth = rd * 0.025; cx.stroke();
    cx.beginPath(); cx.arc(0, 0, rd * 0.975, Math.PI * 1.1, Math.PI * 1.7); cx.strokeStyle = 'rgba(255,255,255,0.45)'; cx.lineWidth = rd * 0.012; cx.stroke();
    // progress lamps
    const n = st.cfg.rush ? 0 : st.cfg.pins;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / n) * TAU, x = Math.cos(a) * rd * 0.86, y = Math.sin(a) * rd * 0.86, r = rd * Math.min(0.045, 0.5 / n + 0.01);
      const on = i < Math.round(st.lamps) || V.mode === 'opening' || V.mode === 'opened';
      cx.beginPath(); cx.arc(x, y, r, 0, TAU);
      if (on) { cx.shadowColor = '#1fe07f'; cx.shadowBlur = rd * 0.06; cx.fillStyle = '#7dffbf'; } else { cx.fillStyle = 'rgba(10,14,28,0.75)'; }
      cx.fill(); cx.shadowBlur = 0;
      cx.strokeStyle = 'rgba(0,0,0,0.5)'; cx.lineWidth = Math.max(1, r * 0.25); cx.stroke();
    }
    // hub and handle
    cx.save(); cx.rotate(st.handle);
    for (let i = 0; i < 3; i++) {
      cx.rotate(TAU / 3);
      const w = rd * 0.07, l = rd * 0.62;
      cx.fillStyle = metal(0, -w, 0, w, sk.ring);
      cx.beginPath(); cx.roundRect ? cx.roundRect(0, -w / 2, l, w, w / 2) : cx.rect(0, -w / 2, l, w); cx.fill();
      const kg = cx.createRadialGradient(l - w * 0.3, -w * 0.3, 0, l, 0, w * 1.1);
      kg.addColorStop(0, '#ffffff'); kg.addColorStop(0.45, sk.ring[2]); kg.addColorStop(1, sk.ring[3]);
      cx.beginPath(); cx.arc(l, 0, w * 1.05, 0, TAU); cx.fillStyle = kg; cx.fill();
    }
    cx.restore();
    const hg = cx.createRadialGradient(-rd * 0.08, -rd * 0.1, 0, 0, 0, rd * 0.34);
    hg.addColorStop(0, sk.ring[1]); hg.addColorStop(0.6, sk.ring[2]); hg.addColorStop(1, sk.ring[3]);
    cx.beginPath(); cx.arc(0, 0, rd * 0.34, 0, TAU); cx.fillStyle = hg; cx.fill();
    // display
    cx.beginPath(); cx.arc(0, 0, rd * 0.25, 0, TAU); cx.fillStyle = '#050914'; cx.fill();
    cx.strokeStyle = 'rgba(255,255,255,0.2)'; cx.lineWidth = Math.max(1, rd * 0.01); cx.stroke();
    if (hingeSwing < 0.05) {
      let label, col = '#ffe27a', size = rd * 0.22;
      if (V.mode === 'idle') { label = '$'; size = rd * 0.24; }
      else if (st.cfg.rush) { label = Math.ceil(st.timeLeft) + ''; col = st.timeLeft < 4 ? '#ff8a99' : '#ffe27a'; }
      else label = Math.max(0, st.cfg.pins - st.cracked) + '';
      if (V.mode === 'ready') { label = 'TAP'; size = rd * 0.13; col = '#ffffff'; }
      if (V.mode === 'failed') { label = '!'; col = '#ff4d63'; }
      if (label === '$') drawCoinGlyph(rd * 0.13);
      else {
        cx.font = '900 ' + Math.round(size * (label.length > 2 && V.mode !== 'ready' ? 0.75 : 1)) + 'px Orbitron, Arial';
        cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = col;
        cx.shadowColor = col; cx.shadowBlur = rd * 0.05; cx.fillText(label, 0, rd * 0.012); cx.shadowBlur = 0;
      }
    }
  }
  function drawCoinGlyph(r) {
    const g = cx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffc940'); g.addColorStop(1, '#c47a00');
    cx.beginPath(); cx.arc(0, 0, r, 0, TAU); cx.fillStyle = g; cx.fill();
    cx.strokeStyle = '#ffe27a'; cx.lineWidth = r * 0.12; cx.beginPath(); cx.arc(0, 0, r * 0.72, 0, TAU); cx.stroke();
  }

  function drawInterior() {
    const rd = G.rd;
    cx.save(); cx.beginPath(); cx.arc(0, 0, rd, 0, TAU); cx.clip();
    const g = cx.createRadialGradient(0, 0, 0, 0, 0, rd);
    g.addColorStop(0, '#5a3a08'); g.addColorStop(0.6, '#2a1904'); g.addColorStop(1, '#0d0802');
    cx.fillStyle = g; cx.fillRect(-rd, -rd, rd * 2, rd * 2);
    // shelf with gold bars and coin piles
    const bar = (x, y, w) => {
      const h = w * 0.42;
      cx.beginPath(); cx.moveTo(x - w / 2, y); cx.lineTo(x + w / 2, y); cx.lineTo(x + w * 0.36, y - h); cx.lineTo(x - w * 0.36, y - h); cx.closePath();
      const bg = cx.createLinearGradient(x, y - h, x, y); bg.addColorStop(0, '#fff2b0'); bg.addColorStop(0.5, '#ffc940'); bg.addColorStop(1, '#b86a00');
      cx.fillStyle = bg; cx.fill(); cx.strokeStyle = 'rgba(90,50,0,0.6)'; cx.lineWidth = Math.max(1, w * 0.03); cx.stroke();
    };
    const w = rd * 0.32;
    cx.fillStyle = '#1a1006'; cx.fillRect(-rd, rd * 0.18, rd * 2, rd * 0.06);
    bar(-w * 0.95, rd * 0.18, w); bar(0, rd * 0.18, w); bar(w * 0.95, rd * 0.18, w);
    bar(-w * 0.48, rd * 0.18 - w * 0.42, w); bar(w * 0.48, rd * 0.18 - w * 0.42, w); bar(0, rd * 0.18 - w * 0.84, w);
    for (let i = 0; i < 26; i++) {
      const x = ((i * 37) % 100) / 100 * rd * 1.5 - rd * 0.75, y = rd * 0.62 - ((i * 13) % 7) * rd * 0.035;
      cx.beginPath(); cx.ellipse(x, y, rd * 0.07, rd * 0.03, 0, 0, TAU);
      cx.fillStyle = i % 3 ? '#ffc940' : '#ffe27a'; cx.fill(); cx.strokeStyle = '#b86a00'; cx.lineWidth = Math.max(1, rd * 0.006); cx.stroke();
    }
    const glow = cx.createRadialGradient(0, 0, 0, 0, 0, rd);
    glow.addColorStop(0, 'rgba(255,230,150,' + (0.35 + 0.15 * Math.sin(st.t * 3)) + ')'); glow.addColorStop(1, 'rgba(255,230,150,0)');
    cx.fillStyle = glow; cx.fillRect(-rd, -rd, rd * 2, rd * 2);
    cx.restore();
  }

  function drawDoor(sk) {
    cx.save(); cx.translate(G.cx, G.cy);
    let swing = 0;
    if (V.mode === 'opening' || V.mode === 'opened') swing = ease((st.open - 0.55) / 1.0);
    if (swing > 0) drawInterior();
    // door: swings open on a hinge at its left edge
    const k = Math.cos(swing * Math.PI * 0.46);
    cx.save();
    if (swing > 0) {
      cx.translate(-G.rd, 0); cx.scale(k, 1); cx.translate(G.rd, 0);
      cx.beginPath(); cx.ellipse(-G.rd * (1 - k) * 0.06, 0, G.rd * 1.02, G.rd * 1.02, 0, 0, TAU); cx.fillStyle = 'rgba(0,0,0,0.35)'; cx.fill();
    }
    drawDoorFace(sk, swing);
    if (swing > 0) { cx.beginPath(); cx.arc(0, 0, G.rd, 0, TAU); cx.fillStyle = 'rgba(0,0,0,' + swing * 0.45 + ')'; cx.fill(); }
    cx.restore();
    cx.restore();
  }

  function drawRushTimer() {
    if (!st.cfg.rush || V.mode === 'idle') return;
    const f = st.timeLeft / st.cfg.time, r = G.R * 1.035;
    cx.save(); cx.translate(G.cx, G.cy);
    cx.lineCap = 'round'; cx.lineWidth = Math.max(4, G.R * 0.03);
    cx.strokeStyle = 'rgba(255,255,255,0.08)'; cx.beginPath(); cx.arc(0, 0, r, 0, TAU); cx.stroke();
    cx.strokeStyle = f < 0.27 ? '#ff4d63' : '#ffc940'; cx.shadowColor = cx.strokeStyle; cx.shadowBlur = G.R * 0.04;
    cx.beginPath(); cx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + TAU * f); cx.stroke();
    cx.restore();
  }

  function drawFx() {
    fx.rings.forEach((r) => { const f = r.t / 0.5; cx.beginPath(); cx.arc(r.x, r.y, r.r * (0.4 + f), 0, TAU); cx.strokeStyle = r.col; cx.globalAlpha = 1 - f; cx.lineWidth = Math.max(2, G.R * 0.012) * (1 - f); cx.stroke(); });
    cx.globalAlpha = 1;
    fx.parts.forEach((p) => {
      const f = 1 - p.t / p.life; cx.globalAlpha = Math.min(1, f * 1.5);
      if (p.coin) {
        const sx = Math.abs(Math.cos(p.t * p.spin));
        cx.save(); cx.translate(p.x, p.y); cx.scale(Math.max(0.15, sx), 1);
        cx.beginPath(); cx.arc(0, 0, p.r, 0, TAU);
        const g = cx.createRadialGradient(-p.r * 0.3, -p.r * 0.3, 0, 0, 0, p.r); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#ffc940'); g.addColorStop(1, '#c47a00');
        cx.fillStyle = g; cx.fill(); cx.strokeStyle = '#ffe27a'; cx.lineWidth = p.r * 0.15; cx.beginPath(); cx.arc(0, 0, p.r * 0.68, 0, TAU); cx.stroke();
        cx.restore();
      } else { cx.fillStyle = p.col; cx.beginPath(); cx.arc(p.x, p.y, p.r * (0.5 + f * 0.5), 0, TAU); cx.fill(); }
    });
    cx.globalAlpha = 1;
    fx.texts.forEach((t) => {
      const f = t.t / 0.9, s = Math.round(G.R * 0.075 * t.size * (f < 0.15 ? 0.6 + f / 0.15 * 0.4 : 1));
      cx.globalAlpha = f > 0.6 ? 1 - (f - 0.6) / 0.4 : 1;
      cx.font = '900 ' + s + 'px Orbitron, Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.lineWidth = Math.max(3, s * 0.18); cx.strokeStyle = 'rgba(5,9,20,0.85)';
      const y = t.y - f * G.R * 0.12;
      cx.strokeText(t.s, t.x, y); cx.fillStyle = t.col; cx.fillText(t.s, t.x, y);
      if (t.sub) { cx.font = '900 ' + Math.round(s * 0.7) + 'px Orbitron, Arial'; cx.strokeText(t.sub, t.x, y + s * 0.95); cx.fillStyle = '#ffc940'; cx.fillText(t.sub, t.x, y + s * 0.95); }
    });
    cx.globalAlpha = 1;
  }

  function drawOverlay() {
    if (fx.flash > 0) {
      const g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, 'rgba(' + fx.flashCol + ',0)'); g.addColorStop(1, 'rgba(' + fx.flashCol + ',' + fx.flash * 0.7 + ')');
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    }
    if (fx.alarm > 0) { // rotating red alarm beams
      cx.save(); cx.globalAlpha = fx.alarm * 0.5; cx.translate(G.cx, -G.R * 0.1);
      const a0 = st.t * 5;
      for (let i = 0; i < 2; i++) {
        const a = a0 + i * Math.PI;
        const g = cx.createRadialGradient(0, 0, 0, 0, 0, Math.max(W, H));
        g.addColorStop(0, 'rgba(255,60,80,0.9)'); g.addColorStop(1, 'rgba(255,60,80,0)');
        cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, Math.max(W, H) * 1.2, a - 0.25, a + 0.25); cx.closePath(); cx.fillStyle = g; cx.fill();
      }
      cx.restore();
      cx.fillStyle = 'rgba(255,40,60,' + fx.alarm * (0.12 + 0.08 * Math.sin(st.t * 14)) + ')'; cx.fillRect(0, 0, W, H);
    }
  }

  function render() {
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground();
    if (!st) return;
    const sk = LV.skin();
    cx.save();
    if (fx.shake > 0) { const m = fx.shake * G.R * 0.05; cx.translate(rnd(-m, m), rnd(-m, m)); }
    drawRushTimer();
    drawFrame(sk);
    if (V.mode !== 'idle') { st.targets.forEach(drawPin); if (st.gem) drawGem(st.gem); }
    drawDoor(sk);
    if (V.mode !== 'opened' && V.mode !== 'opening') drawPick(sk);
    drawFx();
    cx.restore();
    drawOverlay();
  }

  let last = 0;
  function loop(t) {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    if (!V.paused) update(dt);
    render();
    requestAnimationFrame(loop);
  }

  V.init = function (canvas) {
    cv = canvas; cx = cv.getContext('2d');
    resize(); window.addEventListener('resize', resize);
    V.idle();
    requestAnimationFrame(loop);
  };

  // Small preview of a dial style for the Dials screen.
  V.preview = function (canvas, sk) {
    const c = canvas.getContext('2d'), s = canvas.width, R = s / 2 - 2;
    c.save(); c.translate(s / 2, s / 2);
    const g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, sk.ring[0]); g.addColorStop(0.38, sk.ring[1]); g.addColorStop(0.62, sk.ring[2]); g.addColorStop(1, sk.ring[3]);
    c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fillStyle = g; c.fill();
    c.beginPath(); c.arc(0, 0, R * 0.8, 0, TAU); c.fillStyle = '#060a16'; c.fill();
    const d = c.createRadialGradient(-R * 0.2, -R * 0.25, 0, 0, 0, R * 0.62); d.addColorStop(0, sk.door[0]); d.addColorStop(0.6, sk.door[1]); d.addColorStop(1, sk.door[2]);
    c.beginPath(); c.arc(0, 0, R * 0.62, 0, TAU); c.fillStyle = d; c.fill();
    c.strokeStyle = sk.pick; c.shadowColor = sk.glow; c.shadowBlur = 8; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(R * 0.66, -R * 0.42); c.lineTo(R * 0.8 * 0.98, -R * 0.52); c.stroke();
    c.shadowBlur = 0; c.fillStyle = '#ffc940';
    c.beginPath(); c.arc(0, 0, R * 0.8 - R * 0.09, 2.4, 2.75); c.arc(0, 0, R * 0.8 - R * 0.01, 2.75, 2.4, true); c.fill();
    c.restore();
  };
})();
