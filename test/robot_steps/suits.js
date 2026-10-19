// Robot steps for the power-up suits (06i_suits.js), loaded after test/robot.js by the harness.
//   suit    {id, kind, x, y, z}  walk onto the pedestal until P.suit === kind
//   suitoff {x, y, z}            walk onto the suit-off pad until the suit is gone
//   dash    {x, y, z, id?}       Dash Booster: walk to the ledge edge facing the target, jump, press spin in the air,
//                                steer to the target and land (id = a crack wall: dash into it from the ground instead)
//   fist    {id, x, y, z}        Spring Fists: stand at (x, z), face the target `id`, press spin, wait until it is hit
//                                (and, for a bridge target, until the bridge is ready)
//   grapple {id, x, y, z}        Spring Fists: face the ring `id`, press spin, ride the pull, land near (x, z)
//   balloon / mousehole / soak / press / squirt / seedhop  — Octo-Balloon, Mouse and Sponge (documented below)
(() => {
  const steps = (window.__robotSteps = window.__robotSteps || {});
  const G = () => window.__game.game;
  const faceTo = (P, x, z) => { P.facing = Math.atan2(x - P.pos.x, z - P.pos.z); P.prevFacing = P.facing; };

  steps.suit = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no pedestal ' + s.id);
    const kind = s.kind || e.kind; if (P.suit === kind) return true;
    this.walk(i, e.pos.x, e.pos.z, { tol: 0.7, timeout: 10, allowStuck: true, stuckTol: 1.6, noSpin: true });
    let n = 0; while (P.suit !== kind && n++ < 90) { this.walkInput(e.pos.x, e.pos.z, {}, true); this.step(1); }
    if (P.suit !== kind) this.fail(i, `suit ${kind} not picked up at ${this.where()} (pedestal taken=${e.taken})`);
    this.neutral(); this.step(5); return true;
  };

  steps.suitoff = function (s, i) {
    const game = G(), P = game.P;
    this.walk(i, s.x, s.z, { tol: 0.5, timeout: 10, allowStuck: true, stuckTol: 1.2, noSpin: true });
    let n = 0; while (P.suit && n++ < 90) { this.walkInput(s.x, s.z, {}, true); this.step(1); }
    if (P.suit) this.fail(i, 'suit still on at ' + this.where());
    this.neutral(); this.step(5); return true;
  };

  steps.dash = function (s, i) {
    const game = G(), P = game.P; const ctl = P.suitCtl; if (P.suit !== 'dash' || !ctl) this.fail(i, 'dash step without the Dash Booster at ' + this.where());
    const wall = s.id ? game.level.byId(s.id) : null; const tol = s.tol || 0.8;
    for (let attempt = 0; attempt < 4; attempt++) {
      // 1. walk toward the target until the ledge ends (or, for a wall, until it is ~3.5 m away)
      let n = 0, ready = false;
      while (n++ < 60 * 10) {
        const d = this.dist(s.x, s.z);
        if (d < tol && P.grounded && Math.abs(P.pos.y - s.y) < 0.6) { this.neutral(); return true; }
        if (P.grounded && wall && wall.alive && d < 5.2) { ready = true; break; }
        if (P.grounded && !wall) { const ux = (s.x - P.pos.x) / (d || 1), uz = (s.z - P.pos.z) / (d || 1); const ahead = game.level.colliders.groundAt(P.pos.x + ux * 0.7, P.pos.z + uz * 0.7, P.pos.y + 0.5, P.pos.y - 1.0, 0.05); if (!ahead) { ready = true; break; } }
        this.walkInput(s.x, s.z, {}, true); this.step(1);
        if (this.falls() > this.f0) this.fail(i, 'fell walking to the dash edge at ' + this.where());
      }
      if (!ready) { this.neutral(); this.step(5); continue; }
      faceTo(P, s.x, s.z);
      // 2. a wall: dash straight into it from the ground; a gap: jump first, then dash at the top of the jump
      if (!wall) { let k = 0; while (k++ < 7) { const st = this.stickTo(s.x, s.z, 1); this.setInput(st.x, st.y, { jump: true }); this.step(1); } }
      const st = this.stickTo(s.x, s.z, 1); this.setInput(st.x, st.y, { spin: true }); this.step(1);
      if (!ctl.dashing) { this.neutral(); this.step(10); continue; }
      // 3. steer to the target while dashing and falling (hover when still short), then settle
      n = 0; while (n++ < 60 * 6) {
        const d = this.dist(s.x, s.z); const st2 = this.stickTo(s.x, s.z, d > 0.4 ? 1 : 0);
        this.setInput(st2.x, st2.y, !ctl.dashing && P.vel.y < 0 && d > 0.9 && P.pos.y < s.y + 0.3 ? { jump: true } : {}); this.step(1);
        if (this.falls() > this.f0) this.fail(i, `fell during dash to (${s.x}, ${s.y}, ${s.z}) from ${this.where()}`);
        if (P.grounded && !ctl.dashing && n > 3) break;
      }
      if (P.grounded && Math.abs(P.pos.y - s.y) < 0.7 && this.dist(s.x, s.z) < 4.5) { this.walk(i, s.x, s.z, { tol: Math.min(tol, 0.6), timeout: 5, allowStuck: true, stuckTol: tol }); return true; }
      this.neutral(); this.step(10);
    }
    this.fail(i, `dash could not reach (${s.x}, ${s.y}, ${s.z}); now at ${this.where()}`);
  };

  steps.fist = function (s, i) {
    const game = G(), P = game.P; const ctl = P.suitCtl; if (P.suit !== 'fists' || !ctl) this.fail(i, 'fist step without the Spring Fists at ' + this.where());
    const t = game.level.byId(s.id); if (!t) this.fail(i, 'no target ' + s.id);
    if (!t.hit) {
      this.walk(i, s.x, s.z, { tol: 0.5, timeout: 10, allowStuck: true, stuckTol: 1.0, noSpin: true });
      for (let attempt = 0; attempt < 4 && !t.hit; attempt++) {
        this.neutral(); this.step(3); faceTo(P, t.aimPoint.x, t.aimPoint.z);
        this.setInput(0, 0, { spin: true }); this.step(1); this.neutral();
        let n = 0; while (!t.hit && n++ < 90) this.step(1);
        this.step(10);
      }
      if (!t.hit) this.fail(i, `target ${s.id} not hit from ${this.where()} (fists ${JSON.stringify(ctl.robotHint())})`);
    }
    const b = t.action === 'bridge' && t.d.target ? game.level.byId(t.d.target) : null;
    let n = 0; while (b && !b.ready && n++ < 240) { this.neutral(); this.step(1); } if (b && !b.ready) this.fail(i, 'bridge never became ready');
    this.neutral(); this.step(20); return true;
  };

  steps.grapple = function (s, i) {
    const game = G(), P = game.P; const ctl = P.suitCtl; if (P.suit !== 'fists' || !ctl) this.fail(i, 'grapple step without the Spring Fists at ' + this.where());
    const ring = game.level.byId(s.id); if (!ring) this.fail(i, 'no grapple ring ' + s.id);
    for (let attempt = 0; attempt < 4; attempt++) {
      this.neutral(); this.step(3); faceTo(P, ring.pos.x, ring.pos.z);
      this.setInput(0, 0, { spin: true }); this.step(1); this.neutral();
      let n = 0, pulled = false;
      while (n++ < 60 * 8) {
        if (P.controller === ctl) pulled = true;
        if (pulled && !P.controller) { const d = this.dist(s.x, s.z); const st = this.stickTo(s.x, s.z, d > 0.5 ? 0.6 : 0); this.setInput(st.x, st.y, {}); } else this.neutral();
        this.step(1);
        if (this.falls() > this.f0) this.fail(i, `fell during grapple ${s.id} at ${this.where()}`);
        if (pulled && !P.controller && P.grounded && n > 5) break;
        if (!pulled && ctl.state === 'idle' && n > 40) break; // the fist came back without latching
      }
      if (pulled && P.grounded && Math.abs(P.pos.y - s.y) < 0.8 && this.dist(s.x, s.z) < 4) { this.walk(i, s.x, s.z, { tol: 0.6, timeout: 5, allowStuck: true, stuckTol: 1.2 }); return true; }
      this.step(10);
    }
    this.fail(i, `grapple ${s.id} did not carry Leo to (${s.x}, ${s.y}, ${s.z}); now at ${this.where()} (fists ${JSON.stringify(ctl.robotHint())})`);
  };

  // ── Octo-Balloon ──
  //   balloon {id, x, y, z} jump, hold jump to inflate and rise inside the shaft `id` (steered to its middle), then
  //                        feather the balloon (hold below the target height, let go above it) while drifting onto
  //                        the ledge at (x, y, z); retries from the bottom if Leo sinks back down
  steps.balloon = function (s, i) {
    const game = G(), P = game.P; const ctl = P.suitCtl; if (P.suit !== 'balloon' || !ctl) this.fail(i, 'balloon step without the Octo-Balloon at ' + this.where());
    const shaft = s.id ? game.level.byId(s.id) : null; const cx = shaft ? shaft.pos.x : s.x, cz = shaft ? shaft.pos.z : s.z;
    for (let attempt = 0; attempt < 4; attempt++) {
      this.walk(i, cx, cz, { tol: 0.6, timeout: 8, allowStuck: true, stuckTol: 1.5, noSpin: true });
      const hover0 = P.hoverLeft; let n = 0, airborne = false;
      while (n++ < 60 * 40) {
        const d = this.dist(s.x, s.z), dy = s.y - P.pos.y;
        if (P.grounded && airborne && Math.abs(dy) < 0.8 && d < 2.0) { this.walk(i, s.x, s.z, { tol: 0.6, timeout: 5, allowStuck: true }); return true; }
        if (P.grounded && airborne && dy > 1.5 && n > 30) break; // sank back to the floor: try again
        if (!P.grounded) airborne = true;
        // phase 1: ride the shaft up (centre on it) until just below the ledge height; phase 2: drift onto the ledge, feathering the height
        const climbing = dy > 1.2 && d > 2.6;
        const tx = climbing ? cx : s.x, tz = climbing ? cz : s.z; const td = this.dist(tx, tz);
        const st = this.stickTo(tx, tz, td > 0.3 ? Math.min(1, 0.35 + td * 0.6) : 0);
        const hold = P.grounded ? true : climbing ? true : dy > -0.4;
        this.setInput(st.x, st.y, { jump: hold }); this.step(1);
        if (this.falls() > this.f0) this.fail(i, `fell while floating to (${s.x}, ${s.y}, ${s.z}) at ${this.where()} (${JSON.stringify(ctl.robotHint())})`);
      }
      if (P.hoverLeft < hover0 - 0.01 && !P.grounded) this.fail(i, 'the balloon used the hover budget');
      this.neutral(); this.step(10);
    }
    this.fail(i, `balloon did not reach (${s.x}, ${s.y}, ${s.z}); now at ${this.where()} (${JSON.stringify(ctl.robotHint())})`);
  };

  // ── Mouse ──
  //   mousehole {id, x, y, z}  walk through the doorway `id` to (x, z) on the far side; fails if blocked for > 3 s
  steps.mousehole = function (s, i) {
    const game = G(), P = game.P; const e = game.level.byId(s.id); if (!e) this.fail(i, 'no mousehole ' + s.id);
    // line up with the doorway on this side first, then straight through
    const nx = Math.sin(e.yaw), nz = Math.cos(e.yaw); const side = Math.sign((P.pos.x - e.pos.x) * nx + (P.pos.z - e.pos.z) * nz) || 1;
    this.walk(i, e.pos.x + nx * side * 1.3, e.pos.z + nz * side * 1.3, { tol: 0.3, timeout: 8, allowStuck: true, stuckTol: 0.8, noSpin: true });
    let n = 0, still = 0; const last = P.pos.clone();
    while (n++ < 60 * 12) {
      if (this.dist(s.x, s.z) < 0.5) { this.neutral(); return true; }
      this.walkInput(s.x, s.z, {}, true); this.step(1);
      if (P.pos.distanceTo(last) < 0.01) { if (++still > 180) this.fail(i, `blocked at mousehole ${s.id} for 3 s (scale ${P.scale.toFixed(2)}, fits=${e.fits(P)}) at ${this.where()}`); } else { still = 0; last.copy(P.pos); }
      if (this.falls() > this.f0) this.fail(i, 'fell at mousehole ' + s.id);
    }
    this.fail(i, `mousehole ${s.id} timeout at ${this.where()}`);
  };

  // ── Sponge ──
  //   soak   {id}            walk into the puddle `id` and stand until ctl.soaked
  //   press  {id}            stand on the weight pad `id` until it is pressed and its target is ready
  //   squirt {id, x, y, z}   stand at (x, z), face the seed pad `id`, press spin, wait until it has grown (collider on)
  //   seedhop {id, x, y, z}  jump onto the grown seed pad `id` (plain jump, waits for the growth first)
  const sponge = (R, i) => { const P = G().P; const ctl = P.suitCtl; if (P.suit !== 'sponge' || !ctl) R.fail(i, 'sponge step without the Sponge suit at ' + R.where()); return ctl; };
  steps.soak = function (s, i) {
    const game = G(); const ctl = sponge(this, i); const e = game.level.byId(s.id); if (!e) this.fail(i, 'no puddle ' + s.id);
    if (ctl.soaked) return true;
    for (let attempt = 0; attempt < 3 && !ctl.soaked; attempt++) {
      this.walk(i, e.pos.x, e.pos.z, { tol: 0.4, timeout: 8, allowStuck: true, stuckTol: 1.0, noSpin: true });
      let n = 0; while (!ctl.soaked && n++ < 150) { this.walkInput(e.pos.x, e.pos.z, {}, true); this.step(1); }
    }
    if (!ctl.soaked) this.fail(i, `not soaked in ${s.id}: ${JSON.stringify(ctl.robotHint())} at ${this.where()}`);
    this.neutral(); this.step(10); return true;
  };
  steps.press = function (s, i) {
    const game = G(); const ctl = sponge(this, i); const e = game.level.byId(s.id); if (!e) this.fail(i, 'no weight pad ' + s.id);
    if (!ctl.soaked) this.fail(i, 'press step while dry (' + JSON.stringify(ctl.robotHint()) + ')');
    this.walk(i, e.pos.x, e.pos.z, { tol: 0.4, timeout: 8, allowStuck: true, stuckTol: 1.0, noSpin: true });
    let n = 0; while (!e.pressed && n++ < 120) { this.walkInput(e.pos.x, e.pos.z, {}, true); this.step(1); }
    if (!e.pressed) this.fail(i, `weight pad ${s.id} not pressed (weight ${e.weightOn}, need ${e.need}) at ${this.where()}`);
    n = 0; while (!e.ready && n++ < 240) { this.neutral(); this.step(1); } if (!e.ready) this.fail(i, `weight pad ${s.id} target never became ready`);
    this.neutral(); this.step(10); return true;
  };
  steps.squirt = function (s, i) {
    const game = G(), P = game.P; const ctl = sponge(this, i); const e = game.level.byId(s.id); if (!e) this.fail(i, 'no seed pad ' + s.id);
    if (e.grown) return true;
    if (!ctl.soaked) this.fail(i, 'squirt step while dry (' + JSON.stringify(ctl.robotHint()) + ')');
    this.walk(i, s.x, s.z, { tol: 0.4, timeout: 8, allowStuck: true, stuckTol: 1.0, noSpin: true });
    if (this.dist(e.pos.x, e.pos.z) > 4.2) this.fail(i, `squirt spot is ${this.dist(e.pos.x, e.pos.z).toFixed(1)} m from ${s.id} (must be ≤ 4)`);
    for (let attempt = 0; attempt < 3 && !e.grown; attempt++) {
      this.neutral(); this.step(3); faceTo(P, e.pos.x, e.pos.z);
      this.setInput(0, 0, { spin: true }); this.step(1); this.neutral();
      let n = 0; while (!e.grown && n++ < 90) this.step(1);
    }
    if (!e.grown) this.fail(i, `seed pad ${s.id} was not watered: ${JSON.stringify(ctl.robotHint())} at ${this.where()}`);
    let n = 0; while (!e.ready && n++ < 120) this.step(1); if (!e.ready) this.fail(i, `seed pad ${s.id} never became walkable`);
    this.step(20); return true;
  };
  steps.seedhop = function (s, i) {
    const game = G(); const e = s.id ? game.level.byId(s.id) : null; let n = 0; while (e && !e.ready && n++ < 120) { this.neutral(); this.step(1); }
    if (e && !e.ready) this.fail(i, `seed pad ${s.id} is not grown`);
    return this.jump(i, s.x, s.y, s.z, { tol: s.tol || 0.9 });
  };
})();
