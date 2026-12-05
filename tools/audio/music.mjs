// The music. Every track is written here as notes on a timeline, then mixed.
//
// All tracks share one theme (the "Dullsville motif": C, Eb, F, G in F minor)
// so the game sounds like one piece: the menu hums it, the apartment piano
// half-remembers it, the title sting states it, and the intro turns it into
// a full lo-fi noir hip-hop beat.

import { readFileSync } from 'node:fs';
import { SR, seconds, Stereo, crossfadeLoop, reverb, pingPongDelay, wow, duckCurve, tapeStop, compress, foldTail, lowpass, highpass, bandpass, saturate, filter, scale, makeRng, pinkNoise, noteToMidi, midiToFreq } from './dsp.mjs';
import * as I from './instruments.mjs';

const INTRO = JSON.parse(readFileSync(new URL('../../src/data/intro.json', import.meta.url)));

// ---------------------------------------------------------------------------
// A song: a tempo, some buses (groups of instruments mixed together), and a
// helper to turn "bar 3, beat 1.5" into a time.
// ---------------------------------------------------------------------------

class Song {
  constructor({ bpm, bars, tail = 4, swing = 0.5, beatsPerBar = 4 }) {
    this.bpm = bpm;
    this.beat = 60 / bpm;
    this.beatsPerBar = beatsPerBar;
    this.bars = bars;
    this.swing = swing;
    this.duration = bars * beatsPerBar * this.beat;
    this.length = seconds(this.duration + tail);
    this.buses = {};
  }

  bus(name) {
    if (!this.buses[name]) this.buses[name] = new Stereo(this.length);
    return this.buses[name];
  }

  // Time in seconds of bar `bar` (from 0), beat `beat` (from 0, fractions ok).
  // Swing pushes the in-between 16th notes late, which makes a beat groove.
  time(bar, beat = 0) {
    const sixteenth = Math.round(beat * 4 * 1000) / 1000;
    const isOffbeat16 = Math.abs(sixteenth % 2 - 1) < 1e-6;
    const swingDelay = isOffbeat16 ? (this.swing - 0.5) * 0.5 : 0;
    return (bar * this.beatsPerBar + beat + swingDelay) * this.beat;
  }

  // Puts a mono sound on a bus at bar/beat.
  put(busName, sound, bar, beat, gain = 1, pan = 0) {
    this.bus(busName).add(sound, seconds(this.time(bar, beat)), gain, pan);
  }
  putAt(busName, sound, timeSec, gain = 1, pan = 0) {
    this.bus(busName).add(sound, seconds(timeSec), gain, pan);
  }

  // Length of `beats` beats in seconds.
  beats(n) { return n * this.beat; }
}

// A loop of continuous noise (rain, record hiss) that joins without a click.
function noiseBed(loopLength, makeMono, gain = 1) {
  const bed = new Stereo(loopLength + seconds(2));
  bed.add(makeMono(bed.length), 0, gain, 0);
  return crossfadeLoop(bed, loopLength);
}

// Adds `wet` (a stereo effect return) into `target`.
const send = (target, wet, gain) => target.addStereo(wet, gain);

// Mixes all the buses down and finishes the master.
function master(song, { busGains = {}, lofi = 12000, glue = true, drive = 1.15 } = {}) {
  const out = new Stereo(song.length);
  for (const [name, bus] of Object.entries(song.buses)) {
    out.addStereo(bus, busGains[name] ?? 1);
    // AUDIO_DEBUG=1 npm run audio  -> how loud each group is, to balance the mix.
    if (process.env.AUDIO_DEBUG) console.log(`   ${name.padEnd(8)} rms ${(bus.rms() * (busGains[name] ?? 1)).toFixed(3)}  peak ${(bus.peak() * (busGains[name] ?? 1)).toFixed(2)}`);
  }
  if (lofi) out.apply((ch) => lowpass(ch, lofi, 0.6));
  out.apply((ch) => highpass(ch, 28));
  if (glue) compress(out, { threshold: out.peak() * 0.45, ratio: 2.5, attack: 0.01, release: 0.2 });
  out.apply((ch) => saturate(ch, drive));
  return out;
}

// Note-name arithmetic: up(‘C4’, 12) -> 'C5'.
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const up = (note, semis) => {
  const m = noteToMidi(note) + semis;
  return `${NAMES[m % 12]}${Math.floor(m / 12) - 1}`;
};

// The shared progression (F minor): Fm9, Dbmaj9, Bbm9, C7(b9).
const PROGRESSION = [
  { root: 'F2', chord: I.chord('Ab3 C4 Eb4 G4') },
  { root: 'Db2', chord: I.chord('Ab3 C4 Eb4 F4') },
  { root: 'Bb1', chord: I.chord('Ab3 Db4 F4 C5') },
  { root: 'C2', chord: I.chord('Bb3 Db4 E4 G4') },
];

