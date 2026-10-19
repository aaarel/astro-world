// ───────────────────────────────────────────────────────────────────────────
// 00a_audio.js — Sound (synthesised SFX), Music (16-bar composer), SONGS
// ───────────────────────────────────────────────────────────────────────────
// Everything is synthesised with Web Audio: there are no audio files. Nothing
// here creates an AudioContext until sound.unlock() runs from a user gesture,
// and in HEADLESS mode every public method is an inert no-op.
//
//   sound.unlock()                        first parent click / key; idempotent
//   sound.play(name, {vol, pitch, pos})   one-shot SFX; pos → distance volume + pan
//   sound.startHover()/stopHover()        looping hover jet
//   sound.laserLoop(on) / zipLoop(on)     other loops
//   sound.friendBeep(distance)            'help' chirp, louder when closer
//   sound.setVolumes({master,sfx,music})  sound.setMusicEnabled(b)  sound.duck(s)
//   sound.listener = {pos:{x,y,z}, yaw}   set by the camera each frame
//   music.play(worldId) stop() pause() resume() setEnabled(b) current
//   SONGS[worldId]                        one 16-bar tune description per world

const SFX_NAMES = ['jump', 'hover', 'land', 'spin', 'coin', 'crate', 'bush', 'pop', 'bump', 'help', 'rescue', 'checkpoint',
  'boing', 'bubble', 'splash', 'laser', 'teleport', 'warp', 'button', 'bridge', 'grab', 'tug', 'snap', 'nope', 'gloves', 'panel',
  'shrink', 'grow', 'throw', 'roar', 'bosshit', 'fanfare', 'portal', 'menu', 'select', 'piece', 'stomp', 'zip', 'step', 'swim',
  'dizzy', 'melt', 'star'];

const AW_MAX_VOICES = 24;   // simultaneous one-shot voices (a coin shower must not crackle)
const AW_MIN_GAP = 0.03;    // seconds between two plays of the same SFX name
const AW_LOOKAHEAD = 0.1;   // music scheduler lookahead (seconds)
const AW_TICK_MS = 25;      // music scheduler timer period
const AW_LOOP_LEN = 3600;   // "forever" for looping voices; they are stopped explicitly
const awMidiHz = m => 440 * Math.pow(2, (m - 69) / 12);
const awSemi = n => Math.pow(2, n / 12);

// ─── AwVoice: a tiny synth toolkit bound to one destination node ──────────
// All times are relative to the voice start `t` (absolute context seconds).
class AwVoice {
  constructor(sound, dest, t, pitch = 1) {
    this.s = sound; this.ctx = sound.ctx; this.dest = dest; this.t = t; this.p = pitch; this.end = t;
  }
  _f(f) { return M.clamp(f, 10, this.ctx.sampleRate * 0.45); }
  // gain envelope: linear attack to o.g, then hold + linear release, or exponential decay ('perc')
  _env(t0, dur, o) {
    const g = this.ctx.createGain(), gp = g.gain;
    const peak = Math.max(1e-4, o.g == null ? 1 : o.g), a = Math.min(o.a == null ? 0.004 : o.a, dur * 0.5);
    gp.setValueAtTime(0, t0);
    gp.linearRampToValueAtTime(peak, t0 + a);
    if (o.shape === 'perc') gp.exponentialRampToValueAtTime(peak * 0.001, t0 + dur);
    else {
      const r = Math.max(0, Math.min(o.r == null ? Math.min(0.06, dur * 0.4) : o.r, dur - a));
      gp.setValueAtTime(peak, t0 + dur - r);
      gp.linearRampToValueAtTime(0, t0 + dur);
    }
    return g;
  }
  // optional low/high-pass between the envelope and the destination (lp, lp1 sweep target, lpT sweep time, q)
  _filter(env, t0, dur, o) {
    if (o.lp == null && o.hp == null) return env;
    const f = this.ctx.createBiquadFilter();
    f.type = o.lp != null ? 'lowpass' : 'highpass';
    f.frequency.setValueAtTime(this._f((o.lp != null ? o.lp : o.hp) * this.p), t0);
    if (o.lp1 != null) f.frequency.exponentialRampToValueAtTime(this._f(o.lp1 * this.p), t0 + (o.lpT || dur));
    f.Q.value = o.q == null ? 0.7 : o.q;
    env.connect(f);
    return f;
  }
  // frequency automation: f0 → f1 (by `slide` seconds, default whole note) → optional f2 at the end
  _ramp(param, f0, o, t0, dur) {
    param.setValueAtTime(this._f(f0 * this.p), t0);
    if (o.f1 == null) return;
    const tEnd = t0 + (o.slide != null ? o.slide : o.f2 != null ? dur * 0.5 : dur);
    param[o.lin ? 'linearRampToValueAtTime' : 'exponentialRampToValueAtTime'](this._f(o.f1 * this.p), tEnd);
    if (o.f2 != null) param.exponentialRampToValueAtTime(this._f(o.f2 * this.p), t0 + dur);
  }
  // oscillator note. o: {f1, f2, slide, lin, g, a, r, shape, lp, lp1, lpT, hp, q, detune, dest}
  tone(type, f0, dt, dur, o = {}) {
    const ctx = this.ctx, t0 = this.t + dt;
    const osc = ctx.createOscillator();
    osc.type = type;
    this._ramp(osc.frequency, f0, o, t0, dur);
    if (o.detune) osc.detune.value = o.detune;
    const env = this._env(t0, dur, o);
    osc.connect(env);
    this._filter(env, t0, dur, o).connect(o.dest || this.dest);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
    this.end = Math.max(this.end, t0 + dur + 0.02);
    return osc;
  }
  // filtered noise burst. o: {type:'bandpass'|'lowpass'|'highpass', f, f1, f2, slide, q, g, a, r, shape, dest}
  noise(dt, dur, o = {}) {
    const ctx = this.ctx, t0 = this.t + dt;
    const src = ctx.createBufferSource();
    src.buffer = this.s._noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    this._ramp(f.frequency, o.f == null ? 1000 : o.f, o, t0, dur);
    f.Q.value = o.q == null ? 1 : o.q;
    const env = this._env(t0, dur, o);
    src.connect(f); f.connect(env); env.connect(o.dest || this.dest);
    src.start(t0, this.s._noiseOffset()); src.stop(t0 + dur + 0.02);
    src.filter = f;
    this.end = Math.max(this.end, t0 + dur + 0.02);
    return src;
  }
  // low-frequency oscillator driving an AudioParam (vibrato, wobble, buzz)
  lfo(param, rate, depth, dt, dur, type = 'sine') {
    const ctx = this.ctx, t0 = this.t + dt;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = rate; g.gain.value = depth;
    o.connect(g); g.connect(param);
    o.start(t0); o.stop(t0 + dur + 0.02);
    return o;
  }
  // send this voice into the shared feedback delay ("space")
  space(amount) {
    const d = this.s.delay;
    if (!d || !(amount > 0)) return;
    const g = this.ctx.createGain();
    g.gain.value = amount;
    this.dest.connect(g); g.connect(d.in);
  }
}

