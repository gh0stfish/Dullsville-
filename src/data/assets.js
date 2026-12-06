// Lists of asset files, so PreloadScene and other systems agree on what exists.
// Paths are relative to index.html.

// Character sprite sheets, all 16x32 frames in the shared layout
// (see src/systems/CharacterAnimations.js).
export const CHARACTER_SHEETS = [
  'player',
  'manager',
  'stranger',
  'civ_office',
  'civ_shopper',
  'civ_headphones',
  'civ_elderly',
  'civ_delivery',
  'civ_pedestrian',
  'civ_night_scarf',
  'civ_night_music',
  'civ_night_bags',
  'civ_night_reader',
  'civ_jogger',
  // Chapter 1
  'player_coat',     // the protagonist the next day, in his good coat
  'dream_woman',     // the dream (only ever shown as a silhouette)
  'police_officer',  // sequence 2: the officer who recognises Todd
  'receptionist',    // sequence 2: the motel receptionist
  'police_sergeant', // sequence 3: the desk sergeant at the police station
  'anon_man',        // sequence 3: the man outside the station
];

// Sitting poses, side view facing right, 16x32 frames: 0 looking ahead,
// 1 head turned to the window behind him (tools/art/characters.mjs).
export const SEATED_SHEETS = ['player_coat_seated', 'civ_elderly_seated'];

// Tiled maps: key -> file.
export const MAPS = {
  store: 'assets/maps/store.json',
  backroom: 'assets/maps/backroom.json',
  street: 'assets/maps/street.json',
  apartment: 'assets/maps/apartment.json',
  town: 'assets/maps/town.json',
  motel: 'assets/maps/motel.json',          // chapter 1: reception + electrical room
  motel_room: 'assets/maps/motel_room.json', // chapter 1: Room 3
  police: 'assets/maps/police.json',         // chapter 1: the police station
};

// Props (furniture) are listed in this file, written by `npm run assets`.
// BootScene loads it first so PreloadScene knows which prop images to load.
export const PROPS_MANIFEST = 'assets/props/props.json';
export const propTextureKey = (name) => `prop_${name}`;
// The lit-up parts of a prop (windows, signs, lamps), drawn above the night darkness.
export const propGlowKey = (name) => `prop_${name}_glow`;

// Dialogue portraits (48x48): assets/portraits/<key>.png. The key is what
// dialogue.json uses in "portrait", e.g. "manager_neutral".
export const PORTRAITS = [
  'protagonist_neutral', 'protagonist_thinking', 'protagonist_shocked',
  'protagonist_coat_neutral', 'protagonist_coat_thinking', 'protagonist_coat_shocked', 'protagonist_coat_confused',
  'manager_neutral', 'manager_annoyed',
  'customer_friendly',
  // Chapter 1, sequence 2: the motel.
  'receptionist_bored', 'receptionist_annoyed', 'receptionist_shocked', 'receptionist_friendly',
  'officer_neutral', 'officer_excited',
  // Chapter 1, sequence 3: the police station and the stranger.
  'sergeant_neutral', 'sergeant_annoyed', 'anon_man_shadowed',
];

// Interface images: assets/ui/<key>.png
export const UI_IMAGES = [
  'prompt_e', 'next_arrow', 'studio_logo',
  // The ending (milestone 10): close-ups and the title, from tools/art/closeup.mjs.
  'closeup_box', 'closeup_box_open', 'ticket', 'initials_card', 'flash_silhouette', 'title_logo',
  // Chapter 1: the paper town map (tools/art/townPaperMap.mjs).
  'town_map_paper',
  // Chapter 1: the receptionist's phone game (tools/art/motel.mjs).
  'phone_repercussion', 'phone_repercussion_lost',
];

export const DIALOGUE_FILE = 'src/data/dialogue.json';
export const OBJECTIVES_FILE = 'src/data/objectives.json';
export const NOTEBOOK_FILE = 'src/data/notebook.json';
// The Dullsville intro: its title cards and timing.
export const INTRO_FILE = 'src/data/intro.json';
