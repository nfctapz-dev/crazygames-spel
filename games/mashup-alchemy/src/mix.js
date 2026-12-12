// The mixing engine. Three layers decide what two things make:
//   1. recipes written by hand, 2. wordplay found in the names (both come from data.js),
//   3. mashup rules, so that every pair gives something even when nobody wrote a recipe for it.
// A thing is known by its key: "volcano" for a written one, "cat~!big~fire" for a mashup (head, then the words describing it).
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const MA = (root.MA = root.MA || {});
  const D = MA.DATA, U = MA.U, W = D.w;
  const Mix = (MA.Mix = {});

  // ---------------------------------------------------------------- elements
  const els = D.els.split('\n').map((line, i) => {
    const p = line.split('|');
    // emoji: the picture shown. A compound name may show two ("Catfish" 🐱🐟); one: the single emoji used inside mashups
    return { i, key: U.slug(p[1]), emoji: p[7] || p[0], one: p[0], two: !!p[7], name: p[1], theme: +p[2], cls: p[3], adj: p[4] || '', padj: p[5] || '', alias: p[6] || '', depth: parseInt(D.depth[i], 36), mash: false, scale: 1 };
  });
  const N = els.length;
  const bySlug = new Map(els.map((e) => [e.key, e]));
  const byCompact = new Map(els.map((e) => [U.compact(e.name), e]));

  // ---------------------------------------------------------------- recipes
  const R = { a: [], b: [], r: [], pun: [] };
  const pairs = new Map();                         // a * N + b (a <= b) -> recipe number
  const makes = els.map(() => []), uses = els.map(() => []);
  const load = (text, pun) => {
    for (let p = 0; p < text.length; p += W * 3) {
      const a = parseInt(text.substr(p, W), 36), b = parseInt(text.substr(p + W, W), 36), r = parseInt(text.substr(p + 2 * W, W), 36), k = R.a.length;
      R.a.push(a); R.b.push(b); R.r.push(r); R.pun.push(pun);
      pairs.set(a * N + b, k);
      makes[r].push(k); uses[a].push(k); if (b !== a) uses[b].push(k);
    }
  };
  load(D.rec, false); load(D.pun, true);
  const recipeOf = (a, b) => { const k = pairs.get(a < b ? a * N + b : b * N + a); return k === undefined ? -1 : k; };

  // ---------------------------------------------------------------- names that must never come out
  // Two innocent words can spell a brand, a show or something rude. Such a name is turned round or refused.
  const BLOCK = new RegExp('\\b(?:' + [
    'ninja.*turtle', 'fruit ninja', 'ninja kiwi', 'ninja blender', 'angry bird', 'dragon ball', 'dragon city', 'lion king', 'tiger king', 'tiger wood', 'star fox', 'star gate', 'spy fox', 'spy hunter',
    'pizza planet', 'pizza tower', 'planet zoo', 'captain planet', 'animal planet', 'captain (cook|toad|falcon|kangaroo)',
    'magic (mushroom|kingdom|school bus|eraser|eye|tree ?house)', 'super (mushroom|bowl|monkey ball)', 'monkey (ball|island)', 'mushroom kingdom', 'royal (match|kingdom|mail)',
    'burger king', 'smoothie king', 'taco bell', 'waffle house', 'rainforest cafe', 'cheesecake factory', 'round table pizza', 'food (lion|network)', 'happy meal', 'cup noodles?', 'butter (finger|ball)', 'moon pie',
    'cartoon network', 'music television', 'fox (news|sport|television|movie|network|radio)', 'sky (news|sport|television|movie|radio|net|team)',
    'toy story', 'bee movie', 'emoji movie', 'scary movie', 'jungle book', 'adventure time', 'dinosaur train', 'infinity (blade|stone|gauntlet|train)', 'digital (monster|circus|ocean)', 'happy tree friend',
    'sailor (moon|mars|venus|mercury|jupiter|saturn|neptune|uranus|pluto)', 'princess (peach|daisy|bride)', 'pepper pig', 'cat (dog|bus)', 'battle (cat|bus|net)', 'knight bus', 'shadow hedgehog', 'fairy tail',
    'monster (hunter|energy)', 'cookie (monster|jam)', 'pearl (jam|harbor)', 'jam city', 'party city', 'raccoon city', 'rocket raccoon', 'team (rocket|skull|fortress)', 'squid game', 'game (cube|watch)', 'video game nerd',
    'subway (surfer|sandwich|restaurant)', 'apple (watch|computer|music|phone|smartphone|television|shop|car)', 'eye phone', 'fire (fox|stick|television|phone|emblem)', 'hot mail', 'steam (deck|machine|controller)',
    'shell (oil|(gas )?station)', 'land rover', 'smart (car|water|board|food)', 'ram truck', 'cyber truck', 'caterpillar tractor', 'beetle car', 'bigfoot truck', 'razor (phone|scooter)', 'jet ski', 'hot wheel', 'happy wheel',
    'dove (soap|chocolate|shampoo|cream)', 'mars (chocolate|candy)', 'milky way (chocolate|candy)', 'galaxy (phone|watch|smartphone|tablet|chocolate)', 'pixel (phone|watch|smartphone)', 'venus razor', 'orbit gum', 'trident gum', 'eclipse gum', 'old spice',
    'target (shop|market|supermarket)', 'sharp (television|computer|phone|calculator|microwave|radio|camera)', 'singer sewing machine', 'gorilla (glass|glue|tape)', 'bubble wrap', 'yeti (cooler|cup|bottle|mug)', 'skull candy', 'pebble beach', 'space needle',
    'doctor (pepper|octopus)', 'moon knight', 'night wing', 'shovel knight', 'iron (man|giant|throne)', 'silver surfer', 'golden (eye|globe)', 'thunder cat', 'air (bus|tag)', 'dream work', 'soft bank', 'world (bank|cup)',
    'space (jam|ghost|mountain)', 'sea (world|monkey|shepherd)', 'water world', 'wizard world', 'skull island', 'christmas island', 'long (island|beach)', 'candy land', 'zombie land', 'adventure land', 'harvest moon', 'ant farm', 'farm hero', 'hay day',
    'robot chicken', 'robot unicorn', 'square.*pants', 'mini mouse', 'pluto dog', 'bubble witch', '^big bird$', '^baby shark$', 'hungry (hippo|caterpillar|shark|dragon)', 'doodle jump', 'coin base',
    '(guitar|band|dj|shield) hero', '^big hero',
    // not for a family game
    'human zoo', 'pot head', 'pot (farm|brownie|cookie|smoke)', 'electric chair', 'morning wood', 'sausage party', 'cream pie', 'nut bag', 'mail bride',
    'explo\\w+ (school|kindergarten|classroom|playground|hospital|airplane|airport|subway|bus|school bus|train|stadium|concert|mall|market|supermarket|student|teacher)',
    '(school|kindergarten|classroom|playground|hospital|airplane|airport|subway|bus|school bus|train|stadium|concert|mall|market|supermarket|student|teacher) explosion',
  ].join('|') + ')\\b');
  const blocked = (name) => BLOCK.test(name.toLowerCase());

  // ---------------------------------------------------------------- mashups
  // spec: { head: element, size: '' | '!big' | 'giant' | 'dwarf', baby: bool, mods: [element keys] }
  const SIZE = { '': 0, dwarf: 1, '!big': 2, giant: 3 };
  const SCALE = { '': 1, dwarf: 0.72, '!big': 1.28, giant: 1.55 };
  const TEAM = bySlug.get('team');
  const being = (e) => e.cls === 'c' || e.cls === 'p';
  const bigger = (x, y) => (SIZE[x || ''] >= SIZE[y || ''] ? x || '' : y || '');
  const isAdj = (key, head) => { const e = bySlug.get(key); return !!(e.adj || (e.padj && !being(head))); };
  const word = (key, head) => { const e = bySlug.get(key); return e.adj || (e.padj && !being(head) ? e.padj : e.name); };
  // describing words in reading order: "Golden Pizza Cat", not "Pizza Golden Cat"
  const ordered = (spec) => spec.mods.slice().sort((x, y) => (isAdj(y, spec.head) - isAdj(x, spec.head)) || (x < y ? -1 : x > y ? 1 : 0));
  const keyOf = (spec) => {
    const out = [spec.head.key];
    if (spec.size) out.push(spec.size);
    if (spec.baby) out.push('!baby');
    return out.concat(ordered(spec)).join('~');
  };
  const parse = (key) => {
    const parts = key.split('~'), head = bySlug.get(parts[0]);
    if (!head || parts.length < 2) return null;
    const spec = { head, size: '', baby: false, mods: [] };
    for (let i = 1; i < parts.length; i++) {
      const t = parts[i];
      if (t === '!baby') spec.baby = true;
      else if (t === '!big' || t === 'giant' || t === 'dwarf') spec.size = t;
      else if (bySlug.has(t)) spec.mods.push(t);
      else return null;
    }
    return spec;
  };
  const nameOf = (spec, plain) => {
    const words = [];
    if (spec.size) words.push(spec.size === '!big' ? 'Big' : word(spec.size, spec.head));
    if (spec.baby) words.push('Baby');
    for (const m of ordered(spec)) words.push(word(m, spec.head));
    words.push(!plain && spec.head.alias ? spec.head.alias : spec.head.name);
    return words.join(' ');
  };
  // null when the name is on the block list ("Guitar Hero" becomes "Guitar Human" first)
  const safeName = (spec) => {
    let name = nameOf(spec, false);
    if (blocked(name)) { if (!spec.head.alias) return null; name = nameOf(spec, true); if (blocked(name)) return null; }
    return name;
  };
  const emojiOf = (spec) => {
    const mods = ordered(spec);
    if (mods.length) return bySlug.get(mods[0]).one + spec.head.one;
    if (spec.baby) return '🍼' + spec.head.one;
    return spec.head.emoji;
  };

  const cache = new Map(), named = new Map();
  // The thing behind a key, or null when the key means nothing (for example after an element was renamed).
  const get = (Mix.get = function (key) {
    if (typeof key !== 'string') return null;
    const e = bySlug.get(key);
    if (e) return e;
    let it = cache.get(key);
    if (it !== undefined) return it;
    const spec = parse(key), name = spec && keyOf(spec) === key ? safeName(spec) : null;
    it = name ? { key, name, emoji: emojiOf(spec), two: spec.mods.length > 0 || spec.baby || spec.head.two, scale: SCALE[spec.size], theme: -1, mash: true, head: spec.head, spec } : null;
    if (it && !named.has(name)) named.set(name, key);
    cache.set(key, it);
    return it;
  });
  const specOf = (it) => (it.mash ? { head: it.spec.head, size: it.spec.size, baby: it.spec.baby, mods: it.spec.mods.slice() } : { head: it, size: '', baby: false, mods: [] });

  // Tidies a spec and returns its key: a written element when the name spells one, null when the name is refused.
  function finish(spec, seed, keep) {
    let size = spec.size || '';
    let mods = Array.from(new Set(spec.mods)).filter((m) => m !== spec.head.key);
    if (mods.some((m) => bySlug.get(m).alias)) return null;           // a hero never describes something else
    mods = mods.filter((m) => { if (m === 'giant' || m === 'dwarf') { size = keep === m ? m : bigger(size, m); return false; } return true; });
    if (mods.length > 2) {
      const rest = mods.filter((m) => m !== keep).sort((x, y) => U.hash(seed + x) - U.hash(seed + y));
      mods = keep && mods.includes(keep) ? [keep, rest[0]] : rest.slice(0, 2);
    }
    const s = { head: spec.head, size, baby: !!spec.baby, mods };
    // words that spell a written element join up: "Hot" + "Dog" + "Stand" is a stand for hot dogs, with the hot dog picture
    for (let again = true; again && s.mods.length;) {
      again = false;
      const o = ordered(s), last = o[o.length - 1];
      const asHead = byCompact.get(U.compact(word(last, s.head) + s.head.name));
      if (asHead && !asHead.alias) { s.head = asHead; s.mods = s.mods.filter((m) => m !== last); again = true; continue; }
      const asMod = o.length === 2 && byCompact.get(U.compact(word(o[0], s.head) + word(o[1], s.head)));
      if (asMod && !asMod.alias && asMod !== s.head && asMod.key !== 'giant' && asMod.key !== 'dwarf') { s.mods = [asMod.key]; again = true; }
    }
    s.baby = s.baby && s.head.cls === 'c';
    // two describing words only when every word is a single one: "Golden Pizza Cat" yes, "Ghost Story Ice Cream Sea Lion" no
    if (s.mods.length === 2 && /[ -]/.test(word(s.mods[0], s.head) + word(s.mods[1], s.head) + s.head.name)) s.mods = [s.mods.includes(keep) ? keep : ordered(s)[0]];
    if (!s.size && !s.baby && !s.mods.length) return s.head.key;
    const name = safeName(s);
    if (!name) return null;
    const same = byCompact.get(U.compact(name));
    if (same) return same.key;
    // "Dragon Fruit" + "Fly" and "Dragon" + "Fruit Fly" read the same: whichever came first stands for both
    const key = keyOf(s), prior = named.get(name);
    if (prior && prior !== key) return prior;
    named.set(name, key);
    return key;
  }

  // The same thing twice, with no recipe for it.
  function grow(it) {
    const s = specOf(it);
    if (!it.mash) {
      let k = null;
      if (s.head.cls === 'c') k = finish({ head: s.head, baby: true, mods: [] }, '');
      else if (s.head.cls === 'p' && s.head !== TEAM && !s.head.alias) k = finish({ head: TEAM, mods: [s.head.key] }, '');
      return k || finish({ head: s.head, size: '!big', mods: [] }, '');
    }
    if (s.size === 'giant') return null;                               // nothing is bigger than a giant
    s.size = s.size === 'dwarf' ? '' : s.size === '!big' ? 'giant' : '!big'; // two minis make a normal one
    return finish(s, '');
  }

  // Which of two different things is the noun and which one describes it.
  const ROLE = { s: 0, w: 0, a: 0, n: 1, e: 2, l: 3, f: 4, c: 5, p: 5, o: 6, v: 6, g: 6 };
  const WEAK = { s: 3, w: 2, a: 1 };
  function firstLeads(ha, hb) {
    if (ha.alias) return true;
    if (hb.alias) return false;
    const ra = ROLE[ha.cls], rb = ROLE[hb.cls], lo = ha.key < hb.key;
    const coin = () => ((U.hash(lo ? ha.key + '+' + hb.key : hb.key + '+' + ha.key) & 1) === 1) === lo;
    if (ra === 0 || rb === 0) {                                        // stuff, weather and ideas describe: "Fire Cat"
      if (ra !== rb) return rb === 0;
      return WEAK[ha.cls] !== WEAK[hb.cls] ? WEAK[ha.cls] > WEAK[hb.cls] : coin();
    }
    const za = ha.key === 'giant' || ha.key === 'dwarf', zb = hb.key === 'giant' || hb.key === 'dwarf';
    if (za !== zb) return zb;                                          // giants and dwarfs set the size: "Giant Cat", "Mini Cat"
    if (ra === 3 || rb === 3) return ra !== rb ? ra === 3 : coin();    // a building is the noun: "Cat Castle"
    if (ra === 1 || rb === 1) return ra !== rb ? rb === 1 : coin();    // sky and sea describe: "Moon Cat"
    if (ra === 4 && rb === 5) return false;                            // food describes a being: "Pizza Cat"
    if (ra === 5 && rb === 4) return true;
    return coin();
  }

  // Two different things with no recipe: one becomes a describing word of the other.
  function merge(A, B, seed) {
    const sa = specOf(A), sb = specOf(B);
    const fresh = (k) => (k && k !== A.key && k !== B.key ? k : null);
    if (sa.head === sb.head) {
      const size = bigger(sa.size, sb.size), baby = sa.baby || sb.baby;
      if (sa.mods.length === 1 && sb.mods.length === 1 && sa.mods[0] !== sb.mods[0]) {   // "Fire Cat" + "Water Cat" = "Steam Cat"
        const r = recipeOf(bySlug.get(sa.mods[0]).i, bySlug.get(sb.mods[0]).i);
        if (r >= 0) { const k = fresh(finish({ head: sa.head, size, baby, mods: [els[R.r[r]].key] }, seed)); if (k) return k; }
      }
      const k = fresh(finish({ head: sa.head, size, baby, mods: sa.mods.concat(sb.mods) }, seed));
      if (k) return k;
      const richer = sa.mods.length + SIZE[sa.size] + sa.baby >= sb.mods.length + SIZE[sb.size] + sb.baby ? A : B;
      return fresh(grow(richer));
    }
    const first = firstLeads(sa.head, sb.head);
    for (const lead of [first, !first]) {                              // a refused name is tried the other way round
      const H = lead ? sa : sb, M = lead ? sb : sa, Hit = lead ? A : B;
      if (M.head.alias) continue;
      const tok = M.head.key;
      const k = finish({ head: H.head, size: H.size, baby: H.baby, mods: H.mods.concat(tok) }, seed, tok);
      if (k === Hit.key) { const g = fresh(grow(Hit)); if (g) return g; continue; }   // "Fire Cat" + "Fire": nothing to add, so it grows
      if (fresh(k)) return k;
    }
    return null;
  }

  // A mashup meets something its parts have a recipe with: the parts react and the describing words stay.
  function react(A, B, seed) {
    const sa = specOf(A), sb = specOf(B);
    const fresh = (k) => (k && k !== A.key && k !== B.key ? k : null);
    const r = recipeOf(sa.head.i, sb.head.i);                         // "Golden Cat" + "Fish" = "Golden Catfish"
    if (r >= 0 && (sa.head !== sb.head || A === B)) {
      const k = fresh(finish({ head: els[R.r[r]], size: bigger(sa.size, sb.size), baby: sa.baby || sb.baby, mods: sa.mods.concat(sb.mods) }, seed));
      if (k) return k;
    }
    if (A.mash === B.mash) return null;
    const M = A.mash ? sa : sb, X = A.mash ? sb.head : sa.head;        // "Fire Cat" + "Water" = "Steam Cat"
    for (const m of ordered(M)) {
      const q = recipeOf(bySlug.get(m).i, X.i);
      if (q < 0 || els[R.r[q]].alias) continue;
      const k = fresh(finish({ head: M.head, size: M.size, baby: M.baby, mods: M.mods.map((x) => (x === m ? els[R.r[q]].key : x)) }, seed));
      if (k) return k;
    }
    return null;
  }

  // What two things make: { key, how: 'recipe' | 'pun' | 'found' | 'mash', rec } or null when nothing new comes out.
  Mix.combine = function (ka, kb) {
    if (ka > kb) { const t = ka; ka = kb; kb = t; }
    const A = get(ka), B = get(kb);
    if (!A || !B) return null;
    if (!A.mash && !B.mash) {
      const r = recipeOf(A.i, B.i);
      if (r >= 0) return { key: els[R.r[r]].key, how: R.pun[r] ? 'pun' : 'recipe', rec: r };
    }
    const seed = ka + '+' + kb;
    let key = A.mash || B.mash ? react(A, B, seed) : null;
    if (!key) key = ka === kb ? grow(A) : merge(A, B, seed);
    if (!key || key === ka || key === kb) return null;
    return { key, how: bySlug.has(key) ? 'found' : 'mash', rec: -1 };
  };

  // ---------------------------------------------------------------- hints
  // How many new discoveries each element is away (0 = already found), from flags of what has been found.
  Mix.costs = function (found) {
    const cost = new Uint16Array(N).fill(999);
    for (let i = 0; i < N; i++) if (found[i]) cost[i] = 0;
    for (let changed = true; changed;) {
      changed = false;
      for (let k = 0; k < R.r.length; k++) {
        const c = cost[R.a[k]] + cost[R.b[k]] + 1;
        if (c < cost[R.r[k]]) { cost[R.r[k]] = c; changed = true; }
      }
    }
    return cost;
  };
  // The recipe to do right now on the way to a target: both ingredients are known, the result is not.
  Mix.step = function (target, cost) {
    let t = target;
    for (let guard = 0; guard < 60; guard++) {
      if (cost[t] === 0) return -1;
      let best = -1, bc = 1e9;
      for (const k of makes[t]) { const c = cost[R.a[k]] + cost[R.b[k]]; if (c < bc) { bc = c; best = k; } }
      if (best < 0) return -1;
      const a = R.a[best], b = R.b[best];
      if (cost[a] === 0 && cost[b] === 0) return best;
      t = cost[a] === 0 ? b : cost[b] === 0 ? a : cost[a] <= cost[b] ? a : b;
    }
    return -1;
  };
  // Every recipe that would give something new right now.
  Mix.ready = function (found) {
    const out = [];
    for (let k = 0; k < R.r.length; k++) if (!found[R.r[k]] && found[R.a[k]] && found[R.b[k]]) out.push(k);
    return out;
  };

  Mix.els = els; Mix.N = N; Mix.R = R; Mix.makes = makes; Mix.uses = uses; Mix.bySlug = bySlug; Mix.recipeOf = recipeOf;
  Mix.base = D.base.map((i) => els[i]);
  Mix.themes = D.themes;
  Mix.ver = D.ver || '';
  Mix.blocked = blocked;
  // The written elements a thing is made of, head first (for the info card).
  Mix.parts = (it) => (it.mash ? [it.head].concat(ordered(it.spec).map((m) => bySlug.get(m))) : [it]);
})();
