// ───────────────────────────────────────────────────────────────────────────
// 06g_entities_story.js — story-world mechanics (worlds 14–17)
//   ladder      — grab by walking into it (or pushing out over the ledge above it), climb
//                 against the camera direction frozen at grab time, step off at the top
//   escalator   — sloped ramp that carries whoever stands on it along the slope
//   card        — flat card that wobbles after Leo lands, flips (no floor) and returns
//   potion      — small bottle (×0.5) / cake (×1) size changes
//   floatzone   — ambience for a floating gravity zone (the zone itself is level data)
//   ammo        — star blooms / fire flowers that give throwables, regrow after a while
//   projectile  — thrown star / fireball homing on the awake boss (Game.spawnProjectile)
//   boss        — EBoss base + Grumbleboom, Robo-Vac 9000, Brrrumble, Tick-Tock
//   bumper      — springy cushion at the arena edge (bosses bonk into them)
//   cart        — shopping-cart ride along a path (slide mechanics, cart look)
//   slift / sbouncer — movers and bouncers with kit looks
// Hazards only ever bump; nothing here hurts. Randomness comes from the seeded rng.
// ───────────────────────────────────────────────────────────────────────────

// Game.spawnProjectile is installed lazily (Game is declared after this part); every story
// entity and storyLevel() call this, so the hook exists long before anything can throw.
function installStoryHooks() {
  if (typeof Game === 'undefined' || Game.prototype.spawnProjectile) return;
  Game.prototype.spawnProjectile = function (kind, pos, facing) {
    const L = this.level; if (!L) return null;
    let p = null; for (const e of L.entities) if (e instanceof EProjectile && !e.alive) { p = e; break; }
    if (!p) p = L.addEntity('projectile', { kind, x: pos.x, y: pos.y, z: pos.z });
    if (p) p.launch(kind, pos, facing);
    return p;
  };
}