// ─── SFX recipes: name → (voice, options) → duration in seconds ───────────
// Toy-like and friendly: sine/triangle blips with slides, band-passed noise
// puffs, little chord stabs. Frequencies are multiplied by the voice pitch.
const AW_SFX = {
  jump: v => { v.tone('sine', 400, 0, 0.17, { f1: 900, g: 0.45, r: 0.09 }); v.tone('triangle', 800, 0.03, 0.12, { f1: 1500, g: 0.1, r: 0.06 }); return 0.2; },
  hover: v => { for (let i = 0; i < 2; i++) v.noise(i * 0.1, 0.09, { f: 650, f1: 420, q: 1.2, g: 0.65, a: 0.015, shape: 'perc' }); return 0.22; },
  land: (v, o) => {
    const k = M.clamp(o.vol == null ? 1 : o.vol, 0.2, 1.5);
    v.tone('sine', 150, 0, 0.14, { f1: 48, g: 0.8, a: 0.003, shape: 'perc' });
    v.noise(0, 0.07, { type: 'lowpass', f: 500 + 900 * k, g: 0.35, a: 0.002, shape: 'perc' });
    return 0.17;
  },
  spin: v => {
    v.noise(0, 0.32, { f: 350, f1: 2600, f2: 500, slide: 0.14, q: 1.4, g: 0.48, a: 0.03, r: 0.12 });
    v.tone('sine', 300, 0, 0.3, { f1: 700, f2: 250, slide: 0.14, g: 0.12, r: 0.1 });
    return 0.34;
  },
  coin: (v, o) => {
    const m = awSemi(M.clamp(Math.round(o.chain || 0), 0, 12));  // one semitone up per chain step, up to +12
    v.tone('sine', 1046 * m, 0, 0.42, { f1: 1568 * m, slide: 0.05, g: 0.65, a: 0.002, shape: 'perc' });
    v.tone('triangle', 2093 * m, 0, 0.18, { g: 0.14, shape: 'perc' });
    v.space(0.2);
    return 0.45;
  },
  crate: v => {
    v.noise(0, 0.09, { type: 'lowpass', f: 2200, f1: 500, g: 0.9, a: 0.001, shape: 'perc' });
    [[0.05, 260], [0.11, 200], [0.19, 300]].forEach(([dt, f]) => v.tone('triangle', f, dt, 0.07, { f1: 120, g: 0.35, a: 0.002, shape: 'perc' }));
    [0.06, 0.12, 0.2].forEach(dt => v.noise(dt, 0.04, { f: 1500, q: 2, g: 0.3, a: 0.001, shape: 'perc' }));
    return 0.3;
  },
  bush: v => {
    v.noise(0, 0.14, { type: 'highpass', f: 1800, g: 0.6, a: 0.004, shape: 'perc' });
    v.noise(0.03, 0.1, { f: 3500, q: 1.5, g: 0.3, shape: 'perc' });
    v.tone('triangle', 520, 0, 0.09, { f1: 240, g: 0.25, shape: 'perc' });
    return 0.2;
  },
  pop: v => {
    v.tone('sine', 650, 0, 0.06, { f1: 140, g: 0.7, a: 0.002, shape: 'perc' });
    const w = v.tone('triangle', 720, 0.05, 0.36, { f1: 240, g: 0.3, a: 0.01, r: 0.12 });
    v.lfo(w.frequency, 11, 40, 0.05, 0.36);
    return 0.45;
  },
  bump: v => {
    const b = v.tone('triangle', 170, 0, 0.3, { f1: 95, g: 0.45, a: 0.005, r: 0.12 });
    v.lfo(b.frequency, 9, 18, 0, 0.3);
    v.tone('sine', 320, 0.02, 0.16, { f1: 170, g: 0.3, a: 0.02, r: 0.08 });
    return 0.33;
  },
  help: v => {
    [[880, 0, 0.09], [1175, 0.12, 0.11]].forEach(([f, dt, d]) => {
      v.tone('square', f, dt, d, { g: 0.12, a: 0.004, r: 0.03, lp: 2800 });
      v.tone('sine', f, dt, d, { g: 0.22, a: 0.004, r: 0.03 });
    });
    return 0.25;
  },
  rescue: v => {
    [0, 4, 7, 12].forEach((n, i) => {
      const f = 523.25 * awSemi(n), dt = i * 0.11, d = i === 3 ? 0.45 : 0.14;
      v.tone('triangle', f, dt, d, { g: 0.35, a: 0.005, r: i === 3 ? 0.25 : 0.05 });
      v.tone('sine', f * 2, dt, d * 0.8, { g: 0.1, shape: 'perc' });
    });
    v.space(0.25);
    return 0.8;
  },
  checkpoint: v => {
    [0, 3, 7, 10, 12].forEach((n, i) => {
      const f = 659.25 * awSemi(n);
      v.tone('sine', f, i * 0.08, 0.5, { g: 0.32, a: 0.003, shape: 'perc' });
      v.tone('sine', f * 2.76, i * 0.08, 0.2, { g: 0.07, shape: 'perc' });
    });
    v.space(0.3);
    return 0.9;
  },
  boing: (v, o) => {
    const f = 180 + 200 * M.clamp(o.vol == null ? 1 : o.vol, 0.2, 1.5);
    const b = v.tone('triangle', f * 0.6, 0, 0.38, { f1: f * 1.5, f2: f * 0.9, slide: 0.08, g: 0.45, a: 0.004, r: 0.15 });
    v.lfo(b.frequency, 14, f * 0.12, 0.06, 0.32);
    v.noise(0, 0.03, { f: 2000, g: 0.2, shape: 'perc' });
    return 0.4;
  },
  bubble: v => {
    v.tone('sine', 280, 0, 0.1, { f1: 760, g: 0.5, a: 0.01, shape: 'perc' });
    v.tone('sine', 340, 0.09, 0.14, { f1: 900, g: 0.35, a: 0.01, shape: 'perc' });
    [1760, 2349, 2794].forEach((f, i) => v.tone('sine', f, 0.2 + i * 0.05, 0.25, { g: 0.12, shape: 'perc' }));
    return 0.55;
  },
  splash: v => {
    v.noise(0, 0.45, { type: 'lowpass', f: 2600, f1: 320, g: 0.7, a: 0.01, shape: 'perc' });
    v.tone('sine', 420, 0, 0.14, { f1: 110, g: 0.4, a: 0.004, shape: 'perc' });
    v.noise(0.05, 0.3, { f: 900, q: 0.8, g: 0.25, a: 0.02, r: 0.15 });
    return 0.5;
  },
  laser: v => {
    v.tone('sawtooth', 110, 0, 0.32, { g: 0.2, a: 0.01, r: 0.1, lp: 900 });
    v.tone('sawtooth', 55.5, 0, 0.32, { g: 0.18, a: 0.01, r: 0.1, lp: 600 });
    const h = v.tone('square', 220, 0, 0.32, { g: 0.07, a: 0.01, r: 0.1, lp: 1500 });
    v.lfo(h.detune, 30, 40, 0, 0.32);
    return 0.35;
  },
  teleport: v => {
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => v.tone('sine', 440 * awSemi(n), i * 0.045, 0.3, { g: 0.25, a: 0.004, shape: 'perc' }));
    v.noise(0, 0.4, { type: 'highpass', f: 1200, f1: 8000, g: 0.25, a: 0.05, r: 0.2 });
    v.space(0.35);
    return 0.75;
  },
  warp: v => {
    v.noise(0, 0.65, { f: 1600, f1: 180, f2: 2800, slide: 0.3, q: 1.6, g: 0.55, a: 0.03, r: 0.2 });
    v.tone('sine', 420, 0, 0.65, { f1: 90, f2: 900, slide: 0.3, g: 0.25, a: 0.02, r: 0.2 });
    v.space(0.3);
    return 0.7;
  },
  button: v => {
    v.noise(0, 0.025, { f: 3000, q: 1, g: 0.5, a: 0.001, shape: 'perc' });
    v.tone('sine', 620, 0.03, 0.16, { f1: 930, slide: 0.08, g: 0.4, a: 0.005, r: 0.06 });
    return 0.2;
  },
  bridge: v => {
    [0, 4, 7, 12].forEach((n, i) => {
      const f = 523.25 * awSemi(n);
      v.tone('sine', f, i * 0.13, 0.5, { g: 0.3, a: 0.003, shape: 'perc' });
      v.tone('sine', f * 2.4, i * 0.13, 0.22, { g: 0.08, shape: 'perc' });
    });
    [0, 4, 7, 12].forEach(n => v.tone('triangle', 523.25 * awSemi(n), 0.55, 0.7, { g: 0.14, a: 0.01, r: 0.4 }));
    v.space(0.3);
    return 1.3;
  },
  grab: v => { v.tone('triangle', 820, 0, 0.035, { g: 0.35, a: 0.002, shape: 'perc' }); v.noise(0, 0.02, { f: 2500, g: 0.3, a: 0.001, shape: 'perc' }); return 0.06; },
  tug: v => {
    const c = v.tone('sawtooth', 240, 0, 0.22, { f1: 300, g: 0.2, a: 0.03, r: 0.08, lp: 1200, q: 3 });
    v.lfo(c.frequency, 22, 25, 0, 0.22, 'triangle');
    v.noise(0, 0.2, { f: 900, q: 3, g: 0.18, a: 0.03, r: 0.1 });
    return 0.25;
  },
  snap: v => {
    v.tone('triangle', 320, 0, 0.26, { f1: 70, g: 0.5, a: 0.002, shape: 'perc' });
    v.noise(0, 0.05, { f: 2500, g: 0.4, shape: 'perc' });
    [2093, 2637, 3136, 3951].forEach((f, i) => v.tone('sine', f, 0.08 + i * 0.045, 0.25, { g: 0.1, shape: 'perc' }));
    return 0.45;
  },
  nope: v => {
    v.tone('triangle', 440, 0, 0.15, { f1: 400, g: 0.4, a: 0.01, r: 0.05, lin: true });
    v.tone('triangle', 349, 0.18, 0.22, { f1: 300, g: 0.4, a: 0.01, r: 0.08, lin: true });
    return 0.42;
  },
  gloves: v => {
    [0, 4, 7, 12].forEach((n, i) => v.tone('triangle', 261.6 * awSemi(n), i * 0.02, 0.55, { g: 0.18, a: 0.01, r: 0.3 }));
    v.tone('sine', 1046, 0.1, 0.4, { f1: 2093, slide: 0.15, g: 0.15, shape: 'perc' });
    v.space(0.2);
    return 0.65;
  },
  panel: v => {
    v.noise(0, 0.25, { f: 1300, q: 6, g: 0.6, a: 0.001, shape: 'perc' });
    [1200, 1717, 2340].forEach((f, i) => v.tone('sine', f, 0, 0.3 - i * 0.05, { g: 0.12, shape: 'perc' }));
    v.tone('sine', 110, 0, 0.18, { f1: 50, g: 0.6, shape: 'perc' });
    [0.14, 0.22, 0.28].forEach(dt => v.noise(dt, 0.04, { f: 2200, q: 4, g: 0.25, a: 0.001, shape: 'perc' }));
    return 0.4;
  },
  shrink: v => { const w = v.tone('sine', 1250, 0, 0.42, { f1: 380, g: 0.4, a: 0.02, r: 0.08 }); v.lfo(w.frequency, 6, 25, 0, 0.42); return 0.45; },
  grow: v => { const w = v.tone('sine', 380, 0, 0.42, { f1: 1250, g: 0.4, a: 0.02, r: 0.08 }); v.lfo(w.frequency, 6, 25, 0, 0.42); return 0.45; },
  throw: v => {
    v.noise(0, 0.14, { type: 'highpass', f: 500, f1: 4500, g: 0.6, a: 0.01, shape: 'perc' });
    v.noise(0, 0.2, { f: 800, f1: 3500, q: 2, g: 0.3, a: 0.02, r: 0.1 });
    return 0.22;
  },
  roar: v => {
    const r1 = v.tone('sawtooth', 72, 0, 0.8, { f1: 95, f2: 60, slide: 0.3, g: 0.26, a: 0.06, r: 0.3, lp: 520, q: 4 });
    v.lfo(r1.frequency, 7, 6, 0, 0.8);
    v.tone('sawtooth', 72.5, 0, 0.8, { f1: 95.5, f2: 60, slide: 0.3, g: 0.22, a: 0.06, r: 0.3, lp: 1100, q: 5 });
    v.noise(0, 0.8, { type: 'lowpass', f: 400, g: 0.22, a: 0.1, r: 0.3 });
    return 0.85;
  },
  bosshit: v => {
    v.tone('sine', 95, 0, 0.35, { f1: 38, g: 0.9, a: 0.003, shape: 'perc' });
    v.noise(0, 0.1, { type: 'lowpass', f: 1200, g: 0.5, a: 0.001, shape: 'perc' });
    [660, 1332, 1980].forEach((f, i) => v.tone('sine', f, 0.01, 0.8 - i * 0.2, { g: 0.2 / (i + 1), shape: 'perc' }));
    return 0.85;
  },
  fanfare: v => {
    const C5 = 523.25;
    const mel = [[0, 0, 0.11], [0, 0.13, 0.11], [0, 0.26, 0.11], [4, 0.4, 0.4], [2, 0.84, 0.13], [4, 0.99, 0.13], [7, 1.14, 0.86]];
    for (const [n, dt, d] of mel) {
      const f = C5 * awSemi(n);
      v.tone('triangle', f, dt, d, { g: 0.3, a: 0.006, r: Math.min(0.08, d * 0.4) });
      v.tone('sine', f * 2, dt, d, { g: 0.06, a: 0.006, r: 0.05 });
    }
    const chords = [[[0, 4, 7], 0, 0.38], [[5, 9, 12], 0.4, 0.42], [[7, 11, 14], 0.84, 0.28], [[0, 4, 7, 12], 1.14, 0.9]];
    for (const [tones, dt, d] of chords) for (const n of tones) v.tone('square', C5 * 0.5 * awSemi(n), dt, d, { g: 0.04, a: 0.01, r: 0.1, lp: 1800 });
    v.tone('sine', 150, 0, 0.3, { f1: 45, slide: 0.1, g: 0.5, a: 0.002, shape: 'perc' });
    v.tone('sine', 150, 1.14, 0.35, { f1: 45, slide: 0.1, g: 0.55, a: 0.002, shape: 'perc' });
    v.noise(1.14, 0.7, { type: 'highpass', f: 5000, g: 0.12, a: 0.005, shape: 'perc' });
    v.space(0.25);
    return 2.1;
  },
  portal: v => {
    [0, 4, 7, 9, 12, 16, 19, 21, 24, 19, 16, 12].forEach((n, i) => {
      const f = 392 * awSemi(n);
      v.tone('sine', f, i * 0.055, 0.35, { g: 0.22, a: 0.004, shape: 'perc' });
      v.tone('triangle', f * 1.005, i * 0.055, 0.25, { g: 0.06, shape: 'perc' });
    });
    v.noise(0, 0.7, { f: 3000, f1: 6000, q: 2, g: 0.08, a: 0.2, r: 0.3 });
    v.space(0.45);
    return 1.0;
  },
  menu: v => { v.tone('triangle', 1500, 0, 0.025, { g: 0.5, a: 0.001, shape: 'perc' }); v.noise(0, 0.015, { f: 4000, g: 0.3, a: 0.001, shape: 'perc' }); return 0.05; },
  select: v => {
    v.tone('sine', 880, 0, 0.1, { g: 0.4, a: 0.004, r: 0.03 });
    v.tone('sine', 1320, 0.09, 0.22, { g: 0.4, a: 0.004, shape: 'perc' });
    v.tone('triangle', 2640, 0.09, 0.15, { g: 0.08, shape: 'perc' });
    return 0.33;
  },
  piece: v => {
    [0, 4, 7, 12].forEach((n, i) => {
      const f = 1046.5 * awSemi(n);
      v.tone('sine', f, i * 0.08, 0.6, { g: 0.28, a: 0.003, shape: 'perc' });
      v.tone('sine', f * 3.01, i * 0.08, 0.15, { g: 0.05, shape: 'perc' });
    });
    v.noise(0.1, 0.5, { type: 'highpass', f: 6000, g: 0.08, a: 0.1, r: 0.3 });
    v.space(0.35);
    return 0.95;
  },
  stomp: v => {
    v.tone('sine', 320, 0, 0.12, { f1: 70, g: 0.7, a: 0.002, shape: 'perc' });
    v.noise(0, 0.1, { type: 'lowpass', f: 900, f1: 200, g: 0.5, a: 0.002, shape: 'perc' });
    v.tone('triangle', 200, 0.1, 0.18, { f1: 520, g: 0.25, a: 0.01, r: 0.08 });
    return 0.3;
  },
  zip: v => {
    v.tone('sawtooth', 180, 0, 0.32, { f1: 420, g: 0.15, a: 0.02, r: 0.1, lp: 1400 });
    v.noise(0, 0.32, { f: 1500, f1: 2800, q: 1.2, g: 0.35, a: 0.02, r: 0.12 });
    return 0.35;
  },
  step: v => { v.noise(0, 0.06, { type: 'lowpass', f: 500, f1: 150, g: 0.6, a: 0.003, shape: 'perc' }); return 0.08; },
  swim: v => {
    v.noise(0, 0.28, { type: 'lowpass', f: 700, f1: 1400, f2: 400, slide: 0.1, g: 0.4, a: 0.05, r: 0.12 });
    [0.08, 0.17].forEach((dt, i) => v.tone('sine', 400 + i * 150, dt, 0.08, { f1: 900 + i * 200, g: 0.2, a: 0.005, shape: 'perc' }));
    return 0.32;
  },
  dizzy: v => {
    for (let i = 0; i < 2; i++) {
      const d = v.tone('sine', 1300 - i * 150, i * 0.07, 0.6, { f1: 900 - i * 100, g: 0.22, a: 0.02, r: 0.15 });
      v.lfo(d.frequency, 9 + i * 2, 180, i * 0.07, 0.6);
    }
    return 0.7;
  },
  melt: v => {
    v.noise(0, 0.55, { type: 'highpass', f: 3000, f1: 800, g: 0.2, a: 0.02, r: 0.3 });
    const m = v.tone('sine', 620, 0, 0.5, { f1: 110, g: 0.3, a: 0.02, r: 0.15 });
    v.lfo(m.frequency, 7, 15, 0, 0.5);
    return 0.6;
  },
  star: v => {
    [2093, 2637, 3136].forEach((f, i) => v.tone('sine', f, i * 0.06, 0.3, { g: 0.25, a: 0.003, shape: 'perc' }));
    v.noise(0, 0.25, { type: 'highpass', f: 7000, g: 0.1, a: 0.02, shape: 'perc' });
    v.space(0.3);
    return 0.5;
  },
};

