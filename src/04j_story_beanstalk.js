// ───────────────────────────────────────────────────────────────────────────
// 04j_story_beanstalk.js — World 16 · Beanstalk Castle (story world)
// From a little farm (y 0) Leo climbs the giant glowing beanstalk: a spiral of leaves, two vine
// ladders and a bean pod that boings him up to the leafy top (y 35). Then the cloud road (sinking
// clouds, a cloud ride, a cloud trampoline) up to the castle gate (y 42) with its icy gusts; the
// great hall and the giant table (ladder up, over the cheese and bread, ladder down); the courtyard
// (wall coin cable); the treasure room (bookcase ladder to the gallery, the golden harp, power gloves,
// the heavy wall chain that tears the balcony panel off); the tower's spiral stair up to the roof
// (y 58) where Brrrumble waits; the goose home after the win. 11 friends, 7 checkpoints.
// ───────────────────────────────────────────────────────────────────────────
const THEME_BEANSTALK = {
  sky: { kind: 'sun', elevation: 16, azimuth: 115, turbidity: 3.2, rayleigh: 1.6, mie: 0.008, mieG: 0.82, clouds: 0.55 },
  sun: { color: 0xffdcb0, intensity: 3.0 }, hemi: { sky: 0xe8e4ff, ground: 0x9a8f6a, intensity: 0.8 }, rim: { color: 0xffd0a0, intensity: 1.2 },
  fog: { color: 0xf0dcc8, near: 90, far: 300 }, exposure: 1.0, sea: { kind: 'cloud', level: -7, color: 0xfff0e0, deep: 0xf0c8a8 }, clouds: true, ambient: 'pollen', godRays: true,
  bloom: { strength: 0.55, radius: 0.6, threshold: 0.85 }, grade: { saturation: 1.15, contrast: 1.06, vignette: 0.24, tint: 0xfff0e0 },
  deck: { top: 'grass', topColor: 0x7fc85a, side: 'dirt', sideColor: 0x8a6a46 },
};

const KIT_BEANSTALK = {
  id: 'beanstalk', theme: THEME_BEANSTALK, deckH: 1.4, ladder: 'vine', lift: 'cloud', bouncer: 'beanpod', fence: 'bs_rail', wallKind: 'bs_wall',
  arenaLook: { top: 'tiles', topColor: 0xc8c0b4, side: 'rock', sideColor: 0x8a8278 },
};

