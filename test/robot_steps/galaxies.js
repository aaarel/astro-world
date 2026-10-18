// Robot steps for Worlds 6–13 · the galaxies (loaded after test/robot.js by the harness).
//   piece    {id, x, y, z}   walk (and hop) to a puzzle piece until it is collected
//   portal   {id, x, y, z}   walk to the secret portal until it is found
//   serpent  {id, x, y, z, board, exit}   board the serpent's head like a mover
//   tentacle {id, x, y, z, board, exit}   ride a tentacle lift like a mover
//   camo     {x, z}          walk onto a camouflaged deck
//   floaty   {x, y, z}       a jump inside a low-gravity zone (galaxy copy of the station's float jump)
(() => {
  const steps = (window.__robotSteps = window.__robotSteps || {});
  const G = () => window.__game.game;

  steps.piece = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no piece ' + s.id);
    if (!e.alive) return true;
    let n = 0, hopT = 0;
    while (n++ < 60 * 14) {
      if (!e.alive) { this.neutral(); return true; }
      const d = this.dist(e.pos.x, e.pos.z); const dy = e.pos.y - P.pos.y;
      // close but the piece hangs above: hop for it
      const hop = d < 1.3 && dy > 1.1 && P.grounded && hopT <= 0; if (hop) hopT = 40; if (hopT > 0) hopT--;
      const st = this.stickTo(e.pos.x, e.pos.z, Math.min(1, Math.max(0.3, d / 1.2))); this.setInput(st.x, st.y, hop ? { jump: true } : {}); this.step(1);
      if (this.falls() > this.f0) this.fail(i, 'fell walking to piece ' + s.id + ' at ' + this.where());
    }
    this.fail(i, `piece ${s.id} not collected at (${e.pos.x.toFixed(1)}, ${e.pos.y.toFixed(1)}, ${e.pos.z.toFixed(1)}); now at ${this.where()}`);
  };

  steps.portal = function (s, i) {
    const game = G(); const e = game.level.byId(s.id); if (!e) this.fail(i, 'no portal ' + s.id);
    if (e.found) return true;
    let n = 0; while (n++ < 60 * 12) { if (e.found) { this.neutral(); return true; } this.walkInput(e.pos.x, e.pos.z, {}, true); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell walking to portal ' + s.id + ' at ' + this.where()); }
    this.fail(i, `portal ${s.id} not found; now at ${this.where()}`);
  };

  // wait until a mover-like platform is parked at its boarding point with time left in its pause
  // (the generic mover step also accepts a platform that is already leaving, which strands Leo)
  steps.gxsync = function (s, i) {
    const game = G(); const m = game.level.byId(s.id); if (!m) this.fail(i, 'no platform ' + s.id);
    const bp = s.board || [m.from.x, m.from.y, m.from.z]; let n = 0;
    while (n++ < 60 * 45) {
      const parked = Math.hypot(m.pos.x - bp[0], m.pos.z - bp[2]) < 0.08 && Math.abs(m.pos.y - bp[1]) < 0.08 && (m.wait === undefined || m.wait > 1.0);
      if (parked) { this.neutral(); return true; }
      this.neutral(); this.step(1);
    }
    this.fail(i, `platform ${s.id} never parked at its boarding point; at ${this.where()}`);
  };
  steps.serpent = function (s, i) { steps.gxsync.call(this, s, i); return this.mover(i, s.id, s.x, s.y, s.z, s.board, s.exit); };
  steps.tentacle = function (s, i) { steps.gxsync.call(this, s, i); return this.mover(i, s.id, s.x, s.y, s.z, s.board, s.exit); };
  steps.camo = function (s, i) { return this.walk(i, s.x, s.z, { tol: s.tol || 0.5, timeout: s.timeout }); };

  // low-gravity jump: take-off distance uses the zone's gravity scale, jump held through the slow ascent,
  // damped stick so Leo settles over the target; hovers when still short above the landing height
  steps.floaty = function (s, i) {
    const game = G(), P = game.P; const CFG = window.__game.config.player; const lvl = game.level;
    const zone = (lvl.gravityZones || []).find(z => z.scale < 1 && P.inZone(z)); const scale = s.g || (zone ? zone.scale : 1);
    const v = CFG.jumpVelocity, gu = CFG.gravityUp * scale, gd = CFG.gravityDown * scale; const apex = (v * v) / (2 * gu), tUp = v / gu; const tol = s.tol || 1.0;
    for (let tries = 0; tries < 4; tries++) {
      const dy = s.y - P.pos.y; const tFlight = dy >= apex - 0.1 ? tUp : tUp + Math.sqrt((2 * Math.max(0, apex - dy)) / gd);
      const reach = Math.min(this.dist(s.x, s.z), CFG.runSpeed * tFlight * (s.reach || 0.6));
      let jumped = false, air = 0;
      for (let n = 0; n < 60 * 14; n++) {
        const d = this.dist(s.x, s.z);
        if (!jumped) {
          if (P.grounded && d <= reach + 0.05) { this.walkInput(s.x, s.z, { jump: true }, false); this.step(1); jumped = true; }
          else { this.walkInput(s.x, s.z, {}, d < 1.5); this.step(1); if (P.grounded && d < 0.4 && Math.abs(P.pos.y - s.y) < 0.5) { this.neutral(); return true; } }
          if (this.falls() > this.f0) this.fail(i, 'fell before float jump at ' + this.where());
          continue;
        }
        air++;
        const st = this.stickTo(s.x, s.z, Math.min(1, d / 1.6));
        const hold = P.vel.y > 0 || air < 4 || (P.vel.y < 0 && d > 0.8 && P.pos.y > s.y - 0.3);
        this.setInput(st.x, st.y, hold ? { jump: true } : {}); this.step(1);
        if (this.falls() > this.f0) this.fail(i, `fell during float jump to (${s.x}, ${s.y}, ${s.z}) from ${this.where()}`);
        if (P.grounded && air > 3) {
          if (d < tol + 0.6 && Math.abs(P.pos.y - s.y) < 0.7) { this.walk(i, s.x, s.z, { tol: 0.45, timeout: 4, allowStuck: true }); return true; }
          break; // landed somewhere else: retry from there
        }
      }
      this.neutral(); this.step(5);
    }
    this.fail(i, `float jump could not land on (${s.x}, ${s.y}, ${s.z}); now at ${this.where()}`);
  };
})();
