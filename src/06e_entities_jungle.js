// ───────────────────────────────────────────────────────────────────────────
// 06e_entities_jungle.js — World 5 · Jungle Treetops mechanics and looks
// The firefly glade (EFireflies: glowing bulbs that drift and shed soft sparkles) plus the
// jungle looks for the shared mechanics: stone frog fountains (water jets), drooping leaf pads
// (sinkers), the stone button, the jungle vine, the liana zipline cable and the rope bridge.
// Shared looks branch on the entity's `look` field so other worlds keep their defaults.
// ───────────────────────────────────────────────────────────────────────────

// ─── fireflies: purely decorative, nothing to collide with; deterministic paths from the seeded rng ───
class EFireflies extends Entity {
  constructor(game, d) {
    super(game, d); this.r = d.r || 4; this.n = d.n || 12; this.h = d.h || 1.6;
    const rr = rng.fork(this.id || 'fireflies'); this.flies = [];
    for (let i = 0; i < this.n; i++) this.flies.push({ a: rr.range(0, M.TAU), rad: rr.range(0.25, 1) * this.r, h: rr.range(0.3, 1) * this.h, w: rr.range(0.25, 0.6) * rr.sign(), w2: rr.range(0.7, 1.6), ph: rr.range(0, M.TAU), blink: rr.range(1.5, 3.5) });
    this.spark = 0;
  }
  build() { const m = buildFireflies(this.n); this.obj = m.group; this.bulbs = m.bulbs; this.obj.position.copy(this.pos); return this.obj; }
  render(alpha) {
    if (!this.obj || !this.bulbs) return; const t = this.game.renderTime; const fx = this.game.fx;
    for (let i = 0; i < this.flies.length; i++) {
      const f = this.flies[i], b = this.bulbs[i]; const a = f.a + t * f.w; const rad = f.rad * (0.85 + 0.15 * Math.sin(t * f.w2 + f.ph));
      b.position.set(Math.cos(a) * rad, f.h + Math.sin(t * f.w2 * 1.3 + f.ph) * 0.35, Math.sin(a) * rad);
      const glow = 0.6 + 0.4 * Math.sin(t * f.blink + f.ph); if (b.material) b.material.emissiveIntensity = 1.2 + glow * 2.2; b.scale.setScalar(0.8 + glow * 0.5);
    }
    // a soft yellow sparkle drifts off one of the flies now and then (render-only, fine to use Math.random)
    this.spark -= 1 / 60; if (this.spark <= 0) { this.spark = 0.12 + Math.random() * 0.2; const b = this.bulbs[Math.floor(Math.random() * this.bulbs.length)]; const p = _tmpA.copy(b.position).add(this.pos); fx.spawnRound(p, 1, { color: 0xfff0a0, upMin: 0.1, upMax: 0.5, out: 0.25, g: 0, drag: 0.4, lifeMin: 0.9, lifeMax: 1.8, sizeMin: 0.25, sizeMax: 0.45, twinkle: true }); }
  }
}
registerEntity('fireflies', EFireflies);

// ─── looks for the shared mechanics ───
registerLook('jet', 'water', (d) => (d.look === 'frog' ? buildFrogStatue(d) : null));
registerLook('sinker', 'leaf', (d) => buildLeafPad(d));
registerLook('button', 'stone', (d) => buildStoneButton(d));
registerLook('vine', 'jungle', (d) => buildJungleVine(d));
registerLook('slide', 'zip', (d, curve) => (d.look === 'vine' ? buildVineCable(d, curve) : null));
registerLook('bridge', 'rope', (d, segs, segLen, w) => (d.look === 'jungle' ? buildRopeBridge(d, segs, segLen, w) : null));
