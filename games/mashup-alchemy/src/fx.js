// Sparkles and confetti, drawn on one canvas that lies over the whole page.
(function () {
  const MA = window.MA, U = MA.U;
  const FX = (MA.FX = {});
  let cv, g, w = 0, h = 0, dpr = 1, parts = [], running = false, last = 0;
  const MAXP = 420;

  FX.init = function () {
    cv = document.getElementById('fx'); g = cv.getContext('2d');
    const resize = () => { dpr = Math.min(2, window.devicePixelRatio || 1); w = window.innerWidth; h = window.innerHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); };
    resize(); window.addEventListener('resize', resize);
  };

  function draw(p) {
    const k = p.life / p.ttl, a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    g.globalAlpha = a;
    if (p.shape === 'ring') {
      g.strokeStyle = p.color; g.lineWidth = p.size * (1 - k) + 0.5;
      g.beginPath(); g.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - k, 3)), 0, 6.283); g.stroke();
      return;
    }
    g.fillStyle = p.color;
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
    const s = p.size * (p.shape === 'rect' ? 1 : 1 - k * 0.5);
    if (p.shape === 'dot') { g.beginPath(); g.arc(0, 0, s, 0, 6.283); g.fill(); }
    else if (p.shape === 'rect') { g.scale(1, Math.cos(p.life * p.flip)); g.fillRect(-s, -s * 0.55, s * 2, s * 1.1); }
    else { g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.38 : s * 1.25, an = i * 0.7854; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.closePath(); g.fill(); }
    g.restore();
  }
  function loop(t) {
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.ttl) { parts.splice(i, 1); continue; }
      if (p.life < 0) continue;
      if (p.shape !== 'ring') { p.vy += p.grav * dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
      draw(p);
    }
    g.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(loop); else { running = false; g.clearRect(0, 0, w, h); }
  }
  function add(p) {
    if (!cv || parts.length >= MAXP) return;
    parts.push(Object.assign({ life: 0, ttl: 0.7, vx: 0, vy: 0, grav: 0, drag: 2, rot: 0, vr: 0, size: 3, shape: 'dot', color: '#fff', flip: 0 }, p));
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
  }

  const LOOKS = {
    mix: { n: 9, colors: ['#ffffff', '#bfe9ff', '#9db1ff'], speed: 150, size: 2.6, shape: 'dot', ttl: 0.45 },
    found: { n: 26, colors: ['#ffd93d', '#fff4b8', '#ffffff', '#ff9be4'], speed: 300, size: 5, shape: 'star', ttl: 0.95, ring: '#ffd93d' },
    mash: { n: 18, colors: ['#ff9a3d', '#f25fd0', '#8f9bff', '#ffffff'], speed: 240, size: 3.6, shape: 'dot', ttl: 0.75, ring: '#f25fd0' },
    nope: { n: 5, colors: ['#9b96c9'], speed: 90, size: 2.2, shape: 'dot', ttl: 0.35 },
    trash: { n: 8, colors: ['#ff8a9a', '#ffc2cb'], speed: 130, size: 2.6, shape: 'dot', ttl: 0.4 },
    gift: { n: 16, colors: ['#ffd93d', '#fff4b8'], speed: 200, size: 4, shape: 'star', ttl: 0.8 },
  };
  // A burst at a point of the page (client coordinates).
  FX.burst = function (x, y, kind) {
    const L = LOOKS[kind] || LOOKS.mix;
    for (let i = 0; i < L.n; i++) {
      const an = Math.random() * 6.283, sp = L.speed * (0.35 + Math.random() * 0.75);
      add({ x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - L.speed * 0.15, grav: L.speed * 0.9, drag: 2.4, size: L.size * (0.6 + Math.random() * 0.7), color: U.pick(L.colors), shape: L.shape, ttl: L.ttl * (0.7 + Math.random() * 0.5), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8 });
    }
    if (L.ring) add({ x, y, shape: 'ring', color: L.ring, size: 5, r0: 8, r1: 64, ttl: 0.5 });
  };
  // Confetti falling over the board: a wish came true (small) or a new rank (big).
  FX.confetti = function (big, x, y) {
    const colors = ['#ffd93d', '#ff6fa8', '#5ef0ff', '#8f9bff', '#7dff9a', '#ff9a3d'], n = big ? 150 : 40;
    for (let i = 0; i < n; i++) {
      if (big) add({ x: Math.random() * w, y: -20 - Math.random() * h * 0.3, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 260, grav: 160, drag: 0.5, size: 4 + Math.random() * 4, color: U.pick(colors), shape: 'rect', ttl: 2.4 + Math.random() * 1.2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, flip: 6 + Math.random() * 8, life: -Math.random() * 0.5 });
      else { const an = -1.5708 + (Math.random() - 0.5) * 2.4, sp = 180 + Math.random() * 320; add({ x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, grav: 620, drag: 1.2, size: 3 + Math.random() * 3, color: U.pick(colors), shape: 'rect', ttl: 1.2 + Math.random() * 0.6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, flip: 6 + Math.random() * 8 }); }
    }
  };
})();
