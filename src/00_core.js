// ───────────────────────────────────────────────────────────────────────────
// 00_core.js — CONFIG, maths helpers, seeded RNG, safe storage, environment
// ───────────────────────────────────────────────────────────────────────────
const QS = new URLSearchParams(location.search);
const HEADLESS = QS.get('headless') === '1';
const SEED = (parseInt(QS.get('seed'), 10) || 1) >>> 0;

const ENV = (() => {
  const ua = navigator.userAgent || '';
  const chromium = /Chrome|Chromium|CriOS|Edg/.test(ua);
  const safari = /Safari/.test(ua) && !chromium && !/Firefox/.test(ua);
  const firefox = /Firefox/.test(ua);
  let inFrame = false;
  try { inFrame = window.top !== window; } catch (e) { inFrame = true; }
  let crossOriginFrame = false;
  if (inFrame) { try { void window.top.location.href; } catch (e) { crossOriginFrame = true; } }
  const name = /Edg\//.test(ua) ? 'Edge' : chromium ? 'Chrome' : safari ? 'Safari' : firefox ? 'Firefox' : 'Browser';
  return { ua, chromium, safari, firefox, name, inFrame, crossOriginFrame, mac: /Macintosh/.test(ua), fileUrl: location.protocol === 'file:' };
})();

const CONFIG = {
  sim: { hz: 60, maxFrameDt: 0.1, maxSteps: 8 },
  player: {
    radius: 0.34, height: 1.2, runSpeed: 6.5, groundAccel: 60, groundDecel: 48, airAccel: 40, airDecel: 6, turnRate: 16,
    gravityUp: 30, gravityDown: 36, maxFallSpeed: 24, jumpVelocity: 11.5, jumpCut: 0.45,
    coyote: 0.15, buffer: 0.15, stepHeight: 0.38, snapDown: 0.45, groundMargin: 0.24, ledgeAssist: 0.75,
    hoverSink: 1.1, spinTime: 0.36, spinCooldown: 0.1, spinRadius: 1.5, spinAutoAim: 2.8, spinLunge: 2.5, spinAirLift: 2.5,
    stompBounce: 9.5, knockback: 6, knockUp: 5, knockLock: 0.35, fallDepth: 9, respawnTime: 1.5, respawnInvuln: 1.0,
    railDrop: 1.25, idleLook: 3, idleWave: 8, idleDoze: 20, stuckGuide: 10,
  },
  diff: {
    easy:  { name: 'Easy', hover: 1.0, critterSpeed: 1.0, chase: true,  railMargin: 0.15, airRails: false, invuln: 1.5, cableSlide: true },
    xeasy: { name: 'Extra Easy', hover: 1.7, critterSpeed: 0.55, chase: false, railMargin: 0.4, airRails: true, invuln: 2.2, cableSlide: false },
  },
  pads: { apexClearance: 2.2 },
  platforms: { move: 1.8, endPause: 1.6, discSpin: 0.45 },
  critters: { speed: 1.3, radius: 0.55, chaseRadius: 6, telegraph: 0.8, chaseTime: 1.5, rest: 1.6, wander: 0.5, patrolRadius: 1.7, popCoins: 3, stun: 1.2 },
  coins: { radius: 0.95, magnet: 2.5, magnetSpeed: 14, chainWindow: 0.8, burstUp: 7.5, burstOut: 3.2, crate: 5, tree: 3, bush: 3 },
  friends: { radius: 1.15, beepEvery: 2.6, beepRange: 30 },
  camera: { fov: 50, pitch: 32, dist: 10, distScale: 0.86, lookHeight: 1.0, lookAhead: 1.5, follow: 7, vFollow: 3.2, airUp: 2.6, airDown: 0.6, minDist: 2.6, pad: 0.45 },
  follow: { turn: 1.4, airTurn: 0.7, backFadeStart: 100, backFadeEnd: 150, stickTurn: 2.6, recenter: 7 },
  swim: { speed: 4.6, walk: 4.2, sink: 1.5, rise: 3.6, stroke: 4.2, hopOut: 9, current: 6.5, vent: 7 },
  space: { lowGravity: 0.42, mover: 2.4, lift: 2.0, conveyor: 2.2, tube: 9, laserOn: 1.5, laserOff: 1.9, laserWarn: 0.5, beamHeight: 0.42, shower: 18 },
  story: { climb: 3.4, escalator: 2.3, tiny: 0.5, ammoMax: 6, ammoRegrow: 3.5, throwSpeed: 21, sizeRate: 2.2 },
  cables: { reach: 1.2, pull: 1.35, heavy: 0.95, slack: 0.7, length: 2.4, heavyLength: 3.0 },
  input: { deadZone: 0.25, restMax: 0.35, restStable: 0.8, restLearn: 0.5, menuThreshold: 0.6, menuRepeat: 0.35, menuFirst: 0.5 },
  audio: { master: 0.7, music: 0.3, sfx: 0.8, bpm: 118, duck: 0.25 },
  juice: { hitStop: 40, shakePunch: 0.25, shakeLand: 0.08 },
  render: {
    ultra: { pixelRatio: 2.0, msaa: 4, cascades: 3, shadowSize: 4096, gtao: true, ssr: true, texSize: 2048, grass: 1.0, particles: 1.0, transmission: 2 },
    high:  { pixelRatio: 1.5, msaa: 4, cascades: 2, shadowSize: 2048, gtao: 'half', ssr: false, texSize: 1024, grass: 0.5, particles: 0.5, transmission: 1 },
    fast:  { pixelRatio: 1.0, msaa: 0, cascades: 1, shadowSize: 1024, gtao: false, ssr: false, texSize: 512, grass: 0.2, particles: 0.25, transmission: 0 },
    dynMin: 0.6, dynMax: 1.0, targetFps: 60, exposure: 1.0,
  },
  gaps: { maxJumpFraction: 0.6, hoverMax: 5.0 },
  // power-up suits (06i_suits.js): dash booster, spring fists; balloon / mouse / sponge are reserved for later suits
  suits: {
    dash: { speed: 16, time: 0.28, cooldown: 0.5, smashR: 1.4 },
    fists: { reach: 7.5, speed: 26, pullSpeed: 14 },
    balloon: { rise: 3.2, maxRise: 4.5, drift: 2.4, deflate: 1.2 },
    mouse: { scale: 0.4 },
    sponge: { soakTime: 0.6, heavyMul: 1.45, squirtRange: 5 },
  },
};

