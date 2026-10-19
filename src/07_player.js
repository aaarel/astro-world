// ───────────────────────────────────────────────────────────────────────────
// 07_player.js — Leo (movement, collision, rails, jumps, hover, spin, bubble) and the camera
// ───────────────────────────────────────────────────────────────────────────
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _tmpA = V3(), _tmpB = V3();

class Player {
  constructor(game) {
    this.game = game; const P = CONFIG.player;
    this.pos = V3(); this.vel = V3(); this.prevPos = V3(); this.renderPos = V3();
    this.facing = Math.PI; this.prevFacing = Math.PI; this.renderFacing = Math.PI;
    this.scale = 1; this.scaleTarget = 1;
    this.baseRadius = P.radius; this.baseHeight = P.height;
    this.suit = null; this.suitCtl = null; // worn power-up suit: kind + its controller entity (06i_suits.js)
    this.reset(0, 0, 0, Math.PI);
    this.ammo = { kind: null, n: 0 }; this.gloves = false;
    this.anim = { squash: 0, stretch: 0, idle: 0, happy: 0, squint: 0, blink: 0, wave: 0, doze: 0, spin: 0, pull: 0, climb: 0, lean: 0, jets: 0 };
    this.obj = null; this.parts = null;
  }
  get radius() { return this.baseRadius * this.scale; }
  get height() { return this.baseHeight * this.scale; }
  get diff() { return this.game.diff; }
  get world() { return this.game.level.colliders; }

