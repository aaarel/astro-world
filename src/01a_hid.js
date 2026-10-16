// ───────────────────────────────────────────────────────────────────────────
// 01a_hid.js — HidPads: WebHID driver for Switch Pro-style controllers (and
// generic HID gamepads) presented as gamepad-like objects that Input merges
// with navigator.getGamepads(). GameFile: "save the game file" helper for
// hosts that block WebHID inside their iframe.
// ───────────────────────────────────────────────────────────────────────────

const HID_NINTENDO_VENDOR = 0x057e;
const HID_FILTERS = [{ vendorId: HID_NINTENDO_VENDOR }, { usagePage: 1, usage: 5 }, { usagePage: 1, usage: 4 }];
const HID_NEUTRAL_RUMBLE = [0x00, 0x01, 0x40, 0x40];
const HID_STD_BUTTONS = 18;
const HID_HAT_NEUTRAL = 9 / 7; // Chrome reports an idle hat axis as 1.2857

const hidHex = (n, w = 2) => (n >>> 0).toString(16).padStart(w, '0');
const hidSleep = ms => new Promise(r => setTimeout(r, ms));

// Amplitude 0..1 → the four HD-rumble bytes of one actuator (320 Hz high band,
// 160 Hz low band), following the public Switch reverse-engineering notes.
function hidRumbleBytes(amp) {
  amp = Math.max(0, Math.min(1, +amp || 0));
  if (amp <= 0.004) return HID_NEUTRAL_RUMBLE.slice();
  let enc;
  if (amp > 0.23) enc = Math.round(Math.log2(amp * 8.7) * 32);
  else if (amp > 0.12) enc = Math.round(Math.log2(amp * 17) * 16);
  else enc = Math.round((amp / 0.12) * 16);
  enc = Math.max(1, Math.min(100, enc));
  const hf = 0x0100, lf = 0x40;
  const hfAmp = enc * 2;                                             // 0x02..0xc8
  const lfAmp = ((enc & 1) ? 0x8000 : 0) | ((enc >> 1) + 0x40);      // 0x0040..0x807f
  return [hf & 0xff, (hfAmp + (hf >> 8)) & 0xff, (lf + ((lfAmp >> 8) & 0xff)) & 0xff, lfAmp & 0xff];
}

// One opened HID device, presented as a gamepad-like object (this.pad).
class HidDev {
  constructor(driver, device, n) {
    this.driver = driver;
    this.device = device;
    this.n = n;
    this.vendorId = device.vendorId | 0;
    this.productId = device.productId | 0;
    this.name = String(device.productName || 'HID device');
    this.nintendo = HidPads.isNintendo(device);
    this.mode = this.nintendo ? 'init' : 'generic'; // 'init' | 'simple' | 'full' | 'generic'
    this.reports = 0;
    this.battery = null;
    this.lastBytes = [];
    this.error = null;
    this.alive = true;
    this.opened = false;
    this.attempts = 0;
    this.counter = 0;                 // global packet number (0..15) shared by subcommands and rumble
    this.queue = Promise.resolve();   // sendReport calls are strictly sequential
    this.stick = { full: [null, null, null, null], simple: [null, null, null, null] };
    this.layout = this.nintendo ? null : HidDev.parseLayout(device);
    const nb = this.nintendo ? HID_STD_BUTTONS : Math.max(1, this.layout.buttons);
    const na = this.nintendo ? 4 : this.layout.axes.length;
    this.pad = {
      id: `${this.name} (Vendor: ${hidHex(this.vendorId, 4)} Product: ${hidHex(this.productId, 4)}) [hid]`,
      index: 100 + n,
      mapping: this.nintendo ? 'standard' : '',
      connected: true,
      timestamp: 0,
      hid: true,
      buttons: Array.from({ length: nb }, () => ({ pressed: false, touched: false, value: 0 })),
      axes: Array.from({ length: na }, (_, i) => (!this.nintendo && i === this.layout.hat ? HID_HAT_NEUTRAL : 0)),
      vibrationActuator: this.nintendo ? { type: 'dual-rumble', playEffect: (type, params) => this.rumble(params || {}) } : null,
    };
    this._onReport = e => this.onReport(e);
  }

