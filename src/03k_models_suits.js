// ───────────────────────────────────────────────────────────────────────────
// 03k_models_suits.js — looks for the power-up suits (06i_suits.js): pedestals with a floating
// costume icon, the worn costume pieces (rocket backpack, spring fists), crack walls, bullseye
// targets, grapple rings, the suit-off pad and the friend dome. Primitives + canvas textures only.
// ───────────────────────────────────────────────────────────────────────────
const SUIT_COLORS = { dash: 0xffb000, fists: 0xff6a2a, balloon: 0xff5c8a, mouse: 0xc8c8ff, sponge: 0xffe066 };
const LEO_EYE_COLOR = 0x66e6ff;

// the little costume icon that floats inside a pedestal dome (~0.6 m tall, centred on the origin)
function buildSuitIcon(kind) {
  const g = new THREE.Group(); const c = SUIT_COLORS[kind] || 0xffffff;
  const body = mat('plastic', c, { rough: 0.3, clearcoat: 1, emissive: c, emissiveIntensity: 0.25 });
  const grey = mat('metal', 0xd8dde8, { rough: 0.3, metalness: 0.7 });
  switch (kind) {
    case 'dash': // tiny twin rocket pack
      for (const sx of [-0.13, 0.13]) { g.add(mesh(geo('cyl', 0.1, 0.1, 0.36, 20), grey, { pos: [sx, 0, 0] })); g.add(mesh(geo('cone', 0.1, 0.16, 20), body, { pos: [sx, 0.26, 0] })); g.add(mesh(geo('cone', 0.07, 0.12, 16), mat('neon', 0xffd060, { intensity: 2.2 }), { pos: [sx, -0.24, 0], rot: [Math.PI, 0, 0], cast: false })); }
      g.add(mesh(geo('rbox', 0.08, 0.2, 0.22, 0.02, 2), body, { pos: [-0.3, -0.08, 0] })); g.add(mesh(geo('rbox', 0.08, 0.2, 0.22, 0.02, 2), body, { pos: [0.3, -0.08, 0] }));
      break;
    case 'fists': // two round boxing gloves
      for (const sx of [-0.2, 0.2]) { g.add(mesh(geo('sphere', 0.2, 28), body, { pos: [sx, 0, 0], scale: [1, 0.9, 1.1] })); g.add(mesh(geo('cyl', 0.1, 0.12, 0.14, 16), grey, { pos: [sx, -0.2, -0.04] })); }
      break;
    case 'balloon': { // striped balloon with a knot and three curly streamers
      const stripe = mat('plastic', 0xffffff, { rough: 0.3, clearcoat: 1 });
      g.add(mesh(geo('sphere', 0.26, 28), body, { pos: [0, 0.1, 0], scale: [1, 1.15, 1] }));
      for (const [y, r] of [[0.26, 0.17], [0.1, 0.265], [-0.06, 0.22]]) g.add(mesh(geo('torus', r, 0.022, 32), stripe, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
      g.add(mesh(geo('cone', 0.05, 0.07, 10), body, { pos: [0, -0.21, 0], rot: [Math.PI, 0, 0] }));
      for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU; g.add(mesh(geo('cyl', 0.012, 0.012, 0.3, 6), grey, { pos: [Math.cos(a) * 0.06, -0.36, Math.sin(a) * 0.06], rot: [Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35] })); }
      break;
    }
    case 'mouse': { // round grey head with big ears, pink inner ears and a pink nose
      const pink = mat('plastic', 0xff9ad5, { rough: 0.4, clearcoat: 0.6 });
      g.add(mesh(geo('sphere', 0.2, 28), body, { pos: [0, -0.02, 0] }));
      for (const sx of [-0.17, 0.17]) { g.add(mesh(geo('cyl', 0.12, 0.12, 0.04, 24), body, { pos: [sx, 0.17, 0], rot: [Math.PI / 2, 0, 0] })); g.add(mesh(geo('cyl', 0.07, 0.07, 0.045, 20), pink, { pos: [sx, 0.17, 0.005], rot: [Math.PI / 2, 0, 0], cast: false })); }
      g.add(mesh(geo('sphere', 0.045, 14), pink, { pos: [0, -0.06, 0.2], cast: false }));
      for (const sx of [-1, 1]) for (const dy of [-0.02, 0.02]) g.add(mesh(geo('cyl', 0.005, 0.005, 0.22, 4), grey, { pos: [sx * 0.12, -0.06 + dy, 0.17], rot: [0, 0, Math.PI / 2], cast: false }));
      break;
    }
    case 'sponge': { // yellow block with dimples and a sheen
      const dark = mat('plastic', 0xa88a20, { rough: 0.8 });
      g.add(mesh(geo('rbox', 0.46, 0.3, 0.32, 0.05, 3), mat('plastic', c, { rough: 0.55, sheen: 0.8, emissive: c, emissiveIntensity: 0.15 })));
      const rr = new RNG(31); for (let i = 0; i < 14; i++) { const face = i % 3; const u = rr.range(-0.16, 0.16), v = rr.range(-0.1, 0.1); const p = face === 0 ? [u, v, 0.16] : face === 1 ? [0.23, v, u] : [u, 0.15, v * 1.4]; g.add(mesh(geo('sphere', rr.range(0.025, 0.045), 8), dark, { pos: p, cast: false })); }
      break;
    }
    default: g.add(mesh(geo('sphere', 0.22, 28), body));
  }
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return g;
}

// glass dome on a metal base with an emissive ring; the icon rotates inside
function buildSuitPedestal(kind, color) {
  const g = new THREE.Group(); const c = color || SUIT_COLORS[kind] || 0xffffff;
  g.add(mesh(geo('cyl', 0.8, 0.95, 0.5, 40), mat('metal', 0xd8dde8, { rough: 0.3, metalness: 0.7 }), { pos: [0, 0.25, 0] }));
  g.add(mesh(geo('cyl', 0.62, 0.62, 0.06, 40), mat('plastic', 0x2a3250, { rough: 0.4 }), { pos: [0, 0.53, 0] }));
  const ring = mesh(geo('torus', 0.7, 0.06, 48), mat('neon', c, { intensity: 1.8, unique: true }), { pos: [0, 0.52, 0], rot: [Math.PI / 2, 0, 0], cast: false }); g.add(ring);
  const dome = mesh(geo('sphere', 0.78, 40), mat('glass', 0xdff4ff, { unique: false }), { pos: [0, 0.56, 0], cast: false, receive: false }); dome.scale.set(1, 1.3, 1); g.add(dome);
  g.add(mesh(geo('torus', 0.78, 0.035, 48), mat('metal', 0xe8ecf4, { rough: 0.25, metalness: 0.8 }), { pos: [0, 0.56, 0], rot: [Math.PI / 2, 0, 0], cast: false })); // dome rim
  // a soft light column so the pedestal reads from far away
  const beamM = mat('neon', c, { intensity: 0.9, unique: true }); beamM.transparent = true; beamM.opacity = 0.18; beamM.depthWrite = false; beamM.side = THREE.DoubleSide;
  const beam = mesh(geo('cyl', 0.5, 0.75, 4.0, 24, true), beamM, { pos: [0, 2.5, 0], cast: false, receive: false }); g.add(beam);
  g.add(mesh(geo('cyl', 0.74, 0.74, 0.03, 40), mat('neon', c, { intensity: 1.2, unique: true }), { pos: [0, 0.565, 0], cast: false })); // glowing floor under the icon
  const icon = buildSuitIcon(kind); icon.position.y = 1.3; icon.scale.setScalar(1.8); g.add(icon);
  return { group: g, parts: { icon, ring, dome, beam } };
}

// worn rocket backpack: two cylinders with cone tips, fins, and flame cones shown while dashing
function buildDashPack(color) {
  const g = new THREE.Group(); const c = color || SUIT_COLORS.dash;
  const shell = mat('plastic', c, { rough: 0.3, clearcoat: 1, emissive: c, emissiveIntensity: 0.15 });
  const grey = mat('metal', 0xe8ecf4, { rough: 0.25, metalness: 0.8 });
  const flames = [];
  for (const sx of [-0.14, 0.14]) {
    g.add(mesh(geo('cyl', 0.11, 0.11, 0.42, 20), grey, { pos: [sx, 0, 0] }));
    g.add(mesh(geo('cone', 0.11, 0.18, 20), shell, { pos: [sx, 0.3, 0] }));
    g.add(mesh(geo('cyl', 0.08, 0.11, 0.06, 20), shell, { pos: [sx, -0.24, 0] }));
    const fl = mesh(geo('cone', 0.09, 0.5, 16), mat('neon', 0xffd060, { intensity: 2.6, unique: true }), { pos: [sx, -0.5, 0], rot: [Math.PI, 0, 0], cast: false }); fl.material.transparent = true; fl.material.opacity = 0.85; fl.visible = false; g.add(fl); flames.push(fl);
  }
  g.add(mesh(geo('rbox', 0.06, 0.26, 0.2, 0.02, 2), shell, { pos: [-0.32, -0.06, -0.02] })); g.add(mesh(geo('rbox', 0.06, 0.26, 0.2, 0.02, 2), shell, { pos: [0.32, -0.06, -0.02] }));
  g.add(mesh(geo('rbox', 0.36, 0.3, 0.08, 0.03, 2), grey, { pos: [0, 0.02, 0.14] })); // strap plate against the back
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: g, flames };
}

