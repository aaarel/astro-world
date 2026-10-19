// ───────────────────────────────────────────────────────────────────────────
// 04c_level_station.js — World 3 · Starlight Station (hand-built)
// A space station among the stars, a notch harder than Sunny Island. The level runs
// "into the screen" along -Z: dock 0 → walkway steps 1.4 → conveyor run → laser corridor
// → crystal garden → shuttle → lift up to 6.4 → button + light bridge → low-gravity hall
// (gravity ×0.42) → ramp down to 3.4 → warp tube → teleporter to a secret ledge (7.4)
// → shuttle → starship pad. Side detour after the belts: the Spring Fists suit (targets, a light bridge,
// two grapple rings, friend 10 in a dome). 10 friends, 4 checkpoints, hazards only bump (lasers count zaps).
// ───────────────────────────────────────────────────────────────────────────
const THEME_STATION = {
  sky: { kind: 'gradient', top: 0x050a24, horizon: 0x1a2a66, bottom: 0x02030c, stars: true, nebula: [0x3a2a8a, 0x1a6a9a] },
  sun: { color: 0xeef4ff, intensity: 2.6 }, hemi: { sky: 0x3a4a9a, ground: 0x12162a, intensity: 0.75 }, rim: { color: 0x66e6ff, intensity: 1.4 },
  fog: { color: 0x0a1030, near: 90, far: 320 }, exposure: 1.05,
  sea: null, clouds: false, ambient: 'sparkles',
  bloom: { strength: 0.7, radius: 0.6, threshold: 0.8 }, grade: { saturation: 1.05, contrast: 1.06, vignette: 0.28, tint: 0xece4ff },
  deck: { top: 'metal', side: 'brushed', topColor: 0xd8dde8, sideColor: 0x6a7390, underside: false }, platformLook: 'metal',
};

