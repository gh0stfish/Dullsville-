// Sound effects and ambience loops (brief section 12).

import {
  SR, seconds, Stereo, crossfadeLoop, osc, noise, pinkNoise, brownNoise, adsr, decayEnv, multiply, scale, addInto, mixMono,
  filter, lowpass, highpass, bandpass, saturate, reverb, foldTail, edgeFade, trimEnd, makeRng, freq,
} from './dsp.mjs';
import * as I from './instruments.mjs';

const TAU = Math.PI * 2;

// Wraps a mono sound as stereo (optionally with a touch of room).
function mono(buf, { room = 0, pan = 0 } = {}) {
  const s = new Stereo(buf.length + (room ? seconds(1.2) : 0));
  s.add(buf, 0, 1, pan);
  if (room) s.addStereo(reverb(s, { room: 0.5, damp: 0.7 }), room);
  return s;
}
const finish = (s, peak = 0.8) => edgeFade(trimEnd(s)).normalize(peak);

// A burst of filtered noise: the building block of most handling sounds.
function burst(lengthSec, { band = 2000, q = 0.8, decay = 0.05, attack = 0.001, seed = 1, hp = 80 } = {}) {
  const n = seconds(lengthSec);
  const out = highpass(bandpass(noise(n, makeRng(seed)), band, q), hp);
  return multiply(out, decayEnv(n, decay, attack));
}

// Crinkly paper / cardboard: lots of tiny crackles under a soft hiss.
function crinkle(lengthSec, { density = 300, band = 3000, seed = 1, envelope = null } = {}) {
  const n = seconds(lengthSec);
  const rng = makeRng(seed);
  const out = new Float32Array(n);
  const count = Math.round(lengthSec * density);
  for (let k = 0; k < count; k++) {
    const at = rng.int(0, n - 400);
    const len = rng.int(20, 300);
    const amp = rng.range(0.1, 1) ** 2;
    for (let i = 0; i < len; i++) out[at + i] += amp * rng.noise() * Math.exp(-i / (len / 5));
  }
  addInto(out, noise(n, rng), 0, 0.05);
  bandpass(out, band, 0.7);
  if (envelope) multiply(out, envelope(n));
  return out;
}

// ---------------------------------------------------------------------------
// Footsteps: three surfaces, three variations each
// ---------------------------------------------------------------------------

function step(surface, seed) {
  const rng = makeRng(seed);
  if (surface === 'tile') {
    // Hard shoe on shop lino: a short tap and a tiny low thud.
    const tap = burst(0.08, { band: rng.range(2200, 3200), q: 1.2, decay: 0.012, seed });
    const thud = osc('sine', (t) => 140 * (1 + Math.exp(-t / 0.01)), seconds(0.08));
    multiply(thud, decayEnv(thud.length, 0.018));
    return finish(mono(mixMono([tap, 0.9], [thud, 0.6]), { room: 0.15 }), 0.7);
  }
  if (surface === 'pavement') {
    // Grit underfoot: a rough scuff with a few grains.
    const scuff = burst(0.12, { band: rng.range(1100, 1700), q: 0.6, decay: 0.03, attack: 0.004, seed });
    const grit = crinkle(0.09, { density: 260, band: 4000, seed: seed + 9, envelope: (n) => decayEnv(n, 0.03) });
    const thud = osc('sine', 90, seconds(0.08));
    multiply(thud, decayEnv(thud.length, 0.02));
    return finish(mono(mixMono([scuff, 0.9], [grit, 0.5], [thud, 0.5])), 0.7);
  }
  // Wooden floor: a hollow knock.
  const knock = burst(0.12, { band: rng.range(380, 520), q: 2.5, decay: 0.03, seed });
  const thud = osc('sine', (t) => 110 * (1 + 0.4 * Math.exp(-t / 0.01)), seconds(0.12));
  multiply(thud, decayEnv(thud.length, 0.035));
  const click = burst(0.03, { band: 3000, decay: 0.004, seed: seed + 3 });
  return finish(mono(mixMono([knock, 1], [thud, 0.8], [click, 0.25]), { room: 0.12 }), 0.7);
}

// ---------------------------------------------------------------------------
// One-shot effects
// ---------------------------------------------------------------------------

function blip(f, type, length = 0.045) {
  const n = seconds(length);
  const out = osc(type, f, n);
  multiply(out, adsr(n, { a: 0.002, d: 0.02, s: 0.4, r: 0.01 }));
  lowpass(out, 4000);
  return finish(mono(out), 0.6);
}

function chime(notes, { gap = 0.12, decay = 1, room = 0.3 } = {}) {
  const s = new Stereo(seconds(gap * notes.length + decay * 4));
  notes.forEach((n, i) => s.add(I.bell(n, { decay, velocity: 0.8 }), seconds(i * gap), 1, 0));
  s.addStereo(reverb(s, { room: 0.6, damp: 0.5 }), room);
  return finish(s, 0.7);
}

function doorOpen(seed = 1) {
  // A latch click, the hinge creak, and air.
  const latch = burst(0.05, { band: 2500, q: 2, decay: 0.006, seed });
  const n = seconds(0.6);
  const creak = osc('saw', (t) => 180 + 140 * Math.sin(t * 9) + 40 * Math.sin(t * 31), n);
  bandpass(creak, 900, 4);
  multiply(creak, adsr(n, { a: 0.08, d: 0.2, s: 0.4, r: 0.2, gate: 0.4 }));
  const air = lowpass(pinkNoise(n), 500);
  multiply(air, adsr(n, { a: 0.1, d: 0.2, s: 0.5, r: 0.2, gate: 0.35 }));
  const out = mixMono([latch, 0.8], [creak, 0.18], [air, 0.5]);
  return finish(mono(out, { room: 0.25 }), 0.7);
}

