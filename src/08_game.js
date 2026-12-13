// ───────────────────────────────────────────────────────────────────────────
// 08_game.js — Game states, level runtime, HUD, title, picker, pause, victory,
// parent menu, stats and the window.__game test hook
// ───────────────────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS = { difficulty: 'easy', volume: 0.7, music: true, rumble: true, camera: 'follow', graphics: 'auto' };

// ─── level runtime ────────────────────────────────────────────────────────
class Level {
  constructor(game, world, data) {
    this.game = game; this.world = world; this.data = data; this.id = data.id; this.theme = data.theme || {};
    this.colliders = new ColliderWorld(); for (const c of data.colliders) this.colliders.add(c);
    this.openZones = data.openZones; this.camZones = data.camZones; this.fixedCams = data.fixedCams; this.route = data.route; this.sections = data.sections;
    this.killY = data.killY; this.bounds = data.bounds; this.waterLevel = data.waterLevel; this.gravityZones = data.gravityZones || []; this.dryZones = data.dryZones || [];
    this.friendsTotal = data.friendsTotal; this.piecesTotal = data.piecesTotal || 0; this.start = data.start; this.fixedYaw = data.fixedYaw || 0; this.areaAt = data.areaAt || null;
    this.entities = []; this.byIdMap = new window.Map(); this.coinPool = []; this.group = null; this.built = false; this.visited = false;
    for (const d of data.entities) this.addEntity(d.type, d);
    this.bossEnt = null; for (const e of this.entities) if (e.isBoss) this.bossEnt = e;
    this.bossAwake = () => !!(this.bossEnt && this.bossEnt.awake && this.bossEnt.alive);
  }
  addEntity(type, d) {
    const cls = ENTITY_TYPES[type]; if (!cls) { console.warn('unknown entity type', type); return null; }
    if (!d.id) d.id = type + '_' + this.entities.length;
    BUILDING_LEVEL = this; let e; try { e = new cls(this.game, d, this); } finally { BUILDING_LEVEL = null; } this.entities.push(e); if (e.id) this.byIdMap.set(e.id, e);
    if (this.built && this.group && !HEADLESS) { const o = e.build(); if (o) this.group.add(o); }
    return e;
  }
  byId(id) { return this.byIdMap.get(id) || null; }
  reset() { for (const e of this.entities) if (!e.d.spawned) e.reset(); else { e.alive = false; } this.coinPool = this.entities.filter(e => e.d.spawned); }
  update(dt) { for (const e of this.entities) if (e.alive || e.alwaysUpdate) e.update(dt); }
  render(alpha, dt) { if (!this.group) return; for (const e of this.entities) if (e.obj || e.render !== Entity.prototype.render) { if (e.obj) e.obj.visible = e.alive && e.obj.visible !== false ? e.obj.visible : e.obj.visible; e.render(alpha, dt); } this.renderCoins(); }
  buildVisuals() {
    if (this.built || HEADLESS) return; this.built = true;
    this.group = new THREE.Group(); this.group.name = 'level-' + this.id;
    const statics = buildScenery(this.data.scenery, this.theme); this.group.add(statics);
    for (const e of this.entities) { try { const o = e.build(); if (o) this.group.add(o); } catch (err) { console.error('build failed', e.type, err); } }
    this.coinInst = buildCoinInstances(this.entities.filter(e => e instanceof ECoin).length + 64); this.group.add(this.coinInst.mesh);
    this.decor = buildDecor(this.data, this.theme); if (this.decor) this.group.add(this.decor);
  }
  renderCoins() {
    const inst = this.coinInst; if (!inst) return; const m = inst.mesh; let i = 0; const t = this.game.renderTime; const mat = _tmpM4;
    for (const e of this.entities) {
      if (!(e instanceof ECoin) || !e.alive || i >= inst.cap) continue;
      const p = _tmpA.lerpVectors(e.prevPos, e.pos, this.game.alpha);
      mat.makeRotationY(t * 2.2 + e.pos.x * 0.7); mat.setPosition(p.x, p.y + Math.sin(t * 2.5 + e.pos.x + e.pos.z) * 0.08, p.z); m.setMatrixAt(i++, mat);
    }
    m.count = i; m.instanceMatrix.needsUpdate = true;
  }
  sectionAt(x, z) { for (const s of this.sections) { if (s.box ? zoneContains(s.box, x, z) : (z >= s.z1 && z <= s.z2)) return s.name; } return this.sections.length ? this.sections[this.sections.length - 1].name : 'level'; }
}
const _tmpM4 = new THREE.Matrix4();

// ─── stats ────────────────────────────────────────────────────────────────
const STAT_KEYS = ['time', 'falls', 'bumps', 'jumps', 'hovers', 'coins', 'friends', 'spins', 'pops', 'bounces', 'pieces'];
class Stats {
  constructor() {
    this.persist = Store.get('stats', { sessions: 0, totalPlay: 0, history: [], today: { date: '', finished: 0 } });
    const today = new Date().toISOString().slice(0, 10); if (this.persist.today.date !== today) this.persist.today = { date: today, finished: 0 };
    this.persist.sessions++; this.session = { start: Date.now(), play: 0, runs: 0, finished: 0, bestCoins: 0, bestFriends: 0, falls: 0, bumps: 0 };
    this.persist.history = (this.persist.history || []).slice(-11); this.persist.history.push(this.session); this.run = null; this.save();
  }
  startRun(world, difficulty) { this.run = { world: world.id, name: world.name, difficulty, started: Date.now(), sections: {}, totals: Object.fromEntries(STAT_KEYS.map(k => [k, 0])), finished: false }; this.session.runs++; this.save(); }
  section(name) { const r = this.run; if (!r) return null; if (!r.sections[name]) r.sections[name] = Object.fromEntries(STAT_KEYS.map(k => [k, 0])); return r.sections[name]; }
  count(key, n = 1, sectionName) { const r = this.run; if (!r) return; const s = this.section(sectionName || this.currentSection || 'level'); if (s) s[key] = (s[key] || 0) + n; r.totals[key] = (r.totals[key] || 0) + n; if (key === 'falls') this.session.falls += n; if (key === 'bumps') this.session.bumps += n; }
  tick(dt) { this.session.play += dt; this.persist.totalPlay += dt; if (this.run) this.count('time', dt); this._saveT = (this._saveT || 0) + dt; if (this._saveT > 10) { this._saveT = 0; this.save(); } }
  finishRun() { const r = this.run; if (!r) return; r.finished = true; this.session.finished++; this.persist.today.finished++; this.session.bestCoins = Math.max(this.session.bestCoins, r.totals.coins); this.session.bestFriends = Math.max(this.session.bestFriends, r.totals.friends); this.save(); }
  save() { Store.set('stats', this.persist); }
  reset() { Store.remove('stats'); this.persist = { sessions: 1, totalPlay: 0, history: [this.session], today: { date: new Date().toISOString().slice(0, 10), finished: 0 } }; this.save(); }
  json() { return { generated: new Date().toISOString(), currentRun: this.run, session: this.session, sessions: this.persist.sessions, totalPlaySeconds: Math.round(this.persist.totalPlay), finishedToday: this.persist.today.finished, history: this.persist.history }; }
}

