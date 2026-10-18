// ───────────────────────────────────────────────────────────────────────────
// 04b_level_reef.js — World 2 · Bubble Reef (hand-built, under the sea)
// The level runs "into the screen" along -Z. Water surface at y = 0, lagoon floor
// at y = -6, trench floor at y = -18, dry sand (start island, finish beach) at y = 0.7.
// Under water there is no fall: the sea floor is the ground everywhere and a
// `float` gravity zone below the surface switches the fall-depth check off.
// ───────────────────────────────────────────────────────────────────────────
const THEME_REEF = {
  sky: { kind: 'sun', elevation: 56, azimuth: 140, turbidity: 2.2, rayleigh: 1.6, mie: 0.003, mieG: 0.8 },
  sun: { color: 0xeafaff, intensity: 2.6 }, hemi: { sky: 0x7fd8ff, ground: 0x1d6f8a, intensity: 1.0 }, rim: { color: 0x9fffe0, intensity: 1.0 },
  fog: { color: 0x4fb8c8, near: 24, far: 120, density: 0.006 }, exposure: 0.95,
  sea: { kind: 'water', level: 0, color: 0x35b8d8, deep: 0x0d5f8c }, clouds: true, ambient: 'bubbles',
  underwater: true, caustics: true, godRays: true,
  bloom: { strength: 0.5, radius: 0.7, threshold: 0.8 }, grade: { saturation: 1.08, contrast: 1.03, vignette: 0.3, tint: 0xd8fff4 },
  deck: { top: 'sand', side: 'rock', topColor: 0xf0dfae, sideColor: 0x5c6878 },
};

