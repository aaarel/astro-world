// ───────────────────────────────────────────────────────────────────────────
// 04a_level_island.js — World 1 · Sunny Island (hand-built)
// The level runs "into the screen" along -Z. Heights: island 0 → mesa 2.2 → spiral hill 10.2.
// The Sponge suit detour (friend 6) branches east from the meadow mesa.
// ───────────────────────────────────────────────────────────────────────────
const THEME_ISLAND = {
  sky: { kind: 'sun', elevation: 42, azimuth: 150, turbidity: 2.6, rayleigh: 1.4, mie: 0.004, mieG: 0.8 },
  sun: { color: 0xfff1d6, intensity: 3.4 }, hemi: { sky: 0xbfe6ff, ground: 0x9fd36a, intensity: 0.9 }, rim: { color: 0x9fd8ff, intensity: 1.1 },
  fog: { color: 0xcfe9ff, near: 60, far: 220 }, exposure: 1.0,
  sea: { kind: 'water', level: -6, color: 0x2fa7d8, deep: 0x0f5e9c }, clouds: true, ambient: 'pollen',
  bloom: { strength: 0.5, radius: 0.6, threshold: 0.88 }, grade: { saturation: 1.12, contrast: 1.04, vignette: 0.22, tint: 0xfff6e8 },
  deck: { top: 'grass', side: 'dirt', topColor: 0x6fd05a, sideColor: 0x9a6a3c }, platformLook: 'grass',
};

