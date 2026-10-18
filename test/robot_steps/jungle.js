// Robot steps for World 5 · Jungle Treetops (loaded after test/robot.js by the harness).
//   jetwait {id, x, y, z}  stop short of a frog fountain (any timed jet), wait until it is off with time to
//                          spare, then run past it to (x, z). Vines, the zipline, the stone button, the rope
//                          bridge, mushrooms, leaves and the buried friend use the robot's built-in steps.
(() => {
  const steps = (window.__robotSteps = window.__robotSteps || {});
  const G = () => window.__game.game;

  steps.jetwait = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no jet ' + s.id);
    // the corridor axis runs from where Leo stands to the target; wait 2.6 m short of the jet along it
    const ax = s.x - P.pos.x, az = s.z - P.pos.z; const al = Math.hypot(ax, az) || 1; const ux = ax / al, uz = az / al;
    const tj = (e.pos.x - P.pos.x) * ux + (e.pos.z - P.pos.z) * uz;
    if (tj > 2.8) this.walk(i, P.pos.x + ux * (tj - 2.6), P.pos.z + uz * (tj - 2.6), { tol: 0.5, timeout: 10, allowStuck: true });
    const cyc = e.on + e.offT; let n = 0;
    while (n++ < 60 * 8) { const tt = (e.t + e.phase) % cyc; if (!e.active && cyc - tt > 1.1) break; this.neutral(); this.step(1); }
    let k = 0;
    while (k++ < 60 * 6) { if (this.dist(s.x, s.z) < 0.6) { this.neutral(); return true; } this.walkInput(s.x, s.z, {}, false); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell at jet ' + s.id); }
    this.fail(i, 'fountain crossing timeout at ' + this.where());
  };
})();
