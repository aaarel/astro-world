// @budget 90000
// Cable pulling: grab, pull, slack on Easy vs staying on Extra Easy, buried friend rescue, coin shower,
// rising stair, heavy chain needs gloves, panel rip, and every cable in every world can be pulled out.
'use strict';
const H = require('../harness');
H.suite('cables', async (c) => {
  const t = c.t; let page;
  const setup = `window.__c = (() => {
    const g = window.__game; const G = g.game; const P = G.P;
    const run = (mx, my, held, n) => { G.input.override = { move: { x: mx, y: my }, look: { x: 0, y: 0 }, held: held || {} }; for (let i = 0; i < n; i++) G.step(); };
    const put = (x, y, z) => { g.setCamera('fixed'); G.level.fixedYaw = 0; g.teleport(x, y, z, Math.PI); G.cam.yaw = 0; G.cam.snap(0); run(0, 0, {}, 20); };
    // stand at a cable's pull spot and pull along its direction (fixed camera yaw 0: stick x = world +x, stick y = world -z)
    const pull = (cable, steps, hold = true) => { const sx = cable.dirX, sy = -cable.dirZ; run(sx, sy, hold ? { spin: true } : {}, steps); };
    const standAt = (cable) => put(cable.socket.x + cable.dirX * (cable.gripLen + 0.6), cable.pos.y, cable.socket.z + cable.dirZ * (cable.gripLen + 0.6));
    return { g, G, P, run, put, pull, standAt };
  })();`;
  await c.case('World 1: grab the coin cable, pull, snap → coin shower', async () => {
    page = await c.open({ query: { headless: 1 } });
    await page.evaluate(() => { window.__game.freeze(true); window.__game.loadStage(1); }); await page.evaluate(setup);
    const r = await page.evaluate(() => { const m = window.__c; const cb = m.G.level.byId('coins1'); m.standAt(cb); m.run(0, 0, { spin: true }, 3); const holding = m.P.controller === cb && m.P.state === 'pull'; const p0 = cb.pulled; m.pull(cb, 60); const p1 = cb.pulled; const coins0 = m.g.info().coins; m.pull(cb, 240); m.run(0, 0, {}, 90); const shower = m.G.level.entities.filter(e => e.type === 'coin' && e.d.spawned && (e.alive || e.collected)).length; return { holding, p0, p1, out: cb.out, coins: m.g.info().coins - coins0 + shower, state: m.P.state }; });
    t.ok(r.holding, 'grabbed with spin held ' + JSON.stringify(r)); t.gt(r.p1, r.p0 + 0.5, 'pulled while pushing away'); t.ok(r.out, 'cable came out'); t.gt(r.coins, 5, 'coins collected from the shower');
  });
  await c.case('Easy: letting go slides the cable back; Extra Easy: it stays', async () => {
    const r = await page.evaluate(() => { const m = window.__c; m.g.loadStage(1); const cb = m.G.level.byId('coins1');
      m.g.setDifficulty('easy'); m.standAt(cb); m.run(0, 0, { spin: true }, 3); m.pull(cb, 50); const a = cb.pulled; m.run(0, 0, {}, 120); const aAfter = cb.pulled;
      m.g.loadStage(1); const cb2 = m.G.level.byId('coins1'); m.g.setDifficulty('xeasy'); m.standAt(cb2); m.run(0, 0, { spin: true }, 3); m.pull(cb2, 50); const b = cb2.pulled; m.run(0, 0, {}, 120); const bAfter = cb2.pulled; m.g.setDifficulty('easy'); return { a, aAfter, b, bAfter }; });
    t.gt(r.a, 0.5); t.lt(r.aAfter, r.a * 0.5, 'slid back on Easy ' + JSON.stringify(r)); t.gt(r.b, 0.5); t.near(r.bAfter, r.b, 0.01, 'stayed on Extra Easy ' + JSON.stringify(r));
  });
  await c.case('buried friend pops up and is rescued when the wire comes out', async () => {
    const r = await page.evaluate(() => { const m = window.__c; m.g.loadStage(1); const w = m.G.level.byId('wire_f1'); const f = m.G.level.byId('f1'); const buried0 = f.buried; m.standAt(w); m.run(0, 0, { spin: true }, 3); m.pull(w, 300); m.run(0, 0, {}, 90); return { buried0, buried: f.buried, rescued: f.rescued, friends: m.g.info().friends }; });
    t.ok(r.buried0, 'friend starts buried'); t.ok(!r.buried && r.rescued, 'friend rescued ' + JSON.stringify(r)); t.eq(r.friends, 1);
  });
  await c.case('rising stair: platforms rise with a delay between each; heavy chain needs gloves; panel rips off', async () => {
    const r = await page.evaluate(() => {
      const m = window.__c; m.g.loadStage(1); const L = m.G.level; for (const e of L.entities) if (e.type === 'critter' || e.type === 'ball') e.alive = false;
      for (let i = 0; i < 3; i++) L.addEntity('riser', { id: 'r' + i, group: 'stair', x: -4 + i * 2.2, y: 2.2 + (i + 1) * 0.8, z: -46, w: 2, d: 2, h: 0.5, drop: 3 });
      const cord = L.addEntity('cable', { id: 'cord', x: 6, y: 2.2, z: -43.5, yaw: -Math.PI / 2, reward: 'rise', target: 'stair' });
      const heavy = L.addEntity('cable', { id: 'heavy', x: 6, y: 2.2, z: -47.5, yaw: -Math.PI / 2, reward: 'panel', target: 'panel1', heavy: true });
      L.addEntity('wallpanel', { id: 'panel1', x: -2, y: 2.2, z: -49, w: 3, h: 3, th: 0.3, yaw: 0 }); L.addEntity('gloves', { id: 'gl', x: 3, y: 2.2, z: -45 });
      const g0 = L.colliders.groundAt(-4, -46, 10, 0); m.standAt(cord); m.run(0, 0, { spin: true }, 3); for (let k = 0; k < 60 && !cord.out; k++) m.pull(cord, 10); m.run(0, 0, {}, 40); const mid = [L.byId('r0').up, L.byId('r2').up]; m.run(0, 0, {}, 150);
      const g1 = L.colliders.groundAt(-4, -46, 10, 0);
      // heavy chain without gloves
      m.standAt(heavy); m.run(0, 0, { spin: true }, 3); m.pull(heavy, 200); const noGloves = { pulled: heavy.pulled, out: heavy.out, hint: heavy.hintT > 0 || heavy.nopeT > 0 }; m.run(0, 0, {}, 60);
      m.put(3, 2.2, -43.8); m.run(0, 1, {}, 25); const gloves = m.P.gloves; const panel = L.byId('panel1'); const blockedBefore = panel.col.enabled !== false;
      m.standAt(heavy); m.run(0, 0, { spin: true }, 3); m.pull(heavy, 400); m.run(0, 0, {}, 60);
      return { g0: g0 && g0.y, g1: g1 && g1.y, mid, noGloves, gloves, blockedBefore, out: heavy.out, panelGone: panel.gone, panelOpen: !panel.col.enabled };
    });
    t.ok(!r.g0 || r.g0 < 2.5, 'no stair before'); t.near(r.g1, 3.0, 0.05, 'first step risen to 3.0 ' + JSON.stringify(r)); t.ok(r.mid[0] > r.mid[1], 'staggered rise ' + JSON.stringify(r.mid));
    t.ok(!r.noGloves.out && r.noGloves.pulled <= 0.26 && r.noGloves.hint, 'heavy chain only strains without gloves ' + JSON.stringify(r.noGloves));
    t.ok(r.gloves, 'gloves picked up'); t.ok(r.blockedBefore && r.out && r.panelGone && r.panelOpen, 'panel torn off with gloves ' + JSON.stringify(r));
  });
  await c.case('every cable in every world can be pulled out (gloves given for heavy chains)', async () => {
    const worlds = await page.evaluate(() => window.__game.worlds());
    const bad = [];
    for (const w of worlds) {
      const r = await page.evaluate((idx) => {
        const m = window.__c; try { m.g.loadStage(idx); } catch (e) { return [{ id: 'load', out: true, error: String(e.message || e).slice(0, 80) }]; } const L = m.G.level; const out = [];
        for (const e of L.entities.slice()) { if (e.type !== 'cable') continue; if (e.heavy) m.P.giveGloves(); m.standAt(e); m.run(0, 0, { spin: true }, 3); const held = m.P.controller === e; m.pull(e, 420); m.run(0, 0, {}, 40); out.push({ id: e.id, held, out: e.out, pulled: +e.pulled.toFixed(2), len: e.length, reward: e.d.reward }); }
        return out;
      }, w.index);
      for (const x of r) if (!x.out) bad.push(w.id + ':' + JSON.stringify(x));
      console.log(`      ${w.id}: ${r.length} cables (${r.filter(x => x.out).length} ok)${r[0] && r[0].error ? ' — level failed to build: ' + r[0].error : ''}`);
    }
    t.eq(bad.length, 0, 'cables that did not come out: ' + bad.join(' | '));
  });
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
});
