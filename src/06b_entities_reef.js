// ───────────────────────────────────────────────────────────────────────────
// 06b_entities_reef.js — World 2 · Bubble Reef mechanics: clams that open for coins
// or a friend, decorative fish schools, and the reef looks for the shared
// bubble vents / currents (06a_mechanics.js ECurrent).
// ───────────────────────────────────────────────────────────────────────────

// ─── clam: closed shell; opens when Leo comes close or spins it ──────────────
//   { type:'clam', x,y,z, r?, yaw?, color?, coins?: n, friend?: id }
//   coins burst out of the shell; a friend inside is revealed (friend.reveal()).
class EClam extends Entity {
  constructor(game, d) {
    super(game, d); this.r = d.r || 1.0; this.yaw = d.yaw || 0; this.opened = false; this.open = 0; this.bubbleT = rng.range(1, 4);
    // a low shell Leo can step onto (below stepHeight), so touching it never blocks him
    this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, this.r * 0.9, 0.36, { noLedge: true }));
  }
  reset() { super.reset(); this.opened = false; this.open = 0; }
  update(dt) {
    super.update(dt); const P = this.P;
    if (this.opened) { this.open = Math.min(1, this.open + dt / 0.55); return; }
    this.bubbleT -= dt; if (this.bubbleT <= 0) { this.bubbleT = rng.range(2.5, 5); this.game.fx.bubbles(this.pos.clone().setY(this.pos.y + 0.5), 2); }
    if (P.bubble > 0 || P.state === 'cutscene') return;
    const spun = this.spinHit(0.9);
    if (spun || this.near(1.3 + P.radius * 0.5, 1.8)) { if (spun) P.spinHits.add(this); this.openUp(); }
  }
  openUp() {
    if (this.opened) return; this.opened = true; const g = this.game, p = this.pos.clone(); p.y += 0.6;
    g.sfx('pop', { pos: p, pitch: 0.8 }); g.sfx('bubble', { pos: p, vol: 0.6 }); g.fx.bubbles(p, 14); g.fx.sparkle(p, 10, 0xfff0f8); g.input.rumble(0.25, 0.5, 90); g.hitStop(10);
    const n = this.d.coins === undefined ? (this.d.friend ? 0 : 5) : this.d.coins;
    if (n > 0) g.after(0.15, () => spawnCoinBurst(g, p, n));
    if (this.d.friend) { const f = this.L.byId(this.d.friend); if (f && f.reveal) g.after(0.25, () => { if (f.hidden) f.reveal(); }); }
  }
  build() { const m = buildClam(this.d); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render(alpha) {
    if (!this.parts) return; const p = this.parts;
    const k = M.easeOutBack(this.open); const breathe = this.opened ? 0 : Math.max(0, Math.sin(this.t * 1.6 + this.pos.x)) * 0.03;
    p.lid.rotation.x = -(k * 1.25 + breathe);
    if (p.pearl.visible && p.pearl.material.emissiveIntensity !== undefined) p.pearl.material.emissiveIntensity = 0.35 + this.open * (0.9 + Math.sin(this.t * 4) * 0.3);
  }
}
registerEntity('clam', EClam);

// ─── fish school: a decorative instanced shoal circling a point ─────────────
//   { type:'fish', x,y,z, n?, r?, rz?, speed?, colors? }  — no interaction, render-only motion
class EReefFish extends Entity {
  constructor(game, d) {
    super(game, d); this.n = d.n || 12; this.rx = d.r || 2.5; this.rz = d.rz || this.rx * 0.6; this.speed = d.speed || 0.5;
    const r = new RNG(M.hash('fish' + (this.id || '') + this.pos.x + ',' + this.pos.z)); this.ph = [];
    for (let i = 0; i < this.n; i++) this.ph.push([r.range(0, M.TAU), r.range(-0.7, 0.7), r.range(0.7, 1.3), r.range(0.85, 1.15), r.range(0.8, 1.2)]);
    this._m = null;
  }
  build() {
    this.obj = new THREE.Group(); this.obj.position.copy(this.pos);
    this.inst = buildFishSchool(this.n, this.d.colors || [0xff9d2e, 0xffd34d, 0x5cc8ff, 0xff5c8a, 0x7dde6a]); this.obj.add(this.inst);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
    return this.obj;
  }
  render(alpha) {
    if (!this.inst) return; const t = this.game.renderTime * this.speed;
    for (let i = 0; i < this.n; i++) {
      const [ph, dy, rr, w, sz] = this.ph[i]; const a = t * w + ph;
      const x = Math.cos(a) * this.rx * rr, z = Math.sin(a) * this.rz * rr, y = dy + Math.sin(t * 2.3 + ph) * 0.2;
      const vx = -Math.sin(a) * this.rx, vz = Math.cos(a) * this.rz; // tangent of the ellipse
      this._p.set(x, y, z); this._q.setFromAxisAngle(REEF_Y_AXIS, Math.atan2(-vz, vx)); this._s.setScalar(sz);
      this._m.compose(this._p, this._q, this._s); this.inst.setMatrixAt(i, this._m);
    }
    this.inst.instanceMatrix.needsUpdate = true;
  }
}
registerEntity('fish', EReefFish);

// ─── reef looks for the shared current entity ───────────────────────────────
// bubble vent: a rocky crater with a glowing mouth (bubbles come from ECurrent.render)
registerLook('current', 'vent', (d) => {
  const g = new THREE.Group(); const rock = reefRockMat(0x66707f);
  g.add(mesh(geo('cyl', 0.95, 1.35, 0.5, 20), rock, { pos: [0, 0.25, 0] }));
  g.add(mesh(geo('torus', 0.78, 0.22, 10, 24), rock, { pos: [0, 0.5, 0], rot: [Math.PI / 2, 0, 0] }));
  g.add(mesh(geo('disc', 0.62, 24), mat('neon', 0x7fe8ff, { intensity: 1.6 }), { pos: [0, 0.44, 0], rot: [-Math.PI / 2, 0, 0], cast: false }));
  return g;
});
// current: a lane of soft glowing arrows along the flow direction, laid on the floor
registerLook('current', 'current', (d) => {
  const g = new THREE.Group(); const v = V3(...(d.vel || [0, 0, -1])); v.y = 0; if (v.lengthSq() < 1e-6) v.set(0, 0, -1); v.normalize();
  const len = Math.abs(v.x) > Math.abs(v.z) ? (d.w || 6) : (d.d || 6); const n = Math.max(2, Math.round(len / 2.2)); const am = mat('neon', 0x9ff4ff, { intensity: 1.1, unique: true }); am.transparent = true; am.opacity = 0.55;
  const lane = new THREE.Group(); lane.rotation.y = Math.atan2(v.x, v.z); g.add(lane); // local +Z = flow direction
  for (let i = 0; i < n; i++) { const s = (i + 0.5) / n - 0.5; lane.add(mesh(geo('cone', 0.5, 0.9, 3), am, { pos: [0, 0.25, s * len], rot: [Math.PI / 2, 0, 0], cast: false, receive: false })); }
  return g;
});
