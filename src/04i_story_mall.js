// ───────────────────────────────────────────────────────────────────────────
// 04i_story_mall.js — World 15 · Mega Mall (story world, the longest one)
// A huge futuristic shopping mall, floor after floor, along -Z:
//   F0 (y 0)  entrance plaza → coffee corner (giant cups, buried friend, coin cable) → fashion store
//             (floating display tables over the runway pit) → escalator up
//   F1 (y 5)  shoe-box climb → button → glass bridge → balcony → drop into the toy store ball pit →
//             shopping-cart ride over the grocery aisles → food court (coin cable) → glass lift
//   F2 (y 10) neon arcade (neon gates) → climbing wall → sports mezzanine (gloves + heavy chain) →
//             escalator down → bookshop → the big escalator to the roof
//   Roof (y 15) under the sky dome: Robo-Vac 9000 and the starship home. 12 friends, 6 checkpoints.
// ───────────────────────────────────────────────────────────────────────────
const THEME_MALL = {
  sky: { kind: 'gradient', top: 0xb4c6e0, horizon: 0xe8e2da, bottom: 0x9ea8bc, stars: false, elevation: 70, azimuth: 160, glow: 0.5 },
  sun: { color: 0xfff2dc, intensity: 2.8 }, hemi: { sky: 0xdfe8ff, ground: 0xb8aea4, intensity: 0.8 }, rim: { color: 0xbfe8ff, intensity: 1.0 },
  fog: { color: 0xcfd6e2, near: 70, far: 230 }, exposure: 0.92, sea: null, clouds: false, ambient: 'sparkles',
  indoor: true, ssr: true, godRays: true,
  bloom: { strength: 0.62, radius: 0.6, threshold: 0.8 }, grade: { saturation: 1.12, contrast: 1.12, vignette: 0.26, tint: 0xf4f6ff },
  deck: { underside: false }, platformLook: 'metal',
};

const KIT_MALL = {
  id: 'mall', theme: THEME_MALL, deckH: 1.2, deckKind: 'ml_deck', roundKind: 'ml_round', wallKind: 'ml_wall', ladder: 'wall', lift: 'glass', mover: 'table', escalator: 'mall', bouncer: 'trampoline', fence: 'ml_rail', platformLook: 'metal',
  arenaLook: { topColor: 0xeef2ff, neon: 0xff5ce1 },
};

