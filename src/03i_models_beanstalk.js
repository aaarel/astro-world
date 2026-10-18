// ───────────────────────────────────────────────────────────────────────────
// 03i_models_beanstalk.js — World 16 · Beanstalk Castle kit: the giant glowing beanstalk,
// leaf platforms, farm props (barn, hay, scarecrow, well), castle stone decks and walls,
// torches, arched windows, banners, the giant table with cheese and bread, the golden harp,
// battlements; plus looks for vine ladders, bookcase ladders, cloud sinkers/rides and the
// bean-pod bouncer. Primitives + procedural textures only.
// ───────────────────────────────────────────────────────────────────────────
const BEAN_COLORS = { leaf: 0x5fc24a, leaf2: 0x3f9a34, vein: 0xb6ff5c, stalk: 0x4fae3c, stone: 0xb8b0a4, stone2: 0x8a8278, wood: 0x8b5a2b, gold: 0xffd34d, cloud: 0xffffff, torch: 0xffa040, banner: 0xc03a4a };
const bsMat = {
  stone: (c = BEAN_COLORS.stone) => mat('textured', c, { kind: 'rock', repeat: 2, rough: 0.85 }),
  moss: () => mat('textured', 0x7fb86a, { kind: 'grass', repeat: 2, rough: 0.9 }),
  wood: (c = BEAN_COLORS.wood) => mat('textured', c, { kind: 'wood', repeat: 1, rough: 0.7 }),
  planks: () => mat('textured', 0xc08a52, { kind: 'planks', repeat: 1, rough: 0.7 }),
  leaf: (c = BEAN_COLORS.leaf) => mat('plastic', c, { rough: 0.5, sheen: 0.6 }),
  stalk: () => mat('plastic', BEAN_COLORS.stalk, { rough: 0.45, sheen: 0.4 }),
  neon: (c = BEAN_COLORS.vein, i = 1.6) => mat('neon', c, { intensity: i }),
  gold: () => mat('metal', BEAN_COLORS.gold, { rough: 0.25, metalness: 0.95 }),
  cloud: () => mat('plastic', BEAN_COLORS.cloud, { rough: 0.95, sheen: 1 }),
};

