// @budget 90000
// Story mechanics, tested inside Topsy Town by teleporting Leo around: ladders (up, down, the
// camera-frozen stick rule, jump lets go), escalator carry, flip cards, potions + the tiny door +
// growing under a low ceiling, the floating zone, ammo flowers (cap + regrow), projectiles that hit
// an awake boss, the boss's own vulnerability rule, the locked goal and the HUD hearts.
'use strict';
const H = require('../harness');
H.suite('story-mechanics', async (c) => {
  const t = c.t; let page, stage = 14;
  const ev = (fn, arg) => page.evaluate(fn, arg);
  // drive Leo with a world-space direction for n steps (stick relative to the live camera unless yaw is given)
  const DRIVE = `(function (dx, dz, n, held, yaw) { const g = window.__game.game; for (let i = 0; i < n; i++) { const y = yaw === undefined ? g.cam.yaw : yaw; const l = Math.hypot(dx, dz) || 1; const ux = dx / l, uz = dz / l; const fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y); g.input.override = { move: { x: ux * rx + uz * rz, y: ux * fx + uz * fz }, look: { x: 0, y: 0 }, held: held || {} }; g.step(); } g.input.override = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: {} }; return g.P.info(); })`;
  const settle = (x, y, z, facing) => ev(({ x, y, z, facing }) => { const h = window.__game; h.game.P.release(); h.teleport(x, y, z, facing); h.game.input.override = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: {} }; h.step(30); return h.game.P.info(); }, { x, y, z, facing });

  await c.case('boots headless and loads Topsy Town frozen', async () => {
    page = await c.open({ query: { headless: 1 } });
    stage = await ev(() => window.__game.worlds().find(w => w.id === 'topsy').index);
    await ev((s) => { window.__game.freeze(true); window.__game.loadStage(s); window.__game.step(5); }, stage);
    t.eq(await ev(() => window.__game.info().world), 'topsy', 'topsy loaded');
    t.eq(await ev(() => typeof window.__game.game.spawnProjectile), 'function', 'Game.spawnProjectile installed');
  });

  await c.case('ladder: walking into it grabs, climbing up steps off onto the ledge', async () => {
    await settle(0, 0, -30.2, Math.PI);
    const r = await ev(`(function () { const g = window.__game.game; const e = g.level.byId('ladA'); const drive = ${DRIVE}; drive(0, -1, 40); const grabbed = g.P.controller === e; const y0 = g.P.pos.y; const st = g.P.state;
      // keep pushing "into the wall" under the grab-time camera until he steps off
      let n = 0; while (g.P.controller === e && n++ < 600) drive(0, -1, 1, {}, e.grabYaw); drive(0, 0, 20); return { grabbed, st, y0, y: g.P.pos.y, z: g.P.pos.z, grounded: g.P.grounded, state: g.P.state, n, falls: g.stats.run.totals.falls }; })()`);
    t.ok(r.grabbed, 'grabbed the ladder by walking into it'); t.eq(r.st, 'climb', 'state is climb'); t.near(r.y, 4.0, 0.05, 'stands on the roof after the climb'); t.lt(r.z, -32.2, 'stepped onto the ledge by himself'); t.ok(r.grounded, 'grounded'); t.eq(r.falls, 0, 'no fall');
  });

  await c.case('ladder: the stick is read against the camera heading frozen at the grab', async () => {
    await settle(-11, 6, -77.2, Math.PI);
    const r = await ev(`(function () { const g = window.__game.game; const e = g.level.byId('ladH1'); const drive = ${DRIVE}; drive(0, -1, 40); if (g.P.controller !== e) return { grabbed: false };
      const yaw0 = e.grabYaw; const l = Math.hypot(0, -1); const fx = -Math.sin(yaw0), fz = -Math.cos(yaw0), rx = Math.cos(yaw0), rz = -Math.sin(yaw0); const stick = { x: 0 * rx + -1 * rz, y: 0 * fx + -1 * fz };
      const step = (n) => { for (let i = 0; i < n; i++) { g.input.override = { move: stick, look: { x: 0, y: 0 }, held: {} }; g.step(); } };
      const ya = g.P.pos.y; step(24); const yb = g.P.pos.y; g.cam.yaw += 2; step(24); const yc = g.P.pos.y; const yawNow = g.cam.yaw;
      return { grabbed: true, ya, yb, yc, still: g.P.controller === e, frozen: e.grabYaw === yaw0, yawNow }; })()`);
    t.ok(r.grabbed, 'grabbed'); t.gt(r.yb, r.ya + 1.0, 'climbs with the stick pointing into the wall'); t.gt(r.yc, r.yb + 1.0, 'the same stick still climbs after the camera turned 2 rad'); t.ok(r.frozen, 'grabYaw unchanged');
  });

  await c.case('ladder: jump lets go; pushing out over the ledge above climbs down', async () => {
    await settle(0, 0, -30.2, Math.PI);
    const r1 = await ev(`(function () { const g = window.__game.game; const e = g.level.byId('ladA'); const drive = ${DRIVE}; drive(0, -1, 40); drive(0, -1, 30, {}, e.grabYaw); const yUp = g.P.pos.y; const was = g.P.controller === e; drive(0, 0, 1, { jump: true }); const letGo = g.P.controller !== e; drive(0, 0, 60); return { was, letGo, yUp, y: g.P.pos.y, grounded: g.P.grounded, falls: g.stats.run.totals.falls }; })()`);
    t.ok(r1.was && r1.letGo, 'jump released the ladder'); t.ok(r1.yUp > 1.5, 'was up the ladder'); t.ok(r1.grounded && r1.y < 0.2, 'landed back on the ground'); t.eq(r1.falls, 0, 'no fall');
    // down: from roof C over ladder C (faces -z; the roof is on the +z side of it)
    await settle(5, 5.2, -51.8, Math.PI);
    const r2 = await ev(`(function () { const g = window.__game.game; const e = g.level.byId('ladC'); const drive = ${DRIVE}; let n = 0; while (g.P.controller !== e && n++ < 90) drive(0, -1, 1); const grabbed = g.P.controller === e; const yg = g.P.pos.y;
      n = 0; while (g.P.controller === e && n++ < 600) drive(0, -1, 1, {}, e.grabYaw); drive(0, 0, 20); return { grabbed, yg, y: g.P.pos.y, grounded: g.P.grounded, falls: g.stats.run.totals.falls, z: g.P.pos.z }; })()`);
    t.ok(r2.grabbed, 'caught the ladder when pushing out over the edge'); t.near(r2.yg, 5.2, 0.3, 'caught right at the top'); t.near(r2.y, 1.0, 0.05, 'climbed down to the garden'); t.ok(r2.grounded, 'grounded at the bottom'); t.eq(r2.falls, 0, 'no fall counted');
  });

  await c.case('escalator carries Leo up to the lookout', async () => {
    await settle(-2.5, 1.0, -62.8, Math.PI);
    const r = await ev(`(function () { const g = window.__game.game; const e = g.level.byId('esc1'); const drive = ${DRIVE}; drive(0, -1, 22); const on = g.P.groundCol === e.col; const y0 = g.P.pos.y, z0 = g.P.pos.z; drive(0, 0, 60 * 5); return { on, y0, z0, y: g.P.pos.y, z: g.P.pos.z, grounded: g.P.grounded, falls: g.stats.run.totals.falls }; })()`);
    t.ok(r.on, 'stood on the escalator ramp'); t.gt(r.y, r.y0 + 0.8, 'carried upward without touching the stick'); t.near(r.y, 4.4, 0.1, 'reached the lookout'); t.lt(r.z, r.z0 - 2.5, 'carried along the slope'); t.ok(r.grounded, 'still grounded'); t.eq(r.falls, 0, 'no fall');
  });

  await c.case('flip card: wobbles after landing, flips (no floor), lies flat again', async () => {
    await settle(10.2, 1.0, -60.5, Math.PI / 2);
    const r = await ev(`(function () { const g = window.__game.game; const card = g.level.byId('pool1'); const drive = ${DRIVE}; drive(1, 0, 22); drive(0, 0, 3); const onIt = g.P.groundCol === card.col; const s1 = card.state;
      const seen = { wobble: s1 === 'wobble', flip: false, flat: false, fell: false }; let fy = 99; for (let i = 0; i < 60 * 3; i++) { drive(0, 0, 1); if (card.state === 'wobble') seen.wobble = true; if (card.state === 'flip') { seen.flip = true; if (card.col.enabled) seen.enabledDuringFlip = true; } if (seen.flip && card.state === 'flat') seen.flat = true; fy = Math.min(fy, g.P.pos.y); }
      return { onIt, s1, seen, fy, falls: g.stats.run.totals.falls, enabled: card.col.enabled }; })()`);
    t.ok(r.onIt, 'landed on the card'); t.ok(r.seen.wobble, 'wobbled'); t.ok(r.seen.flip, 'flipped'); t.ok(!r.seen.enabledDuringFlip, 'no floor while flipped'); t.ok(r.seen.flat && r.enabled, 'flat and solid again'); t.lt(r.fy, 0.0, 'Leo dropped into the pool'); t.eq(r.falls, 0, 'the pool is not a fall');
  });

  await c.case('potion shrinks Leo; the tiny door blocks when big and passes when small; growing waits for headroom', async () => {
    await settle(-6.5, 0, -10.4, Math.PI);
    const r = await ev(`(function () { const g = window.__game.game; const drive = ${DRIVE}; const scale0 = g.P.scale; drive(0, 0, 1);
      // big: walk at the door (potion is at z -12.4, step around it)
      g.P.teleportTo(-6.5, 0, -11.2, Math.PI); g.P.lastSafe = { x: -6.5, y: 0, z: -11.2, facing: Math.PI }; drive(0, 0, 10); drive(0, -1, 90); const zBig = g.P.pos.z, scaleBig = g.P.scale;
      // shrink: touch the bottle beside the door, then walk through the door and eat the cake under the low ceiling
      g.P.teleportTo(-4.3, 0, -10.8, Math.PI); drive(0, 0, 10); drive(0, -1, 20); drive(0, 0, 90); const scaleSmall = g.P.scale, target = g.P.scaleTarget;
      g.P.teleportTo(-6.5, 0, -12.6, Math.PI); drive(0, 0, 5); drive(0, -1, 70); const zSmall = g.P.pos.z;
      drive(0, 0, 10); const sIn = g.P.scaleTarget, scIn = g.P.scale; drive(0, 0, 90); const scInLater = g.P.scale; drive(0, 1, 90); drive(0, 0, 90); const scOut = g.P.scale;
      return { scale0, zBig, scaleBig, scaleSmall, target, zSmall, sIn, scIn, scInLater, scOut, tiny: window.__game.config.story.tiny, zNow: g.P.pos.z }; })()`);
    t.eq(r.scale0, 1, 'starts big'); t.ok(r.zBig > -14.0, 'the lintel blocks a big Leo: ' + r.zBig.toFixed(2)); t.near(r.scaleSmall, r.tiny, 0.03, 'bottle shrinks to ×0.5'); t.ok(r.zSmall < -14.4, 'small Leo passes through the door: ' + r.zSmall.toFixed(2));
    t.eq(r.sIn, 1, 'the cake asks for full size'); t.lt(r.scInLater, 0.75, 'but growing is blocked under the low ceiling'); t.near(r.scOut, 1, 0.05, 'grows once outside');
  });

  await c.case('floating zone: capped fall speed, soft landing, no fall counted', async () => {
    await settle(-2.5, 4.4, -72.5, Math.PI / 2);
    const r = await ev(`(function () { const g = window.__game.game; const drive = ${DRIVE}; const f0 = g.stats.run.totals.falls; let minVy = 0, inFloat = false, n = 0; while (g.P.grounded && n++ < 120) drive(-1, 0, 1); let k = 0;
      while (!g.P.grounded && k++ < 60 * 8) { drive(k < 8 ? -1 : k < 20 ? 1 : 0, 0, 1); minVy = Math.min(minVy, g.P.vel.y); if (g.P.inFloat) inFloat = true; }
      return { inFloat, minVy, y: g.P.pos.y, falls: g.stats.run.totals.falls - f0, grounded: g.P.grounded, x: g.P.pos.x }; })()`);
    t.ok(r.inFloat, 'was inside the float zone'); t.ok(r.minVy >= -2.3, 'fall speed capped at 2.2: ' + r.minVy.toFixed(2)); t.ok(r.grounded && Math.abs(r.y - 1.0) < 0.1, 'landed softly on the park floor'); t.eq(r.falls, 0, 'no fall counted');
  });

  await c.case('ammo flowers: give stars, cap at 6, regrow after 3.5 s', async () => {
    const r = await ev(`(function () { const g = window.__game.game; const drive = ${DRIVE}; const a = g.level.byId('ammo1'), b = g.level.byId('ammo2'); const cap = window.__game.config.story.ammoMax; g.P.ammo = { kind: null, n: 0 };
      const h = window.__game; h.teleport(a.pos.x, a.pos.y, a.pos.z + 1.2, Math.PI); drive(0, 0, 5); drive(0, -1, 30); const n1 = g.P.ammo.n, kind = g.P.ammo.kind, picked = !a.ready; drive(0, 0, 10);
      // pick again until the cap, regrowing in between
      let loops = 0; while (g.P.ammo.n < cap && loops++ < 6) { drive(0, 0, Math.round(3.6 * 60)); h.teleport(a.pos.x, a.pos.y, a.pos.z + 1.2, Math.PI); drive(0, -1, 30); }
      const atCap = g.P.ammo.n; drive(0, 0, Math.round(3.6 * 60)); const ready = a.ready; h.teleport(a.pos.x, a.pos.y, a.pos.z + 1.2, Math.PI); drive(0, -1, 30); return { n1, kind, picked, atCap, cap, ready, afterCap: g.P.ammo.n, stillReady: a.ready }; })()`);
    t.eq(r.kind, 'star', 'star ammo'); t.ok(r.n1 >= 1 && r.picked, 'picked from the bloom'); t.eq(r.atCap, r.cap, 'ammo capped at 6'); t.ok(r.ready, 'the bloom regrew'); t.eq(r.afterCap, r.cap, 'never above the cap'); t.ok(r.stillReady, 'a full Leo does not pick the bloom');
  });

  await c.case('boss: wakes, hearts in the HUD, thrown stars hit but do not hurt Grumbleboom, spins only while dizzy', async () => {
    await ev((s) => { window.__game.game.P.release(); window.__game.loadStage(s); window.__game.step(5); }, stage); // a fresh level: the boss is asleep again
    const r = await ev(`(function () { const g = window.__game.game; const b = g.level.bossEnt; const drive = ${DRIVE}; const h = window.__game; const goal = g.level.entities.find(e => e.type === 'goal');
      h.teleport(b.arenaCenter.x, b.arenaCenter.y, b.arenaCenter.z + 10.2, Math.PI); drive(0, 0, 5); const awake0 = b.awake, locked0 = goal.locked; drive(0, -1, 40); const awake1 = b.awake;
      g.updateHud(); const hud = document.getElementById('hud-boss').innerHTML; const hearts = (hud.match(/<svg/g) || []).length;
      g.P.ammo = { kind: 'star', n: 3 }; const hp0 = b.hp; let hits = 0; const orig = b.hit.bind(b); b.hit = (k) => { hits++; return orig(k); };
      drive(0, -1, 1, { spin: true }); const proj = g.level.entities.filter(e => e.type === 'projectile' && e.alive).length; drive(0, 0, 90); const hpAfterStar = b.hp; const ammoAfter = g.P.ammo.n;
      // spin while not dizzy: nothing; force dizzy and spin: one heart (no stars left, so the button spins)
      g.P.ammo.n = 0; h.teleport(b.pos.x, b.pos.y, b.pos.z + 2.4, Math.PI); drive(0, 0, 2); drive(0, 0, 1, { spin: true }); drive(0, 0, 30); const hpSpinAwake = b.hp;
      b.dizzy = 3; b.phase = 'dizzy'; h.teleport(b.pos.x, b.pos.y, b.pos.z + 2.4, Math.PI); drive(0, 0, 2); drive(0, 0, 1, { spin: true }); drive(0, 0, 30); const hpSpinDizzy = b.hp; g.updateHud(); const hearts2 = (document.getElementById('hud-boss').innerHTML.match(/<svg/g) || []).length;
      return { awake0, awake1, locked0, hearts, maxHp: b.maxHp, hp0, hits, proj, hpAfterStar, ammoAfter, hpSpinAwake, hpSpinDizzy, hearts2, hud: hud.slice(0, 60) }; })()`);
    t.ok(!r.awake0 && r.awake1, 'sleeps until Leo walks into the arena'); t.ok(r.locked0, 'goal locked at the start'); t.ok(r.hearts >= 1, 'HUD shows hearts: ' + r.hearts); t.eq(r.hp0, r.maxHp, 'full health');
    t.eq(r.proj, 1, 'spin near the awake boss throws a projectile'); t.eq(r.ammoAfter, 2, 'one star used'); t.ok(r.hits >= 1, 'the projectile reached the boss'); t.eq(r.hpAfterStar, r.maxHp, 'stars do not hurt Grumbleboom');
    t.eq(r.hpSpinAwake, r.maxHp, 'spinning an alert Grumbleboom does nothing'); t.eq(r.hpSpinDizzy, r.maxHp - 1, 'spinning a dizzy Grumbleboom takes a heart');
  });

  await c.case('boss defeat unlocks the goal and clears the hearts', async () => {
    const r = await ev(`(function () { const g = window.__game.game; const b = g.level.bossEnt; const drive = ${DRIVE}; const h = window.__game; const goal = g.level.entities.find(e => e.type === 'goal');
      while (b.hp > 0) { b.dizzy = 3; b.phase = 'dizzy'; h.teleport(b.pos.x, b.pos.y, b.pos.z + 2.4, Math.PI); drive(0, 0, 2); drive(0, 0, 1, { spin: true }); drive(0, 0, 40); }
      drive(0, 0, 90); g.updateHud(); const hearts = (document.getElementById('hud-boss').innerHTML.match(/<svg/g) || []).length; return { beaten: b.beaten, awake: b.awake, hp: b.hp, unlocked: !goal.locked, hearts, bossAwake: g.level.bossAwake() }; })()`);
    t.ok(r.beaten, 'boss beaten'); t.eq(r.hp, 0, 'no hearts left'); t.ok(r.unlocked, 'goal unlocked'); t.eq(r.hearts, 0, 'hearts gone'); t.ok(!r.bossAwake, 'bossAwake() false after the win');
  });

  await c.case('no page errors', async () => { t.eq(page.__errors.length, 0, page.__errors.join('\n')); });
}, { budget: 90000 });