// The motif and the hook it grows into (beat, length in beats, note), 4 bars.
const HOOK = [
  [[0, 0.75, 'C5'], [0.75, 0.75, 'Eb5'], [1.5, 1, 'F5'], [2.5, 0.5, 'G5'], [3, 1, 'Ab5']],
  [[0.5, 0.5, 'G5'], [1, 0.5, 'F5'], [1.5, 1, 'Eb5'], [2.5, 1.5, 'C5']],
  [[0, 0.75, 'Db5'], [0.75, 0.75, 'F5'], [1.5, 1, 'Ab5'], [2.5, 0.5, 'Bb5'], [3, 0.5, 'Ab5'], [3.5, 0.5, 'F5']],
  [[0, 1.5, 'E5'], [1.5, 0.5, 'Db5'], [2, 2, 'C5']],
];

// ---------------------------------------------------------------------------
// INTRO: the Dullsville flythrough. Lo-fi noir hip-hop, 86 bpm.
// ---------------------------------------------------------------------------

export function introTrack() {
  const song = new Song({ bpm: INTRO.bpm, bars: INTRO.bars, tail: 6, swing: 0.62 });
  const rng = makeRng(2024);
  const kickTimes = [];

  // Sounds made once and reused (much faster than making every hit fresh).
  const KICK = I.kick();
  const KICK_SOFT = I.kick({ punch: 120, decay: 0.3, click: 0.3 });
  const SNARES = [I.snare({ seed: 5 }), I.snare({ seed: 6, tone: 190 }), I.snare({ seed: 8, tone: 180 })];
  const GHOST = I.snare({ seed: 9, decay: 0.08, snap: 0.5 });
  const HATS = [I.hat({ seed: 1 }), I.hat({ seed: 2 }), I.hat({ seed: 3, decay: 0.05 })];
  const OPEN_HAT = I.hat({ open: true });
  const RIM = I.rim();
  const SHAKER = I.shaker();

  // Sections, in bars.
  const DROP = 4, HOOK_IN = 12, BREAK = 20, FINAL = 24, END = INTRO.bars;

  // --- Drums -----------------------------------------------------------------
  const drumBar = (bar, { full = true, fill = false, sparse = false } = {}) => {
    const kicks = bar % 4 === 3 ? [0, 2.25, 2.5] : [0, 0.75, 2.5, 3.25];
    if (full && !sparse) {
      for (const b of kicks) {
        song.put('drums', b === 0 || b === 2.5 ? KICK : KICK_SOFT, bar, b, b === 0 ? 1 : 0.75);
        kickTimes.push(song.time(bar, b));
      }
      song.put('drums', SNARES[bar % 3], bar, 1, 0.85);
      song.put('drums', SNARES[(bar + 1) % 3], bar, 3, 0.9);
      if (bar % 2 === 1) song.put('drums', GHOST, bar, 3.75, 0.25);
      song.put('drums', GHOST, bar, 1.75, 0.18);
    }
    if (sparse) {
      song.put('drums', RIM, bar, 1, 0.5, -0.2);
      song.put('drums', RIM, bar, 3, 0.5, -0.2);
    }
    // Hats: 8ths loud, swung 16ths soft.
    for (let s = 0; s < 16; s++) {
      const beat = s / 4;
      if (s === 14 && bar % 2 === 1) { song.put('drums', OPEN_HAT, bar, beat, 0.35, 0.25); continue; }
      const accent = s % 2 === 0 ? (s % 4 === 0 ? 0.55 : 0.42) : 0.16 + rng.next() * 0.08;
      if (s % 2 === 1 && rng.chance(0.35)) continue;
      song.put('drums', HATS[s % 3], bar, beat, accent, 0.25);
    }
    if (fill) for (let s = 12; s < 16; s++) song.put('drums', SNARES[s % 3], bar, s / 4, 0.25 + 0.15 * (s - 12));
  };

  for (let bar = DROP; bar < END; bar++) {
    if (bar >= BREAK && bar < FINAL) { drumBar(bar, { sparse: true }); continue; }
    drumBar(bar, { fill: bar === HOOK_IN - 1 || bar === END - 1 });
    if (bar >= HOOK_IN) for (let b = 0; b < 4; b += 0.5) song.put('perc', SHAKER, bar, b + 0.25, 0.22, -0.4);
  }
  // Pick-up into the drop: a reverse cymbal and a snare roll.
  song.putAt('fx', I.swell(song.beats(4)), song.time(DROP - 1), 0.5);
  song.putAt('fx', I.swell(song.beats(4), { seed: 22 }), song.time(FINAL - 1), 0.5);

  // --- Bass ------------------------------------------------------------------
  const bassBar = (bar, { held = false } = {}) => {
    const { root } = PROGRESSION[bar % 4];
    if (held) { song.put('bass', I.subBass(root, song.beats(3.8)), bar, 0, 0.9); return; }
    const pattern = [[0, 1.4, 0], [1.75, 0.25, 12], [2.5, 0.9, 0], [3.5, 0.45, 7]];
    let last = null;
    for (const [b, len, semis] of pattern) {
      const note = up(root, semis);
      song.put('bass', I.subBass(note, song.beats(len), { glideFrom: last && semis === 0 ? null : last }), bar, b, semis === 12 ? 0.55 : 0.95);
      last = note;
    }
  };
  for (let bar = 0; bar < END; bar++) {
    if (bar < DROP) { if (bar >= 2) bassBar(bar, { held: true }); continue; }
    bassBar(bar, { held: bar >= BREAK && bar < FINAL });
  }
  song.put('bass', I.subBass('F2', song.beats(8)), END, 0, 0.9);

  // --- Keys: Rhodes chords, a little behind the beat (lazy feel) -------------
  for (let bar = 0; bar < END; bar++) {
    const { chord } = PROGRESSION[bar % 4];
    const hits = bar < DROP ? [[0, 3.8]] : [[0, 1.4], [1.5, 0.9], [2.75, 1.1]];
    for (const [b, len] of hits) {
      chord.forEach((n, i) => song.put('keys', I.epiano(n, song.beats(len), { velocity: 0.55 + 0.1 * rng.next() }), bar, b + 0.02 + i * 0.012, 0.42, (i - 1.5) * 0.25));
    }
  }
  // Final chord.
  I.chord('F2 Ab3 C4 Eb4 G4 C5').forEach((n, i) => song.put('keys', I.epiano(n, song.beats(10), { velocity: 0.7 }), END, i * 0.03, 0.45, (i - 2.5) * 0.2));

  // --- Hook (vibes), horn answers, lead in the final section -----------------
  const playHook = (startBar, instrument, { octave = 0, gain = 0.6, pan = 0.15, bus = 'lead' } = {}) => {
    for (let k = 0; k < 4; k++) {
      let prev = null;
      for (const [b, len, n] of HOOK[k]) {
        const note = up(n, octave);
        song.put(bus, instrument(note, song.beats(len), prev), startBar + k, b, gain, pan);
        prev = note;
      }
    }
  };
  const vib = (n, len) => I.vibes(n, len, { velocity: 0.8 });
  const syn = (n, len, prev) => I.lead(n, len, { from: prev, cutoff: 2000, shape: 'square', velocity: 0.7 });
  for (const start of [HOOK_IN, HOOK_IN + 4]) playHook(start, vib, { gain: 0.75 });
  for (const start of [FINAL, FINAL + 4]) {
    playHook(start, vib, { gain: 0.6 });
    playHook(start, syn, { octave: -12, gain: 0.5, pan: -0.15 });
  }
  // The motif alone, softly, before the drop.
  [[0, 'C5'], [0.75, 'Eb5'], [1.5, 'F5'], [2.5, 'G5']].forEach(([b, n]) => song.put('lead', I.vibes(n, song.beats(1)), 2, b, 0.45, 0.2));

  // A muted horn, answering the hook and playing over the breakdown.
  const HORN = [
    [16, 2, 1, 'F4'], [16, 3, 0.5, 'Ab4'], [16, 3.5, 0.5, 'G4'], [17, 0, 2.5, 'F4'],
    [18, 0.5, 1, 'Db5'], [18, 1.5, 0.5, 'C5'], [18, 2, 1.5, 'Ab4'], [19, 0, 1, 'G4'], [19, 1, 2.5, 'E4'],
    [20, 0, 0.5, 'C5'], [20, 0.5, 0.5, 'Eb5'], [20, 1, 2, 'F5'], [20, 3, 1, 'Eb5'],
    [21, 0, 1, 'C5'], [21, 1.5, 0.5, 'Bb4'], [21, 2, 2, 'Ab4'],
    [22, 0, 0.5, 'Db5'], [22, 0.5, 0.5, 'C5'], [22, 1, 1, 'Ab4'], [22, 2, 2, 'F4'],
    [23, 0, 1, 'G4'], [23, 1, 1, 'Bb4'], [23, 2, 1.25, 'E5'],
    [29, 2, 1, 'Ab4'], [29, 3, 1, 'G4'], [30, 0, 3, 'F4'], [31, 0, 1, 'E4'], [31, 1, 1, 'G4'], [31, 2, 2, 'C5'],
  ];
  let prevHorn = null;
  for (const [bar, b, len, n] of HORN) {
    song.put('horn', I.mutedHorn(n, song.beats(len), { from: prevHorn, velocity: 0.7 }), bar, b, 0.55, -0.25);
    prevHorn = n;
  }
  // The very last motif, over the final chord.
  [[0, 'C5'], [0.5, 'Eb5'], [1, 'F5'], [2, 'G5']].forEach(([b, n]) => song.put('lead', I.vibes(n, song.beats(4)), END, b + 0.5, 0.5, 0.2));

  // Pads under the final section.
  for (let bar = FINAL; bar < END; bar++) {
    PROGRESSION[bar % 4].chord.forEach((n, i) => song.put('pads', I.pad(up(n, 12), song.beats(4), { attack: 0.4, release: 0.8, cutoff: 1800, seed: i + bar }), bar, 0, 0.09, (i - 1.5) * 0.4));
  }

  // --- Texture -----------------------------------------------------------------
  song.bus('vinyl').add(I.vinyl(song.length / SR, { crackles: 6 }), 0, 0.9, 0);

  // --- Mix -------------------------------------------------------------------
  const duck = duckCurve(kickTimes, { depth: 0.45, release: 0.2 });
  const t = (bar) => song.time(bar);
  // Keys: worn tape wobble, a filter that opens over the intro and closes in the breakdown.
  song.bus('keys').apply((ch) => wow(ch, { depth: 0.0018, rate: 0.5 }));
  song.bus('keys').apply((ch) => filter(ch, 'lowpass', (s) => {
    if (s < t(DROP)) return 450 + 2600 * (s / t(DROP)) ** 2;
    if (s >= t(BREAK) && s < t(FINAL)) return 900 + 400 * Math.sin((s - t(BREAK)) * 0.8);
    return 4200;
  }, { q: 0.9 }));
  song.bus('keys').gainCurve(duck);
  song.bus('pads').gainCurve(duck);
  song.bus('bass').gainCurve(duckCurve(kickTimes, { depth: 0.3, release: 0.12 }));
  song.bus('drums').apply((ch) => saturate(ch, 1.4));
  song.bus('drums').apply((ch) => lowpass(ch, 11000));

  // Effects sends.
  const verbIn = new Stereo(song.length);
  verbIn.addStereo(song.bus('keys'), 0.5); verbIn.addStereo(song.bus('lead'), 0.6);
  verbIn.addStereo(song.bus('horn'), 0.7); verbIn.addStereo(song.bus('drums'), 0.12);
  const verb = reverb(verbIn, { room: 0.86, damp: 0.45 });
  const delayIn = new Stereo(song.length);
  delayIn.addStereo(song.bus('lead'), 0.5); delayIn.addStereo(song.bus('horn'), 0.35);
  const echo = pingPongDelay(delayIn, { time: song.beats(0.75), feedback: 0.38, tone: 2500 });

  const out = master(song, { busGains: { drums: 0.62, bass: 0.36, keys: 1, lead: 0.75, horn: 1.6, pads: 1.6, perc: 1.4, fx: 0.8, vinyl: 1.6 } });
  send(out, verb, 0.55);
  send(out, echo, 0.35);
  // The record slows to a stop going into the final section, then drops back in.
  tapeStop(out, song.time(FINAL - 1, 2.5), song.beats(1.5));
  // Fade the very end.
  const endAt = song.time(END) + 5;
  out.gainCurve((s) => (s < endAt ? 1 : Math.max(0, 1 - (s - endAt) / 1)));
  return out.normalize(0.89);
}

