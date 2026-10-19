// ───────────────────────────────────────────────────────────────────────────
// 06j_hub.js — Crash Site hub entities, rescued-friends persistence helpers, the title-screen
// parade and the hidden puzzle-piece wall.
//
// ═══ CONTRACTS FOR OTHER PARTS ═════════════════════════════════════════════
//
// Store keys (all written by 08_game.js, read here):
//   'rescued'   { [worldId]: { ids: [friendId...], n, colors: { [friendId]: 0xrrggbb } } }  updated in game.rescue()
//   'pieces'    { [worldId]: [pieceId...] }                                                 updated in game.piece()
//   'coinsTotal' number                                                                     updated in game.collectCoin()
//   'done'      { [worldId]: true }                                                         (existing)
//
// Hub API (08_game.js):
//   game.loadHub()               mounts stage 0 (HUB_WORLD) without an intro; hubfriends respawn from the Store
//   game.rescuedTotal()          number of distinct rescued friends across all worlds
//   game.rescuedIn(worldId)      number for one world
//   game.mountTitleScene()       mounts world 1 as the title backdrop and adds the 'parade' entity
//   getLevel(0) / mountLevel(0) / loadStage(0)  work; Store 'lastStage' is never set to 0
//
// Hub level entities (04l_hub.js lists them; all live in this file):
//   'hubmgr'    one per hub: respawns 'hubfriend' entities from the Store on every reset(), animates
//               the floating lanterns, swing seats and seesaw; exposes hubmgr.friends (live list)
//   'hubfriend' a rescued friend living in the hub: {id, world, color, role, slot}; roles: wander | fire |
//               tramp | slide | seesaw | swing. Spin it for a happy hop. Never affects gameplay.
//   'gallery'   the gallery wall: one frame per WORLDS entry (puzzleSvg progress picture, rescued slot
//               bubbles, a star when the world is done). gallery.summary() returns the numbers (headless ok)
//   'fountain'  a shower that re-arms every `every` seconds (default 20)
//   'hubprop'   a prop with a round collider: {prop: 'rocket' | 'campfire', r, h}
//   'parade'    title-screen conga line of rescued friends (added by game.mountTitleScene(); removed by
//               mountLevel() for real play)
//
// ═══ PUZZLE-PIECE WALL (for the engineer placing them in worlds 1–5) ═══════
//   L.pieceWall({ id, x, y, z, w, h, th, yaw, color, tex, floor, pieceColor })
//     creates the hidden 'piece' (id + '_piece', counted in piecesTotal) and the 'piecewall' entity.
//     x, y, z  = centre of the wall's base (y is the floor it stands on)
//     w, h, th = width, height, thickness (defaults 2.4, 2.0, 0.4); yaw = rotation about Y
//     floor: true  → a flat trapdoor tile w × h (depth) lying on the floor; opens on stomp (or spin)
//     color / tex  = wall colour and Tex kind ('bricks' | 'rock' | 'wood' | 'metal' | 'tiles' …)
//   Behaviour: a faint glowing jigsaw outline marks the wall. Leo's spin (within spinRadius of the face)
//   or a stomp on top (landing with vel.y < -4) cracks it; 0.35 s later it shatters into confetti and
//   debris, the collider turns off (floor tiles stay walkable; their lid swings open and Leo gets a
//   small bounce) and the piece pops out to float in front of the wall, where the normal 'piece' pickup
//   collects it (game.piece → Store 'pieces').
//   Route step: L.step('piecewall', { id, x, y, z })  where x, z is where the robot stands to spin
//   (optional: defaults to 1 m in front of the face nearest to Leo). The robot step (test/robot_steps/hub.js)
//   spins/stomps until the wall opens, then collects the piece with the shared 'piece' logic.
//   Raw entity data (if you bypass the helper): {type:'piecewall', id, x, y, z, w, h, th, yaw, color, floor,
//   piece: '<piece entity id>'} — the piece entity must come BEFORE the wall in the entity list.
// ───────────────────────────────────────────────────────────────────────────
const HUB = { friendCap: 48, paradeCap: 24, waveRange: 2.0, beepGap: 0.45 };

// ─── Store readers shared by the hub, the gallery and the parade ─────────
function hubRescuedList() {
  const st = Store.get('rescued', {}) || {}; const out = []; const order = WORLDS.map(w => w.id); const keys = Object.keys(st).sort((a, b) => (order.indexOf(a) === -1 ? 99 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 99 : order.indexOf(b)));
  for (const w of keys) { const e = st[w]; if (!e || !Array.isArray(e.ids)) continue; const seen = new window.Set(); for (const id of e.ids) { if (seen.has(id)) continue; seen.add(id); out.push({ id: String(id), world: w, color: hubFriendColor(e, id) }); } }
  return out;
}
function hubFriendColor(entry, id) { const c = entry && entry.colors && entry.colors[id]; if (typeof c === 'number' && c >= 0) return c; return COLORS.friend[M.hash(String(id)) % COLORS.friend.length]; }
// deterministic sample of n items (Fisher–Yates with a forked rng)
function hubSample(list, n, label) { if (list.length <= n) return list.slice(); const r = rng.fork(label + list.length); const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a.slice(0, n); }