// ─── the game ─────────────────────────────────────────────────────────────
class Game {
  constructor() {
    this.ready = false; this.settings = Object.assign({}, DEFAULT_SETTINGS, Store.get('settings', {}));
    if (QS.get('diff')) this.settings.difficulty = QS.get('diff') === 'xeasy' ? 'xeasy' : 'easy';
    if (QS.get('gfx')) this.settings.graphics = QS.get('gfx');
    this.stats = new Stats(); this.levels = {}; this.level = null; this.world = null;
    this.state = 'boot'; this.prevState = null; this.time = 0; this.renderTime = 0; this.alpha = 0; this.frozen = false; this.acc = 0; this.stepDt = 1 / CONFIG.sim.hz; this.timers = []; this.hitStopSteps = 0; this.frameCount = 0;
    this.coins = 0; this.friendsRescued = []; this.pieces = []; this.portals = Store.get('portals', {}); this.done = Store.get('done', {}); this.lostUnlocked = !!Store.get('lostUnlocked', false);
    // cross-world progress: rescued friends (per world), found pieces (per world) and the lifetime coin count
    this.rescuedStore = Store.get('rescued', {}) || {}; this.piecesStore = Store.get('pieces', {}) || {}; this.coinsTotal = +Store.get('coinsTotal', 0) || 0; this.coinsDirty = false; this.coinsSaveT = 0; this.titleMode = false;
    this.menu = { sel: 0, items: [] }; this.cutscene = null; this.guideT = 0; this.progressT = 0; this.routeIndex = -1; this.toasts = [];
    this.input = new Input(this); this.input.onPadLost = () => this.onPadLost(); this.input.onPadBack = () => this.onPadBack(); this.input.onAnyButton = () => this.onAnyButton();
    this.gfx = null; this.fx = null;
    if (!HEADLESS) {
      try { this.gfx = new Gfx($('gl'), { quality: this.settings.graphics }); this.gfx.hd.onQualityChange && this.gfx.hd.onQualityChange(() => this.renderParentSettings()); }
      catch (e) { console.error('Gfx failed', e); this.bootError(e); }
      if (this.gfx && this.gfx.hint) { $('gfx-hint').textContent = this.gfx.hint; show('gfx-hint'); }
    }
    this.fx = new FX(this.gfx);
    this.P = new Player(this); this.cam = new CameraCtl(this); this.cam.mode = this.settings.camera;
    this.hud = { coins: $('hud-coins'), friends: $('hud-friends'), total: $('hud-total'), pieces: $('hud-pieces'), ammo: $('hud-ammo'), boss: $('hud-boss') };
    this.touchCtl = new TouchControls(this); AwAndroid.install(this);
    this.bindDom(); this.buildPicker(); this.showTitle();
    sound.setVolumes({ master: this.settings.volume }); sound.setMusicEnabled(this.settings.music);
    this.lastFrame = performance.now(); this.ready = true;
    if (!HEADLESS) requestAnimationFrame(t => this.frame(t));
    if (QS.get('stage')) this.loadStage(parseInt(QS.get('stage'), 10), { intro: QS.get('intro') === '1' });
  }
  get diff() { return CONFIG.diff[this.settings.difficulty] || CONFIG.diff.easy; }
  saveSettings() { Store.set('settings', this.settings); }
  bootError(e) { show('scr-boot'); $('boot-error').innerHTML = '<b>Astro World could not start the graphics.</b><br>' + esc(e && e.message || e) + '<br><br>In Chrome: Settings → System → turn on “Use graphics acceleration when available”, then restart Chrome.'; }
  sfx(name, o) { sound.play(name, o); }
  after(sec, fn) { this.timers.push({ at: this.time + sec, fn }); }
  hitStop(ms) { if (ms > 0) this.hitStopSteps = Math.max(this.hitStopSteps, Math.round((ms / 1000) * CONFIG.sim.hz)); }
  toast(html, ms = 2500) { const t = el('div', 'toast', html); $('toast').appendChild(t); setTimeout(() => t.remove(), ms); }

