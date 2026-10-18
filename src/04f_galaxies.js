// ───────────────────────────────────────────────────────────────────────────
// 04f_galaxies.js — Worlds 6–13 · the galaxies, generated from short recipes
// A galaxy is a chain of planets (round hubs) and asteroids at different heights, linked by
// glowing star trails (topOnly slides). Every area after the first gets a checkpoint arch on
// arrival. A planet carries decoration and friends around its rim (some hidden in crystal
// bushes, on crate stacks or buried with a wire), then its listed challenges; the chain ends on
// a launch pad with the goal. The generator writes the level AND its route from the recipe and
// shares friends and puzzle pieces out so the totals match the recipe exactly (asserted;
// `data.counts` exposes them). All randomness comes from `rng.fork('galaxy:' + id)`.
//
// Geometry conventions: a heading `h` is an angle; forward = (sin h, cos h), right = (-cos h, sin h).
// `pt(o, h, s, t, y)` is the point `s` metres ahead of `o` along `h` and `t` metres to the right.
// Challenge builders receive a context {p: entry edge point, h, y, nF, nP, key, look} and return the
// platform they end on ({far: far-edge point, y}); the next challenge or the star trail starts there.
// ───────────────────────────────────────────────────────────────────────────

// ─── palettes and themed looks ────────────────────────────────────────────
const GX_PAL = {
  squishy: { accent: 0xff8fc8, glow: 0xffd1ec, star: 0xfff0a0, bush: 0xff9ad5, platform: 'candy', pad: 'mushroom', sinker: 'sponge', laser: 'bubble', deck: { top: 'dots', side: 'candy', topColor: 0xffd6ea, sideColor: 0xf2a4cc, rockColor: 0xd98ab8 } },
  dragon: { accent: 0xff7a3a, glow: 0xffb347, star: 0xffd080, bush: 0xff9d5c, platform: 'metal', pad: 'trampoline', sinker: 'magma', laser: 'fire', deck: { top: 'rock', side: 'rock', topColor: 0x6a5a62, sideColor: 0x3a2e38, rockColor: 0x2a2026 } },
  gorilla: { accent: 0x7dde6a, glow: 0xc77dff, star: 0xeaff9a, bush: 0x9dff5c, platform: 'wood', pad: 'drum', sinker: 'leaf', laser: 'thorn', deck: { top: 'leaves', side: 'wood', topColor: 0x5fc24a, sideColor: 0x8b5a2b, rockColor: 0x6a4a2a } },
  tentacle: { accent: 0xff9ad5, glow: 0xc77dff, star: 0xbfefff, bush: 0xff7fb0, platform: 'metal', pad: 'jelly', sinker: 'jellyfish', laser: 'ink', deck: { top: 'coral', side: 'coral', topColor: 0xff9fb8, sideColor: 0xd86f90, rockColor: 0x8a4a6a } },
  serpent: { accent: 0xffd34d, glow: 0x5cffa8, star: 0xfff2a0, bush: 0x7dffd6, platform: 'metal', pad: 'trampoline', sinker: 'scale', laser: 'star', deck: { top: 'scalesGold', side: 'scales', topColor: 0xffd34d, sideColor: 0x2f9f6a, rockColor: 0x1f6f4a } },
  camo: { accent: 0x9dff5c, glow: 0x5c7dff, star: 0xd0ffa0, bush: 0x6fd05a, platform: 'grass', pad: 'mushroom', sinker: 'leaf', laser: 'thorn', deck: { top: 'noise', side: 'noise', topColor: 0x5f8f3a, sideColor: 0x3f5f2a, rockColor: 0x2f4a22 } },
  feather: { accent: 0xffffff, glow: 0xbfe8ff, star: 0xffffff, bush: 0xfff0a0, platform: 'cloud', pad: 'nest', sinker: 'cloud', laser: 'gust', deck: { top: 'clouds', side: 'clouds', topColor: 0xffffff, sideColor: 0xdfeaff, rockColor: 0xc0d0f0 } },
  lost: { accent: 0xc77dff, glow: 0xffd34d, star: 0xf0d0ff, bush: 0xc77dff, platform: 'metal', pad: 'trampoline', sinker: 'crystal', laser: 'ghost', deck: { top: 'crystal', side: 'crystal', topColor: 0x8f5cff, sideColor: 0x5a2a9a, rockColor: 0x3a1a6a } },
};

// one sky / light / fog / sea / grade per galaxy (gradient skies with nebula colours and stars)
function gxTheme(id, o) {
  const P = GX_PAL[id];
  return Object.assign({
    sky: { kind: 'gradient', top: 0x101030, horizon: 0x404080, bottom: 0x050510, stars: true, nebula: [0x5a2a8a, 0x1a6a9a] },
    sun: { color: 0xfff2d0, intensity: 2.8 }, hemi: { sky: 0x8090c0, ground: 0x303040, intensity: 0.8 }, rim: { color: P.glow, intensity: 1.3 },
    fog: { color: 0x202050, near: 70, far: 280 }, exposure: 1.0, sea: null, clouds: false, ambient: 'sparkles',
    bloom: { strength: 0.65, radius: 0.6, threshold: 0.82 }, grade: { saturation: 1.12, contrast: 1.05, vignette: 0.24, tint: 0xffffff },
    deck: P.deck, platformLook: P.platform,
  }, o);
}
const GALAXY_THEMES = {
  squishy: gxTheme('squishy', { sky: { kind: 'gradient', top: 0x4a1f6a, horizon: 0xff9ad5, bottom: 0x2a1040, stars: true, nebula: [0xff6fb0, 0x9d7dff] }, sun: { color: 0xfff0f6, intensity: 2.8 }, hemi: { sky: 0xffc6e4, ground: 0x6a2a6a, intensity: 0.85 }, fog: { color: 0xc77dd8, near: 70, far: 260 }, sea: { kind: 'jelly', level: -9, color: 0xff6fb0, deep: 0xa0306a }, ambient: 'bubbles', grade: { saturation: 1.18, contrast: 1.03, vignette: 0.2, tint: 0xfff0f8 } }),
  dragon: gxTheme('dragon', { sky: { kind: 'gradient', top: 0x3a1020, horizon: 0xff8a3a, bottom: 0x200808, stars: true, nebula: [0xff5a1a, 0x8a2a4a] }, sun: { color: 0xffd0a0, intensity: 3.0 }, hemi: { sky: 0xff9a60, ground: 0x4a1a10, intensity: 0.8 }, fog: { color: 0x6a2a20, near: 60, far: 240 }, sea: { kind: 'lava', level: -8, color: 0xff6a1a, deep: 0x8a1a00 }, ambient: 'embers', grade: { saturation: 1.15, contrast: 1.08, vignette: 0.3, tint: 0xffe8d8 } }),
  gorilla: gxTheme('gorilla', { sky: { kind: 'gradient', top: 0x102a20, horizon: 0x7a4aa0, bottom: 0x081410, stars: true, nebula: [0x3fae4a, 0x8a4ad0] }, sun: { color: 0xfff6d8, intensity: 3.0 }, hemi: { sky: 0xa0d0a0, ground: 0x2a4a2a, intensity: 0.9 }, fog: { color: 0x3a5a4a, near: 70, far: 260 }, ambient: 'pollen', grade: { saturation: 1.15, contrast: 1.04, vignette: 0.22, tint: 0xf4fff0 } }),
  tentacle: gxTheme('tentacle', { sky: { kind: 'gradient', top: 0x0a1a3a, horizon: 0x4a2a8a, bottom: 0x05081a, stars: true, nebula: [0xff6fb0, 0x2a6adf] }, sun: { color: 0xe0f0ff, intensity: 2.6 }, hemi: { sky: 0x7fd8ff, ground: 0x2a1a4a, intensity: 0.9 }, fog: { color: 0x2a2a6a, near: 60, far: 240 }, sea: { kind: 'water', level: -10, color: 0x2a4a9a, deep: 0x0a1a4a }, ambient: 'bubbles', grade: { saturation: 1.12, contrast: 1.05, vignette: 0.28, tint: 0xe8f0ff } }),
  serpent: gxTheme('serpent', { sky: { kind: 'gradient', top: 0x05081a, horizon: 0x2a4a3a, bottom: 0x020408, stars: true, nebula: [0xffd34d, 0x1f8f6a] }, sun: { color: 0xfff0c0, intensity: 2.8 }, hemi: { sky: 0x7fd8a0, ground: 0x2a2a10, intensity: 0.8 }, fog: { color: 0x102a24, near: 80, far: 300 }, ambient: 'sparkles', grade: { saturation: 1.12, contrast: 1.06, vignette: 0.26, tint: 0xfff8e0 } }),
  camo: gxTheme('camo', { sky: { kind: 'gradient', top: 0x0a1a0a, horizon: 0x4a6a3a, bottom: 0x050a05, stars: true, nebula: [0x5c7dff, 0x3fae4a] }, sun: { color: 0xf0ffe0, intensity: 2.8 }, hemi: { sky: 0x9fd8a0, ground: 0x1a2a1a, intensity: 0.85 }, fog: { color: 0x2a3a2a, near: 60, far: 240 }, ambient: 'pollen', grade: { saturation: 1.08, contrast: 1.06, vignette: 0.3, tint: 0xf0fff0 } }),
  feather: gxTheme('feather', { sky: { kind: 'gradient', top: 0x4a7ad8, horizon: 0xffe8f0, bottom: 0xbfd8ff, stars: 0.3, nebula: [0xffd1ec, 0x9fd8ff] }, sun: { color: 0xfff8f0, intensity: 3.2 }, hemi: { sky: 0xbfe6ff, ground: 0xe0e8f0, intensity: 1.0 }, fog: { color: 0xdfeaff, near: 70, far: 280 }, sea: { kind: 'cloud', level: -8, color: 0xffffff, deep: 0xbfd0f0 }, ambient: 'feathers', grade: { saturation: 1.05, contrast: 1.02, vignette: 0.18, tint: 0xffffff } }),
  lost: gxTheme('lost', { sky: { kind: 'gradient', top: 0x1a0a3a, horizon: 0x6a3aa0, bottom: 0x0a0418, stars: true, nebula: [0xc77dff, 0xffd34d] }, sun: { color: 0xf0e0ff, intensity: 2.6 }, hemi: { sky: 0x9a7ad8, ground: 0x2a1a3a, intensity: 0.8 }, fog: { color: 0x2a1a4a, near: 70, far: 280 }, ambient: 'sparkles', bloom: { strength: 0.8, radius: 0.6, threshold: 0.78 }, grade: { saturation: 1.15, contrast: 1.08, vignette: 0.3, tint: 0xf0e8ff } }),
};

