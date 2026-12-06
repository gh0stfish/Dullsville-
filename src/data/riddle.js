// THE STRANGER'S NOTE (chapter 1, sequence 3): the riddle and its answer.
//
// The game's creator supplies the final riddle. To put it in, change `text`
// (the riddle as written on the note) and `answer` (the id of the place it
// points to, from `places` below), then rewrite the `hints` and Todd's
// thought once he has it (the "ch1_riddle_solved" lines in dialogue.json).
// The note, the riddle screen (RiddleScene), the notebook and the Detective
// Standing all read from here.
//
// PROVISIONAL RIDDLE: a traditional riddle (centuries old, found in many
// collections, e.g. Mental Floss's riddle list and library riddle-of-the-week
// posts), used as a stand-in until the creator's own riddle arrives. Its
// answer is a clock, which in Dullsville means the clock tower in the square.

export const RIDDLE = {
  id: 'stranger_riddle',     // (for the Detective Standing's hint count)

  // The note. \n starts a new line.
  text: 'What has a face and two hands,\nbut no arms or legs?',

  // The id of the right place (one of `places`).
  answer: 'clock_tower',

  // What Todd thinks once he has it (dialogue ids in dialogue.json).
  solvedDialogue: 'ch1_riddle_solved',

  // The places he can choose from: the named places in town. `label` is shown
  // in the list.
  places: [
    { id: 'clock_tower', label: 'The clock tower' },
    { id: 'station', label: 'The station' },
    { id: 'diner', label: 'The diner' },
    { id: 'town_hall', label: 'The town hall' },
    { id: 'church', label: 'The church' },
    { id: 'school', label: 'The school' },
    { id: 'park', label: 'The park' },
    { id: 'river', label: 'The river' },
    { id: 'gas_station', label: 'The gas station' },
    { id: 'motel', label: 'The motel' },
  ],

  // "Think it over": a hint, stronger at higher Detective Standing (index =
  // the rank's assistance, 0 = AVERAGE ... 4 = HOLMES). null = no hint at that
  // rank. These are about reading the riddle, not new clues: replace them with
  // the creator's riddle.
  hints: [
    null,
    'A face. Hands. But nothing else a person has.',
    'Not a person, then. Something with a face... that you look at.',
    'A face you read, and two hands that move round it.',
    'Two hands that point, on a face you read. Something in this town tells everyone the time.',
  ],

  // At this assistance or more, "Narrow it down" cuts the list to these
  // places (keep the right one in it).
  narrowAtAssistance: 3,
  narrowKeep: ['church', 'clock_tower', 'school', 'station'],
};
