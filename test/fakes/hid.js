// test/fakes/hid.js — scriptable fake navigator.hid (WebHID).
// Injected into every test context as an init script by test/harness.js.
// Disabled when window.__fakeHidEnabled === false or the page URL has ?nohid=1
// (then navigator.hid is made undefined, like a browser without WebHID).
//
//   window.__fakeHid = {
//     devices, allowed (returned by getDevices), nextRequest (returned by the next requestDevice),
//     lastFilters, sent, requestError,
//     add('pro'|'stubborn'|'generic') -> device,
//     emitConnect(device), emitDisconnect(device),
//     setButtons(device, {B,A,Y,X,L,R,ZL,ZR,minus,plus,LS,RS,home,capture,up,down,left,right}),
//     setStick(device, 'left'|'right', x, y)   // -1..1, y = +1 is up
//   }
//
// 'pro'      Bluetooth Pro Controller: 0x3F simple reports until it receives
//            output report 0x01 with subcommand 0x03 0x30, then 0x30 full reports (+ a 0x21 ack).
// 'stubborn' same but never leaves simple mode.
// 'generic'  a plain HID gamepad described by its report descriptor (10 buttons, X/Y/Z/Rz, hat).
(() => {
  'use strict';
  const off = window.__fakeHidEnabled === false || /[?&]nohid=1(&|$)/.test(location.search);
  if (off) {
    try { Object.defineProperty(Navigator.prototype, 'hid', { get: () => undefined, configurable: true }); } catch (e) { /* ignore */ }
    return;
  }
  if (window.__fakeHid) return;

  const H = { devices: [], allowed: [], nextRequest: [], lastFilters: null, sent: [], requestError: null, _ls: { connect: [], disconnect: [] } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ext = (page, id) => ((page << 16) | id) >>> 0;
  const BUTTON_NAMES = ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'minus', 'plus', 'LS', 'RS', 'home', 'capture', 'up', 'down', 'left', 'right'];
  const HAT = { up: 0, 'up,right': 1, right: 2, 'down,right': 3, down: 4, 'down,left': 5, left: 6, 'up,left': 7 };
  const hatOf = (b) => {
    const v = b.up && !b.down ? 'up' : b.down && !b.up ? 'down' : '';
    const h = b.right && !b.left ? 'right' : b.left && !b.right ? 'left' : '';
    const key = [v, h].filter(Boolean).join(',');
    return key in HAT ? HAT[key] : 8;
  };
  const NAMES = { pro: 'Pro Controller', stubborn: 'Pro Controller', generic: 'USB Gamepad' };

  const proCollections = () => [{
    usagePage: 1, usage: 5, type: 1, children: [], featureReports: [],
    inputReports: [{ reportId: 0x30, items: [] }, { reportId: 0x3f, items: [] }, { reportId: 0x21, items: [] }],
    outputReports: [{ reportId: 0x01, items: [] }, { reportId: 0x10, items: [] }],
  }];
  const genericCollections = () => [{
    usagePage: 1, usage: 5, type: 1, children: [], featureReports: [], outputReports: [],
    inputReports: [{
      reportId: 0,
      items: [
        { usagePage: 9, usages: Array.from({ length: 10 }, (_, i) => ext(9, i + 1)), isRange: false, isConstant: false, isAbsolute: true, reportSize: 1, reportCount: 10, logicalMinimum: 0, logicalMaximum: 1 },
        { isConstant: true, usages: [], reportSize: 1, reportCount: 6 },
        { usagePage: 1, usages: [ext(1, 0x30), ext(1, 0x31), ext(1, 0x32), ext(1, 0x35)], isRange: false, isConstant: false, isAbsolute: true, reportSize: 8, reportCount: 4, logicalMinimum: 0, logicalMaximum: 255 },
        { usagePage: 1, usages: [ext(1, 0x39)], isRange: false, isConstant: false, isAbsolute: true, hasNull: true, reportSize: 4, reportCount: 1, logicalMinimum: 0, logicalMaximum: 7 },
        { isConstant: true, usages: [], reportSize: 4, reportCount: 1 },
      ],
    }],
  }];

  class FakeHidDevice {
    constructor(kind) {
      this.kind = kind;
      this.vendorId = kind === 'generic' ? 0x1234 : 0x057e;
      this.productId = kind === 'generic' ? 0x0001 : 0x2009;
      this.productName = NAMES[kind] || 'HID device';
      this.collections = kind === 'generic' ? genericCollections() : proCollections();
      this.opened = false;
      this.mode = kind === 'generic' ? 'generic' : 'simple';
      this.sent = [];
      this.oninputreport = null;
      this._ls = {};
      this._timer = null;
      this._t = 0;
      this.state = { buttons: {}, sticks: { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } } };
      for (const k of BUTTON_NAMES) this.state.buttons[k] = false;
    }
    open() {
      if (this.opened) return Promise.reject(new DOMException('The device is already open.', 'InvalidStateError'));
      this.opened = true;
      this._timer = setInterval(() => this._tick(), 16);
      return Promise.resolve();
    }
    close() {
      this.opened = false;
      if (this._timer) clearInterval(this._timer);
      this._timer = null;
      return Promise.resolve();
    }
    forget() { return this.close(); }
    addEventListener(type, fn) { (this._ls[type] = this._ls[type] || []).push(fn); }
    removeEventListener(type, fn) { const l = this._ls[type]; if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }
    sendReport(reportId, data) {
      if (!this.opened) return Promise.reject(new DOMException('The device must be opened first.', 'InvalidStateError'));
      let u8;
      if (data instanceof ArrayBuffer) u8 = new Uint8Array(data);
      else if (ArrayBuffer.isView(data)) u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      else u8 = Uint8Array.from(data || []);
      const rec = { reportId, bytes: Array.from(u8), device: this, at: performance.now() };
      this.sent.push(rec);
      H.sent.push(rec);
      if (this.kind === 'pro' && reportId === 0x01 && rec.bytes[9] === 0x03 && rec.bytes[10] === 0x30 && this.mode !== 'full') {
        this.mode = 'full';
        setTimeout(() => { if (this.opened) this._emit(0x21, this._fullBytes(0x03)); }, 0);
      }
      return Promise.resolve();
    }
    sendFeatureReport() { return Promise.resolve(); }
    receiveFeatureReport() { return Promise.resolve(new DataView(new ArrayBuffer(0))); }
    _emit(reportId, bytes) {
      const u8 = Uint8Array.from(bytes);
      const ev = { type: 'inputreport', reportId, data: new DataView(u8.buffer), device: this };
      try { if (typeof this.oninputreport === 'function') this.oninputreport(ev); } catch (e) { /* ignore */ }
      for (const fn of (this._ls.inputreport || []).slice()) { try { fn(ev); } catch (e) { /* ignore */ } }
    }
    _tick() {
      if (!this.opened) return;
      if (this.kind === 'generic') this._emit(0, this._genericBytes());
      else if (this.mode === 'full') this._emit(0x30, this._fullBytes());
      else this._emit(0x3f, this._simpleBytes());
    }
    // full mode 0x30 (data after the report id); ackSub != null makes it a 0x21 reply
    _fullBytes(ackSub) {
      const b = this.state.buttons, s = this.state.sticks;
      const right = (b.Y ? 0x01 : 0) | (b.X ? 0x02 : 0) | (b.B ? 0x04 : 0) | (b.A ? 0x08 : 0) | (b.R ? 0x40 : 0) | (b.ZR ? 0x80 : 0);
      const shared = (b.minus ? 0x01 : 0) | (b.plus ? 0x02 : 0) | (b.RS ? 0x04 : 0) | (b.LS ? 0x08 : 0) | (b.home ? 0x10 : 0) | (b.capture ? 0x20 : 0);
      const left = (b.down ? 0x01 : 0) | (b.up ? 0x02 : 0) | (b.right ? 0x04 : 0) | (b.left ? 0x08 : 0) | (b.L ? 0x40 : 0) | (b.ZL ? 0x80 : 0);
      const enc = v => clamp(Math.round(2048 + v * 1600), 0, 4095);
      const lx = enc(s.left.x), ly = enc(s.left.y), rx = enc(s.right.x), ry = enc(s.right.y);
      const out = new Array(48).fill(0);
      out[0] = this._t++ & 0xff;
      out[1] = 0x81; // battery full (8), connection info 1
      out[2] = right; out[3] = shared; out[4] = left;
      out[5] = lx & 0xff; out[6] = ((lx >> 8) & 0x0f) | ((ly & 0x0f) << 4); out[7] = (ly >> 4) & 0xff;
      out[8] = rx & 0xff; out[9] = ((rx >> 8) & 0x0f) | ((ry & 0x0f) << 4); out[10] = (ry >> 4) & 0xff;
      out[11] = 0x0c;
      if (ackSub != null) { out[12] = 0x80; out[13] = ackSub; }
      return out;
    }
    // simple mode 0x3F
    _simpleBytes() {
      const b = this.state.buttons, s = this.state.sticks;
      const b0 = (b.B ? 0x01 : 0) | (b.A ? 0x02 : 0) | (b.Y ? 0x04 : 0) | (b.X ? 0x08 : 0) | (b.L ? 0x10 : 0) | (b.R ? 0x20 : 0) | (b.ZL ? 0x40 : 0) | (b.ZR ? 0x80 : 0);
      const b1 = (b.minus ? 0x01 : 0) | (b.plus ? 0x02 : 0) | (b.LS ? 0x04 : 0) | (b.RS ? 0x08 : 0) | (b.home ? 0x10 : 0) | (b.capture ? 0x20 : 0);
      const enc = v => clamp(Math.round(32768 + v * 32767), 0, 65535);
      const out = [b0, b1, hatOf(b)];
      for (const v of [enc(s.left.x), enc(s.left.y), enc(s.right.x), enc(s.right.y)]) out.push(v & 0xff, (v >> 8) & 0xff);
      return out;
    }
    // generic descriptor: 10 buttons, 6 padding bits, X Y Z Rz (8-bit, Y/Rz grow downwards), 4-bit hat, 4 padding bits
    _genericBytes() {
      const b = this.state.buttons, s = this.state.sticks;
      let bits = 0;
      ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'minus', 'plus'].forEach((n, i) => { if (b[n]) bits |= 1 << i; });
      const enc = v => clamp(Math.round(128 + v * 127), 0, 255);
      return [bits & 0xff, (bits >> 8) & 0x03, enc(s.left.x), enc(-s.left.y), enc(s.right.x), enc(-s.right.y), hatOf(b) & 0x0f];
    }
  }

  H.add = (kind = 'pro') => { const d = new FakeHidDevice(kind); H.devices.push(d); return d; };
  H.setButtons = (device, map) => { Object.assign(device.state.buttons, map || {}); };
  H.setStick = (device, which, x, y) => { device.state.sticks[which === 'right' ? 'right' : 'left'] = { x: clamp(+x || 0, -1, 1), y: clamp(+y || 0, -1, 1) }; };

  const hid = {
    getDevices: () => Promise.resolve(H.allowed.slice()),
    requestDevice: (opts) => {
      H.lastFilters = opts && opts.filters ? JSON.parse(JSON.stringify(opts.filters)) : null;
      if (H.requestError) return Promise.reject(new DOMException(H.requestError.message || 'blocked', H.requestError.name || 'SecurityError'));
      const r = H.nextRequest.slice();
      H.nextRequest = [];
      for (const d of r) if (!H.allowed.includes(d)) H.allowed.push(d);
      return Promise.resolve(r);
    },
    addEventListener: (type, fn) => { (H._ls[type] = H._ls[type] || []).push(fn); },
    removeEventListener: (type, fn) => { const l = H._ls[type]; if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } },
    onconnect: null,
    ondisconnect: null,
  };
  const dispatch = (type, device) => {
    const ev = { type, device };
    try { if (typeof hid['on' + type] === 'function') hid['on' + type](ev); } catch (e) { /* ignore */ }
    for (const fn of (H._ls[type] || []).slice()) { try { fn(ev); } catch (e) { /* ignore */ } }
  };
  H.emitConnect = (device) => { if (!H.allowed.includes(device)) H.allowed.push(device); dispatch('connect', device); };
  H.emitDisconnect = (device) => { device.close(); H.allowed = H.allowed.filter(d => d !== device); dispatch('disconnect', device); };

  try { Object.defineProperty(Navigator.prototype, 'hid', { get: () => hid, configurable: true }); }
  catch (e) { try { Object.defineProperty(navigator, 'hid', { value: hid, configurable: true }); } catch (e2) { /* ignore */ } }
  window.__fakeHid = H;
})();
