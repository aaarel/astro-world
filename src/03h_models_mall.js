// ───────────────────────────────────────────────────────────────────────────
// 03h_models_mall.js — World 15 · Mega Mall kit: glossy floors (SSR-flagged), pillars,
// shopfronts with neon shape signs, giant coffee cups, planters, benches, skylights, the
// sky dome, arcade cabinets, bookshelf and shoe-box blocks, display tables, the ball pit,
// railings; plus the mall looks for ladders (climbing wall), lifts (glass), carts, lasers
// (neon gates), escalators and ball sinkers. No letters, no brands — shapes only.
// ───────────────────────────────────────────────────────────────────────────
const MALL_COLORS = { floor: 0xe6e2dc, floor2: 0xd0d6de, wall: 0xe4e0e6, trim: 0x6a7390, dark: 0x262c48, glass: 0xbfe8ff, pink: 0xff5ce1, cyan: 0x66e6ff, lime: 0xb6ff5c, orange: 0xffb347, violet: 0x8f7dff };
const mlMat = {
  gloss: (c = MALL_COLORS.floor) => mat('textured', c, { kind: 'marble', color2: 0x9a9aa8, repeat: 2, rough: 0.12, clearcoat: 1 }),
  wall: (c = MALL_COLORS.wall) => mat('textured', c, { kind: 'wall', repeat: 1, rough: 0.7 }),
  chrome: () => mat('metal', 0xd0d6e0, { rough: 0.22, metalness: 0.9 }),
  dark: () => mat('plastic', MALL_COLORS.dark, { rough: 0.45 }),
  glass: () => mat('glass', MALL_COLORS.glass, { unique: false }),
  neon: (c = MALL_COLORS.cyan, i = 1.8) => mat('neon', c, { intensity: i }),
};
// a glossy floor slab that the SSR pass reflects (kept as its own mesh, never merged)
function mlFloorSlab(w, d, y = 0, color) { const m = mesh(geo('rbox', w, 0.2, d, 0.06, 2), mlMat.gloss(color), { pos: [0, y, 0], static: false }); m.userData.ssr = true; return m; }
// a neon shape on a backing plate: ring | tri | square | arrow | star | heart (shapes only)
function mlShape(shape, c, s = 0.5) {
  const g = new THREE.Group(); const n = mlMat.neon(c, 2.2);
  if (shape === 'arrow') { g.add(mesh(geo('rbox', s * 1.4, 0.12, 0.1, 0.04, 2), n, { static: true, cast: false })); g.add(mesh(geo('cone', s * 0.5, s * 0.8, 3), n, { pos: [s * 1.0, 0, 0], rot: [0, 0, -Math.PI / 2], static: true, cast: false })); }
  else if (shape === 'star') g.add(mesh(starGeo(s, 0.08), n, { static: true, cast: false }));
  else if (shape === 'heart') { g.add(mesh(geo('sphere', s * 0.45, 16), n, { pos: [-s * 0.3, s * 0.2, 0], scale: [1, 1, 0.3], static: true, cast: false }), mesh(geo('sphere', s * 0.45, 16), n, { pos: [s * 0.3, s * 0.2, 0], scale: [1, 1, 0.3], static: true, cast: false }), mesh(geo('cone', s * 0.65, s * 0.9, 3), n, { pos: [0, -s * 0.25, 0], rot: [Math.PI, 0, 0], scale: [1, 1, 0.3], static: true, cast: false })); }
  else { const tseg = shape === 'tri' ? 3 : shape === 'square' ? 4 : 40; g.add(mesh(geo('torus', s, 0.07, 10, tseg), n, { static: true, cast: false })); }
  return g;
}

