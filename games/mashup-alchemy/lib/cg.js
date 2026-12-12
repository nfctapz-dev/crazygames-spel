// CG: a thin, safe wrapper around the CrazyGames HTML5 SDK v3.
// Every call is a no-op (or falls back to localStorage) when the SDK is
// missing, disabled (other domains) or fails, so the game always runs.
(function () {
  const sdk = () => (window.CrazyGames && window.CrazyGames.SDK) || null;
  let ready = false;
  let inGameplay = false;
  let dataOk = true; // set to false if the data module throws (e.g. dataModuleDisabled)
  const muteListeners = [];
  const lateListeners = [];
  let adblock = false;

  let sentGameplay = false, sentAt = -1e9, flushTimer = 0;
  function flushGameplay() {
    if (!ready || inGameplay === sentGameplay) return;
    const wait = sentAt + 1100 - performance.now();
    if (wait > 0) { if (!flushTimer) flushTimer = setTimeout(() => { flushTimer = 0; flushGameplay(); }, wait); return; }
    sentGameplay = inGameplay; sentAt = performance.now();
    safe((sd) => (inGameplay ? sd.game.gameplayStart() : sd.game.gameplayStop()));
  }

  // Reads the SDK's verdict once init() has resolved.
  function becomeReady() {
    const env = sdk().environment;
    ready = env === 'crazygames' || env === 'local';
    if (ready) {
      try { sdk().game.addSettingsChangeListener((st) => { muteListeners.forEach((l) => l(!!st.muteAudio)); }); } catch (e) { console.warn('[CG]', e); }
      try { Promise.resolve(sdk().ad.hasAdblock()).then((v) => { adblock = !!v; }).catch(() => {}); } catch (e) { /* no ad module */ }
    }
    return ready;
  }

  function safe(fn, fallback) {
    if (!ready) return fallback;
    try { return fn(sdk()); } catch (e) { console.warn('[CG]', e); return fallback; }
  }

  const CG = {
    // Midgame and rewarded ads go through the SDK only. During Basic Launch the platform answers
    // every request with an error (ads disabled) and the game simply carries on.
    adsEnabled: true,
    // True when a rewarded ad can be offered (never offer a button that cannot work).
    get rewardedOk() { return ready && CG.adsEnabled && !adblock; },

    get ready() { return ready; },
    get environment() { return ready ? sdk().environment : 'none'; },

    // Resolves true when the SDK is usable. The game never waits long for it: on other domains the
    // SDK takes 7 s to give up, and a slow connection must not hold the player on the loading screen.
    // If the SDK answers after the wait, the listeners of onLateReady() run.
    async init() {
      if (!sdk()) return false;
      const p = Promise.resolve().then(() => sdk().init()).then(becomeReady).catch((e) => { console.warn('[CG] init failed', e); return false; });
      let embedded = true;
      try { embedded = window.self !== window.top; } catch (e) { /* cross-origin parent: embedded */ }
      const first = await Promise.race([p, new Promise((r) => setTimeout(() => r('late'), embedded ? 5000 : 2500))]);
      if (first !== 'late') return first;
      p.then((ok) => {
        if (!ok) return;
        flushGameplay();
        muteListeners.forEach((l) => l(CG.platformMuted));
        lateListeners.forEach((l) => l());
      });
      return false;
    },
    onLateReady(listener) { lateListeners.push(listener); },

    loadingStart() { safe((s) => s.game.loadingStart()); },
    loadingStop() { safe((s) => s.game.loadingStop()); },

    // Call when real play begins/resumes, and stop on menus, pause and game over.
    // The SDK ignores calls that come within a second of the last one, so the newest wish is
    // sent as soon as that second has passed.
    gameplayStart() { inGameplay = true; flushGameplay(); },
    gameplayStop() { inGameplay = false; flushGameplay(); },
    happytime() { safe((s) => s.game.happytime()); },

    get platformMuted() { return safe((s) => !!s.game.settings.muteAudio, false); },
    onMuteChange(listener) { muteListeners.push(listener); },

    // 'desktop' | 'tablet' | 'mobile'. Uses the platform's system info when available.
    get deviceType() {
      const t = safe((s) => s.user.systemInfo && s.user.systemInfo.device && s.user.systemInfo.device.type, null);
      if (t) return t;
      const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      return coarse ? (Math.min(screen.width, screen.height) >= 700 ? 'tablet' : 'mobile') : 'desktop';
    },

    // Resolves to { username, profilePictureUrl } or null.
    async getUser() {
      if (!ready) return null;
      try { if (!sdk().user.isUserAccountAvailable) return null; return await sdk().user.getUser(); } catch (e) { return null; }
    },

    // Tells the game when the player logs in or out on the platform.
    onAuth(listener) { safe((s) => s.user.addAuthListener((u) => listener(u || null))); },

    // Midgame ad at a natural break (after a run ends). hooks.pause()/resume() mute the game while
    // the ad plays. Resolves when the game may go on; the platform decides how often ads appear.
    midgameAd(hooks = {}) {
      return new Promise((resolve) => {
        if (!ready || !CG.adsEnabled) return resolve(false);
        let paused = false, settled = false;
        const done = (shown) => { if (paused) { paused = false; hooks.resume && hooks.resume(); } if (!settled) { settled = true; resolve(shown); } };
        const ok = safe((sd) => { sd.ad.requestAd('midgame', {
          adStarted: () => { paused = true; hooks.pause && hooks.pause(); },
          adFinished: () => done(true),
          adError: () => done(false),
        }); return true; }, false);
        if (!ok) return done(false);
        // no answer at all: do not hold the player on a frozen screen
        setTimeout(() => { if (!paused) done(false); }, 4000);
      });
    },

    // Rewarded ad. Resolves true only if the ad was watched to the end (give the reward then).
    rewardedAd(hooks = {}) {
      return new Promise((resolve) => {
        if (!CG.rewardedOk) return resolve(false);
        let paused = false, settled = false;
        const done = (okay) => { if (paused) { paused = false; hooks.resume && hooks.resume(); } if (!settled) { settled = true; resolve(okay); } };
        const ok = safe((sd) => { sd.ad.requestAd('rewarded', {
          adStarted: () => { paused = true; hooks.pause && hooks.pause(); },
          adFinished: () => done(true),
          adError: () => done(false),
        }); return true; }, false);
        if (!ok) return done(false);
        setTimeout(() => { if (!paused) done(false); }, 6000);
      });
    },

    // Save data: CrazyGames data module (synced to the account) when available, else localStorage.
    load(key, fallback) {
      let raw;
      if (ready && dataOk) { try { raw = sdk().data.getItem(key); } catch (e) { dataOk = false; console.warn('[CG] data', e); } }
      if (raw == null) { try { raw = localStorage.getItem(key); } catch (e) { raw = null; } }
      if (raw == null) return fallback;
      try { return JSON.parse(raw); } catch (e) { return fallback; }
    },
    save(key, value) {
      const raw = JSON.stringify(value);
      if (ready && dataOk) { try { sdk().data.setItem(key, raw); } catch (e) { dataOk = false; console.warn('[CG] data', e); } }
      try { localStorage.setItem(key, raw); } catch (e) { /* storage blocked */ }
    },
  };

  // CrazyGames requirement: arrows, space and the wheel must not scroll the page.
  // Elements marked .scroll (menus, panels) may still scroll themselves.
  window.addEventListener('wheel', (e) => {
    if (!(e.target.closest && e.target.closest('.scroll'))) e.preventDefault();
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    const t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
    if (!typing && [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.key)) e.preventDefault();
  });

  window.CG = CG;
})();
