// ───────────────────────────────────────────────────────────────────────────
// 06_entities.js — entity base + the core cast: coins, crates, bushes, trees, friends,
// critters, checkpoints, goal pad, pod, movers, discs, lifts, bouncers, toys
// ───────────────────────────────────────────────────────────────────────────
const ENTITY_TYPES = {};
let BUILDING_LEVEL = null; // the Level currently constructing entities (set by Level.addEntity)
function registerEntity(type, cls) { ENTITY_TYPES[type] = cls; cls.prototype.type = type; }

class Entity {
  constructor(game, d, level) {
    this.game = game; this.d = d; this.id = d.id; this.level = level || BUILDING_LEVEL || null; this.pos = V3(d.x || 0, d.y || 0, d.z || 0); this.home = this.pos.clone();
    this.colliders = []; this.dynamic = false; this.alive = true; this.obj = null; this.prevPos = this.pos.clone(); this.t = 0;
  }
  get P() { return this.game.P; }
  get L() { return this.level || this.game.level; }
  dist2d(p = this.P.pos) { return M.dist2d(this.pos.x, this.pos.z, p.x, p.z); }
  near(r, dy = 1.6, p = this.P.pos) { return Math.abs(p.y - this.pos.y) < dy && this.dist2d(p) < r; }
  build() { return null; }
  reset() { this.alive = true; this.pos.copy(this.home); this.prevPos.copy(this.pos); this.t = 0; if (this.obj) this.obj.visible = true; for (const c of this.colliders) c.enabled = true; }
  update(dt) { this.t += dt; }
  render(alpha) { if (this.obj) this.obj.position.lerpVectors(this.prevPos, this.pos, alpha); }
  dispose() { if (this.obj && this.obj.parent) this.obj.parent.remove(this.obj); }
  // spin-attack test: is Leo spinning within reach?
  spinHit(reach = 0.7) { const P = this.P; return P.spinning && !P.spinHits.has(this) && this.near(CONFIG.player.spinRadius * P.scale + reach, 1.8); }
  // stomp test: Leo falling onto this
  stompHit(r = 0.8, topY = this.pos.y + 0.8) { const P = this.P; return !P.grounded && P.vel.y < -1 && P.pos.y > topY - 0.35 && P.pos.y < topY + 0.9 && this.dist2d() < r + P.radius; }
  addCollider(c, dyn = false) { c.ent = this; this.colliders.push(c); if (dyn) { this.dynamic = true; this.L.colliders.addDynamic(c); } else this.L.colliders.add(c); return c; }
  moveColliders(dx, dy, dz) { for (const c of this.colliders) { c.x += dx; c.y += dy; c.z += dz; this.L.colliders.refresh(c); } }
  // carry whoever stands on us by a delta
  carryPlayer(dx, dy, dz, dyaw = 0) { const P = this.P; if (P.groundCol && P.groundCol.ent === this) P.carry(dx, dy, dz, dyaw, this.pos.x, this.pos.z); for (const e of this.L.entities) if (e !== this && e.standOn === this && e.carried) e.carried(dx, dy, dz, dyaw, this.pos.x, this.pos.z); }
}