function buildBeanstalkLevel(world) {
  return storyLevel(world, KIT_BEANSTALK, (S) => {
    const L = S.L, r = S.r; const C = BEAN_COLORS;
    const stone = (x, top, z, w, d, o = {}) => S.deck(x, top, z, w, d, Object.assign({ kind: 'bs_stone', h: 1.2 }, o));
    const walls = (y, x1, z1, x2, z2, o = {}) => { // a room: four stone walls (camera ignores them), torches and arched windows
      const h = o.h || 9; const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, w = x2 - x1, d = z2 - z1;
      if (!o.openSouth) S.wall(cx, y, z2 + 0.3, w + 1.2, h, 0.6, { camIgnore: true, look: { glow: o.glow } }); if (!o.openNorth) S.wall(cx, y, z1 - 0.3, w + 1.2, h, 0.6, { camIgnore: true, look: { glow: o.glow } });
      for (const s of [-1, 1]) { if (o.gapEast && s > 0) { for (const [za, zb] of o.gapEast) S.wall(x2 + 0.3, y, (za + zb) / 2, 0.6, h, Math.abs(zb - za), { camIgnore: true, look: { glow: o.glow } }); } else S.wall(s > 0 ? x2 + 0.3 : x1 - 0.3, y, cz, 0.6, h, d, { camIgnore: true, look: { glow: o.glow } });
        for (let z = z2 - 4; z > z1 + 2; z -= 7) { S.prop('bs_window', s * (w / 2 - 0.05) + cx, y + 3.2, z, { yaw: -s * Math.PI / 2, w: 1.4, h: 3.4 }); S.prop('bs_torch', s * (w / 2 - 0.3) + cx, y + 1.6, z + 3.5, { yaw: -s * Math.PI / 2 }); } }
    };
    const stalk = { x: 0, z: -40 }; const leafAt = (deg, top, rad = 4.8, rr = 2.4, o = {}) => { const a = M.deg(deg); const x = stalk.x + Math.sin(a) * rad, z = stalk.z + Math.cos(a) * rad; S.round(x, top, z, rr, Object.assign({ kind: 'bs_leaf', h: 1.0, look: { angle: a } }, o)); return [x, top, z]; };

    // 1 ── the farm (y 0): pod, friend 1, buried friend 2, barn, hay, scarecrow, the bean field ──
    S.section('farm', 10, -28);
    S.round(0, 0, -16, 12, { h: 3 });
    L.pod(0, 0, -9, Math.PI);
    L.friend('f1', 6, 0, -12); L.coinLine([0, 0.6, -11], [0, 0.6, -24], 5);
    S.buried('f2', 5, 0, -20, Math.PI / 2);                                        // pull toward +x
    S.prop('bs_barn', -8.5, 0, -17, { yaw: 0.5 }); L.col(Col.box(-8.5, 2, -17, 3.4, 2, 3, { yaw: 0.5, noLedge: true }));
    S.prop('bs_hay', 8, 0, -22, { yaw: 0.3 }); S.prop('bs_hay', 9, 0, -20.4, { yaw: 1.4 }); S.prop('bs_scarecrow', -4, 0, -24.5, { yaw: 0.4 }); S.prop('fence', 0, 0, -5.2, { len: 10 }); S.prop('fence', -9, 0, -10, { len: 6, yaw: 0.9 });
    L.crate(3.5, 0, -14); L.bush(-5, 0, -10); L.critter('blob', 4, 0, -25, { color: 0xffd34d });
    S.scatter('flower', 0, 0, -14, 8, 4, () => ({ color: r.pick([0xffd34d, 0xffffff, 0xff6b8a]) })); S.scatter('grass', 0, 0, -16, 10, 7, () => ({ n: 5 }));
    S.cam({ x: 0, z: -16, r: 13, dist: 10, pitch: 30 });
    S.deck(0, 0, -36, 18, 16, { look: { top: 'dirt', topColor: 0x9a7a52 } });        // the bean field z -44..-28
    L.col(Col.cyl(stalk.x, 0, stalk.z, 2.2, 37, { walkable: false, noLedge: true })); S.prop('bs_stalk', stalk.x, 0, stalk.z, { h: 37, r: 2.2 });
    L.checkpoint('cp1', 0, 0, -31, 0); S.prop('bs_well', 7, 0, -32, {}); L.col(Col.cyl(7, 0, -32, 1.1, 1.0, { noLedge: true }));
    S.scatter('grass', 0, 0, -36, 8, 6, () => ({ n: 4, color: 0x9ab860 }));

    // 2 ── the beanstalk: a spiral of leaves, vine ladder 1, the bean pod, vine ladder 2 ──
    S.section('stalk', -28, -48, { box: { x: 0, z: -40, r: 9 } });
    const leaves = []; for (let k = 0; k < 7; k++) leaves.push(leafAt((k * 60) % 360, 1.8 * (k + 1)));
    L.friend('f3', leaves[4][0], leaves[4][1], leaves[4][2]);
    for (let k = 0; k < 7; k += 2) L.coin(leaves[k][0], leaves[k][1] + 0.7, leaves[k][2]);
    S.ladder('vine1', 0, 12.6, -37.8, 6, 0);                                         // on the stalk's south face, up to the big leaf
    S.round(0, 18.6, -40, 4.6, { kind: 'bs_leaf', h: 0.8, look: { angle: 0.3, stem: false } });
    const l7 = leafAt(60, 20.4), l8 = leafAt(120, 22.2), l9 = leafAt(180, 24.0, 4.8, 2.8);
    L.coin(l7[0], l7[1] + 0.7, l7[2]); L.coin(l8[0], l8[1] + 0.7, l8[2]);
    S.bouncer('pod1', 0, 24.0, -45.6, { kind: 'beanpod', r: 1.1, top: 0.9, height: 5.6 });
    const l10 = leafAt(240, 30.0, 5.2, 3.0);
    L.coinArc([0, 25.5, -45.6], [l10[0], 30.6, l10[2]], 5, 1.4); L.openBetween([0, 24.0, -45.6], l10, 2.2);
    S.ladder('vine2', stalk.x + Math.sin(M.deg(240)) * 2.2, 30.0, stalk.z + Math.cos(M.deg(240)) * 2.2, 5, M.deg(240));   // up to the leafy top
    S.round(0, 35, -40, 6.5, { kind: 'bs_leaf', h: 1.0, look: { angle: 1.2, stem: false, top: 0x8fe07a } });
    L.friend('f4', 3, 35, -36); L.checkpoint('cp2', -2.5, 35, -38, 0); L.coinRing(0, 35.6, -40, 4.5, 8);
    S.cam({ x: 0, z: -40, rIn: 2.6, rOut: 9.5, orbit: true, dist: 9.5, pitch: 26, y1: 0, y2: 33 });
    S.cam({ x: 0, z: -40, r: 8, dist: 10, pitch: 32, y1: 33, y2: 40, fade: 2 });

    // 3 ── the cloud road: sinking clouds, the cloud ride, the cloud trampoline up to the gate ──
    S.section('clouds', -48, -90);
    for (const [i, z, y] of [[1, -50, 35], [2, -55, 35], [3, -60, 34.5]]) L.ent('sinker', { id: 'cloud' + i, x: 0, y, z, r: 1.9, h: 0.8, depth: 1.0, sink: 1.0, rise: 1.0, sinker: 'cloud' });
    L.coinLine([0, 36, -50], [0, 35.6, -60], 4);
    S.mover('cloudride', [0, 33.6, -64], [0, 38, -82], { w: 3.4, d: 3.4, h: 0.8, speed: 2.2, look: 'cloud' });   // starts a little below the (sunk) last cloud
    L.coinLine([1.4, 36, -67], [1.4, 39, -79], 4);
    S.round(0, 38, -86.5, 3.2, { kind: 'bs_cloud', h: 1.0 });
    S.bouncer('ctramp', 0, 38, -86.5, { kind: 'cloudtramp', r: 1.6, top: 0.8, height: 4.2 });
    L.openBox(-4, -90, 4, -46.5);
    L.friend('f5', 3.5, 42, -91); L.coinArc([0, 39.2, -86.5], [0, 42.6, -91.5], 5, 1.2);
    for (let i = 0; i < 6; i++) { const a = r.range(0, M.TAU), dd = r.range(14, 40); S.prop('bs_cloud', Math.cos(a) * dd, r.range(26, 44), -70 + Math.sin(a) * dd, { r: r.range(2, 5) }); } // drifting decor clouds
    S.cam({ x1: -6, z1: -90, x2: 6, z2: -46, dist: 11, pitch: 34, fade: 2 });

    // 4 ── the castle gate (y 42): icy gusts between the gatehouse towers ──
    S.section('gate', -90, -110);
    stone(0, 42, -93, 10, 8, { h: 2 }); stone(0, 42, -103.5, 6, 13, { h: 2 });
    for (const s of [-1, 1]) { S.wall(s * 3.3, 42, -103, 0.6, 1.2, 12, { look: { crenels: false, glow: 0xcfefff } }); S.prop('bs_tower', s * 5.6, 40, -103, { r: 2.0, h: 10 }); }
    for (const [i, z, phase] of [[1, -100, 0], [2, -105, 1.9]]) L.ent('jet', { id: 'gust' + i, jet: 'ice', x: 0, y: 42.3, z, dir: [0, 0, 1], len: 5, r: 1.5, on: 1.2, off: 2.6, phase, base: false, force: 9 });
    L.coinLine([0, 42.6, -98], [0, 42.6, -108], 4); S.prop('bs_banner', 2.6, 45.5, -97.2, { yaw: 0 }); S.prop('bs_banner', -2.6, 45.5, -97.2, { yaw: 0, color: 0x2f6fb0 });
    S.cam({ x1: -7, z1: -110, x2: 7, z2: -89, dist: 10.5, pitch: 34, fade: 2 });

    // 5 ── the great hall (y 42): checkpoint 3, crates (friend 6), the giant table (friend 7), checkpoint 4 ──
    S.section('hall', -110, -138);
    stone(0, 42, -124, 24, 28, { h: 2 }); walls(42, -12, -138, 12, -110, { openSouth: true, openNorth: true, glow: C.torch });
    S.wall(-7.5, 42, -109.7, 9, 9, 0.6, { camIgnore: true }); S.wall(7.5, 42, -109.7, 9, 9, 0.6, { camIgnore: true });     // the gate opening (x -3..3)
    S.wall(-8, 42, -138.3, 8, 9, 0.6, { camIgnore: true }); S.wall(8, 42, -138.3, 8, 9, 0.6, { camIgnore: true });         // the door to the courtyard (x -4..4)
    L.checkpoint('cp3', 0, 42, -112.5, 0);
    L.crateStack(-9, 42, -114, 2, { friend: 'f6' }); L.crate(-9, 42, -116);
    S.block('bs_table', 0, 46, -124, 10, 8, 4, {});                                   // the giant table: x -5..5, z -128..-120
    S.ladder('tableUp', 0, 42, -120, 4, 0); S.ladder('tableDown', 0, 42, -128, 4, Math.PI);
    S.block('bs_cheese', -2, 46.9, -123, 2.4, 2.4, 0.9, {}); S.round(2.2, 47.6, -125.6, 1.4, { kind: 'bs_bread', h: 1.6 });
    L.friend('f7', 3.5, 46, -121.5); L.coin(-2, 47.5, -123); L.coin(2.2, 48.2, -125.6); L.coinLine([-3, 46.6, -126.5], [3, 46.6, -126.5], 3);
    L.critter('beetle', 7, 42, -130, { color: 0xc03a4a }); L.critter('beetle', -7, 42, -133, { color: 0x4f7fb8 });
    S.prop('bs_banner', 0, 50, -137.9, { yaw: 0, color: C.banner }); S.prop('bs_banner', -4, 50, -137.9, { yaw: 0, color: 0x2f6fb0 }); S.prop('bs_banner', 4, 50, -137.9, { yaw: 0, color: 0x2f9a4a });
    L.checkpoint('cp4', 0, 42, -133, 0);
    S.cam({ x1: -13, z1: -138, x2: 13, z2: -110, dist: 11.5, pitch: 36, fade: 2 });

    // 6 ── the courtyard (y 42): the well, a wall coin cable, bush (friend 8), checkpoint 5 ──
    S.section('court', -138, -158);
    stone(0, 42, -148, 24, 20, { h: 2, look: { topColor: 0xb8c0a8 } }); walls(42, -12, -158, 12, -138, { openSouth: true, openNorth: true, h: 4 });
    S.wall(-8, 42, -158.3, 8, 9, 0.6, { camIgnore: true }); S.wall(8, 42, -158.3, 8, 9, 0.6, { camIgnore: true });         // the door to the treasure room (x -4..4)
    S.prop('bs_well', -6, 42, -150, {}); L.col(Col.cyl(-6, 42, -150, 1.1, 1.0, { noLedge: true }));
    S.cable('wallCoins', 11.9, 42, -148, -Math.PI / 2, 'coins', { wall: true, coins: 14 });   // the socket is in the east wall; pull toward -x
    L.bush(6, 42, -155, { friend: 'f8' }); L.friend('f8', 6, 42, -155).hidden = true;
    L.bush(-8, 42, -141); L.critter('beetle', 4, 42, -143, { color: 0xd9a040 }); L.coinRing(0, 42.6, -148, 3, 8);
    S.scatter('flower', -3, 42, -151, 6, 2.5, () => ({ color: r.pick([0xffd34d, 0xffffff, 0xff6b8a]) })); S.scatter('grass', 3, 42, -145, 6, 3, () => ({ n: 4 }));
    L.checkpoint('cp5', 0, 42, -156.2, 0);
    S.cam({ x1: -13, z1: -158, x2: 13, z2: -138, dist: 11, pitch: 34, fade: 2 });

    // 7 ── the treasure room (y 42): bookcase ladder to the gallery (harp, friend 9), gloves, the heavy wall chain → the balcony panel (friend 10) ──
    S.section('treasure', -158, -182);
    stone(0, 42, -168, 24, 20, { h: 2, look: { topColor: 0xd0c0a0 } });
    walls(42, -12, -178, 12, -158, { openSouth: true, openNorth: true, gapEast: [[-178, -165.6], [-162.4, -158]], glow: C.gold });
    S.wall(-7, 42, -178.3, 10, 9, 0.6, { camIgnore: true }); S.wall(7, 42, -178.3, 10, 9, 0.6, { camIgnore: true });       // the door to the tower stair (x -2..2, from the gallery)
    stone(0, 46, -176, 24, 4, { h: 4 });                                              // the gallery z -178..-174
    S.ladder('bookcase1', -6, 42, -174, 4, 0);
    S.prop('bs_harp', 9, 46, -176.6, { yaw: -0.6 }); L.friend('f9', 3, 46, -176); L.coinLine([-3, 46.6, -176.2], [6, 46.6, -176.2], 4);
    L.ent('gloves', { id: 'gloves1', x: 6, y: 42, z: -161 });
    S.pull('balconyChain', 11.9, 42, -168, -Math.PI / 2, { heavy: true, wall: true, reward: 'panel', target: 'panel1' });   // heavy wall chain: pull toward -x
    L.ent('wallpanel', { id: 'panel1', x: 12.3, y: 42, z: -164, w: 3.2, h: 3.4, th: 0.6, yaw: Math.PI / 2, color: 0x8a8278 });
    stone(15.5, 42, -164, 7, 6, { h: 2, look: { topColor: 0xc8c0b4 } }); S.prop('bs_rail', 15.5, 42, -161.2, { len: 7 }); S.prop('bs_rail', 15.5, 42, -166.8, { len: 7 }); S.prop('bs_rail', 18.8, 42, -164, { len: 5.6, yaw: Math.PI / 2 });
    L.friend('f10', 16.5, 42, -164.5); L.coinRing(16, 42.6, -164, 1.6, 6);
    for (const [x, z] of [[-8, -162], [-9, -166], [8, -172]]) { const gold = r.int(3) + 3; for (let i = 0; i < gold; i++) L.coin(x + r.range(-1, 1), 42.5 + r.range(0, 0.5), z + r.range(-1, 1)); }
    L.crate(-8, 42, -170); L.crateStack(8, 42, -166, 1); L.checkpoint('cp6', 0, 42, -160, 0);
    S.cam({ x1: -13, z1: -182, x2: 20, z2: -158, dist: 11.5, pitch: 36, fade: 2 });

    // 8 ── the tower: a spiral stair (ramps) around the core from the gallery (y 46) up to the roof (y 58) ──
    S.section('tower', -182, -196, { box: { x: 0, z: -186, r: 8 } });
    const T = { x: 0, z: -186 }, R = 4.6, SEG = 12;
    stone(0, 46, -180, 4, 4, { h: 4 });                                               // landing between the gallery and the stair
    L.col(Col.cyl(T.x, 42, T.z, 2.8, 20, { walkable: false, noLedge: true, camIgnore: true })); S.prop('bs_tower', T.x, 42, T.z, { r: 2.8, h: 17.5 });
    const spiral = [];
    for (let i = 0; i < SEG; i++) {
      const a0 = M.deg(i * 30), a1 = M.deg((i + 1) * 30), mid = (a0 + a1) / 2; const chord = 2 * R * Math.sin(M.deg(15));
      const x = T.x + Math.sin(mid) * R, z = T.z + Math.cos(mid) * R;
      L.ramp(x, z, 2.8, chord + 0.3, 46 + i, 47 + i, { yaw: mid + Math.PI / 2, h: 0.6, kind: 'ramp', look: { top: 'rock', side: 'rock', topColor: 0xc8c0b4, sideColor: 0x8a8278 } });
      if (i % 2 === 1) { const wx = T.x + Math.sin(a1) * R, wz = T.z + Math.cos(a1) * R; spiral.push([wx, 47 + i, wz]); }
      if (i % 4 === 1) S.prop('bs_torch', T.x + Math.sin(mid) * 2.9, 47.4 + i, T.z + Math.cos(mid) * 2.9, { yaw: mid + Math.PI });
    }
    stone(0, 58, -180.5, 4, 3, { h: 2 });                                             // the top landing (z -182..-179)
    L.friend('f11', 1.5, 58, -180.5);
    S.cam({ x: T.x, z: T.z, rIn: 2.9, rOut: 7.5, orbit: true, dist: 8.5, pitch: 24, y1: 44, y2: 57 });

    // 9 ── the roof: Brrrumble's arena and the goose ──
    const A = S.arena(0, 58, -170, 11, 'brrrumble', { entry: Math.PI, ammo: { kind: 'fire', n: 4 }, h: 6, goalOpts: { vz: -3.6, vx: 1.6, vyaw: 0.4 }, camDist: 13.5 });
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i / 4) * M.TAU; S.prop('bs_tower', Math.sin(a) * 9.8, 56, -170 + Math.cos(a) * 9.8, { r: 1.3, h: 4 }); S.prop('bs_banner', Math.sin(a) * 8.6, 61.5, -170 + Math.cos(a) * 8.6, { yaw: a, color: [C.banner, 0x2f6fb0, 0x2f9a4a, 0xd9a040][i] }); }
    L.coinRing(0, 58.6, -170, 5.5, 10);

    // ── route ───────────────────────────────────────────────────────────────
    L.at(0, 0, -9);
    L.walk(0, -11); L.step('friend', { id: 'f1', x: 6, y: 0, z: -12 });
    L.step('cable', { id: 'wire_f2', x: 6.5, y: 0, z: -20 }); L.step('friend', { id: 'f2', x: 5, y: 0, z: -20 });
    L.step('checkpoint', { id: 'cp1', x: 0, y: 0, z: -31 });
    L.walk(0, -32.3);
    for (let k = 0; k < 7; k++) { const [x, y, z] = leaves[k]; L.hopTo(x, y, z, { coins: false, pad: 1.6, step: { edge: true } }); if (k === 4) L.step('friend', { id: 'f3', x, y, z }); }
    L.walk(0, -36.6, 12.6); S.climb('vine1', 'up', -1.6, 18.6, -36.8);
    L.hopTo(l7[0], l7[1], l7[2], { coins: false, pad: 1.6, step: { edge: true } }); L.hopTo(l8[0], l8[1], l8[2], { coins: false, pad: 1.6, step: { edge: true } }); L.hopTo(l9[0], l9[1], l9[2], { coins: false, pad: 1.6, step: { edge: true } });
    L.step('bounce', { id: 'pod1', x: l10[0], y: l10[1], z: l10[2] });
    L.walk(-2.8, -41.7, 30.0); S.climb('vine2', 'up', -2.4, 35, -37.6);
    L.step('friend', { id: 'f4', x: 3, y: 35, z: -36 }); L.step('checkpoint', { id: 'cp2', x: -2.5, y: 35, z: -38 });
    L.walk(-4, -41); L.walk(0, -45.6);
    L.hopTo(0, 35, -50, { coins: false, pad: 1.6 }); L.hopTo(0, 35, -55, { coins: false, pad: 1.6 }); L.hopTo(0, 34.5, -60, { coins: false, pad: 1.6 });
    L.step('mover', { id: 'cloudride', x: 0, y: 38, z: -85, board: [0, 33.6, -64], exit: [0, 38, -82] });
    L.step('bounce', { id: 'ctramp', x: 0, y: 42, z: -90.3 });
    L.step('friend', { id: 'f5', x: 3.5, y: 42, z: -91 });
    L.walk(0, -96); L.step('walk', { x: 0, y: 42, z: -111, timeout: 50 });
    L.step('checkpoint', { id: 'cp3', x: 0, y: 42, z: -112.5 });
    L.step('spin', { x: -9, y: 42, z: -114 }); L.step('friend', { id: 'f6', x: -9, y: 42, z: -114 });
    L.walk(0, -118.6); S.climb('tableUp', 'up', 0, 46, -121.2);
    L.step('friend', { id: 'f7', x: 3.5, y: 46, z: -121.5 });
    L.walk(-1, -121.4, 46); L.hopTo(-2, 46.9, -123, { coins: false, pad: 1.4 }); L.hopTo(2.2, 47.6, -125.6, { coins: false, pad: 1.4 }); L.hopTo(0, 46, -127.2, { coins: false, pad: 1.4 });
    S.climb('tableDown', 'down', 0, 42, -130);
    L.step('checkpoint', { id: 'cp4', x: 0, y: 42, z: -133 });
    L.walk(0, -140); L.step('cable', { id: 'wallCoins', x: 10.4, y: 42, z: -148 });
    L.step('spin', { x: 6, y: 42, z: -155 }); L.step('friend', { id: 'f8', x: 6, y: 42, z: -155 });
    L.step('checkpoint', { id: 'cp5', x: 0, y: 42, z: -156.2 });
    L.step('checkpoint', { id: 'cp6', x: 0, y: 42, z: -160 });
    L.step('gloves', { id: 'gloves1', x: 6, y: 42, z: -161 });
    L.step('cable', { id: 'balconyChain', x: 10.4, y: 42, z: -168 });
    L.detour(() => { L.walk(10.5, -164); L.walk(14, -164); L.step('friend', { id: 'f10', x: 16.5, y: 42, z: -164.5 }); L.walk(10.5, -164); });
    L.walk(-6, -171.5); S.climb('bookcase1', 'up', -6, 46, -176);
    L.step('friend', { id: 'f9', x: 3, y: 46, z: -176 });
    L.walk(0, -177.2, 46); L.walk(0, -180.2, 46);
    for (const [x, y, z] of spiral) L.walk(x, z, y);
    L.walk(0, -180.4, 58); L.step('friend', { id: 'f11', x: 1.5, y: 58, z: -180.5 });
    L.step('boss', { id: 'boss', x: A.x, y: A.y, z: A.z }); L.step('goal', { x: A.goal.x, y: A.goal.y, z: A.goal.z });
  });
}

registerWorld({ id: 'beanstalk', name: 'Beanstalk Castle', friends: 11, pieces: 0, vehicle: 'goose', build: buildBeanstalkLevel });
