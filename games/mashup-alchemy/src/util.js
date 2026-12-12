// Small helpers shared by every file.
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const MA = (root.MA = root.MA || {});
  const U = (MA.U = {});

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rnd = (a, b) => a + Math.random() * (b - a);
  U.pick = (list) => list[Math.floor(Math.random() * list.length)];
  U.slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  U.compact = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  // FNV-1a: a stable hash, so the same two things always give the same result on every device.
  U.hash = (s) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; // mix, so every bit is usable
    return h >>> 0;
  };
  // A seeded random number generator (mulberry32) for the daily wish.
  U.seeded = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Local calendar day as a number like 20261212.
  U.dayNumber = (d) => { d = d || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  U.dayBefore = (n) => { const d = new Date(Math.floor(n / 10000), (Math.floor(n / 100) % 100) - 1, n % 100); d.setDate(d.getDate() - 1); return U.dayNumber(d); };
  U.fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  U.mmss = (sec) => { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

  // ---------------------------------------------------------------- bit sets stored as base64 text
  U.bitsNew = (n) => new Uint8Array(Math.ceil(n / 8));
  U.bitGet = (bits, i) => (bits[i >> 3] >> (i & 7)) & 1;
  U.bitSet = (bits, i) => { bits[i >> 3] |= 1 << (i & 7); };
  U.bitsToText = (bits) => { let s = ''; for (let i = 0; i < bits.length; i++) s += String.fromCharCode(bits[i]); return btoa(s); };
  U.bitsFromText = (text, n) => {
    const bits = U.bitsNew(n);
    try { const s = atob(text || ''); for (let i = 0; i < s.length && i < bits.length; i++) bits[i] = s.charCodeAt(i); } catch (e) { /* damaged text: start empty */ }
    return bits;
  };

  if (typeof document === 'undefined') return;

  // ---------------------------------------------------------------- DOM
  U.$ = (sel, parent) => (parent || document).querySelector(sel);
  U.$$ = (sel, parent) => Array.from((parent || document).querySelectorAll(sel));
  // U.el('div.card.big', { text: 'Hi', onclick: fn }, [child, 'text'])
  U.el = (spec, props, kids) => {
    const parts = spec.split('.'), node = document.createElement(parts[0] || 'div');
    if (parts.length > 1) node.className = parts.slice(1).join(' ');
    if (props) for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), v);
      else if (k === 'data') for (const d in v) node.dataset[d] = v[d];
      else node.setAttribute(k, v === true ? '' : v);
    }
    if (kids) for (const kid of [].concat(kids)) if (kid != null && kid !== false) node.append(kid);
    return node;
  };
  U.clear = (node) => { while (node.firstChild) node.removeChild(node.firstChild); };
  // Runs an animation class once and removes it afterwards.
  U.flash = (node, cls, ms) => {
    node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls);
    clearTimeout(node['_t' + cls]); node['_t' + cls] = setTimeout(() => node.classList.remove(cls), ms || 600);
  };
  U.debounce = (fn, ms) => { let t = 0; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; };
  U.isTouch = () => (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
})();
