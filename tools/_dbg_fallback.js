// debug: where does the GL error come from after a simulated pass error?
const H = require('/usr/local/google/home/arielpe/astro-world/test/harness.js');
const { buildPage } = require('/usr/local/google/home/arielpe/astro-world/tools/gfxdemo');
(async () => {
  buildPage({ order: ['00_core.js', '03_materials.js', '02_gfx.js', '02b_hd.js'], out: 'test/pages/gfx.html' });
  const server = await H.startServer(); const browser = await H.launch({ gpu: true });
  const context = await H.newContext(browser, { viewport: { width: 640, height: 360 }, fakes: [] });
  const page = await context.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 300)); });
  await page.goto(`http://localhost:${server.port}/test/pages/gfx.html?gfx=ultra&forcegl=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__awReady, null, { timeout: 30000 });
  const out = await page.evaluate(async () => {
    const A = window.__aw; const gfx = new A.Gfx(document.getElementById('gl'), {}); window.__gfx = gfx; A.demoScene(gfx); await gfx.compile(gfx.worldGroup);
    const gl = gfx.renderer.getContext(); const log = [];
    const err = (l) => log.push(l + ':' + gl.getError());
    gfx.render(1 / 30); err('frame1'); gfx.render(1 / 30); err('frame2');
    const hd = gfx.hd; const origStep = hd.stepDown.bind(hd); hd.stepDown = (r) => { err('before-stepDown'); const res = origStep(r); err('after-stepDown'); return res; };
    const origApply = gfx._applyLevel.bind(gfx); gfx._applyLevel = (l) => { err('before-applyLevel'); origApply(l); err('after-applyLevel'); };
    const origBuild = hd._buildChain.bind(hd); hd._buildChain = () => { err('before-buildChain'); origBuild(); err('after-buildChain'); };
    const origResize = hd.resize.bind(hd); hd.resize = () => { err('before-resize'); origResize(); err('after-resize'); };
    gfx.hd.simulatePassError(); gfx.render(1 / 30); err('after-sim-render'); log.push('level=' + gfx.hd.level);
    gfx.render(1 / 30); err('next-frame'); gfx.render(1 / 30); err('next-frame2');
    const px = new Uint8Array(4); gfx.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); err('readPixels');
    return log;
  });
  console.log(out.join('\n')); console.log('errors:', errors.slice(0, 8).join('\n'));
  await browser.close(); await server.close();
})();
