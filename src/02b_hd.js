// ───────────────────────────────────────────────────────────────────────────
// 02b_hd.js — HD: post-processing chain, quality levels, dynamic resolution,
//             software-GPU detection, render fallbacks, context-loss handling.
// Constructed by Gfx (gfx.hd). Level order: ultra → high → fast → plain.
// ───────────────────────────────────────────────────────────────────────────

// Scene pass: renders into a 4× MSAA half-float target and resolves into the composer buffer,
// so the rest of the chain runs on cheap single-sample targets.
class AwScenePass extends RenderPass {
  constructor(scene, camera, samples) {
    super(scene, camera);
    this.samples = samples | 0;
    this.msaa = this.samples > 0 ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.samples, depthBuffer: true, stencilBuffer: false }) : null;
    this.copyMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = texture2D(tDiffuse, vUv); }',
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.copyMat);
    this.quad.frustumCulled = false;
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setSize(w, h) { if (this.msaa) this.msaa.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer, deltaTime, maskActive) {
    if (!this.msaa) {
      super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
      this.stats = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      return;
    }
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(this.msaa);
    renderer.render(this.scene, this.camera);
    this.stats = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    this.copyMat.uniforms.tDiffuse.value = this.msaa.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.render(this.quad, this.quadCam);
    renderer.autoClear = oldAutoClear;
  }
  dispose() { if (this.msaa) this.msaa.dispose(); this.copyMat.dispose(); this.quad.geometry.dispose(); }
}

// GTAO at a fraction of the resolution; its G-buffer only sees layer 0 (world geometry, no sky/sea/particles)
class AwGtaoPass extends GTAOPass {
  constructor(scene, camera, w, h, resScale = 0.5) {
    super(scene, camera, Math.max(1, Math.round(w * resScale)), Math.max(1, Math.round(h * resScale)));
    this.resScale = resScale;
  }
  setSize(w, h) { super.setSize(Math.max(1, Math.round(w * this.resScale)), Math.max(1, Math.round(h * this.resScale))); }
  _renderOverride(renderer, material, target, clearColor, clearAlpha) {
    const cam = this.camera, mask = cam.layers.mask;
    cam.layers.mask = 1;
    try { super._renderOverride(renderer, material, target, clearColor, clearAlpha); } finally { cam.layers.mask = mask; }
  }
}

// Colour grade (LDR, after tone mapping): lift/gamma/gain, contrast, saturation, tint, vignette, underwater wobble.
const AW_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null }, uSat: { value: 1.1 }, uCon: { value: 1.05 }, uLift: { value: 0 }, uGamma: { value: 1 }, uGain: { value: 1 },
    uTint: { value: new THREE.Color(0xffffff) }, uVig: { value: 0.25 }, uWobble: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 16 / 9 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
