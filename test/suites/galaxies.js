// @budget 60000
// The galaxy generator (worlds 6–13): deterministic per seed, recipe totals match exactly, gap reports
// are clean, builds are fast, portals persist and unlock the Lost Galaxy, the puzzle counter reaches
// its total on the victory screen, the Lost Galaxy can be started from the parent menu while locked,
// areaAt() maps positions to areas (HUD slots), and the chunk-hiding rule toggles visibility.
'use strict';
const H = require('../harness');
const IDS = ['squishy', 'dragon', 'gorilla', 'tentacle', 'serpent', 'camo', 'feather', 'lost'];
const RECIPE = { squishy: [24, 10], dragon: [24, 10], gorilla: [42, 16], tentacle: [43, 16], serpent: [42, 16], camo: [40, 16], feather: [48, 19], lost: [55, 22] };

H.suite('galaxies', async (c) => {
  const t = c.t; let page, worlds;
  const byId = (id) => worlds.find(w => w.id === id);
  await c.case('all eight galaxies are registered in order with the recipe totals', async () => {
    page = await c.open({ query: { headless: 1 } });
    worlds = await page.evaluate(() => window.__game.worlds());
    const idx = IDS.map(id => { const w = byId(id); t.ok(!!w, id + ' registered'); return w.index; });
    t.ok(idx.every((v, i) => i === 0 || v === idx[i - 1] + 1), 'consecutive indices: ' + idx.join(','));
    for (const id of IDS) { t.eq(byId(id).friends, RECIPE[id][0], id + ' friends'); t.eq(byId(id).pieces, RECIPE[id][1], id + ' pieces'); t.eq(!!byId(id).secret, id === 'lost', id + ' secret'); }
    t.eq(byId('squishy').vehicle, 'balloon', 'balloon'); t.eq(byId('dragon').vehicle, 'dragon', 'dragon'); t.eq(byId('feather').vehicle, 'owl', 'owl');
  });
  await c.case('counts match the recipes, gap reports are clean, builds are fast', async () => {
    for (const id of IDS) {
      const d = await page.evaluate((stage) => {
        window.__game.freeze(true); const t0 = performance.now(); window.__game.loadStage(stage); const load = performance.now() - t0;
        const L = window.__game.level(); const w = L.world; let best = Infinity; for (let k = 0; k < 3; k++) { const a = performance.now(); w.build(w); best = Math.min(best, performance.now() - a); }
        const rep = window.__game.gapReport();
        return { load, build: best, friends: L.friendsTotal, pieces: L.piecesTotal, counts: L.data.counts, bad: rep.filter(r => !r.ok), hover: rep.filter(r => r.hover).length, cols: L.colliders.statics.length, ents: L.entities.length, areas: L.data.areas.length };
      }, byId(id).index);
      t.eq(d.friends, RECIPE[id][0], id + ' friendsTotal'); t.eq(d.pieces, RECIPE[id][1], id + ' piecesTotal'); t.eq(d.counts.friends, RECIPE[id][0], id + ' counts.friends'); t.eq(d.counts.pieces, RECIPE[id][1], id + ' counts.pieces');
      t.eq(d.counts.portals, id === 'lost' ? 0 : 1, id + ' portals'); t.eq(d.bad.length, 0, id + ' gaps over the limit: ' + JSON.stringify(d.bad)); t.eq(d.hover, id === 'lost' ? 0 : 2, id + ' hover gaps (to the portal moon and back)');
      t.lt(d.cols, 900, id + ' colliders'); t.lt(d.ents, 700, id + ' entities'); t.lt(d.build, 150, id + ' build time ms'); t.gt(d.areas, 5, id + ' areas');
      console.log(`      ${id.padEnd(8)} build ${d.build.toFixed(1)} ms (load ${d.load.toFixed(0)} ms), ${d.cols} colliders, ${d.ents} entities, ${d.counts.route} route steps`);
    }
  });
  await c.case('deterministic: the same seed gives the same colliders and route', async () => {
    const snap = async (seed) => {
      const ctx = await c.newContext({}); const p = await c.openGame(ctx, { query: { headless: 1, seed } });
      const out = await p.evaluate((stage) => { window.__game.freeze(true); window.__game.loadStage(stage); const L = window.__game.level(); return { cols: L.colliders.statics.length, route: L.route.slice(0, 10).map(s => [s.t, s.id || '', +(s.x || 0).toFixed(3), +(s.z || 0).toFixed(3)]), ents: L.entities.length, first: L.data.colliders.slice(0, 5).map(cc => [cc.kind, +cc.x.toFixed(3), +cc.z.toFixed(3)]) }; }, byId('tentacle').index);
      await ctx.close(); return out;
    };
    const a = await snap(1), b = await snap(1), d = await snap(7);
    t.eq(JSON.stringify(a), JSON.stringify(b), 'seed 1 twice');
    t.ok(JSON.stringify(a.first) !== JSON.stringify(d.first) || a.cols !== d.cols || JSON.stringify(a.route) !== JSON.stringify(d.route), 'a different seed changes the layout');
  });
  await c.case('touching a portal stores it; three portals unlock the Lost Galaxy in the picker', async () => {
    const r = await page.evaluate((stage) => {
      const g = window.__game, game = g.game; g.freeze(true); g.store.remove('portals'); game.portals = {}; g.loadStage(stage);
      const L = g.level(); const portal = L.entities.find(e => e.type === 'portal'); g.teleport(portal.pos.x, portal.pos.y + 0.05, portal.pos.z, 0); g.step(10);
      const found = portal.found, stored = g.store.get('portals', {}), info = g.info().portals;
      game.portals = { squishy: true, dragon: true }; game.toPicker(); game.renderPicker();
      const lostBtn = game.picker.els[g.worlds().find(w => w.id === 'lost').index - 1]; const locked2 = lostBtn.classList.contains('locked'), stars2 = lostBtn.querySelectorAll('.stars svg').length;
      game.pickWorld(g.worlds().find(w => w.id === 'lost').index - 1); const stateLocked = game.state;
      game.portals = { squishy: true, dragon: true, gorilla: true }; game.renderPicker(); const locked3 = lostBtn.classList.contains('locked'); const unlocked = game.lostGalaxyUnlocked();
      game.pickWorld(g.worlds().find(w => w.id === 'lost').index - 1); const stateOpen = game.state, world = game.world && game.world.id;
      return { found, stored, info, locked2, stars2, stateLocked, locked3, unlocked, stateOpen, world };
    }, byId('squishy').index);
    t.ok(r.found, 'portal found'); t.ok(r.stored.squishy, "Store 'portals' has squishy"); t.ok(r.info.includes('squishy'), 'info().portals');
    t.ok(r.locked2, 'locked with two portals'); t.eq(r.stars2, 3, 'three star slots on the lock'); t.eq(r.stateLocked, 'picker', 'picking a locked world does nothing');
    t.ok(!r.locked3 && r.unlocked, 'three portals unlock it'); t.eq(r.stateOpen, 'play', 'picking it starts the stage'); t.eq(r.world, 'lost', 'the Lost Galaxy is playing');
  });
  await c.case('the puzzle counter reaches the total and the victory picture is complete', async () => {
    const r = await page.evaluate((stage) => {
      const g = window.__game, game = g.game; g.freeze(true); g.loadStage(stage); const L = g.level();
      const pieces = L.entities.filter(e => e.type === 'piece'); let hud = null;
      for (const p of pieces) { g.teleport(p.pos.x, p.pos.y - 1.0, p.pos.z, 0); g.step(3); }
      hud = document.getElementById('hud-pieces').textContent.trim();
      const goal = L.entities.find(e => e.type === 'goal'); game.goal(goal);
      const svg = document.querySelector('#vic-puzzle svg'); const grid = svg && svg.getAttribute('data-grid');
      return { got: g.info().pieces, total: g.info().piecesTotal, hud, state: game.state, found: svg ? svg.querySelectorAll('[data-found="1"]').length : -1, missing: svg ? svg.querySelectorAll('[data-found="0"]').length : -1, grid };
    }, byId('dragon').index);
    t.eq(r.got, 10, 'ten pieces collected'); t.eq(r.total, 10, 'of ten'); t.includes(r.hud, '10/10', 'HUD counter'); t.eq(r.state, 'victory', 'victory screen');
    t.eq(r.found, 10, 'all puzzle cells filled'); t.eq(r.missing, 0, 'no empty cells');
  });
  await c.case('the Lost Galaxy can be started from the parent menu while locked', async () => {
    const r = await page.evaluate((lostIndex) => {
      const g = window.__game, game = g.game; g.store.remove('lostUnlocked'); game.lostUnlocked = false; game.portals = {}; g.store.remove('portals');
      game.toPicker(); const lockedBefore = !game.lostGalaxyUnlocked();
      g.parent(); g.parentTab('settings'); const sel = document.querySelector('#ptab-settings select'); sel.value = String(lostIndex);
      const btn = [...document.querySelectorAll('#ptab-settings button')].find(b => b.textContent === 'Start'); btn.click(); g.step(2);
      return { lockedBefore, state: game.state, world: game.world && game.world.id, flag: game.lostUnlocked, stored: g.store.get('lostUnlocked', false), unlocked: game.lostGalaxyUnlocked() };
    }, byId('lost').index);
    t.ok(r.lockedBefore, 'locked before'); t.eq(r.state, 'play', 'playing'); t.eq(r.world, 'lost', 'the Lost Galaxy'); t.ok(r.flag && r.stored && r.unlocked, 'lostUnlocked set and stored');
  });
  await c.case('areaAt maps positions to areas and the HUD shows the current area\'s slots', async () => {
    const r = await page.evaluate((stage) => {
      const g = window.__game, game = g.game; g.freeze(true); g.loadStage(stage); const L = g.level(); const areas = L.data.areas;
      const keys = new Set(areas.map(a => a.key)); const friends = L.entities.filter(e => e.type === 'friend');
      const centres = areas.filter(a => a.r > 0).map(a => [a.key, L.areaAt(a.x, a.z)]);
      const okAreas = friends.every(f => keys.has(f.d.area)); const perArea = {}; for (const f of friends) perArea[f.d.area] = (perArea[f.d.area] || 0) + 1;
      const f0 = friends.find(f => f.d.area === 'p0'); g.teleport(f0.pos.x + 1.5, f0.pos.y, f0.pos.z, 0); g.step(2); game.updateHud();
      const slots = document.querySelectorAll('#hud-friends .slot').length; const total = document.getElementById('hud-total').textContent.trim(); const totalShown = !document.getElementById('hud-total').classList.contains('hidden');
      return { centres, okAreas, perArea, here: L.areaAt(f0.pos.x, f0.pos.z), slots, total, totalShown, fnAvailable: typeof L.data.areaAt === 'function' && typeof L.areaAt === 'function' };
    }, byId('gorilla').index);
    t.ok(r.fnAvailable, 'areaAt exists on the data and the level'); t.ok(r.centres.every(([k, a]) => k === a), 'each area centre maps to itself: ' + JSON.stringify(r.centres)); t.ok(r.okAreas, 'every friend has a known area');
    t.eq(r.here, 'p0', 'standing on the first planet'); t.eq(r.slots, r.perArea.p0, 'HUD shows the first planet\'s slots'); t.ok(r.totalShown && /\/42$/.test(r.total), 'running total shown: ' + r.total);
  });
  await c.case('chunk hiding toggles visibility by distance (pure rule, headless)', async () => {
    const r = await page.evaluate(() => {
      const g = window.__game; const L = g.level(); const mgr = L.entities.find(e => e.type === 'chunkmgr'); const cull = mgr.constructor.cull;
      const chunks = [{ x: 0, z: 0, r: 10, obj: { visible: true } }, { x: 0, z: -200, r: 10, obj: { visible: true } }, { x: 80, z: 0, r: 30, obj: { visible: true } }];
      const c1 = cull(chunks, 0, 0, 90); const v1 = chunks.map(c => c.obj.visible);
      const c2 = cull(chunks, 0, -150, 90); const v2 = chunks.map(c => c.obj.visible);
      const c3 = cull(chunks, 0, -150, 90); return { radius: mgr.radius, v1, v2, c1, c2, c3, alwaysUpdate: !!mgr.alwaysUpdate };
    });
    t.eq(r.radius, 90, '90 m radius'); t.eq(JSON.stringify(r.v1), '[true,false,true]', 'near chunks visible, far hidden'); t.eq(JSON.stringify(r.v2), '[false,true,false]', 'moving far away flips them');
    t.eq(r.c1, 1, 'one change on the first cull'); t.eq(r.c2, 3, 'three changes on the second'); t.eq(r.c3, 0, 'idempotent');
  });
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 60000 });