  async start() {
    try {
      this.device.addEventListener('inputreport', this._onReport);
      if (!this.device.opened) await this.device.open();
      this.opened = true;
    } catch (e) {
      this.error = String((e && e.message) || e);
      this.driver._changed();
      return;
    }
    this.driver._changed();
    if (this.nintendo) await this.initNintendo();
  }

  stop() {
    this.alive = false;
    this.pad.connected = false;
    clearTimeout(this._rumbleOff);
    try { this.device.removeEventListener('inputreport', this._onReport); } catch (e) { /* ignore */ }
    try { if (this.device.opened) Promise.resolve(this.device.close()).catch(() => {}); } catch (e) { /* ignore */ }
  }

  hasReport(kind, id) { return HidPads.reportIds(this.device, kind).includes(id); }

  // queued, never-overlapping, never-throwing sendReport
  send(reportId, bytes) {
    const run = () => {
      if (!this.alive) return Promise.resolve();
      try {
        return Promise.resolve(this.device.sendReport(reportId, new Uint8Array(bytes))).catch(e => { this.error = String((e && e.message) || e); });
      } catch (e) { this.error = String((e && e.message) || e); return Promise.resolve(); }
    };
    this.queue = this.queue.then(run, run);
    return this.queue;
  }

  // output report 0x01: packet counter, neutral rumble ×2, subcommand, arguments
  sub(cmd, args) {
    return this.send(0x01, [this.counter++ & 0x0f, 0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40, cmd, ...args]);
  }

  async initNintendo() {
    if (this.hasReport('output', 0x80)) { // USB: handshake, baud rate, handshake, HID-only mode
      for (const b of [0x02, 0x03, 0x02, 0x04]) {
        if (!this.alive) return;
        await this.send(0x80, [b]);
        await hidSleep(60);
      }
    }
    while (this.attempts < 5 && this.alive && this.mode !== 'full') {
      this.attempts++;
      await this.sub(0x03, [0x30]); // full input report mode
      await this.sub(0x30, [0x01]); // player LED 1
      await this.sub(0x48, [0x01]); // enable rumble
      await hidSleep(250);
    }
  }

  onReport(e) {
    if (!this.alive || !e || !e.data) return;
    const dv = e.data;
    const b = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
    const id = e.reportId | 0;
    this.reports++;
    const lb = [hidHex(id)];
    for (let i = 0; i < b.length && lb.length < 12; i++) lb.push(hidHex(b[i]));
    this.lastBytes = lb;
    if (this.nintendo) {
      if (id === 0x30) {
        if (this.mode !== 'full') { this.mode = 'full'; this.driver._changed(); }
        this.parseFull(b);
      } else if (id === 0x21) {
        this.parseFull(b); // subcommand reply: same leading layout as 0x30
      } else if (id === 0x3f) {
        if (this.mode === 'init') { this.mode = 'simple'; this.driver._changed(); }
        if (this.mode !== 'full') this.parseSimple(b);
      } else return;
    } else {
      this.parseGeneric(id, b);
    }
    this.pad.timestamp = performance.now();
  }

  setBtn(i, on) {
    const bt = this.pad.buttons[i];
    if (!bt) return;
    const p = !!on;
    bt.pressed = p; bt.touched = p; bt.value = p ? 1 : 0;
  }

  // centre from the first sample, reach expands as the stick moves; output -1..1
  norm(table, i, raw, reach0) {
    let c = table[i];
    if (!c) c = table[i] = { c: raw, reach: reach0 };
    const d = raw - c.c, ad = Math.abs(d);
    if (ad > c.reach) c.reach = ad;
    return Math.max(-1, Math.min(1, d / c.reach));
  }

