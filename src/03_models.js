// ───────────────────────────────────────────────────────────────────────────
// 03_models.js — Leo, friends, coins, crates, critters, checkpoints, pods, vehicles,
// platforms, bouncers, toys and the static scenery builder (merged by material)
// Everything is built from primitives with the PBR factories in 03_materials.js.
// ───────────────────────────────────────────────────────────────────────────
// custom looks for shared mechanics, registered per world: registerLook('sinker', 'cotton', (d) => Object3D)
const LOOKS = { sinker: {}, jet: {}, slide: {}, bridge: {}, button: {}, laser: {}, conveyor: {}, tube: {}, tele: {}, current: {}, vine: {}, ladder: {}, escalator: {}, card: {}, potion: {}, ammo: {}, cable: {} };
function registerLook(family, kind, fn) { (LOOKS[family] = LOOKS[family] || {})[kind] = fn; }
function lookFor(family, kind, ...args) { const f = (LOOKS[family] && (LOOKS[family][kind] || LOOKS[family].default)); return f ? f(...args) : null; }
const _matCache = new window.Map();
// material helper with a safe fallback so models never break if a factory is missing
function mat(kind, color = 0xffffff, o = {}) {
  const key = kind + '|' + color + '|' + JSON.stringify(o);
  if (!o.unique && _matCache.has(key)) return _matCache.get(key);
  let m = null;
  try {
    if (typeof Mat !== 'undefined' && typeof Mat[kind] === 'function') {
      if (kind === 'textured') m = Mat.textured(o.kind || 'noise', color, o);          // Mat.textured(kind, color, o)
      else if (kind === 'neon') m = Mat.neon(color, o.intensity === undefined ? 2.5 : o.intensity, o); // Mat.neon(color, intensity, o)
      else m = Mat[kind](color, o);
    }
  } catch (e) { console.warn('Mat.' + kind + ' failed', e); }
  if (!m) { m = new THREE.MeshPhysicalMaterial({ color, roughness: o.rough === undefined ? 0.4 : o.rough, metalness: o.metalness || 0, clearcoat: kind === 'plastic' || kind === 'ceramic' ? 1 : 0, emissive: o.emissive || 0x000000, emissiveIntensity: o.emissiveIntensity || 1, transparent: !!o.transparent, opacity: o.opacity === undefined ? 1 : o.opacity }); }
  if (!o.unique) _matCache.set(key, m);
  return m;
}
function geo(kind, ...args) {
  if (typeof Geo !== 'undefined' && typeof Geo[kind] === 'function') return Geo[kind](...args);
  switch (kind) { // fallbacks
    case 'rbox': return new RoundedBoxGeometry(args[0], args[1], args[2], args[4] || 4, args[3] === undefined ? 0.08 : args[3]);
    case 'sphere': return new THREE.SphereGeometry(args[0], args[1] || 32, Math.max(8, (args[1] || 32) * 0.66 | 0));
    case 'cyl': return new THREE.CylinderGeometry(args[0], args[1], args[2], args[3] || 32);
    case 'torus': return new THREE.TorusGeometry(args[0], args[1], 16, args[2] || 48);
    case 'capsule': return new THREE.CapsuleGeometry(args[0], args[1], 8, 24);
    case 'cone': return new THREE.ConeGeometry(args[0], args[1], args[2] || 32);
    case 'disc': return new THREE.CircleGeometry(args[0], args[1] || 48);
    case 'plane': return new THREE.PlaneGeometry(args[0], args[1]);
    default: return new THREE.BoxGeometry(1, 1, 1);
  }
}
function mesh(g, m, o = {}) { const ms = new THREE.Mesh(g, m); ms.castShadow = o.cast !== false; ms.receiveShadow = o.receive !== false; if (o.pos) ms.position.set(...o.pos); if (o.rot) ms.rotation.set(...o.rot); if (o.scale) ms.scale.set(...(Array.isArray(o.scale) ? o.scale : [o.scale, o.scale, o.scale])); if (o.static) ms.userData.static = true; return ms; }
function grp(...children) { const g = new THREE.Group(); for (const c of children) if (c) g.add(c); return g; }
// Merge the static meshes of a built group into one mesh per material (fewer draw calls). Meshes listed in
// `keep` (or flagged userData.keep) and their descendants stay separate so they can still animate.
function mergeParts(group, keep = []) {
  group.updateMatrixWorld(true); const keepSet = new window.Set(keep); const buckets = new window.Map(); const kept = [];
  group.traverse(o => {
    if (!o.isMesh) return; let p = o, k = false; while (p && p !== group) { if (keepSet.has(p) || p.userData.keep) { k = true; break; } p = p.parent; }
    if (k || !o.geometry.attributes.position) { kept.push(o); return; }
    const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
    let b = buckets.get(key); if (!b) { b = { material: o.material, cast: o.castShadow, receive: o.receiveShadow, geos: [] }; buckets.set(key, b); }
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    b.geos.push(g);
  });
  if (buckets.size === 0) return group;
  const out = new THREE.Group(); out.name = group.name;
  for (const b of buckets.values()) { try { const merged = BufferGeometryUtils.mergeGeometries(b.geos, false); if (!merged) continue; const m = new THREE.Mesh(merged, b.material); m.castShadow = b.cast; m.receiveShadow = b.receive; out.add(m); } catch (e) { console.warn('mergeParts failed', e); return group; } }
  // re-attach kept subtrees with their world transforms (relative to the group origin)
  const keepRoots = []; group.traverse(o => { if ((keepSet.has(o) || o.userData.keep) && o !== group) { let p = o.parent, nested = false; while (p && p !== group) { if (keepSet.has(p) || p.userData.keep) { nested = true; break; } p = p.parent; } if (!nested) keepRoots.push(o); } });
  for (const o of keepRoots) { const m = o.matrixWorld.clone(); o.removeFromParent(); out.add(o); m.decompose(o.position, o.quaternion, o.scale); }
  out.userData.merged = true; return out;
}

