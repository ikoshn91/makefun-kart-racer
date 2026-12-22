// audio.js — suara sintetis WebAudio: mesin, pickup, boost, hit, countdown, fanfare.
// Mulai hanya setelah interaksi pertama; tanpa aset eksternal.
let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { ctx = null; return; }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Mesin: dua osilator detune, pitch mengikuti kecepatan pemain.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const engineOsc2 = ctx.createOscillator();
  engineOsc2.type = 'square';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 900;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter); engineOsc2.connect(filter);
  filter.connect(engineGain); engineGain.connect(master);
  engineOsc.start(); engineOsc2.start();
  engineOsc._partner = engineOsc2;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

export function updateEngine(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const freq = 55 + Math.abs(speedRatio) * 165;
  engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
  engineOsc._partner.frequency.setTargetAtTime(freq * 0.5 + 2, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.045 + Math.abs(speedRatio) * 0.05 : 0, t, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.18, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.08, 'triangle', 0.18); },
  countBeep() { tone(440, 0.16, 'square', 0.16); },
  goBeep() { tone(880, 0.42, 'square', 0.2); },
  pickup() { tone(880, 0.09, 'sine', 0.2); tone(1318, 0.14, 'sine', 0.2, null, 0.07); },
  itemReady() { tone(1046, 0.1, 'triangle', 0.22); tone(1568, 0.16, 'triangle', 0.22, null, 0.08); },
  boost() { noise(0.45, 0.22, 700); tone(220, 0.45, 'sawtooth', 0.1, 660); },
  pad() { tone(523, 0.12, 'triangle', 0.18, 1046); },
  throwItem() { noise(0.25, 0.14, 1600); },
  drop() { tone(392, 0.14, 'sine', 0.16, 196); },
  hit() { noise(0.3, 0.26, 420); tone(160, 0.32, 'square', 0.16, 70); },
  bounce() { tone(300, 0.08, 'sine', 0.1, 180); },
  star() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, 'triangle', 0.18, null, i * 0.07)); },
  lightning() { noise(0.4, 0.26, 2600); tone(1400, 0.35, 'sawtooth', 0.1, 220); },
  lap() { tone(784, 0.14, 'triangle', 0.2); tone(1046, 0.2, 'triangle', 0.2, null, 0.12); },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.24, null, i * 0.16));
    noise(0.7, 0.08, 4000, 0.2);
  },
};
