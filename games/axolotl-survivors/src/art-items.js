// Pickups, weapon sprites, effects and the icons used on cards and in the menus.
(function () {
  const AX = window.AX, Art = AX.Art, TAU = Math.PI * 2;
  const { blob, ell, shape, dot, oval, line, curve, lighten, darken, alpha, mix, mk } = Art;
  const INK = '#2b1a3a';

  function sphere(c, x, y, r, col, L, lw) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, lighten(col, 0.75)); g.addColorStop(0.45, col); g.addColorStop(1, darken(col, 0.28));
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill();
    if (L) { c.strokeStyle = L; c.lineWidth = lw || 1.4; c.stroke(); }
    oval(c, x - r * 0.36, y - r * 0.42, r * 0.3, r * 0.18, 'rgba(255,255,255,0.9)', -0.6);
  }
  function star(c, x, y, n, ro, ri, rot) {
    for (let i = 0; i < n * 2; i++) { const a = (rot || 0) + (i / (n * 2)) * TAU - Math.PI / 2, r = i % 2 ? ri : ro; if (i) c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath();
  }
  function heartPath(c, x, y, s) {
    c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.2, x, y - s * 0.45); c.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); c.closePath();
  }
  function softGlow(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, alpha(col, a == null ? 0.7 : a)); g.addColorStop(1, alpha(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  Object.assign(Art, { sphere, starPath: star, heartPath, softGlow });

  // ---------------------------------------------------------------- pickups
  const PEARL = ['#58c8ff', '#5fe08a', '#ff7ad1', '#ffd24a'];
  const draws = {
    pearl0: [7, 7, (c) => sphere(c, 0, 0, 4.2, PEARL[0], '#14426e', 1.3)],
    pearl1: [8, 8, (c) => sphere(c, 0, 0, 5.3, PEARL[1], '#135a2e', 1.4)],
    pearl2: [10, 10, (c) => { softGlow(c, 0, 0, 10, PEARL[2], 0.5); sphere(c, 0, 0, 6.5, PEARL[2], '#6e1650', 1.5); }],
    pearl3: [13, 13, (c) => { softGlow(c, 0, 0, 13, PEARL[3], 0.6); sphere(c, 0, 0, 8, PEARL[3], '#6e4404', 1.6); }],
    coin: [8, 8, (c) => {
      shape(c, (c) => c.arc(0, 0, 6, 0, TAU), '#ffc928', '#7a4a05', (c) => { oval(c, 0, 0, 4.2, 4.2, '#ffe36e'); oval(c, -2, -2.6, 3, 1.2, 'rgba(255,255,255,0.8)', -0.6); }, 1.5);
      c.beginPath(); star(c, 0, 0.2, 5, 2.6, 1.15); c.fillStyle = '#f2a516'; c.fill();
    }],
    heart: [10, 10, (c) => { softGlow(c, 0, 0, 10, '#ff5a7a', 0.45); shape(c, (c) => heartPath(c, 0, 0, 6.2), '#ff3d62', '#6e0f24', (c) => { oval(c, -2.6, -2.6, 2, 1.2, 'rgba(255,255,255,0.75)', -0.5); }, 1.6); }],
    magnet: [11, 11, (c) => {
      c.save(); c.rotate(-0.5);
      softGlow(c, 0, 0, 11, '#7dfcff', 0.4);
      c.beginPath(); c.arc(0, -1, 5, Math.PI, 0); c.lineTo(5, 5.5); c.moveTo(-5, -1); c.lineTo(-5, 5.5);
      c.strokeStyle = '#4a0d1a'; c.lineWidth = 6.4; c.lineCap = 'butt'; c.stroke(); c.strokeStyle = '#ff3d4d'; c.lineWidth = 3.8; c.stroke();
      for (const s of [-1, 1]) { c.fillStyle = '#4a0d1a'; c.fillRect(s * 5 - 3.2, 3.4, 6.4, 4.6); c.fillStyle = '#e8eef6'; c.fillRect(s * 5 - 1.9, 4, 3.8, 2.8); }
      c.restore();
    }],
    bomb: [11, 12, (c) => {
      softGlow(c, 0, 1, 11, '#ffb347', 0.4);
      line(c, [2.6, -5, 4.6, -8.6, 6.6, -8], '#5a3a1a', 1.8);
      c.beginPath(); star(c, 7, -8.4, 6, 3, 1.2); c.fillStyle = '#ffe14d'; c.fill();
      sphere(c, 0, 1.5, 6.6, '#4a4a66', '#151526', 1.6);
      c.fillStyle = '#151526'; c.fillRect(-0.4, -6.6, 4.6, 2.8);
    }],
  };
  Art.pickup = (name) => Art.get('pk:' + name, () => { const d = draws[name]; return mk(d[0], d[1], d[2]); });
  Art.pearlTier = (v) => (v >= 25 ? 3 : v >= 8 ? 2 : v >= 2.5 ? 1 : 0);
  Art.pearlColors = PEARL;

  // Treasure chest. tier 1 wood, 2 silver, 3 gold. open: lid up with light pouring out.
  Art.drawChest = function (c, tier, open) {
    const wood = tier >= 3 ? '#d9483a' : tier === 2 ? '#4f8fd6' : '#b06a32', band = tier >= 3 ? '#ffd24a' : tier === 2 ? '#e3ecf6' : '#ffc94a', L = '#3a1c0c';
    if (open) {
      const g = c.createLinearGradient(0, -34, 0, -4); g.addColorStop(0, 'rgba(255,240,150,0)'); g.addColorStop(1, 'rgba(255,240,150,0.9)');
      c.fillStyle = g; c.beginPath(); c.moveTo(-12, -4); c.lineTo(-22, -36); c.lineTo(22, -36); c.lineTo(12, -4); c.closePath(); c.fill();
      shape(c, (c) => { c.moveTo(-14, -6); c.lineTo(-12, -19); c.quadraticCurveTo(0, -25, 12, -19); c.lineTo(14, -6); c.closePath(); }, darken(wood, 0.25), L, (c) => { c.fillStyle = band; c.fillRect(-3, -26, 6, 22); });
      oval(c, 0, -4, 12.5, 3.6, '#ffe36e'); for (const [x, y] of [[-6, -5.5], [4, -6.4], [0, -3.4], [8, -4]]) dot(c, x, y, 2.2, '#ffc928');
    }
    shape(c, (c) => { c.moveTo(-14, -4); c.lineTo(14, -4); c.lineTo(13, 11); c.lineTo(-13, 11); c.closePath(); }, wood, L, (c) => {
      c.fillStyle = darken(wood, 0.18); c.fillRect(-14, 6, 28, 6);
      c.fillStyle = band; c.fillRect(-3.2, -5, 6.4, 17); c.fillRect(-15, -4.6, 30, 2.6);
    });
    if (!open) {
      shape(c, (c) => { c.moveTo(-15, -4); c.lineTo(-14, -11); c.quadraticCurveTo(0, -18.5, 14, -11); c.lineTo(15, -4); c.closePath(); }, lighten(wood, 0.1), L, (c) => {
        c.fillStyle = band; c.fillRect(-3.2, -19, 6.4, 16); c.fillRect(-16, -6.4, 32, 2.6);
        oval(c, -7, -11.5, 4.6, 1.5, 'rgba(255,255,255,0.35)', -0.3);
      });
    }
    shape(c, (c) => { c.rect(-3.4, -5.6, 6.8, 7.2); }, '#ffe36e', L, null, 1.5);
    dot(c, 0, -2.4, 1.3, L);
  };
  Art.chest = (tier, open) => Art.get('chest:' + tier + ':' + (open ? 1 : 0), () => mk(26, 40, (c) => { c.translate(0, 12); Art.drawChest(c, tier, open); }));

  // ---------------------------------------------------------------- weapon sprites
  function drawBubble(c, r, tint) {
    const g = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, alpha(tint, 0.22)); g.addColorStop(1, alpha(tint, 0.6));
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = Math.max(1.1, r * 0.13); c.stroke();
    c.beginPath(); c.arc(0, 0, r + 0.9, 0, TAU); c.strokeStyle = alpha(darken(tint, 0.45), 0.55); c.lineWidth = 0.9; c.stroke();
    c.beginPath(); c.arc(0, 0, r * 0.62, Math.PI * 1.08, Math.PI * 1.5); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.2, r * 0.17); c.stroke();
    dot(c, r * 0.38, r * 0.42, r * 0.1, 'rgba(255,255,255,0.9)');
  }
  function drawScallop(c, r) {
    const L = '#6a2a3c';
    shape(c, (c) => { c.moveTo(-r * 0.36, r * 0.86); c.lineTo(-r * 1.02, -r * 0.1); c.bezierCurveTo(-r * 0.86, -r * 1.1, r * 0.86, -r * 1.1, r * 1.02, -r * 0.1); c.lineTo(r * 0.36, r * 0.86); c.closePath(); }, '#ffb0a0', L, (c) => {
      c.strokeStyle = '#ff7d8a'; c.lineWidth = r * 0.16;
      for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * r * 0.07, r * 0.8); c.lineTo(i * r * 0.44, -r * 0.95); c.stroke(); }
      oval(c, -r * 0.4, -r * 0.5, r * 0.32, r * 0.14, 'rgba(255,255,255,0.6)', -0.6);
    }, 1.6);
    shape(c, (c) => { c.rect(-r * 0.46, r * 0.66, r * 0.92, r * 0.34); }, '#ffd9c8', L, null, 1.4);
  }
  function drawStarfish(c, r, col, L, hot) {
    if (hot) softGlow(c, 0, 0, r * 1.9, '#ffe14d', 0.75);
    shape(c, (c) => {
      for (let i = 0; i < 5; i++) {
        const a0 = (i / 5) * TAU - Math.PI / 2, a1 = a0 + TAU / 10, a2 = a0 + TAU / 5;
        const x0 = Math.cos(a0) * r, y0 = Math.sin(a0) * r, xm = Math.cos(a1) * r * 0.46, ym = Math.sin(a1) * r * 0.46, x2 = Math.cos(a2) * r, y2 = Math.sin(a2) * r;
        if (i === 0) c.moveTo(x0, y0);
        c.quadraticCurveTo(Math.cos(a0 + 0.2) * r * 0.78, Math.sin(a0 + 0.2) * r * 0.78, xm, ym);
        c.quadraticCurveTo(Math.cos(a2 - 0.2) * r * 0.78, Math.sin(a2 - 0.2) * r * 0.78, x2, y2);
      }
      c.closePath();
    }, col, L, (c) => {
      c.fillStyle = lighten(col, 0.45);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; dot(c, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.09, lighten(col, 0.5)); }
      dot(c, 0, 0, r * 0.14, lighten(col, 0.5));
    }, 1.7);
  }
  function drawTrident(c, big) {
    const gold = big ? '#7df2ff' : '#ffd24a', L = big ? '#0c3a5e' : '#6a3c04';
    if (big) softGlow(c, 6, 0, 20, '#7df2ff', 0.5);
    shape(c, (c) => { c.rect(-17, -1.3, 24, 2.6); }, big ? '#d8fbff' : '#d99a2a', L, null, 1.5);
    shape(c, (c) => {
      c.moveTo(5, -1.8); c.lineTo(8, -7); c.lineTo(13, -7.6); c.lineTo(11, -5.4); c.lineTo(15, -5.4); c.lineTo(10, -3); c.lineTo(11, -1.6);
      c.lineTo(15, -2.4); c.lineTo(19, 0); c.lineTo(15, 2.4); c.lineTo(11, 1.6);
      c.lineTo(10, 3); c.lineTo(15, 5.4); c.lineTo(11, 5.4); c.lineTo(13, 7.6); c.lineTo(8, 7); c.lineTo(5, 1.8); c.closePath();
    }, gold, L, (c) => { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(4, -8, 16, 5); }, 1.5);
    dot(c, -17, 0, 2.1, gold); c.beginPath(); c.arc(-17, 0, 2.1, 0, TAU); c.strokeStyle = L; c.lineWidth = 1.3; c.stroke();
  }
  function drawMine(c, hot) {
    const base = hot ? '#e8703a' : '#5a6178', L = '#161826';
    c.fillStyle = base; c.strokeStyle = L; c.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) { c.save(); c.rotate((i / 8) * TAU); c.beginPath(); c.rect(7, -1.7, 4.6, 3.4); c.fill(); c.stroke(); c.restore(); }
    sphere(c, 0, 0, 8.4, base, L, 1.6);
  }
  function drawInkBlob(c) {
    shape(c, (c) => blob(c, [0, -8, 6.5, -5.6, 8.6, 1, 4.6, 7, -3, 8, -8, 3, -7.4, -4.6]), '#2a1846', '#0c0618', (c) => { oval(c, -2.6, -3.6, 3, 1.5, 'rgba(190,150,255,0.75)', -0.5); }, 1.5);
  }
  function drawSwordfish(c, gold) {
    const a = gold ? '#ffcf3a' : '#4f8fe0', b = gold ? '#fff3b0' : '#dff0ff', f = gold ? '#f29a1c' : '#2a5cb8', L = gold ? '#6a3c04' : '#0e2452';
    if (gold) softGlow(c, 0, 0, 30, '#ffe14d', 0.45);
    shape(c, (c) => { c.moveTo(-17, -1.6); c.lineTo(-27, -10); c.quadraticCurveTo(-23.6, 0, -27, 9); c.lineTo(-17, 1.6); c.closePath(); }, f, L);
    shape(c, (c) => { c.moveTo(-10, -5); c.quadraticCurveTo(-6, -17, 6.6, -15); c.quadraticCurveTo(4, -9, 7, -5.4); c.closePath(); }, f, L);
    shape(c, (c) => { c.moveTo(-18, 0); c.quadraticCurveTo(-8, -8.4, 8, -5.6); c.quadraticCurveTo(16, -4, 20, -1.2); c.lineTo(38, -0.3); c.lineTo(20, 1.6); c.quadraticCurveTo(10, 6.4, -6, 5.6); c.quadraticCurveTo(-13, 4.6, -18, 0); c.closePath(); }, a, L, (c) => {
      c.fillStyle = b; c.beginPath(); c.moveTo(-18, 1); c.quadraticCurveTo(0, 2, 22, 0.6); c.lineTo(22, 8); c.lineTo(-18, 8); c.closePath(); c.fill();
    });
    shape(c, (c) => { c.moveTo(0, 3.6); c.quadraticCurveTo(-3, 9, -8, 10.6); c.quadraticCurveTo(-6.6, 6, -5.6, 3.6); c.closePath(); }, f, L, null, 1.5);
    dot(c, 13, -2, 1.9, '#fff'); dot(c, 13.5, -1.9, 1.1, '#10141f');
    c.strokeStyle = L; c.lineWidth = 1.5; c.beginPath(); c.moveTo(9, -4.6); c.lineTo(15, -3.2); c.stroke();
  }
  function drawWhirl(c, r, deep) {
    const col = deep ? '#3a8bff' : '#ffffff';
    softGlow(c, 0, 0, r, deep ? '#2a6cff' : '#bff4ff', deep ? 0.3 : 0.22);
    c.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      for (let k = 0; k < 26; k++) {
        const s0 = k / 26, s1 = (k + 1) / 26, a0 = arm * (TAU / 3) + s0 * 4.2, a1 = arm * (TAU / 3) + s1 * 4.2, r0 = r * (0.12 + 0.84 * s0), r1 = r * (0.12 + 0.84 * s1);
        c.beginPath(); c.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); c.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
        c.strokeStyle = alpha(col, 0.55 * Math.sin(Math.PI * s0) + 0.05); c.lineWidth = 1 + 3.4 * Math.sin(Math.PI * s0); c.stroke();
      }
    }
    c.beginPath(); c.arc(0, 0, r * 0.97, 0, TAU); c.strokeStyle = alpha(col, 0.28); c.lineWidth = 1.6; c.stroke();
  }
  function drawInkCloud(c, r) {
    const pts = [[0, 0, 0.62], [-0.42, -0.2, 0.44], [0.4, -0.26, 0.46], [0.3, 0.38, 0.44], [-0.34, 0.36, 0.42], [0, -0.52, 0.36], [0.62, 0.08, 0.3], [-0.64, 0.06, 0.3], [0.02, 0.6, 0.32]];
    c.fillStyle = 'rgba(20,10,40,0.5)'; for (const [x, y, k] of pts) { c.beginPath(); c.arc(x * r, y * r, k * r + 2, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(52,30,92,0.62)'; for (const [x, y, k] of pts) { c.beginPath(); c.arc(x * r, y * r, k * r, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(96,62,150,0.42)'; for (const [x, y, k] of pts) { c.beginPath(); c.arc(x * r - k * r * 0.22, y * r - k * r * 0.25, k * r * 0.55, 0, TAU); c.fill(); }
  }
  const WS = {
    bubble: () => mk(12, 12, (c) => drawBubble(c, 10, '#7fdcff')),
    bubbleBig: () => mk(12, 12, (c) => drawBubble(c, 10, '#ff9ae6')),
    shell: () => mk(13, 13, (c) => drawScallop(c, 10)),
    pearlOrb: () => mk(20, 20, (c) => { softGlow(c, 0, 0, 20, '#ffd9f4', 0.7); sphere(c, 0, 0, 12, '#ffe9f6', '#8a4a7a', 1.7); }),
    star: () => mk(14, 14, (c) => drawStarfish(c, 12, '#ff9a3d', '#7a3408')),
    comet: () => mk(24, 24, (c) => drawStarfish(c, 12, '#fff27a', '#a85a00', true)),
    trident: () => mk(22, 10, (c) => drawTrident(c, false)),
    tridentBig: () => mk(28, 22, (c) => drawTrident(c, true)),
    mine: () => mk(13, 13, (c) => drawMine(c, false)),
    mineHot: () => mk(13, 13, (c) => drawMine(c, true)),
    ink: () => mk(11, 11, (c) => drawInkBlob(c)),
    sword: () => mk(40, 19, (c) => drawSwordfish(c, false)),
    swordGold: () => mk(42, 32, (c) => drawSwordfish(c, true)),
    whirl: () => mk(66, 66, (c) => drawWhirl(c, 64, false), 0.6),
    whirlDeep: () => mk(66, 66, (c) => drawWhirl(c, 64, true), 0.6),
    inkCloud: () => mk(56, 56, (c) => drawInkCloud(c, 50), 0.6),
    inkCloudBig: () => mk(56, 56, (c) => { drawInkCloud(c, 50); softGlow(c, 0, 0, 44, '#b45cff', 0.25); }, 0.6),
    // enemy shots: 0 = spike, 1 = orb
    eshot0: () => mk(9, 6, (c) => { shape(c, (c) => { c.moveTo(-7, -3.2); c.lineTo(8, 0); c.lineTo(-7, 3.2); c.closePath(); }, '#fff2a8', '#7a2a05', null, 1.5); }),
    eshot1: () => mk(13, 13, (c) => { softGlow(c, 0, 0, 13, '#ff3d7a', 0.7); c.beginPath(); c.arc(0, 0, 6.6, 0, TAU); c.fillStyle = '#ff3d7a'; c.fill(); c.strokeStyle = '#4a0520'; c.lineWidth = 1.6; c.stroke(); dot(c, 0, 0, 3.6, '#ffd0e0'); dot(c, -1.2, -1.4, 1.4, '#fff'); }),
    shadow: () => mk(20, 8, (c) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 20); g.addColorStop(0, 'rgba(8,30,60,0.42)'); g.addColorStop(0.6, 'rgba(8,30,60,0.26)'); g.addColorStop(1, 'rgba(10,30,60,0)'); c.scale(1, 0.4); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); }, 0.5),
    glow: () => mk(32, 32, (c) => softGlow(c, 0, 0, 32, '#ffffff', 1), 0.5),
  };
  Art.weapon = (name) => Art.get('w:' + name, WS[name]);
  Art.drawSwordfish = drawSwordfish; Art.drawTrident = drawTrident; Art.drawStarfish = drawStarfish; Art.drawBubble = drawBubble; Art.drawScallop = drawScallop; Art.drawMine = drawMine;

  // ---------------------------------------------------------------- icons (drawn in a -32..32 box)
  const I = {
    bubble(c) { c.save(); c.translate(-8, 6); drawBubble(c, 17, '#7fdcff'); c.restore(); c.save(); c.translate(15, -12); drawBubble(c, 10, '#7fdcff'); c.restore(); c.save(); c.translate(17, 14); drawBubble(c, 6, '#7fdcff'); c.restore(); },
    shell(c) { c.save(); c.translate(0, 2); drawScallop(c, 23); c.restore(); },
    star(c) { c.save(); c.rotate(0.2); drawStarfish(c, 26, '#ff9a3d', '#7a3408'); c.restore(); },
    zap(c) { softGlow(c, 0, 0, 30, '#ffe14d', 0.45); shape(c, (c) => { c.moveTo(6, -27); c.lineTo(-15, 4); c.lineTo(-2, 4); c.lineTo(-8, 27); c.lineTo(16, -6); c.lineTo(3, -6); c.closePath(); }, '#ffe14d', '#7a4a05', (c) => { c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(6, -27); c.lineTo(-15, 4); c.lineTo(-8, 4); c.lineTo(8, -20); c.closePath(); c.fill(); }, 2.6); },
    trident(c) { c.save(); c.rotate(-Math.PI / 4); c.scale(1.5, 1.5); drawTrident(c, false); c.restore(); },
    mine(c) { c.save(); c.scale(2.1, 2.1); drawMine(c, false); c.restore(); dot(c, 0, 0, 4.4, '#ff3d4d'); dot(c, -1.2, -1.4, 1.5, '#ffd0d0'); },
    whirl(c) { c.save(); c.scale(0.42, 0.42); softGlow(c, 0, 0, 66, '#3aa0ff', 0.6); drawWhirl(c, 64, false); c.restore(); c.strokeStyle = '#1a66c8'; c.lineWidth = 3.4; for (let arm = 0; arm < 3; arm++) { c.beginPath(); for (let k = 0; k <= 16; k++) { const s = k / 16, a = arm * (TAU / 3) + s * 3.6, r = 3 + 21 * s; if (k) c.lineTo(Math.cos(a) * r, Math.sin(a) * r); else c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); } c.strokeStyle = '#dff6ff'; c.lineWidth = 1.5; for (let arm = 0; arm < 3; arm++) { c.beginPath(); for (let k = 0; k <= 16; k++) { const s = k / 16, a = arm * (TAU / 3) + s * 3.6, r = 3 + 21 * s; if (k) c.lineTo(Math.cos(a) * r, Math.sin(a) * r); else c.moveTo(Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); } },
    ink(c) { c.fillStyle = '#2a1846'; for (const [x, y, r] of [[-20, 14, 5], [19, 17, 4], [22, -10, 3.4], [-17, -17, 3]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.save(); c.scale(2.5, 2.5); drawInkBlob(c); c.restore(); },
    sonar(c) { c.lineCap = 'round'; for (const [r, w, a] of [[25, 4.4, 0.45], [17, 4.4, 0.75], [9, 4.4, 1]]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = '#0e4660'; c.lineWidth = w + 2.6; c.globalAlpha = a; c.stroke(); c.strokeStyle = '#7df2ff'; c.lineWidth = w; c.stroke(); } c.globalAlpha = 1; dot(c, 0, 0, 3.6, '#fff'); },
    sword(c) { c.save(); c.rotate(-0.5); c.translate(-5, 0); c.scale(0.92, 0.92); drawSwordfish(c, false); c.restore(); },
    // passives
    tooth(c) { shape(c, (c) => { c.moveTo(-17, -17); c.quadraticCurveTo(0, -25, 17, -17); c.quadraticCurveTo(15, 6, 0, 25); c.quadraticCurveTo(-15, 6, -17, -17); c.closePath(); }, '#fffdf2', INK, (c) => { c.fillStyle = '#d8d2c0'; c.beginPath(); c.moveTo(4, -24); c.quadraticCurveTo(16, 0, 0, 25); c.lineTo(20, 25); c.lineTo(20, -24); c.closePath(); c.fill(); c.fillStyle = '#ff9aa8'; c.fillRect(-20, -26, 40, 9); }, 2.6); },
    clock(c) { shape(c, (c) => c.arc(0, 2, 21, 0, TAU), '#e8fbff', INK, (c) => { c.strokeStyle = '#2fb8d8'; c.lineWidth = 5; c.beginPath(); c.arc(0, 2, 18, 0, TAU); c.stroke(); }, 2.6); c.fillStyle = '#2fb8d8'; c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.rect(-4.6, -27, 9.2, 6); c.fill(); c.stroke(); line(c, [0, 2, 0, -9], INK, 3); line(c, [0, 2, 8, 6], INK, 3); dot(c, 0, 2, 2.4, '#ff4d6d'); },
    bigbubble(c) { drawBubble(c, 23, '#7fdcff'); c.strokeStyle = '#fff'; c.lineWidth = 4.6; c.beginPath(); c.moveTo(-8, 3); c.lineTo(8, 3); c.moveTo(0, -5); c.lineTo(0, 11); c.stroke(); },
    flippers(c) { c.save(); c.rotate(-0.5); shape(c, (c) => { c.moveTo(-7, -25); c.quadraticCurveTo(0, -29, 7, -25); c.lineTo(9, -6); c.quadraticCurveTo(21, 14, 17, 26); c.quadraticCurveTo(0, 31, -17, 26); c.quadraticCurveTo(-21, 14, -9, -6); c.closePath(); }, '#3fd17a', INK, (c) => { c.strokeStyle = '#1f9a52'; c.lineWidth = 2.6; for (const x of [-8, 0, 8]) { c.beginPath(); c.moveTo(x * 0.5, -2); c.lineTo(x * 1.3, 25); c.stroke(); } c.fillStyle = '#b8ffd0'; c.fillRect(-10, -27, 20, 8); }, 2.6); c.restore(); },
    heart(c) { shape(c, (c) => heartPath(c, 0, 0, 21), '#ff3d62', INK, (c) => { oval(c, -9, -9, 7, 4, 'rgba(255,255,255,0.7)', -0.5); c.fillStyle = 'rgba(160,10,50,0.35)'; c.beginPath(); c.arc(14, 10, 16, 0, TAU); c.fill(); }, 2.6); },
    kelp(c) { for (const [x, s, col] of [[-9, 1, '#2f9e58'], [8, -1, '#4fd17a']]) shape(c, (c) => { c.moveTo(x - 4, 26); c.bezierCurveTo(x - 16 * s, 12, x + 14 * s, -4, x - 2 * s, -26); c.bezierCurveTo(x + 22 * s, -6, x - 6 * s, 12, x + 6, 26); c.closePath(); }, col, INK, (c) => { c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 24); c.bezierCurveTo(x - 8 * s, 10, x + 12 * s, -6, x, -20); c.stroke(); }, 2.6); },
    scale(c) { shape(c, (c) => { c.moveTo(0, -25); c.lineTo(21, -17); c.quadraticCurveTo(21, 12, 0, 26); c.quadraticCurveTo(-21, 12, -21, -17); c.closePath(); }, '#a8b4c8', INK, (c) => { c.fillStyle = '#7c889e'; c.fillRect(0, -30, 30, 60); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2.4; for (const y of [-8, 2, 12]) { c.beginPath(); c.arc(-9, y, 6, 0.2, Math.PI - 0.2); c.stroke(); c.beginPath(); c.arc(9, y, 6, 0.2, Math.PI - 0.2); c.stroke(); } }, 2.6); },
    magnet(c) { c.save(); c.rotate(-0.5); c.lineCap = 'butt'; c.beginPath(); c.arc(0, -4, 14, Math.PI, 0); c.lineTo(14, 16); c.moveTo(-14, -4); c.lineTo(-14, 16); c.strokeStyle = INK; c.lineWidth = 16; c.stroke(); c.strokeStyle = '#ff3d4d'; c.lineWidth = 11; c.stroke(); for (const s of [-1, 1]) { c.fillStyle = INK; c.fillRect(s * 14 - 8, 10, 16, 13); c.fillStyle = '#eef3fa'; c.fillRect(s * 14 - 5.5, 12, 11, 8.6); } c.restore(); },
    wise(c) { softGlow(c, 0, 0, 30, '#58c8ff', 0.5); sphere(c, 0, 0, 19, '#58c8ff', INK, 2.6); c.beginPath(); star(c, 3, 3, 5, 9, 4); c.fillStyle = '#fff'; c.fill(); },
    goldfin(c) { shape(c, (c) => { c.moveTo(-22, 22); c.quadraticCurveTo(-18, -14, 14, -26); c.quadraticCurveTo(8, -6, 22, 22); c.quadraticCurveTo(0, 14, -22, 22); c.closePath(); }, '#ffc928', '#6a3c04', (c) => { c.strokeStyle = '#f29a1c'; c.lineWidth = 2.6; for (const k of [0.25, 0.5, 0.75]) { c.beginPath(); c.moveTo(-22 + 44 * k, 20); c.quadraticCurveTo(-8 + 20 * k, 0, 10, -22); c.stroke(); } c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(-12, 6, 7, 0, TAU); c.fill(); }, 2.6); },
    twin(c) { for (const [r, col] of [[0.5, '#ff9fc8'], [-0.5, '#ff6fae']]) { c.save(); c.translate(0, 18); c.rotate(r); shape(c, (c) => { c.moveTo(-5, 2); c.bezierCurveTo(-16, -14, -12, -34, 0, -44); c.bezierCurveTo(12, -34, 16, -14, 5, 2); c.closePath(); }, col, '#7a1f4d', (c) => { c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, -2); c.lineTo(0, -34); c.stroke(); }, 2.6); c.restore(); } },
    // menu and filler icons
    coin(c) { shape(c, (c) => c.arc(0, 0, 23, 0, TAU), '#ffc928', '#6a3c04', (c) => { oval(c, 0, 0, 16.5, 16.5, '#ffe36e'); oval(c, -8, -10, 10, 4, 'rgba(255,255,255,0.8)', -0.6); }, 2.8); c.beginPath(); star(c, 0, 1, 5, 11, 4.8); c.fillStyle = '#f2a516'; c.fill(); },
    snack(c) { shape(c, (c) => { c.moveTo(-20, 6); c.quadraticCurveTo(-22, -18, 0, -20); c.quadraticCurveTo(22, -18, 20, 6); c.quadraticCurveTo(0, 16, -20, 6); c.closePath(); }, '#ffa24a', INK, (c) => { c.strokeStyle = '#ff7a2a'; c.lineWidth = 3; for (const x of [-10, 0, 10]) { c.beginPath(); c.moveTo(x, -20); c.lineTo(x * 1.2, 12); c.stroke(); } oval(c, -8, -12, 7, 3, 'rgba(255,255,255,0.5)', -0.3); }, 2.6); shape(c, (c) => { c.moveTo(-23, 5); c.quadraticCurveTo(0, 15, 23, 5); c.lineTo(22, 16); c.quadraticCurveTo(0, 27, -22, 16); c.closePath(); }, '#fffdf2', INK, null, 2.6); c.fillStyle = '#2f9e58'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.rect(-6, 4, 12, 20); c.fill(); c.stroke(); },
    pouch(c) { shape(c, (c) => { c.moveTo(-8, -14); c.quadraticCurveTo(-26, 4, -18, 20); c.quadraticCurveTo(0, 29, 18, 20); c.quadraticCurveTo(26, 4, 8, -14); c.closePath(); }, '#c98a4a', INK, (c) => { c.fillStyle = 'rgba(90,40,10,0.3)'; c.fillRect(4, -20, 30, 60); }, 2.6); shape(c, (c) => { c.moveTo(-12, -24); c.lineTo(12, -24); c.lineTo(8, -14); c.lineTo(-8, -14); c.closePath(); }, '#e0a460', INK, null, 2.6); line(c, [-10, -14, 10, -14], '#ffe36e', 3.4); c.beginPath(); star(c, 0, 6, 5, 9, 4); c.fillStyle = '#ffe36e'; c.fill(); },
    dash(c) { c.lineCap = 'round'; for (const [y, x0, w] of [[-13, -24, 0.5], [0, -27, 0.8], [13, -24, 0.5]]) line(c, [x0, y, x0 + 18, y], alpha('#ffffff', w), 4.4); shape(c, (c) => { c.moveTo(-6, -16); c.lineTo(8, -16); c.lineTo(25, 0); c.lineTo(8, 16); c.lineTo(-6, 16); c.lineTo(9, 0); c.closePath(); }, '#7df2ff', '#0c3a5e', null, 2.6); },
    reroll(c) {
      c.lineCap = 'round';
      for (const rot of [0, Math.PI]) {
        c.save(); c.rotate(rot);
        for (const [col, w] of [[INK, 10], ['#7df2ff', 5.6]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, 17, -2.75, -0.55); c.stroke(); }
        shape(c, (c) => { c.moveTo(8.5, -24); c.lineTo(24.5, -13); c.lineTo(7, -5.5); c.closePath(); }, '#7df2ff', INK, null, 2.4);
        c.restore();
      }
    },
    revive(c) { for (const s of [-1, 1]) shape(c, (c) => { c.moveTo(s * 8, -2); c.quadraticCurveTo(s * 20, -24, s * 30, -18); c.quadraticCurveTo(s * 28, -4, s * 14, 8); c.closePath(); }, '#fff', INK, (c) => { c.strokeStyle = '#cfe6ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(s * 12, 0); c.lineTo(s * 26, -14); c.stroke(); }, 2.4); shape(c, (c) => heartPath(c, 0, 4, 15), '#ff3d62', INK, (c) => { oval(c, -6, -3, 5, 3, 'rgba(255,255,255,0.7)', -0.5); }, 2.6); },
    lock(c) { c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.arc(0, -6, 11, Math.PI, 0); c.stroke(); c.strokeStyle = '#c8d2e0'; c.lineWidth = 4.6; c.stroke(); shape(c, (c) => { c.rect(-17, -6, 34, 28); }, '#ffc928', INK, (c) => { c.fillStyle = '#f2a516'; c.fillRect(-17, 10, 34, 12); }, 2.6); dot(c, 0, 6, 4, INK); c.fillStyle = INK; c.fillRect(-1.6, 6, 3.2, 8); },
    gift(c) { shape(c, (c) => c.rect(-20, -6, 40, 28), '#ff5a8a', INK, (c) => { c.fillStyle = '#ffe14d'; c.fillRect(-5, -8, 10, 32); c.fillStyle = 'rgba(120,10,50,0.3)'; c.fillRect(-20, 14, 40, 10); }, 2.6); shape(c, (c) => c.rect(-23, -14, 46, 10), '#ff7aa2', INK, (c) => { c.fillStyle = '#ffe14d'; c.fillRect(-5, -16, 10, 14); }, 2.6); for (const s of [-1, 1]) shape(c, (c) => { c.moveTo(0, -14); c.bezierCurveTo(s * 4, -30, s * 22, -28, s * 14, -18); c.bezierCurveTo(s * 10, -14, s * 4, -14, 0, -14); c.closePath(); }, '#ffe14d', INK, null, 2.4); },
    quest(c) { shape(c, (c) => { c.moveTo(-18, -24); c.lineTo(18, -24); c.lineTo(18, 24); c.lineTo(-18, 24); c.closePath(); }, '#fff6dc', INK, (c) => { c.fillStyle = '#ffd98a'; c.fillRect(-18, -24, 36, 9); }, 2.6); c.strokeStyle = '#3fbf5a'; c.lineWidth = 4; for (const y of [-6, 6, 18]) { c.beginPath(); c.moveTo(-12, y - 2); c.lineTo(-9, y + 1.5); c.lineTo(-4, y - 5); c.stroke(); } c.strokeStyle = '#b8a888'; c.lineWidth = 3; for (const y of [-6, 6, 18]) { c.beginPath(); c.moveTo(1, y - 1.5); c.lineTo(12, y - 1.5); c.stroke(); } },
    gear(c) { c.fillStyle = '#c8d2e0'; c.strokeStyle = INK; c.lineWidth = 2.6; for (let i = 0; i < 8; i++) { c.save(); c.rotate((i / 8) * TAU); c.beginPath(); c.rect(-5, -25, 10, 12); c.fill(); c.stroke(); c.restore(); } shape(c, (c) => c.arc(0, 0, 18, 0, TAU), '#c8d2e0', INK, null, 2.6); shape(c, (c) => c.arc(0, 0, 7.5, 0, TAU), '#5a6a86', INK, null, 2.6); },
    skull(c) { shape(c, (c) => { c.moveTo(-18, -4); c.bezierCurveTo(-18, -30, 18, -30, 18, -4); c.bezierCurveTo(18, 6, 12, 8, 10, 12); c.lineTo(10, 20); c.lineTo(-10, 20); c.lineTo(-10, 12); c.bezierCurveTo(-12, 8, -18, 6, -18, -4); c.closePath(); }, '#fffdf2', INK, null, 2.6); oval(c, -7.5, -3, 5, 6, INK); oval(c, 7.5, -3, 5, 6, INK); c.strokeStyle = INK; c.lineWidth = 2.2; for (const x of [-4, 0, 4]) { c.beginPath(); c.moveTo(x, 13); c.lineTo(x, 20); c.stroke(); } },
    clockTime(c) { I.clock(c); },
    level(c) { c.beginPath(); star(c, 0, 1, 5, 26, 11.5); c.fillStyle = '#ffe14d'; c.fill(); c.strokeStyle = '#7a4a05'; c.lineWidth = 2.8; c.stroke(); c.beginPath(); star(c, -1, -1, 5, 14, 6); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fill(); },
    chest(c) { c.save(); c.translate(0, 6); c.scale(1.7, 1.7); Art.drawChest(c, 1, false); c.restore(); },
    pearl(c) { softGlow(c, 0, 0, 28, '#58c8ff', 0.4); sphere(c, 0, 0, 17, '#58c8ff', '#14426e', 2.4); },
    play(c) { shape(c, (c) => { c.moveTo(-12, -20); c.lineTo(20, 0); c.lineTo(-12, 20); c.closePath(); }, '#fff', INK, null, 3); },
    pause(c) { shape(c, (c) => { c.rect(-15, -18, 11, 36); c.rect(4, -18, 11, 36); }, '#fff', INK, null, 3); },
    sound(c) { shape(c, (c) => { c.moveTo(-22, -8); c.lineTo(-10, -8); c.lineTo(4, -20); c.lineTo(4, 20); c.lineTo(-10, 8); c.lineTo(-22, 8); c.closePath(); }, '#fff', INK, null, 2.6); c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.arc(4, 0, 12, -0.8, 0.8); c.stroke(); c.beginPath(); c.arc(4, 0, 21, -0.8, 0.8); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.beginPath(); c.arc(4, 0, 12, -0.8, 0.8); c.stroke(); c.beginPath(); c.arc(4, 0, 21, -0.8, 0.8); c.stroke(); },
    music(c) { c.strokeStyle = INK; c.lineWidth = 8.6; c.beginPath(); c.moveTo(-8, 14); c.lineTo(-8, -18); c.lineTo(16, -23); c.lineTo(16, 9); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 4.6; c.stroke(); shape(c, (c) => ell(c, -14, 15, 8.6, 6.6, -0.3), '#fff', INK, null, 2.6); shape(c, (c) => ell(c, 10, 10, 8.6, 6.6, -0.3), '#fff', INK, null, 2.6); },
    home(c) { shape(c, (c) => { c.moveTo(0, -24); c.lineTo(25, -1); c.lineTo(17, -1); c.lineTo(17, 22); c.lineTo(5, 22); c.lineTo(5, 7); c.lineTo(-5, 7); c.lineTo(-5, 22); c.lineTo(-17, 22); c.lineTo(-17, -1); c.lineTo(-25, -1); c.closePath(); }, '#fff', INK, null, 2.8); },
    axo(c) { c.save(); c.translate(-4, 2); c.scale(0.86, 0.86); Art.drawAxo(c, AX.D.chars[0].pal, { t: 0.1 }); c.restore(); },
    upgrade(c) { shape(c, (c) => { c.moveTo(0, -26); c.lineTo(22, -2); c.lineTo(9, -2); c.lineTo(9, 24); c.lineTo(-9, 24); c.lineTo(-9, -2); c.lineTo(-22, -2); c.closePath(); }, '#5fe08a', INK, (c) => { c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.moveTo(0, -26); c.lineTo(-22, -2); c.lineTo(-9, -2); c.lineTo(-9, 24); c.lineTo(-3, 24); c.lineTo(-3, -8); c.lineTo(-10, -8); c.lineTo(2, -22); c.closePath(); c.fill(); }, 2.8); },
  };
  // evolved weapons: the base icon on a golden burst
  const EVO = { bubble_storm: 'bubble', pearl_fortress: 'shell', comet_star: 'star', thunder_tide: 'zap', tidal_trident: 'trident', depth_charge: 'mine', maelstrom: 'whirl', black_tide: 'ink', whale_song: 'sonar', golden_marlin: 'sword' };
  const META = { vitality: 'heart', power: 'tooth', agility: 'flippers', reach: 'magnet', wisdom: 'wise', fortune: 'coin', haste: 'clock', growth: 'bigbubble', recovery: 'kelp', armor: 'scale', dash: 'dash', reroll: 'reroll', revive: 'revive', twin: 'twin' };
  Art.iconNames = Object.keys(I).concat(Object.keys(EVO));
  Art.drawIcon = function (c, id) {
    if (EVO[id]) {
      softGlow(c, 0, 0, 32, '#ffe14d', 0.85);
      c.save(); c.beginPath(); star(c, 0, 0, 12, 31, 22, 0.1); c.fillStyle = 'rgba(255,225,77,0.65)'; c.fill(); c.restore();
      c.save(); c.scale(0.86, 0.86);
      if (id === 'pearl_fortress') { sphere(c, 0, 0, 20, '#ffe9f6', '#8a4a7a', 2.6); }
      else if (id === 'comet_star') drawStarfish(c, 25, '#fff27a', '#a85a00');
      else if (id === 'tidal_trident') { c.rotate(-Math.PI / 4); c.scale(1.5, 1.5); drawTrident(c, true); }
      else if (id === 'depth_charge') { c.scale(2.1, 2.1); drawMine(c, true); }
      else if (id === 'golden_marlin') { c.rotate(-0.5); c.translate(-5, 0); c.scale(0.92, 0.92); drawSwordfish(c, true); }
      else if (id === 'bubble_storm') { c.translate(-8, 6); drawBubble(c, 17, '#ff9ae6'); c.translate(23, -18); drawBubble(c, 10, '#ff9ae6'); c.translate(2, 26); drawBubble(c, 6, '#ff9ae6'); }
      else I[EVO[id]](c);
      c.restore();
      return;
    }
    (I[id] || I[META[id]] || I.pearl)(c);
  };
  // A fresh canvas element with the icon, for use in the page (cards, HUD, menus).
  Art.iconEl = function (id, px) {
    const dpr = Math.min(3, window.devicePixelRatio || 1), n = Math.round(px * dpr);
    const src = Art.get('icon:' + id + ':' + n, () => { const cv = Art.canvas(n, n), c = cv.getContext('2d'); c.scale(n / 68, n / 68); c.translate(34, 34); c.lineJoin = c.lineCap = 'round'; Art.drawIcon(c, id); return { cv }; });
    const cv = Art.canvas(n, n); cv.getContext('2d').drawImage(src.cv, 0, 0);
    cv.className = 'icon'; cv.style.width = cv.style.height = px + 'px';
    return cv;
  };
  Art.metaIcon = (id) => META[id] || id;

  window.SHEETS = window.SHEETS || {};
  SHEETS.items = function (c, W, H) {
    let x = 50;
    for (const n of Object.keys(draws)) { const sp = Art.pickup(n); c.drawImage(sp.cv, x - sp.hw * 3, 50 - sp.hh * 3, sp.w * 3, sp.h * 3); c.drawImage(sp.cv, x - sp.hw * 1.24, 110 - sp.hh * 1.24, sp.w * 1.24, sp.h * 1.24); x += 90; }
    for (const t of [1, 2, 3]) for (const o of [0, 1]) { const sp = Art.chest(t, o); c.drawImage(sp.cv, x - sp.hw * 2, 70 - sp.hh * 2, sp.w * 2, sp.h * 2); x += 110; }
    x = 60;
    for (const n of Object.keys(WS)) { const sp = Art.weapon(n); const k = sp.w > 100 ? 1.24 : 2.2; c.drawImage(sp.cv, x - sp.hw * k, 250 - sp.hh * k, sp.w * k, sp.h * k); c.drawImage(sp.cv, x - sp.hw * 1.24, 360 - sp.hh * 1.24, sp.w * 1.24, sp.h * 1.24); c.fillStyle = '#333'; c.font = '10px sans-serif'; c.fillText(n, x - 20, 420); x += Math.max(70, sp.w * 1.24 + 20); }
    x = 44; let y = 480;
    for (const id of Art.iconNames) {
      c.fillStyle = '#2a5ea8'; c.beginPath(); c.roundRect(x - 34, y - 34, 68, 68, 12); c.fill();
      c.save(); c.translate(x, y); Art.drawIcon(c, id); c.restore();
      c.save(); c.translate(x - 22, y + 56); c.scale(0.42, 0.42); c.fillStyle = '#2a5ea8'; c.beginPath(); c.roundRect(-34, -34, 68, 68, 12); c.fill(); Art.drawIcon(c, id); c.restore();
      c.fillStyle = '#333'; c.font = '9px sans-serif'; c.fillText(id.slice(0, 12), x - 6, y + 60);
      x += 78; if (x > W - 40) { x = 44; y += 130; }
    }
  };
})();

// Pictures for the page (cards, menus): data URLs so the same icon can be used in many places.
(function () {
  const AX = window.AX, Art = AX.Art, urls = new Map();
  const make = (key, w, h, draw) => { let u = urls.get(key); if (!u) { const cv = Art.canvas(w, h), c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round'; draw(c); u = cv.toDataURL('image/png'); urls.set(key, u); } return u; };
  Art.iconURL = (id) => make('icon:' + id, 136, 136, (c) => { c.scale(2, 2); c.translate(34, 34); Art.drawIcon(c, id); });
  Art.axoURL = (id, mood) => make('axo:' + id + ':' + (mood || 'normal'), 264, 196, (c) => { c.scale(3.1, 3.1); c.translate(40, 31); Art.drawAxo(c, AX.D.char(id).pal, { t: 0.22, mood }); });
  Art.chestURL = (tier, open) => make('chest:' + tier + ':' + (open ? 1 : 0), 260, 300, (c) => { c.scale(4.6, 4.6); c.translate(28, 46); Art.drawChest(c, tier, open); });
  Art.enemyURL = (type, variant) => make('en:' + type + ':' + variant, 200, 160, (c) => { c.scale(3, 3); c.translate(33, 27); Art.drawEnemy(c, type, variant, 0.15); });
})();
