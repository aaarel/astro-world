// ───────────────────────────────────────────────────────────────────────────
// 06a_mechanics.js — shared mechanics library (data-driven): sinkers, buttons & bridges,
// slides/ziplines, hazard jets, laser gates, conveyors, warp tubes, teleporters,
// currents/vents/updrafts, vines, coin showers. Worlds only list them in their level data.
// ───────────────────────────────────────────────────────────────────────────
const LOOKS = { sinker: {}, jet: {}, slide: {}, bridge: {}, button: {}, laser: {}, conveyor: {}, tube: {}, tele: {}, current: {}, vine: {} };
function registerLook(family, kind, fn) { (LOOKS[family] = LOOKS[family] || {})[kind] = fn; }
function lookFor(family, kind, ...args) { const f = (LOOKS[family] && (LOOKS[family][kind] || LOOKS[family].default)); return f ? f(...args) : null; }
function curveFrom(pts, closed = false) { return new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], p[2])), closed, 'catmullrom', 0.5); }

// ─── sinkers: sink while Leo stands on them, rise back afterwards ─────────
class ESinker extends Entity {
  constructor(game, d) {
    super(game, d); this.kind = d.sinker || 'cloud'; this.depth = d.depth || 1.4; this.sinkRate = d.sink || 1.1; this.riseRate = d.rise || 0.9; this.off = 0; this.h = d.h || 0.6;
    this.col = this.addCollider(d.r ? Col.cyl(this.pos.x, this.pos.y - this.h, this.pos.z, d.r, this.h, { surface: 'soft' }) : Col.box(this.pos.x, this.pos.y - this.h / 2, this.pos.z, (d.w || 3) / 2, this.h / 2, (d.d || 3) / 2, { surface: 'soft' }), true);
  }
  reset() { super.reset(); this.off = 0; this.sync(); }
  sync() { const c = this.col; if (c.kind === 'cyl') c.y = this.pos.y - this.off - this.h; else c.y = this.pos.y - this.off - this.h / 2; this.L.colliders.refresh(c); }
  update(dt) {
    super.update(dt); const P = this.P; const on = P.grounded && P.groundCol === this.col; const before = this.off;
    if (on) this.off = Math.min(this.depth, this.off + this.sinkRate * dt * (this.d.heavy ? 1.6 : 1)); else this.off = Math.max(0, this.off - this.riseRate * dt);
    const dy = before - this.off; if (dy !== 0) { this.sync(); if (on) P.carry(0, dy, 0); }
    if (on && this.off >= this.depth - 0.01 && this.d.dropThrough) { this.col.enabled = false; this.game.after(1.2, () => { this.col.enabled = true; }); }
  }
  build() { this.obj = lookFor('sinker', this.kind, this.d) || buildPlatform(this.d.w || (this.d.r ? this.d.r * 2 : 3), this.d.d || (this.d.r ? this.d.r * 2 : 3), this.h, 'cloud'); this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { if (!this.obj) return; this.obj.position.set(this.pos.x, this.pos.y - this.off, this.pos.z); const sq = 1 - (this.off / this.depth) * 0.25; this.obj.scale.set(1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5); }
}
registerEntity('sinker', ESinker);

// ─── buttons that build bridges ───────────────────────────────────────────
class EButton extends Entity {
  constructor(game, d) { super(game, d); this.pressed = false; this.r = d.r || 0.9; this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, this.r, 0.18, { noLedge: true, surface: 'metal' })); }
  reset() { super.reset(); this.pressed = false; if (this.parts) this.parts.cap.position.y = 0.18; }
  update(dt) {
    super.update(dt); if (this.pressed) return; const P = this.P;
    if (P.grounded && this.near(this.r + 0.2, 0.6)) { this.pressed = true; this.game.sfx('button', { pos: this.pos }); this.game.fx.ring(this.pos, 0x7dff8a, 1.6); this.game.input.rumble(0.3, 0.3, 90); this.game.cam.shake(0.08); const t = this.L.byId(this.d.target); if (t && t.activate) t.activate(); if (this.d.onPress) this.d.onPress(this); }
  }
  build() { const g = lookFor('button', this.d.look || 'default', this.d) || (() => { const g = new THREE.Group(); g.add(mesh(geo('cyl', this.r + 0.2, this.r + 0.3, 0.14, 32), mat('metal', 0x8a94b0, { rough: 0.35, metalness: 0.7 }), { pos: [0, 0.07, 0] })); const cap = mesh(geo('cyl', this.r, this.r, 0.16, 32), mat('plastic', this.d.color || 0xff4d6d, { rough: 0.3, emissive: this.d.color || 0xff4d6d, emissiveIntensity: 0.35 }), { pos: [0, 0.18, 0] }); g.add(cap); g.userData.cap = cap; return g; })(); this.obj = g; this.parts = { cap: g.userData.cap }; g.position.copy(this.pos); return g; }
  render() { if (this.parts && this.parts.cap) this.parts.cap.position.y = M.damp(this.parts.cap.position.y, this.pressed ? 0.06 : 0.18, 12, 0.016); }
}
registerEntity('button', EButton);

