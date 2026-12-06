// THE STRANGER'S NOTE (chapter 1, sequence 3): the riddle and its answer.
//
// The riddle is the game creator's. Its answer is a clock, which in
// Dullsville means the clock tower in the square.
//
// To change it: edit `text` (the riddle as written on the note) and `answer`
// (the id of the place it points to, from `places` below), then rewrite the
// `hints` and Todd's thought once he has it (the "ch1_riddle_solved" lines in
// dialogue.json). The note, the riddle screen (RiddleScene), the notebook and
// the Detective Standing all read from here.

export const RIDDLE = {
  id: 'stranger_riddle',     // (for the Detective Standing's hint count)

  // The note. \n starts a new line.
  text: 'Tis true I have both face and hands,\nAnd move before your eyes,\nYet when I go, my body stands,\nAnd when I stand, I lie.',

  // The id of the right place (one of `places`).
  answer: 'clock_tower',

  // What Todd thinks once he has it (dialogue ids in dialogue.json).
  solvedDialogue: 'ch1_riddle_solved',

  // This riddle introduces the Detective Standing: answers still win or lose
  // points, but can't drop Todd to a lower rank. (Later puzzles: false.)
  keepRank: true,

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
    'A face and hands, but it never says it is a person.',
    'It "goes" without walking anywhere. Something that keeps going while it stands still.',
    'It goes, but stays put. And when it stops... it tells you something that isn\'t true.',
    'Hands that move on a face, and when it stops, it gives the wrong time. Something in this town tells everyone the time.',
  ],

  // At this assistance or more, "Narrow it down" cuts the list to these
  // places (keep the right one in it).
  narrowAtAssistance: 3,
  narrowKeep: ['church', 'clock_tower', 'school', 'station'],
};