// ─── props with a round collider (rocket, campfire) ──────────────────────
class EHubProp extends Entity {
  constructor(game, d) { super(game, d); this.kind = d.prop || 'rocket'; this.addCollider(Col.cyl(this.pos.x, this.pos.y, this.pos.z, d.r || 1.5, d.h || 2, { walkable: false, noLedge: true })); this.emberT = 0; }
  build() {
    if (this.kind === 'campfire') { const m = buildHubCampfire(); this.obj = m.group; this.parts = m.parts; } else { this.obj = buildHubRocket(); }
    this.obj.position.copy(this.pos); this.obj.rotation.y = this.d.yaw || 0; return this.obj;
  }
  render(alpha, dt) {
    if (!this.parts) return; const t = this.game.renderTime; const f = this.parts.flames;
    for (let i = 0; i < f.length; i++) { const k = 1 + Math.sin(t * (9 + i * 2.3) + i) * 0.18; f[i].scale.set(1 + (1 - k) * 0.4, k, 1 + (1 - k) * 0.4); f[i].rotation.z = Math.sin(t * 7 + i * 2) * 0.12; f[i].position.y = 0.6 + i * 0.1 + Math.sin(t * 11 + i) * 0.04; }
    this.parts.light.material.emissiveIntensity = 1.0 + Math.sin(t * 13) * 0.3;
    // embers drift up from the fire (only while the camera is reasonably close)
    this.emberT += dt || 0.016; if (this.emberT > 0.12 && this.dist2d(this.game.cam.pos) < 40) { this.emberT = 0; this.game.fx.spawnRound(_tmpA.set(this.pos.x, this.pos.y + 0.8, this.pos.z), 1, { color: 0xffa040, upMin: 1.2, upMax: 2.6, out: 0.4, g: 0.6, drag: 0.6, lifeMin: 0.9, lifeMax: 1.6, sizeMin: 0.25, sizeMax: 0.5, twinkle: true }); }
  }
}
registerEntity('hubprop', EHubProp);

// ─── the coin fountain: a shower that re-arms every `every` seconds ────────
class EHubFountain extends EShower {
  constructor(game, d) { super(game, d); this.every = d.every || 20; this.sinceT = 0; }
  reset() { super.reset(); this.sinceT = 0; }
  update(dt) { super.update(dt); if (this.done) { this.sinceT += dt; if (this.sinceT >= this.every && this.left <= 0) { this.done = false; this.sinceT = 0; } } }
  render() { if (Math.floor(this.game.renderTime * 60) % 3) return; this.game.fx.spawnRound(_tmpA.set(this.pos.x, this.pos.y + 1.5, this.pos.z), 1, { color: 0xbfe8ff, upMin: 3, upMax: 4.5, out: 0.5, g: -9, drag: 0.3, lifeMin: 0.5, lifeMax: 0.8, sizeMin: 0.4, sizeMax: 0.7 }); }
}
registerEntity('fountain', EHubFountain);

