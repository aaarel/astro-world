// ───────────────────────────────────────────────────────────────────────────
// 06i_suits.js — power-up suits: the framework, the pedestals that hand them out, the pads that take
// them off, the puzzle pieces they interact with (crack walls, targets, grapple rings, friend domes)
// and the first two suits: the Dash Booster (Candy Kingdom) and the Spring Fists (Starlight Station).
//
// ══════════════════════════════════════════════════════════════════════════════════════════════
// FRAMEWORK API (for the next suits: balloon, mouse, sponge — CONFIG.suits already has their numbers)
//
//  Player hooks (07_player.js) — `P.suit` is the kind string or null, `P.suitCtl` the controller entity:
//    P.wearSuit(kind, ctl)   → ctl.onWear(P), ctl.attach(P)         P.removeSuit() → ctl.detach(P), ctl.onRemove(P), scale target 1
//    P.reset()               → removes the suit (level restart / back to checkpoint)
//    in P.update(), after the cutscene/bubble checks and BEFORE the grab-controller check:
//        if (ctl.preUpdate(P, dt, input) === true) { afterMove; return }     // the suit moved Leo this step (dash)
//    in updateMove():  spin press → ctl.onSpin(P) returns true when the suit used the press (else the normal spin / throw)
//                      hover      → if (ctl.overrideHover) ctl.hover(P, dt, jumpHeld) replaces the jet-pack hover (balloon)
//    in land():        ctl.onLand(P)                                          P.info().suit for tests
//
//  class ESuit extends Entity — one controller entity per kind, created on demand by suitEntityFor(game, kind)
//  (id 'suitctl_<kind>', `alwaysUpdate = true`, lives in the level's entity list, survives level resets).
//    subclass hooks:  onWear(P) onRemove(P) tick(dt) [called every step while worn] preUpdate(P, dt, input)
//                     onSpin(P) onLand(P) overrideHover/hover(P, dt, held) attachModel(P) [visuals; P.parts is Leo's
//                     part map: body, head, armL, armR, legL, legR, eyes, antenna…; push meshes you add to
//                     this.wornObjs so detach() removes them] renderWorn(P, t) [per frame] robotHint()
//    done for you:    eyes/antenna/chest light recoloured in SUIT_COLORS[kind] while worn; the suit is removed
//                     automatically when `game.respawn` changes identity (every game.checkpoint()) or the game
//                     reaches 'finale'/'victory' (goal), and by ESuitOff pads and P.reset().
//    register:        registerSuit('balloon', ESuitBalloon)  → entity type 'suit_balloon'
//
//  Level pieces (data → LevelBuilder sugar):
//    'suit'      {id, x,y,z, kind, color}           L.suit(id, kind, x, y, z, o)        glowing pedestal; touch → wear
//    'suitoff'   {x,y,z, r}                         L.suitoff(x, y, z, r)              floor pad; touch → suit off
//    'crackwall' {id, x,y,z, w,h,th, yaw, color}    L.crackwall(id, x, y, z, w, h, th, yaw, o)   solid until smashed by a dash
//    'target'    {id, x,y,z, yaw, color, action, target, coins}  L.target(id, x, y, z, yaw, action, target, o)
//                 action 'bridge' → byId(target).activate(); 'friend'/'door' → byId(target).open() or .reveal(); 'coins' → burst
//    'grapple'   {id, x,y,z, yaw}                   L.grapple(id, x, y, z, yaw)        ring a fist can latch onto; Leo is pulled to it
//    'dome'      {id, x,y,z, friend, color}         L.dome(id, x, y, z, friendId, o)   glass dome hiding a friend until opened
//  Route steps (test/robot_steps/suits.js): suit {id} · suitoff {x,y,z} · dash {x,y,z,hover:true,id?} · fist {id,x,y,z} · grapple {id,x,y,z}
// ══════════════════════════════════════════════════════════════════════════════════════════════

const SUIT_TYPES = {}; // kind → entity type of its controller
function registerSuit(kind, cls) { SUIT_TYPES[kind] = 'suit_' + kind; registerEntity('suit_' + kind, cls); }
// the controller entity for a kind, created on first use (headless-safe: build() returns null)
function suitEntityFor(game, kind) {
  const L = game.level; if (!L || !SUIT_TYPES[kind]) return null; const id = 'suitctl_' + kind;
  return L.byId(id) || L.addEntity(SUIT_TYPES[kind], { id, kind, x: 0, y: 0, z: 0 });
}

// ─── base controller ─────────────────────────────────────────────────────
class ESuit extends Entity {
  constructor(game, d) { super(game, d); this.kind = d.kind; this.alwaysUpdate = true; this.color = SUIT_COLORS[this.kind] || 0xffffff; this.worn = false; this.wornObjs = []; this.lastRespawn = null; this.wornT = 0; }
  reset() { super.reset(); if (this.worn) this.forceOff(); this.lastRespawn = this.game.respawn; }
  // taken off by anything other than the Player (level reset): keep Player and visuals consistent
  forceOff() { const P = this.P; if (P.suitCtl === this) P.removeSuit(); else { this.detach(P); this.worn = false; } }
  update(dt) {
    super.update(dt);
    const g = this.game;
    if (!this.worn) { this.lastRespawn = g.respawn; return; }
    // checkpoints replace game.respawn; the goal moves the game to the finale → the suit comes off
    if (g.respawn !== this.lastRespawn || g.state === 'finale' || g.state === 'victory') { this.lastRespawn = g.respawn; this.P.removeSuit(); return; }
    this.wornT += dt; this.tick(dt);
  }
  tick(dt) {}
  onWear(P) { this.worn = true; this.wornT = 0; this.lastRespawn = this.game.respawn; }
  onRemove(P) { this.worn = false; }
  preUpdate(P, dt, input) { return false; }
  onSpin(P) { return false; }
  onLand(P) {}
  get overrideHover() { return false; }
  hover(P, dt, held) {}
  // visuals: recolour the eyes, then let the subclass add costume meshes to Leo's parts
  attach(P) { if (HEADLESS || !P.parts) return; this.setEyes(P, this.color); try { this.attachModel(P); } catch (e) { console.warn('suit attach failed', e); } }
  detach(P) { if (!P.parts) return; this.setEyes(P, LEO_EYE_COLOR); for (const o of this.wornObjs) { if (o.parent) o.parent.remove(o); } this.wornObjs.length = 0; }
  setEyes(P, c) { try { const m = P.parts.eyes.material; m.emissive.setHex(c); m.color.setHex(c).multiplyScalar(0.25); } catch (e) { /* no eyes in headless */ } }
  attachModel(P) {}
  render(alpha, dt) { if (this.worn && this.P.parts) this.renderWorn(this.P, this.game.renderTime, dt || 0.016); }
  renderWorn(P, t, dt) {}
  robotHint() { return { kind: this.kind, worn: this.worn }; }
}

