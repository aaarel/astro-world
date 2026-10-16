// ───────────────────────────────────────────────────────────────────────────
// 05_fx.js — pooled particles (sparkles, confetti, dust, puffs, rings, bubbles, flames, leaves, debris, splashes)
// Two instanced meshes (round + flat) and a small pool of rings. Inert without a renderer.
// ───────────────────────────────────────────────────────────────────────────
class FX {
  constructor(gfx) {
    this.gfx = gfx; this.on = !!gfx; this.capRound = 900; this.capFlat = 500; this.round = []; this.flat = []; this.rings = []; this.freeRings = [];
    this.qualityMul = 1; this.trng = new RNG(99);
    if (!this.on) return;
    try {
      const sg = new THREE.SphereGeometry(0.12, 10, 8);
      const sm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.5, metalness: 0, transparent: true, opacity: 1 });
      sm.toneMapped = true;
      this.roundMesh = new THREE.InstancedMesh(sg, sm, this.capRound); this.roundMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.roundMesh.frustumCulled = false; this.roundMesh.castShadow = false; this.roundMesh.count = 0;
      this.roundMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.capRound * 3), 3); this.roundMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      const fg = new THREE.BoxGeometry(0.22, 0.05, 0.16);
      const fm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
      this.flatMesh = new THREE.InstancedMesh(fg, fm, this.capFlat); this.flatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.flatMesh.frustumCulled = false; this.flatMesh.count = 0;
      this.flatMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.capFlat * 3), 3); this.flatMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.group = new THREE.Group(); this.group.name = 'fx'; this.group.add(this.roundMesh, this.flatMesh); gfx.scene.add(this.group);
      const rgeo = new THREE.TorusGeometry(1, 0.06, 8, 48);
      for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(rgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })); m.rotation.x = Math.PI / 2; m.visible = false; this.group.add(m); this.freeRings.push(m); }
    } catch (e) { console.error('FX init failed', e); this.on = false; }
  }
  setQuality(level) { this.qualityMul = CONFIG.render[level] ? CONFIG.render[level].particles : 1; }
  n(n) { return Math.max(1, Math.round(n * this.qualityMul)); }
  emit(list, cap, p) { if (!this.on) return; if (list.length >= cap) list.shift(); list.push(p); }
  spawnRound(pos, n, o) {
    const r = this.trng; n = this.n(n);
    for (let i = 0; i < n; i++) {
      const a = r.range(0, M.TAU), up = r.range(o.upMin || 0, o.upMax || 2), out = r.range(0, o.out || 1.5);
      this.emit(this.round, this.capRound, { x: pos.x + r.range(-0.2, 0.2) * (o.spread || 1), y: pos.y + r.range(0, 0.3) * (o.spread || 1), z: pos.z + r.range(-0.2, 0.2) * (o.spread || 1), vx: Math.cos(a) * out, vy: up, vz: Math.sin(a) * out, life: r.range(o.lifeMin || 0.4, o.lifeMax || 0.9), age: 0, size: r.range(o.sizeMin || 0.5, o.sizeMax || 1.2), color: o.color === undefined ? 0xffffff : o.color, g: o.g === undefined ? -4 : o.g, drag: o.drag === undefined ? 1.5 : o.drag, shrink: o.shrink !== false, twinkle: !!o.twinkle });
    }
  }
  spawnFlat(pos, n, o) {
    const r = this.trng; n = this.n(n);
    for (let i = 0; i < n; i++) {
      const a = r.range(0, M.TAU), up = r.range(o.upMin || 2, o.upMax || 7), out = r.range(0.5, o.out || 4);
      const col = Array.isArray(o.color) ? r.pick(o.color) : o.color;
      this.emit(this.flat, this.capFlat, { x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * out, vy: up, vz: Math.sin(a) * out, life: r.range(o.lifeMin || 1.0, o.lifeMax || 1.8), age: 0, size: r.range(0.7, 1.3) * (o.size || 1), color: col === undefined ? 0xffffff : col, g: o.g === undefined ? -9 : o.g, drag: o.drag === undefined ? 1.2 : o.drag, rx: r.range(0, 6), ry: r.range(0, 6), wx: r.range(-6, 6), wy: r.range(-6, 6) });
    }
  }
  // ── public recipes ──
  sparkle(pos, n = 8, color = 0xfff0a0, o = {}) { this.spawnRound(pos, n, { color, upMin: 0.5, upMax: 2.5, out: 1.2, g: -1.5, lifeMin: 0.4, lifeMax: 0.8, sizeMin: 0.35, sizeMax: 0.8, twinkle: true, spread: o.soft ? 1 : 1 }); }
  confetti(pos, n = 20) { this.spawnFlat(pos, n, { color: [0xff5c8a, 0x5cc8ff, 0xffd34d, 0x7dde6a, 0xc77dff, 0xff9d5c], upMin: 3, upMax: 8, out: 4 }); }
  dust(pos, n = 6, color = 0xe8dcc8) { this.spawnRound(pos, n, { color, upMin: 0.2, upMax: 1.2, out: 1.6, g: -0.5, drag: 3, lifeMin: 0.3, lifeMax: 0.6, sizeMin: 0.6, sizeMax: 1.3 }); }
  puff(pos, n = 6, color = 0xffffff) { this.spawnRound(pos, n, { color, upMin: 0.5, upMax: 2, out: 2.2, g: -1, drag: 2.5, lifeMin: 0.3, lifeMax: 0.7, sizeMin: 0.8, sizeMax: 1.8 }); }
  bubbles(pos, n = 6) { this.spawnRound(pos, n, { color: 0xbfefff, upMin: 1.0, upMax: 2.5, out: 0.6, g: 1.5, drag: 1, lifeMin: 0.6, lifeMax: 1.4, sizeMin: 0.4, sizeMax: 1.0, shrink: false }); }
  flame(pos, n = 4) { this.spawnRound(pos, n, { color: 0xffa040, upMin: -4, upMax: -1, out: 0.8, g: 0, drag: 2, lifeMin: 0.2, lifeMax: 0.45, sizeMin: 1.2, sizeMax: 2.2 }); }
  leaves(pos, n = 10, color = 0x6cc24a) { this.spawnFlat(pos, n, { color: [color, 0x8fd96b, 0xa8e36a], upMin: 1.5, upMax: 5, out: 3, g: -5, drag: 2 }); }
  debris(pos, n = 10, color = 0xc88a4a) { this.spawnFlat(pos, n, { color: [color, 0xa86f36, 0xe0a86a], upMin: 2, upMax: 7, out: 3.5, size: 1.3 }); }
  splash(pos, n = 12) { this.spawnRound(pos, n, { color: 0xcfefff, upMin: 2, upMax: 5, out: 2, g: -9, drag: 0.5, lifeMin: 0.4, lifeMax: 0.8, sizeMin: 0.5, sizeMax: 1.2 }); }
  ring(pos, color = 0xffffff, size = 1.8, life = 0.5) { if (!this.on) return; const m = this.freeRings.pop(); if (!m) return; m.visible = true; m.position.copy(pos); m.position.y += 0.05; m.material.color.setHex(color); m.material.opacity = 0.9; m.scale.setScalar(0.2); this.rings.push({ m, age: 0, life, size }); }
  burstAt(pos) { this.sparkle(pos, 20, 0xffffff); this.confetti(pos, 24); this.dust(pos, 10); this.ring(pos, 0xffe066, 2.6, 0.6); }
  update(dt) {
    if (!this.on) return;
    for (let i = this.round.length - 1; i >= 0; i--) { const p = this.round[i]; p.age += dt; if (p.age >= p.life) { this.round.splice(i, 1); continue; } const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    for (let i = this.flat.length - 1; i >= 0; i--) { const p = this.flat[i]; p.age += dt; if (p.age >= p.life) { this.flat.splice(i, 1); continue; } const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt; }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.age += dt; if (r.age >= r.life) { r.m.visible = false; this.freeRings.push(r.m); this.rings.splice(i, 1); continue; } const t = r.age / r.life; r.m.scale.setScalar(0.2 + M.easeOutCubic(t) * r.size); r.m.material.opacity = 0.9 * (1 - t); }
  }
  render() {
    if (!this.on) return; const m4 = _fxM4, col = _fxColor;
    let i = 0; for (const p of this.round) { const t = p.age / p.life; let s = p.size * (p.shrink ? (1 - t * t) : 1) * (p.twinkle ? 0.6 + 0.4 * Math.sin(p.age * 40 + p.x) : 1); if (s < 0.01) s = 0.01; m4.makeScale(s, s, s); m4.setPosition(p.x, p.y, p.z); this.roundMesh.setMatrixAt(i, m4); col.setHex(p.color); this.roundMesh.setColorAt(i, col); i++; }
    this.roundMesh.count = i; this.roundMesh.instanceMatrix.needsUpdate = true; if (this.roundMesh.instanceColor) this.roundMesh.instanceColor.needsUpdate = true;
    i = 0; for (const p of this.flat) { const t = p.age / p.life; const s = p.size * (t > 0.8 ? (1 - t) / 0.2 : 1); _fxEuler.set(p.rx, p.ry, 0); m4.makeRotationFromEuler(_fxEuler); m4.scale(_fxV.set(s, s, s)); m4.setPosition(p.x, p.y, p.z); this.flatMesh.setMatrixAt(i, m4); col.setHex(p.color); this.flatMesh.setColorAt(i, col); i++; }
    this.flatMesh.count = i; this.flatMesh.instanceMatrix.needsUpdate = true; if (this.flatMesh.instanceColor) this.flatMesh.instanceColor.needsUpdate = true;
  }
}
const _fxM4 = new THREE.Matrix4(), _fxColor = new THREE.Color(), _fxEuler = new THREE.Euler(), _fxV = new THREE.Vector3();
