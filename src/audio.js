// Sound for North Pole Lane, all synthesized with the Web Audio API (no audio files).
// Off until the visitor turns it on. Works on a live AudioContext or an OfflineAudioContext
// (the offline path is how the mix is checked: rendered to a WAV and measured, never played).
//
// Music: "Lantern Waltz", an original 16-bar waltz in D major (3/4, 84 bpm): celesta-like
// music box melody, warm pad chords, soft bass, harp arpeggios on the repeat, light sleigh bells.

import { CAROL, CAROL_BEAT } from './carol.js';

const MIDI = (n) => 440 * Math.pow(2, (n - 69) / 12);

// melody: [midi, beats] per bar; chords: [root midi, intervals]
const MEL = [
  [[69, 2], [66, 1]], [[74, 1.5], [73, 0.5], [71, 1]], [[71, 2], [67, 1]], [[69, 1], [71, 1], [73, 1]],
  [[74, 2], [69, 1]], [[73, 1.5], [71, 0.5], [69, 1]], [[71, 1], [74, 1], [79, 1]], [[78, 2], [76, 1]],
  [[74, 2], [71, 1]], [[69, 1], [66, 1], [69, 1]], [[67, 1.5], [71, 0.5], [76, 1]], [[73, 3]],
  [[74, 1], [76, 1], [78, 1]], [[78, 1.5], [76, 0.5], [74, 1]], [[76, 1], [74, 1], [73, 1]], [[74, 3]],
];
const MAJ = [0, 4, 7], MIN = [0, 3, 7], DOM7 = [0, 4, 7, 10], MIN7 = [0, 3, 7, 10];
const CH = [[50, MAJ], [47, MIN], [43, MAJ], [45, MAJ], [50, MAJ], [42, MIN], [43, MAJ], [45, DOM7],
  [43, MAJ], [42, [0, 3, 8]], [40, MIN], [45, MAJ], [50, MAJ], [47, MIN], [40, MIN7], [50, MAJ]];
const BPM = 84, BEAT = 60 / BPM, BAR = BEAT * 3, LOOP = BAR * 16;

