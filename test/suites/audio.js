// @budget 45000
// Audio subsystem: Sound (synth SFX) + Music (16-bar composer) + SONGS.
// Runs 00_core.js + 00a_audio.js inlined in a minimal page (headless Chromium with
// autoplay allowed, so a real AudioContext runs); also a HEADLESS=1 page and an
// OfflineAudioContext listening sanity pass.
'use strict';
const fs = require('fs');
const path = require('path');
const H = require('../harness');

const CORE_SRC = fs.readFileSync(path.join(H.ROOT, 'src/00_core.js'), 'utf8');
const AUDIO_SRC = fs.readFileSync(path.join(H.ROOT, 'src/00a_audio.js'), 'utf8');

const SFX = ['jump', 'hover', 'land', 'spin', 'coin', 'crate', 'bush', 'pop', 'bump', 'help', 'rescue', 'checkpoint', 'boing', 'bubble',
  'splash', 'laser', 'teleport', 'warp', 'button', 'bridge', 'grab', 'tug', 'snap', 'nope', 'gloves', 'panel', 'shrink', 'grow', 'throw',
  'roar', 'bosshit', 'fanfare', 'portal', 'menu', 'select', 'piece', 'stomp', 'zip', 'step', 'swim', 'dizzy', 'melt', 'star'];
const WORLDS = ['island', 'reef', 'station', 'candy', 'jungle', 'squishy', 'dragon', 'gorilla', 'tentacle', 'serpent', 'camo', 'feather',
  'lost', 'topsy', 'mall', 'beanstalk', 'wonder'];
const ALL_SONGS = WORLDS.concat(['title', 'victory', 'boss', 'hub']);

// Minimal page: count AudioContext constructions, then load core + audio as one module scope.
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>audio test</title></head><body>
<script>
(() => {
  const Real = window.AudioContext || window.webkitAudioContext; let n = 0;
  window.__acCount = () => n;
  if (Real) { const Counted = class extends Real { constructor(...a) { super(...a); n++; } }; window.AudioContext = Counted; window.webkitAudioContext = Counted; }
})();
</script>
<script type="module">
try {
${CORE_SRC}
${AUDIO_SRC}
window.__aw = { sound, music, SONGS, Sound, Music, SFX_NAMES, CONFIG, HEADLESS };
} catch (e) { window.__awError = String((e && e.stack) || e); }
window.__awReady = true;
</script>
</body></html>`;

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function openAudioPage(ctx, query) {
  const context = await ctx.newContext({ fakes: [] });
  await context.route(/\/__audio\.html/, route => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: PAGE }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(`http://localhost:${ctx.port}/__audio.html${query || ''}`, { waitUntil: 'load', timeout: 15000 });
  await page.waitForFunction(() => window.__awReady === true, null, { timeout: 15000 });
  const err = await page.evaluate(() => window.__awError || null);
  if (err) throw new Error('module failed to load: ' + err);
  return { page, errors };
}

