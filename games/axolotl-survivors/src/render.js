// Draws the world: sea floor, scenery, creatures, shots, effects and light.
// Also owns AX.fx, the visual effects the game rules ask for (hits, pops, explosions...).
(function () {
  const AX = window.AX, Art = AX.Art, G = AX.G, D = AX.D, TAU = Math.PI * 2, clamp = AX.clamp, rand = AX.rand;
  const R = (AX.Render = { W: 0, H: 0, cssW: 0, cssH: 0, zoom: 1, Z: 1, dpr: 1, q: 1, area: 420000, time: 0, quality: 2, shakeAmp: 0, tx: 0, ty: 0, small: false, menu: false, cam: { x: 0, y: 0 } });
  let cv, c, stage = null, floorPat = null, floorKey = '', causPat = null, causKey = 0;
  const parts = [], nums = [], bolts = [], trail = [], queue = [];
  let hurtFlash = 0, whiteFlash = 0, goldFlash = 0, pickT = 0, ambientT = 0, celebrate = 0, hitSparks = 0;
  const FPS = { nipper: 9, jelly: 5, crab: 7, puffer: 6, squid: 8, seahorse: 6, urchin: 4, eel: 10, ghost: 7, angler: 6, shark: 7 };

  // ---------------------------------------------------------------- set-up
  R.init = function (canvas) {
    cv = canvas; c = cv.getContext('2d', { alpha: false });
    window.addEventListener('resize', R.resize);
    R.resize();
  };
  R.resize = function () {
    const cssW = Math.max(240, window.innerWidth), cssH = Math.max(160, window.innerHeight);
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const small = coarse && Math.min(cssW, cssH) < 620;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * R.q;
    const zoom = clamp(Math.sqrt((cssW * cssH) / (small ? 330000 : R.area)), 0.5, 3.4);   // the same amount of sea on every screen, a closer look on phones
    Object.assign(R, { cssW, cssH, dpr, zoom, Z: zoom * dpr, W: Math.round(cssW * dpr), H: Math.round(cssH * dpr), small, coarse });
    if (cv.width !== R.W || cv.height !== R.H) { cv.width = R.W; cv.height = R.H; }
    G.view.w = cssW / zoom; G.view.h = cssH / zoom;
    Art.setScale(clamp(Math.ceil(R.Z * 4) / 4, 1.25, 3));
    AX.emit('resize');
  };
  R.setStage = function (st) { stage = st; };
  // Draw the sprites a run needs once, so nothing hitches in the middle of the action.
  R.warm = function () {
    if (!stage) return;
    Art.tile(stage); Art.caustics();
    const types = new Set(); for (const w of stage.waves) types.add(w[2]); for (const e of stage.events) if (e.enemy) types.add(e.enemy);
    for (const t of types) for (let f = 0; f < Art.enemyFrames; f++) { const s = Art.enemy(t, stage.variant, f); Art.flip(s); }
    for (let f = 0; f < 8; f++) Art.flip(Art.axo(G.charId || 'pinky', f, 'normal'));
    for (const n of ['pearl0', 'pearl1', 'pearl2', 'pearl3', 'coin', 'heart', 'magnet', 'bomb']) Art.pickup(n);
    for (const s of ['white', 'gold', 'red', 'green']) Art.digits(s);
  };

  // ---------------------------------------------------------------- small helpers
  const world = () => c.setTransform(R.Z, 0, 0, R.Z, R.tx, R.ty);
  function drawRot(sp, x, y, rot, k, flipY) {
    const cs = Math.cos(rot) * R.Z * k, sn = Math.sin(rot) * R.Z * k, fy = flipY ? -1 : 1;
    c.setTransform(cs, sn, -sn * fy, cs * fy, R.tx + x * R.Z, R.ty + y * R.Z);
    c.drawImage(sp.cv, -sp.hw, -sp.hh, sp.w, sp.h);
  }
  const put = (sp, x, y, k) => c.drawImage(sp.cv, x - sp.hw * k, y - sp.hh * k, sp.w * k, sp.h * k);
  function hash2(x, y, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }
  const dotSp = (col) => Art.get('dot:' + col, () => Art.mk(5, 5, (c) => { Art.dot(c, 0, 0, 4, col); Art.dot(c, -1, -1.2, 1.5, 'rgba(255,255,255,0.6)'); }));
  const sparkSp = (col) => Art.get('spark:' + col, () => Art.mk(8, 8, (c) => { c.beginPath(); Art.starPath(c, 0, 0, 4, 7.5, 2.2); c.fillStyle = col; c.fill(); Art.dot(c, 0, 0, 1.6, '#fff'); }));
  const glowSp = (col) => Art.tinted(Art.weapon('glow'), col);
  const crownSp = () => Art.get('crown', () => Art.mk(12, 11, (c) => Art.crown(c, 0, 2, 1, '#5a2a05')));
  const inView = (x, y, m) => Math.abs(x - R.cam.x) < G.view.w / 2 + m && Math.abs(y - R.cam.y) < G.view.h / 2 + m;

  // ---------------------------------------------------------------- particles, numbers
  // kind: 0 bubble, 1 dot, 2 ring, 3 glow, 4 sparkle
  function P(kind, x, y, vx, vy, life, size, col, o) {
    if (parts.length > (R.quality > 0 ? 520 : 260)) { if (kind !== 2 && kind !== 3) return; parts.shift(); }
    parts.push({ kind, x, y, vx, vy, life, t: 0, size, col, grow: (o && o.grow) || 0, drag: (o && o.drag) || 0, grav: (o && o.grav) || 0, w: (o && o.w) || 3, rot: Math.random() * TAU, delay: (o && o.delay) || 0 });
  }
  function burst(n, x, y, speed, life, size, col, kind, o) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.65); P(kind == null ? 1 : kind, x, y, Math.cos(a) * v, Math.sin(a) * v, life * (0.6 + Math.random() * 0.4), size * (0.6 + Math.random() * 0.6), col, o); }
  }
  function num(x, y, val, style, scale) {
    if (nums.length > 90) nums.shift();
    nums.push({ x: x + rand(-7, 7), y: y + rand(-4, 4), t: 0, s: String(val), style: style || 'white', k: scale || 1 });
  }
  R.num = num; R.burst = burst; R.particle = P;

  // ---------------------------------------------------------------- effects asked for by the game rules
  const fx = {
    hit(e, dmg) {
      e.dn = (e.dn || 0) + dmg;
      if (G.clock >= (e.dnT || 0) && inView(e.x, e.y, 20)) {
        const v = Math.round(e.dn);
        if (v >= 1) num(e.x, e.y - e.r - 4, v, v >= 60 ? 'gold' : 'white', clamp(0.72 + v / 160, 0.72, 1.5));
        e.dn = 0; e.dnT = G.clock + 0.24;
      }
      if (hitSparks < 6) { hitSparks++; P(4, e.x + rand(-e.r, e.r) * 0.5, e.y + rand(-e.r, e.r) * 0.5, 0, 0, 0.16, 7, '#ffffff'); }
    },
    pop(e, elite) {
      if (!inView(e.x, e.y, 30)) return;
      const col = e.def ? Art.enemyPal(e.type, e.variant).a : '#ff7a5c';
      if (e.dn >= 1) num(e.x, e.y - e.r - 4, Math.round(e.dn), 'white', 0.8);
      if (elite) {
        burst(16, e.x, e.y, 190, 0.7, 6, col, 1, { drag: 3 }); burst(12, e.x, e.y, 120, 0.9, 7, '#fff', 0, { grav: -60, drag: 2 }); burst(8, e.x, e.y, 150, 0.6, 9, '#ffe14d', 4, { drag: 3 });
        P(2, e.x, e.y, 0, 0, 0.4, e.r, '#ffffff', { grow: 220, w: 5 }); P(3, e.x, e.y, 0, 0, 0.3, e.r * 3.5, '#ffe9a0');
        R.shake(4);
      } else {
        const n = R.quality > 0 ? 4 : 2;
        burst(n, e.x, e.y, 90, 0.5, 5, '#fff', 0, { grav: -70, drag: 2.5 }); burst(n - 1, e.x, e.y, 120, 0.4, 4.4, col, 1, { drag: 4 });
        P(2, e.x, e.y, 0, 0, 0.24, e.r * 0.7, '#ffffff', { grow: 26, w: 2.6 });
      }
    },
    bossDie(e) {
      for (let i = 0; i < 9; i++) queue.push({ t: i * 0.13, fn: () => { const x = e.x + rand(-e.r, e.r), y = e.y + rand(-e.r, e.r); fx.explosion(x, y, 46); burst(8, x, y, 240, 0.8, 9, '#ffe14d', 4, { drag: 2 }); } });
      queue.push({ t: 1.15, fn: () => { whiteFlash = 0.7; R.shake(16); P(2, e.x, e.y, 0, 0, 0.8, 30, '#ffffff', { grow: 700, w: 9 }); burst(40, e.x, e.y, 420, 1.2, 8, '#ff7a5c', 1, { drag: 2 }); burst(30, e.x, e.y, 300, 1.3, 9, '#fff', 0, { grav: -60, drag: 1.6 }); } });
      R.slowT = 1.3; R.shake(10); celebrate = 4;
    },
    hurt(dmg) { const p = G.p; hurtFlash = 0.55; R.shake(5); num(p.x, p.y - 26, dmg, 'red', 1.15); burst(6, p.x, p.y, 130, 0.5, 5, '#fff', 0, { grav: -60, drag: 2.5 }); },
    revive() { const p = G.p; whiteFlash = 0.5; P(2, p.x, p.y, 0, 0, 0.6, 20, '#7df2ff', { grow: 500, w: 8 }); burst(24, p.x, p.y, 260, 0.9, 8, '#7df2ff', 4, { drag: 2 }); },
    death() { const p = G.p; R.shake(9); burst(22, p.x, p.y, 170, 1.2, 7, '#fff', 0, { grav: -80, drag: 1.5 }); P(2, p.x, p.y, 0, 0, 0.5, 14, '#ffffff', { grow: 260, w: 5 }); },
    dash(p) { P(2, p.x, p.y, 0, 0, 0.3, 10, '#bff4ff', { grow: 70, w: 3.4 }); burst(7, p.x, p.y, 70, 0.6, 5, '#fff', 0, { grav: -50, drag: 2 }); },
    shake(n) { R.shake(n); },
    slam(x, y, r) { P(3, x, y, 0, 0, 0.25, r * 2.4, '#ffb0a0'); P(2, x, y, 0, 0, 0.35, r * 0.6, '#ffffff', { grow: r * 1.6, w: 5 }); burst(10, x, y, 190, 0.5, 5, '#ffd9c0', 1, { drag: 3 }); R.shake(4); },
    pickup(o) {
      if (R.time - pickT < 0.03) return; pickT = R.time;
      const p = G.p; P(4, p.x + rand(-10, 10), p.y + rand(-12, 8), 0, -30, 0.3, 8, o.kind === 'coin' ? '#ffe14d' : Art.pearlColors[Art.pearlTier(o.value)]);
      if (o.kind === 'coin') num(p.x + 18, p.y - 22, '+' + Math.max(1, Math.round(o.value * G.p.stats.greed)), 'coin', 0.8);
    },
    heal(n) { const p = G.p; if (n >= 5) num(p.x, p.y - 28, '+' + Math.round(n), 'green', 1.1); burst(n >= 5 ? 9 : 2, p.x, p.y, 60, 0.7, 8, '#7dff9a', 4, { grav: -70, drag: 2 }); },
    magnet() { const p = G.p; for (let i = 0; i < 3; i++) P(2, p.x, p.y, 0, 0, 0.45, 320, '#7df2ff', { grow: -700, w: 4, delay: i * 0.1 }); },
    bomb() { const p = G.p; whiteFlash = 0.6; R.shake(9); P(2, p.x, p.y, 0, 0, 0.6, 30, '#ffffff', { grow: 1300, w: 10 }); P(2, p.x, p.y, 0, 0, 0.7, 10, '#ffd24a', { grow: 1000, w: 6 }); },
    explosion(x, y, rad) {
      if (!inView(x, y, rad)) return;
      P(3, x, y, 0, 0, 0.22, rad * 2.3, '#fff1b0'); P(3, x, y, 0, 0, 0.4, rad * 1.5, '#ff9a3d');
      P(2, x, y, 0, 0, 0.3, rad * 0.5, '#ffffff', { grow: rad * 2, w: 4 });
      burst(R.quality > 0 ? 7 : 3, x, y, rad * 3.2, 0.45, 5.5, '#ffb347', 1, { drag: 4 }); burst(4, x, y, rad * 1.6, 0.7, 6, '#fff', 0, { grav: -60, drag: 2.5 });
      R.shake(Math.min(3, rad / 40));
    },
    bolt(pts, evo) {
      const out = [];
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const x0 = pts[i], y0 = pts[i + 1], x1 = pts[i + 2], y1 = pts[i + 3], len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / 20)), nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1);
        if (i === 0) out.push(x0, y0);
        for (let k = 1; k <= n; k++) { const s = k / n, j = k === n ? 0 : rand(-8, 8); out.push(x0 + (x1 - x0) * s + nx * j, y0 + (y1 - y0) * s + ny * j); }
        P(3, x1, y1, 0, 0, 0.18, 44, evo ? '#fff27a' : '#9ef2ff');
      }
      bolts.push({ p: out, t: 0, life: evo ? 0.2 : 0.16, evo });
    },
    burst(x, y, r) { if (!inView(x, y, r)) return; P(2, x, y, 0, 0, 0.22, r * 0.4, '#ffd0f0', { grow: r * 0.7, w: 3 }); burst(3, x, y, 110, 0.4, 5, '#fff', 0, { drag: 3 }); },
    splash(x, y, rad) { if (!inView(x, y, rad)) return; P(2, x, y, 0, 0, 0.3, rad * 0.3, '#6a3fb0', { grow: rad * 2.2, w: 4 }); burst(9, x, y, 170, 0.5, 5, '#2a1846', 1, { drag: 3.5 }); },
    bubblePop(x, y, r) { if (!inView(x, y, r)) return; P(2, x, y, 0, 0, 0.16, r * 0.9, '#ffffff', { grow: r * 5, w: 1.8 }); },
    levelUp() { const p = G.p; goldFlash = 0.4; celebrate = 0.9; P(2, p.x, p.y, 0, 0, 0.6, 16, '#ffe14d', { grow: 420, w: 7 }); burst(18, p.x, p.y, 230, 0.8, 9, '#ffe14d', 4, { drag: 2.4 }); },
  };
  const noop = () => {};
  AX.fx = new Proxy(fx, { get: (t, k) => t[k] || noop });
  R.shake = (n) => { R.shakeAmp = Math.min(14, Math.max(R.shakeAmp, n)); };
  R.clear = function () { parts.length = 0; nums.length = 0; bolts.length = 0; trail.length = 0; queue.length = 0; hurtFlash = whiteFlash = goldFlash = 0; R.shakeAmp = 0; R.slowT = 0; celebrate = 0; };
  R.slowT = 0;

  // ---------------------------------------------------------------- layers
  function floor(camX, camY) {
    const t = Art.tile(stage), key = stage.id + ':' + Art.ss;
    if (floorKey !== key) { floorPat = c.createPattern(t.cv, 'repeat'); floorKey = key; }
    const s = R.Z / t.k, period = Art.TILE * R.Z, ox = (R.W / 2 - camX * R.Z) % period, oy = (R.H / 2 - camY * R.Z) % period;
    c.setTransform(s, 0, 0, s, ox, oy); c.fillStyle = floorPat; c.fillRect(-ox / s, -oy / s, R.W / s + 1, R.H / s + 1);
  }
  function decor(camX, camY) {
    const CELL = 170, set = stage.bg.decor, n = Art.decorCount(set), hw = G.view.w / 2 + 80, hh = G.view.h / 2 + 90;
    const x0 = Math.floor((camX - hw) / CELL), x1 = Math.floor((camX + hw) / CELL), y0 = Math.floor((camY - hh) / CELL), y1 = Math.floor((camY + hh) / CELL);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const h = hash2(cx, cy, stage.variant + 1);
      if ((h & 255) > 150) continue;
      let sp = Art.decor(set, (h >>> 8) % n); if ((h >>> 16) & 1) sp = Art.flip(sp);
      const x = cx * CELL + 30 + (((h >>> 17) & 127) / 127) * (CELL - 60), y = cy * CELL + 30 + (((h >>> 24) & 127) / 127) * (CELL - 60), k = 1.1 + ((h >>> 5) & 7) * 0.08;
      c.drawImage(sp.cv, x - sp.hw * k, y - sp.hh * k, sp.w * k, sp.h * k);
    }
  }
  function caustics(camX, camY) {
    const a = [0.1, 0.09, 0.09, 0.07][stage.variant];
    if (!causPat || causKey !== c) { causPat = c.createPattern(Art.caustics().cv, 'repeat'); causKey = c; }
    c.globalCompositeOperation = 'lighter'; c.fillStyle = causPat;
    const layer = (scale, dx, dy, al) => {
      const s = R.Z * scale, period = 256 * s, ox = (R.W / 2 - (camX + dx) * R.Z) % period, oy = (R.H / 2 - (camY + dy) * R.Z) % period;
      c.setTransform(s, 0, 0, s, ox, oy); c.globalAlpha = al; c.fillRect(-ox / s, -oy / s, R.W / s + 1, R.H / s + 1);
    };
    layer(2.5, R.time * 7, R.time * 4, a);
    if (R.quality > 0) layer(3.6, -R.time * 5 + 300, R.time * 6 + 90, a * 0.7);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }

  function ground() {
    const p = G.p;
    // telegraphed attacks
    for (const t of G.teles) {
      const k = clamp(t.t / t.dur, 0, 1), pulse = 0.5 + 0.5 * Math.sin(R.time * 22);
      if (t.type === 'circle') {
        c.beginPath(); c.arc(t.x, t.y, t.r, 0, TAU); c.fillStyle = 'rgba(255,40,70,0.16)'; c.fill();
        c.beginPath(); c.arc(t.x, t.y, t.r * k, 0, TAU); c.fillStyle = 'rgba(255,40,70,' + (0.28 + 0.12 * pulse) + ')'; c.fill();
        c.beginPath(); c.arc(t.x, t.y, t.r, 0, TAU); c.strokeStyle = 'rgba(255,90,110,0.95)'; c.lineWidth = 2.6; c.stroke();
      } else {
        const a = Math.atan2(t.dy, t.dx), w = t.w * 1.15;
        c.save(); c.translate(t.x, t.y); c.rotate(a);
        c.fillStyle = 'rgba(255,40,70,0.15)'; c.fillRect(0, -w / 2, t.len, w);
        c.fillStyle = 'rgba(255,40,70,' + (0.26 + 0.12 * pulse) + ')'; c.fillRect(0, -w / 2, t.len * k, w);
        c.strokeStyle = 'rgba(255,90,110,0.95)'; c.lineWidth = 2.4; c.strokeRect(0, -w / 2, t.len, w);
        c.strokeStyle = 'rgba(255,220,225,0.8)'; c.lineWidth = 3; c.lineJoin = 'miter';
        for (let i = 1; i <= 3; i++) { const x = t.len * (i / 4); c.beginPath(); c.moveTo(x - 7, -w * 0.28); c.lineTo(x + 5, 0); c.lineTo(x - 7, w * 0.28); c.stroke(); }
        c.restore();
      }
    }
    // ink clouds
    for (const z of G.zones) {
      if (z.kind !== 'ink' || !inView(z.x, z.y, z.r + 20)) continue;
      const a = Math.min(1, z.t * 5) * Math.min(1, z.life * 2), sp = Art.weapon(z.w && z.w.evolved ? 'inkCloudBig' : 'inkCloud'), k = (z.r / 50) * (1 + 0.04 * Math.sin(R.time * 3 + z.seed));
      c.globalAlpha = a * (z.w && z.w.evolved ? 0.3 : 0.5); drawRot(sp, z.x, z.y, z.seed + z.t * 0.25, k); c.globalAlpha = 1; world();
    }
    // whirlpool around the player
    if (p) for (const w of p.weapons) {
      if (w.id !== 'whirl' || !w.st.rad) continue;
      const sp = Art.weapon(w.evolved ? 'whirlDeep' : 'whirl'), k = w.st.rad / 64;
      c.globalAlpha = 0.85; drawRot(sp, p.x, p.y, w.st.rot, k); c.globalAlpha = 0.5; drawRot(sp, p.x, p.y, -w.st.rot * 0.6 + 1, k * 0.72); c.globalAlpha = 1; world();
    }
    // sonar waves
    for (const z of G.zones) {
      if (z.kind !== 'sonar') continue;
      const k = z.r / z.max, a = 1 - k * k;
      c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.strokeStyle = (z.big ? 'rgba(160,140,255,' : 'rgba(125,242,255,') + a * 0.85 + ')'; c.lineWidth = 7 * (1 - k * 0.5); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,' + a + ')'; c.lineWidth = 2.2; c.stroke();
      if (z.r > 24) { c.beginPath(); c.arc(z.x, z.y, z.r - 16, 0, TAU); c.strokeStyle = 'rgba(255,255,255,' + a * 0.4 + ')'; c.lineWidth = 1.6; c.stroke(); }
    }
    // mines sit on the floor
    for (const s of G.shots) {
      if (s.kind !== 'mine' || s.delay > 0) continue;
      const sp = Art.weapon(s.triple ? 'mineHot' : 'mine'), bob = Math.sin(R.time * 3 + s.t) * 1.2;
      put(Art.weapon('shadow'), s.x, s.y + 9, 0.6); put(sp, s.x, s.y + bob, 1);
      const blink = s.arm > 0 ? 0.3 : 0.5 + 0.5 * Math.sin(R.time * 14 + s.t * 5);
      c.globalAlpha = blink; put(dotSp('#ff3d4d'), s.x, s.y + bob, 0.75); c.globalAlpha = 1;
    }
  }

  function pickups() {
    const hw = G.view.w / 2 + 20, hh = G.view.h / 2 + 20, cx = R.cam.x, cy = R.cam.y, tiers = [Art.pickup('pearl0'), Art.pickup('pearl1'), Art.pickup('pearl2'), Art.pickup('pearl3')];
    for (const o of G.pickups) {
      if (Math.abs(o.x - cx) > hw || Math.abs(o.y - cy) > hh) continue;
      const bob = Math.sin(R.time * 4 + o.x * 0.07) * 1.4;
      if (o.kind === 'xp') { const sp = tiers[Art.pearlTier(o.value)]; c.drawImage(sp.cv, o.x - sp.hw, o.y - sp.hh + bob, sp.w, sp.h); }
      else if (o.kind === 'chest') {
        const pulse = 0.5 + 0.5 * Math.sin(R.time * 5), g = glowSp('#ffe14d');
        c.globalAlpha = 0.5 + 0.3 * pulse; put(g, o.x, o.y, 1.5 + 0.2 * pulse); c.globalAlpha = 1;
        put(Art.weapon('shadow'), o.x, o.y + 12, 1.1);
        const sp = Art.chest(Math.min(3, o.value || 1), false), k = 1 + 0.05 * Math.sin(R.time * 6);
        c.drawImage(sp.cv, o.x - sp.hw * k, o.y - sp.hh * k - 12 + 12 * (1 - k), sp.w * k, sp.h * k);
      } else { const sp = Art.pickup(o.kind); put(Art.weapon('shadow'), o.x, o.y + 8, 0.5); c.drawImage(sp.cv, o.x - sp.hw * 1.15, o.y - sp.hh * 1.15 + bob, sp.w * 1.15, sp.h * 1.15); }
    }
  }

  const list = [];
  function entities() {
    const p = G.p, hw = G.view.w / 2 + 70, hh = G.view.h / 2 + 80, cx = R.cam.x, cy = R.cam.y;
    list.length = 0;
    for (const e of G.enemies) { if (e.dead) continue; const m = e.boss ? 110 : e.r * 2; if (Math.abs(e.x - cx) > hw + m || Math.abs(e.y - cy) > hh + m) continue; list.push(e); }
    if (p) list.push(p);
    list.sort((a, b) => a.y - b.y);
    const sh = Art.weapon('shadow');
    for (const o of list) { const r = o.r * (o.boss ? 1.3 : o === p ? 1.5 : 1.15); c.drawImage(sh.cv, o.x - r * 1.25, o.y + o.r * (o === p ? 1.25 : 0.8) - r * 0.42, r * 2.5, r * 0.84); }
    for (const o of list) { if (o === p) player(p); else enemy(o); }
  }
  function enemy(e) {
    let sp, k = 1;
    if (e.boss) sp = Art.boss(e.bossId, Math.floor(e.t * 7) % Art.bossFrames);
    else { sp = Art.enemy(e.type, e.variant, Math.floor(e.t * FPS[e.type]) % Art.enemyFrames, e.scale > 1.01); k = e.scale; }
    if (e.face < 0) sp = Art.flip(sp);
    const bob = e.boss ? Math.sin(e.t * 3) * 2 : Math.sin(e.t * 5 + e.id) * 1.2, w = sp.w * k, h = sp.h * k, x = e.x - w / 2, y = e.y - h / 2 + bob;
    if (e.elite && !e.boss) { const g = glowSp(e.mini ? '#ff5a6e' : '#ffd24a'), gk = (e.r / 32) * (2.3 + 0.3 * Math.sin(R.time * 5)); c.globalAlpha = 0.6; put(g, e.x, e.y, gk); c.globalAlpha = 1; }
    c.drawImage(sp.cv, x, y, w, h);
    if (e.tell > 0) { c.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(R.time * 26)); c.drawImage(Art.tinted(sp, '#fff').cv, x, y, w, h); c.globalAlpha = 1; }
    else if (e.flash > 0) {
      const a = e.boss && e.flash > 0.12 ? 0.55 * Math.abs(Math.sin(R.time * 18)) : Math.min(0.85, e.flash * 10);
      if (a > 0.03) { c.globalAlpha = a; c.drawImage(Art.tinted(sp, '#fff').cv, x, y, w, h); c.globalAlpha = 1; }
    }
    if (e.slowT > 0 && !e.boss) { c.globalAlpha = 0.28; c.drawImage(Art.tinted(sp, '#3a7dff').cv, x, y, w, h); c.globalAlpha = 1; }
    if (e.elite && !e.boss) {
      const top = e.y - (sp.hh * k) * 0.74 + bob;
      if (!e.mini) put(crownSp(), e.x, top - 9 + Math.sin(R.time * 4) * 1.2, 1);
      if (e.hp < e.maxHp) { const bw = 40, bx = e.x - bw / 2, by = top - (e.mini ? 6 : 24); c.fillStyle = '#1d2b53'; c.fillRect(bx - 1.5, by - 1.5, bw + 3, 7); c.fillStyle = '#ff4d6d'; c.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 4); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 1.3); }
    }
  }
  function player(p) {
    const dying = G.state === 'dying' || G.state === 'dead';
    const mood = dying ? 'dead' : p.hurtT > 0 ? 'hurt' : celebrate > 0 || G.state === 'victory' ? 'happy' : 'normal';
    let sp = Art.axo(G.charId, Math.floor(p.animT * 8) % 8, mood); if (p.face < 0) sp = Art.flip(sp);
    for (const t of trail) { c.globalAlpha = (t.life / 0.28) * 0.5; c.drawImage(Art.tinted(t.sp, '#bff4ff').cv, t.x - sp.hw, t.y - sp.hh - 2, sp.w, sp.h); }
    c.globalAlpha = 1;
    if (dying) { const k = clamp(1 - G.deathT / 1.5, 0, 1); c.globalAlpha = 1 - k * 0.35; drawRot(sp, p.x, p.y - 2 - k * 30, k * 2.4 * p.face, 1 + k * 0.1); c.globalAlpha = 1; world(); return; }
    const blink = p.iframes > 0 && p.dashT <= 0 && p.hurtT <= 0.12 && Math.floor(R.time * 14) % 2 === 0;
    const tilt = p.moving && p.dashT <= 0 ? clamp(AX.input.y, -1, 1) * 0.14 * p.face : 0, sq = p.dashT > 0 ? 1.12 : 1;
    c.globalAlpha = blink ? 0.5 : 1;
    if (tilt || sq !== 1) { drawRot(sp, p.x, p.y - 2, tilt, sq); world(); } else c.drawImage(sp.cv, p.x - sp.hw, p.y - sp.hh - 2, sp.w, sp.h);
    if (p.hurtT > 0.2) { c.globalAlpha = 0.6; c.drawImage(Art.tinted(sp, '#ff4d6d').cv, p.x - sp.hw, p.y - sp.hh - 2, sp.w, sp.h); }
    c.globalAlpha = 1;
    if (p.dashT > 0 && (!trail.length || trail[trail.length - 1].life < 0.25)) trail.push({ x: p.x, y: p.y, sp, life: 0.28 });
    // health and dash bars
    const bw = 38, bh = 5, bx = p.x - bw / 2, by = p.y + 23, k = clamp(p.hp / p.maxHp, 0, 1);
    c.fillStyle = '#1d2b53'; c.fillRect(bx - 1.6, by - 1.6, bw + 3.2, bh + 3.2);
    c.fillStyle = '#4a2338'; c.fillRect(bx, by, bw, bh);
    c.fillStyle = k > 0.5 ? '#5fe08a' : k > 0.25 ? '#ffd24a' : '#ff4d6d'; c.fillRect(bx, by, bw * k, bh);
    c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(bx, by, bw * k, 1.5);
    if (p.dashCd > 0) { const dk = clamp(1 - p.dashCd / (D.player.dashCd * p.stats.dashCd), 0, 1); c.fillStyle = '#1d2b53'; c.fillRect(bx - 1.6, by + bh + 1.4, bw + 3.2, 4.4); c.fillStyle = '#7df2ff'; c.fillRect(bx, by + bh + 2.4, bw * dk, 2.4); }
  }

  function shots() {
    const p = G.p;
    // shells circling the player
    if (p) for (const w of p.weapons) {
      if (w.id !== 'shell' || !w.orbs || !w.orbs.length) continue;
      const sp = Art.weapon(w.evolved ? 'pearlOrb' : 'shell'), k = (w.st.orbR || 10) / (w.evolved ? 12 : 10);
      for (const o of w.orbs) drawRot(sp, o.x, o.y, o.a + Math.PI / 2, k);
      world();
    }
    for (const s of G.shots) {
      if (s.delay > 0 || s.kind === 'mine' || !inView(s.x, s.y, 60)) continue;
      if (s.kind === 'bubble') { const sp = Art.weapon(s.big ? 'bubbleBig' : 'bubble'), k = (s.r / 10) * (1 + 0.06 * Math.sin(R.time * 20 + s.x)); c.drawImage(sp.cv, s.x - sp.hw * k, s.y - sp.hh * k, sp.w * k, sp.h * k); }
      else if (s.kind === 'trident') { drawRot(Art.weapon(s.big ? 'tridentBig' : 'trident'), s.x, s.y, s.a, s.big ? 1.25 : 1); world(); }
      else if (s.kind === 'star') { drawRot(Art.weapon('star'), s.x, s.y, s.t * 15, s.r / 11); world(); }
      else if (s.kind === 'comet') { c.globalAlpha = 0.35; drawRot(Art.weapon('comet'), s.x - Math.cos(s.a + 1.5) * 9, s.y - Math.sin(s.a + 1.5) * 9, s.t * 12, (s.r / 13) * 0.8); c.globalAlpha = 1; drawRot(Art.weapon('comet'), s.x, s.y, s.t * 15, s.r / 13); world(); }
      else if (s.kind === 'sword') {
        const sp = Art.weapon(s.gold ? 'swordGold' : 'sword'), k = s.r / 15, cs = Math.cos(s.a), sn = Math.sin(s.a);
        c.strokeStyle = s.gold ? 'rgba(255,225,77,0.35)' : 'rgba(190,235,255,0.35)'; c.lineWidth = 9 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x - cs * 20, s.y - sn * 20); c.lineTo(s.x - cs * 95, s.y - sn * 95); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(s.x - cs * 20, s.y - sn * 20); c.lineTo(s.x - cs * 70, s.y - sn * 70); c.stroke();
        drawRot(sp, s.x, s.y, s.a, k, cs < 0); world();
      } else if (s.kind === 'ink') { put(Art.weapon('shadow'), s.x, s.y, 0.45); const sp = Art.weapon('ink'); drawRot(sp, s.x, s.y - (s.h || 0), s.t * 9, 1); world(); }
    }
    // enemy shots: bright and easy to see
    const orb = Art.weapon('eshot1'), spike = Art.weapon('eshot0');
    for (const s of G.eshots) {
      if (!inView(s.x, s.y, 20)) continue;
      if (s.kind === 0) { drawRot(spike, s.x, s.y, s.a, 1.15); }
      else { const k = (s.r / 6.6) * (1 + 0.12 * Math.sin(R.time * 16 + s.x)); c.drawImage(orb.cv, s.x - orb.hw * k, s.y - orb.hh * k, orb.w * k, orb.h * k); }
    }
    world();
  }

  function effects(dt) {
    // particles
    let glow = false;
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      if (q.delay > 0) { q.delay -= dt; continue; }
      q.t += dt;
      if (q.t >= q.life) { AX.removeAt(parts, i); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.grav * dt;
      if (q.drag) { const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; }
      const f = q.t / q.life;
      if (q.kind === 3) { glow = true; continue; }
      if (q.kind === 2) {
        const r = Math.max(0.5, q.size + q.grow * AX.easeOut(f));
        c.globalAlpha = (1 - f) * 0.9; c.beginPath(); c.arc(q.x, q.y, r, 0, TAU); c.strokeStyle = q.col; c.lineWidth = q.w * (1 - f * 0.6); c.stroke();
      } else if (q.kind === 0) {
        const sp = Art.weapon('bubble'), k = (q.size / 10) * (0.7 + 0.3 * f);
        c.globalAlpha = Math.min(1, (1 - f) * 2.2); c.drawImage(sp.cv, q.x + Math.sin(q.t * 6 + q.rot) * 2 - sp.hw * k, q.y - sp.hh * k, sp.w * k, sp.h * k);
      } else if (q.kind === 1) {
        const sp = dotSp(q.col), k = (q.size / 4) * (1 - f * 0.7);
        c.globalAlpha = Math.min(1, (1 - f) * 2); c.drawImage(sp.cv, q.x - sp.hw * k, q.y - sp.hh * k, sp.w * k, sp.h * k);
      } else {
        const sp = sparkSp(q.col), k = (q.size / 7.5) * Math.sin(Math.PI * Math.min(1, f * 1.1 + 0.1));
        c.globalAlpha = 1; drawRot(sp, q.x, q.y, q.rot + q.t * 3, Math.max(0.05, k));
      }
    }
    world(); c.globalAlpha = 1;
    // glows and lightning use additive light
    if (glow || bolts.length) {
      c.globalCompositeOperation = 'lighter';
      for (const q of parts) { if (q.kind !== 3 || q.delay > 0) continue; const f = q.t / q.life, sp = glowSp(q.col), k = (q.size / 32) * (0.6 + 0.4 * f); c.globalAlpha = (1 - f) * 0.9; c.drawImage(sp.cv, q.x - sp.hw * k, q.y - sp.hh * k, sp.w * k, sp.h * k); }
      c.lineJoin = 'round'; c.lineCap = 'round';
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i]; b.t += dt;
        if (b.t >= b.life) { AX.removeAt(bolts, i); continue; }
        const a = 1 - b.t / b.life;
        c.beginPath(); c.moveTo(b.p[0], b.p[1]); for (let k = 2; k < b.p.length; k += 2) c.lineTo(b.p[k], b.p[k + 1]);
        c.globalAlpha = a * 0.5; c.strokeStyle = b.evo ? '#ffd24a' : '#3ad0ff'; c.lineWidth = b.evo ? 11 : 8; c.stroke();
        c.globalAlpha = a; c.strokeStyle = b.evo ? '#fff6b0' : '#c8f6ff'; c.lineWidth = b.evo ? 4.6 : 3.4; c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.stroke();
      }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    // damage numbers
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i]; n.t += dt;
      if (n.t >= 0.7) { nums.splice(i, 1); continue; }
      const d = Art.digits(n.style), f = n.t / 0.7, k = n.k * (n.t < 0.1 ? 0.7 + 3.5 * n.t : n.t < 0.2 ? 1.05 - (n.t - 0.1) * 0.5 : 1), y = n.y - 30 * AX.easeOut(f);
      let w = 0; for (let j = 0; j < n.s.length; j++) w += d.list[d.map.indexOf(n.s[j])].adv * k;
      let x = n.x - w / 2;
      c.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1;
      for (let j = 0; j < n.s.length; j++) { const g = d.list[d.map.indexOf(n.s[j])]; c.drawImage(g.cv, x - (g.w - g.adv) * k / 2, y - g.h * k / 2, g.w * k, g.h * k); x += g.adv * k; }
    }
    c.globalAlpha = 1;
  }

  // Arrows at the screen edge for things worth swimming to (or away from).
  function indicators() {
    const mark = (x, y, col, sp, sk) => {
      const dx = x - R.cam.x, dy = y - R.cam.y, hw = G.view.w / 2 - 30, hh = G.view.h / 2 - 30, top = hh - 34 / R.zoom;
      if (Math.abs(dx) < hw + 14 && dy < hh + 14 && dy > -top - 14) return;
      const k = Math.min(hw / Math.abs(dx || 1), (dy < 0 ? top : hh) / Math.abs(dy || 1)), ix = R.cam.x + dx * k, iy = R.cam.y + dy * k, a = Math.atan2(dy, dx), pulse = 1 + 0.08 * Math.sin(R.time * 7);
      c.save(); c.translate(ix, iy); c.scale(pulse, pulse);
      c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.fillStyle = 'rgba(16,28,64,0.78)'; c.fill(); c.strokeStyle = col; c.lineWidth = 2.6; c.stroke();
      c.drawImage(sp.cv, -sp.hw * sk, -sp.hh * sk, sp.w * sk, sp.h * sk);
      c.rotate(a); c.beginPath(); c.moveTo(25, 0); c.lineTo(17, -6); c.lineTo(17, 6); c.closePath(); c.fillStyle = col; c.fill();
      c.restore();
    };
    for (const o of G.pickups) if (o.kind === 'chest') mark(o.x, o.y, '#ffd24a', Art.chest(Math.min(3, o.value || 1), false), 0.42);
    if (G.boss && !G.boss.dead) mark(G.boss.x, G.boss.y, '#ff4d6d', Art.get('ind:skull', () => Art.mk(12, 12, (c) => { c.scale(0.34, 0.34); Art.drawIcon(c, 'skull'); })), 1);
  }

  const specks = []; for (let i = 0; i < 44; i++) specks.push([Math.random(), Math.random(), 1 + Math.random() * 2.2, 0.12 + Math.random() * 0.3, 1.1 + Math.random() * 0.5]);
  function overlays(dt) {
    const W = R.W, H = R.H, v = stage.variant, p = G.p;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const ra = [0.075, 0.06, 0.045, 0][v];
    if (ra > 0 && R.quality > 0) {
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = W * (0.1 + i * 0.22) + Math.sin(R.time * 0.22 + i * 1.7) * W * 0.04, w = W * (0.075 + 0.03 * Math.sin(i * 2.3 + R.time * 0.35));
        const g = c.createLinearGradient(0, 0, 0, H * 0.92); g.addColorStop(0, 'rgba(255,255,225,' + ra + ')'); g.addColorStop(1, 'rgba(255,255,225,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w * 1.7 - W * 0.17, H); c.lineTo(x - W * 0.23, H); c.closePath(); c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    }
    c.fillStyle = v === 3 ? '#9ff6ff' : '#ffffff';
    for (const s of specks) {
      const x = (((s[0] * W - R.cam.x * R.Z * s[4] + R.time * 6 * R.dpr) % W) + W) % W, y = (((s[1] * H - R.cam.y * R.Z * s[4] - R.time * 9 * R.dpr * s[2]) % H) + H) % H;
      c.globalAlpha = s[3]; c.fillRect(x, y, s[2] * R.dpr, s[2] * R.dpr);
    }
    c.globalAlpha = 1;
    c.drawImage(Art.vignette(stage.bg.dark, stage.bg.deep).cv, 0, 0, W, H);
    const low = p && !R.menu && G.state === 'play' && p.hp < p.maxHp * 0.3 ? 0.25 + 0.2 * Math.sin(R.time * 6) : 0, red = Math.max(hurtFlash, low);
    if (red > 0.01) { c.globalAlpha = Math.min(1, red * 1.3); c.drawImage(Art.vignette(0.42, '#ff1038').cv, 0, 0, W, H); c.globalAlpha = 1; }
    if (goldFlash > 0.01) { c.fillStyle = 'rgba(255,225,120,' + goldFlash * 0.5 + ')'; c.fillRect(0, 0, W, H); }
    if (whiteFlash > 0.01) { c.fillStyle = 'rgba(255,255,255,' + whiteFlash + ')'; c.fillRect(0, 0, W, H); }
    hurtFlash = Math.max(0, hurtFlash - dt * 1.8); whiteFlash = Math.max(0, whiteFlash - dt * 2.2); goldFlash = Math.max(0, goldFlash - dt * 1.6);
  }

  // ---------------------------------------------------------------- one frame
  // dt: real seconds since the last frame. In menu mode only the scenery is drawn and the camera drifts.
  R.frame = function (dt, menu) {
    if (!stage) return;
    R.time += dt; R.menu = !!menu; hitSparks = 0;
    if (celebrate > 0) celebrate -= dt;
    for (let i = queue.length - 1; i >= 0; i--) { const q = queue[i]; q.t -= dt; if (q.t <= 0) { queue.splice(i, 1); q.fn(); } }
    for (let i = trail.length - 1; i >= 0; i--) { trail[i].life -= dt; if (trail[i].life <= 0) trail.splice(i, 1); }
    if (menu) { R.cam.x += dt * 14; R.cam.y = Math.sin(R.time * 0.1) * 60; } else { R.cam.x = G.cam.x; R.cam.y = G.cam.y; }
    let camX = R.cam.x, camY = R.cam.y;
    if (R.shakeAmp > 0.05) { camX += rand(-1, 1) * R.shakeAmp; camY += rand(-1, 1) * R.shakeAmp; R.shakeAmp *= Math.exp(-dt * 9); } else R.shakeAmp = 0;
    // a few bubbles rising from the floor keep the scene alive
    ambientT -= dt;
    if (ambientT <= 0) { ambientT = 0.35; P(0, camX + rand(-0.5, 0.5) * G.view.w, camY + rand(-0.2, 0.55) * G.view.h, rand(-6, 6), -rand(26, 50), rand(1.8, 3), rand(3, 6.5), '#fff'); }

    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.imageSmoothingEnabled = true;
    floor(camX, camY);
    R.tx = R.W / 2 - camX * R.Z; R.ty = R.H / 2 - camY * R.Z;
    world();
    decor(camX, camY);
    caustics(camX, camY);
    world();
    if (!menu && G.p) { ground(); pickups(); entities(); shots(); }
    effects(dt);
    if (!menu && G.p) indicators();
    overlays(dt);
  };

  AX.on('levelup', () => fx.levelUp());
})();