// ─── a rescued friend living in the hub ───────────────────────────────────
class EHubFriend extends Entity {
  constructor(game, d) {
    super(game, d); this.used = true; this.color = d.color || COLORS.friend[0]; this.world = d.world || ''; this.role = d.role || 'wander'; this.slot = d.slot || 0;
    this.r = rng.fork('hubfriend' + d.id); this.facing = this.r.range(0, M.TAU); this.state = 'idle'; this.timer = this.r.range(0.5, 2.5); this.target = null; this.waveT = 0; this.beepT = this.r.range(1, 4); this.happy = 0; this.vy = 0; this.lift = 0; this.u = 0; this.phase = this.r.range(0, M.TAU); this.bob = 0; this.walking = false;
  }
  // (re)assign this entity to a rescued friend (the hub manager pools entities between visits)
  configure(f, role, slot, home) {
    this.used = true; this.alive = true; this.friendId = f.id; this.world = f.world; this.role = role; this.slot = slot; this.d.world = f.world; this.d.role = role; this.d.slot = slot;
    this.home.set(home[0], home[1] || 0, home[2]); this.pos.copy(this.home); this.prevPos.copy(this.pos); this.state = 'idle'; this.timer = this.r.range(0.3, 2); this.target = null; this.vy = 0; this.lift = 0; this.u = this.r.range(0, 1); this.sitT = this.r.range(0, 6);
    if (this.color !== f.color) { this.color = f.color; this.d.color = f.color; this.recolor(); }
    if (this.obj) this.obj.visible = true;
  }
  retire() { this.used = false; this.alive = false; if (this.obj) this.obj.visible = false; }
  reset() { super.reset(); this.alive = this.used; if (this.obj) this.obj.visible = this.used; this.vy = 0; this.lift = 0; this.waveT = 0; this.happy = 0; }
  recolor() { if (!this.obj) return; const c = new THREE.Color(this.color); for (const m of this.bodyMeshes || []) { m.material.color.copy(c); } }
  hop() { if (this.lift > 0 || this.vy > 0) return; this.vy = 6.5; this.happy = 1.4; const g = this.game; g.sfx('boing', { pos: this.pos, vol: 0.45, pitch: 1.5 }); g.fx.sparkle(this.pos.clone().setY(this.pos.y + 0.8), 12, this.color); g.input.rumble(0.15, 0.3, 60); }
  update(dt) {
    super.update(dt); if (!this.used) return; const P = this.P, H = HUB_LAYOUT; this.prevPos.copy(this.pos);
    // happy hop after a spin (vertical only, lands back where it was)
    if (this.vy !== 0 || this.lift > 0) { this.lift += this.vy * dt; this.vy -= 20 * dt; if (this.lift <= 0) { this.lift = 0; this.vy = 0; this.game.fx.dust(this.pos, 3); } }
    if (this.happy > 0) this.happy -= dt; if (this.waveT > 0) this.waveT -= dt;
    const dP = this.dist2d(); const leoNear = dP < HUB.waveRange && Math.abs(P.pos.y - this.pos.y) < 1.8 && P.state !== 'cutscene';
    this.walking = false;
    if (this.role === 'wander' || this.role === 'fire') {
      if (leoNear) { this.facing = M.angleDamp(this.facing, Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z), 8, dt); this.waveT = 0.6; this.state = 'idle'; this.timer = Math.max(this.timer, 0.8); this.beepT -= dt; if (this.beepT <= 0) { this.beepT = this.r.range(2.2, 4); const mgr = this.L.byId('hubmgr'); if (!mgr || mgr.beepOk()) sound.play('help', { pos: this.pos, vol: 0.28, pitch: 1.15 + this.r.range(-0.1, 0.1) }); } }
      else if (this.role === 'wander') this.wander(dt);
      else { this.facing = M.angleDamp(this.facing, Math.atan2(H.fire.x - this.pos.x, H.fire.z - this.pos.z), 4, dt); this.sitT -= dt; if (this.sitT <= 0) { this.sitT = this.r.range(5, 11); this.waveT = 1.0; } }
    } else if (this.role === 'tramp') {
      const T = H.tramp; const a = this.phase + this.slot * Math.PI; this.pos.set(T.x + Math.cos(a) * 0.55, T.y || 0, T.z + Math.sin(a) * 0.55); const b = Math.abs(Math.sin(this.t * 2.6 + this.phase)); this.pos.y = T.top + b * b * 1.7; this.facing = M.angleDamp(this.facing, Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z), 2, dt);
    } else if (this.role === 'slide') {
      const sl = this.L.byId('slide1'); if (sl && sl.curve) {
        const len = sl.len || 10; this.u += dt * (this.state === 'ride' ? sl.speed / len : 0);
        if (this.state !== 'ride') { this.timer -= dt; if (this.timer <= 0) { this.state = 'ride'; this.u = 0; } const p = sl.curve.getPointAt(0); this.pos.set(p.x, p.y + 0.05, p.z); this.facing = Math.atan2(sl.curve.getTangentAt(0).x, sl.curve.getTangentAt(0).z); }
        else { if (this.u >= 1) { this.state = 'idle'; this.timer = this.r.range(2.5, 5) + this.slot * 1.3; const e = sl.curve.getPointAt(1); this.game.fx.sparkle(e, 8, this.color); this.u = 0; } else { const p = sl.curve.getPointAt(this.u), tg = sl.curve.getTangentAt(this.u); this.pos.set(p.x, p.y + 0.05, p.z); this.facing = Math.atan2(tg.x, tg.z); } }
      }
    } else if (this.role === 'seesaw' || this.role === 'swing') {
      const mgr = this.L.byId('hubmgr'); const s = this.slot % 2 ? 1 : -1;
      if (this.role === 'seesaw') { const S = H.seesaw; const ang = mgr ? mgr.seesawAngle : 0; const dx = Math.cos(S.yaw) * s * (S.len / 2 - 0.5), dz = -Math.sin(S.yaw) * s * (S.len / 2 - 0.5); this.pos.set(S.x + dx, 0.75 + 0.1 + Math.sin(ang) * s * (S.len / 2 - 0.5), S.z + dz); this.facing = S.yaw + (s > 0 ? Math.PI : 0) + Math.PI / 2; }
      else { const S = H.swing; const ang = mgr ? mgr.swingAngle * (this.slot % 2 ? 1 : -1) : 0; const drop = S.h - 0.8; const lx = s * S.w / 4; const fx = Math.sin(ang) * drop, fy = S.h - Math.cos(ang) * drop; this.pos.set(S.x + Math.cos(S.yaw) * lx + Math.sin(S.yaw) * fx, fy + 0.05, S.z - Math.sin(S.yaw) * lx + Math.cos(S.yaw) * fx); this.facing = S.yaw; }
    }
    if (this.spinHit(0.6) && Math.abs(P.pos.y - this.pos.y) < 1.6) { P.spinHits.add(this); this.hop(); }
    if (leoNear && this.role !== 'wander' && this.role !== 'fire') this.waveT = 0.4;
  }
  wander(dt) {
    const H = HUB_LAYOUT;
    if (this.state === 'idle') { this.timer -= dt; if (this.timer <= 0) { const t = this.pickTarget(); if (t) { this.target = t; this.state = 'walk'; } else this.timer = 1; } return; }
    const tx = this.target[0], tz = this.target[1]; const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.25) { this.state = 'idle'; this.timer = this.r.range(1.2, 4); this.facing += this.r.range(-0.6, 0.6); return; }
    const sp = 1.6; const want = Math.atan2(dx, dz); this.facing = M.angleDamp(this.facing, want, 6, dt); const step = Math.min(d, sp * dt);
    this.pos.x += Math.sin(this.facing) * step; this.pos.z += Math.cos(this.facing) * step; this.walking = true; this.bob += dt * 11;
    if (M.dist2d(this.pos.x, this.pos.z, 0, 0) > H.island.r - 1.5) { this.state = 'idle'; this.timer = 0.5; }
  }
  // a waypoint whose straight path avoids the play things
  pickTarget() {
    const H = HUB_LAYOUT; const px = this.pos.x, pz = this.pos.z;
    for (let k = 0; k < 8; k++) {
      const w = this.r.pick(H.waypoints); const tx = w[0] + this.r.range(-1, 1), tz = w[1] + this.r.range(-1, 1); if (M.dist2d(px, pz, tx, tz) < 1.5) continue;
      let ok = true; for (const o of H.obstacles) { if (segDist(px, pz, tx, tz, o[0], o[1]) < o[2]) { ok = false; break; } } if (ok) return [tx, tz];
    }
    return null;
  }
  build() { const m = buildFriend(this.color); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.visible = this.used; const c = new THREE.Color(this.color); this.bodyMeshes = []; this.obj.traverse(o => { if (o.isMesh && o.material && o.material.color && o.material.color.getHex() === c.getHex()) { o.material = o.material.clone(); this.bodyMeshes.push(o); } }); return this.obj; }
  render(alpha) {
    if (!this.obj || !this.used) return; const t = this.t, p = this.parts; this.obj.position.lerpVectors(this.prevPos, this.pos, alpha);
    this.obj.position.y += this.lift + (this.walking ? Math.abs(Math.sin(this.bob)) * 0.1 : Math.sin(t * 2 + this.phase) * 0.02);
    this.obj.rotation.y = this.facing + (this.happy > 0 ? this.happy * 9 : 0); const sq = this.happy > 0 ? 1 + Math.sin(this.happy * 12) * 0.12 : 1; this.obj.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    if (p) {
      const wave = this.waveT > 0 || this.role === 'tramp'; p.armR.rotation.x = wave ? -2.4 + Math.sin(t * 9) * 0.4 : (this.walking ? Math.sin(this.bob) * 0.5 : Math.sin(t * 2) * 0.08); p.armR.rotation.z = wave ? -0.4 : 0;
      p.armL.rotation.x = this.walking ? -Math.sin(this.bob) * 0.5 : (this.role === 'swing' || this.role === 'seesaw' ? -1.4 : Math.sin(t * 2.3) * 0.08); p.antenna.rotation.z = Math.sin(t * 5 + this.phase) * 0.2;
      if (this.role === 'fire') { p.armL.rotation.x = -1.1; p.armL.rotation.z = 0.2; }
      p.eyes.material.emissiveIntensity = 1.4 + Math.sin(t * 6 + this.phase) * 0.5;
    }
  }
}
registerEntity('hubfriend', EHubFriend);
// distance from point (ox,oz) to the segment a→b (2D)
function segDist(ax, az, bx, bz, ox, oz) { const dx = bx - ax, dz = bz - az; const l2 = dx * dx + dz * dz || 1e-6; const t = M.clamp01(((ox - ax) * dx + (oz - az) * dz) / l2); return Math.hypot(ax + dx * t - ox, az + dz * t - oz); }

