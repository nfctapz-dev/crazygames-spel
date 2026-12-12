// Checks the mixing engine: node test/mix.test.js
require('../src/data.js'); require('../src/util.js'); require('../src/mix.js');
const M = MA.Mix, U = MA.U;
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL ' + msg); } };

// keys are unique and round-trip
ok(new Set(M.els.map((e) => e.key)).size === M.N, 'element keys are unique');
for (const e of M.els) ok(M.get(e.key) === e, 'get ' + e.key);

// every pair of written elements gives something, or a clean "nothing new"
let total = 0, recipes = 0, mash = 0, found = 0, nothing = 0, longest = '';
const names = new Map(), heads = { first: 0, second: 0 };
const t0 = Date.now();
const sample = M.els.filter((e, i) => i % 3 === 0);
for (const a of sample) for (const b of M.els) {
  if (b.i < a.i && sample.includes(b)) continue;
  total++;
  const r = M.combine(a.key, b.key), r2 = M.combine(b.key, a.key);
  ok((r && r.key) === (r2 && r2.key), 'order matters for ' + a.name + ' + ' + b.name);
  if (!r) { nothing++; if (nothing <= 12) console.log('  nothing: ' + a.name + ' + ' + b.name); continue; }
  const it = M.get(r.key);
  ok(!!it, 'result has no item: ' + r.key);
  if (!it) continue;
  if (r.how === 'mash') {
    mash++;
    ok(it.mash && it.key === r.key, 'mash key ' + r.key);
    ok(!M.blocked(it.name), 'blocked name came out: ' + it.name);
    if (it.name.length > longest.length) longest = it.name;
    const old = names.get(it.name);
    if (old && old !== it.key) ok(false, 'two things share the name ' + it.name + ': ' + old + ' and ' + it.key);
    names.set(it.name, it.key);
    if (it.head === a) heads.first++; else heads.second++;
  } else if (r.how === 'found') found++; else recipes++;
}
console.log(total + ' pairs in ' + (Date.now() - t0) + ' ms: ' + recipes + ' recipes, ' + found + ' spelled an element, ' + mash + ' mashups, ' + nothing + ' nothing');
console.log('longest mashup name: ' + longest + ' (' + longest.length + ')');

// second generation: mashups with elements and with each other
const rnd = U.seeded(7), pool = Array.from(names.values());
let gen2 = 0, none2 = 0, long2 = '';
for (let i = 0; i < 300000; i++) {
  const a = pool[Math.floor(rnd() * pool.length)], b = rnd() < 0.5 ? pool[Math.floor(rnd() * pool.length)] : M.els[Math.floor(rnd() * M.N)].key;
  const r = M.combine(a, b);
  if (!r) { none2++; continue; }
  gen2++;
  const it = M.get(r.key);
  ok(!!it && !M.blocked(it.name), 'bad second generation result ' + r.key);
  if (it && it.mash) {
    ok(it.spec.mods.length <= 2, 'more than two describing words: ' + it.key);
    if (it.name.length > long2.length) long2 = it.name;
    if (rnd() < 0.02) pool.push(it.key);
    const old = names.get(it.name);
    if (old && old !== it.key) ok(false, 'two things share the name ' + it.name + ': ' + old + ' and ' + it.key);
    names.set(it.name, it.key);
  }
}
console.log('second generation: ' + gen2 + ' results, ' + none2 + ' nothing, longest: ' + long2 + ' (' + long2.length + ')');

// the same thing with itself always ends
for (const e of [M.get('cat'), M.get('pirate'), M.get('stone'), M.get('team'), M.get('giant'), M.get('dwarf'), M.get('human')]) {
  let k = e.key, chain = [e.name];
  const seen = new Set([k]);
  for (let i = 0; i < 12 && k; i++) { const r = M.combine(k, k); k = r && r.key; if (k) { chain.push(M.get(k).name); if (seen.has(k)) break; seen.add(k); } }
  console.log('  ' + chain.join(' > '));
  ok(chain.length <= 9, 'growing never ends for ' + e.name);
}

// named cases
const name = (a, b) => { const r = M.combine(a, b); return r ? M.get(r.key).name : null; };
const cases = [
  ['water', 'fire', 'Steam'], ['star', 'fox', 'Fox Star'], ['burger', 'king', 'Royal Burger'], ['giant', 'sword', 'Giant Sword'], ['dwarf', 'airplane', 'Mini Airplane'],
  ['human', 'zoo', 'Zoo Hero'], ['love', 'doll', 'Lovely Doll'], ['school', 'explosion', null], ['moon', 'sword', 'Moon Sword'], ['castle', 'sword', 'Sword Castle'],
];
for (const [a, b, want] of cases) ok(name(a, b) === want, a + ' + ' + b + ' gave ' + name(a, b) + ', wanted ' + want);

// hints: from the four base elements every element has a finite cost and a first step
const flags = new Uint8Array(M.N); for (const e of M.base) flags[e.i] = 1;
const cost = M.costs(flags);
ok(Array.from(cost).every((c) => c < 999), 'every element is reachable');
let stepsOk = 0; for (const e of M.els) if (cost[e.i] > 0) { const k = M.step(e.i, cost); if (k >= 0 && flags[M.R.a[k]] && flags[M.R.b[k]] && !flags[M.R.r[k]]) stepsOk++; else ok(false, 'no step toward ' + e.name); }
console.log('hint steps found for ' + stepsOk + ' elements; ready now: ' + M.ready(flags).length + '; highest cost ' + Math.max(...cost));

if (process.argv.includes('--names')) {
  const all = Array.from(names.keys()), r2 = U.seeded(99);
  console.log(Array.from({ length: 150 }, () => all[Math.floor(r2() * all.length)]).join(' | '));
  console.log('--- later generations');
  console.log(pool.slice(-120).map((k) => M.get(k).emoji + ' ' + M.get(k).name).join(' | '));
}
console.log(fails ? fails + ' FAILED' : 'all good');
process.exit(fails ? 1 : 0);