// ─── the recipes (P = planet, A = asteroid; [type, name, height, challenges, skin]) ──
const GALAXY_RECIPES = [
  { id: 'squishy', name: 'Squishy World', friends: 24, pieces: 10, vehicle: 'balloon', critter: 'slime', decor: 'bubbles',
    areas: [['P', 'Jelly Hills', 0, 'jelly hops'], ['P', 'Sponge Sea', 3, 'sinkers pads'], ['A', 'Gumdrop Rocks', 5], ['P', 'Marshmallow Moon', 2, 'conveyor jelly discs'], ['A', 'Bubble Belt', 4], ['P', 'Wobble Peak', 6, 'button spiral']] },
  { id: 'dragon', name: 'Dragon World', friends: 24, pieces: 10, vehicle: 'dragon', critter: 'whelp', decor: 'dragons',
    areas: [['P', 'Ember Fields', 0, 'hops lasers'], ['P', 'Lava Lake', 3, 'mover sinkers'], ['A', 'Cinder Rocks', 6], ['P', 'Volcano Keep', 2, 'lift lasers discs'], ['A', 'Smoke Ring', 7], ['P', 'Dragon Roost', 4, 'button spiral']] },
  { id: 'gorilla', name: 'Gorilla Nebula', friends: 42, pieces: 16, vehicle: 'starship', critter: 'monkey', scale: 0.82, decor: 'gorilla',
    areas: [['P', 'Banana Moon', 0, 'hops walkway'], ['P', 'Drum Jungle', 3, 'pads mover'], ['A', 'Coconut Rocks', 5], ['P', 'Vine Valley', 2, 'vines arena'], ['P', 'Monkey Market', 5, 'discs tele'], ['A', 'Peel Belt', 7], ['P', 'Canopy Planet', 4, 'button hops'], ['A', 'Starfruit Ring', 6], ['P', 'Gorilla Summit', 3, 'spiral']] },
  { id: 'tentacle', name: 'Tentacle System', friends: 43, pieces: 16, vehicle: 'starship', critter: 'octopus', decor: 'tentacles',
    areas: [['P', 'Coral Cove', 0, 'hops tentacles'], ['P', 'Ink Reef', 4, 'lasers sinkers'], ['A', 'Shell Rocks', 6], ['P', 'Jellyfish Bay', 2, 'discs conveyor'], ['P', 'Kraken Garden', 5, 'tentacles tele'], ['A', 'Pearl Belt', 7], ['P', 'Bubble Deep', 9, 'zip arena'], ['A', 'Anemone Ring', 5], ['P', 'Tentacle Throne', 3, 'button spiral']] },
  { id: 'serpent', name: 'Serpent Starway', friends: 42, pieces: 16, vehicle: 'starship', critter: 'snake', decor: 'serpent',
    areas: [['P', 'Golden Gate', 0, 'hops serpent'], ['P', 'Starway One', 6, 'zip discs'], ['A', 'Scale Rocks', 3], ['P', 'Coil Planet', 2, 'spiralUp serpent'], ['A', 'Lantern Belt', 6], ['P', 'Starway Two', 9, 'zip lasers'], ['P', 'Floating Shrine', 3, 'floaty lift'], ['A', 'Fang Rocks', 6], ['A', 'Moon Steps', 4], ['P', 'Serpent Crown', 5, 'serpent button']] },
  { id: 'camo', name: 'Camo Cosmos', friends: 40, pieces: 16, vehicle: 'starship', critter: 'chameleon', decor: 'camo',
    areas: [['P', 'Hidden Hollow', 0, 'camo walkway'], ['P', 'Leafy Lookout', 3, 'hops camo'], ['A', 'Pebble Belt', 5], ['P', 'Shadow Swamp', 2, 'mover lasers'], ['P', 'Chameleon Rock', 4, 'camo tele'], ['A', 'Moss Rocks', 6], ['P', 'Mirror Marsh', 3, 'discs camo'], ['A', 'Twig Ring', 5], ['P', 'Camo Command', 4, 'button spiral']] },
  { id: 'feather', name: 'Feather Cluster', friends: 48, pieces: 19, vehicle: 'owl', critter: 'puffbird', decor: 'birds',
    areas: [['P', 'Cloud Nest', 0, 'hops updraft'], ['P', 'Windy Heights', 4, 'sinkers updraft'], ['A', 'Pebble Clouds', 9], ['P', 'Feather Falls', 12, 'zip pads'], ['P', 'Sky Garden', 5, 'floaty discs'], ['A', 'Gust Rocks', 7], ['P', 'Eagle Arch', 4, 'updraft lasers'], ['A', 'Down Drift', 12], ['P', 'Chime Tower', 8, 'spiral'], ['A', 'Last Breeze', 6], ['P', 'Owl Peak', 5, 'updraft button']] },
  { id: 'lost', name: 'Lost Galaxy', friends: 55, pieces: 22, vehicle: 'starship', critter: 'ghost', secret: true, decor: 'crystals',
    areas: [['P', 'Lost Gate', 0, 'hops discs'], ['P', 'Squishy Echo', 3, 'jelly sinkers', 'squishy'], ['P', 'Dragon Echo', 2, 'lasers mover', 'dragon'], ['P', 'Gorilla Echo', 5, 'vines pads', 'gorilla'], ['P', 'Tentacle Echo', 3, 'tentacles conveyor', 'tentacle'], ['P', 'Serpent Echo', 6, 'serpent zip', 'serpent'], ['P', 'Camo Echo', 4, 'camo tele', 'camo'], ['P', 'Feather Echo', 3, 'updraft floaty', 'feather'], ['P', 'Star Maze', 6, 'lift lasers'], ['P', 'Crystal Rings', 4, 'discs sinkers'], ['P', 'Lost Crown', 3, 'button spiral']] },
];

// ─── tuning shared by every galaxy (gaps are multiplied by the galaxy's scale) ──
const GX = {
  planetR: 8, asteroidR: 4.2, asteroid2R: 3.0, moonR: 3.2, hopGap: 1.7, deckGap: 2.0, hoverGap: 4.0, trailSpeed: 8.5,
  rimFriends: 4, chunkRadius: 90, lowGravity: 0.42,
};