// ─── the hub manager: respawns the friends from the Store, animates lanterns / swings / seesaw ──
class EHubManager extends Entity {
  constructor(game, d) { super(game, d); this.alwaysUpdate = true; this.friends = []; this.seesawAngle = 0; this.swingAngle = 0; this.lastBeep = -9; this.lanterns = []; }
  beepOk() { const t = this.game.time; if (t - this.lastBeep < HUB.beepGap) return false; this.lastBeep = t; return true; }
  reset() { super.reset(); this.syncFriends(); }
  // one 'hubfriend' per rescued friend (capped, deterministic sample); entities are pooled between visits
  syncFriends() {
    const L = this.L; const H = HUB_LAYOUT; const list = hubSample(hubRescuedList(), HUB.friendCap, 'hubpick');
    const pool = L.entities.filter(e => e instanceof EHubFriend); const used = { fire: 0, tramp: 0, slide: 0, seesaw: 0, swing: 0 }; const caps = { fire: H.fireSeats, tramp: 2, slide: 2, seesaw: 2, swing: 2 };
    const plan = ['wander', 'fire', 'wander', 'tramp', 'fire', 'slide', 'wander', 'seesaw', 'swing', 'fire', 'tramp', 'wander', 'seesaw', 'swing', 'fire', 'slide'];
    const rr = rng.fork('hubhomes' + list.length); this.friends = [];
    for (let i = 0; i < list.length; i++) {
      let role = plan[i % plan.length]; if (role !== 'wander' && used[role] >= caps[role]) role = 'wander'; const slot = role === 'wander' ? i : used[role]++;
      let home; if (role === 'fire') { const a = (slot / H.fireSeats) * M.TAU + Math.PI / 4; home = [H.fire.x + Math.cos(a) * 1.9, 0, H.fire.z + Math.sin(a) * 1.9]; } else { const w = rr.pick(H.waypoints); home = [w[0] + rr.range(-0.8, 0.8), 0, w[1] + rr.range(-0.8, 0.8)]; }
      const e = pool[i] || L.addEntity('hubfriend', { id: 'hf' + i, x: home[0], y: 0, z: home[2], color: list[i].color, world: list[i].world, role, slot });
      e.configure(list[i], role, slot, home); this.friends.push(e);
    }
    for (let i = list.length; i < pool.length; i++) pool[i].retire();
  }
  update(dt) { super.update(dt); this.seesawAngle = Math.sin(this.t * 1.3) * 0.22; this.swingAngle = Math.sin(this.t * 1.7) * 0.55; }
  build() {
    const H = HUB_LAYOUT; const g = new THREE.Group(); const r = rng.fork('hublanterns');
    this.swingSeats = buildHubSwingSeats(H.swing.w, H.swing.h); this.swingSeats.group.position.set(H.swing.x, 0, H.swing.z); this.swingSeats.group.rotation.y = H.swing.yaw; g.add(this.swingSeats.group);
    this.plank = buildHubSeesawPlank(H.seesaw.len); const sb = new THREE.Group(); sb.position.set(H.seesaw.x, 0, H.seesaw.z); sb.rotation.y = H.seesaw.yaw; sb.add(this.plank); g.add(sb);
    for (let i = 0; i < 12; i++) { const a = r.range(0, M.TAU), d = r.range(4, 15); const l = buildHubLantern([0xffb060, 0xff8a9a, 0x9fd3ff, 0xc7ff9a][i % 4]); const y = r.range(3.2, 6.5); l.position.set(Math.cos(a) * d, y, Math.sin(a) * d); g.add(l); this.lanterns.push({ obj: l, y, ph: r.range(0, M.TAU), sp: r.range(0.5, 0.9) }); }
    this.obj = g; return g;
  }
  render(alpha) {
    if (!this.obj) return; const t = this.game.renderTime;
    if (this.plank) this.plank.rotation.z = this.seesawAngle;
    if (this.swingSeats) this.swingSeats.seats.forEach((s, i) => { s.pivot.rotation.x = this.swingAngle * (i ? 1 : -1); });
    for (const l of this.lanterns) { l.obj.position.y = l.y + Math.sin(t * l.sp + l.ph) * 0.25; l.obj.rotation.y = Math.sin(t * 0.4 + l.ph) * 0.3; }
  }
}
registerEntity('hubmgr', EHubManager);

