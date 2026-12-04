// Compete leaderboard. The score is the biggest Compete wallet a player has
// reached this week (in whole chips).
//
// Two backends, picked at runtime:
// - On CrazyGames: the platform's weekly leaderboard. Scores are sent with the
//   SDK (encrypted with the key from the Developer Portal). CrazyGames shows
//   the ranking on the game page; the SDK has no call to read it back.
//   The feature is invite-only: set LV.CG_LEADERBOARD_KEY once it is enabled.
// - In the claude.ai test link: a shared board stored with the page, so people
//   the link is shared with can race each other.
(function () {
  LV.CG_LEADERBOARD_KEY = ''; // 32-byte base64 "Encryption Key" from the CrazyGames Developer Portal

  const B = (LV.board = { source: 'none', rows: [], names: {}, me: null, status: 'off', canWrite: true });
  const emit = () => LV.emit('board');
  let db = null, user = null, writing = Promise.resolve(), pendingSubmit = null;

  async function encryptScore(score, key) { // AES-GCM, IV first, base64 (CrazyGames docs, "Score Reporting")
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const algorithm = { name: 'AES-GCM', iv };
    const keyBytes = new Uint8Array(atob(key).split('').map((c) => c.charCodeAt(0)));
    const cryptoKey = await window.crypto.subtle.importKey('raw', keyBytes, algorithm, false, ['encrypt']);
    const enc = await window.crypto.subtle.encrypt(algorithm, cryptoKey, new TextEncoder().encode(score.toString()));
    const combined = new Uint8Array(iv.length + enc.byteLength);
    combined.set(iv); combined.set(new Uint8Array(enc), iv.length);
    return btoa(String.fromCharCode(...combined));
  }

  B.init = async function () {
    if (window.claude && typeof window.claude.use === 'function') {
      B.status = 'loading'; emit();
      try {
        [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      } catch (e) { db = null; }
      if (db && user) {
        B.source = 'shared';
        B.me = await user.id();
        const timer = setTimeout(() => { if (B.status === 'loading') { B.status = 'slow'; emit(); } }, 10000);
        db.collection('board').onSnapshot((snap) => {
          clearTimeout(timer);
          const season = LV.seasonKey();
          B.rows = snap.docs.map((d) => Object.assign({ id: d.id }, d.data())).filter((r) => r.season === season && typeof r.best === 'number');
          B.status = 'live'; emit(); names();
        }, () => { clearTimeout(timer); B.status = 'error'; emit(); });
        return;
      }
      B.status = 'off';
    }
    if (window.CrazyGames && CG.ready && LV.CG_LEADERBOARD_KEY) B.source = 'crazygames';
    emit();
  };
  async function names() {
    if (!user) return;
    const ids = B.rows.map((r) => r.id).filter((id) => !(id in B.names));
    if (!ids.length) return;
    try { const ps = await user.profiles(ids); for (const id of ids) B.names[id] = (ps[id] && ps[id].name) || ''; emit(); } catch (e) { /* names optional */ }
  }
  B.name = (id) => (id === B.me ? 'You' : B.names[id] || 'Player');
  B.ranked = () => B.rows.slice().sort((a, b) => b.best - a.best || a.t - b.t);

  // Send the current best. Coalesced: at most one write in flight.
  B.submit = function () {
    const c = LV.competeInfo(); if (!c) return;
    clearTimeout(pendingSubmit);
    pendingSubmit = setTimeout(() => send(c), 1200);
  };
  function send(c) {
    const best = Math.floor(c.best / 100), wallet = Math.floor(c.balance / 100);
    if (B.source === 'shared' && B.me) {
      writing = writing.then(() => db.doc('board/' + B.me).set({ season: c.season, best, wallet, t: Date.now() }))
        .then(() => { B.canWrite = true; }, () => { B.canWrite = false; emit(); });
    } else if (B.source === 'crazygames') {
      encryptScore(best, LV.CG_LEADERBOARD_KEY)
        .then((encryptedScore) => window.CrazyGames.SDK.user.submitScore({ encryptedScore, score: best }))
        .catch((e) => console.warn('[leaderboard]', e));
    }
  }
  LV.on('best', () => { if (LV.mode() === 'compete') B.submit(); });
  LV.on('mode', () => { if (LV.mode() === 'compete') B.submit(); });
  LV.on('season', () => { if (LV.mode() === 'compete') B.submit(); });
})();
