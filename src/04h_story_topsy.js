// ───────────────────────────────────────────────────────────────────────────
// 04h_story_topsy.js — World 14 · Topsy Town (story world, hand-built with storyLevel)
// A wobbly picture-book town on striped hills. The level runs along -Z and climbs:
// arrival hill 0 → town square 0 → ladder up the crooked houses 4 / 4.6 / 5.2 → ladder down
// into the garden 1 → trampoline park 1 (balcony 5.5, moving candy stairs to a lookout 4.4,
// bubble float zone) → balloon lift 13 → upper meadow → twisty slide down to 6 → two long
// ladders up the hill 13 / 20 → Grumbleboom's arena on top; the balloon home after the win.
// 10 friends, 4 checkpoints. Cables: buried friend, coin cable and the fountain cord (risers).
// ───────────────────────────────────────────────────────────────────────────
const THEME_TOPSY = {
  sky: { kind: 'sun', elevation: 46, azimuth: 150, turbidity: 2.0, rayleigh: 1.1, mie: 0.005, mieG: 0.8, clouds: 0.5 },
  sun: { color: 0xfff0d0, intensity: 3.2 }, hemi: { sky: 0xd8ecff, ground: 0xf0c8d8, intensity: 0.95 }, rim: { color: 0xffd0e8, intensity: 1.1 },
  fog: { color: 0xf4dcec, near: 75, far: 260 }, exposure: 1.05, sea: null, clouds: true, ambient: 'sparkles',
  bloom: { strength: 0.6, radius: 0.65, threshold: 0.82 }, grade: { saturation: 1.2, contrast: 1.05, vignette: 0.2, tint: 0xfff4ee },
  deck: { top: 'grass', topColor: 0x9ee07a, side: 'stripes', sideColor: 0xffb6c8, underside: false }, platformLook: 'candy',
};

const KIT_TOPSY = {
  id: 'topsy', theme: THEME_TOPSY, deckH: 1.6, ladder: 'topsy', slide: 'topsy', lift: 'balloon', bouncer: 'trampoline', bumper: 'topsy', fence: 'fence', platformLook: 'candy',
  arenaLook: { top: 'checker', topColor: 0xfff0f6, side: 'stripes', sideColor: 0xc77dff },
  // rolling striped hills on the horizon (decor only)
  backdrop(S) {
    const r = S.r; const cols = [0xffb6c8, 0xa8f0d0, 0xfff2a0, 0xd8c8ff, 0xffd0a8];
    for (let i = 0; i < 12; i++) { const a = r.range(0, M.TAU), d = r.range(45, 95); S.prop('ty_hill', Math.cos(a) * d - 4, r.range(-14, -4), -50 + Math.sin(a) * d, { r: r.range(9, 18), h: r.range(8, 18), color: r.pick(cols) }); }
  },
};