// ---------------------------------------------------------------------------
// MENU: quiet, slow and smoky. Loops.
// ---------------------------------------------------------------------------

export function menuTrack() {
  const work = new Song({ bpm: 64, bars: 16, tail: 8 });
  const length = seconds(work.duration);
  const rng = makeRng(77);
  for (let bar = 0; bar < 16; bar++) {
    const { root, chord } = PROGRESSION[Math.floor(bar / 2) % 4];
    if (bar % 2 === 0) {
      chord.forEach((n, i) => work.put('pads', I.pad(n, work.beats(8), { attack: 2.2, release: 3, cutoff: 900, seed: bar + i }), bar, 0, 0.16, (i - 1.5) * 0.5));
      work.put('bass', I.subBass(up(root, 12), work.beats(7.8), { drive: 1.2, tone: 400 }), bar, 0, 0.35);
    }
    // A few Rhodes notes, drifting.
    for (let k = 0; k < 3; k++) {
      if (rng.chance(0.35)) continue;
      const beat = [0.5, 1.75, 3][k];
      work.put('keys', I.epiano(rng.pick(chord), work.beats(2), { velocity: 0.4 + 0.2 * rng.next(), bright: 0.7 }), bar, beat, 0.4, rng.range(-0.6, 0.6));
    }
  }
  // The motif, far away, twice.
  for (const start of [4, 12]) {
    [[0, 'C5'], [0.75, 'Eb5'], [1.5, 'F5'], [2.5, 'G5'], [4.5, 'Ab5'], [5.5, 'G5']].forEach(([b, n]) =>
      work.put('lead', I.vibes(n, work.beats(1.2), { velocity: 0.5 }), start, b, 0.5, 0.3));
  }
  work.bus('keys').apply((ch) => wow(ch, { depth: 0.002, rate: 0.35 }));
  const verbIn = new Stereo(work.length);
  verbIn.addStereo(work.bus('keys'), 0.7); verbIn.addStereo(work.bus('lead'), 0.9); verbIn.addStereo(work.bus('pads'), 0.3);
  const verb = reverb(verbIn, { room: 0.93, damp: 0.5 });
  const out = master(work, { lofi: 7000, glue: false, drive: 1 });
  send(out, verb, 0.9);
  const looped = foldTail(out, length);
  looped.addStereo(noiseBed(length, (n) => lowpass(pinkNoise(n), 2400), 0.06));
  looped.addStereo(noiseBed(length, (n) => I.vinyl(n / SR, { crackles: 4, hiss: 0.008 }), 0.6));
  return looped.normalize(0.7);
}

