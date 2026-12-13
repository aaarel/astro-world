// ───────────────────────────────────────────────────────────────────────────
// 01_input.js — Input: Gamepad API + WebHID pads + keyboard → game actions.
// Rest (drift) calibration, radial dead zone, "most recently changed" active
// pad rule, setup wizard for unknown layouts, latched presses, menu auto-repeat,
// rumble, parent-facing diagnostics UI.
// (HidPads / GameFile live in 01a_hid.js and are only referenced at runtime.)
// ───────────────────────────────────────────────────────────────────────────

const INPUT_ACTIONS = ['jump', 'spin', 'pause', 'cam', 'ok', 'back', 'up', 'down', 'left', 'right', 'parent'];
const INPUT_DIRS = ['up', 'down', 'left', 'right'];

// standard-mapping layout (button index by position, axes 0/1 left stick, 2/3 right stick)
const INPUT_STD_MAP = Object.freeze({
  buttons: { jump: [0, 1], spin: [2, 3], pause: [9], cam: [4, 5, 6, 7], ok: [0, 1, 2, 3], back: [8], up: [12], down: [13], left: [14], right: [15], parent: [] },
  moveX: { axis: 0, sign: 1 }, moveY: { axis: 1, sign: -1 }, lookX: { axis: 2, sign: 1 }, lookY: { axis: 3, sign: -1 }, hat: null,
});

// keyboard: KeyboardEvent.code → actions ('any' = counts as "press any button")
const INPUT_KEYS = {
  Space: ['jump'], KeyJ: ['spin'], KeyX: ['spin'], KeyC: ['cam'],
  Enter: ['pause', 'ok', 'any'], NumpadEnter: ['pause', 'ok', 'any'], Escape: ['pause', 'back'], Backspace: ['back'], KeyP: ['parent'],
  ArrowUp: ['up'], KeyW: ['up'], ArrowDown: ['down'], KeyS: ['down'], ArrowLeft: ['left'], KeyA: ['left'], ArrowRight: ['right'], KeyD: ['right'],
};

const INPUT_WIZARD_STEPS = [
  { key: 'neutral', prompt: 'Let go of everything on the controller.', hint: 'Hands off the sticks and buttons for a second.', optional: false },
  { key: 'moveRight', prompt: 'Push the LEFT stick to the RIGHT.', hint: '', optional: false },
  { key: 'moveDown', prompt: 'Now push the LEFT stick DOWN.', hint: '', optional: false },
  { key: 'jump', prompt: 'Press the JUMP button.', hint: 'The bottom face button (B).', optional: false },
  { key: 'jump2', prompt: 'Press a second JUMP button, or skip.', hint: 'The right face button (A).', optional: true },
  { key: 'spin', prompt: 'Press the SPIN button.', hint: 'The left face button (Y).', optional: false },
  { key: 'spin2', prompt: 'Press a second SPIN button, or skip.', hint: 'The top face button (X).', optional: true },
  { key: 'pause', prompt: 'Press the PAUSE button (+).', hint: '', optional: false },
  { key: 'up', prompt: 'Press UP on the d-pad, or skip.', hint: '', optional: true },
  { key: 'down', prompt: 'Press DOWN on the d-pad, or skip.', hint: '', optional: true },
  { key: 'left', prompt: 'Press LEFT on the d-pad, or skip.', hint: '', optional: true },
  { key: 'right', prompt: 'Press RIGHT on the d-pad, or skip.', hint: '', optional: true },
  { key: 'lookRight', prompt: 'Push the RIGHT stick to the RIGHT, or skip.', hint: 'It turns the camera.', optional: true },
];

const INPUT_TXT = {
  blocked: "This window can't read game controllers. Open the game file directly in Safari or Chrome.",
  none: "No controller found. Press any button on it. In Chrome, click 'Connect controller directly'.",
  silent: "A controller is listed but hasn't sent anything. Press a button; in Chrome click 'Connect controller directly'.",
  connectBtn: 'Parent: connect the controller',
  connectNote: "Controller not working in Chrome? Click 'Connect the controller' and pick it in Chrome's list (it may be called 'Pro Controller').",
  saveBtn: 'Parent: save the game file for Chrome',
  saveNote: "Chrome can't reach the controller from inside this page. Save the game file, open it in Chrome (right-click → Open With → Google Chrome) and click 'Connect the controller' there once. Safari works inside this page as it is.",
  saveNoFile: "Chrome can't reach the controller from inside this page. Use the index.html game file instead: open it in Chrome (right-click → Open With → Google Chrome) and click 'Connect the controller' there once. Safari works inside this page as it is.",
  connected: 'Controller connected ✓',
};

// Per-pad bookkeeping (one per gamepad index; HID pads use index 100+).
class InputPad {
  constructor(g, now) {
    this.index = g.index;
    this.id = String(g.id || '');
    this.mapping = g.mapping || '';
    this.hid = !!g.hid;
    this.source = this.hid ? 'hid' : 'gamepad';
    this.raw = g;
    this.firstSeen = now;
    this.seen = now;
    this.lastInput = -1;
    this.everChanged = false;
    this.fresh = true;
    this.down = [];      // button held, by index
    this.edge = [];      // button newly pressed this poll
    this.anyDown = false;
    this.pressCount = 0;
    this.axes = [];      // per-axis rest calibration state
    this.proc = [];      // per-axis processed value (rest removed, dead zone) for change detection
    this.prevProc = [];
    this.rumble = !!(g.vibrationActuator && typeof g.vibrationActuator.playEffect === 'function');
    this.calibrated = false;
    this.map = null;
    this.wizardOffered = false;
    this.consumed = false; // this poll's press went to the wizard
  }
}

