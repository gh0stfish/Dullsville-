// The instruments. Each function returns one note (or hit) as a mono
// Float32Array, ready to be placed on a bus with Stereo.add().

import {
  SR, seconds, freq, osc, noise, adsr, decayEnv, multiply, scale, addInto, mixMono,
  filter, lowpass, highpass, bandpass, saturate, makeRng,
} from './dsp.mjs';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Drums
// ---------------------------------------------------------------------------

// A deep, round kick with a bit of knock: boom-bap style.
export function kick({ pitch = 52, punch = 150, decay = 0.38, click = 0.5, drive = 1.6 } = {}) {
  const n = seconds(decay * 3.2);
  const body = osc('sine', (t) => pitch + (punch - pitch) * Math.exp(-t / 0.035), n);
  multiply(body, decayEnv(n, decay, 0.002));
  const knock = bandpass(noise(seconds(0.03), makeRng(3)), 1800, 0.8);
  multiply(knock, decayEnv(knock.length, 0.006));
  addInto(body, knock, 0, click);
  return saturate(body, drive);
}

// A dusty, cracking snare.
export function snare({ tone = 185, decay = 0.17, snap = 1, seed = 5 } = {}) {
  const n = seconds(decay * 4);
  const rng = makeRng(seed);
  const rattle = highpass(bandpass(noise(n, rng), 3200, 0.5), 900);
  multiply(rattle, decayEnv(n, decay));
  const body = osc('triangle', (t) => tone * (1 + 0.5 * Math.exp(-t / 0.01)), n);
  multiply(body, decayEnv(n, 0.06));
  const crack = highpass(noise(seconds(0.012), rng), 2000);
  const out = mixMono([rattle, 0.9 * snap], [body, 0.8]);
  addInto(out, crack, 0, 0.6 * snap);
  return saturate(out, 1.8);
}

// A side-stick / rimshot click.
export function rim() {
  const n = seconds(0.08);
  const a = osc('sine', 1700, n), b = osc('sine', 520, n);
  const out = mixMono([a, 0.5], [b, 0.8]);
  multiply(out, decayEnv(n, 0.012));
  return out;
}

// Hi-hat made like the classic drum machines: six square waves at clashing
// pitches, filtered down to a metallic hiss.
export function hat({ open = false, decay = null, seed = 9 } = {}) {
  const d = decay ?? (open ? 0.22 : 0.035);
  const n = seconds(d * 5);
  const metal = new Float32Array(n);
  for (const f of [205.3, 304.4, 369.6, 522.7, 540, 800]) addInto(metal, osc('square', f * 1.3, n), 0, 0.16);
  const hiss = noise(n, makeRng(seed));
  const out = mixMono([metal, 0.7], [hiss, 0.5]);
  bandpass(out, 10000, 0.9);
  highpass(out, 7000);
  multiply(out, decayEnv(n, d, 0.0008));
  return scale(out, 2.2);
}

export function shaker({ seed = 4 } = {}) {
  const n = seconds(0.12);
  const out = highpass(bandpass(noise(n, makeRng(seed)), 7000, 1.2), 4000);
  multiply(out, adsr(n, { a: 0.018, d: 0.04, s: 0, r: 0.02 }));
  return scale(out, 1.4);
}

// A brush sweeping across the snare (jazz).
export function brush({ length = 0.25, seed = 2 } = {}) {
  const n = seconds(length);
  const out = bandpass(noise(n, makeRng(seed)), 3500, 0.6);
  multiply(out, adsr(n, { a: length * 0.6, d: 0.05, s: 0.3, r: length * 0.3 }));
  return scale(out, 0.8);
}

// A jazz ride cymbal "ping".
export function ride({ seed = 12 } = {}) {
  const n = seconds(1.2);
  const out = new Float32Array(n);
  for (const [f, g] of [[3150, 0.3], [4720, 0.2], [5390, 0.2], [6890, 0.12], [8200, 0.1]]) addInto(out, osc('sine', f, n), 0, g);
  const hiss = highpass(noise(n, makeRng(seed)), 6000);
  addInto(out, hiss, 0, 0.25);
  multiply(out, decayEnv(n, 0.35));
  return out;
}