// ─── Leo ──────────────────────────────────────────────────────────────────
function buildLeo() {
  const white = mat('ceramic', 0xffffff, { rough: 0.18, clearcoat: 1, sheen: 0.25 });
  const blue = mat('metal', 0x2f7bff, { rough: 0.3, metalness: 0.6 });
  const dark = mat('plastic', 0x1a2340, { rough: 0.35 });
  const eyeMat = mat('neon', 0x66e6ff, { intensity: 1.8, unique: true });
  const orange = mat('plastic', 0xff8a1f, { rough: 0.4, emissive: 0xff5a00, emissiveIntensity: 0.35 });
  const group = new THREE.Group(); const spinRoot = new THREE.Group(); group.add(spinRoot); const body = new THREE.Group(); spinRoot.add(body);
  // torso
  const torso = mesh(geo('capsule', 0.3, 0.28), white, { pos: [0, 0.5, 0] }); body.add(torso);
  const belly = mesh(geo('sphere', 0.17, 32), blue, { pos: [0, 0.48, 0.2], scale: [1, 0.8, 0.45] }); body.add(belly);
  const chestLight = mesh(geo('sphere', 0.06, 16), eyeMat, { pos: [0, 0.5, 0.3], cast: false }); body.add(chestLight);
  // head
  const head = new THREE.Group(); head.position.set(0, 0.86, 0); body.add(head);
  head.add(mesh(geo('sphere', 0.4, 48), white));
  const visor = mesh(geo('sphere', 0.33, 48), dark, { pos: [0, 0.02, 0.17], scale: [1, 0.72, 0.6] }); head.add(visor);
  const eyeG = geo('sphere', 0.085, 24);
  const eyeL = mesh(eyeG, eyeMat, { pos: [-0.12, 0.05, 0.42], scale: [1, 1.25, 0.5], cast: false }); const eyeR = mesh(eyeG, eyeMat, { pos: [0.12, 0.05, 0.42], scale: [1, 1.25, 0.5], cast: false }); head.add(eyeL, eyeR);
  const earG = geo('cyl', 0.1, 0.1, 0.08, 24);
  const earL = mesh(earG, blue, { pos: [-0.4, 0.02, 0], rot: [0, 0, Math.PI / 2] }); const earR = mesh(earG, blue, { pos: [0.4, 0.02, 0], rot: [0, 0, Math.PI / 2] }); head.add(earL, earR);
  const antenna = grp(mesh(geo('cyl', 0.025, 0.03, 0.22, 12), blue, { pos: [0, 0.5, 0] }), mesh(geo('sphere', 0.06, 16), eyeMat, { pos: [0, 0.63, 0], cast: false })); head.add(antenna);
  // arms and legs (pivot at joint)
  const limb = (len, r) => { const g = new THREE.Group(); const m = mesh(geo('capsule', r, len), white, { pos: [0, -len / 2 - r * 0.5, 0] }); g.add(m); return g; };
  const armL = limb(0.28, 0.08); armL.position.set(-0.34, 0.68, 0); const armR = limb(0.28, 0.08); armR.position.set(0.34, 0.68, 0); body.add(armL, armR);
  const handG = geo('sphere', 0.11, 20); armL.add(mesh(handG, blue, { pos: [0, -0.4, 0] })); armR.add(mesh(handG, blue, { pos: [0, -0.4, 0] }));
  const glovesL = mesh(geo('sphere', 0.17, 24), orange, { pos: [0, -0.42, 0], scale: [1, 0.9, 1.1] }); glovesL.visible = false; armL.add(glovesL); const glovesR = glovesL.clone(); armR.add(glovesR);
  const legL = limb(0.16, 0.09); legL.position.set(-0.15, 0.3, 0); const legR = limb(0.16, 0.09); legR.position.set(0.15, 0.3, 0); body.add(legL, legR);
  const footG = geo('rbox', 0.22, 0.12, 0.3, 0.05, 3); legL.add(mesh(footG, blue, { pos: [0, -0.26, 0.04] })); legR.add(mesh(footG, blue, { pos: [0, -0.26, 0.04] }));
  // jets (hover) and rescue bubble
  const jetMat = mat('neon', 0x9fe8ff, { intensity: 2.5, unique: true }); jetMat.transparent = true; jetMat.opacity = 0.8;
  const jetL = mesh(geo('cone', 0.1, 0.45, 16), jetMat, { pos: [-0.15, 0.08, 0], rot: [Math.PI, 0, 0], cast: false }); const jetR = jetL.clone(); jetR.position.x = 0.15; jetL.visible = jetR.visible = false; body.add(jetL, jetR);
  const bubble = mesh(geo('sphere', 0.95, 48), mat('bubble', 0xcfefff, { unique: true }), { pos: [0, 0.6, 0], cast: false, receive: false }); bubble.visible = false; group.add(bubble);
  body.add(mesh(geo('cyl', 0.16, 0.2, 0.18, 24), blue, { pos: [0, 0.12, -0.26], rot: [0.4, 0, 0] })); // little backpack thruster
  group.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group, parts: { body, head, eyes: eyeL, eyeL, eyeR, armL, armR, legL, legR, spinRoot, jetL, jetR, bubble, glovesL, glovesR, antenna } };
}

// ─── friends ──────────────────────────────────────────────────────────────
function buildFriend(color = 0xff5c8a) {
  const body = mat('plastic', color, { rough: 0.25, clearcoat: 1 }); const dark = mat('plastic', 0x1a2340, { rough: 0.35 }); const eyes = mat('neon', 0xffffff, { intensity: 1.5, unique: true }); const light = mat('metal', 0xf0f4ff, { rough: 0.3, metalness: 0.5 });
  const group = new THREE.Group();
  group.add(mesh(geo('capsule', 0.22, 0.18), body, { pos: [0, 0.38, 0] }));
  const head = new THREE.Group(); head.position.y = 0.72; group.add(head);
  head.add(mesh(geo('sphere', 0.27, 40), body)); head.add(mesh(geo('sphere', 0.21, 32), dark, { pos: [0, 0.0, 0.12], scale: [1, 0.7, 0.6] }));
  const eg = geo('sphere', 0.06, 16); head.add(mesh(eg, eyes, { pos: [-0.08, 0.03, 0.28], scale: [1, 1.3, 0.5], cast: false }), mesh(eg, eyes, { pos: [0.08, 0.03, 0.28], scale: [1, 1.3, 0.5], cast: false }));
  const antenna = grp(mesh(geo('cyl', 0.02, 0.02, 0.2, 10), light, { pos: [0, 0.35, 0] }), mesh(geo('sphere', 0.05, 14), eyes, { pos: [0, 0.47, 0], cast: false })); head.add(antenna);
  const limb = (len, r) => { const g = new THREE.Group(); g.add(mesh(geo('capsule', r, len), light, { pos: [0, -len / 2 - r * 0.5, 0] })); return g; };
  const armL = limb(0.2, 0.05); armL.position.set(-0.26, 0.5, 0); const armR = limb(0.2, 0.05); armR.position.set(0.26, 0.5, 0); group.add(armL, armR);
  const legL = limb(0.1, 0.06); legL.position.set(-0.1, 0.2, 0); const legR = limb(0.1, 0.06); legR.position.set(0.1, 0.2, 0); group.add(legL, legR);
  head.userData.keep = true; armL.userData.keep = true; armR.userData.keep = true;
  const merged = mergeParts(group); merged.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: merged, parts: { head, armL, armR, eyes: head.children[2], antenna } };
}

// ─── coins ────────────────────────────────────────────────────────────────
function buildCoinInstances(cap) {
  const g = geo('cyl', 0.38, 0.38, 0.1, 32); g.rotateX(Math.PI / 2);
  const m = mat('metal', 0xffd23f, { rough: 0.25, metalness: 0.45, emissive: 0xffb300, emissiveIntensity: 0.7 }); // readable gold in dark worlds too
  const inst = new THREE.InstancedMesh(g, m, cap); inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); inst.castShadow = true; inst.frustumCulled = false; inst.count = 0; inst.name = 'coins';
  return { mesh: inst, cap };
}