  // 0x30 full report (data after the report id)
  parseFull(b) {
    if (b.length < 11) return;
    const r = b[2], s = b[3], l = b[4];
    this.setBtn(0, r & 0x04); this.setBtn(1, r & 0x08); this.setBtn(2, r & 0x01); this.setBtn(3, r & 0x02);
    this.setBtn(4, l & 0x40); this.setBtn(5, r & 0x40); this.setBtn(6, l & 0x80); this.setBtn(7, r & 0x80);
    this.setBtn(8, s & 0x01); this.setBtn(9, s & 0x02); this.setBtn(10, s & 0x08); this.setBtn(11, s & 0x04);
    this.setBtn(12, l & 0x02); this.setBtn(13, l & 0x01); this.setBtn(14, l & 0x08); this.setBtn(15, l & 0x04);
    this.setBtn(16, s & 0x10); this.setBtn(17, s & 0x20);
    this.battery = b[1] >> 4;
    const lx = b[5] | ((b[6] & 0x0f) << 8), ly = (b[6] >> 4) | (b[7] << 4);
    const rx = b[8] | ((b[9] & 0x0f) << 8), ry = (b[9] >> 4) | (b[10] << 4);
    const st = this.stick.full, A = this.pad.axes;
    A[0] = this.norm(st, 0, lx, 1200); A[1] = -this.norm(st, 1, ly, 1200);
    A[2] = this.norm(st, 2, rx, 1200); A[3] = -this.norm(st, 3, ry, 1200);
  }

  // 0x3F simple report (Bluetooth default until full mode is enabled)
  parseSimple(b) {
    if (b.length < 3) return;
    const b0 = b[0], b1 = b[1], hat = b[2];
    this.setBtn(0, b0 & 0x01); this.setBtn(1, b0 & 0x02); this.setBtn(2, b0 & 0x04); this.setBtn(3, b0 & 0x08);
    this.setBtn(4, b0 & 0x10); this.setBtn(5, b0 & 0x20); this.setBtn(6, b0 & 0x40); this.setBtn(7, b0 & 0x80);
    this.setBtn(8, b1 & 0x01); this.setBtn(9, b1 & 0x02); this.setBtn(10, b1 & 0x04); this.setBtn(11, b1 & 0x08);
    this.setBtn(16, b1 & 0x10); this.setBtn(17, b1 & 0x20);
    const h = hat <= 7 ? hat : -1; // 0 = up, clockwise, 8 = neutral
    this.setBtn(12, h === 7 || h === 0 || h === 1);
    this.setBtn(15, h >= 1 && h <= 3);
    this.setBtn(13, h >= 3 && h <= 5);
    this.setBtn(14, h >= 5 && h <= 7);
    if (b.length >= 11) {
      const u16 = i => b[i] | (b[i + 1] << 8);
      const st = this.stick.simple, A = this.pad.axes;
      A[0] = this.norm(st, 0, u16(3), 32767); A[1] = -this.norm(st, 1, u16(5), 32767);
      A[2] = this.norm(st, 2, u16(7), 32767); A[3] = -this.norm(st, 3, u16(9), 32767);
    }
  }

  // Generic HID gamepad: read the fields the report descriptor declares.
  static parseLayout(device) {
    const reports = new window.Map(); // reportId -> [{kind, index, bit, size, min, max}]
    const axes = [];                  // axis usages in order of appearance
    let buttons = 0, hasHat = false;
    const walk = (col) => {
      for (const rep of col.inputReports || []) {
        const id = rep.reportId | 0;
        const fields = reports.get(id) || [];
        let bit = 0;
        for (const it of rep.items || []) {
          const size = it.reportSize | 0, count = it.reportCount | 0;
          if (!it.isConstant && size > 0 && count > 0) {
            for (let i = 0; i < count; i++) {
              let u = null;
              if (it.isRange) u = (it.usageMinimum >>> 0) + i;
              else if (it.usages && it.usages.length) u = it.usages[Math.min(i, it.usages.length - 1)];
              if (u == null) continue;
              const page = it.usagePage != null ? it.usagePage : (u >>> 16), uid = u & 0xffff;
              const f = { bit: bit + i * size, size, min: it.logicalMinimum | 0, max: it.logicalMaximum | 0 };
              if (page === 9) {
                f.kind = 'button'; f.index = uid - 1;
                if (f.index >= 0 && f.index < 64) { fields.push(f); buttons = Math.max(buttons, f.index + 1); }
              } else if (page === 1 && uid >= 0x30 && uid <= 0x35) {
                f.kind = 'axis';
                let ai = axes.indexOf(uid);
                if (ai < 0) { ai = axes.length; axes.push(uid); }
                f.index = ai; fields.push(f);
              } else if (page === 1 && uid === 0x39) {
                f.kind = 'hat'; hasHat = true; fields.push(f);
              }
            }
          }
          bit += size * count;
        }
        reports.set(id, fields);
      }
      for (const ch of col.children || []) walk(ch);
    };
    try { for (const col of device.collections || []) walk(col); } catch (e) { /* malformed descriptor */ }
    const hat = hasHat ? axes.length : -1;
    for (const fields of reports.values()) for (const f of fields) if (f.kind === 'hat') f.index = hat;
    return { reports, buttons, axes: hasHat ? axes.concat([0x39]) : axes, hat };
  }

