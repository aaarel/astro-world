// ───────────────────────────────────────────────────────────────────────────
// 06f_entities_galaxies.js — Worlds 6–13 · galaxy mechanics
// puzzle pieces, secret portals, camouflaged decks, the serpent ride, tentacle lifts and the
// chunk manager (hides far scenery chunks, keeps the star-trail landing as the safe spot,
// animates the big background creatures). Visual builders live in 03f_models_galaxies.js and
// are only called from build() (never in HEADLESS).
// ───────────────────────────────────────────────────────────────────────────

// ─── puzzle piece: a floating glowing jigsaw tile; touching it fills a slice of the world's picture ─
class EPiece extends Entity {
  constructor(game, d) { super(game, d); this.taken = false; this.n = d.n || 0; this.phase = rng.range(0, M.TAU); this.r = d.r || 1.2; }
  reset() { super.reset(); this.taken = false; if (this.obj) this.obj.scale.setScalar(1); }
  update(dt) {
    super.update(dt); if (this.taken) return; const P = this.P; if (P.bubble > 0 || P.state === 'cutscene') return;
    const d = this.pos.distanceTo(_tmpA.set(P.pos.x, P.pos.y + 0.6, P.pos.z));
    if (d < this.r * Math.max(1, P.scale)) this.take();
  }
  take() {
    this.taken = true; this.alive = false; const g = this.game;
    g.piece(this); g.fx.sparkle(this.pos, 24, this.d.color || 0xa0e0ff); g.fx.confetti(this.pos, 12); g.input.rumble(0.4, 0.6, 160); g.hitStop(20);
    if (this.obj) this.obj.visible = false;
  }
  build() { this.obj = buildPuzzlePiece(this.d); this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { if (!this.obj || !this.alive) return; const t = this.game.renderTime; this.obj.position.set(this.pos.x, this.pos.y + Math.sin(t * 2 + this.phase) * 0.15, this.pos.z); this.obj.rotation.y = t * 1.3 + this.phase; this.obj.rotation.z = Math.sin(t * 1.1 + this.phase) * 0.12; }
}
registerEntity('piece', EPiece);

// ─── secret portal: a swirly iridescent ring on a little moon; each found portal lights a star on the Lost Galaxy's lock ─
class EPortal extends Entity {
  constructor(game, d) { super(game, d); this.found = false; this.r = d.r || 1.3; }
  reset() { super.reset(); this.found = false; }
  update(dt) {
    super.update(dt); if (this.found) return; const P = this.P; if (P.bubble > 0 || P.state === 'cutscene') return;
    if (this.near(this.r, 2.2)) {
      this.found = true; const g = this.game; g.portal(this);
      const p = this.pos.clone().setY(this.pos.y + 1.2); g.fx.sparkle(p, 40, this.d.color || 0xd08dff); g.fx.confetti(p, 20); g.fx.ring(this.pos, this.d.color || 0xd08dff, 2.6); g.cam.shake(0.12); g.input.rumble(0.5, 0.7, 260); g.hitStop(30);
    }
  }
  build() { const m = buildPortal(this.d); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) {
    if (!this.obj) return; const t = this.game.renderTime, p = this.parts; const k = this.found ? 2.4 : 1;
    if (p.ring) { p.ring.rotation.y = t * 0.9 * k; p.ring.rotation.x = Math.sin(t * 0.7) * 0.25; }
    if (p.swirl) { p.swirl.rotation.z = -t * 1.8 * k; if (p.swirl.material) p.swirl.material.opacity = 0.55 + Math.sin(t * 3) * 0.15; }
    if (p.sparks) for (let i = 0; i < p.sparks.length; i++) { const s = p.sparks[i]; const a = t * 1.6 * k + (i / p.sparks.length) * M.TAU; s.position.set(Math.cos(a) * 1.7, 1.3 + Math.sin(a * 2) * 0.5, Math.sin(a) * 1.7); }
    this.obj.position.y = this.pos.y + Math.sin(t * 1.4) * 0.08;
  }
}
registerEntity('portal', EPortal);

// ─── camouflaged deck: a solid collider whose mesh fades in within 6 m (a faint shimmer outline stays visible) ─
class ECamo extends Entity {
  constructor(game, d) {
    super(game, d); this.w = d.w || 3; this.dd = d.d || 3; this.h = d.h || 0.6; this.yaw = d.yaw || 0; this.fade = 0;
    this.col = this.addCollider(Col.box(this.pos.x, this.pos.y - this.h / 2, this.pos.z, this.w / 2, this.h / 2, this.dd / 2, { yaw: this.yaw, surface: 'default' }));
  }
  // 1 within 5 m of the deck centre, 0 beyond 9 m (the fade target the renderer eases toward)
  static reveal(dist) { return M.smoothstep(9, 5, dist); }
  get revealed() { return ECamo.reveal(this.dist2d()); }
  build() { const m = buildCamoDeck(this.w, this.dd, this.h, this.d); this.obj = m.group; this.body = m.body; this.outline = m.outline; this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render(alpha, dt) {
    if (!this.body) return; const P = this.P; const p = P.renderPos || P.pos; const want = ECamo.reveal(M.dist2d(this.pos.x, this.pos.z, p.x, p.z));
    this.fade = M.damp(this.fade, want, 6, dt || 0.016); const t = this.game.renderTime;
    for (const m of this.body) if (m.material) { m.material.opacity = 0.04 + 0.96 * this.fade; }
    if (this.outline && this.outline.material) this.outline.material.opacity = 0.35 + 0.25 * Math.sin(t * 3 + this.pos.x) + 0.4 * this.fade;
  }
}
registerEntity('camo', ECamo);

// ─── serpent ride: Leo stands on the head of a giant serpent that carries him between two points.
// The head follows a closed loop (ride section from → to, then a dive under the sea and back) at a
// constant speed and pauses at both ends so Leo can get on and off; the body follows the same curve.
class ESerpent extends Entity {
  constructor(game, d) {
    super(game, d); this.from = V3(...d.from); this.to = V3(...d.to); this.pos.copy(this.from); this.prevPos.copy(this.pos);
    this.speed = d.speed || 3.0; this.pause = d.pause === undefined ? 3.0 : d.pause; this.w = d.w || 2.6; this.dd = d.d || 2.6; this.h = d.h || 0.6; this.segs = d.segs || 14; this.spacing = d.spacing || 1.15;
    const f = this.from, t = this.to; const dir = t.clone().sub(f); const len = dir.length() || 1; dir.divideScalar(len); const dive = d.dive || 9; const side = V3(-dir.z, 0, dir.x);
    // ride section as collinear points (keeps the Catmull-Rom straight and level), level run-outs at both
    // ends so the head neither bumps nor dips at the stops, then the dive loop below the surface
    const pts = []; for (let i = 0; i <= 6; i++) pts.push(f.clone().lerp(t, i / 6));
    pts.push(t.clone().addScaledVector(dir, 3), t.clone().addScaledVector(dir, 6).add(V3(0, -3, 0)), t.clone().addScaledVector(dir, 8).addScaledVector(side, 2).add(V3(0, -dive, 0)), f.clone().lerp(t, 0.5).addScaledVector(side, 4).add(V3(0, -dive - 2, 0)), f.clone().addScaledVector(dir, -8).addScaledVector(side, 2).add(V3(0, -dive, 0)), f.clone().addScaledVector(dir, -6).add(V3(0, -3, 0)), f.clone().addScaledVector(dir, -3));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5); this.len = this.curve.getLength(); this.uTo = len / this.len;
    this.u = 0; this.wait = this.pause; this.phaseName = 'from'; this.delta = V3();
    this.col = this.addCollider(Col.box(this.pos.x, this.pos.y - this.h / 2, this.pos.z, this.w / 2, this.h / 2, this.dd / 2, { surface: 'scales' }), true);
  }
  reset() { super.reset(); this.pos.copy(this.from); this.prevPos.copy(this.pos); this.u = 0; this.wait = this.pause; this.phaseName = 'from'; this.syncCol(); }
  syncCol() { const c = this.col; c.x = this.pos.x; c.y = this.pos.y - this.h / 2; c.z = this.pos.z; this.L.colliders.refresh(c); }
  update(dt) {
    super.update(dt); this.prevPos.copy(this.pos);
    if (this.wait > 0) { this.wait -= dt; return; }
    const before = this.u; let u = this.u + (this.speed * dt) / this.len; let pause = false;
    if (before < this.uTo && u >= this.uTo) { u = this.uTo; pause = true; this.phaseName = 'to'; } // reached the far end
    if (u >= 1) { u = 0; pause = true; this.phaseName = 'from'; } // back at the start
    this.u = u; const p = u === 0 ? this.from : (u === this.uTo ? this.to : this.curve.getPointAt(u));
    this.delta.subVectors(p, this.pos); this.pos.copy(p); this.syncCol(); this.carryPlayer(this.delta.x, this.delta.y, this.delta.z);
    if (pause) this.wait = this.pause;
  }
  safeSpot() { return null; }
  arrivesAt(target, tol = 1.2) { return this.pos.distanceTo(target) < tol; }
  // body segment k (1..segs) sits k·spacing behind the head along the loop
  segmentPoint(k, out) { let u = this.u - (k * this.spacing) / this.len; u = ((u % 1) + 1) % 1; return this.curve.getPointAt(u, out); }
  build() { const m = buildSerpent(this.d, this.segs); this.obj = m.group; this.head = m.head; this.body = m.body; this.jaw = m.jaw; return this.obj; }
  render(alpha) {
    if (!this.obj) return; const t = this.game.renderTime; const hp = _tmpA.lerpVectors(this.prevPos, this.pos, alpha);
    this.head.position.copy(hp); const tg = this.curve.getTangentAt(this.u); this.head.rotation.y = Math.atan2(tg.x, tg.z); this.head.rotation.x = -Math.asin(M.clamp(tg.y, -1, 1)) * 0.6;
    if (this.jaw) this.jaw.rotation.x = 0.15 + Math.sin(t * 1.5) * 0.12;
    let prev = this.head.position;
    for (let k = 0; k < this.body.length; k++) {
      const m = this.body[k]; const q = this.segmentPoint(k + 1, _tmpB); const wave = Math.sin(t * 2.2 - k * 0.6) * 0.18 * Math.min(1, k / 3);
      m.position.set(q.x, q.y + Math.abs(Math.sin(t * 1.6 - k * 0.5)) * 0.08, q.z); m.position.x += wave * Math.cos(this.head.rotation.y); m.position.z -= wave * Math.sin(this.head.rotation.y);
      m.lookAt(prev); prev = m.position;
    }
  }
}
registerEntity('serpent', ESerpent);

// ─── tentacle lift: a mover whose pad is held up by a purple tentacle reaching up from the deep ─
class ETentacle extends EMover {
  constructor(game, d) { super(game, Object.assign({ speed: 2.4, pause: 2.2, w: 2.8, d: 2.8, h: 0.6, surface: 'soft' }, d)); this.base = V3(...(d.base || [this.from.x + 2, this.from.y - 9, this.from.z])); }
  build() { const m = buildTentacleLift(this.d, this.w); this.obj = m.group; this.pad = m.pad; this.beads = m.beads; this.obj.position.set(0, 0, 0); return this.obj; }
  render(alpha) {
    if (!this.pad) return; const p = _tmpA.lerpVectors(this.prevPos, this.pos, alpha); const t = this.game.renderTime; this.pad.position.copy(p); this.pad.rotation.y = Math.sin(t * 0.8) * 0.1;
    // a quadratic curve from the base to just under the pad, bulging sideways; beads sit along it
    const n = this.beads.length; const mid = _tmpB.set((this.base.x + p.x) / 2 + Math.sin(t * 0.9) * 1.2 + 1.5, (this.base.y + p.y) / 2 - 1.0, (this.base.z + p.z) / 2 + Math.cos(t * 0.7) * 1.2);
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, v = 1 - u; const b = this.beads[i]; b.position.set(v * v * this.base.x + 2 * u * v * mid.x + u * u * p.x, v * v * this.base.y + 2 * u * v * mid.y + u * u * (p.y - 0.5), v * v * this.base.z + 2 * u * v * mid.z + u * u * p.z); const s = 0.9 - u * 0.5; b.scale.setScalar(s * (1 + Math.sin(t * 3 + i) * 0.05)); }
  }
}
registerEntity('tentacle', ETentacle);