// ─── challenge builders ────────────────────────────────────────────────────
// Each entry: {f: friend capacity, build(g, c) → final platform}. Pieces: one per challenge.
const GX_CHALLENGES = {
  // hop across three small rounds, then a deck
  hops: { f: 2, build(g, c) {
    const r = 1.7, gap = GX.hopGap * g.S; let p = c.p;
    g.takeoff(c, p);
    for (let k = 0; k < 3; k++) {
      const o = g.roundFrom(c, p, gap, r, c.y, { h: 1.4 });
      g.hop(c, g.pt(o.c, c.h, -0.5), { n: 4 });
      if (k === 0 || k === 2) g.friendMaybe(c, g.pt(o.c, c.h, 0.1, k === 0 ? 0.6 : -0.6));
      if (k === 1) g.pieceMaybe(c, o.c);
      g.takeoff(c, o.far); p = o.far;
    }
    const d = g.deckFrom(c, p, gap, 5, 5, c.y); g.hop(c, g.pt(d.near, c.h, 1.2), { n: 4 });
    return g.deckFill(c, d);
  } },
  // a long walkway with coins and a friend on each half
  walkway: { f: 2, build(g, c) {
    const d = g.deckFrom(c, c.p, 0, 3.4, 16, c.y, { h: 2 }); const at = (s, t) => g.pt(d.near, c.h, s, t);
    g.L.coinLine(at(2, 0, c.y + 0.6), at(14, 0, c.y + 0.6), 7);
    g.walkTo(at(4, 0)); g.friendMaybe(c, at(5.2, 0.9)); g.walkTo(at(7.5, 0)); g.pieceMaybe(c, at(8, 0)); g.walkTo(at(10, 0)); g.friendMaybe(c, at(11.2, -0.9));
    for (let k = 0; k < 3; k++) g.prop(at(3 + k * 5, k % 2 ? 1.3 : -1.3), 'small');
    return d;
  } },
  // a moving platform across a 10 m gap
  mover: { f: 1, build(g, c) {
    const from = g.pt(c.p, c.h, 1.55), to = g.pt(c.p, c.h, 11.55); const id = g.L.uid('mover');
    g.L.ent('mover', { id, from, to, w: 3, d: 3, h: 0.5, speed: CONFIG.platforms.move, pause: 2.4, look: c.look.platform });
    g.L.openBetween(from, to, 2.0); g.L.coinLine(g.pt(c.p, c.h, 3.5, 0, c.y + 0.7), g.pt(c.p, c.h, 9.5, 0, c.y + 0.7), 4);
    const d = g.deckFrom(c, g.pt(c.p, c.h, 13.05), 0.05, 5, 5, c.y);
    g.takeoff(c, c.p); g.L.step('gxsync', { id }); g.L.step('mover', { id, x: d.c[0], y: c.y, z: d.c[2], board: from, exit: to });
    return g.deckFill(c, d);
  } },
  // a lift up to a higher deck (+4)
  lift: { f: 1, build(g, c) {
    const H = 4.0; const from = g.pt(c.p, c.h, 1.55), to = g.pt(c.p, c.h, 1.55, 0, c.y + H); const id = g.L.uid('lift');
    g.L.ent('lift', { id, from, to, w: 3, d: 3, h: 0.6, speed: CONFIG.space.lift, pause: 2.4, look: c.look.platform });
    for (const s of [-1, 1]) g.propAt('gxpillar', g.pt(c.p, c.h, 1.55, s * 1.9), c.y - 0.5, { h: H + 1.2, color: c.look.accent });
    g.L.coinLine(g.pt(c.p, c.h, 2.6, 0, c.y + 1.2), g.pt(c.p, c.h, 2.6, 0, c.y + H - 0.4), 4);
    const d = g.deckFrom(c, g.pt(c.p, c.h, 3.1), 0.05, 5, 5, c.y + H, { h: H + 1.5 });
    g.takeoff(c, c.p); g.L.step('gxsync', { id }); g.L.step('lift', { id, x: d.c[0], y: c.y + H, z: d.c[2], board: from, exit: to });
    return g.deckFill(c, d);
  } },
  // three spinning discs
  discs: { f: 1, build(g, c) {
    const r = 1.9, gap = GX.hopGap * g.S; let p = c.p; g.takeoff(c, p);
    for (let k = 0; k < 3; k++) {
      const o = g.roundInfo(c, p, gap, r, c.y); const id = g.L.uid('disc');
      g.L.ent('disc', { id, x: o.c[0], y: c.y, z: o.c[2], r, h: 0.6, spin: CONFIG.platforms.discSpin * (k % 2 ? -1 : 1), look: c.look.platform === 'grass' || c.look.platform === 'wood' ? c.look.platform : 'metal' });
      g.anchor(o.c, c.key); g.hop(c, g.pt(o.c, c.h, -0.5), { n: 4, pad: 1.4 });
      if (k === 1) g.pieceMaybe(c, o.c);
      g.takeoff(c, o.far); p = o.far;
    }
    const d = g.deckFrom(c, p, gap, 5, 5, c.y); g.hop(c, g.pt(d.near, c.h, 1.2), { n: 4 });
    return g.deckFill(c, d);
  } },
  // three pads that sink while Leo stands on them
  sinkers: { f: 1, build(g, c) {
    const w = 3.5, gap = 1.1 * g.S; let p = c.p; g.takeoff(c, p);
    for (let k = 0; k < 3; k++) {
      const ctr = g.pt(p, c.h, gap + w / 2); const id = g.L.uid('sinker');
      g.L.ent('sinker', { id, x: ctr[0], y: c.y, z: ctr[2], r: w / 2, h: 0.6, depth: 1.2, sink: 1.1, rise: 1.5, sinker: c.look.sinker, color: c.look.accent });
      g.anchor(ctr, c.key); const far = g.pt(p, c.h, gap + w);
      g.hop(c, g.pt(ctr, c.h, -0.5), { n: 3, pad: 1.4 });
      if (k === 1) g.pieceMaybe(c, ctr, 0.5);
      g.takeoff(c, far); p = far;
    }
    const d = g.deckFrom(c, p, gap, 5, 5, c.y); g.hop(c, g.pt(d.near, c.h, 1.2), { n: 4 });
    return g.deckFill(c, d);
  } },
  // a jelly pad bounces Leo up to a deck 3 m higher
  jelly: { f: 1, build(g, c) {
    const H = 3.0; const e = g.deckFrom(c, c.p, 0, 4, 4, c.y); const pad = g.pt(e.near, c.h, 2.0); const id = g.L.uid('jelly');
    g.L.ent('bouncer', { id, x: pad[0], y: c.y, z: pad[2], bouncer: 'jelly', r: 1.3, top: 0.6, height: H + 1.0, color: c.look.accent });
    const d = g.deckFrom(c, g.pt(e.near, c.h, 5.0), 0, 5, 5, c.y + H, { h: H + 1.5 });
    g.L.coinArc(g.pt(pad, c.h, 0, 0, c.y + 1.5), g.pt(d.c, c.h, 0, 0, c.y + H + 0.6), 5, 2.6);
    g.L.openBetween(pad, d.c, 2.2);
    g.walkTo(g.pt(e.near, c.h, 0.8)); g.L.step('bounce', { id, x: d.c[0], y: c.y + H, z: d.c[2] });
    return g.deckFill(c, d);
  } },
  // two themed bounce pads across gaps at the same height
  pads: { f: 1, build(g, c) {
    const kind = c.look.pad; const e = g.deckFrom(c, c.p, 0, 4, 4, c.y); const pad1 = g.pt(e.near, c.h, 2.0);
    const d2 = g.deckFrom(c, g.pt(e.near, c.h, 6.0), 0, 5, 5, c.y); const pad2 = g.pt(d2.near, c.h, 3.3);
    const d3 = g.deckFrom(c, g.pt(d2.near, c.h, 6.5), 0, 5, 5, c.y);
    const id1 = g.L.uid('pad'), id2 = g.L.uid('pad');
    for (const [id, pad] of [[id1, pad1], [id2, pad2]]) g.L.ent('bouncer', { id, x: pad[0], y: c.y, z: pad[2], bouncer: kind, r: 1.2, top: 0.8, height: 2.0, color: c.look.accent });
    const land1 = g.pt(d2.near, c.h, 1.5), land2 = g.pt(d3.near, c.h, 2.0);
    g.L.coinArc(g.pt(pad1, c.h, 0, 0, c.y + 1.6), g.pt(land1, c.h, 0, 0, c.y + 0.6), 5, 2.4); g.L.coinArc(g.pt(pad2, c.h, 0, 0, c.y + 1.6), g.pt(land2, c.h, 0, 0, c.y + 0.6), 5, 2.4);
    g.L.openBetween(pad1, land1, 2.4); g.L.openBetween(pad2, land2, 2.4);
    g.walkTo(g.pt(e.near, c.h, 0.8)); g.L.step('bounce', { id: id1, x: land1[0], y: c.y, z: land1[2] });
    g.pieceMaybe(c, g.pt(d2.near, c.h, 1.5, 1.4)); g.walkTo(land1);
    g.L.step('bounce', { id: id2, x: land2[0], y: c.y, z: land2[2] });
    return g.deckFill(c, d3);
  } },
  // a walled corridor with two hazard gates in the theme's style
  lasers: { f: 1, build(g, c) {
    const d = g.deckFrom(c, c.p, 0, 5, 14, c.y, { h: 2 }); const at = (s, t, y) => g.pt(d.near, c.h, s, t, y);
    for (const s of [-1, 1]) g.wallAt(at(7, s * 2.75), c.h, 0.5, 1.0, 14, c.look);
    const ids = [];
    for (const [k, s] of [[0, 4.5], [1, 9.5]]) { const id = g.L.uid('gate'); ids.push(id); const o = at(s, 0); g.L.ent('laser', { id, x: o[0], y: c.y, z: o[2], w: 5, yaw: c.h, phase: k * 1.6, style: c.look.laser }); }
    g.L.coin(...at(2.5, 0, c.y + 0.6)); g.L.coin(...at(12, 0, c.y + 0.6));
    g.walkTo(at(1.2, 0)); g.L.step('laser', { id: ids[0], x: at(6.5, 0)[0], y: c.y, z: at(6.5, 0)[2] });
    g.pieceMaybe(c, at(7.0, 0)); g.L.step('laser', { id: ids[1], x: at(11.5, 0)[0], y: c.y, z: at(11.5, 0)[2] });
    g.friendMaybe(c, at(12.6, 1.0)); g.walkTo(at(13.0, 0));
    return d;
  } },
  // belts: forward, then one running against Leo
  conveyor: { f: 1, build(g, c) {
    const a = g.deckFrom(c, c.p, 0, 4, 3, c.y); const belt1 = g.beltFrom(c, a.far, 4, 6, false); const b = g.deckFrom(c, belt1.far, 0, 4, 3, c.y);
    const belt2 = g.beltFrom(c, b.far, 4, 5, true); const d = g.deckFrom(c, belt2.far, 0, 5, 5, c.y);
    g.walkTo(g.pt(a.near, c.h, 1.5)); g.L.step('conveyor', { x: b.c[0], y: c.y, z: b.c[2] }); g.pieceMaybe(c, b.c);
    g.L.step('conveyor', { x: d.c[0], y: c.y, z: d.c[2] });
    return g.deckFill(c, d);
  } },
  // a vine swing across a gap
  vines: { f: 1, build(g, c) {
    const e = g.deckFrom(c, c.p, 0, 4.5, 4, c.y); const anchor = g.pt(e.near, c.h, 6.6, 0, c.y + 6.6); const id = g.L.uid('vine');
    g.L.ent('vine', { id, x: anchor[0], y: anchor[1], z: anchor[2], len: 5, amp: 0.75, period: 2.6, dir: c.h, look: c.look.vine || 'default' });
    g.L.prop('gxarm', anchor[0], c.y, anchor[2], { h: 6.6, yaw: c.h, color: c.look.accent });
    const d = g.deckFrom(c, g.pt(e.near, c.h, 10.0), 0, 5, 7, c.y);
    const mid = g.pt(e.near, c.h, 8.6, 0); g.L.L.openZones.push({ x: mid[0], z: mid[2], hw: 3.5, hd: 2.6, yaw: c.h });
    g.L.coinArc(g.pt(e.near, c.h, 4.5, 0, c.y + 1.4), g.pt(e.near, c.h, 9.5, 0, c.y + 1.4), 5, 1.6);
    g.walkTo(g.pt(e.near, c.h, 2.6)); g.L.step('vine', { id, x: d.c[0], y: c.y, z: d.c[2] });
    return g.deckFill(c, d);
  } },
  // a button builds a light bridge across an 8 m gap
  button: { f: 1, build(g, c) {
    const a = g.deckFrom(c, c.p, 0, 5, 5, c.y); const btn = g.pt(a.near, c.h, 2.5, -1.2); const id = g.L.uid('button'), bid = g.L.uid('bridge');
    g.L.ent('button', { id, x: btn[0], y: c.y, z: btn[2], target: bid, look: 'galaxy', color: c.look.accent });
    g.L.ent('bridge', { id: bid, bridge: 'light', from: g.pt(a.far, c.h, -0.1), to: g.pt(a.far, c.h, 8.1), w: 2.6 });
    const d = g.deckFrom(c, g.pt(a.far, c.h, 8.0), 0, 5, 5, c.y);
    g.L.coinLine(g.pt(a.far, c.h, 1.5, 0, c.y + 0.6), g.pt(a.far, c.h, 6.5, 0, c.y + 0.6), 4);
    g.L.step('button', { id, x: btn[0], y: c.y, z: btn[2] }); g.walkTo(g.pt(a.far, c.h, -1.0)); g.walkTo(g.pt(d.near, c.h, 1.5));
    return g.deckFill(c, d);
  } },
  // a secret teleporter to a little moon on the left and back
  tele: { f: 1, build(g, c) {
    const a = g.deckFrom(c, c.p, 0, 6, 6, c.y); const pad = g.pt(a.near, c.h, 3, 1.7); const back = g.pt(a.near, c.h, 3, -1.4);
    const mc = g.pt(a.near, c.h, 3, -15, c.y + 2); g.L.round(mc[0], mc[1], mc[2], 3.4, { h: 2.2, kind: 'gxplanet', look: { glow: c.look.glow } }); g.anchor(mc, c.key); g.areaPt(mc);
    const ret = g.pt(mc, c.h, -2.2, 0); const t1 = g.L.uid('tele'), t2 = g.L.uid('tele');
    g.L.ent('tele', { id: t1, x: pad[0], y: c.y, z: pad[2], to: mc, facing: c.h, look: 'galaxy', color: c.look.glow });
    g.L.ent('tele', { id: t2, x: ret[0], y: mc[1], z: ret[2], to: back, facing: c.h, look: 'galaxy', color: c.look.glow });
    g.L.coinRing(mc[0], mc[1] + 0.6, mc[2], 2.4, 6);
    g.walkTo(g.pt(a.near, c.h, 2.2, 0));
    g.L.detour(() => {
      g.L.step('tele', { id: t1, x: mc[0], y: mc[1], z: mc[2] });
      g.friendMaybe(c, g.pt(mc, c.h, 1.6, 0.6)); g.pieceMaybe(c, g.pt(mc, c.h, 0.2, 1.8));
      g.L.step('tele', { id: t2, x: back[0], y: c.y, z: back[2] });
    });
    g.walkTo(g.pt(a.near, c.h, 5.0, 0));
    return a;
  } },
  // a spiral tower (helix ramp around a pillar) with a star slide back down
  spiral: { f: 2, build(g, c) { return g.helix(c, true); } },
  // the same climb, continuing from the top
  spiralUp: { f: 2, build(g, c) { return g.helix(c, false); } },
  // a low-gravity hall: float up onto two blocks, drop back down
  floaty: { f: 1, build(g, c) {
    const d = g.deckFrom(c, c.p, 0, 10, 18, c.y, { h: 2 }); const at = (s, t, y) => g.pt(d.near, c.h, s, t, y);
    const A = at(5, 0), B = at(10.5, 0);
    g.L.deck(A[0], c.y + 2.2, A[2], 4, 4, { h: 2.2, yaw: c.h, look: { underside: false } }); g.L.deck(B[0], c.y + 4.2, B[2], 4, 4, { h: 4.2, yaw: c.h, look: { underside: false } });
    for (const s of [-1, 1]) { g.wallAt(at(9, s * 5.2), c.h, 0.5, 3.0, 18, c.look, true); g.wallAt(at(18, s * 3.5), c.h, 3.0, 3.0, 0.5, c.look, true); g.wallAt(at(0.1, s * 3.5), c.h, 3.0, 3.0, 0.5, c.look, true); }
    const ctr = at(9, 0); (g.L.L.gravityZones = g.L.L.gravityZones || []).push({ x: ctr[0], z: ctr[2], hw: 9.3, hd: 5.4, yaw: c.h, scale: GX.lowGravity, maxFall: 10 });
    g.L.L.openZones.push({ x: ctr[0], z: ctr[2], hw: 8.9, hd: 5.0, yaw: c.h });
    g.L.coinArc(at(2, 0, c.y + 0.6), at(5, 0, c.y + 2.8), 4, 1.8); g.L.coinArc(at(6.5, 0, c.y + 2.8), at(10, 0, c.y + 4.8), 4, 1.8); g.L.coinRing(ctr[0], c.y + 0.6, ctr[2], 3.6, 6);
    for (let k = 0; k < 6; k++) g.propAt('gxfloater', at(3 + k * 2.6, (k % 2 ? 3.4 : -3.4)), c.y + 2 + (k % 3), { color: c.look.glow });
    g.walkTo(at(1.5, 0)); g.L.step('floaty', { x: A[0], y: c.y + 2.2, z: A[2] }); g.walkTo(at(6.2, 0, c.y + 2.2));
    g.L.step('floaty', { x: B[0], y: c.y + 4.2, z: B[2] }); g.friendMaybe(c, at(10.5, 0.9, c.y + 4.2));
    g.L.drop(...at(14.5, 0)); g.pieceMaybe(c, at(15.5, 0)); g.walkTo(at(17.0, 0));
    return d;
  } },
  // a critter camp with low walls; the friend waits on a pedestal
  arena: { f: 2, build(g, c) {
    const d = g.deckFrom(c, c.p, 0, 12, 12, c.y, { h: 2 }); const at = (s, t, y) => g.pt(d.near, c.h, s, t, y);
    for (const s of [-1, 1]) { g.wallAt(at(6, s * 6.2), c.h, 0.5, 1.0, 12, c.look); g.wallAt(at(0.1, s * 4), c.h, 4.0, 1.0, 0.5, c.look); g.wallAt(at(12, s * 4), c.h, 4.0, 1.0, 0.5, c.look); }
    const ped = at(6, 0); const pedTop = at(6, 0, c.y + 1.0); g.L.round(ped[0], c.y + 1.0, ped[2], 1.3, { h: 1.0, look: { underside: false } });
    const n = 4 + g.r.int(3);
    for (let k = 0; k < n; k++) { const a = (k / n) * M.TAU + g.r.range(-0.3, 0.3), rad = g.r.range(2.8, 4.6); const o = at(6 + Math.cos(a) * rad, Math.sin(a) * rad); g.L.critter(g.critterKind(c), o[0], c.y, o[2], { patrol: 1.4, flying: g.critterKind(c) === 'ghost' }); }
    g.L.coinRing(ped[0], c.y + 0.6, ped[2], 2.4, 8);
    g.walkTo(at(1.5, 0)); g.pieceMaybe(c, at(3, 3));
    g.walkTo(at(4.2, 0)); g.hop(c, g.pt(pedTop, c.h, -0.2), { coins: false, pad: 1.2 }); g.friendMaybe(c, g.pt(pedTop, c.h, 0.3));
    g.L.openBetween(pedTop, at(8.5, 0), 1.2); g.L.drop(...at(8.5, 0)); g.friendMaybe(c, at(10, -3.6), 'bush'); g.walkTo(at(11.2, 0));
    return d;
  } },
  // a hidden path: three camo decks that only show up close
  camo: { f: 1, build(g, c) {
    const gap = GX.deckGap * g.S; let p = c.p; g.takeoff(c, p);
    for (let k = 0; k < 3; k++) {
      const ctr = g.pt(p, c.h, gap + 1.5); const id = g.L.uid('camo');
      g.L.ent('camo', { id, x: ctr[0], y: c.y, z: ctr[2], w: 3, d: 3, h: 0.6, yaw: c.h, color: c.look.deck.topColor, glow: c.look.glow });
      g.anchor(ctr, c.key); const far = g.pt(p, c.h, gap + 3);
      g.hop(c, g.pt(ctr, c.h, -0.4), { n: 3, pad: 1.4 });
      if (k === 1) g.pieceMaybe(c, ctr);
      g.takeoff(c, far); p = far;
    }
    const d = g.deckFrom(c, p, gap, 5, 5, c.y); g.hop(c, g.pt(d.near, c.h, 1.2), { n: 4 });
    return g.deckFill(c, d);
  } },
  // an updraft lifts Leo onto a ledge 5 m up
  updraft: { f: 1, build(g, c) {
    const H = 5.0; const e = g.deckFrom(c, c.p, 0, 4, 4, c.y); const col = g.pt(e.near, c.h, 2.5); const id = g.L.uid('updraft');
    g.L.ent('gxupdraft', { id, x: col[0], y: c.y, z: col[2], r: 1.4, h: H + 2.2, rise: 6.5, color: c.look.glow, look: 'galaxy' });
    const d = g.deckFrom(c, g.pt(e.near, c.h, 5.5), 0, 5, 5, c.y + H, { h: H + 1.5 });
    g.L.coinLine(g.pt(col, c.h, 0, 0, c.y + 1.5), g.pt(col, c.h, 0, 0, c.y + H), 4); g.L.openBetween(col, d.c, 2.2);
    g.walkTo(g.pt(e.near, c.h, 1.0)); g.L.step('updraft', { id, x: d.c[0], y: c.y + H, z: d.c[2] });
    return g.deckFill(c, d);
  } },
  // ride a giant serpent's head across a 14 m gap
  serpent: { f: 1, build(g, c) {
    const e = g.deckFrom(c, c.p, 0, 4, 4, c.y); const from = g.pt(e.far, c.h, 1.4), to = g.pt(e.far, c.h, 15.4); const id = g.L.uid('serpent');
    g.L.ent('serpent', { id, from, to, speed: 3.0, pause: 3.0, w: 2.6, d: 2.6, h: 0.6, segs: 14, color: c.look.accent, glow: c.look.glow });
    g.L.openBetween(from, to, 2.4); g.L.coinLine(g.pt(e.far, c.h, 4, 0, c.y + 0.9), g.pt(e.far, c.h, 13, 0, c.y + 0.9), 5);
    const d = g.deckFrom(c, g.pt(to, c.h, 1.35), 0.05, 5, 5, c.y);
    g.walkTo(g.pt(e.far, c.h, -1.0)); g.L.step('serpent', { id, x: d.c[0], y: c.y, z: d.c[2], board: from, exit: to });
    return g.deckFill(c, d);
  } },
  // a purple tentacle lifts Leo across a gap and 2 m up
  tentacles: { f: 1, build(g, c) {
    const H = 2.0; const e = g.deckFrom(c, c.p, 0, 4, 4, c.y); const from = g.pt(e.far, c.h, 1.45), to = g.pt(e.far, c.h, 10.45, 0, c.y + H); const id = g.L.uid('tentacle');
    g.L.ent('tentacle', { id, from, to, speed: 2.4, pause: 3.0, w: 2.8, d: 2.8, h: 0.6, base: g.pt(e.far, c.h, 6, 3.5, c.y - 9), color: 0x9d5cff });
    g.L.openBetween(from, to, 2.4); g.L.coinLine(g.pt(from, c.h, 1.5, 0, c.y + 1.0), g.pt(to, c.h, -1.5, 0, c.y + H + 1.0), 4);
    const d = g.deckFrom(c, g.pt(to, c.h, 1.4), 0.05, 5, 5, c.y + H, { h: H + 1.5 });
    g.walkTo(g.pt(e.far, c.h, -1.0)); g.L.step('tentacle', { id, x: d.c[0], y: c.y + H, z: d.c[2], board: from, exit: to });
    return g.deckFill(c, d);
  } },
  // a long glowing starway slide swooping down to a deck
  zip: { f: 1, build(g, c) {
    const e = g.deckFrom(c, c.p, 0, 4, 4, c.y); const s0 = g.pt(e.near, c.h, 2.6); const yEnd = c.y - 3.4;
    const pts = [s0, g.pt(s0, c.h, 4, 0.8, c.y - 0.2), g.pt(s0, c.h, 8, 2.6, c.y - 1.4), g.pt(s0, c.h, 13, -2.4, c.y - 2.6), g.pt(s0, c.h, 18, -0.8, c.y - 3.0), g.pt(s0, c.h, 22, 0, yEnd + 1.0)];
    const d = g.deckFrom(c, g.pt(s0, c.h, 20.5), 0, 5, 7, yEnd, { h: 2 }); const id = g.L.uid('zip');
    g.L.ent('slide', { id, slide: 'slide', x: s0[0], y: s0[1], z: s0[2], pts, speed: 9, topOnly: true, solid: false, look: 'star', color: c.look.star, w: 1.6, landing: d.c });
    g.coinsAlong(pts, 7); g.L.openBetween(s0, d.c, 3);
    g.walkTo(g.pt(e.near, c.h, 1.4)); g.L.step('slide', { id, x: d.c[0], y: yEnd, z: d.c[2] });
    return g.deckFill(c, d);
  } },
};