  parseGeneric(id, b) {
    const L = this.layout;
    let fields = L.reports.get(id);
    if (!fields && L.reports.size === 1) fields = L.reports.values().next().value;
    if (!fields) return;
    const bits = (off, size) => {
      let v = 0;
      for (let i = 0; i < size; i++) { const o = off + i; if ((b[o >> 3] >> (o & 7)) & 1) v |= 1 << i; }
      return v >>> 0;
    };
    const A = this.pad.axes;
    for (const f of fields) {
      let v = bits(f.bit, f.size);
      if (f.kind === 'button') { this.setBtn(f.index, v !== 0); continue; }
      if (f.min < 0 && f.size < 32 && (v & (1 << (f.size - 1)))) v -= 1 << f.size; // signed field
      if (f.kind === 'axis') {
        const span = f.max - f.min;
        A[f.index] = span > 0 ? Math.max(-1, Math.min(1, ((v - f.min) / span) * 2 - 1)) : 0;
      } else if (f.kind === 'hat') {
        const n = f.max - f.min + 1, p = v - f.min; // n positions, out of range = neutral
        A[f.index] = (n > 1 && p >= 0 && p < n) ? -1 + (p * 2) / (n - 1) : HID_HAT_NEUTRAL;
      }
    }
  }

  // HD rumble through output report 0x10 (Nintendo devices only)
  rumble({ duration = 120, strongMagnitude = 0.5, weakMagnitude = 0.5 } = {}) {
    if (!this.nintendo || !this.alive) return Promise.resolve('complete');
    try {
      const data = [this.counter++ & 0x0f, ...hidRumbleBytes(strongMagnitude), ...hidRumbleBytes(weakMagnitude)];
      this.send(0x10, data);
      clearTimeout(this._rumbleOff);
      this._rumbleOff = setTimeout(() => this.send(0x10, [this.counter++ & 0x0f, ...HID_NEUTRAL_RUMBLE, ...HID_NEUTRAL_RUMBLE]), Math.max(10, duration | 0));
    } catch (e) { /* ignore */ }
    return Promise.resolve('complete');
  }

  info() {
    return {
      index: this.pad.index, name: this.name, vendorId: this.vendorId, productId: this.productId, nintendo: this.nintendo,
      mode: this.mode, reports: this.reports, battery: this.battery, lastBytes: this.lastBytes.slice(), opened: this.opened, error: this.error,
    };
  }
}

class HidPads {
  // shared instance (Input uses it; HidPads.request() works from any click handler)
  static get() {
    if (HidPads._shared === undefined) {
      try { HidPads._shared = new HidPads(); } catch (e) { HidPads._shared = null; }
    }
    return HidPads._shared;
  }
  static request() {
    const h = HidPads.get();
    return h ? h.request() : Promise.resolve(false);
  }
  static reportIds(device, kind) {
    const ids = [];
    const walk = c => { for (const r of c[kind + 'Reports'] || []) ids.push(r.reportId | 0); for (const ch of c.children || []) walk(ch); };
    try { for (const c of device.collections || []) walk(c); } catch (e) { /* ignore */ }
    return ids;
  }
  static isNintendo(device) {
    if (!device) return false;
    if ((device.vendorId | 0) === HID_NINTENDO_VENDOR) return true;
    if (/pro controller|joy-?con|switch/i.test(String(device.productName || ''))) return true;
    const out = HidPads.reportIds(device, 'output'), inp = HidPads.reportIds(device, 'input');
    return out.includes(0x01) && (inp.includes(0x30) || inp.includes(0x3f));
  }

