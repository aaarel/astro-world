#!/usr/bin/env node
// Makes small JPEG thumbnails for the README from the screenshots in shots/ (one per world + the screens).
//   node tools/thumbs.js            → docs/img/*.jpg (640 px wide)
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const SHOTS = path.join(ROOT, 'shots'), OUT = path.join(ROOT, 'docs', 'img');
fs.mkdirSync(OUT, { recursive: true });

function pick() {
  const files = fs.readdirSync(SHOTS).filter(f => f.endsWith('.png')).sort();
  const picks = {};
  for (const f of files) {
    const m = f.match(/^w(\d\d)-([a-z]+)-(\d\d)-(.+)\.png$/);
    if (m) { const key = `w${m[1]}-${m[2]}`; const idx = parseInt(m[3], 10); (picks[key] = picks[key] || []).push({ f, idx, what: m[4] }); }
  }
  const chosen = [];
  for (const [key, list] of Object.entries(picks)) { // prefer a mid-level shot of something happening, else the start
    list.sort((a, b) => a.idx - b.idx);
    const mid = list.find(x => x.idx > 0 && x.what !== 'end') || list[0];
    chosen.push({ name: key, file: mid.f });
  }
  for (const s of ['screen-title', 'screen-picker', 'screen-hud', 'screen-victory', 'screen-parent-controller', 'screen-parent-stats']) if (fs.existsSync(path.join(SHOTS, s + '.png'))) chosen.push({ name: s, file: s + '.png' });
  return chosen;
}

(async () => {
  const chosen = pick(); if (!chosen.length) { console.log('no shots found'); return; }
  const browser = await chromium.launch({ args: ['--disable-gpu', '--no-sandbox'] });
  const page = await browser.newPage();
  for (const c of chosen) {
    const data = fs.readFileSync(path.join(SHOTS, c.file)).toString('base64');
    const jpg = await page.evaluate(async (b64) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const w = 640, h = Math.round(img.height * 640 / img.width); const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(img, 0, 0, w, h); return cv.toDataURL('image/jpeg', 0.82).split(',')[1];
    }, data);
    fs.writeFileSync(path.join(OUT, c.name + '.jpg'), Buffer.from(jpg, 'base64'));
    console.log('wrote docs/img/' + c.name + '.jpg  (from ' + c.file + ')');
  }
  await browser.close();
})();
