// ───────────────────────────────────────────────────────────────────────────
// 03f_models_galaxies.js — Worlds 6–13 · galaxy models and looks
// Planets, asteroids, towers and walls; per-theme decoration props; the star-trail look
// (emissive tube + instanced sparkles); portals, puzzle pieces, camo decks, the serpent and
// tentacle lifts; themed looks for lasers, sinkers, jets, buttons, teleporters, belts and
// updrafts; and the big animated background decor (circling dragons and birds, the waving
// gorilla, swaying tentacles, the coiling serpent…). Primitives only; static props are marked
// static:true so buildScenery merges them by material. Nothing here runs at load time except
// the registrations.
// ───────────────────────────────────────────────────────────────────────────

// ─── small helpers ────────────────────────────────────────────────────────
const gxMat = {
  glow: (color, k = 1.6) => mat('neon', color, { intensity: k }),
  soft: (color) => mat('plastic', color, { rough: 0.45, clearcoat: 0.6 }),
  jelly: (color) => mat('jelly', color, { thickness: 1.0 }),
  rock: (color) => mat('textured', color, { kind: 'rock', repeat: 1, rough: 0.9 }),
  gold: () => mat('metal', 0xffd34d, { rough: 0.25, metalness: 0.9 }),
  crystal: (color) => mat('crystal', color, { unique: false }),
};
function gxStaticize(g) { g.traverse(o => { if (o.isMesh) o.userData.static = true; }); return g; }
function gxPlace(g, it) { g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; if (it.scale) g.scale.setScalar(it.scale); return g; }