class EBridge extends Entity {
  constructor(game, d) {
    super(game, d); this.kind = d.bridge || 'light'; this.from = V3(...d.from); this.to = V3(...d.to); this.w = d.w || 2.4; this.segs = d.segments || Math.max(3, Math.round(this.from.distanceTo(this.to) / 1.5)); this.built = !!d.built; this.progress = this.built ? 1 : 0; this.active = this.built;
    const mid = this.from.clone().add(this.to).multiplyScalar(0.5); const len = this.from.distanceTo(this.to); const yaw = Math.atan2(this.to.x - this.from.x, this.to.z - this.from.z);
    this.col = this.addCollider(Col.box(mid.x, mid.y - 0.15, mid.z, this.w / 2, 0.15, len / 2, { yaw, noLedge: true, surface: this.kind === 'rope' ? 'wood' : 'glass' })); this.col.enabled = this.built;
    this.slope = (this.to.y - this.from.y) / Math.max(0.01, len); if (Math.abs(this.to.y - this.from.y) > 0.05) { // sloped bridge: a ramp
      const ci = this.L.colliders.statics.indexOf(this.col); if (ci >= 0) this.L.colliders.statics.splice(ci, 1);
      this.col = Col.ramp(mid.x, Math.min(this.from.y, this.to.y) - 0.3, mid.z, this.w / 2, len / 2, this.from.y, this.to.y, { yaw, h: 0.3, noLedge: true }); this.col.ent = this; this.colliders = [this.col]; this.L.colliders.add(this.col); this.col.enabled = this.built;
    }
  }
  reset() { super.reset(); this.built = !!this.d.built; this.progress = this.built ? 1 : 0; this.active = this.built; this.col.enabled = this.built; }
  activate() { if (this.active) return; this.active = true; this.game.sfx('bridge', { pos: this.from }); this.game.after(0.35, () => { this.col.enabled = true; this.built = true; }); }
  get ready() { return this.built; }
  update(dt) { super.update(dt); if (this.active && this.progress < 1) { this.progress = Math.min(1, this.progress + dt / 1.2); if (Math.floor(this.progress * this.segs) !== Math.floor((this.progress - dt / 1.2) * this.segs)) { const p = this.from.clone().lerp(this.to, this.progress); this.game.fx.sparkle(p, 6, this.kind === 'rope' ? 0xd9a066 : 0x9fe8ff); } } }
  build() {
    this.obj = new THREE.Group(); this.obj.position.copy(this.from); const dir = this.to.clone().sub(this.from); const len = dir.length(); const yaw = Math.atan2(dir.x, dir.z); const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    this.obj.rotation.y = yaw; this.segMeshes = [];
    const custom = lookFor('bridge', this.kind, this.d, this.segs, len / this.segs, this.w); if (custom) { this.obj.add(custom); this.segMeshes = custom.userData.segs || []; return this.obj; }
    const segLen = len / this.segs; const m = this.kind === 'rope' ? mat('textured', 0xb98a52, { kind: 'planks' }) : this.kind === 'glass' ? mat('glass', 0xbfe8ff, { unique: false }) : mat('neon', 0x66e6ff, { intensity: 1.4, unique: false });
    for (let i = 0; i < this.segs; i++) { const s = mesh(geo('rbox', this.w, this.kind === 'rope' ? 0.14 : 0.2, segLen * 0.92, 0.04, 2), m, { cast: this.kind !== 'light' }); s.position.set(0, (i + 0.5) * segLen * Math.sin(pitch), (i + 0.5) * segLen * Math.cos(pitch)); s.rotation.x = -pitch; this.obj.add(s); this.segMeshes.push(s); }
    if (this.kind === 'rope') { const rope = mat('plastic', 0x6b4a2b); for (const sx of [-1, 1]) this.obj.add(mesh(geo('cyl', 0.04, 0.04, len, 8), rope, { pos: [sx * this.w / 2, 0.9 + len * Math.sin(pitch) / 2, len * Math.cos(pitch) / 2], rot: [Math.PI / 2 - pitch, 0, 0] })); }
    return this.obj;
  }
  render(alpha) { if (!this.segMeshes) return; const n = this.segMeshes.length; for (let i = 0; i < n; i++) { const s = this.segMeshes[i]; const t = M.clamp01(this.progress * n - i); s.visible = t > 0; const sc = M.easeOutBack(t); s.scale.set(Math.max(0.01, sc), Math.max(0.01, sc), Math.max(0.01, sc)); } }
}
registerEntity('bridge', EBridge);

