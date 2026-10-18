// ───────────────────────────────────────────────────────────────────────────
// 06h_cables.js — cable pulling: cable / wire / chain ends in floors and walls, power gloves,
// rising platforms and wall panels (brief section 9). Rewards: coins | friend | rise | bridge | panel.
// ───────────────────────────────────────────────────────────────────────────
class ECable extends Entity {
  constructor(game, d) {
    super(game, d); const C = CONFIG.cables;
    this.heavy = !!d.heavy; this.wall = !!d.wall; this.length = d.length || (this.heavy ? C.heavyLength : C.length);
    this.yaw = d.yaw === undefined ? 0 : d.yaw; // direction Leo pulls toward (away from the socket); for wall sockets = the wall normal
    this.dirX = Math.sin(this.yaw); this.dirZ = Math.cos(this.yaw);
    this.pulled = 0; this.state = 'idle'; this.holding = false; this.strain = 0; this.tugMark = 0; this.nopeT = 0; this.hintT = 0; this.outT = 0;
    this.socket = this.pos.clone(); if (this.wall) this.socket.y = this.pos.y + (d.socketHeight === undefined ? 1.0 : d.socketHeight);
    this.gripLen = d.grip || 0.9; // how far the idle grip sticks out of the socket
    if (!this.wall) this.addCollider(Col.cyl(this.pos.x, this.pos.y - 0.2, this.pos.z, 0.55, 0.2, { noLedge: true, camIgnore: true, walkable: true }));
  }
  reset() { super.reset(); this.pulled = 0; this.state = 'idle'; this.holding = false; this.strain = 0; this.tugMark = 0; this.outT = 0; if (this.obj) this.obj.visible = true; }
  get out() { return this.state === 'out'; }
  gripPoint(out = V3()) { const len = this.gripLen + this.pulled; if (this.wall) return out.set(this.socket.x + this.dirX * len, this.socket.y - Math.min(0.6, len * 0.25), this.socket.z + this.dirZ * len); return out.set(this.socket.x + this.dirX * len, this.socket.y + 0.35, this.socket.z + this.dirZ * len); }
  canPull() { return !this.heavy || this.P.gloves; }
  update(dt) {
    super.update(dt); if (this.state === 'out') { this.outT += dt; return; }
    const P = this.P, input = this.game.input, C = CONFIG.cables, D = this.game.diff;
    if (this.nopeT > 0) this.nopeT -= dt; if (this.hintT > 0) this.hintT -= dt;
    const grip = this.gripPoint(_tmpB); const near = Math.abs(P.pos.y - (this.wall ? this.pos.y : this.socket.y)) < 1.6 && M.dist2d(P.pos.x, P.pos.z, grip.x, grip.z) < C.reach + P.radius;
    if (!this.holding) {
      // heavy chain hint when Leo is close without gloves
      if (this.heavy && !P.gloves && near) this.hintT = 0.5;
      // grab: hold the spin button next to the grip (not while holding ammo near an awake boss)
      const wantsGrab = near && (input.pressed('spin') || input.held('spin')) && P.grounded && !P.controller && P.bubble <= 0 && P.state !== 'cutscene' && !(P.ammo.n > 0 && this.L.bossAwake && this.L.bossAwake());
      if (wantsGrab && !P.spinning) { this.holding = true; this.state = 'pulling'; P.grab('pull', this); P.spinCooldown = 0.2; this.game.sfx('grab', { pos: grip }); P.anim.pull = 1; }
      else if (this.pulled > 0 && D.cableSlide) { this.pulled = Math.max(0, this.pulled - C.slack * dt); }
      return;
    }
  }
  // Leo is holding the cable: stay on the pull line, pull when the stick points away from the socket
  control(P, dt, input) {
    const C = CONFIG.cables, D = this.game.diff, g = this.game;
    if (!input.held('spin')) { this.drop(); return; }
    const mag = Math.hypot(input.move.x, input.move.y); let away = 0;
    if (mag > 0.35) { const [wx, wz] = P.stickToWorld(input.move.x, input.move.y); away = Math.max(0, wx * this.dirX + wz * this.dirZ) * Math.min(1, mag); }
    const speed = this.heavy ? C.heavy : C.pull;
    if (away > 0) {
      if (!this.canPull()) { // heavy chain without the gloves: strains a little and says "nope"
        this.pulled = Math.min(0.25, this.pulled + speed * dt * away * 0.5); this.strain = 1;
        if (this.nopeT <= 0) { this.nopeT = 1.1; g.sfx('nope', { pos: this.socket }); this.hintT = 1.2; g.input.rumble(0.1, 0.2, 80); }
      } else {
        this.pulled += speed * dt * away; this.strain = M.clamp01(this.strain + dt * 3);
        if (this.pulled - this.tugMark > 0.35) { this.tugMark = this.pulled; const f = this.pulled / this.length; g.sfx('tug', { pos: this.socket, pitch: 1 + f }); g.fx.dust(this.socket.clone().setY(this.wall ? this.socket.y - 0.4 : this.socket.y), 4); g.input.rumble(0.3 + f * 0.4, 0.2, 90); }
      }
    } else { this.strain = Math.max(0, this.strain - dt * 2); if (D.cableSlide && this.canPull()) this.pulled = Math.max(0, this.pulled - C.slack * dt); else if (!this.canPull()) this.pulled = Math.max(0, this.pulled - C.slack * dt); }
    // Leo stays on the line, facing the socket, leaning back
    const dist = this.gripLen + this.pulled + 0.55;
    P.prevPos.copy(P.pos); P.pos.x = this.socket.x + this.dirX * dist; P.pos.z = this.socket.z + this.dirZ * dist;
    const g2 = this.L.colliders.groundAt(P.pos.x, P.pos.z, P.pos.y + 0.5, P.pos.y - 1.5); if (g2) P.pos.y = g2.y;
    P.facing = M.angleDamp(P.facing, Math.atan2(-this.dirX, -this.dirZ), 14, dt); P.vel.set(0, 0, 0); P.grounded = true; P.anim.pull = this.strain;
    if (this.pulled >= this.length) this.snap();
  }
  get allowJumpOff() { return true; }
  get jumpOff() { return CONFIG.player.jumpVelocity * 0.8; }
  onRelease() { this.holding = false; if (this.state !== 'out') this.state = 'idle'; this.strain = 0; this.P.anim.pull = 0; }
  drop() { const P = this.P; if (P.controller === this) P.release(); else this.onRelease(); }
  snap() {
    const g = this.game, P = this.P; this.state = 'out'; this.holding = false; this.outT = 0; P.release(); this.strain = 0;
    P.vel.set(this.dirX * 5, 5, this.dirZ * 5); P.grounded = false; P.anim.happy = 1.4; P.lastGroundY = P.pos.y;
    const p = this.gripPoint(); g.sfx('snap', { pos: p }); g.fx.burstAt(p); g.fx.ring(this.socket.clone().setY(this.socket.y + 0.1), 0xffe066, 2.2, 0.5); g.cam.shake(CONFIG.juice.shakePunch); g.input.rumble(0.9, 0.9, 350); g.hitStop(CONFIG.juice.hitStop); g.stats.count('cables');
    g.after(0.25, () => this.reward());
  }
  reward() {
    const g = this.game, d = this.d; const at = this.socket.clone().setY(this.socket.y + 0.6);
    switch (d.reward) {
      case 'friend': { const f = this.L.byId(d.target); if (f) f.popUp(); break; }
      case 'rise': { let i = 0; for (const e of this.L.entities) if (e instanceof ERiser && e.d.group === d.target) { e.rise(i * 0.35); i++; } g.sfx('bridge', { pos: at }); break; }
      case 'bridge': { const b = this.L.byId(d.target); if (b && b.activate) b.activate(); break; }
      case 'panel': { const p = this.L.byId(d.target); if (p && p.tearOff) p.tearOff(this.dirX, this.dirZ); break; }
      case 'coins': default: spawnCoinBurst(g, at, d.coins || 14); g.sfx('fanfare', { pos: at, vol: 0.3, pitch: 1.5 });
    }
    if (d.onOut) d.onOut(this);
  }
  // ── visuals ──
  build() {
    const g = new THREE.Group(); this.obj = g;
    const ringM = mat('neon', this.heavy ? 0xffa040 : 0x66e6ff, { intensity: 1.8, unique: true }); const socketM = mat('metal', 0x5c6a8a, { rough: 0.35, metalness: 0.8 });
    const sock = new THREE.Group(); sock.position.copy(this.socket);
    if (this.wall) { sock.rotation.y = this.yaw; sock.add(mesh(geo('torus', 0.42, 0.08, 40), ringM, { rot: [0, 0, 0], cast: false })); sock.add(mesh(geo('cyl', 0.34, 0.34, 0.2, 32), socketM, { rot: [Math.PI / 2, 0, 0] })); }
    else { sock.add(mesh(geo('torus', 0.42, 0.08, 40), ringM, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.06, 0], cast: false })); sock.add(mesh(geo('cyl', 0.34, 0.38, 0.12, 32), socketM, { pos: [0, 0.02, 0] })); }
    g.add(sock); this.ring = sock.children[0];
    // cable (tube rebuilt while pulling) or chain links (instanced)
    this.cableMat = this.heavy ? mat('metal', 0xd8a030, { rough: 0.35, metalness: 0.9 }) : mat('plastic', this.d.color || 0x2f7bff, { rough: 0.4, clearcoat: 0.6, emissive: 0x104080, emissiveIntensity: 0.2, unique: true });
    if (this.heavy) { const linkG = geo('torus', 0.14, 0.045, 12, 16); this.links = new THREE.InstancedMesh(linkG, this.cableMat, 40); this.links.castShadow = true; this.links.frustumCulled = false; g.add(this.links); }
    else { this.tube = new THREE.Mesh(new THREE.TubeGeometry(this.cableCurve(), 10, 0.075, 10, false), this.cableMat); this.tube.castShadow = true; this.tube.frustumCulled = false; g.add(this.tube); }
    const gripM = mat('neon', this.heavy ? 0xffd34d : 0xffe066, { intensity: 2.2, unique: true });
    this.grip = new THREE.Group(); this.grip.add(mesh(geo('capsule', 0.16, 0.5), mat('plastic', 0xff6b3a, { rough: 0.35, clearcoat: 1 }), { rot: [0, 0, Math.PI / 2] })); this.grip.add(mesh(geo('sphere', 0.2, 24), gripM, { pos: [0.4, 0, 0], cast: false })); g.add(this.grip);
    // glove hint for heavy chains
    this.hint = buildGloveIcon(); this.hint.visible = false; g.add(this.hint);
    return g;
  }
  cableCurve() { const a = this.socket.clone(); const b = this.gripPoint(); const mid = a.clone().lerp(b, 0.5); if (!this.wall) mid.y += 0.25 + 0.3 * (1 - this.strain); else mid.y -= 0.2 * (1 - this.strain); if (this.wall) a.y = this.socket.y; else a.y = this.socket.y + 0.05; return new THREE.CatmullRomCurve3([a, mid, b]); }
  render(alpha, dt) {
    if (!this.obj) return; const t = this.game.renderTime; const out = this.state === 'out';
    const gp = this.gripPoint(_tmpB); const wig = !this.holding && !out ? Math.sin(t * 5 + this.pos.x) * 0.06 : 0;
    this.grip.position.set(gp.x, gp.y + wig + (out ? Math.min(6, this.outT * 8) : 0), gp.z); this.grip.rotation.y = -this.yaw + Math.PI / 2 + (this.holding ? Math.sin(t * 40) * 0.05 * this.strain : wig * 2); if (out) this.grip.visible = this.outT < 0.9;
    this.ring.material.emissiveIntensity = (out ? 0.3 : 1.2 + Math.sin(t * 3) * 0.4) + this.strain * 1.5;
    if (out) { if (this.tube) this.tube.visible = false; if (this.links) this.links.count = 0; return; }
    const curve = this.cableCurve();
    if (this.tube) { this.tube.geometry.dispose(); this.tube.geometry = new THREE.TubeGeometry(curve, 10, 0.075 + this.strain * 0.01, 10, false); this.cableMat.emissiveIntensity = 0.2 + this.strain * 1.2; }
    if (this.links) { const n = Math.min(40, Math.max(6, Math.round((this.gripLen + this.pulled) / 0.22))); for (let i = 0; i < n; i++) { const p = curve.getPointAt(i / (n - 1)); const tg = curve.getTangentAt(i / (n - 1)); _tmpM4.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), tg).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), i % 2 ? Math.PI / 2 : 0))); _tmpM4.setPosition(p); this.links.setMatrixAt(i, _tmpM4); } this.links.count = n; this.links.instanceMatrix.needsUpdate = true; }
    this.hint.visible = this.hintT > 0; if (this.hint.visible) { this.hint.position.set(this.socket.x, this.socket.y + 1.6 + Math.sin(t * 4) * 0.12, this.socket.z); this.hint.rotation.y = t * 1.5; }
  }
}
registerEntity('cable', ECable);

