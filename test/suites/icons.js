// @budget 30000
// Icons suite: loads 00_core.js + 08a_icons.js alone (no Three.js) in a blank
// page and checks every SVG string parses, carries no scripts / external
// references, uses unique ids, tiles puzzles correctly, and renders a contact
// sheet to shots/icons.png for visual review.
'use strict';
const path = require('path');
const fs = require('fs');
const H = require('../harness');

const ICON_KEYS = ['coin', 'friend', 'star', 'starEmpty', 'lock', 'heart', 'heartEmpty', 'pause', 'resume', 'again', 'picker', 'next', 'back', 'checkpoint',
  'controller', 'controllerSleep', 'controllerOk', 'ammoStar', 'fireball', 'puzzle', 'portal', 'gloves', 'gem', 'crystal', 'bubble', 'check', 'cross', 'musicOn', 'musicOff',
  'rumble', 'cam', 'speaker', 'gear', 'warning', 'zzz', 'home', 'rocket', 'hand', 'leoFace', 'key', 'plusButton', 'bButton', 'aButton', 'yButton', 'xButton', 'stick', 'dpad'];
const WORLD_IDS = ['island', 'reef', 'station', 'candy', 'jungle', 'squishy', 'dragon', 'gorilla', 'tentacle', 'serpent', 'camo', 'feather', 'lost', 'topsy', 'mall', 'beanstalk', 'wonder'];
const VEHICLE_KEYS = ['rocket', 'submarine', 'starship', 'balloon', 'parrot', 'dragon', 'owl', 'goose', 'tophat'];
const MAX_BYTES = 220 * 1024;

