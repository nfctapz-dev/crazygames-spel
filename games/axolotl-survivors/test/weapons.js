// Weapon balance table: every weapon alone, at several levels, against the same enemy flow.
// Usage: node test/weapons.js [stage]
const path = require('path');
for (const f of ['util', 'data', 'save', 'game', 'weapons']) require(path.join(__dirname, '..', 'src', f + '.js'));
const AX = globalThis.AX, G = AX.G, D = AX.D;
const stage = process.argv[2] || 'reef';

function trial(id, level, evo, t0, dur, seed, brawl) {
  AX.save.reset();
  AX.Game.start({ stage, char: 'pinky', seed });
  const p = G.p, def = D.weapons.find((w) => w.id === id);
  p.weapons.length = 0; p.passives.length = 0;
  const w = { id, def: evo ? def.evo : def, level, evolved: !!evo, t: 0.5, slot: 0, total: 0, q: 0, qt: 0, st: {}, s: null };
  p.weapons.push(w);
  if (evo) p.passives.push({ id: def.evo.needs, level: 1 });
  G.base.regen = 0; G.recalc(); AX.W.init(w);
  G.t = t0; while (G.evIdx < G.events.length && G.events[G.evIdx].t < t0) G.evIdx++;
  let s = seed; const rng = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let ang = 0, hits = 0, timer = 0;
  const dt = 1 / 30;
  for (let i = 0; i < dur * 30; i++) {
    if (G.state === 'levelup') { G.state = 'play'; G.pending = 0; }
    if (G.state === 'chest') AX.Game.closeChest();
    // simple kiting: run away from the centre of nearby enemies, with a slow turn
    timer -= dt;
    if (timer <= 0) {
      timer = 0.2; let fx = 0, fy = 0;
      G.grid.query(p.x, p.y, 170, (e) => { if (e.dead) return; const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1; fx += dx / (d * d); fy += dy / (d * d); });
      if (brawl) { // stay close: circle the nearest enemy
        const t = G.nearest(p.x, p.y, 600);
        if (t) { const a = Math.atan2(t.y - p.y, t.x - p.x), d = Math.hypot(t.x - p.x, t.y - p.y); ang = d > 70 ? a + 0.5 : a + 2.0; } else ang += (rng() - 0.5);
      } else if (Math.hypot(fx, fy) > 0.004) ang = Math.atan2(fy, fx) + (rng() - 0.5) * 0.6; else ang += (rng() - 0.5);
      AX.input.x = Math.cos(ang); AX.input.y = Math.sin(ang);
    }
    const hp = p.hp;
    AX.Game.step(dt);
    if (p.hp < hp) hits++;
    p.hp = p.maxHp;
    if (G.state === 'dying' || G.state === 'dead') { G.state = 'play'; p.hp = p.maxHp; }
  }
  return { dps: w.total / dur, kills: G.kills, hits, left: G.enemies.length };
}

const rows = [];
for (const def of D.weapons) {
  const cfgs = [[1, false, 15, 60], [3, false, 120, 75], [6, false, 240, 90], [6, true, 420, 90]];
  const out = cfgs.map(([lv, evo, t0, dur]) => { let a = { dps: 0, kills: 0, hits: 0, left: 0 }; const N = 3; for (let k = 0; k < N; k++) { const r = trial(def.id, lv, evo, t0, dur, 500 + k * 31, process.argv[3] === 'brawl'); for (const key in a) a[key] += r[key] / N; } return a; });
  rows.push([def.name.padEnd(16), ...out.map((o) => `${String(Math.round(o.dps)).padStart(5)} dps ${String(Math.round(o.kills)).padStart(4)}k ${String(Math.round(o.hits)).padStart(3)}h ${String(Math.round(o.left)).padStart(3)}e`)]);
}
console.log('weapon           | L1 @0:15 (60s)            | L3 @2:00 (75s)            | L6 @4:00 (90s)            | EVO @7:00 (90s)');
for (const r of rows) console.log(r.join(' | '));
