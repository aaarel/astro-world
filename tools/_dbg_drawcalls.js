// debug: count meshes / draw calls per source in the real game scene (no screenshots)
const H = require('/usr/local/google/home/arielpe/astro-world/test/harness.js');
(async () => {
  const stage = +(process.argv[2] || 1);
  const server = await H.startServer(); const browser = await H.launch({ gpu: true });
  const context = await H.newContext(browser, { viewport: { width: 320, height: 180 }, fakes: [] });
  const page = await H.openGame(context, { port: server.port, query: { headless: 0, forcegl: 1, gfx: 'fast', nofs: 1, notitle: 1 }, timeout: 120000 });
  page.setDefaultTimeout(120000);
  const out = await page.evaluate((stage) => {
    const g = window.__game; g.freeze(true); g.loadStage(stage); g.stepView(2);
    const G = g.game; const counts = {}; let meshes = 0, tris = 0;
    G.gfx.scene.traverse(o => { if (!o.isMesh && !o.isInstancedMesh) return; if (!o.visible) return; meshes++; const idx = o.geometry.index; const n = idx ? idx.count / 3 : (o.geometry.attributes.position ? o.geometry.attributes.position.count / 3 : 0); tris += n * (o.isInstancedMesh ? o.count : 1);
      // find the owning top-level group under the level group
      let p = o, name = o.name || ''; while (p.parent && p.parent !== G.gfx.worldGroup && p.parent !== G.gfx.scene) { p = p.parent; } const key = (p.name || p.type) + (o.userData.merged ? ':merged' : '');
      counts[key] = (counts[key] || 0) + 1; });
    const ents = {}; for (const e of G.level.entities) { if (!e.obj) continue; let c = 0; e.obj.traverse(o => { if (o.isMesh) c++; }); ents[e.type] = (ents[e.type] || 0) + c; }
    return { meshes, tris: Math.round(tris), counts, ents, info: G.gfx.info() };
  }, stage);
  console.log(JSON.stringify(out, null, 1));
  await browser.close(); await server.close();
})();
