// ───────────────────────────────────────────────────────────────────────────
// 06c_entities_station.js — World 3 · Starlight Station: the few mechanics that are
// genuinely new here. Everything else (lasers, conveyors, shuttles, lifts, tubes,
// teleporters, button + light bridge, coin shower, crates, crystal bushes, UFO and
// alien critters) is configured from the shared libraries with the 'station' looks.
//   panel   — decorative console with blinking lights (no collider)
//   lowgrav — low-gravity hall ambience: glowing floor grid, drifting bits, soft
//             sparkles under Leo while he floats (the gravity itself is a level zone)
// ───────────────────────────────────────────────────────────────────────────
class EStationPanel extends Entity {
  constructor(game, d) { super(game, d); this.seed = M.hash('panel' + (d.id || '')) % 97; }
  build() { const m = buildStationPanel(this.d); this.obj = m.group; this.lights = m.lights; this.obj.position.copy(this.pos); return this.obj; }
  render() {
    if (!this.lights) return; const t = this.game.renderTime + this.seed;
    // each light blinks on its own slow pattern; nothing here is random at render time
    for (let i = 0; i < this.lights.length; i++) { const l = this.lights[i]; const on = Math.sin(t * (1.3 + i * 0.37) + i * 1.9) > 0.2; l.material.emissiveIntensity = on ? 1.8 : 0.15; }
  }
}
registerEntity('panel', EStationPanel);

class ELowGravHall extends Entity {
  constructor(game, d) { super(game, d); this.zone = { x1: d.x1, z1: d.z1, x2: d.x2, z2: d.z2 }; this.tick = 0; this.alwaysUpdate = true; }
  update(dt) {
    super.update(dt); const P = this.P; if (P.grounded || P.bubble > 0 || P.state === 'cutscene' || !zoneContains(this.zone, P.pos.x, P.pos.z)) return;
    // floaty feedback: a soft sparkle trail while airborne inside the hall
    if (++this.tick % 5 === 0) this.game.fx.sparkle(P.pos.clone().setY(P.pos.y + 0.15), 1, 0x9fe8ff, { soft: true });
  }
  build() { const m = buildLowGravHall(this.d); this.obj = m.group; this.bits = m.bits; return this.obj; }
  render() {
    if (!this.bits) return; const t = this.game.renderTime;
    for (const b of this.bits) { b.m.position.y = b.base + Math.sin(t * 0.55 + b.phase) * 0.45; b.m.rotation.y += b.spin * 0.016; b.m.rotation.x += b.spin * 0.006; }
  }
}
registerEntity('lowgrav', ELowGravHall);
