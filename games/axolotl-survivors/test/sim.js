// Headless balance test. Plays full runs with simple bots, far faster than real time.
// Usage: node test/sim.js [stage] [runs] [skill: novice|avg|good] [metaLevel 0-5] [char]
const path = require('path');
for (const f of ['util', 'data', 'save', 'game', 'weapons']) require(path.join(__dirname, '..', 'src', f + '.js'));
const AX = globalThis.AX, G = AX.G, D = AX.D;

function makeBot(skill, rng) {
  const cfg = { novice: { react: 0.35, noise: 0.22, see: 120, greed: 0.6, dash: 0.2 }, avg: { react: 0.22, noise: 0.12, see: 150, greed: 0.8, dash: 0.6 }, good: { react: 0.08, noise: 0.03, see: 190, greed: 1, dash: 1 } }[skill];
  let timer = 0, wander = rng() * 6.28;
  return function (dt) {
    timer -= dt;
    if (timer > 0) return;
    timer = cfg.react;
    const p = G.p;
    let fx = 0, fy = 0, close = 0;
    G.grid.query(p.x, p.y, cfg.see + G.maxR, (e) => {
      if (e.dead) return;
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.max(4, Math.hypot(dx, dy) - e.r);
      if (d > cfg.see) return;
      const w = (e.boss || e.elite ? 3 : 1) * 900 / (d * d);
      fx += (dx / d) * w; fy += (dy / d) * w;
      if (d < 46) close++;
    });
    for (const s of G.eshots) { const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy); if (d < cfg.see * 0.8) { const w = 500 / (d * d + 30); fx += (dx / d) * w; fy += (dy / d) * w; } }
    let urgent = false;
    for (const t of G.teles) {
      if (t.type === 'circle') { const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy) || 1; if (d < t.r + 30) { fx += (dx / d) * 6; fy += (dy / d) * 6; urgent = true; } }
      else { const rx = p.x - t.x, ry = p.y - t.y, along = rx * t.dx + ry * t.dy, side = rx * -t.dy + ry * t.dx; if (along > -20 && along < t.len + 40 && Math.abs(side) < t.w + 30) { const sgn = side >= 0 ? 1 : -1; fx += -t.dy * sgn * 6; fy += t.dx * sgn * 6; urgent = true; } }
    }
    const danger = Math.hypot(fx, fy);
    // go for pearls when it is calm
    let gx = 0, gy = 0, bd = 320 * 320;
    for (const o of G.pickups) { const dx = o.x - p.x, dy = o.y - p.y, d2 = dx * dx + dy * dy; const pri = o.kind === 'chest' ? 0.15 : o.kind === 'xp' ? 1 : 0.5; if (d2 * pri < bd) { bd = d2 * pri; gx = dx; gy = dy; } }
    const gl = Math.hypot(gx, gy);
    let mx, my;
    if (gl > 0 && danger < 1.2 / cfg.greed) { mx = gx / gl + fx * 0.6; my = gy / gl + fy * 0.6; }
    else if (danger > 0.02) { mx = fx; my = fy; }
    else { wander += (rng() - 0.5) * 0.8; mx = Math.cos(wander); my = Math.sin(wander); }
    if (rng() < cfg.noise) { const a = rng() * 6.28; mx = Math.cos(a); my = Math.sin(a); }
    const l = Math.hypot(mx, my) || 1;
    AX.input.x = mx / l; AX.input.y = my / l;
    if ((close >= 3 || urgent) && rng() < cfg.dash) AX.input.dash = true;
  };
}

function pickSmart(choices, rng) {
  const p = G.p;
  const score = (c) => {
    if (c.kind === 'evo') return 100;
    if (c.kind === 'weapon' && !c.isNew) return 50 + c.level;
    if (c.kind === 'weapon' && c.isNew) return p.weapons.length < 4 ? 45 : 20;
    if (c.kind === 'passive' && c.evolves) return 40;
    if (c.kind === 'passive') return 25 + (c.isNew ? 0 : 5);
    return 1;
  };
  let best = 0, bs = -1;
  choices.forEach((c, i) => { const s = score(c) + rng() * 8; if (s > bs) { bs = s; best = i; } });
  return best;
}

