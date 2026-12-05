// Music, ambience and sound effects (brief section 12).
//
//   Audio.music('mus_street')       crossfades to a new track (null = fade out)
//   Audio.ambience('amb_street')    the same, for background sounds (traffic...)
//   Audio.cut()                     instant silence (the CCTV room)
//   Audio.sfx('door_open')          plays a sound effect once
//   Audio.footstep('pavement')      a random step on that surface
//
// The files are in assets/audio (.ogg, with .mp3 for Safari) and listed in
// assets/audio/audio.json with how loud each one should be. They are made by
// `npm run audio` (see tools/make-audio.mjs); a recorded file with the same
// name can replace any of them.
//
// Music and ambience are loaded the first time they're needed, and dropped
// from memory when they stop, so phones don't run out of memory. Sound
// effects are all loaded up front (they're tiny).
//
// Volumes: music follows settings.musicVolume; ambience and effects follow
// settings.sfxVolume (brief: music and sound effects have separate settings).

import { settings } from './Settings.js';

export const AUDIO_MANIFEST = 'assets/audio/audio.json';
export const audioUrls = (key) => [`assets/audio/${key}.ogg`, `assets/audio/${key}.mp3`];

const DEFAULT_FADE_MS = 1500;
const FOOTSTEP_VOLUME = { tile: 0.28, pavement: 0.3, wood: 0.32 };

class AudioDirector {
  constructor() {
    this.game = null;
    this.voices = new Set();                     // music/ambience playing or fading
    this.channels = { music: null, ambience: null };
    this.wanted = { music: null, ambience: null };
    this.channelLevel = { music: 1, ambience: 1 };   // extra fade on a whole channel (e.g. the ticket close-up)
    this.channelTarget = { music: 1, ambience: 1 };
    this.channelRate = { music: 0, ambience: 0 };
    this.lastStep = 0;
    this.sweeps = new Set();                     // sounds moving from one side to the other (sfxSweep)
  }

  // Called once by PreloadScene, after the sound effects have loaded.
  init(game) {
    this.game = game;
    this.manifest = game.cache.json.get('audio') ?? {};
    game.events.on('step', (time, delta) => this.update(delta));
  }

  get ready() { return !!this.game && !!this.game.sound; }

  // ---------------------------------------------------------------------------
  // Music and ambience
  // ---------------------------------------------------------------------------

  music(key, { fade = DEFAULT_FADE_MS } = {}) { return this.setChannel('music', key, fade); }
  ambience(key, { fade = DEFAULT_FADE_MS } = {}) { return this.setChannel('ambience', key, fade); }

  // Everything stops at once: used on purpose for the CCTV room.
  cut() {
    for (const voice of this.voices) this.stopVoice(voice);
    this.channels.music = this.channels.ambience = null;
    this.wanted.music = this.wanted.ambience = null;
  }

  // Fades a whole channel to `level` (0..1) and keeps it there, e.g. music
  // down to nothing while the ticket is shown. fadeChannel('music', 1) undoes it.
  fadeChannel(channel, level, ms = 1000) {
    this.channelTarget[channel] = level;
    this.channelRate[channel] = ms > 0 ? Math.abs(level - this.channelLevel[channel]) / ms : Infinity;
  }

  // The key of the track playing (or about to play) on a channel.
  current(channel = 'music') { return this.wanted[channel]; }

  async setChannel(channel, key, fadeMs) {
    if (!this.ready) return;
    if (this.wanted[channel] === key && (this.channels[channel] || key === null)) return;
    this.wanted[channel] = key;
    // A new track always starts at the channel's normal level.
    this.channelLevel[channel] = this.channelTarget[channel] = 1;
    const old = this.channels[channel];
    if (old) this.fadeVoice(old, 0, fadeMs, true);
    this.channels[channel] = null;
    if (!key) return;

    const loaded = await this.load(key);
    if (!loaded || this.wanted[channel] !== key || this.channels[channel]) return;   // something else was asked for meanwhile
    const info = this.manifest[key] ?? { loop: true, volume: 1 };
    const sound = this.game.sound.add(key, { loop: info.loop, volume: 0 });
    const voice = { key, sound, channel, base: info.volume, level: 0, target: 1, rate: fadeMs > 0 ? 1 / fadeMs : Infinity, stopping: false };
    // One-shot tracks (the title sting, the intro) tidy themselves up when done.
    if (!info.loop) sound.once('complete', () => { this.stopVoice(voice); if (this.channels[channel] === voice) { this.channels[channel] = null; this.wanted[channel] = null; } });
    this.voices.add(voice);
    this.channels[channel] = voice;
    this.applyVolume(voice);
    sound.play();
  }

  // Seconds into the current music track (the intro syncs its pictures to this).
  musicTime() {
    const voice = this.channels.music;
    return voice?.sound?.isPlaying ? voice.sound.seek : null;
  }

  fadeVoice(voice, target, ms, stopAtZero = false) {
    voice.target = target;
    voice.rate = ms > 0 ? 1 / ms : Infinity;
    voice.stopping = stopAtZero;
  }