// ─── the generator ────────────────────────────────────────────────────────
class GalaxyGen {
  constructor(world, G) {
    this.G = G; this.world = world; this.pal = GX_PAL[G.id]; this.S = G.scale || 1;
    this.L = new LevelBuilder(world, { theme: GALAXY_THEMES[G.id] }); this.r = rng.fork('galaxy:' + G.id);
    this.fid = 0; this.cpid = 0; this.anchors = []; this.areas = []; this.decor = []; this.curArea = null;
    this.counts = { friends: 0, pieces: 0, portals: 0, buried: 0, challenges: 0 };
  }
  // ── frame maths ──
  pt(o, h, s, t = 0, y) { return [o[0] + Math.sin(h) * s - Math.cos(h) * t, y === undefined ? o[1] : y, o[2] + Math.cos(h) * s + Math.sin(h) * t]; }
  xz(p) { return [p[0], p[2]]; }
  anchor(p, key) { this.anchors.push({ x: p[0], z: p[2], key }); }
  areaPt(p) { if (this.curArea) this.curArea.pts.push([p[0], p[2]]); }
  look(area) { return GX_PAL[area.skin || this.G.id]; }
  critterKind(c) { return c.skin ? ({ squishy: 'slime', dragon: 'whelp', gorilla: 'monkey', tentacle: 'octopus', serpent: 'snake', camo: 'chameleon', feather: 'puffbird' })[c.skin] || this.G.critter : this.G.critter; }