// ─── ladders ──────────────────────────────────────────────────────────────
// {id, x,y,z (foot of the ladder, on the ground, in the wall plane), h, yaw, look}
// yaw: the direction the ladder faces (local +z = (sin yaw, cos yaw) points away from the wall).
class ELadder extends Entity {
  constructor(game, d) {
    super(game, d); installStoryHooks();
    this.h = d.h || 4; this.yaw = d.yaw || 0; this.top = this.pos.y + this.h;
    this.front = [Math.sin(this.yaw), Math.cos(this.yaw)]; this.into = [-this.front[0], -this.front[1]]; this.lat = [Math.cos(this.yaw), -Math.sin(this.yaw)];
    this.cool = 0; this.climbY = 0; this.grabYaw = 0; this.riding = false; this.jumpOff = false;
    const fx = this.front[0], fz = this.front[1];
    // thin column: never walkable, never a ledge; stops Leo walking through the rungs
    this.col = this.addCollider(Col.box(this.pos.x + fx * 0.1, this.pos.y + this.h / 2, this.pos.z + fz * 0.1, 0.45, this.h / 2, 0.08, { yaw: this.yaw, walkable: false, noLedge: true, camIgnore: true }));
    this.foot = { x: this.pos.x + fx * 0.8, y: this.pos.y, z: this.pos.z + fz * 0.8, facing: Math.atan2(this.into[0], this.into[1]) };
  }
  reset() { super.reset(); this.cool = 0; this.riding = false; this.jumpOff = false; }
  // Leo relative to the ladder plane: f = distance in front of the wall, l = sideways offset
  rel(p = this.P.pos) { const dx = p.x - this.pos.x, dz = p.z - this.pos.z; return { f: dx * this.front[0] + dz * this.front[1], l: dx * this.lat[0] + dz * this.lat[1] }; }
  update(dt) {
    super.update(dt); if (this.cool > 0) this.cool -= dt; const P = this.P;
    if (this.riding || this.cool > 0 || P.controller || P.bubble > 0 || P.state === 'cutscene') return;
    const { f, l } = this.rel(); if (Math.abs(l) > 0.75 || f < -0.3 || f > 1.1) return;
    const y = P.pos.y;
    if (!P.grounded) { // airborne inside the column and not rising: pushed out over the top ledge, or falling past the rungs
      if (P.vel.y <= 0.5 && y <= this.top + 0.25 && y > this.pos.y + 0.3) this.grab();
      return;
    }
    if (y > this.pos.y - 0.5 && y < this.top - 0.8) { // on the ground at the foot: walking into the ladder grabs it
      const [wx, wz] = P.stickToWorld(P.lastInput.x, P.lastInput.y);
      const push = wx * this.into[0] + wz * this.into[1], run = P.vel.x * this.into[0] + P.vel.z * this.into[1];
      if (push > 0.35 || run > 1.5) this.grab();
    }
  }
  grab() {
    const P = this.P; this.riding = true; this.jumpOff = false; this.grabYaw = this.game.cam.yaw; this.climbY = M.clamp(P.pos.y, this.pos.y, this.top);
    P.grab('climb', this); this.place(P); P.prevPos.copy(P.pos); P.facing = this.foot.facing; P.lastSafe = Object.assign({}, this.foot);
    this.game.sfx('grab', { pos: P.pos }); this.game.stats.count('rides');
  }
  place(P) { P.pos.set(this.pos.x + this.front[0] * 0.42, this.climbY, this.pos.z + this.front[1] * 0.42); }
  control(P, dt, input) {
    const mx = input.move.x, my = input.move.y;
    // the stick is read against the camera heading at the moment of the grab, so a camera that keeps turning
    // during the climb never flips "up" into "down"
    const [wx, wz] = P.stickToWorld(mx, my, this.grabYaw);
    const camIn = -Math.sin(this.grabYaw) * this.into[0] - Math.cos(this.grabYaw) * this.into[1];
    const climb = M.clamp(Math.abs(camIn) >= 0.35 ? wx * this.into[0] + wz * this.into[1] : my, -1, 1);
    if (input.pressed('jump')) this.jumpOff = true;
    const sp = CONFIG.story.climb; this.climbY = M.clamp(this.climbY + climb * sp * dt, this.pos.y, this.top);
    P.prevPos.copy(P.pos); this.place(P); P.vel.set(0, climb * sp, 0); P.anim.climb = 1; P.lastGroundY = P.pos.y; P.facing = this.foot.facing;
    if (Math.abs(climb) > 0.3 && Math.floor(this.t * 6) !== Math.floor((this.t - dt) * 6)) this.game.sfx('step', { pos: P.pos, vol: 0.35, pitch: 1.3 });
    if (climb > 0.2 && this.climbY >= this.top - 0.01) this.stepOff(P, true);
    else if (climb < -0.2 && this.climbY <= this.pos.y + 0.01) this.stepOff(P, false);
  }
  // at the top Leo steps onto the ledge by himself; at the bottom he steps back onto the ground
  stepOff(P, top) {
    const dir = top ? this.into : this.front, y = top ? this.top : this.pos.y;
    this.riding = false; P.release();
    P.pos.set(this.pos.x + dir[0] * 0.6, y + 0.001, this.pos.z + dir[1] * 0.6); P.prevPos.copy(P.pos); P.vel.set(0, -0.5, 0);
    P.lastGroundY = y; P.jumping = false; P.hoverUsed = true; P.hoverLeft = 0;
    if (!top) P.lastSafe = Object.assign({}, this.foot);
  }
  onRelease(P) { this.riding = false; this.cool = 0.6; if (this.jumpOff) { P.vel.x = this.front[0] * 3.5; P.vel.z = this.front[1] * 3.5; } this.jumpOff = false; }
  get allowJumpOff() { return this.d.jumpOff !== false; }
  build() { this.obj = lookFor('ladder', this.d.look || 'default', this.d) || buildLadderDefault(this.d); this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render() {}
}
registerEntity('ladder', ELadder);

// ─── escalators ───────────────────────────────────────────────────────────
// {id, x,y,z (centre of the run, y = low end), w, len, rise, yaw, speed, dir:'up'|'down', look}
// local +z = (sin yaw, cos yaw) is the uphill direction.
class EEscalator extends Entity {
  constructor(game, d) {
    super(game, d); installStoryHooks();
    this.w = d.w || 2.4; this.len = d.len || 8; this.rise = d.rise || 4; this.yaw = d.yaw || 0; this.speed = d.speed || CONFIG.story.escalator; this.up = d.dir !== 'down';
    this.lo = this.pos.y; this.hi = this.pos.y + this.rise; this.slope = Math.atan2(this.rise, this.len);
    this.col = this.addCollider(Col.ramp(this.pos.x, this.lo - 1.0, this.pos.z, this.w / 2, this.len / 2, this.lo, this.hi, { yaw: this.yaw, h: 1.0, surface: 'metal' }));
    const s = (this.up ? 1 : -1) * this.speed * Math.cos(this.slope); this.belt = [Math.sin(this.yaw) * s, Math.cos(this.yaw) * s]; this.offset = 0;
  }
  update(dt) {
    super.update(dt); this.offset += this.speed * dt; const P = this.P;
    if (P.grounded && P.groundCol === this.col) P.conveyor(this.belt[0], this.belt[1]);
  }
  build() {
    this.obj = lookFor('escalator', this.d.look || 'default', this.d) || buildEscalatorDefault(this.d);
    this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; this.steps = this.obj.userData.steps || null; return this.obj;
  }
  render() {
    if (!this.steps) return; const n = this.steps.length, run = Math.hypot(this.len, this.rise); const pitch = run / n;
    for (let i = 0; i < n; i++) { const u = (((i * pitch + (this.up ? 1 : -1) * this.offset) % run) + run) % run; const t = u / run; this.steps[i].position.set(0, t * this.rise, -this.len / 2 + t * this.len); }
  }
}
registerEntity('escalator', EEscalator);

// ─── flip cards ───────────────────────────────────────────────────────────
// {id, x,y,z (top surface), w, d, yaw, look}: flat → wobble 0.6 s → flipped 0.8 s (no floor) → flat
class ECard extends Entity {
  constructor(game, d) {
    super(game, d); this.w = d.w || 2.4; this.dd = d.d || 2.4; this.yaw = d.yaw || 0; this.state = 'flat'; this.timer = 0; this.cool = 0;
    this.col = this.addCollider(Col.box(this.pos.x, this.pos.y - 0.06, this.pos.z, this.w / 2, 0.06, this.dd / 2, { yaw: this.yaw, noLedge: true, surface: 'wood' }));
  }
  reset() { super.reset(); this.state = 'flat'; this.timer = 0; this.cool = 0; this.col.enabled = true; }
  update(dt) {
    super.update(dt); const P = this.P; const on = P.grounded && P.groundCol === this.col;
    if (this.cool > 0) this.cool -= dt;
    if (this.state === 'flat') { if (on && this.cool <= 0) { this.state = 'wobble'; this.timer = 0.6; this.game.sfx('tug', { pos: this.pos, vol: 0.5, pitch: 1.4 }); } return; }
    this.timer -= dt;
    if (this.state === 'wobble' && this.timer <= 0) {
      this.state = 'flip'; this.timer = 0.8; this.col.enabled = false; this.game.sfx('snap', { pos: this.pos, vol: 0.6 }); this.game.fx.puff(this.pos.clone().setY(this.pos.y + 0.2), 4, 0xffffff);
      if (on) { P.grounded = false; P.groundCol = null; }
    } else if (this.state === 'flip' && this.timer <= 0) { this.state = 'flat'; this.col.enabled = true; this.cool = 0.4; }
  }
  build() { this.obj = lookFor('card', this.d.look || 'default', this.d) || buildCardDefault(this.d); this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; this.face = this.obj.userData.face || this.obj; return this.obj; }
  render() {
    if (!this.face) return; const f = this.face;
    if (this.state === 'wobble') { const k = 1 - this.timer / 0.6; f.rotation.x = Math.sin(this.game.renderTime * 28) * 0.06 * (0.5 + k); f.rotation.z = Math.cos(this.game.renderTime * 23) * 0.05; f.position.y = 0; }
    else if (this.state === 'flip') { const k = 1 - this.timer / 0.8; f.rotation.x = Math.PI * 2 * M.easeInOut(k); f.rotation.z = 0; f.position.y = Math.sin(k * Math.PI) * 0.9; }
    else { f.rotation.x = f.rotation.z = 0; f.position.y = 0; }
  }
}
registerEntity('card', ECard);

// ─── potions: small bottle → tiny Leo, cake → big again ───────────────────
class EPotion extends Entity {
  constructor(game, d) { super(game, d); this.kind = d.kind || 'small'; this.cool = 0; this.uses = 0; }
  reset() { super.reset(); this.cool = 0; this.uses = 0; }
  update(dt) {
    super.update(dt); if (this.cool > 0) { this.cool -= dt; return; } const P = this.P; if (P.bubble > 0 || P.state === 'cutscene') return;
    if (!this.near(1.0 * Math.max(0.7, P.scale), 1.6)) return;
    const want = this.kind === 'small' ? CONFIG.story.tiny : 1; if (Math.abs(P.scaleTarget - want) < 1e-3) return;
    P.setScaleTarget(want); this.cool = 1.5; this.uses++;
    this.game.sfx(want < 1 ? 'shrink' : 'grow', { pos: this.pos }); this.game.fx.sparkle(P.pos.clone().setY(P.pos.y + 0.6), 16, want < 1 ? 0xc77dff : 0xffd34d); this.game.input.rumble(0.2, 0.4, 120); this.game.cam.shake(0.05);
  }
  build() { this.obj = lookFor('potion', this.kind, this.d) || buildPotionDefault(this.kind, this.d); this.obj.position.copy(this.pos); return this.obj; }
  render() { if (!this.obj) return; const t = this.game.renderTime; this.obj.position.y = this.pos.y + 0.25 + Math.sin(t * 2.2 + this.pos.x) * 0.1; this.obj.rotation.y = t * 0.8; const s = this.cool > 0 ? 0.6 + 0.4 * (1 - this.cool / 1.5) : 1; this.obj.scale.setScalar(s); }
}
registerEntity('potion', EPotion);

// ─── floating zone ambience (the gravity zone is in level data) ───────────
class EFloatZone extends Entity {
  constructor(game, d) { super(game, d); this.zone = { x1: d.x1, z1: d.z1, x2: d.x2, z2: d.z2 }; this.y1 = d.y1; this.y2 = d.y2; this.tick = 0; this.alwaysUpdate = true; }
  update(dt) {
    super.update(dt); const P = this.P; if (P.grounded || P.bubble > 0 || !zoneContains(this.zone, P.pos.x, P.pos.z) || P.pos.y < this.y1 || P.pos.y > this.y2) return;
    if (++this.tick % 6 === 0) this.game.fx.sparkle(P.pos.clone().setY(P.pos.y + 0.2), 1, this.d.color || 0xd8c8ff, { soft: true });
  }
  build() { this.obj = buildFloatZoneDefault(this.d); this.obj.position.set((this.d.x1 + this.d.x2) / 2, this.y1, (this.d.z1 + this.d.z2) / 2); this.bits = this.obj.userData.bits || []; return this.obj; }
  render() { const t = this.game.renderTime; for (const b of this.bits) { b.m.position.y = b.base + ((t * b.speed + b.phase) % b.span); b.m.rotation.y += 0.01; } }
}
registerEntity('floatzone', EFloatZone);

// ─── ammo flowers: star blooms (kind 'star') and fire flowers (kind 'fire') ─
class EAmmoFlower extends Entity {
  constructor(game, d) { super(game, d); installStoryHooks(); this.kind = d.kind || 'star'; this.n = d.n || 2; this.ready = true; this.regrow = 0; }
  reset() { super.reset(); this.ready = true; this.regrow = 0; }
  update(dt) {
    super.update(dt); const P = this.P;
    if (!this.ready) { this.regrow -= dt; if (this.regrow <= 0) { this.ready = true; this.game.fx.sparkle(this.pos.clone().setY(this.pos.y + 1), 6, this.kind === 'fire' ? 0xffa040 : 0xffe066); } return; }
    if (P.bubble > 0 || P.state === 'cutscene' || !this.near(1.1, 1.8)) return;
    if (P.ammo.kind === this.kind && P.ammo.n >= CONFIG.story.ammoMax) return;
    P.addAmmo(this.kind, this.n); this.ready = false; this.regrow = CONFIG.story.ammoRegrow;
    this.game.sfx(this.kind === 'fire' ? 'pop' : 'star', { pos: this.pos }); this.game.fx.sparkle(this.pos.clone().setY(this.pos.y + 1), 12, this.kind === 'fire' ? 0xffa040 : 0xffe066); this.game.updateHud();
  }
  build() { this.obj = lookFor('ammo', this.kind, this.d) || buildAmmoDefault(this.kind, this.d); this.obj.position.copy(this.pos); this.bloom = this.obj.userData.bloom || null; return this.obj; }
  render() {
    if (!this.bloom) return; const t = this.game.renderTime; const k = this.ready ? 1 : M.clamp01(1 - this.regrow / CONFIG.story.ammoRegrow);
    const s = Math.max(0.05, M.easeOutBack(k)); this.bloom.scale.setScalar(s); this.bloom.rotation.y = t * 0.9; this.bloom.position.y = (this.d.stem || 1.1) + Math.sin(t * 2) * 0.06;
    if (this.bloom.material && this.bloom.material.emissiveIntensity !== undefined) this.bloom.material.emissiveIntensity = this.ready ? 1.4 + Math.sin(t * 4) * 0.4 : 0.2;
  }
}
registerEntity('ammo', EAmmoFlower);

// ─── projectiles: thrown stars / fireballs, homing on the awake boss ──────
class EProjectile extends Entity {
  constructor(game, d) { super(game, d); this.kind = d.kind || 'star'; this.vel = V3(); this.life = 0; this.alive = false; this.spin = 0; }
  reset() { super.reset(); this.alive = false; if (this.obj) this.obj.visible = false; }
  launch(kind, pos, facing) {
    this.kind = kind || 'star'; this.alive = true; this.life = 2.6; this.spin = 0;
    this.pos.set(pos.x + Math.sin(facing) * 0.5, pos.y + 0.95, pos.z + Math.cos(facing) * 0.5); this.prevPos.copy(this.pos);
    const sp = CONFIG.story.throwSpeed; this.vel.set(Math.sin(facing) * sp, 2.5, Math.cos(facing) * sp);
    const b = this.L.bossEnt; if (b && b.awake && b.corePos) { const c = b.corePos(); const dir = _tmpA.copy(c).sub(this.pos).normalize(); this.vel.copy(dir).multiplyScalar(sp); }
    if (this.obj) { this.obj.visible = true; this.retint(); }
  }
  update(dt) {
    super.update(dt); if (!this.alive) return; this.prevPos.copy(this.pos); this.life -= dt; this.spin += dt * 12;
    const b = this.L.bossEnt, sp = CONFIG.story.throwSpeed;
    if (b && b.awake && b.corePos) { // home in on the core
      const dir = _tmpA.copy(b.corePos()).sub(this.pos); const dist = dir.length() || 1; dir.divideScalar(dist);
      const k = 1 - Math.exp(-7 * dt); this.vel.lerp(_tmpB.copy(dir).multiplyScalar(sp), k).setLength(sp);
      if (dist < (b.hitR || 1.6)) { b.hit(this.kind); this.die(true); return; }
    } else this.vel.y -= 14 * dt;
    this.pos.addScaledVector(this.vel, dt);
    const g = this.L.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.3, this.pos.y - 0.4, 0.1);
    if ((g && this.pos.y <= g.y + 0.15) || this.life <= 0 || this.pos.y < this.L.killY) this.die(false);
  }
  die(hit) {
    this.alive = false; if (this.obj) this.obj.visible = false;
    if (this.kind === 'fire') this.game.fx.flame(this.pos, 4); this.game.fx.sparkle(this.pos, hit ? 14 : 6, this.kind === 'fire' ? 0xffa040 : 0xffe066);
    if (!hit) this.game.sfx('pop', { pos: this.pos, vol: 0.3, pitch: 1.5 });
  }
  retint() { if (this.star && this.fire) { this.star.visible = this.kind !== 'fire'; this.fire.visible = this.kind === 'fire'; } }
  build() { const m = buildProjectileModel(); this.obj = m.group; this.star = m.star; this.fire = m.fire; this.obj.visible = this.alive; this.retint(); return this.obj; }
  render(alpha) {
    if (!this.obj || !this.alive) return; super.render(alpha); this.obj.rotation.y = this.spin; this.obj.rotation.x = this.spin * 0.7;
    if (this.kind === 'fire' && Math.floor(this.game.renderTime * 60) % 2 === 0) this.game.fx.flame(this.pos, 1);
  }
}
registerEntity('projectile', EProjectile);