function buildGloveIcon() { const g = new THREE.Group(); const m = mat('plastic', 0xff8a1f, { rough: 0.35, emissive: 0xff5a00, emissiveIntensity: 0.6, unique: true }); g.add(mesh(geo('sphere', 0.28, 24), m, { scale: [1, 0.85, 0.6], cast: false })); for (let i = 0; i < 4; i++) g.add(mesh(geo('capsule', 0.07, 0.18), m, { pos: [-0.2 + i * 0.13, 0.32, 0], cast: false })); g.add(mesh(geo('capsule', 0.07, 0.16), m, { pos: [0.3, 0.05, 0], rot: [0, 0, -1], cast: false })); g.add(mesh(geo('torus', 0.42, 0.03, 32), mat('neon', 0xffffff, { intensity: 1.5 }), { cast: false })); return g; }

// ─── power gloves on a pedestal ───────────────────────────────────────────
class EGloves extends Entity {
  constructor(game, d) { super(game, d); this.taken = false; this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, 0.7, 0.5, { noLedge: true, camIgnore: true })); }
  reset() { super.reset(); this.taken = false; if (this.glove) this.glove.visible = true; }
  update(dt) { super.update(dt); if (!this.taken && this.near(1.3, 2.2)) { this.taken = true; this.P.giveGloves(); this.game.sfx('gloves', { pos: this.pos }); this.game.fx.sparkle(this.pos.clone().setY(this.pos.y + 1.2), 24, 0xffa040); this.game.fx.ring(this.pos, 0xff8a1f, 2.2); this.game.input.rumble(0.6, 0.6, 250); sound.duck(1.0); if (this.glove) this.glove.visible = false; this.game.updateHud(); } }
  build() { const g = new THREE.Group(); g.add(mesh(geo('cyl', 0.7, 0.85, 0.5, 32), mat('metal', 0xd8dde8, { rough: 0.3, metalness: 0.7 }), { pos: [0, 0.25, 0] })); g.add(mesh(geo('torus', 0.6, 0.05, 40), mat('neon', 0xffa040, { intensity: 1.6 }), { pos: [0, 0.52, 0], rot: [Math.PI / 2, 0, 0], cast: false })); this.glove = buildGloveIcon(); this.glove.position.y = 1.2; this.glove.scale.setScalar(1.3); g.add(this.glove); this.obj = g; g.position.copy(this.pos); return g; }
  render() { if (this.glove && this.glove.visible) { const t = this.game.renderTime; this.glove.rotation.y = t * 2; this.glove.position.y = 1.2 + Math.sin(t * 3) * 0.1; } }
}
registerEntity('gloves', EGloves);

