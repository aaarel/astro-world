// ───────────────────────────────────────────────────────────────────────────
// 01b_touch.js — tablet / Android support: platform flags, on-screen touch controls,
// the Android bridge (window.AstroWorldAndroid), the system Back handler and the
// parent "⚙️ hold 2 s" update panel.
// ───────────────────────────────────────────────────────────────────────────
//
//  PLATFORM.touch    true on coarse-pointer devices (or ?touch=1)           → on-screen controls appear
//  PLATFORM.android  true inside the native wrapper (window.AstroWorldAndroid exists, or ?android=1 which
//                    installs a local fake bridge so the panel can be tested in a browser)
//  The touch layer feeds Input through `input.touch` (read by Input._computeReal):
//    { move:{x,y}, look:{x,y}, held:{jump,spin,cam,pause}, edges:Set<action> }
//  window.__handleAndroidBack()  → true when the page handled the Back gesture (closes the top-most screen)
//  window.__onOtaStatus(state, message) → status line of the update panel

const PLATFORM = (() => {
  let touch = false, android = false;
  try {
    touch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
    if (QS.get('touch') === '1') touch = true; if (QS.get('touch') === '0') touch = false;
    android = !!window.AstroWorldAndroid || QS.get('android') === '1' || /; wv\)/.test(navigator.userAgent || '');
  } catch (e) { /* ignore */ }
  return { touch, android, bridge: () => window.AstroWorldAndroid || null };
})();

// A stand-in bridge for ?android=1 in a plain browser (tests, design review). Never used in the APK.
if (PLATFORM.android && !window.AstroWorldAndroid) {
  window.AstroWorldAndroid = {
    _fake: true, _v: 'web-preview',
    getVersionInfo() { return JSON.stringify({ activeVersion: this._v, bundledVersion: 'web-preview', usingOta: false, otaBaseUrl: '(browser preview)', appVersionName: '0', appVersionCode: 0 }); },
    checkForUpdates() { const cb = (s, m) => window.__onOtaStatus && window.__onOtaStatus(s, m); setTimeout(() => cb('checking', 'Checking for a new version…'), 50); setTimeout(() => cb('up_to_date', 'Already up to date (web-preview) ✓'), 700); },
    rollbackToBundled() { const cb = (s, m) => window.__onOtaStatus && window.__onOtaStatus(s, m); setTimeout(() => cb('rolled_back', 'Back on the bundled version.'), 50); },
    reload() { location.reload(); }, exitApp() { /* no-op in a browser */ }, isWifiConnected() { return true; },
  };
}