  reset(x, y, z, facing = Math.PI) {
    this.pos.set(x, y, z); this.prevPos.copy(this.pos); this.renderPos.copy(this.pos); this.vel.set(0, 0, 0);
    this.facing = this.prevFacing = this.renderFacing = facing;
    this.state = 'ground'; this.grounded = true; this.groundCol = null; this.groundY = y; this.lastGroundY = y;
    this.lastSafe = { x, y, z, facing }; this.safeTimer = 0;
    this.coyote = 0; this.jumpBuffer = 0; this.jumping = false; this.jumpCutDone = false; this.airTime = 0;
    this.hoverLeft = 0; this.hovering = false; this.hoverUsed = false; this.airLiftUsed = false;
    this.spinTimer = 0; this.spinCooldown = 0; this.spinning = false; this.spinHits = new window.Set();
    this.invuln = 0; this.lock = 0; this.bubble = 0; this.bubbleFrom = null; this.stuck = 0;
    this.idleTime = 0; this.controller = null; this.ride = null; this.gravityScale = 1; this.maxFall = CONFIG.player.maxFallSpeed; this.inFloat = false;
    this.swim = false; this.wasSwim = false; this.moveMag = 0; this.speed = 0; this.landedThisStep = false; this.jumpedThisStep = false;
    this.scale = this.scaleTarget = 1; this.carryDelta = V3(); this.belt = V3();
    this.noFallZone = false; this.throwCooldown = 0; this.lastInput = { x: 0, y: 0 };
    this.lastStep = ''; this.trace = [];
    if (this.suitCtl) this.removeSuit(); // a level (re)start takes the suit off
  }
  // ── power-up suits (06i_suits.js): the controller entity owns the state machine and the costume meshes ──
  wearSuit(kind, ctl) {
    if (!ctl) return; if (this.suitCtl && this.suitCtl !== ctl) this.removeSuit();
    this.suit = kind; this.suitCtl = ctl; if (ctl.onWear) ctl.onWear(this); if (ctl.attach) ctl.attach(this);
  }
  removeSuit() {
    const c = this.suitCtl; if (!c) return; this.suit = null; this.suitCtl = null; this.scaleTarget = 1;
    try { if (c.detach) c.detach(this); if (c.onRemove) c.onRemove(this); } catch (e) { console.warn('suit removal failed', e); }
  }
  // ── helpers used by entities ──
  bounce(vy, o = {}) { this.vel.y = vy; this.grounded = false; this.state = 'air'; this.jumping = !!o.allowCut; this.jumpCutDone = !o.allowCut; this.hoverUsed = false; this.hoverLeft = this.diff.hover; this.airLiftUsed = false; this.lastGroundY = this.pos.y; this.anim.stretch = 1; this.landedThisStep = false; }
  bump(from, o = {}) {
    if (this.invuln > 0 || this.bubble > 0 || this.state === 'cutscene') return false;
    const P = CONFIG.player;
    const dx = this.pos.x - (from.x !== undefined ? from.x : from[0]), dz = this.pos.z - (from.z !== undefined ? from.z : from[2]);
    const d = Math.hypot(dx, dz) || 1;
    const k = o.force || P.knockback;
    this.vel.x = (dx / d) * k; this.vel.z = (dz / d) * k; this.vel.y = o.up === undefined ? P.knockUp : o.up;
    this.grounded = false; this.state = 'air'; this.lock = P.knockLock; this.invuln = this.diff.invuln; this.anim.squint = 1;
    this.release(); this.jumping = false; this.jumpCutDone = true; this.hoverUsed = true; this.hoverLeft = 0;
    this.game.stats.count('bumps'); this.game.sfx('bump', { pos: this.pos }); this.game.input.rumble(0.6, 0.3, 160); this.game.cam.shake(0.18); this.game.hitStop(CONFIG.juice.hitStop * 0.6);
    this.game.fx.puff(this.pos, 6, 0xffffff);
    return true;
  }
  // an entity takes control of Leo (vine, zipline, ladder, cable, serpent, tube…)
  grab(state, controller) { this.controller = controller; this.state = state; this.grounded = false; this.groundCol = null; this.vel.set(0, 0, 0); this.hovering = false; this.jumping = false; }
  release() { if (this.controller) { const c = this.controller; this.controller = null; if (this.state !== 'bubble' && this.state !== 'cutscene') this.state = 'air'; if (c.onRelease) c.onRelease(this); } }
  setRide(ent) { this.ride = ent; }
  teleportTo(x, y, z, facing) { this.pos.set(x, y, z); this.prevPos.copy(this.pos); this.vel.set(0, 0, 0); if (facing !== undefined) this.facing = this.prevFacing = facing; this.grounded = false; this.groundCol = null; this.lastGroundY = y; }
  setScaleTarget(s) { this.scaleTarget = s; }
  giveGloves() { this.gloves = true; }
  addAmmo(kind, n) { if (this.ammo.kind !== kind) this.ammo.n = 0; this.ammo.kind = kind; this.ammo.n = Math.min(CONFIG.story.ammoMax, this.ammo.n + n); }
  carry(dx, dy, dz, dyaw = 0, cx = 0, cz = 0) {
    if (dyaw) { const px = this.pos.x - cx, pz = this.pos.z - cz; const c = Math.cos(dyaw), s = Math.sin(dyaw); this.pos.x = cx + px * c - pz * s; this.pos.z = cz + px * s + pz * c; this.facing += dyaw; }
    this.pos.x += dx; this.pos.y += dy; this.pos.z += dz; this.carryDelta.set(dx, dy, dz);
  }
  conveyor(vx, vz) { this.belt.x += vx; this.belt.z += vz; }
  inZone(zn) { return zoneContains(zn, this.pos.x, this.pos.z); }
  inOpenZone(x, z) { const zs = this.game.level.openZones; for (let i = 0; i < zs.length; i++) if (zoneContains(zs[i], x, z)) return true; return false; }
  camForward() { const y = this.game.cam.yaw; return [-Math.sin(y), -Math.cos(y)]; }
  // stick → world-space direction relative to the camera (or a frozen yaw)
  stickToWorld(mx, my, yaw = this.game.cam.yaw) { const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); return [fx * my + rx * mx, fz * my + rz * mx]; }

  // ── main update ──
  update(dt) {
    const g = this.game, P = CONFIG.player, input = g.input, L = g.level;
    this.prevPos.copy(this.pos); this.prevFacing = this.facing; this.landedThisStep = false; this.jumpedThisStep = false;
    // timers
    if (this.invuln > 0) this.invuln -= dt; if (this.lock > 0) this.lock -= dt; if (this.spinCooldown > 0) this.spinCooldown -= dt; if (this.throwCooldown > 0) this.throwCooldown -= dt;
    for (const k in this.anim) if (k !== 'idle' && k !== 'jets') this.anim[k] = Math.max(0, this.anim[k] - dt * (k === 'squint' ? 1.2 : 3));
    // size change (potions)
    if (Math.abs(this.scale - this.scaleTarget) > 1e-3) {
      const want = M.damp(this.scale, this.scaleTarget, CONFIG.story.sizeRate, dt);
      if (want > this.scale) { // growing: only if nothing is right above the head
        const h = this.baseHeight * want; if (!this.ceilingBelow(this.pos.y + h + 0.05)) this.scale = want;
      } else this.scale = want;
      if (Math.abs(this.scale - this.scaleTarget) < 0.01) this.scale = this.scaleTarget;
    }
    if (this.state === 'cutscene') { this.updateCutscene(dt); return; }
    if (this.bubble > 0) { this.updateBubble(dt); return; }
    // a worn suit may take over the whole step (dash): it moves Leo itself and returns true
    if (this.suitCtl && this.suitCtl.preUpdate && this.suitCtl.preUpdate(this, dt, input) === true) { this.afterMove(dt); return; }
    if (this.controller) { // an entity drives Leo
      this.controller.control(this, dt, input);
      if (this.controller && input.pressed('jump') && this.controller.allowJumpOff !== false) { const c = this.controller; this.release(); this.vel.y = c.jumpOff || P.jumpVelocity * 0.85; this.jumping = true; this.jumpCutDone = false; this.hoverLeft = this.diff.hover; this.hoverUsed = false; this.lastGroundY = this.pos.y; this.jumpedThisStep = true; g.sfx('jump', { pos: this.pos }); g.stats.count('jumps'); }
      this.afterMove(dt); return;
    }
    // gravity / zone modifiers
    this.gravityScale = 1; this.maxFall = P.maxFallSpeed; this.inFloat = false; this.noFallZone = false;
    if (L.gravityZones) for (const z of L.gravityZones) if (this.inZone(z) && this.pos.y >= (z.y1 === undefined ? -1e9 : z.y1) && this.pos.y <= (z.y2 === undefined ? 1e9 : z.y2)) { this.gravityScale = Math.min(this.gravityScale, z.scale); if (z.maxFall) this.maxFall = Math.min(this.maxFall, z.maxFall); if (z.float) { this.inFloat = true; this.noFallZone = true; } }
    // water
    this.wasSwim = this.swim;
    this.swim = L.waterLevel !== null && L.waterLevel !== undefined && this.pos.y + this.height * 0.55 < L.waterLevel && !(L.dryZones && L.dryZones.some(z => this.inZone(z)));
    if (this.swim && !this.wasSwim) { g.sfx('splash', { pos: this.pos }); g.fx.splash(this.pos); this.hovering = false; this.jumping = false; }
    // input
    let mx = 0, my = 0;
    if (this.lock <= 0) { mx = input.move.x; my = input.move.y; }
    const mag = Math.min(1, Math.hypot(mx, my)); this.moveMag = mag; this.lastInput = { x: mx, y: my };
    const [wx, wz] = mag > 0 ? this.stickToWorld(mx / (mag || 1) * mag, my / (mag || 1) * mag) : [0, 0];
    if (this.swim) this.updateSwim(dt, wx, wz, mag); else this.updateMove(dt, wx, wz, mag);
    this.afterMove(dt);
  }

  updateMove(dt, wx, wz, mag) {
    const g = this.game, P = CONFIG.player, input = g.input, D = this.diff;
    const speedMax = P.runSpeed * (this.scale < 1 ? 0.85 : 1);
    const desiredX = wx * speedMax, desiredZ = wz * speedMax;
    // horizontal acceleration
    const acc = this.grounded ? P.groundAccel : P.airAccel, dec = this.grounded ? P.groundDecel : P.airDecel;
    const accel = (v, want) => {
      if (mag > 0.01) { const rate = Math.abs(want) > Math.abs(v) && Math.sign(want) === Math.sign(v) || v === 0 ? acc : (this.grounded ? dec : acc); const dv = want - v; const step = rate * dt; return Math.abs(dv) <= step ? want : v + Math.sign(dv) * step; }
      const step = dec * dt; return Math.abs(v) <= step ? 0 : v - Math.sign(v) * step;
    };
    if (this.lock <= 0) { this.vel.x = accel(this.vel.x, desiredX); this.vel.z = accel(this.vel.z, desiredZ); }
    else { const f = Math.exp(-2 * dt); this.vel.x *= f; this.vel.z *= f; }
    // facing follows velocity (or input when nearly still)
    const sp = Math.hypot(this.vel.x, this.vel.z); this.speed = sp;
    if (sp > 0.4 || (mag > 0.1 && this.grounded)) { const want = sp > 0.4 ? Math.atan2(this.vel.x, this.vel.z) : Math.atan2(wx, wz); this.facing = M.angleDamp(this.facing, want, P.turnRate, dt); }
    // jump buffering / coyote
    if (this.grounded) this.coyote = P.coyote; else this.coyote -= dt;
    if (input.pressed('jump')) this.jumpBuffer = P.buffer; else if (!this.hovering) this.jumpBuffer -= dt; // the buffer pauses while the press is being used to hover
    const jumpHeld = input.held('jump');
    if (this.jumpBuffer > 0 && this.coyote > 0 && this.lock <= 0) this.doJump();
    // variable jump height
    if (this.jumping && !jumpHeld && !this.jumpCutDone && this.vel.y > 0) { this.vel.y *= P.jumpCut; this.jumpCutDone = true; }
    // hover: hold jump after the apex of a jump (a suit may replace the hover entirely, e.g. a balloon)
    this.hovering = false;
    if (this.suitCtl && this.suitCtl.overrideHover) this.suitCtl.hover(this, dt, jumpHeld);
    else if (!this.grounded && jumpHeld && this.vel.y <= 0 && (this.jumping || this.hoverUsed) && this.hoverLeft > 0 && !this.inFloat) {
      this.hovering = true; this.hoverUsed = true; this.hoverLeft -= dt; this.vel.y = Math.max(this.vel.y, -P.hoverSink);
      if (!this.wasHovering) { g.sfx('hover', { pos: this.pos }); g.stats.count('hovers'); }
      this.anim.jets = 1; this.vel.y = -P.hoverSink;
    } else this.anim.jets = Math.max(0, this.anim.jets - dt * 6);
    this.wasHovering = this.hovering;
    // gravity
    if (!this.grounded && !this.hovering) {
      const gr = (this.vel.y > 0 ? P.gravityUp : P.gravityDown) * this.gravityScale; this.vel.y -= gr * dt; if (this.vel.y < -this.maxFall) this.vel.y = -this.maxFall;
    }
    // spin / throw (a worn suit may claim the press: dash, fist…)
    if (input.pressed('spin') && this.spinCooldown <= 0 && !this.spinning && this.lock <= 0) {
      if (this.suitCtl && this.suitCtl.onSpin && this.suitCtl.onSpin(this)) { /* handled by the suit */ }
      else if (this.ammo.n > 0 && g.level.bossAwake && g.level.bossAwake()) this.throwAmmo(); else this.doSpin();
    }
    if (this.spinning) { this.spinTimer -= dt; if (this.spinTimer <= 0) { this.spinning = false; this.spinCooldown = P.spinCooldown; } }
    // move
    this.integrate(dt);
  }

  doJump() {
    const P = CONFIG.player, g = this.game;
    this.vel.y = P.jumpVelocity * (this.scale < 1 ? 0.92 : 1); this.grounded = false; this.groundCol = null; this.jumping = true; this.jumpCutDone = false; this.jumpBuffer = 0; this.coyote = 0;
    this.hoverLeft = this.diff.hover; this.hoverUsed = false; this.airLiftUsed = false; this.lastGroundY = this.pos.y; this.anim.stretch = 1; this.jumpedThisStep = true;
    g.sfx('jump', { pos: this.pos }); g.stats.count('jumps'); g.fx.dust(this.pos, 5);
  }
  doSpin() {
    const P = CONFIG.player, g = this.game;
    this.spinning = true; this.spinTimer = P.spinTime; this.spinHits.clear(); this.anim.spin = 1;
    g.sfx('spin', { pos: this.pos }); g.stats.count('spins');
    // auto-aim at the nearest critter
    let best = null, bd = P.spinAutoAim;
    for (const e of g.level.entities) if (e.alive && e.spinTarget && !e.stunned) { const d = M.dist2d(e.pos.x, e.pos.z, this.pos.x, this.pos.z); if (d < bd && Math.abs(e.pos.y - this.pos.y) < 2) { bd = d; best = e; } }
    if (best) { const dx = best.pos.x - this.pos.x, dz = best.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1; this.vel.x += (dx / d) * P.spinLunge; this.vel.z += (dz / d) * P.spinLunge; this.facing = Math.atan2(dx, dz); }
    if (!this.grounded && !this.airLiftUsed) { this.vel.y = Math.max(this.vel.y, 0) + P.spinAirLift; this.airLiftUsed = true; }
  }
  throwAmmo() {
    const g = this.game; if (this.throwCooldown > 0) return; this.throwCooldown = 0.25; this.ammo.n--; this.anim.spin = 0.5;
    g.spawnProjectile(this.ammo.kind, this.pos, this.facing); g.sfx('throw', { pos: this.pos }); g.updateHud();
  }

  updateSwim(dt, wx, wz, mag) {
    const S = CONFIG.swim, g = this.game, input = g.input, L = g.level;
    const onSand = this.grounded;
    const speedMax = onSand ? S.walk : S.speed;
    const accel = (v, want) => { const rate = 18; const dv = want - v; const step = rate * dt; return Math.abs(dv) <= step ? want : v + Math.sign(dv) * step; };
    if (this.lock <= 0) { this.vel.x = accel(this.vel.x, wx * speedMax); this.vel.z = accel(this.vel.z, wz * speedMax); }
    const sp = Math.hypot(this.vel.x, this.vel.z); this.speed = sp;
    if (sp > 0.3) this.facing = M.angleDamp(this.facing, Math.atan2(this.vel.x, this.vel.z), 10, dt);
    const nearSurface = this.pos.y + this.height * 0.55 > L.waterLevel - 0.35;
    if (input.pressed('jump')) { if (nearSurface) { this.vel.y = S.hopOut; this.grounded = false; this.jumping = true; this.jumpCutDone = true; this.hoverLeft = this.diff.hover; this.hoverUsed = false; g.sfx('splash', { pos: this.pos }); g.fx.splash(this.pos); g.stats.count('jumps'); } else { this.vel.y = Math.max(this.vel.y, S.stroke); g.sfx('swim', { pos: this.pos }); g.fx.bubbles(this.pos, 4); } }
    else if (input.held('jump')) this.vel.y = M.damp(this.vel.y, S.rise, 6, dt);
    else this.vel.y = M.damp(this.vel.y, -S.sink, 4, dt);
    if (input.pressed('spin') && this.spinCooldown <= 0 && !this.spinning) this.doSpin();
    if (this.spinning) { this.spinTimer -= dt; if (this.spinTimer <= 0) { this.spinning = false; this.spinCooldown = CONFIG.player.spinCooldown; } }
    this.hovering = false; this.anim.jets = 0;
    this.integrate(dt);
  }

  // ── movement integration with collision, rails and ledge assist ──
  integrate(dt) {
    const P = CONFIG.player, W = this.world, D = this.diff;
    const r = this.radius, h = this.height;
    let dx = (this.vel.x) * dt + this.belt.x * dt, dz = (this.vel.z) * dt + this.belt.z * dt; this.belt.set(0, 0, 0);
    const wasGrounded = this.grounded;
    // edge rails
    const railsOn = (wasGrounded && !this.jumpedThisStep) || (D.airRails && !wasGrounded && !this.swim && !this.inFloat);
    if (railsOn && (dx !== 0 || dz !== 0)) {
      const ok = (ddx, ddz) => this.railSafe(this.pos.x + ddx, this.pos.z + ddz, ddx, ddz, wasGrounded);
      if (!ok(dx, dz)) {
        if (ok(dx, 0)) { dz = 0; this.vel.z = 0; }
        else if (ok(0, dz)) { dx = 0; this.vel.x = 0; }
        else { dx = 0; dz = 0; this.vel.x = 0; this.vel.z = 0; }
        this.anim.lean = 1;
      }
    }
    this.pos.x += dx; this.pos.z += dz;
    // horizontal collision with solid sides
    let ledge = null;
    for (let iter = 0; iter < 3; iter++) {
      const list = W.query(this.pos.x - r - 0.5, this.pos.z - r - 0.5, this.pos.x + r + 0.5, this.pos.z + r + 0.5);
      let pushed = false;
      for (const c of list) {
        if (c.solid === false || c.enabled === false) continue;
        const top = Col.top(c), bot = Col.bottom(c);
        const feet = this.pos.y + (wasGrounded ? P.stepHeight : 0.1), head = this.pos.y + h;
        if (top <= feet || bot >= head) continue;
        if (c.kind === 'ramp') { // the ramp is a sloped slab: ignore it when we stand on it or pass under it
          const t = Col.topAt(c, this.pos.x, this.pos.z); if (feet + 0.05 >= t - 1e-3 || head <= t - (c.h || 1)) continue;
        }
        const p = Col.pushOut(c, this.pos.x, this.pos.z, r);
        if (!p) continue;
        // ledge assist: pop onto a top that is just above the feet
        if (!wasGrounded && !c.noLedge && c.walkable !== false && top - this.pos.y <= P.ledgeAssist && top - this.pos.y > 0 && this.vel.y <= 2.5 && !this.swim) { if (!ledge || top > ledge.top) ledge = { top, c, nx: p.nx, nz: p.nz }; }
        this.pos.x += p.nx * p.depth; this.pos.z += p.nz * p.depth; pushed = true;
        const vn = this.vel.x * p.nx + this.vel.z * p.nz; if (vn < 0) { this.vel.x -= vn * p.nx; this.vel.z -= vn * p.nz; }
      }
      if (!pushed) break;
    }
    if (ledge && !this.ceilingBelow(ledge.top + h + 0.02, ledge.top)) { // pop up and step onto the ledge
      this.pos.y = ledge.top + 0.001; this.pos.x -= ledge.nx * (r + 0.15); this.pos.z -= ledge.nz * (r + 0.15); this.vel.y = 0; this.grounded = true; this.groundCol = ledge.c; this.anim.squash = 0.5;
    }
    // vertical
    const prevY = this.pos.y;
    this.pos.y += this.vel.y * dt;
    if (this.vel.y > 0) { // ceiling
      const c = this.ceilingBelow(this.pos.y + h, prevY + h);
      if (c) { this.pos.y = Col.bottom(c) - h - 0.001; this.vel.y = 0; this.jumpCutDone = true; }
    }
    // ground support
    const searchTop = Math.max(prevY, this.pos.y) + (wasGrounded ? P.stepHeight : 0.02);
    const snap = wasGrounded && !this.jumpedThisStep && this.vel.y <= 0 ? P.snapDown : 0;
    const gnd = this.vel.y <= 0.001 || wasGrounded ? W.groundAt(this.pos.x, this.pos.z, searchTop, this.pos.y - snap - 0.001, P.groundMargin * this.scale) : null;
    if (gnd && (gnd.y >= this.pos.y - snap - 0.001)) {
      if (!wasGrounded) this.land(gnd);
      if (this.vel.y > 0 && !this.grounded) { this.pos.y = Math.max(this.pos.y, gnd.y); } // a bounce surface launched us in land(): keep flying
      else { this.pos.y = gnd.y; this.vel.y = 0; this.grounded = true; this.groundCol = gnd.c; this.groundY = gnd.y; }
    } else {
      if (wasGrounded) { this.lastGroundY = this.pos.y; this.coyote = P.coyote; }
      this.grounded = false; this.groundCol = null;
    }
  }
  railSafe(px, pz, ddx, ddz, grounded) {
    const P = CONFIG.player, r = this.radius, m = this.diff.railMargin;
    const len = Math.hypot(ddx, ddz) || 1; const ux = ddx / len, uz = ddz / len;
    const qx = px + ux * (r + m), qz = pz + uz * (r + m);
    if (this.inOpenZone(qx, qz)) return true;
    const ref = grounded ? this.pos.y : this.lastGroundY;
    const g = this.world.groundAt(qx, qz, ref + (grounded ? P.stepHeight + 0.5 : 3.0), ref - P.railDrop, 0.05);
    return !!g;
  }
  ceilingBelow(headY, fromY = headY - 0.5) {
    const r = this.radius * 0.8; const list = this.world.query(this.pos.x - r, this.pos.z - r, this.pos.x + r, this.pos.z + r, []);
    for (const c of list) { if (c.solid === false || c.enabled === false) continue; const b = Col.bottom(c); if (b < headY && b >= fromY - 0.3 && Col.top(c) > headY && Col.contains(c, this.pos.x, this.pos.z, r)) return c; }
    return null;
  }
  land(gnd) {
    const g = this.game; const fall = this.lastGroundY - this.pos.y;
    this.landedThisStep = true; this.jumping = false; this.hovering = false; this.anim.squash = M.clamp(0.4 + Math.abs(Math.min(0, this.vel.y)) / 24, 0.4, 1); this.airLiftUsed = false;
    if (this.vel.y < -4) { g.sfx('land', { pos: this.pos, vol: M.clamp(-this.vel.y / 20, 0.3, 1) }); g.fx.dust(this.pos, 8); if (this.vel.y < -14) g.cam.shake(CONFIG.juice.shakeLand); }
    if (gnd.c && gnd.c.ent && gnd.c.ent.onLand) gnd.c.ent.onLand(this);
    if (gnd.c && gnd.c.surface === 'bounce' && gnd.c.ent && gnd.c.ent.launch) gnd.c.ent.launch(this);
    if (this.suitCtl && this.suitCtl.onLand) this.suitCtl.onLand(this);
  }

  afterMove(dt) {
    const g = this.game, P = CONFIG.player, L = g.level;
    // safe spot bookkeeping (static ground, not moving, not a hazard)
    if (this.grounded && this.groundCol && !this.groundCol.dynamic && this.groundCol.safe !== false && !this.swim) {
      this.safeTimer += dt; if (this.safeTimer > 0.25) { this.lastSafe = { x: this.pos.x, y: this.pos.y, z: this.pos.z, facing: this.facing }; }
    } else this.safeTimer = 0;
    if (this.grounded && this.groundCol && this.groundCol.dynamic && this.groundCol.ent && this.groundCol.ent.safeSpot) { const s = this.groundCol.ent.safeSpot(); if (s) this.lastSafe = s; }
    // falling off
    if (!this.noFallZone && this.state !== 'cutscene' && (this.pos.y < this.lastSafe.y - P.fallDepth || this.pos.y < L.killY) && !this.controller) this.startBubble();
    // stuck / idle timers for guide sparkles and idle animations
    const moving = this.moveMag > 0.1 || this.speed > 0.5 || !this.grounded;
    this.idleTime = moving ? 0 : this.idleTime + dt;
    if (this.state !== 'air' && this.state !== 'ground' && !this.controller) this.state = this.grounded ? 'ground' : 'air';
    if (!this.controller) this.state = this.swim ? 'swim' : this.grounded ? 'ground' : 'air';
    // clamp to level bounds generously
    const b = L.bounds; if (b) { this.pos.x = M.clamp(this.pos.x, b.x1 - 40, b.x2 + 40); this.pos.z = M.clamp(this.pos.z, b.z1 - 40, b.z2 + 40); }
  }
  startBubble() {
    const g = this.game;
    this.bubble = CONFIG.player.respawnTime; this.bubbleFrom = this.pos.clone(); this.release(); this.state = 'bubble'; this.vel.set(0, 0, 0); this.spinning = false; this.hovering = false;
    g.stats.count('falls'); g.sfx('bubble', { pos: this.pos }); g.fx.bubbles(this.pos, 10); g.input.rumble(0.2, 0.5, 200);
  }
  updateBubble(dt) {
    const P = CONFIG.player, g = this.game;
    this.bubble -= dt; const t = 1 - M.clamp01(this.bubble / P.respawnTime);
    const s = this.lastSafe, e = M.easeInOut(t);
    this.pos.x = M.lerp(this.bubbleFrom.x, s.x, e); this.pos.z = M.lerp(this.bubbleFrom.z, s.z, e);
    this.pos.y = M.lerp(this.bubbleFrom.y, s.y + 0.4, e) + Math.sin(t * Math.PI) * 3;
    this.facing = M.angleDamp(this.facing, s.facing, 4, dt);
    if (this.bubble <= 0) { this.bubble = 0; this.pos.set(s.x, s.y + 0.4, s.z); this.vel.set(0, -1, 0); this.state = 'air'; this.grounded = false; this.invuln = P.respawnInvuln; this.lastGroundY = s.y; g.fx.sparkle(this.pos, 10, 0x9fe0ff); g.sfx('pop', { pos: this.pos, pitch: 1.4 }); }
  }
  updateCutscene(dt) { if (this.cutsceneFn) this.cutsceneFn(dt); }
  info() { return { x: +this.pos.x.toFixed(3), y: +this.pos.y.toFixed(3), z: +this.pos.z.toFixed(3), vx: +this.vel.x.toFixed(2), vy: +this.vel.y.toFixed(2), vz: +this.vel.z.toFixed(2), state: this.state, grounded: this.grounded, facing: +this.facing.toFixed(2), hover: this.hovering, bubble: this.bubble > 0, scale: +this.scale.toFixed(2), ammo: this.ammo, gloves: this.gloves, suit: this.suit }; }

  // ── visuals ──
  build() {
    const m = buildLeo(); this.obj = m.group; this.parts = m.parts; this.obj.name = 'leo';
    return this.obj;
  }
  render(alpha, dt) {
    if (!this.obj) return;
    this.renderPos.lerpVectors(this.prevPos, this.pos, alpha); this.renderFacing = M.angleLerp(this.prevFacing, this.facing, alpha);
    this.obj.position.copy(this.renderPos); this.obj.rotation.y = this.renderFacing; this.obj.scale.setScalar(this.scale);
    const a = this.anim, p = this.parts, t = this.game.time;
    a.idle = this.idleTime;
    // squash & stretch
    const sq = 1 - a.squash * 0.22 + a.stretch * 0.18; const sx = 1 + a.squash * 0.18 - a.stretch * 0.1;
    p.body.scale.set(sx, sq, sx);
    const run = M.clamp01(this.speed / CONFIG.player.runSpeed);
    const ph = t * 13;
    if (this.state === 'ground' && !this.controller) {
      p.legL.rotation.x = Math.sin(ph) * 0.8 * run; p.legR.rotation.x = -Math.sin(ph) * 0.8 * run;
      p.armL.rotation.x = -Math.sin(ph) * 0.7 * run; p.armR.rotation.x = Math.sin(ph) * 0.7 * run;
      p.body.position.y = Math.abs(Math.sin(ph)) * 0.05 * run; p.body.rotation.x = run * 0.12;
    } else if (this.state === 'swim') {
      p.legL.rotation.x = Math.sin(t * 6) * 0.5; p.legR.rotation.x = -Math.sin(t * 6) * 0.5; p.armL.rotation.x = -1.2 + Math.sin(t * 6) * 0.4; p.armR.rotation.x = -1.2 - Math.sin(t * 6) * 0.4; p.body.rotation.x = 0.9;
    } else if (this.state === 'pull') {
      p.armL.rotation.x = -1.4; p.armR.rotation.x = -1.4; p.legL.rotation.x = 0.5; p.legR.rotation.x = -0.4; p.body.rotation.x = -0.35 + Math.sin(t * 40) * 0.02 * a.pull; p.body.position.y = 0;
    } else if (this.state === 'climb') {
      p.armL.rotation.x = -2.2 + Math.sin(t * 8) * 0.5; p.armR.rotation.x = -2.2 - Math.sin(t * 8) * 0.5; p.legL.rotation.x = -Math.sin(t * 8) * 0.6; p.legR.rotation.x = Math.sin(t * 8) * 0.6; p.body.rotation.x = 0;
    } else { // air / ride
      const up = M.clamp(this.vel.y / 12, -1, 1);
      p.legL.rotation.x = 0.3 - up * 0.4; p.legR.rotation.x = -0.2 - up * 0.4; p.armL.rotation.x = -0.6 - up * 0.8 - a.jets * 1.2; p.armR.rotation.x = -0.6 - up * 0.8 - a.jets * 1.2; p.body.rotation.x = 0.05;
      p.body.position.y = 0;
    }
    // spin
    p.spinRoot.rotation.y = this.spinning ? (1 - this.spinTimer / CONFIG.player.spinTime) * M.TAU * 2 : 0;
    if (this.spinning) { p.armL.rotation.x = -1.4; p.armR.rotation.x = -1.4; p.armL.rotation.z = 1.2; p.armR.rotation.z = -1.2; } else { p.armL.rotation.z = M.damp(p.armL.rotation.z, 0.15, 10, dt || 0.016); p.armR.rotation.z = M.damp(p.armR.rotation.z, -0.15, 10, dt || 0.016); }
    // idle: look around after 3 s, wave at 8 s, doze at 20 s
    const idle = this.idleTime;
    if (idle > CONFIG.player.idleDoze) { p.head.rotation.x = 0.35 + Math.sin(t * 1.5) * 0.04; p.head.rotation.y = 0; p.eyeL.scale.y = p.eyeR.scale.y = 0.15; }
    else {
      p.head.rotation.y = idle > CONFIG.player.idleLook ? Math.sin(t * 0.9) * 0.6 : M.damp(p.head.rotation.y, 0, 6, dt || 0.016); p.head.rotation.x = idle > CONFIG.player.idleLook ? Math.sin(t * 0.7) * 0.15 : 0;
      const blink = (Math.sin(t * 1.7) > 0.985) ? 0.1 : 1; const squint = a.squint > 0 ? 0.3 : 1; const happy = a.happy > 0 ? 0.55 : 1;
      p.eyeL.scale.y = p.eyeR.scale.y = Math.min(blink, squint) * happy;
      if (idle > CONFIG.player.idleWave && idle < CONFIG.player.idleDoze) { p.armR.rotation.x = -2.6; p.armR.rotation.z = -0.5 + Math.sin(t * 10) * 0.35; }
    }
    if (a.happy > 0) { p.body.position.y += Math.abs(Math.sin(t * 14)) * 0.18; p.armL.rotation.x = -2.4; p.armR.rotation.x = -2.4; }
    // invulnerable blink
    this.obj.visible = !(this.invuln > 0 && Math.floor(t * 14) % 2 === 0) || this.bubble > 0;
    p.bubble.visible = this.bubble > 0; if (p.bubble.visible) { p.bubble.scale.setScalar(1 + Math.sin(t * 5) * 0.05); }
    p.jetL.visible = p.jetR.visible = a.jets > 0.05; if (p.jetL.visible) { const s = 0.6 + Math.sin(t * 50) * 0.2; p.jetL.scale.set(s, s * a.jets, s); p.jetR.scale.set(s, s * a.jets, s); }
    p.glovesL.visible = p.glovesR.visible = this.gloves;
    p.eyes.material.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.2 + (a.happy > 0 ? 0.8 : 0);
  }
}

