// @budget 90000
// Chrome controller flow in the full game: the framed page offers "save the game file", the saved copy
// boots on its own, the embed build boots inside a host page, "connect the controller" shows at once on
// an un-framed Chromium page, and a phantom pad can neither steal input nor walk Leo.
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('../harness');
H.suite('chrome-controller', async (c) => {
  const t = c.t;
  await c.case('"Parent: connect the controller" shows immediately on a Chromium page with no working pad', async () => {
    const page = await c.open({ query: { headless: 1 } });
    const txt = await page.evaluate(() => document.getElementById('title-ctrl-notes').textContent);
    t.includes(txt, 'connect the controller'); t.includes(txt, 'Pro Controller');
    const btn = await page.evaluate(() => !!Array.from(document.querySelectorAll('#title-ctrl-notes button')).find(b => /connect the controller/i.test(b.textContent)));
    t.ok(btn, 'button present');
  });
  await c.case('inside a cross-origin iframe the page offers "save the game file"; the saved copy boots on its own', async () => {
    const context = await c.newContext({ initScript: `window.claude = { use: async (cap) => ({ save: async (o) => { window.__saved = { filename: o.filename, size: o.data.size }; return true; } }) };` });
    const host = await context.newPage();
    const src = `http://localhost:${c.port}/index.html?headless=1`;
    await host.goto(`http://127.0.0.1:${c.port}/test/pages/host.html?src=${encodeURIComponent(src)}`, { waitUntil: 'load' });
    const frame = host.frames().find(f => f.url().startsWith('http://localhost')); t.ok(frame, 'frame found');
    await frame.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 30000 });
    await frame.evaluate(() => window.__game.game.input.uiTitleNotes(document.getElementById('title-ctrl-notes')));
    const txt = await frame.evaluate(() => document.getElementById('title-ctrl-notes').textContent);
    t.includes(txt.toLowerCase(), 'save the game file'); t.includes(txt, 'Safari');
    const html = await frame.evaluate(() => window.__game.gameFile.html());
    t.ok(html.startsWith('<!doctype html>'), 'doctype'); t.eq((html.match(/Content-Security-Policy"/g) || []).length, 1, 'exactly one CSP meta');
    const nScripts = await frame.evaluate((h) => new DOMParser().parseFromString(h, 'text/html').querySelectorAll('script').length, html); t.eq(nScripts, 2, 'only the two game scripts');
    const saved = await frame.evaluate(async () => { const ok = await window.__game.gameFile.save(); return { ok, saved: window.__saved }; });
    t.ok(saved.ok && saved.saved && saved.saved.filename === 'astro-world.html' && saved.saved.size > 100000, 'saved through the host ' + JSON.stringify(saved.saved));
    // boot the saved copy by itself
    const out = path.join(c.ROOT, 'dist'); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'saved-copy-test.html'), html);
    const page2 = await context.newPage(); const errors = []; page2.on('pageerror', e => errors.push(e.message));
    await page2.goto(`http://localhost:${c.port}/dist/saved-copy-test.html?headless=1`, { waitUntil: 'load' });
    await page2.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 30000 });
    t.eq(await page2.evaluate(() => window.__game.state), 'title'); t.eq(errors.length, 0, errors.join('\n'));
    await context.close();
  });
  await c.case('embed build has no wrapper lines or CSP meta but keeps the GameFile code, and boots in a host skeleton', async () => {
    const { execSync } = require('child_process'); execSync('sh build.sh --embed', { cwd: c.ROOT, stdio: 'ignore' });
    const embed = fs.readFileSync(path.join(c.ROOT, 'dist/embed.html'), 'utf8');
    t.ok(!/^<!doctype html>/m.test(embed) && !/^<html/m.test(embed) && !/^<\/html>/m.test(embed) && !/^<head>/m.test(embed) && !/^<body>/m.test(embed), 'no wrapper lines');
    t.ok(!/^<meta http-equiv="Content-Security-Policy"/m.test(embed), 'no CSP meta line'); t.includes(embed, 'Content-Security-Policy', 'GameFile still mentions the CSP');
    fs.writeFileSync(path.join(c.ROOT, 'dist/embed-host-test.html'), `<!doctype html>\n<html><head><meta charset="utf-8"><title>host</title></head><body>\n${embed}\n</body></html>`);
    const context = await c.newContext({}); const page = await context.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://localhost:${c.port}/dist/embed-host-test.html?headless=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 30000 });
    t.eq(errors.length, 0, errors.join('\n')); await context.close();
  });
  await c.case('a phantom pad listed first cannot steal input or walk Leo; the real pad starts the game', async () => {
    const page = await c.open({ query: { headless: 1 } });
    await page.evaluate(() => { window.__game.freeze(true); window.__fake.addPhantom(); window.__fake.addPro(); });
    await page.evaluate(() => window.__game.step(90)); // phantom axes pinned at -1 for 1.5 s
    t.eq(await page.evaluate(() => window.__game.state), 'title', 'phantom did not start the game');
    await page.evaluate(() => { window.__fake.press(1, 0, true); window.__game.step(2); window.__fake.press(1, 0, false); window.__game.step(30); });
    t.eq(await page.evaluate(() => window.__game.state), 'picker', 'real pad press starts the picker');
    await page.evaluate(() => { window.__game.game.picker.sel = 0; window.__fake.press(1, 1, true); window.__game.step(2); window.__fake.press(1, 1, false); window.__game.step(5); });
    t.eq(await page.evaluate(() => window.__game.state), 'play');
    const z0 = await page.evaluate(() => window.__game.P.pos.z);
    await page.evaluate(() => window.__game.step(120)); // only the phantom's stuck axes are "pushed"
    const z1 = await page.evaluate(() => window.__game.P.pos.z); t.near(z1, z0, 0.05, 'Leo did not walk by himself');
    await page.evaluate(() => { window.__fake.axis(1, 1, -1); window.__game.step(60); });
    const z2 = await page.evaluate(() => window.__game.P.pos.z); t.lt(z2, z0 - 2, 'the real stick walks Leo forward');
    const diag = await page.evaluate(() => window.__game.input.diagnostics()); t.eq(diag.verdict, 'ok'); t.eq(diag.active, 1, 'the real pad is active');
  });
});
