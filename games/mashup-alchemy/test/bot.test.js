// Plays the game without a screen to see how fast discoveries come: node test/bot.test.js
require('../src/data.js'); require('../src/util.js'); require('../src/mix.js'); require('../src/game.js');
const G = MA.Game, M = MA.Mix, U = MA.U;
function run(name, choose, mixes, marks) {
  G.reset();
  const rnd = U.seeded(42);
  let wishes = 0, ranks = 0, hintsUsed = 0, rows = [];
  for (let n = 1; n <= mixes; n++) {
    const [a, b] = choose(rnd, n);
    const out = G.mix(a, b);
    if (out) for (const e of out.events) { if (e.type === 'wish') wishes++; if (e.type === 'rank') ranks++; }
    if (marks.includes(n)) rows.push(n + ' mixes: ' + G.count() + ' found, ' + G.mashCount() + ' mashups, ' + wishes + ' wishes, rank ' + G.rank().cur.name + ', hints ' + G.S().hints + ', ready now ' + G.readyNow());
  }
  console.log('--- ' + name); console.log(rows.join('\n'));
}
const S = () => G.S();
const any = (rnd) => { const all = G.list('all'); return all[Math.floor(rnd() * all.length)]; };
const el = (rnd) => G.list('els')[Math.floor(rnd() * G.list('els').length)];
const hotEl = (rnd) => { const hot = G.list('els').filter((k) => G.isHot(k)); return hot.length ? hot[Math.floor(rnd() * hot.length)] : el(rnd); };
const marks = [25, 50, 100, 200, 400, 800, 1500, 3000];
run('random: any two things', (rnd) => [any(rnd), any(rnd)], 3000, marks);
run('random: two written elements', (rnd) => [el(rnd), el(rnd)], 3000, marks);
run('follows the sparkles: two sparkling elements', (rnd) => [hotEl(rnd), hotEl(rnd)], 3000, marks);
run('uses every hint it has, else sparkles', (rnd) => { const h = G.S().hint || (G.S().hints > 0 ? G.useHint() : null); return h && h.a ? [h.a, h.b] : [hotEl(rnd), hotEl(rnd)]; }, 3000, marks);
// a player who thinks: half of the mixes are a real recipe, the rest are guesses
run('thinking player: every second mix is a recipe that works', (rnd, n) => { if (n % 2) { const r = M.ready(G._debug.flags()); if (r.length) { const k = r[Math.floor(rnd() * r.length)]; return [M.els[M.R.a[k]].key, M.els[M.R.b[k]].key]; } } return [any(rnd), any(rnd)]; }, 3000, marks);
