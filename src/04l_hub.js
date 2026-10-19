// ───────────────────────────────────────────────────────────────────────────
// 04l_hub.js — Stage 0 · Crash Site (the home hub; NOT a world, registered with registerHub)
// A round grassy meteor under an evening sky: the repaired rocket, a campfire with log seats,
// a tent, a pond with a dock, a trampoline up to a little tower with a slide, a seesaw, a swing
// set, a coin fountain, floating lanterns and the gallery wall (one framed picture per world).
// Rescued friends from every world live here (spawned by the `hubmgr` entity from the Store).
// No goal, no friends to rescue; a pod at the start; coins reset on every visit.
// ───────────────────────────────────────────────────────────────────────────
const THEME_HUB = {
  sky: { kind: 'gradient', top: 0x151a52, horizon: 0xff9a6a, bottom: 0x1a0f2e, stars: true, nebula: [{ color: 0x7a4aa0, strength: 0.5 }, { color: 0xff8a6a, strength: 0.35 }], elevation: 9, azimuth: 235, glow: 1.4 },
  sun: { color: 0xffb27a, intensity: 2.4 }, hemi: { sky: 0x9a7ad8, ground: 0x4a3a2a, intensity: 0.9 }, rim: { color: 0xffc8a0, intensity: 1.3 },
  fog: { color: 0x6a3f7a, near: 70, far: 260 }, exposure: 0.98, envIntensity: 0.6,
  sea: { kind: 'cloud', level: -14, color: 0xe8d0ff, deep: 0x5a3a8a }, clouds: false, ambient: 'sparkles', ssr: true,
  bloom: { strength: 0.75, radius: 0.65, threshold: 0.78 }, grade: { saturation: 1.14, contrast: 1.06, vignette: 0.28, tint: 0xfff0e4 },
  deck: { top: 'grass', side: 'rock', topColor: 0x62c45a, sideColor: 0x6a5a7a, rockColor: 0x4a3f5a }, platformLook: 'wood',
};

// shared layout numbers (the entities in 06j_hub.js read these for the friends' play spots)
const HUB_LAYOUT = {
  island: { r: 16, y: 0 },
  fire: { x: 0, z: -2 }, fireSeats: 4,
  tent: { x: 7.2, z: 2.4, yaw: -0.9 },
  rocket: { x: -8.5, z: 5.5 },
  fountain: { x: 6.5, z: -6.5, r: 1.6 },
  tramp: { x: 10, z: -2.6, r: 1.4, top: 0.8 },
  tower: { x: 12.2, y: 3.6, z: -6.6, w: 4.2, d: 4.2 },
  slide: [[12.2, 3.55, -8.9], [11.2, 2.9, -11.2], [8.6, 1.9, -12.6], [5.6, 1.0, -12.0], [3.6, 0.4, -10.2]],
  slideEnd: [3.0, 0, -9.3],
  seesaw: { x: -9.6, z: -7.4, yaw: 0.55, len: 3.6 },
  swing: { x: -11.4, z: -0.6, yaw: Math.PI / 2 + 0.25, w: 3.2, h: 2.8 },
  pond: { x: -6.2, z: 9.2, r: 3.4 },
  dock: { x: -2.4, z: 7.4, yaw: 0, len: 3.6, w: 1.4, top: 0.35 },
  gallery: { r: 13.2, from: Math.PI - 1.25, to: Math.PI + 1.25 },
  // waypoints the wandering friends walk between (all on open grass)
  waypoints: [[-3, 2.5], [3.5, -0.5], [-4.5, -4.5], [4, -4], [8, 1], [-2, -8], [3, -7], [-7, 2.5], [9.5, 3.5], [-1, 5.5], [-9.5, -2.5], [6.5, 6], [-5.5, 4.5], [0, -6]],
  // things the wanderers must not walk through (x, z, radius)
  obstacles: [[0, -2, 3.2], [6.5, -6.5, 2.2], [-8.5, 5.5, 3.0], [7.2, 2.4, 2.2], [10, -2.6, 2.0], [-6.2, 9.2, 4.2], [-9.6, -7.4, 2.6], [-11.4, -0.6, 2.4], [2.8, 7.4, 1.8]],
};