function doorClose(seed = 2) {
  const n = seconds(0.5);
  const thump = osc('sine', (t) => 85 * (1 + 0.5 * Math.exp(-t / 0.02)), n);
  multiply(thump, decayEnv(n, 0.08));
  const wood = burst(0.2, { band: 350, q: 1.5, decay: 0.05, seed });
  const latch = burst(0.05, { band: 3000, q: 2, decay: 0.006, seed: seed + 1 });
  const out = mixMono([thump, 1], [wood, 0.8]);
  addInto(out, latch, seconds(0.05), 0.5);
  return finish(mono(saturate(out, 1.5), { room: 0.3 }), 0.8);
}

function register() {
  // Key clicks, then the drawer: a bell "ding" and a sliding rattle.
  const s = new Stereo(seconds(1.6));
  [0, 0.09, 0.17].forEach((t, i) => s.add(burst(0.04, { band: 2800, q: 2, decay: 0.005, seed: i + 1 }), seconds(t), 0.7));
  s.add(I.bell('C7', { decay: 0.7, velocity: 0.8 }), seconds(0.3), 0.6, 0.2);
  const slide = burst(0.35, { band: 1500, q: 0.6, decay: 0.12, attack: 0.03, seed: 7 });
  s.add(slide, seconds(0.32), 0.5);
  const clunk = osc('sine', 120, seconds(0.12)); multiply(clunk, decayEnv(clunk.length, 0.03));
  s.add(clunk, seconds(0.6), 0.6);
  // Coins.
  for (let k = 0; k < 3; k++) s.add(I.bell(['E7', 'G7', 'D7'][k], { decay: 0.12, velocity: 0.4 }), seconds(0.75 + k * 0.06), 0.4, 0.3);
  s.addStereo(reverb(s, { room: 0.4, damp: 0.6 }), 0.15);
  return finish(s, 0.75);
}

function cardboard(lengthSec, seed, { band = 900 } = {}) {
  const body = crinkle(lengthSec, { density: 120, band, seed, envelope: (n) => adsr(n, { a: 0.01, d: lengthSec * 0.4, s: 0.4, r: lengthSec * 0.3 }) });
  const thump = osc('sine', 150, seconds(0.1)); multiply(thump, decayEnv(thump.length, 0.03));
  const out = mixMono([body, 1]);
  addInto(out, thump, 0, 0.5);
  return out;
}

function boxOpen() {
  // Flaps pulled up one at a time, then the inner bag crackles.
  const s = new Stereo(seconds(2));
  s.add(cardboard(0.25, 3), 0, 0.8, -0.2);
  s.add(cardboard(0.3, 4, { band: 1200 }), seconds(0.3), 0.9, 0.2);
  // A strip of glue tearing.
  const tear = crinkle(0.25, { density: 900, band: 2500, seed: 11, envelope: (n) => adsr(n, { a: 0.02, d: 0.2, s: 0.6, r: 0.05 }) });
  s.add(tear, seconds(0.55), 0.6);
  s.add(crinkle(0.6, { density: 400, band: 4500, seed: 12, envelope: (n) => adsr(n, { a: 0.05, d: 0.3, s: 0.3, r: 0.2 }) }), seconds(0.95), 0.5, 0.1);
  return finish(s, 0.75);
}

function paper(lengthSec = 0.45, seed = 5) {
  const out = crinkle(lengthSec, { density: 500, band: 5000, seed, envelope: (n) => adsr(n, { a: 0.03, d: lengthSec * 0.5, s: 0.3, r: lengthSec * 0.3 }) });
  const swish = burst(lengthSec, { band: 3000, q: 0.5, decay: lengthSec / 2, attack: lengthSec / 3, seed: seed + 1 });
  return finish(mono(mixMono([out, 1], [swish, 0.6]), { room: 0.1 }), 0.6);
}

function ticketSlide() {
  // A stiff card sliding out, then a crisp "tick" as it's flicked.
  const n = seconds(0.5);
  const slide = highpass(bandpass(noise(n, makeRng(9)), 6000, 0.7), 2500);
  multiply(slide, adsr(n, { a: 0.15, d: 0.2, s: 0.4, r: 0.1, gate: 0.35 }));
  const flick = burst(0.05, { band: 4200, q: 2, decay: 0.004, seed: 10 });
  const out = mixMono([slide, 0.7]);
  addInto(out, flick, seconds(0.42), 0.9);
  return finish(mono(out, { room: 0.15 }), 0.6);
}

function cctvRewind() {
  // A tape motor winding up and whirring, with squeaky tape.
  const n = seconds(1.2);
  const motor = osc('saw', (t) => 120 + 900 * Math.min(1, t / 0.4), n);
  lowpass(motor, 2500);
  const squeal = osc('sine', (t) => 2400 + 800 * Math.sin(t * 13), n);
  const hiss = highpass(noise(n, makeRng(4)), 3000);
  const out = mixMono([motor, 0.2], [squeal, 0.05], [hiss, 0.15]);
  multiply(out, adsr(n, { a: 0.1, d: 0.2, s: 0.8, r: 0.15, gate: 1.0 }));
  return finish(mono(out), 0.55);
}

function cctvStatic() {
  const n = seconds(0.35);
  const out = noise(n, makeRng(3));
  const crackle = crinkle(0.35, { density: 2000, band: 6000, seed: 2 });
  addInto(out, crackle, 0, 1);
  const hum = osc('square', 60, n);
  addInto(out, lowpass(hum, 400), 0, 0.1);
  bandpass(out, 3000, 0.4);
  multiply(out, adsr(n, { a: 0.002, d: 0.1, s: 0.5, r: 0.08, gate: 0.25 }));
  return finish(mono(out), 0.5);
}

function button() {
  // A chunky plastic button.
  const click = burst(0.04, { band: 1800, q: 1.5, decay: 0.006, seed: 21 });
  const clack = burst(0.04, { band: 900, q: 2, decay: 0.01, seed: 22 });
  const out = mixMono([click, 0.8]);
  addInto(out, clack, seconds(0.035), 0.7);
  return finish(mono(out), 0.6);
}

