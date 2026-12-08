// Lucky Vault core: random numbers, virtual chip wallet, rounds (bet -> settle
// exactly once), save data, audio, effects and shared UI pieces.
//
// Money is stored as whole cents (1 chip = 100) so there are no float errors.
// Every round follows the same rule: the stake is taken and saved BEFORE the
// outcome is known, and a round can be settled only once. Reloading, double
// clicking or leaving can therefore never return a lost stake or pay twice.
(function () {
  const LV = (window.LV = {});
  LV.EDGE = 0.01;              // 1% house edge on every game (99% RTP)
  LV.START = 100000;           // 1,000.00 chips for new players
  LV.REFILL = 100000;          // free chips in Classic: 1,000.00 by default, any time
  LV.REFILL_MAX = 10000000;    // up to 100,000.00 in one refill
  LV.REFILL_STEPS = [100000, 500000, 1000000, 2500000, 5000000, 10000000];
  LV.REFILL_BELOW = 10000;     // the free-chips screen opens by itself under 100.00
  LV.DAILY = 50000;            // daily bonus: 500.00 chips once per calendar day
  LV.ADS_ENABLED = false;      // Full Launch only: optional rewarded ad for extra chips
  LV.AD_BONUS = 50000;         // chips for watching a rewarded ad (500.00)
  LV.MIN_BET = 10;             // 0.10 chips
  LV.MAX_SHARE = 0.95;         // Compete only: one round can stake at most 95% of the wallet
  LV.maxBet = (bal) => (LV.mode && LV.mode() === 'compete' ? Math.floor(bal * LV.MAX_SHARE) : bal); // Classic: no limit
  const KEY = 'lucky-vault-v1';

  // ---------------------------------------------------------------- helpers
  LV.$ = (sel, root = document) => root.querySelector(sel);
  LV.el = function (tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  };
  LV.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  LV.wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // Cryptographically strong uniform float in [0, 1) with 53 bits.
  LV.rand = function () {
    const a = new Uint32Array(2);
    crypto.getRandomValues(a);
    return (a[0] * 2097152 + (a[1] >>> 11)) / 9007199254740992;
  };
  LV.randInt = (n) => Math.floor(LV.rand() * n); // 0..n-1
  LV.sample = function (n, k) { // k distinct ints from 0..n-1
    const arr = [...Array(n).keys()];
    for (let i = 0; i < k; i++) { const j = i + LV.randInt(n - i); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr.slice(0, k);
  };

  // ---------------------------------------------------------------- money
  LV.fmt = (c) => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  LV.fmtMult = function (m) { // shown rounded DOWN so the label never promises more than is paid
    const f = Math.floor(m * 100 + 1e-7) / 100;
    return f.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'x';
  };
  LV.payout = (betCents, mult) => (mult > 0 ? Math.floor(betCents * mult + 1e-7) : 0);
  LV.parseChips = function (str) { // "12.5" -> 1250 cents, NaN if invalid
    const s = String(str).replace(/,/g, '').trim();
    if (!/^\d*(\.\d{0,2})?$/.test(s) || s === '' || s === '.') return NaN;
    return Math.round(parseFloat(s) * 100);
  };

  // ---------------------------------------------------------------- events
  const listeners = {};
  LV.on = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); return () => LV.off(ev, fn); };
  LV.off = (ev, fn) => { listeners[ev] = (listeners[ev] || []).filter((f) => f !== fn); };
  LV.emit = (ev, data) => (listeners[ev] || []).slice().forEach((f) => f(data));

  // ---------------------------------------------------------------- state
  const fresh = () => ({
    v: 0, balance: LV.START, active: {}, history: [], refills: 0,
    stats: { bets: 0, wagered: 0, paid: 0, bestWin: 0, bestMult: 0 },
    settings: { sound: true, bets: {}, opts: {} },
  });
  let S = fresh();
  LV.state = () => S;

  function valid(d) { return d && typeof d.balance === 'number' && Number.isInteger(d.balance) && d.balance >= 0 && typeof d.v === 'number'; }
  LV.load = function () {
    const d = CG.load(KEY, null);
    if (valid(d)) {
      const f = fresh();
      S = Object.assign(f, d);
      S.stats = Object.assign(f.stats, d.stats);
      S.settings = Object.assign(f.settings, d.settings);
      S.active = d.active || {};
      S.history = Array.isArray(d.history) ? d.history : [];
    }
  };
  function save() {
    let best = false;
    if (S.mode === 'compete' && S.compete) {
      S.compete.balance = S.balance;
      if (S.balance > S.compete.best) { S.compete.best = S.balance; best = true; }
    }
    S.v++; CG.save(KEY, S);
    if (best) LV.emit('best', S.compete.best);
  }
  LV.save = save;

  // ---------------------------------------------------------------- modes
  // Classic: free chips any time, no bet limit, levels and quests. Compete: a separate wallet
  // that starts at 1,000 every week (Monday 09:00 UTC, same as the CrazyGames
  // leaderboard season). No refills or bonus there, one re-buy per day, and
  // the score is the biggest wallet reached during the week.
  LV.seasonStart = function (t = Date.now()) {
    const H9 = 9 * 3600000, d = new Date(t - H9), since = (d.getUTCDay() + 6) % 7;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - since) + H9;
  };
  LV.seasonKey = () => new Date(LV.seasonStart()).toISOString().slice(0, 10);
  LV.msToSeasonEnd = () => LV.seasonStart() + 7 * 86400000 - Date.now();
  LV.mode = () => S.mode || 'classic';
  LV.competeInfo = () => S.compete;
  LV.ensureSeason = function () {
    const key = LV.seasonKey();
    if (S.compete && S.compete.season === key) return false;
    if (LV.mode() === 'compete' && Object.keys(S.active).length) return false; // finish open rounds first
    S.compete = { season: key, balance: LV.START, best: LV.START, rebuy: null };
    if (LV.mode() === 'compete') S.balance = LV.START;
    save(); LV.emit('balance'); LV.emit('season');
    return true;
  };
  LV.setMode = function (m) {
    sync();
    if (m === LV.mode()) return { ok: true };
    if (Object.keys(S.active).length) return { error: 'Finish your open rounds first' };
    LV.revealAll();
    if (!S.compete) S.compete = { season: LV.seasonKey(), balance: LV.START, best: LV.START, rebuy: null };
    if (m === 'compete') { S.classicBal = S.balance; S.mode = 'compete'; S.balance = S.compete.balance; LV.ensureSeason(); }
    else { S.compete.balance = S.balance; S.mode = 'classic'; S.balance = S.classicBal ?? LV.START; }
    save(); LV.emit('balance'); LV.emit('mode');
    return { ok: true };
  };
  LV.canRebuy = () => LV.mode() === 'compete' && S.compete && S.compete.rebuy !== dayKey() && LV.shownBalance() < LV.START && !Object.keys(S.active).length;
  LV.rebuy = function () {
    sync();
    if (!LV.canRebuy()) return false;
    S.compete.rebuy = dayKey(); S.balance = LV.START; save(); LV.emit('balance', { refill: true });
    return true;
  };

  // Another tab (or window) may have changed the wallet. Always build on the
  // newest saved copy, so a stale tab can never write an old balance back.
  function sync() {
    const d = CG.load(KEY, null);
    if (valid(d) && d.v > S.v) {
      S = d; S.active = S.active || {}; S.history = S.history || [];
      LV.emit('balance'); LV.emit('sync');
      return true;
    }
    return false;
  }
  LV.sync = sync;
  window.addEventListener('storage', (e) => { if (e.key === KEY) sync(); });

  // Displayed balance can lag the real one while a win is still animating.
  const holds = new Map();
  let holdId = 0;
  LV.balance = () => S.balance;
  LV.shownBalance = () => { let h = 0; holds.forEach((x) => (h += x.v)); return S.balance - h; };
  LV.reveal = (id) => { const x = holds.get(id); if (!x) return; holds.delete(id); LV.emit('balance', { reveal: true }); LV.emit('history', x.g); LV.emit('revealed', id); };
  LV.revealAll = () => { if (holds.size) { const ids = [...holds.keys()]; holds.clear(); LV.emit('balance', { reveal: true }); LV.emit('history'); ids.forEach((id) => LV.emit('revealed', id)); } };

  LV.pendingHolds = () => holds.size;
  const dayKey = (LV.dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); });
  LV.DAILY_ENABLED = false;    // the daily bonus was removed (Classic has free refills any time)
  LV.dailyReady = () => LV.DAILY_ENABLED && LV.mode() === 'classic' && S.daily !== dayKey();
  LV.claimDaily = function () {
    sync();
    if (!LV.dailyReady()) return false;
    S.daily = dayKey(); S.balance += LV.DAILY; S.bonus = (S.bonus || 0) + LV.DAILY; save(); LV.emit('balance', { refill: true });
    return true;
  };
  LV.msToNextDay = () => { const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); return t - n; };
  // Rewarded ad (only when ads are enabled and the platform is ready). Resolves true if chips were added.
  LV.canAdRefill = () => LV.ADS_ENABLED && CG.ready && LV.canRefill() && LV.shownBalance() < LV.REFILL_BELOW;
  LV.adRefill = async function () {
    if (!LV.canAdRefill()) return false;
    const ok = await CG.rewardedAd({ pause: () => { LV.audio.adMuted = true; LV.audio.apply(); }, resume: () => { LV.audio.adMuted = false; LV.audio.apply(); } });
    if (!ok) return false;
    sync(); S.balance += LV.AD_BONUS; S.refills++; S.bonus = (S.bonus || 0) + LV.AD_BONUS; save(); LV.emit('balance', { refill: true });
    return true;
  };
  LV.canRefill = () => LV.mode() === 'classic';
  LV.refill = function (amount = LV.REFILL) {
    sync();
    if (!LV.canRefill() || !Number.isInteger(amount) || amount < LV.REFILL || amount > LV.REFILL_MAX) return false;
    S.balance += amount; S.refills++; S.bonus = (S.bonus || 0) + amount; save(); LV.emit('balance', { refill: true });
    return true;
  };

  // Open a round: validates and takes the stake immediately (saved).
  // persist=true keeps the round (with its hidden outcome) in save data so it
  // resumes after a reload instead of vanishing.
  LV.openRound = function (game, bet, data, persist) {
    sync();
    if (!Number.isInteger(bet) || bet < LV.MIN_BET) return { error: 'Minimum bet is ' + LV.fmt(LV.MIN_BET) };
    if (bet > S.balance) return { error: 'Not enough chips' };
    const cap = LV.maxBet(S.balance);
    if (bet > cap) return { error: 'In Compete you can bet at most 95% of your chips (' + LV.fmt(cap) + ')' };
    if (S.active[game]) return { error: 'Finish the current round first' };
    const r = { id: Date.now().toString(36) + LV.randInt(1e9).toString(36), game, bet, cap, data, t: Date.now(), persist: !!persist };
    S.balance -= bet;
    S.stats.bets++; S.stats.wagered += bet;
    if (persist) S.active[game] = r;
    save();
    LV.emit('balance', { bet: true });
    return r;
  };
  LV.activeRound = (game) => S.active[game] || null;
  // Add to the stake of an open round (Blackjack double/split). The round's
  // total stake stays within 95% of the wallet it started with.
  LV.addStake = function (r, extra) {
    if (!r || r.done) return { error: 'Round is over' };
    sync();
    if (r.persist && (!S.active[r.game] || S.active[r.game].id !== r.id)) return { error: 'Round is over' };
    if (!Number.isInteger(extra) || extra <= 0) return { error: 'Invalid amount' };
    if (extra > S.balance) return { error: 'Not enough chips' };
    if (r.bet + extra > r.cap) return { error: 'Over the 95% limit for this round' };
    S.balance -= extra; r.bet += extra; S.stats.wagered += extra;
    if (r.persist) S.active[r.game] = r;
    save(); LV.emit('balance', { bet: true });
    return { ok: true };
  };
  LV.canAddStake = (r, extra) => !!r && !r.done && extra <= S.balance && r.bet + extra <= r.cap;
  LV.updateRound = function (r) { // save progress of a persistent round
    if (r.done || !r.persist) return;
    if (!S.active[r.game] || S.active[r.game].id !== r.id) return;
    S.active[r.game] = r; save();
  };

  // Settle once. Returns the payout in cents, or null if already settled.
  // opts.hold: keep the win out of the shown balance until LV.reveal(id).
  // opts.pay: pay this many cents instead of bet × mult (table games).
  LV.settle = function (r, mult, opts = {}) {
    if (opts.pay != null) mult = r.bet ? opts.pay / r.bet : 0;
    if (!r || r.done) return null;
    sync();
    if (r.persist && (!S.active[r.game] || S.active[r.game].id !== r.id)) { r.done = true; return null; }
    r.done = true;
    const pay = opts.pay != null ? Math.max(0, Math.floor(opts.pay)) : LV.payout(r.bet, mult);
    S.balance += pay;
    if (r.persist) delete S.active[r.game];
    S.stats.paid += pay;
    if (pay - r.bet > S.stats.bestWin) S.stats.bestWin = pay - r.bet;
    if (pay > 0 && mult > S.stats.bestMult) S.stats.bestMult = mult;
    S.history.unshift({ id: r.id, g: r.game, b: r.bet, m: pay > 0 ? Math.floor(mult * 100 + 1e-7) / 100 : 0, p: pay, t: Date.now() });
    S.history.length = Math.min(S.history.length, 60);
    save();
    let hold = null;
    if (opts.hold) { hold = ++holdId; holds.set(hold, { v: pay, g: r.game, rid: r.id }); }
    r.pay = pay; r.hold = hold;
    LV.emit('round', { game: r.game, bet: r.bet, pay, mult: r.bet ? pay / r.bet : 0, hold });
    LV.emit('balance', { settle: true, pay });
    if (!hold) LV.emit('history', r.game);
    return pay;
  };

  LV.setting = (k, v) => { if (v === undefined) return S.settings[k]; S.settings[k] = v; save(); };
  LV.opt = function (game, k, def, v) {
    S.settings.opts[game] = S.settings.opts[game] || {};
    if (v === undefined) return S.settings.opts[game][k] ?? def;
    S.settings.opts[game][k] = v; save();
  };
  LV.reset = function () { const sound = S.settings.sound; const v = S.v, daily = S.daily, compete = S.compete, mode = LV.mode(); if (mode === 'compete') S.compete.balance = S.balance; S = fresh(); S.v = v; S.daily = daily; S.compete = compete; S.settings.sound = sound; holds.clear(); save(); LV.emit('balance'); LV.emit('history'); };

  // ---------------------------------------------------------------- audio
  // Small synth with WebAudio, no sound files needed.
  const A = (LV.audio = { ctx: null, master: null, platformMuted: false });
  function ac() {
    if (!A.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      A.ctx = new C(); A.master = A.ctx.createGain(); A.master.connect(A.ctx.destination);
      A.apply();
    }
    if (A.ctx.state === 'suspended') A.ctx.resume();
    return A.ctx;
  }
  A.apply = () => { if (A.master) A.master.gain.value = S.settings.sound && !A.platformMuted && !A.adMuted ? 0.55 : 0; };
  A.unlock = () => ac();
  function tone(freq, dur, opts = {}) {
    const c = ac(); if (!c || !S.settings.sound || A.platformMuted) return;
    const t0 = c.currentTime + (opts.delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur);
    const v = opts.vol ?? 0.25;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(A.master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(dur, opts = {}) {
    const c = ac(); if (!c || !S.settings.sound || A.platformMuted) return;
    const t0 = c.currentTime + (opts.delay || 0);
    const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, opts.decay || 2);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = opts.filter || 'lowpass'; f.frequency.value = opts.freq || 1200;
    const g = c.createGain(); g.gain.value = opts.vol ?? 0.4;
    src.connect(f); f.connect(g); g.connect(A.master); src.start(t0);
  }
  LV.sfx = {
    click: () => tone(660, 0.06, { type: 'triangle', vol: 0.12 }),
    bet: () => { tone(320, 0.09, { type: 'triangle', vol: 0.18 }); tone(480, 0.12, { type: 'triangle', vol: 0.16, delay: 0.05 }); },
    chip: () => { noise(0.05, { filter: 'highpass', freq: 3000, vol: 0.25, decay: 4 }); tone(2400, 0.05, { vol: 0.06 }); },
    gem: (step = 0) => { const f = 520 * Math.pow(1.06, Math.min(step, 24)); tone(f, 0.16, { type: 'sine', vol: 0.22 }); tone(f * 1.5, 0.22, { type: 'sine', vol: 0.12, delay: 0.04 }); },
    boom: () => { noise(0.7, { freq: 700, vol: 0.7, decay: 1.5 }); tone(140, 0.5, { type: 'sawtooth', to: 40, vol: 0.25 }); },
    lose: () => { tone(330, 0.18, { type: 'triangle', vol: 0.18 }); tone(220, 0.3, { type: 'triangle', vol: 0.18, delay: 0.12 }); },
    cash: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.2, delay: i * 0.06 })); noise(0.25, { filter: 'highpass', freq: 5000, vol: 0.12, delay: 0.2 }); },
    bigwin: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.2, delay: i * 0.08 })); },
    tick: (p = 1) => tone(900 * p, 0.03, { type: 'square', vol: 0.05 }),
    peg: (p = 1) => tone(1200 * p, 0.04, { type: 'sine', vol: 0.07 }),
    roll: () => noise(0.5, { filter: 'bandpass', freq: 1800, vol: 0.3, decay: 1 }),
    card: () => noise(0.09, { filter: 'highpass', freq: 2500, vol: 0.3, decay: 3 }),
    launch: () => noise(0.9, { filter: 'lowpass', freq: 500, vol: 0.35, decay: 0.8 }),
    error: () => tone(180, 0.15, { type: 'square', vol: 0.1 }),
    thunder: () => { noise(0.12, { filter: 'highpass', freq: 2200, vol: 0.45, decay: 3 }); noise(1.3, { freq: 320, vol: 0.75, decay: 1.4, delay: 0.04 }); tone(70, 0.9, { type: 'sawtooth', to: 35, vol: 0.12, delay: 0.03 }); },
  };

  // ---------------------------------------------------------------- effects
  // Full-screen overlay canvas for coins and sparks.
  const fx = (LV.fx = { parts: [], running: false });
  fx.init = function () {
    fx.cv = document.getElementById('fx'); fx.cx = fx.cv.getContext('2d');
    const rs = () => { const d = Math.min(2, window.devicePixelRatio || 1); fx.d = d; fx.cv.width = innerWidth * d; fx.cv.height = innerHeight * d; };
    rs(); window.addEventListener('resize', rs);
  };
  fx.burst = function (x, y, o = {}) {
    const n = o.count || 30, colors = o.colors || ['#ffc940', '#ffe27a', '#ffb020'];
    for (let i = 0; i < n; i++) {
      const a = (o.up ? -Math.PI / 2 : 0) + (o.up ? (Math.random() - 0.5) * 2.2 : Math.random() * Math.PI * 2);
      const sp = (o.speed || 7) * (0.4 + Math.random() * 0.8);
      fx.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.lift || 2), life: 1, decay: 0.012 + Math.random() * 0.014,
        r: (o.size || 6) * (0.6 + Math.random() * 0.7), c: colors[i % colors.length], kind: o.kind || 'coin', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4 });
    }
    if (!fx.running) { fx.running = true; requestAnimationFrame(fx.step); }
  };
  fx.burstAt = function (elm, o) { const r = elm.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, o); };
  let last = 0;
  fx.step = function (t) {
    const dt = Math.min(2.5, last ? (t - last) / 16.67 : 1); last = t;
    const c = fx.cx, d = fx.d;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, fx.cv.width, fx.cv.height); c.setTransform(d, 0, 0, d, 0, 0);
    fx.parts = fx.parts.filter((p) => p.life > 0);
    for (const p of fx.parts) {
      p.vy += 0.28 * dt; p.vx *= Math.pow(0.99, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.decay * dt; p.rot += p.vr * dt;
      c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.5));
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
      if (p.kind === 'coin') {
        const sx = Math.abs(Math.cos(p.rot * 2));
        c.scale(Math.max(0.2, sx), 1);
        c.fillStyle = '#b97a00'; c.beginPath(); c.arc(0, 0, p.r, 0, 7); c.fill();
        c.fillStyle = p.c; c.beginPath(); c.arc(0, -0.6, p.r * 0.82, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-p.r * 0.35, -p.r * 0.5, p.r * 0.25, p.r * 0.8);
      } else {
        c.fillStyle = p.c; c.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      }
      c.restore();
    }
    c.globalAlpha = 1;
    if (fx.parts.length) requestAnimationFrame(fx.step); else { fx.running = false; last = 0; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, fx.cv.width, fx.cv.height); }
  };

  // ---------------------------------------------------------------- UI bits
  // Big, centred message card. Tap to close. Only the newest two stay on screen.
  const TOAST_ICON = {
    info: '<path d="M12 8h.01M11 12h1v5h1"/><circle cx="12" cy="12" r="9"/>',
    good: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    bad: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
  };
  LV.toast = function (msg, type = 'info', ms) {
    const box = document.getElementById('toasts');
    if (!TOAST_ICON[type]) type = 'info';
    const t = LV.el('div', { class: 'toast ' + type, role: type === 'bad' ? 'alert' : 'status' },
      LV.el('span', { class: 'toast-ic', html: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + TOAST_ICON[type] + '</svg>' }),
      LV.el('span', { class: 'toast-msg', text: msg }));
    const shown = box.querySelectorAll('.toast:not(.out)');
    if (shown.length >= 2) close(shown[0]);
    box.append(t);
    requestAnimationFrame(() => t.classList.add('in'));
    const life = ms || Math.min(5200, Math.max(2600, 1300 + msg.length * 45));
    const timer = setTimeout(() => close(t), life);
    t.addEventListener('pointerdown', () => { clearTimeout(timer); close(t); });
    function close(n) { if (n.classList.contains('out')) return; n.classList.add('out'); n.classList.remove('in'); setTimeout(() => n.remove(), 260); }
  };

  LV.modal = function (title, body, opts = {}) {
    const wrap = document.getElementById('modal');
    wrap.innerHTML = '';
    const close = () => { wrap.classList.remove('open'); setTimeout(() => { if (!wrap.classList.contains('open')) wrap.hidden = true; }, 250); };
    const card = LV.el('div', { class: 'modal-card' },
      LV.el('div', { class: 'modal-head' }, LV.el('h2', { text: title }), LV.el('button', { class: 'icon-btn', 'aria-label': 'Close', html: LV.icons.close, onclick: close })),
      LV.el('div', { class: 'modal-body scroll', html: typeof body === 'string' ? body : '' }),
      opts.actions ? LV.el('div', { class: 'modal-actions' }, opts.actions(close)) : null);
    if (typeof body !== 'string') card.querySelector('.modal-body').append(body);
    wrap.append(card);
    wrap.hidden = false;
    wrap.onclick = (e) => { if (e.target === wrap) close(); };
    requestAnimationFrame(() => wrap.classList.add('open'));
    return close;
  };

  // Big centered result badge inside a stage.
  LV.resultBadge = function (stage, win, mult, pay) {
    stage.querySelectorAll('.result-badge').forEach((b) => b.remove());
    const b = LV.el('div', { class: 'result-badge ' + (win ? 'win' : 'loss') },
      LV.el('div', { class: 'rb-mult', text: win ? LV.fmtMult(mult) : 'NO WIN' }),
      LV.el('div', { class: 'rb-pay', text: win ? '+' + LV.fmt(pay) : 'Better luck next time' }));
    stage.append(b);
    requestAnimationFrame(() => b.classList.add('in'));
    setTimeout(() => { b.classList.remove('in'); setTimeout(() => b.remove(), 400); }, win ? 2000 : 1400);
  };

  // Celebrate a win: coins from an element to the balance pill, plus sound.
  LV.celebrate = function (fromEl, mult) {
    if (mult >= 10) LV.sfx.bigwin(); else LV.sfx.cash();
    if (fromEl) LV.fx.burstAt(fromEl, { count: Math.min(90, 24 + Math.floor(mult * 4)), up: true, speed: 9 });
    const pill = document.getElementById('balancePill');
    if (pill) { pill.classList.remove('pulse'); void pill.offsetWidth; pill.classList.add('pulse'); }
  };

  LV.icons = {
    close: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1.4" fill="currentColor"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    chip: '<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="10" fill="#ffc940"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#a86b00" stroke-width="1.6" stroke-dasharray="3 2.1"/><circle cx="12" cy="12" r="3.8" fill="#ffe08a"/></svg>',
    gift: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3.5" y="9" width="17" height="11.5" rx="2" fill="currentColor" opacity=".9"/><rect x="2.5" y="6.5" width="19" height="4" rx="1.5" fill="currentColor"/><path d="M12 6.5v14" stroke="#0b1328" stroke-width="2.2"/><path d="M12 6.5C10 2.5 6 3 7 5.5c.6 1.3 3 1 5 1zM12 6.5c2-4 6-3.5 5-1-.6 1.3-3 1-5 1z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
    stats: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 20V11M12 20V4M19 20v-6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  };

  // ---------------------------------------------------------------- bet panel
  // Shared control panel: bet amount, game options, the main action button
  // (BET / CASH OUT) and live info rows.
  LV.betPanel = function (game, o = {}) {
    const P = { locked: false };
    const stored = S.settings.bets[game] ?? 1000;
    const input = LV.el('input', { class: 'bet-input', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: (stored / 100).toFixed(2), 'aria-label': 'Bet amount' });
    const field = LV.el('div', { class: 'field' },
      LV.el('label', { class: 'field-label' }, 'Bet Amount', LV.el('span', { class: 'field-hint' }), LV.el('span', { class: 'field-max' })),
      LV.el('div', { class: 'bet-row' },
        LV.el('div', { class: 'bet-box' }, LV.el('span', { class: 'chip-ico', html: LV.icons.chip }), input),
        LV.el('button', { class: 'mini-btn', text: '½', onclick: () => adj((c) => Math.floor(c / 2)) }),
        LV.el('button', { class: 'mini-btn', text: '2×', onclick: () => adj((c) => c * 2) }),
        LV.el('button', { class: 'mini-btn', text: 'Max', onclick: () => adj(() => LV.maxBet(LV.shownBalance())) })));
    function adj(f) {
      if (P.locked) return;
      LV.sfx.chip();
      let c = LV.parseChips(input.value); if (isNaN(c)) c = LV.MIN_BET;
      c = LV.clamp(f(c), LV.MIN_BET, Math.max(LV.MIN_BET, LV.maxBet(LV.shownBalance())));
      input.value = (c / 100).toFixed(2); input.dispatchEvent(new Event('input'));
    }
    const maxEl = field.querySelector('.field-max');
    const updMax = () => { if (maxEl.dataset.init && !maxEl.isConnected) return LV.off('balance', updMax); maxEl.dataset.init = 1; maxEl.textContent = 'Max ' + LV.fmt(LV.maxBet(LV.shownBalance())); };
    updMax(); LV.on('balance', updMax);
    input.addEventListener('focus', () => input.select());
    input.addEventListener('input', () => { field.classList.remove('bad'); o.onBetChange && o.onBetChange(); });
    input.addEventListener('blur', () => { const c = LV.parseChips(input.value); if (!isNaN(c)) input.value = (c / 100).toFixed(2); });

    P.opts = LV.el('div', { class: 'opts' });
    P.btn = LV.el('button', { class: 'action-btn bet', type: 'button' }, LV.el('span', { class: 'ab-main', text: o.betLabel || 'Bet' }), LV.el('span', { class: 'ab-sub' }));
    // After a cash out the same button turns into Bet. A short cooldown stops a
    // fast double click from placing a new bet by accident.
    P.coolUntil = 0; P.mode = 'bet';
    P.btn.addEventListener('click', () => { LV.audio.unlock(); if (performance.now() < P.coolUntil) return; o.onAction && o.onAction(); });
    P.info = LV.el('div', { class: 'info-rows' });
    P.extra = LV.el('div', { class: 'panel-extra' });
    P.el = LV.el('aside', { class: 'panel scroll' }, P.btn, field, P.opts, P.info, P.extra);

    // Returns bet in cents, or null (and shows why) if invalid.
    P.getBet = function () {
      const c = LV.parseChips(input.value);
      let msg = null;
      if (isNaN(c)) msg = 'Enter a valid amount';
      else if (c < LV.MIN_BET) msg = 'Minimum bet is ' + LV.fmt(LV.MIN_BET);
      else if (c > LV.shownBalance()) msg = 'Not enough chips';
      else if (c > LV.maxBet(LV.shownBalance())) msg = 'Max 95%: ' + LV.fmt(LV.maxBet(LV.shownBalance()));
      if (msg) {
        field.classList.remove('bad'); void field.offsetWidth; field.classList.add('bad');
        field.querySelector('.field-hint').textContent = msg; LV.sfx.error();
        if (LV.canRefill()) LV.toast('Need chips? Tap + next to your balance for 1,000 free chips.', 'info', 3200);
        else if (/95%/.test(msg)) LV.toast('You can bet at most 95% of your chips on one round.', 'info', 2600);
        return null;
      }
      field.querySelector('.field-hint').textContent = '';
      S.settings.bets[game] = c;
      return c;
    };
    P.betPreview = () => { const c = LV.parseChips(input.value); return isNaN(c) ? 0 : c; };
    P.setBet = (c) => { input.value = (c / 100).toFixed(2); };
    P.lock = function (on) {
      P.locked = on; input.disabled = on;
      field.classList.toggle('disabled', on);
      P.opts.querySelectorAll('button, input, select').forEach((b) => { if (!b.dataset.free) b.disabled = on; });
      P.opts.classList.toggle('disabled', on);
    };
    // mode: 'bet' | 'cashout' | 'busy'
    P.setButton = function (mode, main, sub = '', enabled = true) {
      if (mode === 'bet' && P.mode !== 'bet') P.coolUntil = performance.now() + 500;
      P.mode = mode;
      P.btn.className = 'action-btn ' + mode;
      P.btn.querySelector('.ab-main').textContent = main;
      P.btn.querySelector('.ab-sub').textContent = sub;
      P.btn.disabled = !enabled;
    };
    P.flashCash = function () { P.btn.classList.remove('flash'); void P.btn.offsetWidth; P.btn.classList.add('flash'); };
    // Info rows: [{k:'mult', label:'Multiplier'}...] -> P.set('mult', 'x1.00')
    const rows = {};
    P.rows = function (list) {
      P.info.innerHTML = '';
      for (const r of list) {
        const v = LV.el('span', { class: 'ir-val' + (r.cls ? ' ' + r.cls : '') , text: r.value || '-' });
        rows[r.k] = v;
        P.info.append(LV.el('div', { class: 'info-row' }, LV.el('span', { class: 'ir-label', text: r.label }), v));
      }
    };
    P.set = (k, v) => { if (rows[k]) rows[k].textContent = v; };
    return P;
  };

  // Segmented control (e.g. Low / Medium / High)
  LV.segmented = function (label, options, value, onChange) {
    const wrap = LV.el('div', { class: 'field' }, LV.el('label', { class: 'field-label', text: label }));
    const seg = LV.el('div', { class: 'seg' });
    const btns = options.map((op) => {
      const b = LV.el('button', { type: 'button', class: 'seg-btn' + (op.value === value ? ' on' : ''), text: op.label, onclick: () => {
        if (b.disabled || op.value === value) return; value = op.value; LV.sfx.click();
        btns.forEach((x) => x.classList.toggle('on', x === b)); onChange(value);
      } });
      seg.append(b); return b;
    });
    wrap.append(seg);
    wrap.setValue = (v) => { value = v; btns.forEach((x, i) => x.classList.toggle('on', options[i].value === v)); };
    return wrap;
  };

  // Recent results pills for a game (from history).
  LV.recentStrip = function (game, n = 8) {
    const box = LV.el('div', { class: 'recent' });
    const draw = () => {
      box.innerHTML = '';
      const held = new Set([...holds.values()].map((x) => x.rid));
      S.history.filter((h) => h.g === game && !held.has(h.id)).slice(0, n).forEach((h, i) => {
        box.append(LV.el('span', { class: 'pill ' + (h.p > h.b ? 'win' : h.p > 0 ? 'push' : 'loss') + (i === 0 ? ' newest' : ''), text: h.p > 0 ? LV.fmtMult(h.m) : '0.00x' }));
      });
    };
    draw();
    const off = LV.on('history', (g) => { if (!g || g === game) draw(); });
    box.destroy = off;
    return box;
  };

  // Simple frame loop helper bound to a game instance.
  LV.loop = function (fn) {
    let id = 0, prev = 0, alive = true;
    const step = (t) => { if (!alive) return; const dt = prev ? Math.min(0.05, (t - prev) / 1000) : 0; prev = t; fn(dt, t); id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => { alive = false; cancelAnimationFrame(id); };
  };

  // Canvas that matches its element size with device pixel ratio.
  LV.fitCanvas = function (cv) {
    const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
    return { c, w: r.width, h: r.height };
  };

  // Space bar presses the main button (desktop), unless typing or a button has focus.
  LV.bindSpace = function (btn) {
    const k = (e) => {
      if (e.key !== ' ' || e.repeat) return;
      const t = document.activeElement && document.activeElement.tagName;
      if (t === 'INPUT' || t === 'SELECT' || t === 'BUTTON' || t === 'TEXTAREA') return;
      if (!document.getElementById('modal').hidden) return;
      if (!btn.disabled) btn.click();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  };

  LV.games = [];
  LV.register = (g) => LV.games.push(g);
  LV.rulesFooter = '<p class="rules-risk"><b>Risk:</b> every result is random. You can lose your whole bet on any round, and past results do not change future odds. Lucky Vault uses virtual chips only. They have no cash value and cannot be bought, sold or withdrawn. In Compete, one round can stake at most 95% of your chips. Classic has no limit.</p>';
})();