// ---------------------------------------------------------------------------
// STORE RADIO: bland easy-listening bossa from the store's ceiling speakers.
// ---------------------------------------------------------------------------

export function storeRadioTrack() {
  const work = new Song({ bpm: 112, bars: 16, tail: 3 });
  const length = seconds(work.duration);
  const chords = [
    { root: 'C2', chord: I.chord('E3 G3 B3 D4') }, { root: 'A1', chord: I.chord('E3 G3 C4 E4') },
    { root: 'D2', chord: I.chord('F3 A3 C4 E4') }, { root: 'G1', chord: I.chord('F3 B3 D4 G4') },
  ];
  const CLAVE = [0, 0.75, 1.5, 2.5, 3];
  for (let bar = 0; bar < 16; bar++) {
    const { root, chord } = chords[bar % 4];
    // Bossa guitar: chord stabs on the off-beats.
    for (const b of [0, 0.75, 1.5, 2, 2.75, 3.5]) chord.forEach((n, i) => work.put('guitar', I.nylon(n, work.beats(0.6), { seed: i + bar, velocity: 0.5 }), bar, b + i * 0.01, 0.3));
    // Bass: root on 1, fifth on the "and" of 2.
    work.put('bass', I.uprightBass(root, work.beats(1.4)), bar, 0, 0.7);
    work.put('bass', I.uprightBass(up(root, 7), work.beats(0.9)), bar, 1.5, 0.6);
    work.put('bass', I.uprightBass(root, work.beats(1)), bar, 2, 0.6);
    work.put('bass', I.uprightBass(up(root, 7), work.beats(0.9)), bar, 3.5, 0.55);
    for (const b of CLAVE) work.put('perc', I.rim(), bar, b, 0.25);
    for (let b = 0; b < 4; b += 0.5) work.put('perc', I.shaker({ seed: b * 2 + 1 }), bar, b, 0.3);
  }
  // A cheerful, forgettable flute tune.
  const TUNE = [
    [0, 0, 1, 'G5'], [0, 1, 1, 'E5'], [0, 2, 2, 'D5'], [1, 0, 1, 'C5'], [1, 1, 1, 'E5'], [1, 2, 2, 'A4'],
    [2, 0, 1, 'F5'], [2, 1, 1, 'E5'], [2, 2, 1, 'D5'], [2, 3, 1, 'C5'], [3, 0, 3, 'B4'],
  ];
  for (const offset of [4, 12]) for (const [bar, b, len, n] of TUNE) work.put('melody', I.flute(n, work.beats(len)), bar + offset, b, 0.5);
  for (const offset of [8]) for (const [bar, b, len, n] of TUNE) work.put('melody', I.vibes(up(n, -12), work.beats(len)), bar + offset, b, 0.45);
  const out = master(work, { lofi: null, glue: true, drive: 1 });
  const verb = reverb(out, { room: 0.5, damp: 0.6 });
  send(out, verb, 0.25);
  // Through small ceiling speakers: no deep bass, no shine, a bit of grit, mono.
  out.apply((ch) => { highpass(ch, 320, 0.8); lowpass(ch, 3800, 0.9); filter(ch, 'peak', 1500, { q: 1, gainDb: 4 }); saturate(ch, 1.6); });
  for (let i = 0; i < out.length; i++) { const m = (out.L[i] + out.R[i]) / 2; out.L[i] = m; out.R[i] = m; }
  return foldTail(out, length).normalize(0.75);
}