// ─── bosses ───────────────────────────────────────────────────────────────
// Big goofy monsters in a round arena. Sleep → wake when Leo walks in (roar) → a loop of slow,
// clearly telegraphed attacks. Hits only knock Leo back; hearts in the HUD; the locked goal
// unlocks on the win. Subclasses define attacks, vulnerable(kind) and robotHint().
class EBoss extends Entity {
  constructor(game, d) {
    super(game, d); installStoryHooks(); this.isBoss = true; this.spinTarget = false;
    this.maxHp = d.hp || 3; this.hp = this.maxHp; this.awake = false; this.beaten = false; this.dizzy = 0; this.hurt = 0; this.alwaysUpdate = true;
    this.arenaCenter = V3(d.cx === undefined ? d.x : d.cx, d.y, d.cz === undefined ? d.z : d.cz); this.arenaR = d.arenaR || 10; this.r = d.r || 1.5; this.hitR = d.hitR || this.r + 0.4; this.hover = d.hover || 0;
    this.phase = 'sleep'; this.timer = 0; this.attack = null; this.attackIdx = 0; this.plan = ['ring']; this.facing = d.facing || 0; this.wobble = 0;
    this.rings = []; this.balls = []; this.gusts = []; this.sweep = null; this.chargeDir = null; this.vel = V3(); this.rng = rng.fork(this.id || 'boss');
    if (!this.hover) this.col = this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, this.r * 0.85, 2.2, { walkable: false, noLedge: true, camIgnore: true }), true);
  }
  reset() {
    super.reset(); this.hp = this.maxHp; this.awake = false; this.beaten = false; this.dizzy = 0; this.hurt = 0; this.phase = 'sleep'; this.timer = 0; this.attack = null; this.attackIdx = 0;
    this.rings.length = 0; this.balls.length = 0; this.gusts.length = 0; this.sweep = null; this.chargeDir = null; this.restSpot = null; this.vel.set(0, 0, 0); this.syncCol(); this.onReset();
  }
  onReset() {}
  syncCol() { if (this.col) { this.col.x = this.pos.x; this.col.z = this.pos.z; this.col.y = this.pos.y; this.L.colliders.refresh(this.col); } }
  corePos(out = V3()) { return out.set(this.pos.x, this.pos.y + this.hover + this.r * 0.9, this.pos.z); }
  vulnerable(kind) { return false; }
  wake() {
    this.awake = true; this.phase = 'idle'; this.timer = 1.6; this.game.sfx('roar', { pos: this.pos }); this.game.cam.shake(0.35); this.game.input.rumble(0.8, 0.8, 400); this.game.fx.ring(this.pos, 0xffffff, 3.2, 0.6);
    sound.duck(1.0); this.game.updateHud(); this.onWake();
  }
  onWake() {}
  hit(kind) {
    if (!this.awake || this.beaten) return false;
    if (!this.vulnerable(kind)) { this.game.sfx('nope', { pos: this.pos, vol: 0.5 }); this.game.fx.sparkle(this.corePos(), 6, 0xffffff); this.onBlocked(kind); return false; }
    this.hp = Math.max(0, this.hp - 1); this.hurt = 1.0; this.dizzy = 0; this.phase = 'hurt'; this.timer = 1.0; this.rings.length = 0; this.sweep = null; this.chargeDir = null;
    const c = this.corePos(); this.game.sfx('bosshit', { pos: c }); this.game.fx.confetti(c, 16); this.game.fx.sparkle(c, 20, 0xffe066); this.game.cam.shake(0.3); this.game.hitStop(50); this.game.input.rumble(0.7, 0.7, 250);
    this.onHurt(kind); this.game.updateHud();
    if (this.hp <= 0) this.defeat();
    return true;
  }
  onBlocked(kind) {}
  onHurt(kind) {}
  defeat() {
    this.beaten = true; this.awake = false; this.phase = 'beaten'; this.timer = 0; this.balls.length = 0; this.gusts.length = 0;
    // the beaten boss shuffles out of the way (off the line to the ride home) and dances there
    const a = (this.d.facing || 0) + Math.PI / 2; this.restSpot = this.clampArena(this.arenaCenter.x + Math.sin(a) * (this.arenaR - 3.5), this.arenaCenter.z + Math.cos(a) * (this.arenaR - 3.5), 3.0);
    const g = this.game, c = this.corePos(); g.sfx('fanfare', { vol: 0.8 }); g.fx.confetti(c, 60); g.fx.sparkle(c, 40, 0xffffff); g.fx.ring(this.pos, 0xffe066, 4, 0.8); g.input.rumble(0.8, 0.8, 600); g.cam.shake(0.25);
    g.after(0.9, () => { for (const e of this.L.entities) if (e instanceof EGoal && e.locked) e.unlock(); });
    g.updateHud();
  }
  // ── per step ──
  update(dt) {
    super.update(dt); const P = this.P; this.prevPos.copy(this.pos);
    if (this.wobble > 0) this.wobble = Math.max(0, this.wobble - dt * 3);
    if (this.hurt > 0) this.hurt -= dt;
    if (this.beaten) { this.timer += dt; if (this.restSpot) { const dx = this.restSpot.x - this.pos.x, dz = this.restSpot.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 0.3) { const st = Math.min(d, 3.0 * dt); this.moveBy((dx / d) * st, (dz / d) * st); this.facing = M.angleDamp(this.facing, Math.atan2(dx, dz), 4, dt); } } return; }
    if (!this.awake) {
      if (P.bubble <= 0 && P.state !== 'cutscene' && Math.abs(P.pos.y - this.pos.y) < 3.5 && M.dist2d(P.pos.x, P.pos.z, this.arenaCenter.x, this.arenaCenter.z) < this.arenaR - 1.5) this.wake();
      return;
    }
    if (this.dizzy > 0) {
      this.dizzy -= dt;
      if (this.spinHit(this.r + 0.9) && this.vulnerable('spin')) { P.spinHits.add(this); this.hit('spin'); return; }
      if (this.dizzy <= 0) { this.phase = 'recover'; this.timer = 1.2; this.onDizzyEnd(); }
      this.updateHazards(dt); return;
    }
    this.timer -= dt;
    switch (this.phase) {
      case 'idle': if (this.timer <= 0) this.startAttack(this.plan[this.attackIdx++ % this.plan.length]); break;
      case 'telegraph': this.wobble = 1; if (this.timer <= 0) { this.phase = 'act'; this.act(this.attack); } break;
      case 'hurt': if (this.timer <= 0) { this.phase = 'recover'; this.timer = 1.0; } break;
      case 'recover': this.stepRecover(dt); if (this.timer <= 0) { this.phase = 'idle'; this.timer = this.gap(); } break;
      default: this.stepAttack(dt); break;
    }
    this.faceLeo(dt); this.updateHazards(dt); this.contact();
  }
  gap() { return 1.4 + this.rng.range(0, 0.8); }
  onDizzyEnd() {}
  startAttack(name) { this.attack = name; this.phase = 'telegraph'; this.timer = this.telegraphTime(name); this.onTelegraph(name); }
  telegraphTime(name) { return 0.8; }
  onTelegraph(name) {}
  act(name) { this.phase = 'recover'; this.timer = 1.0; }
  stepAttack(dt) {}
  stepRecover(dt) { // drift back toward the arena centre
    const dx = this.arenaCenter.x - this.pos.x, dz = this.arenaCenter.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.5) return;
    const step = Math.min(d, 2.2 * dt); this.moveBy((dx / d) * step, (dz / d) * step);
  }
  moveBy(dx, dz) { this.pos.x += dx; this.pos.z += dz; this.syncCol(); }
  faceLeo(dt) { if (this.phase === 'charging') return; const P = this.P; this.facing = M.angleDamp(this.facing, Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z), 3, dt); }
  // body contact: a gentle shove (never while dizzy, so Leo can get close to spin)
  contact() {
    const P = this.P; if (this.hover || this.dizzy > 0 || P.invuln > 0) return;
    if (this.dist2d() < this.r + P.radius + 0.05 && Math.abs(P.pos.y - this.pos.y) < 2.2) P.bump(this.pos, { force: 7, up: 5.5 });
  }
  // ── attack primitives shared by the bosses ──
  startRing(speed = 4.2) { this.rings.push({ x: this.pos.x, z: this.pos.z, y: this.pos.y, r: 0.4, speed, maxR: this.arenaR + 1 }); this.game.sfx('stomp', { pos: this.pos }); this.game.cam.shake(0.12); this.game.fx.dust(this.pos, 10); }
  lobBall(target, flight = 1.3) {
    const g = CONFIG.player.gravityDown * 0.6; const from = this.corePos(); const vx = (target.x - from.x) / flight, vz = (target.z - from.z) / flight;
    const vy = (target.y - from.y + 0.5 * g * flight * flight) / flight; this.balls.push({ pos: from.clone(), vel: V3(vx, vy, vz), g, bounces: 0, land: target.clone(), r: 0.55, age: 0 });
    this.game.sfx('throw', { pos: from, pitch: 0.8 });
  }
  startSweep(dur = 2.6, radius = 3.6) { this.sweep = { a: this.facing + Math.PI * 0.5, t: 0, dur, radius, from: this.facing + Math.PI * 0.5 }; this.game.sfx('swim', { pos: this.pos, pitch: 0.7 }); }
  startGust(x, z) { this.gusts.push({ x, z, warn: 0.9, t: 1.3, r: 1.7 }); this.game.sfx('hover', { pos: V3(x, this.pos.y, z), vol: 0.6, pitch: 0.7 }); }
  updateHazards(dt) {
    const P = this.P, y0 = this.pos.y, canHit = P.invuln <= 0 && P.bubble <= 0 && P.state !== 'cutscene';
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i]; rg.r += rg.speed * dt; if (rg.r > rg.maxR) { this.rings.splice(i, 1); continue; }
      const d = M.dist2d(P.pos.x, P.pos.z, rg.x, rg.z); if (canHit && Math.abs(d - rg.r) < 0.5 && P.pos.y < y0 + 0.45) P.bump(V3(rg.x, y0, rg.z), { force: 6.5, up: 6 });
    }
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i]; b.age += dt; b.vel.y -= b.g * dt; b.pos.addScaledVector(b.vel, dt);
      if (b.pos.y - b.r <= y0 && b.vel.y < 0) { b.pos.y = y0 + b.r; b.vel.y *= -0.55; b.vel.x *= 0.8; b.vel.z *= 0.8; b.bounces++; this.game.fx.dust(b.pos.clone().setY(y0), 4); this.game.sfx('boing', { pos: b.pos, vol: 0.35, pitch: 1.3 }); }
      if (canHit && M.dist2d(P.pos.x, P.pos.z, b.pos.x, b.pos.z) < b.r + P.radius && P.pos.y < b.pos.y + b.r && P.pos.y + P.height > b.pos.y - b.r) { P.bump(b.pos, { force: 6, up: 5.5 }); b.bounces = 9; }
      if (b.bounces >= 3 || b.age > 5 || M.dist2d(b.pos.x, b.pos.z, this.arenaCenter.x, this.arenaCenter.z) > this.arenaR + 2) { this.game.fx.puff(b.pos, 6, 0xffffff); this.balls.splice(i, 1); }
    }
    if (this.sweep) {
      const s = this.sweep; s.t += dt; s.a = s.from + (s.t / s.dur) * M.TAU; if (s.t >= s.dur) this.sweep = null;
      else if (canHit) { const d = this.dist2d(); const la = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); if (d > this.r * 0.6 && d < s.radius + P.radius && Math.abs(M.wrapAngle(la - s.a)) < 0.3 && P.pos.y < y0 + 0.5) P.bump(this.pos, { force: 7, up: 6 }); }
    }
    for (let i = this.gusts.length - 1; i >= 0; i--) {
      const gu = this.gusts[i];
      if (gu.warn > 0) { gu.warn -= dt; if (Math.floor(gu.warn * 20) % 4 === 0) this.game.fx.sparkle(V3(gu.x, y0 + 0.3, gu.z), 1, 0xcfefff, { soft: true }); continue; }
      gu.t -= dt; if (gu.t <= 0) { this.gusts.splice(i, 1); continue; }
      const dx = P.pos.x - gu.x, dz = P.pos.z - gu.z, d = Math.hypot(dx, dz);
      if (d < gu.r + P.radius && P.pos.y < y0 + 3 && P.bubble <= 0) { const k = 11, ux = d > 0.05 ? dx / d : 1, uz = d > 0.05 ? dz / d : 0; P.vel.x += ux * k * dt * 6; P.vel.z += uz * k * dt * 6; if (Math.floor(this.t * 30) % 3 === 0) this.game.fx.puff(P.pos, 1, 0xdff4ff); }
    }
  }
  // charge helpers (Grumbleboom, Tick-Tock)
  beginCharge(speed) { const P = this.P; const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.chargeDir = [dx / d, dz / d]; this.facing = Math.atan2(dx, dz); this.chargeSpeed = speed; this.phase = 'charging'; this.chargeT = 0; this.game.sfx('roar', { pos: this.pos, pitch: 1.3, vol: 0.6 }); }
  stepCharge(dt) {
    const P = this.P, dir = this.chargeDir; this.chargeT += dt; this.moveBy(dir[0] * this.chargeSpeed * dt, dir[1] * this.chargeSpeed * dt);
    if (Math.floor(this.t * 20) % 2 === 0) this.game.fx.dust(this.pos, 2);
    if (P.invuln <= 0 && this.dist2d() < this.r + P.radius + 0.2 && Math.abs(P.pos.y - this.pos.y) < 2.2) P.bump(this.pos, { force: 8, up: 6 });
    const dc = M.dist2d(this.pos.x, this.pos.z, this.arenaCenter.x, this.arenaCenter.z);
    if (dc >= this.arenaR - this.r - 0.9 || this.chargeT > 3) { this.chargeDir = null; this.onChargeEnd(); }
  }
  onChargeEnd() { this.phase = 'recover'; this.timer = 1.4; }
  nearestRing(p = this.P.pos) { let best = null; for (const rg of this.rings) { const d = M.dist2d(p.x, p.z, rg.x, rg.z) - rg.r; if (d > -0.2 && (!best || d < best.d)) best = { d, rg }; } return best; }
  // a point inside the arena at `dist` from the boss on Leo's side (keeps the robot in the ring)
  standPoint(dist = 6) { const P = this.P; let dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.1) { dx = 1; dz = 0; d = 1; } return this.clampArena(this.pos.x + (dx / d) * dist, this.pos.z + (dz / d) * dist); }
  clampArena(x, z, margin = 2.2) { const c = this.arenaCenter; const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = this.arenaR - margin; if (d <= m) return { x, z }; return { x: c.x + (dx / d) * m, z: c.z + (dz / d) * m }; }
  // robot guidance; subclasses refine. {action:'spin'|'throw'|'wait'|'avoid'|'getammo', target:{x,z}, jump?, reach?}
  robotHint() {
    const base = this.baseHint(); if (base) return base;
    return { action: 'wait', target: this.standPoint(6), jump: this.ringJump() };
  }
  ringJump() { const n = this.nearestRing(); return !!(n && n.d > 0.25 && n.d < 1.35); }
  nearestAmmo(kind) { let best = null, bd = 1e9; for (const e of this.L.entities) if (e instanceof EAmmoFlower && e.ready && e.kind === kind) { const d = this.P.pos.distanceTo(e.pos); if (d < bd) { bd = d; best = e; } } return best; }
  baseHint() {
    const P = this.P;
    if (this.chargeDir) { // sidestep out of the charge line
      const dir = this.chargeDir; const px = -dir[1], pz = dir[0]; const rx = P.pos.x - this.pos.x, rz = P.pos.z - this.pos.z; const side = rx * px + rz * pz >= 0 ? 1 : -1; const along = rx * dir[0] + rz * dir[1];
      return { action: 'avoid', target: this.clampArena(P.pos.x + px * side * 3.2 - dir[0] * Math.min(1, Math.max(0, 2 - along)), P.pos.z + pz * side * 3.2 - dir[1] * Math.min(1, Math.max(0, 2 - along))), jump: this.ringJump() };
    }
    for (const b of this.balls) { if (b.age < 1.6 && M.dist2d(P.pos.x, P.pos.z, b.land.x, b.land.z) < 2.3) { const dx = P.pos.x - b.land.x, dz = P.pos.z - b.land.z, d = Math.hypot(dx, dz) || 1; return { action: 'avoid', target: this.clampArena(P.pos.x + (dx / d) * 3, P.pos.z + (dz / d) * 3), jump: this.ringJump() }; } }
    for (const gu of this.gusts) { if (M.dist2d(P.pos.x, P.pos.z, gu.x, gu.z) < gu.r + 1.2) { const dx = P.pos.x - gu.x, dz = P.pos.z - gu.z, d = Math.hypot(dx, dz) || 1; return { action: 'avoid', target: this.clampArena(P.pos.x + (dx / d) * 3, P.pos.z + (dz / d) * 3), jump: this.ringJump() }; } }
    return null;
  }
  // ── visuals ──
  build() { const m = this.buildModel(); this.obj = m.group; this.parts = m.parts || {}; this.obj.position.copy(this.pos); this.fxMeshes = m.fx || {}; return this.obj; }
  buildModel() { return { group: new THREE.Group(), parts: {} }; }
  render(alpha) {
    if (!this.obj) return; const t = this.game.renderTime; const p = this.parts;
    this.obj.position.lerpVectors(this.prevPos, this.pos, alpha); this.obj.position.y += this.hover;
    this.obj.rotation.y = this.facing;
    // breathing / wobble / dizzy / hurt / beaten dance
    const breathe = this.awake ? 0.03 : 0.015; const w = this.wobble; let sy = 1 + Math.sin(t * (this.awake ? 4 : 1.6)) * breathe + Math.sin(t * 24) * 0.08 * w; let sx = 1 / Math.sqrt(sy);
    if (this.hurt > 0) { sy *= 0.85; sx *= 1.1; }
    if (this.beaten) { const dance = Math.abs(Math.sin(t * 6)); sy = 1 + dance * 0.12; sx = 1 - dance * 0.06; this.obj.rotation.y = this.facing + Math.sin(t * 3) * 0.6; this.obj.position.y += dance * 0.3; }
    else if (!this.awake) this.obj.position.y += Math.sin(t * 1.6) * 0.04;
    if (p.body) p.body.scale.set(sx, sy, sx);
    if (p.stars) { p.stars.visible = this.dizzy > 0; if (p.stars.visible) { p.stars.rotation.y = t * 5; p.stars.position.y = (p.starsY || 2.6) + Math.sin(t * 6) * 0.1; } }
    if (p.eyeL && p.eyeR) { const closed = !this.awake && !this.beaten; const squint = this.dizzy > 0 || this.hurt > 0; const s = closed ? 0.12 : squint ? 0.35 : (Math.sin(t * 1.9) > 0.97 ? 0.15 : 1); p.eyeL.scale.y = p.eyeR.scale.y = s; }
    if (this.fxMeshes.rings) for (let i = 0; i < this.fxMeshes.rings.length; i++) { const m = this.fxMeshes.rings[i], rg = this.rings[i]; if (!rg) { m.visible = false; continue; } m.visible = true; m.position.set(rg.x - this.pos.x, rg.y - this.pos.y - this.hover + 0.25, rg.z - this.pos.z); m.scale.set(rg.r, rg.r, 1); m.rotation.z = t * 3; }
    if (this.fxMeshes.balls) for (let i = 0; i < this.fxMeshes.balls.length; i++) { const m = this.fxMeshes.balls[i], b = this.balls[i]; if (!b) { m.visible = false; continue; } m.visible = true; m.position.copy(b.pos).sub(this.obj.position); m.rotation.x += 0.1; m.rotation.z += 0.07; }
    if (this.fxMeshes.gusts) for (let i = 0; i < this.fxMeshes.gusts.length; i++) { const m = this.fxMeshes.gusts[i], gu = this.gusts[i]; if (!gu) { m.visible = false; continue; } m.visible = true; m.position.set(gu.x - this.pos.x, -this.hover + 0.1, gu.z - this.pos.z); const act = gu.warn <= 0; m.scale.setScalar(act ? 1 + Math.sin(t * 20) * 0.1 : 0.5 + 0.5 * (1 - gu.warn / 0.9)); m.rotation.y = t * (act ? 9 : 3); }
    // un-rotate world-space effect meshes (they live under the rotated boss object)
    for (const k of ['rings', 'balls', 'gusts']) if (this.fxMeshes[k]) for (const m of this.fxMeshes[k]) { if (!m.visible) continue; const lx = m.position.x, lz = m.position.z; const c = Math.cos(-this.obj.rotation.y), s = Math.sin(-this.obj.rotation.y); m.position.x = lx * c - lz * s; m.position.z = lx * s + lz * c; }
    this.renderBoss(t, alpha);
  }
  renderBoss(t) {}
}

