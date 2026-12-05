// STORY PLACEHOLDERS — brief section 2.
//
// Everything marked [TBD] in the brief lives here, and only here.
// Change a value once and every line of dialogue that uses it updates.
//
// In dialogue data, write a placeholder as {key}, e.g.
//   "Welcome to {storeName}."  ->  "Welcome to QuikStop."

export const STORY = {
  protagonistName: 'Todd',     // named in chapter 1
  traineeInitials: 'J.R.',     // [TBD] initials on the train ticket
  managerName: 'Manager',      // [TBD]
  cityName: 'the city',        // [TBD]
  storeName: 'QuikStop',       // [TBD]
  officerName: 'Hayes',        // [TBD] the Dullsville police officer (chapter 1, sequence 2)
  // The mysterious man has no name on purpose (decided, not TBD).
  strangerLabel: '???',
};

// Replaces every {key} in a piece of text with the value from STORY.
// Unknown keys are left as they are so a typo is easy to spot on screen.
export function fillPlaceholders(text) {
  return text.replace(/\{(\w+)\}/g, (match, key) =>
    key in STORY ? STORY[key] : match
  );
}