function buildReefLevel(world) {
  const L = new LevelBuilder(world, { theme: THEME_REEF });
  const r = rng.fork('reef');
  const WL = 0, FLOOR = -6, DEEP = -18, DRY = 0.7;
  L.L.waterLevel = WL; L.L.killY = -60;
  L.L.gravityZones = [{ x1: -80, z1: -180, x2: 80, z2: 40, y2: WL - 0.3, scale: 1, float: true }]; // below the surface nothing counts as a fall
  L.openBox(-80, -180, 80, 40); // every edge drops into water: the edge rails never need to hold Leo back here

  // ── helpers ──
  const sand = { underside: false };
  const floor = (x, z, w, d) => L.deck(x, FLOOR, z, w, d, { h: 18, look: sand });
  const corals = (x, z, n, rad, y = FLOOR) => { for (let i = 0; i < n; i++) L.prop('coral', x + r.range(-rad, rad), y, z + r.range(-rad, rad), { scale: r.range(0.7, 1.4) }); };
  const litter = (x, z, n, rad, y = FLOOR) => { for (let i = 0; i < n; i++) L.prop(r.pick(['starfish', 'shell', 'shell', 'anemone', 'mound', 'starfish']), x + r.range(-rad, rad), y, z + r.range(-rad, rad), { yaw: r.range(0, M.TAU), scale: r.range(0.8, 1.3) }); };
  const grass = (x, z, n, rad, y = FLOOR) => { for (let i = 0; i < n; i++) L.prop('grass', x + r.range(-rad, rad), y, z + r.range(-rad, rad), { n: 6, color: 0x3fae7a }); };
  const kelp = []; const kelpPatch = (x, z, n, rad, y = FLOOR, hMin = 3, hMax = 6) => { for (let i = 0; i < n; i++) kelp.push([x + r.range(-rad, rad), y, z + r.range(-rad, rad), r.range(hMin, hMax), r.range(0, M.TAU), r.pick(REEF_COLORS.kelp)]); };
  const islet = (x, z, rad, palms = 1) => { const top = r.range(0.4, 1.4); L.prop('round', x, top, z, { r: rad, h: 2.2 + top }); for (let i = 0; i < palms; i++) L.prop('palm', x + r.range(-rad * 0.4, rad * 0.4), top, z + r.range(-rad * 0.4, rad * 0.4), { trunk: r.range(2.6, 3.8), yaw: r.range(0, M.TAU) }); };

  // ── sea floor: sandy decks that double as the trench walls (18 deep) ──
  floor(0, -14, 44, 44);          // z  -36 ..   8  island base + lagoon
  floor(0, -66, 44, 60);          // z  -96 .. -36  current, kelp forest, cave
  floor(-14.5, -108, 15, 24);     // z -120 .. -96  west rim of the trench
  floor(14.5, -108, 15, 24);      //                east rim of the trench
  L.deck(0, DEEP, -108, 14, 24, { h: 6, look: sand });   // trench floor
  floor(0, -133, 44, 26);         // z -146 .. -120 beach approach
  // decorative islets on the horizon (above the water)
  islet(-34, -30, 5, 2); islet(38, -58, 6, 2); islet(-40, -100, 4, 1); islet(36, -124, 5, 2); islet(30, 14, 4, 1);

  // 1 ── arrival island: a sandy islet with a beach that slopes down into the lagoon
  L.section('island', 14, -6);
  L.round(0, DRY, 0, 5.5, { h: 2.5 });
  L.pod(0, DRY, 2.6, Math.PI);
  L.ramp(0, -11.7, 5, 15.4, -6.2, DRY, { h: 1.0 });           // beach: z -19.4 .. -4, from the floor up to the island
  L.tree('palm', -3.6, DRY, 1.4, { trunk: 3.4, coins: 3 }); L.bush(3.6, DRY, 2.8); L.crate(3.4, DRY, -1.4);
  L.coinLine([0, DRY + 0.6, 0.5], [0, DRY + 0.6, -3.5], 4);
  L.prop('rock', -4.4, DRY, -1.8, { r: 0.6 }); L.prop('shell', 2.2, DRY, 0.6, { yaw: 1 }); L.prop('starfish', -1.8, DRY, -2.8, { yaw: 0.5 }); L.prop('shell', -2.6, DRY, 3.4, { yaw: 2.5 });
  L.cam({ x: 0, z: 0, r: 9, dist: 10, pitch: 30 });

  // 2 ── lagoon: coral gardens, the first clam (coins), friend 1 in the open, jellyfish
  L.section('lagoon', -6, -34);
  L.coinLine([0, -2.6, -12.5], [0, -5.4, -18.5], 5);          // down the beach
  L.ent('clam', { id: 'clam1', x: -4.5, y: FLOOR, z: -17, coins: 6, color: 0xffb3c7, yaw: 0.6 });
  L.friend('f1', 4.5, FLOOR, -21); L.coinRing(4.5, FLOOR + 0.7, -21, 2.2, 6);
  L.coinRing(0, FLOOR + 0.7, -27, 2.4, 6);
  corals(-9, -13, 4, 2.2); corals(9, -11, 4, 2.2); corals(-11, -26, 5, 2.6); corals(10, -28, 5, 2.6); corals(-6, -31, 3, 1.6); corals(7, -33, 3, 1.6);
  litter(-5, -22, 5, 3); litter(7, -15, 4, 2.5); litter(-2, -31, 3, 2); grass(-8, -19, 8, 4); grass(8, -25, 8, 4); grass(0, -22, 6, 3);
  kelpPatch(-15, -20, 12, 3.5); kelpPatch(15, -15, 12, 3.5); kelpPatch(-14, -31, 8, 2.5);
  L.critter('jellyfish', -8, -3.2, -24, { flying: true, color: 0xff9ad5 });
  L.ent('fish', { id: 'fish1', x: 7, y: -3.5, z: -14, n: 12, r: 2.6 });
  L.checkpoint('cp1', 0, FLOOR, -31, 0);
  L.prop('arch', 0, FLOOR, -35, { r: 3.6, tube: 0.6, coral: 0xffa060 });

  // 3 ── the current: a reef channel that carries Leo along, then bends to the right
  L.section('current', -34, -56);
  L.ent('current', { id: 'cur1', current: 'current', x: 0, y: FLOOR, z: -42, w: 5, h: 4.5, d: 14, vel: [0, 0.15, -1] });    // z -49 .. -35
  L.ent('current', { id: 'cur2', current: 'current', x: 4, y: FLOOR, z: -51.5, w: 13, h: 4.5, d: 5, vel: [1, 0.15, 0] });   // x -2.5 .. 10.5
  L.coinLine([0, FLOOR + 0.8, -37], [0, FLOOR + 0.8, -47], 5); L.coinLine([1, FLOOR + 0.8, -51.5], [9, FLOOR + 0.8, -51.5], 5);
  const pillar = (x, z) => { L.round(x, FLOOR + 2.2, z, 1.1, { h: 2.2, look: { top: 'rock', side: 'rock', topColor: 0x7a7388, sideColor: 0x5c6878, underside: false } }); L.prop('coral', x, FLOOR + 2.2, z, { scale: 0.8 }); };
  for (let k = 0; k < 4; k++) { pillar(-4.4, -37.5 - k * 3.6); pillar(4.4, -37.5 - k * 3.6); }
  for (let k = 0; k < 4; k++) pillar(-1 + k * 3.6, -56.2);
  pillar(-4.4, -52); corals(-7, -44, 4, 2); corals(7, -42, 4, 2); grass(-7, -50, 5, 3); grass(7, -47, 5, 2.5); kelpPatch(-13, -46, 10, 3); kelpPatch(14, -42, 8, 2.5);
  L.prop('mound', 13.5, FLOOR, -52, { r: 1.6 }); litter(13.5, -52, 4, 2.4); L.coinRing(13.5, FLOOR + 0.7, -52, 1.8, 5);
  L.ent('fish', { id: 'fish2', x: 11, y: -3.0, z: -46, n: 10, r: 2.2 });

  // 4 ── kelp forest: a winding sandy path, clam 2 (friend 2), a bubble vent up to the coral ledge (friend 3)
  L.section('cave', -88, -76, { box: { x1: -25, z1: -88, x2: -9, z2: -76 } });
  L.section('kelp', -56, -88);
  kelpPatch(13, -60, 10, 2.5); kelpPatch(3, -60, 9, 2.4); kelpPatch(13, -68, 9, 2.4); kelpPatch(-8, -64, 10, 3); kelpPatch(8, -74, 10, 3); kelpPatch(-10, -72, 8, 2.5, FLOOR, 4, 7); kelpPatch(5, -84, 10, 3); kelpPatch(-10, -90, 8, 3);
  L.coinLine([10, FLOOR + 0.8, -57], [8.5, FLOOR + 0.8, -62], 3);
  L.ent('clam', { id: 'clam2', x: 8, y: FLOOR, z: -64, friend: 'f2', coins: 3, color: 0xc7e0ff, yaw: -0.5 }); L.friend('f2', 8, FLOOR + 0.4, -64).hidden = true;
  L.coinLine([6, FLOOR + 0.8, -66.5], [3, FLOOR + 0.8, -69], 3);
  L.ent('current', { id: 'vent1', current: 'vent', x: 2, y: FLOOR, z: -70, r: 1.6, h: 2.9 });
  L.coinLine([2, FLOOR + 1.5, -70], [2, FLOOR + 3.5, -70], 3);
  L.round(-2.5, -2.8, -71.5, 3.0, { h: 3.2, look: { top: 'sand', side: 'rock', underside: false } });
  L.coinRing(-2.5, -2.1, -71.5, 2.1, 6); L.friend('f3', -2.5, -2.8, -71.5); corals(-2.5, -71.5, 3, 1.4, -2.8);
  L.checkpoint('cp2', -3, FLOOR, -79, 0);
  corals(12, -64, 4, 2); corals(-6, -68, 3, 1.8); corals(4, -78, 4, 2.2); corals(-14, -60, 4, 2); litter(10, -70, 4, 2.5); litter(-6, -58, 4, 2.5); grass(0, -64, 8, 4); grass(-6, -76, 6, 3); grass(6, -82, 6, 3);
  L.critter('jellyfish', 12, -3.0, -66, { flying: true, color: 0xc77dff }); L.critter('jellyfish', -9, -3.4, -62, { flying: true, color: 0xff9ad5 });
  L.ent('fish', { id: 'fish3', x: -8, y: -3.2, z: -70, n: 10, r: 2.4 });

  // 5 ── the secret cave: a dark tunnel into a rock islet, coin stash and friend 4 at the end
  const cave = { x1: -25, x2: -10, z1: -87.5, z2: -76.5, mid: -82 };
  const rockLook = { color: 0x4a5566, tex: 'rock' };
  L.wall(-17.5, FLOOR, -86, 15, 7.5, 3, { look: rockLook });          // south wall  z -87.5 .. -84.5
  L.wall(-17.5, FLOOR, -78, 15, 7.5, 3, { look: rockLook });          // north wall  z -79.5 .. -76.5
  L.wall(-23.5, FLOOR, cave.mid, 3, 7.5, 11, { look: rockLook });     // back wall   x -25 .. -22
  L.deck(-17.5, 1.5, cave.mid, 15, 11, { h: 3.5, look: { top: 'sand', side: 'rock', underside: false } }); // roof (ceiling at -2), an islet above the water
  L.prop('palm', -16, 1.5, -80, { trunk: 3 }); L.prop('palm', -20, 1.5, -84.5, { trunk: 2.6, yaw: 2 }); L.prop('rock', -13, 1.5, -85, { r: 0.8 });
  L.coinLine([-11.5, FLOOR + 0.8, cave.mid], [-18, FLOOR + 0.8, cave.mid], 4); L.coinRing(-19.3, FLOOR + 0.7, -81.3, 1.4, 6);
  L.friend('f4', -20.6, FLOOR, -83.4);
  for (const z of [-84.1, -79.9]) for (let k = 0; k < 4; k++) L.prop('glowshroom', -12 - k * 2.8, FLOOR, z, { n: 3 });
  L.prop('anemone', -21, FLOOR, -80.2, { color: 0x7fe8ff }); L.prop('anemone', -14, FLOOR, -84, { color: 0xff9ad5 }); L.prop('glowshroom', -21.2, FLOOR, -83.8, { n: 2 });
  corals(-12, -88.5, 3, 1.4); corals(-11, -75.5, 3, 1.4); kelpPatch(-8, -78, 8, 2);
  L.cam({ x1: cave.x1, z1: cave.z1, x2: cave.x2, z2: cave.z2, dist: 6.5, pitch: 12, height: 1.1, fade: 1.5 });

  // 6 ── the deep trench: a long slow descent to clam 3 (friend 5), bubble vents bring Leo back up
  L.section('trench', -88, -120);
  L.checkpoint('cp3', 0, FLOOR, -92, 0);
  corals(-10, -94, 4, 2.4); corals(10, -94, 4, 2.4); litter(-11, -112, 5, 3); litter(11, -104, 5, 3); grass(0, -92, 6, 3); kelpPatch(-11, -100, 8, 2.5); kelpPatch(12, -116, 8, 2.5); kelpPatch(-12, -118, 6, 2);
  for (let k = 0; k < 12; k++) { const a = k * 0.62; L.coin(Math.cos(a) * 2.2, -7.2 - k * 0.85, -108 + Math.sin(a) * 2.2); }   // coin spiral down
  L.ent('clam', { id: 'clam3', x: 0, y: DEEP, z: -110, friend: 'f5', coins: 4, color: 0xffe6a8, yaw: 0.2 }); L.friend('f5', 0, DEEP + 0.4, -110).hidden = true;
  L.coinRing(0, DEEP + 0.7, -106, 2.6, 6);
  L.ent('current', { id: 'vent2', current: 'vent', x: 4.6, y: DEEP, z: -113, r: 1.8, h: 12.6 });
  L.ent('current', { id: 'vent3', current: 'vent', x: -4.6, y: DEEP, z: -103, r: 1.8, h: 12.6 });
  L.coinLine([4.6, DEEP + 2, -113], [4.6, DEEP + 10, -113], 5); L.coinLine([-4.6, DEEP + 2, -103], [-4.6, DEEP + 10, -103], 5);
  for (const [x, z] of [[-5, -98], [5, -118], [-5.5, -116], [5.5, -100]]) L.prop('glowshroom', x, DEEP, z, { n: 3 });
  corals(-4, -108, 3, 1.6, DEEP); corals(4, -104, 3, 1.6, DEEP); L.prop('anemone', 3, DEEP, -116, { color: 0x5ce0c8 }); L.prop('anemone', -3, DEEP, -100, { color: 0xc77dff });
  L.critter('jellyfish', -4.5, -13, -116, { flying: true, color: 0x9ff4ff }); L.coinRing(-4.5, -13, -116, 1.6, 4);
  L.ent('fish', { id: 'fish4', x: 0, y: -10, z: -108, n: 14, r: 3.4, speed: 0.4 });
  L.cam({ x: 0, z: -108, r: 12.5, dist: 13, pitch: 42, height: 1.4, fade: 3 });

  // 7 ── the beach: walk up the sand out of the water to the submarine
  L.section('beach', -120, -152);
  L.ramp(0, -130, 12, 16, -6.2, DRY, { yaw: Math.PI, h: 1.2 });   // z -138 .. -122, high end toward -Z
  L.deck(0, DRY, -143.5, 18, 11, { h: 7.2 });                      // dry shelf z -149 .. -138
  L.checkpoint('cp4', 0, DRY, -139.8, 0);
  L.goal(0, DRY, -143.5, { vx: 11.5, vy: -1.3, vz: 0.5, vyaw: 0.5 });
  L.tree('palm', -6, DRY, -146.5, { trunk: 3.4, coins: 3 }); L.tree('palm', 6.2, DRY, -147.2, { trunk: 3.0, coins: 3 }); L.bush(-7, DRY, -141);
  L.coinRing(0, DRY + 0.6, -143.5, 3.2, 8); L.coinLine([0, -4.5, -124], [0, -0.2, -134], 4);
  L.prop('shell', 3, DRY, -140.5, { yaw: 0.3 }); L.prop('starfish', -3.4, DRY, -141.2, { yaw: 1.2 }); L.prop('rock', 7.5, DRY, -142, { r: 0.7 }); L.prop('shell', -2, DRY, -146.6, { yaw: 2 });
  corals(-9, -126, 4, 2.4); corals(9, -128, 4, 2.4); litter(-7, -133, 4, 2); litter(8, -124, 4, 2); grass(-6, -124, 6, 3); grass(6, -134, 6, 3); kelpPatch(-14, -128, 10, 3); kelpPatch(14, -134, 10, 3);
  L.critter('jellyfish', -8, -3, -126, { flying: true, color: 0xffb3c7 });
  L.ent('fish', { id: 'fish5', x: 9, y: -3, z: -133, n: 12, r: 2.4 });
  L.cam({ x: 0, z: -143, r: 10, dist: 10, pitch: 32 });
  L.prop('kelpfield', 0, 0, 0, { strands: kelp });

  // ── route ───────────────────────────────────────────────────────────────
  L.at(0, DRY, 2.6);
  L.walk(0, -3.0); L.step('spin', { x: 3.4, y: DRY, z: -1.4 });
  L.step('swim', { x: 0, y: FLOOR, z: -21 });                       // down the beach into the lagoon
  L.step('clam', { id: 'clam1', x: -4.5, y: FLOOR, z: -17 });
  L.step('friend', { id: 'f1', x: 4.5, y: FLOOR, z: -21 });
  L.step('swim', { x: 0, y: FLOOR, z: -27 });
  L.step('checkpoint', { id: 'cp1', x: 0, y: FLOOR, z: -31 });
  L.step('current', { id: 'cur1', x: 0, y: FLOOR, z: -47 });
  L.step('current', { id: 'cur2', x: 13.5, y: FLOOR, z: -52 });
  L.step('swim', { x: 10, y: FLOOR, z: -58 });
  L.step('clam', { id: 'clam2', x: 8, y: FLOOR, z: -64 });
  L.step('friend', { id: 'f2', x: 8, y: FLOOR + 0.4, z: -64 });
  L.step('vent', { id: 'vent1', x: -2.5, y: -2.8, z: -71.5 });
  L.step('friend', { id: 'f3', x: -2.5, y: -2.8, z: -71.5 });
  L.step('swim', { x: -3, y: FLOOR, z: -76 }); L.step('wait', { s: 0.7 });   // settle onto the sand before the checkpoint
  L.step('checkpoint', { id: 'cp2', x: -3, y: FLOOR, z: -79 });
  L.detour(() => {
    L.step('swim', { x: -11.5, y: FLOOR, z: cave.mid }); L.step('swim', { x: -18.5, y: FLOOR, z: cave.mid });
    L.step('friend', { id: 'f4', x: -20.6, y: FLOOR, z: -83.4 });
    L.step('swim', { x: -11.5, y: FLOOR, z: cave.mid }); L.step('swim', { x: -7, y: FLOOR, z: -84 });
  });
  L.step('swim', { x: 0, y: FLOOR, z: -90 }); L.step('wait', { s: 0.7 });
  L.step('checkpoint', { id: 'cp3', x: 0, y: FLOOR, z: -92 });
  L.step('swim', { x: 0, y: DEEP, z: -108 });                        // the long descent
  L.step('clam', { id: 'clam3', x: 0, y: DEEP, z: -110 });
  L.step('friend', { id: 'f5', x: 0, y: DEEP + 0.4, z: -110 });
  L.step('vent', { id: 'vent2', x: 10, y: FLOOR, z: -113 });
  L.step('swim', { x: 9, y: FLOOR, z: -121 });
  L.step('swim', { x: 2, y: FLOOR, z: -124 });
  L.walk(0, -131, -3.0); L.walk(0, -139.8, DRY);                    // up the beach, out of the water
  L.step('checkpoint', { id: 'cp4', x: 0, y: DRY, z: -139.8 });
  L.step('goal', { x: 0, y: DRY, z: -143.5 });
  return L.build();
}

registerWorld({ id: 'reef', name: 'Bubble Reef', friends: 5, pieces: 0, vehicle: 'submarine', build: buildReefLevel });