function buildIslandLevel(world) {
  const L = new LevelBuilder(world, { theme: THEME_ISLAND });
  const r = rng.fork('island');
  const flowers = (x, z, n, rad) => { for (let i = 0; i < n; i++) L.prop('flower', x + r.range(-rad, rad), undefined, z + r.range(-rad, rad), { color: r.pick([0xff6b8a, 0xffd34d, 0xffffff, 0xc77dff]) }); };
  const tufts = (x, z, n, rad, y) => { for (let i = 0; i < n; i++) L.prop('grass', x + r.range(-rad, rad), y, z + r.range(-rad, rad), { n: 5 }); };
  const fixY = (y) => { for (const p of L.L.scenery) if (p.y === undefined) p.y = y; };

  // 1 ── arrival island ────────────────────────────────────────────────────
  L.section('arrival', 10, -7);
  L.round(0, 0, 0, 7, { h: 1.6 });
  L.pod(2.9, 0, 3.4, Math.PI, { start: [0, 0, 1.6] }); // the pod sits beside the start so it never hides Leo from the camera
  L.coinLine([0, 0.6, 1], [0, 0.6, -5], 5);
  L.crate(-3, 0, -1); L.crate(-3, 0, -3); L.crateStack(3, 0, -4, 2);
  L.buried('f1', 4.5, 0, 1.5, -Math.PI / 2);                 // friend #1 is buried: pull the wire next to the pod
  L.cable('coins1', -4.5, 0, -1, Math.PI / 2, 'coins', { coins: 12 }); // a coin cable
  L.tree('palm', -5.2, 0, -3.2, { trunk: 3.4, coins: 3 }); L.tree('round', 5.2, 0, 4.2, { coins: 3 });
  L.bush(-4.2, 0, 4.0); L.prop('rock', -6, 0, 1, { r: 0.7 }); L.prop('rock', 5.8, 0, -1.5, { r: 0.5 });
  L.pieceWall({ id: 'pw1', x: -4.6, y: 0, z: 1.6, yaw: Math.PI / 2, color: 0xd8c8a8, tex: 'bricks' });   // puzzle piece 1: a little garden wall by the start
  flowers(-2, 4, 6, 1.5); flowers(2.5, -1.5, 5, 1.2); tufts(0, 0, 10, 6, 0); fixY(0);
  L.cam({ x: 0, z: 0, r: 9, dist: 9.5, pitch: 30 });

  // 2 ── jumping lesson: steps 0.6, 1.2, then a 1.9 ledge ──────────────────
  L.section('lesson', -7, -25);
  L.deck(0, 0, -9.5, 8, 6, { h: 1.4 }); tufts(0, -9.5, 4, 3, 0);
  L.deck(0, 0.6, -14, 6, 3, { h: 2 }); L.deck(0, 1.2, -17, 6, 3, { h: 2.6 }); L.deck(0, 1.9, -21.5, 6, 6, { h: 3.3 });
  L.coin(-1.5, 1.2, -14); L.coin(1.5, 1.2, -14); L.coin(-1.5, 1.8, -17); L.coin(1.5, 1.8, -17); L.coinLine([-2, 2.5, -21.5], [2, 2.5, -21.5], 3);
  L.prop('sign', 2.6, 0, -8, { yaw: 0.4 }); flowers(-2.5, -9.5, 3, 0.8); flowers(2.5, -21, 3, 0.8); fixY(1.9);

  // 3 ── first hop: a 2.0 gap with a coin arc ─────────────────────────────
  L.section('hop', -25, -32);
  L.deck(0, 1.9, -29.5, 6, 6, { h: 3.3 });

  // 4 ── mushroom island: bounce up to the tree top (friend 2) ─────────────
  L.section('mushroom', -32, -42);
  L.round(0, 1.9, -37, 5, { h: 3.2 });
  L.ent('bouncer', { id: 'shroom1', x: -1.5, y: 1.9, z: -36.5, bouncer: 'mushroom', r: 1.2, top: 0.9, height: 3.6, color: 0xff5c5c });
  L.tree('round', 3, 1.9, -38.5, { trunk: 3.8, scale: 1.1, coins: 3, r: 0.5 });
  L.round(3, 6.4, -38.5, 1.7, { h: 0.9, look: { top: 'leaves', side: 'leaves', topColor: 0x5fc24a, sideColor: 0x4fae3c, underside: false } });
  L.friend('f2', 3, 6.4, -38.5);
  L.coinArc([-1.5, 3.2, -36.5], [3, 7.0, -38.5], 4, 1.4);
  L.prop('rock', -4, 1.9, -39.5, { r: 0.6 }); flowers(0.5, -34, 4, 1.2); tufts(-2, -39, 5, 2, 1.9); fixY(1.9);

  // 5 ── meadow mesa: checkpoint 1, critters, bushes (friend 3), toys ──────
  L.section('meadow', -42, -58);
  L.deck(0, 2.2, -50, 18, 16, { h: 4 });
  L.checkpoint('cp1', 0, 2.2, -44.5, 0);
  L.critter('blob', -4, 2.2, -50); L.critter('blob', 4, 2.2, -52.5); L.critter('blob', 1, 2.2, -55.5);
  L.bush(-6, 2.2, -54, { friend: 'f3' }); L.friend('f3', -6, 2.2, -54).hidden = true;
  L.bush(6.5, 2.2, -56); L.bush(-7, 2.2, -48.5); L.bush(7, 2.2, -49);
  L.tree('round', -7.5, 2.2, -44, { coins: 3 }); L.tree('cherry', 7.5, 2.2, -56.5, { coins: 3 });
  L.ent('ball', { x: 5, y: 2.2, z: -46 }); L.prop('toyblocks', -6, 2.2, -45, { n: 5 });
  L.pieceWall({ id: 'pw2', x: -3.2, y: 2.2, z: -44.6, floor: true, color: 0xb98a52, tex: 'planks' });   // puzzle piece 2: a trapdoor in the meadow
  L.prop('fence', -8.3, 2.2, -50, { len: 10, yaw: Math.PI / 2 }); L.prop('fence', 8.3, 2.2, -47, { len: 5, yaw: Math.PI / 2 });
  L.coinRing(0, 2.8, -50, 3.2, 8); L.coinLine([-3, 2.8, -56], [3, 2.8, -56], 4);
  flowers(-4, -46, 6, 2); flowers(4, -55, 6, 2); tufts(0, -50, 16, 7.5, 2.2); fixY(2.2);
  L.prop('house', -13, 1.2, -60, { w: 3.2, h: 3, d: 3, yaw: 0.6, color: 0xfff0d8, roof: 0xff6b6b });
  L.prop('rock', -12.5, 0.8, -58, { r: 1.2 }); L.deck(-13, 1.2, -60, 7, 7, { h: 3, look: { underside: true } });

  // 5b ── Sponge detour (branches +x from the mesa): the sponge pedestal in a little garden, a puddle to soak in,
  //      a big weight pad that only a soaked (heavy) Leo can press — it builds the rope bridge to the seed terrace —
  //      then three squirts (one soak = three) grow a stair of giant flowers up to friend 6. Back over the bridge,
  //      the suit-off pad sits on the connector so the suit always comes off on the way out.
  L.section('garden', -59, -45, { box: { x1: 9, z1: -59, x2: 38, z2: -45 } });
  const GY = 2.2, SEEDS = [[30.8, -56.0, 1.2], [34.3, -56.3, 2.4], [35.2, -52.6, 3.6]];
  L.deck(11, GY, -55, 4, 3, { h: 4 });                                               // connector x 9..13, z -56.5..-53.5 (the mesa edge at z -50 stays open)
  L.deck(19, GY, -52, 12, 12, { h: 4 });                                             // garden x 13..25, z -58..-46
  L.deck(33, GY, -54.3, 8, 7.4, { h: 4, look: { top: 'grass', side: 'dirt', topColor: 0x7fd36a } });  // seed terrace x 29..37, z -58..-50.6
  L.suit('suit_sponge', 'sponge', 15.5, GY, -48.5);
  L.puddle('puddle1', 16, GY, -54, 1.4); L.puddle('puddle2', 36.2, GY, -51.6, 0.9);
  L.weightpad('wpad1', 21, GY, -49.5, 1.2, 'sp_bridge');
  L.ent('bridge', { id: 'sp_bridge', bridge: 'rope', from: [25, GY, -52], to: [29, GY, -52], w: 2.4 });
  L.coinLine([25.6, GY + 0.6, -52], [28.4, GY + 0.6, -52], 3);
  for (const [k, [x, z, h]] of SEEDS.entries()) L.seedpad('seed' + (k + 1), x, GY, z, h, { grow: k === 1 ? 'beanleaf' : 'flower', color: [0xff6b8a, 0x6fd05a, 0xc77dff][k], r: 1.3 });
  L.friend('f6', SEEDS[2][0], GY + SEEDS[2][2], SEEDS[2][1]); L.coinRing(SEEDS[2][0], GY + SEEDS[2][2] + 0.7, SEEDS[2][1], 1.8, 6);
  L.suitoff(11, GY, -55, 1.0);
  L.prop('fence', 13.2, GY, -46.2, { len: 11, yaw: 0 }); L.prop('fence', 19, GY, -57.8, { len: 10, yaw: 0 });
  L.tree('round', 23, GY, -56.5, { coins: 3 }); L.bush(14, GY, -57); L.prop('rock', 24.2, GY, -47.2, { r: 0.6 }); L.prop('sign', 13.6, GY, -49.6, { yaw: 1.2 });
  L.prop('toyblocks', 36.6, GY, -57.2, { n: 4 }); L.prop('rock', 29.6, GY, -51.3, { r: 0.5 });
  flowers(18, -56, 5, 1.6); flowers(32.5, -51.5, 3, 0.8); tufts(19, -52, 10, 5, GY); tufts(33, -52.5, 5, 3, GY); fixY(GY);
  L.openBetween([SEEDS[2][0], GY + SEEDS[2][2], SEEDS[2][1]], [36, GY, -55.5], 0.8); // the drop off the top flower back onto the terrace
  L.cam({ x1: 12, z1: -59, x2: 38, z2: -45, dist: 11, pitch: 36, fade: 2 });

  // 6 ── moving platform across a 12 gap ───────────────────────────────────
  L.section('ride', -58, -72);
  L.ent('mover', { id: 'mover1', from: [0, 2.2, -59.5], to: [0, 2.2, -70.5], w: 3, d: 3, h: 0.5, speed: CONFIG.platforms.move, pause: CONFIG.platforms.endPause, look: 'grass' });
  L.coinLine([0, 2.9, -61], [0, 2.9, -69], 5);
  L.openBox(-1.6, -72.5, 1.6, -57.5);
  L.deck(0, 2.2, -75, 6, 6, { h: 4 }); flowers(0, -75, 4, 1.5); fixY(2.2);

  // 7 ── hover gap of 5.0 with a floating coin line ────────────────────────
  L.section('hover', -72, -87);
  L.coinLine([0, 4.2, -79], [0, 4.0, -83], 4);
  L.deck(0, 2.2, -86, 6, 6, { h: 4 }); fixY(2.2);

  // 8 ── checkpoint 2 island and the ramp down to the secret cove (friend 4)
  L.section('cove', -87, -100);
  L.round(0, 2.2, -93, 6, { h: 4 });
  L.checkpoint('cp2', 0, 2.2, -91.5, 0);
  L.tree('palm', -4, 2.2, -95.5, { trunk: 3.6, coins: 3 }); L.bush(3.5, 2.2, -96.5); tufts(0, -93, 6, 4, 2.2); flowers(-2, -90, 4, 1.2); fixY(2.2);
  L.ramp(9.5, -93, 3.2, 7, 2.2, -1.0, { yaw: Math.PI / 2, h: 0.9, look: { top: 'planks', side: 'planks', topColor: 0xd9a066, sideColor: 0xb98a52 } });
  L.deck(17, -1.0, -93, 8, 8, { h: 3, look: { top: 'sand', side: 'rock', topColor: 0xf2dfae, sideColor: 0x8a8798 } });
  L.friend('f4', 19, -1.0, -95.5); L.coinRing(17, -0.4, -92.5, 2.4, 8);
  L.pieceWall({ id: 'pw3', x: 20.6, y: -1.0, z: -93.5, yaw: Math.PI / 2, color: 0x8a8798, tex: 'rock' });   // puzzle piece 3: a rock slab in the cove
  L.tree('palm', 14, -1.0, -96.5, { trunk: 3.2, coins: 3 }); L.prop('rock', 20, -1.0, -90, { r: 0.9 }); L.prop('rock', 13.5, -1.0, -89.8, { r: 0.6 });
  L.cam({ x: 17, z: -93, r: 7.5, dist: 8.5, pitch: 36, fade: 3 });

  // 9 ── spiral hill: 8 steps (3 slow discs), crate tower with friend 5 on top
  L.section('spiral', -100, -112);
  const cx = 0, cz = -108, R = 6; const stepPos = [];
  for (let k = 0; k < 8; k++) {
    const a = M.deg(k * 40); const x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R, top = 3.2 + k;
    stepPos.push([x, top, z]);
    if (k === 2 || k === 4 || k === 6) L.ent('disc', { id: 'disc' + k, x, y: top, z, r: 1.8, h: 0.6, spin: CONFIG.platforms.discSpin * (k === 4 ? -1 : 1), look: 'grass' });
    else L.round(x, top, z, 1.6, { h: 1.2, look: { underside: true } });
    if (k % 2 === 1) L.coin(x, top + 0.7, z);
  }
  L.round(cx, 10.2, cz, 3.6, { h: 12, look: { underside: false, side: 'rock', sideColor: 0x7a7488 } });
  L.crateStack(cx, 10.2, cz, 3, { friend: 'f5' });
  L.coinRing(cx, 10.9, cz, 2.6, 6);
  L.cam({ x: cx, z: cz, rIn: 4.3, rOut: 8.6, orbit: true, dist: 9, pitch: 28, sector: [M.deg(-20), M.deg(300)] });
  // the long ramp down to the rocket island
  const dir = [-20 - cx, -90 - cz]; const dl = Math.hypot(dir[0], dir[1]); dir[0] /= dl; dir[1] /= dl;
  const rStart = 3.6, rEnd = dl - 7; const mid = (rStart + rEnd) / 2;
  L.ramp(cx + dir[0] * mid, cz + dir[1] * mid, 3.2, rEnd - rStart, 10.2, 2.2, { yaw: Math.atan2(dir[0], dir[1]), h: 0.9, look: { top: 'planks', side: 'planks', topColor: 0xd9a066, sideColor: 0xb98a52 } });
  const rampEnd = [cx + dir[0] * rEnd, cz + dir[1] * rEnd];

  // 10 ── rocket island: checkpoint 3, the glowing pad and the rocket ──────
  L.section('rocket', -112, -140, { box: { x: -20, z: -90, r: 9 } });
  L.round(-20, 2.2, -90, 7, { h: 4.5 });
  L.checkpoint('cp3', -16.5, 2.2, -93, M.deg(-45));
  L.goal(-20, 2.2, -89, { vz: -4.5, vx: -1.5 });
  L.tree('round', -25, 2.2, -94, { coins: 3 }); L.bush(-24.5, 2.2, -85.5); L.prop('lamp', -15.5, 2.2, -88, { color: 0xfff0b0 }); L.prop('lamp', -24, 2.2, -88, { color: 0xfff0b0 });
  flowers(-20, -94, 5, 2); tufts(-20, -90, 8, 5, 2.2); fixY(2.2);
  L.cam({ x: -20, z: -90, r: 9, dist: 10, pitch: 34 });
  // distant decoration islands (visual only)
  for (let i = 0; i < 7; i++) { const a = r.range(0, M.TAU), d = r.range(40, 90); const x = Math.cos(a) * d, z = -60 + Math.sin(a) * d; L.prop('round', x, r.range(-2, 6), z, { r: r.range(3, 7), h: 3, kind: 'round' }); L.prop('round', x, r.range(-2, 6), z, { r: 0.1, h: 0.1 }); }

  // ── route ───────────────────────────────────────────────────────────────
  L.at(0, 0, 1.6);
  L.walk(0, -5); L.step('spin', { x: -3, y: 0, z: -2 }); L.step('cable', { id: 'coins1', x: -3, y: 0, z: -1 }); L.step('cable', { id: 'wire_f1', x: 3, y: 0, z: 1.5 }); L.step('friend', { id: 'f1', x: 4.5, y: 0, z: 1.5 });
  L.step('piecewall', { id: 'pw1', x: -3.3, y: 0, z: 1.6 });
  L.walk(0, -9.5); L.walk(0, -12.0); L.hopTo(0, 0.6, -14, { coins: false }); L.hopTo(0, 1.2, -17, { coins: false }); L.hopTo(0, 1.9, -20, { coins: false });
  L.walk(0, -24.0); L.hopTo(0, 1.9, -27.5, { n: 5, arcH: 1.6 });
  L.walk(0, -33.5); L.walk(-1.5, -35.2);
  L.step('bounce', { id: 'shroom1', x: 3, y: 6.4, z: -38.5 }); L.openBetween([-1.5, 1.9, -36.5], [3, 6.4, -38.5], 1.6);
  L.step('friend', { id: 'f2', x: 3, y: 6.4, z: -38.5 });
  L.open(3, -40.6, 1.8); L.drop(1.5, 1.9, -41.2); L.walk(0, -43.0); L.step('checkpoint', { id: 'cp1', x: 0, y: 2.2, z: -44.5 });
  L.step('piecewall', { id: 'pw2', x: -3.2, y: 2.2, z: -44.6 });
  L.walk(-4, -50.5); L.walk(-6, -52.5); L.step('spin', { x: -6, y: 2.2, z: -54 }); L.step('friend', { id: 'f3', x: -6, y: 2.2, z: -54 });
  L.detour(() => { // Sponge: pedestal → soak → heavy on the weight pad (bridge) → three squirts grow the flower stair → friend 6 → suit off
    L.walk(0, -55); L.walk(8.5, -55); L.walk(13.5, -53); L.step('suit', { id: 'suit_sponge', kind: 'sponge', x: 15.5, y: GY, z: -48.5 });
    L.step('soak', { id: 'puddle1', x: 16, y: GY, z: -54 });
    L.step('press', { id: 'wpad1', x: 21, y: GY, z: -49.5 });
    L.walk(24, -52); L.walk(27, -52); L.walk(30, -53);
    L.step('squirt', { id: 'seed1', x: 30, y: GY, z: -53 });
    L.step('squirt', { id: 'seed2', x: 31.5, y: GY, z: -53.5 });
    L.step('squirt', { id: 'seed3', x: 32.5, y: GY, z: -52.6 });
    L.walk(29.8, -53.5);
    for (const [k, [x, z, h]] of SEEDS.entries()) L.step('seedhop', { id: 'seed' + (k + 1), x, y: GY + h, z });
    L.step('friend', { id: 'f6', x: SEEDS[2][0], y: GY + SEEDS[2][2], z: SEEDS[2][1] });
    L.drop(36, GY, -55.5);
    L.walk(33, -52); L.walk(30, -52); L.walk(27, -52); L.walk(24, -52); L.walk(14, -54.5); L.step('suitoff', { x: 11, y: GY, z: -55 });
    L.walk(8.5, -55); L.walk(3, -55);
  });
  L.walk(0, -56); L.walk(0, -57.6);
  L.step('mover', { id: 'mover1', x: 0, y: 2.2, z: -73.5, board: [0, 2.2, -59.5], exit: [0, 2.2, -70.5] });
  L.walk(0, -77.3); L.hopTo(0, 2.2, -84.2, { hover: true, coins: false, pad: 2 });
  L.walk(0, -91.5); L.step('checkpoint', { id: 'cp2', x: 0, y: 2.2, z: -91.5 });
  L.detour(() => { L.walk(5, -93); L.walk(13.6, -93, -1.0); L.step('friend', { id: 'f4', x: 19, y: -1.0, z: -95.5 }); L.step('piecewall', { id: 'pw3', x: 19.3, y: -1.0, z: -93.5 }); L.walk(13.6, -93, -1.0); L.walk(5, -93, 2.2); });
  L.walk(0, -98.6);
  for (let k = 0; k < 8; k++) { const [x, y, z] = stepPos[k]; L.hopTo(x, y, z, { coins: false, pad: 1.4 }); }
  { const a = M.deg(7 * 40); L.hopTo(cx + Math.sin(a) * 2.0, 10.2, cz + Math.cos(a) * 2.0, { coins: false, pad: 1.4 }); }
  L.step('spin', { x: cx, y: 10.2, z: cz }); L.step('friend', { id: 'f5', x: cx, y: 10.2, z: cz });
  L.walk(cx + dir[0] * 3.0, cz + dir[1] * 3.0); L.walk(rampEnd[0] + dir[0] * 1.5, rampEnd[1] + dir[1] * 1.5, 2.2);
  L.step('checkpoint', { id: 'cp3', x: -16.5, y: 2.2, z: -93 }); L.step('goal', { x: -20, y: 2.2, z: -89 });
  return L.build();
}

registerWorld({ id: 'island', name: 'Sunny Island', friends: 6, pieces: 3, vehicle: 'rocket', build: buildIslandLevel });
