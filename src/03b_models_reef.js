// ───────────────────────────────────────────────────────────────────────────
// 03b_models_reef.js — World 2 · Bubble Reef props: corals, clams, kelp fields,
// anemones, starfish, shells, sand mounds, coral arches, cave glow-shrooms,
// a fish body for schools and static palms for the distant islets.
// Everything is built from primitives via mat()/geo()/mesh(); static props are
// marked `static:true` so the scenery builder merges them by material.
// ───────────────────────────────────────────────────────────────────────────
const REEF_COLORS = {
  coral: [0xff7eb3, 0xffa060, 0xb98cff, 0xffe066, 0x5ce0c8, 0xff6b6b, 0xff9ad5],
  kelp: [0x3f9a4a, 0x5ab35a, 0x7fc24a, 0x2e8a5a, 0x6aa84f],
  anemone: [0xc77dff, 0xff7eb3, 0x5ce0c8, 0xffb86b],
};
const REEF_Y_AXIS = new THREE.Vector3(0, 1, 0);
// per-prop seeded randomness so the same level always looks the same
function reefRng(it, salt = '') { return new RNG(M.hash('reef' + salt + (+it.x || 0).toFixed(1) + ',' + (+it.z || 0).toFixed(1))); }
// point a Y-aligned primitive along a direction (used for tentacles, branches, arms)
function reefAim(m, dx, dy, dz) { m.quaternion.setFromUnitVectors(REEF_Y_AXIS, new THREE.Vector3(dx, dy, dz).normalize()); return m; }
// glossy "plastic coral" with a sheen (hero-ish look without transmission)
function coralMat(color) { return mat('plastic', color, { rough: 0.3, clearcoat: 1, sheen: 0.6 }); }
function reefRockMat(color = 0x5c6878) { return mat('textured', color, { kind: 'rock', repeat: 1, rough: 0.9 }); }
function reefSandMat(color = 0xf0dfae) { return mat('textured', color, { kind: 'sand', repeat: 1, rough: 0.92 }); }

// ─── corals: brain, fan, branch, tube and table shapes ─────────────────────
registerScenery('coral', (it) => {
  const g = new THREE.Group(); const r = reefRng(it, 'c'); const s = it.scale || 1;
  const m = coralMat(it.color || r.pick(REEF_COLORS.coral)); const m2 = coralMat(r.pick(REEF_COLORS.coral));
  const shape = it.shape || r.pick(['brain', 'fan', 'branch', 'tube', 'table', 'brain', 'branch']);
  if (shape === 'brain') {
    g.add(mesh(geo('sphere', 0.7 * s, 24), m, { pos: [0, 0.45 * s, 0], scale: [1, 0.72, 1], static: true }));
    for (let i = 0; i < 3; i++) g.add(mesh(geo('sphere', 0.28 * s, 14), i ? m : m2, { pos: [r.range(-0.55, 0.55) * s, 0.28 * s, r.range(-0.55, 0.55) * s], static: true }));
  } else if (shape === 'fan') {
    g.add(mesh(geo('cyl', 0.07 * s, 0.12 * s, 0.5 * s, 8), m, { pos: [0, 0.25 * s, 0], static: true }));
    g.add(mesh(geo('sphere', 0.85 * s, 24), m, { pos: [0, 1.05 * s, 0], scale: [1, 0.95, 0.07], static: true }));
    g.add(mesh(geo('sphere', 0.5 * s, 18), m2, { pos: [0.35 * s, 0.75 * s, 0.1 * s], scale: [1, 0.9, 0.07], rot: [0, 0.3, 0.4], static: true }));
  } else if (shape === 'branch') {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * M.TAU + r.range(0, 0.6), tilt = r.range(0.35, 0.75), h = r.range(0.8, 1.5) * s;
      const dx = Math.cos(a) * Math.sin(tilt), dy = Math.cos(tilt), dz = Math.sin(a) * Math.sin(tilt);
      g.add(reefAim(mesh(geo('capsule', 0.075 * s, h, 8), m, { pos: [dx * h * 0.5, dy * h * 0.5 + 0.1, dz * h * 0.5], static: true }), dx, dy, dz));
      g.add(mesh(geo('sphere', 0.12 * s, 10), m2, { pos: [dx * h, dy * h + 0.1, dz * h], static: true, cast: false }));
    }
  } else if (shape === 'tube') {
    const n = 4;
    for (let i = 0; i < n; i++) { const h = r.range(0.6, 1.6) * s, a = (i / n) * M.TAU; const x = Math.cos(a) * 0.3 * s, z = Math.sin(a) * 0.3 * s; g.add(mesh(geo('cyl', 0.16 * s, 0.22 * s, h, 12), m, { pos: [x, h / 2, z], static: true })); g.add(mesh(geo('torus', 0.16 * s, 0.05 * s, 8, 16), m2, { pos: [x, h, z], rot: [Math.PI / 2, 0, 0], static: true, cast: false })); }
  } else { // table coral: a flat plate on a stalk
    g.add(mesh(geo('cyl', 0.18 * s, 0.28 * s, 0.9 * s, 10), m2, { pos: [0, 0.45 * s, 0], static: true }));
    g.add(mesh(geo('cyl', 1.1 * s, 0.8 * s, 0.22 * s, 20), m, { pos: [0, 1.0 * s, 0], static: true }));
  }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || r.range(0, M.TAU); return g;
});