// ─── the gallery wall: one framed picture per world with progress bubbles ──
class EHubGallery extends Entity {
  constructor(game, d) { super(game, d); this.R = d.r || 13; this.from = d.from; this.to = d.to; this.frames = []; this.keys = []; }
  reset() { super.reset(); this.refresh(); }
  // progress numbers per world (what the frames show), readable in HEADLESS
  summary() {
    const rescued = Store.get('rescued', {}) || {}, pieces = Store.get('pieces', {}) || {}, done = Store.get('done', {}) || {};
    return WORLDS.map(w => { const e = rescued[w.id]; const ids = e && Array.isArray(e.ids) ? e.ids : []; const pc = Array.isArray(pieces[w.id]) ? pieces[w.id] : []; return { id: w.id, rescued: Math.min(ids.length, w.friends), total: w.friends, colors: ids.map(id => hubFriendColor(e, id)), pieces: Math.min(pc.length, w.pieces || 0), piecesTotal: w.pieces || 0, done: !!done[w.id] }; });
  }
  frameAngle(i) { const n = WORLDS.length; return this.from + (this.to - this.from) * (n === 1 ? 0.5 : i / (n - 1)); }
  build() {
    const g = new THREE.Group(); const plaques = [0x9fb8e8, 0xffc3a0, 0xb8e8a8, 0xf0b8e0, 0xffe6a0];
    WORLDS.forEach((w, i) => { const a = this.frameAngle(i); const f = buildHubFrame({ slots: w.friends, plaque: plaques[i % plaques.length] }); f.group.position.set(Math.sin(a) * this.R, 0, Math.cos(a) * this.R); f.group.rotation.y = a + Math.PI; g.add(f.group); this.frames.push(f); });
    this.obj = g; this.keys = []; this.refresh(); return g;
  }
  refresh() {
    if (!this.frames.length) return; const sum = this.summary(); const grey = new THREE.Color(0x5a5a74);
    sum.forEach((s, i) => {
      const f = this.frames[i]; if (!f) return;
      f.bubbles.forEach((b, k) => { const on = k < s.rescued; b.material.color.set(on ? s.colors[k] : grey); b.material.emissive.set(on ? s.colors[k] : 0x000000); b.material.emissiveIntensity = on ? 0.6 : 0; b.scale.setScalar(on ? 1.15 : 0.85); });
      f.star.visible = s.done;
      const key = s.piecesTotal > 0 ? `${s.pieces}/${s.piecesTotal}` : 'full';
      if (this.keys[i] !== key) { this.keys[i] = key; const svg = s.piecesTotal > 0 ? puzzleSvg(s.id, s.pieces, s.piecesTotal) : (WORLD_ICONS[s.id] || ''); if (svg) hubPaintSvg(f, svg, 256, '#fff3e0'); }
    });
  }
  render(alpha) { if (!this.frames.length) return; const t = this.game.renderTime; for (let i = 0; i < this.frames.length; i++) { const s = this.frames[i].star; if (s.visible) { s.rotation.y = t * 1.5 + i; s.position.y = 3.5 + Math.sin(t * 2 + i) * 0.06; } } }
}
registerEntity('gallery', EHubGallery);

