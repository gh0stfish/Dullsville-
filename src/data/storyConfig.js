// STORY PLACEHOLDERS — brief section 2.
//
// Everything marked [TBD] in the brief lives here, and only here.
// Change a value once and every line of dialogue that uses it updates.
//
// In dialogue data, write a placeholder as {key}, e.g.
//   "Welcome to {storeName}."  ->  "Welcome to QuikStop."

import { RIDDLE } from './riddle.js';

export const STORY = {
  protagonistName: 'Todd',     // named in chapter 1
  traineeInitials: 'J.R.',     // [TBD] initials on the train ticket
  managerName: 'Manager',      // [TBD]
  cityName: 'the city',        // [TBD]
  storeName: 'QuikStop',       // [TBD]
  officerName: 'Hayes',        // the Dullsville police officer (chapter 1, sequence 2). Decided.
  // The mysterious man has no name on purpose (decided, not TBD).
  strangerLabel: '???',
  // The stranger's note (chapter 1, sequence 3): set in src/data/riddle.js.
  riddleText: RIDDLE.text,
  riddleAnswer: (RIDDLE.places.find((p) => p.id === RIDDLE.answer)?.label ?? '?').toLowerCase(),
};

// BACKSTORY (decided by the game's creator; not shown on screen as-is).
// Todd's last case: he got the wrong man convicted. The crucial evidence (or
// the deduction that would have cleared him) only came to light after it was
// already too late. Officer Hayes brings it up at the end of the tour
// ("ch1_tour_final_1"). Anything more about it is for later chapters.


// Replaces every {key} in a piece of text with the value from STORY.
// Unknown keys are left as they are so a typo is easy to spot on screen.
export function fillPlaceholders(text) {
  return text.replace(/\{(\w+)\}/g, (match, key) =>
    key in STORY ? STORY[key] : match
  );
}
