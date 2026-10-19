// ───────────────────────────────────────────────────────────────────────────
// 04d_level_candy.js — World 4 · Candy Kingdom (hand-built)
// Everything is made of sweets. The level runs "into the screen" along -Z:
// candy plate 0 → step lesson 0.6/1.2/1.9 → cupcake garden 1.9 (cupcake pad up to friend 1, a
// jelly block up to the chocolate ledge 4.5) → cotton-candy chain 4.5 → the giant cake: plate 2.2,
// spiral ramps around three tiers 5.2 / 8.4 / 11.6 → rainbow slide down to 3.6 → gummy garden →
// hover gap → whipped-cream corridor → buried friend → jelly-tower detour (super bounce) → balloon.
// Side detour after the slide: the Dash Booster suit (friend 10 behind a cracked chocolate wall).
// 10 friends, 4 checkpoints; hazards only bump.
// ───────────────────────────────────────────────────────────────────────────
const THEME_CANDY = {
  sky: { kind: 'gradient', top: 0x8fd0ff, horizon: 0xffc8e6, bottom: 0xffe9f4 },
  sun: { color: 0xfff0e0, intensity: 3.0 }, hemi: { sky: 0xbfe0ff, ground: 0xffb0d8, intensity: 0.9 }, rim: { color: 0xffd8ee, intensity: 1.2 },
  fog: { color: 0xfadcec, near: 70, far: 260 }, exposure: 1.05,
  sea: { kind: 'jelly', level: -5, color: 0xff8fc8, deep: 0xd04a8a }, clouds: true, ambient: 'sparkles',
  bloom: { strength: 0.55, radius: 0.6, threshold: 0.85 }, grade: { saturation: 1.18, contrast: 1.04, vignette: 0.22, tint: 0xfff0f4 },
  deck: { top: 'candy', side: 'stripes', topColor: 0xfff0f8, sideColor: 0xff9fcf }, platformLook: 'candy',
  decor: (data) => buildCandySprinkles(data),
};

