// @budget 60000
// Input subsystem: Gamepad API handling, drift, active-pad rule, wizard, keyboard,
// latched presses, menu repeat, override, diagnostics, rumble, title notes, GameFile.
// The game page is not needed: a standalone page bundles 00_core + 01_input + 01a_hid.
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
<head>
<meta charset="utf-8">
<meta http-equiv="x-dns-prefetch-control" content="off">
<title>Astro World input test</title>
<style>.hidden{display:none}</style>
</head>
<body>
<div id="notes"></div>
<div id="tab"></div>
<div id="wizard" class="hidden"></div>
<script type="importmap" data-aw>{"imports":{}}</script>
<script>window.__plainScript = true;</script>
<script type="module" data-aw>
const PAGE_SNAPSHOT = document.documentElement.cloneNode(true);
${src}
window.__boot = () => { window.__input = new Input(null); return true; };
window.__GameFile = GameFile; window.__ENV = ENV;
const ACTS = ['jump', 'spin', 'pause', 'cam', 'ok', 'back', 'up', 'down', 'left', 'right'];
window.__state = () => {
  const I = window.__input, W = I.wizard;
  return {
    move: { x: I.move.x, y: I.move.y }, look: { x: I.look.x, y: I.look.y }, active: I.activeIndex, any: I.anyPressed, anyRaw: I.anyPressedRaw,
    wizard: { active: W.active, stepIndex: W.stepIndex, padIndex: W.padIndex, key: W.steps[W.stepIndex] ? W.steps[W.stepIndex].key : null },
    held: Object.fromEntries(ACTS.map(a => [a, I.held(a)])), pressed: Object.fromEntries(ACTS.map(a => [a, I.pressed(a)])),
  };
};
window.__poll = (n = 1) => { for (let i = 0; i < n; i++) window.__input.poll(); return window.__state(); };
// poll every ~8 ms for ms milliseconds; returns the times (ms) of polls where pressed(action) was true
window.__pollFor = (ms, action) => new Promise((resolve) => {
  const hits = [], t0 = performance.now();
  const id = setInterval(() => {
    window.__input.poll();
    if (action && window.__input.pressed(action)) hits.push(Math.round(performance.now() - t0));
    if (performance.now() - t0 >= ms) { clearInterval(id); resolve(hits); }
  }, 8);
});
window.__ready = true;
</script>
</body>
</html>`;
}

H.suite('input', async (S) => {
  const html = buildPage();
  const PAGE_PATH = 'test/pages/standalone.html';

  async function newPage(opts = {}) {
    const context = await S.newContext(opts.ctx || {});
    await context.route('**/test/pages/standalone.html*', route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + (e.message || e)));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto(`http://${opts.host || 'localhost'}:${S.port}/${PAGE_PATH}${opts.query || ''}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 10000 });
    if (opts.boot !== false) await page.evaluate(() => window.__boot());
    return { context, page, errors, close: () => context.close() };
  }
  const noErrors = errors => t.eq(errors.length, 0, 'page errors: ' + errors.join(' | '));

  await S.case('standard pad: latched press, stick up, radial dead zone', async () => {
    const P = await newPage();
    const { page } = P;
    await page.evaluate(() => { window.__idx = window.__fake.addPro(); window.__poll(2); });
    const before = await page.evaluate(() => window.__state());
    t.eq(before.active, -1, 'no pad is active until one changes');
    const seq = await page.evaluate(() => {
      window.__fake.tap(window.__idx, 0);
      const out = [];
      for (let i = 0; i < 5; i++) { const s = window.__poll(1); out.push([s.pressed.jump, s.held.jump, s.any, s.active]); }
      return out;
    });
    t.eq(seq.filter(x => x[0]).length, 1, 'jump pressed exactly once over 5 polls');
    t.eq(seq[0][0], true, 'pressed on the first poll');
    t.eq(seq[0][1], true, 'held on the first poll');
    t.eq(seq[1][1], true, 'still held on the second poll');
    t.eq(seq[2][1], false, 'released afterwards');
    t.eq(seq[0][2], true, 'anyPressed on the press');
    t.eq(seq[0][3], 0, 'the pad became active');
    let s = await page.evaluate(() => { window.__fake.axis(window.__idx, 1, -1); return window.__poll(1); });
    t.near(s.move.y, 1, 0.001, 'stick up gives move.y = +1');
    t.eq(s.held.up, true, 'menu up held');
    s = await page.evaluate(() => { window.__fake.axis(window.__idx, 1, 0); window.__fake.axis(window.__idx, 0, 0.6); return window.__poll(1); });
    t.near(s.move.x, 0.4667, 0.005, 'radial dead zone rescale (0.6-0.25)/0.75');
    t.eq(s.move.y, 0, 'no y');
    s = await page.evaluate(() => { window.__fake.axis(window.__idx, 0, 0.1); return window.__poll(3); });
    t.eq(s.move.x, 0, 'inside the dead zone → exactly 0');
    s = await page.evaluate(() => { window.__fake.axis(window.__idx, 0, 0); window.__fake.press(window.__idx, 9); return window.__poll(1); });
    t.eq(s.pressed.pause, true, 'plus = pause');
    t.eq(s.pressed.ok, false, 'plus is not ok');
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 9, false); window.__fake.press(window.__idx, 6); return window.__poll(1); });
    t.eq(s.pressed.cam, true, 'ZL = cam');
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 6, false); window.__fake.press(window.__idx, 2); return window.__poll(1); });
    t.eq(s.pressed.spin, true, 'Y = spin');
    t.eq(s.pressed.ok, true, 'face button = ok');
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 2, false); window.__fake.press(window.__idx, 8); return window.__poll(1); });
    t.eq(s.pressed.back, true, 'minus = back');
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 8, false); window.__fake.press(window.__idx, 14); return window.__poll(1); });
    t.near(s.move.x, -1, 0.001, 'd-pad left moves');
    t.eq(s.pressed.left, true, 'd-pad left is a menu press');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('drift: resting offset is learned and removed', async () => {
    const P = await newPage();
    const { page } = P;
    await page.evaluate(() => { window.__idx = window.__fake.addPro({ axesInit: [0.12, 0, 0, 0] }); window.__fake.tap(window.__idx, 0); window.__poll(3); });
    await page.evaluate(() => window.__pollFor(650));
    let s = await page.evaluate(() => window.__poll(1));
    t.eq(s.active, 0, 'pad active');
    t.eq(s.move.x, 0, 'resting offset gives no movement');
    s = await page.evaluate(() => { window.__fake.axis(window.__idx, 0, 0.9); return window.__poll(1); });
    t.near(s.move.x, 0.7067, 0.02, 'rest 0.12 removed before the dead zone');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('phantom pad with axes pinned at -1 never moves Leo', async () => {
    const P = await newPage();
    const { page } = P;
    await page.evaluate(() => { window.__ph = window.__fake.addPhantom(); window.__idx = window.__fake.addPro(); });
    await page.evaluate(() => window.__pollFor(120));
    let s = await page.evaluate(() => window.__poll(5));
    t.eq(s.active, -1, 'nothing active yet');
    t.eq(s.move.x, 0); t.eq(s.move.y, 0);
    s = await page.evaluate(() => { window.__fake.tap(window.__idx, 1); window.__poll(3); window.__fake.axis(window.__idx, 0, 1); return window.__poll(1); });
    t.eq(s.active, 1, 'the real pad became active');
    t.near(s.move.x, 1, 0.001, 'its stick moves Leo');
    const d = await page.evaluate(() => window.__input.diagnostics());
    const ph = d.pads.find(p => p.index === 0);
    t.ok(ph, 'phantom is listed');
    t.eq(ph.everChanged, false, 'phantom never changed');
    t.eq(ph.lastInputAgo, null, 'phantom never produced input');
    t.eq(d.verdict, 'ok');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('active pad = the one that most recently changed', async () => {
    const P = await newPage();
    const { page } = P;
    await page.evaluate(() => { window.__a = window.__fake.addPro(); window.__b = window.__fake.addPro({ id: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)' }); window.__poll(2); });
    let s = await page.evaluate(() => { window.__fake.tap(window.__b, 0); return window.__poll(1); });
    t.eq(s.active, 1, 'press on pad 1 → active 1');
    s = await page.evaluate(() => { window.__poll(2); window.__fake.axis(window.__b, 0, 1); return window.__poll(1); });
    t.eq(s.active, 1); t.near(s.move.x, 1, 0.001, 'pad 1 stick moves');
    s = await page.evaluate(() => { window.__poll(3); window.__fake.tap(window.__a, 0); return window.__poll(1); });
    t.eq(s.active, 0, 'press on pad 0 while pad 1 holds its stick steady → active 0');
    t.eq(s.move.x, 0, 'pad 1 stick ignored now');
    s = await page.evaluate(() => window.__poll(10));
    t.eq(s.active, 0, 'steady stick keeps pad 0 active');
    t.eq(s.move.x, 0);
    s = await page.evaluate(() => { window.__fake.axis(window.__b, 0, 0.8); return window.__poll(1); });
    t.eq(s.active, 1, 'pad 1 stick changed by more than 0.05 → active again');
    t.near(s.move.x, (0.8 - 0.25) / 0.75, 0.005);
    // disconnect the active pad → onPadLost; press on the other → onPadBack
    s = await page.evaluate(() => {
      window.__lost = 0; window.__back = 0;
      window.__input.onPadLost = () => { window.__lost++; };
      window.__input.onPadBack = () => { window.__back++; };
      window.__fake.remove(window.__b);
      window.__poll(1);
      return { lost: window.__lost, back: window.__back, st: window.__state() };
    });
    t.eq(s.lost, 1, 'onPadLost called'); t.eq(s.st.active, -1, 'no active pad');
    s = await page.evaluate(() => { window.__fake.tap(window.__a, 3); window.__poll(1); return { lost: window.__lost, back: window.__back, st: window.__state() }; });
    t.eq(s.back, 1, 'onPadBack called on a press'); t.eq(s.st.active, 0);
    noErrors(P.errors);
    await P.close();
  });

  await S.case('unknown layout: wizard on first press, calibration saved and used', async () => {
    const P = await newPage();
    const { page } = P;
    await page.evaluate(() => { window.__idx = window.__fake.addOdd(); window.__changes = 0; window.__input.onWizardChange = () => { window.__changes++; }; window.__poll(2); });
    let s = await page.evaluate(() => { window.__fake.press(window.__idx, 5); return window.__poll(1); });
    t.eq(s.wizard.active, true, 'wizard opened on the first press');
    t.eq(s.wizard.padIndex, 0); t.eq(s.wizard.key, 'neutral');
    t.eq(s.any, false, 'the press was consumed by the wizard');
    t.eq(s.anyRaw, true, 'but anyPressedRaw sees it');
    t.eq(s.pressed.jump, false, 'no action from an uncalibrated pad');
    // wizard UI renders
    const wiz = await page.evaluate(() => { window.__input.uiWizard(document.getElementById('wizard')); const w = document.getElementById('wizard'); return { step: w.querySelector('.wiz-step').textContent, dots: w.querySelectorAll('.wiz-progress i').length, skip: !!w.querySelector('button.parent-btn.warn'), cancel: [...w.querySelectorAll('button')].some(b => b.textContent === 'Cancel') }; });
    t.includes(wiz.step, 'Let go'); t.eq(wiz.dots, 13); t.eq(wiz.skip, false, 'no skip on a required step'); t.eq(wiz.cancel, true);
    await page.evaluate(() => { window.__fake.press(window.__idx, 5, false); });
    await page.evaluate(() => window.__pollFor(1200));
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.wizard.key, 'moveRight', 'auto-advanced after 1 s of quiet');
    s = await page.evaluate(() => { window.__fake.axis(window.__idx, 0, 1); window.__poll(2); window.__fake.axis(window.__idx, 0, 0); return window.__poll(2); });
    t.eq(s.wizard.key, 'moveDown');
    s = await page.evaluate(() => { window.__fake.axis(window.__idx, 1, 1); window.__poll(2); window.__fake.axis(window.__idx, 1, 0); return window.__poll(2); });
    t.eq(s.wizard.key, 'jump');
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 5); window.__poll(1); window.__fake.press(window.__idx, 5, false); return window.__poll(1); });
    t.eq(s.wizard.key, 'jump2');
    const wiz2 = await page.evaluate(() => { window.__input.uiWizard(document.getElementById('wizard')); return !!document.getElementById('wizard').querySelector('button.parent-btn.warn'); });
    t.eq(wiz2, true, 'skip button on an optional step');
    s = await page.evaluate(() => { window.__input.wizard.skip(); return window.__poll(1); });
    t.eq(s.wizard.key, 'spin');
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 6); window.__poll(1); window.__fake.press(window.__idx, 6, false); return window.__poll(1); });
    t.eq(s.wizard.key, 'spin2');
    await page.keyboard.press('Enter'); // keyboard Enter skips an optional step
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.wizard.key, 'pause');
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 9); window.__poll(1); window.__fake.press(window.__idx, 9, false); return window.__poll(1); });
    t.eq(s.wizard.key, 'up');
    s = await page.evaluate(() => { for (let i = 0; i < 4; i++) window.__input.wizard.skip(); return window.__poll(1); });
    t.eq(s.wizard.key, 'lookRight');
    s = await page.evaluate(() => { window.__input.wizard.skip(); return window.__poll(1); });
    t.eq(s.wizard.active, false, 'wizard finished');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('astroworld.calib')));
    const id = 'Generic USB Joystick (Vendor: 0079 Product: 0006)';
    t.ok(saved && saved[id], 'calibration saved under the pad id');
    t.eq(JSON.stringify(saved[id].moveX), JSON.stringify({ axis: 0, sign: 1 }));
    t.eq(JSON.stringify(saved[id].moveY), JSON.stringify({ axis: 1, sign: -1 }));
    t.eq(JSON.stringify(saved[id].buttons.jump), '[5]'); t.eq(JSON.stringify(saved[id].buttons.spin), '[6]'); t.eq(JSON.stringify(saved[id].buttons.pause), '[9]');
    const changes = await page.evaluate(() => window.__changes);
    t.gt(changes, 10, 'onWizardChange fired per step');
    // now the pad works
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 5); return window.__poll(1); });
    t.eq(s.pressed.jump, true, 'button 5 is jump now');
    t.eq(s.any, true);
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.pressed.jump, false); t.eq(s.held.jump, true);
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 5, false); window.__fake.axis(window.__idx, 1, 1); return window.__poll(1); });
    t.near(s.move.y, -1, 0.001, 'axis 1 = +1 is DOWN');
    s = await page.evaluate(() => { window.__fake.axis(window.__idx, 1, 0); window.__poll(1); window.__fake.axis(window.__idx, 6, 1.2857); return window.__poll(2); });
    t.eq(s.move.x, 0); t.eq(s.move.y, 0, 'the hat axis at 1.2857 never moves');
    const d = await page.evaluate(() => window.__input.diagnostics());
    t.eq(d.pads[0].calibrated, true);
    // forget → uncalibrated again → the next press re-offers the wizard, no actions
    s = await page.evaluate(() => { window.__input.forgetCalibration(); return { ls: localStorage.getItem('astroworld.calib'), calibrated: window.__input.diagnostics().pads[0].calibrated }; });
    t.ok(!s.ls || !JSON.parse(s.ls)[id], 'calibration cleared from storage');
    t.eq(s.calibrated, false);
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 5); return window.__poll(1); });
    t.eq(s.pressed.jump, false, 'no jump without calibration');
    t.eq(s.wizard.active, true, 'wizard offered again');
    await page.keyboard.press('Escape');
    s = await page.evaluate(() => { window.__fake.press(window.__idx, 5, false); window.__poll(1); window.__fake.press(window.__idx, 5); return window.__poll(1); });
    t.eq(s.wizard.active, false, 'Esc cancelled the wizard');
    t.eq(s.any, true, 'an uncalibrated pad still counts as "press any button"');
    t.eq(s.pressed.jump, false);
    noErrors(P.errors);
    await P.close();
  });

  await S.case('keyboard: latched keydown, held, move, look', async () => {
    const P = await newPage();
    const { page } = P;
    await page.keyboard.down('Space');
    let s = await page.evaluate(() => window.__poll(1));
    t.eq(s.pressed.jump, true, 'Space → jump pressed'); t.eq(s.held.jump, true);
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.pressed.jump, false, 'only once'); t.eq(s.held.jump, true, 'still held');
    await page.keyboard.up('Space');
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.held.jump, false);
    await page.keyboard.press('Space'); // down+up between polls
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.pressed.jump, true, 'a tap between polls is never lost'); t.eq(s.held.jump, false);
    await page.keyboard.down('KeyW'); await page.keyboard.down('KeyD');
    s = await page.evaluate(() => window.__poll(1));
    t.near(s.move.x, Math.SQRT1_2, 0.001); t.near(s.move.y, Math.SQRT1_2, 0.001, 'WASD diagonal normalised');
    t.eq(s.pressed.up, true); t.eq(s.pressed.right, true);
    await page.keyboard.up('KeyW'); await page.keyboard.up('KeyD');
    await page.keyboard.down('KeyQ');
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.look.x, -1, 'Q looks left');
    await page.keyboard.up('KeyQ');
    await page.keyboard.press('Enter');
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.pressed.ok, true, 'Enter = ok'); t.eq(s.pressed.pause, true, 'Enter = pause'); t.eq(s.any, true, 'Enter = any');
    await page.keyboard.press('KeyJ');
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.pressed.spin, true, 'J = spin');
    await page.keyboard.press('Backspace');
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.pressed.back, true, 'Backspace = back');
    await page.keyboard.press('KeyP');
    const parent = await page.evaluate(() => { window.__input.poll(); return window.__input.pressed('parent'); });
    t.eq(parent, true, 'P = parent menu');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('menu auto-repeat: now, after 0.5 s, then every 0.35 s', async () => {
    const P = await newPage();
    const { page } = P;
    await page.evaluate(() => { window.__idx = window.__fake.addPro(); window.__poll(2); window.__fake.axis(window.__idx, 1, -1); });
    const hits = await page.evaluate(() => window.__pollFor(1350, 'up'));
    t.ok(hits.length >= 3, 'got repeats: ' + JSON.stringify(hits));
    t.lt(hits[0], 40, 'first press on the first poll');
    t.ok(hits[1] >= 480 && hits[1] <= 620, 'second after ~0.5 s: ' + hits[1]);
    for (let i = 2; i < hits.length; i++) t.ok(hits[i] - hits[i - 1] >= 300 && hits[i] - hits[i - 1] <= 440, `repeat gap ${i}: ${hits[i] - hits[i - 1]}`);
    const s = await page.evaluate(() => { window.__fake.axis(window.__idx, 1, 0); window.__poll(1); window.__fake.axis(window.__idx, 1, -1); return window.__poll(1); });
    t.eq(s.pressed.up, true, 'release + push again = new press');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('override replaces pads and keyboard, no spurious presses when cleared', async () => {
    const P = await newPage();
    const { page } = P;
    let s = await page.evaluate(() => { window.__input.override = { move: { x: 1, y: 0 }, held: { jump: true } }; return window.__poll(1); });
    t.eq(s.pressed.jump, true, 'edge from override held'); t.eq(s.held.jump, true); t.eq(s.move.x, 1); t.eq(s.any, true);
    s = await page.evaluate(() => window.__poll(1));
    t.eq(s.pressed.jump, false, 'once'); t.eq(s.held.jump, true);
    s = await page.evaluate(() => { window.__input.override = null; return window.__poll(3); });
    t.eq(s.pressed.jump, false, 'no spurious press'); t.eq(s.held.jump, false); t.eq(s.move.x, 0);
    // a real pad is ignored while the override is set
    s = await page.evaluate(() => { window.__idx = window.__fake.addPro(); window.__poll(1); window.__input.override = { move: { x: 0, y: 0 }, held: {} }; window.__fake.press(window.__idx, 0); return window.__poll(1); });
    t.eq(s.pressed.jump, false, 'pad press ignored under override'); t.eq(s.active, 0, 'but the pad still becomes active');
    s = await page.evaluate(() => { window.__input.override = null; return window.__poll(1); });
    t.eq(s.pressed.jump, false, 'held pad button does not fire when the override ends'); t.eq(s.held.jump, true);
    noErrors(P.errors);
    await P.close();
  });

  await S.case('diagnostics: none → silent → ok, and blocked', async () => {
    const P = await newPage();
    const { page } = P;
    let d = await page.evaluate(() => { window.__poll(1); return window.__input.diagnostics(); });
    t.eq(d.verdict, 'none'); t.eq(d.browser, 'Chrome'); t.eq(d.inFrame, false); t.eq(d.hidAvailable, true); t.eq(d.hidBlocked, false);
    d = await page.evaluate(() => { window.__idx = window.__fake.addPro(); window.__poll(2); return window.__input.diagnostics(); });
    t.eq(d.verdict, 'silent'); t.eq(d.pads.length, 1); t.eq(d.pads[0].source, 'gamepad'); t.eq(d.pads[0].standard, true); t.eq(d.pads[0].calibrated, true); t.eq(d.pads[0].rumble, true); t.eq(d.pads[0].active, false);
    d = await page.evaluate(() => { window.__fake.tap(window.__idx, 0); window.__poll(1); return window.__input.diagnostics(); });
    t.eq(d.verdict, 'ok'); t.eq(d.pads[0].active, true); t.ok(d.pads[0].lastInputAgo !== null && d.pads[0].lastInputAgo < 1);
    // controller tab renders and updates without rebuilding
    const tab = await page.evaluate(() => {
      const c = document.getElementById('tab');
      window.__input.uiControllerTab(c);
      const first = c.querySelector('.verdict');
      window.__fake.axis(window.__idx, 0, 1); window.__poll(1);
      window.__input.uiControllerTab(c);
      return { verdict: first.className, sameNode: first === c.querySelector('.verdict'), text: first.textContent, cards: c.querySelectorAll('.pad-card').length, active: c.querySelectorAll('.pad-card.active').length, dotLeft: c.querySelector('.stick-dot').style.left, buttons: [...c.querySelectorAll('button.btn')].map(b => b.textContent + (b.disabled ? '!' : '')), tester: !!c.querySelector('.tester .lamp') };
    });
    t.eq(tab.verdict, 'verdict ok'); t.eq(tab.sameNode, true, 'DOM reused'); t.includes(tab.text, 'Controller working');
    t.eq(tab.cards, 2, 'pad card + direct-connection card'); t.eq(tab.active, 1); t.eq(tab.dotLeft, '86%'); t.eq(tab.tester, true);
    t.includes(tab.buttons.join(','), 'Set up controller'); t.includes(tab.buttons.join(','), 'Forget setup'); t.includes(tab.buttons.join(','), 'Connect controller directly');
    await P.close();
    const B = await newPage();
    const v = await B.page.evaluate(() => { window.__fake.blockGamepads(); window.__poll(1); return window.__input.diagnostics().verdict; });
    t.eq(v, 'blocked');
    const notes = await B.page.evaluate(() => { const c = document.getElementById('notes'); window.__input.uiTitleNotes(c); return c.textContent; });
    t.includes(notes, "can't read game controllers");
    noErrors(B.errors);
    await B.close();
  });

  await S.case('rumble reaches the active pad and respects settings', async () => {
    const P = await newPage();
    const { page } = P;
    let r = await page.evaluate(() => { window.__idx = window.__fake.addPro(); window.__poll(1); window.__input.rumble(); return window.__fake.rumbles.length; });
    t.eq(r, 0, 'no active pad, no rumble');
    r = await page.evaluate(() => { window.__fake.tap(window.__idx, 0); window.__poll(1); window.__input.rumble(); return window.__fake.rumbles; });
    t.eq(r.length, 1); t.eq(r[0].index, 0); t.eq(r[0].type, 'dual-rumble');
    t.eq(r[0].params.duration, 120); t.eq(r[0].params.strongMagnitude, 0.5); t.eq(r[0].params.weakMagnitude, 0.5);
    r = await page.evaluate(() => { window.__input.rumble(1, 0.2, 300); return window.__fake.rumbles[1].params; });
    t.eq(r.strongMagnitude, 1); t.eq(r.weakMagnitude, 0.2); t.eq(r.duration, 300);
    r = await page.evaluate(() => { window.__input.game = { settings: { rumble: false } }; window.__input.rumble(); return window.__fake.rumbles.length; });
    t.eq(r, 2, 'settings.rumble = false suppresses');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('title notes: Chrome on its own offers "connect the controller" until a pad works', async () => {
    const P = await newPage();
    const { page } = P;
    let n = await page.evaluate(() => { const c = document.getElementById('notes'); window.__input.uiTitleNotes(c); const b = c.querySelector('button.parent-btn'); return { btn: b ? b.textContent : null, warn: b ? b.classList.contains('warn') : false, note: c.querySelector('.parent-note') ? c.querySelector('.parent-note').textContent : '' }; });
    t.includes(n.btn, 'Parent: connect the controller'); t.eq(n.warn, true); t.includes(n.note, 'Controller not working in Chrome');
    n = await page.evaluate(() => {
      const c = document.getElementById('notes');
      window.__idx = window.__fake.addPro(); window.__poll(2); window.__input.uiTitleNotes(c);
      const still = !!c.querySelector('button.parent-btn');
      window.__fake.tap(window.__idx, 0); window.__poll(1); window.__input.uiTitleNotes(c);
      return { still, btn: !!c.querySelector('button.parent-btn'), text: c.textContent };
    });
    t.eq(n.still, true, 'a silent pad keeps the button'); t.eq(n.btn, false, 'button gone after a press'); t.includes(n.text, 'Controller connected');
    noErrors(P.errors);
    await P.close();
  });

  await S.case('title notes inside a cross-origin iframe: save the game file; GameFile.html() is clean', async () => {
    const context = await S.newContext({ initScript: "window.claude = { use: async (cap) => ({ save: async (o) => { window.__saved = { cap, filename: o.filename, type: o.data && o.data.type, size: o.data && o.data.size }; return true; } }) };" });
    await context.route('**/test/pages/standalone.html*', route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + (e.message || e)));
    const inner = `http://localhost:${S.port}/${PAGE_PATH}?frame=1&nohid=1`;
    await page.goto(`http://127.0.0.1:${S.port}/test/pages/host.html?src=${encodeURIComponent(inner)}`, { waitUntil: 'load' });
    await page.waitForFunction(() => { const f = document.getElementById('game'); return !!f; });
    const frame = page.frames().find(f => f !== page.mainFrame());
    t.ok(frame, 'iframe present');
    await frame.waitForFunction(() => window.__ready === true, null, { timeout: 10000 });
    const r = await frame.evaluate(() => {
      const GameFile = window.__GameFile, ENV = window.__ENV;
      window.__boot();
      window.__poll(2);
      const c = document.getElementById('notes');
      window.__input.uiTitleNotes(c);
      const b = c.querySelector('button.parent-btn');
      const html = GameFile.html();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const scripts = [...doc.querySelectorAll('script')];
      return {
        env: { chromium: ENV.chromium, inFrame: ENV.inFrame, cross: ENV.crossOriginFrame },
        hid: window.__input.hid ? { available: window.__input.hid.available, blocked: window.__input.hid.blocked } : null,
        btn: b ? b.textContent : null, text: c.textContent, available: GameFile.available(),
        startsOk: html.startsWith('<!doctype html>\n<html'), csp: doc.querySelectorAll('meta[http-equiv="Content-Security-Policy"]').length,
        scripts: scripts.length, aw: scripts.filter(s => s.hasAttribute('data-aw')).length, plain: html.includes('__plainScript = true'),
        otherMeta: doc.querySelectorAll('meta[http-equiv]:not([http-equiv="Content-Security-Policy"])').length,
        cspContent: doc.querySelector('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'),
      };
    });
    t.eq(r.env.chromium, true); t.eq(r.env.cross, true, 'cross-origin frame detected');
    t.eq(r.available, true, 'GameFile available with the host capability');
    t.includes(r.btn, 'Parent: save the game file'); t.includes(r.text.toLowerCase(), 'save the game file');
    t.eq(r.startsOk, true, 'starts with doctype'); t.eq(r.csp, 1, 'exactly one CSP meta'); t.includes(r.cspContent, "default-src 'self'");
    t.eq(r.scripts, 2, 'only the two data-aw scripts'); t.eq(r.aw, 2); t.eq(r.plain, false, 'plain script removed'); t.eq(r.otherMeta, 0, 'other http-equiv metas removed');
    const saved = await frame.evaluate(async () => ({ ok: await window.__GameFile.save(), saved: window.__saved }));
    t.eq(saved.ok, true); t.eq(saved.saved.cap, 'downloads'); t.eq(saved.saved.filename, 'astro-world.html'); t.eq(saved.saved.type, 'text/html'); t.gt(saved.saved.size, 1000);
    // the controller tab explains the block and disables direct connection
    const tab = await frame.evaluate(() => { const c = document.getElementById('tab'); window.__input.uiControllerTab(c); const b = [...c.querySelectorAll('button.btn')].find(x => x.textContent === 'Connect controller directly'); return { disabled: b.disabled, title: b.title, save: [...c.querySelectorAll('button.btn')].some(x => x.textContent === 'Save the game file') }; });
    t.eq(tab.disabled, true); t.includes(tab.title, 'Blocked'); t.eq(tab.save, true);
    // real-Chrome shape: navigator.hid exists inside the frame but permissions policy denies it
    const inner2 = `http://localhost:${S.port}/${PAGE_PATH}?frame=2`;
    await page.goto(`http://127.0.0.1:${S.port}/test/pages/host.html?src=${encodeURIComponent(inner2)}`, { waitUntil: 'load' });
    const frame2 = page.frames().find(f => f !== page.mainFrame());
    await frame2.waitForFunction(() => window.__ready === true, null, { timeout: 10000 });
    const r2 = await frame2.evaluate(() => {
      window.__boot(); window.__poll(1);
      const c = document.getElementById('notes');
      window.__input.uiTitleNotes(c);
      const b = c.querySelector('button.parent-btn');
      return { hid: typeof navigator.hid, available: window.__input.hid.available, blocked: window.__input.hid.blocked, btn: b ? b.textContent : null, diag: window.__input.diagnostics().hidBlocked };
    });
    t.eq(r2.hid, 'object'); t.eq(r2.available, true); t.eq(r2.blocked, true, 'permissions policy detected'); t.eq(r2.diag, true);
    t.includes(r2.btn, 'Parent: save the game file');
    noErrors(errors);
    await context.close();
  });
}, { budget: 60000 });
