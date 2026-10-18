// ───────────────────────────────────────────────────────────────────────────
// 03e_models_jungle.js — World 5 · Jungle Treetops models
// Giant trunks rising from far below, canopy leaf clusters, thick branches, hanging vines,
// ferns, tropical flowers, carved tiki posts (no letters), paper lanterns, log railings,
// the stone frog fountain, the stone button, the drooping-leaf pad, the liana zipline cable,
// the jungle vine look, the jungle rope bridge and the firefly swarm.
// Everything is primitives + procedural textures; static props are marked for merging.
// ───────────────────────────────────────────────────────────────────────────
const JUNGLE_PAL = {
  bark: 0x6b4a2b, barkDark: 0x4a321c, wood: 0x9c6b3c, plank: 0xb98a52, rope: 0x9c7a4a,
  leaf: 0x3fa84a, leaf2: 0x6fcf5a, leaf3: 0x2f8a3e, moss: 0x7fbf4f,
  stone: 0x8d9a8a, stoneDark: 0x5f6b60, glow: 0xffd27a, fly: 0xfff2a0,
};

// Textured / emissive materials through the shared helper. The `mat()` helper forwards
// (color, opts) to every factory, while Mat.textured takes (kind, color, opts) and Mat.neon takes
// (color, intensity, opts); these two adapters call the factories with the right argument order
// when they exist and fall back to `mat()` otherwise. Results are cached like `mat()` does.
const _jMatCache = new window.Map();
function jTex(kind, color, o = {}) {
  const key = 'tex|' + kind + '|' + color + '|' + JSON.stringify(o);
  if (_jMatCache.has(key)) return _jMatCache.get(key);
  let m = null;
  try { if (typeof Mat !== 'undefined' && typeof Mat.textured === 'function') m = Mat.textured(kind, color, o); } catch (e) { m = null; }
  if (!m) m = mat('textured', color, Object.assign({ kind }, o));
  _jMatCache.set(key, m); return m;
}
function jNeon(color, intensity = 2, o = {}) {
  const key = 'neon|' + color + '|' + intensity;
  if (!o.unique && _jMatCache.has(key)) return _jMatCache.get(key);
  let m = null;
  try { if (typeof Mat !== 'undefined' && typeof Mat.neon === 'function') m = Mat.neon(color, intensity); } catch (e) { m = null; }
  if (!m) m = mat('neon', color, { intensity, unique: !!o.unique });
  if (!o.unique) _jMatCache.set(key, m); return m;
}
// the two leaf plastics every jungle prop shares
function jLeafMat(i = 0) { return mat('plastic', [JUNGLE_PAL.leaf, JUNGLE_PAL.leaf2, JUNGLE_PAL.leaf3][i % 3], { rough: 0.62, sheen: 0.5 }); }
function jBark(repeat = [2, 6]) { return jTex('wood', JUNGLE_PAL.bark, { repeat, rough: 0.92 }); }

// ─── canopy: a cluster of flattened leaf balls (shared by trunks and the 'canopy' prop) ───
function buildCanopy(R = 2.6, n = 7, seed = 'c', o = {}) {
  const g = new THREE.Group(); const r = new RNG(M.hash(String(seed)));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * M.TAU + r.range(-0.3, 0.3), d = i === 0 ? 0 : R * r.range(0.45, 0.8), s = R * r.range(0.38, 0.55);
    g.add(mesh(geo('sphere', s, 20), jLeafMat(i), { pos: [Math.cos(a) * d, r.range(-0.2, 0.5) * R * 0.3, Math.sin(a) * d], scale: [1, o.flat || 0.55, 1], static: true, cast: o.cast !== false }));
  }
  return g;
}

