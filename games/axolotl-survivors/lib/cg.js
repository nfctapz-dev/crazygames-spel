// CG: a thin, safe wrapper around the CrazyGames HTML5 SDK v3.
// Every call is a no-op (or falls back to localStorage) when the SDK is
// missing, disabled (other domains) or fails, so the game always runs.
(function () {
  const sdk = () => (window.CrazyGames && window.CrazyGames.SDK) || null;
  let ready = false;
  let inGameplay = false;
  let dataOk = true; // set to false if the data module throws (e.g. dataModuleDisabled)
  const muteListeners = [];

  function safe(fn, fallback) {
    if (!ready) return fallback;
    try { return fn(sdk()); } catch (e) { console.warn('[CG]', e); return fallback; }
  }

  const CG = {
    // Rewarded and midgame ads. Off for Basic Launch (ads are disabled there);
    // switch on for the Full Launch build.
    adsEnabled: false,

    get ready() { return ready; },
    get environment() { return ready ? sdk().environment : 'none'; },

    async init() {
      if (!sdk()) return false;
      try {
        // On foreign domains the SDK waits 7 s before giving up: don't block the game on that.
        await Promise.race([sdk().init(), new Promise((r) => setTimeout(r, 2500))]);
        const env = sdk().environment;
        ready = env === 'crazygames' || env === 'local';
        if (ready) {
          sdk().game.addSettingsChangeListener((s) => {
            muteListeners.forEach((l) => l(!!s.muteAudio));
          });
        }
      } catch (e) { console.warn('[CG] init failed', e); ready = false; }
      return ready;
    },

    loadingStart() { safe((s) => s.game.loadingStart()); },
    loadingStop() { safe((s) => s.game.loadingStop()); },

    // Call when real play begins/resumes, and stop on menus, pause, level-up screens, game over.
    gameplayStart() {
      if (inGameplay) return;
      inGameplay = true;
      safe((s) => s.game.gameplayStart());
    },
    gameplayStop() {
      if (!inGameplay) return;
      inGameplay = false;
      safe((s) => s.game.gameplayStop());
    },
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

    // Midgame ad at a natural break. hooks.pause()/resume() mute and freeze the game.
    // Resolves when the game may continue. The platform handles frequency capping.
    midgameAd(hooks = {}) {
      return new Promise((resolve) => {
        if (!ready || !CG.adsEnabled) return resolve(false);
        let paused = false;
        const done = (shown) => { if (paused) hooks.resume && hooks.resume(); resolve(shown); };
        const ok = safe((s) => { s.ad.requestAd('midgame', {
          adStarted: () => { paused = true; hooks.pause && hooks.pause(); },
          adFinished: () => done(true),
          adError: () => done(false),
        }); return true; }, false);
        if (!ok) resolve(false);
      });
    },

    // Rewarded ad. Resolves true only if the ad finished (give the reward then).
    rewardedAd(hooks = {}) {
      return new Promise((resolve) => {
        if (!ready || !CG.adsEnabled) return resolve(false);
        let paused = false;
        const done = (ok) => { if (paused) hooks.resume && hooks.resume(); resolve(ok); };
        const ok = safe((s) => { s.ad.requestAd('rewarded', {
          adStarted: () => { paused = true; hooks.pause && hooks.pause(); },
          adFinished: () => done(true),
          adError: () => done(false),
        }); return true; }, false);
        if (!ok) resolve(false);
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
