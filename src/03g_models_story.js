// ───────────────────────────────────────────────────────────────────────────
// 03g_models_story.js — story worlds (14–17): shared mechanic looks, the four bosses
// and the World 14 · Topsy Town kit (crooked houses, striped hills, candy poles,
// lollipop trees, fountain, balloon lift, candy slide, striped ladders, bumpers).
// Primitives + procedural textures only; static props are marked static:true.
// Every kind registered here is prefixed (sy_ shared, ty_ topsy) so nothing collides
// with the other worlds' scenery.
// ───────────────────────────────────────────────────────────────────────────
const STORY_COLORS = { star: 0xffe066, fire: 0xff8a3a, neonPink: 0xff5ce1, neonCyan: 0x66e6ff, neonLime: 0xb6ff5c, cream: 0xfff6ec, dark: 0x2a2440 };

// a flat five-point star (extruded shape); cached per radius
const _starGeo = new window.Map();
function starGeo(r = 0.3, depth = 0.08) {
  const key = r + '|' + depth; if (_starGeo.has(key)) return _starGeo.get(key);
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * M.TAU - Math.PI / 2; const rr = i % 2 ? r * 0.45 : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); } s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }); g.center(); _starGeo.set(key, g); return g;
}
// cartoon eye: white ball + dark pupil, facing local +z; returns a group (scale.y animates blinks)
function storyEye(x, y, z, s = 0.2, pupil = 0x1a1a2a) {
  const e = new THREE.Group(); e.position.set(x, y, z);
  e.add(mesh(geo('sphere', s, 24), mat('plastic', 0xffffff, { rough: 0.25 }), { cast: false })); e.add(mesh(geo('sphere', s * 0.5, 16), mat('plastic', pupil, { rough: 0.3 }), { pos: [0, 0, s * 0.62], cast: false }));
  e.add(mesh(geo('sphere', s * 0.16, 8), mat('plastic', 0xffffff, { rough: 0.1 }), { pos: [s * 0.2, s * 0.22, s * 0.95], cast: false })); return e;
}
// ring of little stars that circle a dizzy head
function dizzyStars(y = 2.6, r = 0.8) {
  const g = new THREE.Group(); g.position.y = y; const m = mat('neon', STORY_COLORS.star, { intensity: 2 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU; g.add(mesh(starGeo(0.18, 0.05), m, { pos: [Math.cos(a) * r, Math.sin(a * 2) * 0.1, Math.sin(a) * r], rot: [0, -a, 0], cast: false })); }
  g.visible = false; return g;
}
// hidden effect meshes every boss animates: shock rings, lobbed balls, gust swirls
function bossFxMeshes(group) {
  const rings = [], balls = [], gusts = []; const ringM = mat('neon', 0xffd34d, { intensity: 2.2 }); const ballM = mat('plastic', 0xff5c8a, { rough: 0.3, clearcoat: 1 }); const gustM = mat('neon', 0xcfefff, { intensity: 1.4 });
  for (let i = 0; i < 3; i++) { const m = mesh(geo('torus', 1, 0.16, 10, 48), ringM, { rot: [Math.PI / 2, 0, 0], cast: false }); m.visible = false; group.add(m); rings.push(m); }
  for (let i = 0; i < 4; i++) { const m = mesh(geo('sphere', 0.55, 24), ballM, { cast: true }); m.add(mesh(geo('torus', 0.56, 0.06, 8, 32), mat('plastic', 0xffffff, { rough: 0.3 }), { cast: false })); m.visible = false; group.add(m); balls.push(m); }
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(); for (let k = 0; k < 3; k++) g.add(mesh(geo('torus', 0.7 + k * 0.45, 0.05, 8, 32), gustM, { pos: [0, 0.3 + k * 0.5, 0], rot: [Math.PI / 2 + k * 0.1, 0, 0], cast: false })); g.add(mesh(geo('cone', 1.2, 2.2, 16, true), mat('glass', 0xcfefff, { unique: false }), { pos: [0, 1.1, 0], rot: [Math.PI, 0, 0], cast: false })); g.visible = false; group.add(g); gusts.push(g); }
  return { rings, balls, gusts };
}