function buildHubLevel(world) {
  const L = new LevelBuilder(world, { theme: THEME_HUB }); const H = HUB_LAYOUT; const r = rng.fork('hub');
  L.L.song = 'hub'; L.L.killY = -30;
  const flowers = (x, z, n, rad) => { for (let i = 0; i < n; i++) L.prop('flower', x + r.range(-rad, rad), 0, z + r.range(-rad, rad), { color: r.pick([0xff6b8a, 0xffd34d, 0xffffff, 0xc77dff]) }); };
  const tufts = (x, z, n, rad) => { for (let i = 0; i < n; i++) L.prop('grass', x + r.range(-rad, rad), 0, z + r.range(-rad, rad), { n: 5 }); };

  // ── the meteor ──
  L.section('hub', 30, -30);
  L.round(0, 0, 0, H.island.r, { h: 6, look: { underside: true, rockColor: 0x4a3f5a, repeat: 3 } });
  L.pod(2.8, 0, 7.4, Math.PI, { start: [0, 0, 6.5] });
  L.cam({ x: 0, z: 0, r: 22, dist: 10.5, pitch: 32 });

  // ── home: rocket, tent, campfire ──
  L.ent('hubprop', { id: 'rocket', prop: 'rocket', x: H.rocket.x, y: 0, z: H.rocket.z, yaw: 0.9, r: 2.1, h: 3 });
  L.prop('hub_tent', H.tent.x, 0, H.tent.z, { yaw: H.tent.yaw }); L.col(Col.box(H.tent.x, 0.9, H.tent.z, 1.4, 0.9, 1.5, { yaw: H.tent.yaw, walkable: false, noLedge: true }));
  L.ent('hubprop', { id: 'campfire', prop: 'campfire', x: H.fire.x, y: 0, z: H.fire.z, r: 0.95, h: 0.7 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU + Math.PI / 4; const sx = H.fire.x + Math.cos(a) * 2.5, sz = H.fire.z + Math.sin(a) * 2.5, yaw = -a + Math.PI / 2; L.prop('hub_logseat', sx, 0, sz, { yaw, len: 1.8 }); L.col(Col.box(sx, 0.27, sz, 0.9, 0.27, 0.28, { yaw, noLedge: true, surface: 'wood' })); }
  L.coinRing(H.fire.x, 0.6, H.fire.z, 3.8, 10);
  L.prop('toyblocks', -3.2, 0, 3.6, { n: 4 }); L.ent('ball', { x: 4.5, y: 0, z: 4.2 });

  // ── fountain (sprays coins every 20 s) ──
  L.prop('hub_fountain', H.fountain.x, 0, H.fountain.z, { r: H.fountain.r });
  L.col(Col.cyl(H.fountain.x, 0, H.fountain.z, H.fountain.r + 0.1, 0.5, { noLedge: true }));
  L.ent('fountain', { id: 'fountain', x: H.fountain.x, y: 0.5, z: H.fountain.z, n: 6, r: 2.6, trigger: 7, every: 20 });

  // ── trampoline → tower → slide ──
  L.ent('bouncer', { id: 'tramp', x: H.tramp.x, y: 0, z: H.tramp.z, bouncer: 'trampoline', r: H.tramp.r, top: H.tramp.top, height: 4.6, color: 0x5cc8ff });
  L.deck(H.tower.x, H.tower.y, H.tower.z, H.tower.w, H.tower.d, { h: 0.6, look: { top: 'planks', side: 'planks', topColor: 0xd9a066, sideColor: 0xb98a52, underside: false } });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.prop('pillar', H.tower.x + sx * (H.tower.w / 2 - 0.3), 0, H.tower.z + sz * (H.tower.d / 2 - 0.3), { r: 0.14, h: H.tower.y - 0.5, color: 0x9a6a3c });
  L.prop('fence', H.tower.x, H.tower.y, H.tower.z + H.tower.d / 2, { len: H.tower.w }); L.prop('fence', H.tower.x + H.tower.w / 2, H.tower.y, H.tower.z, { len: H.tower.d, yaw: Math.PI / 2 });
  L.prop('hub_lanternpost', H.tower.x - 1.6, H.tower.y, H.tower.z + 1.6, { h: 2.2, color: 0xffd060 });
  L.coinRing(H.tower.x, H.tower.y + 0.6, H.tower.z, 1.3, 6);
  L.coinArc([H.tramp.x, 1.4, H.tramp.z], [H.tower.x, H.tower.y + 0.6, H.tower.z], 4, 2.6);
  L.openBetween([H.tramp.x, 0, H.tramp.z], [H.tower.x, H.tower.y, H.tower.z], 2.4);
  L.ent('slide', { id: 'slide1', slide: 'slide', x: H.slide[0][0], y: H.slide[0][1], z: H.slide[0][2], pts: H.slide, w: 2.0, speed: 6.5, color: 0x5cc8ff, look: 'hub', jumpOff: false });
  L.open(H.slide[0][0], H.slide[0][2], 2.0); L.openBetween(H.slide[H.slide.length - 1], H.slideEnd, 2.2);
  L.coinLine([H.slide[1][0], H.slide[1][1] + 0.7, H.slide[1][2]], [H.slide[3][0], H.slide[3][1] + 0.7, H.slide[3][2]], 3);

  // ── seesaw and swing set (friends play on them; the plank and seats animate in the hub manager) ──
  L.prop('hub_seesawbase', H.seesaw.x, 0, H.seesaw.z, { yaw: H.seesaw.yaw }); L.col(Col.cyl(H.seesaw.x, 0, H.seesaw.z, 0.55, 0.7, { walkable: false, noLedge: true }));
  L.prop('hub_swingframe', H.swing.x, 0, H.swing.z, { yaw: H.swing.yaw, w: H.swing.w, h: H.swing.h });
  for (const s of [-1, 1]) L.col(Col.cyl(H.swing.x + Math.cos(H.swing.yaw) * s * H.swing.w / 2, 0, H.swing.z - Math.sin(H.swing.yaw) * s * H.swing.w / 2, 0.35, 2.5, { walkable: false, noLedge: true }));

  // ── pond with a dock: a shallow paddling pond behind a ring of stones ──
  const P = H.pond, D = H.dock; const dockDir = Math.atan2(P.x - D.x, P.z - D.z); D.yaw = dockDir;
  const gapIndex = Math.round((((Math.atan2(D.z - P.z, D.x - P.x) / M.TAU) % 1) + 1) % 1 * 14) % 14;
  L.prop('hub_pond', P.x, 0, P.z, { r: P.r, segs: 14, gap: gapIndex, level: 0.22 });
  for (let i = 0; i < 14; i++) { if (i === gapIndex) continue; const a = (i / 14) * M.TAU; L.col(Col.box(P.x + Math.cos(a) * P.r, 0.22, P.z + Math.sin(a) * P.r, 0.85, 0.22, 0.3, { yaw: -a + Math.PI / 2, walkable: true, noLedge: true })); }
  const dockMid = [D.x + Math.sin(dockDir) * D.len / 2, D.z + Math.cos(dockDir) * D.len / 2];
  L.prop('hub_dock', dockMid[0], 0, dockMid[1], { yaw: dockDir, len: D.len, w: D.w, top: D.top });
  L.col(Col.box(dockMid[0], D.top / 2, dockMid[1], D.w / 2, D.top / 2, D.len / 2, { yaw: dockDir, noLedge: true, surface: 'wood' }));
  const dockEnd = [D.x + Math.sin(dockDir) * (D.len - 0.6), D.z + Math.cos(dockDir) * (D.len - 0.6)];
  L.coinLine([D.x + Math.sin(dockDir) * 0.6, 0.95, D.z + Math.cos(dockDir) * 0.6], [dockEnd[0], 0.95, dockEnd[1]], 3);
  L.critter('blob', -2.5, 0, -6.5, { patrol: 1.5 });

  // ── the gallery wall: one frame per world in an arc behind the fire, lantern posts between groups ──
  const Gy = H.gallery; const n = WORLDS.length;
  L.ent('gallery', { id: 'gallery', x: 0, y: 0, z: 0, r: Gy.r, from: Gy.from, to: Gy.to });
  for (let i = 0; i < n; i++) { const a = Gy.from + (Gy.to - Gy.from) * (n === 1 ? 0.5 : i / (n - 1)); const x = Math.sin(a) * Gy.r, z = Math.cos(a) * Gy.r; L.col(Col.cyl(x, 0, z, 0.2, 2.6, { walkable: false, noLedge: true })); if (i % 4 === 2) L.prop('hub_lanternpost', Math.sin(a) * (Gy.r + 1.3), 0, Math.cos(a) * (Gy.r + 1.3), { yaw: a + Math.PI, color: [0xffb060, 0xff8a9a, 0x9fd3ff, 0xc7ff9a][i % 4] }); }
  for (let i = 0; i < 9; i++) { const a = Gy.from + 0.12 + (Gy.to - Gy.from - 0.24) * (i / 8); L.coin(Math.sin(a) * (Gy.r - 2.2), 0.6, Math.cos(a) * (Gy.r - 2.2)); }

  // ── lantern posts around the rim, floating lanterns (hub manager), decoration ──
  for (let i = 0; i < 8; i++) { const a = (i / 8) * M.TAU + 0.2; if (a > Gy.from - 0.25 && a < Gy.to + 0.25) continue; L.prop('hub_lanternpost', Math.sin(a) * 14.6, 0, Math.cos(a) * 14.6, { yaw: a + Math.PI, color: [0xffb060, 0xff8a9a, 0x9fd3ff][i % 3] }); }
  L.tree('round', -12.5, 0, 6.5, { coins: 3, scale: 1.1 }); L.tree('pine', 13.5, 0, 4.5, { trunk: 3.4 }); L.tree('cherry', -2.5, 0, -13.8, { coins: 3 }); L.tree('round', 12.5, 0, 8.5, { coins: 3 });
  L.bush(-10.5, 0, 9.5); L.bush(11.5, 0, 1.5, { coins: 3 }); L.bush(3, 0, 12.5); L.prop('rock', -13.5, 0, -8.5, { r: 1.0 }); L.prop('rock', 9.5, 0, 10.5, { r: 0.7 }); L.prop('rock', -1.5, 0, 13.5, { r: 0.5 });
  flowers(-5, 3, 6, 1.6); flowers(5, 6, 5, 1.5); flowers(-4, -8, 5, 1.4); flowers(9, 6, 5, 1.5); flowers(-12, 4, 4, 1.2); tufts(0, 0, 26, 12);
  L.ent('hubmgr', { id: 'hubmgr', x: 0, y: 0, z: 0 });
  // the far backdrop: a big ringed planet and drifting grassy asteroids
  L.prop('hub_planet', -70, 46, -150, { r: 28, color: 0xffb074 });
  for (let i = 0; i < 9; i++) { const a = r.range(0, M.TAU), d = r.range(45, 95); L.prop('hub_asteroid', Math.cos(a) * d, r.range(-10, 14), -20 + Math.sin(a) * d, { r: r.range(2.5, 6), yaw: r.range(0, 3) }); }

  // ── route: a short loop for the robot and the guide sparkles: pod → gallery → fire → trampoline → slide → dock → pod ──
  L.at(0, 0, 6.5);
  L.walk(-5, 0); L.walk(-7.5, -7.5); L.walk(0, -10.6); L.walk(6.5, -10.2);
  L.walk(3.8, -7); L.walk(3.4, -2.2); L.walk(6.8, -2.2);
  L.step('bounce', { id: 'tramp', x: H.tower.x, y: H.tower.y, z: H.tower.z });
  L.step('slide', { id: 'slide1', x: H.slideEnd[0], y: H.slideEnd[1], z: H.slideEnd[2], tol: 1.0 });
  L.walk(-3.5, -9); L.walk(-6.5, -2); L.walk(D.x + Math.sin(dockDir) * 0.3, D.z + Math.cos(dockDir) * 0.3); L.walk(dockEnd[0], dockEnd[1], D.top);
  L.walk(D.x - Math.sin(dockDir) * 0.8, D.z - Math.cos(dockDir) * 0.8, 0); L.walk(0, 6.5);
  return L.build();
}

registerHub({ id: 'hub', name: 'Crash Site', vehicle: null, build: buildHubLevel });