// ---------------------------------------------------------------------------
// STREET: the walk home. Brushes, a walking bass, smoke.
// ---------------------------------------------------------------------------

export function streetTrack() {
  const work = new Song({ bpm: 92, bars: 16, tail: 4, swing: 0.66 });
  const length = seconds(work.duration);
  const RIDE = I.ride();
  // Walking bass lines per chord (quarter notes).
  const WALKS = [
    ['F1', 'Ab1', 'C2', 'Eb2'], ['Db2', 'F2', 'Ab1', 'C2'],
    ['Bb1', 'Db2', 'F2', 'Ab1'], ['C2', 'E2', 'G1', 'B1'],
  ];
  for (let bar = 0; bar < 16; bar++) {
    const i = bar % 4;
    WALKS[i].forEach((n, b) => work.put('bass', I.uprightBass(n, work.beats(0.95), { seed: bar * 4 + b, brightness: 0.4 }), bar, b, b === 0 ? 0.85 : 0.7));
    // Ride: ding, ding-da, ding, ding-da.
    for (const b of [0, 1, 1.75, 2, 3, 3.75]) work.put('drums', RIDE, bar, b, b % 1 ? 0.18 : 0.28, 0.35);
    work.put('drums', I.brush({ seed: bar * 2 }), bar, 0.8, 0.35, -0.3);
    work.put('drums', I.brush({ seed: bar * 2 + 1 }), bar, 2.8, 0.35, -0.3);
    if (bar >= 4) {
      const { chord } = PROGRESSION[i];
      for (const [b, len] of bar % 2 ? [[1.5, 1], [3.5, 0.5]] : [[0, 1.4], [2.75, 1]]) {
        chord.forEach((n, k) => work.put('keys', I.epiano(n, work.beats(len), { velocity: 0.5, bright: 0.8 }), bar, b + k * 0.015, 0.3, (k - 1.5) * 0.3));
      }
    }
  }
  const HORN = [
    [8, 0, 1.5, 'C5'], [8, 1.5, 0.5, 'Eb5'], [8, 2, 2, 'F5'], [9, 0.5, 0.5, 'Eb5'], [9, 1, 3, 'C5'],
    [10, 0, 1, 'Db5'], [10, 1, 1, 'C5'], [10, 2, 2, 'Ab4'], [11, 0, 1.5, 'G4'], [11, 2, 2, 'E4'],
  ];
  let prev = null;
  for (const [bar, b, len, n] of HORN) { work.put('horn', I.mutedHorn(n, work.beats(len), { from: prev, velocity: 0.55 }), bar, b, 0.5, -0.2); prev = n; }
  const verbIn = new Stereo(work.length);
  verbIn.addStereo(work.bus('keys'), 0.5); verbIn.addStereo(work.bus('horn'), 0.8); verbIn.addStereo(work.bus('drums'), 0.3);
  const verb = reverb(verbIn, { room: 0.88, damp: 0.5 });
  const out = master(work, { lofi: 9000, drive: 1.05 });
  send(out, verb, 0.6);
  return foldTail(out, length).normalize(0.75);
}

