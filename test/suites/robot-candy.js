// @budget 90000
// World 4 · Candy Kingdom: boots headless, the level data has everything the brief asks for, the gap
// report is within limits and the route robot finishes on Easy and Extra Easy with zero falls and
// all ten friends rescued (nine on the main route plus friend 10 behind the Dash Booster detour) (cupcake pad, jelly launches, cotton-candy chain, spiral cake, rainbow
// slide, cream corridor, buried friend, jelly-tower super bounce).
'use strict';
const H = require('../harness');
H.suite('robot-candy', async (c) => {
  const t = c.t; let page, stage = 4;
  await c.case('boots headless and finds Candy Kingdom', async () => {
    page = await c.open({ query: { headless: 1 } });
    const info = await page.evaluate(() => window.__game.info());
    t.eq(info.state, 'title', 'starts on the title screen');
    const worlds = await page.evaluate(() => window.__game.worlds());
    const w = worlds.find(x => x.id === 'candy');
    t.ok(!!w, 'Candy Kingdom is registered');
    t.eq(w.friends, 10, 'ten friends'); t.eq(w.vehicle, 'balloon', 'leaves in the balloon');
    stage = w.index; // 4 once every earlier world is in place; resolved by id so the suite also works alone
  });
  await c.case('level data: 10 friends, bouncers, clouds, slide, cream jets, buried friend, checkpoints, theme', async () => {
    await page.evaluate((s) => { window.__game.freeze(true); window.__game.loadStage(s); }, stage);
    const d = await page.evaluate(() => {
      const L = window.__game.level(); const count = (type, f) => L.entities.filter(e => e.type === type && (!f || f(e))).length;
      return { friends: L.friendsTotal, jelly: count('bouncer', e => e.kind === 'jelly'), cupcakes: count('bouncer', e => e.kind === 'cupcake'), clouds: count('sinker', e => e.kind === 'cotton'), slides: count('slide'), jets: count('jet', e => e.kind === 'cream'), cables: count('cable'), buried: count('friend', e => e.d.buried), gummybush: count('gummybush'), critters: count('critter', e => e.kind === 'gummy'), checkpoints: count('checkpoint'), sea: L.theme.sea && L.theme.sea.kind, sky: L.theme.sky.kind, song: L.data.song, vehicle: L.data.vehicle, open: L.openZones.length, cam: L.camZones.some(z => z.orbit) };
    });
    t.eq(d.friends, 10, 'friendsTotal'); t.eq(d.jelly, 3, 'three jelly blocks'); t.eq(d.cupcakes, 1, 'a cupcake pad'); t.eq(d.clouds, 3, 'three cotton-candy clouds');
    t.eq(d.slides, 1, 'the rainbow slide'); t.eq(d.jets, 4, 'four cream jets'); t.eq(d.cables, 1, 'one wire'); t.eq(d.buried, 1, 'one buried friend'); t.eq(d.gummybush, 3, 'gummy bushes');
    t.gt(d.critters, 5, 'gummy critters'); t.eq(d.checkpoints, 4, 'four checkpoints');
    t.eq(d.sea, 'jelly', 'jelly sea'); t.eq(d.sky, 'gradient', 'pink gradient sky'); t.eq(d.song, 'candy', 'candy song'); t.eq(d.vehicle, 'balloon', 'balloon');
    t.gt(d.open, 10, 'open zones over the gaps and flights'); t.ok(d.cam, 'orbit camera zone around the cake');
  });
  await c.case('gap report: every required jump is within limits', async () => {
    const rep = await page.evaluate(() => window.__game.gapReport());
    const bad = rep.filter(r => !r.ok);
    t.eq(bad.length, 0, 'jumps over the limit: ' + JSON.stringify(bad));
    t.gt(rep.length, 8, 'has jump steps');
    t.eq(rep.filter(r => r.hover).length, 1, 'exactly one marked hover gap');
  });
  for (const diff of ['easy', 'xeasy']) {
    await c.case(`route robot finishes Candy Kingdom on ${diff}`, async () => {
      const r = await H.runRobot(page, { stage, diff, budgetMs: 40000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      t.eq(r.falls, 0, 'no falls'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.pieces, 3, 'three puzzle pieces collected'); t.eq(r.piecesTotal, 3, 'three piece walls'); t.eq(r.friendsTotal, 10, 'ten friends');
      t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state);
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 90000 });
