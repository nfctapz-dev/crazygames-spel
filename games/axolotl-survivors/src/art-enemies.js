// Enemy and boss drawings. Everything faces right; the renderer flips sprites for the other way.
(function () {
  const AX = window.AX, Art = AX.Art, TAU = Math.PI * 2;
  const { blob, ell, shape, dot, oval, line, curve, meanEye, lighten, darken, alpha, mix } = Art;

  // a: main colour, b: belly / light colour, c: accent (fins, spikes), l: outline, glow: abyss glow colour
  const P = (a, b, c, l, glow) => ({ a, b, c, l, glow });
  const PALS = {
    nipper: [P('#ff6a45', '#ffdcb5', '#ffb13d', '#6b1d1d'), P('#86c744', '#eef8c0', '#d9e85a', '#2a4a1c'), P('#a77bff', '#eadfff', '#ff8ad6', '#34205e'), P('#3a4aa6', '#8898ea', '#3df2e0', '#0e1238', '#3df2e0')],
    jelly: [P('#ff8fd0', '#ffd6ef', '#ffb8e2', '#7a2460'), P('#5fdcb8', '#d4fff0', '#a6f2dc', '#14604e'), P('#b48cff', '#ecdfff', '#d2b8ff', '#3c2470'), P('#3d49b8', '#9aa6ff', '#ff5fd8', '#10133f', '#ff5fd8')],
    crab: [P('#ec4b40', '#ffb39a', '#ff7d5a', '#641616'), P('#dd8a2b', '#ffd9a0', '#f2a84a', '#5a3208'), P('#7c70d6', '#cfc8ff', '#a59bf0', '#281f5c'), P('#7a2148', '#c8587f', '#ff3d7a', '#22061a', '#ff5f95')],
    puffer: [P('#ffd24a', '#fff6cf', '#f29a2e', '#6e4404'), P('#b8dc4c', '#f6ffd0', '#6fae2e', '#35520e'), P('#eaa860', '#fff0d8', '#c8683a', '#5e2c10'), P('#6c7ee0', '#cdd6ff', '#3df2e0', '#141a4c', '#3df2e0')],
    squid: [P('#ff7ab0', '#ffd0e2', '#ff4d8d', '#6e1640'), P('#ff9a3d', '#ffe2bd', '#f2702a', '#6a2c08'), P('#9a7cff', '#e0d6ff', '#7450e0', '#2a1a66'), P('#4855c8', '#aab4ff', '#ffe14d', '#0e1240', '#ffe14d')],
    seahorse: [P('#ffae35', '#fff0c2', '#ff6f4a', '#6a3206'), P('#3fcf9d', '#d8fff0', '#1f9f8a', '#0c4a3c'), P('#d07cff', '#f4e0ff', '#ff7ac8', '#4a1a6a'), P('#4f9eff', '#d0e8ff', '#7dfcff', '#0e2452', '#7dfcff')],
    urchin: [P('#5b3fa8', '#8f74dc', '#ff7ad1', '#1e1240'), P('#2c7a60', '#5fc09c', '#d7ff5a', '#0a2c22'), P('#57577a', '#9090b8', '#ffb347', '#1a1a30'), P('#1e2150', '#4a50a0', '#3df2e0', '#07081e', '#3df2e0')],
    eel: [P('#3fb5d8', '#d2f4ff', '#ffe14d', '#0e4660'), P('#9fce3d', '#f0ffc4', '#fff27a', '#34520c'), P('#9aa2ff', '#e4e6ff', '#ffd24a', '#262a6e'), P('#2a2f80', '#7880e0', '#f6ff5a', '#0a0c30', '#f6ff5a')],
    ghost: [P('#f6f3e4', '#ffffff', '#7fe6e0', '#3a4652'), P('#eef6dc', '#ffffff', '#9df27a', '#34482c'), P('#f1ecff', '#ffffff', '#c59bff', '#3c3458'), P('#e6f4ff', '#ffffff', '#5dfc9a', '#1c2c3a', '#5dfc9a')],
    angler: [P('#7a6a9c', '#b8a8d8', '#ffe66b', '#221a38'), P('#4f7a5c', '#9cc8a4', '#f6ff7a', '#12281a'), P('#5d5a8c', '#a09cd0', '#ffe66b', '#17152e'), P('#2b2e62', '#6066b0', '#7dfcff', '#080920', '#7dfcff')],
    shark: [P('#7d9cc4', '#f2f8ff', '#5c7aa6', '#1c2c48'), P('#6fa890', '#effff6', '#4c8870', '#16342a'), P('#8f86b8', '#f4f0ff', '#6c6498', '#251f42'), P('#3a4484', '#b4bcf0', '#ff5a6e', '#0a0e2c', '#ff5a6e')],
  };
  Art.enemyPal = (type, v) => PALS[type][v || 0];

  // A line with an outline: used for legs, tentacles and other thin limbs.
  function limb(c, pts, col, L, w, smooth) {
    for (const [colr, lw] of [[L, w + 2.4], [col, w]]) {
      c.beginPath();
      if (smooth) blob(c, pts, true); else { c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); }
      c.strokeStyle = colr; c.lineWidth = lw; c.stroke();
    }
  }
  function glowDot(c, x, y, r, col, core) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, alpha(col, 0.85)); g.addColorStop(0.35, alpha(col, 0.35)); g.addColorStop(1, alpha(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    if (core) dot(c, x, y, core, '#fff');
  }
  Art.limb = limb; Art.glowDot = glowDot;

  const draw = {};

  // ---------------------------------------------------------------- nipper: a little piranha
  draw.nipper = function (c, p, t) {
    const a = t * TAU, wag = Math.sin(a) * 0.38, L = p.l;
    c.save(); c.translate(-9, 0.5); c.rotate(wag);
    shape(c, (c) => { c.moveTo(1.5, -2); c.quadraticCurveTo(-4, -8.5, -9.5, -8); c.quadraticCurveTo(-6.5, 0, -9.5, 8); c.quadraticCurveTo(-4, 8.5, 1.5, 2); c.closePath(); }, p.c, L);
    c.restore();
    shape(c, (c) => { c.moveTo(-6, -7); c.lineTo(-3.5, -13); c.lineTo(-1, -9.5); c.lineTo(1.5, -13.5); c.lineTo(4, -8); c.closePath(); }, p.c, L);
    shape(c, (c) => blob(c, [12, 0.5, 7, -7.6, -1, -9.6, -8, -5.5, -10.8, 0.3, -8, 6, -1, 9.4, 7.5, 8]), p.a, L, (c) => {
      oval(c, 1, 9.5, 12, 5.4, p.b); oval(c, -2, -7.5, 6, 1.8, 'rgba(255,255,255,0.3)', -0.1);
    });
    // jaw with an underbite
    shape(c, (c) => { c.moveTo(12.2, 1.2); c.lineTo(3.6, 3.4); c.quadraticCurveTo(6.5, 8.6, 11.2, 6.4); c.closePath(); }, '#3a0d16', L, null, 1.6);
    c.fillStyle = '#fff'; c.strokeStyle = L; c.lineWidth = 0.9;
    for (const [x, y] of [[5.4, 5.6], [7.8, 6.4], [10, 5.8]]) { c.beginPath(); c.moveTo(x - 1.2, y + 0.6); c.lineTo(x + 0.2, y - 3.6); c.lineTo(x + 1.3, y + 0.3); c.closePath(); c.fill(); c.stroke(); }
    c.save(); c.translate(-1.5, 3.5); c.rotate(0.5 + Math.sin(a + 1) * 0.35);
    shape(c, (c) => { c.moveTo(0, -1.5); c.quadraticCurveTo(-5, -1, -6.5, 3.5); c.quadraticCurveTo(-2, 3.5, 0, 1.5); c.closePath(); }, p.c, L, null, 1.6);
    c.restore();
    if (p.glow) glowDot(c, 4.6, -3.2, 8, p.glow);
    meanEye(c, 4.6, -3.2, 3.5, { line: L, white: p.glow ? lighten(p.glow, 0.6) : '#fff' });
  };

  // ---------------------------------------------------------------- jelly
  draw.jelly = function (c, p, t, o) {
    o = o || {};
    const a = t * TAU, pul = Math.sin(a), sx = 1 + 0.07 * pul, sy = 1 - 0.08 * pul, L = p.l, n = o.tent || 5, len = o.len || 15;
    for (let i = 0; i < n; i++) {
      const x0 = (-9.5 + (19 * i) / (n - 1)) * sx, ph = a + i * 1.3, pts = [];
      for (let k = 0; k <= 4; k++) { const s = k / 4; pts.push(x0 + Math.sin(ph - s * 2.6) * 2.6 * s - x0 * 0.12 * s, 2 + s * (len + (i % 2 ? 0 : 3)) * (1 - 0.1 * pul)); }
      limb(c, pts, i % 2 ? p.c : p.b, L, 2.1, true);
    }
    c.save(); c.scale(sx, sy);
    shape(c, (c) => {
      c.moveTo(-14, 3.5); c.bezierCurveTo(-15.5, -9, -8, -15.5, 0, -15.5); c.bezierCurveTo(8, -15.5, 15.5, -9, 14, 3.5);
      for (let i = 0; i < 4; i++) { const x1 = 14 - i * 7, x2 = x1 - 7; c.quadraticCurveTo((x1 + x2) / 2, 7.6, x2, 3.5); }
      c.closePath();
    }, alpha(p.a, 0.93), L, (c) => {
      oval(c, 0, 2.5, 13, 5.5, alpha(p.b, 0.55));
      oval(c, -5.5, -9.5, 5.2, 2.6, 'rgba(255,255,255,0.5)', -0.5);
      dot(c, 7, -9, 1.4, 'rgba(255,255,255,0.4)'); dot(c, 9.6, -5.4, 0.9, 'rgba(255,255,255,0.4)');
    });
    if (p.glow) glowDot(c, 0, -3, 15, p.glow);
    if (!o.noFace) {
      c.fillStyle = '#2a1030'; c.strokeStyle = '#2a1030';
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 4.6, -2.6, 1.7, 2.3, 0, 0, TAU); c.fill(); dot(c, s * 4.6 - 0.5, -3.4, 0.6, '#fff'); c.fillStyle = '#2a1030'; c.lineWidth = 1.7; c.beginPath(); c.moveTo(s * 7.6, -7.2); c.lineTo(s * 2.2, -5.2); c.stroke(); }
      c.lineWidth = 1.4; c.beginPath(); c.moveTo(-2.2, 1.6); c.quadraticCurveTo(0, 0, 2.2, 1.6); c.stroke();
    }
    c.restore();
  };

  // ---------------------------------------------------------------- crab
  draw.crab = function (c, p, t, o) {
    o = o || {};
    const a = t * TAU, L = p.l, sway = Math.sin(a) * 0.9;
    c.save(); c.translate(sway, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const lift = Math.sin(a + i * 2.1 + (s > 0 ? Math.PI : 0)) * 1.6;
      limb(c, [s * (8 + i * 2.2), 4 + i * 0.6, s * (15 + i * 2.6), 6.5 + i * 1.5 - lift, s * (17.5 + i * 2.6), 13 + i * 0.8 - lift * 1.4], p.c, L, 2.1);
    }
    // claws
    for (const s of [-1, 1]) {
      const big = o.bigClaw && s > 0 ? 1.3 : 1, open = 0.28 + 0.22 * Math.sin(a * 2 + (s > 0 ? 0 : 1.5));
      limb(c, [s * 11, -2, s * 17.5, -5.5, s * 19, -10], p.a, L, 3.4);
      c.save(); c.translate(s * 19.5, -13.5); c.scale(s * big, big);
      c.save(); c.rotate(-open);
      shape(c, (c) => { c.moveTo(-2.5, 2); c.quadraticCurveTo(-8.6, -2, -5.5, -9); c.quadraticCurveTo(-2.4, -5.5, 0.5, -1.5); c.closePath(); }, p.c, L);
      c.restore();
      shape(c, (c) => { c.moveTo(-3.6, 4.2); c.bezierCurveTo(-1, 6.4, 6.6, 5.4, 7, -1.5); c.bezierCurveTo(7.2, -6, 4.6, -9.6, 1.2, -11); c.quadraticCurveTo(2.6, -5.2, -2.2, -1.6); c.closePath(); }, p.a, L, (c) => { oval(c, 4.6, -3, 1.6, 3.4, 'rgba(255,255,255,0.3)', 0.2); });
      c.restore();
    }
    // eye stalks
    for (const s of [-1, 1]) limb(c, [s * 4.6, -7, s * 5.4, -13.5], p.a, L, 2.2);
    shape(c, (c) => blob(c, [-14.5, 0.5, -10.5, -8.4, 0, -10.6, 10.5, -8.4, 14.5, 0.5, 10.5, 8, 0, 10, -10.5, 8]), p.a, L, (c) => {
      oval(c, 0, 11.5, 15, 6.2, alpha(darken(p.a, 0.25), 0.55));
      oval(c, -4, -7, 7, 2, 'rgba(255,255,255,0.3)', -0.08);
      c.fillStyle = alpha(p.b, 0.55); for (const [x, y, r] of [[-8.5, -1.5, 1.6], [8, -2.5, 1.9], [3.4, -5.6, 1.1], [-3.2, 4.6, 1.2], [9.6, 3.6, 1.2]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
      if (o.plates) { c.strokeStyle = alpha(darken(p.a, 0.35), 0.55); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-12, -2); c.quadraticCurveTo(0, -8, 12, -2); c.moveTo(-10, 4); c.quadraticCurveTo(0, -1.5, 10, 4); c.stroke(); }
    });
    if (o.spikes) { c.fillStyle = p.c; c.strokeStyle = L; c.lineWidth = 1; for (const [x, y, r] of [[-12.5, -5.5, -0.9], [-7, -9.6, -0.35], [7, -9.6, 0.35], [12.5, -5.5, 0.9]]) { c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); c.moveTo(-1.8, 0.6); c.lineTo(0, -4.2); c.lineTo(1.8, 0.6); c.closePath(); c.fill(); c.stroke(); c.restore(); } }
    for (const s of [-1, 1]) {
      if (p.glow) glowDot(c, s * 5.6, -15.2, 7, p.glow);
      c.beginPath(); c.arc(s * 5.6, -15.2, 3.3, 0, TAU); c.fillStyle = p.glow ? lighten(p.glow, 0.65) : '#fff'; c.fill(); c.strokeStyle = L; c.lineWidth = 1.5; c.stroke();
      dot(c, s * 5.6 - s * 0.8, -14.7, 1.7, '#1b1020'); dot(c, s * 5.6 - s * 1.2, -15.8, 0.6, '#fff');
      c.strokeStyle = L; c.lineWidth = 2.1; c.beginPath(); c.moveTo(s * 9.6, -19.6); c.lineTo(s * 2.4, -17); c.stroke();
    }
    c.strokeStyle = L; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-3.4, 3.2); c.lineTo(-1.2, 1.6); c.lineTo(1.2, 3.2); c.lineTo(3.4, 1.6); c.stroke();
    c.restore();
  };

  // ---------------------------------------------------------------- puffer
  draw.puffer = function (c, p, t) {
    const a = t * TAU, k = 1 + 0.05 * Math.sin(a), L = p.l, R = 12.3 * k;
    c.save(); c.translate(-R + 1, 0); c.rotate(Math.sin(a) * 0.4);
    shape(c, (c) => { c.moveTo(1, -1.6); c.quadraticCurveTo(-4.6, -6.4, -7.6, -5.4); c.quadraticCurveTo(-5.6, 0, -7.6, 5.4); c.quadraticCurveTo(-4.6, 6.4, 1, 1.6); c.closePath(); }, p.c, L, null, 1.7);
    c.restore();
    c.fillStyle = p.c; c.strokeStyle = L; c.lineWidth = 1.3;
    for (let i = 0; i < 13; i++) {
      const g = (i / 13) * TAU + 0.25; if (Math.cos(g) > 0.82 && Math.abs(Math.sin(g)) < 0.5) continue;
      c.save(); c.translate(Math.cos(g) * (R - 1), Math.sin(g) * (R - 1)); c.rotate(g);
      c.beginPath(); c.moveTo(0, -2.3); c.lineTo(5.8 * k, 0); c.lineTo(0, 2.3); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    shape(c, (c) => c.arc(0, 0, R, 0, TAU), p.a, L, (c) => {
      oval(c, 1, R * 0.82, R * 1.1, R * 0.62, p.b);
      oval(c, -4, -R * 0.66, 5.4, 2, 'rgba(255,255,255,0.4)', -0.3);
      c.fillStyle = alpha(p.c, 0.6); for (const [x, y, r] of [[-6.5, -3.4, 1.5], [-2, -7.4, 1.1], [-8.6, 1.4, 1], [1.5, -3.6, 0.9]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    });
    c.save(); c.translate(-3, 4.5); c.rotate(0.3 + Math.sin(a * 2) * 0.4);
    shape(c, (c) => { c.moveTo(0, -1.6); c.quadraticCurveTo(-5.4, -1.8, -6.4, 3); c.quadraticCurveTo(-2, 3.2, 0, 1.6); c.closePath(); }, p.c, L, null, 1.5);
    c.restore();
    if (p.glow) glowDot(c, 5, -3.6, 8, p.glow);
    meanEye(c, 5, -3.6, 3.6, { line: L, white: p.glow ? lighten(p.glow, 0.6) : '#fff' });
    c.beginPath(); c.ellipse(10.4, 3.2, 1.9, 2.3, 0, 0, TAU); c.fillStyle = '#4a1024'; c.fill(); c.strokeStyle = L; c.lineWidth = 1.4; c.stroke();
  };

  // ---------------------------------------------------------------- squid: swims mantle first
  draw.squid = function (c, p, t) {
    const a = t * TAU, L = p.l;
    for (let i = 0; i < 5; i++) {
      const y0 = -5 + i * 2.5, pts = [], long = i === 0 || i === 4;
      for (let k = 0; k <= 4; k++) { const s = k / 4; pts.push(-7 - s * (long ? 15 : 11.5), y0 * (1 - s * 0.25) + Math.sin(a - s * 3 + i * 0.9) * 2.4 * s); }
      limb(c, pts, i % 2 ? p.b : p.a, L, long ? 2.3 : 2, true);
    }
    for (const s of [-1, 1]) shape(c, (c) => { c.moveTo(5, s * 5.6); c.quadraticCurveTo(10, s * 13.5, 15.5, s * 3.4); c.closePath(); }, p.c, L);
    shape(c, (c) => blob(c, [16.5, 0, 9, -6.4, -1, -8.2, -8, -6.4, -10, 0, -8, 6.4, -1, 8.2, 9, 6.4]), p.a, L, (c) => {
      oval(c, 2, 8.6, 13, 4.6, alpha(p.b, 0.75)); oval(c, 5, -5.4, 6, 1.6, 'rgba(255,255,255,0.35)', 0.1);
      c.fillStyle = alpha(p.c, 0.7); for (const [x, y, r] of [[9.6, 0.4, 1.4], [5.6, 3.4, 1], [6.4, -2.2, 0.9], [12.4, -1.6, 0.8]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    });
    if (p.glow) glowDot(c, -3.2, -1.6, 8, p.glow);
    meanEye(c, -3.2, -1.6, 3.5, { line: L, look: -0.6, white: p.glow ? lighten(p.glow, 0.6) : '#fff' });
  };

  // ---------------------------------------------------------------- seahorse
  draw.seahorse = function (c, p, t) {
    const a = t * TAU, L = p.l, bob = Math.sin(a) * 0.8;
    c.save(); c.translate(0, bob);
    // curled tail
    limb(c, [-1, 8, -3.4, 13, -1.6, 17.4, 2.6, 17, 3.2, 13.6, 0.6, 13.2], p.a, L, 3.1, true);
    // back fin
    c.save(); c.translate(-6.4, 1); c.rotate(Math.sin(a * 2) * 0.22);
    shape(c, (c) => { c.moveTo(1, -4.4); c.lineTo(-6.6, -5.4); c.lineTo(-5.2, -1.6); c.lineTo(-7.4, 0.6); c.lineTo(-4.6, 2.6); c.lineTo(-5.4, 5.6); c.lineTo(1, 4.4); c.closePath(); }, p.c, L, null, 1.6);
    c.restore();
    // crest
    shape(c, (c) => { c.moveTo(-3.6, -13); c.lineTo(-4.6, -18.6); c.lineTo(-1.2, -15.8); c.lineTo(0.6, -19.8); c.lineTo(2.6, -15.4); c.lineTo(5.4, -16.6); c.lineTo(4.6, -12.4); c.closePath(); }, p.c, L, null, 1.6);
    // snout
    shape(c, (c) => { c.moveTo(5, -11.6); c.lineTo(13, -10.6); c.quadraticCurveTo(15.6, -11.4, 15.4, -8.6); c.quadraticCurveTo(15.4, -6.2, 13, -7); c.lineTo(5, -6.4); c.closePath(); }, p.a, L);
    // body: chest, belly and neck in one blob
    shape(c, (c) => blob(c, [1.6, -15.6, 7.2, -12, 6.4, -5.6, 5.6, 0.5, 5.2, 6, 1, 10.4, -4.6, 8, -7.2, 2, -5.6, -4.4, -4.8, -10.4]), p.a, L, (c) => {
      c.fillStyle = p.b; c.beginPath(); c.ellipse(4.6, 3, 4.4, 8.6, 0.1, 0, TAU); c.fill();
      c.strokeStyle = alpha(darken(p.a, 0.2), 0.6); c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0.6, -2 + i * 3); c.lineTo(8, -2.4 + i * 3); c.stroke(); }
      oval(c, -2.4, -11.6, 2.6, 1.4, 'rgba(255,255,255,0.4)', -0.5);
    });
    if (p.glow) glowDot(c, 2.6, -10.6, 7, p.glow);
    meanEye(c, 2.6, -10.6, 2.9, { line: L, lw: 1.3, browW: 1.9, white: p.glow ? lighten(p.glow, 0.6) : '#fff' });
    c.restore();
  };

  // ---------------------------------------------------------------- urchin
  draw.urchin = function (c, p, t) {
    const a = t * TAU, L = p.l, n = 20;
    for (let i = 0; i < n; i++) {
      const g = (i / n) * TAU, len = (i % 2 ? 19.5 : 22.5) + Math.sin(a + i * 1.7) * 1.2;
      c.save(); c.rotate(g);
      c.beginPath(); c.moveTo(8, -2.1); c.lineTo(len, 0); c.lineTo(8, 2.1); c.closePath();
      c.fillStyle = i % 2 ? p.a : p.b; c.fill(); c.strokeStyle = L; c.lineWidth = 1.3; c.stroke();
      dot(c, len - 1.2, 0, 1, p.c);
      c.restore();
    }
    shape(c, (c) => c.arc(0, 0, 11.6, 0, TAU), p.a, L, (c) => { oval(c, 0, 9, 12, 6, alpha(darken(p.a, 0.4), 0.6)); oval(c, -4, -7.4, 4.6, 1.8, 'rgba(255,255,255,0.3)', -0.4); });
    for (const s of [-1, 1]) {
      if (p.glow) glowDot(c, s * 4.3, -1, 7, p.glow);
      c.beginPath(); c.arc(s * 4.3, -1, 3.2, 0, TAU); c.fillStyle = p.glow ? lighten(p.glow, 0.6) : '#fff'; c.fill(); c.strokeStyle = L; c.lineWidth = 1.4; c.stroke();
      dot(c, s * 4.3 - s * 0.9, -0.4, 1.6, '#150c1c');
      c.lineWidth = 2.1; c.beginPath(); c.moveTo(s * 8.4, -5.6); c.lineTo(s * 1.6, -3.2); c.stroke();
    }
    c.strokeStyle = L; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-2.4, 5.4); c.quadraticCurveTo(0, 3.6, 2.4, 5.4); c.stroke();
  };

  // ---------------------------------------------------------------- eel
  draw.eel = function (c, p, t) {
    const a = t * TAU, L = p.l, N = 10, top = [], bot = [], fin = [];
    const yAt = (s) => Math.sin(a - s * 5.2) * 3.6 * (0.35 + 0.65 * s);
    for (let i = 0; i <= N; i++) {
      const s = i / N, x = 10 - s * 34, y = yAt(s), h = 4.6 * Math.pow(1 - s, 0.6) + 0.9;
      top.push(x, y - h); bot.push(x, y + h); fin.push(x, y - h - 2.6 * Math.sin(Math.PI * Math.min(1, s * 1.1 + 0.1)));
    }
    const rib = (A, B) => (c) => { const pts = A.slice(); for (let i = B.length - 2; i >= 0; i -= 2) pts.push(B[i], B[i + 1]); blob(c, pts, false, 0.9); };
    shape(c, rib(fin, bot), p.c, L, null, 1.8);
    shape(c, rib(top, bot), p.a, L, (c) => {
      c.strokeStyle = alpha(p.b, 0.85); c.lineWidth = 2; c.beginPath();
      for (let i = 1; i <= N; i++) { const s = i / N, x = 10 - s * 34, y = yAt(s) + 2.6 * Math.pow(1 - s, 0.6); if (i === 1) c.moveTo(x, y); else c.lineTo(x, y); }
      c.stroke();
    }, 1.8);
    const hy = yAt(0);
    shape(c, (c) => blob(c, [20.5, hy + 0.6, 15, hy - 5.4, 7.5, hy - 5.6, 5, hy, 7.5, hy + 5.6, 15, hy + 5.4]), p.a, L, (c) => { oval(c, 13, hy + 5.4, 8, 3, alpha(p.b, 0.9)); });
    c.strokeStyle = L; c.lineWidth = 1.5; c.beginPath(); c.moveTo(20, hy + 1.6); c.quadraticCurveTo(16, hy + 3.4, 12.6, hy + 2); c.stroke();
    // lightning marks
    c.strokeStyle = p.c; c.lineWidth = 1.5;
    for (const s of [0.3, 0.52, 0.72]) { const x = 10 - s * 34, y = yAt(s); c.beginPath(); c.moveTo(x + 1.6, y - 2); c.lineTo(x - 0.6, y - 0.2); c.lineTo(x + 1, y + 0.2); c.lineTo(x - 1.2, y + 2); c.stroke(); }
    if (p.glow) glowDot(c, 14.2, hy - 1.6, 7, p.glow);
    meanEye(c, 14.2, hy - 1.6, 2.7, { line: L, lw: 1.3, browW: 1.9, white: p.glow ? lighten(p.glow, 0.6) : '#fff' });
  };

  // ---------------------------------------------------------------- bonefish: a ghostly fish skeleton
  draw.ghost = function (c, p, t) {
    const a = t * TAU, L = p.l, wav = (x) => Math.sin(a + x * 0.22) * 1.5 * Math.max(0, (6 - x) / 20);
    // aura
    c.beginPath(); blob(c, [15, 0, 8, -9, -4, -9.5, -13, -4 + wav(-13), -20, -9 + wav(-20), -18, wav(-18), -20, 9 + wav(-20), -13, 4 + wav(-13), -4, 9.5, 8, 9]);
    c.fillStyle = alpha(p.c, 0.3); c.fill(); c.strokeStyle = alpha(p.c, 0.6); c.lineWidth = 1.4; c.stroke();
    const bone = (pts, w) => limb(c, pts, p.a, L, w);
    bone([0, 0, -6, wav(-6), -13, wav(-13)], 1.7);
    for (let i = 0; i < 4; i++) { const x = -1.6 - i * 3.2, len = 6.4 - i * 1.1, y = wav(x); bone([x + 1, y - 1, x - 0.6, y - len], 1.3); bone([x + 1, y + 1, x - 0.6, y + len], 1.3); }
    bone([-13, wav(-13), -18.6, -5.6 + wav(-18)], 1.5); bone([-13, wav(-13), -18.6, 5.6 + wav(-18)], 1.5);
    shape(c, (c) => blob(c, [14, 0.5, 9.6, -6, 2.4, -6.6, -1.6, -1, 1.6, 5, 6, 6.4, 6.6, 3.2, 12.6, 4.2]), p.a, L, (c) => { oval(c, 5, -4.6, 4.6, 1.4, 'rgba(255,255,255,0.8)'); }, 1.8);
    dot(c, 6, -1.2, 2.9, '#1c2230');
    glowDot(c, 6.4, -1.2, 5.5, p.c); dot(c, 6.4, -1.2, 1.1, lighten(p.c, 0.5));
    c.strokeStyle = L; c.lineWidth = 1; for (const x of [8.4, 10.4, 12.2]) { c.beginPath(); c.moveTo(x, 2.6); c.lineTo(x, 4.6); c.stroke(); }
    c.lineWidth = 1.7; c.beginPath(); c.moveTo(3.4, -5.6); c.lineTo(8.6, -3.8); c.stroke();
  };

  // ---------------------------------------------------------------- angler
  draw.angler = function (c, p, t, o) {
    o = o || {};
    const a = t * TAU, L = p.l, lureC = p.c;
    c.save(); c.translate(-17, 2); c.rotate(Math.sin(a) * 0.3);
    shape(c, (c) => { c.moveTo(2, -3); c.quadraticCurveTo(-6, -11, -11.5, -9.5); c.quadraticCurveTo(-8, 0, -11.5, 9.5); c.quadraticCurveTo(-6, 11, 2, 3); c.closePath(); }, darken(p.a, 0.12), L);
    c.restore();
    shape(c, (c) => { c.moveTo(-13, -9); c.lineTo(-10.6, -17.6); c.lineTo(-7.6, -12.6); c.lineTo(-4.6, -19); c.lineTo(-2, -13); c.lineTo(1, -17.4); c.lineTo(2, -11); c.closePath(); }, p.c === lureC ? darken(p.a, 0.2) : p.c, L);
    // lure stalk
    const lx = 16 + Math.sin(a) * 1.2, ly = -21 + Math.cos(a) * 0.9;
    limb(c, [2, -14, 7, -22.5, 13, -24, lx, ly], darken(p.a, 0.1), L, 1.5, true);
    shape(c, (c) => blob(c, [17.5, -3.5, 10, -13.6, -3, -16, -15, -9.6, -19.4, 2, -14, 13, -2, 17, 10, 15, 16, 9.6]), p.a, L, (c) => {
      oval(c, -2, 17, 18, 8, alpha(darken(p.a, 0.35), 0.6));
      oval(c, -6, -11.4, 8, 2.4, 'rgba(255,255,255,0.22)', -0.15);
      c.fillStyle = alpha(p.b, 0.45); for (const [x, y, r] of [[-10, -3, 2], [-13, 3.6, 1.3], [-5.4, -6.4, 1.2]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    });
    // mouth
    shape(c, (c) => { c.moveTo(18, -2.4); c.quadraticCurveTo(9, 0.6, 2.4, 3.4); c.quadraticCurveTo(6, 13.6, 15.6, 11.4); c.quadraticCurveTo(17.6, 5, 18, -2.4); c.closePath(); }, '#2a0a18', L, null, 1.8);
    c.fillStyle = p.glow ? lighten(p.glow, 0.7) : '#fffbe8'; c.strokeStyle = L; c.lineWidth = 0.9;
    for (const [x, y, len] of [[5.6, 2.8, 5], [9, 1.5, 6], [12.6, 0.2, 5.4], [15.8, -1.2, 4.4]]) { c.beginPath(); c.moveTo(x - 1.3, y - 0.2); c.lineTo(x + 0.3, y + len); c.lineTo(x + 1.5, y - 0.6); c.closePath(); c.fill(); c.stroke(); }
    for (const [x, y, len] of [[6.6, 10.6, 5], [10, 11.8, 6], [13.6, 11.2, 5]]) { c.beginPath(); c.moveTo(x - 1.4, y + 0.2); c.lineTo(x, y - len); c.lineTo(x + 1.4, y + 0.2); c.closePath(); c.fill(); c.stroke(); }
    c.save(); c.translate(-5, 6); c.rotate(0.4 + Math.sin(a + 1) * 0.3);
    shape(c, (c) => { c.moveTo(0, -2); c.quadraticCurveTo(-7, -2, -8.4, 4); c.quadraticCurveTo(-3, 4.4, 0, 2); c.closePath(); }, darken(p.a, 0.12), L, null, 1.6);
    c.restore();
    glowDot(c, 6.4, -6.4, 7, lureC);
    meanEye(c, 6.4, -6.4, 3.1, { line: L, white: lighten(lureC, 0.55), pupil: '#120a1a' });
    glowDot(c, lx, ly, o.lure || 11, lureC, 0);
    c.beginPath(); c.arc(lx, ly, 3.3, 0, TAU); c.fillStyle = lighten(lureC, 0.55); c.fill(); c.strokeStyle = L; c.lineWidth = 1.3; c.stroke();
    dot(c, lx - 0.9, ly - 1, 1, '#fff');
  };

  // ---------------------------------------------------------------- shark
  draw.shark = function (c, p, t) {
    const a = t * TAU, L = p.l, wag = Math.sin(a) * 0.22;
    c.save(); c.translate(-30, -0.5); c.rotate(wag);
    shape(c, (c) => { c.moveTo(3, -3.6); c.quadraticCurveTo(-5, -9, -12.6, -17.6); c.quadraticCurveTo(-9.6, -5, -10.2, 0); c.quadraticCurveTo(-9, 6, -11.4, 12.6); c.quadraticCurveTo(-4, 8, 3, 3.6); c.closePath(); }, p.c, L);
    c.restore();
    shape(c, (c) => { c.moveTo(1, -12); c.quadraticCurveTo(-3.4, -24, -12.4, -28); c.quadraticCurveTo(-10, -18, -14.6, -9.6); c.closePath(); }, p.c, L);
    shape(c, (c) => blob(c, [38, -0.5, 24, -9.6, 3, -13.4, -17, -8, -31.5, -1, -17, 6.4, 3, 11.4, 25, 8.4]), p.a, L, (c) => {
      c.fillStyle = p.b; c.beginPath(); blob(c, [40, 2.6, 22, 3.4, 2, 5, -18, 3, -34, 1, -18, 12, 4, 16, 28, 13]); c.fill();
      oval(c, 4, -10.4, 15, 2.2, 'rgba(255,255,255,0.25)', -0.04);
      c.strokeStyle = alpha(L, 0.6); c.lineWidth = 1.4; for (const x of [9.6, 13, 16.4]) { c.beginPath(); c.moveTo(x, -5); c.quadraticCurveTo(x - 1.6, -0.6, x, 3.6); c.stroke(); }
    });
    c.save(); c.translate(6, 8); c.rotate(Math.sin(a + 1) * 0.12);
    shape(c, (c) => { c.moveTo(3.6, -1.6); c.quadraticCurveTo(-1, 9, -9.6, 13.6); c.quadraticCurveTo(-8, 5, -7, -0.6); c.closePath(); }, p.c, L);
    c.restore();
    // grin
    shape(c, (c) => { c.moveTo(35.6, 3); c.quadraticCurveTo(26, 4.4, 17.6, 3); c.quadraticCurveTo(24, 10.6, 32.6, 7.6); c.closePath(); }, '#3a0d16', L, null, 1.6);
    c.fillStyle = '#fff'; c.strokeStyle = L; c.lineWidth = 0.8;
    for (let i = 0; i < 6; i++) { const x = 20.4 + i * 2.6, y = 3.5 + Math.sin((i / 5) * Math.PI) * 0.6; c.beginPath(); c.moveTo(x - 1.25, y); c.lineTo(x, y + 2.9); c.lineTo(x + 1.25, y); c.closePath(); c.fill(); c.stroke(); }
    if (p.glow) glowDot(c, 25.4, -3.6, 8, p.glow);
    meanEye(c, 25.4, -3.6, 2.9, { line: L, lw: 1.4, browW: 2.4, white: p.glow ? lighten(p.glow, 0.55) : '#fff' });
    // scar
    c.strokeStyle = alpha(L, 0.7); c.lineWidth = 1.1; c.beginPath(); c.moveTo(-6, -8.6); c.lineTo(-1, -4); c.moveTo(-4.4, -5); c.lineTo(-2.4, -7); c.stroke();
  };

  const EXT = { nipper: [22, 17], jelly: [19, 24], crab: [30, 24], puffer: [24, 21], squid: [26, 16], seahorse: [19, 24], urchin: [26, 26], eel: [29, 13], ghost: [24, 14], angler: [32, 30], shark: [48, 32] };
  Art.enemyFrames = 6;
  // Cached enemy sprite. frame 0..5, big: elites get a denser sprite so they stay crisp when scaled up.
  Art.enemy = function (type, variant, frame, big) {
    const key = 'en:' + type + ':' + variant + ':' + frame + (big ? ':b' : '');
    return Art.get(key, () => { const e = EXT[type]; return Art.mk(e[0], e[1], (c) => draw[type](c, PALS[type][variant], frame / Art.enemyFrames), big ? 1.6 : 1); });
  };
  Art.drawEnemy = (c, type, variant, t, o) => draw[type](c, PALS[type][variant || 0], t, o);

  // ---------------------------------------------------------------- bosses
  function crown(c, x, y, s, L) {
    c.save(); c.translate(x, y); c.scale(s, s);
    shape(c, (c) => { c.moveTo(-9, 4); c.lineTo(-10.5, -5.5); c.lineTo(-5.4, -1); c.lineTo(0, -9); c.lineTo(5.4, -1); c.lineTo(10.5, -5.5); c.lineTo(9, 4); c.closePath(); }, '#ffcf3a', L, (c) => { c.fillStyle = '#fff3a8'; c.fillRect(-11, -10, 8, 16); c.fillStyle = '#e89a1c'; c.fillRect(-11, 1.4, 22, 3); }, 1.6);
    dot(c, 0, -0.6, 1.9, '#ff4d6d'); dot(c, -5.6, 1, 1.2, '#4dd2ff'); dot(c, 5.6, 1, 1.2, '#4dd2ff');
    dot(c, -10.5, -5.5, 1.3, '#fff3a8'); dot(c, 0, -9, 1.5, '#fff3a8'); dot(c, 10.5, -5.5, 1.3, '#fff3a8');
    c.restore();
  }
  Art.crown = crown;
  const BOSS = {
    kingcrab: { ext: [86, 70], pal: P('#e2402f', '#ffb89a', '#ff8a4a', '#4f0f14'), draw(c, p, t) {
      const lw = Art.LW; Art.LW = 1.25; c.save(); c.translate(0, 8); c.scale(2.75, 2.75);
      draw.crab(c, p, t, { bigClaw: true, plates: true, spikes: true });
      crown(c, Math.sin(t * TAU) * 0.9, -25.2, 0.62, p.l);
      c.restore(); Art.LW = lw;
    } },
    jellyqueen: { ext: [74, 92], pal: P('#c86bff', '#f3dcff', '#ff9ae6', '#3c1466'), draw(c, p, t) {
      const lw = Art.LW, a = t * TAU; Art.LW = 1.2;
      c.save(); c.translate(0, -22);
      // long frilly arms behind the bell
      for (let i = 0; i < 4; i++) {
        const x0 = -21 + i * 14, pts = [];
        for (let k = 0; k <= 6; k++) { const s = k / 6; pts.push(x0 + Math.sin(a - s * 3.4 + i) * 9 * s, 6 + s * 92); }
        Art.limb(c, pts, i % 2 ? p.c : p.b, p.l, 6.5, true);
      }
      c.scale(3.1, 3.1);
      draw.jelly(c, p, t, { tent: 7, len: 19, noFace: true });
      c.restore(); Art.LW = lw;
      c.save(); c.translate(0, -22); const pul = Math.sin(a); c.scale(1 + 0.07 * pul, 1 - 0.08 * pul);
      // glowing spots, face and tiara
      for (const [x, y, r] of [[-26, -24, 4.6], [22, -30, 5.6], [30, -12, 3.4], [-34, -8, 3], [-10, -38, 3.6], [8, -40, 2.6]]) dot(c, x, y, r, 'rgba(255,255,255,0.35)');
      for (const s of [-1, 1]) {
        c.beginPath(); c.ellipse(s * 15, -8, 6.4, 8, 0, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = p.l; c.lineWidth = 2.4; c.stroke();
        dot(c, s * 15 - s * 1.4, -6.6, 3.6, '#2a1030'); dot(c, s * 15 - s * 2.6, -9, 1.3, '#fff');
        c.lineWidth = 3.6; c.beginPath(); c.moveTo(s * 25, -21); c.lineTo(s * 7, -15.5); c.stroke();
        c.lineWidth = 2; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(s * (19 + k * 2.6), -13.6 + k * 1.6); c.lineTo(s * (23.5 + k * 2.6), -16.6 + k * 2.4); c.stroke(); }
      }
      c.strokeStyle = p.l; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-7, 3.4); c.quadraticCurveTo(0, -1.6, 7, 3.4); c.stroke();
      oval(c, -24, 0.5, 5, 2.8, 'rgba(255,120,200,0.55)'); oval(c, 24, 0.5, 5, 2.8, 'rgba(255,120,200,0.55)');
      crown(c, 0, -50, 1.7, p.l);
      c.restore();
    } },
    kraken: { ext: [96, 88], pal: P('#e2452f', '#ffc09a', '#ff8a5c', '#4a0c16'), draw(c, p, t) {
      const a = t * TAU, L = p.l;
      // eight arms as tapered ribbons with suckers
      const arms = [[-0.35, 78, 1], [0.35, 78, -1], [-1.0, 84, 1], [1.0, 84, -1], [-1.75, 80, -1], [1.75, 80, 1], [-2.45, 66, 1], [2.45, 66, -1]];
      arms.forEach(([ang, len, curl], i) => {
        const dir = Math.PI / 2 + ang, N = 10, A = [], B = [], mid = [];
        for (let k = 0; k <= N; k++) {
          const s = k / N, bend = curl * s * s * 1.5 + Math.sin(a + i * 1.1 - s * 3) * 0.3 * s, d = dir + bend;
          const px = (k === 0 ? Math.cos(dir) * 14 : mid[mid.length - 2] + Math.cos(d) * (len / N)), py = (k === 0 ? 4 + Math.sin(dir) * 10 : mid[mid.length - 1] + Math.sin(d) * (len / N));
          mid.push(px, py);
          const w = 9.5 * Math.pow(1 - s, 0.8) + 1.4, nx = -Math.sin(d), ny = Math.cos(d);
          A.push(px + nx * w, py + ny * w); B.push(px - nx * w, py - ny * w);
        }
        const pts = A.slice(); for (let k = B.length - 2; k >= 0; k -= 2) pts.push(B[k], B[k + 1]);
        shape(c, (c) => blob(c, pts, false, 0.9), i < 2 ? darken(p.a, 0.12) : p.a, L, (c) => {
          c.fillStyle = alpha(p.b, 0.9);
          for (let k = 2; k < N; k++) { const s = k / N, w = 9.5 * Math.pow(1 - s, 0.8) + 1.4; c.beginPath(); c.arc(mid[k * 2] + (curl > 0 ? 1 : -1) * w * 0.35 * Math.cos(dir), mid[k * 2 + 1], Math.max(1, w * 0.36), 0, TAU); c.fill(); }
        }, 2.8);
      });
      // head
      const hb = Math.sin(a) * 1.5;
      shape(c, (c) => blob(c, [0, -80 + hb, 30, -70 + hb, 43, -42, 38, -12, 26, 8, 0, 14, -26, 8, -38, -12, -43, -42, -30, -70 + hb]), p.a, L, (c) => {
        oval(c, 0, 14, 40, 14, alpha(darken(p.a, 0.3), 0.55));
        oval(c, -15, -62 + hb, 15, 6, 'rgba(255,255,255,0.3)', -0.35);
        c.fillStyle = alpha(p.c, 0.75); for (const [x, y, r] of [[22, -52, 5], [30, -36, 3.4], [-28, -30, 4], [10, -66, 3], [-6, -46, 2.6]]) { c.beginPath(); c.arc(x, y + hb * 0.5, r, 0, TAU); c.fill(); }
      }, 3);
      for (const s of [-1, 1]) {
        c.beginPath(); c.ellipse(s * 17, -17, 9.5, 8.4, 0, 0, TAU); c.fillStyle = '#ffe66b'; c.fill(); c.strokeStyle = L; c.lineWidth = 2.6; c.stroke();
        c.beginPath(); c.ellipse(s * 17 - s * 1.6, -16, 2.6, 6, 0, 0, TAU); c.fillStyle = '#1b0a12'; c.fill();
        dot(c, s * 17 - s * 4, -20, 1.6, '#fff');
        c.lineWidth = 5; c.beginPath(); c.moveTo(s * 31, -31); c.lineTo(s * 6.5, -23.5); c.stroke();
      }
      c.strokeStyle = L; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-9, 1.6); c.quadraticCurveTo(0, -4.4, 9, 1.6); c.stroke();
    } },
    anglerlord: { ext: [92, 86], pal: P('#3a2f6e', '#7d70c0', '#7dfcff', '#0c0820', '#7dfcff'), draw(c, p, t) {
      const lw = Art.LW; Art.LW = 1.2; c.save(); c.translate(-4, 10); c.scale(2.85, 2.85);
      draw.angler(c, p, t, { lure: 15 });
      // glowing veins and extra spines
      c.strokeStyle = alpha(p.c, 0.6); c.lineWidth = 0.7;
      for (const pts of [[-13, -2, -9, 1, -11, 5, -7, 8], [-3, -11, -1, -7, -4, -4], [-15, 6, -11, 9, -8, 13]]) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); }
      c.restore(); Art.LW = lw;
    } },
  };
  Art.bossFrames = 8;
  Art.boss = function (id, frame) {
    return Art.get('boss:' + id + ':' + frame, () => { const b = BOSS[id]; return Art.mk(b.ext[0], b.ext[1], (c) => b.draw(c, b.pal, frame / Art.bossFrames), 0.75); });
  };
  Art.drawBoss = (c, id, t) => BOSS[id].draw(c, BOSS[id].pal, t);
  Art.bossExt = (id) => BOSS[id].ext;

  // ---------------------------------------------------------------- sheet for checking the art
  window.SHEETS = window.SHEETS || {};
  SHEETS.enemies = function (c, W, H) {
    const types = Object.keys(EXT);
    types.forEach((type, r) => {
      const y = 44 + r * 76;
      c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.fillText(type, 6, y - 26);
      for (let v = 0; v < 4; v++) {
        if (v === 3) { c.fillStyle = '#232a5c'; c.fillRect(70 + v * 150 - 70, y - 38, 150, 76); }
        c.save(); c.translate(70 + v * 150, y); c.scale(2.2, 2.2); draw[type](c, PALS[type][v], 0.15); c.restore();
      }
      for (let f = 0; f < 6; f++) { const sp = Art.enemy(type, 0, f); c.drawImage(sp.cv, 700 + f * 80 - sp.hw * 1.24, y - sp.hh * 1.24, sp.w * 1.24, sp.h * 1.24); }
      const fl = Art.flip(Art.enemy(type, 1, 2)); c.drawImage(fl.cv, 1220 - fl.hw * 1.24, y - fl.hh * 1.24, fl.w * 1.24, fl.h * 1.24);
      const wh = Art.tinted(Art.enemy(type, 0, 2)); c.drawImage(wh.cv, 1320 - wh.hw * 1.24, y - wh.hh * 1.24, wh.w * 1.24, wh.h * 1.24);
      const bg = Art.enemy(type, 2, 1, true); c.drawImage(bg.cv, 1420 - bg.hw * 1.24 * 1.85, y - bg.hh * 1.24 * 1.85 * 0.5 - 20, bg.w * 1.24 * 1.85 * 0.6, bg.h * 1.24 * 1.85 * 0.6);
    });
  };
  SHEETS.bosses = function (c, W, H) {
    let x = 190;
    for (const id of Object.keys(BOSS)) {
      c.save(); c.translate(x, 250); c.scale(2, 2); BOSS[id].draw(c, BOSS[id].pal, 0.2); c.restore();
      for (let f = 0; f < 4; f++) { const sp = Art.boss(id, f * 2); c.drawImage(sp.cv, x - 150 + f * 100 - sp.hw * 0.6, 560 - sp.hh * 0.6, sp.w * 0.6, sp.h * 0.6); }
      const sp = Art.boss(id, 3); c.drawImage(sp.cv, x - sp.hw * 1.24, 760 - sp.hh * 1.24, sp.w * 1.24, sp.h * 1.24);
      x += 375;
    }
  };
})();