// Grumbleboom: a grumpy fuzzball that charges into the springy bumpers and gets dizzy
class EBossGrumbleboom extends EBoss {
  constructor(game, d) { super(game, Object.assign({ r: 1.6, hp: 3 }, d)); this.plan = ['ring', 'charge', 'charge', 'ring', 'charge']; }
  vulnerable(kind) { return kind === 'spin' && this.dizzy > 0; }
  telegraphTime(name) { return name === 'charge' ? 0.8 : 0.7; }
  onTelegraph(name) { if (name === 'charge') { const P = this.P; this.facing = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); this.game.sfx('tug', { pos: this.pos, pitch: 0.6, vol: 0.6 }); } }
  faceLeo(dt) { if (this.phase === 'telegraph' && this.attack === 'charge') return; super.faceLeo(dt); }
  act(name) {
    if (name === 'ring') { this.startRing(4.2); this.phase = 'recover'; this.timer = 1.0; }
    else this.beginCharge(8.5);
  }
  stepAttack(dt) { if (this.phase === 'charging') this.stepCharge(dt); }
  onChargeEnd() { // bonk into the nearest bumper
    let best = null, bd = 1e9; for (const e of this.L.entities) if (e instanceof EBumper) { const d = this.dist2d(e.pos); if (d < bd) { bd = d; best = e; } }
    if (best) best.bonk(); this.game.sfx('boing', { pos: this.pos, pitch: 0.7 }); this.game.sfx('dizzy', { pos: this.pos }); this.game.cam.shake(0.3); this.game.fx.ring(this.pos, 0xffe066, 3, 0.5);
    this.dizzy = 3.0; this.phase = 'dizzy'; const c = this.arenaCenter; const dx = c.x - this.pos.x, dz = c.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.moveBy((dx / d) * 0.6, (dz / d) * 0.6);
  }
  robotHint() {
    if (this.dizzy > 0) return { action: 'spin', target: { x: this.pos.x, z: this.pos.z }, reach: this.r + 1.6 };
    const base = this.baseHint(); if (base) return base;
    if (this.phase === 'telegraph' && this.attack === 'charge') { // step aside before the dash, stay far from the wall behind
      const P = this.P; const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; const px = -dz / d, pz = dx / d;
      return { action: 'avoid', target: this.clampArena(P.pos.x + px * 3.4, P.pos.z + pz * 3.4), jump: this.ringJump() };
    }
    return { action: 'wait', target: this.standPoint(5.5), jump: this.ringJump() };
  }
  buildModel() { return buildBossGrumbleboom(); }
  renderBoss(t) {
    const p = this.parts; if (!p.browL) return; const angry = this.awake && !this.beaten ? 0.35 : 0.0;
    p.browL.rotation.z = -angry + Math.sin(t * 2) * 0.03; p.browR.rotation.z = angry - Math.sin(t * 2) * 0.03;
    if (p.feet) p.feet.rotation.x = this.phase === 'charging' ? Math.sin(t * 30) * 0.5 : 0;
    if (p.mouth) p.mouth.scale.y = this.phase === 'telegraph' ? 1.6 + Math.sin(t * 20) * 0.3 : 1;
  }
}
registerEntity('boss_grumbleboom', EBossGrumbleboom);

