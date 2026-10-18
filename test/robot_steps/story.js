// Robot steps for the story worlds 14–17 (loaded after test/robot.js by the harness).
//   ladder    {id, dir:'up'|'down', x,y,z}  grab the ladder (walk into it / push out over the ledge above it),
//                                          climb against the camera heading frozen at the grab, then walk to (x,z)
//   escalator {id, x,y,z}                  step onto the moving stairs, ride, walk to (x,z)
//   cards     {ids, x,y,z}                 cross a row of flip cards quickly, before they turn over
//   potion    {id}                         touch a potion (small bottle → tiny, cake → big) and wait for the size change
//   ammo      {id}                         pick a star bloom / fire flower
//   cart      {id, x,y,z}                  a cart ride = the built-in ride step
//   boss      {id}                         the generic fight loop driven by boss.robotHint()
(() => {
  const steps = (window.__robotSteps = window.__robotSteps || {});
  const G = () => window.__game.game;
  // stick that produces the world direction (dx,dz) under a camera yaw
  const stickFor = (dx, dz, yaw) => { const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); return { x: dx * rx + dz * rz, y: dx * fx + dz * fz }; };

  steps.ladder = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no ladder ' + s.id);
    const up = s.dir !== 'down'; const into = e.into, front = e.front;
    for (let attempt = 0; attempt < 4; attempt++) {
      // 1. get a grip: at the foot push into the rungs; on the ledge above push out over the edge
      const ax = up ? e.pos.x + front[0] * 1.0 : e.pos.x + into[0] * 0.9, az = up ? e.pos.z + front[1] * 1.0 : e.pos.z + into[1] * 0.9;
      this.walk(i, ax, az, { tol: 0.35, timeout: 12, allowStuck: true, stuckTol: 1.2, noSpin: true });
      let n = 0; const dir = up ? into : front;
      while (P.controller !== e && n++ < 90) { const st = stickFor(dir[0], dir[1], game.cam.yaw); this.setInput(st.x * 0.8, st.y * 0.8, {}); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell approaching ladder ' + s.id + ' at ' + this.where()); }
      if (P.controller !== e) { this.neutral(); this.step(20); continue; }
      // 2. climb: the stick that points into the wall under the grab-time camera climbs up; the opposite climbs down.
      //    When that camera looks along the wall the ladder reads the stick's own up/down instead (same rule as ELadder).
      n = 0; const cl = up ? into : [-into[0], -into[1]]; const camIn = -Math.sin(e.grabYaw) * into[0] - Math.cos(e.grabYaw) * into[1];
      while (P.controller === e && n++ < 60 * 20) { const st = Math.abs(camIn) >= 0.35 ? stickFor(cl[0], cl[1], e.grabYaw) : { x: 0, y: up ? 1 : -1 }; this.setInput(st.x, st.y, {}); this.step(1); }
      if (P.controller === e) this.fail(i, 'ladder climb timeout at ' + this.where());
      this.neutral(); this.step(6);
      if (Math.abs(P.pos.y - s.y) < 1.2) { this.walk(i, s.x, s.z, { tol: 0.5, timeout: 8, allowStuck: true }); return true; }
    }
    this.fail(i, `ladder ${s.id} did not deliver Leo to (${s.x}, ${s.y}, ${s.z}); now at ${this.where()}`);
  };

  steps.escalator = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no escalator ' + s.id);
    // the boarding end is the low end for 'up', the high end for 'down'
    const ux = Math.sin(e.yaw), uz = Math.cos(e.yaw); const k = e.up ? -1 : 1; const bx = e.pos.x + ux * k * (e.len / 2 - 0.6), bz = e.pos.z + uz * k * (e.len / 2 - 0.6);
    this.walk(i, bx, bz, { tol: 0.6, timeout: 12, allowStuck: true, stuckTol: 1.2 });
    let n = 0, rode = false; while (n++ < 60 * 25) { if (P.groundCol === e.col) rode = true; if (rode && P.groundCol !== e.col && P.grounded) break; this.setInput(0, 0, {}); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell on escalator ' + s.id); }
    if (!rode) this.fail(i, 'never stood on escalator ' + s.id + ' at ' + this.where());
    this.walk(i, s.x, s.z, { tol: 0.6, timeout: 8, allowStuck: true }); return true;
  };

  steps.cards = function (s, i) {
    const game = G(), P = game.P; const ids = s.ids || []; const cards = ids.map(id => game.level.byId(id)).filter(Boolean); if (!cards.length) this.fail(i, 'no cards ' + JSON.stringify(ids));
    for (let attempt = 0; attempt < 3; attempt++) {
      // wait until every card is flat, then run straight across toward the target without stopping
      let n = 0; while (n++ < 60 * 6 && cards.some(c => c.state !== 'flat')) { this.neutral(); this.step(1); }
      n = 0; while (n++ < 60 * 10) {
        const d = this.dist(s.x, s.z); if (d < 0.6 && P.grounded && Math.abs(P.pos.y - s.y) < 0.8) { this.neutral(); return true; }
        const onCard = cards.some(c => P.groundCol === c.col); const st = this.stickTo(s.x, s.z, 1);
        const gap = !P.grounded ? false : (() => { const ahead = game.level.colliders.groundAt(P.pos.x + st.x * 0 + (s.x - P.pos.x) / d * 1.0, P.pos.z + (s.z - P.pos.z) / d * 1.0, P.pos.y + 0.5, P.pos.y - 0.6); return !ahead; })();
        this.setInput(st.x, st.y, { jump: gap && P.grounded }); this.step(1);
        if (this.falls() > this.f0) this.fail(i, 'fell crossing cards at ' + this.where());
        if (!onCard && P.grounded && P.pos.y < s.y - 1.0) break; // dropped into the pool: climb out and retry
      }
      if (P.pos.y < s.y - 1.0) { const c0 = cards[0]; this.walk(i, c0.pos.x - Math.sin(c0.yaw) * 3, c0.pos.z - Math.cos(c0.yaw) * 3, { tol: 0.8, timeout: 10, allowStuck: true }); }
    }
    this.fail(i, `could not cross cards to (${s.x}, ${s.y}, ${s.z}); now at ${this.where()}`);
  };

  steps.potion = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no potion ' + s.id);
    const want = e.kind === 'small' ? window.__game.config.story.tiny : 1;
    let n = 0; while (n++ < 60 * 12 && Math.abs(P.scaleTarget - want) > 1e-3) { this.walkInput(e.pos.x, e.pos.z, {}, true); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell walking to potion ' + s.id); }
    if (Math.abs(P.scaleTarget - want) > 1e-3) this.fail(i, `potion ${s.id} did not work; at ${this.where()}`);
    n = 0; while (n++ < 60 * 4 && Math.abs(P.scale - want) > 0.02) { this.neutral(); this.step(1); }
    return true;
  };

  steps.ammo = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no ammo flower ' + s.id);
    const before = P.ammo.n; let n = 0; while (n++ < 60 * 12 && !(P.ammo.kind === e.kind && P.ammo.n > before)) { this.walkInput(e.pos.x, e.pos.z, {}, true); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell walking to ammo ' + s.id); }
    if (!(P.ammo.kind === e.kind && P.ammo.n > before)) this.fail(i, `no ammo from ${s.id}; at ${this.where()}`);
    this.neutral(); return true;
  };

  // float {x, y, z}: drift down through a floating zone (slow fall) steering to (x,z) until grounded near y
  steps.float = function (s, i) {
    const game = G(), P = game.P; let n = 0;
    while (n++ < 60 * 40) {
      const d = this.dist(s.x, s.z); if (P.grounded && Math.abs(P.pos.y - s.y) < 0.8 && d < 1.2) { this.neutral(); return true; }
      const st = this.stickTo(s.x, s.z, Math.min(1, d / 1.5)); this.setInput(st.x, st.y, {}); this.step(1);
      if (this.falls() > this.f0) this.fail(i, 'fell while floating at ' + this.where());
    }
    this.fail(i, `float did not reach (${s.x}, ${s.y}, ${s.z}); now at ${this.where()}`);
  };

  steps.cart = function (s, i) { return this.ride(i, s.id, s.x, s.y, s.z, { start: s.start, tol: s.tol, hoverOut: s.hoverOut }); };

  steps.boss = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no boss ' + s.id);
    const c = e.arenaCenter;
    let n = 0; while (!e.awake && !e.beaten && n++ < 60 * 25) { this.walkInput(c.x, c.z, {}, true); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell entering the arena at ' + this.where()); }
    if (!e.awake && !e.beaten) this.fail(i, 'boss ' + s.id + ' did not wake; at ' + this.where());
    n = 0; let spinCd = 0;
    while (!e.beaten && n++ < 60 * 170) {
      const h = (e.robotHint && e.robotHint()) || { action: 'wait' }; const held = {}; if (h.jump && P.grounded) held.jump = true; const t = h.target;
      switch (h.action) {
        case 'spin': { const d = this.dist(t.x, t.z); if (d > (h.reach || 2.4)) this.walkInput(t.x, t.z, held, false); else if (spinCd <= 0 && P.grounded && !P.spinning) { const st = this.stickTo(t.x, t.z, 0.3); this.setInput(st.x, st.y, { spin: true }); spinCd = 28; } else this.setInput(0, 0, held); break; }
        case 'throw': { if (spinCd <= 0 && P.grounded && P.ammo.n > 0) { const st = this.stickTo(t.x, t.z, 0.3); this.setInput(st.x, st.y, { spin: true }); spinCd = 22; } else this.setInput(0, 0, held); break; }
        case 'getammo': this.walkInput(t.x, t.z, held, false); break;
        case 'avoid': this.walkInput(t.x, t.z, held, false); break;
        default: if (t && this.dist(t.x, t.z) > 0.7) this.walkInput(t.x, t.z, held, true); else this.setInput(0, 0, held); break;
      }
      if (spinCd > 0) spinCd--;
      this.step(1);
      if (this.falls() > this.f0) this.fail(i, 'fell during the boss fight at ' + this.where());
    }
    if (!e.beaten) this.fail(i, `boss ${s.id} not beaten (hp ${e.hp}/${e.maxHp}, phase ${e.phase}); at ${this.where()}`);
    const goal = game.level.entities.find(x => x.type === 'goal'); n = 0; while (goal && goal.locked && n++ < 240) { this.neutral(); this.step(1); }
    this.neutral(); return true;
  };
})();
