#!/usr/bin/env node
// Compiles data/*.txt into src/data.js and checks the recipe graph.
// Usage: node tools/compile.js [--quiet] [--puns] [--icons] [--dead] [--single]
//
// Data lines:
//   EMOJI Name @theme[.class] [~Adj] [^Adj] [>Alias] [= A + B, C + D, ...]
//   + Name = A + B, C + D          (more recipes for an element defined elsewhere)
// A recipe ending in "!" wins the pair against wordplay and against plain recipes.
//   # comment
// ~Adj  word used when this element describes another one in a mashup ("Golden Cat")
// ^Adj  the same, but only when the described thing is not a creature or a person ("Misty Hill", but "Mist Wolf")
// >Alias word used when this element is the head of a mashup ("Pizza Hero" for Human)
// Underscores in Adj and Alias stand for spaces.
// Classes: c creature, p person, o object, f food, v vehicle, g plant, l built place, e natural place (may lead or describe),
//          n medium or sky body (only describes), s substance, w weather or force, a abstract
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const quiet = args.includes('--quiet');

const THEMES = [
  ['elem', 'Elements', '🔥', '#ff8a3d', 's'],
  ['land', 'Land & Sea', '🏝️', '#2ec4b6', 'e'],
  ['sky', 'Sky & Space', '🌙', '#6c7bff', 'n'],
  ['plant', 'Plants', '🌿', '#5dd34f', 'g'],
  ['animal', 'Animals', '🐾', '#ffb627', 'c'],
  ['people', 'People', '🧑', '#ff6fa8', 'p'],
  ['food', 'Food', '🍕', '#ff5a4e', 'f'],
  ['thing', 'Things', '🔧', '#8fa3c4', 'o'],
  ['tech', 'Science & Tech', '💻', '#35c9f0', 'o'],
  ['place', 'Places', '🏠', '#d9a35b', 'l'],
  ['ride', 'Vehicles', '🚀', '#4d9bff', 'v'],
  ['myth', 'Myth & Magic', '🐉', '#b06cff', 'c'],
  ['fun', 'Fun & Culture', '🎨', '#f25fd0', 'a'],
  ['idea', 'Ideas', '💡', '#ffd93d', 'a'],
];
const themeIdx = Object.fromEntries(THEMES.map((t, i) => [t[0], i]));
const CLASSES = 'cpofvglenswa';
const BASE = ['Water', 'Fire', 'Earth', 'Air'];

// Emoji newer than Emoji 12.0 (2019) are missing on Windows 10 and older phones.
const TOO_NEW = new Set([...'🥲🥸🤌🫀🫁🥷🫂🦬🦣🦫🦤🪶🦭🪲🪳🪰🪱🪴🫐🫒🫑🫓🫔🫕🫖🧋🪨🪵🛖🛻🛼🪄🪅🪆🪡🪢🩴🪖🪗🪘🪙🪃🪚🪛🪝🪜🛗🪞🪟🪠🪤🪣🪥🪦🪧🫠🫢🫣🫡🫥🫤🥹🫱🫲🫳🫴🫰🫵🫶🫦🫅🫃🫄🧌🪸🪷🪹🪺🫘🫗🫙🛝🛞🛟🪬🪩🪫🩼🩻🫧🪪🟰🫨🩷🩵🩶🫷🫸🫎🫏🪽🪿🪼🪻🫚🫛🪭🪮🪇🪈🪯🛜🫩🫆🪾🫜🪉🪏🫟'].map((c) => c.codePointAt(0)));

