// @budget 60000
// Movement and feel: jump apex, max jump distance, variable height, coyote time, jump buffer,
// hover per difficulty, edge rails (ground, air on Extra Easy, open zones), ledge assist,
// bubble rescue after a fall, knockback, checkpoints.
'use strict';
const H = require('../harness');
H.suite('movement', async (c) => {
  const t = c.t; let page;
  // helpers run inside the page
  const setup = `window.__m = (() => {
    const g = window.__game; const G = g.game; const P = G.P;
    const press = (held, n = 1) => { G.input.override = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held }; for (let i = 0; i < n; i++) G.step(); };
    const run = (mx, my, held, n) => { G.input.override = { move: { x: mx, y: my }, look: { x: 0, y: 0 }, held: held || {} }; for (let i = 0; i < n; i++) G.step(); };
    const put = (x, y, z) => { g.setCamera('fixed'); G.level.fixedYaw = 0; g.teleport(x, y, z, Math.PI); G.cam.yaw = 0; G.cam.snap(0); run(0, 0, {}, 20); };
    return { g, G, P, press, run, put };
  })();`;
  await c.case('load the mesa (flat ground) headless', async () => {
    page = await c.open({ query: { headless: 1 } });
    await page.evaluate(() => { window.__game.freeze(true); window.__game.loadStage(1); });
    await page.evaluate(setup);
    const ok = await page.evaluate(() => { const m = window.__m; for (const e of m.G.level.entities) if (e.type === 'critter' || e.type === 'ball') e.alive = false; m.put(0, 2.2, -50); return m.P.grounded && Math.abs(m.P.pos.y - 2.2) < 0.01; });
    t.ok(ok, 'Leo stands on the mesa');
  });
  await c.case('jump apex ≈ 2.2 and full jump distance ≈ 4.8', async () => {
    const r = await page.evaluate(() => {
      const m = window.__m; m.put(0, 2.2, -50); let apex = 0; m.press({ jump: true }, 1);
      for (let i = 0; i < 120 && !m.P.grounded; i++) { m.press({ jump: true }, 1); apex = Math.max(apex, m.P.pos.y - 2.2); }
      // distance: run at full speed, jump, keep running until landing
      m.put(0, 2.2, -45); m.run(0, 1, {}, 60); const z0 = m.P.pos.z; m.run(0, 1, { jump: true }, 1); let n = 0; while (!m.P.grounded && n++ < 200) m.run(0, 1, { jump: m.P.vel.y > 0 }, 1);
      return { apex, dist: z0 - m.P.pos.z, maxJump: m.g.maxJumpDistance };
    });
    t.near(r.apex, 2.2, 0.12, 'apex'); t.near(r.dist, r.maxJump, 0.6, 'distance ' + JSON.stringify(r));
  });
  await c.case('letting go early cuts the jump (keeps 45% of the upward speed)', async () => {
    const r = await page.evaluate(() => { const m = window.__m; m.put(0, 2.2, -50); m.press({ jump: true }, 3); const vBefore = m.P.vel.y; m.press({}, 1); return { vBefore, vAfter: m.P.vel.y }; });
    t.ok(r.vAfter < r.vBefore * 0.5 && r.vAfter > r.vBefore * 0.35, 'jump cut ' + JSON.stringify(r));
  });
  await c.case('coyote time: a jump 6 steps after leaving a ledge still works, 12 steps does not', async () => {
    const r = await page.evaluate(() => {
      const m = window.__m; const tryIt = (delay) => { m.put(0, 2.2, -56.0); m.G.level.openZones.push({ x: 0, z: -58, r: 3 }); // allow walking off
        let n = 0; while (m.P.grounded && n++ < 300) m.run(0, 1, {}, 1); m.run(0, 0, {}, delay); const y0 = m.P.pos.y; m.run(0, 0, { jump: true }, 2); return m.P.vel.y > 5; };
      const a = tryIt(6), b = tryIt(12); m.G.level.openZones.splice(-2, 2); return { a, b };
    });
    t.ok(r.a && !r.b, 'coyote ' + JSON.stringify(r));
  });
  await c.case('jump buffer: pressing jump just before landing jumps again on landing', async () => {
    const r = await page.evaluate(() => { const m = window.__m; m.put(0, 2.2, -50); m.press({ jump: true }, 1); m.press({ jump: true }, 20); m.press({}, 1); let n = 0; while (m.P.pos.y > 2.2 + 0.6 && n++ < 100) m.press({}, 1); m.press({ jump: true }, 1); m.press({}, 1); n = 0; while (!m.P.grounded && n++ < 100) m.press({}, 1); m.press({}, 1); return { vy: m.P.vel.y, grounded: m.P.grounded }; });
    t.ok(r.vy > 3 && !r.grounded, 'buffered jump fired ' + JSON.stringify(r));
  });
  await c.case('hover lasts 1.0 s on Easy and 1.7 s on Extra Easy', async () => {
    const r = await page.evaluate(() => {
      const m = window.__m; const measure = (d) => { m.g.setDifficulty(d); m.put(0, 2.2, -50); m.press({ jump: true }, 1); let hoverSteps = 0; for (let i = 0; i < 400 && !m.P.grounded; i++) { m.press({ jump: true }, 1); if (m.P.hovering) hoverSteps++; } return hoverSteps / 60; };
      const easy = measure('easy'), xeasy = measure('xeasy'); m.g.setDifficulty('easy'); return { easy, xeasy };
    });
    t.near(r.easy, 1.0, 0.08, 'easy hover'); t.near(r.xeasy, 1.7, 0.08, 'xeasy hover');
  });
  await c.case('edge rails: Leo cannot walk off the mesa, but can where an open zone allows it', async () => {
    const r = await page.evaluate(() => {
      const m = window.__m; m.put(6, 2.2, -50); m.run(1, 0, {}, 180); const blocked = m.P.grounded && m.P.pos.x < 9.2 && Math.abs(m.P.pos.y - 2.2) < 0.01;
      m.G.level.openZones.push({ x: 9, z: -50, r: 2 }); m.put(6, 2.2, -50); m.run(1, 0, {}, 180); const fellOff = m.P.pos.y < 2.0 || m.P.bubble > 0 || m.P.pos.x > 9.2; m.G.level.openZones.pop(); return { blocked, fellOff, x: m.P.pos.x, y: m.P.pos.y };
    });
    t.ok(r.blocked, 'rails block the drop ' + JSON.stringify(r)); t.ok(r.fellOff, 'open zone lets him through ' + JSON.stringify(r));
  });
  await c.case('Extra Easy air rails stop a jump over the edge unless the gap is marked', async () => {
    const r = await page.evaluate(() => {
      const m = window.__m; m.g.setDifficulty('xeasy'); m.put(7.5, 2.2, -50); m.run(1, 0, { jump: true }, 1); for (let i = 0; i < 90; i++) m.run(1, 0, { jump: i < 15 }, 1);
      const stayed = m.P.pos.x < 9.3 && m.P.grounded && Math.abs(m.P.pos.y - 2.2) < 0.02;
      m.G.level.openZones.push({ x: 10, z: -50, r: 3 }); m.put(7.5, 2.2, -50); m.run(1, 0, { jump: true }, 1); for (let i = 0; i < 60; i++) m.run(1, 0, { jump: i < 15 }, 1); const flew = m.P.pos.x > 9.3; m.G.level.openZones.pop(); m.g.setDifficulty('easy'); return { stayed, flew, x: m.P.pos.x };
    });
    t.ok(r.stayed, 'air rails held him ' + JSON.stringify(r)); t.ok(r.flew, 'marked gap lets him jump ' + JSON.stringify(r));
  });
  await c.case('ledge assist pops Leo onto a ledge he lands just short of', async () => {
    const r = await page.evaluate(() => { const m = window.__m; m.put(0, 1.2, -17.6); // step 2 → the 1.9 ledge is 0.7 higher; stand close and hop weakly
      m.run(0, 1, { jump: true }, 1); m.run(0, 1, {}, 1); let n = 0; while (!m.P.grounded && n++ < 120) m.run(0, 1, {}, 1); return { y: m.P.pos.y, z: m.P.pos.z }; });
    t.near(r.y, 1.9, 0.05, 'on the ledge ' + JSON.stringify(r));
  });
  await c.case('falling far → rescue bubble back to the last safe spot, counted as a fall, no game over', async () => {
    const r = await page.evaluate(() => { const m = window.__m; m.put(0, 2.2, -50); const falls0 = m.g.info().falls; m.P.teleportTo(30, 2.2, -50); let n = 0; while (m.P.bubble <= 0 && n++ < 400) m.run(0, 0, {}, 1); const inBubble = m.P.bubble > 0; n = 0; while (m.P.bubble > 0 && n++ < 400) m.run(0, 0, {}, 1); m.run(0, 0, {}, 30); return { inBubble, falls: m.g.info().falls - falls0, pos: [m.P.pos.x, m.P.pos.y, m.P.pos.z], state: m.g.state }; });
    t.ok(r.inBubble, 'bubble started'); t.eq(r.falls, 1, 'one fall counted'); t.near(r.pos[0], 0, 0.6, 'back at x'); t.near(r.pos[1], 2.2, 0.3, 'back at y'); t.eq(r.state, 'play', 'still playing');
  });
  await c.case('a critter bump knocks Leo back with a short invulnerable blink, no health lost', async () => {
    const r = await page.evaluate(() => { const m = window.__m; m.put(0, 2.2, -50); const b0 = m.g.info().bumps; m.P.invuln = 0; m.P.bump({ x: 0, z: -51 }); return { bumps: m.g.info().bumps - b0, vz: m.P.vel.z, inv: m.P.invuln, lock: m.P.lock }; });
    t.eq(r.bumps, 1); t.gt(r.vz, 3, 'knocked back along +z'); t.near(r.inv, 1.5, 0.01, 'invulnerable 1.5 s on Easy'); t.near(r.lock, 0.35, 0.01);
  });
  await c.case('checkpoint sets the respawn point', async () => {
    const r = await page.evaluate(() => { const m = window.__m; m.put(0, 2.2, -43.5); m.run(0, 1, {}, 40); return { active: m.G.level.byId('cp1').active, respawn: m.G.respawn }; });
    t.ok(r.active, 'cp1 active'); t.near(r.respawn.z, -44.5, 0.01);
  });
  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
});