function buildMallLevel(world) {
  return storyLevel(world, KIT_MALL, (S) => {
    const L = S.L, r = S.r; const C = MALL_COLORS;
    const shapes = ['ring', 'tri', 'square', 'star', 'heart', 'arrow']; const neons = [C.pink, C.cyan, C.lime, C.orange, C.violet];
    // side walls of the concourse (camera ignores them) with shopfronts, signs and plants in front
    const sides = (y, z1, z2, o = {}) => {
      const len = Math.abs(z2 - z1), zc = (z1 + z2) / 2;
      for (const s of [-1, 1]) { S.wall(s * 12.8, y, zc, 0.6, 9, len, { camIgnore: true, look: { color: 0xf4f2f6, neon: s > 0 ? C.pink : C.cyan } }); S.prop('ml_skylight', s * 6, y, zc, { w: 10, d: Math.min(12, len - 2), h: 11.5 }); }
      const n = Math.max(1, Math.floor(len / 12));
      for (let i = 0; i < n; i++) { const z = z1 - (i + 0.5) * (len / n); for (const s of [-1, 1]) { if (o.skip && o.skip(s, z)) continue; S.prop('ml_shop', s * 11.2, y, z, { w: 9, h: 4.4, d: 2.6, yaw: -s * Math.PI / 2, shape: r.pick(shapes), neon: r.pick(neons), awning: r.pick([C.pink, C.orange, C.cyan, C.lime]), color: r.pick([0xf0eef0, 0xe8f0f4, 0xf4ece8]) }); S.prop('ml_plant', s * 9.0, y, z + 5.2, { s: r.range(0.9, 1.3) }); } }
    };
    const pillars = (y, zs, x = 9.6) => { for (const z of zs) for (const s of [-1, 1]) S.prop('ml_pillar', s * x, y, z, { h: 8.4, r: 0.38, neon: s > 0 ? C.cyan : C.pink }); };

    // ── F0 · 1 entrance plaza ──────────────────────────────────────────────
    S.section('plaza', 12, -8);
    S.deck(0, 0, 1, 24, 18, { h: 2 });
    L.pod(0, 0, 6, Math.PI);
    L.friend('f1', 6, 0, 4); L.coinLine([0, 0.6, 3], [0, 0.6, -5], 5);
    for (const s of [-1, 1]) { S.prop('ml_pillar', s * 3.2, 0, 9, { h: 6.5, r: 0.45, neon: C.pink }); S.prop('ml_plant', s * 8, 0, 7, { s: 1.2 }); S.prop('ml_bench', s * 7, 0, -2, { yaw: s * 0.3 }); }
    S.prop('ml_sign', 0, 0, 9, { shape: 'star', color: C.pink, h: 6.5, hang: false, s: 0.8 }); S.prop('ml_sign', -5, 0, -6, { shape: 'arrow', color: C.cyan, h: 3, yaw: Math.PI });
    L.crate(-4, 0, 3); L.crateStack(4.5, 0, -4, 2); L.critter('blob', -5, 0, -4, { color: 0x9fd8ff });
    sides(0, 10, -8); S.cam({ x: 0, z: 1, r: 10, dist: 10, pitch: 32 });

    // ── F0 · 2 coffee corner: giant cups to hop, buried friend, a coin cable ──
    S.section('coffee', -8, -34);
    S.deck(0, 0, -21, 24, 26, { h: 2 });
    S.round(-6, 1.2, -16, 1.6, { kind: 'ml_cup', h: 1.2, look: { color: 0xffffff, band: C.orange } });
    S.round(-3.8, 2.2, -19.8, 1.5, { kind: 'ml_cup', h: 2.2, look: { color: 0xfff6ec, band: C.pink } });
    S.round(-1.2, 3.1, -23, 1.4, { kind: 'ml_cup', h: 3.1, look: { color: 0xffffff, band: C.cyan } });
    L.friend('f10', -1.2, 3.1, -23); L.coinArc([-6, 1.8, -16], [-1.2, 3.7, -23], 6, 1.0);
    S.buried('f2', 5, 0, -18, Math.PI / 2);                                       // pull the wire toward +x
    S.cable('coffeeCoins', -7, 0, -28, -Math.PI / 2, 'coins', { coins: 12 });     // pull toward -x
    for (const [x, z] of [[6, -26], [9, -22], [8.5, -30]]) S.prop('ml_table', x, 0, z, { color: r.pick([C.orange, C.cyan, C.pink]) });
    S.prop('ml_sign', 2.5, 0, -12, { shape: 'ring', color: C.orange, h: 3.4 }); S.prop('ml_plant', -9, 0, -11, { s: 1.1 }); S.prop('ml_plant', 9.2, 0, -14, { s: 1.0 });
    L.critter('blob', 4, 0, -31, { color: 0xffb3c7 }); L.coinRing(5, 0.6, -22, 2.2, 6);
    L.checkpoint('cp1', 0, 0, -32, 0);
    sides(0, -8, -34); pillars(0, [-21]); S.cam({ x1: -13, z1: -34, x2: 13, z2: -8, dist: 11, pitch: 34, fade: 2 });

    // ── F0 · 3 fashion store: display tables (discs + a mover) over the runway pit ──
    S.section('fashion', -34, -59);
    const plain = { h: 2, look: { trim: false } };
    S.deck(-8, 0, -46.5, 8, 25, plain); S.deck(8, 0, -46.5, 8, 25, plain);          // side floors x ±(4..12)
    S.deck(0, 0, -37.5, 8, 7, plain);                                               // south strip z -41..-34
    S.deck(0, -2.5, -46, 8, 10, { h: 1, look: { topColor: 0xffd8e8 } });          // the runway pit floor z -51..-41
    L.ramp(0, -53, 6, 4, -2.5, 0, { yaw: Math.PI, h: 0.8, kind: 'ramp', look: { top: 'marble', side: 'wall', topColor: 0xf6f4f0 } }); // out of the pit, rising toward -z
    S.deck(0, 0, -57, 8, 4, plain);                                                // north strip z -59..-55
    for (const [i, x, z] of [[1, -1.5, -43], [2, 1.5, -46.5], [3, -1.5, -50]]) L.ent('disc', { id: 'table' + i, x, y: 0.3, z, r: 1.7, h: 0.5, spin: CONFIG.platforms.discSpin * (i === 2 ? -1 : 1), look: 'metal' });
    S.mover('table4', [3.6, 0.3, -43], [3.6, 0.3, -50], { w: 2.6, d: 2.6, look: 'table' });
    L.openBox(-4.2, -55.5, 4.2, -40.5);
    L.coin(-1.5, 1.0, -43); L.coin(1.5, 1.0, -46.5); L.coin(-1.5, 1.0, -50); L.coinLine([-2, -1.9, -49], [2, -1.9, -49], 3);
    S.round(6.5, 1.0, -49, 1.4, { h: 1.0, look: { topColor: 0xffe6f0, neon: C.pink } }); L.friend('f3', 6.5, 1.0, -49);      // the mannequin podium
    L.crateStack(-8, 0, -40, 2, { friend: 'f11' });
    for (const [x, z, sh] of [[-9, -52, 'heart'], [9.5, -41, 'star'], [-9, -44, 'tri']]) S.prop('ml_sign', x, 0, z, { shape: sh, color: r.pick(neons), h: 2.8 });
    S.prop('ml_plant', 9.2, 0, -55, { s: 1.2 }); S.prop('ml_bench', -9, 0, -57, { yaw: Math.PI / 2 }); L.critter('blob', 8.5, 0, -56, { color: 0xc77dff });
    L.checkpoint('cp2', 0, 0, -57, 0);
    sides(0, -34, -59); S.cam({ x1: -13, z1: -59, x2: 13, z2: -34, dist: 11.5, pitch: 36, fade: 2 });

    // ── F0 → F1 escalator ────────────────────────────────────────────────────
    S.section('esc1', -59, -69);
    S.escalator('esc1', 0, 0, -64, { w: 2.8, len: 10, rise: 5, yaw: Math.PI, dir: 'up' });     // low end at z -59, high end at z -69
    S.deck(-6, 0, -64, 12, 10, plain); S.deck(6, 0, -64, 12, 10, plain);                        // floor beside the escalator
    S.prop('ml_sign', -3, 0, -60, { shape: 'arrow', color: C.lime, h: 2.6, yaw: Math.PI / 2 }); sides(0, -59, -69);

    // ── F1 · 4 shoe store: the shoe-box climb, the button and the glass bridge ──
    S.section('shoes', -69, -92);
    S.deck(0, 5, -80, 24, 22, { h: 5.6 });                                          // z -91..-69
    const box = (x, top, z, w, o = {}) => S.block('ml_box', x, top, z, w, w, top - 5, { look: o });
    box(-6, 5.9, -74, 2.4, { shape: 'star' }); box(-6.5, 6.8, -77, 2.4, { shape: 'heart' }); box(-5, 7.7, -80, 2.4, { shape: 'ring' }); box(-7, 8.6, -83, 2.6, { shape: 'tri' });
    S.deck(-8, 8.6, -88, 7, 6, { h: 3.6 });                                         // the ledge x -11.5..-4.5, z -91..-85
    L.checkpoint('cp3', -8, 8.6, -86.2, 0);
    L.ent('button', { id: 'btn1', x: -8, y: 8.6, z: -88.5, target: 'bridge1', look: 'station' });
    L.ent('bridge', { id: 'bridge1', bridge: 'glass', from: [-8, 8.6, -91], to: [-8, 8.6, -101], w: 2.8 });
    L.coinLine([-8, 9.2, -92.5], [-8, 9.2, -99.5], 4); L.coinArc([-6, 6.5, -74], [-7, 9.2, -83], 5, 0.8);
    for (const [x, z] of [[4, -72], [7, -76], [3, -86], [8, -89]]) S.prop('ml_box', x, 5, z, { w: 1.4, d: 1.4, h: 0.9, shape: r.pick(shapes), neon: r.pick(neons) });
    S.prop('ml_sign', 6, 5, -80, { shape: 'arrow', color: C.pink, h: 3.2, yaw: -Math.PI / 2 }); S.prop('ml_plant', 9.2, 5, -72, { s: 1.1 }); L.critter('blob', 5.5, 5, -83, { color: 0xffd34d });
    sides(5, -69, -92); S.cam({ x1: -13, z1: -92, x2: 13, z2: -69, dist: 11.5, pitch: 36, fade: 2 });

    // ── F1 · 5 toy store: the balcony, the ball pit (friend 5) and the stairs out ──
    S.section('toys', -92, -110);
    const tall = { h: 5.6, look: { trim: false } };
    S.deck(-7.5, 5, -100, 9, 18, tall); S.deck(8.5, 5, -100, 7, 18, tall);               // x -12..-3 and 5..12
    S.deck(1, 5, -94.5, 8, 7, tall); S.deck(1, 5, -107.5, 8, 3, tall);                   // z -98..-91 and -109..-106
    S.deck(1, 3.4, -102, 8, 8, { h: 4, look: { topColor: 0xffe6f0, trim: false } }); S.prop('ml_ballpit', 1, 3.4, -102, { w: 7.6, d: 7.6 });   // the pit floor
    S.deck(-8, 8.6, -104, 7, 6, { h: 3.6 });                                        // the balcony x -11.5..-4.5, z -107..-101
    L.friend('f4', -9.5, 8.6, -105); L.coinRing(-8, 9.2, -104, 2, 6); S.prop('ml_rail', -8, 8.6, -107.2, { len: 7 }); S.prop('ml_rail', -11.7, 8.6, -104, { len: 6, yaw: Math.PI / 2 });
    L.open(-4.5, -103, 2.2);
    for (const [i, x, z] of [[1, -2.5, -99.5], [2, 3.2, -100.3], [3, 0.0, -105.2]]) L.ent('sinker', { id: 'ball' + i, x, y: 4.4, z, r: 1.2, h: 1.0, depth: 0.8, sinker: 'ball', color: [0xff5c5c, 0x4fa3ff, 0xffd34d][i - 1] });
    L.friend('f5', -1.2, 3.4, -101.5); L.coinLine([-2, 4.2, -99], [-2, 4.2, -105], 4);
    S.deck(3.5, 4.0, -104.4, 2.4, 1.4, { h: 0.6, look: { trim: false } }); S.deck(3.5, 4.6, -105.5, 2.4, 1.0, { h: 1.2, look: { trim: false } });   // steps out of the pit (north side)
    L.openBox(-3.5, -106.5, 5.5, -97.5);
    for (const [x, z] of [[8, -95], [9.2, -103], [-9, -95]]) S.prop('ml_box', x, 5, z, { w: 1.2, d: 1.2, h: 1.2, shape: r.pick(shapes), neon: r.pick(neons) });
    S.prop('toyblocks', 9, 5, -98, { n: 5 }); S.prop('ml_sign', 9.4, 5, -108, { shape: 'star', color: C.lime, h: 3 });
    sides(5, -92, -110); S.cam({ x1: -13, z1: -110, x2: 13, z2: -92, dist: 12, pitch: 38, fade: 2 });

    // ── F1 · 6 the shopping-cart ride over the grocery aisles ────────────────
    S.section('cart', -110, -136);
    S.deck(0, 2, -122.5, 24, 27, { h: 4, look: { topColor: 0xe8eef4 } });          // the aisles floor z -136..-109 (a missed cart lands here)
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) S.block('ml_shelf', s * (3 + i * 2.2), 3.4, -123, 1.2, 14, 1.4, {});
    L.ramp(-8, -134.5, 4, 5, 2, 5, { yaw: Math.PI, h: 0.8, look: { top: 'marble', side: 'wall', topColor: 0xf6f4f0 } }); // aisles → food court
    S.cart('cart1', [[6.5, 5, -108], [6, 5, -111.5], [4.2, 5, -115.5], [5.5, 4.5, -120], [3, 4.2, -125], [-2.5, 4.4, -129.5], [-5, 5, -133.5], [-4, 5, -136.5]], { base: 2.1 });
    L.coinLine([4.2, 5.7, -115.5], [5.5, 5.2, -120], 3); L.coinLine([3, 4.9, -125], [-2.5, 5.1, -129.5], 3);
    L.openBox(-7, -137, 8, -109.5);
    sides(5, -110, -136, { skip: () => true }); S.cam({ x1: -13, z1: -136, x2: 13, z2: -110, dist: 12, pitch: 36, fade: 2 });

    // ── F1 · 7 food court: checkpoint 4, coin cable, crates (friend 6), the glass lift ──
    S.section('food', -136, -152);
    S.deck(0, 5, -144, 24, 16, { h: 5.6 });                                         // z -152..-136
    L.checkpoint('cp4', 0, 5, -139, 0);
    S.cable('foodCoins', 6, 5, -146, Math.PI / 2, 'coins', { coins: 14 });          // pull toward +x
    L.crateStack(-8, 5, -148, 2, { friend: 'f6' });
    for (const [x, z] of [[-5, -142], [3, -149], [-2, -148.5]]) S.prop('ml_table', x, 5, z, { color: r.pick([C.orange, C.cyan, C.pink]) });
    S.prop('ml_sign', 9.4, 5, -140, { shape: 'ring', color: C.orange, h: 3.4 }); S.prop('ml_plant', 9.2, 5, -150, { s: 1.2 }); S.prop('ml_plant', -9.2, 5, -140, { s: 1.0 });
    L.coinRing(0, 5.6, -144, 3, 8); L.critter('blob', 5, 5, -150, { color: 0x9dff5c });
    S.lift('lift1', [0, 5, -150.2], [0, 10, -150.2], { w: 3, d: 3 });
    L.coinLine([1.2, 6.2, -150.2], [1.2, 9.4, -150.2], 4);
    sides(5, -136, -152); S.cam({ x1: -13, z1: -152, x2: 13, z2: -136, dist: 11, pitch: 34, fade: 2 });

    // ── F2 · 8 neon arcade: three neon gates between low walls, friend 7 ──
    S.section('arcade', -152, -176);
    S.deck(0, 10, -163.5, 20, 25, { h: 10.6 });                                     // z -176..-151
    for (const s of [-1, 1]) S.wall(s * 3.3, 10, -165, 0.5, 0.8, 16, { look: { neon: C.lime } });
    for (const [k, z, phase] of [[1, -160, 0], [2, -166, 1.15], [3, -172, 2.3]]) L.ent('laser', { id: 'gate' + k, x: 0, y: 10, z, w: 6, yaw: 0, phase, style: 'neon' });
    L.coin(0, 10.6, -163); L.coin(0, 10.6, -169); L.coinLine([-1.5, 10.6, -175], [1.5, 10.6, -175], 3);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) S.prop('ml_cabinet', s * 6.5, 10, -156 - i * 5, { yaw: -s * Math.PI / 2, color: r.pick(neons), screen: r.pick([C.cyan, C.lime, C.pink]) });
    L.friend('f7', 6, 10, -174); L.coinRing(6, 10.6, -174, 1.6, 5);
    sides(10, -152, -176, { skip: () => true }); S.cam({ x1: -11, z1: -176, x2: 11, z2: -152, dist: 10.5, pitch: 36, fade: 2 });

    // ── F2 · 9 sports store: climbing wall up to the mezzanine (gloves + heavy chain), escalator down ──
    S.section('sports', -176, -196);
    S.deck(0, 10, -186, 24, 20, { h: 10.6 });                                       // z -196..-176
    S.deck(-5, 14, -192, 14, 8, { h: 4 });                                          // mezzanine x -12..2, z -196..-188
    S.ladder('wall1', -5, 10, -188, 4, 0);                                          // the climbing wall on the mezzanine's south face
    L.ent('gloves', { id: 'gloves1', x: -9, y: 14, z: -193 });
    S.pull('sportsChain', 0, 14, -192, -Math.PI / 2, { heavy: true, reward: 'coins', coins: 16 });   // pull toward -x along the mezzanine
    L.friend('f8', -10.5, 14, -190.5); L.coinLine([-7, 14.6, -195], [-1, 14.6, -195], 4);
    S.prop('ml_rail', -5, 14, -187.8, { len: 14 }); S.prop('ml_hoop', 8, 10, -194, { yaw: Math.PI }); S.prop('ml_balls', 9, 10, -180, { yaw: 0.4 }); S.prop('ml_balls', -9, 10, -179, { yaw: -0.3 });
    S.escalator('esc2', 5, 10, -186.7, { w: 2.6, len: 8, rise: 4, yaw: -Math.PI / 2, dir: 'down' }); // high end at x 1 (the mezzanine), low end at x 9
    L.critter('blob', 6, 10, -180, { color: 0xff9d5c });
    sides(10, -176, -196, { skip: () => true }); S.cam({ x1: -13, z1: -196, x2: 13, z2: -176, dist: 12, pitch: 38, fade: 2 });

    // ── F2 · 10 bookshop: shelf hops to the reading nook (friend 9), then the big escalator ──
    S.section('books', -196, -214);
    S.deck(0, 10, -205, 24, 18, { h: 10.6 });                                       // z -214..-196
    L.checkpoint('cp5', 0, 10, -198, 0);
    S.block('ml_shelf', 3, 10.8, -200, 3, 1.4, 0.8, {}); S.block('ml_shelf', 3, 11.6, -203, 3, 1.4, 1.6, {}); S.block('ml_shelf', 3, 12.4, -206, 3, 1.4, 2.4, {});
    S.deck(3, 12.4, -210, 6, 4, { h: 2.4 });                                        // the reading nook x 0..6, z -212..-208
    L.friend('f9', 3, 12.4, -211); L.coinRing(3, 13, -210, 1.6, 5); S.prop('ml_bench', 1, 12.4, -209, { yaw: 0.2 });
    for (const [x, z, yaw] of [[-7, -200, 0], [-7, -206, 0], [-7, -212, 0], [9, -210, Math.PI / 2]]) S.block('ml_shelf', x, 12.0, z, 4, 1.2, 2.0, { yaw });
    S.prop('ml_plant', 8.6, 10, -198, { s: 1.1 }); S.prop('ml_sign', -3, 10, -212.5, { shape: 'arrow', color: C.cyan, h: 3, yaw: Math.PI / 2 });
    S.escalator('esc3', -4, 10, -220, { w: 3, len: 12, rise: 5, yaw: Math.PI, dir: 'up' });   // low end z -214, high end z -226 (the roof)
    S.deck(4, 10, -220, 16, 12, { h: 10.6, look: { trim: false } });                // floor beside the big escalator
    sides(10, -196, -226, { skip: () => true }); S.cam({ x1: -13, z1: -226, x2: 13, z2: -196, dist: 12, pitch: 36, fade: 2 });

    // ── Roof: checkpoint 6, friend 12, the sky dome arena ──
    S.section('roof', -226, -266);
    S.deck(0, 15, -232, 24, 12, { h: 15.6 });                                       // z -238..-226
    S.deck(0, 15, -239, 6, 4, { h: 15.6 });                                         // bridge to the dome
    L.checkpoint('cp6', -4, 15, -228, 0); L.friend('f12', 6, 15, -230); L.coinRing(6, 15.6, -230, 1.8, 6);
    for (const s of [-1, 1]) { S.prop('ml_rail', s * 11.8, 15, -232, { len: 12, yaw: Math.PI / 2 }); S.prop('ml_plant', s * 9, 15, -235, { s: 1.3 }); }
    S.prop('ml_sign', 0, 15, -227.5, { shape: 'star', color: C.pink, h: 3.6, s: 0.7 });
    const A = S.arena(0, 15, -251, 11, 'robovac', { entry: 0, ammo: { kind: 'star', n: 4 }, goalOpts: { vz: -3.6, vx: -1.2 }, camDist: 13.5 });
    S.prop('ml_dome', 0, 15, -251, { r: 13.5 });
    L.coinRing(0, 15.6, -251, 5.5, 10);

    // ── route ───────────────────────────────────────────────────────────────
    L.at(0, 0, 6);
    L.walk(0, 3); L.step('friend', { id: 'f1', x: 6, y: 0, z: 4 });
    L.walk(-6, -10); L.walk(-6, -13.8);
    L.hopTo(-6, 1.2, -16, { coins: false }); L.hopTo(-3.8, 2.2, -19.8, { coins: false }); L.hopTo(-1.2, 3.1, -23, { coins: false });
    L.step('friend', { id: 'f10', x: -1.2, y: 3.1, z: -23 });
    L.open(1, -25, 2.5); L.drop(2.2, 0, -26);
    L.step('cable', { id: 'wire_f2', x: 6.5, y: 0, z: -18 }); L.step('friend', { id: 'f2', x: 5, y: 0, z: -18 });
    L.step('cable', { id: 'coffeeCoins', x: -8.5, y: 0, z: -28 });
    L.step('checkpoint', { id: 'cp1', x: 0, y: 0, z: -32 });
    L.walk(-6, -38); L.step('spin', { x: -8, y: 0, z: -40 }); L.step('friend', { id: 'f11', x: -8, y: 0, z: -40 });
    L.walk(-1.5, -39.5);
    L.hopTo(-1.5, 0.3, -43, { coins: false, pad: 1.6 }); L.hopTo(1.5, 0.3, -46.5, { coins: false, pad: 1.6 }); L.hopTo(-1.5, 0.3, -50, { coins: false, pad: 1.6 });
    L.hopTo(0, -1.1, -53.2, { coins: false, pad: 1.6 }); L.walk(0, -56.5, 0);
    L.walk(6.5, -52.5); L.hopTo(6.5, 1.0, -49.8, { coins: false }); L.step('friend', { id: 'f3', x: 6.5, y: 1.0, z: -49 });
    L.open(6.5, -52, 2.2); L.drop(6.5, 0, -52.5); L.walk(0, -57);
    L.step('checkpoint', { id: 'cp2', x: 0, y: 0, z: -57 });
    S.ride('esc1', 0, 5, -71);
    L.walk(-6, -72.2);
    L.hopTo(-6, 5.9, -74, { coins: false }); L.hopTo(-6.5, 6.8, -77, { coins: false }); L.hopTo(-5, 7.7, -80, { coins: false }); L.hopTo(-7, 8.6, -83, { coins: false }); L.hopTo(-8, 8.6, -85.6, { coins: false });
    L.step('checkpoint', { id: 'cp3', x: -8, y: 8.6, z: -86.2 });
    L.step('button', { id: 'btn1', x: -8, y: 8.6, z: -88.5 });
    L.walk(-8, -96, 8.6); L.walk(-8, -103, 8.6);
    L.step('friend', { id: 'f4', x: -9.5, y: 8.6, z: -105 });
    L.walk(-5, -103); L.drop(-3.8, 5, -103);
    L.drop(-1.5, 3.4, -102); L.step('friend', { id: 'f5', x: -1.2, y: 3.4, z: -101.5 });
    L.walk(1.5, -104.4, 3.4); L.hopTo(3.5, 4.0, -104.4, { coins: false, pad: 1.4 }); L.hopTo(3.5, 4.6, -105.5, { coins: false, pad: 1.4 }); L.hopTo(2.5, 5, -107.3, { coins: false, pad: 1.4 });
    L.walk(5.5, -105.4);
    L.step('cart', { id: 'cart1', x: -3, y: 5, z: -139 });
    L.step('checkpoint', { id: 'cp4', x: 0, y: 5, z: -139 });
    L.step('cable', { id: 'foodCoins', x: 7.5, y: 5, z: -146 });
    L.step('spin', { x: -8, y: 5, z: -148 }); L.step('friend', { id: 'f6', x: -8, y: 5, z: -148 });
    L.walk(0, -147.5);
    L.step('lift', { id: 'lift1', x: 0, y: 10, z: -154, board: [0, 5, -150.2], exit: [0, 10, -150.2] });
    L.step('laser', { id: 'gate1', x: 0, y: 10, z: -162 }); L.step('laser', { id: 'gate2', x: 0, y: 10, z: -168 }); L.step('laser', { id: 'gate3', x: 0, y: 10, z: -174 });
    L.step('friend', { id: 'f7', x: 6, y: 10, z: -174 });
    L.walk(-5, -184.5); S.climb('wall1', 'up', -5, 14, -190);
    L.step('gloves', { id: 'gloves1', x: -9, y: 14, z: -193 });
    L.step('cable', { id: 'sportsChain', x: -1.5, y: 14, z: -192 });
    L.step('friend', { id: 'f8', x: -10.5, y: 14, z: -190.5 });
    L.walk(0.5, -189.2, 14); S.ride('esc2', 10, 10, -186.7);
    L.walk(0, -198, 10); L.step('checkpoint', { id: 'cp5', x: 0, y: 10, z: -198 });
    L.walk(3, -198.6); L.hopTo(3, 10.8, -200, { coins: false }); L.hopTo(3, 11.6, -203, { coins: false }); L.hopTo(3, 12.4, -206, { coins: false }); L.hopTo(3, 12.4, -208.8, { coins: false });
    L.step('friend', { id: 'f9', x: 3, y: 12.4, z: -211 });
    L.open(-0.5, -210, 2.2); L.drop(-1.5, 10, -210);
    L.walk(-4, -213); S.ride('esc3', -4, 15, -228);
    L.step('checkpoint', { id: 'cp6', x: -4, y: 15, z: -228 }); L.step('friend', { id: 'f12', x: 6, y: 15, z: -230 });
    L.walk(0, -238);
    L.step('boss', { id: 'boss', x: A.x, y: A.y, z: A.z }); L.step('goal', { x: A.goal.x, y: A.goal.y, z: A.goal.z });
  });
}

registerWorld({ id: 'mall', name: 'Mega Mall', friends: 12, pieces: 0, vehicle: 'starship', build: buildMallLevel });
