// ───────────────────────────────────────────────────────────────────────────
// 08a_icons.js — all 2D art as inline SVG strings
//   ICONS            picture-button / HUD glyphs             (viewBox 0 0 100 100)
//   LOGO_SVG         title logo                              (viewBox 0 0 640 260)
//   WORLD_ICONS      one round illustrated disc per world    (viewBox 0 0 100 100)
//   VEHICLE_ICONS    small vehicle pictures for the victory / next-world screens
//   PRESS_ANY_SVG    animated "press a button" controller (SMIL only, no script)
//   puzzleSvg(worldId, found, total)   slotSvg(colorHex)   heartsSvg(n, total)
//
// Conventions: no external references, no <script>, no words (the player
// cannot read — even the logo letters are stroked paths), every gradient /
// clip id is prefixed with the icon's name so any number of icons can share
// one page. Everything is built once at load time from small helpers inside
// one closure so no helper name leaks into the shared module scope.
// ───────────────────────────────────────────────────────────────────────────
const { ICONS, LOGO_SVG, WORLD_ICONS, VEHICLE_ICONS, PRESS_ANY_SVG, puzzleSvg, slotSvg, heartsSvg } = (() => {
  // ── palette ─────────────────────────────────────────────────────────────
  const INK = '#1e2440';
  const K = {
    sun: '#ffd34d', sunD: '#ff9f1c', sunL: '#fff3a8', coral: '#ff6b8a', coralD: '#d93868', red: '#ff3b5c',
    leaf: '#7dde6a', leafD: '#3fae4e', sky: '#6fd1ff', blue: '#4fa3ff', blueD: '#2a6fd6', grape: '#b07dff', grapeD: '#7c4fd0',
    mint: '#5cffd6', cyan: '#2ee6ff', orange: '#ff9d5c', orangeD: '#f26d21', grey: '#cfd5e6', greyD: '#8f99b8',
    slate: '#2d3350', white: '#fff', cream: '#fff6e0', brown: '#8a5a2b', brownD: '#5a3a1a',
  };

  // ── tiny SVG builders ───────────────────────────────────────────────────
  const N = v => String(Math.round(v * 10) / 10);
  const stopsOf = list => list.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}"${s.length > 2 ? ` stop-opacity="${s[2]}"` : ''}/>`).join('');
  // linear gradient: 'v' top→bottom (default), 'h' left→right, 'd' diagonal, or [x1,y1,x2,y2] in user units
  const lin = (id, list, dir = 'v') => {
    const user = Array.isArray(dir);
    const v = user ? dir : dir === 'h' ? [0, 0, 1, 0] : dir === 'd' ? [0, 0, 1, 1] : [0, 0, 0, 1];
    return `<linearGradient id="${id}" x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}"${user ? ' gradientUnits="userSpaceOnUse"' : ''}>${stopsOf(list)}</linearGradient>`;
  };
  // radial gradient (object bounding box by default; user=true for user units)
  const rad = (id, list, cx = 0.5, cy = 0.5, r = 0.5, fx = cx, fy = cy, user = false) =>
    `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}" fx="${fx}" fy="${fy}"${user ? ' gradientUnits="userSpaceOnUse"' : ''}>${stopsOf(list)}</radialGradient>`;
  const U = id => `url(#${id})`;
  // chunky outer outline: paint-order keeps the stroke behind the fill
  const OUT = (w = 5, color = INK) => `stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke"`;
  const LINE = (w, color = INK) => `fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
  const shine = (cx, cy, rx, ry, rot = -35, op = 0.55) => `<ellipse cx="${N(cx)}" cy="${N(cy)}" rx="${N(rx)}" ry="${N(ry)}" transform="rotate(${rot} ${N(cx)} ${N(cy)})" fill="#fff" opacity="${op}"/>`;
  const svgIcon = (inner, defsStr = '', attrs = '') => `<svg viewBox="0 0 100 100"${attrs ? ' ' + attrs : ''}>${defsStr ? `<defs>${defsStr}</defs>` : ''}${inner}</svg>`;
  const G = (x, y, s = 1, rot = 0, inner = '') => `<g transform="translate(${N(x)} ${N(y)})${rot ? ` rotate(${rot})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${inner}</g>`;
  const circle = (cx, cy, r, fill, extra = '') => `<circle cx="${N(cx)}" cy="${N(cy)}" r="${N(r)}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
  const rect = (x, y, w, h, rx, fill, extra = '') => `<rect x="${N(x)}" y="${N(y)}" width="${N(w)}" height="${N(h)}" rx="${rx}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
  const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
  const line = (d, w, color = INK, extra = '') => `<path d="${d}" ${LINE(w, color)}${extra ? ' ' + extra : ''}/>`;
  function starPath(cx, cy, r, ri = r * 0.5, n = 5, rot = -90) {
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const a = ((rot + (i * 180) / n) * Math.PI) / 180, rr = i % 2 ? ri : r;
      d += (i ? 'L' : 'M') + N(cx + rr * Math.cos(a)) + ' ' + N(cy + rr * Math.sin(a));
    }
    return d + 'Z';
  }
  const twinkle = (cx, cy, r, fill = '#fff', op = 1) => path(starPath(cx, cy, r, r * 0.3, 4), fill, `opacity="${op}"`);
  // Z glyph as a stroked polyline (used for sleeping icons)
  const zee = (x, y, w, h, color = K.sky) => line(`M${x} ${y} H${x + w} L${x} ${y + h} H${x + w}`, h * 0.62) + line(`M${x} ${y} H${x + w} L${x} ${y + h} H${x + w}`, h * 0.3, color);
  // deterministic scatter (icons must not touch the gameplay rng)
  const scatter = (seed, n, fn) => {
    let s = seed >>> 0, out = '';
    for (let i = 0; i < n; i++) {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0; const x = ((s >>> 8) % 1000) / 10;
      s = (Math.imul(s, 1103515245) + 12345) >>> 0; const y = ((s >>> 8) % 1000) / 10;
      s = (Math.imul(s, 1103515245) + 12345) >>> 0; const t = ((s >>> 8) % 1000) / 1000;
      out += fn(x, y, t, i);
    }
    return out;
  };
  const starField = (seed, n, color = '#fff') => scatter(seed, n, (x, y, t) => circle(x, y, 0.7 + t * 1.1, color, `opacity="${N(0.5 + t * 0.5)}"`));
  const checkBadge = (cx, cy, r) => circle(cx, cy, r, K.leafD, OUT(3.5)) + line(`M${cx - r * 0.5} ${cy} L${cx - r * 0.1} ${cy + r * 0.4} L${cx + r * 0.55} ${cy - r * 0.45}`, r * 0.3, '#fff');
  const HEART = 'M50 88 C28 72 8 56 10 34 C11 18 24 10 36 14 C44 17 48 24 50 30 C52 24 56 17 64 14 C76 10 89 18 90 34 C92 56 72 72 50 88 Z';
  const PIECE = 'M30 30 H42 C42 18 58 18 58 30 H70 V42 C82 42 82 58 70 58 V70 H58 C58 58 42 58 42 70 H30 Z';

  // ── simple icons ────────────────────────────────────────────────────────
  const ICONS = {};

  ICONS.coin = svgIcon(
    circle(50, 50, 42, U('coin-g'), OUT(5)) + circle(50, 50, 32, 'none', 'stroke="#e39a1c" stroke-width="4"') +
    path(starPath(50, 49, 22, 10), '#fff0a8') + path(starPath(50, 52, 22, 10), U('coin-s'), 'stroke="#c97d10" stroke-width="2.5" stroke-linejoin="round"') +
    shine(33, 31, 9, 5, -40, 0.7),
    rad('coin-g', [[0, '#fff6b0'], [0.55, K.sun], [1, '#f0a020']], 0.35, 0.3, 0.8) + lin('coin-s', [[0, '#ffc34a'], [1, '#e8910f']]));

  // round robot face; body uses currentColor so CSS (or friendTinted/slotSvg) can tint it
  const friendArt = (big) => {
    const r = big ? 40 : 35, cy = big ? 54 : 58;
    return (big ? '' : rect(47, 12, 6, 14, 3, INK) + circle(50, 11, 6, K.coral, OUT(3)) +
      rect(5, cy - 8, 12, 18, 5, 'currentColor', OUT(4)) + rect(83, cy - 8, 12, 18, 5, 'currentColor', OUT(4))) +
      circle(50, cy, r, 'currentColor', OUT(5)) +
      `<ellipse cx="50" cy="${cy + 3}" rx="${N(r * 0.78)}" ry="${N(r * 0.62)}" fill="#fff" opacity=".93"/>` +
      circle(38, cy - 2, 7.5, INK) + circle(62, cy - 2, 7.5, INK) + circle(40.5, cy - 4.5, 2.8, '#fff') + circle(64.5, cy - 4.5, 2.8, '#fff') +
      line(`M38 ${cy + 10} Q50 ${cy + 21} 62 ${cy + 10}`, 4.5) +
      circle(29, cy + 7, 4, '#ff9db5', 'opacity=".8"') + circle(71, cy + 7, 4, '#ff9db5', 'opacity=".8"') +
      shine(34, cy - 24, 9, 4.5, -35, 0.45);
  };
  ICONS.friend = svgIcon(friendArt(false), '', 'color="#5cc8ff"');
  ICONS.friendTinted = hex => svgIcon(friendArt(false), '', `color="${hex}"`);
  const slotSvg = hex => svgIcon(friendArt(true), '', `color="${hex}"`);

  ICONS.star = svgIcon(path(starPath(50, 54, 44, 20), U('star-g'), OUT(5)) + shine(37, 40, 7, 4, -40, 0.75),
    rad('star-g', [[0, '#fff6b0'], [0.6, K.sun], [1, '#ffa726']], 0.4, 0.35, 0.75));
  ICONS.starEmpty = svgIcon(path(starPath(50, 54, 44, 20), '#dfe4f1', OUT(5, '#aab3cf')) + shine(37, 40, 7, 4, -40, 0.6));

  ICONS.lock = svgIcon(
    line('M32 50 V36 A18 18 0 0 1 68 36 V50', 14) + line('M32 50 V36 A18 18 0 0 1 68 36 V50', 7.5, '#d4dbec') + line('M36 48 V37 A14 14 0 0 1 50 23', 2.2, '#fff', 'opacity=".7"') +
    rect(20, 46, 60, 44, 11, U('lock-g'), OUT(5)) + circle(50, 63, 7, INK) + rect(46, 65, 8, 15, 4, INK) + shine(31, 55, 5, 3, -30, 0.6),
    lin('lock-g', [[0, '#ffe066'], [1, '#f0a020']]));

  ICONS.heart = svgIcon(path(HEART, U('heart-g'), OUT(5)) + shine(29, 36, 6, 10, 25, 0.5),
    rad('heart-g', [[0, '#ff9db5'], [0.5, '#ff5c8a'], [1, '#e0255e']], 0.35, 0.3, 0.85));
  ICONS.heartEmpty = svgIcon(path(HEART, '#d9dfee', OUT(5, '#9aa3c0')));

  ICONS.pause = svgIcon(rect(22, 18, 22, 64, 8, U('pause-g'), OUT(5)) + rect(56, 18, 22, 64, 8, U('pause-g'), OUT(5)) + shine(30, 28, 3, 6, 0, 0.5) + shine(64, 28, 3, 6, 0, 0.5),
    lin('pause-g', [[0, '#9fdcff'], [1, '#3a8dff']]));
  ICONS.resume = svgIcon(path('M30 18 L86 50 L30 82 Z', U('play-g'), OUT(6)) + shine(44, 36, 9, 4, -55, 0.5),
    lin('play-g', [[0, '#b6f58a'], [1, K.leafD]]));

  // circular arrow (play again): arc on a 27-radius circle plus a head along the tangent
  const AGAIN_ARC = 'M70.7 69.4 A27 27 0 1 1 63.5 28.6', AGAIN_HEAD = 'M53 38.7 L76.5 36.1 L67 14.5 Z';
  ICONS.again = svgIcon(
    line(AGAIN_ARC, 19) + path(AGAIN_HEAD, INK, OUT(9)) + line(AGAIN_ARC, 10, U('again-g')) + path(AGAIN_HEAD, K.orange) +
    line('M28 42 A24 24 0 0 1 40 30', 3, '#fff', 'opacity=".7"'),
    lin('again-g', [[0, '#ffc07a'], [1, K.orangeD]]));

  // stage picker: a little board of coloured discs
  ICONS.picker = svgIcon(rect(5, 12, 90, 76, 16, '#eef2ff', OUT(4, '#b9c4e6')) +
    [[24, 33, K.sky], [50, 33, K.leaf], [76, 33, K.coral], [24, 67, K.sun], [50, 67, K.grape], [76, 67, K.orange]]
      .map(([x, y, c]) => circle(x, y, 12, c, OUT(4)) + shine(x - 4, y - 4.5, 4, 2.2, -35, 0.7)).join(''));

  ICONS.next = svgIcon(path('M10 36 H52 V16 L92 50 L52 84 V64 H10 Z', U('next-g'), OUT(5)) + shine(36, 42, 16, 3.5, 0, 0.5),
    lin('next-g', [[0, '#b6f58a'], [1, K.leafD]]));
  ICONS.back = svgIcon(path('M90 36 H48 V16 L8 50 L48 84 V64 H90 Z', U('back-g'), OUT(5)) + shine(64, 42, 16, 3.5, 0, 0.5),
    lin('back-g', [[0, '#9fdcff'], [1, '#3a8dff']]));

  ICONS.checkpoint = svgIcon(
    `<ellipse cx="34" cy="87" rx="17" ry="6" fill="${K.greyD}" ${OUT(4)}/>` + rect(28, 10, 10, 78, 5, U('cp-pole'), OUT(4)) +
    path('M38 16 H86 L74 35 L86 54 H38 Z', U('cp-flag'), OUT(5)) + path(starPath(58, 35, 10, 4.5), '#fff', 'opacity=".95"') + shine(32, 24, 2, 8, 0, 0.6),
    lin('cp-pole', [[0, '#f4f6ff'], [1, '#aeb7d4']], 'h') + lin('cp-flag', [[0, '#ff8fa8'], [1, '#e8365f']]));

  ICONS.ammoStar = svgIcon(circle(50, 52, 47, U('ammo-glow')) + path(starPath(50, 54, 34, 15), U('ammo-g'), OUT(5)) + shine(40, 42, 7, 4, -40, 0.8) +
    twinkle(19, 22, 6) + twinkle(83, 27, 5) + twinkle(80, 82, 4) + line('M8 50 H16 M10 62 H18', 3.5, '#fff', 'opacity=".8"'),
    rad('ammo-glow', [[0, '#fff6b0', 0.95], [0.55, K.sun, 0.35], [1, K.sun, 0]]) + rad('ammo-g', [[0, '#fff6b0'], [0.6, K.sun], [1, '#ffa726']], 0.4, 0.35, 0.75));

  ICONS.fireball = svgIcon(
    path('M62 26 C44 20 26 28 6 40 C22 44 24 48 14 52 C28 52 30 58 12 66 C30 66 42 78 62 74 Z', U('fire-tail'), OUT(5)) +
    circle(64, 50, 26, U('fire-g'), OUT(5)) + circle(68, 53, 12, '#fff6b0', 'opacity=".9"') + shine(56, 37, 7, 3.5, -40, 0.8),
    lin('fire-tail', [[0, '#ff5a36'], [1, '#ffa21c']], 'h') + rad('fire-g', [[0, '#fff1a0'], [0.45, '#ffb020'], [1, '#ff4a2a']], 0.42, 0.38, 0.7));

  ICONS.puzzle = svgIcon(path(PIECE, U('puzzle-g'), OUT(5)) + shine(40, 39, 7, 4, -40, 0.55), lin('puzzle-g', [[0, '#c9a5ff'], [1, '#8c5cf0']], 'd'));

  // iridescent swirly ring
  const portalArt = (p, cx, cy, r) => {
    const q = r, pts = [[cx + q, cy], [cx, cy + q], [cx - q, cy], [cx, cy - q]];
    const arcs = ['#5cffd6', K.blue, K.grape, '#ff5ce1'].map((c, i) => line(`M${N(pts[i][0])} ${N(pts[i][1])} A${q} ${q} 0 0 1 ${N(pts[(i + 1) % 4][0])} ${N(pts[(i + 1) % 4][1])}`, r * 0.38, c)).join('');
    return circle(cx, cy, r * 1.45, U(p + '-glow')) + circle(cx, cy, r, 'none', `stroke="${INK}" stroke-width="${N(r * 0.62)}"`) + arcs +
      circle(cx, cy, r * 0.72, U(p + '-in')) + line(`M${cx} ${cy} C${cx + r * 0.2} ${cy - r * 0.2} ${cx + r * 0.45} ${cy} ${cx + r * 0.25} ${cy + r * 0.25} C${cx + r * 0.05} ${cy + r * 0.5} ${cx - r * 0.3} ${cy + r * 0.35} ${cx - r * 0.3} ${cy + r * 0.05} C${cx - r * 0.3} ${cy - r * 0.3} ${cx + r * 0.1} ${cy - r * 0.55} ${cx + r * 0.45} ${cy - r * 0.4}`, r * 0.1, '#d9c2ff', 'opacity=".85"') +
      line(`M${N(cx - r * 0.75)} ${N(cy - r * 0.45)} A${N(r * 0.9)} ${N(r * 0.9)} 0 0 1 ${N(cx - r * 0.3)} ${N(cy - r * 0.85)}`, r * 0.1, '#fff', 'opacity=".8"');
  };
  const portalDefs = p => rad(p + '-glow', [[0, K.grape, 0.55], [0.6, K.grape, 0.2], [1, K.grape, 0]]) + rad(p + '-in', [[0, '#3a1f7a'], [0.7, '#1a1040'], [1, '#2a6fd6']], 0.5, 0.5, 0.5, 0.4, 0.4);
  ICONS.portal = svgIcon(portalArt('portal', 50, 50, 32), portalDefs('portal'));

  // orange power glove: thumb + mitten drawn twice (ink silhouette, then fill) so the outline wraps the union
  const gloveShapes = (fill, extra) => rect(13, 40, 15, 32, 7.5, fill, `transform="rotate(-38 20.5 56)" ${extra}`) + path('M26 76 V42 C26 22 40 12 53 12 C70 12 80 24 80 44 V76 Z', fill, extra);
  ICONS.gloves = svgIcon(
    gloveShapes(INK, `stroke="${INK}" stroke-width="9" stroke-linejoin="round"`) + gloveShapes(U('glove-g'), '') +
    line('M40 19 V40 M53 13 V40 M66 18 V40', 3, INK, 'opacity=".4"') + circle(56, 54, 11, K.cyan, 'opacity=".35"') + circle(56, 54, 7, K.cyan, OUT(3)) + circle(54, 52, 2.2, '#fff', 'opacity=".9"') +
    rect(22, 72, 62, 18, 7, U('glove-cuff'), OUT(5)) + rect(28, 79, 50, 4, 2, K.cyan, 'opacity=".9"') + shine(38, 24, 4, 7, 20, 0.45),
    lin('glove-g', [[0, '#ffb06a'], [1, K.orangeD]], [0, 12, 0, 76]) + lin('glove-cuff', [[0, '#ff8a3a'], [1, '#c9521a']]));

  const gemArt = p => path('M20 42 L34 22 H66 L80 42 L50 86 Z', U(p + '-g'), OUT(5)) + path('M34 22 H66 L58 42 H42 Z', '#fff', 'opacity=".35"') +
    path('M20 42 H42 L50 86 Z', '#000', 'opacity=".12"') + path('M58 42 H80 L50 86 Z', '#fff', 'opacity=".14"') +
    line('M20 42 H80 M42 42 L50 86 L58 42 M34 22 L42 42 L50 22 L58 42 L66 22', 2, '#fff', 'opacity=".6"') + twinkle(30, 30, 5);
  const gemDefs = p => lin(p + '-g', [[0, '#b9f3ff'], [0.5, '#22b8e8'], [1, '#1570c8']]);
  ICONS.gem = svgIcon(gemArt('gem'), gemDefs('gem'));
  ICONS.crystal = svgIcon(gemArt('crystal'), gemDefs('crystal'));

  ICONS.bubble = svgIcon(circle(50, 50, 40, U('bubble-g'), `stroke="${K.blue}" stroke-width="3.5"`) + line('M24 46 A28 28 0 0 1 44 24', 6, '#fff', 'opacity=".9"') +
    circle(62, 28, 4, '#fff', 'opacity=".9"') + `<ellipse cx="62" cy="72" rx="9" ry="4" fill="#fff" opacity=".45"/>`,
    rad('bubble-g', [[0, '#eaf9ff', 0.4], [0.75, '#9fdcff', 0.35], [1, '#4fa3ff', 0.65]]));

  ICONS.check = svgIcon(circle(50, 50, 42, U('check-g'), OUT(5)) + line('M28 52 L44 68 L74 36', 13, '#fff') + shine(32, 30, 8, 4, -40, 0.4),
    rad('check-g', [[0, '#b6f58a'], [1, K.leafD]], 0.35, 0.3, 0.8));
  ICONS.cross = svgIcon(circle(50, 50, 42, U('cross-g'), OUT(5)) + line('M34 34 L66 66 M66 34 L34 66', 13, '#fff') + shine(32, 30, 8, 4, -40, 0.4),
    rad('cross-g', [[0, '#ff9db5'], [1, K.coralD]], 0.35, 0.3, 0.8));

  const notesArt = (fill, p) => line('M40 24 V72 M76 16 V64', 15) + line('M40 24 V72 M76 16 V64', 7, fill) + path('M40 22 L76 14 V30 L40 38 Z', fill, OUT(5)) +
    `<ellipse cx="31" cy="73" rx="12" ry="9" transform="rotate(-20 31 73)" fill="${fill}" ${OUT(5)}/><ellipse cx="67" cy="65" rx="12" ry="9" transform="rotate(-20 67 65)" fill="${fill}" ${OUT(5)}/>` +
    (p ? twinkle(88, 36, 5, K.sun) + twinkle(14, 40, 4, K.sun) : '');
  ICONS.musicOn = svgIcon(notesArt(U('music-g'), true), lin('music-g', [[0, '#c9a5ff'], [1, K.grapeD]]));
  ICONS.musicOff = svgIcon(notesArt('#b9c0d6', false) + line('M22 80 L80 22', 14, '#fff') + line('M22 80 L80 22', 8, K.red));

  ICONS.rumble = svgIcon(`<g transform="translate(10 10.4) scale(.8)">` +
    path('M26 30 H74 C86 30 90 42 90 56 C90 72 80 80 72 76 L64 66 H36 L28 76 C20 80 10 72 10 56 C10 42 14 30 26 30 Z', U('rumble-g'), OUT(5)) +
    circle(32, 50, 7, INK) + circle(32, 50, 5, K.greyD) + circle(68, 46, 4.5, K.coral, OUT(2.5)) + circle(76, 54, 4.5, K.sun, OUT(2.5)) + '</g>' +
    line('M12 32 Q4 50 12 68 M88 32 Q96 50 88 68', 5, K.blue) + line('M4 38 Q-1 50 4 62 M96 38 Q101 50 96 62', 4, K.blue, 'opacity=".5"'),
    lin('rumble-g', [[0, '#5a6388'], [1, K.slate]]));

  ICONS.cam = svgIcon(rect(34, 18, 24, 14, 5, '#3a8dff', OUT(4)) + rect(12, 28, 76, 54, 12, U('cam-g'), OUT(5)) + rect(64, 22, 10, 8, 2, K.sun, OUT(3)) +
    circle(46, 55, 18, K.slate, OUT(4)) + circle(46, 55, 12.5, U('cam-lens')) + circle(41, 50, 3.5, '#fff', 'opacity=".9"') + circle(76, 44, 4, K.sun, OUT(3)) + shine(24, 36, 6, 2.5, 0, 0.5),
    lin('cam-g', [[0, '#8be0ff'], [1, '#2f8ad0']]) + rad('cam-lens', [[0, '#8fd3ff'], [0.6, K.blueD], [1, '#143a7a']], 0.5, 0.5, 0.5, 0.35, 0.3));

  ICONS.speaker = svgIcon(path('M14 40 H30 L52 22 V78 L30 60 H14 Z', U('spk-g'), OUT(5)) + line('M62 38 A16 16 0 0 1 62 62', 6, K.blue) + line('M72 28 A30 30 0 0 1 72 72', 6, K.blue, 'opacity=".55"') + shine(40, 36, 2.5, 8, 20, 0.5),
    lin('spk-g', [[0, '#9fdcff'], [1, '#3a8dff']]));

  const teeth = (x, y, w, h, rx, fill) => [0, 45, 90, 135, 180, 225, 270, 315].map(a => rect(x, y, w, h, rx, fill, `transform="rotate(${a} 50 50)"`)).join('');
  ICONS.gear = svgIcon(teeth(42, 8, 16, 24, 6, INK) + circle(50, 50, 33, INK) + teeth(45, 11, 10, 22, 4, U('gear-g')) + circle(50, 50, 28, U('gear-g')) +
    circle(50, 50, 11, '#eef1fa', `stroke="${INK}" stroke-width="4"`) + shine(38, 36, 6, 3, -40, 0.45),
    lin('gear-g', [[0, '#c9d2ec'], [1, '#7c88b4']]));

  ICONS.warning = svgIcon(path('M50 14 L90 84 H10 Z', U('warn-g'), OUT(7)) + rect(45, 36, 10, 26, 5, INK) + circle(50, 72, 6, INK) + shine(38, 50, 3, 10, 28, 0.5),
    lin('warn-g', [[0, '#ffe066'], [1, '#ffb020']]));

  ICONS.zzz = svgIcon(zee(12, 68, 16, 14) + zee(36, 44, 22, 19) + zee(62, 14, 28, 24));

  ICONS.home = svgIcon(rect(62, 22, 12, 22, 2, '#c0506a', OUT(4)) + rect(24, 46, 52, 42, 4, U('home-wall'), OUT(5)) + path('M8 52 L50 14 L92 52 Z', U('home-roof'), OUT(5)) +
    rect(42, 62, 16, 26, 6, U('home-door'), OUT(4)) + rect(28, 58, 11, 11, 2.5, K.sky, OUT(3.5)) + rect(61, 58, 11, 11, 2.5, K.sky, OUT(3.5)) + circle(54, 76, 1.8, INK),
    lin('home-wall', [[0, K.cream], [1, '#f6dfb0']]) + lin('home-roof', [[0, '#ff8fa8'], [1, '#e8365f']]) + lin('home-door', [[0, '#6fd1ff'], [1, '#2a6fd6']]));

  // a hand (grab hint): cartoon glove built as an outlined union of rounded shapes
  const handShapes = (fill, extra) => [[30, 26], [41, 17], [52, 19], [63, 28]].map(([x, y]) => rect(x, y, 10.5, 42, 5.25, fill, extra)).join('') +
    rect(30, 44, 43.5, 36, 14, fill, extra) + rect(16, 46, 11, 30, 5.5, fill, `transform="rotate(-32 21.5 61)" ${extra}`);
  ICONS.hand = svgIcon(handShapes(INK, `stroke="${INK}" stroke-width="8" stroke-linejoin="round"`) + handShapes('#fff', '') +
    line('M40.5 46 V58 M51.5 46 V58 M62.5 48 V58', 2.5, INK, 'opacity=".4"') + rect(32, 76, 40, 13, 5, K.sky, OUT(4)) + twinkle(84, 22, 6, K.sun) + twinkle(14, 26, 4, K.sun));

  ICONS.leoFace = svgIcon(rect(47, 4, 6, 12, 3, INK) + circle(50, 5, 5, K.coral, OUT(3)) + circle(12, 54, 8, '#bcd3ff', OUT(4)) + circle(88, 54, 8, '#bcd3ff', OUT(4)) +
    circle(50, 54, 38, U('leo-g'), OUT(5)) + `<ellipse cx="50" cy="56" rx="29" ry="22" fill="#dfe7f7" opacity=".9"/>` +
    circle(38, 52, 11, K.sky, 'opacity=".4"') + circle(62, 52, 11, K.sky, 'opacity=".4"') + circle(38, 52, 7.5, U('leo-eye')) + circle(62, 52, 7.5, U('leo-eye')) +
    line('M40 68 Q50 76 60 68', 3.5, K.blue) + shine(34, 30, 10, 5, -35, 0.7),
    rad('leo-g', [[0, '#fff'], [0.7, '#f4f7ff'], [1, '#c9d4ee']], 0.4, 0.35, 0.75) + rad('leo-eye', [[0, '#fff'], [0.35, '#9fdcff'], [1, K.blueD]]));

  ICONS.key = svgIcon(G(50, 50, 1, -40, G(-50, -50, 1, 0,
    circle(26, 50, 15, 'none', `stroke="${INK}" stroke-width="15"`) + circle(26, 50, 15, 'none', `stroke="${U('key-g')}" stroke-width="9"`) +
    rect(38, 45.5, 48, 9, 4.5, U('key-g'), OUT(4)) + rect(68, 52, 7, 12, 2, U('key-g'), OUT(3.5)) + rect(78, 52, 6, 10, 2, U('key-g'), OUT(3.5)) +
    line('M44 48 H70', 2, '#fff', 'opacity=".6"'))),
    lin('key-g', [[0, '#ffe066'], [1, '#f0a020']]));

  // controller buttons: the glyphs are strokes, not text
  const roundButton = (p, color, glyph, dark) => svgIcon(circle(50, 50, 38, U(p + '-g'), OUT(5)) + line('M24 40 A30 30 0 0 1 40 22', 5, '#fff', 'opacity=".55"') + line(glyph, 9, '#fff'),
    rad(p + '-g', [[0, color], [1, dark]], 0.4, 0.35, 0.8));
  ICONS.plusButton = roundButton('plusbtn', '#5a6388', 'M50 34 V66 M34 50 H66', K.slate);
  ICONS.aButton = roundButton('abtn', '#ff8fa8', 'M35 68 L50 32 L65 68 M41 56 H59', K.coralD);
  ICONS.bButton = roundButton('bbtn', '#ffe066', 'M38 68 V32 H52 A9 9 0 0 1 52 50 H38 M52 50 H55 A9 9 0 0 1 55 68 H38', '#f0a020');
  ICONS.xButton = roundButton('xbtn', '#8fd3ff', 'M36 32 L64 68 M64 32 L36 68', K.blueD);
  ICONS.yButton = roundButton('ybtn', '#b6f58a', 'M36 32 L50 50 L64 32 M50 50 V68', K.leafD);

  ICONS.stick = svgIcon(circle(50, 50, 42, K.slate, OUT(5)) + circle(50, 50, 32, U('stick-g')) + circle(50, 50, 19, INK, 'opacity=".35"') + circle(50, 50, 24, 'none', 'stroke="#fff" stroke-width="2" opacity=".3"') +
    ['M50 4 L44 12 H56 Z', 'M50 96 L44 88 H56 Z', 'M4 50 L12 44 V56 Z', 'M96 50 L88 44 V56 Z'].map(d => path(d, '#fff', 'opacity=".85"')).join('') + shine(40, 38, 7, 4, -40, 0.5),
    rad('stick-g', [[0, '#a6afd0'], [1, '#3a4260']], 0.5, 0.5, 0.5, 0.38, 0.33));
  ICONS.dpad = svgIcon(path('M36 8 H64 V36 H92 V64 H64 V92 H36 V64 H8 V36 H36 Z', U('dpad-g'), OUT(5)) +
    ['M50 16 L43 27 H57 Z', 'M50 84 L43 73 H57 Z', 'M16 50 L27 43 V57 Z', 'M84 50 L73 43 V57 Z'].map(d => path(d, '#fff', 'opacity=".7"')).join('') + circle(50, 50, 6, INK, 'opacity=".35"'),
    lin('dpad-g', [[0, '#5a6388'], [1, K.slate]]));

  // ── the controller family (Switch-Pro-style pad, front view) ────────────
  const padArt = (p, mode) => {
    const sleep = mode === 'sleep', bright = mode === 'press';
    const d = lin(p + '-body', sleep ? [[0, '#c3c8d9'], [1, '#858ca6']] : bright ? [[0, '#6a739c'], [1, '#2f3760']] : [[0, '#4f5880'], [1, '#232946']]) + rad(p + '-stick', [[0, '#a6afd0'], [1, '#3a4260']], 0.5, 0.5, 0.5, 0.4, 0.35) +
      (bright ? rad(p + '-halo', [[0, '#9fdcff', 0.35], [0.6, '#9fdcff', 0.12], [1, '#9fdcff', 0]]) : '');
    const col = c => (sleep ? '#9ea4ba' : c);
    const btn = (cx, cy, c, glow) => (glow && !sleep ? circle(cx, cy, 9.5, c, 'opacity=".35"') : '') + circle(cx, cy, 5, col(c), OUT(2.5));
    const body = (bright ? circle(50, 56, 50, U(p + '-halo')) : '') +
      path('M24 24 H76 C86 24 92 30 93 40 L97 72 C98 84 90 93 81 92 C73 91 68 84 66 76 Q58 70 50 70 Q42 70 34 76 C32 84 27 91 19 92 C10 93 2 84 3 72 L7 40 C8 30 14 24 24 24 Z', U(p + '-body'), OUT(4)) +
      path('M26 29 H74 C80 29 84 32 86 37 H14 C16 32 20 29 26 29 Z', '#fff', 'opacity=".14"');
    const sticks = circle(28, 43, 10.5, INK) + circle(28, 43, 8, U(p + '-stick')) + circle(28, 43, 3.5, INK, 'opacity=".4"') + circle(62, 63, 8.5, INK) + circle(62, 63, 6.3, U(p + '-stick'));
    const dpad = path('M31 55 H37 V61 H43 V67 H37 V73 H31 V67 H25 V61 H31 Z', INK);
    const small = rect(38, 30, 7, 2.6, 1.3, '#9aa3c6') + line('M58.5 31.3 H64.5 M61.5 28.3 V34.3', 2.6, '#9aa3c6') + circle(49, 63, 2.6, '#9aa3c6');
    const face = btn(75, 31, K.blue) + btn(65, 41, K.leaf) + btn(85, 41, K.coral, true) + btn(75, 51, K.sun, true);
    const press = sleep ? '' : circle(75, 51, 7.5, 'none', 'stroke="#fff" stroke-width="2" opacity=".9"');
    return { defs: d, body: body + sticks + dpad + small + face + press };
  };
  const padSvg = (p, mode, extra = '') => { const a = padArt(p, mode); return svgIcon(a.body + extra, a.defs); };
  const noLink = circle(14, 16, 12, '#fff', OUT(3)) + line('M14 8 V24 L19 19 L9 13 M14 8 L19 13 L9 19', 2.2, K.greyD) + line('M7 23 L21 9', 3, K.red);
  ICONS.controller = padSvg('pad', 'normal');
  ICONS.controllerSleep = padSvg('padz', 'sleep', zee(56, 18, 7, 6) + zee(66, 10, 9, 8) + zee(78, 2, 12, 10) + noLink);
  ICONS.controllerOk = padSvg('padok', 'ok', checkBadge(82, 80, 15));
  const ring = (cx, cy, c, begin) => `<circle cx="${cx}" cy="${cy}" r="6" fill="none" stroke="${c}" stroke-width="3.5"><animate attributeName="r" values="6;18" dur="1.4s" begin="${begin}" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1.4s" begin="${begin}" repeatCount="indefinite"/></circle>`;
  const PRESS_ANY_SVG = padSvg('pany', 'press', ring(85, 41, K.coral, '0s') + ring(75, 51, K.sun, '0.7s') + ring(85, 41, '#fff', '0.35s') + ring(75, 51, '#fff', '1.05s'));

  // ── props and vehicles (flat colours only: no ids, so they can repeat) ──
  // all drawn around (0,0) so they can be placed with G(x, y, scale, rot, art)
  const rocketArt = path('M-12 22 C-12 34 -6 42 0 50 C6 42 12 34 12 22 Z', '#ff8a2a', OUT(4)) + path('M-6 22 C-6 30 -3 36 0 40 C3 36 6 30 6 22 Z', '#ffe066') +
    path('M-20 4 C-30 10 -34 22 -32 32 L-18 22 Z', K.red, OUT(4)) + path('M20 4 C30 10 34 22 32 32 L18 22 Z', K.red, OUT(4)) +
    path('M0 -42 C18 -28 22 -6 22 18 H-22 C-22 -6 -18 -28 0 -42 Z', '#f6f8ff', OUT(4)) + path('M0 -42 C9 -35 14 -27 17 -16 H-17 C-14 -27 -9 -35 0 -42 Z', K.red) +
    line('M-17 -16 H17', 2.5) + line('M8 -30 C14 -20 16 -6 16 10', 3, '#000', 'opacity=".08"') + line('M-11 -26 C-14 -16 -15 -4 -15 10', 3, '#fff', 'opacity=".8"') +
    circle(0, -2, 9, '#5cc8ff', OUT(4)) + circle(-3, -5, 3, '#fff', 'opacity=".85"') + rect(-16, 14, 32, 8, 3, K.greyD, OUT(3));
  const subArt = `<ellipse cx="0" cy="0" rx="27" ry="12" fill="${K.sun}" ${OUT(3.5)}/>` + path('M-9 -10 V-21 H9 V-10 Z', '#ffb020', OUT(3)) + line('M3 -21 V-28 H11', 3.5) + line('M3 -21 V-28 H11', 1.5, '#ffe066') +
    [-12, 0, 12].map(x => circle(x, 0, 3.8, '#5cc8ff', OUT(2.5))).join('') + line('M-27 -7 V7', 3) + `<ellipse cx="-30" cy="-5" rx="3" ry="5" fill="${K.greyD}" ${OUT(2)}/><ellipse cx="-30" cy="5" rx="3" ry="5" fill="${K.greyD}" ${OUT(2)}/>` +
    `<ellipse cx="-4" cy="-6" rx="12" ry="2.5" fill="#fff" opacity=".35"/>`;
  const starshipArt = line('M-26 0 H-44', 5, K.cyan, 'opacity=".45"') + path('M24 0 C14 -10 -16 -10 -24 -2 L-24 2 C-16 10 14 10 24 0 Z', '#eef2ff', OUT(3)) +
    path('M-14 -4 L-20 -17 L-4 -6 Z', '#ff5c8a', OUT(2.5)) + path('M-14 4 L-20 17 L-4 6 Z', '#ff5c8a', OUT(2.5)) + `<ellipse cx="5" cy="-1" rx="7" ry="4" fill="#5cc8ff" ${OUT(2)}/>` +
    circle(-25, 0, 4.5, K.cyan) + circle(-25, 0, 2, '#fff');
  const balloonArt = (c1, c2) => path('M0 -28 C18 -28 22 -8 14 6 C10 14 4 18 0 22 C-4 18 -10 14 -14 6 C-22 -8 -18 -28 0 -28 Z', c1, OUT(3)) +
    line('M-7 -26 C-9 -10 -7 6 -3 20 M7 -26 C9 -10 7 6 3 20', 4, c2, 'opacity=".9"') + line('M-10 12 L-5 26 M10 12 L5 26', 1.5) +
    rect(-6, 26, 12, 9, 2, '#b57a3a', OUT(2.5)) + shine(-6, -16, 2.5, 6, 10, 0.5);
  const parrotArt = path('M-2 18 L-6 34 L0 30 L4 36 L6 20 Z', K.blue, OUT(2.5)) + path('M0 -14 C12 -14 14 4 8 14 C6 20 -2 24 -6 20 C-12 14 -12 -10 0 -14 Z', K.red, OUT(3)) +
    path('M2 -4 C12 -2 14 10 8 16 C6 8 2 4 -2 0 Z', K.blue, OUT(2.5)) + path('M4 2 C8 4 9 9 6 12 C5 8 3 6 1 4 Z', K.sun) +
    circle(-2, -16, 8.5, K.red, OUT(3)) + path('M-9 -17 C-17 -17 -17 -8 -10 -10 Z', '#ffb020', OUT(2.5)) + circle(-4, -18, 3.2, '#fff') + circle(-4.5, -18, 1.6, INK) +
    line('M-2 20 L-4 25 M2 20 L4 25', 2, '#ffb020');
  const dragonArt = line('M20 10 C30 6 36 14 30 22', 8) + line('M20 10 C30 6 36 14 30 22', 5, '#5fcf5a') + path('M28 20 L36 26 L27 29 Z', K.sun, OUT(2)) +
    path('M2 -2 C4 -16 16 -26 28 -22 C22 -16 22 -10 20 -4 C14 -9 8 -6 2 -2 Z', K.orange, OUT(2.5)) + line('M6 -6 C12 -14 18 -18 24 -20', 1.5, '#fff', 'opacity=".4"') +
    [[-4, -4], [4, -5], [12, -2]].map(([x, y]) => path(`M${x - 3} ${y + 3} L${x} ${y - 5} L${x + 3} ${y + 3} Z`, K.sun, OUT(2))).join('') +
    `<ellipse cx="6" cy="8" rx="16" ry="11" fill="#5fcf5a" ${OUT(3)}/><ellipse cx="4" cy="11" rx="9" ry="6" fill="#d8ff9a"/>` +
    `<ellipse cx="-4" cy="18" rx="5.5" ry="3.2" fill="#5fcf5a" ${OUT(2.5)}/><ellipse cx="12" cy="18" rx="5.5" ry="3.2" fill="#5fcf5a" ${OUT(2.5)}/>` +
    path('M-18 -18 L-22 -28 L-13 -20 Z', K.sun, OUT(2)) + path('M-10 -19 L-8 -29 L-3 -18 Z', K.sun, OUT(2)) +
    circle(-14, -8, 11.5, '#5fcf5a', OUT(3)) + `<ellipse cx="-25" cy="-3" rx="8.5" ry="6" fill="#8fe08a" ${OUT(2.5)}/>` + circle(-29, -5, 1.3, INK) + circle(-24, -6, 1.3, INK) + line('M-31 0 Q-25 4 -19 1', 1.8) +
    circle(-13, -11, 4.2, '#fff') + circle(-12.5, -11, 2.1, INK) + circle(-11.5, -12.2, 0.8, '#fff') + circle(-6, -3, 2.5, '#ff9db5', 'opacity=".7"') + twinkle(-38, -2, 4, K.orange) + twinkle(-36, 3, 2.5, K.sun);
  const owlArt = path('M-16 -4 C-18 20 18 20 16 -4 C14 -22 -14 -22 -16 -4 Z', '#9a6236', OUT(3.5)) + `<ellipse cx="0" cy="6" rx="10" ry="10" fill="#e8c69a"/>` +
    line('M-5 1 L-3 4 L-1 1 L1 4 L3 1 L5 4 M-5 7 L-3 10 L-1 7 L1 10 L3 7 L5 10', 1.4, '#b07a4a') +
    path('M-16 -4 C-26 2 -26 16 -14 18 C-12 12 -14 4 -16 -4 Z', '#7a4a24', OUT(2.5)) + path('M16 -4 C26 2 26 16 14 18 C12 12 14 4 16 -4 Z', '#7a4a24', OUT(2.5)) +
    path('M-13 -15 L-18 -27 L-5 -19 Z', '#7a4a24', OUT(2.5)) + path('M13 -15 L18 -27 L5 -19 Z', '#7a4a24', OUT(2.5)) +
    circle(-6.5, -8, 8, '#f4e2c4', OUT(2.5)) + circle(6.5, -8, 8, '#f4e2c4', OUT(2.5)) + circle(-6.5, -8, 4.6, INK) + circle(6.5, -8, 4.6, INK) + circle(-5, -9.5, 1.6, '#fff') + circle(8, -9.5, 1.6, '#fff') +
    path('M-3 -2 L3 -2 L0 4 Z', '#ffb020', OUT(2)) + line('M-5 18 V22 M-8 22 H-2 M5 18 V22 M2 22 H8', 2, '#ffb020');
  const gooseArt = circle(0, 2, 22, K.sun, 'opacity=".25"') + path('M-12 2 L-20 -3 L-15 5 Z', '#ffe680', OUT(2.5)) + `<ellipse cx="0" cy="4" rx="12" ry="8" fill="${K.sun}" ${OUT(3)}/>` +
    line('M8 2 C14 -4 12 -12 8 -14', 8) + line('M8 2 C14 -4 12 -12 8 -14', 5, K.sun) + circle(8, -16, 5.2, K.sun, OUT(2.5)) + path('M12 -16 L19 -14 L12 -12 Z', K.orange, OUT(2)) + circle(9, -17, 1.1, INK) +
    path('M-4 2 C-2 -6 8 -6 8 2 C4 4 0 6 -4 2 Z', '#ffe680', OUT(2)) + line('M-3 12 V16 M3 12 V16', 2.5, K.orange) + `<ellipse cx="-2" cy="19" rx="4" ry="3" fill="#ffe680" ${OUT(2)}/>`;
  const tophatArt = path('M-10 8 L-11 -14 H11 L10 8 Z', '#2a2a3a', OUT(2.5)) + rect(-11, -2, 22, 6, 1, K.grape) + `<ellipse cx="0" cy="8" rx="18" ry="4.5" fill="#2a2a3a" ${OUT(2.5)}/>` +
    line('M-7 -11 V-4', 2, '#fff', 'opacity=".35"') + twinkle(9, -8, 3, '#fff', 0.9);
  const jellyfishArt = path('M-15 2 C-15 -16 15 -16 15 2 Z', '#ff9db5', OUT(3)) + line('M-15 2 Q-10 7 -5 2 Q0 7 5 2 Q10 7 15 2', 3, K.coral) +
    line('M-8 5 C-10 14 -4 16 -8 26 M0 5 C2 14 -2 18 0 28 M8 5 C10 14 4 16 8 26', 2.5, '#ff8fa8') + circle(-5, -4, 1.4, INK) + circle(5, -4, 1.4, INK) + line('M-3 0 Q0 2.5 3 0', 1.5) + shine(-6, -8, 3, 1.5, -30, 0.7);
  const cloud = (x, y, s, fill = '#fff', op = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}" opacity="${op}"><circle cx="-10" cy="2" r="8"/><circle cx="0" cy="-3" r="10"/><circle cx="11" cy="2" r="8"/><rect x="-16" y="2" width="33" height="8" rx="4"/></g>`;
  const sunArt = (x, y, r) => circle(x, y, r * 1.7, K.sun, 'opacity=".25"') + circle(x, y, r, '#ffe066', 'stroke="#ffb020" stroke-width="2.5"');
  const roundTree = (x, y, s, c1, c2) => G(x, y, s, 0, rect(-3, -4, 6, 14, 2, K.brown, OUT(2.5)) + circle(0, -12, 11, c1, OUT(3)) + circle(-7, -6, 7, c1, OUT(3)) + circle(7, -6, 7, c1, OUT(3)) + circle(-7, -6, 7, c1) + circle(0, -12, 11, c1) + circle(-3, -15, 4, c2, 'opacity=".7"'));
  const lollipop = (x, y, s, c1, c2, stick = '#fff') => G(x, y, s, 0, line('M0 0 V24', 5) + line('M0 0 V24', 2.5, stick) + circle(0, 0, 10, c1, OUT(3)) + line('M0 0 C4 0 5 4 2 5 C-2 6 -5 2 -3 -2 C-1 -6 5 -5 6 0', 2.2, c2));
  const mushroom = (x, y, s) => G(x, y, s, 0, rect(-4, -5, 8, 12, 3, K.cream, OUT(2.5)) + path('M-13 -3 A13 11 0 0 1 13 -3 Z', K.red, OUT(3)) + circle(-6, -8, 2, '#fff') + circle(3, -11, 2.2, '#fff') + circle(8, -6, 1.6, '#fff'));
  const partyBalloon = (x, y, s, c) => G(x, y, s, 0, `<ellipse cx="0" cy="0" rx="8" ry="10" fill="${c}" ${OUT(2.5)}/>` + path('M0 10 L-2 13 H2 Z', c) + line('M0 13 C4 20 -4 26 0 32', 1.5) + shine(-3, -4, 2, 3.5, -20, 0.6));
  const lantern = (x, y, s) => G(x, y, s, 0, circle(0, 0, 12, K.sun, 'opacity=".3"') + line('M0 -16 V-9', 1.8, K.sun) + rect(-4, -10, 8, 2.5, 1, '#f0a020') + rect(-7, -8, 14, 16, 6, '#ff5c5c', OUT(2.5)) + rect(-4, 8, 8, 2.5, 1, '#f0a020') + line('M0 10 V16', 1.8, K.sun) + line('M-3 -5 V5', 1.5, '#ffd34d', 'opacity=".7"'));
  const featherArt = (x, y, s, rot) => G(x, y, s, rot, path('M0 -14 C8 -8 8 6 0 14 C-8 6 -8 -8 0 -14 Z', '#fff', OUT(2.5)) + line('M0 -12 V12', 1.5, '#aab3cf'));
  const cardArt = (x, y, rot, suit) => G(x, y, 1, rot, rect(-7, -10, 14, 20, 2, '#fff', OUT(2.5)) + (suit === 'heart' ? G(0, 0, 0.11, 0, path(HEART, K.red, `transform="translate(-50 -50)"`)) : path('M0 -5 C3 -2 6 0 4 3 C2 5 1 3 0 2 C-1 3 -2 5 -4 3 C-6 0 -3 -2 0 -5 Z M-1.5 3 L0 6 L1.5 3 Z', INK)));
  const teacupArt = `<ellipse cx="0" cy="9" rx="15" ry="3.5" fill="#fff" ${OUT(2)}/>` + line('M12 -2 C20 -2 20 6 11 6', 4) + line('M12 -2 C20 -2 20 6 11 6', 2, '#ff9db5') + path('M-12 -6 H12 L9 8 H-9 Z', '#ff9db5', OUT(2.5)) +
    `<ellipse cx="0" cy="-6" rx="12" ry="3" fill="#fff" ${OUT(2)}/>` + line('M-4 -12 C-6 -16 -2 -18 -4 -22 M4 -12 C2 -16 6 -18 4 -22', 2, '#fff', 'opacity=".85"');
  const watchArt = line('M9 -10 C16 -20 24 -18 28 -24', 2.5, '#e0a010') + rect(-2.5, -19, 5, 5, 1, '#e0a010', OUT(1.5)) + circle(0, 0, 13.5, K.sun, OUT(3)) + circle(0, 0, 10, '#fff', 'stroke="#e0a010" stroke-width="1.5"') +
    line('M0 -8 V-6 M0 8 V6 M-8 0 H-6 M8 0 H6', 1.5) + line('M0 0 V-6.5 M0 0 L4.5 2', 2) + circle(0, 0, 1.3, INK);
  const cartArt = path('M-14 -10 H12 L8 4 H-10 Z', '#dfe6fb', OUT(2.5)) + line('M-8 -6 H8 M-6 -1 H6 M-4 -10 V4 M2 -10 V4', 1.2, K.greyD) + line('M-14 -10 L-18 -17 H-23', 2.5) + line('M-10 4 L-9 8 H7', 2) +
    circle(-7, 9, 3, INK) + circle(6, 9, 3, INK) + circle(-7, 9, 1.2, '#fff') + circle(6, 9, 1.2, '#fff');
  const castleArt = rect(34, 14, 9, 12, 1, '#dfe6fb', OUT(2.5)) + rect(57, 14, 9, 12, 1, '#dfe6fb', OUT(2.5)) + rect(43, 8, 14, 18, 1, '#eef2ff', OUT(2.5)) +
    path('M32 15 L38.5 5 L45 15 Z', K.coral, OUT(2.5)) + path('M55 15 L61.5 5 L68 15 Z', K.coral, OUT(2.5)) + path('M41 9 L50 -3 L59 9 Z', K.coral, OUT(2.5)) +
    line('M50 -3 V-9', 1.5) + path('M50 -9 L56 -7 L50 -5 Z', K.sun) + rect(47.5, 15, 5, 7, 2.5, INK) + rect(37, 18, 3, 4, 1, INK) + rect(60, 18, 3, 4, 1, INK);

  // ── world scenes: each returns {defs, body} for a full 100×100 square ──
  // the disc shows the inscribed circle; the puzzle shows the whole square
  const planet = (cx, cy, r, fill, extra = '') => circle(cx, cy, r, fill, OUT(3.5) + ' ' + extra) + path(`M${N(cx - r)} ${cy} A${r} ${r} 0 0 0 ${N(cx + r)} ${cy} A${N(r * 0.75)} ${N(r * 0.75)} 0 0 1 ${N(cx - r)} ${cy} Z`, '#000', 'opacity=".12"') + shine(cx - r * 0.4, cy - r * 0.45, r * 0.28, r * 0.14, -35, 0.6);
  const SCENES = {
    island: p => ({
      defs: lin(p + '-sky', [[0, '#3ea0ff'], [1, '#c6f1ff']], [0, 0, 0, 78]) + lin(p + '-sea', [[0, '#39b8ff'], [1, '#1a5fd0']], [0, 76, 0, 100]) + lin(p + '-grass', [[0, '#a4f282'], [1, '#49b845']]) + lin(p + '-dirt', [[0, '#c98a4e'], [1, '#7a4a24']]),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + sunArt(81, 17, 8) + cloud(64, 36, 0.55, '#fff', 0.95) + cloud(20, 18, 0.7) +
        path('M0 78 Q12 73 25 78 T50 78 T75 78 T100 78 V100 H0 Z', U(p + '-sea')) + line('M8 88 Q16 84 24 88 M60 92 Q68 88 76 92', 2.5, '#fff', 'opacity=".6"') +
        path('M21 50 C24 72 76 72 79 50 Z', U(p + '-dirt'), OUT(3)) + `<ellipse cx="50" cy="50" rx="30" ry="8" fill="${U(p + '-grass')}" ${OUT(3)}/>` +
        path('M31 50 C28 40 30 30 38 22 L43 24 C36 32 35 42 37 50 Z', K.brown, OUT(3)) + circle(40, 22, 3.5, '#6a3f1a', OUT(2.5)) +
        [[-62, 16], [-28, 18], [12, 18], [48, 16], [84, 14]].map(([rot, len]) => G(40, 22, 1, rot, path(`M0 0 C6 -5 ${len * 0.7} -6 ${len} 0 C${len * 0.7} 6 6 5 0 0 Z`, K.leafD, OUT(2.5)) + line(`M2 0 H${len - 3}`, 1.2, '#b6f58a', 'opacity=".7"'))).join('') +
        roundTree(64, 48, 0.9, '#5fcf5a', '#b6f58a') + G(22, 28, 0.27, 38, rocketArt),
    }),
    reef: p => ({
      defs: lin(p + '-water', [[0, '#49d9ff'], [1, '#0e3fa8']], [0, 0, 0, 100]) + lin(p + '-sand', [[0, '#ffe6a8'], [1, '#e5b76a']]),
      body: rect(0, 0, 100, 100, 0, U(p + '-water')) + path('M28 0 H46 L38 62 H24 Z', '#fff', 'opacity=".12"') + path('M60 0 H72 L74 62 H60 Z', '#fff', 'opacity=".1"') +
        path('M0 84 Q25 76 50 84 T100 84 V100 H0 Z', U(p + '-sand')) + line('M14 86 C10 74 20 68 14 56', 4.5, '#2d8f3f') + line('M14 86 C10 74 20 68 14 56', 1.8, K.leaf) + line('M88 86 C92 74 84 68 90 58', 4.5, '#2d8f3f') +
        line('M68 86 V66 M68 76 L58 64 M58 70 L52 62 M68 70 L78 58 M78 66 L84 60 M68 80 L76 74', 8) + line('M68 86 V66 M68 76 L58 64 M58 70 L52 62 M68 70 L78 58 M78 66 L84 60 M68 80 L76 74', 5, K.coral) +
        line('M44 86 V76 M44 80 L39 74 M44 78 L49 72', 6.5) + line('M44 86 V76 M44 80 L39 74 M44 78 L49 72', 4, K.grape) +
        circle(30, 82, 9, K.orange, OUT(3)) + line('M24 80 Q30 74 36 80 M24 85 Q30 79 36 85', 2, '#d9541e') +
        [[20, 44, 3], [24, 34, 2], [80, 34, 2.6], [84, 24, 1.8], [50, 20, 2.2]].map(([x, y, r]) => circle(x, y, r, 'none', 'stroke="#fff" stroke-width="1.8" opacity=".75"')).join('') +
        G(26, 24, 0.9, 0, jellyfishArt) + G(62, 48, 0.62, 0, subArt),
    }),
    station: p => ({
      defs: rad(p + '-space', [[0, '#2a2f7a'], [1, '#0b0f3a']], 50, 50, 70, 50, 50, true) + lin(p + '-panel', [[0, '#7fd0ff'], [1, '#2a6fd6']]),
      body: rect(0, 0, 100, 100, 0, U(p + '-space')) + starField(7, 16) + twinkle(18, 20, 3) + twinkle(84, 70, 2.5) + planet(10, 96, 28, K.grape) +
        line('M20 52 A30 10 0 0 1 80 52', 9) + line('M20 52 A30 10 0 0 1 80 52', 5, '#aeb7d4') + rect(47, 24, 6, 50, 3, '#dfe6fb', OUT(2.5)) +
        [[26, 28], [54, 28], [26, 66], [54, 66]].map(([x, y]) => rect(x, y, 20, 10, 2, U(p + '-panel'), OUT(2.5)) + line(`M${x + 5} ${y} V${y + 10} M${x + 10} ${y} V${y + 10} M${x + 15} ${y} V${y + 10} M${x} ${y + 5} H${x + 20}`, 1, '#fff', 'opacity=".45"')).join('') +
        circle(50, 52, 11, '#dfe6fb', OUT(3.5)) + path('M42 50 A8 8 0 0 1 58 50 Z', K.cyan, 'opacity=".9"') + line('M20 52 A30 10 0 0 0 80 52', 9) + line('M20 52 A30 10 0 0 0 80 52', 5, '#aeb7d4') +
        [[20, 52], [35, 60], [50, 62], [65, 60], [80, 52]].map(([x, y]) => circle(x, y, 1.6, K.cyan)).join('') + line('M20 52 A30 10 0 0 0 80 52', 9, K.cyan, 'opacity=".25"') + G(74, 80, 0.5, -20, starshipArt),
    }),
    candy: p => ({
      defs: lin(p + '-sky', [[0, '#ff8fcf'], [1, '#ffe3f2']], [0, 0, 0, 80]) + lin(p + '-cake', [[0, '#ffb3d1'], [1, '#ff6b9e']]) + lin(p + '-ground', [[0, '#9ff5d0'], [1, '#5ad8a8']]),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + cloud(22, 30, 0.7, '#fff', 0.85) + path('M0 80 Q50 64 100 80 V100 H0 Z', U(p + '-ground')) +
        `<ellipse cx="50" cy="86" rx="31" ry="6" fill="#fff" ${OUT(3)}/>` + rect(24, 64, 52, 22, 5, U(p + '-cake'), OUT(3.5)) + rect(32, 46, 36, 20, 5, '#ffd1e3', OUT(3.5)) +
        path('M24 66 Q30 76 36 66 Q42 78 50 66 Q58 76 64 66 Q70 76 76 66 V63 H24 Z', K.cream, OUT(2.5)) + path('M32 48 Q38 56 44 48 Q50 58 56 48 Q62 56 68 48 V45 H32 Z', K.cream, OUT(2.5)) +
        line('M50 44 C52 38 56 38 56 34', 2) + circle(50, 43, 5, K.red, OUT(3)) + circle(48, 41, 1.5, '#fff') +
        lollipop(14, 54, 1, K.coral, '#fff') + lollipop(86, 58, 0.9, K.grape, '#fff') + rect(70, 72, 14, 14, 3, K.leaf, 'opacity=".9" ' + OUT(3)) + rect(6, 74, 12, 12, 3, K.sky, 'opacity=".9" ' + OUT(3)) +
        shine(74, 76, 3, 1.5, -40, 0.7) + G(76, 24, 0.55, 0, balloonArt(K.red, '#fff')),
    }),
    jungle: p => ({
      defs: lin(p + '-bg', [[0, '#1b6f3a'], [1, '#0b3d22']], [0, 0, 0, 100]) + rad(p + '-leaf', [[0, '#8ee07a'], [0.6, '#46b556'], [1, '#237a3a']], 0.5, 0.5, 0.5, 0.35, 0.3),
      body: rect(0, 0, 100, 100, 0, U(p + '-bg')) + [[20, 30, 26], [78, 26, 24], [50, 14, 22], [6, 62, 16]].map(([x, y, r]) => circle(x, y, r, U(p + '-leaf'), OUT(3))).join('') +
        line('M8 0 C14 20 4 30 12 50 M90 0 C84 16 94 26 88 46', 4, '#2d8f3f') + [[10, 18], [9, 40], [88, 20], [90, 36]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="2.5" fill="#5fcf5a"/>`).join('') +
        path('M0 84 Q50 72 100 84 V100 H0 Z', '#2f9a4a') + line('M0 85 Q50 73 100 85', 2.5, '#7dde6a', 'opacity=".6"') + mushroom(24, 82, 1) + mushroom(38, 86, 0.7) +
        line('M40 62 C55 58 70 60 92 52', 9) + line('M40 62 C55 58 70 60 92 52', 6, K.brown) + G(62, 46, 0.95, 0, parrotArt),
    }),
    squishy: p => ({
      defs: lin(p + '-sky', [[0, '#ffd0ee'], [1, '#fff0f8']], [0, 0, 0, 72]) + lin(p + '-sea', [[0, '#ff9fd1'], [1, '#e85ca8']], [0, 72, 0, 100]) +
        rad(p + '-mint', [[0, '#e2fff5'], [1, '#5ce0b8']], 0.5, 0.5, 0.5, 0.38, 0.32) + rad(p + '-lilac', [[0, '#f4ecff'], [1, K.grape]], 0.5, 0.5, 0.5, 0.38, 0.32) + rad(p + '-peach', [[0, '#fff3e0'], [1, '#ffb07a']], 0.5, 0.5, 0.5, 0.38, 0.32),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + path('M0 74 Q12 70 25 74 T50 74 T75 74 T100 74 V100 H0 Z', U(p + '-sea')) + line('M10 86 Q20 82 30 86 M62 90 Q72 86 82 90', 2.5, '#fff', 'opacity=".6"') +
        path('M30 25 C42 24 48 34 46 44 C44 54 38 60 28 58 C18 56 12 48 14 40 C16 32 20 26 30 25 Z', U(p + '-mint'), OUT(3)) + circle(26, 40, 2.2, INK) + circle(36, 40, 2.2, INK) + line('M27 47 Q31 51 35 47', 2) +
        path('M68 20 C78 20 84 30 82 38 C80 46 72 50 64 48 C56 46 54 36 56 30 C58 24 62 20 68 20 Z', U(p + '-lilac'), OUT(3)) + path('M58 56 C66 54 72 60 70 66 C68 72 62 76 54 72 C48 68 50 58 58 56 Z', U(p + '-peach'), OUT(3)) +
        shine(22, 32, 5, 2.5, -30, 0.7) + shine(62, 26, 4, 2, -30, 0.7) + G(84, 56, 0.4, 0, balloonArt(K.sun, K.coral)),
    }),
    dragon: p => ({
      defs: lin(p + '-sky', [[0, '#ff7a3d'], [0.6, '#ffb347'], [1, '#ffe08a']], [0, 0, 0, 86]) + lin(p + '-rock', [[0, '#6a4232'], [1, '#2c1a12']]),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + circle(72, 54, 15, '#fff1a0', 'opacity=".85"') + cloud(24, 24, 0.6, '#ffd9b0', 0.9) + path('M0 86 Q50 76 100 86 V100 H0 Z', '#3c2418') +
        path('M12 88 L32 40 H52 L74 88 Z', U(p + '-rock'), OUT(3.5)) + path('M32 40 H52 C50 48 44 50 42 44 C40 50 36 50 32 40 Z', '#ff5a1f') + line('M40 42 C38 56 44 62 40 72 M48 42 C50 54 46 60 50 70', 3.5, '#ffb020') +
        circle(44, 30, 6, '#d9d2e0', 'opacity=".85"') + circle(50, 22, 5, '#e8e2ee', 'opacity=".85"') + twinkle(60, 34, 3, K.orange) + twinkle(28, 30, 2.5, K.orange) + G(70, 66, 0.75, 0, dragonArt),
    }),
    gorilla: p => ({
      defs: rad(p + '-space', [[0, '#3b1f6e'], [1, '#120a2c']], 50, 50, 72, 50, 50, true) + rad(p + '-nebg', [[0, K.leaf, 0.55], [1, K.leaf, 0]]) + rad(p + '-nebp', [[0, '#c77dff', 0.6], [1, '#c77dff', 0]]),
      body: rect(0, 0, 100, 100, 0, U(p + '-space')) + `<ellipse cx="30" cy="30" rx="34" ry="22" fill="${U(p + '-nebg')}"/><ellipse cx="72" cy="72" rx="36" ry="24" fill="${U(p + '-nebp')}"/>` + starField(11, 14) +
        line('M60 14 C78 18 88 30 86 50', 16) + line('M60 14 C78 18 88 30 86 50', 11, K.sun) + line('M64 17 C76 22 84 32 83 44', 2.5, '#fff6b0', 'opacity=".8"') + circle(60, 14, 3, K.brown) + circle(86, 50, 3, K.brown) +
        G(44, 60, 1, 0, circle(-15, -12, 4.5, '#3b3b4a', OUT(2.5)) + circle(15, -12, 4.5, '#3b3b4a', OUT(2.5)) + line('M-18 8 C-30 12 -32 26 -26 30 M18 8 C30 12 32 26 26 30', 12) + line('M-18 8 C-30 12 -32 26 -26 30 M18 8 C30 12 32 26 26 30', 8, '#3b3b4a') +
          path('M-22 26 C-24 4 -10 -4 0 -4 C10 -4 24 4 22 26 Z', '#3b3b4a', OUT(3.5)) + `<ellipse cx="0" cy="16" rx="10" ry="9" fill="#5c5c70"/>` + circle(0, -14, 15, '#3b3b4a', OUT(3.5)) +
          `<ellipse cx="0" cy="-11" rx="10.5" ry="9.5" fill="#9a9ab2"/>` + line('M-9 -18 Q0 -22 9 -18', 2.5) + circle(-4, -15, 3.2, '#fff') + circle(4, -15, 3.2, '#fff') + circle(-3.5, -15, 1.7, INK) + circle(4.5, -15, 1.7, INK) +
          `<ellipse cx="-2.2" cy="-8" rx="1.3" ry="1" fill="${INK}"/><ellipse cx="2.2" cy="-8" rx="1.3" ry="1" fill="${INK}"/>` + path('M-6 -5 Q0 3 6 -5 Z', '#fff', OUT(2)) + line('M-6 -5 Q0 3 6 -5', 1.6)),
    }),
    tentacle: p => ({
      defs: lin(p + '-space', [[0, '#0a1a4a'], [1, '#071034']], [0, 0, 0, 100]) + rad(p + '-planet', [[0, '#ffb7a8'], [0.6, '#ff7a8a'], [1, '#c84a6a']], 0.5, 0.5, 0.5, 0.35, 0.3),
      body: rect(0, 0, 100, 100, 0, U(p + '-space')) + starField(5, 14) + `<ellipse cx="30" cy="40" rx="30" ry="18" fill="${K.blue}" opacity=".12"/>` +
        circle(62, 34, 22, U(p + '-planet'), OUT(3.5)) + [[56, 28, 3.5], [70, 42, 4], [66, 24, 2.5]].map(([x, y, r]) => circle(x, y, r, '#c84a6a', 'opacity=".55"')).join('') + shine(52, 22, 6, 3, -35, 0.6) +
        ['M2 100 C6 82 20 74 26 60 C30 52 24 46 18 46 C26 40 36 50 32 62 C26 76 18 84 20 100 Z', 'M42 100 C40 84 30 76 36 62 C40 52 54 50 58 58 C50 56 44 60 44 68 C44 80 54 88 56 100 Z', 'M80 100 C84 84 72 78 76 64 C78 56 88 52 94 56 C86 56 82 62 84 70 C86 82 96 88 98 100 Z']
          .map(d => path(d, '#8c4fe0', OUT(3))).join('') + [[20, 74], [24, 66], [26, 58], [46, 80], [48, 70], [50, 62], [88, 80], [86, 70]].map(([x, y]) => circle(x, y, 2, '#d9b8ff', 'opacity=".9"')).join(''),
    }),
    serpent: p => ({
      defs: rad(p + '-space', [[0, '#1e2a6e'], [1, '#0a0f30']], 50, 50, 72, 50, 50, true) + lin(p + '-em', [[0, '#7dde6a'], [1, '#1e8a4a']]),
      body: rect(0, 0, 100, 100, 0, U(p + '-space')) + starField(3, 16) + twinkle(80, 16, 3, K.sun) + twinkle(14, 80, 2.5, K.sun) +
        line('M22 30 C44 14 62 44 52 60 C42 76 66 90 86 72', 17) + line('M22 30 C44 14 62 44 52 60 C42 76 66 90 86 72', 12, U(p + '-em')) + line('M22 30 C44 14 62 44 52 60 C42 76 66 90 86 72', 5, K.sun, 'stroke-dasharray="4 4"') +
        path('M84 72 L93 68 L91 78 Z', K.sun, OUT(2.5)) + circle(22, 30, 10.5, '#5fcf5a', OUT(3)) + path('M15 22 L17 13 L21 21 Z', K.sun, OUT(2)) + path('M21 21 L25 12 L27 21 Z', K.sun, OUT(2)) +
        circle(18, 28, 3.8, '#fff') + circle(17, 28, 1.9, INK) + line('M12 34 L6 33 M12 34 L7 37', 2, K.red) + lantern(30, 76, 1) + lantern(74, 30, 0.9),
    }),
    camo: p => ({
      defs: lin(p + '-space', [[0, '#1a2a3a'], [1, '#0b141f']], [0, 0, 0, 100]) + `<clipPath id="${p}-pl"><circle cx="48" cy="52" r="36"/></clipPath>`,
      body: rect(0, 0, 100, 100, 0, U(p + '-space')) + starField(9, 12, '#cfe8ff') + circle(48, 52, 36, '#5f8f3a', OUT(4)) +
        `<g clip-path="url(#${p}-pl)">` + [[26, 36, 14, 9, -20, '#3f6a2a'], [58, 30, 12, 8, 15, '#8fb04a'], [40, 62, 16, 10, 10, '#6b5a3a'], [68, 60, 11, 8, -25, '#3f6a2a'], [20, 66, 10, 7, 30, '#8fb04a'], [52, 80, 14, 7, 0, '#3f6a2a']]
          .map(([x, y, rx, ry, rot, c]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="${c}"/>`).join('') + '</g>' +
        path('M12 52 A36 36 0 0 0 84 52 A27 27 0 0 1 12 52 Z', '#000', 'opacity=".14"') + shine(32, 34, 9, 4, -35, 0.45) +
        G(78, 46, 1, 0, line('M14 2 C24 0 26 10 20 12 C16 13 15 9 18 8', 6.5) + line('M14 2 C24 0 26 10 20 12 C16 13 15 9 18 8', 4, K.leaf) + `<ellipse cx="0" cy="0" rx="14" ry="9" fill="${K.leaf}" ${OUT(3)}/>` +
          line('M-4 -6 V4 M2 -7 V5 M8 -5 V3', 2, K.leafD) + `<ellipse cx="-6" cy="8" rx="3" ry="2" fill="${K.leaf}" ${OUT(2)}/><ellipse cx="8" cy="8" rx="3" ry="2" fill="${K.leaf}" ${OUT(2)}/>` +
          path('M-14 -10 L-10 -19 L-5 -10 Z', K.leafD, OUT(2.5)) + circle(-14, -2, 8.5, K.leaf, OUT(3)) + circle(-15, -4, 4.2, '#fff', OUT(2)) + circle(-16, -4, 2.1, INK) + line('M-22 2 Q-17 4 -12 2', 1.6)),
    }),
    feather: p => ({
      defs: lin(p + '-sky', [[0, '#5cc8ff'], [1, '#e6f8ff']], [0, 0, 0, 100]),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + cloud(60, 22, 0.6, '#fff', 0.9) + cloud(18, 76, 1.1) + cloud(80, 82, 1.0) + line('M0 66 C30 60 50 66 72 58', 8) + line('M0 66 C30 60 50 66 72 58', 5, K.brown) +
        `<ellipse cx="28" cy="60" rx="13" ry="6" fill="#b57a3a" ${OUT(3)}/>` + line('M18 58 Q28 54 38 58 M20 62 Q28 59 36 62', 2, '#e0a060') + `<ellipse cx="24" cy="55" rx="3.5" ry="4.5" fill="#cfe8ff" ${OUT(2)}/><ellipse cx="31" cy="55" rx="3.5" ry="4.5" fill="#cfe8ff" ${OUT(2)}/>` +
        G(62, 42, 1, 0, owlArt) + featherArt(14, 24, 0.8, -30) + featherArt(88, 44, 0.7, 25),
    }),
    lost: p => ({
      defs: rad(p + '-gal', [[0, '#5a2d9e'], [0.6, '#2a1452'], [1, '#120a2c']], 50, 50, 70, 50, 50, true) + lin(p + '-cr', [[0, '#ffe9a0'], [0.5, '#ffb3d1'], [1, K.grape]]) + portalDefs(p + '-pt'),
      body: rect(0, 0, 100, 100, 0, U(p + '-gal')) + line('M50 50 C70 40 80 60 60 72 C40 84 20 60 36 40 C52 20 86 30 84 60', 10, K.grape, 'opacity=".22"') + starField(13, 14) +
        twinkle(20, 78, 4, K.sun) + twinkle(84, 20, 3.5, K.sun) + twinkle(60, 14, 2.5, K.sun) + circle(66, 60, 24, K.sun, 'opacity=".16"') + G(28, 34, 0.5, 0, portalArt(p + '-pt', 50, 50, 32)) +
        path('M66 30 L82 56 L74 86 H58 L50 56 Z', U(p + '-cr'), OUT(3.5)) + line('M66 30 L62 56 L58 86 M66 30 L70 56 L74 86 M50 56 H82', 1.8, '#fff', 'opacity=".55"') + path('M66 30 L82 56 L70 56 Z', '#fff', 'opacity=".2"'),
    }),
    topsy: p => ({
      defs: lin(p + '-sky', [[0, '#7fd8ff'], [1, '#e0f6ff']], [0, 0, 0, 80]) + lin(p + '-hill', [[0, '#9cf07a'], [1, '#3fae4e']], [0, 56, 0, 100]),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + sunArt(16, 16, 7) + cloud(70, 16, 0.5, '#fff', 0.9) + path('M-10 80 C20 68 50 88 110 72 V100 H-10 Z', '#7dde6a') + path('M-10 72 C10 58 24 76 42 66 C60 56 76 78 110 64 V100 H-10 Z', U(p + '-hill')) +
        [[30, 60, 1, -10, K.sun, K.orange], [64, 54, 1.2, 8, K.sky, K.blue], [86, 68, 0.8, -14, '#ff9db5', K.coral]].map(([x, y, s, rot, c1, c2]) => G(x, y, s, rot,
          rect(4, -30, 4, 9, 1, '#c0506a', OUT(2)) + rect(-9, -16, 18, 24, 2, c1, OUT(3)) + line('M-9 -10 H9 M-9 -2 H9 M-9 6 H9', 3, c2) + path('M-13 -16 L0 -30 L13 -16 Z', K.coral, OUT(3)) + rect(-3, 1, 6, 7, 2, '#4a3a6a'))).join('') +
        lollipop(12, 62, 1.3, K.coral, '#fff', K.brown) + lollipop(48, 72, 0.9, K.grape, '#fff', K.brown) + partyBalloon(80, 26, 1, K.coral) + partyBalloon(90, 40, 0.8, K.sun),
    }),
    mall: p => ({
      defs: lin(p + '-sky', [[0, '#2a2f7a'], [1, '#6f8cff']], [0, 0, 0, 80]) + lin(p + '-glass', [[0, '#bfe9ff'], [1, '#4fa3ff']]),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + starField(17, 10) + rect(0, 80, 100, 20, 0, '#2c3360') + rect(0, 80, 100, 3, 0, '#4a5290') +
        path('M30 38 A20 16 0 0 1 70 38 Z', '#dff6ff', OUT(3.5)) + line('M50 22 V38 M38 25 L44 38 M62 25 L56 38', 1.5, K.blue, 'opacity=".6"') + rect(14, 36, 72, 46, 6, U(p + '-glass'), OUT(3.5)) +
        line('M14 50 H86 M14 64 H86 M32 36 V82 M50 36 V82 M68 36 V82', 1.5, '#fff', 'opacity=".45"') + rect(42, 66, 16, 16, 2, '#1a2050', `stroke="${K.cyan}" stroke-width="2"`) +
        line('M22 78 L60 50', 10) + line('M22 78 L60 50', 7, K.sun) + line('M22 78 L60 50', 7, '#b07a1a', 'stroke-dasharray="2 3"') + line('M20 73 L58 45', 2) +
        circle(78, 50, 7, 'none', 'stroke="#ff5ce1" stroke-width="7" opacity=".35"') + circle(78, 50, 7, 'none', 'stroke="#ff5ce1" stroke-width="2.5"') + path(starPath(26, 46, 6, 2.6, 4), K.cyan, 'opacity=".35" stroke="' + K.cyan + '" stroke-width="5" stroke-linejoin="round"') + path(starPath(26, 46, 6, 2.6, 4), K.cyan) +
        G(76, 86, 0.9, 0, cartArt),
    }),
    beanstalk: p => ({
      defs: lin(p + '-sky', [[0, '#2a6fd6'], [0.5, '#6fd1ff'], [1, '#dff6ff']], [0, 0, 0, 100]) + lin(p + '-stalk', [[0, '#9cf07a'], [1, '#2d8f3f']], 'h'),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + cloud(22, 62, 1.0) + cloud(78, 74, 1.1) + line('M46 100 C30 86 70 70 50 56 C34 44 60 40 50 34', 17, K.leaf, 'opacity=".3"') +
        line('M46 100 C30 86 70 70 50 56 C34 44 60 40 50 34', 13) + line('M46 100 C30 86 70 70 50 56 C34 44 60 40 50 34', 9, U(p + '-stalk')) + line('M46 100 C30 86 70 70 50 56 C34 44 60 40 50 34', 3, '#d8ff9a', 'opacity=".6"') +
        [[40, 88, 200], [58, 76, 20], [44, 58, 160], [54, 46, -10]].map(([x, y, rot]) => G(x, y, 1, rot, path('M0 0 C6 -10 16 -6 10 2 C6 6 2 4 0 0 Z', '#5fcf5a', OUT(2.5)))).join('') + line('M56 64 C62 62 64 68 60 70', 2, '#2d8f3f') +
        cloud(50, 32, 0.75, '#fff', 0.97) + castleArt + G(78, 44, 0.8, 0, gooseArt),
    }),
    wonder: p => ({
      defs: lin(p + '-sky', [[0, K.grape], [1, '#ffd1f0']], [0, 0, 0, 55]) + lin(p + '-grass', [[0, '#8fe06a'], [1, '#3fae4e']], [0, 48, 0, 100]) + rad(p + '-hole', [[0, '#000'], [1, '#2a1452']]),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + path('M0 52 Q50 44 100 52 V100 H0 Z', U(p + '-grass')) + `<ellipse cx="34" cy="70" rx="18" ry="9" fill="${U(p + '-hole')}" ${OUT(3)}/>` + line('M18 68 A18 9 0 0 1 50 68', 2.5, '#b6f58a') +
        path('M27 66 C24 54 29 48 32 64 Z', '#fff', OUT(2.5)) + path('M36 65 C36 52 42 48 41 64 Z', '#fff', OUT(2.5)) + path('M28 63 C27 56 29 53 30 62 Z', '#ff9db5') + path('M38 62 C38 55 40 52 39.5 61 Z', '#ff9db5') +
        cardArt(70, 72, -12, 'heart') + cardArt(82, 78, 14, 'spade') + G(66, 40, 0.95, 0, teacupArt) + G(20, 30, 1, 0, watchArt) + G(50, 22, 1.05, -10, tophatArt),
    }),
    // the Crash Site hub: a grassy meteor under an evening sky, the repaired rocket, a campfire and a ringed planet
    hub: p => ({
      defs: lin(p + '-sky', [[0, '#1c1f5c'], [0.55, '#7a4a9a'], [1, '#ff9a6a']], [0, 0, 0, 70]) + lin(p + '-grass', [[0, '#9cf07a'], [1, '#3fae4e']]) + lin(p + '-rock', [[0, '#8a7a9a'], [1, '#4a3a5a']]) +
        rad(p + '-planet', [[0, '#ffe3b0'], [0.55, '#ffb074'], [1, '#c8604a']], 0.4, 0.35, 0.75) + rad(p + '-fire', [[0, '#fff2a0'], [0.5, '#ffb020'], [1, '#ff4a2a']], 0.5, 0.75, 0.6),
      body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + starField(21, 12) + twinkle(14, 14, 3) + twinkle(86, 30, 2.5) +
        circle(78, 22, 11, U(p + '-planet'), OUT(3)) + `<ellipse cx="78" cy="22" rx="19" ry="4.5" transform="rotate(-18 78 22)" fill="none" stroke="#ffd7a0" stroke-width="3" opacity=".9"/>` + shine(73, 17, 3.5, 1.8, -35, 0.6) +
        path('M8 70 C14 54 86 54 92 70 C94 86 78 96 50 96 C22 96 6 86 8 70 Z', U(p + '-rock'), OUT(3)) + `<ellipse cx="50" cy="66" rx="40" ry="11" fill="${U(p + '-grass')}" ${OUT(3)}/>` +
        [[26, 80], [44, 86], [66, 84]].map(([x, y]) => circle(x, y, 2.6, '#3a2a4a', 'opacity=".55"')).join('') +
        G(24, 52, 0.36, 112, rocketArt) + line('M30 60 L38 50 M30 60 L34 62', 2, K.greyD) +
        line('M60 70 L72 64 M62 64 L72 70', 3.5, K.brownD) + path('M66 66 C60 58 64 52 66 48 C67 54 72 56 72 60 C72 64 68 66 66 66 Z', U(p + '-fire'), OUT(2.5)) +
        circle(50, 56, 3, K.sun, 'opacity=".85"') + line('M50 48 V53', 1.5, K.greyD) + circle(85, 60, 2.4, K.sun, 'opacity=".85"') + line('M85 52 V57', 1.5, K.greyD),
    }),
  };
  // generic fallback picture (a world without a drawing yet)
  const fallbackScene = p => ({ defs: lin(p + '-sky', [[0, '#3ea0ff'], [1, '#c6f1ff']], [0, 0, 0, 100]), body: rect(0, 0, 100, 100, 0, U(p + '-sky')) + starField(1, 10) + sunArt(50, 50, 16) });
  const sceneOf = id => SCENES[id] || fallbackScene;

  // round disc: circular clip, vignette and a glossy white rim highlight
  const discSvg = id => {
    const p = 'w-' + id, s = sceneOf(id)(p);
    return `<svg viewBox="0 0 100 100" class="art"><defs>${s.defs}<clipPath id="${p}-clip"><circle cx="50" cy="50" r="50"/></clipPath>${rad(p + '-rim', [[0, '#000', 0], [0.8, '#000', 0], [1, '#000', 0.38]])}</defs>` +
      `<g clip-path="url(#${p}-clip)">${s.body}${circle(50, 50, 50, U(p + '-rim'))}${line('M14 24.8 A44 44 0 0 1 46.2 6.2', 4, '#fff', 'opacity=".65"')}${circle(50, 50, 49, 'none', 'stroke="#fff" stroke-width="2" opacity=".3"')}</g></svg>`;
  };
  const WORLD_IDS = ['island', 'reef', 'station', 'candy', 'jungle', 'squishy', 'dragon', 'gorilla', 'tentacle', 'serpent', 'camo', 'feather', 'lost', 'topsy', 'mall', 'beanstalk', 'wonder'];
  const WORLD_ICONS = {};
  for (const id of WORLD_IDS) WORLD_ICONS[id] = discSvg(id);
  // the home disc (Crash Site hub): same round treatment, used by the picker's first disc and the pause menu
  ICONS.hub = discSvg('hub').replace(' class="art"', '');

  // ── vehicles: the prop art on a soft glowing disc ───────────────────────
  const vehicleSvg = (name, art, s, dy = 0, tint = K.sky, dx = 0) => svgIcon(circle(50, 50, 46, U('veh-' + name + '-bg')) + G(50 + dx, 50 + dy, s, 0, art), rad('veh-' + name + '-bg', [[0, tint, 0.45], [0.7, tint, 0.18], [1, tint, 0]]));
  const VEHICLE_ICONS = {
    rocket: vehicleSvg('rocket', rocketArt, 0.9, -4, K.coral),
    submarine: vehicleSvg('submarine', subArt, 1.4, 6, K.blue),
    starship: vehicleSvg('starship', starshipArt, 1.5, 0, K.cyan),
    balloon: vehicleSvg('balloon', balloonArt(K.red, '#fff'), 1.3, -4, K.sun),
    parrot: vehicleSvg('parrot', parrotArt, 1.4, -8, K.leaf),
    dragon: vehicleSvg('dragon', dragonArt, 1.15, 2, K.orange, 4),
    owl: vehicleSvg('owl', owlArt, 1.6, 4, K.sky),
    goose: vehicleSvg('goose', gooseArt, 1.8, 2, K.sun),
    tophat: vehicleSvg('tophat', tophatArt, 2.1, 4, K.grape),
  };
  ICONS.rocket = svgIcon(G(50, 48, 0.88, 0, rocketArt));

  // ── puzzle pictures: the scene behind a jigsaw grid ─────────────────────
  // works for every world id with a scene (island, reef, station, candy, jungle, the galaxies, topsy,
  // mall, beanstalk, wonder) and for 'hub'; unknown ids get the fallback scene. `total` can be anything
  // from 1 up (3–6 for the hidden-wall worlds, 10–22 for the galaxies).
  // picks cols×rows with cols*rows ≥ total; the surplus is removed by merging
  // pairs of cells at the end of the last row, so exactly `total` cells exist
  // (10 → 5×2, 16 → 4×4, 19 → 5×4 with one merge, 22 → 6×4 with two merges)
  const puzzleTiling = total => {
    total = Math.max(1, Math.floor(total) || 1);
    let best = null;
    for (let cols = 1; cols <= total; cols++) {
      const rows = Math.ceil(total / cols), extra = cols * rows - total;
      if (extra * 2 > cols) continue;
      // few merges first, then a grid close to 5:4
      const score = extra * 2 + 4 * Math.abs(Math.log2(cols / rows / 1.25));
      if (!best || score < best.score) best = { cols, rows, extra, score };
    }
    return best;
  };
  const puzzleSvg = (worldId, found, total) => {
    const p = 'pz-' + worldId, s = sceneOf(worldId)(p), { cols, rows, extra } = puzzleTiling(total);
    const cw = 100 / cols, ch = 100 / rows, singles = cols - extra * 2;
    let i = 0, cells = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols;) {
        const span = r === rows - 1 && c >= singles ? 2 : 1;
        const x = c * cw, y = r * ch, w = cw * span, h = ch;
        if (i < found) cells += rect(x, y, w, h, 0, 'none', `stroke="#fff" stroke-width="1.2" opacity=".85" data-cell="${i}" data-found="1"`);
        else cells += `<g data-cell="${i}" data-found="0">${rect(x, y, w, h, 0, '#dfe3ee', 'stroke="#f6f8fc" stroke-width="1"')}${rect(x + 1.8, y + 1.8, w - 3.6, h - 3.6, 1.5, 'none', 'stroke="#aab3cf" stroke-width="1" stroke-dasharray="2 2"')}` +
          G(x + w / 2, y + h / 2, (Math.min(w, h) / 100) * 0.55, 0, path(PIECE, '#c3c9da', 'transform="translate(-50 -50)"')) + '</g>';
        i++; c += span;
      }
    }
    return `<svg viewBox="0 0 100 100" width="100%" height="100%" data-grid="${cols}x${rows}"><defs>${s.defs}</defs>${s.body}${cells}</svg>`;
  };

  // boss health: one <svg> per heart so the HUD can lay them out (lost ones carry class="lost")
  const heartsSvg = (n, total = n) => {
    let out = '';
    for (let i = 0; i < total; i++) out += i < n ? ICONS.heart : ICONS.heartEmpty.replace('<svg ', '<svg class="lost" ');
    return out;
  };

  // ── title logo: "ASTRO WORLD" as chunky stroked letters on a gentle arch ─
  // glyph skeletons live in a 100-tall box; strokes with round caps make the
  // toy-like letterforms, a ringed planet replaces the O of WORLD
  const GLYPHS = {
    A: [60, 'M0 100 L30 0 L60 100 M12 64 H48'],
    S: [58, 'M54 16 C46 -2 6 -6 4 24 C2 48 58 44 56 74 C54 108 10 108 2 84'],
    T: [64, 'M0 0 H64 M32 0 V100'],
    R: [60, 'M0 100 V0 H34 C58 0 58 50 34 50 H0 M30 50 L60 100'],
    O: [62, 'M31 0 A31 50 0 1 1 31 100 A31 50 0 1 1 31 0 Z'],
    W: [76, 'M0 0 L18 100 L38 25 L58 100 L76 0'],
    L: [54, 'M0 0 V100 H54'],
    D: [66, 'M0 100 V0 H26 A40 50 0 0 1 26 100 Z'],
  };
  const logoPlanet = (tr, k, S) => {
    const r = 50 + S / (2 * k), R = r * 1.72, ry = r * 0.4;
    const half = sweep => `<path d="M${N(50 - R)} 50 A${N(R)} ${N(ry)} 0 0 ${sweep} ${N(50 + R)} 50" transform="rotate(-16 50 50)"/>`;
    const ringLayer = sweep => `<g fill="none" stroke-linecap="round"><g stroke="${INK}" stroke-width="${N(18 / k)}">${half(sweep)}</g><g stroke="${U('logo-ring')}" stroke-width="${N(9 / k)}">${half(sweep)}</g></g>`;
    return `<g transform="${tr}">${ringLayer(1)}${circle(50, 50, r, U('logo-planet'), `stroke="${INK}" stroke-width="${N(12 / k)}" paint-order="stroke"`)}` +
      `<g clip-path="url(#logo-pclip)" fill="none" stroke="#fff" stroke-linecap="round"><path d="M${N(50 - r)} 36 Q50 50 ${N(50 + r)} 30" stroke-width="${N(9 / k)}" opacity=".22"/><path d="M${N(50 - r)} 74 Q50 86 ${N(50 + r)} 66" stroke-width="${N(6 / k)}" opacity=".18"/></g>` +
      shine(50 - r * 0.4, 50 - r * 0.45, r * 0.3, r * 0.15, -35, 0.6) + ringLayer(0) + '</g>';
  };
  const logoWord = (word, cx, top, k, S, arch, tilt, grad, planetAt = -1) => {
    const gap = 16, chars = [...word], widths = chars.map((ch, i) => (i === planetAt ? 100 : GLYPHS[ch][0]) * k + S);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
    let x = cx - total / 2;
    const outline = [], fill = [], light = [];
    let planet = '';
    chars.forEach((ch, i) => {
      const w = widths[i], half = (chars.length - 1) / 2, t = half ? (i - half) / half : 0;
      const tr = `translate(${N(x + S / 2)} ${N(top + S / 2 - arch * (1 - t * t))}) rotate(${N(t * tilt)} ${N((w - S) / 2)} ${N(50 * k)}) scale(${k})`;
      if (i === planetAt) planet = logoPlanet(tr, k, S);
      else {
        const d = GLYPHS[ch][1];
        outline.push(`<path d="${d}" transform="${tr}"/>`); fill.push(`<path d="${d}" transform="${tr}"/>`); light.push(`<path d="${d}" transform="translate(0 -3) ${tr}"/>`);
      }
      x += w + gap;
    });
    return `<g ${LINE((S + 12) / k)}>${outline.join('')}</g><g ${LINE(S / k, U(grad))}>${fill.join('')}</g><g ${LINE((S * 0.45) / k, U('logo-hl'))}>${light.join('')}</g>${planet}`;
  };
  const LOGO_SVG = (() => {
    const k = 0.74, S = 20;
    const defsStr = lin('logo-top', [[0, '#fff6b0'], [0.45, K.sun], [1, '#ff8a2a']]) + lin('logo-bot', [[0, '#bff1ff'], [0.45, '#5cc8ff'], [1, K.blueD]]) +
      lin('logo-hl', [[0, '#fff', 0.75], [0.6, '#fff', 0]]) + rad('logo-planet', [[0, '#e6d2ff'], [0.5, '#a470ff'], [1, '#5a2d9e']], 0.5, 0.5, 0.5, 0.35, 0.3) +
      lin('logo-ring', [[0, '#5cffd6'], [0.5, '#fff'], [1, K.blue]], 'h') + `<clipPath id="logo-pclip"><circle cx="50" cy="50" r="${N(50 + S / (2 * k))}"/></clipPath>` +
      `<filter id="logo-sh" x="-5%" y="-10%" width="110%" height="125%"><feDropShadow dx="0" dy="6" stdDeviation="3" flood-color="#0b1030" flood-opacity=".45"/></filter>`;
    const sparkles = [[48, 60, 7], [600, 206, 8], [334, 128, 5], [96, 214, 5], [562, 150, 4], [250, 18, 4]].map(([x, y, r]) => twinkle(x, y, r, K.sun)).join('') +
      [[150, 30, 2], [420, 238, 2.2], [40, 150, 1.8], [610, 100, 2], [300, 246, 1.6]].map(([x, y, r]) => circle(x, y, r, '#fff', 'opacity=".9"')).join('');
    const trail = line('M440 150 C478 130 512 104 548 78', 7, '#fff', 'opacity=".55" stroke-dasharray="12 11"');
    return `<svg viewBox="0 0 640 260" style="width:100%;height:auto;display:block"><defs>${defsStr}</defs>${sparkles}${trail}` +
      `<g filter="url(#logo-sh)">${logoWord('ASTRO', 300, 26, k, S, 14, 8, 'logo-top')}${logoWord('WORLD', 322, 138, k, S, 8, 5, 'logo-bot', 1)}</g>` +
      G(578, 50, 0.78, 40, rocketArt) + '</svg>';
  })();

  return { ICONS, LOGO_SVG, WORLD_ICONS, VEHICLE_ICONS, PRESS_ANY_SVG, puzzleSvg, slotSvg, heartsSvg };
})();