const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const compact = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const slugOf = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const errors = [], warnings = [];
const prune = args.includes('--prune'), draft = prune || args.includes('--draft');
const issues = [];           // recipe problems: fatal unless --draft or --prune
const fileLines = {};        // file -> lines (rewritten by --prune)
const blocks = [];           // every "= A + B, ..." block: { file, ln, head, parts: [{ text, ok }] }
const els = [], byNorm = new Map(), extra = [];
const files = fs.readdirSync(path.join(root, 'data')).filter((f) => f.endsWith('.txt')).sort();
for (const file of files) {
  const lines = fs.readFileSync(path.join(root, 'data', file), 'utf8').split('\n');
  fileLines[file] = lines;
  lines.forEach((raw, ln) => {
    const line = raw.trim(), at = file + ':' + (ln + 1);
    if (!line || line[0] === '#') return;
    if (line.startsWith('+ ')) {
      const m = line.slice(2).match(/^(.+?)\s*=\s*(.+)$/);
      if (!m) return errors.push(at + ' bad extra line: ' + line);
      extra.push({ name: m[1], recipes: m[2], at, file, ln, head: '+ ' + m[1] });
      return;
    }
    const m = line.match(/^(\S+)\s+(.+?)\s+@([a-z]+)(?:\.([a-z]))?((?:\s+[~^>]\S+)*)\s*(?:=\s*(.*))?$/);
    if (!m) return errors.push(at + ' cannot parse: ' + line);
    const [, emoji, name, theme, cls, flags, recipes] = m;
    if (!(theme in themeIdx)) return errors.push(at + ' unknown theme @' + theme);
    const c = cls || THEMES[themeIdx[theme]][4];
    if (!CLASSES.includes(c)) return errors.push(at + ' unknown class .' + c);
    const e = { i: els.length, emoji, name, theme: themeIdx[theme], cls: c, adj: '', padj: '', alias: '', recipes: [], at };
    for (const f of (flags || '').trim().split(/\s+/).filter(Boolean)) {
      const v = f.slice(1).replace(/_/g, ' ');
      if (f[0] === '~') e.adj = v; else if (f[0] === '^') e.padj = v; else e.alias = v;
    }
    const k = norm(name);
    if (byNorm.has(k)) return errors.push(at + ' duplicate element: ' + name + ' (first at ' + byNorm.get(k).at + ')');
    for (const cp of [...emoji].map((ch) => ch.codePointAt(0))) if (TOO_NEW.has(cp)) warnings.push(at + ' emoji too new for older systems: ' + emoji + ' ' + name);
    if (/[a-z0-9]/i.test(emoji)) errors.push(at + ' first token is not an emoji: ' + line);
    byNorm.set(k, e); els.push(e);
    if (recipes != null) e.recipes.push({ text: recipes, at, file, ln, head: line.slice(0, line.indexOf('=')).trim() });
  });
}
for (const x of extra) {
  const e = byNorm.get(norm(x.name));
  if (!e) { errors.push(x.at + ' extra recipes for unknown element: ' + x.name); continue; }
  e.recipes.push({ text: x.recipes, at: x.at, file: x.file, ln: x.ln, head: x.head, extra: true });
}

// ---------------------------------------------------------------- recipes
// Order of claims on a pair: 1. recipes marked "!"  2. wordplay ("Star" + "Fish" = "Starfish")  3. everything else, first come first served.
const N = els.length;
const CAP = 24; // most plain recipes one element keeps
const pairKey = (a, b) => (a < b ? a * N + b : b * N + a);
const recipes = new Map(); // pairKey -> { a, b, r, at, pun }
const unknown = new Map();
const parsed = [];
for (const e of els) {
  for (const block of e.recipes) {
    block.parts = [];
    blocks.push(block);
    for (const raw of block.text.split(',').map((s) => s.trim()).filter(Boolean)) {
      const prio = raw.endsWith('!'), part = prio ? raw.slice(0, -1).trim() : raw;
      const rec = { text: raw, ok: false };
      block.parts.push(rec);
      const sides = part.split('+').map((s) => s.trim());
      if (sides.length !== 2 || !sides[0] || !sides[1]) { issues.push(block.at + ' bad recipe "' + part + '" for ' + e.name); continue; }
      const A = byNorm.get(norm(sides[0])), B = byNorm.get(norm(sides[1]));
      for (const [s, X] of [[sides[0], A], [sides[1], B]]) if (!X) { const u = unknown.get(norm(s)) || { name: s, n: 0, for: [] }; u.n++; u.for.push(e.name); unknown.set(norm(s), u); }
      if (!A || !B) continue;
      if (A === e || B === e) { issues.push(block.at + ' ' + e.name + ' is its own ingredient: ' + part); continue; }
      parsed.push({ e, A, B, prio, rec, at: block.at, part });
    }
  }
}
const claim = (p) => {
  const k = pairKey(p.A.i, p.B.i), old = recipes.get(k);
  if (old) {
    if (old.r !== p.e.i) issues.push(p.at + ' conflict: ' + p.A.name + ' + ' + p.B.name + ' = ' + p.e.name + ' but also = ' + els[old.r].name + ' (' + old.at + ')');
    else if (!draft) warnings.push(p.at + ' repeated recipe: ' + p.A.name + ' + ' + p.B.name + ' = ' + p.e.name);
    return false;
  }
  p.rec.ok = true;
  recipes.set(k, { a: Math.min(p.A.i, p.B.i), b: Math.max(p.A.i, p.B.i), r: p.e.i, at: p.at, pun: false });
  return true;
};
for (const p of parsed) if (p.prio) claim(p);