function buildTopsyLevel(world) {
  return storyLevel(world, KIT_TOPSY, (S) => {
    const L = S.L, r = S.r; const C = TOPSY_COLORS;
    const flowers = (x, z, n, rad, y) => S.scatter('flower', x, y, z, n, rad, () => ({ color: r.pick([0xff6b8a, 0xffd34d, 0xffffff, 0xc77dff, 0x66e6ff]) }));
    const tufts = (x, z, n, rad, y) => S.scatter('grass', x, y, z, n, rad, () => ({ n: 5, color: 0x8fe07a }));
    const pole = (x, y, z, o) => S.prop('ty_pole', x, y, z, o); const lolli = (x, y, z, o) => S.prop('ty_lolli', x, y, z, o);
    const house = (x, top, z, w, d, o = {}) => S.block('ty_house', x, top, z, w, d, top - (o.base || 0), { look: o });

    // 1 ── arrival hill ──────────────────────────────────────────────────────
    S.section('arrival', 10, -8);
    S.round(0, 0, 0, 8, { h: 3 });
    L.pod(0, 0, 4.5, Math.PI);
    L.coinLine([0, 0.6, 1.5], [0, 0.6, -5], 5);
    L.friend('f1', 5, 0, 1.5);
    L.crate(-4, 0, -2); L.crate(-3, 0, -4); L.crateStack(4, 0, -4.5, 2);
    lolli(-6, 0, 3, { h: 3.6, r: 1.3 }); lolli(6.5, 0, -3, { h: 3.0, r: 1.1 }); pole(-5.5, 0, -4.5, { color: 0xff5c8a }); pole(5.8, 0, 4.4, { color: 0x66e6ff, neon: 0x66e6ff });
    S.prop('ty_candybush', -4.5, 0, 4.2, {}); flowers(-2, 4, 6, 1.6, 0); flowers(2.5, -1.5, 5, 1.2, 0); tufts(0, 0, 10, 6, 0);
    S.cam({ x: 0, z: 0, r: 9, dist: 9.5, pitch: 30 });

    // 2 ── the town square: fountain, buried friend, coin cable, the fountain cord, the tiny house ──
    S.section('square', -8, -32);
    S.deck(0, 0, -20, 24, 24, { h: 3 });
    L.col(Col.cyl(0, 0, -19, 1.9, 0.5, { noLedge: true })); S.prop('ty_fountain', 0, 0, -19, { r: 1.9 });
    S.buried('f2', 4.5, 0, -16, Math.PI / 2);                                  // friend 2 is buried next to the fountain: pull the wire toward +x
    S.cable('squareCoins', -4.5, 0, -23, -Math.PI / 2, 'coins', { coins: 12 });  // a coin cable
    S.pull('fountainCord', 2.2, 0, -21.5, 0.9, { reward: 'rise', target: 'stair1', color: 0xff5ce1 }); // the cord raises the secret stair
    for (let i = 0; i < 3; i++) L.ent('riser', { group: 'stair1', x: 10.5, y: 0.7 * (i + 1), z: -17.5 - i * 2, w: 2, d: 2, h: 0.6, drop: 3, look: 'candy' });
    L.coinRing(10.5, 2.9, -21.5, 1.1, 6); L.coin(10.5, 3.0, -23.2);
    house(-9.5, 3.4, -12, 3.4, 3.4, { color: C.lemon, roof: C.roofRed }); house(9.5, 3.8, -12, 3.4, 3.4, { color: C.mint, roof: C.roofBlue });
    house(-9.5, 3.2, -27, 3.4, 3.4, { color: C.lilac, roof: C.roofGreen }); house(9.5, 3.6, -26.5, 3.4, 3.4, { color: C.peach, roof: C.roofRed });
    // the tiny house: shrink outside, squeeze through the 0.9 m door, the cake inside only works once you are out again
    S.wall(-8, 0, -15.5, 0.3, 1.4, 3.2, { look: { color: C.cream } }); S.wall(-5, 0, -15.5, 0.3, 1.4, 3.2, { look: { color: C.cream } }); S.wall(-6.5, 0, -17, 3.3, 1.4, 0.3, { look: { color: C.cream } });
    L.col(Col.box(-6.5, 1.125, -15.5, 1.65, 0.275, 1.65, { noLedge: true }));   // ceiling at 0.85: nobody grows past the door size inside S.prop('ty_tinyhouse', -6.5, 0, -15.5, { w: 3.3, d: 3.3, h: 1.4, color: C.cream, roof: C.roofBlue });
    S.tinyDoor(-6.5, 0, -14, 0, { w: 1.2, lintel: 0.9, h: 1.4, th: 0.3, color: C.cream });
    S.potion('shrink1', -4.3, 0, -12.6, 'small'); S.potion('cake1', -6.5, 0, -16.2, 'cake');
    L.coin(-7.4, 0.5, -15.2); L.coin(-5.6, 0.5, -15.2); L.coin(-7.4, 0.5, -16.3); L.coin(-5.6, 0.5, -16.3);
    L.bush(-5, 0, -24, { friend: 'f3' }); L.friend('f3', -5, 0, -24).hidden = true;
    L.bush(6, 0, -23.5); L.bush(-2.5, 0, -10);
    L.critter('blob', -6, 0, -29.5); L.critter('blob', 5.5, 0, -29.8);
    L.checkpoint('cp1', 0, 0, -29.5, 0);
    L.coinRing(0, 0.6, -19, 3.4, 8); L.coinLine([-3, 0.6, -11], [3, 0.6, -11], 4);
    lolli(-11, 0, -19.5, { h: 3.4 }); lolli(11, 0, -20.5, { h: 3.8, r: 1.4 }); pole(-3.2, 0, -30.8, { color: 0xff5c8a }); pole(3.2, 0, -30.8, { color: 0x66e6ff, neon: 0x66e6ff }); pole(-11.2, 0, -9, { color: 0xffd34d, neon: 0xffd34d });
    S.prop('lamp', 2.6, 0, -24.8, { color: 0xfff0b0 }); S.prop('lamp', -2.6, 0, -13.5, { color: 0xfff0b0 }); S.prop('ty_candybush', 8, 0, -9.5, {}); S.prop('ty_candybush', -8.5, 0, -30.5, {});
    flowers(-8, -20, 6, 1.6, 0); flowers(7.5, -19, 6, 1.6, 0); tufts(0, -20, 14, 10, 0);
    S.cam({ x1: -13, z1: -33, x2: 13, z2: -7, dist: 11, pitch: 34, fade: 2 });

    // 3 ── crooked rooftops: ladder up house A, hop to B and C, ladder down into the garden ──
    S.section('rooftops', -32, -58);
    S.deck(0, 0, -45, 30, 26, { h: 2.6 });                                        // the street under the houses
    house(0, 4.0, -35, 6, 6, { color: C.lemon, roof: C.roofRed, tilt: 0.03 });   // house A: z -38..-32
    house(0, 4.6, -43, 6, 6, { color: C.mint, roof: C.roofBlue, tilt: -0.03 });  // house B: z -46..-40
    house(5, 5.2, -50, 6, 6, { color: C.lilac, roof: C.roofGreen, tilt: 0.025 }); // house C: z -53..-47, x 2..8
    S.ladder('ladA', 0, 0, -32, 4.0, 0);
    S.ladder('ladC', 5, 1.0, -53, 4.2, Math.PI);
    L.coinLine([-1.5, 4.6, -35], [1.5, 4.6, -35], 3); L.coinLine([-1.5, 5.2, -43], [1.5, 5.2, -43], 3); L.coinRing(5, 5.8, -50, 1.8, 6);
    L.friend('f4', 6.5, 5.2, -51);
    house(-9, 4.4, -40, 4, 4, { color: C.peach, roof: C.roofBlue }); house(10, 3.6, -36, 4, 4, { color: C.cream, roof: C.roofRed }); house(-8, 3.2, -52, 4, 4, { color: C.lemon, roof: C.roofGreen });
    pole(-4.2, 0, -33, { color: 0xff5c8a }); pole(4.2, 0, -33, { color: 0x66e6ff, neon: 0x66e6ff }); lolli(-5, 0, -47, { h: 3.2 }); lolli(12, 0, -46, { h: 3.6, r: 1.4 }); L.bush(-3.5, 0, -44); L.bush(11, 0, -52);
    L.critter('blob', -5, 0, -38.5); L.coinLine([-6, 0.6, -36], [-6, 0.6, -50], 5); flowers(-6, -45, 5, 1.5, 0); flowers(11, -42, 5, 1.5, 0); tufts(-5, -45, 8, 7, 0);
    S.cam({ x1: -9, z1: -56, x2: 12, z2: -32, dist: 11.5, pitch: 38, fade: 2 });

    // 4 ── the garden (y 1): checkpoint 2, crates (friend 5), bush (friend 10), a paddling pool with flip cards ──
    S.section('garden', -58, -62, { box: { x1: -2, z1: -62.5, x2: 20, z2: -53 } });
    S.deck(5, 1.0, -57.5, 12, 9, { h: 1.4 });                                     // z -62..-53, x -1..11
    L.checkpoint('cp2', 5, 1.0, -57, 0);
    L.crateStack(1.5, 1.0, -60, 2, { friend: 'f5' });
    L.bush(9.5, 1.0, -59.5, { friend: 'f10' }); L.friend('f10', 9.5, 1.0, -59.5).hidden = true;
    L.bush(0.5, 1.0, -55); L.coinLine([7, 1.6, -55], [7, 1.6, -61], 4);
    S.deck(15.5, -0.5, -60.5, 8, 3.6, { h: 1.2, look: { top: 'tiles', topColor: 0x9fe0ff, side: 'stripes' } }); // the paddling pool floor (a splash, never a fall)
    S.cards('pool', 12.1, 1.0, -60.5, 2, { yaw: Math.PI / 2, pitch: 2.6, suits: ['heart', 'spade'] });
    S.round(17.6, 1.0, -60.5, 1.7, { h: 2.7 }); L.coinRing(17.6, 1.6, -60.5, 1.1, 5); L.coin(17.6, 1.7, -60.5);
    L.openBox(11, -62.5, 21, -58.5);
    flowers(3, -55, 6, 1.5, 1); flowers(9, -56, 5, 1.2, 1); tufts(5, -58, 8, 4, 1); S.prop('fence', -0.8, 1.0, -58, { len: 5, yaw: Math.PI / 2 }); lolli(-0.5, 1.0, -61, { h: 3.0, r: 1.0 });

    // 5 ── trampoline park (y 1): trampoline to the balcony 5.5, moving candy stairs to a lookout 4.4, a bubble float zone ──
    S.section('park', -62, -78);
    S.deck(2.5, 1.0, -69.5, 21, 15, { h: 3.6 });                                   // x -8..13, z -77..-62
    S.bouncer('tramp1', 3, 1.0, -66, { r: 1.3, top: 0.8, height: 4.6 });
    S.deck(3.5, 5.5, -71, 6, 4, { h: 1.0 });                                        // the balcony: x 0.5..6.5, z -73..-69
    for (const [x, z] of [[1, -72.5], [6, -72.5], [1, -69.5], [6, -69.5]]) S.prop('pillar', x, 1.0, z, { h: 4.5, r: 0.14, color: 0xfff6ec });
    L.friend('f6', 1.5, 5.5, -71.5); L.coinArc([3, 2.4, -66], [3, 6.1, -70.5], 5, 1.2);
    S.escalator('esc1', -2.5, 1.0, -67, { w: 2.4, len: 7, rise: 3.4, yaw: Math.PI, dir: 'up' });   // rises toward -z
    S.deck(-2.5, 4.4, -72.5, 4, 4, { h: 3.4 });                                     // the lookout: x -4.5..-0.5, z -74.5..-70.5
    L.coinRing(-2.5, 5.0, -72.5, 1.2, 6); S.prop('ty_candybush', -4, 4.4, -74, {});
    S.floatZone(-7.2, -77, -0.3, -70.3, 1.0, 6.2, { id: 'bubbles1', color: 0xbfe6ff });   // bubble machine: jump off the lookout and drift down
    S.prop('ty_fountain', -4.2, 1.0, -76.2, { r: 0.6 });
    S.ammo('ammo1', 10.5, 1.0, -75.5, 'star'); S.ammo('ammo2', -6.5, 1.0, -64, 'star');          // a star garden (stars are toys here: Grumbleboom only minds spins)
    S.lift('lift1', [8, 5.5, -73.5], [8, 13, -73.5], { color: 0xff6fb0 });
    L.coinLine([9.4, 6.5, -73.5], [9.4, 12.2, -73.5], 5);
    L.bush(11.5, 1.0, -64); L.critter('blob', 9, 1.0, -67.5); pole(12.2, 1.0, -75.5, { color: 0xffd34d, neon: 0xffd34d }); pole(-4.2, 1.0, -63.2, { color: 0xff5c8a }); lolli(12, 1.0, -70, { h: 3.4 });
    flowers(8, -64.5, 6, 1.6, 1); tufts(6, -68, 8, 5, 1);
    S.cam({ x1: -6, z1: -78, x2: 14, z2: -61.5, dist: 11.5, pitch: 34, fade: 2 });

    // 6 ── upper meadow (y 13): checkpoint 3, friend 7, the twisty slide down ──
    S.section('meadow', -78, -86, { box: { x1: 0, z1: -86, x2: 16, z2: -74.5 } });
    S.deck(8, 13, -80, 14, 10, { h: 2.4 });                                         // x 1..15, z -85..-75
    L.checkpoint('cp3', 8, 13, -77.5, 0);
    L.friend('f7', 12, 13, -81); L.coinRing(12, 13.6, -81, 2, 6);
    lolli(14, 13, -77, { h: 3.4 }); lolli(2.5, 13, -77.5, { h: 3.0, r: 1.1 }); L.bush(13.5, 13, -84); pole(5, 13, -84.3, { color: 0x66e6ff, neon: 0x66e6ff });
    S.slide('slide1', [[3, 13, -82], [-1, 12, -84.5], [-5.5, 10.5, -84], [-10, 8.8, -81], [-12.8, 7.3, -77.5], [-12, 6.2, -74.8], [-11.2, 6.05, -73]], { color: 0xff8fc8 });
    flowers(9, -79, 6, 2, 13); tufts(8, -80, 8, 5, 13);
    S.cam({ x1: 0, z1: -86, x2: 16, z2: -74.5, dist: 11, pitch: 34, fade: 2 });

    // 7 ── the slide landing (y 6) and the hill (x -11): two long ladders up to the terrace 13 and the top 20 ──
    S.section('hill', -86, -110, { box: { x1: -26, z1: -110, x2: 2, z2: -66 } });
    S.deck(-11, 6, -73, 8, 12, { h: 2.4 });                                         // landing: x -15..-7, z -79..-67
    L.bush(-13.5, 6, -70, { friend: 'f8' }); L.friend('f8', -13.5, 6, -70).hidden = true;
    L.bush(-8, 6, -68.5); L.coinLine([-13, 6.6, -76], [-9, 6.6, -76], 3); lolli(-14.2, 6, -74.5, { h: 3.2 });
    S.round(-11, 6, -97, 14, { h: 8 }); S.round(-11, 13, -97, 12.5, { h: 7 });        // the striped hill body
    S.deck(-11, 13, -82.5, 10, 7, { h: 7 });                                        // terrace: x -16..-6, z -86..-79
    S.ladder('ladH1', -11, 6, -79, 7, 0);
    L.checkpoint('cp4', -11, 13, -81.2, 0);
    L.friend('f9', -8, 13, -84.5); L.coinLine([-14, 13.6, -84], [-14, 13.6, -80.5], 3);
    pole(-15.2, 13, -80, { color: 0xff5c8a }); pole(-6.8, 13, -80, { color: 0x66e6ff, neon: 0x66e6ff }); S.prop('ty_candybush', -15, 13, -85, {});
    S.ladder('ladH2', -11, 13, -86, 7, 0);
    L.coinLine([-9.6, 7, -78.6], [-9.6, 12.4, -78.6], 4); L.coinLine([-9.6, 14, -85.6], [-9.6, 19.4, -85.6], 4);
    const A = S.arena(-11, 20, -97, 11, 'grumbleboom', { entry: 0, bumpers: 8, bumperColor: 0xff6fb0, goalOpts: { vz: -3.4, vx: -1.5 } });
    for (let i = 0; i < 6; i++) { const a = Math.PI + ((i + 0.5) / 6) * M.TAU; if (Math.abs(M.wrapAngle(a)) < 0.5) continue; lolli(-11 + Math.sin(a) * 9.2, 20, -97 + Math.cos(a) * 9.2, { h: 3.0, r: 1.1 }); }
    L.coinRing(-11, 20.6, -97, 5.5, 10);
    S.cam({ x: -11, z: -73, r: 8, dist: 10, pitch: 34, fade: 2 });

    // ── route ───────────────────────────────────────────────────────────────
    L.at(0, 0, 4.5);
    L.walk(0, -1); L.step('friend', { id: 'f1', x: 5, y: 0, z: 1.5 });
    L.walk(0, -9); L.walk(4, -13);
    L.step('cable', { id: 'wire_f2', x: 5.9, y: 0, z: -16 }); L.step('friend', { id: 'f2', x: 4.5, y: 0, z: -16 });
    L.step('cable', { id: 'fountainCord', x: 3.3, y: 0, z: -20.6 });
    L.step('cable', { id: 'squareCoins', x: -5.9, y: 0, z: -23 });
    L.step('spin', { x: -5, y: 0, z: -24 }); L.step('friend', { id: 'f3', x: -5, y: 0, z: -24 });
    L.step('checkpoint', { id: 'cp1', x: 0, y: 0, z: -29.5 });
    L.walk(0, -31.0); S.climb('ladA', 'up', 0, 4.0, -33.6);
    L.walk(0, -37.2); L.hopTo(0, 4.6, -40.8, { n: 4, arcH: 1.2 });
    L.walk(1.8, -45.2); L.hopTo(4.0, 5.2, -47.8, { n: 4, arcH: 1.2 });
    L.step('friend', { id: 'f4', x: 6.5, y: 5.2, z: -51 });
    L.walk(5, -52.2); S.climb('ladC', 'down', 5, 1.0, -55.5);
    L.step('checkpoint', { id: 'cp2', x: 5, y: 1.0, z: -57 });
    L.step('spin', { x: 1.5, y: 1.0, z: -60 }); L.step('friend', { id: 'f5', x: 1.5, y: 1.0, z: -60 });
    L.step('spin', { x: 9.5, y: 1.0, z: -59.5 }); L.step('friend', { id: 'f10', x: 9.5, y: 1.0, z: -59.5 });
    L.walk(3, -64);
    L.step('bounce', { id: 'tramp1', x: 3, y: 5.5, z: -70.5 }); L.openBetween([3, 1.0, -66], [3, 5.5, -70.5], 1.8);
    L.step('friend', { id: 'f6', x: 1.5, y: 5.5, z: -71.5 });
    L.walk(5.6, -72.3);
    L.step('lift', { id: 'lift1', x: 8, y: 13, z: -77, board: [8, 5.5, -73.5], exit: [8, 13, -73.5] });
    L.step('checkpoint', { id: 'cp3', x: 8, y: 13, z: -77.5 }); L.step('friend', { id: 'f7', x: 12, y: 13, z: -81 });
    L.walk(4.5, -81.5); L.step('slide', { id: 'slide1', x: -10.5, y: 6, z: -71.5 });
    L.step('spin', { x: -13.5, y: 6, z: -70 }); L.step('friend', { id: 'f8', x: -13.5, y: 6, z: -70 });
    L.walk(-11, -77.4); S.climb('ladH1', 'up', -11, 13, -80.5);
    L.step('checkpoint', { id: 'cp4', x: -11, y: 13, z: -81.2 }); L.step('friend', { id: 'f9', x: -8, y: 13, z: -84.5 });
    L.walk(-11, -84.4); S.climb('ladH2', 'up', -11, 20, -88);
    L.step('boss', { id: 'boss', x: A.x, y: A.y, z: A.z }); L.step('goal', { x: A.goal.x, y: A.goal.y, z: A.goal.z });
  });
}

registerWorld({ id: 'topsy', name: 'Topsy Town', friends: 10, pieces: 0, vehicle: 'balloon', build: buildTopsyLevel });