// ─── rising platforms: hidden below until a cable pulls them up (springy ease, staggered) ─
class ERiser extends Entity {
  constructor(game, d) {
    super(game, d); this.w = d.w || 2.2; this.dd = d.d || 2.2; this.h = d.h || 0.6; this.drop = d.drop || 3.0; this.up = 0; this.rising = false; this.delay = 0; this.riseT = 0; this.risen = !!d.risen;
    this.col = this.addCollider(Col.box(this.pos.x, this.pos.y - this.h / 2 - this.drop, this.pos.z, this.w / 2, this.h / 2, this.dd / 2, { yaw: d.yaw || 0, surface: d.surface || 'metal' }), true); this.col.enabled = this.risen; if (this.risen) this.up = 1;
    this.sync();
  }
  reset() { super.reset(); this.up = this.d.risen ? 1 : 0; this.rising = false; this.riseT = 0; this.col.enabled = !!this.d.risen; this.sync(); }
  sync() { this.col.y = this.pos.y - this.h / 2 - this.drop * (1 - this.up); this.L.colliders.refresh(this.col); }
  rise(delay = 0) { if (this.up >= 1 || this.rising) return; this.rising = true; this.delay = delay; this.riseT = 0; }
  update(dt) {
    super.update(dt); if (!this.rising) return; if (this.delay > 0) { this.delay -= dt; return; }
    this.riseT += dt; const t = M.clamp01(this.riseT / 0.9); const before = this.up; this.up = M.easeOutBack(t); if (t >= 0.05) this.col.enabled = true; this.sync();
    if (this.P.groundCol === this.col) this.P.carry(0, (this.up - before) * this.drop, 0);
    if (t >= 1) { this.up = 1; this.rising = false; this.sync(); this.game.fx.dust(this.pos, 8); this.game.sfx('button', { pos: this.pos, pitch: 1.3, vol: 0.6 }); }
  }
  build() { this.obj = (this.d.build && this.d.build(this)) || buildPlatform(this.w, this.dd, this.h, this.d.look || 'metal'); if (!this.obj.position) this.obj.position = new THREE.Vector3(); return this.obj; }
  render() { if (this.obj) { this.obj.position.set(this.pos.x, this.pos.y - this.drop * (1 - this.up), this.pos.z); this.obj.rotation.y = this.d.yaw || 0; this.obj.visible = this.up > 0.01; } }
}
registerEntity('riser', ERiser);