// wordplay
const modForm = new Map(), headForm = new Map();
for (const e of els) {
  headForm.set(compact(e.name), e.i);
  for (const f of [e.name, e.adj, e.padj]) {
    if (!f) continue;
    const c = compact(f), old = modForm.get(c);
    if (old != null && old !== e.i) errors.push(e.at + ' "' + f + '" describes both ' + els[old].name + ' and ' + e.name);
    modForm.set(c, e.i);
  }
}
const puns = [], blocked = [];
for (const e of els) {
  const n = compact(e.name);
  for (let k = 1; k < n.length; k++) {
    const A = modForm.get(n.slice(0, k)), B = headForm.get(n.slice(k));
    if (A == null || B == null || A === e.i || B === e.i) continue;
    const key = pairKey(A, B), old = recipes.get(key);
    if (old) { if (old.r !== e.i) blocked.push(els[A].name + ' + ' + els[B].name + ' = ' + e.name + ' (pair already makes ' + els[old.r].name + ')'); continue; }
    recipes.set(key, { a: Math.min(A, B), b: Math.max(A, B), r: e.i, at: 'wordplay', pun: true });
    puns.push(els[A].name + ' + ' + els[B].name + ' = ' + e.name);
  }
}

// ---------------------------------------------------------------- pictures for compound names
// Many things share one emoji (ten kinds of bird). A thing whose name is made of two other things, and whose
// emoji another thing uses too, shows both parts instead: "Catfish" is 🐱🐟 and "Night Owl" is 🌙🦉.
// KEEP_ICON lists the names whose own emoji is the better picture.
const KEEP_ICON = new Set([
  'Butterfly', 'Hot Dog', 'Cupcake', 'Pancake', 'Strawberry', 'Carrot', 'Peanut', 'Chestnut', 'Ice Cream', 'Light Bulb',
  'Keyboard', 'Firecracker', 'Birthday', 'Video Game', 'Board Game', 'Hot Spring', 'Christmas Tree', 'Honeycomb', 'Lifeguard', 'Sunscreen',
  'Supermarket', 'Smartphone', 'Minivan', 'Mini Golf', 'Longbow', 'Softball', 'Bouncy Ball', 'Spotlight', 'Sweetheart', 'Sweet Tooth',
  'Sweet Pea', 'Clockwork', 'Network', 'Roadwork', 'Teamwork', 'Kingfisher', 'Giant Squid', 'Peppermint', 'Buttercup', 'Hamburger',
  'Chicken Wing', 'Sourdough', 'Fast Food', 'Bouncy Castle', 'Lifeboat', 'Fire Truck', 'Hot Air Balloon', 'Jetpack', 'Spaceship', 'Crystal Ball',
  'Broomstick', 'Rubber Duck', 'Rubber Chicken', 'Grapefruit', 'Sawfish', 'Sawmill',
].map(norm));
const iconUse = new Map(), iconTaken = new Set(), icons = [];
for (const e of els) { iconUse.set(e.emoji, (iconUse.get(e.emoji) || 0) + 1); iconTaken.add(e.emoji); }
for (const e of els) {
  e.icon2 = '';
  if (iconUse.get(e.emoji) < 2 || KEEP_ICON.has(norm(e.name))) continue;
  const n = compact(e.name);
  for (let k = 1; k < n.length && !e.icon2; k++) {
    const A = modForm.get(n.slice(0, k)), B = headForm.get(n.slice(k));
    if (A == null || B == null || A === e.i || B === e.i || els[A].emoji === els[B].emoji) continue;
    const icon = els[A].emoji + els[B].emoji;
    if (iconTaken.has(icon)) continue;
    iconTaken.add(icon); e.icon2 = icon;
    icons.push(e.emoji + ' ' + e.name + ' -> ' + icon + '  (' + els[A].name + ' + ' + els[B].name + ')');
  }
}