// ─── title-screen parade: rescued friends conga around Leo's start island ──
class EParade extends Entity {
  constructor(game, d) { super(game, d); this.members = []; this.beepT = 2.5; this.alwaysUpdate = false; this.center = V3(); this.peek = false; this.key = null; this.list = []; this.readStore(); }
  readStore() { this.list = hubSample(hubRescuedList(), HUB.paradeCap, 'parade'); const key = this.list.map(f => f.world + ':' + f.id).join(','); const changed = key !== this.key; this.key = key; return changed; }
  // the title scene is mounted again on every return to the title: pick up newly rescued friends
  reset() { super.reset(); if (this.readStore() && this.obj) this.populate(); }
  build() { this.obj = new THREE.Group(); this.populate(); return this.obj; }
  populate() {
    const g = this.obj; while (g.children.length) g.remove(g.children[0]); this.members = [];
    const L = this.L; const st = L.start; this.center.set(st.x, st.y, st.z); const r = rng.fork('paradebuild'); this.peek = false;
    if (this.list.length === 0) { // nothing rescued yet: two friends peek from behind the pod
      this.peek = true; const pod = L.data.pod || st; const back = pod.facing + Math.PI; // behind = away from Leo
      [COLORS.friend[0], COLORS.friend[1]].forEach((c, i) => { const m = buildFriend(c); const side = i ? 1 : -1; m.group.position.set(pod.x + Math.sin(back) * 0.9 + Math.cos(back) * side * 1.1, pod.y, pod.z + Math.cos(back) * 0.9 - Math.sin(back) * side * 1.1); m.group.rotation.y = pod.facing; g.add(m.group); this.members.push({ obj: m.group, parts: m.parts, ph: i * 1.7, base: m.group.position.y, peek: true }); });
    } else {
      const n = this.list.length; const R = 2.9;
      this.list.forEach((f, i) => { const m = buildFriend(f.color); const balloon = n > 4 && i % 5 === 2; if (balloon) m.group.add(buildHubBalloon(COLORS.friend[(i * 7) % COLORS.friend.length])); g.add(m.group); this.members.push({ obj: m.group, parts: m.parts, a: (i / n) * M.TAU, R: R + (balloon ? 0.7 : 0) + r.range(-0.15, 0.15), ph: r.range(0, M.TAU), balloon, sp: 0.42 }); });
    }
  }
  update(dt) {
    super.update(dt); if (!this.members.length) return;
    if (!this.peek) for (const m of this.members) m.a += m.sp * dt;
    this.beepT -= dt; if (this.beepT <= 0) { this.beepT = 2.5 + rng.range(0, 2); const m = this.members[rng.int(this.members.length)]; if (m && m.obj) sound.play('help', { pos: m.obj.position, vol: 0.12, pitch: 1.1 + rng.range(-0.1, 0.15) }); }
  }
  render(alpha) {
    if (!this.obj) return; const t = this.game.renderTime; const c = this.center;
    for (const m of this.members) {
      const p = m.parts;
      if (m.peek) { const k = Math.max(0, Math.sin(t * 1.1 + m.ph)); m.obj.position.y = m.base - 0.75 + k * 0.85; if (p) { p.armR.rotation.x = -2.4 + Math.sin(t * 8) * 0.35 * k; p.armR.rotation.z = -0.4; p.antenna.rotation.z = Math.sin(t * 6) * 0.25; } continue; }
      const a = m.a; const x = c.x + Math.sin(a) * m.R, z = c.z + Math.cos(a) * m.R; const bobk = m.balloon ? 1.6 + Math.sin(t * 1.3 + m.ph) * 0.25 : Math.abs(Math.sin(t * 6 + m.ph)) * 0.12;
      m.obj.position.set(x, c.y + bobk, z); m.obj.rotation.y = Math.atan2(Math.cos(a), -Math.sin(a)) + (m.balloon ? Math.sin(t + m.ph) * 0.3 : 0); m.obj.rotation.z = m.balloon ? Math.sin(t * 1.7 + m.ph) * 0.12 : 0;
      if (p) { const wave = Math.sin(t * 0.7 + m.ph) > 0.3; p.armR.rotation.x = wave ? -2.4 + Math.sin(t * 9) * 0.4 : Math.sin(t * 6 + m.ph) * 0.5; p.armR.rotation.z = wave ? -0.4 : 0; p.armL.rotation.x = m.balloon ? -2.6 : -Math.sin(t * 6 + m.ph) * 0.5; p.antenna.rotation.z = Math.sin(t * 7 + m.ph) * 0.25; }
    }
  }
}
registerEntity('parade', EParade);