  // ── DOM wiring ──
  bindDom() {
    const canvas = $('gl');
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.key === 'p' || e.key === 'P') { e.preventDefault(); this.toggleParent(); }
      else if (e.key === '`') { show('debug', $('debug').classList.contains('hidden')); }
      else if (e.key === 'Enter' && this.state === 'title') { sound.unlock(); this.toPicker(); }
      else if (e.key === 'Escape' && this.state === 'parent') this.toggleParent();
    });
    const click = () => { sound.unlock(); if (this.state === 'title') { this.requestFullscreen(); this.toPicker(); } };
    $('scr-title').addEventListener('click', (e) => { if (e.target.closest('button')) return; click(); });
    $('title-parent-line').addEventListener('click', (e) => { e.stopPropagation(); click(); });
    $('pm-close').addEventListener('click', () => this.toggleParent());
    window.addEventListener('resize', () => this.gfx && this.gfx.resize());
    canvas.addEventListener('click', () => { sound.unlock(); if (this.state === 'title') click(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'play') this.pause(); });
    if (this.gfx && this.gfx.renderer) {
      // fallbacks are inside HD; nothing else to wire here
    }
  }
  requestFullscreen() { if (PLATFORM.android) return; /* the native wrapper is already immersive */ try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen && !QS.get('nofs')) d.requestFullscreen().catch(() => {}); } catch (e) { /* ignore */ } }

  // ── main loop ──
  frame(now) {
    requestAnimationFrame(t => this.frame(t));
    let dt = (now - this.lastFrame) / 1000; this.lastFrame = now; if (dt > CONFIG.sim.maxFrameDt) dt = CONFIG.sim.maxFrameDt; if (dt < 0) dt = 0;
    this.frameDt = dt;
    if (!this.frozen) { this.acc += dt; let n = 0; while (this.acc >= this.stepDt && n < CONFIG.sim.maxSteps) { this.step(); this.acc -= this.stepDt; n++; } if (n >= CONFIG.sim.maxSteps) this.acc = 0; }
    this.alpha = this.frozen ? 1 : this.acc / this.stepDt; this.renderTime += dt;
    this.render(dt);
  }
  step() {
    const dt = this.stepDt; this.time += dt; this.input.poll(); this.frameCount++;
    // timers
    for (let i = this.timers.length - 1; i >= 0; i--) if (this.timers[i].at <= this.time) { const t = this.timers.splice(i, 1)[0]; try { t.fn(); } catch (e) { console.error(e); } }
    // wizard takes over any state
    if (this.input.wizard && this.input.wizard.active && this.state !== 'wizard') { this.prevState = this.state; this.setState('wizard'); }
    if (this.state === 'wizard' && !(this.input.wizard && this.input.wizard.active)) { this.setState(this.prevState === 'wizard' ? 'title' : (this.prevState || 'title')); if (this.state === 'title') this.input.uiTitleNotes($('title-ctrl-notes')); }
    switch (this.state) {
      case 'title': this.stepTitle(dt); break;
      case 'picker': this.stepPicker(dt); break;
      case 'intro': this.stepIntro(dt); break;
      case 'play': this.stepPlay(dt); break;
      case 'finale': this.stepFinale(dt); break;
      case 'pause': this.stepPause(dt); break;
      case 'victory': this.stepVictory(dt); break;
      case 'ctrlost': if (!this.padLost) this.resumeFrom('ctrlost'); break;
      case 'parent': break;
      case 'wizard': break;
      default: break;
    }
    this.fx.update(dt);
    if (this.touchCtl) this.touchCtl.update();
  }
  setState(s) { const prev = this.state; this.state = s; if (s === 'picker' || s === 'pause' || s === 'victory') this.menuGuard = 0.3; this.onState(prev, s); if (this.touchCtl) this.touchCtl.update(); }
  onState(prev, s) {
    const screens = { title: 'scr-title', picker: 'scr-picker', pause: 'scr-pause', victory: 'scr-victory', parent: 'scr-parent', ctrlost: 'scr-ctrlost', wizard: 'wizard' };
    for (const k in screens) show(screens[k], false);
    if (screens[s]) show(screens[s], true);
    show('hud', s === 'play' || s === 'pause' || s === 'finale' || s === 'intro' || s === 'ctrlost' || (s === 'parent' && !!this.level && this.prevState !== 'title' && this.prevState !== 'picker'));
    if (s === 'wizard' && this.input.uiWizard) this.input.uiWizard($('wizard'));
    if (s === 'play') { music.resume(); } else if (prev === 'play' && (s === 'pause' || s === 'parent' || s === 'ctrlost')) music.pause();
  }
  stepPlay(dt) {
    const input = this.input;
    if (input.pressed('pause')) { this.pause(); return; }
    if (this.hitStopSteps > 0) { this.hitStopSteps--; return; }
    this.level.update(dt); this.P.update(dt); this.cam.update(dt); this.stats.currentSection = this.level.sectionAt(this.P.pos.x, this.P.pos.z); this.stats.tick(dt);
    this.updateProgress(dt);
    if (this.gfx) sound.listener = { pos: this.cam.pos, yaw: this.cam.yaw };
  }
  stepPause(dt) { const input = this.input; this.menuNav(); if (input.pressed('pause') || input.pressed('back')) this.resume(); }
  stepTitle(dt) { if (this.input.anyPressedRaw || this.input.anyPressed) { sound.unlock(); this.toPicker(); } this.titleT = (this.titleT || 0) + dt; if (this.frameCount % 30 === 0 && this.input.uiTitleNotes) this.input.uiTitleNotes($('title-ctrl-notes')); if (this.level && this.P) { this.P.idleTime = 8.5; this.cam.yaw += dt * 0.08; this.cam.update(dt); this.level.update(dt); } }
  stepPicker(dt) {
    const input = this.input, cols = 6; let s = this.picker.sel; const total = WORLDS.length + 1; // +1: the hub disc at index -1
    if (this.menuGuard > 0) { this.menuGuard -= dt; return; } // the press that opened the menu must not pick an item
    if (input.pressed('left')) s--; if (input.pressed('right')) s++; if (input.pressed('up')) s -= cols; if (input.pressed('down')) s += cols;
    if (s !== this.picker.sel) { this.picker.sel = ((((s + 1) % total) + total) % total) - 1; this.sfx('menu'); this.renderPicker(); }
    if (input.pressed('ok')) this.pickWorld(this.picker.sel);
    if (input.pressed('back')) this.showTitle();
  }
  stepIntro(dt) { if (this.cutscene) this.cutscene.update(dt); this.level.update(dt); this.cam.update(dt); if (this.input.pressed('ok') || this.input.pressed('jump') || this.input.pressed('pause')) this.endIntro(); }
  stepFinale(dt) { if (this.cutscene) this.cutscene.update(dt); this.level.update(dt); this.cam.update(dt); if (this.input.pressed('ok') || this.input.pressed('pause')) this.showVictory(); }
  stepVictory(dt) { this.menuNav(); if (this.level) { this.level.update(dt); this.cam.update(dt); } }

  // ── render ──
  render(dt) {
    if (!this.gfx) return;
    const gfx = this.gfx, dof = this.state === 'title' || this.state === 'intro' || this.state === 'finale' || this.state === 'victory';
    if (this.level && this.level.group) {
      this.level.render(this.alpha, dt); this.P.render(this.alpha, dt); this.cam.apply(gfx.camera, this.alpha); gfx.follow(this.P.renderPos);
      // underwater look follows the camera, not the whole level (the reef starts on a dry island)
      if (this.level.waterLevel !== null && this.level.waterLevel !== undefined && gfx.setUnderwater) { const under = gfx.camera.position.y < this.level.waterLevel - 0.15; if (under !== this._under) { this._under = under; gfx.setUnderwater(under); } }
      if (this.state === 'play' || this.state === 'pause' || this.state === 'finale' || this.state === 'intro' || this.state === 'parent' || this.state === 'ctrlost') { /* world visible */ }
    }
    this.fx.render(this.alpha, dt);
    try { gfx.render(dt, { dof, focus: this.P.renderPos, aperture: this.state === 'title' ? 0.0016 : 0.0025, maxblur: this.state === 'title' ? 0.006 : 0.009 }); } catch (e) { console.error('render failed', e); }
    if (!$('debug').classList.contains('hidden')) this.renderDebug();
    if (this.state === 'parent' && this.parentTab === 'controller' && this.input.uiControllerTab && (this.frameCount % 6 === 0)) this.input.uiControllerTab($('ptab-controller'));
    if (this.state === 'wizard' && this.input.uiWizard) this.input.uiWizard($('wizard'));
  }
  renderDebug() { const i = this.gfx ? this.gfx.info() : {}; $('debug').textContent = `fps ${i.fps | 0} q ${i.level || '-'} scale ${(i.scale || 1).toFixed(2)} draw ${i.drawCalls || 0}\nstate ${this.state} t ${this.time.toFixed(1)}\n${JSON.stringify(this.P.info())}\ncam yaw ${this.cam.yaw.toFixed(2)} sec ${this.stats.currentSection || ''}`; }

  // ── title / picker ──
  showTitle() {
    this.setState('title'); $('logo').innerHTML = LOGO_SVG; $('title-pad').innerHTML = PRESS_ANY_SVG;
    if (this.input.uiTitleNotes) this.input.uiTitleNotes($('title-ctrl-notes'));
    music.play('title');
    // live title scene: Leo waving on the first island, rescued friends parading around him
    if (!HEADLESS && !QS.get('notitle')) { try { this.mountTitleScene(); } catch (e) { console.error(e); } }
  }
  // world 1 as the title backdrop plus the 'parade' entity (removed again by mountLevel for real play)
  mountTitleScene() { const lvl = this.mountLevel(1, { title: true }); if (!lvl.byId('parade')) lvl.addEntity('parade', { id: 'parade' }); return lvl; }
  removeParade(lvl) { const p = lvl.byId('parade'); if (!p) return; p.alive = false; try { p.dispose(); } catch (e) { /* ignore */ } const i = lvl.entities.indexOf(p); if (i >= 0) lvl.entities.splice(i, 1); lvl.byIdMap.delete('parade'); }
  toPicker() { if (this.state === 'picker') return; this.setState('picker'); this.picker.sel = Math.min(WORLDS.length - 1, Math.max(1, Store.get('lastStage', 1)) - 1); this.renderPicker(); this.sfx('select'); }
  buildPicker() {
    const grid = $('picker-grid'); grid.innerHTML = ''; this.picker = { sel: 0, els: [], hubEl: null };
    // the home disc first (index -1): the Crash Site hub
    const hb = el('button', 'hdisc'); hb.innerHTML = `<svg class="art" viewBox="0 0 100 100">${(ICONS.hub || '').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
    hb.dataset.index = '0'; hb.addEventListener('click', () => { this.picker.sel = -1; this.renderPicker(); this.pickWorld(-1); }); grid.appendChild(hb); this.picker.hubEl = hb;
    WORLDS.forEach((w, i) => {
      const b = el('button', 'disc'); b.innerHTML = `<svg class="art" viewBox="0 0 100 100">${(WORLD_ICONS[w.id] || '').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><span class="label">${esc(w.name)}</span>`;
      b.dataset.index = String(i + 1); b.addEventListener('click', () => { this.picker.sel = i; this.renderPicker(); this.pickWorld(i); }); grid.appendChild(b); this.picker.els.push(b);
    });
  }
  lostGalaxyUnlocked() { return this.lostUnlocked || Object.keys(this.portals).length >= 3; }
  renderPicker() {
    if (this.picker.hubEl) { const hb = this.picker.hubEl; hb.classList.toggle('sel', this.picker.sel === -1); let n = hb.querySelector('.done'); if (n) n.remove(); const total = this.rescuedTotal(); if (total > 0) hb.insertAdjacentHTML('beforeend', `<div class="done hub-count">${ICONS.friend}<span>${total}</span></div>`); }
    this.picker.els.forEach((b, i) => {
      const w = WORLDS[i]; b.classList.toggle('sel', i === this.picker.sel);
      const locked = w.secret && !this.lostGalaxyUnlocked(); b.classList.toggle('locked', locked);
      let extra = b.querySelector('.lock'); if (extra) extra.remove(); let done = b.querySelector('.done'); if (done) done.remove();
      if (w.secret) { const n = Object.keys(this.portals).length; const stars = [0, 1, 2].map(k => k < n ? ICONS.star : ICONS.starEmpty).join(''); b.insertAdjacentHTML('beforeend', `<div class="lock">${locked ? ICONS.lock : ''}<div class="stars">${stars}</div></div>`); }
      if (this.done[w.id]) b.insertAdjacentHTML('beforeend', `<div class="done">${ICONS.check}</div>`);
    });
    const selEl = this.picker.sel === -1 ? this.picker.hubEl : this.picker.els[this.picker.sel]; if (selEl && selEl.scrollIntoView) { try { selEl.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } }
  }
  pickWorld(i) { if (i < 0) { this.sfx('select'); this.loadHub(); return; } const w = WORLDS[i]; if (w.secret && !this.lostGalaxyUnlocked()) { this.sfx('nope'); return; } this.sfx('select'); this.loadStage(i + 1, { intro: true }); }

  // ── stage loading (stage 0 = the Crash Site hub, 1..n = WORLDS) ──
  worldAt(i) { return i === 0 ? HUB_WORLD : WORLDS[i - 1]; }
  getLevel(i) {
    if (!this.levels[i]) { const w = this.worldAt(i); rng.seed(SEED * 7919 + i * 104729); const data = w.build(w); this.levels[i] = new Level(this, w, data); }
    return this.levels[i];
  }
  mountLevel(i, o = {}) {
    const lvl = this.getLevel(i); const w = this.worldAt(i);
    if (this.level && this.level !== lvl && this.level.group && this.gfx) this.gfx.worldGroup.remove(this.level.group);
    this.level = lvl; this.world = w; rng.seed(SEED * 31 + i); this._under = undefined; this.titleMode = !!o.title;
    if (!o.title) this.removeParade(lvl);
    if (this.gfx) { lvl.buildVisuals(); if (lvl.group.parent !== this.gfx.worldGroup) this.gfx.worldGroup.add(lvl.group); if (!this.P.obj) { this.P.build(); this.gfx.worldGroup.add(this.P.obj); } this.gfx.applyTheme(lvl.theme); if (!lvl.compiled) { lvl.compiled = true; try { this.gfx.compile(this.gfx.scene); } catch (e) { /* ignore */ } } }
    lvl.reset(); this.P.reset(lvl.start.x, lvl.start.y, lvl.start.z, lvl.start.facing); this.cam.boss = lvl.bossEnt || null;
    for (const e of lvl.entities) if (e instanceof EPod) e.open = 1; // open unless the intro animates it
    this.cam.mode = this.settings.camera; this.cam.override = o.title ? { pitch: M.deg(12), dist: 5.6, height: 0.9, lookAhead: 0 } : null; this.cam.snap(o.title ? lvl.start.facing + Math.PI + 0.7 : (lvl.data.startYaw !== undefined ? lvl.data.startYaw : lvl.start.facing + Math.PI));
    return lvl;
  }
  loadStage(i, o = {}) {
    i = M.clamp(i | 0, HUB_WORLD ? 0 : 1, WORLDS.length); const lvl = this.mountLevel(i); this.stageIndex = i; if (i > 0) Store.set('lastStage', i); // the hub never becomes the "last stage"
    this.coins = 0; this.friendsRescued = []; this.pieces = []; this.routeIndex = -1; this.progressT = 0; this.guideT = 0; this.timers.length = 0; this.hitStopSteps = 0;
    this.stats.startRun(this.world, this.settings.difficulty); this.respawn = { x: lvl.start.x, y: lvl.start.y, z: lvl.start.z, facing: lvl.start.facing };
    this.updateHud(); music.play(lvl.data.song || lvl.id);
    if (o.intro && !HEADLESS) this.startIntro(); else { this.setState('play'); }
    this.iris(true);
  }
  loadHub() { this.loadStage(0, { intro: false }); }
  get inHub() { return !!(this.world && this.world.hub); }
  rescuedIn(worldId) { const e = this.rescuedStore[worldId]; return e && Array.isArray(e.ids) ? e.ids.length : 0; }
  rescuedTotal() { let n = 0; for (const k in this.rescuedStore) n += this.rescuedIn(k); return n; }
  saveCoinsTotal(force = false) { if (!this.coinsDirty) return; if (!force && this.time - this.coinsSaveT < 2) return; this.coinsSaveT = this.time; this.coinsDirty = false; Store.set('coinsTotal', this.coinsTotal); }
  iris(open) { const ir = $('iris'); if (HEADLESS || !ir) return; show(ir, true); ir.style.setProperty('--r', open ? '0%' : '80%'); ir.style.transition = 'none'; requestAnimationFrame(() => { ir.style.transition = '--r 0.9s ease-in-out'; ir.style.setProperty('--r', open ? '80%' : '0%'); setTimeout(() => { if (open) show(ir, false); }, 950); }); }
  startIntro() {
    const P = this.P, lvl = this.level, pod = lvl.entities.find(e => e instanceof EPod); this.setState('intro');
    const start = lvl.start, podAt = lvl.data.pod || start, from = 14; let t = 0; P.state = 'cutscene'; P.pos.set(podAt.x, podAt.y + from, podAt.z); P.prevPos.copy(P.pos); if (P.obj) P.obj.visible = false; if (pod) pod.open = 0;
    const self = this; this.cutscene = { update(dt) { t += dt; const a = M.clamp01(t / 1.6); const y = podAt.y + from * (1 - M.easeOutCubic(a)); if (pod) { pod.pos.y = y; pod.prevPos.copy(pod.pos); pod.open = M.clamp01((t - 1.7) / 0.5); } if (t <= 2.0) P.pos.set(podAt.x, y + 0.2, podAt.z); if (t > 1.9 && P.obj) P.obj.visible = true; if (t > 2.0) { const k = M.clamp01((t - 2.0) / 0.5); P.pos.set(M.lerp(podAt.x, start.x, k), start.y + Math.sin(k * Math.PI) * 0.9, M.lerp(podAt.z, start.z, k)); P.facing = start.facing; P.idleTime = t > 2.6 ? 8.5 : 0; } if (t > 3.8) self.endIntro(); } };
    this.cam.snap(start.facing + Math.PI); this.cam.cut = true;
  }
  endIntro() { const lvl = this.level, pod = lvl.entities.find(e => e instanceof EPod); if (pod) { pod.pos.y = lvl.start.y; pod.prevPos.copy(pod.pos); pod.open = 1; } this.cutscene = null; this.P.reset(lvl.start.x, lvl.start.y, lvl.start.z, lvl.start.facing); if (this.P.obj) this.P.obj.visible = true; this.setState('play'); }
  restart() { this.loadStage(this.stageIndex, { intro: false }); }
  backToCheckpoint() { const r = this.respawn; this.P.reset(r.x, r.y, r.z, r.facing); this.P.lastSafe = Object.assign({}, r); this.cam.snap(); this.resume(); }

  // ── gameplay events ──
  collectCoin(n, pos) { this.coins += n; this.coinsTotal += n; this.coinsDirty = true; this.saveCoinsTotal(); this.stats.count('coins', n); this.coinChain = (this.time - (this.lastCoinT || -9) < CONFIG.coins.chainWindow) ? this.coinChain + 1 : 0; this.lastCoinT = this.time; this.sfx('coin', { pos, chain: this.coinChain }); this.fx.sparkle(pos, 4, 0xffe066); this.updateHud(true); this.progressT = 0; }
  rescue(f) {
    this.friendsRescued.push(f.id); this.stats.count('friends'); this.P.anim.happy = 1.2; this.sfx('rescue', { pos: f.pos }); this.fx.confetti(f.pos, 24); this.fx.sparkle(f.pos, 16, f.color); this.input.rumble(0.5, 0.8, 220); sound.duck(1.2); this.updateHud(true); this.progressT = 0;
    // persist: partial progress counts even without finishing the world (the hub and the parade read this)
    if (this.world && !this.world.hub) { const key = this.world.id; const e = this.rescuedStore[key] || (this.rescuedStore[key] = { ids: [], n: 0, colors: {} }); if (!Array.isArray(e.ids)) e.ids = []; if (!e.colors) e.colors = {}; if (!e.ids.includes(f.id)) { e.ids.push(f.id); e.n = e.ids.length; if (typeof f.color === 'number') e.colors[f.id] = f.color; Store.set('rescued', this.rescuedStore); } }
    if (this.level.onRescue) this.level.onRescue(f);
  }
  checkpoint(cp) { this.respawn = { x: cp.pos.x, y: cp.pos.y, z: cp.pos.z, facing: this.P.facing }; this.P.lastSafe = Object.assign({}, this.respawn); this.sfx('checkpoint', { pos: cp.pos }); this.fx.sparkle(cp.pos.clone().setY(cp.pos.y + 2), 20, 0x7dff8a); this.input.rumble(0.2, 0.4, 120); this.progressT = 0; }
  piece(p) {
    this.pieces.push(p.id); this.stats.count('pieces'); this.sfx('piece', { pos: p.pos }); this.fx.sparkle(p.pos, 20, 0xa0e0ff); this.updateHud(true); this.progressT = 0;
    if (this.world && !this.world.hub) { const key = this.world.id; const l = Array.isArray(this.piecesStore[key]) ? this.piecesStore[key] : (this.piecesStore[key] = []); if (!l.includes(p.id)) { l.push(p.id); Store.set('pieces', this.piecesStore); } }
  }
  portal(p) {
    const key = this.world.id; const had = Object.keys(this.portals).length; this.portals[key] = true; Store.set('portals', this.portals); this.sfx('portal', { pos: p.pos }); this.fx.sparkle(p.pos, 30, 0xd08dff); sound.duck(1.5);
    const n = Object.keys(this.portals).length; const stars = [0, 1, 2].map(k => k < n ? ICONS.star : ICONS.starEmpty).join('');
    const fl = el('div', 'portal-flash', `${ICONS.portal}${stars}${n >= 3 ? ICONS.key : ''}`); $('toast').appendChild(fl); setTimeout(() => fl.remove(), 3200);
    if (n >= 3 && had < 3) this.after(1.2, () => this.sfx('fanfare', { vol: 0.5 }));
  }
  goal(g) {
    this.stats.finishRun(); this.done[this.world.id] = true; Store.set('done', this.done); this.saveCoinsTotal(true); this.sfx('fanfare'); music.stop(); this.fx.confetti(this.P.pos, 60); this.input.rumble(0.8, 0.8, 400);
    if (HEADLESS) { this.setState('finale'); this.showVictory(); return; }
    this.startFinale(g);
  }
  startFinale(g) {
    const P = this.P, veh = g.vehicle; this.setState('finale'); P.state = 'cutscene'; P.vel.set(0, 0, 0); let t = 0; const self = this; const p0 = P.pos.clone(); const vp = new THREE.Vector3(); if (veh) veh.getWorldPosition(vp); else vp.copy(g.pos);
    this.cutscene = { update(dt) { t += dt; const a = M.clamp01(t / 1.2); P.pos.lerpVectors(p0, vp, M.easeInOut(a)); P.facing = M.angleDamp(P.facing, Math.atan2(vp.x - p0.x, vp.z - p0.z), 6, dt); P.anim.happy = 1; if (t > 1.3) { const b = M.easeInOut(M.clamp01((t - 1.3) / 2.2)); const rise = b * b * 40; P.pos.y = vp.y + rise; P.pos.x += Math.sin(t * 2) * 0.01; if (veh) { veh.position.y = veh.userData.baseY === undefined ? (veh.userData.baseY = veh.position.y) : veh.userData.baseY + rise; veh.rotation.z = Math.sin(t * 3) * 0.05; } if (P.obj) P.obj.visible = t < 1.6; if (t > 1.5 && Math.floor(t * 20) % 2 === 0) self.fx.flame(vp.clone().setY(vp.y + rise - 1), 3); } if (t > 3.8) self.showVictory(); } };
  }
  showVictory() {
    this.cutscene = null; this.setState('victory'); this.iris(true);
    const vf = $('vic-friends'); vf.innerHTML = ''; const total = this.level.friendsTotal; const rescued = this.friendsRescued.length;
    for (let i = 0; i < total; i++) { const s = el('div', 'slot' + (i < rescued ? ' full' : '')); if (i < rescued) { const f = this.level.byId(this.friendsRescued[i]); s.innerHTML = slotSvg('#' + ((f && f.color) || 0xffffff).toString(16).padStart(6, '0')); } vf.appendChild(s); }
    const pz = $('vic-puzzle'); if (this.level.piecesTotal > 0) { show(pz, true); pz.innerHTML = puzzleSvg(this.world.id, this.pieces.length, this.level.piecesTotal); } else show(pz, false);
    $('vic-coins').innerHTML = `${ICONS.coin}<span>${this.coins}</span>`;
    const next = WORLDS[this.stageIndex] || null; const nextOk = next && !(next.secret && !this.lostGalaxyUnlocked());
    const items = [{ icon: ICONS.again, fn: () => this.loadStage(this.stageIndex, { intro: false }) }, { icon: ICONS.picker, fn: () => this.toPicker() }];
    if (nextOk) items.push({ icon: `<div class="world-pic">${WORLD_ICONS[next.id] || ''}</div><div class="arrow">${ICONS.next}</div>`, fn: () => this.loadStage(this.stageIndex + 1, { intro: true }), id: 'btn-next' });
    this.buildMenu($('vic-buttons'), items, nextOk ? 2 : 0);
  }
  pause() { if (this.state !== 'play') return; this.setState('pause'); this.sfx('menu'); this.saveCoinsTotal(true); this.buildMenu($('pause-buttons'), [{ icon: ICONS.resume, fn: () => this.resume() }, { icon: ICONS.checkpoint, fn: () => this.backToCheckpoint() }, { icon: ICONS.picker, fn: () => this.toPicker() }, { icon: ICONS.hub, fn: () => this.loadHub(), cls: 'pic-btn-home', id: 'btn-hub' }], 0); }
  resume() { if (this.state === 'pause' || this.state === 'ctrlost') this.setState('play'); }
  resumeFrom(s) { if (this.state === s) this.setState('play'); }
  buildMenu(container, items, sel = 0) {
    container.innerHTML = ''; this.menu = { sel, items, els: [] };
    items.forEach((it, i) => { const b = el('button', it.cls || 'pic-btn', it.icon); if (it.id) b.id = it.id; b.addEventListener('click', () => { this.sfx('select'); it.fn(); }); container.appendChild(b); this.menu.els.push(b); });
    this.renderMenu();
  }
  renderMenu() { this.menu.els.forEach((b, i) => b.classList.toggle('sel', i === this.menu.sel)); }
  menuNav() {
    const input = this.input, m = this.menu; if (!m.items.length) return; let s = m.sel;
    if (this.menuGuard > 0) { this.menuGuard -= this.stepDt; return; }
    if (input.pressed('left') || input.pressed('up')) s--; if (input.pressed('right') || input.pressed('down')) s++;
    if (s !== m.sel) { m.sel = (s + m.items.length) % m.items.length; this.sfx('menu'); this.renderMenu(); }
    if (input.pressed('ok')) { this.sfx('select'); m.items[m.sel].fn(); }
  }
  onPadLost() { if (this.state === 'play') { this.padLost = true; this.setState('ctrlost'); $('ctrlost-card').innerHTML = `<div class="big-icon">${ICONS.controllerSleep}</div>`; } }
  onPadBack() { this.padLost = false; if (this.state === 'ctrlost') this.resume(); }
  onAnyButton() { /* title handles itself via anyPressedRaw */ }

  // ── progress and guide sparkles ──
  updateProgress(dt) {
    const L = this.level, P = this.P, route = L.route; if (!route || !route.length) return;
    const before = this.routeIndex;
    for (let i = this.routeIndex + 1; i < Math.min(route.length, this.routeIndex + 6); i++) { const s = route[i]; if (s.x === undefined) { if (i === this.routeIndex + 1) this.routeIndex = i; continue; } if (M.dist2d(P.pos.x, P.pos.z, s.x, s.z) < 1.6 && Math.abs(P.pos.y - (s.y === undefined ? P.pos.y : s.y)) < 2.2) this.routeIndex = i; }
    if (this.routeIndex !== before) this.progressT = 0; else this.progressT += dt;
    if (P.idleTime > CONFIG.player.stuckGuide || this.progressT > CONFIG.player.stuckGuide) {
      this.guideT -= dt; if (this.guideT <= 0) { this.guideT = 0.5; this.spawnGuide(); }
    } else this.guideT = 0;
  }
  nextRouteTarget() { const route = this.level.route; for (let i = this.routeIndex + 1; i < route.length; i++) { const s = route[i]; if (s.detour || s.x === undefined) continue; return s; } return null; }
  spawnGuide() { const s = this.nextRouteTarget(); if (!s) return; const P = this.P; const dx = s.x - P.pos.x, dz = s.z - P.pos.z, d = Math.hypot(dx, dz) || 1; const n = Math.min(6, Math.floor(d / 1.5)); for (let i = 1; i <= n; i++) { const k = i / Math.max(1, n); this.fx.sparkle(V3(P.pos.x + dx * k, P.pos.y + 0.8 + Math.sin(k * Math.PI) * 1.2 + ((s.y || P.pos.y) - P.pos.y) * k, P.pos.z + dz * k), 2, 0xfff2a0, { soft: true }); } }

  // ── HUD ──
  updateHud(bumpCoins = false) {
    const h = this.hud, L = this.level; if (!L) return;
    h.coins.innerHTML = `${ICONS.coin}<span class="num">${this.coins}</span>`; if (bumpCoins) { h.coins.classList.remove('bump'); void h.coins.offsetWidth; h.coins.classList.add('bump'); }
    // friend slots: big worlds show the current planet's slots + a running total
    const friends = L.entities.filter(e => e instanceof EFriend && !e.d.spawned);
    let shown = friends; const big = friends.length > 14;
    if (big) { const area = L.areaAt ? L.areaAt(this.P.pos.x, this.P.pos.z) : null; shown = area ? friends.filter(f => f.d.area === area) : friends.slice(0, 12); }
    const rescuedSet = new window.Set(this.friendsRescued);
    h.friends.innerHTML = shown.map(f => `<div class="slot${rescuedSet.has(f.id) ? ' full' : ''}">${rescuedSet.has(f.id) ? slotSvg('#' + f.color.toString(16).padStart(6, '0')) : ''}</div>`).join('');
    if (big) { show(h.total, true); h.total.innerHTML = `${ICONS.friend}<span class="num">${this.friendsRescued.length}/${L.friendsTotal}</span>`; } else show(h.total, false);
    if (L.piecesTotal > 0) { show(h.pieces, true); h.pieces.innerHTML = `${ICONS.puzzle}<span class="num">${this.pieces.length}/${L.piecesTotal}</span>`; } else show(h.pieces, false);
    const am = this.P.ammo; if (am.kind && am.n > 0) { show(h.ammo, true); h.ammo.innerHTML = `${am.kind === 'fire' ? ICONS.fireball : ICONS.ammoStar}<span class="num">${am.n}</span>`; } else show(h.ammo, false);
    const b = L.bossEnt; if (b && b.awake && b.alive) { h.boss.innerHTML = heartsSvg(b.hp, b.maxHp); } else h.boss.innerHTML = '';
  }

  // ── parent menu ──
  toggleParent() {
    if (this.state === 'parent') { this.setState(this.prevState === 'parent' ? 'title' : this.prevState || 'title'); if (this.state === 'title' && this.input.uiTitleNotes) this.input.uiTitleNotes($('title-ctrl-notes')); return; }
    this.prevState = this.state; this.setState('parent'); this.parentTab = this.parentTab || 'settings'; this.renderParentTabs();
  }
  renderParentTabs() {
    const tabs = $('pm-tabs'); tabs.innerHTML = '';
    for (const t of ['settings', 'controller', 'stats']) { const b = el('button', 'pm-tab' + (this.parentTab === t ? ' on' : ''), t[0].toUpperCase() + t.slice(1)); b.addEventListener('click', () => { this.parentTab = t; this.renderParentTabs(); }); tabs.appendChild(b); }
    show('ptab-settings', this.parentTab === 'settings'); show('ptab-controller', this.parentTab === 'controller'); show('ptab-stats', this.parentTab === 'stats');
    if (this.parentTab === 'settings') this.renderParentSettings(); if (this.parentTab === 'stats') this.renderParentStats(); if (this.parentTab === 'controller' && this.input.uiControllerTab) this.input.uiControllerTab($('ptab-controller'));
  }
  seg(label, options, value, onPick) {
    const row = el('div', 'pm-row'); row.appendChild(el('label', null, label)); const seg = el('div', 'seg');
    for (const [v, text] of options) { const b = el('button', v === value ? 'on' : '', text); b.addEventListener('click', () => { onPick(v); this.renderParentSettings(); }); seg.appendChild(b); }
    row.appendChild(seg); return row;
  }
  renderParentSettings() {
    const c = $('ptab-settings'); if (!c || this.state !== 'parent' || this.parentTab !== 'settings') return; c.innerHTML = ''; const s = this.settings;
    c.appendChild(this.seg('Difficulty', [['easy', 'Easy'], ['xeasy', 'Extra Easy']], s.difficulty, v => { s.difficulty = v; this.saveSettings(); }));
    const stage = el('div', 'pm-row'); stage.appendChild(el('label', null, 'Stage')); const sel = el('select'); WORLDS.forEach((w, i) => { const o = el('option', null, `${i + 1}. ${esc(w.name)}${w.secret ? ' (secret)' : ''}`); o.value = String(i + 1); if (this.stageIndex === i + 1) o.selected = true; sel.appendChild(o); }); const go = el('button', 'btn', 'Start'); go.addEventListener('click', () => { const i = parseInt(sel.value, 10); if (WORLDS[i - 1].secret) { this.lostUnlocked = true; Store.set('lostUnlocked', true); } this.setState('play'); this.loadStage(i, { intro: true }); }); stage.append(sel, go); c.appendChild(stage);
    const vol = el('div', 'pm-row'); vol.appendChild(el('label', null, 'Volume')); const r = el('input'); r.type = 'range'; r.min = '0'; r.max = '1'; r.step = '0.05'; r.value = String(s.volume); r.addEventListener('input', () => { s.volume = parseFloat(r.value); sound.setVolumes({ master: s.volume }); this.saveSettings(); }); vol.appendChild(r); c.appendChild(vol);
    c.appendChild(this.seg('Music', [[true, 'On'], [false, 'Off']], s.music, v => { s.music = v; sound.setMusicEnabled(v); this.saveSettings(); }));
    c.appendChild(this.seg('Rumble', [[true, 'On'], [false, 'Off']], s.rumble, v => { s.rumble = v; this.saveSettings(); }));
    c.appendChild(this.seg('Camera', [['follow', 'Follows Leo'], ['fixed', 'Fixed']], s.camera, v => { s.camera = v; this.cam.mode = v; this.saveSettings(); }));
    const gi = this.gfx ? this.gfx.info() : {}; const grow = this.seg('Graphics', [['auto', 'Auto'], ['ultra', 'Ultra'], ['high', 'High'], ['fast', 'Fast']], s.graphics, v => { s.graphics = v; this.saveSettings(); if (this.gfx) this.gfx.hd.setQuality(v); }); grow.appendChild(el('span', 'muted', `${gi.fps ? Math.round(gi.fps) + ' fps' : ''}${gi.level ? ' · running ' + gi.level : ''}${gi.software ? ' · software rendering' : ''}`)); c.appendChild(grow);
    const rr = el('div', 'pm-row'); const rb = el('button', 'btn danger', 'Restart level'); rb.addEventListener('click', () => { if (!this.level) return; this.confirm(rr, 'Restart this level?', () => { this.setState('play'); this.restart(); }); }); rr.appendChild(rb); c.appendChild(rr);
    if (this.gfx && this.gfx.hint) c.appendChild(el('div', 'verdict none', esc(this.gfx.hint)));
  }
  confirm(row, text, yes) { const box = el('div', 'pm-row'); box.append(el('span', null, text)); const y = el('button', 'btn danger', 'Yes'); const n = el('button', 'btn ghost', 'No'); y.addEventListener('click', () => { box.remove(); yes(); }); n.addEventListener('click', () => box.remove()); box.append(y, n); row.appendChild(box); }
  renderParentStats() {
    const c = $('ptab-stats'); c.innerHTML = ''; const st = this.stats; const r = st.run;
    const fmt = v => (typeof v === 'number' ? (Number.isInteger(v) ? v : v.toFixed(1)) : v);
    if (r) {
      c.appendChild(el('h3', null, `Current run: ${esc(r.name)} (${esc(r.difficulty)})`));
      const t = el('table'); t.innerHTML = `<tr><th>Section</th>${STAT_KEYS.map(k => `<th>${k}</th>`).join('')}</tr>` + Object.entries(r.sections).map(([n, s]) => `<tr><td>${esc(n)}</td>${STAT_KEYS.map(k => `<td>${k === 'time' ? M.fmtTime(s[k]) : fmt(s[k] || 0)}</td>`).join('')}</tr>`).join('') + `<tr><td><b>Total</b></td>${STAT_KEYS.map(k => `<td><b>${k === 'time' ? M.fmtTime(r.totals[k]) : fmt(r.totals[k] || 0)}</b></td>`).join('')}</tr>`; c.appendChild(t);
    } else c.appendChild(el('div', 'muted', 'No run in progress.'));
    c.appendChild(el('div', null, `Sessions: <b>${st.persist.sessions}</b> · total play <b>${M.fmtTime(st.persist.totalPlay)}</b> · this session <b>${M.fmtTime(st.session.play)}</b> · runs finished today <b>${st.persist.today.finished}</b>`));
    const h = el('table'); h.innerHTML = '<tr><th>Session start</th><th>Play</th><th>Runs</th><th>Finished</th><th>Best coins</th><th>Best friends</th><th>Falls</th><th>Bumps</th></tr>' + st.persist.history.slice().reverse().map(s => `<tr><td>${esc(new Date(s.start).toLocaleString())}</td><td>${M.fmtTime(s.play)}</td><td>${s.runs}</td><td>${s.finished}</td><td>${s.bestCoins}</td><td>${s.bestFriends}</td><td>${s.falls}</td><td>${s.bumps}</td></tr>`).join(''); c.appendChild(h);
    const row = el('div', 'pm-row'); const cp = el('button', 'btn', 'Copy JSON'); const pre = el('pre'); pre.textContent = JSON.stringify(st.json(), null, 1); pre.classList.add('hidden');
    cp.addEventListener('click', async () => { const txt = JSON.stringify(st.json(), null, 2); let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) { ok = false; } if (ok) { cp.textContent = 'Copied ✓'; setTimeout(() => (cp.textContent = 'Copy JSON'), 1500); } else { show(pre, true); const sel = window.getSelection(); const range = document.createRange(); range.selectNodeContents(pre); sel.removeAllRanges(); sel.addRange(range); cp.textContent = 'Select all & copy (⌘C)'; } });
    const rs = el('button', 'btn danger', 'Reset stats'); rs.addEventListener('click', () => this.confirm(row, 'Reset all stats?', () => { st.reset(); this.renderParentStats(); }));
    row.append(cp, rs); c.append(row, pre);
  }

  // ── test hook ──
  hook() {
    const g = this;
    return {
      get ready() { return g.ready; }, get state() { return g.state; }, game: g,
      info: () => ({ state: g.state, stage: g.stageIndex, world: g.world && g.world.id, hub: !!(g.world && g.world.hub), coins: g.coins, friends: g.friendsRescued.length, friendsTotal: g.level && g.level.friendsTotal, pieces: g.pieces.length, piecesTotal: g.level && g.level.piecesTotal, time: g.time, P: g.P.info(), cam: { yaw: g.cam.yaw, pos: g.cam.pos.toArray() }, falls: g.stats.run ? g.stats.run.totals.falls : 0, bumps: g.stats.run ? g.stats.run.totals.bumps : 0, difficulty: g.settings.difficulty, portals: Object.keys(g.portals), done: Object.keys(g.done) }),
      step: (n = 1) => { for (let i = 0; i < n; i++) g.step(); g.alpha = 1; return g.P.info(); },
      stepView: (n = 1) => { for (let i = 0; i < n; i++) { g.step(); g.alpha = 1; g.render(g.stepDt); } },
      freeze: (b) => { g.frozen = !!b; },
      teleport: (x, y, z, facing) => { g.P.teleportTo(x, y, z, facing); g.P.lastSafe = { x, y, z, facing: facing || g.P.facing }; g.cam.snap(); },
      loadStage: (i, o) => g.loadStage(i, Object.assign({ intro: false }, o || {})),
      setDifficulty: (d) => { g.settings.difficulty = d === 'xeasy' ? 'xeasy' : 'easy'; },
      setCamera: (m) => { g.settings.camera = m; g.cam.mode = m; },
      setGraphics: (q) => { g.settings.graphics = q; if (g.gfx) g.gfx.hd.setQuality(q); },
      get entities() { return g.level ? g.level.entities : []; }, get P() { return g.P; }, get cam() { return g.cam; }, get input() { return g.input; }, get stats() { return g.stats; }, get gfx() { return g.gfx; },
      level: () => g.level, groundAt: (x, z, yMax, yMin) => (g.level ? g.level.colliders.groundAt(x, z, yMax, yMin) : null),
      gapReport: () => gapReport(g), maxJumpDistance: M.jumpDistance(), totalCoins: () => (g.level ? g.level.entities.filter(e => e instanceof ECoin && !e.d.spawned).length : 0),
      worlds: () => WORLDS.map(w => ({ id: w.id, name: w.name, index: w.index, friends: w.friends, pieces: w.pieces, vehicle: w.vehicle, secret: !!w.secret })),
      press: (action) => { /* convenience for tests: one-step press through override */ const o = g.input.override || { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: {} }; o.held[action] = true; g.input.override = o; g.step(); o.held[action] = false; g.step(); },
      pickerSelect: () => g.picker.sel, parent: () => g.toggleParent(), parentTab: (t) => { g.parentTab = t; g.renderParentTabs(); }, store: Store, config: CONFIG, gameFile: typeof GameFile !== 'undefined' ? GameFile : null,
      // hub / progress
      loadHub: () => g.loadHub(), rescuedTotal: () => g.rescuedTotal(), rescuedIn: (id) => g.rescuedIn(id), mountTitleScene: () => g.mountTitleScene(), hubWorld: () => (HUB_WORLD ? { id: HUB_WORLD.id, name: HUB_WORLD.name, index: 0 } : null),
      get inHub() { return g.inHub; }, get coinsTotal() { return g.coinsTotal; }, puzzleSvg: (id, f, n) => puzzleSvg(id, f, n), icons: () => ICONS,
    };
  }
}

// every required plain jump must be within 60% of Leo's maximum jump distance; hover gaps up to 5.0.
// The gap is the longest unsupported stretch along the line between the take-off and landing points.
function gapReport(g) {
  const L = g.level; if (!L) return []; const route = L.route; const maxJ = M.jumpDistance(); const out = []; let last = null;
  for (let i = 0; i < route.length; i++) {
    const s = route[i];
    if (s.t === 'jump' && last) {
      const d = M.dist2d(last[0], last[2], s.x, s.z); const dy = s.y - last[1];
      const yLo = Math.min(last[1], s.y) - 1.6, yHi = Math.max(last[1], s.y) + 0.35;
      let gap = 0, run = 0; const n = Math.max(2, Math.ceil(d / 0.1));
      for (let k = 0; k <= n; k++) { const t = k / n; const x = M.lerp(last[0], s.x, t), z = M.lerp(last[2], s.z, t); const gnd = L.colliders.groundAt(x, z, yHi, yLo, 0.05); if (gnd) { run = 0; } else { run += d / n; if (run > gap) gap = run; } }
      const limit = s.hover ? CONFIG.gaps.hoverMax : maxJ * CONFIG.gaps.maxJumpFraction;
      out.push({ i, from: last.map(v => +v.toFixed(2)), to: [s.x, s.y, s.z].map(v => +v.toFixed(2)), d: +d.toFixed(2), gap: +gap.toFixed(2), dy: +dy.toFixed(2), hover: !!s.hover, limit: +limit.toFixed(2), ok: gap <= limit + 0.05 && dy <= M.jumpApex() + CONFIG.player.ledgeAssist - 0.2 });
    }
    if (s.x !== undefined) last = [s.x, s.y === undefined ? (last ? last[1] : 0) : s.y, s.z];
  }
  return out;
}

window.__boot = () => { const g = new Game(); window.__game = g.hook(); window.__gameObj = g; };