function heartbeat() {
  // Lub-dub, lub-dub... felt more than heard.
  const s = new Stereo(seconds(3.2));
  const beat = (gain) => {
    const n = seconds(0.25);
    const o = osc('sine', (t) => 48 + 30 * Math.exp(-t / 0.03), n);
    multiply(o, decayEnv(n, 0.06, 0.004));
    return scale(saturate(o, 2), gain);
  };
  for (const [t, g] of [[0, 1], [0.28, 0.7], [1.15, 0.9], [1.43, 0.6], [2.3, 0.6], [2.58, 0.4]]) s.add(beat(g), seconds(t), 1);
  s.apply((ch) => lowpass(ch, 300));
  return finish(s, 0.95);
}

function lowTone() {
  // One long, low note with a slow beat in it: dread.
  const n = seconds(6);
  const out = mixMono(
    [osc('sine', freq('F1'), n), 1], [osc('sine', freq('F1') * 1.004, n), 0.8],
    [osc('sine', freq('F2'), n), 0.35], [osc('triangle', freq('C3'), n), 0.05],
  );
  const air = lowpass(brownNoise(n), 200);
  addInto(out, air, 0, 0.2);
  multiply(out, adsr(n, { a: 0.4, d: 1, s: 0.75, r: 2, gate: 3.5, curve: 2 }));
  const s = mono(saturate(out, 1.3));
  s.addStereo(reverb(s, { room: 0.9, damp: 0.6 }), 0.5);
  return finish(s, 0.9);
}

function flash() {
  // A reverse whoosh that sucks in, a high ring, then gone.
  const n = seconds(1.6);
  const whoosh = filter(noise(n, makeRng(31)), 'bandpass', (t) => 300 + 5000 * (t / 1.6) ** 2, { q: 1.2 });
  for (let i = 0; i < n; i++) whoosh[i] *= (i / n) ** 2.5 * (i > n * 0.94 ? (n - i) / (n * 0.06) : 1);
  const ring = osc('sine', 3520, n);
  multiply(ring, (() => { const e = new Float32Array(n); for (let i = 0; i < n; i++) e[i] = Math.max(0, (i / n - 0.5) * 2) ** 2 * 0.08; return e; })());
  const s = mono(mixMono([whoosh, 1], [ring, 1]));
  s.addStereo(reverb(s, { room: 0.85, damp: 0.3 }), 0.6);
  return finish(s, 0.7);
}

function whoosh(lengthSec = 0.5, seed = 3) {
  const n = seconds(lengthSec);
  const out = filter(pinkNoise(n, makeRng(seed)), 'bandpass', (t) => 400 + 2400 * Math.sin(Math.PI * t / lengthSec), { q: 0.9 });
  multiply(out, adsr(n, { a: lengthSec * 0.45, d: lengthSec * 0.2, s: 0.4, r: lengthSec * 0.3 }));
  return finish(mono(out), 0.5);
}

function lampFlicker() {
  // Electrical buzz cutting in and out.
  const n = seconds(0.7);
  const buzz = osc('saw', 100, n);
  addInto(buzz, osc('square', 200, n), 0, 0.3);
  bandpass(buzz, 1200, 0.8);
  const gate = new Float32Array(n);
  const rng = makeRng(8);
  let on = true, next = 0;
  for (let i = 0; i < n; i++) { if (i >= next) { on = !on; next = i + seconds(rng.range(0.02, 0.12)); } gate[i] = on ? 1 : 0.05; }
  lowpass(gate, 200);
  multiply(buzz, gate);
  const ticks = crinkle(0.7, { density: 60, band: 3000, seed: 3 });
  return finish(mono(mixMono([buzz, 0.4], [ticks, 0.6])), 0.45);
}

function carPass() {
  // Tyres and engine rising and falling as a car drives past.
  const len = 3;
  const n = seconds(len);
  const tyres = lowpass(pinkNoise(n, makeRng(5)), 1800);
  const engine = osc('saw', (t) => 55 + 10 * Math.exp(-((t - 1.5) ** 2)), n);
  lowpass(engine, 300);
  const out = mixMono([tyres, 1], [engine, 0.25]);
  for (let i = 0; i < n; i++) { const t = i / SR; out[i] *= Math.exp(-((t - 1.5) ** 2) / 0.35); }
  // Mono: the game moves it from one side to the other with the car.
  return finish(mono(out), 0.6);
}

// The one train a day: a two-blast horn (a soft three-note chord), far off.
function trainHorn() {
  const len = 3.2;
  const n = seconds(len);
  const out = new Float32Array(n);
  const blast = (start, dur) => {
    const m = seconds(dur);
    for (const [note, gain] of [['C4', 0.5], ['F4', 0.4], ['Ab4', 0.35]]) {
      const tone = osc('saw', freq(note) * (1 + 0.002 * Math.sin(start * 7)), m);
      lowpass(tone, 1400);
      addInto(out, multiply(tone, adsr(m, { a: 0.06, d: 0.1, s: 0.85, r: 0.25 })), seconds(start), gain);
    }
  };
  blast(0, 0.9);
  blast(1.15, 1.5);
  saturate(out, 1.6);
  return finish(mono(out, { room: 0.6 }), 0.5);
}

// The clock on the square striking: a big, slow bell.
function clockBell() {
  const s = new Stereo(seconds(5));
  s.add(I.bell('F3', { decay: 3, velocity: 0.9 }), 0, 1, 0);
  s.add(I.bell('C5', { decay: 2, velocity: 0.5 }), 0, 0.35, 0.1);
  s.addStereo(reverb(s, { room: 0.85, damp: 0.4 }), 0.6);
  return finish(s, 0.55);
}

function splash() {
  // The studio sting: a soft glassy chord, rising.
  const s = new Stereo(seconds(4));
  ['F5', 'C6', 'G6', 'Ab6'].forEach((n, i) => s.add(I.bell(n, { decay: 1.4, velocity: 0.7 }), seconds(i * 0.09), 0.6, (i - 1.5) * 0.4));
  s.add(I.pad('F4', 1.2, { attack: 0.05, release: 1.5, cutoff: 1800 }), 0, 0.15);
  s.addStereo(reverb(s, { room: 0.9, damp: 0.3 }), 0.7);
  return finish(s, 0.6);
}

