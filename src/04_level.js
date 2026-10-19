// ───────────────────────────────────────────────────────────────────────────
// 04_level.js — colliders, spatial hash, LevelBuilder, WORLDS registry
// ───────────────────────────────────────────────────────────────────────────

// Collider shapes:
//   {kind:'box',  x,y,z (centre), hw,hh,hd, yaw, solid, walkable, noLedge, ent, surface}
//   {kind:'cyl',  x,y,z (y = bottom), r, h, ...}
//   {kind:'ramp', x,y,z (y = bottom), hw,hd, yaw, lo, hi, ...}  top rises from lo (local -z) to hi (local +z)
const Col = {
  box(x, y, z, hw, hh, hd, o = {}) { return Object.assign({ kind: 'box', x, y, z, hw, hh, hd, yaw: 0, solid: true, walkable: true, noLedge: false, ent: null, surface: 'default' }, o); },
  cyl(x, y, z, r, h, o = {}) { return Object.assign({ kind: 'cyl', x, y, z, r, h, solid: true, walkable: true, noLedge: false, ent: null, surface: 'default' }, o); },
  ramp(x, y, z, hw, hd, lo, hi, o = {}) { return Object.assign({ kind: 'ramp', x, y, z, hw, hd, yaw: 0, lo, hi, h: 1.0, solid: true, walkable: true, noLedge: false, ent: null, surface: 'default' }, o); },
  top(c) { return c.kind === 'box' ? c.y + c.hh : c.kind === 'cyl' ? c.y + c.h : Math.max(c.lo, c.hi); },
  bottom(c) { return c.kind === 'box' ? c.y - c.hh : c.y; },
  // local coordinates (rotation about Y by -yaw)
  local(c, x, z) {
    const dx = x - c.x, dz = z - c.z;
    if (!c.yaw) return [dx, dz];
    // inverse of a rotation about Y by yaw (local +z points along (sin yaw, cos yaw) in the world)
    const s = Math.sin(c.yaw), co = Math.cos(c.yaw);
    return [dx * co - dz * s, dx * s + dz * co];
  },
  // height of the walkable top at (x,z) — assumes the footprint contains the point
  topAt(c, x, z) {
    if (c.kind === 'box') return c.y + c.hh;
    if (c.kind === 'cyl') return c.y + c.h;
    const [, lz] = Col.local(c, x, z);
    const t = M.clamp01((lz + c.hd) / (2 * c.hd));
    return c.lo + (c.hi - c.lo) * t;
  },
  contains(c, x, z, margin = 0) {
    if (c.kind === 'cyl') { const dx = x - c.x, dz = z - c.z; return dx * dx + dz * dz <= (c.r + margin) * (c.r + margin); }
    const [lx, lz] = Col.local(c, x, z);
    return Math.abs(lx) <= c.hw + margin && Math.abs(lz) <= c.hd + margin;
  },
  aabb(c) {
    if (c.kind === 'cyl') return { x1: c.x - c.r, z1: c.z - c.r, x2: c.x + c.r, z2: c.z + c.r, y1: c.y, y2: c.y + c.h };
    const co = Math.abs(Math.cos(c.yaw || 0)), s = Math.abs(Math.sin(c.yaw || 0));
    const ex = c.hw * co + c.hd * s, ez = c.hw * s + c.hd * co;
    return { x1: c.x - ex, z1: c.z - ez, x2: c.x + ex, z2: c.z + ez, y1: Col.bottom(c), y2: Col.top(c) };
  },
  // push a vertical circle (x,z,r) out of the collider's side walls. Returns {nx,nz,depth} or null.
  pushOut(c, x, z, r) {
    if (c.kind === 'cyl') {
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
      if (d >= min) return null;
      if (d < 1e-6) return { nx: 1, nz: 0, depth: min };
      return { nx: dx / d, nz: dz / d, depth: min - d };
    }
    const [lx, lz] = Col.local(c, x, z);
    // closest point on the rect to the circle centre
    const cx = M.clamp(lx, -c.hw, c.hw), cz = M.clamp(lz, -c.hd, c.hd);
    let nx, nz, depth;
    const dx = lx - cx, dz = lz - cz, d = Math.hypot(dx, dz);
    if (d > 1e-6) { if (d >= r) return null; nx = dx / d; nz = dz / d; depth = r - d; }
    else { // centre inside the rect: push along the least-penetration axis
      const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
      if (px < pz) { nx = lx >= 0 ? 1 : -1; nz = 0; depth = px + r; } else { nx = 0; nz = lz >= 0 ? 1 : -1; depth = pz + r; }
    }
    if (c.yaw) { const s = Math.sin(c.yaw), co = Math.cos(c.yaw); const wx = nx * co + nz * s, wz = -nx * s + nz * co; nx = wx; nz = wz; }
    return { nx, nz, depth };
  },
};

