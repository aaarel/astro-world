// ───────────────────────────────────────────────────────────────────────────
// 03c_models_station.js — World 3 · Starlight Station: props and mechanic looks.
// Station decks with neon trim and portholes, round pads, glass walls, ramps,
// canisters, solar panels, antennas, radar dishes, pipes, neon signs (pure shapes),
// distant modules and a planet; plus the 'station' looks for lasers, conveyors,
// warp tubes, teleporters and buttons. Primitives + procedural textures only;
// static props are marked static:true so buildScenery merges them by material.
// ───────────────────────────────────────────────────────────────────────────
const STATION_COLORS = { hull: 0x6a7390, plate: 0xd8dde8, dark: 0x262c48, neon: 0x66e6ff, magenta: 0xff5ce1, warn: 0xff3b5c, amber: 0xffb347, glass: 0x9fd8ff, violet: 0x8f7dff };

// shared station materials (cached by mat(); call only at build time, never at load)
const stMat = {
  hull: () => mat('textured', STATION_COLORS.hull, { kind: 'brushed', repeat: 1, rough: 0.5 }),
  plate: () => mat('textured', STATION_COLORS.plate, { kind: 'metal', repeat: 1, rough: 0.55 }),
  dark: () => mat('plastic', STATION_COLORS.dark, { rough: 0.45 }),
  chrome: () => mat('metal', 0xc8d4e8, { rough: 0.25, metalness: 0.9 }),
  neon: (color = STATION_COLORS.neon, intensity = 1.6) => mat('neon', color, { intensity }),
  glass: () => mat('glass', STATION_COLORS.glass, { unique: false }),
};

