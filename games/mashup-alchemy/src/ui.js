// Everything around the board: top bar, wishes, hints, messages, windows and the first-time guide.
(function () {
  const MA = window.MA, U = MA.U, Mix = MA.Mix, G = MA.Game, el = U.el;
  const UI = (MA.UI = {});
  let modalEl, toastsEl, wishesEl, hintBtn, hintCard, coachEl, boardEl, rankBtn;
  let hintHidden = false, onClose = null, queue = [], handAnim = null, handEl = null, coachTimer = 0;
  const S = () => G.S();
  const label = (it) => it.emoji + ' ' + it.name;
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

  // ---------------------------------------------------------------- top bar
  UI.top = function () {
    const r = G.rank();
    U.$('.rank-icon', rankBtn).textContent = r.cur.icon;
    U.$('.rank-name', rankBtn).textContent = r.cur.name;
    U.$('.rank-bar i', rankBtn).style.width = Math.round(U.clamp(r.part, 0, 1) * 100) + '%';
    U.$('.rank-bar em', rankBtn).textContent = r.next ? U.fmt(r.count) + ' / ' + U.fmt(r.next.at) : U.fmt(r.count) + ' / ' + U.fmt(G.total);
    UI.hints();
  };
  UI.hints = function () {
    const wait = G.hintWait();
    U.$('b', hintBtn).textContent = S().hints;
    U.$('small', hintBtn).textContent = wait && S().hints < G.HINT_CAP ? U.mmss(wait) : '';
    hintBtn.classList.toggle('active', !!S().hint);
  };

  // ---------------------------------------------------------------- wishes
  const WISH = { daily: { icon: '📅', title: 'Daily wish' }, wish: { icon: '⭐', title: 'Wish' }, far: { icon: '🌟', title: 'Big wish' } };
  UI.wishes = function (fresh) {
    U.clear(wishesEl);
    const list = G.wishList();
    for (const w of list) {
      const it = Mix.get(w.key), k = WISH[w.kind];
      const pill = el('button.wish.' + w.kind + (w.done ? '.done' : '') + (fresh ? '.in' : ''), { type: 'button', data: { key: w.key, kind: w.kind }, onclick: () => { MA.sfx.click(); UI.wishInfo(w); } }, [
        el('span.ico', { text: k.icon }),
        w.done ? el('span', { text: 'Daily wish done!' + (S().streak > 1 ? ' ' + S().streak + ' days in a row' : '') }) : el('span', { text: 'Make' }),
        w.done ? null : el('span.e', { text: it.emoji }), w.done ? null : el('span.t', { text: it.name }),
        w.done ? null : el('span.r', { text: '💡+' + w.hints }),
      ]);
      wishesEl.append(pill);
    }
    if (!list.length) wishesEl.append(el('div.wish.done', { text: '🏆 You found everything. Keep making mashups!' }));
  };
  UI.wishInfo = function (w) {
    const it = Mix.get(w.key), k = WISH[w.kind];
    if (w.done) return UI.open(sheet('small', k.icon + ' ' + k.title, [
      el('p.center', { text: 'Done for today! A new daily wish arrives tomorrow.' }),
      el('p.center', null, el('span.reward', { text: '🔥 ' + plural(S().streak, 'day') + ' in a row' })),
      buttons([['OK', 'plain', UI.close]]),
    ]));
    const steps = G.costOf(w.key);
    UI.open(sheet('small', k.icon + ' ' + k.title, [
      hero(it, false, 'Not found yet'),
      el('p', { text: 'Make ' + it.name + ' and earn ' + plural(w.hints, 'hint') + '.' + (w.kind === 'daily' ? ' A new daily wish arrives every day, and days in a row give more.' : '') }),
      el('p.muted', { text: steps <= 1 ? 'You already have both things it is made of.' : 'About ' + steps + ' discoveries away.' }),
      buttons([['💡 Show the next step', 'yellow', () => { UI.close(); UI.hint(w.key); }, '1 hint'], ['Close', 'plain', UI.close]]),
    ]));
  };

  // ---------------------------------------------------------------- hints
  // The hint button starts to glow when nothing new has been found for a while.
  let quiet = 0;
  UI.nudge = function (seconds) {
    quiet = seconds == null ? 0 : quiet + seconds;
    const on = quiet >= 45 && S().hints > 0 && !S().hint && modalEl.hidden && G.count() < G.total;
    hintBtn.classList.toggle('nudge', on);
  };
  UI.hintCard = function (pop) {
    const h = S().hint;
    hintBtn.classList.toggle('active', !!h);
    if (!h || hintHidden) { hintCard.hidden = true; return; }
    const a = Mix.get(h.a), b = Mix.get(h.b), t = h.target && Mix.get(h.target);
    const tap = (it) => { const c = MA.chip(it); c.addEventListener('click', () => MA.Board.tapItem(it.key, c.getBoundingClientRect())); return c; };
    U.clear(hintCard);
    hintCard.append(el('div.row', null, [el('span.ico', { text: '💡' }), el('span', { text: 'Mix' }), tap(a), el('span', { text: '+' }), tap(b), el('span', { text: '=' }), el('span.q', { text: '?' })]));
    if (t) hintCard.append(el('div.sub', { text: 'A step toward ' + label(t) }));
    hintCard.hidden = false;
    if (pop) U.flash(hintCard, 'pop', 400);
  };
  // Spends a hint (or shows the one already given). With a key the hint leads toward that thing.
  UI.hint = function (targetKey) {
    if (S().hint) { hintHidden = false; UI.hintCard(true); MA.sfx.click(); return; }
    const h = G.useHint(targetKey);
    if (h === 'empty') { MA.sfx.deny(); UI.hintShop(); return; }
    if (!h) { UI.toast('🏆 Nothing left to find. You have it all!', 'gold'); return; }
    hintHidden = false; UI.nudge();
    MA.sfx.hint(); UI.top(); UI.hintCard(true);
    U.flash(hintBtn, 'bump', 500);
    UI.coachDone(4);
  };
  UI.hintShop = function () {
    const canAd = !!(window.CG && window.CG.rewardedOk);
    const wait = el('b', { text: U.mmss(G.hintWait()) });
    const tick = setInterval(() => { if (!wait.isConnected) return clearInterval(tick); wait.textContent = U.mmss(G.hintWait()); if (S().hints > 0) { clearInterval(tick); UI.close(); } }, 500);
    UI.open(sheet('small', '💡 Out of hints', [
      el('p.center', null, ['A free hint arrives in ', wait, '.']),
      el('p.center.muted', { text: 'Wishes, new ranks and the daily wish give hints too.' }),
      buttons([canAd ? ['▶ Watch an ad', 'yellow', UI.adForHints, '+' + G.AD_HINTS + ' hints'] : null, ['OK', 'plain', UI.close]]),
    ]));
  };
  UI.adForHints = function () {
    const CG = window.CG;
    CG.gameplayStop();
    CG.rewardedAd({ pause: () => MA.Audio.adMute(true), resume: () => MA.Audio.adMute(false) }).then((ok) => {
      if (ok) { G.addHints(G.AD_HINTS); UI.close(); UI.top(); UI.toast('💡 +' + G.AD_HINTS + ' hints', 'gold'); MA.sfx.gift(); U.flash(hintBtn, 'bump', 500); }
      else { UI.toast('No ad right now. Try again later.'); if (modalEl.hidden) CG.gameplayStart(); }
    });
  };

  // ---------------------------------------------------------------- messages
  UI.toast = function (content, cls) {
    const t = el('div.toast' + (cls ? '.' + cls.split(' ').join('.') : ''), null, content);
    const most = boardEl.clientHeight < 330 ? 2 : 3;                 // a short board (phones) must not vanish behind messages
    while (toastsEl.children.length >= most) toastsEl.firstChild.remove();
    toastsEl.append(t);
    setTimeout(() => t.remove(), cls && cls.includes('tip') ? 6550 : cls && cls.includes('big') ? 3050 : 2750);
    return t;
  };
  const bigToast = (small, it, cls) => UI.toast([el('small', { text: small }), el('b', null, [el('span.e', { text: it.emoji }), ' ' + it.name])], 'big' + (cls ? ' ' + cls : ''));

  // The board tells us what a mix gave.
  UI.onMix = function (out) {
    if (out.isNew) bigToast(out.item.mash ? 'New mashup' : out.how === 'pun' || out.how === 'found' ? 'New discovery · wordplay!' : 'New discovery', out.item, out.item.mash ? 'mashup' : '');
    else if (out.recNew) UI.toast('📖 A new way to make ' + label(out.item));     // a thing known before, made in a new way
    // the first mashup ever: say once what it is (S.seen bit 1)
    if (out.isNew && out.item.mash && !(S().seen & 1)) {
      S().seen |= 1; G.commit();
      setTimeout(() => UI.toast([el('span.ico', { text: '🧬' }), el('span', { text: 'No recipe for that pair, so you got a mashup! Mashups mix too. Things with a gold dot still have real recipes to find.' })], 'tip'), 1300);
    }
    let wishWon = false;
    for (const ev of out.events) {
      if (ev.type === 'wish') {
        wishWon = true;
        const pill = wishesEl.querySelector('.wish[data-key="' + ev.key + '"]'), r = pill ? pill.getBoundingClientRect() : null;
        if (pill) U.flash(pill, 'win', 900);
        if (r) MA.FX.confetti(false, r.left + r.width / 2, r.bottom);
        setTimeout(() => { MA.sfx.wish(); UI.toast((ev.kind === 'daily' ? '📅 Daily wish done!' : ev.kind === 'far' ? '🌟 Big wish come true!' : '⭐ Wish come true!') + ' +' + ev.hints + ' 💡', 'gold'); U.flash(hintBtn, 'bump', 500); }, 450);
        if (ev.kind !== 'wish') window.CG.happytime();
      } else if (ev.type === 'mashGoal') {
        setTimeout(() => { UI.toast('🧬 ' + U.fmt(ev.n) + ' mashups! +' + ev.hints + ' 💡', 'gold'); MA.sfx.gift(); }, 600);
      } else if (ev.type === 'rank') {
        queue.push(() => UI.rankUp(ev));
      }
    }
    if (out.hintDone || !S().hint) UI.hintCard();
    if (out.isNew && !out.item.mash) UI.nudge();
    UI.top();
    if (wishWon) setTimeout(() => UI.wishes(true), 900); else if (out.isNew && !out.item.mash) UI.wishes();
    if (queue.length) setTimeout(UI.next, 900);
    UI.coachStep('mix', out);
  };
  UI.onNothing = function () {};
  UI.onSpawn = function () { UI.coachStep('spawn'); };
  UI.onDrop = function () {};
  UI.onTrash = function () {};
  UI.next = function () { if (modalEl.hidden && queue.length) queue.shift()(); };

  // ---------------------------------------------------------------- windows
  function sheet(size, title, kids, opts) {
    opts = opts || {};
    return el('div.sheet' + (size ? '.' + size : ''), null, [
      el('div.sheet-head', null, [el('div.sheet-title', null, title), opts.locked ? null : el('button.x', { type: 'button', text: '✕', 'aria-label': 'Close', onclick: () => { MA.sfx.click(); UI.close(); } })]),
      opts.tabs || null,
      el('div.sheet-body.scroll', null, kids),
    ]);
  }
  const buttons = (list) => el('div.buttons', null, list.filter(Boolean).map(([text, cls, fn, small]) => el('button.btn.' + cls, { type: 'button', onclick: () => { MA.sfx.click(); fn(); } }, [text, small ? el('small', { text: small }) : null])));
  function hero(it, unknown, tagText) {
    const big = el('div.big' + (it.two ? '.two' : ''), { text: it.emoji });
    big.style.setProperty('--c', MA.colorOf(it));
    if (unknown) { big.style.background = 'rgba(255,255,255,.08)'; big.style.filter = 'brightness(0) invert(.5)'; }
    const theme = it.mash ? { icon: '🧬', name: 'Mashup' } : Mix.themes[it.theme];
    return el('div.hero', null, [big, el('div', null, [el('h3', { text: unknown ? '???' : it.name }), el('span.tag', null, [el('span.ico', { text: theme.icon }), theme.name + (tagText ? ' · ' + tagText : '')])])]);
  }
  UI.open = function (node, opts) {
    opts = opts || {};
    U.clear(modalEl); modalEl.append(node); modalEl.hidden = false;
    modalEl.dataset.locked = opts.locked ? '1' : '';
    onClose = opts.onClose || null;
    MA.Board.deselect();
    window.CG.gameplayStop();
  };
  UI.close = function () {
    if (modalEl.hidden) return;
    modalEl.hidden = true; U.clear(modalEl);
    const fn = onClose; onClose = null;
    const hold = fn ? fn() : false;                    // true: the closer starts play again itself (after an ad)
    if (modalEl.hidden) { if (!hold) window.CG.gameplayStart(); if (queue.length) setTimeout(UI.next, 250); }
  };
  UI.isOpen = () => !modalEl.hidden;

  // one thing: what it is and how the player has made it so far
  UI.info = function (key) {
    const it = Mix.get(key);
    if (!it) return;
    if (!G.has(key)) return UI.unknown(key);
    MA.sfx.open();
    const kids = [hero(it)];
    const row = (a, b) => el('div.recipe', null, [MA.chip(a), '+', MA.chip(b)]);
    if (it.mash) {
      const parts = Mix.parts(it);
      kids.push(el('div.label', { text: 'A mashup of' }), el('div.recipe', null, parts.map((p) => MA.chip(p))));
      kids.push(el('p.muted', { text: 'Mashups come out when two things have no recipe. They can be mixed again like anything else, and their parts still react: try adding water to something with fire in it.' }));
    } else {
      const rec = G.recipesOf(key), use = G.usesOf(key);
      kids.push(el('div.label', { text: 'Ways you have made it · ' + rec.done.length + ' of ' + rec.total }));
      kids.push(rec.done.length ? el('div.recipes', null, rec.done.slice(0, 12).map(([a, b]) => row(a, b))) : el('p.muted', { text: it.depth === 0 ? 'One of the four things everything starts from.' : 'Not made by a recipe yet.' }));
      if (use.total) kids.push(el('div.label', { text: 'Recipes it is part of · ' + use.done + ' of ' + use.total }));
      kids.push(el('p.muted', { text: !use.total ? 'It is not part of any recipe, but it makes fine mashups. Try it with anything!' : G.isHot(key) ? '✨ It can make something new with a thing you already have.' : use.done >= use.total ? 'You have found every recipe it is part of.' : 'Nothing new with what you have right now. Find more things first.' }));
    }
    kids.push(buttons([['Add to board', '', () => { UI.close(); MA.Board.tapItem(key, null); }], ['Close', 'plain', UI.close]]));
    UI.open(sheet('small', 'About', kids));
  };
  UI.unknown = function (key) {
    const it = Mix.get(key);
    if (!it) return;
    MA.sfx.open();
    const steps = G.costOf(key);
    UI.open(sheet('small', 'Not found yet', [
      hero(it, true),
      el('p.muted', { text: steps <= 1 ? 'You already have both things it is made of!' : 'About ' + steps + ' discoveries away.' }),
      buttons([['💡 Show the next step', 'yellow', () => { UI.close(); UI.hint(key); }, '1 hint'], ['Close', 'plain', UI.close]]),
    ]));
  };

  // the album: every theme, with shapes for what is still missing
  let albumTab = 0;
  UI.album = function (tab) {
    if (tab != null) albumTab = tab;
    MA.sfx.open();
    const tabs = el('div.tabs.scroll'), grid = el('div.grid');
    Mix.themes.forEach((t, i) => {
      const c = G.themeCount(i);
      tabs.append(el('button.tab' + (i === albumTab ? '.on' : '') + (c.found === c.total ? '.full' : ''), { type: 'button', onclick: () => { MA.sfx.click(); UI.album(i); } }, [el('span.ico', { text: t.icon }), t.name, el('small', { text: c.found + '/' + c.total })]));
    });
    tabs.append(el('button.tab' + (albumTab === -1 ? '.on' : ''), { type: 'button', onclick: () => { MA.sfx.click(); UI.album(-1); } }, [el('span.ico', { text: '🧬' }), 'Mashups', el('small', { text: U.fmt(G.mashCount()) })]));
    tabs.addEventListener('wheel', (e) => { tabs.scrollLeft += e.deltaY + e.deltaX; e.preventDefault(); }, { passive: false });
    let note;
    if (albumTab === -1) {
      const keys = G.list('mash');
      note = keys.length ? 'Your ' + U.fmt(keys.length) + ' mashups, newest first. There is no end to these.' : 'No mashups yet. Mix two things that have no recipe!';
      for (let i = keys.length - 1; i >= Math.max(0, keys.length - 300); i--) { const it = Mix.get(keys[i]); if (it) grid.append(MA.chip(it)); }
    } else {
      const c = G.themeCount(albumTab);
      note = c.found === c.total ? 'Complete! You found all ' + c.total + '.' : 'Tap a shape to get a hint toward it.';
      const list = Mix.els.filter((e) => e.theme === albumTab), known = list.filter((e) => G.hasEl(e.i)), rest = list.filter((e) => !G.hasEl(e.i));
      for (const e of known) grid.append(MA.chip(e));
      for (const e of rest) { const c2 = el('div.chip.unknown', { data: { key: e.key } }, [el('span.e', { text: e.emoji }), el('span.n', { text: '???' })]); grid.append(c2); }
    }
    grid.addEventListener('click', (e) => { const n = e.target.closest('.chip'); if (n) UI.info(n.dataset.key); });
    const total = G.count(), body = [
      el('div.bar', null, [el('i', { style: { width: (total / G.total * 100).toFixed(1) + '%' } }), el('em', { text: U.fmt(total) + ' of ' + U.fmt(G.total) + ' found' })]),
      el('p.album-note', { text: note }), grid,
    ];
    UI.open(sheet('', '📖 Album', body, { tabs }));
    const on = tabs.querySelector('.on');
    if (on) tabs.scrollLeft = on.offsetLeft - tabs.clientWidth / 2 + on.offsetWidth / 2;
  };

  UI.rankInfo = function () {
    MA.sfx.open();
    const r = G.rank(), st = S().stats, t = Math.floor(st.time / 60);
    const rows = G.RANKS.map((k, i) => el('div.rankrow' + (i < r.index ? '.done' : i === r.index ? '.now' : '.locked'), null, [el('span.ico', { text: i <= r.index + 1 ? k.icon : '🔒' }), el('span.grow', { text: i <= r.index + 1 ? k.name : '???' }), el('small', { text: i === 0 ? 'start' : U.fmt(k.at) + ' found' })]));
    UI.open(sheet('mid', r.cur.icon + ' ' + r.cur.name, [
      el('p', { text: r.next ? 'Find ' + plural(r.next.at - r.count, 'more thing') + ' to become ' + r.next.name + '. Every new rank gives 2 hints.' : 'You found everything there is. Incredible!' }),
      r.count < G.total ? el('p.reach', { text: '✨ ' + plural(G.readyNow(), 'new thing') + ' can be made right now from what you have.' }) : null,
      el('div.stats', null, [
        el('div.stat', null, [el('b', { text: U.fmt(r.count) }), el('small', { text: 'things found' })]),
        el('div.stat', null, [el('b', { text: U.fmt(G.mashCount()) }), el('small', { text: 'mashups' })]),
        el('div.stat', null, [el('b', { text: U.fmt(st.wishes) }), el('small', { text: 'wishes' })]),
        el('div.stat', null, [el('b', { text: U.fmt(st.mixes) }), el('small', { text: 'mixes' })]),
        el('div.stat', null, [el('b', { text: t >= 60 ? Math.floor(t / 60) + 'h ' + (t % 60) + 'm' : t + 'm' }), el('small', { text: 'played' })]),
      ]),
      el('div.label', { text: 'Ranks' }), el('div.ranklist', null, rows),
    ]));
  };
  UI.rankUp = function (ev) {
    const next = G.RANKS[ev.index + 1];
    MA.sfx.rank(); MA.FX.confetti(true); window.CG.happytime();
    U.flash(rankBtn, 'up', 600);
    UI.open(sheet('small', 'New rank!', [
      el('div.center', null, [
        el('div.medal', { text: ev.rank.icon }), el('div.bigname', { text: ev.rank.name }),
        el('p', { text: ev.last ? 'You found every single thing. You are a legend!' : 'You have found ' + U.fmt(G.count()) + ' things.' + (next ? ' Next rank: ' + next.name + ' at ' + U.fmt(next.at) + '.' : '') }),
        el('span.reward', { text: '💡 +' + ev.hints + ' hints' }),
      ]),
      buttons([['Keep mixing', 'yellow', UI.close]]),
    ], { locked: true }), { locked: true, onClose: () => {
      // a natural break: the platform may show an ad here
      window.CG.midgameAd({ pause: () => MA.Audio.adMute(true), resume: () => MA.Audio.adMute(false) }).then(() => { if (modalEl.hidden) window.CG.gameplayStart(); });
      return true;
    } });
  };

  UI.settings = function () {
    MA.sfx.open();
    const set = S().set;
    const toggle = (key, icon, text, sub) => {
      const b = el('button.rowbtn' + (set[key] ? '.on' : ''), { type: 'button' }, [el('span.ico', { text: icon }), el('span.grow', null, [text, sub ? el('small', { text: sub }) : null]), el('span.switch')]);
      b.addEventListener('click', () => { set[key] = !set[key]; b.classList.toggle('on', set[key]); G.commit(); MA.Audio.apply(); MA.sfx.click(); if (key === 'dots') MA.Panel.refresh(); });
      return b;
    };
    UI.open(sheet('small', '⚙️ Settings', [el('div.rows', null, [
      toggle('sfx', '🔊', 'Sound'), toggle('music', '🎵', 'Music'),
      toggle('dots', '✨', 'Sparkle dots', 'A dot marks things that can still make something new'),
      el('button.rowbtn', { type: 'button', onclick: () => { MA.sfx.click(); UI.howTo(); } }, [el('span.ico', { text: '❓' }), el('span.grow', { text: 'How to play' })]),
      el('button.rowbtn', { type: 'button', onclick: () => { MA.sfx.click(); UI.confirmReset(); } }, [el('span.ico', { text: '🗑️' }), el('span.grow', null, ['Start over', el('small', { text: 'Erases everything you have found' })])]),
    ]), el('p.muted.center', { style: { marginTop: '1rem', fontSize: '.78rem' }, text: 'Fonts: Lilita One and Fredoka (SIL Open Font License). Pictures are your device\'s emoji.' })]));
  };
  UI.confirmReset = function () {
    UI.open(sheet('small', 'Start over?', [
      el('p.center', { text: 'This erases all ' + U.fmt(G.count()) + ' things and ' + U.fmt(G.mashCount()) + ' mashups you have found. It cannot be undone.' }),
      buttons([['Erase everything', 'red', () => { G.reset(); UI.close(); MA.Board.restore(); MA.Panel.setFilter('all'); hintHidden = false; UI.refresh(); UI.coachStart(); UI.toast('Fresh start. Have fun!'); }], ['Cancel', 'plain', UI.close]]),
    ]));
  };
  UI.howTo = function () {
    const step = (icon, html) => el('div.step', null, [el('span.ico', { text: icon }), el('span', { html })]);
    UI.open(sheet('mid', '❓ How to play', [el('div.steps', null, [
      step('🖱️', '<b>Drag</b> one thing onto another to mix them. Everything mixes with everything.'),
      step('👆', '<b>Tap</b> a thing in your list to put it on the board. Tap another one and they mix right away.'),
      step('✨', 'Things with a <b>gold dot</b> can still make something new with what you have.'),
      step('🧬', 'No recipe? You get a <b>mashup</b>. Mashups mix too, and their parts still react.'),
      step('⭐', '<b>Wishes</b> are goals. Make one to earn hints. The daily wish gives the most.'),
      step('💡', 'A <b>hint</b> shows two things to mix for something new. A free one arrives every few minutes.'),
      step('🗑️', 'Drag a thing back to the list to remove it. <b>Right click</b> or hold a thing for details.'),
    ]), buttons([['Got it', 'yellow', UI.close]])]));
  };

  // ---------------------------------------------------------------- first-time guide
  // S.tut: 0 drag the first two together, 1 tap the list, 2 look at the wishes, 3 the hint button, 4 done
  function coach(text, x, y, cls) {
    coachEl.className = cls || ''; coachEl.textContent = text;
    coachEl.style.left = x + 'px'; coachEl.style.top = y + 'px'; coachEl.hidden = false;
  }
  function stopHand() { if (handAnim) { handAnim.cancel(); handAnim = null; } if (handEl) { handEl.remove(); handEl = null; } }
  UI.coachHide = function () { coachEl.hidden = true; stopHand(); clearTimeout(coachTimer); };
  UI.coachStart = function () {
    UI.coachHide();
    const t = S().tut, B = MA.Board, r = boardEl.getBoundingClientRect(), portrait = window.innerWidth <= window.innerHeight;
    if (t >= 4 || r.width < 50) return;
    if (t === 0) {
      const a = B.chipOf('water'), b = B.chipOf('fire');
      if (!a || !b) { coach('Drag one thing onto another to mix them', r.width / 2, Math.max(8, r.height * 0.12), 'down'); return; }
      coach('Drag Water onto Fire', (a.x + b.x) / 2, Math.max(4, Math.min(a.y, b.y) - a.h * 2.9), '');
      handEl = el('div.hand', { text: '👆' }); boardEl.append(handEl);
      const k = (c) => ({ left: c.x + 'px', top: c.y + 'px' });
      handAnim = handEl.animate([Object.assign({ opacity: 0, offset: 0 }, k(a)), Object.assign({ opacity: 1, offset: 0.15 }, k(a)), Object.assign({ opacity: 1, offset: 0.7 }, k(b)), Object.assign({ opacity: 0, offset: 0.9 }, k(b)), Object.assign({ opacity: 0, offset: 1 }, k(b))], { duration: 1900, iterations: Infinity, easing: 'ease-in-out' });
    } else if (t === 1) {
      if (portrait) coach('Tap things in your list. Tap two in a row and they mix!', r.width / 2, r.height - 78, '');
      else coach('Tap things in your list. Tap two in a row and they mix!', r.width - 150, r.height * 0.3, 'side');
    } else if (t === 2) {
      coach('Wishes are goals. Make one to earn a hint!', Math.min(r.width / 2, 170), 14, 'down');
      coachTimer = setTimeout(() => UI.coachDone(3), 9000);
    } else if (t === 3) {
      coach('Stuck? A hint shows what to mix', Math.max(120, r.width - 150), 14, 'down');
      coachTimer = setTimeout(() => UI.coachDone(4), 8000);
    }
  };
  UI.coachDone = function (step) { if (S().tut < step) { S().tut = step; G.commit(); UI.coachStart(); } };
  let mixes = 0;
  UI.coachStep = function (what, out) {
    const t = S().tut;
    if (t >= 4) return;
    if (what === 'mix') { mixes++; if (t === 0 && out) UI.coachDone(1); else if (t === 1 && mixes >= 3) UI.coachDone(2); else if (t === 2 && mixes >= 6) UI.coachDone(3); else if (t === 3 && mixes >= 10) UI.coachDone(4); }
    else if (what === 'spawn' && t === 0) UI.coachHide();
  };

  // ---------------------------------------------------------------- start
  UI.refresh = function () { UI.top(); UI.wishes(); UI.hintCard(); MA.Panel.refresh(false); };
  UI.init = function () {
    modalEl = U.$('#modal'); toastsEl = U.$('#toasts'); wishesEl = U.$('#wishes'); hintBtn = U.$('#btn-hint'); hintCard = U.$('#hintcard'); coachEl = U.$('#coach'); boardEl = U.$('#board'); rankBtn = U.$('#rank');
    hintBtn.addEventListener('click', () => UI.hint());
    U.$('#btn-album').addEventListener('click', () => UI.album());
    U.$('#btn-settings').addEventListener('click', () => UI.settings());
    rankBtn.addEventListener('click', () => UI.rankInfo());
    modalEl.addEventListener('pointerdown', (e) => { if (e.target === modalEl && !modalEl.dataset.locked) UI.close(); });
    G.on('hints', UI.hints);
    window.addEventListener('resize', U.debounce(() => { if (!coachEl.hidden) UI.coachStart(); }, 200));
    UI.top(); UI.wishes(); UI.hintCard();
  };
})();
