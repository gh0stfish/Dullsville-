// A tiny offline synthesiser: the building blocks every sound in the game is
// made from (oscillators, envelopes, filters, noise, reverb, delay...).
//
// Why make sounds with code? Same reason as the art: no licence questions,
// everything matches, and any sound can be tweaked and re-made in seconds.
// `npm run audio` renders them to .wav, then ffmpeg turns those into the .ogg
// and .mp3 files the game loads (brief section 17). Recorded sounds can
// replace any file later: keep the same name and the game picks it up.
//
// Everything works on plain Float32Arrays of samples (-1..1) at SAMPLE_RATE.

export const SAMPLE_RATE = 44100;
export const SR = SAMPLE_RATE;
const TAU = Math.PI * 2;

export const seconds = (s) => Math.round(s * SR);

// ---------------------------------------------------------------------------
// Random numbers that are the same on every run (so files don't change for no reason)
// ---------------------------------------------------------------------------

export function makeRng(seed = 1) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    noise: () => next() * 2 - 1,
  };
}

// ---------------------------------------------------------------------------
// Pitch
// ---------------------------------------------------------------------------

const NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// "A4" -> 440 Hz. Accepts sharps and flats: "F#3", "Bb2", "Db4".
export function freq(note) {
  if (typeof note === 'number') return note;
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`Bad note ${note}`);
  const semis = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * 2 ** ((semis - 69) / 12);
}
export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);
export function noteToMidi(note) { return Math.round(69 + 12 * Math.log2(freq(note) / 440)); }

// ---------------------------------------------------------------------------
// Oscillators. `f` is a number (Hz) or a function of time in seconds.
// ---------------------------------------------------------------------------

function polyBlep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

export function osc(type, f, length, { phase = 0 } = {}) {
  const out = new Float32Array(length);
  const fAt = typeof f === 'function' ? f : () => f;
  let p = phase;
  for (let i = 0; i < length; i++) {
    const hz = fAt(i / SR);
    const dt = hz / SR;
    let v;
    switch (type) {
      case 'sine': v = Math.sin(p * TAU); break;
      case 'triangle': v = 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5); break;
      case 'saw': v = 2 * p - 1 - polyBlep(p, dt); break;
      case 'square': v = (p < 0.5 ? 1 : -1) + polyBlep(p, dt) - polyBlep((p + 0.5) % 1, dt); break;
      default: throw new Error(type);
    }
    out[i] = v;
    p += dt;
    if (p >= 1) p -= Math.floor(p);
  }
  return out;
}

export function noise(length, rng = makeRng(7)) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = rng.noise();
  return out;
}

// Pink-ish noise (softer, like wind or distant traffic).
export function pinkNoise(length, rng = makeRng(11)) {
  const out = new Float32Array(length);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const w = rng.noise();
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}

// Brown noise: a deep rumble.
export function brownNoise(length, rng = makeRng(13)) {
  const out = new Float32Array(length);
  let last = 0;
  for (let i = 0; i < length; i++) {
    last = (last + 0.02 * rng.noise()) / 1.02;
    out[i] = last * 3.5;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Envelopes (how loud a sound is over time)
// ---------------------------------------------------------------------------

// Attack, decay to sustain level, hold until `gate` seconds, then release.
export function adsr(length, { a = 0.005, d = 0.1, s = 0.7, r = 0.1, gate = null, curve = 3 } = {}) {
  const out = new Float32Array(length);
  const gateAt = gate ?? (length / SR - r);
  let level = 0;
  let releaseFrom = null;
  for (let i = 0; i < length; i++) {
    const t = i / SR;
    if (t < gateAt) {
      if (t < a) level = t / a;
      else level = s + (1 - s) * Math.exp(-curve * (t - a) / Math.max(d, 1e-4));
    } else {
      if (releaseFrom === null) releaseFrom = level;
      level = releaseFrom * Math.exp(-5 * (t - gateAt) / Math.max(r, 1e-4));
    }
    out[i] = level;
  }
  return out;
}

// A quick attack, then an exponential fade: drums, plucks, knocks.
export function decayEnv(length, decaySeconds, attack = 0.001) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SR;
    out[i] = t < attack ? t / attack : Math.exp(-(t - attack) / decaySeconds);
  }
  return out;
}

