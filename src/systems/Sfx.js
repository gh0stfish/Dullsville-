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
  // Two-note "ding-dong" when someone comes through the store door.
  doorChime: () => {
    beep({ frequency: 784, duration: 0.5, volume: 0.07, type: 'sine' });
    setTimeout(() => beep({ frequency: 622, duration: 0.7, volume: 0.07, type: 'sine' }), 220);
  },
  // Cash register: a couple of key clicks, then the drawer bell.
  register: () => {
    [0, 90, 180].forEach((ms) => setTimeout(() => beep({ frequency: 1200, duration: 0.025, volume: 0.05 }), ms));
    setTimeout(() => beep({ frequency: 2093, duration: 0.45, volume: 0.06, type: 'sine' }), 320);
  },
  // Sliding products into place on a shelf.
  shelf: () => {
    beep({ frequency: 180, duration: 0.08, volume: 0.06, type: 'triangle', slideTo: 120 });
    setTimeout(() => beep({ frequency: 220, duration: 0.06, volume: 0.05, type: 'triangle', slideTo: 150 }), 110);
  },
  // A door opening (e.g. the staff door).
  door: () => beep({ frequency: 140, duration: 0.18, volume: 0.07, type: 'triangle', slideTo: 90 }),
};
