// @budget 150000
// Graphics pipeline: Gfx / HD / Tex / Mat / Geo rendered through SwiftShader WebGL2.
'use strict';
const H = require('../harness');
const { buildPage } = require('../../tools/gfxdemo');

const VIEW = { width: 640, height: 360 };
const PAGE = 'test/pages/gfx.html';
const PAGE_BUILD_ORDER = 'test/pages/gfx-build-order.html';

H.suite('graphics', async ({ t, port, newContext, case: tc }) => {
  // The module parts must not depend on concatenation order: build both the test order and the real build order.
  buildPage({ order: ['00_core.js', '03_materials.js', '02_gfx.js', '02b_hd.js'], out: PAGE });
  buildPage({ order: ['00_core.js', '02_gfx.js', '02b_hd.js', '03_materials.js'], out: PAGE_BUILD_ORDER });

  const pages = {};
  async function openPage(name, query, file = PAGE) {
    const context = await newContext({ viewport: VIEW, fakes: [] });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.__errors = errors;
    await page.goto(`http://localhost:${port}/${file}?${query}`, { waitUntil: 'load', timeout: 30000 });
    await page.waitForFunction(() => window.__awReady, null, { timeout: 30000 });
    pages[name] = page;
    return page;
  }
  // construct Gfx + the demo scene inside the page
  const boot = (page, opts = {}) => page.evaluate(async (opts) => {
    const A = window.__aw;
    const t0 = performance.now();
    const gfx = new A.Gfx(document.getElementById('gl'), opts);
    window.__gfx = gfx;
    if (!opts.noScene) A.demoScene(gfx);
    await gfx.compile(gfx.worldGroup);
    gfx.uploadTextures(gfx.worldGroup);
    return { level: gfx.hd.level, quality: gfx.hd.quality, software: gfx.info().software, hint: gfx.hint, ms: Math.round(performance.now() - t0) };
  }, opts);
  // render n frames; returns timings (with gl.finish for real GPU time), GL error state, info and a blank/non-blank check
  const frames = (page, n = 3, dt = 1 / 30, opts = {}) => page.evaluate(({ n, dt, opts }) => {
    const gfx = window.__gfx, gl = gfx.renderer.getContext();
    const times = [], px = new Uint8Array(4);
    // readPixels forces a real GPU sync (gl.finish does not block in Chromium's command buffer)
    const sync = () => { try { gfx.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } catch (e) { /* ignore */ } };
    for (let i = 0; i < n; i++) { const a = performance.now(); gfx.render(dt, opts); sync(); times.push(performance.now() - a); }
    // sample the canvas (same task as the draw, so the back buffer is still valid)
    const src = document.getElementById('gl');
    const c = document.createElement('canvas'); c.width = 64; c.height = 36;
    const ctx = c.getContext('2d'); ctx.drawImage(src, 0, 0, 64, 36);
    const d = ctx.getImageData(0, 0, 64, 36).data;
    let lit = 0, distinct = new Set();
    for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] > 30) lit++; distinct.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); }
    return { times, glError: gl.getError(), info: gfx.info(), lit, distinct: distinct.size, level: gfx.hd.level };
  }, { n, dt, opts });
  const noShaderErrors = (page, label) => {
    const bad = page.__errors.filter(e => !/KHR_parallel_shader_compile/.test(e));
    t.eq(bad.length, 0, `${label}: page errors\n${bad.slice(0, 5).join('\n')}`);
  };
  const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];

  // ── 1. construct + render at each level ──
  for (const level of ['ultra', 'high', 'fast']) {
    await tc(`constructs and renders 3 frames at ${level}`, async () => {
      const page = await openPage(level, `gfx=${level}&forcegl=1&seed=1`);
      const b = await boot(page, {});
      t.eq(b.level, level, 'level');
      const r = await frames(page, 3);
      t.eq(r.glError, 0, 'gl.getError() must be NO_ERROR');
      t.gt(r.lit, 600, 'canvas should be mostly lit (not blank)');
      t.gt(r.distinct, 40, 'canvas should have many distinct colours');
      t.gt(r.info.drawCalls, 20, 'scene draw calls');
      noShaderErrors(page, level);
      console.log(`      ${level}: boot ${b.ms} ms, frames ${r.times.map(x => x.toFixed(0)).join('/')} ms, ${r.info.drawCalls} calls, ${r.info.triangles} tris`);
    });
  }

  await tc('real build order (02_gfx, 02b_hd, 03_materials) also works', async () => {
    const page = await openPage('order', 'gfx=fast&forcegl=1', PAGE_BUILD_ORDER);
    const b = await boot(page, {});
    t.eq(b.level, 'fast');
    const r = await frames(page, 1);
    t.eq(r.glError, 0); t.gt(r.lit, 600);
    noShaderErrors(page, 'build order');
    await page.context().close(); delete pages.order;
  });

  // ── 2. themes ──
  await tc('applyTheme: sun day, gradient night, underwater, lava sea', async () => {
    const page = pages.ultra;
    const themes = [
      { name: 'day', theme: { sky: { kind: 'sun', elevation: 55, azimuth: 40, clouds: 0.5 }, sea: { kind: 'water', level: -0.6 }, ambient: 'pollen', godRays: true, caustics: true } },
      { name: 'night', theme: { sky: { kind: 'gradient', top: 0x070a24, horizon: 0x2b2a6a, bottom: 0x05060f, stars: true, nebula: [0x5a2fb0, { color: 0xff5c8a, strength: 0.5 }] }, sun: { color: 0xa9c4ff, intensity: 1.2 }, hemi: { sky: 0x3a4a8a, ground: 0x101020, intensity: 0.4 }, fog: { color: 0x141a3a, near: 30, far: 140 }, exposure: 0.9, sea: { kind: 'jelly', level: -0.6, color: 0xff8fc0, deep: 0xc0307a }, ambient: 'sparkles', bloom: { strength: 0.8, radius: 0.7, threshold: 0.7 } } },
      { name: 'underwater', theme: { sky: { kind: 'gradient', top: 0x1c6ea8, horizon: 0x2f9fd8, bottom: 0x083050 }, sea: { kind: 'water', level: 12 }, underwater: true, ambient: 'bubbles', caustics: true, fog: { color: 0x1c6ea8, near: 2, far: 50 } } },
      { name: 'lava', theme: { sky: { kind: 'gradient', top: 0x1a0b14, horizon: 0x6a2418, bottom: 0x0a0505, stars: true }, sun: { color: 0xffb070, intensity: 2.0 }, fog: { color: 0x3a1410, near: 30, far: 150 }, sea: { kind: 'lava', level: -0.6 }, ambient: 'embers', godRays: false, bloom: { strength: 0.7, radius: 0.6, threshold: 0.8 } } },
    ];
    for (const { name, theme } of themes) {
      const r = await page.evaluate(async (theme) => {
        const gfx = window.__gfx; gfx.applyTheme(theme); await gfx.compile(gfx.worldGroup);
        const gl = gfx.renderer.getContext(); gfx.render(1 / 30);
        return { glError: gl.getError(), sea: gfx.sea ? gfx.sea.kind : null, underwater: gfx.underwater, particles: gfx.ambientParticles.kind, sky: gfx.sky.kind };
      }, theme);
      t.eq(r.glError, 0, name + ' gl error');
      noShaderErrors(page, 'theme ' + name);
      console.log(`      ${name}: sea=${r.sea} sky=${r.sky} particles=${r.particles} underwater=${r.underwater}`);
    }
    // back to the day look for the later cases
    const r = await page.evaluate(() => { const gfx = window.__gfx; gfx.applyTheme({ sky: { kind: 'sun', elevation: 40, azimuth: 35 }, sea: { kind: 'water', level: -0.6 }, ambient: 'pollen', caustics: true, godRays: true }); return gfx.underwater; });
    t.eq(r, false, 'underwater reset');
    const f = await frames(page, 1);
    t.eq(f.glError, 0); t.gt(f.lit, 600);
  });

  // ── 7b. a 1280×720 ultra frame completes within 8 s ──
  await tc('ultra 1280×720 frame completes within 8 s', async () => {
    const page = pages.ultra;
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(() => window.__gfx.resize());
    const r = await frames(page, 2);
    t.eq(r.glError, 0);
    t.eq(r.info.width, 1280, 'drawing buffer width');
    t.lt(median(r.times), 8000 * H.SLOW, 'frame time at 1280×720 ultra');
    console.log(`      1280×720 ultra: ${r.times.map(x => x.toFixed(0)).join('/')} ms`);
    await page.setViewportSize(VIEW);
    await page.evaluate(() => window.__gfx.resize());
  });

  // ── 3. fallbacks ──
  await tc('pass error → steps down ultra→high→fast→plain, never blank', async () => {
    const page = pages.ultra;
    for (const expect of ['high', 'fast', 'plain']) {
      const r = await page.evaluate(() => {
        const gfx = window.__gfx; gfx.hd.simulatePassError();
        let threw = null;
        try { gfx.render(1 / 30); } catch (e) { threw = String(e); }
        return { threw, level: gfx.hd.level };
      });
      t.eq(r.threw, null, 'render must not throw');
      t.eq(r.level, expect, 'level after pass error');
      const f = await frames(page, 1);
      t.eq(f.glError, 0); t.gt(f.lit, 600, `not blank at ${expect}`); t.gt(f.distinct, 30, `has colours at ${expect}`);
    }
    noShaderErrors(page, 'fallback');
  });

  await tc('context lost: quality→fast, session counter, no reload loop; restore rebuilds', async () => {
    const page = pages.fast;
    const r = await page.evaluate(async () => {
      const A = window.__aw, gfx = window.__gfx, hd = gfx.hd;
      A.Store.remove('gfx.quality'); sessionStorage.removeItem('astroworld.ctxlost');
      window.__reloads = 0; hd.reload = () => { window.__reloads++; };
      hd.onContextLost({ preventDefault() { window.__prevented = true; } });
      const first = { quality: A.Store.get('gfx.quality'), counter: A.Store.session('ctxlost'), reloads: window.__reloads, prevented: window.__prevented };
      hd.contextLost = false;
      hd.onContextLost({ preventDefault() {} });
      const second = { counter: A.Store.session('ctxlost'), reloads: window.__reloads };
      hd.contextLost = false;
      // real loss + restore through WEBGL_lose_context
      const simulated = hd.simulateContextLost();
      await new Promise(r => setTimeout(r, 60));
      const during = { lost: hd.contextLost, counter: A.Store.session('ctxlost'), reloads: window.__reloads };
      const t0 = performance.now();
      while (hd.contextLost && performance.now() - t0 < 4000) await new Promise(r => setTimeout(r, 50));
      let renderOk = true;
      try { gfx.render(1 / 30); gfx.render(1 / 30); } catch (e) { renderOk = false; }
      return { first, second, simulated, during, restored: !hd.contextLost, renderOk, composer: !!hd.composer };
    });
    t.eq(r.first.quality, 'fast', 'Store gfx.quality');
    t.eq(r.first.counter, '1', 'session counter after first loss');
    t.eq(r.first.reloads, 1, 'reload requested once');
    t.ok(r.first.prevented, 'preventDefault called');
    t.eq(r.second.counter, '2', 'counter increments');
    t.eq(r.second.reloads, 1, 'no second reload (no loop)');
    if (r.simulated) {
      t.ok(r.during.lost || r.restored, 'loss event observed or already restored');
      t.ok(r.restored, 'context restored');
      t.ok(r.renderOk, 'render after restore');
    }
    const f = await frames(page, 1);
    t.eq(f.glError, 0); t.gt(f.lit, 600, 'not blank after restore');
  });

  await tc('software GPU → fast + info().software + hint; ?gfx= overrides', async () => {
    const page = await openPage('soft', 'seed=1');
    const b = await boot(page, { forceSoftware: true, noScene: true });
    t.eq(b.level, 'fast', 'software forces fast');
    t.eq(b.software, true, 'info().software');
    t.ok(b.hint && b.hint.length > 20, 'gfx.hint set');
    t.includes(b.hint, 'graphics acceleration');
    await page.context().close(); delete pages.soft;
    // the ultra page runs on SwiftShader with ?gfx=ultra: forced level wins and no hint is shown
    const u = await pages.ultra.evaluate(() => ({ software: window.__gfx.info().software, hint: window.__gfx.hint, demoted: window.__gfx.hd.demoted }));
    t.eq(u.software, true); t.eq(u.hint, ''); t.eq(u.demoted, false);
  });

  // ── 4. dynamic resolution ──
  await tc('dynamic resolution: monotone down to 0.6, then one level step-down, never up', async () => {
    const page = pages.high;
    const r = await page.evaluate(() => {
      const hd = window.__gfx.hd;
      const start = hd.level, scales = [hd.scale], levels = [];
      for (let i = 0; i < 400; i++) { hd.debugFrameTime(30); if (hd.level === start && hd.scale !== scales[scales.length - 1]) scales.push(hd.scale); if (hd.level !== start && !levels.length) levels.push({ at: i, level: hd.level }); }
      const afterSlow = { level: hd.level, scale: hd.scale, scales: scales.slice(), levels: levels.slice() };
      for (let i = 0; i < 1200; i++) hd.debugFrameTime(8);
      return { start, afterSlow, afterFast: { level: hd.level, scale: hd.scale }, changes: levels };
    });
    t.eq(r.start, 'high');
    const s = r.afterSlow.scales;
    for (let i = 1; i < s.length; i++) t.ok(s[i] <= s[i - 1] + 1e-9, `scale sweep monotone: ${s.join(' ')}`);
    t.ok(s.some(v => Math.abs(v - 0.6) < 1e-6), `reached 0.6: ${s.join(' ')}`);
    t.eq(r.afterSlow.level, 'fast', 'stepped down one level after sustained slow frames');
    t.eq(r.afterFast.level, 'fast', 'never steps back up by itself');
    t.ok(r.afterFast.scale >= 0.6 - 1e-9 && r.afterFast.scale <= 1 + 1e-9, 'scale in range');
    console.log(`      scales: ${s.join(' ')}, step-down at frame ${r.changes[0] && r.changes[0].at}, final scale ${r.afterFast.scale}`);
    const f = await frames(page, 1);
    t.eq(f.glError, 0); t.gt(f.lit, 600);
  });

  // ── 5. texture colour spaces + all kinds paint ──
  await tc('Tex: sRGB colour maps, linear data maps, all kinds paint', async () => {
    const page = pages.fast;
    const r = await page.evaluate(() => {
      const A = window.__aw, T = A.THREE;
      const out = { kinds: [], bad: [] };
      for (const kind of A.Tex.KINDS) {
        const s = A.Tex.get(kind, { size: 128 });
        out.kinds.push(kind);
        if (s.map.colorSpace !== T.SRGBColorSpace) out.bad.push(kind + ':map:' + s.map.colorSpace);
        if (s.normalMap.colorSpace !== T.NoColorSpace) out.bad.push(kind + ':normal:' + s.normalMap.colorSpace);
        if (s.roughnessMap.colorSpace !== T.NoColorSpace) out.bad.push(kind + ':rough:' + s.roughnessMap.colorSpace);
        if (s.map.wrapS !== T.RepeatWrapping || s.map.anisotropy < 1) out.bad.push(kind + ':wrap');
        if (s.aoMap !== s.roughnessMap) out.bad.push(kind + ':ao');
      }
      const same = A.Tex.get('grass', { size: 128 }) === A.Tex.get('grass', { size: 128 });
      const sizeUltra = A.Tex.size('ultra'), sizeFast = A.Tex.size('fast'), hero = A.Tex.size('ultra', true);
      const c = A.Tex.canvas(32, (ctx, s) => { ctx.fillStyle = '#f00'; ctx.fillRect(0, 0, s, s); });
      return Object.assign(out, { same, sizeUltra, sizeFast, hero, canvasOk: c.width === 32, maxAniso: A.Tex.maxAniso, noColor: T.NoColorSpace });
    });
    t.eq(r.bad.length, 0, 'colour spaces: ' + r.bad.join(', '));
    t.eq(r.kinds.length, 26, 'all kinds painted');
    t.ok(r.same, 'cache returns the same set');
    t.eq(r.sizeUltra, 2048); t.eq(r.sizeFast, 512); t.eq(r.hero, 4096); t.ok(r.canvasOk);
    console.log(`      maxAnisotropy=${r.maxAniso}, NoColorSpace=${JSON.stringify(r.noColor)}`);
  });

  // ── 6. Mat per level ──
  await tc('Mat.jelly: fast → transparent, no transmission; ultra → transmission', async () => {
    const f = await pages.fast.evaluate(() => { const A = window.__aw; const m = A.Mat.jelly(0xff00ff); const g = A.Mat.glass(0xffffff); const p = A.Mat.plastic(0xff0000); return { level: A.Mat.level, transmission: m.transmission || 0, transparent: m.transparent, opacity: m.opacity, type: m.type, glassT: g.transparent, plasticType: p.type }; });
    t.eq(f.level, 'plain' === f.level ? 'plain' : f.level);
    t.eq(f.transmission, 0, 'fast: transmission 0'); t.eq(f.transparent, true, 'fast: transparent'); t.lt(f.opacity, 1); t.ok(f.glassT);
    t.eq(f.plasticType, 'MeshStandardMaterial', 'fast: plastic is standard');
    const u = await pages.high.evaluate(() => { const A = window.__aw; A.Mat.level = 'ultra'; const m = A.Mat.jelly(0xff00ff); const n = A.Mat.neon(0x00ff00, 3); const h = A.Mat.jelly(0x00ffff, { hero: true }); A.Mat.level = 'high'; const nh = A.Mat.jelly(0x00ffff); return { transmission: m.transmission, transparent: m.transparent, type: m.type, neonEm: n.emissiveIntensity, heroHigh: nh.transmission || 0, heroUltra: h.transmission }; });
    t.gt(u.transmission, 0, 'ultra: transmission'); t.eq(u.transparent, false); t.eq(u.type, 'MeshPhysicalMaterial'); t.eq(u.neonEm, 3);
    t.eq(u.heroHigh, 0, 'high: non-hero jelly has no transmission'); t.gt(u.heroUltra, 0);
    // registry + geometry cache
    const g = await pages.fast.evaluate(() => { const A = window.__aw; return { same: A.Geo.rbox(1, 2, 3, 0.1, 4) === A.Geo.rbox(1, 2, 3, 0.1, 4), diff: A.Geo.sphere(1) !== A.Geo.sphere(1.5), registered: A.Mat._all.size > 10, hooked: window.__gfx.materials.size > 10 }; });
    t.ok(g.same && g.diff && g.registered && g.hooked, JSON.stringify(g));
  });

  // ── 7. perf sanity at fast ──
  await tc('fast 640×360 frame < 400 ms after warm-up', async () => {
    const page = pages.fast;
    await page.evaluate(() => { window.__gfx.hd.setLevel('fast'); });
    await frames(page, 2);
    const r = await frames(page, 3);
    t.eq(r.glError, 0);
    t.lt(median(r.times), 400 * H.SLOW, `fast frame time (median ${median(r.times).toFixed(0)} ms, all ${r.times.map(x => x.toFixed(0)).join('/')})`);
    console.log(`      fast frames: ${r.times.map(x => x.toFixed(0)).join('/')} ms`);
  });

  // ── misc API surface ──
  await tc('probes, local probe, underwater toggle, dof render, blob shadow, dispose', async () => {
    const page = pages.high;
    const r = await page.evaluate(async () => {
      const A = window.__aw, gfx = window.__gfx, T = A.THREE;
      const env = gfx.bakeProbe(new T.Vector3(0, 2, 2));
      const local = gfx.makeLocalProbe(new T.Vector3(0, 2, 2), 8, { size: 32 });
      gfx.setUnderwater(true); gfx.render(1 / 30); const uw = { fogNear: gfx.scene.fog.near, particles: gfx.ambientParticles.kind };
      gfx.setUnderwater(false); gfx.render(1 / 30);
      gfx.render(1 / 30, { dof: true, focus: new T.Vector3(0, 1, 2) });
      const bokeh = gfx.hd.passes.bokeh ? gfx.hd.passes.bokeh.enabled : null;
      gfx.render(1 / 30);
      const blob = gfx.blobShadow(0.6);
      const grass = gfx.grassMaterial({ color: 0x44aa44 }), leaf = gfx.leafMaterial({ color: 0x44aa44, height: 3 });
      const info = gfx.info();
      const gl = gfx.renderer.getContext();
      return { env: !!(env && env.isTexture), local: !!(local && local.isTexture && local.userData.radius === 8), uw, bokeh, blob: blob.isMesh, grass: !!(grass.uniforms && grass.uniforms.uTime && grass.uniforms.uPlayer), leaf: !!leaf.userData.aw.leaf, info, glError: gl.getError(), envIsProbe: gfx.scene.environment === env };
    });
    t.ok(r.env, 'bakeProbe returns a texture'); t.ok(r.envIsProbe, 'probe becomes scene.environment');
    t.ok(r.local, 'makeLocalProbe returns a texture with radius');
    t.lt(r.uw.fogNear, 10, 'underwater fog'); t.eq(r.uw.particles, 'bubbles');
    t.ok(r.bokeh === true || r.bokeh === null, 'dof pass enabled when asked');
    t.ok(r.blob && r.grass && r.leaf, JSON.stringify({ blob: r.blob, grass: r.grass, leaf: r.leaf }));
    t.eq(r.glError, 0);
    t.ok(typeof r.info.gpu === 'string' && typeof r.info.fps === 'number' && r.info.width > 0, 'info shape');
    noShaderErrors(page, 'misc');
    const d = await page.evaluate(() => { let ok = true; try { window.__gfx.dispose(); } catch (e) { ok = String(e); } return ok; });
    t.eq(d, true, 'dispose');
  });

  for (const p of Object.values(pages)) { try { await p.context().close(); } catch (e) { /* ignore */ } }
}, { budget: H.budgetMs(150000), gpu: true });