class Input {
  constructor(game) {
    this.game = game || null;
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.override = null;
    this.anyPressed = false;
    this.anyPressedRaw = false;
    this.activeIndex = -1;
    this.pads = new window.Map();
    this.onPadLost = null;
    this.onPadBack = null;
    this.onAnyButton = null;
    this.onWizardChange = null;
    this.calib = this._loadCalib();
    this.keys = new window.Set();        // KeyboardEvent.code currently down
    this.keyPending = new window.Set();  // actions latched by keydown since the last poll
    this._held = {};
    this._pressed = {};
    this._prevHeld = {};
    this._prevOverride = null;
    this._rep = {};
    for (const d of INPUT_DIRS) this._rep[d] = { held: false, next: 0 };
    this._blocked = false;
    this._scans = 0;
    this._now = 0;
    this._padLost = false;
    this._padReturned = false;
    this._lostId = null;
    this.wizard = this._makeWizard();
    this.hid = null;
    try { this.hid = HidPads.get(); } catch (e) { this.hid = null; }
    this._bind();
  }

  // ─── public API ──────────────────────────────────────────────────────────
  held(action) { return action === 'any' ? this.anyPressed : !!this._held[action]; }
  pressed(action) { return action === 'any' ? this.anyPressed : !!this._pressed[action]; }
  get active() { return this.pads.get(this.activeIndex) || null; }

  poll() {
    const now = performance.now();
    this._now = now;
    const changed = [], presses = [];
    this._updatePads(this._listPads(), now, changed, presses);
    this._selectActive(changed, presses);
    this._offerWizard(presses);
    if (this.wizard.active) this._wizardPoll(now);

    const real = this._computeReal();
    let held, pressed, move, look;
    if (this.override) {
      ({ held, pressed, move, look } = this._computeOverride(real, now));
    } else {
      if (this._prevOverride) { // override just ended: baseline, no spurious presses
        this._prevOverride = null;
        this._prevHeld = real.held;
        for (const d of INPUT_DIRS) this._rep[d].held = real.held[d];
        this.keyPending.clear();
      }
      held = real.held; move = real.move; look = real.look;
      pressed = {};
      for (const a of INPUT_ACTIONS) {
        let p = !!(real.edges[a] || this.keyPending.has(a) || (held[a] && !this._prevHeld[a]));
        if (this._rep[a]) p = this._menuRepeat(a, held[a], p, now);
        pressed[a] = p;
      }
      this._prevHeld = held;
    }
    this.move.x = move.x; this.move.y = move.y;
    this.look.x = look.x; this.look.y = look.y;
    this._held = held;
    this._pressed = pressed;

    let any = false, anyRaw = false, padAny = false;
    for (const ps of presses) { anyRaw = true; if (!ps.consumed) padAny = true; }
    if (this.override) any = INPUT_ACTIONS.some(a => pressed[a]);
    else any = padAny || this.keyPending.has('any');
    this.anyPressed = any;
    this.anyPressedRaw = anyRaw || any;
    this.keyPending.clear();
    if (padAny) this._cb('onAnyButton');
    if (this._padLost && (presses.length || this._padReturned)) {
      this._padLost = false; this._padReturned = false;
      this._cb('onPadBack');
    }
    this._scans++;
  }

  rumble(strong = 0.5, weak = 0.5, ms = 120) {
    try {
      const g = this.game;
      if (g && g.settings && g.settings.rumble === false) return false;
      const ps = this.pads.get(this.activeIndex);
      const act = ps && ps.raw && ps.raw.vibrationActuator;
      if (!act || typeof act.playEffect !== 'function') return false;
      const p = act.playEffect('dual-rumble', { startDelay: 0, duration: Math.max(1, ms | 0), strongMagnitude: M.clamp01(+strong || 0), weakMagnitude: M.clamp01(+weak || 0) });
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return true;
    } catch (e) { return false; }
  }

  diagnostics() {
    if (!this._scans) { try { this._listPads(); } catch (e) { /* ignore */ } }
    const now = performance.now();
    const pads = [];
    for (const ps of this.pads.values()) {
      pads.push({
        index: ps.index, id: ps.id, mapping: ps.mapping, calibrated: ps.calibrated, standard: ps.mapping === 'standard',
        lastInputAgo: ps.lastInput >= 0 ? Math.round((now - ps.lastInput) / 100) / 10 : null,
        rumble: ps.rumble, source: ps.source, active: ps.index === this.activeIndex, everChanged: ps.everChanged,
      });
    }
    pads.sort((a, b) => a.index - b.index);
    let verdict = 'ok';
    if (this._blocked) verdict = 'blocked';
    else if (!pads.length) verdict = 'none';
    else if (!pads.some(p => p.everChanged)) verdict = 'silent';
    const hid = this.hid;
    return {
      verdict, browser: ENV.name, inFrame: ENV.inFrame, crossOriginFrame: ENV.crossOriginFrame,
      hidAvailable: !!(hid && hid.available), hidBlocked: !!(hid && hid.blocked), active: this.activeIndex, wizard: this.wizard.active, pads,
    };
  }