export function multiply(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) a[i] *= b[i];
  for (let i = n; i < a.length; i++) a[i] = 0;
  return a;
}
export function scale(a, g) { for (let i = 0; i < a.length; i++) a[i] *= g; return a; }
export function addInto(target, source, offset = 0, gain = 1) {
  for (let i = 0; i < source.length; i++) {
    const j = i + offset;
    if (j >= 0 && j < target.length) target[j] += source[i] * gain;
  }
  return target;
}
export function mixMono(...parts) {
  const length = Math.max(...parts.map(([buf]) => buf.length));
  const out = new Float32Array(length);
  for (const [buf, gain = 1] of parts) addInto(out, buf, 0, gain);
  return out;
}

// ---------------------------------------------------------------------------
// Filters (RBJ "cookbook" biquads). `cutoff` may be a function of time (sweeps).
// ---------------------------------------------------------------------------

function biquadCoefficients(type, f, q, gainDb = 0) {
  const w = TAU * Math.min(f, SR * 0.49) / SR;
  const cos = Math.cos(w), sin = Math.sin(w);
  const alpha = sin / (2 * q);
  const A = 10 ** (gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  switch (type) {
    case 'lowpass': b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = b0; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; break;
    case 'highpass': b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = b0; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; break;
    case 'bandpass': b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; break;
    case 'peak': b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A; break;
    case 'lowshelf': {
      const s2 = 2 * Math.sqrt(A) * alpha;
      b0 = A * ((A + 1) - (A - 1) * cos + s2); b1 = 2 * A * ((A - 1) - (A + 1) * cos); b2 = A * ((A + 1) - (A - 1) * cos - s2);
      a0 = (A + 1) + (A - 1) * cos + s2; a1 = -2 * ((A - 1) + (A + 1) * cos); a2 = (A + 1) + (A - 1) * cos - s2; break;
    }
    case 'highshelf': {
      const s2 = 2 * Math.sqrt(A) * alpha;
      b0 = A * ((A + 1) + (A - 1) * cos + s2); b1 = -2 * A * ((A - 1) + (A + 1) * cos); b2 = A * ((A + 1) + (A - 1) * cos - s2);
      a0 = (A + 1) - (A - 1) * cos + s2; a1 = 2 * ((A - 1) - (A + 1) * cos); a2 = (A + 1) - (A - 1) * cos - s2; break;
    }
    default: throw new Error(type);
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

// Filters `input` in place. Returns it.
export function filter(input, type, cutoff, { q = 0.707, gainDb = 0 } = {}) {
  const sweeping = typeof cutoff === 'function';
  let c = biquadCoefficients(type, sweeping ? cutoff(0) : cutoff, q, gainDb);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    if (sweeping && i % 32 === 0) c = biquadCoefficients(type, Math.max(20, cutoff(i / SR)), q, gainDb);
    const x = input[i];
    const y = c[0] * x + c[1] * x1 + c[2] * x2 - c[3] * y1 - c[4] * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    input[i] = y;
  }
  return input;
}
export const lowpass = (buf, f, q) => filter(buf, 'lowpass', f, { q });
export const highpass = (buf, f, q) => filter(buf, 'highpass', f, { q });
export const bandpass = (buf, f, q = 1) => filter(buf, 'bandpass', f, { q });

// ---------------------------------------------------------------------------
// Colour
// ---------------------------------------------------------------------------

// Soft saturation: warmth on bass and drums, and lets small speakers (phones)
// hear bass notes through their overtones.
export function saturate(buf, drive = 2) {
  const norm = Math.tanh(drive);
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * drive) / norm;
  return buf;
}

// Fewer bits: the crunchy sound of an old sampler.
export function bitcrush(buf, bits = 8, holdSamples = 1) {
  const steps = 2 ** (bits - 1);
  let held = 0;
  for (let i = 0; i < buf.length; i++) {
    if (i % holdSamples === 0) held = Math.round(buf[i] * steps) / steps;
    buf[i] = held;
  }
  return buf;
}

// ---------------------------------------------------------------------------
// Stereo buses
// ---------------------------------------------------------------------------

export class Stereo {
  constructor(length) {
    this.L = new Float32Array(length);
    this.R = new Float32Array(length);
  }
  get length() { return this.L.length; }

  // Adds a mono sound at `offset` samples, panned -1 (left) .. 1 (right).
  add(mono, offset, gain = 1, pan = 0) {
    const angle = (pan + 1) * Math.PI / 4;
    const gl = Math.cos(angle) * Math.SQRT2 * gain;
    const gr = Math.sin(angle) * Math.SQRT2 * gain;
    for (let i = 0; i < mono.length; i++) {
      const j = i + offset;
      if (j < 0 || j >= this.L.length) continue;
      this.L[j] += mono[i] * gl;
      this.R[j] += mono[i] * gr;
    }
  }
  addStereo(other, gain = 1, offset = 0) {
    for (let i = 0; i < other.length; i++) {
      const j = i + offset;
      if (j < 0 || j >= this.L.length) continue;
      this.L[j] += other.L[i] * gain;
      this.R[j] += other.R[i] * gain;
    }
  }
  apply(fn) { fn(this.L, 0); fn(this.R, 1); return this; }
  gainCurve(fn) {
    for (let i = 0; i < this.L.length; i++) { const g = fn(i / SR); this.L[i] *= g; this.R[i] *= g; }
    return this;
  }
  peak() {
    let p = 0;
    for (let i = 0; i < this.L.length; i++) p = Math.max(p, Math.abs(this.L[i]), Math.abs(this.R[i]));
    return p;
  }
  rms() {
    let s = 0;
    for (let i = 0; i < this.L.length; i++) s += this.L[i] ** 2 + this.R[i] ** 2;
    return Math.sqrt(s / (2 * this.L.length));
  }
  normalize(targetPeak = 0.89) {
    const p = this.peak();
    if (p > 0) { const g = targetPeak / p; this.apply((ch) => scale(ch, g)); }
    return this;
  }
}

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

// Freeverb (Jezar's classic): a room/hall reverb. Returns the WET signal only.
export function reverb(input, { room = 0.82, damp = 0.35, width = 1, preDelay = 0.012 } = {}) {
  const scaleRate = SR / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
  const allpasses = [556, 441, 341, 225];
  const spread = 23;
  const out = new Stereo(input.length);
  const pre = seconds(preDelay);
  const mono = new Float32Array(input.length);
  for (let i = pre; i < input.length; i++) mono[i] = (input.L[i - pre] + input.R[i - pre]) * 0.015;

  const runChannel = (offset, target) => {
    const combBufs = combs.map((n) => ({ buf: new Float32Array(Math.round((n + offset) * scaleRate)), i: 0, store: 0 }));
    const apBufs = allpasses.map((n) => ({ buf: new Float32Array(Math.round((n + offset) * scaleRate)), i: 0 }));
    const feedback = room * 0.28 + 0.7;
    const d1 = damp * 0.4, d2 = 1 - d1;
    for (let s = 0; s < mono.length; s++) {
      const x = mono[s];
      let sum = 0;
      for (const c of combBufs) {
        const y = c.buf[c.i];
        c.store = y * d2 + c.store * d1;
        c.buf[c.i] = x + c.store * feedback;
        if (++c.i >= c.buf.length) c.i = 0;
        sum += y;
      }
      for (const a of apBufs) {
        const b = a.buf[a.i];
        a.buf[a.i] = sum + b * 0.5;
        if (++a.i >= a.buf.length) a.i = 0;
        sum = b - sum;
      }
      target[s] = sum;
    }
  };
  runChannel(0, out.L);
  runChannel(spread, out.R);
  if (width < 1) {
    for (let i = 0; i < out.length; i++) {
      const m = (out.L[i] + out.R[i]) / 2;
      out.L[i] = m + (out.L[i] - m) * width;
      out.R[i] = m + (out.R[i] - m) * width;
    }
  }
  return out;
}

// Echo that bounces between left and right. Returns the WET signal only.
export function pingPongDelay(input, { time = 0.375, feedback = 0.4, tone = 3000 } = {}) {
  const out = new Stereo(input.length);
  const d = seconds(time);
  const bufL = new Float32Array(d), bufR = new Float32Array(d);
  let lpL = 0, lpR = 0;
  const k = Math.exp(-TAU * tone / SR);
  for (let i = 0; i < input.length; i++) {
    const j = i % d;
    const outL = bufL[j], outR = bufR[j];
    lpL = outL * (1 - k) + lpL * k;
    lpR = outR * (1 - k) + lpR * k;
    bufL[j] = (input.L[i] + input.R[i]) * 0.5 + lpR * feedback;
    bufR[j] = lpL * feedback;
    out.L[i] = outL; out.R[i] = outR;
  }
  return out;
}

// Slow pitch wobble, like a worn tape (applied by a moving delay line).
export function wow(buf, { depth = 0.0025, rate = 0.6, flutter = 0.0004 } = {}) {
  const src = Float32Array.from(buf);
  const base = depth * SR + 2;
  for (let i = 0; i < buf.length; i++) {
    const t = i / SR;
    const d = base + depth * SR * Math.sin(TAU * rate * t) + flutter * SR * Math.sin(TAU * 7.3 * t);
    const pos = i - d;
    const k = Math.floor(pos);
    const f = pos - k;
    buf[i] = k < 0 ? 0 : src[k] * (1 - f) + (src[k + 1] ?? 0) * f;
  }
  return buf;
}

// Ducks a bus every time the kick drum hits ("sidechain pumping").
export function duckCurve(hitTimes, { depth = 0.5, release = 0.22 } = {}) {
  const sorted = [...hitTimes].sort((a, b) => a - b);
  return (t) => {
    // Find the last hit before t (binary search).
    let lo = 0, hi = sorted.length - 1, last = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (sorted[mid] <= t) { last = mid; lo = mid + 1; } else hi = mid - 1; }
    if (last < 0) return 1;
    const since = t - sorted[last];
    return 1 - depth * Math.exp(-since / release);
  };
}