function notebook() {
  // Cover flipped open: a soft leathery thump and a page.
  const thump = burst(0.15, { band: 500, q: 1, decay: 0.03, seed: 41 });
  const page = crinkle(0.25, { density: 300, band: 4000, seed: 42, envelope: (n) => adsr(n, { a: 0.04, d: 0.1, s: 0.3, r: 0.08 }) });
  const out = mixMono([thump, 0.9]);
  addInto(out, page, seconds(0.04), 0.6);
  return finish(mono(out), 0.55);
}

function pageTurn() {
  const n = seconds(0.3);
  const swish = filter(noise(n, makeRng(51)), 'bandpass', (t) => 1500 + 5000 * t / 0.3, { q: 0.6 });
  multiply(swish, adsr(n, { a: 0.08, d: 0.1, s: 0.3, r: 0.08 }));
  const out = mixMono([swish, 0.7], [crinkle(0.3, { density: 200, band: 5000, seed: 52 }), 0.3]);
  return finish(mono(out), 0.45);
}

function shelf() {
  // Packets slid into line.
  const s = new Stereo(seconds(0.6));
  s.add(cardboard(0.15, 61, { band: 1500 }), 0, 0.8, -0.1);
  s.add(cardboard(0.12, 62, { band: 1100 }), seconds(0.16), 0.7, 0.1);
  s.add(burst(0.06, { band: 700, q: 2, decay: 0.012, seed: 63 }), seconds(0.3), 0.6);
  return finish(s, 0.6);
}

function boxPickup() {
  const s = new Stereo(seconds(0.6));
  s.add(cardboard(0.2, 71, { band: 1200 }), 0, 0.8);
  // Cereal shifting inside.
  s.add(crinkle(0.35, { density: 900, band: 2500, seed: 72, envelope: (n) => adsr(n, { a: 0.05, d: 0.2, s: 0.2, r: 0.1 }) }), seconds(0.08), 0.5);
  return finish(s, 0.6);
}

// --- Closing time ---------------------------------------------------------

// One wet sweep of a mop across the floor: a slosh, then a drag.
function mop(seed = 61) {
  const s = new Stereo(seconds(0.9));
  const slosh = burst(0.25, { band: 700, q: 0.7, decay: 0.08, attack: 0.01, seed });
  const drag = burst(0.55, { band: 1400, q: 0.5, decay: 0.25, attack: 0.08, seed: seed + 1 });
  s.add(slosh, 0, 0.8);
  s.add(drag, seconds(0.12), 0.6);
  for (let k = 0; k < 6; k++) s.add(burst(0.03, { band: 3500, q: 3, decay: 0.006, seed: seed + 3 + k }), seconds(0.05 + k * 0.04), 0.15);   // drips
  return finish(s, 0.55);
}

// Counting the till: coins tipped into a hand and stacked, a few at a time.
function coins() {
  const s = new Stereo(seconds(1.5));
  const notes = ['E7', 'G7', 'D7', 'A7', 'F7', 'C7', 'E7', 'B6'];
  notes.forEach((n, i) => s.add(I.bell(n, { decay: 0.1 + (i % 3) * 0.03, velocity: 0.35 + (i % 2) * 0.15 }), seconds(i * 0.07 + (i > 4 ? 0.25 : 0)), 0.5, ((i % 3) - 1) * 0.3));
  s.add(burst(0.08, { band: 2200, q: 1, decay: 0.02, seed: 71 }), seconds(0.62), 0.4);   // the stack set down
  s.addStereo(reverb(s, { room: 0.3, damp: 0.6 }), 0.12);
  return finish(s, 0.55);
}

// Venetian blinds let down: a fast rattle of slats, then the bottom bar.
function blinds() {
  const n = seconds(1.1);
  const out = new Float32Array(n);
  const rng = makeRng(81);
  for (let k = 0; k < 26; k++) {
    const at = seconds(0.03 + k * 0.024 + rng.range(0, 0.006));
    const click = burst(0.025, { band: 2600 + rng.range(-500, 500), q: 2.5, decay: 0.004, seed: 82 + k });
    addInto(out, click, at, 0.5 + rng.range(0, 0.4));
  }
  addInto(out, burst(0.12, { band: 600, q: 1.2, decay: 0.03, seed: 120 }), seconds(0.68), 1);
  return finish(mono(out, { room: 0.25 }), 0.6);
}

// The coffee machine switched off: two falling beeps and a last hiss of steam.
function coffeeOff() {
  const s = new Stereo(seconds(1.6));
  s.add(multiply(osc('square', 1320, seconds(0.08)), adsr(seconds(0.08), { a: 0.002, d: 0.02, s: 0.5, r: 0.02 })), 0, 0.15);
  s.add(multiply(osc('square', 880, seconds(0.14)), adsr(seconds(0.14), { a: 0.002, d: 0.03, s: 0.5, r: 0.04 })), seconds(0.12), 0.15);
  const hiss = highpass(noise(seconds(0.9), makeRng(91)), 3000);
  multiply(hiss, adsr(hiss.length, { a: 0.05, d: 0.3, s: 0.3, r: 0.4 }));
  s.add(hiss, seconds(0.3), 0.35);
  s.addStereo(reverb(s, { room: 0.4, damp: 0.6 }), 0.15);
  return finish(s, 0.5);
}

// A big light switch: a sharp click and the tubes' hum dying away.
function lightSwitch() {
  const n = seconds(1.4);
  const out = new Float32Array(n);
  addInto(out, burst(0.04, { band: 3000, q: 1.5, decay: 0.004, seed: 101 }), 0, 1);
  addInto(out, burst(0.06, { band: 800, q: 1, decay: 0.012, seed: 102 }), seconds(0.008), 0.6);
  const hum = osc('saw', 100, n);
  lowpass(hum, 600);
  for (let i = 0; i < n; i++) { const t = i / SR; hum[i] *= t < 0.02 ? 0 : 0.12 * Math.exp(-(t - 0.02) * 4); }
  addInto(out, hum, 0, 1);
  return finish(mono(out, { room: 0.35 }), 0.7);
}

