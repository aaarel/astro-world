// ───────────────────────────────────────────────────────────────────────────
// 03j_models_wonder.js — World 17 · Wonderland kit: glossy checkerboard floors (SSR-flagged),
// the hollow stump, the rabbit-hole shelves / clocks / cupboards, the hall of doors, the long
// tea table with teapots and cups, mushroom caps, the rook tower, chess pieces, hedges with
// glowing roses, the throne and floating lanterns; plus looks for the rook / spoon ladders,
// pouf sinkers and spinning saucers. Original designs only (public-domain source: Carroll, 1865).
// ───────────────────────────────────────────────────────────────────────────
const WONDER_COLORS = { violet: 0x7a4ad8, teal: 0x3fc8b8, pink: 0xff5ce1, gold: 0xffd34d, wood: 0x6b4a2b, cream: 0xf4f0e6, check: 0x5a3a9a, red: 0xd03a4a, mush: 0xff5c5c, hedge: 0x2f7a3a };
const wlMat = {
  gloss: (c = WONDER_COLORS.cream, c2 = WONDER_COLORS.check, repeat = 3) => mat('textured', c, { kind: 'checker', color2: c2, repeat, rough: 0.14, clearcoat: 1 }),
  wood: (c = WONDER_COLORS.wood) => mat('textured', c, { kind: 'wood', repeat: 1, rough: 0.6 }),
  panel: () => mat('textured', 0x8a6a4a, { kind: 'planks', repeat: 2, rough: 0.7 }),
  neon: (c = WONDER_COLORS.teal, i = 1.6) => mat('neon', c, { intensity: i }),
  brass: () => mat('metal', 0xd8a030, { rough: 0.3, metalness: 0.9 }),
  china: (c = 0xffffff) => mat('ceramic', c, { rough: 0.15 }),
  hedge: () => mat('textured', WONDER_COLORS.hedge, { kind: 'leaves', repeat: 2, rough: 0.8 }),
};
function wlFloorSlab(w, d, y, c, c2) { const m = mesh(geo('rbox', w, 0.2, d, 0.06, 2), wlMat.gloss(c, c2, [Math.max(0.5, w / 8), Math.max(0.5, d / 8)]), { pos: [0, y, 0], static: false }); m.userData.ssr = true; return m; }