// ─── anemones: a stubby base with a crown of soft tentacles ─────────────────
registerScenery('anemone', (it) => {
  const g = new THREE.Group(); const r = reefRng(it, 'a'); const s = it.scale || 1; const col = it.color || r.pick(REEF_COLORS.anemone);
  const base = mat('plastic', col, { rough: 0.5, sheen: 0.4 }); const tip = mat('neon', col, { intensity: 0.9 });
  g.add(mesh(geo('cyl', 0.28 * s, 0.34 * s, 0.3 * s, 14), base, { pos: [0, 0.15 * s, 0], static: true }));
  const n = 12;
  for (let i = 0; i < n; i++) { const a = (i / n) * M.TAU + r.range(0, 0.3), tilt = r.range(0.25, 0.6), len = r.range(0.35, 0.55) * s; const dx = Math.cos(a) * Math.sin(tilt), dz = Math.sin(a) * Math.sin(tilt), dy = Math.cos(tilt); const bx = Math.cos(a) * 0.12 * s, bz = Math.sin(a) * 0.12 * s; g.add(reefAim(mesh(geo('capsule', 0.045 * s, len, 6), base, { pos: [bx + dx * len * 0.5, 0.3 * s + dy * len * 0.5, bz + dz * len * 0.5], static: true, cast: false }), dx, dy, dz)); g.add(mesh(geo('sphere', 0.06 * s, 8), tip, { pos: [bx + dx * len, 0.3 * s + dy * len, bz + dz * len], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── starfish, shells, sand mounds, sea grass ──────────────────────────────
registerScenery('starfish', (it) => {
  const g = new THREE.Group(); const r = reefRng(it, 's'); const s = it.scale || 1; const m = mat('plastic', it.color || r.pick([0xff8a5c, 0xff5c8a, 0xffc93a, 0xc77dff]), { rough: 0.55, sheen: 0.3 });
  g.add(mesh(geo('sphere', 0.16 * s, 12), m, { pos: [0, 0.07 * s, 0], scale: [1, 0.45, 1], static: true, cast: false }));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * M.TAU; g.add(reefAim(mesh(geo('capsule', 0.07 * s, 0.32 * s, 6), m, { pos: [Math.cos(a) * 0.24 * s, 0.06 * s, Math.sin(a) * 0.24 * s], static: true, cast: false }), Math.cos(a), 0.12, Math.sin(a))); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('shell', (it) => {
  const g = new THREE.Group(); const r = reefRng(it, 'h'); const s = it.scale || 1; const m = mat('ceramic', it.color || r.pick([0xfff1e6, 0xffd9c2, 0xffc2d6, 0xf0e8ff]), { rough: 0.25 });
  g.add(mesh(geo('cone', 0.22 * s, 0.5 * s, 10), m, { pos: [0, 0.14 * s, 0], rot: [Math.PI / 2 + 0.35, 0, 0], scale: [1, 1, 0.6], static: true, cast: false }));
  g.add(mesh(geo('sphere', 0.1 * s, 8), m, { pos: [0, 0.12 * s, 0.22 * s], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || r.range(0, M.TAU); return g;
});
registerScenery('mound', (it) => mesh(geo('sphere', it.r || 1.2, 18), reefSandMat(it.color), { pos: [it.x, it.y - (it.r || 1.2) * 0.75, it.z], scale: [1.3, 0.5, 1], rot: [0, it.yaw || 0, 0], static: true, cast: false }));

// ─── coral arch: a half torus of rock with a coral crown ───────────────────
registerScenery('arch', (it) => {
  const g = new THREE.Group(); const R = it.r || 3, tube = it.tube || 0.6;
  const arch = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 10, 28, Math.PI), reefRockMat(it.color || 0x6a6f82)); arch.castShadow = true; arch.receiveShadow = true; arch.userData.static = true; g.add(arch);
  const m = coralMat(it.coral || 0xff7eb3); for (let i = 0; i < 4; i++) { const a = 0.4 + i * 0.75; g.add(mesh(geo('sphere', 0.3, 12), m, { pos: [Math.cos(a) * (R + tube * 0.6), Math.sin(a) * (R + tube * 0.6), 0], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ─── cave glow-shrooms: the only light inside the secret cave ──────────────
registerScenery('glowshroom', (it) => {
  const g = new THREE.Group(); const r = reefRng(it, 'g'); const col = it.color || r.pick([0x7fe8ff, 0xff9ad5, 0xa0ff8a]);
  const stem = mat('plastic', 0xe8f4ff, { rough: 0.5 }); const cap = mat('neon', col, { intensity: 1.8 });
  const n = it.n || 3;
  for (let i = 0; i < n; i++) { const h = r.range(0.3, 0.7), x = r.range(-0.5, 0.5), z = r.range(-0.5, 0.5); g.add(mesh(geo('cyl', 0.05, 0.07, h, 8), stem, { pos: [x, h / 2, z], static: true, cast: false })); g.add(mesh(geo('sphere', 0.16 + r.range(0, 0.1), 12), cap, { pos: [x, h, z], scale: [1, 0.6, 1], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── palms for the distant islets (static copy of the tree model) ──────────
registerScenery('palm', (it) => { const g = buildTree('palm', { trunk: it.trunk || 3.2, x: it.x, z: it.z }); g.traverse(o => { if (o.isMesh) o.userData.static = true; }); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g; });

// ─── kelp: one instanced mesh per field, each strand sways in the shader ───
// A strand is two crossed wavy ribbons; uv.y runs 0 at the root .. 1 at the tip so the
// renderer's sway shader can bend it (and push it away from Leo). Unit height, scaled per instance.
function kelpStrandGeometry(segs = 10, w = 0.55) {
  const ribbon = (yaw) => {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs; const half = (0.1 + 0.4 * Math.abs(Math.sin(t * Math.PI * 2.5))) * w * (1 - t * 0.55) + 0.02; const bend = Math.sin(t * 2.4) * 0.08;
      for (const sgn of [-1, 1]) { const lx = sgn * half, lz = bend; pos.push(lx * Math.cos(yaw) - lz * Math.sin(yaw), t, lx * Math.sin(yaw) + lz * Math.cos(yaw)); uv.push(sgn > 0 ? 1 : 0, t); }
    }
    for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const a = ribbon(0), b = ribbon(Math.PI / 2);
  try { const merged = BufferGeometryUtils.mergeGeometries([a, b], false); if (merged) return merged; } catch (e) { /* fall back to a single ribbon */ }
  return a;
}
let _kelpGeo = null;
registerScenery('kelpfield', (it) => {
  const strands = it.strands || []; if (!strands.length) return null;
  if (!_kelpGeo) _kelpGeo = kelpStrandGeometry();
  const m = mat('plastic', 0x4aa85a, { rough: 0.55, sheen: 0.5, unique: true }); m.side = THREE.DoubleSide;
  try { const G = (typeof Mat !== 'undefined' && Mat.gfx) || null; if (G && G.addSway) G.addSway(m, { t: 'uv.y', amp: it.amp || 0.9, freq: it.freq || 0.45, push: 1.4 }); } catch (e) { /* kelp stays still on renderers without the sway hook */ }
  const inst = new THREE.InstancedMesh(_kelpGeo, m, strands.length); inst.castShadow = false; inst.receiveShadow = true; inst.frustumCulled = false; inst.name = 'kelp';
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
  strands.forEach((s, k) => { p.set(s[0], s[1], s[2]); q.setFromAxisAngle(REEF_Y_AXIS, s[4] || 0); sc.set(1, s[3] || 4, 1); mt.compose(p, q, sc); inst.setMatrixAt(k, mt); inst.setColorAt(k, c.setHex(s[5] || 0x4aa85a)); });
  inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return inst;
});

// ─── clam: two ridged shells on a hinge, a pearl (or a friend) inside ──────
function buildClam(d = {}) {
  const r = d.r || 1.0; const col = d.color || 0xffb3c7;
  const shell = mat('ceramic', col, { rough: 0.22 }); const inner = mat('plastic', 0xfff3ea, { rough: 0.3, sheen: 0.8 }); const ridge = mat('plastic', 0xff8fb0, { rough: 0.35 });
  const group = new THREE.Group();
  const half = (top) => new THREE.SphereGeometry(r, 36, 14, 0, M.TAU, top ? 0 : Math.PI / 2, Math.PI / 2);
  const bottom = new THREE.Mesh(half(false), shell); bottom.scale.set(1, 0.4, 1); bottom.position.y = 0.4 * r; bottom.castShadow = bottom.receiveShadow = true; group.add(bottom);
  group.add(mesh(geo('cyl', r * 0.92, r * 0.92, 0.06, 32), inner, { pos: [0, 0.38 * r, 0], cast: false }));
  // the lid pivots at the back edge so the mouth opens toward +Z
  const lid = new THREE.Group(); lid.position.set(0, 0.4 * r, -r * 0.85); group.add(lid);
  const cap = new THREE.Mesh(half(true), shell); cap.scale.set(1, 0.45, 1); cap.position.set(0, 0, r * 0.85); cap.castShadow = cap.receiveShadow = true; lid.add(cap);
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + ((i + 0.5) / 7) * Math.PI; lid.add(mesh(geo('rbox', 0.06 * r, 0.1 * r, r * 0.85, 0.02, 2), ridge, { pos: [Math.cos(a) * r * 0.45, 0.2 * r, r * 0.85 + Math.sin(a) * r * 0.45], rot: [0, -a + Math.PI / 2, 0], cast: false })); }
  const pearl = mesh(geo('sphere', 0.26 * r, 24), mat('ceramic', 0xffffff, { rough: 0.08, emissive: 0xffe6f0, emissiveIntensity: 0.35, unique: true }), { pos: [0, 0.66 * r, 0] }); pearl.visible = !d.friend; group.add(pearl);
  return { group, parts: { lid, pearl } };
}

// ─── a small fish body for the instanced schools (faces +X) ────────────────
function fishGeometry() {
  const body = new THREE.SphereGeometry(0.22, 14, 10); body.scale(1.3, 0.7, 0.42);
  const tail = new THREE.ConeGeometry(0.16, 0.28, 8); tail.rotateZ(-Math.PI / 2); tail.scale(1, 1, 0.25); tail.translate(-0.4, 0, 0);
  const fin = new THREE.ConeGeometry(0.1, 0.2, 6); fin.scale(0.25, 1, 1); fin.translate(0, 0.2, 0);
  try { const merged = BufferGeometryUtils.mergeGeometries([body, tail, fin], false); if (merged) return merged; } catch (e) { /* body only */ }
  return body;
}
function buildFishSchool(n, colors) {
  const m = mat('plastic', 0xffffff, { rough: 0.3, clearcoat: 1, unique: true });
  const inst = new THREE.InstancedMesh(fishGeometry(), m, n); inst.castShadow = false; inst.receiveShadow = false; inst.frustumCulled = false; inst.name = 'fish';
  const c = new THREE.Color(); for (let i = 0; i < n; i++) inst.setColorAt(i, c.setHex(colors[i % colors.length]));
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return inst;
}
