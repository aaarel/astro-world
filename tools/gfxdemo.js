#!/usr/bin/env node
// Graphics demo + test page builder.
//   node tools/gfxdemo.js            → shots/gfx-{ultra,high,fast}.png of the demo scene at 1280×720 (SwiftShader, ?forcegl=1)
//   require('./tools/gfxdemo')       → { buildPage, DEMO_SRC, ROOT } used by test/suites/graphics.js
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// The demo scene runs inside the page (same module scope as the concatenated sources).
const DEMO_SRC = `
// A small island with toys: textured ground, rounded platforms, hero ball, jelly, glass, crystals, neon, a tree,
// instanced grass, a water sea with foam, pollen and clouds. Returns the world group.
function demoScene(gfx, o = {}) {
  const W = gfx.worldGroup;
  const cfg = CONFIG.render[Mat.level] || CONFIG.render.fast;
  const add = (mesh, x, y, z, { cast = true, receive = true } = {}) => { mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = receive; W.add(mesh); return mesh; };
  // island: grass top, rock side, sand beach ring
  add(new THREE.Mesh(Geo.cyl(16, 18.5, 3, 96), Mat.textured('grass', 0x6fc85a, { repeat: 9 })), 0, -1.5, 0, { cast: false });
  add(new THREE.Mesh(Geo.cyl(16.05, 18.55, 3.1, 96, true), Mat.textured('rock', 0x8c8a86, { repeat: [9, 1.2] })), 0, -1.55, 0, { cast: false });
  const beach = add(new THREE.Mesh(Geo.ring(13.5, 16.6, 96), Mat.textured('sand', 0xe8d4a2, { repeat: 7 })), 0, 0.015, 0, { cast: false });
  beach.rotation.x = -Math.PI / 2;
  // a far island for depth / aerial perspective
  add(new THREE.Mesh(Geo.cyl(7, 8.5, 3, 48), Mat.textured('grass', 0x6fc85a, { repeat: 4 })), -34, -1.2, -48, { cast: false });
  add(new THREE.Mesh(Geo.cyl(7.05, 8.55, 3.1, 48, true), Mat.textured('rock', 0x8c8a86, { repeat: [5, 1.2] })), -34, -1.25, -48, { cast: false });
  add(new THREE.Mesh(Geo.rbox(3, 6, 3, 0.3, 4), Mat.plastic(0xffd34d)), -34, 3.3, -48);
  // candy platforms
  const colors = [0xff5c8a, 0x5cc8ff, 0xffd34d, 0x7dde6a, 0xc77dff];
  for (let i = 0; i < 5; i++) add(new THREE.Mesh(Geo.rbox(3, 0.8, 3, 0.18, 5), Mat.plastic(colors[i])), -7 + i * 3.6, 0.4 + i * 0.6, -4 + Math.sin(i) * 2);
  // crates
  const crateMat = Mat.textured('planks', 0xc08a52, { repeat: 1 });
  for (let i = 0; i < 4; i++) { const c = add(new THREE.Mesh(Geo.rbox(1.4, 1.4, 1.4, 0.1, 4), crateMat), 5 + (i % 2) * 1.5, 0.7 + Math.floor(i / 2) * 1.45, 3 + (i % 2) * 0.2); c.rotation.y = i * 0.3; }
  // hero stand-in: glossy ceramic ball, blue metal ring, emissive eyes
  const hero = new THREE.Group(); hero.position.set(0, 1.0, 2); W.add(hero);
  const body = new THREE.Mesh(Geo.sphere(0.9, 64), Mat.ceramic(0xffffff)); body.castShadow = body.receiveShadow = true; hero.add(body);
  const ring = new THREE.Mesh(Geo.torus(1.0, 0.12, 24, 96), Mat.metal(0x3a7bd5, { rough: 0.25 })); ring.rotation.x = Math.PI / 2; ring.position.y = -0.1; ring.castShadow = true; hero.add(ring);
  const eyeMat = Mat.neon(0x5cc8ff, 3);
  for (const sx of [-1, 1]) { const eye = new THREE.Mesh(Geo.sphere(0.14, 24), eyeMat); eye.position.set(sx * 0.3, 0.25, 0.8); hero.add(eye); }
  // transmissive toys
  add(new THREE.Mesh(Geo.sphere(1.0, 64), Mat.jelly(0xff6fa0, { hero: true })), -4, 1.2, 1.5);
  add(new THREE.Mesh(Geo.sphere(0.8, 48), Mat.glass(0xd8f4ff, { hero: true })), 3.2, 1.0, -1.5);
  for (let i = 0; i < 5; i++) { const c = add(new THREE.Mesh(Geo.cone(0.35, 1.6 + i * 0.3, 6), Mat.crystal(0xb07dff, { hero: i === 0 })), -8 + i * 0.5, 0.8 + i * 0.15, 5 + (i % 2) * 0.6); c.rotation.z = (i - 2) * 0.15; }
  add(new THREE.Mesh(Geo.sphere(0.6, 48), Mat.bubble(0xffffff, { hero: true })), 1.5, 2.6, 4.5, { cast: false });
  // neon
  add(new THREE.Mesh(Geo.rbox(6, 0.25, 0.25, 0.1, 3), Mat.neon(0xff3df0, 3)), 0, 3.2, -6, { cast: false });
  const halo = add(new THREE.Mesh(Geo.torus(1.2, 0.08, 16, 64), Mat.neon(0x5cffd6, 2.5)), 7, 2.5, -3, { cast: false }); halo.rotation.x = 0.5;
  // fabric cushion + fur ball + brushed metal pillar + tiles
  add(new THREE.Mesh(Geo.rbox(2, 0.6, 2, 0.3, 5), Mat.fabric(0xd9556f)), 8, 0.3, 0);
  add(new THREE.Mesh(Geo.sphere(0.7, 48), Mat.fur(0xffe0a8)), 8, 1.3, 0);
  add(new THREE.Mesh(Geo.cyl(0.5, 0.5, 3, 32), Mat.metal(0xb8bcc4, { brushed: true, anisotropy: 0.8 })), 10.5, 1.5, -2);
  add(new THREE.Mesh(Geo.rbox(4, 0.3, 4, 0.08, 3), Mat.textured('tiles', 0x79c8e8, { repeat: 2 })), -9, 0.15, -8, { cast: false });
  // tree: trunk + leaf blobs with translucency/sway
  add(new THREE.Mesh(Geo.cyl(0.35, 0.5, 4, 16), Mat.textured('wood', 0xa06a3a, { repeat: [2, 3] })), -10, 2, -3);
  const leafMat = gfx.leafMaterial({ color: 0x4fb84a, height: 6 });
  for (let i = 0; i < 6; i++) add(new THREE.Mesh(Geo.sphere(1.3 + (i % 3) * 0.3, 32), leafMat), -10 + Math.cos(i) * 1.2, 4.5 + Math.sin(i * 1.7) * 0.8, -3 + Math.sin(i) * 1.2);
  // instanced grass blades (uv.y = 0 root .. 1 tip)
  const blades = Math.round(2600 * cfg.grass);
  if (blades > 0) {
    const g = new THREE.PlaneGeometry(0.12, 0.9, 1, 3); g.translate(0, 0.45, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setX(i, pos.getX(i) * (1 - (y / 0.9) * 0.85)); }
    const grass = new THREE.InstancedMesh(g, gfx.grassMaterial({ color: 0x6fc85a }), blades);
    const r = new RNG(99), m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler();
    for (let i = 0; i < blades; i++) {
      const a = r.next() * Math.PI * 2, d = Math.sqrt(r.next()) * 7;
      p.set(2 + Math.cos(a) * d, 0, -1 + Math.sin(a) * d * 0.7);
      e.set((r.next() - 0.5) * 0.3, r.next() * Math.PI * 2, (r.next() - 0.5) * 0.3); q.setFromEuler(e);
      s.setScalar(0.7 + r.next() * 0.7); m.compose(p, q, s); grass.setMatrixAt(i, m);
    }
    grass.instanceMatrix.needsUpdate = true; grass.castShadow = false; grass.receiveShadow = true; grass.frustumCulled = false; W.add(grass);
  }
  // contact shadow helper under the hero
  const blob = gfx.blobShadow(1.0, 0.45); blob.position.set(0, 0.02, 2); W.add(blob);
  // camera + theme
  gfx.camera.position.set(1.5, 5.6, 15); gfx.camera.lookAt(0, 2.8, 0);
  gfx.follow(new THREE.Vector3(0, 0, 2));
  gfx.applyTheme(Object.assign({
    sky: { kind: 'sun', elevation: 40, azimuth: 35, clouds: 0.4 },
    sea: { kind: 'water', level: -0.6, color: 0x4fc3e8, deep: 0x1d5f9e },
    fog: { color: 0xcfe8ff, near: 60, far: 220 },
    ambient: 'pollen', caustics: true, godRays: true,
  }, o.theme || {}));
  return W;
}
`;

