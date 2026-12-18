// Sound, synthesised on the spot. There is no audio file in this entry: every click, flip, strike
// and fanfare is built from WebAudio oscillators and a little noise, so the game ships as code and
// loads nothing. The context is created on the first key or click, as browsers require.

let ctx = null;
let master = null;
let muted = false;
let noiseBuffer = null;

/** Wake the audio graph. Safe to call on every input; it only builds the graph once. */
export function wakeAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = 0.3;
  const warmth = ctx.createBiquadFilter();
  warmth.type = 'lowpass';
  warmth.frequency.value = 9000;
  master.connect(warmth).connect(ctx.destination);
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.3;
  return muted;
}

export function isMuted() {
  return muted;
}

/** One second of white noise, reused by every percussive sound. */
function noise() {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  return src;
}

/** A shaped tone: the building block of every musical cue. */
function tone(freq, { at = 0, dur = 0.2, type = 'sine', gain = 0.3, glide = 0, curve = 'exp' } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + glide), t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.02, dur * 0.2));
  if (curve === 'exp') amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  else amp.gain.linearRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A filtered noise hit: paper, impacts, wind. */
function hiss(freqFrom, freqTo, { at = 0, dur = 0.14, gain = 0.25, q = 1, type = 'bandpass' } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const src = noise();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freqFrom, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

/** Every cue the game can play, by name. */
export const SOUNDS = {
  hover: () => tone(820, { dur: 0.05, type: 'triangle', gain: 0.055 }),
  select: () => tone(560, { dur: 0.09, type: 'triangle', gain: 0.14, glide: 260 }),
  deal: () => hiss(2600, 700, { dur: 0.17, gain: 0.2, q: 0.7 }),
  flip: () => { hiss(3200, 900, { dur: 0.12, gain: 0.18 }); tone(380, { dur: 0.1, type: 'sine', gain: 0.1, glide: 140 }); },
  place: () => {
    tone(150, { dur: 0.22, type: 'sine', gain: 0.32, glide: -60 });
    hiss(1400, 300, { dur: 0.16, gain: 0.2 });
  },
  attune: () => {
    [523.25, 783.99, 1046.5].forEach((f, i) => tone(f, { at: i * 0.055, dur: 0.4, type: 'triangle', gain: 0.14 }));
  },
  resonance: () => {
    [392, 587.33, 880, 1174.66].forEach((f, i) => tone(f, { at: i * 0.05, dur: 0.5, type: 'sine', gain: 0.13 }));
  },
  strike: () => {
    tone(260, { dur: 0.16, type: 'sawtooth', gain: 0.2, glide: -150 });
    hiss(5200, 800, { dur: 0.17, gain: 0.26, q: 0.6 });
  },
  hit: () => { tone(110, { dur: 0.2, type: 'square', gain: 0.17, glide: -50 }); hiss(900, 160, { dur: 0.2, gain: 0.2 }); },
  death: () => {
    tone(190, { dur: 0.5, type: 'sawtooth', gain: 0.17, glide: -140 });
    hiss(1800, 120, { dur: 0.45, gain: 0.22 });
  },
  light: () => { tone(88, { dur: 0.42, type: 'sine', gain: 0.34, glide: -30 }); hiss(420, 90, { dur: 0.3, gain: 0.22 }); },
  mend: () => [659.25, 987.77].forEach((f, i) => tone(f, { at: i * 0.08, dur: 0.5, type: 'sine', gain: 0.15 })),
  lumen: () => tone(1174, { dur: 0.22, type: 'triangle', gain: 0.12, glide: 400 }),
  turn: () => { tone(330, { dur: 0.3, type: 'sine', gain: 0.13 }); tone(495, { at: 0.07, dur: 0.3, type: 'sine', gain: 0.1 }); },
  prism: () => [440, 523, 659, 880].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.6, type: 'triangle', gain: 0.1 })),
  deny: () => tone(150, { dur: 0.16, type: 'square', gain: 0.14, glide: -60 }),
  win: () => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, { at: i * 0.11, dur: 0.9, type: 'triangle', gain: 0.18 }));
    tone(130.81, { at: 0, dur: 1.5, type: 'sine', gain: 0.2 });
  },
  loss: () => {
    [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, { at: i * 0.17, dur: 1.1, type: 'sine', gain: 0.17 }));
    hiss(700, 70, { at: 0.5, dur: 1.2, gain: 0.14 });
  },
};

/** Play a cue by name; unknown names are ignored so callers can stay cheerful. */
export function playSound(name) {
  if (!ctx || muted) return;
  SOUNDS[name]?.();
}
