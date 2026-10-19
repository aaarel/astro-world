// ───────────────────────────────────────────────────────────────────────────
// 03l_models_hub.js — Crash Site hub models: the repaired rocket, campfire, log seats, tent,
// swing set, seesaw, dock, pond, lantern posts, coin fountain, gallery frames, the ringed
// planet backdrop, the hub slide look, balloons for the parade and the cracked puzzle wall.
// Static props are registered as scenery (merged by material); animated parts are built by
// the hub entities in 06j_hub.js. Nothing here runs in HEADLESS.
// ───────────────────────────────────────────────────────────────────────────
const HUB_PAL = { wood: 0x9a6a3c, woodD: 0x6b4423, stone: 0x8a8398, grass: 0x6fd05a, glow: 0xffd27a, flame: 0xff9a2a, water: 0x3f8fc8, metal: 0xc8d4e8, red: 0xff4d4d, cream: 0xfff3e0 };
const hubMat = {
  wood: () => mat('textured', HUB_PAL.wood, { kind: 'wood', repeat: 1, rough: 0.85 }),
  planks: () => mat('textured', 0xd9a066, { kind: 'planks', repeat: 1, rough: 0.8 }),
  stone: () => mat('textured', HUB_PAL.stone, { kind: 'rock', repeat: 1 }),
  glow: (c = HUB_PAL.glow, i = 2.2) => mat('neon', c, { intensity: i }),
  paper: (c) => mat('plastic', c, { rough: 0.7, emissive: c, emissiveIntensity: 0.9, unique: true }),
};

// ─── the crashed-and-repaired rocket: nose down in the grass, patched with plates and a bandage ──
function buildHubRocket() {
  const g = new THREE.Group(); const white = mat('ceramic', 0xffffff, { rough: 0.25 }); const red = mat('plastic', HUB_PAL.red, { rough: 0.35 }); const metal = mat('metal', HUB_PAL.metal, { rough: 0.35, metalness: 0.8 }); const glass = mat('glass', 0xbfe8ff, {});
  const ship = new THREE.Group(); ship.rotation.z = -0.55; ship.rotation.x = 0.18; ship.position.set(0, 1.9, 0); g.add(ship);
  ship.add(mesh(geo('capsule', 1.0, 2.6), white, { pos: [0, 1.0, 0] })); ship.add(mesh(geo('cone', 1.02, 1.4, 40), red, { pos: [0, 3.0, 0] }));
  ship.add(mesh(geo('sphere', 0.42, 24), glass, { pos: [0, 1.4, 0.78] }));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU + 0.4; ship.add(mesh(geo('rbox', 0.25, 1.4, 1.0, 0.06, 2), red, { pos: [Math.cos(a) * 1.05, -0.8, Math.sin(a) * 1.05], rot: [0, -a, 0] })); }
  ship.add(mesh(geo('cyl', 0.5, 0.7, 0.5, 24), metal, { pos: [0, -1.3, 0] }));
  // repair plates with rivets and a sticking plaster (the ship is loved, not broken)
  const plate = mat('metal', 0x8a94b0, { rough: 0.5, metalness: 0.7 }); const rivet = mat('metal', 0xffd34d, { rough: 0.3, metalness: 0.8 });
  for (const [y, a, s] of [[0.2, 2.4, 0.7], [1.9, 3.6, 0.55], [-0.2, 4.6, 0.5]]) { const px = Math.cos(a) * 0.98, pz = Math.sin(a) * 0.98; const pl = mesh(geo('rbox', s, s * 0.8, 0.06, 0.02, 2), plate, { pos: [px, y, pz], rot: [0, -a + Math.PI / 2, 0] }); ship.add(pl); for (const [dx, dy] of [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]]) pl.add(mesh(geo('sphere', 0.035, 8), rivet, { pos: [dx * s, dy * s * 0.8, 0.04], cast: false })); }
  const tape = mat('plastic', 0xffe0b0, { rough: 0.8 }); ship.add(mesh(geo('rbox', 0.9, 0.22, 0.05, 0.02, 2), tape, { pos: [0.6, 2.4, 0.78], rot: [0.3, 0.4, 0.5] })); ship.add(mesh(geo('rbox', 0.22, 0.9, 0.05, 0.02, 2), tape, { pos: [0.6, 2.4, 0.78], rot: [0.3, 0.4, 0.5] }));
  // the rocks it rests on and a scorch mark
  const rock = hubMat.stone(); g.add(mesh(geo('sphere', 1.1, 18), rock, { pos: [-1.2, 0.3, 0.6], scale: [1, 0.6, 0.9] }), mesh(geo('sphere', 0.8, 16), rock, { pos: [1.3, 0.2, -0.7], scale: [1, 0.55, 1] }));
  g.add(mesh(geo('cyl', 2.6, 2.6, 0.04, 32), mat('matte', 0x3a3040, {}), { pos: [0.3, 0.02, 0.2], cast: false }));
  // a string of little flags from the nose to a stake
  const flagCols = [0xff5c8a, 0x5cc8ff, 0xffd34d, 0x7dde6a, 0xc77dff]; const rope = mat('plastic', 0xfff3e0, { rough: 0.8 });
  const from = V3(-1.6, 4.6, 0.6), to = V3(3.6, 1.2, 2.4); const len = from.distanceTo(to); const mid = from.clone().add(to).multiplyScalar(0.5);
  const r = mesh(geo('cyl', 0.015, 0.015, len, 6), rope, { pos: [mid.x, mid.y, mid.z], cast: false }); r.lookAt(to); r.rotateX(Math.PI / 2); g.add(r);
  for (let i = 1; i < 7; i++) { const t = i / 7; const p = from.clone().lerp(to, t); const f = mesh(geo('rbox', 0.28, 0.32, 0.02, 0.01, 1), mat('plastic', flagCols[i % 5], { rough: 0.6 }), { pos: [p.x, p.y - 0.18, p.z], cast: false }); f.lookAt(to.x, p.y - 0.18, to.z); f.rotateY(Math.PI / 2); g.add(f); }
  g.add(mesh(geo('cyl', 0.04, 0.05, 1.3, 8), hubMat.wood(), { pos: [3.6, 0.65, 2.4] }));
  return mergeParts(g);
}

