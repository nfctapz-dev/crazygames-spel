// The sea floor, scenery, light effects, number glyphs and the game logo.
(function () {
  const AX = window.AX, Art = AX.Art, TAU = Math.PI * 2;
  const { blob, ell, shape, dot, oval, line, lighten, darken, alpha, mix, mk, canvas } = Art;
  const rngOf = (seed) => { let s = seed >>> 0 || 1; return () => { let t = (s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  Art.rngOf = rngOf;

  // ---------------------------------------------------------------- sea floor tile (512 x 512 world units, repeats)
  const TILE = 512;
  Art.TILE = TILE;
  Art.tile = function (stage) {
    return Art.get('tile:' + stage.id, () => {
      const bg = stage.bg, k = Math.min(1.5, Art.ss * 0.5), n = Math.round(TILE * k), cv = canvas(n, n), c = cv.getContext('2d'), r = rngOf(stage.id.length * 977 + 31);
      c.scale(n / TILE, n / TILE); c.lineCap = c.lineJoin = 'round';
      c.fillStyle = bg.sand; c.fillRect(0, 0, TILE, TILE);
      // draw something at every wrap position so the tile repeats without seams
      const wrap = (x, y, rad, fn) => { for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) { if (x + ox + rad < 0 || x + ox - rad > TILE || y + oy + rad < 0 || y + oy - rad > TILE) continue; c.save(); c.translate(x + ox, y + oy); fn(); c.restore(); } };
      for (let i = 0; i < 34; i++) {
        const x = r() * TILE, y = r() * TILE, rad = 50 + r() * 90, col = i % 2 ? lighten(bg.sand, 0.16) : bg.sand2;
        wrap(x, y, rad, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, rad); g.addColorStop(0, alpha(col, 0.5)); g.addColorStop(1, alpha(col, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rad, 0, TAU); c.fill(); });
      }
      for (let i = 0; i < 30; i++) {
        const x = r() * TILE, y = r() * TILE, len = 50 + r() * 90, bend = (r() - 0.5) * 22, rot = (r() - 0.5) * 0.5;
        wrap(x, y, len, () => {
          c.rotate(rot);
          c.strokeStyle = alpha(bg.sand2, 0.6); c.lineWidth = 2.6; c.beginPath(); c.moveTo(-len / 2, 0); c.quadraticCurveTo(0, bend, len / 2, 0); c.stroke();
          c.strokeStyle = alpha(lighten(bg.sand, 0.3), 0.55); c.lineWidth = 1.6; c.beginPath(); c.moveTo(-len / 2, 2.6); c.quadraticCurveTo(0, bend + 2.6, len / 2, 2.6); c.stroke();
        });
      }
      for (let i = 0; i < 380; i++) {
        const x = r() * TILE, y = r() * TILE, rad = 0.7 + r() * 1.5, light = r() < 0.4;
        c.fillStyle = light ? alpha(lighten(bg.sand, 0.4), 0.6) : alpha(darken(bg.sand2, 0.18), 0.45); c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
      }
      for (let i = 0; i < 16; i++) {
        const x = 20 + r() * (TILE - 40), y = 20 + r() * (TILE - 40), rad = 3 + r() * 4;
        oval(c, x, y + rad * 0.5, rad * 1.2, rad * 0.5, alpha(darken(bg.sand2, 0.3), 0.3));
        oval(c, x, y, rad, rad * 0.72, mix(bg.sand2, bg.deep, 0.3)); oval(c, x - rad * 0.25, y - rad * 0.22, rad * 0.45, rad * 0.25, alpha('#ffffff', 0.35));
      }
      c.fillStyle = bg.tint; c.fillRect(0, 0, TILE, TILE);
      if (bg.decor === 'abyss') for (let i = 0; i < 46; i++) { const x = r() * TILE, y = r() * TILE; Art.softGlow(c, x, y, 5 + r() * 6, i % 3 ? '#3df2e0' : '#ff5fd8', 0.35); dot(c, x, y, 0.9, '#dffcff'); }
      if (bg.decor === 'kelp') for (let i = 0; i < 26; i++) { const x = r() * TILE, y = r() * TILE, rad = 16 + r() * 30; wrap(x, y, rad, () => { const g = c.createRadialGradient(0, 0, rad * 0.2, 0, 0, rad); g.addColorStop(0, alpha('#3f8f4a', 0.3)); g.addColorStop(1, alpha('#3f8f4a', 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rad, 0, TAU); c.fill(); }); }
      return { cv, k: n / TILE };
    });
  };

  // ---------------------------------------------------------------- scenery
  const SH = 'rgba(10,30,60,0.22)';
  const shadow = (c, x, y, rx, ry) => oval(c, x, y, rx, ry, SH);
  const D = {
    rock(c, r, col) {
      shadow(c, 2, 13, 27, 8);
      const L = darken(col, 0.45);
      const one = (x, y, w, h) => shape(c, (c) => blob(c, [x - w, y + h * 0.5, x - w * 0.8, y - h * 0.5, x - w * 0.1, y - h, x + w * 0.75, y - h * 0.6, x + w, y + h * 0.4, x + w * 0.4, y + h, x - w * 0.5, y + h]), col, L, (c) => {
        oval(c, x - w * 0.2, y - h * 0.55, w * 0.55, h * 0.3, alpha('#ffffff', 0.28), -0.2); oval(c, x + w * 0.3, y + h * 0.9, w, h * 0.5, alpha(darken(col, 0.4), 0.4));
      }, 1.8);
      one(-9, 2, 15 + r() * 4, 12 + r() * 3); one(13, 6, 10 + r() * 3, 7 + r() * 2);
    },
    coral(c, r, col) {
      shadow(c, 0, 15, 22, 6);
      const L = darken(col, 0.45);
      const branch = (x, y, ang, len, w, depth) => {
        const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
        if (depth > 0) { branch(x2, y2, ang - 0.45 - r() * 0.3, len * 0.72, w * 0.74, depth - 1); branch(x2, y2, ang + 0.4 + r() * 0.3, len * 0.72, w * 0.74, depth - 1); if (r() < 0.4) branch(x2, y2, ang + (r() - 0.5) * 0.2, len * 0.6, w * 0.7, depth - 1); }
        segs.push([x, y, x2, y2, w]);
      };
      const segs = []; branch(0, 15, -Math.PI / 2 + (r() - 0.5) * 0.3, 13, 6.4, 3);
      for (const pass of [0, 1, 2]) for (const [x, y, x2, y2, w] of segs) {
        c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2);
        if (pass === 0) { c.strokeStyle = L; c.lineWidth = w + 3; } else if (pass === 1) { c.strokeStyle = col; c.lineWidth = w; } else { c.strokeStyle = alpha('#ffffff', 0.3); c.lineWidth = w * 0.3; c.beginPath(); c.moveTo(x - w * 0.18, y); c.lineTo(x2 - w * 0.18, y2); }
        c.stroke();
      }
    },
    brain(c, r, col) {
      shadow(c, 0, 12, 24, 7);
      const L = darken(col, 0.45);
      shape(c, (c) => { c.moveTo(-21, 12); c.bezierCurveTo(-25, -14, 25, -14, 21, 12); c.closePath(); }, col, L, (c) => {
        c.strokeStyle = alpha(darken(col, 0.3), 0.7); c.lineWidth = 1.8;
        for (let i = 0; i < 9; i++) { const x = -17 + r() * 34, y = -5 + r() * 14; c.beginPath(); c.moveTo(x - 5, y); c.bezierCurveTo(x - 2, y - 5, x + 1, y + 5, x + 5, y - 1); c.stroke(); }
        oval(c, -7, -4.6, 9, 3, alpha('#ffffff', 0.3), -0.2);
      }, 1.8);
    },
    tubes(c, r, col) {
      shadow(c, 0, 14, 20, 6);
      const L = darken(col, 0.45);
      for (const [x, h, w] of [[-10, 20 + r() * 8, 6.5], [9, 16 + r() * 8, 6], [0, 27 + r() * 8, 7.5]]) {
        shape(c, (c) => { c.moveTo(x - w, 13); c.lineTo(x - w * 0.86, 13 - h); c.lineTo(x + w * 0.86, 13 - h); c.lineTo(x + w, 13); c.closePath(); }, col, L, (c) => { c.fillStyle = alpha('#ffffff', 0.25); c.fillRect(x - w * 0.6, 13 - h, w * 0.4, h); c.fillStyle = alpha(darken(col, 0.4), 0.3); c.fillRect(x + w * 0.3, 13 - h, w, h); }, 1.8);
        shape(c, (c) => ell(c, x, 13 - h, w * 0.86, w * 0.36), darken(col, 0.5), L, null, 1.6);
      }
    },
    anemone(c, r, col, tip) {
      shadow(c, 0, 13, 20, 6);
      const L = darken(col, 0.45);
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.27 + (r() - 0.5) * 0.1, len = 17 + r() * 6, x2 = Math.cos(a) * len, y2 = 6 + Math.sin(a) * len, mx = Math.cos(a) * len * 0.5 + (r() - 0.5) * 6, my = 6 + Math.sin(a) * len * 0.5;
        for (const [colr, w] of [[L, 6.6], [col, 4.2]]) { c.beginPath(); c.moveTo(Math.cos(a) * 4, 8); c.quadraticCurveTo(mx, my, x2, y2); c.strokeStyle = colr; c.lineWidth = w; c.stroke(); }
        dot(c, x2, y2, 2.3, tip);
      }
      shape(c, (c) => { c.moveTo(-12, 14); c.bezierCurveTo(-13, 3, 13, 3, 12, 14); c.closePath(); }, darken(col, 0.12), L, null, 1.8);
    },
    weed(c, r, col) {
      shadow(c, 0, 14, 15, 4.5);
      const L = darken(col, 0.45);
      for (let i = 0; i < 5; i++) {
        const x = -8 + i * 4 + (r() - 0.5) * 2, h = 18 + r() * 14, lean = (i - 2) * 3.4 + (r() - 0.5) * 4, w = 3 + r() * 1.4;
        shape(c, (c) => { c.moveTo(x - w, 14); c.bezierCurveTo(x - w - lean * 0.2, 14 - h * 0.5, x + lean * 0.6 + w, 14 - h * 0.6, x + lean, 14 - h); c.bezierCurveTo(x + lean * 0.9 + w * 2, 14 - h * 0.5, x + w * 1.6, 14 - h * 0.3, x + w, 14); c.closePath(); }, i % 2 ? col : lighten(col, 0.18), L, null, 1.6);
      }
    },
    kelp(c, r, col) {
      shadow(c, 0, 30, 18, 5);
      const L = darken(col, 0.45);
      for (const [x0, h] of [[-8, 52 + r() * 10], [7, 40 + r() * 10]]) {
        const pts = []; for (let k = 0; k <= 6; k++) { const s = k / 6; pts.push(x0 + Math.sin(s * 4 + x0) * 5 * s, 30 - s * h); }
        for (let k = 1; k <= 5; k++) {
          const x = pts[k * 2], y = pts[k * 2 + 1], s = k % 2 ? 1 : -1;
          shape(c, (c) => { c.moveTo(x, y); c.bezierCurveTo(x + s * 6, y - 8, x + s * 15, y - 7, x + s * 17, y - 1); c.bezierCurveTo(x + s * 12, y + 3, x + s * 5, y + 3, x, y); c.closePath(); }, k % 2 ? lighten(col, 0.14) : col, L, null, 1.5);
        }
        for (const [colr, w] of [[L, 5.4], [darken(col, 0.1), 3]]) { c.beginPath(); blob(c, pts, true); c.strokeStyle = colr; c.lineWidth = w; c.stroke(); }
      }
    },
    shell(c, r) { shadow(c, 0, 6, 11, 3.5); c.save(); c.rotate((r() - 0.5) * 1.4); c.scale(0.8, 0.8); Art.drawScallop(c, 9); c.restore(); },
    starfish(c, r, col) { shadow(c, 1, 3, 12, 6); c.save(); c.rotate(r() * 2); c.scale(1, 0.82); Art.drawStarfish(c, 11, col, darken(col, 0.5)); c.restore(); },
    planks(c, r) {
      shadow(c, 0, 10, 30, 8);
      for (const [x, y, rot, len] of [[-4, 4, -0.35 + r() * 0.2, 54], [6, 0, 0.5 + r() * 0.3, 44]]) {
        c.save(); c.translate(x, y); c.rotate(rot);
        shape(c, (c) => { c.moveTo(-len / 2, -5); c.lineTo(len / 2 - 4, -5); c.lineTo(len / 2, -1); c.lineTo(len / 2 - 5, 5); c.lineTo(-len / 2 + 3, 5); c.lineTo(-len / 2 - 2, 0); c.closePath(); }, '#8a6a4c', '#3a2616', (c) => { c.strokeStyle = 'rgba(58,38,22,0.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-len / 2, -1); c.lineTo(len / 2, -1.6); c.moveTo(-len / 2, 2.4); c.lineTo(len / 2, 2); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-len / 2, -5, len, 2.4); }, 1.8);
        dot(c, -len / 2 + 6, 0, 1.3, '#2a1a10'); dot(c, len / 2 - 8, 0, 1.3, '#2a1a10');
        c.restore();
      }
    },
    barrel(c, r) {
      shadow(c, 0, 16, 18, 6);
      c.save(); c.rotate((r() - 0.5) * 0.5);
      shape(c, (c) => { c.moveTo(-11, -15); c.quadraticCurveTo(-16, 0, -11, 15); c.lineTo(11, 15); c.quadraticCurveTo(16, 0, 11, -15); c.closePath(); }, '#96683e', '#35200f', (c) => {
        c.strokeStyle = 'rgba(53,32,15,0.45)'; c.lineWidth = 1.2; for (const x of [-6, 0, 6]) { c.beginPath(); c.moveTo(x, -15); c.quadraticCurveTo(x * 1.35, 0, x, 15); c.stroke(); }
        c.fillStyle = '#7f8794'; c.fillRect(-16, -10, 32, 3.6); c.fillRect(-16, 6.4, 32, 3.6); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(-11, -15, 5, 30);
      }, 1.8);
      c.restore();
    },
    crate(c, r) {
      shadow(c, 0, 15, 19, 6);
      c.save(); c.rotate((r() - 0.5) * 0.5);
      shape(c, (c) => c.rect(-14, -14, 28, 28), '#a8794a', '#35200f', (c) => {
        c.strokeStyle = '#6e4a2a'; c.lineWidth = 3.4; c.strokeRect(-11, -11, 22, 22); c.beginPath(); c.moveTo(-11, -11); c.lineTo(11, 11); c.moveTo(11, -11); c.lineTo(-11, 11); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(-14, -14, 28, 6);
      }, 1.8);
      c.restore();
    },
    anchor(c, r) {
      shadow(c, 2, 20, 22, 6);
      c.save(); c.rotate(0.35 + (r() - 0.5) * 0.4);
      const col = '#6c7688', L = '#20242e';
      for (const [colr, w] of [[L, 8.4], [col, 5.2]]) {
        c.strokeStyle = colr; c.lineWidth = w; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, -17); c.lineTo(0, 17); c.moveTo(-9, -9); c.lineTo(9, -9); c.moveTo(-17, 5); c.quadraticCurveTo(-13, 19, 0, 18); c.quadraticCurveTo(13, 19, 17, 5); c.stroke();
        c.beginPath(); c.arc(0, -21, 4.4, 0, TAU); c.lineWidth = w - 2.6; c.stroke();
      }
      c.restore();
    },
    amphora(c, r) {
      shadow(c, 0, 15, 17, 5);
      c.save(); c.rotate(-0.9 + (r() - 0.5) * 0.5);
      shape(c, (c) => { c.moveTo(-4, -19); c.lineTo(4, -19); c.lineTo(3.4, -12); c.bezierCurveTo(14, -6, 12, 12, 0, 19); c.bezierCurveTo(-12, 12, -14, -6, -3.4, -12); c.closePath(); }, '#c8805a', '#4a2414', (c) => { c.fillStyle = '#e8b48a'; c.fillRect(-14, -4, 28, 3.4); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(-8, -20, 4, 40); c.fillStyle = 'rgba(74,36,20,0.3)'; c.fillRect(4, -20, 12, 40); }, 1.8);
      c.restore();
    },
    crystal(c, r, col) {
      Art.softGlow(c, 0, 0, 34, col, 0.42); shadow(c, 0, 14, 17, 5);
      const L = darken(col, 0.6);
      for (const [x, h, w, rot] of [[-9, 20 + r() * 6, 6, -0.4], [9, 17 + r() * 6, 5.4, 0.45], [0, 30 + r() * 8, 7.6, (r() - 0.5) * 0.2]]) {
        c.save(); c.translate(x, 13); c.rotate(rot);
        shape(c, (c) => { c.moveTo(-w, 0); c.lineTo(-w, -h + w); c.lineTo(0, -h); c.lineTo(w, -h + w); c.lineTo(w, 0); c.closePath(); }, col, L, (c) => { c.fillStyle = alpha('#ffffff', 0.5); c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w, -h + w); c.lineTo(0, -h); c.lineTo(-w * 0.2, 0); c.closePath(); c.fill(); c.fillStyle = alpha(darken(col, 0.4), 0.35); c.beginPath(); c.moveTo(w * 0.3, 0); c.lineTo(0, -h); c.lineTo(w, -h + w); c.lineTo(w, 0); c.closePath(); c.fill(); }, 1.7);
        c.restore();
      }
    },
    vent(c, r) {
      shadow(c, 0, 15, 22, 6); Art.softGlow(c, 0, -14, 20, '#ff8a3d', 0.5);
      shape(c, (c) => { c.moveTo(-19, 15); c.lineTo(-7, -13); c.lineTo(7, -13); c.lineTo(19, 15); c.closePath(); }, '#3a3550', '#0e0c1c', (c) => { c.fillStyle = 'rgba(255,255,255,0.1)'; c.beginPath(); c.moveTo(-19, 15); c.lineTo(-7, -13); c.lineTo(-2, -13); c.lineTo(-9, 15); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,138,61,0.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(2, -12); c.lineTo(5, -2); c.lineTo(2, 4); c.lineTo(7, 13); c.stroke(); }, 1.8);
      shape(c, (c) => ell(c, 0, -13, 7, 2.8), '#ffb347', '#0e0c1c', null, 1.6);
    },
    ribs(c, r) {
      shadow(c, 0, 16, 34, 7);
      for (let i = 0; i < 5; i++) {
        const x = -26 + i * 13, h = 26 - Math.abs(i - 2) * 5;
        for (const [colr, w] of [['#2c3048', 7], ['#dfe6f0', 4.2]]) { c.strokeStyle = colr; c.lineWidth = w; c.beginPath(); c.moveTo(x - 5, 15); c.quadraticCurveTo(x - 6, -h, x + 7, -h + 7); c.stroke(); }
      }
      for (const [colr, w] of [['#2c3048', 8.4], ['#dfe6f0', 5.4]]) { c.strokeStyle = colr; c.lineWidth = w; c.beginPath(); c.moveTo(-33, 15); c.lineTo(32, 15); c.stroke(); }
    },
    glowPlant(c, r, col) {
      shadow(c, 0, 14, 14, 4.5);
      for (let i = 0; i < 4; i++) {
        const x = -9 + i * 6, h = 14 + r() * 16, lean = (i - 1.5) * 5 + (r() - 0.5) * 4;
        for (const [colr, w] of [['#0e1230', 4.4], ['#3a4a8c', 2.2]]) { c.strokeStyle = colr; c.lineWidth = w; c.beginPath(); c.moveTo(x, 14); c.quadraticCurveTo(x, 14 - h * 0.6, x + lean, 14 - h); c.stroke(); }
        Art.softGlow(c, x + lean, 14 - h, 11, col, 0.6); dot(c, x + lean, 14 - h, 3.4, col); dot(c, x + lean - 1, 14 - h - 1, 1.2, '#fff');
      }
    },
    log(c, r) {
      shadow(c, 0, 12, 32, 7);
      c.save(); c.rotate((r() - 0.5) * 0.5);
      shape(c, (c) => { c.moveTo(-28, -8); c.lineTo(24, -8); c.quadraticCurveTo(30, 0, 24, 8); c.lineTo(-28, 8); c.quadraticCurveTo(-33, 0, -28, -8); c.closePath(); }, '#7a5a3c', '#2e1c0e', (c) => { c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(-30, -8, 60, 4); c.fillStyle = 'rgba(80,140,70,0.55)'; for (const [x, w] of [[-18, 12], [2, 9], [14, 6]]) c.fillRect(x, -8, w, 5); c.strokeStyle = 'rgba(46,28,14,0.4)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-22, 1); c.lineTo(-6, 0); c.moveTo(0, 3.6); c.lineTo(16, 3); c.stroke(); }, 1.8);
      shape(c, (c) => ell(c, 25, 0, 4.4, 8), '#c8a078', '#2e1c0e', (c) => { c.strokeStyle = '#96704a'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(25, 0, 2, 4, 0, 0, TAU); c.stroke(); }, 1.7);
      c.restore();
    },
  };
  const SETS = {
    reef: [['coral', '#ff7a6a'], ['coral', '#ff9f43'], ['coral', '#f06fb0'], ['brain', '#f29ac0'], ['brain', '#b79af0'], ['tubes', '#ffd04a'], ['tubes', '#b06ae0'], ['anemone', '#4fc88a', '#ffe98a'], ['anemone', '#f07aa8', '#fff0f6'],
      ['rock', '#b9a98c'], ['rock', '#a8b0a8'], ['weed', '#4fb868'], ['weed', '#2f9a7a'], ['shell'], ['starfish', '#ff8f5a'], ['starfish', '#f06fb0']],
    kelp: [['kelp', '#3f9a4f'], ['kelp', '#2f8a6a'], ['kelp', '#5aa83a'], ['weed', '#2f7a4a'], ['weed', '#4fa860'], ['rock', '#7f9a78'], ['rock', '#8a947a'], ['tubes', '#3fb89a'], ['anemone', '#d8c84a', '#fff6b0'], ['brain', '#8fae5d'], ['log'], ['log'], ['shell']],
    wreck: [['planks'], ['planks'], ['barrel'], ['crate'], ['anchor'], ['amphora'], ['rock', '#7c84a0'], ['rock', '#8a88a8'], ['weed', '#6a6aa0'], ['coral', '#6f8fd0'], ['tubes', '#8f86c8'], ['starfish', '#c890e0']],
    abyss: [['crystal', '#3df2e0'], ['crystal', '#ff5fd8'], ['crystal', '#8f7aff'], ['vent'], ['ribs'], ['glowPlant', '#3df2e0'], ['glowPlant', '#9dff6a'], ['glowPlant', '#ff9ae6'], ['rock', '#3a4070'], ['rock', '#2e3460'], ['tubes', '#c84a5a']],
  };
  Art.decorCount = (set) => SETS[set].length * 2;
  Art.decor = function (set, i) {
    const list = SETS[set], d = list[i % list.length], variant = Math.floor(i / list.length);
    return Art.get('decor:' + set + ':' + i, () => mk(40, 44, (c) => { c.translate(0, 6); D[d[0]](c, rngOf(i * 131 + variant * 17 + 7), d[1], d[2]); }, 0.8));
  };

  // ---------------------------------------------------------------- light
  // A repeating texture of wavy bright lines, like sunlight dancing on the sea floor.
  Art.caustics = function () {
    return Art.get('caustics', () => {
      const n = 256, cells = 5, cv = canvas(n, n), c = cv.getContext('2d'), img = c.createImageData(n, n), d = img.data, r = rngOf(4242), cs = n / cells, pts = [];
      for (let gy = 0; gy < cells; gy++) for (let gx = 0; gx < cells; gx++) pts.push((gx + 0.15 + r() * 0.7) * cs, (gy + 0.15 + r() * 0.7) * cs);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const wx = x + 7 * Math.sin((y / n) * TAU * 2 + 1), wy = y + 7 * Math.sin((x / n) * TAU * 3);
        const gx = Math.floor(wx / cs), gy = Math.floor(wy / cs);
        let f1 = 1e9, f2 = 1e9;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const cx = ((gx + ox) % cells + cells) % cells, cy = ((gy + oy) % cells + cells) % cells, i = (cy * cells + cx) * 2;
          const px = pts[i] + (gx + ox - cx) * cs, py = pts[i + 1] + (gy + oy - cy) * cs, dd = Math.hypot(wx - px, wy - py);
          if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
        }
        const v = Math.max(0, 1 - (f2 - f1) / 11), k = (y * n + x) * 4;
        d[k] = 255; d[k + 1] = 255; d[k + 2] = 255; d[k + 3] = Math.round(Math.pow(v, 2.4) * 255);
      }
      c.putImageData(img, 0, 0);
      return { cv };
    });
  };
  Art.vignette = function (strength, col) {
    return Art.get('vig:' + strength + ':' + col, () => {
      const cv = canvas(256, 256), c = cv.getContext('2d'), g = c.createRadialGradient(128, 128, 40, 128, 128, 182);
      g.addColorStop(0, alpha(col, 0)); g.addColorStop(0.55, alpha(col, strength * 0.35)); g.addColorStop(1, alpha(col, Math.min(0.96, strength * 1.5)));
      c.fillStyle = g; c.fillRect(0, 0, 256, 256);
      return { cv };
    });
  };

  // ---------------------------------------------------------------- number glyphs for damage text
  Art.digits = function (style) {
    return Art.get('digits:' + style, () => {
      const col = { white: ['#ffffff', '#1d2b53'], gold: ['#ffe14d', '#6a2a05'], red: ['#ff5a6e', '#4a0512'], green: ['#7dff9a', '#0c4a24'], coin: ['#ffd24a', '#6a3c04'] }[style];
      const px = Math.round(16 * Art.ss), list = [];
      for (const ch of '0123456789+-') {
        const cv = canvas(px * 0.9, px * 1.3), c = cv.getContext('2d');
        c.font = px + 'px "Lilita One", "Fredoka", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        c.strokeStyle = col[1]; c.lineWidth = px * 0.22; c.strokeText(ch, cv.width / 2, cv.height / 2 + px * 0.04); c.fillStyle = col[0]; c.fillText(ch, cv.width / 2, cv.height / 2 + px * 0.04);
        list.push({ cv, w: cv.width / Art.ss, h: cv.height / Art.ss, adv: (c.measureText(ch).width + px * 0.04) / Art.ss });
      }
      return { list, map: '0123456789+-' };
    });
  };

  // ---------------------------------------------------------------- logo
  // Draws the two-line title centred on (x, y). size: height of the big word in pixels.
  Art.drawLogo = function (c, x, y, size) {
    c.save(); c.lineJoin = 'round'; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    const word = (text, cy, px, top, bot, out, arc) => {
      c.font = px + 'px "Lilita One", "Fredoka", sans-serif';
      const sp = px * 0.035, ws = [...text].map((ch) => c.measureText(ch).width), total = ws.reduce((a, b) => a + b, 0) + sp * (text.length - 1);
      let cx = x - total / 2;
      const glyphs = [...text].map((ch, i) => { const g = { ch, x: cx + ws[i] / 2, w: ws[i] }; cx += ws[i] + sp; return g; });
      const place = (g, fn) => { const u = (g.x - x) / (total / 2), yy = cy + arc * px * u * u, rot = u * arc * 0.9; c.save(); c.translate(g.x, yy); c.rotate(rot); fn(); c.restore(); };
      c.textAlign = 'center';
      for (const g of glyphs) place(g, () => { c.strokeStyle = 'rgba(8,20,60,0.35)'; c.lineWidth = px * 0.3; c.strokeText(g.ch, 0, px * 0.13); });
      for (const g of glyphs) place(g, () => { c.strokeStyle = out; c.lineWidth = px * 0.24; c.strokeText(g.ch, 0, px * 0.07); c.strokeText(g.ch, 0, 0); });
      for (const g of glyphs) place(g, () => {
        const gr = c.createLinearGradient(0, -px * 0.72, 0, 0); gr.addColorStop(0, top); gr.addColorStop(1, bot);
        c.fillStyle = gr; c.fillText(g.ch, 0, 0);
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = px * 0.035; c.strokeText(g.ch, 0, 0);
      });
    };
    word('AXOLOTL', y, size, '#ffe3f0', '#ff5fa8', '#5a1240', 0.09);
    word('SURVIVORS', y + size * 0.74, size * 0.66, '#fff9a8', '#ffa51f', '#5a2a05', 0.09);
    c.restore();
  };
  // A canvas element with the logo, sized for the page.
  Art.logoEl = function (cssWidth) {
    const dpr = Math.min(3, window.devicePixelRatio || 1), w = Math.round(cssWidth * dpr), h = Math.round(w * 0.5), cv = canvas(w, h), c = cv.getContext('2d');
    Art.drawLogo(c, w / 2, h * 0.5, w * 0.205);
    cv.style.width = cssWidth + 'px'; cv.style.height = cssWidth * 0.5 + 'px'; cv.className = 'logo';
    return cv;
  };

  window.SHEETS = window.SHEETS || {};
  SHEETS.world = function (c, W, H, q) {
    const st = AX.D.stage(q.get('stage') || 'reef'), t = Art.tile(st);
    const pat = c.createPattern(t.cv, 'repeat');
    c.save(); c.scale(1.24 / t.k, 1.24 / t.k); c.fillStyle = pat; c.fillRect(0, 0, W * t.k, H * t.k); c.restore();
    const set = st.bg.decor, n = Art.decorCount(set);
    for (let i = 0; i < n; i++) { const sp = Art.decor(set, i), x = 70 + (i % 12) * 118, y = 90 + Math.floor(i / 12) * 130; c.drawImage(sp.cv, x - sp.hw * 1.24, y - sp.hh * 1.24, sp.w * 1.24, sp.h * 1.24); }
    const cp = c.createPattern(Art.caustics().cv, 'repeat');
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.22; c.scale(2.6, 2.6); c.fillStyle = cp; c.fillRect(0, 150, W, H); c.restore();
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.14; c.translate(60, 30); c.scale(3.4, 3.4); c.fillStyle = cp; c.fillRect(0, 110, W, H); c.restore();
    const v = Art.vignette(st.bg.dark, st.bg.deep); c.drawImage(v.cv, 0, 0, W, H);
    let x = 80; for (const s of ['white', 'gold', 'red', 'green', 'coin']) { const d = Art.digits(s); let xx = x; for (const g of d.list) { c.drawImage(g.cv, xx, 560, g.w * 1.24, g.h * 1.24); xx += g.adv * 1.24; } x += 250; }
    Art.drawLogo(c, W / 2, 740, 110);
  };
})();