  connectHid() {
    try {
      return HidPads.request().then(ok => !!ok).catch(() => false);
    } catch (e) { return Promise.resolve(false); }
  }

  forgetCalibration(id) {
    const all = id === undefined || id === null || id === true || id === 'all';
    if (all) this.calib = {}; else delete this.calib[String(id)];
    if (Object.keys(this.calib).length) Store.set('calib', this.calib); else Store.remove('calib');
    for (const ps of this.pads.values()) {
      if (all || ps.id === String(id)) { this._applyCalib(ps); ps.wizardOffered = false; }
    }
  }

  // ─── setup ───────────────────────────────────────────────────────────────
  _loadCalib() {
    const c = Store.get('calib', {});
    return (c && typeof c === 'object' && !Array.isArray(c)) ? c : {};
  }

  _bind() {
    if (typeof window === 'undefined') return;
    try {
      window.addEventListener('keydown', e => this._onKey(e, true), { passive: false });
      window.addEventListener('keyup', e => this._onKey(e, false), { passive: true });
      window.addEventListener('blur', () => this.keys.clear());
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.keys.clear(); });
      // the event's .gamepad may be missing (tests); getGamepads() is re-scanned every poll anyway
      window.addEventListener('gamepadconnected', () => { this._rescan = true; });
      window.addEventListener('gamepaddisconnected', () => { this._rescan = true; });
    } catch (e) { /* no DOM */ }
  }

  static keyCode(e) {
    if (e.code) return e.code;
    const k = e.key || '';
    if (k === ' ') return 'Space';
    if (k.length === 1 && /[a-z]/i.test(k)) return 'Key' + k.toUpperCase();
    return k;
  }

  _onKey(e, down) {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const code = Input.keyCode(e);
    if (!code) return;
    if (!down) { this.keys.delete(code); return; }
    if (this.wizard.active) { // the wizard owns Esc (cancel) and Enter (skip an optional step)
      if (code === 'Escape') { this.wizard.cancel(); e.preventDefault(); return; }
      if (code === 'Enter' || code === 'NumpadEnter') { this.wizard.skip(); e.preventDefault(); return; }
    }
    if (!e.repeat || !this.keys.has(code)) {
      const acts = INPUT_KEYS[code];
      if (acts) for (const a of acts) this.keyPending.add(a);
    }
    this.keys.add(code);
    if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
  }

  _cb(name, ...args) {
    const f = this[name];
    if (typeof f === 'function') { try { f.apply(this, args); } catch (e) { console.error(e); } }
  }

  // ─── pads ────────────────────────────────────────────────────────────────
  // navigator.getGamepads() (connected entries) + WebHID pads
  _listPads() {
    const out = [];
    let list = null;
    try {
      if (typeof navigator.getGamepads === 'function') { list = navigator.getGamepads(); this._blocked = false; }
      else this._blocked = true;
    } catch (e) { this._blocked = true; list = null; }
    if (list) {
      for (let i = 0; i < list.length; i++) { const g = list[i]; if (g && g.connected !== false) out.push(g); }
    }
    if (this.hid) { try { for (const g of this.hid.list()) out.push(g); } catch (e) { /* ignore */ } }
    return out;
  }

  _applyCalib(ps) {
    const c = this.calib[ps.id];
    if (c && c.moveX && c.moveY) { ps.map = this._mapFromCalib(c); ps.calibrated = true; }
    else if (ps.mapping === 'standard') { ps.map = INPUT_STD_MAP; ps.calibrated = true; }
    else { ps.map = null; ps.calibrated = false; }
  }

  _mapFromCalib(c) {
    const b = c.buttons || {};
    const arr = k => (Array.isArray(b[k]) ? b[k].map(n => n | 0) : []);
    const jump = arr('jump'), spin = arr('spin');
    return {
      buttons: { jump, spin, pause: arr('pause'), cam: arr('cam'), ok: jump.concat(spin), back: arr('back'), up: arr('up'), down: arr('down'), left: arr('left'), right: arr('right'), parent: [] },
      moveX: c.moveX, moveY: c.moveY, lookX: c.lookX || null, lookY: c.lookY || null, hat: c.hat || null,
    };
  }

  _updatePads(raw, now, changed, presses) {
    const restMax = CONFIG.input.restMax, learnMs = CONFIG.input.restLearn * 1000, stableMs = CONFIG.input.restStable * 1000, dz = CONFIG.input.deadZone;
    for (const g of raw) {
      let ps = this.pads.get(g.index);
      if (!ps || ps.id !== String(g.id || '')) {
        if (ps && g.index === this.activeIndex) { // a different pad took over this index
          this.activeIndex = -1; this._padLost = true; this._lostId = ps.id;
          this._cb('onPadLost');
        }
        ps = new InputPad(g, now);
        this._applyCalib(ps);
        this.pads.set(g.index, ps);
        if (this._padLost) {
          this._padReturned = true;
          if (ps.id === this._lostId && this.activeIndex < 0) this.activeIndex = ps.index; // the same pad came back
        }
      }
      ps.seen = now; ps.raw = g; ps.consumed = false;

      // buttons: edges (a button already down when a pad is first seen counts as a press)
      const btns = g.buttons || [], nb = btns.length;
      if (ps.down.length !== nb) { ps.down = new Array(nb).fill(false); ps.edge = new Array(nb).fill(false); }
      let press = false, anyDown = false;
      for (let i = 0; i < nb; i++) {
        const b = btns[i];
        const d = !!(b && (b.pressed || (typeof b.value === 'number' && b.value > 0.5)));
        ps.edge[i] = d && !ps.down[i];
        ps.down[i] = d;
        if (ps.edge[i]) press = true;
        if (d) anyDown = true;
      }
      ps.anyDown = anyDown;

      // axes: rest calibration + single-axis processed value used for change detection
      const axes = g.axes || [], na = axes.length;
      if (ps.axes.length !== na) {
        ps.axes = []; ps.proc = new Array(na).fill(0); ps.prevProc = new Array(na).fill(0);
        for (let i = 0; i < na; i++) { const v = +axes[i] || 0; ps.axes.push({ seenCenter: false, rest: 0, sum: 0, n: 0, stillRef: v, stillSince: now, last: v, prev: v }); }
      }
      const learning = now - ps.firstSeen < learnMs;
      let stickChanged = false;
      for (let i = 0; i < na; i++) {
        const v = +axes[i] || 0, a = ps.axes[i], av = Math.abs(v);
        a.prev = a.last; a.last = v;
        if (av < restMax) a.seenCenter = true;            // an axis counts as a stick only after being seen near the middle
        if (learning) {
          if (av < restMax) { a.sum += v; a.n++; a.rest = a.sum / a.n; }
        } else if (Math.abs(v - a.stillRef) >= 0.02) {
          a.stillRef = v; a.stillSince = now;
        } else if (now - a.stillSince >= stableMs && av < restMax) {
          a.rest += (v - a.rest) * 0.02;                  // slow re-learn while still
        }
        let p = 0;
        if (a.seenCenter) { const d = v - a.rest; if (Math.abs(d) > dz) p = d; }
        ps.prevProc[i] = ps.proc[i]; ps.proc[i] = p;
        if (p !== 0 && !ps.fresh && Math.abs(p - ps.prevProc[i]) > 0.05) stickChanged = true;
      }
      ps.fresh = false;
      if (press || stickChanged) { ps.lastInput = now; ps.everChanged = true; changed.push(ps); }
      if (press) { ps.pressCount++; presses.push(ps); }
    }
    // pads that vanished
    for (const [idx, ps] of this.pads) {
      if (ps.seen === now) continue;
      this.pads.delete(idx);
      if (this.wizard.active && this.wizard.padIndex === idx) this._wizardEnd(false);
      if (idx === this.activeIndex) {
        this.activeIndex = -1; this._padLost = true; this._lostId = ps.id;
        this._cb('onPadLost');
      }
    }
  }

  // the active pad is the one that most recently CHANGED (press, or a stick move beyond the dead zone)
  _selectActive(changed, presses) {
    if (!changed.length) return;
    let pick = null;
    for (const ps of changed) if (ps.index === this.activeIndex) { pick = ps; break; }
    if (!pick) pick = presses[0] || changed[0];
    this.activeIndex = pick.index;
  }

  // an unknown layout opens the wizard on its first press; presses on the wizard pad are consumed
  _offerWizard(presses) {
    for (const ps of presses) {
      if (this.wizard.active) { if (ps.index === this.wizard.padIndex) ps.consumed = true; continue; }
      if (!ps.calibrated && !ps.wizardOffered) { ps.wizardOffered = true; ps.consumed = true; this.wizard.start(ps.index); }
    }
  }

  // rest-subtracted axis value (0 until the axis has been seen near the middle)
  _axisVal(ps, i) {
    const a = ps.axes[i];
    if (!a || !a.seenCenter) return 0;
    return (+ps.raw.axes[i] || 0) - a.rest;
  }

  // radial dead zone, rescaled so full deflection still reaches 1
  _stick(ps, ax, ay, out) {
    out.x = 0; out.y = 0;
    const vx = ax ? this._axisVal(ps, ax.axis) : 0, vy = ay ? this._axisVal(ps, ay.axis) : 0;
    const mag = Math.hypot(vx, vy), dz = CONFIG.input.deadZone;
    if (mag <= dz) return;
    const k = Math.min(1, (mag - dz) / (1 - dz)) / mag;
    if (ax) out.x = vx * k * ax.sign;
    if (ay) out.y = vy * k * ay.sign;
  }

  // calibrated hat axis: exact learned levels, or a diagonal between two adjacent levels
  _hat(ps, hat, held) {
    const v = +ps.raw.axes[hat.axis];
    if (!Number.isFinite(v)) return;
    const vals = hat.values || {};
    let matched = false;
    for (const d of INPUT_DIRS) if (vals[d] != null && Math.abs(v - vals[d]) < 0.1) { held[d] = true; matched = true; }
    if (matched) return;
    const ds = INPUT_DIRS.filter(d => vals[d] != null);
    for (let i = 0; i < ds.length; i++) {
      for (let j = i + 1; j < ds.length; j++) {
        const a = vals[ds[i]], b = vals[ds[j]], lo = Math.min(a, b), hi = Math.max(a, b);
        if (hi - lo <= 0.4 && v > lo + 0.05 && v < hi - 0.05) { held[ds[i]] = true; held[ds[j]] = true; }
      }
    }
  }

  // pads + keyboard → held / edges / move / look (ignores the override)
  _computeReal() {
    const held = {}, edges = {};
    for (const a of INPUT_ACTIONS) { held[a] = false; edges[a] = false; }
    const move = { x: 0, y: 0 }, look = { x: 0, y: 0 };
    const ps = this.pads.get(this.activeIndex);
    if (ps && ps.calibrated && ps.map && !this.wizard.active) {
      const m = ps.map;
      this._stick(ps, m.moveX, m.moveY, move);
      this._stick(ps, m.lookX, m.lookY, look);
      for (const a of INPUT_ACTIONS) {
        const list = m.buttons[a];
        if (!list) continue;
        for (const b of list) { if (ps.down[b]) held[a] = true; if (ps.edge[b]) edges[a] = true; }
      }
      if (m.hat) this._hat(ps, m.hat, held);
      if (move.x === 0 && move.y === 0) { // d-pad moves too
        const dx = (held.right ? 1 : 0) - (held.left ? 1 : 0), dy = (held.up ? 1 : 0) - (held.down ? 1 : 0);
        if (dx || dy) { const l = Math.hypot(dx, dy); move.x = dx / l; move.y = dy / l; }
      }
    }
    // keyboard
    const k = this.keys, has = c => k.has(c);
    const kx = ((has('ArrowRight') || has('KeyD')) ? 1 : 0) - ((has('ArrowLeft') || has('KeyA')) ? 1 : 0);
    const ky = ((has('ArrowUp') || has('KeyW')) ? 1 : 0) - ((has('ArrowDown') || has('KeyS')) ? 1 : 0);
    if (move.x === 0 && move.y === 0 && (kx || ky)) { const l = Math.hypot(kx, ky); move.x = kx / l; move.y = ky / l; }
    if (has('KeyQ')) look.x = -1; else if (has('KeyE')) look.x = 1;
    for (const code of k) {
      const acts = INPUT_KEYS[code];
      if (acts) for (const a of acts) if (a !== 'any') held[a] = true;
    }
    // on-screen touch controls (01b_touch.js) — lowest priority, never override a pad or the keyboard
    const t = this.touch;
    if (t) {
      if (move.x === 0 && move.y === 0 && (t.move.x || t.move.y)) { move.x = t.move.x; move.y = t.move.y; }
      if (look.x === 0 && t.look.x) look.x = t.look.x;
      for (const a in t.held) if (t.held[a]) held[a] = true;
      if (t.edges.size) { for (const a of t.edges) { if (a === 'any') this.keyPending.add('any'); else if (edges[a] !== undefined) edges[a] = true; } t.edges.clear(); }
    }
    // menu directions from the stick
    const thr = CONFIG.input.menuThreshold;
    if (move.y > thr) held.up = true;
    if (move.y < -thr) held.down = true;
    if (move.x > thr) held.right = true;
    if (move.x < -thr) held.left = true;
    return { held, edges, move, look };
  }

  _vec(v) {
    if (!v) return { x: 0, y: 0 };
    let x = +v.x || 0, y = +v.y || 0;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  // robot / tests: the override replaces pads and keyboard; presses are edges of its held flags
  _computeOverride(real, now) {
    const o = this.override, oh = (o && o.held) || {};
    const held = {};
    for (const a of INPUT_ACTIONS) held[a] = !!oh[a];
    const move = this._vec(o.move), look = this._vec(o.look);
    const thr = CONFIG.input.menuThreshold;
    if (move.y > thr) held.up = true;
    if (move.y < -thr) held.down = true;
    if (move.x > thr) held.right = true;
    if (move.x < -thr) held.left = true;
    const prev = this._prevOverride || {};
    const pressed = {};
    for (const a of INPUT_ACTIONS) {
      let p = held[a] && !prev[a];
      if (this._rep[a]) p = this._menuRepeat(a, held[a], p, now);
      pressed[a] = p;
    }
    this._prevOverride = held;
    this._prevHeld = real.held; // keep the real baseline current
    return { held, pressed, move, look };
  }

  // menu directions: first press immediately, again after menuFirst, then every menuRepeat
  _menuRepeat(dir, isHeld, edge, now) {
    const r = this._rep[dir];
    if (!isHeld) { r.held = false; return edge; }
    if (!r.held || edge) { r.held = true; r.next = now + CONFIG.input.menuFirst * 1000; return true; }
    if (now >= r.next) { r.next = now + CONFIG.input.menuRepeat * 1000; return true; }
    return false;
  }

  _anyWorking() {
    for (const ps of this.pads.values()) if (ps.everChanged) return true;
    return false;
  }

  // ─── wizard ──────────────────────────────────────────────────────────────
  _makeWizard() {
    const self = this;
    const W = {
      active: false, stepIndex: 0, step: 0, steps: INPUT_WIZARD_STEPS, padIndex: -1, onChange: null,
      data: null, neutral: null, quietSince: 0,
      start(padIndex) { return self._wizardStart(padIndex); },
      cancel() { return self._wizardEnd(false); },
      skip() { return self._wizardSkip(); },
      get current() { return INPUT_WIZARD_STEPS[W.stepIndex] || null; },
    };
    return W;
  }

  _wizardStart(padIndex) {
    const W = this.wizard;
    if (padIndex === undefined || padIndex === null || padIndex < 0) {
      padIndex = this.activeIndex >= 0 ? this.activeIndex : (this.pads.size ? Math.min(...this.pads.keys()) : -1);
    }
    const ps = this.pads.get(padIndex);
    if (!ps) return false;
    ps.wizardOffered = true;
    W.active = true; W.padIndex = padIndex; W.stepIndex = 0; W.step = 0; W.neutral = null;
    W.quietSince = this._now || performance.now();
    W.data = { moveX: null, moveY: null, lookX: null, buttons: { jump: [], spin: [], pause: [], up: [], down: [], left: [], right: [] }, hat: null };
    this._wizardChanged();
    return true;
  }

  _wizardAdvance() {
    const W = this.wizard;
    W.stepIndex++; W.step = W.stepIndex; W.quietSince = this._now;
    if (W.stepIndex >= W.steps.length) this._wizardEnd(true); else this._wizardChanged();
  }

  _wizardSkip() {
    const W = this.wizard;
    if (!W.active) return false;
    const st = W.steps[W.stepIndex];
    if (!st || !st.optional) return false;
    this._wizardAdvance();
    return true;
  }

  _wizardEnd(save) {
    const W = this.wizard;
    if (!W.active) return false;
    const ps = this.pads.get(W.padIndex);
    if (save && ps && W.data && W.data.moveX && W.data.moveY) {
      const d = W.data;
      this.calib[ps.id] = { moveX: d.moveX, moveY: d.moveY, lookX: d.lookX, buttons: d.buttons, hat: d.hat };
      Store.set('calib', this.calib);
      for (const p2 of this.pads.values()) if (p2.id === ps.id) this._applyCalib(p2);
    }
    W.active = false; W.data = null;
    this._wizardChanged();
    return true;
  }

  _wizardChanged() {
    const W = this.wizard;
    try { if (typeof W.onChange === 'function') W.onChange(W); } catch (e) { /* ignore */ }
    this._cb('onWizardChange', W);
  }

  _wizardPoll(now) {
    const W = this.wizard, ps = this.pads.get(W.padIndex);
    if (!ps) { this._wizardEnd(false); return; }
    const st = W.steps[W.stepIndex];
    if (!st) return;
    const D = W.data, axes = ps.raw.axes || [], na = axes.length;
    const usedAxes = new window.Set();
    for (const k of ['moveX', 'moveY', 'lookX']) if (D[k]) usedAxes.add(D[k].axis);
    if (D.hat) usedAxes.add(D.hat.axis);
    const assigned = new window.Set();
    for (const k in D.buttons) for (const b of D.buttons[k]) assigned.add(b);
    const edges = [];
    for (let i = 0; i < ps.edge.length; i++) if (ps.edge[i]) edges.push(i);
    const neutralOf = i => ((W.neutral && W.neutral[i] != null) ? W.neutral[i] : 0);
    const findAxis = (minDelta, exclude) => {
      for (let i = 0; i < na; i++) {
        if (exclude.has(i)) continue;
        const d = (+axes[i] || 0) - neutralOf(i);
        if (Math.abs(d) > minDelta) return { axis: i, delta: d };
      }
      return null;
    };
    switch (st.key) {
      case 'neutral': { // 1 s of all-quiet, then snapshot the neutral position
        let quiet = !ps.anyDown;
        for (let i = 0; quiet && i < na; i++) if (Math.abs((+axes[i] || 0) - ps.axes[i].prev) >= 0.05) quiet = false;
        if (!quiet) { W.quietSince = now; return; }
        if (now - W.quietSince >= 1000) { W.neutral = axes.map(v => +v || 0); this._wizardAdvance(); }
        return;
      }
      case 'moveRight': {
        const f = findAxis(0.5, usedAxes);
        if (f) { D.moveX = { axis: f.axis, sign: f.delta > 0 ? 1 : -1 }; this._wizardAdvance(); }
        return;
      }
      case 'moveDown': { // move.y is +1 when pushed up, so "down" gives the opposite sign
        const f = findAxis(0.5, usedAxes);
        if (f) { D.moveY = { axis: f.axis, sign: f.delta > 0 ? -1 : 1 }; this._wizardAdvance(); }
        return;
      }
      case 'lookRight': {
        const f = findAxis(0.5, usedAxes);
        if (f) { D.lookX = { axis: f.axis, sign: f.delta > 0 ? 1 : -1 }; this._wizardAdvance(); return; }
        if (edges.some(b => assigned.has(b))) this._wizardAdvance(); // an already-assigned button skips an optional step
        return;
      }
      default: { // button steps
        const role = st.key === 'jump2' ? 'jump' : st.key === 'spin2' ? 'spin' : st.key;
        for (const b of edges) {
          if (assigned.has(b)) { if (st.optional) { this._wizardAdvance(); return; } continue; }
          D.buttons[role].push(b);
          this._wizardAdvance();
          return;
        }
        if (INPUT_DIRS.includes(st.key)) { // the d-pad may be a hat axis that jumps to distinct levels
          for (let i = 0; i < na; i++) {
            if (D.hat ? D.hat.axis !== i : usedAxes.has(i)) continue;
            const v = +axes[i] || 0;
            if (Math.abs(v - neutralOf(i)) <= 0.3) continue;
            const vals = D.hat ? D.hat.values : {};
            if (Object.keys(vals).some(k => Math.abs(vals[k] - v) < 0.1)) continue; // still on a previous level
            if (!D.hat) D.hat = { axis: i, values: {} };
            D.hat.values[st.key] = v;
            this._wizardAdvance();
            return;
          }
        }
      }
    }
  }

  // ─── parent-facing UI ────────────────────────────────────────────────────
  _titleCase() {
    if (this._blocked) return 'blocked';
    if (this._anyWorking()) return 'ok';
    if (!ENV.chromium) return 'none';
    const hid = this.hid, avail = !!(hid && hid.available), blocked = !!(hid && hid.blocked);
    if (ENV.crossOriginFrame && (blocked || !avail)) return 'save';
    if (avail && !blocked) return 'connect';
    return 'save';
  }

  // Title screen notes (cheap to call often; re-renders only when the case changes).
  uiTitleNotes(container) {
    if (!container) return;
    if (typeof PLATFORM !== 'undefined' && PLATFORM.android) { if (container.__awSig !== 'android') { container.__awSig = 'android'; container.innerHTML = ''; } return; } // tablet: touch controls, no browser notes
    const kind = this._titleCase();
    const sig = kind + '|' + (kind === 'save' ? (GameFile.available() ? 'f' : 'n') : '');
    if (container.__awSig === sig) return;
    container.__awSig = sig;
    container.innerHTML = '';
    const note = txt => { const n = el('div', 'parent-note'); n.textContent = txt; container.appendChild(n); return n; };
    const button = (txt, cls, fn) => {
      const b = el('button', 'parent-btn' + (cls ? ' ' + cls : ''));
      b.type = 'button'; b.textContent = txt;
      b.onclick = () => { try { fn(); } catch (e) { /* ignore */ } };
      container.appendChild(b);
      return b;
    };
    const saveControls = () => {
      if (GameFile.available()) { button(INPUT_TXT.saveBtn, 'warn', () => GameFile.save()); note(INPUT_TXT.saveNote); }
      else note(INPUT_TXT.saveNoFile);
    };
    if (kind === 'connect') { button(INPUT_TXT.connectBtn, 'warn', () => this.connectHid()); note(INPUT_TXT.connectNote); }
    else if (kind === 'save') saveControls();
    else if (kind === 'blocked') { note(INPUT_TXT.blocked); if (ENV.chromium && GameFile.available()) button(INPUT_TXT.saveBtn, 'warn', () => GameFile.save()); }
    else if (kind === 'ok') { const chip = el('div', 'parent-line'); chip.textContent = INPUT_TXT.connected; container.appendChild(chip); }
  }

  // Parent menu → Controller tab. Rebuilds the DOM only when the structure changes.
  uiControllerTab(container) {
    if (!container) return;
    const d = this.diagnostics();
    const card = this.hid ? this.hid.card() : { available: false, blocked: false, devices: [] };
    const sig = [
      d.verdict, d.active, this.wizard.active ? 1 : 0, card.available ? 1 : 0, card.blocked ? 1 : 0, GameFile.available() ? 1 : 0,
      d.pads.map(p => `${p.index}:${p.id}:${p.mapping}:${p.calibrated}:${p.active}:${p.source}:${p.rumble}`).join(';'),
      card.devices.map(x => `${x.index}:${x.name}:${x.mode}:${x.opened}:${x.error || ''}`).join(';'),
    ].join('|');
    let R = container.__awRefs;
    if (!R || R.sig !== sig) { R = this._buildControllerTab(container, d, card); R.sig = sig; container.__awRefs = R; }
    for (const p of d.pads) {
      const r = R.pads[p.index];
      if (r) r.textContent = p.lastInputAgo == null ? 'last input: none yet' : `last input: ${p.lastInputAgo.toFixed(1)} s ago`;
    }
    R.dot.style.left = `${50 + M.clamp(this.move.x, -1, 1) * 36}%`;
    R.dot.style.top = `${50 - M.clamp(this.move.y, -1, 1) * 36}%`;
    for (const a of ['jump', 'spin', 'pause']) R.lamps[a].classList.toggle('on', this.held(a));
    for (const x of card.devices) {
      const r = R.hid[x.index];
      if (r) r.textContent = `mode: ${x.mode} · reports: ${x.reports} · battery: ${x.battery == null ? '?' : Math.round((x.battery / 8) * 100) + '%'} · last bytes: ${x.lastBytes.join(' ') || '—'}`;
    }
  }

  _buildControllerTab(container, d, card) {
    container.innerHTML = '';
    const R = { pads: {}, hid: {}, lamps: {} };
    const add = (parent, tag, cls, text) => { const n = el(tag, cls); if (text != null) n.textContent = text; parent.appendChild(n); return n; };
    const activePad = d.pads.find(p => p.active) || d.pads.find(p => p.everChanged);
    const verdictText = d.verdict === 'ok' ? `Controller working: ${activePad ? activePad.id : 'yes'}` : INPUT_TXT[d.verdict];
    add(container, 'div', 'verdict ' + d.verdict, verdictText);
    const hidState = card.blocked ? 'blocked' : card.available ? 'available' : 'not available';
    add(container, 'div', 'muted', `Browser: ${d.browser} · inside another page: ${d.inFrame ? 'yes' : 'no'} · direct connection (WebHID): ${hidState}`);
    if (d.pads.length) {
      for (const p of d.pads) {
        const pc = add(container, 'div', 'pad-card' + (p.active ? ' active' : ''));
        add(pc, 'b', null, p.id);
        add(pc, 'div', 'muted', `mapping: ${p.mapping || 'unknown'} · set up: ${p.calibrated ? 'yes' : 'no'} · rumble: ${p.rumble ? 'yes' : 'no'} · source: ${p.source}${p.active ? ' · active' : ''}`);
        R.pads[p.index] = add(pc, 'div', 'muted', '');
      }
    } else add(container, 'div', 'muted', 'No controllers listed.');
    // live tester
    const tester = add(container, 'div', 'tester');
    const box = add(tester, 'div', 'stick-box');
    R.dot = add(box, 'div', 'stick-dot');
    for (const [a, label] of [['jump', 'Jump'], ['spin', 'Spin'], ['pause', 'Pause']]) {
      const lamp = add(tester, 'span', 'lamp');
      add(lamp, 'i');
      add(lamp, 'span', null, label);
      R.lamps[a] = lamp;
    }
    // actions
    const row = add(container, 'div', 'pm-row');
    const btn = (label, cls, fn, disabled, title) => {
      const b = add(row, 'button', 'btn' + (cls ? ' ' + cls : ''), label);
      b.type = 'button'; b.disabled = !!disabled;
      if (title) b.title = title;
      b.onclick = () => { try { fn(); } catch (e) { /* ignore */ } };
      return b;
    };
    btn(this.wizard.active ? 'Setting up…' : 'Set up controller', '', () => this.wizard.start(), this.wizard.active || !d.pads.length);
    btn('Forget setup', 'ghost', () => this.forgetCalibration());
    const hidReason = card.blocked ? 'Blocked inside this page: save the game file and open it in Chrome.' : !card.available ? 'Direct connection (WebHID) is not available in this browser.' : '';
    btn('Connect controller directly', 'ghost', () => this.connectHid(), !!hidReason, hidReason);
    if (card.blocked && GameFile.available()) btn('Save the game file', 'ghost', () => GameFile.save());
    if (hidReason) add(container, 'div', 'muted', hidReason);
    // direct-connection card
    const hc = add(container, 'div', 'pad-card');
    add(hc, 'b', null, 'Direct connection (WebHID)');
    if (!card.devices.length) add(hc, 'div', 'muted', card.available ? 'No device connected directly yet.' : 'Not available here.');
    for (const x of card.devices) {
      const state = x.opened ? 'open' : x.error ? 'error: ' + x.error : 'opening…';
      add(hc, 'div', null, `${x.name} (${x.vendorId.toString(16).padStart(4, '0')}:${x.productId.toString(16).padStart(4, '0')}) · ${state}`);
      R.hid[x.index] = add(hc, 'div', 'muted', '');
    }
    return R;
  }

  // Wizard overlay (#wizard). The game shows/hides the container with wizard.active.
  uiWizard(container) {
    if (!container) return;
    const W = this.wizard, st = W.steps[W.stepIndex] || null;
    const ps = this.pads.get(W.padIndex);
    const sig = `${W.active ? 1 : 0}|${W.stepIndex}|${W.padIndex}|${ps ? ps.id : ''}`;
    if (container.__awSig === sig) return;
    container.__awSig = sig;
    container.innerHTML = '';
    if (!W.active || !st) return;
    const card = el('div', 'card');
    const title = el('div', 'muted'); title.textContent = `Controller setup · step ${W.stepIndex + 1} of ${W.steps.length}`; card.appendChild(title);
    const prompt = el('div', 'wiz-step'); prompt.textContent = st.prompt; card.appendChild(prompt);
    if (st.hint) { const h = el('div', 'muted'); h.textContent = st.hint; card.appendChild(h); }
    const prog = el('div', 'wiz-progress');
    for (let i = 0; i < W.steps.length; i++) { const dot = el('i'); dot.className = i < W.stepIndex ? 'done' : i === W.stepIndex ? 'now' : ''; prog.appendChild(dot); }
    card.appendChild(prog);
    const row = el('div', 'row');
    if (st.optional) { const b = el('button', 'parent-btn warn'); b.type = 'button'; b.textContent = 'Skip'; b.onclick = () => W.skip(); row.appendChild(b); }
    const c = el('button', 'parent-btn'); c.type = 'button'; c.textContent = 'Cancel'; c.onclick = () => W.cancel(); row.appendChild(c);
    card.appendChild(row);
    if (ps) { const who = el('div', 'muted'); who.textContent = `Controller: ${ps.id}`; card.appendChild(who); }
    const keys = el('div', 'muted'); keys.textContent = 'Keyboard: Enter skips an optional step, Esc cancels.'; card.appendChild(keys);
    container.appendChild(card);
  }
}