// The record slowing to a stop (pitch and speed fall together).
export function tapeStop(stereo, startSec, durationSec) {
  const start = seconds(startSec), n = seconds(durationSec);
  for (const ch of [stereo.L, stereo.R]) {
    const src = Float32Array.from(ch.subarray(start, start + n * 2));
    let pos = 0;
    for (let i = 0; i < n && start + i < ch.length; i++) {
      const speed = Math.max(0, 1 - i / n) ** 1.5;
      const k = Math.floor(pos), f = pos - k;
      ch[start + i] = ((src[k] ?? 0) * (1 - f) + (src[k + 1] ?? 0) * f) * Math.min(1, (n - i) / (SR * 0.02));
      pos += speed;
    }
    for (let i = start + n; i < Math.min(ch.length, start + n + 1); i++) ch[i] = 0;
  }
}

// Simple bus compressor/limiter, keeps the mix glued and the peaks in check.
export function compress(stereo, { threshold = 0.5, ratio = 3, attack = 0.005, release = 0.15, makeup = 1 } = {}) {
  const ga = Math.exp(-1 / (attack * SR)), gr = Math.exp(-1 / (release * SR));
  let env = 0;
  for (let i = 0; i < stereo.length; i++) {
    const level = Math.max(Math.abs(stereo.L[i]), Math.abs(stereo.R[i]));
    env = level > env ? ga * env + (1 - ga) * level : gr * env + (1 - gr) * level;
    let g = 1;
    if (env > threshold) g = (threshold + (env - threshold) / ratio) / env;
    stereo.L[i] *= g * makeup; stereo.R[i] *= g * makeup;
  }
  return stereo;
}