// ─── Sound: context, buses, one-shot SFX, loops, volumes ──────────────────
class Sound {
  constructor() {
    this.ctx = null; this.master = null; this.sfxBus = null; this.musicBus = null; this.comp = null; this.delay = null;
    this.offline = false;      // bound to an OfflineAudioContext (tests / renders)
    this.unlocked = false;     // onUnlock callbacks have fired
    this.listener = { pos: { x: 0, y: 0, z: 0 }, yaw: 0 };
    this.vol = { master: CONFIG.audio.master, sfx: CONFIG.audio.sfx, music: CONFIG.audio.music };
    this.musicEnabled = true;
    this.duckUntil = 0;
    this.music = null;         // the Music instance registers itself here
    this.onUnlock = [];        // callbacks fired once the context is running
    this._last = {};           // SFX name → last start time (rate limit)
    this._voices = [];         // {end} of live one-shot voices (voice cap)
    this._loops = {};          // loop name → {g, nodes}
    this._noiseBuf = null; this._noiseCursor = 0;
  }
  get ready() { return !!this.ctx && (this.offline || this.ctx.state === 'running'); }

  // Create (once) and resume the AudioContext. Safe to call on every click.
  // opts.ctx binds to a caller-provided context (OfflineAudioContext for renders).
  unlock(opts) {
    if (HEADLESS) return false;
    try {
      if (!this.ctx) {
        let ctx = opts && opts.ctx;
        if (ctx) this.offline = true;
        else {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          ctx = new AC({ latencyHint: 'interactive' });
        }
        this.ctx = ctx;
        this._build();
        if (!this.offline) ctx.addEventListener('statechange', () => this._checkUnlocked());
      }
      if (!this.offline && this.ctx.state !== 'running') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
      this._checkUnlocked();
      return true;
    } catch (e) { return false; }
  }
  _checkUnlocked() {
    if (this.unlocked || !this.ready) return;
    this.unlocked = true;
    for (const fn of this.onUnlock.slice()) { try { fn(); } catch (e) { console.error(e); } }
  }
  // Convenience: unlock on the first pointer/key event (listeners removed once running).
  armAutoUnlock() {
    if (HEADLESS) return;
    const h = () => { this.unlock(); if (this.ready) for (const ev of ['pointerdown', 'keydown', 'touchend']) window.removeEventListener(ev, h, true); };
    for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, h, true);
  }
  // master → compressor → destination; sfx + music buses; shared delay; noise buffer
  _build() {
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.gain.value = this.vol.master;
    let out = ctx.destination;
    try {
      const c = ctx.createDynamicsCompressor();
      c.threshold.value = -10; c.knee.value = 12; c.ratio.value = 2.5; c.attack.value = 0.01; c.release.value = 0.25;
      c.connect(ctx.destination); out = c; this.comp = c;
    } catch (e) { this.comp = null; }
    this.master.connect(out);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.vol.sfx; this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.musicEnabled ? this.vol.music : 0; this.musicBus.connect(this.master);
    // a silent keep-alive source keeps the buses processed, so their gain automation
    // advances (and .value reads are truthful) even while no voice is connected
    try {
      const k = ctx.createConstantSource(); k.offset.value = 0;
      k.connect(this.sfxBus); k.connect(this.musicBus); k.start();
      this._keepAlive = k;
    } catch (e) { this._keepAlive = null; }
    try {
      const inp = ctx.createGain(), d = ctx.createDelay(1.5), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), o = ctx.createGain();
      d.delayTime.value = 0.32; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2400; o.gain.value = 0.7;
      inp.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(o); o.connect(this.master);
      this.delay = { in: inp, node: d, fb, lp, out: o };
    } catch (e) { this.delay = null; }
    // 1.5 s of seeded white noise, shared by every noise burst
    const n = Math.floor(ctx.sampleRate * 1.5), buf = ctx.createBuffer(1, n, ctx.sampleRate), data = buf.getChannelData(0), r = new RNG(0x5eed1);
    for (let i = 0; i < n; i++) data[i] = r.next() * 2 - 1;
    this._noiseBuf = buf; this._noiseCursor = 0;
  }
  _noiseOffset() {
    this._noiseCursor = (this._noiseCursor + 0.137) % (this._noiseBuf.duration - 0.05);
    return this._noiseCursor;
  }

  // One-shot SFX. o: {vol=1, pitch=1, pos:{x,y,z}, chain}. Returns true when a voice started.
  play(name, o = {}) {
    if (HEADLESS || !this.ready) return false;
    const recipe = AW_SFX[name];
    if (!recipe) return false;
    try {
      const ctx = this.ctx, now = ctx.currentTime;
      const last = this._last[name];
      if (last != null && now - last < AW_MIN_GAP) return false;
      // prune finished voices, then apply the cap
      if (this._pruneVoices(now) >= AW_MAX_VOICES) return false;
      let gain = M.clamp(o.vol == null ? 1 : +o.vol, 0, 4), pan = 0;
      if (o.pos) {
        // distance attenuation (full within 6 m, silent at 40 m) and pan from the listener yaw
        const L = this.listener || {}, lp = L.pos || { x: 0, y: 0, z: 0 };
        const dx = (o.pos.x || 0) - (lp.x || 0), dy = (o.pos.y || 0) - (lp.y || 0), dz = (o.pos.z || 0) - (lp.z || 0);
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz), att = 1 - M.smoothstep(6, 40, d);
        if (att <= 0.001) return false;
        gain *= att;
        const yaw = L.yaw || 0;  // camera heading (yaw 0 looks down -Z, +X is to the right)
        if (d > 0.5) pan = M.clamp(((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d) * 0.8 * M.smoothstep(0.5, 4, d), -1, 1);
      }
      this._last[name] = now;
      const g = ctx.createGain(); g.gain.value = gain;
      let tail = g;
      if (pan !== 0 && ctx.createStereoPanner) {
        try { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); tail = p; } catch (e) { tail = g; }
      }
      tail.connect(this.sfxBus);
      const v = new AwVoice(this, g, now + 0.003, M.clamp(o.pitch == null ? 1 : +o.pitch, 0.25, 4));
      const dur = recipe(v, o) || 0.3;
      const end = Math.max(v.end, v.t + dur) + 0.05;
      this._voices.push({ end });
      setTimeout(() => { try { g.disconnect(); if (tail !== g) tail.disconnect(); } catch (e) { /* ignore */ } }, Math.ceil((end - now) * 1000) + 100);
      return true;
    } catch (e) { return false; }
  }
  // drop finished voices from the live list; returns how many are still sounding
  _pruneVoices(now) {
    const vs = this._voices; let n = 0;
    for (let i = 0; i < vs.length; i++) if (vs[i].end > now) vs[n++] = vs[i];
    vs.length = n;
    return n;
  }
  // 'help' chirp of a waiting friend: full volume at ≤ 4 m, silent beyond 30 m
  friendBeep(distance) {
    const d = +distance, vol = 1 - M.smoothstep(4, 30, isFinite(d) ? d : 0);
    if (vol <= 0.01) return false;
    return this.play('help', { vol });
  }

  // ── loops (hover jet, laser hum, zipline whirr) ──
  _loop(name, build) {
    if (HEADLESS || !this.ready || this._loops[name]) return false;
    try {
      const ctx = this.ctx, now = ctx.currentTime, g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(1, now + 0.12);
      g.connect(this.sfxBus);
      const nodes = build(new AwVoice(this, g, now, 1));
      this._loops[name] = { g, nodes };
      return true;
    } catch (e) { return false; }
  }
  _endLoop(name, fade = 0.15) {
    const L = this._loops[name];
    if (!L) return;
    delete this._loops[name];
    try {
      const now = this.ctx.currentTime, gp = L.g.gain;
      gp.cancelScheduledValues(now); gp.setValueAtTime(Math.max(gp.value, 0.0001), now); gp.exponentialRampToValueAtTime(0.0001, now + fade);
      for (const node of L.nodes) { try { node.stop(now + fade + 0.03); } catch (e) { /* already stopped */ } }
      setTimeout(() => { try { L.g.disconnect(); } catch (e) { /* ignore */ } }, (fade + 0.15) * 1000);
    } catch (e) { /* ignore */ }
  }
  startHover() {
    return this._loop('hover', v => {
      const jet = v.noise(0, AW_LOOP_LEN, { f: 820, q: 0.9, g: 0.4, a: 0.1 });
      const puff = v.lfo(jet.filter.frequency, 9, 260, 0, AW_LOOP_LEN);
      const low = v.noise(0, AW_LOOP_LEN, { type: 'lowpass', f: 300, g: 0.25, a: 0.1 });
      return [jet, puff, low];
    });
  }
  stopHover() { this._endLoop('hover', 0.18); }
  laserLoop(on) {
    if (!on) { this._endLoop('laser', 0.12); return false; }
    return this._loop('laser', v => {
      const a = v.tone('sawtooth', 110, 0, AW_LOOP_LEN, { g: 0.16, a: 0.05, lp: 800 });
      const b = v.tone('sawtooth', 55.4, 0, AW_LOOP_LEN, { g: 0.16, a: 0.05, lp: 500 });
      const h = v.tone('square', 220, 0, AW_LOOP_LEN, { g: 0.05, a: 0.05, lp: 1500 });
      const buzz = v.lfo(h.detune, 28, 35, 0, AW_LOOP_LEN);
      return [a, b, h, buzz];
    });
  }
  zipLoop(on) {
    if (!on) { this._endLoop('zip', 0.12); return false; }
    return this._loop('zip', v => {
      const n = v.noise(0, AW_LOOP_LEN, { f: 1800, q: 1.5, g: 0.3, a: 0.05 });
      const l1 = v.lfo(n.filter.frequency, 18, 500, 0, AW_LOOP_LEN);
      const s = v.tone('sawtooth', 300, 0, AW_LOOP_LEN, { g: 0.08, a: 0.05, lp: 1200 });
      const l2 = v.lfo(s.frequency, 18, 20, 0, AW_LOOP_LEN);
      return [n, l1, s, l2];
    });
  }

  // ── volumes ──
  // (explicit ramps rather than setTargetAtTime: a bus without inputs is not processed,
  // so a target curve would not advance until the next voice connects)
  _rampGain(param, target, sec) {
    const now = this.ctx.currentTime;
    param.cancelScheduledValues(now); param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(target, now + sec);
  }
  setVolumes(o = {}) {
    for (const k of ['master', 'sfx', 'music']) if (o[k] != null && isFinite(+o[k])) this.vol[k] = M.clamp(+o[k], 0, 1);
    if (HEADLESS || !this.ctx) return;
    try {
      this._rampGain(this.master.gain, this.vol.master, 0.05);
      this._rampGain(this.sfxBus.gain, this.vol.sfx, 0.05);
      this._applyMusicGain(0.08);
    } catch (e) { /* ignore */ }
  }
  _applyMusicGain(ramp) { this._rampGain(this.musicBus.gain, this.musicEnabled ? this.vol.music : 0, ramp); }
  setMusicEnabled(on) {
    this.musicEnabled = !!on;
    if (this.music) this.music._enabledChanged(this.musicEnabled);
    if (HEADLESS || !this.ctx) return;
    try { this._applyMusicGain(0.3); } catch (e) { /* ignore */ }
  }
  // Dip the music bus to CONFIG.audio.duck × music volume, then recover smoothly.
  duck(seconds = 1.2) {
    if (HEADLESS || !this.ctx) return;
    try {
      const g = this.musicBus.gain, now = this.ctx.currentTime, s = Math.max(0.3, +seconds || 1.2);
      const full = this.musicEnabled ? this.vol.music : 0, low = full * CONFIG.audio.duck;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(low, now + 0.08);
      g.setValueAtTime(low, now + s * 0.45);
      g.linearRampToValueAtTime(full, now + s);
      this.duckUntil = now + s;
    } catch (e) { /* ignore */ }
  }
  debugGains() {
    if (!this.ctx) return null;
    return { master: this.master.gain.value, sfx: this.sfxBus.gain.value, music: this.musicBus.gain.value, voices: this._pruneVoices(this.ctx.currentTime), loops: Object.keys(this._loops) };
  }
}

