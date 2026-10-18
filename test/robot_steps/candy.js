// Robot steps for World 4 · Candy Kingdom (loaded after test/robot.js by the harness).
//   jelly     {id, x, y, z}  super bounce off a jelly block: a jump on the spot with the button held, keep
//                            holding through the landing (no new press), walk into the block's side while
//                            still holding — the launch reads the held button (×1.25) — then steer to (x, y, z).
//   creamwait {id, x, y, z}  stop short of a cream jet, wait until it is off with time to spare, run past to (x, z).
(() => {
  const steps = (window.__robotSteps = window.__robotSteps || {});
  const G = () => window.__game.game;

  steps.jelly = function (s, i) {
    const game = G(), P = game.P; const b = game.level.byId(s.id); if (!b) this.fail(i, 'no jelly block ' + s.id);
    for (let attempt = 0; attempt < 4; attempt++) {
      // 1. stand 1.5 m outside the block on the side facing us
      const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z; const l = Math.hypot(dx, dz) || 1;
      this.walk(i, b.pos.x + (dx / l) * (b.r + 1.5), b.pos.z + (dz / l) * (b.r + 1.5), { tol: 0.4, timeout: 10, allowStuck: true, noSpin: true });
      // 2. jump on the spot with the button held and keep holding until Leo is back on the ground
      let n = 0; while (n++ < 60 * 5) { this.setInput(0, 0, { jump: true }); this.step(1); if (P.grounded && n > 3) break; }
      if (!P.grounded) { this.neutral(); this.step(5); continue; }
      // 3. walk into the block with jump still held: the side touch launches with the super bounce
      n = 0; let launched = false;
      while (n++ < 60 * 4) { if (!P.grounded && P.vel.y > 6) { launched = true; break; } this.walkInput(b.pos.x, b.pos.z, { jump: true }, true); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell walking to jelly ' + s.id + ' at ' + this.where()); }
      if (!launched) { this.neutral(); this.step(5); continue; }
      // 4. steer to the target in the air, settle, check the landing
      n = 0; while (n++ < 60 * 6) { const d = this.dist(s.x, s.z); const st = this.stickTo(s.x, s.z, d > 0.35 ? 1 : 0); this.setInput(st.x, st.y, {}); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell after jelly ' + s.id + ' at ' + this.where()); if (P.grounded && P.vel.y <= 0 && n > 3) break; }
      if (P.grounded && Math.abs(P.pos.y - s.y) < 0.8 && this.dist(s.x, s.z) < 1.8) { this.walk(i, s.x, s.z, { tol: 0.5, timeout: 4, allowStuck: true }); return true; }
      this.neutral(); this.step(10);
    }
    this.fail(i, `jelly ${s.id} did not deliver Leo to (${s.x}, ${s.y}, ${s.z}); now at ${this.where()}`);
  };

  steps.creamwait = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no jet ' + s.id);
    // the corridor axis runs from where Leo stands to the target; wait 2.6 m short of the jet along it
    const ax = s.x - P.pos.x, az = s.z - P.pos.z; const al = Math.hypot(ax, az) || 1; const ux = ax / al, uz = az / al;
    const tj = (e.pos.x - P.pos.x) * ux + (e.pos.z - P.pos.z) * uz;
    const wait = [P.pos.x + ux * (tj - 2.6), P.pos.z + uz * (tj - 2.6)];
    if (tj > 2.8) this.walk(i, wait[0], wait[1], { tol: 0.5, timeout: 10, allowStuck: true });
    const cyc = e.on + e.offT; let n = 0;
    while (n++ < 60 * 8) { const tt = (e.t + e.phase) % cyc; if (!e.active && cyc - tt > 1.1) break; this.neutral(); this.step(1); }
    let k = 0;
    while (k++ < 60 * 6) { if (this.dist(s.x, s.z) < 0.6) { this.neutral(); return true; } this.walkInput(s.x, s.z, {}, false); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell at jet ' + s.id); }
    this.fail(i, 'cream jet crossing timeout at ' + this.where());
  };
})();
