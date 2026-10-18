// @budget 240000
// Worlds 10–13 · Serpent Starway, Camo Cosmos, Feather Cluster and the secret Lost Galaxy: each
// galaxy builds with the recipe's exact friend/piece totals, its gap report is within limits, and the
// route robot finishes it on Easy and Extra Easy with zero falls, zero zaps, every friend, every piece
// (and the secret portal for 10–12; the Lost Galaxy has none).
'use strict';
const H = require('../harness');
const IDS = ['serpent', 'camo', 'feather', 'lost'];
H.suite('robot-galaxies-b', async (c) => {
  const t = c.t; let page, worlds;
  await c.case('boots headless and registers the four galaxies', async () => {
    page = await c.open({ query: { headless: 1 } });
    worlds = await page.evaluate(() => window.__game.worlds());
    for (const id of IDS) { const w = worlds.find(x => x.id === id); t.ok(!!w, id + ' is registered'); t.eq(!!w.secret, id === 'lost', id + ' secret flag'); }
    const idx = IDS.map(id => worlds.find(x => x.id === id).index); t.ok(idx.every((v, i) => i === 0 || v === idx[i - 1] + 1), 'registered in order: ' + idx.join(','));
    t.eq(worlds.find(x => x.id === 'lost').friends, 55, 'the Lost Galaxy has 55 friends'); t.eq(worlds.find(x => x.id === 'lost').pieces, 22, '… and 22 pieces');
  });
  for (const id of IDS) {
    const w = () => worlds.find(x => x.id === id);
    await c.case(`${id}: level data matches the recipe and the gap report is clean`, async () => {
      const d = await page.evaluate((stage) => {
        window.__game.freeze(true); const t0 = performance.now(); window.__game.loadStage(stage); const ms = performance.now() - t0;
        const L = window.__game.level(); const count = (type) => L.entities.filter(e => e.type === type).length;
        return { ms, friends: L.friendsTotal, pieces: L.piecesTotal, counts: L.data.counts, portals: count('portal'), pieceEnts: count('piece'), friendEnts: L.entities.filter(e => e.type === 'friend' && !e.d.spawned).length, checkpoints: count('checkpoint'), trails: L.entities.filter(e => e.type === 'slide' && e.d.look === 'star').length, chunks: count('chunkmgr'), areas: L.data.areas.length, bad: window.__game.gapReport().filter(r => !r.ok), jumps: window.__game.gapReport().length, cols: L.colliders.statics.length, ents: L.entities.length, song: L.data.song, sky: L.theme.sky.kind, noArea: L.entities.filter(e => e.type === 'friend' && !e.d.area).length, lowg: (L.gravityZones || []).filter(z => z.scale < 1).length };
      }, w().index);
      t.eq(d.friends, w().friends, 'friendsTotal'); t.eq(d.pieces, w().pieces, 'piecesTotal'); t.eq(d.friendEnts, w().friends, 'friend entities'); t.eq(d.pieceEnts, w().pieces, 'piece entities');
      t.eq(d.counts.friends, w().friends, 'counts.friends'); t.eq(d.counts.pieces, w().pieces, 'counts.pieces'); t.eq(d.portals, id === 'lost' ? 0 : 1, 'secret portal count'); t.eq(d.counts.buried, 1, 'one buried friend');
      t.eq(d.noArea, 0, 'every friend has an area'); t.gt(d.checkpoints, d.areas - 2, 'a checkpoint per area after the first'); t.gt(d.trails, d.areas - 3, 'star trails between areas'); t.eq(d.chunks, 1, 'chunk manager');
      t.eq(d.bad.length, 0, 'jumps over the limit: ' + JSON.stringify(d.bad)); t.gt(d.jumps, 4, 'has jump steps');
      t.lt(d.cols, 900, 'collider budget'); t.lt(d.ents, 700, 'entity budget'); t.eq(d.song, id, 'own song'); t.eq(d.sky, 'gradient', 'galaxy sky');
      if (id === 'serpent' || id === 'feather' || id === 'lost') t.gt(d.lowg, 0, 'a floaty (low gravity) zone');
      console.log(`      ${id}: ${d.cols} colliders, ${d.ents} entities, ${d.counts.route} route steps, ${d.counts.coins} coins, built in ${d.ms.toFixed(0)} ms`);
    });
    for (const diff of ['easy', 'xeasy']) {
      await c.case(`${id}: route robot finishes on ${diff}`, async () => {
        const r = await H.runRobot(page, { stage: w().index, diff, budgetMs: 60000 });
        if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   at ${JSON.stringify(r.failed.at)}`);
        t.eq(r.falls, 0, 'no falls'); t.eq(r.zaps, 0, 'no zaps'); t.eq(r.friends, r.friendsTotal, 'all friends rescued'); t.eq(r.pieces, r.piecesTotal, 'all pieces collected');
        t.ok(r.state === 'victory' || r.state === 'finale', 'reached the victory screen, state=' + r.state); t.lt(r.ms, 25000, 'robot wall time');
        const portals = await page.evaluate(() => window.__game.info().portals); t.eq(portals.includes(id), id !== 'lost', 'portal found and stored (none in the Lost Galaxy)');
        console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
      });
    }
  }
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 240000 });