// worn spring fists: two big round gloves (added to the arm pivots) plus a world-space flying fist
// with a coiled spring (a helix TubeGeometry 1 m long along +z, scaled to the extension each frame)
function buildSpringFists(color) {
  const c = color || SUIT_COLORS.fists;
  const glove = mat('plastic', c, { rough: 0.3, clearcoat: 1, emissive: c, emissiveIntensity: 0.12 });
  const cuff = mat('metal', 0xe8ecf4, { rough: 0.25, metalness: 0.8 });
  const makeGlove = () => { const g = new THREE.Group(); g.add(mesh(geo('sphere', 0.24, 28), glove, { scale: [1, 0.9, 1.1] })); g.add(mesh(geo('cyl', 0.12, 0.15, 0.14, 18), cuff, { pos: [0, 0.2, 0] })); return g; };
  const left = makeGlove(); left.position.set(0, -0.42, 0); const right = makeGlove(); right.position.set(0, -0.42, 0);
  // flying fist: glove at the tip of a spring
  const flying = new THREE.Group(); flying.visible = false;
  const tip = makeGlove(); tip.rotation.x = -Math.PI / 2; flying.add(tip);
  class HelixCurve extends THREE.Curve { getPoint(t, out = new THREE.Vector3()) { const a = t * Math.PI * 2 * 9; return out.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, t); } }
  const spring = new THREE.Mesh(new THREE.TubeGeometry(new HelixCurve(), 160, 0.025, 8, false), mat('metal', 0xc8d0e0, { rough: 0.3, metalness: 0.9 })); spring.castShadow = true; spring.frustumCulled = false; flying.add(spring);
  flying.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { left, right, flying, tip, spring };
}