// Builds a standalone module page with the same import map / imports as head.html and the given source order.
function buildPage({ order = ['00_core.js', '03_materials.js', '02_gfx.js', '02b_hd.js'], out = 'test/pages/gfx.html' } = {}) {
  const head = fs.readFileSync(path.join(ROOT, 'src/head.html'), 'utf8');
  const csp = (head.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/) || [''])[0];
  const importMap = (head.match(/<script type="importmap"[\s\S]*?<\/script>/) || [''])[0];
  const imports = head.split('\n').filter(l => /^import /.test(l)).join('\n');
  const srcs = order.map(f => `\n// ===== ${f} =====\n` + fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')).join('');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
${csp}
<title>Astro World — gfx test page</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0b1030}canvas#gl{position:fixed;inset:0;width:100%;height:100%;display:block}</style>
</head><body><canvas id="gl"></canvas>
${importMap}
<script type="module">
${imports}
${srcs}
${DEMO_SRC}
window.__aw = { THREE, Gfx, HD, Tex, Mat, Geo, Sea, Clouds, AmbientParticles, GodRays, Caustics, CONFIG, Store, RNG, demoScene, QS };
window.__awReady = true;
</script></body></html>`;
  const file = path.join(ROOT, out);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  return out;
}

async function screenshots() {
  const H = require(path.join(ROOT, 'test/harness.js'));
  const page = buildPage({ order: ['00_core.js', '02_gfx.js', '02b_hd.js', '03_materials.js'], out: 'test/pages/gfx.html' });
  const server = await H.startServer();
  const browser = await H.launch({ gpu: true });
  const outDir = path.join(ROOT, 'shots');
  fs.mkdirSync(outDir, { recursive: true });
  const levels = process.argv.slice(2).filter(a => ['ultra', 'high', 'fast'].includes(a));
  const timer = setTimeout(() => { console.error('gfxdemo: timeout'); process.exit(3); }, 240000);
  try {
    for (const level of levels.length ? levels : ['ultra', 'high', 'fast']) {
      const context = await H.newContext(browser, { viewport: { width: 1280, height: 720 }, fakes: [] });
      const pg = await context.newPage();
      pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${level}] ${m.type()}: ${m.text().slice(0, 300)}`); });
      pg.on('pageerror', e => console.log(`[${level}] pageerror: ${e.message}`));
      const t0 = Date.now();
      await pg.goto(`http://localhost:${server.port}/${page}?gfx=${level}&forcegl=1`, { waitUntil: 'load', timeout: 60000 });
      await pg.waitForFunction(() => window.__awReady, null, { timeout: 60000 });
      const res = await pg.evaluate(async () => {
        const A = window.__aw;
        const gfx = new A.Gfx(document.getElementById('gl'), {});
        window.__gfx = gfx;
        A.demoScene(gfx);
        await gfx.compile(gfx.worldGroup);
        gfx.uploadTextures(gfx.worldGroup);
        const gl = gfx.renderer.getContext(), px = new Uint8Array(4);
        const sync = () => { gfx.renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
        for (let i = 0; i < 6; i++) gfx.render(1 / 30);
        sync();
        const t = performance.now();
        for (let i = 0; i < 8; i++) { gfx.render(1 / 30); sync(); }
        const frameMs = (performance.now() - t) / 8;
        const data = document.getElementById('gl').toDataURL('image/png');
        return { data, info: gfx.info(), frameMs };
      });
      const file = path.join(outDir, `gfx-${level}.png`);
      fs.writeFileSync(file, Buffer.from(res.data.split(',')[1], 'base64'));
      console.log(`${level}: ${file}  (${Date.now() - t0} ms total, ~${res.frameMs.toFixed(0)} ms/frame)  info=${JSON.stringify(res.info)}`);
      await context.close();
    }
  } finally {
    clearTimeout(timer);
    await browser.close();
    await server.close();
  }
}

module.exports = { buildPage, DEMO_SRC, ROOT };
if (require.main === module) screenshots().catch(e => { console.error(e); process.exit(1); });
