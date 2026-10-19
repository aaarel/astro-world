// @budget 90000
// World 2 · Bubble Reef: boots headless, the route robot finishes on Easy and Extra Easy
// with zero falls, every friend rescued (clams, vent ledge, cave, trench), and the gap
// report is within limits (the reef has no required jumps: every edge drops into water).
'use strict';
const H = require('../harness');
H.suite('robot-reef', async (c) => {
  const t = c.t; let page;
  await c.case('boots headless and world 2 is Bubble Reef', async () => {
    page = await c.open({ query: { headless: 1 } });
    const worlds = await page.evaluate(() => window.__game.worlds());
    t.ok(worlds.length >= 2, 'at least two worlds');
    t.eq(worlds[1].id, 'reef', 'world 2 is the reef'); t.eq(worlds[1].vehicle, 'submarine', 'leaves in a submarine'); t.eq(worlds[1].friends, 6, 'six friends');
  });
  await c.case('level data: water, no-fall zone, six friends, the mouse detour, clams and vents present', async () => {
    const d = await page.evaluate(() => {
      window.__game.freeze(true); window.__game.loadStage(2);
      const L = window.__game.level(); const ents = L.entities;
      const count = (type) => ents.filter(e => e.type === type).length;
      return { water: L.waterLevel, killY: L.killY, float: L.gravityZones.some(z => z.float), friends: L.friendsTotal, clams: count('clam'), mouseholes: count('mousehole'), pipes: count('mousepipe'), mousePed: ents.filter(e => e.type === 'suit' && e.kind === 'mouse').length, vents: ents.filter(e => e.type === 'current' && e.kind === 'vent').length, currents: ents.filter(e => e.type === 'current' && e.kind === 'current').length, jelly: ents.filter(e => e.type === 'critter' && e.kind === 'jellyfish').length, checkpoints: count('checkpoint'), goal: count('goal'), sections: L.sections.length, cams: L.camZones.length, coins: window.__game.totalCoins() };
    });
    t.eq(d.water, 0, 'water surface at y = 0'); t.lt(d.killY, -40, 'kill plane far below the trench'); t.ok(d.float, 'float zone switches the fall check off under water');
    t.eq(d.friends, 6, 'six friends'); t.eq(d.mouseholes, 2, 'two mouseholes'); t.eq(d.pipes, 1, 'one mouse pipe'); t.eq(d.mousePed, 1, 'the mouse pedestal'); t.eq(d.clams, 3, 'three clams'); t.eq(d.vents, 3, 'three bubble vents'); t.eq(d.currents, 2, 'two currents'); t.ok(d.jelly >= 4, 'jellyfish critters');
    t.eq(d.checkpoints, 4, 'four checkpoints'); t.eq(d.goal, 1, 'one goal'); t.ok(d.sections >= 6, 'sections for stats'); t.ok(d.cams >= 3, 'camera zones'); t.gt(d.coins, 60, 'plenty of coins');
  });
  await c.case('gap report: nothing over the limit', async () => {
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok);
    t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad));
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Bubble Reef on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage: 2, diff, budgetMs: 30000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      t.eq(r.falls, 0, 'no falls'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.pieces, 3, 'three puzzle pieces collected'); t.eq(r.piecesTotal, 3, 'three piece walls'); t.eq(r.friendsTotal, 6, 'six friends');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      t.ok(r.time > 40 && r.time < 300, 'route is a few minutes of play, got ' + r.time + ' s');
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 90000 });