function storeChime() {
  // The ding-dong over the shop door.
  const s = new Stereo(seconds(2.5));
  s.add(I.bell('E6', { decay: 0.9, velocity: 0.8 }), 0, 0.8, -0.2);
  s.add(I.bell('C6', { decay: 1.1, velocity: 0.8 }), seconds(0.32), 0.8, 0.2);
  s.addStereo(reverb(s, { room: 0.6, damp: 0.5 }), 0.3);
  return finish(s, 0.6);
}

// ---------------------------------------------------------------------------
// Chapter 1: the train
// ---------------------------------------------------------------------------

// The station announcement's chime: three falling notes through a small,
// boxy loudspeaker.
function paChime() {
  const s = new Stereo(seconds(3.2));
  [['E5', 0], ['C5', 0.42], ['G4', 0.84]].forEach(([n, at]) => s.add(I.bell(n, { decay: 1.1, velocity: 0.7 }), seconds(at), 1, 0));
  s.apply((ch) => { highpass(ch, 380, 0.8); lowpass(ch, 3200, 0.9); saturate(ch, 1.4); });
  s.addStereo(reverb(s, { room: 0.55, damp: 0.6 }), 0.35);
  return finish(s, 0.6);
}

// Brakes: a long metal squeal that wobbles and fades, the rumble dying away,
// and a sigh of air as the train comes to rest.
function trainBrake() {
  const len = 4.2;
  const n = seconds(len);
  const squeal = osc('sine', (t) => 2150 + 60 * Math.sin(t * 23) + 25 * Math.sin(t * 61) - 90 * t, n);
  const squeal2 = osc('sine', (t) => 3240 + 40 * Math.sin(t * 17), n);
  const metal = mixMono([squeal, 1], [squeal2, 0.35]);
  multiply(metal, adsr(n, { a: 0.6, d: 0.4, s: 0.7, r: 0.9, gate: 3.1, curve: 2 }));
  for (let i = 0; i < n; i++) metal[i] *= 0.75 + 0.25 * Math.sin((i / SR) * 9.3);
  const rumble = lowpass(brownNoise(n, makeRng(41)), 180);
  for (let i = 0; i < n; i++) rumble[i] *= Math.max(0, 1 - (i / SR) / 3.4);
  const air = highpass(noise(seconds(1.1), makeRng(42)), 2500);
  multiply(air, adsr(air.length, { a: 0.02, d: 0.3, s: 0.5, r: 0.6, gate: 0.4 }));
  const out = mixMono([metal, 0.16], [rumble, 0.9]);
  addInto(out, air, seconds(3.2), 0.25);
  return finish(mono(out, { room: 0.35 }), 0.6);
}

// The sliding door: a hiss of air, then the panel rolling along its runner.
function trainDoor() {
  const hiss = highpass(noise(seconds(0.5), makeRng(51)), 1800);
  multiply(hiss, adsr(hiss.length, { a: 0.01, d: 0.15, s: 0.4, r: 0.2, gate: 0.25 }));
  const n = seconds(0.6);
  const roll = bandpass(pinkNoise(n, makeRng(52)), 700, 1.5);
  multiply(roll, adsr(n, { a: 0.05, d: 0.2, s: 0.7, r: 0.15, gate: 0.4 }));
  const thunk = burst(0.12, { band: 260, q: 1.4, decay: 0.03, seed: 53 });
  const out = new Float32Array(seconds(1.1));
  addInto(out, hiss, 0, 0.5);
  addInto(out, roll, seconds(0.15), 0.6);
  addInto(out, thunk, seconds(0.72), 0.9);
  return finish(mono(out, { room: 0.25 }), 0.7);
}


// ---------------------------------------------------------------------------
// Chapter 1, sequence 2: the motel
// ---------------------------------------------------------------------------

// Three knuckle knocks on a hollow motel door.
function knock() {
  const s = new Stereo(seconds(1.6));
  [0, 0.22, 0.44].forEach((t, i) => {
    const n = seconds(0.18);
    const body = osc('sine', (tt) => 120 * (1 + 0.6 * Math.exp(-tt / 0.01)), n);
    multiply(body, decayEnv(n, 0.04, 0.001));
    const rap = burst(0.06, { band: 1400, q: 1.2, decay: 0.01, seed: 130 + i });
    s.add(mixMono([body, 1], [rap, 0.5]), seconds(t), 0.9 - i * 0.05, -0.1);
  });
  s.addStereo(reverb(s, { room: 0.4, damp: 0.6 }), 0.2);
  return finish(s, 0.75);
}

// A big breaker switch: a stiff lever, then a heavy clunk.
function breaker() {
  const n = seconds(0.5);
  const out = new Float32Array(n);
  addInto(out, burst(0.05, { band: 2200, q: 1.5, decay: 0.008, seed: 141 }), 0, 0.6);
  const clunk = osc('sine', (t) => 90 * (1 + Math.exp(-t / 0.008)), seconds(0.2));
  multiply(clunk, decayEnv(clunk.length, 0.05, 0.001));
  addInto(out, clunk, seconds(0.04), 1);
  addInto(out, burst(0.1, { band: 700, q: 1, decay: 0.03, seed: 142 }), seconds(0.04), 0.7);
  return finish(mono(out, { room: 0.3 }), 0.75);
}

// A short circuit: a crackling zap that dies away.
function spark() {
  const n = seconds(0.6);
  const out = crinkle(0.6, { density: 900, band: 4500, seed: 151, envelope: (m) => decayEnv(m, 0.12, 0.001) });
  const zap = osc('saw', (t) => 180 + 60 * Math.sin(t * 300), n);
  bandpass(zap, 2400, 1);
  multiply(zap, decayEnv(n, 0.08, 0.001));
  addInto(out, zap, 0, 0.5);
  return finish(mono(out, { room: 0.2 }), 0.7);
}

