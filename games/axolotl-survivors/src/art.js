// Art toolkit: every picture in the game is drawn here with canvas paths and cached as a sprite.
// This file holds the shared helpers and the axolotl. Enemies, items and the world live in art-*.js.
(function () {
  const AX = window.AX, TAU = Math.PI * 2;
  const Art = (AX.Art = { ss: 2, cache: new Map(), LW: 2.1 });

  // ---------------------------------------------------------------- colours
  function parse(c) {
    if (c[0] === '#') {
      let h = c.slice(1); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
    }
    const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] == null ? 1 : m[3]];
  }
  const str = (r, g, b, a) => (a == null || a >= 1 ? 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')' : 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + a + ')');
  const mix = (a, b, t) => { const A = parse(a), B = parse(b); return str(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, A[3] + (B[3] - A[3]) * t); };
  const lighten = (c, t) => mix(c, '#ffffff', t), darken = (c, t) => mix(c, '#000000', t);
  const alpha = (c, a) => { const A = parse(c); return str(A[0], A[1], A[2], a); };
  Object.assign(Art, { mix, lighten, darken, alpha, parse });

  // ---------------------------------------------------------------- sprites
  function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w)); cv.height = Math.max(1, Math.ceil(h)); return cv; }
  // draw(c) works in world units around (0,0); hw/hh are half extents; mul raises pixel density (bosses, menus).
  function mk(hw, hh, draw, mul) {
    const s = Art.ss * (mul || 1), cv = canvas(hw * 2 * s, hh * 2 * s), c = cv.getContext('2d');
    c.scale(s, s); c.translate(hw, hh); c.lineJoin = 'round'; c.lineCap = 'round';
    draw(c);
    return { cv, hw, hh, w: hw * 2, h: hh * 2, flip: null, white: null };
  }
  Art.flip = function (sp) {
    if (sp.flip) return sp.flip;
    const cv = canvas(sp.cv.width, sp.cv.height), c = cv.getContext('2d');
    c.translate(cv.width, 0); c.scale(-1, 1); c.drawImage(sp.cv, 0, 0);
    return (sp.flip = { cv, hw: sp.hw, hh: sp.hh, w: sp.w, h: sp.h, flip: sp, white: null });
  };
  // A white silhouette of a sprite (hit flashes) or any other flat colour.
  Art.tinted = function (sp, col) {
    const key = col || '#fff';
    sp.tints = sp.tints || {};
    if (sp.tints[key]) return sp.tints[key];
    const cv = canvas(sp.cv.width, sp.cv.height), c = cv.getContext('2d');
    c.drawImage(sp.cv, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = key; c.fillRect(0, 0, cv.width, cv.height);
    return (sp.tints[key] = { cv, hw: sp.hw, hh: sp.hh, w: sp.w, h: sp.h });
  };
  Art.get = function (key, make) { let s = Art.cache.get(key); if (!s) { s = make(); Art.cache.set(key, s); } return s; };
  Art.setScale = function (ss) { ss = Math.round(ss * 4) / 4; if (ss === Art.ss) return false; Art.ss = ss; Art.cache.clear(); return true; };
  Art.canvas = canvas; Art.mk = mk;

  // ---------------------------------------------------------------- path helpers
  // Smooth closed (or open) curve through the points [x0,y0,x1,y1,...] (Catmull-Rom).
  function blob(c, p, open, k) {
    const n = p.length / 2; k = (k == null ? 1 : k) / 6;
    const X = (i) => p[((i + n) % n) * 2], Y = (i) => p[((i + n) % n) * 2 + 1];
    c.moveTo(p[0], p[1]);
    const last = open ? n - 1 : n;
    for (let i = 0; i < last; i++) {
      const i0 = open ? Math.max(0, i - 1) : i - 1, i3 = open ? Math.min(n - 1, i + 2) : i + 2;
      c.bezierCurveTo(X(i) + (X(i + 1) - X(i0)) * k, Y(i) + (Y(i + 1) - Y(i0)) * k, X(i + 1) - (X(i3) - X(i)) * k, Y(i + 1) - (Y(i3) - Y(i)) * k, X(i + 1), Y(i + 1));
    }
    if (!open) c.closePath();
  }
  const ell = (c, x, y, rx, ry, rot) => { c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, TAU); };
  // Fill a path, draw shading clipped inside it, then outline it.
  function shape(c, path, fill, line, inner, lw) {
    c.beginPath(); path(c);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (inner) { c.save(); c.clip(); inner(c); c.restore(); }
    if (line) { c.beginPath(); path(c); c.strokeStyle = line; c.lineWidth = lw || Art.LW; c.stroke(); }
  }
  const dot = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); };
  const oval = (c, x, y, rx, ry, fill, rot) => { c.beginPath(); ell(c, x, y, rx, ry, rot); c.fillStyle = fill; c.fill(); };
  const line = (c, pts, col, lw) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
  const curve = (c, pts, col, lw) => { c.beginPath(); blob(c, pts, true); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
  // An enemy eye: white ball, pupil looking forward, an angry brow slanting down toward the front.
  function meanEye(c, x, y, r, o) {
    o = o || {};
    const L = o.line || '#2a1a2e';
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = o.white || '#fff'; c.fill(); c.strokeStyle = L; c.lineWidth = o.lw || 1.5; c.stroke();
    dot(c, x + r * 0.28 * (o.look == null ? 1 : o.look), y + r * 0.12, r * 0.52, o.pupil || '#1b1020');
    dot(c, x + r * 0.05, y - r * 0.25, r * 0.2, '#fff');
    if (o.brow !== false) {
      c.beginPath(); c.moveTo(x - r * 1.25, y - r * 1.35); c.lineTo(x + r * 1.3, y - r * 0.45);
      c.strokeStyle = L; c.lineWidth = o.browW || 2.2; c.stroke();
    }
  }
  Object.assign(Art, { blob, ell, shape, dot, oval, line, curve, meanEye });

  // ---------------------------------------------------------------- the axolotl
  // Faces right, body centre near (0,0), about 62 x 46 units. o: { t: swim phase 0..1, mood }
  Art.drawAxo = function (c, pal, o) {
    o = o || {};
    const t = (o.t || 0) * TAU, mood = o.mood || 'normal', L = pal.line, LW = Art.LW;
    const bob = Math.sin(t) * 0.9, body = pal.body, dark = darken(body, 0.16), bellyC = pal.belly;
    const hx = 9, hy = -2.6 + bob * 0.55, by = 5 + bob;

    if (pal.glow) { // glow-in-the-dark axolotl
      const g = c.createRadialGradient(2, 0, 4, 2, 0, 38);
      g.addColorStop(0, alpha(pal.glow, 0.45)); g.addColorStop(1, alpha(pal.glow, 0));
      c.fillStyle = g; c.fillRect(-40, -38, 84, 76);
    }

    // --- tail: a wavy ribbon with a soft fin all around it
    const N = 9, top = [], bot = [], ftop = [], fbot = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, x = -13 - s * 22.5;
      const y = by + 0.5 + Math.pow(s, 1.25) * 5.2 * Math.sin(t - s * 2.4 - 0.5) - s * 2.2;
      const h = 5.6 * Math.pow(1 - s, 0.85) + 0.7, f = h + 3.4 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.08 + 0.06)), 0.75);
      top.push(x, y - h); bot.push(x, y + h); ftop.push(x - (i === N ? 2.5 : 0), y - (i === N ? 0.2 : f)); fbot.push(x - (i === N ? 2.5 : 0), y + (i === N ? 0.2 : f));
    }
    const ribbon = (a, b) => (c) => {
      const pts = a.slice();
      for (let i = b.length - 2; i >= 0; i -= 2) pts.push(b[i], b[i + 1]);
      blob(c, pts, false, 0.9);
    };
    shape(c, ribbon(ftop, fbot), pal.fin, L);
    shape(c, ribbon(top, bot), body, null, (c) => { c.fillStyle = dark; c.globalAlpha = 0.35; c.fillRect(-40, by + 2.5, 30, 14); c.globalAlpha = 1; });

    // --- legs: little paddles
    const leg = (x, y, ang, far) => {
      c.save(); c.translate(x, y); c.rotate(ang);
      shape(c, (c) => { c.moveTo(-2.3, -1); c.quadraticCurveTo(-2.9, 4.6, -3.4, 6.6); c.quadraticCurveTo(0, 9.2, 3.4, 6.6); c.quadraticCurveTo(2.9, 4.6, 2.3, -1); c.closePath(); }, far ? dark : body, L, null, 1.8);
      c.restore();
    };
    leg(2.5, by + 5.6, 0.5 * Math.sin(t + Math.PI) - 0.15, true);
    leg(-11, by + 5.6, 0.5 * Math.sin(t) + 0.15, true);

    // --- body
    shape(c, (c) => ell(c, -6.5, by, 13, 8.8), body, L, (c) => {
      oval(c, -6.5, by + 6.2, 11, 5.2, alpha(bellyC, 0.9));
      if (pal.spots) { c.fillStyle = pal.spots; for (const [x, y, r] of [[-12, -3.2, 1.8], [-6, -5, 1.4], [-16, 0.5, 1.3], [-9, -1, 1.1]]) { c.beginPath(); c.arc(x, by + y, r, 0, TAU); c.fill(); } }
    });
    leg(-1.2, by + 6.4, 0.5 * Math.sin(t) - 0.1, false);
    leg(-14.5, by + 6.2, 0.5 * Math.sin(t + Math.PI) + 0.2, false);

    // --- gills: three feathery fronds on each side of the head
    const frond = (ang, len, wave, side) => {
      const bx = hx + Math.cos(ang) * 13.6, byy = hy + Math.sin(ang) * 10.6;
      c.save(); c.translate(bx, byy); c.rotate(ang + wave * side);
      shape(c, (c) => { c.moveTo(-3, -2.9); c.bezierCurveTo(len * 0.35, -4.6, len * 0.8, -3.6, len, 0); c.bezierCurveTo(len * 0.8, 3.6, len * 0.35, 4.6, -3, 2.9); c.closePath(); }, pal.gill, L, (c) => {
        c.strokeStyle = lighten(pal.gill, 0.38); c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.72, 0); c.stroke();
      });
      c.restore();
    };
    const gw = (k) => 0.13 * Math.sin(t * 1 + k);
    const deg = Math.PI / 180;
    frond(-62 * deg, 12.5, gw(0), 1); frond(-27 * deg, 14, gw(1.1), 1); frond(8 * deg, 12, gw(2.2), 1);
    frond(-118 * deg, 12.5, gw(0.6), -1); frond(-153 * deg, 14, gw(1.7), -1); frond(172 * deg, 12, gw(2.8), -1);

    // --- head: wide and round with a pale muzzle
    const head = (c) => blob(c, [hx, hy - 12.6, hx + 10.5, hy - 10.2, hx + 15.6, hy - 0.5, hx + 11.5, hy + 9.6, hx, hy + 12.2, hx - 11.5, hy + 9.6, hx - 15.6, hy - 0.5, hx - 10.5, hy - 10.2]);
    shape(c, head, body, L, (c) => {
      oval(c, hx, hy + 8.2, 10.5, 6.4, alpha(bellyC, 0.75));
      oval(c, hx - 5.5, hy - 8.8, 5.6, 2.1, 'rgba(255,255,255,0.42)', -0.28);
      if (pal.spots) { c.fillStyle = pal.spots; for (const [x, y, r] of [[-9.5, -6.5, 1.5], [10, -7.5, 1.7], [6, -9.8, 1.1]]) { c.beginPath(); c.arc(hx + x, hy + y, r, 0, TAU); c.fill(); } }
    });

    // --- face
    const ex = 7.3, ey = hy - 1.4;
    oval(c, hx - 10.6, hy + 4.2, 2.9, 1.8, alpha(pal.cheek, 0.8)); oval(c, hx + 10.6, hy + 4.2, 2.9, 1.8, alpha(pal.cheek, 0.8));
    c.strokeStyle = '#241320'; c.fillStyle = '#241320'; c.lineWidth = 1.7;
    if (mood === 'hurt') {
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(hx + s * (ex + 2.2), ey - 2.2); c.lineTo(hx + s * (ex - 1.6), ey); c.lineTo(hx + s * (ex + 2.2), ey + 2.2); c.stroke(); }
      c.beginPath(); c.ellipse(hx, hy + 5.4, 2, 2.4, 0, 0, TAU); c.fill();
    } else if (mood === 'happy') {
      for (const s of [-1, 1]) { c.beginPath(); c.arc(hx + s * ex, ey + 1.2, 2.7, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); }
      c.beginPath(); c.moveTo(hx - 4, hy + 3.2); c.quadraticCurveTo(hx, hy + 10.2, hx + 4, hy + 3.2); c.closePath(); c.fill();
      c.fillStyle = '#ff7d9c'; c.beginPath(); c.ellipse(hx, hy + 6.3, 1.9, 1.3, 0, 0, TAU); c.fill();
    } else if (mood === 'dead') {
      for (const s of [-1, 1]) { const x = hx + s * ex; c.beginPath(); c.moveTo(x - 2, ey - 2); c.lineTo(x + 2, ey + 2); c.moveTo(x + 2, ey - 2); c.lineTo(x - 2, ey + 2); c.stroke(); }
      c.beginPath(); c.moveTo(hx - 3, hy + 5.6); c.quadraticCurveTo(hx, hy + 3.6, hx + 3, hy + 5.6); c.stroke();
    } else {
      for (const s of [-1, 1]) {
        c.beginPath(); c.arc(hx + s * ex, ey, 2.75, 0, TAU); c.fill();
        dot(c, hx + s * ex - 0.9, ey - 1, 1.05, '#fff'); dot(c, hx + s * ex + 1, ey + 1.1, 0.5, 'rgba(255,255,255,0.8)');
        c.fillStyle = '#241320';
      }
      c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx - 3.6, hy + 3.6); c.quadraticCurveTo(hx, hy + 7, hx + 3.6, hy + 3.6); c.stroke();
    }
  };
  // Cached swim frames. mood: normal | hurt | happy | dead. mul: pixel density multiplier for big views.
  Art.axo = function (id, frame, mood, mul) {
    const key = 'axo:' + id + ':' + (mood || 'normal') + ':' + frame + ':' + (mul || 1);
    return Art.get(key, () => mk(42, 30, (c) => Art.drawAxo(c, AX.D.char(id).pal, { t: frame / 8, mood }), mul));
  };
})();