  constructor() {
    this.devices = [];
    this.n = 0;
    this.available = false;
    this.blocked = false;
    this.error = null;
    this.onChange = null;
    this.version = 0;
    let hid = null;
    try { hid = navigator.hid || null; } catch (e) { hid = null; }
    this.available = !!hid;
    // permissions policy: a cross-origin frame without allow="hid" cannot use WebHID
    try {
      const fp = document.featurePolicy || document.permissionsPolicy;
      if (fp && typeof fp.allowsFeature === 'function' && fp.allowsFeature('hid') === false) this.blocked = true;
    } catch (e) { /* ignore */ }
    if (!this.available && ENV.crossOriginFrame) this.blocked = true;
    if (hid) {
      try {
        hid.addEventListener('connect', e => this._attach(e && e.device));
        hid.addEventListener('disconnect', e => this._detach(e && e.device));
        Promise.resolve(hid.getDevices()).then(list => { for (const d of list || []) this._attach(d); }).catch(() => {});
      } catch (e) { this.error = String((e && e.message) || e); }
    }
  }

  // must be called from a user gesture (parent click)
  async request() {
    let hid = null;
    try { hid = navigator.hid; } catch (e) { hid = null; }
    if (!hid) { if (ENV.crossOriginFrame) this.blocked = true; return false; }
    try {
      const list = await hid.requestDevice({ filters: HID_FILTERS.map(f => Object.assign({}, f)) });
      let any = false;
      for (const d of list || []) { this._attach(d); any = true; }
      return any;
    } catch (e) {
      if (e && e.name === 'SecurityError') this.blocked = true;
      this.error = String((e && e.message) || e);
      return false;
    }
  }

  _attach(device) {
    if (!device) return;
    if (this.devices.some(d => d.device === device && d.alive)) return;
    const dev = new HidDev(this, device, this.n++);
    this.devices.push(dev);
    dev.start();
    this._changed();
  }
  _detach(device) {
    for (const d of this.devices) if (d.device === device && d.alive) d.stop();
    this.devices = this.devices.filter(d => d.alive);
    this._changed();
  }
  _changed() {
    this.version++;
    try { if (typeof this.onChange === 'function') this.onChange(this); } catch (e) { /* ignore */ }
  }

  // gamepad-like objects for every opened device (Input merges them with navigator.getGamepads())
  list() {
    const out = [];
    for (const d of this.devices) if (d.alive && d.opened) out.push(d.pad);
    return out;
  }

  card() {
    const devices = this.devices.map(d => d.info());
    const main = devices.find(d => d.opened) || devices[0] || null;
    return {
      available: this.available, blocked: this.blocked, error: this.error, devices,
      mode: main ? main.mode : null, reports: main ? main.reports : 0, battery: main ? main.battery : null, lastBytes: main ? main.lastBytes : [],
    };
  }
}
HidPads._shared = undefined;

// "Save the game file": a standalone copy of this page for browsers/hosts that
// block WebHID inside an iframe. Needs the host download capability.
const GameFile = {
  CSP: "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://cdn.jsdelivr.net; media-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'",
  available() {
    try { return !!(window.claude && typeof window.claude.use === 'function'); } catch (e) { return false; }
  },
  // Rebuild the page from the untouched snapshot taken at the top of the module.
  html() {
    const snap = (typeof PAGE_SNAPSHOT !== 'undefined' && PAGE_SNAPSHOT) ? PAGE_SNAPSHOT : document.documentElement;
    const root = snap.cloneNode(true);
    for (const s of Array.from(root.querySelectorAll('script'))) if (!s.hasAttribute('data-aw')) s.remove();
    for (const n of Array.from(root.querySelectorAll('meta[http-equiv], iframe, object, embed, base'))) n.remove();
    const head = root.querySelector('head') || root;
    const meta = document.createElement('meta');
    meta.setAttribute('http-equiv', 'Content-Security-Policy');
    meta.setAttribute('content', GameFile.CSP);
    head.insertBefore(meta, head.firstChild);
    return '<!doctype html>\n' + root.outerHTML;
  },
  async save() {
    try {
      if (!GameFile.available()) return false;
      const html = GameFile.html();
      const dl = await window.claude.use('downloads');
      if (!dl || typeof dl.save !== 'function') return false;
      await dl.save({ filename: 'astro-world.html', data: new window.Blob([html], { type: 'text/html' }) });
      return true;
    } catch (e) { return false; }
  },
};