// ─── crates, bushes, trees ────────────────────────────────────────────────
function buildCrate(size = 1) {
  const wood = mat('textured', 0xd9a066, { kind: 'planks', repeat: 1, rough: 0.7 }); const edge = mat('plastic', 0x9c6b3c, { rough: 0.6 });
  const g = grp(mesh(geo('rbox', size * 0.96, size * 0.96, size * 0.96, 0.06, 3), wood, { pos: [0, size / 2, 0] }));
  const bar = geo('rbox', size * 1.02, 0.1, 0.1, 0.03, 2);
  for (const y of [0.08, size - 0.08]) for (const z of [-size / 2 + 0.05, size / 2 - 0.05]) g.add(mesh(bar, edge, { pos: [0, y, z] }));
  for (const x of [-size / 2 + 0.05, size / 2 - 0.05]) for (const y of [0.08, size - 0.08]) g.add(mesh(bar, edge, { pos: [x, y, 0], rot: [0, Math.PI / 2, 0] }));
  return mergeParts(g);
}
function buildBush(color = 0x5fc24a, crystal = false) {
  const g = new THREE.Group(); const r = new RNG(M.hash(String(color)) + (crystal ? 7 : 0));
  if (crystal) { const cm = mat('crystal', color || 0x9fe0ff, { unique: false }); for (let i = 0; i < 6; i++) { const h = r.range(0.6, 1.3); const c = mesh(geo('cone', r.range(0.18, 0.3), h, 6), cm, { pos: [r.range(-0.4, 0.4), h / 2 - 0.1, r.range(-0.4, 0.4)], rot: [r.range(-0.3, 0.3), r.range(0, 3), r.range(-0.3, 0.3)] }); g.add(c); } return mergeParts(g); }
  const lm = mat('plastic', color, { rough: 0.65, sheen: 0.4 }); const lm2 = mat('plastic', 0x8fd96b, { rough: 0.65, sheen: 0.4 });
  for (let i = 0; i < 7; i++) { const s = r.range(0.35, 0.55); g.add(mesh(geo('sphere', s, 24), i % 3 === 0 ? lm2 : lm, { pos: [r.range(-0.45, 0.45), s * 0.9 + r.range(0, 0.2), r.range(-0.45, 0.45)] })); }
  const berry = mat('plastic', 0xff5c8a, { rough: 0.3, emissive: 0xff2060, emissiveIntensity: 0.25 }); for (let i = 0; i < 4; i++) g.add(mesh(geo('sphere', 0.08, 12), berry, { pos: [r.range(-0.5, 0.5), r.range(0.4, 1.0), r.range(-0.5, 0.5)], cast: false }));
  return mergeParts(g);
}
function buildTree(kind = 'round', d = {}) {
  const g = new THREE.Group(); const r = new RNG(M.hash(kind + (d.x || 0) + ',' + (d.z || 0)));
  const trunkH = d.trunk || 3.0; const bark = mat('textured', 0x8b5a2b, { kind: 'wood', repeat: 1, rough: 0.85 });
  if (kind === 'palm') {
    const segs = 6; for (let i = 0; i < segs; i++) { const t = i / segs; g.add(mesh(geo('cyl', 0.2 - t * 0.06, 0.24 - t * 0.06, trunkH / segs + 0.05, 14), bark, { pos: [Math.sin(t * 1.4) * 0.5, (i + 0.5) * trunkH / segs, 0], rot: [0, 0, -0.2 * t] })); }
    const leaf = mat('plastic', 0x3fae4a, { rough: 0.6, sheen: 0.5 }); const top = [Math.sin(1.0) * 0.5 + 0.1, trunkH + 0.1, 0];
    for (let i = 0; i < 7; i++) { const a = (i / 7) * M.TAU; const l = mesh(geo('rbox', 2.4, 0.08, 0.55, 0.04, 2), leaf, { pos: [top[0] + Math.cos(a) * 1.0, top[1] + 0.1, top[2] + Math.sin(a) * 1.0], rot: [0, -a, -0.45] }); g.add(l); }
    const nut = mat('plastic', 0x6b4a2b, { rough: 0.7 }); for (let i = 0; i < 3; i++) g.add(mesh(geo('sphere', 0.18, 12), nut, { pos: [top[0] + r.range(-0.25, 0.25), top[1] - 0.2, top[2] + r.range(-0.25, 0.25)] }));
    return mergeParts(g);
  }
  if (kind === 'pine') {
    g.add(mesh(geo('cyl', 0.16, 0.26, trunkH, 12), bark, { pos: [0, trunkH / 2, 0] })); const lm = mat('plastic', 0x2f8f4e, { rough: 0.7 });
    for (let i = 0; i < 4; i++) { const s = 1.6 - i * 0.3; g.add(mesh(geo('cone', s, 1.5, 24), lm, { pos: [0, trunkH * 0.5 + i * 0.9 + 0.5, 0] })); }
    return mergeParts(g);
  }
  // round, cherry, candy, jungle
  g.add(mesh(geo('cyl', 0.18 * (d.scale || 1), 0.3 * (d.scale || 1), trunkH, 14), bark, { pos: [0, trunkH / 2, 0] }));
  const col = kind === 'cherry' ? 0xff8fb8 : kind === 'candy' ? 0xff6fb0 : kind === 'jungle' ? 0x2fa75a : d.color || 0x5fc24a;
  const lm = mat('plastic', col, { rough: 0.6, sheen: 0.5 }); const lm2 = mat('plastic', kind === 'cherry' ? 0xffb0d0 : 0x8fd96b, { rough: 0.6, sheen: 0.5 });
  const n = kind === 'jungle' ? 9 : 6; for (let i = 0; i < n; i++) { const s = r.range(0.9, 1.4) * (d.scale || 1); g.add(mesh(geo('sphere', s, 28), i % 3 === 0 ? lm2 : lm, { pos: [r.range(-0.9, 0.9), trunkH + r.range(0.1, 1.2), r.range(-0.9, 0.9)] })); }
  if (kind !== 'jungle') { const fruit = mat('plastic', kind === 'candy' ? 0xffe066 : 0xff4d4d, { rough: 0.3 }); for (let i = 0; i < 5; i++) g.add(mesh(geo('sphere', 0.12, 12), fruit, { pos: [r.range(-1.1, 1.1), trunkH + r.range(0.2, 1.4), r.range(-1.1, 1.1)], cast: false })); }
  return mergeParts(g);
}

