// @budget 180000
// World 17 · Wonderland: level data has the rabbit hole (floating zone), potions + tiny door, wall
// cable, gloves + heavy chain + panel, flip cards, poufs, mushroom bouncer, saucers, ladders, card
// guards and Tick-Tock; the gap report is within limits; the route robot finishes on Easy and Extra
// Easy with zero falls, every friend rescued, the boss beaten and the top hat reached; no page errors.
'use strict';
const H = require('../harness');
H.suite('robot-wonder', async (c) => {
  const t = c.t; let page, stage = 17;
  await c.case('boots headless and finds Wonderland', async () => {
    page = await c.open({ query: { headless: 1 } });
    const w = (await page.evaluate(() => window.__game.worlds())).find(x => x.id === 'wonder'); t.ok(!!w, 'Wonderland is registered');
    t.eq(w.friends, 11, 'eleven friends'); t.eq(w.vehicle, 'tophat', 'leaves in the top hat'); stage = w.index;
  });
  await c.case('level data: kit, float zone, potions, cards, sinkers, saucers, ladders, cables, gloves, panel, guards, boss, locked goal', async () => {
    await page.evaluate((s) => { window.__game.freeze(true); window.__game.loadStage(s); }, stage);
    const d = await page.evaluate(() => {
      const L = window.__game.level(); const count = (type) => L.entities.filter(e => e.type === type).length; const goal = L.entities.find(e => e.type === 'goal');
      return { kit: L.data.kit, friends: L.friendsTotal, fz: (L.gravityZones || []).filter(z => z.float).length, potions: count('potion'), cards: count('card'), sinkers: count('sinker'), saucers: count('saucer'), ladders: count('ladder'), bouncers: count('sbouncer'), cables: count('cable'), wall: L.entities.filter(e => e.type === 'cable' && e.wall).length, heavy: L.entities.filter(e => e.type === 'cable' && e.heavy).length, gloves: count('gloves'), panels: count('wallpanel'), guards: L.entities.filter(e => e.type === 'critter' && e.kind === 'card').length, ammo: count('ammo'), bossType: L.bossEnt && L.bossEnt.type, goalLocked: goal && goal.locked, checkpoints: count('checkpoint'), song: L.data.song, ssr: !!L.theme.ssr, ambient: L.theme.ambient };
    });
    t.eq(d.kit, 'wonder', 'kit id'); t.eq(d.friends, 11, 'friendsTotal'); t.eq(d.fz, 1, 'the rabbit hole floats'); t.eq(d.potions, 2, 'bottle and cake'); t.eq(d.cards, 4, 'four flip cards'); t.eq(d.sinkers, 2, 'two poufs'); t.eq(d.saucers, 3, 'three saucers');
    t.eq(d.ladders, 2, 'spoon + rook ladders'); t.eq(d.bouncers, 1, 'springy mushroom'); t.eq(d.cables, 3, 'buried wire + wall cable + heavy chain'); t.eq(d.wall, 2, 'two wall sockets'); t.eq(d.heavy, 1, 'one heavy chain'); t.eq(d.gloves, 1, 'power gloves'); t.eq(d.panels, 1, 'the secret-room panel');
    t.ok(d.guards >= 4, 'card guards: ' + d.guards); t.eq(d.ammo, 4, 'four star blooms'); t.eq(d.bossType, 'boss_ticktock', 'Tick-Tock'); t.eq(d.goalLocked, true, 'goal starts locked'); t.eq(d.checkpoints, 5, 'five checkpoints');
    t.eq(d.song, 'wonder', 'wonder song'); t.ok(d.ssr, 'glossy checkerboards'); t.eq(d.ambient, 'sparkles', 'sparkles');
  });
  await c.case('gap report: every required jump is within limits', async () => {
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok); t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad)); t.gt(rep.length, 10, 'has jump steps');
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Wonderland on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage, diff, budgetMs: 70000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      const boss = await page.evaluate(() => { const b = window.__game.level().bossEnt; return { beaten: b.beaten, hp: b.hp }; });
      t.eq(r.falls, 0, 'no falls'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.friendsTotal, 11, 'eleven friends'); t.ok(boss.beaten, 'Tick-Tock beaten'); t.eq(boss.hp, 0, 'no hearts left');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 180000 });