// ─── giant trunk: a tapered column from far below the river up to y + h, moss ring, optional canopy ───
registerScenery('trunk', (it) => {
  const g = new THREE.Group(); const r = it.r || 2, h = it.h || 12, depth = it.depth === undefined ? 42 : it.depth, total = h + depth;
  const bark = jTex('wood', it.color || JUNGLE_PAL.bark, { repeat: [Math.max(1, Math.round(r * 1.6)), Math.max(2, Math.round(total / 5))], rough: 0.92 });
  g.add(mesh(geo('cyl', r * 0.82, r * 1.15, total, 20), bark, { pos: [0, total / 2 - depth, 0], static: true }));
  // bark ridges and a couple of bracket mushrooms give the column some relief
  const rr = new RNG(M.hash('trunk' + it.x + ',' + it.z)); const ridge = jTex('wood', JUNGLE_PAL.barkDark, { repeat: [1, 8], rough: 0.95 });
  for (let i = 0; i < 3; i++) { const a = rr.range(0, M.TAU), rh = total * rr.range(0.5, 0.85); g.add(mesh(geo('cyl', r * 0.14, r * 0.22, rh, 7), ridge, { pos: [Math.cos(a) * r * 0.92, rh / 2 - depth, Math.sin(a) * r * 0.92], static: true })); }
  const shelf = mat('plastic', 0xd9b36a, { rough: 0.7 });
  for (let i = 0; i < 2; i++) { const a = rr.range(0, M.TAU), y = h - rr.range(2.5, 6); g.add(mesh(geo('cyl', r * 0.35, r * 0.42, 0.14, 12), shelf, { pos: [Math.cos(a) * r * 0.9, y, Math.sin(a) * r * 0.9], static: true })); }
  g.add(mesh(geo('torus', r * 0.9, r * 0.1, 8, 28), mat('plastic', JUNGLE_PAL.moss, { rough: 0.9 }), { pos: [0, h - 1.0, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  if (it.canopy) { const c = buildCanopy(r * 1.6 + 2.2, it.n || 8, 'tc' + it.x + ',' + it.z); c.position.y = h + 0.4; g.add(c); }
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('canopy', (it) => { const g = buildCanopy(it.r || 2.6, it.n || 7, 'cp' + it.x + ',' + it.z, it); g.position.set(it.x, it.y, it.z); return g; });

// ─── branch: a thick horizontal limb (length along local x) with leaf tufts ───
registerScenery('branch', (it) => {
  const g = new THREE.Group(); const len = it.len || 10, r = it.r || 0.4;
  g.add(mesh(geo('cyl', r * 0.8, r * 1.1, len, 12), jBark([1, Math.max(2, Math.round(len / 3))]), { rot: [0, 0, Math.PI / 2], static: true }));
  const rr = new RNG(M.hash('br' + it.x + ',' + it.z));
  for (let i = 0; i < (it.tufts === undefined ? 4 : it.tufts); i++) { const x = rr.range(-len / 2 + 1, len / 2 - 1); g.add(mesh(geo('sphere', rr.range(0.5, 0.9), 14), jLeafMat(i), { pos: [x, r + 0.2, rr.range(-0.4, 0.4)], scale: [1.3, 0.6, 1], static: true })); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ─── hanging vine (scenery): dangles from its origin with a gentle curl and leaves ───
registerScenery('vinehang', (it) => {
  const g = new THREE.Group(); const len = it.len || 4, rr = new RNG(M.hash('vh' + it.x + ',' + it.z)); const rope = mat('plastic', 0x4f7a2e, { rough: 0.85 });
  const segs = 4, sl = len / segs; let x = 0, y = 0, z = 0; const dir = rr.range(0, M.TAU), curl = rr.range(0.08, 0.2);
  for (let i = 0; i < segs; i++) {
    const tilt = curl * (i + 1); const dx = Math.sin(tilt) * Math.cos(dir) * sl, dz = Math.sin(tilt) * Math.sin(dir) * sl, dy = -Math.cos(tilt) * sl;
    const m = mesh(geo('cyl', 0.05 - i * 0.006, 0.06 - i * 0.006, sl, 7), rope, { pos: [x + dx / 2, y + dy / 2, z + dz / 2], static: true, cast: false });
    m.rotation.set(0, -dir, 0); m.rotateOnAxis(new THREE.Vector3(0, 0, 1), -tilt); g.add(m);
    g.add(mesh(geo('sphere', 0.17, 10), jLeafMat(i), { pos: [x + dx, y + dy, z + dz], scale: [1.7, 0.45, 0.9], rot: [0, dir, 0], static: true, cast: false }));
    x += dx; y += dy; z += dz;
  }
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── fern: a rosette of fronds ───
registerScenery('fern', (it) => {
  const g = new THREE.Group(); const s = it.s || 1, n = it.n || 7, rr = new RNG(M.hash('fern' + it.x + ',' + it.z));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * M.TAU + rr.range(-0.2, 0.2), l = s * rr.range(0.7, 1.05), tilt = rr.range(0.35, 0.7);
    const f = new THREE.Group(); f.position.set(0, 0.08, 0); f.rotation.y = -a;
    const frond = mesh(geo('rbox', l, 0.03, 0.24 * s, 0.01, 2), jLeafMat(i), { pos: [l / 2, 0, 0], static: true, cast: false }); frond.rotation.z = tilt; f.add(frond);
    for (let k = 0; k < 3; k++) { const t = 0.35 + k * 0.25; f.add(mesh(geo('rbox', 0.18 * s, 0.02, 0.5 * s, 0.01, 2), jLeafMat(i + 1), { pos: [Math.cos(tilt) * l * t, Math.sin(tilt) * l * t + 0.01, 0], rot: [0, 0, tilt], static: true, cast: false })); }
    g.add(f);
  }
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── tropical flower: a stem, pointed petals and two big leaves ───
registerScenery('tropic', (it) => {
  const g = new THREE.Group(); const col = it.color || 0xff5c8a, h = it.h || 0.9;
  g.add(mesh(geo('cyl', 0.03, 0.045, h, 7), mat('plastic', 0x3f9f3a), { pos: [0, h / 2, 0], static: true, cast: false }));
  const petal = mat('plastic', col, { rough: 0.35, sheen: 0.4 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; const p = mesh(geo('cone', 0.11, 0.38, 6), petal, { pos: [Math.cos(a) * 0.17, h + 0.08, Math.sin(a) * 0.17], static: true, cast: false }); p.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15); g.add(p); }
  g.add(mesh(geo('sphere', 0.09, 10), mat('plastic', 0xffe066, { rough: 0.3 }), { pos: [0, h + 0.1, 0], static: true, cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('sphere', 0.22, 10), jLeafMat(1), { pos: [s * 0.22, h * 0.35, 0.05], scale: [1.6, 0.25, 0.8], rot: [0, s * 0.5, s * 0.3], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── tiki post: stacked carved wooden drums with eyes and a mouth (no letters) ───
registerScenery('tiki', (it) => {
  const g = new THREE.Group(); const h = it.h || 1.8; const wood = jTex('wood', JUNGLE_PAL.wood, { repeat: [1, 2], rough: 0.85 }); const dark = mat('plastic', 0x2a1d12, { rough: 0.7 }); const paint = mat('plastic', it.color || 0xff6b3a, { rough: 0.5 });
  const tiers = 3; const th = h / tiers;
  for (let i = 0; i < tiers; i++) { const r = 0.34 - i * 0.04; g.add(mesh(geo('cyl', r, r + 0.03, th * 0.9, 14), wood, { pos: [0, th * (i + 0.5), 0], static: true })); g.add(mesh(geo('torus', r + 0.01, 0.035, 8, 18), dark, { pos: [0, th * (i + 1) - 0.02, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false })); }
  for (const s of [-1, 1]) { g.add(mesh(geo('sphere', 0.07, 8), dark, { pos: [s * 0.12, th * 2.5, 0.27], static: true, cast: false })); g.add(mesh(geo('rbox', 0.16, 0.05, 0.05, 0.01, 1), paint, { pos: [s * 0.13, th * 2.5 + 0.1, 0.3], rot: [0, 0, s * 0.4], static: true, cast: false })); }
  g.add(mesh(geo('rbox', 0.26, 0.06, 0.06, 0.02, 1), dark, { pos: [0, th * 1.5, 0.3], static: true, cast: false }));
  g.add(mesh(geo('cone', 0.3, 0.3, 12), paint, { pos: [0, h + 0.14, 0], static: true }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ─── lantern: a wooden post with an arm and a warm paper lantern ───
registerScenery('lantern', (it) => {
  const g = new THREE.Group(); const h = it.h || 2.4; const wood = jTex('wood', JUNGLE_PAL.wood, { repeat: [1, 3], rough: 0.85 }); const rope = mat('plastic', JUNGLE_PAL.rope, { rough: 0.8 });
  g.add(mesh(geo('cyl', 0.07, 0.09, h, 10), wood, { pos: [0, h / 2, 0], static: true }));
  g.add(mesh(geo('cyl', 0.05, 0.05, 0.8, 8), wood, { pos: [0.35, h - 0.05, 0], rot: [0, 0, Math.PI / 2], static: true }));
  g.add(mesh(geo('cyl', 0.015, 0.015, 0.3, 6), rope, { pos: [0.7, h - 0.2, 0], static: true, cast: false }));
  const glow = jNeon(it.color || JUNGLE_PAL.glow, 1.6);
  g.add(mesh(geo('capsule', 0.17, 0.22, 10), glow, { pos: [0.7, h - 0.6, 0], static: true, cast: false }));
  for (const dy of [-0.78, -0.42]) g.add(mesh(geo('torus', 0.18, 0.02, 6, 16), rope, { pos: [0.7, h + dy, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', 0.06, 0.1, 0.06, 8), rope, { pos: [0.7, h - 0.34, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ─── log railing / fallen log: used by L.wall(..., {kind:'log'}) so the fence matches its collider ───
registerScenery('log', (it) => {
  const g = new THREE.Group(); const long = Math.max(it.w, it.d), alongX = it.w >= it.d; const h = it.h || 1.0; const bark = jBark([1, Math.max(2, Math.round(long / 2))]);
  const rail = (y, r) => { const m = mesh(geo('cyl', r, r, long, 10), bark, { pos: [0, y, 0], static: true }); m.rotation.z = alongX ? Math.PI / 2 : 0; m.rotation.x = alongX ? 0 : Math.PI / 2; return m; };
  g.add(rail(h - 0.2, 0.2)); g.add(rail(h * 0.45, 0.12));
  const n = Math.max(1, Math.round(long / 2.4));
  for (let i = 0; i <= n; i++) { const t = -long / 2 + (i / n) * long; g.add(mesh(geo('cyl', 0.09, 0.11, h - 0.1, 8), bark, { pos: [alongX ? t : 0, (h - 0.1) / 2, alongX ? 0 : t], static: true })); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ─── stone frog fountain (look for water jets with look:'frog'); the jet rises from its mouth ───
function buildFrogStatue(d = {}) {
  const g = new THREE.Group(); const stone = jTex('rock', JUNGLE_PAL.stone, { repeat: 1, rough: 0.9 }); const dark = mat('plastic', 0x242a24, { rough: 0.6 }); const moss = mat('plastic', JUNGLE_PAL.moss, { rough: 0.9 });
  g.add(mesh(geo('cyl', 0.7, 0.78, 0.16, 24), stone, { pos: [0, 0.08, 0] }));                       // mossy plinth (matches the jet base collider)
  g.add(mesh(geo('torus', 0.62, 0.06, 8, 24), moss, { pos: [0, 0.16, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  g.add(mesh(geo('sphere', 0.46, 28), stone, { pos: [0, 0.52, -0.02], scale: [1.25, 0.8, 1.1] }));   // body
  g.add(mesh(geo('sphere', 0.34, 24), stone, { pos: [0, 0.9, 0.12], scale: [1.2, 0.72, 1] }));       // head
  for (const s of [-1, 1]) {                                                                           // bulging eyes
    g.add(mesh(geo('sphere', 0.14, 16), stone, { pos: [s * 0.27, 1.12, 0.1] }));
    g.add(mesh(geo('sphere', 0.065, 10), dark, { pos: [s * 0.27, 1.2, 0.14], cast: false }));
  }
  g.add(mesh(geo('cyl', 0.17, 0.17, 0.08, 16), dark, { pos: [0, 1.06, 0.22], cast: false }));         // open mouth = the spout
  g.add(mesh(geo('torus', 0.19, 0.045, 8, 20), stone, { pos: [0, 1.08, 0.22], rot: [Math.PI / 2, 0, 0] }));
  const leg = (x, y, z, r, l, rx, rz) => g.add(mesh(geo('capsule', r, l, 10), stone, { pos: [x, y, z], rot: [rx, 0, rz] }));
  leg(-0.42, 0.26, 0.34, 0.1, 0.3, 1.2, 0.5); leg(0.42, 0.26, 0.34, 0.1, 0.3, 1.2, -0.5);          // front legs
  leg(-0.52, 0.36, -0.28, 0.14, 0.34, 0.4, 1.3); leg(0.52, 0.36, -0.28, 0.14, 0.34, 0.4, -1.3);     // folded back legs
  g.add(mesh(geo('sphere', 0.18, 10), moss, { pos: [-0.28, 0.82, -0.3], scale: [1.5, 0.35, 1], cast: false }));
  g.add(mesh(geo('sphere', 0.12, 10), moss, { pos: [0.3, 0.6, 0.4], scale: [1.3, 0.35, 1], cast: false }));
  return g;
}

// ─── stone button (look 'stone'): a mossy ring and a round carved cap the entity pushes down ───
function buildStoneButton(d = {}) {
  const g = new THREE.Group(); const r = d.r || 0.9; const stone = jTex('rock', JUNGLE_PAL.stone, { repeat: 1, rough: 0.9 }); const capM = jTex('rock', 0xa8b3a0, { repeat: 1, rough: 0.8 }); const moss = mat('plastic', JUNGLE_PAL.moss, { rough: 0.9 });
  g.add(mesh(geo('cyl', r + 0.22, r + 0.32, 0.14, 32), stone, { pos: [0, 0.07, 0] }));
  g.add(mesh(geo('torus', r + 0.2, 0.05, 8, 32), moss, { pos: [0, 0.14, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  const cap = new THREE.Group(); cap.position.y = 0.18;
  cap.add(mesh(geo('cyl', r, r, 0.16, 32), capM, { pos: [0, 0, 0] }));
  const groove = mat('plastic', JUNGLE_PAL.stoneDark, { rough: 0.8 });
  for (const rr of [r * 0.3, r * 0.6, r * 0.85]) cap.add(mesh(geo('torus', rr, 0.025, 6, 32), groove, { pos: [0, 0.08, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  cap.add(mesh(geo('sphere', 0.08, 10), mat('plastic', 0x7dff8a, { rough: 0.3, emissive: 0x2fd05a, emissiveIntensity: 0.6 }), { pos: [0, 0.1, 0], cast: false }));
  g.add(cap); g.userData.cap = cap; return g;
}

// ─── drooping leaf pad (sinker look 'leaf'): a big cupped leaf on a stalk; the top sits at the entity's y ───
function buildLeafPad(d = {}) {
  const g = new THREE.Group(); const w = d.w || 3, dd = d.d || 2.4; const lm = mat('plastic', d.color || 0x5fb849, { rough: 0.55, sheen: 0.6 }); const lm2 = mat('plastic', 0x4a9c3a, { rough: 0.6 }); const rib = mat('plastic', 0xcde86a, { rough: 0.5 });
  g.add(mesh(geo('sphere', 1, 28), lm, { pos: [0, -0.1, 0], scale: [w / 2, 0.11, dd / 2] }));                           // blade
  for (const s of [-1, 1]) g.add(mesh(geo('sphere', 1, 20), lm2, { pos: [s * w * 0.43, 0.02, 0], scale: [w * 0.14, 0.05, dd * 0.42], rot: [0, 0, s * 0.45], cast: false })); // curled edges
  g.add(mesh(geo('rbox', 0.08, 0.05, dd * 0.92, 0.02, 1), rib, { pos: [0, 0.005, 0], cast: false }));                   // centre rib
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(mesh(geo('rbox', w * 0.36, 0.03, 0.05, 0.01, 1), rib, { pos: [s * w * 0.2, 0.0, -dd * 0.3 + i * dd * 0.2], rot: [0, s * 0.6, 0], cast: false }));
  g.add(mesh(geo('cone', 0.25, 0.6, 8), lm, { pos: [0, -0.1, -dd / 2 - 0.2], rot: [-Math.PI / 2, 0, 0], cast: false }));   // tip
  g.add(mesh(geo('cyl', 0.07, 0.1, 2.6, 8), mat('plastic', 0x4f7a2e, { rough: 0.85 }), { pos: [0, 0.7, dd / 2 + 1.0], rot: [-1.0, 0, 0] })); // stalk back to the branch
  return g;
}

// ─── jungle vine look (EVine look 'jungle'): origin at the anchor, hangs down `len` ───
function buildJungleVine(d = {}) {
  const g = new THREE.Group(); const len = d.len || 5; const rope = jTex('wood', 0x5a7a2e, { repeat: [1, 4], rough: 0.9 }); const knot = mat('plastic', JUNGLE_PAL.barkDark, { rough: 0.8 });
  g.add(mesh(geo('cyl', 0.07, 0.1, len, 10), rope, { pos: [0, -len / 2, 0] }));
  g.add(mesh(geo('cyl', 0.04, 0.04, len * 0.9, 7), mat('plastic', 0x4f7a2e, { rough: 0.85 }), { pos: [0.08, -len * 0.45, 0.04], rot: [0.03, 0, 0.02], cast: false })); // a second strand twists around
  const rr = new RNG(M.hash('jv' + (d.x || 0) + ',' + (d.z || 0)));
  for (let i = 0; i < 7; i++) { const y = -(i + 0.6) * len / 7.5, a = rr.range(0, M.TAU); g.add(mesh(geo('sphere', 0.17, 10), jLeafMat(i), { pos: [Math.cos(a) * 0.18, y, Math.sin(a) * 0.18], scale: [1.7, 0.45, 0.9], rot: [0, -a, 0.3], cast: false })); }
  g.add(mesh(geo('torus', 0.26, 0.06, 10, 24), knot, { pos: [0, -len + 0.2, 0] }));                   // the loop Leo holds
  g.add(mesh(geo('sphere', 0.13, 12), knot, { pos: [0, -len, 0] }));
  return g;
}

// ─── liana zipline cable (slide look 'zip' with look:'vine'): the cable, leaf tufts, posts and the handle ───
function buildVineCable(d = {}, curve) {
  const g = new THREE.Group(); const pts = d.pts; const a = pts[0], b = pts[pts.length - 1];
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.07, 8, false), jTex('wood', 0x5a7a2e, { repeat: [1, 14], rough: 0.9 })); cable.castShadow = true; g.add(cable);
  for (let i = 1; i < 12; i++) { const p = curve.getPointAt(i / 12); g.add(mesh(geo('sphere', 0.16, 10), jLeafMat(i), { pos: [p.x, p.y - 0.05, p.z], scale: [1.6, 0.45, 0.9], rot: [0, i * 1.3, 0.2], cast: false })); }
  const post = jTex('wood', JUNGLE_PAL.wood, { repeat: [1, 3], rough: 0.85 });
  for (const p of [a, b]) { g.add(mesh(geo('cyl', 0.14, 0.18, 2.2, 12), post, { pos: [p[0], p[1] - 0.9, p[2]] })); g.add(mesh(geo('cyl', 0.07, 0.07, 1.0, 8), post, { pos: [p[0], p[1] + 0.05, p[2]], rot: [0, 0, Math.PI / 2] })); g.add(mesh(geo('torus', 0.12, 0.03, 6, 14), mat('plastic', JUNGLE_PAL.rope), { pos: [p[0], p[1], p[2]], rot: [Math.PI / 2, 0, 0], cast: false })); }
  const handle = new THREE.Group(); handle.position.set(a[0], a[1] - 0.3, a[2]);
  handle.add(mesh(geo('cyl', 0.03, 0.03, 0.5, 6), mat('plastic', JUNGLE_PAL.rope), { pos: [0, 0.2, 0], cast: false }));
  handle.add(mesh(geo('torus', 0.26, 0.05, 10, 24), mat('plastic', JUNGLE_PAL.barkDark, { rough: 0.7 }), { pos: [0, -0.1, 0] }));
  g.add(handle); g.userData.handle = handle; return g;
}

// ─── jungle rope bridge (bridge look 'rope' with look:'jungle'): planks with sagging hand ropes and stays ───
// Each segment is a group (plank + its rope pieces) listed in userData.segs so the bridge pops in plank by plank.
function buildRopeBridge(d = {}, segs = 6, segLen = 1.5, w = 2.4) {
  const g = new THREE.Group(); const from = V3(...d.from), to = V3(...d.to); const dir = to.clone().sub(from); const len = dir.length(); const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
  const plank = jTex('planks', JUNGLE_PAL.plank, { repeat: 1, rough: 0.8 }); const rope = mat('plastic', JUNGLE_PAL.rope, { rough: 0.85 }); const list = [];
  const railY = (t) => 1.0 - Math.sin(t * Math.PI) * 0.3; // hand ropes sag toward the middle
  for (let i = 0; i < segs; i++) {
    const s = new THREE.Group(); const t0 = i / segs, t1 = (i + 1) / segs, tm = (i + 0.5) / segs;
    const along = (t) => [0, t * len * Math.sin(pitch), t * len * Math.cos(pitch)];
    const pm = along(tm); s.position.set(pm[0], pm[1], pm[2]);
    s.add(mesh(geo('rbox', w, 0.12, segLen * 0.82, 0.03, 2), plank, { rot: [-pitch, 0, 0] }));
    for (const sx of [-1, 1]) {
      s.add(mesh(geo('cyl', 0.035, 0.035, segLen * 1.02, 6), rope, { pos: [sx * (w / 2 + 0.05), -0.02, 0], rot: [Math.PI / 2 - pitch, 0, 0], cast: false }));   // bottom rope
      const y0 = railY(t0), y1 = railY(t1); const dy = y1 - y0; const hl = Math.hypot(segLen, dy);
      s.add(mesh(geo('cyl', 0.03, 0.03, hl, 6), rope, { pos: [sx * (w / 2 + 0.05), (y0 + y1) / 2, 0], rot: [Math.PI / 2 - Math.atan2(dy, segLen), 0, 0], cast: false }));  // hand rope
      s.add(mesh(geo('cyl', 0.02, 0.02, railY(tm), 5), rope, { pos: [sx * (w / 2 + 0.05), railY(tm) / 2, 0], cast: false }));   // stay
    }
    g.add(s); list.push(s);
  }
  g.userData.segs = list; return g;
}

// ─── firefly swarm: small warm bulbs the entity moves around; one unique material per bulb ───
function buildFireflies(n = 12) {
  const group = new THREE.Group(); const bulbs = [];
  for (let i = 0; i < n; i++) { const b = mesh(geo('sphere', 0.07, 8), jNeon(JUNGLE_PAL.fly, 2.2, { unique: true }), { cast: false, receive: false }); b.frustumCulled = false; group.add(b); bulbs.push(b); }
  return { group, bulbs };
}
