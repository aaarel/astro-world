// debug: A/B renders of the real game scene with pipeline pieces toggled
const H = require('/usr/local/google/home/arielpe/astro-world/test/harness.js');
(async () => {
  const server = await H.startServer(); const browser = await H.launch({ gpu: true });
  const context = await H.newContext(browser, { viewport: { width: 640, height: 360 }, fakes: [] });
  const page = await H.openGame(context, { port: server.port, query: { headless: 0, forcegl: 1, gfx: process.argv[2] || 'high', nofs: 1, notitle: 1 }, timeout: 120000 });
  page.setDefaultTimeout(120000);
  await page.evaluate(() => { const g = window.__game; g.freeze(true); g.loadStage(1); g.step(5); });
  await page.waitForTimeout(1200);
  const variants = {
    base: () => {},
    nogradepass: (g) => { const P = g.gfx.hd.passes; if (P.grade) P.grade.enabled = false; },
    nobloom: (g) => { const P = g.gfx.hd.passes; if (P.bloom) P.bloom.enabled = false; },
    nogtao: (g) => { const P = g.gfx.hd.passes; if (P.gtao) P.gtao.enabled = false; },
    plain: (g) => { g.gfx.hd.setLevel('plain', 'user'); },
    nofog: (g) => { g.gfx.scene.fog.near = 1e5; g.gfx.scene.fog.far = 2e5; g.gfx.U.fog.value.set(1e4, 0.0001, 0, 0); },
    noenv: (g) => { g.gfx.scene.environment = null; },
    halfexp: (g) => { g.gfx.renderer.toneMappingExposure *= 0.5; },
  };
  for (const [name, fn] of Object.entries(variants)) {
    await page.evaluate((src) => { const g = window.__game.game; (new Function('g', src))(g); for (let i = 0; i < 3; i++) window.__game.stepView(1); }, `(${fn.toString()})(g)`);
    await page.screenshot({ path: `/usr/local/google/home/arielpe/astro-world/shots/look-${name}.png` });
    console.log('wrote look-' + name);
    await page.evaluate(() => { const g = window.__game.game; g.gfx.hd.setLevel('high', 'user'); g.gfx.applyTheme(g.level.theme); const P = g.gfx.hd.passes; for (const k in P) if (P[k]) P[k].enabled = (k !== 'bokeh'); });
  }
  const info = await page.evaluate(() => { const g = window.__game.game; return { exposure: g.gfx.renderer.toneMappingExposure, fog: g.gfx.scene.fog ? [g.gfx.scene.fog.near, g.gfx.scene.fog.far] : null, hfog: g.gfx.U.fog.value.toArray(), env: !!g.gfx.scene.environment, envI: g.gfx.scene.environmentIntensity, sun: g.gfx.sun.intensity, hemi: g.gfx.hemi.intensity, cam: g.gfx.camera.position.toArray() }; });
  console.log(JSON.stringify(info)); if (page.__errors.length) console.log(page.__errors.slice(0, 5).join('\n'));
  await browser.close(); await server.close();
})();