uniform sampler2D tDiffuse; uniform float uSat, uCon, uLift, uGamma, uGain, uVig, uWobble, uTime, uAspect; uniform vec3 uTint;
varying vec2 vUv;
void main() {
  vec2 uv = vUv;
  if (uWobble > 0.0) uv += uWobble * 0.004 * vec2(sin(uv.y * 18.0 + uTime * 1.7), cos(uv.x * 16.0 + uTime * 1.3));
  vec4 c = texture2D(tDiffuse, uv);
  vec3 col = c.rgb;
  col = pow(max(col * uGain + uLift * (1.0 - col), 0.0), vec3(1.0 / max(uGamma, 1e-3)));
  col = (col - 0.5) * uCon + 0.5;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSat);
  col *= uTint;
  vec2 d = (uv - 0.5) * vec2(uAspect, 1.0) / max(uAspect, 1.0);
  col *= 1.0 - uVig * smoothstep(0.25, 0.9, dot(d, d) * 2.6);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
}`,
};

class HD {
  static get HINT() { return "In Chrome: Settings → System → turn on 'Use graphics acceleration when available', then restart Chrome."; }
  static get LEVELS() { return AW_LEVELS; }

  constructor(gfx, opts = {}) {
    this.gfx = gfx; this.renderer = gfx.renderer;
    this.listeners = [];
    this.scale = 1; this.fps = 60; this.frameMs = 0; this.dynamic = opts.dynamic !== false;
    this._clock = 0; this._lastAdjust = 0; this._lastDown = -1e9; this._lastUp = -1e9; this._backoff = 0; this._slowSince = 0; this._warm = 0; this._lastFrame = 0;
    this.composer = null; this.passes = {}; this._failNext = false; this._loggedError = false; this._depthFrames = 0;
    this.contextLost = false;
    this.reload = () => { try { location.reload(); } catch (e) { /* ignore */ } };
    this.forcegl = QS.get('forcegl') === '1';
    this.software = !!(opts.forceSoftware || gfx.gpu.software);
    this.theme = { bloom: { strength: 0.55, radius: 0.6, threshold: 0.85 }, grade: Gfx.defaultTheme().grade, ssr: false };
    this.gradeOverride = null;
    const q = QS.get('gfx');
    this.forced = ['ultra', 'high', 'fast'].includes(q) ? q : null;
    const stored = Store.get('gfx.quality', 'auto');
    this.quality = this.forced || opts.quality || (['auto', 'ultra', 'high', 'fast'].includes(stored) ? stored : 'auto');
    this.demoted = false;
    this.level = this._resolve();
    if (this.software && !this.forcegl && !this.forced) { this.demoted = true; gfx.hint = HD.HINT; }
    gfx._applyLevel(this.level);
    this._buildChain();
  }

  // ── level selection ──
  _resolve() {
    if (this.forced) return this.forced;
    if (this.software && !this.forcegl) return 'fast';
    if (this.quality !== 'auto') return this.quality;
    const remembered = Store.get('gfx.auto', null);
    if (['ultra', 'high', 'fast'].includes(remembered)) return remembered;
    return this._guess();
  }
  _guess() {
    const n = this.gfx.gpu.name || '';
    if (/Android/i.test(navigator.userAgent || '')) { // tablets: mid-range Mali/Adreno/PowerVR start on Fast and may step up after the benchmark
      return /Adreno 7|Mali-G7|Immortalis|Xclipse/i.test(n) ? 'high' : 'fast';
    }
    if (/Apple|AMD|Radeon|NVIDIA|GeForce|RTX|Quadro|Adreno 7|Mali-G7|Xclipse/i.test(n)) return 'ultra';
    return 'high';     // Intel integrated and unknown GPUs
  }
  setQuality(q) {
    if (!['auto', 'ultra', 'high', 'fast'].includes(q)) return;
    this.quality = q; Store.set('gfx.quality', q);
    this.setLevel(this._resolve(), 'user');
  }
  onQualityChange(fn) { this.listeners.push(fn); return () => { const i = this.listeners.indexOf(fn); if (i >= 0) this.listeners.splice(i, 1); }; }
  setLevel(level, reason = 'user') {
    if (!AW_LEVELS.includes(level) || level === this.level) return;
    const prev = this.level;
    this.level = level;
    this.scale = 1; this._slowSince = 0; this._lastDown = this._clock; this._lastAdjust = this._clock;
    try { this.gfx._applyLevel(level); } catch (e) { console.warn('[gfx] level change failed', e); }
    this._buildChain();
    this.resize();
    if (reason === 'slow' && this.quality === 'auto') Store.set('gfx.auto', level === 'plain' ? 'fast' : level);
    for (const fn of this.listeners.slice()) { try { fn(level, prev, reason); } catch (e) { console.error(e); } }
  }
  stepDown(reason = 'slow') {
    const i = AW_LEVELS.indexOf(this.level);
    if (i >= 0 && i < AW_LEVELS.length - 1) { this.setLevel(AW_LEVELS[i + 1], reason); return true; }
    return false;
  }
  // 2-second warm-up benchmark: renders frames, picks a level from the median frame time, remembers it
  benchmark(scene, camera, ms = 2000) {
    const r = this.renderer, gfx = this.gfx;
    scene = scene || gfx.scene; camera = camera || gfx.camera;
    return new Promise((resolve) => {
      const times = []; const t0 = performance.now(); let last = t0;
      const step = () => {
        const now = performance.now();
        try { gfx.render(Math.min(0.05, (now - last) / 1000)); } catch (e) { /* counted as slow */ }
        const after = performance.now();
        times.push(after - now); last = after;
        if (after - t0 < ms) { requestAnimationFrame(step); return; }
        times.sort((a, b) => a - b);
        const med = times[Math.floor(times.length / 2)] || 16;
        const pick = med < 9 ? 'ultra' : med < 18 ? 'high' : 'fast';
        const cur = this.level === 'plain' ? 'fast' : this.level;
        // never promote above what the heuristics allow by more than one step; always allow demotion
        const order = ['fast', 'high', 'ultra'];
        const level = order[Math.min(order.indexOf(pick), order.indexOf(cur) + 1)];
        Store.set('gfx.auto', level);
        if (this.quality === 'auto' && !this.forced && !(this.software && !this.forcegl)) this.setLevel(level, 'benchmark');
        resolve({ level, medianMs: med, frames: times.length });
      };
      requestAnimationFrame(step);
    });
  }

  // ── post chain ──
  _disposeChain() {
    const P = this.passes;
    for (const k in P) { try { if (P[k] && P[k].dispose) P[k].dispose(); } catch (e) { /* ignore */ } }
    if (this.composer) { try { this.composer.dispose(); } catch (e) { /* ignore */ } }
    this.composer = null; this.passes = {};
  }
  _buildChain() {
    this._disposeChain();
    this._depthFrames = 0;
    const level = this.level, r = this.renderer, gfx = this.gfx;
    if (level === 'plain') { this.gfx.U.depth.value = null; this.gfx.U.depthOn.value = 0; return; }
    const cfg = CONFIG.render[level];
    try {
      const size = r.getSize(new THREE.Vector2());
      const pr = r.getPixelRatio() * this.scale;
      const w = Math.max(1, Math.floor(size.x * pr)), h = Math.max(1, Math.floor(size.y * pr));
      // the first pass renders the scene into this target when MSAA is off, so it needs a depth buffer
      const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false });
      const composer = new EffectComposer(r, rt);
      composer.setPixelRatio(pr); composer.setSize(size.x, size.y);
      const P = {};
      P.scene = new AwScenePass(gfx.scene, gfx.camera, cfg.msaa);
      composer.addPass(P.scene);
      if (cfg.gtao) {
        P.gtao = new AwGtaoPass(gfx.scene, gfx.camera, w, h, cfg.gtao === 'half' ? 0.5 : 0.75);
        P.gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1, thickness: 1, distanceFallOff: 1, scale: 1, samples: level === 'ultra' ? 16 : 10, screenSpaceRadius: false });
        P.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: level === 'ultra' ? 16 : 8 });
        P.gtao.blendIntensity = 0.9;
        P.gtao.output = GTAOPass.OUTPUT.Default;
        composer.addPass(P.gtao);
      }
      if (cfg.ssr && this.theme.ssr && gfx.ssrSelects.length) {
        try {
          P.ssr = new SSRPass({ renderer: r, scene: gfx.scene, camera: gfx.camera, width: w, height: h, selects: gfx.ssrSelects });
          P.ssr.thickness = 0.02; P.ssr.maxDistance = 25; P.ssr.opacity = 0.6; P.ssr.resolutionScale = 0.5;
          composer.addPass(P.ssr);
        } catch (e) { console.warn('[gfx] SSR unavailable', e); P.ssr = null; }
      }
      const b = this.theme.bloom;
      // the bloom pass runs in HDR (before tone mapping): a sunlit white surface sits around 1.5, neon at 2.5+,
      // so the theme's LDR-style threshold is doubled to keep white Leo and bright floors from glowing
      P.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), b.strength, b.radius, b.threshold * 2.0);
      // clamp the HDR input of the bright pass so a sun disc / tiny hot pixels cannot flood the whole frame
      const hp = P.bloom.materialHighPassFilter;
      hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); texel.rgb = min( texel.rgb, vec3( AW_BLOOM_CLAMP ) );');
      hp.defines = Object.assign({}, hp.defines, { AW_BLOOM_CLAMP: (this.bloomClamp || 5).toFixed(2) });
      hp.needsUpdate = true;
      composer.addPass(P.bloom);
      P.bokeh = new BokehPass(gfx.scene, gfx.camera, { focus: 10, aperture: 0.0035, maxblur: 0.012 });
      P.bokeh.enabled = false;
      composer.addPass(P.bokeh);
      P.output = new OutputPass();
      composer.addPass(P.output);
      P.grade = new ShaderPass(AW_GRADE_SHADER);
      composer.addPass(P.grade);
      if (level === 'fast') { P.aa = new ShaderPass(FXAAShader); P.aa.material.uniforms.resolution.value.set(1 / w, 1 / h); }
      else P.aa = new SMAAPass();
      composer.addPass(P.aa);
      this.composer = composer; this.passes = P;
      this._applyGrade();
      gfx.U.depth.value = P.gtao ? P.gtao.depthTexture : null;
      gfx.U.depthOn.value = 0;
    } catch (e) {
      console.warn('[gfx] post chain failed; rendering without it', e);
      this._disposeChain();
      if (level !== 'plain') { this.level = 'plain'; try { gfx._applyLevel('plain'); } catch (e2) { /* ignore */ } }
      gfx.U.depth.value = null; gfx.U.depthOn.value = 0;
    }
  }
  refreshSSR() {
    const want = this.level === 'ultra' && this.theme.ssr && this.gfx.ssrSelects.length > 0;
    if (!!this.passes.ssr !== want && this.composer) this._buildChain();
    else if (this.passes.ssr) this.passes.ssr.selects = this.gfx.ssrSelects;
  }
  applyTheme(T) {
    this.theme.bloom = Object.assign({}, T.bloom); this.theme.grade = Object.assign({}, T.grade);
    const ssrChanged = !!this.theme.ssr !== !!T.ssr; this.theme.ssr = !!T.ssr;
    const P = this.passes;
    if (P.bloom) { P.bloom.strength = T.bloom.strength; P.bloom.radius = T.bloom.radius; P.bloom.threshold = T.bloom.threshold * 2.0; }
    this._applyGrade();
    if (ssrChanged) this.refreshSSR();
  }
  setGradeOverride(o) { this.gradeOverride = o; this._applyGrade(); }
  _applyGrade() {
    const P = this.passes;
    if (!P.grade) return;
    const g = Object.assign({}, this.theme.grade, this.gradeOverride || {});
    const u = P.grade.material.uniforms;
    u.uSat.value = g.saturation; u.uCon.value = g.contrast; u.uLift.value = g.lift; u.uGamma.value = g.gamma; u.uGain.value = g.gain;
    u.uTint.value.set(g.tint ?? 0xffffff); u.uVig.value = g.vignette; u.uWobble.value = g.wobble || 0;
  }
  resize(w, h) {
    const r = this.renderer;
    if (w === undefined) { const s = r.getSize(new THREE.Vector2()); w = s.x; h = s.y; }
    if (!this.composer) return;
    this._depthFrames = 0;
    this.gfx.U.depth.value = null; this.gfx.U.depthOn.value = 0;
    const pr = r.getPixelRatio() * this.scale;
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    const P = this.passes;
    if (P.aa && P.aa.material && P.aa.material.uniforms.resolution) P.aa.material.uniforms.resolution.value.set(1 / Math.max(1, w * pr), 1 / Math.max(1, h * pr));
    if (P.grade) P.grade.material.uniforms.uAspect.value = w / Math.max(1, h);
  }
  get renderSize() {
    const r = this.renderer;
    if (this.composer) return { width: this.composer.renderTarget1.width, height: this.composer.renderTarget1.height };
    const s = r.getDrawingBufferSize(new THREE.Vector2());
    return { width: s.x, height: s.y };
  }

  // ── frame ──
  render(dt, opts = {}) {
    const now = performance.now();
    if (this._lastFrame) { const ms = now - this._lastFrame; if (ms < 250) this._tick(ms); }
    this._lastFrame = now;
    if (this.contextLost) return;
    const gfx = this.gfx, r = this.renderer, U = gfx.U;
    const rs = this.renderSize; U.res.value.set(rs.width, rs.height);
    // only bind the AO pass depth texture once that pass has rendered at the current size
    // (sampling it earlier would allocate it at a stale size and break the AO framebuffer)
    const depthReady = !!(this.passes.gtao && this._depthFrames > 0);
    U.depth.value = depthReady ? this.passes.gtao.depthTexture : null;
    U.depthOn.value = depthReady ? 1 : 0;
    try {
      if (this._failNext) { this._failNext = false; throw new Error('simulated pass error'); }
      r.shadowMap.needsUpdate = true;
      if (this.composer) {
        this._applyDof(opts);
        if (this.passes.grade) this.passes.grade.material.uniforms.uTime.value = gfx.time;
        this.composer.render(dt);
        if (this.passes.gtao) this._depthFrames++;
      } else {
        r.setRenderTarget(null);
        r.render(gfx.scene, gfx.camera);
      }
    } catch (e) {
      this._onRenderError(e);
    }
    if (this._drainFrames > 0) { this._drainFrames--; this._drainGl(); }
  }
  _applyDof(opts) {
    const bk = this.passes.bokeh;
    if (!bk) return;
    const on = !!opts.dof;
    bk.enabled = on;
    if (!on) return;
    let focus = opts.focus;
    if (focus && focus.isVector3) focus = this.gfx.camera.position.distanceTo(focus);
    bk.uniforms.focus.value = typeof focus === 'number' ? focus : 10;
    if (opts.aperture !== undefined) bk.uniforms.aperture.value = opts.aperture;
    if (opts.maxblur !== undefined) bk.uniforms.maxblur.value = opts.maxblur;
  }
  _onRenderError(e) {
    if (!this._loggedError) { console.warn('[gfx] render failed, stepping down a level:', e && e.message || e); this._loggedError = true; }
    const dropped = this.stepDown('error');
    if (!dropped) { this._disposeChain(); }
    // draw something this frame without the (not yet rendered) AO depth texture bound to the materials
    const U = this.gfx.U; U.depth.value = null; U.depthOn.value = 0; this._depthFrames = 0;
    try { this.renderer.setRenderTarget(null); this.renderer.render(this.gfx.scene, this.gfx.camera); } catch (e2) { /* nothing more to do this frame */ }
    // the transitional frame may flag a GL error while materials recompile for the new shadow setup; drain it
    try { const gl = this.renderer.getContext(); for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++) { /* drain */ } } catch (e3) { /* ignore */ }
  }

  // ── dynamic resolution + slow-frame demotion ──
  _tick(ms) {
    ms = M.clamp(ms, 0, 250);
    this.frameMs = this.frameMs ? this.frameMs * 0.9 + ms * 0.1 : ms;
    this.fps = 1000 / Math.max(1, this.frameMs);
    this._clock += ms; this._warm++;
    if (!this.dynamic || this._warm < 20) return;
    const target = 1000 / CONFIG.render.targetFps, dynMin = CONFIG.render.dynMin, dynMax = CONFIG.render.dynMax;
    if (this._clock - this._lastAdjust >= 500) {
      if (this.frameMs > target * 1.15 && this.scale > dynMin + 1e-6) {
        if (this._clock - this._lastUp < 5000) this._backoff = Math.min(30000, this._backoff + 4000);   // we just went up: back off longer next time
        this._setScale(Math.max(dynMin, Math.round((this.scale - 0.05) * 100) / 100));
        this._lastAdjust = this._clock; this._lastDown = this._clock;
      } else if (this.frameMs < target * 1.02 && this.scale < dynMax - 1e-6 && this._clock - this._lastDown > 4000 + this._backoff) {
        this._setScale(Math.min(dynMax, Math.round((this.scale + 0.05) * 100) / 100));
        this._lastAdjust = this._clock; this._lastUp = this._clock;
      }
    }
    if (this.scale <= dynMin + 1e-6 && this.frameMs > 28) {
      if (!this._slowSince) this._slowSince = this._clock;
      else if (this._clock - this._slowSince > 4000) { this._slowSince = 0; this.stepDown('slow'); }
    } else this._slowSince = 0;
  }
  _setScale(s) {
    if (s === this.scale) return;
    this.scale = s;
    this.resize();
  }
  // test hook: feed a synthetic frame time (ms)
  debugFrameTime(ms) { this._warm = Math.max(this._warm, 1000); this._tick(ms); }

  // ── failure handling ──
  simulatePassError() { this._failNext = true; }
  simulateContextLost() {
    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_lose_context');
      if (!ext) return false;
      ext.loseContext();
      setTimeout(() => { try { ext.restoreContext(); } catch (e) { /* ignore */ } }, 150);
      return true;
    } catch (e) { return false; }
  }
  onContextLost(ev) {
    try { if (ev && ev.preventDefault) ev.preventDefault(); } catch (e) { /* ignore */ }
    this.contextLost = true;
    Store.set('gfx.quality', 'fast');
    const n = (parseInt(Store.session('ctxlost'), 10) || 0) + 1;
    Store.session('ctxlost', n);
    this.ctxLostCount = n;
    if (n < 2) { try { this.reload(); } catch (e) { /* ignore */ } }
    else console.warn('[gfx] WebGL context lost again; not reloading');
  }
  onContextRestored() {
    this.contextLost = false; this._drainFrames = 3; // the first frames after a restore may flag GL errors while everything re-uploads
    try { this._buildChain(); this.resize(); this.gfx._bakeSkyEnv(); } catch (e) { console.warn('[gfx] rebuild after context restore failed', e); }
  }
  _drainGl() { try { const gl = this.renderer.getContext(); for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++) { /* drain */ } } catch (e) { /* ignore */ } }
  dispose() { this._disposeChain(); this.listeners.length = 0; }
}