// ─── coins ────────────────────────────────────────────────────────────────
class ECoin extends Entity {
  constructor(game, d) { super(game, d); this.vel = V3(); this.flying = false; this.collected = false; this.spawnDelay = 0; this.inst = -1; this.magnet = false; }
  reset() { super.reset(); this.collected = false; this.flying = false; this.vel.set(0, 0, 0); this.alive = true; this.magnet = false; }
  burst(from, rngL = rng) { // fly out of a crate / critter
    const C = CONFIG.coins; const a = rngL.range(0, M.TAU), out = rngL.range(0.4, 1) * C.burstOut;
    this.pos.copy(from); this.pos.y += 0.5; this.prevPos.copy(this.pos); this.vel.set(Math.cos(a) * out, C.burstUp * rngL.range(0.8, 1.1), Math.sin(a) * out); this.flying = true; this.alive = true; this.collected = false; this.spawnDelay = 0.25; this.home.copy(from);
  }
  update(dt) {
    super.update(dt); if (!this.alive) return;
    const P = this.P, C = CONFIG.coins; this.prevPos.copy(this.pos);
    if (this.flying) {
      this.vel.y -= 26 * dt; this.pos.addScaledVector(this.vel, dt);
      const g = this.L.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.6, this.pos.y - 30, 0.1);
      if (g && this.pos.y <= g.y + 0.35) { this.pos.y = g.y + 0.35; if (this.vel.y < -2) { this.vel.y *= -0.35; this.vel.x *= 0.6; this.vel.z *= 0.6; } else { this.flying = false; this.vel.set(0, 0, 0); } }
      if (this.pos.y < this.L.killY) { this.alive = false; return; }
      if (this.spawnDelay > 0) { this.spawnDelay -= dt; return; }
    }
    if (P.bubble > 0 || P.state === 'cutscene') return;
    const d = this.pos.distanceTo(P.pos.clone().setY(P.pos.y + 0.6));
    if (d < C.radius * Math.max(1, P.scale)) { this.collect(); return; }
    if (d < C.magnet && (P.grounded || !this.flying)) { this.magnet = true; }
    if (this.magnet) { const to = _tmpA.set(P.pos.x, P.pos.y + 0.6, P.pos.z).sub(this.pos); const l = to.length() || 1; const step = Math.min(l, C.magnetSpeed * dt); this.pos.addScaledVector(to, step / l); }
  }
  collect() { this.alive = false; this.collected = true; this.game.collectCoin(1, this.pos); }
  render(alpha) { /* drawn by the level's instanced coin renderer */ }
}
registerEntity('coin', ECoin);

// spawns n coins bursting from a point (pooled per level)
function spawnCoinBurst(game, pos, n) {
  const L = game.level; let made = 0;
  for (let i = 0; i < n; i++) { const c = L.coinPool.pop() || L.addEntity('coin', { x: pos.x, y: pos.y, z: pos.z, spawned: true }); c.burst(pos, rng); made++; }
  return made;
}