// ─── slides and ziplines along a path ─────────────────────────────────────
class ESlide extends Entity {
  constructor(game, d) {
    super(game, d); this.kind = d.slide || 'slide'; this.pts = d.pts; this.curve = curveFrom(this.pts); this.len = this.curve.getLength(); this.speed = d.speed || (this.kind === 'zip' ? 8 : 7); this.hang = this.kind === 'zip' ? -(d.hang || 1.5) : 0.05;
    this.start = V3(...this.pts[0]); this.end = V3(...this.pts[this.pts.length - 1]); this.riding = false; this.u = 0; this.cool = 0; this.topOnly = d.topOnly !== false;
    if (this.kind === 'slide' && d.solid !== false) { // the slide surface is also walkable so a missed entry is not a fall
      const n = Math.max(2, Math.round(this.len / 1.5)); for (let i = 0; i < n; i++) { const a = this.curve.getPointAt(i / n), b = this.curve.getPointAt((i + 1) / n); const mid = a.clone().add(b).multiplyScalar(0.5); const yaw = Math.atan2(b.x - a.x, b.z - a.z); const l = a.distanceTo(b); this.addCollider(Col.ramp(mid.x, Math.min(a.y, b.y) - 0.4, mid.z, (d.w || 2.2) / 2, l / 2 + 0.05, a.y, b.y, { yaw, h: 0.4, noLedge: true, surface: 'slide', camIgnore: true })); }
    }
  }
  reset() { super.reset(); this.riding = false; this.cool = 0; }
  update(dt) {
    super.update(dt); if (this.cool > 0) this.cool -= dt; const P = this.P;
    if (!this.riding && this.cool <= 0 && P.state !== 'cutscene' && P.bubble <= 0 && !P.controller) {
      const dz = this.kind === 'zip' ? 2.2 : 1.6; const near = this.kind === 'zip' ? P.pos.distanceTo(this.start.clone().setY(this.start.y + this.hang)) < 1.4 : (this.topOnly ? this.near(1.5, dz, P.pos) && P.pos.distanceTo(this.start) < 1.9 : this.nearestU(P.pos) !== null);
      if (near) this.begin(this.topOnly || this.kind === 'zip' ? 0 : this.nearestU(P.pos));
    }
  }
  nearestU(p) { let best = null, bd = 1.3; const n = 24; for (let i = 0; i <= n; i++) { const q = this.curve.getPointAt(i / n); const d = q.distanceTo(p); if (d < bd) { bd = d; best = i / n; } } return best; }
  begin(u) { this.riding = true; this.u = u; this.P.grab('ride', this); this.game.sfx(this.kind === 'zip' ? 'zip' : 'swim', { pos: this.P.pos }); this.game.stats.count('rides'); sound.zipLoop && sound.zipLoop(true); }
  control(P, dt, input) {
    this.u = Math.min(1, this.u + (this.speed * dt) / this.len); const p = this.curve.getPointAt(this.u), tangent = this.curve.getTangentAt(this.u);
    P.prevPos.copy(P.pos); P.pos.set(p.x, p.y + this.hang, p.z); P.facing = M.angleDamp(P.facing, Math.atan2(tangent.x, tangent.z), 12, dt); P.vel.copy(tangent).multiplyScalar(this.speed);
    if (this.kind === 'zip') P.anim.climb = 1;
    if (this.u >= 1) { const t = tangent.clone(); P.release(); P.vel.set(t.x * this.speed * 0.9, Math.max(2.5, t.y * this.speed + 3), t.z * this.speed * 0.9); P.lastGroundY = P.pos.y; this.finish(); }
  }
  onRelease() { this.finish(); }
  finish() { if (!this.riding) return; this.riding = false; this.cool = 0.8; sound.zipLoop && sound.zipLoop(false); }
  get allowJumpOff() { return this.d.jumpOff !== false; }
  build() {
    this.obj = lookFor('slide', this.kind, this.d, this.curve) || (() => { const g = new THREE.Group(); if (this.kind === 'zip') { g.add(new THREE.Mesh(new THREE.TubeGeometry(this.curve, 24, 0.04, 8, false), mat('metal', 0x3a3f5a, { rough: 0.4, metalness: 0.8 }))); for (const p of [this.start, this.end]) g.add(mesh(geo('cyl', 0.12, 0.16, 3.2, 12), mat('textured', 0x8b5a2b, { kind: 'wood' }), { pos: [p.x, p.y - 1.6, p.z] })); const h = mesh(geo('torus', 0.3, 0.05, 24), mat('metal', 0xffd34d, { rough: 0.3, metalness: 0.8 }), { pos: [this.start.x, this.start.y - 0.3, this.start.z] }); g.add(h); g.userData.handle = h; } else { const tube = new THREE.Mesh(new THREE.TubeGeometry(this.curve, 48, (this.d.w || 2.2) / 2, 12, false), mat(this.d.glass ? 'glass' : 'plastic', this.d.color || 0xff8fc8, { rough: 0.2, clearcoat: 1 })); tube.material.side = THREE.DoubleSide; g.add(tube); } return g; })();
    this.handle = this.obj.userData.handle || null; return this.obj;
  }
  render(alpha) { if (this.handle) { const p = this.curve.getPointAt(this.riding ? this.u : 0); this.handle.position.set(p.x, p.y - 0.3, p.z); } }
}
registerEntity('slide', ESlide);
registerEntity('zip', class EZip extends ESlide { constructor(g, d) { super(g, Object.assign({ slide: 'zip' }, d)); } });

