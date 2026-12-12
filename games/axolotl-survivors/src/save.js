// Save data: coins, unlocks, permanent upgrades, quests, daily missions and settings.
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const AX = root.AX, D = AX.D;
  const KEY = 'axolotl-survivors-v1';

  const fresh = () => ({
    v: 1, coins: 0, chars: ['pinky'], char: 'pinky', stage: 'reef', meta: {}, plays: 0, tutorial: false,
    stats: { runs: 0, kills: 0, coins_total: 0, chests: 0, evos: 0, elites: 0, gifts: 0, time: 0, best_time: 0, best_level: 0, chars: 1, evo_kinds: 0 },
    evoKinds: [], seen: [], bestTime: {}, cleared: {}, quests: {},
    daily: { date: '', missions: [], prog: {}, giftDay: 0, lastGift: '', bonus: false },
    settings: { sfx: true, music: true },
  });
  let S = fresh();
  const Save = (AX.save = {});
  AX.S = () => S;

  Save.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  Save.load = function () {
    const d = root.CG ? root.CG.load(KEY, null) : null;
    S = fresh();
    if (d && d.v === 1) {
      const f = fresh();
      S = Object.assign(f, d);
      S.stats = Object.assign(fresh().stats, d.stats || {});
      S.daily = Object.assign(fresh().daily, d.daily || {});
      S.settings = Object.assign(fresh().settings, d.settings || {});
    }
    Save.dailyRefresh();
    return S;
  };
  Save.commit = function () { if (root.CG) root.CG.save(KEY, S); };
  // The platform's cloud save arrived after the game had started: keep whichever has more play time.
  Save.adopt = function () {
    const d = root.CG ? root.CG.load(KEY, null) : null;
    if (d && d.v === 1 && ((d.stats && d.stats.time) || 0) > S.stats.time) {
      S = Object.assign(fresh(), d);
      S.stats = Object.assign(fresh().stats, d.stats || {});
      S.daily = Object.assign(fresh().daily, d.daily || {});
      S.settings = Object.assign(fresh().settings, d.settings || {});
      Save.dailyRefresh();
      return true;
    }
    Save.commit();
    return false;
  };
  Save.reset = function () { S = fresh(); Save.dailyRefresh(); };

  // ---------------------------------------------------------------- permanent upgrades
  Save.metaLevel = (id) => S.meta[id] || 0;
  Save.metaCost = (m) => D.metaCost(m, Save.metaLevel(m.id));
  Save.buyMeta = function (id) {
    const m = D.meta.find((x) => x.id === id), lv = Save.metaLevel(id);
    if (!m || lv >= m.max) return false;
    const cost = D.metaCost(m, lv);
    if (S.coins < cost) return false;
    S.coins -= cost; S.meta[id] = lv + 1; Save.commit();
    return true;
  };
  Save.cheapestMeta = function () {
    let best = Infinity;
    for (const m of D.meta) { const lv = Save.metaLevel(m.id); if (lv < m.max) best = Math.min(best, D.metaCost(m, lv)); }
    return best;
  };

  // ---------------------------------------------------------------- axolotls and stages
  Save.hasChar = (id) => S.chars.includes(id);
  Save.buyChar = function (id) {
    const c = D.char(id);
    if (Save.hasChar(id) || S.coins < c.cost) return false;
    S.coins -= c.cost; S.chars.push(id); S.char = id; S.stats.chars = S.chars.length; Save.commit();
    return true;
  };
  Save.stageUnlocked = function (st) {
    if (!st.unlock) return true;
    return (S.bestTime[st.unlock.stage] || 0) >= st.unlock.time;
  };

  // ---------------------------------------------------------------- quests
  Save.questState = function (q) {
    const v = S.stats[q.stat] || 0;
    return { value: Math.min(v, q.goal), done: v >= q.goal, claimed: !!S.quests[q.id] };
  };
  Save.claimQuest = function (id) {
    const q = D.quests.find((x) => x.id === id);
    if (!q) return 0;
    const st = Save.questState(q);
    if (!st.done || st.claimed) return 0;
    S.quests[id] = 1; S.coins += q.reward; Save.commit();
    return q.reward;
  };

  // ---------------------------------------------------------------- daily gift and missions
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  Save.dailyRefresh = function () {
    const t = Save.today();
    if (S.daily.date === t && S.daily.missions.length) return;
    let seed = hash(t);
    const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const pool = D.dailies.slice(), tier = Math.min(2, Math.floor(S.stats.runs / 8));
    const missions = [];
    for (let i = 0; i < 3; i++) { const d = pool.splice(Math.floor(next() * pool.length), 1)[0]; missions.push({ id: d.id, goal: d.goals[tier], claimed: false }); }
    S.daily.date = t; S.daily.missions = missions; S.daily.prog = {}; S.daily.bonus = false;
  };
  Save.dailyState = function (m) {
    const d = D.dailies.find((x) => x.id === m.id), v = S.daily.prog[d.stat] || 0;
    return { def: d, text: d.t(m.goal), value: Math.min(v, m.goal), done: v >= m.goal, claimed: m.claimed, reward: d.reward };
  };
  Save.claimDaily = function (i) {
    const m = S.daily.missions[i]; if (!m) return 0;
    const st = Save.dailyState(m);
    if (!st.done || st.claimed) return 0;
    m.claimed = true; S.coins += st.reward; Save.commit();
    return st.reward;
  };
  Save.giftAvailable = () => S.daily.lastGift !== Save.today();
  Save.giftAmount = () => D.dailyGifts[S.daily.giftDay % D.dailyGifts.length];
  Save.claimGift = function () {
    if (!Save.giftAvailable()) return 0;
    const n = Save.giftAmount();
    S.coins += n; S.daily.giftDay++; S.daily.lastGift = Save.today(); S.stats.gifts++; Save.commit();
    return n;
  };

  // How many things wait for the player in the menus (for the red dots).
  Save.notes = function () {
    let quests = 0, daily = 0, shop = 0;
    for (const q of D.quests) { const st = Save.questState(q); if (st.done && !st.claimed) quests++; }
    for (const m of S.daily.missions) { const st = Save.dailyState(m); if (st.done && !st.claimed) daily++; }
    for (const m of D.meta) { const lv = Save.metaLevel(m.id); if (lv < m.max && D.metaCost(m, lv) <= S.coins) shop++; }
    let chars = 0;
    for (const c of D.chars) if (!Save.hasChar(c.id) && c.cost <= S.coins) chars++;
    return { quests: quests + daily, shop, chars, gift: Save.giftAvailable() ? 1 : 0 };
  };

  // ---------------------------------------------------------------- end of a run
  // r: { stage, time, level, kills, coins, chests, elites, evos:[ids], bosses:[ids], cleared }
  Save.applyRun = function (r) {
    Save.dailyRefresh();
    const st = S.stats, dp = S.daily.prog;
    S.plays++; S.coins += r.coins;
    st.runs++; st.kills += r.kills; st.coins_total += r.coins; st.chests += r.chests; st.elites += r.elites; st.time += r.time; st.evos += r.evos.length;
    st.best_time = Math.max(st.best_time, r.time); st.best_level = Math.max(st.best_level, r.level);
    for (const id of r.evos) if (!S.evoKinds.includes(id)) S.evoKinds.push(id);
    st.evo_kinds = S.evoKinds.length;
    for (const b of r.bosses) st['boss_' + b] = (st['boss_' + b] || 0) + 1;
    S.bestTime[r.stage] = Math.max(S.bestTime[r.stage] || 0, r.time);
    if (r.cleared) S.cleared[r.stage] = (S.cleared[r.stage] || 0) + 1;
    dp.runs = (dp.runs || 0) + 1; dp.kills = (dp.kills || 0) + r.kills; dp.coins_total = (dp.coins_total || 0) + r.coins; dp.chests = (dp.chests || 0) + r.chests;
    dp.elites = (dp.elites || 0) + r.elites; dp.time = (dp.time || 0) + r.time; dp.best_level = Math.max(dp.best_level || 0, r.level);
    Save.commit();
  };

  // Permanent stat bonuses from the shop, merged with the axolotl's own trait.
  Save.baseStats = function (charId) {
    const s = { might: 1, area: 1, cooldown: 1, amount: 0, speed: 1, maxHp: 1, regen: 0, armor: 0, magnet: 1, growth: 1, greed: 1, dashCd: 1, rerolls: 0, revives: 0 };
    for (const m of D.meta) {
      const lv = Save.metaLevel(m.id);
      if (!lv) continue;
      if (m.mul) s[m.stat] *= Math.pow(m.mul, lv); else s[m.stat] += m.add * lv;
    }
    const mods = D.char(charId).mods;
    for (const k in mods) {
      if (k === 'regen' || k === 'armor' || k === 'amount') s[k] += mods[k]; else s[k] *= mods[k];
    }
    return s;
  };
})();
