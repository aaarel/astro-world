// @budget 180000
// World 16 · Beanstalk Castle: level data has the beanstalk (vine ladders, bean pod), the cloud road
// (sinkers, cloud ride, cloud trampoline), icy gusts, the giant table ladders, the wall coin cable,
// gloves + heavy wall chain + balcony panel, Brrrumble; the gap report is within limits; the route
// robot finishes on Easy and Extra Easy with zero falls, every friend rescued, the boss beaten and
// the goose reached; no page errors.
'use strict';
const H = require('../harness');
H.suite('robot-beanstalk', async (c) => {
  const t = c.t; let page, stage = 16;
  await c.case('boots headless and finds Beanstalk Castle', async () => {
    page = await c.open({ query: { headless: 1 } });
    const w = (await page.evaluate(() => window.__game.worlds())).find(x => x.id === 'beanstalk'); t.ok(!!w, 'Beanstalk Castle is registered');
    t.eq(w.friends, 11, 'eleven friends'); t.eq(w.vehicle, 'goose', 'leaves on the goose'); stage = w.index;
  });
  await c.case('level data: kit, ladders, bouncers, sinkers, cloud ride, gusts, cables, gloves, panel, boss, locked goal', async () => {
    await page.evaluate((s) => { window.__game.freeze(true); window.__game.loadStage(s); }, stage);
    const d = await page.evaluate(() => {
      const L = window.__game.level(); const count = (type) => L.entities.filter(e => e.type === type).length; const goal = L.entities.find(e => e.type === 'goal');
      return { kit: L.data.kit, friends: L.friendsTotal, ladders: count('ladder'), bouncers: count('sbouncer'), sinkers: count('sinker'), movers: count('slift'), jets: count('jet'), cables: count('cable'), wall: L.entities.filter(e => e.type === 'cable' && e.wall).length, heavy: L.entities.filter(e => e.type === 'cable' && e.heavy).length, gloves: count('gloves'), panels: count('wallpanel'), ammo: count('ammo'), bossType: L.bossEnt && L.bossEnt.type, hover: L.bossEnt && L.bossEnt.hover, goalLocked: goal && goal.locked, checkpoints: count('checkpoint'), song: L.data.song, sea: L.theme.sea && L.theme.sea.kind, ambient: L.theme.ambient };
    });
    t.eq(d.kit, 'beanstalk', 'kit id'); t.eq(d.friends, 11, 'friendsTotal'); t.eq(d.ladders, 5, 'two vines, two table ladders, a bookcase'); t.eq(d.bouncers, 2, 'bean pod + cloud trampoline'); t.eq(d.sinkers, 3, 'three sinking clouds'); t.eq(d.movers, 1, 'the cloud ride');
    t.eq(d.jets, 2, 'two icy gusts'); t.eq(d.cables, 3, 'buried wire + wall coin cable + heavy chain'); t.eq(d.wall, 2, 'two wall sockets'); t.eq(d.heavy, 1, 'one heavy chain'); t.eq(d.gloves, 1, 'power gloves'); t.eq(d.panels, 1, 'the balcony panel');
    t.eq(d.ammo, 4, 'four fire flowers'); t.eq(d.bossType, 'boss_brrrumble', 'Brrrumble'); t.gt(d.hover, 2, 'the cloud floats'); t.eq(d.goalLocked, true, 'goal starts locked'); t.eq(d.checkpoints, 6, 'six checkpoints');
    t.eq(d.song, 'beanstalk', 'beanstalk song'); t.eq(d.sea, 'cloud', 'a sea of clouds'); t.eq(d.ambient, 'pollen', 'pollen');
  });
  await c.case('gap report: every required jump is within limits', async () => {
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok); t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad)); t.gt(rep.length, 10, 'has jump steps');
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Beanstalk Castle on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage, diff, budgetMs: 70000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      const boss = await page.evaluate(() => { const b = window.__game.level().bossEnt; return { beaten: b.beaten, hp: b.hp }; });
      t.eq(r.falls, 0, 'no falls'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.friendsTotal, 11, 'eleven friends'); t.ok(boss.beaten, 'Brrrumble beaten'); t.eq(boss.hp, 0, 'no hearts left');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 180000 });
