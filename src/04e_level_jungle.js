// ───────────────────────────────────────────────────────────────────────────
// 04e_level_jungle.js — World 5 · Jungle Treetops (hand-built)
// High in the trees above a jungle river (water at -12). The level runs "into the screen" along -Z:
// treetop plate 8 → walkway steps 8.6/9.2/9.9 → mushroom platform 9.9 (bounce up to friend 1 on a
// branch ledge) → two vine swings down to 8.9 / 7.9 → firefly glade 7.9 → liana zipline down to 5.0
// → stone button + rope bridge → frog-fountain corridor → crate deck 5.3 → hover gap → drooping-leaf
// chain → the parrot. 9 friends (one buried), 4 checkpoints; hazards only bump.
// ───────────────────────────────────────────────────────────────────────────
const THEME_JUNGLE = {
  sky: { kind: 'sun', elevation: 55, azimuth: 150, turbidity: 4, rayleigh: 1.2, mie: 0.005, mieG: 0.8 },
  sun: { color: 0xfff0c0, intensity: 3.0 }, hemi: { sky: 0x9fd8ff, ground: 0x2f7a3a, intensity: 0.9 }, rim: { color: 0xffe0a0, intensity: 1.1 },
  fog: { color: 0x9fd3a8, near: 30, far: 160 }, exposure: 1.0,
  sea: { kind: 'water', level: -12, color: 0x2f7a6a, deep: 0x0f3d33 }, clouds: true, ambient: 'pollen', godRays: true,
  bloom: { strength: 0.5, radius: 0.6, threshold: 0.85 }, grade: { saturation: 1.15, contrast: 1.05, vignette: 0.26, tint: 0xf4f0d0 },
  deck: { top: 'leaves', side: 'wood', topColor: 0x5fb849, sideColor: 0x8b5a2b }, platformLook: 'wood',
};

