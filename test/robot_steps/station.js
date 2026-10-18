// Robot steps for World 3 · Starlight Station (loaded after test/robot.js by the harness).
// floatjump: a jump inside a low-gravity zone. The robot's normal jump() times the take-off with
// Earth gravity; here the take-off distance uses the zone's gravity scale, jump is held through
// the whole (slow) ascent, and the stick works as a damped approach so Leo settles over the target
// instead of overshooting it at full speed. Hovers when still short above the landing height.
window.__robotSteps = window.__robotSteps || {};
window.__robotSteps.floatjump = function (s, i) {
  const P = this.P(); const CFG = window.__game.config.player; const lvl = window.__game.level();
  const zone = (lvl.gravityZones || []).find(z => z.scale < 1 && window.__game.game.P.inZone(z));
  const scale = s.g || (zone ? zone.scale : 1);
  const v = CFG.jumpVelocity, gu = CFG.gravityUp * scale, gd = CFG.gravityDown * scale;
  const apex = (v * v) / (2 * gu), tUp = v / gu; const tol = s.tol || 1.0;
  for (let tries = 0; tries < 4; tries++) {
    const dy = s.y - P.pos.y;
    const tFlight = dy >= apex - 0.1 ? tUp : tUp + Math.sqrt((2 * Math.max(0, apex - dy)) / gd);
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