// cracked wall: rounded box with a canvas crack pattern (emissive crack lines)
function buildCrackWall(w, h, th, color) {
  const base = new THREE.Color(color || 0x6b3e26); const light = base.clone().offsetHSL(0, 0, 0.12);
  const paintCracks = (ctx, s, fill, line) => {
    ctx.fillStyle = fill; ctx.fillRect(0, 0, s, s);
    const r = new RNG(M.hash('crack' + w + h)); ctx.strokeStyle = line; ctx.lineCap = 'round';
    const branch = (x, y, a, len, wdt, depth) => { if (depth > 4 || len < s * 0.03) return; ctx.lineWidth = wdt; ctx.beginPath(); ctx.moveTo(x, y); const n = 3 + r.int(3); let cx = x, cy = y, ca = a; for (let i = 0; i < n; i++) { ca += r.range(-0.5, 0.5); cx += Math.cos(ca) * (len / n); cy += Math.sin(ca) * (len / n); ctx.lineTo(cx, cy); if (r.chance(0.5)) branch(cx, cy, ca + r.range(-1.3, 1.3), len * 0.55, wdt * 0.7, depth + 1); } ctx.stroke(); };
    const cx = s * 0.5, cy = s * 0.5; for (let i = 0; i < 7; i++) branch(cx + r.range(-s * 0.08, s * 0.08), cy + r.range(-s * 0.08, s * 0.08), (i / 7) * Math.PI * 2 + r.range(-0.3, 0.3), s * r.range(0.3, 0.46), s * 0.03, 0);
    ctx.fillStyle = line; ctx.beginPath(); ctx.arc(cx, cy, s * 0.05, 0, Math.PI * 2); ctx.fill();
  };
  const toTex = (canvas, srgb) => { const t = new THREE.CanvasTexture(canvas); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const map = toTex(Tex.canvas(512, (ctx, s) => { paintCracks(ctx, s, '#' + base.getHexString(), '#' + light.getHexString()); const r = new RNG(7); ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let i = 0; i < 40; i++) ctx.fillRect(r.range(0, s), r.range(0, s), r.range(4, 30), r.range(4, 30)); }), true);
  const em = toTex(Tex.canvas(512, (ctx, s) => paintCracks(ctx, s, '#000000', '#ffffff')), false);
  const m = Mat.physical({ color: new THREE.Color(0xffffff), map, emissiveMap: em, emissive: new THREE.Color(0xffd060), emissiveIntensity: 1.2, roughness: 0.55, metalness: 0, clearcoat: 0.3 }, true);
  const g = new THREE.Group();
  const slab = mesh(geo('rbox', w, h, th, 0.08, 3), m, { pos: [0, h / 2, 0] }); g.add(slab);
  g.userData.material = m;
  return g;
}

// bullseye target: post + disc with rings + a bell on top; faces local +z
function buildTarget(color) {
  const c = color || 0xff4d6d; const g = new THREE.Group();
  g.add(mesh(geo('cyl', 0.09, 0.13, 1.1, 16), mat('metal', 0xc8d0e0, { rough: 0.3, metalness: 0.8 }), { pos: [0, 0.55, 0] }));
  g.add(mesh(geo('cyl', 0.3, 0.36, 0.1, 24), mat('metal', 0x8a94b0, { rough: 0.35, metalness: 0.7 }), { pos: [0, 0.05, 0] }));
  const disc = new THREE.Group(); disc.position.y = 1.45; g.add(disc);
  const ringMats = [mat('plastic', c, { rough: 0.3, clearcoat: 1, emissive: c, emissiveIntensity: 0.3, unique: true }), mat('plastic', 0xffffff, { rough: 0.3, clearcoat: 1, emissive: 0xffffff, emissiveIntensity: 0.1, unique: true })];
  const radii = [0.6, 0.45, 0.3, 0.15];
  radii.forEach((r, i) => disc.add(mesh(geo('cyl', r, r, 0.08, 40), ringMats[i % 2], { pos: [0, 0, i * 0.02], rot: [Math.PI / 2, 0, 0] })));
  const glow = mesh(geo('torus', 0.64, 0.04, 48), mat('neon', c, { intensity: 1.4, unique: true }), { cast: false }); disc.add(glow);
  const bell = mesh(geo('sphere', 0.14, 20), mat('metal', 0xffd34d, { rough: 0.25, metalness: 0.9 }), { pos: [0, 0.78, 0] }); disc.add(bell);
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: g, parts: { disc, glow, bell, ringMats } };
}