H.suite('icons', async (ctx) => {
  const { t } = ctx;
  const coreSrc = fs.readFileSync(path.join(H.ROOT, 'src/00_core.js'), 'utf8');
  const iconSrc = fs.readFileSync(path.join(H.ROOT, 'src/08a_icons.js'), 'utf8');

  await ctx.case('source file is small and does not need Three.js', async () => {
    t.lt(Buffer.byteLength(iconSrc), MAX_BYTES, 'file size');
    t.ok(!/\bTHREE\b/.test(iconSrc), 'no THREE references');
    t.ok(!/<\/script/i.test(iconSrc), 'no closing script tag in source');
  });

  // a page with only the two files concatenated into one module (like build.sh does)
  const context = await ctx.newContext({ fakes: [], viewport: { width: 1400, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const css = 'body{margin:0;background:#0b1030;font:11px/1.2 system-ui,sans-serif;color:#cfd5e6}' +
    '#sheet{padding:14px 18px;display:flex;flex-direction:column;gap:10px;width:1400px;box-sizing:border-box}' +
    '.head{display:flex;align-items:center;gap:22px}.head .logo{width:430px}.head .pad{width:130px}.head .pz{width:130px;height:130px;border-radius:14px;overflow:hidden}' +
    '.col{display:flex;flex-direction:column;gap:6px;align-items:flex-start}.hearts{display:flex;gap:4px}.hearts svg{width:34px;height:34px}.hearts svg.lost{opacity:.3;filter:grayscale(1)}' +
    '.slots{display:flex;gap:4px}.slot{width:30px;height:30px;border-radius:50%;border:3px solid #fff;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.3)}.slot svg{width:22px;height:22px}' +
    '.tiny{display:flex;gap:3px;align-items:center}.tiny svg{width:24px;height:24px}.chip{display:inline-flex;align-items:center;gap:6px;background:#fffaf0;border-radius:999px;padding:4px 10px;color:#1e2440;font-weight:800;font-size:16px}.chip svg{width:28px;height:28px}' +
    '.grid{display:grid;grid-template-columns:repeat(14,1fr);gap:6px}.cell{display:flex;flex-direction:column;align-items:center;gap:2px}' +
    '.card{width:72px;height:72px;border-radius:20px;background:linear-gradient(180deg,#fff,#eef3ff);box-shadow:0 4px 0 #b9c4e6;display:flex;align-items:center;justify-content:center}.card svg{width:74%;height:74%}' +
    '.discs{display:grid;grid-template-columns:repeat(9,1fr);gap:8px}.disc{width:118px;height:118px;border-radius:50%;background:#fff;box-shadow:0 6px 0 rgba(20,30,70,.35);overflow:hidden}.disc svg{width:100%;height:100%;display:block}' +
    '.vcard{width:72px;height:72px;border-radius:50%;background:rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center}.vcard svg{width:100%;height:100%}';
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div id="sheet"></div>` +
    `<script type="module">\n${coreSrc}\n${iconSrc}\nwindow.__icons = { ICONS, WORLD_ICONS, VEHICLE_ICONS, LOGO_SVG, PRESS_ANY_SVG, puzzleSvg, slotSvg, heartsSvg };</script></body></html>`;
  await page.setContent(html, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__icons, null, { timeout: 10000 });

  await ctx.case('every icon, disc, vehicle and the logo parse as clean SVG', async () => {
    const r = await page.evaluate(({ ICON_KEYS, WORLD_IDS, VEHICLE_KEYS }) => {
      const I = window.__icons, out = { missing: [], bad: [], forbidden: [], dupIds: [], viewBox: [] };
      const parser = new DOMParser();
      const seen = new Map();
      const check = (name, s, { ids = true, vb = '0 0 100 100' } = {}) => {
        if (typeof s !== 'string' || !s.startsWith('<svg')) { out.missing.push(name); return; }
        if (/<script/i.test(s) || /http/i.test(s) || /xlink:href="http/i.test(s) || /javascript:/i.test(s)) out.forbidden.push(name);
        const doc = parser.parseFromString(s, 'image/svg+xml');
        if (doc.getElementsByTagName('parsererror').length || doc.documentElement.nodeName !== 'svg') { out.bad.push(name); return; }
        if (vb && doc.documentElement.getAttribute('viewBox') !== vb) out.viewBox.push(name);
        if (ids) for (const e of doc.querySelectorAll('[id]')) { const id = e.getAttribute('id'); if (seen.has(id)) out.dupIds.push(id + ' (' + seen.get(id) + ' / ' + name + ')'); else seen.set(id, name); }
      };
      for (const k of ICON_KEYS) check('ICONS.' + k, I.ICONS[k]);
      for (const k of WORLD_IDS) check('WORLD_ICONS.' + k, I.WORLD_ICONS[k]);
      for (const k of VEHICLE_KEYS) check('VEHICLE_ICONS.' + k, I.VEHICLE_ICONS[k]);
      check('LOGO_SVG', I.LOGO_SVG, { vb: '0 0 640 260' });
      check('PRESS_ANY_SVG', I.PRESS_ANY_SVG);
      check('friendTinted', I.ICONS.friendTinted('#ff5c8a'), { ids: false });
      check('slotSvg', I.slotSvg('#7dde6a'), { ids: false });
      out.slotHasColor = I.slotSvg('#7dde6a').includes('#7dde6a');
      check('puzzleSvg', I.puzzleSvg('gorilla', 5, 16), { ids: false });
      out.idCount = seen.size;
      return out;
    }, { ICON_KEYS, WORLD_IDS, VEHICLE_KEYS });
    t.eq(r.missing.join(','), '', 'missing icons');
    t.eq(r.bad.join(','), '', 'icons with parse errors');
    t.eq(r.forbidden.join(','), '', 'icons with script / external references');
    t.eq(r.viewBox.join(','), '', 'icons with an unexpected viewBox');
    t.eq(r.dupIds.join(','), '', 'duplicate ids across the whole set');
    t.ok(r.slotHasColor, 'slotSvg uses the given colour');
    t.gt(r.idCount, 50, 'gradients are present');
  });

  await ctx.case('puzzle pictures tile into exactly `total` cells', async () => {
    const r = await page.evaluate(() => {
      const I = window.__icons, parser = new DOMParser();
      const count = (world, found, total) => {
        const doc = parser.parseFromString(I.puzzleSvg(world, found, total), 'image/svg+xml');
        return { cells: doc.querySelectorAll('[data-cell]').length, found: doc.querySelectorAll('[data-found="1"]').length, err: doc.getElementsByTagName('parsererror').length, grid: doc.documentElement.getAttribute('data-grid') };
      };
      const g = count('gorilla', 5, 16);
      const others = [10, 19, 22, 7, 1].map(n => count('lost', 2, n));
      const hearts = (() => { const d = document.createElement('div'); d.innerHTML = I.heartsSvg(2, 5); return { n: d.querySelectorAll('svg').length, lost: d.querySelectorAll('svg.lost').length }; })();
      return { g, cells: others.map(o => o.cells), grids: others.map(o => o.grid), hearts };
    });
    t.eq(r.g.err, 0, 'puzzle parses');
    t.eq(r.g.cells, 16, 'gorilla 16 cells');
    t.eq(r.g.found, 5, 'gorilla 5 found');
    t.eq(r.g.grid, '4x4', 'gorilla grid');
    t.eq(r.cells.join(','), '10,19,22,7,1', 'other totals');
    t.eq(r.grids.join(','), '5x2,5x4,6x4,4x2,1x1', 'sensible grids');
    t.eq(r.hearts.n, 5, 'hearts count');
    t.eq(r.hearts.lost, 3, 'lost hearts');
  });

  await ctx.case('contact sheet renders (shots/icons.png)', async () => {
    const info = await page.evaluate(({ ICON_KEYS, WORLD_IDS, VEHICLE_KEYS }) => {
      const I = window.__icons, sheet = document.getElementById('sheet');
      const cell = (label, svg, cls) => `<div class="cell"><div class="${cls}">${svg}</div><span>${label}</span></div>`;
      const tinies = ['coin', 'friend', 'star', 'lock', 'heart', 'puzzle', 'ammoStar', 'fireball', 'portal', 'key', 'check', 'controller', 'leoFace', 'gem', 'next', 'picker'].map(k => I.ICONS[k]).join('');
      sheet.innerHTML = `<div class="head"><div class="logo">${I.LOGO_SVG}</div><div class="pad">${I.PRESS_ANY_SVG}</div><div class="pz">${I.puzzleSvg('gorilla', 5, 16)}</div><div class="pz">${I.puzzleSvg('lost', 13, 19)}</div>` +
        `<div class="col"><div class="hearts">${I.heartsSvg(3, 5)}</div><div class="slots">${['#ff5c8a', '#5cc8ff', '#ffd34d', '#7dde6a', '#c77dff'].map(c => `<div class="slot">${I.slotSvg(c)}</div>`).join('')}</div>` +
        `<div class="tiny">${tinies}</div><div><span class="chip">${I.ICONS.coin}<span>12</span></span> <span class="chip">${I.ICONS.friend}<span>3/5</span></span> <span class="chip">${I.ICONS.puzzle}<span>4/16</span></span></div></div></div>` +
        `<div class="grid">${ICON_KEYS.map(k => cell(k, I.ICONS[k], 'card')).join('')}${VEHICLE_KEYS.map(k => cell('veh:' + k, I.VEHICLE_ICONS[k], 'vcard')).join('')}</div>` +
        `<div class="discs">${WORLD_IDS.map(k => cell(k, I.WORLD_ICONS[k], 'disc')).join('')}</div>`;
      // every inlined svg must actually occupy space
      const empty = [];
      for (const s of sheet.querySelectorAll('svg')) { const b = s.getBoundingClientRect(); if (b.width < 8 || b.height < 8) empty.push(s.parentElement.className + '/' + (s.parentElement.nextSibling && s.parentElement.nextSibling.textContent)); }
      return { empty, height: document.body.scrollHeight };
    }, { ICON_KEYS, WORLD_IDS, VEHICLE_KEYS });
    t.eq(info.empty.join(','), '', 'svgs with no size');
    await page.waitForTimeout(150);
    const dir = path.join(H.ROOT, 'shots'); fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'icons.png');
    await page.screenshot({ path: file, fullPage: true });
    t.ok(fs.statSync(file).size > 20000, 'screenshot written');
    console.log(`    contact sheet: ${file} (${info.height}px tall)`);
  });

  await ctx.case('no page errors', async () => { t.eq(errors.join('\n'), '', 'page errors'); });
  await context.close();
}, { budget: 30000 });
