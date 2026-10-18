// ───────────────────────────────────────────────────────────────────────────
// 03d_models_candy.js — World 4 · Candy Kingdom props: lollipop trees, candy canes, gumdrops,
// chocolate bars, macarons, frosting drips, cake tiers, the giant cupcake tower, candles, gummy
// bears, cotton candy on a stick, the jelly tower, the instanced sprinkles decor, and the looks for
// the shared mechanics (cotton-candy sinker, whipped-cream jet nozzle, rainbow slide). Primitives only,
// static props are marked for merging. Jelly things use mat('jelly'), hard candy uses mat('plastic', clearcoat).
// ───────────────────────────────────────────────────────────────────────────
const CANDY_PALETTE = [0xff4d6d, 0xffa64d, 0xffe066, 0x7dde6a, 0x5cc8ff, 0xb07dff, 0xff8fc8];
const CANDY_STICK = () => mat('ceramic', 0xfff8f0, { rough: 0.3 });
const candyRng = (label) => new RNG(M.hash('candy|' + label));

// ─── lollipop tree: a tall stick with a flat swirl disc (faces sideways like a sign) ───
registerScenery('lollipop', (it) => {
  const g = new THREE.Group(); const r = it.r || 1.1, h = it.h || 3.2, col = it.color || 0xff6fb0;
  g.add(mesh(geo('cyl', 0.09, 0.11, h, 12), CANDY_STICK(), { pos: [0, h / 2, 0], static: true }));
  const face = mat('textured', col, { kind: 'candy', repeat: 2, rough: 0.2, clearcoat: 1 });
  const disc = mesh(geo('cyl', r, r, 0.3, 40), face, { pos: [0, h + r * 0.9, 0], rot: [Math.PI / 2, 0, 0], static: true }); g.add(disc);
  g.add(mesh(geo('torus', r, 0.1, 12, 48), mat('plastic', 0xffffff, { rough: 0.25, clearcoat: 1 }), { pos: [0, h + r * 0.9, 0], static: true }));
  // a translucent wrapper knot at the base of the candy
  g.add(mesh(geo('sphere', 0.22, 14), mat('glass', 0xffffff, { unique: false }), { pos: [0, h - 0.05, 0], scale: [1.6, 0.6, 1.6], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});

// ─── candy cane: a ringed stick with a hooked top ───
registerScenery('candycane', (it) => {
  const g = new THREE.Group(); const h = it.h || 2.4, rr = it.r || 0.14; const stripe = mat('textured', it.color || 0xff3b5c, { kind: 'stripes', repeat: [1, 3], rough: 0.25, clearcoat: 1 });
  g.add(mesh(geo('cyl', rr, rr, h, 14), stripe, { pos: [0, h / 2, 0], static: true }));
  const hook = mesh(new THREE.TorusGeometry(0.45, rr, 10, 20, Math.PI), stripe, { pos: [0.45, h, 0], static: true }); g.add(hook);
  g.add(mesh(geo('sphere', rr, 10), stripe, { pos: [0.9, h, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; g.rotation.z = it.tilt || 0; return g;
});

// ─── gumdrop: a squat sugared dome ───
registerScenery('gumdrop', (it) => {
  const r = it.r || 0.55; const m = mat('plastic', it.color || 0x7dde6a, { rough: 0.45, clearcoat: 1, sheen: 0.8 });
  const g = new THREE.Group();
  g.add(mesh(geo('cyl', r * 0.9, r, r * 0.5, 24), m, { pos: [0, r * 0.25, 0], static: true }));
  g.add(mesh(geo('sphere', r * 0.9, 24), m, { pos: [0, r * 0.5, 0], scale: [1, 0.75, 1], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── chocolate bar: a slab with a grid of squares ───
registerScenery('chocobar', (it) => {
  const g = new THREE.Group(); const w = it.w || 2.4, d = it.d || 1.6, nx = it.nx || 4, nz = it.nz || 3; const choc = mat('plastic', it.color || 0x6b3e26, { rough: 0.35, clearcoat: 0.6 });
  g.add(mesh(geo('rbox', w, 0.3, d, 0.06, 2), choc, { pos: [0, 0.15, 0], static: true }));
  const sw = w / nx, sd = d / nz; const sq = geo('rbox', sw * 0.8, 0.18, sd * 0.8, 0.05, 2);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) g.add(mesh(sq, choc, { pos: [-w / 2 + (i + 0.5) * sw, 0.38, -d / 2 + (j + 0.5) * sd], static: true }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; g.rotation.x = it.tilt || 0; return g;
});

// ─── macaron: two shells and a cream filling ───
registerScenery('macaron', (it) => {
  const g = new THREE.Group(); const r = it.r || 0.5; const shell = mat('plastic', it.color || 0xffb3dd, { rough: 0.6, sheen: 0.5 }); const cream = mat('plastic', 0xfff6f0, { rough: 0.5 });
  g.add(mesh(geo('cyl', r, r * 0.92, r * 0.36, 28), shell, { pos: [0, r * 0.18, 0], static: true }));
  g.add(mesh(geo('cyl', r * 0.86, r * 0.86, r * 0.22, 28), cream, { pos: [0, r * 0.47, 0], static: true }));
  g.add(mesh(geo('cyl', r * 0.92, r, r * 0.36, 28), shell, { pos: [0, r * 0.76, 0], static: true }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; g.rotation.z = it.tilt || 0; return g;
});

// ─── frosting: a ring of drips hanging from a rim at height y around radius r ───
registerScenery('frosting', (it) => {
  const g = new THREE.Group(); const r = it.r || 5, n = it.n || Math.round(r * 3.2); const rr = candyRng('frost' + it.x + ',' + it.z + ',' + it.y);
  const m = mat('plastic', it.color || 0xfff4f8, { rough: 0.4, clearcoat: 0.8, sheen: 0.5 });
  g.add(mesh(geo('torus', r, 0.22, 12, 64), m, { pos: [0, -0.1, 0], rot: [Math.PI / 2, 0, 0], static: true }));
  for (let i = 0; i < n; i++) { const a = (i / n) * M.TAU + rr.range(-0.08, 0.08); const len = rr.range(0.4, 1.3), w = rr.range(0.16, 0.26); const x = Math.cos(a) * (r + 0.08), z = Math.sin(a) * (r + 0.08);
    g.add(mesh(geo('capsule', w, len, 8), m, { pos: [x, -len / 2 - 0.1, z], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── cake tier: a striped cylinder with a cream band and a sugar top (used through L.round kind) ───
registerScenery('caketier', (it, theme) => {
  const g = new THREE.Group(); const r = it.r, h = it.h || 4;
  const side = mat('textured', it.sideColor || 0xffc2e2, { kind: 'stripes', repeat: [2, 2], rough: 0.5 });
  const top = mat('textured', it.topColor || 0xfff4f8, { kind: 'dots', repeat: 2, rough: 0.45, clearcoat: 0.6 });
  g.add(mesh(geo('cyl', r, r, h, 64), side, { pos: [0, -h / 2, 0], static: true }));
  g.add(mesh(geo('cyl', r + 0.05, r + 0.05, 0.26, 64), top, { pos: [0, -0.12, 0], static: true }));
  // a cream band half-way down and a base plate
  const cream = mat('plastic', 0xfff6f0, { rough: 0.45, sheen: 0.5 });
  g.add(mesh(geo('torus', r + 0.02, 0.18, 10, 64), cream, { pos: [0, -h / 2, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', r + 0.4, r + 0.5, 0.25, 64), mat('plastic', 0xffffff, { rough: 0.3 }), { pos: [0, -h + 0.12, 0], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── giant cupcake tower: a pleated wrapper with a frosting rim on top (used through L.round kind) ───
registerScenery('cupcaketower', (it) => {
  const g = new THREE.Group(); const r = it.r || 2.3, h = it.h || 4; const wrap = mat('plastic', it.color || 0xff9fcf, { rough: 0.5 }); const frost = mat('plastic', 0xfff4f8, { rough: 0.35, clearcoat: 1, sheen: 0.6 });
  g.add(mesh(geo('cyl', r * 0.96, r * 0.78, h - 0.6, 48), wrap, { pos: [0, -h / 2 - 0.3, 0], static: true }));
  const n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * M.TAU; g.add(mesh(geo('rbox', 0.22, h - 0.7, 0.22, 0.06, 2), wrap, { pos: [Math.cos(a) * r * 0.9, -h / 2 - 0.3, Math.sin(a) * r * 0.9], rot: [0, -a, Math.sin(a) * 0], static: true, cast: false })); }
  g.add(mesh(geo('cyl', r + 0.1, r * 0.98, 0.6, 48), frost, { pos: [0, -0.3, 0], static: true }));
  g.add(mesh(geo('torus', r * 0.78, 0.32, 14, 48), frost, { pos: [0, 0.02, 0], rot: [Math.PI / 2, 0, 0], static: true }));
  g.add(mesh(geo('sphere', 0.3, 18), mat('plastic', 0xff3b5c, { rough: 0.2, clearcoat: 1 }), { pos: [r * 0.55, 0.3, -r * 0.55], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── candle with a glowing flame ───
registerScenery('candle', (it) => {
  const g = new THREE.Group(); const h = it.h || 1.6, r = it.r || 0.16; const stripe = mat('textured', it.color || 0x5cc8ff, { kind: 'stripes', repeat: [1, 4], rough: 0.3, clearcoat: 1 });
  g.add(mesh(geo('cyl', r, r, h, 16), stripe, { pos: [0, h / 2, 0], static: true }));
  g.add(mesh(geo('cyl', 0.03, 0.03, 0.2, 6), mat('plastic', 0x332222), { pos: [0, h + 0.1, 0], static: true, cast: false }));
  g.add(mesh(geo('sphere', 0.14, 14), mat('neon', 0xffc050, { intensity: 2.5 }), { pos: [0, h + 0.3, 0], scale: [1, 1.5, 1], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── gummy bear (also used by the gummy bush entity and as a static prop) ───
function buildGummyBear(color = 0xff6fb0, s = 1, isStatic = false) {
  const g = new THREE.Group(); const jm = mat('jelly', color, { thickness: 0.9 }); const o = { static: isStatic };
  g.add(mesh(geo('sphere', 0.42, 28), jm, Object.assign({ pos: [0, 0.5, 0], scale: [0.9, 1.1, 0.75] }, o)));
  g.add(mesh(geo('sphere', 0.32, 24), jm, Object.assign({ pos: [0, 1.08, 0.02], scale: [1, 0.92, 0.9] }, o)));
  g.add(mesh(geo('sphere', 0.2, 16), jm, Object.assign({ pos: [0, 1.0, 0.22], scale: [1, 0.7, 0.8], cast: false }, o)));
  const ear = geo('sphere', 0.12, 12); g.add(mesh(ear, jm, Object.assign({ pos: [-0.24, 1.34, 0] }, o)), mesh(ear, jm, Object.assign({ pos: [0.24, 1.34, 0] }, o)));
  const arm = geo('capsule', 0.1, 0.22, 8); g.add(mesh(arm, jm, Object.assign({ pos: [-0.4, 0.62, 0.1], rot: [0.4, 0, 0.9] }, o)), mesh(arm, jm, Object.assign({ pos: [0.4, 0.62, 0.1], rot: [0.4, 0, -0.9] }, o)));
  const leg = geo('capsule', 0.12, 0.18, 8); g.add(mesh(leg, jm, Object.assign({ pos: [-0.2, 0.14, 0.12], rot: [1.2, 0, 0.3] }, o)), mesh(leg, jm, Object.assign({ pos: [0.2, 0.14, 0.12], rot: [1.2, 0, -0.3] }, o)));
  g.scale.setScalar(s); return g;
}
registerScenery('gummybear', (it) => { const g = buildGummyBear(it.color || 0xff6fb0, it.s || 1, true); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g; });

// a huddle of gummy bears that hides a friend (the 'gummybush' entity look)
function buildGummyCluster(color = 0xff6fb0, label = 'g') {
  const g = new THREE.Group(); const rr = candyRng('cluster' + label); const cols = [color, 0x7dde6a, 0xffe066, 0x5cc8ff];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU + rr.range(-0.3, 0.3); const b = buildGummyBear(cols[i % cols.length], rr.range(0.75, 0.95)); b.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55); b.rotation.y = -a + Math.PI / 2 + rr.range(-0.4, 0.4); g.add(b); }
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return g;
}

// ─── cotton candy on a stick (a fluffy pink or blue cloud) ───
registerScenery('cottoncandy', (it) => {
  const g = new THREE.Group(); const h = it.h || 1.6, r = it.r || 0.7; const rr = candyRng('cc' + it.x + ',' + it.z); const fluff = mat('fur', it.color || 0xffb3dd, { sheenColor: 0xffffff });
  g.add(mesh(geo('cyl', 0.05, 0.06, h, 8), CANDY_STICK(), { pos: [0, h / 2, 0], static: true, cast: false }));
  for (let i = 0; i < 6; i++) { const s = rr.range(0.5, 0.8) * r; g.add(mesh(geo('sphere', s, 16), fluff, { pos: [rr.range(-0.35, 0.35) * r, h + rr.range(0.1, 0.8) * r, rr.range(-0.35, 0.35) * r], static: true })); }
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── donut ring (a tasty fence post / decoration) ───
registerScenery('donut', (it) => {
  const g = new THREE.Group(); const r = it.r || 0.6; const dough = mat('plastic', 0xe8b070, { rough: 0.6 }); const icing = mat('plastic', it.color || 0xff8fc8, { rough: 0.3, clearcoat: 1 });
  g.add(mesh(geo('torus', r, r * 0.42, 14, 40), dough, { pos: [0, r, 0], static: true }));
  g.add(mesh(geo('torus', r, r * 0.3, 10, 40), icing, { pos: [0, r + r * 0.16, 0], scale: [1.04, 1, 1.04], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; g.rotation.x = it.tilt === undefined ? 0 : it.tilt; return g;
});

// ─── jelly tower: a wobbly stack of translucent jelly cubes with a sugar plate on top (L.deck kind) ───
// The deck's top is at it.y; the cubes hang below it (h tall) so the collider box matches the look.
registerScenery('jellytower', (it) => {
  const g = new THREE.Group(); const w = it.w || 4.4, h = it.h || 6; const n = Math.max(2, Math.round(h / 2.1)); const ch = h / n;
  const cols = [0x7dde6a, 0xff8fc8, 0x5cc8ff, 0xffe066, 0xb07dff];
  for (let i = 0; i < n; i++) {
    const s = w * (1 - (n - 1 - i) * 0.05); const jm = mat('jelly', it.color || cols[i % cols.length], { thickness: 1.5 });
    g.add(mesh(geo('rbox', s, ch - 0.12, s, 0.3, 4), jm, { pos: [0, -h + (i + 0.5) * ch, 0], rot: [0, (i % 2) * 0.12, 0], static: true }));
  }
  g.add(mesh(geo('rbox', w + 0.1, 0.24, w + 0.1, 0.08, 3), mat('textured', 0xfff4f8, { kind: 'dots', repeat: 2, rough: 0.45 }), { pos: [0, -0.12, 0], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});

// ─── cotton-candy cloud (sinker look 'cotton'): a fluffy disc of pink or blue puffs on a paper stick ───
// The walkable top is at the entity's y (the entity moves and squashes the whole group while it sinks).
function buildCottonCloud(d = {}) {
  const g = new THREE.Group(); const r = d.r || 1.6, h = d.h || 0.6; const rr = candyRng('cloud' + (d.x || 0) + ',' + (d.z || 0));
  const col = d.color || (rr.chance(0.5) ? 0xffb3dd : 0xbfe0ff); const fluff = mat('fur', col, { sheenColor: 0xffffff });
  g.add(mesh(geo('cyl', r * 0.95, r * 0.8, h, 28), fluff, { pos: [0, -h / 2, 0] }));
  const n = 9;
  for (let i = 0; i < n; i++) { const a = (i / n) * M.TAU + rr.range(-0.2, 0.2); const rad = r * rr.range(0.6, 0.85); const s = r * rr.range(0.32, 0.46); g.add(mesh(geo('sphere', s, 16), fluff, { pos: [Math.cos(a) * rad, -h * 0.55 + rr.range(-0.15, 0.1), Math.sin(a) * rad], scale: [1, 0.8, 1], cast: false })); }
  for (let i = 0; i < 4; i++) { const s = r * rr.range(0.3, 0.42); g.add(mesh(geo('sphere', s, 16), fluff, { pos: [rr.range(-0.4, 0.4) * r, -h - s * 0.4, rr.range(-0.4, 0.4) * r], scale: [1, 0.7, 1], cast: false })); }
  g.add(mesh(geo('cyl', 0.05, 0.06, 2.2, 8), CANDY_STICK(), { pos: [0, -h - 1.0, 0], cast: false }));
  return g;
}

// ─── whipped-cream nozzle (jet look 'cream'): an icing plate flush with the deck and a steel star tip ───
function buildCreamNozzle(d = {}) {
  const g = new THREE.Group(); const r = (d.r || 0.9) * 0.8;
  const icing = mat('textured', d.color || 0xffb3dd, { kind: 'candy', repeat: 1, rough: 0.35 }); const steel = mat('metal', 0xd8dde8, { rough: 0.3, metalness: 0.8 }); const cream = mat('plastic', 0xfff6f0, { rough: 0.5, sheen: 0.6 });
  g.add(mesh(geo('cyl', r, r + 0.08, 0.14, 32), icing, { pos: [0, -0.07, 0] }));
  g.add(mesh(geo('torus', r * 0.55, 0.06, 8, 28), cream, { pos: [0, 0.03, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  g.add(mesh(geo('cyl', 0.34, 0.26, 0.26, 8), steel, { pos: [0, 0.13, 0] }));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * M.TAU; const tooth = mesh(geo('cone', 0.07, 0.18, 4), steel, { pos: [Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3], cast: false }); tooth.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(tooth); }
  g.add(mesh(geo('sphere', 0.22, 16), cream, { pos: [0, 0.3, 0], scale: [1, 0.7, 1], cast: false }));
  return g;
}

// ─── rainbow slide (slide look 'rainbow'): six coloured ribs side by side along the curve, white edge rails
// and little clouds underneath. Leo rides 0.05 above the curve, so the rib tops sit just below that. ───
function buildRainbowSlide(d = {}, curve) {
  const g = new THREE.Group(); const w = d.w || 2.4; const cols = [0xff4d6d, 0xffa64d, 0xffe066, 0x7dde6a, 0x5cc8ff, 0xb07dff];
  const n = cols.length, N = 64, stripeW = w / n, tube = stripeW * 0.56;
  const pts = [], normals = [];
  for (let i = 0; i <= N; i++) { const p = curve.getPointAt(i / N), tg = curve.getTangentAt(i / N); const l = Math.hypot(tg.z, tg.x) || 1; pts.push(p); normals.push([tg.z / l, -tg.x / l]); }
  const ribbon = (off, dy, rad, m) => { const sp = pts.map((p, i) => new THREE.Vector3(p.x + normals[i][0] * off, p.y + dy, p.z + normals[i][1] * off)); const c = new THREE.CatmullRomCurve3(sp, false, 'catmullrom', 0.5); const ms = new THREE.Mesh(new THREE.TubeGeometry(c, N, rad, 8, false), m); ms.castShadow = true; ms.receiveShadow = true; return ms; };
  for (let s = 0; s < n; s++) { const off = (s - (n - 1) / 2) * stripeW; g.add(ribbon(off, -0.2 + Math.abs(off) * 0.1, tube, mat('plastic', cols[s], { rough: 0.25, clearcoat: 1 }))); }
  const rail = mat('plastic', 0xffffff, { rough: 0.2, clearcoat: 1 });
  for (const side of [-1, 1]) g.add(ribbon(side * (w / 2 + 0.1), 0.12, 0.09, rail));
  const len = curve.getLength(); const nc = Math.max(2, Math.round(len / 6)); const fluff = mat('fur', 0xffffff, { sheenColor: 0xfff0f8 });
  for (let i = 1; i < nc; i++) { const p = curve.getPointAt(i / nc); const rr = candyRng('rc' + i); for (let k = 0; k < 4; k++) g.add(mesh(geo('sphere', rr.range(0.45, 0.8), 14), fluff, { pos: [p.x + rr.range(-0.9, 0.9), p.y - 0.8 + rr.range(-0.2, 0.2), p.z + rr.range(-0.9, 0.9)], cast: false })); }
  return g;
}

// ─── sprinkles: instanced little sugar sticks scattered over every flat deck and round island ───
function buildCandySprinkles(data) {
  const rr = rng.fork('sprinkles'); const items = [];
  for (const it of data.scenery || []) {
    if ((it.kind !== 'deck' && it.kind !== 'round') || it.y === undefined || it.yaw || it.sprinkles === false) continue;
    const area = it.kind === 'deck' ? it.w * it.d : Math.PI * it.r * it.r; const n = Math.min(36, Math.round(area * 0.1));
    for (let i = 0; i < n && items.length < 700; i++) {
      let x, z;
      if (it.kind === 'deck') { x = it.x + rr.range(-it.w / 2 + 0.4, it.w / 2 - 0.4); z = it.z + rr.range(-it.d / 2 + 0.4, it.d / 2 - 0.4); }
      else { const a = rr.range(0, M.TAU), d = Math.sqrt(rr.next()) * Math.max(0, it.r - 0.4); x = it.x + Math.cos(a) * d; z = it.z + Math.sin(a) * d; }
      items.push([x, it.y + 0.045, z, rr.range(0, Math.PI), rr.int(CANDY_PALETTE.length)]);
    }
  }
  if (!items.length) return null;
  const inst = new THREE.InstancedMesh(geo('rbox', 0.26, 0.08, 0.08, 0.035, 2), mat('plastic', 0xffffff, { rough: 0.3, clearcoat: 1, unique: true }), items.length);
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  items.forEach(([x, y, z, a, ci], i) => { q.setFromAxisAngle(up, a); p.set(x, y, z); mt.compose(p, q, one); inst.setMatrixAt(i, mt); col.setHex(CANDY_PALETTE[ci]); inst.setColorAt(i, col); });
  inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.castShadow = false; inst.receiveShadow = true; inst.frustumCulled = false; inst.name = 'sprinkles';
  return inst;
}
