// Simple sound effects made on the fly with the Web Audio API.
//
// These are stand-ins so the game isn't silent: milestone 13 replaces them
// with recorded sounds (.ogg/.mp3). The function names stay the same, so
// callers won't need to change.
//
// Browsers only allow sound after the player has clicked, tapped or pressed
// a key, so the audio context is created on the first of those.

import { settings } from './Settings.js';

let context = null;

function unlock() {
  if (!context) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) context = new AudioContextClass();
  }
  if (context && context.state === 'suspended') context.resume();
}
['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, unlock, { passive: true }));

// Plays one short beep. `type` is the wave shape: square sounds retro.
function beep({ frequency, duration, volume = 0.2, type = 'square', slideTo = null }) {
  if (!context || context.state !== 'running' || settings.sfxVolume <= 0) return;
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  // Fade out quickly so the beep doesn't click.
  gain.gain.setValueAtTime(volume * settings.sfxVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

export const Sfx = {
  // Soft blip for each few letters of dialogue. Thoughts sound lower and softer.
  blip: (isThought = false) => beep({
    frequency: isThought ? 330 : 520 + Math.random() * 40,
    duration: 0.035, volume: isThought ? 0.05 : 0.07, type: isThought ? 'triangle' : 'square',
  }),
  // Interacting with something.
  interact: () => beep({ frequency: 660, duration: 0.06, volume: 0.08, slideTo: 880 }),
  // Moving on to the next line / closing a dialogue box.
  advance: () => beep({ frequency: 440, duration: 0.04, volume: 0.06, type: 'triangle' }),
};
