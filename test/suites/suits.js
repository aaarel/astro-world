// @budget 150000
// Power-up suits (06i_suits.js): pedestals hand out a suit, checkpoints / suit-off pads / level restarts
// take it off, the Dash Booster dashes flat and smashes crack walls (and nothing else does), the Spring
// Fists hit targets from range with auto-aim and grapple rings pull Leo across a void; the Octo-Balloon rises
// while jump is held, the Mouse shrinks Leo for mouseholes and pipes, the Sponge soaks, presses and squirts. Headless Chromium.
'use strict';
const H = require('../harness');
H.suite('suits', async (c) => {
  const t = c.t; let page; let candy = 4, station = 3;
  const setup = `window.__s = (() => {
    const g = window.__game; const G = g.game; const P = G.P;
    const run = (mx, my, held, n) => { G.input.override = { move: { x: mx, y: my }, look: { x: 0, y: 0 }, held: held || {} }; for (let i = 0; i < n; i++) G.step(); };
    // fixed camera yaw 0: stick y = +1 walks toward -z, stick x = +1 toward +x
    const put = (x, y, z, facing) => { g.setCamera('fixed'); G.level.fixedYaw = 0; g.teleport(x, y, z, facing === undefined ? Math.PI : facing); G.cam.yaw = 0; G.cam.snap(0); run(0, 0, {}, 10); };
    const press = (a) => { run(0, 0, { [a]: true }, 1); run(0, 0, {}, 1); };
    const L = () => G.level;
    return { g, G, P, run, put, press, L };
  })();`;
  const wearDash = () => page.evaluate(() => { const m = window.__s; m.put(8.5, 3.6, -127.4); m.run(0, 1, {}, 40); m.run(0, 0, {}, 5); return m.P.suit; });

  await c.case('boots headless; both worlds now count ten friends', async () => {
    page = await c.open({ query: { headless: 1 } });
    const worlds = await page.evaluate(() => window.__game.worlds());
    const wc = worlds.find(w => w.id === 'candy'), ws = worlds.find(w => w.id === 'station'); candy = wc.index; station = ws.index;
    t.eq(wc.friends, 10, 'Candy Kingdom friends'); t.eq(ws.friends, 10, 'Starlight Station friends');
    await page.evaluate((s) => { window.__game.freeze(true); window.__game.loadStage(s); }, candy); await page.evaluate(setup);
    const cfg = await page.evaluate(() => window.__game.config.suits);
    t.ok(cfg && cfg.dash && cfg.fists && cfg.balloon && cfg.mouse && cfg.sponge, 'CONFIG.suits has all five kinds');
  });

  await c.case('(1) walking onto the pedestal puts the Dash Booster on; eyes recolour is harmless headless', async () => {
    const r = await page.evaluate(() => { const m = window.__s; const ped = m.L().byId('suit_dash'); const before = { suit: m.P.suit, taken: ped.taken }; m.put(8.5, 3.6, -127.4); m.run(0, 1, {}, 40); m.run(0, 0, {}, 5); const ctl = m.L().byId('suitctl_dash'); return { before, suit: m.P.suit, info: m.g.info().P.suit, taken: ped.taken, ctl: ctl && ctl.robotHint(), always: ctl && ctl.alwaysUpdate, isCtl: m.P.suitCtl === ctl }; });
    t.eq(r.before.suit, null, 'no suit at first'); t.eq(r.suit, 'dash', 'Dash Booster worn ' + JSON.stringify(r)); t.eq(r.info, 'dash', 'P.info().suit'); t.ok(r.taken, 'pedestal icon taken'); t.ok(r.ctl && r.ctl.worn && r.always && r.isCtl, 'controller entity created on demand ' + JSON.stringify(r.ctl));
  });

  await c.case('(2) a checkpoint takes the suit off and the pedestal re-arms; the suit-off pad takes it off too', async () => {
    const r = await page.evaluate(() => {
      const m = window.__s; const L = m.L(); const ped = L.byId('suit_dash');
      const cp = L.entities.find(e => e.type === 'checkpoint'); m.G.checkpoint(cp); m.run(0, 0, {}, 2);
      const afterCp = { suit: m.P.suit, taken: ped.taken, worn: L.byId('suitctl_dash').worn };
      m.run(0, 0, {}, 70); m.put(8.5, 3.6, -127.4); m.run(0, 1, {}, 40); m.run(0, 0, {}, 5); const reworn = m.P.suit;
      const pad = L.entities.find(e => e.type === 'suitoff'); m.put(pad.pos.x + 2.5, pad.pos.y, pad.pos.z); m.run(-1, 0, {}, 60); m.run(0, 0, {}, 5);
      return { afterCp, reworn, afterPad: m.P.suit, taken: ped.taken };
    });
    t.eq(r.afterCp.suit, null, 'checkpoint removed the suit ' + JSON.stringify(r)); t.ok(!r.afterCp.taken && !r.afterCp.worn, 'pedestal icon is back, controller idle');
    t.eq(r.reworn, 'dash', 'can be worn again'); t.eq(r.afterPad, null, 'suit-off pad removed it ' + JSON.stringify(r)); t.ok(!r.taken, 'pedestal re-armed again');
  });

  await c.case('(3) dash: ≥ 4 m flat with no height loss; one dash per airtime; ground cooldown', async () => {
    t.eq(await wearDash(), 'dash');
    const r = await page.evaluate(() => {
      const m = window.__s; const P = m.P; const ctl = P.suitCtl; const S = m.g.config.suits.dash; const steps = Math.round(S.time * 60);
      m.put(14, 2.2, -122.4); P.facing = Math.PI / 2; m.run(0, 0, {}, 3);
      // ground dash
      const x0 = P.pos.x; m.run(0, 0, { spin: true }, 1); const started = ctl.dashing; m.run(0, 0, {}, steps); const ground = { dx: P.pos.x - x0, dy: P.pos.y - 2.2, started };
      m.run(0, 0, { spin: true }, 1); const cooldownBlocked = !ctl.dashing; m.run(0, 0, {}, 40);
      // air dash: jump, then spin at the top; y must stay put for the whole dash
      const x1 = P.pos.x; m.run(0, 0, { jump: true }, 6); const yStart = P.pos.y; m.run(0, 0, { spin: true }, 1); let yMin = P.pos.y, yMax = P.pos.y;
      for (let i = 0; i < steps - 1; i++) { m.run(0, 0, {}, 1); yMin = Math.min(yMin, P.pos.y); yMax = Math.max(yMax, P.pos.y); }
      const air = { dx: P.pos.x - x1, yStart, yMin, yMax, dashing: ctl.dashing };
      m.run(0, 0, {}, 1); const vxBefore = P.vel.x; m.run(0, 0, { spin: true }, 1); const second = { dashing: ctl.dashing, vx: P.vel.x, grounded: P.grounded }; m.run(0, 0, {}, 60);
      const landed = { grounded: P.grounded, airUsed: ctl.airUsed, dashes: ctl.dashes, falls: m.g.info().falls };
      return { ground, cooldownBlocked, air, vxBefore, second, landed };
    });
    t.ok(r.ground.started, 'spin starts a dash'); t.gt(r.ground.dx, 4.0, 'ground dash ≥ 4 m ' + JSON.stringify(r.ground)); t.near(r.ground.dy, 0, 0.02, 'stays on the ground');
    t.ok(r.cooldownBlocked, 'no second dash during the ground cooldown');
    t.gt(r.air.dx, 4.0, 'air dash ≥ 4 m ' + JSON.stringify(r.air)); t.near(r.air.yMin, r.air.yStart, 0.02, 'no height loss during the dash'); t.near(r.air.yMax, r.air.yStart, 0.02, 'no height gain either');
    t.ok(!r.second.dashing && !r.second.grounded && r.second.vx < 8, 'second press in the same airtime does not dash again ' + JSON.stringify(r.second));
    t.ok(r.landed.grounded && !r.landed.airUsed && r.landed.falls === 0, 'landing re-arms the air dash ' + JSON.stringify(r.landed)); t.eq(r.landed.dashes, 2, 'two dashes made');
  });

  await c.case('(4) the crack wall stops walking and spinning, shatters under a dash, then can be walked through', async () => {
    const r = await page.evaluate(() => {
      const m = window.__s; const P = m.P; const L = m.L(); const w = L.byId('choco_wall');
      m.P.removeSuit(); m.put(34.5, 3.6, -128); P.facing = Math.PI / 2; m.run(1, 0, {}, 60); const noSuit = { x: P.pos.x, alive: w.alive, solid: w.col.enabled };
      m.run(0, 0, { spin: true }, 1); m.run(1, 0, {}, 40); const spun = { x: P.pos.x, alive: w.alive };
      // with the suit: dash from the same spot
      m.put(8.5, 3.6, -127.4); m.run(0, 1, {}, 40); m.run(0, 0, {}, 5); const suit = P.suit;
      m.put(34.5, 3.6, -128); P.facing = Math.PI / 2; m.run(0, 0, {}, 3); m.run(0, 0, { spin: true }, 1); m.run(0, 0, {}, 40);
      const smashed = { x: P.pos.x, alive: w.alive, solid: w.col.enabled, smashed: w.smashed, falls: m.g.info().falls };
      m.P.removeSuit(); m.put(35.5, 3.6, -128); m.run(1, 0, {}, 60); const walked = P.pos.x;
      return { wallX: w.pos.x, noSuit, spun, suit, smashed, walked };
    });
    t.ok(r.noSuit.x < r.wallX - 0.5 && r.noSuit.alive && r.noSuit.solid, 'walking into the wall does nothing ' + JSON.stringify(r.noSuit));
    t.ok(r.spun.x < r.wallX - 0.5 && r.spun.alive, 'a normal spin does nothing either');
    t.eq(r.suit, 'dash'); t.ok(r.smashed.smashed && !r.smashed.alive && !r.smashed.solid, 'dash shattered the wall ' + JSON.stringify(r.smashed)); t.gt(r.smashed.x, r.wallX + 1, 'Leo went through'); t.eq(r.smashed.falls, 0, 'no fall');
    t.gt(r.walked, r.wallX + 1, 'walking through the gap afterwards works');
  });

  await c.case('(4b) candy detour: dash gaps are 4.5–5.0 m, marked hover, with an open zone and coins', async () => {
    const r = await page.evaluate(() => {
      const L = window.__s.L(); const route = L.route; const out = []; let last = null;
      for (const s of route) {
        if (s.t === 'dash' && last && !s.id) {
          const d = Math.hypot(s.x - last[0], s.z - last[2]); let gap = 0, run = 0; const n = Math.ceil(d / 0.1);
          for (let k = 0; k <= n; k++) { const x = last[0] + (s.x - last[0]) * k / n, z = last[2] + (s.z - last[2]) * k / n; const g = L.colliders.groundAt(x, z, s.y + 0.35, s.y - 1.6, 0.05); if (g) run = 0; else { run += d / n; gap = Math.max(gap, run); } }
          const mid = [(last[0] + s.x) / 2, (last[2] + s.z) / 2]; const open = window.__s.P.inOpenZone(mid[0], mid[1]);
          const coins = L.entities.filter(e => e.type === 'coin' && !e.d.spawned && Math.abs(e.pos.z - s.z) < 1 && e.pos.x > Math.min(last[0], s.x) && e.pos.x < Math.max(last[0], s.x)).length;
          out.push({ gap: +gap.toFixed(2), hover: !!s.hover, open, coins });
        }
        if (s.x !== undefined) last = [s.x, s.y, s.z];
      }
      return out;
    });
    t.eq(r.length, 3, 'three dash gaps ' + JSON.stringify(r));
    for (const g of r) { t.ok(g.gap >= 4.4 && g.gap <= 5.0, 'gap within 4.5–5.0: ' + JSON.stringify(g)); t.ok(g.hover && g.open && g.coins >= 3, 'marked hover, open zone, coin line: ' + JSON.stringify(g)); }
  });

  await c.case('(5) Spring Fists: a target 6 m away is hit and builds the bridge; auto-aim within 30°; nothing at 60°', async () => {
    await page.evaluate((s) => { window.__game.loadStage(s); }, station); await page.evaluate(setup);
    const r = await page.evaluate(() => {
      const m = window.__s; const P = m.P; const L = m.L(); const tgt = L.byId('tgt_bridge'); const br = L.byId('fbridge');
      m.put(8.5, 1.4, -64.4); m.run(0, 1, {}, 30); m.run(0, 0, {}, 5); const suit = P.suit; const ctl = P.suitCtl;
      // stand 6 m from the bullseye, facing it exactly
      const a = tgt.aimPoint; const ang = Math.atan2(a.x - 11.0, a.z + 64); const sx = a.x - Math.sin(ang) * 6, sz = a.z - Math.cos(ang) * 6; m.put(sx, 1.4, sz); P.facing = ang; m.run(0, 0, {}, 2);
      const readyBefore = br.ready; m.run(0, 0, { spin: true }, 1); let n = 0; while (!tgt.hit && n++ < 60) m.run(0, 0, {}, 1); const hitAfter = n; const ext = ctl.ext; m.run(0, 0, {}, 90);
      const exact = { suit, dist: +m.P.pos.distanceTo(a).toFixed(2), hit: tgt.hit, hitAfter, readyBefore, ready: br.ready, solid: br.col.enabled, state: ctl.state };
      // auto-aim: reset the target, face 28° off → still hit; 60° off → miss
      const aim = (deg) => { tgt.hit = false; m.put(sx, 1.4, sz); P.facing = ang + deg * Math.PI / 180; m.run(0, 0, {}, 2); m.run(0, 0, { spin: true }, 1); let k = 0; while (!tgt.hit && k++ < 60) m.run(0, 0, {}, 1); const f = P.facing; m.run(0, 0, {}, 60); return { hit: tgt.hit, turned: +Math.abs(((f - ang + Math.PI) % (2 * Math.PI)) - Math.PI).toFixed(2) }; };
      const near = aim(28); const far = aim(60);
      return { exact, near, far };
    });
    t.eq(r.exact.suit, 'fists', 'Spring Fists worn'); t.near(r.exact.dist, 6, 0.4, 'stood 6 m away'); t.ok(r.exact.hit && r.exact.hitAfter < 30, 'target hit within half a second ' + JSON.stringify(r.exact));
    t.ok(!r.exact.readyBefore && r.exact.ready && r.exact.solid, 'the light bridge was built by the target ' + JSON.stringify(r.exact)); t.eq(r.exact.state, 'idle', 'fist came back');
    t.ok(r.near.hit && r.near.turned < 0.05, 'auto-aim turned Leo onto a target 28° off ' + JSON.stringify(r.near)); t.ok(!r.far.hit, 'no auto-aim at 60° ' + JSON.stringify(r.far));
  });

  await c.case('(6) grapple ring: the fist latches on, Leo rides across the 6 m void and lands on the far deck', async () => {
    const r = await page.evaluate(() => {
      const m = window.__s; const P = m.P; const L = m.L(); const ctl = P.suitCtl; const ring = L.byId('ring1'); const falls0 = m.g.info().falls;
      m.put(22.2, 1.4, -64); P.facing = Math.PI / 2; m.run(0, 0, {}, 2); const x0 = P.pos.x;
      m.run(0, 0, { spin: true }, 1); let pulled = false, maxY = P.pos.y, n = 0, states = new Set();
      while (n++ < 300) { m.run(0, 0, {}, 1); states.add(P.state); if (P.controller === ctl) pulled = true; maxY = Math.max(maxY, P.pos.y); if (pulled && !P.controller && P.grounded && n > 5) break; }
      const gnd = L.colliders.groundAt(P.pos.x, P.pos.z, 3, 0);
      return { x0, pulled, states: [...states], x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), grounded: P.grounded, ringX: ring.pos.x, deckTop: gnd && gnd.y, maxY: +maxY.toFixed(2), falls: m.g.info().falls - falls0, steps: n, state: ctl.state };
    });
    t.ok(r.pulled && r.states.includes('ride'), 'Leo was pulled (ride state) ' + JSON.stringify(r));
    t.ok(r.grounded && r.x >= 29.0 && r.x <= 35 && Math.abs(r.y - 1.4) < 0.05 && Math.abs(r.z + 64) < 0.6, 'landed grounded on the far deck ' + JSON.stringify(r));
    t.eq(r.falls, 0, 'no fall'); t.lt(r.steps, 200, 'quick crossing');
  });

  await c.case('(7) restarting the level clears the suit and respawns the pedestal icon', async () => {
    const r = await page.evaluate(() => {
      const m = window.__s; const L = m.L(); const ped = L.byId('suit_fists'); const before = { suit: m.P.suit, taken: ped.taken };
      m.g.loadStage(m.g.info().stage); const L2 = m.G.level; const ped2 = L2.byId('suit_fists'); const ctl = L2.byId('suitctl_fists'); m.run(0, 0, {}, 5);
      return { before, suit: m.P.suit, suitCtl: !!m.P.suitCtl, taken: ped2.taken, ctlWorn: ctl ? ctl.worn : null, sameLevel: L2 === L };
    });
    t.eq(r.before.suit, 'fists', 'was wearing the fists'); t.eq(r.suit, null, 'restart cleared the suit ' + JSON.stringify(r)); t.ok(!r.suitCtl && !r.taken && !r.ctlWorn, 'pedestal icon back, controller idle');
  });

  // ── the soft suits: Octo-Balloon (jungle), Mouse (reef), Sponge (island) ──
  const wearAt = (px, pz, sx, sy, kind) => page.evaluate(({ px, pz, sx, sy, kind }) => { const m = window.__s; m.put(px, m.G.level.colliders.groundAt(px, pz, 30, -30, 0.1).y, pz); m.run(sx, sy, {}, 45); m.run(0, 0, {}, 5); return m.P.suit === kind ? kind : m.P.suit + ' at ' + JSON.stringify(m.P.info()); }, { px, pz, sx, sy, kind });

  await c.case('(9) Octo-Balloon: holding jump rises (faster in the shaft) without touching the hover budget; letting go sinks at ≤ 4 m/s; no fall', async () => {
    const worlds = await page.evaluate(() => window.__game.worlds()); const jungle = worlds.find(w => w.id === 'jungle').index;
    await page.evaluate((s) => { window.__game.loadStage(s); }, jungle); await page.evaluate(setup);
    t.eq(await wearAt(-13, -80.6, 0, -1, 'balloon'), 'balloon', 'pedestal hands out the balloon');
    const r = await page.evaluate(() => {
      const m = window.__s; const P = m.P; const ctl = P.suitCtl; const falls0 = m.g.info().falls;
      // outside the shaft: jump, keep holding → rises at ~rise, stops near base + 9
      m.put(-13, 7.9, -80); m.run(0, 0, {}, 5); const hover0 = m.G.diff.hover; // a jump refills the budget to this; the balloon must never spend it
      m.run(0, 0, { jump: true }, 20); const early = { vy: +P.vel.y.toFixed(2), inflated: ctl.inflated };
      let vmax = -9, vmin = 9; for (let i = 0; i < 100; i++) { m.run(0, 0, { jump: true }, 1); vmax = Math.max(vmax, P.vel.y); vmin = Math.min(vmin, P.vel.y); }
      const risen = { y: +P.pos.y.toFixed(2), vy: +P.vel.y.toFixed(2), vmax: +vmax.toFixed(2), hoverLeft: P.hoverLeft, hovering: P.hovering, inflated: ctl.inflated, inShaft: ctl.inShaft, hoverUsed: P.hoverUsed };
      m.run(0, 0, { jump: true }, 60 * 5); const capped = { y: +P.pos.y.toFixed(2), vy: +P.vel.y.toFixed(2) };
      // let go: deflates, sinks gently, lands without a bubble
      let fmin = 0; for (let i = 0; i < 60 * 6 && !P.grounded; i++) { m.run(0, 0, {}, 1); fmin = Math.min(fmin, P.vel.y); }
      const sunk = { y: +P.pos.y.toFixed(2), grounded: P.grounded, fmin: +fmin.toFixed(2), inflated: ctl.inflated, falls: m.g.info().falls - falls0, hoverLeft: P.hoverLeft };
      // inside the shaft: faster, funnelled to the middle, reaches the nest height
      m.put(-21.2, 7.9, -80.6); m.run(0, 0, {}, 5); m.run(0, 0, { jump: true }, 10); let smax = 0, inShaft = false, n = 0;
      while (P.pos.y < 19.9 && n++ < 60 * 8) { m.run(0, 0, { jump: true }, 1); if (n > 50) smax = Math.max(smax, P.vel.y); inShaft = inShaft || ctl.inShaft; } // (the jump itself is faster for the first half second)
      const shaft = { y: +P.pos.y.toFixed(2), x: +P.pos.x.toFixed(2), z: +P.pos.z.toFixed(2), smax: +smax.toFixed(2), inShaft, steps: n, hoverLeft: P.hoverLeft, falls: m.g.info().falls - falls0 };
      return { hover0, early, risen, capped, sunk, shaft, S: m.g.config.suits.balloon };
    });
    t.ok(r.risen.inflated && r.risen.hovering && r.risen.vy > 1.5 && r.risen.vy <= r.S.rise + 0.3, 'rises at about `rise` while jump is held ' + JSON.stringify(r.risen));
    t.gt(r.risen.y, 7.9 + 3.5, 'went up several metres'); t.eq(r.risen.hoverLeft, r.hover0, 'the hover budget is untouched'); t.ok(!r.risen.inShaft, 'not in the shaft here');
    t.ok(r.capped.y < 7.9 + (r.S.lift || 9) + 1.0 && r.capped.y > 7.9 + 7, 'outside a shaft the rise stops ~9 m above take-off ' + JSON.stringify(r.capped));
    t.ok(r.sunk.grounded && !r.sunk.inflated && Math.abs(r.sunk.y - 7.9) < 0.05, 'let go: deflated and landed back on the deck ' + JSON.stringify(r.sunk));
    t.ok(r.sunk.fmin >= -(r.S.maxFall || 4) - 0.05, 'fall speed capped at ~4 m/s ' + JSON.stringify(r.sunk)); t.eq(r.sunk.falls, 0, 'a 9 m balloon descent is not a fall');
    t.ok(r.shaft.inShaft && r.shaft.y >= 19.9 && r.shaft.smax > r.S.rise + 0.5 && r.shaft.smax <= r.S.maxRise + 0.4, 'the shaft lifts faster, up to the nest height ' + JSON.stringify(r.shaft));
    t.ok(Math.abs(r.shaft.x + 22) < 0.5 && Math.abs(r.shaft.z + 80) < 0.5, 'funnelled to the shaft middle'); t.eq(r.shaft.hoverLeft, r.hover0, 'still no hover budget used'); t.eq(r.shaft.falls, 0, 'no fall');
  });

  await c.case('(10) a checkpoint takes the balloon off mid-air and the normal hover is back', async () => {
    const r = await page.evaluate(() => {
      const m = window.__s; const P = m.P; const L = m.L(); const cp = L.entities.find(e => e.type === 'checkpoint'); m.G.checkpoint(cp); m.run(0, 0, {}, 2);
      const off = { suit: P.suit, ctlWorn: L.byId('suitctl_balloon').worn, ped: L.byId('suit_balloon').taken };
      m.run(0, 0, {}, 70); m.put(-13, 7.9, -80); m.run(0, 0, { jump: true }, 8); const h0 = P.hoverLeft; m.run(0, 0, { jump: true }, 60); return { off, hoverUsed: P.hoverLeft < h0, hovering: P.hovering };
    });
    t.eq(r.off.suit, null, 'checkpoint removed the balloon'); t.ok(!r.off.ctlWorn && !r.off.ped, 'controller idle, pedestal re-armed'); t.ok(r.hoverUsed, 'without the suit the jet-pack hover spends its budget again ' + JSON.stringify(r));
  });

  await c.case('(11) Mouse: Leo shrinks to 0.4 and squeaks; tiny Leo passes the mousehole, a big one is blocked; the pipe refuses a big Leo', async () => {
    const worlds = await page.evaluate(() => window.__game.worlds()); const reef = worlds.find(w => w.id === 'reef').index;
    await page.evaluate((s) => { window.__game.loadStage(s); }, reef); await page.evaluate(setup);
    const r = await page.evaluate(() => {
      const m = window.__s; const P = m.P; const L = m.L(); const hole = L.byId('mh1'), pipe = L.byId('pipe1'); const DRY = 0.7;
      // big Leo first: the hole stops him, the pipe says no
      m.put(15.5, DRY, -143.5); m.run(1, 0, {}, 90); const bigHole = { x: +P.pos.x.toFixed(2), fits: hole.fits(P), blocked: +hole.blocked.toFixed(2), passes: hole.passes };
      m.put(22.6, DRY, -143.7); m.run(1, 0, {}, 60); const bigPipe = { x: +P.pos.x.toFixed(2), controller: !!P.controller, refused: pipe.refused, riding: pipe.riding };
      // wear the suit
      m.put(12.5, DRY, -139.2); m.run(0, 1, {}, 45); m.run(0, 0, {}, 5); const worn = { suit: P.suit, target: P.scaleTarget }; m.run(0, 0, {}, 150); const small = { scale: +P.scale.toFixed(2), radius: +P.radius.toFixed(2), height: +P.height.toFixed(2) };
      m.put(15.5, DRY, -143.5); m.run(1, 0, {}, 110); const smallHole = { x: +P.pos.x.toFixed(2), fits: hole.fits(P), passes: hole.passes, grounded: P.grounded, y: +P.pos.y.toFixed(2) };
      m.put(22.6, DRY, -143.7); let rode = false, n = 0; while (n++ < 60 * 6) { m.run(1, 0, {}, 1); if (P.controller === pipe) rode = true; if (rode && !P.controller && P.grounded && n > 10) break; }
      const smallPipe = { rode, x: +P.pos.x.toFixed(2), z: +P.pos.z.toFixed(2), grounded: P.grounded, exitZ: pipe.exit.z, falls: m.g.info().falls };
      // suit off in the open → full size again
      const pad = L.entities.find(e => e.type === 'suitoff'); m.put(pad.pos.x, DRY, pad.pos.z + 2.5); m.run(0, 1, {}, 60); m.run(0, 0, {}, 150); const after = { suit: P.suit, scale: +P.scale.toFixed(2) };
      return { bigHole, bigPipe, worn, small, smallHole, smallPipe, after, holeX: hole.pos.x };
    });
    t.ok(r.bigHole.x < r.holeX - 0.4 && !r.bigHole.fits && r.bigHole.blocked > 0.5, 'a full-size Leo is stopped by the mousehole ' + JSON.stringify(r.bigHole));
    t.ok(!r.bigPipe.controller && !r.bigPipe.riding && r.bigPipe.refused >= 1, 'the pipe does not grab a big Leo ' + JSON.stringify(r.bigPipe));
    t.eq(r.worn.suit, 'mouse'); t.near(r.worn.target, 0.4, 0.001, 'scale target 0.4'); t.near(r.small.scale, 0.4, 0.01, 'shrunk to 0.4 ' + JSON.stringify(r.small));
    t.ok(r.smallHole.x > r.holeX + 0.8 && r.smallHole.fits && r.smallHole.passes >= 1, 'tiny Leo walks through the hole ' + JSON.stringify(r.smallHole));
    t.ok(r.smallPipe.rode && r.smallPipe.grounded && Math.abs(r.smallPipe.z - r.smallPipe.exitZ) < 1.5 && r.smallPipe.falls === 0, 'tiny Leo rides the pipe into the garden ' + JSON.stringify(r.smallPipe));
    t.eq(r.after.suit, null, 'suit-off pad'); t.near(r.after.scale, 1, 0.01, 'back to full size ' + JSON.stringify(r.after));
  });

  await c.case('(12) Sponge: dry Leo cannot press the weight pad; soaked he is slower, heavy (pad → bridge) and squeezes water that grows walkable seed pads; dry after three squirts', async () => {
    const worlds = await page.evaluate(() => window.__game.worlds()); const island = worlds.find(w => w.id === 'island').index;
    await page.evaluate((s) => { window.__game.loadStage(s); }, island); await page.evaluate(setup);
    const r = await page.evaluate(() => {
      const m = window.__s; const P = m.P; const L = m.L(); const GY = 2.2; const pad = L.byId('wpad1'), br = L.byId('sp_bridge'), pud = L.byId('puddle1'), s1 = L.byId('seed1'), s2 = L.byId('seed2'), s3 = L.byId('seed3');
      m.put(15.5, GY, -46); m.run(0, 1, {}, 45); m.run(0, 0, {}, 5); const ctl = P.suitCtl; const worn = { suit: P.suit, soaked: ctl && ctl.soaked, weight: ctl && ctl.weight };
      // dry: speed reference and the pad ignores him
      m.put(14, GY, -52); m.run(1, 0, {}, 60); const drySpeed = +Math.hypot(P.vel.x, P.vel.z).toFixed(2);
      m.put(21, GY + 0.2, -49.5); m.run(0, 0, {}, 15); const dryPad = { onPad: pad.near(1.2, 0.6), pressed: pad.pressed, weightOn: pad.weightOn, bridge: br.active };
      // soak
      m.put(pud.pos.x, GY, pud.pos.z); m.run(0, 0, {}, 60); const soaked = { soaked: ctl.soaked, squirts: ctl.squirts, weight: ctl.weight, soakTime: m.g.config.suits.sponge.soakTime };
      m.put(14, GY, -52); m.run(1, 0, {}, 60); const x0 = P.pos.x; m.run(1, 0, {}, 60); const wetSpeed = +((P.pos.x - x0) / 1).toFixed(2);
      m.put(21, GY + 0.2, -49.5); m.run(0, 0, {}, 15); const wetPad = { pressed: pad.pressed, fired: pad.fired, bridge: br.active }; m.run(0, 0, {}, 90); const bridge = { ready: br.ready, solid: br.col.enabled };
      m.run(0, -1, {}, 40); m.run(0, 0, {}, 5); const stepped = { pressed: pad.pressed, fired: pad.fired, soaked: ctl.soaked };
      // squeeze at seed 1 from ~2.7 m
      const squeeze = (x, z, seed) => { m.put(x, GY, z); P.facing = Math.atan2(seed.pos.x - x, seed.pos.z - z); m.run(0, 0, {}, 3); m.press('spin'); let k = 0; while (!seed.grown && k++ < 60) m.run(0, 0, {}, 1); const grownAfter = k; m.run(0, 0, {}, 100); const g = L.colliders.groundAt(seed.pos.x, seed.pos.z, 20, 0, 0.1); return { grown: seed.grown, grownAfter, ready: seed.ready, top: g && +g.y.toFixed(2), want: +(GY + seed.h).toFixed(2), squirts: ctl.squirts, soaked: ctl.soaked }; };
      const beforeTop = L.colliders.groundAt(s1.pos.x, s1.pos.z, 20, 0, 0.1).y;
      const q1 = squeeze(30, -53, s1), q2 = squeeze(31.5, -53.5, s2), q3 = squeeze(32.5, -52.6, s3);
      // the grown flower is walkable
      m.put(s1.pos.x, GY + s1.h + 1.0, s1.pos.z); m.run(0, 0, {}, 60); const stand = { y: +P.pos.y.toFixed(2), grounded: P.grounded, want: +(GY + s1.h).toFixed(2) };
      // dry again: a spin is a normal spin and the pad stays up
      m.put(21, GY + 0.2, -49.5); m.run(0, 0, {}, 15); const dryAgain = { pressed: pad.pressed, soaked: ctl.soaked, weight: ctl.weight };
      return { worn, drySpeed, dryPad, soaked, wetSpeed, wetPad, bridge, stepped, beforeTop, q1, q2, q3, stand, dryAgain };
    });
    t.eq(r.worn.suit, 'sponge'); t.ok(!r.worn.soaked && r.worn.weight === 1, 'starts dry and light');
    t.ok(r.dryPad.onPad && !r.dryPad.pressed && !r.dryPad.bridge && r.dryPad.weightOn === 1, 'dry Leo on the pad does not press it ' + JSON.stringify(r.dryPad));
    t.ok(r.soaked.soaked && r.soaked.squirts === 3 && r.soaked.weight > 1.2, 'soaked after standing in the puddle ' + JSON.stringify(r.soaked));
    t.ok(r.wetSpeed < r.drySpeed * 0.88 && r.wetSpeed > r.drySpeed * 0.7, `soaked he walks at ~0.8× (${r.wetSpeed} vs ${r.drySpeed})`);
    t.ok(r.wetPad.pressed && r.wetPad.fired && r.wetPad.bridge, 'heavy Leo presses the pad and the bridge starts ' + JSON.stringify(r.wetPad)); t.ok(r.bridge.ready && r.bridge.solid, 'bridge built');
    t.ok(!r.stepped.pressed && r.stepped.fired && r.stepped.soaked, 'stepping off releases the pad; the bridge stays ' + JSON.stringify(r.stepped));
    t.ok(r.beforeTop < 2.5, 'seed pad not walkable before'); for (const q of [r.q1, r.q2, r.q3]) { t.ok(q.grown && q.grownAfter < 40 && q.ready && q.top !== null && Math.abs(q.top - q.want) < 0.05, 'squeeze grew a walkable pad ' + JSON.stringify(q)); }
    t.ok(r.q1.squirts === 2 && r.q1.soaked && r.q2.squirts === 1 && r.q2.soaked && r.q3.squirts === 0 && !r.q3.soaked, 'three squirts per soak, dry after the third ' + JSON.stringify([r.q1.squirts, r.q2.squirts, r.q3.squirts]));
    t.ok(r.stand.grounded && Math.abs(r.stand.y - r.stand.want) < 0.05, 'Leo stands on the grown flower ' + JSON.stringify(r.stand));
    t.ok(!r.dryAgain.pressed && !r.dryAgain.soaked && r.dryAgain.weight === 1, 'dry again: light');
  });

  await c.case('(13) restart clears the sponge; the pedestal icon returns', async () => {
    const r = await page.evaluate(() => { const m = window.__s; const before = m.P.suit; m.g.loadStage(m.g.info().stage); const L2 = m.G.level; m.run(0, 0, {}, 5); const ctl = L2.byId('suitctl_sponge'); return { before, suit: m.P.suit, taken: L2.byId('suit_sponge').taken, worn: ctl ? ctl.worn : null, seeds: L2.entities.filter(e => e.type === 'seedpad' && e.grown).length }; });
    t.eq(r.before, 'sponge'); t.eq(r.suit, null, 'restart cleared it ' + JSON.stringify(r)); t.ok(!r.taken && !r.worn && r.seeds === 0, 'pedestal back, seed pads reset');
  });

  await c.case('(8) no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 150000 });
