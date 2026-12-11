// Core: save data, sound and small helpers shared by the game and the menus.
(function () {
  const LV = (window.LV = {});
  const KEY = 'lucky-vault-v2';

  // ---------------------------------------------------------------- save
  const fresh = () => ({ v: 2, unlocked: 1, stars: {}, coins: 0, gems: 0, skin: 'steel', owned: ['steel'], sound: true, best: {}, plays: 0 });
  let S = fresh();
  LV.load = function () {
    const d = CG.load(KEY, null);
    if (d && d.v === 2) S = Object.assign(fresh(), d);
    return S;
  };
  LV.save = () => CG.save(KEY, S);
  LV.state = () => S;
  LV.starsTotal = () => Object.values(S.stars).reduce((a, b) => a + b, 0);

  // ---------------------------------------------------------------- helpers
  LV.$ = (s) => document.querySelector(s);
  LV.el = function (tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const k in props) {
      const v = props[k];
      if (v == null) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => c != null && e.append(c));
    return e;
  };
  LV.fmt = (n) => Math.floor(n).toLocaleString('en-US');

  // Dial styles. Cosmetic only, bought with coins earned by playing.
  LV.skins = [
    { id: 'steel', name: 'Steel', price: 0, ring: ['#5d6680', '#dfe4f2', '#8c94ab', '#3b4256'], door: ['#c9cfdd', '#7d869c', '#4a5166'], pick: '#2fd8ff', glow: '#2fd8ff' },
    { id: 'gold', name: 'Gold', price: 400, ring: ['#8a5a10', '#fff0b0', '#d9a131', '#6b420a'], door: ['#ffe8a3', '#d7a53b', '#8a5a10'], pick: '#ffffff', glow: '#fff0b0' },
    { id: 'neon', name: 'Neon', price: 800, ring: ['#2a1a5a', '#c7a8ff', '#7a4dff', '#1a1040'], door: ['#3a2a7a', '#231a52', '#120c30'], pick: '#ff4dd8', glow: '#ff4dd8' },
    { id: 'emerald', name: 'Emerald', price: 1400, ring: ['#0b4a32', '#b4ffd9', '#1fae6e', '#06301f'], door: ['#8cf0c0', '#2b9a68', '#0b4a32'], pick: '#fff27a', glow: '#fff27a' },
    { id: 'ruby', name: 'Ruby', price: 2200, ring: ['#5a0f1e', '#ffc1cb', '#d8344f', '#3a0812'], door: ['#ff9aaa', '#b52a42', '#5a0f1e'], pick: '#ffe27a', glow: '#ffe27a' },
    { id: 'obsidian', name: 'Obsidian', price: 3200, ring: ['#0a0c12', '#6b7390', '#23283a', '#050609'], door: ['#3a4058', '#1a1e2c', '#090b12'], pick: '#1fe07f', glow: '#1fe07f' },
  ];
  LV.skin = () => LV.skins.find((s) => s.id === S.skin) || LV.skins[0];

  // ---------------------------------------------------------------- sound
  // Small synth with WebAudio, no sound files needed.
  const A = (LV.audio = { ctx: null, master: null, platformMuted: false, paused: false });
  function ac() {
    if (!A.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      A.ctx = new C(); A.master = A.ctx.createGain(); A.master.connect(A.ctx.destination); A.apply();
    }
    if (A.ctx.state === 'suspended') A.ctx.resume();
    return A.ctx;
  }
  A.on = () => S.sound && !A.platformMuted && !A.paused;
  A.apply = () => { if (A.master) A.master.gain.value = A.on() ? 0.5 : 0; };
  A.unlock = () => ac();
  function tone(freq, dur, o = {}) {
    if (!A.on()) return; const c = ac(); if (!c) return;
    const t0 = c.currentTime + (o.delay || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t0 + (o.attack || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(A.master); osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function noise(dur, o = {}) {
    if (!A.on()) return; const c = ac(); if (!c) return;
    const t0 = c.currentTime + (o.delay || 0), len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, o.decay || 2);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.value = o.freq || 1200;
    const g = c.createGain(); g.gain.value = o.vol ?? 0.3;
    src.connect(f); f.connect(g); g.connect(A.master); src.start(t0);
  }
  LV.sfx = {
    click: () => tone(660, 0.05, { type: 'triangle', vol: 0.1 }),
    crack: (step = 0) => { const f = 440 * Math.pow(1.059, Math.min(step, 20)); noise(0.05, { filter: 'highpass', freq: 2500, vol: 0.35, decay: 5 }); tone(f, 0.14, { type: 'triangle', vol: 0.2 }); tone(f * 2, 0.1, { type: 'sine', vol: 0.08, delay: 0.02 }); },
    perfect: (step = 0) => { const f = 660 * Math.pow(1.059, Math.min(step, 20)); tone(f, 0.12, { type: 'sine', vol: 0.18, delay: 0.04 }); tone(f * 1.5, 0.2, { type: 'sine', vol: 0.14, delay: 0.09 }); },
    gem: () => { tone(1320, 0.12, { vol: 0.16 }); tone(1760, 0.2, { vol: 0.12, delay: 0.06 }); tone(2640, 0.25, { vol: 0.06, delay: 0.12 }); },
    miss: () => { tone(160, 0.22, { type: 'square', vol: 0.12 }); noise(0.18, { freq: 500, vol: 0.4, decay: 2 }); },
    alarm: () => { for (let i = 0; i < 3; i++) tone(880, 0.22, { type: 'sawtooth', vol: 0.1, delay: i * 0.3, to: 600 }); },
    open: () => { noise(0.6, { freq: 300, vol: 0.5, decay: 1.2 }); tone(90, 0.6, { type: 'sawtooth', vol: 0.12, to: 50 }); [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.16, delay: 0.35 + i * 0.07 })); },
    coin: (i = 0) => { tone(1800 + (i % 5) * 120, 0.06, { type: 'square', vol: 0.035 }); },
    star: (i = 0) => tone(784 * Math.pow(1.26, i), 0.3, { type: 'triangle', vol: 0.18 }),
    tick: () => tone(1200, 0.03, { type: 'square', vol: 0.04 }),
    buy: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.15, delay: i * 0.05 })); },
  };
})();