  // ── terrain helpers (all register an anchor for areaAt and a point for the area's section) ──
  deckFrom(c, p, gap, w, d, y, o = {}) {
    const ctr = this.pt(p, c.h, gap + d / 2, 0, y); const near = this.pt(p, c.h, gap, 0, y), far = this.pt(p, c.h, gap + d, 0, y);
    this.L.deck(ctr[0], y, ctr[2], w, d, Object.assign({ yaw: c.h, h: 1.6, look: c.look.deck }, o));
    this.anchor(ctr, c.key); this.areaPt(near); this.areaPt(far); return { c: ctr, near, far, y, w, d };
  }
  roundInfo(c, p, gap, r, y) { const ctr = this.pt(p, c.h, gap + r, 0, y); return { c: ctr, near: this.pt(p, c.h, gap, 0, y), far: this.pt(p, c.h, gap + 2 * r, 0, y), y, r }; }
  roundFrom(c, p, gap, r, y, o = {}) { const o2 = this.roundInfo(c, p, gap, r, y); this.L.round(o2.c[0], y, o2.c[2], r, Object.assign({ h: 1.4, look: c.look.deck }, o)); this.anchor(o2.c, c.key); this.areaPt(o2.c); return o2; }
  beltFrom(c, p, w, d, reverse) {
    const ctr = this.pt(p, c.h, d / 2); const id = this.L.uid('belt');
    this.L.ent('conveyor', { id, x: ctr[0], y: c.y, z: ctr[2], w, d, h: 0.5, yaw: c.h, reverse, speed: reverse ? 1.8 : CONFIG.space.conveyor, look: 'galaxy', color: c.look.accent });
    this.L.coinLine(this.pt(p, c.h, 1, reverse ? 1.2 : 0, c.y + 0.6), this.pt(p, c.h, d - 1, reverse ? 1.2 : 0, c.y + 0.6), 3);
    this.anchor(ctr, c.key); return { c: ctr, near: p, far: this.pt(p, c.h, d), y: c.y };
  }
  wallAt(p, h, w, hgt, d, look, glass = false) { const c = this.L.wall(p[0], p[1], p[2], w, hgt, d, { yaw: h, kind: 'gxwall', look: { color: look.deck.sideColor, glow: look.glow, glass } }); c.camIgnore = true; return c; }
  propAt(kind, p, y, o = {}) { return this.L.prop(kind, p[0], y === undefined ? p[1] : y, p[2], o); }
  prop(p, size) { const kinds = GX_PROPS[this.curArea ? (this.curArea.skin || this.G.id) : this.G.id] || GX_PROPS.lost; const kind = this.r.pick(size === 'small' ? kinds.small : kinds.big); this.L.prop(kind, p[0], p[1], p[2], { yaw: this.r.range(0, M.TAU), scale: this.r.range(0.8, 1.25), color: this.pal.accent, glow: this.pal.glow }); }
  coinsAlong(pts, n) { try { const cv = curveFrom(pts); for (let i = 1; i < n; i++) { const q = cv.getPointAt(i / n); this.L.coin(q.x, q.y + 0.7, q.z); } } catch (e) { /* no curve helper: skip the coins */ } }