// ---------------------------------------------------------------------------
// APARTMENT: a lonely felt piano. Loops.
// ---------------------------------------------------------------------------

export function apartmentTrack() {
  const work = new Song({ bpm: 60, bars: 16, tail: 6 });
  const length = seconds(work.duration);
  const rng = makeRng(5);
  // Fm(add9) - Db - Ab - Eb/G, two bars each? No: one bar each, it breathes.
  const CHORDS = [
    { bass: 'F2', notes: ['C4', 'F4', 'Ab4', 'G4'] },
    { bass: 'Db2', notes: ['Ab3', 'Db4', 'F4', 'C5'] },
    { bass: 'Ab2', notes: ['C4', 'Eb4', 'Ab4', 'Bb4'] },
    { bass: 'G2', notes: ['Bb3', 'Eb4', 'G4', 'F4'] },
  ];
  for (let bar = 0; bar < 16; bar++) {
    const { bass, notes } = CHORDS[bar % 4];
    work.put('piano', I.feltPiano(bass, work.beats(3.8), { velocity: 0.55 }), bar, 0, 0.8, -0.2);
    work.put('piano', I.feltPiano(up(bass, 12), work.beats(3), { velocity: 0.35 }), bar, 0.5, 0.5, -0.1);
    // Gentle broken chord.
    notes.forEach((n, k) => work.put('piano', I.feltPiano(n, work.beats(2.5), { velocity: 0.3 + 0.1 * rng.next(), seed: bar * 4 + k }), bar, 1 + k * 0.5 + rng.range(0, 0.03), 0.5, 0.1 + k * 0.1));
  }
  // Half-remembered motif.
  const MOTIF = [[0, 1, 'C5'], [1, 1, 'Eb5'], [2, 2, 'F5'], [4, 1, 'G5'], [5, 3, 'Eb5']];
  for (const start of [4, 12]) for (const [b, len, n] of MOTIF) work.put('piano', I.feltPiano(n, work.beats(len), { velocity: 0.45 }), start, b, 0.6, 0.25);
  const verb = reverb(work.bus('piano'), { room: 0.9, damp: 0.55 });
  const out = master(work, { lofi: 8000, glue: false, drive: 1 });
  send(out, verb, 0.75);
  const looped = foldTail(out, length);
  looped.addStereo(noiseBed(length, (n) => I.vinyl(n / SR, { crackles: 2, hiss: 0.006 }), 0.5));
  return looped.normalize(0.65);
}

