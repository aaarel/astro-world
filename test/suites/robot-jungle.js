// @budget 90000
// World 5 · Jungle Treetops: boots headless, the level data has everything the brief asks for, the gap
// report is within limits and the route robot finishes on Easy and Extra Easy with zero falls and all
// ten friends rescued (mushroom bounce, two vine swings, firefly glade, Octo-Balloon hollow tree, zipline,
// stone button + rope bridge, buried friend, frog fountains, drooping-leaf chain).
'use strict';
const H = require('../harness');
H.suite('robot-jungle', async (c) => {
  const t = c.t; let page, stage = 5;
  await c.case('boots headless and finds Jungle Treetops', async () => {
    page = await c.open({ query: { headless: 1 } });
    const info = await page.evaluate(() => window.__game.info());
    t.eq(info.state, 'title', 'starts on the title screen');
    const worlds = await page.evaluate(() => window.__game.worlds());
    const w = worlds.find(x => x.id === 'jungle');
    t.ok(!!w, 'Jungle Treetops is registered');
    t.eq(w.friends, 10, 'ten friends'); t.eq(w.vehicle, 'parrot', 'leaves on the parrot');
    stage = w.index; // 5 once every earlier world is in place; resolved by id so the suite also works alone
  });
  await c.case('level data: 10 friends, vines, zipline, mushroom, leaves, frogs, button + bridge, fireflies, theme', async () => {
    await page.evaluate((s) => { window.__game.freeze(true); window.__game.loadStage(s); }, stage);
    const d = await page.evaluate(() => {
      const L = window.__game.level(); const count = (type, f) => L.entities.filter(e => e.type === type && (!f || f(e))).length;
      return { friends: L.friendsTotal, shafts: count('balloonshaft'), balloonPed: count('suit', e => e.kind === 'balloon'), suitoff: count('suitoff'), vines: count('vine'), zips: count('zip'), shrooms: count('bouncer', e => e.kind === 'mushroom'), leaves: count('sinker', e => e.kind === 'leaf'), frogs: count('jet', e => e.kind === 'water' && e.d.look === 'frog'), buttons: count('button'), bridges: count('bridge', e => e.kind === 'rope'), fireflies: count('fireflies'), cables: count('cable'), buried: count('friend', e => e.d.buried), beetles: count('critter', e => e.kind === 'beetle'), checkpoints: count('checkpoint'), sea: L.theme.sea && L.theme.sea.kind, seaLevel: L.theme.sea && L.theme.sea.level, sky: L.theme.sky.kind, godRays: !!L.theme.godRays, song: L.data.song, vehicle: L.data.vehicle, open: L.openZones.length, trunks: L.data.scenery.filter(s => s.kind === 'trunk').length };
    });
    t.eq(d.friends, 10, 'friendsTotal'); t.eq(d.shafts, 1, 'one hollow-tree shaft'); t.eq(d.balloonPed, 1, 'the balloon pedestal'); t.eq(d.suitoff, 1, 'a suit-off pad'); t.eq(d.vines, 2, 'two vines'); t.eq(d.zips, 1, 'one zipline'); t.eq(d.shrooms, 1, 'a mushroom pad'); t.eq(d.leaves, 3, 'three drooping leaves');
    t.eq(d.frogs, 4, 'four frog fountains'); t.eq(d.buttons, 1, 'a stone button'); t.eq(d.bridges, 1, 'a rope bridge'); t.eq(d.fireflies, 3, 'firefly swarms (glade, nest branch, balloon nest)');
    t.eq(d.cables, 2, 'the wire and a coin cable'); t.eq(d.buried, 1, 'one buried friend'); t.gt(d.beetles, 5, 'beetle critters'); t.eq(d.checkpoints, 4, 'four checkpoints');
    t.eq(d.sea, 'water', 'river'); t.eq(d.seaLevel, -12, 'river far below'); t.eq(d.sky, 'sun', 'sun sky'); t.ok(d.godRays, 'god rays'); t.eq(d.song, 'jungle', 'jungle song'); t.eq(d.vehicle, 'parrot', 'parrot');
    t.gt(d.open, 10, 'open zones over the gaps and flights'); t.gt(d.trunks, 20, 'giant trunks');
  });
  await c.case('gap report: every required jump is within limits', async () => {
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok);
    t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad));
    t.gt(rep.length, 8, 'has jump steps');
    t.eq(rep.filter(r => r.hover).length, 1, 'exactly one marked hover gap');
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Jungle Treetops on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage, diff, budgetMs: 40000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      t.eq(r.falls, 0, 'no falls'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.pieces, 3, 'three puzzle pieces collected'); t.eq(r.piecesTotal, 3, 'three piece walls'); t.eq(r.friendsTotal, 10, 'ten friends');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 90000 });