// The receptionist's phone game: tinny little battle bleeps...
function phoneBleeps() {
  const s = new Stereo(seconds(1.4));
  const notes = [880, 1320, 990, 1480, 660, 1760, 1175, 1568];
  notes.forEach((f, i) => {
    const b = osc('square', f, seconds(0.05));
    multiply(b, decayEnv(b.length, 0.03, 0.001));
    s.add(highpass(b, 900), seconds(i * 0.15 + (i % 3) * 0.02), 0.25, 0.2);
  });
  return finish(s, 0.4);
}
// ...and losing: a sad descending wah-wah.
function phoneLose() {
  const s = new Stereo(seconds(1.6));
  [660, 620, 580, 440].forEach((f, i) => {
    const len = i === 3 ? 0.6 : 0.22;
    const b = osc('square', (t) => f * (1 - (i === 3 ? 0.08 * t : 0)), seconds(len));
    multiply(b, adsr(b.length, { a: 0.01, d: 0.05, s: 0.7, r: 0.05 }));
    s.add(highpass(b, 700), seconds(i * 0.26), 0.25, 0.2);
  });
  return finish(s, 0.4);
}

// A key ring handed over: small metal jingles.
function keyJingle() {
  const s = new Stereo(seconds(1.0));
  const rng = makeRng(161);
  for (let k = 0; k < 9; k++) {
    s.add(I.bell(rng.pick(['C7', 'E7', 'G7', 'A7', 'D7']), { decay: 0.06, velocity: rng.range(0.15, 0.4) }), seconds(rng.range(0, 0.35)), 0.4, rng.range(-0.3, 0.3));
  }
  s.add(burst(0.06, { band: 1600, q: 1, decay: 0.02, seed: 162 }), seconds(0.4), 0.4);   // set down on the counter
  return finish(s, 0.5);
}

// Fast typing on an old keyboard.
function typing() {
  const n = seconds(1.3);
  const out = new Float32Array(n);
  const rng = makeRng(171);
  let t = 0.02;
  while (t < 1.2) {
    addInto(out, burst(0.03, { band: rng.range(1800, 3000), q: 2, decay: 0.005, seed: Math.round(t * 1000) }), seconds(t), rng.range(0.5, 1));
    t += rng.range(0.06, 0.13);
  }
  return finish(mono(out, { room: 0.15 }), 0.55);
}

// A screwdriver turning a terminal screw: squeaky little ratchets.
function screwdriver() {
  const n = seconds(1.2);
  const out = new Float32Array(n);
  for (let k = 0; k < 6; k++) {
    const m = seconds(0.12);
    const squeak = osc('saw', (t) => 1500 + 900 * t / 0.12, m);
    bandpass(squeak, 2500, 3);
    multiply(squeak, adsr(m, { a: 0.02, d: 0.04, s: 0.5, r: 0.03 }));
    addInto(out, squeak, seconds(k * 0.18), 0.4);
    addInto(out, burst(0.02, { band: 3500, q: 2, decay: 0.004, seed: 180 + k }), seconds(k * 0.18 + 0.12), 0.5);
  }
  return finish(mono(out, { room: 0.15 }), 0.55);
}

export const SFX = {
  ui_move: () => blip(880, 'triangle', 0.04),
  ui_select: () => chime(['C6', 'G6'], { gap: 0.06, decay: 0.25, room: 0.2 }),
  ui_back: () => chime(['G5', 'C5'], { gap: 0.06, decay: 0.2, room: 0.15 }),
  ui_toggle: () => blip(660, 'square', 0.03),
  blip: () => blip(540, 'square', 0.035),
  blip_thought: () => blip(330, 'triangle', 0.05),
  interact: () => chime(['A5'], { decay: 0.15, room: 0.1 }),
  advance: () => blip(440, 'triangle', 0.04),
  toast: () => chime(['E6', 'B6'], { gap: 0.08, decay: 0.35, room: 0.25 }),
  notebook_open: notebook,
  page_turn: pageTurn,
  transition: () => whoosh(0.55),
  step_tile_0: () => step('tile', 1), step_tile_1: () => step('tile', 2), step_tile_2: () => step('tile', 3),
  step_pavement_0: () => step('pavement', 4), step_pavement_1: () => step('pavement', 5), step_pavement_2: () => step('pavement', 6),
  step_wood_0: () => step('wood', 7), step_wood_1: () => step('wood', 8), step_wood_2: () => step('wood', 9),
  door_open: () => doorOpen(),
  door_close: () => doorClose(),
  door_chime: storeChime,
  register,
  shelf,
  box_pickup: boxPickup,
  box_open: boxOpen,
  paper: () => paper(),
  ticket: ticketSlide,
  cctv_click: button,
  cctv_rewind: cctvRewind,
  cctv_static: cctvStatic,
  cctv_mark: () => chime(['A6', 'A6'], { gap: 0.11, decay: 0.08, room: 0 }),
  heartbeat,
  low_tone: lowTone,
  flash,
  lamp_flicker: lampFlicker,
  car_pass: carPass,
  splash_chime: splash,
  train_horn: trainHorn,
  mop: () => mop(),
  coins,
  blinds,
  coffee_off: coffeeOff,
  light_switch: lightSwitch,
  clock_bell: clockBell,
  pa_chime: paChime,
  train_brake: trainBrake,
  train_door: trainDoor,
  // Chapter 1: the motel
  knock,
  breaker,
  spark,
  phone_bleeps: phoneBleeps,
  phone_lose: phoneLose,
  key_jingle: keyJingle,
  typing,
  screwdriver,
};

// ---------------------------------------------------------------------------
// Ambience loops
// ---------------------------------------------------------------------------