// ─── pedestal: hands out a suit when Leo walks onto it ───────────────────
class ESuitPedestal extends Entity {
  constructor(game, d) { super(game, d); this.kind = d.kind || 'dash'; this.color = d.color || SUIT_COLORS[this.kind] || 0xffffff; this.rearm = 0; this.taken = false; this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, 0.8, 0.5, { noLedge: true, camIgnore: true })); }
  reset() { super.reset(); this.rearm = 0; this.taken = false; }
  update(dt) {
    super.update(dt); const P = this.P, g = this.game; if (this.rearm > 0) this.rearm -= dt;
    const worn = P.suit === this.kind;
    if (this.taken && !worn) { this.taken = false; this.rearm = 1.0; } // suit came off: the icon comes back, short re-arm so it is not re-taken by accident
    if (worn || this.rearm > 0 || P.bubble > 0 || P.state === 'cutscene' || P.controller) return;
    if (this.near(1.2 + P.radius, 2.2)) {
      const ctl = suitEntityFor(g, this.kind); if (!ctl) return;
      P.wearSuit(this.kind, ctl); this.taken = true;
      g.sfx('gloves', { pos: this.pos }); g.fx.sparkle(this.pos.clone().setY(this.pos.y + 1.2), 26, this.color); g.fx.ring(this.pos, this.color, 2.4); g.input.rumble(0.6, 0.6, 250); g.hitStop(50); sound.duck(0.8);
      P.anim.happy = 0.8;
    }
  }
  build() { const m = buildSuitPedestal(this.kind, this.color); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render() {
    if (!this.parts) return; const t = this.game.renderTime; const p = this.parts; p.icon.visible = !this.taken;
    if (p.icon.visible) { p.icon.rotation.y = t * 1.6; p.icon.position.y = 1.15 + Math.sin(t * 2.4) * 0.08; }
    p.ring.material.emissiveIntensity = this.taken ? 0.5 : 1.6 + Math.sin(t * 3) * 0.6; if (p.beam) { p.beam.visible = !this.taken; p.beam.material.opacity = 0.14 + Math.sin(t * 2) * 0.05; }
  }
}
registerEntity('suit', ESuitPedestal);

