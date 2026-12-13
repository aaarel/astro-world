// @budget 420000
// Every world builds its visuals and renders through the real pipeline in headless Chromium (SwiftShader):
// all worlds at Fast, a sample at High and Ultra. Asserts no page errors, no shader errors, no GL errors,
// and a non-blank frame. Also checks the title scene and the victory DOF render.
'use strict';
const H = require('../harness');
H.suite('worlds-render', async (c) => {
  const t = c.t;
  const open = async (level) => {
    const context = await c.newContext({ viewport: { width: 480, height: 270 }, fakes: [] });
    const page = await c.openGame(context, { query: { headless: 0, forcegl: 1, gfx: level, nofs: 1, notitle: 1, seed: 1 }, timeout: 120000 });
    page.setDefaultTimeout(180000); return page;
  };
  const renderWorld = (page, idx) => page.evaluate((idx) => {
    const g = window.__game; const errs0 = (window.__shaderErrors = window.__shaderErrors || []).length;
    const t0 = performance.now(); g.freeze(true); g.loadStage(idx); const built = performance.now() - t0;
    const gl = g.gfx.renderer.getContext();
    for (let i = 0; i < 2; i++) g.stepView(1);
    // walk the robot a little so movers/particles/entities animate, then render again
    g.input.override = { move: { x: 0, y: 1 }, look: { x: 0, y: 0 }, held: {} }; g.step(30); g.input.override = null; g.stepView(1);
    const err = gl.getError();
    const src = document.getElementById('gl'); const cv = document.createElement('canvas'); cv.width = 48; cv.height = 27; const ctx = cv.getContext('2d'); ctx.drawImage(src, 0, 0, 48, 27);
    const d = ctx.getImageData(0, 0, 48, 27).data; let lit = 0; const distinct = new Set(); for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] > 30) lit++; distinct.add((d[i] >> 5) * 64 + (d[i + 1] >> 5) * 8 + (d[i + 2] >> 5)); }
    const info = g.gfx.info();
    return { built: Math.round(built), err, lit, distinct: distinct.size, drawCalls: info.drawCalls, tris: info.triangles, level: info.level };
  }, idx);
  const worlds = await (async () => { const page = await open('fast'); const w = await page.evaluate(() => window.__game.worlds()); await page.context().close(); return w; })();
  t.ok(worlds.length >= 13, 'worlds registered: ' + worlds.length);
  await c.case(`all ${worlds.length} worlds render at Fast`, async () => {
    const page = await open('fast'); const slow = [];
    for (const w of worlds) {
      const r = await renderWorld(page, w.index);
      const bad = page.__errors.filter(e => !/KHR_parallel_shader_compile|favicon/.test(e));
      t.eq(bad.length, 0, `${w.id}: page errors\n${bad.slice(0, 4).join('\n')}`);
      t.eq(r.err, 0, `${w.id}: GL error ${r.err}`); t.gt(r.lit, 200, `${w.id}: blank frame`); t.gt(r.distinct, 12, `${w.id}: too few colours`);
      console.log(`      ${String(w.index).padStart(2)} ${w.id.padEnd(9)} build ${String(r.built).padStart(5)} ms  draws ${String(r.drawCalls).padStart(4)}  tris ${String(r.tris).padStart(8)}`);
      if (r.built > 4000 * H.SLOW && w.index !== worlds[0].index) slow.push(w.id); // the first build also warms up textures and shaders
    }
    t.eq(slow.length, 0, 'worlds that take > 4 s to build visuals: ' + slow.join(','));
    await page.context().close();
  });
  for (const level of ['high', 'ultra']) {
    await c.case(`sample worlds render at ${level}`, async () => {
      const page = await open(level); const sample = [1, 3, 8, 14].filter(i => i <= worlds.length);
      for (const i of sample) {
        const r = await renderWorld(page, i);
        const bad = page.__errors.filter(e => !/KHR_parallel_shader_compile|favicon/.test(e));
        t.eq(bad.length, 0, `${worlds[i - 1].id}@${level}: page errors\n${bad.slice(0, 4).join('\n')}`); t.eq(r.err, 0, `${worlds[i - 1].id}@${level}: GL error`); t.gt(r.lit, 200, 'blank');
        console.log(`      ${worlds[i - 1].id}@${level}: draws ${r.drawCalls} tris ${r.tris} level ${r.level}`);
      }
      await page.context().close();
    });
  }
  await c.case('title scene (DOF) and victory screen render', async () => {
    const context = await c.newContext({ viewport: { width: 480, height: 270 }, fakes: [] });
    const page = await c.openGame(context, { query: { headless: 0, forcegl: 1, gfx: 'fast', nofs: 1, seed: 1 }, timeout: 120000 }); page.setDefaultTimeout(180000);
    const r = await page.evaluate(() => { const g = window.__game; g.freeze(true); g.stepView(3); const gl = g.gfx.renderer.getContext(); const a = gl.getError(); const G = g.game; G.loadStage(1, { intro: false }); G.goal(G.level.entities.find(e => e.type === 'goal')); g.stepView(3); G.showVictory(); g.stepView(2); return { a, b: gl.getError(), state: g.state }; });
    t.eq(r.a, 0); t.eq(r.b, 0); t.eq(r.state, 'victory'); const bad = page.__errors.filter(e => !/KHR_parallel_shader_compile|favicon/.test(e)); t.eq(bad.length, 0, bad.join('\n'));
    await context.close();
  });
}, { budget: H.budgetMs(420000), gpu: true });
