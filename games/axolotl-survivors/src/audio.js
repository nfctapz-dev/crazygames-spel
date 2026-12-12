// Sound: every effect and all the music are made with WebAudio oscillators and noise. No audio files.
(function () {
  const AX = window.AX, noop = () => {};
  const A = (AX.Audio = { ready: false });
  let ctx = null, master, sfxBus, comp, musicBus, musicLP, trackGain, delayIn, noiseBuf, platformMuted = false, adMuted = false, ducked = false, voices = 0;
  const lastT = {};

  // ---------------------------------------------------------------- graph
  function build(c) {
    ctx = c;
    // everything passes a limiter last, so a busy moment can never clip
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.1; lim.connect(ctx.destination);
    master = ctx.createGain(); master.connect(lim);
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.12; comp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(comp);
    musicBus = ctx.createGain(); musicLP = ctx.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 9000; musicBus.connect(musicLP); musicLP.connect(master);
    trackGain = ctx.createGain(); trackGain.connect(musicBus);
    // a soft echo for the plucked notes
    delayIn = ctx.createGain(); const dl = ctx.createDelay(1.5), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
    dl.delayTime.value = 0.36; fb.gain.value = 0.34; lp.type = 'lowpass'; lp.frequency.value = 2400; wet.gain.value = 0.42;
    delayIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(trackGain); A._delay = dl;
    const len = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  A.init = function () {
    if (window.CG) { platformMuted = window.CG.platformMuted; window.CG.onMuteChange((m) => { platformMuted = m; A.apply(); }); }
  };
  // Browsers only allow sound after the player has touched the page: call this from input handlers.
  A.unlock = function () {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { build(new AC()); } catch (e) { return; } A.ready = true; A.apply(); if (wantTrack) startTrack(wantTrack); setInterval(tick, 50); }
    wake();
  };
  // The sound engine sleeps until the first real touch ('suspended'), and on an iPhone it also
  // stops after a phone call or a switch of tabs ('interrupted'). Any touch wakes it again.
  function wake() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || document.hidden) return;
    try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* not allowed yet */ }
  }
  A.apply = function () {
    if (platformMuted === undefined) platformMuted = false;
    if (!ctx) return;
    const S = AX.S ? AX.S().settings : { sfx: true, music: true }, t = ctx.currentTime;
    master.gain.setTargetAtTime(platformMuted || adMuted ? 0 : 0.9, t, 0.02);
    sfxBus.gain.setTargetAtTime(S.sfx ? 1.0 : 0, t, 0.02);
    musicBus.gain.setTargetAtTime(S.music ? (ducked ? 0.4 : 1.0) : 0, t, 0.08);
    musicLP.frequency.setTargetAtTime(ducked ? 650 : 9000, t, 0.12);
  };
  A.duck = function (on) { ducked = on; A.apply(); };
  A.adMute = function (on) { adMuted = on; A.apply(); };
  A.suspend = function () { if (ctx && ctx.state === 'running') ctx.suspend(); };
  A.resume = wake;
  A.state = () => (ctx ? ctx.state : 'none');

  // ---------------------------------------------------------------- building blocks
  function env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(o) {
    const t = (o.t || ctx.currentTime) + (o.delay || 0), a = o.a || 0.006, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t); if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + a + o.dur);
    env(g, t, a, o.dur, o.vol); osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t); osc.stop(t + a + o.dur + 0.03);
    if (!o.bus) { voices++; osc.onended = () => { voices--; }; }
  }
  function noise(o) {
    const t = (o.t || ctx.currentTime) + (o.delay || 0), a = o.a || 0.004, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + a + o.dur); f.Q.value = o.q || 0.8;
    env(g, t, a, o.dur, o.vol); src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    src.start(t, Math.random() * 1.5); src.stop(t + a + o.dur + 0.04);
    if (!o.bus) { voices++; src.onended = () => { voices--; }; }
  }
  // true when the sound may play now: sound is running, it is not repeating too fast and there is room
  const ok = (name, gap, heavy) => { if (!ctx || ctx.state !== 'running') return false; if (voices > (heavy ? 40 : 26)) return false; const now = ctx.currentTime; if (now - (lastT[name] || -9) < gap) return false; lastT[name] = now; return true; };
  const rp = (k) => 1 + (Math.random() - 0.5) * k;
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const seq = (notes, gap, o) => notes.forEach((m, i) => tone(Object.assign({ f: N(m), delay: i * gap }, o)));

  // ---------------------------------------------------------------- effects
  let xpCombo = 0, xpLast = 0;
  const XP_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const S = {
    shoot() { if (ok('shoot', 0.075)) tone({ f: 480 * rp(0.25), f2: 940, dur: 0.07, vol: 0.085 }); },
    pop() { if (ok('pop', 0.05)) { const k = rp(0.5); tone({ f: 340 * k, f2: 120, dur: 0.08, vol: 0.13 }); noise({ f: 2400, f2: 600, dur: 0.05, vol: 0.07 }); } },
    elitePop() { if (ok('elite', 0.1, true)) { noise({ f: 1800, f2: 200, dur: 0.3, vol: 0.3 }); tone({ f: 200, f2: 60, dur: 0.3, vol: 0.3 }); seq([79, 84, 88], 0.06, { type: 'triangle', dur: 0.2, vol: 0.14 }); } },
    xp() {
      if (!ok('xp', 0.045)) return;
      const now = ctx.currentTime; xpCombo = now - xpLast < 0.4 ? Math.min(XP_SCALE.length - 1, xpCombo + 1) : 0; xpLast = now;
      tone({ type: 'triangle', f: N(76 + XP_SCALE[xpCombo]), dur: 0.07, vol: 0.085 });
    },
    coin() { if (ok('coin', 0.06)) { tone({ type: 'square', f: N(88), dur: 0.05, vol: 0.045 }); tone({ type: 'square', f: N(93), dur: 0.12, vol: 0.05, delay: 0.05 }); } },
    hurt() { if (ok('hurt', 0.1, true)) { tone({ type: 'sawtooth', f: 240, f2: 80, dur: 0.22, vol: 0.2 }); noise({ f: 900, f2: 200, dur: 0.16, vol: 0.2 }); } },
    heal() { if (ok('heal', 0.1)) seq([72, 79], 0.08, { dur: 0.16, vol: 0.13 }); },
    magnet() { if (ok('magnet', 0.2)) { tone({ f: 300, f2: 1400, dur: 0.4, vol: 0.14 }); tone({ type: 'triangle', f: 600, f2: 2800, dur: 0.4, vol: 0.05 }); } },
    bomb() { if (ok('bomb', 0.2, true)) { noise({ f: 2400, f2: 60, dur: 0.9, vol: 0.5 }); tone({ f: 130, f2: 30, dur: 0.8, vol: 0.5 }); } },
    boom() { if (ok('boom', 0.09)) { noise({ f: 1200 * rp(0.3), f2: 90, dur: 0.3, vol: 0.24 }); tone({ f: 120, f2: 42, dur: 0.24, vol: 0.24 }); } },
    zap() { if (ok('zap', 0.08)) { tone({ type: 'sawtooth', f: 1500 * rp(0.3), f2: 180, dur: 0.1, vol: 0.07 }); noise({ type: 'bandpass', f: 3400, f2: 900, q: 2, dur: 0.1, vol: 0.12 }); } },
    throw() { if (ok('throw', 0.07)) noise({ type: 'bandpass', f: 700, f2: 2600, q: 1.4, dur: 0.1, vol: 0.1 }); },
    swish() { if (ok('swish', 0.1)) noise({ type: 'bandpass', f: 500, f2: 3400, q: 1.8, dur: 0.26, vol: 0.14 }); },
    shell() { if (ok('shell', 0.2)) seq([84, 91], 0.05, { type: 'triangle', dur: 0.12, vol: 0.07 }); },
    clack() { if (ok('clack', 0.06)) tone({ type: 'triangle', f: 760 * rp(0.3), f2: 380, dur: 0.035, vol: 0.07 }); },
    drop() { if (ok('drop', 0.15)) tone({ f: 230, f2: 130, dur: 0.12, vol: 0.12 }); },
    whirl() { if (ok('whirl', 0.3)) noise({ type: 'bandpass', f: 320, f2: 700, q: 1.2, dur: 0.22, vol: 0.035 }); },
    lob() { if (ok('lob', 0.15)) tone({ f: 520, f2: 220, dur: 0.16, vol: 0.09 }); },
    splat() { if (ok('splat', 0.1)) noise({ f: 900, f2: 160, dur: 0.18, vol: 0.14 }); },
    sonar() { if (ok('sonar', 0.2)) { tone({ f: 980, f2: 780, dur: 0.5, vol: 0.1 }); tone({ f: 1470, f2: 1170, dur: 0.3, vol: 0.035 }); } },
    dash() { if (ok('dash', 0.1, true)) { noise({ type: 'bandpass', f: 380, f2: 2600, q: 1.1, dur: 0.2, vol: 0.2 }); tone({ f: 300, f2: 700, dur: 0.14, vol: 0.06 }); } },
    levelUp() { if (ok('level', 0.1, true)) seq([72, 76, 79, 84, 88], 0.065, { type: 'triangle', dur: 0.22, vol: 0.17 }); },
    pick() { if (ok('pick', 0.05, true)) seq([79, 86], 0.06, { type: 'triangle', dur: 0.14, vol: 0.15 }); },
    reroll() { if (ok('reroll', 0.05, true)) { noise({ type: 'bandpass', f: 900, f2: 2600, q: 2, dur: 0.16, vol: 0.14 }); tone({ type: 'triangle', f: N(74), dur: 0.1, vol: 0.1, delay: 0.08 }); } },
    chest() { if (ok('chest', 0.2, true)) seq([67, 72, 76], 0.08, { type: 'triangle', dur: 0.2, vol: 0.15 }); },
    chestOpen() { if (ok('chestOpen', 0.2, true)) { noise({ type: 'bandpass', f: 500, f2: 4000, q: 1, dur: 0.4, vol: 0.14 }); seq([72, 76, 79, 84, 88, 91], 0.07, { type: 'triangle', dur: 0.3, vol: 0.15 }); } },
    reveal() { if (ok('reveal', 0.05, true)) seq([84, 91], 0.05, { type: 'triangle', dur: 0.14, vol: 0.14 }); },
    evolve() { if (ok('evolve', 0.2, true)) { tone({ type: 'sawtooth', f: 110, f2: 880, dur: 0.5, vol: 0.09 }); seq([72, 76, 79, 84, 88, 91, 96], 0.06, { type: 'triangle', dur: 0.34, vol: 0.16 }); noise({ type: 'highpass', f: 3000, f2: 9000, dur: 0.6, vol: 0.05, delay: 0.3 }); } },
    bossWarn() { if (ok('bossWarn', 0.5, true)) { for (let i = 0; i < 3; i++) { tone({ type: 'square', f: 392, dur: 0.2, vol: 0.09, delay: i * 0.5 }); tone({ type: 'square', f: 311, dur: 0.2, vol: 0.09, delay: i * 0.5 + 0.25 }); } tone({ f: 70, f2: 45, dur: 1.6, vol: 0.3 }); } },
    bossShoot() { if (ok('bossShoot', 0.1)) tone({ type: 'sawtooth', f: 520 * rp(0.1), f2: 240, dur: 0.12, vol: 0.07 }); },
    bossDie() { if (ok('bossDie', 0.5, true)) { for (let i = 0; i < 6; i++) { noise({ f: 1600, f2: 80, dur: 0.4, vol: 0.34, delay: i * 0.16 }); tone({ f: 140, f2: 36, dur: 0.34, vol: 0.3, delay: i * 0.16 }); } seq([60, 64, 67, 72, 76, 79, 84], 0.09, { type: 'triangle', dur: 0.5, vol: 0.16, t: ctx.currentTime + 1.1 }); } },
    telegraph() { if (ok('tele', 0.12)) { tone({ type: 'square', f: 880, dur: 0.05, vol: 0.05 }); tone({ type: 'square', f: 880, dur: 0.05, vol: 0.05, delay: 0.1 }); } },
    charge() { if (ok('charge', 0.15, true)) noise({ type: 'bandpass', f: 240, f2: 1800, q: 0.9, dur: 0.4, vol: 0.2 }); },
    summon() { if (ok('summon', 0.2, true)) seq([76, 72, 69, 64], 0.06, { type: 'square', dur: 0.12, vol: 0.06 }); },
    slam() { if (ok('slam', 0.08)) { tone({ f: 150, f2: 40, dur: 0.24, vol: 0.34 }); noise({ f: 700, f2: 100, dur: 0.2, vol: 0.2 }); } },
    revive() { if (ok('revive', 0.3, true)) [72, 76, 79, 84, 88].forEach((m, i) => tone({ f: N(m), dur: 0.9, vol: 0.1, delay: i * 0.05, a: 0.03 })); },
    death() { if (ok('death', 0.3, true)) { seq([76, 72, 69, 64, 57], 0.17, { type: 'triangle', dur: 0.36, vol: 0.18 }); tone({ f: 200, f2: 50, dur: 1.1, vol: 0.14 }); } },
    victory() { if (ok('victory', 0.5, true)) { seq([72, 72, 72, 76, 79, 84], 0.13, { type: 'triangle', dur: 0.3, vol: 0.18 }); [72, 76, 79, 84].forEach((m) => tone({ type: 'triangle', f: N(m), dur: 1.2, vol: 0.1, delay: 0.82, a: 0.02 })); } },
    banner() { if (ok('banner', 0.2)) noise({ type: 'bandpass', f: 600, f2: 2400, q: 1.6, dur: 0.2, vol: 0.05 }); },
    click() { if (ok('click', 0.03, true)) tone({ type: 'triangle', f: 660, f2: 880, dur: 0.045, vol: 0.12 }); },
    buy() { if (ok('buy', 0.05, true)) { seq([84, 88, 91, 96], 0.05, { type: 'square', dur: 0.1, vol: 0.05 }); noise({ type: 'highpass', f: 5000, dur: 0.2, vol: 0.04 }); } },
    deny() { if (ok('deny', 0.1, true)) { tone({ type: 'square', f: 160, dur: 0.1, vol: 0.07 }); tone({ type: 'square', f: 120, dur: 0.14, vol: 0.07, delay: 0.1 }); } },
    claim() { if (ok('claim', 0.05, true)) seq([84, 88, 91, 96, 100], 0.045, { type: 'square', dur: 0.1, vol: 0.05 }); },
    count() { if (ok('count', 0.2, true)) for (let i = 0; i < 9; i++) tone({ type: 'square', f: N(76 + i * 2), dur: 0.05, vol: 0.035, delay: i * 0.07 }); },
  };
  AX.sfx = new Proxy(S, { get: (t, k) => t[k] || noop });

  // ---------------------------------------------------------------- music
  // Tunes are written as scale steps (1 = key note, 8 = one octave up, 0 or '-' = hold, '.' = rest), eight notes per bar.
  const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10];
  const P = (s) => s.split('|').map((bar) => bar.trim().split(/\s+/).map((x) => (x === '-' ? '-' : x === '.' ? null : +x)));
  const TRACKS = {
    menu: { vol: 2.4, bpm: 86, key: 60, scale: MAJ, prog: [1, 6, 4, 5], arp: [1, 3, 5, 8, 5, 3, 5, 3], bass: [0], drums: 0,
      form: ['pa', 'pa', 'pam1', 'pam2'], mel: [P('3 - 5 - 8 - 5 - | 3 - 5 - 6 - 5 - | 4 - 6 - 8 - 6 - | 5 - 7 - 9 - 7 -'), P('8 - - 7 5 - 3 - | 6 - - 5 3 - 1 - | 4 - - 6 8 - 6 - | 7 - 5 - 2 - 5 -')] },
    reef: { bpm: 112, key: 60, scale: MAJ, prog: [1, 5, 6, 4], arp: [1, 5, 3, 5, 8, 5, 3, 5], bass: [0, 6, 8, 11, 14], drums: 1,
      form: ['pab', 'pabd', 'pabdm1', 'pabdm2', 'pbdm1', 'pabd', 'pabdm2', 'pabdm1'],
      mel: [P('3 - 5 - 3 2 1 - | 2 - 5 - 2 1 0 - | 1 - 3 - 6 5 3 - | 4 - 3 - 2 - 1 -'), P('5 - 3 5 6 - 5 - | 5 - 2 5 7 - 5 - | 6 - 5 3 8 - 6 - | 6 5 4 - 3 2 1 -')] },
    kelp: { bpm: 104, key: 57, scale: MIN, prog: [1, 6, 3, 7], arp: [1, 3, 5, 3, 8, 5, 3, 5], bass: [0, 3, 8, 11], drums: 1,
      form: ['pab', 'pabd', 'pabdm1', 'pabdm2', 'pabd', 'pbdm1', 'pabdm2', 'pabd'],
      mel: [P('1 - 3 - 5 - 3 - | 6 - 5 - 3 - 4 - | 3 - 5 - 7 - 5 - | 5 - 4 - 2 - 0 -'), P('5 - - 3 1 - 3 - | 4 - - 3 1 - -1 - | 5 - - 3 5 - 7 - | 9 - 7 - 5 - 4 -')] },
    wreck: { bpm: 98, key: 62, scale: MIN, prog: [1, 6, 3, 7], arp: [1, 5, 8, 5, 3, 5, 8, 10], bass: [0, 8, 10], drums: 1,
      form: ['pa', 'pab', 'pabdm1', 'pabdm2', 'pabd', 'pabdm1', 'pbdm2', 'pab'],
      mel: [P('5 - - - 4 - 3 - | 1 - - - 3 - 1 - | 3 - - - 5 - 7 - | 5 - - 4 2 - - -'), P('8 - 7 - 5 - - - | 6 - 5 - 3 - - - | 5 - 7 - 10 - 8 - | 7 - 5 - 4 - 2 -')] },
    abyss: { bpm: 92, key: 52, scale: MIN, prog: [1, 6, 7, 5], arp: [1, 5, 8, 9, 10, 9, 8, 5], bass: [0, 6, 8, 14], drums: 1,
      form: ['pa', 'pab', 'pabd', 'pabdm1', 'pabdm2', 'pabd', 'pabdm1', 'pab'],
      mel: [P('8 - - - 7 - 5 - | 6 - - - 8 - 6 - | 7 - - - 9 - 7 - | 5 - - - 4 - 2 -'), P('5 - 8 - 10 - - - | 6 - 8 - 10 - - - | 7 - 9 - 11 - 9 - | 9 - 7 - 5 - - -')] },
    boss: { bpm: 138, key: 57, scale: MIN, prog: [1, 1, 6, 7], arp: [1, 8, 5, 8, 3, 8, 5, 8], bass: [0, 2, 4, 6, 8, 10, 12, 14], drums: 2,
      form: ['abd', 'pabd', 'pabdm1', 'pabdm2'],
      mel: [P('5 - 5 - 8 - 7 - | 5 - 5 - 3 - 4 - | 6 - 6 - 8 - 6 - | 7 - 7 - 9 - 7 -'), P('8 - 7 5 8 - 7 5 | 8 - 7 5 3 - 5 - | 6 - 8 6 10 - 8 6 | 7 - 9 7 11 - 9 -')] },
  };
  const deg = (tr, d, oct) => { const i = d - 1, o = Math.floor(i / 7), k = ((i % 7) + 7) % 7; return tr.key + tr.scale[k] + 12 * (o + (oct || 0)); };
  function musicTone(type, m, t, a, d, vol, dest, detune) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = N(m); if (detune) osc.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    osc.connect(g); g.connect(dest); osc.start(t); osc.stop(t + a + d + 0.05);
  }
  // Schedule everything that sounds on one sixteenth note.
  function step(tr, n, t) {
    const spb = 60 / tr.bpm / 4, bar = Math.floor(n / 16), s = n % 16, root = tr.prog[bar % tr.prog.length], form = tr.form[Math.floor(bar / 4) % tr.form.length];
    const chord = (k, oct) => deg(tr, root + [0, 2, 4, 7, 9][k % 5] + 7 * Math.floor(k / 5), oct);
    if (form.includes('p') && s === 0) for (let k = 0; k < 3; k++) { musicTone('triangle', chord(k, 0), t, 0.5, spb * 16, 0.032, trackGain, -6); musicTone('sine', chord(k, 0), t, 0.5, spb * 16, 0.032, trackGain, 6); }
    if (form.includes('b') && tr.bass.includes(s)) { musicTone('triangle', deg(tr, root, -2), t, 0.012, spb * 3.2, 0.17, trackGain); musicTone('sine', deg(tr, root, -2), t, 0.012, spb * 3.2, 0.12, trackGain); }
    if (form.includes('a') && s % 2 === 0) { const k = tr.arp[(s / 2) % tr.arp.length]; musicTone('triangle', deg(tr, root + k - 1, 1), t, 0.006, spb * 1.7, 0.05, delayIn); musicTone('triangle', deg(tr, root + k - 1, 1), t, 0.006, spb * 1.7, 0.035, trackGain); }
    const mi = form.indexOf('m');
    if (mi >= 0 && s % 2 === 0) {
      const line = tr.mel[+form[mi + 1] - 1][bar % 4], v = line[s / 2];
      if (typeof v === 'number') { let len = 1; while (s / 2 + len < 8 && line[s / 2 + len] === '-') len++; const m = deg(tr, v, 1); musicTone('sine', m, t, 0.02, spb * 2 * len + 0.12, 0.075, delayIn); musicTone('triangle', m, t, 0.02, spb * 2 * len + 0.1, 0.04, trackGain); }
    }
    if (form.includes('d') && tr.drums) {
      const four = tr.drums === 2;
      if (s % 8 === 0 || (four && s % 4 === 0) || (!four && s === 10)) { const osc = ctx.createOscillator(), g = ctx.createGain(); osc.frequency.setValueAtTime(140, t); osc.frequency.exponentialRampToValueAtTime(44, t + 0.12); g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); osc.connect(g); g.connect(trackGain); osc.start(t); osc.stop(t + 0.2); }
      if (s % 4 === 2 || (four && s % 2 === 1)) noise({ t, type: 'highpass', f: 7000, dur: 0.03, vol: four && s % 2 === 1 ? 0.025 : 0.05, bus: trackGain });
      if (s % 8 === 4) noise({ t, type: 'bandpass', f: 1700, q: 0.9, dur: 0.09, vol: 0.1, bus: trackGain });
    }
  }
  let cur = null, wantTrack = null;
  function startTrack(name) {
    const tr = TRACKS[name];
    if (!tr) { cur = null; return; }
    cur = { name, tr, n: 0, next: ctx.currentTime + 0.08 };
    A._delay.delayTime.setValueAtTime((60 / tr.bpm / 4) * 3, ctx.currentTime);
    trackGain.gain.cancelScheduledValues(ctx.currentTime); trackGain.gain.setValueAtTime(0.0001, ctx.currentTime); trackGain.gain.exponentialRampToValueAtTime(tr.vol || 1, ctx.currentTime + 0.5);
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    if (wantTrack !== (cur ? cur.name : null) && !tick.fading) {
      tick.fading = true; trackGain.gain.cancelScheduledValues(ctx.currentTime); trackGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
      const was = cur; cur = null;
      setTimeout(() => { tick.fading = false; if (wantTrack) startTrack(wantTrack); else if (was) cur = null; }, 420);
      return;
    }
    if (!cur) return;
    const spb = 60 / cur.tr.bpm / 4;
    if (cur.next < ctx.currentTime - 0.3) cur.next = ctx.currentTime + 0.05; // after a pause: do not rush to catch up
    while (cur.next < ctx.currentTime + 0.22) { step(cur.tr, cur.n, cur.next); cur.next += spb; cur.n++; }
  }
  // name: menu | reef | kelp | wreck | abyss | boss | null (silence)
  A.music = function (name) { wantTrack = name || null; };
  A.track = () => wantTrack;
  A._int = { build, step, TRACKS, S, setVoices: (n) => { voices = n; } };
})();