// ─── hazard jets: cream, water, fire, ink, wind, ice. Only ever bump or push. ─
class EJet extends Entity {
  constructor(game, d) {
    super(game, d); this.kind = d.jet || 'water'; this.dir = V3(...(d.dir || [0, 1, 0])).normalize(); this.len = d.len || 3; this.r = d.r || 0.8; this.on = d.on || 1.2; this.offT = d.off || 1.6; this.phase = d.phase || 0; this.warn = d.warn === undefined ? 0.4 : d.warn; this.active = false; this.wasActive = false; this.pushOnly = d.push || this.kind === 'wind' || this.kind === 'ice';
    if (d.base !== false && this.dir.y > 0.5) this.addCollider(Col.cyl(this.pos.x, this.pos.y - 0.3, this.pos.z, this.r * 0.8, 0.3, { noLedge: true, camIgnore: true }));
  }
  update(dt) {
    super.update(dt); const cyc = this.on + this.offT; const tt = (this.t + this.phase) % cyc; this.active = tt < this.on; this.warning = !this.active && tt > cyc - this.warn;
    if (this.active && !this.wasActive) this.game.sfx(this.kind === 'fire' ? 'roar' : this.kind === 'wind' || this.kind === 'ice' ? 'hover' : 'splash', { pos: this.pos, vol: 0.35, pitch: this.kind === 'fire' ? 1.6 : 1.2 }); this.wasActive = this.active;
    if (!this.active) return; const P = this.P;
    // Leo inside the jet column?
    const rel = _tmpA.copy(P.pos).setY(P.pos.y + 0.6).sub(this.pos); const along = rel.dot(this.dir); if (along < -0.2 || along > this.len) return; const perp = rel.clone().addScaledVector(this.dir, -along).length(); if (perp > this.r + P.radius) return;
    if (this.pushOnly) { const k = this.d.force || 9; P.vel.x += this.dir.x * k * dt * 6; P.vel.z += this.dir.z * k * dt * 6; if (this.dir.y > 0.3) P.vel.y = Math.max(P.vel.y, this.dir.y * k); if (Math.floor(this.t * 10) % 3 === 0) this.game.fx.puff(P.pos, 1, 0xffffff); return; }
    if (P.invuln <= 0) { P.bump(this.pos.clone().addScaledVector(this.dir, -1), { force: this.d.force || 6, up: this.dir.y > 0.5 ? 7 : 5 }); if (this.kind === 'fire') this.L.zaps = (this.L.zaps || 0) + 1; }
  }
  build() { this.obj = lookFor('jet', this.kind, this.d) || (() => { const g = new THREE.Group(); g.add(mesh(geo('cyl', this.r * 0.8, this.r, 0.4, 24), mat('metal', 0x8a94b0, { rough: 0.35, metalness: 0.7 }), { pos: [0, 0.2, 0] })); return g; })(); this.obj.position.copy(this.pos); if (this.d.yaw) this.obj.rotation.y = this.d.yaw; return this.obj; }
  render(alpha) {
    if (!this.obj) return; const fx = this.game.fx; if (!this.active) return; if (Math.floor(this.game.renderTime * 60) % 2) return;
    const p = this.pos.clone().addScaledVector(this.dir, 0.3 + (this.game.renderTime * 7 % this.len)); const col = { cream: 0xfff6f0, water: 0xbfe8ff, fire: 0xffa040, ink: 0x3a2a5a, wind: 0xffffff, ice: 0xcfefff }[this.kind] || 0xffffff;
    if (this.kind === 'fire') fx.flame(p, 2); else if (this.kind === 'water' || this.kind === 'ink') fx.spawnRound(p, 2, { color: col, upMin: this.dir.y * 4, upMax: this.dir.y * 6, out: 0.6, g: -6, lifeMin: 0.3, lifeMax: 0.6, sizeMin: 0.6, sizeMax: 1.1 }); else fx.puff(p, 1, col);
  }
}
registerEntity('jet', EJet);