// ── floors and walls ──
registerScenery('wl_deck', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 1;
  g.add(mesh(geo('rbox', w, h, d, Math.min(0.2, h * 0.3), 3), mat('textured', it.sideColor || 0x6a4a9a, { kind: 'wall', repeat: 2, rough: 0.8 }), { pos: [0, -h / 2, 0], static: true }));
  g.add(wlFloorSlab(w + 0.06, d + 0.06, -0.08, it.topColor, it.topColor2));
  if (it.trim !== false) for (const s of [-1, 1]) { g.add(mesh(geo('rbox', w + 0.1, 0.05, 0.08, 0.02, 1), wlMat.neon(it.neon || WONDER_COLORS.teal, 1.2), { pos: [0, 0.0, s * (d / 2 + 0.03)], static: true, cast: false })); g.add(mesh(geo('rbox', 0.08, 0.05, d + 0.1, 0.02, 1), wlMat.neon(it.neon || WONDER_COLORS.teal, 1.2), { pos: [s * (w / 2 + 0.03), 0.0, 0], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('wl_round', (it) => {
  const g = new THREE.Group(); const r = it.r, h = it.h || 1;
  g.add(mesh(geo('cyl', r, r * 0.96, h, 56), mat('textured', it.sideColor || 0x6a4a9a, { kind: 'wall', repeat: 2, rough: 0.8 }), { pos: [0, -h / 2, 0], static: true }));
  const top = mesh(geo('cyl', r + 0.03, r + 0.03, 0.2, 56), wlMat.gloss(it.topColor, it.topColor2), { pos: [0, -0.08, 0], static: false }); top.userData.ssr = true; g.add(top);
  g.add(mesh(geo('torus', r + 0.04, 0.05, 8, 80), wlMat.neon(it.neon || WONDER_COLORS.pink, 1.3), { pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('wl_wall', (it) => {
  const g = new THREE.Group(); const w = it.w, h = it.h, d = it.d; const along = w >= d;
  g.add(mesh(geo('rbox', w, h, d, 0.04, 2), it.hedge ? wlMat.hedge() : wlMat.panel(), { pos: [0, h / 2, 0], static: true }));
  if (it.hedge) { const rose = wlMat.neon(WONDER_COLORS.pink, 1.4); const n = Math.max(1, Math.floor((along ? w : d) / 1.6)); const rr = new RNG(M.hash('rs' + it.x + ',' + it.z)); for (let i = 0; i < n; i++) { const p = -(along ? w : d) / 2 + (i + 0.5) * (along ? w : d) / n; g.add(mesh(geo('sphere', 0.12, 8), rose, { pos: [along ? p : rr.range(-d / 2, d / 2), rr.range(h * 0.4, h * 0.9), along ? rr.range(-d / 2, d / 2) : p], static: true, cast: false })); } }
  else g.add(mesh(along ? geo('rbox', w, 0.08, d + 0.04, 0.02, 1) : geo('rbox', w + 0.04, 0.08, d, 0.02, 1), wlMat.wood(0x4a3220), { pos: [0, h + 0.04, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('wl_hedgeseg', (it) => { const g = new THREE.Group(); const len = it.len || 1.7; g.add(mesh(geo('rbox', len + 0.05, 1.1, 0.5, 0.1, 2), wlMat.hedge(), { pos: [0, 0.55, 0], static: true })); g.add(mesh(geo('sphere', 0.12, 8), wlMat.neon(WONDER_COLORS.pink, 1.4), { pos: [0, 0.9, 0.2], static: true, cast: false })); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g; });

// ── the rabbit hole ──
// hollow stump: bark ring around the hole, roots, a glowing inside (the rim colliders come from the level)
registerScenery('wl_stump', (it) => {
  const g = new THREE.Group(); const r = it.r || 2.4, h = it.h || 1.2; const bark = mat('textured', 0x6b4a2b, { kind: 'wood', repeat: 3, rough: 0.9 });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.5, r + 0.9, h, 32, 1, true), bark); ring.position.y = h / 2; ring.material.side = THREE.DoubleSide; ring.userData.static = true; g.add(ring);
  g.add(mesh(geo('torus', r + 0.25, 0.3, 10, 40), bark, { pos: [0, h, 0], rot: [Math.PI / 2, 0, 0], static: true }));
  g.add(mesh(geo('torus', r - 0.1, 0.08, 8, 40), wlMat.neon(WONDER_COLORS.teal, 1.5), { pos: [0, h - 0.1, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  for (let i = 0; i < 5; i++) { const a = (i / 5) * M.TAU + 0.3; g.add(mesh(geo('sphere', 0.5, 12), bark, { pos: [Math.cos(a) * (r + 0.9), 0.2, Math.sin(a) * (r + 0.9)], scale: [1.6, 0.5, 0.8], rot: [0, -a, 0], static: true })); }
  g.position.set(it.x, it.y, it.z); return g;
});
// a wall shelf with jars and books (protrudes from a wall; decor only); faces local +z
registerScenery('wl_shelf', (it) => {
  const g = new THREE.Group(); const w = it.w || 2.2; const rr = new RNG(M.hash('sh' + it.x + ',' + it.y + ',' + it.z)); const cols = [0xff6b8a, 0xffd34d, 0x66e6ff, 0xb6ff5c, 0xc77dff];
  g.add(mesh(geo('rbox', w, 0.08, 0.5, 0.02, 1), wlMat.wood(), { pos: [0, 0, 0.25], static: true }));
  let x = -w / 2 + 0.2; while (x < w / 2 - 0.3) { if (rr.chance(0.5)) { const jr = rr.range(0.12, 0.2); g.add(mesh(geo('cyl', jr, jr, rr.range(0.3, 0.5), 12), mat('glass', rr.pick(cols), { unique: false }), { pos: [x + jr, 0.25, 0.25], static: false, cast: false })); x += jr * 2 + 0.1; } else { const bw = rr.range(0.1, 0.2); g.add(mesh(geo('rbox', bw, rr.range(0.35, 0.55), 0.3, 0.01, 1), mat('plastic', rr.pick(cols), { rough: 0.6 }), { pos: [x + bw / 2, 0.25, 0.22], static: true, cast: false })); x += bw + 0.04; } }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('wl_clock', (it) => {
  const g = new THREE.Group(); const r = it.r || 0.8; g.add(mesh(geo('cyl', r, r, 0.12, 32), wlMat.brass(), { rot: [Math.PI / 2, 0, 0], static: true })); g.add(mesh(geo('cyl', r * 0.88, r * 0.88, 0.04, 32), wlMat.china(0xfff6e0), { pos: [0, 0, 0.06], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * M.TAU; g.add(mesh(geo('rbox', 0.05, i % 3 === 0 ? 0.18 : 0.1, 0.03, 0.01, 1), mat('plastic', 0x1a1a2a), { pos: [Math.sin(a) * r * 0.74, Math.cos(a) * r * 0.74, 0.09], rot: [0, 0, -a], static: true, cast: false })); }
  const hand = mat('plastic', 0x1a1a2a); g.add(mesh(geo('rbox', 0.06, r * 0.6, 0.03, 0.01, 1), hand, { pos: [Math.sin(it.a1 || 0.8) * r * 0.3, Math.cos(it.a1 || 0.8) * r * 0.3, 0.11], rot: [0, 0, -(it.a1 || 0.8)], static: true, cast: false })); g.add(mesh(geo('rbox', 0.05, r * 0.45, 0.03, 0.01, 1), hand, { pos: [Math.sin(it.a2 || 2.6) * r * 0.22, Math.cos(it.a2 || 2.6) * r * 0.22, 0.12], rot: [0, 0, -(it.a2 || 2.6)], static: true, cast: false }));
  g.add(mesh(geo('torus', r + 0.03, 0.04, 8, 40), wlMat.neon(WONDER_COLORS.gold, 1.2), { static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('wl_cupboard', (it) => {
  const g = new THREE.Group(); const w = it.w || 1.6, h = it.h || 2.2; g.add(mesh(geo('rbox', w, h, 0.6, 0.04, 2), wlMat.wood(it.color || 0x7a4a9a), { pos: [0, h / 2, 0.3], static: true }));
  for (const s of [-1, 1]) { g.add(mesh(geo('rbox', w / 2 - 0.06, h - 0.2, 0.06, 0.02, 1), wlMat.wood(it.color2 || 0x9a6ab8), { pos: [s * w / 4, h / 2, 0.62], static: true, cast: false })); g.add(mesh(geo('sphere', 0.05, 8), wlMat.brass(), { pos: [s * 0.08, h / 2, 0.68], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// a door of any size in a frame with a glowing keyhole; faces local +z (decor only)
registerScenery('wl_door', (it) => {
  const g = new THREE.Group(); const w = it.w || 1.2, h = it.h || 2.4; const door = wlMat.wood(it.color || 0x8a4a2a); const frame = wlMat.wood(0x4a3220);
  g.add(mesh(geo('rbox', w, h, 0.12, 0.03, 2), door, { pos: [0, h / 2, 0], static: true })); g.add(mesh(geo('cyl', w / 2, w / 2, 0.12, 20), door, { pos: [0, h, 0], rot: [Math.PI / 2, 0, 0], static: true }));
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.12, h, 0.2, 0.02, 1), frame, { pos: [s * (w / 2 + 0.06), h / 2, 0], static: true }));
  g.add(mesh(new THREE.TorusGeometry(w / 2 + 0.06, 0.06, 8, 24, Math.PI), frame, { pos: [0, h, 0], static: true }));
  g.add(mesh(geo('sphere', Math.min(0.1, w * 0.08), 8), wlMat.brass(), { pos: [w * 0.3, h * 0.45, 0.1], static: true, cast: false })); g.add(mesh(geo('rbox', Math.min(0.08, w * 0.06), Math.min(0.14, w * 0.1), 0.04, 0.01, 1), wlMat.neon(WONDER_COLORS.gold, 1.8), { pos: [w * 0.3, h * 0.35, 0.08], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// floating lantern (neon)
registerScenery('wl_lamp', (it) => { const g = new THREE.Group(); const c = it.color || WONDER_COLORS.teal; g.add(mesh(geo('rbox', 0.5, 0.7, 0.5, 0.06, 2), mat('glass', c, { unique: false }), { static: false, cast: false })); g.add(mesh(geo('sphere', 0.14, 10), wlMat.neon(c, 2.5), { static: true, cast: false })); g.add(mesh(geo('cyl', 0.02, 0.02, (it.drop || 1.5), 6), wlMat.brass(), { pos: [0, (it.drop || 1.5) / 2 + 0.35, 0], static: true, cast: false })); g.position.set(it.x, it.y, it.z); return g; });

// ── tea party and forest ──
// long table (deck kind): a checkered cloth top on turned legs
registerScenery('wl_table', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 4;
  g.add(mesh(geo('rbox', w + 0.3, 0.4, d + 0.3, 0.08, 3), wlMat.wood(), { pos: [0, -0.2, 0], static: true }));
  const cloth = mesh(geo('rbox', w + 0.4, 0.06, d + 0.4, 0.02, 1), mat('textured', 0xfff0f6, { kind: 'checker', color2: 0xff8fc8, repeat: 4, rough: 0.3, clearcoat: 1 }), { pos: [0, 0.0, 0], static: false }); cloth.userData.ssr = true; g.add(cloth);
  const n = Math.max(2, Math.round(d / 4)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.add(mesh(geo('cyl', 0.22, 0.3, h - 0.4, 12), wlMat.wood(), { pos: [s * (w / 2 - 0.4), -0.4 - (h - 0.4) / 2, -d / 2 + (i + 0.5) * d / n], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('wl_teapot', (it) => {
  const g = new THREE.Group(); const c = wlMat.china(it.color || 0xfff6e0); const s = it.s || 1;
  g.add(mesh(geo('sphere', 0.6, 24), c, { pos: [0, 0.6, 0], scale: [1, 0.85, 1], static: true })); g.add(mesh(geo('cyl', 0.25, 0.3, 0.2, 16), c, { pos: [0, 1.1, 0], static: true })); g.add(mesh(geo('sphere', 0.09, 10), wlMat.brass(), { pos: [0, 1.28, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', 0.07, 0.12, 0.9, 10), c, { pos: [0.7, 0.75, 0], rot: [0, 0, -1.0], static: true })); g.add(mesh(geo('torus', 0.3, 0.06, 8, 20), c, { pos: [-0.7, 0.65, 0], static: true }));
  g.add(mesh(geo('torus', 0.5, 0.04, 8, 32), wlMat.neon(it.neon || WONDER_COLORS.pink, 1.2), { pos: [0, 0.55, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.scale.setScalar(s); g.rotation.y = it.yaw || 0; return g;
});
// giant teacup (round kind: the walkable top is the tea surface)
registerScenery('wl_teacup', (it) => {
  const g = new THREE.Group(); const r = it.r || 1.6, h = it.h || 1.4; const c = wlMat.china(it.color || 0xffffff);
  g.add(mesh(geo('cyl', r, r * 0.72, h, 36), c, { pos: [0, -h / 2, 0], static: true })); g.add(mesh(geo('cyl', r * 0.95, r * 0.95, 0.1, 36), mat('plastic', 0xd9a066, { rough: 0.3, clearcoat: 1 }), { pos: [0, -0.05, 0], static: true, cast: false }));
  g.add(mesh(geo('torus', r * 0.4, 0.12, 10, 24), c, { pos: [r + 0.15, -h * 0.45, 0], static: true })); g.add(mesh(geo('cyl', r * 1.3, r * 1.35, 0.12, 40), c, { pos: [0, -h - 0.06, 0], static: true, cast: false }));
  g.add(mesh(geo('torus', r * 0.9, 0.05, 8, 40), wlMat.neon(it.neon || WONDER_COLORS.teal, 1.2), { pos: [0, -h * 0.5, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// mushroom cap platform (round kind): spotted cap on a thick stalk down to the forest floor
registerScenery('wl_mush', (it) => {
  const g = new THREE.Group(); const r = it.r || 2.4, h = it.h || 4; const c = it.color || WONDER_COLORS.mush;
  g.add(mesh(geo('cyl', r * 0.35, r * 0.45, h, 20), mat('plastic', 0xfff3e0, { rough: 0.6 }), { pos: [0, -h / 2, 0], static: true }));
  g.add(mesh(geo('sphere', r, 40), mat('plastic', c, { rough: 0.3, clearcoat: 1 }), { pos: [0, -r * 0.55, 0], scale: [1, 0.6, 1], static: true }));
  const top = mesh(geo('cyl', r * 0.9, r * 0.9, 0.1, 40), mat('plastic', c, { rough: 0.3, clearcoat: 1 }), { pos: [0, -0.05, 0], static: true }); g.add(top);
  const dot = mat('plastic', 0xffffff, { rough: 0.4 }); const rr = new RNG(M.hash('mu' + it.x + ',' + it.z)); for (let i = 0; i < 7; i++) { const a = rr.range(0, M.TAU), rad = rr.range(0.3, 0.9) * r; g.add(mesh(geo('sphere', 0.14 + rr.range(0, 0.1), 10), dot, { pos: [Math.cos(a) * rad, -r * 0.55 + Math.sqrt(Math.max(0, 1 - (rad / r) ** 2)) * r * 0.6, Math.sin(a) * rad], static: true, cast: false })); }
  g.add(mesh(geo('torus', r * 0.92, 0.05, 8, 40), wlMat.neon(it.neon || WONDER_COLORS.teal, 1.0), { pos: [0, 0.0, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// rook tower (round kind): stone drum with crenellations and a glowing slit window
registerScenery('wl_rook', (it) => {
  const g = new THREE.Group(); const r = it.r || 2.4, h = it.h || 7; const stone = mat('textured', it.color || 0xf4f0e6, { kind: 'rock', repeat: 2, rough: 0.8 });
  g.add(mesh(geo('cyl', r, r * 1.08, h, 32), stone, { pos: [0, -h / 2, 0], static: true })); g.add(mesh(geo('cyl', r + 0.25, r + 0.25, 0.5, 32), stone, { pos: [0, -0.25, 0], static: true }));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * M.TAU; g.add(mesh(geo('rbox', 0.7, 0.6, 0.5, 0.04, 2), stone, { pos: [Math.cos(a) * r, 0.3, Math.sin(a) * r], rot: [0, -a, 0], static: true })); }
  g.add(mesh(geo('rbox', 0.3, 1.2, 0.1, 0.02, 1), wlMat.neon(WONDER_COLORS.gold, 1.4), { pos: [0, -h * 0.5, r + 0.02], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// chess pieces (pawn | bishop | knight | queen), light or dark
registerScenery('wl_piece', (it) => {
  const g = new THREE.Group(); const dark = it.dark; const m = mat('plastic', dark ? 0x3a2a5a : 0xf4f0e6, { rough: 0.25, clearcoat: 1 }); const s = it.s || 1; const kind = it.piece || 'pawn';
  g.add(mesh(geo('cyl', 0.6, 0.7, 0.3, 24), m, { pos: [0, 0.15, 0], static: true })); g.add(mesh(geo('cyl', 0.3, 0.5, 1.2, 16), m, { pos: [0, 0.9, 0], static: true }));
  if (kind === 'pawn') g.add(mesh(geo('sphere', 0.4, 20), m, { pos: [0, 1.8, 0], static: true }));
  else if (kind === 'bishop') { g.add(mesh(geo('sphere', 0.42, 20), m, { pos: [0, 1.9, 0], scale: [1, 1.3, 1], static: true })); g.add(mesh(geo('sphere', 0.12, 10), m, { pos: [0, 2.6, 0], static: true, cast: false })); }
  else if (kind === 'knight') { g.add(mesh(geo('rbox', 0.5, 1.0, 0.9, 0.15, 3), m, { pos: [0, 1.9, 0.15], rot: [0.5, 0, 0], static: true })); g.add(mesh(geo('cone', 0.12, 0.3, 8), m, { pos: [0, 2.5, -0.1], static: true, cast: false })); }
  else { g.add(mesh(geo('sphere', 0.45, 20), m, { pos: [0, 1.9, 0], static: true })); for (let i = 0; i < 5; i++) { const a = (i / 5) * M.TAU; g.add(mesh(geo('cone', 0.1, 0.3, 8), wlMat.brass(), { pos: [Math.cos(a) * 0.3, 2.35, Math.sin(a) * 0.3], static: true, cast: false })); } }
  g.add(mesh(geo('torus', 0.62, 0.04, 8, 24), wlMat.neon(dark ? WONDER_COLORS.pink : WONDER_COLORS.teal, 1.0), { pos: [0, 0.32, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.scale.setScalar(s); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('wl_throne', (it) => {
  const g = new THREE.Group(); const red = mat('textured', WONDER_COLORS.red, { kind: 'fabric', repeat: 1 }); const gold = wlMat.brass();
  g.add(mesh(geo('rbox', 2.4, 0.6, 2.0, 0.08, 3), gold, { pos: [0, 0.3, 0], static: true })); g.add(mesh(geo('rbox', 2.0, 0.4, 1.6, 0.1, 3), red, { pos: [0, 0.8, 0], static: true }));
  g.add(mesh(geo('rbox', 2.2, 3.2, 0.4, 0.1, 3), gold, { pos: [0, 2.2, -0.9], static: true })); g.add(mesh(geo('rbox', 1.7, 2.4, 0.2, 0.08, 3), red, { pos: [0, 2.1, -0.65], static: true, cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('sphere', 0.24, 12), gold, { pos: [s * 1.0, 3.9, -0.9], static: true, cast: false })); g.add(mesh(starGeo(0.4, 0.08), wlMat.neon(WONDER_COLORS.gold, 2), { pos: [0, 3.4, -0.5], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ── wonder looks for the shared mechanics ──
registerLook('ladder', 'rook', (d) => buildLadderDefault(d, { rail: mat('textured', 0xd8d0c4, { kind: 'rock', repeat: 1, rough: 0.8 }), rung: mat('plastic', 0xb8b0a4, { rough: 0.7 }), neon: WONDER_COLORS.gold }));
registerLook('ladder', 'spoon', (d) => { const g = buildLadderDefault(d, { rail: wlMat.brass(), rung: wlMat.brass(), neon: WONDER_COLORS.teal }); const h = d.h || 4; g.add(mesh(geo('sphere', 0.3, 14), wlMat.brass(), { pos: [0, h + 0.35, 0.1], scale: [1, 0.5, 1.4], cast: false })); return g; });
// pouf: a puffy fabric cushion that sinks (sheen fabric)
registerLook('sinker', 'pouf', (d) => {
  const g = new THREE.Group(); const r = d.r || 1.4; const c = d.color || WONDER_COLORS.violet; const fab = mat('fabric', c, { sheenColor: 0xffd8ff, hero: true });
  g.add(mesh(geo('sphere', r, 32), fab, { pos: [0, -r * 0.5, 0], scale: [1, 0.5, 1] })); g.add(mesh(geo('torus', r * 0.8, 0.08, 8, 40), mat('plastic', WONDER_COLORS.gold, { rough: 0.3 }), { pos: [0, -0.12, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  g.add(mesh(geo('sphere', 0.14, 10), wlMat.neon(WONDER_COLORS.gold, 1.2), { pos: [0, -0.02, 0], cast: false })); return g;
});
// spinning saucer (disc look): a china plate with a painted rim
registerLook('disc', 'saucer', (d) => {
  const g = new THREE.Group(); const r = d.r || 1.6, h = d.h || 0.4;
  g.add(mesh(geo('cyl', r, r * 0.6, h, 48), wlMat.china(0xffffff), { pos: [0, -h / 2, 0] })); g.add(mesh(geo('cyl', r * 0.98, r * 0.98, 0.04, 48), wlMat.china(0xfff6ec), { pos: [0, 0, 0] }));
  g.add(mesh(geo('torus', r * 0.8, 0.05, 8, 48), wlMat.neon(d.neon || WONDER_COLORS.pink, 1.3), { pos: [0, 0.03, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU; g.add(mesh(geo('sphere', 0.1, 8), mat('plastic', WONDER_COLORS.teal, { rough: 0.3 }), { pos: [Math.cos(a) * r * 0.5, 0.05, Math.sin(a) * r * 0.5], scale: [1, 0.3, 1], cast: false })); }
  return g;
});
