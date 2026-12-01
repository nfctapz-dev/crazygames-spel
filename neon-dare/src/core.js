// Neon Dare core: theme, neon textures, text/buttons, effects, audio, save data
// and the multiplier math shared by the hub and every minigame.
(function () {
  const ND = (window.ND = {});
  ND.W = 1280; ND.H = 720;
  ND.ADS_ENABLED = false; // set to true for the Full Launch build (ads are off in Basic Launch)
  ND.C = {
    bg: 0x07051a, deep: 0x0d0a2b, grid: 0x2a1a6e,
    cyan: 0x2ee9ff, pink: 0xff3ea5, yellow: 0xffd23f, green: 0x3cff8f,
    purple: 0xb05cff, orange: 0xff8a3d, red: 0xff4d5e, white: 0xf4f1ff, dim: 0x8b84c9,
  };
  ND.hex = (n) => '#' + n.toString(16).padStart(6, '0');
  ND.FONT = 'Orbitron, Arial, sans-serif';
  ND.BODY = 'Rajdhani, Arial, sans-serif';
  ND.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  ND.rand = (a, b) => a + Math.random() * (b - a);
  ND.randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  ND.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  ND.dt = (ms) => Math.min(ms, 50) / 1000;
  ND.fmt = (n) => {
    n = Math.floor(n);
    if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
    return n.toLocaleString('en-US');
  };
  ND.fmtMult = (m) => 'x' + (m >= 10 ? m.toFixed(1) : m.toFixed(2));

  // ---------------------------------------------------------------- textures
  // Neon shapes are drawn once into canvas textures with a soft glow (works in
  // WebGL and Canvas renderers), then used as Images and particles.
  function neonTexture(scene, key, w, h, draw) {
    if (scene.textures.exists(key)) return key;
    const tex = scene.textures.createCanvas(key, Math.ceil(w), Math.ceil(h));
    const ctx = tex.getContext();
    draw(ctx, w, h);
    tex.refresh();
    return key;
  }
  function pathShape(ctx, type, cx, cy, r) {
    ctx.beginPath();
    const poly = (n, rot = -Math.PI / 2, rr = r) => {
      for (let i = 0; i < n; i++) {
        const a = rot + (i / n) * Math.PI * 2;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    };
    if (type === 'circle' || type === 'ring') ctx.arc(cx, cy, r, 0, Math.PI * 2);
    else if (type === 'square') ctx.rect(cx - r, cy - r, r * 2, r * 2);
    else if (type === 'tri') poly(3);
    else if (type === 'diamond') poly(4);
    else if (type === 'hex') poly(6, 0);
    else if (type === 'star') {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? r * 0.45 : r;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    } else if (type === 'shard') { // irregular rock
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, rr = r * (0.7 + ((i * 37) % 10) / 33);
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    }
  }
  // ND.tex(scene, 'hex', 0x2ee9ff, 24) -> texture key of a glowing hexagon of radius 24
  ND.tex = function (scene, type, color, r, opts = {}) {
    const lw = opts.lw || Math.max(2, r * 0.14);
    const fillA = opts.fill ?? (type === 'ring' ? 0 : 0.22);
    const key = `nd-${type}-${color}-${r}-${lw}-${fillA}`;
    const pad = r * 0.9 + 8;
    return neonTexture(scene, key, (r + pad) * 2, (r + pad) * 2, (ctx, w, h) => {
      const col = ND.hex(color);
      ctx.lineJoin = 'round';
      pathShape(ctx, type, w / 2, h / 2, r);
      ctx.shadowColor = col; ctx.shadowBlur = r * 0.9;
      if (fillA) { ctx.globalAlpha = fillA; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, lw * 0.35); ctx.stroke();
    });
  };
  ND.img = (scene, x, y, type, color, r, opts) => scene.add.image(x, y, ND.tex(scene, type, color, r, opts));
  // Rounded neon panel / button background
  ND.panelTex = function (scene, w, h, color, opts = {}) {
    const rad = opts.radius ?? 14, fillA = opts.fill ?? 0.16, lw = opts.lw ?? 3;
    const key = `nd-panel-${w}-${h}-${color}-${rad}-${fillA}-${lw}`, pad = 18;
    return neonTexture(scene, key, w + pad * 2, h + pad * 2, (ctx) => {
      const col = ND.hex(color);
      ctx.beginPath(); ctx.roundRect(pad, pad, w, h, rad);
      ctx.shadowColor = col; ctx.shadowBlur = 16;
      ctx.fillStyle = opts.solid ? ND.hex(opts.solid) : col; ctx.globalAlpha = opts.solid ? 0.92 : fillA; ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
    });
  };
  ND.baseTextures = function (scene) {
    neonTexture(scene, 'nd-dot', 32, 32, (ctx) => {
      const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
    });
    neonTexture(scene, 'nd-spark', 24, 6, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 24, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
      ctx.fillStyle = g; ctx.fillRect(0, 1, 24, 4);
    });
    neonTexture(scene, 'nd-coin', 44, 44, (ctx) => {
      ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(22, 22, 13, 0, Math.PI * 2); ctx.fillStyle = '#ffd23f'; ctx.fill();
      ctx.shadowBlur = 0; ctx.lineWidth = 2.5; ctx.strokeStyle = '#a86b00'; ctx.beginPath(); ctx.arc(22, 22, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#a86b00'; ctx.font = 'bold 12px Orbitron, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', 22, 23);
    });
    neonTexture(scene, 'nd-vignette', 256, 256, (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 60, 128, 128, 182);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.75)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
    });
  };

  // ------------------------------------------------------------- text & UI
  ND.text = function (scene, x, y, str, size = 32, color = ND.C.white, opts = {}) {
    const blur = opts.blur ?? Math.max(6, size * 0.45), pad = opts.glow === false ? 0 : Math.ceil(blur);
    const t = scene.add.text(x, y, str, {
      fontFamily: opts.body ? ND.BODY : ND.FONT, fontSize: size + 'px', fontStyle: opts.weight || (opts.body ? '700' : '900'),
      color: ND.hex(opts.textColor ?? 0xffffff), align: opts.align || 'center', wordWrap: opts.wrap ? { width: opts.wrap } : undefined,
      lineSpacing: opts.lineSpacing || 0,
      padding: { x: pad, y: pad }, // room for the glow, or it gets clipped into a box
    }).setOrigin(opts.ox ?? 0.5, opts.oy ?? 0.5);
    if (pad) { const ox = opts.ox ?? 0.5, oy = opts.oy ?? 0.5; t.x += (ox - 0.5) * 2 * pad * (ox === 0.5 ? 0 : 1); t.y += (oy - 0.5) * 2 * pad * (oy === 0.5 ? 0 : 1); }
    if (opts.glow !== false) t.setShadow(0, 0, ND.hex(color), blur, true, true);
    if (opts.tint !== false && opts.textColor === undefined) t.setColor(ND.hex(ND.lighten(color, 0.55)));
    return t;
  };
  ND.lighten = (c, f) => {
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    return (Math.round(r + (255 - r) * f) << 16) | (Math.round(g + (255 - g) * f) << 8) | Math.round(b + (255 - b) * f);
  };
  // Neon button. Returns a container with .setEnabled(bool) and .setLabel(str).
  ND.button = function (scene, x, y, w, h, label, color, onClick, opts = {}) {
    const c = scene.add.container(x, y);
    const bg = scene.add.image(0, 0, ND.panelTex(scene, w, h, color, { fill: opts.fill ?? 0.18, radius: opts.radius ?? 12 }));
    const t = ND.text(scene, 0, opts.sub ? -10 : 1, label, opts.size || 26, color);
    c.add([bg, t]);
    if (opts.sub) { c.sub = ND.text(scene, 0, 16, opts.sub, 18, color, { body: true, glow: false }); c.add(c.sub); }
    c.label = t; c.bg = bg; c.enabled = true;
    const hit = scene.add.rectangle(0, 0, w, h, 0x000000, 0.001).setInteractive({ useHandCursor: true });
    c.add(hit); c.hit = hit;
    hit.on('pointerover', () => { if (c.enabled) { scene.tweens.add({ targets: c, scale: 1.05, duration: 90 }); ND.sfx('hover'); } });
    hit.on('pointerout', () => scene.tweens.add({ targets: c, scale: 1, duration: 90 }));
    hit.on('pointerdown', () => { if (c.enabled) c.setScale(0.96); });
    hit.on('pointerup', () => {
      if (!c.enabled) { ND.sfx('deny'); return; }
      scene.tweens.add({ targets: c, scale: 1, duration: 80 });
      ND.sfx('click'); onClick();
    });
    c.setEnabled = (on) => { c.enabled = on; c.setAlpha(on ? 1 : 0.38); return c; };
    c.setLabel = (s) => { t.setText(s); return c; };
    return c;
  };

  // -------------------------------------------------------------- effects
  ND.burst = function (scene, x, y, color, n = 16, speed = 280, opts = {}) {
    const e = scene.add.particles(x, y, 'nd-dot', {
      speed: { min: speed * 0.3, max: speed }, angle: opts.angle || { min: 0, max: 360 },
      lifespan: { min: 250, max: opts.life || 650 }, scale: { start: opts.scale || 0.6, end: 0 },
      alpha: { start: 1, end: 0 }, tint: [color, ND.lighten(color, 0.5)], blendMode: 'ADD', emitting: false,
      gravityY: opts.gravity || 0,
    });
    e.setDepth(opts.depth ?? 50);
    e.explode(n);
    scene.time.delayedCall((opts.life || 650) + 100, () => e.destroy());
    return e;
  };
  ND.trail = function (scene, follow, color, opts = {}) { // continuous glowing trail behind an object
    const e = scene.add.particles(0, 0, 'nd-dot', {
      follow, lifespan: opts.life || 350, scale: { start: opts.scale || 0.55, end: 0 }, alpha: { start: 0.8, end: 0 },
      tint: color, blendMode: 'ADD', frequency: opts.freq || 16, quantity: 1, speed: 0,
    });
    e.setDepth(opts.depth ?? 5);
    return e;
  };
  ND.shake = (scene, ms = 120, k = 0.008) => { if (!ND.save.data.reduceShake) scene.cameras.main.shake(ms, k); };
  ND.flash = (scene, color = 0xffffff, ms = 120, a = 0.35) => {
    const r = scene.add.rectangle(ND.W / 2, ND.H / 2, ND.W, ND.H, color, a).setScrollFactor(0).setDepth(900).setBlendMode('ADD');
    scene.tweens.add({ targets: r, alpha: 0, duration: ms, onComplete: () => r.destroy() });
  };
  ND.popText = function (scene, x, y, str, color = ND.C.yellow, size = 30) {
    const t = ND.text(scene, x, y, str, size, color).setDepth(60);
    t.setScale(0.4);
    scene.tweens.add({ targets: t, scale: 1, duration: 160, ease: 'Back.out' });
    scene.tweens.add({ targets: t, y: y - 60, alpha: 0, delay: 450, duration: 500, onComplete: () => t.destroy() });
    return t;
  };
  ND.fadeTo = function (scene, key, data) {
    if (scene._leaving) return; scene._leaving = true;
    scene.cameras.main.fadeOut(220, 7, 5, 26);
    scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start(key, data));
  };

  // Animated synthwave background: stars + perspective grid + horizon glow.
  ND.Background = class {
    constructor(scene, opts = {}) {
      this.scene = scene; this.color = opts.color ?? ND.C.purple; this.speed = opts.speed ?? 60; this.offset = 0;
      scene.cameras.main.setBackgroundColor(ND.hex(ND.C.bg));
      this.stars = [];
      for (let i = 0; i < (opts.stars ?? 70); i++) {
        const s = scene.add.image(ND.rand(0, ND.W), ND.rand(0, ND.H), 'nd-dot').setScale(ND.rand(0.05, 0.18)).setAlpha(ND.rand(0.3, 0.9)).setDepth(-20).setScrollFactor(0);
        s.tw = ND.rand(0.5, 2); this.stars.push(s);
      }
      this.grid = opts.grid === false ? null : scene.add.graphics().setDepth(-15).setScrollFactor(0);
      this.horizon = opts.horizon ?? ND.H * 0.62;
      if (this.grid) {
        const glow = scene.add.image(ND.W / 2, this.horizon, 'nd-dot').setScale(70, 5).setTint(this.color).setAlpha(0.35).setDepth(-16).setBlendMode('ADD').setScrollFactor(0);
        this.glow = glow;
      }
      scene.add.image(ND.W / 2, ND.H / 2, 'nd-vignette').setDisplaySize(ND.W, ND.H).setDepth(800).setScrollFactor(0);
    }
    update(dt) {
      const t = this.scene.time.now / 1000;
      this.stars.forEach((s, i) => { s.alpha = 0.35 + 0.35 * Math.sin(t * s.tw + i); });
      if (!this.grid) return;
      const g = this.grid, hz = this.horizon, cx = ND.W / 2;
      this.offset = (this.offset + this.speed * dt) % 60;
      g.clear();
      g.lineStyle(2, this.color, 0.35);
      for (let i = -16; i <= 16; i++) g.lineBetween(cx + i * 30, hz, cx + i * 260, ND.H + 40);
      for (let k = 0; k < 14; k++) {
        const z = (k * 60 + this.offset) / (14 * 60); // 0..1
        const y = hz + Math.pow(z, 2.2) * (ND.H - hz + 40);
        g.lineStyle(2, this.color, 0.12 + z * 0.4);
        g.lineBetween(0, y, ND.W, y);
      }
    }
  };

  // ---------------------------------------------------------------- audio
  // Sound effects are synthesized once with jsfxr (deterministic presets),
  // music is a small procedural synthwave sequencer. Both obey mute settings.
  const A = { ctx: null, master: null, sfxGain: null, musicGain: null, buffers: {}, platformMuted: false };
  ND.audio = A;
  function seeded(seed, fn) {
    const r0 = Math.random; let s = seed >>> 0;
    Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    try { return fn(); } finally { Math.random = r0; }
  }
  const SFX = {
    click: ['blipSelect', 11, { p_base_freq: 0.55 }], hover: ['blipSelect', 3, { sound_vol: 0.08, p_base_freq: 0.75, p_env_decay: 0.05 }],
    deny: ['hitHurt', 5, { sound_vol: 0.15 }], coin: ['pickupCoin', 7], coinBig: ['pickupCoin', 21, { p_env_decay: 0.45 }],
    boom: ['explosion', 4], boomBig: ['explosion', 13, { p_env_decay: 0.7 }], hit: ['hitHurt', 9], shoot: ['laserShoot', 2, { sound_vol: 0.12 }],
    jump: ['jump', 8], power: ['powerUp', 3], powerBig: ['powerUp', 17], blip: ['blipSelect', 19], drop: ['hitHurt', 33, { sound_vol: 0.2 }],
    tick: ['blipSelect', 41, { sound_vol: 0.1, p_env_decay: 0.04 }], swing: ['jump', 29, { sound_vol: 0.12 }], perfect: ['powerUp', 52],
  };
  ND.initAudio = function () {
    if (A.ctx) return;
    try {
      A.ctx = new (window.AudioContext || window.webkitAudioContext)();
      A.master = A.ctx.createGain(); A.master.connect(A.ctx.destination);
      A.sfxGain = A.ctx.createGain(); A.sfxGain.connect(A.master);
      A.musicGain = A.ctx.createGain(); A.musicGain.gain.value = 0.32; A.musicGain.connect(A.master);
      const sfxr = window.jsfxr && window.jsfxr.sfxr;
      if (sfxr) for (const [name, [algo, seed, over]] of Object.entries(SFX)) {
        const def = seeded(seed * 7919, () => sfxr.generate(algo, { sound_vol: 0.22, sample_rate: 44100, sample_size: 8 }));
        Object.assign(def, over || {});
        const src = sfxr.toWebAudio(def, A.ctx);
        if (src) A.buffers[name] = src.buffer;
      }
      ND.applyVolume();
    } catch (e) { console.warn('audio init failed', e); A.ctx = null; }
  };
  ND.applyVolume = function () {
    if (!A.ctx) return;
    const d = ND.save.data, off = A.platformMuted;
    A.sfxGain.gain.value = off || !d.sound ? 0 : 1;
    A.musicGain.gain.value = off || !d.music ? 0 : 0.32;
  };
  let lastPlay = {};
  ND.sfx = function (name, rate = 1, vol = 1) {
    if (!A.ctx || !A.buffers[name]) return;
    const now = A.ctx.currentTime;
    if (lastPlay[name] && now - lastPlay[name] < 0.03) return; // avoid stacking the same sound
    lastPlay[name] = now;
    const s = A.ctx.createBufferSource(); s.buffer = A.buffers[name]; s.playbackRate.value = rate;
    const g = A.ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(A.sfxGain); s.start();
  };
  ND.resumeAudio = () => { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); };
  ['pointerdown', 'touchend', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { ND.initAudio(); ND.resumeAudio(); ND.music.ensure(); }, { passive: true }));

  // Procedural synthwave: Am - F - C - G, bass + arpeggio + drums.
  ND.music = {
    playing: false, step: 0, next: 0, tempo: 112, intensity: 0,
    ensure() { if (!this.playing && A.ctx) this.start(); },
    start() {
      if (!A.ctx) return; this.playing = true; this.next = A.ctx.currentTime + 0.1;
      if (!this.timer) this.timer = setInterval(() => this.schedule(), 50);
    },
    setIntensity(v) { this.intensity = v; },
    schedule() {
      const c = A.ctx; if (!c || !this.playing) return;
      const sixteenth = 60 / this.tempo / 4;
      const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
      while (this.next < c.currentTime + 0.2) {
        const s = this.step % 64, bar = Math.floor(s / 16), ch = chords[bar], t = this.next;
        if (s % 4 === 0 || (this.intensity > 0 && s % 16 === 10)) this.note(ch[0] - 24, t, sixteenth * 3.5, 'sawtooth', 0.22, 600);
        if (s % 2 === 0 || this.intensity > 0) this.note(ch[(s / 2) % 3 | 0] + 12 + (s % 8 === 6 ? 12 : 0), t, sixteenth * 0.9, 'square', 0.05, 2400);
        if (s % 16 === 0) ch.forEach((n) => this.note(n, t, sixteenth * 15, 'triangle', 0.045, 1500));
        if (s % 4 === 0) this.kick(t);
        if (s % 8 === 4) this.noise(t, 0.12, 0.16, 1800);
        if (s % 2 === 1 || this.intensity > 0) this.noise(t, 0.03, 0.04, 7000);
        this.step++; this.next += sixteenth;
      }
    },
    note(midi, t, dur, type, vol, cutoff) {
      const c = A.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = type; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
      f.type = 'lowpass'; f.frequency.value = cutoff;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(A.musicGain); o.start(t); o.stop(t + dur + 0.05);
    },
    kick(t) {
      const c = A.ctx, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g); g.connect(A.musicGain); o.start(t); o.stop(t + 0.25);
    },
    noise(t, dur, vol, hp) {
      const c = A.ctx;
      if (!this.nbuf) { this.nbuf = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate); const d = this.nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.nbuf; f.type = 'highpass'; f.frequency.value = hp;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(A.musicGain); s.start(t); s.stop(t + dur + 0.02);
    },
  };

  // ------------------------------------------------------------ save data
  const SAVE_KEY = 'neondare.v1';
  ND.START_COINS = 250;
  ND.save = {
    data: null,
    load() {
      const d = CG.load(SAVE_KEY, null) || {};
      this.data = Object.assign({
        coins: ND.START_COINS, unlocked: {}, best: {}, bestValue: {}, runs: 0, wins: 0, biggestWin: 0,
        firstRun: true, sound: true, music: true, reduceShake: false, lastDaily: 0, lastStake: {},
      }, d);
      return this.data;
    },
    persist() { CG.save(SAVE_KEY, this.data); },
    add(n) { this.data.coins = Math.max(0, Math.floor(this.data.coins + n)); this.persist(); },
  };

  // Piecewise-linear multiplier curve. tiers: [[value, mult], ...] ascending.
  // Starts at x0 for value 0, keeps rising past the last tier at its last slope.
  ND.multAt = function (tiers, v) {
    let px = 0, py = 0;
    for (const [x, y] of tiers) {
      if (v <= x) return py + ((v - px) / (x - px)) * (y - py);
      px = x; py = y;
    }
    const [ax, ay] = tiers[tiers.length - 2] || [0, 0], [bx, by] = tiers[tiers.length - 1];
    return by + ((v - bx) / (bx - ax)) * (by - ay);
  };
  ND.nextTier = (tiers, v) => tiers.find(([x]) => x > v) || null;

  ND.games = []; // registered minigame classes (see MiniGame)
  ND.register = (cls) => ND.games.push(cls);
  ND.gameById = (id) => ND.games.find((g) => g.meta.id === id);
})();