// ── touch-control and parent-panel glyphs (tablet build; plain SVG, no words) ──
(() => {
  const svg = (body) => `<svg viewBox="0 0 100 100">${body}</svg>`;
  // jump: a bouncing arrow over a little ground line
  ICONS.touchJump = svg('<path d="M50 14 L78 46 L62 46 L62 72 L38 72 L38 46 L22 46 Z" fill="#fff" stroke="#1e2440" stroke-width="6" stroke-linejoin="round"/><rect x="24" y="80" width="52" height="8" rx="4" fill="#1e2440" opacity=".55"/>');
  // spin: a swirl with an arrow head
  ICONS.touchSpin = svg('<path d="M74 50 a24 24 0 1 1 -10 -19.5" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M74 50 a24 24 0 1 1 -10 -19.5" fill="none" stroke="#1e2440" stroke-width="4" stroke-linecap="round" opacity=".35"/><path d="M60 18 L80 28 L62 42 Z" fill="#fff" stroke="#1e2440" stroke-width="4" stroke-linejoin="round"/>');
  // camera: a camera body behind Leo's head
  ICONS.touchCam = svg('<rect x="18" y="34" width="64" height="40" rx="10" fill="#fff" stroke="#1e2440" stroke-width="5"/><circle cx="50" cy="54" r="12" fill="#4fd1ff" stroke="#1e2440" stroke-width="5"/><rect x="36" y="24" width="28" height="12" rx="4" fill="#fff" stroke="#1e2440" stroke-width="5"/>');
  // pause: two bars
  ICONS.touchPause = svg('<rect x="26" y="22" width="18" height="56" rx="6" fill="#fff" stroke="#1e2440" stroke-width="5"/><rect x="56" y="22" width="18" height="56" rx="6" fill="#fff" stroke="#1e2440" stroke-width="5"/>');
  // gear for the parent / update panel
  const teeth = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return `<rect x="44" y="6" width="12" height="20" rx="4" fill="#fff" transform="rotate(${(a * 180 / Math.PI).toFixed(1)} 50 50)"/>`; }).join('');
  ICONS.gear = svg(`${teeth}<circle cx="50" cy="50" r="30" fill="#fff"/><circle cx="50" cy="50" r="13" fill="#1e2440"/>`);
})();