  // ── route helpers ──
  walkTo(p) { return this.L.walk(p[0], p[2], p[1]); }
  takeoff(c, edge) { return this.walkTo(this.pt(edge, c.h, -1.0)); }
  hop(c, target, o = {}) { return this.L.hopTo(target[0], target[1], target[2], Object.assign({ n: 4, pad: 1.4 }, o)); }

  // ── rewards: friends (open, in a crystal bush, on a crate stack, buried) and puzzle pieces ──
  friendAt(c, p, kind = 'open') {
    const L = this.L; const id = 'f' + (++this.fid); let f;
    if (kind === 'bush') { L.bush(p[0], p[1], p[2], { friend: id, crystal: true, color: c.look.bush }); f = L.friend(id, p[0], p[1], p[2]); f.hidden = true; L.step('spin', { x: p[0], y: p[1], z: p[2] }); }
    else if (kind === 'crate') { const out = L.crateStack(p[0], p[1], p[2], 2, { friend: id }); f = out[out.length - 1]; L.step('spin', { x: p[0], y: p[1], z: p[2] }); }
    else if (kind === 'buried') { L.buried(id, p[0], p[1], p[2], c.h); f = L.L.entities.find(e => e.id === id); L.step('cable', { id: 'wire_' + id, x: p[0], y: p[1], z: p[2] }); this.counts.buried++; }
    else { f = L.friend(id, p[0], p[1], p[2]); }
    f.area = c.key; this.counts.friends++;
    L.step('friend', { id, x: p[0], y: p[1], z: p[2] }); return f;
  }
  friendMaybe(c, p, kind = 'open') { if (c.nF > 0) { c.nF--; return this.friendAt(c, p, kind); } return null; }
  pieceAt(c, p, lift = 1.0) { const e = this.L.piece(p[0], p[1] + lift, p[2], { color: c.look.glow, area: c.key }); this.counts.pieces++; this.L.step('piece', { id: e.id, x: p[0], y: p[1], z: p[2] }); return e; }
  pieceMaybe(c, p, lift) { if (c.nP > 0) { c.nP--; return this.pieceAt(c, p, lift); } return null; }
  // leftover rewards of a challenge land on its final deck; the route walks on to the far edge
  deckFill(c, d) {
    let k = 0; while (c.nF > 0) { this.friendMaybe(c, this.pt(d.c, c.h, 0.4 - k * 0.8, (k % 2 ? -1 : 1) * Math.min(1.4, d.w / 2 - 1))); k++; }
    while (c.nP > 0) this.pieceMaybe(c, this.pt(d.c, c.h, 0.6, 0));
    this.walkTo(this.pt(d.far, c.h, -1.2)); return d;
  }

  // ── a helix ramp around a pillar (180°, +5.6); slide=true adds a star slide back down ──
  helix(c, slide) {
    const L = this.L, Rh = 5.5, N = 8, rise = 0.7, w = 3.1, sg = this.r.sign(); const y = c.y, top = y + N * rise;
    const S = this.pt(c.p, c.h, 0.2); const C = this.pt(S, c.h, Rh); const th0 = c.h + Math.PI; const step = Math.PI / N;
    L.round(C[0], top, C[2], 4.1, { h: top - y + 2.0, kind: 'gxtower', look: Object.assign({ glow: c.look.glow }, c.look.deck) }); this.anchor(C, c.key); this.areaPt(C);
    const centers = [];
    for (let i = 0; i < N; i++) {
      const a = th0 + sg * i * step, b = th0 + sg * (i + 1) * step, m = (a + b) / 2; const ctr = this.pt(C, m, Rh - 0.25, 0, y); // shifted inward: the straight chords then tuck under the pillar's edge
      L.ramp(ctr[0], ctr[2], w, 2 * Rh * Math.sin(step / 2) + 0.5, y + i * rise, y + (i + 1) * rise, { yaw: m + sg * Math.PI / 2, h: 0.6, look: c.look.deck });
      const wp = this.pt(C, m, Rh, 0, y); centers.push([wp[0], y + (i + 0.5) * rise, wp[2]]); this.areaPt(ctr);
      if (i % 3 === 1) L.coin(wp[0], y + (i + 0.5) * rise + 0.6, wp[2]);
    }
    L.cam({ x: C[0], z: C[2], rIn: 2.0, rOut: Rh + 2.4, orbit: true, dist: 9.5, pitch: 30 });
    // route: up the ramp, onto the top for the friends, back to the ramp's end
    this.walkTo(this.pt(S, c.h, -0.6)); for (let i = 0; i < N; i++) { this.walkTo(centers[i]); if (i === 3) this.pieceMaybe(c, centers[i]); }
    const thEnd = th0 + sg * Math.PI; const E = this.pt(C, thEnd, Rh, 0, top); // the ramp ends at the front
    const onTop = this.pt(C, thEnd, 2.6, 0, top); this.walkTo(onTop);
    this.friendMaybe(c, this.pt(C, thEnd + sg * 1.3, 2.3, 0, top), 'crate'); this.friendMaybe(c, this.pt(C, thEnd - sg * 1.3, 2.3, 0, top));
    L.coinRing(C[0], top + 0.6, C[2], 3.0, 6);
    this.walkTo(onTop); this.walkTo(E);
    // a small launch deck at the ramp's end; the slide (or the next part) starts there
    const launch = this.deckFrom(c, this.pt(E, c.h, 0.3), 0, 3.6, 3.6, top, { h: 1.2 });
    if (!slide) { this.walkTo(this.pt(launch.far, c.h, -1.2)); return launch; }
    const s0 = this.pt(launch.near, c.h, 2.4, 0, top); const yEnd = y;
    const pts = [s0, this.pt(s0, c.h, 2.5, 0.4, top - 0.2), this.pt(s0, c.h, 6, 1.6, top - 2.4), this.pt(s0, c.h, 9.5, -0.6, yEnd + 2.4), this.pt(s0, c.h, 11.5, 0, yEnd + 1.0)];
    const d = this.deckFrom(c, this.pt(s0, c.h, 10), 0, 5, 7, yEnd, { h: 2 }); const id = L.uid('spiralslide');
    L.ent('slide', { id, slide: 'slide', x: s0[0], y: s0[1], z: s0[2], pts, speed: 8, topOnly: true, solid: false, look: 'star', color: c.look.star, w: 1.6, landing: d.c });
    this.coinsAlong(pts, 5); L.openBetween(s0, d.c, 3);
    this.walkTo(this.pt(launch.near, c.h, 1.2)); L.step('slide', { id, x: d.c[0], y: yEnd, z: d.c[2] });
    return this.deckFill(c, d);
  }

  // ── planning: share friends and pieces out over rims, challenges and asteroids ──
  plan() {
    const G = this.G, areas = G.areas; this.slots = [];
    const planets = areas.map((a, i) => (a[0] === 'P' ? i : -1)).filter(i => i >= 0);
    this.buriedAt = planets.length > 1 ? planets[1] : planets[0];
    this.portalAt = G.secret ? -1 : (planets.length > 2 ? this.r.pick(planets.slice(1, -1)) : planets[0]);
    for (let i = 0; i < areas.length; i++) {
      const A = areas[i];
      if (A[0] === 'P') { this.slots.push({ area: i, kind: 'rim', capF: GX.rimFriends + (i === this.buriedAt ? 1 : 0), capP: 1 }); for (const ch of A[3].split(' ')) { if (!GX_CHALLENGES[ch]) throw new Error('unknown challenge ' + ch); this.slots.push({ area: i, kind: ch, capF: GX_CHALLENGES[ch].f, capP: 1 }); } }
      else this.slots.push({ area: i, kind: 'asteroid', capF: 2, capP: 1 });
    }
    this.allocate('F', G.friends); this.allocate('P', G.pieces);
  }
  allocate(k, total) {
    const slots = this.slots; const cap = slots.reduce((a, s) => a + s['cap' + k], 0);
    if (total > cap) throw new Error(`${this.G.id}: recipe wants ${total} ${k} but the layout holds ${cap}`);
    let used = 0; const rem = [];
    for (let i = 0; i < slots.length; i++) { const s = slots[i]; const exact = (s['cap' + k] * total) / cap; s['n' + k] = Math.floor(exact); used += s['n' + k]; rem.push({ i, f: exact - s['n' + k] }); }
    rem.sort((a, b) => (b.f - a.f) || (a.i - b.i));
    for (let j = 0; used < total; j = (j + 1) % rem.length) { const s = slots[rem[j].i]; if (s['n' + k] < s['cap' + k]) { s['n' + k]++; used++; } }
  }