// Robo-Vac 9000: lobs bouncing balls and sweeps its arms; its core opens between attacks
class EBossRoboVac extends EBoss {
  constructor(game, d) { super(game, Object.assign({ r: 1.7, hp: 3 }, d)); this.plan = ['lob', 'sweep', 'open', 'lob', 'lob', 'open']; this.coreOpen = false; }
  onReset() { this.coreOpen = false; }
  vulnerable(kind) { return kind === 'star' && this.coreOpen; }
  corePos(out = V3()) { return out.set(this.pos.x, this.pos.y + 1.3, this.pos.z); }
  telegraphTime(name) { return name === 'open' ? 0.5 : 0.9; }
  act(name) {
    if (name === 'lob') { const P = this.P; const t1 = P.pos.clone(); t1.y = this.pos.y; this.lobBall(t1, 1.4); const a = this.rng.range(0, M.TAU); const t2 = this.clampArena(P.pos.x + Math.cos(a) * 2.5, P.pos.z + Math.sin(a) * 2.5); this.lobBall(V3(t2.x, this.pos.y, t2.z), 1.7); this.phase = 'recover'; this.timer = 1.6; }
    else if (name === 'sweep') { this.startSweep(2.8, 3.8); this.phase = 'sweeping'; this.timer = 2.8; }
    else { this.coreOpen = true; this.phase = 'open'; this.timer = 4.5; this.game.sfx('button', { pos: this.pos, pitch: 0.8 }); this.game.fx.sparkle(this.corePos(), 14, 0xff5ce1); }
  }
  stepAttack(dt) {
    if (this.phase === 'sweeping' && this.timer <= 0) { this.phase = 'recover'; this.timer = 1.0; }
    if (this.phase === 'open' && this.timer <= 0) { this.coreOpen = false; this.phase = 'recover'; this.timer = 0.8; }
  }
  onHurt() { this.coreOpen = false; }
  robotHint() {
    const P = this.P; const base = this.baseHint(); if (base) return base;
    if (P.ammo.kind !== 'star' || P.ammo.n <= 0) { const f = this.nearestAmmo('star'); if (f) return { action: 'getammo', target: { x: f.pos.x, z: f.pos.z } }; }
    if (this.coreOpen && P.ammo.n > 0 && this.dist2d() < 14) return { action: 'throw', target: { x: this.pos.x, z: this.pos.z } };
    return { action: 'wait', target: this.standPoint(6.5) };
  }
  buildModel() { return buildBossRoboVac(); }
  renderBoss(t) {
    const p = this.parts; if (!p.core) return;
    const open = this.coreOpen; p.core.material.emissiveIntensity = open ? 2.5 + Math.sin(t * 10) * 1 : 0.25; if (p.hatch) p.hatch.position.y = M.damp(p.hatch.position.y, open ? 0.75 : 0, 8, 0.016);
    if (p.armL && p.armR) { const a = this.sweep ? this.sweep.a - this.facing : Math.sin(t * 1.5) * 0.1; p.armL.rotation.y = a; p.armR.rotation.y = a + Math.PI; const ext = this.sweep ? 1.5 : 1; p.armL.scale.x = p.armR.scale.x = M.damp(p.armL.scale.x, ext, 8, 0.016); }
    if (p.wheels) for (const w of p.wheels) w.rotation.x += (this.phase === 'recover' ? 0.15 : 0.02);
    if (p.lights) for (let i = 0; i < p.lights.length; i++) p.lights[i].material.emissiveIntensity = this.awake ? (Math.sin(t * 6 + i) > 0 ? 2 : 0.3) : 0.2;
  }
}
registerEntity('boss_robovac', EBossRoboVac);