export class Sound {
  constructor(ctx) {
    this.ctx = ctx;
    const c = ctx;
    this.master = c.createGain(); this.master.gain.value = 0.0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = 0.6;
    this.master.connect(hp); hp.connect(comp); comp.connect(c.destination);
    this.reverb = c.createConvolver(); this.reverb.buffer = this.impulse(3.2, 2.6);
    const rv = c.createGain(); rv.gain.value = 0.32; this.reverb.connect(rv); rv.connect(this.master);
    this.bus = (dry, wet) => { const g = c.createGain(); g.gain.value = dry; g.connect(this.master); const s = c.createGain(); s.gain.value = wet; g.connect(s); s.connect(this.reverb); return g; };
    this.music = this.bus(0.55, 0.5); this.sfx = this.bus(0.7, 0.35); this.amb = this.bus(0.6, 0.15);
    this.noiseBuf = this.makeNoise(4);
    this.musicNext = 0; this.musicStart = null; this.ambient = null;
  }
  // ---------------------------------------------------------------- utilities
  impulse(sec, decay) {
    const c = this.ctx, n = Math.round(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) { const t = i / n; d[i] = rnd() * Math.pow(1 - t, decay) * (i < 200 ? i / 200 : 1); } }
    return b;
  }
  makeNoise(sec) {
    const c = this.ctx, n = Math.round(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let seed = 99; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
    return b;
  }
  env(g, at, a, peak, dec, sustain = 0, rel = 0.05, hold = 0) {
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + a);
    if (sustain > 0) { g.gain.setTargetAtTime(sustain * peak, at + a, dec / 3); g.gain.setTargetAtTime(0, at + a + hold, rel / 3); }
    else g.gain.setTargetAtTime(0, at + a, dec / 4);
  }
  noise(at, dur, { type = 'bandpass', f = 2000, q = 1, gain = 0.3, a = 0.005, f2 = null, out = this.sfx, pan = 0 } = {}) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 1;
    const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(f, at); flt.Q.value = q;
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, at + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + a); g.gain.setTargetAtTime(0, at + Math.max(a, dur * 0.4), dur / 3);
    const p = c.createStereoPanner(); p.pan.value = pan;
    s.connect(flt); flt.connect(g); g.connect(p); p.connect(out);
    s.start(at, Math.random() * 3); s.stop(at + dur + 0.5);
  }
  // ---------------------------------------------------------------- instruments
  celesta(at, midi, vel = 0.5, out = this.music, dec = 1.6, pan = 0) {
    const c = this.ctx, f = MIDI(midi);
    const g = c.createGain(); const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out);
    const parts = [[1, 1, dec], [2, 0.32, dec * 0.55], [3.0, 0.12, dec * 0.35], [4.16, 0.08, dec * 0.22], [7.1, 0.03, dec * 0.1]];
    for (const [r, amp, d] of parts) {
      if (f * r > 16000) continue;
      const o = c.createOscillator(); o.frequency.value = f * r; o.type = 'sine';
      const og = c.createGain(); this.env(og, at, 0.004, amp * vel, d);
      o.connect(og); og.connect(g); o.start(at); o.stop(at + d * 1.6 + 0.1);
    }
    g.gain.value = 0.35;
  }
  bell(at, f = 2600, vel = 0.25, out = this.sfx, dec = 0.35, pan = 0) {
    const c = this.ctx; const g = c.createGain(); g.gain.value = vel; const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out);
    for (const [r, amp] of [[1, 1], [2.76, 0.5], [5.4, 0.3], [8.93, 0.15]]) {
      if (f * r > 18000) continue;
      const o = c.createOscillator(); o.frequency.value = f * r; const og = c.createGain(); this.env(og, at, 0.002, amp, dec / r ** 0.3);
      o.connect(og); og.connect(g); o.start(at); o.stop(at + dec * 1.6 + 0.05);
    }
  }
  jingle(at, n = 6, vel = 0.18, out = this.sfx, pan = 0) {
    // a shake of sleigh bells: several slightly detuned small bells plus a metallic hiss
    for (let i = 0; i < n; i++) this.bell(at + i * 0.018 + Math.random() * 0.02, 3000 + Math.random() * 1600, vel * (0.6 + Math.random() * 0.4), out, 0.22, pan + (Math.random() - 0.5) * 0.4);
    this.noise(at, 0.12, { type: 'highpass', f: 7000, gain: vel * 0.35, out, pan });
  }
  pad(at, dur, midis, vel = 0.12, out = this.music) {
    const c = this.ctx; const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1100; flt.Q.value = 0.4;
    const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel, at + 0.6); g.gain.setValueAtTime(vel, at + dur - 0.2); g.gain.linearRampToValueAtTime(0, at + dur + 0.6);
    flt.connect(g); g.connect(out);
    for (const m of midis) for (const det of [-6, 5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = MIDI(m); o.detune.value = det; const og = c.createGain(); og.gain.value = 0.18 / midis.length; o.connect(og); og.connect(flt); o.start(at); o.stop(at + dur + 0.8); }
  }
  bass(at, midi, vel = 0.3, dur = 0.8, out = this.music) {
    const c = this.ctx; const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = MIDI(midi);
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = MIDI(midi) * 2;
    const g = c.createGain(); this.env(g, at, 0.01, vel, dur); const g2 = c.createGain(); g2.gain.value = 0.15;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out); o.start(at); o2.start(at); o.stop(at + dur * 2); o2.stop(at + dur * 2);
  }
  harp(at, midi, vel = 0.25, out = this.music, pan = 0) {
    // plucked string: a short burst of filtered noise exciting a sine pair (simple and soft)
    const c = this.ctx, f = MIDI(midi); const p = c.createStereoPanner(); p.pan.value = pan; p.connect(out);
    for (const [r, amp, d] of [[1, 1, 1.2], [2, 0.35, 0.7], [3, 0.12, 0.4]]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f * r; const og = c.createGain(); this.env(og, at, 0.003, amp * vel, d); o.connect(og); og.connect(p); o.start(at); o.stop(at + d * 2); }
  }
  // ---------------------------------------------------------------- music
  scheduleBar(i, at, pass) {
    const bar = i % 16;
    const [root, iv] = CH[bar];
    this.pad(at, BAR, iv.map((x) => root + 12 + x), 0.09);
    this.bass(at, root, 0.13, BEAT * 1.0);
    this.bass(at + BEAT, root + 7, 0.05, BEAT * 0.5); this.bass(at + 2 * BEAT, root + 12, 0.05, BEAT * 0.5);
    let b = 0;
    for (const [m, beats] of MEL[bar]) { this.celesta(at + b * BEAT, m, 0.5 + (b === 0 ? 0.1 : 0), this.music, 1.8, 0.1); b += beats; }
    if (pass % 2 === 1) for (let k = 0; k < 6; k++) this.harp(at + k * BEAT * 0.5, root + 24 + iv[k % iv.length] + (k > 2 ? 12 : 0), 0.12, this.music, -0.3 + k * 0.1);
    // sleigh bells: soft shimmer on beats 2 and 3
    this.jingle(at + BEAT, 3, 0.035, this.music, 0.3); this.jingle(at + 2 * BEAT, 3, 0.03, this.music, 0.3);
  }
  scheduleMusic(from, to) {
    // bars that start in [from, to)
    if (this.musicStart === null) this.musicStart = from;
    while (this.musicNext * BAR + this.musicStart < to) {
      const at = this.musicNext * BAR + this.musicStart;
      if (at >= from - 0.01) this.scheduleBar(this.musicNext, at, Math.floor(this.musicNext / 16));
      this.musicNext++;
    }
  }
  // ---------------------------------------------------------------- ambience
  startAmbient(at = this.ctx.currentTime) {
    const c = this.ctx;
    const mk = (f, q, type = 'bandpass') => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(flt); flt.connect(g); g.connect(this.amb); s.start(at); return { s, flt, g }; };
    const wind = mk(420, 0.6), gust = mk(1200, 1.2), room = mk(180, 0.4, 'lowpass');
    // slow wind modulation
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 160; lfo.connect(lg); lg.connect(wind.flt.frequency); lfo.start(at);
    const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.13; const lg2 = c.createGain(); lg2.gain.value = 0.03; lfo2.connect(lg2); lg2.connect(gust.g.gain); lfo2.start(at);
    this.ambient = { wind, gust, room };
  }
  setPlace(inside, at = this.ctx.currentTime) {
    if (!this.ambient) return;
    const { wind, gust, room } = this.ambient;
    wind.g.gain.setTargetAtTime(0.22 * (1 - inside) + 0.015, at, 0.4);
    gust.g.gain.setTargetAtTime(0.04 * (1 - inside), at, 0.4);
    room.g.gain.setTargetAtTime(0.05 * inside, at, 0.4);
  }
  crackle(at, amount = 1) {
    // fire: a few sharp pops and a soft hiss
    const n = 1 + Math.floor(Math.random() * 3 * amount);
    for (let i = 0; i < n; i++) this.noise(at + Math.random() * 0.25, 0.02 + Math.random() * 0.03, { type: 'highpass', f: 1800 + Math.random() * 3000, gain: 0.08 * amount * Math.random(), a: 0.001, out: this.amb, pan: (Math.random() - 0.5) * 0.6 });
    this.noise(at, 0.3, { type: 'lowpass', f: 400, gain: 0.03 * amount, out: this.amb });
  }
  step(at, surface = 'snow', vel = 1) {
    const pan = (Math.random() - 0.5) * 0.3;
    if (surface === 'snow') { for (let i = 0; i < 6; i++) this.noise(at + i * 0.012 + Math.random() * 0.01, 0.03, { type: 'bandpass', f: 1600 + Math.random() * 2200, q: 1.4, gain: 0.09 * vel, a: 0.002, out: this.amb, pan }); this.noise(at, 0.07, { type: 'bandpass', f: 380, q: 0.9, gain: 0.05 * vel, out: this.amb, pan }); }
    else { // wood: a low knock and a short click
      const c = this.ctx, o = c.createOscillator(); o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(70, at + 0.08); const g = c.createGain(); this.env(g, at, 0.002, 0.22 * vel, 0.12); o.connect(g); g.connect(this.amb); o.start(at); o.stop(at + 0.3);
      this.noise(at, 0.03, { type: 'bandpass', f: 2500, gain: 0.06 * vel, out: this.amb, pan });
    }
  }
  // ---------------------------------------------------------------- effects
  shimmer(at, base = 79, n = 10, vel = 0.22, spread = 0.07) {
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    for (let i = 0; i < n; i++) this.celesta(at + i * spread, base + scale[i % scale.length], vel * 1.2 * (1 - i / n * 0.4), this.sfx, 1.4, -0.5 + i / n);
    this.noise(at, n * spread + 0.4, { type: 'bandpass', f: 1500, f2: 9000, q: 2, gain: 0.05, a: 0.1 });
  }
  whoosh(at, dur = 1.2, up = true, vel = 0.12) { this.noise(at, dur, { type: 'bandpass', f: up ? 300 : 3000, f2: up ? 3500 : 250, q: 1.5, gain: vel, a: dur * 0.4 }); }
  pop(at, vel = 0.3) { this.noise(at, 0.08, { type: 'lowpass', f: 900, gain: vel, a: 0.001 }); this.noise(at, 0.05, { type: 'highpass', f: 2500, gain: vel * 0.4, a: 0.001 }); }
  firework(at, vel = 0.25) {
    this.whoosh(at - 0.5, 0.5, true, 0.05);
    this.noise(at, 0.5, { type: 'lowpass', f: 300, gain: vel, a: 0.002 });
    for (let i = 0; i < 18; i++) this.noise(at + 0.15 + Math.random() * 1.0, 0.015, { type: 'highpass', f: 4000 + Math.random() * 4000, gain: 0.05 + Math.random() * 0.06, a: 0.001, pan: (Math.random() - 0.5) * 0.8 });
  }
  drumroll(at, dur = 1.2, vel = 0.12) { for (let t = 0; t < dur; t += 0.045) this.noise(at + t, 0.05, { type: 'bandpass', f: 1800, q: 0.8, gain: vel * (0.6 + 0.4 * t / dur), a: 0.001 }); this.noise(at + dur, 0.2, { type: 'bandpass', f: 1500, q: 0.6, gain: vel * 1.8, a: 0.001 }); }
  chord(at, midis, vel = 0.2, dec = 2.5) { midis.forEach((m, i) => this.celesta(at + i * 0.04, m, vel, this.sfx, dec, -0.3 + i * 0.2)); }
  rustle(at, dur = 0.8, vel = 0.1) { for (let t = 0; t < dur; t += 0.03 + Math.random() * 0.04) this.noise(at + t, 0.04, { type: 'bandpass', f: 3000 + Math.random() * 3000, q: 1, gain: vel * Math.random(), a: 0.002 }); }
  show(name, at = this.ctx.currentTime) {
    switch (name) {
      case 'gate': this.whoosh(at, 1.5); this.shimmer(at + 0.1, 74, 12, 0.2, 0.11); this.chord(at + 1.5, [74, 78, 81, 86], 0.25); this.jingle(at + 1.5, 6, 0.12); break;
      case 'lights': for (let i = 0; i < 16; i++) this.bell(at + i * 0.09, 2200 + (i % 5) * 400, 0.07, this.sfx, 0.4, -0.6 + i / 13); break;
      case 'snowman': this.whoosh(at, 2.4, true, 0.16); this.shimmer(at + 0.3, 86, 14, 0.14, 0.12); this.pop(at + 1.6, 0.15); this.chord(at + 2.2, [79, 83, 86], 0.2); break;
      case 'reindeer': for (let t = 0; t < 5.5; t += 0.22) this.jingle(at + 0.3 + t, 4, 0.1 + 0.05 * Math.sin(t)); this.whoosh(at + 0.3, 2.4, true, 0.1); this.whoosh(at + 2.8, 2.6, false, 0.1); this.chord(at + 5.4, [74, 78, 81], 0.22); break;
      case 'bridge': this.shimmer(at, 81, 16, 0.12, 0.18); this.whoosh(at, 4, true, 0.06); break;
      case 'lamps': for (let i = 0; i < 12; i++) this.celesta(at + i * 0.32 + Math.random() * 0.1, 88 + [0, 4, 7, 12][i % 4], 0.1, this.sfx, 1.2, (Math.random() - 0.5)); break;
      case 'mail': this.rustle(at, 1.0, 0.08); for (let i = 0; i < 4; i++) this.whoosh(at + 0.4 + i * 0.5, 1.6, true, 0.06); this.shimmer(at + 0.6, 79, 14, 0.14, 0.25); this.chord(at + 4.8, [74, 78, 81, 86], 0.2); break;
      case 'nut': this.drumroll(at, 0.9); for (const d of [1.1, 1.45, 1.8, 2.15, 2.5, 2.85]) this.firework(at + d, 0.18); this.chord(at + 1.1, [62, 66, 69, 74], 0.18); break;
      case 'gifts': for (let i = 0; i < 5; i++) { this.pop(at + i * 0.35, 0.16); this.shimmer(at + i * 0.35, 79 + i * 2, 5, 0.1, 0.05); } break;
      case 'sleigh': for (let t = 0; t < 5.6; t += 0.25) this.jingle(at + t, 5, 0.12); this.whoosh(at, 1.5, true, 0.1); this.chord(at + 5.6, [74, 78, 81], 0.2); break;
      case 'pole': this.whoosh(at, 1.4, true, 0.12); this.shimmer(at, 74, 12, 0.16, 0.11); this.chord(at + 1.4, [74, 78, 81, 86, 90], 0.25, 3); break;
      case 'tree': { // the finale: a hush, a rising run as the lights climb, the star's chord, fireworks, a last swell
        this.duck(at, at + 12.5, 0.18, 0.25);
        this.whoosh(at, 0.9, false, 0.05);
        const run = [62, 66, 69, 74, 78, 81, 86, 90, 93, 98];
        for (let i = 0; i < 20; i++) this.celesta(at + 0.8 + i * 0.18, run[i % 10] + (i >= 10 ? 0 : -12), 0.12 + i * 0.006, this.sfx, 1.2, -0.6 + (i % 10) * 0.13);
        this.whoosh(at + 0.8, 3.6, true, 0.08); this.pad(at + 0.8, 3.8, [62, 69, 74, 78], 0.06, this.sfx);
        this.chord(at + 4.4, [50, 62, 69, 74, 78, 81, 86], 0.3, 4); this.jingle(at + 4.4, 10, 0.14); this.bell(at + 4.4, 1175, 0.2, this.sfx, 2.2); this.bell(at + 4.45, 1760, 0.14, this.sfx, 2.2, 0.3);
        for (const d of [5.6, 6.6, 7.5, 8.6, 9.8]) this.firework(at + d, 0.16);
        this.pad(at + 4.6, 7, [62, 66, 69, 74, 78], 0.07, this.sfx);
        this.shimmer(at + 11.2, 86, 16, 0.12, 0.12); this.chord(at + 12, [62, 74, 78, 81, 86, 90], 0.24, 4.5); break; }
      case 'ginger': this.pop(at, 0.12); this.shimmer(at, 84, 16, 0.14, 0.06); this.jingle(at + 0.4, 6, 0.1); this.chord(at + 1.8, [76, 79, 84], 0.2); break;
      case 'cocoa': for (let i = 0; i < 10; i++) this.pop(at + i * 0.12 + Math.random() * 0.05, 0.05); this.whoosh(at + 0.2, 2.4, true, 0.14); this.shimmer(at + 0.4, 72, 18, 0.13, 0.12); this.chord(at + 2.3, [60, 64, 67, 72], 0.22); break;
      case 'queen': { // high glassy bells and an airy choir-like pad as she sweeps over
        const c = this.ctx; for (let i = 0; i < 40; i++) this.bell(at + i * 0.25 + Math.random() * 0.1, 3500 + Math.random() * 2500, 0.05, this.sfx, 0.5, -0.8 + i / 25);
        this.pad(at, 9, [74, 78, 81, 86], 0.06, this.sfx); this.whoosh(at, 6, true, 0.06); this.whoosh(at + 6, 6, false, 0.06); break; }
      case 'train': // the express hurrying round to the station: a far whistle and quickening chuffs
        this.whistle(at + 0.1, 0.9, 0.035); for (let i = 0, tt = 0.3; i < 14; i++) { tt += 0.3; this.noise(at + tt, 0.1, { type: 'bandpass', f: 600, q: 0.8, gain: 0.05 }); } break;
      case 'trainStop': // brakes, a long hiss of steam, the bell rung by hand
        this.noise(at, 0.6, { type: 'bandpass', f: 3200, f2: 1800, q: 4, gain: 0.04 }); this.noise(at + 0.2, 2.6, { type: 'highpass', f: 2500, gain: 0.06, a: 0.15 });
        for (let i = 0; i < 6; i++) this.bell(at + 0.6 + i * 0.42, 1320, 0.16, this.sfx, 1.4, 0.1); break;
      case 'trainDepart': // the whistle, chuffs gathering speed, a sprinkle of sleigh bells
        this.whistle(at, 1.2, 0.06);
        for (let i = 0, tt = 0.6; i < 22; i++) { tt += 0.5 - Math.min(0.36, i * 0.02); this.noise(at + tt, 0.12, { type: 'bandpass', f: 600, q: 0.8, gain: 0.07 }); }
        this.jingle(at + 1.5, 8, 0.09); this.chord(at + 1.8, [74, 78, 81, 86], 0.18); break;
      case 'machine': { // ratchets and clanks building up, a hiss of steam, pops as the presents come out, a bright ding
        for (let i = 0; i < 30; i++) this.noise(at + i * 0.12 + Math.random() * 0.03, 0.04, { type: 'bandpass', f: 1400 + (i % 3) * 600, q: 3, gain: 0.05 + 0.03 * (i % 4 === 0) });
        this.whoosh(at + 0.3, 2.5, true, 0.08); this.noise(at + 0.5, 1.6, { type: 'highpass', f: 3000, gain: 0.04 });
        for (let i = 0; i < 12; i++) this.pop(at + 0.8 + i * 0.36, 0.1);
        this.bell(at + 5.2, 1760, 0.18, this.sfx, 1.2); this.chord(at + 5.3, [76, 79, 84, 88], 0.2); break; }
      case 'choir': this.carol(at + 1.2); break;
      case 'globeDive': // drawn into the glass: a long rising shimmer, bells, a soft rush as you pass through, the gate's chord
        this.pad(at, 9, [62, 69, 74, 78], 0.05, this.sfx); this.whoosh(at + 3.2, 3.4, true, 0.07);
        for (let i = 0; i < 26; i++) this.celesta(at + 0.4 + i * 0.22, 74 + [0, 4, 7, 12, 16, 19, 24][i % 7] + (i > 13 ? 12 : 0), 0.06 + i * 0.002, this.sfx, 1.3, -0.6 + (i % 7) * 0.2);
        this.jingle(at + 5.9, 10, 0.1); this.whoosh(at + 6.0, 3.0, false, 0.06); this.chord(at + 10.4, [62, 74, 78, 81, 86], 0.18, 3.5); break;
      case 'flyover': // the sleigh rushing overhead: air building and falling away, a burst of bells, a deep swish
        this.whoosh(at - 0.9, 1.3, true, 0.1); this.whoosh(at + 0.35, 1.8, false, 0.1);
        this.noise(at - 0.4, 1.4, { type: 'lowpass', f: 260, gain: 0.09, a: 0.4 });
        this.jingle(at - 0.1, 14, 0.18); this.jingle(at + 0.25, 10, 0.12); this.jingle(at + 0.6, 6, 0.07);
        this.celesta(at + 0.3, 86, 0.1); this.celesta(at + 0.42, 90, 0.1); this.celesta(at + 0.54, 93, 0.09); break;
      case 'gingerland': // windows bloom (a warm swell), gumdrops wake (rising plinks), a jig of bells, snow (a hush), the bow
        this.whoosh(at, 1.4, true, 0.07); for (let i = 0; i < 6; i++) this.celesta(at + 0.4 + i * 0.16, 79 + [0, 2, 4, 7, 9, 12][i], 0.14, this.sfx, 0.9, -0.5 + i * 0.2);
        for (let b = 0; b < 16; b++) { const tt = at + 1.6 + b * 0.32; this.jingle(tt, b % 2 ? 2 : 3, 0.05); if (b % 2 === 0) this.pop(tt, 0.05); this.celesta(tt, [74, 78, 81, 78, 76, 79, 83, 79][b % 8] + 12, 0.08, this.sfx, 0.6, b % 2 ? 0.3 : -0.3); }
        this.shimmer(at + 5.4, 86, 14, 0.1, 0.16); this.chord(at + 7.2, [74, 78, 81, 86], 0.18, 3); break;
      case 'rink': // gliding swishes, a spinning glassy shimmer that rises, a bright ring at the end
        for (let i = 0; i < 4; i++) this.noise(at + i * 0.4, 0.5, { type: 'bandpass', f: 5200, f2: 2600, q: 3, gain: 0.03, a: 0.15, pan: -0.4 + i * 0.25 });
        for (let i = 0; i < 28; i++) this.celesta(at + 1.6 + i * 0.16, 81 + [0, 4, 7, 11, 12, 16, 19][i % 7], 0.07 + i * 0.002, this.sfx, 0.8, Math.sin(i * 0.9) * 0.6);
        this.whoosh(at + 1.6, 4.4, true, 0.05); this.chord(at + 6.1, [81, 85, 88, 93], 0.2, 3); this.jingle(at + 6.1, 6, 0.08); break;
      case 'wish': // paper rustle, then each card lifts with a rising chime, a soft swell carries them up
        this.rustle(at, 1.2, 0.06);
        for (let i = 0; i < 12; i++) { const tt = at + 1.0 + i * 0.45; this.celesta(tt, 74 + [0, 4, 7, 12, 16, 19][i % 6] + (i > 5 ? 12 : 0), 0.1, this.sfx, 1.4, -0.6 + (i % 6) * 0.24); this.whoosh(tt, 1.2, true, 0.025); }
        this.pad(at + 1, 6, [62, 66, 69, 74], 0.05, this.sfx); this.chord(at + 7.4, [74, 78, 81, 86, 90], 0.2, 3.5); break;
      case 'elf': for (let i = 0; i < 18; i++) this.jingle(at + i * 0.27, 2, 0.05, this.sfx, 0.2); this.celesta(at + 0.2, 88, 0.12); this.celesta(at + 0.35, 91, 0.12); break;
      default: this.shimmer(at, 79, 8, 0.15);
    }
  }
  // the elf choir sings "Deck the Halls" (carol.js): four formant-filtered voices with a little
  // vibrato and breath, a celesta doubling the tune, bells at the phrase ends. The waltz steps
  // back while they sing.
  carol(at) {
    const B = CAROL_BEAT, len = CAROL.seconds;
    this.duck(at - 0.6, at + len + 0.5, 0.12, 0.5);
    const parts = this.choirBus || (this.choirBus = this.bus(1.0, 0.8));
    for (const n of CAROL.notes) {
      const t = at + n.t * B, d = n.d * B;
      this.voice(t, n.m, d, 0.2, 'ah', 0.15, parts);
      this.voice(t, n.alto, d, 0.12, 'oh', -0.25, parts);
      this.voice(t, n.tenor, d, 0.1, 'oh', 0.35, parts);
      if (n.d >= 1) this.celesta(t, n.m + 12, 0.07, parts, 1.0, 0.05);
    }
    for (const n of CAROL.bass) this.voice(at + n.t * B, n.m, n.d * B * 0.95, 0.13, 'oh', 0, parts);
    for (const ph of [16, 32, 48]) this.jingle(at + ph * B - 0.05, 5, 0.06, parts);
  }
  voice(at, midi, dur, vel, vowel = 'ah', pan = 0, out = this.music) {
    const c = this.ctx, f = MIDI(midi);
    const F = vowel === 'ah' ? [[730, 1, 8], [1090, 0.5, 9], [2440, 0.18, 10]] : [[500, 1, 8], [880, 0.45, 9], [2400, 0.12, 10]];
    const g = c.createGain(); const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out);
    const a = Math.min(0.09, dur * 0.3), end = at + dur;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel, at + a); g.gain.setTargetAtTime(vel * 0.8, at + a, 0.2); g.gain.setTargetAtTime(0, end - 0.04, 0.06);
    const sum = c.createGain(); sum.gain.value = 1;
    for (const [ff, amp, q] of F) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; const fg = c.createGain(); fg.gain.value = amp * 2.2; sum.connect(bp); bp.connect(fg); fg.connect(g); }
    const vib = c.createOscillator(); vib.frequency.value = 5.2 + Math.random() * 0.6; const vg = c.createGain(); vg.gain.setValueAtTime(0, at); vg.gain.linearRampToValueAtTime(f * 0.006, at + Math.min(0.35, dur));
    vib.connect(vg);
    for (const det of [-7, 0, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det + (Math.random() - 0.5) * 4; vg.connect(o.frequency); const og = c.createGain(); og.gain.value = 0.33; o.connect(og); og.connect(sum); o.start(at); o.stop(end + 0.4); }
    vib.start(at); vib.stop(end + 0.4);
    this.noise(at, Math.min(0.12, dur), { type: 'bandpass', f: 3000, q: 1, gain: vel * 0.25, out, pan });
  }
  // the waltz steps back while something sings or plays over it; when several overlap it stays at the
  // lowest level any of them asks for until the last one has finished, then comes back
  duck(from, until, level, tc = 0.4) {
    const g = this.music.gain;
    this.ducks = (this.ducks || []).filter((d) => d.until > from);
    this.ducks.push({ until, level });
    const lvl = Math.min(...this.ducks.map((d) => d.level)), end = Math.max(...this.ducks.map((d) => d.until));
    g.cancelScheduledValues(from); g.setTargetAtTime(lvl, from, tc); g.setTargetAtTime(0.55, end, 1.2);
  }
  // a steam whistle: three detuned triangle partials with vibrato over a breathy hiss
  whistle(at, len = 1, vel = 0.06) {
    const c = this.ctx; const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel, at + 0.08); g.gain.setValueAtTime(vel, at + len - 0.2); g.gain.linearRampToValueAtTime(0, at + len); g.connect(this.sfx);
    for (const f of [587, 740, 880]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const v = c.createOscillator(); v.frequency.value = 6; const vg = c.createGain(); vg.gain.value = 4; v.connect(vg); vg.connect(o.frequency); o.connect(g); o.start(at); o.stop(at + len + 0.1); v.start(at); v.stop(at + len + 0.1); }
    this.noise(at, len, { type: 'bandpass', f: 2600, q: 1.5, gain: vel * 0.8 });
  }
  // quiet sound beds for places along the lane, scheduled a step at a time (zones: weights 0..1)
  zoneStep(at, zones, st) {
    if (!zones) return;
    const due = (k, every) => { if (at - (st[k] ?? -9) >= every) { st[k] = at; return true; } return false; };
    if (zones.train > 0.04 && due('train', 0.4)) this.noise(at, 0.11, { type: 'bandpass', f: 520 + Math.random() * 80, q: 0.9, gain: 0.05 * zones.train, out: this.amb, pan: -0.3 });
    if (zones.machine > 0.04 && due('machine', 0.26)) { st.mt = !st.mt; this.noise(at, 0.03, { type: 'bandpass', f: st.mt ? 2400 : 1700, q: 4, gain: 0.04 * zones.machine, out: this.amb, pan: 0.3 }); if (Math.random() < 0.06) this.noise(at, 0.9, { type: 'highpass', f: 3500, gain: 0.025 * zones.machine, out: this.amb, pan: 0.3 }); }
    if (zones.rink > 0.04 && due('rink', 0.55 + Math.random() * 0.3)) this.noise(at, 0.32, { type: 'bandpass', f: 4200, f2: 2600, q: 2.5, gain: 0.03 * zones.rink, out: this.amb, pan: -0.2 });
  }
  // Santa's sleigh passing: a shake of bells (vel from distance, pan to his side)
  sleighPass(vel = 0.05, pan = 0, at = this.ctx.currentTime) { this.jingle(at, 4, vel, this.sfx, pan); }
  giftTake(at = this.ctx.currentTime) { this.whoosh(at, 1.2, true, 0.08); this.rustle(at + 0.2, 0.5, 0.06); this.jingle(at + 1.2, 3, 0.06); }
  giftOpen(at = this.ctx.currentTime) {
    this.rustle(at, 0.7, 0.1);              // bow tugged
    this.whoosh(at + 0.3, 0.7, false, 0.07); // ribbons slip
    this.noise(at + 0.95, 0.3, { type: 'bandpass', f: 1200, q: 0.8, gain: 0.08 }); // lid lifted
    this.pop(at + 1.9, 0.12);               // lid set down
    this.shimmer(at + 1.2, 74, 18, 0.18, 0.1);
    this.chord(at + 3.4, [62, 66, 69, 74, 78, 81], 0.24, 4);
    // the snow globe's little music box plays the waltz's first phrase
    let b = 0; for (let bar = 0; bar < 4; bar++) for (const [m, beats] of MEL[bar]) { this.celesta(at + 4.2 + b * BEAT * 0.9, m + 12, 0.28, this.sfx, 1.2, 0.2); b += beats; }
  }
  doorCreak(at = this.ctx.currentTime) {
    const c = this.ctx, o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90, at); o.frequency.linearRampToValueAtTime(140, at + 0.8); o.frequency.linearRampToValueAtTime(110, at + 1.4);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6; const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.03, at + 0.2); g.gain.linearRampToValueAtTime(0, at + 1.5);
    o.connect(f); f.connect(g); g.connect(this.sfx); o.start(at); o.stop(at + 1.6);
  }
  fadeIn(at = this.ctx.currentTime, to = 1.0) { this.master.gain.cancelScheduledValues(at); this.master.gain.setValueAtTime(this.master.gain.value, at); this.master.gain.linearRampToValueAtTime(to, at + 1.5); }
  fadeOut(at = this.ctx.currentTime) { this.master.gain.cancelScheduledValues(at); this.master.gain.setValueAtTime(this.master.gain.value, at); this.master.gain.linearRampToValueAtTime(0, at + 0.6); }
}

