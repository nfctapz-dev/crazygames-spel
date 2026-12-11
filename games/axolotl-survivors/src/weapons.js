// Weapon behaviour: when each weapon fires, how its shots move and what they hit.
(function () {
  const AX = (typeof window !== 'undefined' ? window : globalThis).AX;
  const R = AX.R, TAU = AX.TAU, G = AX.G;
  const W = (AX.W = {});

  // Effective numbers for a weapon at its current level, with the player's bonuses applied.
  W.stats = function (w) {
    const b = w.def.base;
    const s = { dmg: b.dmg, cd: b.cd, amount: b.amount, speed: b.speed || 0, pierce: b.pierce || 0, area: b.area || 1, duration: b.duration || 0, kb: b.kb || 0, radius: b.radius || 0, chains: b.chains || 0, slow: b.slow || 0 };
    if (!w.evolved) {
      for (let i = 0; i < w.level - 1; i++) {
        const u = w.def.ups[i];
        if (u.dmg) s.dmg += u.dmg; if (u.amount) s.amount += u.amount; if (u.pierce) s.pierce += u.pierce; if (u.area) s.area += u.area;
        if (u.duration) s.duration += u.duration; if (u.cdMul) s.cd *= u.cdMul; if (u.chains) s.chains += u.chains; if (u.slow) s.slow += u.slow;
      }
    }
    const ps = G.p.stats;
    s.cd *= ps.cooldown; s.area *= ps.area;
    if (w.id !== 'whirl') s.amount += ps.amount;
    return s;
  };
  W.init = function (w) {
    w.st = {}; w.orbs = [];
    if (w.id === 'shell' && w.evolved) { w.st.on = true; w.st.tl = 1e9; w.st.grow = 0; }
  };

  function explode(x, y, rad, dmg, kb, w) {
    G.grid.query(x, y, rad + G.maxR, (e) => {
      if (e.dead) return;
      const dx = e.x - x, dy = e.y - y, rr = rad + e.r;
      if (dx * dx + dy * dy < rr * rr) G.damage(e, dmg, Math.atan2(dy, dx), kb, w);
    });
    AX.fx.explosion(x, y, rad); AX.sfx.boom();
  }
  function slowDown(e, amt, dur) { if (amt >= e.slowAmt || e.slowT <= 0) e.slowAmt = amt; if (dur > e.slowT) e.slowT = dur; }

  // ---------------------------------------------------------------- firing
  const fire = {
    bubble(w, dt, p) {
      const s = w.s, evo = w.evolved;
      w.t -= dt;
      if (w.t <= 0) { w.t += s.cd; w.q += s.amount; }
      if (w.q > 0) {
        w.qt -= dt;
        while (w.q > 0 && w.qt <= 0) {
          w.qt += evo ? 0.03 : 0.075; w.q--;
          const t = G.nearest(p.x, p.y, 560);
          let a = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(p.aimY, p.aimX);
          a += R.range(-1, 1) * (evo ? 0.2 : 0.07);
          G.shots.push({ kind: 'bubble', x: p.x + Math.cos(a) * 12, y: p.y + Math.sin(a) * 12, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, r: (evo ? 10 : 7) * s.area, dmg: s.dmg, pierce: s.pierce,
            life: 1.5, kb: s.kb, w, hit: [], burst: evo ? w.def.base.burst * s.area : 0, big: evo, t: 0 });
          AX.sfx.shoot();
        }
        if (w.q <= 0) w.qt = 0;
      }
    },
    shell(w, dt, p) {
      const s = w.s, st = w.st, evo = w.evolved;
      st.rot = (st.rot || 0) + dt * (evo ? 2.6 : 3.3);
      if (!st.on) { w.t -= dt; if (w.t <= 0) { st.on = true; st.tl = s.duration; st.grow = 0; AX.sfx.shell(); } else { w.orbs.length = 0; return; } }
      st.tl -= dt;
      st.grow = st.tl < 0.25 ? Math.max(0, st.tl / 0.25) : Math.min(1, st.grow + dt * 4);
      const n = s.amount, rad = s.radius * s.area * (0.3 + 0.7 * st.grow), orbR = (evo ? 14 : 10) * Math.sqrt(s.area);
      w.orbs.length = n; st.orbR = orbR;
      for (let i = 0; i < n; i++) {
        const a = st.rot + (i / n) * TAU, ox = p.x + Math.cos(a) * rad, oy = p.y + Math.sin(a) * rad;
        const o = w.orbs[i] || (w.orbs[i] = { x: 0, y: 0, a: 0 }); o.x = ox; o.y = oy; o.a = a;
        G.grid.query(ox, oy, orbR + G.maxR, (e) => {
          if (e.dead || G.clock < e.hc[w.slot]) return;
          const dx = e.x - ox, dy = e.y - oy, rr = orbR + e.r;
          if (dx * dx + dy * dy < rr * rr) { e.hc[w.slot] = G.clock + (evo ? 0.3 : 0.42); G.damage(e, s.dmg, Math.atan2(e.y - p.y, e.x - p.x), s.kb, w); AX.sfx.clack(); }
        });
      }
      if (st.tl <= 0) { st.on = false; w.t = Math.max(0.15, s.cd - s.duration); w.orbs.length = 0; }
    },
    star(w, dt, p) {
      const s = w.s;
      w.t -= dt;
      if (w.t > 0) return;
      w.t += s.cd;
      const n = s.amount;
      if (w.evolved) {
        w.st.off = (w.st.off || 0) + 0.7;
        for (let i = 0; i < n; i++) G.shots.push({ kind: 'comet', x: p.x, y: p.y, ox: p.x, oy: p.y, a: w.st.off + (i / n) * TAU, rad: 8, r: 13 * s.area, dmg: s.dmg, pierce: 9999, life: 2.4, kb: s.kb, w, hit: [], t: 0, vx: 0, vy: 0 });
      } else {
        const t = G.nearest(p.x, p.y, 480), base = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(p.aimY, p.aimX);
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.32;
          G.shots.push({ kind: 'star', x: p.x, y: p.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, r: 11 * s.area, dmg: s.dmg, pierce: 9999, life: 4, kb: s.kb, w, hit: [], ret: false, rt: 0.5, t: 0, sp: s.speed });
        }
      }
      AX.sfx.throw();
    },
    zap(w, dt, p) {
      const s = w.s;
      w.t -= dt;
      if (w.t > 0) return;
      w.t += s.cd;
      const range = 250 * s.area, hop = 170 * s.area, stun = w.def.base.stun || 0;
      let fired = false;
      for (let b = 0; b < s.amount; b++) {
        let cur = b === 0 ? G.nearest(p.x, p.y, range) : G.randomEnemy(p.x, p.y, range);
        if (!cur) break;
        fired = true;
        const pts = [p.x, p.y], ids = [];
        for (let c = 0; c < s.chains && cur; c++) {
          const px = pts[pts.length - 2], py = pts[pts.length - 1];
          pts.push(cur.x, cur.y); ids.push(cur.id);
          if (stun) cur.stunT = Math.max(cur.stunT, stun);
          G.damage(cur, s.dmg, Math.atan2(cur.y - py, cur.x - px), s.kb, w);
          cur = G.nearest(cur.x, cur.y, hop, ids);
        }
        AX.fx.bolt(pts, w.evolved);
      }
      if (fired) AX.sfx.zap(); else w.t = 0.25;
    },
    trident(w, dt, p) {
      const s = w.s;
      const aim = () => { const t = G.nearest(p.x, p.y, 520); return t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(p.aimY, p.aimX); };
      const shoot = (a, off) => {
        const px = -Math.sin(a) * off, py = Math.cos(a) * off, big = w.evolved;
        G.shots.push({ kind: 'trident', x: p.x + px, y: p.y + py, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, r: 9 * s.area, dmg: s.dmg, pierce: s.pierce, life: 1.25, kb: s.kb, w, hit: [], a, big, t: 0 });
      };
      w.t -= dt;
      if (w.t <= 0) {
        w.t += s.cd;
        if (w.def.base.fan) { const a = aim(), n = s.amount; for (let i = 0; i < n; i++) shoot(a + (i - (n - 1) / 2) * 0.2, 0); AX.sfx.throw(); }
        else w.q += s.amount;
      }
      if (w.q > 0) {
        w.qt -= dt;
        while (w.q > 0 && w.qt <= 0) { w.qt += 0.09; w.q--; shoot(aim(), (w.q % 2 ? 1 : -1) * 6 * Math.ceil(w.q / 2)); AX.sfx.throw(); }
        if (w.q <= 0) w.qt = 0;
      }
    },
    mine(w, dt, p) {
      const s = w.s, b = w.def.base;
      w.t -= dt;
      if (w.t > 0) return;
      w.t += s.cd;
      let count = 0;
      for (const o of G.shots) if (o.kind === 'mine' && o.w === w) count++;
      for (let i = 0; i < s.amount; i++) {
        if (count + i >= 16) { const old = G.shots.find((o) => o.kind === 'mine' && o.w === w && o.life > 0.05); if (old) old.life = 0.01; }
        const a = R.f() * TAU, v = i === 0 ? 0 : R.range(140, 240);
        G.shots.push({ kind: 'mine', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 9, arm: 0.35, life: 7, dmg: s.dmg, rad: s.radius * s.area, kb: s.kb, w, seek: !!b.seek, triple: !!b.triple, t: R.f() * 3 });
      }
      AX.sfx.drop();
    },
    whirl(w, dt, p) {
      const s = w.s, st = w.st, b = w.def.base, rad = s.radius * s.area;
      st.rad = rad; st.rot = (st.rot || 0) + dt * 2.4;
      w.t -= dt;
      if (w.t <= 0) {
        w.t += s.cd;
        let any = false;
        G.grid.query(p.x, p.y, rad + G.maxR, (e) => {
          if (e.dead) return;
          const dx = e.x - p.x, dy = e.y - p.y, rr = rad + e.r;
          if (dx * dx + dy * dy > rr * rr) return;
          slowDown(e, s.slow, s.cd + 0.2);
          G.damage(e, s.dmg, 0, 0, w); any = true;
          if (e.dead && b.leech) { st.k = (st.k || 0) + 1; if (st.k >= 10) { st.k = 0; if (p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + 1); AX.fx.heal(1); } } }
        });
        if (any) AX.sfx.whirl();
        if (b.vacuum) for (const o of G.pickups) if (!o.pull && o.kind !== 'chest') { const dx = o.x - p.x, dy = o.y - p.y; if (dx * dx + dy * dy < rad * rad) o.pull = true; }
      }
    },
    ink(w, dt, p) {
      const s = w.s;
      w.t -= dt;
      if (w.t > 0) return;
      w.t += s.cd;
      for (let i = 0; i < s.amount; i++) {
        const t = G.randomEnemy(p.x, p.y, 330);
        const tx = t ? t.x : p.x + R.range(-160, 160), ty = t ? t.y : p.y + R.range(-160, 160);
        G.shots.push({ kind: 'ink', x: p.x, y: p.y, sx: p.x, sy: p.y, tx, ty, t: 0, dur: 0.42, delay: i * 0.12, r: 8, w, dmg: s.dmg, rad: s.radius * s.area, dura: s.duration, slow: s.slow });
      }
      AX.sfx.lob();
    },
    sonar(w, dt, p) {
      const s = w.s;
      w.t -= dt;
      if (w.t <= 0) { w.t += s.cd; w.q += s.amount; }
      if (w.q > 0) {
        w.qt -= dt;
        if (w.qt <= 0) {
          w.qt = 0.3; w.q--;
          const max = s.radius * s.area;
          G.zones.push({ kind: 'sonar', x: p.x, y: p.y, r: 10, max, speed: max / 0.5, dmg: s.dmg, kb: s.kb, w, hit: [], vacuum: !!w.def.base.vacuum, big: w.evolved });
          AX.sfx.sonar();
        }
      }
    },
    sword(w, dt, p) {
      const s = w.s;
      w.t -= dt;
      if (w.t > 0) return;
      w.t += s.cd;
      const diag = Math.hypot(G.view.w, G.view.h);
      for (let i = 0; i < s.amount; i++) {
        const t = G.randomEnemy(p.x, p.y, 380);
        const tx = t ? t.x : p.x + R.range(-150, 150), ty = t ? t.y : p.y + R.range(-150, 150);
        const a = R.f() * TAU, dx = Math.cos(a), dy = Math.sin(a);
        G.shots.push({ kind: 'sword', x: tx - dx * diag * 0.62, y: ty - dy * diag * 0.62, vx: dx * s.speed, vy: dy * s.speed, r: 15 * s.area, dmg: s.dmg, pierce: 9999, life: (diag * 1.3) / s.speed, kb: s.kb, w, hit: [], a,
          delay: i * 0.14, gold: w.evolved, t: 0, sfx: true });
      }
    },
  };

  // ---------------------------------------------------------------- shots
  function collide(s, ang) {
    let done = false;
    G.grid.query(s.x, s.y, s.r + G.maxR, (e) => {
      if (e.dead || done) return;
      const dx = e.x - s.x, dy = e.y - s.y, rr = s.r + e.r;
      if (dx * dx + dy * dy > rr * rr || s.hit.indexOf(e.id) >= 0) return;
      s.hit.push(e.id);
      G.damage(e, s.dmg, ang, s.kb, s.w);
      if (s.burst) {
        const br = s.burst;
        G.grid.query(s.x, s.y, br + G.maxR, (o) => { if (o === e || o.dead) return; const ox = o.x - s.x, oy = o.y - s.y, r2 = br + o.r; if (ox * ox + oy * oy < r2 * r2) G.damage(o, s.dmg * 0.6, Math.atan2(oy, ox), s.kb * 0.5, s.w); });
        AX.fx.burst(s.x, s.y, br);
      }
      if (--s.pierce <= 0) { done = true; return true; }
    });
    return done;
  }

  function updateShots(dt) {
    const shots = G.shots, p = G.p;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      if (s.delay > 0) { s.delay -= dt; if (s.kind === 'ink') { s.sx = s.x = p.x; s.sy = s.y = p.y; } continue; }
      let dead = false;
      s.t += dt;
      if (s.kind === 'mine') {
        if (s.vx || s.vy) { s.x += s.vx * dt; s.y += s.vy * dt; const k = Math.pow(0.02, dt); s.vx *= k; s.vy *= k; }
        s.arm -= dt; s.life -= dt;
        let trig = s.life <= 0;
        if (s.arm <= 0 && !trig) {
          if (s.seek) { const t = G.nearest(s.x, s.y, 320); if (t) { const d = Math.hypot(t.x - s.x, t.y - s.y) || 1; s.x += ((t.x - s.x) / d) * 110 * dt; s.y += ((t.y - s.y) / d) * 110 * dt; } }
          G.grid.query(s.x, s.y, 24 + G.maxR, (e) => { if (e.dead) return; const dx = e.x - s.x, dy = e.y - s.y, rr = 24 + e.r; if (dx * dx + dy * dy < rr * rr) { trig = true; return true; } });
        }
        if (trig) {
          explode(s.x, s.y, s.rad, s.dmg, s.kb, s.w);
          if (s.triple) for (let k = 1; k <= 2; k++) G.zones.push({ kind: 'blast', x: s.x + R.range(-30, 30), y: s.y + R.range(-30, 30), r: s.rad, dmg: s.dmg * 0.7, kb: s.kb, w: s.w, delay: k * 0.2 });
          dead = true;
        }
      } else if (s.kind === 'ink') {
        const f = Math.min(1, s.t / s.dur);
        s.x = s.sx + (s.tx - s.sx) * f; s.y = s.sy + (s.ty - s.sy) * f; s.h = Math.sin(f * Math.PI) * 46;
        if (f >= 1) {
          G.zones.push({ kind: 'ink', x: s.tx, y: s.ty, r: s.rad, life: s.dura, dur: s.dura, tick: 0, every: 0.4, dmg: s.dmg, slow: s.slow, w: s.w, t: 0, seed: R.f() * 100 });
          AX.fx.splash(s.tx, s.ty, s.rad); AX.sfx.splat();
          dead = true;
        }
      } else if (s.kind === 'comet') {
        const px = s.x, py = s.y;
        s.a += dt * 2.7; s.rad += dt * 175;
        s.x = s.ox + Math.cos(s.a) * s.rad; s.y = s.oy + Math.sin(s.a) * s.rad; s.life -= dt;
        collide(s, Math.atan2(s.y - py, s.x - px));
        if (s.life <= 0) dead = true;
      } else if (s.kind === 'star') {
        s.life -= dt;
        if (!s.ret) {
          const k = Math.pow(0.12, dt); s.vx *= k; s.vy *= k; s.rt -= dt;
          if (s.rt <= 0) { s.ret = true; s.hit.length = 0; }
        } else {
          const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(s.sp * 1.25, Math.hypot(s.vx, s.vy) + 900 * dt);
          s.vx = (dx / d) * sp; s.vy = (dy / d) * sp;
          if (d < 20) dead = true;
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        collide(s, Math.atan2(s.vy, s.vx));
        if (s.life <= 0) dead = true;
      } else {
        if (s.sfx) { s.sfx = false; AX.sfx.swish(); }
        s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
        if (collide(s, Math.atan2(s.vy, s.vx)) || s.life <= 0) { dead = true; if (s.kind === 'bubble') AX.fx.bubblePop(s.x, s.y, s.r); }
      }
      if (dead) AX.removeAt(shots, i);
    }
  }

  // ---------------------------------------------------------------- zones (ink clouds, sonar rings, delayed blasts)
  function updateZones(dt) {
    const zs = G.zones;
    for (let i = zs.length - 1; i >= 0; i--) {
      const z = zs[i];
      let dead = false;
      if (z.kind === 'ink') {
        z.t += dt; z.life -= dt; z.tick -= dt;
        if (z.tick <= 0) {
          z.tick += z.every;
          G.grid.query(z.x, z.y, z.r + G.maxR, (e) => {
            if (e.dead) return;
            const dx = e.x - z.x, dy = e.y - z.y, rr = z.r + e.r * 0.5;
            if (dx * dx + dy * dy < rr * rr) { slowDown(e, z.slow, z.every + 0.15); G.damage(e, z.dmg, 0, 0, z.w); }
          });
        }
        if (z.life <= 0) dead = true;
      } else if (z.kind === 'sonar') {
        z.r += z.speed * dt;
        G.grid.query(z.x, z.y, z.r + G.maxR, (e) => {
          if (e.dead) return;
          const dx = e.x - z.x, dy = e.y - z.y, rr = z.r + e.r;
          if (dx * dx + dy * dy < rr * rr && z.hit.indexOf(e.id) < 0) { z.hit.push(e.id); G.damage(e, z.dmg, Math.atan2(dy, dx), z.kb, z.w); }
        });
        if (z.vacuum) for (const o of G.pickups) if (!o.pull && o.kind !== 'chest') { const dx = o.x - z.x, dy = o.y - z.y; if (dx * dx + dy * dy < z.r * z.r) o.pull = true; }
        if (z.r >= z.max) dead = true;
      } else if (z.kind === 'blast') {
        z.delay -= dt;
        if (z.delay <= 0) { explode(z.x, z.y, z.r, z.dmg, z.kb, z.w); dead = true; }
      }
      if (dead) AX.removeAt(zs, i);
    }
  }

  W.update = function (dt) {
    const p = G.p;
    for (let i = 0; i < p.weapons.length; i++) { const w = p.weapons[i]; fire[w.id](w, dt, p); }
    updateShots(dt);
    updateZones(dt);
  };
})();
