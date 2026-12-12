// Everything the player owns and every rule that is not about the screen:
// discoveries, wishes, hints, ranks and the save file. No DOM in here, so it also runs in the tests.
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const MA = root.MA, U = MA.U, Mix = MA.Mix, els = Mix.els, R = Mix.R, N = Mix.N;
  const KEY = 'mashup-alchemy-v1';
  const G = (MA.Game = {});

  G.RANKS = [
    { at: 0, name: 'Novice', icon: '🌱' }, { at: 10, name: 'Apprentice', icon: '🧪' }, { at: 25, name: 'Mixer', icon: '🥄' }, { at: 50, name: 'Tinkerer', icon: '🔧' },
    { at: 100, name: 'Alchemist', icon: '⚗️' }, { at: 175, name: 'Enchanter', icon: '✨' }, { at: 275, name: 'Sage', icon: '📜' }, { at: 400, name: 'Master', icon: '🎓' },
    { at: 600, name: 'Grand Master', icon: '👑' }, { at: 850, name: 'Archmage', icon: '🔮' }, { at: 1100, name: 'Legend', icon: '🏆' }, { at: 1350, name: 'Mythmaker', icon: '🐉' },
    { at: N, name: 'Master of Everything', icon: '♾️' },
  ];
  const MASH_GOALS = [10, 25, 50, 100, 250, 500, 1000, 2000, 3000];
  const HINT_START = 3, HINT_CAP = 3, HINT_MS = 180000, MASH_MAX = 3000;
  G.HINT_CAP = HINT_CAP; G.AD_HINTS = 3;
  // how much a theme is worth wishing for: a dragon beats a screw
  const APPEAL = { elem: 1, land: 2, sky: 3, plant: 2, animal: 4, people: 3, food: 4, thing: 2, tech: 3, place: 3, ride: 4, myth: 5, fun: 3, idea: 1 };

  const fresh = () => ({
    v: 1, log: Mix.base.map((e) => e.key), rec: '', recVer: Mix.ver,   // log: everything found, oldest first
    hints: HINT_START, hintAt: 0, hint: null,
    wishes: [], far: '', daily: { day: 0, key: '', done: false }, streak: 0, lastDaily: 0,
    rank: 0, mashGoal: 0, stats: { mixes: 0, nothing: 0, time: 0, wishes: 0, hints: 0 },
    set: { sfx: true, music: true, dots: true }, board: null, tut: 0, sort: 'new', seen: 0,
  });
  let S = fresh();
  let found = [], mash = [];        // the log split in two: written elements and mashups
  let flags = new Uint8Array(N), mashSet = new Set(), recBits = U.bitsNew(R.r.length), cost = null, hot = new Uint8Array(N), readyNow = 0, recDirty = false;
  G.S = () => S;

  // ---------------------------------------------------------------- events
  const listeners = {};
  G.on = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  const emit = (type, data) => { for (const fn of listeners[type] || []) fn(data); };

  // ---------------------------------------------------------------- derived data
  function refresh() {
    cost = Mix.costs(flags);
    hot = new Uint8Array(N);
    const results = new Set();
    for (const k of Mix.ready(flags)) { hot[R.a[k]] = 1; hot[R.b[k]] = 1; results.add(R.r[k]); }
    readyNow = results.size;
  }
  function rebuild() {
    flags = new Uint8Array(N); mashSet = new Set(); found = []; mash = [];
    const log = [];
    for (const k of Mix.base.map((e) => e.key).concat(S.log || [])) {
      const it = Mix.get(k);
      if (!it) continue;
      if (it.mash) { if (!mashSet.has(k)) { mashSet.add(k); mash.push(k); log.push(k); } }
      else if (!flags[it.i]) { flags[it.i] = 1; found.push(k); log.push(k); }
    }
    S.log = log;
    if (S.recVer !== Mix.ver) { S.rec = ''; S.recVer = Mix.ver; }
    recBits = U.bitsFromText(S.rec, R.r.length);
    if (S.hint && !(Mix.bySlug.has(S.hint.a) && Mix.bySlug.has(S.hint.b) && Mix.bySlug.has(S.hint.r) && !flags[Mix.bySlug.get(S.hint.r).i])) S.hint = null;
    refresh();
    S.rank = rankIndex(found.length);
    while (S.mashGoal < MASH_GOALS.length && mash.length >= MASH_GOALS[S.mashGoal]) S.mashGoal++;
    const unfound = (k) => { const e = Mix.bySlug.get(k); return !!e && !flags[e.i]; };
    S.wishes = (S.wishes || []).filter(unfound);
    if (!unfound(S.far)) S.far = '';
    if (S.daily && S.daily.key && !Mix.bySlug.has(S.daily.key)) S.daily = { day: 0, key: '', done: false };
    newDay();
    refill();
  }
  const rankIndex = (count) => { let r = 0; while (r + 1 < G.RANKS.length && count >= G.RANKS[r + 1].at) r++; return r; };

  // ---------------------------------------------------------------- reading
  G.has = (key) => { const e = Mix.bySlug.get(key); return e ? !!flags[e.i] : mashSet.has(key); };
  G.hasEl = (i) => !!flags[i];
  G.count = () => found.length;
  G.total = N;
  G.mashCount = () => mash.length;
  // keys, oldest first: 'all' everything, 'els' written elements, 'mash' mashups
  G.list = (kind) => (kind === 'els' ? found : kind === 'mash' ? mash : S.log);
  G.isHot = (key) => { const e = Mix.bySlug.get(key); return !!e && !!hot[e.i]; };
  G.readyNow = () => readyNow;
  G.costOf = (key) => { const e = Mix.bySlug.get(key); return e ? cost[e.i] : 0; };
  G.rank = () => {
    const cur = G.RANKS[S.rank], next = G.RANKS[S.rank + 1] || null, n = found.length;
    return { index: S.rank, cur, next, count: n, part: next ? (n - cur.at) / (next.at - cur.at) : 1 };
  };
  // recipes of an element: how many exist and which ones the player has made
  G.recipesOf = (key) => {
    const e = Mix.bySlug.get(key);
    if (!e) return { total: 0, done: [] };
    const done = [];
    for (const k of Mix.makes[e.i]) if (U.bitGet(recBits, k)) done.push([els[R.a[k]], els[R.b[k]]]);
    return { total: Mix.makes[e.i].length, done };
  };
  G.usesOf = (key) => {
    const e = Mix.bySlug.get(key);
    if (!e) return { total: 0, done: 0 };
    let done = 0; for (const k of Mix.uses[e.i]) if (U.bitGet(recBits, k)) done++;
    return { total: Mix.uses[e.i].length, done };
  };
  G.themeCount = (t) => { let n = 0, all = 0; for (const e of els) if (e.theme === t) { all++; if (flags[e.i]) n++; } return { found: n, total: all }; };
  G.dailyReward = () => 3 + (S.streak >= 6 ? 2 : S.streak >= 2 ? 1 : 0);
  G.wishList = () => {
    const out = [];
    if (S.daily.key) out.push({ kind: 'daily', key: S.daily.key, done: S.daily.done, hints: G.dailyReward() });
    for (const k of S.wishes) out.push({ kind: 'wish', key: k, done: false, hints: 1 });
    if (S.far) out.push({ kind: 'far', key: S.far, done: false, hints: 3 });
    return out;
  };

  // ---------------------------------------------------------------- wishes
  function pickWish(lo, hi, rnd) {
    const taken = new Set(S.wishes.concat(S.far, S.daily.key));
    const list = [], weights = []; let sum = 0;
    for (const e of els) {
      if (flags[e.i] || taken.has(e.key) || cost[e.i] < lo || cost[e.i] > hi) continue;
      const w = APPEAL[Mix.themes[e.theme].id] || 1;
      list.push(e); weights.push(w); sum += w;
    }
    if (!list.length) return '';
    let x = (rnd || Math.random)() * sum;
    for (let i = 0; i < list.length; i++) { x -= weights[i]; if (x <= 0) return list[i].key; }
    return list[list.length - 1].key;
  }
  function refill() {
    while (S.wishes.length < 2) { const k = pickWish(2, 3) || pickWish(1, 1) || pickWish(4, 998); if (!k) break; S.wishes.push(k); }
    if (!S.far) S.far = pickWish(5, 9) || pickWish(10, 998) || pickWish(3, 4) || '';
  }
  function newDay() {
    const today = U.dayNumber();
    if (S.daily.day === today && S.daily.key) return false;
    if (S.lastDaily && S.lastDaily !== today && S.lastDaily !== U.dayBefore(today)) S.streak = 0;   // a day was missed
    const rnd = U.seeded(today * 31 + found.length);
    S.daily = { day: today, key: '', done: false };
    S.daily.key = pickWish(3, 6, rnd) || pickWish(1, 2, rnd) || pickWish(7, 998, rnd) || '';
    return true;
  }
  function settle(out) {
    const got = (k) => { const e = Mix.bySlug.get(k); return !!e && !!flags[e.i]; };
    S.wishes = S.wishes.filter((k) => { if (!got(k)) return true; S.hints += 1; S.stats.wishes++; out.events.push({ type: 'wish', kind: 'wish', key: k, hints: 1 }); return false; });
    if (S.far && got(S.far)) { S.hints += 3; S.stats.wishes++; out.events.push({ type: 'wish', kind: 'far', key: S.far, hints: 3 }); S.far = ''; }
    if (S.daily.key && !S.daily.done && got(S.daily.key)) {
      const today = U.dayNumber();
      S.streak = S.lastDaily === U.dayBefore(today) || S.lastDaily === today ? S.streak + (S.lastDaily === today ? 0 : 1) : 1;
      S.lastDaily = today; S.daily.done = true; S.stats.wishes++;
      const hints = G.dailyReward(); S.hints += hints;
      out.events.push({ type: 'wish', kind: 'daily', key: S.daily.key, hints, streak: S.streak });
    }
    refill();
  }

  // ---------------------------------------------------------------- mixing
  // Mixes two things. null = nothing new comes out. Otherwise { key, item, how, isNew, recNew, hintDone, events: [...] }.
  G.mix = function (ka, kb) {
    const res = Mix.combine(ka, kb);
    S.stats.mixes++;
    if (!res) { S.stats.nothing++; G.commit(); return null; }
    const it = Mix.get(res.key);
    const out = { key: res.key, item: it, how: res.how, isNew: false, recNew: false, hintDone: false, events: [] };
    if (res.rec >= 0 && !U.bitGet(recBits, res.rec)) { U.bitSet(recBits, res.rec); recDirty = true; out.recNew = true; }
    if (S.hint && ((S.hint.a === ka && S.hint.b === kb) || (S.hint.a === kb && S.hint.b === ka))) { S.hint = null; out.hintDone = true; }
    if (!G.has(res.key)) {
      out.isNew = true;
      if (it.mash) {
        mash.push(it.key); mashSet.add(it.key); S.log.push(it.key);
        if (mash.length > MASH_MAX) { const old = mash.shift(); mashSet.delete(old); S.log.splice(S.log.indexOf(old), 1); }
        if (S.mashGoal < MASH_GOALS.length && mash.length >= MASH_GOALS[S.mashGoal]) { out.events.push({ type: 'mashGoal', n: MASH_GOALS[S.mashGoal], hints: 1 }); S.mashGoal++; S.hints += 1; }
      } else {
        found.push(it.key); S.log.push(it.key); flags[it.i] = 1;
        refresh();
        if (S.hint && flags[Mix.bySlug.get(S.hint.r).i]) S.hint = null;     // the hinted thing was found another way
        const r = rankIndex(found.length);
        if (r > S.rank) { S.rank = r; S.hints += 2; out.events.push({ type: 'rank', rank: G.RANKS[r], index: r, hints: 2, last: r === G.RANKS.length - 1 }); }
        settle(out);
      }
    }
    if (S.hints >= HINT_CAP) S.hintAt = 0;
    G.commit();
    emit('change', out);
    return out;
  };

  // ---------------------------------------------------------------- hints
  // Spends a hint and returns { a, b, r, target } (keys): mix a and b now. 'empty' = no hints left, null = nothing left to find.
  G.useHint = function (targetKey) {
    if (S.hint) return S.hint;
    let target = targetKey && Mix.bySlug.get(targetKey);
    if (!target || flags[target.i]) {
      target = null;
      for (const w of G.wishList()) { const e = Mix.bySlug.get(w.key); if (!w.done && e && !flags[e.i] && (!target || cost[e.i] < cost[target.i])) target = e; }
    }
    let k = target ? Mix.step(target.i, cost) : -1;
    if (k < 0) { const ready = Mix.ready(flags); if (!ready.length) return null; k = U.pick(ready); target = null; }
    if (S.hints <= 0) return 'empty';
    S.hints--; S.stats.hints++;
    if (S.hints < HINT_CAP && !S.hintAt) S.hintAt = Date.now() + HINT_MS;
    S.hint = { a: els[R.a[k]].key, b: els[R.b[k]].key, r: els[R.r[k]].key, target: target && target.i !== R.r[k] ? target.key : '' };
    G.commit();
    emit('hints');
    return S.hint;
  };
  G.addHints = function (n) { S.hints += n; if (S.hints >= HINT_CAP) S.hintAt = 0; G.commit(); emit('hints'); };
  // seconds until the next free hint, or 0 when none is on its way
  G.hintWait = () => (S.hintAt ? Math.max(1, (S.hintAt - Date.now()) / 1000) : 0);
  // Called about once a second: free hints and the change of day. Returns what changed.
  G.tick = function (seconds) {
    const out = { hints: false, day: false };
    if (seconds) S.stats.time += seconds;
    const now = Date.now();
    if (S.hints < HINT_CAP && !S.hintAt) S.hintAt = now + HINT_MS;
    if (S.hintAt && S.hintAt - now > HINT_MS) S.hintAt = now + HINT_MS;      // the clock was changed
    while (S.hintAt && now >= S.hintAt) { S.hints++; S.hintAt = S.hints < HINT_CAP ? S.hintAt + HINT_MS : 0; out.hints = true; }
    if (newDay()) out.day = true;
    if (out.hints || out.day) { G.commit(); if (out.hints) emit('hints'); }
    return out;
  };

  // ---------------------------------------------------------------- save file
  let saveTimer = 0;
  const write = () => { saveTimer = 0; if (recDirty) { S.rec = U.bitsToText(recBits); recDirty = false; } if (root.CG) root.CG.save(KEY, S); };
  G.commit = function () { if (!root.CG) return; if (!saveTimer) saveTimer = setTimeout(write, 400); };
  G.flush = function () { if (saveTimer) { clearTimeout(saveTimer); write(); } };
  const adoptData = (d) => {
    const f = fresh();
    S = Object.assign(f, d);
    S.stats = Object.assign(fresh().stats, d.stats || {});
    S.set = Object.assign(fresh().set, d.set || {});
    S.daily = Object.assign(fresh().daily, d.daily || {});
    rebuild();
  };
  G.load = function () {
    const d = root.CG ? root.CG.load(KEY, null) : null;
    if (d && d.v === 1) adoptData(d); else { S = fresh(); rebuild(); }
    return S;
  };
  // The platform's cloud save arrived after the game had started: keep whichever has more discoveries.
  G.adopt = function () {
    const d = root.CG ? root.CG.load(KEY, null) : null;
    const size = (x) => (x.log || []).length * 1e7 + ((x.stats && x.stats.time) || 0);
    if (d && d.v === 1 && size(d) > size(S)) { adoptData(d); return true; }
    G.commit();
    return false;
  };
  G.reset = function () { const set = S.set; S = fresh(); S.set = set; recBits = U.bitsNew(R.r.length); recDirty = true; rebuild(); G.commit(); G.flush(); };
  G.setBoard = function (list) { S.board = list; G.commit(); };
  G._debug = { flags: () => flags, cost: () => cost };
  rebuild();
})();