// ─── crates, bushes, trees ────────────────────────────────────────────────
class ECrate extends Entity {
  constructor(game, d) { super(game, d); this.size = d.size || 1.0; this.addCollider(Col.box(this.pos.x, this.pos.y + this.size / 2, this.pos.z, this.size / 2, this.size / 2, this.size / 2, { surface: 'wood', noLedge: false })); this.broken = false; }
  reset() { super.reset(); this.broken = false; }
  update(dt) {
    super.update(dt); if (!this.alive) return;
    if (this.spinHit(0.75) && this.P.pos.y < this.pos.y + this.size + 0.4 && this.P.pos.y > this.pos.y - 1.2) { this.P.spinHits.add(this); this.breakUp(); }
  }
  breakUp(chain = 0) {
    if (!this.alive) return; this.alive = false; this.broken = true; for (const c of this.colliders) c.enabled = false;
    const g = this.game, p = this.pos.clone(); p.y += this.size / 2;
    g.sfx('crate', { pos: p }); g.fx.debris(p, 10, 0xc88a4a); g.fx.puff(p, 5, 0xe9cfa0); spawnCoinBurst(g, p, this.d.coins === undefined ? CONFIG.coins.crate : this.d.coins); g.input.rumble(0.3, 0.6, 90); g.hitStop(chain ? 0 : 20);
    if (this.obj) this.obj.visible = false;
    // the stack above collapses (crates break in a chain, a friend on top lands on the ground)
    for (const e of this.L.entities) {
      if (e === this || !e.alive) continue;
      if (e instanceof ECrate && Math.abs(e.pos.x - this.pos.x) < 0.3 && Math.abs(e.pos.z - this.pos.z) < 0.3 && e.pos.y > this.pos.y && e.pos.y < this.pos.y + this.size * 1.3) g.after(0.08 * (chain + 1), () => e.breakUp(chain + 1));
      if (e instanceof EFriend && Math.abs(e.pos.x - this.pos.x) < 0.5 && Math.abs(e.pos.z - this.pos.z) < 0.5 && e.pos.y > this.pos.y && e.pos.y < this.pos.y + this.size * 1.3) e.fallDown();
    }
    // Leo standing on it drops
    if (this.P.groundCol && this.P.groundCol.ent === this) { this.P.grounded = false; this.P.groundCol = null; }
  }
  build() { this.obj = buildCrate(this.size); this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { if (this.obj) { this.obj.position.copy(this.pos); } }
}
registerEntity('crate', ECrate);

class EBush extends Entity {
  constructor(game, d) { super(game, d); this.opened = false; this.friend = null; }
  reset() { super.reset(); this.opened = false; if (this.obj) { this.obj.visible = true; this.obj.scale.setScalar(1); } }
  update(dt) {
    super.update(dt); if (!this.alive) return;
    if (this.spinHit(0.9) && Math.abs(this.P.pos.y - this.pos.y) < 1.6) { this.P.spinHits.add(this); this.open(); }
  }
  open() {
    this.alive = false; this.opened = true; const g = this.game, p = this.pos.clone(); p.y += 0.6;
    g.sfx('bush', { pos: p }); g.fx.leaves(p, 14, this.d.color || 0x6cc24a); spawnCoinBurst(g, p, this.d.coins === undefined ? CONFIG.coins.bush : this.d.coins); g.input.rumble(0.2, 0.4, 70);
    if (this.obj) this.obj.visible = false;
    if (this.d.friend) { const f = this.L.byId(this.d.friend); if (f) f.reveal(); }
  }
  build() { this.obj = buildBush(this.d.color, this.d.crystal); this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { if (this.obj && this.alive) { const s = 1 + Math.sin(this.t * 2 + this.pos.x) * 0.02; this.obj.scale.set(s, 1 / s, s); } }
}
registerEntity('bush', EBush);

class ETree extends Entity {
  constructor(game, d) { super(game, d); this.dropped = false; this.r = d.r || 0.45; this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, this.r, d.trunk || 3.0, { walkable: false, noLedge: true, surface: 'wood' })); this.shakeT = 0; }
  reset() { super.reset(); this.dropped = false; }
  update(dt) {
    super.update(dt); if (this.shakeT > 0) this.shakeT -= dt;
    if (!this.dropped && this.spinHit(this.r + 0.4) && Math.abs(this.P.pos.y - this.pos.y) < 2) { this.P.spinHits.add(this); this.dropped = true; this.shakeT = 0.6; const p = this.pos.clone(); p.y += (this.d.trunk || 3) + 0.6; this.game.sfx('bush', { pos: p, pitch: 0.8 }); spawnCoinBurst(this.game, p, this.d.coins === undefined ? CONFIG.coins.tree : this.d.coins); this.game.fx.leaves(p, 10, 0x5fb849); }
  }
  build() { this.obj = buildTree(this.d.tree || 'round', this.d); this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { if (this.obj) { const sway = Math.sin(this.t * 0.8 + this.pos.z * 0.3) * 0.015 + (this.shakeT > 0 ? Math.sin(this.t * 40) * 0.05 * this.shakeT : 0); this.obj.rotation.z = sway; this.obj.rotation.x = Math.cos(this.t * 0.6 + this.pos.x * 0.3) * 0.012; } }
}
registerEntity('tree', ETree);

// ─── friends ──────────────────────────────────────────────────────────────
class EFriend extends Entity {
  constructor(game, d) { super(game, d); this.rescued = false; this.hidden = !!d.hidden; this.beepT = rng.range(0, CONFIG.friends.beepEvery); this.fly = 0; this.buried = !!d.buried; this.color = d.color; this.n = d.n || 0; this.revealT = 0; }
  reset() { super.reset(); this.rescued = false; this.hidden = !!this.d.hidden; this.buried = !!this.d.buried; this.fly = 0; this.revealT = 0; if (this.obj) { this.obj.visible = !this.hidden && !this.buried; this.obj.scale.setScalar(1); } }
  reveal() { this.hidden = false; this.revealT = 0.5; if (this.obj) this.obj.visible = true; this.game.fx.sparkle(this.pos, 12, this.color); this.game.sfx('help', { pos: this.pos, vol: 1 }); }
  popUp() { // buried friend pulled out by a cable
    this.buried = false; this.hidden = false; this.revealT = 0.6; this.pos.y = this.home.y; if (this.obj) this.obj.visible = true; this.game.fx.sparkle(this.pos, 16, this.color); this.game.fx.dust(this.pos, 10);
    this.game.after(0.5, () => { if (!this.rescued) this.rescue(); });
  }
  fallDown() { const g = this.L.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y - 0.5, this.pos.y - 20, 0.2); this.fallTo = g ? g.y : this.pos.y - 3; }
  update(dt) {
    super.update(dt); if (this.rescued) { this.fly += dt; if (this.fly > 1.4) this.alive = false; return; }
    if (this.fallTo !== undefined) { this.pos.y = Math.max(this.fallTo, this.pos.y - 9 * dt); if (this.pos.y <= this.fallTo) { this.fallTo = undefined; this.game.fx.dust(this.pos, 4); } }
    if (this.hidden || this.buried) return;
    if (this.revealT > 0) this.revealT -= dt;
    const P = this.P;
    const d = this.pos.distanceTo(P.pos);
    this.beepT -= dt; if (this.beepT <= 0 && d < CONFIG.friends.beepRange) { this.beepT = CONFIG.friends.beepEvery; sound.friendBeep(d); }
    if (P.bubble <= 0 && P.state !== 'cutscene' && this.near(CONFIG.friends.radius + P.radius, 1.8)) this.rescue();
  }
  rescue() { if (this.rescued) return; this.rescued = true; this.fly = 0; this.game.rescue(this); }
  build() { const m = buildFriend(this.color); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.visible = !this.hidden && !this.buried; return this.obj; }
  render(alpha) {
    if (!this.obj) return; const t = this.t, p = this.parts; this.obj.position.copy(this.pos);
    if (this.rescued) { const f = this.fly; this.obj.position.y += f * f * 9; this.obj.rotation.y += 0.25; this.obj.scale.setScalar(Math.max(0.01, 1 - f * 0.6)); return; }
    const pop = this.revealT > 0 ? M.easeOutBack(1 - this.revealT / 0.6) : 1; this.obj.scale.setScalar(Math.max(0.01, pop));
    this.obj.position.y += Math.abs(Math.sin(t * 5)) * 0.08;
    const facing = Math.atan2(this.P.pos.x - this.pos.x, this.P.pos.z - this.pos.z); this.obj.rotation.y = M.angleDamp(this.obj.rotation.y, facing, 4, 0.016);
    if (p) { p.armR.rotation.x = -2.4 + Math.sin(t * 9) * 0.4; p.armR.rotation.z = -0.4; p.armL.rotation.x = Math.sin(t * 3) * 0.2; p.antenna.rotation.z = Math.sin(t * 7) * 0.25; p.eyes.material.emissiveIntensity = 1.5 + Math.sin(t * 6) * 0.6; }
  }
}
registerEntity('friend', EFriend);