// grapple ring: a glowing torus with an inner shimmer and a handle bar, facing local +z
function buildGrappleRing(color) {
  const c = color || 0x66e6ff; const g = new THREE.Group();
  const ring = mesh(geo('torus', 0.62, 0.09, 48), mat('neon', c, { intensity: 1.8, unique: true }), { cast: false }); g.add(ring);
  const inner = mesh(geo('disc', 0.56, 40), mat('bubble', c, { unique: true }), { cast: false, receive: false }); g.add(inner);
  const bar = mat('metal', 0xe8ecf4, { rough: 0.25, metalness: 0.8 });
  g.add(mesh(geo('cyl', 0.05, 0.05, 1.0, 12), bar, { rot: [0, 0, Math.PI / 2] }));
  g.add(mesh(geo('cyl', 0.04, 0.04, 0.6, 10), bar, { pos: [0, 0.9, 0] })); g.add(mesh(geo('sphere', 0.1, 14), mat('neon', c, { intensity: 1.2 }), { pos: [0, 1.2, 0], cast: false }));
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: g, parts: { ring, inner } };
}

// soft blue floor pad that takes the suit off
function buildSuitOffPad(r) {
  const g = new THREE.Group(); const rad = r || 1.1;
  g.add(mesh(geo('cyl', rad, rad + 0.1, 0.06, 40), mat('plastic', 0x5c7dff, { rough: 0.35, clearcoat: 1 }), { pos: [0, 0.03, 0] }));
  const glow = mesh(geo('cyl', rad * 0.75, rad * 0.75, 0.02, 40), mat('neon', 0x9fd8ff, { intensity: 1.3, unique: true }), { pos: [0, 0.07, 0], cast: false }); g.add(glow);
  g.add(mesh(geo('torus', rad * 0.78, 0.035, 48), mat('neon', 0xffffff, { intensity: 1.0 }), { pos: [0, 0.08, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  return { group: g, parts: { glow } };
}

// glass dome with a crystal bush inside (holds a hidden friend until a target opens it)
function buildFriendDome(color) {
  const g = new THREE.Group(); const c = color || 0x9fe0ff;
  g.add(mesh(geo('cyl', 0.95, 1.05, 0.2, 40), mat('metal', 0xd8dde8, { rough: 0.3, metalness: 0.7 }), { pos: [0, 0.1, 0] }));
  const dome = mesh(geo('sphere', 0.9, 40), mat('glass', 0xdff4ff, { unique: false }), { pos: [0, 0.2, 0], cast: false, receive: false }); dome.scale.set(1, 1.3, 1); g.add(dome);
  const bush = buildBush(c, true); bush.scale.setScalar(0.7); bush.position.y = 0.2; g.add(bush);
  const ring = mesh(geo('torus', 0.98, 0.05, 48), mat('neon', c, { intensity: 1.5, unique: true }), { pos: [0, 0.2, 0], rot: [Math.PI / 2, 0, 0], cast: false }); g.add(ring);
  return { group: g, parts: { dome, bush, ring } };
}

// ═══════════════════════════════════════════════════════════════════════════
// Octo-Balloon, Mouse and Sponge suits: worn pieces, their props and the shaft/nest scenery
// ═══════════════════════════════════════════════════════════════════════════

// a thin wavy tube hanging down from the origin (streamers, the mouse tail); length along -y, wiggle along x
class AwWaveCurve extends THREE.Curve {
  constructor(len, amp, waves, curl = 0) { super(); this.len = len; this.amp = amp; this.waves = waves; this.curl = curl; }
  getPoint(t, out = new THREE.Vector3()) { const a = t * Math.PI * 2 * this.waves; return out.set(Math.sin(a) * this.amp * t, -t * this.len + this.curl * t * t, Math.cos(a) * this.amp * t * 0.5); }
}
function awTube(curve, r, m, segs = 32) { const ms = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, r, 7, false), m); ms.castShadow = true; ms.frustumCulled = false; return ms; }

// ─── worn balloon hat: a band on the head, a striped balloon above it (scaled while inflating) and tentacle streamers ─
function buildBalloonHat(color) {
  const c = color || SUIT_COLORS.balloon; const g = new THREE.Group();
  const shell = mat('plastic', c, { rough: 0.25, clearcoat: 1, emissive: c, emissiveIntensity: 0.18 });
  const stripe = mat('plastic', 0xfff4f8, { rough: 0.3, clearcoat: 1 });
  const band = mat('plastic', 0x4a2a6a, { rough: 0.45 });
  g.add(mesh(geo('torus', 0.4, 0.06, 40), band, { pos: [0, 0.14, 0], rot: [Math.PI / 2, 0, 0] }));
  const balloon = new THREE.Group(); balloon.position.set(0, 0.42, 0); g.add(balloon);
  balloon.add(mesh(geo('sphere', 0.52, 36), shell, { pos: [0, 0.5, 0], scale: [1, 1.12, 1] }));
  for (const [y, r] of [[0.84, 0.3], [0.5, 0.52], [0.2, 0.4]]) balloon.add(mesh(geo('torus', r, 0.035, 40), stripe, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  balloon.add(mesh(geo('cone', 0.09, 0.14, 12), shell, { pos: [0, -0.09, 0], rot: [Math.PI, 0, 0] }));
  balloon.add(mesh(geo('sphere', 0.1, 14), mat('neon', 0xffffff, { intensity: 0.9 }), { pos: [0.18, 0.74, 0.34], scale: [1, 0.5, 0.6], cast: false })); // highlight
  const streamers = []; const sm = mat('plastic', 0xffb3d0, { rough: 0.5 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; const s = awTube(new AwWaveCurve(0.55, 0.12, 1.3, 0.1), 0.028, sm, 20); s.position.set(Math.cos(a) * 0.4, 0.12, Math.sin(a) * 0.4); s.rotation.y = -a; s.userData.phase = a; g.add(s); streamers.push(s); }
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: g, balloon, streamers };
}

// ─── worn mouse ears + nose + whiskers (added to the head) and a curly tail (added to the body) ─
function buildMouseEars(color) {
  const c = color || SUIT_COLORS.mouse; const g = new THREE.Group();
  const fur = mat('fur', 0xd8d8f8, { rough: 0.9 }); const pink = mat('plastic', 0xff9ad5, { rough: 0.4, clearcoat: 0.6 }); const dark = mat('plastic', 0x2a2040, { rough: 0.5 });
  const ears = [];
  for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.3, 0.36, -0.02); e.add(mesh(geo('cyl', 0.19, 0.19, 0.05, 28), fur, { rot: [Math.PI / 2, 0, 0] })); e.add(mesh(geo('cyl', 0.12, 0.12, 0.055, 24), pink, { pos: [0, 0, 0.004], rot: [Math.PI / 2, 0, 0], cast: false })); e.rotation.z = -sx * 0.25; g.add(e); ears.push(e); }
  g.add(mesh(geo('sphere', 0.07, 16), pink, { pos: [0, -0.1, 0.46], cast: false })); // nose
  for (const sx of [-1, 1]) for (const dy of [-0.03, 0.03]) g.add(mesh(geo('cyl', 0.006, 0.006, 0.34, 4), dark, { pos: [sx * 0.2, -0.1 + dy, 0.4], rot: [0, 0, Math.PI / 2 + sx * 0.15], cast: false }));
  const tail = awTube(new AwWaveCurve(0.55, 0.1, 0.8, 0.35), 0.03, pink, 24); tail.position.set(0, 0.28, -0.3); tail.rotation.x = -1.9;
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); tail.frustumCulled = false;
  return { group: g, ears, tail, color: c };
}

// ─── worn sponge: a rounded yellow block around the torso with dimples; `material` is tinted when soaked ─
function buildSpongeSuit(color) {
  const c = color || SUIT_COLORS.sponge; const g = new THREE.Group();
  const material = mat('plastic', c, { rough: 0.6, sheen: 0.9, sheenColor: 0xfff4c0, unique: true });
  const dark = mat('plastic', 0x9a7a1a, { rough: 0.85 });
  const body = new THREE.Group(); body.position.y = 0.52; g.add(body);
  body.add(mesh(geo('rbox', 0.92, 0.78, 0.62, 0.14, 4), material));
  const rr = new RNG(77); const holes = [];
  for (let i = 0; i < 26; i++) { const f = i % 4; const u = rr.range(-0.32, 0.32), v = rr.range(-0.26, 0.26); const p = f === 0 ? [u, v, 0.31] : f === 1 ? [u, v, -0.31] : f === 2 ? [0.46, v, u * 0.8] : [-0.46, v, u * 0.8]; const h = mesh(geo('sphere', rr.range(0.035, 0.07), 8), dark, { pos: p, cast: false }); body.add(h); holes.push(h); }
  // arm and leg cuffs so the suit reads as a costume
  const cuff = mat('plastic', 0xffd040, { rough: 0.6 });
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: g, body, material, holes, cuff };
}