// ─── laser gates: blink a warning, then a low beam to jump over ───────────
class ELaser extends Entity {
  constructor(game, d) {
    super(game, d); const S = CONFIG.space; this.onT = d.on || S.laserOn; this.offT = d.off || S.laserOff; this.warnT = d.warn || S.laserWarn; this.phase = d.phase || 0; this.span = d.w || 4; this.yaw = d.yaw || 0; this.h = d.beamHeight || S.beamHeight; this.active = false; this.zapCool = 0; this.style = d.style || 'laser';
    for (const s of [-1, 1]) this.addCollider(Col.cyl(this.pos.x + Math.cos(this.yaw) * s * this.span / 2, this.pos.y, this.pos.z - Math.sin(this.yaw) * s * this.span / 2, 0.25, 1.4, { walkable: false, noLedge: true, camIgnore: true }));
  }
  update(dt) {
    super.update(dt); const cyc = this.onT + this.offT; const tt = (this.t + this.phase) % cyc; const was = this.active; this.active = tt < this.onT; this.warning = !this.active && tt > cyc - this.warnT;
    if (this.active && !was) { this.game.sfx('laser', { pos: this.pos, vol: 0.4 }); } if (this.zapCool > 0) this.zapCool -= dt;
    if (!this.active) return; const P = this.P; if (P.invuln > 0 || P.bubble > 0 || P.state === 'cutscene') return;
    // beam: a thin box along the span at height h; Leo is hit when his feet are below the beam top
    const [lx, lz] = Col.local({ x: this.pos.x, z: this.pos.z, yaw: this.yaw + Math.PI / 2 }, P.pos.x, P.pos.z);
    if (Math.abs(lz) <= this.span / 2 && Math.abs(lx) <= 0.25 + P.radius && P.pos.y < this.pos.y + this.h + 0.05 && P.pos.y + P.height > this.pos.y + this.h - 0.3) {
      if (this.zapCool <= 0) { this.zapCool = 0.5; this.L.zaps = (this.L.zaps || 0) + 1; const from = P.pos.clone(); from.x += Math.cos(this.yaw) * 0.01; const back = P.lastInput; P.bump(V3(P.pos.x + Math.sin(this.yaw + Math.PI / 2) * 0.5 * (lx > 0 ? -1 : 1) * 0, P.pos.y, P.pos.z + 0.5 * (lx > 0 ? -1 : 1)), { force: 7, up: 5 }); this.game.fx.sparkle(P.pos.clone().setY(P.pos.y + 0.4), 10, 0xff5c5c); }
    }
  }
  build() {
    this.obj = lookFor('laser', this.style, this.d, this.span) || (() => { const g = new THREE.Group(); const post = mat('metal', 0x6a7390, { rough: 0.3, metalness: 0.8 }); for (const s of [-1, 1]) { g.add(mesh(geo('cyl', 0.22, 0.28, 1.4, 16), post, { pos: [s * this.span / 2, 0.7, 0] })); g.add(mesh(geo('sphere', 0.14, 14), mat('neon', 0xff5c5c, { intensity: 1.5, unique: true }), { pos: [s * this.span / 2, this.h, s * 0.0], cast: false })); } const beam = mesh(geo('cyl', 0.07, 0.07, this.span, 10), mat('neon', 0xff3050, { intensity: 3.5, unique: true }), { pos: [0, this.h, 0], rot: [0, 0, Math.PI / 2], cast: false }); g.add(beam); g.userData.beam = beam; g.userData.lamps = [g.children[1], g.children[3]]; return g; })();
    this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; this.beam = this.obj.userData.beam; this.lamps = this.obj.userData.lamps || []; return this.obj;
  }
  render(alpha) { if (!this.beam) return; const blink = this.warning ? (Math.floor(this.game.renderTime * 12) % 2 === 0) : false; this.beam.visible = this.active || blink; if (this.beam.material) { this.beam.material.emissiveIntensity = this.active ? 3.5 : 1.2; this.beam.material.opacity = this.active ? 1 : 0.5; this.beam.material.transparent = !this.active; } for (const l of this.lamps) if (l.material) l.material.emissiveIntensity = this.active ? 2.5 : (blink ? 2 : 0.4); }
}
registerEntity('laser', ELaser);

// ─── conveyor belts ───────────────────────────────────────────────────────
class EConveyor extends Entity {
  constructor(game, d) { super(game, d); this.w = d.w || 3; this.dd = d.d || 6; this.h = d.h || 0.5; this.yaw = d.yaw || 0; this.speed = d.speed || CONFIG.space.conveyor; this.dir = [Math.sin(this.yaw) * (d.reverse ? -1 : 1), Math.cos(this.yaw) * (d.reverse ? -1 : 1)]; this.col = this.addCollider(Col.box(this.pos.x, this.pos.y - this.h / 2, this.pos.z, this.w / 2, this.h / 2, this.dd / 2, { yaw: this.yaw, surface: 'metal' })); this.offset = 0; }
  update(dt) { super.update(dt); this.offset += this.speed * dt; const P = this.P; if (P.grounded && P.groundCol === this.col) P.conveyor(this.dir[0] * this.speed, this.dir[1] * this.speed); for (const e of this.L.entities) if (e !== this && e.vel && e.alive && e.pos.y > this.pos.y - 0.1 && e.pos.y < this.pos.y + 0.6 && Col.contains(this.col, e.pos.x, e.pos.z, 0)) { e.pos.x += this.dir[0] * this.speed * dt; e.pos.z += this.dir[1] * this.speed * dt; } }
  build() { this.obj = lookFor('conveyor', this.d.look || 'default', this.d) || (() => { const g = new THREE.Group(); g.add(mesh(geo('rbox', this.w, this.h, this.dd, 0.1, 3), mat('metal', 0x4a5272, { rough: 0.4, metalness: 0.8 }), { pos: [0, -this.h / 2, 0] })); const belt = mat('textured', 0x2a2f44, { kind: 'stripes', repeat: 1, rough: 0.7, unique: true }); const b = mesh(geo('rbox', this.w * 0.9, 0.08, this.dd, 0.03, 2), belt, { pos: [0, 0.0, 0] }); g.add(b); g.userData.belt = b; const lm = mat('neon', 0xffd34d, { intensity: 1.2 }); for (let i = 0; i < 3; i++) { const z = -this.dd / 2 + (i + 0.5) * this.dd / 3; g.add(mesh(geo('cone', 0.18, 0.4, 3), lm, { pos: [0, 0.07, z], rot: [-Math.PI / 2, 0, 0], cast: false })); } return g; })(); this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; this.belt = this.obj.userData.belt; return this.obj; }
  render() { if (this.belt && this.belt.material.map) this.belt.material.map.offset.y = -(this.offset / this.dd) * (this.d.reverse ? -1 : 1) % 1; }
}
registerEntity('conveyor', EConveyor);

