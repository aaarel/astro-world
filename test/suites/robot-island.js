// @budget 90000
// World 1 · Sunny Island: boots headless, the route robot finishes on Easy and Extra Easy
// with zero falls, every friend rescued, and the gap report is within limits.
'use strict';
const H = require('../harness');
H.suite('robot-island', async (c) => {
  const t = c.t; let page;
  await c.case('boots headless and exposes the test hook', async () => {
    page = await c.open({ query: { headless: 1 } });
    const info = await page.evaluate(() => window.__game.info());
    t.eq(info.state, 'title', 'starts on the title screen');
    const worlds = await page.evaluate(() => window.__game.worlds());
    t.ok(worlds.length >= 1 && worlds[0].id === 'island', 'world 1 is Sunny Island');
  });
  await c.case('gap report: every required jump is within limits', async () => {
    await page.evaluate(() => { window.__game.freeze(true); window.__game.loadStage(1); });
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok);
    t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad));
    t.gt(rep.length, 5, 'has jump steps');
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Sunny Island on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage: 1, diff, budgetMs: 30000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      t.eq(r.falls, 0, 'no falls'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.friendsTotal, 5, 'five friends');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 90000 });