// ─── updraft column: floats Leo up at a steady speed, tapering near the top so he hovers there.
// (The shared current:'updraft' only adds 3×strength per second, which gravity cancels because
// entities update before the player; this one sets a rise speed directly.) Exposes `inside` and
// `pos` like ECurrent so the robot's updraft step works unchanged.
class EUpdraft extends Entity {
  constructor(game, d) { super(game, d); this.kind = 'updraft'; this.r = d.r || 1.4; this.hgt = d.h || 7; this.rise = d.rise || 6.5; this.inside = false; }
  contains(p) { return p.y >= this.pos.y - 0.3 && p.y <= this.pos.y + this.hgt && M.dist2d(p.x, p.z, this.pos.x, this.pos.z) <= this.r; }
  update(dt) {
    super.update(dt); const P = this.P; const was = this.inside;
    this.inside = this.contains(P.pos) && P.bubble <= 0 && P.state !== 'cutscene' && !P.controller;
    if (!this.inside) return;
    const top = this.pos.y + this.hgt; const want = M.clamp((top - 0.6 - P.pos.y) * 2.5, 1.2, this.rise);
    P.vel.y = Math.max(P.vel.y, want); P.grounded = false; P.groundCol = null; P.hoverLeft = this.game.diff.hover; P.hoverUsed = false; P.jumping = false;
    const k = 1 - Math.exp(-3 * dt); P.pos.x += (this.pos.x - P.pos.x) * k * 0.5; P.pos.z += (this.pos.z - P.pos.z) * k * 0.5; P.lastGroundY = Math.max(P.lastGroundY, P.pos.y - 1);
    if (!was) this.game.sfx('hover', { pos: P.pos, vol: 0.5 }); if (Math.floor(this.t * 30) % 3 === 0) this.game.fx.puff(P.pos.clone().setY(P.pos.y - 0.3), 1, 0xffffff);
  }
  build() { this.obj = lookFor('current', 'updraft', Object.assign({ look: 'galaxy' }, this.d)) || new THREE.Group(); this.obj.position.copy(this.pos); return this.obj; }
  render() { if (!this.obj || Math.floor(this.game.renderTime * 60) % 5 !== 0) return; const a = this.game.renderTime * 2 + this.pos.x; const p = V3(this.pos.x + Math.cos(a) * this.r * 0.6, this.pos.y + 0.2, this.pos.z + Math.sin(a) * this.r * 0.6); this.game.fx.spawnRound(p, 1, { color: this.d.color || 0xffffff, upMin: 3, upMax: 5, out: 0.3, g: 0, drag: 0.2, lifeMin: 0.8, lifeMax: 1.3, sizeMin: 0.3, sizeMax: 0.6 }); }
}
registerEntity('gxupdraft', EUpdraft);