// ---------------------------------------------------------------------------
// TITLE STING: the swell, the hit, and the motif ringing out. The hit lands
// at STING_HIT seconds (TitleRevealScene times the title to it).
// ---------------------------------------------------------------------------

export const STING_HIT = 1.6;

export function titleSting() {
  const length = seconds(9);
  const s = new Stereo(length);
  const hit = seconds(STING_HIT);
  s.add(I.swell(STING_HIT, { seed: 5 }), 0, 0.5, 0);
  // Low boom.
  s.add(I.kick({ pitch: 40, punch: 110, decay: 0.9, click: 0.4, drive: 2 }), hit, 1, 0);
  s.add(I.subBass('F1', 4, { drive: 1.8 }), hit, 0.8, 0);
  // Big chord: pad + Rhodes + horn stab.
  I.chord('F3 C4 Ab4 Eb5 G5').forEach((n, i) => {
    s.add(I.pad(n, 2.5, { attack: 0.01, release: 3, cutoff: 2600, seed: i }), hit, 0.16, (i - 2) * 0.35);
    s.add(I.epiano(n, 3, { velocity: 0.8 }), hit, 0.28, (i - 2) * 0.3);
  });
  s.add(I.mutedHorn('F4', 1.2, { velocity: 0.8 }), hit, 0.35, -0.2);
  s.add(I.mutedHorn('C5', 1.2, { velocity: 0.7 }), hit, 0.25, 0.2);
  // The motif on vibes, ringing out.
  [['C5', 0.55], ['Eb5', 0.8], ['F5', 1.05], ['G5', 1.5]].forEach(([n, at]) => s.add(I.vibes(n, 2, { velocity: 0.8 }), hit + seconds(at), 0.6, 0.2));
  s.add(I.bell('F6', { decay: 2.5, velocity: 0.4 }), hit, 0.4, 0.3);
  const verb = reverb(s, { room: 0.92, damp: 0.4 });
  s.addStereo(verb, 0.8);
  const echo = pingPongDelay(s, { time: 0.36, feedback: 0.3, tone: 2500 });
  s.addStereo(echo, 0.2);
  s.gainCurve((t) => (t < 7 ? 1 : Math.max(0, 1 - (t - 7) / 2)));
  return s.normalize(0.9);
}

// ---------------------------------------------------------------------------
// CHAPTER 1: THE TRAIN. Morning, a long way from the city. Soft Rhodes over a
// slow pad, a brushed pulse like the rails, the motif asking its question.
// ---------------------------------------------------------------------------

