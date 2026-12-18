// THE SANDBOX TOWNSFOLK: after the story so far (the riddle), Dullsville is
// open to walk around, and these people wander its streets. Each one gets a
// RANDOM PULSE personality when the sandbox first opens (PULSE rolls one from
// a seed: a preset, nudged sliders, traits, a way of talking), and keeps it in
// the save. They are for testing PULSE, not story characters: none of them
// knows anything about the case.
//
// The names are made up for the sandbox (placeholders, change freely).

export const TOWNSFOLK_COUNT = 8;

export const FIRST_NAMES = [
  'Ada', 'Bev', 'Carl', 'Dot', 'Earl', 'Flo', 'Gus', 'Hank', 'Iris', 'June',
  'Kurt', 'Lou', 'Mabel', 'Ned', 'Opal', 'Pete', 'Rita', 'Sal', 'Tess', 'Walt',
];
export const LAST_NAMES = [
  'Barker', 'Cobb', 'Dunn', 'Fisk', 'Greer', 'Holt', 'Kemp', 'Lusk', 'Moss', 'Pike',
  'Rudd', 'Shaw', 'Tate', 'Voss', 'Webb',
];

// Their look: the daytime townspeople sprite sheets (src/data/assets.js).
export const TOWNSFOLK_SHEETS = ['civ_office', 'civ_shopper', 'civ_headphones', 'civ_elderly', 'civ_delivery', 'civ_pedestrian', 'civ_jogger'];

// How they know each other (so gossip has somewhere to go): each townsperson
// knows a couple of the others, as one of these.
export const TOWNSFOLK_TIES = ['neighbour', 'neighbour', 'friend', 'acquaintance', 'acquaintance', 'rival'];