// ─── SONGS: one 16-bar tune description per world ─────────────────────────
// key = root MIDI note; chords = 16 roman numerals (case = quality, b/# allowed,
// suffixes 7 maj7 6 sus2 sus4 dim +); meter 3 = waltz; space = delay send;
// arpRate in 16th steps; mix = per-part gain multipliers; melodySeed drives the
// deterministic composer. All songs are 118 bpm × tempoMul.
const SONGS = {
  title: { bpm: 118, key: 60, scale: 'major', mood: 'title', lead: 'triangle', bass: 'pluck', drums: 'light', arp: true, arpRate: 2, pad: true, swing: 0, tempoMul: 1, melodySeed: 101, space: 0.25,
    chords: ['I', 'V', 'vi', 'IV', 'I', 'V', 'IV', 'IV', 'I', 'V', 'vi', 'IV', 'ii', 'IV', 'V', 'I'] },
  island: { bpm: 118, key: 62, scale: 'major', mood: 'sunny', lead: 'pluck', bass: 'pluck', drums: 'light', arp: false, pad: false, swing: 0.15, tempoMul: 1, melodySeed: 7, space: 0.2, mix: { lead: 1.3, bass: 1.15 },
    chords: ['I', 'I', 'IV', 'V', 'I', 'vi', 'IV', 'V', 'I', 'I', 'IV', 'V', 'vi', 'IV', 'V', 'I'] },
  reef: { bpm: 118, key: 64, scale: 'lydian', mood: 'underwater', lead: 'sine', bass: 'sub', drums: 'none', arp: true, arpRate: 4, pad: true, swing: 0, tempoMul: 0.72, melodySeed: 23, space: 0.65, mix: { lead: 0.85, pad: 0.7 },
    chords: ['I', 'II', 'I', 'II', 'vi', 'II', 'I', 'I', 'I', 'II', 'I', 'II', 'iii', 'II', 'I', 'I'] },
  station: { bpm: 118, key: 57, scale: 'minor', mood: 'space', lead: 'square', bass: 'pluck', drums: 'electro', arp: true, arpRate: 1, arpWave: 'square', pad: false, swing: 0, tempoMul: 1.06, melodySeed: 42, space: 0.3,
    chords: ['i', 'i', 'VI', 'VII', 'i', 'i', 'III', 'VII', 'i', 'i', 'VI', 'VII', 'iv', 'VI', 'VII', 'i'] },
  candy: { bpm: 118, key: 67, scale: 'major', mood: 'candy', lead: 'bell', bass: 'pluck', drums: 'light', arp: false, pad: false, swing: 0.22, tempoMul: 1.1, melodySeed: 77, space: 0.3, mix: { lead: 1.25, bass: 1.1 },
    chords: ['I', 'vi', 'IV', 'V', 'I', 'vi', 'ii', 'V', 'I', 'vi', 'IV', 'V', 'IV', 'V', 'I', 'I'] },
  jungle: { bpm: 118, key: 55, scale: 'pentatonic', mood: 'jungle', lead: 'flute', bass: 'sub', drums: 'bongo', arp: false, pad: false, swing: 0.1, tempoMul: 1, melodySeed: 311, space: 0.35,
    chords: ['I', 'I', 'IV', 'I', 'I', 'I', 'V', 'IV', 'I', 'I', 'IV', 'I', 'vi', 'IV', 'V', 'I'] },
  squishy: { bpm: 118, key: 65, scale: 'major', mood: 'squishy', lead: 'sine', bass: 'sub', drums: 'light', arp: false, pad: true, swing: 0.28, tempoMul: 0.92, melodySeed: 505, space: 0.3,
    chords: ['I', 'IV', 'I', 'V', 'I', 'IV', 'ii', 'V', 'I', 'IV', 'I', 'V', 'vi', 'ii', 'V', 'I'] },
  dragon: { bpm: 118, key: 55, scale: 'minor', mood: 'dragon', lead: 'triangle', bass: 'tuba', drums: 'march', arp: false, pad: false, swing: 0, tempoMul: 0.98, melodySeed: 909, space: 0.2,
    chords: ['i', 'iv', 'i', 'V', 'i', 'VI', 'iv', 'V', 'i', 'iv', 'VII', 'III', 'VI', 'iv', 'V', 'i'] },
  gorilla: { bpm: 118, key: 60, scale: 'mixolydian', mood: 'gorilla', lead: 'square', bass: 'sub', drums: 'march', arp: false, pad: false, swing: 0.12, tempoMul: 0.9, melodySeed: 1234, space: 0.15,
    chords: ['I', 'VII', 'IV', 'I', 'I', 'VII', 'IV', 'IV', 'I', 'VII', 'IV', 'I', 'v', 'VII', 'IV', 'I'] },
  tentacle: { bpm: 118, key: 57, scale: 'dorian', mood: 'tentacle', lead: 'bell', bass: 'sub', drums: 'swing', arp: true, arpRate: 2, pad: true, swing: 0.3, tempoMul: 0.84, melodySeed: 2024, space: 0.55,
    chords: ['i', 'IV', 'i', 'IV', 'i', 'ii', 'IV', 'i', 'i', 'IV', 'i', 'IV', 'VII', 'IV', 'v', 'i'] },
  serpent: { bpm: 118, key: 52, scale: 'dorian', mood: 'serpent', lead: 'pluck', bass: 'pluck', drums: 'light', arp: false, pad: true, swing: 0.08, tempoMul: 0.95, melodySeed: 313, space: 0.4, mix: { lead: 1.15 },
    chords: ['i', 'i', 'IV', 'i', 'i', 'VII', 'IV', 'i', 'i', 'i', 'IV', 'i', 'ii', 'IV', 'VII', 'i'] },
  camo: { bpm: 118, key: 62, scale: 'minor', mood: 'camo', lead: 'square', bass: 'pluck', drums: 'swing', arp: false, pad: false, swing: 0.3, tempoMul: 0.9, melodySeed: 4242, space: 0.2,
    chords: ['i', 'i', 'i', 'i', 'iv', 'iv', 'i', 'i', 'i', 'i', 'i', 'i', 'VI', 'V', 'i', 'i'] },
  feather: { bpm: 118, key: 65, scale: 'lydian', mood: 'feather', lead: 'flute', bass: 'sub', drums: 'light', arp: true, arpRate: 2, pad: true, swing: 0, tempoMul: 0.85, melodySeed: 1313, space: 0.6, mix: { drums: 0.45, pad: 0.7, lead: 0.9 },
    chords: ['I', 'II', 'iii', 'II', 'I', 'II', 'vi', 'V', 'I', 'II', 'iii', 'II', 'vi', 'II', 'V', 'I'] },
  lost: { bpm: 118, key: 57, scale: 'minor', mood: 'lost', lead: 'sine', bass: 'sub', drums: 'none', arp: true, arpRate: 2, pad: true, swing: 0, tempoMul: 0.7, melodySeed: 808, space: 0.75, mix: { lead: 0.8, pad: 0.65, arp: 0.8 },
    chords: ['i', 'i', 'VI', 'VI', 'iv', 'iv', 'V', 'V', 'i', 'i', 'VI', 'VI', 'iv', 'VII', 'V', 'i'] },
  topsy: { bpm: 118, key: 60, scale: 'major', mood: 'topsy', lead: 'triangle', bass: 'tuba', drums: 'light', arp: false, pad: false, swing: 0, tempoMul: 1.08, melodySeed: 2718, space: 0.15,
    chords: ['I', 'I', 'V', 'V', 'I', 'I', 'V', 'I', 'IV', 'IV', 'I', 'I', 'ii', 'V', 'I', 'I'] },
  // the Crash Site hub: a slow, cosy campfire lullaby (friends relax here between adventures)
  hub: { bpm: 118, key: 62, scale: 'major', mood: 'sunny', lead: 'pluck', bass: 'pluck', drums: 'none', arp: true, pad: true, swing: 0.1, tempoMul: 0.78, melodySeed: 4242, space: 0.4,
    chords: ['I', 'I', 'IV', 'IV', 'vi', 'vi', 'IV', 'V', 'I', 'I', 'iii', 'vi', 'IV', 'IV', 'V', 'I'] },
  mall: { bpm: 118, key: 63, scale: 'major', mood: 'mall', lead: 'bell', bass: 'pluck', drums: 'light', arp: false, pad: true, swing: 0.16, tempoMul: 1, melodySeed: 1977, space: 0.3, mix: { lead: 1.2 },
    chords: ['Imaj7', 'vi7', 'ii7', 'V7', 'Imaj7', 'vi7', 'ii7', 'V7', 'IVmaj7', 'iii7', 'vi7', 'ii7', 'ii7', 'V7', 'Imaj7', 'Imaj7'] },
  beanstalk: { bpm: 118, key: 67, scale: 'major', mood: 'beanstalk', lead: 'pluck', bass: 'pluck', drums: 'light', arp: false, pad: false, swing: 0.3, tempoMul: 1, melodySeed: 3141, space: 0.2, mix: { lead: 1.3, bass: 1.15 },
    chords: ['I', 'I', 'IV', 'I', 'V', 'V', 'I', 'I', 'I', 'I', 'IV', 'I', 'IV', 'V', 'I', 'I'] },
  wonder: { bpm: 118, key: 62, scale: 'major', mood: 'wonder', meter: 3, lead: 'bell', bass: 'pluck', drums: 'light', arp: true, arpRate: 2, pad: false, swing: 0, tempoMul: 1.05, melodySeed: 1618, space: 0.5, mix: { lead: 1.15 },
    chords: ['I', 'I', 'V', 'V', 'V', 'V', 'I', 'I', 'IV', 'IV', 'I', 'I', 'ii', 'V', 'I', 'I'] },
  victory: { bpm: 118, key: 60, scale: 'major', mood: 'title', lead: 'triangle', bass: 'pluck', drums: 'march', arp: true, arpRate: 2, pad: true, swing: 0, tempoMul: 1.12, melodySeed: 999, space: 0.3,
    chords: ['I', 'IV', 'V', 'I', 'I', 'IV', 'V', 'I', 'vi', 'IV', 'I', 'V', 'IV', 'V', 'I', 'I'] },
  boss: { bpm: 118, key: 55, scale: 'minor', mood: 'dragon', lead: 'square', bass: 'pluck', drums: 'electro', arp: true, arpRate: 1, arpWave: 'square', pad: false, swing: 0, tempoMul: 1.18, melodySeed: 1337, space: 0.15,
    chords: ['i', 'i', 'VI', 'VII', 'i', 'i', 'iv', 'V', 'i', 'i', 'VI', 'VII', 'VI', 'VII', 'V', 'i'] },
};

