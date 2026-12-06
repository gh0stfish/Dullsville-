// DETECTIVE STANDING: settings (chapter 1, sequence 3 onwards).
//
// Not experience points. Todd starts at the top (HOLMES) and the player tries
// to KEEP that standing. Good reasoning keeps it or wins it back; careless or
// unsupported conclusions cost it. The game helps more at the higher ranks,
// so the same mistake costs more there (see penaltyScale).
//
// Everything here is meant to be tuned by the game's creator. The logic that
// uses it is in src/systems/DetectiveStanding.js.

// The score runs from 0 to MAX. A new game starts at START (inside HOLMES, with
// a little room to climb).
export const STANDING = { MAX: 100, START: 90 };

// The five classifications, best first. Every one of them is still a detective.
//   name           shown on screen. The three middle names are for the creator
//                  to choose: leave name null and the screen shows `placeholder`.
//   min            the lowest score that still counts as this rank
//   assistance     how much help the game gives at this rank (4 = most, 0 = none):
//                  more detailed observations, extra deduction options, stronger
//                  riddle hints (see DetectiveStanding.assistance())
//   penaltyScale   multiplies standing LOST (more help = higher expectations)
//   rewardScale    multiplies standing GAINED (easier to climb back from low down)
export const RANKS = [
  { id: 'holmes', name: 'HOLMES', min: 80, assistance: 4, penaltyScale: 1.5, rewardScale: 0.75 },
  { id: 'rank4', name: null, placeholder: '[Rank 4]', min: 60, assistance: 3, penaltyScale: 1.25, rewardScale: 0.9 },
  { id: 'rank3', name: null, placeholder: '[Rank 3]', min: 40, assistance: 2, penaltyScale: 1.0, rewardScale: 1.0 },
  { id: 'rank2', name: null, placeholder: '[Rank 2]', min: 20, assistance: 1, penaltyScale: 0.75, rewardScale: 1.1 },
  { id: 'average', name: 'AVERAGE', min: 0, assistance: 0, penaltyScale: 0.5, rewardScale: 1.25 },
];

// What can change the standing, and by how much (before the rank's scale).
// Positive = reasoning well; negative = reasoning badly. Nothing here rewards
// simply picking things up or looking at everything: only clues that matter
// (the scene decides that), and what the player CONCLUDES from them.
//   label  shown in the profile's recent history
export const STANDING_EVENTS = {
  // Riddles
  riddle_solved:         { delta: +6, label: 'Solved a riddle with confidence' },
  riddle_solved_hunch:   { delta: +3, label: 'Solved a riddle (on a hunch)' },
  // Clues and evidence
  clue_found:            { delta: +1, label: 'Found a relevant clue' },
  evidence_interpreted:  { delta: +3, label: 'Read the evidence correctly' },
  evidence_connected:    { delta: +4, label: 'Connected related evidence' },
  deduction_supported:   { delta: +5, label: 'Made a supported deduction' },
  // Mistakes. Exploring a possibility costs little; being SURE without good
  // reason costs more; ignoring what was in front of you costs too.
  exploration_miss:      { delta: -1, label: 'Checked a possibility that went nowhere' },
  deduction_unsupported: { delta: -4, label: 'Jumped to an unsupported conclusion' },
  deduction_incorrect:   { delta: -5, label: 'Was certain, and wrong' },
  ignored_evidence:      { delta: -4, label: 'Ignored important evidence' },
};

// Each hint used on a puzzle makes a later MISTAKE on that same puzzle cost
// this much more (x1.25 after one hint, x1.5 after two... capped).
export const HINT_PENALTY_STEP = 0.25;
export const HINT_PENALTY_CAP = 1.0;

// How many recent changes the profile remembers.
export const HISTORY_LENGTH = 12;
