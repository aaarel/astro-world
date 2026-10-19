// @budget 90000
// World 3 · Starlight Station: boots headless, the route robot finishes on Easy and Extra Easy
// with zero falls, zero laser zaps, all ten friends rescued (nine on the main route plus friend 10 in the Spring Fists detour), and the gap report is within limits.
'use strict';
const H = require('../harness');
H.suite('robot-station', async (c) => {
  const t = c.t; let page, stage = 3;
  await c.case('boots headless and finds Starlight Station', async () => {
    page = await c.open({ query: { headless: 1 } });
    const info = await page.evaluate(() => window.__game.info());
    t.eq(info.state, 'title', 'starts on the title screen');
    const worlds = await page.evaluate(() => window.__game.worlds());
    const w = worlds.find(x => x.id === 'station');
    t.ok(!!w, 'Starlight Station is registered');
    t.eq(w.friends, 10, 'ten friends'); t.eq(w.vehicle, 'starship', 'leaves in the starship');
    stage = w.index; // 3 once every earlier world is in place; resolved by id so the suite also works alone
  });
  await c.case('level data: 10 friends, gravity zone, lasers, belts, tube, teleporters, bridge', async () => {
    await page.evaluate((s) => { window.__game.freeze(true); window.__game.loadStage(s); }, stage);
    const d = await page.evaluate(() => {
      const L = window.__game.level(); const count = (type) => L.entities.filter(e => e.type === type).length;
      return { friends: L.friendsTotal, gz: L.gravityZones.length, scale: L.gravityZones[0] && L.gravityZones[0].scale, lasers: count('laser'), belts: count('conveyor'), tubes: count('tube'), teles: count('tele'), bridges: count('bridge'), buttons: count('button'), showers: count('shower'), movers: count('mover') + count('lift'), checkpoints: count('checkpoint'), theme: L.theme.sky.kind, song: L.data.song };
    });
    t.eq(d.friends, 10, 'friendsTotal'); t.eq(d.gz, 1, 'one gravity zone'); t.near(d.scale, 0.42, 0.001, 'low gravity ×0.42');
    t.eq(d.lasers, 3, 'three laser gates'); t.eq(d.belts, 3, 'three belts'); t.eq(d.tubes, 1, 'warp tube'); t.eq(d.teles, 3, 'teleporter pair + the detour way home');
    t.eq(d.bridges, 2, 'light bridges (button + fist target)'); t.eq(d.buttons, 1, 'button'); t.eq(d.showers, 1, 'coin shower'); t.eq(d.movers, 3, 'two shuttles and a lift'); t.eq(d.checkpoints, 4, 'four checkpoints');
    t.eq(d.theme, 'gradient', 'star sky'); t.eq(d.song, 'station', 'station song');
  });
  await c.case('gap report: every required jump is within limits', async () => {
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok);
    t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad));
    t.gt(rep.length, 2, 'has jump steps');
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Starlight Station on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage, diff, budgetMs: 35000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      t.eq(r.falls, 0, 'no falls'); t.eq(r.zaps, 0, 'no laser zaps'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.pieces, 3, 'three puzzle pieces collected'); t.eq(r.piecesTotal, 3, 'three piece walls'); t.eq(r.friendsTotal, 10, 'ten friends');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 90000 });
