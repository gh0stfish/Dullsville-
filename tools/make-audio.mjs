// Renders every music track, ambience loop and sound effect, and saves each
// as .ogg (small, used by most browsers) and .mp3 (for Safari) in assets/audio.
// Also writes assets/audio/audio.json, the list the game loads.
//
//   Run with:  npm run audio            (everything)
//              npm run audio -- mus_intro sfx   (only names that contain these words)
//
// Needs ffmpeg (https://ffmpeg.org) on your PATH to make the .ogg/.mp3 files.
// The sound design itself is in tools/audio/ (dsp.mjs = synth building blocks,
// instruments.mjs, music.mjs, sfx.mjs).

import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { encodeWav } from './audio/dsp.mjs';
import { MUSIC } from './audio/music.mjs';
import { SFX, AMBIENCE } from './audio/sfx.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets/audio');
const filters = process.argv.slice(2);

// kind: which volume setting controls it. loop: plays round and round.
// volume: its level in the mix (so the game sounds balanced at 100%).
const JOBS = [
  ...Object.entries(MUSIC).map(([key, make]) => ({ key, make, kind: 'music', loop: key !== 'mus_intro' && key !== 'mus_title', volume: { mus_store_radio: 0.32, mus_street: 0.42, mus_apartment: 0.55, mus_menu: 0.7, mus_train: 0.5, mus_dream: 0.6 }[key] ?? 0.9 })),
  ...Object.entries(AMBIENCE).map(([key, make]) => ({ key, make, kind: 'ambience', loop: true, volume: 0.65 })),
  ...Object.entries(SFX).map(([key, make]) => ({ key, make, kind: 'sfx', loop: false, volume: 1 })),
];

mkdirSync(OUT, { recursive: true });
const tmp = join(tmpdir(), `dullsville-audio-${process.pid}`);
mkdirSync(tmp, { recursive: true });

const manifestPath = join(OUT, 'audio.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath)) : {};

for (const job of JOBS) {
  if (filters.length && !filters.some((f) => job.key.includes(f) || job.kind.includes(f))) continue;
  const started = Date.now();
  const sound = job.make();
  // Sound effects are mono (smaller, and the game can pan them); the rest stereo.
  const mono = job.kind === 'sfx' && job.key !== 'splash_chime';
  const wav = join(tmp, `${job.key}.wav`);
  writeFileSync(wav, encodeWav(sound, { mono }));
  const quality = job.kind === 'sfx' ? ['-q:a', '3'] : job.kind === 'ambience' ? ['-q:a', '2'] : ['-q:a', '4'];
  const bitrate = job.kind === 'music' ? '128k' : job.kind === 'ambience' ? '96k' : '80k';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', ...quality, join(OUT, `${job.key}.ogg`)]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', bitrate, join(OUT, `${job.key}.mp3`)]);
  manifest[job.key] = { kind: job.kind, loop: job.loop, volume: job.volume, seconds: +(sound.length / 44100).toFixed(2) };
  console.log(`${job.key.padEnd(18)} ${(sound.length / 44100).toFixed(1).padStart(6)}s  peak ${sound.peak().toFixed(2)}  rms ${sound.rms().toFixed(3)}  (${Date.now() - started} ms)`);
}

// Sorted by kind then name, so the file is easy to read.
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a, x], [b, y]) => x.kind.localeCompare(y.kind) || a.localeCompare(b)));
writeFileSync(manifestPath, JSON.stringify(sorted, null, 1) + '\n');
rmSync(tmp, { recursive: true, force: true });
console.log('Audio written to assets/audio.');