// ─── warp tubes: walk in, fly along a path, pop out at the exit ───────────
class ETube extends Entity {
  constructor(game, d) { super(game, d); this.exit = V3(...d.exit); this.pts = d.pts || [[d.x, d.y, d.z], [d.x, d.y + 3, d.z], [(d.x + this.exit.x) / 2, Math.max(d.y, this.exit.y) + 5, (d.z + this.exit.z) / 2], [this.exit.x, this.exit.y + 3, this.exit.z], [this.exit.x, this.exit.y, this.exit.z]]; this.curve = curveFrom(this.pts); this.len = this.curve.getLength(); this.speed = d.speed || CONFIG.space.tube; this.riding = false; this.u = 0; this.cool = 0; this.addCollider(Col.cyl(this.pos.x, this.pos.y - 0.3, this.pos.z, 1.3, 0.3, { noLedge: true, camIgnore: true })); }
  reset() { super.reset(); this.riding = false; this.cool = 0; }
  update(dt) { super.update(dt); if (this.cool > 0) this.cool -= dt; const P = this.P; if (!this.riding && this.cool <= 0 && !P.controller && P.bubble <= 0 && P.state !== 'cutscene' && this.near(1.0, 1.2)) { this.riding = true; this.u = 0; P.grab('ride', this); this.game.sfx('warp', { pos: this.pos }); this.game.fx.ring(this.pos, 0x9fe8ff, 2.2); } }
  control(P, dt) { this.u = Math.min(1, this.u + (this.speed * dt) / this.len); const p = this.curve.getPointAt(this.u), tg = this.curve.getTangentAt(this.u); P.prevPos.copy(P.pos); P.pos.copy(p); P.facing = Math.atan2(tg.x, tg.z); P.anim.spin = 1; if (this.u >= 1) { P.release(); P.vel.set(0, 6, 0); P.pos.copy(this.exit); P.lastGroundY = this.exit.y; this.riding = false; this.cool = 1.5; this.game.fx.sparkle(this.exit, 14, 0x9fe8ff); this.game.sfx('pop', { pos: this.exit, pitch: 1.3 }); } }
  get allowJumpOff() { return false; }
  build() { this.obj = lookFor('tube', this.d.look || 'default', this.d, this.curve) || (() => { const g = new THREE.Group(); const tube = new THREE.Mesh(new THREE.TubeGeometry(this.curve, 48, 1.1, 14, false), mat('glass', 0x9fe8ff, { unique: false })); tube.material.side = THREE.DoubleSide; g.add(tube); for (const p of [this.pos, this.exit]) g.add(mesh(geo('torus', 1.25, 0.14, 40), mat('neon', 0x66e6ff, { intensity: 2 }), { pos: [p.x, p.y + 0.1, p.z], rot: [Math.PI / 2, 0, 0], cast: false })); return g; })(); return this.obj; }
  render() {}
}
registerEntity('tube', ETube);

// ─── teleporters: a pad with a cooldown that leads to a secret ledge ──────
class ETeleporter extends Entity {
  constructor(game, d) { super(game, d); this.to = V3(...d.to); this.cool = 0; this.cooldown = d.cooldown || 2.0; this.addCollider(Col.cyl(this.pos.x, this.pos.y - 0.2, this.pos.z, 1.1, 0.2, { noLedge: true, surface: 'metal', camIgnore: true })); }
  reset() { super.reset(); this.cool = 0; }
  update(dt) {
    super.update(dt); if (this.cool > 0) { this.cool -= dt; return; } const P = this.P;
    if (P.grounded && !P.controller && P.bubble <= 0 && P.state !== 'cutscene' && this.near(0.9, 0.6)) {
      this.cool = this.cooldown; for (const e of this.L.entities) if (e instanceof ETeleporter && e !== this && e.pos.distanceTo(this.to) < 2) e.cool = this.cooldown;
      this.game.sfx('teleport', { pos: this.pos }); this.game.fx.sparkle(P.pos, 16, 0xd08dff); P.teleportTo(this.to.x, this.to.y + 0.05, this.to.z, this.d.facing); P.lastSafe = { x: this.to.x, y: this.to.y, z: this.to.z, facing: P.facing }; P.grounded = true; this.game.cam.snap(this.d.camYaw); this.game.fx.sparkle(this.to, 16, 0xd08dff); this.game.stats.count('rides');
    }
  }
  build() { this.obj = lookFor('tele', this.d.look || 'default', this.d) || (() => { const g = new THREE.Group(); g.add(mesh(geo('cyl', 1.1, 1.25, 0.2, 40), mat('metal', 0x8a94b0, { rough: 0.3, metalness: 0.8 }), { pos: [0, -0.1, 0] })); const ring = mesh(geo('torus', 0.85, 0.08, 40), mat('neon', 0xd08dff, { intensity: 2, unique: true }), { pos: [0, 0.05, 0], rot: [Math.PI / 2, 0, 0], cast: false }); g.add(ring); g.userData.ring = ring; for (let i = 0; i < 3; i++) { const a = (i / 3) * M.TAU; g.add(mesh(geo('cyl', 0.06, 0.08, 1.6, 10), mat('metal', 0xc8d4e8, { rough: 0.3, metalness: 0.8 }), { pos: [Math.cos(a) * 1.0, 0.8, Math.sin(a) * 1.0] })); } return g; })(); this.obj.position.copy(this.pos); this.ring = this.obj.userData.ring; return this.obj; }
  render() { if (this.ring) { this.ring.rotation.z += 0.03; this.ring.position.y = 0.3 + Math.sin(this.game.renderTime * 3) * 0.2; this.ring.material.emissiveIntensity = this.cool > 0 ? 0.6 : 2 + Math.sin(this.game.renderTime * 5) * 0.5; } }
}
registerEntity('tele', ETeleporter);