// Brrrumble: a frosty storm cloud; it dips low after every gust or ring (that is when fireballs melt it)
class EBossBrrrumble extends EBoss {
  constructor(game, d) { super(game, Object.assign({ r: 1.9, hp: 3, hover: 3.0 }, d)); this.plan = ['gust', 'ring', 'gust', 'gust', 'ring']; this.hitR = 2.2; this.hoverBase = 3.0; this.low = false; }
  onReset() { this.low = false; this.hover = this.hoverBase; }
  vulnerable(kind) { return kind === 'fire' && this.low && this.hurt <= 0; }
  corePos(out = V3()) { return out.set(this.pos.x, this.pos.y + this.hover + 0.4, this.pos.z); }
  telegraphTime(name) { return name === 'gust' ? 0.5 : 0.8; }
  act(name) {
    if (name === 'ring') this.startRing(3.8);
    else { const P = this.P; this.startGust(P.pos.x, P.pos.z); const a = this.rng.range(0, M.TAU); const q = this.clampArena(P.pos.x + Math.cos(a) * 3, P.pos.z + Math.sin(a) * 3); this.startGust(q.x, q.z); }
    this.phase = 'low'; this.timer = 3.6; this.low = true; this.game.sfx('hover', { pos: this.corePos(), vol: 0.5, pitch: 0.6 });   // it sinks down to blow: fireballs reach it now
  }
  stepAttack(dt) { if (this.phase === 'low' && this.timer <= 0) { this.low = false; this.phase = 'recover'; this.timer = 1.0; } }
  update(dt) { super.update(dt); this.hover = M.damp(this.hover, this.low && !this.beaten ? 1.4 : this.hoverBase, 4, dt); }
  stepRecover(dt) { // the cloud drifts toward Leo but keeps its distance
    const P = this.P; const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 4.5) return; const step = Math.min(d - 4.5, 1.6 * dt); this.moveBy((dx / d) * step, (dz / d) * step);
  }
  onBlocked(kind) { if (kind === 'fire') { this.game.fx.puff(this.corePos(), 6, 0xdff4ff); this.game.sfx('melt', { pos: this.corePos(), vol: 0.3, pitch: 1.5 }); } }
  onHurt() { this.low = false; this.game.sfx('melt', { pos: this.corePos() }); this.game.fx.puff(this.corePos(), 14, 0xffffff); this.gusts.length = 0; }
  robotHint() {
    const P = this.P; const base = this.baseHint(); if (base) return base;
    if (P.ammo.kind !== 'fire' || P.ammo.n <= 0) { const f = this.nearestAmmo('fire'); if (f) return { action: 'getammo', target: { x: f.pos.x, z: f.pos.z }, jump: this.ringJump() }; }
    if (this.low && this.hurt <= 0 && P.ammo.n > 0 && this.dist2d() < 13) return { action: 'throw', target: { x: this.pos.x, z: this.pos.z }, jump: this.ringJump() };
    return { action: 'wait', target: this.standPoint(6), jump: this.ringJump() };
  }
  buildModel() { return buildBossBrrrumble(); }
  renderBoss(t) {
    const p = this.parts; if (!p.puffs) return; const melt = 1 - (this.maxHp - this.hp) / (this.maxHp + 1);
    for (let i = 0; i < p.puffs.length; i++) { const m = p.puffs[i]; m.position.y = m.userData.y + Math.sin(t * 1.4 + i) * 0.12; m.scale.setScalar(m.userData.s * (0.7 + 0.3 * melt) * (this.hurt > 0 ? 0.9 : 1)); }
    if (p.icicles) for (const ic of p.icicles) ic.scale.y = (0.4 + 0.6 * melt) * (this.low ? 1.25 : 1);
    if (p.bolt) p.bolt.visible = this.awake && !this.beaten && Math.sin(t * 7) > (this.low ? 0.2 : 0.6);
  }
}
registerEntity('boss_brrrumble', EBossBrrrumble);