const AW_SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], pentatonic: [0, 2, 4, 7, 9],
};
const AW_DEGREE = { i: 0, ii: 1, iii: 2, iv: 3, v: 4, vi: 5, vii: 6 };
// lead rhythm templates on an 8th-note grid (1 = onset); E* end a phrase with a long note
const AW_RHYTHM4 = [[1, 0, 1, 0, 1, 0, 1, 0], [1, 0, 1, 1, 0, 1, 0, 0], [1, 1, 0, 1, 0, 0, 1, 0], [1, 0, 0, 1, 0, 1, 1, 0], [1, 0, 1, 0, 1, 1, 0, 1], [1, 0, 0, 0, 1, 0, 1, 0], [1, 1, 1, 0, 1, 0, 0, 0], [1, 0, 1, 0, 0, 1, 0, 1], [1, 0, 1, 1, 0, 1, 1, 0]];
const AW_RHYTHM3 = [[1, 0, 1, 0, 1, 0], [1, 0, 0, 1, 0, 1], [1, 1, 0, 1, 0, 0], [1, 0, 1, 1, 0, 1], [1, 0, 0, 0, 1, 0], [1, 1, 0, 1, 1, 0]];
const AW_END4 = [[1, 0, 1, 0, 0, 0, 0, 0], [1, 0, 0, 1, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0]];
const AW_END3 = [[1, 0, 0, 0, 0, 0], [1, 0, 1, 0, 0, 0], [1, 1, 0, 0, 0, 0]];

