// ───────────────────────────────────────────────────────────────────────────
// 03_materials.js — Tex (procedural canvas textures + normal/ORM maps),
//                   Mat (PBR material factories per quality level),
//                   Geo (cached, shared geometries)
// Nothing here runs at load time except constant setup.
// ───────────────────────────────────────────────────────────────────────────

// ─── tileable value noise on a wrapping lattice (deterministic per seed) ───
class TexNoise {
  constructor(seed, period) {
    const r = new RNG(seed);
    this.p = Math.max(1, period | 0);
    this.g = new Float32Array(this.p * this.p);
    for (let i = 0; i < this.g.length; i++) this.g[i] = r.next();
  }
  // x, y in lattice units (wraps every `p` units)
  at(x, y) {
    const p = this.p, g = this.g;
    let xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    xi = ((xi % p) + p) % p; yi = ((yi % p) + p) % p;
    const x1 = (xi + 1) % p, y1 = (yi + 1) % p;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = g[yi * p + xi], b = g[yi * p + x1], c = g[y1 * p + xi], d = g[y1 * p + x1];
    const top = a + (b - a) * sx, bot = c + (d - c) * sx;
    return top + (bot - top) * sy;
  }
}

// ─── painter toolkit: pattern canvases shared by all texture kinds ───
const TexKit = {
  // grayscale fractal noise canvas at `res` (tileable). o: {base, octaves, gain, turb, contrast, seed}
  fbm(res, seed, o = {}) {
    const octaves = o.octaves ?? 5, base = o.base ?? 4, gain = o.gain ?? 0.5, turb = !!o.turb, contrast = o.contrast ?? 1.6;
    const layers = [];
    for (let k = 0; k < octaves; k++) layers.push(new TexNoise((seed * 7919 + k * 131 + 1) >>> 0, Math.min(base << k, 4096)));
    const c = document.createElement('canvas'); c.width = c.height = res;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(res, res), d = img.data;
    for (let y = 0; y < res; y++) {
      const v = y / res;
      for (let x = 0; x < res; x++) {
        const u = x / res;
        let sum = 0, amp = 1, norm = 0;
        for (let k = 0; k < octaves; k++) {
          const L = layers[k];
          let n = L.at(u * L.p, v * L.p);
          if (turb) n = Math.abs(n * 2 - 1);
          sum += n * amp; norm += amp; amp *= gain;
        }
        let val = sum / norm;
        val = turb ? val : (val - 0.5) * contrast + 0.5;
        const b = val <= 0 ? 0 : val >= 1 ? 255 : (val * 255) | 0;
        const i = (y * res + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = b; d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  },
  // jittered-grid cellular noise (tileable): {f1, f2, id} per pixel, f1/f2 ≈ 0..1 within a cell
  cells(res, seed, n) {
    const r = new RNG(seed);
    const px = new Float32Array(n * n), py = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { px[j * n + i] = (i + 0.15 + 0.7 * r.next()) / n; py[j * n + i] = (j + 0.15 + 0.7 * r.next()) / n; }
    const f1 = new Float32Array(res * res), f2 = new Float32Array(res * res), id = new Int32Array(res * res);
    for (let y = 0; y < res; y++) {
      const v = y / res, cj = Math.floor(v * n);
      for (let x = 0; x < res; x++) {
        const u = x / res, ci = Math.floor(u * n);
        let b1 = 9, b2 = 9, bid = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const gi = ci + di, gj = cj + dj;
          const wi = ((gi % n) + n) % n, wj = ((gj % n) + n) % n;
          const k = wj * n + wi;
          const ox = px[k] + (gi - wi) / n, oy = py[k] + (gj - wj) / n;
          const d2 = (u - ox) * (u - ox) + (v - oy) * (v - oy);
          if (d2 < b1) { b2 = b1; b1 = d2; bid = k; } else if (d2 < b2) b2 = d2;
        }
        const i = y * res + x;
        f1[i] = Math.sqrt(b1) * n; f2[i] = Math.sqrt(b2) * n; id[i] = bid;
      }
    }
    return { f1, f2, id, n };
  },
  // grayscale canvas from fn(u, v, i) -> 0..1
  gray(res, fn) {
    const c = document.createElement('canvas'); c.width = c.height = res;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(res, res), d = img.data;
    for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
      const i = y * res + x;
      const val = fn(x / res, y / res, i);
      const b = val <= 0 ? 0 : val >= 1 ? 255 : (val * 255) | 0;
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  },
  // RGBA canvas from fn(u, v, i, out[4])
  rgba(res, fn) {
    const c = document.createElement('canvas'); c.width = c.height = res;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(res, res), d = img.data, out = [0, 0, 0, 1];
    for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
      const i = y * res + x;
      fn(x / res, y / res, i, out);
      for (let k = 0; k < 4; k++) { const v = out[k]; d[i * 4 + k] = v <= 0 ? 0 : v >= 1 ? 255 : (v * 255) | 0; }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  },
};

// Per-texture painting context handed to the painters.
class TexPainter {
  constructor(kind, size, opts) {
    this.kind = kind; this.size = size; this.opts = opts;
    this.res = Math.min(size, 1024);                 // pattern resolution (fields are upscaled to `size`)
    this.seed = (opts.seed ?? M.hash(kind)) >>> 0;
    this.rnd = new RNG(this.seed);
    this.scale = opts.scale ?? 1;
    const def = Tex.DEFAULTS[kind] || {};
    this.col = new THREE.Color(opts.color ?? def.color ?? 0x999999);
    this.col2 = new THREE.Color(opts.color2 ?? def.color2 ?? 0x666666);
    this.c = this._ctx(); this.h = this._ctx(); this.r = this._ctx();
    this.fill(this.h, '#808080');
    this.fill(this.r, this.gray(def.rough ?? 0.6));
  }
  _ctx() { const cv = document.createElement('canvas'); cv.width = cv.height = this.size; return cv.getContext('2d', { willReadFrequently: true }); }
  gray(v) { const b = Math.round(M.clamp01(v) * 255); return `rgb(${b},${b},${b})`; }
  // css colour from a THREE.Color with lightness / saturation / hue offsets
  css(col, dl = 0, ds = 0, dh = 0) { const c = col.clone(); if (dl || ds || dh) c.offsetHSL(dh, ds, dl); return c.getStyle(); }
  fill(ctx, style) { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = style; ctx.fillRect(0, 0, this.size, this.size); ctx.restore(); }
  layer(ctx, canvas, op = 'overlay', alpha = 0.5) { ctx.save(); ctx.globalCompositeOperation = op; ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = true; ctx.drawImage(canvas, 0, 0, this.size, this.size); ctx.restore(); }
  noise(ctx, o = {}) { this.layer(ctx, TexKit.fbm(o.res || this.res, (this.seed + (o.seed || 0) * 977) >>> 0, o), o.op || 'overlay', o.alpha ?? 0.5); }
  grain(ctx, alpha = 0.25, seed = 3) { this.layer(ctx, TexKit.fbm(this.res, (this.seed + seed * 977) >>> 0, { base: this.res >> 3, octaves: 2, contrast: 2.2 }), 'overlay', alpha); }
  // draw `fn(dx, dy)` at the wrapped positions needed for a shape at (x, y) with extent r
  wrap(x, y, r, fn) {
    const s = this.size;
    const xs = [0]; if (x - r < 0) xs.push(s); if (x + r > s) xs.push(-s);
    const ys = [0]; if (y - r < 0) ys.push(s); if (y + r > s) ys.push(-s);
    for (const dx of xs) for (const dy of ys) fn(dx, dy);
  }
  circle(ctx, x, y, r, style) { ctx.fillStyle = style; this.wrap(x, y, r, (dx, dy) => { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, M.TAU); ctx.fill(); }); }
  ellipse(ctx, x, y, rx, ry, rot, style) { ctx.fillStyle = style; this.wrap(x, y, Math.max(rx, ry), (dx, dy) => { ctx.beginPath(); ctx.ellipse(x + dx, y + dy, rx, ry, rot, 0, M.TAU); ctx.fill(); }); }
  // radial gradient disc: stops = [[t, style], ...]
  radial(ctx, x, y, r, stops, rx = 1, ry = 1, rot = 0) {
    this.wrap(x, y, r * Math.max(rx, ry), (dx, dy) => {
      ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(rot); ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      for (const [t, st] of stops) g.addColorStop(t, st);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, M.TAU); ctx.fill(); ctx.restore();
    });
  }
  line(ctx, x1, y1, x2, y2, w, style, cap = 'round') {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = cap;
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, r = Math.hypot(x2 - x1, y2 - y1) / 2 + w;
    this.wrap(cx, cy, r, (dx, dy) => { ctx.beginPath(); ctx.moveTo(x1 + dx, y1 + dy); ctx.lineTo(x2 + dx, y2 + dy); ctx.stroke(); });
  }
  // polyline that wraps (points as [x, y]...)
  poly(ctx, pts, w, style) {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (const [x, y] of pts) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
    this.wrap((minx + maxx) / 2, (miny + maxy) / 2, Math.max(maxx - minx, maxy - miny) / 2 + w, (dx, dy) => {
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy))); ctx.stroke();
    });
  }
  rrect(ctx, x, y, w, h, rad, style) {
    ctx.fillStyle = style;
    this.wrap(x + w / 2, y + h / 2, Math.max(w, h) / 2, (dx, dy) => { ctx.beginPath(); ctx.roundRect(x + dx, y + dy, w, h, rad); ctx.fill(); });
  }
  // sine-perturbed horizontal stripe path across the tile (periodic), used for wood grain / ripples
  wave(ctx, y0, amp, freq, phase, w, style) {
    const s = this.size, n = 64;
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = 'round';
    for (const dy of [0, -s, s]) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) { const x = (i / n) * s; const y = y0 + dy + Math.sin((x / s) * M.TAU * freq + phase) * amp; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
  }
  // cellular field helper (cached per painter)
  cells(n, seed = 0) { return TexKit.cells(this.res, (this.seed + 31 * seed + 7) >>> 0, Math.max(2, Math.round(n * this.scale))); }
  // per-cell random in 0..1
  cellRnd(id, salt = 0) { return (M.hash(`${this.seed}:${id}:${salt}`) % 10000) / 10000; }
}