// ─── suit-off pad ────────────────────────────────────────────────────────
class ESuitOff extends Entity {
  constructor(game, d) { super(game, d); this.r = d.r || 1.1; }
  update(dt) {
    super.update(dt); const P = this.P, g = this.game;
    if (P.suit && P.grounded && this.near(this.r + P.radius * 0.5, 1.5)) { P.removeSuit(); g.fx.puff(P.pos.clone().setY(P.pos.y + 0.8), 12, 0xcfe8ff); g.fx.ring(this.pos, 0x9fd8ff, 2.0); g.sfx('pop', { pos: this.pos, pitch: 0.8 }); g.input.rumble(0.2, 0.3, 120); }
  }
  build() { const m = buildSuitOffPad(this.r); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render() { if (this.parts) this.parts.glow.material.emissiveIntensity = 1.0 + Math.sin(this.game.renderTime * 2.5) * 0.5; }
}
registerEntity('suitoff', ESuitOff);

// ─── crack wall: a solid wall only a dash can shatter ────────────────────
class ECrackWall extends Entity {
  constructor(game, d) {
    super(game, d); this.w = d.w || 4; this.hgt = d.h || 3.2; this.th = d.th || 0.6; this.yaw = d.yaw || 0; this.smashed = false; this.fly = 0;
    this.col = this.addCollider(Col.box(this.pos.x, this.pos.y + this.hgt / 2, this.pos.z, this.w / 2, this.hgt / 2, this.th / 2, { yaw: this.yaw, walkable: false, noLedge: true }));
  }
  reset() { super.reset(); this.smashed = false; this.fly = 0; this.col.enabled = true; if (this.obj) this.obj.visible = true; }
  // is Leo (moving with vel) about to touch the wall within margin r?
  hitBy(P, r, dt = 1 / 60) {
    if (this.smashed) return false; const x = P.pos.x + P.vel.x * dt, z = P.pos.z + P.vel.z * dt;
    return P.pos.y + P.height > this.pos.y && P.pos.y < this.pos.y + this.hgt && Col.contains(this.col, x, z, r);
  }
  smash(P) {
    if (this.smashed) return; this.smashed = true; this.alive = false; this.col.enabled = false; const g = this.game; const p = this.pos.clone().setY(this.pos.y + this.hgt * 0.5);
    g.sfx('crate', { pos: p }); g.sfx('bosshit', { pos: p, vol: 0.7 }); g.fx.debris(p, 18, this.d.color || 0x6b3e26); g.fx.confetti(p, 24); g.fx.puff(p, 10, 0xffe0c0); g.fx.ring(p, 0xffd060, 3.0, 0.6);
    spawnCoinBurst(g, p, this.d.coins === undefined ? 6 : this.d.coins); g.input.rumble(1, 0.8, 350); g.cam.shake(0.3); g.hitStop(45); g.stats.count('pops');
    if (P) P.anim.happy = 1.0;
  }
  build() { this.obj = buildCrackWall(this.w, this.hgt, this.th, this.d.color); this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render() { if (!this.obj) return; this.obj.visible = !this.smashed; const m = this.obj.userData.material; if (m && !this.smashed) m.emissiveIntensity = 1.0 + Math.sin(this.game.renderTime * 2.2) * 0.5; }
}
registerEntity('crackwall', ECrackWall);

// ─── bullseye target: lights up when a fist hits it and fires its action ─
class ETarget extends Entity {
  constructor(game, d) {
    super(game, d); this.yaw = d.yaw || 0; this.action = d.action || 'coins'; this.hit = false; this.spinT = 0; this.aimPoint = this.pos.clone().setY(this.pos.y + 1.45);
    this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, 0.3, 1.3, { walkable: false, noLedge: true, camIgnore: true }));
  }
  reset() { super.reset(); this.hit = false; this.spinT = 0; }
  strike(P) {
    if (this.hit) return false; this.hit = true; this.spinT = 1.4; const g = this.game, p = this.aimPoint;
    g.sfx('button', { pos: p, pitch: 1.4 }); g.sfx('bosshit', { pos: p, vol: 0.5, pitch: 1.3 }); g.fx.ring(p, this.d.color || 0xff4d6d, 2.2); g.fx.sparkle(p, 18, 0xffe066); g.input.rumble(0.5, 0.6, 180); g.cam.shake(0.1); g.hitStop(30);
    if (P) P.anim.happy = 0.8;
    g.after(0.3, () => this.fire()); return true;
  }
  fire() {
    const g = this.game, d = this.d; const t = d.target ? this.L.byId(d.target) : null;
    switch (this.action) {
      case 'bridge': if (t && t.activate) t.activate(); break;
      case 'friend': case 'door': if (t && t.open) t.open(); else if (t && t.reveal) t.reveal(); else if (t && t.activate) t.activate(); break;
      case 'coins': default: spawnCoinBurst(g, this.aimPoint, d.coins || 8); g.sfx('fanfare', { pos: this.aimPoint, vol: 0.3, pitch: 1.5 });
    }
    if (d.onHit) d.onHit(this);
  }
  update(dt) { super.update(dt); if (this.spinT > 0) this.spinT -= dt; }
  build() { const m = buildTarget(this.d.color); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render() {
    if (!this.parts) return; const p = this.parts, t = this.game.renderTime;
    if (this.spinT > 0) { p.disc.rotation.x += 0.35 * this.spinT; p.bell.position.y = 0.78 + Math.abs(Math.sin(t * 30)) * 0.08 * this.spinT; } else p.disc.rotation.x = M.damp(p.disc.rotation.x, Math.round(p.disc.rotation.x / M.TAU) * M.TAU, 8, 0.016);
    p.glow.material.emissiveIntensity = this.hit ? 2.6 + Math.sin(t * 5) * 0.4 : 1.0 + Math.sin(t * 2.5) * 0.4;
    p.ringMats[0].emissiveIntensity = this.hit ? 1.2 : 0.3;
  }
}
registerEntity('target', ETarget);

// ─── grapple ring: a fist latches onto it and Leo is pulled over ─────────
class EGrapple extends Entity {
  constructor(game, d) { super(game, d); this.yaw = d.yaw || 0; this.aimPoint = this.pos; this.pullT = 0; }
  build() { const m = buildGrappleRing(this.d.color); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render() { if (!this.parts) return; const t = this.game.renderTime; this.obj.position.y = this.pos.y + Math.sin(t * 2 + this.pos.x) * 0.06; this.parts.ring.material.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.5 + (this.pullT > 0 ? 1.5 : 0); if (this.pullT > 0) this.pullT -= 0.016; }
}
registerEntity('grapple', EGrapple);

// ─── friend dome: a glass dome with a crystal bush that hides a friend ───
class EFriendDome extends Entity {
  constructor(game, d) { super(game, d); this.opened = false; this.col = this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, 0.95, 1.6, { walkable: false, noLedge: true })); this.openT = 0; }
  reset() { super.reset(); this.opened = false; this.openT = 0; this.col.enabled = true; }
  open() {
    if (this.opened) return; this.opened = true; this.col.enabled = false; const g = this.game, p = this.pos.clone().setY(this.pos.y + 0.8);
    g.sfx('bush', { pos: p }); g.sfx('pop', { pos: p, pitch: 1.2 }); g.fx.sparkle(p, 20, this.d.color || 0x9fe0ff); g.fx.leaves(p, 12, this.d.color || 0x9fe0ff); g.fx.ring(this.pos, 0xffffff, 2.4); spawnCoinBurst(g, p, this.d.coins === undefined ? 4 : this.d.coins);
    const f = this.d.friend ? this.L.byId(this.d.friend) : null; if (f && f.reveal) f.reveal();
  }
  update(dt) { super.update(dt); if (this.opened && this.openT < 1) this.openT += dt; }
  build() { const m = buildFriendDome(this.d.color); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render() { if (!this.parts) return; const p = this.parts; const k = this.opened ? Math.max(0.001, 1 - this.openT * 2) : 1; p.dome.scale.set(k, 1.3 * k, k); p.bush.visible = !this.opened; p.ring.material.emissiveIntensity = this.opened ? 0.3 : 1.2 + Math.sin(this.game.renderTime * 3) * 0.5; }
}
registerEntity('dome', EFriendDome);

// ─── Dash Booster: press spin → a straight horizontal dash, no gravity, smashes crack walls ───
class ESuitDash extends ESuit {
  constructor(game, d) { super(game, d); this.dashing = false; this.dashT = 0; this.dir = [0, -1]; this.cooldown = 0; this.airUsed = false; this.dashes = 0; this.flames = null; }
  onWear(P) { super.onWear(P); this.dashing = false; this.cooldown = 0; this.airUsed = false; }
  onRemove(P) { if (this.dashing) this.endDash(P); super.onRemove(P); }
  tick(dt) { if (this.cooldown > 0) this.cooldown -= dt; }
  onLand(P) { this.airUsed = false; }
  onSpin(P) {
    if (this.dashing) return true;
    if (P.grounded ? this.cooldown > 0 : this.airUsed) return true; // the suit owns the button: no dash available right now
    this.startDash(P); return true;
  }
  startDash(P) {
    const S = CONFIG.suits.dash, g = this.game, input = g.input;
    const mag = Math.hypot(input.move.x, input.move.y); let dx, dz;
    if (mag > 0.3) { [dx, dz] = P.stickToWorld(input.move.x / mag, input.move.y / mag); } else { dx = Math.sin(P.facing); dz = Math.cos(P.facing); }
    const l = Math.hypot(dx, dz) || 1; this.dir = [dx / l, dz / l];
    this.dashing = true; this.dashT = S.time; this.cooldown = S.cooldown; if (!P.grounded) this.airUsed = true; this.dashes++;
    P.facing = Math.atan2(this.dir[0], this.dir[1]); P.vel.y = 0; P.hovering = false; P.spinning = false; P.anim.stretch = 1;
    g.sfx('warp', { pos: P.pos, pitch: 1.3, vol: 0.8 }); g.fx.ring(P.pos.clone().setY(P.pos.y + 0.6), this.color, 1.6, 0.35); g.input.rumble(0.5, 0.7, 200); g.stats.count('spins');
  }
  preUpdate(P, dt, input) {
    if (!this.dashing) return false;
    const S = CONFIG.suits.dash, g = this.game; this.dashT -= dt;
    P.vel.x = this.dir[0] * S.speed; P.vel.z = this.dir[1] * S.speed; P.vel.y = 0; P.facing = Math.atan2(this.dir[0], this.dir[1]); P.anim.jets = 1; P.speed = S.speed;
    // smash crack walls in the way before the collision step so the dash passes straight through
    for (const e of g.level.entities) if (e.alive && e.type === 'crackwall' && e.hitBy(P, S.smashR, dt)) e.smash(P);
    P.integrate(dt);
    const back = P.pos.clone(); back.x -= this.dir[0] * 0.4; back.y += 0.5; back.z -= this.dir[1] * 0.4;
    g.fx.sparkle(back, 2, this.color, { soft: true }); if (Math.floor(this.dashT * 60) % 2 === 0) g.fx.flame(back, 2);
    if (this.dashT <= 0 || P.lock > 0 || P.bubble > 0) this.endDash(P);
    return true;
  }
  endDash(P) { this.dashing = false; const k = CONFIG.player.runSpeed * 0.75; P.vel.x = this.dir[0] * k; P.vel.z = this.dir[1] * k; P.vel.y = 0; P.anim.jets = 0.4; }
  // ── visuals ──
  attachModel(P) { const m = buildDashPack(this.color); m.group.position.set(0, 0.5, -0.36); P.parts.body.add(m.group); this.wornObjs.push(m.group); this.flames = m.flames; }
  renderWorn(P, t) { if (!this.flames) return; const on = this.dashing || P.hovering; for (const f of this.flames) { f.visible = on; if (on) { const s = 0.7 + Math.sin(t * 60 + f.position.x * 9) * 0.25; f.scale.set(s, this.dashing ? 1.4 : 0.6, s); } } }
  robotHint() { return { kind: 'dash', worn: this.worn, dashing: this.dashing, airUsed: this.airUsed, cooldown: +this.cooldown.toFixed(2), dashes: this.dashes }; }
}
registerSuit('dash', ESuitDash);

// ─── Spring Fists: press spin → a fist shoots out, hits a target or latches onto a grapple ring ───
class ESuitFists extends ESuit {
  constructor(game, d) { super(game, d); this.state = 'idle'; this.ext = 0; this.dir = V3(0, 0, -1); this.origin = V3(); this.tip = V3(); this.ring = null; this.pullTo = V3(); this.pullDir = V3(); this.hits = 0; this.fist = null; this.aimed = null; }
  onWear(P) { super.onWear(P); this.state = 'idle'; this.ext = 0; }
  onRemove(P) { if (this.state === 'pull' && P.controller === this) P.release(); this.state = 'idle'; this.ext = 0; super.onRemove(P); }
  get busy() { return this.state !== 'idle'; }
  // where the fist starts: Leo's shoulder height, a little in front of him
  fistOrigin(P, out = this.origin) { return out.set(P.pos.x + Math.sin(P.facing) * 0.35, P.pos.y + 0.75 * P.scale, P.pos.z + Math.cos(P.facing) * 0.35); }
  candidates() { const out = []; for (const e of this.game.level.entities) if (e.alive && ((e.type === 'target' && !e.hit) || e.type === 'grapple')) out.push(e); return out; }
  // auto-aim: nearest target / ring within reach and within 35° of the facing (or of the pushed stick)
  autoAim(P) {
    const S = CONFIG.suits.fists, input = this.game.input; const mag = Math.hypot(input.move.x, input.move.y);
    let f = P.facing; if (mag > 0.3) { const [wx, wz] = P.stickToWorld(input.move.x / mag, input.move.y / mag); f = Math.atan2(wx, wz); }
    const o = this.fistOrigin(P, _tmpB); let best = null, bd = 1e9;
    for (const e of this.candidates()) {
      const a = e.aimPoint; const d = o.distanceTo(a); if (d > S.reach + 1.5 || Math.abs(a.y - o.y) > 4.5) continue;
      const ang = Math.abs(M.wrapAngle(Math.atan2(a.x - o.x, a.z - o.z) - f)); if (ang > M.deg(35)) continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  onSpin(P) {
    if (this.busy) return true; const g = this.game;
    const best = this.autoAim(P);
    if (best) { P.facing = Math.atan2(best.aimPoint.x - P.pos.x, best.aimPoint.z - P.pos.z); this.fistOrigin(P); this.dir.copy(best.aimPoint).sub(this.origin).normalize(); }
    else { this.fistOrigin(P); this.dir.set(Math.sin(P.facing), 0, Math.cos(P.facing)); }
    this.state = 'out'; this.ext = 0; this.aimed = best; P.lock = Math.max(P.lock, 0.05); P.anim.spin = 0; P.anim.stretch = 0.6;
    g.sfx('zip', { pos: P.pos, pitch: 1.2 }); g.sfx('spin', { pos: P.pos, vol: 0.4, pitch: 0.8 }); g.input.rumble(0.3, 0.4, 120); g.stats.count('spins');
    return true;
  }
  tick(dt) {
    const P = this.P, S = CONFIG.suits.fists; if (this.state === 'idle' || this.state === 'pull') return;
    this.fistOrigin(P); P.lock = Math.max(P.lock, 0.05); if (P.grounded) { P.vel.x = 0; P.vel.z = 0; }
    if (this.state === 'out') {
      this.ext = Math.min(S.reach, this.ext + S.speed * dt); this.tip.copy(this.origin).addScaledVector(this.dir, this.ext);
      for (const e of this.candidates()) {
        if (this.tip.distanceTo(e.aimPoint) > 0.9) continue;
        if (e.type === 'target') { e.strike(P); this.hits++; this.state = 'back'; P.anim.happy = 0.6; }
        else this.startPull(P, e);
        break;
      }
      if (this.state === 'out' && this.ext >= S.reach) this.state = 'back';
    } else if (this.state === 'back') { this.ext -= S.speed * 1.4 * dt; if (this.ext <= 0) { this.ext = 0; this.state = 'idle'; P.lock = 0; } }
  }
  // ── grapple pull: Leo rides a straight line to just before the ring, then pops onto the platform ──
  startPull(P, ring) {
    const g = this.game; this.state = 'pull'; this.ring = ring; ring.pullT = 1; this.pullTo.set(ring.pos.x, ring.pos.y - 1.0, ring.pos.z);
    this.pullDir.copy(this.pullTo).sub(P.pos).normalize(); P.grab('ride', this); P.lock = 0; P.anim.pull = 1;
    g.sfx('grab', { pos: P.pos }); g.sfx('zip', { pos: ring.pos, pitch: 0.8 }); g.fx.ring(ring.pos, this.color, 1.8, 0.4); g.input.rumble(0.6, 0.6, 250);
  }
  control(P, dt, input) {
    const S = CONFIG.suits.fists; const d = P.pos.distanceTo(this.pullTo); const step = S.pullSpeed * dt;
    if (d <= 0.9 + step) { this.finishPull(P); return; }
    P.pos.addScaledVector(this.pullDir, step); P.vel.set(0, 0, 0); P.facing = Math.atan2(this.pullDir.x, this.pullDir.z); P.anim.pull = 1;
    this.ext = Math.max(0, P.pos.distanceTo(this.pullTo) - 0.4); this.fistOrigin(P); this.dir.copy(this.pullDir);
    if (Math.floor(this.t * 60) % 3 === 0) this.game.fx.sparkle(P.pos.clone().setY(P.pos.y + 0.6), 2, this.color, { soft: true });
  }
  finishPull(P) {
    const g = this.game; const dir = this.pullDir; P.release();
    P.vel.set(dir.x * 4.5, 5.0, dir.z * 4.5); P.grounded = false; P.jumping = false; P.jumpCutDone = true; P.hoverLeft = P.diff.hover; P.hoverUsed = false; P.lastGroundY = P.pos.y; P.anim.happy = 1.0; P.anim.stretch = 1;
    g.sfx('boing', { pos: P.pos, pitch: 1.3, vol: 0.5 }); g.fx.sparkle(P.pos, 10, this.color);
  }
  get allowJumpOff() { return true; }
  get jumpOff() { return CONFIG.player.jumpVelocity * 0.8; }
  onRelease(P) { if (this.state === 'pull') this.state = 'back'; P.anim.pull = 0; }
  // ── visuals ──
  attachModel(P) {
    const m = buildSpringFists(this.color); this.fist = m;
    P.parts.armL.add(m.left); P.parts.armR.add(m.right); this.wornObjs.push(m.left, m.right);
    const L = this.game.level; if (L.group) { L.group.add(m.flying); this.wornObjs.push(m.flying); }
  }
  renderWorn(P, t) {
    const m = this.fist; if (!m) return; const out = this.state !== 'idle' && this.ext > 0.05;
    m.flying.visible = out; m.right.visible = !out;
    if (!out) return;
    // the spring stretches from the hand to the glove (world space; P.renderPos is one frame old, Leo stands still while punching)
    const o = P.renderPos.clone(); o.y += 0.75 * P.scale; o.x += Math.sin(P.renderFacing) * 0.35; o.z += Math.cos(P.renderFacing) * 0.35;
    m.flying.position.copy(o); m.flying.lookAt(o.clone().add(this.dir)); m.spring.scale.set(1, 1, Math.max(0.05, this.ext)); m.tip.position.set(0, 0, this.ext);
  }
  robotHint() { return { kind: 'fists', worn: this.worn, state: this.state, ext: +this.ext.toFixed(2), hits: this.hits, aimed: this.aimed ? this.aimed.id : null }; }
}
registerSuit('fists', ESuitFists);

// ─── level-builder sugar ─────────────────────────────────────────────────
LevelBuilder.prototype.suit = function (id, kind, x, y, z, o = {}) { return this.ent('suit', Object.assign({ id, kind, x, y, z }, o)); };
LevelBuilder.prototype.suitoff = function (x, y, z, r = 1.1, o = {}) { return this.ent('suitoff', Object.assign({ x, y, z, r }, o)); };
LevelBuilder.prototype.crackwall = function (id, x, y, z, w, h, th, yaw = 0, o = {}) { return this.ent('crackwall', Object.assign({ id, x, y, z, w, h, th, yaw }, o)); };
LevelBuilder.prototype.target = function (id, x, y, z, yaw, action, target, o = {}) { return this.ent('target', Object.assign({ id, x, y, z, yaw, action, target }, o)); };
LevelBuilder.prototype.grapple = function (id, x, y, z, yaw = 0, o = {}) { return this.ent('grapple', Object.assign({ id, x, y, z, yaw }, o)); };
LevelBuilder.prototype.dome = function (id, x, y, z, friend, o = {}) { return this.ent('dome', Object.assign({ id, x, y, z, friend }, o)); };

// ═══════════════════════════════════════════════════════════════════════════
// The three "soft" suits: Octo-Balloon (Jungle Treetops), Mouse (Bubble Reef), Sponge (Sunny Island)
//
//  Level pieces (data → LevelBuilder sugar):
//    'balloonshaft' {id, x,y,z, r, h, gapYaw}         L.balloonshaft(id, x, y, z, r, h, o)  hollow-tree lift: the balloon rises at maxRise inside
//    'mousehole'    {id, x,y,z, yaw, w:0.7, h:0.8, wallW, wallH, th}  L.mousehole(id, x, y, z, yaw, o)  doorway only a tiny Leo fits through
//    'mousepipe'    {id, x,y,z, exit:[x,y,z], pts?, r}  L.mousepipe(id, x, y, z, exit, o)  small-bore tube ride, grabs Leo only when P.scale < 0.6
//    'puddle'       {id, x,y,z, r}                     L.puddle(id, x, y, z, r)        standing in it for soakTime soaks the sponge
//    'weightpad'    {id, x,y,z, r, target, need}       L.weightpad(id, x, y, z, r, target, o)  pressed only by a soaked (heavy) Leo → fires target
//    'seedpad'      {id, x,y,z, grow:'flower'|'beanleaf', h, r}  L.seedpad(id, x, y, z, h, o)  grows a walkable flower/leaf disc when squirted
//  Route steps (test/robot_steps/suits.js): balloon {id,x,y,z} · mousehole {id,x,y,z} · soak {id} · press {id} · squirt {id,x,y,z} · seedhop {id,x,y,z}
// ═══════════════════════════════════════════════════════════════════════════

// ─── Octo-Balloon: hold jump in the air → the hat inflates and Leo rises; let go → he sinks gently ───
class ESuitBalloon extends ESuit {
  constructor(game, d) { super(game, d); this.inflated = false; this.inflate = 0; this.inShaft = false; this.base = 0; this.hat = null; this.riseT = 0; }
  onWear(P) { super.onWear(P); this.inflated = false; this.inflate = 0; this.base = P.pos.y; this.riseT = 0; }
  onRemove(P) { this.inflated = false; super.onRemove(P); }
  get overrideHover() { return true; }
  tick(dt) { const P = this.P; if (P.grounded) { this.base = P.pos.y; this.inflated = false; } if (this.inflated) this.riseT += dt; }
  // a soft balloon landing on solid ground is a new safe spot right away (a 12 m descent must not count as a fall)
  onLand(P) { const g = P.world.groundAt(P.pos.x, P.pos.z, P.pos.y + 0.3, P.pos.y - 0.5, P.radius); const c = g && g.c; if (c && !c.dynamic && c.safe !== false && !P.swim) { P.lastSafe = { x: P.pos.x, y: g.y, z: P.pos.z, facing: P.facing }; P.safeTimer = 0.3; } }
  // the shaft (if any) whose column Leo is in
  shaftAt(p) { for (const e of this.game.level.entities) if (e.alive && e.type === 'balloonshaft' && e.contains(p)) return e; return null; }
  // is there solid ground somewhere below (within 60 m)? then a gentle balloon descent is never a "fall"
  groundBelow(P) { return !!P.world.groundAt(P.pos.x, P.pos.z, P.pos.y + 0.1, P.pos.y - 60, P.radius); }
  // replaces the jet-pack hover: runs every step from updateMove(), before gravity
  hover(P, dt, held) {
    const S = CONFIG.suits.balloon, g = this.game; const maxFall = S.maxFall || 4;
    P.maxFall = Math.min(P.maxFall, maxFall); // deflated or not, the balloon slows every fall
    const shaft = P.grounded ? null : this.shaftAt(P.pos); this.inShaft = !!shaft;
    const was = this.inflated;
    const want = held && !P.grounded && !P.swim && !P.inFloat && P.lock <= 0;
    if (want) {
      const lift = shaft ? shaft.pos.y + shaft.h + 1.5 : this.base + (S.lift || 9); // ceiling: the shaft top, or ~9 m above take-off elsewhere
      const target = (shaft ? S.maxRise : S.rise) * M.clamp01((lift - P.pos.y) / 1.5); // eases to a stop at the ceiling
      P.vel.y = M.damp(P.vel.y, target, shaft ? 4.5 : 3.2, dt);
      P.hovering = true; P.jumping = false; P.jumpCutDone = true; // no gravity this step; the hover budget (hoverLeft) is untouched
      // slow drift: the balloon caps the horizontal speed while inflated
      const sp = Math.hypot(P.vel.x, P.vel.z); if (sp > S.drift) { const k = S.drift / sp; P.vel.x *= k; P.vel.z *= k; }
      if (shaft) shaft.funnel(P, dt);
      P.lastGroundY = Math.max(P.lastGroundY, P.pos.y - 1); // keeps the air rails and the landing thud sane
      if (!was) { g.sfx('hover', { pos: P.pos, pitch: 0.75, vol: 0.6 }); g.fx.puff(P.pos.clone().setY(P.pos.y + 1.6), 4, 0xffd0e0); g.stats.count('hovers'); }
      if (Math.floor(this.wornT * 60) % 6 === 0) g.fx.puff(P.pos.clone().setY(P.pos.y - 0.1), 1, 0xffffff);
      this.inflated = true;
    } else {
      if (was) g.sfx('pop', { pos: P.pos, pitch: 0.7, vol: 0.4 });
      this.inflated = false;
    }
    P.anim.jets = 0;
    if (!P.grounded && this.groundBelow(P)) P.noFallZone = true;
  }
  // ── visuals ──
  attachModel(P) { const m = buildBalloonHat(this.color); m.group.position.set(0, 0.3, 0); P.parts.head.add(m.group); this.wornObjs.push(m.group); this.hat = m; }
  renderWorn(P, t, dt) {
    const m = this.hat; if (!m) return; const S = CONFIG.suits.balloon;
    this.inflate = M.damp(this.inflate, this.inflated ? 1 : 0, this.inflated ? 9 : (S.deflate || 1.2) * 3, dt);
    const s = 0.55 + 0.45 * this.inflate + Math.sin(t * 3) * 0.02 * this.inflate; m.balloon.scale.set(s, s * (1 + 0.08 * this.inflate), s);
    for (const st of m.streamers) { const ph = st.userData.phase; st.rotation.x = Math.sin(t * 2.2 + ph) * 0.25 + (P.vel.y > 0.5 ? 0.5 : 0); st.rotation.z = Math.cos(t * 1.7 + ph) * 0.2; }
  }
  robotHint() { return { kind: 'balloon', worn: this.worn, inflated: this.inflated, inShaft: this.inShaft, base: +this.base.toFixed(2), riseT: +this.riseT.toFixed(2) }; }
}
registerSuit('balloon', ESuitBalloon);

// hollow-tree shaft: inside its column an inflated balloon rises at maxRise and is funnelled to the middle (visual ring of trunks)
class EBalloonShaft extends Entity {
  constructor(game, d) {
    super(game, d); this.r = d.r || 2.4; this.h = d.h || 13; this.inside = false;
    // the four trunks are solid (same layout as buildBalloonShaft) so the camera pulls in instead of hiding behind them
    const R = this.r + 1.1; for (const a of [-0.6, 0.6, Math.PI - 0.6, Math.PI + 0.6]) this.addCollider(Col.cyl(this.pos.x + Math.cos(a) * R, this.pos.y - 1, this.pos.z + Math.sin(a) * R, 0.5, this.h + 1, { walkable: false, noLedge: true }));
  }
  contains(p) { return p.y >= this.pos.y - 0.5 && p.y <= this.pos.y + this.h + 1.5 && M.dist2d(p.x, p.z, this.pos.x, this.pos.z) <= this.r + 0.3; }
  funnel(P, dt) { const k = (1 - Math.exp(-3 * dt)) * 0.4; P.pos.x += (this.pos.x - P.pos.x) * k; P.pos.z += (this.pos.z - P.pos.z) * k; }
  update(dt) { super.update(dt); const P = this.P; const ctl = P.suitCtl; this.inside = !!(ctl && ctl.kind === 'balloon' && ctl.inflated && this.contains(P.pos)); }
  build() { this.obj = buildBalloonShaft(this.d); this.obj.position.copy(this.pos); return this.obj; }
  render() {
    if (!this.obj) return; const t = this.game.renderTime; const ring = this.obj.userData.ring; if (ring) ring.material.emissiveIntensity = 1.0 + Math.sin(t * 2.5) * 0.4 + (this.inside ? 1.2 : 0);
    if (Math.floor(t * 60) % 5 === 0) { const a = t * 1.3 + this.pos.x; const p = V3(this.pos.x + Math.cos(a) * this.r * 0.7, this.pos.y + 0.3 + ((t * 2.5) % this.h), this.pos.z + Math.sin(a) * this.r * 0.7); this.game.fx.spawnRound(p, 1, { color: this.inside ? 0xd8ffb0 : 0x9fd36a, upMin: 2, upMax: 4, out: 0.4, g: 0, drag: 0.3, lifeMin: 0.8, lifeMax: 1.4, sizeMin: 0.3, sizeMax: 0.6 }); }
  }
}
registerEntity('balloonshaft', EBalloonShaft);

// ─── Mouse: round ears, a tail, and Leo shrinks to 0.4 — small enough for mouseholes and mouse pipes ───
class ESuitMouse extends ESuit {
  constructor(game, d) { super(game, d); this.ears = null; this.flick = 0; }
  onWear(P) { super.onWear(P); P.setScaleTarget(CONFIG.suits.mouse.scale); this.squeak(P, 1.0); P.anim.squash = 0.6; }
  tick(dt) { const P = this.P, S = CONFIG.suits.mouse; if (P.scaleTarget !== S.scale) P.setScaleTarget(S.scale); if (P.jumpedThisStep) this.squeak(P, 0.8); if (this.flick > 0) this.flick -= dt; }
  onLand(P) { if (P.vel.y < -3) this.squeak(P, 0.6); }
  squeak(P, vol) { const S = CONFIG.suits.mouse; this.game.sfx('pop', { pos: P.pos, pitch: S.pitch || 2.2, vol: vol * 0.5 }); this.flick = 0.4; }
  // ── visuals ──
  attachModel(P) { const m = buildMouseEars(this.color); P.parts.head.add(m.group); P.parts.body.add(m.tail); this.wornObjs.push(m.group, m.tail); this.ears = m; }
  renderWorn(P, t) { const m = this.ears; if (!m) return; const f = this.flick > 0 ? Math.sin(this.flick * 25) * 0.35 : 0; m.ears[0].rotation.z = 0.25 + f; m.ears[1].rotation.z = -0.25 - f; m.tail.rotation.y = Math.sin(t * 4 + P.speed) * 0.35 * (0.4 + Math.min(1, P.speed / 4)); }
  robotHint() { return { kind: 'mouse', worn: this.worn, scale: +this.P.scale.toFixed(2) }; }
}
registerSuit('mouse', ESuitMouse);

// mousehole: a stone wall piece with a tiny doorway (w × h, lintel at h) — a full-size Leo bumps into the frame
class EMousehole extends Entity {
  constructor(game, d) {
    super(game, d); this.yaw = d.yaw || 0; this.w = d.w || 0.7; this.hgt = d.h || 0.8; this.wallW = d.wallW || 2.4; this.wallH = d.wallH || 2.6; this.th = d.th || 0.5; this.blocked = 0; this.passes = 0; this.side = 0;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw); const jw = (this.wallW - this.w) / 2; const o = { yaw: this.yaw, noLedge: true, walkable: false };
    for (const sgn of [-1, 1]) { const dx = sgn * (this.w / 2 + jw / 2); this.addCollider(Col.box(this.pos.x + c * dx, this.pos.y + this.wallH / 2, this.pos.z - s * dx, jw / 2, this.wallH / 2, this.th / 2, o)); }
    this.addCollider(Col.box(this.pos.x, this.pos.y + this.hgt + (this.wallH - this.hgt) / 2, this.pos.z, this.w / 2 + 0.25, (this.wallH - this.hgt) / 2, this.th / 2, o)); // lintel
  }
  reset() { super.reset(); this.blocked = 0; this.passes = 0; this.side = 0; }
  fits(P) { return P.height < this.hgt - 0.05 && P.radius * 2 < this.w; }
  update(dt) {
    super.update(dt); const P = this.P; if (!this.near(1.6, 1.5)) { this.blocked = 0; return; }
    // which side of the wall is Leo on? crossing it counts a pass
    const nx = Math.sin(this.yaw), nz = Math.cos(this.yaw); const side = Math.sign((P.pos.x - this.pos.x) * nx + (P.pos.z - this.pos.z) * nz) || 0;
    if (this.side && side && side !== this.side) this.passes++; if (side) this.side = side;
    if (!this.fits(P) && P.moveMag > 0.3 && this.dist2d() < 1.0) { this.blocked += dt; if (Math.floor(this.blocked * 60) % 30 === 1) { this.game.sfx('nope', { pos: this.pos, vol: 0.4 }); this.game.fx.puff(this.pos.clone().setY(this.pos.y + this.hgt), 3, 0xffffff); } }
  }
  build() { const m = buildMousehole(this.d); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render() { if (this.parts) this.parts.glow.material.emissiveIntensity = 0.8 + Math.sin(this.game.renderTime * 3) * 0.4; }
  robotHint() { return { blocked: +this.blocked.toFixed(2), passes: this.passes, side: this.side }; }
}
registerEntity('mousehole', EMousehole);

// mouse pipe: the shared warp tube with a small bore — it only takes a tiny Leo (P.scale < 0.6)
class EMousePipe extends ETube {
  constructor(game, d) { super(game, Object.assign({ r: 0.45 }, d)); this.refused = 0; this.nopeT = 0; }
  reset() { super.reset(); this.refused = 0; this.nopeT = 0; }
  accepts(P) { return P.scale < 0.6; }
  update(dt) {
    Entity.prototype.update.call(this, dt); if (this.cool > 0) this.cool -= dt; if (this.nopeT > 0) this.nopeT -= dt; const P = this.P, g = this.game;
    if (this.riding || this.cool > 0 || P.controller || P.bubble > 0 || P.state === 'cutscene' || !this.near(1.0, 1.2)) return;
    if (!this.accepts(P)) { if (this.nopeT <= 0) { this.nopeT = 0.8; this.refused++; g.sfx('nope', { pos: this.pos, vol: 0.4 }); g.fx.puff(this.pos.clone().setY(this.pos.y + 0.6), 3, 0xffffff); } return; }
    this.riding = true; this.u = 0; P.grab('ride', this); g.sfx('warp', { pos: this.pos, pitch: 1.4 }); g.sfx('pop', { pos: this.pos, pitch: 2.2, vol: 0.4 }); g.fx.ring(this.pos, 0xff9ad5, 1.4); g.stats.count('rides');
  }
  build() { const m = buildMousePipe(this.d, this.curve); this.obj = m.group; this.parts = m.parts; return this.obj; }
  render() { if (!this.parts) return; const t = this.game.renderTime; for (const r of this.parts.rims) r.material.emissiveIntensity = 1.2 + Math.sin(t * 3 + r.position.x) * 0.5 + (this.riding ? 1.2 : 0); }
  robotHint() { return { riding: this.riding, refused: this.refused, u: +this.u.toFixed(2) }; }
}
registerEntity('mousepipe', EMousePipe);

// ─── Sponge: soak in a puddle → heavy, slow and blue; press spin → squeeze a jet of water that grows seed pads ───
class ESuitSponge extends ESuit {
  constructor(game, d) { super(game, d); this.soaked = false; this.squirts = 0; this.soakT = 0; this.squeezing = 0; this.wet = 0; this.sprayDir = V3(0, 0, -1); this.costume = null; this.soaks = 0; this.squeezes = 0; this.dripT = 0; }
  onWear(P) { super.onWear(P); this.soaked = false; this.squirts = 0; this.soakT = 0; this.squeezing = 0; }
  onRemove(P) { this.squeezing = 0; this.soaked = false; this.squirts = 0; super.onRemove(P); }
  get weight() { return this.soaked ? CONFIG.suits.sponge.heavyMul : 1; }
  puddleAt(P) { for (const e of this.game.level.entities) if (e.alive && e.type === 'puddle' && e.contains(P)) return e; return null; }
  // before the move: a soaked sponge walks (and jumps) at 0.8× — a belt against the motion, so the Player's own input stays untouched
  preUpdate(P, dt, input) { if (this.soaked && !P.controller && P.bubble <= 0 && P.state !== 'cutscene') P.conveyor(-P.vel.x * 0.2, -P.vel.z * 0.2); return false; }
  tick(dt) {
    const P = this.P, S = CONFIG.suits.sponge, g = this.game;
    if (this.soaked && P.jumpedThisStep) P.vel.y *= 0.8; // lower jumps while heavy
    const pud = P.grounded && !this.soaked ? this.puddleAt(P) : null;
    if (pud) { this.soakT += dt; pud.touched = 0.3; if (this.soakT >= S.soakTime) this.soak(P, pud); } else this.soakT = Math.max(0, this.soakT - dt * 2);
    if (this.squeezing > 0) {
      this.squeezing -= dt; P.lock = Math.max(P.lock, 0.05); if (P.grounded) { P.vel.x = 0; P.vel.z = 0; }
      // the spray: little blue drops along the ray in front of Leo
      const prog = 1 - this.squeezing; const reach = Math.min(S.squirtRange, prog * S.squirtRange * 2.2);
      for (let k = 0; k < 2; k++) { const dd = 0.6 + rng.range(0, Math.max(0.1, reach)); const p = V3(P.pos.x + this.sprayDir.x * dd, P.pos.y + 0.7 - dd * dd * 0.04, P.pos.z + this.sprayDir.z * dd); g.fx.spawnRound(p, 1, { color: 0x7fc8ff, upMin: -0.5, upMax: 1.0, out: 0.5, g: -7, drag: 0.5, lifeMin: 0.25, lifeMax: 0.45, sizeMin: 0.35, sizeMax: 0.7 }); }
      if (this.squeezing <= 0) this.finishSqueeze(P);
    } else if (this.soaked) { this.dripT -= dt; if (this.dripT <= 0) { this.dripT = 0.22; g.fx.spawnRound(P.pos.clone().setY(P.pos.y + 0.4), 1, { color: 0x7fc8ff, upMin: -1, upMax: 0, out: 0.4, g: -8, lifeMin: 0.3, lifeMax: 0.5, sizeMin: 0.3, sizeMax: 0.5 }); } }
  }
  soak(P, pud) {
    const g = this.game; this.soaked = true; this.squirts = 3; this.soakT = 0; this.soaks++;
    g.sfx('splash', { pos: P.pos, pitch: 0.8 }); g.fx.splash(P.pos, 14); g.fx.ring(pud.pos, 0x7fc8ff, pud.r * 2); g.input.rumble(0.3, 0.5, 160); P.anim.squash = 0.8; P.anim.happy = 0.6;
  }
  dry(P) { const g = this.game; this.soaked = false; this.squirts = 0; g.sfx('pop', { pos: P.pos, pitch: 1.3, vol: 0.5 }); g.fx.puff(P.pos.clone().setY(P.pos.y + 0.8), 8, 0xdff4ff); P.anim.stretch = 0.8; }
  onSpin(P) {
    if (this.squeezing > 0) return true; if (!this.soaked) return false; // dry: the normal spin
    const g = this.game; this.squeezing = 1.0; this.squeezes++;
    const input = g.input; const mag = Math.hypot(input.move.x, input.move.y); if (mag > 0.3) { const [dx, dz] = P.stickToWorld(input.move.x / mag, input.move.y / mag); P.facing = Math.atan2(dx, dz); }
    this.sprayDir.set(Math.sin(P.facing), 0, Math.cos(P.facing)); P.lock = Math.max(P.lock, 1.0); P.anim.squash = 1; P.anim.spin = 0;
    g.sfx('splash', { pos: P.pos, pitch: 1.3 }); g.sfx('swim', { pos: P.pos, pitch: 0.8, vol: 0.5 }); g.input.rumble(0.4, 0.6, 300); g.stats.count('spins');
    g.after(0.3, () => { if (this.worn) this.waterTargets(P); });
    return true;
  }
  // every un-grown seed pad within squirtRange and ~40° of the spray gets watered
  waterTargets(P) {
    const S = CONFIG.suits.sponge; let n = 0;
    for (const e of this.game.level.entities) {
      if (!e.alive || e.type !== 'seedpad' || e.grown) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z; const d = Math.hypot(dx, dz); if (d > S.squirtRange + e.r) continue;
      const ang = Math.abs(M.wrapAngle(Math.atan2(dx, dz) - P.facing)); if (ang > M.deg(40) && d > e.r + 0.8) continue;
      e.water(P); n++;
    }
    if (n) P.anim.happy = 0.8; return n;
  }
  finishSqueeze(P) { this.squeezing = 0; P.lock = 0; this.squirts--; if (this.squirts <= 0) this.dry(P); }
  // ── visuals ──
  attachModel(P) { const m = buildSpongeSuit(this.color); P.parts.body.add(m.group); this.wornObjs.push(m.group); this.costume = m; this.dryColor = new THREE.Color(this.color); this.wetColor = new THREE.Color(0x4f8fd0); }
  renderWorn(P, t, dt) {
    const m = this.costume; if (!m) return; this.wet = M.damp(this.wet, this.soaked ? 1 : 0, 5, dt);
    m.material.color.copy(this.dryColor).lerp(this.wetColor, this.wet * 0.75); m.material.roughness = 0.6 - this.wet * 0.45;
    const sq = this.squeezing > 0 ? Math.sin(Math.PI * (1 - this.squeezing)) : 0; const wob = this.soaked ? 1 + Math.sin(t * 6) * 0.03 : 1;
    m.body.scale.set((1 + sq * 0.35) * wob, (1 - sq * 0.45) / wob, 1 + sq * 0.35); m.body.position.y = 0.52 - sq * 0.12;
  }
  robotHint() { return { kind: 'sponge', worn: this.worn, soaked: this.soaked, squirts: this.squirts, squeezing: +this.squeezing.toFixed(2), weight: this.weight, soaks: this.soaks, squeezes: this.squeezes }; }
}
registerSuit('sponge', ESuitSponge);

// puddle: a shallow disc of water; the sponge soaks it up by standing in it
class EPuddle extends Entity {
  constructor(game, d) { super(game, d); this.r = d.r || 1.3; this.touched = 0; }
  contains(P) { return this.near(this.r, 0.7); }
  update(dt) { super.update(dt); if (this.touched > 0) this.touched -= dt; }
  build() { const m = buildPuddle(this.r); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render() { if (!this.parts) return; const t = this.game.renderTime; const speed = this.touched > 0 ? 1.6 : 0.5; for (const rp of this.parts.ripples) { const k = ((t * speed + rp.userData.phase) % 1); rp.scale.setScalar(0.15 + k * this.r * 0.95); rp.material.opacity = (1 - k) * 0.6; } }
}
registerEntity('puddle', EPuddle);

// weight pad: pressed only while a heavy (soaked) Leo stands on it; fires its target once (bridge / riser group / door)
class EWeightPad extends Entity {
  constructor(game, d) { super(game, d); this.r = d.r || 1.1; this.need = d.need || 1.2; this.pressed = false; this.fired = false; this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, this.r + 0.2, 0.2, { noLedge: true, surface: 'metal' })); }
  reset() { super.reset(); this.pressed = false; this.fired = false; }
  get weightOn() { const P = this.P; const ctl = P.suitCtl; return P.grounded && this.near(this.r + 0.3, 0.7) ? (ctl && ctl.weight ? ctl.weight : 1) : 0; }
  update(dt) {
    super.update(dt); const g = this.game; const on = this.weightOn >= this.need;
    if (on && !this.pressed) { this.pressed = true; g.sfx('button', { pos: this.pos, pitch: 0.7 }); g.fx.ring(this.pos, 0x7dff8a, this.r * 2); g.input.rumble(0.5, 0.4, 150); g.cam.shake(0.1); this.P.anim.squash = 0.6; if (!this.fired) { this.fired = true; this.fire(); } }
    else if (!on && this.pressed) { this.pressed = false; g.sfx('pop', { pos: this.pos, pitch: 0.8, vol: 0.3 }); }
    if (this.weightOn > 0 && this.weightOn < this.need && Math.floor(this.t * 60) % 45 === 0) g.sfx('nope', { pos: this.pos, vol: 0.25 }); // too light: a soft hint
  }
  fire() {
    const d = this.d; if (!d.target) return; const t = this.L.byId(d.target); let k = 0;
    if (t && t.activate) t.activate(); else if (t && t.rise) t.rise(); else if (t && t.open) t.open();
    for (const e of this.L.entities) if (e.type === 'riser' && e.d.group === d.target) e.rise(k++ * 0.15);
    if (d.onPress) d.onPress(this);
  }
  get ready() { const t = this.d.target ? this.L.byId(this.d.target) : null; return !t || t.ready === undefined ? this.fired : !!t.ready; }
  build() { const m = buildWeightPad(this.r); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render(alpha, dt) { if (!this.parts) return; const p = this.parts; p.plate.position.y = M.damp(p.plate.position.y, this.pressed ? 0.05 : 0.2, 14, dt || 0.016); p.rim.material.emissiveIntensity = this.fired ? 0.5 : 1.2 + Math.sin(this.game.renderTime * 3) * 0.5; }
}
registerEntity('weightpad', EWeightPad);

// seed pad: a mound with a sprout; water it and a big flower / bean leaf grows into a walkable disc at height h
class ESeedPad extends Entity {
  constructor(game, d) { super(game, d); this.r = d.r || 1.3; this.h = d.h || 1.5; this.grown = false; this.growT = 0; this.col = this.addCollider(Col.cyl(this.pos.x, this.pos.y + this.h - 0.3, this.pos.z, this.r, 0.3, { noLedge: false, surface: 'soft' })); this.col.enabled = false; }
  reset() { super.reset(); this.grown = false; this.growT = 0; this.col.enabled = false; }
  get ready() { return this.grown && this.col.enabled; }
  water(P) {
    if (this.grown) return false; this.grown = true; this.growT = 0; const g = this.game;
    g.sfx('grow', { pos: this.pos }); g.sfx('bush', { pos: this.pos, vol: 0.5 }); g.fx.leaves(this.pos.clone().setY(this.pos.y + 0.5), 12); g.fx.sparkle(this.pos.clone().setY(this.pos.y + 0.6), 12, 0x9fff8a); g.input.rumble(0.3, 0.5, 200);
    g.stats.count('pops'); return true;
  }
  update(dt) {
    super.update(dt); if (!this.grown || this.growT >= 1) return; const before = this.growT; this.growT = Math.min(1, this.growT + dt / 1.2);
    if (before < 0.85 && this.growT >= 0.85) this.col.enabled = true;
    if (this.growT >= 1) { this.game.fx.sparkle(this.pos.clone().setY(this.pos.y + this.h + 0.3), 10, 0xfff0a0); this.game.sfx('boing', { pos: this.pos, pitch: 1.3, vol: 0.4 }); spawnCoinBurst(this.game, this.pos.clone().setY(this.pos.y + this.h), this.d.coins === undefined ? 2 : this.d.coins); }
  }
  build() { const m = buildSeedPad(this.d); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); return this.obj; }
  render() { if (!this.parts) return; const p = this.parts; const k = this.grown ? M.easeOutBack(M.clamp01(this.growT)) : 0; p.plant.scale.set(Math.max(0.001, 0.3 + 0.7 * k), Math.max(0.001, k), Math.max(0.001, 0.3 + 0.7 * k)); p.sprout.visible = !this.grown || this.growT < 0.3; if (this.grown && this.growT >= 1) p.top.rotation.y = Math.sin(this.game.renderTime * 0.8) * 0.05; }
}
registerEntity('seedpad', ESeedPad);

// ─── level-builder sugar for the new pieces ───
LevelBuilder.prototype.balloonshaft = function (id, x, y, z, r = 2.4, h = 13, o = {}) { return this.ent('balloonshaft', Object.assign({ id, x, y, z, r, h }, o)); };
LevelBuilder.prototype.mousehole = function (id, x, y, z, yaw = 0, o = {}) { return this.ent('mousehole', Object.assign({ id, x, y, z, yaw, w: 0.7, h: 0.8 }, o)); };
LevelBuilder.prototype.mousepipe = function (id, x, y, z, exit, o = {}) { return this.ent('mousepipe', Object.assign({ id, x, y, z, exit, r: 0.45 }, o)); };
LevelBuilder.prototype.puddle = function (id, x, y, z, r = 1.3, o = {}) { return this.ent('puddle', Object.assign({ id, x, y, z, r }, o)); };
LevelBuilder.prototype.weightpad = function (id, x, y, z, r, target, o = {}) { return this.ent('weightpad', Object.assign({ id, x, y, z, r, target }, o)); };
LevelBuilder.prototype.seedpad = function (id, x, y, z, h, o = {}) { return this.ent('seedpad', Object.assign({ id, x, y, z, h, grow: o.grow || 'flower' }, o)); };
