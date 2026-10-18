// @budget 180000
// World 15 · Mega Mall: level data has the story mechanics (escalators, cart, glass lift, neon gates,
// climbing wall, gloves + heavy chain, ball pit, Robo-Vac under the dome), the gap report is within
// limits, the route robot finishes on Easy and Extra Easy with zero falls and zero zaps, every friend
// rescued, the boss beaten and the starship reached; no page errors.
'use strict';
const H = require('../harness');
H.suite('robot-mall', async (c) => {
  const t = c.t; let page, stage = 15;
  await c.case('boots headless and finds Mega Mall', async () => {
    page = await c.open({ query: { headless: 1 } });
    const w = (await page.evaluate(() => window.__game.worlds())).find(x => x.id === 'mall'); t.ok(!!w, 'Mega Mall is registered');
    t.eq(w.friends, 12, 'twelve friends'); t.eq(w.vehicle, 'starship', 'leaves in the starship'); stage = w.index;
  });
  await c.case('level data: kit, escalators, cart, lift, gates, climbing wall, gloves, heavy chain, ball pit, boss, locked goal', async () => {
    await page.evaluate((s) => { window.__game.freeze(true); window.__game.loadStage(s); }, stage);
    const d = await page.evaluate(() => {
      const L = window.__game.level(); const count = (type) => L.entities.filter(e => e.type === type).length; const goal = L.entities.find(e => e.type === 'goal');
      return { kit: L.data.kit, friends: L.friendsTotal, esc: count('escalator'), carts: count('cart'), lifts: count('slift'), lasers: count('laser'), ladders: count('ladder'), gloves: count('gloves'), heavy: L.entities.filter(e => e.type === 'cable' && e.heavy).length, cables: count('cable'), sinkers: count('sinker'), discs: count('disc'), bridges: count('bridge'), buttons: count('button'), ammo: count('ammo'), bossType: L.bossEnt && L.bossEnt.type, goalLocked: goal && goal.locked, checkpoints: count('checkpoint'), song: L.data.song, indoor: !!L.theme.indoor, ssr: !!L.theme.ssr, godRays: !!L.theme.godRays, sections: L.sections.length };
    });
    t.eq(d.kit, 'mall', 'kit id'); t.eq(d.friends, 12, 'friendsTotal'); t.eq(d.esc, 3, 'three escalators'); t.eq(d.carts, 1, 'cart ride'); t.eq(d.lifts, 2, 'glass lift + floating table'); t.eq(d.lasers, 3, 'three neon gates');
    t.eq(d.ladders, 1, 'climbing wall'); t.eq(d.gloves, 1, 'power gloves'); t.eq(d.heavy, 1, 'one heavy chain'); t.eq(d.cables, 4, 'buried wire + 2 coin cables + chain'); t.eq(d.sinkers, 3, 'ball pit balls'); t.eq(d.discs, 3, 'display tables');
    t.eq(d.bridges, 1, 'glass bridge'); t.eq(d.buttons, 1, 'button'); t.eq(d.ammo, 4, 'four star blooms'); t.eq(d.bossType, 'boss_robovac', 'Robo-Vac 9000'); t.eq(d.goalLocked, true, 'goal starts locked'); t.eq(d.checkpoints, 6, 'six checkpoints');
    t.eq(d.song, 'mall', 'mall song'); t.ok(d.indoor && d.ssr && d.godRays, 'indoor theme flags'); t.gt(d.sections, 10, 'many sections');
  });
  await c.case('gap report: every required jump is within limits', async () => {
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok); t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad)); t.gt(rep.length, 10, 'has jump steps');
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Mega Mall on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage, diff, budgetMs: 70000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      const boss = await page.evaluate(() => { const b = window.__game.level().bossEnt; return { beaten: b.beaten, hp: b.hp }; });
      t.eq(r.falls, 0, 'no falls'); t.eq(r.zaps, 0, 'no zaps'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.friendsTotal, 12, 'twelve friends'); t.ok(boss.beaten, 'Robo-Vac beaten'); t.eq(boss.hp, 0, 'no hearts left');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 180000 });
