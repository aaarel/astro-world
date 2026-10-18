// ───────────────────────────────────────────────────────────────────────────
// 04g_story.js — the story-world builder (worlds 14–17). No registerWorld here.
//   storyLevel(world, kit, (S) => { ... })  →  level data (data.kit = kit.id)
// A kit = { id, theme, deckH, deckKind, deckLook, ladder, slide, lift, bouncer, bumper, fence,
//           arenaLook, backdrop(S) } — the looks are registerLook kinds from the 03x model files.
// S wraps a LevelBuilder (S.L) with the story helpers: deck, round, wall, ladder + climb (route),
// escalator + ride (route), cards + crossCards (route), potion, ammo, lift, slide, cart, bouncer,
// tinyDoor, floatZone, fence, arena, plus cable sugar (buried / cable / pull) that also records the
// intent in data.cablesPlanned for the level report.
// ───────────────────────────────────────────────────────────────────────────
function storyLevel(world, kit, fn) {
  installStoryHooks();
  const L = new LevelBuilder(world, { theme: kit.theme });
  const data = L.L; data.kit = kit.id; data.cablesPlanned = []; if (kit.platformLook) data.platformLook = kit.platformLook;
  const S = {
    L, kit, data, r: rng.fork(kit.id),
    // ── terrain ──
    deck(x, top, z, w, d, o = {}) { return L.deck(x, top, z, w, d, Object.assign({ h: kit.deckH || 1.4, kind: kit.deckKind || 'deck' }, o, { look: Object.assign({}, kit.deckLook || {}, o.look || {}) })); },
    round(x, top, z, r, o = {}) { return L.round(x, top, z, r, Object.assign({ h: kit.deckH || 1.4, kind: kit.roundKind || 'round' }, o, { look: Object.assign({}, kit.deckLook || {}, o.look || {}) })); },
    wall(x, y, z, w, h, d, o = {}) { const c = L.wall(x, y, z, w, h, d, Object.assign({ kind: kit.wallKind || 'wall' }, o, { look: Object.assign({}, kit.wallLook || {}, o.look || {}) })); c.camIgnore = !!o.camIgnore; return c; },
    // a solid block with any scenery kind on top of the collider (houses, cupboards, shelves)
    block(kind, x, top, z, w, d, h, o = {}) { return L.deck(x, top, z, w, d, Object.assign({ h, kind }, o)); },
    // ── climbing ──
    ladder(id, x, y, z, h, yaw = 0, o = {}) { const e = L.ent('ladder', Object.assign({ id, x, y, z, h, yaw, look: kit.ladder || 'default' }, o)); L.open(x, z, o.openR || 1.5); return e; },
    climb(id, dir, x, y, z, o = {}) { return L.step('ladder', Object.assign({ id, dir, x, y, z }, o)); },
    escalator(id, x, y, z, o = {}) { return L.ent('escalator', Object.assign({ id, x, y, z, w: 2.6, len: 8, rise: 4, yaw: 0, speed: CONFIG.story.escalator, dir: 'up', look: kit.escalator || 'default' }, o)); },
    ride(id, x, y, z, o = {}) { return L.step('escalator', Object.assign({ id, x, y, z }, o)); },
    // ── flip cards: n cards in a row from (x,z) along yaw (local +z), spaced by pitch ──
    cards(id, x, y, z, n = 3, o = {}) {
      const w = o.w || 2.4, d = o.d || 2.4, pitch = o.pitch || d + 0.5, yaw = o.yaw || 0; const ids = [];
      for (let i = 0; i < n; i++) { const cid = id + (i + 1); ids.push(cid); L.ent('card', { id: cid, x: x + Math.sin(yaw) * pitch * i, y, z: z + Math.cos(yaw) * pitch * i, w, d, yaw, look: kit.card || 'default', suit: o.suits ? o.suits[i % o.suits.length] : undefined }); }
      L.openBetween([x, y, z], [x + Math.sin(yaw) * pitch * (n - 1), y, z + Math.cos(yaw) * pitch * (n - 1)], Math.max(w, d) / 2 + 1); return ids;
    },
    crossCards(ids, x, y, z, o = {}) { return L.step('cards', Object.assign({ ids, x, y, z }, o)); },
    // ── pickups ──
    potion(id, x, y, z, kind = 'small', o = {}) { return L.ent('potion', Object.assign({ id, x, y, z, kind, look: kit.potion }, o)); },
    ammo(id, x, y, z, kind = 'star', o = {}) { return L.ent('ammo', Object.assign({ id, x, y, z, kind, n: 2 }, o)); },
    // ── rides ──
    lift(id, from, to, o = {}) {
      const e = L.ent('slift', Object.assign({ id, from, to, w: 3, d: 3, h: 0.5, speed: CONFIG.space.lift, pause: CONFIG.platforms.endPause, look: kit.lift || 'default' }, o));
      const w = (o.w || 3) / 2 + 0.6, d = (o.d || 3) / 2 + 0.6; L.openBox(Math.min(from[0], to[0]) - w, Math.min(from[2], to[2]) - d, Math.max(from[0], to[0]) + w, Math.max(from[2], to[2]) + d); return e;
    },
    mover(id, from, to, o = {}) { const e = L.ent('slift', Object.assign({ id, from, to, w: 3, d: 3, h: 0.5, speed: CONFIG.platforms.move, pause: CONFIG.platforms.endPause, look: o.look || kit.mover || kit.lift || 'default' }, o)); const w = (o.w || 3) / 2 + 0.6, d = (o.d || 3) / 2 + 0.6; L.openBox(Math.min(from[0], to[0]) - w, Math.min(from[2], to[2]) - d, Math.max(from[0], to[0]) + w, Math.max(from[2], to[2]) + d); return e; },
    slide(id, pts, o = {}) { const e = L.ent('slide', Object.assign({ id, pts, x: pts[0][0], y: pts[0][1], z: pts[0][2], look: kit.slide || 'default', w: 2.2 }, o)); L.open(pts[0][0], pts[0][2], 1.8); return e; },
    cart(id, pts, o = {}) { const e = L.ent('cart', Object.assign({ id, pts, x: pts[0][0], y: pts[0][1], z: pts[0][2], look: 'cart', w: 1.8 }, o)); L.open(pts[0][0], pts[0][2], 1.8); return e; },
    bouncer(id, x, y, z, o = {}) { return L.ent('sbouncer', Object.assign({ id, x, y, z, bouncer: kit.bouncer || 'trampoline', r: 1.3, top: 0.8, height: 4.2 }, o)); },
    // ── a doorway with a low lintel (0.9 m): only a tiny Leo fits through ──
    tinyDoor(x, y, z, yaw = 0, o = {}) {
      const w = o.w || 1.2, lintel = o.lintel || 0.9, h = o.h || 3.4, th = o.th || 0.4; const c = Math.cos(yaw), s = Math.sin(yaw); const side = (dx) => [x + c * dx, z - s * dx];
      for (const sgn of [-1, 1]) { const [px, pz] = side(sgn * (w / 2 + 0.3)); L.col(Col.box(px, y + h / 2, pz, 0.3, h / 2, th / 2, { yaw, noLedge: true, walkable: false })); }
      L.col(Col.box(x, y + lintel + (h - lintel) / 2, z, w / 2 + 0.3, (h - lintel) / 2, th / 2, { yaw, noLedge: true, walkable: false }));
      L.prop(kit.tinyDoor || 'sy_tinydoor', x, y, z, { yaw, w, lintel, h, th, color: o.color }); L.open(x, z, w + 1);
    },
    // ── floating zone: slow fall, never a fall ──
    floatZone(x1, z1, x2, z2, y1, y2, o = {}) {
      data.gravityZones = data.gravityZones || []; data.gravityZones.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), y1, y2, scale: o.scale || 0.08, maxFall: o.maxFall || 2.2, float: true });
      L.openBox(Math.min(x1, x2), Math.min(z1, z2), Math.max(x1, x2), Math.max(z1, z2));
      return L.ent('floatzone', { id: o.id, x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), y1, y2, color: o.color });
    },
    // ── a ring fence (solid, never a ledge) with an optional gap facing `entry` (world angle atan2(dx,dz)) ──
    fence(x, y, z, r, o = {}) {
      const n = Math.max(8, Math.round((M.TAU * r) / (o.seg || 1.7))); const kind = o.kind || kit.fence || 'fence';
      for (let i = 0; i < n; i++) { const a = (i / n) * M.TAU; if (o.entry !== undefined && Math.abs(M.wrapAngle(a - o.entry)) < (o.gapHalf || 0.22)) continue; const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; const len = (M.TAU * r) / n;
        L.col(Col.box(px, y + 0.5, pz, len / 2 + 0.05, 0.5, 0.15, { yaw: a, noLedge: true })); L.prop(kind, px, y, pz, Object.assign({ len, yaw: a }, o.look || {})); }
    },
    // ── boss arena: round floor, fence, bumpers / ammo flowers, the boss, the locked ride home ──
    arena(x, y, z, r, bossType, o = {}) {
      S.round(x, y, z, r, { h: o.h || 4, look: Object.assign({}, kit.arenaLook || {}, o.look || {}) });
      const entry = o.entry === undefined ? 0 : o.entry; S.fence(x, y, z, r - 0.5, { entry, gapHalf: o.gapHalf || 0.2, kind: o.fence });
      const ring = (count, rad, fn) => { for (let i = 0; i < count; i++) { const a = entry + Math.PI + ((i + 0.5) / count) * M.TAU; if (Math.abs(M.wrapAngle(a - entry)) < 0.45) continue; fn(x + Math.sin(a) * rad, z + Math.cos(a) * rad, a, i); } };
      if (o.bumpers) ring(o.bumpers, r - 1.5, (px, pz, a, i) => L.ent('bumper', { id: 'bumper' + (i + 1), x: px, y, z: pz, yaw: a + Math.PI, w: 2.6, look: kit.bumper || 'default', color: o.bumperColor }));
      if (o.ammo) ring(o.ammo.n || 4, r - 3.2, (px, pz, a, i) => L.ent('ammo', { id: 'ammo' + (i + 1), x: px, y, z: pz, kind: o.ammo.kind || 'star', n: 2 }));
      const boss = L.ent('boss_' + bossType, Object.assign({ id: o.id || 'boss', x, y, z, cx: x, cz: z, arenaR: r, facing: entry }, o.boss || {}));
      const gx = o.goal ? o.goal[0] : x - Math.sin(entry) * (r - 4), gz = o.goal ? o.goal[2] : z - Math.cos(entry) * (r - 4);
      const goal = L.goal(gx, y, gz, Object.assign({ locked: true, vz: -3.4 }, o.goalOpts || {}));
      L.cam({ x, z, r: r + 3, dist: o.camDist || 13, pitch: o.camPitch || 38, fade: 3 });
      return { boss, goal, x, y, z, r };
    },
    // ── cables (06h) with a record of the intent ──
    buried(id, x, y, z, yaw = 0, o = {}) { data.cablesPlanned.push({ kind: 'buried', id, x, y, z }); return L.buried(id, x, y, z, yaw, o); },
    cable(id, x, y, z, yaw = 0, reward = 'coins', o = {}) { data.cablesPlanned.push({ kind: 'cable', id, reward, x, y, z }); return L.cable(id, x, y, z, yaw, reward, o); },
    pull(id, x, y, z, yaw = 0, o = {}) { data.cablesPlanned.push({ kind: 'pull', id, reward: o.reward || 'coins', heavy: !!o.heavy, x, y, z }); return L.cable(id, x, y, z, yaw, o.reward || 'coins', o); },
    // ── sugar ──
    coinRing: (...a) => L.coinRing(...a), coinLine: (...a) => L.coinLine(...a), coinArc: (...a) => L.coinArc(...a), coin: (...a) => L.coin(...a),
    hopTo: (...a) => L.hopTo(...a), walk: (...a) => L.walk(...a), drop: (...a) => L.drop(...a), step: (...a) => L.step(...a), at: (...a) => L.at(...a), detour: (fn) => L.detour(fn),
    prop: (...a) => L.prop(...a), friend: (...a) => L.friend(...a), checkpoint: (...a) => L.checkpoint(...a), cam: (z) => L.cam(z), open: (...a) => L.open(...a), openBox: (...a) => L.openBox(...a), section: (...a) => L.section(...a),
    // scatter decor props around a point (y fixed)
    scatter(kind, x, y, z, n, rad, fn) { for (let i = 0; i < n; i++) { const px = x + S.r.range(-rad, rad), pz = z + S.r.range(-rad, rad); L.prop(kind, px, y, pz, fn ? fn(i) : {}); } },
  };
  fn(S);
  if (kit.backdrop) kit.backdrop(S);
  return L.build();
}