class ColliderWorld {
  constructor(cell = 8) { this.cell = cell; this.grid = new window.Map(); this.statics = []; this.dynamics = []; this._out = []; }
  key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }
  add(c) {
    c.aabb = Col.aabb(c); this.statics.push(c);
    const a = c.aabb, s = this.cell;
    for (let ix = Math.floor(a.x1 / s); ix <= Math.floor(a.x2 / s); ix++) for (let iz = Math.floor(a.z1 / s); iz <= Math.floor(a.z2 / s); iz++) {
      const k = this.key(ix, iz); let l = this.grid.get(k); if (!l) { l = []; this.grid.set(k, l); } l.push(c);
    }
    return c;
  }
  addDynamic(c) { c.aabb = Col.aabb(c); c.dynamic = true; this.dynamics.push(c); return c; }
  removeDynamic(c) { const i = this.dynamics.indexOf(c); if (i >= 0) this.dynamics.splice(i, 1); }
  refresh(c) { c.aabb = Col.aabb(c); }
  query(x1, z1, x2, z2, out = this._out) {
    out.length = 0; const s = this.cell; const stamp = (this._stamp = (this._stamp || 0) + 1);
    for (let ix = Math.floor(x1 / s); ix <= Math.floor(x2 / s); ix++) for (let iz = Math.floor(z1 / s); iz <= Math.floor(z2 / s); iz++) {
      const l = this.grid.get(this.key(ix, iz)); if (!l) continue;
      for (const c of l) { if (c._st === stamp) continue; c._st = stamp; const a = c.aabb; if (a.x2 >= x1 && a.x1 <= x2 && a.z2 >= z1 && a.z1 <= z2) out.push(c); }
    }
    for (const c of this.dynamics) { if (!c.enabled && c.enabled !== undefined) continue; const a = c.aabb; if (a.x2 >= x1 && a.x1 <= x2 && a.z2 >= z1 && a.z1 <= z2) out.push(c); }
    return out;
  }
  // highest walkable top under (x,z) with top in [yMin, yMax]; footprint margin m
  groundAt(x, z, yMax = 1e9, yMin = -1e9, m = CONFIG.player.groundMargin, ignore = null) {
    const list = this.query(x - m, z - m, x + m, z + m, []);
    let best = null, bestY = yMin;
    for (const c of list) {
      if (c.walkable === false || c === ignore || (c.enabled === false)) continue;
      if (!Col.contains(c, x, z, m)) continue;
      const t = Col.topAt(c, x, z);
      if (t <= yMax && t >= bestY) { bestY = t; best = c; }
    }
    return best ? { y: bestY, c: best } : null;
  }
}

// ─── world registry ───────────────────────────────────────────────────────
const WORLDS = [];
const WORLD_BY_ID = {};
function registerWorld(w) { w.index = WORLDS.length + 1; WORLDS.push(w); WORLD_BY_ID[w.id] = w; return w; }
// the Crash Site hub (stage 0): registered apart from WORLDS so it never counts as a world
let HUB_WORLD = null;
function registerHub(w) { HUB_WORLD = Object.assign({ index: 0, hub: true, friends: 0, pieces: 0 }, w); return HUB_WORLD; }

