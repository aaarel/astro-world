// ───────────────────────────────────────────────────────────────────────────
// 06d_entities_candy.js — World 4 · Candy Kingdom mechanics and looks
// The gummy-bear bush (a huddle of gummies that hides a friend; a spin pops it) plus the candy
// looks for the shared mechanics: cotton-candy clouds (sinkers), whipped-cream jets and the
// rainbow slide. Shared looks branch on the entity's `look` field and fall through to whatever
// was registered before them, so other worlds keep their defaults.
// ───────────────────────────────────────────────────────────────────────────

// ─── gummy bush: behaves like a bush (spin to open, reveals its friend) but is a cluster of gummy bears ───
class EGummyBush extends EBush {
  open() {
    this.alive = false; this.opened = true; const g = this.game, p = this.pos.clone(); p.y += 0.6;
    g.sfx('pop', { pos: p, pitch: 0.9 }); g.fx.confetti(p, 16); g.fx.puff(p, 6, this.d.color || 0xff6fb0);
    spawnCoinBurst(g, p, this.d.coins === undefined ? CONFIG.coins.bush : this.d.coins); g.input.rumble(0.2, 0.4, 70);
    if (this.obj) this.obj.visible = false;
    if (this.d.friend) { const f = this.L.byId(this.d.friend); if (f) f.reveal(); }
  }
  build() { this.obj = buildGummyCluster(this.d.color || 0xff6fb0, this.id || 'g'); this.obj.position.copy(this.pos); this.obj.rotation.y = this.d.yaw || 0; return this.obj; }
  render(alpha) { if (this.obj && this.alive) { const s = 1 + Math.sin(this.t * 3 + this.pos.x) * 0.03; this.obj.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); } }
}
registerEntity('gummybush', EGummyBush);

// ─── looks for the shared mechanics (chained: unknown looks fall through to the previous handler) ───
registerLook('sinker', 'cotton', (d) => buildCottonCloud(d));
registerLook('jet', 'cream', (d) => buildCreamNozzle(d));
{
  const prevSlide = LOOKS.slide && LOOKS.slide.slide;
  registerLook('slide', 'slide', (d, curve) => (d.look === 'rainbow' ? buildRainbowSlide(d, curve) : (prevSlide ? prevSlide(d, curve) : null)));
}