// A crowd murmur made from "voices": buzzy tones shaped into vowel sounds,
// syllable by syllable, far away and blurred together.
function murmur(lengthSec, { voices = 6, seed = 1, level = 1 } = {}) {
  const n = seconds(lengthSec);
  const out = new Float32Array(n);
  const rng = makeRng(seed);
  const VOWELS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [440, 1020], [300, 870], [660, 1720]];
  for (let v = 0; v < voices; v++) {
    const pitch = rng.range(95, 230);
    const voice = new Float32Array(n);
    let t = rng.range(0, 2);
    while (t < lengthSec - 0.5) {
      // A phrase of a few syllables, then a pause.
      const syllables = rng.int(3, 9);
      for (let k = 0; k < syllables && t < lengthSec - 0.5; k++) {
        const len = rng.range(0.1, 0.24);
        const sn = seconds(len);
        const [f1, f2] = rng.pick(VOWELS);
        const p0 = pitch * rng.range(0.9, 1.15);
        const src = osc('saw', (tt) => p0 * (1 - 0.1 * tt / len), sn);
        const a = bandpass(Float32Array.from(src), f1, 5);
        const b = bandpass(Float32Array.from(src), f2, 6);
        const syl = mixMono([a, 1], [b, 0.6]);
        multiply(syl, adsr(sn, { a: 0.03, d: 0.05, s: 0.8, r: 0.05 }));
        addInto(voice, syl, seconds(t), rng.range(0.5, 1));
        t += len * rng.range(0.9, 1.1);
      }
      t += rng.range(0.4, 2.2);
    }
    addInto(out, voice, 0, level / voices);
  }
  return lowpass(out, 1500);
}

function storeAmbience() {
  const len = 30;
  const loop = seconds(len);
  const n = loop + seconds(3);   // made longer, then cross-faded into a seamless loop
  const s = new Stereo(n);
  // Fridges humming (mains hum and its harmonics, plus a compressor's whirr).
  const hum = mixMono([osc('sine', 50, n), 0.5], [osc('sine', 100, n), 0.35], [osc('sine', 150, n), 0.12]);
  const whirr = lowpass(brownNoise(n, makeRng(3)), 300);
  s.add(hum, 0, 0.12, -0.5);
  s.add(whirr, 0, 0.25, 0.4);
  // Fluorescent tubes buzzing.
  const buzz = bandpass(osc('saw', 120, n), 3000, 2);
  s.add(buzz, 0, 0.01, 0.6);
  // The room: air and a soft murmur of other shoppers.
  s.add(lowpass(pinkNoise(n, makeRng(5)), 1200), 0, 0.05, 0);
  s.add(murmur(len, { voices: 5, seed: 7 }), 0, 0.28, -0.3);
  s.add(murmur(len, { voices: 4, seed: 8 }), 0, 0.22, 0.4);
  // The odd trolley rattle and basket clink.
  const rng = makeRng(17);
  for (let k = 0; k < 4; k++) {
    const at = rng.range(1, len - 3);
    s.add(crinkle(1.2, { density: 120, band: 2000, seed: 30 + k, envelope: (m) => adsr(m, { a: 0.3, d: 0.4, s: 0.5, r: 0.4 }) }), seconds(at), 0.15, rng.range(-0.8, 0.8));
  }
  s.addStereo(reverb(s, { room: 0.6, damp: 0.6 }), 0.3);
  return crossfadeLoop(s, loop).normalize(0.55);
}

function streetAmbience() {
  const len = 40;
  const loop = seconds(len);
  const n = loop + seconds(3);   // made longer, then cross-faded into a seamless loop
  const s = new Stereo(n);
  // The city's constant low roar.
  s.add(lowpass(brownNoise(n, makeRng(1)), 400), 0, 0.6, -0.3);
  s.add(lowpass(brownNoise(n, makeRng(2)), 400), 0, 0.6, 0.3);
  const rng = makeRng(23);
  // Distant traffic swells.
  for (let k = 0; k < 9; k++) {
    const at = rng.range(0, len - 4);
    const m = seconds(rng.range(3, 6));
    const swoosh = lowpass(pinkNoise(m, makeRng(40 + k)), rng.range(700, 1300));
    multiply(swoosh, adsr(m, { a: m / SR * 0.45, d: 0.2, s: 0.7, r: m / SR * 0.4 }));
    s.add(swoosh, seconds(at), 0.18, rng.range(-0.9, 0.9));
  }
  // A far-off horn, a siren and a dog.
  const horn = mixMono([osc('saw', 330, seconds(0.5)), 0.5], [osc('saw', 415, seconds(0.5)), 0.5]);
  lowpass(horn, 900); multiply(horn, adsr(horn.length, { a: 0.02, d: 0.1, s: 0.8, r: 0.05 }));
  s.add(horn, seconds(7), 0.035, 0.7);
  s.add(horn, seconds(7.7), 0.03, 0.7);
  const sirenN = seconds(7);
  const siren = osc('triangle', (t) => 750 + 200 * Math.sin(TAU * 0.4 * t), sirenN);
  lowpass(siren, 1500);
  multiply(siren, adsr(sirenN, { a: 2.5, d: 1, s: 0.8, r: 2.5, gate: 4.5, curve: 1 }));
  s.add(siren, seconds(22), 0.02, -0.6);
  for (const at of [31, 31.5, 32.4]) {
    const bark = mixMono([osc('saw', 400, seconds(0.15)), 1]);
    bandpass(bark, 900, 1.5); multiply(bark, decayEnv(bark.length, 0.05, 0.01));
    s.add(bark, seconds(at), 0.04, 0.8);
  }
  // Voices passing, and footsteps of others.
  s.add(murmur(len, { voices: 3, seed: 51 }), 0, 0.1, 0.2);
  // Wind.
  s.add(filter(pinkNoise(n, makeRng(61)), 'bandpass', (t) => 500 + 300 * Math.sin(t * 0.3), { q: 0.7 }), 0, 0.06, 0);
  s.addStereo(reverb(s, { room: 0.8, damp: 0.5 }), 0.25);
  return crossfadeLoop(s, loop).normalize(0.55);
}