// ── the beanstalk: twisting segments with glowing veins and little curls ──
registerScenery('bs_stalk', (it) => {
  const g = new THREE.Group(); const h = it.h || 36, r = it.r || 2.2; const n = Math.max(6, Math.round(h / 3)); const rr = new RNG(M.hash('stalk' + it.x));
  for (let i = 0; i < n; i++) { const t = i / n; const seg = mesh(geo('cyl', r * (0.9 + 0.1 * Math.sin(t * 9)), r * (0.95 + 0.1 * Math.cos(t * 7)), h / n + 0.4, 24), bsMat.stalk(), { pos: [Math.sin(t * 6) * 0.3, (i + 0.5) * h / n, Math.cos(t * 6) * 0.3], rot: [0, t * 2, 0], static: true }); g.add(seg); }
  const vein = bsMat.neon(BEAN_COLORS.vein, 1.3); for (let k = 0; k < 3; k++) { const vn = Math.round(h / 1.2); for (let i = 0; i < vn; i++) { const t = i / vn; const a = t * 7 + k * 2.1; g.add(mesh(geo('sphere', 0.14, 8), vein, { pos: [Math.cos(a) * (r + 0.02), t * h, Math.sin(a) * (r + 0.02)], static: true, cast: false })); } }
  for (let i = 0; i < Math.round(h / 4); i++) { const a = rr.range(0, M.TAU), y = rr.range(2, h - 2); g.add(mesh(geo('torus', 0.5, 0.08, 8, 20), bsMat.stalk(), { pos: [Math.cos(a) * (r + 0.5), y, Math.sin(a) * (r + 0.5)], rot: [rr.range(0, 3), a, 0], static: true, cast: false })); }
  g.add(mesh(geo('cyl', r * 1.3, r * 1.6, 0.8, 24), mat('textured', 0x8a6a46, { kind: 'dirt', repeat: 1 }), { pos: [0, 0.3, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// a leaf platform (round kind): a flattened ellipsoid with a glowing midrib, drooping tip
registerScenery('bs_leaf', (it) => {
  const g = new THREE.Group(); const r = it.r || 2.4, h = it.h || 0.6; const a = it.angle || 0;
  const leaf = mesh(geo('sphere', r, 32), bsMat.leaf(it.color || BEAN_COLORS.leaf), { pos: [0, -h * 0.5, 0], scale: [1.08, h / r, 1.25], rot: [0, a, 0], static: true }); g.add(leaf);
  g.add(mesh(geo('cyl', r * 0.98, r * 0.98, 0.14, 40), bsMat.leaf(it.top || 0x7fd86a), { pos: [0, -0.07, 0], static: true, cast: false }));
  g.add(mesh(geo('rbox', 0.16, 0.05, r * 2.2, 0.02, 1), bsMat.neon(BEAN_COLORS.vein, 1.1), { pos: [0, 0.01, 0], rot: [0, a, 0], static: true, cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', r * 1.2, 0.04, 0.1, 0.01, 1), bsMat.neon(BEAN_COLORS.vein, 0.8), { pos: [s * r * 0.5, 0.01, 0], rot: [0, a + s * 0.5, 0], static: true, cast: false }));
  if (it.stem !== false) g.add(mesh(geo('cyl', 0.16, 0.22, r * 1.2, 10), bsMat.stalk(), { pos: [-Math.sin(a + Math.PI) * r * 1.3 * 0, -h * 0.5, Math.cos(a) * r * 0.9], rot: [Math.PI / 2 - 0.2, 0, 0], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});
// farm: barn, hay bale, scarecrow, well, stone deck/walls
registerScenery('bs_barn', (it) => {
  const g = new THREE.Group(); const w = it.w || 7, h = it.h || 4, d = it.d || 6; const red = mat('textured', 0xc03a3a, { kind: 'planks', repeat: 2, rough: 0.8 }); const white = mat('plastic', 0xfff6ec, { rough: 0.6 });
  g.add(mesh(geo('rbox', w, h, d, 0.08, 3), red, { pos: [0, h / 2, 0], static: true }));
  const roof = mesh(geo('cyl', w * 0.62, w * 0.62, d + 0.4, 6), mat('textured', 0x6f4a3a, { kind: 'planks', repeat: 2, rough: 0.9 }), { pos: [0, h, 0], rot: [Math.PI / 2, 0, Math.PI / 6], static: true }); roof.scale.set(1, 0.6, 1); g.add(roof);
  g.add(mesh(geo('rbox', 1.6, 2.2, 0.12, 0.04, 2), white, { pos: [0, 1.1, d / 2 + 0.02], static: true, cast: false })); g.add(mesh(geo('rbox', 1.4, 0.1, 0.14, 0.02, 1), white, { pos: [0, 2.3, d / 2 + 0.04], static: true, cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.9, 0.9, 0.1, 0.03, 2), mat('neon', 0xffe6a0, { intensity: 0.8 }), { pos: [s * w * 0.3, h * 0.6, d / 2 + 0.02], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('bs_hay', (it) => { const g = mesh(geo('cyl', 0.7, 0.7, 1.2, 20), mat('textured', 0xe0c070, { kind: 'noise', repeat: 2, rough: 1 }), { pos: [it.x, it.y + 0.7, it.z], rot: [0, 0, Math.PI / 2], static: true }); g.rotation.y = it.yaw || 0; return g; });
registerScenery('bs_scarecrow', (it) => {
  const g = new THREE.Group(); const wood = bsMat.wood();
  g.add(mesh(geo('cyl', 0.06, 0.08, 2.4, 8), wood, { pos: [0, 1.2, 0], static: true })); g.add(mesh(geo('cyl', 0.05, 0.05, 1.6, 8), wood, { pos: [0, 1.9, 0], rot: [0, 0, Math.PI / 2], static: true }));
  g.add(mesh(geo('rbox', 0.9, 1.0, 0.5, 0.1, 3), mat('textured', 0x4f7fb8, { kind: 'fabric', repeat: 1 }), { pos: [0, 1.5, 0], static: true })); g.add(mesh(geo('sphere', 0.3, 16), mat('plastic', 0xe8c090, { rough: 0.8 }), { pos: [0, 2.3, 0], static: true }));
  g.add(mesh(geo('cone', 0.5, 0.5, 16), mat('plastic', 0xd9a066, { rough: 0.8 }), { pos: [0, 2.7, 0], static: true, cast: false })); g.add(mesh(geo('sphere', 0.05, 8), mat('neon', 0x66e6ff, { intensity: 1.5 }), { pos: [-0.1, 2.35, 0.28], static: true, cast: false })); g.add(mesh(geo('sphere', 0.05, 8), mat('neon', 0x66e6ff, { intensity: 1.5 }), { pos: [0.1, 2.35, 0.28], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('bs_well', (it) => {
  const g = new THREE.Group(); g.add(mesh(geo('cyl', 1.0, 1.05, 0.9, 24), bsMat.stone(), { pos: [0, 0.45, 0], static: true })); g.add(mesh(geo('cyl', 0.8, 0.8, 0.1, 24), mat('neon', 0x9fe8ff, { intensity: 0.6 }), { pos: [0, 0.86, 0], static: true, cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('cyl', 0.07, 0.07, 2.0, 8), bsMat.wood(), { pos: [s * 0.9, 1.5, 0], static: true })); g.add(mesh(geo('cone', 1.4, 0.8, 4), mat('textured', 0x6f4a3a, { kind: 'planks', repeat: 1 }), { pos: [0, 2.8, 0], rot: [0, Math.PI / 4, 0], static: true }));
  g.add(mesh(geo('cyl', 0.06, 0.06, 1.8, 8), bsMat.wood(), { pos: [0, 2.2, 0], rot: [0, 0, Math.PI / 2], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// castle stone deck (deck kind) with a mossy edge, and stone walls with crenellations
registerScenery('bs_stone', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 1;
  g.add(mesh(geo('rbox', w, h, d, Math.min(0.15, h * 0.3), 3), bsMat.stone(it.color), { pos: [0, -h / 2, 0], static: true }));
  g.add(mesh(geo('rbox', w + 0.06, 0.2, d + 0.06, 0.06, 2), mat('textured', it.topColor || 0xc8c0b4, { kind: 'tiles', repeat: 3, rough: 0.6 }), { pos: [0, -0.1, 0], static: true }));
  if (it.moss !== false) for (const s of [-1, 1]) g.add(mesh(geo('rbox', w * 0.3, 0.06, 0.3, 0.02, 1), bsMat.moss(), { pos: [s * w * 0.25, 0.02, -s * (d / 2 - 0.2)], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('bs_wall', (it) => {
  const g = new THREE.Group(); const w = it.w, h = it.h, d = it.d; const along = w >= d;
  g.add(mesh(geo('rbox', w, h, d, 0.05, 2), bsMat.stone(it.color), { pos: [0, h / 2, 0], static: true }));
  if (it.crenels !== false) { const len = along ? w : d; const n = Math.max(1, Math.floor(len / 1.4)); for (let i = 0; i < n; i++) { const p = -len / 2 + (i + 0.5) * (len / n); g.add(mesh(geo('rbox', along ? 0.7 : d + 0.02, 0.5, along ? d + 0.02 : 0.7, 0.03, 1), bsMat.stone(it.color), { pos: [along ? p : 0, h + 0.25, along ? 0 : p], static: true })); } }
  if (it.glow) g.add(mesh(along ? geo('rbox', w, 0.05, 0.08, 0.01, 1) : geo('rbox', 0.08, 0.05, d, 0.01, 1), bsMat.neon(it.glow === true ? BEAN_COLORS.torch : it.glow, 1.2), { pos: [0, h + 0.02, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// battlement segment used as the arena fence (len, yaw)
registerScenery('bs_rail', (it) => {
  const g = new THREE.Group(); const len = it.len || 1.7;
  g.add(mesh(geo('rbox', len + 0.05, 1.0, 0.3, 0.04, 2), bsMat.stone(), { pos: [0, 0.5, 0], static: true })); g.add(mesh(geo('rbox', len * 0.4, 0.4, 0.32, 0.03, 1), bsMat.stone(), { pos: [0, 1.2, 0], static: true }));
  g.add(mesh(geo('rbox', len, 0.04, 0.06, 0.01, 1), bsMat.neon(0xcfefff, 0.9), { pos: [0, 1.0, 0.16], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('bs_torch', (it) => {
  const g = new THREE.Group(); g.add(mesh(geo('cyl', 0.06, 0.09, 0.8, 8), bsMat.wood(), { pos: [0, 0.4, 0], rot: [0.5, 0, 0], static: true })); g.add(mesh(geo('cyl', 0.12, 0.09, 0.2, 10), mat('metal', 0x5c6a8a, { rough: 0.4, metalness: 0.8 }), { pos: [0, 0.8, 0.2], static: true }));
  g.add(mesh(geo('sphere', 0.22, 12), bsMat.neon(BEAN_COLORS.torch, 2.4), { pos: [0, 1.05, 0.2], scale: [1, 1.5, 1], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('bs_window', (it) => {
  const g = new THREE.Group(); const w = it.w || 1.4, h = it.h || 3; const glow = mat('neon', it.color || 0xfff0c0, { intensity: it.i || 1.6 });
  g.add(mesh(geo('rbox', w, h - w / 2, 0.14, 0.02, 1), glow, { pos: [0, (h - w / 2) / 2, 0], static: true, cast: false })); g.add(mesh(geo('cyl', w / 2, w / 2, 0.14, 20), glow, { pos: [0, h - w / 2, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('rbox', w + 0.3, 0.14, 0.2, 0.02, 1), bsMat.stone(), { pos: [0, -0.05, 0.02], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('bs_banner', (it) => {
  const g = new THREE.Group(); const c = it.color || BEAN_COLORS.banner; g.add(mesh(geo('cyl', 0.04, 0.04, 1.6, 8), bsMat.gold(), { pos: [0, 0, 0], rot: [0, 0, Math.PI / 2], static: true, cast: false }));
  g.add(mesh(geo('rbox', 1.2, 2.2, 0.06, 0.03, 2), mat('textured', c, { kind: 'fabric', repeat: 1 }), { pos: [0, -1.1, 0], static: true, cast: false })); g.add(mesh(starGeo(0.3, 0.04), bsMat.gold(), { pos: [0, -1.0, 0.05], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// giant table (deck kind): thick top on four legs
registerScenery('bs_table', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 4; const wood = bsMat.planks();
  g.add(mesh(geo('rbox', w + 0.4, 0.5, d + 0.4, 0.08, 3), wood, { pos: [0, -0.25, 0], static: true }));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(geo('cyl', 0.35, 0.45, h - 0.5, 14), bsMat.wood(), { pos: [sx * (w / 2 - 0.6), -0.5 - (h - 0.5) / 2, sz * (d / 2 - 0.6)], static: true }));
  g.add(mesh(geo('rbox', w * 0.7, 0.04, d * 0.6, 0.02, 1), mat('textured', 0xf4e8d0, { kind: 'checker', repeat: 4, rough: 0.8 }), { pos: [0, 0.02, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('bs_cheese', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 0.9; const ch = mat('plastic', 0xffd34d, { rough: 0.5 });
  g.add(mesh(geo('rbox', w, h, d, 0.1, 3), ch, { pos: [0, -h / 2, 0], static: true })); const hole = mat('plastic', 0xe0a830, { rough: 0.6 });
  for (const [x, y, z] of [[w * 0.3, -h * 0.5, d / 2], [-w * 0.2, -h * 0.3, d / 2], [w / 2, -h * 0.6, -d * 0.2], [-w * 0.3, -0.02, -d * 0.2]]) g.add(mesh(geo('sphere', 0.18, 12), hole, { pos: [x, y, z], scale: [1, 1, 0.3], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('bs_bread', (it) => {
  const g = new THREE.Group(); const r = it.r || 1.4, h = it.h || 1.6; const crust = mat('textured', 0xc8803a, { kind: 'noise', repeat: 2, rough: 0.8 });
  g.add(mesh(geo('sphere', r, 28), crust, { pos: [0, -h * 0.55, 0], scale: [1, h / r * 0.55, 1.35], static: true })); g.add(mesh(geo('cyl', r * 0.9, r * 0.9, 0.1, 28), mat('plastic', 0xe8b870, { rough: 0.8 }), { pos: [0, -0.05, 0], static: true, cast: false }));
  for (let i = 0; i < 3; i++) g.add(mesh(geo('rbox', 0.08, 0.1, r * 1.4, 0.02, 1), mat('plastic', 0xa0602a, { rough: 0.8 }), { pos: [(i - 1) * r * 0.45, -0.02, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('bs_harp', (it) => {
  const g = new THREE.Group(); const gold = bsMat.gold(); const s = it.s || 1;
  g.add(mesh(geo('rbox', 0.4, 2.2, 0.3, 0.1, 3), gold, { pos: [0, 1.1, 0], rot: [0, 0, 0.1], static: true })); g.add(mesh(new THREE.TorusGeometry(0.9, 0.09, 10, 32, Math.PI), gold, { pos: [0.6, 1.9, 0], rot: [0, 0, -0.3], static: true }));
  g.add(mesh(geo('rbox', 1.4, 0.25, 0.4, 0.06, 2), gold, { pos: [0.6, 0.15, 0], static: true }));
  const str = mat('neon', 0xfff6c0, { intensity: 1.2 }); for (let i = 0; i < 7; i++) g.add(mesh(geo('cyl', 0.012, 0.012, 1.3 + i * 0.1, 4), str, { pos: [0.35 + i * 0.14, 0.95 + i * 0.03, 0], static: true, cast: false }));
  g.add(mesh(geo('sphere', 0.14, 12), mat('neon', BEAN_COLORS.gold, { intensity: 2 }), { pos: [0, 2.3, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.scale.setScalar(s); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('bs_tower', (it) => {
  const g = new THREE.Group(); const r = it.r || 3, h = it.h || 16;
  g.add(mesh(geo('cyl', r, r * 1.04, h, 28), bsMat.stone(), { pos: [0, h / 2, 0], static: true }));
  if (it.cap !== false) { g.add(mesh(geo('cone', r * 1.3, r * 1.6, 20), mat('plastic', 0x4a6aa8, { rough: 0.6 }), { pos: [0, h + r * 0.8, 0], static: true })); g.add(mesh(geo('sphere', 0.25, 12), bsMat.neon(BEAN_COLORS.gold, 2), { pos: [0, h + r * 1.6 + 0.2, 0], static: true, cast: false })); }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU + 0.4; const w = new THREE.Group(); w.position.set(Math.cos(a) * r, h * (0.35 + i * 0.2), Math.sin(a) * r); w.rotation.y = Math.PI / 2 - a; const win = mesh(geo('rbox', 0.5, 1.1, 0.1, 0.02, 1), mat('neon', 0xfff0c0, { intensity: 1.2 }), { static: true, cast: false }); w.add(win); g.add(w); }
  g.position.set(it.x, it.y, it.z); return g;
});

// ── beanstalk looks for the shared mechanics ──
registerLook('ladder', 'vine', (d) => {
  const g = new THREE.Group(); const h = d.h || 4; const vine = mat('plastic', 0x4f8f3a, { rough: 0.8 }); const leaf = bsMat.leaf(0x6fd05a); const rr = new RNG(M.hash('vl' + d.id));
  for (const s of [-1, 1]) { const n = Math.round(h / 0.6); for (let i = 0; i < n; i++) g.add(mesh(geo('cyl', 0.07, 0.07, 0.7, 8), vine, { pos: [s * 0.36 + Math.sin(i * 1.3) * 0.05, (i + 0.5) * h / n, 0.14], rot: [0, 0, Math.sin(i) * 0.08] })); }
  const n = Math.max(3, Math.round(h / 0.42)); for (let i = 0; i < n; i++) g.add(mesh(geo('cyl', 0.04, 0.04, 0.76, 8), vine, { pos: [0, 0.25 + (i + 0.5) * (h - 0.3) / n, 0.14], rot: [0, 0, Math.PI / 2] }));
  for (let i = 0; i < Math.round(h); i++) g.add(mesh(geo('sphere', 0.14, 10), leaf, { pos: [rr.pick([-0.5, 0.5]), 0.5 + i * 0.95, 0.2], scale: [1.5, 0.4, 0.8], rot: [0, rr.range(0, 1), 0.4], cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('sphere', 0.08, 8), bsMat.neon(BEAN_COLORS.vein, 1.4), { pos: [s * 0.36, h + 0.2, 0.14], cast: false }));
  return g;
});
registerLook('ladder', 'bookcase', (d) => {
  const g = new THREE.Group(); const h = d.h || 4; const wood = bsMat.wood(0x6b4a2b); const rr = new RNG(M.hash('bk' + d.id)); const cols = [0xc03a4a, 0x2f6fb0, 0xd9a040, 0x3f9a34, 0x8f5fb0];
  g.add(mesh(geo('rbox', 1.6, h, 0.5, 0.03, 2), wood, { pos: [0, h / 2, -0.1] }));
  const rows = Math.max(2, Math.round(h / 0.9)); for (let r2 = 0; r2 < rows; r2++) { const y = (r2 + 0.5) * h / rows; g.add(mesh(geo('rbox', 1.5, 0.06, 0.5, 0.01, 1), wood, { pos: [0, y - h / rows / 2 + 0.03, -0.1], cast: false })); let x = -0.68; while (x < 0.6) { const bw = rr.range(0.1, 0.22); g.add(mesh(geo('rbox', bw, rr.range(0.45, 0.7), 0.4, 0.01, 1), mat('plastic', rr.pick(cols), { rough: 0.6 }), { pos: [x + bw / 2, y - 0.05, -0.08], cast: false })); x += bw + 0.03; } }
  for (const s of [-1, 1]) g.add(mesh(geo('sphere', 0.08, 8), bsMat.neon(BEAN_COLORS.gold, 1.2), { pos: [s * 0.6, h + 0.15, 0.1], cast: false }));
  return g;
});
// puffy cloud (sinker and ride looks)
function buildCloudPuff(w = 3, d = 3) {
  const g = new THREE.Group(); const m = bsMat.cloud(); const rr = new RNG(M.hash('cl' + w + d));
  g.add(mesh(geo('sphere', Math.min(w, d) * 0.5, 24), m, { pos: [0, -0.5, 0], scale: [w / Math.min(w, d) * 1.0, 0.7, d / Math.min(w, d) * 1.0] }));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; g.add(mesh(geo('sphere', rr.range(0.5, 0.9), 16), m, { pos: [Math.cos(a) * w * 0.38, -0.45 + rr.range(-0.1, 0.15), Math.sin(a) * d * 0.38] })); }
  g.add(mesh(geo('cyl', Math.min(w, d) * 0.46, Math.min(w, d) * 0.46, 0.08, 32), mat('plastic', 0xf6fbff, { rough: 0.9, sheen: 1 }), { pos: [0, -0.02, 0], cast: false }));
  return g;
}
// a static cloud platform (round kind)
registerScenery('bs_cloud', (it) => { const g = buildCloudPuff((it.r || 3) * 2, (it.r || 3) * 2); g.traverse(o => { if (o.isMesh) o.userData.static = true; }); g.position.set(it.x, it.y, it.z); return g; });
registerLook('sinker', 'cloud', (d) => buildCloudPuff(d.r ? d.r * 2 : (d.w || 3), d.r ? d.r * 2 : (d.d || 3)));
registerLook('lift', 'cloud', (d) => { const g = buildCloudPuff(d.w || 3, d.d || 3); g.add(mesh(geo('torus', (d.w || 3) * 0.5, 0.05, 8, 40), bsMat.neon(0xcfefff, 1.0), { pos: [0, 0.05, 0], rot: [Math.PI / 2, 0, 0], cast: false })); return g; });
registerLook('bouncer', 'cloudtramp', (r, top, d) => { const g = buildCloudPuff(r * 2, r * 2); g.position.y = 0; const cap = new THREE.Group(); cap.position.y = top; cap.add(mesh(geo('torus', r, 0.1, 10, 40), bsMat.neon(0xcfefff, 1.4), { rot: [Math.PI / 2, 0, 0], cast: false })); g.add(cap); g.userData.cap = cap; for (const c of g.children) if (c !== cap) c.position.y += top - 0.3; return { group: g, parts: { cap } }; });
// bean pod: a green pod that opens with glowing beans inside (bouncer look)
registerLook('bouncer', 'beanpod', (r, top, d) => {
  const g = new THREE.Group(); const pod = bsMat.leaf(0x4fae3c); g.add(mesh(geo('sphere', r, 28), pod, { pos: [0, top * 0.4, 0], scale: [1, top / r * 0.45, 1.3] }));
  const cap = new THREE.Group(); cap.position.y = top; cap.add(mesh(geo('cyl', r * 0.85, r * 0.85, 0.12, 28), mat('plastic', 0xd8ff9a, { rough: 0.5 }), { pos: [0, -0.06, 0] }));
  for (let i = 0; i < 4; i++) cap.add(mesh(geo('sphere', r * 0.3, 16), bsMat.neon(BEAN_COLORS.vein, 1.4), { pos: [0, 0.05, (i - 1.5) * r * 0.55], scale: [1, 0.6, 1.1], cast: false }));
  g.add(cap); g.userData.cap = cap; return { group: g, parts: { cap } };
});
