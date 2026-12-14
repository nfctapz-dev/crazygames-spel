// The list of everything found: search, sort, theme filter, and where a drag onto the board begins.
(function () {
  const MA = window.MA, U = MA.U, Mix = MA.Mix, G = MA.Game;
  const P = (MA.Panel = {});
  const PAGE = 120;
  // 'hot' shows only the things that can still make something new with what the player has
  const FILTERS = [{ id: 'all', name: 'All', icon: '📋' }, { id: 'hot', name: 'Can make new', icon: '✨' }, { id: 'els', name: 'Elements', icon: '⚗️' }, { id: 'mash', name: 'Mashups', icon: '🧬' }]
    .concat(Mix.themes.map((t, i) => ({ id: 't' + i, name: t.name, icon: t.icon, theme: i })));
  let listEl, filtersEl, searchEl, sortBtn, clearX;
  let filter = 'all', query = '', items = [], shown = 0, down = null;

  function compute() {
    const f = FILTERS.find((x) => x.id === filter) || FILTERS[0];
    const keys = G.list(f.id === 'mash' ? 'mash' : f.id === 'all' ? 'all' : 'els');
    items = [];
    for (let i = keys.length - 1; i >= 0; i--) {                  // newest first
      const it = Mix.get(keys[i]);
      if (!it || (f.theme != null && it.theme !== f.theme) || (f.id === 'hot' && !G.isHot(it.key))) continue;
      if (query && !it.name.toLowerCase().includes(query)) continue;
      items.push(it);
    }
    const az = G.S().sort === 'az';
    if (az) items.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    if (query) {                                                   // names that start with the search come first
      const first = items.filter((it) => it.name.toLowerCase().startsWith(query));
      items = first.concat(items.filter((it) => !it.name.toLowerCase().startsWith(query)));
    }
  }
  function chipFor(it) {
    const c = MA.chip(it);
    if (!it.mash && G.S().set.dots && G.isHot(it.key)) c.classList.add('hot');
    return c;
  }
  function more(upTo) {
    const frag = document.createDocumentFragment(), end = Math.min(items.length, Math.max(shown + PAGE, upTo || 0));
    for (; shown < end; shown++) frag.append(chipFor(items[shown]));
    listEl.append(frag);
  }
  function render(keep) {
    const top = listEl.scrollTop, had = shown;
    U.clear(listEl); shown = 0;
    if (!items.length) {
      listEl.append(U.el('div.empty', { text: query ? 'Nothing found for "' + query + '"' : filter === 'mash' ? 'No mashups yet. Mix two things that have no recipe and see what happens!' : filter === 'hot' ? 'You found everything there is to find. Mashups never run out!' : 'Nothing here yet. Keep mixing!' }));
      return;
    }
    more(keep ? had : 0);
    listEl.scrollTop = keep ? top : 0;
  }
  // The grey text in the search box is shortened when it does not fit, so it is never cut off in a narrow list.
  // Measuring costs a layout, so it is only done again when the text gets longer or the window changes.
  let ruler = null, fitKey = '', short = false;
  function fits(text) {
    const cs = getComputedStyle(searchEl);
    ruler = ruler || document.createElement('canvas').getContext('2d');
    ruler.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    return Math.max(ruler.measureText(text.replace(/\d/g, '0')).width, ruler.measureText(text.replace(/\d/g, '8')).width) <= searchEl.clientWidth - 3;
  }
  function head(again) {
    const n = G.list('all').length, full = 'Search ' + U.fmt(n) + ' things', key = full.length + '|' + G.S().sort + '|' + window.innerWidth + 'x' + window.innerHeight;
    if (again === true || key !== fitKey) { fitKey = key; short = !fits(full); }
    searchEl.placeholder = short ? 'Search' : full;
    sortBtn.textContent = G.S().sort === 'az' ? 'A–Z' : 'New';
    sortBtn.title = G.S().sort === 'az' ? 'Sorted by name' : 'Newest first';
    clearX.hidden = !query;
  }
  P.refresh = function (keep) { compute(); render(keep !== false); head(); };
  P.head = head;
  // A new thing was found: show it at the top with a glow.
  // The list holds still while the player is tapping in it, so nothing jumps away under the finger and a quick
  // next tap cannot land on the wrong thing. The new thing is put in a moment after the last tap.
  const QUIET = 400;
  let touched = -1e9, fresh = [], later = 0;
  function putIn() {
    clearTimeout(later); later = 0;
    if (!fresh.length) return;
    const wait = down ? 120 : touched + QUIET - performance.now();
    if (wait > 0) { later = setTimeout(putIn, wait + 4); return; }
    const keys = fresh; fresh = [];
    compute(); render(true); head();
    for (const key of keys) { const node = listEl.querySelector('.chip[data-key="' + key + '"]'); if (node) U.flash(node, 'fresh', 1800); }
  }
  P.onFound = function (key) { fresh.push(key); putIn(); };
  P.setFilter = function (id) {
    filter = id;
    for (const b of filtersEl.children) b.classList.toggle('on', b.dataset.id === id);
    const on = filtersEl.querySelector('.on');
    if (on && on.scrollIntoView) { const r = on.getBoundingClientRect(), fr = filtersEl.getBoundingClientRect(); if (r.left < fr.left || r.right > fr.right) filtersEl.scrollLeft += r.left - fr.left - 20; }
    P.refresh(false);
  };
  P.focusSearch = function () { searchEl.focus(); };
  P.rectOf = (key) => { const n = listEl.querySelector('.chip[data-key="' + key + '"]'); return n ? n.getBoundingClientRect() : null; };

  P.init = function () {
    listEl = U.$('#list'); filtersEl = U.$('#filters'); searchEl = U.$('#search'); sortBtn = U.$('#btn-sort'); clearX = U.$('#search-x');
    for (const f of FILTERS) filtersEl.append(U.el('button.filter' + (f.id === filter ? '.on' : ''), { type: 'button', title: f.name, data: { id: f.id }, onclick: () => { MA.sfx.click(); P.setFilter(f.id); } }, [U.el('span.ico', { text: f.icon }), U.el('span.fl', { text: f.name })]));
    // the wheel moves these rows sideways
    for (const row of [filtersEl, U.$('#wishes')]) row.addEventListener('wheel', (e) => { row.scrollLeft += e.deltaY + e.deltaX; e.preventDefault(); }, { passive: false });
    window.addEventListener('resize', () => head(true));
    sortBtn.addEventListener('click', () => { G.S().sort = G.S().sort === 'az' ? 'new' : 'az'; G.commit(); MA.sfx.click(); P.refresh(false); });
    searchEl.addEventListener('input', () => { query = searchEl.value.trim().toLowerCase(); P.refresh(false); });
    searchEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { searchEl.value = ''; query = ''; searchEl.blur(); P.refresh(false); e.stopPropagation(); }
      else if (e.key === 'Enter' && !e.repeat && items.length) { const n = listEl.querySelector('.chip'); MA.Board.tapItem(items[0].key, n ? n.getBoundingClientRect() : null); searchEl.select(); }
    });
    clearX.addEventListener('click', () => { searchEl.value = ''; query = ''; P.refresh(false); searchEl.focus(); });
    listEl.addEventListener('scroll', () => { if (shown < items.length && listEl.scrollTop + listEl.clientHeight > listEl.scrollHeight - 320) more(); });

    // A press on a thing: a tap adds it to the board, a drag carries it there.
    // With a finger the list also scrolls, so a thing is only picked up after a short hold.
    listEl.addEventListener('pointerdown', (e) => {
      const node = e.target.closest('.chip');
      if (!node || down || (e.pointerType === 'mouse' && e.button !== 0)) return;
      MA.Audio.unlock();
      touched = performance.now();
      const d = (down = { key: node.dataset.key, node, id: e.pointerId, sx: e.clientX, sy: e.clientY, t0: performance.now(), touch: e.pointerType !== 'mouse', picked: false, moved: false, timer: 0 });
      if (d.touch) d.timer = setTimeout(() => { if (down === d && !d.moved) { d.picked = true; node.classList.add('picked'); MA.sfx.pick(); } }, 190);
    });
    window.addEventListener('pointermove', (e) => {
      const d = down;
      if (!d || e.pointerId !== d.id) return;
      const far = Math.hypot(e.clientX - d.sx, e.clientY - d.sy);
      if (d.touch && !d.picked) { if (far > 9) { d.moved = true; clearTimeout(d.timer); } return; }
      if (far > (d.touch ? 6 : 5)) { down = null; clearTimeout(d.timer); d.node.classList.remove('picked'); MA.Board.dragFromPanel(d.key, e); }
    });
    const end = (e) => {
      const d = down;
      if (!d || e.pointerId !== d.id) return;
      down = null; clearTimeout(d.timer); d.node.classList.remove('picked');
      if (e.type !== 'pointerup' || d.moved) return;
      if (d.touch && d.picked && performance.now() - d.t0 > 520) { MA.UI.info(d.key); return; }   // a long press shows the card
      touched = performance.now();
      MA.Board.tapItem(d.key, d.node.getBoundingClientRect());
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // while a thing is being carried the list must not scroll under the finger
    listEl.addEventListener('touchmove', (e) => { if ((down && down.picked) || MA.Board.dragging()) e.preventDefault(); }, { passive: false });
    listEl.addEventListener('contextmenu', (e) => { e.preventDefault(); const node = e.target.closest('.chip'); if (node) { if (down) { clearTimeout(down.timer); down.node.classList.remove('picked'); down = null; } MA.UI.info(node.dataset.key); } });
    G.on('change', (out) => { if (out.isNew) P.onFound(out.key); });
    P.refresh(false);
  };
})();