function apartmentAmbience() {
  const len = 24;   // a whole number of seconds so the clock lines up when it loops
  const loop = seconds(len);
  const n = loop + seconds(3);   // made longer, then cross-faded into a seamless loop
  const s = new Stereo(n);
  // The kitchen clock: tick... tock...
  for (let t = 0; t < len; t += 1) {
    const tick = burst(0.03, { band: t % 2 ? 2600 : 3200, q: 3, decay: 0.004, seed: t });
    s.add(tick, seconds(t), 0.25, -0.35);
  }
  // The city outside, through closed windows.
  s.add(lowpass(brownNoise(n, makeRng(7)), 250), 0, 0.35, 0.3);
  s.add(lowpass(pinkNoise(n, makeRng(8)), 500), 0, 0.03, 0.3);
  // The fridge, and a radiator ticking now and then.
  s.add(mixMono([osc('sine', 50, n), 0.5], [osc('sine', 100, n), 0.25]), 0, 0.04, -0.6);
  const rng = makeRng(9);
  for (let k = 0; k < 3; k++) s.add(burst(0.05, { band: 1200, q: 3, decay: 0.01, seed: 20 + k }), seconds(rng.range(2, len - 2)), 0.12, 0.6);
  // A car going by outside, muffled.
  const car = lowpass(pinkNoise(seconds(5), makeRng(31)), 500);
  multiply(car, adsr(car.length, { a: 2.2, d: 0.2, s: 0.8, r: 2.2, gate: 2.6, curve: 1 }));
  s.add(car, seconds(12), 0.25, 0.5);
  s.addStereo(reverb(s, { room: 0.4, damp: 0.7 }), 0.15);
  return crossfadeLoop(s, loop).normalize(0.5);
}

// Inside the train: the rumble of the wheels, the wind, and the clack of the
// rail joints (two pairs of wheels each time: da-dum... da-dum).
function trainAmbience() {
  const len = 12;
  const loop = seconds(len);
  const n = loop + seconds(3);
  const s = new Stereo(n);
  s.add(lowpass(brownNoise(n, makeRng(61)), 160), 0, 0.9, 0);
  s.add(bandpass(pinkNoise(n, makeRng(62)), 900, 0.6), 0, 0.05, 0.4);     // wind past the windows
  s.add(mixMono([osc('sine', 46, n), 0.6], [osc('sine', 92, n), 0.2]), 0, 0.05, 0);
  const clack = (seed) => mixMono([burst(0.08, { band: 900, q: 1.2, decay: 0.02, seed }), 1], [burst(0.12, { band: 220, q: 1, decay: 0.04, seed: seed + 1 }), 1.2]);
  // One joint every 1.5 s, so the pattern repeats exactly when the loop does.
  for (let t = 0.2; t < len + 2; t += 1.5) {
    s.add(clack(Math.round(t * 10)), seconds(t), 0.32, -0.15);
    s.add(clack(Math.round(t * 10) + 5), seconds(t + 0.17), 0.26, -0.15);
    s.add(clack(Math.round(t * 10) + 9), seconds(t + 0.72), 0.2, 0.2);
    s.add(clack(Math.round(t * 10) + 13), seconds(t + 0.89), 0.16, 0.2);
  }
  s.addStereo(reverb(s, { room: 0.35, damp: 0.8 }), 0.12);
  return crossfadeLoop(s, loop).normalize(0.5);
}


// Dullsville in the morning: birds, a breeze in the trees, the odd car far off.
function townAmbience() {
  const len = 30;
  const loop = seconds(len);
  const n = loop + seconds(3);
  const s = new Stereo(n);
  s.add(filter(pinkNoise(n, makeRng(201)), 'bandpass', (t) => 600 + 350 * Math.sin(t * 0.21), { q: 0.6 }), 0, 0.07, -0.2);
  s.add(lowpass(brownNoise(n, makeRng(202)), 220), 0, 0.2, 0.2);
  const rng = makeRng(203);
  // Birdsong: little chirps and trills from different trees.
  for (let k = 0; k < 26; k++) {
    const at = rng.range(0, len - 1);
    const base = rng.range(2600, 4200);
    const notes = rng.int(2, 6);
    const pan = rng.range(-0.9, 0.9);
    for (let j = 0; j < notes; j++) {
      const m = seconds(rng.range(0.04, 0.09));
      const up = rng.next() < 0.5;
      const chirp = osc('sine', (t) => base * (up ? 1 + 4 * t : 1.2 - 3 * t), m);
      multiply(chirp, adsr(m, { a: 0.01, d: 0.02, s: 0.6, r: 0.02 }));
      s.add(chirp, seconds(at + j * 0.11), rng.range(0.02, 0.05), pan);
    }
  }
  // A car on the main road, far away.
  for (const at of [6, 19]) {
    const car = lowpass(pinkNoise(seconds(5), makeRng(210 + at)), 600);
    multiply(car, adsr(car.length, { a: 2.2, d: 0.2, s: 0.8, r: 2.2, gate: 2.6, curve: 1 }));
    s.add(car, seconds(at), 0.12, at > 10 ? 0.6 : -0.6);
  }
  s.addStereo(reverb(s, { room: 0.7, damp: 0.5 }), 0.2);
  return crossfadeLoop(s, loop).normalize(0.45);
}

// The motel office: a buzzing strip light, the vending machine humming, the
// road outside.
function motelAmbience() {
  const len = 20;
  const loop = seconds(len);
  const n = loop + seconds(3);
  const s = new Stereo(n);
  s.add(mixMono([osc('sine', 50, n), 0.5], [osc('sine', 100, n), 0.3], [osc('sine', 150, n), 0.1]), 0, 0.1, 0.5);
  s.add(bandpass(osc('saw', 120, n), 3200, 2), 0, 0.012, -0.3);
  s.add(lowpass(brownNoise(n, makeRng(221)), 300), 0, 0.3, -0.4);
  const car = lowpass(pinkNoise(seconds(5), makeRng(222)), 500);
  multiply(car, adsr(car.length, { a: 2.2, d: 0.2, s: 0.8, r: 2.2, gate: 2.6, curve: 1 }));
  s.add(car, seconds(9), 0.2, -0.7);
  s.addStereo(reverb(s, { room: 0.3, damp: 0.7 }), 0.12);
  return crossfadeLoop(s, loop).normalize(0.45);
}

export const AMBIENCE = {
  amb_store: storeAmbience,
  amb_street: streetAmbience,
  amb_apartment: apartmentAmbience,
  amb_train: trainAmbience,
  amb_town: townAmbience,
  amb_motel: motelAmbience,
};
