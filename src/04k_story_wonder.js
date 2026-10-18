// ───────────────────────────────────────────────────────────────────────────
// 04k_story_wonder.js — World 17 · Wonderland (story world; public-domain source: Carroll, 1865;
// every character and design here is original)
// A meadow (y 0) with a hollow stump → the rabbit hole: a slow floating drop past shelves, clocks and
// cupboards to the hall of doors (y -24): buried friend, wall cable, gloves + heavy chain → secret room,
// the little bottle, the tiny door, the cake → flip cards over the pool of tears → the mushroom forest
// (poufs, a springy mushroom, caps) → the mad tea party on the long table (spinning saucers, a giant
// teacup, a spoon ladder down) → the chessboard (card guards, the rook to climb) → the Queen's court:
// Tick-Tock and the top-hat home. 11 friends, 5 checkpoints. Checkerboard floors are SSR-flagged.
// ───────────────────────────────────────────────────────────────────────────
const THEME_WONDER = {
  sky: { kind: 'gradient', top: 0x3a1a6a, horizon: 0x7fd8d0, bottom: 0x2a1040, stars: true, nebula: [0x8f5fff, 0x40c0b0], elevation: 40, azimuth: 200, glow: 0.8 },
  sun: { color: 0xfff0e0, intensity: 2.8 }, hemi: { sky: 0xc8a8ff, ground: 0x3a6a60, intensity: 0.9 }, rim: { color: 0x7fffd6, intensity: 1.3 },
  fog: { color: 0x5a3a8a, near: 40, far: 180 }, exposure: 1.0, sea: null, clouds: false, ambient: 'sparkles', ssr: true,
  bloom: { strength: 0.65, radius: 0.65, threshold: 0.8 }, grade: { saturation: 1.3, contrast: 1.08, vignette: 0.3, tint: 0xe8d8ff },
  deck: { underside: false },
};

const KIT_WONDER = {
  id: 'wonder', theme: THEME_WONDER, deckH: 1.4, deckKind: 'wl_deck', roundKind: 'wl_round', wallKind: 'wl_wall', ladder: 'rook', bouncer: 'mushroom', fence: 'wl_hedgeseg',
  arenaLook: { topColor: 0xf4f0e6, topColor2: 0xd03a4a, neon: 0xffd34d },
  backdrop(S) { const r = S.r; for (let i = 0; i < 10; i++) { const a = r.range(0, M.TAU), d = r.range(40, 80); S.prop('wl_lamp', Math.cos(a) * d, r.range(-20, 8), -90 + Math.sin(a) * d, { color: r.pick([0x7fffd6, 0xff5ce1, 0xffd34d]), drop: 0.1 }); } },
};