function buildCandyLevel(world) {
  const L = new LevelBuilder(world, { theme: THEME_CANDY });
  const r = rng.fork('candy'); const PAL = CANDY_PALETTE;
  // ── looks ──
  const plate = { top: 'checker', topColor: 0xfff4f8, side: 'stripes', sideColor: 0xff9fcf, underside: false };
  const tiles = { top: 'tiles', topColor: 0xffe9f4 }, dots = { top: 'dots', topColor: 0xfff4f8 }, checker = { top: 'checker', topColor: 0xfff4f8 };
  const choco = { top: 'tiles', topColor: 0x8a5a3a, side: 'tiles', sideColor: 0x6b3e26, rockColor: 0x5a3a26 };
  const rampLook = { top: 'dots', topColor: 0xfff4f8, side: 'stripes', sideColor: 0xff9fcf };
  const landLook = { top: 'dots', topColor: 0xfff4f8, side: 'stripes', sideColor: 0xffb3dd, underside: false };
  // ── decoration helpers (visual only) ──
  const gumdrops = (x, z, n, rad, y) => { for (let i = 0; i < n; i++) L.prop('gumdrop', x + r.range(-rad, rad), y, z + r.range(-rad, rad), { r: r.range(0.35, 0.6), color: r.pick(PAL) }); };
  const macarons = (x, z, n, rad, y) => { for (let i = 0; i < n; i++) L.prop('macaron', x + r.range(-rad, rad), y, z + r.range(-rad, rad), { r: r.range(0.4, 0.6), yaw: r.range(0, M.TAU), color: r.pick([0xffb3dd, 0xc8f0d8, 0xffe9a8, 0xd8c8ff]) }); };
  const canes = (x, z, n, rad, y) => { for (let i = 0; i < n; i++) L.prop('candycane', x + r.range(-rad, rad), y, z + r.range(-rad, rad), { h: r.range(1.8, 2.6), yaw: r.range(0, M.TAU), tilt: r.range(-0.15, 0.15), color: r.pick([0xff3b5c, 0x5cc8ff, 0x7dde6a]) }); };
  const lolly = (x, y, z, color, s = 1) => L.prop('lollipop', x, y, z, { r: 1.1 * s, h: 3.2 * s, color, yaw: r.range(-0.6, 0.6) });

  // 1 ── arrival: a candy plate with the pod, friend-free toys and lollipop trees ────────────────
  L.section('arrival', 10, -7);
  L.round(0, 0, 0, 7, { h: 2.2, look: plate });
  L.pod(0, 0, 3.5, Math.PI);
  L.coinLine([0, 0.6, 1], [0, 0.6, -5], 5);
  L.crate(-3, 0, -1); L.crate(-3, 0, -3); L.crateStack(3, 0, -4, 2);
  lolly(-5.2, 0, -3.2, 0xff6fb0); lolly(5.2, 0, 4.2, 0x5cc8ff, 0.9); lolly(-5.4, 0, 2.6, 0xffe066, 0.7);
  L.pieceWall({ id: 'pw1', x: -4.5, y: 0, z: 0.4, yaw: Math.PI / 2, color: 0x8a5a3a, tex: 'tiles' });   // puzzle piece 1: a chocolate slab on the arrival plate
  L.prop('donut', 5.8, 0, -1.4, { r: 0.6, color: 0xff8fc8, yaw: 0.6 }); L.prop('chocobar', 4.6, 0, 1.0, { w: 1.6, d: 1.1, nx: 3, nz: 2, yaw: 0.4 });
  gumdrops(-2, 4, 5, 1.6, 0); gumdrops(2.5, -1.5, 4, 1.2, 0); macarons(-4.5, 4.5, 2, 0.8, 0); canes(4.5, -3.5, 2, 0.6, 0);
  L.cam({ x: 0, z: 0, r: 9, dist: 9.5, pitch: 30 });

  // 2 ── step lesson: 0.6, 1.2, then a 1.9 ledge ───────────────────────────────────────────────
  L.section('lesson', -7, -25);
  L.deck(0, 0, -9.5, 8, 6, { h: 1.6, look: tiles }); gumdrops(-3, -9.5, 3, 0.6, 0); gumdrops(3, -9.5, 3, 0.6, 0);
  L.deck(0, 0.6, -14, 6, 3, { h: 2.2, look: dots }); L.deck(0, 1.2, -17, 6, 3, { h: 2.8, look: checker }); L.deck(0, 1.9, -21.5, 6, 6, { h: 3.5 });
  L.coin(-1.5, 1.2, -14); L.coin(1.5, 1.2, -14); L.coin(-1.5, 1.8, -17); L.coin(1.5, 1.8, -17); L.coinLine([-2, 2.5, -21.5], [2, 2.5, -21.5], 3);
  L.prop('candycane', 2.8, 0, -8, { h: 2.4, yaw: 0.4 }); L.prop('candycane', -2.6, 1.9, -23.6, { h: 2.2, yaw: 2.4, color: 0x5cc8ff }); macarons(2.2, -23.2, 2, 0.5, 1.9);

  // 3 ── first hop: a 2.0 gap with a coin arc ─────────────────────────────────────────────────
  L.section('hop', -25, -32);
  L.deck(0, 1.9, -29.5, 6, 6, { h: 3.5, look: tiles }); gumdrops(-2.2, -30.5, 2, 0.5, 1.9);

  // 4 ── cupcake garden: a cupcake pad up to the cupcake tower (friend 1), a jelly block up to the ledge
  L.section('garden', -32, -47);
  L.round(0, 1.9, -39, 6.5, { h: 3.6, look: plate });
  const CUP = [-2.0, 1.9, -37.4], TOWER = [3.0, 5.6, -41.2];
  L.ent('bouncer', { id: 'cupcake1', x: CUP[0], y: CUP[1], z: CUP[2], bouncer: 'cupcake', r: 1.3, top: 1.0, height: 4.0, color: 0xff9fcf });
  L.round(TOWER[0], TOWER[1], TOWER[2], 2.0, { h: 3.7, kind: 'cupcaketower', look: { color: 0xff9fcf } });
  L.friend('f1', TOWER[0] + 0.3, TOWER[1], TOWER[2] - 0.4);
  L.coinArc([CUP[0] + 0.6, 3.4, CUP[2] - 0.5], [TOWER[0], 6.2, TOWER[2]], 4, 1.4); L.coinRing(TOWER[0], 6.2, TOWER[2], 1.4, 5);
  L.critter('gummy', -4.2, 1.9, -41.5, { color: 0x7dde6a }); L.critter('gummy', 3.6, 1.9, -35.4, { color: 0xffe066 });
  const JB0 = [-2.6, 1.9, -44.0];
  L.ent('bouncer', { id: 'jelly1', x: JB0[0], y: JB0[1], z: JB0[2], bouncer: 'jelly', r: 1.4, top: 1.2, height: 2.6, color: 0x7dde6a });
  lolly(-5.6, 1.9, -36.2, 0xff6fb0, 0.9); lolly(5.4, 1.9, -43.4, 0xb07dff, 0.8); L.prop('donut', 4.8, 1.9, -37.6, { r: 0.55, color: 0x5cc8ff, yaw: 1.2 });
  gumdrops(-4.5, -38.5, 3, 1.0, 1.9); macarons(1.5, -34.5, 2, 0.7, 1.9); canes(-1, -34.2, 2, 0.6, 1.9);
  L.cam({ x: 0, z: -39, r: 8.5, dist: 10, pitch: 32 });

  // 5 ── chocolate ledge: checkpoint 1 before the cotton-candy chain ──────────────────────────
  L.section('ledge', -47, -59);
  L.deck(-1, 4.5, -52.5, 8, 11, { h: 3.2, look: choco });
  L.coinArc([JB0[0], 3.6, JB0[2] - 1], [-2.2, 5.1, -48.5], 4, 1.6); L.coinLine([-1, 5.1, -50], [-1, 5.1, -56], 4);
  L.critter('gummy', 1.4, 4.5, -51.5, { color: 0xff6fb0 });
  L.checkpoint('cp1', -1, 4.5, -55.5, 0);
  L.prop('chocobar', 2.2, 4.5, -49.2, { w: 1.4, d: 1.0, nx: 3, nz: 2, yaw: 0.5, tilt: 0 }); canes(-4.2, -50, 2, 0.5, 4.5); gumdrops(-3.8, -57, 3, 0.7, 4.5);

  // 6 ── cotton-candy chain: three sinking clouds (friend 8 rides the middle one) down to the cake plate
  L.section('clouds', -59, -75);
  const C1 = [-1, 4.5, -62.0], C2 = [0.5, 4.5, -66.4], C3 = [-1, 4.5, -71.2];
  L.ent('sinker', { id: 'cloud1', x: C1[0], y: C1[1], z: C1[2], sinker: 'cotton', r: 1.6, depth: 1.2, color: 0xffb3dd });
  L.ent('sinker', { id: 'cloud2', x: C2[0], y: C2[1], z: C2[2], sinker: 'cotton', r: 1.6, depth: 1.2, color: 0xbfe0ff });
  L.ent('sinker', { id: 'cloud3', x: C3[0], y: C3[1], z: C3[2], sinker: 'cotton', r: 1.6, depth: 1.2, color: 0xffb3dd });
  L.friend('f8', C2[0], C2[1], C2[2]);

  // 7 ── the giant cake: plate 2.2, tiers 5.2 / 8.4 / 11.6, a spiral of short ramps and landings around them
  L.section('cake', -75, -100);
  const cx = 0, cz = -87;
  L.round(cx, 2.2, cz, 12, { h: 4.4, look: plate });
  L.round(cx, 5.2, cz, 8.0, { h: 3.0, kind: 'caketier', look: { sideColor: 0xffc2e2, topColor: 0xfff4f8 } });
  L.round(cx, 8.4, cz, 5.4, { h: 3.2, kind: 'caketier', look: { sideColor: 0xc8f0d8, topColor: 0xfff4f8 } });
  L.round(cx, 11.6, cz, 3.2, { h: 3.2, kind: 'caketier', look: { sideColor: 0xe0c8ff, topColor: 0xfff4f8 } });
  L.prop('frosting', cx, 5.2, cz, { r: 8.0, color: 0xfff4f8 }); L.prop('frosting', cx, 8.4, cz, { r: 5.4, color: 0xfff4f8 }); L.prop('frosting', cx, 11.6, cz, { r: 3.2, color: 0xfff4f8 });
  // spiral(R, a0, da, n, y0, dy, w, landR, inset): n ramp segments of da degrees around the centre, rising dy each,
  // joined by round landings; the last landing is bigger and pulled inward so it overlaps the tier top. A landing's
  // top sits a little below its joint height (60 % of the incoming ramp's rise across the disc) so the disc never
  // forms a step taller than Leo's step height where the ramp meets it; the ramps themselves carry the walk.
  const spiral = (R, a0, da, n, y0, dy, w, landR, inset) => {
    const pts = [], chords = [];
    for (let k = 0; k <= n; k++) { const a = a0 + k * da, rad = k === n ? R - inset : R; pts.push([cx + Math.sin(a) * rad, y0 + k * dy, cz + Math.cos(a) * rad]); }
    for (let k = 0; k < n; k++) {
      const [ax, ay, az] = pts[k], [bx, by, bz] = pts[k + 1]; const len = Math.hypot(bx - ax, bz - az); chords.push(len);
      L.ramp((ax + bx) / 2, (az + bz) / 2, w, len + 0.4, ay, by, { yaw: Math.atan2(bx - ax, bz - az), h: 0.8, look: rampLook });
    }
    pts.forEach(([x, y, z], k) => { const rad = k === n ? landR + 0.5 : landR; const drop = k === 0 ? 0 : 0.6 * (dy / chords[k - 1]) * rad; L.round(x, y - drop, z, rad, { h: 0.9, look: landLook }); });
    for (let k = 1; k < n; k += 2) L.coin(pts[k][0], pts[k][1] + 0.7, pts[k][2]);
    return pts;
  };
  const SPIRAL_A = spiral(9.75, 0, M.deg(30), 5, 2.2, 0.6, 3.2, 1.9, 0.9);          // plate → tier A top (150°)
  const SPIRAL_B = spiral(7.0, M.deg(180), M.deg(36), 4, 5.2, 0.8, 2.8, 1.7, 0.8);   // tier A top → tier B top (144°)
  const SPIRAL_C = spiral(4.7, 0, M.deg(40), 5, 8.4, 0.64, 2.6, 1.5, 0.7);          // tier B top → summit (200°)
  L.coinRing(cx, 5.8, cz, 6.8, 10); L.coinRing(cx, 9.0, cz, 4.4, 8);
  // summit: friend 2, checkpoint 2 and the candles
  L.friend('f2', 0.8, 11.6, -85.8);
  L.checkpoint('cp2', -0.4, 11.6, -89.2, 0);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU + 0.3; L.prop('candle', cx + Math.cos(a) * 2.5, 11.6, cz + Math.sin(a) * 2.5, { h: r.range(1.3, 1.8), color: PAL[i % PAL.length] }); }
  // plate decoration
  for (let i = 0; i < 7; i++) { const a = M.deg(195 + i * 24); const d = r.range(9.6, 11.2); lolly(cx + Math.sin(a) * d, 2.2, cz + Math.cos(a) * d, PAL[i % PAL.length], r.range(0.7, 1.1)); }
  gumdrops(-9, -82, 4, 1.4, 2.2); macarons(9.5, -91, 3, 1.2, 2.2); canes(-3, -78.5, 3, 1.2, 2.2);
  L.critter('gummy', -6, 2.2, -92, { color: 0x5cc8ff });
  L.cam({ x: cx, z: cz, rIn: 2.0, rOut: 13.5, orbit: true, dist: 10.5, pitch: 30 });

  // 8 ── rainbow slide: from the summit's west edge (clear of the last landing) down to the sugar deck at 3.6
  L.section('slide', -100, -118);
  const SL = [[-3.0, 11.6, -88.0], [-5.0, 10.6, -92.0], [-5.6, 8.8, -98.0], [-4.0, 6.8, -105.0], [-2.0, 5.3, -111.0], [-0.6, 4.4, -117.0], [0, 4.1, -121.5]];
  L.ent('slide', { id: 'rainbow', slide: 'slide', x: SL[0][0], y: SL[0][1], z: SL[0][2], pts: SL, w: 2.4, speed: 7.5, color: 0xff8fc8, look: 'rainbow', jumpOff: false });
  for (let i = 1; i < 6; i++) L.coin(SL[i][0], SL[i][1] + 0.8, SL[i][2]);

  // 9 ── sugar deck and gummy garden: friend 3 (slide end), friend 4 in a gummy bush, friend 5 on crates
  L.section('garden2', -118, -154);
  const Y2 = 3.6;
  L.deck(0, Y2, -128, 10, 20, { h: 3.4, look: dots });
  L.friend('f3', 3.2, Y2, -129.5); L.coinRing(0, Y2 + 0.6, -131, 2.4, 6);
  L.deck(0, Y2, -144, 14, 12, { h: 3.4 });
  L.ent('gummybush', { id: 'gbush1', x: -4.6, y: Y2, z: -142.5, friend: 'f4', color: 0xff6fb0 }); L.friend('f4', -4.6, Y2, -142.5).hidden = true;
  L.ent('gummybush', { id: 'gbush2', x: 5.0, y: Y2, z: -140.2, color: 0x5cc8ff }); L.ent('gummybush', { id: 'gbush3', x: -1.5, y: Y2, z: -148.4, color: 0xffe066 });
  L.crateStack(4.6, Y2, -146.5, 3, { friend: 'f5' });
  L.pieceWall({ id: 'pw2', x: -4.0, y: Y2, z: -146.0, floor: true, color: 0xffe9a8, tex: 'checker' });   // puzzle piece 2: a wafer trapdoor in the gummy garden
  L.critter('gummy', -1.5, Y2, -139.5, { color: 0xb07dff }); L.critter('gummy', 2.4, Y2, -144.2, { color: 0x7dde6a });
  L.coinLine([-3, Y2 + 0.6, -145.5], [3, Y2 + 0.6, -145.5], 4);
  lolly(-6.2, Y2, -124, 0xff6fb0); lolly(6.2, Y2, -135, 0x7dde6a, 0.9); lolly(-6.4, Y2, -147.5, 0x5cc8ff, 0.8);
  L.prop('donut', -4.2, Y2, -126.5, { r: 0.6, color: 0xffe066, yaw: 0.3 }); L.prop('chocobar', 6.0, Y2, -142.5, { w: 1.6, d: 1.1, nx: 3, nz: 2, yaw: -0.4 });
  gumdrops(-3, -122, 4, 1.4, Y2); macarons(3.6, -124.5, 2, 0.8, Y2); canes(0, -136.5, 3, 1.4, Y2); gumdrops(6, -149, 2, 0.5, Y2);

  // 9b ── Dash Booster detour (branches +x from the sugar deck at z −128): the rocket-pack pedestal on a
  // candy ledge, three dash hops over 4.5–5.0 gaps (hover-crossable, coins mark the line), a cracked
  // chocolate wall hiding friend 10 and a coin ring, then a drop onto a lower licorice walkway that leads
  // back to the ledge (suit-off pad at its end, one small jump up). The detour ends where it started.
  L.section('dashway', -134, -119, { box: { x1: 5, z1: -134, x2: 45, z2: -119 } });
  const DY = Y2 - 1.4; // the return walkway
  const D0 = [8.5, Y2, -128], D1 = [18.5, Y2, -128], D2 = [27.3, Y2, -128], D3 = [38.9, Y2, -128];
  L.deck(D0[0], Y2, D0[2], 7, 6, { h: 3.4, look: tiles });            // x 5..12
  L.deck(D1[0], Y2, D1[2], 4, 4, { h: 3.4, look: dots });             // x 16.5..20.5  (gap 4.5)
  L.deck(D2[0], Y2, D2[2], 4, 4, { h: 3.4, look: checker });          // x 25.3..29.3  (gap 4.8)
  L.deck(D3[0], Y2, D3[2], 10, 6, { h: 3.4, look: choco });           // x 33.9..43.9  (gap 4.6), the friend room behind the wall
  L.deck(24.5, DY, -122.4, 35, 3.2, { h: 2.4, look: choco });         // return walkway x 7..42
  L.suit('suit_dash', 'dash', 8.5, Y2, -129.6);
  L.crackwall('choco_wall', 37.4, Y2, -128, 6.6, 3.4, 0.6, Math.PI / 2, { color: 0x6b3e26, coins: 8 });
  L.friend('f10', 41.4, Y2, -128);
  L.coinRing(41.0, Y2 + 0.6, -128, 1.6, 6);
  L.suitoff(9.5, DY, -122.4, 1.1);
  for (const [a, b] of [[D0, D1], [D1, D2], [D2, D3]]) { L.coinLine([a[0] + 2.4, Y2 + 1.2, -128], [b[0] - 1.6, Y2 + 1.2, -128], 4); L.openBetween(a, b, 2.0); }
  L.openBetween([39.5, Y2, -127], [39.5, DY, -122.4], 1.6); L.openBetween([9.0, DY, -123.3], [9.0, Y2, -126.0], 1.6);
  L.coinLine([38, DY + 0.6, -122.4], [12, DY + 0.6, -122.4], 7); L.coinArc([9.0, DY + 0.6, -123.3], [9.0, Y2 + 0.6, -126.0], 3, 1.2);
  L.prop('chocobar', 35.0, Y2, -125.6, { w: 1.4, d: 1.0, nx: 3, nz: 2, yaw: 0.6 }); lolly(42.6, Y2, -125.4, 0xffe066, 0.8); lolly(12.4, Y2, -130.6, 0xb07dff, 0.8);
  gumdrops(18.5, -126.2, 2, 0.6, Y2); macarons(27.3, -129.6, 2, 0.5, Y2); canes(40.5, -130.4, 2, 0.5, Y2); gumdrops(20, -121.3, 4, 1.2, DY); macarons(31, -121.6, 3, 1.0, DY);
  L.cam({ x1: 5, z1: -135, x2: 45, z2: -119, dist: 11, pitch: 34, fade: 2 });
  // hover gap of 4.9 with a floating coin line
  L.coinLine([0, Y2 + 2.0, -151.5], [0, Y2 + 1.8, -154.2], 4);
  L.deck(0, Y2, -158, 6, 6.2, { h: 3.4, look: tiles });
  L.checkpoint('cp3', 0, Y2, -158, 0);

  // 10 ── whipped-cream corridor: four staggered cream jets between candy-stripe walls ───────────
  L.section('cream', -154, -181);
  L.deck(0, Y2, -171, 5, 20, { h: 3.0, look: dots });
  for (const sx of [-1, 1]) L.wall(sx * 2.75, Y2, -171, 0.5, 0.8, 20, { look: { color: 0xffffff, tex: 'stripes' } });
  const JETS = [[-1.0, -165, 0], [1.0, -169, 1.4], [-1.0, -173, 0.7], [1.0, -177, 2.1]];
  JETS.forEach(([x, z, phase], k) => L.ent('jet', { id: 'jet' + (k + 1), jet: 'cream', x, y: Y2, z, dir: [0, 1, 0], len: 3, r: 0.9, on: 1.0, off: 1.8, phase }));
  for (const z of [-163, -167, -171, -175, -179]) L.coin(0, Y2 + 0.6, z);
  L.cam({ x1: -5, z1: -181, x2: 5, z2: -161, dist: 10, pitch: 38 });

  // 11 ── behind the corridor: friend 6 is buried (pull the wire toward -z); the tower detour branches to +x
  L.section('tower', -193, -179, { box: { x1: 6, z1: -193, x2: 19, z2: -179 } });
  L.section('exit', -181, -193);
  L.deck(0, Y2, -186.5, 12, 11, { h: 3.0 });
  L.buried('f6', 0, Y2, -183.6, Math.PI);
  L.coinRing(0, Y2 + 0.6, -188.5, 2.2, 6);
  L.critter('gummy', -3.8, Y2, -189.5, { color: 0xffe066 });
  L.pieceWall({ id: 'pw3', x: 4.2, y: Y2, z: -187.8, yaw: Math.PI / 2, color: 0xffb3dd, tex: 'dots' });   // puzzle piece 3: a candy wall by the jelly tower
  lolly(-5.2, Y2, -184, 0xff6fb0, 0.9); lolly(-5.2, Y2, -190.5, 0x5cc8ff, 0.8); gumdrops(4.5, -184.5, 3, 0.8, Y2); macarons(-3, -186, 2, 0.6, Y2);
  // the jelly tower: a jelly block at the base (normal bounce → the ledge, super bounce → straight to the top)
  L.deck(10, Y2, -188, 8, 8, { h: 3.0, look: dots });
  const JB1 = [11.0, Y2, -187.0], LEDGE = [11.0, Y2 + 3.2, -182.0], JB2 = [12.8, Y2 + 3.2, -183.5], TOP = [15.4, Y2 + 6.2, -188];
  L.ent('bouncer', { id: 'jelly2', x: JB1[0], y: JB1[1], z: JB1[2], bouncer: 'jelly', r: 1.4, top: 1.2, height: 3.2, color: 0xff8fc8 });
  L.deck(LEDGE[0], LEDGE[1], LEDGE[2], 5, 4, { h: 2.4, look: checker });
  L.ent('bouncer', { id: 'jelly3', x: JB2[0], y: JB2[1], z: JB2[2], bouncer: 'jelly', r: 1.1, top: 1.0, height: 3.0, color: 0x5cc8ff });
  L.deck(TOP[0], TOP[1], TOP[2], 4.4, 4.4, { h: 6.2, kind: 'jellytower' });
  L.friend('f7', TOP[0], TOP[1], TOP[2]);
  L.coinRing(TOP[0], TOP[1] + 0.6, TOP[2], 1.5, 6); L.coinArc([JB1[0], JB1[1] + 2, JB1[2]], [LEDGE[0], LEDGE[1] + 0.6, LEDGE[2]], 4, 1.6); L.coinArc([JB2[0], JB2[1] + 1.8, JB2[2]], [TOP[0], TOP[1] + 0.6, TOP[2]], 4, 1.6);
  L.openBetween(JB1, [TOP[0] + 1.5, TOP[1], TOP[2]], 2.2); L.openBetween(JB1, LEDGE, 2.0); L.openBetween(JB2, TOP, 2.0);
  L.openBetween(TOP, [8.0, Y2, -191.4], 1.8);
  lolly(13.5, Y2, -191.2, 0xffe066, 0.8); gumdrops(8, -185, 3, 0.8, Y2);
  L.cam({ x: 12, z: -187, r: 8, dist: 10.5, pitch: 34, fade: 2.5 });

  // 12 ── the balloon island: checkpoint 4, friend 9 next to the balloon ───────────────────────
  L.section('finish', -193, -215);
  L.round(0, Y2, -201.5, 7.5, { h: 4.4, look: plate });
  L.checkpoint('cp4', -2.4, Y2, -198.2, M.deg(-20));
  L.goal(0, Y2, -202.5, { vz: -4.2, vx: -1.2 });
  L.friend('f9', 3.6, Y2, -200.5);
  L.critter('gummy', -4.2, Y2, -204.6, { color: 0xff6fb0 });
  L.coinRing(0, Y2 + 0.6, -199, 2.8, 8);
  lolly(-5.6, Y2, -200.5, 0xff6fb0); lolly(5.4, Y2, -205, 0x5cc8ff, 0.9); lolly(4.8, Y2, -196.6, 0xffe066, 0.7);
  for (let i = 0; i < 4; i++) L.prop('candle', -3.2 + i * 2.1, Y2, -207.2, { h: 1.4 + (i % 2) * 0.4, color: PAL[(i * 2) % PAL.length] });
  gumdrops(2, -206, 3, 1.0, Y2); macarons(-3.5, -195.5, 2, 0.8, Y2); canes(6, -200, 2, 0.5, Y2);
  L.cam({ x: 0, z: -201.5, r: 9.5, dist: 10, pitch: 34 });

  // distant decoration: giant sweets drifting on the jelly sea (visual only)
  for (let i = 0; i < 12; i++) {
    const a = r.range(0, M.TAU), d = r.range(38, 90); const x = Math.cos(a) * d, z = -100 + Math.sin(a) * d * 1.3; const y = r.range(-3, 6);
    const kind = r.pick(['macaron', 'donut', 'lollipop', 'gumdrop']);
    if (kind === 'lollipop') L.prop('lollipop', x, y, z, { r: r.range(3, 5), h: r.range(8, 14), color: r.pick(PAL), yaw: a });
    else if (kind === 'donut') L.prop('donut', x, y, z, { r: r.range(3, 5), color: r.pick(PAL), yaw: a, tilt: Math.PI / 2 });
    else if (kind === 'macaron') L.prop('macaron', x, y, z, { r: r.range(4, 7), yaw: a, color: r.pick([0xffb3dd, 0xc8f0d8, 0xffe9a8, 0xd8c8ff]) });
    else L.prop('gumdrop', x, y, z, { r: r.range(3, 5), color: r.pick(PAL) });
  }

  // ── route (play order, detours included) ──────────────────────────────────
  L.at(0, 0, 3.5);
  L.walk(0, -5); L.step('spin', { x: -3, y: 0, z: -2 }); L.step('piecewall', { id: 'pw1', x: -3.3, y: 0, z: 0.4 });
  L.walk(0, -9.5); L.walk(0, -12.0); L.hopTo(0, 0.6, -14, { coins: false }); L.hopTo(0, 1.2, -17, { coins: false }); L.hopTo(0, 1.9, -20, { coins: false });
  L.walk(0, -24.0); L.hopTo(0, 1.9, -27.5, { n: 5, arcH: 1.6 });
  L.walk(0, -31.5); L.walk(0.8, -39.4);
  L.step('bounce', { id: 'cupcake1', x: 2.3, y: TOWER[1], z: -40.7 }); L.openBetween(CUP, [TOWER[0] + 1.5, TOWER[1], TOWER[2]], 2.2);
  L.step('friend', { id: 'f1', x: TOWER[0] + 0.3, y: TOWER[1], z: TOWER[2] - 0.4 });
  L.openBetween(TOWER, [-1.0, 1.9, -41.0], 1.6); L.drop(-1.0, 1.9, -41.0);
  L.step('bounce', { id: 'jelly1', x: -2.2, y: 4.5, z: -47.6 }); L.openBetween(JB0, [-2.2, 4.5, -49.5], 2.0);
  L.walk(-1, -52); L.step('checkpoint', { id: 'cp1', x: -1, y: 4.5, z: -55.5 });
  L.walk(-1, -57.3);
  L.hopTo(C1[0], C1[1], C1[2], { n: 4, arcH: 1.2, pad: 1.6 });
  L.hopTo(C2[0], C2[1], C2[2], { n: 4, arcH: 1.2, pad: 1.6 }); L.step('friend', { id: 'f8', x: C2[0], y: C2[1], z: C2[2] });
  L.hopTo(C3[0], C3[1], C3[2], { n: 4, arcH: 1.2, pad: 1.6 });
  L.hopTo(0, 2.2, -76.5, { n: 5, arcH: 1.4, pad: 1.8 });
  for (const [x, y, z] of SPIRAL_A) L.walk(x, z, y);
  for (const [x, y, z] of SPIRAL_B) L.walk(x, z, y);
  for (const [x, y, z] of SPIRAL_C) L.walk(x, z, y);
  L.step('friend', { id: 'f2', x: 0.8, y: 11.6, z: -85.8 });
  L.step('checkpoint', { id: 'cp2', x: -0.4, y: 11.6, z: -89.2 });
  L.step('slide', { id: 'rainbow', x: 0, y: Y2, z: -126 }); L.openBetween(SL[SL.length - 1], [0, Y2, -127.5], 2.4);
  L.step('friend', { id: 'f3', x: 3.2, y: Y2, z: -129.5 });
  L.detour(() => { // Dash Booster: pedestal → three dash hops → smash the chocolate wall → friend 10 → walkway back
    L.walk(6.5, -128.5); L.step('suit', { id: 'suit_dash', kind: 'dash', x: 8.5, y: Y2, z: -129.6 });
    L.walk(10.5, -128);
    L.step('dash', { x: D1[0], y: Y2, z: -128, hover: true }); L.step('dash', { x: D2[0], y: Y2, z: -128, hover: true }); L.step('dash', { x: 35.3, y: Y2, z: -128, hover: true });
    L.step('dash', { id: 'choco_wall', x: 41.0, y: Y2, z: -128 });
    L.step('friend', { id: 'f10', x: 41.4, y: Y2, z: -128 });
    L.drop(39.5, DY, -122.4); L.walk(11.5, -122.4, DY);
    L.step('suitoff', { x: 9.5, y: DY, z: -122.4 });
    L.walk(9.0, -123.3, DY); L.hopTo(9.0, Y2, -126.0, { coins: false, pad: 1.6 });
    L.walk(4.0, -129.5);
  });
  L.walk(-2, -139.5);
  L.step('spin', { x: -4.6, y: Y2, z: -142.5 }); L.step('friend', { id: 'f4', x: -4.6, y: Y2, z: -142.5 });
  L.step('spin', { x: 4.6, y: Y2, z: -146.5 }); L.step('friend', { id: 'f5', x: 4.6, y: Y2, z: -146.5 });
  L.step('piecewall', { id: 'pw2', x: -4.0, y: Y2, z: -146.0 });
  L.walk(0, -149.3); L.hopTo(0, Y2, -157.2, { hover: true, coins: false, pad: 2 });
  L.step('checkpoint', { id: 'cp3', x: 0, y: Y2, z: -158 });
  JETS.forEach(([, z], k) => L.step('creamwait', { id: 'jet' + (k + 1), x: 0, y: Y2, z: z - 2 }));
  L.walk(0, -183);
  L.step('cable', { id: 'wire_f6', x: 0, y: Y2, z: -185.1 }); L.step('friend', { id: 'f6', x: 0, y: Y2, z: -183.6 });
  L.step('piecewall', { id: 'pw3', x: 3.0, y: Y2, z: -187.8 });
  L.detour(() => {
    L.walk(7.0, -187.0);
    L.step('jelly', { id: 'jelly2', x: TOP[0] - 0.4, y: TOP[1], z: TOP[2] });
    L.step('friend', { id: 'f7', x: TOP[0], y: TOP[1], z: TOP[2] });
    L.drop(8.0, Y2, -191.4); L.walk(1.0, -190.5);
  });
  L.walk(0, -191.3); L.hopTo(0, Y2, -196.5, { n: 5, arcH: 1.6 });
  L.step('checkpoint', { id: 'cp4', x: -2.4, y: Y2, z: -198.2 });
  L.step('friend', { id: 'f9', x: 3.6, y: Y2, z: -200.5 });
  L.step('goal', { x: 0, y: Y2, z: -202.5 });
  return L.build();
}

registerWorld({ id: 'candy', name: 'Candy Kingdom', friends: 10, pieces: 3, vehicle: 'balloon', build: buildCandyLevel });