// ─── level builder ────────────────────────────────────────────────────────
class LevelBuilder {
  constructor(world, o = {}) {
    this.world = world;
    this.L = {
      id: world.id, name: world.name, vehicle: world.vehicle, theme: o.theme || {}, song: world.id,
      start: { x: 0, y: 0, z: 0, facing: Math.PI },
      colliders: [], entities: [], scenery: [], openZones: [], camZones: [], fixedCams: [], sections: [], route: [],
      friendsTotal: 0, piecesTotal: 0, killY: -30, waterLevel: null, bounds: null,
    };
    this.ids = {}; this._route = this.L.route; this.lastPos = null;
  }
  uid(prefix) { this.ids[prefix] = (this.ids[prefix] || 0) + 1; return prefix + this.ids[prefix]; }
  // ── terrain ──
  deck(x, top, z, w, d, o = {}) {
    const h = o.h || 1.0;
    const c = Col.box(x, top - h / 2, z, w / 2, h / 2, d / 2, { yaw: o.yaw || 0, noLedge: !!o.noLedge, surface: o.surface || 'default' });
    this.L.colliders.push(c);
    this.L.scenery.push(Object.assign({ kind: o.kind || 'deck', x, y: top, z, w, d, h, yaw: o.yaw || 0 }, o.look || {}));
    return c;
  }
  round(x, top, z, r, o = {}) {
    const h = o.h || 1.2;
    const c = Col.cyl(x, top - h, z, r, h, { noLedge: !!o.noLedge, surface: o.surface || 'default' });
    this.L.colliders.push(c);
    this.L.scenery.push(Object.assign({ kind: o.kind || 'round', x, y: top, z, r, h }, o.look || {}));
    return c;
  }
  ramp(x, z, w, d, lo, hi, o = {}) {
    const c = Col.ramp(x, Math.min(lo, hi) - (o.h || 1.0), z, w / 2, d / 2, lo, hi, { yaw: o.yaw || 0, h: o.h || 1.0 });
    this.L.colliders.push(c);
    this.L.scenery.push(Object.assign({ kind: o.kind || 'ramp', x, z, w, d, lo, hi, yaw: o.yaw || 0, h: o.h || 1.0 }, o.look || {}));
    return c;
  }
  wall(x, y, z, w, h, d, o = {}) {
    const c = Col.box(x, y + h / 2, z, w / 2, h / 2, d / 2, { yaw: o.yaw || 0, walkable: o.walkable !== false, noLedge: true });
    this.L.colliders.push(c);
    this.L.scenery.push(Object.assign({ kind: o.kind || 'wall', x, y, z, w, h, d, yaw: o.yaw || 0 }, o.look || {}));
    return c;
  }
  col(c) { this.L.colliders.push(c); return c; }
  prop(kind, x, y, z, o = {}) { const p = Object.assign({ kind, x, y, z }, o); this.L.scenery.push(p); return p; }
  // ── entities ──
  ent(type, d = {}) { const e = Object.assign({ type }, d); if (!e.id) e.id = this.uid(type); this.L.entities.push(e); return e; }
  coin(x, y, z, o) { return this.ent('coin', Object.assign({ x, y, z }, o)); }
  coinLine(a, b, n = 5, o) { const out = []; for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); out.push(this.coin(M.lerp(a[0], b[0], t), M.lerp(a[1], b[1], t), M.lerp(a[2], b[2], t), o)); } return out; }
  coinArc(a, b, n = 5, h = 1.6, o) { const out = []; for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1); out.push(this.coin(M.lerp(a[0], b[0], t), M.lerp(a[1], b[1], t) + Math.sin(t * Math.PI) * h, M.lerp(a[2], b[2], t), o)); } return out; }
  coinRing(x, y, z, r, n = 8, o) { const out = []; for (let i = 0; i < n; i++) { const a = (i / n) * M.TAU; out.push(this.coin(x + Math.cos(a) * r, y, z + Math.sin(a) * r, o)); } return out; }
  crate(x, y, z, o) { return this.ent('crate', Object.assign({ x, y, z }, o)); }
  crateStack(x, y, z, n = 3, o = {}) {
    const out = []; for (let i = 0; i < n; i++) out.push(this.crate(x, y + i * 1.0, z, { stack: i }));
    if (o.friend) out.push(this.friend(o.friend, x, y + n * 1.0, z, o.color)); return out;
  }
  bush(x, y, z, o = {}) { return this.ent('bush', Object.assign({ x, y, z }, o)); }
  tree(kind, x, y, z, o = {}) { return this.ent('tree', Object.assign({ x, y, z, tree: kind }, o)); }
  friend(id, x, y, z, color) {
    const n = this.L.friendsTotal++;
    return this.ent('friend', { id: id || this.uid('friend'), x, y, z, color: color == null ? COLORS.friend[n % COLORS.friend.length] : color, n });
  }
  critter(kind, x, y, z, o = {}) { return this.ent('critter', Object.assign({ x, y, z, critter: kind }, o)); }
  checkpoint(id, x, y, z, yaw = 0) { return this.ent('checkpoint', { id, x, y, z, yaw }); }
  goal(x, y, z, o = {}) { return this.ent('goal', Object.assign({ x, y, z, vehicle: this.L.vehicle }, o)); }
  // the arrival pod; Leo starts just in front of it (he hops out during the intro)
  pod(x, y, z, facing = Math.PI, o = {}) { const st = o.start || [x + Math.sin(facing) * 1.7, y, z + Math.cos(facing) * 1.7]; this.L.start = { x: st[0], y: st[1], z: st[2], facing }; this.L.pod = { x, y, z, facing }; return this.ent('pod', { x, y, z, facing }); }
  piece(x, y, z, o = {}) { this.L.piecesTotal++; return this.ent('piece', Object.assign({ x, y, z, n: this.L.piecesTotal - 1 }, o)); }
  // ── zones ──
  open(x, z, r) { this.L.openZones.push({ x, z, r }); }
  openBox(x1, z1, x2, z2) { this.L.openZones.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2) }); }
  openBetween(a, b, pad = 1.2) { // a corridor zone covering the flight between two points
    const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1;
    this.L.openZones.push({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, hw: len / 2 + pad, hd: pad + 0.6, yaw: Math.atan2(dx, dz) });
  }
  cam(zone) { this.L.camZones.push(zone); return zone; }
  fixedCam(zone) { this.L.fixedCams.push(zone); return zone; }
  section(name, z1, z2, o = {}) { this.L.sections.push(Object.assign({ name, z1: Math.min(z1, z2), z2: Math.max(z1, z2) }, o)); }
  // ── route ──
  step(t, d = {}) { const s = Object.assign({ t }, d); this._route.push(s); if (s.x !== undefined) this.lastPos = [s.x, s.y === undefined ? (this.lastPos ? this.lastPos[1] : 0) : s.y, s.z]; return s; }
  walk(x, z, y) { return this.step('walk', { x, y: y === undefined ? (this.lastPos ? this.lastPos[1] : 0) : y, z }); }
  jump(x, y, z, o) { return this.step('jump', Object.assign({ x, y, z }, o)); }
  drop(x, y, z, o) { return this.step('drop', Object.assign({ x, y, z }, o)); }
  // a jump with its coin arc, open zone over the gap and route step; from = this.lastPos
  hopTo(x, y, z, o = {}) {
    const from = o.from || this.lastPos || [x, y, z];
    const d = M.dist2d(from[0], from[2], x, z);
    if (o.coins !== false) this.coinArc([from[0], from[1] + 0.6, from[2]], [x, y + 0.6, z], o.n || (d > 4 ? 5 : 4), o.arcH || (y > from[1] ? 1.2 : 1.8));
    this.openBetween(from, [x, y, z], o.pad);
    return this.step(o.hover ? 'jump' : 'jump', Object.assign({ x, y, z, hover: !!o.hover, d }, o.step || {}));
  }
  detour(fn) { const save = this._route; const tmp = []; this._route = tmp; fn(); this._route = save; for (const s of tmp) { s.detour = true; this._route.push(s); } }
  at(x, y, z) { this.lastPos = [x, y, z]; }
  build() {
    const L = this.L;
    // bounds for the kill plane and camera limits
    let minY = Infinity; const b = { x1: Infinity, z1: Infinity, x2: -Infinity, z2: -Infinity };
    for (const c of L.colliders) { const a = Col.aabb(c); minY = Math.min(minY, a.y1); b.x1 = Math.min(b.x1, a.x1); b.z1 = Math.min(b.z1, a.z1); b.x2 = Math.max(b.x2, a.x2); b.z2 = Math.max(b.z2, a.z2); }
    L.bounds = b;
    if (isFinite(minY)) L.killY = Math.min(L.killY, minY - 12);
    return L;
  }
}

// zone tests shared by rails, cameras and sections
function zoneContains(zn, x, z) {
  if (zn.r !== undefined) { const dx = x - zn.x, dz = z - zn.z; return dx * dx + dz * dz <= zn.r * zn.r; }
  if (zn.hw !== undefined) { const dx = x - zn.x, dz = z - zn.z; const s = Math.sin(zn.yaw || 0), c = Math.cos(zn.yaw || 0); const lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) <= zn.hd && Math.abs(lz) <= zn.hw; }
  if (zn.x1 !== undefined) return x >= zn.x1 && x <= zn.x2 && z >= zn.z1 && z <= zn.z2;
  if (zn.rIn !== undefined) { const d = Math.hypot(x - zn.x, z - zn.z); if (d < zn.rIn || d > zn.rOut) return false; if (zn.sector) { const a = M.wrapAngle(Math.atan2(x - zn.x, z - zn.z) - zn.sector[0]); const span = M.wrapAngle(zn.sector[1] - zn.sector[0]); const s = span < 0 ? span + M.TAU : span; const aa = a < 0 ? a + M.TAU : a; return aa <= s; } return true; }
  return false;
}
