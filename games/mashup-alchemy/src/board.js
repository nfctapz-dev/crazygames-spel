// The board: things you drag around, drop on each other or tap to mix.
(function () {
  const MA = window.MA, U = MA.U, Mix = MA.Mix, G = MA.Game;
  const B = (MA.Board = {});
  const MAX = 80;
  let boardEl, chipsEl, panelEl, clearBtn;
  let chips = [], selected = null, rect = { left: 0, top: 0, width: 1, height: 1 }, W = 1, H = 1;
  let press = null, lastItem = { key: '', x: 0, y: 0, t: -1e9 }, saveTimer = 0;

  MA.colorOf = (it) => Mix.themes[(it.mash ? it.head : it).theme].color;
  // The look of a thing: used by the board, the list, the album and the hint card.
  MA.chip = function (it) {
    const c = U.el('div.chip' + (it.mash ? '.mash' : '') + (it.name.length > 19 ? '.long' : ''), { data: { key: it.key } });
    const e = U.el('span.e', { text: it.emoji });
    if (it.scale !== 1) { e.style.transform = 'scale(' + it.scale + ')'; if (it.scale > 1) e.style.margin = '0 ' + ((it.scale - 1) * 0.55).toFixed(2) + 'em'; }
    c.append(e, U.el('span.n', { text: it.name }));
    c.style.setProperty('--c', MA.colorOf(it));
    return c;
  };

  // ---------------------------------------------------------------- chips on the board
  function measure() { rect = boardEl.getBoundingClientRect(); W = Math.max(1, rect.width); H = Math.max(1, rect.height); }
  function apply(c) { c.el.style.left = c.x + 'px'; c.el.style.top = c.y + 'px'; }
  // keeps a chip inside the board and remembers where it is as a share of the board, so a resize keeps the picture
  function settle(c) {
    c.x = U.clamp(c.x, Math.min(c.w / 2 + 4, W / 2), Math.max(W - c.w / 2 - 4, W / 2));
    c.y = U.clamp(c.y, Math.min(c.h / 2 + 4, H / 2), Math.max(H - c.h / 2 - 4, H / 2));
    c.fx = c.x / W; c.fy = c.y / H;
    apply(c);
  }
  function add(key, x, y, opts) {
    const it = Mix.get(key);
    if (!it) return null;
    opts = opts || {};
    const body = MA.chip(it), el = U.el('div.bchip', null, body);
    const c = { key, it, x, y, fx: 0, fy: 0, w: 0, h: 0, el, body, dead: false };
    chipsEl.append(el);
    c.w = el.offsetWidth; c.h = el.offsetHeight;
    if (opts.free) apply(c); else settle(c);
    chips.push(c);
    if (opts.pop) U.flash(body, opts.fresh ? 'fresh' : 'pop', opts.fresh ? 1800 : 400);
    if (chips.length > MAX) { const old = chips.find((o) => o !== c && o !== selected && idle(o)); if (old) remove(old, true); }
    changed();
    return c;
  }
  function remove(c, anim) {
    if (c.dead) return;
    c.dead = true;
    chips = chips.filter((o) => o !== c);
    if (selected === c) selected = null;
    if (anim) { c.body.classList.add('gone'); setTimeout(() => c.el.remove(), 170); } else c.el.remove();
    changed();
  }
  function changed() {
    boardEl.classList.toggle('busy', chips.length > 0);
    clearBtn.hidden = chips.length < 2;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => G.setBoard(chips.filter((c) => !c.leaving).map((c) => { const e = { k: c.key, x: +c.fx.toFixed(4), y: +c.fy.toFixed(4) }; if (c.own) e.o = 1; return e; })), 500);
  }
  function front(c) { if (chipsEl.lastChild !== c.el) chipsEl.append(c.el); }
  const center = (c) => ({ x: rect.left + c.x, y: rect.top + c.y });

  // a free place near the middle: walks a spiral until nothing is in the way
  function freeSpot(w, h) {
    const cx = W / 2, cy = H * 0.46, step = Math.max(10, Math.min(W, H) / 22);
    for (let i = 0; i < 140; i++) {
      const an = i * 2.4, rad = step * Math.sqrt(i);
      const x = U.clamp(cx + Math.cos(an) * rad * 1.6, w / 2 + 6, W - w / 2 - 6), y = U.clamp(cy + Math.sin(an) * rad, h / 2 + 6, H - h / 2 - 6);
      if (!chips.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 + 8 && Math.abs(o.y - y) < (o.h + h) / 2 + 8)) return { x, y };
    }
    return { x: U.rnd(w, W - w), y: U.rnd(h, H - h) };
  }

  // ---------------------------------------------------------------- choosing
  function select(c) {
    if (selected === c) return;
    deselect();
    selected = c; c.el.classList.add('sel'); front(c);
  }
  function deselect() { if (selected) { selected.el.classList.remove('sel'); selected = null; } }
  B.deselect = deselect;
  B.selected = () => selected;
  B.removeSelected = function () { if (!selected) return false; const c = selected, p = center(c); remove(c, true); MA.sfx.trash(); MA.FX.burst(p.x, p.y, 'trash'); return true; };

  // ---------------------------------------------------------------- mixing
  function note(text, c) {
    const n = U.el('div.note', { text });
    n.style.left = c.x + 'px'; n.style.top = c.y - c.h / 2 - 6 + 'px';
    boardEl.append(n); setTimeout(() => n.remove(), 1350);
  }
  // Chip a has reached chip b: they become something, or bounce apart when nothing new comes out.
  function combine(a, b, opts) {
    opts = opts || {};
    a.el.classList.remove('fly');
    if (a.dead || b.dead) {                                             // one of them was cleared away on the way
      if (!a.dead) { if (opts.guest) back(a); else { settle(a); changed(); stay(a); } }
      if (!b.dead) stay(b);
      return null;
    }
    const out = G.mix(a.key, b.key), p = center(b);
    if (!out) {
      const side = b.x + b.w / 2 + a.w + 12 < W ? 1 : b.x - b.w / 2 - a.w - 12 > 0 ? -1 : 0;
      a.x = side ? b.x + side * ((a.w + b.w) / 2 + 8) : b.x; a.y = side ? b.y : b.y + (b.y + b.h + a.h + 8 < H ? 1 : -1) * ((a.h + b.h) / 2 + 8);
      a.el.classList.add('fly'); settle(a); changed(); setTimeout(() => a.el.classList.remove('fly'), 200);
      U.flash(a.body, 'shake', 400); U.flash(b.body, 'shake', 400);
      note('Nothing new', b);
      MA.sfx.nope(); MA.FX.burst(p.x, p.y, 'nope');
      stay(b);                                     // a second one of the same thing melts back into this one
      if (opts.guest) back(a); else stay(a);
      if (MA.UI) MA.UI.onNothing();
      return null;
    }
    const x = b.x, y = b.y;
    remove(a, true); remove(b, true);
    const r = add(out.key, x, y, { pop: true, fresh: out.isNew });
    if (out.isNew) {
      r.body.append(U.el('i.new', { text: 'NEW' }));
      setTimeout(() => { const n = r.body.querySelector('.new'); if (n) n.remove(); }, 5000);
      if (out.item.mash) { MA.sfx.mash(); MA.FX.burst(p.x, p.y, 'mash'); } else { MA.sfx.found(); MA.FX.burst(p.x, p.y, 'found'); }
    } else { MA.sfx.mix(); MA.FX.burst(p.x, p.y, 'mix'); }
    if (opts.select) select(r);
    meld(r);
    if (MA.UI) MA.UI.onMix(out, r);
    return r;
  }
  // A chip that is flying, or that waits for another chip to reach it, is busy: it cannot be grabbed or chosen.
  // Two things can keep a chip busy at once (it lands while its partner is already on the way), so they are counted.
  function hold(c) { c.holds = (c.holds || 0) + 1; c.busy = true; }
  function free(c) { c.holds = Math.max(0, (c.holds || 0) - 1); c.busy = c.holds > 0; }
  function mixing(c, on) { c.mixing = on; if (on) hold(c); else free(c); }
  function flyTo(c, x, y, then) {
    hold(c);
    c.el.classList.add('fly'); front(c);
    requestAnimationFrame(() => { c.x = x; c.y = y; apply(c); });
    setTimeout(() => { free(c); c.el.classList.remove('fly'); then(); }, 190);
  }
  const idle = (o) => !o.dead && !o.busy && !(press && press.c === o);
  // the newest chip of a thing that lies free on the board
  function lying(key, not) { for (let i = chips.length - 1; i >= 0; i--) { const o = chips[i]; if (o.key === key && o !== not && idle(o)) return o; } return null; }
  // The same thing never lies on the board twice, except what the player carried there from the list (own).
  // A mix made a thing that already lies there: the old one slides into the new one and is gone.
  function meld(r) {
    for (const o of chips.slice()) {
      if (o === r || o.key !== r.key || o.dead || o.leaving || o.mixing || o.own || (press && press.c === o)) continue;
      if (o === selected) select(r);
      hold(o); o.leaving = true; o.el.classList.add('fly');
      o.x = r.x; o.y = r.y; apply(o);
      setTimeout(() => remove(o, true), 150);
    }
  }
  // A chip stays on the board after all (its mix gave nothing, or it was put down). While it was busy a mix may
  // have made a second one of it, and meld left the busy one alone: now the two melt together.
  function stay(c) { if (!c.dead && !c.leaving && !c.own) meld(c); }
  // A thing that came from the list only for a mix, and nothing came of it: it leaves again after the shake,
  // so a "Nothing new" never leaves a second one of a thing lying on the board.
  function back(c) { if (c.dead || c.leaving) return; hold(c); c.leaving = true; changed(); setTimeout(() => remove(c, true), 420); }

  // A thing was tapped in the list (or in the hint card).
  //  - No chip is chosen: the thing lands on the board and is chosen. If it already lies there, that chip is chosen.
  //  - A chip is chosen: the thing joins it and they mix. If the thing already lies on the board, that chip goes.
  // Hammering on one thing must never pile up copies. So a second tap on the same spot within a moment counts as
  // a double click and does nothing, a thing that came from the list for a mix leaves again when nothing comes
  // of it, and when a mix makes a thing that already lies on the board, the two melt together (see meld).
  const DOUBLE = 300;
  B.tapItem = function (key, from) {
    const it = Mix.get(key);
    if (!it) return;
    measure();
    const now = performance.now(), px = from ? from.left + from.width / 2 : -1, py = from ? from.top + from.height / 2 : -1;
    if (lastItem.key === key && now - lastItem.t < DOUBLE && Math.abs(px - lastItem.x) < 12 && Math.abs(py - lastItem.y) < 12) return;
    lastItem = { key, x: px, y: py, t: now };
    const sx = from ? px - rect.left : W / 2, sy = from ? py - rect.top : H + 30;
    const s = selected && !selected.dead && !selected.mixing ? selected : null;
    if (s) {
      const had = lying(key, s), c = had || add(key, sx, sy, { free: true });
      if (!c) return;
      deselect();
      mixing(s, true); mixing(c, true);
      // the chosen chip may still be on its way to its place: meet it there
      flyTo(c, s.tx != null ? s.tx : s.x, s.ty != null ? s.ty : s.y, () => { mixing(s, false); mixing(c, false); combine(c, s, { guest: !had }); });
      MA.sfx.pick();
      return;
    }
    const have = lying(key);
    if (have) { select(have); U.flash(have.body, 'pop', 400); MA.sfx.select(); if (MA.UI) MA.UI.onSpawn(); return; }
    const c = add(key, sx, sy, { free: true });
    if (!c) return;
    const spot = freeSpot(c.w, c.h);
    c.tx = spot.x; c.ty = spot.y;
    select(c);                                    // chosen at once, so a quick second tap already has its partner
    MA.sfx.spawn();
    flyTo(c, spot.x, spot.y, () => { c.tx = c.ty = null; if (!c.dead) { settle(c); changed(); } });
    if (MA.UI) MA.UI.onSpawn();
  };
  B.clear = function () {
    if (!chips.length) return;
    deselect();
    for (const c of chips.slice()) remove(c, true);
    MA.sfx.clear();
  };
  B.dragging = () => !!(press && press.drag);
  B.count = () => chips.length;
  B.keys = () => chips.map((c) => c.key);
  // for the tests: what lies on the board and in which state
  B.dump = () => chips.map((c) => ({ key: c.key, busy: !!c.busy, mixing: !!c.mixing, own: !!c.own, sel: c === selected }));
  B.chipOf = (key) => chips.find((c) => c.key === key && !c.dead) || null;
  B.pointOf = (c) => center(c);

  // ---------------------------------------------------------------- pointer
  function targetFor(c, px, py) {
    let best = null, bestA = 0;
    for (const o of chips) {
      if (o === c || o.dead || o.busy) continue;
      const ix = Math.min(c.x + c.w / 2, o.x + o.w / 2) - Math.max(c.x - c.w / 2, o.x - o.w / 2);
      const iy = Math.min(c.y + c.h / 2, o.y + o.h / 2) - Math.max(c.y - c.h / 2, o.y - o.h / 2);
      if (ix <= 0 || iy <= 0) continue;
      let a = (ix * iy) / Math.min(c.w * c.h, o.w * o.h);
      if (Math.abs(px - o.x) < o.w / 2 && Math.abs(py - o.y) < o.h / 2) a += 2;      // the pointer is right on it
      if (a > bestA) { bestA = a; best = o; }
    }
    return bestA > 0.2 ? best : null;
  }
  function overPanel(e) { const r = panelEl.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
  function setTarget(t) {
    if (press.target === t) return;
    if (press.target) press.target.el.classList.remove('target');
    press.target = t;
    if (t) t.el.classList.add('target');
  }
  function startDrag(p) {
    clearTimeout(p.timer);
    p.drag = true; deselect();
    p.c.el.classList.add('drag'); front(p.c);
    MA.sfx.pick();
  }
  function onDown(e) {
    if (press || (e.pointerType === 'mouse' && e.button !== 0)) return;
    MA.Audio.unlock();
    const node = e.target.closest ? e.target.closest('.bchip') : null;
    if (!node) { if (e.target === boardEl || e.target === chipsEl || e.target.id === 'watermark' || (e.target.closest && e.target.closest('#watermark'))) deselect(); return; }
    const c = chips.find((o) => o.el === node);
    if (!c || c.busy) return;
    e.preventDefault();
    measure();
    press = { c, id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: e.clientX - rect.left - c.x, oy: e.clientY - rect.top - c.y, drag: false, target: null, trash: false, touch: e.pointerType !== 'mouse' };
    press.timer = setTimeout(() => { if (press && press.c === c && !press.drag) { press = null; MA.UI.info(c.key); } }, 600);
    try { node.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
  }
  function onMove(e) {
    const p = press;
    if (!p || e.pointerId !== p.id) return;
    if (!p.drag) { if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < (p.touch ? 9 : 5)) return; startDrag(p); }
    const c = p.c;
    c.x = e.clientX - rect.left - p.ox; c.y = e.clientY - rect.top - p.oy; apply(c);
    const trash = overPanel(e);
    if (trash !== p.trash) { p.trash = trash; panelEl.classList.toggle('trash', trash && !p.fromPanel); panelEl.classList.toggle('hot', trash); c.el.classList.toggle('over-trash', trash && !p.fromPanel); }
    setTarget(trash ? null : targetFor(c, e.clientX - rect.left, e.clientY - rect.top));
  }
  function onUp(e) {
    const p = press;
    if (!p || e.pointerId !== p.id) return;
    clearTimeout(p.timer);
    press = null;
    const c = p.c;
    try { c.el.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
    if (!p.drag) { if (e.type === 'pointerup') tap(c); return; }
    c.el.classList.remove('drag', 'over-trash'); panelEl.classList.remove('trash', 'hot');
    const t = p.target; if (t) t.el.classList.remove('target');
    if (c.dead) return;
    if (p.trash) {
      const pt = center(c); remove(c, true);
      if (!p.fromPanel) { MA.sfx.trash(); MA.FX.burst(pt.x, pt.y, 'trash'); if (MA.UI) MA.UI.onTrash(); }
      return;
    }
    if (p.fromPanel) c.own = true;                 // carried here on purpose: a second one of a thing may stay
    if (t && !t.dead && e.type === 'pointerup') { combine(c, t); return; }
    settle(c); changed(); stay(c); MA.sfx.drop();
    if (MA.UI) MA.UI.onDrop();
  }
  // A tap on a chip chooses it. A tap on a second chip sends the chosen one over, and they mix.
  // (There is no copying by double tap: hammering on a chip would fill the board with copies.)
  function tap(c) {
    if (c.dead || c.busy) return;
    const s = selected;
    if (s && s !== c && !s.dead && !s.busy) { deselect(); mixing(c, true); mixing(s, true); MA.sfx.pick(); flyTo(s, c.x, c.y, () => { mixing(c, false); mixing(s, false); combine(s, c); }); }
    else if (s === c) { deselect(); MA.sfx.click(); }
    else { select(c); MA.sfx.select(); }
  }
  // The list hands over a drag that started on one of its items.
  B.dragFromPanel = function (key, e) {
    if (press) return false;
    measure();
    const c = add(key, e.clientX - rect.left, e.clientY - rect.top, { free: true });
    if (!c) return false;
    press = { c, id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: 0, oy: 0, drag: false, target: null, trash: true, touch: e.pointerType !== 'mouse', fromPanel: true };
    startDrag(press);
    panelEl.classList.add('hot');
    return true;
  };

  // ---------------------------------------------------------------- start
  B.layout = function () {
    measure();
    for (const c of chips) { if (press && press.c === c) continue; c.x = c.fx * W; c.y = c.fy * H; settle(c); }
  };
  B.remeasure = function () { for (const c of chips) { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; } B.layout(); };
  // Puts the saved board back, or the first two things for a new player.
  B.restore = function () {
    for (const c of chips.slice()) remove(c, false);
    measure();
    const saved = G.S().board;
    if (saved) for (const s of saved.slice(0, MAX)) { if (Mix.get(s.k) && G.has(s.k)) { const c = add(s.k, U.clamp(s.x, 0, 1) * W, U.clamp(s.y, 0, 1) * H); if (c && s.o) c.own = true; } }
    else { add('water', W * 0.34, H * 0.47); add('fire', W * 0.66, H * 0.47); }
  };
  B.init = function () {
    boardEl = U.$('#board'); chipsEl = U.$('#chips'); panelEl = U.$('#panel'); clearBtn = U.$('#btn-clear');
    boardEl.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    boardEl.addEventListener('contextmenu', (e) => { e.preventDefault(); const n = e.target.closest('.bchip'), c = n && chips.find((o) => o.el === n); if (c) { if (press) { clearTimeout(press.timer); press = null; } MA.UI.info(c.key); } });
    clearBtn.addEventListener('click', () => B.clear());
    if (window.ResizeObserver) new ResizeObserver(() => B.layout()).observe(boardEl);
    window.addEventListener('resize', () => B.layout());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => B.remeasure());
    measure();
  };
})();