function buildJungleLevel(world) {
  const L = new LevelBuilder(world, { theme: THEME_JUNGLE });
  const r = rng.fork('jungle');
  const planks = { top: 'planks', topColor: 0xb98a52, side: 'wood', sideColor: 0x8b5a2b, underside: false };
  const mossy = { top: 'leaves', topColor: 0x4fa83c, side: 'wood', sideColor: 0x6b4a2b, underside: false };
  const FLOWERS = [0xff5c8a, 0xffd34d, 0xff8a3a, 0xc77dff, 0xff4d6d];
  // ── decoration helpers (visual only) ──
  const trunkUnder = (x, top, z, rad, deckH) => L.prop('trunk', x, top - deckH, z, { r: rad, h: 0.2, depth: top - deckH + 24 });
  const ferns = (x, z, n, rad, y) => { for (let i = 0; i < n; i++) L.prop('fern', x + r.range(-rad, rad), y, z + r.range(-rad, rad), { s: r.range(0.7, 1.1) }); };
  const tropics = (x, z, n, rad, y) => { for (let i = 0; i < n; i++) L.prop('tropic', x + r.range(-rad, rad), y, z + r.range(-rad, rad), { color: r.pick(FLOWERS), h: r.range(0.7, 1.1) }); };
  const canopyOver = (x, y, z, rad = 4.2) => L.prop('canopy', x, y, z, { r: rad, n: 7 });
  const forestTree = (x, y, z, rad, h) => { L.prop('trunk', x, y, z, { r: rad, h, canopy: true, n: 8 }); if (r.chance(0.6)) L.prop('vinehang', x + rad * 0.9, y + h - 0.5, z, { len: r.range(3, 5) }); };

  // 1 ── arrival: a broad treetop plate on a giant trunk ────────────────────────────────────────
  L.section('arrival', 10, -7);
  L.round(0, 8, 0, 7, { h: 1.6, look: mossy }); trunkUnder(0, 8, 0, 4.4, 1.6);
  L.pod(0, 8, 3.5, Math.PI);
  L.coinLine([0, 8.6, 1], [0, 8.6, -5], 5);
  L.crate(-3, 8, -1); L.crate(-3, 8, -3); L.crateStack(3, 8, -4, 2);
  L.prop('tiki', -5.2, 8, -3.0, { yaw: 0.5, color: 0xff6b3a }); L.prop('lantern', 5.0, 8, 4.0, { yaw: -2.2 }); L.prop('lantern', -5.0, 8, 3.2, { yaw: 2.0 });
  L.pieceWall({ id: 'pw1', x: 4.8, y: 8, z: 1.0, yaw: Math.PI / 2, color: 0x8b5a2b, tex: 'wood' });   // puzzle piece 1: a carved plank wall on the arrival plate
  ferns(-2, 4.5, 4, 1.4, 8); ferns(4.5, 0.5, 3, 1.2, 8); tropics(2.5, 4.2, 4, 1.4, 8); tropics(-5, -0.5, 3, 1.0, 8);
  canopyOver(-7, 18, 2, 4.5); canopyOver(8, 19, -4, 4);
  L.cam({ x: 0, z: 0, r: 9, dist: 9.5, pitch: 30 });

  // 2 ── walkway and the step lesson: 8 → 8.6 → 9.2 → 9.9 along branches ───────────────────────
  L.section('walkway', -7, -25);
  L.deck(0, 8, -9.5, 6, 6, { h: 1.4, look: planks }); L.prop('branch', 0, 7.2, -9.5, { len: 9, r: 0.45, yaw: Math.PI / 2, tufts: 3 });
  L.deck(0, 8.6, -14, 5, 3, { h: 1.2, look: planks }); L.deck(0, 9.2, -17, 5, 3, { h: 1.2, look: planks }); L.deck(0, 9.9, -21.5, 6, 6, { h: 1.6, look: mossy });
  L.prop('branch', 0, 7.9, -15.5, { len: 8, r: 0.4, yaw: Math.PI / 2, tufts: 2 }); trunkUnder(0, 9.9, -21.5, 2.4, 1.6);
  L.coin(-1.5, 9.2, -14); L.coin(1.5, 9.2, -14); L.coin(-1.5, 9.8, -17); L.coin(1.5, 9.8, -17); L.coinLine([-2, 10.5, -21.5], [2, 10.5, -21.5], 3);
  L.prop('tropic', 2.4, 8, -8, { color: 0xffd34d }); ferns(-2.2, -22.5, 2, 0.6, 9.9); L.prop('lantern', 2.5, 9.9, -23.6, { yaw: 2.6 });
  canopyOver(6, 19, -16, 4.5); canopyOver(-7, 18.5, -12, 4);

  // 3 ── first hop: a 2.0 gap with a coin arc ─────────────────────────────────────────────────
  L.section('hop', -25, -32);
  L.deck(0, 9.9, -29.5, 6, 6, { h: 1.6, look: mossy }); trunkUnder(0, 9.9, -29.5, 2.2, 1.6); ferns(2.2, -30.5, 2, 0.6, 9.9);

  // 4 ── mushroom platform: bounce up to the branch ledge (friend 1); beetles ────────────────────
  L.section('mushroom', -32, -44.5);
  L.round(0, 9.9, -38.5, 6, { h: 2.0, look: mossy }); trunkUnder(0, 9.9, -38.5, 3.8, 2.0);
  const SHROOM = [-2.2, 9.9, -37.0], LEDGE1 = [3.0, 13.6, -40.6];
  L.ent('bouncer', { id: 'shroom1', x: SHROOM[0], y: SHROOM[1], z: SHROOM[2], bouncer: 'mushroom', r: 1.6, top: 1.0, height: 4.0, color: 0xff5c5c });
  L.prop('branch', LEDGE1[0] + 1.5, LEDGE1[1] - 1.0, LEDGE1[2], { len: 7, r: 0.5, yaw: 0.35, tufts: 3 });
  L.round(LEDGE1[0], LEDGE1[1], LEDGE1[2], 2.2, { h: 1.0, look: { top: 'leaves', side: 'wood', underside: false } });
  L.friend('f1', LEDGE1[0], LEDGE1[1], LEDGE1[2] - 0.3);
  L.coinArc([SHROOM[0] + 0.8, 12.0, SHROOM[2] - 0.6], [LEDGE1[0], 14.3, LEDGE1[2]], 4, 1.4); L.coinRing(LEDGE1[0], 14.2, LEDGE1[2], 1.5, 5);
  L.critter('beetle', -4.0, 9.9, -41.5); L.critter('beetle', 4.2, 9.9, -35.2, { color: 0x5cc8ff });
  ferns(-4.5, -36, 3, 1.0, 9.9); tropics(4, -42, 3, 1.0, 9.9); L.prop('tiki', 5.2, 9.9, -38.4, { yaw: -1.2, color: 0xc77dff });
  canopyOver(-8, 20, -40, 4.5); canopyOver(7, 21, -44, 4);
  L.cam({ x: 0, z: -38.5, r: 8.5, dist: 10, pitch: 32 });

  // 5 ── vines: two swings across the river gorge, each landing one metre lower ───────────────────
  // A vine hangs 1 m past the ledge Leo jumps from: its near swing reaches 2.6 m back over the ledge, slow and
  // low, so a jump from the edge (where the rails still hold him) grabs it, and a missed grab lands on the ledge.
  // The far swing reaches 4.6 m past the anchor; the landing's edge sits 5 m past it, one metre lower.
  L.section('vines', -44.5, -63.5);
  L.ent('vine', { id: 'v1', x: 0, y: 16.1, z: -45.5, len: 5, amp: 0.8, period: 2.6, dir: Math.PI, look: 'jungle' });
  L.prop('branch', 0, 16.3, -45.5, { len: 8, r: 0.45, yaw: 0, tufts: 4 });
  L.deck(0, 8.9, -54, 6, 7, { h: 1.6, look: planks }); trunkUnder(0, 8.9, -54, 2.2, 1.6);
  L.ent('vine', { id: 'v2', x: 0, y: 15.1, z: -58.5, len: 5, amp: 0.8, period: 2.6, dir: Math.PI, phase: 1.3, look: 'jungle' });
  L.prop('branch', 0, 15.3, -58.5, { len: 8, r: 0.45, yaw: 0, tufts: 4 });
  L.openBox(-2.2, -56.0, 2.2, -46.5); L.openBox(-2.2, -68.0, 2.2, -59.5);
  L.coinArc([0, 10.6, -45], [0, 9.6, -51.5], 4, 1.2); L.coinArc([0, 9.6, -58], [0, 8.6, -64.5], 4, 1.2);
  // the deck after the vines: checkpoint 1 and friend 2
  L.deck(0, 7.9, -68.5, 8, 10, { h: 1.8, look: mossy }); trunkUnder(0, 7.9, -68.5, 3.0, 1.8);
  L.checkpoint('cp1', 0, 7.9, -69.0, 0);
  L.friend('f2', -3, 7.9, -71.0);
  L.pieceWall({ id: 'pw2', x: 2.2, y: 7.9, z: -69.5, floor: true, color: 0x6b4a2b, tex: 'wood' });   // puzzle piece 2: a leaf-covered trapdoor after the vines
  L.prop('lantern', 3.4, 7.9, -72.5, { yaw: 2.4 }); ferns(3, -66.5, 3, 0.8, 7.9); tropics(-3, -66.5, 3, 0.8, 7.9);
  canopyOver(-7, 18, -52, 4.2); canopyOver(7.5, 17.5, -62, 4.5); canopyOver(-8, 17, -70, 4);

  // 6 ── firefly glade: a dim bowl of ferns and lanterns, a coin cable, friend 4 in a bush; friend 3 waits
  //      on a firefly nest out on a branch to the east
  L.section('glade', -63.5, -90);
  L.round(0, 7.9, -81.5, 8, { h: 2.4, look: mossy }); trunkUnder(0, 7.9, -81.5, 5.0, 2.4);
  L.ent('fireflies', { id: 'ff1', x: -3.5, y: 7.9, z: -82.5, r: 4, n: 14 });
  L.cable('coins1', 0, 7.9, -80.5, Math.PI / 2, 'coins', { coins: 10 });
  L.bush(-4.8, 7.9, -86.0, { friend: 'f4', color: 0x3fa84a }); L.friend('f4', -4.8, 7.9, -86.0).hidden = true;
  L.bush(4.8, 7.9, -88.0, { color: 0x4fae3c }); L.bush(-6.2, 7.9, -79.5, { color: 0x3fa84a }); L.bush(5.4, 7.9, -78.0, { color: 0x5fc24a });
  L.critter('beetle', -3.0, 7.9, -77.5, { color: 0xffd34d }); L.critter('beetle', 2.0, 7.9, -87.0);
  L.prop('lantern', -1.5, 7.9, -76.0, { yaw: 0.4 }); L.prop('lantern', 2.2, 7.9, -88.6, { yaw: 3.0 }); L.prop('tiki', -6.5, 7.9, -84.5, { yaw: 1.4, color: 0xff6b3a }); L.prop('tiki', 6.0, 7.9, -86.0, { yaw: -1.4, color: 0xffd34d });
  ferns(-3, -80, 5, 2.2, 7.9); ferns(3, -84.5, 4, 1.8, 7.9); ferns(0, -87, 3, 1.4, 7.9); tropics(-5, -82, 4, 1.4, 7.9); tropics(4, -80, 3, 1.2, 7.9);
  // the firefly nest: a plank branch out to a mossy nest where friend 3 sits among the fireflies
  L.deck(9.9, 7.9, -83, 4.4, 2.6, { h: 0.8, look: planks }); L.prop('branch', 11.5, 7.2, -83, { len: 9, r: 0.45, yaw: 0, tufts: 3 });
  L.round(14.2, 7.9, -83, 2.4, { h: 1.2, look: mossy }); trunkUnder(14.2, 7.9, -83, 1.6, 1.2);
  L.friend('f3', 14.4, 7.9, -83.2);
  L.ent('fireflies', { id: 'ff2', x: 14.2, y: 7.9, z: -83, r: 2.6, n: 12 });
  L.coinRing(14.2, 8.5, -83, 1.7, 6); L.coinLine([8.2, 8.5, -83], [11.6, 8.5, -83], 3);
  L.prop('lantern', 15.6, 7.9, -81.4, { yaw: -2.6 }); ferns(14, -84.5, 2, 0.6, 7.9); L.prop('tropic', 13.0, 7.9, -81.6, { color: 0xff5c8a });
  canopyOver(-5, 15.5, -78, 5); canopyOver(5, 16, -86, 5); canopyOver(0, 17, -81, 4.5); canopyOver(14, 15, -84, 4);
  L.cam({ x: 0, z: -81.5, r: 9, dist: 9, pitch: 28, height: 1.2, fade: 2.5 });
  L.cam({ x: 14.2, z: -83, r: 4.5, dist: 8.5, pitch: 32, fade: 2 });

  // 6b ── Octo-Balloon detour (branches -x from the glade): the balloon pedestal on a plank deck, then a hollow
  //      tree — a ring of trunks around an open shaft — where the inflated balloon floats Leo 12 m up past coin
  //      rings to a canopy nest with friend 10. Back down is a long, slow balloon drop onto the landing deck
  //      (the suit caps the fall speed and a balloon descent over solid ground never counts as a fall), the
  //      suit-off pad, and the planks back to the glade. Two leaf fans puff gentle gusts toward the nest.
  L.section('balloon', -93, -76, { box: { x1: -27, z1: -93, x2: -7, z2: -76 } });
  const BY = 7.9, SHAFT = [-22, BY, -80], NEST = [-22, 19.9, -85.4], LAND = [-22, BY, -90];
  L.deck(-9.3, BY, -80.5, 3.4, 3.2, { h: 0.8, look: planks }); L.prop('branch', -9.3, BY - 0.6, -80.5, { len: 5, r: 0.4, yaw: 0, tufts: 2 });
  L.deck(-13, BY, -80, 6, 6, { h: 1.6, look: mossy }); trunkUnder(-13, BY, -80, 2.4, 1.6);
  L.suit('suit_balloon', 'balloon', -13, BY, -78.2);
  L.deck(-17.5, BY, -80, 4, 3, { h: 0.8, look: planks }); L.prop('branch', -17.5, BY - 0.6, -80, { len: 5, r: 0.4, yaw: 0, tufts: 2 });
  L.round(SHAFT[0], BY, SHAFT[2], 3.2, { h: 1.6, noLedge: true, look: mossy }); trunkUnder(SHAFT[0], BY, SHAFT[2], 3.0, 1.6);
  L.balloonshaft('shaft1', SHAFT[0], BY, SHAFT[2], 2.4, 13);
  for (const [k, y] of [11.2, 14.4, 17.6].entries()) L.coinRing(SHAFT[0], y, SHAFT[2], 1.3 + (k % 2) * 0.4, 6);
  L.ent('jet', { id: 'gust1', jet: 'wind', look: 'leaffan', x: SHAFT[0] + 2.9, y: 14.5, z: SHAFT[2] + 1.2, dir: [-0.35, 0, -1], len: 5, r: 1.6, on: 1.3, off: 2.4, force: 2.5, base: false, yaw: 2.2 });
  L.ent('jet', { id: 'gust2', jet: 'wind', look: 'leaffan', x: SHAFT[0] - 2.9, y: 17.5, z: SHAFT[2] + 1.2, dir: [0.35, 0, -1], len: 5, r: 1.6, on: 1.3, off: 2.4, force: 2.5, base: false, yaw: -2.2, phase: 1.6 });
  L.round(NEST[0], NEST[1], NEST[2], 2.6, { h: 1.0, look: mossy }); L.prop('nest', NEST[0], NEST[1], NEST[2], { r: 2.5 });
  L.prop('branch', NEST[0] - 3.2, NEST[1] - 0.8, NEST[2], { len: 9, r: 0.55, yaw: 0, tufts: 4 }); canopyOver(NEST[0] - 5, NEST[1] + 3.5, NEST[2] - 3, 4.5);
  L.friend('f10', NEST[0], NEST[1], NEST[2] - 0.6); L.coinRing(NEST[0], NEST[1] + 0.6, NEST[2], 1.7, 6);
  L.ent('fireflies', { id: 'ff3', x: NEST[0], y: NEST[1], z: NEST[2], r: 2.4, n: 10 });
  L.deck(-22, BY, -85.5, 4, 5, { h: 0.8, look: planks }); L.prop('branch', -22, BY - 0.6, -85.5, { len: 6, r: 0.4, yaw: Math.PI / 2, tufts: 2 });
  L.deck(LAND[0], BY, LAND[2], 6, 5, { h: 1.6, look: mossy }); trunkUnder(LAND[0], BY, LAND[2], 2.2, 1.6);
  L.suitoff(LAND[0], BY, LAND[2] - 0.8, 1.1);
  L.coinLine([NEST[0], NEST[1] - 2.5, NEST[2] - 2.8], [LAND[0], BY + 1.0, LAND[2]], 5);
  L.openBox(-26, -93, -18, -76); // the whole hollow tree, the nest and the drop
  ferns(-13, -82, 3, 1.4, BY); tropics(-11.5, -78, 2, 0.8, BY); L.prop('lantern', -15.4, BY, -77.6, { yaw: 2.4 }); L.prop('tiki', -24.6, BY, -92.2, { yaw: 0.6, color: 0xff6b3a }); ferns(-20, -91.5, 2, 0.8, BY);
  canopyOver(-14, 17, -76, 4); canopyOver(-28, 18, -88, 4.5);
  L.cam({ x1: -27, z1: -94, x2: -16, z2: -76, dist: 12, pitch: 24, height: 3.5, fade: 2 });

  // 7 ── liana zipline: from the glade's far edge down to the river-side landing at 5.0 ────────────
  L.section('zip', -90, -120);
  const ZIP = [[0, 9.5, -89.0], [0, 8.1, -105.0], [0, 6.6, -120.5]];
  L.ent('zip', { id: 'zip1', pts: ZIP, speed: 8, hang: 1.5, look: 'vine' });
  L.openBox(-2.5, -122, 2.5, -90.3);
  for (let i = 1; i < 4; i++) { const t = i / 4; L.coin(0, M.lerp(9.5, 6.6, t) - 1.2, M.lerp(-89, -120.5, t)); }
  L.deck(0, 5.0, -125, 7, 10, { h: 1.6, look: planks }); trunkUnder(0, 5.0, -125, 2.6, 1.6);
  L.friend('f5', 2.6, 5.0, -127.0);
  L.checkpoint('cp2', -2.4, 5.0, -124.6, M.deg(20));
  L.prop('lantern', 3.0, 5.0, -121.8, { yaw: -2.4 }); ferns(-2.5, -128.5, 2, 0.6, 5.0);
  canopyOver(-7, 15, -100, 4.5); canopyOver(8, 14, -112, 4.5); canopyOver(-6, 14.5, -124, 4);

  // 8 ── stone button and the rope bridge; friend 6 is buried across it ─────────────────────────
  L.section('bridge', -120, -148);
  L.ent('button', { id: 'stone1', x: 0, y: 5.0, z: -128.6, target: 'rope1', look: 'stone' });
  L.ent('bridge', { id: 'rope1', bridge: 'rope', look: 'jungle', from: [0, 5.0, -129.8], to: [0, 5.0, -138.5], w: 2.2 });
  L.coinLine([0, 5.6, -131.5], [0, 5.6, -137], 4);
  L.deck(0, 5.0, -143, 8, 10, { h: 1.8, look: mossy }); trunkUnder(0, 5.0, -143, 3.0, 1.8);
  L.buried('f6', 0, 5.0, -141.0, Math.PI);
  L.critter('beetle', 3.2, 5.0, -146.0, { color: 0x7dde6a });
  L.prop('tiki', -3.4, 5.0, -139.6, { yaw: 0.8, color: 0xff6b3a }); L.prop('lantern', 3.2, 5.0, -139.8, { yaw: -0.8 }); ferns(-3, -146, 3, 0.8, 5.0); tropics(3, -142.5, 2, 0.6, 5.0);
  canopyOver(7, 15, -136, 4.5); canopyOver(-7, 14.5, -146, 4.5);

  // 9 ── frog-fountain corridor: four staggered water jets between log railings ────────────────────
  L.section('fountains', -148, -166);
  L.deck(0, 5.0, -157, 5, 18, { h: 1.6, look: planks }); trunkUnder(0, 5.0, -151.5, 1.8, 1.6); trunkUnder(0, 5.0, -162.5, 1.8, 1.6);
  for (const sx of [-1, 1]) L.wall(sx * 2.75, 5.0, -157, 0.5, 0.9, 18, { kind: 'log' });
  const FROGS = [[-1.0, -151.5, 0], [1.0, -155.5, 1.4], [-1.0, -159.5, 0.7], [1.0, -163.5, 2.1]];
  FROGS.forEach(([x, z, phase], k) => L.ent('jet', { id: 'frog' + (k + 1), jet: 'water', look: 'frog', x, y: 5.0, z, dir: [0, 1, 0], len: 3, r: 0.9, on: 1.0, off: 1.8, phase, yaw: x < 0 ? -Math.PI / 2 : Math.PI / 2 }));
  for (const z of [-149.5, -153.5, -157.5, -161.5, -165]) L.coin(0, 5.6, z);
  L.cam({ x1: -5, z1: -166, x2: 5, z2: -148, dist: 10, pitch: 38 });

  // 10 ── crate deck after the fountains: checkpoint 3, friend 7 on a crate stack ───────────────────
  L.section('crates', -166, -175);
  L.deck(0, 5.3, -170.2, 8, 8.4, { h: 2.0, look: mossy }); trunkUnder(0, 5.3, -170.2, 3.0, 2.0);
  L.checkpoint('cp3', 0, 5.3, -168.0, 0);
  L.crateStack(3.2, 5.3, -172.0, 3, { friend: 'f7' });
  L.critter('beetle', -3.0, 5.3, -172.5, { color: 0xc77dff });
  L.prop('lantern', -3.4, 5.3, -167.8, { yaw: 0.6 }); ferns(-1, -173.5, 3, 0.8, 5.3); tropics(3, -168, 2, 0.6, 5.3);
  // hover gap of 4.9 with a floating coin line
  L.coinLine([0, 7.2, -175.8], [0, 7.0, -178.6], 4);
  L.deck(0, 5.3, -182.4, 6, 6.2, { h: 1.6, look: planks }); trunkUnder(0, 5.3, -182.4, 2.0, 1.6);
  canopyOver(7, 15.5, -172, 4.5); canopyOver(-7.5, 15, -181, 4.5);

  // 11 ── drooping-leaf chain: three sinking leaves (friend 8 rides the middle one) to the parrot island
  L.section('leaves', -175, -200);
  const LF1 = [0, 5.3, -188.3], LF2 = [0.8, 5.3, -192.7], LF3 = [-0.6, 5.3, -197.1];
  for (const [k, p] of [LF1, LF2, LF3].entries()) L.ent('sinker', { id: 'leaf' + (k + 1), x: p[0], y: p[1], z: p[2], sinker: 'leaf', w: 3, d: 2.4, depth: 1.3 });
  L.friend('f8', LF2[0], LF2[1], LF2[2]);
  L.prop('branch', 3.6, 5.3, -192.7, { len: 14, r: 0.5, yaw: Math.PI / 2, tufts: 5 });
  canopyOver(6, 15, -192, 4.5); canopyOver(-7, 14.5, -196, 4.5);

  // 12 ── the parrot island: checkpoint 4, friend 9 next to the parrot ───────────────────────────
  L.section('finish', -200, -220);
  L.round(0, 5.3, -207.5, 7.5, { h: 2.4, look: mossy }); trunkUnder(0, 5.3, -207.5, 4.8, 2.4);
  L.checkpoint('cp4', -2.4, 5.3, -203.4, M.deg(-20));
  L.goal(0, 5.3, -208, { vz: -4.0, vx: -1.5 });
  L.friend('f9', 3.6, 5.3, -206.5);
  L.pieceWall({ id: 'pw3', x: 5.0, y: 5.3, z: -206.0, yaw: Math.PI / 2, color: 0x7a7488, tex: 'rock' });   // puzzle piece 3: a mossy stone on the parrot island
  L.critter('beetle', -4.2, 5.3, -210.6, { color: 0xffd34d });
  L.coinRing(0, 6.2, -204.5, 2.8, 8);
  L.prop('tiki', -5.3, 5.3, -206.5, { yaw: 1.2, color: 0xff6b3a }); L.prop('tiki', 5.2, 5.3, -211.0, { yaw: -1.0, color: 0xc77dff }); L.prop('lantern', 5.0, 5.3, -202.6, { yaw: -2.2 }); L.prop('lantern', -4.6, 5.3, -212.4, { yaw: 1.4 });
  ferns(2, -212, 3, 1.0, 5.3); ferns(-3, -202.5, 2, 0.8, 5.3); tropics(-2.5, -211.5, 4, 1.4, 5.3); tropics(6, -206, 2, 0.6, 5.3);
  canopyOver(-7, 16, -205, 5); canopyOver(7, 16.5, -210, 5);
  L.cam({ x: 0, z: -207.5, r: 9.5, dist: 10, pitch: 34 });

  // the forest around the path: giant trunks with canopies on both sides, down to the river (visual only)
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1; const z = 12 - i * 10.5 + r.range(-3, 3); const x = side * r.range(12, 24);
    if (x < -6 && x > -30 && z < -72 && z > -96) continue; // keep the hollow-tree detour's view clear
    forestTree(x, r.range(0, 6), z, r.range(1.6, 3.2), r.range(6, 15));
  }
  for (let i = 0; i < 6; i++) { const a = r.range(0, M.TAU), d = r.range(40, 70); forestTree(Math.cos(a) * d, r.range(-2, 4), -100 + Math.sin(a) * d * 1.6, r.range(2.2, 3.6), r.range(10, 18)); }

  // ── route (play order, detours included) ──────────────────────────────────
  L.at(0, 8, 3.5);
  L.walk(0, -5); L.step('spin', { x: -3, y: 8, z: -2 }); L.step('piecewall', { id: 'pw1', x: 3.6, y: 8, z: 1.0 });
  L.walk(0, -9.5); L.walk(0, -12.0); L.hopTo(0, 8.6, -14, { coins: false }); L.hopTo(0, 9.2, -17, { coins: false }); L.hopTo(0, 9.9, -20, { coins: false });
  L.walk(0, -24.0); L.hopTo(0, 9.9, -27.5, { n: 5, arcH: 1.6 });
  L.walk(0, -31.5); L.walk(0.6, -38.9);
  L.step('bounce', { id: 'shroom1', x: 2.3, y: LEDGE1[1], z: -40.1 }); L.openBetween(SHROOM, [LEDGE1[0] + 1.5, LEDGE1[1], LEDGE1[2]], 2.2);
  L.step('friend', { id: 'f1', x: LEDGE1[0], y: LEDGE1[1], z: LEDGE1[2] - 0.3 });
  L.open(3.0, -38.5, 1.3); L.drop(3.0, 9.9, -36.0);   // off the ledge's near side, well clear of the vine's swing
  L.walk(0, -43.2);
  L.step('vine', { id: 'v1', x: 0, y: 8.9, z: -53.0 });
  L.walk(0, -56.8);
  L.step('vine', { id: 'v2', x: 0, y: 7.9, z: -66.0 });
  L.step('checkpoint', { id: 'cp1', x: 0, y: 7.9, z: -69.0 });
  L.step('piecewall', { id: 'pw2', x: 2.2, y: 7.9, z: -69.5 });
  L.step('friend', { id: 'f2', x: -3, y: 7.9, z: -71.0 });
  L.walk(0, -76); L.step('cable', { id: 'coins1', x: 1.5, y: 7.9, z: -80.5 });
  L.walk(5.5, -82.2); L.walk(10, -83); L.step('friend', { id: 'f3', x: 14.4, y: 7.9, z: -83.2 });
  L.walk(9.5, -83); L.walk(3, -84); L.walk(-2, -84.5); L.step('spin', { x: -4.8, y: 7.9, z: -86.0 }); L.step('friend', { id: 'f4', x: -4.8, y: 7.9, z: -86.0 });
  L.detour(() => { // Octo-Balloon: pedestal → float up the hollow tree to the nest (friend 10) → slow drop → suit off → back
    L.walk(-6.5, -81.5); L.walk(-9.3, -80.5); L.walk(-12, -80); L.step('suit', { id: 'suit_balloon', kind: 'balloon', x: -13, y: BY, z: -78.2 });
    L.walk(-14.5, -80); L.walk(-17.5, -80); L.walk(SHAFT[0], SHAFT[2]);
    L.step('balloon', { id: 'shaft1', x: NEST[0], y: NEST[1], z: NEST[2] });
    L.step('friend', { id: 'f10', x: NEST[0], y: NEST[1], z: NEST[2] - 0.6 });
    L.drop(LAND[0], BY, LAND[2]);
    L.step('suitoff', { x: LAND[0], y: BY, z: LAND[2] - 0.8 });
    L.walk(-22, -86); L.walk(-22, -81.5); L.walk(-17.5, -80); L.walk(-13, -80); L.walk(-9.3, -80.5); L.walk(-6.5, -81.5); L.walk(-3, -84.5);
  });
  L.walk(0, -87.5);
  L.step('zip', { id: 'zip1', x: 0, y: 5.0, z: -125.5 });
  L.step('friend', { id: 'f5', x: 2.6, y: 5.0, z: -127.0 });
  L.step('checkpoint', { id: 'cp2', x: -2.4, y: 5.0, z: -124.6 });
  L.step('button', { id: 'stone1', x: 0, y: 5.0, z: -128.6 });
  L.walk(0, -134); L.walk(0, -140);
  L.step('cable', { id: 'wire_f6', x: 0, y: 5.0, z: -142.5 }); L.step('friend', { id: 'f6', x: 0, y: 5.0, z: -141.0 });
  L.walk(0, -147.5);
  FROGS.forEach(([, z], k) => L.step('jetwait', { id: 'frog' + (k + 1), x: 0, y: 5.0, z: z - 2 }));
  L.walk(0, -167.0, 5.3); L.step('checkpoint', { id: 'cp3', x: 0, y: 5.3, z: -168.0 });
  L.step('spin', { x: 3.2, y: 5.3, z: -172.0 }); L.step('friend', { id: 'f7', x: 3.2, y: 5.3, z: -172.0 });
  L.walk(0, -173.7); L.hopTo(0, 5.3, -181.4, { hover: true, coins: false, pad: 2 });
  L.walk(0, -184.6);
  L.hopTo(LF1[0], LF1[1], LF1[2], { n: 4, arcH: 1.2, pad: 1.6 });
  L.hopTo(LF2[0], LF2[1], LF2[2], { n: 4, arcH: 1.2, pad: 1.6 }); L.step('friend', { id: 'f8', x: LF2[0], y: LF2[1], z: LF2[2] });
  L.hopTo(LF3[0], LF3[1], LF3[2], { n: 4, arcH: 1.2, pad: 1.6 });
  L.hopTo(0, 5.3, -202.4, { n: 4, arcH: 1.4, pad: 1.8 });
  L.step('checkpoint', { id: 'cp4', x: -2.4, y: 5.3, z: -203.4 });
  L.step('friend', { id: 'f9', x: 3.6, y: 5.3, z: -206.5 });
  L.step('piecewall', { id: 'pw3', x: 3.8, y: 5.3, z: -206.0 });
  L.step('goal', { x: 0, y: 5.3, z: -208 });
  return L.build();
}

registerWorld({ id: 'jungle', name: 'Jungle Treetops', friends: 10, pieces: 3, vehicle: 'parrot', build: buildJungleLevel });