// A soft cymbal swell (reverse cymbal), used before big moments.
export function swell(lengthSec, { seed = 21 } = {}) {
  const n = seconds(lengthSec);
  const out = highpass(noise(n, makeRng(seed)), 3000);
  for (let i = 0; i < n; i++) out[i] *= (i / n) ** 3;
  return lowpass(out, (t) => 2000 + 12000 * (t / lengthSec));
}

// ---------------------------------------------------------------------------
// Bass
// ---------------------------------------------------------------------------

// A deep sub bass with a little growl so it's heard on phone speakers too.
export function subBass(note, lengthSec, { glideFrom = null, glideTime = 0.06, drive = 2.2, tone = 900 } = {}) {
  const n = seconds(lengthSec + 0.08);
  const f = freq(note);
  const f0 = glideFrom ? freq(glideFrom) : f;
  const fAt = (t) => f + (f0 - f) * Math.exp(-t / glideTime);
  const out = osc('sine', fAt, n);
  addInto(out, osc('triangle', (t) => fAt(t) * 2, n), 0, 0.12);
  saturate(out, drive);
  lowpass(out, tone);
  multiply(out, adsr(n, { a: 0.006, d: 0.3, s: 0.75, r: 0.06, gate: lengthSec }));
  return out;
}

// A plucked upright (double) bass, made by the Karplus-Strong string method:
// a burst of noise is fed round a short delay line, which "rings" like a string.
export function uprightBass(note, lengthSec, { seed = 31, brightness = 0.5 } = {}) {
  const f = freq(note);
  const n = seconds(lengthSec + 0.15);
  const period = SR / f;
  const p = Math.floor(period);
  const frac = period - p;
  const rng = makeRng(seed);
  const line = new Float32Array(p + 2);
  for (let i = 0; i < line.length; i++) line[i] = rng.noise();
  lowpass(line, 600 + 1800 * brightness);
  const out = new Float32Array(n);
  let idx = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const a = line[idx], b = line[(idx + 1) % line.length];
    const v = a + (b - a) * frac;
    const filtered = 0.5 * (v + last) * 0.996;
    last = v;
    line[idx] = filtered;
    idx = (idx + 1) % p;
    out[i] = v;
  }
  // Thump of the finger, plus a body resonance.
  const thump = osc('sine', f, n);
  multiply(thump, decayEnv(n, 0.12));
  addInto(out, thump, 0, 0.6);
  lowpass(out, 1400);
  multiply(out, adsr(n, { a: 0.003, d: 0.5, s: 0.6, r: 0.08, gate: lengthSec }));
  return saturate(out, 1.4);
}

// ---------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------

// Electric piano (a "Rhodes"): two FM pairs, a warm body and a bell-like tine.
export function epiano(note, lengthSec, { velocity = 0.8, bright = 1 } = {}) {
  const f = freq(note);
  const n = seconds(lengthSec + 1.2);
  const out = new Float32Array(n);
  let p1 = 0, pm1 = 0, p2 = 0, pm2 = 0;
  const amp = adsr(n, { a: 0.002, d: 1.6, s: 0.25, r: 0.35, gate: lengthSec, curve: 2.2 });
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const index1 = (0.6 + 1.9 * Math.exp(-t / 0.35)) * velocity * bright;
    const index2 = 1.2 * Math.exp(-t / 0.05) * velocity * bright;
    const body = Math.sin(TAU * p1 + index1 * Math.sin(TAU * pm1));
    const tine = Math.sin(TAU * p2 + index2 * Math.sin(TAU * pm2));
    out[i] = (body * 0.8 + tine * 0.22 * Math.exp(-t / 0.4)) * amp[i];
    p1 += f / SR; pm1 += f / SR; p2 += f / SR; pm2 += (f * 14) / SR;
  }
  return scale(out, velocity);
}