// plain recipes
const kept = new Array(N).fill(0), overridden = [];
let capped = 0;
for (const p of parsed) {
  if (p.prio) continue;
  if (kept[p.e.i] >= CAP) { capped++; continue; }
  const old = recipes.get(pairKey(p.A.i, p.B.i));
  if (old && old.pun) { if (old.r !== p.e.i) overridden.push(p.A.name + ' + ' + p.B.name + ' = ' + p.e.name + ' (wordplay makes ' + els[old.r].name + ')'); else p.rec.ok = false; continue; }
  if (claim(p)) kept[p.e.i]++;
}
const unknownList = [...unknown.values()].sort((x, y) => y.n - x.n);
for (const u of unknownList) issues.push('unknown ingredient "' + u.name + '" (' + u.n + 'x, for ' + [...new Set(u.for)].slice(0, 6).join(', ') + ')');
if (!draft) { errors.push(...issues); if (capped) errors.push(capped + ' recipes over the cap of ' + CAP + ' per element'); if (overridden.length) errors.push(overridden.length + ' recipes overridden by wordplay (run --prune)'); }
else if (!quiet) {
  console.log(issues.length + ' recipe issues ignored (' + unknownList.length + ' unknown names, ' + issues.filter((x) => x.includes(' conflict: ')).length + ' conflicts), ' + capped + ' over the cap, ' + overridden.length + ' overridden by wordplay');
  if (args.includes('--unknown')) console.log(unknownList.map((u) => u.name + ' ' + u.n).join(', '));
  if (args.includes('--conflicts')) console.log(issues.filter((x) => x.includes(' conflict: ')).join('\n'));
}
if (prune) {
  for (const b of blocks) {
    const good = b.parts.filter((p) => p.ok).map((p) => p.text);
    fileLines[b.file][b.ln] = good.length ? b.head + ' = ' + good.join(', ') : (b.extra ? null : b.head);
  }
  for (const f of Object.keys(fileLines)) fs.writeFileSync(path.join(root, 'data', f), fileLines[f].filter((l) => l !== null).join('\n'));
  console.log('pruned ' + blocks.reduce((n, b) => n + b.parts.filter((p) => !p.ok).length, 0) + ' recipes');
}

// ---------------------------------------------------------------- reachability and depth
const depth = new Array(N).fill(Infinity);
for (const b of BASE) { const e = byNorm.get(norm(b)); if (!e) errors.push('base element missing: ' + b); else depth[e.i] = 0; }
const list = [...recipes.values()];
for (let changed = true; changed;) {
  changed = false;
  for (const r of list) {
    const d = Math.max(depth[r.a], depth[r.b]) + 1;
    if (d < depth[r.r]) { depth[r.r] = d; changed = true; }
  }
}
const unreachable = els.filter((e) => depth[e.i] === Infinity);
for (const e of unreachable) {
  const own = list.filter((r) => r.r === e.i);
  errors.push('unreachable: ' + e.name + (own.length ? ' (needs ' + own.map((r) => [r.a, r.b].filter((x) => depth[x] === Infinity).map((x) => els[x].name).join(' & ')).join(' | ') + ')' : ' (no recipe)'));
}