// ─── mousehole: a stone frame with a tiny arched doorway (w × h) in a wall `wallW` wide and `wallH` tall; faces local ±z ─
function buildMousehole(d) {
  const w = d.w || 0.7, h = d.h || 0.8, W = d.wallW || 2.4, H = d.wallH || 2.6, th = d.th || 0.5; const g = new THREE.Group();
  const stone = mat('textured', d.color || 0x6a6f82, { kind: 'rock', repeat: 1, rough: 0.9 }); const trim = mat('plastic', 0x4a3a5a, { rough: 0.7 });
  const jw = (W - w) / 2;
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', jw, H, th, 0.06, 2), stone, { pos: [s * (w / 2 + jw / 2), H / 2, 0], static: true }));
  g.add(mesh(geo('rbox', w + 0.4, H - h, th, 0.06, 2), stone, { pos: [0, h + (H - h) / 2, 0], static: true }));
  // the little door frame: arch (half torus) + posts + a swung-open plank door
  const arch = mesh(geo('torus', w / 2 + 0.05, 0.06, 24), trim, { pos: [0, h - w / 2 - 0.05, 0], static: true }); arch.rotation.x = 0; g.add(arch);
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.1, h - w / 2, 0.12, 0.02, 2), trim, { pos: [s * (w / 2 + 0.05), (h - w / 2) / 2, 0], static: true }));
  const door = mesh(geo('rbox', w * 0.9, h * 0.9, 0.05, 0.02, 2), mat('textured', 0xb98a52, { kind: 'planks', repeat: 1 }), { pos: [-w / 2, h * 0.45, th / 2 + 0.2], static: true }); door.rotation.y = -1.2; door.position.x = -w / 2 + Math.sin(1.2) * w * 0.45; door.position.z = th / 2 + Math.cos(1.2) * w * 0.45; g.add(door);
  const glow = mesh(geo('rbox', w - 0.08, h - 0.08, 0.04, 0.02, 1), mat('neon', 0xffe0a0, { intensity: 1.0, unique: true }), { pos: [0, h / 2, 0], cast: false, receive: false }); glow.material.transparent = true; glow.material.opacity = 0.45; g.add(glow);
  return { group: g, parts: { glow } };
}