// ─── planets, asteroids, towers, walls, pillars ────────────────────────────
// a planet: flat top disc with the theme's deck texture, a glowing rim ring and a round underside
registerScenery('gxplanet', (it, theme) => {
  const { top, side, look } = deckMats(theme, it); const g = new THREE.Group(); const r = it.r, h = it.h || 3;
  g.add(mesh(geo('cyl', r, r * 0.98, 0.5, 64), top || side, { pos: [0, -0.25, 0], static: true }));
  g.add(mesh(geo('cyl', r * 0.99, r * 0.86, Math.max(0.3, h - 0.5), 64), side, { pos: [0, -0.5 - Math.max(0.3, h - 0.5) / 2, 0], static: true }));
  g.add(mesh(geo('sphere', r * 0.9, 48), side, { pos: [0, -h + 0.4, 0], scale: [1, 0.8, 1], static: true, cast: false }));
  if (look.glow) g.add(mesh(geo('torus', r + 0.04, it.moon ? 0.06 : 0.09, 10, 96), gxMat.glow(look.glow, 1.3), { pos: [0, -0.02, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  if (it.moon) { const cm = gxMat.glow(look.glow, 0.8); for (let i = 0; i < 3; i++) g.add(mesh(geo('sphere', 0.35 + i * 0.1, 12), cm, { pos: [Math.cos(i * 2.1) * r * 0.5, -0.1, Math.sin(i * 2.1) * r * 0.5], scale: [1, 0.3, 1], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); return g;
});
// an asteroid: a lumpy rock under a flat top
registerScenery('gxasteroid', (it, theme) => {
  const { top, side, look } = deckMats(theme, it); const g = new THREE.Group(); const r = it.r, h = it.h || 2.4; const rr = new RNG(M.hash('ast' + it.x + ',' + it.z));
  g.add(mesh(geo('cyl', r, r * 0.95, 0.5, 40), top || side, { pos: [0, -0.25, 0], static: true }));
  for (let i = 0; i < 5; i++) { const s = r * rr.range(0.45, 0.8); g.add(mesh(geo('sphere', s, 18), side, { pos: [rr.range(-0.4, 0.4) * r, -0.5 - s * 0.6 - rr.range(0, h * 0.5), rr.range(-0.4, 0.4) * r], scale: [1, rr.range(0.6, 1), 1], static: true, cast: false })); }
  if (look.glow) g.add(mesh(geo('torus', r + 0.03, 0.06, 8, 64), gxMat.glow(look.glow, 1.1), { pos: [0, -0.02, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// the spiral tower's central pillar
registerScenery('gxtower', (it, theme) => {
  const { top, side, look } = deckMats(theme, it); const g = new THREE.Group(); const r = it.r, h = it.h || 6;
  g.add(mesh(geo('cyl', r, r * 1.08, h, 48), side, { pos: [0, -h / 2, 0], static: true }));
  g.add(mesh(geo('cyl', r + 0.05, r, 0.3, 48), top || side, { pos: [0, -0.15, 0], static: true }));
  const band = gxMat.glow(look.glow || 0xffffff, 1.2); for (let k = 1; k < 4; k++) g.add(mesh(geo('torus', r * 1.02 + 0.02, 0.06, 8, 64), band, { pos: [0, -h * k / 4, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// low walls (arena, laser corridor, floaty hall); glass walls are translucent
registerScenery('gxwall', (it) => {
  const m = it.glass ? mat('glass', 0xbfe8ff, { unique: false }) : mat('textured', it.color || 0x8a8798, { kind: 'rock', repeat: 1 });
  const g = new THREE.Group(); g.add(mesh(geo('rbox', it.w, it.h, it.d, 0.06, 3), m, { pos: [0, it.h / 2, 0], static: true, cast: !it.glass }));
  if (it.glow) g.add(mesh(geo('rbox', it.w + 0.04, 0.06, it.d + 0.04, 0.02, 2), gxMat.glow(it.glow, 1.2), { pos: [0, it.h + 0.02, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('gxpillar', (it) => { const g = new THREE.Group(); const h = it.h || 4; g.add(mesh(geo('cyl', 0.18, 0.22, h, 16), mat('metal', 0xc8d4e8, { rough: 0.3, metalness: 0.7 }), { pos: [0, h / 2, 0], static: true })); g.add(mesh(geo('sphere', 0.26, 14), gxMat.glow(it.color || 0xffffff, 1.5), { pos: [0, h + 0.2, 0], static: true, cast: false })); g.position.set(it.x, it.y, it.z); return g; });
// the vine anchor: a pole with a horizontal arm and a glowing tip
registerScenery('gxarm', (it) => { const g = new THREE.Group(); const h = it.h || 6; const m = mat('textured', 0x8b5a2b, { kind: 'wood', repeat: 1 }); g.add(mesh(geo('cyl', 0.16, 0.22, h, 12), m, { pos: [2.2, h / 2, 0], static: true })); g.add(mesh(geo('cyl', 0.1, 0.1, 2.4, 10), m, { pos: [1.1, h, 0], rot: [0, 0, Math.PI / 2], static: true })); g.add(mesh(geo('sphere', 0.22, 12), gxMat.glow(it.color || 0xffd34d, 1.4), { pos: [0, h, 0], static: true, cast: false })); g.position.set(it.x, it.y, it.z); g.rotation.y = (it.yaw || 0) + Math.PI / 2; return g; });
registerScenery('gxfloater', (it) => { const g = mesh(new THREE.OctahedronGeometry(0.4), gxMat.glow(it.color || 0xbfe8ff, 1.4), { pos: [it.x, it.y, it.z], rot: [0.4, it.x, 0.3], static: true, cast: false }); return g; });
registerScenery('gxrock', (it) => { const r = it.r || 1; const rr = new RNG(M.hash('r' + it.x + it.z)); return mesh(geo('sphere', r, 16), gxMat.rock(it.color || 0x6f6a7a), { pos: [it.x, it.y, it.z], scale: [1, rr.range(0.6, 1), rr.range(0.7, 1.2)], rot: [rr.range(0, 3), rr.range(0, 3), 0], static: true, cast: false }); });
// a far planet (no shadows), with an optional ring; purely a backdrop
registerScenery('gxfarplanet', (it) => {
  const g = new THREE.Group(); const r = it.r || 10; const kind = { squishy: 'dots', dragon: 'rock', gorilla: 'leaves', tentacle: 'coral', serpent: 'scales', camo: 'noise', feather: 'clouds', lost: 'crystal' }[it.theme] || 'marble';
  g.add(mesh(geo('sphere', r, 40), mat('textured', it.color || 0x7a9ad8, { kind, repeat: 2, rough: 0.85 }), { static: true, cast: false, receive: false }));
  if (it.ring) { const ring = mesh(geo('torus', r * 1.7, r * 0.2, 6, 80), mat('plastic', 0xffffff, { rough: 0.8, transparent: true, opacity: 0.7 }), { static: true, cast: false, receive: false }); ring.scale.set(1, 1, 0.1); ring.rotation.x = Math.PI / 2 + 0.4; ring.rotation.z = 0.3; g.add(ring); }
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── themed decoration props (one small builder each; all static) ──────────
const GX_PROP_BUILDERS = {
  gxblob: (it) => grp(mesh(geo('sphere', 0.9, 28), gxMat.jelly(it.color || 0xff8fc8), { pos: [0, 0.75, 0], scale: [1, 0.8, 1] }), mesh(geo('sphere', 0.5, 20), gxMat.jelly(0xffd1ec), { pos: [0.7, 0.4, 0.3] })),
  gxmarshmallow: (it) => grp(mesh(geo('cyl', 0.7, 0.7, 1.1, 32), gxMat.soft(0xfff6f0), { pos: [0, 0.55, 0] }), mesh(geo('cyl', 0.5, 0.5, 0.8, 32), gxMat.soft(0xffd1ec), { pos: [0.9, 0.4, 0.4] })),
  gxgumdrop: (it) => grp(mesh(geo('sphere', 0.35, 18), gxMat.jelly(it.color || 0xff6fb0), { pos: [0, 0.3, 0], scale: [1, 0.85, 1] }), mesh(geo('sphere', 0.25, 14), gxMat.jelly(0x9d7dff), { pos: [0.5, 0.22, 0.2], scale: [1, 0.85, 1] })),
  gxbubble: (it) => grp(mesh(geo('sphere', 0.45, 20), mat('bubble', 0xffffff, { unique: false }), { pos: [0, 1.6, 0], cast: false }), mesh(geo('sphere', 0.25, 14), mat('bubble', 0xffffff, { unique: false }), { pos: [0.6, 0.9, 0.3], cast: false })),
  gxdragonhead: (it) => { const g = new THREE.Group(); const st = gxMat.rock(0x4a3a44); g.add(mesh(geo('rbox', 1.0, 1.2, 1.0, 0.15, 3), st, { pos: [0, 0.6, 0] })); g.add(mesh(geo('sphere', 0.75, 22), st, { pos: [0, 1.6, 0.1], scale: [1, 0.85, 1.25] })); for (const s of [-1, 1]) { g.add(mesh(geo('cone', 0.14, 0.7, 8), st, { pos: [s * 0.5, 2.2, -0.2], rot: [-0.4, 0, s * 0.5] })); g.add(mesh(geo('sphere', 0.1, 10), gxMat.glow(0xffa040, 2.2), { pos: [s * 0.3, 1.75, 0.8], cast: false })); } return g; },
  gxlavarock: (it) => grp(mesh(geo('sphere', 0.8, 18), gxMat.rock(0x3a2e38), { pos: [0, 0.4, 0], scale: [1.3, 0.7, 1] }), mesh(geo('torus', 0.5, 0.05, 8, 24), gxMat.glow(0xff6a1a, 1.6), { pos: [0, 0.55, 0], rot: [Math.PI / 2, 0, 0], cast: false })),
  gxember: (it) => grp(mesh(geo('sphere', 0.22, 12), gxMat.glow(0xffb347, 2.0), { pos: [0, 0.6, 0], cast: false }), mesh(geo('cyl', 0.08, 0.14, 0.5, 8), gxMat.rock(0x2a2026), { pos: [0, 0.25, 0] })),
  gxbanana: (it) => { const g = buildTree('palm', { trunk: 3.2, x: it.x, z: it.z }); const bm = mat('plastic', 0xffe066, { rough: 0.4 }); for (let i = 0; i < 5; i++) g.add(mesh(geo('capsule', 0.09, 0.5), bm, { pos: [0.5 + Math.cos(i) * 0.3, 2.6 - i * 0.12, Math.sin(i) * 0.3], rot: [0.5, i, 0.4] })); return g; },
  gxbongo: (it) => grp(mesh(geo('cyl', 0.55, 0.45, 0.9, 24), mat('textured', 0xb98a52, { kind: 'wood' }), { pos: [0, 0.45, 0] }), mesh(geo('cyl', 0.5, 0.5, 0.06, 24), gxMat.soft(0xffe6c0), { pos: [0, 0.92, 0] }), mesh(geo('cyl', 0.45, 0.38, 0.7, 24), mat('textured', 0xb98a52, { kind: 'wood' }), { pos: [1.0, 0.35, 0.2] }), mesh(geo('cyl', 0.42, 0.42, 0.06, 24), gxMat.soft(0xffe6c0), { pos: [1.0, 0.72, 0.2] })),
  gxfern2: (it) => { const g = new THREE.Group(); const m = mat('plastic', 0x3fae4a, { rough: 0.6 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; g.add(mesh(geo('rbox', 0.2, 0.05, 1.3, 0.03, 2), m, { pos: [Math.cos(a) * 0.5, 0.4, Math.sin(a) * 0.5], rot: [0.5, -a + Math.PI / 2, 0], cast: false })); } return g; },
  gxcoconut: (it) => grp(mesh(geo('sphere', 0.28, 14), mat('plastic', 0x6b4a2b, { rough: 0.8 }), { pos: [0, 0.28, 0] }), mesh(geo('sphere', 0.24, 14), mat('plastic', 0x6b4a2b, { rough: 0.8 }), { pos: [0.5, 0.24, 0.2] })),
  gxtentacle: (it) => { const g = new THREE.Group(); const m = gxMat.soft(0x9d5cff); for (let i = 0; i < 7; i++) { const r = 0.5 - i * 0.055; g.add(mesh(geo('sphere', r, 16), m, { pos: [Math.sin(i * 0.5) * 0.6, 0.3 + i * 0.75, 0] })); } for (let i = 0; i < 4; i++) g.add(mesh(geo('torus', 0.1, 0.04, 6, 12), gxMat.soft(0xffb0e0), { pos: [Math.sin(i * 0.9) * 0.6 + 0.4, 0.8 + i * 1.1, 0], rot: [0, Math.PI / 2, 0], cast: false })); return g; },
  gxshell2: (it) => grp(mesh(geo('sphere', 0.7, 24), gxMat.soft(0xffd1ec), { pos: [0, 0.4, 0], scale: [1, 0.6, 1.1] }), mesh(geo('torus', 0.5, 0.08, 8, 28), gxMat.soft(0xff9ad5), { pos: [0, 0.4, 0], rot: [Math.PI / 2, 0, 0], cast: false })),
  gxcoral2: (it) => { const g = new THREE.Group(); const m = gxMat.soft(it.color || 0xff8fa0); for (let i = 0; i < 5; i++) g.add(mesh(geo('cyl', 0.06, 0.1, 0.8 + (i % 3) * 0.3, 8), m, { pos: [Math.cos(i * 1.3) * 0.3, 0.4 + (i % 3) * 0.15, Math.sin(i * 1.3) * 0.3], rot: [Math.cos(i) * 0.3, 0, Math.sin(i) * 0.3] })); return g; },
  gxpearl: (it) => grp(mesh(geo('sphere', 0.3, 20), mat('ceramic', 0xfff6f0, { rough: 0.1 }), { pos: [0, 0.3, 0] })),
  gxlantern: (it) => grp(mesh(geo('cyl', 0.05, 0.05, 2.4, 8), gxMat.gold(), { pos: [0, 1.2, 0] }), mesh(geo('cyl', 0.35, 0.3, 0.6, 12), gxMat.gold(), { pos: [0, 2.4, 0] }), mesh(geo('sphere', 0.26, 14), gxMat.glow(0xffd34d, 2.0), { pos: [0, 2.4, 0], cast: false })),
  gxfang: (it) => grp(mesh(geo('cone', 0.4, 1.8, 10), mat('ceramic', 0xfff6e0, { rough: 0.3 }), { pos: [0, 0.9, 0], rot: [0.15, 0, 0.1] })),
  gxscalerock: (it) => grp(mesh(geo('sphere', 0.6, 16), mat('textured', 0x2f9f6a, { kind: 'scales', repeat: 2 }), { pos: [0, 0.35, 0], scale: [1.2, 0.6, 1] })),
  gxcamobush: (it) => { const g = new THREE.Group(); const cols = [0x5f8f3a, 0x3f5f2a, 0x8fa050, 0x6a7a3a]; const rr = new RNG(M.hash('cb' + it.x)); for (let i = 0; i < 5; i++) { const s = rr.range(0.35, 0.6); g.add(mesh(geo('sphere', s, 16), mat('plastic', cols[i % 4], { rough: 0.7 }), { pos: [rr.range(-0.5, 0.5), s * 0.8, rr.range(-0.5, 0.5)] })); } return g; },
  gxtwig: (it) => grp(mesh(geo('cyl', 0.05, 0.1, 1.6, 8), mat('textured', 0x6a4a2a, { kind: 'wood' }), { pos: [0, 0.8, 0], rot: [0.3, 0, 0.5] }), mesh(geo('cyl', 0.03, 0.06, 0.9, 6), mat('textured', 0x6a4a2a, { kind: 'wood' }), { pos: [0.3, 1.3, 0.1], rot: [0.2, 0, -0.9] })),
  gxpebble: (it) => grp(mesh(geo('sphere', 0.25, 12), gxMat.rock(0x6f7a6a), { pos: [0, 0.15, 0], scale: [1, 0.6, 1] }), mesh(geo('sphere', 0.18, 12), gxMat.rock(0x8f9a8a), { pos: [0.4, 0.1, 0.2], scale: [1, 0.6, 1] })),
  gxnest: (it) => grp(mesh(geo('torus', 0.7, 0.26, 10, 32), mat('textured', 0xb98a52, { kind: 'wood' }), { pos: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0] }), mesh(geo('sphere', 0.22, 14), mat('ceramic', 0xbfe8ff, { rough: 0.2 }), { pos: [0.1, 0.35, 0.1], scale: [1, 1.25, 1] }), mesh(geo('sphere', 0.2, 14), mat('ceramic', 0xffe6a0, { rough: 0.2 }), { pos: [-0.3, 0.33, -0.1], scale: [1, 1.25, 1] })),
  gxcloudpuff: (it) => { const g = new THREE.Group(); const m = mat('plastic', 0xffffff, { rough: 0.95, sheen: 1 }); for (let i = 0; i < 4; i++) g.add(mesh(geo('sphere', 0.55 - (i % 2) * 0.15, 18), m, { pos: [i * 0.5 - 0.75, 0.4 + (i % 2) * 0.2, (i % 2) * 0.3], cast: false })); return g; },
  gxfeather: (it) => grp(mesh(geo('rbox', 0.25, 0.04, 1.2, 0.02, 2), mat('plastic', 0xffffff, { rough: 0.6, sheen: 0.8 }), { pos: [0, 0.6, 0], rot: [0.9, 0.3, 0.2], cast: false })),
  gxcrystal: (it) => { const g = new THREE.Group(); const cm = gxMat.crystal(it.color || 0xc77dff); const rr = new RNG(M.hash('cr' + it.x)); for (let i = 0; i < 5; i++) { const h = rr.range(1.0, 2.4); g.add(mesh(geo('cone', rr.range(0.2, 0.4), h, 6), cm, { pos: [rr.range(-0.5, 0.5), h / 2 - 0.1, rr.range(-0.5, 0.5)], rot: [rr.range(-0.3, 0.3), rr.range(0, 3), rr.range(-0.3, 0.3)] })); } return g; },
  gxshard: (it) => grp(mesh(geo('cone', 0.18, 1.0, 6), gxMat.crystal(it.glow || 0xffd34d), { pos: [0, 0.45, 0], rot: [0.2, 0, -0.25] })),
  gxstar: (it) => grp(mesh(new THREE.OctahedronGeometry(0.3), gxMat.glow(it.glow || 0xfff0a0, 2.0), { pos: [0, 1.2, 0], cast: false })),
};
for (const k of Object.keys(GX_PROP_BUILDERS)) registerScenery(k, (it) => gxPlace(gxStaticize(GX_PROP_BUILDERS[k](it)), it));

// ─── the star trail look (slides with look:'star'): emissive tube + instanced sparkles ─
function buildStarTrail(d, curve) {
  const g = new THREE.Group(); const col = d.color || 0xfff0a0; const len = curve.getLength();
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(16, Math.round(len / 1.2)), 0.2, 8, false), mat('neon', col, { intensity: 1.5, unique: true })); tube.material.transparent = true; tube.material.opacity = 0.5; tube.castShadow = false; tube.receiveShadow = false; g.add(tube);
  const n = Math.min(160, Math.max(12, Math.round(len * 2.5))); const inst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.14), mat('neon', 0xffffff, { intensity: 2.2 }), n); inst.castShadow = false; inst.receiveShadow = false; inst.frustumCulled = false;
  const r = new RNG(M.hash(d.id || 'trail')); const m4 = new THREE.Matrix4(); const base = [];
  for (let i = 0; i < n; i++) { const p = curve.getPointAt((i + 0.5) / n); base.push({ x: p.x + r.range(-0.7, 0.7), y: p.y + r.range(-0.2, 0.9), z: p.z + r.range(-0.7, 0.7), ph: r.range(0, M.TAU), s: r.range(0.5, 1.2) }); m4.makeTranslation(base[i].x, base[i].y, base[i].z); inst.setMatrixAt(i, m4); }
  g.add(inst);
  g.userData.twinkle = (t) => { for (let i = 0; i < n; i++) { const b = base[i]; const s = b.s * (0.55 + 0.45 * Math.sin(t * 4 + b.ph)); m4.makeScale(s, s, s); m4.setPosition(b.x, b.y + Math.sin(t * 1.5 + b.ph) * 0.1, b.z); inst.setMatrixAt(i, m4); } inst.instanceMatrix.needsUpdate = true; };
  const p0 = curve.getPointAt(0); g.add(mesh(new THREE.OctahedronGeometry(0.5), gxMat.glow(col, 2.6), { pos: [p0.x, p0.y + 0.6, p0.z], cast: false }));
  g.add(mesh(geo('torus', 1.2, 0.08, 8, 40), gxMat.glow(col, 1.4), { pos: [p0.x, p0.y + 0.05, p0.z], rot: [Math.PI / 2, 0, 0], cast: false }));
  return g;
}
{ const prev = LOOKS.slide && LOOKS.slide.slide; registerLook('slide', 'slide', (d, curve) => (d.look === 'star' ? buildStarTrail(d, curve) : (prev ? prev(d, curve) : null))); }

// ─── puzzle piece, portal, camo deck ──────────────────────────────────────
function buildPuzzlePiece(d = {}) {
  const col = d.color || 0xa0e0ff; const g = new THREE.Group(); const pm = mat('plastic', col, { rough: 0.25, clearcoat: 1, emissive: col, emissiveIntensity: 0.55 });
  g.add(mesh(geo('rbox', 1.0, 1.0, 0.16, 0.06, 3), pm, { pos: [0, 0.9, 0] }));
  g.add(mesh(geo('sphere', 0.2, 16), pm, { pos: [0.62, 0.9, 0] })); g.add(mesh(geo('sphere', 0.2, 16), pm, { pos: [0, 1.52, 0] }));
  g.add(mesh(geo('sphere', 0.2, 16), mat('plastic', 0x1a2340, { rough: 0.5 }), { pos: [-0.5, 0.9, 0], scale: [0.5, 1, 1], cast: false }));
  g.add(mesh(geo('torus', 0.95, 0.04, 8, 40), gxMat.glow(0xffffff, 1.6), { pos: [0, 0.9, 0], cast: false }));
  return g;
}
function buildPortal(d = {}) {
  const col = d.color || 0xd08dff, acc = d.accent || 0xffd34d; const group = new THREE.Group(); const parts = {};
  group.add(mesh(geo('cyl', 1.8, 2.0, 0.24, 40), mat('metal', 0x8a94b0, { rough: 0.35, metalness: 0.7 }), { pos: [0, 0.12, 0] }));
  group.add(mesh(geo('torus', 1.75, 0.07, 10, 64), gxMat.glow(acc, 1.4), { pos: [0, 0.26, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  const rm = mat('metal', 0xffffff, { rough: 0.12, metalness: 1, emissive: col, emissiveIntensity: 0.45, unique: true }); if ('iridescence' in rm) { rm.iridescence = 1; rm.iridescenceIOR = 1.6; }
  const ring = mesh(geo('torus', 1.4, 0.16, 20, 72), rm, { pos: [0, 1.9, 0], cast: false }); group.add(ring); parts.ring = ring;
  const sw = mesh(geo('disc', 1.25, 48), mat('textured', col, { kind: 'noise', repeat: 2, unique: true, transparent: true, opacity: 0.6 }), { pos: [0, 1.9, 0], cast: false, receive: false }); sw.material.transparent = true; sw.material.opacity = 0.6; sw.material.side = THREE.DoubleSide; sw.material.emissive = new THREE.Color(col); sw.material.emissiveIntensity = 0.8; group.add(sw); parts.swirl = sw;
  parts.sparks = []; const sm = gxMat.glow(0xffffff, 2.2); for (let i = 0; i < 3; i++) { const s = mesh(new THREE.OctahedronGeometry(0.14), sm, { cast: false }); group.add(s); parts.sparks.push(s); }
  return { group, parts };
}
function buildCamoDeck(w, d, h, data = {}) {
  const col = data.color || 0x5f8f3a, glow = data.glow || 0x9dff5c; const group = new THREE.Group(); const body = [];
  const bm = mat('textured', col, { kind: 'noise', repeat: 1, rough: 0.8, unique: true }); bm.transparent = true; bm.opacity = 0.05; bm.depthWrite = true;
  const top = mesh(geo('rbox', w, h, d, 0.1, 3), bm, { pos: [0, -h / 2, 0] }); group.add(top); body.push(top);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color: glow, transparent: true, opacity: 0.5 })); edges.position.y = -h / 2; group.add(edges);
  const dots = gxMat.glow(glow, 1.2); for (let i = 0; i < 4; i++) group.add(mesh(geo('sphere', 0.06, 8), dots, { pos: [(i % 2 ? 1 : -1) * (w / 2 - 0.2), 0.04, (i < 2 ? 1 : -1) * (d / 2 - 0.2)], cast: false }));
  return { group, body, outline: edges };
}

// ─── the serpent and the tentacle lift ────────────────────────────────────
function buildSerpent(d = {}, segs = 14) {
  const col = d.color || 0xffd34d, glow = d.glow || 0x5cffa8; const group = new THREE.Group(); const scale = mat('textured', col, { kind: 'scalesGold', repeat: 2, rough: 0.35 }); const belly = mat('textured', 0x2f9f6a, { kind: 'scales', repeat: 2, rough: 0.5 });
  const head = new THREE.Group(); group.add(head);
  head.add(mesh(geo('rbox', (d.w || 2.6) * 0.96, 0.9, (d.d || 2.6) * 0.96, 0.3, 4), scale, { pos: [0, -0.45, 0] }));
  head.add(mesh(geo('sphere', 1.0, 24), scale, { pos: [0, -0.6, 1.6], scale: [1.1, 0.6, 1.1] }));
  const jaw = mesh(geo('sphere', 0.9, 24), belly, { pos: [0, -1.0, 1.5], scale: [1.05, 0.35, 1.1] }); head.add(jaw);
  for (const s of [-1, 1]) { head.add(mesh(geo('sphere', 0.22, 14), mat('plastic', 0xffffff, { rough: 0.3 }), { pos: [s * 0.6, -0.15, 1.9], cast: false })); head.add(mesh(geo('sphere', 0.12, 10), mat('plastic', 0x1a2340), { pos: [s * 0.6, -0.15, 2.08], cast: false })); head.add(mesh(geo('cone', 0.16, 0.7, 8), gxMat.glow(glow, 1.2), { pos: [s * 0.8, 0.3, 0.2], rot: [-0.5, 0, s * 0.4] })); }
  head.add(mesh(geo('torus', 0.9, 0.05, 8, 40), gxMat.glow(glow, 1.4), { pos: [0, 0.02, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  const body = []; for (let k = 0; k < segs; k++) { const r = 1.05 - (k / segs) * 0.65; const m = mesh(geo('sphere', r, 18), k % 4 === 3 ? belly : scale, { cast: true }); m.scale.set(1, 0.85, 1.25); group.add(m); body.push(m); }
  return { group, head, body, jaw };
}
function buildTentacleLift(d = {}, w = 2.8) {
  const col = d.color || 0x9d5cff; const group = new THREE.Group(); const pad = new THREE.Group(); group.add(pad);
  pad.add(mesh(geo('cyl', w / 2, w / 2 * 0.9, 0.6, 32), gxMat.soft(col), { pos: [0, -0.3, 0] }));
  pad.add(mesh(geo('cyl', w / 2 * 0.95, w / 2 * 0.95, 0.06, 32), gxMat.soft(0xffb0e0), { pos: [0, 0, 0] }));
  const sucker = gxMat.soft(0xffd1ec); for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; pad.add(mesh(geo('torus', 0.16, 0.05, 6, 14), sucker, { pos: [Math.cos(a) * w * 0.3, 0.04, Math.sin(a) * w * 0.3], rot: [Math.PI / 2, 0, 0], cast: false })); }
  const beads = []; const bm = gxMat.soft(col); for (let i = 0; i < 14; i++) { const b = mesh(geo('sphere', 0.5, 14), bm); group.add(b); beads.push(b); }
  return { group, pad, beads };
}

// ─── themed looks for the shared mechanics ────────────────────────────────
// hazard gates: style-specific posts and beam colours (userData.beam / lamps as ELaser expects)
const GX_LASER_STYLES = {
  bubble: { post: 0xffd1ec, beam: 0xff8fc8, lamp: 0xff5ce1, shape: 'sphere' }, fire: { post: 0x4a3a44, beam: 0xff6a1a, lamp: 0xffa040, shape: 'dragon' },
  thorn: { post: 0x3f5f2a, beam: 0x9dff5c, lamp: 0xd0ffa0, shape: 'thorn' }, ink: { post: 0xffd1ec, beam: 0x5a3a8a, lamp: 0xc77dff, shape: 'shell' },
  star: { post: 0xffd34d, beam: 0xfff2a0, lamp: 0xffffff, shape: 'lantern' }, gust: { post: 0xffffff, beam: 0xbfe8ff, lamp: 0xffffff, shape: 'cloud' }, ghost: { post: 0x5a2a9a, beam: 0xc77dff, lamp: 0xffd34d, shape: 'crystal' },
};
function buildGalaxyLaser(style, d, span) {
  const S = GX_LASER_STYLES[style] || GX_LASER_STYLES.star; const g = new THREE.Group(); const h = d.beamHeight || CONFIG.space.beamHeight; g.userData.lamps = [];
  for (const s of [-1, 1]) {
    const x = s * span / 2;
    if (S.shape === 'dragon') { const head = GX_PROP_BUILDERS.gxdragonhead({}); head.scale.setScalar(0.6); head.position.set(x, 0, 0); head.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(head); }
    else if (S.shape === 'shell') { g.add(mesh(geo('sphere', 0.5, 20), gxMat.soft(S.post), { pos: [x, 0.5, 0], scale: [1, 0.7, 1] })); }
    else if (S.shape === 'thorn') { g.add(mesh(geo('cone', 0.25, 1.6, 7), gxMat.soft(S.post), { pos: [x, 0.8, 0] })); }
    else if (S.shape === 'cloud') { g.add(mesh(geo('sphere', 0.5, 18), mat('plastic', 0xffffff, { rough: 0.95, sheen: 1 }), { pos: [x, 0.5, 0], scale: [1, 0.7, 1] })); }
    else if (S.shape === 'crystal') { g.add(mesh(geo('cone', 0.3, 1.6, 6), gxMat.crystal(S.post), { pos: [x, 0.8, 0] })); }
    else if (S.shape === 'lantern') { g.add(mesh(geo('cyl', 0.2, 0.26, 1.4, 12), gxMat.gold(), { pos: [x, 0.7, 0] })); }
    else { g.add(mesh(geo('sphere', 0.45, 20), gxMat.jelly(S.post), { pos: [x, 0.5, 0], scale: [1, 1.2, 1] })); }
    const lamp = mesh(geo('sphere', 0.14, 14), mat('neon', S.lamp, { intensity: 1.5, unique: true }), { pos: [x - s * 0.3, h, 0], cast: false }); g.add(lamp); g.userData.lamps.push(lamp);
  }
  const beam = mesh(geo('cyl', 0.07, 0.07, span - 0.5, 10), mat('neon', S.beam, { intensity: 3.5, unique: true }), { pos: [0, h, 0], rot: [0, 0, Math.PI / 2], cast: false }); g.add(beam); g.userData.beam = beam;
  return g;
}
for (const style of Object.keys(GX_LASER_STYLES)) registerLook('laser', style, (d, span) => buildGalaxyLaser(style, d, span));

// sinking pads: sponge, magma, jellyfish, golden scale, crystal, leaf pad
function gxSinkerBase(r, h, m, top) { const g = new THREE.Group(); g.add(mesh(geo('cyl', r, r * 0.9, h, 32), m, { pos: [0, -h / 2, 0] })); if (top) g.add(mesh(geo('cyl', r * 0.97, r * 0.97, 0.06, 32), top, { pos: [0, 0, 0] })); return g; }
registerLook('sinker', 'sponge', (d) => { const r = d.r || 1.6; const g = gxSinkerBase(r, d.h || 0.6, gxMat.soft(0xffe68a), gxMat.soft(0xfff0b0)); const hole = mat('plastic', 0xd0b060, { rough: 0.9 }); const rr = new RNG(M.hash('sp' + d.x)); for (let i = 0; i < 7; i++) g.add(mesh(geo('sphere', 0.12, 8), hole, { pos: [rr.range(-0.7, 0.7) * r, 0.02, rr.range(-0.7, 0.7) * r], scale: [1, 0.3, 1], cast: false })); return g; });
registerLook('sinker', 'magma', (d) => { const r = d.r || 1.6; const g = gxSinkerBase(r, d.h || 0.6, gxMat.rock(0x3a2e38), gxMat.rock(0x5a4a52)); g.add(mesh(geo('torus', r * 0.7, 0.05, 6, 32), gxMat.glow(0xff6a1a, 1.8), { pos: [0, 0.04, 0], rot: [Math.PI / 2, 0, 0], cast: false })); g.add(mesh(geo('torus', r * 0.35, 0.04, 6, 24), gxMat.glow(0xffb347, 1.6), { pos: [0, 0.04, 0], rot: [Math.PI / 2, 0, 0], cast: false })); return g; });
registerLook('sinker', 'jellyfish', (d) => { const r = d.r || 1.6; const g = new THREE.Group(); g.add(mesh(geo('sphere', r, 32), gxMat.jelly(d.color || 0xff9ad5), { pos: [0, -0.9, 0], scale: [1, 0.55, 1] })); g.add(mesh(geo('cyl', r * 0.92, r * 0.92, 0.08, 32), gxMat.jelly(0xffd1ec), { pos: [0, -0.02, 0] })); const tm = gxMat.glow(d.color || 0xff9ad5, 0.8); for (let i = 0; i < 8; i++) { const a = (i / 8) * M.TAU; g.add(mesh(geo('cyl', 0.04, 0.07, 2.0, 6), tm, { pos: [Math.cos(a) * r * 0.6, -2.0, Math.sin(a) * r * 0.6], cast: false })); } return g; });
registerLook('sinker', 'scale', (d) => gxSinkerBase(d.r || 1.6, d.h || 0.6, mat('textured', 0x2f9f6a, { kind: 'scales', repeat: 2 }), mat('textured', 0xffd34d, { kind: 'scalesGold', repeat: 2 })));
registerLook('sinker', 'crystal', (d) => { const r = d.r || 1.6; const g = gxSinkerBase(r, d.h || 0.6, gxMat.crystal(0x8f5cff), mat('textured', 0xc77dff, { kind: 'crystal', repeat: 1 })); for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU; g.add(mesh(geo('cone', 0.14, 0.5, 6), gxMat.crystal(0xffd34d), { pos: [Math.cos(a) * r * 0.8, -0.3, Math.sin(a) * r * 0.8], rot: [0.4 * Math.sin(a), 0, -0.4 * Math.cos(a)] })); } return g; });
registerLook('sinker', 'leafpad', (d) => { const r = d.r || 1.6; const g = gxSinkerBase(r, d.h || 0.6, gxMat.soft(0x3f8f3a), mat('textured', 0x6fd05a, { kind: 'leaves', repeat: 1 })); for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; g.add(mesh(geo('rbox', 0.5, 0.04, 1.0, 0.02, 2), gxMat.soft(0x5fc24a), { pos: [Math.cos(a) * r * 0.9, 0.02, Math.sin(a) * r * 0.9], rot: [0, -a + Math.PI / 2, 0], cast: false })); } return g; });

// jets: bubble columns, gusts, dragon-head fire, ink-squirting shells (chained with earlier looks)
{
  const prevWind = LOOKS.jet && LOOKS.jet.wind, prevFire = LOOKS.jet && LOOKS.jet.fire, prevInk = LOOKS.jet && LOOKS.jet.ink;
  registerLook('jet', 'wind', (d) => {
    if (d.look === 'bubbles') { const g = new THREE.Group(); g.add(mesh(geo('cyl', 0.9, 1.1, 0.4, 24), gxMat.soft(0xff9ad5), { pos: [0, 0.2, 0] })); g.add(mesh(geo('torus', 0.7, 0.08, 8, 32), gxMat.glow(0xffd1ec, 1.2), { pos: [0, 0.42, 0], rot: [Math.PI / 2, 0, 0], cast: false })); return g; }
    if (d.look === 'gust') { const g = new THREE.Group(); const m = mat('plastic', 0xffffff, { rough: 0.95, sheen: 1 }); for (let i = 0; i < 4; i++) g.add(mesh(geo('sphere', 0.5, 16), m, { pos: [Math.cos(i * 1.6) * 0.5, 0.3, Math.sin(i * 1.6) * 0.5], cast: false })); return g; }
    return prevWind ? prevWind(d) : null;
  });
  registerLook('jet', 'fire', (d) => { if (d.look === 'dragon') { const g = GX_PROP_BUILDERS.gxdragonhead({}); g.scale.setScalar(0.9); g.rotation.y = Math.PI; g.position.y = -1.2; const w = new THREE.Group(); w.add(g); return w; } return prevFire ? prevFire(d) : null; });
  registerLook('jet', 'ink', (d) => { if (d.look === 'shell') { const g = GX_PROP_BUILDERS.gxshell2({}); g.add(mesh(geo('cyl', 0.3, 0.4, 0.3, 16), gxMat.soft(0x5a3a8a), { pos: [0, 0.75, 0], cast: false })); return g; } return prevInk ? prevInk(d) : null; });
}
// buttons, teleporters, belts and updrafts in a galaxy style (only when the entity asks for look:'galaxy')
registerLook('button', 'galaxy', (d) => { const g = new THREE.Group(); const r = d.r || 0.9; const col = d.color || 0xffd34d; g.add(mesh(geo('cyl', r + 0.25, r + 0.35, 0.14, 8), mat('metal', 0x8a94b0, { rough: 0.35, metalness: 0.7 }), { pos: [0, 0.07, 0] })); g.add(mesh(geo('torus', r + 0.18, 0.04, 8, 8), gxMat.glow(col, 1.4), { pos: [0, 0.15, 0], rot: [Math.PI / 2, 0, 0], cast: false })); const cap = mesh(geo('cyl', r, r, 0.16, 32), mat('plastic', col, { rough: 0.3, emissive: col, emissiveIntensity: 0.5 }), { pos: [0, 0.18, 0] }); g.add(cap); g.userData.cap = cap; return g; });
{
  const prevTele = LOOKS.tele && LOOKS.tele.default;
  registerLook('tele', 'galaxy', (d) => { const g = new THREE.Group(); const col = d.color || 0xd08dff; g.add(mesh(geo('cyl', 1.1, 1.25, 0.2, 40), mat('metal', 0x8a94b0, { rough: 0.3, metalness: 0.8 }), { pos: [0, -0.1, 0] })); const ring = mesh(geo('torus', 0.85, 0.08, 12, 40), mat('neon', col, { intensity: 2, unique: true }), { pos: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0], cast: false }); g.add(ring); g.userData.ring = ring; for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU + 0.4; g.add(mesh(new THREE.OctahedronGeometry(0.22), gxMat.glow(col, 1.6), { pos: [Math.cos(a) * 1.0, 1.2, Math.sin(a) * 1.0], cast: false })); } return g; });
  void prevTele;
}
registerLook('conveyor', 'galaxy', (d) => { const g = new THREE.Group(); const w = d.w || 3, dd = d.d || 6, h = d.h || 0.5; const col = d.color || 0x66e6ff; g.add(mesh(geo('rbox', w, h, dd, 0.1, 3), mat('metal', 0x4a5272, { rough: 0.4, metalness: 0.8 }), { pos: [0, -h / 2, 0] })); const belt = mesh(geo('rbox', w * 0.9, 0.08, dd, 0.03, 2), mat('textured', 0x2a2f44, { kind: 'stripes', repeat: 1, rough: 0.7, unique: true }), { pos: [0, 0, 0] }); g.add(belt); g.userData.belt = belt; const lm = gxMat.glow(col, 1.3); const n = Math.max(2, Math.round(dd / 2.2)); for (let i = 0; i < n; i++) { const z = -dd / 2 + (i + 0.5) * dd / n; g.add(mesh(geo('cone', 0.2, 0.5, 3), lm, { pos: [0, 0.07, z], rot: [d.reverse ? -Math.PI / 2 : Math.PI / 2, 0, 0], cast: false })); } return g; });
{
  const prevUp = LOOKS.current && LOOKS.current.updraft;
  registerLook('current', 'updraft', (d) => { if (d.look !== 'galaxy') return prevUp ? prevUp(d) : null; const g = new THREE.Group(); const col = d.color || 0xbfefff; const r = d.r || 1.2; g.add(mesh(geo('torus', r, 0.12, 10, 48), gxMat.glow(col, 1.3), { pos: [0, 0.1, 0], rot: [Math.PI / 2, 0, 0], cast: false })); for (let k = 1; k < 4; k++) g.add(mesh(geo('torus', r * (1 - k * 0.12), 0.05, 8, 40), gxMat.glow(col, 0.9), { pos: [0, k * 1.6, 0], rot: [Math.PI / 2, 0, 0], cast: false })); return g; });
}

// ─── big animated background decor (built by EChunkManager; returns {group, r, animate}) ──
function buildGalaxyDecor(d, theme) {
  const g = new THREE.Group(); const r = new RNG(M.hash('decor' + d.kind + (d.seed || 0))); const items = []; const kind = d.kind;
  const circle = (obj, rad, h, w, ph) => items.push({ obj, rad, h, w, ph });
  if (kind === 'bubbles' && !d.big) { const bm = mat('bubble', 0xffffff, { unique: false }); for (let i = 0; i < 10; i++) { const b = mesh(geo('sphere', r.range(0.3, 0.9), 16), bm, { cast: false, receive: false }); g.add(b); items.push({ obj: b, a: r.range(0, M.TAU), rad: (d.r || 8) + r.range(2, 9), y0: r.range(-6, 6), v: r.range(0.4, 1.0), ph: r.range(0, 9) }); } }
  else if (kind === 'dragons' && !d.big) { const dr = buildVehicle('dragon'); dr.scale.setScalar(1.3); g.add(dr); circle(dr, (d.r || 8) + 10, 11 + r.range(0, 4), 0.25 * r.sign(), r.range(0, 6)); }
  else if (kind === 'birds' && !d.big) { const b = buildVehicle(r.chance(0.5) ? 'owl' : 'parrot'); b.scale.setScalar(1.1); g.add(b); circle(b, (d.r || 8) + 9, 9 + r.range(0, 5), 0.3 * r.sign(), r.range(0, 6)); }
  else if (kind === 'gorilla' && d.big) { // the giant friendly gorilla waving from a far planet
    const fur = mat('fur', 0x3a2a24, {}); const skin = mat('plastic', 0x6a5048, { rough: 0.7 }); const S = 7; const base = new THREE.Group(); base.position.set(d.x + 70, d.y + 2, d.z - 20); g.add(base);
    base.add(mesh(geo('sphere', 14, 32), gxMat.rock(0x4a5a3a), { pos: [0, -14, 0], scale: [1.3, 0.5, 1.3], cast: false }));
    base.add(mesh(geo('sphere', 1.4 * S, 32), fur, { pos: [0, 1.3 * S, 0], scale: [1, 1.15, 0.9] })); base.add(mesh(geo('sphere', 0.8 * S, 24), fur, { pos: [0, 2.9 * S, 0.1 * S] })); base.add(mesh(geo('sphere', 0.5 * S, 20), skin, { pos: [0, 2.75 * S, 0.65 * S], scale: [1.2, 0.8, 0.6] }));
    for (const s of [-1, 1]) { base.add(mesh(geo('sphere', 0.14 * S, 12), mat('plastic', 0xffffff), { pos: [s * 0.3 * S, 3.0 * S, 0.8 * S] })); base.add(mesh(geo('sphere', 0.07 * S, 10), mat('plastic', 0x1a2340), { pos: [s * 0.3 * S, 3.0 * S, 0.9 * S] })); }
    const armL = new THREE.Group(); armL.position.set(-1.4 * S, 2.3 * S, 0); armL.add(mesh(geo('capsule', 0.4 * S, 1.6 * S), fur, { pos: [0, -0.9 * S, 0] })); base.add(armL);
    const armR = new THREE.Group(); armR.position.set(1.4 * S, 2.3 * S, 0); armR.add(mesh(geo('capsule', 0.4 * S, 1.6 * S), fur, { pos: [0, 0.9 * S, 0] })); armR.add(mesh(geo('sphere', 0.5 * S, 16), skin, { pos: [0, 1.9 * S, 0] })); base.add(armR);
    items.push({ obj: armR, wave: true }); base.rotation.y = -0.6;
  }
  else if (kind === 'tentacles' && !d.big) { const tm = gxMat.soft(0x9d5cff); for (let k = 0; k < 3; k++) { const t = new THREE.Group(); const a = r.range(0, M.TAU); t.position.set(d.x + Math.cos(a) * ((d.r || 8) + 5), d.y - 12, d.z + Math.sin(a) * ((d.r || 8) + 5)); const beads = []; for (let i = 0; i < 12; i++) { const b = mesh(geo('sphere', 1.1 - i * 0.07, 14), tm, { cast: false }); t.add(b); beads.push(b); } g.add(t); items.push({ obj: t, beads, ph: r.range(0, 6), w: r.range(0.4, 0.7) }); } }
  else if (kind === 'serpent' && d.big) { // an enormous serpent coiling through the background
    const sm = mat('textured', 0xffd34d, { kind: 'scalesGold', repeat: 3, rough: 0.35 }); const beads = []; for (let i = 0; i < 40; i++) { const b = mesh(geo('sphere', 3.2 - i * 0.05, 14), sm, { cast: false, receive: false }); g.add(b); beads.push(b); }
    items.push({ obj: g, beads, coil: true, cx: d.x - 90, cy: d.y + 10, cz: d.z, R: 40 });
  }
  else if (kind === 'serpent' && !d.big) { const lm = gxMat.gold(), gm = gxMat.glow(0xffd34d, 2.0); for (let i = 0; i < 4; i++) { const l = grp(mesh(geo('cyl', 0.35, 0.3, 0.7, 12), lm), mesh(geo('sphere', 0.28, 14), gm, { cast: false })); g.add(l); items.push({ obj: l, a: r.range(0, M.TAU), rad: (d.r || 8) + r.range(3, 8), y0: r.range(2, 7), v: r.range(0.1, 0.25), ph: r.range(0, 6), bob: true }); } }
  else if (kind === 'camo' && !d.big) { for (let i = 0; i < 6; i++) { const m = mesh(geo('rbox', 1.2, 0.05, 2.0, 0.02, 2), mat('plastic', 0x5f8f3a, { rough: 0.7, unique: true }), { cast: false }); m.material.transparent = true; g.add(m); items.push({ obj: m, a: r.range(0, M.TAU), rad: (d.r || 8) + r.range(3, 9), y0: r.range(1, 6), v: r.range(0.08, 0.2), ph: r.range(0, 6), fade: true }); } }
  else if (kind === 'crystals' && !d.big) { const cm = gxMat.crystal(0xc77dff); for (let i = 0; i < 6; i++) { const m = mesh(new THREE.OctahedronGeometry(r.range(0.4, 0.9)), cm, { cast: false }); g.add(m); items.push({ obj: m, a: r.range(0, M.TAU), rad: (d.r || 8) + r.range(3, 7), y0: r.range(1, 7), v: r.range(0.15, 0.35), ph: r.range(0, 6), spin: true }); } }
  else return null;
  const animate = (t) => {
    for (const it of items) {
      if (it.wave) { it.obj.rotation.z = 0.5 + Math.sin(t * 2.2) * 0.35; it.obj.rotation.x = Math.sin(t * 1.1) * 0.1; continue; }
      if (it.coil) { for (let i = 0; i < it.beads.length; i++) { const u = i / it.beads.length; const a = t * 0.08 + u * M.TAU * 1.5; const rr = it.R * (0.7 + 0.3 * Math.sin(u * 6 + t * 0.3)); it.beads[i].position.set(it.cx + Math.cos(a) * rr, it.cy + Math.sin(u * 9 + t * 0.5) * 6 + u * 20, it.cz + Math.sin(a) * rr); } continue; }
      if (it.beads) { for (let i = 0; i < it.beads.length; i++) { const s = Math.sin(t * it.w + it.ph + i * 0.35) * (0.2 + i * 0.12); it.beads[i].position.set(s, i * 1.6, Math.cos(t * it.w * 0.7 + it.ph + i * 0.3) * (0.1 + i * 0.1)); } continue; }
      if (it.h !== undefined) { const a = it.ph + t * it.w; it.obj.position.set(d.x + Math.cos(a) * it.rad, d.y + it.h + Math.sin(t * 0.9 + it.ph) * 1.2, d.z + Math.sin(a) * it.rad); it.obj.rotation.y = -a + (it.w > 0 ? 0 : Math.PI); if (it.obj.userData.idle) it.obj.userData.idle(t); continue; }
      const a = it.a + t * it.v * 0.3; let y = d.y + it.y0; if (it.bob) y += Math.sin(t * 1.3 + it.ph) * 0.6; else if (!it.fade && !it.spin) y = d.y + ((it.y0 + t * it.v) % 14) - 7;
      it.obj.position.set(d.x + Math.cos(a) * it.rad, y, d.z + Math.sin(a) * it.rad); if (it.spin) { it.obj.rotation.y = t * 0.8 + it.ph; it.obj.rotation.x = t * 0.5; } if (it.fade) { it.obj.material.opacity = 0.3 + 0.7 * Math.max(0, Math.sin(t * 0.7 + it.ph)); it.obj.rotation.y = a; }
    }
  };
  return { group: g, r: (d.r || 8) + 16, animate };
}