// A soft felt piano: harmonics that fade faster the higher they are, with a
// slightly stretched tuning like a real piano string, and a soft hammer.
export function feltPiano(note, lengthSec, { velocity = 0.7, seed = 44 } = {}) {
  const f = freq(note);
  const n = seconds(lengthSec + 2.5);
  const out = new Float32Array(n);
  const B = 0.0004;   // string stiffness
  for (let k = 1; k <= 9; k++) {
    const fk = f * k * Math.sqrt(1 + B * k * k);
    if (fk > 9000) break;
    const partial = osc('sine', fk * (1 + (k % 2 ? 0.0007 : -0.0005)), n);
    multiply(partial, decayEnv(n, 2.4 / (1 + 0.6 * (k - 1)) * (220 / Math.max(110, f)) ** 0.4, 0.004));
    addInto(out, partial, 0, (0.7 ** (k - 1)) * (k === 1 ? 1 : 0.6));
  }
  const hammer = lowpass(noise(seconds(0.02), makeRng(seed)), 1200);
  multiply(hammer, decayEnv(hammer.length, 0.005));
  addInto(out, hammer, 0, 0.15);
  multiply(out, adsr(n, { a: 0.003, d: 3, s: 1, r: 0.4, gate: lengthSec + 0.3 }));
  lowpass(out, 2600 + 2000 * velocity);
  return scale(out, velocity * 0.6);
}

// Vibraphone: a pure tone plus the bar's higher modes, with the motor's tremolo.
export function vibes(note, lengthSec, { velocity = 0.8, tremolo = 5.2 } = {}) {
  const f = freq(note);
  const n = seconds(Math.max(lengthSec, 0.4) + 2.4);
  const out = new Float32Array(n);
  for (const [ratio, gain, decay] of [[1, 1, 2.2], [3.93, 0.28, 0.5], [9.2, 0.08, 0.12]]) {
    const partial = osc('sine', f * ratio, n);
    multiply(partial, decayEnv(n, decay, 0.0015));
    addInto(out, partial, 0, gain);
  }
  const mallet = bandpass(noise(seconds(0.01), makeRng(7)), f * 4, 2);
  addInto(out, mallet, 0, 0.12);
  for (let i = 0; i < n; i++) out[i] *= 1 - 0.28 * (0.5 + 0.5 * Math.sin(TAU * tremolo * i / SR));
  // Let go of the pedal after the note's length.
  multiply(out, adsr(n, { a: 0.001, d: 10, s: 1, r: 0.7, gate: lengthSec + 0.5 }));
  return scale(out, velocity * 0.7);
}

// A small bell / glockenspiel ping.
export function bell(note, { decay = 1.2, velocity = 0.6 } = {}) {
  const f = freq(note);
  const n = seconds(decay * 4);
  const out = new Float32Array(n);
  for (const [ratio, gain, d] of [[1, 1, decay], [2.76, 0.4, decay * 0.45], [5.4, 0.2, decay * 0.25], [8.93, 0.1, decay * 0.12]]) {
    const p = osc('sine', f * ratio, n);
    multiply(p, decayEnv(n, d, 0.001));
    addInto(out, p, 0, gain);
  }
  return scale(out, velocity * 0.6);
}

// ---------------------------------------------------------------------------
// Synths
// ---------------------------------------------------------------------------

// A wide, slow pad: three slightly detuned saws through a soft filter.
export function pad(note, lengthSec, { attack = 0.9, release = 1.6, cutoff = 1400, detune = 0.006, seed = 1 } = {}) {
  const f = freq(note);
  const n = seconds(lengthSec + release * 1.5);
  const out = new Float32Array(n);
  const rng = makeRng(seed);
  for (const d of [-detune, 0, detune]) {
    addInto(out, osc('saw', f * (1 + d), n, { phase: rng.next() }), 0, 0.33);
  }
  addInto(out, osc('sine', f / 2, n), 0, 0.25);
  lowpass(out, cutoff, 0.8);
  multiply(out, adsr(n, { a: attack, d: 0.5, s: 0.85, r: release, gate: lengthSec, curve: 2 }));
  return out;
}

// A smooth lead synth with a delayed vibrato and portamento from the last note.
export function lead(note, lengthSec, { from = null, glide = 0.05, cutoff = 2600, vibrato = 0.012, shape = 'saw', velocity = 0.8 } = {}) {
  const f = freq(note);
  const f0 = from ? freq(from) : f;
  const n = seconds(lengthSec + 0.3);
  const fAt = (t) => (f + (f0 - f) * Math.exp(-t / glide)) * (1 + vibrato * Math.min(1, Math.max(0, (t - 0.18) / 0.3)) * Math.sin(TAU * 5.4 * t));
  const out = osc(shape, fAt, n);
  addInto(out, osc('sine', (t) => fAt(t) * 0.5, n), 0, 0.35);
  filter(out, 'lowpass', (t) => cutoff * (0.5 + 0.7 * Math.exp(-t / 0.25)), { q: 1.4 });
  multiply(out, adsr(n, { a: 0.02, d: 0.3, s: 0.8, r: 0.18, gate: lengthSec }));
  return scale(out, velocity * 0.6);
}