// ─── hidden puzzle-piece wall ─────────────────────────────────────────────
class EPieceWall extends Entity {
  constructor(game, d) {
    super(game, d); this.w = d.w || 2.4; this.h = d.h || 2.0; this.th = d.th || 0.4; this.yaw = d.yaw || 0; this.floor = !!d.floor; this.pieceId = d.piece || (d.id + '_piece'); this.state = 'intact'; this.crackT = 0; this.popT = 0; this.popFrom = V3(); this.popTo = V3();
    this.col = this.addCollider(this.floor ? Col.box(this.pos.x, this.pos.y + 0.14, this.pos.z, this.w / 2, 0.14, this.h / 2, { yaw: this.yaw, noLedge: true }) : Col.box(this.pos.x, this.pos.y + this.h / 2, this.pos.z, this.w / 2, this.h / 2, this.th / 2, { yaw: this.yaw, noLedge: true }));
  }
  get piece() { return this.L.byId(this.pieceId); }
  get open() { return this.state === 'open'; }
  reset() {
    super.reset(); this.state = 'intact'; this.crackT = 0; this.popT = 0; this.col.enabled = true;
    const p = this.piece; if (p) { p.alive = false; p.taken = false; p.pos.set(this.pos.x, this.pos.y + (this.floor ? 0.1 : this.h / 2), this.pos.z); p.prevPos.copy(p.pos); if (p.obj) p.obj.visible = false; }
    if (this.parts) { if (this.parts.body) this.parts.body.visible = true; this.parts.outline.visible = true; if (this.parts.outlineBack) this.parts.outlineBack.visible = true; if (this.parts.lid) this.parts.lid.rotation.x = 0; }
  }
  // Leo's spin reaches the face when he is within the spin radius of the slab (measured in wall space)
  hitBySpin() {
    const P = this.P; const reach = CONFIG.player.spinRadius * P.scale + 0.45; const [lx, lz] = Col.local(this.col, P.pos.x, P.pos.z);
    if (this.floor) return Math.abs(lx) < this.w / 2 + reach * 0.7 && Math.abs(lz) < this.h / 2 + reach * 0.7 && P.pos.y > this.pos.y - 1 && P.pos.y < this.pos.y + 1.6;
    return Math.abs(lx) < this.w / 2 + reach * 0.5 && Math.abs(lz) < this.th / 2 + reach && P.pos.y > this.pos.y - 1.2 && P.pos.y < this.pos.y + this.h + 0.4;
  }
  onLand(P) { if (this.state === 'intact' && P.vel.y < -4) { this.crack(); this.stomped = true; } }
  update(dt) {
    super.update(dt); const P = this.P;
    if (this.state === 'intact') { if (P.spinning && !P.spinHits.has(this) && this.hitBySpin()) { P.spinHits.add(this); this.crack(); } return; }
    if (this.state === 'cracked') { this.crackT -= dt; if (this.crackT <= 0) this.shatter(); return; }
    if (this.popT < 0.7) { this.popT += dt; const p = this.piece; if (p) { const k = M.easeOutBack(M.clamp01(this.popT / 0.7)); p.pos.lerpVectors(this.popFrom, this.popTo, k); p.prevPos.copy(p.pos); } }
  }
  crack() {
    this.state = 'cracked'; this.crackT = 0.35; const g = this.game; const c = this.centre();
    g.sfx('bump', { pos: c, vol: 0.8, pitch: 0.7 }); g.fx.debris(c, 6, this.d.color || 0xd8c8b0); g.cam.shake(0.08); g.input.rumble(0.3, 0.4, 90);
  }
  centre(out = _tmpB) { return out.set(this.pos.x, this.pos.y + (this.floor ? 0.2 : this.h / 2), this.pos.z); }
  shatter() {
    this.state = 'open'; const g = this.game, P = this.P; const c = this.centre().clone();
    g.sfx('crate', { pos: c, vol: 1 }); g.after(0.15, () => g.sfx('piece', { pos: c, vol: 0.6, pitch: 1.2 })); g.fx.confetti(c, 30); g.fx.debris(c, 18, this.d.color || 0xd8c8b0); g.fx.puff(c, 8, 0xffffff); g.hitStop(25); g.input.rumble(0.5, 0.7, 180); g.cam.shake(0.12);
    if (!this.floor) this.col.enabled = false; else if (P.groundCol === this.col || this.stomped) P.bounce(6.5);
    if (this.parts) { if (this.parts.body) this.parts.body.visible = false; this.parts.outline.visible = !!this.floor; if (this.parts.outlineBack) this.parts.outlineBack.visible = false; }
    // the piece pops out toward Leo and floats there
    const p = this.piece; if (p) {
      p.alive = true; p.taken = false; if (p.obj) p.obj.visible = true; this.popFrom.copy(c); this.popT = 0;
      if (this.floor) this.popTo.set(this.pos.x, this.pos.y + 1.5, this.pos.z);
      else { const [, lz] = Col.local(this.col, P.pos.x, P.pos.z); const side = lz >= 0 ? 1 : -1; const nx = Math.sin(this.yaw) * side, nz = Math.cos(this.yaw) * side; this.popTo.set(this.pos.x + nx * (this.th / 2 + 1.0), this.pos.y + Math.min(this.h * 0.5, 1.2) + 0.2, this.pos.z + nz * (this.th / 2 + 1.0)); }
      p.pos.copy(c); p.prevPos.copy(c);
    }
  }
  build() { const m = buildPieceWall(this.d); this.obj = m.group; this.parts = m.parts; this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; return this.obj; }
  render(alpha, dt) {
    if (!this.parts) return; const t = this.game.renderTime; const near = M.smoothstep(7, 2.5, this.dist2d());
    const glow = 0.7 + Math.sin(t * 3 + this.pos.x) * 0.35 + near * 1.6 + (this.state === 'cracked' ? 2.5 : 0);
    for (const o of [this.parts.outline, this.parts.outlineBack]) if (o) o.traverse(m => { if (m.isMesh && m.material) m.material.emissiveIntensity = glow; });
    if (this.state === 'cracked') { this.obj.position.set(this.pos.x + Math.sin(t * 60) * 0.03, this.pos.y, this.pos.z + Math.cos(t * 50) * 0.03); } else this.obj.position.copy(this.pos);
    if (this.parts.lid) this.parts.lid.rotation.x = M.damp(this.parts.lid.rotation.x, this.state === 'open' ? -1.9 : 0, 10, dt || 0.016);
  }
}
registerEntity('piecewall', EPieceWall);
// builder sugar: the hidden piece (counted) + the wall that hides it
LevelBuilder.prototype.pieceWall = function (d = {}) {
  const id = d.id || this.uid('pwall'); const piece = this.piece(d.x, d.y, d.z, { id: id + '_piece', color: d.pieceColor });
  return this.ent('piecewall', Object.assign({ id, piece: piece.id }, d, { id }));
};