// ─── campfire: stone ring, crossed logs, embers; flames are three animated cones (parts) ──
function buildHubCampfire() {
  const g = new THREE.Group(); const stone = hubMat.stone(); const log = hubMat.wood();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * M.TAU; g.add(mesh(geo('sphere', 0.22 + (i % 3) * 0.04, 12), stone, { pos: [Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95], scale: [1, 0.7, 0.9] })); }
  for (const a of [0.3, 1.4, 2.5]) g.add(mesh(geo('cyl', 0.1, 0.12, 1.3, 10), log, { pos: [0, 0.2, 0], rot: [0.35, a, Math.PI / 2 - 0.2] }));
  g.add(mesh(geo('cyl', 0.55, 0.65, 0.08, 20), hubMat.glow(0xff5a1a, 1.4), { pos: [0, 0.1, 0], cast: false }));
  const merged = mergeParts(g); const flames = [];
  const fm = [mat('neon', 0xffa030, { intensity: 2.6, unique: true }), mat('neon', 0xffd060, { intensity: 3.0, unique: true }), mat('neon', 0xff6a20, { intensity: 2.2, unique: true })];
  for (let i = 0; i < 3; i++) { const f = mesh(geo('cone', 0.32 - i * 0.07, 0.9 - i * 0.15, 12), fm[i], { pos: [(i - 1) * 0.16, 0.6 + i * 0.1, (i % 2) * 0.12 - 0.06], cast: false }); f.material.transparent = true; f.material.opacity = 0.9; merged.add(f); flames.push(f); }
  const light = mesh(geo('sphere', 0.3, 10), mat('neon', 0xffc070, { intensity: 1.2, unique: true }), { pos: [0, 0.5, 0], cast: false }); light.material.transparent = true; light.material.opacity = 0.35; merged.add(light);
  return { group: merged, parts: { flames, light } };
}
registerScenery('hub_logseat', (it) => { const g = new THREE.Group(); g.add(mesh(geo('cyl', 0.26, 0.28, it.len || 1.8, 12), hubMat.wood(), { pos: [0, 0.28, 0], rot: [0, 0, Math.PI / 2], static: true })); for (const s of [-1, 1]) g.add(mesh(geo('cyl', 0.27, 0.27, 0.06, 12), mat('plastic', 0xd9a066, { rough: 0.8 }), { pos: [s * (it.len || 1.8) / 2, 0.28, 0], rot: [0, 0, Math.PI / 2], static: true, cast: false })); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g; });

