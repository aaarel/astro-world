// TEMPORARY stub used by build.sh only while src/08a_icons.js is unavailable.
const _stubSvg = (c) => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="${c}"/></svg>`;
const ICONS = new Proxy({}, { get: (t, k) => (typeof k === 'string' ? _stubSvg('#888') : undefined) });
const LOGO_SVG = '<svg viewBox="0 0 640 260"><text x="40" y="150" font-size="90" fill="#fff">ASTRO WORLD</text></svg>';
const PRESS_ANY_SVG = _stubSvg('#4fa3ff');
const WORLD_ICONS = new Proxy({}, { get: (t, k) => (typeof k === 'string' ? _stubSvg('#6fd05a') : undefined) });
const VEHICLE_ICONS = {};
function puzzleSvg(id, found, total) { return `<svg viewBox="0 0 100 100">${Array.from({ length: total }, (_, i) => `<rect data-cell="${i}" data-found="${i < found ? 1 : 0}" x="${(i % 5) * 20}" y="${Math.floor(i / 5) * 20}" width="20" height="20" fill="${i < found ? '#7dde6a' : '#ccc'}"/>`).join('')}</svg>`; }
function slotSvg(c) { return _stubSvg(c); }
function heartsSvg(n, total) { return Array.from({ length: total }, (_, i) => _stubSvg(i < n ? '#f55' : '#999')).join(''); }