// ─── on-screen controls ───────────────────────────────────────────────────
class TouchControls {
  constructor(game) {
    this.game = game; this.input = game.input; this.enabled = PLATFORM.touch && typeof document !== 'undefined' && !!$('ui');
    this.state = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: { jump: false, spin: false, cam: false, pause: false }, edges: new window.Set() };
    this.input.touch = this.state;
    this.stick = null; this.lookPtr = null; this.btnPtr = {}; this.root = null; this.visible = false;
    if (this.enabled) this._build();
  }
  _build() {
    const root = el('div', 'touch hidden'); root.id = 'touch'; this.root = root;
    root.innerHTML = `
      <div class="t-zone t-left"><div class="t-stick hidden" id="t-stick"><div class="t-knob" id="t-knob"></div></div></div>
      <div class="t-zone t-right"></div>
      <button class="t-btn t-jump" id="t-jump" aria-label="jump">${ICONS.touchJump || ''}</button>
      <button class="t-btn t-spin" id="t-spin" aria-label="spin">${ICONS.touchSpin || ''}</button>
      <button class="t-btn t-cam" id="t-cam" aria-label="camera">${ICONS.touchCam || ''}</button>
      <button class="t-btn t-pause" id="t-pause" aria-label="pause">${ICONS.touchPause || ''}</button>`;
    $('ui').appendChild(root);
    const left = root.querySelector('.t-left'), right = root.querySelector('.t-right');
    const stickEl = $('t-stick'), knob = $('t-knob'); const R = 56;
    const setStick = (dx, dy) => {
      const d = Math.hypot(dx, dy), k = d > R ? R / d : 1; dx *= k; dy *= k;
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const d2 = Math.hypot(dx, dy); const m = Math.min(1, d2 / R); const n = d2 || 1;
      this.state.move.x = (dx / n) * m; this.state.move.y = -(dy / n) * m;
    };
    // left half: a floating stick that appears where the thumb lands
    left.addEventListener('pointerdown', (e) => {
      if (this.stick) return; e.preventDefault(); left.setPointerCapture(e.pointerId);
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stickEl.classList.remove('hidden'); stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; setStick(0, 0); this._any();
    });
    left.addEventListener('pointermove', (e) => { if (this.stick && e.pointerId === this.stick.id) { e.preventDefault(); setStick(e.clientX - this.stick.x, e.clientY - this.stick.y); } });
    const endStick = (e) => { if (this.stick && e.pointerId === this.stick.id) { this.stick = null; stickEl.classList.add('hidden'); this.state.move.x = 0; this.state.move.y = 0; } };
    left.addEventListener('pointerup', endStick); left.addEventListener('pointercancel', endStick); left.addEventListener('lostpointercapture', endStick);
    // right half (outside the buttons): drag turns the camera like the right stick
    right.addEventListener('pointerdown', (e) => { if (this.lookPtr) return; e.preventDefault(); right.setPointerCapture(e.pointerId); this.lookPtr = { id: e.pointerId, x: e.clientX, y: e.clientY }; this._any(); });
    right.addEventListener('pointermove', (e) => {
      if (!this.lookPtr || e.pointerId !== this.lookPtr.id) return; e.preventDefault();
      const dx = e.clientX - this.lookPtr.x; this.lookPtr.x = e.clientX; this.lookPtr.y = e.clientY;
      this.state.look.x = M.clamp(dx * 0.12, -1, 1); this._lookDecay = 4;
    });
    const endLook = (e) => { if (this.lookPtr && e.pointerId === this.lookPtr.id) { this.lookPtr = null; this.state.look.x = 0; } };
    right.addEventListener('pointerup', endLook); right.addEventListener('pointercancel', endLook); right.addEventListener('lostpointercapture', endLook);
    // buttons: press = edge + held (so jump can be held to hover and spin held to pull cables)
    for (const [id, action] of [['t-jump', 'jump'], ['t-spin', 'spin'], ['t-cam', 'cam'], ['t-pause', 'pause']]) {
      const b = $(id);
      const down = (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } this.btnPtr[action] = e.pointerId; this.state.held[action] = true; this.state.edges.add(action); b.classList.add('down'); this._any(); };
      const up = (e) => { if (this.btnPtr[action] === undefined || e.pointerId === this.btnPtr[action]) { delete this.btnPtr[action]; this.state.held[action] = false; b.classList.remove('down'); } };
      b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  _any() { this.state.edges.add('any'); try { sound.unlock(); } catch (e) { /* ignore */ } }
  // called once per rendered frame by the game
  update() {
    if (!this.enabled) return;
    const s = this.game.state; const want = s === 'play' || s === 'intro' || s === 'finale';
    if (want !== this.visible) { this.visible = want; show(this.root, want); if (!want) this._releaseAll(); }
    if (this._lookDecay > 0) { this._lookDecay--; if (this._lookDecay === 0) this.state.look.x = 0; }
  }
  _releaseAll() { this.stick = null; this.lookPtr = null; this.btnPtr = {}; this.state.move.x = this.state.move.y = 0; this.state.look.x = 0; for (const k in this.state.held) this.state.held[k] = false; const st = $('t-stick'); if (st) st.classList.add('hidden'); this.root.querySelectorAll('.t-btn.down').forEach(b => b.classList.remove('down')); }
}