// ─── maths ────────────────────────────────────────────────────────────────
const M = {
  TAU: Math.PI * 2,
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  clamp01: v => (v < 0 ? 0 : v > 1 ? 1 : v),
  lerp: (a, b, t) => a + (b - a) * t,
  // frame-rate independent exponential approach
  damp: (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)),
  smoothstep: (a, b, v) => { const t = M.clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); },
  wrapAngle: a => { a = (a + Math.PI) % M.TAU; if (a < 0) a += M.TAU; return a - Math.PI; },
  angleLerp: (a, b, t) => a + M.wrapAngle(b - a) * t,
  angleDamp: (a, b, rate, dt) => a + M.wrapAngle(b - a) * (1 - Math.exp(-rate * dt)),
  dist2d: (ax, az, bx, bz) => Math.hypot(bx - ax, bz - az),
  len2d: (x, z) => Math.hypot(x, z),
  sign: v => (v > 0 ? 1 : v < 0 ? -1 : 0),
  easeOutBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  easeOutCubic: t => 1 - Math.pow(1 - t, 3),
  easeInOut: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  easeOutElastic: t => (t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (M.TAU / 3)) + 1),
  deg: d => (d * Math.PI) / 180,
  // maximum horizontal jump distance on flat ground for the given numbers
  jumpDistance: (p = CONFIG.player) => {
    const tUp = p.jumpVelocity / p.gravityUp;
    const apex = 0.5 * p.jumpVelocity * tUp;
    const tDown = Math.sqrt((2 * apex) / p.gravityDown);
    return p.runSpeed * (tUp + tDown);
  },
  jumpApex: (p = CONFIG.player) => (p.jumpVelocity * p.jumpVelocity) / (2 * p.gravityUp),
  hash: s => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
  fmtTime: s => { s = Math.max(0, Math.floor(s)); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); },
};

// ─── seeded random (mulberry32) ───────────────────────────────────────────
class RNG {
  constructor(seed = 1) { this.seed(seed); }
  seed(s) { this.s = (s >>> 0) || 1; return this; }
  next() { let t = (this.s += 0x6d2b79f5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  pick(arr) { return arr[this.int(arr.length)]; }
  chance(p) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  gauss() { const u = 1 - this.next(), v = this.next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(M.TAU * v); }
  fork(label) { return new RNG(M.hash(label) ^ this.s); }
}
const rng = new RNG(SEED);

// ─── safe storage (localStorage, 'astroworld.' prefix, JSON) ──────────────
const Store = {
  prefix: 'astroworld.',
  get(key, def) {
    try { const v = localStorage.getItem(this.prefix + key); return v === null ? def : JSON.parse(v); } catch (e) { return def; }
  },
  set(key, val) { try { localStorage.setItem(this.prefix + key, JSON.stringify(val)); return true; } catch (e) { return false; } },
  remove(key) { try { localStorage.removeItem(this.prefix + key); } catch (e) { /* ignore */ } },
  session(key, val) {
    try { if (val === undefined) return sessionStorage.getItem(this.prefix + key); sessionStorage.setItem(this.prefix + key, String(val)); } catch (e) { return null; }
  },
};

// escape anything that came from storage or the outside world before showing it
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

class Emitter {
  constructor() { this._h = new window.Map(); }
  on(ev, fn) { if (!this._h.has(ev)) this._h.set(ev, []); this._h.get(ev).push(fn); return () => this.off(ev, fn); }
  off(ev, fn) { const l = this._h.get(ev); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }
  emit(ev, ...a) { const l = this._h.get(ev); if (l) for (const fn of l.slice()) { try { fn(...a); } catch (e) { console.error(e); } } }
}

// tiny DOM helpers (the UI is plain DOM over the canvas)
const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const show = (e, on = true) => { if (typeof e === 'string') e = $(e); if (e) e.classList.toggle('hidden', !on); };
const COLORS = {
  friend: [0xff5c8a, 0x5cc8ff, 0xffd34d, 0x7dde6a, 0xc77dff, 0xff9d5c, 0x5cffd6, 0xff5ce1, 0x9dff5c, 0x5c7dff, 0xffb85c, 0x5cffa8],
};