// ─── currents, bubble vents, updrafts, wind zones ─────────────────────────
class ECurrent extends Entity {
  constructor(game, d) { super(game, d); this.kind = d.current || 'current'; this.vel = V3(...(d.vel || [0, 0, 0])); this.r = d.r || 0; this.w = d.w || 0; this.hgt = d.h || 4; this.dd = d.d || 0; this.strength = d.strength || (this.kind === 'vent' ? CONFIG.swim.vent : this.kind === 'current' ? CONFIG.swim.current : 7); this.inside = false; }
  contains(p) { if (p.y < this.pos.y - 0.2 || p.y > this.pos.y + this.hgt) return false; if (this.r) return M.dist2d(p.x, p.z, this.pos.x, this.pos.z) <= this.r; return Math.abs(p.x - this.pos.x) <= this.w / 2 && Math.abs(p.z - this.pos.z) <= this.dd / 2; }
  update(dt) {
    super.update(dt); const P = this.P; const was = this.inside; this.inside = this.contains(P.pos) && P.bubble <= 0 && P.state !== 'cutscene' && !P.controller;
    if (!this.inside) return;
    if (this.kind === 'updraft') { // float up and funnel to the middle
      P.vel.y = Math.max(P.vel.y, Math.min(this.strength, P.vel.y + this.strength * 3 * dt)); P.grounded = false; P.hoverLeft = this.game.diff.hover; P.hoverUsed = false; P.jumping = false; P.noFallZone = true;
      const k = 1 - Math.exp(-3 * dt); P.pos.x += (this.pos.x - P.pos.x) * k * 0.5; P.pos.z += (this.pos.z - P.pos.z) * k * 0.5; P.lastGroundY = Math.max(P.lastGroundY, P.pos.y - 1);
      if (!was) this.game.sfx('hover', { pos: P.pos, vol: 0.5 }); if (Math.floor(this.t * 30) % 3 === 0) this.game.fx.puff(P.pos.clone().setY(P.pos.y - 0.3), 1, 0xffffff);
    } else if (this.kind === 'vent') { P.vel.y = Math.max(P.vel.y, this.strength); if (Math.floor(this.t * 30) % 2 === 0) this.game.fx.bubbles(P.pos.clone().setY(P.pos.y - 0.4), 2); }
    else { const v = this.vel.clone().normalize().multiplyScalar(this.strength); const k = 1 - Math.exp(-4 * dt); P.vel.x += (v.x - P.vel.x) * k; P.vel.z += (v.z - P.vel.z) * k; if (Math.abs(v.y) > 0.01) P.vel.y += (v.y - P.vel.y) * k; if (this.kind === 'wind' && P.grounded) { P.vel.x = v.x * 0.5; P.vel.z = v.z * 0.5; } }
    if (this.kind === 'current' && Math.floor(this.t * 20) % 4 === 0) this.game.fx.bubbles(P.pos, 1);
  }
  build() { this.obj = lookFor('current', this.kind, this.d) || (() => { const g = new THREE.Group(); if (this.kind === 'vent') g.add(mesh(geo('cyl', 0.6, 0.8, 0.4, 24), mat('textured', 0x6f6a7a, { kind: 'rock' }), { pos: [0, 0.2, 0] })); else if (this.kind === 'updraft') { g.add(mesh(geo('torus', this.r || 1.2, 0.12, 40), mat('neon', 0xbfefff, { intensity: 1.2 }), { pos: [0, 0.1, 0], rot: [Math.PI / 2, 0, 0], cast: false })); } return g; })(); this.obj.position.copy(this.pos); return this.obj; }
  render() { if (!this.obj) return; if (Math.floor(this.game.renderTime * 60) % 6 === 0) { const r = this.r || Math.max(this.w, this.dd) / 2; const a = this.game.renderTime * 2 + this.pos.x; const p = V3(this.pos.x + Math.cos(a) * r * 0.6, this.pos.y + 0.2, this.pos.z + Math.sin(a) * r * 0.6); if (this.kind === 'updraft' || this.kind === 'wind') this.game.fx.spawnRound(p, 1, { color: 0xffffff, upMin: 3, upMax: 5, out: 0.3, g: 0, drag: 0.2, lifeMin: 0.8, lifeMax: 1.3, sizeMin: 0.3, sizeMax: 0.6 }); else this.game.fx.bubbles(p, 1); } }
}
registerEntity('current', ECurrent);