// ─── camera ────────────────────────────────────────────────────────────────
class CameraCtl {
  constructor(game) {
    this.game = game; const C = CONFIG.camera;
    this.mode = 'follow'; this.yaw = 0; this.pitch = M.deg(C.pitch); this.dist = C.dist * C.distScale; this.pos = V3(0, 6, 10); this.look = V3(); this.prevPos = V3(); this.prevLook = V3();
    this.targetY = 0; this.shakeAmt = 0; this.shakeT = 0; this.recentering = false; this.params = { pitch: this.pitch, dist: this.dist, height: C.lookHeight, lookAhead: C.lookAhead, fov: C.fov };
    this.prevGroundY = 0; this.boss = null; this.manualTurn = 0; this.lastSmoothedLook = V3(); this.lastSmoothedPos = V3(); this.cut = true;
  }
  snap(yaw) { this.yaw = yaw === undefined ? this.game.P.facing + Math.PI : yaw; this.cut = true; }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }
  zoneParams(P) {
    const C = CONFIG.camera, L = this.game.level; const base = { pitch: M.deg(C.pitch), dist: C.dist * C.distScale, height: C.lookHeight, lookAhead: C.lookAhead, fov: C.fov, yaw: null, orbit: null };
    let wsum = 0; const acc = { pitch: 0, dist: 0, height: 0, lookAhead: 0, fov: 0 }; let yaw = null, orbit = null;
    for (const z of L.camZones) {
      let w = 0;
      if (zoneContains(z, P.pos.x, P.pos.z)) {
        if (z.r !== undefined) { const d = Math.hypot(P.pos.x - z.x, P.pos.z - z.z); w = M.clamp01((z.r - d) / Math.max(0.5, z.fade || 2)); }
        else if (z.rIn !== undefined) { const d = Math.hypot(P.pos.x - z.x, P.pos.z - z.z); w = Math.min(M.clamp01((d - z.rIn) / 2), M.clamp01((z.rOut - d) / 2)); }
        else if (z.x1 !== undefined) { const dx = Math.min(P.pos.x - z.x1, z.x2 - P.pos.x), dz = Math.min(P.pos.z - z.z1, z.z2 - P.pos.z); w = M.clamp01(Math.min(dx, dz) / Math.max(0.5, z.fade || 2)); }
        if (z.y1 !== undefined && (P.pos.y < z.y1 || P.pos.y > z.y2)) w = 0;
      }
      if (w <= 0) continue;
      wsum += w; acc.pitch += (z.pitch !== undefined ? M.deg(z.pitch) : base.pitch) * w; acc.dist += (z.dist !== undefined ? z.dist : base.dist) * w; acc.height += (z.height !== undefined ? z.height : base.height) * w; acc.lookAhead += (z.lookAhead !== undefined ? z.lookAhead : base.lookAhead) * w; acc.fov += (z.fov || base.fov) * w;
      if (z.yaw !== undefined) yaw = z.yaw; if (z.orbit) orbit = z;
    }
    if (this.override) Object.assign(base, this.override);
    if (wsum <= 0) return base;
    const rest = Math.max(0, 1 - wsum); const k = wsum + rest;
    return { pitch: (acc.pitch + base.pitch * rest) / k, dist: (acc.dist + base.dist * rest) / k, height: (acc.height + base.height * rest) / k, lookAhead: (acc.lookAhead + base.lookAhead * rest) / k, fov: (acc.fov + base.fov * rest) / k, yaw, orbit };
  }
  update(dt) {
    const g = this.game, P = g.P, C = CONFIG.camera, F = CONFIG.follow, input = g.input;
    this.prevPos.copy(this.pos); this.prevLook.copy(this.look);
    const zp = this.zoneParams(P);
    // smooth the parameters
    const pr = this.params; const rate = this.cut ? 1e9 : 3;
    pr.pitch = M.damp(pr.pitch, zp.pitch, rate, dt); pr.dist = M.damp(pr.dist, zp.dist, rate, dt); pr.height = M.damp(pr.height, zp.height, rate, dt); pr.lookAhead = M.damp(pr.lookAhead, zp.lookAhead, rate, dt); pr.fov = M.damp(pr.fov, zp.fov, rate, dt);
    // heading
    const sp = Math.hypot(P.vel.x, P.vel.z), spf = M.clamp01(sp / CONFIG.player.runSpeed);
    if (input.pressed('cam')) { this.recentering = true; this.recenterT = 0.8; }
    if (this.mode === 'fixed') {
      const fy = zp.yaw !== null ? zp.yaw : (g.level.fixedYaw || 0);
      this.yaw = this.cut ? fy : M.angleDamp(this.yaw, fy, 4, dt);
    } else if (zp.orbit) { // spiral towers: look at the tower from outside
      const o = zp.orbit; const want = Math.atan2(P.pos.x - o.x, P.pos.z - o.z);
      this.yaw = this.cut ? want : M.angleDamp(this.yaw, want, 3.5, dt);
    } else if (this.boss && this.boss.awake) {
      const b = this.boss; const want = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z);
      this.yaw = M.angleDamp(this.yaw, want, 2.0, dt);
    } else {
      if (Math.abs(input.look.x) > 0.01) { this.yaw -= input.look.x * F.stickTurn * dt; this.recentering = false; this.manualTurn = 0.6; }
      else if (this.recentering) { const want = P.facing + Math.PI; this.yaw = M.angleDamp(this.yaw, want, F.recenter, dt); this.recenterT -= dt; if (Math.abs(M.wrapAngle(want - this.yaw)) < 0.03 || this.recenterT <= 0) this.recentering = false; }
      else if (sp > 0.6 && this.manualTurn <= 0) {
        const want = Math.atan2(-P.vel.x, -P.vel.z); // camera heading sits behind the motion
        const diff = Math.abs(M.wrapAngle(want - this.yaw)) * 180 / Math.PI;
        const fade = 1 - M.smoothstep(F.backFadeStart, F.backFadeEnd, diff);
        const side = M.clamp01(Math.abs(Math.sin(M.wrapAngle(want - this.yaw)))) * 0.6 + 0.4;
        const rateT = (P.grounded ? F.turn : F.airTurn) * spf * fade * side;
        this.yaw = M.angleDamp(this.yaw, want, rateT, dt);
      }
      if (this.manualTurn > 0) this.manualTurn -= dt;
    }
    // look target
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const vx = sp > 0.1 ? P.vel.x / sp : 0, vz = sp > 0.1 ? P.vel.z / sp : 0;
    let tx = P.pos.x + vx * pr.lookAhead * spf, tz = P.pos.z + vz * pr.lookAhead * spf;
    // vertical: follow the ground, with an air band
    let groundRef = P.grounded || P.swim || P.state === 'climb' || P.controller ? P.pos.y : this.prevGroundY;
    if (!P.grounded && !P.controller && !P.swim) { if (P.pos.y > this.prevGroundY + C.airUp) groundRef = P.pos.y - C.airUp; else if (P.pos.y < this.prevGroundY - C.airDown) groundRef = P.pos.y + C.airDown; }
    else this.prevGroundY = P.pos.y;
    if (P.bubble > 0) groundRef = P.pos.y;
    this.targetY = this.cut ? groundRef : M.damp(this.targetY, groundRef, P.grounded ? C.vFollow * 1.6 : C.vFollow, dt);
    let ty = this.targetY + pr.height * P.scale;
    let dist = pr.dist;
    if (this.boss && this.boss.awake) { const b = this.boss; tx = (tx + b.pos.x) / 2; tz = (tz + b.pos.z) / 2; ty = (ty + b.pos.y + 1.5) / 2; dist = Math.max(dist, M.dist2d(P.pos.x, P.pos.z, b.pos.x, b.pos.z) * 0.9 + 6); }
    const look = _tmpA.set(tx, ty, tz);
    if (this.cut) this.look.copy(look); else { const k = 1 - Math.exp(-C.follow * dt); this.look.x += (look.x - this.look.x) * k; this.look.z += (look.z - this.look.z) * k; this.look.y += (look.y - this.look.y) * k; }
    // desired position
    const cp = Math.cos(pr.pitch), spitch = Math.sin(pr.pitch);
    const dir = _tmpB.set(-fx * cp, spitch, -fz * cp); // from look toward camera (behind = opposite of forward)
    dist = this.collide(this.look, dir, dist);
    this.pos.copy(this.look).addScaledVector(dir, dist);
    // shake
    if (this.shakeAmt > 0.001) { this.shakeT += dt * 40; this.pos.x += Math.sin(this.shakeT * 1.3) * this.shakeAmt * 0.3; this.pos.y += Math.cos(this.shakeT * 1.7) * this.shakeAmt * 0.3; this.shakeAmt *= Math.exp(-7 * dt); }
    if (this.cut) { this.prevPos.copy(this.pos); this.prevLook.copy(this.look); this.cut = false; }
  }
  collide(from, dir, dist) {
    const C = CONFIG.camera, W = this.game.level.colliders; const steps = 12; let best = dist;
    for (let i = 1; i <= steps; i++) {
      const t = (i / steps) * dist; const x = from.x + dir.x * t, y = from.y + dir.y * t, z = from.z + dir.z * t;
      const list = W.query(x - C.pad, z - C.pad, x + C.pad, z + C.pad, []);
      let hit = false;
      for (const c of list) { if (c.solid === false || c.camIgnore || c.enabled === false) continue; if (y > Col.bottom(c) - C.pad && y < Col.top(c) + C.pad && Col.contains(c, x, z, C.pad)) { hit = true; break; } }
      if (hit) { best = Math.max(C.minDist, t - C.pad * 1.5); break; }
    }
    return best;
  }
  apply(cam, alpha) {
    const p = cam.position; p.lerpVectors(this.prevPos, this.pos, alpha);
    const l = _tmpA.lerpVectors(this.prevLook, this.look, alpha);
    cam.lookAt(l); if (Math.abs(cam.fov - this.params.fov) > 0.01) { cam.fov = this.params.fov; cam.updateProjectionMatrix(); }
  }
}
