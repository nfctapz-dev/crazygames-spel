// Prints how much enemy HP and XP each stage sends in per second, minute by minute, after the
// automatic scaling in D.norm. Usage: node test/inflow.js
const path = require('path');
for (const f of ['util', 'data']) require(path.join(__dirname, '..', 'src', f + '.js'));
const D = globalThis.AX.D;
const hpTime = (t) => { const m = t / 60; return 1 + m * D.tune.hpA + m * m * D.tune.hpB + m * m * m * D.tune.hpC; };
const stageMul = (st, t) => 1 + (st.hpMul - 1) * Math.min(1, Math.max(0, D.tune.ramp0 + t / D.tune.rampT));
for (const st of D.stages) {
  const out = [];
  for (let m = 0; m < 10; m++) {
    const t = m * 60 + 30, f = D.inflow(st, t), r = D.inflow(D.stages[0], t), nm = D.norm(st, t);
    out.push(`${m}m raw x${(f.hp / r.hp).toFixed(1)} n ${f.n.toFixed(1)}/s hp ${Math.round(f.hp * nm.hp * stageMul(st, t) * hpTime(t))}/s (x${(f.hp * nm.hp * stageMul(st, t) / r.hp).toFixed(2)}) xp x${(f.xp * nm.xp / r.xp).toFixed(2)}`);
  }
  console.log(st.id.padEnd(6), out.join(' | '));
}