// ─── critters ─────────────────────────────────────────────────────────────
function buildCritter(kind = 'blob', d = {}) {
  const group = new THREE.Group(); const parts = {};
  const dark = mat('plastic', 0x1a2340, { rough: 0.4 }); const white = mat('plastic', 0xffffff, { rough: 0.3 });
  const eye = (x, y, z, s = 0.13) => { const e = new THREE.Group(); e.position.set(x, y, z); e.add(mesh(geo('sphere', s, 20), white, { cast: false })); e.add(mesh(geo('sphere', s * 0.55, 14), dark, { pos: [0, 0, s * 0.6], cast: false })); return e; };
  if (kind === 'blob' || kind === 'slime' || kind === 'gummy') {
    const col = d.color || (kind === 'gummy' ? 0xff6fb0 : kind === 'slime' ? 0xa0ff8a : 0x8fe36b);
    const bm = kind === 'blob' ? mat('plastic', col, { rough: 0.25, clearcoat: 1 }) : mat('jelly', col, { thickness: 0.8 });
    parts.body = mesh(geo('sphere', 0.55, 40), bm, { pos: [0, 0.5, 0], scale: [1, 0.85, 1] }); group.add(parts.body);
    parts.eyeL = eye(-0.18, 0.62, 0.42); parts.eyeR = eye(0.18, 0.62, 0.42); group.add(parts.eyeL, parts.eyeR);
    const sprout = grp(mesh(geo('cyl', 0.03, 0.03, 0.3, 8), mat('plastic', 0x3f9f3a), { pos: [0, 0.15, 0] }), mesh(geo('sphere', 0.12, 12), mat('plastic', 0x6fd05a), { pos: [0.08, 0.3, 0], scale: [1.4, 0.5, 0.8] }), mesh(geo('sphere', 0.12, 12), mat('plastic', 0x6fd05a), { pos: [-0.08, 0.3, 0], scale: [1.4, 0.5, 0.8] }));
    sprout.position.set(0, 0.95, 0); parts.sprout = sprout; group.add(sprout);
    const foot = geo('sphere', 0.14, 12); group.add(mesh(foot, dark, { pos: [-0.22, 0.08, 0.1], scale: [1, 0.5, 1.3] }), mesh(foot, dark, { pos: [0.22, 0.08, 0.1], scale: [1, 0.5, 1.3] }));
    return { group, parts };
  }
  if (kind === 'jelly' || kind === 'jellyfish') {
    const col = d.color || 0xff9ad5; const jm = mat('jelly', col, { thickness: 1.0 });
    parts.body = mesh(geo('sphere', 0.55, 40), jm, { pos: [0, 0.7, 0], scale: [1, 0.7, 1] }); group.add(parts.body);
    parts.eyeL = eye(-0.18, 0.7, 0.4, 0.1); parts.eyeR = eye(0.18, 0.7, 0.4, 0.1); group.add(parts.eyeL, parts.eyeR);
    const tm = mat('neon', col, { intensity: 0.8 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; group.add(mesh(geo('cyl', 0.03, 0.05, 0.6, 8), tm, { pos: [Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3], cast: false })); }
    return { group, parts };
  }
  if (kind === 'ufo' || kind === 'alien') {
    const col = d.color || 0x9fe0ff; const metal = mat('metal', 0xc8d4e8, { rough: 0.3, metalness: 0.8 });
    parts.body = mesh(geo('sphere', 0.6, 40), metal, { pos: [0, 0.45, 0], scale: [1, 0.3, 1] }); group.add(parts.body);
    group.add(mesh(geo('sphere', 0.32, 32), mat('glass', col, { unique: false }), { pos: [0, 0.55, 0] }));
    const alien = mesh(geo('sphere', 0.18, 20), mat('plastic', 0x7dde6a), { pos: [0, 0.6, 0] }); group.add(alien); parts.eyeL = eye(-0.07, 0.65, 0.14, 0.06); parts.eyeR = eye(0.07, 0.65, 0.14, 0.06); group.add(parts.eyeL, parts.eyeR);
    const lm = mat('neon', 0xffe066, { intensity: 2 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * M.TAU; group.add(mesh(geo('sphere', 0.06, 10), lm, { pos: [Math.cos(a) * 0.5, 0.42, Math.sin(a) * 0.5], cast: false })); }
    return { group, parts };
  }
  if (kind === 'beetle' || kind === 'monkey' || kind === 'whelp' || kind === 'octopus' || kind === 'snake' || kind === 'chameleon' || kind === 'puffbird' || kind === 'ghost' || kind === 'card') {
    const palette = { beetle: 0xff5c5c, monkey: 0xa0673a, whelp: 0xff7a3a, octopus: 0xc77dff, snake: 0x6fd05a, chameleon: 0x8fd96b, puffbird: 0xfff0a0, ghost: 0xd8e4ff, card: 0xffffff };
    const col = d.color || palette[kind]; const bm = kind === 'ghost' ? mat('glass', col, {}) : mat('plastic', col, { rough: 0.35, clearcoat: 0.8, sheen: kind === 'puffbird' || kind === 'monkey' ? 0.8 : 0.2 });
    parts.body = mesh(geo('sphere', 0.5, 40), bm, { pos: [0, 0.5, 0] }); group.add(parts.body);
    parts.eyeL = eye(-0.17, 0.6, 0.4); parts.eyeR = eye(0.17, 0.6, 0.4); group.add(parts.eyeL, parts.eyeR);
    const acc = mat('plastic', 0x1a2340, { rough: 0.5 });
    if (kind === 'beetle') { group.add(mesh(geo('sphere', 0.5, 32), acc, { pos: [0, 0.5, -0.05], scale: [0.08, 1.02, 1.02] })); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) group.add(mesh(geo('cyl', 0.03, 0.03, 0.4, 6), acc, { pos: [s * 0.45, 0.25, -0.2 + i * 0.2], rot: [0, 0, s * 0.9] })); }
    if (kind === 'monkey') { group.add(mesh(geo('sphere', 0.22, 16), mat('plastic', 0xe8c39e), { pos: [0, 0.42, 0.38], scale: [1.3, 0.9, 0.6] })); for (const s of [-1, 1]) group.add(mesh(geo('sphere', 0.14, 14), bm, { pos: [s * 0.5, 0.65, 0] })); }
    if (kind === 'whelp') { for (const s of [-1, 1]) group.add(mesh(geo('cone', 0.2, 0.5, 4), mat('plastic', 0xffc93a), { pos: [s * 0.3, 0.75, -0.2], rot: [-0.6, 0, s * 0.5] })); group.add(mesh(geo('cone', 0.12, 0.6, 8), bm, { pos: [0, 0.4, -0.6], rot: [Math.PI / 2 + 0.3, 0, 0] })); }
    if (kind === 'octopus') { for (let i = 0; i < 8; i++) { const a = (i / 8) * M.TAU; group.add(mesh(geo('capsule', 0.07, 0.3), bm, { pos: [Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4], rot: [0.5 * Math.sin(a), 0, -0.5 * Math.cos(a)] })); } }
    if (kind === 'snake') { parts.body.scale.set(1, 0.8, 1); for (let i = 1; i < 4; i++) group.add(mesh(geo('sphere', 0.4 - i * 0.07, 24), bm, { pos: [Math.sin(i * 1.3) * 0.3, 0.35 - i * 0.05, -0.45 * i] })); }
    if (kind === 'chameleon') { group.add(mesh(geo('torus', 0.25, 0.07, 32), bm, { pos: [0, 0.4, -0.6], rot: [0, Math.PI / 2, 0] })); }
    if (kind === 'puffbird') { group.add(mesh(geo('cone', 0.1, 0.3, 12), mat('plastic', 0xff9d5c), { pos: [0, 0.5, 0.55], rot: [Math.PI / 2, 0, 0] })); for (const s of [-1, 1]) group.add(mesh(geo('sphere', 0.25, 20), bm, { pos: [s * 0.45, 0.45, -0.1], scale: [0.4, 0.7, 1] })); }
    if (kind === 'ghost') { group.add(mesh(geo('cone', 0.5, 0.6, 24), bm, { pos: [0, 0.1, 0], rot: [Math.PI, 0, 0] })); }
    if (kind === 'card') { parts.body.scale.set(0.9, 1.3, 0.25); group.add(mesh(geo('sphere', 0.12, 12), mat('plastic', 0xff3b5c), { pos: [0, 0.5, 0.14] })); }
    return { group, parts };
  }
  parts.body = mesh(geo('sphere', 0.5, 40), mat('plastic', d.color || 0x8fe36b), { pos: [0, 0.5, 0] }); group.add(parts.body); parts.eyeL = eye(-0.17, 0.6, 0.4); parts.eyeR = eye(0.17, 0.6, 0.4); group.add(parts.eyeL, parts.eyeR);
  return { group, parts };
}

// ─── checkpoint arch, goal pad, pod, vehicles ─────────────────────────────
function buildCheckpoint(d = {}) {
  const group = new THREE.Group(); const stone = mat('metal', 0xf4f6ff, { rough: 0.35, metalness: 0.3 }); const ringM = mat('neon', 0x7dff8a, { intensity: 0.4, unique: true }); const gemM = mat('plastic', 0xffd34d, { rough: 0.2, unique: true, emissive: 0xffa000, emissiveIntensity: 0.4 });
  const post = geo('cyl', 0.18, 0.24, 3.2, 20); group.add(mesh(post, stone, { pos: [-1.6, 1.6, 0] }), mesh(post, stone, { pos: [1.6, 1.6, 0] }));
  const ring = mesh(geo('torus', 1.65, 0.16, 64), ringM, { pos: [0, 3.2, 0], cast: false }); group.add(ring);
  const gem = mesh(geo('sphere', 0.28, 24), gemM, { pos: [0, 4.95, 0], cast: false }); group.add(gem);
  const flag = grp(mesh(geo('rbox', 0.9, 0.6, 0.04, 0.02, 2), mat('plastic', 0xff6b8a, { unique: false }), { pos: [0.5, 0, 0] })); flag.position.set(1.6, 3.9, 0); group.add(flag);
  return { group, parts: { flag, ring, gem } };
}
function buildGoalPad() {
  const group = new THREE.Group(); const base = mat('metal', 0xd8dde8, { rough: 0.3, metalness: 0.7 }); const glowM = mat('neon', 0x66e6ff, { intensity: 1.6, unique: true });
  group.add(mesh(geo('cyl', 1.7, 1.9, 0.22, 48), base, { pos: [0, -0.11, 0] }));
  const ring = mesh(geo('torus', 1.35, 0.1, 64), glowM, { pos: [0, 0.06, 0], rot: [Math.PI / 2, 0, 0], cast: false }); group.add(ring);
  const glow = mesh(geo('cyl', 1.1, 1.1, 0.04, 48), glowM, { pos: [0, 0.03, 0], cast: false }); group.add(glow);
  return { group, parts: { ring, glow } };
}
function buildPod() {
  const group = new THREE.Group(); const shell = mat('ceramic', 0xffffff, { rough: 0.2 }); const blue = mat('metal', 0x2f7bff, { rough: 0.3, metalness: 0.5 }); const light = mat('neon', 0x66e6ff, { intensity: 1.2, unique: true });
  group.add(mesh(geo('cyl', 1.1, 1.3, 0.3, 40), blue, { pos: [0, 0.15, 0] }));
  group.add(mesh(geo('sphere', 1.0, 40), shell, { pos: [0, 0.6, 0], scale: [1, 0.6, 1] }));
  const lid = new THREE.Group(); lid.position.set(0, 0.95, -0.95); const dome = mesh(geo('sphere', 1.0, 40), mat('glass', 0xbfe8ff, {}), { pos: [0, 0, 0.95], scale: [0.95, 0.75, 0.95] }); lid.add(dome); group.add(lid);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU; group.add(mesh(geo('sphere', 0.1, 10), light, { pos: [Math.cos(a) * 1.15, 0.28, Math.sin(a) * 1.15], cast: false })); }
  return { group, parts: { lid, light: group.children[group.children.length - 1] } };
}
function buildVehicle(kind = 'rocket') {
  const g = new THREE.Group(); const white = mat('ceramic', 0xffffff, { rough: 0.2 }); const red = mat('plastic', 0xff4d4d, { rough: 0.3 }); const glass = mat('glass', 0xbfe8ff, {}); const metal = mat('metal', 0xc8d4e8, { rough: 0.3, metalness: 0.8 }); const flameM = mat('neon', 0xffa040, { intensity: 2.5, unique: true });
  if (kind === 'rocket') {
    g.add(mesh(geo('capsule', 1.0, 2.6), white, { pos: [0, 2.6, 0] })); g.add(mesh(geo('cone', 1.02, 1.4, 40), red, { pos: [0, 4.6, 0] })); g.add(mesh(geo('sphere', 0.42, 24), glass, { pos: [0, 3.0, 0.78] }));
    for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU; g.add(mesh(geo('rbox', 0.25, 1.4, 1.0, 0.06, 2), red, { pos: [Math.cos(a) * 1.05, 0.8, Math.sin(a) * 1.05], rot: [0, -a, 0] })); }
    g.add(mesh(geo('cyl', 0.5, 0.7, 0.5, 24), metal, { pos: [0, 0.3, 0] })); const flame = mesh(geo('cone', 0.45, 1.2, 20), flameM, { pos: [0, -0.5, 0], rot: [Math.PI, 0, 0], cast: false }); g.add(flame);
    g.userData.idle = (t) => { flame.scale.set(1, 0.8 + Math.sin(t * 30) * 0.2, 1); };
  } else if (kind === 'submarine') {
    g.add(mesh(geo('capsule', 1.1, 2.4), mat('plastic', 0xffd34d, { rough: 0.3 }), { pos: [0, 1.4, 0], rot: [0, 0, Math.PI / 2] })); g.add(mesh(geo('cyl', 0.5, 0.6, 0.8, 24), mat('plastic', 0xffd34d), { pos: [0, 2.6, 0] })); g.add(mesh(geo('sphere', 0.4, 24), glass, { pos: [1.4, 1.5, 0] })); g.add(mesh(geo('torus', 0.5, 0.08, 32), metal, { pos: [-2.2, 1.4, 0], rot: [0, Math.PI / 2, 0] }));
  } else if (kind === 'starship') {
    g.add(mesh(geo('sphere', 1.6, 40), metal, { pos: [0, 1.4, 0], scale: [1.2, 0.35, 1] })); g.add(mesh(geo('sphere', 0.7, 32), glass, { pos: [0, 1.8, 0] })); g.add(mesh(geo('rbox', 0.4, 0.3, 2.4, 0.08, 2), red, { pos: [-1.6, 1.3, -0.4] }), mesh(geo('rbox', 0.4, 0.3, 2.4, 0.08, 2), red, { pos: [1.6, 1.3, -0.4] }));
    const lm = mat('neon', 0x66e6ff, { intensity: 2 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * M.TAU; g.add(mesh(geo('sphere', 0.1, 10), lm, { pos: [Math.cos(a) * 1.6, 1.25, Math.sin(a) * 1.3], cast: false })); }
  } else if (kind === 'balloon' || kind === 'tophat') {
    const bm = mat('plastic', kind === 'tophat' ? 0x2a2a3a : 0xff6b8a, { rough: 0.35 }); const stripes = mat('plastic', 0xffd34d, { rough: 0.35 });
    if (kind === 'tophat') { g.add(mesh(geo('cyl', 1.3, 1.3, 2.4, 40), bm, { pos: [0, 4.4, 0] })); g.add(mesh(geo('cyl', 2.0, 2.0, 0.2, 40), bm, { pos: [0, 3.2, 0] })); g.add(mesh(geo('torus', 1.32, 0.12, 40), red, { pos: [0, 3.5, 0], rot: [Math.PI / 2, 0, 0] })); }
    else { g.add(mesh(geo('sphere', 2.0, 48), bm, { pos: [0, 4.6, 0], scale: [1, 1.15, 1] })); for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.SphereGeometry(2.03, 48, 32, (i / 4) * M.TAU, M.TAU / 8), stripes); w.position.set(0, 4.6, 0); w.scale.set(1, 1.15, 1); w.castShadow = true; g.add(w); } }
    g.add(mesh(geo('rbox', 1.4, 1.0, 1.4, 0.15, 3), mat('textured', 0xb98a52, { kind: 'wood', repeat: 1 }), { pos: [0, 0.5, 0] }));
    const rope = mat('plastic', 0x6b4a2b); for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) g.add(mesh(geo('cyl', 0.03, 0.03, 2.4, 6), rope, { pos: [x * 0.8, 2.0, z * 0.8], rot: [z * 0.25, 0, -x * 0.25] }));
  } else if (kind === 'parrot' || kind === 'owl' || kind === 'goose' || kind === 'dragon') {
    const col = { parrot: 0xff4d4d, owl: 0xb98a52, goose: 0xffd34d, dragon: 0x3fae4a }[kind]; const bm = mat('plastic', col, { rough: 0.5, sheen: 0.6 });
    g.add(mesh(geo('sphere', 1.3, 40), bm, { pos: [0, 1.8, 0], scale: [1, 0.9, 1.5] })); g.add(mesh(geo('sphere', 0.8, 32), bm, { pos: [0, 2.8, 1.5] }));
    g.add(mesh(geo('cone', 0.25, 0.7, 12), mat('plastic', 0xffa000), { pos: [0, 2.7, 2.3], rot: [Math.PI / 2, 0, 0] }));
    const dark = mat('plastic', 0x1a2340); const white2 = mat('plastic', 0xffffff); for (const s of [-1, 1]) { g.add(mesh(geo('sphere', 0.2, 16), white2, { pos: [s * 0.3, 3.0, 2.1] })); g.add(mesh(geo('sphere', 0.1, 10), dark, { pos: [s * 0.3, 3.0, 2.28] })); }
    const wm = mat('plastic', kind === 'dragon' ? 0x2a8a3a : col, { rough: 0.5 }); for (const s of [-1, 1]) { const w = mesh(geo('rbox', 2.6, 0.12, 1.4, 0.06, 2), wm, { pos: [s * 1.9, 2.2, 0], rot: [0, 0, s * 0.25] }); g.add(w); g.userData['wing' + (s > 0 ? 'R' : 'L')] = w; }
    g.userData.idle = (t) => { if (g.userData.wingL) { g.userData.wingL.rotation.z = -0.25 + Math.sin(t * 3) * 0.3; g.userData.wingR.rotation.z = 0.25 - Math.sin(t * 3) * 0.3; } };
    if (kind === 'owl') { for (const s of [-1, 1]) g.add(mesh(geo('cone', 0.2, 0.5, 8), bm, { pos: [s * 0.5, 3.5, 1.4] })); }
  }
  return g;
}