// For loops: whatever rang on past the end of the loop (reverb tails) is
// folded back onto the start, so the loop joins without a click or a gap.
export function foldTail(stereo, loopLength) {
  const out = new Stereo(loopLength);
  for (let i = 0; i < stereo.length; i++) {
    const j = i % loopLength;
    out.L[j] += stereo.L[i];
    out.R[j] += stereo.R[i];
  }
  return out;
}

// Short fades at both ends so one-shot sounds never click.
export function edgeFade(stereo, inSec = 0.002, outSec = 0.01) {
  const a = seconds(inSec), b = seconds(outSec), n = stereo.length;
  for (let i = 0; i < a && i < n; i++) { stereo.L[i] *= i / a; stereo.R[i] *= i / a; }
  for (let i = 0; i < b && i < n; i++) { const g = i / b; stereo.L[n - 1 - i] *= g; stereo.R[n - 1 - i] *= g; }
  return stereo;
}

// Trims silence off the end of a one-shot sound.
export function trimEnd(stereo, threshold = 0.0005) {
  let end = stereo.length;
  while (end > 1 && Math.abs(stereo.L[end - 1]) < threshold && Math.abs(stereo.R[end - 1]) < threshold) end--;
  const out = new Stereo(Math.min(stereo.length, end + seconds(0.01)));
  out.L.set(stereo.L.subarray(0, out.length));
  out.R.set(stereo.R.subarray(0, out.length));
  return out;
}