  // ── the build ──
  build() {
    const G = this.G, L = this.L, r = this.r; this.plan();
    let slot = 0; let h = Math.PI; let C = [0, G.areas[0][2], 0]; let exitP = null, exitH = h;
    for (let i = 0; i < G.areas.length; i++) {
      const A = G.areas[i]; const isP = A[0] === 'P'; const R = (isP ? GX.planetR : GX.asteroidR) * (this.S < 1 ? 0.92 : 1);
      const key = (isP ? 'p' : 'a') + i; const area = { key, i, name: A[1], top: A[2], skin: A[4] || null, pts: [], C: null, R };
      this.curArea = area; this.areas.push(area);
      if (i > 0) { // the star trail from the previous exit lands on this area's back rim
        const hIn = exitH + r.range(-0.3, 0.3); const drift = M.wrapAngle(hIn - Math.PI); const hh = Math.PI + M.clamp(drift, -0.7, 0.7);
        const dy = A[2] - exitP[1]; const T = 15 + Math.min(10, Math.abs(dy) * 0.8) + r.range(0, 5);
        C = this.pt(exitP, hh, T + R, 0, A[2]); area.hIn = hh; area.C = C;
        this.trail(exitP, exitH, area);
      } else { area.hIn = h; area.C = C; }
      const hOut = (i === G.areas.length - 1) ? area.hIn : Math.PI + M.clamp(M.wrapAngle(area.hIn + r.range(-0.35, 0.35) - Math.PI), -0.8, 0.8);
      area.hOut = hOut;
      const slotsHere = []; while (slot < this.slots.length && this.slots[slot].area === i) slotsHere.push(this.slots[slot++]);
      const look = this.look(area);
      let end;
      if (isP) end = this.planet(area, slotsHere, look, i === 0); else end = this.asteroid(area, slotsHere, look);
      exitP = end.far; exitH = hOut;
    }
    this.finish(exitP, exitH);
    return this.finalize();
  }