// ─── tent, swing frame, seesaw base, dock, pond, lantern posts, fountain, planet ──
registerScenery('hub_tent', (it) => {
  const g = new THREE.Group(); const cloth = mat('fabric', it.color || 0xff8a5c, { rough: 0.9 }); const cloth2 = mat('fabric', 0xfff0d8, { rough: 0.9 });
  const w = it.w || 2.6, h = it.h || 1.9, d = it.d || 2.8;
  const side = (s) => { const m = mesh(geo('rbox', Math.hypot(w / 2, h) + 0.1, 0.08, d, 0.02, 2), cloth, { static: true }); m.position.set(s * w / 4, h / 2, 0); m.rotation.z = -s * Math.atan2(h, w / 2); return m; };
  g.add(side(1), side(-1));
  const back = mesh(new THREE.ConeGeometry(w / 2 * 1.02, h, 3), cloth2, { pos: [0, h / 2, -d / 2 + 0.05], rot: [0, Math.PI / 6, 0], static: true }); back.scale.set(1.15, 1, 0.1); g.add(back);
  g.add(mesh(geo('cyl', 0.03, 0.03, d + 0.3, 6), hubMat.wood(), { pos: [0, h, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('rbox', w + 0.3, 0.06, d + 0.3, 0.02, 2), mat('fabric', 0x9fd3ff, { rough: 0.95 }), { pos: [0, 0.03, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('hub_swingframe', (it) => {
  const g = new THREE.Group(); const bar = mat('metal', 0xff6b8a, { rough: 0.4, metalness: 0.5 }); const w = it.w || 3.2, h = it.h || 2.8;
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const leg = mesh(geo('cyl', 0.06, 0.07, h + 0.3, 10), bar, { static: true }); leg.position.set(s * w / 2, h / 2, k * 0.55); leg.rotation.x = -k * 0.36; g.add(leg); }
  g.add(mesh(geo('cyl', 0.07, 0.07, w + 0.4, 10), bar, { pos: [0, h, 0], rot: [0, 0, Math.PI / 2], static: true }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// the swing seats (animated by the hub manager): returns {group, seats:[{pivot}]}
function buildHubSwingSeats(w = 3.2, h = 2.8) {
  const g = new THREE.Group(); const seats = []; const rope = mat('plastic', 0xfff3e0, { rough: 0.8 }); const seat = mat('plastic', 0xffd34d, { rough: 0.4 });
  for (const s of [-1, 1]) { const pivot = new THREE.Group(); pivot.position.set(s * w / 4, h, 0); for (const k of [-1, 1]) pivot.add(mesh(geo('cyl', 0.02, 0.02, h - 0.8, 6), rope, { pos: [k * 0.3, -(h - 0.8) / 2, 0], cast: false })); pivot.add(mesh(geo('rbox', 0.8, 0.08, 0.36, 0.03, 2), seat, { pos: [0, -(h - 0.8), 0] })); g.add(pivot); seats.push({ pivot, drop: h - 0.8 }); }
  return { group: g, seats };
}
registerScenery('hub_seesawbase', (it) => { const g = new THREE.Group(); g.add(mesh(geo('cone', 0.5, 0.75, 4), mat('plastic', 0x5cc8ff, { rough: 0.4 }), { pos: [0, 0.37, 0], rot: [0, Math.PI / 4, 0], static: true })); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g; });
// the seesaw plank (animated): pivot at the base top
function buildHubSeesawPlank(len = 3.6) {
  const pivot = new THREE.Group(); pivot.position.y = 0.75; pivot.add(mesh(geo('rbox', len, 0.1, 0.5, 0.03, 2), hubMat.planks(), { pos: [0, 0.05, 0] }));
  for (const s of [-1, 1]) { pivot.add(mesh(geo('torus', 0.16, 0.03, 8, 16), mat('metal', HUB_PAL.metal, { rough: 0.3, metalness: 0.8 }), { pos: [s * (len / 2 - 0.5), 0.26, 0], rot: [0, Math.PI / 2, 0], cast: false })); pivot.add(mesh(geo('rbox', 0.5, 0.06, 0.5, 0.02, 2), mat('plastic', s > 0 ? 0xff6b8a : 0x7dde6a, { rough: 0.4 }), { pos: [s * (len / 2 - 0.3), 0.13, 0] })); }
  return pivot;
}
registerScenery('hub_dock', (it) => {
  const g = new THREE.Group(); const planks = hubMat.planks(); const post = hubMat.wood(); const w = it.w || 1.4, len = it.len || 3.6, top = it.top || 0.35;
  g.add(mesh(geo('rbox', w, 0.14, len, 0.03, 2), planks, { pos: [0, top - 0.07, 0], static: true }));
  for (let i = 1; i < Math.round(len / 0.4); i++) g.add(mesh(geo('rbox', w + 0.02, 0.02, 0.04, 0.005, 1), mat('plastic', 0x9a6a3c, { rough: 0.9 }), { pos: [0, top + 0.005, -len / 2 + i * 0.4], static: true, cast: false }));
  for (const [x, z] of [[-w / 2, len / 2 - 0.1], [w / 2, len / 2 - 0.1], [-w / 2, 0], [w / 2, 0]]) g.add(mesh(geo('cyl', 0.07, 0.08, top + 0.9, 8), post, { pos: [x, (top + 0.9) / 2 - 0.3, z], static: true }));
  g.add(mesh(geo('sphere', 0.14, 10), hubMat.glow(0xffd27a, 2.0), { pos: [w / 2, top + 0.65, len / 2 - 0.1], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('hub_pond', (it) => {
  const g = new THREE.Group(); const R = it.r || 3.4; const stone = hubMat.stone(); const sand = mat('textured', 0xf2dfae, { kind: 'sand', repeat: 1 });
  g.add(mesh(geo('cyl', R + 0.5, R + 0.5, 0.05, 48), sand, { pos: [0, 0.025, 0], static: true, cast: false }));
  const rr = new RNG(M.hash('pond' + it.x)); const n = it.segs || 14; for (let i = 0; i < n; i++) { if (i === (it.gap === undefined ? -1 : it.gap)) continue; const a = (i / n) * M.TAU; const s = 0.42 + rr.range(0, 0.12); g.add(mesh(geo('sphere', s, 12), stone, { pos: [Math.cos(a) * R, 0.2, Math.sin(a) * R], scale: [1, 0.75, 0.9], rot: [0, rr.range(0, 3), 0], static: true })); }
  // the water: a near-mirror disc (SSR picks it up on Ultra) with a faint glow for the lantern light
  const water = mat('metal', HUB_PAL.water, { rough: 0.08, metalness: 0.9, unique: true }); water.color.setHex(0x2a5a8a); water.emissive = new THREE.Color(0x0e2a44); water.emissiveIntensity = 0.5;
  const w = mesh(geo('cyl', R - 0.15, R - 0.15, 0.04, 48), water, { pos: [0, it.level || 0.22, 0], cast: false }); w.userData.ssr = true; g.add(w);
  for (let i = 0; i < 4; i++) { const a = rr.range(0, M.TAU), d = rr.range(0.8, R - 1); g.add(mesh(geo('cyl', 0.35, 0.35, 0.03, 14), mat('plastic', 0x5fc24a, { rough: 0.6 }), { pos: [Math.cos(a) * d, (it.level || 0.22) + 0.03, Math.sin(a) * d], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('hub_lanternpost', (it) => {
  const g = new THREE.Group(); const h = it.h || 2.6; const wood = hubMat.wood();
  g.add(mesh(geo('cyl', 0.06, 0.09, h, 10), wood, { pos: [0, h / 2, 0], static: true })); g.add(mesh(geo('cyl', 0.04, 0.04, 0.6, 8), wood, { pos: [0.28, h - 0.04, 0], rot: [0, 0, Math.PI / 2], static: true }));
  g.add(mesh(geo('cyl', 0.012, 0.012, 0.25, 6), mat('plastic', 0x5a3a1a), { pos: [0.52, h - 0.17, 0], static: true, cast: false }));
  g.add(mesh(geo('rbox', 0.34, 0.44, 0.34, 0.1, 3), hubMat.paper(it.color || 0xffb060), { pos: [0.52, h - 0.52, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', 0.1, 0.14, 0.05, 8), mat('plastic', 0x5a3a1a), { pos: [0.52, h - 0.28, 0], static: true, cast: false }), mesh(geo('cyl', 0.14, 0.1, 0.05, 8), mat('plastic', 0x5a3a1a), { pos: [0.52, h - 0.76, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// a floating paper lantern (animated bob by the hub manager)
function buildHubLantern(color = 0xffb060) { const g = new THREE.Group(); g.add(mesh(geo('rbox', 0.4, 0.5, 0.4, 0.12, 3), hubMat.paper(color), { cast: false })); g.add(mesh(geo('cyl', 0.12, 0.16, 0.05, 8), mat('plastic', 0x5a3a1a), { pos: [0, 0.27, 0], cast: false }), mesh(geo('cyl', 0.16, 0.12, 0.05, 8), mat('plastic', 0x5a3a1a), { pos: [0, -0.27, 0], cast: false })); g.add(mesh(geo('sphere', 0.07, 8), hubMat.glow(0xfff0b0, 3), { pos: [0, -0.05, 0], cast: false })); return g; }
registerScenery('hub_fountain', (it) => {
  const g = new THREE.Group(); const R = it.r || 1.6; const stone = mat('textured', 0xd8d0e0, { kind: 'marble', repeat: 1, rough: 0.4 }); const water = mat('neon', 0x9fe8ff, { intensity: 0.8 });
  g.add(mesh(geo('cyl', R + 0.1, R + 0.25, 0.5, 40), stone, { pos: [0, 0.25, 0], static: true })); g.add(mesh(geo('cyl', R - 0.15, R - 0.15, 0.08, 40), water, { pos: [0, 0.5, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', 0.22, 0.32, 1.1, 16), stone, { pos: [0, 1.0, 0], static: true })); g.add(mesh(geo('cyl', 0.62, 0.45, 0.22, 24), stone, { pos: [0, 1.55, 0], static: true }));
  g.add(mesh(geo('cyl', 0.52, 0.52, 0.06, 24), water, { pos: [0, 1.68, 0], static: true, cast: false }));
  const coin = mat('metal', 0xffd23f, { rough: 0.25, metalness: 0.5, emissive: 0xffb300, emissiveIntensity: 0.6 }); g.add(mesh(geo('cyl', 0.42, 0.42, 0.1, 24), coin, { pos: [0, 2.0, 0], rot: [Math.PI / 2, 0, 0.3], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});
// a huge ringed planet far away (static); drawn big so it reads through the fog
registerScenery('hub_planet', (it) => {
  const g = new THREE.Group(); const R = it.r || 26; const body = mat('plastic', it.color || 0xffb074, { rough: 0.9, emissive: it.color || 0xffb074, emissiveIntensity: 0.25, unique: true });
  const sph = mesh(geo('sphere', R, 48), body, { static: true, cast: false, receive: false }); g.add(sph);
  const band = mat('plastic', 0xc8604a, { rough: 0.9, emissive: 0xc8604a, emissiveIntensity: 0.2, unique: true }); for (const [y, s] of [[0.25, 0.97], [-0.15, 0.99], [0.55, 0.84]]) g.add(mesh(geo('cyl', R * s, R * s, R * 0.08, 48, 1, true), band, { pos: [0, y * R, 0], static: true, cast: false, receive: false }));
  const ring = mat('plastic', 0xffe0b0, { rough: 0.8, emissive: 0xffd7a0, emissiveIntensity: 0.3, unique: true }); ring.side = THREE.DoubleSide; ring.transparent = true; ring.opacity = 0.85;
  const rg = new THREE.RingGeometry(R * 1.35, R * 2.1, 72); const rm = new THREE.Mesh(rg, ring); rm.rotation.x = Math.PI / 2 + 0.35; rm.rotation.z = 0.2; rm.castShadow = rm.receiveShadow = false; rm.userData.static = true; g.add(rm);
  g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material.userData) o.material.fog = false; } });
  g.position.set(it.x, it.y, it.z); return g;
});
// little grassy asteroids drifting in the distance
registerScenery('hub_asteroid', (it) => {
  const g = new THREE.Group(); const r = it.r || 3; g.add(mesh(geo('sphere', r, 18), hubMat.stone(), { static: true, scale: [1, 0.8, 0.9] })); g.add(mesh(geo('cyl', r * 0.92, r * 0.95, r * 0.18, 24), mat('textured', HUB_PAL.grass, { kind: 'grass', repeat: 1 }), { pos: [0, r * 0.72, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ─── gallery frame: a post, a framed picture (canvas texture set later) and a row of slot bubbles ──
// returns {group, pic (mesh with its own material), bubbles:[mesh], star (mesh), tex (CanvasTexture), canvas}
function buildHubFrame(d = {}) {
  const g = new THREE.Group(); const wood = hubMat.wood(); const frameM = mat('plastic', d.frameColor || 0xfff3e0, { rough: 0.5 });
  g.add(mesh(geo('cyl', 0.09, 0.12, 2.7, 10), wood, { pos: [0, 1.35, 0] }));
  g.add(mesh(geo('rbox', 1.9, 1.9, 0.12, 0.08, 3), frameM, { pos: [0, 2.3, 0.02] }));
  const size = 256; const canvas = Tex.canvas(size, (ctx) => { ctx.fillStyle = '#' + ((d.plaque === undefined ? 0x9fb8e8 : d.plaque).toString(16).padStart(6, '0')); ctx.fillRect(0, 0, size, size); });
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const pm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0, emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0.35 });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.56), pm); pic.position.set(0, 2.3, 0.09); pic.castShadow = false; pic.receiveShadow = false; g.add(pic);
  const bubbles = []; const n = Math.min(d.slots || 0, 24); const cols = Math.min(n, 8), rows = Math.ceil(n / 8); const sp = 0.19;
  for (let i = 0; i < n; i++) { const c = i % cols, r = Math.floor(i / cols); const b = mesh(geo('sphere', 0.075, 10), mat('plastic', 0xffffff, { rough: 0.35, unique: true }), { pos: [(c - (Math.min(cols, n - r * cols) - 1) / 2) * sp, 1.18 - r * sp, 0.06], cast: false }); g.add(b); bubbles.push(b); }
  const star = mesh(starGeoHub(0.22), mat('neon', 0xffd34d, { intensity: 1.6, unique: true }), { pos: [0, 3.5, 0.02], cast: false }); star.visible = false; g.add(star);
  g.add(mesh(geo('sphere', 0.1, 8), hubMat.glow(0xfff0b0, 2.4), { pos: [0, 3.42, 0.25], cast: false }));
  return { group: g, pic, bubbles, star, tex, canvas };
}
const _hubStarGeo = {};
function starGeoHub(r = 0.22) {
  if (_hubStarGeo[r]) return _hubStarGeo[r];
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * M.TAU - Math.PI / 2; const rr = i % 2 ? r * 0.45 : r; if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }); g.center(); _hubStarGeo[r] = g; return g;
}
// draw an SVG string onto a frame canvas asynchronously (Blob URL → Image → drawImage); falls back to the plaque colour
function hubPaintSvg(frame, svg, size = 256, bg = '#fff3e0') {
  try {
    const s = svg.replace(/^<svg/, `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"`).replace(/ width="100%" height="100%"/, '');
    const blob = new window.Blob([s], { type: 'image/svg+xml;charset=utf-8' }); const url = URL.createObjectURL(blob); const img = new window.Image();
    img.onload = () => { try { const ctx = frame.canvas.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size); ctx.drawImage(img, 0, 0, size, size); frame.tex.needsUpdate = true; } catch (e) { /* keep the plaque */ } URL.revokeObjectURL(url); };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  } catch (e) { /* keep the plaque */ }
}

// ─── parade balloon: a round balloon on a string, carried above a friend ──
function buildHubBalloon(color = 0xff5c8a) { const g = new THREE.Group(); g.add(mesh(geo('sphere', 0.34, 20), mat('plastic', color, { rough: 0.2, clearcoat: 1 }), { pos: [0, 1.75, 0], scale: [1, 1.15, 1], cast: false })); g.add(mesh(geo('cone', 0.06, 0.1, 6), mat('plastic', color, { rough: 0.3 }), { pos: [0, 1.33, 0], rot: [Math.PI, 0, 0], cast: false })); g.add(mesh(geo('cyl', 0.008, 0.008, 0.6, 4), mat('plastic', 0xffffff), { pos: [0, 1.02, 0], cast: false })); return g; }

// ─── the hub slide look: a soft blue channel on wooden posts ──
registerLook('slide', 'hub', (d, curve) => {
  const g = new THREE.Group(); const w = d.w || 2.0; const n = Math.max(8, Math.round(curve.getLength() / 0.8)); const floor = mat('plastic', d.color || 0x5cc8ff, { rough: 0.25, clearcoat: 1 }); const lip = mat('plastic', 0xffffff, { rough: 0.3, clearcoat: 1 }); const post = hubMat.wood();
  for (let i = 0; i < n; i++) {
    const a = curve.getPointAt(i / n), b = curve.getPointAt((i + 1) / n); const mid = a.clone().add(b).multiplyScalar(0.5); const len = a.distanceTo(b) + 0.08;
    const seg = new THREE.Group(); seg.position.copy(mid); seg.lookAt(b);
    seg.add(mesh(geo('rbox', w, 0.16, len, 0.04, 2), floor, { pos: [0, -0.12, 0] })); for (const s of [-1, 1]) seg.add(mesh(geo('rbox', 0.14, 0.45, len, 0.04, 2), lip, { pos: [s * (w / 2 - 0.07), 0.08, 0] }));
    if (i % 3 === 1 && mid.y > 0.9) seg.add(mesh(geo('cyl', 0.08, 0.1, mid.y - 0.2, 8), post, { pos: [0, -(mid.y - 0.2) / 2 - 0.2, 0] }));
    g.add(seg);
  }
  return mergeParts(g);
});

// ─── hidden puzzle-piece wall: a wall section with a faint glowing jigsaw outline (parts animate) ──
// returns {group, parts:{outline, body, lid?}}; the floor variant is a flat tile with a hinged lid
function buildPieceWall(d = {}) {
  const w = d.w || 2.4, h = d.h || 2.0, th = d.th || 0.4; const color = d.color || 0xd8c8b0; const g = new THREE.Group(); const parts = {};
  const wallM = mat('textured', color, { kind: d.tex || 'bricks', repeat: 1, rough: 0.85, unique: true });
  const glow = mat('neon', d.glow || 0xa0e0ff, { intensity: 1.2, unique: true }); glow.transparent = true; glow.opacity = 0.85;
  const outline = new THREE.Group(); parts.outline = outline;
  // the jigsaw outline: a rounded square with a knob on each side, made of thin boxes and small tori
  const sq = Math.min(w, d.floor ? h : h) * 0.42; const bar = (len, x, y, rz) => mesh(geo('rbox', len, 0.05, 0.05, 0.02, 1), glow, { pos: [x, y, 0], rot: [0, 0, rz], cast: false });
  outline.add(bar(sq * 2, 0, sq, 0), bar(sq * 2, 0, -sq, 0), bar(sq * 2, -sq, 0, Math.PI / 2), bar(sq * 2, sq, 0, Math.PI / 2));
  for (const [x, y] of [[0, sq], [sq, 0], [0, -sq], [-sq, 0]]) outline.add(mesh(geo('torus', sq * 0.22, 0.025, 8, 20), glow, { pos: [x * 1.12, y * 1.12, 0], cast: false }));
  if (d.floor) {
    const lid = new THREE.Group(); lid.position.set(0, 0.28, -h / 2); parts.lid = lid; g.add(lid);
    lid.add(mesh(geo('rbox', w, 0.26, h, 0.05, 2), wallM, { pos: [0, -0.13, h / 2] })); outline.rotation.x = -Math.PI / 2; outline.position.set(0, 0.03, h / 2); lid.add(outline);
    g.add(mesh(geo('rbox', w + 0.3, 0.06, h + 0.3, 0.02, 1), mat('metal', 0x8a94b0, { rough: 0.5, metalness: 0.6 }), { pos: [0, 0.01, 0], cast: false }));
  } else {
    parts.body = mesh(geo('rbox', w, h, th, 0.05, 2), wallM, { pos: [0, h / 2, 0] }); g.add(parts.body);
    outline.position.set(0, h / 2, th / 2 + 0.03); g.add(outline); const back = outline.clone(); back.position.z = -th / 2 - 0.03; back.rotation.y = Math.PI; g.add(back); parts.outlineBack = back;
  }
  return { group: g, parts };
}
