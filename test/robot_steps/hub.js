// Robot steps for the Crash Site hub and the hidden puzzle-piece walls (loaded after test/robot.js).
//   piecewall {id, x?, z?}   stand next to the wall (or on a floor tile), spin / stomp until it opens,
//                            then collect the piece it hides with the shared 'piece' step logic
(() => {
  const steps = (window.__robotSteps = window.__robotSteps || {});
  const G = () => window.__game.game;

  steps.piecewall = function (s, i) {
    const game = G(), P = game.P; const w = game.level.byId(s.id); if (!w) this.fail(i, 'no piecewall ' + s.id);
    const pieceStep = { id: w.pieceId, x: s.x, y: s.y, z: s.z };
    if (w.state !== 'open') {
      if (w.floor) {
        // trapdoor tile: walk onto it and jump until the landing cracks it
        this.walk(i, w.pos.x, w.pos.z, { tol: 0.4, timeout: 10, allowStuck: true, noSpin: true });
        for (let tries = 0; tries < 6 && w.state === 'intact'; tries++) { this.setInput(0, 0, { jump: true }); this.step(2); this.neutral(); let n = 0; while (n++ < 90 && !P.grounded) this.step(1); this.step(5); }
      } else {
        // stand in front of the nearest face (or where the route says) and spin at the wall
        let sx = s.x, sz = s.z;
        if (sx === undefined) { const dx = P.pos.x - w.pos.x, dz = P.pos.z - w.pos.z; const side = Math.sign(dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw)) || 1; const nx = Math.sin(w.yaw) * side, nz = Math.cos(w.yaw) * side; sx = w.pos.x + nx * (w.th / 2 + 1.0); sz = w.pos.z + nz * (w.th / 2 + 1.0); }
        this.walk(i, sx, sz, { tol: 0.45, timeout: 10, allowStuck: true, stuckTol: 1.4, noSpin: true });
        for (let tries = 0; tries < 6 && w.state === 'intact'; tries++) { const st = this.stickTo(w.pos.x, w.pos.z, 0.5); this.setInput(st.x, st.y, {}); this.step(3); this.setInput(0, 0, { spin: true }); this.step(1); this.neutral(); this.step(30); if (w.state === 'intact' && this.dist(w.pos.x, w.pos.z) > w.th / 2 + 1.6) this.walk(i, sx, sz, { tol: 0.3, timeout: 4, allowStuck: true, noSpin: true }); }
      }
      if (w.state === 'intact') this.fail(i, `piecewall ${s.id} did not crack; at ${this.where()}`);
      let n = 0; while (n++ < 120 && w.state !== 'open') { this.neutral(); this.step(1); }
      if (w.state !== 'open') this.fail(i, `piecewall ${s.id} never opened`);
      this.neutral(); this.step(45); // let the piece pop out
    }
    const piece = game.level.byId(w.pieceId); if (!piece) this.fail(i, 'piecewall ' + s.id + ' has no piece ' + w.pieceId);
    if (!piece.alive) return true; // already collected
    if (steps.piece) return steps.piece.call(this, pieceStep, i);
    let k = 0; while (k++ < 60 * 10 && piece.alive) { this.walkInput(piece.pos.x, piece.pos.z, {}, true); this.step(1); }
    if (piece.alive) this.fail(i, `piece ${w.pieceId} not collected; at ${this.where()}`);
    this.neutral(); return true;
  };
})();
