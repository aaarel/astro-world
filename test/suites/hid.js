// @budget 60000
// WebHID driver (HidPads): request flow, Switch Pro init sequence, full/simple report
// parsing, generic descriptor parsing, rumble, reconnect on construction, card().
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('../harness');
const { t } = H;

const SRC_FILES = ['src/00_core.js', 'src/01_input.js', 'src/01a_hid.js']; // build.sh order
function buildPage() {
  const src = SRC_FILES.map(f => fs.readFileSync(path.join(H.ROOT, f), 'utf8')).join('\n');
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Astro World HID test</title></head>
<body>
<div id="tab"></div>
<script type="importmap" data-aw>{"imports":{}}</script>
<script type="module" data-aw>
const PAGE_SNAPSHOT = document.documentElement.cloneNode(true);
${src}
window.__boot = () => { window.__input = new Input(null); return true; };
window.__HidPads = HidPads;
const ACTS = ['jump', 'spin', 'pause', 'cam', 'ok', 'back', 'up', 'down', 'left', 'right'];
window.__state = () => {
  const I = window.__input, W = I.wizard;
  return {
    move: { x: I.move.x, y: I.move.y }, look: { x: I.look.x, y: I.look.y }, active: I.activeIndex, any: I.anyPressed, anyRaw: I.anyPressedRaw,
    wizard: { active: W.active, stepIndex: W.stepIndex, padIndex: W.padIndex },
    held: Object.fromEntries(ACTS.map(a => [a, I.held(a)])), pressed: Object.fromEntries(ACTS.map(a => [a, I.pressed(a)])),
  };
};
window.__poll = (n = 1) => { for (let i = 0; i < n; i++) window.__input.poll(); return window.__state(); };
window.__card = () => window.__input.hid.card();
window.__ready = true;
</script>
</body>
</html>`;
}

H.suite('hid', async (S) => {
  const html = buildPage();
  const PAGE_PATH = 'test/pages/hid-standalone.html';

  async function newPage(opts = {}) {
    const context = await S.newContext(opts.ctx || {});
    await context.route('**/test/pages/hid-standalone.html*', route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + (e.message || e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto(`http://localhost:${S.port}/${PAGE_PATH}${opts.query || ''}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 10000 });
    if (opts.boot !== false) await page.evaluate(() => window.__boot());
    return { context, page, errors, close: () => context.close() };
  }
  const noErrors = errors => t.eq(errors.length, 0, 'page errors: ' + errors.join(' | '));
  // queue a fake device for the next requestDevice() and connect it through Input
  const connect = (page, kind) => page.evaluate(async (kind) => {
    const d = window.__fakeHid.add(kind);
    window.__fakeHid.nextRequest = [d];
    window.__dev = d;
    return window.__input.connectHid();
  }, kind);
  const waitMode = (page, mode, timeout = 1500) => page.waitForFunction((mode) => window.__card().devices.some(d => d.mode === mode), mode, { timeout });

  await S.case('request(): filters, open, init subcommands in order, full mode, merged into Input', async () => {
    const P = await newPage();
    const { page } = P;
    const ok = await connect(page, 'pro');
    t.eq(ok, true, 'connectHid resolves true');
    const filters = await page.evaluate(() => window.__fakeHid.lastFilters);
    t.eq(JSON.stringify(filters), JSON.stringify([{ vendorId: 0x057e }, { usagePage: 1, usage: 5 }, { usagePage: 1, usage: 4 }]), 'the three filters');
    await waitMode(page, 'full', 1000);
    const r = await page.evaluate(() => ({
      opened: window.__dev.opened,
      subs: window.__fakeHid.sent.filter(x => x.reportId === 0x01).map(x => [x.bytes[0], x.bytes[9], x.bytes[10], x.bytes.slice(1, 9).join(',')]),
      usb: window.__fakeHid.sent.filter(x => x.reportId === 0x80).length,
      card: window.__card(),
    }));
    t.eq(r.opened, true, 'device opened');
    t.eq(r.usb, 0, 'no 0x80 handshake for a Bluetooth device');
    t.eq(JSON.stringify(r.subs.slice(0, 3).map(s => s.slice(0, 3))), JSON.stringify([[0, 0x03, 0x30], [1, 0x30, 0x01], [2, 0x48, 0x01]]), 'subcommands in order with counters');
    t.eq(r.subs[0][3], '0,1,64,64,0,1,64,64', 'neutral rumble bytes in the subcommand packet');
    t.eq(r.card.available, true); t.eq(r.card.blocked, false); t.eq(r.card.devices.length, 1); t.eq(r.card.devices[0].mode, 'full'); t.eq(r.card.mode, 'full');
    await page.waitForTimeout(400); // retries stop once full mode arrived
    const subs03 = await page.evaluate(() => window.__fakeHid.sent.filter(x => x.reportId === 0x01 && x.bytes[9] === 0x03).length);
    t.eq(subs03, 1, 'no further retries after full mode');
    const d = await page.evaluate(() => { window.__poll(2); return window.__input.diagnostics(); });
    t.eq(d.pads.length, 1); t.eq(d.pads[0].source, 'hid'); t.eq(d.pads[0].mapping, 'standard'); t.eq(d.pads[0].index, 100);
    t.includes(d.pads[0].id, 'Pro Controller (Vendor: 057e Product: 2009) [hid]'); t.eq(d.pads[0].rumble, true); t.eq(d.pads[0].calibrated, true);
    t.eq(d.verdict, 'silent', 'listed but nothing pressed yet');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('full mode: buttons, sticks and plus reach the merged Input', async () => {
    const P = await newPage();
    const { page } = P;
    await connect(page, 'pro');
    await waitMode(page, 'full', 1000);
    await page.evaluate(() => window.__poll(2));
    let s = await page.evaluate(async () => { window.__fakeHid.setButtons(window.__dev, { B: true }); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.eq(s.pressed.jump, true, 'B → jump'); t.eq(s.held.jump, true); t.eq(s.active, 100, 'HID pad active'); t.eq(s.any, true);
    s = await page.evaluate(async () => { window.__fakeHid.setButtons(window.__dev, { B: false }); window.__fakeHid.setStick(window.__dev, 'left', 0, 1); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.near(s.move.y, 1, 0.1, 'stick up → move.y ≈ +1'); t.near(s.move.x, 0, 0.05);
    s = await page.evaluate(async () => { window.__fakeHid.setStick(window.__dev, 'left', -1, 0); window.__fakeHid.setStick(window.__dev, 'right', 1, 0); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.near(s.move.x, -1, 0.1, 'stick left'); t.near(s.look.x, 1, 0.1, 'right stick → look');
    s = await page.evaluate(async () => { window.__fakeHid.setStick(window.__dev, 'left', 0, 0); window.__fakeHid.setStick(window.__dev, 'right', 0, 0); window.__fakeHid.setButtons(window.__dev, { plus: true }); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.eq(s.pressed.pause, true, '+ → pause');
    s = await page.evaluate(async () => { window.__fakeHid.setButtons(window.__dev, { plus: false, Y: true, ZR: true, up: true }); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.eq(s.pressed.spin, true, 'Y → spin'); t.eq(s.held.cam, true, 'ZR → cam'); t.eq(s.held.up, true, 'd-pad up'); t.near(s.move.y, 1, 0.001, 'd-pad moves');
    s = await page.evaluate(async () => { window.__fakeHid.setButtons(window.__dev, { Y: false, ZR: false, up: false, minus: true, home: true }); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.eq(s.pressed.back, true, 'minus → back'); t.eq(s.any, true, 'Home counts as any button');
    const batt = await page.evaluate(() => window.__card().devices[0].battery);
    t.eq(batt, 8, 'battery level parsed');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('stubborn pad stays in simple mode: 0x3F still works, retries stop after 5', async () => {
    const P = await newPage();
    const { page } = P;
    await connect(page, 'stubborn');
    await waitMode(page, 'simple', 1000);
    await page.waitForTimeout(1600);
    const r = await page.evaluate(() => ({ mode: window.__card().devices[0].mode, subs03: window.__fakeHid.sent.filter(x => x.reportId === 0x01 && x.bytes[9] === 0x03).length, total: window.__fakeHid.sent.filter(x => x.reportId === 0x01).length }));
    t.eq(r.mode, 'simple'); t.ok(r.subs03 >= 1 && r.subs03 <= 5, '0x03 retries ≤ 5: ' + r.subs03); t.eq(r.total, r.subs03 * 3, 'three subcommands per attempt');
    await page.evaluate(() => window.__poll(2));
    let s = await page.evaluate(async () => { window.__fakeHid.setButtons(window.__dev, { A: true }); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.eq(s.pressed.jump, true, 'A → jump from a 0x3F report'); t.eq(s.active, 100);
    s = await page.evaluate(async () => { window.__fakeHid.setButtons(window.__dev, { A: false, right: true }); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.eq(s.held.right, true, 'hat 2 → right held'); t.near(s.move.x, 1, 0.001, 'hat moves right');
    s = await page.evaluate(async () => { window.__fakeHid.setButtons(window.__dev, { right: false }); window.__fakeHid.setStick(window.__dev, 'left', 0, -1); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.near(s.move.y, -1, 0.1, '16-bit stick down → move.y ≈ -1');
    s = await page.evaluate(async () => { window.__fakeHid.setStick(window.__dev, 'left', 0, 0); window.__fakeHid.setButtons(window.__dev, { ZL: true }); await new Promise(r => setTimeout(r, 60)); return window.__poll(1); });
    t.eq(s.held.cam, true, 'ZL from the simple report');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('generic HID gamepad: parsed from its descriptor, mapping "" opens the wizard', async () => {
    const P = await newPage();
    const { page } = P;
    await connect(page, 'generic');
    await waitMode(page, 'generic', 1000);
    await page.waitForTimeout(80);
    let d = await page.evaluate(() => { window.__poll(2); return window.__input.diagnostics(); });
    t.eq(d.pads.length, 1); t.eq(d.pads[0].mapping, ''); t.eq(d.pads[0].source, 'hid'); t.eq(d.pads[0].calibrated, false); t.eq(d.pads[0].rumble, false);
    const pad = await page.evaluate(() => { const p = window.__input.hid.list()[0]; return { buttons: p.buttons.length, axes: p.axes.slice(), id: p.id }; });
    t.eq(pad.buttons, 10, '10 declared buttons'); t.eq(pad.axes.length, 5, 'X Y Z Rz + hat'); t.near(pad.axes[4], 1.2857, 0.001, 'idle hat axis like Chrome');
    t.includes(pad.id, 'USB Gamepad (Vendor: 1234 Product: 0001) [hid]');
    let s = await page.evaluate(async () => { window.__fakeHid.setStick(window.__dev, 'left', 1, 0); await new Promise(r => setTimeout(r, 60)); window.__poll(1); const p = window.__input.hid.list()[0]; return { axes: p.axes.slice(), st: window.__state() }; });
    t.near(s.axes[0], 1, 0.02, 'X axis from an 8-bit field'); t.eq(s.st.move.x, 0, 'no movement before calibration');
    s = await page.evaluate(async () => { window.__fakeHid.setStick(window.__dev, 'left', 0, 0); window.__fakeHid.setButtons(window.__dev, { up: true }); await new Promise(r => setTimeout(r, 60)); window.__poll(1); const p = window.__input.hid.list()[0]; return p.axes.slice(); });
    t.near(s[4], -1, 0.001, 'hat up = -1');
    s = await page.evaluate(async () => { window.__fakeHid.setButtons(window.__dev, { up: false, B: true }); await new Promise(r => setTimeout(r, 60)); window.__poll(1); const p = window.__input.hid.list()[0]; return { b0: p.buttons[0].pressed, st: window.__state() }; });
    t.eq(s.b0, true, 'button 1 → index 0'); t.eq(s.st.wizard.active, true, 'first press opens the wizard'); t.eq(s.st.wizard.padIndex, 100);
    t.eq(s.st.any, false, 'press consumed by the wizard');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('rumble: output report 0x10 with non-neutral bytes, then neutral', async () => {
    const P = await newPage();
    const { page } = P;
    await connect(page, 'pro');
    await waitMode(page, 'full', 1000);
    await page.evaluate(async () => { window.__poll(2); window.__fakeHid.setButtons(window.__dev, { B: true }); await new Promise(r => setTimeout(r, 60)); window.__poll(1); window.__fakeHid.setButtons(window.__dev, { B: false }); });
    const r = await page.evaluate(async () => {
      const before = window.__fakeHid.sent.length;
      const ok = window.__input.rumble(1, 0.5, 100);
      await new Promise(r => setTimeout(r, 20));
      const first = window.__fakeHid.sent.slice(before).find(x => x.reportId === 0x10);
      await new Promise(r => setTimeout(r, 200));
      const all = window.__fakeHid.sent.slice(before).filter(x => x.reportId === 0x10);
      return { ok, first: first && first.bytes, all: all.map(x => x.bytes) };
    });
    t.eq(r.ok, true);
    t.ok(r.first, '0x10 sent');
    t.eq(r.first.length, 9, 'counter + 8 rumble bytes');
    const neutral = [0, 1, 0x40, 0x40, 0, 1, 0x40, 0x40];
    t.ok(JSON.stringify(r.first.slice(1)) !== JSON.stringify(neutral), 'non-neutral rumble bytes: ' + r.first.slice(1).join(','));
    t.eq(r.first[2], 0xc9, 'amplitude 1 → hf_amp 0xc8 (+hf high byte)');
    t.eq(JSON.stringify(r.all[r.all.length - 1].slice(1)), JSON.stringify(neutral), 'neutral after the duration');
    const seq = await page.evaluate(() => window.__fakeHid.sent.filter(x => x.reportId === 0x10 || x.reportId === 0x01).map(x => x.bytes[0]));
    for (let i = 1; i < seq.length; i++) t.eq(seq[i], (seq[i - 1] + 1) & 0x0f, 'packet counter increments');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('getDevices(): an already-allowed device is opened on construction without a click', async () => {
    const P = await newPage({ boot: false });
    const { page } = P;
    await page.evaluate(() => { const d = window.__fakeHid.add('pro'); window.__fakeHid.allowed.push(d); window.__dev = d; window.__boot(); });
    await page.waitForFunction(() => window.__dev.opened === true, null, { timeout: 1000 });
    await waitMode(page, 'full', 1000);
    const r = await page.evaluate(() => ({ req: window.__fakeHid.lastFilters, pads: window.__input.hid.list().length }));
    t.eq(r.req, null, 'no requestDevice call'); t.eq(r.pads, 1);
    // connect / disconnect events
    const r2 = await page.evaluate(async () => {
      window.__lost = 0; window.__input.onPadLost = () => { window.__lost++; };
      window.__fakeHid.setButtons(window.__dev, { B: true }); await new Promise(r => setTimeout(r, 60)); window.__poll(1);
      const activeBefore = window.__input.activeIndex;
      window.__fakeHid.emitDisconnect(window.__dev); window.__poll(1);
      const after = window.__input.diagnostics();
      const d2 = window.__fakeHid.add('pro'); window.__fakeHid.emitConnect(d2);
      await new Promise(r => setTimeout(r, 100)); window.__poll(1);
      return { activeBefore, lost: window.__lost, padsAfter: after.pads.length, activeAfter: after.active, reconnected: window.__input.hid.list().length, index: window.__input.hid.list()[0] && window.__input.hid.list()[0].index, active2: window.__input.activeIndex };
    });
    t.eq(r2.activeBefore, 100); t.eq(r2.lost, 1, 'onPadLost on HID disconnect'); t.eq(r2.padsAfter, 0); t.eq(r2.activeAfter, -1);
    t.eq(r2.reconnected, 1, 'connect event attaches the new device'); t.eq(r2.index, 101, 'fresh index'); t.eq(r2.active2, 101, 'same id came back → active again');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('USB device (output report 0x80): handshake 02 03 02 04 before the subcommands', async () => {
    const P = await newPage();
    const { page } = P;
    const ok = await page.evaluate(async () => {
      const d = window.__fakeHid.add('pro');
      d.collections[0].outputReports.push({ reportId: 0x80, items: [] });
      window.__fakeHid.nextRequest = [d];
      window.__dev = d;
      return window.__input.connectHid();
    });
    t.eq(ok, true);
    await waitMode(page, 'full', 1500);
    const r = await page.evaluate(() => window.__fakeHid.sent.map(x => ({ id: x.reportId, b: x.bytes, at: x.at })));
    const hs = r.filter(x => x.id === 0x80);
    t.eq(JSON.stringify(hs.map(x => x.b[0])), '[2,3,2,4]', 'handshake bytes');
    for (let i = 1; i < hs.length; i++) t.ok(hs[i].at - hs[i - 1].at >= 50, 'spaced ~60 ms: ' + (hs[i].at - hs[i - 1].at));
    const firstSub = r.findIndex(x => x.id === 0x01);
    t.ok(firstSub > 3, 'subcommands come after the handshake');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('card(): mode, reports, battery, lastBytes; blocked when requestDevice throws SecurityError', async () => {
    const P = await newPage();
    const { page } = P;
    await connect(page, 'pro');
    await waitMode(page, 'full', 1000);
    await page.waitForTimeout(60);
    const c = await page.evaluate(() => window.__card());
    t.eq(c.mode, 'full'); t.gt(c.reports, 1); t.eq(c.battery, 8); t.ok(Array.isArray(c.lastBytes) && c.lastBytes.length === 12, 'up to 12 hex strings');
    t.eq(c.lastBytes[0], '30', 'report id first'); t.ok(c.lastBytes.every(h => /^[0-9a-f]{2}$/.test(h)));
    const dv = c.devices[0];
    t.eq(dv.name, 'Pro Controller'); t.eq(dv.vendorId, 0x057e); t.eq(dv.productId, 0x2009); t.eq(dv.opened, true); t.eq(dv.mode, 'full'); t.eq(dv.battery, 8); t.gt(dv.reports, 1);
    const tab = await page.evaluate(() => { const el = document.getElementById('tab'); window.__poll(1); window.__input.uiControllerTab(el); return el.textContent; });
    t.includes(tab, 'Direct connection (WebHID)'); t.includes(tab, 'mode: full'); t.includes(tab, 'battery: 100%');
    const blocked = await page.evaluate(async () => { window.__fakeHid.requestError = { name: 'SecurityError', message: 'disallowed by permissions policy' }; const ok = await window.__input.connectHid(); return { ok, card: window.__card(), d: window.__input.diagnostics() }; });
    t.eq(blocked.ok, false); t.eq(blocked.card.blocked, true); t.eq(blocked.d.hidBlocked, true);
    noErrors(P.errors);
    await P.close();
  });
}, { budget: 60000 });