  stopVoice(voice) {
    if (!this.voices.has(voice)) return;
    this.voices.delete(voice);
    voice.sound.stop();
    voice.sound.destroy();
    // Free the decoded audio unless the same track is wanted again.
    const stillUsed = [...this.voices].some((v) => v.key === voice.key) || Object.values(this.wanted).includes(voice.key);
    if (!stillUsed && this.game.cache.audio.exists(voice.key)) this.game.cache.audio.remove(voice.key);
  }

  // Loads a track if it isn't in memory yet. Resolves true when ready.
  load(key) {
    const cache = this.game.cache.audio;
    if (cache.exists(key)) return Promise.resolve(true);
    // A scene that runs for the whole game does the loading.
    const loader = this.game.scene.getScene('UIScene')?.load;
    if (!loader) return Promise.resolve(false);
    return new Promise((resolve) => {
      const done = (ok) => { loader.off('loaderror', onError); resolve(ok); };
      const onError = (file) => { if (file.key === key) { console.warn(`Could not load audio "${key}".`); done(false); } };
      loader.once(`filecomplete-audio-${key}`, () => done(true));
      loader.on('loaderror', onError);
      loader.audio(key, audioUrls(key));
      if (!loader.isLoading()) loader.start();
    });
  }

  // Starts loading tracks in the background so they're ready later.
  preload(keys) {
    if (!this.ready) return;
    keys.forEach((key) => this.load(key));
  }

  update(delta) {
    for (const channel of ['music', 'ambience']) {
      const diff = this.channelTarget[channel] - this.channelLevel[channel];
      if (diff !== 0) {
        const step = this.channelRate[channel] === Infinity ? Infinity : this.channelRate[channel] * delta;
        this.channelLevel[channel] = Math.abs(diff) <= step ? this.channelTarget[channel] : this.channelLevel[channel] + Math.sign(diff) * step;
      }
    }
    for (const voice of [...this.voices]) {
      const diff = voice.target - voice.level;
      if (diff !== 0) {
        const step = voice.rate === Infinity ? Infinity : voice.rate * delta;
        voice.level = Math.abs(diff) <= step ? voice.target : voice.level + Math.sign(diff) * step;
      }
      if (voice.stopping && voice.level <= 0) { this.stopVoice(voice); continue; }
      this.applyVolume(voice);
    }
    for (const sweep of [...this.sweeps]) {
      // Only touch a sound while it's still playing: changing a finished
      // (destroyed) sound throws an error, which would stop the whole game.
      if (!sweep.sound.isPlaying || !sweep.sound.manager) { this.sweeps.delete(sweep); continue; }
      sweep.t = Math.min(1, sweep.t + delta / sweep.ms);
      sweep.sound.setPan(sweep.from + (sweep.to - sweep.from) * sweep.t);
    }
  }

  applyVolume(voice) {
    const setting = voice.channel === 'music' ? settings.musicVolume : settings.sfxVolume;
    voice.sound.setVolume(voice.base * voice.level * this.channelLevel[voice.channel] * setting);
  }

  // ---------------------------------------------------------------------------
  // Sound effects
  // ---------------------------------------------------------------------------

  // options: volume (0..1), detune (cents), rate (speed), pan (-1 left .. 1 right)
  sfx(key, { volume = 1, detune = 0, rate = 1, pan = 0 } = {}) {
    if (!this.ready || settings.sfxVolume <= 0 || this.game.sound.locked) return;
    if (!this.game.cache.audio.exists(key)) return;
    const base = this.manifest[key]?.volume ?? 1;
    this.game.sound.play(key, { volume: base * volume * settings.sfxVolume, detune, rate, pan });
  }

  // Like sfx(), but returns the playing sound so it can be changed while it
  // plays (e.g. a passing car moving from left to right).
  sfxSound(key, { volume = 1, pan = 0 } = {}) {
    if (!this.ready || settings.sfxVolume <= 0 || this.game.sound.locked) return null;
    if (!this.game.cache.audio.exists(key)) return null;
    const base = this.manifest[key]?.volume ?? 1;
    const sound = this.game.sound.add(key, { volume: base * volume * settings.sfxVolume, pan });
    sound.once('complete', () => sound.destroy());
    sound.play();
    return sound;
  }

  // A sound that moves from one side to the other while it plays (pan -1 left
  // .. 1 right), e.g. a car driving past. The director moves it (see update),
  // and stops as soon as the sound has finished.
  sfxSweep(key, { volume = 1, from = 0, to = 0, ms = 3000 } = {}) {
    const sound = this.sfxSound(key, { volume, pan: from });
    if (sound) this.sweeps.add({ sound, from, to, ms, t: 0 });
  }

  // A footstep on 'tile' (the store), 'pavement' (the street) or 'wood' (the apartment).
  footstep(surface = 'tile') {
    const now = performance.now();
    if (now - this.lastStep < 120) return;   // never a flurry of steps
    this.lastStep = now;
    const variant = Math.floor(Math.random() * 3);
    this.sfx(`step_${surface}_${variant}`, { volume: FOOTSTEP_VOLUME[surface] ?? 0.3, detune: (Math.random() - 0.5) * 200 });
  }
}

export const Audio = new AudioDirector();