// ─── critters ─────────────────────────────────────────────────────────────
class ECritter extends Entity {
  constructor(game, d) {
    super(game, d); this.kind = d.critter || 'blob'; this.spinTarget = true; this.radius = d.radius || CONFIG.critters.radius; this.phase = 'rest'; this.timer = rng.range(0.3, CONFIG.critters.rest); this.dir = rng.range(0, M.TAU); this.vel = V3(); this.stunned = 0; this.wobble = 0; this.facing = this.dir; this.r = rng.fork(this.id || 'critter');
    this.patrolR = d.patrol || CONFIG.critters.patrolRadius; this.flying = !!d.flying; this.bob = 0;
  }
  reset() { super.reset(); this.phase = 'rest'; this.timer = 0.5; this.stunned = 0; this.vel.set(0, 0, 0); if (this.obj) this.obj.scale.setScalar(1); }
  get speed() { return CONFIG.critters.speed * this.game.diff.critterSpeed * (this.d.speed || 1); }
  update(dt) {
    super.update(dt); if (!this.alive) return;
    const C = CONFIG.critters, P = this.P, D = this.game.diff; this.prevPos.copy(this.pos);
    if (this.stunned > 0) this.stunned -= dt;
    const pd = this.dist2d(), canSee = Math.abs(P.pos.y - this.pos.y) < 2.5 && pd < C.chaseRadius && P.bubble <= 0;
    // state machine: rest → telegraph (wobble) → move/chase → rest
    this.timer -= dt;
    if (this.stunned <= 0) {
      if (this.phase === 'rest' && this.timer <= 0) { this.phase = 'telegraph'; this.timer = C.telegraph; this.chasing = D.chase && canSee; this.dir = this.chasing ? Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z) : this.pickDir(); }
      else if (this.phase === 'telegraph' && this.timer <= 0) { this.phase = 'move'; this.timer = this.chasing ? C.chaseTime : this.r.range(0.6, 1.4); }
      else if (this.phase === 'move' && this.timer <= 0) { this.phase = 'rest'; this.timer = C.rest * this.r.range(0.8, 1.2); }
    }
    this.wobble = this.phase === 'telegraph' ? 1 : Math.max(0, this.wobble - dt * 4);
    let sp = 0;
    if (this.phase === 'move' && this.stunned <= 0) {
      sp = this.speed * (this.chasing ? 1.6 : 1) * (this.d.speed || 1);
      if (this.chasing && canSee) this.dir = M.angleDamp(this.dir, Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z), 3, dt);
      const nx = this.pos.x + Math.sin(this.dir) * sp * dt, nz = this.pos.z + Math.cos(this.dir) * sp * dt;
      // stay on the ground: no walking off edges, bounce off walls
      const g = this.L.colliders.groundAt(nx + Math.sin(this.dir) * this.radius, nz + Math.cos(this.dir) * this.radius, this.pos.y + 0.5, this.pos.y - 0.6, 0.1);
      const tooFar = M.dist2d(nx, nz, this.home.x, this.home.z) > this.patrolR * (this.chasing ? 2.5 : 1);
      if ((!g && !this.flying) || tooFar) { this.dir += Math.PI + this.r.range(-0.6, 0.6); this.phase = 'rest'; this.timer = 0.4; }
      else { this.pos.x = nx; this.pos.z = nz; if (g) this.pos.y = g.y; }
      this.facing = M.angleDamp(this.facing, this.dir, 8, dt);
    }
    this.bob += dt * (sp > 0 ? 10 : 2);
    // interactions with Leo
    if (P.bubble > 0 || P.state === 'cutscene' || P.invuln > 0 && P.lock > 0) return;
    if (this.stompHit(this.radius, this.pos.y + this.radius * 1.4)) { this.pop(); P.bounce(CONFIG.player.stompBounce); this.game.sfx('stomp', { pos: this.pos }); return; }
    if (this.spinHit(this.radius)) { P.spinHits.add(this); this.pop(); return; }
    if (this.near(this.radius + P.radius * 0.9, 1.3) && P.invuln <= 0) P.bump(this.pos);
  }
  pickDir() { const toHome = Math.atan2(this.home.x - this.pos.x, this.home.z - this.pos.z); return M.dist2d(this.pos.x, this.pos.z, this.home.x, this.home.z) > this.patrolR * 0.7 ? toHome + this.r.range(-0.5, 0.5) : this.r.range(0, M.TAU); }
  pop() {
    this.alive = false; const g = this.game, p = this.pos.clone(); p.y += 0.5;
    g.sfx('pop', { pos: p }); g.fx.puff(p, 8, this.d.color || 0x8fe36b); g.fx.confetti(p, 10); spawnCoinBurst(g, p, CONFIG.critters.popCoins); g.input.rumble(0.4, 0.5, 100); g.hitStop(CONFIG.juice.hitStop); g.stats.count('pops');
    if (this.obj) this.obj.visible = false;
  }
  build() { const m = buildCritter(this.kind, this.d); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) {
    if (!this.obj || !this.alive) return; super.render(alpha); const p = this.parts, t = this.t;
    this.obj.rotation.y = this.facing; const w = this.wobble;
    const s = 1 + Math.sin(t * 20) * 0.08 * w; this.obj.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); this.obj.rotation.z = Math.sin(t * 22) * 0.18 * w;
    if (this.phase === 'move') this.obj.position.y += Math.abs(Math.sin(this.bob)) * 0.18; if (this.flying) this.obj.position.y += 0.6 + Math.sin(t * 2) * 0.15;
    if (p && p.eyeL) { const look = Math.sin(t * 1.3) * 0.1; p.eyeL.position.x = -0.18 + look; p.eyeR.position.x = 0.18 + look; const bl = Math.sin(t * 2.1 + this.pos.x) > 0.97 ? 0.1 : 1; p.eyeL.scale.y = p.eyeR.scale.y = this.stunned > 0 ? 0.2 : bl; }
    if (p && p.sprout) p.sprout.rotation.z = Math.sin(t * 4) * 0.3;
  }
}
registerEntity('critter', ECritter);