// ── floors, walls, pillars ──
registerScenery('ml_deck', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 1; const neon = mlMat.neon(it.neon || MALL_COLORS.cyan, 1.4);
  g.add(mesh(geo('rbox', w, h, d, Math.min(0.2, h * 0.3), 3), mlMat.wall(it.sideColor || MALL_COLORS.floor2), { pos: [0, -h / 2, 0], static: true }));
  g.add(mlFloorSlab(w + 0.06, d + 0.06, -0.08, it.topColor));
  if (it.trim !== false) for (const s of [-1, 1]) { g.add(mesh(geo('rbox', w + 0.1, 0.05, 0.08, 0.02, 1), neon, { pos: [0, 0.0, s * (d / 2 + 0.03)], static: true, cast: false })); g.add(mesh(geo('rbox', 0.08, 0.05, d + 0.1, 0.02, 1), neon, { pos: [s * (w / 2 + 0.03), 0.0, 0], static: true, cast: false })); }
  if (h > 2.5 && it.underside !== false) { const grid = mat('textured', 0xb8bcc4, { kind: 'tiles', repeat: 3, rough: 0.5 }); g.add(mesh(geo('rbox', w * 0.96, 0.3, d * 0.96, 0.05, 2), grid, { pos: [0, -h + 0.15, 0], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('ml_round', (it) => {
  const g = new THREE.Group(); const r = it.r, h = it.h || 1;
  g.add(mesh(geo('cyl', r, r * 0.96, h, 56), mlMat.wall(it.sideColor || MALL_COLORS.floor2), { pos: [0, -h / 2, 0], static: true }));
  const top = mesh(geo('cyl', r + 0.03, r + 0.03, 0.2, 56), mlMat.gloss(it.topColor), { pos: [0, -0.08, 0], static: false }); top.userData.ssr = true; g.add(top);
  g.add(mesh(geo('torus', r + 0.04, 0.05, 8, 80), mlMat.neon(it.neon || MALL_COLORS.cyan, 1.4), { pos: [0, 0.0, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('ml_wall', (it) => {
  const g = new THREE.Group(); const w = it.w, h = it.h, d = it.d;
  g.add(mesh(geo('rbox', w, h, d, 0.04, 2), it.glass ? mlMat.glass() : mlMat.wall(it.color), { pos: [0, h / 2, 0], static: !it.glass, cast: !it.glass }));
  const rail = w >= d ? geo('rbox', w, 0.06, Math.min(d + 0.04, 0.16), 0.02, 2) : geo('rbox', Math.min(w + 0.04, 0.16), 0.06, d, 0.02, 2);
  g.add(mesh(rail, it.glass ? mlMat.chrome() : mlMat.neon(it.neon || MALL_COLORS.pink, 1.3), { pos: [0, h + 0.03, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('ml_pillar', (it) => {
  const g = new THREE.Group(); const h = it.h || 6, r = it.r || 0.4;
  g.add(mesh(geo('cyl', r, r * 1.05, h, 24), mlMat.wall(0xe8e6ea), { pos: [0, h / 2, 0], static: true }));
  for (const y of [0.3, h - 0.3]) g.add(mesh(geo('torus', r + 0.03, 0.05, 8, 32), mlMat.neon(it.neon || MALL_COLORS.cyan, 1.4), { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', r + 0.2, r + 0.25, 0.3, 24), mlMat.chrome(), { pos: [0, 0.15, 0], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});
// shopfront: glass front, awning, neon shape sign; faces local +z
registerScenery('ml_shop', (it) => {
  const g = new THREE.Group(); const w = it.w || 8, h = it.h || 4.2, d = it.d || 5; const c = it.color || 0xf0eef0;
  g.add(mesh(geo('rbox', w, h, d, 0.08, 3), mlMat.wall(c), { pos: [0, h / 2, -0.2], static: true }));
  g.add(mesh(geo('rbox', w * 0.8, h * 0.62, 0.12, 0.03, 2), mlMat.glass(), { pos: [0, h * 0.36, d / 2 - 0.1], static: false, cast: false }));
  g.add(mesh(geo('rbox', w * 0.84, 0.14, 0.2, 0.03, 2), mlMat.dark(), { pos: [0, h * 0.68, d / 2 - 0.1], static: true, cast: false }));
  const awn = mesh(geo('rbox', w * 0.9, 0.12, 1.4, 0.04, 2), mat('plastic', it.awning || MALL_COLORS.pink, { rough: 0.5 }), { pos: [0, h * 0.72, d / 2 + 0.6], rot: [0.25, 0, 0], static: true }); g.add(awn);
  const sign = mlShape(it.shape || 'ring', it.neon || MALL_COLORS.cyan, 0.55); sign.position.set(0, h * 0.86, d / 2 + 0.08); g.add(sign);
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.2, 0.05, 0.3, 0.02, 1), mlMat.neon(it.neon || MALL_COLORS.cyan, 1.2), { pos: [s * w * 0.35, h - 0.1, d / 2 - 0.05], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// hanging / standing neon sign (shape only)
registerScenery('ml_sign', (it) => {
  const g = new THREE.Group(); const h = it.h || 3; const sign = mlShape(it.shape || 'star', it.color || MALL_COLORS.pink, it.s || 0.5);
  if (it.hang) { g.add(mesh(geo('cyl', 0.03, 0.03, 1.2, 6), mlMat.chrome(), { pos: [0, h + 0.6, 0], static: true, cast: false })); sign.position.y = h; }
  else { g.add(mesh(geo('cyl', 0.05, 0.07, h, 8), mlMat.chrome(), { pos: [0, h / 2, 0], static: true })); sign.position.y = h + 0.6; g.add(mesh(geo('rbox', 0.9, 0.08, 0.2, 0.03, 2), mlMat.dark(), { pos: [0, h - 0.05, 0], static: true, cast: false })); }
  g.add(sign); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// giant coffee cup used as a round platform (it.r, it.h from the round kind; the walkable top is the foam)
registerScenery('ml_cup', (it) => {
  const g = new THREE.Group(); const r = it.r, h = it.h || 2; const cupM = mat('ceramic', it.color || 0xffffff, { rough: 0.15 }); const band = mat('plastic', it.band || MALL_COLORS.orange, { rough: 0.35 });
  g.add(mesh(geo('cyl', r, r * 0.78, h, 40), cupM, { pos: [0, -h / 2, 0], static: true }));
  g.add(mesh(geo('torus', r * 0.98, 0.1, 8, 40), band, { pos: [0, -h * 0.45, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', r * 0.96, r * 0.96, 0.12, 40), mat('plastic', 0xfff3e0, { rough: 0.6, sheen: 0.6 }), { pos: [0, -0.06, 0], static: true }));
  g.add(mesh(geo('torus', r * 0.45, 0.14, 10, 24), mat('plastic', 0x8b5a2b, { rough: 0.5 }), { pos: [r * 1.0 + 0.1, -h * 0.5, 0], rot: [0, 0, 0], static: true }));
  g.add(mesh(geo('cyl', r * 1.25, r * 1.3, 0.14, 48), cupM, { pos: [0, -h - 0.07, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('ml_plant', (it) => {
  const g = new THREE.Group(); const r = new RNG(M.hash('pl' + it.x + ',' + it.z)); const s = it.s || 1;
  g.add(mesh(geo('cyl', 0.5 * s, 0.4 * s, 0.7 * s, 20), mat('plastic', it.pot || 0xe8e6ea, { rough: 0.4 }), { pos: [0, 0.35 * s, 0], static: true }));
  const leaf = mat('plastic', 0x4fae4a, { rough: 0.55, sheen: 0.5 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; g.add(mesh(geo('sphere', 0.32 * s, 14), leaf, { pos: [Math.cos(a) * 0.35 * s, 0.9 * s + r.range(0, 0.3), Math.sin(a) * 0.35 * s], scale: [1.6, 0.5, 0.9], rot: [0, -a, 0.5], static: true, cast: false })); }
  g.add(mesh(geo('sphere', 0.3 * s, 14), leaf, { pos: [0, 1.25 * s, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('ml_bench', (it) => {
  const g = new THREE.Group(); const len = it.len || 2.4;
  g.add(mesh(geo('rbox', len, 0.1, 0.6, 0.03, 2), mat('textured', 0xd9a066, { kind: 'planks', repeat: 1 }), { pos: [0, 0.5, 0], static: true }));
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.1, 0.5, 0.5, 0.02, 1), mlMat.chrome(), { pos: [s * (len / 2 - 0.2), 0.25, 0], static: true }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// skylight frame high above a floor: glass panes in a chrome grid (the god rays come from the theme)
registerScenery('ml_skylight', (it) => {
  const g = new THREE.Group(); const w = it.w || 10, d = it.d || 10, h = it.h || 9;
  g.add(mesh(geo('rbox', w, 0.1, d, 0.02, 1), mlMat.glass(), { pos: [0, h, 0], static: false, cast: false, receive: false }));
  const n = Math.max(2, Math.round(w / 2.5)); for (let i = 0; i <= n; i++) g.add(mesh(geo('rbox', 0.12, 0.18, d, 0.02, 1), mlMat.chrome(), { pos: [-w / 2 + (i / n) * w, h, 0], static: true, cast: false }));
  const m2 = Math.max(2, Math.round(d / 2.5)); for (let i = 0; i <= m2; i++) g.add(mesh(geo('rbox', w, 0.18, 0.12, 0.02, 1), mlMat.chrome(), { pos: [0, h, -d / 2 + (i / m2) * d], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// the sky dome over the roof arena: a glass half-sphere with ribs and a neon crown
registerScenery('ml_dome', (it) => {
  const g = new THREE.Group(); const r = it.r || 14; const glass = mlMat.glass(); glass.side = THREE.DoubleSide;
  g.add(mesh(new THREE.SphereGeometry(r, 48, 24, 0, M.TAU, 0, Math.PI / 2), glass, { static: false, cast: false, receive: false }));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI; const rib = mesh(geo('torus', r + 0.05, 0.1, 8, 64), mlMat.chrome(), { static: true, cast: false }); rib.rotation.y = a; rib.rotation.x = 0; rib.rotation.set(0, a, 0); rib.rotateX(Math.PI / 2); rib.rotation.z = 0; g.add(rib); }
  g.add(mesh(geo('torus', r * 0.25, 0.08, 8, 40), mlMat.neon(MALL_COLORS.pink, 2), { pos: [0, r * 0.97, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('torus', r + 0.1, 0.12, 8, 80), mlMat.neon(MALL_COLORS.cyan, 1.6), { pos: [0, 0.1, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// arcade cabinet with a glowing screen and a joystick
registerScenery('ml_cabinet', (it) => {
  const g = new THREE.Group(); const c = it.color || MALL_COLORS.violet;
  g.add(mesh(geo('rbox', 1.1, 2.0, 0.9, 0.06, 3), mat('plastic', c, { rough: 0.35, clearcoat: 1 }), { pos: [0, 1.0, 0], static: true }));
  g.add(mesh(geo('rbox', 0.9, 0.7, 0.08, 0.03, 2), mlMat.neon(it.screen || MALL_COLORS.cyan, 1.2), { pos: [0, 1.45, 0.45], rot: [-0.25, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('rbox', 0.9, 0.3, 0.4, 0.03, 2), mlMat.dark(), { pos: [0, 0.95, 0.5], static: true, cast: false })); g.add(mesh(geo('sphere', 0.08, 10), mat('plastic', 0xff3b5c, { rough: 0.3 }), { pos: [-0.2, 1.2, 0.55], static: true, cast: false })); g.add(mesh(geo('cyl', 0.02, 0.02, 0.2, 6), mlMat.chrome(), { pos: [-0.2, 1.1, 0.55], static: true, cast: false }));
  g.add(mesh(geo('rbox', 1.1, 0.25, 0.6, 0.04, 2), mlMat.neon(c, 1.0), { pos: [0, 2.1, 0.1], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// bookshelf block (deck kind): the walkable top is the shelf top; rows of coloured book boxes on the front faces
registerScenery('ml_shelf', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 1; const wood = mat('textured', 0xb98a52, { kind: 'wood', repeat: 1, rough: 0.6 }); const r = new RNG(M.hash('bs' + it.x + ',' + it.z));
  g.add(mesh(geo('rbox', w, h, d, 0.04, 2), wood, { pos: [0, -h / 2, 0], static: true }));
  const cols = [0xff5c5c, 0x4fa3ff, 0xffd34d, 0x7dde6a, 0xc77dff, 0xff9d5c]; const rows = Math.max(1, Math.floor(h / 0.9));
  for (const s of [-1, 1]) for (let ry = 0; ry < rows; ry++) { let x = -w / 2 + 0.15; while (x < w / 2 - 0.3) { const bw = r.range(0.14, 0.3), bh = r.range(0.5, 0.75); g.add(mesh(geo('rbox', bw, bh, 0.5, 0.02, 1), mat('plastic', r.pick(cols), { rough: 0.5 }), { pos: [x + bw / 2, -h + 0.1 + ry * 0.9 + bh / 2, s * (d / 2 - 0.2)], static: true, cast: false })); x += bw + 0.04; } }
  g.add(mesh(geo('rbox', w + 0.04, 0.06, 0.1, 0.02, 1), mlMat.neon(it.neon || MALL_COLORS.orange, 1.0), { pos: [0, 0.02, d / 2], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// shoe box (deck kind): a lidded box with a stripe and a neon shape logo
registerScenery('ml_box', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 1; const c = it.color || [0xff8fc8, 0x9fd8ff, 0xfff0a0, 0xb6ff5c][M.hash('bx' + it.x + ',' + it.z) % 4];
  g.add(mesh(geo('rbox', w, h, d, 0.06, 3), mat('plastic', c, { rough: 0.5 }), { pos: [0, -h / 2, 0], static: true }));
  g.add(mesh(geo('rbox', w + 0.1, 0.18, d + 0.1, 0.04, 2), mat('plastic', 0xffffff, { rough: 0.45 }), { pos: [0, -0.09, 0], static: true }));
  const logo = mlShape(it.shape || 'star', it.neon || MALL_COLORS.pink, 0.25); logo.position.set(0, -h / 2, d / 2 + 0.03); g.add(logo);
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// the ball pit filling: coloured balls packed on the pit floor (visual only)
registerScenery('ml_ballpit', (it) => {
  const g = new THREE.Group(); const w = it.w || 8, d = it.d || 8; const r = new RNG(M.hash('bp' + it.x + ',' + it.z)); const cols = [0xff5c5c, 0x4fa3ff, 0xffd34d, 0x7dde6a, 0xff8fc8];
  const mats = cols.map(c => mat('plastic', c, { rough: 0.3, clearcoat: 1 })); const n = Math.round(w * d * 1.6);
  for (let i = 0; i < n; i++) g.add(mesh(geo('sphere', 0.32, 12), mats[i % mats.length], { pos: [r.range(-w / 2 + 0.3, w / 2 - 0.3), 0.3 + r.range(0, 0.35), r.range(-d / 2 + 0.3, d / 2 - 0.3)], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// glass railing with chrome posts (decor along balcony edges)
registerScenery('ml_rail', (it) => {
  const g = new THREE.Group(); const len = it.len || 4; const n = Math.max(2, Math.round(len / 1.5));
  for (let i = 0; i <= n; i++) g.add(mesh(geo('cyl', 0.04, 0.04, 1.0, 8), mlMat.chrome(), { pos: [-len / 2 + (i / n) * len, 0.5, 0], static: true }));
  g.add(mesh(geo('rbox', len, 0.06, 0.06, 0.02, 1), mlMat.chrome(), { pos: [0, 1.0, 0], static: true, cast: false })); g.add(mesh(geo('rbox', len, 0.8, 0.04, 0.02, 1), mlMat.glass(), { pos: [0, 0.5, 0], static: false, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// food court table with stools and a tray of round treats
registerScenery('ml_table', (it) => {
  const g = new THREE.Group(); g.add(mesh(geo('cyl', 0.9, 0.9, 0.08, 28), mat('plastic', 0xffffff, { rough: 0.3 }), { pos: [0, 0.75, 0], static: true })); g.add(mesh(geo('cyl', 0.06, 0.1, 0.75, 10), mlMat.chrome(), { pos: [0, 0.37, 0], static: true }));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU; g.add(mesh(geo('cyl', 0.28, 0.28, 0.1, 16), mat('plastic', it.color || MALL_COLORS.orange, { rough: 0.4 }), { pos: [Math.cos(a) * 1.3, 0.45, Math.sin(a) * 1.3], static: true })); g.add(mesh(geo('cyl', 0.04, 0.05, 0.45, 8), mlMat.chrome(), { pos: [Math.cos(a) * 1.3, 0.22, Math.sin(a) * 1.3], static: true })); }
  g.add(mesh(geo('torus', 0.22, 0.1, 10, 24), mat('plastic', 0xffb86b, { rough: 0.5 }), { pos: [0.2, 0.9, 0.1], rot: [Math.PI / 2, 0, 0], static: true, cast: false })); g.add(mesh(geo('cyl', 0.14, 0.12, 0.3, 14), mat('plastic', 0xff8fc8, { rough: 0.3 }), { pos: [-0.35, 0.95, -0.2], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// sports store bits: a basketball hoop and a rack of balls
registerScenery('ml_hoop', (it) => {
  const g = new THREE.Group(); const h = it.h || 3.2;
  g.add(mesh(geo('cyl', 0.06, 0.08, h, 10), mlMat.chrome(), { pos: [0, h / 2, 0], static: true })); g.add(mesh(geo('rbox', 1.6, 1.1, 0.08, 0.03, 2), mlMat.glass(), { pos: [0, h - 0.2, 0.3], static: false, cast: false }));
  g.add(mesh(geo('torus', 0.4, 0.04, 8, 24), mat('plastic', 0xff6a1a, { rough: 0.4 }), { pos: [0, h - 0.55, 0.75], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('ml_balls', (it) => {
  const g = new THREE.Group(); const cols = [0xff6a1a, 0xffffff, 0x4fa3ff, 0xffd34d]; const r = new RNG(M.hash('sb' + it.x));
  g.add(mesh(geo('rbox', 1.8, 0.5, 1.0, 0.04, 2), mlMat.dark(), { pos: [0, 0.25, 0], static: true }));
  for (let i = 0; i < 6; i++) g.add(mesh(geo('sphere', 0.26, 14), mat('plastic', cols[i % 4], { rough: 0.5 }), { pos: [-0.6 + (i % 3) * 0.6, 0.75 + Math.floor(i / 3) * 0.5, -0.2 + Math.floor(i / 3) * 0.3], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ── mall looks for the shared mechanics ──
// climbing wall: a holds panel instead of rungs (the ladder entity, same collider and controls)
registerLook('ladder', 'wall', (d) => {
  const g = new THREE.Group(); const h = d.h || 4; const r = new RNG(M.hash('cw' + d.id)); const cols = [0xff5c5c, 0x4fa3ff, 0xffd34d, 0x7dde6a, 0xff8fc8];
  g.add(mesh(geo('rbox', 1.4, h + 0.2, 0.16, 0.03, 2), mat('textured', 0xd8dde8, { kind: 'noise', repeat: 2, rough: 0.8 }), { pos: [0, h / 2, 0.06] }));
  for (let i = 0; i < Math.round(h * 3); i++) g.add(mesh(geo('sphere', r.range(0.09, 0.14), 10), mat('plastic', r.pick(cols), { rough: 0.5 }), { pos: [r.range(-0.55, 0.55), 0.3 + (i / Math.round(h * 3)) * (h - 0.4), 0.2], scale: [1, 0.8, 0.6], cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.08, h + 0.2, 0.06, 0.02, 1), mlMat.neon(MALL_COLORS.lime, 1.4), { pos: [s * 0.74, h / 2, 0.14], cast: false }));
  return g;
});
// glass lift: a glowing glass box with a chrome frame
registerLook('lift', 'glass', (d) => {
  const g = new THREE.Group(); const w = d.w || 3, dd = d.d || 3, h = d.h || 0.5; const hh = 2.9;
  g.add(mesh(geo('rbox', w, h, dd, 0.08, 3), mlMat.chrome(), { pos: [0, -h / 2, 0] })); const top = mesh(geo('rbox', w * 0.96, 0.06, dd * 0.96, 0.03, 2), mlMat.gloss(0xeef2ff), { pos: [0, 0, 0] }); top.userData.ssr = true; g.add(top);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(geo('cyl', 0.06, 0.06, hh, 10), mlMat.chrome(), { pos: [x * (w / 2 - 0.1), hh / 2, z * (dd / 2 - 0.1)] }));
  for (const s of [-1, 1]) { g.add(mesh(geo('rbox', w - 0.2, hh - 0.3, 0.05, 0.02, 1), mlMat.glass(), { pos: [0, hh / 2, s * (dd / 2 - 0.1)], cast: false })); if (s < 0) g.add(mesh(geo('rbox', 0.05, hh - 0.3, dd - 0.2, 0.02, 1), mlMat.glass(), { pos: [-(w / 2 - 0.1), hh / 2, 0], cast: false })); }
  g.add(mesh(geo('rbox', w, 0.12, dd, 0.03, 2), mlMat.chrome(), { pos: [0, hh, 0] })); g.add(mesh(geo('rbox', w * 0.9, 0.05, 0.08, 0.02, 1), mlMat.neon(MALL_COLORS.pink, 1.6), { pos: [0, hh + 0.08, 0], cast: false }));
  return g;
});
// shopping-cart ride: chrome rails along the curve and the cart itself (userData.cart, animated by ECart)
registerLook('slide', 'cart', (d, curve) => {
  const g = new THREE.Group(); const w = d.w || 1.8; const n = Math.max(10, Math.round(curve.getLength() / 0.7)); const railM = mlMat.chrome(); const neon = mlMat.neon(MALL_COLORS.lime, 1.2);
  for (let i = 0; i < n; i++) { const a = curve.getPointAt(i / n), b = curve.getPointAt((i + 1) / n); const mid = a.clone().add(b).multiplyScalar(0.5); const len = a.distanceTo(b) + 0.06; const seg = new THREE.Group(); seg.position.copy(mid); seg.lookAt(b);
    for (const s of [-1, 1]) seg.add(mesh(geo('rbox', 0.1, 0.1, len, 0.03, 1), railM, { pos: [s * w * 0.4, -0.12, 0] })); seg.add(mesh(geo('rbox', w * 0.9, 0.06, len, 0.02, 1), mat('textured', 0x6a7390, { kind: 'brushed', repeat: 1, rough: 0.4 }), { pos: [0, -0.2, 0], cast: false }));
    if (i % 2 === 0) seg.add(mesh(geo('rbox', 0.06, 0.04, len, 0.01, 1), neon, { pos: [0, -0.16, 0], cast: false }));
    if (i % 4 === 0 && mid.y - (d.base === undefined ? mid.y - 2 : d.base) > 0.4) seg.add(mesh(geo('cyl', 0.08, 0.1, mid.y - (d.base === undefined ? mid.y - 2 : d.base), 8), railM, { pos: [0, -(mid.y - (d.base === undefined ? mid.y - 2 : d.base)) / 2 - 0.2, 0] }));
    g.add(seg); }
  const cart = new THREE.Group(); const wire = mat('metal', 0xd0d6e0, { rough: 0.3, metalness: 0.9 }); cart.userData.wheels = [];
  cart.add(mesh(geo('rbox', 1.1, 0.08, 1.3, 0.02, 1), wire, { pos: [0, 0.3, 0] })); for (const s of [-1, 1]) { cart.add(mesh(geo('rbox', 0.06, 0.7, 1.3, 0.02, 1), wire, { pos: [s * 0.55, 0.65, 0] })); cart.add(mesh(geo('rbox', 1.1, 0.7, 0.06, 0.02, 1), wire, { pos: [0, 0.65, s * 0.65] })); }
  cart.add(mesh(geo('cyl', 0.04, 0.04, 1.2, 8), mat('plastic', 0xff3b5c, { rough: 0.4 }), { pos: [0, 1.05, -0.75], rot: [0, 0, Math.PI / 2] }));
  for (const [x, z] of [[-0.45, -0.5], [0.45, -0.5], [-0.45, 0.5], [0.45, 0.5]]) { const wh = mesh(geo('cyl', 0.12, 0.12, 0.08, 12), mlMat.dark(), { pos: [x, 0.12, z], rot: [0, 0, Math.PI / 2] }); cart.add(wh); cart.userData.wheels.push(wh); }
  g.add(cart); g.userData.cart = cart; return g;
});
// neon gate: glowing pillars with a low beam (userData.beam / lamps, as the laser entity expects)
registerLook('laser', 'neon', (d, span) => {
  const g = new THREE.Group(); const h = d.beamHeight || CONFIG.space.beamHeight; g.userData.lamps = [];
  for (const s of [-1, 1]) { g.add(mesh(geo('rbox', 0.4, 1.6, 0.4, 0.08, 3), mlMat.dark(), { pos: [s * span / 2, 0.8, 0] })); g.add(mesh(geo('rbox', 0.44, 0.08, 0.44, 0.02, 2), mlMat.neon(MALL_COLORS.cyan, 1.5), { pos: [s * span / 2, 1.3, 0], cast: false })); const lamp = mesh(geo('sphere', 0.14, 14), mat('neon', MALL_COLORS.pink, { intensity: 1.5, unique: true }), { pos: [s * (span / 2 - 0.22), h, 0], cast: false }); g.add(lamp); g.userData.lamps.push(lamp); }
  g.add(mesh(geo('rbox', span - 0.4, 0.02, 0.5, 0.01, 2), mat('plastic', 0x3a1a4a, { rough: 0.6, emissive: MALL_COLORS.pink, emissiveIntensity: 0.25 }), { pos: [0, 0.011, 0], cast: false }));
  const beam = mesh(geo('cyl', 0.06, 0.06, span - 0.44, 10), mat('neon', MALL_COLORS.pink, { intensity: 3.5, unique: true }), { pos: [0, h, 0], rot: [0, 0, Math.PI / 2], cast: false }); g.add(beam); g.userData.beam = beam;
  return g;
});
registerLook('escalator', 'mall', (d) => buildEscalatorDefault(d, { neon: MALL_COLORS.cyan, skirt: mlMat.chrome(), rail: mat('plastic', 0x262c48, { rough: 0.4 }) }));
// a big soft play ball that sinks under Leo (sinker look)
registerLook('sinker', 'ball', (d) => {
  const g = new THREE.Group(); const r = d.r || 1.2; const c = d.color || 0xff5c5c;
  g.add(mesh(geo('sphere', r, 32), mat('plastic', c, { rough: 0.35, clearcoat: 1 }), { pos: [0, -r * 0.55, 0], scale: [1, 0.55, 1] }));
  g.add(mesh(geo('torus', r * 0.98, 0.06, 8, 40), mat('plastic', 0xffffff, { rough: 0.3 }), { pos: [0, -r * 0.55, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  return g;
});
// floating display table (mover look): a glass disc with a neon underglow
registerLook('lift', 'table', (d) => {
  const g = new THREE.Group(); const w = d.w || 3, dd = d.d || 3, h = d.h || 0.5;
  g.add(mesh(geo('rbox', w, h, dd, 0.15, 3), mlMat.chrome(), { pos: [0, -h / 2, 0] })); const top = mesh(geo('rbox', w * 0.94, 0.08, dd * 0.94, 0.04, 2), mlMat.gloss(0xf4f6ff), { pos: [0, 0, 0] }); top.userData.ssr = true; g.add(top);
  g.add(mesh(geo('rbox', w * 0.8, 0.06, dd * 0.8, 0.02, 2), mlMat.neon(MALL_COLORS.violet, 1.8), { pos: [0, -h - 0.02, 0], cast: false }));
  return g;
});
