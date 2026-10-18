// Robot steps for World 2 · Bubble Reef (loaded after test/robot.js).
//   vent  {id, x, y, z}  ride a bubble vent up, then steer onto the ledge at (x, y, z)
//   clam  {id, x, y, z}  touch (or spin) a clam until it opens; wait for a hidden friend to pop out
(() => {
  const steps = (window.__robotSteps = window.__robotSteps || {});
  const G = () => window.__game.game;

  steps.vent = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no vent ' + s.id);
    for (let attempt = 0; attempt < 4; attempt++) {
      // 1. get into the bubble column (walk or sink toward its centre)
      let n = 0;
      while (!e.inside && n++ < 60 * 15) { const st = this.stickTo(e.pos.x, e.pos.z, 1); this.setInput(st.x, st.y, {}); this.step(1); if (this.falls() > this.f0) this.fail(i, 'fell approaching vent ' + s.id + ' at ' + this.where()); }
      if (!e.inside) continue;
      // 2. ride up, staying centred, holding jump (a stroke on entry, then a steady rise)
      n = 0;
      while (n++ < 60 * 12) {
        if (P.pos.y >= s.y + 0.4) break;
        if (!e.inside && P.vel.y < 0.5 && P.pos.y < s.y - 0.5) break; // slipped out of the column: try again
        const d = this.dist(e.pos.x, e.pos.z); const st = this.stickTo(e.pos.x, e.pos.z, Math.min(1, d * 1.5)); this.setInput(st.x, st.y, { jump: true }); this.step(1);
      }
      if (P.pos.y < s.y + 0.4) continue;
      // 3. steer to the ledge: stay a little above its top until over it, then let go and settle
      n = 0;
      while (n++ < 60 * 12) {
        const d = this.dist(s.x, s.z), dy = s.y - P.pos.y;
        if (P.grounded && Math.abs(dy) < 0.8 && d < 1.3) { this.walk(i, s.x, s.z, { tol: 0.5, timeout: 4, allowStuck: true }); return true; }
        if (P.grounded && dy > 1.2) break; // landed low: back to the vent
        const over = d < 1.2; const st = this.stickTo(s.x, s.z, d > 0.3 ? 1 : 0); this.setInput(st.x, st.y, { jump: over ? dy > 0.3 : dy > -1.2 }); this.step(1);
        if (this.falls() > this.f0) this.fail(i, 'fell leaving vent ' + s.id + ' at ' + this.where());
      }
    }
    this.fail(i, `vent ${s.id} did not deliver Leo to (${s.x}, ${s.y}, ${s.z}); now at ${this.where()}`);
  };

  steps.clam = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no clam ' + s.id);
    let n = 0;
    while (!e.opened && n++ < 60 * 12) {
      const d = this.dist(e.pos.x, e.pos.z);
      const st = this.stickTo(e.pos.x, e.pos.z, Math.min(1, Math.max(0.35, d / 1.2))); this.setInput(st.x, st.y, {}); this.step(1);
      if (d < 1.0 && !e.opened && P.grounded && n % 30 === 0) { this.setInput(0, 0, { spin: true }); this.step(1); } // a nudge if touching was not enough
      if (this.falls() > this.f0) this.fail(i, 'fell walking to clam ' + s.id + ' at ' + this.where());
    }
    if (!e.opened) this.fail(i, `clam ${s.id} did not open; at ${this.where()}`);
    this.neutral(); this.step(45); // let the shell open and the friend / coins pop out
    if (e.d.friend) { const f = game.level.byId(e.d.friend); let k = 0; while (f && f.hidden && k++ < 120) { this.neutral(); this.step(1); } if (f && f.hidden) this.fail(i, `friend ${e.d.friend} stayed hidden in clam ${s.id}`); }
    return true;
  };
})();