// Tick-Tock: a clockwork dragon. It is wound up (star-proof) until it has attacked; then two thrown
// stars knock it dizzy and a spin takes a heart, which winds it up again.
class EBossTickTock extends EBoss {
  constructor(game, d) { super(game, Object.assign({ r: 1.6, hp: 3 }, d)); this.plan = ['charge', 'tail', 'charge', 'charge', 'tail']; this.starHits = 0; this.guard = true; }
  onReset() { this.starHits = 0; this.guard = true; }
  vulnerable(kind) { return (kind === 'star' && !this.guard && this.dizzy <= 0 && this.hurt <= 0) || (kind === 'spin' && this.dizzy > 0); }
  corePos(out = V3()) { return out.set(this.pos.x + Math.sin(this.facing) * 0.6, this.pos.y + 1.5, this.pos.z + Math.cos(this.facing) * 0.6); }
  hit(kind) {
    if (kind === 'star' && this.awake && !this.beaten && this.vulnerable('star')) { // stars stun, spins hurt
      this.starHits++; this.game.sfx('bosshit', { pos: this.corePos(), pitch: 1.3, vol: 0.7 }); this.game.fx.sparkle(this.corePos(), 14, 0xffe066); this.game.cam.shake(0.15);
      if (this.starHits >= 2) { this.starHits = 0; this.dizzy = 4.0; this.phase = 'dizzy'; this.chargeDir = null; this.sweep = null; this.game.sfx('dizzy', { pos: this.pos }); }
      return true;
    }
    return super.hit(kind);
  }
  unwind() { if (!this.guard) return; this.guard = false; this.starHits = 0; this.game.sfx('snap', { pos: this.corePos(), vol: 0.5, pitch: 1.4 }); this.game.fx.sparkle(this.corePos(), 10, 0x7dffd6); }
  telegraphTime(name) { return name === 'charge' ? 0.8 : 0.7; }
  onTelegraph(name) { if (name === 'charge') { const P = this.P; this.facing = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); this.game.sfx('tug', { pos: this.pos, pitch: 0.7, vol: 0.6 }); } }
  faceLeo(dt) { if (this.phase === 'telegraph' && this.attack === 'charge') return; super.faceLeo(dt); }
  act(name) { if (name === 'charge') this.beginCharge(8); else { this.startSweep(2.4, 3.6); this.phase = 'sweeping'; this.timer = 2.4; } }
  onChargeEnd() { super.onChargeEnd(); this.unwind(); }
  stepAttack(dt) { if (this.phase === 'charging') this.stepCharge(dt); else if (this.phase === 'sweeping' && this.timer <= 0) { this.phase = 'recover'; this.timer = 1.0; this.unwind(); } }
  onDizzyEnd() { this.guard = true; }
  onHurt() { this.guard = true; }
  robotHint() {
    const P = this.P;
    if (this.dizzy > 0) return { action: 'spin', target: { x: this.pos.x, z: this.pos.z }, reach: this.r + 1.6 };
    const base = this.baseHint(); if (base) return base;
    if (this.phase === 'telegraph' && this.attack === 'charge') { const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; return { action: 'avoid', target: this.clampArena(P.pos.x - dz / d * 3.4, P.pos.z + dx / d * 3.4) }; }
    if (P.ammo.kind !== 'star' || P.ammo.n <= 0) { const f = this.nearestAmmo('star'); if (f) return { action: 'getammo', target: { x: f.pos.x, z: f.pos.z } }; }
    if (!this.guard && this.hurt <= 0 && P.ammo.n > 0 && this.dist2d() < 13 && (this.phase === 'idle' || this.phase === 'recover' || this.phase === 'sweeping')) return { action: 'throw', target: { x: this.pos.x, z: this.pos.z } };
    return { action: 'wait', target: this.standPoint(6) };
  }
  buildModel() { return buildBossTickTock(); }
  renderBoss(t) {
    const p = this.parts; if (!p.tail) return;
    p.tail.rotation.y = this.sweep ? this.sweep.a - this.facing - Math.PI : Math.sin(t * 1.5) * 0.3; if (p.tailTip) p.tailTip.scale.setScalar(this.sweep ? 1.3 : 1);
    if (p.key) p.key.rotation.z = t * (this.awake ? (this.guard ? 4 : 0.8) : 0.8); if (p.gears) for (let i = 0; i < p.gears.length; i++) p.gears[i].rotation.z = t * (i % 2 ? -2 : 2) * (this.guard ? 1 : 0.3);
    if (p.jaw) p.jaw.rotation.x = this.phase === 'telegraph' ? 0.5 + Math.sin(t * 16) * 0.1 : 0.1;
    if (p.tailTip && p.tailTip.material) p.tailTip.material.emissiveIntensity = this.guard ? 0.6 : 2.4 + Math.sin(t * 8) * 0.6;
  }
}
registerEntity('boss_ticktock', EBossTickTock);