// ─── chunk manager: one per galaxy. Hides merged scenery chunks farther than `radius` from Leo,
// keeps the star trail's landing as the safe spot while riding it, animates the background decor.
class EChunkManager extends Entity {
  constructor(game, d) {
    super(game, d); this.alwaysUpdate = true; this.radius = d.radius || 90; this.chunks = null; this.decorObjs = [];
    const lvl = this.L; if (lvl && !lvl.areaAt && lvl.data && lvl.data.areaAt) lvl.areaAt = lvl.data.areaAt; // shim until the runtime copies it
  }
  // pure culling rule shared with the tests: a chunk is visible when its bounding circle is within `radius` of (px, pz)
  static cull(chunks, px, pz, radius) { let changed = 0; for (const c of chunks) { const vis = M.dist2d(px, pz, c.x, c.z) <= radius + (c.r || 0); if (c.obj && c.obj.visible !== vis) { c.obj.visible = vis; changed++; } c.visible = vis; } return changed; }
  update(dt) {
    super.update(dt); const P = this.P; const c = P.controller;
    // riding a star trail: the trail's landing point is where a fall should bring Leo back to
    if (c && c.d && c.d.landing && c.riding) { const l = c.d.landing; P.lastSafe = { x: l[0], y: l[1], z: l[2], facing: P.facing }; }
  }
  collectChunks() {
    const out = []; const root = this.L.group; if (!root) return out;
    root.traverse(o => { if (o.isMesh && o.userData.merged && o.geometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere; out.push({ obj: o, x: bs.center.x, z: bs.center.z, r: bs.radius }); } });
    for (const d of this.decorObjs) if (!d.always) out.push({ obj: d.obj, x: d.x, z: d.z, r: d.r || 20 });
    return out;
  }
  build() { this.obj = new THREE.Group(); this.obj.name = 'galaxy-decor'; for (const d of this.d.decor || []) { try { const o = buildGalaxyDecor(d, this.d.theme); if (o) { this.obj.add(o.group); this.decorObjs.push({ obj: o.group, x: d.x, z: d.z, r: o.r || 24, always: !!d.big, animate: o.animate }); } } catch (e) { console.warn('galaxy decor failed', d.kind, e); } } return this.obj; }
  render(alpha, dt) {
    if (!this.obj) return; const P = this.P; const p = P.renderPos || P.pos;
    if (!this.chunks || (this.game.frameCount & 255) === 0) this.chunks = this.collectChunks();
    if ((this.game.frameCount & 3) === 0) EChunkManager.cull(this.chunks, p.x, p.z, this.radius);
    const t = this.game.renderTime; for (const d of this.decorObjs) if (d.animate && d.obj.visible) d.animate(t, dt || 0.016, p);
    // star-trail sparkles twinkle (the look stores them in userData)
    for (const e of this.L.entities) if (e.obj && e.obj.userData.twinkle) e.obj.userData.twinkle(t);
  }
}
registerEntity('chunkmgr', EChunkManager);
