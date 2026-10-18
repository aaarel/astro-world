// @budget 180000
// World 14 · Topsy Town: boots headless, the level data has the story mechanics, the gap report is
// within limits, the route robot finishes on Easy and Extra Easy with zero falls, every friend
// rescued, Grumbleboom beaten and the balloon reached; no page errors.
'use strict';
const H = require('../harness');
H.suite('robot-topsy', async (c) => {
  const t = c.t; let page, stage = 14;
  await c.case('boots headless and finds Topsy Town', async () => {
    page = await c.open({ query: { headless: 1 } });
    const worlds = await page.evaluate(() => window.__game.worlds());
    const w = worlds.find(x => x.id === 'topsy'); t.ok(!!w, 'Topsy Town is registered');
    t.eq(w.friends, 10, 'ten friends'); t.eq(w.vehicle, 'balloon', 'leaves by balloon'); stage = w.index;
  });
  await c.case('level data: kit, ladders, escalator, cards, potions, float zone, ammo, boss, locked goal, cables', async () => {
    await page.evaluate((s) => { window.__game.freeze(true); window.__game.loadStage(s); }, stage);
    const d = await page.evaluate(() => {
      const L = window.__game.level(); const count = (type) => L.entities.filter(e => e.type === type).length; const goal = L.entities.find(e => e.type === 'goal');
      return { kit: L.data.kit, friends: L.friendsTotal, ladders: count('ladder'), esc: count('escalator'), cards: count('card'), potions: count('potion'), fz: (L.gravityZones || []).filter(z => z.float).length, ammo: count('ammo'), boss: !!L.bossEnt, bossType: L.bossEnt && L.bossEnt.type, bumpers: count('bumper'), goalLocked: goal && goal.locked, cables: count('cable'), risers: count('riser'), lifts: count('slift'), slides: count('slide'), bouncers: count('sbouncer'), checkpoints: count('checkpoint'), song: L.data.song, ambient: L.theme.ambient, planned: L.data.cablesPlanned.length };
    });
    t.eq(d.kit, 'topsy', 'kit id'); t.eq(d.friends, 10, 'friendsTotal'); t.eq(d.ladders, 4, 'four ladders'); t.eq(d.esc, 1, 'one escalator'); t.eq(d.cards, 2, 'two flip cards'); t.eq(d.potions, 2, 'bottle and cake');
    t.eq(d.fz, 1, 'one floating zone'); t.eq(d.ammo, 2, 'two star blooms'); t.ok(d.boss, 'has a boss'); t.eq(d.bossType, 'boss_grumbleboom', 'Grumbleboom'); t.ok(d.bumpers >= 6, 'bumpers around the arena: ' + d.bumpers); t.eq(d.goalLocked, true, 'goal starts locked');
    t.eq(d.cables, 3, 'three cables'); t.eq(d.risers, 3, 'three risers'); t.eq(d.lifts, 1, 'balloon lift'); t.eq(d.slides, 1, 'twisty slide'); t.eq(d.bouncers, 1, 'trampoline'); t.eq(d.checkpoints, 4, 'four checkpoints');
    t.eq(d.song, 'topsy', 'topsy song'); t.eq(d.ambient, 'sparkles', 'sparkles'); t.eq(d.planned, 3, 'cable intents recorded');
  });
  await c.case('gap report: every required jump is within limits', async () => {
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok); t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad)); t.gt(rep.length, 1, 'has jump steps');
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Topsy Town on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage, diff, budgetMs: 70000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      const boss = await page.evaluate(() => { const b = window.__game.level().bossEnt; return { beaten: b.beaten, hp: b.hp }; });
      t.eq(r.falls, 0, 'no falls'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.friendsTotal, 10, 'ten friends'); t.ok(boss.beaten, 'Grumbleboom beaten'); t.eq(boss.hp, 0, 'no hearts left');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 180000 });
