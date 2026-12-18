// PULSE SETTINGS FOR DULLSVILLE: who the NPCs are, how they know each other,
// and what in this game they can react to. Used by src/systems/PulseWorld.js.
//
// Everything here is a starting point for testing PULSE, meant to be tuned.
// The personalities are guesses from how each character acts in the story so
// far, not decided canon.
//
// PULSE's own docs: lib/pulse/... (copied from github.com/gh0stfish/PULSE by
// `npm run pulse`), and API.md / INTEGRATING.md in that repository.

import { definePack } from 'pulse';

// The world card (PULSE 3.0): what kind of game this is, and the rules every
// NPC must follow.
export const WORLD = {
  id: 'dullsville',
  genre: 'mystery',
  setting: 'small town',
  era: 'modern',
  tone: 'quiet, with something wrong underneath',
  description: 'a detective game in a small American town',
  words: {
    places: ["Mae's Diner", 'the park', 'the clock tower', 'the motel', 'the station', 'the town hall', 'the cinema'],
    vehicles: ['car', 'pickup', 'bike'],
    money: 'dollars',
  },
  rules: {
    // The game has nothing yet for an NPC walking up to Todd (or calling
    // him) on their own, so they don't: Todd always starts the talking.
    canStartConversations: false,
  },
};

// The content pack: Dullsville's own actions and activities, on top of PULSE's
// core library.
export const PACK = definePack({
  id: 'dullsville',
  actions: {
    fixed_motel_power: { label: 'getting the motel power back on', tags: ['hard_work', 'kindness'], morality: 40, severity: 35 },
    asked_about_closed_case: { label: 'asking about a closed case', tags: ['defiance'], morality: 0, severity: 30 },
    ignored_kind_words: { label: 'ignoring kind words', tags: ['rudeness'], morality: -15, severity: 25 },
    // (The sandbox: what townsfolk standing nearby see Todd do to someone.)
    was_nice_to_someone: { label: 'being nice to someone', tags: ['kindness'], morality: 20, severity: 10 },
    teased_someone: { label: 'teasing someone', tags: ['rudeness'], morality: -10, severity: 15 },
  },
  activities: {
    pie: { tags: ['casual', 'food'], risk: 5, social: 55, phrase: "get pie at Mae's Diner" },
  },
  removeActivities: ['rooftop', 'gym'],      // (Dullsville has neither)
});

// The people PULSE runs. `presetId` is one of PULSE's personality presets;
// `relationship` is how they feel about Todd at the start (0-100, 50 = neutral).
export const CAST = [
  // The officer: a huge fan of Todd's career.
  { id: 'hayes', name: 'Officer Hayes', presetId: 'social_butterfly', relationship: 72 },
  // The receptionist: more interested in her game than in guests.
  { id: 'receptionist', name: 'Receptionist', presetId: 'hothead', relationship: 42 },
  // The desk sergeant: by the book.
  { id: 'sergeant', name: 'Sergeant', presetId: 'stoic_professional', relationship: 45 },
];

// Who knows whom (for gossip: an NPC tells the people they know).
//   [a, b, how much a trusts b, how close they are, what b is to a: family, partner, friend, rival, enemy, coworker, neighbour or acquaintance]
export const TIES = [
  ['hayes', 'sergeant', 65, 55, 'coworker'],
  ['sergeant', 'hayes', 50, 45, 'coworker'],
  ['hayes', 'receptionist', 40, 25, 'acquaintance'],
  ['receptionist', 'hayes', 35, 20, 'acquaintance'],
];