function run(opts) {
  let seed = opts.seed;
  const rng = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  AX.save.reset();
  const S = AX.S();
  for (const m of D.meta) S.meta[m.id] = Math.min(m.max, opts.meta);
  if (opts.meta < 5) { S.meta.revive = 0; S.meta.twin = 0; }
  AX.Game.start({ stage: opts.stage, char: opts.char, seed: opts.seed });
  const bot = makeBot(opts.skill, rng), dt = 1 / 30;
  const marks = {}, lvAt = {};
  let steps = 0, peak = 0;
  while (G.state !== 'dead' && steps < 30 * (opts.maxTime || 660)) {
    if (G.state === 'levelup') { const dumb = opts.skill === 'novice' ? 1 : opts.skill === 'avg' ? 0.4 : 0; AX.Game.choose(rng() < dumb ? Math.floor(rng() * G.choices.length) : pickSmart(G.choices, rng)); continue; }
    if (G.state === 'chest') { AX.Game.closeChest(); continue; }
    if (G.state === 'victory') break;
    bot(dt);
    AX.Game.step(dt);
    steps++;
    peak = Math.max(peak, G.enemies.length);
    const m = Math.floor(G.t / 60);
    if (!(m in lvAt)) { lvAt[m] = G.p.level; marks[m] = { lv: G.p.level, kills: G.kills, hp: Math.round(G.p.hp), en: G.enemies.length }; }
  }
  const r = AX.Game.result();
  return { time: G.t, level: G.p.level, kills: G.kills, coins: r.coins, cleared: G.cleared, state: G.state, lvAt, marks, peak, weapons: r.weapons, bossHp: G.boss ? G.boss.hp / G.boss.maxHp : null, dmgTaken: G.dmgTaken, evos: G.evos.length, dmgBy: Object.assign({}, G.dmgBy), lastHit: G.lastHit, hpMax: G.p.maxHp };
}

if (require.main === module) {
  const [stage = 'reef', runs = '10', skill = 'avg', meta = '0', char = 'pinky', tune, maxTime = '780'] = process.argv.slice(2);
  if (tune) Object.assign(D.tune, JSON.parse(tune));
  if (process.env.VIEW) { const [w, h] = process.env.VIEW.split('x').map(Number); G.view.w = w; G.view.h = h; }   // VIEW=469x704 plays on a phone-sized view
  const res = [];
  const t0 = Date.now();
  for (let i = 0; i < +runs; i++) res.push(run({ stage, skill, meta: +meta, char, seed: 1000 + i * 77, maxTime: +maxTime }));
  res.sort((a, b) => a.time - b.time);
  const med = (f) => { const v = res.map(f).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
  const fmt = AX.fmtTime;
  console.log(`${stage} ${skill} meta${meta} ${char}: time min ${fmt(res[0].time)} med ${fmt(med((r) => r.time))} max ${fmt(res[res.length - 1].time)} | level med ${med((r) => r.level)} | kills med ${med((r) => r.kills)} | coins med ${med((r) => r.coins)} | cleared ${res.filter((r) => r.cleared).length}/${res.length} | evos med ${med((r) => r.evos)} | peak enemies ${Math.max(...res.map((r) => r.peak))} | ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const by = {}; let tot = 0; for (const r of res) for (const k in r.dmgBy) { by[k] = (by[k] || 0) + r.dmgBy[k]; tot += r.dmgBy[k]; }
  console.log('  damage taken from:', Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ' ' + Math.round(v / tot * 100) + '%').join(', '), '| deaths:', res.filter((r) => r.state === 'dead').map((r) => fmt(r.time) + ' ' + r.lastHit).join(', '));
  const mid = res[Math.floor(res.length / 2)];
  console.log('  median run by minute:', Object.entries(mid.marks).map(([m, v]) => `${m}m L${v.lv} k${v.kills} hp${v.hp} e${v.en}`).join(' | '));
  console.log('  weapons:', mid.weapons.map((w) => `${w.name} L${w.level} ${Math.round(w.total / 1000)}k`).join(', '), mid.bossHp != null ? `| boss hp left ${(mid.bossHp * 100).toFixed(0)}%` : '');
}
module.exports = { run };
