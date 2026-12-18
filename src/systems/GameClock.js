// THE GAME CLOCK: time in Dullsville, in game hours.
//
// One in-game day lasts 45 real minutes (so one game hour is 1 min 52.5 s).
// Time only moves while the player is actually playing (not in menus, the
// pause screen or the notebook); UIScene calls GameClock.update() each frame.
// Story jumps ("The next morning") move it on with skipToHour().
//
// PULSE (src/systems/PulseWorld.js) reads it: memories fade and feelings
// cool in game hours. A day/night system can build on it later.
//
//   GameClock.hours          game hours since the start (never goes backwards)
//   GameClock.day()          1, 2, 3...
//   GameClock.timeText()     "Day 2, 09:30"
//   GameClock.skipToHour(7)  on to the next 7:00 (e.g. after a night's sleep)

import { gameState } from './GameState.js';

export const REAL_MINUTES_PER_DAY = 45;
const MS_PER_GAME_HOUR = (REAL_MINUTES_PER_DAY * 60 * 1000) / 24;
const START_HOUR = 9;          // a new game starts on day 1 at 9:00

export const GameClock = {
  hours: START_HOUR,

  update(deltaMs) {
    this.hours += deltaMs / MS_PER_GAME_HOUR;
  },

  day() {
    return Math.floor(this.hours / 24) + 1;
  },

  hourOfDay() {
    return this.hours % 24;
  },

  timeText() {
    const h = Math.floor(this.hourOfDay()), m = Math.floor((this.hourOfDay() - h) * 60);
    return `Day ${this.day()}, ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  },

  // On to the next time it's `hour` o'clock (tomorrow, if that's already passed today).
  skipToHour(hour) {
    const today = Math.floor(this.hours / 24) * 24;
    let next = today + hour;
    if (next <= this.hours) next += 24;
    this.hours = next;
  },
};

gameState.addSavePart('clock', {
  save: () => ({ hours: GameClock.hours }),
  load: (data) => { if (Number.isFinite(data?.hours) && data.hours >= 0) GameClock.hours = data.hours; },
  reset: () => { GameClock.hours = START_HOUR; },
});
