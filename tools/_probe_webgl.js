// Quick probe: can headless Chromium give us WebGL2 (SwiftShader)?
const { chromium } = require('playwright');
(async () => {
  const t0 = Date.now();
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
  });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const info = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return { ok: false };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      ok: true,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      samples: gl.getParameter(gl.MAX_SAMPLES),
      floatRT: !!gl.getExtension('EXT_color_buffer_float'),
      aniso: !!gl.getExtension('EXT_texture_filter_anisotropic'),
    };
  });
  console.log(JSON.stringify(info), 'in', Date.now() - t0, 'ms');
  await browser.close();
})();
