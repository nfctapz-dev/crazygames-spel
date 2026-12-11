// Small shared helpers: math, seeded random, events and a spatial grid.
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const AX = (root.AX = root.AX || {});
  const TAU = Math.PI * 2;
  AX.TAU = TAU;
  AX.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  AX.lerp = (a, b, t) => a + (b - a) * t;
  AX.rand = (a, b) => a + Math.random() * (b - a);
  AX.wrapAngle = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  AX.easeOut = (t) => 1 - Math.pow(1 - AX.clamp(t, 0, 1), 3);
  AX.easeOutBack = (t) => { t = AX.clamp(t, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  AX.fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  AX.fmt = (n) => {
    n = Math.floor(n);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
    return n.toLocaleString('en-US');
  };

  // Seeded random for everything that decides gameplay (so test runs can be repeated).
  const R = (AX.R = { s: 123456789 });
  R.seed = (n) => { R.s = (n >>> 0) || 1; };
  R.f = () => { let t = (R.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  R.range = (a, b) => a + R.f() * (b - a);
  R.int = (n) => Math.floor(R.f() * n);
  R.pick = (arr) => arr[Math.floor(R.f() * arr.length)];
  R.chance = (p) => R.f() < p;
  R.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = R.int(i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };

  // Tiny event bus between game logic and the UI.
  const handlers = {};
  AX.on = (evt, fn) => { (handlers[evt] = handlers[evt] || []).push(fn); };
  AX.emit = (evt, a, b) => { const h = handlers[evt]; if (h) for (let i = 0; i < h.length; i++) h[i](a, b); };

  // Uniform spatial hash for circle queries over enemies.
  class Grid {
    constructor(cell) { this.cell = cell; this.map = new Map(); this.used = []; }
    clear() {
      for (let i = 0; i < this.used.length; i++) this.used[i].length = 0;
      this.used.length = 0;
      if (this.map.size > 6000) this.map.clear();
    }
    insert(o) {
      const k = ((Math.floor(o.x / this.cell) & 0xffff) << 16) | (Math.floor(o.y / this.cell) & 0xffff);
      let a = this.map.get(k);
      if (!a) { a = []; this.map.set(k, a); }
      if (a.length === 0) this.used.push(a);
      a.push(o);
    }
    // Calls fn(obj) for every object whose cell overlaps the circle. fn may return true to stop.
    query(x, y, r, fn) {
      const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const a = this.map.get(((cx & 0xffff) << 16) | (cy & 0xffff));
        if (!a) continue;
        for (let i = 0; i < a.length; i++) if (fn(a[i]) === true) return;
      }
    }
  }
  AX.Grid = Grid;

  // Unordered remove that keeps arrays dense.
  AX.removeAt = (arr, i) => { const last = arr.pop(); if (i < arr.length) arr[i] = last; };
})();