// ─── Tex ───
const Tex = {
  _cache: new window.Map(),
  _sprites: new window.Map(),
  renderer: null,
  maxAniso: 1,
  level: 'high',
  KINDS: ['grass', 'dirt', 'rock', 'wood', 'planks', 'bricks', 'metal', 'brushed', 'scales', 'fabric', 'leaves', 'sand', 'candy', 'tiles', 'checker', 'noise', 'stripes', 'dots', 'clouds', 'scalesGold', 'coral', 'ice', 'crystal', 'carpet', 'marble', 'wall'],
  DEFAULTS: {
    grass: { color: 0x5fb84a, color2: 0x3f8a2e, rough: 0.9, normal: 1.0 },
    dirt: { color: 0x8a6a46, color2: 0x5e4630, rough: 0.92, normal: 1.0 },
    rock: { color: 0x8c8a86, color2: 0x5a5753, rough: 0.8, normal: 1.6 },
    wood: { color: 0xb07a46, color2: 0x7a4e2a, rough: 0.55, normal: 0.7 },
    planks: { color: 0xc08a52, color2: 0x7a4e2a, rough: 0.6, normal: 1.0 },
    bricks: { color: 0xc8694e, color2: 0xd9cfc2, rough: 0.85, normal: 1.6 },
    metal: { color: 0x8fa3b8, color2: 0x55667a, rough: 0.35, normal: 0.8, metal: true },
    brushed: { color: 0xb8bcc4, color2: 0x7c8290, rough: 0.28, normal: 0.4, metal: true },
    scales: { color: 0x4fb7e8, color2: 0x2d6fa8, rough: 0.4, normal: 1.2 },
    fabric: { color: 0xd9556f, color2: 0xa23c54, rough: 0.9, normal: 0.6 },
    leaves: { color: 0x4fa840, color2: 0x2f7a2a, rough: 0.55, normal: 0.9 },
    sand: { color: 0xe8d4a2, color2: 0xcbb27c, rough: 0.92, normal: 0.6 },
    candy: { color: 0xff6fa0, color2: 0xfff2f6, rough: 0.15, normal: 0.5 },
    tiles: { color: 0x79c8e8, color2: 0xe8f4f8, rough: 0.2, normal: 1.0 },
    checker: { color: 0xf4f0e6, color2: 0x4d6bd0, rough: 0.3, normal: 0.3 },
    noise: { color: 0x9a9a9a, color2: 0x5a5a5a, rough: 0.6, normal: 0.8 },
    stripes: { color: 0xff5c8a, color2: 0xfff6f0, rough: 0.4, normal: 0.3 },
    dots: { color: 0xffd34d, color2: 0xff5c8a, rough: 0.4, normal: 0.6 },
    clouds: { color: 0xffffff, color2: 0x9fd8ff, rough: 1.0, normal: 0.8 },
    scalesGold: { color: 0xe8b84a, color2: 0x9a6f1e, rough: 0.3, normal: 1.2, metal: true },
    coral: { color: 0xff8a7a, color2: 0xc24a5a, rough: 0.7, normal: 1.4 },
    ice: { color: 0xd8f0ff, color2: 0x8fc8ee, rough: 0.14, normal: 0.6 },
    crystal: { color: 0xb07dff, color2: 0x5a2fb0, rough: 0.08, normal: 1.4 },
    carpet: { color: 0xc0463c, color2: 0x7a2a28, rough: 1.0, normal: 0.6 },
    marble: { color: 0xf4f1ea, color2: 0x8f8a86, rough: 0.15, normal: 0.3 },
    wall: { color: 0xf1e8d8, color2: 0xb8ad9c, rough: 0.85, normal: 0.6 },
  },

  setRenderer(renderer) {
    this.renderer = renderer;
    try { this.maxAniso = renderer.capabilities.getMaxAnisotropy() || 1; } catch (e) { this.maxAniso = 1; }
    for (const set of this._cache.values()) for (const t of [set.map, set.normalMap, set.roughnessMap]) { if (t) { t.anisotropy = this.maxAniso; t.needsUpdate = true; } }
  },
  // texture size for a quality level (hero surfaces get twice the size, max 4096)
  size(level = this.level, hero = false) {
    const cfg = CONFIG.render[level] || CONFIG.render.fast;
    return hero ? Math.min(4096, cfg.texSize * 2) : cfg.texSize;
  },
  // simple canvas helper for other parts (icons, puzzle pictures): painter(ctx, size, canvas)
  canvas(size, painter) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d');
    if (painter) painter(ctx, size, c);
    return c;
  },
  _texture(canvas, srgb) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = this.maxAniso;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  },
  // {map, normalMap, roughnessMap, aoMap, metalnessMap, size} — cached by kind + options
  get(kind, o = {}) {
    if (!Tex.painters[kind]) { console.warn('[Tex] unknown kind', kind); kind = 'noise'; }
    const size = Math.max(64, Math.min(4096, o.size || this.size(this.level, !!o.hero)));
    const keyObj = Object.assign({}, o); delete keyObj.hero; delete keyObj.size;
    const key = `${kind}|${size}|${JSON.stringify(keyObj)}`;
    const hit = this._cache.get(key);
    if (hit) return hit;
    const P = new TexPainter(kind, size, o);
    Tex.painters[kind](P);
    const def = Tex.DEFAULTS[kind] || {};
    const normalStrength = (o.normal ?? def.normal ?? 1) * (size / 1024);
    const set = Tex._finish(P, normalStrength, !!(o.metal ?? def.metal));
    set.key = key; set.size = size; set.kind = kind;
    this._cache.set(key, set);
    return set;
  },
  // Build GPU textures from the painted canvases: colour (sRGB), normal (Sobel of height), ORM (ao, rough, metal).
  _finish(P, strength, metal) {
    const s = P.size;
    const hd = P.h.getImageData(0, 0, s, s).data;
    const rd = P.r.getImageData(0, 0, s, s).data;
    const nImg = P.h.createImageData(s, s), nd = nImg.data;
    const oImg = P.r.createImageData(s, s), od = oImg.data;
    const mask = s - 1; // power of two
    const H = (x, y) => hd[(((y & mask) * s) + (x & mask)) << 2];
    const k = strength / 255;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const tl = H(x - 1, y - 1), t = H(x, y - 1), tr = H(x + 1, y - 1);
        const l = H(x - 1, y), r = H(x + 1, y);
        const bl = H(x - 1, y + 1), b = H(x, y + 1), br = H(x + 1, y + 1);
        const gx = ((tr + 2 * r + br) - (tl + 2 * l + bl)) * k;
        const gy = ((bl + 2 * b + br) - (tl + 2 * t + tr)) * k;
        const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1);
        const i = (y * s + x) << 2;
        nd[i] = ((-gx * inv) * 0.5 + 0.5) * 255;
        nd[i + 1] = ((gy * inv) * 0.5 + 0.5) * 255;
        nd[i + 2] = (inv * 0.5 + 0.5) * 255;
        nd[i + 3] = 255;
        const hh = hd[i] / 255;
        od[i] = (0.72 + 0.28 * hh) * 255;      // ao (crevices darker)
        od[i + 1] = rd[i];                     // roughness (green)
        od[i + 2] = metal ? 255 : 0;           // metalness (blue)
        od[i + 3] = 255;
      }
    }
    const nc = document.createElement('canvas'); nc.width = nc.height = s; nc.getContext('2d').putImageData(nImg, 0, 0);
    const oc = document.createElement('canvas'); oc.width = oc.height = s; oc.getContext('2d').putImageData(oImg, 0, 0);
    const map = this._texture(P.c.canvas, true);
    const normalMap = this._texture(nc, false);
    const orm = this._texture(oc, false);
    return { map, normalMap, roughnessMap: orm, aoMap: orm, metalnessMap: metal ? orm : null };
  },
  // Single internal textures used by the renderer part (sea normals, foam, caustics, cloud puffs, ...).
  sprite(kind, size = 512) {
    const key = kind + '|' + size;
    const hit = this._sprites.get(key);
    if (hit) return hit;
    const fn = Tex.sprites[kind];
    if (!fn) throw new Error('unknown sprite ' + kind);
    const t = fn(size);
    t.needsUpdate = true;
    this._sprites.set(key, t);
    return t;
  },
  dispose() {
    for (const set of this._cache.values()) for (const t of [set.map, set.normalMap, set.roughnessMap]) t && t.dispose();
    for (const t of this._sprites.values()) t.dispose();
    this._cache.clear(); this._sprites.clear();
  },
};