H.suite('audio', async (ctx) => {
  const { t } = ctx;
  const { page, errors } = await openAudioPage(ctx, '');

  await ctx.case('construction creates no AudioContext', async () => {
    const r = await page.evaluate(() => ({ n: window.__acCount(), ctx: __aw.sound.ctx, ready: __aw.sound.ready, headless: __aw.HEADLESS, names: __aw.SFX_NAMES.slice(), current: __aw.music.current }));
    t.eq(r.n, 0, 'AudioContext instances before unlock');
    t.eq(r.ctx, null, 'sound.ctx');
    t.eq(r.ready, false, 'sound.ready');
    t.eq(r.headless, false, 'HEADLESS');
    t.eq(r.current, null, 'music.current');
    t.eq(r.names.slice().sort().join(','), SFX.slice().sort().join(','), 'SFX_NAMES matches the contract list');
    t.eq(r.names.length, 43, 'SFX count');
  });

  await ctx.case('play() before unlock is a silent no-op and music.play() is remembered', async () => {
    const r = await page.evaluate(() => ({ played: __aw.sound.play('coin'), music: __aw.music.play('island'), current: __aw.music.current, pending: __aw.music.pending, n: window.__acCount() }));
    t.eq(r.played, false, 'play before unlock');
    t.eq(r.music, true, 'music.play accepted');
    t.eq(r.current, 'island', 'music.current remembered');
    t.eq(r.pending, 'island', 'music.pending');
    t.eq(r.n, 0, 'still no AudioContext');
  });

  await ctx.case('unlock() creates exactly one context and is idempotent', async () => {
    const r = await page.evaluate(() => {
      const a = __aw.sound.unlock(), b = __aw.sound.unlock(), c = __aw.sound.unlock();
      return { a, b, c, n: window.__acCount(), state: __aw.sound.ctx && __aw.sound.ctx.state, buses: !!(__aw.sound.master && __aw.sound.sfxBus && __aw.sound.musicBus) };
    });
    t.ok(r.a && r.b && r.c, 'unlock returns true');
    t.eq(r.n, 1, 'exactly one AudioContext');
    t.ok(r.buses, 'graph built');
    await page.waitForFunction(() => __aw.sound.ready, null, { timeout: 5000 });
    // the pending song starts on unlock
    await sleep(250);
    const m = await page.evaluate(() => ({ current: __aw.music.current, pending: __aw.music.pending, notes: __aw.music.debugNotes(), n: window.__acCount() }));
    t.eq(m.current, 'island', 'pending song is current');
    t.eq(m.pending, null, 'pending cleared');
    t.gt(m.notes, 0, 'pending song started scheduling notes after unlock');
    t.eq(m.n, 1, 'still one AudioContext');
  });

  await ctx.case('every SFX plays without throwing and returns within 5 ms', async () => {
    const res = await page.evaluate(async (names) => {
      const out = [];
      for (const n of names) {
        let best = Infinity, ok = false, err = null, ret = null;
        for (let k = 0; k < 3; k++) {   // best of three (first call may be cold)
          const t0 = performance.now();
          try { ret = __aw.sound.play(n, { vol: 0.8, pitch: 1.1, chain: 3 }); } catch (e) { err = String(e); }
          const ms = performance.now() - t0;
          if (ret === true) ok = true;
          best = Math.min(best, ms);
          if (ok && best <= 5) break;
          await new Promise(r => setTimeout(r, 45));
        }
        out.push({ n, ok, ms: best, err });
        await new Promise(r => setTimeout(r, 40));
      }
      return out;
    }, SFX);
    const slow = res.filter(r => r.ms > 5).map(r => `${r.n}=${r.ms.toFixed(2)}ms`);
    const maxMs = Math.max(...res.map(r => r.ms));
    for (const r of res) {
      t.ok(!r.err, `${r.n} threw ${r.err}`);
      t.ok(r.ok, `${r.n} returned true`);
    }
    t.eq(slow.length, 0, `slow SFX (max ${maxMs.toFixed(2)} ms): ${slow.join(' ')}`);
    process.stdout.write(`[max ${maxMs.toFixed(2)} ms] `);
  });

  await ctx.case('spatial volume, rate limit, voice cap, helpers', async () => {
    const r = await page.evaluate(async () => {
      const s = __aw.sound, out = {};
      s.listener = { pos: { x: 0, y: 0, z: 0 }, yaw: 0 };
      out.near = s.play('coin', { pos: { x: 3, y: 0, z: 0 } });
      await new Promise(r => setTimeout(r, 40));
      out.far = s.play('coin', { pos: { x: 100, y: 0, z: 0 } });     // beyond 40 m → silent, no voice
      await new Promise(r => setTimeout(r, 40));
      out.mid = s.play('coin', { pos: { x: 0, y: 0, z: -20 } });     // audible, attenuated
      out.unknown = s.play('does-not-exist');
      out.rate1 = s.play('menu'); out.rate2 = s.play('menu');         // 30 ms rate limit
      out.beepNear = s.friendBeep(2); out.beepFar = s.friendBeep(50);
      // let earlier tails (fanfare, portal, …) finish so the cap test starts from zero voices
      for (let i = 0; i < 60 && s.debugGains().voices > 0; i++) await new Promise(r => setTimeout(r, 50));
      out.drained = s.debugGains().voices;
      // voice cap: fire everything at once, at most ~24 voices start
      let started = 0;
      for (const n of __aw.SFX_NAMES) if (s.play(n)) started++;
      out.started = started;
      out.voices = s.debugGains().voices;
      // loops
      out.hover = s.startHover(); out.hoverAgain = s.startHover(); s.stopHover();
      out.laser = s.laserLoop(true); s.laserLoop(false);
      out.zip = s.zipLoop(true); s.zipLoop(false);
      out.loopsAfter = s.debugGains().loops.length;
      return out;
    });
    t.eq(r.near, true, 'near sound plays');
    t.eq(r.far, false, 'sound beyond 40 m is skipped');
    t.eq(r.mid, true, 'sound at 20 m plays');
    t.eq(r.unknown, false, 'unknown name returns false');
    t.eq(r.rate1, true, 'first menu tick'); t.eq(r.rate2, false, 'second menu tick within 30 ms is dropped');
    t.eq(r.beepNear, true, 'friendBeep near'); t.eq(r.beepFar, false, 'friendBeep beyond 30 m');
    t.eq(r.drained, 0, 'voices drained before cap test');
    t.ok(r.started >= 20 && r.started <= 24, `voice cap: ${r.started} started`);
    t.ok(r.voices <= 24, 'voices tracked ≤ 24');
    t.eq(r.hover, true, 'hover loop starts'); t.eq(r.hoverAgain, false, 'hover loop is single');
    t.eq(r.laser, true, 'laser loop'); t.eq(r.zip, true, 'zip loop');
    t.eq(r.loopsAfter, 0, 'loops stopped');
  });

  await ctx.case('all 21 songs compose 16 bars (deterministic, hook repeats) and schedule notes', async () => {
    const keys = await page.evaluate(() => Object.keys(__aw.SONGS).sort());
    t.eq(keys.join(','), ALL_SONGS.slice().sort().join(','), 'SONGS ids');
    for (const id of ALL_SONGS) {
      const r = await page.evaluate(async (id) => {
        const M = __aw.Music, p1 = M.compose(id), p2 = M.compose(id);
        const same = JSON.stringify(p1.events) === JSON.stringify(p2.events);
        const info = __aw.music.debugPattern(id);
        const leadSteps = bar0 => p1.events.filter(e => e.part === 'lead' && e.step >= bar0 * p1.spb && e.step < (bar0 + 4) * p1.spb).map(e => e.step - bar0 * p1.spb).join(',');
        const hook = leadSteps(0) === leadSteps(8);
        const S = __aw.SONGS[id];
        const fields = ['bpm', 'key', 'scale', 'chords', 'mood', 'lead', 'bass', 'drums', 'arp', 'swing', 'tempoMul', 'melodySeed'].filter(k => S[k] === undefined);
        __aw.music.play(id);
        await new Promise(r => setTimeout(r, 300));
        return { same, hook, info, fields, chords: S.chords.length, current: __aw.music.current, notes: __aw.music.debugNotes(), songId: __aw.music._song && __aw.music._song.id };
      }, id);
      t.ok(r.same, `${id}: composition is deterministic`);
      t.ok(r.hook, `${id}: hook rhythm of bars 1-4 returns in bars 9-12`);
      t.eq(r.fields.join(','), '', `${id}: missing SONGS fields`);
      t.eq(r.chords, 16, `${id}: 16 chords`);
      t.eq(r.info.bars, 16, `${id}: bars`);
      t.eq(r.info.barsWithLead, 16, `${id}: every bar has melody`);
      t.eq(r.info.barsWithBass, 16, `${id}: every bar has bass`);
      t.gt(r.info.events, 64, `${id}: event count`);
      t.eq(r.current, id, `${id}: music.current`);
      t.eq(r.songId, id, `${id}: live song`);
      t.gt(r.notes, 0, `${id}: notes scheduled within 300 ms`);
    }
  });

  await ctx.case('duck() lowers the music bus gain and it recovers', async () => {
    const r = await page.evaluate(async () => {
      const s = __aw.sound, before = s.musicBus.gain.value;
      s.duck(1.0);
      await new Promise(r => setTimeout(r, 200));
      const during = s.musicBus.gain.value, until = s.duckUntil - s.ctx.currentTime;
      await new Promise(r => setTimeout(r, 1000));
      return { before, during, after: s.musicBus.gain.value, until, duckCfg: __aw.CONFIG.audio.duck, musicCfg: __aw.CONFIG.audio.music };
    });
    t.near(r.before, r.musicCfg, 0.02, 'music bus at CONFIG.audio.music before duck');
    t.near(r.during, r.musicCfg * r.duckCfg, 0.03, 'ducked to duck × music volume');
    t.lt(r.during, r.before * 0.5, 'ducked gain lower');
    t.near(r.after, r.before, 0.03, 'recovered');
    t.ok(r.until > 0 && r.until <= 1.0, 'duckUntil set');
  });

  await ctx.case('volumes, music enable, pause/resume/stop', async () => {
    const r = await page.evaluate(async () => {
      const s = __aw.sound, m = __aw.music, out = {};
      s.setVolumes({ master: 0.5, sfx: 0.4, music: 0.6 });
      await new Promise(r => setTimeout(r, 250));
      out.gains = s.debugGains();
      s.setMusicEnabled(false);
      await new Promise(r => setTimeout(r, 400));
      out.offGain = s.musicBus.gain.value; out.offEnabled = m.enabled; out.timerOff = m._timer;
      const n0 = m.debugNotes();
      await new Promise(r => setTimeout(r, 150));
      out.notesWhileOff = m.debugNotes() - n0;
      s.setMusicEnabled(true);
      await new Promise(r => setTimeout(r, 400));
      out.onGain = s.musicBus.gain.value; out.timerOn = !!m._timer;
      m.pause(); out.paused = m.paused; const n1 = m.debugNotes();
      await new Promise(r => setTimeout(r, 150));
      out.notesWhilePaused = m.debugNotes() - n1;
      m.resume(); out.resumed = !m.paused; const n2 = m.debugNotes();
      await new Promise(r => setTimeout(r, 200));
      out.notesAfterResume = m.debugNotes() - n2;
      out.sameSong = m.play(m.current);   // same id: keeps playing, no restart
      out.sameSongObj = m._song && m._song.id === m.current;
      m.stop(); out.stopped = m.current === null && m._song === null && m._timer === null;
      s.setVolumes({ master: 0.7, sfx: 0.8, music: 0.3 });
      s.setVolumes({ master: 'bogus', sfx: 7, music: -1 });   // clamped / ignored, never throws
      await new Promise(r => setTimeout(r, 200));
      out.vol = Object.assign({}, s.vol);
      return out;
    });
    t.near(r.gains.master, 0.5, 0.02, 'master gain'); t.near(r.gains.sfx, 0.4, 0.02, 'sfx gain'); t.near(r.gains.music, 0.6, 0.02, 'music gain');
    t.near(r.offGain, 0, 0.01, 'music bus silent when disabled'); t.eq(r.offEnabled, false, 'music.enabled false'); t.eq(r.timerOff, null, 'scheduler stopped');
    t.eq(r.notesWhileOff, 0, 'no notes scheduled while disabled');
    t.near(r.onGain, 0.6, 0.02, 'music bus back'); t.eq(r.timerOn, true, 'scheduler back');
    t.eq(r.paused, true, 'paused'); t.eq(r.notesWhilePaused, 0, 'no notes while paused');
    t.eq(r.resumed, true, 'resumed'); t.gt(r.notesAfterResume, 0, 'notes after resume');
    t.eq(r.sameSong, true, 'play(same) ok'); t.eq(r.sameSongObj, true, 'same song object kept');
    t.eq(r.stopped, true, 'stop clears everything');
    t.eq(r.vol.master, 0.7, 'bogus master ignored'); t.eq(r.vol.sfx, 1, 'sfx clamped to 1'); t.eq(r.vol.music, 0, 'music clamped to 0');
  });

  await ctx.case('offline render of three songs: no silence, no clipping', async () => {
    const r = await page.evaluate(async (ids) => {
      const out = {};
      for (const id of ids) {
        const buf = await __aw.Music.renderOffline(id, 2, 22050);
        if (!buf) { out[id] = null; continue; }
        let peak = 0, sum = 0, n = 0;
        for (let ch = 0; ch < buf.numberOfChannels; ch++) {
          const d = buf.getChannelData(ch);
          for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += a * a; n++; }
        }
        out[id] = { peak, rms: Math.sqrt(sum / n), seconds: buf.duration };
      }
      return out;
    }, ['island', 'station', 'wonder']);
    for (const id of ['island', 'station', 'wonder']) {
      t.ok(r[id], `${id}: rendered`);
      t.gt(r[id].peak, 0.05, `${id}: not silent (peak ${r[id].peak.toFixed(3)})`);
      t.lt(r[id].peak, 0.95, `${id}: no clipping (peak ${r[id].peak.toFixed(3)})`);
      t.gt(r[id].rms, 0.005, `${id}: rms`);
      t.gt(r[id].seconds, 3, `${id}: ≥ 2 bars rendered`);
    }
    process.stdout.write(`[peaks ${['island', 'station', 'wonder'].map(id => r[id].peak.toFixed(2)).join('/')}] `);
  });

  await ctx.case('HEADLESS=1 page: every method is inert and nothing throws', async () => {
    const { page: hp, errors: herr } = await openAudioPage(ctx, '?headless=1');
    const r = await hp.evaluate(async () => {
      const s = __aw.sound, m = __aw.music, out = { headless: __aw.HEADLESS, thrown: [] };
      const run = (name, fn) => { try { out[name] = fn(); } catch (e) { out.thrown.push(name + ': ' + e); } };
      run('unlock', () => s.unlock());
      run('ready', () => s.ready);
      run('play', () => s.play('coin', { vol: 1, pitch: 1, pos: { x: 1, y: 2, z: 3 } }));
      for (const n of __aw.SFX_NAMES) run('play_' + n, () => s.play(n));
      run('friendBeep', () => s.friendBeep(2));
      run('startHover', () => s.startHover()); run('stopHover', () => s.stopHover());
      run('laserLoop', () => s.laserLoop(true)); run('laserLoopOff', () => s.laserLoop(false));
      run('zipLoop', () => s.zipLoop(true)); run('zipLoopOff', () => s.zipLoop(false));
      run('setVolumes', () => s.setVolumes({ master: 0.5, sfx: 0.5, music: 0.5 }));
      run('setMusicEnabled', () => s.setMusicEnabled(false)); run('setMusicEnabledOn', () => s.setMusicEnabled(true));
      run('duck', () => s.duck(1)); run('debugGains', () => s.debugGains());
      run('mplay', () => m.play('reef')); run('current', () => m.current);
      run('pause', () => m.pause()); run('resume', () => m.resume()); run('setEnabled', () => m.setEnabled(false)); run('setEnabledOn', () => m.setEnabled(true));
      run('notes', () => m.debugNotes()); run('pattern', () => !!m.debugPattern('reef'));
      run('stop', () => m.stop()); run('currentAfterStop', () => m.current);
      run('badSong', () => m.play('nope-song'));
      out.render = await __aw.Music.renderOffline('island', 1);
      out.acCount = window.__acCount();
      return out;
    });
    t.eq(r.headless, true, 'HEADLESS');
    t.eq(r.thrown.join('; '), '', 'nothing threw');
    t.eq(r.unlock, false, 'unlock() → false'); t.eq(r.ready, false, 'ready false');
    t.eq(r.play, false, 'play() → false'); t.eq(r.play_fanfare, false, 'play(fanfare) → false');
    t.eq(r.friendBeep, false, 'friendBeep → false'); t.eq(r.startHover, false, 'startHover → false');
    t.eq(r.debugGains, null, 'debugGains null');
    t.eq(r.mplay, true, 'music.play accepted'); t.eq(r.current, 'reef', 'music.current tracks the request');
    t.eq(r.notes, 0, 'no notes'); t.eq(r.pattern, true, 'pure composer still works');
    t.eq(r.currentAfterStop, null, 'stop clears current'); t.eq(r.badSong, false, 'unknown song → false');
    t.eq(r.render, null, 'renderOffline → null in HEADLESS');
    t.eq(r.acCount, 0, 'no AudioContext created in HEADLESS');
    t.eq(herr.join('\n'), '', 'no page errors');
    await hp.context().close();
  });

  await ctx.case('composer source uses the seeded RNG only (no Math.random)', async () => {
    t.ok(!AUDIO_SRC.includes('Math.' + 'random'), '00a_audio.js must not use Math.random');
    t.includes(AUDIO_SRC, 'new RNG(', 'composer uses RNG');
  });

  await ctx.case('no page errors', async () => {
    t.eq(errors.join('\n'), '', 'page errors');
  });
}, { budget: 45000 });