// a shared tiny-door prop (frame + little door) used when a kit has no look of its own
registerScenery('sy_tinydoor', (it) => {
  const g = new THREE.Group(); const w = it.w || 1.2, lintel = it.lintel || 0.9, h = it.h || 3.4, th = it.th || 0.4; const wallM = mat('textured', it.color || 0xe8d8c0, { kind: 'wall', repeat: 1 }); const frame = mat('plastic', 0x8b5a2b, { rough: 0.6 });
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.6, h, th, 0.05, 2), wallM, { pos: [s * (w / 2 + 0.3), h / 2, 0], static: true }));
  g.add(mesh(geo('rbox', w + 0.6, h - lintel, th, 0.05, 2), wallM, { pos: [0, lintel + (h - lintel) / 2, 0], static: true }));
  g.add(mesh(geo('rbox', w + 0.2, 0.12, th + 0.1, 0.03, 2), frame, { pos: [0, lintel + 0.06, 0], static: true, cast: false }));
  for (const s of [-1, 1]) g.add(mesh(geo('rbox', 0.1, lintel, th + 0.1, 0.02, 1), frame, { pos: [s * (w / 2 + 0.05), lintel / 2, 0], static: true, cast: false }));
  g.add(mesh(geo('rbox', w * 0.45, lintel - 0.05, 0.06, 0.02, 1), mat('plastic', 0xd04a4a, { rough: 0.5 }), { pos: [-w * 0.26, (lintel - 0.05) / 2, th / 2 + 0.02], rot: [0, -1.2, 0], static: true, cast: false }));
  g.add(mesh(geo('sphere', 0.05, 8), mat('neon', 0xffe066, { intensity: 1.2 }), { pos: [w * 0.35, lintel * 0.5, th / 2 + 0.05], static: true, cast: false }));
  g.position.set(it.x, it.y, it.z); g.rotation.y = it.yaw || 0; return g;
});