// ─── texture painters: paint colour into P.c, height (grey) into P.h, roughness (grey) into P.r ───
Tex.painters = {
  grass(P) {
    const { c, h, r, size: s, rnd } = P;
    P.fill(c, P.css(P.col));
    P.noise(c, { base: 3, octaves: 5, alpha: 0.5 });
    P.noise(h, { base: 4, octaves: 5, op: 'source-over', alpha: 0.6 });
    const n = Math.floor(2400 * P.scale * (s / 1024));
    for (let i = 0; i < n; i++) {
      const x = rnd.next() * s, y = rnd.next() * s, len = s * (0.012 + rnd.next() * 0.03);
      const a = -Math.PI / 2 + (rnd.next() - 0.5) * 1.3, w = Math.max(1, s * 0.0022);
      const light = rnd.next() < 0.5;
      const style = light ? P.css(P.col, 0.08 + rnd.next() * 0.12, 0.05) : P.css(P.col2, -rnd.next() * 0.1);
      P.line(c, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, w, style);
      P.line(h, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, w, light ? '#c0c0c0' : '#585858');
    }
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.55, seed: 1 });
    P.fill(r, P.gray(0.9)); P.noise(r, { base: 2, octaves: 3, alpha: 0.3, seed: 2 });
  },
  dirt(P) {
    const { c, h, r, size: s, rnd } = P;
    P.fill(c, P.css(P.col));
    P.noise(c, { base: 2, octaves: 6, alpha: 0.55 });
    P.noise(h, { base: 3, octaves: 6, op: 'source-over', alpha: 0.7 });
    P.grain(c, 0.3); P.grain(h, 0.5, 4);
    const n = Math.floor(260 * P.scale);
    for (let i = 0; i < n; i++) {
      const x = rnd.next() * s, y = rnd.next() * s, rr = s * (0.004 + rnd.next() * 0.012), rot = rnd.next() * Math.PI;
      const dl = (rnd.next() - 0.4) * 0.2;
      P.radial(c, x, y, rr, [[0, P.css(P.col2, dl + 0.12)], [0.7, P.css(P.col2, dl)], [1, P.css(P.col2, dl - 0.1)]], 1, 0.75, rot);
      P.radial(h, x, y, rr, [[0, '#d0d0d0'], [0.8, '#909090'], [1, '#606060']], 1, 0.75, rot);
      P.radial(r, x, y, rr, [[0, P.gray(0.7)], [1, P.gray(0.88)]], 1, 0.75, rot);
    }
    for (let i = 0; i < 4 * P.scale; i++) {
      const pts = []; let x = rnd.next() * s, y = rnd.next() * s;
      for (let k = 0; k < 10; k++) { pts.push([x, y]); x += (rnd.next() - 0.5) * s * 0.08; y += (rnd.next() - 0.5) * s * 0.08; }
      P.poly(c, pts, Math.max(1, s * 0.002), P.css(P.col2, -0.15)); P.poly(h, pts, Math.max(1, s * 0.002), '#303030');
    }
  },
  rock(P) {
    const { c, h, r, res } = P;
    const C = P.cells(5);
    P.fill(c, P.css(P.col));
    const shade = TexKit.gray(res, (u, v, i) => { const e = M.clamp01((C.f2[i] - C.f1[i]) * 3.5); return 0.35 + 0.5 * P.cellRnd(C.id[i]) * e + 0.15 * e; });
    P.layer(c, shade, 'overlay', 0.9);
    P.layer(h, shade, 'source-over', 1);
    P.noise(c, { base: 6, octaves: 5, alpha: 0.45, turb: true });
    P.noise(h, { base: 6, octaves: 5, alpha: 0.45, turb: true, op: 'overlay' });
    const cracks = TexKit.gray(res, (u, v, i) => 1 - M.clamp01((C.f2[i] - C.f1[i]) * 6));
    P.layer(c, cracks, 'multiply', 0.55);
    P.layer(h, cracks, 'multiply', 0.9);
    P.fill(r, P.gray(0.78)); P.layer(r, cracks, 'screen', 0.4);
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.4, seed: 1 });
  },
  wood(P) {
    const { c, h, r, size: s, rnd } = P;
    P.fill(c, P.css(P.col));
    const rings = Math.floor(28 * P.scale);
    for (let i = 0; i < rings; i++) {
      const y = (i + 0.5) * (s / rings), w = s * (0.0015 + rnd.next() * 0.003), amp = s * 0.006 * (0.5 + rnd.next());
      P.wave(c, y, amp, 1 + (i % 3), rnd.next() * M.TAU, w, P.css(P.col2, -0.05 + rnd.next() * 0.1, 0, 0));
      P.wave(h, y, amp, 1 + (i % 3), 0, w, '#505050');
    }
    for (let i = 0; i < 2 * P.scale; i++) {
      const x = rnd.next() * s, y = rnd.next() * s, rr = s * (0.02 + rnd.next() * 0.03);
      for (let k = 5; k >= 0; k--) { const t = k / 5; P.ellipse(c, x, y, rr * (0.3 + t * 0.7), rr * (0.2 + t * 0.5), 0.2, P.css(P.col2, (k % 2 ? 0.02 : -0.12) - 0.05 * (1 - t))); }
      P.radial(h, x, y, rr, [[0, '#505050'], [0.5, '#9a9a9a'], [1, '#808080']], 1, 0.7, 0.2);
    }
    P.noise(c, { base: 2, octaves: 5, alpha: 0.35 });
    P.grain(c, 0.2); P.grain(h, 0.35, 4);
    P.fill(r, P.gray(0.55)); P.noise(r, { base: 3, octaves: 3, alpha: 0.35, seed: 2 });
  },
  planks(P) {
    const { c, h, r, size: s, rnd } = P;
    const n = Math.max(2, Math.round(4 * P.scale)), pw = s / n;
    P.fill(h, '#8c8c8c'); P.fill(r, P.gray(0.6));
    for (let i = 0; i < n; i++) {
      const y0 = i * pw, dl = (rnd.next() - 0.5) * 0.12, ds = (rnd.next() - 0.5) * 0.08;
      c.fillStyle = P.css(P.col, dl, ds); c.fillRect(0, y0, s, pw);
      const rings = 7;
      for (let k = 0; k < rings; k++) {
        const y = y0 + (k + 0.5) * (pw / rings), w = Math.max(1, s * (0.0012 + rnd.next() * 0.002)), amp = s * 0.004 * rnd.next();
        c.save(); c.beginPath(); c.rect(0, y0, s, pw); c.clip();
        P.wave(c, y, amp, 1 + (k % 2), rnd.next() * M.TAU, w, P.css(P.col2, dl + rnd.next() * 0.08));
        c.restore();
        h.save(); h.beginPath(); h.rect(0, y0, s, pw); h.clip(); P.wave(h, y, amp, 1 + (k % 2), 0, w, '#6a6a6a'); h.restore();
      }
      // gap + bevel between planks
      const g = Math.max(2, s * 0.006);
      c.fillStyle = P.css(P.col2, -0.25); c.fillRect(0, y0 - g / 2, s, g); c.fillRect(0, y0 - g / 2 + s, s, g);
      h.fillStyle = '#202020'; h.fillRect(0, y0 - g / 2, s, g);
      const bevel = h.createLinearGradient(0, y0 + g / 2, 0, y0 + g * 3); bevel.addColorStop(0, '#404040'); bevel.addColorStop(1, '#8c8c8c');
      h.fillStyle = bevel; h.fillRect(0, y0 + g / 2, s, g * 2.5);
      r.fillStyle = P.gray(0.95); r.fillRect(0, y0 - g / 2, s, g);
      // nails
      for (const nx of [s * 0.08, s * 0.92]) {
        const ny = y0 + pw / 2;
        P.radial(c, nx, ny, s * 0.009, [[0, '#d8dde6'], [0.6, '#8a9099'], [1, P.css(P.col2, -0.3)]]);
        P.radial(h, nx, ny, s * 0.009, [[0, '#c0c0c0'], [0.6, '#a0a0a0'], [1, '#606060']]);
        P.circle(r, nx, ny, s * 0.008, P.gray(0.35));
      }
    }
    P.noise(c, { base: 2, octaves: 4, alpha: 0.3 }); P.grain(c, 0.2); P.grain(h, 0.3, 4);
  },
  bricks(P) {
    const { c, h, r, size: s, rnd } = P;
    const rows = Math.max(2, Math.round(8 * P.scale)), cols = Math.max(1, Math.round(4 * P.scale));
    const bh = s / rows, bw = s / cols, g = Math.max(2, s * 0.012);
    P.fill(c, P.css(P.col2)); P.fill(h, '#404040'); P.fill(r, P.gray(0.95));
    P.grain(c, 0.35);
    for (let j = 0; j < rows; j++) {
      const off = (j % 2) * bw / 2;
      for (let i = -1; i <= cols; i++) {
        const x = i * bw + off + g / 2, y = j * bh + g / 2;
        if (x > s || x + bw < 0) continue;
        const dl = (rnd.next() - 0.5) * 0.16, dh = (rnd.next() - 0.5) * 0.03;
        P.rrect(c, x, y, bw - g, bh - g, g, P.css(P.col, dl, 0, dh));
        const grad = h.createLinearGradient(x, y, x + bw, y + bh); grad.addColorStop(0, '#dcdcdc'); grad.addColorStop(1, '#b4b4b4');
        P.rrect(h, x, y, bw - g, bh - g, g, grad);
        P.rrect(r, x, y, bw - g, bh - g, g, P.gray(0.78 + rnd.next() * 0.1));
      }
    }
    P.noise(c, { base: 3, octaves: 5, alpha: 0.35, turb: true }); P.grain(c, 0.25, 5); P.grain(h, 0.4, 4);
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.4, seed: 1 });
  },
  metal(P) {
    const { c, h, r, size: s, rnd } = P;
    P.fill(c, P.css(P.col)); P.fill(r, P.gray(0.35));
    P.noise(c, { base: 2, octaves: 4, alpha: 0.25 }); P.noise(r, { base: 3, octaves: 4, alpha: 0.35 });
    for (let i = 0; i < 90 * P.scale; i++) {
      const x = rnd.next() * s, y = rnd.next() * s, a = rnd.next() * Math.PI, len = s * (0.02 + rnd.next() * 0.08);
      P.line(c, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 1, P.css(P.col, 0.12 + rnd.next() * 0.1), 'butt');
      P.line(r, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 1, P.gray(0.6), 'butt');
    }
    const n = Math.max(1, Math.round(2 * P.scale)), cell = s / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x0 = i * cell, y0 = j * cell, m = cell * 0.08, rr = cell * 0.035;
      // panel seam
      c.strokeStyle = P.css(P.col2, -0.2); c.lineWidth = Math.max(1, s * 0.003); c.strokeRect(x0 + m / 2, y0 + m / 2, cell - m, cell - m);
      h.strokeStyle = '#484848'; h.lineWidth = Math.max(1, s * 0.003); h.strokeRect(x0 + m / 2, y0 + m / 2, cell - m, cell - m);
      for (const [rx, ry] of [[x0 + m, y0 + m], [x0 + cell - m, y0 + m], [x0 + m, y0 + cell - m], [x0 + cell - m, y0 + cell - m]]) {
        P.radial(c, rx, ry, rr, [[0, P.css(P.col, 0.25)], [0.5, P.css(P.col, 0.05)], [1, P.css(P.col2, -0.2)]]);
        P.radial(h, rx, ry, rr, [[0, '#e0e0e0'], [0.7, '#b0b0b0'], [1, '#606060']]);
      }
    }
  },
  brushed(P) {
    const { c, h, r, size: s, rnd } = P;
    P.fill(c, P.css(P.col)); P.fill(r, P.gray(0.28));
    for (let i = 0; i < 1400 * P.scale * (s / 1024); i++) {
      const y = rnd.next() * s, x = rnd.next() * s, len = s * (0.05 + rnd.next() * 0.4), dl = (rnd.next() - 0.5) * 0.2;
      P.line(c, x, y, x + len, y, 1, P.css(P.col, dl), 'butt');
      P.line(h, x, y, x + len, y, 1, dl > 0 ? '#8c8c8c' : '#747474', 'butt');
      P.line(r, x, y, x + len, y, 1, P.gray(0.28 + dl * 0.5), 'butt');
    }
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.35, seed: 1 });
  },
  scales(P) { Tex.painters._scales(P, false); },
  scalesGold(P) { Tex.painters._scales(P, true); },
  _scales(P, gold) {
    const { c, h, r, size: s, rnd } = P;
    const rows = Math.max(3, Math.round(8 * P.scale)), sh = s / rows, sw = sh * 1.15, cols = Math.ceil(s / sw) + 1;
    P.fill(c, P.css(P.col2)); P.fill(r, P.gray(gold ? 0.3 : 0.4)); P.fill(h, '#404040');
    for (let j = rows; j >= -1; j--) {
      const off = (j % 2) * sw / 2;
      for (let i = -1; i <= cols; i++) {
        const x = i * sw + off, y = j * sh + sh;
        const dl = (rnd.next() - 0.5) * 0.14, dh = (rnd.next() - 0.5) * 0.04;
        P.radial(c, x, y, sh * 1.1, [[0, P.css(P.col, dl + 0.15, 0, dh)], [0.55, P.css(P.col, dl, 0, dh)], [0.9, P.css(P.col2, dl - 0.1)], [1, P.css(P.col2, dl - 0.3)]], sw / (sh * 1.1) * 0.52, 1);
        P.radial(h, x, y, sh * 1.1, [[0, '#d8d8d8'], [0.75, '#a8a8a8'], [0.95, '#707070'], [1, '#303030']], sw / (sh * 1.1) * 0.52, 1);
        P.radial(r, x, y, sh * 1.1, [[0, P.gray(gold ? 0.25 : 0.3)], [0.8, P.gray(gold ? 0.35 : 0.45)], [1, P.gray(0.7)]], sw / (sh * 1.1) * 0.52, 1);
      }
    }
    P.grain(c, 0.12);
  },
  fabric(P) {
    const { c, h, r, size: s } = P;
    const tile = document.createElement('canvas'); tile.width = tile.height = 8;
    const t = tile.getContext('2d');
    t.fillStyle = P.css(P.col); t.fillRect(0, 0, 8, 8);
    t.fillStyle = P.css(P.col, 0.08); t.fillRect(0, 0, 4, 4); t.fillRect(4, 4, 4, 4);
    t.fillStyle = P.css(P.col2, -0.05); t.fillRect(1, 5, 2, 2); t.fillRect(5, 1, 2, 2);
    const per = Math.max(4, Math.round(s / (80 * P.scale)));
    c.save(); c.imageSmoothingEnabled = false; const pat = c.createPattern(tile, 'repeat'); c.fillStyle = pat; c.scale(per / 8, per / 8); c.fillRect(0, 0, s, s); c.restore();
    const ht = document.createElement('canvas'); ht.width = ht.height = 8; const hc = ht.getContext('2d');
    hc.fillStyle = '#606060'; hc.fillRect(0, 0, 8, 8); hc.fillStyle = '#a8a8a8'; hc.fillRect(0, 0, 4, 4); hc.fillRect(4, 4, 4, 4);
    h.save(); const hp = h.createPattern(ht, 'repeat'); h.fillStyle = hp; h.scale(per / 8, per / 8); h.fillRect(0, 0, s, s); h.restore();
    P.noise(c, { base: 2, octaves: 4, alpha: 0.35, op: 'soft-light' }); P.grain(c, 0.2);
    P.fill(r, P.gray(0.92)); P.noise(r, { base: 3, octaves: 3, alpha: 0.2 });
  },
  leaves(P) {
    const { c, h, r, size: s, rnd } = P;
    P.fill(c, P.css(P.col2, -0.15)); P.fill(h, '#404040'); P.fill(r, P.gray(0.6));
    const n = Math.floor(140 * P.scale);
    for (let i = 0; i < n; i++) {
      const x = rnd.next() * s, y = rnd.next() * s, rl = s * (0.05 + rnd.next() * 0.05), rw = rl * (0.4 + rnd.next() * 0.2), rot = rnd.next() * Math.PI;
      const col = rnd.next() < 0.5 ? P.col : P.col2, dl = (rnd.next() - 0.5) * 0.16;
      P.radial(c, x, y, rl, [[0, P.css(col, dl + 0.1)], [0.8, P.css(col, dl)], [1, P.css(col, dl - 0.2)]], 1, rw / rl, rot);
      P.radial(h, x, y, rl, [[0, '#c8c8c8'], [0.85, '#a0a0a0'], [1, '#505050']], 1, rw / rl, rot);
      P.radial(r, x, y, rl, [[0, P.gray(0.5)], [1, P.gray(0.65)]], 1, rw / rl, rot);
      // vein
      const dx = Math.cos(rot) * rl * 0.9, dy = Math.sin(rot) * rl * 0.9;
      P.line(c, x - dx, y - dy, x + dx, y + dy, Math.max(1, s * 0.0015), P.css(col, dl + 0.18));
      P.line(h, x - dx, y - dy, x + dx, y + dy, Math.max(1, s * 0.0015), '#707070');
    }
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.4, seed: 1 });
  },
  sand(P) {
    const { c, h, r, res } = P;
    P.fill(c, P.css(P.col));
    const ripples = TexKit.gray(res, (u, v) => 0.5 + 0.5 * Math.sin(M.TAU * (v * 9 * P.scale + 0.12 * Math.sin(M.TAU * u * 2) + 0.05 * Math.sin(M.TAU * u * 5))));
    P.layer(c, ripples, 'overlay', 0.35); P.layer(h, ripples, 'source-over', 0.7);
    P.noise(c, { base: 2, octaves: 5, alpha: 0.3 }); P.grain(c, 0.45); P.grain(h, 0.5, 4);
    P.fill(r, P.gray(0.92)); P.grain(r, 0.3, 5);
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.35, seed: 1 });
  },
  candy(P) {
    const { c, h, r, res } = P;
    const k = Math.max(2, Math.round(6 * P.scale));
    // canvases hold sRGB bytes: convert the (linear) THREE colours first
    const a = P.col.clone().convertLinearToSRGB(), b = P.col2.clone().convertLinearToSRGB();
    const img = TexKit.rgba(res, (u, v, i, out) => {
      const t = ((u + v) * k + 0.08 * Math.sin(M.TAU * v * 2)) % 1;
      const band = M.smoothstep(0.42, 0.5, Math.abs(t - 0.5));
      out[0] = M.lerp(a.r, b.r, band); out[1] = M.lerp(a.g, b.g, band); out[2] = M.lerp(a.b, b.b, band); out[3] = 1;
    });
    P.layer(c, img, 'source-over', 1);
    const bumps = TexKit.gray(res, (u, v) => 0.5 + 0.5 * Math.sin(M.TAU * ((u + v) * k + 0.08 * Math.sin(M.TAU * v * 2))));
    P.layer(h, bumps, 'source-over', 0.5);
    P.fill(r, P.gray(0.15)); P.noise(r, { base: 2, octaves: 2, alpha: 0.1 });
  },
  tiles(P) {
    const { c, h, r, size: s, rnd } = P;
    const n = Math.max(2, Math.round(4 * P.scale)), tw = s / n, g = Math.max(2, s * 0.01);
    P.fill(c, P.css(P.col2, -0.15)); P.fill(h, '#303030'); P.fill(r, P.gray(0.9));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i * tw + g / 2, y = j * tw + g / 2, dl = (rnd.next() - 0.5) * 0.1, dh = (rnd.next() - 0.5) * 0.03;
      P.rrect(c, x, y, tw - g, tw - g, g, P.css(P.col, dl, 0, dh));
      const grad = c.createRadialGradient(x + tw * 0.3, y + tw * 0.3, 0, x + tw * 0.3, y + tw * 0.3, tw * 0.9);
      grad.addColorStop(0, 'rgba(255,255,255,0.18)'); grad.addColorStop(1, 'rgba(0,0,0,0.12)');
      P.rrect(c, x, y, tw - g, tw - g, g, grad);
      const hg = h.createLinearGradient(x, y, x, y + tw); hg.addColorStop(0, '#d0d0d0'); hg.addColorStop(1, '#c0c0c0');
      P.rrect(h, x, y, tw - g, tw - g, g, hg);
      P.rrect(r, x, y, tw - g, tw - g, g, P.gray(0.18 + rnd.next() * 0.06));
    }
    P.grain(c, 0.08);
  },
  checker(P) {
    const { c, h, r, size: s } = P;
    const n = Math.max(2, Math.round(8 * P.scale)), tw = s / n;
    P.fill(c, P.css(P.col)); P.fill(h, '#808080'); P.fill(r, P.gray(0.3));
    c.fillStyle = P.css(P.col2); h.fillStyle = '#8a8a8a';
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if ((i + j) % 2) { c.fillRect(i * tw, j * tw, tw, tw); h.fillRect(i * tw, j * tw, tw, tw); }
    P.grain(c, 0.08); P.noise(r, { base: 2, octaves: 2, alpha: 0.15 });
  },
  noise(P) {
    const { c, h, r } = P;
    P.fill(c, P.css(P.col)); P.noise(c, { base: 3, octaves: 6, alpha: 0.7 }); P.noise(h, { base: 3, octaves: 6, op: 'source-over', alpha: 0.8 });
    P.fill(r, P.gray(0.6)); P.noise(r, { base: 3, octaves: 3, alpha: 0.3 });
  },
  stripes(P) {
    const { c, h, r, size: s } = P;
    const n = Math.max(2, Math.round(6 * P.scale)), sh = s / n;
    P.fill(c, P.css(P.col)); P.fill(h, '#808080'); P.fill(r, P.gray(0.4));
    for (let j = 0; j < n; j += 2) { c.fillStyle = P.css(P.col2); c.fillRect(0, j * sh, s, sh); h.fillStyle = '#8c8c8c'; h.fillRect(0, j * sh, s, sh); }
    P.grain(c, 0.08);
  },
  dots(P) {
    const { c, h, r, size: s } = P;
    const n = Math.max(2, Math.round(5 * P.scale)), cell = s / n, rr = cell * 0.22;
    P.fill(c, P.css(P.col)); P.fill(h, '#707070'); P.fill(r, P.gray(0.4));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5 + (j % 2) * 0.5) * cell, y = (j + 0.5) * cell;
      P.radial(c, x, y, rr, [[0, P.css(P.col2, 0.08)], [0.8, P.css(P.col2)], [1, P.css(P.col2, -0.1)]]);
      P.radial(h, x, y, rr, [[0, '#d8d8d8'], [0.7, '#c0c0c0'], [1, '#707070']]);
      P.circle(r, x, y, rr, P.gray(0.3));
    }
    P.grain(c, 0.08);
  },
  clouds(P) {
    const { c, h, r } = P;
    P.fill(c, P.css(P.col2));
    const puff = TexKit.fbm(P.res, P.seed, { base: 2, octaves: 6, contrast: 2.4 });
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.95; c.drawImage(puff, 0, 0, P.size, P.size); c.restore();
    c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = P.css(P.col); c.globalAlpha = 0.35; c.fillRect(0, 0, P.size, P.size); c.restore();
    P.layer(h, puff, 'source-over', 1);
    P.fill(r, P.gray(1));
  },
  coral(P) {
    const { c, h, r, res, rnd, size: s } = P;
    const C = P.cells(9);
    P.fill(c, P.css(P.col));
    const dome = TexKit.gray(res, (u, v, i) => 0.25 + 0.75 * Math.pow(1 - M.clamp01(C.f1[i]), 1.5) * (0.7 + 0.3 * P.cellRnd(C.id[i])));
    P.layer(h, dome, 'source-over', 1);
    const tint = TexKit.gray(res, (u, v, i) => 0.3 + 0.5 * P.cellRnd(C.id[i], 1) + 0.2 * (1 - M.clamp01(C.f1[i])));
    P.layer(c, tint, 'overlay', 0.7);
    for (let i = 0; i < 400 * P.scale; i++) { const x = rnd.next() * s, y = rnd.next() * s, rr = s * (0.002 + rnd.next() * 0.004); P.circle(c, x, y, rr, P.css(P.col2, -0.2)); P.circle(h, x, y, rr, '#303030'); }
    P.fill(r, P.gray(0.7)); P.layer(r, dome, 'overlay', 0.3);
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.4, seed: 1 });
  },
  ice(P) {
    const { c, h, r, size: s, rnd } = P;
    P.fill(c, P.css(P.col)); P.fill(r, P.gray(0.14));
    P.noise(c, { base: 2, octaves: 5, op: 'soft-light', alpha: 0.5 });
    const frost = TexKit.fbm(P.res, P.seed + 11, { base: 3, octaves: 5, contrast: 2.6 });
    c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.25; c.drawImage(frost, 0, 0, s, s); c.restore();
    P.layer(r, frost, 'screen', 0.35);
    for (let i = 0; i < 9 * P.scale; i++) {
      const pts = []; let x = rnd.next() * s, y = rnd.next() * s, a = rnd.next() * M.TAU;
      for (let k = 0; k < 8; k++) { pts.push([x, y]); a += (rnd.next() - 0.5) * 1.2; const d = s * (0.02 + rnd.next() * 0.05); x += Math.cos(a) * d; y += Math.sin(a) * d; }
      P.poly(c, pts, Math.max(2, s * 0.006), 'rgba(255,255,255,0.35)'); P.poly(c, pts, 1, 'rgba(255,255,255,0.9)');
      P.poly(h, pts, Math.max(2, s * 0.005), '#5a5a5a'); P.poly(h, pts, 1, '#9a9a9a');
      P.poly(r, pts, Math.max(2, s * 0.006), P.gray(0.4));
    }
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.3, seed: 1 });
  },
  crystal(P) {
    const { c, h, r, res } = P;
    const C = P.cells(4);
    P.fill(c, P.css(P.col));
    const facets = TexKit.gray(res, (u, v, i) => 0.3 + 0.6 * P.cellRnd(C.id[i]));
    P.layer(c, facets, 'overlay', 0.8);
    const pyr = TexKit.gray(res, (u, v, i) => 1 - M.clamp01(C.f1[i] * 1.2));
    P.layer(h, pyr, 'source-over', 1);
    const edges = TexKit.gray(res, (u, v, i) => 1 - M.clamp01((C.f2[i] - C.f1[i]) * 10));
    P.layer(c, edges, 'screen', 0.6);
    P.fill(r, P.gray(0.08)); P.layer(r, edges, 'screen', 0.25);
  },
  carpet(P) {
    const { c, h, r, size: s } = P;
    P.fill(c, P.css(P.col));
    const n = Math.max(2, Math.round(4 * P.scale)), cell = s / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * cell, y = (j + 0.5) * cell;
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = P.css(P.col2, 0.02); c.fillRect(-cell * 0.22, -cell * 0.22, cell * 0.44, cell * 0.44);
      c.fillStyle = P.css(P.col, 0.08); c.fillRect(-cell * 0.1, -cell * 0.1, cell * 0.2, cell * 0.2); c.restore();
    }
    P.grain(c, 0.5); P.grain(c, 0.35, 6); P.grain(h, 0.7, 4); P.grain(h, 0.5, 7);
    P.fill(r, P.gray(1));
  },
  marble(P) {
    const { c, h, r, res } = P;
    P.fill(c, P.css(P.col));
    const warp = new TexNoise(P.seed + 5, 4), warp2 = new TexNoise(P.seed + 9, 8);
    const veins = TexKit.gray(res, (u, v) => {
      const w = warp.at(u * 4, v * 4) * 0.8 + warp2.at(u * 8, v * 8) * 0.3;
      const t = Math.sin(M.TAU * (u * 2 * P.scale + v * 0.5 + w * 1.4));
      return Math.pow(1 - Math.abs(t), 9);
    });
    // vein colour masked by the vein intensity
    const masked = document.createElement('canvas'); masked.width = masked.height = res;
    const mc = masked.getContext('2d');
    mc.fillStyle = P.css(P.col2); mc.fillRect(0, 0, res, res);
    mc.globalCompositeOperation = 'destination-in'; mc.drawImage(veins, 0, 0);
    P.layer(c, masked, 'source-over', 0.8);
    P.noise(c, { base: 2, octaves: 5, op: 'soft-light', alpha: 0.35 });
    P.layer(h, veins, 'multiply', 0.25);
    P.fill(r, P.gray(0.15)); P.layer(r, veins, 'screen', 0.2);
  },
  wall(P) {
    const { c, h, r, size: s, rnd } = P;
    P.fill(c, P.css(P.col));
    P.noise(c, { base: 4, octaves: 5, alpha: 0.3, op: 'soft-light' }); P.grain(c, 0.3); P.grain(h, 0.5, 4);
    P.noise(h, { base: 3, octaves: 4, alpha: 0.4 });
    for (let i = 0; i < 3 * P.scale; i++) {
      const pts = []; let x = rnd.next() * s, y = rnd.next() * s, a = rnd.next() * M.TAU;
      for (let k = 0; k < 12; k++) { pts.push([x, y]); a += (rnd.next() - 0.5) * 0.9; const d = s * (0.02 + rnd.next() * 0.04); x += Math.cos(a) * d; y += Math.sin(a) * d; }
      P.poly(c, pts, Math.max(1, s * 0.0015), P.css(P.col2, -0.25)); P.poly(h, pts, Math.max(1, s * 0.0015), '#404040');
    }
    P.fill(r, P.gray(0.85)); P.grain(r, 0.2, 5);
    P.noise(c, { base: 1, octaves: 2, op: 'soft-light', alpha: 0.35, seed: 1 });
  },
};