// ─── vines: grab near the bottom, swing, jump to let go ───────────────────
class EVine extends Entity {
  constructor(game, d) { super(game, d); this.len = d.len || 5; this.amp = d.amp || 0.75; this.period = d.period || 2.6; this.dir = d.dir === undefined ? 0 : d.dir; this.phase = d.phase || 0; this.riding = false; this.cool = 0; this.angle = 0; this.angVel = 0; }
  reset() { super.reset(); this.riding = false; this.cool = 0; }
  bottom(out = V3()) { const a = this.angle; return out.set(this.pos.x + Math.sin(a) * this.len * Math.sin(this.dir), this.pos.y - Math.cos(a) * this.len, this.pos.z + Math.sin(a) * this.len * Math.cos(this.dir)); }
  update(dt) {
    super.update(dt); if (this.cool > 0) this.cool -= dt; const w = M.TAU / this.period; this.angle = this.amp * Math.sin(w * this.t + this.phase); this.angVel = this.amp * w * Math.cos(w * this.t + this.phase);
    const P = this.P; if (!this.riding && this.cool <= 0 && !P.controller && P.bubble <= 0 && P.state !== 'cutscene') { const b = this.bottom(_tmpB); const d = Math.hypot(P.pos.x - b.x, P.pos.z - b.z); if (d < 1.1 && P.pos.y + 0.8 > b.y - 1.4 && P.pos.y < b.y + 1.0 && !P.grounded) { this.riding = true; P.grab('ride', this); this.game.sfx('grab', { pos: P.pos }); this.game.stats.count('rides'); } }
  }
  control(P, dt) { const b = this.bottom(_tmpB); P.prevPos.copy(P.pos); P.pos.set(b.x, b.y - 1.1, b.z); P.facing = this.angVel * Math.sin(this.dir) !== 0 || this.angVel !== 0 ? Math.atan2(Math.sign(this.angVel) * Math.sin(this.dir), Math.sign(this.angVel) * Math.cos(this.dir)) : P.facing; const v = this.angVel * this.len; P.vel.set(v * Math.cos(this.angle) * Math.sin(this.dir), v * Math.sin(this.angle), v * Math.cos(this.angle) * Math.cos(this.dir)); P.anim.climb = 1; P.lastGroundY = Math.max(P.lastGroundY, P.pos.y - 2); }
  onRelease(P) { this.riding = false; this.cool = 0.7; const v = this.angVel * this.len; P.vel.set(v * Math.cos(this.angle) * Math.sin(this.dir) * 1.1, Math.max(P.vel.y, 3.5 + Math.abs(v) * 0.25), v * Math.cos(this.angle) * Math.cos(this.dir) * 1.1); P.hoverLeft = this.game.diff.hover; P.hoverUsed = false; }
  get jumpOff() { return 6.5; }
  build() { this.obj = lookFor('vine', this.d.look || 'default', this.d) || (() => { const g = new THREE.Group(); const rope = mesh(geo('cyl', 0.06, 0.08, this.len, 10), mat('plastic', 0x4f8f3a, { rough: 0.8 }), { pos: [0, -this.len / 2, 0] }); g.add(rope); const leaf = mat('plastic', 0x6fd05a, { rough: 0.6 }); for (let i = 0; i < 5; i++) g.add(mesh(geo('sphere', 0.16, 10), leaf, { pos: [0.1 * (i % 2 ? 1 : -1), -(i + 0.5) * this.len / 5, 0], scale: [1.6, 0.5, 0.9], cast: false })); g.add(mesh(geo('torus', 0.22, 0.05, 20), mat('plastic', 0x8b5a2b), { pos: [0, -this.len + 0.1, 0], rot: [0, 0, 0] })); return g; })(); this.obj.position.copy(this.pos); return this.obj; }
  render() { if (!this.obj) return; this.obj.rotation.set(0, 0, 0); this.obj.rotateOnAxis(_tmpA.set(Math.cos(this.dir), 0, -Math.sin(this.dir)).normalize(), this.angle); }
}
registerEntity('vine', EVine);

// ─── coin showers ─────────────────────────────────────────────────────────
class EShower extends Entity {
  constructor(game, d) { super(game, d); this.done = false; this.n = d.n || CONFIG.space.shower; this.r = d.r || 3; this.left = 0; this.tick = 0; }
  reset() { super.reset(); this.done = false; this.left = 0; }
  update(dt) {
    super.update(dt); const P = this.P;
    if (!this.done && this.near(this.d.trigger || 2.5, 2.5)) { this.done = true; this.left = this.n; this.game.sfx('fanfare', { pos: this.pos, vol: 0.35, pitch: 1.4 }); this.game.fx.sparkle(this.pos.clone().setY(this.pos.y + 4), 20, 0xffe066); }
    if (this.left > 0) { this.tick -= dt; if (this.tick <= 0) { this.tick = 0.08; this.left--; const a = rng.range(0, M.TAU), rr = rng.range(0, this.r); const c = this.L.coinPool.pop() || this.L.addEntity('coin', { x: this.pos.x, y: this.pos.y, z: this.pos.z, spawned: true }); c.pos.set(this.pos.x + Math.cos(a) * rr, this.pos.y + 6, this.pos.z + Math.sin(a) * rr); c.prevPos.copy(c.pos); c.vel.set(0, -1, 0); c.flying = true; c.alive = true; c.collected = false; c.spawnDelay = 0; } }
  }
  build() { this.obj = new THREE.Group(); this.obj.position.copy(this.pos); return this.obj; }
  render() {}
}
registerEntity('shower', EShower);
