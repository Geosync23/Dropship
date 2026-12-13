// Fully synthesized audio: no asset files.
import { rand } from './g.js';

let ctx, master, noiseBuf, loops = {};
export const audio = {
  ready: false,
  init() {
    if (ctx) { ctx.resume?.(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.15;
      master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.ready = true;
    } catch (e) { this.ready = false; }
  },
  noise(dur, type, f0, f1, vol, q = 1, delay = 0) {
    if (!this.ready) return; const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = rand(1);
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, rand(1)); s.stop(t + dur + 0.02);
  },
  tone(dur, wave, f0, f1, vol, delay = 0) {
    if (!this.ready) return; const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  },
  shot(player) {
    const p = rand(0.92, 1.08);
    if (player) {
      this.noise(0.16, 'bandpass', 2400 * p, 500, 0.9, 0.7); this.tone(0.11, 'square', 190 * p, 45, 0.5); this.noise(0.05, 'highpass', 5000, 3000, 0.4);
    } else {
      this.noise(0.2, 'lowpass', 1500 * p, 300, 0.42, 0.6); this.tone(0.1, 'triangle', 130 * p, 40, 0.3);
    }
  },
  impact(mat, vol = 1) {
    if (mat === 'metal') { this.tone(0.18, 'triangle', rand(1800, 3600), rand(1200, 2400), 0.16 * vol); this.noise(0.05, 'highpass', 4000, 2500, 0.3 * vol); }
    else if (mat === 'wood') { this.noise(0.08, 'bandpass', 900, 300, 0.5 * vol, 1.5); }
    else if (mat === 'flesh') { this.noise(0.09, 'lowpass', 700, 150, 0.8 * vol); this.tone(0.1, 'sine', 150, 60, 0.6 * vol); }
    else { this.noise(0.09, 'bandpass', 1500, 500, 0.4 * vol, 0.8); }
  },
  whiz() { this.noise(0.18, 'bandpass', rand(2500, 4000), 800, 0.18, 6); },
  crumble(vol = 1) { this.noise(0.35, 'lowpass', 900, 120, 0.5 * vol); this.noise(0.5, 'bandpass', 400, 150, 0.3 * vol, 2, 0.05); },
  explosion() {
    this.noise(1.3, 'lowpass', 1200, 40, 1.6); this.tone(0.9, 'sine', 95, 24, 1.3); this.noise(0.12, 'highpass', 2000, 800, 0.8); this.noise(1.8, 'bandpass', 300, 90, 0.5, 1, 0.15);
  },
  thud(vol = 1) { this.tone(0.14, 'sine', 110, 45, 0.7 * vol); this.noise(0.1, 'lowpass', 400, 100, 0.5 * vol); },
  kill() { this.tone(0.09, 'square', 880, 440, 0.12); this.tone(0.14, 'square', 1320, 660, 0.1, 0.06); },
  click() { this.tone(0.04, 'square', 1200, 900, 0.12); },
  reload() { this.noise(0.04, 'highpass', 3000, 2000, 0.4); this.tone(0.05, 'square', 300, 200, 0.2, 0.02); this.noise(0.05, 'highpass', 2500, 1500, 0.5, 1, 0.7); this.tone(0.06, 'square', 420, 260, 0.25, 0.72); },
  dry() { this.tone(0.03, 'square', 700, 500, 0.15); },
  hurt() { this.tone(0.2, 'sawtooth', 220, 90, 0.35); this.noise(0.12, 'lowpass', 900, 200, 0.6); },
  clunk() { this.tone(0.2, 'square', 90, 40, 0.5); this.noise(0.15, 'bandpass', 600, 200, 0.6, 2); },
  alarm() { for (let i = 0; i < 3; i++) this.tone(0.12, 'square', 980, 980, 0.1, i * 0.2); },
  // continuous loops with controllable gain (rotor, engine)
  loop(name, vol) {
    if (!this.ready) return;
    let L = loops[name];
    if (!L) {
      const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
      const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); const o = ctx.createOscillator(); const og = ctx.createGain();
      const lfo = ctx.createOscillator(); const lg = ctx.createGain();
      if (name === 'rotor') { f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.5; o.type = 'sawtooth'; o.frequency.value = 78; og.gain.value = 0.22; lfo.frequency.value = 23; lg.gain.value = 0.35; }
      else { f.type = 'lowpass'; f.frequency.value = 260; o.type = 'sawtooth'; o.frequency.value = 46; og.gain.value = 0.5; lfo.frequency.value = 11; lg.gain.value = 0.3; }
      const trem = ctx.createGain(); trem.gain.value = 0.7; lfo.connect(lg); lg.connect(trem.gain);
      s.connect(f); f.connect(trem); o.connect(og); og.connect(trem); trem.connect(g);
      s.start(); o.start(); lfo.start(); L = loops[name] = { g, o };
    }
    L.g.gain.setTargetAtTime(vol, ctx.currentTime, 0.12);
  },
};