// ─── shared default looks for the story mechanics (06g) ───────────────────
function buildLadderDefault(d, o = {}) {
  const g = new THREE.Group(); const h = d.h || 4; const rail = o.rail || mat('plastic', 0xffffff, { rough: 0.35 }); const rung = o.rung || mat('plastic', 0xffd34d, { rough: 0.35 }); const glow = mat('neon', o.neon || STORY_COLORS.neonCyan, { intensity: 1.4 });
  for (const s of [-1, 1]) g.add(mesh(geo('cyl', 0.06, 0.06, h + 0.3, 10), rail, { pos: [s * 0.36, h / 2 + 0.1, 0.14] }));
  const n = Math.max(3, Math.round(h / 0.42)); for (let i = 0; i < n; i++) g.add(mesh(geo('cyl', 0.035, 0.035, 0.74, 8), rung, { pos: [0, 0.25 + (i + 0.5) * (h - 0.3) / n, 0.14], rot: [0, 0, Math.PI / 2] }));
  for (const s of [-1, 1]) g.add(mesh(geo('sphere', 0.09, 10), glow, { pos: [s * 0.36, h + 0.3, 0.14], cast: false }));
  for (const y of [0.3, h - 0.3]) for (const s of [-1, 1]) g.add(mesh(geo('cyl', 0.03, 0.03, 0.2, 6), rail, { pos: [s * 0.36, y, 0.04], rot: [Math.PI / 2, 0, 0], cast: false })); // wall brackets
  return g;
}
function buildEscalatorDefault(d, o = {}) {
  const g = new THREE.Group(); const w = d.w || 2.4, len = d.len || 8, rise = d.rise || 4; const run = Math.hypot(len, rise), ang = Math.atan2(rise, len);
  const skirt = o.skirt || mat('metal', 0xc8d0dc, { rough: 0.3, metalness: 0.8 }); const stepM = o.step || mat('textured', 0x6a7390, { kind: 'brushed', repeat: 1, rough: 0.4 }); const neon = mat('neon', o.neon || STORY_COLORS.neonCyan, { intensity: 1.6 }); const railM = o.rail || mat('plastic', 0x2a2440, { rough: 0.4 });
  const mid = rise / 2; const slabCenter = [0, mid - 0.45 * Math.cos(ang), 0];
  const slab = mesh(geo('rbox', w, 0.5, run, 0.08, 3), skirt, { pos: slabCenter }); slab.rotation.x = -ang; g.add(slab);
  for (const s of [-1, 1]) { // side skirts with a neon strip and the handrail
    const sk = mesh(geo('rbox', 0.18, 1.1, run + 0.2, 0.04, 2), skirt, { pos: [s * (w / 2 + 0.09), mid + 0.35, 0] }); sk.rotation.x = -ang; g.add(sk);
    const st = mesh(geo('rbox', 0.06, 0.05, run, 0.02, 2), neon, { pos: [s * (w / 2 + 0.05), mid + 0.05, 0], cast: false }); st.rotation.x = -ang; g.add(st);
    const hr = mesh(geo('cyl', 0.07, 0.07, run + 0.2, 10), railM, { pos: [s * (w / 2 + 0.09), mid + 0.95, 0] }); hr.rotation.x = Math.PI / 2 - ang; g.add(hr);
  }
  const steps = []; const n = Math.max(6, Math.round(run / 0.55)); const pitch = run / n;
  for (let i = 0; i < n; i++) { const m = mesh(geo('rbox', w * 0.94, 0.14, pitch * 0.9, 0.03, 2), stepM, { cast: false }); m.add(mesh(geo('rbox', w * 0.94, 0.04, 0.08, 0.01, 1), neon, { pos: [0, 0.08, pitch * 0.42], cast: false })); g.add(m); steps.push(m); }
  g.userData.steps = steps; return g;
}
function buildCardDefault(d, o = {}) {
  const g = new THREE.Group(); const w = d.w || 2.4, dd = d.d || 2.4; const face = new THREE.Group(); g.add(face); g.userData.face = face;
  face.add(mesh(geo('rbox', w, 0.12, dd, 0.06, 3), mat('ceramic', 0xffffff, { rough: 0.2 }), { pos: [0, -0.06, 0] }));
  const suit = d.suit || ['heart', 'spade', 'diamond', 'club'][M.hash(d.id || 'c') % 4]; const red = suit === 'heart' || suit === 'diamond'; const pm = mat('plastic', red ? 0xff3b5c : 0x2a2440, { rough: 0.35 });
  const pip = (x, z, s = 1) => { const p = new THREE.Group(); p.position.set(x, 0.02, z);
    if (suit === 'heart') { p.add(mesh(geo('sphere', 0.18 * s, 16), pm, { pos: [-0.12 * s, 0, -0.06 * s], scale: [1, 0.25, 1], cast: false }), mesh(geo('sphere', 0.18 * s, 16), pm, { pos: [0.12 * s, 0, -0.06 * s], scale: [1, 0.25, 1], cast: false }), mesh(geo('cone', 0.26 * s, 0.4 * s, 3), pm, { pos: [0, 0, 0.14 * s], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.2], cast: false })); }
    else if (suit === 'diamond') p.add(mesh(geo('rbox', 0.3 * s, 0.04, 0.3 * s, 0.01, 1), pm, { rot: [0, Math.PI / 4, 0], cast: false }));
    else if (suit === 'spade') { p.add(mesh(geo('cone', 0.26 * s, 0.4 * s, 3), pm, { pos: [0, 0, -0.1 * s], rot: [-Math.PI / 2, 0, 0], scale: [1, 1, 0.2], cast: false }), mesh(geo('sphere', 0.16 * s, 16), pm, { pos: [-0.1 * s, 0, 0.08 * s], scale: [1, 0.25, 1], cast: false }), mesh(geo('sphere', 0.16 * s, 16), pm, { pos: [0.1 * s, 0, 0.08 * s], scale: [1, 0.25, 1], cast: false })); }
    else { for (const [px, pz] of [[0, -0.12], [-0.12, 0.06], [0.12, 0.06]]) p.add(mesh(geo('sphere', 0.14 * s, 16), pm, { pos: [px * s, 0, pz * s], scale: [1, 0.25, 1], cast: false })); }
    face.add(p); };
  pip(0, 0, 1.6); pip(-w / 2 + 0.3, -dd / 2 + 0.3, 0.7); pip(w / 2 - 0.3, dd / 2 - 0.3, 0.7);
  face.add(mesh(geo('rbox', w - 0.3, 0.02, dd - 0.3, 0.02, 1), mat('plastic', red ? 0xffe8ec : 0xe8e8f4, { rough: 0.3 }), { pos: [0, 0.005, 0], cast: false }));
  return g;
}
function buildPotionDefault(kind, d = {}) {
  const g = new THREE.Group();
  if (kind === 'cake') {
    g.add(mesh(geo('cyl', 0.55, 0.6, 0.35, 32), mat('plastic', 0xffe0b0, { rough: 0.6 }), { pos: [0, 0.18, 0] })); g.add(mesh(geo('cyl', 0.42, 0.46, 0.3, 32), mat('plastic', 0xff9fcf, { rough: 0.5 }), { pos: [0, 0.5, 0] }));
    g.add(mesh(geo('cyl', 0.58, 0.58, 0.08, 32), mat('ceramic', 0xffffff, { rough: 0.2 }), { pos: [0, 0.38, 0], cast: false })); g.add(mesh(geo('sphere', 0.14, 16), mat('plastic', 0xff3b5c, { rough: 0.2, emissive: 0xff2040, emissiveIntensity: 0.4 }), { pos: [0, 0.78, 0], cast: false }));
    const cm = mat('neon', STORY_COLORS.star, { intensity: 1.2 }); for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU; g.add(mesh(geo('cyl', 0.03, 0.03, 0.3, 6), mat('plastic', 0xffffff), { pos: [Math.cos(a) * 0.25, 0.78, Math.sin(a) * 0.25] })); g.add(mesh(geo('sphere', 0.05, 8), cm, { pos: [Math.cos(a) * 0.25, 0.95, Math.sin(a) * 0.25], cast: false })); }
  } else {
    const glass = mat('glass', 0xd8c8ff, { unique: false }); const liquid = mat('neon', 0xc77dff, { intensity: 1.3 });
    g.add(mesh(geo('sphere', 0.34, 24), glass, { pos: [0, 0.4, 0], scale: [1, 1.1, 1] })); g.add(mesh(geo('sphere', 0.27, 20), liquid, { pos: [0, 0.34, 0], scale: [1, 0.8, 1], cast: false }));
    g.add(mesh(geo('cyl', 0.12, 0.12, 0.4, 14), glass, { pos: [0, 0.9, 0] })); g.add(mesh(geo('cyl', 0.14, 0.12, 0.14, 14), mat('plastic', 0x8b5a2b, { rough: 0.7 }), { pos: [0, 1.15, 0] }));
    g.add(mesh(geo('rbox', 0.28, 0.2, 0.02, 0.02, 1), mat('plastic', 0xfff6ec, { rough: 0.5 }), { pos: [0, 0.45, 0.35], cast: false }));
  }
  return g;
}
function buildAmmoDefault(kind, d = {}) {
  const g = new THREE.Group(); const stemH = d.stem || 1.1; const fire = kind === 'fire';
  g.add(mesh(geo('cyl', 0.05, 0.08, stemH, 10), mat('plastic', fire ? 0x6b4a2b : 0x3f9f3a, { rough: 0.6 }), { pos: [0, stemH / 2, 0] }));
  const leaf = mat('plastic', fire ? 0xff6b3a : 0x6fd05a, { rough: 0.55, sheen: 0.4 }); for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU; g.add(mesh(geo('sphere', 0.22, 12), leaf, { pos: [Math.cos(a) * 0.3, 0.3 + i * 0.15, Math.sin(a) * 0.3], scale: [1.4, 0.3, 0.8], rot: [0, -a, 0.3], cast: false })); }
  g.add(mesh(geo('cyl', 0.5, 0.6, 0.2, 20), mat('textured', 0x8a6a46, { kind: 'dirt', repeat: 1 }), { pos: [0, 0.1, 0], cast: false }));
  let bloom;
  if (fire) { bloom = mesh(geo('sphere', 0.34, 20), mat('neon', STORY_COLORS.fire, { intensity: 1.6, unique: true }), { pos: [0, stemH, 0], cast: false }); const petal = mat('plastic', 0xff3b1a, { rough: 0.3, emissive: 0xff4000, emissiveIntensity: 0.3 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; bloom.add(mesh(geo('cone', 0.14, 0.4, 8), petal, { pos: [Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3], rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], cast: false })); } }
  else { bloom = mesh(starGeo(0.42, 0.14), mat('neon', STORY_COLORS.star, { intensity: 1.6, unique: true }), { pos: [0, stemH, 0], cast: false }); const petal = mat('plastic', 0xfff0a0, { rough: 0.3 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * M.TAU; bloom.add(mesh(geo('sphere', 0.12, 10), petal, { pos: [Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.1], scale: [1, 1, 0.4], cast: false })); } }
  g.add(bloom); g.userData.bloom = bloom; return g;
}
function buildFloatZoneDefault(d) {
  const g = new THREE.Group(); const w = d.x2 - d.x1, dd = d.z2 - d.z1, span = (d.y2 - d.y1); const bits = []; const r = new RNG(M.hash('fz' + d.x1 + d.z1));
  const m = mat('neon', d.color || 0xd8c8ff, { intensity: 1.0 }); const n = Math.min(40, Math.max(10, Math.round(w * dd * span / 40)));
  for (let i = 0; i < n; i++) { const b = mesh(geo('sphere', r.range(0.05, 0.12), 8), m, { pos: [r.range(-w / 2, w / 2), 0, r.range(-dd / 2, dd / 2)], cast: false, receive: false }); g.add(b); bits.push({ m: b, base: 0, span, speed: r.range(0.25, 0.6), phase: r.range(0, span) }); }
  g.userData.bits = bits; return g;
}
function buildBumperDefault(d) {
  const g = new THREE.Group(); const w = d.w || 2.6; const c = d.color || 0xff6b8a;
  g.add(mesh(geo('rbox', w, 1.0, 0.8, 0.3, 4), mat('plastic', c, { rough: 0.3, clearcoat: 1 }), { pos: [0, 0.55, 0] }));
  g.add(mesh(geo('rbox', w * 0.9, 0.12, 0.84, 0.05, 2), mat('plastic', 0xffffff, { rough: 0.3 }), { pos: [0, 0.55, 0], cast: false }));
  g.add(mesh(geo('rbox', w * 0.8, 0.06, 0.1, 0.02, 1), mat('neon', d.neon || STORY_COLORS.neonPink, { intensity: 1.6 }), { pos: [0, 1.08, 0.3], cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('cyl', 0.1, 0.12, 0.5, 10), mat('metal', 0x5c6a8a, { rough: 0.3, metalness: 0.8 }), { pos: [s * (w / 2 - 0.3), 0.25, -0.3] }));
  return g;
}
function buildProjectileModel() {
  const group = new THREE.Group(); const star = mesh(starGeo(0.32, 0.1), mat('neon', STORY_COLORS.star, { intensity: 2.6 }), { cast: false });
  const fire = new THREE.Group(); fire.add(mesh(geo('sphere', 0.28, 16), mat('neon', STORY_COLORS.fire, { intensity: 3 }), { cast: false })); fire.add(mesh(geo('sphere', 0.16, 12), mat('neon', 0xfff0a0, { intensity: 3 }), { cast: false })); fire.add(mesh(geo('cone', 0.2, 0.6, 10), mat('neon', 0xff5a1a, { intensity: 2 }), { pos: [0, 0, -0.4], rot: [-Math.PI / 2, 0, 0], cast: false }));
  group.add(star, fire); return { group, star, fire };
}

// ─── the four bosses ──────────────────────────────────────────────────────
// Grumbleboom: a grumpy fuzzball with huge eyebrows and tiny feet
function buildBossGrumbleboom() {
  const group = new THREE.Group(); const body = new THREE.Group(); group.add(body); const parts = { body };
  const fur = mat('fur', 0x9a6fe0, { sheenColor: 0xd8b8ff, hero: true }); const dark = mat('plastic', 0x2a2440, { rough: 0.6 });
  body.add(mesh(geo('sphere', 1.6, 48), fur, { pos: [0, 1.7, 0], scale: [1, 1.05, 1] }));
  const tuft = mat('fur', 0xb48cff, { sheenColor: 0xe8d8ff }); const rr = new RNG(77); for (let i = 0; i < 14; i++) { const a = rr.range(0, M.TAU), e = rr.range(0.3, 1.3); const x = Math.cos(a) * Math.sin(e) * 1.55, y = 1.7 + Math.cos(e) * 1.6, z = Math.sin(a) * Math.sin(e) * 1.55; body.add(mesh(geo('cone', 0.14, 0.5, 6), tuft, { pos: [x, y, z], rot: [Math.atan2(z, Math.hypot(x, 0)) * 0, 0, -Math.atan2(x, y - 1.7)], cast: false })); }
  parts.eyeL = storyEye(-0.5, 2.1, 1.45, 0.3); parts.eyeR = storyEye(0.5, 2.1, 1.45, 0.3); body.add(parts.eyeL, parts.eyeR);
  parts.browL = new THREE.Group(); parts.browL.position.set(-0.55, 2.55, 1.45); parts.browL.add(mesh(geo('rbox', 0.75, 0.22, 0.18, 0.06, 2), dark, { pos: [0, 0, 0], cast: false })); body.add(parts.browL);
  parts.browR = new THREE.Group(); parts.browR.position.set(0.55, 2.55, 1.45); parts.browR.add(mesh(geo('rbox', 0.75, 0.22, 0.18, 0.06, 2), dark, { pos: [0, 0, 0], cast: false })); body.add(parts.browR);
  parts.mouth = mesh(new THREE.TorusGeometry(0.4, 0.07, 8, 24, Math.PI), dark, { pos: [0, 1.35, 1.5], rot: [0, 0, 0], scale: [1, 0.5, 1], cast: false }); body.add(parts.mouth);
  parts.feet = new THREE.Group(); for (const s of [-1, 1]) parts.feet.add(mesh(geo('sphere', 0.38, 16), dark, { pos: [s * 0.6, 0.25, 0.3], scale: [1, 0.6, 1.4] })); body.add(parts.feet);
  parts.stars = dizzyStars(3.5, 1.1); parts.starsY = 3.5; body.add(parts.stars);
  return { group, parts, fx: bossFxMeshes(group) };
}
// Robo-Vac 9000: a round vacuum robot with a glass dome, a glowing core under a hatch and two brush arms
function buildBossRoboVac() {
  const group = new THREE.Group(); const body = new THREE.Group(); group.add(body); const parts = { body, wheels: [], lights: [] };
  const shell = mat('metal', 0xd8dde8, { rough: 0.25, metalness: 0.85 }); const dark = mat('plastic', 0x262c48, { rough: 0.45 }); const neon = mat('neon', STORY_COLORS.neonCyan, { intensity: 1.6 });
  body.add(mesh(geo('cyl', 1.7, 1.8, 0.9, 48), shell, { pos: [0, 0.65, 0] })); body.add(mesh(geo('torus', 1.75, 0.08, 10, 64), neon, { pos: [0, 1.05, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  body.add(mesh(geo('sphere', 1.2, 40), mat('glass', 0x9fd8ff, { unique: false }), { pos: [0, 1.2, 0], scale: [1, 0.75, 1] }));
  parts.core = mesh(geo('sphere', 0.45, 24), mat('neon', STORY_COLORS.neonPink, { intensity: 0.25, unique: true }), { pos: [0, 1.3, 0], cast: false }); body.add(parts.core);
  parts.hatch = mesh(geo('cyl', 0.7, 0.7, 0.12, 32), shell, { pos: [0, 1.75, 0] }); body.add(parts.hatch);
  parts.eyeL = mesh(geo('rbox', 0.35, 0.18, 0.1, 0.04, 2), mat('neon', 0xffffff, { intensity: 1.8 }), { pos: [-0.45, 0.8, 1.72], cast: false }); parts.eyeR = parts.eyeL.clone(); parts.eyeR.position.x = 0.45; body.add(parts.eyeL, parts.eyeR);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * M.TAU; const l = mesh(geo('sphere', 0.1, 10), mat('neon', i % 2 ? STORY_COLORS.neonPink : STORY_COLORS.neonLime, { intensity: 1, unique: true }), { pos: [Math.cos(a) * 1.5, 1.0, Math.sin(a) * 1.5], cast: false }); body.add(l); parts.lights.push(l); }
  const arm = (s) => { const g = new THREE.Group(); g.position.set(0, 0.5, 0); g.add(mesh(geo('rbox', 2.4, 0.18, 0.3, 0.05, 2), dark, { pos: [1.6, 0, 0] })); const brush = mesh(geo('cyl', 0.5, 0.5, 0.35, 20), mat('fabric', 0xffd34d, {}), { pos: [2.9, -0.1, 0] }); g.add(brush); g.add(mesh(geo('torus', 0.52, 0.05, 8, 24), neon, { pos: [2.9, 0.1, 0], rot: [Math.PI / 2, 0, 0], cast: false })); return g; };
  parts.armL = arm(1); parts.armR = arm(-1); parts.armR.rotation.y = Math.PI; body.add(parts.armL, parts.armR);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU + 0.5; const w = mesh(geo('cyl', 0.28, 0.28, 0.2, 16), dark, { pos: [Math.cos(a) * 1.1, 0.25, Math.sin(a) * 1.1], rot: [0, -a, Math.PI / 2] }); body.add(w); parts.wheels.push(w); }
  parts.stars = dizzyStars(2.6, 1.0); parts.starsY = 2.6; body.add(parts.stars);
  return { group, parts, fx: bossFxMeshes(group) };
}
// Brrrumble: a frosty storm cloud with icicles and a cross face
function buildBossBrrrumble() {
  const group = new THREE.Group(); const body = new THREE.Group(); group.add(body); const parts = { body, puffs: [], icicles: [] };
  const cloud = mat('plastic', 0xe8f4ff, { rough: 0.9, sheen: 1, hero: true }); const ice = mat('ice', 0xcfefff, {}); const rr = new RNG(31);
  const puffsPos = [[0, 0, 0, 1.6], [-1.4, 0.2, 0.3, 1.2], [1.4, 0.1, 0.2, 1.25], [0.5, 0.9, -0.4, 1.1], [-0.6, 0.8, -0.5, 1.0], [0, -0.3, 1.1, 1.05], [-0.9, -0.2, -1.0, 0.95], [1.0, -0.1, -1.1, 0.9]];
  for (const [x, y, z, s] of puffsPos) { const m = mesh(geo('sphere', 1, 32), cloud, { pos: [x, y, z] }); m.userData.y = y; m.userData.s = s; m.scale.setScalar(s); body.add(m); parts.puffs.push(m); }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * M.TAU; const ic = mesh(geo('cone', 0.16, 1.2, 8), ice, { pos: [Math.cos(a) * 1.3, -1.4, Math.sin(a) * 1.3], rot: [Math.PI, 0, 0], cast: false }); ic.scale.y = 0.6 + rr.range(0, 0.5); body.add(ic); parts.icicles.push(ic); }
  parts.eyeL = storyEye(-0.55, 0.3, 1.5, 0.26, 0x1a2a5a); parts.eyeR = storyEye(0.55, 0.3, 1.5, 0.26, 0x1a2a5a); body.add(parts.eyeL, parts.eyeR);
  const dark = mat('plastic', 0x3a4a8a, { rough: 0.5 }); body.add(mesh(geo('rbox', 0.7, 0.16, 0.14, 0.05, 2), dark, { pos: [-0.55, 0.72, 1.5], rot: [0, 0, -0.35], cast: false }), mesh(geo('rbox', 0.7, 0.16, 0.14, 0.05, 2), dark, { pos: [0.55, 0.72, 1.5], rot: [0, 0, 0.35], cast: false }));
  body.add(mesh(new THREE.TorusGeometry(0.35, 0.06, 8, 24, Math.PI), dark, { pos: [0, -0.4, 1.55], scale: [1, 0.5, 1], cast: false }));
  parts.bolt = new THREE.Group(); const bm = mat('neon', 0xfff0a0, { intensity: 3 }); for (let i = 0; i < 4; i++) parts.bolt.add(mesh(geo('rbox', 0.18, 0.7, 0.1, 0.02, 1), bm, { pos: [(i % 2 ? 0.2 : -0.2), -1.9 - i * 0.55, 0], rot: [0, 0, i % 2 ? -0.5 : 0.5], cast: false })); parts.bolt.visible = false; body.add(parts.bolt);
  parts.stars = dizzyStars(1.8, 1.4); parts.starsY = 1.8; body.add(parts.stars);
  return { group, parts, fx: bossFxMeshes(group) };
}
// Tick-Tock: a brass clockwork dragon with a wind-up key, visible gears and a sweeping tail
function buildBossTickTock() {
  const group = new THREE.Group(); const body = new THREE.Group(); group.add(body); const parts = { body, gears: [] };
  const brass = mat('metal', 0xd8a030, { rough: 0.3, metalness: 0.9, hero: true }); const copper = mat('metal', 0xb86a3a, { rough: 0.35, metalness: 0.9 }); const dark = mat('plastic', 0x3a2a1a, { rough: 0.5 }); const neon = mat('neon', 0x7dffd6, { intensity: 1.6 });
  body.add(mesh(geo('capsule', 1.0, 1.6), brass, { pos: [0, 1.3, 0], rot: [Math.PI / 2, 0, 0] }));
  for (const s of [-1, 1]) body.add(mesh(geo('cyl', 0.5, 0.5, 0.12, 24), copper, { pos: [s * 0.9, 1.2, -0.3], rot: [0, 0, Math.PI / 2] }));
  for (let i = 0; i < 2; i++) { const gm = new THREE.Group(); gm.position.set(1.0 * (i ? -1 : 1), 1.5, 0.3); gm.rotation.y = Math.PI / 2; gm.add(mesh(geo('cyl', 0.42, 0.42, 0.1, 10), dark, { rot: [Math.PI / 2, 0, 0] })); for (let k = 0; k < 8; k++) { const a = (k / 8) * M.TAU; gm.add(mesh(geo('rbox', 0.14, 0.14, 0.1, 0.02, 1), dark, { pos: [Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0], rot: [0, 0, a], cast: false })); } body.add(gm); parts.gears.push(gm); }
  parts.head = new THREE.Group(); parts.head.position.set(0, 1.9, 1.5); body.add(parts.head);
  parts.head.add(mesh(geo('sphere', 0.7, 32), brass, { scale: [1, 0.9, 1.1] })); parts.head.add(mesh(geo('rbox', 0.8, 0.3, 0.9, 0.08, 3), brass, { pos: [0, -0.05, 0.6] }));
  parts.jaw = new THREE.Group(); parts.jaw.position.set(0, -0.3, 0.15); parts.jaw.add(mesh(geo('rbox', 0.72, 0.2, 0.85, 0.06, 2), copper, { pos: [0, -0.1, 0.45] })); parts.head.add(parts.jaw);
  parts.eyeL = storyEye(-0.3, 0.2, 0.55, 0.18, 0x2a1a0a); parts.eyeR = storyEye(0.3, 0.2, 0.55, 0.18, 0x2a1a0a); parts.head.add(parts.eyeL, parts.eyeR);
  for (const s of [-1, 1]) parts.head.add(mesh(geo('cone', 0.12, 0.5, 8), copper, { pos: [s * 0.35, 0.55, -0.1], rot: [-0.4, 0, s * 0.3], cast: false }));
  for (const s of [-1, 1]) body.add(mesh(geo('rbox', 1.8, 0.08, 1.0, 0.04, 2), mat('plastic', 0x7dffd6, { rough: 0.3, emissive: 0x20a080, emissiveIntensity: 0.3 }), { pos: [s * 1.4, 1.9, -0.2], rot: [0, 0, s * 0.4] }));
  parts.tail = new THREE.Group(); parts.tail.position.set(0, 1.0, -1.4); body.add(parts.tail);
  for (let i = 0; i < 5; i++) parts.tail.add(mesh(geo('sphere', 0.42 - i * 0.06, 16), i % 2 ? copper : brass, { pos: [0, -0.1 * i, -0.55 * i] }));
  parts.tailTip = mesh(starGeo(0.45, 0.12), neon, { pos: [0, -0.4, -2.9], cast: false }); parts.tail.add(parts.tailTip);
  parts.key = new THREE.Group(); parts.key.position.set(0, 2.5, -0.4); parts.key.add(mesh(geo('cyl', 0.08, 0.08, 0.6, 10), brass, { pos: [0, 0.3, 0] })); parts.key.add(mesh(geo('torus', 0.35, 0.07, 8, 24), brass, { pos: [0, 0.9, 0] })); body.add(parts.key);
  for (const s of [-1, 1]) for (const z of [0.6, -0.6]) body.add(mesh(geo('cyl', 0.22, 0.26, 0.6, 14), dark, { pos: [s * 0.7, 0.3, z] }));
  parts.stars = dizzyStars(3.2, 1.1); parts.starsY = 3.2; body.add(parts.stars);
  return { group, parts, fx: bossFxMeshes(group) };
}

// ─── World 14 · Topsy Town ────────────────────────────────────────────────
const TOPSY_COLORS = { pink: 0xffb6c8, mint: 0xa8f0d0, lemon: 0xfff2a0, sky: 0xbfe6ff, lilac: 0xd8c8ff, peach: 0xffd0a8, cream: 0xfff6ec, roofRed: 0xff6b6b, roofBlue: 0x5c9dff, roofGreen: 0x6fd05a, neon: 0xff5ce1, neon2: 0x66e6ff };
const tyMat = {
  stripes: (c = TOPSY_COLORS.pink) => mat('textured', c, { kind: 'stripes', color2: 0xfff6f0, repeat: 1, rough: 0.5 }),
  wall: (c = TOPSY_COLORS.cream) => mat('textured', c, { kind: 'wall', repeat: 1, rough: 0.8 }),
  roof: (c = TOPSY_COLORS.roofRed) => mat('plastic', c, { rough: 0.45 }),
  dark: () => mat('plastic', 0x4a3a5a, { rough: 0.5 }),
  neon: (c = TOPSY_COLORS.neon, i = 1.6) => mat('neon', c, { intensity: i }),
};
// crooked house block (a deck kind: x, y = roof top, z, w, h, d, yaw; look: color, roof, tilt). The roof is walkable.
registerScenery('ty_house', (it) => {
  const g = new THREE.Group(); const w = it.w, d = it.d, h = it.h || 3; const tilt = it.tilt === undefined ? 0.035 : it.tilt; const r = new RNG(M.hash('h' + it.x + ',' + it.z));
  const body = new THREE.Group(); body.rotation.z = tilt; g.add(body);
  body.add(mesh(geo('rbox', w * 0.96, h, d * 0.96, 0.12, 3), tyMat.wall(it.color || r.pick([TOPSY_COLORS.cream, TOPSY_COLORS.lemon, TOPSY_COLORS.mint, TOPSY_COLORS.lilac, TOPSY_COLORS.peach])), { pos: [0, -h / 2 - 0.14, 0], static: true }));   // sits a little low so the tilt never pokes through the roof
  // roof terrace: tiled slab with a low parapet (readable walkable edge) and a neon rim
  g.add(mesh(geo('rbox', w + 0.1, 0.24, d + 0.1, 0.08, 3), mat('textured', it.roof || r.pick([TOPSY_COLORS.roofRed, TOPSY_COLORS.roofBlue, TOPSY_COLORS.roofGreen]), { kind: 'tiles', repeat: 2, rough: 0.5 }), { pos: [0, -0.1, 0], static: true }));
  const par = tyMat.roof(it.roof || TOPSY_COLORS.roofRed);
  for (const s of [-1, 1]) { g.add(mesh(geo('rbox', w + 0.1, 0.18, 0.16, 0.04, 2), par, { pos: [0, 0.09, s * (d / 2 - 0.03)], static: true })); g.add(mesh(geo('rbox', 0.16, 0.18, d + 0.1, 0.04, 2), par, { pos: [s * (w / 2 - 0.03), 0.09, 0], static: true })); }
  for (const s of [-1, 1]) { g.add(mesh(geo('rbox', w + 0.1, 0.06, 0.08, 0.02, 1), tyMat.neon(it.neon || TOPSY_COLORS.neon2, 1.2), { pos: [0, 0.2, s * (d / 2 - 0.03)], static: true, cast: false })); g.add(mesh(geo('rbox', 0.08, 0.06, d + 0.1, 0.02, 1), tyMat.neon(it.neon || TOPSY_COLORS.neon2, 1.2), { pos: [s * (w / 2 - 0.03), 0.2, 0], static: true, cast: false })); }
  // windows (warm glow) on the ±z faces, a door on +z
  const win = tyMat.neon(0xffe6a0, 0.9); const frame = tyMat.dark();
  const rows = Math.max(1, Math.floor((h - 1.2) / 1.5)), cols = Math.max(1, Math.floor(w / 2.2));
  for (const s of [-1, 1]) for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) { const x = (cx - (cols - 1) / 2) * 2.0 + r.range(-0.15, 0.15), y = -h + 1.4 + ry * 1.5 + r.range(-0.1, 0.1); if (s > 0 && ry === 0 && cx === Math.floor(cols / 2)) continue; body.add(mesh(geo('rbox', 0.8, 0.8, 0.1, 0.04, 2), frame, { pos: [x, y, s * (d * 0.48 + 0.02)], rot: [0, 0, r.range(-0.08, 0.08)], static: true, cast: false })); body.add(mesh(geo('rbox', 0.6, 0.6, 0.12, 0.03, 2), win, { pos: [x, y, s * (d * 0.48 + 0.03)], static: true, cast: false })); }
  body.add(mesh(geo('rbox', 0.9, 1.5, 0.12, 0.06, 2), mat('plastic', 0x8b5a2b, { rough: 0.6 }), { pos: [(cols % 2 ? 0 : 1.0), -h + 0.75, d * 0.48 + 0.03], static: true, cast: false }));
  body.add(mesh(geo('sphere', 0.06, 8), tyMat.neon(0xffe066, 1.5), { pos: [(cols % 2 ? 0 : 1.0) + 0.3, -h + 0.75, d * 0.48 + 0.12], static: true, cast: false }));
  if (it.chimney !== false) { g.add(mesh(geo('rbox', 0.6, 0.9, 0.6, 0.06, 2), mat('textured', 0xc8694e, { kind: 'bricks', repeat: 1 }), { pos: [w / 2 - 0.6, 0.45, -d / 2 + 0.6], static: true })); g.add(mesh(geo('cyl', 0.36, 0.3, 0.2, 12), frame, { pos: [w / 2 - 0.6, 0.95, -d / 2 + 0.6], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// a big striped hill in the distance (decor only)
registerScenery('ty_hill', (it) => {
  const g = new THREE.Group(); const r = it.r || 12, h = it.h || 10; const m = tyMat.stripes(it.color || TOPSY_COLORS.pink);
  g.add(mesh(geo('cyl', r * 0.92, r, h, 40), m, { pos: [0, h / 2, 0], static: true, cast: false }));
  g.add(mesh(geo('sphere', r * 0.92, 40), mat('textured', it.top || 0x9ee07a, { kind: 'grass', repeat: 2 }), { pos: [0, h, 0], scale: [1, 0.35, 1], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// candy-striped pole with a glowing ball (the town's neon)
registerScenery('ty_pole', (it) => {
  const g = new THREE.Group(); const h = it.h || 3.2;
  g.add(mesh(geo('cyl', 0.1, 0.13, h, 12), tyMat.stripes(it.color || 0xff5c8a), { pos: [0, h / 2, 0], static: true }));
  g.add(mesh(geo('sphere', 0.3, 16), tyMat.neon(it.neon || TOPSY_COLORS.neon, 2.2), { pos: [0, h + 0.25, 0], static: true, cast: false }));
  g.add(mesh(geo('torus', 0.22, 0.05, 8, 20), tyMat.dark(), { pos: [0, h - 0.05, 0], rot: [Math.PI / 2, 0, 0], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// lollipop tree: a stick with a swirl disc and a neon rim
registerScenery('ty_lolli', (it) => {
  const g = new THREE.Group(); const h = it.h || 3.4, R = it.r || 1.3; const col = it.color || [0xff6fb0, 0x66e6ff, 0xffd34d, 0xb6ff5c][M.hash('l' + it.x + ',' + it.z) % 4];
  g.add(mesh(geo('cyl', 0.1, 0.14, h, 12), mat('plastic', 0xfff6ec, { rough: 0.4 }), { pos: [0, h / 2, 0], static: true }));
  g.add(mesh(geo('cyl', R, R, 0.3, 40), mat('textured', col, { kind: 'candy', repeat: 1, rough: 0.2, clearcoat: 1 }), { pos: [0, h + R * 0.9, 0], rot: [Math.PI / 2, 0, it.yaw || 0], static: true }));
  g.add(mesh(geo('torus', R + 0.05, 0.06, 8, 48), tyMat.neon(col, 1.2), { pos: [0, h + R * 0.9, 0], static: true, cast: false }));
  g.add(mesh(geo('torus', R * 0.55, 0.08, 8, 32), mat('plastic', 0xffffff, { rough: 0.3 }), { pos: [0, h + R * 0.9, 0.16], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); return g;
});
// town fountain: basin, tiers and glowing water
registerScenery('ty_fountain', (it) => {
  const g = new THREE.Group(); const R = it.r || 1.7; const stone = mat('textured', 0xe8e0f0, { kind: 'marble', repeat: 1, rough: 0.35 }); const water = mat('neon', 0x9fe8ff, { intensity: 0.9 });
  g.add(mesh(geo('cyl', R + 0.15, R + 0.25, 0.5, 40), stone, { pos: [0, 0.25, 0], static: true }));
  g.add(mesh(geo('cyl', R - 0.1, R - 0.1, 0.1, 40), water, { pos: [0, 0.48, 0], static: true, cast: false }));
  g.add(mesh(geo('cyl', 0.25, 0.35, 1.3, 16), stone, { pos: [0, 1.1, 0], static: true })); g.add(mesh(geo('cyl', 0.7, 0.5, 0.25, 24), stone, { pos: [0, 1.75, 0], static: true }));
  g.add(mesh(geo('cyl', 0.6, 0.6, 0.06, 24), water, { pos: [0, 1.9, 0], static: true, cast: false })); g.add(mesh(geo('sphere', 0.22, 16), tyMat.neon(TOPSY_COLORS.neon2, 2), { pos: [0, 2.2, 0], static: true, cast: false }));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; g.add(mesh(geo('sphere', 0.08, 8), water, { pos: [Math.cos(a) * 0.9, 1.5, Math.sin(a) * 0.9], static: true, cast: false })); }
  g.position.set(it.x, it.y, it.z); return g;
});
// the tiny house: three thin walls and a roof slab (the front wall is the sy_tinydoor piece)
registerScenery('ty_tinyhouse', (it) => {
  const g = new THREE.Group(); const w = it.w || 3.3, d = it.d || 3.3, h = it.h || 1.4; const wallM = tyMat.wall(it.color || TOPSY_COLORS.cream);
  g.add(mesh(geo('rbox', 0.3, h, d, 0.04, 2), wallM, { pos: [-w / 2 + 0.15, h / 2, 0], static: true }), mesh(geo('rbox', 0.3, h, d, 0.04, 2), wallM, { pos: [w / 2 - 0.15, h / 2, 0], static: true }), mesh(geo('rbox', w, h, 0.3, 0.04, 2), wallM, { pos: [0, h / 2, -d / 2 + 0.15], static: true }));
  g.add(mesh(geo('rbox', w + 0.3, 0.4, d + 0.3, 0.1, 3), tyMat.roof(it.roof || TOPSY_COLORS.roofBlue), { pos: [0, h + 0.2, 0], static: true }));
  g.add(mesh(geo('cone', 1.1, 1.0, 4), tyMat.roof(it.roof || TOPSY_COLORS.roofBlue), { pos: [0, h + 0.9, 0], rot: [0, Math.PI / 4, 0], static: true }));
  g.add(mesh(geo('rbox', 0.3, 0.6, 0.3, 0.04, 2), mat('textured', 0xc8694e, { kind: 'bricks', repeat: 1 }), { pos: [w / 2 - 0.6, h + 0.7, -d / 2 + 0.6], static: true }));
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.12, 0.5, 0.5, 0.03, 2), tyMat.neon(0xffe6a0, 0.9), { pos: [s * (w / 2 - 0.1), h * 0.55, 0.3], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
// a little round-topped bush of candy drops (decor)
registerScenery('ty_candybush', (it) => {
  const g = new THREE.Group(); const r = new RNG(M.hash('cb' + it.x + ',' + it.z)); const cols = [0xff6fb0, 0x66e6ff, 0xffd34d, 0xb6ff5c, 0xc77dff];
  for (let i = 0; i < 6; i++) { const s = r.range(0.25, 0.45); g.add(mesh(geo('sphere', s, 16), mat('plastic', r.pick(cols), { rough: 0.25, clearcoat: 1 }), { pos: [r.range(-0.4, 0.4), s * 0.8, r.range(-0.4, 0.4)], static: true })); }
  g.position.set(it.x, it.y, it.z); return g;
});

// ── Topsy looks for the shared mechanics ──
registerLook('ladder', 'topsy', (d) => buildLadderDefault(d, { rail: tyMat.stripes(0xff5c8a), rung: mat('plastic', 0xffd34d, { rough: 0.35 }), neon: TOPSY_COLORS.neon }));
registerLook('bumper', 'topsy', (d) => buildBumperDefault(Object.assign({ color: 0xff6fb0, neon: TOPSY_COLORS.neon2 }, d)));
// balloon lift: a basket platform under a big striped balloon (userData.deco bobs)
registerLook('lift', 'balloon', (d) => {
  const g = new THREE.Group(); const w = d.w || 3, dd = d.d || 3, h = d.h || 0.5;
  g.add(mesh(geo('rbox', w, h, dd, 0.12, 3), mat('textured', 0xb98a52, { kind: 'planks', repeat: 1 }), { pos: [0, -h / 2, 0] }));
  g.add(mesh(geo('rbox', w * 0.96, 0.08, dd * 0.96, 0.04, 2), mat('textured', 0xd9a066, { kind: 'planks', repeat: 1 }), { pos: [0, 0, 0] }));
  for (const s of [-1, 1]) { g.add(mesh(geo('rbox', w, 0.12, 0.12, 0.03, 1), tyMat.neon(TOPSY_COLORS.neon2, 1.2), { pos: [0, 0.6, s * (dd / 2 - 0.06)], cast: false })); g.add(mesh(geo('rbox', 0.12, 0.12, dd, 0.03, 1), tyMat.neon(TOPSY_COLORS.neon2, 1.2), { pos: [s * (w / 2 - 0.06), 0.6, 0], cast: false })); }
  const deco = new THREE.Group(); deco.userData.y = 0; g.add(deco); g.userData.deco = deco;
  const rope = mat('plastic', 0x6b4a2b); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { deco.add(mesh(geo('cyl', 0.03, 0.03, 4.2, 6), rope, { pos: [x * (w / 2 - 0.3) * 0.75, 2.6, z * (dd / 2 - 0.3) * 0.75], rot: [z * 0.18, 0, -x * 0.18], cast: false })); deco.add(mesh(geo('cyl', 0.06, 0.06, 0.6, 6), rope, { pos: [x * (w / 2 - 0.3), 0.3, z * (dd / 2 - 0.3)] })); }
  deco.add(mesh(geo('sphere', 2.2, 48), tyMat.stripes(d.color || 0xff6fb0), { pos: [0, 7.0, 0], scale: [1, 1.15, 1] })); deco.add(mesh(geo('cone', 0.5, 1.0, 16), tyMat.stripes(d.color || 0xff6fb0), { pos: [0, 4.6, 0], rot: [Math.PI, 0, 0] }));
  deco.add(mesh(geo('torus', 2.25, 0.08, 8, 48), tyMat.neon(TOPSY_COLORS.neon, 1.4), { pos: [0, 7.0, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  return g;
});
// candy slide: an open striped channel following the curve
registerLook('slide', 'topsy', (d, curve) => {
  const g = new THREE.Group(); const w = d.w || 2.2; const n = Math.max(8, Math.round(curve.getLength() / 0.8)); const floor = tyMat.stripes(d.color || 0xff8fc8); const lip = mat('plastic', 0xffffff, { rough: 0.25, clearcoat: 1 }); const neon = tyMat.neon(TOPSY_COLORS.neon2, 1.2);
  for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n; const a = curve.getPointAt(u0), b = curve.getPointAt(u1); const mid = a.clone().add(b).multiplyScalar(0.5); const len = a.distanceTo(b) + 0.08;
    const seg = new THREE.Group(); seg.position.copy(mid); seg.lookAt(b); seg.rotateX(0);
    seg.add(mesh(geo('rbox', w, 0.16, len, 0.04, 2), floor, { pos: [0, -0.12, 0] }));
    for (const s of [-1, 1]) { seg.add(mesh(geo('rbox', 0.14, 0.5, len, 0.04, 2), lip, { pos: [s * (w / 2 - 0.07), 0.1, 0] })); seg.add(mesh(geo('rbox', 0.08, 0.05, len, 0.01, 1), neon, { pos: [s * (w / 2 - 0.07), 0.36, 0], cast: false })); }
    if (i % 3 === 0) seg.add(mesh(geo('cyl', 0.1, 0.14, Math.max(0.5, mid.y - (d.base === undefined ? mid.y - 3 : d.base)), 10), lip, { pos: [0, -(Math.max(0.5, mid.y - (d.base === undefined ? mid.y - 3 : d.base))) / 2 - 0.2, 0] }));
    g.add(seg); }
  return g;
});
