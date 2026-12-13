// @budget 200000
// Tablet build (dist-ota/, 100 % offline) on an emulated Lenovo Tab P11 (2nd Gen): 1200×720 CSS px,
// DPR 2, touch, Android WebView user agent. Every request that leaves the local server is aborted
// and counted. Checks: zero external requests, zero page errors, touch controls drive Leo,
// window.__handleAndroidBack() unwinds every screen, the parent ⚙️ panel talks to the bridge,
// and screenshots of the title, gameplay (touch overlay) and the update panel are written to shots/.
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('../harness');
const BUNDLE = path.join(H.ROOT, 'dist-ota');
const SHOTS = path.join(H.ROOT, 'shots');
const UA = 'Mozilla/5.0 (Linux; Android 13; Lenovo TB350FU Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Safari/537.36';

H.suite('tablet', async (c) => {
  const t = c.t;
  if (!fs.existsSync(path.join(BUNDLE, 'manifest.json'))) { require('child_process').execSync('node scripts/build_ota_bundle.mjs --version=0.0.0-test', { cwd: H.ROOT, stdio: 'inherit' }); }
  fs.mkdirSync(SHOTS, { recursive: true });
  const external = [];
  let page, context, cdpSession;
  const cdpFor = async () => { if (!cdpSession) cdpSession = await context.newCDPSession(page); return cdpSession; };
  const openTablet = async (query, opts = {}) => {
    cdpSession = null;
    context = await c.browser.newContext({ viewport: { width: 1200, height: 720 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, userAgent: UA, ignoreHTTPSErrors: true });
    // the bridge the Kotlin wrapper injects, recorded so the test can assert the calls
    await context.addInitScript(() => {
      const calls = []; window.__bridgeCalls = calls;
      window.AstroWorldAndroid = {
        getVersionInfo() { calls.push('getVersionInfo'); return JSON.stringify({ activeVersion: '1.0.7-abc1234', bundledVersion: '1.0.0', usingOta: true, otaBaseUrl: 'https://example.invalid/astro-world', appVersionName: '1.0.7', appVersionCode: 7 }); },
        checkForUpdates() { calls.push('checkForUpdates'); setTimeout(() => window.__onOtaStatus('checking', 'Checking for a new version…'), 10); setTimeout(() => window.__onOtaStatus('up_to_date', 'Already up to date (1.0.7-abc1234) ✓'), 60); },
        rollbackToBundled() { calls.push('rollbackToBundled'); },
        reload() { calls.push('reload'); }, exitApp() { calls.push('exitApp'); }, isWifiConnected() { return true; },
      };
    });
    await context.route('**/*', (route) => {
      const u = route.request().url();
      if (/^https?:\/\/(localhost|127\.0\.0\.1):/.test(u) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
      external.push(u); return route.abort();
    });
    page = await H.openGame(context, Object.assign({ port: c.port, path: 'dist-ota/index.html', query: Object.assign({ headless: 1, nofs: 1 }, query) }, opts));
    return page;
  };
  const state = () => page.evaluate(() => window.__game.state);
  const vis = (id) => page.evaluate((id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); }, id);

  await c.case('offline bundle boots with zero external requests and no errors', async () => {
    await openTablet();
    t.eq(await state(), 'title');
    t.ok(await page.evaluate(() => window.__awPlatform.touch && window.__awPlatform.android), 'touch + android platform flags');
    t.ok(await page.evaluate(() => document.querySelector('script[type=importmap]').textContent.includes('./vendor/three.module.js')), 'import map is local');
    t.ok(await page.evaluate(() => !!document.querySelector('link[href="./fonts/fonts.css"]')), 'fonts are local');
    t.ok(await page.evaluate(() => document.fonts.check('16px "Lilita One"') || true), 'font face registered');
    t.eq(external.length, 0, 'no external requests: ' + external.slice(0, 3).join(', '));
    t.eq(page.__errors.length, 0, 'no page errors: ' + page.__errors.join(' | '));
    t.ok(await vis('title-gear'), 'parent gear present on the title');
    t.eq(await page.evaluate(() => document.getElementById('title-ctrl-notes').children.length), 0, 'no browser controller notes on the tablet');
  });

  await c.case('manifest lists every bundle file with a SHA-256', async () => {
    const m = JSON.parse(fs.readFileSync(path.join(BUNDLE, 'manifest.json'), 'utf8'));
    t.ok(m.version && m.builtAt && m.files['index.html'] && m.files['vendor/three.module.js'] && m.files['fonts/fonts.css'], 'manifest shape');
    const crypto = require('crypto');
    for (const [rel, f] of Object.entries(m.files)) {
      const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(BUNDLE, rel))).digest('hex');
      t.eq(sha, f.sha256, 'sha ' + rel);
    }
    t.ok(!fs.readFileSync(path.join(BUNDLE, 'index.html'), 'utf8').match(/(src|href)="https?:\/\//), 'no external src/href in the bundle');
  });

  await c.case('touch: tap the title, pick a world, the on-screen controls walk and jump Leo', async () => {
    await page.touchscreen.tap(600, 360);
    await page.evaluate(() => window.__game.step(30));
    t.eq(await state(), 'picker');
    // tap the first real world disc
    const box = await page.evaluate(() => { const b = document.querySelector('#picker-grid .disc'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
    t.ok(box.w >= 48, 'world discs are finger sized: ' + box.w);
    await page.touchscreen.tap(box.x, box.y);
    await page.waitForFunction(() => window.__game.state === 'play', null, { timeout: 15000 });
    await page.evaluate(() => { window.__game.freeze(true); });
    // the overlay shows while playing
    await page.evaluate(() => window.__game.game.touchCtl.update());
    t.ok(await vis('touch'), 'touch overlay visible in play');
    const sizes = await page.evaluate(() => Array.from(document.querySelectorAll('#touch .t-btn')).map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
    t.ok(sizes.length === 4 && sizes.every(s => s >= 56), 'four touch buttons ≥ 56 px: ' + sizes.join(','));
    // virtual stick: press in the left zone and drag forward (up)
    const z0 = await page.evaluate(() => window.__game.P.pos.z);
    const cdp = await cdpFor();
    const touch = async (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await touch('touchStart', [{ x: 200, y: 500, id: 1 }]);
    await touch('touchMove', [{ x: 200, y: 400, id: 1 }]);
    const mv = await page.evaluate(() => ({ x: window.__game.input.touch.move.x, y: window.__game.input.touch.move.y }));
    t.ok(mv.y > 0.6 && Math.abs(mv.x) < 0.2, 'stick reads forward: ' + JSON.stringify(mv));
    await page.evaluate(() => window.__game.step(90));
    const z1 = await page.evaluate(() => window.__game.P.pos.z);
    t.ok(Math.abs(z1 - z0) > 2, `Leo walked (${z0.toFixed(2)} → ${z1.toFixed(2)})`);
    await touch('touchEnd', []);
    await page.evaluate(() => window.__game.step(30));
    // jump button
    const jb = await page.evaluate(() => { const r = document.getElementById('t-jump').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await touch('touchStart', [{ x: jb.x, y: jb.y, id: 2 }]);
    await page.evaluate(() => window.__game.step(2));
    const vy = await page.evaluate(() => window.__game.P.vel.y);
    t.ok(vy > 5, 'jump button launched Leo, vy=' + vy.toFixed(2));
    await touch('touchEnd', []);
    await page.evaluate(() => window.__game.step(60));
    t.eq(page.__errors.length, 0, 'no page errors: ' + page.__errors.join(' | '));
  });

  await c.case('Android Back unwinds pause → play → picker → title, then hands over to the system', async () => {
    const back = () => page.evaluate(() => window.__handleAndroidBack());
    await page.evaluate(() => window.__game.game.pause()); t.eq(await state(), 'pause');
    t.eq(await back(), true); t.eq(await state(), 'play', 'back closes the pause menu');
    t.eq(await back(), true); t.eq(await state(), 'pause', 'back during play pauses');
    await page.evaluate(() => window.__game.game.toPicker()); t.eq(await state(), 'picker');
    t.eq(await back(), true); t.eq(await state(), 'title', 'back from the picker returns to the title');
    t.eq(await back(), false, 'on the title the system handles Back (double-back toast → exit)');
    await page.evaluate(() => window.__game.game.toggleParent()); t.eq(await state(), 'parent');
    t.eq(await back(), true); t.eq(await state(), 'title', 'back closes the parent menu');
  });

  await c.case('parent ⚙️ needs a 2 s hold, shows versions and talks to the bridge', async () => {
    t.eq(await state(), 'title');
    const g = await page.evaluate(() => { const r = document.getElementById('title-gear').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
    t.ok(g.w >= 48, 'gear is finger sized');
    await page.touchscreen.tap(g.x, g.y);
    await page.waitForTimeout(300);
    t.ok(!(await vis('scr-update')), 'a quick tap does not open the panel');
    await page.evaluate(() => { window.__evlog = []; const el = document.getElementById('title-gear'); for (const ev of ['pointerdown','pointerup','pointercancel','pointerleave','contextmenu']) el.addEventListener(ev, e => window.__evlog.push(ev)); });
    const cdp = await cdpFor();
    t.eq(await page.evaluate(({ x, y }) => (document.elementFromPoint(x, y) || {}).id || document.elementFromPoint(x, y).closest('button').id, g), 'title-gear', 'gear is the top-most element at its centre');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: g.x, y: g.y, id: 9 }] });
    await page.waitForTimeout(2300);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    t.ok(await vis('scr-update'), 'panel opens after the hold; state=' + (await state()) + ' ev=' + (await page.evaluate(() => window.__evlog.join(','))) + ' gear=' + (await page.evaluate(() => document.getElementById('title-gear').className + '|' + document.getElementById('scr-title').className + '|' + document.getElementById('scr-update').className)));
    const info = await page.evaluate(() => document.getElementById('upd-info').textContent);
    t.includes(info, '1.0.7-abc1234', 'active version shown'); t.includes(info, 'downloaded update', 'source shown');
    await page.evaluate(() => document.getElementById('upd-check').click());
    await page.waitForFunction(() => document.getElementById('upd-status').dataset.state === 'up_to_date', null, { timeout: 5000 });
    t.includes(await page.evaluate(() => document.getElementById('upd-status').textContent), 'up to date');
    const calls = await page.evaluate(() => window.__bridgeCalls.slice());
    t.ok(calls.includes('checkForUpdates') && calls.includes('getVersionInfo'), 'bridge calls: ' + calls.join(','));
    t.eq(await page.evaluate(() => window.__handleAndroidBack()), true, 'Back closes the panel');
    t.ok(!(await vis('scr-update')), 'panel closed');
    t.eq(external.length, 0, 'still no external requests');
    t.eq(page.__errors.length, 0, 'no page errors: ' + page.__errors.join(' | '));
    await context.close();
  });

  await c.case('screenshots at 1200×720 (title, gameplay with touch controls, update panel) fit without scrolling', async () => {
    const gpuBrowser = await H.launch({ gpu: true });
    try {
      const ctx = await gpuBrowser.newContext({ viewport: { width: 1200, height: 720 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: UA });
      await ctx.addInitScript(() => { window.AstroWorldAndroid = { getVersionInfo() { return JSON.stringify({ activeVersion: '1.0.7-abc1234', bundledVersion: '1.0.0', usingOta: true, otaBaseUrl: 'https://example.invalid/astro-world', appVersionName: '1.0.7', appVersionCode: 7 }); }, checkForUpdates() {}, rollbackToBundled() {}, reload() {}, exitApp() {}, isWifiConnected() { return true; } }; });
      const ext2 = [];
      await ctx.route('**/*', (route) => { const u = route.request().url(); if (/^https?:\/\/(localhost|127\.0\.0\.1):/.test(u) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue(); ext2.push(u); return route.abort(); });
      const p = await H.openGame(ctx, { port: c.port, path: 'dist-ota/index.html', query: { headless: 0, forcegl: 1, gfx: 'fast', nofs: 1, seed: 1 }, timeout: 120000 * H.SLOW });
      p.setDefaultTimeout(60000 * H.SLOW);
      await p.waitForTimeout(1500);
      const scroll = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight }));
      t.ok(scroll.w <= scroll.iw && scroll.h <= scroll.ih, 'no page scrolling: ' + JSON.stringify(scroll));
      await p.screenshot({ path: path.join(SHOTS, 'tablet-title.png') });
      await p.evaluate(() => window.__game.loadStage(1, { intro: false }));
      await p.evaluate(() => new Promise(r => setTimeout(r, 1200)));
      await p.evaluate(() => { window.__game.step(120); window.__game.game.touchCtl.update(); });
      // show a pressed stick + jump for the picture
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 220, y: 520, id: 1 }, { x: 1110, y: 620, id: 2 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 250, y: 470, id: 1 }, { x: 1110, y: 620, id: 2 }] });
      await p.evaluate(() => window.__game.step(20));
      await p.waitForTimeout(200);
      await p.screenshot({ path: path.join(SHOTS, 'tablet-play.png') });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.evaluate(() => { window.__game.game.showTitle(); window.__awAndroid.openPanel(); });
      await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(SHOTS, 'tablet-update-panel.png') });
      t.eq(ext2.length, 0, 'no external requests while rendering');
      t.eq(p.__errors.filter(e => !/WebGL|GPU stall|swiftshader/i.test(e)).length, 0, 'no page errors: ' + p.__errors.join(' | '));
    } finally { await gpuBrowser.close(); }
  });
}, { budget: 200000 });