// Roman numeral (or scale degree number) → {root: semitones above the key, tones: chord intervals}
function awChord(sym, scaleName) {
  const scale = AW_SCALES[scaleName] || AW_SCALES.major;
  const dia = scale.length === 7 ? scale : AW_SCALES.major;
  let root = 0, tones = [0, 4, 7];
  if (typeof sym === 'number') {
    const d = M.clamp(Math.round(sym), 1, 7) - 1;
    root = dia[d];
    tones = [0, (dia[(d + 2) % 7] - root + 12) % 12, (dia[(d + 4) % 7] - root + 12) % 12];
  } else {
    const m = /^(b|#)?(vii|vi|iv|v|iii|ii|i)(.*)$/i.exec(String(sym).trim());
    if (m) {
      const num = m[2], suf = m[3].toLowerCase(), upper = num === num.toUpperCase();
      root = dia[AW_DEGREE[num.toLowerCase()]] + (m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0);
      if (/^(dim|°|o)/.test(suf)) tones = [0, 3, 6];
      else if (/^(\+|aug)/.test(suf)) tones = [0, 4, 8];
      else if (suf.includes('sus4')) tones = [0, 5, 7];
      else if (suf.includes('sus2')) tones = [0, 2, 7];
      else tones = upper ? [0, 4, 7] : [0, 3, 7];
      if (suf.includes('maj7')) tones = tones.concat(11);
      else if (suf.includes('7')) tones = tones.concat(10);
      else if (suf.includes('6')) tones = tones.concat(9);
    }
  }
  return { root: ((root % 12) + 12) % 12, tones, sym };
}

// ─── Music: deterministic 16-bar composer + lookahead scheduler ───────────
class Music {
  constructor(sound) {
    this.sound = sound;
    this.current = null;      // requested song id (also before unlock)
    this.pending = null;      // song to start once the context is running
    this.enabled = true;
    this.paused = false;
    this._song = null;        // live playback state
    this._timer = null;
    this._notes = 0;          // note events scheduled since play()
    this._patterns = {};      // id → composed pattern
    this._offline = false;    // scheduling driven externally (renderOffline)
    sound.music = this;
    sound.onUnlock.push(() => this._onUnlock());
  }

  // ── composer (pure, deterministic): returns {bars, spb, total, events, bySteps, ...} ──
  static compose(id) {
    const S = SONGS[id];
    if (!S) return null;
    const meter = S.meter === 3 ? 3 : 4, spb = meter * 4, bars = 16, total = bars * spb;
    const scale = AW_SCALES[S.scale] || AW_SCALES.major, key = S.key;
    const chords = [];
    for (let b = 0; b < bars; b++) chords.push(awChord(S.chords[b % S.chords.length], S.scale));
    const leadBase = key + 12 * Math.round((72 - key) / 12);   // melody lives around C5
    const bassBase = key + 12 * Math.round((40 - key) / 12);   // bass around E2
    const events = [];
    const add = (step, part, midi, dur, vel) => { events.push({ step, part, midi, dur, vel }); };
    const inScale = m => scale.includes((((m - key) % 12) + 12) % 12);
    const scaleStep = (m, dir) => { for (let i = 1; i <= 12; i++) if (inScale(m + dir * i)) return m + dir * i; return m + dir; };
    const chordTonesNear = (ch, centre, lo, hi) => {
      const out = [];
      for (const t of ch.tones) { const pc = (key + ch.root + t) % 12; for (let m = lo; m <= hi; m++) if (m % 12 === pc) out.push(m); }
      return out.sort((a, b) => Math.abs(a - centre) - Math.abs(b - centre));
    };

    // lead: four 4-bar phrases; the hook (phrase A) returns in bars 9-12 with the
    // same seed, so identical decisions re-fit themselves to the new chords
    const lo = leadBase - 5, hi = leadBase + 14;
    const phrase = (seed, bar0, final) => {
      const r = new RNG(((S.melodySeed | 0) >>> 0) ^ seed);
      const RR = meter === 3 ? AW_RHYTHM3 : AW_RHYTHM4, EE = meter === 3 ? AW_END3 : AW_END4;
      const ra = r.pick(RR);
      let rb = r.pick(RR);
      if (rb === ra) rb = RR[(RR.indexOf(ra) + 1) % RR.length];
      const rhythms = [ra, rb, ra, r.pick(EE)];
      let prev = leadBase + (r.chance(0.5) ? 0 : 4);
      for (let i = 0; i < 4; i++) {
        const bar = bar0 + i, ch = chords[bar], rh = rhythms[i], onsets = [];
        rh.forEach((on, p) => { if (on) onsets.push(p); });
        for (let k = 0; k < onsets.length; k++) {
          const p = onsets[k], nextP = k + 1 < onsets.length ? onsets[k + 1] : rh.length, strong = p % 2 === 0;
          const u = [r.next(), r.next(), r.next()];   // fixed draw count keeps phrases in step
          const lastOfFinal = final && i === 3 && k === onsets.length - 1;
          let midi;
          if (lastOfFinal) {
            const c = chordTonesNear({ root: 0, tones: [0] }, prev, lo, hi);
            midi = c.length ? c[0] : leadBase;
          } else if (strong || u[0] < 0.3) {
            const c = chordTonesNear(ch, prev, lo, hi);
            let idx = 0;
            if (u[1] < 0.22 && c.length > 1) idx = 1 + Math.floor(u[2] * Math.min(2, c.length - 1));
            else if (c[0] === prev && u[2] < 0.5 && c.length > 1) idx = 1;
            midi = c.length ? c[Math.min(idx, c.length - 1)] : prev;
          } else {
            if (u[1] < 0.12) continue;   // a rest
            let dir = u[2] < 0.5 ? 1 : -1;
            if (prev > leadBase + 9) dir = u[2] < 0.8 ? -1 : 1;
            else if (prev < leadBase - 2) dir = u[2] < 0.8 ? 1 : -1;
            midi = scaleStep(prev, dir);
          }
          midi = M.clamp(midi, lo, hi);
          prev = midi;
          const len8 = nextP - p;
          const dur = lastOfFinal ? spb - p * 2 : len8 >= 3 ? len8 * 2 - 1 : len8 * 2;
          add(bar * spb + p * 2, 'lead', midi, Math.max(1, dur), k === 0 && i === 0 ? 0.95 : strong ? 0.85 : 0.68);
        }
      }
    };
    phrase(0x11, 0, false); phrase(0x22, 4, false); phrase(0x11, 8, false); phrase(0x33, 12, true);

    // bass: root/fifth patterns per style
    const bLo = bassBase - 5, bHi = bassBase + 11;
    const bassNote = (ch, iv) => { let m = bassBase + ch.root + iv; while (m > bHi) m -= 12; while (m < bLo) m += 12; return m; };
    for (let b = 0; b < bars; b++) {
      const ch = chords[b], base = b * spb, odd = b % 2 === 1, fill = b % 4 === 3;
      const root = bassNote(ch, 0), fifth = bassNote(ch, 7), third = bassNote(ch, ch.tones[1] || 4);
      if (meter === 3) {
        if (S.bass === 'sub') add(base, 'bass', root, 10, 0.85);
        else { add(base, 'bass', root, 3, 0.9); add(base + 4, 'bass', fifth, 2, 0.6); add(base + 8, 'bass', fifth, 2, 0.6); }
      } else if (S.bass === 'tuba') {
        add(base, 'bass', root, 3, 0.9); add(base + 4, 'bass', fifth, 2, 0.65); add(base + 8, 'bass', odd ? third : root, 3, 0.85); add(base + 12, 'bass', fifth, 2, 0.65);
      } else if (S.bass === 'pluck') {
        add(base, 'bass', root, 3, 0.9); add(base + 3, 'bass', root, 1, 0.5); add(base + 6, 'bass', fifth, 2, 0.7);
        add(base + 8, 'bass', root, 3, 0.85); add(base + 12, 'bass', odd ? third : fifth, 2, 0.7);
        if (fill) add(base + 14, 'bass', root + 12 <= bHi ? root + 12 : fifth, 2, 0.6);
      } else {
        add(base, 'bass', root, 7, 0.9); add(base + 8, 'bass', odd ? fifth : root, 6, 0.75);
        if (fill) add(base + 14, 'bass', fifth, 2, 0.6);
      }
    }

    // drums: simple kick/snare/hat (or bongo/ride) patterns with a fill every 4 bars
    const D = S.drums || 'none';
    const dr = (b, s, part, vel) => add(b * spb + s, part, 0, 1, vel);
    for (let b = 0; b < bars && D !== 'none'; b++) {
      const fill = b % 4 === 3, big = b % 8 === 7;
      if (meter === 3) {
        dr(b, 0, 'kick', 0.9); dr(b, 4, D === 'march' ? 'snare' : 'rim', 0.5); dr(b, 8, D === 'march' ? 'snare' : 'rim', 0.5);
        for (let s = 0; s < 12; s += 2) dr(b, s, 'hat', s % 4 === 0 ? 0.45 : 0.25);
        continue;
      }
      switch (D) {
        case 'light':
          dr(b, 0, 'kick', 0.85); dr(b, 8, 'kick', 0.7); dr(b, 4, 'rim', 0.55); dr(b, 12, 'rim', 0.55);
          for (let s = 0; s < 16; s += 2) dr(b, s, 'hat', s % 4 === 0 ? 0.4 : 0.22);
          if (fill) { dr(b, 14, 'rim', 0.45); dr(b, 15, 'rim', 0.5); }
          if (big) dr(b, 10, 'kick', 0.6);
          break;
        case 'electro':
          for (const s of [0, 4, 8, 12]) dr(b, s, 'kick', 0.95);
          dr(b, 4, 'clap', 0.7); dr(b, 12, 'clap', 0.7);
          for (let s = 0; s < 16; s += 2) dr(b, s, 'hat', s % 4 === 2 ? 0.5 : 0.3);
          dr(b, 14, 'ohat', 0.45);
          if (fill) { dr(b, 13, 'hat', 0.5); dr(b, 15, 'hat', 0.5); }
          if (big) dr(b, 6, 'ohat', 0.4);
          break;
        case 'bongo':
          for (const s of [0, 3, 6, 10, 12, 15]) dr(b, s, 'bongoHi', s % 4 === 0 ? 0.8 : 0.55);
          for (const s of [4, 8, 11, 14]) dr(b, s, 'bongoLo', 0.7);
          for (let s = 0; s < 16; s += 2) dr(b, s, 'shaker', s % 4 === 0 ? 0.5 : 0.3);
          if (fill) { dr(b, 13, 'bongoHi', 0.6); dr(b, 14, 'bongoHi', 0.7); dr(b, 15, 'bongoLo', 0.8); }
          break;
        case 'march':
          dr(b, 0, 'kick', 0.9); dr(b, 8, 'kick', 0.8); dr(b, 4, 'snare', 0.8); dr(b, 12, 'snare', 0.8);
          dr(b, 2, 'snare', 0.3); dr(b, 10, 'snare', 0.3); dr(b, 11, 'snare', 0.35); dr(b, 14, 'snare', 0.3);
          if (fill) for (let s = 12; s < 16; s++) dr(b, s, 'snare', 0.4 + 0.12 * (s - 12));
          break;
        case 'swing':
          for (let s = 0; s < 16; s += 2) dr(b, s, 'ride', s % 4 === 0 ? 0.55 : 0.35);
          dr(b, 0, 'kick', 0.5); dr(b, 8, 'kick', 0.4); dr(b, 4, 'snare', 0.35); dr(b, 12, 'snare', 0.35); dr(b, 4, 'hat', 0.3); dr(b, 12, 'hat', 0.3);
          if (fill) { dr(b, 10, 'snare', 0.4); dr(b, 14, 'snare', 0.45); }
          break;
        default: break;
      }
    }

    // arpeggio: chord tones up and down, one octave under the lead
    if (S.arp) {
      const rate = M.clamp(S.arpRate || 2, 1, 8), arpBase = leadBase - 12;
      for (let b = 0; b < bars; b++) {
        const ch = chords[b], seq = ch.tones.map(t => arpBase + ch.root + t).concat(arpBase + ch.root + 12), n = seq.length;
        for (let s = 0, k = 0; s < spb; s += rate, k++) {
          const idx = k % (2 * n - 2);
          add(b * spb + s, 'arp', seq[idx < n ? idx : 2 * n - 2 - idx], Math.max(1, rate - 1), s % 4 === 0 ? 0.65 : 0.5);
        }
      }
    }

    // pad: sustained triad, held across bars that keep the same chord
    if (S.pad) {
      let last = null;
      for (let b = 0; b < bars; b++) {
        const ch = chords[b], sig = ch.root + ':' + ch.tones.join(',');
        if (last && last.sig === sig && last.bars < 2) { for (const e of last.evs) e.dur += spb; last.bars++; continue; }
        const evs = ch.tones.slice(0, 3).map(t => {
          let m = leadBase - 12 + ch.root + t;
          if (m > leadBase - 1) m -= 12;
          const e = { step: b * spb, part: 'pad', midi: m, dur: spb, vel: 0.5 };
          events.push(e);
          return e;
        });
        last = { sig, evs, bars: 1 };
      }
    }

    const bySteps = new Array(total);
    for (const e of events) { if (!bySteps[e.step]) bySteps[e.step] = []; bySteps[e.step].push(e); }
    return { id, S, meter, spb, bars, total, events, bySteps, chords, leadBase, bassBase };
  }
  _pattern(id) { return this._patterns[id] || (this._patterns[id] = Music.compose(id)); }

  // ── public controls ──
  play(id) {
    if (!SONGS[id]) return false;
    if (HEADLESS) { this.current = id; return true; }
    if (this.current === id && (this._song || this.pending)) { if (this.paused) this.resume(); return true; }
    this.current = id; this._notes = 0; this.paused = false;
    if (!this.sound.ready || !this.enabled) { this.pending = id; return true; }
    this.pending = null;
    this._start(id);
    return true;
  }
  stop() {
    this.current = null; this.pending = null; this.paused = false;
    if (HEADLESS) return;
    this._stopTimer();
    if (this._song) { this._fadeOut(this._song, 0.4); this._song = null; }
  }
  pause() {
    if (this.paused) return;
    this.paused = true;
    if (HEADLESS) return;
    this._stopTimer();
    if (this._song) this._setSongGain(this._song, 0.0001, 0.15);
  }
  resume() {
    if (!this.paused) return;
    this.paused = false;
    if (HEADLESS) return;
    if (this._song) {
      this._setSongGain(this._song, 1, 0.2);
      this._song.nextTime = this.sound.ctx.currentTime + 0.06;   // continue from where it stopped
      if (this.enabled) this._startTimer();
    } else if (this.current && this.enabled && this.sound.ready) { this.pending = null; this._start(this.current); }
  }
  setEnabled(on) { this.sound.setMusicEnabled(on); }
  _enabledChanged(on) {
    this.enabled = !!on;
    if (HEADLESS) return;
    if (!on) { this._stopTimer(); return; }
    if (this.paused) return;
    if (this._song) this._startTimer();
    else if (this.current && this.sound.ready) { this.pending = null; this._start(this.current); }
  }
  _onUnlock() {
    if (this.pending && this.enabled && !this.paused) { const id = this.pending; this.pending = null; this._start(id); }
  }
  debugNotes() { return this._notes; }
  debugPattern(id) {
    const p = Music.compose(id || this.current);
    if (!p) return null;
    const parts = {}, barsLead = new Set(), barsBass = new Set();
    for (const e of p.events) {
      parts[e.part] = (parts[e.part] || 0) + 1;
      if (e.part === 'lead') barsLead.add(Math.floor(e.step / p.spb));
      if (e.part === 'bass') barsBass.add(Math.floor(e.step / p.spb));
    }
    return { id: p.id, bars: p.bars, spb: p.spb, total: p.total, events: p.events.length, parts, barsWithLead: barsLead.size, barsWithBass: barsBass.size };
  }

  // ── playback ──
  _start(id) {
    const s = this.sound, ctx = s.ctx, now = ctx.currentTime;
    if (this._song) { this._fadeOut(this._song, 0.4); this._song = null; }
    const pat = this._pattern(id), S = pat.S;
    const bpm = (S.bpm || CONFIG.audio.bpm) * (S.tempoMul || 1), stepDur = 60 / bpm / 4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(1, now + 0.4);
    gain.connect(s.musicBus);
    const mix = S.mix || {}, base = { lead: 0.26, bass: 0.3, drums: 0.4, arp: 0.13, pad: 0.1 }, parts = {};
    for (const k in base) { const g = ctx.createGain(); g.gain.value = base[k] * (mix[k] == null ? 1 : mix[k]); g.connect(gain); parts[k] = g; }
    if (s.delay) {
      const sp = S.space == null ? 0.2 : S.space;
      if (sp > 0) { const send = ctx.createGain(); send.gain.value = sp; parts.lead.connect(send); parts.arp.connect(send); parts.pad.connect(send); send.connect(s.delay.in); }
      try { s.delay.node.delayTime.setTargetAtTime(M.clamp(stepDur * 6, 0.05, 1.4), now, 0.1); } catch (e) { /* ignore */ }  // dotted 8th
    }
    this._song = { id, S, pat, gain, parts, step: 0, nextTime: now + 0.06, stepDur, loops: 0 };
    this._startTimer();
  }
  _setSongGain(song, value, sec) {
    try {
      const gp = song.gain.gain, now = this.sound.ctx.currentTime;
      gp.cancelScheduledValues(now); gp.setValueAtTime(Math.max(gp.value, 0.0001), now); gp.exponentialRampToValueAtTime(Math.max(value, 0.0001), now + sec);
    } catch (e) { /* ignore */ }
  }
  _fadeOut(song, sec) {
    this._setSongGain(song, 0.0001, sec);
    setTimeout(() => { try { song.gain.disconnect(); } catch (e) { /* ignore */ } }, sec * 1000 + 300);
  }
  _startTimer() {
    if (this._timer || this._offline) return;
    this._timer = setInterval(() => this._tick(), AW_TICK_MS);
  }
  _stopTimer() { if (this._timer) { clearInterval(this._timer); this._timer = null; } }
  // "A Tale of Two Clocks": schedule every step that falls inside the lookahead window
  _tick() {
    const song = this._song, s = this.sound;
    if (!song || this.paused || !this.enabled || !s.ready) return;
    try {
      const now = s.ctx.currentTime;
      if (now - song.nextTime > 0.3) {   // timer was throttled: skip ahead instead of bunching notes
        const skip = Math.ceil((now - song.nextTime) / song.stepDur);
        song.step = (song.step + skip) % song.pat.total; song.nextTime += skip * song.stepDur;
      }
      for (let guard = 0; song.nextTime < now + AW_LOOKAHEAD && guard < 256; guard++) {
        this._scheduleStep(song, song.step, song.nextTime);
        song.step = (song.step + 1) % song.pat.total;
        song.nextTime += song.stepDur;
        if (song.step === 0) song.loops++;
      }
    } catch (e) { /* keep the timer alive */ }
  }
  _scheduleStep(song, step, time) {
    const list = song.pat.bySteps[step];
    if (!list) return;
    const q = step % 4, sw = song.S.swing ? song.S.swing * 2 * song.stepDur * (q === 2 ? 1 : q === 1 || q === 3 ? 0.5 : 0) : 0;
    for (const e of list) { this._playEvent(song, e, time + sw); this._notes++; }
  }
  _playEvent(song, e, t) {
    const S = song.S, parts = song.parts, dur = Math.max(0.03, e.dur * song.stepDur * 0.92);
    switch (e.part) {
      case 'lead': this._lead(S.lead, parts.lead, e.midi, t, dur, e.vel); break;
      case 'bass': this._bass(S.bass, parts.bass, e.midi, t, dur, e.vel); break;
      case 'arp': this._arp(S.arpWave || 'triangle', parts.arp, e.midi, t, dur, e.vel); break;
      case 'pad': this._pad(parts.pad, e.midi, t, e.dur * song.stepDur, e.vel); break;
      default: this._drum(e.part, parts.drums, t, e.vel);
    }
  }

  // ── cheap instruments ──
  _lead(kind, dest, midi, t, dur, vel) {
    const v = new AwVoice(this.sound, dest, t, 1), f = awMidiHz(midi), g = vel;
    switch (kind) {
      case 'square': v.tone('square', f, 0, dur, { g: g * 0.45, a: 0.004, r: Math.min(0.05, dur * 0.3), lp: 2600 }); break;
      case 'bell': {
        const d = Math.max(dur, 0.6);
        v.tone('sine', f, 0, d, { g: g * 0.8, a: 0.002, shape: 'perc' });
        v.tone('sine', f * 2.756, 0, d * 0.45, { g: g * 0.22, a: 0.002, shape: 'perc' });
        v.tone('sine', f * 4, 0, d * 0.25, { g: g * 0.08, shape: 'perc' });
        break;
      }
      case 'pluck': {
        const d = M.clamp(dur, 0.25, 0.6);
        v.tone('triangle', f, 0, d, { g, a: 0.002, shape: 'perc', lp: f * 6, lp1: f * 1.5, lpT: 0.18, q: 1 });
        v.tone('sine', f * 2.01, 0, d * 0.5, { g: g * 0.12, shape: 'perc' });
        break;
      }
      case 'flute': {
        const o = v.tone('sine', f, 0, dur, { g: g * 0.85, a: 0.045, r: Math.min(0.1, dur * 0.4) });
        v.tone('triangle', f, 0, dur, { g: g * 0.18, a: 0.06, r: Math.min(0.08, dur * 0.3) });
        if (dur > 0.25) v.lfo(o.frequency, 5.2, f * 0.012, 0.15, dur - 0.15);
        v.noise(0, Math.min(0.12, dur), { f: f * 2, q: 3, g: g * 0.12, a: 0.01, shape: 'perc' });
        break;
      }
      case 'triangle': v.tone('triangle', f, 0, dur, { g, a: 0.008, r: Math.min(0.08, dur * 0.4) }); break;
      default:  // 'sine'
        v.tone('sine', f, 0, dur, { g: g * 0.9, a: 0.012, r: Math.min(0.12, dur * 0.4) });
        v.tone('sine', f * 2, 0, dur * 0.6, { g: g * 0.12, a: 0.012, r: 0.05 });
    }
  }
  _bass(kind, dest, midi, t, dur, vel) {
    const v = new AwVoice(this.sound, dest, t, 1), f = awMidiHz(midi);
    if (kind === 'tuba') {
      const d = Math.min(dur, 0.35);
      v.tone('sawtooth', f, 0, d, { g: vel * 0.55, a: 0.025, r: 0.07, lp: 520, q: 1 });
      v.tone('sine', f, 0, d, { g: vel * 0.5, a: 0.02, r: 0.07 });
    } else if (kind === 'pluck') {
      const d = Math.min(dur, 0.45);
      v.tone('triangle', f, 0, d, { g: vel, a: 0.003, shape: 'perc', lp: f * 8, lp1: f * 2, lpT: 0.15 });
      v.tone('sine', f, 0, d, { g: vel * 0.5, a: 0.003, shape: 'perc' });
    } else {  // 'sub'
      v.tone('sine', f, 0, dur, { g: vel * 0.9, a: 0.012, r: Math.min(0.12, dur * 0.4) });
      v.tone('triangle', f * 2, 0, dur, { g: vel * 0.12, a: 0.012, r: 0.08, lp: 700 });
    }
  }
  _arp(wave, dest, midi, t, dur, vel) {
    const v = new AwVoice(this.sound, dest, t, 1), f = awMidiHz(midi), d = Math.min(Math.max(dur, 0.12), 0.3);
    v.tone(wave, f, 0, d, { g: vel * (wave === 'square' ? 0.5 : 0.9), a: 0.002, shape: 'perc', lp: f * 5, lp1: f * 1.5, lpT: 0.12 });
  }
  _pad(dest, midi, t, dur, vel) {
    const v = new AwVoice(this.sound, dest, t, 1), f = awMidiHz(midi);
    v.tone('triangle', f, 0, dur, { g: vel, a: 0.25, r: 0.3, lp: 900, detune: midi % 2 ? 5 : -5 });
  }
  _drum(kind, dest, t, vel) {
    const v = new AwVoice(this.sound, dest, t, 1);
    switch (kind) {
      case 'kick':
        v.tone('sine', 165, 0, 0.26, { f1: 44, slide: 0.1, g: vel, a: 0.002, shape: 'perc' });
        v.noise(0, 0.012, { type: 'lowpass', f: 1800, g: vel * 0.25, a: 0.001, shape: 'perc' });
        break;
      case 'snare':
        v.noise(0, 0.16, { f: 1900, q: 0.7, g: vel * 0.55, a: 0.001, shape: 'perc' });
        v.tone('sine', 200, 0, 0.09, { f1: 130, g: vel * 0.5, a: 0.001, shape: 'perc' });
        break;
      case 'clap':
        v.noise(0, 0.03, { f: 1300, q: 1.2, g: vel * 0.5, a: 0.001, shape: 'perc' });
        v.noise(0.018, 0.14, { f: 1500, q: 1, g: vel * 0.45, a: 0.001, shape: 'perc' });
        break;
      case 'hat': v.noise(0, 0.045, { type: 'highpass', f: 7500, g: vel * 0.35, a: 0.001, shape: 'perc' }); break;
      case 'ohat': v.noise(0, 0.24, { type: 'highpass', f: 6500, g: vel * 0.3, a: 0.001, shape: 'perc' }); break;
      case 'rim':
        v.noise(0, 0.03, { f: 3200, q: 3, g: vel * 0.35, a: 0.001, shape: 'perc' });
        v.tone('sine', 820, 0, 0.025, { g: vel * 0.3, a: 0.001, shape: 'perc' });
        break;
      case 'bongoHi':
        v.tone('sine', 430, 0, 0.11, { f1: 380, g: vel * 0.65, a: 0.001, shape: 'perc' });
        v.noise(0, 0.01, { f: 2500, g: vel * 0.2, a: 0.001, shape: 'perc' });
        break;
      case 'bongoLo': v.tone('sine', 245, 0, 0.15, { f1: 205, g: vel * 0.7, a: 0.001, shape: 'perc' }); break;
      case 'ride':
        v.noise(0, 0.32, { f: 5200, q: 1.6, g: vel * 0.22, a: 0.001, shape: 'perc' });
        v.tone('sine', 3150, 0, 0.2, { g: vel * 0.05, shape: 'perc' });
        break;
      case 'shaker': v.noise(0, 0.07, { type: 'highpass', f: 5000, g: vel * 0.22, a: 0.02, shape: 'perc' }); break;
      default: break;
    }
  }

  // Render `bars` bars of a song into an AudioBuffer (tests / listening checks). Resolves null when unavailable.
  static renderOffline(id, bars = 2, sampleRate = 22050) {
    if (HEADLESS || !SONGS[id]) return Promise.resolve(null);
    try {
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Off) return Promise.resolve(null);
      const S = SONGS[id], stepDur = 60 / ((S.bpm || CONFIG.audio.bpm) * (S.tempoMul || 1)) / 4, spb = (S.meter === 3 ? 3 : 4) * 4;
      const total = Math.max(1, Math.round(bars * spb)), seconds = total * stepDur + 0.5;
      const ctx = new Off(2, Math.ceil(seconds * sampleRate), sampleRate);
      const snd = new Sound();
      if (!snd.unlock({ ctx })) return Promise.resolve(null);
      const mus = new Music(snd);
      mus._offline = true;
      mus.play(id);
      const song = mus._song;
      song.gain.gain.cancelScheduledValues(0); song.gain.gain.setValueAtTime(1, 0);
      for (let i = 0; i < total; i++) mus._scheduleStep(song, i % song.pat.total, 0.05 + i * stepDur);
      return ctx.startRendering();
    } catch (e) { return Promise.resolve(null); }
  }
}

// the shared instances (cheap: no AudioContext until sound.unlock())
const sound = new Sound();
const music = new Music(sound);