// ─── Android integration: Back gesture, audio unlock, parent update panel ──
const AwAndroid = {
  game: null, panelOpen: false, holdTimer: null,
  install(game) {
    this.game = game;
    // Web Audio must be unlocked by a user gesture: the first touch anywhere does it
    window.addEventListener('pointerdown', () => { try { sound.unlock(); } catch (e) { /* ignore */ } }, { passive: true });
    // system Back (also usable from tests)
    window.__handleAndroidBack = () => this.back();
    window.__onOtaStatus = (state, msg) => this.status(state, msg);
    if (PLATFORM.android) this._buildGear();
  },
  // returns true when the page consumed the Back gesture
  back() {
    const g = this.game; if (!g) return false;
    if (this.panelOpen) { this.closePanel(); return true; }
    switch (g.state) {
      case 'parent': g.toggleParent(); return true;
      case 'wizard': try { g.input.wizard.cancel(); } catch (e) { /* ignore */ } return true;
      case 'pause': g.resume(); return true;
      case 'ctrlost': g.toPicker(); return true;
      case 'play': case 'intro': case 'finale': if (g.state === 'play') g.pause(); else g.toPicker(); return true;
      case 'victory': g.toPicker(); return true;
      case 'picker': g.showTitle(); return true;
      default: return false;   // title: let Android handle it (double-back toast → exit)
    }
  },
  _buildGear() {
    const title = $('scr-title'); if (!title || $('title-gear')) return;
    const gear = el('button', 'title-gear'); gear.id = 'title-gear'; gear.innerHTML = `<span class="ring"></span>${ICONS.gear || '⚙️'}`; gear.title = 'Parent: hold for 2 seconds';
    const start = (e) => { e.preventDefault(); e.stopPropagation(); gear.classList.add('holding'); this.holdTimer = setTimeout(() => { gear.classList.remove('holding'); this.openPanel(); }, 2000); };
    const cancel = () => { gear.classList.remove('holding'); if (this.holdTimer) { clearTimeout(this.holdTimer); this.holdTimer = null; } };
    gear.addEventListener('pointerdown', start); gear.addEventListener('pointerup', cancel); gear.addEventListener('pointercancel', cancel); gear.addEventListener('pointerleave', cancel);
    gear.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); });
    gear.addEventListener('contextmenu', (e) => e.preventDefault());
    title.appendChild(gear);
    const panel = el('div', 'screen dim hidden'); panel.id = 'scr-update';
    panel.innerHTML = `<div class="card upd">
      <h2>Parent · Updates</h2>
      <div class="upd-grid" id="upd-info"></div>
      <div class="upd-status" id="upd-status">Updates download over Wi-Fi from GitHub Pages. Game saves stay on this tablet.</div>
      <div class="row">
        <button class="btn primary" id="upd-check">Check &amp; Update Now</button>
        <button class="btn" id="upd-rollback">Rollback to Bundled Version</button>
        <button class="btn ghost" id="upd-close">Close</button>
      </div></div>`;
    $('ui').appendChild(panel);
    $('upd-check').addEventListener('click', () => { const b = PLATFORM.bridge(); if (!b) return; this.status('checking', 'Checking…'); try { b.checkForUpdates(); } catch (e) { this.status('error', 'Update check failed: ' + (e && e.message || e)); } });
    $('upd-rollback').addEventListener('click', () => { const b = PLATFORM.bridge(); if (!b) return; try { b.rollbackToBundled(); this.status('rolled_back', 'Rolled back to the version built into the app. Restart the app to use it.'); this.refreshInfo(); } catch (e) { this.status('error', 'Rollback failed: ' + (e && e.message || e)); } });
    $('upd-close').addEventListener('click', () => this.closePanel());
  },
  refreshInfo() {
    const b = PLATFORM.bridge(); const box = $('upd-info'); if (!box) return;
    let info = {}; try { info = JSON.parse(b.getVersionInfo()); } catch (e) { info = {}; }
    const row = (k, v) => `<div class="k">${esc(k)}</div><div class="v">${esc(String(v === undefined ? '—' : v))}</div>`;
    box.innerHTML = row('Active version', info.activeVersion) + row('Built into the app', info.bundledVersion) + row('Source', info.usingOta ? 'downloaded update' : 'bundled') + row('Update server', info.otaBaseUrl) + row('App', (info.appVersionName || '—') + (info.appVersionCode ? ` (${info.appVersionCode})` : ''));
  },
  openPanel() { if (!$('scr-update')) return; this.panelOpen = true; this.refreshInfo(); show('scr-update', true); try { this.game.sfx('select'); } catch (e) { /* ignore */ } },
  closePanel() { this.panelOpen = false; show('scr-update', false); },
  status(state, msg) {
    const s = $('upd-status'); if (s) { s.textContent = msg || state; s.dataset.state = state; }
    if (state === 'updated' || state === 'up_to_date' || state === 'rolled_back' || state === 'error') this.refreshInfo();
    if (state === 'updated_background' && this.game) this.game.toast(esc(msg || 'Update downloaded'), 4000);
  },
};
// test / debugging handles (module scope is otherwise closed)
window.__awPlatform = PLATFORM; window.__awAndroid = AwAndroid;