// ---------------------------------------------------------------- report
const used = new Set(); for (const r of list) { used.add(r.a); used.add(r.b); }
const made = new Array(N).fill(0); for (const r of list) made[r.r]++;
const dead = els.filter((e) => !used.has(e.i));
const single = els.filter((e) => made[e.i] === 1);
if (!quiet) {
  const perTheme = THEMES.map((t, i) => t[1] + ' ' + els.filter((e) => e.theme === i).length).join(', ');
  const hist = {}; for (const d of depth) if (d !== Infinity) hist[d] = (hist[d] || 0) + 1;
  console.log(N + ' elements, ' + list.length + ' recipes (' + puns.length + ' wordplay), ' + (list.length / Math.max(1, N)).toFixed(2) + ' per element');
  console.log('themes: ' + perTheme);
  console.log('depth: ' + Object.keys(hist).map((d) => d + ':' + hist[d]).join(' '));
  console.log('never used as an ingredient: ' + dead.length + ', only one recipe: ' + single.length);
  if (args.includes('--dead')) console.log(dead.map((e) => e.name).join(', '));
  if (args.includes('--single')) console.log(single.map((e) => e.name).join(', '));
  if (args.includes('--icons')) { console.log('--- two-part pictures (' + icons.length + ')'); console.log(icons.join('\n')); const left = new Map(); for (const e of els) if (!e.icon2) left.set(e.emoji, (left.get(e.emoji) || []).concat(e.name)); console.log('--- still shared: ' + [...left].filter(([, v]) => v.length > 1).length + ' emoji, ' + [...left].filter(([, v]) => v.length > 1).reduce((t, [, v]) => t + v.length, 0) + ' things'); }
  if (args.includes('--puns')) { console.log('--- wordplay recipes'); console.log(puns.join('\n')); console.log('--- wordplay blocked by a "!" recipe'); console.log(blocked.join('\n')); console.log('--- plain recipes overridden by wordplay'); console.log(overridden.join('\n')); }
  const why = args.indexOf('--why'); if (why >= 0) { const e = byNorm.get(norm(args[why + 1] || '')); if (!e) console.log('no such element'); else { console.log(e.name + ' (depth ' + depth[e.i] + ') is made by: ' + list.filter((r) => r.r === e.i).map((r) => els[r.a].name + ' + ' + els[r.b].name + (r.pun ? ' (wordplay)' : '')).join(', ')); console.log('and makes: ' + list.filter((r) => r.a === e.i || r.b === e.i).map((r) => els[r.a === e.i ? r.b : r.a].name + ' > ' + els[r.r].name).join(', ')); } }
  for (const w of warnings) console.log('warning: ' + w);
}
if (errors.length) {
  for (const e of errors) console.error('ERROR ' + e);
  console.error(errors.length + ' errors');
  process.exit(1);
}

// ---------------------------------------------------------------- output
const W = N > 36 * 36 ? 3 : 2;
const b36 = (n) => n.toString(36).padStart(W, '0');
const out = {
  themes: THEMES.map((t) => ({ id: t[0], name: t[1], icon: t[2], color: t[3] })),
  w: W,
  base: BASE.map((b) => byNorm.get(norm(b)).i),
  els: els.map((e) => [e.emoji, e.name, e.theme, e.cls, e.adj, e.padj, e.alias, e.icon2].join('|').replace(/\|+$/, '')).join('\n'),
  rec: list.filter((r) => !r.pun).map((r) => b36(r.a) + b36(r.b) + b36(r.r)).join(''),
  pun: list.filter((r) => r.pun).map((r) => b36(r.a) + b36(r.b) + b36(r.r)).join(''),
  depth: depth.map((d) => d.toString(36)).join(''),
};
if (Math.max(...depth) > 35) { console.error('depth over 35'); process.exit(1); }
// a short fingerprint of the recipe list: saved recipe progress is only valid for the same list
{ let h = 0x811c9dc5; const t = out.els + out.rec + out.pun; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } out.ver = (h >>> 0).toString(36); }
const js = '// Generated by tools/compile.js from data/*.txt. Do not edit by hand.\n(function () {\n  const root = typeof window !== \'undefined\' ? window : globalThis;\n  const MA = (root.MA = root.MA || {});\n  MA.DATA = ' + JSON.stringify(out) + ';\n})();\n';
fs.writeFileSync(path.join(root, 'src', 'data.js'), js);
if (!quiet) console.log('wrote src/data.js (' + (js.length / 1024).toFixed(1) + ' KB)');