export const MUSIC = { BAR, LOOP, BEAT };

// Live controller: owns the AudioContext, created only after the visitor clicks "Sound on".
export class LiveSound {
  constructor() { this.on = false; this.s = null; this.timer = null; this.lastStep = 0; this.lastCrackle = 0; }
  toggle() {
    if (!this.s) { const AC = window.AudioContext || window.webkitAudioContext; this.s = new Sound(new AC()); this.s.startAmbient(); }
    this.on = !this.on;
    const ctx = this.s.ctx;
    if (this.on) {
      ctx.resume();
      this.s.musicStart = null; this.s.musicNext = 0;
      this.s.fadeIn();
      this.timer = setInterval(() => this.s.scheduleMusic(ctx.currentTime + 0.05, ctx.currentTime + 0.6), 120);
    } else {
      this.s.fadeOut(); clearInterval(this.timer);
      setTimeout(() => { if (!this.on) ctx.suspend(); }, 800);
    }
    return this.on;
  }
  // called every frame with what is happening in the scene
  tick({ inside, moving, surface, nearFire, zones }) {
    if (!this.on) return;
    const s = this.s, now = s.ctx.currentTime;
    s.zoneStep(now + 0.02, zones, this.zs || (this.zs = {}));
    s.setPlace(inside, now);
    // the choir is heard at the bandstand, fading as you walk (or glide) away from it
    if (s.choirBus) s.choirBus.gain.setTargetAtTime(zones.choir ?? 1, now, 0.4);
    if (moving > 0.15 && now - this.lastStep > 0.62 / Math.min(1.6, 0.6 + moving)) { s.step(now + 0.01, surface, Math.min(1, 0.5 + moving * 0.5)); this.lastStep = now; }
    if (nearFire > 0.05 && now - this.lastCrackle > 0.2 + Math.random() * 0.5) { s.crackle(now + 0.02, nearFire); this.lastCrackle = now; }
  }
  fx(name, ...args) { if (this.on && this.s[name]) this.s[name](...args); }
}
