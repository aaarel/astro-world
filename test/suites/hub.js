// @budget 150000
// Crash Site hub (headless): rescued-friends persistence, loadHub / hubfriends from the Store, the
// picker's home disc, the victory "next" skipping the hub, the robot walking the hub loop on both
// difficulties, the title parade entity, the hidden puzzle-piece wall and puzzleSvg for every id.
'use strict';
const H = require('../harness');
H.suite('hub', async (c) => {
  const t = c.t; let page;
  const press = (action, n = 1) => page.evaluate(({ action, n }) => { for (let i = 0; i < n; i++) window.__game.press(action); }, { action, n });
  const settle = () => page.evaluate(() => window.__game.step(24));
  const SEEDED = { island: { ids: ['f1', 'f2', 'f3'], n: 3, colors: { f1: 0xff5c8a, f2: 0x5cc8ff, f3: 0xffd34d } }, reef: { ids: ['f1', 'f2'], n: 2, colors: {} }, candy: { ids: ['f4'], n: 1, colors: { f4: 0x7dde6a } } };

  await c.case('Store rescued updates on rescue; rescuedTotal sums across worlds', async () => {
    page = await c.open({ query: { headless: 1 } });
    await page.evaluate(() => { window.__game.freeze(true); window.__game.loadStage(1); });
    const r = await page.evaluate(() => { const g = window.__game.game; const f = g.level.entities.find(e => e.type === 'friend' && !e.d.hidden && !e.d.buried); g.P.teleportTo(f.pos.x, f.pos.y, f.pos.z + 0.6, Math.PI); window.__game.step(10); return { id: f.id, rescued: f.rescued, store: window.__game.store.get('rescued'), total: window.__game.rescuedTotal(), inIsland: window.__game.rescuedIn('island') }; });
    t.ok(r.rescued, 'friend rescued by touch'); t.ok(r.store && r.store.island && r.store.island.ids.includes(r.id), 'Store rescued has the id: ' + JSON.stringify(r.store));
    t.eq(r.store.island.n, 1, 'n counts'); t.eq(r.total, 1, 'rescuedTotal'); t.eq(r.inIsland, 1, 'rescuedIn');
    // restarting the level keeps the persisted progress and never duplicates an id
    const r2 = await page.evaluate((id) => { window.__game.loadStage(1); const g = window.__game.game; const f = g.level.byId(id); g.P.teleportTo(f.pos.x, f.pos.y, f.pos.z + 0.6, Math.PI); window.__game.step(10); return { n: window.__game.store.get('rescued').island.ids.length, total: window.__game.rescuedTotal(), coins: window.__game.store.get('coinsTotal') }; }, r.id);
    t.eq(r2.n, 1, 'no duplicate ids'); t.eq(r2.total, 1, 'total unchanged');
    const ct = await page.evaluate(() => { const g = window.__game.game; g.collectCoin(7, g.P.pos); g.saveCoinsTotal(true); return { mem: window.__game.coinsTotal, store: window.__game.store.get('coinsTotal') }; });
    t.ok(ct.mem >= 7 && ct.store === ct.mem, 'coinsTotal persisted: ' + JSON.stringify(ct));
  });

  await c.case('loadHub mounts stage 0 with no friends to rescue; hubfriends match the Store (capped)', async () => {
    const r = await page.evaluate((seed) => { const g = window.__game.game; window.__game.store.set('rescued', seed); g.rescuedStore = seed; window.__game.loadHub(); const hf = window.__game.entities.filter(e => e.type === 'hubfriend' && e.alive); return { info: window.__game.info(), hf: hf.length, colors: hf.map(e => e.color), worlds: hf.map(e => e.world), last: window.__game.store.get('lastStage'), total: window.__game.rescuedTotal(), notInWorlds: !window.__game.worlds().some(w => w.id === 'hub'), hub: window.__game.hubWorld() }; }, SEEDED);
    t.eq(r.info.state, 'play'); t.eq(r.info.stage, 0, 'stage 0'); t.eq(r.info.world, 'hub'); t.ok(r.info.hub, 'info.hub'); t.eq(r.info.friendsTotal, 0, 'nothing to rescue in the hub');
    t.eq(r.hf, 6, 'one hubfriend per rescued id'); t.eq(r.total, 6); t.ok(r.colors.includes(0xff5c8a) && r.colors.includes(0x7dde6a), 'stored colours reused: ' + r.colors.join(','));
    t.eq(r.last, 1, 'lastStage stays the last real stage'); t.ok(r.notInWorlds, 'hub is not a world'); t.eq(r.hub.index, 0);
    // the level is cached: a second visit with more rescued friends respawns the right number; a huge list is capped
    const big = {}; for (let w = 0; w < 10; w++) { const ids = []; for (let i = 0; i < 12; i++) ids.push('f' + i); big['w' + w] = { ids, n: 12 }; }
    const r2 = await page.evaluate((big) => { const g = window.__game.game; window.__game.store.set('rescued', big); g.rescuedStore = big; window.__game.loadStage(1); window.__game.loadHub(); window.__game.step(60); const hf = window.__game.entities.filter(e => e.type === 'hubfriend'); return { alive: hf.filter(e => e.alive).length, all: hf.length, total: window.__game.rescuedTotal(), falls: window.__game.info().falls }; }, big);
    t.eq(r2.total, 120, 'total'); t.eq(r2.alive, 48, 'capped at 48 visible'); t.eq(r2.all, 48, 'pool reused, no leaks'); t.eq(r2.falls, 0);
    const r3 = await page.evaluate((seed) => { const g = window.__game.game; window.__game.store.set('rescued', seed); g.rescuedStore = seed; window.__game.loadHub(); window.__game.step(30); const hf = window.__game.entities.filter(e => e.type === 'hubfriend'); return { alive: hf.filter(e => e.alive).length, all: hf.length, summary: window.__game.level().byId('gallery').summary() }; }, SEEDED);
    t.eq(r3.alive, 6, 'shrinks back'); t.eq(r3.all, 48, 'pool kept'); t.eq(r3.summary.length, await page.evaluate(() => window.__game.worlds().length), 'one gallery frame per world');
    t.eq(r3.summary[0].rescued, 3, 'gallery shows 3/6 for world 1'); t.eq(r3.summary[0].total, 6);
  });

  await c.case('picker: home disc first, selecting it loads the hub; victory next skips the hub', async () => {
    await page.evaluate(() => { window.__game.loadStage(2); window.__game.game.toPicker(); }); await settle();
    const p = await page.evaluate(() => { const grid = document.getElementById('picker-grid'); return { first: grid.firstElementChild.className, discs: grid.querySelectorAll('.disc').length, worlds: window.__game.worlds().length, sel: window.__game.pickerSelect(), hasArt: grid.firstElementChild.innerHTML.includes('<svg') }; });
    t.includes(p.first, 'hdisc', 'first cell is the home disc'); t.eq(p.discs, p.worlds, 'world discs untouched'); t.ok(p.hasArt, 'home disc has art'); t.eq(p.sel, 1, 'starts on the last real stage');
    await press('left'); t.eq(await page.evaluate(() => window.__game.pickerSelect()), 0, 'left to world 1');
    await press('left'); t.eq(await page.evaluate(() => window.__game.pickerSelect()), -1, 'left again selects the hub');
    const selCls = await page.evaluate(() => document.getElementById('picker-grid').firstElementChild.className); t.includes(selCls, 'sel', 'home disc highlighted');
    await press('left'); t.eq(await page.evaluate(() => window.__game.pickerSelect()), p.worlds - 1, 'wraps to the last world');
    await press('right'); t.eq(await page.evaluate(() => window.__game.pickerSelect()), -1, 'wraps back to the hub');
    await press('ok'); const i = await page.evaluate(() => window.__game.info()); t.eq(i.state, 'play'); t.eq(i.stage, 0, 'hub loaded from the picker');
    // the pause menu has a home button
    await press('pause'); await settle(); const nb = await page.evaluate(() => ({ n: document.querySelectorAll('#pause-buttons button').length, home: !!document.getElementById('btn-hub') })); t.eq(nb.n, 4, 'four pause buttons'); t.ok(nb.home, 'home button present');
    await press('pause');
    // victory after world 1 offers world 2 (never the hub); after the last world there is no next
    const v = await page.evaluate(() => { window.__game.loadStage(1); const g = window.__game.game; g.goal(g.level.entities.find(e => e.type === 'goal')); return { state: g.state, next: !!document.getElementById('btn-next') }; });
    t.eq(v.state, 'victory'); t.ok(v.next, 'next button exists'); await settle(); await press('ok'); t.eq(await page.evaluate(() => window.__game.info().stage), 2, 'next goes to world 2');
    const last = await page.evaluate(() => { const n = window.__game.worlds().length; const g = window.__game.game; if (g.worldAt(n).secret) { g.lostUnlocked = true; } window.__game.loadStage(n); g.goal(g.level.entities.find(e => e.type === 'goal')); return { state: g.state, next: !!document.getElementById('btn-next') }; });
    t.eq(last.state, 'victory'); t.ok(!last.next, 'no next after the last world (hub is skipped)');
  });

  for (const diff of ['easy', 'xeasy']) {
    await c.case(`robot walks the hub loop on ${diff} with no falls`, async () => {
      await page.evaluate((seed) => { const g = window.__game.game; window.__game.store.set('rescued', seed); g.rescuedStore = seed; }, SEEDED);
      const r = await H.runRobot(page, { stage: 0, diff, budgetMs: 40000 });
      if (!r.ok) t.fail(`robot failed at step ${r.failed.i} (${JSON.stringify(r.failed.step)}): ${r.failed.reason}\n   trace: ${JSON.stringify(r.failed.trace.slice(-12))}`);
      t.eq(r.falls, 0, 'no falls'); t.eq(r.world, 'hub'); t.eq(r.state, 'play', 'still playing (no goal in the hub)'); t.gt(r.coins, 5, 'picked up coins on the loop');
      const gaps = await page.evaluate(() => window.__game.gapReport()); t.eq(gaps.filter(g => !g.ok).length, 0, 'gap report ok');
      const hf = await page.evaluate(() => window.__game.entities.filter(e => e.type === 'hubfriend' && e.alive).map(e => [+e.pos.x.toFixed(1), +e.pos.y.toFixed(1), +e.pos.z.toFixed(1)]));
      t.ok(hf.every(p => Math.hypot(p[0], p[2]) < 16 && p[1] > -1 && p[1] < 8), 'hubfriends stay on the island: ' + JSON.stringify(hf));
      console.log(`      ${diff}: ${r.time}s game time, ${r.coins} coins, ${r.bumps} bumps, ${r.ms} ms`);
    });
  }

  await c.case('spinning a hubfriend makes it hop (no harm)', async () => {
    const r = await page.evaluate(() => { const g = window.__game.game; window.__game.loadHub(); const f = window.__game.entities.find(e => e.type === 'hubfriend' && e.alive && e.role === 'fire'); window.__game.teleport(f.pos.x + 0.8, f.pos.y, f.pos.z, Math.PI); window.__game.step(5); window.__game.press('spin'); let maxLift = 0; for (let i = 0; i < 60; i++) { window.__game.step(1); maxLift = Math.max(maxLift, f.lift); } return { maxLift, alive: f.alive, falls: window.__game.info().falls, P: g.P.state }; });
    t.gt(r.maxLift, 0.5, 'friend hopped'); t.ok(r.alive, 'still there'); t.eq(r.falls, 0);
  });

  await c.case('parade entity exists on the title scene and is gone after loadStage(1)', async () => {
    const r = await page.evaluate(() => { const g = window.__game.game; g.showTitle(); const lvl = window.__game.mountTitleScene(); const p = lvl.byId('parade'); window.__game.step(30); const during = { has: !!p, alive: p && p.alive, members: p ? p.list.length : -1, world: window.__game.info().world, friendsTotal: lvl.friendsTotal, title: g.titleMode }; window.__game.loadStage(1); const after = { has: !!window.__game.level().byId('parade'), inList: window.__game.entities.some(e => e.type === 'parade'), title: g.titleMode, state: g.state }; return { during, after, friendsLater: window.__game.level().friendsTotal }; });
    t.ok(r.during.has && r.during.alive, 'parade present on the title scene'); t.eq(r.during.world, 'island'); t.eq(r.during.members, 6, 'parade sampled the rescued friends'); t.ok(r.during.title, 'title mode');
    t.ok(!r.after.has && !r.after.inList, 'parade removed for play'); t.ok(!r.after.title); t.eq(r.after.state, 'play'); t.eq(r.friendsLater, 6, 'world 1 unchanged');
    // with nothing rescued the parade falls back to the two peeking friends (list empty, no crash)
    const r2 = await page.evaluate(() => { const g = window.__game.game; window.__game.store.set('rescued', {}); g.rescuedStore = {}; const lvl = window.__game.mountTitleScene(); const p = lvl.byId('parade'); window.__game.step(10); const n = p.list.length; window.__game.loadStage(1); return { n, gone: !window.__game.level().byId('parade') }; });
    t.eq(r2.n, 0, 'empty list → peek mode'); t.ok(r2.gone);
  });

  await c.case('piecewall: spin reveals the piece, collecting it persists in Store pieces; floor tile opens on stomp', async () => {
    const r = await page.evaluate(() => {
      const g = window.__game.game; window.__game.store.remove('pieces'); g.piecesStore = {}; window.__game.loadStage(1); const L = g.level;
      // add a wall + hidden piece to the live level the way L.pieceWall does (piece first, then the wall), on the start island
      const total0 = L.piecesTotal; L.addEntity('piece', { id: 'tw_piece', x: 2, y: 0, z: -2, n: total0 }); L.piecesTotal = total0 + 1; const w = L.addEntity('piecewall', { id: 'tw', piece: 'tw_piece', x: 2, y: 0, z: -2, w: 2.4, h: 2.0, th: 0.4, yaw: 0 });
      const piece = L.byId('tw_piece'); w.reset(); const hiddenBefore = !piece.alive && w.col.enabled;
      // stand in front (+z side), spin
      window.__game.teleport(2, 0, -0.6, Math.PI); window.__game.step(5); window.__game.press('spin'); window.__game.step(10); const cracked = w.state; window.__game.step(30); const open = w.state; const colOff = !w.col.enabled; const alive = piece.alive || g.pieces.includes('tw_piece'); // (standing close enough already collects it)
      window.__game.step(40); const pp = piece.pos.clone(); // walk into the floating piece
      window.__game.teleport(pp.x, 0, pp.z, Math.PI); window.__game.step(10);
      return { hiddenBefore, cracked, open, colOff, alive, collected: !piece.alive, pieces: window.__game.info().pieces, store: window.__game.store.get('pieces'), pp: [pp.x, pp.y, pp.z] };
    });
    t.ok(r.hiddenBefore, 'piece hidden and wall solid before'); t.eq(r.cracked, 'cracked', 'spin cracks'); t.eq(r.open, 'open', 'then opens'); t.ok(r.colOff, 'collider off'); t.ok(r.alive, 'piece revealed');
    t.ok(r.collected, 'piece collected at ' + JSON.stringify(r.pp)); t.eq(r.pieces, 1); t.ok(r.store && r.store.island && r.store.island.includes('tw_piece'), 'Store pieces: ' + JSON.stringify(r.store));
    // reset restores the wall and hides the piece again; a floor tile opens on a stomp
    const r2 = await page.evaluate(() => {
      const g = window.__game.game; window.__game.loadStage(1); const L = g.level; const w = L.byId('tw'); const piece = L.byId('tw_piece'); const restored = w.state === 'intact' && w.col.enabled && !piece.alive;
      L.addEntity('piece', { id: 'tf_piece', x: -1.5, y: 0, z: 4.5, n: 9 }); const f = L.addEntity('piecewall', { id: 'tf', piece: 'tf_piece', x: -1.5, y: 0, z: 4.5, w: 1.6, h: 1.6, floor: true }); f.reset();
      window.__game.teleport(-1.5, 2.6, 4.5, Math.PI); for (let i = 0; i < 60 && f.state === 'intact'; i++) window.__game.step(1); const st = f.state; window.__game.step(40);
      return { restored, st, open: f.state, walkable: f.col.enabled, pieceAlive: L.byId('tf_piece').alive || g.pieces.includes('tf_piece'), falls: window.__game.info().falls };
    });
    t.ok(r2.restored, 'reset restores the wall'); t.eq(r2.st, 'cracked', 'stomp cracks the floor tile'); t.eq(r2.open, 'open'); t.ok(r2.walkable, 'floor tile stays walkable'); t.ok(r2.pieceAlive, 'piece popped up'); t.eq(r2.falls, 0);
    // the robot step: walk, spin, collect (route steps 0..1 of world 1 with the piecewall inserted at 1)
    const fs = require('fs'), path = require('path');
    await page.evaluate(fs.readFileSync(path.join(H.ROOT, 'test/robot.js'), 'utf8'));
    for (const f of fs.readdirSync(path.join(H.ROOT, 'test/robot_steps')).filter(f => f.endsWith('.js')).sort()) await page.evaluate(fs.readFileSync(path.join(H.ROOT, 'test/robot_steps', f), 'utf8'));
    const rep = await page.evaluate(() => { const g = window.__game.game; const route = window.__game.game.getLevel(1).route; route.splice(1, 0, { t: 'piecewall', id: 'tw', x: 2, y: 0, z: -3.4 }); window.__robot.setup({ stage: 1, diff: 'easy' }); const r = window.__robot.runRange(0, 2, 20000); route.splice(1, 1); const w = g.level.byId('tw'); return { ok: r.ok, failed: r.failed, state: w.state, pieceAlive: g.level.byId('tw_piece').alive, pieces: window.__game.info().pieces, falls: r.falls }; });
    t.ok(rep.ok, 'robot piecewall step: ' + JSON.stringify(rep.failed)); t.eq(rep.state, 'open', 'robot opened the wall'); t.ok(!rep.pieceAlive, 'robot collected the piece'); t.eq(rep.pieces, 1); t.eq(rep.falls, 0);
  });

  await c.case('puzzleSvg parses with `total` cells for every id (3–6) and ICONS.hub exists', async () => {
    const r = await page.evaluate(() => {
      const out = []; const parser = new DOMParser(); const ICONS = window.__game.icons(); const puzzleSvg = window.__game.puzzleSvg;
      for (const id of ['island', 'reef', 'station', 'candy', 'jungle', 'topsy', 'mall', 'beanstalk', 'wonder', 'hub']) for (const total of [3, 4, 5, 6]) {
        const svg = puzzleSvg(id, 2, total); const doc = parser.parseFromString(svg, 'image/svg+xml');
        out.push({ id, total, err: doc.getElementsByTagName('parsererror').length, cells: doc.querySelectorAll('[data-cell]').length, found: doc.querySelectorAll('[data-found="1"]').length, own: ['sky', 'space', 'water', 'bg', 'gal'].some(k => svg.includes(`pz-${id}-${k}`)) && !svg.includes('<circle cx="50" cy="50" r="16"') });
      }
      const hub = ICONS.hub; const hd = parser.parseFromString(hub, 'image/svg+xml');
      return { out, hub: { ok: typeof hub === 'string' && hub.startsWith('<svg') && hd.getElementsByTagName('parsererror').length === 0, vb: hd.documentElement.getAttribute('viewBox') } };
    });
    for (const o of r.out) { t.eq(o.err, 0, `${o.id}/${o.total} parses`); t.eq(o.cells, o.total, `${o.id}/${o.total} cells`); t.eq(o.found, 2, `${o.id}/${o.total} found`); t.ok(o.own, `${o.id} has its own scene (not the fallback)`); }
    t.ok(r.hub.ok, 'ICONS.hub parses'); t.eq(r.hub.vb, '0 0 100 100');
  });

  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 150000 });