export function trainTrack() {
  const work = new Song({ bpm: 72, bars: 16, tail: 6, swing: 0.58 });
  const length = seconds(work.duration);
  const rng = makeRng(303);
  for (let bar = 0; bar < 16; bar++) {
    const { root, chord } = PROGRESSION[bar % 4];
    chord.forEach((n, i) => work.put('pads', I.pad(n, work.beats(4.2), { attack: 1.4, release: 2.4, cutoff: 1100, seed: bar * 4 + i }), bar, 0, 0.12, (i - 1.5) * 0.45));
    work.put('bass', I.subBass(up(root, 12), work.beats(3.6), { drive: 1.1, tone: 380 }), bar, 0, 0.3);
    // Rhodes: the chord broken up, gently, a little different each bar.
    [0, 1.5, 2.5].forEach((b, k) => {
      if (k > 0 && rng.chance(0.3)) return;
      work.put('keys', I.epiano(chord[(k + bar) % chord.length], work.beats(1.8), { velocity: 0.35 + 0.15 * rng.next(), bright: 0.7 }), bar, b, 0.45, rng.range(-0.5, 0.5));
    });
    // A soft brushed pulse, like the rail joints going by.
    if (bar >= 2) {
      work.put('drums', I.brush({ seed: bar * 3 }), bar, 0, 0.22, -0.2);
      work.put('drums', I.brush({ seed: bar * 3 + 1 }), bar, 0.5, 0.12, -0.2);
      work.put('drums', I.brush({ seed: bar * 3 + 2 }), bar, 2, 0.2, 0.2);
      work.put('drums', I.brush({ seed: bar * 3 + 2 }), bar, 2.5, 0.1, 0.2);
    }
  }
  // The motif, unresolved (it stops on the G and waits).
  for (const start of [4, 12]) {
    [[0, 1, 'C5'], [1, 1, 'Eb5'], [2, 1.5, 'F5'], [4, 3, 'G5']].forEach(([b, len, n]) =>
      work.put('lead', I.vibes(n, work.beats(len), { velocity: 0.5 }), start, b, 0.45, 0.25));
  }
  work.bus('keys').apply((ch) => wow(ch, { depth: 0.0018, rate: 0.4 }));
  const verbIn = new Stereo(work.length);
  verbIn.addStereo(work.bus('keys'), 0.6); verbIn.addStereo(work.bus('lead'), 0.9); verbIn.addStereo(work.bus('pads'), 0.3);
  const verb = reverb(verbIn, { room: 0.9, damp: 0.5 });
  const out = master(work, { lofi: 7500, glue: false, drive: 1 });
  send(out, verb, 0.8);
  const looped = foldTail(out, length);
  looped.addStereo(noiseBed(length, (n) => I.vinyl(n / SR, { crackles: 3, hiss: 0.006 }), 0.5));
  return looped.normalize(0.7);
}

// ---------------------------------------------------------------------------
// CHAPTER 1: THE DREAM. No beat: a warm haze of pads, slow bells, the motif
// far away and slightly out of tune, everything drowned in reverb.
// ---------------------------------------------------------------------------

export function dreamTrack() {
  const work = new Song({ bpm: 50, bars: 8, tail: 10 });
  const length = seconds(work.duration);
  const CHORDS = [
    I.chord('F3 Ab3 C4 G4'), I.chord('Db3 F3 Ab3 C4'), I.chord('Bb2 Db3 F3 C4'), I.chord('Db3 F3 Ab3 Eb4'),
  ];
  for (let bar = 0; bar < 8; bar++) {
    const chord = CHORDS[Math.floor(bar / 2) % 4];
    if (bar % 2 === 0) chord.forEach((n, i) => work.put('pads', I.pad(n, work.beats(8.5), { attack: 3, release: 4, cutoff: 1500, detune: 0.012, seed: 70 + bar + i }), bar, 0, 0.14, (i - 1.5) * 0.6));
    work.put('bells', I.bell(up(chord[(bar * 3) % 4], 24), { decay: 3, velocity: 0.3 }), bar, 1, 0.25, bar % 2 ? 0.5 : -0.5);
  }
  [[2, 0, 'C6'], [2, 1, 'Eb6'], [2, 2, 'F6'], [6, 0, 'C6'], [6, 1.5, 'Eb6']].forEach(([bar, b, n]) =>
    work.put('bells', I.vibes(n, work.beats(2), { velocity: 0.35, tremolo: 3 }), bar, b, 0.35, 0.2));
  work.bus('bells').apply((ch) => wow(ch, { depth: 0.006, rate: 0.25, flutter: 0.001 }));
  work.bus('pads').apply((ch) => wow(ch, { depth: 0.004, rate: 0.18 }));
  const verb = reverb(work.bus('bells'), { room: 0.97, damp: 0.3 });
  const padVerb = reverb(work.bus('pads'), { room: 0.95, damp: 0.5 });
  const out = master(work, { lofi: 5000, glue: false, drive: 1 });
  send(out, verb, 1.1);
  send(out, padVerb, 0.6);
  const looped = foldTail(out, length);
  looped.addStereo(noiseBed(length, (n) => lowpass(pinkNoise(n), 1200), 0.05));
  return looped.normalize(0.65);
}

export const MUSIC = {
  mus_intro: introTrack,
  mus_menu: menuTrack,
  mus_store_radio: storeRadioTrack,
  mus_street: streetTrack,
  mus_apartment: apartmentTrack,
  mus_title: titleSting,
  mus_train: trainTrack,
  mus_dream: dreamTrack,
};