// ─── mouse pipe: a narrow coral/stone tube along the ride curve with glowing rims at both ends ─
function buildMousePipe(d, curve) {
  const g = new THREE.Group(); const r = d.r || 0.45; const c = d.color || 0xff9ad5;
  const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, r, 14, false), mat('textured', d.pipeColor || 0xe08a6a, { kind: 'coral', repeat: 2, rough: 0.7 })); pipe.castShadow = true; pipe.receiveShadow = true; pipe.frustumCulled = false; g.add(pipe);
  const rims = []; const pts = [curve.getPointAt(0), curve.getPointAt(1)];
  for (const p of pts) { const rim = mesh(geo('torus', r + 0.06, 0.07, 32), mat('neon', c, { intensity: 1.6, unique: true }), { pos: [p.x, p.y + 0.02, p.z], rot: [Math.PI / 2, 0, 0], cast: false }); g.add(rim); rims.push(rim); g.add(mesh(geo('cyl', r + 0.25, r + 0.35, 0.18, 24), mat('textured', 0x8a8798, { kind: 'rock' }), { pos: [p.x, p.y - 0.09, p.z] })); }
  for (let i = 0; i < 4; i++) { const p = curve.getPointAt(0.2 + i * 0.2); g.add(mesh(geo('torus', r + 0.04, 0.045, 24), mat('metal', 0xd8c8a0, { rough: 0.5, metalness: 0.3 }), { pos: [p.x, p.y, p.z], cast: false })); }
  return { group: g, parts: { rims } };
}

// ─── puddle: a shallow blue disc in a mud rim with three ripple rings (animated by the entity) ─
function buildPuddle(r) {
  const g = new THREE.Group(); const rad = r || 1.3;
  g.add(mesh(geo('cyl', rad + 0.25, rad + 0.35, 0.08, 40), mat('textured', 0x7a5a3a, { kind: 'dirt', repeat: 1 }), { pos: [0, 0.04, 0] }));
  const water = mat('glass', 0x5fb8ff, { unique: true }); water.transparent = true; water.opacity = 0.75; water.depthWrite = false;
  g.add(mesh(geo('cyl', rad, rad, 0.05, 40), water, { pos: [0, 0.09, 0], cast: false }));
  const ripples = []; const rm = mat('neon', 0xbfe8ff, { intensity: 0.9, unique: true }); rm.transparent = true; rm.opacity = 0.6;
  for (let i = 0; i < 3; i++) { const t = mesh(geo('torus', 1, 0.02, 40), rm, { pos: [0, 0.125, 0], rot: [Math.PI / 2, 0, 0], cast: false, receive: false }); t.userData.phase = i / 3; g.add(t); ripples.push(t); }
  return { group: g, parts: { ripples, water } };
}

// ─── weight pad: a big round pressure plate with an emissive rim; the plate sinks when pressed ─
function buildWeightPad(r) {
  const g = new THREE.Group(); const rad = r || 1.1;
  g.add(mesh(geo('cyl', rad + 0.3, rad + 0.4, 0.22, 40), mat('metal', 0x8a94b0, { rough: 0.35, metalness: 0.7 }), { pos: [0, 0.11, 0] }));
  const rim = mesh(geo('torus', rad + 0.12, 0.05, 48), mat('neon', 0x7dff8a, { intensity: 1.2, unique: true }), { pos: [0, 0.23, 0], rot: [Math.PI / 2, 0, 0], cast: false }); g.add(rim);
  const plate = new THREE.Group(); plate.position.y = 0.2; g.add(plate);
  plate.add(mesh(geo('cyl', rad, rad + 0.05, 0.2, 40), mat('plastic', 0x4a7dff, { rough: 0.3, clearcoat: 1 }), { pos: [0, 0.1, 0] }));
  plate.add(mesh(geo('cyl', rad * 0.55, rad * 0.55, 0.03, 32), mat('neon', 0x9fd8ff, { intensity: 0.8, unique: true }), { pos: [0, 0.21, 0], cast: false }));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; plate.add(mesh(geo('sphere', 0.07, 10), mat('metal', 0xe8ecf4, { rough: 0.25, metalness: 0.8 }), { pos: [Math.cos(a) * rad * 0.8, 0.2, Math.sin(a) * rad * 0.8], cast: false })); }
  return { group: g, parts: { plate, rim } };
}

