#!/usr/bin/env node
// Screenshot tool: renders worlds, screens and mechanics at Ultra (or another level) in headless
// Chromium (SwiftShader) for visual review.
//   node tools/shots.js --stage 1            shots along world 1's route
//   node tools/shots.js --all                every world
//   node tools/shots.js --screens            title, picker, pause, victory, parent menu, wizard, HUD
//   options: --quality fast|high|ultra (default ultra) --size 1280x720 --every 4 (route steps between shots) --max 14 --diff easy
'use strict';
const path = require('path');
const fs = require('fs');
const H = require('../test/harness');

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : def; };
const quality = opt('quality', 'ultra'); const [W, Hh] = String(opt('size', '1280x720')).split('x').map(Number);
const every = parseInt(opt('every', '4'), 10); const maxShots = parseInt(opt('max', '14'), 10); const diff = opt('diff', 'easy');
const outDir = path.join(H.ROOT, 'shots'); fs.mkdirSync(outDir, { recursive: true });
const TOTAL_BUDGET = parseInt(opt('budget', '1500000'), 10); const started = Date.now();
const budgetLeft = () => TOTAL_BUDGET - (Date.now() - started);

// simulate n steps but only draw the last two (SwiftShader frames at Ultra are slow)
async function renderFrames(page, n = 3) { await page.evaluate((n) => { const g = window.__game; if (n > 2) g.step(n - 2); g.stepView(Math.min(2, n)); }, n); }
async function shot(page, name) { const file = path.join(outDir, name + '.png'); await page.screenshot({ path: file, timeout: 120000 }); console.log('  wrote', path.relative(H.ROOT, file)); return file; }

async function main() {
  const server = await H.startServer(); const browser = await H.launch({ gpu: true });
  const context = await H.newContext(browser, { viewport: { width: W, height: Hh }, dpr: 1, fakes: [] });
  const page = await H.openGame(context, { port: server.port, query: { headless: 0, forcegl: 1, gfx: quality, nofs: 1, seed: 1 }, timeout: 120000 });
  page.setDefaultTimeout(180000);
  const worlds = await page.evaluate(() => window.__game.worlds());
  const stages = opt('all') ? worlds.map(w => w.index) : opt('stage') ? [parseInt(opt('stage'), 10)] : [];
  try {
    if (opt('screens')) await screens(page, worlds);
    for (const s of stages) { if (budgetLeft() < 60000) { console.log('budget exhausted, stopping'); break; } await world(page, worlds[s - 1]); }
  } catch (e) { console.error('shots failed:', e.message); }
  const errs = page.__errors.filter(e => !/favicon/.test(e)); if (errs.length) { console.log('page errors:'); for (const e of errs.slice(0, 20)) console.log('  ', e.slice(0, 300)); }
  await browser.close(); await server.close();
}

async function screens(page, worlds) {
  console.log('screens');
  await page.evaluate(() => { window.__game.freeze(true); }); await renderFrames(page, 4); await shot(page, 'screen-title');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); await renderFrames(page, 2); await shot(page, 'screen-picker');
  await page.evaluate(() => { window.__game.loadStage(1, { intro: true }); }); await renderFrames(page, 60); await shot(page, 'screen-intro');
  await page.evaluate(() => { window.__game.game.endIntro(); window.__game.game.collectCoin(12, window.__game.P.pos); }); await renderFrames(page, 20); await shot(page, 'screen-hud');
  await page.evaluate(() => { window.__game.game.pause(); }); await renderFrames(page, 2); await shot(page, 'screen-pause');
  await page.evaluate(() => { window.__game.game.resume(); window.__game.game.toggleParent(); }); await page.waitForTimeout(200); await shot(page, 'screen-parent-settings');
  await page.evaluate(() => { window.__game.parentTab('controller'); }); await page.waitForTimeout(300); await renderFrames(page, 2); await shot(page, 'screen-parent-controller');
  await page.evaluate(() => { window.__game.parentTab('stats'); }); await page.waitForTimeout(200); await shot(page, 'screen-parent-stats');
  await page.evaluate(() => { window.__game.game.toggleParent(); const g = window.__game.game; g.friendsRescued = g.level.entities.filter(e => e.type === 'friend').slice(0, 3).map(f => f.id); g.coins = 57; g.goal(g.level.entities.find(e => e.type === 'goal')); }); await renderFrames(page, 90); await shot(page, 'screen-finale');
  await page.evaluate(() => { window.__game.game.showVictory(); }); await renderFrames(page, 3); await shot(page, 'screen-victory');
  await page.evaluate(() => { window.__game.game.onPadLost(); window.__game.game.state = 'play'; window.__game.game.onPadLost(); }); await renderFrames(page, 2); await shot(page, 'screen-controller-lost');
  await page.evaluate(() => { window.__game.game.onPadBack(); const g = window.__game.game; g.setState('wizard'); if (g.input.wizard && g.input.wizard.start) { try { g.input.wizard.start(0); } catch (e) { /* no pad */ } } g.input.uiWizard && g.input.uiWizard(document.getElementById('wizard')); }); await page.waitForTimeout(200); await shot(page, 'screen-wizard');
  await page.evaluate(() => { const g = window.__game.game; if (g.input.wizard && g.input.wizard.cancel) g.input.wizard.cancel(); g.setState('play'); });
}

async function world(page, w) {
  console.log(`world ${w.index} ${w.id} (${quality})`);
  const robotSrc = fs.readFileSync(path.join(H.ROOT, 'test/robot.js'), 'utf8'); await page.evaluate(robotSrc);
  const stepsDir = path.join(H.ROOT, 'test/robot_steps'); if (fs.existsSync(stepsDir)) for (const f of fs.readdirSync(stepsDir).filter(f => f.endsWith('.js')).sort()) await page.evaluate(fs.readFileSync(path.join(stepsDir, f), 'utf8'));
  await page.evaluate(({ stage, diff }) => window.__robot.setup({ stage, diff }), { stage: w.index, diff });
  await renderFrames(page, 3); await page.waitForTimeout(1300); // let the iris transition finish
  await renderFrames(page, 2); await shot(page, `w${String(w.index).padStart(2, '0')}-${w.id}-00-start`);
  const route = await page.evaluate(() => window.__game.level().route.map(s => s.t));
  const special = new Set(['friend', 'checkpoint', 'goal', 'boss', 'bounce', 'vine', 'zip', 'slide', 'tube', 'tele', 'button', 'cable', 'ladder', 'potion', 'updraft', 'mover', 'swim', 'laser']);
  let taken = 1; let i = 0;
  while (i < route.length && taken < maxShots && budgetLeft() > 60000) {
    const next = Math.min(route.length, i + every); let stopAt = next; for (let k = i; k < next; k++) if (special.has(route[k])) { stopAt = k + 1; break; }
    const r = await page.evaluate(({ from, to }) => window.__robot.runRange(from, to, 60000), { from: i, to: stopAt });
    if (!r.ok) { console.log(`  robot failed at ${r.failed.i} (${route[r.failed.i]}): ${r.failed.reason}`); break; }
    i = stopAt; await renderFrames(page, 3);
    await shot(page, `w${String(w.index).padStart(2, '0')}-${w.id}-${String(i).padStart(2, '0')}-${route[i - 1]}`); taken++;
  }
  if (i >= route.length) { await renderFrames(page, 40); await shot(page, `w${String(w.index).padStart(2, '0')}-${w.id}-99-end`); }
  const info = await page.evaluate(() => window.__game.gfx ? window.__game.gfx.info() : null); if (info) console.log('  gfx', JSON.stringify(info));
}

main().catch(e => { console.error(e); process.exit(1); });
