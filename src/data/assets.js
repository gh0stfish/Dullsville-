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
];

// Tiled maps: key -> file.
export const MAPS = {
  'test-room': 'assets/maps/test-room.json',
};