  // a planet: arrival + checkpoint, rim friends (left arc), decoration and critters (right side),
  // the portal moon (hover gap on the right), the planet piece, then its challenges in a chain
  planet(area, slots, look, first) {
    const L = this.L, r = this.r, G = this.G; const { C, R, top, hIn, hOut, key } = area; const rim = slots[0];
    const dir = (a, d, y = top) => this.pt(C, a, d, 0, y); const back = hIn + Math.PI;
    L.round(C[0], top, C[2], R, { h: 3.0, kind: 'gxplanet', look: Object.assign({ glow: look.glow, accent: look.accent }, look.deck) });
    this.anchor(C, key); this.areaPt(dir(back, R)); this.areaPt(dir(hOut, R)); this.areaPt(dir(hIn + Math.PI / 2, R)); this.areaPt(dir(hIn - Math.PI / 2, R));
    L.cam({ x: C[0], z: C[2], r: R + 1.5, dist: 10.5, pitch: 33, fade: 2.5 });
    const c = { p: null, h: hOut, y: top, nF: rim.nF, nP: rim.nP, key, look, skin: area.skin };
    if (first) { const pod = dir(back, 3.0); L.pod(pod[0], top, pod[2], hIn); L.at(pod[0], top, pod[2]); L.coinLine(dir(back, 1.0, top + 0.6), dir(hIn, 3.0, top + 0.6), 4); }
    else { const cp = dir(back, R - 3.8); const id = 'cp' + (++this.cpid); L.checkpoint(id, cp[0], top, cp[2], hIn); L.step('checkpoint', { id, x: cp[0], y: top, z: cp[2] }); }
    // rim friends around the left arc, coins between them
    const kinds = ['open', 'bush', 'crate', 'open', 'bush']; const nF = c.nF; const buried = area.i === this.buriedAt;
    const nRim = Math.max(0, nF - (buried ? 1 : 0)); let placed = 0;
    for (let k = 0; k < nRim; k++) {
      const t = 0.12 + ((k + 0.5) / nRim) * 0.76; const a = back - t * Math.PI; const p = dir(a, R - 2.0);
      L.coin(...dir(a + 0.18, R - 2.0, top + 0.6)); this.friendMaybe(c, p, kinds[k % kinds.length]); placed++;
    }
    if (buried && c.nF > 0) { const p = dir(back - 0.5 * Math.PI, 2.2); this.friendMaybe(c, p, 'buried'); }
    // the right-back quadrant: decoration, a critter kept away from the path, a toy hazard jet
    for (let k = 0; k < 4; k++) this.prop(dir(back + (0.25 + k * 0.17) * Math.PI, R * (0.55 + 0.1 * (k % 2))), k < 2 ? 'big' : 'small');
    const crit = dir(back + 0.25 * Math.PI, R * 0.45); L.critter(this.critterKind(c), crit[0], top, crit[2], { patrol: 0.6, flying: this.critterKind(c) === 'ghost' });
    const ja = back + 0.32 * Math.PI;
    if (G.critter === 'slime' || G.critter === 'puffbird') { const j = dir(ja, R * 0.62); L.ent('jet', { x: j[0], y: top, z: j[2], jet: 'wind', dir: [0, 1, 0], len: 3.5, r: 0.8, on: 1.4, off: 1.8, push: true, force: 9, look: G.critter === 'slime' ? 'bubbles' : 'gust' }); }
    if (G.critter === 'whelp') { const j = dir(ja, R - 1.0); L.ent('jet', { x: j[0], y: top, z: j[2], jet: 'fire', dir: [-Math.sin(ja), 0.15, -Math.cos(ja)], len: 3, r: 0.6, on: 1.2, off: 2.0, look: 'dragon', yaw: ja, base: false }); }
    if (G.critter === 'octopus') { const j = dir(ja, R * 0.7); L.ent('jet', { x: j[0], y: top, z: j[2], jet: 'ink', dir: [0, 1, 0], len: 3, r: 0.7, on: 1.0, off: 2.2, look: 'shell' }); }
    L.coinRing(C[0], top + 0.6, C[2], 2.6, 6);
    // the portal moon: a hover gap to the right, marked by a coin arc
    if (area.i === this.portalAt) this.portalMoon(area, c, back);
    // the planet piece sits at the start of the challenges
    const exitPt = dir(hOut, R - 1.6); this.walkTo(exitPt); if (c.nP > 0) this.pieceMaybe(c, exitPt);
    while (c.nF > 0) this.friendMaybe(c, dir(hOut - 0.35, R - 2.6)); // safety: never lose a friend
    // challenges
    c.p = dir(hOut, R); let end = { far: c.p, y: top };
    for (let s = 1; s < slots.length; s++) { const sl = slots[s]; c.nF = sl.nF; c.nP = sl.nP; c.y = end.y; c.p = end.far; this.counts.challenges++; end = GX_CHALLENGES[sl.kind].build(this, c); if (c.nF > 0 || c.nP > 0) throw new Error(`${G.id}: ${sl.kind} left rewards unplaced`); }
    return end;
  }
  portalMoon(area, c, back) {
    const L = this.L; const { C, R, top } = area; const side = back + 0.5 * Math.PI; // the right side (rim friends use the left arc, back − t·π)
    const gap = GX.hoverGap * this.S; const Rm = GX.moonR;
    const mc = this.pt(C, side, R + gap + Rm, 0, top); L.round(mc[0], top, mc[2], Rm, { h: 2.0, kind: 'gxplanet', look: { glow: c.look.glow, moon: true } }); this.anchor(mc, c.key); this.areaPt(this.pt(C, side, R + gap + 2 * Rm));
    const pid = L.uid('portal'); L.ent('portal', { id: pid, x: mc[0], y: top, z: mc[2], color: c.look.glow, accent: c.look.accent }); this.counts.portals++;
    const p1 = this.pt(C, side, R - 1.0, 0, top), m1 = this.pt(mc, side, -(Rm - 1.3), 0, top);
    L.detour(() => {
      this.walkTo(p1); L.hopTo(m1[0], top, m1[2], { hover: true, n: 5, arcH: 1.0, pad: 1.6 });
      L.step('portal', { id: pid, x: mc[0], y: top, z: mc[2] });
      this.walkTo(m1); L.hopTo(p1[0], top, p1[2], { hover: true, coins: false, pad: 1.6 });
    });
  }
  // an asteroid: a round with the checkpoint, a friend or two, a piece and a hop to a second rock
  asteroid(area, slots, look) {
    const L = this.L; const { C, R, top, hIn, hOut, key } = area; const sl = slots[0]; const back = hIn + Math.PI;
    const dir = (a, d, y = top) => this.pt(C, a, d, 0, y);
    L.round(C[0], top, C[2], R, { h: 2.4, kind: 'gxasteroid', look: Object.assign({ glow: look.glow }, look.deck) }); this.anchor(C, key); this.areaPt(dir(back, R)); this.areaPt(dir(hOut, R));
    const c = { p: null, h: hOut, y: top, nF: sl.nF, nP: sl.nP, key, look, skin: area.skin };
    const cp = dir(hOut, 1.3); const id = 'cp' + (++this.cpid); L.checkpoint(id, cp[0], top, cp[2], hIn); L.step('checkpoint', { id, x: cp[0], y: top, z: cp[2] });
    this.friendMaybe(c, dir(back - 0.5 * Math.PI, R - 1.6)); this.friendMaybe(c, dir(back + 0.5 * Math.PI, R - 1.6), 'bush');
    L.coinRing(C[0], top + 0.6, C[2], R - 1.2, 6);
    for (let k = 0; k < 5; k++) { const a = this.r.range(0, M.TAU), d = this.r.range(R + 4, R + 12); this.propAt('gxrock', dir(a, d), top + this.r.range(-4, 4), { r: this.r.range(0.6, 1.6), color: look.deck.sideColor }); }
    // the hop to the second rock, which holds the piece and the trail start
    const gap = GX.hopGap * this.S; const o = this.roundInfo(c, dir(hOut, R), gap, GX.asteroid2R, top);
    L.round(o.c[0], top, o.c[2], GX.asteroid2R, { h: 1.8, kind: 'gxasteroid', look: Object.assign({ glow: look.glow }, look.deck) }); this.anchor(o.c, key); this.areaPt(o.far);
    this.takeoff(c, dir(hOut, R)); this.hop(c, this.pt(o.c, c.h, -0.6), { n: 4 }); this.pieceMaybe(c, o.c);
    while (c.nF > 0) this.friendMaybe(c, this.pt(o.c, c.h, 0, 1.2));
    this.walkTo(this.pt(o.far, c.h, -1.2));
    return { far: o.far, y: top };
  }
  // the star trail: a topOnly slide from the exit point to 1 m above the next area's back rim
  trail(p, h, area) {
    const L = this.L; const { C, R, top, hIn } = area; const inset = Math.min(2.4, R * 0.32);
    const s0 = this.pt(p, h, -0.9); const land = this.pt(C, hIn, -(R - inset), 0, top + 1.0); const walk = this.pt(C, hIn, -(R - inset - 2.4), 0, top);
    const dx = land[0] - s0[0], dz = land[2] - s0[2]; const len = Math.hypot(dx, dz); const hm = Math.atan2(dx, dz); const sw = this.r.sign() * Math.min(3.5, len * 0.12);
    const lerp = (t, dy, side) => this.pt(s0, hm, len * t, side, s0[1] + (land[1] - s0[1]) * t + dy);
    const pts = [s0, this.pt(s0, h, 2.2, 0, s0[1] + 0.5), lerp(0.35, 1.2, sw), lerp(0.65, 0.8, -sw), lerp(0.88, 0.3, 0), land];
    const id = L.uid('trail');
    L.ent('slide', { id, slide: 'slide', x: s0[0], y: s0[1], z: s0[2], pts, speed: GX.trailSpeed, topOnly: true, solid: false, look: 'star', color: this.pal.star, w: 1.6, landing: walk });
    this.coinsAlong(pts, Math.max(4, Math.round(len / 5))); L.openBetween(s0, walk, 3);
    L.step('slide', { id, x: walk[0], y: top, z: walk[2] }); L.step('wait', { s: 0.3 }); // settle on the rim before the checkpoint arch
  }
  // the launch pad with the last checkpoint and the goal
  finish(p, h) {
    const L = this.L; const look = this.pal; const key = 'goal'; this.curArea = { key, pts: [], skin: null };
    const c = { h, y: p[1], look, key, nF: 0, nP: 0 }; const d = this.deckFrom(c, p, 0, 6, 5, p[1]); const gc = this.pt(d.far, h, 5.0);
    L.round(gc[0], p[1], gc[2], 5, { h: 3.0, kind: 'gxplanet', look: Object.assign({ glow: look.glow }, look.deck) }); this.anchor(gc, key);
    const id = 'cp' + (++this.cpid); L.checkpoint(id, d.c[0], p[1], d.c[2], h); L.coinRing(gc[0], p[1] + 0.6, gc[2], 3.2, 8);
    L.goal(gc[0], p[1], gc[2], { vx: Math.sin(h) * 3.2, vz: Math.cos(h) * 3.2, vyaw: h });
    L.cam({ x: gc[0], z: gc[2], r: 7, dist: 10, pitch: 34 });
    L.step('checkpoint', { id, x: d.c[0], y: p[1], z: d.c[2] }); this.walkTo(this.pt(d.far, h, 1.0)); L.step('goal', { x: gc[0], y: p[1], z: gc[2] });
    this.areas.push({ key, name: 'Launch Pad', pts: [[d.c[0], d.c[2]], [gc[0], gc[2]]], C: gc, R: 5 });
  }
  finalize() {
    const L = this.L, G = this.G;
    if (this.counts.friends !== G.friends || L.L.friendsTotal !== G.friends) throw new Error(`${G.id}: ${this.counts.friends}/${L.L.friendsTotal} friends, recipe wants ${G.friends}`);
    if (this.counts.pieces !== G.pieces || L.L.piecesTotal !== G.pieces) throw new Error(`${G.id}: ${this.counts.pieces} pieces, recipe wants ${G.pieces}`);
    // sections (stats buckets): one circle per area around its points
    for (const a of this.areas) {
      const pts = a.pts.length ? a.pts : [[a.C[0], a.C[2]]]; let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
      let rad = 6; for (const p of pts) rad = Math.max(rad, M.dist2d(cx, cz, p[0], p[1]) + 4);
      L.section(a.key, 0, 0, { box: { x: cx, z: cz, r: rad }, label: a.name });
    }
    // distant decoration and the chunk manager (hides far scenery, animates the big background props)
    this.backdrop();
    L.ent('chunkmgr', { id: 'chunks', radius: GX.chunkRadius, decor: this.decor, theme: G.id });
    const anchors = this.anchors.slice();
    const data = L.build();
    data.areaAt = (x, z) => { let best = null, bd = Infinity; for (const a of anchors) { const d = (a.x - x) * (a.x - x) + (a.z - z) * (a.z - z); if (d < bd) { bd = d; best = a.key; } } return best; };
    data.areas = this.areas.map(a => ({ key: a.key, name: a.name, x: a.C ? a.C[0] : 0, z: a.C ? a.C[2] : 0, r: a.R || 0 }));
    data.counts = Object.assign({}, this.counts, { areas: this.areas.length, colliders: data.colliders.length, entities: data.entities.length, route: data.route.length, coins: data.entities.filter(e => e.type === 'coin').length });
    return data;
  }
  // far planets, rings and the galaxy's signature background creature (visual only)
  backdrop() {
    const L = this.L, r = this.r, G = this.G; const pts = this.areas.filter(a => a.C);
    const mid = pts.reduce((a, p) => [a[0] + p.C[0] / pts.length, 0, a[2] + p.C[2] / pts.length], [0, 0, 0]);
    for (let i = 0; i < 6; i++) { const p = pts[Math.min(pts.length - 1, Math.floor(i * pts.length / 6))]; const a = r.range(0, M.TAU), d = r.range(45, 85); L.prop('gxfarplanet', p.C[0] + Math.cos(a) * d, p.C[1] + r.range(-20, 18), p.C[2] + Math.sin(a) * d, { r: r.range(5, 14), color: r.pick([this.pal.accent, this.pal.glow, 0xffffff, this.pal.deck.topColor]), ring: r.chance(0.4), theme: G.id }); }
    for (const a of pts) if (a.R >= 6) { this.decor.push({ kind: G.decor, x: a.C[0], y: a.C[1], z: a.C[2], r: a.R, seed: a.i }); }
    this.decor.push({ kind: G.decor, x: mid[0], y: mid[1], z: mid[2], big: true, seed: 99 });
  }
}

// themed prop kinds per galaxy (registered in 03f_models_galaxies.js; unknown kinds are skipped by buildScenery)
const GX_PROPS = {
  squishy: { big: ['gxblob', 'gxmarshmallow'], small: ['gxgumdrop', 'gxbubble'] },
  dragon: { big: ['gxdragonhead', 'gxlavarock'], small: ['gxember', 'gxlavarock'] },
  gorilla: { big: ['gxbanana', 'gxbongo'], small: ['gxfern2', 'gxcoconut'] },
  tentacle: { big: ['gxtentacle', 'gxshell2'], small: ['gxcoral2', 'gxpearl'] },
  serpent: { big: ['gxlantern', 'gxfang'], small: ['gxlantern', 'gxscalerock'] },
  camo: { big: ['gxcamobush', 'gxtwig'], small: ['gxcamobush', 'gxpebble'] },
  feather: { big: ['gxnest', 'gxcloudpuff'], small: ['gxfeather', 'gxcloudpuff'] },
  lost: { big: ['gxcrystal', 'gxcrystal'], small: ['gxshard', 'gxstar'] },
};

function buildGalaxyLevel(world) {
  const G = GALAXY_RECIPES.find(g => g.id === world.id);
  return new GalaxyGen(world, G).build();
}
for (const G of GALAXY_RECIPES) registerWorld({ id: G.id, name: G.name, friends: G.friends, pieces: G.pieces, vehicle: G.vehicle, secret: G.id === 'lost', build: buildGalaxyLevel });