// a porthole: dark lens with a thin neon ring, facing local +z
function stPorthole(r = 0.22, color = STATION_COLORS.neon) {
  const g = new THREE.Group();
  g.add(mesh(geo('cyl', r, r, 0.06, 20), stMat.dark(), { rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('torus', r + 0.04, 0.03, 10, 28), stMat.neon(color, 1.2), { static: true, cast: false }));
  return g;
}

// ─── decks, pads, walls, ramps ────────────────────────────────────────────
// rounded metal box with a bright top plate, neon trim along the top edges, portholes on tall sides and a pipe underside
registerScenery('sdeck', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 1; const neon = stMat.neon(it.neon || STATION_COLORS.neon, 1.6);
  g.add(mesh(geo('rbox', w, h, d, Math.min(0.25, h * 0.3), 4), stMat.hull(), { pos: [0, -h / 2, 0], static: true }));
  g.add(mesh(geo('rbox', w + 0.1, 0.22, d + 0.1, 0.1, 3), stMat.plate(), { pos: [0, -0.1, 0], static: true }));
  for (const s of [-1, 1]) { // neon trim (readable platform edges)
    g.add(mesh(geo('rbox', w + 0.1, 0.06, 0.1, 0.02, 2), neon, { pos: [0, 0.02, s * (d / 2 + 0.02)], static: true, cast: false }));
    g.add(mesh(geo('rbox', 0.1, 0.06, d + 0.1, 0.02, 2), neon, { pos: [s * (w / 2 + 0.02), 0.02, 0], static: true, cast: false }));
  }
  if (h >= 1.2 && it.portholes !== false) { // portholes on the ±z faces
    const n = Math.max(1, Math.min(4, Math.floor(w / 2.6)));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const p = stPorthole(0.2); p.position.set((i - (n - 1) / 2) * 2.4, -Math.min(h / 2, 0.9), s * (d / 2 + 0.02)); p.rotation.y = s > 0 ? 0 : Math.PI; g.add(p); }
  }
  if (h >= 1 && it.underside !== false) { // machinery under the deck
    g.add(mesh(geo('rbox', w * 0.78, 0.5, d * 0.78, 0.15, 3), stMat.dark(), { pos: [0, -h - 0.22, 0], static: true, cast: false }));
    const pipe = geo('cyl', 0.11, 0.11, Math.max(0.5, d * 0.86), 10);
    for (const s of [-1, 1]) g.add(mesh(pipe, stMat.chrome(), { pos: [s * w * 0.28, -h - 0.05, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// round station pad with a neon ring and thrusters underneath
registerScenery('sround', (it) => {
  const g = new THREE.Group(); const r = it.r, h = it.h || 1.2;
  g.add(mesh(geo('cyl', r, r * 0.94, h, 48), stMat.hull(), { pos: [0, -h / 2, 0], static: true }));
  g.add(mesh(geo('cyl', r + 0.06, r + 0.02, 0.22, 48), stMat.plate(), { pos: [0, -0.1, 0], static: true }));
  g.add(mesh(geo('torus', r + 0.04, 0.05, 10, 72), stMat.neon(it.neon || STATION_COLORS.neon, 1.6), { pos: [0, 0.03, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  if (h >= 1.2) { const n = Math.max(3, Math.round(r * 1.1)); for (let i = 0; i < n; i++) { const a = (i / n) * M.TAU; const p = stPorthole(0.2); p.position.set(Math.cos(a) * (r + 0.02), -Math.min(h / 2, 0.9), Math.sin(a) * (r + 0.02)); p.rotation.y = Math.PI / 2 - a; g.add(p); } }
  if (it.underside !== false) {
    g.add(mesh(geo('cone', r * 0.8, h * 1.1, 32), stMat.dark(), { pos: [0, -h - h * 0.55, 0], rot: [Math.PI, 0, 0], static: true, cast: false }));
    for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU + 0.5; g.add(mesh(geo('cyl', 0.2, 0.3, 0.6, 12), stMat.chrome(), { pos: [Math.cos(a) * r * 0.45, -h - 0.3, Math.sin(a) * r * 0.45], static: true, cast: false })); }
  }
  g.position.set(it.x, it.y, it.z); return g;
});

// wall: brushed metal or glass, with a neon rail on top
registerScenery('swall', (it) => {
  const g = new THREE.Group(); const w = it.w, h = it.h, d = it.d;
  g.add(mesh(geo('rbox', w, h, d, 0.05, 2), it.glass ? stMat.glass() : stMat.hull(), { pos: [0, h / 2, 0], static: !it.glass, cast: !it.glass }));
  const rail = w >= d ? geo('rbox', w, 0.06, Math.min(d, 0.16), 0.02, 2) : geo('rbox', Math.min(w, 0.16), 0.06, d, 0.02, 2);
  g.add(mesh(rail, stMat.neon(it.neon || STATION_COLORS.neon, 1.4), { pos: [0, h + 0.03, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ramp slab with neon side rails (same geometry convention as the default 'ramp')
registerScenery('sramp', (it) => {
  const g = new THREE.Group(); const len = Math.hypot(it.d, it.hi - it.lo), ang = Math.atan2(it.hi - it.lo, it.d); const h = it.h || 1; const mid = (it.lo + it.hi) / 2;
  const slab = mesh(geo('rbox', it.w, 0.3, len, 0.08, 3), stMat.plate(), { static: true }); slab.position.set(0, mid - 0.15 * Math.cos(ang), 0); slab.rotation.x = -ang; g.add(slab);
  const body = mesh(geo('rbox', it.w * 0.9, h, len * 0.96, 0.1, 3), stMat.hull(), { static: true }); body.position.set(0, mid - h / 2 - 0.1, 0); body.rotation.x = -ang; g.add(body);
  for (const s of [-1, 1]) { const r = mesh(geo('rbox', 0.1, 0.06, len, 0.02, 2), stMat.neon(), { static: true, cast: false }); r.position.set(s * (it.w / 2 - 0.05), mid + 0.04 * Math.cos(ang), 0); r.rotation.x = -ang; g.add(r); }
  g.position.set(it.x, 0, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ─── props ────────────────────────────────────────────────────────────────
// pressurised canister: banded cylinder with a cap and a valve
registerScenery('canister', (it) => {
  const g = new THREE.Group(); const c = it.color || STATION_COLORS.amber; const s = it.scale || 1;
  g.add(mesh(geo('cyl', 0.42, 0.45, 1.1, 20), stMat.chrome(), { pos: [0, 0.55, 0], static: true }));
  const band = mat('plastic', c, { rough: 0.35 }); for (const y of [0.3, 0.8]) g.add(mesh(geo('torus', 0.44, 0.05, 10, 28), band, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', 0.28, 0.4, 0.14, 20), band, { pos: [0, 1.17, 0], static: true }));
  g.add(mesh(geo('sphere', 0.09, 12), stMat.neon(c, 1.2), { pos: [0, 1.3, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.scale.setScalar(s); g.rotation.y = it.yaw || 0; return g;
});

// solar panel on a pole, tilted toward the sun
registerScenery('solar', (it) => {
  const g = new THREE.Group(); const h = it.h || 2.2;
  g.add(mesh(geo('cyl', 0.08, 0.11, h, 10), stMat.chrome(), { pos: [0, h / 2, 0], static: true }));
  const panel = new THREE.Group(); panel.position.y = h; panel.rotation.x = it.tilt === undefined ? -0.55 : it.tilt;
  panel.add(mesh(geo('rbox', it.w || 2.6, 0.08, it.d || 1.5, 0.03, 2), mat('textured', 0x1f3f9f, { kind: 'tiles', repeat: 2, rough: 0.25 }), { static: true }));
  panel.add(mesh(geo('rbox', (it.w || 2.6) + 0.08, 0.05, (it.d || 1.5) + 0.08, 0.02, 2), stMat.chrome(), { pos: [0, -0.03, 0], static: true, cast: false }));
  g.add(panel); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// antenna mast with rings and a red tip
registerScenery('antenna', (it) => {
  const g = new THREE.Group(); const h = it.h || 4;
  g.add(mesh(geo('cyl', 0.05, 0.12, h, 10), stMat.chrome(), { pos: [0, h / 2, 0], static: true }));
  for (let i = 0; i < 3; i++) g.add(mesh(geo('torus', 0.5 - i * 0.14, 0.03, 8, 24), stMat.chrome(), { pos: [0, h * (0.45 + i * 0.18), 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('sphere', 0.12, 12), stMat.neon(STATION_COLORS.warn, 2), { pos: [0, h + 0.1, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});

// radar dish on a pole (a sphere cap), looking up and forward
registerScenery('dish', (it) => {
  const g = new THREE.Group(); const h = it.h || 1.6, r = it.r || 1.1;
  g.add(mesh(geo('cyl', 0.1, 0.16, h, 12), stMat.chrome(), { pos: [0, h / 2, 0], static: true }));
  const dishMat = mat('textured', STATION_COLORS.plate, { kind: 'metal', repeat: 1, rough: 0.5, dish: true }); dishMat.side = THREE.DoubleSide; // own cache key: shared by all dishes, merged together
  const cap = mesh(new THREE.SphereGeometry(r, 28, 12, 0, M.TAU, 0, 0.95), dishMat, { pos: [0, -r * 0.55, 0], static: true });
  const head = new THREE.Group(); head.position.y = h; head.rotation.x = it.tilt === undefined ? 0.9 : it.tilt; head.rotation.y = it.yaw || 0; head.add(cap);
  head.add(mesh(geo('cyl', 0.03, 0.03, r * 0.9, 8), stMat.chrome(), { pos: [0, r * 0.1, 0], static: true, cast: false }));
  head.add(mesh(geo('sphere', 0.1, 10), stMat.neon(STATION_COLORS.amber, 1.5), { pos: [0, r * 0.55, 0], static: true, cast: false }));
  g.add(head); g.position.set(it.x, it.y, it.z); return g;
});

// pipe run with flanges; dir 'x' | 'z' | 'y'
registerScenery('pipe', (it) => {
  const g = new THREE.Group(); const len = it.len || 4, r = it.r || 0.16; const m = it.color ? mat('plastic', it.color, { rough: 0.4 }) : stMat.chrome();
  g.add(mesh(geo('cyl', r, r, len, 12), m, { static: true }));
  const fl = geo('cyl', r + 0.07, r + 0.07, 0.1, 12); for (const t of [-0.5, 0, 0.5]) g.add(mesh(fl, stMat.dark(), { pos: [0, t * len * 0.94, 0], static: true, cast: false }));
  if (it.dir === 'x') g.rotation.z = Math.PI / 2; else if (it.dir !== 'y') g.rotation.x = Math.PI / 2;
  const holder = new THREE.Group(); holder.add(g); holder.position.set(it.x, it.y, it.z); return holder;
});

// neon sign: a glowing shape on a pole (ring | tri | square | arrow) — shapes only, no letters
registerScenery('neonsign', (it) => {
  const g = new THREE.Group(); const h = it.h || 2.4; const c = it.color || STATION_COLORS.magenta; const n = stMat.neon(c, 2.2);
  g.add(mesh(geo('cyl', 0.05, 0.07, h, 8), stMat.chrome(), { pos: [0, h / 2, 0], static: true }));
  const shape = it.shape || 'ring';
  if (shape === 'arrow') { g.add(mesh(geo('rbox', 0.7, 0.12, 0.12, 0.04, 2), n, { pos: [0, h + 0.5, 0], static: true, cast: false })); g.add(mesh(geo('cone', 0.26, 0.45, 3), n, { pos: [0.55, h + 0.5, 0], rot: [0, 0, -Math.PI / 2], static: true, cast: false })); }
  else { const tseg = shape === 'tri' ? 3 : shape === 'square' ? 4 : 40; g.add(mesh(geo('torus', 0.5, 0.06, 10, tseg), n, { pos: [0, h + 0.6, 0], static: true, cast: false })); }
  g.add(mesh(geo('rbox', 0.9, 0.08, 0.2, 0.03, 2), stMat.dark(), { pos: [0, h - 0.05, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// distant decoration: a station module drifting in the void (never walkable)
registerScenery('module', (it) => {
  const g = new THREE.Group(); const w = it.w || 8, h = it.h || 3, d = it.d || 6;
  g.add(mesh(geo('rbox', w, h, d, 0.6, 4), stMat.hull(), { static: true, cast: false }));
  g.add(mesh(geo('rbox', w * 0.7, 0.1, 0.12, 0.03, 2), stMat.neon(it.neon || STATION_COLORS.neon, 1.4), { pos: [0, h / 2 + 0.02, d / 2 - 0.3], static: true, cast: false }));
  for (let i = 0; i < 3; i++) { const p = stPorthole(0.3); p.position.set((i - 1) * w * 0.3, 0, d / 2 + 0.02); g.add(p); }
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', w * 0.9, 0.08, d * 0.6, 0.03, 2), mat('textured', 0x1f3f9f, { kind: 'tiles', repeat: 2, rough: 0.25 }), { pos: [s * (w / 2 + w * 0.5), 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.set(it.tilt || 0, it.yaw || 0, 0); return g;
});

// a far planet with a ring
registerScenery('planet', (it) => {
  const g = new THREE.Group(); const r = it.r || 22;
  g.add(mesh(geo('sphere', r, 48), mat('textured', it.color || 0x7a9ad8, { kind: 'marble', repeat: 2, rough: 0.9 }), { static: true, cast: false, receive: false }));
  if (it.ring !== false) { const ring = mesh(geo('torus', r * 1.6, r * 0.18, 6, 96), mat('plastic', it.ringColor || 0xcfd8ff, { rough: 0.8 }), { static: true, cast: false, receive: false }); ring.scale.set(1, 1, 0.12); ring.rotation.x = Math.PI / 2 + 0.35; ring.rotation.z = 0.2; g.add(ring); }
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── mechanic looks (registerLook) ────────────────────────────────────────
// laser gate: wall emitters with red lenses, a warning stripe on the floor and the beam (userData.beam / lamps)
registerLook('laser', 'station', (d, span) => {
  const g = new THREE.Group(); const h = d.beamHeight || CONFIG.space.beamHeight; g.userData.lamps = [];
  for (const s of [-1, 1]) {
    g.add(mesh(geo('rbox', 0.46, 1.3, 0.5, 0.08, 3), stMat.dark(), { pos: [s * span / 2, 0.65, 0] }));
    g.add(mesh(geo('rbox', 0.5, 0.08, 0.54, 0.02, 2), stMat.neon(STATION_COLORS.neon, 1.2), { pos: [s * span / 2, 1.0, 0], cast: false }));
    const lens = mesh(geo('sphere', 0.15, 14), mat('neon', STATION_COLORS.warn, { intensity: 1.5, unique: true }), { pos: [s * (span / 2 - 0.22), h, 0], cast: false }); g.add(lens); g.userData.lamps.push(lens);
  }
  g.add(mesh(geo('rbox', span - 0.4, 0.02, 0.5, 0.01, 2), mat('plastic', 0x5a1a2a, { rough: 0.6, emissive: STATION_COLORS.warn, emissiveIntensity: 0.25 }), { pos: [0, 0.011, 0], cast: false }));
  const beam = mesh(geo('cyl', 0.06, 0.06, span - 0.44, 10), mat('neon', 0xff3050, { intensity: 3.5, unique: true }), { pos: [0, h, 0], rot: [0, 0, Math.PI / 2], cast: false }); g.add(beam); g.userData.beam = beam;
  return g;
});

// conveyor: dark frame, striped belt (userData.belt, animated by EConveyor), amber chevrons pointing along the motion
registerLook('conveyor', 'station', (d) => {
  const g = new THREE.Group(); const w = d.w || 3, dd = d.d || 6, h = d.h || 0.5;
  g.add(mesh(geo('rbox', w, h, dd, 0.1, 3), stMat.hull(), { pos: [0, -h / 2, 0] }));
  const belt = mesh(geo('rbox', w * 0.88, 0.08, dd, 0.03, 2), mat('textured', 0x1f2440, { kind: 'stripes', repeat: 1, rough: 0.75, unique: true }), { pos: [0, 0, 0] }); g.add(belt); g.userData.belt = belt;
  const amber = stMat.neon(STATION_COLORS.amber, 1.4);
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.12, 0.1, dd, 0.03, 2), amber, { pos: [s * (w / 2 - 0.08), 0.03, 0], cast: false }));
  const n = Math.max(2, Math.round(dd / 2.2)); for (let i = 0; i < n; i++) { const z = -dd / 2 + (i + 0.5) * dd / n; g.add(mesh(geo('cone', 0.2, 0.5, 3), amber, { pos: [0, 0.07, z], rot: [d.reverse ? -Math.PI / 2 : Math.PI / 2, 0, 0], cast: false })); }
  return g;
});

// warp tube: glass tube with neon hoops, portal rings and pads at both ends (world coordinates)
registerLook('tube', 'station', (d, curve) => {
  const g = new THREE.Group(); const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 56, 1.1, 14, false), stMat.glass()); tube.material.side = THREE.DoubleSide; tube.castShadow = false; g.add(tube);
  const hoop = stMat.neon(STATION_COLORS.neon, 1.8); const n = Math.max(3, Math.round(curve.getLength() / 3.5));
  for (let i = 1; i < n; i++) { const u = i / n; const p = curve.getPointAt(u), t = curve.getTangentAt(u); const m = mesh(geo('torus', 1.18, 0.05, 8, 40), hoop, { cast: false }); m.position.copy(p); m.lookAt(p.clone().add(t)); g.add(m); }
  for (const p of [[d.x, d.y, d.z], d.exit]) {
    g.add(mesh(geo('cyl', 1.3, 1.45, 0.3, 32), stMat.hull(), { pos: [p[0], p[1] - 0.15, p[2]] }));
    g.add(mesh(geo('torus', 1.3, 0.14, 12, 48), stMat.neon(STATION_COLORS.violet, 2.2), { pos: [p[0], p[1] + 0.1, p[2]], rot: [Math.PI / 2, 0, 0], cast: false }));
  }
  return g;
});

// teleporter: hexagonal pad, magenta ring (userData.ring) and three pillars
registerLook('tele', 'station', (d) => {
  const g = new THREE.Group();
  g.add(mesh(geo('cyl', 1.15, 1.3, 0.2, 6), stMat.hull(), { pos: [0, -0.1, 0] }));
  g.add(mesh(geo('cyl', 0.9, 0.9, 0.04, 6), stMat.neon(STATION_COLORS.magenta, 0.8), { pos: [0, 0.02, 0], cast: false }));
  const ring = mesh(geo('torus', 0.85, 0.07, 12, 40), mat('neon', STATION_COLORS.magenta, { intensity: 2, unique: true }), { pos: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0], cast: false }); g.add(ring); g.userData.ring = ring;
  for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU + Math.PI / 6; g.add(mesh(geo('cyl', 0.07, 0.09, 1.7, 8), stMat.chrome(), { pos: [Math.cos(a) * 1.05, 0.85, Math.sin(a) * 1.05] })); g.add(mesh(geo('sphere', 0.1, 10), stMat.neon(STATION_COLORS.magenta, 1.6), { pos: [Math.cos(a) * 1.05, 1.75, Math.sin(a) * 1.05], cast: false })); }
  return g;
});

// button: hexagonal base with an amber cap (userData.cap)
registerLook('button', 'station', (d) => {
  const g = new THREE.Group(); const r = d.r || 0.9;
  g.add(mesh(geo('cyl', r + 0.25, r + 0.35, 0.14, 6), stMat.hull(), { pos: [0, 0.07, 0] }));
  g.add(mesh(geo('torus', r + 0.18, 0.04, 8, 6), stMat.neon(STATION_COLORS.amber, 1.4), { pos: [0, 0.15, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  const cap = mesh(geo('cyl', r, r, 0.16, 32), mat('plastic', d.color || STATION_COLORS.amber, { rough: 0.3, emissive: d.color || STATION_COLORS.amber, emissiveIntensity: 0.5 }), { pos: [0, 0.18, 0] }); g.add(cap); g.userData.cap = cap;
  return g;
});

// ─── animated bits used by the station entities (06c) ─────────────────────
// a console with blinking lights; returns {group, lights}
function buildStationPanel(d = {}) {
  const group = new THREE.Group(); const lights = [];
  group.add(mesh(geo('rbox', 1.2, 0.9, 0.5, 0.08, 3), stMat.dark(), { pos: [0, 0.45, 0] }));
  group.add(mesh(geo('rbox', 1.1, 0.5, 0.08, 0.03, 2), mat('plastic', 0x0e1230, { rough: 0.2 }), { pos: [0, 0.72, 0.26], rot: [-0.3, 0, 0], cast: false }));
  const cols = [STATION_COLORS.neon, STATION_COLORS.amber, STATION_COLORS.magenta, 0x7dff8a];
  for (let i = 0; i < 6; i++) { const l = mesh(geo('rbox', 0.16, 0.1, 0.06, 0.02, 2), mat('neon', cols[i % cols.length], { intensity: 1.5, unique: true }), { pos: [-0.4 + (i % 3) * 0.4, 0.62 + Math.floor(i / 3) * 0.17, 0.3 + Math.floor(i / 3) * 0.05], rot: [-0.3, 0, 0], cast: false }); group.add(l); lights.push(l); }
  group.rotation.y = d.yaw || 0; return { group, lights };
}
// floating glowing bits and a floor grid for the low-gravity hall; returns {group, bits:[{m, base, phase}]}
function buildLowGravHall(d) {
  const group = new THREE.Group(); const bits = []; const r = new RNG(M.hash('lowgrav' + (d.id || '')));
  const x1 = d.x1, x2 = d.x2, z1 = d.z1, z2 = d.z2, y = d.y || 0; const grid = stMat.neon(0x5c7dff, 0.9);
  for (let x = Math.ceil(x1 / 2) * 2; x <= x2; x += 2) group.add(mesh(geo('rbox', 0.05, 0.03, z2 - z1 - 0.4, 0.01, 1), grid, { pos: [x, y + 0.035, (z1 + z2) / 2], cast: false, receive: false }));
  for (let z = Math.ceil(z1 / 2) * 2; z <= z2; z += 2) group.add(mesh(geo('rbox', x2 - x1 - 0.4, 0.03, 0.05, 0.01, 1), grid, { pos: [(x1 + x2) / 2, y + 0.035, z], cast: false, receive: false }));
  const shapes = [new THREE.OctahedronGeometry(0.2), new THREE.IcosahedronGeometry(0.16), geo('rbox', 0.26, 0.26, 0.26, 0.05, 2)];
  const cols = [STATION_COLORS.neon, STATION_COLORS.magenta, STATION_COLORS.violet, 0xffffff];
  for (let i = 0; i < (d.n || 26); i++) {
    const m = mesh(shapes[i % shapes.length], mat('neon', cols[i % cols.length], { intensity: 1.3 }), { cast: false, receive: false });
    const base = y + r.range(1.6, (d.h || 7) - 0.5); m.position.set(r.range(x1 + 1, x2 - 1), base, r.range(z1 + 1, z2 - 1)); m.rotation.set(r.range(0, 3), r.range(0, 3), 0);
    group.add(m); bits.push({ m, base, phase: r.range(0, M.TAU), spin: r.range(0.2, 0.7) });
  }
  return { group, bits };
}
