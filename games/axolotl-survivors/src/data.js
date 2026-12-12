// All game content as data: axolotls, weapons, passive items, enemies, bosses,
// stages, permanent upgrades, quests and daily missions.
(function () {
  const AX = (typeof window !== 'undefined' ? window : globalThis).AX;
  const D = (AX.D = {});

  D.player = { maxHp: 100, speed: 150, pickup: 60, r: 13, dashCd: 3.2, dashTime: 0.22, dashSpeed: 560 };
  // Tuning knobs for the difficulty curve (minutes based). Balanced with test/sim.js.
  D.tune = { hpA: 0, hpB: 0.22, hpC: 0.034, spawn: 1, spawnA: 0.0, dmg0: 0.55, dmgA: 0.16, xpA: 8, xpB: 0.55, eliteHp: 16, heartLow: 0.02, ramp0: 0.1, rampT: 200,
    dens0: 1.5, dens1: 1.3, densT: 180, pre: 8, soft0: 0.45, softT: 160, cap0: 40, capA: 0.5, min0: 6, minA: 0.1, minMax: 60, sep: 260, sepR: 1.2 };
  D.xpNeed = (L) => Math.floor(5 + D.tune.xpA * (L - 1) + D.tune.xpB * (L - 1) * (L - 1));
  D.maxWeapons = 6; D.maxPassives = 6; D.weaponMax = 5;

  // ---------------------------------------------------------------- axolotls
  D.chars = [
    { id: 'pinky', name: 'Pinky', weapon: 'bubble', cost: 0, trait: 'Regrows 0.4 HP every second', mods: { regen: 0.4 },
      pal: { body: '#ff9fc8', belly: '#ffd9ea', gill: '#ff4f9a', fin: '#ffc4dd', line: '#7a1f4d', cheek: '#ff6fae' } },
    { id: 'mossy', name: 'Mossy', weapon: 'shell', cost: 300, trait: '+25% max HP and +1 armor', mods: { maxHp: 1.25, armor: 1 },
      pal: { body: '#8fae5d', belly: '#d9e6a8', gill: '#c2562e', fin: '#b7cf85', line: '#2f4320', cheek: '#e58a5a', spots: '#5d7a3a' } },
    { id: 'sunny', name: 'Sunny', weapon: 'zap', cost: 800, trait: '+15% XP from pearls', mods: { growth: 1.15 },
      pal: { body: '#ffd84a', belly: '#fff3b8', gill: '#ff8a1f', fin: '#ffe88f', line: '#7a4a05', cheek: '#ffa24a' } },
    { id: 'coral', name: 'Coral', weapon: 'trident', cost: 1500, trait: '+15% damage', mods: { might: 1.15 },
      pal: { body: '#ff7a5c', belly: '#ffd0bd', gill: '#c21f3a', fin: '#ffa58f', line: '#6e1c1c', cheek: '#ffb347' } },
    { id: 'inky', name: 'Inky', weapon: 'ink', cost: 2500, trait: '+20% attack area', mods: { area: 1.2 },
      pal: { body: '#5b4b8a', belly: '#a99bd6', gill: '#b45cff', fin: '#8d7cc4', line: '#1d1638', cheek: '#ff7ad1' } },
    { id: 'frosty', name: 'Frosty', weapon: 'star', cost: 4000, trait: '-10% cooldowns and +10% swim speed', mods: { cooldown: 0.9, speed: 1.1 },
      pal: { body: '#f4f8ff', belly: '#ffffff', gill: '#ff5a6e', fin: '#dfeaff', line: '#4a5a80', cheek: '#ffb0c0' } },
    { id: 'glowy', name: 'Glowy', weapon: 'whirl', cost: 6000, trait: '+40% pickup range and +20% coins', mods: { magnet: 1.4, greed: 1.2 },
      pal: { body: '#5cf2a0', belly: '#d2ffe6', gill: '#11c7c7', fin: '#a6ffd0', line: '#0d5a45', cheek: '#fff27a', glow: '#5cf2a0' } },
    { id: 'bluey', name: 'Bluey', weapon: 'sword', cost: 12000, trait: '+1 projectile on every weapon', mods: { amount: 1 },
      pal: { body: '#4aa8ff', belly: '#cfe9ff', gill: '#2a4dff', fin: '#9fd0ff', line: '#122a6e', cheek: '#ff8ad1' } },
  ];
  D.char = (id) => D.chars.find((c) => c.id === id) || D.chars[0];

  // ---------------------------------------------------------------- weapons
  // base: stats at level 1. ups[i]: what level i+2 adds. evo: the evolved form (needs the weapon
  // at max level plus the listed passive item).
  D.weapons = [
    { id: 'bubble', name: 'Bubble Blaster', desc: 'Shoots bubbles at the nearest enemy.',
      base: { dmg: 9, cd: 0.9, amount: 2, speed: 360, pierce: 1, area: 1, kb: 60 },
      ups: [{ t: 'Shoots 1 more bubble', amount: 1 }, { t: '+5 damage, bubbles pierce 1 more', dmg: 5, pierce: 1 },
        { t: 'Shoots 1 more bubble, 20% faster', amount: 1, cdMul: 0.8 }, { t: '+6 damage, 1 more bubble, pierces 1 more', dmg: 6, amount: 1, pierce: 1 }],
      evo: { id: 'bubble_storm', needs: 'twin', name: 'Bubble Storm', desc: 'A nonstop stream of big bubbles that burst on impact.',
        base: { dmg: 26, cd: 0.13, amount: 1, speed: 430, pierce: 2, area: 1, kb: 80, burst: 46 } } },
    { id: 'shell', name: 'Shell Guard', desc: 'Shells circle around you and knock enemies back.',
      base: { dmg: 11, cd: 4.2, amount: 3, duration: 3.5, area: 1, kb: 200, radius: 70 },
      ups: [{ t: '1 more shell', amount: 1 }, { t: '+5 damage, wider circle', dmg: 5, area: 0.12 },
        { t: '1 more shell, lasts 1 second longer', amount: 1, duration: 1 }, { t: '+10 damage, wider circle', dmg: 10, area: 0.12 }],
      evo: { id: 'pearl_fortress', needs: 'scale', name: 'Pearl Fortress', desc: 'Giant pearls circle you forever.',
        base: { dmg: 40, cd: 0, amount: 8, duration: 9999, area: 1.6, kb: 260, radius: 62 } } },
    { id: 'star', name: 'Starfish Throw', desc: 'Throws a spinning starfish that comes back to you.',
      base: { dmg: 13, cd: 1.5, amount: 1, speed: 430, area: 1, kb: 80 },
      ups: [{ t: 'Throws 1 more starfish', amount: 1 }, { t: '+8 damage, 25% bigger', dmg: 8, area: 0.25 },
        { t: '1 more starfish, +6 damage', amount: 1, dmg: 6 }, { t: '+8 damage, 20% faster, 1 more starfish', dmg: 8, cdMul: 0.8, amount: 1 }],
      evo: { id: 'comet_star', needs: 'flippers', name: 'Comet Stars', desc: 'Blazing starfish spiral out in every direction.',
        base: { dmg: 30, cd: 1.7, amount: 5, speed: 460, area: 1.4, kb: 120 } } },
    { id: 'zap', name: 'Eel Zap', desc: 'Lightning jumps between nearby enemies.',
      base: { dmg: 16, cd: 1.7, amount: 1, chains: 3, area: 1, kb: 20 },
      ups: [{ t: 'Jumps to 1 more enemy, +4 damage', chains: 1, dmg: 4 }, { t: 'Fires 1 more bolt', amount: 1 },
        { t: '+8 damage, 10% faster', dmg: 8, cdMul: 0.9 }, { t: 'Jumps to 2 more enemies, +8 damage', chains: 2, dmg: 8 }],
      evo: { id: 'thunder_tide', needs: 'clock', name: 'Thunder Tide', desc: 'A constant storm that stuns everything it touches.',
        base: { dmg: 42, cd: 0.6, amount: 2, chains: 10, area: 1.3, kb: 30, stun: 0.35 } } },
    { id: 'trident', name: 'Trident', desc: 'Flies fast and pierces a whole line of enemies.',
      base: { dmg: 16, cd: 1.5, amount: 1, speed: 560, pierce: 4, area: 1, kb: 110 },
      ups: [{ t: 'Throws 1 more trident', amount: 1 }, { t: '+7 damage, pierces 2 more', dmg: 7, pierce: 2 },
        { t: '1 more trident, +7 damage', amount: 1, dmg: 7 }, { t: 'Throws 1 more trident, 15% faster', amount: 1, cdMul: 0.85 }],
      evo: { id: 'tidal_trident', needs: 'tooth', name: 'Tidal Trident', desc: 'A fan of giant tridents that pierce everything.',
        base: { dmg: 44, cd: 1.15, amount: 5, speed: 640, pierce: 999, area: 1.7, kb: 160, fan: 1 } } },
    { id: 'mine', name: 'Sea Mine', desc: 'Drops a mine that explodes when enemies come close.',
      base: { dmg: 28, cd: 2.6, amount: 1, area: 1, kb: 180, radius: 62 },
      ups: [{ t: 'Drops 1 more mine', amount: 1 }, { t: '+12 damage, 25% bigger explosion', dmg: 12, area: 0.25 },
        { t: '+12 damage, 15% faster', dmg: 12, cdMul: 0.85 }, { t: 'Drops 1 more mine, 20% bigger', amount: 1, area: 0.2 }],
      evo: { id: 'depth_charge', needs: 'bigbubble', name: 'Depth Charges', desc: 'Mines chase enemies and explode three times.',
        base: { dmg: 70, cd: 1.9, amount: 3, area: 1.5, kb: 240, radius: 62, seek: 1, triple: 1 } } },
    { id: 'whirl', name: 'Whirlpool', desc: 'Hurts and slows every enemy close to you.',
      base: { dmg: 4, cd: 0.3, amount: 1, area: 1, kb: 0, radius: 64, slow: 0.25 },
      ups: [{ t: '20% bigger, +1 damage', area: 0.2, dmg: 1 }, { t: '+2 damage, slows more', dmg: 2, slow: 0.1 },
        { t: '20% bigger, hits faster', area: 0.2, cdMul: 0.84 }, { t: '20% bigger, +3 damage', area: 0.2, dmg: 3 }],
      evo: { id: 'maelstrom', needs: 'heart', name: 'Maelstrom', desc: 'A huge vortex that pulls in pearls and heals you.',
        base: { dmg: 16, cd: 0.25, amount: 1, area: 2.0, kb: 0, radius: 64, slow: 0.4, vacuum: 1, leech: 1 } } },
    { id: 'ink', name: 'Ink Bomb', desc: 'Leaves ink clouds that hurt and slow enemies.',
      base: { dmg: 7, cd: 3.0, amount: 1, area: 1, duration: 3.2, kb: 0, radius: 50, slow: 0.35 },
      ups: [{ t: 'Throws 1 more bomb', amount: 1 }, { t: '+3 damage, 20% bigger clouds', dmg: 3, area: 0.2 },
        { t: '1 more bomb, clouds last longer', amount: 1, duration: 0.8 }, { t: '+4 damage, 25% bigger', dmg: 4, area: 0.25 }],
      evo: { id: 'black_tide', needs: 'wise', name: 'Black Tide', desc: 'Enormous clouds. Enemies inside drop extra pearls.',
        base: { dmg: 15, cd: 2.8, amount: 3, area: 1.8, duration: 5, kb: 0, radius: 50, slow: 0.5, bonusXp: 1 } } },
    { id: 'sonar', name: 'Sonar Pulse', desc: 'A shock wave that pushes enemies away.',
      base: { dmg: 14, cd: 3.4, amount: 1, area: 1, kb: 340, radius: 150 },
      ups: [{ t: '+6 damage, 25% bigger wave', dmg: 6, area: 0.25 }, { t: '18% faster', cdMul: 0.82 },
        { t: '+8 damage, 20% bigger', dmg: 8, area: 0.2 }, { t: 'Sends a second wave, +6 damage', amount: 1, dmg: 6 }],
      evo: { id: 'whale_song', needs: 'magnet', name: 'Whale Song', desc: 'A giant wave that also pulls in every pearl it touches.',
        base: { dmg: 36, cd: 3.0, amount: 2, area: 2.2, kb: 420, radius: 150, vacuum: 1 } } },
    { id: 'sword', name: 'Swordfish', desc: 'A swordfish dashes across the screen through enemies.',
      base: { dmg: 20, cd: 3.0, amount: 1, speed: 880, area: 1, kb: 140 },
      ups: [{ t: 'Calls 1 more swordfish', amount: 1 }, { t: '+8 damage, 15% faster', dmg: 8, cdMul: 0.85 },
        { t: '1 more swordfish, +6 damage', amount: 1, dmg: 6 }, { t: '+8 damage, 15% faster', dmg: 8, cdMul: 0.85 }],
      evo: { id: 'golden_marlin', needs: 'goldfin', name: 'Golden Marlins', desc: 'A golden stampede. Enemies they defeat may drop coins.',
        base: { dmg: 44, cd: 2.4, amount: 4, speed: 980, area: 1.4, kb: 200, coins: 0.12 } } },
  ];
  D.weapon = (id) => { for (const w of D.weapons) { if (w.id === id) return w; if (w.evo.id === id) return w.evo; } return null; };

  // ---------------------------------------------------------------- passive items
  D.passives = [
    { id: 'tooth', name: 'Shark Tooth', max: 5, t: '+10% damage', stat: 'might', add: 0.1 },
    { id: 'clock', name: 'Tide Clock', max: 5, t: 'Weapons fire 7% faster', stat: 'cooldown', mul: 0.93 },
    { id: 'bigbubble', name: 'Big Bubble', max: 5, t: '+10% attack area', stat: 'area', add: 0.1 },
    { id: 'flippers', name: 'Flippers', max: 5, t: '+8% swim speed', stat: 'speed', add: 0.08 },
    { id: 'heart', name: 'Heart Coral', max: 5, t: '+20% max HP', stat: 'maxHp', add: 0.2 },
    { id: 'kelp', name: 'Kelp Snack', max: 5, t: 'Regrow +0.5 HP every second', stat: 'regen', add: 0.5 },
    { id: 'scale', name: 'Iron Scales', max: 5, t: 'Take 1 less damage from every hit', stat: 'armor', add: 1 },
    { id: 'magnet', name: 'Magnet Pearl', max: 5, t: '+30% pickup range', stat: 'magnet', add: 0.3 },
    { id: 'wise', name: 'Wise Pearl', max: 5, t: '+8% XP from pearls', stat: 'growth', add: 0.08 },
    { id: 'goldfin', name: 'Gold Fin', max: 5, t: '+15% coins', stat: 'greed', add: 0.15 },
    { id: 'twin', name: 'Twin Tail', max: 2, t: '+1 projectile on every weapon', stat: 'amount', add: 1 },
  ];
  D.passive = (id) => D.passives.find((p) => p.id === id);

  // ---------------------------------------------------------------- enemies
  // ai: chase | drift (wobbles) | dash | shoot | line (crosses the screen) | zig
  D.enemies = {
    nipper: { name: 'Nipper', hp: 8, spd: 68, dmg: 6, xp: 1, r: 11, ai: 'chase' },
    jelly: { name: 'Jelly', hp: 22, spd: 40, dmg: 8, xp: 2, r: 14, ai: 'drift' },
    crab: { name: 'Crab', hp: 48, spd: 50, dmg: 10, xp: 3, r: 16, ai: 'chase', kbRes: 0.5 },
    puffer: { name: 'Puffer', hp: 34, spd: 54, dmg: 8, xp: 3, r: 14, ai: 'chase', spikes: 6 },
    squid: { name: 'Squid', hp: 26, spd: 46, dmg: 8, xp: 3, r: 13, ai: 'dash' },
    seahorse: { name: 'Seahorse', hp: 24, spd: 52, dmg: 6, xp: 4, r: 13, ai: 'shoot' },
    urchin: { name: 'Urchin', hp: 130, spd: 24, dmg: 12, xp: 6, r: 16, ai: 'chase', kbRes: 0.85 },
    eel: { name: 'Eel', hp: 14, spd: 210, dmg: 8, xp: 1, r: 11, ai: 'line' },
    ghost: { name: 'Bonefish', hp: 30, spd: 82, dmg: 7, xp: 3, r: 12, ai: 'zig' },
    angler: { name: 'Angler', hp: 150, spd: 50, dmg: 13, xp: 8, r: 19, ai: 'chase', kbRes: 0.6 },
    shark: { name: 'Shark', hp: 520, spd: 62, dmg: 18, xp: 30, r: 26, ai: 'charge', kbRes: 0.9, big: true },
  };

  // Bosses pick moves in order. Each move: charge | radial | spiral | summon | slam
  D.bosses = {
    kingcrab: { name: 'King Crab', hp: 9000, spd: 46, dmg: 22, r: 46, xp: 150, coins: 150,
      moves: [{ m: 'charge', n: 2, speed: 520 }, { m: 'radial', n: 14, speed: 150 }, { m: 'summon', enemy: 'crab', n: 6 }, { m: 'slam', n: 3, r: 85 }] },
    jellyqueen: { name: 'Queen Jelly', hp: 12000, spd: 40, dmg: 24, r: 48, xp: 220, coins: 220,
      moves: [{ m: 'spiral', n: 28, speed: 135 }, { m: 'summon', enemy: 'jelly', n: 8 }, { m: 'radial', n: 18, speed: 140, waves: 2 }, { m: 'slam', n: 4, r: 80 }] },
    kraken: { name: 'The Kraken', hp: 15000, spd: 44, dmg: 28, r: 52, xp: 320, coins: 320,
      moves: [{ m: 'slam', n: 6, r: 78 }, { m: 'spiral', n: 36, speed: 150, arms: 2 }, { m: 'charge', n: 2, speed: 540 }, { m: 'summon', enemy: 'squid', n: 8 }] },
    anglerlord: { name: 'Angler Lord', hp: 18000, spd: 50, dmg: 34, r: 54, xp: 450, coins: 450,
      moves: [{ m: 'charge', n: 3, speed: 600 }, { m: 'radial', n: 22, speed: 165, waves: 3 }, { m: 'summon', enemy: 'ghost', n: 10 }, { m: 'spiral', n: 44, speed: 160, arms: 3 }, { m: 'slam', n: 5, r: 90 }] },
  };

  // ---------------------------------------------------------------- stages
  // waves: [from, to, enemy, every (s), count]. events fire once at their time.
  const ring = (t, enemy, count) => ({ t, type: 'ring', enemy, count });
  const swarm = (t, count, rows) => ({ t, type: 'swarm', enemy: 'eel', count, rows: rows || 1 });
  const elite = (t, enemy) => ({ t, type: 'elite', enemy });
  const boss = (t, id, final) => ({ t, type: 'boss', boss: id, final: !!final });
  const mini = (t, enemy) => ({ t, type: 'mini', enemy });
  D.stageLength = 600;
  D.stages = [
    { id: 'reef', name: 'Sunny Reef', hpMul: 1, dmgMul: 1, xpMul: 1, coinMul: 1, variant: 0,
      bg: { top: '#35c8d8', sand: '#f2dfa0', sand2: '#e2c67c', deep: '#1c8fb5', tint: 'rgba(6,140,196,0.56)', decor: 'reef', dark: 0.25 },
      waves: [[0, 20, 'nipper', 0.55, 1], [20, 60, 'nipper', 0.8, 2], [45, 150, 'jelly', 2.6, 1], [60, 150, 'nipper', 0.65, 2], [110, 240, 'crab', 3.2, 1], [150, 240, 'nipper', 0.75, 3],
        [150, 300, 'jelly', 2.0, 1], [240, 360, 'puffer', 3.0, 1], [240, 360, 'nipper', 0.7, 3], [300, 420, 'crab', 1.8, 1], [300, 420, 'jelly', 1.6, 2], [360, 480, 'nipper', 0.6, 4],
        [360, 600, 'puffer', 2.4, 1], [420, 600, 'crab', 1.3, 2], [420, 600, 'jelly', 1.3, 2], [480, 600, 'nipper', 0.55, 5]],
      events: [ring(28, 'nipper', 10), ring(75, 'nipper', 14), elite(105, 'jelly'), swarm(150, 10), ring(200, 'nipper', 18), elite(240, 'crab'), swarm(270, 14, 2), mini(300, 'shark'),
        ring(345, 'jelly', 14), elite(390, 'puffer'), swarm(420, 18, 2), ring(465, 'crab', 16), elite(500, 'jelly'), swarm(540, 22, 3), elite(560, 'crab'), boss(600, 'kingcrab', true)] },
    { id: 'kelp', name: 'Kelp Forest', hpMul: 1.35, dmgMul: 1.05, xpMul: 1, coinMul: 1.4, variant: 1, unlock: { stage: 'reef', time: 300 },
      bg: { top: '#2fae7d', sand: '#b9c58a', sand2: '#96a86a', deep: '#136b56', tint: 'rgba(30,160,120,0.22)', decor: 'kelp', dark: 0.34 },
      waves: [[0, 70, 'nipper', 0.7, 2], [15, 160, 'squid', 2.6, 1], [70, 200, 'nipper', 0.8, 4], [100, 300, 'seahorse', 3.2, 1], [160, 320, 'squid', 1.7, 2],
        [200, 300, 'nipper', 0.7, 3], [200, 330, 'jelly', 1.4, 2], [240, 600, 'urchin', 4.5, 1], [300, 600, 'nipper', 0.65, 5], [330, 500, 'seahorse', 2.0, 2], [380, 600, 'squid', 1.2, 3],
        [450, 600, 'crab', 1.1, 3], [500, 600, 'seahorse', 1.6, 2]],
      events: [ring(40, 'nipper', 16), swarm(80, 14), elite(110, 'squid'), ring(150, 'squid', 14), swarm(200, 18, 2), elite(230, 'seahorse'), { t: 270, type: 'wall', enemy: 'urchin', count: 14 },
        mini(300, 'shark'), ring(340, 'jelly', 22), swarm(380, 22, 2), elite(420, 'urchin'), ring(470, 'squid', 22), mini(500, 'shark'), swarm(550, 26, 3), boss(600, 'jellyqueen', true)] },
    { id: 'wreck', name: 'Sunken Wreck', hpMul: 1.8, dmgMul: 1.12, xpMul: 1, coinMul: 1.8, variant: 2, unlock: { stage: 'kelp', time: 300 },
      bg: { top: '#3f6fa8', sand: '#8e8aa0', sand2: '#6f6b86', deep: '#1f2f5c', tint: 'rgba(50,70,150,0.22)', decor: 'wreck', dark: 0.42 },
      waves: [[0, 80, 'ghost', 0.75, 2], [20, 150, 'crab', 2.2, 1], [80, 260, 'ghost', 0.7, 3], [110, 300, 'puffer', 2.4, 1], [150, 330, 'squid', 1.8, 2],
        [220, 600, 'angler', 5.0, 1], [260, 420, 'ghost', 0.7, 4], [300, 600, 'crab', 1.2, 3], [360, 600, 'puffer', 1.6, 2], [420, 600, 'ghost', 0.6, 5],
        [480, 600, 'urchin', 3.0, 1], [500, 600, 'squid', 1.1, 3]],
      events: [ring(40, 'ghost', 18), swarm(75, 16, 2), elite(100, 'crab'), ring(140, 'ghost', 24), mini(180, 'shark'), swarm(220, 20, 2), elite(250, 'angler'), { t: 280, type: 'wall', enemy: 'urchin', count: 16 },
        mini(300, 'shark'), ring(340, 'puffer', 18), swarm(380, 24, 3), elite(420, 'angler'), ring(460, 'crab', 26), mini(500, 'shark'), swarm(550, 30, 3), boss(600, 'kraken', true)] },
    { id: 'abyss', name: 'Midnight Abyss', hpMul: 2.3, dmgMul: 1.25, xpMul: 1, coinMul: 2.3, variant: 3, unlock: { stage: 'wreck', time: 300 },
      bg: { top: '#2a2f6e', sand: '#3a3f6a', sand2: '#2a2e52', deep: '#0b0d28', tint: 'rgba(20,20,80,0.25)', decor: 'abyss', dark: 0.6 },
      waves: [[0, 80, 'ghost', 0.7, 2], [10, 140, 'jelly', 2.4, 1], [60, 240, 'angler', 5.5, 1], [80, 240, 'ghost', 0.75, 3], [80, 220, 'squid', 1.5, 2], [140, 320, 'seahorse', 2.0, 2],
        [200, 600, 'urchin', 3.6, 1], [240, 420, 'ghost', 0.6, 5], [300, 600, 'angler', 3.0, 1], [330, 600, 'squid', 1.0, 3], [400, 600, 'jelly', 0.9, 4],
        [450, 600, 'seahorse', 1.4, 2], [500, 600, 'ghost', 0.5, 6]],
      events: [ring(35, 'ghost', 20), swarm(70, 18, 2), elite(100, 'angler'), ring(135, 'jelly', 26), mini(170, 'shark'), swarm(210, 24, 3), elite(240, 'urchin'), { t: 270, type: 'wall', enemy: 'urchin', count: 18 },
        mini(300, 'shark'), ring(335, 'squid', 24), swarm(375, 28, 3), elite(410, 'angler'), mini(450, 'shark'), ring(480, 'ghost', 34), elite(520, 'angler'), swarm(550, 34, 4), boss(600, 'anglerlord', true)] },
  ];
  D.stage = (id) => D.stages.find((s) => s.id === id) || D.stages[0];

  // How much enemy HP and XP a stage sends in per second around time t (regular enemies only).
  D.inflow = function (st, t) {
    let hp = 0, xp = 0, n = 0;
    for (let k = -5; k <= 5; k++) {
      const tt = Math.min(D.stageLength - 1, Math.max(0, t + k * 5));
      for (const w of st.waves) if (tt >= w[0] && tt < w[1]) { const d = D.enemies[w[2]], rate = w[4] / w[3] / 11; hp += d.hp * rate; xp += d.xp * rate; n += rate; }
    }
    for (const ev of st.events) if ((ev.type === 'ring' || ev.type === 'swarm' || ev.type === 'wall') && Math.abs(ev.t - t) <= 30) { const d = D.enemies[ev.enemy]; hp += d.hp * ev.count / 60; xp += d.xp * ev.count / 60; n += ev.count / 60; }
    return { hp, xp, n };
  };
  // Every stage is scaled to the same HP and XP flow as stage 1, so they differ by enemy mix and by
  // their own multipliers, not by accident. Returns { hp, xp } factors for time t.
  const normCache = {};
  D.norm = function (st, t) {
    let tab = normCache[st.id];
    if (!tab) {
      tab = normCache[st.id] = [];
      for (let i = 0; i <= 20; i++) {
        const a = D.inflow(D.stages[0], i * 30), b = D.inflow(st, i * 30), lim = (v) => Math.min(4, Math.max(0.1, v));
        tab.push({ hp: lim(a.hp / Math.max(0.01, b.hp)), xp: lim(a.xp / Math.max(0.01, b.xp)) });
      }
    }
    const f = Math.min(19.999, Math.max(0, t / 30)), i = Math.floor(f), k = f - i, A = tab[i], B = tab[i + 1];
    return { hp: A.hp + (B.hp - A.hp) * k, xp: A.xp + (B.xp - A.xp) * k };
  };

  // ---------------------------------------------------------------- permanent upgrades (bought with coins)
  D.meta = [
    { id: 'vitality', name: 'Vitality', t: '+8% max HP', max: 5, cost: 60, stat: 'maxHp', add: 0.08 },
    { id: 'power', name: 'Power', t: '+5% damage', max: 5, cost: 80, stat: 'might', add: 0.05 },
    { id: 'agility', name: 'Agility', t: '+4% swim speed', max: 5, cost: 60, stat: 'speed', add: 0.04 },
    { id: 'reach', name: 'Reach', t: '+12% pickup range', max: 5, cost: 50, stat: 'magnet', add: 0.12 },
    { id: 'wisdom', name: 'Wisdom', t: '+4% XP', max: 5, cost: 80, stat: 'growth', add: 0.04 },
    { id: 'fortune', name: 'Fortune', t: '+10% coins', max: 5, cost: 70, stat: 'greed', add: 0.1 },
    { id: 'haste', name: 'Haste', t: 'Weapons fire 3% faster', max: 5, cost: 100, stat: 'cooldown', mul: 0.97 },
    { id: 'growth', name: 'Big Waves', t: '+5% attack area', max: 5, cost: 90, stat: 'area', add: 0.05 },
    { id: 'recovery', name: 'Recovery', t: 'Regrow +0.2 HP every second', max: 5, cost: 90, stat: 'regen', add: 0.2 },
    { id: 'armor', name: 'Thick Skin', t: 'Take 1 less damage from every hit', max: 3, cost: 250, stat: 'armor', add: 1 },
    { id: 'dash', name: 'Quick Fins', t: 'Dash recharges 10% faster', max: 5, cost: 70, stat: 'dashCd', mul: 0.9 },
    { id: 'reroll', name: 'Reroll', t: '+1 reroll of upgrade choices per run', max: 5, cost: 120, stat: 'rerolls', add: 1 },
    { id: 'revive', name: 'Second Wind', t: 'Come back once per run with half HP', max: 1, cost: 1500, stat: 'revives', add: 1 },
    { id: 'twin', name: 'Extra Shot', t: '+1 projectile on every weapon', max: 1, cost: 6000, stat: 'amount', add: 1 },
  ];
  D.metaCost = (m, level) => Math.round(m.cost * Math.pow(1.75, level) / 10) * 10;

  // ---------------------------------------------------------------- quests (one-time goals)
  // stat keys live in save.stats; "best_" entries are per-run maximums.
  const q = (id, name, desc, stat, goal, reward) => ({ id, name, desc, stat, goal, reward });
  D.quests = [
    q('runs1', 'First Splash', 'Finish your first run', 'runs', 1, 50),
    q('kills1', 'Pest Control', 'Defeat 500 enemies', 'kills', 500, 100),
    q('kills2', 'Reef Cleaner', 'Defeat 5,000 enemies', 'kills', 5000, 300),
    q('kills3', 'Ocean Guardian', 'Defeat 25,000 enemies', 'kills', 25000, 800),
    q('kills4', 'Legend of the Deep', 'Defeat 100,000 enemies', 'kills', 100000, 2500),
    q('time1', 'Still Swimming', 'Survive 3 minutes in one run', 'best_time', 180, 100),
    q('time2', 'Tough Little Axolotl', 'Survive 5 minutes in one run', 'best_time', 300, 200),
    q('time3', 'Hard to Catch', 'Survive 8 minutes in one run', 'best_time', 480, 400),
    q('level1', 'Growing Up', 'Reach level 10 in one run', 'best_level', 10, 100),
    q('level2', 'Big Axolotl', 'Reach level 20 in one run', 'best_level', 20, 250),
    q('level3', 'Giant Axolotl', 'Reach level 35 in one run', 'best_level', 35, 600),
    q('evo1', 'Evolution!', 'Evolve a weapon', 'evos', 1, 200),
    q('evo2', 'Mad Scientist', 'Evolve 10 weapons in total', 'evos', 10, 600),
    q('evo3', 'Full Arsenal', 'Discover all 10 evolved weapons', 'evo_kinds', 10, 2000),
    q('chest1', 'Treasure Hunter', 'Open 10 treasure chests', 'chests', 10, 200),
    q('chest2', 'Treasure Master', 'Open 60 treasure chests', 'chests', 60, 700),
    q('boss1', 'Crab Cakes', 'Defeat the King Crab', 'boss_kingcrab', 1, 400),
    q('boss2', 'Jelly Jam', 'Defeat Queen Jelly', 'boss_jellyqueen', 1, 700),
    q('boss3', 'Calamari', 'Defeat The Kraken', 'boss_kraken', 1, 1200),
    q('boss4', 'Lights Out', 'Defeat the Angler Lord', 'boss_anglerlord', 1, 2500),
    q('coins1', 'Piggy Bank', 'Collect 2,000 coins in total', 'coins_total', 2000, 200),
    q('coins2', 'Treasure Vault', 'Collect 20,000 coins in total', 'coins_total', 20000, 1000),
    q('chars1', 'New Friend', 'Unlock 2 axolotls', 'chars', 2, 150),
    q('chars2', 'Axolotl Squad', 'Unlock 5 axolotls', 'chars', 5, 600),
    q('chars3', 'The Whole Family', 'Unlock all 8 axolotls', 'chars', 8, 3000),
    q('elite1', 'Bully Buster', 'Defeat 25 elite enemies', 'elites', 25, 300),
    q('daily1', 'Regular', 'Claim 3 daily gifts', 'gifts', 3, 300),
    q('daily2', 'Loyal Friend', 'Claim 7 daily gifts', 'gifts', 7, 1000),
  ];

  // ---------------------------------------------------------------- daily missions (3 random per day)
  D.dailies = [
    { id: 'd_kills', t: (n) => 'Defeat ' + n.toLocaleString('en-US') + ' enemies', stat: 'kills', goals: [600, 1000, 1500], reward: 120 },
    { id: 'd_time', t: (n) => 'Survive ' + Math.round(n / 60) + ' minutes in total', stat: 'time', goals: [480, 720, 900], reward: 120 },
    { id: 'd_level', t: (n) => 'Reach level ' + n + ' in one run', stat: 'best_level', goals: [12, 16, 20], reward: 150 },
    { id: 'd_coins', t: (n) => 'Collect ' + n + ' coins', stat: 'coins_total', goals: [150, 250, 400], reward: 120 },
    { id: 'd_chests', t: (n) => 'Open ' + n + ' treasure chests', stat: 'chests', goals: [2, 3, 4], reward: 150 },
    { id: 'd_elites', t: (n) => 'Defeat ' + n + ' elite enemies', stat: 'elites', goals: [3, 4, 6], reward: 150 },
    { id: 'd_runs', t: (n) => 'Play ' + n + ' runs', stat: 'runs', goals: [2, 3, 4], reward: 100 },
  ];
  D.dailyGifts = [100, 150, 200, 300, 400, 500, 1000];
})();