// ─── internal single textures (renderer helpers) ───
Tex.sprites = {
  // tangent-space normal map of layered waves (for the sea)
  waves(size) {
    const res = Math.min(size, 512);
    const n1 = new TexNoise(101, 8), n2 = new TexNoise(202, 16);
    const hgt = new Float32Array(res * res);
    for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
      const u = x / res, v = y / res;
      let s = 0;
      s += Math.sin(M.TAU * (u * 3 + v * 1 + 0.15 * n1.at(u * 8, v * 8))) * 0.5;
      s += Math.sin(M.TAU * (u * -2 + v * 4 + 0.1 * n2.at(u * 16, v * 16))) * 0.3;
      s += Math.sin(M.TAU * (u * 7 + v * 5)) * 0.12;
      s += (n2.at(u * 16, v * 16) - 0.5) * 0.6;
      hgt[y * res + x] = s;
    }
    const c = document.createElement('canvas'); c.width = c.height = res; const ctx = c.getContext('2d');
    const img = ctx.createImageData(res, res), d = img.data, k = 2.2;
    const H = (x, y) => hgt[((y + res) % res) * res + ((x + res) % res)];
    for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
      const gx = (H(x + 1, y) - H(x - 1, y)) * k, gy = (H(x, y + 1) - H(x, y - 1)) * k;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1), i = (y * res + x) * 4;
      d[i] = (-gx * inv * 0.5 + 0.5) * 255; d[i + 1] = (gy * inv * 0.5 + 0.5) * 255; d[i + 2] = (inv * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return Tex._texture(c, false);
  },
  foam(size) {
    const res = Math.min(size, 512);
    const c = TexKit.fbm(res, 303, { base: 6, octaves: 5, contrast: 2.2, turb: true });
    return Tex._texture(c, false);
  },
  // bright web lines (voronoi edges) for projected caustics
  caustics(size) {
    const res = Math.min(size, 512);
    const C = TexKit.cells(res, 404, 7);
    const c = TexKit.gray(res, (u, v, i) => Math.pow(1 - M.clamp01((C.f2[i] - C.f1[i]) * 2.2), 3));
    return Tex._texture(c, false);
  },
  // soft fluffy puff with alpha, for billboard clouds
  puff(size) {
    const res = Math.min(size, 256);
    const noise = new TexNoise(505, 6), noise2 = new TexNoise(606, 12);
    const c = TexKit.rgba(res, (u, v, i, out) => {
      const dx = u - 0.5, dy = v - 0.5;
      const ang = Math.atan2(dy, dx), rr = Math.hypot(dx, dy) * 2;
      const wob = 0.72 + 0.28 * noise.at(Math.cos(ang) * 2 + 3, Math.sin(ang) * 2 + 3) + 0.1 * (noise2.at(u * 12, v * 12) - 0.5);
      const a = M.clamp01(1 - rr / wob);
      const alpha = a * a * (3 - 2 * a);
      const shade = 0.85 + 0.15 * noise2.at(u * 12 + 3, v * 12 + 7);
      out[0] = shade; out[1] = shade; out[2] = shade; out[3] = alpha;
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  },
  // soft dark disc with alpha (blob contact shadow)
  blob(size) {
    const res = Math.min(size, 128);
    const c = TexKit.rgba(res, (u, v, i, out) => { const r = Math.hypot(u - 0.5, v - 0.5) * 2; const a = 1 - M.smoothstep(0.35, 1, r); out[0] = out[1] = out[2] = 0; out[3] = a; });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  },
};

// ─── Mat: PBR material factories (quality aware) ───
const AW_PHYSICAL_ONLY = ['clearcoat', 'clearcoatRoughness', 'sheen', 'sheenColor', 'sheenRoughness', 'transmission', 'thickness', 'ior', 'attenuationColor', 'attenuationDistance', 'iridescence', 'iridescenceIOR', 'iridescenceThicknessRange', 'anisotropy', 'anisotropyRotation', 'specularIntensity', 'specularColor', 'dispersion'];
const AW_LEVEL_NAMES = ['ultra', 'high', 'fast'];

const Mat = {
  level: AW_LEVEL_NAMES.includes(QS.get('gfx')) ? QS.get('gfx') : 'high',
  gfx: null,
  _pending: [],
  _all: new window.Set(),
  cfg() { return CONFIG.render[this.level] || CONFIG.render.fast; },
  get fast() { return this.level === 'fast'; },
  // transmission allowed? 2 = everywhere, 1 = hero objects only, 0 = never
  transmits(hero) { const t = this.cfg().transmission; return t >= 2 || (t >= 1 && !!hero); },
  color(c) { return c instanceof THREE.Color ? c.clone() : new THREE.Color(c === undefined ? 0xffffff : c); },
  // register a material with the renderer (CSM + fog/caustics hooks); safe before Gfx exists
  register(m) {
    this._all.add(m);
    if (this.gfx) this.gfx.setupMaterial(m); else this._pending.push(m);
    return m;
  },
  flushPending(gfx) { this.gfx = gfx; const p = this._pending; this._pending = []; for (const m of p) gfx.setupMaterial(m); },
  // MeshPhysicalMaterial on ultra/high (and for hero objects), MeshStandardMaterial otherwise
  physical(props, hero = false) {
    let m;
    if (this.fast && !hero) {
      const p = Object.assign({}, props);
      for (const k of AW_PHYSICAL_ONLY) delete p[k];
      m = new THREE.MeshStandardMaterial(p);
    } else m = new THREE.MeshPhysicalMaterial(props);
    return this.register(m);
  },
  standard(props) { return this.register(new THREE.MeshStandardMaterial(props)); },
  // transmission or a clean transparent fallback, shared by jelly/glass/ice/crystal/bubble
  _transmissive(color, o, base, fallbackOpacity) {
    const props = Object.assign({ color: this.color(color), roughness: 0.1, metalness: 0, envMapIntensity: 1 }, base, o.props || {});
    if (this.transmits(o.hero)) {
      // the absorption colour carries the tint; keep the surface colour light so thick objects stay bright
      const tint = this.color(o.attenuation ?? color);
      props.color = this.color(color).lerp(new THREE.Color(0xffffff), o.lighten ?? 0.45);
      Object.assign(props, { transmission: o.transmission ?? 1, thickness: o.thickness ?? 1, ior: o.ior ?? 1.4, attenuationColor: tint, attenuationDistance: o.attenuationDistance ?? 2.5, transparent: false, opacity: 1 });
      return this.physical(props, true);
    }
    for (const k of ['transmission', 'thickness', 'ior', 'attenuationColor', 'attenuationDistance']) delete props[k];
    Object.assign(props, { transparent: true, opacity: o.opacity ?? fallbackOpacity, depthWrite: false, transmission: 0 });
    const m = this.physical(props, false);
    m.transmission = 0;
    return m;
  },
  plastic(color, o = {}) {
    return this.physical({ color: this.color(color), roughness: o.rough ?? 0.35, metalness: o.metalness ?? 0, clearcoat: this.fast ? 0 : (o.clearcoat ?? 1), clearcoatRoughness: 0.15, sheen: this.level === 'ultra' || o.hero ? (o.sheen ?? 0.2) : 0, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.5, emissive: this.color(o.emissive ?? 0x000000), emissiveIntensity: o.emissiveIntensity ?? 1, envMapIntensity: 1 }, o.hero);
  },
  ceramic(color = 0xffffff, o = {}) {
    return this.physical({ color: this.color(color), roughness: o.rough ?? 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.15, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.3, specularIntensity: 1, emissive: this.color(o.emissive ?? 0x000000), emissiveIntensity: o.emissiveIntensity ?? 1 }, o.hero !== false);
  },
  metal(color, o = {}) {
    const props = { color: this.color(color), roughness: o.rough ?? 0.3, metalness: 1, envMapIntensity: 1.2 };
    if (this.level === 'ultra' && o.anisotropy) { props.anisotropy = o.anisotropy; props.anisotropyRotation = o.anisotropyRotation ?? 0; }
    if (o.brushed) { const t = Tex.get(typeof o.brushed === 'string' ? o.brushed : 'brushed', { color, hero: o.hero, size: o.size }); Object.assign(props, { map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, metalnessMap: t.metalnessMap, color: new THREE.Color(0xffffff) }); }
    return this.physical(props, o.hero);
  },
  jelly(color, o = {}) {
    return this._transmissive(color, Object.assign({ thickness: 1.2, ior: 1.4, attenuationDistance: 1.2 }, o), { roughness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.2, sheen: 0.3, sheenColor: this.color(color) }, 0.75);
  },
  glass(color = 0xffffff, o = {}) {
    return this._transmissive(color, Object.assign({ thickness: 0.2, ior: 1.5, attenuationDistance: 4 }, o), { roughness: 0.05, specularIntensity: 1 }, 0.35);
  },
  ice(color = 0xcfefff, o = {}) {
    return this._transmissive(color, Object.assign({ thickness: 0.8, ior: 1.31, attenuation: 0x9fd8ff, attenuationDistance: 1.0, transmission: 0.9 }, o), { roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.3 }, 0.6);
  },
  crystal(color = 0xb07dff, o = {}) {
    const m = this._transmissive(color, Object.assign({ thickness: 0.5, ior: 1.7, attenuationDistance: 1.2, transmission: 0.7 }, o), { roughness: 0.05, iridescence: this.fast ? 0 : 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [120, 500], emissive: this.color(color), emissiveIntensity: 0.15 }, 0.6);
    return m;
  },
  bubble(color = 0xffffff, o = {}) {
    const m = this._transmissive(color, Object.assign({ thickness: 0.02, ior: 1.2, attenuationDistance: 10, transmission: 1 }, o), { roughness: 0.0, iridescence: this.fast ? 0 : 1, iridescenceIOR: 1.33, iridescenceThicknessRange: [100, 400], side: THREE.DoubleSide, specularIntensity: 1 }, 0.25);
    m.transparent = true; m.opacity = this.transmits(o.hero) ? 0.6 : (o.opacity ?? 0.25); m.depthWrite = false;
    return m;
  },
  // emissive that blooms (keep base colour dark so the bloom comes from emission)
  neon(color, intensity = 2.5, o = {}) {
    const c = this.color(color);
    return this.standard(Object.assign({ color: c.clone().multiplyScalar(0.25), emissive: c, emissiveIntensity: intensity, roughness: 0.4, metalness: 0, toneMapped: true }, o));
  },
  fabric(color, o = {}) {
    return this.physical({ color: this.color(color), roughness: o.rough ?? 0.85, metalness: 0, sheen: 1, sheenRoughness: o.sheenRoughness ?? 0.6, sheenColor: this.color(o.sheenColor ?? this.color(color).offsetHSL(0, 0, 0.2)) }, o.hero);
  },
  fur(color, o = {}) {
    return this.physical({ color: this.color(color), roughness: 1, metalness: 0, sheen: 1, sheenRoughness: 1, sheenColor: this.color(o.sheenColor ?? this.color(color).offsetHSL(0, 0, 0.25)) }, o.hero);
  },
  matte(color, o = {}) {
    return this.standard(Object.assign({ color: this.color(color), roughness: o.rough ?? 0.9, metalness: 0 }, o.props || {}));
  },
  // textured surface from Tex.get; `color` tints the painted texture (painters bake the colour, so white keeps it as painted)
  textured(kind, color, o = {}) {
    const texOpts = Object.assign({}, o.tex || {}); if (color !== undefined && color !== null) texOpts.color = color;
    if (o.color2 !== undefined) texOpts.color2 = o.color2;
    if (o.scale !== undefined) texOpts.scale = o.scale;
    texOpts.hero = o.hero; if (o.size) texOpts.size = o.size;
    const t = Tex.get(kind, texOpts);
    const rep = o.repeat ?? 1, rx = Array.isArray(rep) ? rep[0] : rep, ry = Array.isArray(rep) ? rep[1] : rep;
    const clone = (tex) => { if (!tex) return null; const c = tex.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
    const def = Tex.DEFAULTS[kind] || {};
    const metal = !!(o.metal ?? def.metal);
    const props = { color: new THREE.Color(0xffffff), map: clone(t.map), normalMap: clone(t.normalMap), normalScale: new THREE.Vector2(1, 1).multiplyScalar(o.normalScale ?? 1), roughnessMap: clone(t.roughnessMap), roughness: o.rough ?? 1, metalness: metal ? 1 : 0, aoMap: clone(t.aoMap), aoMapIntensity: o.ao ?? 0.6, envMapIntensity: 1 };
    if (metal) props.metalnessMap = props.roughnessMap;
    if (o.clearcoat) { props.clearcoat = o.clearcoat; props.clearcoatRoughness = 0.2; }
    if (o.emissive) { props.emissive = this.color(o.emissive); props.emissiveIntensity = o.emissiveIntensity ?? 1; }
    const m = this.physical(props, o.hero);
    m.userData.aw = m.userData.aw || {};
    m.userData.aw.macro = o.macro ?? 0.25;      // large-scale world-space variation against tiling
    return m;
  },
  // scrap everything (world unload / tests)
  dispose() {
    for (const m of this._all) { try { m.dispose(); } catch (e) { /* ignore */ } }
    this._all.clear(); this._pending.length = 0;
  },
};

// ─── Geo: cached geometries (identical requests share one BufferGeometry) ───
const Geo = {
  _cache: new window.Map(),
  _get(key, make) { let g = this._cache.get(key); if (!g) { g = make(); g.userData.key = key; this._cache.set(key, g); } return g; },
  rbox(w = 1, h = 1, d = 1, radius = 0.08, seg = 4) {
    const r = Math.min(radius, w / 2, h / 2, d / 2);
    return this._get(`rbox|${w}|${h}|${d}|${r}|${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, r));
  },
  box(w = 1, h = 1, d = 1) { return this._get(`box|${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)); },
  sphere(r = 0.5, seg) {
    seg = seg || (r >= 0.4 ? 48 : 24);
    return this._get(`sphere|${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(12, Math.round(seg * 2 / 3))));
  },
  cyl(rTop = 0.5, rBot = 0.5, h = 1, seg = 32, open = false) {
    return this._get(`cyl|${rTop}|${rBot}|${h}|${seg}|${open ? 1 : 0}`, () => new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open));
  },
  torus(r = 1, tube = 0.2, seg = 24, tseg = 64) { return this._get(`torus|${r}|${tube}|${seg}|${tseg}`, () => new THREE.TorusGeometry(r, tube, seg, tseg)); },
  capsule(r = 0.3, len = 0.6, seg = 16) { return this._get(`capsule|${r}|${len}|${seg}`, () => new THREE.CapsuleGeometry(r, len, Math.max(4, seg >> 1), seg * 2)); },
  cone(r = 0.5, h = 1, seg = 32) { return this._get(`cone|${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)); },
  disc(r = 1, seg = 48) { return this._get(`disc|${r}|${seg}`, () => new THREE.CircleGeometry(r, seg)); },
  ring(ri = 0.5, ro = 1, seg = 64) { return this._get(`ring|${ri}|${ro}|${seg}`, () => new THREE.RingGeometry(ri, ro, seg)); },
  plane(w = 1, h = 1, sw = 1, sh = 1) { return this._get(`plane|${w}|${h}|${sw}|${sh}`, () => new THREE.PlaneGeometry(w, h, sw, sh)); },
  dispose() { for (const g of this._cache.values()) g.dispose(); this._cache.clear(); },
};
