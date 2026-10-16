// test/fakes/gamepads.js — scriptable fake for navigator.getGamepads().
// Injected into every test context as an init script by test/harness.js.
//
//   window.__fake = {
//     pads, rumbles, calls,
//     add({id, mapping, buttons, axes, axesInit}) -> index,
//     addPro(o) / addOdd(o) / addPhantom(o) -> index,
//     remove(index), press(index, button, down = true), tap(index, button),
//     axis(index, axis, value), blockGamepads(), unblockGamepads(),
//   }
//
// Every getGamepads() call returns a sparse array of fresh snapshot objects
// (like Chrome). tap() keeps a button pressed for exactly two getGamepads()
// calls so a single poll can never miss it and a second poll sees it held.
(() => {
  'use strict';
  if (window.__fake) return;
  const DEFAULT_ID = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)';
  const F = { pads: [], rumbles: [], calls: 0, blocked: false, events: [] };

  const snapshot = (p) => ({
    id: p.id,
    index: p.index,
    mapping: p.mapping,
    connected: p.connected,
    timestamp: p.timestamp,
    buttons: p.buttons.map(b => ({ pressed: b.pressed, touched: b.touched, value: b.value })),
    axes: p.axes.slice(),
    vibrationActuator: {
      type: 'dual-rumble',
      playEffect(type, params) {
        F.rumbles.push({ index: p.index, type, params: Object.assign({}, params) });
        return Promise.resolve('complete');
      },
    },
  });

  const fire = (type, p) => {
    const e = new CustomEvent(type);
    try { Object.defineProperty(e, 'gamepad', { value: p ? snapshot(p) : undefined, configurable: true }); } catch (err) { /* ignore */ }
    F.events.push(type);
    window.dispatchEvent(e);
  };

  F.add = (o = {}) => {
    const nb = o.buttons == null ? 18 : o.buttons;
    const na = o.axes == null ? 4 : o.axes;
    const init = o.axesInit || [];
    let index = F.pads.indexOf(null);
    if (index < 0) index = F.pads.length;
    const p = {
      id: o.id == null ? DEFAULT_ID : o.id,
      index,
      mapping: o.mapping == null ? 'standard' : o.mapping,
      connected: true,
      timestamp: performance.now(),
      buttons: Array.from({ length: nb }, () => ({ pressed: false, touched: false, value: 0, hold: 0 })),
      axes: Array.from({ length: na }, (_, i) => (init[i] == null ? 0 : init[i])),
    };
    F.pads[index] = p;
    fire('gamepadconnected', p);
    return index;
  };
  F.addPro = (o = {}) => F.add(o);
  // non-standard layout: 12 buttons, 7 axes, axis 6 is a hat resting at 1.2857 (Chrome style)
  F.addOdd = (o = {}) => F.add(Object.assign({
    id: 'Generic USB Joystick (Vendor: 0079 Product: 0006)', mapping: '', buttons: 12, axes: 7, axesInit: [0, 0, 0, 0, 0, 0, 1.2857],
  }, o));
  // an entry Chrome sometimes lists that never does anything: axes pinned at -1
  F.addPhantom = (o = {}) => F.add(Object.assign({
    id: 'Unknown Gamepad (Vendor: 0000 Product: 0000)', mapping: 'standard', buttons: 17, axes: 4, axesInit: [-1, -1, -1, -1],
  }, o));
  F.remove = (index) => {
    const p = F.pads[index];
    if (!p) return false;
    p.connected = false;
    F.pads[index] = null;
    fire('gamepaddisconnected', p);
    return true;
  };
  F.press = (index, button, down = true) => {
    const p = F.pads[index];
    if (!p || !p.buttons[button]) return;
    const b = p.buttons[button];
    b.pressed = !!down; b.touched = !!down; b.value = down ? 1 : 0; b.hold = 0;
    p.timestamp = performance.now();
  };
  F.tap = (index, button) => {
    F.press(index, button, true);
    const p = F.pads[index];
    if (p && p.buttons[button]) p.buttons[button].hold = 2;
  };
  F.axis = (index, axis, value) => {
    const p = F.pads[index];
    if (!p) return;
    p.axes[axis] = value;
    p.timestamp = performance.now();
  };
  F.blockGamepads = () => { F.blocked = true; };
  F.unblockGamepads = () => { F.blocked = false; };

  const getGamepads = function getGamepads() {
    if (F.blocked) throw new DOMException("Access to the feature 'gamepad' is disallowed by permissions policy.", 'SecurityError');
    F.calls++;
    const out = [];
    for (let i = 0; i < F.pads.length; i++) {
      const p = F.pads[i];
      if (!p) { out.push(null); continue; }
      out.push(snapshot(p));
      for (const b of p.buttons) {
        if (b.hold > 0 && --b.hold === 0) { b.pressed = false; b.touched = false; b.value = 0; p.timestamp = performance.now(); }
      }
    }
    return out;
  };
  try { Object.defineProperty(Navigator.prototype, 'getGamepads', { value: getGamepads, configurable: true, writable: true }); }
  catch (e) { navigator.getGamepads = getGamepads; }
  window.__fake = F;
})();