// ─── seed pad: a dirt mound with a sprout; `plant` (stalk + flower disc or bean leaf, top at height h) is scaled up as it grows ─
function buildSeedPad(d) {
  const g = new THREE.Group(); const h = d.h || 1.5, r = d.r || 1.3; const kind = d.grow || 'flower';
  g.add(mesh(geo('sphere', 0.7, 20), mat('textured', 0x7a5a3a, { kind: 'dirt', repeat: 1 }), { scale: [1.3, 0.45, 1.3] }));
  const leaf = mat('plastic', 0x5fc24a, { rough: 0.6 }); const stem = mat('plastic', 0x3f9f3a, { rough: 0.6 });
  const sprout = new THREE.Group(); sprout.position.y = 0.28; g.add(sprout);
  sprout.add(mesh(geo('cyl', 0.03, 0.04, 0.35, 8), stem, { pos: [0, 0.17, 0] }));
  for (const s of [-1, 1]) sprout.add(mesh(geo('sphere', 0.12, 12), leaf, { pos: [s * 0.14, 0.34, 0], scale: [1.4, 0.4, 0.8], rot: [0, 0, s * 0.5] }));
  const plant = new THREE.Group(); plant.scale.setScalar(0.001); g.add(plant);
  plant.add(mesh(geo('cyl', 0.14, 0.22, h - 0.25, 14), stem, { pos: [0, (h - 0.25) / 2, 0] }));
  for (let i = 0; i < 3; i++) { const a = i * 2.1; plant.add(mesh(geo('sphere', 0.3, 12), leaf, { pos: [Math.cos(a) * 0.32, h * (0.25 + i * 0.2), Math.sin(a) * 0.32], scale: [1.6, 0.35, 0.9], rot: [0, -a, 0.3] })); }
  const top = new THREE.Group(); top.position.y = h; plant.add(top);
  if (kind === 'beanleaf') {
    const bl = mat('plastic', 0x6fd05a, { rough: 0.55, sheen: 0.4 });
    top.add(mesh(geo('cyl', r, r * 0.9, 0.22, 36), bl, { pos: [0, -0.11, 0], scale: [1, 1, 0.85] }));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI - Math.PI / 2; top.add(mesh(geo('rbox', r * 1.6, 0.04, 0.08, 0.02, 1), stem, { pos: [0, 0.02, 0], rot: [0, a, 0], cast: false })); }
  } else {
    const pc = d.color || 0xff6b8a; const petal = mat('plastic', pc, { rough: 0.35, clearcoat: 0.8 }); const centre = mat('plastic', 0xffd34d, { rough: 0.5, emissive: 0xffb000, emissiveIntensity: 0.25 });
    top.add(mesh(geo('cyl', r * 0.62, r * 0.55, 0.26, 36), centre, { pos: [0, -0.13, 0] }));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * M.TAU; top.add(mesh(geo('sphere', r * 0.36, 14), petal, { pos: [Math.cos(a) * r * 0.72, -0.14, Math.sin(a) * r * 0.72], scale: [1.25, 0.28, 0.8], rot: [0, -a, 0] })); }
    top.add(mesh(geo('torus', r * 0.6, 0.03, 40), mat('neon', 0xfff0a0, { intensity: 0.9 }), { pos: [0, 0.01, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  }
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: g, parts: { sprout, plant, top } };
}

// ─── hollow-tree shaft: two pairs of tall trunks (east and west of the lift, clear of the entrance planks) with leaf clusters; the near and far
//     sides stay open so the follow camera, which travels along z, always sees inside (visual only) ─
function buildBalloonShaft(d) {
  const g = new THREE.Group(); const R = (d.r || 2.4) + 1.1, H = d.h || 13;
  const bark = mat('textured', 0x6b4a2b, { kind: 'wood', repeat: [1, 4], rough: 0.92 }); const leaf = mat('plastic', 0x4fa83c, { rough: 0.7 }); const leaf2 = mat('plastic', 0x6fc24a, { rough: 0.7 });
  const rr = new RNG(M.hash('shaft' + (d.id || '')));
  const angles = [-0.6, 0.6, Math.PI - 0.6, Math.PI + 0.6];
  for (const a of angles) {
    const x = Math.cos(a) * R, z = Math.sin(a) * R; const tr = rr.range(0.42, 0.6); const th = H + rr.range(-0.5, 1.5);
    g.add(mesh(geo('cyl', tr * 0.8, tr * 1.15, th + 2, 10), bark, { pos: [x, th / 2 - 1, z], static: true }));
    for (let k = 0; k < 3; k++) { const ly = th * (0.45 + k * 0.27); const s = rr.range(0.8, 1.3); g.add(mesh(geo('sphere', 0.7 * s, 10), k % 2 ? leaf : leaf2, { pos: [x * 1.1 + rr.range(-0.3, 0.3), ly, z * 1.1 + rr.range(-0.3, 0.3)], scale: [1.4, 0.6, 1.1], static: true })); }
    g.add(mesh(geo('sphere', 0.9, 12), leaf, { pos: [x * 1.15, th + 0.2, z * 1.15], scale: [1.4, 0.6, 1.2], static: true }));
  }
  // a few vine loops across the inside so the shaft reads as hollow
  const vine = mat('plastic', 0x4f8f3a, { rough: 0.8 });
  for (let k = 0; k < 4; k++) { const y = H * (0.2 + k * 0.2); const a = rr.range(0, M.TAU); g.add(mesh(geo('torus', R - 0.3, 0.05, 32), vine, { pos: [0, y, 0], rot: [Math.PI / 2 + rr.range(-0.15, 0.15), a, 0], cast: false, static: true })); }
  g.add(mesh(geo('torus', (d.r || 2.4), 0.1, 48), mat('neon', 0xbfefff, { intensity: 1.1, unique: true }), { pos: [0, 0.12, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  g.userData.ring = g.children[g.children.length - 1];
  return g;
}

// a nest of twigs on top of a canopy platform (visual only): L.prop('nest', x, y, z, {r})
registerScenery('nest', (it) => {
  const g = new THREE.Group(); const r = it.r || 2.4; const twig = mat('textured', 0x8b5a2b, { kind: 'wood', repeat: 1, rough: 0.95 }); const rr = new RNG(M.hash('nest' + it.x + it.z));
  g.add(mesh(geo('torus', r, 0.32, 10, 40), twig, { pos: [0, 0.18, 0], rot: [Math.PI / 2, 0, 0], static: true }));
  for (let i = 0; i < 18; i++) { const a = rr.range(0, M.TAU); g.add(mesh(geo('cyl', 0.04, 0.05, rr.range(1.2, 2.2), 5), twig, { pos: [Math.cos(a) * r, 0.25 + rr.range(0, 0.25), Math.sin(a) * r], rot: [rr.range(-0.3, 0.3), a + rr.range(-0.5, 0.5), Math.PI / 2 + rr.range(-0.25, 0.25)], static: true })); }
  const fl = mat('plastic', 0xffd34d, { rough: 0.5 }); for (let i = 0; i < 4; i++) { const a = rr.range(0, M.TAU); g.add(mesh(geo('sphere', 0.18, 10), fl, { pos: [Math.cos(a) * r * 0.8, 0.5, Math.sin(a) * r * 0.8], static: true })); }
  g.position.set(it.x, it.y, it.z); return g;
});

// a leaf-fan look for gentle wind jets in the jungle (other wind jets keep their earlier look)
{
  const prevWind = (typeof LOOKS !== 'undefined' && LOOKS.jet && LOOKS.jet.wind) || null;
  registerLook('jet', 'wind', (d) => {
    if (d.look !== 'leaffan') return prevWind ? prevWind(d) : null;
    const g = new THREE.Group(); const leaf = mat('plastic', 0x5fb849, { rough: 0.6 }); const stem = mat('textured', 0x6b4a2b, { kind: 'wood' });
    g.add(mesh(geo('cyl', 0.1, 0.14, 0.9, 10), stem, { pos: [0, 0.45, 0] }));
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; g.add(mesh(geo('sphere', 0.5, 12), leaf, { pos: [Math.sin(a) * 0.5, 1.0 + Math.cos(a) * 0.3, 0], scale: [0.5, 1.2, 0.12], rot: [0, 0, -a] })); }
    g.add(mesh(geo('torus', 0.35, 0.05, 24), mat('neon', 0xdfffe0, { intensity: 1.0 }), { pos: [0, 0.95, 0.1], cast: false }));
    return g;
  });
}

// a sparse driftwood lattice over a crab tunnel (visual only): L.prop('crabroof', x, y, z, {w, d})
registerScenery('crabroof', (it) => {
  const g = new THREE.Group(); const w = it.w || 6, d = it.d || 3.6; const wood = mat('textured', 0xc9b48a, { kind: 'wood', repeat: 1, rough: 0.95 }); const weed = mat('plastic', 0x3fae7a, { rough: 0.7 });
  const rr = new RNG(M.hash('crabroof' + it.x + it.z)); const n = Math.max(3, Math.round(w / 0.9));
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n) + rr.range(-0.1, 0.1); g.add(mesh(geo('cyl', 0.07, 0.09, d + 0.6, 7), wood, { pos: [x, rr.range(-0.05, 0.05), 0], rot: [Math.PI / 2 + rr.range(-0.08, 0.08), 0, rr.range(-0.06, 0.06)], static: true })); }
  for (const z of [-d / 2 - 0.1, d / 2 + 0.1]) g.add(mesh(geo('cyl', 0.09, 0.1, w + 0.4, 7), wood, { pos: [0, 0.08, z], rot: [0, 0, Math.PI / 2], static: true }));
  for (let i = 0; i < 6; i++) g.add(mesh(geo('sphere', rr.range(0.12, 0.22), 8), weed, { pos: [rr.range(-w / 2, w / 2), -0.1, rr.range(-d / 2, d / 2)], scale: [1.3, 0.5, 1], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});