// ---------------------------------------------------------------------------
// .wav writing (16-bit), mono or stereo
// ---------------------------------------------------------------------------

export function encodeWav(stereo, { mono = false } = {}) {
  const channels = mono ? 1 : 2;
  const n = stereo.length;
  const buffer = Buffer.alloc(44 + n * channels * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + n * channels * 2, 4); buffer.write('WAVE', 8);
  buffer.write('fmt ', 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(SR, 24); buffer.writeUInt32LE(SR * channels * 2, 28); buffer.writeUInt16LE(channels * 2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(n * channels * 2, 40);
  const clip = (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
  let o = 44;
  for (let i = 0; i < n; i++) {
    if (mono) { buffer.writeInt16LE(clip((stereo.L[i] + stereo.R[i]) / 2), o); o += 2; }
    else { buffer.writeInt16LE(clip(stereo.L[i]), o); buffer.writeInt16LE(clip(stereo.R[i]), o + 2); o += 4; }
  }
  return buffer;
}

// For loops made of continuous noise (rain, traffic): the sound is made a bit
// longer than the loop, and the extra bit is cross-faded over the start, so
// there is no click where the loop joins.
export function crossfadeLoop(stereo, loopLength) {
  const overlap = stereo.length - loopLength;
  if (overlap <= 0) return stereo;
  const out = new Stereo(loopLength);
  out.L.set(stereo.L.subarray(0, loopLength));
  out.R.set(stereo.R.subarray(0, loopLength));
  for (let j = 0; j < overlap && j < loopLength; j++) {
    const x = j / overlap;
    const fadeIn = Math.sin(x * Math.PI / 2), fadeOut = Math.cos(x * Math.PI / 2);
    out.L[j] = stereo.L[j] * fadeIn + stereo.L[loopLength + j] * fadeOut;
    out.R[j] = stereo.R[j] * fadeIn + stereo.R[loopLength + j] * fadeOut;
  }
  return out;
}