// ─── wall panels torn off by a heavy chain, opening a secret room ─────────
class EPanel extends Entity {
  constructor(game, d) { super(game, d); this.w = d.w || 3; this.hgt = d.h || 3; this.th = d.th || 0.3; this.yaw = d.yaw || 0; this.gone = false; this.fly = 0; this.col = this.addCollider(Col.box(this.pos.x, this.pos.y + this.hgt / 2, this.pos.z, this.w / 2, this.hgt / 2, this.th / 2, { yaw: this.yaw, walkable: false, noLedge: true })); this.flyDir = V3(); }
  reset() { super.reset(); this.gone = false; this.fly = 0; this.col.enabled = true; if (this.obj) { this.obj.visible = true; this.obj.position.copy(this.pos); this.obj.rotation.set(0, this.yaw, 0); } }
  tearOff(dx, dz) { if (this.gone) return; this.gone = true; this.col.enabled = false; this.flyDir.set(dx, 0.6, dz); const g = this.game; g.sfx('panel', { pos: this.pos }); g.fx.debris(this.pos.clone().setY(this.pos.y + 1.2), 16, 0x8a94b0); g.fx.puff(this.pos.clone().setY(this.pos.y + 1), 10, 0xcfd5e8); g.cam.shake(0.3); g.input.rumble(1, 0.7, 400); }
  update(dt) { super.update(dt); if (this.gone) this.fly += dt; }
  build() { this.obj = (this.d.build && this.d.build(this)) || mesh(geo('rbox', this.w, this.hgt, this.th, 0.06, 3), mat('metal', this.d.color || 0x8a94b0, { rough: 0.35, metalness: 0.6 }), { pos: [0, this.hgt / 2, 0] }); const g = new THREE.Group(); g.add(this.obj); this.obj = g; g.position.copy(this.pos); g.rotation.y = this.yaw; return g; }
  render() { if (!this.obj || !this.gone) return; const f = this.fly; this.obj.position.set(this.pos.x + this.flyDir.x * f * 9, this.pos.y + this.flyDir.y * f * 9 - 12 * f * f, this.pos.z + this.flyDir.z * f * 9); this.obj.rotation.x += 0.08; this.obj.rotation.z += 0.05; this.obj.visible = f < 2.5; }
}
registerEntity('wallpanel', EPanel); // 'panel' is taken by the station's consoles

// level-builder sugar for cables (used by hand-built worlds and the generators)
LevelBuilder.prototype.cable = function (id, x, y, z, yaw, reward, o = {}) { return this.ent('cable', Object.assign({ id, x, y, z, yaw, reward }, o)); };
// a friend buried with only a wire sticking out: pulling the wire pops the friend up and rescues it
LevelBuilder.prototype.buried = function (friendId, x, y, z, yaw, o = {}) {
  const f = this.friend(friendId, x, y, z, o.color); f.buried = true;
  return this.cable(o.id || 'wire_' + friendId, x + Math.sin(yaw) * 0.0, y, z + Math.cos(yaw) * 0.0, yaw, 'friend', Object.assign({ target: friendId, color: 0xffd34d }, o));
};