// ─── checkpoint and goal ──────────────────────────────────────────────────
class ECheckpoint extends Entity {
  constructor(game, d) { super(game, d); this.active = false; this.yaw = d.yaw || 0; }
  reset() { super.reset(); this.active = false; }
  update(dt) { super.update(dt); if (!this.active && this.near(2.2, 2.2) && this.P.grounded) { this.active = true; this.game.checkpoint(this); } }
  build() { const m = buildCheckpoint(this.d); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render(alpha) { if (!this.obj) return; const p = this.parts; if (p.flag) { p.flag.rotation.y = Math.sin(this.t * 3) * 0.2; } if (p.ring) { p.ring.material.emissiveIntensity = this.active ? 2.2 + Math.sin(this.t * 4) * 0.4 : 0.4; p.ring.rotation.z += 0.01; } if (p.gem) p.gem.material.color.setHex(this.active ? 0x7dff8a : 0xffd34d); }
}
registerEntity('checkpoint', ECheckpoint);

class EGoal extends Entity {
  constructor(game, d) { super(game, d); this.done = false; this.locked = !!d.locked; this.addCollider(Col.cyl(this.pos.x, this.pos.y - 0.2, this.pos.z, 1.6, 0.2, { surface: 'metal', noLedge: true })); }
  reset() { super.reset(); this.done = false; this.locked = !!this.d.locked; if (this.obj) this.obj.visible = !this.locked; if (this.vehicle) this.vehicle.visible = !this.locked; }
  unlock() { this.locked = false; if (this.obj) this.obj.visible = true; if (this.vehicle) this.vehicle.visible = true; this.game.fx.sparkle(this.pos, 30, 0xffe066); this.game.sfx('fanfare', { vol: 0.6 }); }
  update(dt) { super.update(dt); if (!this.done && !this.locked && this.P.grounded && this.near(1.4, 1.2) && this.P.state === 'ground') { this.done = true; this.game.goal(this); } }
  build() { const m = buildGoalPad(); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.vehicle = buildVehicle(this.d.vehicle || 'rocket'); this.vehicle.position.set(this.pos.x + (this.d.vx || 0), this.pos.y + (this.d.vy || 0), this.pos.z + (this.d.vz === undefined ? -3.5 : this.d.vz)); this.vehicle.rotation.y = this.d.vyaw || 0; this.obj.add(this.vehicle); this.vehicle.position.sub(this.pos); this.obj.visible = !this.locked; return this.obj; }
  render(alpha) { if (!this.obj) return; const p = this.parts; p.ring.rotation.y += 0.02; p.ring.material.emissiveIntensity = 1.6 + Math.sin(this.t * 3) * 0.6; p.glow.scale.setScalar(1 + Math.sin(this.t * 2) * 0.08); if (this.vehicle && this.vehicle.userData.idle) this.vehicle.userData.idle(this.t); }
}
registerEntity('goal', EGoal);

class EPod extends Entity {
  constructor(game, d) { super(game, d); this.addCollider(Col.cyl(this.pos.x, this.pos.y - 0.3, this.pos.z, 1.2, 0.3, { noLedge: true, walkable: true })); this.open = 0; }
  build() { const m = buildPod(); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.rotation.y = this.d.facing || 0; return this.obj; }
  render(alpha) { if (!this.obj) return; const p = this.parts; p.lid.rotation.x = -this.open * 1.9; p.light.material.emissiveIntensity = 1 + Math.sin(this.t * 6) * 0.6; }
}
registerEntity('pod', EPod);

// ─── movers: platforms, lifts, discs ──────────────────────────────────────
class EMover extends Entity {
  constructor(game, d) {
    super(game, d); const Pm = CONFIG.platforms;
    this.from = V3(...(d.from || [d.x, d.y, d.z])); this.to = V3(...(d.to || [d.x, d.y, d.z])); this.pos.copy(this.from);
    this.speed = d.speed || (d.lift ? CONFIG.space.lift : Pm.move); this.pause = d.pause === undefined ? Pm.endPause : d.pause; this.w = d.w || 3; this.dd = d.d || 3; this.h = d.h || 0.5;
    this.len = this.from.distanceTo(this.to); this.s = d.phase || 0; this.fwd = true; this.wait = d.startPause || 0; this.col = this.addCollider(Col.box(this.pos.x, this.pos.y - this.h / 2, this.pos.z, this.w / 2, this.h / 2, this.dd / 2, { surface: d.surface || 'metal' }), true); this.delta = V3();
  }
  reset() { super.reset(); this.pos.copy(this.from); this.s = this.d.phase || 0; this.fwd = true; this.wait = this.d.startPause || 0; this.syncCol(); }
  syncCol() { const c = this.col; c.x = this.pos.x; c.y = this.pos.y - this.h / 2; c.z = this.pos.z; this.L.colliders.refresh(c); }
  update(dt) {
    super.update(dt); this.prevPos.copy(this.pos); if (this.len < 1e-4) return;
    if (this.wait > 0) { this.wait -= dt; return; }
    const ds = (this.speed * dt) / this.len; this.s += this.fwd ? ds : -ds;
    if (this.s >= 1) { this.s = 1; this.fwd = false; this.wait = this.pause; } else if (this.s <= 0) { this.s = 0; this.fwd = true; this.wait = this.pause; }
    const e = this.s; // linear with a soft ease near the ends
    const np = _tmpB.lerpVectors(this.from, this.to, e);
    this.delta.subVectors(np, this.pos); this.pos.copy(np); this.syncCol(); this.carryPlayer(this.delta.x, this.delta.y, this.delta.z);
  }
  // where Leo should be returned to if he falls off while riding
  safeSpot() { return null; }
  arrivesAt(target, tol = 1.2) { return this.pos.distanceTo(target) < tol; }
  build() { this.obj = buildPlatform(this.w, this.dd, this.h, this.d.look || this.L.theme.platformLook || 'metal'); this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { if (this.obj) { this.obj.position.lerpVectors(this.prevPos, this.pos, alpha); } }
}
registerEntity('mover', EMover);
registerEntity('lift', class ELift extends EMover { constructor(g, d) { super(g, Object.assign({ lift: true }, d)); } });

class EDisc extends Entity {
  constructor(game, d) { super(game, d); this.r = d.r || 2.2; this.h = d.h || 0.5; this.spin = (d.spin || CONFIG.platforms.discSpin) * (d.dir || 1); this.angle = 0; this.col = this.addCollider(Col.cyl(this.pos.x, this.pos.y - this.h, this.pos.z, this.r, this.h, { surface: 'metal' }), true); this.col.dynamic = true; }
  reset() { super.reset(); this.angle = 0; }
  update(dt) { super.update(dt); const da = this.spin * dt; this.angle += da; this.carryPlayer(0, 0, 0, da); }
  build() { this.obj = buildDisc(this.r, this.h, this.d.look || 'metal'); this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { if (this.obj) this.obj.rotation.y = this.angle; }
}
registerEntity('disc', EDisc);

// ─── bouncers (mushrooms, cupcakes, drums, nests, trampolines, jelly) ─────
class EBouncer extends Entity {
  constructor(game, d) {
    super(game, d); this.kind = d.bouncer || 'mushroom'; this.r = d.r || 1.2; this.top = d.top || 0.9; this.height = d.height || 3; this.squash = 0;
    this.col = this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, this.r, this.top, { surface: 'bounce', noLedge: true, camIgnore: true }));
  }
  launch(P) {
    const g = this.game; const apex = this.height + CONFIG.pads.apexClearance; let vy = Math.sqrt(2 * CONFIG.player.gravityUp * apex);
    if (this.kind === 'jelly' && g.input.held('jump')) vy *= 1.25;
    P.bounce(vy); this.squash = 1; g.sfx('boing', { pos: this.pos, vol: 0.9 }); g.fx.ring(this.pos.clone().setY(this.pos.y + this.top), this.d.color || 0xff6b8a); g.input.rumble(0.3, 0.5, 90); g.stats.count('bounces');
    if (this.kind === 'jelly') P.superBounce = true;
  }
  update(dt) {
    super.update(dt); if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 3);
    // touching the side of a bouncer while on the ground launches too (a child just runs into it)
    const P = this.P; if (this.squash <= 0 && P.state === 'ground' && P.grounded && P.pos.y < this.pos.y + this.top - 0.05 && P.pos.y > this.pos.y - 1.2 && this.dist2d() < this.r + P.radius + 0.12) this.launch(P);
  }
  build() { const m = buildBouncer(this.kind, this.r, this.top, this.d); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { if (!this.obj) return; const s = this.squash; const k = 1 - Math.sin(s * Math.PI) * 0.35; if (this.parts && this.parts.cap) { this.parts.cap.scale.set(1 + (1 - k) * 0.5, k, 1 + (1 - k) * 0.5); } else this.obj.scale.set(1 + (1 - k) * 0.3, k, 1 + (1 - k) * 0.3); }
}
registerEntity('bouncer', EBouncer);

// ─── toys: a beach ball to kick ───────────────────────────────────────────
class EBall extends Entity {
  constructor(game, d) { super(game, d); this.r = d.r || 0.55; this.vel = V3(); this.pos.y += this.r; this.home.copy(this.pos); this.spin = new THREE.Vector3(); this.rot = new THREE.Quaternion(); }
  reset() { super.reset(); this.vel.set(0, 0, 0); }
  update(dt) {
    super.update(dt); this.prevPos.copy(this.pos); const P = this.P;
    this.vel.y -= 20 * dt; this.pos.addScaledVector(this.vel, dt);
    const g = this.L.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.2, this.pos.y - this.r - 40, 0.1);
    if (g && this.pos.y - this.r <= g.y) { this.pos.y = g.y + this.r; if (this.vel.y < -1) this.vel.y *= -0.55; else this.vel.y = 0; this.vel.x *= 0.985; this.vel.z *= 0.985; }
    if (this.pos.y < this.L.killY) { this.pos.copy(this.home); this.vel.set(0, 0, 0); }
    const d = this.dist2d(); if (d < this.r + P.radius + 0.1 && Math.abs(P.pos.y - this.pos.y) < 1.4) {
      const dx = this.pos.x - P.pos.x, dz = this.pos.z - P.pos.z, l = Math.hypot(dx, dz) || 1; const k = P.spinning ? 11 : Math.max(3, P.speed * 1.3);
      this.vel.x = (dx / l) * k; this.vel.z = (dz / l) * k; this.vel.y = P.spinning ? 7 : 4; this.pos.x = P.pos.x + (dx / l) * (this.r + P.radius + 0.12); this.pos.z = P.pos.z + (dz / l) * (this.r + P.radius + 0.12);
      this.game.sfx('boing', { pos: this.pos, pitch: 1.4, vol: 0.5 });
    }
    const w = Math.hypot(this.vel.x, this.vel.z) / this.r; if (w > 0.01) { const axis = _tmpA.set(this.vel.z, 0, -this.vel.x).normalize(); const q = new THREE.Quaternion().setFromAxisAngle(axis, w * dt); this.rot.premultiply(q); }
  }
  build() { this.obj = buildBall(this.r, this.d); this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) { super.render(alpha); if (this.obj) this.obj.quaternion.copy(this.rot); }
}
registerEntity('ball', EBall);

// a plain prop entity for things with simple colliders (toy blocks, fences, pillars)
class EBlock extends Entity {
  constructor(game, d) { super(game, d); const s = d.size || 1; this.addCollider(Col.box(this.pos.x, this.pos.y + s / 2, this.pos.z, s / 2, s / 2, s / 2, { yaw: d.yaw || 0 })); }
  build() { this.obj = buildToyBlock(this.d.size || 1, this.d.color, this.d.letterless); this.obj.position.copy(this.pos); this.obj.rotation.y = this.d.yaw || 0; return this.obj; }
  render() {}
}
registerEntity('block', EBlock);