// A muted-trumpet-ish horn for the noir mood: a buzzy saw shaped by the
// resonances of a mouthpiece and a cup mute.
export function mutedHorn(note, lengthSec, { velocity = 0.7, from = null } = {}) {
  const f = freq(note);
  const f0 = from ? freq(from) : f * 0.97;
  const n = seconds(lengthSec + 0.35);
  const fAt = (t) => (f + (f0 - f) * Math.exp(-t / 0.04)) * (1 + 0.009 * Math.min(1, Math.max(0, (t - 0.25) / 0.4)) * Math.sin(TAU * 5 * t));
  const src = osc('saw', fAt, n);
  const breath = highpass(noise(n, makeRng(77)), 2000);
  addInto(src, breath, 0, 0.04);
  const a = bandpass(Float32Array.from(src), 1100, 2.5);
  const b = bandpass(Float32Array.from(src), 2300, 3);
  const c = lowpass(Float32Array.from(src), 700);
  const out = mixMono([a, 1], [b, 0.5], [c, 0.5]);
  filter(out, 'lowpass', (t) => 1800 + 1600 * Math.min(1, t / 0.08), { q: 0.7 });
  multiply(out, adsr(n, { a: 0.045, d: 0.25, s: 0.85, r: 0.2, gate: lengthSec }));
  return scale(saturate(out, 1.3), velocity);
}

// A nylon-string guitar pluck (Karplus-Strong again, brighter and shorter).
export function nylon(note, lengthSec, { seed = 3, velocity = 0.7 } = {}) {
  const f = freq(note);
  const n = seconds(lengthSec + 0.8);
  const p = Math.max(2, Math.round(SR / f));
  const rng = makeRng(seed);
  const line = new Float32Array(p);
  for (let i = 0; i < p; i++) line[i] = rng.noise();
  lowpass(line, 3500);
  const out = new Float32Array(n);
  let idx = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const v = line[idx];
    line[idx] = 0.5 * (v + last) * 0.994;
    last = v;
    idx = (idx + 1) % p;
    out[i] = v;
  }
  multiply(out, adsr(n, { a: 0.001, d: 2, s: 1, r: 0.15, gate: lengthSec + 0.4 }));
  return scale(out, velocity * 0.8);
}

// A soft flute-ish tone (sine with breath).
export function flute(note, lengthSec, { velocity = 0.6 } = {}) {
  const f = freq(note);
  const n = seconds(lengthSec + 0.3);
  const out = osc('sine', (t) => f * (1 + 0.006 * Math.sin(TAU * 4.8 * t) * Math.min(1, t / 0.3)), n);
  addInto(out, osc('sine', f * 2, n), 0, 0.12);
  const breath = bandpass(noise(n, makeRng(15)), f * 2, 1.5);
  addInto(out, breath, 0, 0.15);
  multiply(out, adsr(n, { a: 0.06, d: 0.2, s: 0.8, r: 0.15, gate: lengthSec }));
  return scale(out, velocity * 0.6);
}

// ---------------------------------------------------------------------------
// Texture
// ---------------------------------------------------------------------------

// The crackle and hiss of an old record.
export function vinyl(lengthSec, { crackles = 9, hiss = 0.012, seed = 99 } = {}) {
  const n = seconds(lengthSec);
  const rng = makeRng(seed);
  const out = highpass(lowpass(noise(n, rng), 5000), 800);
  scale(out, hiss);
  const count = Math.round(lengthSec * crackles);
  for (let k = 0; k < count; k++) {
    const at = rng.int(0, n - 200);
    const size = rng.range(0.05, 0.35) * (rng.chance(0.08) ? 2.2 : 1);
    const len = rng.int(8, 60);
    for (let i = 0; i < len; i++) out[at + i] += size * rng.noise() * Math.exp(-i / (len / 4));
  }
  return highpass(out, 300);
}

// Turns a list of note names into chords: chord('F3 Ab3 C4 Eb4 G4').
export const chord = (s) => s.trim().split(/\s+/);
