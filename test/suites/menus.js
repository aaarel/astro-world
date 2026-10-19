// @budget 60000
// Screens and menus (headless): title → picker → play → pause menu → checkpoint → picker,
// victory buttons, parent menu tabs, settings persistence, stats JSON, saved data keys.
'use strict';
const H = require('../harness');
H.suite('menus', async (c) => {
  const t = c.t; let page;
  const press = (action, n = 1) => page.evaluate(({ action, n }) => { for (let i = 0; i < n; i++) window.__game.press(action); }, { action, n });
  const vis = (id) => page.evaluate((id) => !document.getElementById(id).classList.contains('hidden'), id);
  const settle = () => page.evaluate(() => window.__game.step(24)); // menus ignore presses for 0.3 s after opening
  await c.case('title screen → any button → stage picker', async () => {
    page = await c.open({ query: { headless: 1 } });
    await page.evaluate(() => window.__game.freeze(true));
    t.eq(await page.evaluate(() => window.__game.state), 'title'); t.ok(await vis('scr-title'), 'title visible');
    t.ok(await page.evaluate(() => document.getElementById('logo').innerHTML.includes('<svg')), 'logo rendered');
    t.ok(await page.evaluate(() => /Parent: click or press Enter/.test(document.getElementById('title-parent-line').textContent)), 'parent line');
    await press('jump'); await settle();
    t.eq(await page.evaluate(() => window.__game.state), 'picker'); t.ok(await vis('scr-picker'), 'picker visible');
    const n = await page.evaluate(() => document.querySelectorAll('#picker-grid .disc').length);
    const worlds = await page.evaluate(() => window.__game.worlds().length); t.eq(n, worlds, 'one disc per world');
    const words = await page.evaluate(() => Array.from(document.querySelectorAll('#picker-grid .disc .label')).map(e => e.textContent));
    t.ok(words.every(w => w.length > 0), 'discs carry small names only');
  });
  await c.case('picker navigation with the stick, select with a face button', async () => {
    const s0 = await page.evaluate(() => window.__game.pickerSelect());
    await press('right'); const s1 = await page.evaluate(() => window.__game.pickerSelect()); t.eq(s1, (s0 + 1) % await page.evaluate(() => window.__game.worlds().length), 'moved right');
    await press('left'); t.eq(await page.evaluate(() => window.__game.pickerSelect()), s0, 'moved back');
    await page.evaluate(() => { window.__game.game.picker.sel = 0; window.__game.game.renderPicker(); });
    await press('ok'); t.eq(await page.evaluate(() => window.__game.state), 'play', 'playing world 1');
    t.eq(await page.evaluate(() => window.__game.info().world), 'island');
    t.ok(await vis('hud'), 'HUD visible');
    const hud = await page.evaluate(() => document.getElementById('hud').textContent.trim());
    t.ok(/^[\d\s\/]*$/.test(hud), 'HUD has no words, only numbers: ' + JSON.stringify(hud));
  });
  await c.case('pause with +, navigate picture buttons, back to checkpoint, resume', async () => {
    await page.evaluate(() => { window.__game.teleport(0, 2.2, -50, Math.PI); window.__game.step(5); });
    await press('pause'); await settle(); t.eq(await page.evaluate(() => window.__game.state), 'pause'); t.ok(await vis('scr-pause'));
    const nBtn = await page.evaluate(() => document.querySelectorAll('#pause-buttons .pic-btn').length); t.eq(nBtn, 3, 'resume / checkpoint / picker');
    const txt = await page.evaluate(() => document.getElementById('scr-pause').textContent.trim()); t.eq(txt, '', 'pause screen has no words');
    await press('right'); await press('ok'); // back to checkpoint (the start pod)
    t.eq(await page.evaluate(() => window.__game.state), 'play', 'resumed');
    const p = await page.evaluate(() => [window.__game.P.pos.z, window.__game.level().start.z]); t.near(p[0], p[1], 0.5, 'back at the start');
    await press('pause'); await settle(); await press('pause'); t.eq(await page.evaluate(() => window.__game.state), 'play', '+ again resumes');
    await press('pause'); await settle(); await press('right', 2); await press('ok'); t.eq(await page.evaluate(() => window.__game.state), 'picker', 'picker button works');
  });
  await c.case('victory screen shows slots, coins and picture buttons; next world button loads world 2 when it exists', async () => {
    await page.evaluate(() => { window.__game.loadStage(1); const g = window.__game.game; g.goal(g.level.entities.find(e => e.type === 'goal')); });
    await settle(); t.eq(await page.evaluate(() => window.__game.state), 'victory'); t.ok(await vis('scr-victory'));
    const slots = await page.evaluate(() => document.querySelectorAll('#vic-friends .slot').length); t.eq(slots, 6);
    const txt = await page.evaluate(() => document.getElementById('scr-victory').textContent.replace(/\s+/g, '')); t.ok(/^\d+$/.test(txt), 'victory has only the coin number: ' + txt);
    const worlds = await page.evaluate(() => window.__game.worlds().length); const nBtn = await page.evaluate(() => document.querySelectorAll('#vic-buttons .pic-btn').length); t.eq(nBtn, worlds > 1 ? 3 : 2);
    if (worlds > 1) { await press('ok'); t.eq(await page.evaluate(() => window.__game.info().stage), 2, 'next world'); }
    else { await press('ok'); t.eq(await page.evaluate(() => window.__game.info().stage), 1, 'play again'); }
  });
  await c.case('parent menu: P toggles, tabs render, settings persist', async () => {
    await page.evaluate(() => window.__game.loadStage(1));
    await page.keyboard.press('p'); t.eq(await page.evaluate(() => window.__game.state), 'parent'); t.ok(await vis('scr-parent'));
    const txt = await page.evaluate(() => document.getElementById('ptab-settings').textContent); for (const w of ['Difficulty', 'Stage', 'Volume', 'Music', 'Rumble', 'Camera', 'Graphics', 'Restart level']) t.includes(txt, w);
    await page.evaluate(() => { const b = Array.from(document.querySelectorAll('#ptab-settings .seg button')).find(b => b.textContent === 'Extra Easy'); b.click(); });
    t.eq(await page.evaluate(() => window.__game.info().difficulty), 'xeasy');
    t.eq(await page.evaluate(() => window.__game.store.get('settings').difficulty), 'xeasy', 'persisted');
    await page.evaluate(() => window.__game.parentTab('controller')); t.ok(await vis('ptab-controller'));
    const ctxt = await page.evaluate(() => document.getElementById('ptab-controller').textContent); t.ok(/controller|Controller/.test(ctxt), 'controller tab text');
    await page.evaluate(() => window.__game.parentTab('stats')); const stxt = await page.evaluate(() => document.getElementById('ptab-stats').textContent); t.includes(stxt, 'Sessions'); t.includes(stxt, 'Copy JSON');
    await page.keyboard.press('p'); t.eq(await page.evaluate(() => window.__game.state), 'play');
  });
  await c.case('stats JSON has sections and totals; storage keys are prefixed astroworld.', async () => {
    await page.evaluate(() => { window.__game.teleport(0, 2.2, -50, Math.PI); for (let i = 0; i < 30; i++) window.__game.press('jump'); });
    const j = await page.evaluate(() => window.__game.stats.json());
    t.ok(j.currentRun && j.currentRun.totals.jumps >= 1, 'jumps counted ' + JSON.stringify(j.currentRun && j.currentRun.totals));
    t.ok(j.session && typeof j.sessions === 'number' && Array.isArray(j.history), 'session fields');
    const keys = await page.evaluate(() => Object.keys(localStorage)); t.ok(keys.length > 0 && keys.every(k => k.startsWith('astroworld.')), 'keys: ' + keys.join(','));
  });
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
});