// ─── arena bumpers ────────────────────────────────────────────────────────
class EBumper extends Entity {
  constructor(game, d) { super(game, d); this.yaw = d.yaw || 0; this.w = d.w || 2.6; this.squash = 0; this.addCollider(Col.box(this.pos.x, this.pos.y + 0.55, this.pos.z, this.w / 2, 0.55, 0.45, { yaw: this.yaw, noLedge: true, surface: 'bounce', camIgnore: true })); }
  bonk() { this.squash = 1; this.game.fx.ring(this.pos.clone().setY(this.pos.y + 0.6), this.d.color || 0xff6b8a, 2.2, 0.4); }
  launch(P) { /* standing on a bumper is harmless: a tiny hop */ P.bounce(6); this.squash = 0.6; this.game.sfx('boing', { pos: this.pos, vol: 0.5 }); }
  update(dt) { super.update(dt); if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 2.5); }
  build() { this.obj = lookFor('bumper', this.d.look || 'default', this.d) || buildBumperDefault(this.d); this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render() { if (!this.obj) return; const k = Math.sin(this.squash * Math.PI) * 0.35; this.obj.scale.set(1 + k * 0.4, 1 - k, 1 + k); }
}
registerEntity('bumper', EBumper);

// ─── cart ride: a shopping cart rolling along a path (slide mechanics) ────
class ECart extends ESlide {
  constructor(game, d) { super(game, Object.assign({ slide: 'slide', w: 1.8, speed: 7.5 }, d)); this.kind = 'cart'; }
  begin(u) { super.begin(u); this.game.sfx('zip', { pos: this.P.pos, pitch: 0.8 }); }
  control(P, dt, input) { super.control(P, dt, input); P.anim.climb = 0; }
  build() { this.obj = lookFor('slide', 'cart', this.d, this.curve) || super.build(); this.cart = this.obj.userData.cart || null; return this.obj; }
  render() { if (!this.cart) return; const u = this.riding ? this.u : 0; const p = this.curve.getPointAt(u), tg = this.curve.getTangentAt(u); this.cart.position.set(p.x, p.y - 0.05, p.z); this.cart.rotation.y = Math.atan2(tg.x, tg.z); if (this.cart.userData.wheels) for (const w of this.cart.userData.wheels) w.rotation.x += this.riding ? 0.3 : 0; }
}
registerEntity('cart', ECart);

// ─── movers and bouncers with kit looks ───────────────────────────────────
class EStoryLift extends EMover {
  constructor(game, d) { super(game, Object.assign({ lift: true }, d)); }
  build() { this.obj = lookFor('lift', this.d.look || 'default', this.d) || buildPlatform(this.w, this.dd, this.h, 'metal'); this.obj.position.copy(this.pos); this.deco = this.obj.userData.deco || null; return this.obj; }
  render(alpha) { super.render(alpha); if (this.deco) { const t = this.game.renderTime; this.deco.position.y = (this.deco.userData.y || 0) + Math.sin(t * 1.3) * 0.12; this.deco.rotation.y = Math.sin(t * 0.7) * 0.08; } }
}
registerEntity('slift', EStoryLift);

// spinning saucer: a disc with a kit look
class ESaucer extends EDisc {
  build() { this.obj = lookFor('disc', this.d.look || 'saucer', this.d) || buildDisc(this.r, this.h, 'metal'); this.obj.position.copy(this.pos); return this.obj; }
}
registerEntity('saucer', ESaucer);

class EStoryBouncer extends EBouncer {
  build() { const m = lookFor('bouncer', this.kind, this.r, this.top, this.d); if (m) { this.obj = m.group || m; this.parts = m.parts || { cap: this.obj.userData.cap }; this.obj.position.copy(this.pos); return this.obj; } return super.build(); }
}
registerEntity('sbouncer', EStoryBouncer);