// ─── platforms, discs, bouncers, toys ─────────────────────────────────────
function buildPlatform(w = 3, d = 3, h = 0.5, look = 'metal') {
  const g = new THREE.Group();
  const top = look === 'grass' ? mat('textured', 0x6fd05a, { kind: 'grass', repeat: 1 }) : look === 'candy' ? mat('plastic', 0xff8fc8, { rough: 0.25 }) : look === 'wood' ? mat('textured', 0xb98a52, { kind: 'planks' }) : look === 'cloud' ? mat('plastic', 0xffffff, { rough: 0.9, sheen: 1 }) : mat('metal', 0xd8dde8, { rough: 0.3, metalness: 0.7 });
  const side = look === 'grass' ? mat('textured', 0x8b5a2b, { kind: 'dirt' }) : look === 'metal' ? mat('metal', 0x5c6a8a, { rough: 0.35, metalness: 0.8 }) : top;
  g.add(mesh(geo('rbox', w, h, d, 0.12, 3), side, { pos: [0, -h / 2, 0] })); g.add(mesh(geo('rbox', w * 0.96, 0.08, d * 0.96, 0.04, 2), top, { pos: [0, 0.0, 0] }));
  if (look === 'metal') { const lm = mat('neon', 0x66e6ff, { intensity: 1.5 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(mesh(geo('sphere', 0.08, 10), lm, { pos: [x * (w / 2 - 0.25), 0.02, z * (d / 2 - 0.25)], cast: false })); }
  return mergeParts(g);
}
function buildDisc(r = 2.2, h = 0.5, look = 'metal') {
  const g = new THREE.Group(); const top = look === 'grass' ? mat('textured', 0x6fd05a, { kind: 'grass' }) : look === 'wood' ? mat('textured', 0xb98a52, { kind: 'planks' }) : mat('metal', 0xd8dde8, { rough: 0.3, metalness: 0.7 }); const side = look === 'grass' ? mat('textured', 0x8b5a2b, { kind: 'dirt' }) : mat('metal', 0x5c6a8a, { rough: 0.35, metalness: 0.8 });
  g.add(mesh(geo('cyl', r, r * 0.9, h, 48), side, { pos: [0, -h / 2, 0] })); g.add(mesh(geo('cyl', r * 0.97, r * 0.97, 0.06, 48), top, { pos: [0, 0.0, 0] }));
  const arrow = mat('plastic', 0xffd34d, { rough: 0.3 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU; g.add(mesh(geo('rbox', 0.5, 0.04, 0.25, 0.02, 2), arrow, { pos: [Math.cos(a) * r * 0.6, 0.05, Math.sin(a) * r * 0.6], rot: [0, -a, 0], cast: false })); }
  return mergeParts(g);
}
function buildBouncer(kind = 'mushroom', r = 1.2, top = 0.9, d = {}) {
  const g = new THREE.Group(); const parts = {};
  if (kind === 'mushroom') {
    g.add(mesh(geo('cyl', r * 0.35, r * 0.45, top * 0.75, 24), mat('plastic', 0xfff3e0, { rough: 0.6 }), { pos: [0, top * 0.37, 0] }));
    const cap = new THREE.Group(); cap.position.y = top * 0.7; const cm = mat('plastic', d.color || 0xff5c5c, { rough: 0.3, clearcoat: 1 }); cap.add(mesh(geo('sphere', r, 40), cm, { pos: [0, 0, 0], scale: [1, (top * 0.3) / r + 0.35, 1] }));
    const dot = mat('plastic', 0xffffff, { rough: 0.4 }); const rr = new RNG(M.hash('m' + r)); for (let i = 0; i < 6; i++) { const a = rr.range(0, M.TAU), rad = rr.range(0.3, 0.8) * r; cap.add(mesh(geo('sphere', 0.12 + rr.range(0, 0.08), 12), dot, { pos: [Math.cos(a) * rad, 0.3 * r * (1 - rad / r) + 0.15, Math.sin(a) * rad], cast: false })); }
    g.add(cap); parts.cap = cap;
  } else if (kind === 'jelly') {
    const cap = mesh(geo('rbox', r * 2, top, r * 2, 0.25, 4), mat('jelly', d.color || 0x7dde6a, { thickness: 1.5, hero: true }), { pos: [0, top / 2, 0] }); g.add(cap); parts.cap = cap;
  } else if (kind === 'cupcake') {
    g.add(mesh(geo('cyl', r * 0.8, r * 0.6, top * 0.55, 32), mat('plastic', 0xff9fcf, { rough: 0.5 }), { pos: [0, top * 0.27, 0] }));
    const cap = new THREE.Group(); cap.position.y = top * 0.5; cap.add(mesh(geo('sphere', r * 0.85, 40), mat('plastic', 0xfff0f8, { rough: 0.35, clearcoat: 1 }), { scale: [1, 0.6, 1] })); cap.add(mesh(geo('sphere', 0.2, 16), mat('plastic', 0xff3b5c, { rough: 0.2 }), { pos: [0, r * 0.55, 0] })); g.add(cap); parts.cap = cap;
  } else if (kind === 'drum') {
    g.add(mesh(geo('cyl', r, r * 0.9, top, 40), mat('textured', 0xb98a52, { kind: 'wood' }), { pos: [0, top / 2, 0] })); const cap = mesh(geo('cyl', r * 0.95, r * 0.95, 0.06, 40), mat('plastic', 0xffe6c0, { rough: 0.7, sheen: 0.5 }), { pos: [0, top, 0] }); g.add(cap); parts.cap = cap;
  } else if (kind === 'nest') {
    const cap = new THREE.Group(); cap.add(mesh(geo('torus', r * 0.75, r * 0.28, 48), mat('textured', 0xb98a52, { kind: 'wood' }), { pos: [0, top * 0.6, 0], rot: [Math.PI / 2, 0, 0] })); cap.add(mesh(geo('cyl', r * 0.6, r * 0.5, top * 0.5, 32), mat('plastic', 0xd8c090, { rough: 0.8 }), { pos: [0, top * 0.25, 0] })); g.add(cap); parts.cap = cap;
  } else { // trampoline
    const legs = mat('metal', 0x5c6a8a, { rough: 0.3, metalness: 0.8 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * M.TAU + 0.4; g.add(mesh(geo('cyl', 0.06, 0.06, top, 10), legs, { pos: [Math.cos(a) * r * 0.8, top / 2, Math.sin(a) * r * 0.8] })); }
    const cap = new THREE.Group(); cap.position.y = top; cap.add(mesh(geo('torus', r, 0.12, 48), mat('plastic', 0x2f7bff, { rough: 0.3 }), { rot: [Math.PI / 2, 0, 0] })); cap.add(mesh(geo('cyl', r * 0.92, r * 0.92, 0.05, 48), mat('fabric', 0x1a2340, {}), { pos: [0, 0, 0] })); g.add(cap); parts.cap = cap;
  }
  return { group: g, parts };
}
function buildBall(r = 0.55, d = {}) {
  const g = new THREE.Group(); const cols = [0xff5c5c, 0xffffff, 0x4fa3ff, 0xffffff, 0xffd34d, 0xffffff];
  for (let i = 0; i < 6; i++) { const m = mesh(geo('sphere', r, 32), mat('plastic', cols[i], { rough: 0.3, clearcoat: 1 })); m.geometry = new THREE.SphereGeometry(r, 32, 24, (i / 6) * M.TAU, M.TAU / 6); g.add(m); }
  return g;
}
function buildToyBlock(size = 1, color = 0xff5c5c) { const g = new THREE.Group(); g.add(mesh(geo('rbox', size, size, size, 0.12, 4), mat('plastic', color, { rough: 0.35, clearcoat: 1 }), { pos: [0, size / 2, 0] })); g.add(mesh(geo('sphere', size * 0.22, 20), mat('plastic', 0xffffff, { rough: 0.3 }), { pos: [0, size / 2, size / 2 - size * 0.1], scale: [1, 1, 0.5] })); return mergeParts(g); }

// ─── static scenery (decks, islands, ramps, props) merged by material ─────
const SCENERY = {};
function registerScenery(kind, fn) { SCENERY[kind] = fn; }
function deckMats(theme, item) {
  const look = Object.assign({}, theme.deck || {}, item.look || {}, item);
  const topKind = look.top || 'grass', sideKind = look.side || 'dirt';
  // floors are kept mostly diffuse (even metal kinds) so sunlight and bloom never wash out where Leo can stand
  const top = topKind === 'none' ? null : mat('textured', look.topColor === undefined ? (topKind === 'grass' ? 0x6fd05a : 0xffffff) : look.topColor, { kind: topKind, repeat: look.repeat || 1, rough: look.topRough === undefined ? 0.8 : look.topRough, metal: look.metal === undefined ? false : look.metal });
  const side = mat('textured', look.sideColor === undefined ? (sideKind === 'dirt' ? 0x8b5a2b : 0xffffff) : look.sideColor, { kind: sideKind, repeat: look.repeat || 1, rough: look.sideRough === undefined ? 0.85 : look.sideRough, metal: look.metal === undefined ? false : look.metal });
  return { top, side, look };
}
registerScenery('deck', (it, theme) => {
  const { top, side, look } = deckMats(theme, it); const g = new THREE.Group();
  const h = it.h || 1; const body = mesh(geo('rbox', it.w, h, it.d, Math.min(0.25, h * 0.3), 4), side, { pos: [0, -h / 2, 0], static: true }); g.add(body);
  if (top) g.add(mesh(geo('rbox', it.w + 0.1, 0.22, it.d + 0.1, 0.1, 3), top, { pos: [0, -0.1, 0], static: true }));
  if (look.underside !== false && h >= 1) { g.add(mesh(geo('rbox', it.w * 0.75, h * 0.9, it.d * 0.75, 0.3, 4), mat('textured', look.rockColor || 0x6f6a7a, { kind: 'rock', repeat: 1 }), { pos: [0, -h - h * 0.4, 0], static: true })); }
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('round', (it, theme) => {
  const { top, side, look } = deckMats(theme, it); const g = new THREE.Group(); const h = it.h || 1.2;
  g.add(mesh(geo('cyl', it.r, it.r * 0.92, h, 48), side, { pos: [0, -h / 2, 0], static: true }));
  if (top) g.add(mesh(geo('cyl', it.r + 0.06, it.r + 0.02, 0.22, 48), top, { pos: [0, -0.1, 0], static: true }));
  if (look.underside !== false) g.add(mesh(geo('cone', it.r * 0.85, h * 1.6, 32), mat('textured', look.rockColor || 0x6f6a7a, { kind: 'rock' }), { pos: [0, -h - h * 0.8, 0], rot: [Math.PI, 0, 0], static: true }));
  g.position.set(it.x, it.y, it.z); return g;
});
registerScenery('ramp', (it, theme) => {
  const { top, side } = deckMats(theme, it); const g = new THREE.Group();
  const len = Math.hypot(it.d, it.hi - it.lo), ang = Math.atan2(it.hi - it.lo, it.d); const h = it.h || 1;
  const slab = mesh(geo('rbox', it.w, 0.3, len, 0.08, 3), top || side, { static: true }); slab.position.set(0, (it.lo + it.hi) / 2 - 0.15 * Math.cos(ang), 0); slab.rotation.x = -ang; g.add(slab);
  const body = mesh(geo('rbox', it.w * 0.9, h, len * 0.96, 0.1, 3), side, { static: true }); body.position.set(0, (it.lo + it.hi) / 2 - h / 2 - 0.1, 0); body.rotation.x = -ang; g.add(body);
  g.position.set(it.x, 0, it.z); g.rotation.y = it.yaw || 0; return g;
});
registerScenery('wall', (it, theme) => { const m = mat('textured', it.color || 0xe8e0d0, { kind: it.tex || 'wall', repeat: 1 }); const w = mesh(geo('rbox', it.w, it.h, it.d, 0.06, 3), m, { pos: [it.x, it.y + it.h / 2, it.z], rot: [0, it.yaw || 0, 0], static: true }); return w; });
registerScenery('rock', (it) => { const r = it.r || 0.6; const g = mesh(geo('sphere', r, 20), mat('textured', it.color || 0x8a8798, { kind: 'rock' }), { pos: [it.x, it.y + r * 0.5, it.z], scale: [1, 0.7, 0.85], rot: [0, it.yaw || 0, 0], static: true }); return g; });
registerScenery('flower', (it) => { const g = new THREE.Group(); const stem = mat('plastic', 0x3f9f3a); const petal = mat('plastic', it.color || 0xff6b8a, { rough: 0.4 }); const centre = mat('plastic', 0xffe066, { rough: 0.3 }); g.add(mesh(geo('cyl', 0.03, 0.04, 0.5, 8), stem, { pos: [0, 0.25, 0], static: true })); for (let i = 0; i < 5; i++) { const a = (i / 5) * M.TAU; g.add(mesh(geo('sphere', 0.1, 10), petal, { pos: [Math.cos(a) * 0.13, 0.52, Math.sin(a) * 0.13], scale: [1, 0.5, 1], static: true, cast: false })); } g.add(mesh(geo('sphere', 0.08, 10), centre, { pos: [0, 0.54, 0], static: true, cast: false })); g.position.set(it.x, it.y, it.z); return g; });
registerScenery('grass', (it) => { const g = new THREE.Group(); const m = mat('plastic', it.color || 0x7fd36a, { rough: 0.7 }); const r = new RNG(M.hash('g' + it.x + ',' + it.z)); for (let i = 0; i < (it.n || 5); i++) { g.add(mesh(geo('cone', 0.06, 0.4 + r.range(0, 0.3), 5), m, { pos: [r.range(-0.4, 0.4), 0.2, r.range(-0.4, 0.4)], rot: [r.range(-0.2, 0.2), 0, r.range(-0.2, 0.2)], static: true, cast: false })); } g.position.set(it.x, it.y, it.z); return g; });
registerScenery('toyblocks', (it) => { const g = new THREE.Group(); const cols = [0xff5c5c, 0x4fa3ff, 0xffd34d, 0x7dde6a]; const r = new RNG(M.hash('t' + it.x)); const n = it.n || 4; for (let i = 0; i < n; i++) { const s = 0.5; const b = buildToyBlock(s, cols[i % 4]); b.position.set(r.range(-0.8, 0.8), i < 2 ? 0 : s, r.range(-0.8, 0.8)); b.rotation.y = r.range(0, 1); b.traverse(o => { if (o.isMesh) o.userData.static = true; }); g.add(b); } g.position.set(it.x, it.y, it.z); return g; });
registerScenery('fence', (it) => { const g = new THREE.Group(); const m = mat('textured', 0xf0e6d2, { kind: 'planks' }); const n = Math.max(2, Math.round(it.len / 1.2)); for (let i = 0; i <= n; i++) g.add(mesh(geo('rbox', 0.12, 0.9, 0.12, 0.03, 2), m, { pos: [-it.len / 2 + (i / n) * it.len, 0.45, 0], static: true })); g.add(mesh(geo('rbox', it.len, 0.1, 0.08, 0.02, 2), m, { pos: [0, 0.7, 0], static: true })); g.add(mesh(geo('rbox', it.len, 0.1, 0.08, 0.02, 2), m, { pos: [0, 0.35, 0], static: true })); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g; });
registerScenery('house', (it) => { const g = new THREE.Group(); const w = it.w || 3, h = it.h || 3, d = it.d || 3; g.add(mesh(geo('rbox', w, h, d, 0.1, 3), mat('textured', it.color || 0xfff0d8, { kind: 'wall' }), { pos: [0, h / 2, 0], static: true })); g.add(mesh(geo('cone', Math.max(w, d) * 0.8, h * 0.6, 4), mat('plastic', it.roof || 0xff6b6b, { rough: 0.5 }), { pos: [0, h + h * 0.3, 0], rot: [0, Math.PI / 4, 0], static: true })); g.add(mesh(geo('rbox', 0.8, 1.4, 0.1, 0.05, 2), mat('plastic', 0x8b5a2b), { pos: [0, 0.7, d / 2 + 0.02], static: true })); const win = mat('neon', 0xffe6a0, { intensity: 0.8 }); g.add(mesh(geo('rbox', 0.7, 0.7, 0.1, 0.05, 2), win, { pos: [-w * 0.3, h * 0.6, d / 2 + 0.02], static: true, cast: false }), mesh(geo('rbox', 0.7, 0.7, 0.1, 0.05, 2), win, { pos: [w * 0.3, h * 0.6, d / 2 + 0.02], static: true, cast: false })); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; g.rotation.z = it.tilt || 0; return g; });
registerScenery('pillar', (it) => mesh(geo('cyl', it.r || 0.3, (it.r || 0.3) * 1.1, it.h || 3, 24), mat('metal', it.color || 0xd8dde8, { rough: 0.3, metalness: 0.6 }), { pos: [it.x, it.y + (it.h || 3) / 2, it.z], static: true }));
registerScenery('lamp', (it) => { const g = new THREE.Group(); g.add(mesh(geo('cyl', 0.06, 0.09, it.h || 2.6, 12), mat('metal', 0x5c6a8a, { rough: 0.3, metalness: 0.8 }), { pos: [0, (it.h || 2.6) / 2, 0], static: true })); g.add(mesh(geo('sphere', 0.25, 20), mat('neon', it.color || 0xfff0b0, { intensity: 2 }), { pos: [0, (it.h || 2.6) + 0.2, 0], static: true, cast: false })); g.position.set(it.x, it.y, it.z); return g; });
registerScenery('sign', (it) => { const g = new THREE.Group(); g.add(mesh(geo('cyl', 0.05, 0.06, 1.3, 10), mat('textured', 0xb98a52, { kind: 'wood' }), { pos: [0, 0.65, 0], static: true })); const board = mesh(geo('rbox', 1.0, 0.6, 0.08, 0.05, 2), mat('textured', 0xd9a066, { kind: 'planks' }), { pos: [0, 1.3, 0], static: true }); g.add(board); g.add(mesh(geo('cone', 0.16, 0.4, 3), mat('plastic', 0xff5c5c), { pos: [0.25, 1.3, 0.06], rot: [0, 0, -Math.PI / 2], static: true, cast: false })); g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g; });

function buildScenery(list, theme) {
  const root = new THREE.Group(); root.name = 'scenery';
  const buckets = new window.Map(); // material.uuid + chunk → geometries
  const keep = [];
  for (const it of list) {
    const fn = SCENERY[it.kind]; if (!fn) { continue; }
    let obj; try { obj = fn(it, theme); } catch (e) { console.warn('scenery failed', it.kind, e); continue; }
    if (!obj) continue; obj.updateMatrixWorld(true);
    obj.traverse(o => {
      if (!o.isMesh) return;
      if (!o.userData.static || !o.geometry.index && !o.geometry.attributes.position) { keep.push(o); return; }
      const cx = Math.floor((o.matrixWorld.elements[12]) / 60), cz = Math.floor((o.matrixWorld.elements[14]) / 60);
      const key = o.material.uuid + '|' + cx + '|' + cz + '|' + (o.castShadow ? 1 : 0);
      let b = buckets.get(key); if (!b) { b = { material: o.material, geos: [], cast: o.castShadow }; buckets.set(key, b); }
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); b.geos.push(g);
    });
  }
  for (const b of buckets.values()) {
    try {
      const geos = b.geos.map(g => g.index ? g.toNonIndexed() : g); for (const g of geos) { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k); }
      const merged = BufferGeometryUtils.mergeGeometries(geos, false); if (!merged) continue;
      const m = new THREE.Mesh(merged, b.material); m.castShadow = b.cast; m.receiveShadow = true; m.userData.merged = true; root.add(m);
    } catch (e) { console.warn('merge failed', e); }
  }
  // non-static meshes keep their own transforms (reparent with world matrix)
  for (const o of keep) { const m = o.clone(); m.applyMatrix4(o.matrixWorld); root.add(m); }
  return root;
}
// optional extra decor per level (instanced grass etc.) — themed parts may override via theme.decor(data)
function buildDecor(data, theme) { try { if (typeof theme.decor === 'function') return theme.decor(data); } catch (e) { console.warn('decor failed', e); } return null; }
