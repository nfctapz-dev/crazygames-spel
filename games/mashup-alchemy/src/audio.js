// Sound: every effect and the music are made with WebAudio oscillators and noise. No audio files.
(function () {
  const MA = window.MA, noop = () => {};
  const A = (MA.Audio = { ready: false });
  let ctx = null, born = 0, master, sfxBus, musicBus, delayIn, noiseBuf, platformMuted = false, adMuted = false, voices = 0;
  const lastT = {};
  const settings = () => MA.Game.S().set;

  function build(c) {
    ctx = c;
    // everything passes a limiter last, so a busy moment can never clip
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.12; lim.connect(ctx.destination);
    master = ctx.createGain(); master.connect(lim);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musicBus = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; musicBus.connect(lp); lp.connect(master);
    // a soft echo for the bell notes
    delayIn = ctx.createGain(); const dl = ctx.createDelay(1.5), fb = ctx.createGain(), dlp = ctx.createBiquadFilter();
    dl.delayTime.value = 0.42; fb.gain.value = 0.38; dlp.type = 'lowpass'; dlp.frequency.value = 2000;
    delayIn.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(musicBus);
    const len = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  A.init = function () {
    if (window.CG) { platformMuted = !!window.CG.platformMuted; window.CG.onMuteChange((m) => { platformMuted = !!m; A.apply(); }); }
  };
  // Browsers only allow sound after the player has touched the page: call this from input handlers.
  A.unlock = function () {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { build(new AC()); } catch (e) { return; }
      born = performance.now();
      A.ready = true; A.apply(); setInterval(music, 250);
    }
    wake();
  };
  // The sound engine sleeps until the first real touch ('suspended'), and on an iPhone it also
  // stops after a phone call or a switch of tabs ('interrupted'). Any touch wakes it again.
  function wake() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || document.hidden) return;
    try { const p = ctx.resume(); if (p && p.catch) p.catch(noop); } catch (e) { /* not allowed yet */ }
  }
  A.apply = function () {
    if (!ctx) return;
    const S = settings(), t = ctx.currentTime;
    master.gain.setTargetAtTime(platformMuted || adMuted ? 0 : 0.9, t, 0.02);
    sfxBus.gain.setTargetAtTime(S.sfx ? 1 : 0, t, 0.02);
    musicBus.gain.setTargetAtTime(S.music ? 1 : 0, t, 0.25);
  };
  A.adMute = function (on) { adMuted = on; A.apply(); };
  A.suspend = function () { if (ctx && ctx.state === 'running') ctx.suspend(); };
  A.resume = wake;
  A.state = () => (ctx ? ctx.state : 'none');

  // ---------------------------------------------------------------- building blocks
  function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(o) {
    const t = (o.t || ctx.currentTime) + (o.delay || 0), a = o.a || 0.006, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t); if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + a + o.dur);
    env(g, t, a, o.dur, o.vol); osc.connect(g); g.connect(o.bus || sfxBus); if (o.echo) g.connect(delayIn);
    osc.start(t); osc.stop(t + a + o.dur + 0.03);
    voices++; osc.onended = () => { voices--; };
  }
  function noise(o) {
    const t = (o.t || ctx.currentTime) + (o.delay || 0), a = o.a || 0.004, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + o.dur); f.Q.value = o.q || 0.8;
    env(g, t, a, o.dur, o.vol); src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t, Math.random() * 0.8); src.stop(t + a + o.dur + 0.04);
    voices++; src.onended = () => { voices--; };
  }
  // true when the sound may play now: sound is running, it is not repeating too fast and there is room
  const ok = (name, gap) => { if (!ctx || ctx.state !== 'running' || voices > 40) return false; const now = ctx.currentTime; if (now - (lastT[name] || -9) < gap) return false; lastT[name] = now; return true; };
  const rp = (k) => 1 + (Math.random() - 0.5) * k;
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const seq = (notes, gap, o) => notes.forEach((m, i) => tone(Object.assign({ f: N(m), delay: i * gap }, o)));

  // ---------------------------------------------------------------- effects
  // discoveries in a row climb a scale, so a good run sounds like one
  const CLIMB = [0, 2, 4, 7, 9, 12, 14, 16];
  let run = 0, runAt = -99;
  const climb = () => { const now = ctx.currentTime; run = now - runAt < 9 ? Math.min(CLIMB.length - 1, run + 1) : 0; runAt = now; return CLIMB[run]; };
  const S = {
    pick() { if (ok('pick', 0.04)) tone({ type: 'triangle', f: 520 * rp(0.08), f2: 760, dur: 0.05, vol: 0.09 }); },
    drop() { if (ok('drop', 0.04)) tone({ f: 330, f2: 200, dur: 0.08, vol: 0.12 }); },
    select() { if (ok('select', 0.04)) tone({ type: 'triangle', f: 700, f2: 940, dur: 0.06, vol: 0.09 }); },
    spawn() { if (ok('spawn', 0.04)) { tone({ f: 380 * rp(0.1), f2: 640, dur: 0.07, vol: 0.12 }); noise({ type: 'highpass', f: 3000, dur: 0.03, vol: 0.03 }); } },
    mix() { if (ok('mix', 0.05)) { tone({ type: 'triangle', f: N(67) * rp(0.02), dur: 0.14, vol: 0.13 }); tone({ f: N(74), dur: 0.16, vol: 0.07, delay: 0.03 }); noise({ f: 1800, f2: 500, dur: 0.06, vol: 0.05 }); } },
    found() {
      if (!ok('found', 0.08)) return;
      const r = 72 + climb();
      seq([r, r + 4, r + 7, r + 12], 0.055, { type: 'triangle', dur: 0.24, vol: 0.14 });
      tone({ f: N(r + 19), dur: 0.5, vol: 0.05, delay: 0.2, a: 0.02 });
      noise({ type: 'highpass', f: 5000, f2: 9000, dur: 0.35, vol: 0.035, delay: 0.05 });
    },
    mash() {
      if (!ok('mash', 0.08)) return;
      tone({ f: 300, f2: 620, dur: 0.12, vol: 0.12 }); tone({ type: 'triangle', f: N(76), dur: 0.14, vol: 0.11, delay: 0.09 }); tone({ type: 'triangle', f: N(83), dur: 0.2, vol: 0.1, delay: 0.16 });
    },
    nope() { if (ok('nope', 0.1)) { tone({ type: 'triangle', f: 230, f2: 180, dur: 0.09, vol: 0.14 }); tone({ type: 'triangle', f: 175, f2: 130, dur: 0.14, vol: 0.14, delay: 0.1 }); } },
    wish() { if (ok('wish', 0.2)) { seq([79, 84, 88, 91], 0.07, { type: 'triangle', dur: 0.26, vol: 0.14 }); [79, 84, 88].forEach((m) => tone({ f: N(m), dur: 0.8, vol: 0.06, delay: 0.3, a: 0.02 })); } },
    rank() {
      if (!ok('rank', 0.5)) return;
      seq([72, 76, 79, 84, 88, 91, 96], 0.07, { type: 'triangle', dur: 0.34, vol: 0.15 });
      [72, 76, 79, 84].forEach((m) => tone({ type: 'triangle', f: N(m), dur: 1.3, vol: 0.08, delay: 0.52, a: 0.02 }));
      noise({ type: 'highpass', f: 4000, f2: 9000, dur: 0.8, vol: 0.05, delay: 0.3 });
    },
    hint() { if (ok('hint', 0.2)) seq([88, 91, 95, 100], 0.075, { dur: 0.34, vol: 0.09 }); },
    trash() { if (ok('trash', 0.06)) { noise({ type: 'bandpass', f: 2200, f2: 300, q: 1.2, dur: 0.18, vol: 0.14 }); tone({ f: 260, f2: 110, dur: 0.16, vol: 0.08 }); } },
    clear() { if (ok('clear', 0.2)) { noise({ type: 'bandpass', f: 400, f2: 3200, q: 1, dur: 0.32, vol: 0.14 }); tone({ f: 500, f2: 160, dur: 0.3, vol: 0.07 }); } },
    click() { if (ok('click', 0.03)) tone({ type: 'triangle', f: 660, f2: 880, dur: 0.045, vol: 0.11 }); },
    open() { if (ok('open', 0.05)) { tone({ type: 'triangle', f: 520, f2: 780, dur: 0.07, vol: 0.1 }); tone({ f: 1040, dur: 0.09, vol: 0.05, delay: 0.05 }); } },
    deny() { if (ok('deny', 0.1)) { tone({ type: 'square', f: 170, dur: 0.09, vol: 0.06 }); tone({ type: 'square', f: 130, dur: 0.13, vol: 0.06, delay: 0.1 }); } },
    gift() { if (ok('gift', 0.1)) seq([84, 88, 91, 96], 0.05, { type: 'triangle', dur: 0.14, vol: 0.1 }); },
  };
  // While the engine sleeps nothing is queued: a sound asked for then would all play at once when it wakes.
  // (A brand new engine needs a moment to start, so the very first sound is let through.)
  MA.sfx = new Proxy(S, { get: (t, k) => (ctx && (ctx.state === 'running' || performance.now() - born < 400) && t[k]) || noop });

  // ---------------------------------------------------------------- music
  // Slow chords with a few bell notes on top, never the same twice. Scheduled a little ahead of the clock.
  const CHORDS = [[48, 55, 64, 67, 74], [45, 52, 60, 64, 67], [41, 53, 57, 60, 64], [43, 55, 59, 62, 69], [48, 55, 64, 67, 71], [40, 52, 59, 62, 67], [41, 53, 57, 60, 67], [43, 50, 59, 62, 67]];
  const BELLS = [72, 74, 76, 79, 81, 84, 86, 88];
  const BAR = 5.6;
  let nextBar = 0, bar = 0, nextBell = 0;
  function pad(m, t, vol) {
    const g = ctx.createGain(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = N(m); o2.frequency.value = N(m) * 1.004;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 1.8); g.gain.setValueAtTime(vol, t + BAR - 0.6); g.gain.linearRampToValueAtTime(0.0001, t + BAR + 2.2);
    o1.connect(g); o2.connect(g); g.connect(musicBus);
    o1.start(t); o2.start(t); o1.stop(t + BAR + 2.3); o2.stop(t + BAR + 2.3);
  }
  function music() {
    if (!ctx || ctx.state !== 'running' || !settings().music || platformMuted || adMuted || document.hidden) { nextBar = 0; return; }
    const now = ctx.currentTime;
    if (!nextBar || nextBar < now - 1) { nextBar = now + 0.1; nextBell = now + 1.5; }
    while (nextBar < now + 0.6) {
      const ch = CHORDS[bar % CHORDS.length];
      ch.forEach((m, i) => pad(m, nextBar + i * 0.05, i === 0 ? 0.05 : 0.026));
      bar++; nextBar += BAR;
    }
    while (nextBell < now + 0.6) {
      if (Math.random() < 0.62) {
        const ch = CHORDS[(bar + CHORDS.length - 1) % CHORDS.length], m = Math.random() < 0.5 ? ch[2 + Math.floor(Math.random() * 3)] + 12 : BELLS[Math.floor(Math.random() * BELLS.length)];
        tone({ f: N(m), dur: 1.5, vol: 0.03, t: nextBell, a: 0.01, bus: musicBus, echo: true });
      }
      nextBell += BAR / 8 * (1 + Math.floor(Math.random() * 3));
    }
  }
})();
