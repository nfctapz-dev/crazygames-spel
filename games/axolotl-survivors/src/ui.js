// Everything on top of the game picture: HUD, upgrade cards, chest, pause, results and the menus.
(function () {
  const AX = window.AX, D = AX.D, G = AX.G, Art = AX.Art, Save = AX.save, fmt = AX.fmt, fmtTime = AX.fmtTime, clamp = AX.clamp;
  const UI = (AX.UI = { touch: false, panel: null, lock: 0 });
  let root, els = {}, last = {}, stageIdx = 0, questTab = 'daily', timers = [], heroT = 0, chestDone = null;
  const $ = (sel, r) => (r || root).querySelector(sel);
  const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const icon = (id, cls) => '<img class="ic ' + (cls || '') + '" src="' + Art.iconURL(id) + '" alt="" draggable="false">';
  const later = (ms, fn) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const sfx = (n) => AX.sfx[n] && AX.sfx[n]();
  // Key caps follow the player's keyboard: the keys are read by position, so on AZERTY the hint says ZQSD.
  const CAPS = { KeyW: 'W', KeyA: 'A', KeyS: 'S', KeyD: 'D', KeyP: 'P', KeyR: 'R' };
  try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { for (const k in CAPS) { const v = m.get(k); if (v && v.length === 1) CAPS[k] = v.toUpperCase(); } }).catch(() => {}); } catch (e) { /* not available here */ }
  UI.learnKey = (e) => { if (CAPS[e.code] && e.key && e.key.length === 1 && /[a-z]/i.test(e.key)) CAPS[e.code] = e.key.toUpperCase(); };
  const cap = (...codes) => codes.map((k) => '<kbd>' + CAPS[k] + '</kbd>').join('');
  UI.cap = cap;
  const OVER = ['levelup', 'chest', 'pause', 'result', 'panel'];
  const show = (el, on) => { el.classList.toggle('hidden', !on); if (root && els.panel) root.classList.toggle('busy', OVER.some((k) => !els[k].classList.contains('hidden'))); };

  // ---------------------------------------------------------------- set-up
  UI.init = function () {
    root = document.getElementById('ui');
    UI.touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    root.innerHTML = '';
    els.hud = make(`<div id="hud" class="hidden">
      <div class="xp"><i></i><b class="t stroke">LV 1</b></div>
      <div class="hud-left"><div class="slots w"></div><div class="slots p"></div></div>
      <div class="hud-mid"><div class="timer t stroke">0:00</div><div class="boss hidden"><span class="t stroke"></span><div class="bar"><i></i></div></div></div>
      <div class="hud-right"><div class="stats"><div class="stat kills"><b class="stroke">0</b>${icon('skull')}</div><div class="stat coins"><b class="stroke">0</b>${icon('coin')}</div></div><button class="ibtn hit" data-act="pause" aria-label="Pause">${icon('pause')}</button></div>
      <div class="banner"></div>
      <div class="hint off"><div></div></div>
      <div class="joy"><i></i></div>
    </div>`);
    els.dash = make(UI.touch ? `<button class="dash hit" data-dash="1" aria-label="Dash">${icon('dash')}<i></i></button>` : `<div class="dash key">${icon('dash')}<span>SPACE</span><i></i></div>`);
    els.hud.appendChild(els.dash);
    els.levelup = make('<div id="levelup" class="overlay hidden"></div>');
    els.chest = make('<div id="chest" class="overlay hidden hit" data-act="chestskip"></div>');
    els.pause = make('<div id="pause" class="overlay hidden"></div>');
    els.result = make('<div id="result" class="overlay hidden"></div>');
    els.menu = make(`<div id="menu" class="hidden">
      <div class="menu-top"><div><div class="pill coins-pill">${icon('coin')}<b>0</b></div><div class="hello"></div></div>
        <div class="right"><button class="ibtn hit" data-act="settings" aria-label="Settings">${icon('gear')}</button></div></div>
      <div class="logo-wrap"></div>
      <div class="hero hit" data-act="axo"><canvas></canvas><div class="nm t stroke"></div></div>
      <div class="stage-sel"><button class="arrow hit" data-act="stage-" aria-label="Previous stage"></button><div class="stage-card"><b></b><span></span></div><button class="arrow r hit" data-act="stage+" aria-label="Next stage"></button></div>
      <div class="play-wrap"><button class="btn green play hit" data-act="play">PLAY</button></div>
      <div class="menu-nav"><div class="nav-l">
        <button class="nav hit" data-act="axo">${icon('axo')}<b>Axolotls</b></button>
        <button class="nav hit" data-act="shop">${icon('upgrade')}<b>Upgrades</b></button></div><div class="nav-r">
        <button class="nav hit" data-act="quests">${icon('quest')}<b>Quests</b></button>
        <button class="nav hit gift" data-act="gift">${icon('gift')}<b>Daily Gift</b></button></div></div>
    </div>`);
    els.panel = make('<div id="panel" class="overlay hidden"></div>');
    els.toasts = make('<div class="toasts"></div>');
    for (const k of ['hud', 'menu', 'levelup', 'chest', 'pause', 'result', 'panel', 'toasts']) root.appendChild(els[k]);
    Object.assign(els, { xpFill: $('.xp i'), xpText: $('.xp b'), xp: $('.xp'), timer: $('.timer'), kills: $('.kills b'), coins: $('.coins b'), boss: $('.hud-mid .boss'), bossName: $('.hud-mid .boss span'), bossFill: $('.hud-mid .boss i'),
      banner: $('.banner'), hint: $('.hint'), joy: $('.joy'), knob: $('.joy i'), slotsW: $('.slots.w'), slotsP: $('.slots.p'), dashFill: $('i', els.dash), hero: $('.hero canvas'), heroName: $('.hero .nm') });
    $('.logo-wrap').appendChild(Art.logoEl(520));
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled || UI.adBusy) return;
      if (performance.now() < UI.lock && b.classList.contains('card')) return;
      act(b.dataset.act, b);
    });
    window.addEventListener('resize', UI.layout);
    UI.layout();
    AX.on('start', () => { last = {}; slots(); els.banner.innerHTML = ''; show(els.boss, false); });
    AX.on('build', slots);
    AX.on('levelup', levelUp);
    AX.on('chest', chest);
    AX.on('resume', () => { show(els.levelup, false); show(els.chest, false); });
    AX.on('banner', (b) => UI.banner(b.text, b.kind));
    AX.on('bossSpawn', (e) => { els.bossName.textContent = e.boss.name; show(els.boss, true); });
    AX.on('bossDie', () => show(els.boss, false));
  };
  UI.layout = function () {
    const w = window.innerWidth, h = window.innerHeight, portrait = h > w * 1.05;
    const u = portrait ? Math.min(w / 64, h / 112) : Math.min(w / 160, h / 90);
    root.style.setProperty('--u', u.toFixed(3) + 'px');
    root.classList.toggle('portrait', portrait);
    root.classList.toggle('short', !portrait && w / h > 2.05);
    root.classList.toggle('touch', UI.touch);
    UI.u = u; UI.portrait = portrait;
  };

  // ---------------------------------------------------------------- HUD
  function slots() {
    const p = G.p; if (!p) return;
    els.slotsW.innerHTML = p.weapons.map((w) => '<div class="slot ' + (w.evolved ? 'evo' : w.level >= D.weaponMax ? 'max' : '') + '">' + icon(w.def.id) + (w.evolved ? '' : '<b>' + w.level + '</b>') + '</div>').join('');
    els.slotsP.innerHTML = p.passives.map((s) => '<div class="slot ' + (s.level >= D.passive(s.id).max ? 'max' : '') + '">' + icon(s.id) + '<b>' + s.level + '</b></div>').join('');
  }
  UI.showHud = (on) => show(els.hud, on);
  UI.banner = function (text, kind) {
    els.banner.innerHTML = '<div class="show t stroke ' + (kind || 'warn') + '">' + esc(text) + '</div>';
    sfx('banner');
  };
  UI.hint = function (html) {
    if (!html) { els.hint.classList.add('off'); return; }
    els.hint.firstElementChild.innerHTML = html; els.hint.classList.remove('off');
  };
  UI.joy = function (on, x, y, kx, ky) {
    els.joy.classList.toggle('on', !!on);
    if (on) { els.joy.style.transform = 'translate(' + x + 'px,' + y + 'px)'; els.knob.style.transform = 'translate(' + kx + 'px,' + ky + 'px)'; }
  };
  // Called every frame from the main loop.
  UI.frame = function (dt) {
    const p = G.p;
    if (p && !els.hud.classList.contains('hidden')) {
      const t = Math.floor(G.t); if (t !== last.t) { last.t = t; els.timer.textContent = fmtTime(t); }
      if (G.kills !== last.kills) { last.kills = G.kills; els.kills.textContent = fmt(G.kills); }
      const coins = Math.floor(G.coins); if (coins !== last.coins) { last.coins = coins; els.coins.textContent = fmt(coins); }
      const xk = clamp(p.xp / p.xpNext, 0, 1); if (Math.abs(xk - (last.xk || 0)) > 0.003 || (xk === 0 && last.xk !== 0)) { last.xk = xk; els.xpFill.style.transform = 'scaleX(' + xk.toFixed(3) + ')'; }
      if (p.level !== last.level) { last.level = p.level; els.xpText.textContent = 'LV ' + p.level; els.xp.classList.remove('flash'); void els.xp.offsetWidth; els.xp.classList.add('flash'); }
      if (G.boss) { const bk = clamp(G.boss.hp / G.boss.maxHp, 0, 1); if (Math.abs(bk - (last.bk || 0)) > 0.002) { last.bk = bk; els.bossFill.style.transform = 'scaleX(' + bk.toFixed(3) + ')'; } }
      const dk = p.dashCd > 0 ? clamp(p.dashCd / (D.player.dashCd * p.stats.dashCd), 0, 1) : 0;
      if (Math.abs(dk - (last.dk || 0)) > 0.01 || (dk === 0 && last.dk !== 0)) { last.dk = dk; if (UI.touch) els.dashFill.style.height = (dk * 100).toFixed(1) + '%'; else els.dashFill.style.width = (dk * 100).toFixed(1) + '%'; }
    }
    if (!els.menu.classList.contains('hidden')) hero(dt);
  };

  // ---------------------------------------------------------------- level-up cards
  function cardHTML(c, i) {
    let kind, cls, ic, extra = '';
    const p = G.p;
    if (c.kind === 'weapon') {
      cls = 'weapon' + (c.isNew ? ' new' : ''); ic = c.id; kind = c.isNew ? 'NEW WEAPON' : 'WEAPON · LEVEL ' + c.level;
      const need = D.passive(D.weapon(c.id).evo.needs), have = p.passives.some((x) => x.id === need.id);
      extra = '<div class="hintrow ' + (have ? 'ok' : '') + '">Evolves with ' + icon(need.id) + need.name + (have ? ' ✓' : '') + '</div>';
    } else if (c.kind === 'evo') { cls = 'evo'; ic = c.evo; kind = 'EVOLUTION!'; }
    else if (c.kind === 'passive') {
      cls = 'passive' + (c.isNew ? ' new' : ''); ic = c.id; kind = c.isNew ? 'NEW ITEM' : 'ITEM · LEVEL ' + c.level;
      const w = p.weapons.find((x) => !x.evolved && x.def.evo && x.def.evo.needs === c.id);
      if (w) extra = '<div class="hintrow ok">Evolves ' + icon(w.id) + w.def.name + '</div>';
    } else if (c.kind === 'heal') { cls = 'other'; ic = 'snack'; kind = 'SNACK'; }
    else { cls = 'other'; ic = 'pouch'; kind = 'BONUS'; }
    return '<button class="card hit ' + cls + '" data-act="card" data-i="' + i + '" style="--d:' + i * 70 + 'ms"><span class="key">' + (i + 1) + '</span><div class="tile">' + icon(ic) + '</div><div class="kind">' + kind + '</div><div class="name t">' + c.name + '</div><div class="desc">' + c.text + '</div>' + extra + '</button>';
  }
  function levelUp(choices) {
    const p = G.p;
    els.levelup.innerHTML = '<div class="title t stroke gold">LEVEL UP!</div><div class="sub">Choose an upgrade</div><div class="cards">' + choices.map(cardHTML).join('') + '</div>' +
      '<div class="lv-foot">' + (p.rerolls > 0 ? '<button class="btn small hit" data-act="reroll">' + icon('reroll') + 'Reroll<span class="sub">' + p.rerolls + ' left</span></button>' : '') + '</div>';
    show(els.levelup, true);
    UI.lock = performance.now() + 380;
  }
  // The chosen card pops for a blink before the game goes on, so the choice is seen.
  let picking = false;
  UI.pickCard = function (i) {
    if (G.state !== 'levelup' || picking || performance.now() < UI.lock) return;
    const card = els.levelup.querySelectorAll('.card')[i]; if (!card) return;
    picking = true; sfx('pick');
    els.levelup.classList.add('picked'); card.classList.add('chosen');
    setTimeout(() => { picking = false; els.levelup.classList.remove('picked'); if (G.state === 'levelup') AX.Game.choose(i); }, 150);
  };

  // ---------------------------------------------------------------- treasure chest
  function chest(data) {
    clearTimers();
    const tier = data.items.length >= 5 ? 3 : data.items.length >= 3 ? 2 : 1;
    els.chest.innerHTML = '<div class="title t stroke gold">TREASURE!</div><div class="chest-box shake"><div class="rays"></div><img src="' + Art.chestURL(tier, false) + '" alt=""></div><div class="loot"></div><div class="loot-coins"></div><div class="lv-foot"><button class="btn green hit hidden" data-act="chestok">Collect</button></div>';
    show(els.chest, true);
    const box = $('.chest-box', els.chest), loot = $('.loot', els.chest), coins = $('.loot-coins', els.chest), btn = $('.btn', els.chest);
    const item = (c) => {
      const cls = c.kind === 'evo' ? 'evo' : c.kind === 'passive' ? 'passive' : '', ic = c.kind === 'evo' ? c.evo : c.id;
      loot.appendChild(make('<div class="item ' + cls + '">' + icon(ic) + '<b>' + c.name + '</b><span>' + (c.kind === 'evo' ? 'Evolved!' : 'Level ' + c.level) + '</span></div>'));
      sfx(c.kind === 'evo' ? 'evolve' : 'reveal');
    };
    let shown = 0, opened = false;
    const open = () => { if (opened) return; opened = true; box.classList.remove('shake'); box.classList.add('open'); $('img', box).src = Art.chestURL(tier, true); sfx('chestOpen'); };
    const finish = () => { coins.textContent = '+' + data.coins + ' coins'; show(btn, true); chestDone = null; };
    chestDone = () => { clearTimers(); open(); while (shown < data.items.length) item(data.items[shown++]); finish(); };
    later(750, () => {
      open();
      data.items.forEach((c, i) => later(350 + i * 330, () => { if (shown === i) { item(c); shown++; } }));
      later(350 + data.items.length * 330 + 150, () => { sfx('coin'); finish(); });
    });
  }

  // ---------------------------------------------------------------- pause
  UI.showPause = function (on) {
    if (!on) { show(els.pause, false); return; }
    const p = G.p, S = AX.S();
    const w = p.weapons.map((x) => '<div class="bitem">' + icon(x.def.id) + '<div><b>' + x.def.name + '</b><span>' + (x.evolved ? 'Evolved' : 'Level ' + x.level + (x.level >= D.weaponMax ? ' · max' : '')) + '</span></div></div>').join('');
    const ps = p.passives.map((x) => { const d = D.passive(x.id); return '<div class="bitem">' + icon(x.id) + '<div><b>' + d.name + '</b><span>Level ' + x.level + ' · ' + d.t + '</span></div></div>'; }).join('');
    els.pause.innerHTML = '<div class="panel"><h2>Paused</h2><div class="scroll"><div class="build">' + w + ps + '</div></div>' +
      '<div class="toggles">' + toggleBtn('sfx', S.settings.sfx, 'sound') + toggleBtn('music', S.settings.music, 'music') + '</div>' +
      '<div class="row"><button class="btn red small hit" data-act="giveup">Give up</button><button class="btn green hit" data-act="resume">Resume</button></div></div>';
    show(els.pause, true);
  };
  const toggleBtn = (key, on, ic) => '<button class="ibtn hit ' + (on ? '' : 'offx') + '" data-act="toggle" data-key="' + key + '" aria-label="' + key + '">' + icon(ic) + '</button>';

  // ---------------------------------------------------------------- victory and results
  UI.showVictory = function (res) {
    const b = D.bosses[D.stage(res.stage).events.find((e) => e.type === 'boss').boss];
    els.result.innerHTML = '<div class="title t stroke gold">STAGE CLEARED!</div><div class="sub">' + b.name + ' is defeated. ' + res.stageName + ' is safe again!</div>' +
      '<div class="row" style="margin-top:3em"><button class="btn hit" data-act="finish">Finish<span class="sub">collect ' + fmt(res.coins) + ' coins</span></button><button class="btn pink hit" data-act="endless">Endless mode<span class="sub">keep this build</span></button></div>';
    show(els.result, true);
  };
  // info: { newBest, quests: [names], unlocked: stage or null, total: coins after the run }
  UI.showResults = function (res, info) {
    const S = AX.S();
    const title = res.cleared ? '<div class="title t stroke gold">' + (res.endless ? 'ENDLESS RUN OVER' : 'STAGE CLEARED!') + '</div>' : '<div class="title t stroke red">GAME OVER</div>';
    const max = Math.max(1, ...res.weapons.map((w) => w.total));
    const dmg = res.weapons.slice().sort((a, b) => b.total - a.total).map((w) => '<div class="dmg">' + icon(w.id) + '<div class="bar"><i style="transform:scaleX(' + (w.total / max).toFixed(3) + ')"></i><span>' + w.name + ' · ' + fmt(w.total) + '</span></div></div>').join('');
    let goals = '';
    info.quests.slice(0, 3).forEach((q) => { goals += '<div class="questline">' + icon('quest') + '<span>Quest done: <b>' + q + '</b></span></div>'; });
    if (info.quests.length > 3) goals += '<div class="questline">' + icon('quest') + '<span>and <b>' + (info.quests.length - 3) + ' more</b> quests done</span></div>';
    if (info.unlocked) goals += '<div class="questline">' + icon('level') + '<span>New stage unlocked: <b>' + info.unlocked.name + '</b></span></div>';
    const next = D.stages.find((s) => !Save.stageUnlocked(s));
    if (next) { const from = D.stage(next.unlock.stage), v = S.bestTime[from.id] || 0; goals += '<div class="goal"><p>Survive ' + fmtTime(next.unlock.time) + ' in ' + from.name + ' to unlock ' + next.name + '</p><div class="bar blue"><i style="transform:scaleX(' + clamp(v / next.unlock.time, 0, 1).toFixed(3) + ')"></i><span>' + fmtTime(v) + ' / ' + fmtTime(next.unlock.time) + '</span></div></div>'; }
    const nc = D.chars.find((ch) => !Save.hasChar(ch.id));
    if (nc) goals += '<div class="goal"><p>Next axolotl: ' + nc.name + '</p><div class="bar gold nextaxo" data-cost="' + nc.cost + '"><i style="transform:scaleX(' + clamp(S.coins / nc.cost, 0, 1).toFixed(3) + ')"></i><span>' + fmt(Math.min(S.coins, nc.cost)) + ' / ' + fmt(nc.cost) + ' coins</span></div></div>';
    if (!goals) goals = '<div class="goal"><p>You have unlocked everything. Go for a new record in Endless mode!</p></div>';
    const notes = Save.notes(), canBuy = notes.shop + notes.chars > 0;
    els.result.innerHTML = '<div class="panel">' + title +
      '<div class="res-stats"><div class="res-stat ' + (info.newBest ? 'best' : '') + '">' + icon('clock') + '<b>' + fmtTime(res.time) + '</b><span>survived</span>' + (info.newBest ? '<br><span class="tag">NEW BEST!</span>' : '') + '</div>' +
      '<div class="res-stat">' + icon('level') + '<b>' + res.level + '</b><span>level</span></div><div class="res-stat">' + icon('skull') + '<b>' + fmt(res.kills) + '</b><span>enemies defeated</span></div></div>' +
      '<div class="res-coins">' + icon('coin') + '<b class="count">0</b><span>' + fmt(res.picked) + ' collected<br>+ ' + fmt(res.bonus) + ' survival bonus</span>' +
      (window.CG && CG.rewardedOk && res.coins >= 20 ? '<button class="btn small pink hit dbl" data-act="double">' + icon('play') + '<span class="two">Double coins<span class="sub">Watch an ad</span></span></button>' : '') + '</div>' +
      '<div class="scroll res-scroll"><div class="res-mid"><div class="res-col"><h3>Damage dealt</h3>' + dmg + '</div><div class="res-col"><h3>Next goals</h3>' + goals + '</div></div></div>' +
      '<div class="row"><button class="btn small hit" data-act="menu">' + icon('home') + 'Menu</button><button class="btn yellow hit" data-act="shop" style="position:relative">' + icon('upgrade') + 'Upgrades' + (canBuy ? '<i class="dotn">!</i>' : '') + '</button><button class="btn green hit" data-act="again">' + icon('play') + 'Play again</button></div></div>';
    show(els.result, true);
    // count the coins up
    const el = $('.count', els.result), t0 = performance.now(), dur = clamp(res.coins * 6, 500, 1400);
    const tick = () => { if (!el.isConnected) return; const k = clamp((performance.now() - t0) / dur, 0, 1); el.textContent = '+' + fmt(Math.round(res.coins * AX.easeOut(k))); if (k < 1) requestAnimationFrame(tick); };
    tick(); sfx('count');
  };
  UI.hideResults = () => show(els.result, false);
  // The rewarded ad for double coins has answered.
  UI.doubleDone = function (ok, res) {
    const b = $('.dbl', els.result), el = $('.count', els.result);
    if (b) b.remove();
    const nb = $('.nextaxo', els.result);
    if (ok && nb) { const cost = +nb.dataset.cost, have = AX.S().coins; $('i', nb).style.transform = 'scaleX(' + clamp(have / cost, 0, 1).toFixed(3) + ')'; $('span', nb).textContent = fmt(Math.min(have, cost)) + ' / ' + fmt(cost) + ' coins'; }
    if (ok) { if (el) { el.textContent = '+' + fmt(res.coins * 2); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } sfx('claim'); UI.toast('Coins doubled: <b>+' + fmt(res.coins) + '</b>', 'coin'); }
    else UI.toast('No ad available right now', 'coin');
  };

  // ---------------------------------------------------------------- main menu
  UI.showMenu = function (on) {
    show(els.menu, on);
    if (on) { const S = AX.S(); stageIdx = Math.max(0, D.stages.findIndex((s) => s.id === S.stage)); UI.refreshMenu(); }
  };
  UI.setUser = function (name) { $('.hello', els.menu).textContent = name ? 'Hi, ' + name + '!' : ''; };
  UI.refreshMenu = function () {
    const S = AX.S(), st = D.stages[stageIdx], open = Save.stageUnlocked(st), n = Save.notes();
    $('.coins-pill b', els.menu).textContent = fmt(S.coins);
    els.heroName.textContent = D.char(S.char).name;
    const card = $('.stage-card', els.menu); card.classList.toggle('locked', !open);
    $('b', card).textContent = st.name;
    const best = S.bestTime[st.id] || 0, sub = $('span', card);
    if (open) { sub.className = ''; sub.textContent = 'Stage ' + (stageIdx + 1) + ' of ' + D.stages.length + (S.cleared[st.id] ? ' · Cleared!' : best ? ' · Best ' + fmtTime(best) : ''); }
    else { const from = D.stage(st.unlock.stage); sub.className = 'lockline'; sub.innerHTML = icon('lock') + 'Survive ' + fmtTime(st.unlock.time) + ' in ' + from.name; }
    const play = $('.play', els.menu); play.classList.toggle('off', !open); play.classList.toggle('green', open); play.textContent = open ? 'PLAY' : 'LOCKED';
    const dot = (sel, k) => { const b = $(sel, els.menu); let d = $('.dotn', b); if (k > 0) { if (!d) { d = make('<i class="dotn"></i>'); b.appendChild(d); } d.textContent = k > 9 ? '9+' : k; } else if (d) d.remove(); };
    dot('[data-act="shop"]', n.shop); dot('.nav[data-act="axo"]', n.chars); dot('[data-act="quests"]', n.quests); dot('[data-act="gift"]', n.gift);
    $('.gift', els.menu).classList.toggle('ready', n.gift > 0);
    AX.Render.setStage(st);
  };
  function hero(dt) {
    const cv = els.hero, S = AX.S(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(46 * UI.u * dpr), h = Math.round(27 * UI.u * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    heroT += dt;
    const c = cv.getContext('2d'), k = h / 62;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    c.translate(w / 2 - 6 * k, h * 0.5 + Math.sin(heroT * 2.2) * 2.2 * k); c.scale(k, k); c.lineJoin = c.lineCap = 'round';
    Art.oval(c, 4, 27 - Math.sin(heroT * 2.2) * 2.2, 26 + Math.sin(heroT * 2.2) * 2, 4.5, 'rgba(10,30,60,0.25)');
    Art.drawAxo(c, D.char(S.char).pal, { t: (heroT * 0.9) % 1, mood: heroT % 5 > 4.2 ? 'happy' : 'normal' });
  }

  // ---------------------------------------------------------------- menu pages
  const pill = () => '<div class="row" style="margin-bottom:1.2em"><div class="pill coins-pill">' + icon('coin') + '<b>' + fmt(AX.S().coins) + '</b></div></div>';
  function axoPage() {
    const S = AX.S();
    return '<div class="panel"><button class="x hit" data-act="close" aria-label="Close"></button><h2>Axolotls</h2>' + pill() + '<div class="scroll"><div class="grid">' + D.chars.map((ch) => {
      const own = Save.hasChar(ch.id), sel = S.char === ch.id, w = D.weapon(ch.weapon);
      const btn = sel ? '<button class="btn small off" disabled>Selected</button>' : own ? '<button class="btn small green hit" data-act="pick" data-id="' + ch.id + '">Select</button>'
        : '<button class="btn small ' + (S.coins >= ch.cost ? 'yellow' : 'off') + ' hit" data-act="buychar" data-id="' + ch.id + '">' + icon('coin') + fmt(ch.cost) + '</button>';
      return '<div class="acard ' + (sel ? 'sel' : '') + '"><img class="pic" src="' + Art.axoURL(ch.id, sel ? 'happy' : 'normal') + '" alt="" draggable="false"><div class="nm">' + ch.name + '</div><div class="wp">' + icon(ch.weapon) + w.name + '</div><div class="tr">' + ch.trait + '</div>' + btn + '</div>';
    }).join('') + '</div></div></div>';
  }
  function shopPage() {
    const S = AX.S();
    return '<div class="panel"><button class="x hit" data-act="close" aria-label="Close"></button><h2>Upgrades</h2>' + pill() + '<div class="scroll"><div class="grid">' + D.meta.map((m) => {
      const lv = Save.metaLevel(m.id), full = lv >= m.max, cost = D.metaCost(m, lv);
      let pips = ''; for (let i = 0; i < m.max; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      const btn = full ? '<button class="btn small off" disabled>MAX</button>' : '<button class="btn small ' + (S.coins >= cost ? 'green' : 'off') + ' hit" data-act="buymeta" data-id="' + m.id + '">' + icon('coin') + fmt(cost) + '</button>';
      return '<div class="ucard ' + (full ? 'max' : '') + '" data-id="' + m.id + '">' + icon(Art.metaIcon(m.id), 'big') + '<div class="nm">' + m.name + '</div><div class="tr">' + m.t + '</div><div class="pips">' + pips + '</div>' + btn + '</div>';
    }).join('') + '</div></div></div>';
  }
  function untilMidnight() { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), s = Math.max(0, (m - n) / 1000); return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm'; }
  function questPage() {
    const S = AX.S(), n = Save.notes();
    let dailyN = S.daily.missions.filter((m) => { const st = Save.dailyState(m); return st.done && !st.claimed; }).length + (Save.giftAvailable() ? 1 : 0), questN = n.quests - (dailyN - (Save.giftAvailable() ? 1 : 0));
    const tab = (id, label, k) => '<button class="tab hit ' + (questTab === id ? 'on' : '') + '" data-act="tab" data-id="' + id + '">' + label + (k > 0 ? '<i class="dotn">' + k + '</i>' : '') + '</button>';
    let body = '';
    if (questTab === 'daily') {
      const day = S.daily.giftDay % 7, avail = Save.giftAvailable();
      body += '<div class="gifts">' + D.dailyGifts.map((v, i) => '<div class="gday ' + (i < day ? 'got' : '') + ' ' + (i === day && avail ? 'today' : '') + '"><span>Day ' + (i + 1) + '</span>' + icon(i === 6 ? 'chest' : 'coin') + '<b>' + v + '</b></div>').join('') + '</div>';
      body += avail ? '<div class="row" style="margin-bottom:1.4em"><button class="btn yellow hit" data-act="claimgift">' + icon('gift') + 'Claim ' + Save.giftAmount() + ' coins</button></div>' : '<div class="note">Gift claimed. Come back tomorrow for day ' + (day + 1) + '!</div>';
      body += S.daily.missions.map((m, i) => { const st = Save.dailyState(m); return qrow(st.def.stat === 'time' ? 'clock' : st.def.stat === 'kills' ? 'skull' : st.def.stat === 'coins_total' ? 'coin' : st.def.stat === 'chests' ? 'chest' : st.def.stat === 'best_level' ? 'level' : st.def.stat === 'elites' ? 'skull' : 'play', st.text, 'Daily mission', st.def.stat === 'time' ? Math.floor(st.value / 60) : st.value, st.def.stat === 'time' ? Math.round(m.goal / 60) : m.goal, st.value / m.goal, st.reward, st.done, st.claimed, 'claimdaily', i); }).join('');
      body += '<div class="note">New missions in ' + untilMidnight() + '</div>';
    } else if (questTab === 'quests') {
      const rows = D.quests.map((q) => ({ q, st: Save.questState(q) }));
      rows.sort((a, b) => (a.st.claimed - b.st.claimed) || ((b.st.done && !b.st.claimed) - (a.st.done && !a.st.claimed)) || (b.st.value / b.q.goal - a.st.value / a.q.goal));
      body += rows.map(({ q, st }) => qrow(q.stat.startsWith('boss') ? 'skull' : q.stat === 'best_time' ? 'clock' : q.stat === 'coins_total' ? 'coin' : q.stat === 'chests' ? 'chest' : q.stat === 'best_level' ? 'level' : q.stat === 'chars' ? 'axo' : q.stat === 'gifts' ? 'gift' : q.stat.startsWith('evo') ? 'thunder_tide' : 'skull',
        q.name, q.desc, q.stat === 'best_time' ? fmtTime(st.value) : fmt(st.value), q.stat === 'best_time' ? fmtTime(q.goal) : fmt(q.goal), st.value / q.goal, q.reward, st.done, st.claimed, 'claimquest', q.id)).join('');
    } else {
      body += '<div class="note">Get a weapon to its top level and hold the matching item. The evolution then shows up as an upgrade or in a treasure chest.</div>';
      body += D.weapons.map((w) => { const found = S.evoKinds.includes(w.evo.id), need = D.passive(w.evo.needs); return '<div class="evo-row ' + (found ? 'found' : '') + '">' + icon(w.id) + '<span class="sym">+</span>' + icon(need.id) + '<span class="sym">=</span>' + icon(w.evo.id, found ? '' : 'unk') + '<div class="txt"><b>' + (found ? w.evo.name : '???') + '</b><span>' + w.name + ' + ' + need.name + '</span></div></div>'; }).join('');
    }
    return '<div class="panel"><button class="x hit" data-act="close" aria-label="Close"></button><h2>Quests</h2><div class="tabs">' + tab('daily', 'Daily', dailyN) + tab('quests', 'Quests', questN) + tab('evo', 'Evolutions', 0) + '</div><div class="scroll">' + body + '</div></div>';
  }
  function qrow(ic, name, desc, v, goal, k, reward, done, claimed, actName, id) {
    const right = claimed ? '<div class="coin">Done ✓</div>' : done ? '<button class="btn small yellow hit" data-act="' + actName + '" data-id="' + id + '">' + icon('coin') + reward + '</button>' : '<div class="coin">' + icon('coin') + '<b>' + reward + '</b></div>';
    return '<div class="qrow ' + (claimed ? 'done' : done ? 'ready' : '') + '">' + icon(ic, 'q') + '<div class="mid"><b>' + name + '</b><span>' + desc + '</span><div class="bar gold"><i style="transform:scaleX(' + clamp(k, 0, 1).toFixed(3) + ')"></i><span>' + v + ' / ' + goal + '</span></div></div><div class="rew">' + right + '</div></div>';
  }
  function settingsPage() {
    const S = AX.S();
    const keys = UI.touch ? 'Drag anywhere on the screen to swim.<br>Tap the dash button to dash through enemies.' : cap('KeyW', 'KeyA', 'KeyS', 'KeyD') + ' or arrow keys to swim, or hold the mouse button.<br><kbd>Space</kbd> or right click to dash. ' + cap('KeyP') + ' to pause. <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> to pick upgrades.';
    return '<div class="panel narrow"><button class="x hit" data-act="close" aria-label="Close"></button><h2>Settings</h2><div class="toggles">' + toggleBtn('sfx', S.settings.sfx, 'sound') + toggleBtn('music', S.settings.music, 'music') + '</div>' +
      '<div class="help">Your weapons fire on their own. Collect pearls to level up, pick upgrades and survive for 10 minutes to meet the boss.<br><br>' + keys + '</div>' +
      '<div class="row"><button class="btn red small hit" data-act="reset">Reset progress</button></div><div class="ver">Axolotl Survivors 1.0</div></div>';
  }
  const pages = { axo: axoPage, shop: shopPage, quests: questPage, settings: settingsPage };
  UI.openPanel = function (name) {
    UI.panel = name;
    if (!name) { show(els.panel, false); els.panel.innerHTML = ''; if (!els.menu.classList.contains('hidden')) UI.refreshMenu(); AX.emit('panel', false); return; }
    const sc = $('.scroll', els.panel), top = sc && els.panel.dataset.page === name ? sc.scrollTop : 0;
    els.panel.innerHTML = pages[name](); els.panel.dataset.page = name;
    if (top) { const s2 = $('.scroll', els.panel); if (s2) s2.scrollTop = top; const pn = $('.panel', els.panel); if (pn) pn.style.animation = 'none'; }
    show(els.panel, true); AX.emit('panel', true);
  };

  // ---------------------------------------------------------------- toasts and flying coins
  UI.toast = function (html, ic) {
    const t = make('<div class="toast">' + icon(ic || 'quest') + '<span>' + html + '</span></div>');
    els.toasts.appendChild(t); setTimeout(() => t.remove(), 3300);
    while (els.toasts.children.length > 3) els.toasts.firstElementChild.remove();
  };
  UI.flyCoins = function (from) {
    const target = (UI.panel ? $('.coins-pill .ic', els.panel) : null) || $('.coins-pill .ic', els.menu), a = from.getBoundingClientRect(), b = target.getBoundingClientRect();
    for (let i = 0; i < 7; i++) {
      const im = make('<img class="flycoin" src="' + Art.iconURL('coin') + '" alt="">');
      im.style.left = a.left + a.width / 2 + (Math.random() - 0.5) * 40 + 'px'; im.style.top = a.top + a.height / 2 + (Math.random() - 0.5) * 30 + 'px';
      root.appendChild(im);
      setTimeout(() => { im.style.transform = 'translate(' + (b.left + b.width / 2 - parseFloat(im.style.left)) + 'px,' + (b.top + b.height / 2 - parseFloat(im.style.top)) + 'px) scale(.6)'; im.style.opacity = '0.3'; }, 30 + i * 45);
      setTimeout(() => im.remove(), 760 + i * 45);
    }
  };

  // ---------------------------------------------------------------- button actions
  let resetArmed = 0, giveArmed = 0;
  function act(name, b) {
    const S = AX.S(), M = AX.Main;
    if (name === 'card') { UI.pickCard(+b.dataset.i); return; }
    if (name === 'chestskip') { if (chestDone) chestDone(); return; }
    if (name === 'chestok') { sfx('click'); clearTimers(); AX.Game.closeChest(); return; }
    if (name === 'reroll') { if (!picking && AX.Game.reroll()) sfx('reroll'); return; }
    sfx('click');
    if (name === 'pause') M.pause();
    else if (name === 'resume') M.resume();
    else if (name === 'giveup') { if (performance.now() - giveArmed < 3000) M.giveUp(); else { giveArmed = performance.now(); b.textContent = 'Sure? Tap again'; } }
    else if (name === 'toggle') { const k = b.dataset.key; S.settings[k] = !S.settings[k]; Save.commit(); b.classList.toggle('offx', !S.settings[k]); AX.Audio && AX.Audio.apply(); }
    else if (name === 'play') { if (Save.stageUnlocked(D.stages[stageIdx])) { S.stage = D.stages[stageIdx].id; M.play(); } else sfx('deny'); }
    else if (name === 'again') M.play();
    else if (name === 'menu') M.toMenu();
    else if (name === 'finish') M.finish();
    else if (name === 'double') M.doubleCoins();
    else if (name === 'endless') M.endless();
    else if (name === 'stage-' || name === 'stage+') { stageIdx = (stageIdx + (name === 'stage+' ? 1 : -1) + D.stages.length) % D.stages.length; if (Save.stageUnlocked(D.stages[stageIdx])) { S.stage = D.stages[stageIdx].id; Save.commit(); } UI.refreshMenu(); }
    else if (name === 'axo' || name === 'shop' || name === 'quests' || name === 'settings') { if (name === 'quests') questTab = 'daily'; UI.openPanel(name); }
    else if (name === 'gift') { questTab = 'daily'; UI.openPanel('quests'); }
    else if (name === 'close') UI.openPanel(null);
    else if (name === 'tab') { questTab = b.dataset.id; els.panel.dataset.page = ''; UI.openPanel('quests'); }
    else if (name === 'pick') { S.char = b.dataset.id; Save.commit(); UI.openPanel('axo'); }
    else if (name === 'buychar') { if (Save.buyChar(b.dataset.id)) { sfx('buy'); UI.openPanel('axo'); UI.toast('<b>' + D.char(b.dataset.id).name + '</b> joined your team!', 'axo'); } else sfx('deny'); }
    else if (name === 'buymeta') { if (Save.buyMeta(b.dataset.id)) { sfx('buy'); UI.openPanel('shop'); const c = $('.ucard[data-id="' + b.dataset.id + '"]', els.panel); if (c) c.classList.add('bump'); } else sfx('deny'); }
    else if (name === 'claimgift') { const n = Save.claimGift(); if (n) { sfx('claim'); UI.flyCoins(b); UI.openPanel('quests'); UI.toast('Daily gift: <b>+' + n + ' coins</b>', 'gift'); } }
    else if (name === 'claimdaily') { const n = Save.claimDaily(+b.dataset.id); if (n) { sfx('claim'); UI.flyCoins(b); UI.openPanel('quests'); } }
    else if (name === 'claimquest') { const n = Save.claimQuest(b.dataset.id); if (n) { sfx('claim'); UI.flyCoins(b); UI.openPanel('quests'); } }
    else if (name === 'reset') { if (performance.now() - resetArmed < 3000) { Save.reset(); Save.commit(); UI.openPanel(null); UI.showMenu(true); UI.toast('Progress reset', 'gear'); } else { resetArmed = performance.now(); b.textContent = 'Sure? Tap again'; } }
  }
  UI.act = act;
})();