function buildWonderLevel(world) {
  return storyLevel(world, KIT_WONDER, (S) => {
    const L = S.L, r = S.r; const C = WONDER_COLORS;
    const grass = { look: { topColor: 0x7fd86a, topColor2: 0x4fae4a, sideColor: 0x5a3a2a } };
    const doorSizes = [[1.2, 2.4], [2.4, 4.6], [0.6, 1.2], [1.6, 3.2], [0.9, 1.8]];

    // 1 ── the meadow and the hollow stump ──────────────────────────────────
    S.section('meadow', 10, -9);
    S.round(0, 0, 0, 9, Object.assign({ h: 3 }, grass));
    L.pod(0, 0, 4, Math.PI);
    L.friend('f1', 5, 0, 2); L.coinLine([0, 0.6, 1.5], [0, 0.6, -6], 5);
    S.prop('wl_mush', -6, 0, 3, { r: 1.2, h: 1.6, color: 0xff5c5c }); S.prop('wl_mush', 6.5, 0, -4, { r: 0.9, h: 1.2, color: 0xc77dff }); S.prop('wl_mush', -5, 0, -5.5, { r: 0.7, h: 1.0, color: 0xffd34d });
    S.prop('wl_lamp', -3, 2.4, 5, { color: C.teal }); S.prop('wl_lamp', 4, 2.6, -2, { color: C.pink }); L.bush(-3.5, 0, 6); L.crate(3.5, 0, 5.5);
    S.scatter('flower', 0, 0, 0, 10, 6, () => ({ color: r.pick([0xff6b8a, 0xc77dff, 0x66e6ff, 0xffd34d]) })); S.scatter('grass', 0, 0, 0, 10, 7, () => ({ n: 5, color: 0x6fd05a }));
    S.cam({ x: 0, z: 0, r: 10, dist: 10, pitch: 30 });
    // the stump garden around the hole (x -4..4, z -19..-11), the stump rim (never a ledge: Leo must hop onto it and drop in)
    S.section('hole', -9, -21, { box: { x1: -9, z1: -21, x2: 9, z2: -9 } });
    S.deck(-6.5, 0, -15, 5, 12, Object.assign({ h: 3 }, grass)); S.deck(6.5, 0, -15, 5, 12, Object.assign({ h: 3 }, grass)); S.deck(0, 0, -10, 8, 2, Object.assign({ h: 3 }, grass)); S.deck(0, 0, -20, 8, 2, Object.assign({ h: 3 }, grass));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * M.TAU; L.col(Col.box(Math.sin(a) * 2.6, 0.6, -15 + Math.cos(a) * 2.6, 0.72, 0.6, 0.7, { yaw: a, noLedge: true, surface: 'wood' })); }
    S.prop('wl_stump', 0, 0, -15, { r: 2.6, h: 1.2 }); L.coinRing(0, 1.8, -15, 2.6, 8);
    // the rabbit hole: a shaft from y 0 down to the hall at y -24, lined with shelves, clocks and cupboards
    S.wall(-4.3, -24, -15, 0.6, 24, 8); S.wall(4.3, -24, -15, 0.6, 24, 8); S.wall(0, -24, -10.7, 8.6, 24, 0.6); S.wall(0, -20, -19.3, 8.6, 20, 0.6);
    for (let k = 0; k < 7; k++) { const y = -21 + k * 3.1; const side = k % 4; const yaw = [Math.PI / 2, -Math.PI / 2, 0, Math.PI][side]; const px = side === 0 ? -3.95 : side === 1 ? 3.95 : r.range(-2, 2), pz = side === 2 ? -18.95 : side === 3 ? -11.05 : -15 + r.range(-2.5, 2.5);
      if (k % 3 === 0) S.prop('wl_clock', px, y + 1.2, pz, { yaw, r: r.range(0.6, 1.0), a1: r.range(0, 6), a2: r.range(0, 6) }); else if (k % 3 === 1) S.prop('wl_shelf', px, y, pz, { yaw, w: r.range(1.6, 2.6) }); else S.prop('wl_cupboard', px, y - 0.5, pz, { yaw, w: 1.4, h: 2 }); }
    for (let k = 0; k < 4; k++) S.prop('wl_lamp', r.range(-2.5, 2.5), -19 + k * 5.5, -15 + r.range(-2.5, 2.5), { color: r.pick([C.teal, C.pink, C.gold]), drop: 0.2 });
    S.floatZone(-4, -19, 4, -11, -24, 1.4, { id: 'hole1', color: 0xd8c8ff });
    S.cam({ x1: -4, z1: -19, x2: 4, z2: -11, y1: -23.5, y2: 0.6, dist: 6.5, pitch: 14, height: 0.9, fade: 0.5 });

    // 2 ── the hall of doors (y -24): buried friend, wall cable, gloves + heavy chain → the secret room, the little bottle, the tiny door ──
    S.section('hall', -21, -47, { box: { x1: -13, z1: -47.5, x2: 7, z2: -11 } });
    S.deck(0, -24, -15, 8, 8, { h: 2 }); S.deck(0, -24, -33, 12, 28, { h: 2 });                                 // z -19..-11 and -47..-19
    S.wall(6.3, -24, -33, 0.6, 6, 28); S.wall(-6.3, -24, -41.3, 0.6, 6, 11.4); S.wall(-6.3, -24, -25.7, 0.6, 6, 12.6);   // west wall leaves the panel gap z -35.6..-32.4
    S.wall(-3.6, -24, -47, 4.8, 6, 0.6); S.wall(3.6, -24, -47, 4.8, 6, 0.6); S.tinyDoor(0, -24, -47, 0, { w: 1.2, lintel: 0.9, h: 6, th: 0.6, color: 0xe8d8c0 });
    for (let k = 0; k < 4; k++) { const z = -24 - k * 6; for (const s of [-1, 1]) { const [w, h] = doorSizes[(k * 2 + (s > 0 ? 1 : 0)) % doorSizes.length]; S.prop('wl_door', s * 5.95, -24, z, { yaw: -s * Math.PI / 2, w, h, color: r.pick([0x8a4a2a, 0x4a6aa8, 0x7a4a9a, 0xd03a4a]) }); } }
    for (let k = 0; k < 3; k++) S.prop('wl_lamp', (k - 1) * 3.5, -20.5, -30 - k * 5, { color: [C.teal, C.pink, C.gold][k], drop: 0.5 });
    L.checkpoint('cp1', 0, -24, -21, 0);
    S.buried('f2', 3, -24, -26, Math.PI);                                                      // pull the wire toward -z along the hall
    S.cable('hallCable', 5.9, -24, -36, -Math.PI / 2, 'coins', { wall: true, coins: 12 });     // socket in the east wall, pull toward -x
    L.ent('gloves', { id: 'gloves1', x: -3.5, y: -24, z: -30 });
    S.pull('hallChain', -5.9, -24, -40, Math.PI / 2, { heavy: true, wall: true, reward: 'panel', target: 'panel1' });   // heavy chain in the west wall, pull toward +x
    L.ent('wallpanel', { id: 'panel1', x: -6.3, y: -24, z: -34, w: 3.2, h: 3.4, th: 0.6, yaw: Math.PI / 2, color: 0x7a5a3a });
    S.deck(-9.6, -24, -34, 6, 6, { h: 2, look: { topColor: 0xf4f0e6, topColor2: 0x3fc8b8 } });   // the secret room x -12.6..-6.6
    S.deck(-6.3, -24, -34, 1.4, 3.2, { h: 2, look: { trim: false } });                            // the doorway floor under the panel
    S.wall(-9.6, -24, -37.3, 6.6, 6, 0.6); S.wall(-9.6, -24, -30.7, 6.6, 6, 0.6); S.wall(-12.9, -24, -34, 0.6, 6, 6.6);
    L.friend('f3', -10.5, -24, -34.5); L.coinRing(-9.6, -23.4, -34, 1.6, 6); S.prop('wl_clock', -12.55, -21.5, -34, { yaw: Math.PI / 2, r: 1.0 });
    S.potion('shrink1', -3, -24, -44, 'small'); L.coinLine([2, -23.4, -40], [2, -23.4, -45], 3);
    L.critter('card', -2, -24, -37, { patrol: 1.4, color: 0xffffff });
    S.cam({ x1: -13, z1: -47.5, x2: 7, z2: -19, dist: 10, pitch: 34, fade: 1.5 });

    // 3 ── the garden with the cake, the pool of tears and the flip cards ──
    S.section('tears', -47, -70);
    S.deck(0, -24, -50, 12, 6, Object.assign({ h: 2 }, grass)); S.potion('cake1', 0, -24, -51, 'cake');
    S.deck(0, -27, -61.5, 12, 17, { h: 2, look: { topColor: 0x9fe0ff, topColor2: 0x5cc8ff, trim: false } });   // the pool floor (a splash, never a fall)
    const cards = S.cards('tear', 0, -24, -54.6, 4, { yaw: Math.PI, pitch: 2.9, suits: ['heart', 'spade', 'diamond', 'club'] });
    L.ramp(4.5, -63, 3, 4, -27, -24, { yaw: Math.PI, h: 0.8, look: { top: 'marble', side: 'wall', topColor: 0xf4f0e6 } });   // out of the pool, rising toward -z
    S.deck(0, -24, -67.5, 12, 5, Object.assign({ h: 2 }, grass));                               // the far bank z -70..-65
    L.friend('f4', 3.5, -24, -68); L.checkpoint('cp2', 0, -24, -67, 0); L.coinLine([0, -23.4, -56], [0, -23.4, -63], 4);
    for (const [x, y, z] of [[-4, -22, -56], [4.5, -21, -60], [-3.5, -22.5, -64]]) S.prop('wl_lamp', x, y, z, { color: 0x9fe0ff, drop: 0.2 });
    S.wall(6.3, -24, -58.5, 0.6, 4, 23, { look: { hedge: true } }); S.wall(-6.3, -24, -58.5, 0.6, 4, 23, { look: { hedge: true } });
    S.cam({ x1: -7, z1: -70, x2: 7, z2: -47, dist: 10.5, pitch: 36, fade: 1.5 });

    // 4 ── the mushroom forest: poufs, the springy mushroom, three caps up to the tea table ──
    S.section('forest', -70, -98);
    S.deck(0, -24, -84, 16, 28, Object.assign({ h: 2 }, grass));                                 // z -98..-70
    for (const [i, x, y, z, c] of [[1, -3, -23.0, -73, C.violet], [2, 3.5, -22.4, -76.5, 0xff8fc8]]) L.ent('sinker', { id: 'pouf' + i, x, y, z, r: 1.4, h: 0.8, depth: 0.7, sinker: 'pouf', color: c });
    S.bouncer('shroom1', 0, -24, -80, { kind: 'mushroom', r: 1.3, top: 0.9, height: 4.8, color: 0xff5c5c });
    S.round(-3, -19, -84, 2.6, { kind: 'wl_mush', h: 5, look: { color: 0xff5c5c } });
    S.round(2, -18.4, -88.5, 2.6, { kind: 'wl_mush', h: 5.6, look: { color: 0xc77dff } }); L.friend('f5', 2, -18.4, -88.5);
    S.round(-1, -19.6, -93, 2.4, { kind: 'wl_mush', h: 4.4, look: { color: 0xffd34d } });
    L.coinArc([0, -22.5, -80], [-3, -18.4, -84], 5, 1.2); L.coin(2, -17.8, -88.5); L.coin(-1, -19, -93);
    L.openBetween([0, -24, -80], [-3, -19, -84], 2.2);
    for (const [x, z, rr, c] of [[-6.5, -75, 1.0, 0x66e6ff], [6.5, -82, 1.3, 0xffd34d], [-6.8, -91, 0.9, 0xff8fc8], [6.8, -95, 1.1, 0x7dde6a]]) S.prop('wl_mush', x, -24, z, { r: rr, h: 1.4, color: c });
    S.prop('wl_lamp', -5, -21, -84, { color: C.teal }); S.prop('wl_lamp', 5, -20.5, -90, { color: C.pink }); L.critter('card', 4, -24, -86, { patrol: 1.6, color: 0xffffff });
    S.cam({ x1: -8.5, z1: -98, x2: 8.5, z2: -70, dist: 11, pitch: 36, fade: 1.5 });

    // 5 ── the mad tea party: the long table in four pieces, spinning saucers between them, a giant teacup, the spoon ladder down ──
    S.section('tea', -98, -127);
    S.deck(0, -24, -112, 16, 30, Object.assign({ h: 2 }, grass));                                 // the tea garden floor z -127..-97
    for (const [i, z] of [[1, -98], [2, -106.5], [3, -114.5], [4, -122.5]]) S.block('wl_table', 0, -20, z, 6, 4, 4, { look: {} });
    for (const [i, z] of [[1, -102.2], [2, -110.3], [3, -118.3]]) L.ent('saucer', { id: 'saucer' + i, x: 0, y: -19.6, z, r: 1.8, h: 0.4, spin: CONFIG.platforms.discSpin * (i === 2 ? -1 : 1), look: 'saucer' });
    L.openBox(-3.5, -125, 3.5, -95);
    L.checkpoint('cp3', 0, -20, -98.8, 0);
    S.round(4.6, -19, -106.5, 1.6, { kind: 'wl_teacup', h: 1.4, look: { color: 0xffffff } }); L.friend('f6', 4.6, -19, -106.5);
    L.friend('f7', 2, -20, -123); L.coin(0, -19, -102.2); L.coin(0, -19, -110.3); L.coin(0, -19, -118.3); L.coinLine([-2, -19.4, -114.5], [2, -19.4, -114.5], 3);
    for (const [x, z, c, s] of [[-2.2, -99, 0xfff6e0, 1], [2.2, -115.5, 0xc8e8ff, 0.8], [-2.3, -121.5, 0xffe0f0, 1.1]]) S.prop('wl_teapot', x, -20, z, { color: c, s, yaw: r.range(0, 6) });
    S.prop('wl_teacup', -4.6, -19.2, -114.5, { r: 1.2, h: 1.2 }); S.prop('wl_lamp', 0, -16.5, -106.5, { color: C.gold, drop: 0.3 }); S.prop('wl_lamp', 0, -16.5, -118.3, { color: C.teal, drop: 0.3 });
    S.ladder('spoon1', 0, -24, -124.5, 4, Math.PI, { look: 'spoon' });                            // down from the table's end
    for (const [x, z, p, d] of [[-7, -100, 'pawn', false], [7, -104, 'bishop', true], [-7, -118, 'knight', false], [7, -124, 'pawn', true]]) S.prop('wl_piece', x, -24, z, { piece: p, dark: d, s: 1.1 });
    S.cam({ x1: -8.5, z1: -127, x2: 8.5, z2: -98, y1: -22, y2: -14, dist: 10.5, pitch: 34, fade: 1.5 });
    S.cam({ x1: -8.5, z1: -127, x2: 8.5, z2: -98, y1: -26, y2: -22, dist: 10, pitch: 32, fade: 1.5 });

    // 6 ── the chessboard: card guards, bush (friend 9), the rook to climb (friend 8), crates (friend 10) ──
    S.section('chess', -127, -158);
    S.deck(0, -24, -142, 20, 30, { h: 2, look: { topColor: 0xf4f0e6, topColor2: 0x2a2440, neon: 0xffd34d } });   // z -157..-127
    S.wall(10.3, -24, -142, 0.6, 1.6, 30, { look: { hedge: true } }); S.wall(-10.3, -24, -142, 0.6, 1.6, 30, { look: { hedge: true } });
    L.checkpoint('cp4', 0, -24, -130, 0);
    L.bush(-6, -24, -135, { friend: 'f9' }); L.friend('f9', -6, -24, -135).hidden = true;
    S.round(6, -17, -145, 2.4, { kind: 'wl_rook', h: 7 }); S.ladder('rook1', 6, -24, -142.6, 7, 0, { look: 'rook' });
    L.friend('f8', 6, -17, -145.6); L.coinRing(6, -16.4, -145, 1.6, 6); L.open(6, -147.6, 2.2);
    L.crateStack(-7, -24, -150, 2, { friend: 'f10' }); L.crate(-5.5, -24, -151.5);
    for (const [x, z] of [[-3, -138], [3, -146], [0, -152]]) L.critter('card', x, -24, z, { patrol: 2.2, color: 0xffffff });
    for (const [x, z, p, d] of [[-8.5, -130, 'queen', true], [8.5, -131, 'knight', false], [-8.5, -144, 'bishop', true], [8.5, -153, 'queen', false], [-8.5, -155, 'pawn', false]]) S.prop('wl_piece', x, -24, z, { piece: p, dark: d, s: 1.3 });
    L.coinLine([-3, -23.4, -140], [3, -23.4, -140], 4); L.coinLine([-3, -23.4, -154], [3, -23.4, -154], 4);
    L.checkpoint('cp5', 0, -24, -156, 0);
    S.cam({ x1: -11, z1: -158, x2: 11, z2: -127, dist: 11.5, pitch: 36, fade: 1.5 });

    // 7 ── the Queen's court: Tick-Tock's arena and the top hat ──
    S.deck(0, -24, -158, 6, 4, { h: 2, look: { topColor: 0xf4f0e6, topColor2: 0xd03a4a } });     // the bridge into the court
    L.friend('f11', 2.5, -24, -158.2);
    const A = S.arena(0, -24, -170, 11, 'ticktock', { entry: 0, ammo: { kind: 'star', n: 4 }, goalOpts: { vz: -3.4, vx: 1.5 }, camDist: 13.5 });
    S.prop('wl_throne', 7.5, -24, -176.5, { yaw: -2.3 }); S.prop('wl_throne', -7.5, -24, -176.5, { yaw: 2.3 });
    for (let i = 0; i < 6; i++) { const a = Math.PI + ((i + 0.5) / 6) * M.TAU; if (Math.abs(M.wrapAngle(a)) < 0.5) continue; S.prop('wl_lamp', Math.sin(a) * 9.3, -21, -170 + Math.cos(a) * 9.3, { color: [C.teal, C.pink, C.gold][i % 3], drop: 2.4 }); }
    L.coinRing(0, -23.4, -170, 5.5, 10);

    // ── route ───────────────────────────────────────────────────────────────
    L.at(0, 0, 4);
    L.walk(0, 1); L.step('friend', { id: 'f1', x: 5, y: 0, z: 2 });
    L.walk(0, -9.4); L.hopTo(0, 1.2, -12.4, { coins: false, pad: 1.6, step: { tol: 0.8 } });
    L.step('float', { x: 0, y: -24, z: -15 });
    L.step('checkpoint', { id: 'cp1', x: 0, y: -24, z: -21 });
    L.step('cable', { id: 'wire_f2', x: 3, y: -24, z: -27.5 }); L.step('friend', { id: 'f2', x: 3, y: -24, z: -26 });
    L.step('cable', { id: 'hallCable', x: 4.5, y: -24, z: -36 });
    L.step('gloves', { id: 'gloves1', x: -3.5, y: -24, z: -30 });
    L.step('cable', { id: 'hallChain', x: -4.5, y: -24, z: -40 });
    L.detour(() => { L.walk(-5, -34); L.walk(-8.5, -34); L.step('friend', { id: 'f3', x: -10.5, y: -24, z: -34.5 }); L.walk(-5, -34); });
    L.step('potion', { id: 'shrink1', x: -3, y: -24, z: -44 });
    L.walk(0, -45.4); L.walk(0, -48.6);
    L.step('potion', { id: 'cake1', x: 0, y: -24, z: -51 });
    L.walk(0, -52.6); S.crossCards(cards, 0, -24, -66.6);
    L.step('friend', { id: 'f4', x: 3.5, y: -24, z: -68 }); L.step('checkpoint', { id: 'cp2', x: 0, y: -24, z: -67 });
    L.walk(0, -72); L.walk(0, -78);
    L.step('bounce', { id: 'shroom1', x: -3, y: -19, z: -84 });
    L.hopTo(2, -18.4, -88.5, { coins: false, pad: 1.8, step: { edge: true } }); L.step('friend', { id: 'f5', x: 2, y: -18.4, z: -88.5 });
    L.hopTo(-1, -19.6, -93, { coins: false, pad: 1.8, step: { edge: true } }); L.hopTo(0, -20, -97, { coins: false, pad: 1.8 });
    L.step('checkpoint', { id: 'cp3', x: 0, y: -20, z: -98.8 });
    L.hopTo(0, -19.6, -102.2, { coins: false, pad: 1.6 }); L.hopTo(0, -20, -106.5, { coins: false, pad: 1.6 });
    L.hopTo(4.6, -19, -106.5, { coins: false, pad: 1.6 }); L.step('friend', { id: 'f6', x: 4.6, y: -19, z: -106.5 }); L.hopTo(1.2, -20, -106.5, { coins: false, pad: 1.6 });
    L.hopTo(0, -19.6, -110.3, { coins: false, pad: 1.6 }); L.hopTo(0, -20, -114.5, { coins: false, pad: 1.6 }); L.hopTo(0, -19.6, -118.3, { coins: false, pad: 1.6 }); L.hopTo(0, -20, -122.5, { coins: false, pad: 1.6 });
    L.step('friend', { id: 'f7', x: 2, y: -20, z: -123 });
    L.walk(0, -123.5, -20); S.climb('spoon1', 'down', 0, -24, -127);
    L.walk(0, -130); L.step('checkpoint', { id: 'cp4', x: 0, y: -24, z: -130 });
    L.step('spin', { x: -6, y: -24, z: -135 }); L.step('friend', { id: 'f9', x: -6, y: -24, z: -135 });
    L.walk(6, -140.8); S.climb('rook1', 'up', 6, -17, -144.4);
    L.step('friend', { id: 'f8', x: 6, y: -17, z: -145.6 });
    L.drop(6, -24, -149.2);
    L.step('spin', { x: -7, y: -24, z: -150 }); L.step('friend', { id: 'f10', x: -7, y: -24, z: -150 });
    L.step('checkpoint', { id: 'cp5', x: 0, y: -24, z: -156 }); L.step('friend', { id: 'f11', x: 2.5, y: -24, z: -158.2 });
    L.step('boss', { id: 'boss', x: A.x, y: A.y, z: A.z }); L.step('goal', { x: A.goal.x, y: A.goal.y, z: A.goal.z });
  });
}

registerWorld({ id: 'wonder', name: 'Wonderland', friends: 11, pieces: 0, vehicle: 'tophat', build: buildWonderLevel });
