#!/usr/bin/env node
// Builds the 100 % offline bundle in dist-ota/ (also what GitHub Pages serves and what the APK bakes in):
//   index.html        the game, with the import map pointing at ./vendor/ and fonts at ./fonts/
//   vendor/           three.module.js + the transitive closure of the addons the game imports
//   fonts/            Lilita One / Nunito woff2 + fonts.css (OFL)
//   manifest.json     { version, builtAt, files: { <rel>: { sha256, bytes } } }   (read by the Android OTA updater)
//   .nojekyll
// Usage: node scripts/build_ota_bundle.mjs [--version=1.2.3] [--copy-android]
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist-ota');
const THREE = path.join(ROOT, 'node_modules', 'three');
const ANDROID_WWW = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'www');

const args = process.argv.slice(2);
const versionArg = args.find(a => a.startsWith('--version='));
const version = versionArg ? versionArg.slice('--version='.length) : (process.env.OTA_VERSION || `0.0.0-local-${new Date().toISOString().slice(0, 10)}`);
const copyAndroid = args.includes('--copy-android');

// 1. build the single-file game first
execSync('sh build.sh', { cwd: ROOT, stdio: 'inherit' });
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// 2. rewrite the import map to the vendored copy and collect the addon closure
const addonImports = [...html.matchAll(/from\s+'three\/addons\/([^']+)'/g)].map(m => m[1]);
if (!addonImports.length) throw new Error('no three/addons imports found in index.html');
html = html.replace(/"three":\s*"https:\/\/cdn\.jsdelivr\.net\/npm\/three@[^"]+"/, '"three": "./vendor/three.module.js"')
  .replace(/"three\/addons\/":\s*"https:\/\/cdn\.jsdelivr\.net\/npm\/three@[^"]+"/, '"three/addons/": "./vendor/jsm/"');
if (!html.includes('"./vendor/three.module.js"') || !html.includes('"./vendor/jsm/"')) throw new Error('import map rewrite failed');

// 3. fonts: local @font-face instead of Google Fonts
html = html.replace(/<link rel="preconnect"[^>]*>\s*/g, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^"]*" rel="stylesheet">/, '<link rel="stylesheet" href="./fonts/fonts.css">');
if (html.includes('fonts.googleapis.com/css2')) throw new Error('font link rewrite failed');

// 4. a strict offline CSP (no CDN, no Google Fonts)
html = html.replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/,
  `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'">`);
if (/cdn\.jsdelivr\.net|fonts\.gstatic\.com|fonts\.googleapis\.com/.test(html.replace(/<!--[\s\S]*?-->/g, '').replace(/GameFile[\s\S]*?\n/g, ''))) {
  // the only remaining mention may be inside the GameFile helper's CSP string literal; check it is not a live URL reference
  const live = [...html.matchAll(/(src|href)="https?:\/\/[^"]+"/g)].map(m => m[0]);
  if (live.length) throw new Error('external references remain: ' + live.join(', '));
}

// 5. transitive closure of the addon modules
const jsmRoot = path.join(THREE, 'examples', 'jsm');
const seen = new Set();
function walk(rel) {
  rel = path.posix.normalize(rel);
  if (seen.has(rel)) return;
  seen.add(rel);
  const abs = path.join(jsmRoot, rel);
  if (!fs.existsSync(abs)) throw new Error('missing addon file ' + rel);
  const src = fs.readFileSync(abs, 'utf8');
  for (const m of src.matchAll(/(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const spec = m[1] || m[2];
    if (!spec || spec === 'three' || spec.startsWith('three/tsl') || spec.startsWith('three/webgpu')) continue;
    if (spec.startsWith('.')) walk(path.posix.join(path.posix.dirname(rel), spec));
  }
}
for (const a of addonImports) walk(a);

// 6. write the bundle
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'vendor', 'jsm'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.copyFileSync(path.join(THREE, 'build', 'three.module.js'), path.join(OUT, 'vendor', 'three.module.js'));
// three.module.js re-exports from ./three.core.js (r170+); copy whatever siblings it imports
for (const m of fs.readFileSync(path.join(THREE, 'build', 'three.module.js'), 'utf8').matchAll(/from\s*['"]\.\/([^'"]+)['"]/g)) {
  fs.copyFileSync(path.join(THREE, 'build', m[1]), path.join(OUT, 'vendor', m[1]));
}
for (const rel of seen) { const dst = path.join(OUT, 'vendor', 'jsm', rel); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(path.join(jsmRoot, rel), dst); }
for (const f of fs.readdirSync(path.join(ROOT, 'assets', 'fonts'))) fs.copyFileSync(path.join(ROOT, 'assets', 'fonts', f), path.join(OUT, 'fonts', f));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

// 7. manifest with SHA-256 of every file
const files = {};
function list(dir, base = '') {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) list(path.join(dir, e.name), rel);
    else if (e.name !== 'manifest.json' && e.name !== '.nojekyll') {
      const buf = fs.readFileSync(path.join(dir, e.name));
      files[rel] = { sha256: crypto.createHash('sha256').update(buf).digest('hex'), bytes: buf.length };
    }
  }
}
list(OUT);
const manifest = { version, builtAt: new Date().toISOString(), files };
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

if (copyAndroid) {
  fs.rmSync(ANDROID_WWW, { recursive: true, force: true });
  fs.cpSync(OUT, ANDROID_WWW, { recursive: true });
  console.log('synced into', path.relative(ROOT, ANDROID_WWW));
}
const total = Object.values(files).reduce((s, f) => s + f.bytes, 0);
console.log(`dist-ota v${version}: ${Object.keys(files).length} files, ${(total / 1024 / 1024).toFixed(2)} MB (addons: ${seen.size})`);
