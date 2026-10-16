// TEMPORARY stub used by build.sh only while src/01_input.js does not exist yet.
class Input {
  constructor(game) { this.game = game; this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this._held = {}; this._prev = {}; this._pressed = {}; this.override = null; this.anyPressed = false; this.anyPressedRaw = false; this.wizard = { active: false }; this.hid = null; }
  poll() {
    const o = this.override; const held = o ? (o.held || {}) : {};
    this.move.x = o ? (o.move ? o.move.x : 0) : 0; this.move.y = o ? (o.move ? o.move.y : 0) : 0; this.look.x = o && o.look ? o.look.x : 0; this.look.y = o && o.look ? o.look.y : 0;
    this._pressed = {}; this.anyPressed = false;
    for (const k of ['jump', 'spin', 'pause', 'cam', 'ok', 'back', 'up', 'down', 'left', 'right']) { const h = !!held[k]; if (h && !this._prev[k]) { this._pressed[k] = true; this.anyPressed = true; } this._prev[k] = h; this._held[k] = h; }
    this.anyPressedRaw = this.anyPressed;
  }
  held(a) { return !!this._held[a]; } pressed(a) { return !!this._pressed[a]; }
  diagnostics() { return { verdict: 'none', pads: [] }; } rumble() {} forgetCalibration() {} connectHid() {}
  uiTitleNotes() {} uiControllerTab() {} uiWizard() {}
}
