// Route robot: plays a level's `route` like a child would, through input.override,
// stepping the frozen game deterministically. Injected into the page by the harness.
// window.__robot.run({stage, diff, budgetMs, trace}) -> report
(() => {
  const hook = window.__game; const game = hook.game;
  const CFG = hook.config; const PL = CFG.player;
  const R = {
    log: [], trace: [], tracing: false,
    setInput(mx, my, held = {}) { game.input.override = { move: { x: mx, y: my }, look: { x: 0, y: 0 }, held }; },
    neutral() { this.setInput(0, 0, {}); },
    step(n = 1) { for (let i = 0; i < n; i++) { game.step(); if (this.tracing) { const p = game.P; this.trace.push([+game.time.toFixed(2), +p.pos.x.toFixed(2), +p.pos.y.toFixed(2), +p.pos.z.toFixed(2), p.state, p.grounded ? 1 : 0, +p.vel.y.toFixed(1)]); if (this.trace.length > 400) this.trace.shift(); } } },
    P() { return game.P; },
    dist(x, z) { const p = game.P.pos; return Math.hypot(x - p.x, z - p.z); },
    // stick that walks toward a world point, relative to the live camera
    stickTo(x, z, mag = 1) {
      const p = game.P.pos; const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1; const ux = dx / d, uz = dz / d; const yaw = game.cam.yaw;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      return { x: (ux * rx + uz * rz) * mag, y: (ux * fx + uz * fz) * mag };
    },
    walkInput(x, z, held = {}, slow = true) { const d = this.dist(x, z); const mag = slow ? Math.min(1, Math.max(0.35, d / 1.2)) : 1; const s = this.stickTo(x, z, mag); this.setInput(s.x, s.y, held); },
    nearCritter(ahead = 2.4) { const p = game.P.pos; for (const e of game.level.entities) if (e.alive && e.spinTarget && !e.isBoss && Math.abs(e.pos.y - p.y) < 1.6 && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < ahead) return e; return null; },
    falls() { return game.stats.run ? game.stats.run.totals.falls : 0; },
    fail(step, reason) { const e = new Error(reason); e.step = step; throw e; },
    // ── primitives ──
    walk(step, x, z, o = {}) {
      const tol = o.tol || 0.5; const maxSteps = (o.timeout || 25) * 60; let still = 0, last = game.P.pos.clone(), spinCd = 0;
      for (let i = 0; i < maxSteps; i++) {
        if (this.dist(x, z) < tol && (!o.grounded || game.P.grounded)) { this.neutral(); return true; }
        const held = {}; const c = o.noSpin ? null : this.nearCritter(); if (c && spinCd <= 0 && game.P.grounded) { held.spin = true; spinCd = 40; } if (spinCd > 0) spinCd--;
        if (o.jumpOver && !game.P.grounded) held.jump = true;
        this.walkInput(x, z, held, o.slow !== false); this.step(1); if (c && held.spin) { this.walkInput(x, z, {}, true); this.step(1); }
        if (this.falls() > this.f0) this.fail(step, 'fell during walk');
        if (game.P.pos.distanceTo(last) < 0.02) { still++; if (still > 120) { if (o.allowStuck && this.dist(x, z) < (o.stuckTol || 2.2)) { this.neutral(); return true; } this.fail(step, `stuck while walking to (${x.toFixed(1)}, ${z.toFixed(1)}) at ${this.where()}`); } } else { still = 0; last.copy(game.P.pos); }
      }
      this.fail(step, `walk timeout to (${x.toFixed(1)}, ${z.toFixed(1)}) at ${this.where()}`);
    },
    where() { const p = game.P; return `(${p.pos.x.toFixed(1)}, ${p.pos.y.toFixed(1)}, ${p.pos.z.toFixed(1)}) ${p.state}${p.grounded ? ' grounded' : ''}`; },
    // horizontal distance a full jump covers before reaching height dy (negative dy = landing lower)
    jumpReach(dy) {
      const v = PL.jumpVelocity, gu = PL.gravityUp, gd = PL.gravityDown; const apex = (v * v) / (2 * gu); const tUp = v / gu;
      if (dy >= apex - 0.05) return PL.runSpeed * tUp * 0.9;
      if (dy > 0) { const tr = tUp - Math.sqrt(2 * (apex - dy) / gu) * 0 ; /* reach on the way down */ const tDown = Math.sqrt(2 * (apex - dy) / gd); return PL.runSpeed * (tUp + tDown); }
      const tDown = Math.sqrt(2 * (apex - dy) / gd); return PL.runSpeed * (tUp + tDown);
    },
    jump(step, x, y, z, o = {}) {
      const P = game.P; const tol = o.tol || 1.1; let tries = 0;
      while (tries < 4) {
        tries++;
        // approach: run toward the target and take off at the right distance
        const dy = y - P.pos.y; let reach = this.jumpReach(dy) * (o.hover ? 0.95 : 0.78) + 0.0; reach = Math.min(reach, this.dist(x, z));
        const minReach = Math.max(0.9, Math.min(reach, o.hover ? 3.0 : 1.6));
        let jumped = false; let n = 0; let airSteps = 0;
        while (n++ < 60 * 12) {
          const d = this.dist(x, z);
          if (!jumped) {
            if (P.grounded && (d <= reach + 0.05 || (o.edge && d <= reach + 0.6))) { this.walkInput(x, z, { jump: true }, false); this.step(1); jumped = true; }
            else if (!P.grounded && P.coyote > 0) { this.walkInput(x, z, { jump: true }, false); this.step(1); jumped = true; }
            else { this.walkInput(x, z, {}, d < minReach + 0.4); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell before jumping at ' + this.where()); if (d < 0.35 && P.grounded && Math.abs(P.pos.y - y) < 0.5) { this.neutral(); return true; } }
            continue;
          }
          airSteps++;
          const hold = P.vel.y > 0 || (o.hover && d > 0.45) || (airSteps < 4);
          const s = this.stickTo(x, z, d > 0.3 ? 1 : 0); this.setInput(s.x, s.y, hold ? { jump: true } : {}); this.step(1);
          if (this.falls() > this.f0) this.fail(step, `fell during jump to (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) from ${this.where()}`);
          if (P.grounded && airSteps > 3) {
            if (this.dist(x, z) < tol + 0.6 && Math.abs(P.pos.y - y) < 0.7) { this.walk(step, x, z, { tol: 0.45, timeout: 4, allowStuck: true }); return true; }
            break; // landed somewhere else: walk back and retry
          }
        }
        if (P.grounded && Math.abs(P.pos.y - y) < 0.7 && this.dist(x, z) < 3.5) { this.walk(step, x, z, { tol: 0.5, timeout: 5, allowStuck: true }); return true; }
      }
      this.fail(step, `could not land on (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}); now at ${this.where()}`);
    },
    drop(step, x, y, z) {
      const P = game.P; let n = 0;
      while (n++ < 60 * 10) {
        const d = this.dist(x, z);
        if (P.grounded && Math.abs(P.pos.y - y) < 0.6 && d < 1.0) { this.walk(step, x, z, { tol: 0.5, timeout: 4, allowStuck: true }); return true; }
        this.walkInput(x, z, {}, P.grounded); this.step(1);
        if (this.falls() > this.f0) this.fail(step, 'fell during drop at ' + this.where());
      }
      this.fail(step, 'drop timeout at ' + this.where());
    },
    bounce(step, id, x, y, z, o = {}) {
      const P = game.P; const b = game.level.byId(id); if (!b) this.fail(step, 'no bouncer ' + id);
      for (let t = 0; t < 4; t++) {
        let n = 0, launched = false, still = 0; const last = P.pos.clone();
        while (n++ < 60 * 14) {
          if (!launched) {
            if (!P.grounded && P.vel.y > 6) launched = true;
            else { this.walkInput(b.pos.x, b.pos.z, o.hold ? { jump: true } : {}, true); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell walking to bouncer ' + id); if (P.pos.distanceTo(last) < 0.02) { if (++still > 90) { // stuck against something: hop
                  this.walkInput(b.pos.x, b.pos.z, { jump: true }, false); this.step(1); still = 0; } } else { still = 0; last.copy(P.pos); } continue; }
          }
          const d = this.dist(x, z); const s = this.stickTo(x, z, d > 0.35 ? 1 : 0); this.setInput(s.x, s.y, o.hold && P.vel.y > 0 ? { jump: true } : (P.vel.y < 0 && d > 0.5 && (y - P.pos.y) < -0.5 ? { jump: true } : {})); this.step(1);
          if (this.falls() > this.f0) this.fail(step, 'fell after bounce at ' + this.where());
          if (P.grounded && P.vel.y <= 0) { if (Math.abs(P.pos.y - y) < 0.8 && d < 1.6) { this.walk(step, x, z, { tol: 0.5, timeout: 4, allowStuck: true }); return true; } break; }
        }
      }
      this.fail(step, 'bounce did not reach target; at ' + this.where());
    },
    mover(step, id, x, y, z, board, exit) {
      const P = game.P; const m = game.level.byId(id); if (!m) this.fail(step, 'no mover ' + id);
      const bp = board || [m.from.x, m.from.y, m.from.z], ep = exit || [m.to.x, m.to.y, m.to.z];
      // wait until the platform is parked at the boarding point with enough pause left to walk on (or merely near it when it never parks)
      let n = 0; while (n++ < 60 * 40) { const near = Math.hypot(m.pos.x - bp[0], m.pos.z - bp[2]) < 0.6 && Math.abs(m.pos.y - bp[1]) < 0.6; if (near && (m.pause <= 0.01 || m.wait > Math.min(0.6, m.pause * 0.5))) break; this.neutral(); this.step(1); }
      if (n >= 60 * 40) this.fail(step, 'mover never arrived at boarding point');
      n = 0; while (n++ < 60 * 8) { if (P.grounded && P.groundCol && P.groundCol.ent === m) break; this.walkInput(m.pos.x, m.pos.z, {}, true); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell boarding mover at ' + this.where()); }
      if (!(P.groundCol && P.groundCol.ent === m)) this.fail(step, 'could not board mover; at ' + this.where());
      n = 0; while (n++ < 60 * 40) { this.neutral(); this.step(1); if (Math.hypot(m.pos.x - ep[0], m.pos.z - ep[2]) < 0.6 && Math.abs(m.pos.y - ep[1]) < 0.6) break; if (this.falls() > this.f0) this.fail(step, 'fell while riding mover'); }
      this.walk(step, x, z, { tol: 0.5, timeout: 8 }); return true;
    },
    spin(step, x, z, o = {}) {
      const P = game.P; this.walk(step, x, z, { tol: o.reach || 1.1, timeout: 10, allowStuck: true, stuckTol: 2.1, noSpin: true });
      // face the target, then spin
      const s = this.stickTo(x, z, 0.4); this.setInput(s.x, s.y, {}); this.step(3); this.setInput(0, 0, { spin: true }); this.step(1); this.neutral(); this.step(30); return true;
    },
    friend(step, id, o = {}) {
      const f = game.level.byId(id); if (!f) this.fail(step, 'no friend ' + id);
      if (f.rescued) return true; if (f.hidden) this.fail(step, `friend ${id} is still hidden`); if (f.buried) this.fail(step, `friend ${id} is still buried`);
      let n = 0; while (n++ < 60 * 12) { if (f.rescued) { this.neutral(); return true; } this.walkInput(f.pos.x, f.pos.z, {}, true); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell walking to friend ' + id); }
      this.fail(step, `could not reach friend ${id} at (${f.pos.x.toFixed(1)}, ${f.pos.y.toFixed(1)}, ${f.pos.z.toFixed(1)}); now at ${this.where()}`);
    },
    checkpoint(step, id, x, z) { const c = game.level.byId(id); if (!c) this.fail(step, 'no checkpoint ' + id); this.walk(step, c.pos.x, c.pos.z, { tol: 1.4, timeout: 10, allowStuck: true }); if (!c.active) { this.walk(step, c.pos.x, c.pos.z, { tol: 0.6, timeout: 4, allowStuck: true }); } if (!c.active) this.fail(step, 'checkpoint not activated ' + id); return true; },
    goal(step, x, z) { const g = game.level.entities.find(e => e.type === 'goal'); if (!g) this.fail(step, 'no goal'); if (g.locked) this.fail(step, 'goal is locked'); let n = 0; while (n++ < 60 * 15) { if (game.state === 'finale' || game.state === 'victory') { this.neutral(); return true; } this.walkInput(g.pos.x, g.pos.z, {}, true); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell walking to goal'); } this.fail(step, 'goal not triggered; at ' + this.where()); },
    // ── shared mechanics (06a_mechanics.js) ──
    // ride something that takes control of Leo (slide, zipline, tube): walk to the start, wait for the ride, then to the target
    ride(step, id, x, y, z, o = {}) {
      const P = game.P; const e = game.level.byId(id); if (!e) this.fail(step, 'no ride ' + id);
      const sp = o.start || (e.start ? [e.start.x, e.start.y + (e.hang < 0 ? e.hang : 0), e.start.z] : [e.pos.x, e.pos.y, e.pos.z]);
      let n = 0, riding = false, rode = false;
      while (n++ < 60 * 30) {
        if (P.controller === e) { riding = true; rode = true; this.setInput(0, 0, {}); this.step(1); continue; }
        if (rode && !P.controller) break;
        const d = this.dist(sp[0], sp[2]);
        if (o.jumpIn && d < 1.6 && P.grounded) { this.walkInput(sp[0], sp[2], { jump: true }, false); this.step(1); }
        else if (d < 0.25 && P.grounded && !rode) { this.walkInput(sp[0], sp[2], { jump: o.hop }, false); this.step(1); }
        else { this.walkInput(sp[0], sp[2], {}, true); this.step(1); }
        if (this.falls() > this.f0) this.fail(step, 'fell approaching ride ' + id + ' at ' + this.where());
      }
      if (!rode) this.fail(step, `never rode ${id}; at ${this.where()}`);
      // in the air after release: steer to the target and land
      n = 0; while (!P.grounded && n++ < 60 * 6) { const s = this.stickTo(x, z, this.dist(x, z) > 0.4 ? 1 : 0); this.setInput(s.x, s.y, o.hoverOut && P.vel.y < 0 && this.dist(x, z) > 0.8 ? { jump: true } : {}); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell after ride ' + id + ' at ' + this.where()); }
      this.walk(step, x, z, { tol: o.tol || 0.6, timeout: 8, allowStuck: true }); return true;
    },
    tele(step, id, x, y, z) {
      const P = game.P; const e = game.level.byId(id); if (!e) this.fail(step, 'no teleporter ' + id); const before = P.pos.clone();
      let n = 0; while (n++ < 60 * 12) { if (P.pos.distanceTo(before) > 4 && P.pos.distanceTo(e.to) < 3) break; this.walkInput(e.pos.x, e.pos.z, {}, true); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell walking to teleporter'); }
      if (!(P.pos.distanceTo(e.to) < 3)) this.fail(step, 'teleporter did not fire; at ' + this.where());
      this.neutral(); this.step(10); if (x !== undefined) this.walk(step, x, z, { tol: 0.6, timeout: 8, allowStuck: true }); return true;
    },
    button(step, id, x, y, z) {
      const e = game.level.byId(id); if (!e) this.fail(step, 'no button ' + id);
      this.walk(step, e.pos.x, e.pos.z, { tol: 0.5, timeout: 10, allowStuck: true, stuckTol: 1.2 }); let n = 0; while (!e.pressed && n++ < 120) { this.walkInput(e.pos.x, e.pos.z, {}, true); this.step(1); }
      if (!e.pressed) this.fail(step, 'button not pressed; at ' + this.where());
      const b = e.d.target ? game.level.byId(e.d.target) : null; n = 0; while (b && !b.ready && n++ < 240) { this.neutral(); this.step(1); } if (b && !b.ready) this.fail(step, 'bridge never became ready');
      return true;
    },
    vine(step, id, x, y, z) {
      const P = game.P; const e = game.level.byId(id); if (!e) this.fail(step, 'no vine ' + id);
      // the vine's bottom swings; approach its anchor's ground projection and jump when the bottom comes close
      let n = 0, grabbed = false; const toward = [x - e.pos.x, z - e.pos.z]; const tl = Math.hypot(toward[0], toward[1]) || 1; toward[0] /= tl; toward[1] /= tl;
      while (n++ < 60 * 20) {
        if (P.controller === e) { grabbed = true;
          // let go when swinging toward the target near the far end of the swing
          const vdir = (P.vel.x * toward[0] + P.vel.z * toward[1]); const far = Math.abs(e.angle) > e.amp * 0.55 && Math.sign(e.angle * (Math.sin(e.dir) * toward[0] + Math.cos(e.dir) * toward[1])) > 0;
          if (vdir > 0 && far && (P.pos.x - x) * toward[0] + (P.pos.z - z) * toward[1] < -0.5) { const s = this.stickTo(x, z, 1); this.setInput(s.x, s.y, { jump: true }); this.step(1); break; }
          this.setInput(0, 0, {}); this.step(1); continue;
        }
        const b = e.bottom(); const d = this.dist(b.x, b.z);
        if (d < 1.4 && P.grounded && P.pos.y < b.y - 0.2) { this.walkInput(b.x, b.z, { jump: true }, false); this.step(1); }
        else { this.walkInput(b.x, b.z, {}, true); this.step(1); }
        if (this.falls() > this.f0) this.fail(step, 'fell approaching vine ' + id + ' at ' + this.where());
      }
      if (!grabbed) this.fail(step, 'never grabbed vine ' + id + '; at ' + this.where());
      n = 0; while (!P.grounded && n++ < 60 * 6) { const s = this.stickTo(x, z, this.dist(x, z) > 0.4 ? 1 : 0); this.setInput(s.x, s.y, P.vel.y < 0 && this.dist(x, z) > 1.0 ? { jump: true } : {}); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell after vine ' + id + ' at ' + this.where()); }
      this.walk(step, x, z, { tol: 0.6, timeout: 8, allowStuck: true }); return true;
    },
    updraft(step, id, x, y, z) {
      const P = game.P; const e = game.level.byId(id); if (!e) this.fail(step, 'no updraft ' + id);
      let n = 0; while (n++ < 60 * 30) {
        if (P.pos.y >= y - 0.3 && e.inside) { // high enough: leave toward the target
          let k = 0; while (!P.grounded && k++ < 60 * 6) { const s = this.stickTo(x, z, 1); this.setInput(s.x, s.y, { jump: P.vel.y < 0 && this.dist(x, z) > 0.6 }); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell leaving updraft at ' + this.where()); }
          if (P.grounded && Math.abs(P.pos.y - y) < 0.8) { this.walk(step, x, z, { tol: 0.6, timeout: 6, allowStuck: true }); return true; }
          n = 0; continue;
        }
        if (e.inside) { this.setInput(0, 0, {}); this.step(1); }
        else { const d = this.dist(e.pos.x, e.pos.z); this.walkInput(e.pos.x, e.pos.z, d < 1.2 && P.grounded ? { jump: true } : {}, true); this.step(1); }
        if (this.falls() > this.f0) this.fail(step, 'fell near updraft at ' + this.where());
      }
      this.fail(step, 'updraft timeout at ' + this.where());
    },
    laser(step, id, x, y, z) {
      const P = game.P; const e = game.level.byId(id); if (!e) this.fail(step, 'no laser ' + id);
      // walk up to the gate, wait for the beam to switch off, run through (the beam is low enough to jump over anyway)
      const dir = [x - e.pos.x, z - e.pos.z]; const dl = Math.hypot(dir[0], dir[1]) || 1; dir[0] /= dl; dir[1] /= dl;
      const wait = [e.pos.x - dir[0] * 1.6, e.pos.z - dir[1] * 1.6];
      this.walk(step, wait[0], wait[1], { tol: 0.5, timeout: 10, allowStuck: true });
      let n = 0; while (n++ < 60 * 8) { if (!e.active && !e.warning) break; this.neutral(); this.step(1); }
      let k = 0; while (k++ < 60 * 6) { const d = this.dist(x, z); if (d < 0.6) { this.neutral(); return true; } const past = (P.pos.x - e.pos.x) * dir[0] + (P.pos.z - e.pos.z) * dir[1]; this.walkInput(x, z, { jump: e.active && past < 0.4 && past > -1.4 && P.grounded }, false); this.step(1); if (this.falls() > this.f0) this.fail(step, 'fell at laser ' + id); }
      this.fail(step, 'laser crossing timeout at ' + this.where());
    },
    swim(step, x, y, z, o = {}) {
      const P = game.P; let n = 0;
      while (n++ < 60 * 30) {
        const d = this.dist(x, z); const dy = y - P.pos.y;
        if (d < (o.tol || 0.7) && Math.abs(dy) < 0.8) { this.neutral(); return true; }
        const s = this.stickTo(x, z, d > 0.4 ? 1 : 0); const up = dy > 0.3 || (o.surface && P.pos.y + 0.5 < game.level.waterLevel - 0.2);
        this.setInput(s.x, s.y, up ? { jump: true } : {}); this.step(1);
        if (up && P.swim && n % 20 === 0) { this.setInput(s.x, s.y, {}); this.step(1); }
        if (this.falls() > this.f0) this.fail(step, 'fell while swimming at ' + this.where());
      }
      this.fail(step, `swim timeout to (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) at ${this.where()}`);
    },
    // grab a cable end and pull it out: hold spin and push the stick away from the socket
    cable(step, id, o = {}) {
      const P = game.P; const c = game.level.byId(id); if (!c) this.fail(step, 'no cable ' + id);
      if (c.out) return true;
      if (c.heavy && !P.gloves) this.fail(step, `cable ${id} is a heavy chain and Leo has no gloves`);
      const stand = [c.socket.x + c.dirX * (c.gripLen + 0.6), c.socket.z + c.dirZ * (c.gripLen + 0.6)];
      this.walk(step, stand[0], stand[1], { tol: 0.35, timeout: 12, allowStuck: true, stuckTol: 0.9, noSpin: true });
      // face the socket
      const s0 = this.stickTo(c.socket.x, c.socket.z, 0.5); this.setInput(s0.x, s0.y, {}); this.step(6); this.neutral(); this.step(2);
      let n = 0; while (n++ < 60 * 25) {
        if (c.out) break;
        // world pull direction → stick, relative to the live camera
        const yaw = game.cam.yaw; const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
        const mx = c.dirX * rx + c.dirZ * rz, my = c.dirX * fx + c.dirZ * fz;
        this.setInput(mx, my, { spin: true }); this.step(1);
        if (n > 90 && P.controller !== c && !c.out) { // not holding: step back and re-approach
          this.neutral(); this.step(10); this.walk(step, stand[0], stand[1], { tol: 0.3, timeout: 6, allowStuck: true, stuckTol: 0.9, noSpin: true }); n = 1;
        }
        if (this.falls() > this.f0) this.fail(step, 'fell while pulling ' + id);
      }
      if (!c.out) this.fail(step, `cable ${id} did not come out (pulled ${c.pulled.toFixed(2)} of ${c.length}); holding=${P.controller === c} at ${this.where()}`);
      this.neutral(); this.step(50); return true;
    },
    // ── runner ──
    doStep(s, i) {
      const ext = window.__robotSteps && window.__robotSteps[s.t];
      if (ext) return ext.call(this, s, i);
      switch (s.t) {
        case 'cable': return this.cable(i, s.id, s);
        case 'gloves': { const e = game.level.byId(s.id); if (!e) this.fail(i, 'no gloves ' + s.id); this.walk(i, e.pos.x, e.pos.z, { tol: 0.6, timeout: 10, allowStuck: true }); if (!game.P.gloves) this.fail(i, 'gloves not picked up at ' + this.where()); return true; }
        case 'walk': return this.walk(i, s.x, s.z, { tol: s.tol || 0.5, timeout: s.timeout, jumpOver: s.jumpOver });
        case 'jump': return this.jump(i, s.x, s.y, s.z, { hover: s.hover, edge: s.edge, tol: s.tol });
        case 'drop': return this.drop(i, s.x, s.y, s.z);
        case 'bounce': return this.bounce(i, s.id, s.x, s.y, s.z, { hold: s.hold });
        case 'mover': case 'lift': return this.mover(i, s.id, s.x, s.y, s.z, s.board, s.exit);
        case 'spin': return this.spin(i, s.x, s.z, { reach: s.reach });
        case 'friend': return this.friend(i, s.id);
        case 'checkpoint': return this.checkpoint(i, s.id, s.x, s.z);
        case 'goal': return this.goal(i, s.x, s.z);
        case 'wait': this.neutral(); this.step(Math.round((s.s || 1) * 60)); return true;
        case 'slide': case 'zip': case 'tube': return this.ride(i, s.id, s.x, s.y, s.z, { start: s.start, jumpIn: s.jumpIn, hop: s.hop, hoverOut: s.hoverOut, tol: s.tol });
        case 'tele': return this.tele(i, s.id, s.x, s.y, s.z);
        case 'button': return this.button(i, s.id, s.x, s.y, s.z);
        case 'vine': return this.vine(i, s.id, s.x, s.y, s.z);
        case 'updraft': return this.updraft(i, s.id, s.x, s.y, s.z);
        case 'laser': return this.laser(i, s.id, s.x, s.y, s.z);
        case 'swim': return this.swim(i, s.x, s.y, s.z, { tol: s.tol, surface: s.surface });
        case 'conveyor': case 'current': return this.walk(i, s.x, s.z, { tol: s.tol || 0.6, timeout: s.timeout || 20, allowStuck: true });
        default: this.fail(i, 'unsupported route step: ' + s.t);
      }
    },
    run({ stage, diff = 'easy', budgetMs = 60000, trace, from = 0, to } = {}) {
      this.setup({ stage, diff, trace });
      return this.runRange(from, to, budgetMs);
    },
    // split entry points for tools that want to stop between steps (screenshots)
    setup({ stage, diff = 'easy', trace } = {}) {
      this.t0 = performance.now(); this.tracing = !!trace; this.trace = []; this.log = [];
      hook.freeze(true); hook.setDifficulty(diff); game.settings.camera = 'follow'; game.cam.mode = 'follow';
      hook.loadStage(stage, { intro: false });
      this.neutral(); this.step(40); // let sticks settle
      this.f0 = this.falls(); this.stage = stage; this.diff = diff;
    },
    runRange(from = 0, to, budgetMs = 60000) {
      const t0 = performance.now(); const route = game.level.route; if (to === undefined || to > route.length) to = route.length;
      const report = { ok: false, stage: this.stage, diff: this.diff, world: game.world.id, steps: route.length, from, to, done: from, failed: null, falls: 0, bumps: 0 };
      try {
        for (let i = from; i < to; i++) {
          const s = route[i];
          if (performance.now() - t0 > budgetMs) this.fail(i, 'robot budget exceeded');
          this.doStep(s, i); report.done = i + 1; this.log.push({ i, t: s.t, at: +game.time.toFixed(1) });
        }
        report.ok = true;
      } catch (e) {
        report.failed = { i: e.step === undefined ? -1 : e.step, step: route[e.step] || null, reason: e.message, at: game.P.info(), time: game.time, trace: this.trace.slice(-30), stack: (e.stack || '').split('\n').slice(0, 3).join(' | ') };
      }
      const inf = hook.info(); Object.assign(report, { falls: inf.falls, bumps: inf.bumps, friends: inf.friends, friendsTotal: inf.friendsTotal, pieces: inf.pieces, piecesTotal: inf.piecesTotal, coins: inf.coins, time: +game.time.toFixed(1), state: game.state, ms: Math.round(performance.now() - t0), zaps: game.level.zaps || 0 });
      if (to >= route.length || report.failed) game.input.override = null; return report;
    },
  };
  window.__robot = R;
  window.__robotSteps = window.__robotSteps || {};
})();