function buildStationLevel(world) {
  const L = new LevelBuilder(world, { theme: THEME_STATION });
  const r = rng.fork('station'); const S = CONFIG.space; const C = STATION_COLORS;
  // station-flavoured terrain helpers (own scenery kinds: neon trim, portholes, pipes underneath)
  const deck = (x, top, z, w, d, o = {}) => L.deck(x, top, z, w, d, Object.assign({ kind: 'sdeck', h: 1.6 }, o));
  const pad = (x, top, z, rad, o = {}) => L.round(x, top, z, rad, Object.assign({ kind: 'sround', h: 2.0 }, o));
  const wall = (x, y, z, w, h, d, o = {}) => { const c = L.wall(x, y, z, w, h, d, Object.assign({ kind: 'swall' }, o)); c.camIgnore = true; return c; };
  const plain = { look: { portholes: false } };

  // 1 ── arrival dock: a round hub with the pod, friend 1 and the first toys ──
  L.section('dock', 10, -7);
  pad(0, 0, 0, 7, { h: 2.4 });
  L.pod(0, 0, 3.5, Math.PI);
  L.coinLine([0, 0.6, 1], [0, 0.6, -5], 5);
  L.friend('f1', 4.3, 0, 1.2);
  L.crateStack(-3.5, 0, -3, 2); L.crate(-4.6, 0, -1.2);
  L.prop('canister', 3.8, 0, -4.2, { color: C.amber }); L.prop('canister', 4.7, 0, -3.2, { color: C.neon, scale: 0.85 });
  L.prop('antenna', -5.6, 0, 1.8, { h: 4.5 }); L.prop('dish', 5.4, 0, 4.0, { yaw: -0.6 }); L.prop('solar', -4.8, 0, 4.6, { yaw: 0.5 });
  L.ent('panel', { x: -2.2, y: 0, z: 5.4, yaw: Math.PI }); L.prop('neonsign', 2.6, 0, -5.8, { shape: 'arrow', yaw: Math.PI / 2, color: C.neon });
  L.cam({ x: 0, z: 0, r: 9, dist: 9.5, pitch: 30 });

  // 2 ── walkway and the step lesson: 0 → 0.7 → 1.4, then a 2.0 gap ─────────
  L.section('walkway', -7, -29);
  deck(0, 0, -11, 6, 8);
  deck(0, 0.7, -16.5, 6, 3, { h: 2.3 }); deck(0, 1.4, -19.5, 6, 3, { h: 3 }); deck(0, 1.4, -24, 6, 6, { h: 3 });
  L.coin(-1.5, 1.3, -16.5); L.coin(1.5, 1.3, -16.5); L.coin(-1.5, 2.0, -19.5); L.coin(1.5, 2.0, -19.5); L.coinLine([-2, 2.0, -24], [2, 2.0, -24], 3);
  L.prop('pipe', -3.15, -0.5, -11, { dir: 'z', len: 7.6 }); L.prop('pipe', 3.15, -0.5, -11, { dir: 'z', len: 7.6, color: C.amber });
  L.prop('canister', 2.4, 0, -9, { color: C.violet, scale: 0.9 }); L.prop('neonsign', -2.6, 1.4, -26.4, { shape: 'ring', color: C.magenta });
  L.prop('pipe', 3.15, 0.6, -24, { dir: 'z', len: 5.6 });

  // 3 ── conveyor run: forward, backward (run harder!), forward ──────────────
  L.section('belts', -29, -60);
  deck(0, 1.4, -31, 6, 4, { h: 3 });
  L.ent('conveyor', { id: 'belt1', x: 0, y: 1.4, z: -37, w: 6, d: 8, h: 2.4, yaw: Math.PI, speed: S.conveyor, look: 'station' });
  deck(0, 1.4, -42.5, 6, 3, { h: 3 });
  L.ent('conveyor', { id: 'belt2', x: 0, y: 1.4, z: -47, w: 6, d: 6, h: 2.4, yaw: Math.PI, reverse: true, speed: 1.8, look: 'station' });
  deck(0, 1.4, -51.5, 6, 3, { h: 3 });
  L.ent('conveyor', { id: 'belt3', x: 0, y: 1.4, z: -56.5, w: 6, d: 7, h: 2.4, yaw: Math.PI, speed: S.conveyor, look: 'station' });
  L.coinLine([0, 2.0, -34], [0, 2.0, -40], 4); L.coinLine([-1.6, 2.0, -45], [-1.6, 2.0, -49], 3); L.coinLine([1.6, 2.0, -45], [1.6, 2.0, -49], 3); L.coinLine([0, 2.0, -54], [0, 2.0, -59], 4);
  L.prop('neonsign', 2.7, 1.4, -42.5, { shape: 'arrow', yaw: Math.PI / 2, color: C.amber }); L.prop('neonsign', -2.7, 1.4, -51.5, { shape: 'arrow', yaw: Math.PI / 2, color: C.amber });

  // 4 ── plaza: friend 2 at the end of the belts, a UFO, checkpoint 1 before the lasers
  L.section('plaza', -60, -70);
  deck(0, 1.4, -65, 10, 10, { h: 3 });
  L.friend('f2', 2.5, 1.4, -64.5);
  L.crateStack(-3.6, 1.4, -62.5, 2); L.crate(-4.2, 1.4, -64.3);
  L.critter('ufo', -3, 1.4, -68.5, { flying: true, color: 0x9fe0ff, patrol: 1.2 });
  L.checkpoint('cp1', 0, 1.4, -68.2, 0);
  L.coinRing(0, 2.0, -64, 2.6, 6);
  L.pieceWall({ id: 'pw1', x: 3.8, y: 1.4, z: -66.6, yaw: Math.PI / 2, color: 0x8a94b0, tex: 'metal' });   // puzzle piece 1: a bulkhead plate on the plaza
  L.prop('solar', 4.4, 1.4, -68.6, { yaw: 0.6 }); L.prop('antenna', -4.4, 1.4, -61, { h: 3.6 }); L.ent('panel', { x: 4.3, y: 1.4, z: -61.4, yaw: -Math.PI / 2 });
  L.cam({ x: 0, z: -65, r: 7, dist: 9.5, pitch: 32 });

  // 4b ── Spring Fists detour (branches +x from the plaza at z −64): the fists pedestal on a side deck,
  // a target that builds a light bridge over a 6 m void, a target that opens a dome with friend 10,
  // two grapple rings across 6 m / 6.5 m voids, a coin ring, the suit-off pad and a teleporter home.
  L.section('fistway', -72, -56, { box: { x1: 5, z1: -72, x2: 50, z2: -56 } });
  const S0 = [8.5, 1.4, -64], S1 = [20.5, 1.4, -64], S2 = [32, 1.4, -64], S3 = [44.5, 1.4, -64];
  deck(S0[0], 1.4, S0[2], 7, 6, { h: 3 });                        // x 5..12
  deck(S1[0], 1.4, S1[2], 5, 8, { h: 3 });                        // x 18..23  (void 6.0, light bridge)
  deck(S2[0], 1.4, S2[2], 6, 6, { h: 3 });                        // x 29..35  (void 6.0, ring 1)
  deck(S3[0], 1.4, S3[2], 6, 6, { h: 3 });                        // x 41.5..47.5 (void 6.5, ring 2)
  pad(15.5, 1.0, -66.6, 1.0, { h: 1.6, look: { neon: C.amber } }); // the bridge target's little pillar beside the void
  L.suit('suit_fists', 'fists', 8.5, 1.4, -66.2);
  L.target('tgt_bridge', 15.5, 1.0, -66.6, M.deg(-60), 'bridge', 'fbridge', { color: C.amber });
  L.ent('bridge', { id: 'fbridge', bridge: 'light', from: [12, 1.4, -64], to: [18, 1.4, -64], w: 2.6 });
  L.target('tgt_dome', 22.0, 1.4, -67.2, M.deg(-30), 'friend', 'dome1', { color: C.magenta });
  L.dome('dome1', 20.0, 1.4, -60.8, 'f10', { color: 0x9fe0ff }); L.friend('f10', 20.0, 1.4, -60.8).hidden = true;
  L.grapple('ring1', 30.0, 2.9, -64, -Math.PI / 2); L.grapple('ring2', 42.5, 2.9, -64, -Math.PI / 2);
  L.coinRing(S3[0], 2.0, S3[2], 2.0, 6); L.coinLine([13, 2.0, -64], [17, 2.0, -64], 3); L.coinLine([24, 2.6, -64], [29, 2.6, -64], 4); L.coinLine([36, 2.6, -64], [41, 2.6, -64], 4);
  L.suitoff(45.5, 1.4, -61.8, 1.0);
  L.ent('tele', { id: 'tele3', x: 46.2, y: 1.4, z: -66.2, to: [1.0, 1.4, -66.4], facing: Math.PI, look: 'station' });
  L.openBetween(S1, S2, 1.6); L.openBetween(S2, S3, 1.6);
  L.prop('neonsign', 11.2, 1.4, -61.4, { shape: 'arrow', yaw: Math.PI / 2, color: C.neon }); L.prop('canister', 6.4, 1.4, -61.6, { color: C.violet, scale: 0.85 });
  L.prop('antenna', 33.5, 1.4, -66.6, { h: 3.2 }); L.prop('solar', 47.0, 1.4, -62.0, { yaw: 0.9 }); L.prop('neonsign', 43.0, 1.4, -61.6, { shape: 'ring', color: C.magenta });
  L.prop('pipe', 32, 0.4, -67.2, { dir: 'x', len: 5.6, color: C.amber });
  L.cam({ x1: 5, z1: -72, x2: 50, z2: -56, dist: 11, pitch: 34, fade: 2 });

  // 5 ── laser corridor: three blinking gates, low beams to jump over (walls keep Leo inside)
  L.section('lasers', -70, -94);
  deck(0, 1.4, -82, 6, 24, Object.assign({ h: 3 }, plain));
  wall(-3.25, 1.4, -82, 0.5, 0.8, 24); wall(3.25, 1.4, -82, 0.5, 0.8, 24);
  for (const [k, z, phase] of [[1, -75, 0], [2, -82, 1.15], [3, -89, 2.3]]) L.ent('laser', { id: 'gate' + k, x: 0, y: 1.4, z, w: 6, yaw: 0, phase, style: 'station' });
  L.coin(0, 2.0, -78.5); L.coin(0, 2.0, -85.5); L.coinLine([-1.5, 2.0, -92], [1.5, 2.0, -92], 3);
  L.prop('pipe', -3.25, 2.5, -78.5, { dir: 'z', len: 6, r: 0.12 }); L.prop('pipe', 3.25, 2.5, -85.5, { dir: 'z', len: 6, r: 0.12, color: C.amber });
  L.cam({ x1: -5, z1: -94, x2: 5, z2: -70, dist: 10, pitch: 36 });

  // 6 ── crystal garden: checkpoint 2, friend 3 hidden in a crystal bush, an alien ─
  L.section('garden', -94, -106);
  deck(0, 1.4, -100, 10, 12, { h: 3 });
  L.checkpoint('cp2', 0, 1.4, -96, 0);
  L.bush(-3.4, 1.4, -99.5, { friend: 'f3', crystal: true, color: 0x9fe0ff }); L.friend('f3', -3.4, 1.4, -99.5).hidden = true;
  L.bush(3.6, 1.4, -98, { crystal: true, color: 0xd08dff }); L.bush(-3.2, 1.4, -103.5, { crystal: true, color: 0x7dffd6 }); L.bush(3.4, 1.4, -101.5, { crystal: true, color: 0xff9ad5 });
  L.critter('alien', 4, 1.4, -104.5, { patrol: 1.2, color: 0x9dff5c });
  L.pieceWall({ id: 'pw2', x: 0, y: 1.4, z: -104.5, floor: true, color: 0x6a7390, tex: 'metal' });   // puzzle piece 2: a floor hatch in the crystal garden
  L.coinRing(0, 2.0, -100.5, 2.2, 6);
  L.prop('canister', 4.4, 1.4, -95.4, { color: C.magenta, scale: 0.9 }); L.prop('dish', -4.4, 1.4, -95.3, { yaw: 0.8 });

  // 7 ── shuttle across the void (a fast mover) ──────────────────────────────
  L.section('shuttle', -106, -123);
  L.ent('mover', { id: 'shuttle1', from: [0, 1.4, -107.5], to: [0, 1.4, -121.5], w: 3, d: 3, h: 0.6, speed: S.mover, pause: CONFIG.platforms.endPause, look: 'metal' });
  L.coinLine([0, 2.1, -110], [0, 2.1, -119], 4);

  // 8 ── lift up to the upper deck ─────────────────────────────────────────
  L.section('lift', -123, -132);
  deck(0, 1.4, -126, 6, 6, { h: 3 });
  L.ent('lift', { id: 'lift1', from: [0, 1.4, -130.5], to: [0, 6.4, -130.5], w: 3, d: 3, h: 0.6, speed: S.lift, pause: CONFIG.platforms.endPause, look: 'metal' });
  L.coinLine([1.0, 2.6, -130.5], [1.0, 5.8, -130.5], 4);
  for (const s of [-1, 1]) { L.prop('pillar', s * 2.0, 1.4, -130.5, { h: 5.6, r: 0.16, color: 0xc8d4e8 }); L.prop('pipe', s * 2.4, 4.2, -130.5, { dir: 'y', len: 5.2, r: 0.1, color: s > 0 ? C.amber : undefined }); }
  L.prop('canister', -2.3, 1.4, -124.4, { color: C.neon, scale: 0.8 });

  // 9 ── upper deck: friend 4 on a crate tower, the button that builds the light bridge
  L.section('upper', -132, -154);
  deck(0, 6.4, -138, 8, 12, { h: 3 });
  L.crateStack(-2.6, 6.4, -136, 3, { friend: 'f4' });
  L.ent('button', { id: 'btn1', x: 0, y: 6.4, z: -142, target: 'bridge1', look: 'station' });
  L.ent('bridge', { id: 'bridge1', bridge: 'light', from: [0, 6.4, -144], to: [0, 6.4, -154], w: 2.6 });
  L.coinLine([0, 7.0, -145.5], [0, 7.0, -152.5], 4);
  L.ent('panel', { x: 3.4, y: 6.4, z: -134.5, yaw: -Math.PI / 2 }); L.prop('solar', 3.4, 6.4, -140.5, { yaw: -0.7 }); L.prop('antenna', -3.5, 6.4, -142.5, { h: 3.6 }); L.prop('neonsign', 2.6, 6.4, -143.2, { shape: 'tri', color: C.amber });
  L.cam({ x: 0, z: -138, r: 7, dist: 10, pitch: 34 });

  // 10 ── low-gravity hall: gravity ×0.42, floaty jumps onto two blocks, friend 5 up high
  L.section('lowgrav', -154, -178);
  const HALL = { x1: -8, z1: -178, x2: 8, z2: -154, y: 6.4 };
  deck(0, 6.4, -166, 16, 24, Object.assign({ h: 3.2 }, plain));
  const glass = { look: { glass: true } };
  wall(-8.25, 6.4, -166, 0.5, 4.2, 24, glass); wall(8.25, 6.4, -166, 0.5, 4.2, 24, glass);
  wall(-5.25, 6.4, -153.75, 6.5, 4.2, 0.5, glass); wall(5.25, 6.4, -153.75, 6.5, 4.2, 0.5, glass);   // entrance: gap for the bridge
  wall(-5.35, 6.4, -178.25, 6.3, 4.2, 0.5, glass); wall(5.35, 6.4, -178.25, 6.3, 4.2, 0.5, glass);   // exit: gap for the ramp
  deck(-3, 8.8, -161, 4, 4, { h: 2.4, look: { portholes: false, underside: false, neon: C.violet } });       // block A (+2.4)
  deck(3, 11.0, -166.5, 4, 4, { h: 4.6, look: { portholes: false, underside: false, neon: C.magenta } });   // block B (+4.6)
  L.friend('f5', 3, 11.0, -166.5);
  L.ent('lowgrav', Object.assign({ id: 'hall1', h: 7, n: 26 }, HALL));
  L.L.gravityZones = [{ x1: HALL.x1 - 0.3, z1: HALL.z1 - 0.3, x2: HALL.x2 + 0.3, z2: HALL.z2 + 0.3, scale: S.lowGravity, maxFall: 10 }];
  L.openBox(HALL.x1 + 0.2, HALL.z1 + 0.2, HALL.x2 - 0.2, HALL.z2 - 0.2); // walls keep Leo in: no rails needed inside
  L.coinArc([-3, 7.0, -156.5], [-3, 9.4, -161], 5, 1.8); L.coinArc([-1.5, 9.4, -162.5], [2.5, 11.6, -165.5], 5, 1.6);
  L.coinLine([5.0, 7.4, -171], [5.0, 11.0, -171], 4); L.coinRing(-4, 7.0, -172, 2.2, 6);
  L.critter('alien', 5.5, 6.4, -174.5, { patrol: 1.4, color: 0xc77dff });
  L.prop('neonsign', -6.8, 6.4, -156, { shape: 'square', color: C.violet }); L.prop('canister', 6.8, 6.4, -157, { color: C.violet, scale: 0.8 });
  L.cam({ x1: HALL.x1, z1: HALL.z1, x2: HALL.x2, z2: HALL.z2, dist: 11.5, pitch: 34, height: 1.6, fade: 1.5 });

  // 11 ── ramp down to checkpoint 3 and the warp tube ──────────────────────
  L.section('ramp', -178, -186);
  L.ramp(0, -182, 4.4, 8, 3.4, 6.4, { kind: 'sramp', h: 1.0 });
  L.section('ledge', -226, -216, { box: { x: 21, z: -221, r: 5.5 } });
  L.section('warp', -186, -226);
  deck(0, 3.4, -190, 10, 8, { h: 3 });
  L.checkpoint('cp3', 0, 3.4, -188.3, 0);
  L.ent('tube', { id: 'tube1', x: 0, y: 3.4, z: -192, exit: [0, 3.4, -220.5], look: 'station', pts: [[0, 3.4, -192], [0, 6.5, -194], [-5, 9, -201], [-7, 10, -206], [-4, 9, -212], [0, 6.4, -218], [0, 3.4, -220.5]] });
  L.prop('canister', 4.2, 3.4, -187.2, { color: C.amber, scale: 0.9 }); L.prop('canister', -4.2, 3.4, -187.6, { color: C.neon, scale: 0.8 }); L.prop('solar', -4.2, 3.4, -192.5, { yaw: 1.2 });

  // 12 ── after the tube: coin shower, friend 6, the teleporter to the secret ledge
  deck(0, 3.4, -222, 10, 8, { h: 3 });
  L.ent('shower', { id: 'shower1', x: 0, y: 3.4, z: -222.5, n: S.shower, r: 3, trigger: 2.6 });
  L.friend('f6', 3.3, 3.4, -223.8);
  L.ent('tele', { id: 'tele1', x: -3.6, y: 3.4, z: -224.4, to: [19.2, 7.4, -221.2], facing: 0.62, look: 'station' });
  L.pieceWall({ id: 'pw3', x: -3.4, y: 3.4, z: -221.2, yaw: Math.PI / 2, color: 0x8a94b0, tex: 'tiles' });   // puzzle piece 3: a wall tile after the warp tube
  L.ent('panel', { x: 4.2, y: 3.4, z: -219.3, yaw: -Math.PI / 2 }); L.prop('canister', -4.3, 3.4, -219.5, { color: C.violet, scale: 0.85 }); L.prop('antenna', 4.3, 3.4, -225.4, { h: 3.4 });
  L.cam({ x: 0, z: -222, r: 7, dist: 9.5, pitch: 32 });
  // the secret ledge (only reachable by teleporter): friend 7, a coin ring and the way back
  pad(21, 7.4, -221, 4.2, { h: 1.8, look: { neon: C.magenta } });
  L.friend('f7', 21.4, 7.4, -218.6);
  L.coinRing(21, 8.0, -221, 2.6, 8);
  L.ent('tele', { id: 'tele2', x: 23.4, y: 7.4, z: -222.8, to: [-1.8, 3.4, -224.4], facing: Math.PI, look: 'station' });
  L.prop('neonsign', 18.2, 7.4, -223.6, { shape: 'ring', color: C.magenta }); L.prop('antenna', 23.8, 7.4, -218.8, { h: 3 });
  L.cam({ x: 21, z: -221, r: 5.5, dist: 8.5, pitch: 36, fade: 2 });

  // 13 ── last shuttle and the starship pad: checkpoint 4, friends 8 and 9, UFOs ─
  L.section('finish', -226, -258);
  L.ent('mover', { id: 'shuttle2', from: [0, 3.4, -227.5], to: [0, 3.4, -240.5], w: 3, d: 3, h: 0.6, speed: S.mover, pause: CONFIG.platforms.endPause, look: 'metal' });
  L.coinLine([0, 4.1, -230], [0, 4.1, -238], 4);
  pad(0, 3.4, -249, 7, { h: 2.6 });
  L.checkpoint('cp4', -2.6, 3.4, -244.6, M.deg(20));
  L.goal(0, 3.4, -250, { vz: -4.2, vx: -1.2 });
  L.crateStack(3.8, 3.4, -247.5, 3, { friend: 'f8' });
  L.bush(-3.6, 3.4, -248.6, { friend: 'f9', crystal: true, color: 0xffd34d }); L.friend('f9', -3.6, 3.4, -248.6).hidden = true;
  L.critter('ufo', 3.2, 3.4, -244, { flying: true, color: 0xffb0e0, patrol: 1.2 }); L.critter('ufo', 0, 3.4, -255, { flying: true, color: 0x9dff5c, patrol: 1.0 });
  L.coinRing(0, 4.0, -246, 2.8, 8);
  L.prop('dish', 5.4, 3.4, -253.2, { yaw: 0.4 }); L.prop('solar', -5.6, 3.4, -246.4, { yaw: 0.4 }); L.prop('antenna', -5.2, 3.4, -253.4, { h: 4 }); L.prop('neonsign', 5.2, 3.4, -250.4, { shape: 'square', color: C.neon, yaw: -Math.PI / 2 });
  L.prop('canister', 5.8, 3.4, -246.2, { color: C.amber, scale: 0.9 }); L.prop('canister', 6.6, 3.4, -247.4, { color: C.magenta, scale: 0.8 });
  L.cam({ x: 0, z: -249, r: 9, dist: 10, pitch: 34 });

  // distant decoration: drifting station modules and two planets (visual only)
  const far = [[-40, 4, -30], [45, -3, -70], [-50, 10, -120], [52, 6, -160], [-42, -5, -200], [40, 12, -244]];
  for (const [x, y, z] of far) L.prop('module', x, y, z, { w: r.range(6, 11), h: r.range(2.5, 4), d: r.range(5, 8), yaw: r.range(0, 3), tilt: r.range(-0.2, 0.2) });
  L.prop('planet', 70, 18, -170, { r: 24, color: 0x6f8fd8 }); L.prop('planet', -95, -30, -40, { r: 16, color: 0xd8a070, ring: false });

  // ── route (play order, detours included) ──────────────────────────────────
  L.at(0, 0, 3.5);
  L.walk(0, -2); L.step('friend', { id: 'f1', x: 4.3, y: 0, z: 1.2 });
  L.walk(0, -5); L.walk(0, -10); L.walk(0, -14);
  L.hopTo(0, 0.7, -16.5, { coins: false }); L.hopTo(0, 1.4, -19.5, { coins: false }); L.walk(0, -22.5); L.walk(0, -26);
  L.hopTo(0, 1.4, -30, { n: 5, arcH: 1.6 });
  L.step('conveyor', { id: 'belt1', x: 0, y: 1.4, z: -42.5 }); L.step('conveyor', { id: 'belt2', x: 0, y: 1.4, z: -51.5 }); L.step('conveyor', { id: 'belt3', x: 0, y: 1.4, z: -61.5 });
  L.step('friend', { id: 'f2', x: 2.5, y: 1.4, z: -64.5 });
  L.step('piecewall', { id: 'pw1', x: 2.6, y: 1.4, z: -66.6 });
  L.detour(() => { // Spring Fists: pedestal → punch the bridge target → cross → punch the dome target → friend 10 → two grapple pulls → suit off → teleporter home
    L.walk(6.0, -65.5); L.step('suit', { id: 'suit_fists', kind: 'fists', x: 8.5, y: 1.4, z: -66.2 });
    L.walk(11.0, -64); L.step('fist', { id: 'tgt_bridge', x: 11.0, y: 1.4, z: -64 });
    L.walk(15, -64); L.walk(20.5, -64); L.step('fist', { id: 'tgt_dome', x: 20.5, y: 1.4, z: -64 });
    L.step('friend', { id: 'f10', x: 20.0, y: 1.4, z: -60.8 });
    L.walk(22.2, -64); L.step('grapple', { id: 'ring1', x: 31.0, y: 1.4, z: -64 });
    L.walk(34.4, -64); L.step('grapple', { id: 'ring2', x: 43.5, y: 1.4, z: -64 });
    L.walk(44.5, -64); L.step('suitoff', { x: 45.5, y: 1.4, z: -61.8 });
    L.step('tele', { id: 'tele3', x: 1.0, y: 1.4, z: -66.4 });
  });
  L.step('checkpoint', { id: 'cp1', x: 0, y: 1.4, z: -68.2 });
  L.step('laser', { id: 'gate1', x: 0, y: 1.4, z: -77 }); L.step('laser', { id: 'gate2', x: 0, y: 1.4, z: -84 }); L.step('laser', { id: 'gate3', x: 0, y: 1.4, z: -91 });
  L.step('checkpoint', { id: 'cp2', x: 0, y: 1.4, z: -96 });
  L.step('spin', { x: -3.4, y: 1.4, z: -99.5 }); L.step('friend', { id: 'f3', x: -3.4, y: 1.4, z: -99.5 });
  L.step('piecewall', { id: 'pw2', x: 0, y: 1.4, z: -104.5 });
  L.walk(0, -104.5);
  L.step('mover', { id: 'shuttle1', x: 0, y: 1.4, z: -125, board: [0, 1.4, -107.5], exit: [0, 1.4, -121.5] });
  L.step('lift', { id: 'lift1', x: 0, y: 6.4, z: -133.5, board: [0, 1.4, -130.5], exit: [0, 6.4, -130.5] });
  L.step('spin', { x: -2.6, y: 6.4, z: -136 }); L.step('friend', { id: 'f4', x: -2.6, y: 6.4, z: -136 });
  L.step('button', { id: 'btn1', x: 0, y: 6.4, z: -142 });
  L.walk(0, -149); L.walk(0, -156); L.walk(-3, -157);
  L.step('floatjump', { x: -3, y: 8.8, z: -161 });            // floor → block A (floaty: gravity ×0.42)
  L.walk(-1.6, -162.4, 8.8);
  L.step('floatjump', { x: 2.6, y: 11.0, z: -165.6 });        // block A → block B
  L.step('friend', { id: 'f5', x: 3, y: 11.0, z: -166.5 });
  L.drop(3, 6.4, -171);
  L.walk(0, -176); L.walk(0, -187.5, 3.4);
  L.step('checkpoint', { id: 'cp3', x: 0, y: 3.4, z: -188.3 });
  L.step('tube', { id: 'tube1', x: 0, y: 3.4, z: -222.5 });
  L.step('friend', { id: 'f6', x: 3.3, y: 3.4, z: -223.8 });
  L.step('piecewall', { id: 'pw3', x: -2.2, y: 3.4, z: -221.2 });
  L.detour(() => {
    L.step('tele', { id: 'tele1', x: 21.4, y: 7.4, z: -219.4 }); L.step('friend', { id: 'f7', x: 21.4, y: 7.4, z: -218.6 });
    L.step('tele', { id: 'tele2', x: 0, y: 3.4, z: -223 });
  });
  L.walk(0, -225);
  L.step('mover', { id: 'shuttle2', x: 0, y: 3.4, z: -244, board: [0, 3.4, -227.5], exit: [0, 3.4, -240.5] });
  L.step('checkpoint', { id: 'cp4', x: -2.6, y: 3.4, z: -244.6 });
  L.step('spin', { x: 3.8, y: 3.4, z: -247.5 }); L.step('friend', { id: 'f8', x: 3.8, y: 3.4, z: -247.5 });
  L.step('spin', { x: -3.6, y: 3.4, z: -248.6 }); L.step('friend', { id: 'f9', x: -3.6, y: 3.4, z: -248.6 });
  L.step('goal', { x: 0, y: 3.4, z: -250 });
  return L.build();
}

registerWorld({ id: 'station', name: 'Starlight Station', friends: 10, pieces: 3, vehicle: 'starship', build: buildStationLevel });
